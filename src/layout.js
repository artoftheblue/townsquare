import { reactive } from "vue";

const TOP_BAR = 54;
const SIDE_BAR = 56;
const SHORT_SCREEN = 500;
const NAME_SIZE = 27.6;

export const ZOOM = { min: -5, max: 5, step: 0.5 };
export const LIST_ZOOM = { min: 60, max: 200, step: 5 };

export const listWidth = () => Math.min(town.width * 0.95, 1900);

export const town = reactive({
  width: window.innerWidth,
  height: window.innerHeight,
  votePanel: 0,
  voteBox: null,
  infoBox: null,
  figure: null,
  layout: null,
  target: -1,
});

export function offCentre() {
  const { layout } = town;
  if (!layout) return {};
  const x = layout.centre.x - layout.width / 2;
  const y = layout.centre.y - layout.height / 2;
  return { marginLeft: `${x * 2}px`, marginTop: `${y * 2}px` };
}

export const clamp = (value, min, max) => Math.max(min, Math.min(value, max));

const shareOf = (count) =>
  count < 7 ? 18 : count <= 10 ? 16 : count <= 15 ? 14 : 12;

const nameSize = (token) => clamp(token * 0.25, 10, NAME_SIZE);
const nameHeight = (token) => nameSize(token) * 1.2 + 6;

function trace(rx, ry, count) {
  const steps = 720;
  const points = [];
  let length = 0;
  let last = null;
  for (let i = 0; i <= steps; i++) {
    const turn = (i / steps) * Math.PI * 2;
    const point = { x: Math.sin(turn) * rx, y: -Math.cos(turn) * ry };
    if (last) length += Math.hypot(point.x - last.x, point.y - last.y);
    points.push({ ...point, length });
    last = point;
  }
  let at = 0;
  return Array.from({ length: count }, (_, index) => {
    const goal = (index / count) * length;
    while (at < steps && points[at].length < goal) at++;
    const { x, y } = points[at];
    const angle = (Math.atan2(x, -y) * 180) / Math.PI;
    return { x, y, angle: (angle + 360) % 360 };
  });
}

function isCrowded(seats, token) {
  const name = nameHeight(token);
  const reach = token / 2 + 3;
  return seats.some((seat, index) => {
    const next = seats[(index + 1) % seats.length];
    if (next === seat) return false;
    const x = Math.abs(next.x - seat.x);
    const y = next.y - seat.y;
    if (x > token * 1.2 + 3) return false;
    if (Math.abs(y) >= token + name + 5) return false;
    const drop = token / 2 + 5;
    const gapX = Math.max(0, x - token * 0.6);
    const beside = Math.abs(y) < name + 3;
    const toName = Math.max(0, drop - Math.abs(y), Math.abs(y) - drop - name);
    return (
      beside || Math.hypot(x, y) < reach * 2 || Math.hypot(gapX, toName) < reach
    );
  });
}

export function arrange({ width, height, count, zoom, bottom, left }) {
  const share = shareOf(count);
  const scale = 1 + zoom / 10;
  const upright = height > width;
  const short = height < SHORT_SCREEN;
  const area = { left: 0, top: 0, right: width, bottom: height };
  let token;
  let ring;
  const centre = { x: width / 2, y: height / 2 };

  if (upright || short) {
    const edge = 8;
    area.left = edge;
    area.top = upright ? TOP_BAR : edge;
    area.right = width - (upright ? edge : SIDE_BAR);
    area.bottom = height - Math.max(edge, upright ? bottom : 0);
    const roomX = area.right - area.left;
    const roomY = area.bottom - area.top;
    const stretch = upright ? 1.8 : 1.65;
    const spanX = Math.min(roomX, roomY * stretch);
    const spanY = Math.min(roomY, roomX * stretch);
    const base = (share / 100) * 1.25 * Math.min(spanX, spanY);
    const ringFor = (size) =>
      trace(
        (spanX - size * 1.2) / 2,
        (spanY - size - nameHeight(size)) / 2,
        count,
      );
    token = base;
    ring = ringFor(token);
    while (token > 32 && isCrowded(ring, token)) {
      token = Math.max(32, token - 2);
      ring = ringFor(token);
    }
    token *= scale;
    ring = ringFor(token);
    const slack = roomX - spanX;
    centre.x =
      area.left +
      spanX / 2 +
      (upright ? slack / 2 : clamp(left, slack / 2, slack));
    centre.y = area.top + roomY / 2;
  } else {
    const padding = width < 992 ? 10 : 20;
    const size = Math.min(width, height) - padding * 2;
    token = (share / 100) * scale * size;
    const radius = (size - token - nameHeight(token)) / 2;
    ring = trace(radius, radius, count);
  }

  const name = nameHeight(token);
  return {
    width,
    height,
    centre,
    token,
    compact: upright || short,
    nameSize: nameSize(token),
    reminder: Math.max(token * 0.5, Math.min(36, token * 0.8)),
    fan: Math.max(token * 0.5, 60),
    seats: ring.map(({ x, y, angle }) => ({
      angle,
      x: centre.x + x,
      y: centre.y + y,
      left: centre.x + x - token / 2,
      top: centre.y + y - (token + name) / 2,
      token: { x: centre.x + x, y: centre.y + y - name / 2 },
      name: {
        left: centre.x + x - token * 0.6,
        right: centre.x + x + token * 0.6,
        top: centre.y + y - name / 2 + token / 2 + 5,
        bottom: centre.y + y + name / 2 + token / 2 + 5,
      },
    })),
  };
}

