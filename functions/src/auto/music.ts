/**
 * A calm lo-fi bed for the AI Shorts, synthesised from scratch so it is ours,
 * with nothing for Content ID to claim: soft electric-piano chords and a lazy
 * arpeggio over a warm pad and a sub bass, in a small room, at 70 BPM.
 * `seed` changes the progression's starting chord and the arpeggio's feel.
 */

const SR = 48_000;
const BEAT = 60 / 70;
const BAR = BEAT * 4;
const midi = (m: number) => 440 * 2 ** ((m - 69) / 12);

/** Fmaj7 → Em7 → Dm7 → Cmaj7, voiced in the middle, with their roots. */
const CHORDS = [
  { notes: [53, 57, 60, 64], root: 41 },
  { notes: [52, 55, 59, 62], root: 40 },
  { notes: [50, 53, 57, 60], root: 38 },
  { notes: [48, 52, 55, 59], root: 36 },
];

/** 16-bit stereo WAV, `seconds` long, faded in and out. */
export function calmMusic(seconds: number, seed: number): Buffer {
  const n = Math.round(SR * seconds);
  const left = new Float32Array(n);
  const right = new Float32Array(n);
  let state = (Math.abs(Math.floor(seed)) % 2147483646) + 1;
  const rnd = () => (state = (state * 16807) % 2147483647) / 2147483647;

  /** Electric piano: FM with a decaying index and a slow decay, panned a little. */
  function ep(start: number, freq: number, vel: number, len: number, pan: number) {
    const i0 = Math.round(start * SR);
    const count = Math.min(n - i0, Math.round(len * SR));
    for (let i = 0; i < count; i++) {
      const t = i / SR;
      const env = Math.min(1, t / 0.006) * Math.exp(-t * 1.6) * (t > len - 0.3 ? (len - t) / 0.3 : 1);
      const index = 1.4 * Math.exp(-t * 6) + 0.25;
      const w = 2 * Math.PI * freq * t;
      const x = (Math.sin(w + index * Math.sin(w)) + 0.12 * Math.sin(2 * w) * Math.exp(-t * 3)) * env * vel;
      left[i0 + i] += x * (1 - pan);
      right[i0 + i] += x * pan;
    }
  }

  /** Detuned sines swelling over the bar. */
  function pad(start: number, freq: number, len: number) {
    const i0 = Math.round(start * SR);
    const count = Math.min(n - i0, Math.round(len * SR));
    for (let i = 0; i < count; i++) {
      const t = i / SR;
      const env = Math.sin(Math.PI * Math.min(1, t / len)) ** 1.5 * 0.035;
      left[i0 + i] += Math.sin(2 * Math.PI * freq * 0.998 * t) * env;
      right[i0 + i] += Math.sin(2 * Math.PI * freq * 1.002 * t) * env;
    }
  }

  function bass(start: number, freq: number, len: number) {
    const i0 = Math.round(start * SR);
    const count = Math.min(n - i0, Math.round(len * SR));
    for (let i = 0; i < count; i++) {
      const t = i / SR;
      const env = Math.min(1, t / 0.02) * Math.exp(-t * 0.9) * (t > len - 0.2 ? (len - t) / 0.2 : 1);
      const x = (Math.sin(2 * Math.PI * freq * t) + 0.2 * Math.sin(4 * Math.PI * freq * t)) * env * 0.16;
      left[i0 + i] += x;
      right[i0 + i] += x;
    }
  }

  const offset = Math.abs(Math.floor(seed)) % CHORDS.length;
  for (let bar = 0; bar * BAR < seconds; bar++) {
    const at = bar * BAR;
    const chord = CHORDS[(bar + offset) % CHORDS.length];
    chord.notes.forEach((m, k) => ep(at + k * 0.025 + rnd() * 0.01, midi(m), 0.07, BAR, 0.35 + k * 0.1));
    const arp = [chord.notes[1], chord.notes[2], chord.notes[3], chord.notes[2], chord.notes[0]].map((m) => m + 12);
    [1, 1.5, 2.5, 3, 3.5].forEach((beat, k) => {
      if (rnd() < 0.2) return;
      ep(at + beat * BEAT + (rnd() - 0.5) * 0.02, midi(arp[k]), 0.035 + rnd() * 0.015, BEAT * 1.6, 0.25 + rnd() * 0.5);
    });
    chord.notes.forEach((m) => pad(at, midi(m + 12), BAR));
    bass(at, midi(chord.root), BEAT * 2.2);
    bass(at + BEAT * 2.5, midi(chord.root + 7), BEAT * 1.4);
  }

  return stereoWav(room(left, 0), room(right, 23));
}

/** A small Schroeder room for one channel, then a soft low-pass. */
function room(x: Float32Array, spread: number) {
  const combs = [1557, 1617, 1491, 1422].map((d) => ({ buf: new Float32Array(d + spread), i: 0, f: 0 }));
  const passes = [225, 556].map((d) => ({ buf: new Float32Array(d + spread), i: 0 }));
  const out = new Float32Array(x.length);
  let low = 0;
  for (let s = 0; s < x.length; s++) {
    let y = 0;
    for (const c of combs) {
      const o = c.buf[c.i];
      c.f = o * 0.7 + c.f * 0.3;
      c.buf[c.i] = x[s] + c.f * 0.82;
      c.i = (c.i + 1) % c.buf.length;
      y += o;
    }
    for (const a of passes) {
      const o = a.buf[a.i];
      a.buf[a.i] = y + o * 0.5;
      a.i = (a.i + 1) % a.buf.length;
      y = o - y * 0.5;
    }
    low += (x[s] * 0.75 + y * 0.12 - low) * 0.35;
    out[s] = low;
  }
  return out;
}

/**
 * A light, steady beat for the pulse-look explainers, also synthesised from
 * scratch: a soft kick and clap, ticking hats, a plucked arpeggio and a pad over
 * Am → F → C → G at 96 BPM. Two bars of just the pad to start; every eighth bar
 * drops the kick so it breathes. Kept simple so it sits under a voice.
 */
