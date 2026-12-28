let audio;
const noises = new WeakMap();
const impulses = new WeakMap();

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

function noiseBuffer(ctx) {
  if (!noises.has(ctx)) {
    const length = ctx.sampleRate * 2;
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) data[i] = Math.random() * 2 - 1;
    noises.set(ctx, buffer);
  }
  return noises.get(ctx);
}

function reverb(ctx, out, amount) {
  if (!impulses.has(ctx)) {
    const length = Math.round(ctx.sampleRate * 2.6);
    const buffer = ctx.createBuffer(2, length, ctx.sampleRate);
    for (let channel = 0; channel < 2; channel++) {
      const data = buffer.getChannelData(channel);
      for (let i = 0; i < length; i++) {
        data[i] = (Math.random() * 2 - 1) * (1 - i / length) ** 3;
      }
    }
    impulses.set(ctx, buffer);
  }
  const convolver = ctx.createConvolver();
  convolver.buffer = impulses.get(ctx);
  const send = ctx.createGain();
  send.gain.value = amount;
  send.connect(convolver).connect(out);
  return send;
}

function bus(ctx, out, wetness = 0, level = 1) {
  const input = ctx.createGain();
  const output = ctx.createGain();
  output.gain.value = level;
  output.connect(out);
  const compressor = ctx.createDynamicsCompressor();
  compressor.threshold.value = -16;
  compressor.knee.value = 8;
  compressor.ratio.value = 4;
  compressor.attack.value = 0.004;
  compressor.release.value = 0.3;
  input.connect(compressor).connect(output);
  const wet = wetness ? reverb(ctx, input, wetness) : null;
  return {
    dry: input,
    both: wet ? [input, wet] : [input],
    stop() {
      const now = ctx.currentTime;
      input.gain.cancelScheduledValues(now);
      input.gain.setValueAtTime(input.gain.value, now);
      input.gain.linearRampToValueAtTime(0, now + 0.2);
    },
  };
}

function envelope(ctx, outs, at, peak, attack, decay) {
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0, at);
  gain.gain.linearRampToValueAtTime(peak, at + attack);
  gain.gain.exponentialRampToValueAtTime(0.0001, at + attack + decay);
  [].concat(outs).forEach((out) => gain.connect(out));
  return gain;
}

function tone(ctx, outs, options) {
  const { at, frequency, to, glide = 0, type = "sine", detune = 0 } = options;
  const { peak, attack = 0.005, decay } = options;
  const osc = ctx.createOscillator();
  osc.type = type;
  osc.frequency.value = frequency;
  osc.frequency.setValueAtTime(frequency, at);
  if (to) osc.frequency.exponentialRampToValueAtTime(to, at + glide);
  osc.detune.value = detune;
  osc.connect(envelope(ctx, outs, at, peak, attack, decay));
  osc.start(at);
  osc.stop(at + attack + decay + 0.05);
}

function noise(ctx, outs, options) {
  const { at, peak, attack = 0.002, decay, type = "lowpass" } = options;
  const { frequency, q = 0.7 } = options;
  const source = ctx.createBufferSource();
  source.buffer = noiseBuffer(ctx);
  source.loop = true;
  const filter = ctx.createBiquadFilter();
  filter.type = type;
  filter.Q.value = q;
  filter.frequency.value = frequency;
  source.connect(filter).connect(envelope(ctx, outs, at, peak, attack, decay));
  source.start(at, Math.random());
  source.stop(at + attack + decay + 0.05);
}

function swell(ctx, outs, at, end, peak) {
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.0001, at);
  gain.gain.exponentialRampToValueAtTime(peak, end - 0.03);
  gain.gain.linearRampToValueAtTime(0, end);
  [].concat(outs).forEach((out) => gain.connect(out));
  return gain;
}

function lowpass(ctx, out, q, points) {
  const filter = ctx.createBiquadFilter();
  filter.type = "lowpass";
  filter.Q.value = q;
  points.forEach(([time, value], index) => {
    if (index === 0) {
      filter.frequency.setValueAtTime(value, time);
    } else {
      filter.frequency.exponentialRampToValueAtTime(value, time);
    }
  });
  filter.connect(out);
  return filter;
}

