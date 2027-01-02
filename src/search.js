const simplify = (text = "") =>
  text.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "");

export const matches = (name, query) =>
  simplify(name).includes(simplify(query));