export function pulseMusic(seconds: number, seed: number): Buffer {
  const BPM = 96;
  const beat = 60 / BPM;
  const bar = beat * 4;
  const n = Math.round(SR * seconds);
  const wetL = new Float32Array(n);
  const wetR = new Float32Array(n);
  const dry = new Float32Array(n);
  let state = (Math.abs(Math.floor(seed)) % 2147483646) + 1;
  const rnd = () => (state = (state * 16807) % 2147483647) / 2147483647;
  const chords = [
    { notes: [57, 60, 64, 69], root: 45 },
    { notes: [53, 57, 60, 65], root: 41 },
    { notes: [52, 55, 60, 64], root: 48 },
    { notes: [50, 55, 59, 62], root: 43 },
  ];

  const each = (start: number, len: number, f: (t: number, i: number) => void) => {
    const i0 = Math.round(start * SR);
    const count = Math.min(n - i0, Math.round(len * SR));
    for (let i = 0; i < count; i++) f(i / SR, i0 + i);
  };
  const kick = (at: number) =>
    each(at, 0.35, (t, i) => {
      const phase = 2 * Math.PI * (45 * t + (75 / 18) * (1 - Math.exp(-t * 18)));
      dry[i] += Math.sin(phase) * Math.exp(-t * 9) * 0.55;
    });
  const clap = (at: number) => {
    let last = 0;
    each(at, 0.25, (t, i) => {
      const noise = rnd() * 2 - 1;
      const hp = noise - last;
      last = noise;
      dry[i] += hp * Math.exp(-t * 20) * 0.1 + Math.sin(2 * Math.PI * 190 * t) * Math.exp(-t * 35) * 0.06;
    });
  };
  const hat = (at: number, vel: number) => {
    let last = 0;
    each(at, 0.06, (t, i) => {
      const noise = rnd() * 2 - 1;
      dry[i] += (noise - last) * Math.exp(-t * 70) * vel;
      last = noise;
    });
  };
  const pluck = (at: number, freq: number, vel: number, pan: number) =>
    each(at, 0.9, (t, i) => {
      const w = 2 * Math.PI * freq * t;
      const x = Math.sin(w + 1.2 * Math.exp(-t * 9) * Math.sin(2 * w)) * Math.min(1, t / 0.004) * Math.exp(-t * 6) * vel;
      wetL[i] += x * (1 - pan);
      wetR[i] += x * pan;
    });
  const pad = (at: number, freq: number, len: number) =>
    each(at, len, (t, i) => {
      const env = Math.sin(Math.PI * Math.min(1, t / len)) ** 1.5 * 0.03;
      wetL[i] += Math.sin(2 * Math.PI * freq * 0.997 * t) * env;
      wetR[i] += Math.sin(2 * Math.PI * freq * 1.003 * t) * env;
    });
  const bass = (at: number, freq: number, len: number) =>
    each(at, len, (t, i) => {
      const env = Math.min(1, t / 0.01) * Math.exp(-t * 2.2) * (t > len - 0.05 ? (len - t) / 0.05 : 1);
      dry[i] += Math.tanh(1.6 * Math.sin(2 * Math.PI * freq * t)) * env * 0.15;
    });

  const offset = Math.abs(Math.floor(seed)) % chords.length;
  for (let b = 0; b * bar < seconds; b++) {
    const at = b * bar;
    const chord = chords[(b + offset) % chords.length];
    chord.notes.forEach((m) => pad(at, midi(m), bar));
    if (b < 2) continue;
    const breathe = b % 8 === 7;
    for (let k = 0; k < 4; k++) {
      if (!breathe && (k === 0 || k === 2)) kick(at + k * beat);
      if (k === 1 || k === 3) clap(at + k * beat);
    }
    for (let k = 0; k < 8; k++) hat(at + k * beat * 0.5 + (k % 2 ? 0.012 : 0), k % 2 ? 0.05 : 0.025);
    const arp = [0, 2, 1, 3, 2, 1, 3, 2].map((j) => chord.notes[j] + 12);
    arp.forEach((m, k) => {
      if (rnd() < 0.15) return;
      pluck(at + k * beat * 0.5, midi(m), 0.045 + rnd() * 0.01, 0.3 + rnd() * 0.4);
    });
    bass(at, midi(chord.root), beat * 0.9);
    bass(at + beat * 1.5, midi(chord.root), beat * 0.45);
    bass(at + beat * 2.5, midi(chord.root + 7), beat * 0.9);
  }
  const roomL = room(wetL, 0);
  const roomR = room(wetR, 23);
  for (let s = 0; s < n; s++) {
    roomL[s] += dry[s];
    roomR[s] += dry[s];
  }
  return stereoWav(roomL, roomR);
}

/**
 * A slow lo-fi bed for the feed-look explainers, synthesised from scratch: warm
 * electric-piano chords (Fmaj7 → Fmaj7(#11)-ish → Em7 → Am(add9)) at 76 BPM, a soft
 * swung beat, a round bass and a faint vinyl crackle. First two bars keys only;
 * every eighth bar drops the drums.
 */
export function lofiMusic(seconds: number, seed: number): Buffer {
  const BPM = 76;
  const beat = 60 / BPM;
  const bar = beat * 4;
  const swing = beat * 0.5 * 0.18;
  const n = Math.round(SR * seconds);
  const wetL = new Float32Array(n);
  const wetR = new Float32Array(n);
  const dry = new Float32Array(n);
  let state = (Math.abs(Math.floor(seed)) % 2147483646) + 1;
  const rnd = () => (state = (state * 16807) % 2147483647) / 2147483647;
  const chords = [
    { notes: [53, 57, 60, 64], root: 41 },
    { notes: [53, 57, 59, 64], root: 43 },
    { notes: [52, 55, 59, 62], root: 40 },
    { notes: [55, 59, 60, 64], root: 45 },
  ];
  const each = (start: number, len: number, f: (t: number, i: number) => void) => {
    const i0 = Math.round(start * SR);
    const count = Math.min(n - i0, Math.round(len * SR));
    for (let i = 0; i < count; i++) f(i / SR, i0 + i);
  };
  // Electric piano: a sine with a bell-like overtone that dies fast, a gentle tremolo.
  const keys = (at: number, freq: number, len: number, vel: number, pan: number) =>
    each(at, len + 0.6, (t, i) => {
      const env = Math.min(1, t / 0.006) * Math.exp(-t * 1.1) * (t > len ? Math.exp(-(t - len) * 8) : 1);
      const trem = 1 + 0.12 * Math.sin(2 * Math.PI * 4.5 * t);
      const w = 2 * Math.PI * freq * t;
      const x = (Math.sin(w + 0.6 * Math.exp(-t * 6) * Math.sin(w)) + 0.25 * Math.exp(-t * 9) * Math.sin(4 * w)) * env * trem * vel;
      wetL[i] += x * (1 - pan);
      wetR[i] += x * pan;
    });
  const kick = (at: number) =>
    each(at, 0.3, (t, i) => {
      dry[i] += Math.sin(2 * Math.PI * (48 * t + (60 / 22) * (1 - Math.exp(-t * 22)))) * Math.exp(-t * 11) * 0.45;
    });
  const snare = (at: number) => {
    let lp = 0;
    each(at, 0.22, (t, i) => {
      lp += ((rnd() * 2 - 1) - lp) * 0.35;
      dry[i] += lp * Math.exp(-t * 18) * 0.16 + Math.sin(2 * Math.PI * 180 * t) * Math.exp(-t * 30) * 0.05;
    });
  };
  const hat = (at: number, vel: number) => {
    let last = 0;
    each(at, 0.05, (t, i) => {
      const noise = rnd() * 2 - 1;
      dry[i] += (noise - last) * Math.exp(-t * 80) * vel;
      last = noise;
    });
  };
  const bass = (at: number, freq: number, len: number) =>
    each(at, len, (t, i) => {
      const env = Math.min(1, t / 0.015) * Math.exp(-t * 1.6) * (t > len - 0.06 ? (len - t) / 0.06 : 1);
      dry[i] += Math.sin(2 * Math.PI * freq * t) * env * 0.2;
    });

  const offset = Math.abs(Math.floor(seed)) % chords.length;
  for (let b = 0; b * bar < seconds; b++) {
    const at = b * bar;
    const chord = chords[(b + offset) % chords.length];
    // The chord on the one, a softer stab on the "and" of three.
    chord.notes.forEach((m, k) => keys(at + k * 0.012, midi(m), bar * 0.55, 0.05, 0.35 + 0.1 * k));
    chord.notes.slice(1).forEach((m, k) => keys(at + beat * 2.5 + swing, midi(m + 12), beat * 0.6, 0.022, 0.6 - 0.1 * k));
    if (b < 2) continue;
    if (b % 8 !== 7) {
      kick(at);
      kick(at + beat * 1.5 + swing);
      kick(at + beat * 2.5 + swing);
      snare(at + beat);
      snare(at + beat * 3);
      for (let k = 0; k < 8; k++) hat(at + k * beat * 0.5 + (k % 2 ? swing : 0), k % 2 ? 0.035 : 0.022);
    }
    bass(at, midi(chord.root), beat * 1.6);
    bass(at + beat * 2.5 + swing, midi(chord.root + 7), beat * 1.2);
  }
  // Vinyl: a soft hiss and the odd crackle.
  let hiss = 0;
  for (let s = 0; s < n; s++) {
    hiss += ((rnd() * 2 - 1) - hiss) * 0.05;
    dry[s] += hiss * 0.012 + (rnd() < 0.00025 ? (rnd() * 2 - 1) * 0.12 : 0);
  }
  const roomL = room(wetL, 0);
  const roomR = room(wetR, 23);
  // The drums a little dull, like an old record.
  let lp = 0;
  for (let s = 0; s < n; s++) {
    lp += (dry[s] - lp) * 0.45;
    roomL[s] += lp;
    roomR[s] += lp;
  }
  return stereoWav(roomL, roomR);
}

