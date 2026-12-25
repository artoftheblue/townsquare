export const clock = () => performance.now();

export const timerLabels = ["Discussion", "Nominations", "Private chats"];
export const timerPresets = [60, 120, 180, 300, 600];

export const remainingOf = (timer, now = clock()) =>
  !timer
    ? 0
    : timer.running
      ? Math.max(0, timer.endsAt - now)
      : timer.remaining;

export const formatTime = (ms) => {
  const total = Math.ceil(ms / 1000);
  const minutes = Math.floor(total / 60);
  const seconds = String(total % 60).padStart(2, "0");
  return `${minutes}:${seconds}`;
};

export const toWire = (timer) =>
  timer && {
    id: timer.id,
    label: timer.label,
    duration: timer.duration,
    running: timer.running,
    remaining: remainingOf(timer),
  };

export const fromWire = (wire) =>
  wire && {
    ...wire,
    endsAt: wire.running ? clock() + wire.remaining : null,
  };

const commit = (store, timer) => store.commit("session/setTimer", timer);

export function startTimer(store, { label, duration }) {
  commit(store, {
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
  if (!timer || timer.running || !timer.remaining) return;
  commit(store, {
    ...timer,
    running: true,
    endsAt: clock() + timer.remaining,
  });
}

export function addTime(store, ms) {
  const timer = store.state.session.timer;
  if (!timer) return;
  const remaining = remainingOf(timer) + ms;
  const running = timer.running || !timer.remaining;
  commit(store, {
    ...timer,
    duration: Math.max(timer.duration, remaining),
    running,
    remaining,
    endsAt: running ? clock() + remaining : null,
  });
}

export function finishTimer(store) {
  const timer = store.state.session.timer;
  if (!timer) return;
  commit(store, { ...timer, running: false, remaining: 0, endsAt: null });
}

export function clearTimer(store) {
  commit(store, null);
}

let audio;

export function primeAudio() {
  try {
    audio = audio || new (window.AudioContext || window.webkitAudioContext)();
    if (audio.state === "suspended") audio.resume();
  } catch {
    audio = null;
  }
}

export function chime() {
  try {
    primeAudio();
    if (!audio) return;
    const start = audio.currentTime + 0.02;
    [880, 660, 880].forEach((frequency, index) => {
      const osc = audio.createOscillator();
      const gain = audio.createGain();
      const at = start + index * 0.22;
      osc.type = "sine";
      osc.frequency.value = frequency;
      gain.gain.setValueAtTime(0.0001, at);
      gain.gain.exponentialRampToValueAtTime(0.25, at + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.2);
      osc.connect(gain).connect(audio.destination);
      osc.start(at);
      osc.stop(at + 0.21);
    });
  } catch {
    return;
  }
}
