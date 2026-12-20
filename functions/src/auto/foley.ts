/**
 * Real recorded foley for the 3D Shorts (Ulagam Ippo 37 on): every `<name>.wav` in a folder
 * (scripts/ex3d/assets/sfx-real) is a sound kind `<name>`. Recordings of 8 s or more are ambience beds
 * (wind, waves, birds, rain…), shorter ones are one-off foley (a splash, a tap, a rustle…).
 *
 * Each file is levelled when it is loaded, so the same gain sounds about as loud for every file: a bed's
 * overall RMS is set to -20 dBFS, a one-off's loudest 250 ms to -18 dBFS (its peak kept under -4 dBFS).
 * Then a cue's `gain` scales it.
 *
 * Cue options: `len` seconds to play (longer than the file = it loops with a 1 s equal-power crossfade),
 * `from` seconds into the file to start at, `fade` seconds of fade-in/out (a number, or [in, out]),
 * `gain` (default 0.22 for a bed, 0.4 for a one-off).
 */
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

export interface FoleyOpts {
  len?: number;
  from?: number;
  fade?: number | [number, number];
  gain?: number;
}
export interface FoleyEvent extends FoleyOpts {
  at: number;
  kind: string;
}

const BED_SECONDS = 8;
const BED_RMS = 10 ** (-20 / 20);
const SHOT_PEAK_WIN = 10 ** (-18 / 20);
const SHOT_PEAK = 10 ** (-4 / 20);

/** Every kind in the folder (file names without .wav), sorted. */
export function foleyKinds(dir: string): string[] {
  if (!existsSync(dir)) return [];
  return readdirSync(dir)
    .filter((f) => f.toLowerCase().endsWith(".wav"))
    .map((f) => f.slice(0, -4))
    .sort();
}

/** A WAV (PCM 16/24/32-bit or float, any rate, mono or more channels) as mono floats. */
function readWav(file: string): { rate: number; x: Float32Array } {
  const b = readFileSync(file);
  if (b.toString("ascii", 0, 4) !== "RIFF" || b.toString("ascii", 8, 12) !== "WAVE") throw new Error(`${file}: not a WAV file`);
  let p = 12;
  let fmt: { tag: number; ch: number; rate: number; bits: number } | null = null;
  let data: Buffer | null = null;
  while (p + 8 <= b.length) {
    const id = b.toString("ascii", p, p + 4);
    const size = b.readUInt32LE(p + 4);
    if (id === "fmt ") {
      let tag = b.readUInt16LE(p + 8);
      // WAVE_FORMAT_EXTENSIBLE: the real format is the first 2 bytes of the sub-format GUID.
      if (tag === 0xfffe && size >= 26) tag = b.readUInt16LE(p + 32);
      fmt = { tag, ch: b.readUInt16LE(p + 10), rate: b.readUInt32LE(p + 12), bits: b.readUInt16LE(p + 22) };
    } else if (id === "data") data = b.subarray(p + 8, Math.min(b.length, p + 8 + size));
    p += 8 + size + (size & 1);
  }
  if (!fmt || !data) throw new Error(`${file}: no fmt/data chunk`);
  const bps = fmt.bits / 8;
  const n = Math.floor(data.length / bps / fmt.ch);
  const x = new Float32Array(n);
  const read =
    fmt.tag === 3
      ? (o: number) => (fmt!.bits === 64 ? data!.readDoubleLE(o) : data!.readFloatLE(o))
      : fmt.bits === 16
        ? (o: number) => data!.readInt16LE(o) / 32768
        : fmt.bits === 24
          ? (o: number) => data!.readIntLE(o, 3) / 8388608
          : fmt.bits === 32
            ? (o: number) => data!.readInt32LE(o) / 2147483648
            : (o: number) => (data!.readUInt8(o) - 128) / 128;
  for (let i = 0; i < n; i++) {
    let s = 0;
    for (let c = 0; c < fmt.ch; c++) s += read((i * fmt.ch + c) * bps);
    x[i] = s / fmt.ch;
  }
  return { rate: fmt.rate, x };
}

/** Linear-interpolation resample (the recordings are 48 kHz already; this is for any other file). */
function resample(x: Float32Array, from: number, to: number): Float32Array {
  if (from === to) return x;
  const n = Math.max(1, Math.round((x.length * to) / from));
  const y = new Float32Array(n);
  const step = from / to;
  for (let i = 0; i < n; i++) {
    const p = i * step;
    const k = Math.floor(p);
    const f = p - k;
    const a = x[Math.min(k, x.length - 1)];
    const b = x[Math.min(k + 1, x.length - 1)];
    y[i] = a + (b - a) * f;
  }
  return y;
}

