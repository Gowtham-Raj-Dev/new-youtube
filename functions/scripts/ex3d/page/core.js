/**
 * ex3d engine: 3D Shorts for every channel (Ulagam Ippo, the 3D Shorts channel, …), drawn with three.js.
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
OUT.width = W;
OUT.height = H;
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
  X.globalAlpha = a;
  X.translate(0, (1 - a) * 30);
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
    const c = { text: text(p), start: at, end: at + d };
    at += d;
    return c;
  });
}

// ───────────────────────── the frame ─────────────────────────
let PLAN = null;
const loadImage = (src) =>
  new Promise((r) => {
    const img = new Image();
    img.onload = () => r(img);
    img.onerror = () => r(null);
    img.src = src;
  });

window.__setup = async (tl) => {
  const mod = await import(tl.scenes ?? "/video.js");
  THEME = makeTheme(mod.theme ?? tl.theme ?? "warm");
  VIGNETTE = vignette(THEME.vignette);
  await Promise.all(
    Object.entries(THEME.fonts).map(async ([family, file]) => {
      const f = new FontFace(family, `url(/fonts/${file})`);
      document.fonts.add(await f.load());
    }),
  );
  HOST = tl.host ? await loadImage("/host.png") : null;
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
  for (const g of groups) renderer.compile(g.scene.scene, camera);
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

window.__frame = (t) => {
  const { groups, caps } = PLAN;
  const g = groups.find((x) => t >= x.from && t < x.to) ?? groups[groups.length - 1];
  ui.labels = [];
  ui.draw = [];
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
    const p = ease(clamp01((t - ch.start + 0.05) / 0.14));
    const font = '80px "Cap"';
    const karaoke = THEME.cap.now && ch.words;
    const lines = karaoke ? wrapWords(ch.words, font, 860) : wrap(ch.text, font, 860);
    const cy = 1250 + (lines.length * 98) / 2;
    let now = -1;
    if (karaoke) ch.words.forEach((w, i) => t >= w.s - 0.03 && (now = i));
    X.save();
    X.globalAlpha = p;
    X.translate(500, cy);
    X.scale(0.9 + 0.1 * p, 0.9 + 0.1 * p);
    X.shadowColor = "rgba(0,0,0,.55)";
    X.shadowBlur = 24;
    X.shadowOffsetY = 8;
    lines.forEach((s, i) => {
      const line = karaoke ? s.flatMap((j, n) => (n ? [[" ", false], [ch.words[j].w, j === now]] : [[ch.words[j].w, j === now]])) : [[s, false]];
      drawRuns(line, 0, -cy + 1250 + 78 + i * 98, font, THEME.cap.ink, THEME.cap.now ?? THEME.cap.ink, 13, THEME.cap.stroke);
    });
    X.restore();
  }
  // Fade through dark at scene changes and at the very end.
  let fade = 0;
  for (const x of groups) if (x.from > 0) fade = Math.max(fade, 1 - Math.min(1, Math.abs(t - x.from) / 0.32));
  fade = Math.max(fade, k(t, PLAN.tl.duration - 0.5, PLAN.tl.duration));
  if (fade > 0.002) {
    X.globalAlpha = ease(fade);
    X.fillStyle = THEME.fade;
    X.fillRect(0, 0, W, H);
    X.globalAlpha = 1;
  }
  return OUT.toDataURL("image/jpeg", 0.93).slice(23);
};

export {
  THREE, W, H, V2, V3, canvas, renderer, camera, ENV, X, ui, T, M,
  clamp01, ease, lerp, k, win, fract, hash, rng, tex, blotch, sky,
  splinePts, radiusAt, shell, band, caps, lathe, vessel, BACK, FRONT,
  lights, room, windowLight, box, sprites, setSprite, dots, setDot, glide,
  rrect, runs, drawRuns, wrap,
};

window.__ready = true;