/**
 * A night bed for the night-look explainers, synthesised from scratch: a music
 * box picking a slow arpeggio over soft pads (Am9 → Fmaj7 → Cmaj7 → G6) at 72 BPM,
 * a deep sub, and a quiet clock — tick, tock — on every beat. From bar 5 a soft
 * brushed pulse joins, so it moves along without putting anyone to sleep; every
 * eighth bar it rests.
 */
export function nightMusic(seconds: number, seed: number): Buffer {
  const BPM = 72;
  const beat = 60 / BPM;
  const bar = beat * 4;
  const n = Math.round(SR * seconds);
  const wetL = new Float32Array(n);
  const wetR = new Float32Array(n);
  const dry = new Float32Array(n);
  let state = (Math.abs(Math.floor(seed)) % 2147483646) + 1;
  const rnd = () => (state = (state * 16807) % 2147483647) / 2147483647;
  const chords = [
    { notes: [57, 60, 64, 67, 71], root: 45 },
    { notes: [53, 57, 60, 64, 67], root: 41 },
    { notes: [48, 52, 55, 59, 64], root: 36 },
    { notes: [55, 59, 62, 64, 67], root: 43 },
  ];
  const each = (start: number, len: number, f: (t: number, i: number) => void) => {
    const i0 = Math.round(start * SR);
    const count = Math.min(n - i0, Math.round(len * SR));
    for (let i = 0; i < count; i++) f(i / SR, i0 + i);
  };
  // Music box: a bright tine — the note and an inharmonic partial that dies fast.
  const tine = (at: number, freq: number, vel: number, pan: number) =>
    each(at, 2.4, (t, i) => {
      const env = Math.min(1, t / 0.002) * Math.exp(-t * 2.2);
      const x = (Math.sin(2 * Math.PI * freq * t) + 0.35 * Math.exp(-t * 7) * Math.sin(2 * Math.PI * freq * 5.4 * t) + 0.15 * Math.sin(4 * Math.PI * freq * t) * Math.exp(-t * 4)) * env * vel;
      wetL[i] += x * (1 - pan);
      wetR[i] += x * pan;
    });
  const pad = (at: number, freq: number, len: number) =>
    each(at, len, (t, i) => {
      const env = Math.sin(Math.PI * Math.min(1, t / len)) ** 1.4 * 0.028;
      const w = 2 * Math.PI * freq * t;
      wetL[i] += (Math.sin(w * 0.996) + 0.3 * Math.sin(w * 2.002)) * env;
      wetR[i] += (Math.sin(w * 1.004) + 0.3 * Math.sin(w * 1.998)) * env;
    });
  const sub = (at: number, freq: number, len: number) =>
    each(at, len, (t, i) => {
      const env = Math.min(1, t / 0.04) * Math.exp(-t * 0.8) * (t > len - 0.1 ? (len - t) / 0.1 : 1);
      dry[i] += Math.sin(2 * Math.PI * freq * t) * env * 0.17;
    });
  // The clock: a short woody click, higher for "tick", lower for "tock".
  const tick = (at: number, freq: number, vel: number) =>
    each(at, 0.05, (t, i) => {
      dry[i] += Math.sin(2 * Math.PI * freq * t) * Math.exp(-t * 160) * vel;
    });
  const kick = (at: number) =>
    each(at, 0.3, (t, i) => {
      dry[i] += Math.sin(2 * Math.PI * (44 * t + (50 / 20) * (1 - Math.exp(-t * 20)))) * Math.exp(-t * 10) * 0.32;
    });
  const brush = (at: number, vel: number) => {
    let lp = 0;
    each(at, 0.18, (t, i) => {
      lp += ((rnd() * 2 - 1) - lp) * 0.5;
      dry[i] += lp * Math.min(1, t / 0.01) * Math.exp(-t * 16) * vel;
    });
  };

  const offset = Math.abs(Math.floor(seed)) % chords.length;
  for (let b = 0; b * bar < seconds; b++) {
    const at = b * bar;
    const chord = chords[(b + offset) % chords.length];
    chord.notes.slice(0, 4).forEach((m) => pad(at, midi(m), bar));
    // The music box: up the chord and back, an octave up, now and then a note left out.
    const arp = [0, 2, 4, 2, 1, 3, 4, 3].map((j) => chord.notes[j] + 12);
    arp.forEach((m, k) => {
      if (k > 0 && rnd() < 0.18) return;
      tine(at + k * beat * 0.5 + (rnd() - 0.5) * 0.01, midi(m), 0.05 + rnd() * 0.012, 0.3 + rnd() * 0.4);
    });
    sub(at, midi(chord.root), bar * 0.9);
    for (let k = 0; k < 4; k++) tick(at + k * beat, k % 2 ? 1500 : 2100, 0.05);
    if (b < 4 || b % 8 === 7) continue;
    kick(at);
    kick(at + beat * 2.5);
    brush(at + beat, 0.06);
    brush(at + beat * 3, 0.06);
  }
  const roomL = room(wetL, 0);
  const roomR = room(wetR, 23);
  for (let s = 0; s < n; s++) {
    roomL[s] += dry[s];
    roomR[s] += dry[s];
  }
  return stereoWav(roomL, roomR);
}

