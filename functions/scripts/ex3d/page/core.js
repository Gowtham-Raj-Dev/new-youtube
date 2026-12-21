/**
 * ex3d engine: 3D Shorts for every channel (Ulagam Ippo, Decrypted Things, …), drawn with three.js.
 * Every model is built from code (lathe profiles, boxes, tubes, canvas textures): nothing is
 * downloaded, so there is nothing anyone else owns in the picture.
 *
 * A video is one scene file (scripts/ex3d/videos/<channel>/<NN>.js) that imports what it needs from
 * here and exports SCENES (scene key → maker) and optionally GROUP, materials() and theme.
 * The channel's look (fonts, colours, host or not) comes from its channel.json, via the timeline.
 *
 * The recorder calls window.__setup(timeline) once, then window.__frame(t) for every frame; all
 * motion is a pure function of t, so any frame can be drawn in any order.
 */
import * as THREE from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { clamp01, ease, lerp, k, win, fract, hash, rng, tex, blotch, sky } from "./util.js";
import { T, M, buildMaterials } from "./materials.js";

const W = 1080;
const H = 1920;
/** Output scale: everything is laid out in 1080×1920 units; "?scale=1.3333" renders it at 1440×2560 (2K). */
const S = Number(new URLSearchParams(location.search).get("scale") ?? 1) || 1;
const V2 = THREE.Vector2;
const V3 = THREE.Vector3;

const canvas = document.getElementById("c");
// Alpha, so a scene without a background lets a 2D backdrop (ui.backdrop) show through.
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: true, powerPreference: "high-performance" });
renderer.setClearColor(0x000000, 0);
renderer.setPixelRatio(S);
renderer.setSize(W, H, false);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.0;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const ENV = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;
const camera = new THREE.PerspectiveCamera(38, W / H, 0.01, 200);

/**
 * Async loads (HDRIs, textures: kit/real.js) register here; __setup waits for all of them before the first
 * frame, so every frame is drawn with everything loaded (no pop-in). Returns the promise.
 */
const PENDING = new Set();
function track(p) {
  PENDING.add(p);
  p.then(() => PENDING.delete(p), () => PENDING.delete(p));
  return p;
}
/**
 * Draws one scene to the 3D canvas with that scene's own exposure and tone mapping (scene.userData, set by
 * kit/real.js realSky); scenes that set neither get the engine's old 1.0 / ACES, unchanged.
 */
