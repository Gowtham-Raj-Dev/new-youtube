/**
 * Ulagam Ippo 45 "Palm Leaf No Ink": how a palm-leaf book (ஓலைச்சுவடி) was written without ink.
 * Story: the hook (soot being wiped off a leaf, black letters appearing) → let's make one → the leaf is cut,
 * boiled, dried, polished → the iron stylus (எழுத்தாணி) → writing "அகர முதல…" → nothing readable! → x100
 * section: the stylus cut a groove → lamp soot + oil smeared all over → wiped off the top → soot stays in the
 * grooves (section again), black letters → the oil keeps insects away (hedged) → a dot (pulli) can punch a
 * hole, so old leaves have few pullis → holes + cord + two wooden boards = a bundle (சுவடி) → leaves last a
 * few hundred years, so they were copied again and again → Thirukkural and Sangam poems reached us that way →
 * U. Ve. Sa. hunted the bundles and printed them as books → loop back to the hook.
 *
 * REAL look (kit/real.js): one HDRI (hayloft, a warm wooden barn), a low wooden writing table (top y = TOP),
 * a clay floor. 1 unit = 1 m. A palm leaf is 42 cm x 4.5 cm (a plane bent a little, rounded corners and the
 * cord hole cut by alpha). The leaf material has a shader layer: uWrite (how much is incised), uSoot (how much
 * is smeared with soot) and uWipe (how much is wiped clean), all from the left; letters live in a mask texture.
 */
import { THREE, V3, ui, camera, W, H, clamp01, ease, lerp, k, win, fract, hash, glide, sprites, setSprite } from "/core.js";
import { loadReal, realSky, pbr, metal, METAL, rbox, worldUV, ground, blob, rope, coil } from "/kit/real.js";
import { cross, tick, arrow, sparkles, nameTag } from "/kit/icons.js";

const BARN = "hayloft";
const TOP = 0.42; // writing table top
const LL = 0.42, LW = 0.045; // palm leaf length, width

export async function preload() {
  await loadReal({
    hdri: [BARN],
    tex: ["raw_wooden_floor_01", "clay_floor_001", "clay_plaster", "hessian_230", "rust_coarse_01", "rock_01", "bamboo_wall"],
  });
}

// ───────────── helpers ─────────────
const at = (c, i, f) => c.s(i) + (c.e(i) - c.s(i)) * f;
const screen = (v) => {
  const p = v.clone().project(camera);
  return { x: ((p.x + 1) / 2) * W, y: ((1 - p.y) / 2) * H };
};
function mesh(g, m, shadow = true) {
  const o = new THREE.Mesh(g, m);
  o.castShadow = o.receiveShadow = shadow;
  return o;
}
function canvasTex(w, h, draw, { color = true, repeat = [1, 1] } = {}) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  draw(c.getContext("2d"), w, h);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(repeat[0], repeat[1]);
  t.colorSpace = color ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.anisotropy = 8;
  return t;
}
/** A small pill of text at the top of the frame (e.g. "x100 பெரிசா"). */
function topNote(X, text, y, a, bg = "rgba(20,14,8,0.78)") {
  if (a <= 0.003) return;
  X.save();
  X.globalAlpha = Math.min(1, a * 1.4);
  X.font = '58px "Lab"';
  const w = X.measureText(text).width + 70;
  X.fillStyle = bg;
  X.beginPath();
  X.roundRect(540 - w / 2, y - 50, w, 100, 50);
  X.fill();
  X.fillStyle = "#ffe08a";
  X.textAlign = "center";
  X.textBaseline = "middle";
  X.fillText(text, 540, y + 4);
  X.restore();
}

// ───────────── palm-leaf textures ─────────────
const TONES = {
  green: { base: "#7d9640", edge: "#56702a", fib: ["#9fb85a", "#5f7a2c"] },
  dry: { base: "#c8bb7c", edge: "#9b8e55", fib: ["#ddd09a", "#a89a60"] },
  ready: { base: "#dcc898", edge: "#a88d5a", fib: ["#efe0b6", "#b89e6a"] },
  old: { base: "#a8844f", edge: "#6e5230", fib: ["#c09c62", "#7c5c34"] },
};
const TEXC = new Map();
/** The leaf colour picture: fibres along its length, darker edges, rounded corners, the cord hole (alpha). */
function leafTex(tone = "ready", w = 4096, old = false) {
  const key = `${tone}${w}${old}`;
  if (TEXC.has(key)) return TEXC.get(key);
  const h = Math.round((w * LW) / LL);
  const T0 = TONES[tone];
  const t = canvasTex(w, h, (g) => {
    const s = w / 4096;
    g.save();
    g.beginPath();
    g.roundRect(2, 2, w - 4, h - 4, 46 * s);
    g.clip();
    g.fillStyle = T0.base;
    g.fillRect(0, 0, w, h);
    // slow tone changes along the leaf
    for (let i = 0; i < 26; i++) {
      g.globalAlpha = 0.12 + hash(i, 4) * 0.14;
      g.fillStyle = T0.fib[i % 2];
      g.beginPath();
      g.ellipse(hash(i, 1) * w, hash(i, 2) * h, (180 + hash(i, 3) * 500) * s, (30 + hash(i, 5) * 90) * s, 0, 0, 7);
      g.fill();
    }
    // fibres
    for (let i = 0; i < 1400; i++) {
      const y = hash(i, 11) * h, x = hash(i, 12) * w, len = (200 + hash(i, 13) * 1800) * s;
      g.globalAlpha = 0.07 + hash(i, 14) * 0.22;
      g.strokeStyle = T0.fib[i % 2];
      g.lineWidth = (0.8 + hash(i, 15) * 2.4) * s;
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x + len, y + (hash(i, 16) - 0.5) * 4 * s);
      g.stroke();
    }
    // two veins along the leaf (the palmyra leaflet's ribs)
    for (const yv of [0.08, 0.93]) {
      g.globalAlpha = 0.35;
      g.strokeStyle = T0.edge;
      g.lineWidth = 3 * s;
      g.beginPath();
      g.moveTo(0, yv * h);
      g.lineTo(w, yv * h + 2);
      g.stroke();
    }
    // speckles
    for (let i = 0; i < (old ? 900 : 160); i++) {
      g.globalAlpha = old ? 0.25 + hash(i, 21) * 0.4 : 0.12 + hash(i, 21) * 0.2;
      g.fillStyle = old ? (i % 3 ? "#4a3218" : "#2e1e0e") : "#8a6a3a";
      g.beginPath();
      g.ellipse(hash(i, 22) * w, hash(i, 23) * h, (2 + hash(i, 24) * (old ? 14 : 5)) * s, (1.5 + hash(i, 25) * (old ? 8 : 3)) * s, 0, 0, 7);
      g.fill();
    }
    g.globalAlpha = 1;
    // darker edges
    const eg = g.createLinearGradient(0, 0, 0, h);
    eg.addColorStop(0, "rgba(80,55,20,0.35)");
    eg.addColorStop(0.12, "rgba(80,55,20,0)");
    eg.addColorStop(0.88, "rgba(80,55,20,0)");
    eg.addColorStop(1, "rgba(80,55,20,0.35)");
    g.fillStyle = eg;
    g.fillRect(0, 0, w, h);
    g.strokeStyle = T0.edge;
    g.globalAlpha = 0.7;
    g.lineWidth = 6 * s;
    g.beginPath();
    g.roundRect(2, 2, w - 4, h - 4, 46 * s);
    g.stroke();
    g.globalAlpha = 1;
    g.restore();
    // the cord hole in the middle, with a brown worn ring
    const hx = w * 0.5, hy = h * 0.5, hr = (0.0032 / LW) * h;
    g.fillStyle = "rgba(90,60,25,0.8)";
    g.beginPath();
    g.arc(hx, hy, hr * 1.45, 0, 7);
    g.fill();
    g.globalCompositeOperation = "destination-out";
    g.beginPath();
    g.arc(hx, hy, hr, 0, 7);
    g.fill();
    if (old) {
      // eaten edges, a broken corner
      for (let i = 0; i < 40; i++) {
        const top = hash(i, 31) < 0.5;
        g.beginPath();
        g.ellipse(hash(i, 32) * w, top ? 0 : h, (10 + hash(i, 33) * 60) * s, (6 + hash(i, 34) * 34) * s, 0, 0, 7);
        g.fill();
      }
      g.beginPath();
      g.moveTo(w, 0);
      g.lineTo(w - 260 * s, 0);
      g.lineTo(w - 150 * s, h * 0.45);
      g.lineTo(w - 210 * s, h);
      g.lineTo(w, h);
      g.fill();
    }
    g.globalCompositeOperation = "source-over";
  });
  t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
  TEXC.set(key, t);
  return t;
}