/**
 * A light, curious bed for the paper-look explainers, synthesised from scratch:
 * a marimba bouncing through C → G → Am → F at 104 BPM, a plucked upright-ish bass,
 * a soft shaker on the sixteenths, a gentle kick and finger snap. First two bars
 * marimba only; every eighth bar drops the drums so it breathes. Major key, so it
 * feels like discovering something, and quiet enough to sit under a voice.
 */
export function brightMusic(seconds: number, seed: number): Buffer {
  const BPM = 104;
  const beat = 60 / BPM;
  const bar = beat * 4;
  const n = Math.round(SR * seconds);
  const wetL = new Float32Array(n);
  const wetR = new Float32Array(n);
  const dry = new Float32Array(n);
  let state = (Math.abs(Math.floor(seed)) % 2147483646) + 1;
  const rnd = () => (state = (state * 16807) % 2147483647) / 2147483647;
  const chords = [
    { notes: [60, 64, 67, 72], root: 36 },
    { notes: [59, 62, 67, 71], root: 43 },
    { notes: [60, 64, 69, 72], root: 45 },
    { notes: [60, 65, 69, 72], root: 41 },
  ];
  const each = (start: number, len: number, f: (t: number, i: number) => void) => {
    const i0 = Math.round(start * SR);
    const count = Math.min(n - i0, Math.round(len * SR));
    for (let i = 0; i < count; i++) f(i / SR, i0 + i);
  };
  // Marimba: the note with its woody 4th partial that dies almost at once.
  const marimba = (at: number, freq: number, vel: number, pan: number) =>
    each(at, 1.1, (t, i) => {
      const env = Math.min(1, t / 0.002) * Math.exp(-t * 4.5);
      const x = (Math.sin(2 * Math.PI * freq * t) + 0.5 * Math.exp(-t * 30) * Math.sin(2 * Math.PI * freq * 4 * t) + 0.12 * Math.exp(-t * 12) * Math.sin(2 * Math.PI * freq * 10 * t)) * env * vel;
      wetL[i] += x * (1 - pan);
      wetR[i] += x * pan;
    });
  const pad = (at: number, freq: number, len: number) =>
    each(at, len, (t, i) => {
      const env = Math.sin(Math.PI * Math.min(1, t / len)) ** 1.5 * 0.014;
      wetL[i] += Math.sin(2 * Math.PI * freq * 0.997 * t) * env;
      wetR[i] += Math.sin(2 * Math.PI * freq * 1.003 * t) * env;
    });
  const bass = (at: number, freq: number, len: number) =>
    each(at, len, (t, i) => {
      const env = Math.min(1, t / 0.006) * Math.exp(-t * 5) * (t > len - 0.04 ? (len - t) / 0.04 : 1);
      const w = 2 * Math.PI * freq * t;
      dry[i] += (Math.sin(w) + 0.3 * Math.exp(-t * 14) * Math.sin(2 * w)) * env * 0.2;
    });
  const kick = (at: number) =>
    each(at, 0.28, (t, i) => {
      dry[i] += Math.sin(2 * Math.PI * (50 * t + (60 / 22) * (1 - Math.exp(-t * 22)))) * Math.exp(-t * 12) * 0.34;
    });
  const snap = (at: number) => {
    let last = 0;
    each(at, 0.12, (t, i) => {
      const noise = rnd() * 2 - 1;
      dry[i] += (noise - last) * Math.exp(-t * 45) * 0.07 + Math.sin(2 * Math.PI * 1300 * t) * Math.exp(-t * 90) * 0.03;
      last = noise;
    });
  };
  const shaker = (at: number, vel: number) => {
    let last = 0;
    each(at, 0.07, (t, i) => {
      const noise = rnd() * 2 - 1;
      dry[i] += (noise - last) * Math.min(1, t / 0.012) * Math.exp(-t * 55) * vel;
      last = noise;
    });
  };

  const offset = Math.abs(Math.floor(seed)) % chords.length;
  for (let b = 0; b * bar < seconds; b++) {
    const at = b * bar;
    const chord = chords[(b + offset) % chords.length];
    chord.notes.slice(0, 3).forEach((m) => pad(at, midi(m), bar));
    // A bouncy pattern on the eighths, now and then a note left out, a little pickup at the end of the bar.
    const pattern = [0, 2, 1, 3, 2, 0, 3, 1].map((j) => chord.notes[j] + 12);
    pattern.forEach((m, k) => {
      if (k > 0 && k !== 7 && rnd() < 0.2) return;
      marimba(at + k * beat * 0.5 + (rnd() - 0.5) * 0.008, midi(m), (k % 2 ? 0.035 : 0.05) + rnd() * 0.01, 0.25 + rnd() * 0.5);
    });
    bass(at, midi(chord.root), beat * 0.9);
    bass(at + beat * 1.5, midi(chord.root + 12), beat * 0.4);
    bass(at + beat * 2, midi(chord.root + 7), beat * 0.9);
    bass(at + beat * 3.5, midi(chord.root + 9), beat * 0.4);
    if (b < 2 || b % 8 === 7) continue;
    kick(at);
    kick(at + beat * 2);
    snap(at + beat);
    snap(at + beat * 3);
    for (let k = 0; k < 16; k++) shaker(at + k * beat * 0.25, k % 4 === 2 ? 0.045 : k % 2 ? 0.018 : 0.028);
  }
  const roomL = room(wetL, 0);
  const roomR = room(wetR, 23);
  for (let s = 0; s < n; s++) {
    roomL[s] += dry[s];
    roomR[s] += dry[s];
  }
  return stereoWav(roomL, roomR);
}

/**
 * A sea-voyage bed for the frost-look explainers, synthesised from scratch: a
 * lilting 6/8 (two dotted beats a bar at 66) — a celesta picking the chord, a soft
 * squeezebox-like pad breathing in and out, a round bass on each dotted beat and a
 * frame drum (boom … tak tak). Dm → Bb → F → C: a little mysterious, a little
 * adventurous. First two bars celesta and pad only; every eighth bar rests the drum.
 */