type Clip = { x: Float32Array; bed: boolean };
const cache = new Map<string, Clip>();

/** A file at `rate`, levelled (see the top). */
function clip(dir: string, kind: string, rate: number): Clip {
  const key = `${dir}|${kind}|${rate}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const file = join(dir, `${kind}.wav`);
  if (!existsSync(file)) throw new Error(`No foley file for "${kind}" (${file})`);
  const w = readWav(file);
  const bed = w.x.length / w.rate >= BED_SECONDS;
  let norm: number;
  if (bed) {
    let ss = 0;
    for (const v of w.x) ss += v * v;
    norm = BED_RMS / Math.max(1e-6, Math.sqrt(ss / w.x.length));
  } else {
    // The loudest 250 ms window (hop 25 ms).
    const W = Math.max(1, Math.min(w.x.length, Math.round(0.25 * w.rate)));
    const hop = Math.max(1, Math.round(0.025 * w.rate));
    let best = 0;
    for (let i = 0; i + W <= w.x.length; i += hop) {
      let s = 0;
      for (let k = i; k < i + W; k++) s += w.x[k] * w.x[k];
      best = Math.max(best, s / W);
    }
    norm = SHOT_PEAK_WIN / Math.max(1e-6, Math.sqrt(best));
    // Sharp transients (knocks, taps, paper) are kept below -4 dBFS at gain 1, so they never click out.
    let peak = 0;
    for (const v of w.x) peak = Math.max(peak, Math.abs(v));
    norm = Math.min(norm, SHOT_PEAK / Math.max(1e-6, peak));
  }
  const x = resample(w.x, w.rate, rate);
  for (let i = 0; i < x.length; i++) x[i] *= norm;
  const c = { x, bed };
  cache.set(key, c);
  return c;
}

/** Whether a kind is a bed (8 s+ recording). */
export function foleyIsBed(dir: string, kind: string, rate = 48_000): boolean {
  return clip(dir, kind, rate).bed;
}

/** How many seconds a cue plays (its `len`, or the rest of the file after `from`). */
export function foleyLength(dir: string, ev: FoleyEvent, rate = 48_000): number {
  const c = clip(dir, ev.kind, rate);
  const rest = Math.max(0.05, c.x.length / rate - (ev.from ?? 0));
  return +(ev.len ?? rest).toFixed(3);
}

/** Adds each cue into `out` (a mono float track at `rate`). */
export function mixFoley(out: Float32Array, rate: number, dir: string, events: FoleyEvent[]) {
  for (const ev of events) {
    const c = clip(dir, ev.kind, rate);
    const src = c.x;
    const L = Math.max(1, Math.round(foleyLength(dir, ev, rate) * rate));
    const s0 = Math.min(src.length - 1, Math.max(0, Math.round((ev.from ?? 0) * rate)));
    // The piece: the file from `from`, then the whole file again with a crossfade, as often as needed.
    const buf = new Float32Array(L);
    const xf = Math.max(1, Math.round(Math.min(1, src.length / rate / 4) * rate));
    let w = 0;
    let s = s0;
    let first = true;
    while (w < L) {
      const n = src.length - s;
      for (let k = 0; k < n && w + k < L; k++) {
        if (!first && k < xf) {
          // Equal power: the tail already in buf fades out as the new pass fades in.
          const th = (k / xf) * (Math.PI / 2);
          buf[w + k] = buf[w + k] * Math.cos(th) + src[s + k] * Math.sin(th);
        } else buf[w + k] = src[s + k];
      }
      if (w + n >= L) break;
      // (A `from` right at the end of the file: no room for a crossfade, the next pass just follows.)
      const overlap: number = first && n <= xf ? 0 : xf;
      w += n - overlap;
      s = 0;
      first = overlap === 0;
    }
    // Fades (raised cosine) and gain.
    const [fi, fo] = Array.isArray(ev.fade) ? ev.fade : ev.fade != null ? [ev.fade, ev.fade] : c.bed ? [1, 1] : [0.005, 0.06];
    const nIn = Math.min(Math.floor(L / 2), Math.round(fi * rate));
    const nOut = Math.min(Math.floor(L / 2), Math.round(fo * rate));
    const gain = ev.gain ?? (c.bed ? 0.22 : 0.4);
    const i0 = Math.round(ev.at * rate);
    for (let k = 0; k < L && i0 + k < out.length; k++) {
      if (i0 + k < 0) continue;
      let g = gain;
      if (k < nIn) g *= 0.5 - 0.5 * Math.cos((Math.PI * k) / nIn);
      if (k >= L - nOut) g *= 0.5 - 0.5 * Math.cos((Math.PI * (L - k)) / nOut);
      out[i0 + k] += buf[k] * g;
    }
  }
}
