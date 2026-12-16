/**
 * Ulagam Ippo 3D Shorts — the picture for "16 Paati Veedu Design", drawn with three.js.
 * Every model is built here from code (lathe profiles, boxes, tubes, canvas textures): nothing is
 * downloaded, so there is nothing anyone else owns in the picture.
 *
 * The recorder calls window.__setup(timeline) once, then window.__frame(t) for every frame; all
 * motion is a pure function of t, so any frame can be drawn in any order.
 */
import * as THREE from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";

const W = 1080;
const H = 1920;
const V2 = THREE.Vector2;
const V3 = THREE.Vector3;

const canvas = document.getElementById("c");
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true, powerPreference: "high-performance" });
renderer.setPixelRatio(1);
renderer.setSize(W, H, false);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.0;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const ENV = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;
const camera = new THREE.PerspectiveCamera(38, W / H, 0.01, 200);

// ───────────────────────── helpers ─────────────────────────
const clamp01 = (x) => Math.min(1, Math.max(0, x));
const ease = (x) => {
  x = clamp01(x);
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
};
const lerp = (a, b, k) => a + (b - a) * k;
/** 0 → 1 between a and b, eased. */
const k = (t, a, b) => ease((t - a) / (b - a));
/** 0 → 1 → 0: in over `fi` s from a, out over `fo` s before b. */
const win = (t, a, b, fi = 0.35, fo = 0.35) => Math.min(k(t, a, a + fi), 1 - k(t, b - fo, b));
const fract = (x) => x - Math.floor(x);
const hash = (i, s = 0) => fract(Math.sin(i * 127.1 + s * 311.7 + 13.13) * 43758.5453);
function rng(seed) {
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
function tex(size, draw, { repeat = [1, 1], color = true, seed = 1 } = {}) {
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
function blotch(g, s, r, base, soft, fine) {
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

// ───────────────────────── textures & materials ─────────────────────────
const T = {};
const M = {};
function buildMaterials() {
  T.clay = tex(1024, (g, s, r) => {
    blotch(g, s, r, "#a4522c", [[90, 60, ["#8e4222", "#b8643a", "#c27048", "#7d3a1e"], 0.45]], [[9000, 1.6, ["#5e2a12", "#d08a5c", "#7a3818"], 0.35]]);
    // Wheel rings (rings run around the pot: horizontal in the lathe's UVs).
    for (let i = 0; i < 70; i++) {
      g.globalAlpha = 0.05 + r() * 0.08;
      g.fillStyle = r() < 0.5 ? "#5a2810" : "#d7956a";
      g.fillRect(0, r() * s, s, 1 + r() * 3);
    }
    g.globalAlpha = 1;
  }, { repeat: [3, 1], seed: 11 });
  T.clayBump = tex(512, (g, s, r) => {
    blotch(g, s, r, "#808080", [[60, 30, ["#707070", "#909090"], 0.5]], [[5000, 1.4, ["#505050", "#b0b0b0"], 0.6]]);
    for (let i = 0; i < 50; i++) {
      g.globalAlpha = 0.25;
      g.fillStyle = r() < 0.5 ? "#606060" : "#a0a0a0";
      g.fillRect(0, r() * s, s, 1 + r() * 2);
    }
    g.globalAlpha = 1;
  }, { repeat: [3, 1], color: false, seed: 12 });
  M.clay = new THREE.MeshStandardMaterial({ map: T.clay, bumpMap: T.clayBump, bumpScale: 2, roughness: 0.86, envMapIntensity: 0.55, side: THREE.DoubleSide });
  // The cut face of a clay wall, full of tiny pores.
  T.cut = tex(512, (g, s, r) => {
    blotch(g, s, r, "#8a3c1e", [[40, 30, ["#7a3216", "#9c4826"], 0.5]], [[260, 2.6, ["#2a0f04"], 0.9], [500, 1.3, ["#3a1608"], 0.8]]);
  }, { repeat: [14, 14], seed: 13 });
  M.cut = new THREE.MeshStandardMaterial({ map: T.cut, roughness: 0.95, side: THREE.DoubleSide, envMapIntensity: 0.4, polygonOffset: true, polygonOffsetFactor: -1 });
  // Unbaked mud (the kudhir): paler, greyer, with straw flecks.
  T.mud = tex(1024, (g, s, r) => {
    blotch(g, s, r, "#9c7a58", [[80, 70, ["#8a6a4a", "#b08e68", "#7e6044"], 0.5]], [[6000, 1.8, ["#5e4630", "#c4a47c"], 0.4], [500, 1, ["#d8c088"], 0.6]]);
    g.strokeStyle = "#d9c38f";
    for (let i = 0; i < 220; i++) {
      g.globalAlpha = 0.25 + r() * 0.3;
      g.lineWidth = 1 + r();
      const x = r() * s, y = r() * s, a = r() * Math.PI, l = 6 + r() * 16;
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l);
      g.stroke();
    }
    g.globalAlpha = 1;
  }, { repeat: [2, 2], seed: 14 });
  M.mud = new THREE.MeshStandardMaterial({ map: T.mud, bumpMap: T.clayBump, bumpScale: 3, roughness: 0.95, envMapIntensity: 0.45, side: THREE.DoubleSide });
  M.mudCut = new THREE.MeshStandardMaterial({ map: T.mud, color: 0xb09070, roughness: 1, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -1 });
  // Cow-dung swept mud floor.
  T.floor = tex(1024, (g, s, r) => {
    blotch(g, s, r, "#6e5636", [[120, 80, ["#5f4a2e", "#7d6442", "#665032", "#7a5c38"], 0.5]], [[7000, 1.5, ["#4a3820", "#8e7450"], 0.35]]);
    g.strokeStyle = "#4f3d24";
    for (let i = 0; i < 160; i++) {
      g.globalAlpha = 0.08;
      g.lineWidth = 6 + r() * 10;
      const x = r() * s, y = r() * s;
      g.beginPath();
      g.arc(x, y, 40 + r() * 80, r() * 6, r() * 6 + 1.5);
      g.stroke();
    }
    g.globalAlpha = 1;
  }, { repeat: [4, 4], seed: 15 });
  M.floor = new THREE.MeshStandardMaterial({ map: T.floor, roughness: 0.9, envMapIntensity: 0.4 });
  // Lime-washed wall with a red ochre (kaavi) band at the foot.
  T.wall = tex(1024, (g, s, r) => {
    blotch(g, s, r, "#ece3d2", [[90, 90, ["#e0d4bf", "#f4ecdc", "#d8cbb2", "#e6dcc8"], 0.55]], [[3000, 1.4, ["#cbbca0", "#fffaf0"], 0.4]]);
  }, { repeat: [3, 2], seed: 16 });
  M.wall = new THREE.MeshStandardMaterial({ map: T.wall, roughness: 0.95, envMapIntensity: 0.5 });
  T.ochre = tex(512, (g, s, r) => {
    blotch(g, s, r, "#8e3320", [[60, 50, ["#7e2a18", "#a03c26", "#86301c"], 0.5]], [[2500, 1.4, ["#5a1a0c", "#b8583c"], 0.35]]);
  }, { repeat: [4, 1], seed: 17 });
  M.ochre = new THREE.MeshStandardMaterial({ map: T.ochre, roughness: 0.92 });
  T.wood = tex(512, (g, s, r) => {
    g.fillStyle = "#5c3a1e";
    g.fillRect(0, 0, s, s);
    for (let i = 0; i < 140; i++) {
      g.globalAlpha = 0.12 + r() * 0.2;
      g.fillStyle = r() < 0.5 ? "#3c2410" : "#7a5230";
      const y = r() * s;
      g.fillRect(0, y, s, 1 + r() * 4);
    }
    g.globalAlpha = 1;
  }, { repeat: [1, 2], seed: 18 });
  M.wood = new THREE.MeshStandardMaterial({ map: T.wood, roughness: 0.7, envMapIntensity: 0.5 });
  T.rope = tex(256, (g, s, r) => {
    g.fillStyle = "#a07a48";
    g.fillRect(0, 0, s, s);
    g.strokeStyle = "#5c4022";
    g.lineWidth = 7;
    for (let i = -4; i < 8; i++) {
      g.beginPath();
      g.moveTo(i * 40, 0);
      g.lineTo(i * 40 + s * 0.7, s);
      g.stroke();
    }
    for (let i = 0; i < 400; i++) {
      g.fillStyle = r() < 0.5 ? "#c49a62" : "#6e5030";
      g.fillRect(r() * s, r() * s, 2, 2);
    }
  }, { repeat: [1, 40], seed: 19 });
  M.rope = new THREE.MeshStandardMaterial({ map: T.rope, roughness: 1, envMapIntensity: 0.3 });
  M.brass = new THREE.MeshStandardMaterial({ color: 0xc99a3e, metalness: 1, roughness: 0.28, envMapIntensity: 1.1 });
  M.gold = new THREE.MeshStandardMaterial({ color: 0xffc94a, metalness: 1, roughness: 0.18, envMapIntensity: 1.4 });
  // Solid water (a see-through lathe showed its segment seams as stripes).
  M.water = new THREE.MeshPhysicalMaterial({ color: 0x4f9fc4, roughness: 0.08, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.05, envMapIntensity: 1.3, side: THREE.DoubleSide });
  M.drop = new THREE.MeshStandardMaterial({ color: 0x9fb8c8, roughness: 0.02, metalness: 0.1, transparent: true, opacity: 0.4, envMapIntensity: 2.2 });
  M.seep = new THREE.MeshStandardMaterial({ color: 0x5ec8ff, emissive: 0x1d7ec4, emissiveIntensity: 0.9, roughness: 0.1 });
  M.cloth = new THREE.MeshStandardMaterial({ color: 0xf2ede2, roughness: 0.95 });
  M.white = new THREE.MeshStandardMaterial({ color: 0xf6f1e6, roughness: 0.6 });
  // Paddy: two layers — old grain darker, new grain bright gold.
  const grain = (base, cols, seed) => tex(512, (g, s, r) => {
    g.fillStyle = base;
    g.fillRect(0, 0, s, s);
    for (let i = 0; i < 1700; i++) {
      const x = r() * s, y = r() * s, a = r() * Math.PI;
      g.save();
      g.translate(x, y);
      g.rotate(a);
      g.fillStyle = cols[Math.floor(r() * cols.length)];
      g.strokeStyle = "rgba(60,36,8,.55)";
      g.lineWidth = 1.5;
      g.beginPath();
      g.ellipse(0, 0, 13, 5, 0, 0, 7);
      g.fill();
      g.stroke();
      g.fillStyle = "rgba(255,240,190,.35)";
      g.beginPath();
      g.ellipse(-2, -1.5, 7, 1.6, 0, 0, 7);
      g.fill();
      g.restore();
    }
  }, { repeat: [5, 5], seed });
  T.grainOld = grain("#7a5a26", ["#9c7432", "#8a6428", "#a8823e", "#7e5e24"], 21);
  T.grainNew = grain("#b88a32", ["#e2b552", "#d6a640", "#efc664", "#c99a3c"], 22);
  M.grainOld = new THREE.MeshStandardMaterial({ map: T.grainOld, roughness: 0.85, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2 });
  M.grainNew = new THREE.MeshStandardMaterial({ map: T.grainNew, roughness: 0.8, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2 });
  M.grainBit = new THREE.MeshStandardMaterial({ color: 0xe0b04e, roughness: 0.7 });
  M.leaf = new THREE.MeshStandardMaterial({ color: 0x3f7f2a, roughness: 0.6, side: THREE.DoubleSide });
  T.sand = tex(512, (g, s, r) => {
    blotch(g, s, r, "#6e5434", [[50, 40, ["#5e4628", "#7a5e3c"], 0.5]], [[9000, 1.2, ["#3e2c18", "#9a7c54", "#b0946a"], 0.6]]);
  }, { repeat: [6, 6], seed: 23 });
  M.sand = new THREE.MeshStandardMaterial({ map: T.sand, roughness: 0.55, envMapIntensity: 0.8, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -1 });
  T.tiles = tex(512, (g, s, r) => {
    g.fillStyle = "#7a3018";
    g.fillRect(0, 0, s, s);
    const rows = 8, cols = 10;
    for (let y = 0; y < rows; y++)
      for (let x = 0; x < cols; x++) {
        const w = s / cols, h = s / rows;
        const gr = g.createLinearGradient(x * w, 0, (x + 1) * w, 0);
        const base = ["#b0502a", "#a4482a", "#b85a32", "#9a4224"][Math.floor(r() * 4)];
        gr.addColorStop(0, "#5a200c");
        gr.addColorStop(0.35, base);
        gr.addColorStop(0.6, base);
        gr.addColorStop(1, "#4a1a08");
        g.fillStyle = gr;
        g.fillRect(x * w + 1, y * h, w - 2, h - 3);
        g.fillStyle = "rgba(0,0,0,.35)";
        g.fillRect(x * w, y * h + h - 4, w, 4);
      }
    for (let i = 0; i < 1500; i++) {
      g.fillStyle = r() < 0.5 ? "rgba(40,20,10,.25)" : "rgba(220,160,120,.15)";
      g.fillRect(r() * s, r() * s, 3, 3);
    }
  }, { repeat: [1, 1], seed: 24 });
  M.tiles = new THREE.MeshStandardMaterial({ map: T.tiles, roughness: 0.8, envMapIntensity: 0.5, side: THREE.FrontSide });
  M.rafter = new THREE.MeshStandardMaterial({ map: T.wood, roughness: 0.8, side: THREE.BackSide });
  M.redOxide = new THREE.MeshStandardMaterial({ color: 0x7c2a1e, roughness: 0.32, envMapIntensity: 0.9 });
  T.granite = tex(512, (g, s, r) => {
    blotch(g, s, r, "#8a8378", [[40, 40, ["#7a746a", "#9a948a"], 0.5]], [[8000, 1.6, ["#3a3630", "#c8c2b6", "#5a5048"], 0.6]]);
  }, { repeat: [3, 3], seed: 25 });
  M.granite = new THREE.MeshStandardMaterial({ map: T.granite, roughness: 0.6 });
  T.ground = tex(1024, (g, s, r) => {
    blotch(g, s, r, "#8a6a44", [[100, 90, ["#7a5c3a", "#9a7a50", "#6e5434", "#a08458"], 0.5]], [[9000, 1.5, ["#5a4428", "#b49870"], 0.4]]);
  }, { repeat: [10, 10], seed: 26 });
  M.ground = new THREE.MeshStandardMaterial({ map: T.ground, roughness: 0.95 });
  M.plant = new THREE.MeshStandardMaterial({ color: 0x3d7a2c, roughness: 0.7 });
  M.trunk = new THREE.MeshStandardMaterial({ color: 0x6a5238, roughness: 0.9 });
  T.kolam = tex(1024, (g, s) => {
    g.clearRect(0, 0, s, s);
    g.strokeStyle = "rgba(250,248,240,.92)";
    g.fillStyle = "rgba(250,248,240,.95)";
    g.lineWidth = 7;
    const n = 7, step = s / (n + 1);
    for (let y = 1; y <= n; y++)
      for (let x = 1; x <= n; x++) {
        if (Math.abs(x - 4) + Math.abs(y - 4) > 3) continue;
        g.beginPath();
        g.arc(x * step, y * step, 7, 0, 7);
        g.fill();
        g.beginPath();
        g.arc(x * step, y * step, step * 0.42, 0, 7);
        g.stroke();
      }
    g.beginPath();
    g.arc(s / 2, s / 2, step * 3.6, 0, 7);
    g.stroke();
  }, { seed: 27 });
  M.kolam = new THREE.MeshStandardMaterial({ map: T.kolam, transparent: true, roughness: 0.9, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 });
  // Soft round sprite (vapour, dust, heat) and a ring (ripples).
  T.soft = tex(128, (g, s) => {
    const gr = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
    gr.addColorStop(0, "rgba(255,255,255,1)");
    gr.addColorStop(0.4, "rgba(255,255,255,.45)");
    gr.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = gr;
    g.fillRect(0, 0, s, s);
  });
  T.ring = tex(128, (g, s) => {
    g.strokeStyle = "rgba(255,255,255,.9)";
    g.lineWidth = 6;
    g.beginPath();
    g.arc(s / 2, s / 2, s / 2 - 8, 0, 7);
    g.stroke();
  });
  T.flags = ["#e63946", "#f4a261", "#2a9d8f", "#e9c46a", "#7b2cbf", "#ff006e"].map((c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.8, side: THREE.DoubleSide }));
  M.marigold = new THREE.MeshStandardMaterial({ color: 0xff8c1a, roughness: 0.8 });
  M.tomato = new THREE.MeshStandardMaterial({ color: 0xc8261a, roughness: 0.35, envMapIntensity: 1 });
  M.brinjal = new THREE.MeshStandardMaterial({ color: 0x3e1650, roughness: 0.25, envMapIntensity: 1.2 });
  M.chilli = new THREE.MeshStandardMaterial({ color: 0x2f8a1e, roughness: 0.35 });
  M.carrot = new THREE.MeshStandardMaterial({ color: 0xe8701a, roughness: 0.6 });
  M.ribbon = new THREE.MeshStandardMaterial({ color: 0x1d4fa8, roughness: 0.6, side: THREE.DoubleSide });
}

/** Sky gradient as a flat background. */
function sky(top, bottom) {
  return tex(256, (g, s) => {
    const gr = g.createLinearGradient(0, 0, 0, s);
    gr.addColorStop(0, top);
    gr.addColorStop(1, bottom);
    g.fillStyle = gr;
    g.fillRect(0, 0, s, s);
  });
}

// ───────────────────────── lathe shells ─────────────────────────
function splinePts(ctl, n) {
  return new THREE.SplineCurve(ctl.map(([x, y]) => new V2(x, y))).getSpacedPoints(n);
}
/** Radius of a profile (bottom → top) at height y. */
function radiusAt(pts, y) {
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1], b = pts[i];
    if ((y >= a.y && y <= b.y) || (y <= a.y && y >= b.y)) return a.x + (b.x - a.x) * ((y - a.y) / (b.y - a.y || 1e-6));
  }
  return pts[pts.length - 1].x;
}
/** A wall `thick` thick inside the outer profile: the outer and inner curves and the closed section. */
function shell(ctl, thick, n = 72) {
  const outer = splinePts(ctl, n);
  outer[0].x = 0.0005;
  const inner = outer.map((p, i) => {
    const a = outer[Math.max(0, i - 1)], b = outer[Math.min(outer.length - 1, i + 1)];
    const tx = b.x - a.x, ty = b.y - a.y, len = Math.hypot(tx, ty) || 1;
    return new V2(Math.max(0.0005, p.x - (ty / len) * thick), p.y + (tx / len) * thick);
  });
  inner[0].x = 0.0005;
  return { outer, inner, section: [...outer, ...inner.slice().reverse()] };
}
/** The part of a vessel's inside between heights a and b, as a closed lathe profile. */
function band(inner, a, b) {
  const bottom = inner[0].y;
  a = Math.max(a, bottom);
  if (b <= a + 0.0005) return null;
  const pts = [new V2(0.0005, a)];
  if (a > bottom + 0.0005) pts.push(new V2(radiusAt(inner, a), a));
  for (const p of inner) if (p.y > a && p.y < b) pts.push(p.clone());
  if (a <= bottom + 0.0005) pts[0] = inner[0].clone();
  pts.push(new V2(radiusAt(inner, b), b), new V2(0.0005, b));
  return pts;
}
/** Cut faces (z = 0) of a closed section: right (x > 0) and mirrored left. */
function caps(section, mat) {
  const shape = new THREE.Shape(section.map((p) => new V2(p.x, p.y)));
  const g = new THREE.ShapeGeometry(shape, 1);
  const right = new THREE.Mesh(g, mat);
  const left = new THREE.Mesh(g, mat);
  left.scale.x = -1;
  const grp = new THREE.Group();
  grp.add(right, left);
  return grp;
}
const BACK = [Math.PI / 2, Math.PI];
const FRONT = [-Math.PI / 2, Math.PI];
function lathe(points, mat, [start, len] = [0, Math.PI * 2], seg = 72) {
  const m = new THREE.Mesh(new THREE.LatheGeometry(points, seg, start, len), mat);
  m.castShadow = m.receiveShadow = true;
  return m;
}