export function voyageMusic(seconds: number, seed: number): Buffer {
  const dotted = 60 / 66;
  const eighth = dotted / 3;
  const bar = dotted * 2;
  const n = Math.round(SR * seconds);
  const wetL = new Float32Array(n);
  const wetR = new Float32Array(n);
  const dry = new Float32Array(n);
  let state = (Math.abs(Math.floor(seed)) % 2147483646) + 1;
  const rnd = () => (state = (state * 16807) % 2147483647) / 2147483647;
  const chords = [
    { notes: [62, 65, 69, 74], root: 38 },
    { notes: [58, 62, 65, 70], root: 34 },
    { notes: [60, 65, 69, 72], root: 41 },
    { notes: [60, 64, 67, 72], root: 36 },
  ];
  const each = (start: number, len: number, f: (t: number, i: number) => void) => {
    const i0 = Math.round(start * SR);
    const count = Math.min(n - i0, Math.round(len * SR));
    for (let i = 0; i < count; i++) f(i / SR, i0 + i);
  };
  // Celesta: a bell-ish sine with a quick bright partial.
  const celesta = (at: number, freq: number, vel: number, pan: number) =>
    each(at, 1.6, (t, i) => {
      const env = Math.min(1, t / 0.003) * Math.exp(-t * 3.2);
      const x = (Math.sin(2 * Math.PI * freq * t) + 0.4 * Math.exp(-t * 14) * Math.sin(2 * Math.PI * freq * 3 * t) + 0.1 * Math.exp(-t * 6) * Math.sin(2 * Math.PI * freq * 2 * t)) * env * vel;
      wetL[i] += x * (1 - pan);
      wetR[i] += x * pan;
    });
  // Squeezebox pad: two slightly detuned reedy tones (odd harmonics), swelling with the bellows.
  const reed = (at: number, freq: number, len: number) =>
    each(at, len, (t, i) => {
      const bellows = Math.sin(Math.PI * Math.min(1, t / len)) ** 1.2 * (0.85 + 0.15 * Math.sin(2 * Math.PI * (1 / dotted) * t)) * 0.012;
      const tone = (f: number) => Math.sin(2 * Math.PI * f * t) + 0.33 * Math.sin(6 * Math.PI * f * t) + 0.15 * Math.sin(10 * Math.PI * f * t);
      wetL[i] += tone(freq * 0.997) * bellows;
      wetR[i] += tone(freq * 1.003) * bellows;
    });
  const bass = (at: number, freq: number, len: number) =>
    each(at, len, (t, i) => {
      const env = Math.min(1, t / 0.01) * Math.exp(-t * 2.5) * (t > len - 0.05 ? (len - t) / 0.05 : 1);
      dry[i] += Math.sin(2 * Math.PI * freq * t) * env * 0.2;
    });
  const boom = (at: number) =>
    each(at, 0.4, (t, i) => {
      dry[i] += Math.sin(2 * Math.PI * (70 * t + (40 / 15) * (1 - Math.exp(-t * 15)))) * Math.exp(-t * 8) * 0.3;
    });
  const tak = (at: number, vel: number) => {
    let lp = 0;
    each(at, 0.12, (t, i) => {
      lp += ((rnd() * 2 - 1) - lp) * 0.6;
      dry[i] += (lp * 0.7 + Math.sin(2 * Math.PI * 420 * t) * 0.5) * Math.exp(-t * 40) * vel;
    });
  };

  const offset = Math.abs(Math.floor(seed)) % chords.length;
  for (let b = 0; b * bar < seconds; b++) {
    const at = b * bar;
    const chord = chords[(b + offset) % chords.length];
    chord.notes.slice(0, 3).forEach((m) => reed(at, midi(m), bar));
    // The celesta rocks on the eighths: low-high-mid, low-high-mid, an octave up.
    const pattern = [0, 2, 1, 3, 2, 1].map((j) => chord.notes[j] + 12);
    pattern.forEach((m, k) => {
      if (k > 0 && rnd() < 0.15) return;
      celesta(at + k * eighth + (rnd() - 0.5) * 0.008, midi(m), (k % 3 === 0 ? 0.05 : 0.034) + rnd() * 0.008, 0.25 + rnd() * 0.5);
    });
    bass(at, midi(chord.root), dotted * 0.95);
    bass(at + dotted, midi(chord.root + 7), dotted * 0.95);
    if (b < 2 || b % 8 === 7) continue;
    boom(at);
    tak(at + eighth * 2, 0.06);
    boom(at + dotted);
    tak(at + dotted + eighth, 0.04);
    tak(at + dotted + eighth * 2, 0.06);
  }
  const roomL = room(wetL, 0);
  const roomR = room(wetR, 23);
  for (let s = 0; s < n; s++) {
    roomL[s] += dry[s];
    roomR[s] += dry[s];
  }
  return stereoWav(roomL, roomR);
}

/**
 * A horror bed for the horror-look explainers (Ulagam Ippo 12 on), synthesised from
 * scratch: a low D drone with a minor second rubbing against it, wind breathing in
 * and out, a music box playing a slow, slightly out-of-tune lullaby in D minor, a
 * cluster of high strings swelling now and then, a slow heartbeat in some stretches
 * and a deep boom every sixteen bars. At 60 BPM; quiet enough to sit under a voice.
 */
export function horrorMusic(seconds: number, seed: number): Buffer {
  const beat = 1;
  const bar = beat * 4;
  const n = Math.round(SR * seconds);
  const wetL = new Float32Array(n);
  const wetR = new Float32Array(n);
  const dry = new Float32Array(n);
  let state = (Math.abs(Math.floor(seed)) % 2147483646) + 1;
  const rnd = () => (state = (state * 16807) % 2147483647) / 2147483647;
  const each = (start: number, len: number, f: (t: number, i: number) => void) => {
    const i0 = Math.round(start * SR);
    const count = Math.min(n - i0, Math.round(len * SR));
    for (let i = 0; i < count; i++) f(i / SR, i0 + i);
  };

  // The drone, all the way through: D and A low down, an E-flat a minor second above the D, beating slowly.
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    const swell = 0.75 + 0.25 * Math.sin(2 * Math.PI * t / 23);
    const rub = 0.5 + 0.5 * Math.sin(2 * Math.PI * t / 41 + 1);
    const w = 2 * Math.PI * t;
    const l = Math.sin(w * midi(38) * 0.998) + 0.6 * Math.sin(w * midi(45) * 1.001) + 0.28 * rub * Math.sin(w * midi(51) * 0.997) + 0.2 * Math.sin(w * midi(26));
    const r = Math.sin(w * midi(38) * 1.002) + 0.6 * Math.sin(w * midi(45) * 0.999) + 0.28 * rub * Math.sin(w * midi(51) * 1.003) + 0.2 * Math.sin(w * midi(26));
    wetL[i] += l * swell * 0.02;
    wetR[i] += r * swell * 0.02;
  }
  // Wind: noise through a slow, wandering filter.
  {
    let low = 0;
    let band = 0;
    for (let i = 0; i < n; i++) {
      const t = i / SR;
      const k = 0.006 + 0.012 * (0.5 + 0.5 * Math.sin(t * 0.37 + Math.sin(t * 0.11) * 2));
      low += (rnd() * 2 - 1 - low) * k;
      band += (low - band) * 0.05;
      const x = (low - band) * (0.5 + 0.5 * Math.sin(t * 0.21)) * 0.5;
      wetL[i] += x;
      wetR[i] += x * 0.8;
    }
  }
  // Music box tine, its pitch wavering a little as if the spring is tired.
  const tine = (at: number, freq: number, vel: number, pan: number) =>
    each(at, 3, (t, i) => {
      const env = Math.min(1, t / 0.002) * Math.exp(-t * 1.6);
      const f = freq * (1 + 0.006 * Math.sin(t * 5.5));
      const x = (Math.sin(2 * Math.PI * f * t) + 0.3 * Math.exp(-t * 7) * Math.sin(2 * Math.PI * f * 5.4 * t)) * env * vel;
      wetL[i] += x * (1 - pan);
      wetR[i] += x * pan;
    });
  // A high string cluster: three close notes swelling up and away.
  const strings = (at: number, notes: number[], len: number) =>
    each(at, len, (t, i) => {
      const env = Math.sin(Math.PI * Math.min(1, t / len)) ** 2 * 0.008;
      let l = 0;
      let r = 0;
      for (const m of notes) {
        const f = midi(m) * (1 + 0.003 * Math.sin(t * 6 + m));
        l += Math.sin(2 * Math.PI * f * 0.999 * t) + 0.3 * Math.sin(4 * Math.PI * f * t);
        r += Math.sin(2 * Math.PI * f * 1.001 * t) + 0.3 * Math.sin(4 * Math.PI * f * t);
      }
      wetL[i] += l * env;
      wetR[i] += r * env;
    });
  const thump = (at: number, freq: number, vel: number) =>
    each(at, 0.35, (t, i) => {
      dry[i] += Math.sin(2 * Math.PI * (freq * t + (30 / 18) * (1 - Math.exp(-t * 18)))) * Math.exp(-t * 11) * vel;
    });
  const boom = (at: number) =>
    each(at, 3, (t, i) => {
      dry[i] += Math.sin(2 * Math.PI * (32 * t + (30 / 4) * (1 - Math.exp(-t * 4)))) * Math.exp(-t * 1.4) * 0.3;
    });

  // The lullaby, two bars a phrase, every other phrase left silent so it comes and goes.
  const phrases = [
    [62, 65, 69, 68],
    [67, 65, 64, 62],
    [62, 65, 69, 74],
    [73, 70, 69, 68],
  ];
  const offset = Math.abs(Math.floor(seed)) % phrases.length;
  for (let b = 0; b * bar < seconds; b++) {
    const at = b * bar;
    const phraseNo = Math.floor(b / 2);
    if (b >= 2 && phraseNo % 2 === 0 && b % 2 === 0) {
      const phrase = phrases[(phraseNo / 2 + offset) % phrases.length];
      phrase.forEach((m, k) => {
        if (k > 0 && rnd() < 0.12) return;
        tine(at + k * beat * 1.5 + (rnd() - 0.5) * 0.04, midi(m + 12), 0.05 + rnd() * 0.01, 0.3 + rnd() * 0.4);
      });
    }
    if (b % 8 === 4) strings(at, rnd() < 0.5 ? [74, 75, 78] : [81, 82, 85], bar * 2);
    // The heartbeat: bars 4–11 of every 24, slow and low.
    if (b % 24 >= 4 && b % 24 < 12) {
      for (const k of [0, 2]) {
        thump(at + k * beat, 52, 0.22);
        thump(at + k * beat + 0.28, 46, 0.15);
      }
    }
    if (b % 16 === 15) boom(at + beat * 2);
  }
  const roomL = room(wetL, 0);
  const roomR = room(wetR, 23);
  for (let s = 0; s < n; s++) {
    roomL[s] += dry[s];
    roomR[s] += dry[s];
  }
  return stereoWav(roomL, roomR);
}