// The text on the leaf: Thirukkural 1, two lines, with a blank square round the cord hole.
const TEXT = [
  ["அகர முதல", "எழுத்தெல்லாம்"],
  ["ஆதி பகவன்", "முதற்றே உலகு"],
];
const LINE_V = [0.3, 0.72]; // canvas y (0 = top = far edge)
const SEG = [[0.04, 0.44], [0.56, 0.96]];
let MASK = null;
/** R = the incised letters (white), G = soot streak noise. */
function maskTex() {
  if (MASK) return MASK;
  const w = 4096, h = Math.round((w * LW) / LL);
  const make = (draw) => {
    const c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    const g = c.getContext("2d");
    g.fillStyle = "#000";
    g.fillRect(0, 0, w, h);
    draw(g);
    return g.getImageData(0, 0, w, h).data;
  };
  const letters = make((g) => {
    g.textBaseline = "middle";
    g.textAlign = "center";
    TEXT.forEach((row, r) =>
      row.forEach((txt, sgi) => {
        const [a, b] = SEG[sgi];
        let size = 150;
        g.font = `${size}px "Lab"`;
        const max = (b - a) * w * 0.94;
        const tw = g.measureText(txt).width;
        g.save();
        g.translate(((a + b) / 2) * w, LINE_V[r] * h + 6);
        if (tw > max) g.scale(max / tw, 1);
        g.fillStyle = "#fff";
        g.fillText(txt, 0, 0);
        // thin the strokes: a stylus groove is narrow
        g.strokeStyle = "#000";
        g.lineWidth = 9;
        g.lineJoin = "round";
        g.strokeText(txt, 0, 0);
        g.restore();
      }),
    );
  });
  const streak = make((g) => {
    for (let i = 0; i < 700; i++) {
      g.globalAlpha = 0.2 + hash(i, 41) * 0.6;
      g.strokeStyle = "#fff";
      g.lineWidth = 4 + hash(i, 42) * 30;
      const x = hash(i, 43) * w, y = hash(i, 44) * h;
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x + 100 + hash(i, 45) * 500, y + (hash(i, 46) - 0.5) * 60);
      g.stroke();
    }
  });
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const g = c.getContext("2d");
  const img = g.createImageData(w, h);
  for (let i = 0; i < img.data.length; i += 4) {
    img.data[i] = letters[i];
    img.data[i + 1] = streak[i];
    img.data[i + 2] = 0;
    img.data[i + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  MASK = new THREE.CanvasTexture(c);
  MASK.colorSpace = THREE.NoColorSpace;
  MASK.anisotropy = 8;
  return MASK;
}

/**
 * The leaf material with the incise / soot / wipe layer. Returns the material; its uniforms are
 * mat.userData.u = { uWrite, uSoot, uWipe } (0-1, from the left; uWrite runs line 1 (0-0.5) then line 2).
 */
function leafMat(tone = "ready", { write = 0, soot = 0, wipe = 0, w = 4096, old = false } = {}) {
  const mat = new THREE.MeshStandardMaterial({ map: leafTex(tone, w, old), roughness: 0.72, metalness: 0, alphaTest: 0.5, side: THREE.DoubleSide });
  const u = { uMask: { value: maskTex() }, uWrite: { value: write }, uSoot: { value: soot }, uWipe: { value: wipe } };
  mat.userData.u = u;
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, u);
    sh.fragmentShader = sh.fragmentShader
      .replace("#include <common>", "#include <common>\nuniform sampler2D uMask;\nuniform float uWrite, uSoot, uWipe;")
      .replace(
        "#include <map_fragment>",
        `#include <map_fragment>
  vec2 lq = vMapUv;
  float lrr = lq.y > 0.5 ? lq.x * 0.5 : 0.5 + lq.x * 0.5;
  float lon = step(lrr, uWrite);
  vec4 lmk = texture2D(uMask, lq);
  float lg = lmk.r * lon;
  float lga = texture2D(uMask, lq + vec2(-0.0007, 0.009)).r * lon;
  float lgb = texture2D(uMask, lq + vec2(0.0007, -0.009)).r * lon;
  diffuseColor.rgb *= 1.0 - 0.1 * lg;
  diffuseColor.rgb *= 1.0 + 0.22 * (lgb - lga);
  float lsm = 1.0 - smoothstep(uSoot - 0.012, uSoot, lq.x);
  float lwp = 1.0 - smoothstep(uWipe - 0.025, uWipe, lq.x);
  vec3 lsoot = vec3(0.02, 0.018, 0.016);
  float lcover = lsm * (1.0 - lwp) * (0.86 + 0.14 * lmk.g);
  diffuseColor.rgb *= mix(1.0, 0.84, lsm * lwp);
  diffuseColor.rgb = mix(diffuseColor.rgb, lsoot, lsm * lwp * 0.16 * lmk.g);
  diffuseColor.rgb = mix(diffuseColor.rgb, lsoot, max(lcover, lg * lsm * 0.97));`,
      )
      .replace("#include <roughnessmap_fragment>", "#include <roughnessmap_fragment>\n  roughnessFactor *= mix(1.0, 0.55, clamp(lsm, 0.0, 1.0));");
  };
  mat.customProgramCacheKey = () => "leaf45";
  return mat;
}
/** Leaf uv (0-1, v = 1 far edge) → local position on the flat leaf (x along, z across). */
const leafLocal = (u, v, y = 0.003) => new V3((u - 0.5) * LL, y, -(v - 0.5) * LW);

const GEO = new Map();
/** A leaf plane, bent a little (cupped across, wavy along, ends lifted). flat = for stacks. */
function leafGeo(seed = 1, flat = false) {
  const key = `${seed}${flat}`;
  if (GEO.has(key)) return GEO.get(key);
  const g = new THREE.PlaneGeometry(LL, LW, flat ? 1 : 140, flat ? 1 : 6);
  g.rotateX(-Math.PI / 2);
  if (!flat) {
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), z = p.getZ(i);
      const y = 0.0011 * (1 - (2 * z / LW) ** 2) + 0.0012 * (1 + Math.sin(x * 13 + seed)) + 0.004 * (2 * x / LL) ** 4;
      p.setY(i, y);
    }
    g.computeVertexNormals();
  }
  GEO.set(key, g);
  return g;
}
/** Height of the bent leaf surface at local x, z (matches leafGeo). */
const leafY = (x, z, seed = 1) => 0.0011 * (1 - (2 * z / LW) ** 2) + 0.0012 * (1 + Math.sin(x * 13 + seed)) + 0.004 * (2 * x / LL) ** 4;

