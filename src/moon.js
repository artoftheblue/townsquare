const CYCLE = 28;
const FIRST_NIGHT = 22;

export const moonDay = (night) => (FIRST_NIGHT - 1 + night) % CYCLE;

export function moonShape(day, centre = 12, radius = 10.5) {
  const turn = day / CYCLE;
  const lean = Math.cos(turn * Math.PI * 2);
  const isWaxing = turn < 0.5;
  const isCrescent = lean > 0;
  const width = (Math.abs(lean) * radius).toFixed(2);
  const top = `${centre} ${centre - radius}`;
  const bottom = `${centre} ${centre + radius}`;
  const limb = isWaxing ? 1 : 0;
  const edge = isWaxing === isCrescent ? 0 : 1;
  return `M${top}A${radius} ${radius} 0 0 ${limb} ${bottom}A${width} ${radius} 0 0 ${edge} ${top}Z`;
}
