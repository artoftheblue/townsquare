import { ui } from "./ui.js";

export const clock = () => performance.now();

export const timerLabels = ["Discussion", "Nominations", "Private chats"];
export const timerPresets = [300, 600, 900];

export const remainingOf = (timer, now = clock()) =>
  !timer ? 0 : timer.running ? timer.endsAt - now : timer.remaining;

export const secondsLeft = (ms) => Math.ceil(ms / 1000);

export const formatTime = (ms) => {
  const left = secondsLeft(ms);
  const total = Math.abs(left);
  const minutes = Math.floor(total / 60);
  const seconds = String(total % 60).padStart(2, "0");
  return `${left < 0 ? "\u2212" : ""}${minutes}:${seconds}`;
};

export const toWire = (timer) =>
  timer && {
    id: timer.id,
    label: timer.label,
    duration: timer.duration,
    running: timer.running,
    remaining: remainingOf(timer),
    centre: !!timer.centre,
  };

export const fromWire = (wire) =>
  wire && {
    ...wire,
    endsAt: wire.running ? clock() + wire.remaining : null,
  };

const commit = (store, timer) => store.commit("session/setTimer", timer);

export function startTimer(store, { label, duration }) {
  commit(store, {
    centre: ui.timerCentre,
    id: Math.random().toString(36).slice(2, 8),
    label,
    duration,
    running: true,
    remaining: duration,
    endsAt: clock() + duration,
  });
}

export function pauseTimer(store) {
  const timer = store.state.session.timer;
  if (!timer || !timer.running) return;
  commit(store, {
    ...timer,
    running: false,
    remaining: remainingOf(timer),
    endsAt: null,
  });
}

export function resumeTimer(store) {
  const timer = store.state.session.timer;
  if (!timer || timer.running) return;
  commit(store, {
    ...timer,
    running: true,
    endsAt: clock() + timer.remaining,
  });
}

export function addTime(store, ms) {
  const timer = store.state.session.timer;
  if (!timer) return;
  const remaining = Math.max(0, remainingOf(timer)) + ms;
  commit(store, {
    ...timer,
    duration: Math.max(timer.duration, remaining),
    remaining,
    endsAt: timer.running ? clock() + remaining : null,
  });
}

export function renameTimer(store, label) {
  const timer = store.state.session.timer;
  if (!timer || timer.label === label) return;
  commit(store, { ...timer, label, remaining: remainingOf(timer) });
}

export function toggleCentre(store) {
  ui.timerCentre = !ui.timerCentre;
  if (ui.timerCentre) {
    localStorage.setItem("timerCentre", 1);
  } else {
    localStorage.removeItem("timerCentre");
  }
  const timer = store.state.session.timer;
  if (timer) commit(store, { ...timer, centre: ui.timerCentre });
}

export function clearTimer(store) {
  commit(store, null);
}