// ───────────── materials ─────────────
let MAT = null;
function mats() {
  if (MAT) return MAT;
  const std = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.6, metalness: 0, ...o });
  MAT = {
    table: pbr("raw_wooden_floor_01", { tile: 0.9, color: 0xc9a57e }),
    legs: pbr("raw_wooden_floor_01", { tile: 0.6, color: 0x9c7650 }),
    board: pbr("raw_wooden_floor_01", { tile: 0.35, color: 0x7a4a2a }),
    shelf: pbr("raw_wooden_floor_01", { tile: 0.8, color: 0x8a6440 }),
    clay: pbr("clay_plaster", { tile: 0.25, color: 0xc87a52 }),
    clayDark: pbr("clay_plaster", { tile: 0.25, color: 0x8a4a2e }),
    cloth: pbr("hessian_230", { tile: 0.06, color: 0xe4dccb }),
    sootCloth: pbr("hessian_230", { tile: 0.06, color: 0x3a3430 }),
    redCloth: pbr("hessian_230", { tile: 0.08, color: 0x8e2c1e }),
    mat: pbr("bamboo_wall", { tile: 0.3, color: 0xd8c4a0 }),
    stone: pbr("rock_01", { tile: 0.15, color: 0x8d8a84, roughness: 0.6 }),
    iron: metal(0x4a4642, { roughness: 0.48, scratches: "rust_coarse_01", tile: 0.04 }),
    brass: metal(METAL.brass, { roughness: 0.3 }),
    soot: std(0x0d0c0b, { roughness: 0.55 }),
    sootPaste: std(0x080706, { roughness: 0.62 }),
    oil: new THREE.MeshPhysicalMaterial({ color: 0x6a4a10, roughness: 0.05, clearcoat: 1, transparent: true, opacity: 0.85 }),
    water: new THREE.MeshPhysicalMaterial({ color: 0x5a6e60, roughness: 0.05, clearcoat: 1, transparent: true, opacity: 0.9 }),
    flame: new THREE.MeshBasicMaterial({ color: 0xffa640, transparent: true, opacity: 0.92, depthWrite: false }),
    core: new THREE.MeshBasicMaterial({ color: 0xfff1c4, transparent: true, opacity: 0.95, depthWrite: false }),
    wick: std(0xe8e0d0, { roughness: 0.9 }),
    bug: std(0x2a1a10, { roughness: 0.25 }),
    paper: std(0xece2c8, { roughness: 0.85 }),
    hole: new THREE.MeshBasicMaterial({ color: 0x1a120a, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 }),
  };
  // stacked leaf edges (bundles): thin cream/brown layers
  const edges = canvasTex(256, 256, (g, w, h) => {
    for (let y = 0; y < h; y += 4) {
      const v = hash(y, 3);
      g.fillStyle = `rgb(${190 + v * 40},${160 + v * 35},${100 + v * 30})`;
      g.fillRect(0, y, w, 3);
      g.fillStyle = `rgb(${110 + v * 20},${80 + v * 15},${45})`;
      g.fillRect(0, y + 3, w, 1);
    }
  });
  MAT.edges = new THREE.MeshStandardMaterial({ map: edges, roughness: 0.8 });
  MAT.edges.map.repeat.set(1 / 0.05, 1 / 0.012);
  MAT.edgesOld = new THREE.MeshStandardMaterial({ map: edges, roughness: 0.85, color: 0x9a7a52 });
  // section (x100): fibre cells on the cut face, the leaf skin on top
  MAT.cut = new THREE.MeshStandardMaterial({
    roughness: 0.8,
    map: canvasTex(512, 512, (g, w, h) => {
      g.fillStyle = "#e3cf9e";
      g.fillRect(0, 0, w, h);
      for (let i = 0; i < 1400; i++) {
        g.fillStyle = ["#d4bd86", "#efe0b8", "#c9ae74"][i % 3];
        g.beginPath();
        g.ellipse(hash(i, 1) * w, hash(i, 2) * h, 6 + hash(i, 3) * 10, 5 + hash(i, 4) * 7, 0, 0, 7);
        g.fill();
      }
      for (let i = 0; i < 70; i++) {
        g.fillStyle = "#8e7040";
        g.beginPath();
        g.ellipse(hash(i, 5) * w, hash(i, 6) * h, 9 + hash(i, 7) * 6, 7 + hash(i, 8) * 5, 0, 0, 7);
        g.fill();
        g.fillStyle = "#5e4422";
        g.beginPath();
        g.arc(hash(i, 5) * w, hash(i, 6) * h, 4, 0, 7);
        g.fill();
      }
    }, { repeat: [1 / 0.06, 1 / 0.06] }),
  });
  MAT.skin = new THREE.MeshStandardMaterial({
    roughness: 0.5,
    map: canvasTex(512, 512, (g, w, h) => {
      g.fillStyle = "#dcc898";
      g.fillRect(0, 0, w, h);
      for (let i = 0; i < 600; i++) {
        g.globalAlpha = 0.1 + hash(i, 9) * 0.25;
        g.strokeStyle = i % 2 ? "#efe0b6" : "#b89e6a";
        g.lineWidth = 1 + hash(i, 8) * 3;
        const y = hash(i, 7) * h;
        g.beginPath();
        g.moveTo(0, y);
        g.lineTo(w, y + 2);
        g.stroke();
      }
    }, { repeat: [1 / 0.08, 1 / 0.08] }),
  });
  return MAT;
}

// ───────────── props ─────────────
/** The barn: sky light from the hayloft HDRI, a clay floor that melts into it. */
function room(scene, { target = [0, TOP, 0], box = 0.7, bg = 0.05, exposure = 1 } = {}) {
  realSky(scene, { hdri: BARN, sunFrom: [-1, 0.35], target, box, background: bg, exposure, capShade: 0.4 });
  ground(scene, "clay_floor_001", { tile: 1.4, fade: [4, 12] });
}
/** A low wooden writing table, top at TOP, centred at (x, z). */
function table(scene, x = 0, z = 0, w = 1.3, d = 0.72) {
  const M = mats();
  rbox(w, 0.04, d, M.table, x, TOP - 0.02, z, scene, { bevel: 0.008 });
  for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) rbox(0.06, TOP - 0.04, 0.06, M.legs, x + sx * (w / 2 - 0.07), (TOP - 0.04) / 2, z + sz * (d / 2 - 0.07), scene, { bevel: 0.01 });
  blob(scene, x, z, w * 1.2, d * 1.3, 0.45);
}
/** A palm leaf on the table (a group: the bent plane, rotated by `rot` round y). */
function leaf(scene, mat, x, z, rot = 0, seed = 1, y = TOP) {
  const g = new THREE.Group();
  const m = mesh(leafGeo(seed), mat);
  g.add(m);
  g.position.set(x, y + 0.0006, z);
  g.rotation.y = rot;
  scene.add(g);
  g.updateMatrixWorld(true);
  return g;
}
/** World point on a leaf group at (u, v). */
function leafPoint(g, u, v, lift = 0.0015, seed = 1) {
  const p = leafLocal(u, v, 0);
  p.y = leafY(p.x, p.z, seed) + lift;
  return g.localToWorld(p);
}

/** The iron stylus (எழுத்தாணி): 19 cm, tip at the origin, along +y. */
function stylus() {
  const M = mats();
  const prof = [[0, 0], [0.0005, 0.003], [0.0018, 0.016], [0.0026, 0.04], [0.0027, 0.14], [0.0042, 0.146], [0.0046, 0.156], [0.003, 0.162], [0.0036, 0.174], [0.0022, 0.186], [0.0008, 0.19], [0, 0.191]];
  const geo = worldUV(new THREE.LatheGeometry(prof.map(([r, y]) => new THREE.Vector2(r, y)), 28));
  const g = new THREE.Group();
  g.add(mesh(geo, M.iron));
  // brass rings near the knob
  for (const y of [0.141, 0.168]) {
    const r = mesh(new THREE.TorusGeometry(0.0034, 0.0009, 8, 28), M.brass);
    r.rotation.x = Math.PI / 2;
    r.position.y = y;
    g.add(r);
  }
  return g;
}
const UPY = new V3(0, 1, 0);
/** Point the stylus: tip at `tip`, handle towards `dir`. */
function aimStylus(s, tip, dir) {
  s.position.copy(tip);
  s.quaternion.setFromUnitVectors(UPY, dir.clone().normalize());
}

/** A crumpled cloth pad (r = half size). */
function clothGeo(r, seed = 1) {
  const g = new THREE.SphereGeometry(r, 36, 20);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const n = 1 + 0.16 * Math.sin(x * 140 + seed) * Math.sin(z * 120 + seed * 2) + 0.1 * Math.sin(y * 200 + x * 90);
    p.setXYZ(i, x * n * 1.15, y * n * 0.42, z * n);
  }
  g.computeVertexNormals();
  return worldUV(g);
}

/** A clay oil lamp (agal) with a flame, a clay plate on two bricks above it collecting soot. */
function lamp(scene, x, z) {
  const M = mats();
  const g = new THREE.Group();
  const bowl = worldUV(new THREE.LatheGeometry([[0, 0], [0.022, 0.001], [0.034, 0.008], [0.04, 0.02], [0.037, 0.021], [0.03, 0.011], [0, 0.009]].map(([r, y]) => new THREE.Vector2(r, y)), 40));
  g.add(mesh(bowl, M.clay));
  const oil = mesh(new THREE.CircleGeometry(0.031, 32), M.oil, false);
  oil.rotation.x = -Math.PI / 2;
  oil.position.y = 0.016;
  g.add(oil);
  const wick = mesh(new THREE.CylinderGeometry(0.0018, 0.0022, 0.02, 8), M.wick);
  wick.rotation.z = 0.7;
  wick.position.set(0.026, 0.021, 0);
  g.add(wick);
  const flameGeo = new THREE.LatheGeometry([[0, 0], [0.004, 0.003], [0.0052, 0.009], [0.0035, 0.017], [0.0012, 0.024], [0, 0.027]].map(([r, y]) => new THREE.Vector2(r, y)), 20);
  const flame = new THREE.Mesh(flameGeo, M.flame);
  const core = new THREE.Mesh(flameGeo, M.core);
  core.scale.setScalar(0.5);
  flame.position.set(0.032, 0.026, 0);
  core.position.set(0.032, 0.026, 0);
  g.add(flame, core);
  // bricks + a plate with a black underside
  for (const sx of [-1, 1]) g.add(rbox(0.035, 0.075, 0.07, M.clayDark, 0.032 + sx * 0.055, 0.0375, 0, null, { bevel: 0.004 }));
  const plate = worldUV(new THREE.LatheGeometry([[0, 0.008], [0.04, 0.004], [0.065, 0], [0.068, 0.004], [0.042, 0.01], [0, 0.013]].map(([r, y]) => new THREE.Vector2(r, y)), 40));
  const pm = mesh(plate, M.clay);
  pm.position.set(0.032, 0.075, 0);
  g.add(pm);
  const under = mesh(new THREE.CircleGeometry(0.05, 32), M.soot, false);
  under.rotation.x = Math.PI / 2;
  under.position.set(0.032, 0.0748, 0);
  g.add(under);
  g.position.set(x, TOP, z);
  scene.add(g);
  const smoke = sprites(scene, 5, { color: 0x2a2622 });
  const fw = new V3();
  return {
    group: g,
    plateUnder: () => g.localToWorld(new V3(0.032, 0.072, 0.03)),
    update(t) {
      const f = 1 + 0.08 * Math.sin(t * 23) + 0.05 * Math.sin(t * 37 + 1);
      flame.scale.set(1 / f, f, 1 / f);
      core.scale.set(0.5 / f, 0.5 * f, 0.5 / f);
      flame.getWorldPosition(fw);
      smoke.forEach((s, i) => {
        const u = fract(t * 0.6 + hash(i, 7));
        setSprite(s, fw.x + (hash(i, 8) - 0.5) * 0.01, fw.y + 0.025 + u * 0.02, fw.z, 0.012 + u * 0.02, 0.25 * Math.sin(u * Math.PI));
      });
    },
  };
}
/** A small clay bowl of soot paste (lamp black in oil). */
function sootBowl(scene, x, z) {
  const M = mats();
  const g = new THREE.Group();
  g.add(mesh(worldUV(new THREE.LatheGeometry([[0, 0], [0.026, 0.001], [0.038, 0.014], [0.042, 0.03], [0.038, 0.031], [0.033, 0.016], [0, 0.006]].map(([r, y]) => new THREE.Vector2(r, y)), 40)), M.clay));
  const paste = mesh(new THREE.CircleGeometry(0.035, 32), M.sootPaste, false);
  paste.rotation.x = -Math.PI / 2;
  paste.position.y = 0.022;
  g.add(paste);
  g.position.set(x, TOP, z);
  scene.add(g);
  return g;
}

