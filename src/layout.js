import { reactive } from "vue";

const TOP_BAR = 54;
const SIDE_BAR = 56;
const SHORT_SCREEN = 500;
const NAME_SIZE = 27.6;

export const town = reactive({
  width: window.innerWidth,
  height: window.innerHeight,
  votePanel: 0,
  voteBox: null,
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

const clamp = (value, min, max) => Math.max(min, Math.min(value, max));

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
  const scale = (share + zoom) / share;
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
    token = ((share + zoom) / 100) * size;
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

const axes = (layout, seat) => {
  const x = seat.x - layout.centre.x;
  const y = seat.y - layout.centre.y;
  const length = Math.hypot(x, y) || 1;
  return { x: x / length, y: y / length };
};

const inside = ({ width, height, reminder }, { x, y }) => ({
  x: clamp(x, reminder / 2 + 2, width - reminder / 2 - 2),
  y: clamp(y, reminder / 2 + 2, height - reminder / 2 - 2),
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

export function isOnSeat(layout, index, point) {
  const seat = layout.seats[index];
  return (
    overlapCircle(point, seat.token, layout.token / 2) > 0 ||
    overlapBox(point, 1, seat.name) > 0
  );
}

const placeKey = ({ seats, compact }, index) =>
  `${index}/${seats.length}${compact ? "c" : ""}`;

export function toPin(layout, index, point) {
  const seat = layout.seats[index];
  const out = axes(layout, seat);
  const x = (point.x - seat.token.x) / layout.token;
  const y = (point.y - seat.token.y) / layout.token;
  const round = (value) => Math.round(value * 1000) / 1000;
  return [
    round(x * out.x + y * out.y),
    round(y * out.x - x * out.y),
    placeKey(layout, index),
  ];
}

export function fromPin(layout, index, [outward, sideways]) {
  const seat = layout.seats[index];
  const out = axes(layout, seat);
  return inside(layout, {
    x: seat.token.x + (outward * out.x - sideways * out.y) * layout.token,
    y: seat.token.y + (outward * out.y + sideways * out.x) * layout.token,
  });
}

function candidates(layout, seat) {
  const size = layout.reminder;
  const out = axes(layout, seat);
  const inward = Math.atan2(-out.y, -out.x);
  const spots = [];
  for (let ring = 0; ring < 4; ring++) {
    const distance = layout.token / 2 + size / 2 + 5 + ring * (size * 0.6 + 2);
    const count = 24 + ring * 8;
    for (let i = 0; i < count; i++) {
      const step = i % 2 ? (i + 1) / 2 : -i / 2;
      const turn = (step / count) * Math.PI * 2;
      spots.push({
        x: seat.token.x + Math.cos(inward + turn) * distance,
        y: seat.token.y + Math.sin(inward + turn) * distance,
        cost: ring * 9 + Math.abs(turn) * 1.5,
      });
    }
  }
  return spots;
}

function isPinFree(layout, { seat, pin }) {
  if (pin[2] === placeKey(layout, seat)) return true;
  const spot = fromPin(layout, seat, pin);
  const radius = layout.reminder / 2 - 3;
  return !layout.seats.some(
    ({ token, name }) =>
      overlapCircle(spot, token, layout.token / 2 + radius) > 0 ||
      overlapBox(spot, radius, name) > 0,
  );
}

export function placeReminders(layout, items, blocked) {
  const placed = new Map();
  const taken = [];
  const size = layout.reminder;
  const radius = size / 2;
  const put = (item, point) => {
    placed.set(item.key, point);
    taken.push(point);
  };

  const pinned = items.filter((item) => item.pin && isPinFree(layout, item));
  pinned.forEach((item) => put(item, fromPin(layout, item.seat, item.pin)));

  items
    .filter((item) => !pinned.includes(item))
    .sort((a, b) => a.order - b.order)
    .forEach((item) => {
      const seat = layout.seats[item.seat];
      let best = null;
      candidates(layout, seat).forEach((spot) => {
        let { cost } = spot;
        if (best && cost >= best.cost) return;
        const fixed = inside(layout, spot);
        cost += (Math.abs(fixed.x - spot.x) + Math.abs(fixed.y - spot.y)) * 20;
        blocked.forEach((box) => {
          cost += (overlapBox(spot, radius + 3, box) / size) * 400;
        });
        layout.seats.forEach((other) => {
          cost +=
            (overlapCircle(spot, other.token, layout.token / 2 + radius + 2) /
              size) *
            600;
          cost += (overlapBox(spot, radius + 1, other.name) / size) * 600;
        });
        taken.forEach((other) => {
          cost += (overlapCircle(spot, other, size + 3) / size) * 500;
        });
        cost +=
          (overlapCircle(spot, layout.centre, layout.token * 0.9 + radius) /
            size) *
          14;
        if (nearestSeat(layout, spot) !== item.seat) cost += 30;
        if (!best || cost < best.cost) best = { ...spot, cost };
      });
      put(item, inside(layout, best));
    });

  return placed;
}

let lastId = 0;

export function reminderId() {
  lastId = Math.max(Date.now(), lastId + 1);
  return lastId;
}
