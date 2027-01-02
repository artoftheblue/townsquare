const icons = import.meta.glob("./assets/icons/*.{png,webp}", {
  eager: true,
  import: "default",
});
const editions = import.meta.glob("./assets/editions/*.webp", {
  eager: true,
  import: "default",
});

export const iconUrl = (id) =>
  icons[`./assets/icons/${id}.png`] || icons[`./assets/icons/${id}.webp`] || "";
export const editionUrl = (id) =>
  editions[`./assets/editions/${id}.webp`] || "";