/**
 * A vessel that can open up: back half + caps stay, the front half slides away (`open(k)`).
 * `fill` adds water (or sand) to `level`.
 */
function vessel(ctl, thick, { mat = M.clay, cutMat = M.cut, water = null } = {}) {
  const sh = shell(ctl, thick);
  const g = new THREE.Group();
  const back = lathe(sh.section, mat, BACK);
  const frontMat = mat.clone();
  frontMat.transparent = true;
  const front = lathe(sh.section, frontMat, FRONT);
  const cap = caps(sh.section, cutMat);
  cap.traverse((o) => (o.receiveShadow = true));
  g.add(back, front, cap);
  let wBack = null, wFront = null, wCap = null, wFrontMat = null;
  if (water) {
    const prof = band(sh.inner, 0, water.level);
    const wm = water.mat ?? M.water;
    wBack = lathe(prof, wm, BACK, 48);
    wBack.castShadow = false;
    wFrontMat = wm.clone();
    wFront = lathe(prof, wFrontMat, FRONT, 48);
    wFront.castShadow = false;
    wCap = caps(prof, water.capMat ?? wm);
    wCap.position.z = 0.0008;
    wCap.renderOrder = 2;
    g.add(wBack, wFront, wCap);
  }
  cap.visible = false;
  if (wCap) wCap.visible = false;
  const api = {
    group: g, shell: sh, back, front, frontMat, wBack, wFront, wFrontMat, wCap,
    /** 0 = whole, 1 = front half gone (slid forward and faded). */
    open(x) {
      const e = ease(x);
      cap.visible = x > 0.001;
      if (wCap) wCap.visible = x > 0.001;
      for (const [m, mm, base] of [[front, frontMat, 1], [wFront, wFrontMat, wFrontMat?.userData.base ?? 0.68]]) {
        if (!m) continue;
        m.position.set(0, -0.02 * e, 0.55 * e);
        m.rotation.x = 0.25 * e;
        mm.opacity = base * (1 - clamp01(x * 1.6));
        m.visible = x < 0.98;
        mm.transparent = x > 0.001;
        mm.depthWrite = x < 0.001 && m === front;
      }
    },
  };
  if (wFrontMat) wFrontMat.userData.base = wFrontMat.opacity;
  api.open(0);
  return api;
}

// ───────────────────────── profiles (metres) ─────────────────────────
const POT = [[0, 0], [0.11, 0.012], [0.2, 0.05], [0.258, 0.12], [0.275, 0.2], [0.262, 0.28], [0.215, 0.35], [0.15, 0.405], [0.112, 0.435], [0.106, 0.458], [0.118, 0.478], [0.132, 0.49]];
const SOMBU = [[0, 0], [0.05, 0.004], [0.075, 0.03], [0.08, 0.07], [0.07, 0.1], [0.04, 0.125], [0.034, 0.14], [0.042, 0.16], [0.05, 0.168]];
const ZEER_OUT = [[0, 0], [0.18, 0.01], [0.33, 0.05], [0.4, 0.14], [0.42, 0.25], [0.44, 0.33], [0.46, 0.35]];
const ZEER_IN = [[0, 0], [0.12, 0.01], [0.22, 0.045], [0.27, 0.12], [0.285, 0.22], [0.3, 0.28], [0.315, 0.3]];
const KUDHIR = [[0, 0], [0.3, 0.006], [0.43, 0.05], [0.47, 0.25], [0.5, 0.75], [0.49, 1.25], [0.45, 1.55], [0.34, 1.72], [0.27, 1.78], [0.27, 1.84], [0.3, 1.87]];