/**
 * The ruins look's bed (video 13 on): a desert night. A tanpura-like drone on D (Pa–Sa–Sa–Sa
 * plucked in a slow cycle, bright and buzzing), sand wind in gusts, a lonely breathy flute
 * playing a few notes of a Bhairav-like phrase (D E♭ F♯ G A B♭ C♯) now and then, a low
 * frame-drum thud like distant footsteps in some bars, and a deep boom every sixteen bars.
 * At 56 BPM; all synthesised, so Content ID safe.
 */
export function ruinsMusic(seconds: number, seed: number): Buffer {
  const beat = 60 / 56;
  const bar = beat * 4;
  const n = Math.round(SR * seconds);
  const wetL = new Float32Array(n);
  const wetR = new Float32Array(n);
  const dry = new Float32Array(n);
  let state = (Math.abs(Math.floor(seed)) % 2147483646) + 1;
  const rnd = () => (state = (state * 16807) % 2147483647) / 2147483647;
  const each = (start: number, len: number, f: (t: number, i: number) => void) => {
    const i0 = Math.round(start * SR);
    const count = Math.min(n - i0, Math.round(len * SR));
    for (let i = 0; i < count; i++) f(i / SR, i0 + i);
  };
  // Tanpura string: many harmonics, a slow bloom of the upper ones (the jivari buzz), a long decay.
  const pluck = (at: number, freq: number, vel: number, pan: number) =>
    each(at, 4.5, (t, i) => {
      const env = Math.min(1, t / 0.01) * Math.exp(-t * 0.7);
      const bloom = 0.3 + 0.7 * Math.sin(Math.min(Math.PI / 2, t * 1.2));
      let x = 0;
      for (let h = 1; h <= 9; h++) x += (Math.sin(2 * Math.PI * freq * h * t * (1 + 0.0004 * h)) / h) * (h > 3 ? bloom : 1);
      x *= env * vel;
      wetL[i] += x * (1 - pan);
      wetR[i] += x * pan;
    });
  const SA = midi(50);
  const PA = midi(45);
  for (let at = 0; at < seconds; at += beat * 4) {
    pluck(at, PA, 0.016, 0.4);
    pluck(at + beat, SA * 2, 0.012, 0.6);
    pluck(at + beat * 2, SA * 2, 0.012, 0.55);
    pluck(at + beat * 3, SA, 0.018, 0.45);
  }
  // Wind: filtered noise rising and falling in gusts, a little whistle on top.
  {
    let low = 0;
    let band = 0;
    for (let i = 0; i < n; i++) {
      const t = i / SR;
      const g = 0.62 + 0.25 * Math.sin(t * 0.31) + 0.13 * Math.sin(t * 0.83 + 1.3);
      const k = 0.004 + 0.016 * g;
      low += (rnd() * 2 - 1 - low) * k;
      band += (low - band) * 0.04;
      const x = (low - band) * g * 0.7 + Math.sin(2 * Math.PI * (900 + 200 * Math.sin(t * 0.2)) * t) * 0.0015 * g * g;
      wetL[i] += x;
      wetR[i] += x * 0.85;
    }
  }
  // The flute: a sine with breath noise and a slow vibrato, sliding into each note.
  const flute = (at: number, from: number, to: number, len: number, vel: number) =>
    each(at, len, (t, i) => {
      const env = Math.min(1, t / 0.25) * Math.min(1, (len - t) / 0.5);
      const f = (from + (to - from) * Math.min(1, t / 0.12)) * (1 + 0.006 * Math.sin(2 * Math.PI * 5 * t) * Math.min(1, t / 0.6));
      const breath = (rnd() * 2 - 1) * 0.12;
      const x = (Math.sin(2 * Math.PI * f * t) + 0.15 * Math.sin(4 * Math.PI * f * t) + breath) * env * vel;
      wetL[i] += x * 0.6;
      wetR[i] += x * 0.4;
    });
  const phrases = [
    [74, 75, 74, 71, 69],
    [69, 70, 73, 74],
    [74, 79, 78, 75, 74],
    [62, 63, 66, 67, 69, 67],
  ];
  const offset = Math.abs(Math.floor(seed)) % phrases.length;
  const thud = (at: number, vel: number) =>
    each(at, 0.6, (t, i) => {
      dry[i] += (Math.sin(2 * Math.PI * (48 * t + 6 * (1 - Math.exp(-t * 14)))) * Math.exp(-t * 7) + (rnd() * 2 - 1) * Math.exp(-t * 60) * 0.3) * vel;
    });
  const boom = (at: number) =>
    each(at, 3.5, (t, i) => {
      dry[i] += Math.sin(2 * Math.PI * (30 * t + 7 * (1 - Math.exp(-t * 3)))) * Math.exp(-t * 1.2) * 0.3;
    });
  for (let b = 0; b * bar < seconds; b++) {
    const at = b * bar;
    // A phrase every 8 bars from bar 4, each note long and alone.
    if (b >= 4 && b % 8 === 4) {
      const ph = phrases[(Math.floor(b / 8) + offset) % phrases.length];
      let prev = midi(ph[0]);
      ph.forEach((m, k) => {
        const len = beat * (k === ph.length - 1 ? 3 : 1.5);
        flute(at + k * beat * 1.5, prev, midi(m), len, 0.022);
        prev = midi(m);
      });
    }
    // Footsteps: two slow thuds a bar in bars 8–15 of every 24.
    if (b % 24 >= 8 && b % 24 < 16) {
      thud(at, 0.2);
      thud(at + beat * 2, 0.15);
    }
    if (b % 16 === 15) boom(at + beat * 2);
  }
  const roomL = room(wetL, 0);
  const roomR = room(wetR, 23);
  for (let s = 0; s < n; s++) {
    roomL[s] += dry[s];
    roomR[s] += dry[s];
  }
  return stereoWav(roomL, roomR);
}

