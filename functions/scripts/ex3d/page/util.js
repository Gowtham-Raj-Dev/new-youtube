/**
 * ex3d shared helpers: easing and timing, seeded randomness, canvas textures, sky gradients.
 * Everything here is a pure function of its inputs, so frames can be drawn in any order.
 */
import * as THREE from "three";

// ───────────────────────── helpers ─────────────────────────
export const clamp01 = (x) => Math.min(1, Math.max(0, x));
export const ease = (x) => {
  x = clamp01(x);
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
};
export const lerp = (a, b, k) => a + (b - a) * k;
/** 0 → 1 between a and b, eased. */
export const k = (t, a, b) => ease((t - a) / (b - a));
/** 0 → 1 → 0: in over `fi` s from a, out over `fo` s before b. */
export const win = (t, a, b, fi = 0.35, fo = 0.35) => Math.min(k(t, a, a + fi), 1 - k(t, b - fo, b));
export const fract = (x) => x - Math.floor(x);
export const hash = (i, s = 0) => fract(Math.sin(i * 127.1 + s * 311.7 + 13.13) * 43758.5453);
export function rng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A canvas texture drawn by `draw(g, size, rnd)`. */
export function tex(size, draw, { repeat = [1, 1], color = true, seed = 1 } = {}) {
  const c = document.createElement("canvas");
  c.width = c.height = size;
  const g = c.getContext("2d");
  draw(g, size, rng(seed));
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(repeat[0], repeat[1]);
  t.anisotropy = 8;
  if (color) t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
/** Soft blotches (blurred), then fine speckles: organic colour variation. */
export function blotch(g, s, r, base, soft, fine) {
  g.fillStyle = base;
  g.fillRect(0, 0, s, s);
  g.filter = `blur(${Math.round(s / 40)}px)`;
  for (const [n, rad, cols, a] of soft)
    for (let i = 0; i < n; i++) {
      g.globalAlpha = a * (0.4 + 0.6 * r());
      g.fillStyle = cols[Math.floor(r() * cols.length)];
      const x = r() * s, y = r() * s, rr = rad * (0.4 + r());
      for (const dx of [-s, 0, s]) for (const dy of [-s, 0, s]) {
        g.beginPath();
        g.arc(x + dx, y + dy, rr, 0, 7);
        g.fill();
      }
    }
  g.filter = "none";
  for (const [n, rad, cols, a] of fine)
    for (let i = 0; i < n; i++) {
      g.globalAlpha = a * (0.3 + 0.7 * r());
      g.fillStyle = cols[Math.floor(r() * cols.length)];
      g.beginPath();
      g.arc(r() * s, r() * s, rad * (0.3 + r()), 0, 7);
      g.fill();
    }
  g.globalAlpha = 1;
}

/** Sky gradient as a flat background. */
export function sky(top, bottom) {
  return tex(256, (g, s) => {
    const gr = g.createLinearGradient(0, 0, 0, s);
    gr.addColorStop(0, top);
    gr.addColorStop(1, bottom);
    g.fillStyle = gr;
    g.fillRect(0, 0, s, s);
  });
}