// ───────────────────────── sets ─────────────────────────
function lights(scene, { sun = [3, 4.5, 2.5], target = [0, 0.3, 0], color = 0xffd9a8, power = 3.2, hemi = [0xfff1dc, 0x6a4a2c, 0.7], box = 2.5, env = 0.55 } = {}) {
  const s = new THREE.DirectionalLight(color, power);
  s.position.set(...sun);
  s.target.position.set(...target);
  s.castShadow = true;
  s.shadow.mapSize.set(2048, 2048);
  Object.assign(s.shadow.camera, { left: -box, right: box, top: box, bottom: -box, near: 0.2, far: 40 });
  s.shadow.bias = -0.0004;
  s.shadow.normalBias = 0.02;
  s.shadow.radius = 4;
  scene.add(s, s.target);
  const h = new THREE.HemisphereLight(hemi[0], hemi[1], hemi[2]);
  scene.add(h);
  scene.environment = ENV;
  scene.environmentIntensity = env;
  return { sun: s, hemi: h };
}
/** A village room corner: swept mud floor, lime wall, red ochre band. */
function room(scene, { width = 6, depth = 4, wallZ = -1.2, sideX = null, height = 3 } = {}) {
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(width, depth * 2), M.floor);
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  scene.add(floor);
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(width, height), M.wall);
  wall.position.set(0, height / 2, wallZ);
  wall.receiveShadow = true;
  const band = new THREE.Mesh(new THREE.PlaneGeometry(width, 0.34), M.ochre);
  band.position.set(0, 0.17, wallZ + 0.002);
  band.receiveShadow = true;
  scene.add(wall, band);
  if (sideX !== null) {
    const side = wall.clone();
    side.rotation.y = Math.PI / 2;
    side.position.set(sideX, height / 2, wallZ + width / 2);
    const sb = band.clone();
    sb.rotation.y = Math.PI / 2;
    sb.position.set(sideX + 0.002, 0.17, wallZ + width / 2);
    scene.add(side, sb);
  }
  return floor;
}
/**
 * A window between the sun and the set: a big shadow-casting board with a barred opening, out of the
 * camera's view, so the sun falls on the set as a bright window patch striped by the bars.
 */
function windowLight(scene, light, { dist = 3.4, w = 1.1, h = 1.3, bars = 5 } = {}) {
  const dir = light.position.clone().sub(light.target.position).normalize();
  const centre = light.target.position.clone().add(dir.clone().multiplyScalar(dist));
  const board = new THREE.Shape([new V2(-6, -6), new V2(6, -6), new V2(6, 6), new V2(-6, 6)]);
  const hole = new THREE.Path([new V2(-w / 2, -h / 2), new V2(-w / 2, h / 2), new V2(w / 2, h / 2), new V2(w / 2, -h / 2)]);
  board.holes.push(hole);
  const mat = new THREE.MeshBasicMaterial({ color: 0x000000, side: THREE.DoubleSide, colorWrite: false, depthWrite: false });
  const g = new THREE.Group();
  const m = new THREE.Mesh(new THREE.ShapeGeometry(board), mat);
  m.castShadow = true;
  g.add(m);
  for (let i = 1; i < bars + 1; i++) {
    const b = new THREE.Mesh(new THREE.BoxGeometry(0.035, h, 0.035), mat);
    b.position.x = -w / 2 + (i * w) / (bars + 1);
    b.castShadow = true;
    g.add(b);
  }
  g.position.copy(centre);
  g.lookAt(light.target.position);
  scene.add(g);
  return g;
}
function box(w, h, d, mat, x, y, z, scene) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z);
  m.castShadow = m.receiveShadow = true;
  if (scene) scene.add(m);
  return m;
}
/** A pool of camera-facing sprites. */
function sprites(scene, n, { map = T.soft, color = 0xffffff, blending = THREE.NormalBlending } = {}) {
  const out = [];
  for (let i = 0; i < n; i++) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map, color, transparent: true, depthWrite: false, blending, opacity: 0 }));
    s.visible = false;
    scene.add(s);
    out.push(s);
  }
  return out;
}
function setSprite(s, x, y, z, size, opacity) {
  s.visible = opacity > 0.003;
  s.position.set(x, y, z);
  s.scale.set(size, size, 1);
  s.material.opacity = opacity;
}
/** Instanced little spheres (droplets, grains, marigolds). */
function dots(scene, n, mat, r = 0.006, seg = 8) {
  const m = new THREE.InstancedMesh(new THREE.SphereGeometry(r, seg, Math.max(4, seg - 2)), mat, n);
  m.castShadow = true;
  m.frustumCulled = false;
  scene.add(m);
  return m;
}
const _m4 = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _s = new V3();
const _p = new V3();
function setDot(mesh, i, x, y, z, s = 1, sy = s, sz = s, rot = null) {
  _p.set(x, y, z);
  _s.set(s, sy, sz);
  if (rot) _q.setFromEuler(rot);
  else _q.identity();
  mesh.setMatrixAt(i, _m4.compose(_p, _q, _s));
}

/**
 * Smooth camera through keys [{t, p:[x,y,z], l:[x,y,z]}]: cubic Hermite with Catmull-Rom speeds,
 * so it glides through every key without stopping (it only eases at the very first and last).
 */
function glide(keys, t, fov = null, zoom = 1) {
  const n = keys.length;
  const at = (i) => keys[Math.max(0, Math.min(n - 1, i))];
  let i = 0;
  while (i < n - 2 && t > keys[i + 1].t) i++;
  const a = at(i), b = at(i + 1);
  const u = clamp01((t - a.t) / (b.t - a.t || 1));
  const dt = b.t - a.t || 1;
  const tan = (j, key) => {
    if (j <= 0 || j >= n - 1) return [0, 0, 0];
    const p = at(j - 1), q = at(j + 1);
    return [0, 1, 2].map((c) => (q[key][c] - p[key][c]) / (q.t - p.t));
  };
  const h = (key) => {
    const m0 = tan(i, key), m1 = tan(i + 1, key);
    const u2 = u * u, u3 = u2 * u;
    return [0, 1, 2].map((c) => (2 * u3 - 3 * u2 + 1) * a[key][c] + (u3 - 2 * u2 + u) * dt * m0[c] + (-2 * u3 + 3 * u2) * b[key][c] + (u3 - u2) * dt * m1[c]);
  };
  const p = t <= keys[0].t ? keys[0].p : t >= keys[n - 1].t ? keys[n - 1].p : h("p");
  const l = t <= keys[0].t ? keys[0].l : t >= keys[n - 1].t ? keys[n - 1].l : h("l");
  camera.position.set(l[0] + (p[0] - l[0]) * zoom, l[1] + (p[1] - l[1]) * zoom, l[2] + (p[2] - l[2]) * zoom);
  camera.lookAt(...l);
  if (fov) {
    camera.fov = fov;
    camera.updateProjectionMatrix();
  }
  // Labels are projected before the render, so the matrices must be current now.
  camera.updateMatrixWorld(true);
}

