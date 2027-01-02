import { reactive } from "vue";

const SAMPLE = 120;
const SIZE = 320;

const trimmed = reactive({});
const started = new Set();

function draw(image, size, { x, y, side }) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const context = canvas.getContext("2d", { willReadFrequently: true });
  context.imageSmoothingQuality = "high";
  const scale = size / side;
  context.drawImage(
    image,
    -x * scale,
    -y * scale,
    image.naturalWidth * scale,
    image.naturalHeight * scale,
  );
  return { canvas, context };
}

function symbolOf(image) {
  const side = Math.max(image.naturalWidth, image.naturalHeight);
  const { context } = draw(image, SAMPLE, { x: 0, y: 0, side });
  const { data } = context.getImageData(0, 0, SAMPLE, SAMPLE);
  let [left, top, right, bottom] = [SAMPLE, SAMPLE, 0, 0];
  for (let y = 0; y < SAMPLE; y++) {
    for (let x = 0; x < SAMPLE; x++) {
      if (data[(y * SAMPLE + x) * 4 + 3] < 50) continue;
      left = Math.min(left, x);
      right = Math.max(right, x + 1);
      top = Math.min(top, y);
      bottom = Math.max(bottom, y + 1);
    }
  }
  if (right <= left) return { x: 0, y: 0, side };
  const unit = side / SAMPLE;
  const size = Math.max(right - left, bottom - top) + 3;
  return {
    x: ((left + right - size) / 2) * unit,
    y: ((top + bottom - size) / 2) * unit,
    side: size * unit,
  };
}

async function trim(url) {
  const image = new Image();
  image.src = url;
  await image.decode();
  return draw(image, SIZE, symbolOf(image)).canvas.toDataURL();
}

export function symbol(url) {
  if (!started.has(url)) {
    started.add(url);
    trim(url).then(
      (result) => (trimmed[url] = result),
      () => (trimmed[url] = url),
    );
  }
  return { backgroundImage: trimmed[url] ? `url("${trimmed[url]}")` : "none" };
}
