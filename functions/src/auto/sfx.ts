/**
 * Comedy sound effects for the AI Shorts, synthesised from scratch so they are
 * ours: a "ba-dum-tss" drum sting after the punch line.
 */

const SR = 48_000;

export type SfxKind =
  | "rimshot" | "whistle" | "doorbell" | "ring" | "ding" | "thud" | "whoosh" | "tick" | "pop"
  // The horror set (Ulagam Ippo 12 on): a door creak, a heartbeat, a scare sting, a jackal's howl, an owl, wind, a deep boom.
  | "creak" | "heartbeat" | "sting" | "howl" | "owl" | "wind" | "boom"
  // The 3D Shorts set (ex3d, Ulagam Ippo 27 on): water, metal, stone, an earthquake, a reveal chime, a build-up.
  | "splash" | "clang" | "grind" | "rumble" | "chime" | "rise";

/** Every kind sfxTrack knows (anything else would fall through to the rimshot). */
export const SFX_KINDS: readonly SfxKind[] = [
  "rimshot", "whistle", "doorbell", "ring", "ding", "thud", "whoosh", "tick", "pop",
  "creak", "heartbeat", "sting", "howl", "owl", "wind", "boom",
  "splash", "clang", "grind", "rumble", "chime", "rise",
];

export interface SfxEvent {
  /** Seconds from the start of the Short. */
  at: number;
  kind: SfxKind;
}

/** A tom hit: a sine dropping in pitch, with a click of noise at the front. */
function tom(out: Float32Array, at: number, from: number, to: number, gain: number, rnd: () => number) {
  const i0 = Math.round(at * SR);
  const len = Math.round(0.35 * SR);
  let phase = 0;
  for (let i = 0; i < len && i0 + i < out.length; i++) {
    const t = i / SR;
    const freq = to + (from - to) * Math.exp(-t * 18);
    phase += (2 * Math.PI * freq) / SR;
    const body = Math.sin(phase) * Math.exp(-t * 9);
    const click = (rnd() * 2 - 1) * Math.exp(-t * 120) * 0.6;
    out[i0 + i] += (body + click) * gain;
  }
}

/** A crash/hi-hat: bright noise that rings out. */
function cymbal(out: Float32Array, at: number, decay: number, gain: number, rnd: () => number) {
  const i0 = Math.round(at * SR);
  const len = Math.round(decay * 1.6 * SR);
  let last = 0;
  for (let i = 0; i < len && i0 + i < out.length; i++) {
    const t = i / SR;
    const noise = rnd() * 2 - 1;
    // A first difference keeps only the hiss: a cymbal, not a rumble.
    const bright = noise - last;
    last = noise;
    out[i0 + i] += bright * Math.exp(-t / (decay / 4)) * gain;
  }
}

/** A tone of `seconds` whose pitch follows `freq(t)`, shaped by `env(t)`. */
function tone(out: Float32Array, at: number, seconds: number, freq: (t: number) => number, env: (t: number) => number, gain: number) {
  const i0 = Math.round(at * SR);
  let phase = 0;
  for (let i = 0; i < seconds * SR && i0 + i < out.length; i++) {
    const t = i / SR;
    phase += (2 * Math.PI * freq(t)) / SR;
    // A touch of the second harmonic makes it less of a pure beep.
    out[i0 + i] += (Math.sin(phase) + 0.25 * Math.sin(2 * phase)) * env(t) * gain;
  }
}

/**
 * A mono 16-bit WAV, `seconds` long, with each effect at its time. `mix` (optional) adds more sound into the
 * float track (48 kHz) before it is written: the real recorded foley of the 3D Shorts (src/auto/foley.ts).
 */