/** A bundle (சுவடி): leaf stack between two wooden boards, a cord round it. len along x. */
function bundle(scene, x, y, z, { rot = 0, len = LL, wid = LW, h = 0.022, old = false, wrapped = false } = {}) {
  const M = mats();
  const g = new THREE.Group();
  const bt = 0.009;
  g.add(rbox(len + 0.012, bt, wid + 0.008, M.board, 0, bt / 2, 0, null, { bevel: 0.003 }));
  g.add(rbox(len, h, wid, old ? M.edgesOld : M.edges, 0, bt + h / 2, 0, null, { bevel: 0.002 }));
  g.add(rbox(len + 0.012, bt, wid + 0.008, M.board, 0, bt * 1.5 + h, 0, null, { bevel: 0.003 }));
  const H2 = bt * 2 + h;
  // cord: a flat band round the bundle
  const band = mesh(new THREE.TorusGeometry(1, 0.06, 6, 24), wrapped ? M.redCloth : M.legs);
  band.scale.set(0.004, (H2 / 2) * 1.08, (wid / 2) * 1.12);
  band.rotation.y = Math.PI / 2;
  band.position.set(-len * 0.2, H2 / 2, 0);
  band.scale.set((wid / 2) * 1.12, (H2 / 2) * 1.1, 0.07);
  g.add(band);
  if (wrapped) {
    const cl = rbox(len * 0.55, H2 + 0.006, wid + 0.016, M.redCloth, len * 0.18, H2 / 2, 0, null, { bevel: 0.004 });
    g.add(cl);
  }
  g.position.set(x, y, z);
  g.rotation.y = rot;
  scene.add(g);
  return g;
}

// ───────────── hook + outro: the leaf, soot being wiped off, black letters appearing ─────────────
function hero(c, tl, mode) {
  const M = mats();
  const scene = new THREE.Scene();
  room(scene, { target: [0, TOP, 0.02], box: 0.4 });
  table(scene);
  const mat = leafMat("ready", { write: 1, soot: 1, wipe: 0.3 });
  const lf = leaf(scene, mat, 0.0, 0.04, 0.2);
  const st = stylus();
  aimStylus(st, new V3(0.1, TOP + 0.003, 0.15), new V3(1, 0.03, -0.35));
  scene.add(st);
  sootBowl(scene, -0.2, -0.08);
  const L = lamp(scene, -0.34, -0.2);
  const pad = mesh(clothGeo(0.017, 3), M.cloth);
  scene.add(pad);
  const t0 = mode === "end" ? c.s(0) - 0.15 : 0;
  const t1 = c.e(0) + 0.4;
  const keys = [
    { t: t0, p: [-0.12, TOP + 0.38, 0.45], l: [-0.095, TOP + 0.004, 0.062] },
    { t: t1, p: [-0.085, TOP + 0.36, 0.43], l: [-0.075, TOP + 0.004, 0.06] },
  ];
  return {
    scene,
    update(t) {
      glide(keys, t, 34);
      L.update(t);
      const wpe = lerp(0.3, 0.62, k(t, t0 + 0.1, t1));
      mat.userData.u.uWipe.value = wpe;
      const p = leafPoint(lf, wpe + 0.035, 0.5, 0.009);
      pad.position.copy(p);
      pad.rotation.set(0.1, 0.32 + Math.sin(t * 3) * 0.1, 0.05);
      const a = win(t, at(c, 0, 0.55), c.e(0) + 0.6, 0.3, 0.3);
      ui.label("blk", "கருப்பு எழுத்து!", leafPoint(lf, 0.25, 0.7, 0.003), a, "good");
    },
  };
}

// ───────────── make: lines 2-3 (the table → cut, boil, dry, polish) ─────────────
function make(c) {
  const M = mats();
  const scene = new THREE.Scene();
  room(scene, { target: [0, TOP, -0.2], box: 0.8 });
  table(scene, 0, -0.2, 1.2, 1.5);
  // back row: lamp, soot bowl, cloth, stylus, a bundle of ready leaves
  const BZ = -0.68;
  bundle(scene, 0.0, TOP, BZ - 0.22, { rot: 0.03, h: 0.014 });
  const st = stylus();
  aimStylus(st, new V3(-0.1, TOP + 0.003, BZ + 0.13), new V3(1, 0.03, -0.15));
  scene.add(st);
  const L = lamp(scene, -0.1, BZ - 0.07);
  sootBowl(scene, 0.06, BZ + 0.03);
  const cl = mesh(clothGeo(0.025, 5), M.cloth);
  cl.position.set(0.1, TOP + 0.009, BZ - 0.11);
  scene.add(cl);
  // front: a 2 x 2 grid read like a page: 1 cut (green), 2 boil (pot), 3 dry (mat), 4 polish (stone)
  const S = [[-0.13, -0.2], [0.13, -0.2], [-0.13, 0.25], [0.13, 0.25]];
  const green = leafMat("green", { w: 1024 });
  const dry = leafMat("dry", { w: 1024 });
  const ready = leafMat("ready", { w: 2048 });
  // 1. green leaflets, cut into strips, a knife
  for (let i = 0; i < 3; i++) leaf(scene, green, S[0][0] - 0.05 + i * 0.05, S[0][1], Math.PI / 2 + (i - 1) * 0.04, i + 2);
  const knife = new THREE.Group();
  knife.add(mesh(new THREE.BoxGeometry(0.11, 0.0015, 0.022), M.iron));
  knife.add(rbox(0.08, 0.016, 0.018, M.legs, -0.095, 0.004, 0, null, { bevel: 0.005 }));
  knife.position.set(S[0][0] + 0.02, TOP + 0.009, S[0][1] + 0.05);
  knife.rotation.y = 0.9;
  scene.add(knife);
  // 2. a clay pot of water with leaves in it, steam
  const potG = worldUV(new THREE.LatheGeometry([[0, 0], [0.05, 0.004], [0.085, 0.04], [0.09, 0.08], [0.075, 0.12], [0.07, 0.13], [0.078, 0.14], [0.072, 0.142], [0.064, 0.13], [0, 0.12]].map(([r, y]) => new THREE.Vector2(r, y)), 48));
  const pot = mesh(potG, M.clay);
  pot.position.set(S[1][0], TOP, S[1][1]);
  scene.add(pot);
  blob(scene, S[1][0], S[1][1], 0.24, 0.24, 0.5, TOP);
  const wat = mesh(new THREE.CircleGeometry(0.066, 36), M.water, false);
  wat.rotation.x = -Math.PI / 2;
  wat.position.set(S[1][0], TOP + 0.125, S[1][1]);
  scene.add(wat);
  for (let i = 0; i < 3; i++) {
    const s = mesh(new THREE.PlaneGeometry(0.012, 0.16), dry, false);
    s.position.set(S[1][0] - 0.02 + i * 0.02, TOP + 0.17, S[1][1] - 0.01 + i * 0.008);
    s.rotation.set(0.05, i * 0.6, 0.18 - i * 0.16);
    scene.add(s);
  }
  const steam = sprites(scene, 8, { color: 0xffffff });
  // 3. a bamboo mat with pale leaves drying
  rbox(0.21, 0.004, 0.46, M.mat, S[2][0], TOP + 0.002, S[2][1], scene, { bevel: 0.001 });
  for (let i = 0; i < 3; i++) leaf(scene, dry, S[2][0] - 0.06 + i * 0.06, S[2][1], Math.PI / 2 + (i - 1) * 0.03, i + 5, TOP + 0.004);
  // 4. a polished leaf and a smooth stone rubbing it
  const pl = leaf(scene, ready, S[3][0], S[3][1], Math.PI / 2, 9);
  const stone = mesh(clothGeo(0.022, 7), M.stone);
  scene.add(stone);
  const marks = ["நறுக்கி", "வேக வெச்சு", "காய வெச்சு", "தேய்ச்சு"];
  const tl1 = [0.02, 0.24, 0.48, 0.72].map((f) => at(c, 1, f));
  const keys = [
    { t: c.s(0) - 0.4, p: [0.03, TOP + 0.52, BZ + 0.42], l: [0.0, TOP, BZ - 0.05] },
    { t: c.e(0) + 0.2, p: [-0.01, TOP + 0.48, BZ + 0.38], l: [0.0, TOP, BZ - 0.05] },
  ];
  const keysB = [
    { t: c.s(1) - 0.3, p: [0.0, TOP + 1.55, 0.84], l: [0.0, TOP, 0.03] },
    { t: tl1[1], p: [0.0, TOP + 1.45, 0.78], l: [0.0, TOP, 0.03] },
    { t: c.e(1) + 0.4, p: [0.0, TOP + 1.35, 0.72], l: [0.0, TOP, 0.03] },
  ];
  return {
    scene,
    update(t) {
      if (t < (c.e(0) + c.s(1)) / 2) glide(keys, t, 36);
      else glide(keysB, t, 36);
      L.update(t);
      steam.forEach((s, i) => {
        const u = fract(t * 0.35 + hash(i, 3));
        setSprite(s, S[1][0] + (hash(i, 4) - 0.5) * 0.08 + u * 0.02, TOP + 0.15 + u * 0.18, S[1][1] + (hash(i, 5) - 0.5) * 0.05, 0.05 + u * 0.08, 0.45 * Math.sin(u * Math.PI));
      });
      // the stone rubs along the leaf
      const sw = Math.sin(t * 4) * 0.12;
      const sp = leafPoint(pl, 0.5 + sw, 0.5, 0.008, 9);
      stone.position.copy(sp);
      marks.forEach((m, i) => {
        const pos = i === 1 ? new V3(S[1][0], TOP + 0.15, S[1][1]) : new V3(S[i][0], TOP + 0.02, S[i][1]);
        ui.label("m" + i, `${i + 1}. ${m}`, pos, win(t, tl1[i], c.e(1) + 0.5, 0.3, 0.3), i === 3 ? "good" : "");
      });
    },
  };
}