function saws(ctx, out, frequencies, at, end, spread) {
  frequencies.forEach((frequency) => {
    spread.forEach((detune) => {
      const osc = ctx.createOscillator();
      osc.type = "sawtooth";
      osc.frequency.value = frequency;
      osc.detune.value = detune;
      osc.connect(out);
      osc.start(at);
      osc.stop(end + 0.05);
    });
  });
}

const SYLLABLES = [
  { at: 0, from: 2500, top: 5000, to: 3500, rise: 0.025, fall: 0.04 },
  { at: 0.1, from: 2700, top: 5300, to: 3700, rise: 0.025, fall: 0.04 },
  { at: 0.21, from: 3000, top: 5600, to: 2900, rise: 0.03, fall: 0.13 },
];

const BRAAM = {
  good: [41.2, 82.41, 123.47, 207.65],
  evil: [36.71, 73.42, 87.31, 103.83],
};

const BRASS = {
  good: [130.81, 261.63, 329.63, 392.0, 523.25, 659.25],
  evil: [73.42, 146.83, 174.61, 220.0, 277.18, 293.66],
};

export const sounds = {
  card(ctx, out, at) {
    const mix = bus(ctx, out, 0.3);
    [1046.5, 1318.51, 1567.98, 2093].forEach((frequency, index) => {
      const start = at + index * 0.07;
      tone(ctx, mix.both, { at: start, frequency, peak: 0.022, decay: 1.1 });
      tone(ctx, mix.dry, {
        at: start,
        frequency: frequency * 4,
        peak: 0.003,
        decay: 0.18,
      });
    });
    return mix;
  },

  tweet(ctx, out, at) {
    const mix = bus(ctx, out, 0.18);
    SYLLABLES.forEach((syllable) => {
      const start = at + syllable.at;
      const length = syllable.rise + syllable.fall;
      const osc = ctx.createOscillator();
      osc.frequency.value = syllable.from;
      osc.frequency.setValueAtTime(syllable.from, start);
      osc.frequency.exponentialRampToValueAtTime(
        syllable.top,
        start + syllable.rise,
      );
      osc.frequency.exponentialRampToValueAtTime(syllable.to, start + length);
      const warble = ctx.createOscillator();
      const depth = ctx.createGain();
      warble.frequency.value = 55;
      depth.gain.value = 140;
      warble.connect(depth).connect(osc.frequency);
      osc.connect(envelope(ctx, mix.both, start, 0.055, 0.012, length));
      [osc, warble].forEach((node) => {
        node.start(start);
        node.stop(start + length + 0.03);
      });
    });
    return mix;
  },

  countdown(ctx, out, at, beats, drop) {
    const mix = bus(ctx, out, 0.4, 0.5);
    const end = at + drop;
    const first = at + beats[0];

    const drone = lowpass(ctx, swell(ctx, mix.dry, at, end, 0.24), 5, [
      [at, 90],
      [end, 1600],
    ]);
    saws(ctx, drone, [41.2, 61.74, 82.41, 123.47], at, end, [-10, 10]);

    const hiss = ctx.createBufferSource();
    hiss.buffer = noiseBuffer(ctx);
    hiss.loop = true;
    const band = ctx.createBiquadFilter();
    band.type = "bandpass";
    band.Q.value = 2.5;
    band.frequency.setValueAtTime(300, first);
    band.frequency.exponentialRampToValueAtTime(7000, end);
    hiss.connect(band).connect(swell(ctx, mix.both, first - 0.3, end, 0.18));
    hiss.start(first - 0.3);
    hiss.stop(end + 0.05);

    const whine = lowpass(ctx, swell(ctx, mix.both, first, end, 0.05), 1, [
      [first, 2500],
    ]);
    const climb = ctx.createOscillator();
    climb.type = "sawtooth";
    climb.frequency.setValueAtTime(110, first);
    climb.frequency.exponentialRampToValueAtTime(880, end);
    climb.connect(whine);
    climb.start(first);
    climb.stop(end + 0.05);

    beats.forEach((beat, index) => {
      const start = at + beat;
      const peak = 0.55 + 0.15 * index;
      tone(ctx, mix.both, {
        at: start,
        frequency: 150,
        to: 44,
        glide: 0.4,
        peak,
        attack: 0.004,
        decay: 1.2,
      });
      noise(ctx, mix.both, {
        at: start,
        peak: peak * 0.5,
        decay: 0.16,
        frequency: 1800,
      });
      const base = 174.61 * 2 ** ((index * 2) / 12);
      [1, 2.76, 5.4, 8.93].forEach((ratio, partial) => {
        tone(ctx, mix.both, {
          at: start,
          frequency: base * ratio,
          peak: (peak * 0.16) / (partial + 1),
          decay: 1.6 / (partial + 1),
        });
      });
    });
    return mix;
  },

  fanfare(ctx, out, at, winner) {
    const evil = winner === "evil";
    const mix = bus(ctx, out, 0.45, 0.5);

    tone(ctx, mix.dry, {
      at,
      frequency: 110,
      to: 30,
      glide: 1.1,
      peak: 0.9,
      decay: 1.8,
    });
    noise(ctx, mix.both, { at, peak: 0.45, decay: 0.3, frequency: 3000 });
    noise(ctx, mix.both, {
      at,
      peak: 0.14,
      attack: 0.003,
      decay: 2.6,
      type: "highpass",
      frequency: 5000,
    });

    const braamLevel = ctx.createGain();
    braamLevel.gain.setValueAtTime(0.0001, at);
    braamLevel.gain.exponentialRampToValueAtTime(0.2, at + 0.05);
    braamLevel.gain.setValueAtTime(0.2, at + 1.2);
    braamLevel.gain.exponentialRampToValueAtTime(0.0001, at + 3.2);
    mix.both.forEach((node) => braamLevel.connect(node));
    const braam = lowpass(ctx, braamLevel, 3, [
      [at, 200],
      [at + 0.25, 2400],
      [at + 3, 500],
    ]);
    saws(
      ctx,
      braam,
      evil ? BRAAM.evil : BRAAM.good,
      at,
      at + 3.2,
      [-12, 0, 12],
    );

    const brassLevel = ctx.createGain();
    mix.both.forEach((node) => brassLevel.connect(node));
    const brass = lowpass(ctx, brassLevel, 0.7, [
      [at, 500],
      [at + 0.7, 3200],
    ]);
    (evil ? BRASS.evil : BRASS.good).forEach((frequency, index) => {
      [-7, 7].forEach((detune) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        const start = at + index * 0.05;
        osc.type = "sawtooth";
        osc.frequency.value = frequency;
        osc.detune.value = detune;
        gain.gain.setValueAtTime(0.0001, start);
        gain.gain.exponentialRampToValueAtTime(0.04, start + 0.18);
        gain.gain.setValueAtTime(0.04, at + 1.5);
        gain.gain.exponentialRampToValueAtTime(0.0001, at + 3);
        osc.connect(gain).connect(brass);
        osc.start(start);
        osc.stop(at + 3.1);
      });
    });

    if (evil) {
      [311.13, 440].forEach((frequency) => {
        tone(ctx, mix.both, {
          at: at + 0.3,
          frequency,
          type: "triangle",
          peak: 0.05,
          attack: 0.4,
          decay: 2.2,
        });
      });
    } else {
      [1046.5, 1318.51, 1567.98, 2093, 2637].forEach((frequency, index) => {
        tone(ctx, mix.both, {
          at: at + 0.35 + index * 0.07,
          frequency,
          peak: 0.05,
          decay: 1.4,
        });
      });
    }
    return mix;
  },

  bell(ctx, out, at, team) {
    const mix = bus(ctx, out, 0.25, 0.7);
    const evil = team === "minion" || team === "demon";
    const base = evil ? 392 : 784;
    [1, 2.76, 5.4].forEach((ratio, index) => {
      tone(ctx, mix.both, {
        at,
        frequency: base * ratio,
        peak: 0.18 / (index + 1),
        attack: 0.01,
        decay: 1.2 / (index + 1),
      });
    });
    return mix;
  },
};

function play(build, ...args) {
  try {
    primeAudio();
    if (!audio) return null;
    return build(audio, audio.destination, audio.currentTime + 0.03, ...args);
  } catch {
    return null;
  }
}

export const cardChime = () => play(sounds.card);
export const messageTweet = () => play(sounds.tweet);
export const finaleCountdown = (beats, drop) =>
  play(sounds.countdown, beats, drop);
export const fanfare = (winner) => play(sounds.fanfare, winner);
export const bell = (team) => play(sounds.bell, team);