// ───────────────────────── reusable models ─────────────────────────
function makePot(scene, { x = 0, z = 0, water = 0.3, ring = true } = {}) {
  const v = vessel(POT, 0.02, { water: water ? { level: water } : null });
  v.group.position.set(x, ring ? 0.045 : 0, z);
  scene.add(v.group);
  if (ring) {
    const r = new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.034, 14, 48), M.rope);
    r.rotation.x = Math.PI / 2;
    r.position.set(x, 0.034, z);
    r.castShadow = r.receiveShadow = true;
    scene.add(r);
  }
  return v;
}
/** The uri: a rope sling from a hook, a pot in it with a cloth tied over its mouth. */
function makeUri(scene, { hook = [0, 2.3, 0], potScale = 0.75, garland = false } = {}) {
  const g = new THREE.Group();
  g.position.set(...hook);
  scene.add(g);
  const s = potScale;
  const base = -(2.3 - 1.2); // the pot's foot below the hook
  const pot = vessel(POT, 0.02);
  pot.group.scale.setScalar(s);
  pot.group.position.y = base;
  g.add(pot.group);
  const top = base + 0.49 * s;
  const cloth = new THREE.Mesh(new THREE.SphereGeometry(0.12 * s / 0.75, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), M.cloth);
  cloth.scale.y = 0.45;
  cloth.position.y = top - 0.005;
  cloth.castShadow = true;
  g.add(cloth);
  const tie = new THREE.Mesh(new THREE.TorusGeometry(0.083 * s / 0.75, 0.008, 8, 32), M.rope);
  tie.rotation.x = Math.PI / 2;
  tie.position.y = base + 0.455 * s;
  g.add(tie);
  const belly = 0.282 * s, bellyY = base + 0.2 * s;
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    const P = (r, y) => new V3(Math.cos(a) * r, y, Math.sin(a) * r);
    const curve = new THREE.CatmullRomCurve3([P(0.0, 0), P(0.06, -0.3), P(0.16 * s / 0.75, top + 0.12), P(belly * 0.82, base + 0.36 * s), P(belly + 0.012, bellyY), P(belly * 0.8, base + 0.06 * s), P(0.04, base - 0.012), P(0, base - 0.016)]);
    const rope = new THREE.Mesh(new THREE.TubeGeometry(curve, 90, 0.009, 6, false), M.rope);
    rope.castShadow = true;
    g.add(rope);
  }
  for (const [r, y] of [[belly + 0.014, bellyY]]) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(r, 0.01, 8, 48), M.rope);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = y;
    ring.castShadow = true;
    g.add(ring);
  }
  // Short rope from the hook up to the beam.
  const up = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.12, 6), M.rope);
  up.position.y = 0.06;
  g.add(up);
  let flowers = null;
  if (garland) {
    flowers = dots(scene, 60, M.marigold, 0.022, 8);
    g.attach(flowers);
    flowers.position.set(0, 0, 0);
    for (let i = 0; i < 60; i++) {
      const a = (i / 60) * Math.PI * 2;
      const sag = Math.abs(Math.sin(a * 2)) * 0.05;
      setDot(flowers, i, Math.cos(a) * (belly + 0.04), bellyY + 0.05 - sag, Math.sin(a) * (belly + 0.04));
    }
    flowers.instanceMatrix.needsUpdate = true;
  }
  return { group: g, pot, flowers, base };
}
function makeKudhir(scene, { x = 0, z = 0, plinth = 0.24 } = {}) {
  const p = box(1.25, plinth, 1.25, M.ochre, x, plinth / 2, z, scene);
  const v = vessel(KUDHIR, 0.055, { mat: M.mud, cutMat: M.mudCut });
  v.group.position.set(x, plinth, z);
  scene.add(v.group);
  // Raised bands around it.
  for (const y of [0.42, 0.95, 1.45]) {
    const r = radiusAt(v.shell.outer, y);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(r, 0.022, 10, 72), M.mud);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = y;
    ring.castShadow = true;
    v.group.add(ring);
    ring.userData.band = true;
  }
  // Lid: a shallow clay dome on the mouth.
  const lid = lathe(splinePts([[0, 0.1], [0.12, 0.09], [0.25, 0.05], [0.33, 0.0], [0.33, -0.02]], 24), M.mud, [0, Math.PI * 2], 48);
  lid.position.y = 1.87;
  v.group.add(lid);
  // The outlet at the foot (on the +x side, seen in the cut) with its wooden stopper.
  const spout = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 0.16, 20, 1, true), M.mud);
  spout.rotation.z = Math.PI / 2;
  spout.position.set(0.48, 0.14, -0.02);
  spout.castShadow = true;
  v.group.add(spout);
  const stopper = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.05, 0.1, 16), M.wood);
  stopper.rotation.z = Math.PI / 2;
  stopper.position.set(0.58, 0.14, -0.02);
  stopper.castShadow = true;
  v.group.add(stopper);
  return { ...v, lid, spout, stopper, plinth: p };
}
/** A traditional house around an open courtyard (muttram), roofs sloping inward. */
function makeHouse(scene, { A = 4.5, B = 1.55, hO = 3.3, hI = 2.65 } = {}) {
  const g = new THREE.Group();
  scene.add(g);
  const add = (m) => (g.add(m), m);
  // Plinth (red oxide) around a sunken granite courtyard.
  const slab = 0.32;
  add(box(2 * A, slab, A - B, M.redOxide, 0, slab / 2, -(A + B) / 2));
  add(box(2 * A, slab, A - B, M.redOxide, 0, slab / 2, (A + B) / 2));
  add(box(A - B, slab, 2 * B, M.redOxide, -(A + B) / 2, slab / 2, 0));
  add(box(A - B, slab, 2 * B, M.redOxide, (A + B) / 2, slab / 2, 0));
  add(box(2 * B, 0.12, 2 * B, M.granite, 0, 0.06, 0));
  const kolam = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 1.4), M.kolam);
  kolam.rotation.x = -Math.PI / 2;
  kolam.position.set(0, 0.125, 0.62);
  kolam.receiveShadow = true;
  add(kolam);
  // Outer walls; the front one has a door.
  const wt = 0.24, wh = hO - slab;
  add(box(2 * A, wh, wt, M.wall, 0, slab + wh / 2, -A + wt / 2));
  add(box(wt, wh, 2 * A, M.wall, -A + wt / 2, slab + wh / 2, 0));
  add(box(wt, wh, 2 * A, M.wall, A - wt / 2, slab + wh / 2, 0));
  add(box(A - 0.6, wh, wt, M.wall, -(A + 0.6) / 2, slab + wh / 2, A - wt / 2));
  add(box(A - 0.6, wh, wt, M.wall, (A + 0.6) / 2, slab + wh / 2, A - wt / 2));
  add(box(1.2, wh - 2.1, wt, M.wall, 0, slab + 2.1 + (wh - 2.1) / 2, A - wt / 2));
  add(box(1.2, 2.1, 0.08, M.wood, 0.0, slab + 1.05, A - 0.05));
  // Ochre band outside.
  for (const [w, d, x, z] of [[2 * A + 0.02, wt + 0.02, 0, -A + wt / 2], [wt + 0.02, 2 * A, -A + wt / 2, 0], [wt + 0.02, 2 * A, A - wt / 2, 0]]) add(box(w, 0.4, d, M.ochre, x, slab + 0.2, z));
  // Wooden pillars on stone feet round the courtyard.
  for (const [px, pz] of [[-B, -B], [B, -B], [-B, B], [B, B], [0, -B], [0, B], [-B, 0], [B, 0]]) {
    add(box(0.26, 0.22, 0.26, M.granite, px, slab + 0.11, pz));
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.1, hI - slab - 0.22, 14), M.wood);
    col.position.set(px, slab + 0.22 + (hI - slab - 0.22) / 2, pz);
    col.castShadow = col.receiveShadow = true;
    add(col);
  }
  // Beams over the pillars.
  for (const s of [-1, 1]) {
    add(box(2 * B + 0.3, 0.16, 0.18, M.wood, 0, hI + 0.02, s * B));
    add(box(0.18, 0.16, 2 * B + 0.3, M.wood, s * B, hI + 0.02, 0));
  }
  // Four roof slopes, high at the outer wall, low over the courtyard.
  const Ao = A + 0.4, Bi = B - 0.3, hIn = hI + 0.08, hOut = hO + 0.35;
  for (let side = 0; side < 4; side++) {
    const pts = [new V3(-Ao, hOut, -Ao), new V3(Ao, hOut, -Ao), new V3(Bi, hIn, -Bi), new V3(-Bi, hIn, -Bi)];
    const geo = new THREE.BufferGeometry();
    // Top faces up: the order (0,2,1)(0,3,2) gives an upward normal for this side.
    geo.setAttribute("position", new THREE.Float32BufferAttribute(pts.flatMap((p) => [p.x, p.y, p.z]), 3));
    const L = 2 * Ao, D = Math.hypot(Ao - Bi, hOut - hIn);
    geo.setAttribute("uv", new THREE.Float32BufferAttribute([0, 0, L / 0.9, 0, (Ao + Bi) / 0.9, D / 0.9, (Ao - Bi) / 0.9, D / 0.9], 2));
    geo.setIndex([0, 2, 1, 0, 3, 2]);
    geo.computeVertexNormals();
    const top = new THREE.Mesh(geo, M.tiles);
    const under = new THREE.Mesh(geo, M.rafter);
    top.castShadow = true;
    top.receiveShadow = true;
    const grp = new THREE.Group();
    grp.add(top, under);
    grp.rotation.y = (side * Math.PI) / 2;
    add(grp);
  }
  // Tulasi madam in the courtyard.
  add(box(0.5, 0.75, 0.5, M.white, 0, 0.12 + 0.375, -0.2));
  add(box(0.58, 0.1, 0.58, M.ochre, 0, 0.12 + 0.8, -0.2));
  const r = rng(5);
  for (let i = 0; i < 14; i++) {
    const leaf = new THREE.Mesh(new THREE.IcosahedronGeometry(0.07 + r() * 0.05, 0), M.plant);
    leaf.position.set((r() - 0.5) * 0.3, 0.95 + r() * 0.35, -0.2 + (r() - 0.5) * 0.3);
    leaf.castShadow = true;
    add(leaf);
  }
  return { group: g, A, B, hI, hO };
}
function palm(scene, x, z, h = 6, lean = 0.4, seed = 1) {
  const r = rng(seed);
  const top = new V3(x + lean, h, z + lean * 0.3);
  const curve = new THREE.CatmullRomCurve3([new V3(x, 0, z), new V3(x + lean * 0.2, h * 0.4, z), new V3(x + lean * 0.6, h * 0.75, z + lean * 0.1), top]);
  const trunk = new THREE.Mesh(new THREE.TubeGeometry(curve, 30, 0.13, 8), M.trunk);
  trunk.castShadow = true;
  scene.add(trunk);
  const leafShape = new THREE.Shape();
  leafShape.moveTo(0, 0);
  leafShape.quadraticCurveTo(0.9, 0.28, 2.3, 0);
  leafShape.quadraticCurveTo(0.9, -0.28, 0, 0);
  const geo = new THREE.ShapeGeometry(leafShape, 8);
  for (let i = 0; i < 11; i++) {
    const f = new THREE.Mesh(geo, M.plant);
    f.position.copy(top);
    f.rotation.set(-Math.PI / 2 + 0.1, (i / 11) * Math.PI * 2 + r(), -0.45 - r() * 0.35, "YZX");
    f.castShadow = true;
    scene.add(f);
  }
}

// ───────────────────────── UI ─────────────────────────
// Composing the picture here (3D frame + a 2D layer) and handing back one JPEG is far faster than
// a page screenshot (1.2 s a frame on this PC).
const $ = (id) => document.getElementById(id);
const OUT = document.createElement("canvas");
OUT.width = W;
OUT.height = H;
const X = OUT.getContext("2d");
const VIGNETTE = (() => {
  const c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  const g = c.getContext("2d");
  g.translate(540, 864);
  g.scale(918 / 1344, 1);
  const gr = g.createRadialGradient(0, 0, 0, 0, 0, 1344);
  gr.addColorStop(0.55, "rgba(20,8,0,0)");
  gr.addColorStop(1, "rgba(20,8,0,.55)");
  g.fillStyle = gr;
  g.fillRect(-2000, -1200, 4000, 2400);
  return c;
})();
const ui = {
  labels: [],
  label(id, text, pos, a, kind = "") {
    if (a <= 0.003) return;
    const v = pos.clone().project(camera);
    this.labels.push({ text, x: ((v.x + 1) / 2) * W, y: ((1 - v.y) / 2) * H, a, kind });
  },
};
const LAB = { "": ["rgba(255,248,232,.94)", "#e2a23b", "#3a1c08"], cool: ["rgba(226,244,255,.95)", "#3e9be0", "#0c3555"], hot: ["rgba(255,236,224,.95)", "#e8662c", "#5a1a04"] };
function rrect(x, y, w, h, r) {
  X.beginPath();
  X.roundRect(x, y, w, h, r);
}
/** "a <em>b</em><br>c" → lines of [text, em] runs. */
function runs(html) {
  return html.split(/<br\s*\/?>/).map((line) => line.split(/(<em>.*?<\/em>)/).filter(Boolean).map((s) => (s.startsWith("<em>") ? [s.slice(4, -5), true] : [s, false])));
}
/** Runs of text centred on cx at baseline y, with an outer stroke. */
function drawRuns(line, cx, y, font, color, em, stroke = 0, strokeColor = "#000") {
  X.font = font;
  X.textAlign = "left";
  X.textBaseline = "alphabetic";
  const widths = line.map(([s]) => X.measureText(s).width);
  let x = cx - widths.reduce((a, b) => a + b, 0) / 2;
  line.forEach(([s, isEm], i) => {
    if (stroke) {
      X.lineWidth = stroke;
      X.lineJoin = "round";
      X.strokeStyle = strokeColor;
      X.strokeText(s, x, y);
    }
    X.fillStyle = isEm ? em : color;
    X.fillText(s, x, y);
    x += widths[i];
  });
  return widths.reduce((a, b) => a + b, 0);
}
/** Words wrapped to `max` px. */
function wrap(text, font, max) {
  X.font = font;
  const out = [];
  let cur = "";
  for (const w of text.split(" ")) {
    const t = cur ? `${cur} ${w}` : w;
    if (X.measureText(t).width > max && cur) {
      out.push(cur);
      cur = w;
    } else cur = t;
  }
  if (cur) out.push(cur);
  return out;
}
function drawLabel({ text, x, y, a, kind }) {
  const [bg, border, ink] = LAB[kind] ?? LAB[""];
  X.save();
  X.globalAlpha = a;
  X.translate(0, (1 - a) * 30);
  X.font = '46px "Lab"';
  const w = X.measureText(text).width + 62, h = 84;
  // The pill stays on screen and clear of the Shorts buttons; stem and dot stay at the real point.
  const px = Math.min(930 - w / 2, Math.max(40 + w / 2, x));
  const dx = Math.min(px + w / 2 - 24, Math.max(px - w / 2 + 24, x));
  const stem = X.createLinearGradient(0, y - 88, 0, y - 18);
  stem.addColorStop(0, "#e2a23b");
  stem.addColorStop(1, "rgba(226,162,59,.2)");
  X.fillStyle = stem;
  X.fillRect(dx - 2, y - 88, 4, 70);
  X.beginPath();
  X.arc(dx, y - 11, 11, 0, 7);
  X.fillStyle = "#ffd27a";
  X.fill();
  X.lineWidth = 4;
  X.strokeStyle = "#3a1c08";
  X.stroke();
  X.shadowColor = "rgba(0,0,0,.35)";
  X.shadowBlur = 30;
  X.shadowOffsetY = 10;
  rrect(px - w / 2, y - 88 - h, w, h, 22);
  X.fillStyle = bg;
  X.fill();
  X.shadowColor = "transparent";
  X.lineWidth = 3;
  X.strokeStyle = border;
  X.stroke();
  X.fillStyle = ink;
  X.textAlign = "center";
  X.textBaseline = "middle";
  X.fillText(text, px, y - 88 - h / 2 + 3);
  X.restore();
}

// ───────────────────────── scenes ─────────────────────────
/** A cue reader for one scene: s(i)/e(i) = start/end of the scene's i-th line. */
function cues(lines) {
  return { s: (i) => lines[Math.min(i, lines.length - 1)].start, e: (i) => lines[Math.min(i, lines.length - 1)].end, n: lines.length };
}