/**
 * The night-camera look's bed (video 14 on): found-footage tension. A low synth pulse on
 * every beat (C, filtered, with a sub), a thin high tone beating against its neighbour, soft
 * radio static that swells and fades, a ticking like the camera's motor, reversed-sounding
 * swells into every eighth bar and a hit every sixteen. At 80 BPM; all synthesised.
 */
export function nightcamMusic(seconds: number, seed: number): Buffer {
  const beat = 60 / 80;
  const bar = beat * 4;
  const n = Math.round(SR * seconds);
  const wetL = new Float32Array(n);
  const wetR = new Float32Array(n);
  const dry = new Float32Array(n);
  let state = (Math.abs(Math.floor(seed)) % 2147483646) + 1;
  const rnd = () => (state = (state * 16807) % 2147483647) / 2147483647;
  const each = (start: number, len: number, f: (t: number, i: number) => void) => {
    const i0 = Math.round(start * SR);
    const count = Math.min(n - i0, Math.round(len * SR));
    for (let i = 0; i < count; i++) f(i / SR, i0 + i);
  };
  // The thin high tone: two sines a few hertz apart, very quiet, all the way.
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    const sw = 0.6 + 0.4 * Math.sin(2 * Math.PI * t / 29);
    wetL[i] += (Math.sin(2 * Math.PI * 1568 * t) + Math.sin(2 * Math.PI * 1573.5 * t)) * 0.0016 * sw;
    wetR[i] += (Math.sin(2 * Math.PI * 1568.7 * t) + Math.sin(2 * Math.PI * 1574.2 * t)) * 0.0016 * sw;
  }
  // Radio static: noise through a band, swelling slowly.
  {
    let a = 0;
    let bnd = 0;
    for (let i = 0; i < n; i++) {
      const t = i / SR;
      const sw = Math.max(0, Math.sin(2 * Math.PI * t / 37 + 1)) ** 2;
      a += (rnd() * 2 - 1 - a) * 0.5;
      bnd += (a - bnd) * 0.12;
      const x = (a - bnd) * 0.03 * (0.3 + sw);
      wetL[i] += x;
      wetR[i] += x;
    }
  }
  const pulse = (at: number, freq: number, vel: number) =>
    each(at, beat * 0.9, (t, i) => {
      const env = Math.min(1, t / 0.01) * Math.exp(-t * 4);
      const saw = 2 * ((freq * t) % 1) - 1;
      const x = (saw * 0.35 + Math.sin(2 * Math.PI * freq * t) + 0.8 * Math.sin(Math.PI * freq * t)) * env * vel;
      dry[i] += x;
    });
  const tick = (at: number, vel: number) =>
    each(at, 0.03, (t, i) => {
      const x = (rnd() * 2 - 1) * Math.exp(-t * 300) * vel;
      wetL[i] += x * 0.7;
      wetR[i] += x;
    });
  const swell = (end: number, len: number) =>
    each(end - len, len, (t, i) => {
      const u = t / len;
      const env = u ** 3;
      const x = (Math.sin(2 * Math.PI * 220 * (1 + u * 0.5) * t) * 0.5 + (rnd() * 2 - 1) * 0.4) * env * 0.05;
      wetL[i] += x;
      wetR[i] += x;
    });
  const hit = (at: number) =>
    each(at, 2.5, (t, i) => {
      dry[i] += (Math.sin(2 * Math.PI * (36 * t + 6 * (1 - Math.exp(-t * 5)))) * Math.exp(-t * 1.6) + (rnd() * 2 - 1) * Math.exp(-t * 18) * 0.4) * 0.3;
    });
  const roots = [36, 36, 39, 34];
  const offset = Math.abs(Math.floor(seed)) % roots.length;
  for (let b = 0; b * bar < seconds; b++) {
    const at = b * bar;
    const root = midi(roots[(Math.floor(b / 4) + offset) % roots.length]);
    // The pulse from bar 2, dropping out for two bars in every sixteen so it breathes.
    if (b >= 2 && b % 16 < 14) for (let k = 0; k < 4; k++) pulse(at + k * beat, root, k === 0 ? 0.12 : 0.08);
    for (let k = 0; k < 8; k++) tick(at + k * beat * 0.5, k % 2 ? 0.02 : 0.035);
    if (b % 8 === 7) swell(at + bar, bar);
    if (b % 16 === 15) hit(at + bar);
  }
  const roomL = room(wetL, 0);
  const roomR = room(wetR, 23);
  for (let s = 0; s < n; s++) {
    roomL[s] += dry[s] * 0.8;
    roomR[s] += dry[s] * 0.8;
  }
  return stereoWav(roomL, roomR);
}

/**
 * The studio look's bed (video 15 on, YouTube for beginners): a bright, hopeful creator beat.
 * C → G → Am → F at 112 BPM: a soft four-on-the-floor kick, claps on 2 and 4, an off-beat
 * open hat, a pad that pumps with the kick, a round bass, and a marimba-like hook (FM, quick
 * decay) playing a two-bar figure that answers itself. Two bars of pad alone to start, every
 * eighth bar drops the drums and lifts into the next with a short noise riser. All synthesised.
 */
