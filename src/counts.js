import gameJSON from "./counts.json";
import { clamp } from "./layout.js";

export const TEAMS = ["townsfolk", "outsider", "minion", "demon"];
export const UNKNOWN = "?";

export const usualCounts = (size) => gameJSON[clamp(size, 5, 15) - 5];

const isRange = (change) =>
  Array.isArray(change) && change.length === 2 && change.every(Number.isFinite);

function rest(size, others) {
  if (others.includes(null)) return null;
  const sum = (end) => others.reduce((total, range) => total + range[end], 0);
  return [Math.max(0, size - sum(1)), Math.max(0, size - sum(0))];
}

export function countsOf(size, changes) {
  const usual = usualCounts(size);
  const [first, ...others] = TEAMS;
  const rangeOf = (team) => {
    const change = changes && changes[team];
    if (change === UNKNOWN) return null;
    const [low, high] = isRange(change) ? change : [0, 0];
    return [Math.max(0, usual[team] + low), Math.max(0, usual[team] + high)];
  };
  const counts = Object.fromEntries(
    others.map((team) => [team, rangeOf(team)]),
  );
  counts[first] =
    changes && changes[first]
      ? rangeOf(first)
      : rest(clamp(size, 5, 15), Object.values(counts));
  return counts;
}

export function changeCount(size, changes, team, range) {
  const next = { ...changes };
  delete next[team];
  const usual = usualCounts(size)[team];
  const change = range ? range.map((value) => value - usual) : UNKNOWN;
  if (countLabel(countsOf(size, next)[team]) !== countLabel(range)) {
    next[team] = change;
  }
  return next;
}

export const countLabel = (range) =>
  !range
    ? UNKNOWN
    : range[0] === range[1]
      ? `${range[0]}`
      : `${range[0]}\u2013${range[1]}`;

export const likelyCount = (range, usual) =>
  range ? clamp(usual, range[0], range[1]) : usual;