// ───────────── write: lines 4-6 (the stylus, writing, nothing readable) ─────────────
function write(c) {
  const scene = new THREE.Scene();
  room(scene, { target: [0, TOP, 0.03], box: 0.4 });
  table(scene);
  const mat = leafMat("ready", { write: 0 });
  const lf = leaf(scene, mat, 0, 0.03, 0);
  const st = stylus();
  scene.add(st);
  const L = lamp(scene, -0.4, -0.22);
  sootBowl(scene, -0.22, -0.16);
  const tW0 = at(c, 1, 0.08), tW1 = c.e(1) - 0.1, tW2 = at(c, 2, 0.45);
  const keys = [
    { t: c.s(0) - 0.4, p: [0.1, TOP + 0.1, 0.48], l: [0.07, TOP + 0.075, 0.06] },
    { t: c.e(0), p: [0.04, TOP + 0.095, 0.45], l: [0.07, TOP + 0.075, 0.06] },
    { t: tW0, p: [-0.12, TOP + 0.19, 0.27], l: [-0.1, TOP, 0.03] },
    { t: tW1, p: [0.1, TOP + 0.19, 0.27], l: [0.1, TOP, 0.03] },
    { t: tW2, p: [0.0, TOP + 0.46, 0.5], l: [0.0, TOP, 0.03] },
    { t: c.e(2) + 0.4, p: [-0.02, TOP + 0.43, 0.47], l: [0.0, TOP, 0.03] },
  ];
  const dirUp = new V3(0.25, 1, 0.55);
  return {
    scene,
    update(t) {
      glide(keys, t, 36);
      L.update(t);
      // writing progress: line 1 during line 5, line 2 quickly at the start of line 6
      const w = t < tW1 + 0.05 ? 0.5 * clamp01((t - tW0) / (tW1 - tW0)) : 0.5 + 0.5 * clamp01((t - c.s(2)) / (tW2 - 0.6 - c.s(2)));
      mat.userData.u.uWrite.value = w;
      const show = k(t, c.s(0) - 0.2, at(c, 0, 0.35));
      const writing = t > tW0 - 0.3 && t < tW2 - 0.4;
      // where the tip is: on the line being written
      const row = w < 0.5 ? 0 : 1;
      const uu = row === 0 ? w * 2 : (w - 0.5) * 2;
      const um = lerp(0.04, 0.96, clamp01((uu - 0.04) / 0.92));
      const jit = writing ? Math.abs(Math.sin(t * 26)) * 0.0025 + (hash(Math.floor(t * 12), 3) - 0.5) * 0.004 : 0;
      if (t < tW0 - 0.3) {
        // presenting the stylus: lifted, turning slowly
        const tip = new V3(0.075, TOP + 0.025 + 0.02 * (1 - show), 0.07);
        aimStylus(st, tip, new V3(0.3 + Math.sin(t * 0.6) * 0.06, 0.92, -0.12));
        const s = screen(tip);
        ui.label("st", "எழுத்தாணி", tip.clone().add(new V3(0.05, 0.06, -0.03)), win(t, at(c, 0, 0.05), c.e(0) + 0.3, 0.3, 0.3), "cool");
        ui.draw.push((X) => {
          const a = win(t, at(c, 0, 0.4), c.e(0) + 0.3, 0.3, 0.3);
          if (a < 0.01) return;
          X.save();
          X.globalAlpha = a;
          X.strokeStyle = "#ffd23f";
          X.lineWidth = 9;
          X.beginPath();
          X.arc(s.x, s.y, 60, 0, 7);
          X.stroke();
          X.restore();
          arrow(X, s.x - 210, s.y + 120, -0.5, 140, a, "#ffd23f", 26);
        });
        ui.label("tip", "இரும்பு முனை", tip, win(t, at(c, 0, 0.45), c.e(0) + 0.3, 0.3, 0.3), "hot");
      } else {
        const lift = writing ? jit : 0.03 * k(t, tW2 - 0.4, tW2);
        const tip = leafPoint(lf, um, LINE_V[row] < 0.5 ? 1 - LINE_V[row] : 1 - LINE_V[row], 0.0005 + lift);
        aimStylus(st, tip, dirUp);
      }
      // line 6: can't read it
      const aX = win(t, at(c, 2, 0.5), c.e(2) + 0.4, 0.2, 0.3);
      ui.draw.push((X) => cross(X, 540, 440, 150, aX));
      ui.label("faint", "எழுத்து எங்க?", leafPoint(lf, 0.3, 0.7), win(t, at(c, 2, 0.55), c.e(2) + 0.4, 0.3, 0.3), "hot");
    },
  };
}

// ───────────── the x100 section: a slice of leaf with two grooves ─────────────
const SW = 0.26, ST = 0.04, SD = 0.12, NX = [-0.055, 0.06], NHW = 0.014, ND = 0.02;
function section(scene, x, y, z) {
  const M = mats();
  const g = new THREE.Group();
  const s = new THREE.Shape();
  s.moveTo(-SW / 2, 0);
  s.lineTo(SW / 2, 0);
  s.lineTo(SW / 2, ST);
  for (const n of [...NX].reverse()) {
    s.lineTo(n + NHW, ST);
    s.quadraticCurveTo(n + 0.002, ST - ND * 0.7, n, ST - ND);
    s.quadraticCurveTo(n - 0.002, ST - ND * 0.7, n - NHW, ST);
  }
  s.lineTo(-SW / 2, ST);
  s.closePath();
  const geo = worldUV(new THREE.ExtrudeGeometry(s, { depth: SD, bevelEnabled: true, bevelThickness: 0.0012, bevelSize: 0.0012, bevelSegments: 2, curveSegments: 10 }));
  geo.translate(0, 0, -SD / 2);
  const body = new THREE.Mesh(geo, [M.cut, M.skin]);
  body.castShadow = body.receiveShadow = true;
  g.add(body);
  // soot in the grooves
  const fills = NX.map((n) => {
    const f = new THREE.Shape();
    f.moveTo(n - NHW * 0.92, ST - 0.0006);
    f.quadraticCurveTo(n - 0.002, ST - ND * 0.7, n, ST - ND + 0.0009);
    f.quadraticCurveTo(n + 0.002, ST - ND * 0.7, n + NHW * 0.92, ST - 0.0006);
    f.closePath();
    const fg = new THREE.ExtrudeGeometry(f, { depth: SD + 0.0016, bevelEnabled: false, curveSegments: 10 });
    fg.translate(0, 0, -SD / 2 - 0.0008);
    const m = mesh(fg, M.sootPaste);
    g.add(m);
    return m;
  });
  // the soot layer on top (wiped away from the left)
  const layer = mesh(new THREE.BoxGeometry(1, 0.0028, SD + 0.003), M.sootPaste);
  g.add(layer);
  g.position.set(x, y, z);
  scene.add(g);
  return {
    group: g, fills,
    /** Top layer covers from u = a to u = b (0-1 across the slice). */
    layer(a, b) {
      layer.visible = b - a > 0.002;
      layer.scale.x = Math.max(0.001, (b - a) * SW);
      layer.position.set(-SW / 2 + ((a + b) / 2) * SW, ST + 0.0014, 0);
    },
    groove: (i) => g.localToWorld(new V3(NX[i], ST - ND * 0.5, SD / 2)),
  };
}
/** The enlarged stylus tip (x100): an iron cone. */
function bigTip() {
  const M = mats();
  const geo = worldUV(new THREE.LatheGeometry([[0, 0], [0.004, 0.004], [0.012, 0.03], [0.02, 0.09], [0.022, 0.2]].map(([r, y]) => new THREE.Vector2(r, y)), 32));
  return mesh(geo, M.iron);
}