export function studioMusic(seconds: number, seed: number): Buffer {
  const beat = 60 / 112;
  const bar = beat * 4;
  const n = Math.round(SR * seconds);
  const wetL = new Float32Array(n);
  const wetR = new Float32Array(n);
  const dry = new Float32Array(n);
  let state = (Math.abs(Math.floor(seed)) % 2147483646) + 1;
  const rnd = () => (state = (state * 16807) % 2147483647) / 2147483647;
  const chords = [
    { notes: [60, 64, 67, 72], root: 36 },
    { notes: [59, 62, 67, 71], root: 43 },
    { notes: [57, 60, 64, 69], root: 45 },
    { notes: [57, 60, 65, 69], root: 41 },
  ];
  const each = (start: number, len: number, f: (t: number, i: number) => void) => {
    const i0 = Math.max(0, Math.round(start * SR));
    const count = Math.min(n - i0, Math.round(len * SR));
    for (let i = 0; i < count; i++) f(i / SR, i0 + i);
  };
  const kick = (at: number) =>
    each(at, 0.3, (t, i) => {
      const phase = 2 * Math.PI * (48 * t + (90 / 22) * (1 - Math.exp(-t * 22)));
      dry[i] += Math.sin(phase) * Math.exp(-t * 10) * 0.5;
    });
  const clap = (at: number) => {
    let last = 0;
    each(at, 0.22, (t, i) => {
      const noise = rnd() * 2 - 1;
      const hp = noise - last;
      last = noise;
      // Three quick bursts, then the tail: a hand clap rather than a snare.
      const burst = t < 0.03 ? (Math.floor(t / 0.01) % 2 === 0 ? 1 : 0.4) : Math.exp(-(t - 0.03) * 22);
      const x = hp * burst * 0.11;
      wetL[i] += x * 0.8;
      wetR[i] += x;
    });
  };
  const hat = (at: number, len: number, vel: number) => {
    let last = 0;
    each(at, len, (t, i) => {
      const noise = rnd() * 2 - 1;
      dry[i] += (noise - last) * Math.exp(-t * (len > 0.1 ? 18 : 80)) * vel;
      last = noise;
    });
  };
  const mallet = (at: number, freq: number, vel: number, pan: number) =>
    each(at, 0.6, (t, i) => {
      const w = 2 * Math.PI * freq * t;
      const x = Math.sin(w + 2.2 * Math.exp(-t * 30) * Math.sin(4 * w)) * Math.min(1, t / 0.002) * Math.exp(-t * 7) * vel;
      wetL[i] += x * (1 - pan);
      wetR[i] += x * pan;
    });
  const pad = (at: number, freq: number, len: number, pump: boolean) =>
    each(at, len, (t, i) => {
      const beatT = t % beat;
      const duck = pump ? 1 - 0.65 * Math.exp(-beatT * 9) : 1;
      const env = Math.sin(Math.PI * Math.min(1, t / len)) ** 0.8 * 0.022 * duck;
      wetL[i] += (Math.sin(2 * Math.PI * freq * 0.996 * t) + 0.3 * Math.sin(4 * Math.PI * freq * 0.996 * t)) * env;
      wetR[i] += (Math.sin(2 * Math.PI * freq * 1.004 * t) + 0.3 * Math.sin(4 * Math.PI * freq * 1.004 * t)) * env;
    });
  const bass = (at: number, freq: number, len: number) =>
    each(at, len, (t, i) => {
      const env = Math.min(1, t / 0.008) * Math.exp(-t * 3) * (t > len - 0.04 ? Math.max(0, (len - t) / 0.04) : 1);
      dry[i] += (Math.sin(2 * Math.PI * freq * t) + 0.25 * Math.tanh(2 * Math.sin(2 * Math.PI * freq * t))) * env * 0.16;
    });
  const riser = (end: number, len: number) =>
    each(end - len, len, (t, i) => {
      const u = t / len;
      const x = (rnd() * 2 - 1) * u ** 2.5 * 0.05;
      wetL[i] += x;
      wetR[i] += x;
    });
  // The hook: chord tones by index (0–3, 4 = the top an octave up), eighth-note steps, -1 a rest.
  const hookA = [2, -1, 3, 2, -1, 1, 2, -1];
  const hookB = [4, -1, 3, -1, 2, 1, 0, -1];

  const offset = Math.abs(Math.floor(seed)) % chords.length;
  for (let b = 0; b * bar < seconds; b++) {
    const at = b * bar;
    const chord = chords[(b + offset) % chords.length];
    const drums = b >= 2 && b % 8 !== 7;
    chord.notes.forEach((m) => pad(at, midi(m), bar, drums));
    if (b < 2) continue;
    if (drums) {
      for (let k = 0; k < 4; k++) {
        kick(at + k * beat);
        if (k === 1 || k === 3) clap(at + k * beat);
        hat(at + k * beat + beat / 2, 0.16, 0.035);
        hat(at + k * beat, 0.05, 0.015);
      }
      bass(at, midi(chord.root), beat * 0.8);
      bass(at + beat * 1.5, midi(chord.root), beat * 0.4);
      bass(at + beat * 2, midi(chord.root + 12), beat * 0.4);
      bass(at + beat * 3, midi(chord.root + 7), beat * 0.8);
    } else riser(at + bar, bar);
    // The hook from bar 4, in its two halves; held back on a breathing bar.
    if (b >= 4 && b % 8 !== 7) {
      const hook = b % 2 === 0 ? hookA : hookB;
      hook.forEach((j, k) => {
        if (j < 0 || rnd() < 0.08) return;
        const m = j === 4 ? chord.notes[0] + 12 : chord.notes[j];
        mallet(at + k * beat * 0.5 + (rnd() - 0.5) * 0.008, midi(m + 12), 0.05 + rnd() * 0.012, 0.35 + rnd() * 0.3);
      });
    }
  }
  const roomL = room(wetL, 0);
  const roomR = room(wetR, 23);
  for (let s = 0; s < n; s++) {
    roomL[s] += dry[s];
    roomR[s] += dry[s];
  }
  return stereoWav(roomL, roomR);
}

/** 16-bit stereo WAV of the two channels, brought to a peak of 0.7, faded in and out. */
function stereoWav(wetL: Float32Array, wetR: Float32Array): Buffer {
  const n = wetL.length;
  let peak = 1e-6;
  for (let s = 0; s < n; s++) peak = Math.max(peak, Math.abs(wetL[s]), Math.abs(wetR[s]));
  const gain = 0.7 / peak;
  const pcm = Buffer.alloc(n * 4);
  for (let s = 0; s < n; s++) {
    const fade = Math.min(1, s / (SR * 0.8), (n - s) / (SR * 1.2));
    pcm.writeInt16LE(Math.round(Math.max(-1, Math.min(1, wetL[s] * gain * fade)) * 32767), s * 4);
    pcm.writeInt16LE(Math.round(Math.max(-1, Math.min(1, wetR[s] * gain * fade)) * 32767), s * 4 + 2);
  }

  const header = Buffer.alloc(44);
  header.write("RIFF", 0, "ascii");
  header.writeUInt32LE(36 + pcm.length, 4);
  header.write("WAVEfmt ", 8, "ascii");
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20);
  header.writeUInt16LE(2, 22);
  header.writeUInt32LE(SR, 24);
  header.writeUInt32LE(SR * 4, 28);
  header.writeUInt16LE(4, 32);
  header.writeUInt16LE(16, 34);
  header.write("data", 36, "ascii");
  header.writeUInt32LE(pcm.length, 40);
  return Buffer.concat([header, pcm]);
}