const overlapCircle = (a, b, reach) =>
  Math.max(0, reach - Math.hypot(a.x - b.x, a.y - b.y));

function overlapBox(point, radius, box) {
  const x = clamp(point.x, box.left, box.right);
  const y = clamp(point.y, box.top, box.bottom);
  return Math.max(0, radius - Math.hypot(point.x - x, point.y - y));
}

const inside = ({ width, height }, { x, y }, size) => ({
  x: clamp(x, size / 2 + 2, width - size / 2 - 2),
  y: clamp(y, size / 2 + 2, height - size / 2 - 2),
});

export function nearestSeat(layout, point) {
  let best = 0;
  let distance = Infinity;
  layout.seats.forEach((seat, index) => {
    const away = Math.hypot(point.x - seat.x, point.y - seat.y);
    if (away < distance) {
      best = index;
      distance = away;
    }
  });
  return best;
}

const CORNERS = [42, 58].map((degrees) => (degrees * Math.PI) / 180);
const PILE = 0.45;
const PEEK = 0.16;

const middleOf = ({ left, right, top, bottom }) => {
  const edge = (right - left) * 0.22;
  return { left: left + edge, right: right - edge, top, bottom };
};

function cornerOf(layout, seat, side, turn) {
  const { token, reminder } = layout;
  const x = side * Math.sin(turn);
  const y = -Math.cos(turn);
  const away = token / 2 + reminder * 0.12;
  const top = inside(
    layout,
    { x: seat.token.x + x * away, y: seat.token.y + y * away },
    reminder,
  );
  const bottom = inside(
    layout,
    { x: top.x + x * reminder * PILE, y: top.y + y * reminder * PILE },
    reminder,
  );
  return { side, top, bottom };
}

export function pileCorners(layout, blocked) {
  const { seats, token, reminder, centre } = layout;
  const radius = reminder / 2;
  const chosen = [];
  seats.forEach((seat) => {
    const inner = seat.x > centre.x + 1 ? -1 : 1;
    const [best] = CORNERS.flatMap((turn, low) =>
      [inner, -inner].map((side) => {
        const corner = cornerOf(layout, seat, side, turn);
        let cost = low * reminder * 0.08;
        [corner.top, corner.bottom].forEach((point) => {
          blocked.forEach((box) => {
            cost += overlapBox(point, radius, box) * 2;
          });
          seats.forEach((other) => {
            if (other === seat) return;
            cost += overlapCircle(point, other.token, token / 2 + radius);
            cost += overlapBox(point, radius, other.name) * 0.3;
            cost += overlapBox(point, radius, middleOf(other.name));
          });
          chosen.forEach((other) => {
            cost += overlapCircle(point, other.top, reminder);
          });
        });
        return { ...corner, cost };
      }),
    ).sort((a, b) => a.cost - b.cost);
    chosen.push(best);
  });
  return chosen;
}

export function pileUp({ top, bottom }, count) {
  const step = Math.min(PEEK / PILE, 1 / Math.max(1, count - 1));
  return Array.from({ length: count }, (_, index) => {
    const depth = (count - 1 - index) * step;
    return {
      x: top.x + (bottom.x - top.x) * depth,
      y: top.y + (bottom.y - top.y) * depth,
    };
  });
}

export function fanOut(layout, index, corner, count, blocked) {
  const { seats, token, fan } = layout;
  const room = fan * 1.2;
  if (count === 1) return [inside(layout, corner.top, room)];
  const seat = seats[index];
  const from = Math.atan2(
    corner.top.y - seat.token.y,
    corner.top.x - seat.token.x,
  );
  const ringsOf = (most) => {
    const rings = [];
    let left = count;
    for (let ring = 0; left > 0; ring++) {
      const distance = token / 2 + fan / 2 + 4 + ring * (fan + 5);
      const turn = 2 * Math.asin(Math.min(1, (fan + 5) / (2 * distance)));
      const full = Math.floor((Math.PI * 1.4) / turn) + 1;
      const size = Math.min(left, full, most + ring);
      rings.push({ distance, turn, size });
      left -= size;
    }
    return rings;
  };
  const spotsAt = (rings, angle) =>
    rings.flatMap(({ distance, turn, size }) =>
      Array.from({ length: size }, (_, place) => {
        const at = angle + (place - (size - 1) / 2) * turn;
        return {
          x: seat.token.x + Math.cos(at) * distance,
          y: seat.token.y + Math.sin(at) * distance,
        };
      }),
    );
  let best = null;
  const tries = Array.from({ length: Math.min(count, 8) - 1 }, (_, i) =>
    ringsOf(i + 2),
  );
  const steps = Array.from({ length: 72 }, (_, i) => i - 36);
  const options = tries.flatMap((rings) =>
    steps.map((step) => ({ rings, shift: (step / 36) * Math.PI })),
  );
  options.forEach(({ rings, shift }) => {
    const spots = spotsAt(rings, from + shift);
    let cost = Math.abs(shift) * fan * 0.5 + rings.length * fan;
    spots.forEach((spot) => {
      const fixed = inside(layout, spot, room);
      cost += (Math.abs(fixed.x - spot.x) + Math.abs(fixed.y - spot.y)) * 80;
      cost += overlapBox(spot, fan / 2, seat.name) * 4;
      blocked.forEach((box) => {
        cost += overlapBox(spot, fan / 2, box) * 6;
      });
      seats.forEach((other) => {
        if (other === seat) return;
        cost += overlapCircle(spot, other.token, token / 2 + fan / 2) * 0.5;
      });
    });
    if (!best || cost < best.cost) best = { spots, cost };
  });
  return best.spots.map((spot) => inside(layout, spot, room));
}