// groove: line 7
function groove(c) {
  const scene = new THREE.Scene();
  room(scene, { target: [0, TOP + 0.02, 0], box: 0.3, bg: 0.09 });
  table(scene);
  const sec = section(scene, 0, TOP, 0);
  sec.layer(0, 0);
  sec.fills.forEach((f) => (f.visible = false));
  const tip = bigTip();
  scene.add(tip);
  const keys = [
    { t: c.s(0) - 0.4, p: [0.16, TOP + 0.3, 0.78], l: [0.0, TOP + 0.03, 0] },
    { t: c.e(0) + 0.4, p: [0.06, TOP + 0.24, 0.66], l: [0.0, TOP + 0.03, 0] },
  ];
  return {
    scene,
    update(t) {
      glide(keys, t, 36);
      // the big tip runs along groove 2, then lifts away
      const f = clamp01((t - c.s(0)) / (at(c, 0, 0.55) - c.s(0)));
      const lift = k(t, at(c, 0, 0.55), at(c, 0, 0.75)) * 0.12;
      tip.position.set(NX[1], TOP + ST - ND + 0.001 + lift, lerp(-SD / 2 - 0.02, SD / 2 - 0.01, f));
      tip.quaternion.setFromUnitVectors(UPY, new V3(0.15, 1, -0.5).normalize());
      ui.label("g", "பள்ளம்", sec.groove(0), win(t, at(c, 0, 0.35), c.e(0) + 0.5, 0.3, 0.3), "good");
      ui.draw.push((X) => topNote(X, "100 மடங்கு பெரிசா", 380, win(t, c.s(0), c.e(0) + 0.5, 0.3, 0.3)));
    },
  };
}

// ───────────── soot: lines 8-10 (lamp black + oil smeared, wiped; section; letters) ─────────────
function soot(c) {
  const M = mats();
  const scene = new THREE.Scene();
  room(scene, { target: [-0.1, TOP, -0.02], box: 0.55 });
  table(scene);
  const mat = leafMat("ready", { write: 1, soot: 0, wipe: 0 });
  const lf = leaf(scene, mat, 0.06, 0.05, 0.12);
  const L = lamp(scene, -0.34, -0.16);
  const bowl = sootBowl(scene, -0.14, -0.1);
  const pad = mesh(clothGeo(0.026, 2), M.sootCloth);
  const cloth = mesh(clothGeo(0.03, 4), M.cloth);
  scene.add(pad, cloth);
  // the section sits on a second table, out of the leaf shots
  table(scene, 3, 0, 0.6, 0.5);
  const sec = section(scene, 3, TOP, 0);
  const tLamp = at(c, 0, 0.0), tBowl = at(c, 0, 0.3), tS0 = at(c, 0, 0.5), tS1 = c.e(0) - 0.05;
  const tW0 = at(c, 1, 0.05), tW1 = c.e(1);
  const tSec0 = c.s(2) - 0.2, tSecL0 = at(c, 2, 0.08), tSecL1 = at(c, 2, 0.45), tBack = at(c, 2, 0.6), tDone = at(c, 2, 0.74);
  const leafKeys = [
    { t: c.s(0) - 0.4, p: [-0.27, TOP + 0.46, 0.52], l: [-0.24, TOP + 0.04, -0.12] },
    { t: tS0 - 0.1, p: [-0.22, TOP + 0.43, 0.48], l: [-0.22, TOP + 0.03, -0.11] },
    { t: tS0 + 0.5, p: [-0.06, TOP + 0.26, 0.3], l: [-0.02, TOP, 0.04] },
    { t: tS1, p: [0.08, TOP + 0.26, 0.3], l: [0.08, TOP, 0.04] },
    { t: tW0 + 0.2, p: [-0.04, TOP + 0.22, 0.28], l: [-0.02, TOP, 0.04] },
    { t: tW1 + 0.3, p: [0.04, TOP + 0.22, 0.27], l: [0.04, TOP, 0.04] },
  ];
  const secKeys = [
    { t: tSec0, p: [3.14, TOP + 0.28, 0.74], l: [3.0, TOP + 0.03, 0] },
    { t: tBack, p: [3.06, TOP + 0.24, 0.66], l: [3.0, TOP + 0.03, 0] },
  ];
  const endKeys = [
    { t: tBack - 0.05, p: [0.06, TOP + 0.42, 0.42], l: [0.06, TOP, 0.05] },
    { t: c.e(2) + 0.6, p: [0.04, TOP + 0.38, 0.38], l: [0.06, TOP, 0.05] },
  ];
  return {
    scene,
    update(t) {
      L.update(t);
      const onSec = t >= tSec0 && t < tBack;
      if (onSec) glide(secKeys, t, 36);
      else if (t >= tBack) glide(endKeys, t, 36);
      else glide(leafKeys, t, 36);
      // smear (line 8) and wipe (line 9 to half, the rest at the end of line 10)
      const s = k(t, tS0, tS1);
      const wp = t < tBack ? 0.55 * k(t, tW0, tW1) : lerp(0.55, 1.02, k(t, tBack, tDone));
      mat.userData.u.uSoot.value = s * 1.02;
      mat.userData.u.uWipe.value = wp;
      const padOn = t > tS0 - 0.3 && t < tS1 + 0.3;
      pad.visible = padOn;
      if (padOn) pad.position.copy(leafPoint(lf, clamp01(s) - 0.02, 0.5 + 0.2 * Math.sin(t * 9), 0.008 + 0.02 * (1 - win(t, tS0 - 0.3, tS1 + 0.3, 0.3, 0.3))));
      pad.rotation.y = 0.12;
      const clOn = (t > tW0 - 0.3 && t < tW1 + 0.2) || (t > tBack && t < tDone + 0.3);
      cloth.visible = clOn;
      if (clOn) cloth.position.copy(leafPoint(lf, Math.min(1, wp) + 0.04, 0.5, 0.009 + 0.015 * (1 - win(t, tW0 - 0.3, tW1 + 0.2, 0.25, 0.2)) * (t < tBack ? 1 : 0) + (t > tBack ? 0.015 * k(t, tDone, tDone + 0.3) : 0)));
      cloth.rotation.y = 0.12 + Math.sin(t * 4) * 0.08;
      // section: the top layer wipes away, the groove soot stays
      sec.layer(k(t, tSecL0, tSecL1), 1);
      // labels
      ui.label("lb", "விளக்கு கரி", L.plateUnder(), win(t, tLamp, tBowl + 0.4, 0.3, 0.3), "");
      ui.label("bw", "கரி + எண்ணெய்", bowl.localToWorld(new V3(0, 0.025, 0)), win(t, tBowl, tS0 + 0.6, 0.3, 0.3), "cool");
      if (onSec) {
        ui.draw.push((X) => topNote(X, "100 மடங்கு பெரிசா", 380, win(t, tSec0, tBack, 0.2, 0.2)));
        ui.label("st", "கரி நிக்குது!", sec.groove(0), win(t, tSecL1 - 0.2, tBack, 0.3, 0.2), "good");
        ui.label("gone", "துடைச்சாச்சு", new V3(3 + 0.1, TOP + ST + 0.002, SD / 2),win(t, tSecL1 - 0.4, tBack, 0.3, 0.2), "");
      }
      const aD = win(t, tDone, c.e(2) + 0.6, 0.2, 0.3);
      if (t >= tBack) {
        ui.draw.push((X, tt) => {
          tick(X, 540, 430, 130, aD);
          const p = screen(leafPoint(lf, 0.5, 0.5));
          sparkles(X, p.x, p.y, 220, aD, tt, 8, 5);
        });
      }
    },
  };
}