let THUMB_SHIFT = 0;
function render3d(scene) {
  const u = scene.userData;
  renderer.toneMappingExposure = u.exposure ?? 1.0;
  renderer.toneMapping = u.toneMapping ?? THREE.ACESFilmicToneMapping;
  if (THUMB_SHIFT) camera.setViewOffset(W, H, 0, THUMB_SHIFT * H, W, H);
  renderer.render(scene, camera);
  if (THUMB_SHIFT) camera.clearViewOffset();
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

// ───────────────────────── UI ─────────────────────────
// Composing the picture here (3D frame + a 2D layer) and handing back one JPEG is far faster than
// a page screenshot (1.2 s a frame on this PC).
const OUT = document.createElement("canvas");
OUT.width = Math.round(W * S);
OUT.height = Math.round(H * S);
const X = OUT.getContext("2d");

/**
 * Channel looks. channel.json "theme" is a name here, or { "base": name, …overrides } (one level deep).
 * Fonts are files in functions/assets/fonts, loaded under the four family names the drawing uses.
 */
const THEMES = {
  // Ulagam Ippo: warm clay, gold and brown (video 16).
  warm: {
    fonts: { Cap: "MuktaMalar-ExtraBold.ttf", Lab: "HindMadurai-Bold.ttf", Head: "NotoSerifTamil-ExtraBold.ttf", Pop: "Poppins-ExtraBold.ttf" },
    vignette: [20, 8, 0, 0.55],
    fade: "#0b0603",
    label: { "": ["rgba(255,248,232,.94)", "#e2a23b", "#3a1c08"], cool: ["rgba(226,244,255,.95)", "#3e9be0", "#0c3555"], hot: ["rgba(255,236,224,.95)", "#e8662c", "#5a1a04"] },
    stem: [226, 162, 59],
    dot: ["#ffd27a", "#3a1c08"],
    chip: { bg: "rgba(24,14,6,.62)", border: "rgba(240,190,90,.75)", no: "#f0b44c", name: "#fbe7bf" },
    title: { no: "#f0b44c", name: "#fff6e2" },
    note: { bg: "rgba(24,14,6,.72)", border: "rgba(240,190,90,.8)", ink: "#fff3d6", em: "#7fd0ff" },
    hook: { ink: "#fff", em: "#ffc93c", stroke: "#1a0d04" },
    cap: { ink: "#fff", stroke: "#140a03", now: null },
  },
  // The 3D Shorts channel: night blue and cyan, a "case file" feel; the spoken word lights up yellow.
  cool: {
    fonts: { Cap: "MuktaMalar-ExtraBold.ttf", Lab: "HindMadurai-Bold.ttf", Head: "MuktaMalar-ExtraBold.ttf", Pop: "Poppins-ExtraBold.ttf" },
    vignette: [2, 8, 20, 0.6],
    fade: "#02060e",
    label: { "": ["rgba(236,248,255,.95)", "#38c6f4", "#06263a"], cool: ["rgba(226,244,255,.95)", "#3e9be0", "#0c3555"], hot: ["rgba(255,236,224,.95)", "#ff6a3d", "#5a1a04"] },
    stem: [56, 198, 244],
    dot: ["#7fe3ff", "#06263a"],
    chip: { bg: "rgba(4,14,28,.66)", border: "rgba(56,198,244,.8)", no: "#38c6f4", name: "#e8f6ff" },
    title: { no: "#38c6f4", name: "#ffffff" },
    note: { bg: "rgba(4,14,28,.76)", border: "rgba(56,198,244,.85)", ink: "#eaf7ff", em: "#ffd23c" },
    hook: { ink: "#fff", em: "#ffd23c", stroke: "#020a16" },
    cap: { ink: "#fff", stroke: "#020a16", now: "#ffd23c" },
  },
  // Bright toy-like 3D ("Decrypt"-style): sunny colours, white pills, hard cuts between shots.
  toy: {
    fonts: { Cap: "MuktaMalar-ExtraBold.ttf", Lab: "HindMadurai-Bold.ttf", Head: "MuktaMalar-ExtraBold.ttf", Pop: "Poppins-ExtraBold.ttf" },
    vignette: [30, 24, 40, 0.16],
    fade: "#ffffff",
    cut: true,
    // Smooth (the user, 2026-12-17: "vfx smooth ha erukanum"): a 0.45 s crossfade between shots instead of a hard cut.
    xfade: 0.45,
    label: { "": ["rgba(255,255,255,.96)", "#ff9f1c", "#14213d"], cool: ["rgba(232,246,255,.97)", "#2f9be8", "#0c3555"], hot: ["rgba(255,238,230,.97)", "#ef3b2c", "#5a1204"], good: ["rgba(234,250,238,.97)", "#22b04b", "#0b3d1a"] },
    stem: [255, 159, 28],
    dot: ["#ffbf4d", "#14213d"],
    chip: { bg: "rgba(20,33,61,.7)", border: "rgba(255,159,28,.85)", no: "#ffbf4d", name: "#ffffff" },
    title: { no: "#ffbf4d", name: "#ffffff" },
    note: { bg: "rgba(20,33,61,.78)", border: "rgba(255,159,28,.9)", ink: "#ffffff", em: "#ffd23c" },
    hook: { ink: "#fff", em: "#ffd23c", stroke: "#14213d" },
    // Shorts-style captions low in the frame (the user, 2026-12-16): big bold white, thick navy outline,
    // the word being said in yellow (times guessed by letters when the voice gives none), a pop on each chunk.
    cap: { ink: "#fff", stroke: "#0b1430", now: "#ffd23c", guess: true, size: 76, lead: 92, y: 1590, max: 800, width: 16, pop: false },
  },
};
function makeTheme(spec) {
  const s = typeof spec === "string" ? { base: spec } : spec ?? {};
  const base = THEMES[s.base ?? "warm"] ?? THEMES.warm;
  const out = {};
  for (const key of Object.keys(base)) {
    const v = base[key], o = s[key];
    out[key] = o === undefined ? v : v && typeof v === "object" && !Array.isArray(v) ? { ...v, ...o } : o;
  }
  return out;
}
let THEME = makeTheme("warm");
let VIGNETTE = null;
function vignette([r, g, b, a]) {
  const c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  const x = c.getContext("2d");
  x.translate(540, 864);
  x.scale(918 / 1344, 1);
  const gr = x.createRadialGradient(0, 0, 0, 0, 0, 1344);
  gr.addColorStop(0.55, `rgba(${r},${g},${b},0)`);
  gr.addColorStop(1, `rgba(${r},${g},${b},${a})`);
  x.fillStyle = gr;
  x.fillRect(-2000, -1200, 4000, 2400);
  return c;
}
let HOST = null;

/**
 * What a scene's update(t) sets for this frame: labels pinned to 3D points, a note, the hook words,
 * the host (0–1) and `draw`: extra 2D drawing, functions (X, t) called after the labels.
 */
const ui = {
  labels: [],
  draw: [],
  label(id, text, pos, a, kind = "") {
    if (a <= 0.003) return;
    const v = pos.clone().project(camera);
    this.labels.push({ text, x: ((v.x + 1) / 2) * W, y: ((1 - v.y) / 2) * H, a, kind });
  },
};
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
  const [bg, border, ink] = THEME.label[kind] ?? THEME.label[""];
  X.save();
  const e = ease(a);
  X.globalAlpha = e;
  X.translate(0, (1 - e) * 24);
  X.font = '46px "Lab"';
  const w = X.measureText(text).width + 62, h = 84;
  // The pill stays on screen and clear of the Shorts buttons; stem and dot stay at the real point.
  const px = Math.min(930 - w / 2, Math.max(40 + w / 2, x));
  const dx = Math.min(px + w / 2 - 24, Math.max(px - w / 2 + 24, x));
  const stem = X.createLinearGradient(0, y - 88, 0, y - 18);
  const [sr, sg, sb] = THEME.stem;
  stem.addColorStop(0, `rgb(${sr},${sg},${sb})`);
  stem.addColorStop(1, `rgba(${sr},${sg},${sb},.2)`);
  X.fillStyle = stem;
  X.fillRect(dx - 2, y - 88, 4, 70);
  X.beginPath();
  X.arc(dx, y - 11, 11, 0, 7);
  X.fillStyle = THEME.dot[0];
  X.fill();
  X.lineWidth = 4;
  X.strokeStyle = THEME.dot[1];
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

// ───────────────────────── captions ─────────────────────────
/**
 * A line's words in chunks of about two or three words. With word times (ElevenLabs voices give
 * them) each chunk starts when its first word is said and carries its words for the karaoke colour;
 * without them each chunk gets its time share by letters.
 */
function chunks(line) {
  const words = line.text.split(/\s+/).filter(Boolean);
  const parts = [];
  let cur = [];
  words.forEach((w, i) => {
    cur.push(i);
    const len = cur.map((j) => words[j]).join(" ").length;
    if (len >= 16 || (/[.!?,]$/.test(w) && len >= 8)) {
      parts.push(cur);
      cur = [];
    }
  });
  if (cur.length) parts.push(cur);
  const text = (p) => p.map((j) => words[j]).join(" ").replace(/[,]$/, "");
  const timed = line.words?.length === words.length ? line.words : null;
  if (timed)
    return parts.map((p, i) => ({
      text: text(p),
      words: p.map((j, n) => ({ w: n === p.length - 1 ? words[j].replace(/[,]$/, "") : words[j], s: timed[j].s, e: timed[j].e })),
      start: timed[p[0]].s,
      end: i < parts.length - 1 ? timed[parts[i + 1][0]].s : line.end,
    }));
  const total = parts.reduce((s, p) => s + p.map((j) => words[j]).join(" ").length, 0);
  let at = line.start;
  return parts.map((p) => {
    const d = ((line.end - line.start) * p.map((j) => words[j]).join(" ").length) / total;
    // Estimated word times (by letters) inside the chunk, for themes that colour the word being said.
    const letters = p.reduce((s, j) => s + words[j].length + 1, 0);
    let w0 = at;
    const est = p.map((j, n) => {
      const dw = (d * (words[j].length + 1)) / letters;
      const o = { w: n === p.length - 1 ? words[j].replace(/[,]$/, "") : words[j], s: w0, e: w0 + dw };
      w0 += dw;
      return o;
    });
    const c = { text: text(p), start: at, end: at + d, words: THEME.cap.guess ? est : undefined };
    at += d;
    return c;
  });
}

// ───────────────────────── the frame ─────────────────────────
let PLAN = null;
let MOD = null;
let THUMB_IMG = null;
/**
 * A ready-made thumbnail picture, scaled to cover the 1080×1920 frame (centre crop). THUMB.zoom (> 1)
 * crops in: the picture's point (fx, fy) (0–1 of its size) lands at frame point (tx, ty), kept inside.
 */
function drawCover(img, TH = {}) {
  const z = TH.zoom ?? 1;
  const s = Math.max(W / img.naturalWidth, H / img.naturalHeight) * z;
  const w = img.naturalWidth * s, h = img.naturalHeight * s;
  let x = (W - w) / 2, y = (H - h) / 2;
  if (z !== 1) {
    x = Math.min(0, Math.max(W - w, (TH.tx ?? W / 2) - (TH.fx ?? 0.5) * w));
    y = Math.min(0, Math.max(H - h, (TH.ty ?? H / 2) - (TH.fy ?? 0.5) * h));
  }
  X.fillStyle = "#000";
  X.fillRect(0, 0, W, H);
  X.drawImage(img, x, y, w, h);
}

/**
 * The thumbnail frame: a video's scene file may export THUMB = { at, title, dur?, draw? }. For the last
 * `dur` seconds (0.1 by default) the frame shows the 3D of time `at` with a big title on top, so that frame
 * can be picked as the Shorts thumbnail. `title` is "a <em>b</em><br>c"; draw(X, t) adds extras (circles, arrows).
 * A picture "thumbnail.png|jpg|webp" in the video folder replaces the 3D; the title is still written on top
 * unless THUMB.imageHasText.
 * THUMB.shift (0–0.4): the 3D of the thumbnail moves up by that share of the height, so the subject shows
 * above the centred text.
 * THUMB.lines instead of title: [{ text, kind: "ink" | "banner", size?, color?, em?, tilt? }] stacked from
 * THUMB.y: "ink" is bold coloured text with a white outline (for light pictures), "banner" white text on a
 * tilted colour band.
 */
/** A thumbnail line's height on the frame (the same fit-to-width as the drawing below). */
function thumbLineHeight(L) {
  const size = L.size ?? 112;
  X.font = `${size}px "Cap"`;
  const w0 = runs(L.text)[0].reduce((s, [x]) => s + X.measureText(x).width, 0);
  const fs = Math.floor(size * Math.min(1, (L.kind === "banner" ? 880 : 960) / w0));
  return L.kind === "banner" ? fs * 1.34 + 26 : fs * 1.2;
}
function drawThumbLines(TH) {
  // Centred by default (the user, 2026-12-16): all the lines as one block in the middle of the frame, a
  // call-out (a line with its own y) just below the title with a little gap. THUMB.center: false = the old
  // top title + bottom call-out.
  const center = TH.center ?? true;
  const gap = 40;
  let y = TH.y ?? 150;
  if (center) {
    const total = TH.lines.reduce((s, L, i) => s + thumbLineHeight(L) + (i && L.y !== undefined ? gap : 0), 0);
    y = Math.round((TH.centerY ?? H * 0.5) - total / 2);
  }
  for (const [i, L] of TH.lines.entries()) {
    if (L.y !== undefined) {
      if (center) y += i ? gap : 0;
      else y = L.y; // a line can sit at its own height (e.g. a call-out at the bottom)
    }
    const size = L.size ?? 112;
    const line = runs(L.text)[0];
    const font = `${size}px "Cap"`;
    X.font = font;
    // Shrink to fit the width.
    const w0 = line.reduce((s, [x]) => s + X.measureText(x).width, 0);
    const fit = Math.min(1, (L.kind === "banner" ? 880 : 960) / w0);
    const fs = Math.floor(size * fit);
    const f = `${fs}px "Cap"`;
    X.save();
    if (L.kind === "banner") {
      const w = w0 * fit + 90, h = fs * 1.34;
      X.translate(540, y + h / 2);
      X.rotate(L.tilt ?? -0.035);
      X.shadowColor = "rgba(0,0,0,.35)";
      X.shadowBlur = 24;
      X.shadowOffsetY = 10;
      X.beginPath();
      X.roundRect(-w / 2, -h / 2, w, h, 26);
      X.fillStyle = L.color ?? "#e8261c";
      X.fill();
      X.shadowColor = "transparent";
      drawRuns(line, 0, fs * 0.36, f, "#ffffff", L.em ?? "#ffe14a", 10, L.stroke ?? "#7a0d06");
      y += h + 26;
    } else {
      X.shadowColor = "rgba(0,0,0,.22)";
      X.shadowBlur = 14;
      X.shadowOffsetY = 6;
      drawRuns(line, 540, y + fs * 0.92, f, L.color ?? "#0b1d4a", L.em ?? "#e8261c", 18, "#ffffff");
      y += fs * 1.2;
    }
    X.restore();
  }
}
function drawThumb(TH, t) {
  if (TH.lines) {
    if (TH.draw) {
      X.save();
      TH.draw(X, t);
      X.restore();
    }
    drawThumbLines(TH);
    return;
  }
  const g = X.createLinearGradient(0, 0, 0, 760);
  g.addColorStop(0, "rgba(8,14,30,.82)");
  g.addColorStop(0.6, "rgba(8,14,30,.45)");
  g.addColorStop(1, "rgba(8,14,30,0)");
  X.fillStyle = g;
  X.fillRect(0, 0, W, 760);
  if (TH.draw) {
    X.save();
    TH.draw(X, t);
    X.restore();
  }
  const size = TH.size ?? 122, lead = size * 1.12;
  X.save();
  X.shadowColor = "rgba(0,0,0,.6)";
  X.shadowBlur = 26;
  X.shadowOffsetY = 8;
  runs(TH.title).forEach((line, i) => drawRuns(line, 540, (TH.y ?? 300) + i * lead, `${size}px "Cap"`, "#ffffff", TH.em ?? "#ffd23c", 18, "#0b1430"));
  X.restore();
}

const loadImage = (src) =>
  new Promise((r) => {
    const img = new Image();
    img.onload = () => r(img);
    img.onerror = () => r(null);
    img.src = src;
  });

window.__setup = async (tl) => {
  const mod = await import(tl.scenes ?? "/video.js");
  MOD = mod;
  THEME = makeTheme(mod.theme ?? tl.theme ?? "warm");
  VIGNETTE = vignette(THEME.vignette);
  await Promise.all(
    Object.entries(THEME.fonts).map(async ([family, file]) => {
      const f = new FontFace(family, `url(/fonts/${file})`);
      document.fonts.add(await f.load());
    }),
  );
  HOST = tl.host ? await loadImage("/host.png") : null;
  THUMB_IMG = tl.thumbImage ? await loadImage(tl.thumbUrl ?? "/thumbnail") : null;
  await mod.preload?.(tl);
  buildMaterials();
  mod.materials?.({ THREE, T, M, tex, blotch });
  const SCENES = mod.SCENES, GROUP = mod.GROUP ?? {};
  const groups = [];
  for (const l of tl.lines) {
    const g = GROUP[l.scene] ?? l.scene;
    if (!SCENES[l.scene]) throw new Error(`No scene "${l.scene}" in the video's scene file`);
    if (!groups.length || groups[groups.length - 1].key !== g) groups.push({ key: g, make: SCENES[l.scene], lines: [] });
    groups[groups.length - 1].lines.push(l);
  }
  groups.forEach((g, i) => {
    g.from = i === 0 ? 0 : (groups[i - 1].lines.at(-1).end + g.lines[0].start) / 2;
  });
  groups.forEach((g, i) => (g.to = i === groups.length - 1 ? tl.duration + 1 : groups[i + 1].from));
  for (const g of groups) g.scene = g.make(cues(g.lines), tl);
  // Everything the factories started loading (real-look HDRIs and textures) is in before frame 0.
  while (PENDING.size) await Promise.all([...PENDING]);
  // Items' first appearance (for the big title), and how many there are ("2 / 5").
  const seen = new Set();
  for (const g of groups) {
    const it = g.scene.item;
    if (it && !seen.has(it.no)) {
      seen.add(it.no);
      g.title = true;
    }
  }
  PLAN = { tl, groups, caps: tl.lines.flatMap(chunks), items: tl.items ?? Math.max(0, ...groups.map((g) => g.scene.item?.no ?? 0)) };
  // Compile every scene once so the first frames don't stall.
  for (const g of groups) {
    renderer.toneMapping = g.scene.scene.userData.toneMapping ?? THREE.ACESFilmicToneMapping;
    renderer.compile(g.scene.scene, camera);
  }
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  return groups.map((g) => `${g.key} ${g.from.toFixed(2)}–${g.to.toFixed(2)}`);
};

/** The words of a caption chunk wrapped to `max` px: arrays of word indexes. */
function wrapWords(words, font, max) {
  X.font = font;
  const out = [];
  let cur = [];
  words.forEach((w, i) => {
    const t = [...cur.map((j) => words[j].w), w.w].join(" ");
    if (X.measureText(t).width > max && cur.length) {
      out.push(cur);
      cur = [i];
    } else cur.push(i);
  });
  if (cur.length) out.push(cur);
  return out;
}

/** The previous shot during a crossfade (made on first use, the size of OUT). */
let XF_CV = null;
/** Draws frame t onto OUT (the preview shows OUT live; the recorder encodes it). */
function compose(t) {
  const { groups, caps } = PLAN;
  // The thumbnail frame (last 0.1 s): a ready picture if the video folder has one, else THUMB's 3D + title.
  // A mirror video's script can give its own thumbnail title/crop ("thumb"), over the scene file's THUMB.
  const TH = PLAN.tl.thumb ? { ...MOD?.THUMB, ...PLAN.tl.thumb } : MOD?.THUMB;
  const inThumb = t >= PLAN.tl.duration - (TH?.dur ?? 0.1);
  if (inThumb && THUMB_IMG) {
    X.setTransform(S, 0, 0, S, 0, 0);
    X.globalAlpha = 1;
    drawCover(THUMB_IMG, TH);
    // AI pictures spell Tamil badly: the picture comes without text and the title is written on it here.
    if ((TH?.title || TH?.lines) && !TH.imageHasText) drawThumb({ ...TH, draw: null }, t);
    return;
  }
  const thumb = inThumb && TH;
  if (thumb) t = TH.at;
  THUMB_SHIFT = thumb ? TH.shift ?? 0 : 0;
  const g = groups.find((x) => t >= x.from && t < x.to) ?? groups[groups.length - 1];
  const resetUi = () => {
    ui.labels = [];
    ui.draw = [];
    ui.note = null;
    ui.hook = null;
    ui.host = 0;
    ui.backdrop = null;
  };
  /** The 3D picture (with its 2D backdrop, else black) drawn onto context C. */
  const paintShot = (C) => {
    C.setTransform(S, 0, 0, S, 0, 0);
    C.globalAlpha = 1;
    C.fillStyle = "#000";
    C.fillRect(0, 0, W, H);
    if (ui.backdrop) {
      C.save();
      ui.backdrop(C, t);
      C.restore();
    }
    C.drawImage(canvas, 0, 0, W, H);
  };
  // Crossfade (theme.xfade s): for a moment after a scene change the previous shot, still moving, fades out
  // over the new one. Its labels and icons are left out, so only the pictures blend.
  const gi = groups.indexOf(g);
  const XF = THEME.xfade ?? 0;
  const xp = !thumb && XF > 0 && gi > 0 && t < g.from + XF ? 1 - ease((t - g.from) / XF) : 0;
  if (xp > 0.002) {
    resetUi();
    groups[gi - 1].scene.update(t);
    render3d(groups[gi - 1].scene.scene);
    if (!XF_CV) {
      XF_CV = document.createElement("canvas");
      XF_CV.width = X.canvas.width;
      XF_CV.height = X.canvas.height;
    }
    paintShot(XF_CV.getContext("2d"));
  }
  resetUi();
  g.scene.update(t);
  render3d(g.scene.scene);
  // A 2D backdrop behind the 3D (scenes with no background), else black under it.
  paintShot(X);
  if (xp > 0.002) {
    X.setTransform(1, 0, 0, 1, 0, 0);
    X.globalAlpha = xp;
    X.drawImage(XF_CV, 0, 0);
    X.setTransform(S, 0, 0, S, 0, 0);
    X.globalAlpha = 1;
  }
  X.drawImage(VIGNETTE, 0, 0, W, H);
  if (thumb) {
    drawThumb(TH, t);
    return;
  }
  // Real-look scenes (kit/real.js): a soft dark gradient at the bottom keeps the white captions readable
  // over bright photographed ground and sky (scene.userData.capShade, 0 = none). Toy scenes never set it.
  const shade = g.scene.scene.userData.capShade ?? 0;
  if (shade > 0.003) {
    const gr = X.createLinearGradient(0, 1380, 0, H);
    gr.addColorStop(0, "rgba(0,0,0,0)");
    gr.addColorStop(0.45, `rgba(0,0,0,${shade * 0.75})`);
    gr.addColorStop(1, `rgba(0,0,0,${shade})`);
    X.fillStyle = gr;
    X.fillRect(0, 1380, W, H - 1380);
  }
  for (const l of ui.labels) drawLabel(l);
  for (const fn of ui.draw) {
    X.save();
    fn(X, t);
    X.restore();
  }

  // Host: top right corner (the user, 2026-12-15), clear of the Shorts buttons lower down.
  if (HOST && ui.host > 0.003) {
    const w = 300, h = (w * HOST.naturalHeight) / HOST.naturalWidth;
    X.save();
    X.globalAlpha = ui.host;
    X.shadowColor = "rgba(0,0,0,.5)";
    X.shadowBlur = 30;
    X.shadowOffsetY = 16;
    X.drawImage(HOST, W - 30 - w, 400 + (1 - ease(ui.host)) * 120, w, h);
    X.restore();
  }
  // Hook words.
  if (ui.hook && ui.hook.a > 0.003) {
    X.save();
    X.globalAlpha = ui.hook.a;
    runs(ui.hook.html).forEach((line, i) => drawRuns(line, 540, 430 + 112 + i * 134, '112px "Cap"', THEME.hook.ink, THEME.hook.em, 14, THEME.hook.stroke));
    X.restore();
  }
  // Item chip + big title at an item's first scene. The opening scene has the hook instead of a title.
  const it = g.scene.item;
  const first = g === groups[0];
  const count = `${it?.no} / ${PLAN.items}`;
  const titleA = it && g.title && !first ? win(t, g.from + 0.15, g.from + 2.3, 0.35, 0.45) : 0;
  const chipA = !it ? 0 : first ? k(t, g.lines[1]?.start ?? g.from + 2, (g.lines[1]?.start ?? g.from + 2) + 0.5) : g.title ? k(t, g.from + 2.0, g.from + 2.5) : 1;
  if (chipA > 0.003) {
    X.save();
    X.globalAlpha = chipA;
    X.font = '34px "Pop"';
    const nw = X.measureText(count).width;
    X.font = '44px "Head"';
    const tw = X.measureText(it.name).width;
    const w = nw + 18 + tw + 68, h = 96, x0 = 540 - w / 2;
    rrect(x0, 250, w, h, 48);
    X.fillStyle = THEME.chip.bg;
    X.fill();
    X.lineWidth = 2;
    X.strokeStyle = THEME.chip.border;
    X.stroke();
    X.textBaseline = "middle";
    X.textAlign = "left";
    X.font = '34px "Pop"';
    X.fillStyle = THEME.chip.no;
    X.fillText(count, x0 + 34, 250 + h / 2 + 2);
    X.font = '44px "Head"';
    X.fillStyle = THEME.chip.name;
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
    X.fillStyle = THEME.title.no;
    X.fillText(count.split("").join(" "), 0, -110);
    X.font = '150px "Head"';
    X.shadowColor = "rgba(0,0,0,.65)";
    X.shadowBlur = 30;
    X.shadowOffsetY = 6;
    X.fillStyle = THEME.title.name;
    X.fillText(it.name, 0, 60);
    X.restore();
  }
  // Hook question (script "hookQ": { lines, until?, y? }, lines as in THUMB.lines): there from the very first
  // frame, so a viewer with the sound off sees the puzzle at once, then fades out by `until` s (2026-12-19:
  // the user's reference study found the first frame decides whether a Short gets past ~1k views).
  const HQ = PLAN.tl.hookQ;
  if (HQ?.lines) {
    const until = HQ.until ?? 2.6;
    const a = 1 - ease(clamp01((t - (until - 0.45)) / 0.45));
    if (a > 0.003) {
      X.save();
      X.globalAlpha = a;
      drawThumbLines({ center: false, y: HQ.y ?? 300, lines: HQ.lines });
      X.restore();
    }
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
    X.fillStyle = THEME.note.bg;
    X.fill();
    X.lineWidth = 3;
    X.strokeStyle = THEME.note.border;
    X.stroke();
    drawRuns(line, 540, 1060 + 70, '54px "Lab"', THEME.note.ink, THEME.note.em);
    X.restore();
  }
  // Captions: the current chunk, popping in; with word times the word being said takes the "now" colour.
  const ch = caps.find((x) => t >= x.start - 0.05 && t < x.end + 0.12);
  if (ch && !(ui.hook && t < 0.5)) {
    // Size, line step, top and look come from the theme (cap.size/lead/y/max/width/box).
    const C = THEME.cap;
    const size = C.size ?? 80, lead = C.lead ?? 98, top = C.y ?? 1250, max = C.max ?? 860;
    const p = ease(clamp01((t - ch.start + 0.05) / 0.14));
    const font = `${size}px "Cap"`;
    const karaoke = C.now && ch.words;
    const lines = karaoke ? wrapWords(ch.words, font, max) : wrap(ch.text, font, max);
    const cy = top + (lines.length * lead) / 2;
    let now = -1;
    if (karaoke) ch.words.forEach((w, i) => t >= w.s - 0.03 && (now = i));
    X.save();
    X.globalAlpha = p;
    X.translate(500, cy);
    // pop: a quick overshoot (0.8 → 1.08 → 1) on each new chunk; otherwise a soft grow.
    const sc = C.pop ? 0.8 + 0.2 * p + 0.16 * Math.sin(p * Math.PI) * (1 - p * 0.5) : 0.94 + 0.06 * p;
    X.scale(sc, sc);
    const runsOf = (s) => (karaoke ? s.flatMap((j, n) => (n ? [[" ", false], [ch.words[j].w, j === now]] : [[ch.words[j].w, j === now]])) : [[s, false]]);
    if (C.box) {
      // A soft rounded pill behind each line (modern Shorts look).
      X.font = font;
      lines.forEach((s, i) => {
        const w = runsOf(s).reduce((a, [x]) => a + X.measureText(x).width, 0) + size * 0.9;
        const h = lead - 6;
        X.beginPath();
        X.roundRect(-w / 2, -cy + top + i * lead, w, h, h / 2.6);
        X.fillStyle = C.box;
        X.fill();
      });
    } else {
      X.shadowColor = "rgba(0,0,0,.55)";
      X.shadowBlur = 24;
      X.shadowOffsetY = 8;
    }
    lines.forEach((s, i) => {
      drawRuns(runsOf(s), 0, -cy + top + i * lead + lead * (C.box ? 0.66 : 0.8), font, C.ink, C.now ?? C.ink, C.width ?? 13, C.stroke);
    });
    X.restore();
  }
  // The channel's handle (channel.json "watermark"): small and light, bottom right (the user, 2026-12-16);
  // it travels with the video when it is shared outside YouTube. Not on the thumbnail frame.
  const wm = PLAN.tl.watermark;
  if (wm) {
    X.save();
    X.globalAlpha = 0.62;
    X.font = '34px "Pop"';
    X.textAlign = "right";
    X.textBaseline = "alphabetic";
    X.lineJoin = "round";
    X.lineWidth = 7;
    X.strokeStyle = "rgba(10,16,34,.55)";
    X.strokeText(wm, W - 40, H - 52);
    X.fillStyle = "#ffffff";
    X.fillText(wm, W - 40, H - 52);
    X.restore();
  }
  // Fade through dark at scene changes (hard cuts in a `cut` theme) and at the very end (not in a loop video:
  // its last frame runs straight back into its first).
  let fade = 0;
  if (!THEME.cut) for (const x of groups) if (x.from > 0) fade = Math.max(fade, 1 - Math.min(1, Math.abs(t - x.from) / 0.32));
  if (!PLAN.tl.loop) fade = Math.max(fade, k(t, PLAN.tl.duration - 0.5, PLAN.tl.duration));
  if (fade > 0.002) {
    X.globalAlpha = ease(fade);
    X.fillStyle = THEME.fade;
    X.fillRect(0, 0, W, H);
    X.globalAlpha = 1;
  }
};
window.__frame = (t) => {
  compose(t);
  return OUT.toDataURL("image/jpeg", 0.93).slice(23);
};
window.__draw = (t) => compose(t);
window.__out = OUT;

export {
  THREE, W, H, V2, V3, canvas, renderer, camera, ENV, X, ui, T, M,
  clamp01, ease, lerp, k, win, fract, hash, rng, tex, blotch, sky,
  splinePts, radiusAt, shell, band, caps, lathe, vessel, BACK, FRONT,
  lights, room, windowLight, box, sprites, setSprite, dots, setDot, glide,
  rrect, runs, drawRuns, wrap, track,
};

window.__ready = true;