let lastId = 0;

export function reminderId() {
  lastId = Math.max(Date.now(), lastId + 1);
  return lastId;
}

const CLOCK_SHAPE = 0.42;
const CLOCK_SIZES = [
  380, 340, 300, 260, 230, 200, 176, 154, 134, 116, 100, 88, 76,
];
const CLOCK_SIDES = [
  { x: 0, y: -1, angle: 0, worth: 1 },
  { x: 0, y: 1, angle: 180, worth: 1 },
  { x: -1, y: 0, angle: 270, worth: 0.6 },
  { x: 1, y: 0, angle: 90, worth: 0.6 },
];

function clockFit({ centre, seats }, taken, side) {
  const reach = Math.max(
    ...seats.map(({ x, y }) =>
      side.x ? Math.abs(x - centre.x) : Math.abs(y - centre.y),
    ),
    0,
  );
  for (const width of CLOCK_SIZES) {
    const height = width * CLOCK_SHAPE;
    for (let step = 0; step <= reach; step += 5) {
      const x = centre.x + side.x * step;
      const y = centre.y + side.y * step;
      const isFree = taken.every(
        (box) =>
          box.right <= x - width / 2 ||
          box.left >= x + width / 2 ||
          box.bottom <= y - height / 2 ||
          box.top >= y + height / 2,
      );
      if (isFree) return { x, y, width, height };
    }
  }
  return null;
}

export function clockSpot(layout, blocked, pointing = []) {
  if (!layout) return null;
  const { centre, seats, token } = layout;
  const gap = token * 0.12;
  const taken = [
    ...blocked,
    ...seats.flatMap((seat) => [
      {
        left: seat.token.x - token / 2 - gap,
        right: seat.token.x + token / 2 + gap,
        top: seat.token.y - token / 2 - gap,
        bottom: seat.token.y + token / 2 + gap,
      },
      seat.name,
    ]),
  ];
  const isCrossed = ({ angle }) =>
    pointing.some((index) => {
      const turn = Math.abs((seats[index] ? seats[index].angle : 0) - angle);
      return Math.min(turn, 360 - turn) < 40;
    });
  const spots = CLOCK_SIDES.map((side) => {
    const spot = clockFit(layout, taken, side);
    const share = side.worth * (isCrossed(side) ? 0.65 : 1);
    return spot && { spot, worth: spot.width * share };
  })
    .filter(Boolean)
    .sort((a, b) => b.worth - a.worth);
  if (spots.length) return spots[0].spot;
  const width = CLOCK_SIZES[CLOCK_SIZES.length - 1];
  return { x: centre.x, y: centre.y, width, height: width * CLOCK_SHAPE };
}

export const isShort = ({ height }) => height < SHORT_SCREEN;

export function fitTokens(groups, { chrome, share, margin, side = 40 }) {
  const { width, height } = town;
  const room = Math.min(width * 0.92, 1700) - side;
  const most = Math.min(Math.min(width, height) * share, 170);
  for (let size = Math.floor(most); size > 56; size--) {
    const slot = size + margin;
    const inRow = Math.floor(room / slot);
    const rows = groups.reduce((sum, n) => sum + Math.ceil(n / inRow), 0);
    if (rows * slot <= height - chrome) return `${size}px`;
  }
  return "56px";
}

export function roomBelow(layout, top) {
  const { centre, seats, token } = layout;
  const beside = seats.filter(
    (seat) => seat.top < top + 46 && seat.name.bottom > top,
  );
  const room = beside.map(({ x }) => Math.abs(x - centre.x) - token * 0.6 - 6);
  return 2 * Math.max(67, Math.min(layout.width / 2 - 8, ...room));
}

export function roomBeside(layout, left) {
  const { centre, seats, token } = layout;
  const edges = seats
    .filter(
      (seat) =>
        seat.x > centre.x &&
        seat.top < centre.y + 48 &&
        seat.name.bottom > centre.y - 48,
    )
    .map(({ x }) => x - token * 0.6);
  return Math.max(64, Math.min(layout.width, ...edges) - left - 8);
}