/** 1. Mann paanai — whole pot in window light, then the front half slides away. */
function potScene(c) {
  const scene = new THREE.Scene();
  scene.background = sky("#2a1608", "#5a3418");
  const L = lights(scene, { sun: [2.6, 3.4, 2.2], target: [0, 0.25, 0], power: 4.2, hemi: [0xffe6c6, 0x5a3a20, 0.55], box: 1.6 });
  windowLight(scene, L.sun, { dist: 2.6, w: 0.9, h: 1.0, bars: 4 });
  room(scene, { width: 6, depth: 3, wallZ: -0.9, sideX: -1.4 });
  const pot = makePot(scene, { water: 0.3 });
  const sombu = lathe(splinePts(SOMBU, 30), M.brass, [0, Math.PI * 2], 48);
  sombu.position.set(-0.42, 0, 0.12);
  scene.add(sombu);
  const tumbler = lathe(splinePts([[0, 0], [0.035, 0.002], [0.04, 0.01], [0.046, 0.11], [0.048, 0.115]], 12), M.brass, [0, Math.PI * 2], 40);
  tumbler.position.set(0.36, 0, 0.18);
  scene.add(tumbler);
  // Condensation beads on the pot.
  const beads = dots(scene, 140, M.drop, 0.0045, 8);
  const sh = pot.shell;
  const r = rng(3);
  const beadAt = [];
  for (let i = 0; i < 140; i++) {
    const y = 0.04 + r() * 0.33, a = r() * Math.PI * 2;
    const rr = radiusAt(sh.outer, y) + 0.002;
    beadAt.push([Math.sin(a) * rr, y + 0.045, Math.cos(a) * rr, 0.45 + r() * 0.6, a]);
  }
  // Seeping water (blue beads crossing the wall on the cut faces), vapour, heat.
  const seep = dots(scene, 40, M.seep, 0.006, 8);
  const vapour = sprites(scene, 70, { color: 0xffffff });
  const heat = sprites(scene, 36, { color: 0xff7a2a, blending: THREE.AdditiveBlending });
  const mist = sprites(scene, 24, { color: 0xcfd8e0 });
  const dust = sprites(scene, 40, { color: 0xffe2b0, blending: THREE.AdditiveBlending });
  const warmWater = new THREE.Color(0x5fa7b6), coolWater = new THREE.Color(0x2a74d0);
  const y0 = 0.045;

  const keys = [
    { t: 0, p: [0.62, 0.66, 1.42], l: [0, 0.27, 0] },
    { t: c.s(1), p: [0.42, 0.5, 1.12], l: [0, 0.26, 0] },
    { t: c.s(2), p: [0.06, 0.36, 1.02], l: [0, 0.27, 0] },
    { t: c.s(2) + 1.8, p: [0.2, 0.26, 0.42], l: [0.25, 0.25, 0] },
    { t: c.s(3), p: [0.12, 0.33, 0.78], l: [0.1, 0.26, 0] },
    { t: c.s(4), p: [-0.05, 0.36, 0.95], l: [0, 0.27, 0] },
    { t: c.s(5), p: [0.38, 0.4, 0.9], l: [0, 0.27, 0] },
    { t: c.s(6), p: [-0.32, 0.45, 1.0], l: [0, 0.27, 0] },
    { t: c.e(6) + 1, p: [-0.45, 0.5, 1.05], l: [0, 0.27, 0] },
  ];
  return {
    scene,
    item: { no: 1, name: "மண் பானை" },
    update(t) {
      glide(keys, t, 38, 1.75);
      const opened = k(t, c.s(2) + 0.1, c.s(2) + 1.3);
      pot.open(opened);
      // Beads fade out as the pot opens (the cut view is about the inside).
      for (let i = 0; i < beadAt.length; i++) {
        const [x, y, z, s, a] = beadAt[i];
        const front = Math.cos(a) > 0;
        const vis = front ? 1 - opened : 1 - opened * 0.6;
        setDot(beads, i, x, y, z, s * vis + 0.0001);
      }
      beads.instanceMatrix.needsUpdate = true;
      // Seeping: from L4 on, strong; weaker in the humid line (L7).
      const humid = k(t, c.s(6), c.s(6) + 1.2);
      const flow = k(t, c.s(3), c.s(3) + 1.2) * (1 - 0.6 * humid);
      for (let i = 0; i < 40; i++) {
        const side = i % 2 ? 1 : -1;
        const y = 0.06 + hash(i, 1) * 0.22;
        const ph = fract(t / 2.2 + hash(i, 2));
        const ri = radiusAt(sh.inner, y), ro = radiusAt(sh.outer, y);
        setDot(seep, i, side * lerp(ri - 0.004, ro + 0.006, ph), y + y0, 0.004, flow > 0.01 ? (0.6 + 0.6 * Math.sin(ph * Math.PI)) * flow : 0.0001);
      }
      seep.instanceMatrix.needsUpdate = true;
      for (let i = 0; i < vapour.length; i++) {
        const a = Math.PI / 2 + hash(i, 3) * Math.PI + (i % 5 === 0 ? 0.5 : 0);
        const y = 0.06 + hash(i, 4) * 0.3;
        const ph = fract(t / 3.2 + hash(i, 5));
        const rr = radiusAt(sh.outer, y) + 0.01 + ph * 0.07;
        setSprite(vapour[i], Math.sin(a) * rr, y + y0 + ph * 0.26, Math.cos(a) * rr * 0.7 - 0.02, 0.05 + ph * 0.14, Math.sin(ph * Math.PI) * 0.33 * flow);
      }
      const hot = win(t, c.s(4), c.e(5) + 0.4, 0.6, 0.8);
      for (let i = 0; i < heat.length; i++) {
        const side = i % 2 ? 1 : -1;
        const y = 0.08 + hash(i, 6) * 0.24;
        const ph = fract(t / 2.6 + hash(i, 7));
        const ro = radiusAt(sh.outer, y);
        setSprite(heat[i], side * (ro + ph * 0.12), y + y0 + ph * 0.2, 0.02 + hash(i, 8) * 0.05, 0.035 + ph * 0.05, Math.sin(ph * Math.PI) * 0.55 * hot);
      }
      for (let i = 0; i < mist.length; i++) {
        const ph = fract(t / 9 + hash(i, 9));
        setSprite(mist[i], (hash(i, 10) - 0.5) * 2.2, 0.15 + hash(i, 11) * 0.7, -0.6 + hash(i, 12) * 1.2, 0.5 + hash(i, 13) * 0.4, 0.12 * humid * Math.sin(ph * Math.PI));
      }
      for (let i = 0; i < dust.length; i++) {
        const ph = fract(t / 14 + hash(i, 14));
        setSprite(dust[i], -0.4 + hash(i, 15) * 1.0 + ph * 0.2, 0.15 + hash(i, 16) * 0.8 + Math.sin(t * 0.4 + i) * 0.03, -0.3 + hash(i, 17) * 0.9, 0.008, 0.5 * Math.sin(ph * Math.PI) * (1 - opened * 0.5));
      }
      // The water cools (deeper blue) once heat leaves.
      const cool = k(t, c.s(4) + 1, c.e(4));
      M.water.color.copy(warmWater).lerp(coolWater, cool);
      pot.wFrontMat.color.copy(M.water.color);
      L.sun.intensity = 4.2 * (1 - 0.45 * humid);
      L.hemi.color.setHex(0xffe6c6).lerp(new THREE.Color(0xb8c4cc), humid);
      // Labels.
      const P = (x, y, z) => new V3(x, y + y0, z);
      ui.label("pot", "மண் பானை", P(0.12, 0.5, 0.05), win(t, c.s(1) + 0.3, c.e(1) + 0.2));
      ui.label("pores", "குட்டி ஓட்டைகள்", P(0.255, 0.24, 0.0), win(t, c.s(2) + 1.4, c.e(2) + 0.2));
      ui.label("steam", "ஆவியா போகுது", P(0.34, 0.42, -0.05), win(t, c.s(3) + 1.6, c.e(3) + 0.2));
      ui.label("heat", "சூடு வெளியே", P(0.38, 0.34, 0.02), win(t, c.s(4) + 0.4, c.s(4) + 3.4), "hot");
      ui.label("cool", "உள்ளே ஜில்", P(-0.08, 0.2, 0.02), win(t, c.s(4) + 3.0, c.e(4) + 0.3), "cool");
      ui.label("humid", "ஈரக் காற்று = கம்மி குளிர்", P(-0.2, 0.36, -0.1), win(t, c.s(6) + 1.2, c.e(6) + 0.3), "cool");
      ui.note = win(t, c.s(5) + 0.2, c.e(5) + 0.2) > 0 ? { html: "வியர்வை காய்ந்தா <em>ஜில்</em> = அதே டெக்னிக்", a: win(t, c.s(5) + 0.2, c.e(5) + 0.2) } : null;
      ui.hook = t < c.s(1) ? { html: "<em>FRIDGE</em> இல்லாம<br>ஜில் தண்ணி?", a: win(t, 0.0, c.e(0) + 0.3, 0.01, 0.4) } : null;
    },
  };
}

/** 1b. The pot-in-pot cooler: two pots, wet sand between, vegetables inside. */
function zeerScene(c) {
  const scene = new THREE.Scene();
  scene.background = sky("#f3c98a", "#c4824a");
  scene.fog = new THREE.Fog(0xd9a46a, 4, 10);
  const L = lights(scene, { sun: [-2.5, 4, 2], target: [0, 0.2, 0], power: 4, hemi: [0xffe8c8, 0x7a5030, 0.8], box: 1.6 });
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(14, 14), M.ground);
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  scene.add(ground);
  palm(scene, -2.6, -3.5, 5.5, 0.5, 2);
  palm(scene, 2.2, -4.5, 6.2, -0.6, 3);
  const outer = vessel(ZEER_OUT, 0.025);
  scene.add(outer.group);
  const innerV = vessel(ZEER_IN, 0.02);
  innerV.group.position.y = 0.05;
  scene.add(innerV.group);
  // Sand: between the outer pot's inside and the inner pot's outside, up to 0.32.
  const oi = outer.shell.inner;
  const io = innerV.shell.outer.map((p) => new V2(p.x, p.y + 0.05));
  const topY = 0.31;
  const sandProf = [];
  for (const p of oi) if (p.y <= topY) sandProf.push(p.clone());
  sandProf.push(new V2(radiusAt(oi, topY), topY), new V2(radiusAt(io, topY) + 0.002, topY));
  for (let i = io.length - 1; i >= 0; i--) if (io[i].y < topY) sandProf.push(io[i].clone());
  const sandBack = lathe(sandProf, M.sand, BACK, 64);
  const sandFrontMat = M.sand.clone();
  sandFrontMat.transparent = true;
  const sandFront = lathe(sandProf, sandFrontMat, FRONT, 64);
  const sandCap = caps(sandProf, M.sand);
  sandCap.position.z = 0.0006;
  scene.add(sandBack, sandFront, sandCap);
  // Vegetables in the back half of the inner pot.
  const veg = new THREE.Group();
  const rr = rng(8);
  for (let i = 0; i < 7; i++) {
    const tm = new THREE.Mesh(new THREE.SphereGeometry(0.05, 20, 14), M.tomato);
    tm.scale.y = 0.82;
    tm.position.set((rr() - 0.5) * 0.36, 0.13 + rr() * 0.12, -0.05 - rr() * 0.17);
    tm.castShadow = true;
    veg.add(tm);
    const stem = new THREE.Mesh(new THREE.ConeGeometry(0.018, 0.012, 5), M.chilli);
    stem.position.copy(tm.position).add(new V3(0, 0.04, 0));
    veg.add(stem);
  }
  for (let i = 0; i < 3; i++) {
    const b = new THREE.Mesh(new THREE.CapsuleGeometry(0.04, 0.12, 6, 16), M.brinjal);
    b.rotation.set(rr() * 0.6, rr() * 3, 1.2 + rr() * 0.4);
    b.position.set(-0.12 + i * 0.12, 0.22 + rr() * 0.05, -0.12 - rr() * 0.08);
    b.castShadow = true;
    veg.add(b);
  }
  for (let i = 0; i < 6; i++) {
    const ch = new THREE.Mesh(new THREE.CapsuleGeometry(0.009, 0.09, 4, 8), M.chilli);
    ch.rotation.set(rr() * 3, rr() * 3, rr() * 3);
    ch.position.set((rr() - 0.5) * 0.3, 0.27 + rr() * 0.04, -0.04 - rr() * 0.12);
    veg.add(ch);
  }
  scene.add(veg);
  const vapour = sprites(scene, 50);
  // The award: a gold medal on a ribbon rising over the pots.
  const medal = new THREE.Group();
  const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.014, 48), M.gold);
  disc.rotation.x = Math.PI / 2;
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.008, 10, 48), M.gold);
  const star = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.02, 5), M.gold);
  star.rotation.x = Math.PI / 2;
  for (const s of [-1, 1]) {
    const rib = new THREE.Mesh(new THREE.PlaneGeometry(0.05, 0.22), M.ribbon);
    rib.position.set(s * 0.04, 0.17, -0.005);
    rib.rotation.z = s * 0.25;
    medal.add(rib);
  }
  medal.add(disc, rim, star);
  scene.add(medal);
  const keys = [
    { t: c.s(0) - 0.6, p: [0.9, 0.95, 1.5], l: [0, 0.18, 0] },
    { t: c.s(0) + 3.5, p: [0.25, 0.62, 1.2], l: [0, 0.2, 0] },
    { t: c.e(0), p: [-0.35, 0.55, 1.15], l: [0, 0.22, 0] },
    { t: c.e(1) + 0.8, p: [-0.15, 0.75, 1.55], l: [0, 0.38, 0] },
  ];
  return {
    scene,
    item: { no: 1, name: "மண் பானை" },
    update(t) {
      glide(keys, t, 40, 1.75);
      const o = k(t, c.s(0) + 0.6, c.s(0) + 1.8);
      outer.open(o);
      innerV.open(o);
      sandFront.visible = o < 0.98;
      sandFrontMat.opacity = 1 - clamp01(o * 1.6);
      sandFront.position.set(0, -0.02 * ease(o), 0.55 * ease(o));
      sandFront.rotation.x = 0.25 * ease(o);
      sandCap.visible = o > 0.001;
      for (let i = 0; i < vapour.length; i++) {
        const a = Math.PI / 2 + hash(i, 3) * Math.PI;
        const y = 0.05 + hash(i, 4) * 0.28;
        const ph = fract(t / 3.4 + hash(i, 5));
        const r = radiusAt(outer.shell.outer, y) + 0.01 + ph * 0.08;
        setSprite(vapour[i], Math.sin(a) * r, y + ph * 0.3, Math.cos(a) * r * 0.7, 0.06 + ph * 0.16, Math.sin(ph * Math.PI) * 0.3 * o);
      }
      const m = k(t, c.s(1) - 0.1, c.s(1) + 1.2);
      medal.visible = m > 0;
      medal.position.set(0, 0.45 + 0.25 * m, 0.1);
      medal.rotation.y = Math.sin(t * 1.3) * 0.5 + (1 - m) * 2;
      medal.scale.setScalar(0.4 + 0.6 * m);
      ui.label("sand", "ஈர மணல்", new V3(0.36, 0.28, 0.0), win(t, c.s(0) + 2.4, c.e(0) + 0.1));
      ui.label("veg", "காய்கறி", new V3(-0.05, 0.3, -0.05), win(t, c.s(0) + 4.2, c.e(0) + 0.1));
      ui.note = win(t, c.s(0) + 0.3, c.s(0) + 2.4) > 0 ? { html: "பானைக்குள்ள பானை", a: win(t, c.s(0) + 0.3, c.s(0) + 2.4) } : m > 0 ? { html: "<em>உலக விருது</em>", a: win(t, c.s(1) + 0.4, c.e(1) + 0.6) } : null;
    },
  };
}