// ───────────── guard: lines 11-12 (oil vs insects, the pulli hole) ─────────────
function guard(c) {
  const M = mats();
  const scene = new THREE.Scene();
  room(scene, { target: [0, TOP, 0.03], box: 0.35 });
  table(scene);
  const mat = leafMat("ready", { write: 1, soot: 1.02, wipe: 1.02 });
  const lf = leaf(scene, mat, 0, 0.03, 0.05);
  // three little beetles (6 mm)
  const bugGeo = new THREE.SphereGeometry(0.0062, 16, 12);
  bugGeo.scale(1.5, 0.55, 1);
  const headGeo = new THREE.SphereGeometry(0.0028, 12, 8);
  const legGeo = new THREE.CylinderGeometry(0.0004, 0.0004, 0.011, 4);
  const bugs = [0, 1, 2].map((i) => {
    const g = new THREE.Group();
    g.add(mesh(bugGeo, M.bug));
    const hd = mesh(headGeo, M.bug);
    hd.position.x = 0.0098;
    g.add(hd);
    for (let j = 0; j < 6; j++) {
      const lg = mesh(legGeo, M.bug, false);
      lg.position.set((j % 3 - 1) * 0.005, -0.001, (j < 3 ? 1 : -1) * 0.005);
      lg.rotation.x = (j < 3 ? 1 : -1) * 1.1;
      g.add(lg);
    }
    scene.add(g);
    return g;
  });
  // the pulli hole (line 12)
  const hole = mesh(new THREE.CircleGeometry(0.0018, 20), M.hole, false);
  hole.rotation.x = -Math.PI / 2;
  scene.add(hole);
  const st = stylus();
  scene.add(st);
  // the dot goes after "ம" in "எழுத்தெல்லாம்" (right part, line 1)
  const HU = 0.905, HV = 0.66;
  const tB0 = c.s(0) - 0.3, tB1 = c.e(0);
  const tP0 = at(c, 1, 0.08), tPoke = at(c, 1, 0.32);
  const keys = [
    { t: c.s(0) - 0.4, p: [0.0, TOP + 0.2, 0.3], l: [0.0, TOP, 0.05] },
    { t: c.e(0), p: [0.06, TOP + 0.2, 0.28], l: [0.05, TOP, 0.05] },
    { t: tP0, p: [0.17, TOP + 0.11, 0.18], l: [0.165, TOP, 0.03] },
    { t: c.e(1) + 0.4, p: [0.165, TOP + 0.1, 0.165], l: [0.165, TOP, 0.03] },
  ];
  return {
    scene,
    update(t) {
      glide(keys, t, 36);
      // bugs walk in towards the leaf, stop at the oily edge, turn and go
      bugs.forEach((b, i) => {
        const s = clamp01((t - tB0) / (tB1 - tB0 + 0.6));
        const ang = -0.9 + i * 0.9;
        const target = new V3(-0.05 + i * 0.05, TOP, 0.075);
        const far = 0.12 + i * 0.02;
        const goIn = Math.min(1, s / 0.5), goOut = clamp01((s - 0.55) / 0.45);
        const dist = 0.03 + far * (1 - ease(goIn)) + far * ease(goOut);
        const dir = new V3(Math.sin(ang), 0, Math.cos(ang));
        b.position.copy(target).addScaledVector(dir, dist);
        b.position.y = TOP + 0.0036;
        const facing = s < 0.55 ? Math.atan2(-dir.x, -dir.z) : Math.atan2(dir.x, dir.z);
        const turn = k(s, 0.5, 0.6);
        b.rotation.y = lerp(Math.atan2(-dir.x, -dir.z), Math.atan2(dir.x, dir.z), turn) - Math.PI / 2 + Math.sin(t * 20 + i) * 0.05;
        b.visible = t < c.s(1);
      });
      ui.label("oil", "எண்ணெய்", leafPoint(lf, 0.35, 0.3), win(t, at(c, 0, 0.1), c.e(0) + 0.3, 0.3, 0.3), "good");
      ui.draw.push((X) => cross(X, 540, 440, 130, win(t, at(c, 0, 0.55), c.e(0) + 0.3, 0.2, 0.3)));
      // the pulli: the stylus stabs a dot, a hole appears
      const hp = leafPoint(lf, HU, HV, 0.0004);
      const poke = k(t, tP0, tPoke);
      const up = 0.03 * (1 - poke) + (t > tPoke ? 0.025 * k(t, tPoke + 0.15, tPoke + 0.6) : 0);
      st.visible = t > tP0 - 0.4;
      aimStylus(st, hp.clone().add(new V3(0, up - 0.0005, 0)), new V3(0.2, 1, 0.45));
      const hs = t > tPoke ? 1 : 0;
      hole.visible = hs > 0;
      hole.position.copy(hp);
      hole.rotation.set(-Math.PI / 2, 0, 0);
      ui.label("h", "ஓட்டை!", hp, win(t, tPoke + 0.1, c.e(1) + 0.4, 0.25, 0.3), "hot");
      ui.draw.push((X) => {
        const a = win(t, at(c, 1, 0.55), c.e(1) + 0.4, 0.3, 0.3);
        if (a < 0.01) return;
        X.save();
        X.globalAlpha = a;
        X.font = '120px "Lab"';
        X.textAlign = "center";
        X.textBaseline = "middle";
        X.lineWidth = 14;
        X.strokeStyle = "#1a1410";
        X.fillStyle = "#ffffff";
        X.strokeText("ம்", 360, 420);
        X.fillText("ம்", 360, 420);
        X.strokeText("ம", 720, 420);
        X.fillText("ம", 720, 420);
        X.restore();
        arrow(X, 455, 420, 0, 150, a, "#ffd23f", 26);
      });
    },
  };
}

// ───────────── bundle: line 13 (holes, cord, boards → ஓலைச்சுவடி) ─────────────
function bundleScene(c) {
  const M = mats();
  const scene = new THREE.Scene();
  room(scene, { target: [0, TOP, 0], box: 0.35 });
  table(scene);
  const BT = 0.009, N = 12, GAP = 0.0016;
  const bot = rbox(LL + 0.014, BT, LW + 0.01, M.board, 0, TOP + BT / 2, 0, scene, { bevel: 0.003 });
  const top = rbox(LL + 0.014, BT, LW + 0.01, M.board, 0, 0, 0, scene, { bevel: 0.003 });
  const plain = new THREE.MeshStandardMaterial({ map: leafTex("ready", 2048), roughness: 0.72, alphaTest: 0.5, side: THREE.DoubleSide });
  const written = leafMat("ready", { write: 1, soot: 1.02, wipe: 1.02 });
  const flat = leafGeo(1, true);
  const leaves = [];
  for (let i = 0; i < N; i++) {
    const m = mesh(flat, i === N - 1 ? written : plain);
    scene.add(m);
    leaves.push(m);
  }
  // the cord: a vertical strand through the holes, then a lashing round the bundle
  const H2 = BT * 2 + N * GAP;
  const thread = rope(new THREE.LineCurve3(new V3(0, TOP - 0.002, 0), new V3(0, TOP + H2 + 0.05, 0)), { radius: 0.0022, pitch: 0.008, color: 0xb08a5a });
  scene.add(thread);
  const lashC = coil([0, 0, 0], { axis: "x", r: 1, width: 0.012, turns: 3 });
  const lashS = new THREE.Curve();
  lashS.getPoint = (s, out = new THREE.Vector3()) => {
    const p = lashC.getPoint(s, out);
    return out.set(-0.1 + p.x, TOP + H2 / 2 + p.y * (H2 / 2 + 0.0025), p.z * (LW / 2 + 0.008));
  };
  const lash = rope(lashS, { radius: 0.0022, pitch: 0.008, color: 0xb08a5a });
  scene.add(lash);
  const tDrop0 = c.s(0) - 0.1, tDrop1 = at(c, 0, 0.3), tThread = at(c, 0, 0.42), tTop = at(c, 0, 0.55), tLash = at(c, 0, 0.7), tName = at(c, 0, 0.85);
  const keys = [
    { t: c.s(0) - 0.4, p: [0.22, TOP + 0.38, 0.58], l: [0.0, TOP + 0.01, 0] },
    { t: tTop, p: [0.12, TOP + 0.3, 0.52], l: [-0.01, TOP + 0.015, 0] },
    { t: c.e(0) + 0.6, p: [0.26, TOP + 0.3, 0.55], l: [0.0, TOP + 0.015, 0] },
  ];
  return {
    scene,
    update(t) {
      glide(keys, t, 36);
      leaves.forEach((m, i) => {
        const ti = tDrop0 + ((tDrop1 - tDrop0) * i) / N;
        const d = k(t, ti, ti + 0.35);
        m.visible = d > 0.001;
        m.position.set(0, TOP + BT + 0.0006 + i * GAP + (1 - d) * 0.06, 0);
        m.rotation.y = (1 - d) * 0.3 + (hash(i, 5) - 0.5) * 0.02;
      });
      thread.visible = t > tThread - 0.15;
      const tp = k(t, tTop - 0.35, tTop);
      top.visible = tp > 0.001;
      top.position.set(0, TOP + BT + N * GAP + 0.0006 + BT / 2 + (1 - tp) * 0.08, 0);
      lash.visible = t > tLash;
      ui.label("hole", "ஓட்டை", new V3(0, TOP + BT + N * GAP + 0.002, 0), win(t, at(c, 0, 0.2), tTop, 0.3, 0.2), "");
      ui.label("cord", "கயிறு", new V3(0, TOP + H2 + 0.04, 0), win(t, tThread - 0.1, tLash + 0.3, 0.3, 0.3), "cool");
      ui.label("brd", "மரப்பலகை", new V3(0.15, TOP + H2, 0), win(t, tTop, tName, 0.3, 0.2), "");
      ui.draw.push((X, tt) => {
        nameTag(X, "ஓலைச்சுவடி", 540, 420, win(t, tName, c.e(0) + 0.7, 0.25, 0.3));
        sparkles(X, 540, 420, 260, win(t, tName, c.e(0) + 0.6, 0.2, 0.4), tt, 8, 9);
      });
    },
  };
}

