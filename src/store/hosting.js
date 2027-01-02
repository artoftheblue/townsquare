const RESUME_WITHIN = 10 * 60 * 1000;

export const isInThisTab = () => !!sessionStorage.getItem("hosting");

export const isHosting = () =>
  isInThisTab() ||
  Date.now() - Number(localStorage.getItem("hostingAt")) < RESUME_WITHIN;

export function keepHosting() {
  sessionStorage.setItem("hosting", 1);
  localStorage.setItem("hostingAt", Date.now());
}

export function stopHosting() {
  sessionStorage.removeItem("hosting");
  localStorage.removeItem("hostingAt");
}