/** 2. Uri — the rope sling from the roof beam, out of reach of cats and rats; then Uriyadi. */
function uriScene(c) {
  const scene = new THREE.Scene();
  scene.background = sky("#1e1208", "#3e2614");
  const L = lights(scene, { sun: [2.2, 3.8, 2.6], target: [0, 1.2, 0], power: 4.4, hemi: [0xffe2bc, 0x4a3018, 0.55], box: 2.6 });
  windowLight(scene, L.sun, { dist: 2.4, w: 1.4, h: 1.5, bars: 6 });
  room(scene, { width: 8, depth: 6, wallZ: -1.0, sideX: -1.8, height: 3.2 });
  box(5, 0.22, 0.22, M.wood, 0, 2.45, -0.15, scene);
  box(0.22, 0.22, 3, M.wood, -1.2, 2.62, 0.3, scene);
  const uri = makeUri(scene, { hook: [0, 2.34, -0.15], garland: true });
  const uri2 = makeUri(scene, { hook: [-0.8, 2.34, -0.4], potScale: 0.55 });
  uri.flowers.visible = false;
  // Height marker: a dashed line from the floor to the pot's foot.
  const lineGeo = new THREE.BufferGeometry().setFromPoints([new V3(0.42, 0.0, 0.05), new V3(0.42, 1.2, 0.05)]);
  const dash = new THREE.Line(lineGeo, new THREE.LineDashedMaterial({ color: 0xffd27a, dashSize: 0.06, gapSize: 0.04, transparent: true }));
  dash.computeLineDistances();
  scene.add(dash);
  // Uriyadi bunting: little flags on a string across the beam.
  const flags = new THREE.Group();
  for (let i = 0; i < 18; i++) {
    const f = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.14, 3), T.flags[i % T.flags.length]);
    f.rotation.x = Math.PI;
    f.scale.z = 0.12;
    const x = -1.5 + (i / 17) * 3;
    f.position.set(x, 2.2 - Math.sin((i / 17) * Math.PI) * 0.22, 0.25);
    f.castShadow = true;
    flags.add(f);
  }
  scene.add(flags);
  const dust = sprites(scene, 40, { color: 0xffe2b0, blending: THREE.AdditiveBlending });
  const keys = [
    { t: c.s(0) - 0.6, p: [0.2, 0.55, 3.0], l: [0, 1.25, -0.2] },
    { t: c.s(0) + 2.5, p: [0.5, 1.1, 2.4], l: [0, 1.5, -0.2] },
    { t: c.s(1) + 1.5, p: [0.9, 0.7, 2.6], l: [0.1, 1.0, -0.1] },
    { t: c.s(2), p: [0.3, 1.4, 1.9], l: [0, 1.6, -0.15] },
    { t: c.e(2) + 0.8, p: [-0.4, 1.3, 2.3], l: [0, 1.55, -0.15] },
  ];
  return {
    scene,
    item: { no: 2, name: "உறி" },
    update(t) {
      glide(keys, t, 40, 1.45);
      uri.group.rotation.z = Math.sin(t * 1.1) * 0.04;
      uri.group.rotation.x = Math.sin(t * 0.8 + 1) * 0.025;
      uri2.group.rotation.z = Math.sin(t * 0.9 + 2) * 0.035;
      const reach = win(t, c.s(1) + 2.4, c.e(1) + 0.2, 0.5, 0.4);
      dash.material.opacity = reach;
      dash.visible = reach > 0.01;
      const fest = k(t, c.s(2) + 1.0, c.s(2) + 2.2);
      flags.visible = fest > 0.01;
      flags.position.y = (1 - fest) * 0.6;
      flags.children.forEach((f, i) => (f.rotation.z = Math.sin(t * 2 + i) * 0.15));
      uri.flowers.visible = fest > 0.01;
      uri.flowers.scale.setScalar(Math.max(0.001, fest));
      for (let i = 0; i < dust.length; i++) {
        const ph = fract(t / 14 + hash(i, 14));
        setSprite(dust[i], -0.8 + hash(i, 15) * 1.8 + ph * 0.3, 0.4 + hash(i, 16) * 2.0, -0.6 + hash(i, 17) * 1.4, 0.014, 0.5 * Math.sin(ph * Math.PI));
      }
      const potP = new V3(0.05, 1.72, -0.15);
      ui.label("uri", "உறி", new V3(0.12, 1.95, -0.15), win(t, c.s(0) + 0.6, c.e(0) + 0.3));
      ui.label("milk", "பால் · தயிர் · வெண்ணெய்", potP, win(t, c.s(1) + 0.2, c.s(1) + 2.6));
      ui.label("reach", "பூனைக்கு எட்டாது!", new V3(0.42, 1.05, 0.05), reach, "hot");
      ui.note = fest > 0 ? { html: "<em>உறியடி</em> விளையாட்டு", a: win(t, c.s(2) + 1.2, c.e(2) + 0.6) } : null;
    },
  };
}