// ───────────── copy: lines 14-16 (old leaf, new copy; shelves; printed book) ─────────────
function copy(c) {
  const M = mats();
  const scene = new THREE.Scene();
  room(scene, { target: [0, TOP + 0.3, -0.4], box: 1.1 });
  table(scene, 0, -0.12, 1.3, 0.96);
  const oldMat = leafMat("old", { write: 1, soot: 1.02, wipe: 1.02, w: 2048, old: true });
  const newMat = leafMat("ready", { write: 0, soot: 0, wipe: 0 });
  const lOld = leaf(scene, oldMat, -0.0, -0.04, 0.03, 4);
  const lNew = leaf(scene, newMat, 0.0, 0.07, 0.03, 2);
  const st = stylus();
  scene.add(st);
  const L = lamp(scene, -0.5, -0.3);
  // a rack against the back with bundles on three shelves
  const RZ = -0.75;
  for (const sx of [-1, 1]) rbox(0.05, 1.5, 0.32, M.shelf, sx * 0.78, 0.75, RZ, scene, { bevel: 0.006 });
  const shelvesY = [0.35, 0.78, 1.21];
  for (const y of shelvesY) rbox(1.62, 0.03, 0.34, M.shelf, 0, y, RZ, scene, { bevel: 0.005, uvShift: [y, y * 2] });
  blob(scene, 0, RZ, 1.8, 0.5, 0.4);
  const marked = {};
  shelvesY.forEach((y, r) => {
    for (let j = 0; j < 4; j++) {
      const old = hash(r * 7 + j, 2) < 0.5;
      const wrapped = hash(r * 7 + j, 4) < 0.3;
      const h = 0.016 + hash(r * 7 + j, 3) * 0.02;
      let yy = y + 0.015;
      const n = 1 + Math.floor(hash(r * 5 + j, 6) * 2.2);
      for (let q = 0; q < n; q++) {
        const b = bundle(scene, -0.56 + j * 0.375, yy, RZ + (hash(r * 9 + j + q, 8) - 0.5) * 0.06, { rot: (hash(r * 3 + j + q, 1) - 0.5) * 0.08, h, old, wrapped: wrapped && q === 0 });
        if (r === 1 && j === 1 && q === 0) marked.kural = b;
        if (r === 2 && j === 2 && q === 0) marked.sangam = b;
        yy += h + 0.018 + 0.002;
      }
    }
  });
  // the printed book (line 16)
  const book = new THREE.Group();
  book.add(rbox(0.16, 0.032, 0.24, M.redCloth, 0, 0.016, 0, null, { bevel: 0.004 }));
  book.add(rbox(0.152, 0.026, 0.234, M.paper, 0.006, 0.016, 0, null, { bevel: 0.002 }));
  book.position.set(0.02, TOP, -0.27);
  book.rotation.y = -0.2;
  scene.add(book);
  const sb = bundle(scene, 0.0, TOP, -0.5, { rot: -0.05, h: 0.024, old: true });
  const tW0 = at(c, 0, 0.45), tW1 = c.e(0) + 0.3;
  const tRack = c.s(1) - 0.1;
  const tBook = at(c, 2, 0.2);
  const keys = [
    { t: c.s(0) - 0.4, p: [-0.15, TOP + 0.36, 0.42], l: [-0.13, TOP, 0.0] },
    { t: tW1 - 0.2, p: [-0.1, TOP + 0.34, 0.4], l: [-0.1, TOP, 0.01] },
  ];
  const keysB = [
    { t: c.s(1) - 0.3, p: [-0.05, 1.0, 1.2], l: [0.0, 0.82, RZ] },
    { t: at(c, 1, 0.3), p: [0.0, 0.95, 1.1], l: [0.0, 0.8, RZ] },
    { t: c.e(1), p: [0.05, 0.9, 0.95], l: [0.0, 0.78, RZ] },
    { t: at(c, 2, 0.3), p: [0.04, TOP + 0.52, 0.36], l: [0.0, TOP + 0.02, -0.34] },
    { t: c.e(2) + 0.5, p: [0.0, TOP + 0.5, 0.33], l: [0.0, TOP + 0.02, -0.34] },
  ];
  const dirUp = new V3(0.35, 1, -0.1);
  return {
    scene,
    update(t) {
      if (t < c.s(1) - 0.3) glide(keys, t, 36);
      else glide(keysB, t, 36);
      L.update(t);
      const w = 0.2 * clamp01((t - tW0) / (tW1 - tW0));
      newMat.userData.u.uWrite.value = w;
      newMat.userData.u.uSoot.value = 0;
      const writing = t > tW0 - 0.2 && t < tW1 + 0.2;
      const um = lerp(0.04, 0.96, clamp01(w * 2));
      const tip = leafPoint(lNew, um, 1 - LINE_V[0], 0.0005 + (writing ? Math.abs(Math.sin(t * 26)) * 0.0025 : 0.03), 2);
      aimStylus(st, tip, dirUp);
      st.visible = t < tRack + 0.5;
      const bk = k(t, tBook - 0.3, tBook + 0.2);
      book.visible = bk > 0.001;
      book.position.y = TOP + (1 - bk) * 0.06;
      ui.label("old", "பழைய ஓலை", leafPoint(lOld, 0.2, 0.6, 0.002, 4), win(t, at(c, 0, 0.05), c.e(0) + 0.3, 0.3, 0.3), "hot");
      ui.label("new", "புது ஓலை", leafPoint(lNew, 0.75, 0.4, 0.002, 2), win(t, at(c, 0, 0.4), c.e(0) + 0.3, 0.3, 0.3), "good");
      if (marked.kural) ui.label("kural", "திருக்குறள்", marked.kural.localToWorld(new V3(0, 0.04, 0)), win(t, at(c, 1, 0.25), c.e(1) + 0.3, 0.3, 0.3), "good");
      if (marked.sangam) ui.label("sangam", "சங்கப் பாட்டு", marked.sangam.localToWorld(new V3(0, 0.04, 0)), win(t, at(c, 1, 0.45), c.e(1) + 0.3, 0.3, 0.3), "cool");
      ui.label("sv", "சுவடி", sb.localToWorld(new V3(0, 0.05, 0)), win(t, at(c, 2, 0.1), c.e(2) + 0.5, 0.3, 0.3), "");
      ui.label("bk", "அச்சு புத்தகம்", book.localToWorld(new V3(0.05, 0.034, 0.1)), win(t, tBook, c.e(2) + 0.5, 0.3, 0.3), "good");
      ui.draw.push((X) => {
        const a = win(t, tBook + 0.1, c.e(2) + 0.5, 0.3, 0.3);
        if (a < 0.01) return;
        const p1 = screen(sb.localToWorld(new V3(0.12, 0.03, 0)));
        const p2 = screen(book.localToWorld(new V3(0.0, 0.035, 0)));
        const ang = Math.atan2(p2.y - p1.y, p2.x - p1.x), dist = Math.hypot(p2.x - p1.x, p2.y - p1.y);
        arrow(X, p1.x + Math.cos(ang) * 50, p1.y + Math.sin(ang) * 50, ang, Math.max(60, dist - 130), a, "#ffd23f", 24);
      });
    },
  };
}

/** Thumbnail frame: the hook shot, half wiped, the black letters showing. */
export const THUMB = {
  at: 2.4,
  y: 130,
  centerY: 420,
  lines: [
    { text: "மை இல்லாம", kind: "ink", size: 104 },
    { text: "எழுதின <em>புத்தகம்!</em>", kind: "banner", size: 100 },
    { text: "வாங்க <em>பாக்கலாம்</em>", kind: "banner", size: 72, y: 0, color: "#0b1d4a", stroke: "#030a1f", tilt: 0.025 },
  ],
};

export const SCENES = {
  hook: (c, tl) => hero(c, tl, "start"),
  make,
  write,
  groove,
  soot,
  guard,
  bundle: bundleScene,
  copy,
  outro: (c, tl) => hero(c, tl, "end"),
};
