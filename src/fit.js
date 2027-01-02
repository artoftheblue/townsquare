import { reactive } from "vue";

const FONT = 'bold 100px "Roboto Condensed", sans-serif';
const RADIUS = 0.45;
const LINE = 1;
const HALF = 0.4;
const LARGEST = 0.32;
const SMALLEST = 0.07;
const STEP = 0.005;
const MOST_LINES = 9;
const MOST_PIECES = 5;
const READABLE = 0.15;

const fonts = reactive({ version: 0 });
const widths = new Map();
const fits = new Map();
let pen = null;

document.fonts?.addEventListener("loadingdone", () => {
  widths.clear();
  fits.clear();
  fonts.version++;
});

function widthOf(text) {
  if (!widths.has(text)) {
    pen = pen || document.createElement("canvas").getContext("2d");
    pen.font = FONT;
    widths.set(text, pen.measureText(text).width / 100);
  }
  return widths.get(text);
}

function chord(line, count, size) {
  const middle = Math.abs(line - (count - 1) / 2) * LINE * size;
  const edge = middle + HALF * size;
  return edge < RADIUS ? 2 * Math.sqrt(RADIUS ** 2 - edge ** 2) : 0;
}

function wrap(words, count, size) {
  const lines = [];
  let next = 0;
  for (let line = 0; line < count; line++) {
    const room = chord(line, count, size) / size;
    let text = "";
    while (next < words.length) {
      const word = words[next];
      const longer = text ? `${text} ${word}` : word;
      if (widthOf(longer) > room) break;
      text = longer;
      next++;
    }
    if (!text) return null;
    lines.push(text);
  }
  return next === words.length ? lines : null;
}

function largest(words) {
  for (let size = LARGEST; size >= SMALLEST; size -= STEP) {
    for (let count = 1; count <= MOST_LINES; count++) {
      const lines = wrap(words, count, size);
      if (lines) return { size, lines };
    }
  }
  return null;
}

function breakUp(word, pieces) {
  const letters = Array.from(word);
  if (pieces === 1 || letters.length < pieces * 3) return [word];
  const length = Math.ceil(letters.length / pieces);
  return Array.from({ length: pieces }, (_, index) => {
    const piece = letters.slice(index * length, (index + 1) * length).join("");
    return index < pieces - 1 ? `${piece}-` : piece;
  });
}

export function fitCircle(text) {
  const key = `${fonts.version} ${text}`;
  if (fits.has(key)) return fits.get(key);
  const words = text.trim().split(/\s+/);
  const longest = words.reduce((a, b) => (widthOf(b) > widthOf(a) ? b : a), "");
  let best = null;
  for (let pieces = 1; pieces <= MOST_PIECES; pieces++) {
    if (best && best.size >= READABLE) break;
    const split = words.flatMap((word) =>
      breakUp(word, widthOf(word) > widthOf(longest) * 0.7 ? pieces : 1),
    );
    const fit = largest(split);
    if (fit && (!best || fit.size > best.size * 1.1)) best = fit;
  }
  const result = best || { size: SMALLEST, lines: [text] };
  fits.set(key, result);
  return result;
}