/** 3. Kudhir — a man-high mud grain bin: filled from the top, emptied from the foot (old grain first). */
function kudhirScene(c) {
  const scene = new THREE.Scene();
  scene.background = sky("#1c1208", "#40281a");
  const L = lights(scene, { sun: [-2.4, 4.2, 2.8], target: [0, 1.0, 0], power: 4.6, hemi: [0xffe2bc, 0x4a3018, 0.6], box: 2.6 });
  windowLight(scene, L.sun, { dist: 3.0, w: 1.6, h: 1.9, bars: 6 });
  room(scene, { width: 8, depth: 7, wallZ: -1.2, sideX: 2.6, height: 3.4 });
  const kd = makeKudhir(scene);
  const base = 0.24;
  const inner = kd.shell.inner;
  const bottom = inner[0].y;
  // Two grain layers rebuilt every frame.
  let layers = [];
  const setLayers = (oldTop, newTop) => {
    for (const m of layers) {
      scene.remove(m);
      m.traverse((o) => o.geometry?.dispose());
    }
    layers = [];
    for (const [a, b, mat] of [[bottom, oldTop, M.grainOld], [oldTop, newTop, M.grainNew]]) {
      const prof = band(inner, a, b);
      if (!prof) continue;
      const body = lathe(prof, mat, BACK, 48);
      body.position.y = base;
      const cap = caps(prof, mat);
      cap.position.set(0, base, 0.001);
      scene.add(body, cap);
      layers.push(body, cap);
    }
  };
  // Falling grain: into the mouth while filling, out of the spout into a basket.
  const pour = dots(scene, 160, M.grainBit, 0.012, 6);
  const trickle = dots(scene, 70, M.grainBit, 0.012, 6);
  const basket = lathe(splinePts([[0, 0], [0.18, 0.005], [0.3, 0.06], [0.34, 0.14], [0.35, 0.15]], 16), M.rope, [0, Math.PI * 2], 40);
  basket.position.set(1.0, 0, 0.1);
  scene.add(basket);
  const heap = new THREE.Mesh(new THREE.SphereGeometry(0.28, 32, 12, 0, Math.PI * 2, 0, Math.PI / 2), M.grainNew);
  heap.position.set(1.0, 0.04, 0.1);
  heap.receiveShadow = true;
  scene.add(heap);
  // Neem leaves in the grain (on the cut face).
  const leafShape = new THREE.Shape();
  leafShape.moveTo(0, 0);
  leafShape.quadraticCurveTo(0.03, 0.012, 0.07, 0);
  leafShape.quadraticCurveTo(0.03, -0.012, 0, 0);
  const leaves = new THREE.InstancedMesh(new THREE.ShapeGeometry(leafShape, 4), M.leaf, 90);
  leaves.frustumCulled = false;
  scene.add(leaves);
  const leafAt = [];
  const lr = rng(9);
  for (let i = 0; i < 90; i++) {
    const y = 0.15 + lr() * 1.25;
    const side = lr() < 0.5 ? -1 : 1;
    const x = side * (0.05 + lr() * (radiusAt(inner, y) - 0.09));
    leafAt.push([x, y, lr() * Math.PI * 2, lr()]);
  }
  const L1 = 0.62, L2 = 1.42;
  const keys = [
    { t: c.s(0) - 0.6, p: [0.8, 1.15, 3.7], l: [0, 1.0, 0] },
    { t: c.s(0) + 3, p: [0.6, 1.6, 3.2], l: [0, 1.15, 0] },
    { t: c.s(1) + 0.5, p: [0.1, 1.5, 3.1], l: [0, 1.05, 0] },
    { t: c.s(1) + 3.6, p: [0.7, 0.8, 2.6], l: [0.4, 0.45, 0] },
    { t: c.s(2) + 1, p: [0.2, 1.0, 2.9], l: [0.1, 0.8, 0] },
    { t: c.s(3), p: [-0.15, 1.1, 2.2], l: [0, 0.9, 0] },
    { t: c.e(3) + 0.8, p: [-0.4, 1.3, 2.5], l: [0, 1.0, 0] },
  ];
  let last = "";
  return {
    scene,
    item: { no: 3, name: "குதிர்" },
    update(t) {
      glide(keys, t, 40, 1.7);
      const o = k(t, c.s(1) - 0.3, c.s(1) + 0.9);
      kd.open(o);
      kd.group.children.forEach((ch) => {
        if (ch.userData.band) ch.visible = o < 0.5;
      });
      kd.lid.position.set(0, 1.87 + 0.5 * k(t, c.s(1) - 0.3, c.s(1) + 0.6), -0.25 * k(t, c.s(1) - 0.3, c.s(1) + 0.6));
      kd.lid.visible = t < c.s(1) + 0.8;
      const fill = k(t, c.s(1) + 0.4, c.s(1) + 3.2);
      const drain = 0.16 * k(t, c.s(1) + 3.4, c.e(2));
      const oldTop = L1 - drain, newTop = L1 + (L2 - L1) * fill - drain;
      const key = `${oldTop.toFixed(3)}|${newTop.toFixed(3)}|${o > 0.001}`;
      if (key !== last) {
        last = key;
        setLayers(oldTop, newTop);
        for (const m of layers) m.visible = o > 0.3 || t > c.s(1);
      }
      // The column only shows once the bin is cut open.
      for (const m of layers) m.visible = o > 0.02;
      const pouring = win(t, c.s(1) + 0.4, c.s(1) + 3.3, 0.2, 0.3);
      for (let i = 0; i < 160; i++) {
        const ph = fract(t * 1.3 + hash(i, 1));
        const yTop = base + 2.4, ySurf = base + newTop;
        const y = lerp(yTop, ySurf, ph);
        setDot(pour, i, (hash(i, 2) - 0.5) * 0.08, y, -0.03 - hash(i, 3) * 0.05, pouring > 0.01 ? pouring : 0.0001, 0.6 * pouring + 0.0001, 0.6 * pouring + 0.0001);
      }
      pour.instanceMatrix.needsUpdate = true;
      const out = win(t, c.s(1) + 3.4, c.e(2) + 0.3, 0.3, 0.4);
      kd.stopper.position.x = 0.58 + 0.25 * k(t, c.s(1) + 3.0, c.s(1) + 3.5);
      kd.stopper.position.y = 0.14 - 0.12 * k(t, c.s(1) + 3.0, c.s(1) + 3.5);
      for (let i = 0; i < 70; i++) {
        const ph = fract(t * 1.1 + hash(i, 4));
        const x = 0.66 + ph * 0.32, y = base + 0.14 - ph * ph * 0.3;
        setDot(trickle, i, x + (hash(i, 5) - 0.5) * 0.03, y, 0.08 + (hash(i, 6) - 0.5) * 0.05, out > 0.01 ? out : 0.0001);
      }
      trickle.instanceMatrix.needsUpdate = true;
      heap.scale.set(1, Math.max(0.001, 0.12 + 0.5 * k(t, c.s(1) + 3.6, c.e(2))), 1);
      const lv = k(t, c.s(3) + 0.2, c.s(3) + 1.6);
      for (let i = 0; i < 90; i++) {
        const [x, y, a, d] = leafAt[i];
        const inside = y < newTop - 0.03 && y > 0.04;
        const s = inside ? ease(clamp01(lv * 1.6 - d * 0.6)) : 0;
        setDot(leaves, i, x, base + y, 0.004, s + 0.0001, s + 0.0001, 1, new THREE.Euler(0, 0, a));
      }
      leaves.instanceMatrix.needsUpdate = true;
      ui.label("kudhir", "குதிர்", new V3(0.0, base + 2.05, 0.0), win(t, c.s(0) + 2.2, c.e(0) + 0.2));
      ui.label("new", "புது நெல்", new V3(-0.18, base + newTop - 0.1, 0.0), win(t, c.s(2) - 0.4, c.e(2) + 0.2), "");
      ui.label("old", "பழைய நெல்", new V3(-0.2, base + 0.32, 0.0), win(t, c.s(2) + 0.1, c.e(2) + 0.2), "hot");
      ui.label("out", "முதல்ல வெளியே", new V3(0.72, base + 0.18, 0.08), win(t, c.s(2) + 0.8, c.e(2) + 0.2), "hot");
      ui.label("neem", "வேப்பிலை", new V3(0.2, base + 0.9, 0.0), win(t, c.s(3) + 0.9, c.e(3) + 0.4), "cool");
    },
  };
}