export function sfxTrack(seconds: number, events: SfxEvent[], mix?: (out: Float32Array, rate: number) => void): Buffer {
  const n = Math.max(1, Math.round(seconds * SR));
  const out = new Float32Array(n);
  let state = 12345;
  const rnd = () => (state = (state * 16807) % 2147483647) / 2147483647;

  for (const { at, kind } of events) {
    switch (kind) {
      case "whistle": {
        // A pressure-cooker whistle: a shrill, wavering hiss-tone that swells and dies.
        tone(out, at, 1.1, (t) => 1900 + Math.sin(t * 40) * 60, (t) => Math.min(1, t * 8) * Math.max(0, 1 - t / 1.1), 0.18);
        cymbal(out, at, 1.0, 0.08, rnd);
        break;
      }
      case "doorbell":
        tone(out, at, 0.7, () => 988, (t) => Math.exp(-t * 4), 0.3);
        tone(out, at + 0.45, 1.0, () => 784, (t) => Math.exp(-t * 3), 0.3);
        break;
      case "ring":
        // A phone ringing: two quick trills.
        for (const start of [0, 0.5]) tone(out, at + start, 0.35, (t) => (Math.floor(t * 40) % 2 ? 1300 : 1000), () => 1, 0.12);
        break;
      case "ding":
        tone(out, at, 1.4, () => 1568, (t) => Math.exp(-t * 3), 0.25);
        break;
      case "thud":
        tom(out, at, 140, 50, 0.9, rnd);
        break;
      case "whoosh": {
        // Noise sweeping up and away.
        const i0 = Math.round(at * SR);
        let low = 0;
        for (let i = 0; i < 0.5 * SR && i0 + i < n; i++) {
          const t = i / SR;
          const k = 0.02 + 0.3 * (t / 0.5);
          low += (rnd() * 2 - 1 - low) * k;
          out[i0 + i] += low * Math.sin((Math.PI * t) / 0.5) * 0.5;
        }
        break;
      }
      case "tick":
        tone(out, at, 0.04, () => 2400, (t) => Math.exp(-t * 120), 0.25);
        break;
      case "pop":
        tone(out, at, 0.12, (t) => 400 + t * 4000, (t) => Math.exp(-t * 30), 0.3);
        break;
      case "creak": {
        // An old door: stick-slip clicks whose rate wanders, each ringing a woody resonance.
        const len = 1.3;
        let next = 0;
        for (let i = 0; i < len * SR; i++) {
          const t = i / SR;
          if (t < next) continue;
          const rate = 32 + 26 * Math.sin(t * 4.2) + 10 * Math.sin(t * 11 + 1);
          next = t + 1 / Math.max(14, rate);
          const vel = Math.sin((Math.PI * t) / len) * (0.7 + 0.3 * rnd());
          const i0 = Math.round((at + t) * SR);
          for (let k = 0; k < 0.03 * SR && i0 + k < n; k++) {
            const u = k / SR;
            out[i0 + k] += (Math.sin(2 * Math.PI * 760 * u) + 0.6 * Math.sin(2 * Math.PI * 1490 * u)) * Math.exp(-u * 160) * vel * 0.16;
          }
        }
        break;
      }
      case "heartbeat":
        // Lub-dub, twice.
        for (const beat of [0, 0.85]) {
          tom(out, at + beat, 75, 42, 0.75, rnd);
          tom(out, at + beat + 0.26, 62, 38, 0.5, rnd);
        }
        break;
      case "sting": {
        // A scare: a clash of high tones that bites and rings out, over a low hit and a burst of noise.
        for (const f of [880, 932, 1245, 1319]) tone(out, at, 1.6, (t) => f * (1 + 0.004 * Math.sin(t * 37)), (t) => Math.min(1, t * 60) * Math.exp(-t * 2.4), 0.05);
        tom(out, at, 90, 34, 0.9, rnd);
        cymbal(out, at, 0.5, 0.12, rnd);
        break;
      }
      case "howl": {
        // A jackal far off: a voice sliding up, wavering, and falling away, with two fading echoes.
        const howl = (start: number, gain: number) =>
          tone(
            out,
            start,
            2.2,
            (t) => (t < 0.7 ? 420 + 380 * (t / 0.7) : 800 - 260 * ((t - 0.7) / 1.5)) * (1 + 0.012 * Math.sin(t * 34)),
            (t) => Math.min(1, t * 5) * Math.max(0, 1 - t / 2.2) ** 0.7,
            gain,
          );
        howl(at, 0.12);
        howl(at + 0.32, 0.045);
        howl(at + 0.7, 0.02);
        break;
      }
      case "owl":
        // Hoo… hoo-hoo: soft low tones, the last two quick.
        for (const [d, len] of [[0, 0.5], [0.75, 0.22], [1.05, 0.55]] as const) tone(out, at + d, len, (t) => 380 - 30 * (t / len), (t) => Math.sin((Math.PI * t) / len) ** 1.5, 0.16);
        break;
      case "wind": {
        // Noise through a slowly opening and closing filter, swelling over three seconds.
        const i0 = Math.round(at * SR);
        let low = 0;
        let band = 0;
        for (let i = 0; i < 3 * SR && i0 + i < n; i++) {
          const t = i / SR;
          const k = 0.015 + 0.02 * (0.5 + 0.5 * Math.sin(t * 2.3));
          low += (rnd() * 2 - 1 - low) * k;
          band += (low - band) * 0.08;
          out[i0 + i] += (low - band) * Math.sin((Math.PI * t) / 3) * 2.2;
        }
        break;
      }
      case "boom": {
        // A deep hit that rolls on: a falling sub tone and a low rumble.
        tone(out, at, 2.2, (t) => 34 + 40 * Math.exp(-t * 6), (t) => Math.min(1, t * 80) * Math.exp(-t * 1.8), 0.7);
        const i0 = Math.round(at * SR);
        let low = 0;
        for (let i = 0; i < 1.8 * SR && i0 + i < n; i++) {
          const t = i / SR;
          low += (rnd() * 2 - 1 - low) * 0.02;
          out[i0 + i] += low * Math.exp(-t * 2.2) * 0.9;
        }
        break;
      }
      case "splash": {
        // Water: a low plop, then a spray of bright noise falling away, then a few droplets.
        tom(out, at, 220, 90, 0.35, rnd);
        const i0 = Math.round(at * SR);
        let last = 0, low = 0;
        for (let i = 0; i < 0.9 * SR && i0 + i < n; i++) {
          const t = i / SR;
          const x = rnd() * 2 - 1;
          low += (x - low) * 0.35;
          const hiss = low - last;
          last = low;
          out[i0 + i] += hiss * Math.min(1, t * 60) * Math.exp(-t * 5) * 0.9;
        }
        for (let d = 0; d < 4; d++) {
          const s = at + 0.25 + d * 0.13 + rnd() * 0.06;
          tone(out, s, 0.07, (t) => 900 + 1400 * (t / 0.07) + d * 120, (t) => Math.exp(-t * 60), 0.1);
        }
        break;
      }
      case "clang":
        // Metal struck: inharmonic partials that ring, a bright click at the front.
        for (const [f, g, d] of [[523, 0.16, 2.2], [1318, 0.1, 3], [2093, 0.07, 4.5], [3389, 0.04, 6]] as const)
          tone(out, at, 1.6, () => f, (t) => Math.min(1, t * 400) * Math.exp(-t * d), g);
        cymbal(out, at, 0.12, 0.15, rnd);
        break;
      case "grind": {
        // Heavy stone dragged on stone or sand: low, rough noise with a wandering judder.
        const i0 = Math.round(at * SR);
        const len = 1.2;
        let low = 0;
        for (let i = 0; i < len * SR && i0 + i < n; i++) {
          const t = i / SR;
          low += (rnd() * 2 - 1 - low) * 0.06;
          const judder = 0.6 + 0.4 * Math.abs(Math.sin(t * 38 + Math.sin(t * 7) * 2));
          out[i0 + i] += low * judder * Math.sin((Math.PI * t) / len) ** 0.6 * 1.4;
        }
        tom(out, at + len - 0.15, 80, 45, 0.45, rnd);
        break;
      }
      case "rumble": {
        // An earthquake: a deep rolling rumble that shakes in and out over two seconds.
        const i0 = Math.round(at * SR);
        let low = 0;
        for (let i = 0; i < 2.2 * SR && i0 + i < n; i++) {
          const t = i / SR;
          low += (rnd() * 2 - 1 - low) * 0.012;
          const shake = 0.55 + 0.45 * Math.sin(t * 17 + Math.sin(t * 5) * 3);
          out[i0 + i] += low * shake * Math.sin((Math.PI * t) / 2.2) * 3.2;
        }
        tone(out, at, 2.2, (t) => 38 + 6 * Math.sin(t * 9), (t) => Math.sin((Math.PI * t) / 2.2) * 0.8, 0.3);
        break;
      }
      case "chime":
        // A reveal: three bright bell notes going up, ringing on together.
        [1319, 1661, 1976].forEach((f, j) => tone(out, at + j * 0.09, 1.6, () => f, (t) => Math.min(1, t * 300) * Math.exp(-t * 2.6), 0.11));
        break;
      case "rise":
        // A build-up into a reveal: noise and a tone sweeping up over 0.9 s, cut clean at the top.
        tone(out, at, 0.9, (t) => 220 * 2 ** (t * 2.6), (t) => (t / 0.9) ** 2 * Math.min(1, (0.9 - t) * 60), 0.07);
        {
          const i0 = Math.round(at * SR);
          let low = 0;
          for (let i = 0; i < 0.9 * SR && i0 + i < n; i++) {
            const t = i / SR;
            low += (rnd() * 2 - 1 - low) * (0.03 + 0.4 * (t / 0.9));
            out[i0 + i] += low * (t / 0.9) ** 2 * Math.min(1, (0.9 - t) * 60) * 0.35;
          }
        }
        break;
      default:
        // Ba… dum… tss.
        tom(out, at, 260, 170, 0.55, rnd);
        tom(out, at + 0.17, 190, 115, 0.6, rnd);
        tom(out, at + 0.36, 120, 70, 0.35, rnd);
        cymbal(out, at + 0.36, 0.9, 0.22, rnd);
    }
  }
  mix?.(out, SR);

  const pcm = Buffer.alloc(n * 2);
  for (let i = 0; i < n; i++) pcm.writeInt16LE(Math.round(Math.max(-1, Math.min(1, out[i])) * 32767), i * 2);
  const header = Buffer.alloc(44);
  header.write("RIFF", 0, "ascii");
  header.writeUInt32LE(36 + pcm.length, 4);
  header.write("WAVEfmt ", 8, "ascii");
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20);
  header.writeUInt16LE(1, 22);
  header.writeUInt32LE(SR, 24);
  header.writeUInt32LE(SR * 2, 28);
  header.writeUInt16LE(2, 32);
  header.writeUInt16LE(16, 34);
  header.write("data", 36, "ascii");
  header.writeUInt32LE(pcm.length, 40);
  return Buffer.concat([header, pcm]);
}
