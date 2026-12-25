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
export const messageChime = () => playTones([660, 990], 0.16);