/** 4. Muttram — the open courtyard: light and air in, hot air out, rain in. */
function muttramScene(c) {
  const scene = new THREE.Scene();
  const clear = new THREE.Color(0xa8cdee), grey = new THREE.Color(0x5c6670);
  const bgClear = new THREE.Color(0xb9d3ea), bgRain = new THREE.Color(0x66707a);
  scene.background = bgClear.clone();
  scene.fog = new THREE.Fog(0xe8d2a8, 18, 45);
  const L = lights(scene, { sun: [6, 12, 4], target: [0, 0, 0], power: 4.2, hemi: [0xfff0d8, 0x6a5030, 0.8], box: 8, env: 0.5 });
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(60, 60), M.ground);
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  scene.add(ground);
  const house = makeHouse(scene);
  palm(scene, -7, -6, 8, 0.8, 4);
  palm(scene, 7.5, -5, 7, -0.6, 5);
  palm(scene, -8, 4, 7.5, 0.5, 6);
  // Light shafts into the courtyard.
  const shaftMat = new THREE.MeshBasicMaterial({ color: 0xfff0c8, transparent: true, opacity: 0.0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
  const shaft = new THREE.Mesh(new THREE.BoxGeometry(2.4, 7, 2.4), shaftMat);
  shaft.position.set(0.9, 3.4, 0.5);
  shaft.rotation.z = 0.36;
  // (Not added: as a box it read as a glass block, not light.)
  const heat = sprites(scene, 60, { color: 0xff7a2a, blending: THREE.AdditiveBlending });
  const breeze = sprites(scene, 30, { color: 0xbfe6ff, blending: THREE.AdditiveBlending });
  // Rain everywhere, curtains off the inner eaves, a pool in the courtyard.
  const rainMat = new THREE.MeshBasicMaterial({ color: 0xcfe6ff, transparent: true, opacity: 0.55, depthWrite: false });
  const rain = new THREE.InstancedMesh(new THREE.BoxGeometry(0.012, 0.45, 0.012), rainMat, 700);
  rain.frustumCulled = false;
  scene.add(rain);
  const curtain = new THREE.InstancedMesh(new THREE.BoxGeometry(0.02, 0.3, 0.02), rainMat, 260);
  curtain.frustumCulled = false;
  scene.add(curtain);
  const poolMat = new THREE.MeshPhysicalMaterial({ color: 0x3f86c4, roughness: 0.05, transparent: true, opacity: 0.0, envMapIntensity: 1.5 });
  const pool = new THREE.Mesh(new THREE.PlaneGeometry(2 * house.B - 0.05, 2 * house.B - 0.05), poolMat);
  pool.rotation.x = -Math.PI / 2;
  scene.add(pool);
  const ripples = sprites(scene, 26, { map: T.ring, color: 0xe6f4ff });
  const B = house.B, Bi = B - 0.3;
  const keys = [
    { t: c.s(0) - 0.6, p: [0, 26, 22], l: [0, 0, 0] },
    { t: c.s(0) + 3.5, p: [5, 17, 13], l: [0, 0.6, 0] },
    { t: c.s(1), p: [2.2, 10, 5.0], l: [0, 1.4, 0] },
    { t: c.s(2), p: [-0.7, 9.0, 3.0], l: [0, 0.2, 0] },
    { t: c.e(2) + 0.8, p: [-1.4, 8.4, 2.8], l: [0, 0.2, 0] },
  ];
  return {
    scene,
    item: { no: 4, name: "முற்றம்" },
    update(t) {
      glide(keys, t, 44, 1.55);
      const rainy = k(t, c.s(2) - 0.2, c.s(2) + 1.2);
      scene.background.copy(bgClear).lerp(bgRain, rainy);
      scene.fog.color.setHex(0xe8d2a8).lerp(grey, rainy);
      L.sun.intensity = 4.2 * (1 - 0.7 * rainy);
      L.hemi.color.copy(clear).lerp(grey, rainy).lerp(new THREE.Color(0xfff0d8), 0.5 * (1 - rainy));
      shaftMat.opacity = 0.07 * win(t, c.s(0) + 2.0, c.s(2) + 0.6, 1.0, 1.0);
      const hot = win(t, c.s(1) - 0.2, c.e(1) + 1.0, 0.6, 0.8);
      for (let i = 0; i < heat.length; i++) {
        const ph = fract(t / 3.2 + hash(i, 1));
        const a = hash(i, 2) * Math.PI * 2;
        const r0 = 2.6 + hash(i, 3) * 1.2;
        const r = r0 * (1 - Math.min(1, ph * 1.8)) + 0.4 * hash(i, 4);
        const y = 1.6 + Math.max(0, ph - 0.45) * 9;
        setSprite(heat[i], Math.cos(a) * r, y, Math.sin(a) * r, 0.5 + ph * 0.6, Math.sin(ph * Math.PI) * 0.5 * hot);
      }
      for (let i = 0; i < breeze.length; i++) {
        const ph = fract(t / 4 + hash(i, 5));
        const z = 6 - ph * 7;
        setSprite(breeze[i], (hash(i, 6) - 0.5) * 1.2, 1.2 + hash(i, 7) * 0.8, z, 0.25, Math.sin(ph * Math.PI) * 0.35 * hot);
      }
      rain.visible = curtain.visible = rainy > 0.01;
      rainMat.opacity = 0.5 * rainy;
      for (let i = 0; i < 700; i++) {
        const x = (hash(i, 8) - 0.5) * 16, z = (hash(i, 9) - 0.5) * 16;
        const inside = Math.abs(x) < 4.9 && Math.abs(z) < 4.9;
        const floorY = inside ? (Math.abs(x) < Bi && Math.abs(z) < Bi ? 0.12 : 3.2) : 0;
        const ph = fract(t * 1.4 + hash(i, 10));
        setDot(rain, i, x + ph * 0.3, lerp(14, floorY, ph), z, 1);
      }
      rain.instanceMatrix.needsUpdate = true;
      for (let i = 0; i < 260; i++) {
        const side = i % 4, u = (hash(i, 11) - 0.5) * 2 * Bi;
        const [x, z] = side === 0 ? [u, -Bi] : side === 1 ? [u, Bi] : side === 2 ? [-Bi, u] : [Bi, u];
        const ph = fract(t * 1.8 + hash(i, 12));
        setDot(curtain, i, x * 0.98, lerp(house.hI + 0.05, 0.14, ph), z * 0.98, 1);
      }
      curtain.instanceMatrix.needsUpdate = true;
      const pl = k(t, c.s(2) + 0.6, c.e(2));
      poolMat.opacity = 0.85 * pl;
      pool.position.y = 0.121 + 0.05 * pl;
      pool.visible = pl > 0.01;
      for (let i = 0; i < ripples.length; i++) {
        const ph = fract(t * 0.9 + hash(i, 13));
        const x = (hash(i, 14) - 0.5) * 2 * (B - 0.3), z = (hash(i, 15) - 0.5) * 2 * (B - 0.3);
        ripples[i].material.rotation = 0;
        setSprite(ripples[i], x, 0.18 + 0.05 * pl, z, 0.1 + ph * 0.5, (1 - ph) * 0.6 * pl);
      }
      ui.label("muttram", "முற்றம்", new V3(0, 0.5, 0.9), win(t, c.s(0) + 0.8, c.e(0) + 0.3));
      ui.label("hot", "சூடான காத்து மேலே", new V3(0, 5.5, 0), win(t, c.s(1) + 0.4, c.e(1) + 0.3), "hot");
      ui.label("rain", "மழை நீர் உள்ளே", new V3(0.6, 0.3, 0.6), win(t, c.s(2) + 1.5, c.e(2) + 0.3), "cool");
    },
  };
}

/** End: the four, side by side, and the host. */
function endScene(c) {
  const scene = new THREE.Scene();
  scene.background = sky("#26160a", "#4e2e16");
  const L = lights(scene, { sun: [3, 5, 4], target: [0, 0.6, 0], power: 4.2, hemi: [0xffe6c6, 0x5a3a20, 0.6], box: 4 });
  windowLight(scene, L.sun, { dist: 3.6, w: 3.6, h: 2.2, bars: 7 });
  room(scene, { width: 12, depth: 4, wallZ: -1.3, height: 3.6 });
  // Two rows: the pot and the little house in front, the kudhir and the uri behind.
  const pot = makePot(scene, { x: -0.55, z: 0.55, water: 0 });
  box(0.08, 1.9, 0.08, M.wood, 0.15, 0.95, -0.6, scene);
  box(0.08, 1.9, 0.08, M.wood, 0.95, 0.95, -0.6, scene);
  box(0.95, 0.08, 0.08, M.wood, 0.55, 1.92, -0.6, scene);
  const uri = makeUri(scene, { hook: [0.55, 1.88, -0.6], potScale: 0.6 });
  const kd = makeKudhir(scene, { x: -0.55, z: -0.55, plinth: 0.12 });
  kd.group.scale.setScalar(0.6);
  kd.plinth.scale.set(0.65, 1, 0.65);
  const mini = new THREE.Scene();
  const house = makeHouse(mini);
  house.group.scale.setScalar(0.075);
  house.group.position.set(0.55, 0.4, 0.55);
  scene.add(house.group);
  box(0.8, 0.4, 0.8, M.wood, 0.55, 0.2, 0.55, scene);
  const keys = [
    { t: c.s(0) - 0.6, p: [-1.0, 1.5, 3.7], l: [0, 0.72, 0] },
    { t: c.s(1), p: [0.6, 1.65, 3.9], l: [0, 0.75, 0] },
    { t: c.e(1) + 1, p: [0.3, 1.7, 5.6], l: [0.05, 1.05, 0] },
  ];
  return {
    scene,
    item: null,
    update(t) {
      glide(keys, t, 46);
      uri.group.rotation.z = Math.sin(t * 1.1) * 0.04;
      // Names during the first line; the host takes over for the question.
      const a = win(t, c.s(0) + 0.4, c.s(1) + 0.2, 0.5, 0.5);
      ui.label("e1", "மண் பானை", new V3(-0.55, 0.62, 0.55), a);
      ui.label("e2", "உறி", new V3(0.55, 1.62, -0.6), a);
      ui.label("e3", "குதிர்", new V3(-0.55, 1.36, -0.55), a);
      ui.label("e4", "முற்றம்", new V3(0.55, 0.7, 0.55), a);
      ui.host = k(t, c.s(1) - 0.2, c.s(1) + 0.6);
      ui.note = t > c.s(1) ? { html: "உங்க பாட்டி வீட்டுல <em>எது?</em>", a: win(t, c.s(1) + 1.5, c.e(1) + 3, 0.4, 0.4) } : null;
    },
  };
}

const SCENES = { pot: potScene, "pot-cut": potScene, zeer: zeerScene, uri: uriScene, kudhir: kudhirScene, muttram: muttramScene, end: endScene };
const GROUP = { pot: "pot", "pot-cut": "pot" };

// ───────────────────────── captions ─────────────────────────
/** A line's words in chunks of about two or three words, each with its time share (by letters). */
function chunks(line) {
  const words = line.text.split(/\s+/).filter(Boolean);
  const out = [];
  let cur = [];
  for (const w of words) {
    cur.push(w);
    const len = cur.join(" ").length;
    if (len >= 16 || /[.!?,]$/.test(w) && len >= 8) {
      out.push(cur.join(" "));
      cur = [];
    }
  }
  if (cur.length) out.push(cur.join(" "));
  const total = out.reduce((s, x) => s + x.length, 0);
  let at = line.start;
  return out.map((text) => {
    const d = ((line.end - line.start) * text.length) / total;
    const c = { text: text.replace(/[,]$/, ""), start: at, end: at + d };
    at += d;
    return c;
  });
}

// ───────────────────────── the frame ─────────────────────────
let PLAN = null;
window.__setup = (tl) => {
  buildMaterials();
  const groups = [];
  for (const l of tl.lines) {
    const g = GROUP[l.scene] ?? l.scene;
    if (!groups.length || groups[groups.length - 1].key !== g) groups.push({ key: g, make: SCENES[l.scene], lines: [] });
    groups[groups.length - 1].lines.push(l);
  }
  groups.forEach((g, i) => {
    g.from = i === 0 ? 0 : (groups[i - 1].lines.at(-1).end + g.lines[0].start) / 2;
  });
  groups.forEach((g, i) => (g.to = i === groups.length - 1 ? tl.duration + 1 : groups[i + 1].from));
  for (const g of groups) g.scene = g.make(cues(g.lines));
  // Items' first appearance (for the big title).
  const seen = new Set();
  for (const g of groups) {
    const it = g.scene.item;
    if (it && !seen.has(it.no)) {
      seen.add(it.no);
      g.title = true;
    }
  }
  PLAN = { tl, groups, caps: tl.lines.flatMap(chunks) };
  // Compile every scene once so the first frames don't stall.
  for (const g of groups) renderer.compile(g.scene.scene, camera);
  return groups.map((g) => `${g.key} ${g.from.toFixed(2)}–${g.to.toFixed(2)}`);
};

window.__frame = (t) => {
  const { groups, caps } = PLAN;
  const g = groups.find((x) => t >= x.from && t < x.to) ?? groups[groups.length - 1];
  ui.labels = [];
  ui.note = null;
  ui.hook = null;
  ui.host = 0;
  g.scene.update(t);
  renderer.render(g.scene.scene, camera);
  X.setTransform(1, 0, 0, 1, 0, 0);
  X.globalAlpha = 1;
  X.drawImage(canvas, 0, 0);
  X.drawImage(VIGNETTE, 0, 0);
  for (const l of ui.labels) drawLabel(l);

  // Host: top right corner (the user, 2026-12-15), clear of the Shorts buttons lower down.
  if (ui.host > 0.003) {
    const img = $("host");
    const w = 300, h = (w * img.naturalHeight) / img.naturalWidth;
    X.save();
    X.globalAlpha = ui.host;
    X.shadowColor = "rgba(0,0,0,.5)";
    X.shadowBlur = 30;
    X.shadowOffsetY = 16;
    X.drawImage(img, W - 30 - w, 400 + (1 - ease(ui.host)) * 120, w, h);
    X.restore();
  }
  // Hook words.
  if (ui.hook && ui.hook.a > 0.003) {
    X.save();
    X.globalAlpha = ui.hook.a;
    runs(ui.hook.html).forEach((line, i) => drawRuns(line, 540, 430 + 112 + i * 134, '112px "Cap"', "#fff", "#ffc93c", 14, "#1a0d04"));
    X.restore();
  }
  // Item chip + big title at an item's first scene. The opening scene has the hook instead of a title.
  const it = g.scene.item;
  const first = g === groups[0];
  const titleA = it && g.title && !first ? win(t, g.from + 0.15, g.from + 2.3, 0.35, 0.45) : 0;
  const chipA = !it ? 0 : first ? k(t, g.lines[1].start, g.lines[1].start + 0.5) : g.title ? k(t, g.from + 2.0, g.from + 2.5) : 1;
  if (chipA > 0.003) {
    X.save();
    X.globalAlpha = chipA;
    X.font = '34px "Pop"';
    const nw = X.measureText(`${it.no} / 4`).width;
    X.font = '44px "Head"';
    const tw = X.measureText(it.name).width;
    const w = nw + 18 + tw + 68, h = 96, x0 = 540 - w / 2;
    rrect(x0, 250, w, h, 48);
    X.fillStyle = "rgba(24,14,6,.62)";
    X.fill();
    X.lineWidth = 2;
    X.strokeStyle = "rgba(240,190,90,.75)";
    X.stroke();
    X.textBaseline = "middle";
    X.textAlign = "left";
    X.font = '34px "Pop"';
    X.fillStyle = "#f0b44c";
    X.fillText(`${it.no} / 4`, x0 + 34, 250 + h / 2 + 2);
    X.font = '44px "Head"';
    X.fillStyle = "#fbe7bf";
    X.fillText(it.name, x0 + 34 + nw + 18, 250 + h / 2 + 4);
    X.restore();
  }
  if (titleA > 0.003) {
    X.save();
    X.globalAlpha = titleA;
    X.translate(540, 640 + (1 - titleA) * 24);
    X.scale(0.96 + 0.04 * titleA, 0.96 + 0.04 * titleA);
    X.textAlign = "center";
    X.textBaseline = "alphabetic";
    X.font = '46px "Pop"';
    X.fillStyle = "#f0b44c";
    X.fillText(`${it.no} / 4`.split("").join(" "), 0, -110);
    X.font = '150px "Head"';
    X.shadowColor = "rgba(0,0,0,.65)";
    X.shadowBlur = 30;
    X.shadowOffsetY = 6;
    X.fillStyle = "#fff6e2";
    X.fillText(it.name, 0, 60);
    X.restore();
  }
  // A note in the middle.
  if (ui.note && ui.note.a > 0.003) {
    X.save();
    X.globalAlpha = ui.note.a;
    X.translate(0, (1 - ui.note.a) * 20);
    const line = runs(ui.note.html)[0];
    X.font = '54px "Lab"';
    const w = line.reduce((s, [x]) => s + X.measureText(x).width, 0) + 86, h = 104;
    rrect(540 - w / 2, 1060, w, h, 26);
    X.fillStyle = "rgba(24,14,6,.72)";
    X.fill();
    X.lineWidth = 3;
    X.strokeStyle = "rgba(240,190,90,.8)";
    X.stroke();
    drawRuns(line, 540, 1060 + 70, '54px "Lab"', "#fff3d6", "#7fd0ff");
    X.restore();
  }
  // Captions: the current chunk, popping in.
  const ch = caps.find((x) => t >= x.start - 0.05 && t < x.end + 0.12);
  if (ch && !(ui.hook && t < 0.5)) {
    const p = ease(clamp01((t - ch.start + 0.05) / 0.14));
    const lines = wrap(ch.text, '80px "Cap"', 860);
    const cy = 1250 + (lines.length * 98) / 2;
    X.save();
    X.globalAlpha = p;
    X.translate(500, cy);
    X.scale(0.9 + 0.1 * p, 0.9 + 0.1 * p);
    X.shadowColor = "rgba(0,0,0,.55)";
    X.shadowBlur = 24;
    X.shadowOffsetY = 8;
    lines.forEach((s, i) => drawRuns([[s, false]], 0, -cy + 1250 + 78 + i * 98, '80px "Cap"', "#fff", "#fff", 13, "#140a03"));
    X.restore();
  }
  // Fade through dark at scene changes and at the very end.
  let fade = 0;
  for (const x of groups) if (x.from > 0) fade = Math.max(fade, 1 - Math.min(1, Math.abs(t - x.from) / 0.32));
  fade = Math.max(fade, k(t, PLAN.tl.duration - 0.5, PLAN.tl.duration));
  if (fade > 0.002) {
    X.globalAlpha = ease(fade);
    X.fillStyle = "#0b0603";
    X.fillRect(0, 0, W, H);
    X.globalAlpha = 1;
  }
  return OUT.toDataURL("image/jpeg", 0.93).slice(23);
};

await document.fonts.load('80px "Cap"');
await document.fonts.load('46px "Lab"');
await document.fonts.load('150px "Head"');
await document.fonts.load('46px "Pop"');
await new Promise((r) => {
  const img = $("host");
  if (img.complete) r();
  else img.onload = img.onerror = r;
});
window.__ready = true;
