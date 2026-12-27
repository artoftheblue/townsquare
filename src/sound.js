let audio;

export function primeAudio() {
  try {
    audio = audio || new (window.AudioContext || window.webkitAudioContext)();
    if (audio.state === "suspended") audio.resume();
  } catch {
    audio = null;
  }
}

export function playTones(frequencies, step = 0.22) {
  try {
    primeAudio();
    if (!audio) return;
    const start = audio.currentTime + 0.02;
    frequencies.forEach((frequency, index) => {
      const osc = audio.createOscillator();
      const gain = audio.createGain();
      const at = start + index * step;
      osc.type = "sine";
      osc.frequency.value = frequency;
      gain.gain.setValueAtTime(0.0001, at);
      gain.gain.exponentialRampToValueAtTime(0.25, at + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, at + step - 0.02);
      osc.connect(gain).connect(audio.destination);
      osc.start(at);
      osc.stop(at + step - 0.01);
    });
  } catch {
    return;
  }
}

export const timerChime = () => playTones([880, 660, 880]);
const clips = {};

export function playClip(src) {
  try {
    clips[src] = clips[src] || new Audio(src);
    clips[src].currentTime = 0;
    clips[src].play().catch(() => {});
  } catch {
    return;
  }
}

const FANFARE = {
  good: [130.81, 261.63, 329.63, 392.0, 523.25, 659.25],
  evil: [73.42, 146.83, 174.61, 220.0, 277.18, 293.66],
};

export function fanfare(winner) {
  try {
    primeAudio();
    if (!audio) return;
    const now = audio.currentTime + 0.03;
    const master = audio.createGain();
    master.gain.value = 0.8;
    master.connect(audio.destination);

    const boom = audio.createOscillator();
    const boomGain = audio.createGain();
    boom.type = "sine";
    boom.frequency.setValueAtTime(120, now);
    boom.frequency.exponentialRampToValueAtTime(32, now + 0.9);
    boomGain.gain.setValueAtTime(0.0001, now);
    boomGain.gain.exponentialRampToValueAtTime(0.9, now + 0.02);
    boomGain.gain.exponentialRampToValueAtTime(0.0001, now + 1.3);
    boom.connect(boomGain).connect(master);
    boom.start(now);
    boom.stop(now + 1.4);

    const filter = audio.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.setValueAtTime(500, now);
    filter.frequency.exponentialRampToValueAtTime(3200, now + 0.7);
    filter.connect(master);
    (FANFARE[winner] || FANFARE.good).forEach((frequency, index) => {
      [-7, 7].forEach((detune) => {
        const osc = audio.createOscillator();
        const gain = audio.createGain();
        const at = now + index * 0.05;
        osc.type = "sawtooth";
        osc.frequency.value = frequency;
        osc.detune.value = detune;
        gain.gain.setValueAtTime(0.0001, at);
        gain.gain.exponentialRampToValueAtTime(0.05, at + 0.18);
        gain.gain.setValueAtTime(0.05, now + 1.5);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 3);
        osc.connect(gain).connect(filter);
        osc.start(at);
        osc.stop(now + 3.1);
      });
    });
  } catch {
    return;
  }
}

export function bell(team) {
  try {
    primeAudio();
    if (!audio) return;
    const now = audio.currentTime + 0.02;
    const evil = team === "minion" || team === "demon";
    const base = evil ? 392 : 784;
    [1, 2.76, 5.4].forEach((ratio, index) => {
      const osc = audio.createOscillator();
      const gain = audio.createGain();
      osc.type = "sine";
      osc.frequency.value = base * ratio;
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(0.18 / (index + 1), now + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 1.2 / (index + 1));
      osc.connect(gain).connect(audio.destination);
      osc.start(now);
      osc.stop(now + 1.3);
    });
  } catch {
    return;
  }
}
