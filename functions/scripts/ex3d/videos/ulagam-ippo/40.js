/**
 * Ulagam Ippo 40 "Palmyra On Tank Bunds": why old Tamil village tanks (eri) have rows of palmyra (panai) on their bunds.
 * Build-it story: mango? coconut? why palmyra? → let's make a tank: heap earth into a bund, rain water stays in →
 * big rain, the tank fills → the water pushes, rain eats the earth → the bund breaches, water runs into the
 * fields → so palmyras were planted along the bund → cut the bund open: lots of roots → they hold the earth like
 * a net (people say) → rain and water again: the bund holds → no daily watering, takes heat and drought → 100+
 * years, nungu, karupatti, leaves → today: 1 crore palm seeds to strengthen water-body banks → "பனைமரம்", the
 * state tree → loops to the hook (the cut bund with its roots).
 *
 * Two sets, all from code:
 *  - the tank world (why, build, breach, plant, hold, gift, today, name): a curved earthen bund along x
 *    (crest y 0.86, water on -z, paddy fields on +z), its vertices deformed per frame (growth, the breach);
 *  - the cut bund (hook, roots, outro): the bund runs away from the camera (along -z), its front face cut open
 *    at z = 0, water on -x, fields on +x, the front palm's roots drawn on the cut face.
 * Palmyras are instanced (trunks, fan leaves, petioles, fruit). Calm motion: everything grows with ease, no pops.
 */
import { THREE, V3, ui, camera, W, H, clamp01, ease, lerp, k, win, fract, hash, sky, lights, dots, setDot, glide } from "/core.js";
import { loadPeople, person, SKIN } from "/kit/people.js";
import { cross, tick, arrow, sparkles, nameTag } from "/kit/icons.js";

export async function preload() {
  await loadPeople(["Worker_Male", "Casual_Female"]);
}

// ───────────── helpers ─────────────
const at = (c, i, f) => c.s(i) + (c.e(i) - c.s(i)) * f;
const screen = (v) => {
  const p = v.clone().project(camera);
  return { x: ((p.x + 1) / 2) * W, y: ((1 - p.y) / 2) * H };
};
const std = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.7, metalness: 0, ...o });
function mesh(g, m, shadow = true) {
  const o = new THREE.Mesh(g, m);
  o.castShadow = o.receiveShadow = shadow;
  return o;
}
function canvasTex(size, draw, repeat = [1, 1], alpha = false) {
  const c = document.createElement("canvas");
  c.width = c.height = size;
  const g = c.getContext("2d");
  if (alpha) g.clearRect(0, 0, size, size);
  draw(g, size);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(repeat[0], repeat[1]);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}
const speck = (base, cols, n, r = 2) => (g, s) => {
  g.fillStyle = base;
  g.fillRect(0, 0, s, s);
  for (let i = 0; i < n; i++) {
    g.fillStyle = cols[i % cols.length];
    g.globalAlpha = 0.3 + hash(i, 9) * 0.5;
    g.beginPath();
    g.arc(hash(i, 7) * s, hash(i, 8) * s, r * (0.5 + hash(i, 6)), 0, 7);
    g.fill();
  }
  g.globalAlpha = 1;
};
const GEO = new Map();
const cached = (key, make) => {
  if (!GEO.has(key)) GEO.set(key, make());
  return GEO.get(key);
};
/** Big outlined text. */
function bigText(X, text, x, y, font, fill, a) {
  if (a < 0.003) return;
  X.save();
  X.globalAlpha = a;
  X.textAlign = "center";
  X.font = font;
  X.lineWidth = 16;
  X.lineJoin = "round";
  X.strokeStyle = "#14213d";
  X.strokeText(text, x, y);
  X.fillStyle = fill;
  X.fillText(text, x, y);
  X.restore();
}
/** A red ring (+ arrow, sparkles) around a screen point. */
function ring(X, p, r, a, tt, seed = 21) {
  if (a < 0.003) return;
  X.save();
  X.globalAlpha = a;
  X.lineWidth = 14;
  X.strokeStyle = "#ff2d20";
  X.beginPath();
  X.arc(p.x, p.y, r * (0.8 + 0.2 * ease(a)), 0, Math.PI * 2);
  X.stroke();
  X.restore();
  arrow(X, Math.min(900, p.x + r + 170), p.y - r - 130, Math.atan2(1, -1), 160, a, "#ff2d20", 30);
  sparkles(X, p.x, p.y, r * 1.35, a, tt, 6, seed);
}

// ───────────── textures + materials ─────────────
function waterTex(rep) {
  return canvasTex(256, (g, s) => {
    g.fillStyle = "#2f93e6";
    g.fillRect(0, 0, s, s);
    g.lineCap = "round";
    for (let i = 0; i < 80; i++) {
      const x = hash(i, 1) * s, y = hash(i, 2) * s, l = 16 + hash(i, 3) * 46;
      g.strokeStyle = `rgba(255,255,255,${0.18 + hash(i, 4) * 0.35})`;
      g.lineWidth = 2 + hash(i, 5) * 3;
      for (const dx of [0, -s]) {
        g.beginPath();
        g.moveTo(x + dx, y);
        g.quadraticCurveTo(x + dx + l / 2, y - 5, x + dx + l, y);
        g.stroke();
      }
    }
  }, rep);
}
/** Red-earth strata for the cut face of the bund (UVs in metres: one tile ≈ 2 m). */
function soilTex() {
  return canvasTex(512, (g, s) => {
    const bands = ["#d9875a", "#cf7a4c", "#dd9264", "#c97348", "#d6845a", "#c56e42"];
    const n = bands.length;
    for (let b = 0; b < n; b++) {
      g.fillStyle = bands[b];
      g.beginPath();
      const y0 = (b / n) * s;
      g.moveTo(0, s);
      g.lineTo(0, y0);
      for (let x = 0; x <= s; x += 16) g.lineTo(x, y0 + Math.sin(x * 0.02 + b * 1.7) * 6);
      g.lineTo(s, s);
      g.closePath();
      g.fill();
    }
    for (let i = 0; i < 380; i++) {
      g.fillStyle = ["#b5603a", "#e7a27a", "#a9552f", "#f0b48c"][i % 4];
      g.globalAlpha = 0.45 + hash(i, 3) * 0.5;
      g.beginPath();
      g.ellipse(hash(i, 1) * s, hash(i, 2) * s, 2 + hash(i, 4) * 5, 1.5 + hash(i, 5) * 3, 0, 0, 7);
      g.fill();
    }
    g.globalAlpha = 1;
  }, [0.5, 0.5]);
}
/** Paddy: bright green with rows of darker tufts. */
function paddyTex(base, dark) {
  return canvasTex(256, (g, s) => {
    g.fillStyle = base;
    g.fillRect(0, 0, s, s);
    for (let r = 0; r < 10; r++)
      for (let i = 0; i < 14; i++) {
        g.fillStyle = dark;
        g.globalAlpha = 0.55 + hash(r * 14 + i, 2) * 0.4;
        g.beginPath();
        g.arc((i + 0.5) * (s / 14) + (hash(r * 14 + i, 3) - 0.5) * 4, (r + 0.5) * (s / 10), 4 + hash(r * 14 + i, 4) * 3, 0, 7);
        g.fill();
      }
    g.globalAlpha = 1;
  }, [2, 2]);
}
/** Palmyra trunk: dark grey with leaf-scar rings (v runs up the trunk). */
function trunkTex() {
  return canvasTex(128, (g, s) => {
    g.fillStyle = "#3b322d";
    g.fillRect(0, 0, s, s);
    for (let r = 0; r < 8; r++) {
      const y = (r / 8) * s;
      g.fillStyle = "#2a231f";
      g.fillRect(0, y, s, 4 + hash(r, 2) * 3);
      g.fillStyle = "#544841";
      g.fillRect(0, y + 7, s, 2);
    }
  }, [2, 6]);
}
/** One palmyra fan leaf on a transparent canvas: fingers radiating from the bottom-centre (128, 232). */
function fanTex(cols = ["#2f8f3a", "#34973d", "#2a8635"], rib = "#1f6a28") {
  return canvasTex(256, (g, s) => {
    const cx = s / 2, cy = s * 0.906;
    const n = 30, a0 = -Math.PI / 2 - 1.85, a1 = -Math.PI / 2 + 1.85, da = (a1 - a0) / n;
    for (let i = 0; i < n; i++) {
      const a = a0 + (i + 0.5) * da;
      const r1 = 150 + hash(i, 3) * 40 - Math.abs(i - n / 2) * 2.2;
      const tip = a + (a > -Math.PI / 2 ? 0.05 : -0.05);
      g.fillStyle = cols[i % 3];
      g.beginPath();
      g.moveTo(cx + Math.cos(a - da * 0.52) * 18, cy + Math.sin(a - da * 0.52) * 18);
      g.lineTo(cx + Math.cos(a - da * 0.47) * r1 * 0.72, cy + Math.sin(a - da * 0.47) * r1 * 0.72);
      g.lineTo(cx + Math.cos(tip) * r1, cy + Math.sin(tip) * r1);
      g.lineTo(cx + Math.cos(a + da * 0.47) * r1 * 0.72, cy + Math.sin(a + da * 0.47) * r1 * 0.72);
      g.lineTo(cx + Math.cos(a + da * 0.52) * 18, cy + Math.sin(a + da * 0.52) * 18);
      g.closePath();
      g.fill();
      g.strokeStyle = rib;
      g.lineWidth = 1.5;
      g.beginPath();
      g.moveTo(cx + Math.cos(a) * 20, cy + Math.sin(a) * 20);
      g.lineTo(cx + Math.cos(a) * r1 * 0.9, cy + Math.sin(a) * r1 * 0.9);
      g.stroke();
    }
    g.fillStyle = cols[2];
    g.beginPath();
    g.arc(cx, cy, 34, 0, Math.PI * 2);
    g.fill();
  }, [1, 1], true);
}

let MAT = null;
function mats() {
  if (MAT) return MAT;
  const river = waterTex([4, 8]);
  const fan = fanTex();
  MAT = {
    river,
    water: std(0xc4e0ff, { map: river, roughness: 0.65, envMapIntensity: 0.25 }),
    waterTop: new THREE.MeshStandardMaterial({ color: 0xffffff, map: waterTex([3, 6]), roughness: 0.12, transparent: true, opacity: 0.88, depthWrite: false }),
    secWater: new THREE.MeshPhysicalMaterial({ color: 0x47a8f5, roughness: 0.05, metalness: 0, clearcoat: 1, transparent: true, opacity: 0.55, depthWrite: false }),
    flood: new THREE.MeshStandardMaterial({ color: 0xffffff, map: waterTex([3, 3]), roughness: 0.15, transparent: true, opacity: 0.9, depthWrite: false }),
    gush: new THREE.MeshStandardMaterial({ color: 0xffffff, map: waterTex([1, 2]), roughness: 0.1, transparent: true, opacity: 0.92, side: THREE.DoubleSide, depthWrite: false }),
    grass: std(0xffffff, { map: canvasTex(256, speck("#74c64e", ["#5fb23c", "#8bd668", "#529f36"], 900, 2.5), [30, 30]), roughness: 0.95 }),
    earth: std(0xffffff, { map: canvasTex(256, speck("#c9703f", ["#b55e33", "#dc8a5a", "#a9542c", "#e29a6c"], 900, 2.4), [1, 1]), roughness: 0.95, side: THREE.DoubleSide }),
    soil: std(0xffffff, { map: soilTex(), roughness: 0.95 }),
    earthSide: std(0xffffff, { map: canvasTex(256, speck("#c9703f", ["#b55e33", "#dc8a5a", "#a9542c"], 700, 2.4), [0.4, 0.4]), roughness: 0.95 }),
    paddy: std(0xffffff, { map: paddyTex("#86d456", "#5cae36"), roughness: 0.9 }),
    paddy2: std(0xffffff, { map: paddyTex("#9ade64", "#6cbb40"), roughness: 0.9 }),
    ridge: std(0xa8743f, { roughness: 0.95 }),
    trunk: std(0xffffff, { map: trunkTex(), roughness: 0.9 }),
    collar: std(0x5a4636, { roughness: 0.9 }),
    leaf: new THREE.MeshStandardMaterial({ color: 0xffffff, map: fan, roughness: 0.75, alphaTest: 0.5, side: THREE.DoubleSide }),
    petiole: std(0x4f6b2e, { roughness: 0.8 }),
    fruit: std(0x2a1f24, { roughness: 0.4 }),
    root: std(0xf4dba6, { roughness: 0.8 }),
    mangoLeaf: std(0x2e8b3d, { roughness: 0.8 }),
    mangoTrunk: std(0x7a4e2c, { roughness: 0.9 }),
    cocoTrunk: std(0xa07a52, { roughness: 0.9 }),
    frond: std(0x6cc23e, { roughness: 0.7, side: THREE.DoubleSide }),
    hut: std(0xf3e6c8, { roughness: 0.9 }),
    roof: std(0xc8643a, { roughness: 0.8 }),
    hill: std(0x6fbf55, { roughness: 1 }),
    cloud: std(0xffffff, { roughness: 0.9 }),
    rain: new THREE.MeshBasicMaterial({ color: 0x5aa8ec, transparent: true, opacity: 0.75, depthWrite: false }),
    grain: std(0xa8552c, { roughness: 1 }),
    seed: std(0x3a2a1e, { roughness: 0.6 }),
    can: std(0x2f8fd8, { roughness: 0.35, metalness: 0.2 }),
    mat: std(0xe8c88a, { roughness: 0.9 }),
    nungu: std(0x2a1f24, { roughness: 0.45 }),
    jelly: std(0xf6f1dc, { roughness: 0.15 }),
    karupatti: std(0x6a3a1a, { roughness: 0.6 }),
    ola: new THREE.MeshStandardMaterial({ color: 0xffffff, map: fanTex(["#e2c477", "#d8b866", "#cfae5c"], "#a8863e"), roughness: 0.85, alphaTest: 0.5, side: THREE.DoubleSide }),
  };
  return MAT;
}

// ───────────── palmyras (instanced) ─────────────
const NL = 15, NF = 10;
const _m = new THREE.Matrix4(), _b = new THREE.Matrix4(), _c = new THREE.Matrix4(), _l = new THREE.Matrix4();
const _q = new THREE.Quaternion(), _p = new V3(), _s = new V3(), _e = new THREE.Euler();
/**
 * A grove of palmyras: list [{ x, y, z, h, seed }]. set(i, g, t) places palm i at growth g (0 hidden … 1 full),
 * with a gentle crown sway from t. Trunk base at (x, y, z), crown at y + h.
 */
function grove(scene, list) {
  const M = mats();
  const n = Math.max(1, list.length);
  const leafG = cached("fan", () => new THREE.PlaneGeometry(1, 1).translate(0, 0.406, 0).rotateY(Math.PI / 2));
  const trunk = new THREE.InstancedMesh(cached("ptr", () => new THREE.CylinderGeometry(0.06, 0.085, 1, 12).translate(0, 0.5, 0)), M.trunk, n);
  const collar = new THREE.InstancedMesh(cached("pcol", () => new THREE.CylinderGeometry(0.11, 0.075, 0.34, 12).translate(0, -0.12, 0)), M.collar, n);
  const leaves = new THREE.InstancedMesh(leafG, M.leaf, n * NL);
  const pets = new THREE.InstancedMesh(cached("ppet", () => new THREE.CylinderGeometry(0.012, 0.018, 1, 6).translate(0, 0.5, 0)), M.petiole, n * NL);
  const fruit = new THREE.InstancedMesh(cached("pfr", () => new THREE.SphereGeometry(0.055, 12, 8)), M.fruit, n * NF);
  for (const m of [trunk, collar, leaves, pets, fruit]) {
    m.castShadow = true;
    m.receiveShadow = true;
    m.frustumCulled = false;
    scene.add(m);
  }
  fruit.castShadow = pets.castShadow = false;
  // Local crown matrices per palm (leaf j: spin az, tilt out, petiole length, leaf size).
  const local = list.map((P, i) => {
    const L = [], Pm = [], F = [];
    const seed = P.seed ?? i;
    for (let j = 0; j < NL; j++) {
      const az = j * 2.399 + hash(seed, 3) * 6;
      const tilt = 0.2 + (j / (NL - 1)) * 1.65 + (hash(j, seed) - 0.5) * 0.15;
      const pet = 0.26 + hash(j, seed + 1) * 0.08;
      const ls = 0.78 + hash(j, seed + 2) * 0.16;
      const R = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(0, az, 0)).multiply(new THREE.Matrix4().makeRotationZ(-tilt));
      Pm.push(R.clone().multiply(new THREE.Matrix4().makeScale(1, pet, 1)));
      L.push(R.clone().multiply(new THREE.Matrix4().makeTranslation(0, pet, 0)).multiply(new THREE.Matrix4().makeScale(ls, ls, ls)));
    }
    for (let f = 0; f < NF; f++) {
      const cl = f < NF / 2 ? 0 : 1;
      const a = hash(seed, 7) * 6 + cl * 2.6;
      F.push(new THREE.Matrix4().makeTranslation(Math.cos(a) * 0.13 + (hash(f, seed + 4) - 0.5) * 0.08, -0.14 - hash(f, seed + 5) * 0.12, Math.sin(a) * 0.13 + (hash(f, seed + 6) - 0.5) * 0.08));
    }
    return { L, Pm, F };
  });
  const hide = new THREE.Matrix4().compose(new V3(0, -99, 0), new THREE.Quaternion(), new V3(1e-4, 1e-4, 1e-4));
  const api = {
    list,
    set(i, g, t = 0) {
      const P = list[i];
      if (g < 0.002) {
        trunk.setMatrixAt(i, hide);
        collar.setMatrixAt(i, hide);
        for (let j = 0; j < NL; j++) {
          leaves.setMatrixAt(i * NL + j, hide);
          pets.setMatrixAt(i * NL + j, hide);
        }
        for (let f = 0; f < NF; f++) fruit.setMatrixAt(i * NF + f, hide);
        return;
      }
      _b.compose(_p.set(P.x, P.y, P.z), _q.setFromEuler(_e.set(0, P.rot ?? 0, 0)), _s.set(g, g, g));
      trunk.setMatrixAt(i, _m.copy(_b).multiply(_l.makeScale(1, P.h, 1)));
      const sway = Math.sin(t * 0.9 + (P.seed ?? i)) * 0.025;
      _c.copy(_b).multiply(_l.makeTranslation(0, P.h, 0)).multiply(_m.makeRotationZ(sway));
      collar.setMatrixAt(i, _c);
      const loc = local[i];
      for (let j = 0; j < NL; j++) {
        leaves.setMatrixAt(i * NL + j, _m.copy(_c).multiply(loc.L[j]));
        pets.setMatrixAt(i * NL + j, _m.copy(_c).multiply(loc.Pm[j]));
      }
      for (let f = 0; f < NF; f++) fruit.setMatrixAt(i * NF + f, g > 0.85 ? _m.copy(_c).multiply(loc.F[f]) : hide);
    },
    done() {
      for (const m of [trunk, collar, leaves, pets, fruit]) m.instanceMatrix.needsUpdate = true;
    },
    all(g, t) {
      for (let i = 0; i < list.length; i++) api.set(i, typeof g === "function" ? g(i) : g, t);
      api.done();
    },
  };
  return api;
}

/** A mango tree: brown trunk, a round dark-green crown of lumps. */
function mango(scene, x, y, z, s = 1) {
  const M = mats();
  const g = new THREE.Group();
  const tr = mesh(cached("mtr", () => new THREE.CylinderGeometry(0.09, 0.14, 1.1, 10).translate(0, 0.55, 0)), M.mangoTrunk);
  g.add(tr);
  for (let i = 0; i < 7; i++) {
    const b = mesh(cached("mlump", () => new THREE.SphereGeometry(1, 18, 12)), M.mangoLeaf);
    const r = 0.45 + hash(i, 2) * 0.2;
    b.scale.setScalar(r);
    const a = i * 2.1;
    b.position.set(i ? Math.cos(a) * 0.42 : 0, 1.55 + (i ? hash(i, 3) * 0.35 - 0.1 : 0.2), i ? Math.sin(a) * 0.42 : 0);
    g.add(b);
  }
  g.position.set(x, y, z);
  g.scale.setScalar(s);
  scene.add(g);
  return g;
}
/** A coconut palm (toy): a leaning trunk and drooping feather fronds. */
function coconut(scene, x, y, z, h = 2.6, seed = 1) {
  const M = mats();
  const g = new THREE.Group();
  const trunk = mesh(cached("ctr", () => new THREE.CylinderGeometry(0.06, 0.09, 1, 10).translate(0, 0.5, 0)), M.cocoTrunk);
  trunk.scale.y = h;
  g.add(trunk);
  const leafG = cached("cleaf", () => new THREE.BoxGeometry(1.1, 0.02, 0.22).translate(0.55, 0, 0));
  for (let i = 0; i < 9; i++) {
    const piv = new THREE.Group();
    piv.position.y = h;
    piv.rotation.y = (i / 9) * Math.PI * 2 + hash(seed, 2);
    const leaf = mesh(leafG, M.frond, false);
    leaf.rotation.z = -0.45 - hash(i, seed) * 0.35;
    piv.add(leaf);
    g.add(piv);
  }
  g.rotation.z = (hash(seed, 3) - 0.5) * 0.3 + 0.08;
  g.position.set(x, y, z);
  scene.add(g);
  return g;
}
function hut(scene, x, y, z, rot = 0) {
  const M = mats();
  const g = new THREE.Group();
  const w = mesh(cached("hutW", () => new THREE.BoxGeometry(0.9, 0.55, 0.7)), M.hut);
  w.position.y = 0.275;
  const r = mesh(cached("hutR", () => new THREE.ConeGeometry(0.7, 0.45, 4)), M.roof);
  r.position.y = 0.77;
  r.rotation.y = Math.PI / 4;
  r.scale.z = 0.8;
  g.add(w, r);
  g.position.set(x, y, z);
  g.rotation.y = rot;
  scene.add(g);
}
function cloud(scene, x, y, z, s = 1, seed = 1) {
  const g = new THREE.Group();
  for (let i = 0; i < 5; i++) {
    const b = mesh(cached("cloud", () => new THREE.SphereGeometry(1, 16, 12)), mats().cloud, false);
    const r = (0.5 + hash(i, seed) * 0.45) * s;
    b.scale.set(r, r * 0.7, r);
    b.position.set((i - 2) * 0.6 * s, hash(i, seed + 2) * 0.3 * s, (hash(i, seed + 3) - 0.5) * 0.5 * s);
    g.add(b);
  }
  g.position.set(x, y, z);
  scene.add(g);
}
/** Paddy plots (instanced) over a rectangle, with brown ridges between them. */
function paddies(scene, x0, x1, z0, z1, y = 0) {
  const M = mats();
  const base = mesh(new THREE.PlaneGeometry(x1 - x0, z1 - z0), M.ridge, false);
  base.rotation.x = -Math.PI / 2;
  base.position.set((x0 + x1) / 2, y + 0.004, (z0 + z1) / 2);
  base.receiveShadow = true;
  scene.add(base);
  const pw = 2.0, pd = 1.4, gap = 0.14;
  const nx = Math.floor((x1 - x0) / (pw + gap)), nz = Math.floor((z1 - z0) / (pd + gap));
  const g = cached("paddy", () => new THREE.BoxGeometry(pw, 0.07, pd));
  const A = new THREE.InstancedMesh(g, M.paddy, nx * nz), B = new THREE.InstancedMesh(g, M.paddy2, nx * nz);
  let ia = 0, ib = 0;
  for (let i = 0; i < nx; i++)
    for (let j = 0; j < nz; j++) {
      _m.makeTranslation(x0 + gap / 2 + pw / 2 + i * (pw + gap), y + 0.035, z0 + gap / 2 + pd / 2 + j * (pd + gap));
      if ((i + j) % 2) A.setMatrixAt(ia++, _m);
      else B.setMatrixAt(ib++, _m);
    }
  A.count = ia;
  B.count = ib;
  for (const m of [A, B]) {
    m.receiveShadow = true;
    m.frustumCulled = false;
    scene.add(m);
  }
}
/** A flat ribbon along a curve, width along x (UV u along the curve): a sheet of running water. */
function ribbonX(curve, n = 24) {
  const pos = [], uv = [], idx = [];
  for (let i = 0; i <= n; i++) {
    const p = curve.getPoint(i / n);
    pos.push(p.x - 0.5, p.y, p.z, p.x + 0.5, p.y, p.z);
    uv.push(0, i / n, 1, i / n);
    if (i < n) {
      const a = i * 2;
      idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

// ───────────── the tank world: bund along x, water on -z, fields on +z ─────────────
const CREST = 0.86;
const PROF = [[-1.45, 0.003], [-0.95, 0.42], [-0.38, 0.83], [0, CREST], [0.38, 0.83], [0.9, 0.42], [1.35, 0.003]]; // [dz, y]
const zc = (x) => -0.025 * x * x; // the bund's centre line (it curves round the water)
const BX = 10.5; // bund runs x ∈ [-BX, BX] (its ends go into the hills)
/** Palm stations along the crest. */
const STATIONS = [-6.3, -4.9, -3.5, -2.1, -0.7, 0.7, 2.1, 3.5, 4.9, 6.3];
const crestPalms = (xs = STATIONS) => xs.map((x, i) => ({ x, y: CREST - 0.04, z: zc(x), h: 2.35 + hash(i, 31) * 0.6, seed: i + 3 }));

/**
 * Build the tank world. opts: palms (list for grove), target/box for the sun, rain (count).
 * Returns { bund: { set(fn) }, water(y), grove, rain(t, a), ... }.
 */
function world(scene, { palms = null, target = [0, 0.5, 0.5], box: bx = 7, rain = 0, breach = false } = {}) {
  const M = mats();
  scene.background = sky("#4fa3f7", "#dff1ff");
  scene.fog = new THREE.Fog(0xdff1ff, 45, 140);
  lights(scene, { sun: [7, 10, 8], target, color: 0xfff3dd, power: 2.6, hemi: [0xe8f4ff, 0x8a8070, 0.95], box: bx, env: 0.6 });
  const ground = mesh(new THREE.PlaneGeometry(200, 200), M.grass, false);
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  scene.add(ground);
  // The bund: a deformable grid (x segments × profile points).
  const NX = 220, NJ = PROF.length;
  const pos = new Float32Array((NX + 1) * NJ * 3), uv = new Float32Array((NX + 1) * NJ * 2), base = [];
  for (let i = 0; i <= NX; i++) {
    const x = -BX + (2 * BX * i) / NX;
    for (let j = 0; j < NJ; j++) {
      const v = i * NJ + j;
      pos.set([x, PROF[j][1], zc(x) + PROF[j][0]], v * 3);
      uv.set([x * 0.45, PROF[j][0] * 0.45 + PROF[j][1] * 0.3], v * 2);
      base.push([x, j, PROF[j][1]]);
    }
  }
  const idx = [];
  for (let i = 0; i < NX; i++)
    for (let j = 0; j < NJ - 1; j++) {
      const a = i * NJ + j, b = (i + 1) * NJ + j;
      idx.push(a, a + 1, b, a + 1, b + 1, b);
    }
  const bg = new THREE.BufferGeometry();
  bg.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  bg.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
  bg.setIndex(idx);
  bg.computeVertexNormals();
  const bundMesh = mesh(bg, M.earth);
  scene.add(bundMesh);
  // Hills at both ends (the bund runs into high ground), far hills behind the lake.
  for (const s of [-1, 1]) {
    const h = mesh(cached("hill", () => new THREE.SphereGeometry(1, 28, 16)), M.hill, false);
    h.scale.set(3.6, 1.5, 3.4);
    h.position.set(s * (BX + 1.2), 0, zc(BX) + 0.2);
    h.receiveShadow = true;
    scene.add(h);
  }
  for (const [x, z, r] of [[-14, -42, 10], [6, -48, 14], [24, -40, 9]]) {
    const h = mesh(cached("hill", () => new THREE.SphereGeometry(1, 28, 16)), M.hill, false);
    h.scale.set(r, r * 0.32, r);
    h.position.set(x, 0, z);
    scene.add(h);
  }
  // Water: a lake whose front edge follows the bund's centre line.
  const sh = new THREE.Shape();
  sh.moveTo(-40, 45);
  sh.lineTo(-40, 6);
  sh.lineTo(-BX - 0.5, -zc(BX) + 1.5);
  for (let i = 0; i <= 60; i++) {
    const x = -BX + (2 * BX * i) / 60;
    sh.lineTo(x, -zc(x) - 0.05);
  }
  sh.lineTo(BX + 0.5, -zc(BX) + 1.5);
  sh.lineTo(40, 6);
  sh.lineTo(40, 45);
  sh.closePath();
  const water = mesh(new THREE.ShapeGeometry(sh, 4), M.water, false);
  water.rotation.x = -Math.PI / 2;
  water.receiveShadow = true;
  scene.add(water);
  // Fields, village, clouds.
  paddies(scene, -10, 10, 2.0, 12.5);
  for (const [x, z, r] of [[-6, 13.6, 0.2], [-4.6, 14.2, -0.3], [3.5, 13.8, 0.4], [5.2, 14.4, 0]]) hut(scene, x, 0, z, r);
  coconut(scene, -7.6, 0, 13.4, 2.4, 3);
  coconut(scene, 1.6, 0, 14.0, 2.7, 4);
  coconut(scene, 7.2, 0, 13.2, 2.5, 5);
  cloud(scene, -6, 7.5, -24, 2.2, 11);
  cloud(scene, 7, 8.5, -28, 2.6, 13);
  cloud(scene, 0, 9.5, -34, 2.0, 15);
  const gv = palms ? grove(scene, palms) : null;
  // Rain streaks.
  let drops = null;
  if (rain) {
    drops = dots(scene, rain, M.rain, 0.016, 5);
    drops.castShadow = false;
  }
  // Breach pieces: the gush through the notch, the flood over the fields, earth grains washing down.
  let gush = null, flood = null, grains = null;
  if (breach) {
    const curve = new THREE.CatmullRomCurve3([new V3(0, 0.46, -0.9), new V3(0, 0.2, 0.15), new V3(0, 0.1, 1.2), new V3(0, 0.085, 2.4)]);
    gush = mesh(ribbonX(curve), M.gush, false);
    scene.add(gush);
    flood = mesh(new THREE.CircleGeometry(1, 40, Math.PI, Math.PI), M.flood, false);
    flood.rotation.x = -Math.PI / 2;
    flood.position.set(0, 0.085, 1.7);
    scene.add(flood);
    grains = dots(scene, 40, M.grain, 0.035, 6);
    grains.castShadow = false;
  }
  const api = {
    grove: gv,
    /** Deform the bund: fn(x, j, y0) → y. */
    bund(fn) {
      for (let v = 0; v < base.length; v++) {
        const [x, j, y0] = base[v];
        pos[v * 3 + 1] = fn(x, j, y0);
      }
      bg.attributes.position.needsUpdate = true;
      bg.computeVertexNormals();
    },
    water(y) {
      water.visible = y > 0.012;
      water.position.y = y;
    },
    flow(t) {
      M.river.offset.set(t * 0.015, t * 0.01);
    },
    rain(t, a, cx = 0, cz = 1) {
      if (!drops) return;
      for (let i = 0; i < rain; i++) {
        const on = hash(i, 41) < a;
        const u = fract(t * (1.1 + hash(i, 42) * 0.4) + hash(i, 43));
        setDot(drops, i, cx + (hash(i, 44) - 0.5) * 14, 7 - u * 7, cz + (hash(i, 45) - 0.5) * 12 - 2, on ? 1 : 1e-4, on ? 14 : 1e-4, on ? 1 : 1e-4);
      }
      drops.instanceMatrix.needsUpdate = true;
    },
    /** Breach: b = notch 0…1; flood f 0…1; grains a; t for the flow. */
    breach(t, b, f, ga) {
      api.bund((x, j, y0) => Math.max(0.003, y0 * (1 - b * Math.exp(-((x / 0.8) ** 2)))));
      gush.visible = b > 0.45;
      gush.scale.x = Math.max(0.01, 1.25 * clamp01((b - 0.45) / 0.45));
      M.gush.map.offset.y = -t * 1.4;
      flood.visible = f > 0.01;
      flood.scale.set(0.3 + f * 6.5, 0.3 + f * 7.5, 1);
      M.flood.map.offset.y = -t * 0.3;
      for (let i = 0; i < 40; i++) {
        const u = fract(t * (0.6 + hash(i, 2) * 0.4) + hash(i, 1));
        const x = (hash(i, 3) - 0.5) * 1.4;
        const on = ga > 0.02;
        setDot(grains, i, x, lerp(0.82, 0.05, u), lerp(0.25, 1.45, u), on ? 1 : 1e-4);
      }
      grains.instanceMatrix.needsUpdate = true;
    },
  };
  return api;
}

// ───────────── the cut bund: runs along -z, front face cut at z = 0, water on -x, fields on +x ─────────────
const SEC_PALMS = [-0.1, -2.0, -3.9, -5.8, -7.7, -9.6, -11.5].map((z, i) => ({ x: 0, y: CREST - 0.03, z, h: 2.45 + hash(i, 51) * 0.45, seed: i + 40 }));
const ROOT_DEEP = -0.78; // deepest root tip (keeps clear of the captions in the front shot)
/** The roots of the front palm, flat on the cut face (z ≈ 0.012): main roots fanning down, side roots in the bund. */
function rootCurves() {
  const out = [];
  const Z = 0.012;
  const N = 34;
  for (let i = 0; i < N; i++) {
    const f = (i + 0.5) / N; // spread across
    const th = lerp(-0.78, 0.78, f) + (hash(i, 61) - 0.5) * 0.08; // angle from straight down (stays inside the bund slopes)
    const tn = Math.tan(th);
    const deep = ROOT_DEEP + hash(i, 62) * 0.35;
    const x0 = (hash(i, 63) - 0.5) * 0.09;
    const pts = [
      new V3(x0, CREST - 0.06, Z),
      new V3(x0 + tn * 0.25 + (hash(i, 64) - 0.5) * 0.05, CREST - 0.32, Z),
      new V3(x0 + tn * 0.55 + (hash(i, 65) - 0.5) * 0.08, CREST - 0.6, Z),
      new V3(tn * 0.85 + (hash(i, 66) - 0.5) * 0.12, 0.0, Z),
      new V3(tn * (1.05 + hash(i, 67) * 0.4) + (hash(i, 68) - 0.5) * 0.15, deep, Z),
    ];
    out.push({ pts, r: 0.012 + hash(i, 69) * 0.006 });
  }
  // Side roots running sideways inside the bund.
  for (let i = 0; i < 10; i++) {
    const s = i % 2 ? 1 : -1;
    const y0 = CREST - 0.12 - hash(i, 71) * 0.1;
    const reach = 0.45 + hash(i, 72) * 0.25;
    const pts = [new V3(s * 0.04, y0, Z), new V3(s * reach * 0.45, y0 - 0.1 - hash(i, 73) * 0.08, Z), new V3(s * reach * 0.8, y0 - 0.25 - hash(i, 74) * 0.12, Z), new V3(s * reach, y0 - 0.42 - hash(i, 75) * 0.12, Z)];
    out.push({ pts, r: 0.009 + hash(i, 76) * 0.004 });
  }
  // Fine rootlets off the main roots.
  for (let i = 0; i < 26; i++) {
    const m = out[(i * 7) % N].pts;
    const p = new THREE.CatmullRomCurve3(m).getPoint(0.45 + hash(i, 81) * 0.4);
    const s = hash(i, 82) > 0.5 ? 1 : -1;
    const l = 0.12 + hash(i, 83) * 0.14;
    out.push({ pts: [p.clone(), new V3(p.x + s * l * 0.6, p.y - l * 0.4, Z), new V3(p.x + s * l, p.y - l, Z)], r: 0.006 });
  }
  return out;
}
const TS = 24, RS = 5; // tube segments
function cutBund(scene, { water = 0.5 } = {}) {
  const M = mats();
  scene.background = sky("#4fa3f7", "#dff1ff");
  scene.fog = new THREE.Fog(0xdff1ff, 22, 70);
  lights(scene, { sun: [5, 8, 7], target: [0, 0.4, -1.5], color: 0xfff3dd, power: 2.4, hemi: [0xe8f4ff, 0x8a8070, 1.0], box: 5, env: 0.6 });
  // Ground block (cut at z = 0) and the bund on it.
  const gs = new THREE.Shape();
  gs.moveTo(-9, -3);
  gs.lineTo(9, -3);
  gs.lineTo(9, 0);
  gs.lineTo(-9, 0);
  gs.closePath();
  const gGeo = new THREE.ExtrudeGeometry(gs, { depth: 40, bevelEnabled: false });
  gGeo.translate(0, 0, -40);
  const groundB = mesh(gGeo, [M.soil, M.grass], false);
  groundB.receiveShadow = true;
  scene.add(groundB);
  const bs = new THREE.Shape();
  bs.moveTo(PROF[0][0], 0);
  for (let j = 1; j < PROF.length; j++) bs.lineTo(PROF[j][0], j === PROF.length - 1 ? 0 : PROF[j][1]);
  bs.closePath();
  const bGeo = new THREE.ExtrudeGeometry(bs, { depth: 40, bevelEnabled: false, curveSegments: 1 });
  bGeo.translate(0, 0, -40);
  const bund = mesh(bGeo, [M.soil, M.earthSide]);
  bund.position.y = 0.002;
  scene.add(bund);
  // Water on the -x side: a see-through box (front face shows the water in section) and a rippled top.
  const wBox = mesh(new THREE.BoxGeometry(1, 1, 40), M.secWater, false);
  scene.add(wBox);
  const wTop = mesh(new THREE.PlaneGeometry(1, 40), M.waterTop, false);
  wTop.rotation.x = -Math.PI / 2;
  scene.add(wTop);
  const setWater = (y) => {
    const x0 = -9, x1 = -0.4;
    wBox.scale.set(x1 - x0, Math.max(0.001, y), 1);
    wBox.position.set((x0 + x1) / 2, y / 2, -20 - 0.02);
    // The top stops where it meets the bund slope.
    const xe = PROF[0][0] + ((PROF[2][0] - PROF[0][0]) * y) / PROF[2][1];
    wTop.scale.set(xe - x0, 1, 1);
    wTop.position.set((x0 + xe) / 2, y + 0.003, -20 - 0.02);
  };
  setWater(water);
  // Fields on +x, a few far trees.
  paddies(scene, 1.5, 9, -26, -0.05);
  coconut(scene, 6.5, 0, -14, 2.6, 7);
  coconut(scene, 4.5, 0, -22, 2.4, 8);
  hut(scene, 5.5, 0, -18, 0.3);
  for (const [x, z, r] of [[-16, -44, 11], [10, -50, 14]]) {
    const h = mesh(cached("hill", () => new THREE.SphereGeometry(1, 28, 16)), M.hill, false);
    h.scale.set(r, r * 0.32, r);
    h.position.set(x, 0, z);
    scene.add(h);
  }
  cloud(scene, -5, 7, -26, 2.2, 21);
  cloud(scene, 6, 8, -32, 2.6, 23);
  const gv = grove(scene, SEC_PALMS);
  gv.all(1, 0);
  // The roots on the cut face.
  const roots = rootCurves().map(({ pts, r }) => {
    const geo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), TS, r, RS, false);
    const m = mesh(geo, M.root, false);
    m.receiveShadow = true;
    scene.add(m);
    return m;
  });
  return {
    grove: gv,
    setWater,
    /** Roots grow: u 0…1 (each root starts a little later than the one before). */
    roots(u) {
      roots.forEach((m, i) => {
        const v = clamp01(u * 1.6 - (i / roots.length) * 0.6);
        const segs = Math.round(ease(v) * TS);
        m.visible = segs > 0;
        m.geometry.setDrawRange(0, segs * RS * 6);
      });
    },
    flow(t) {
      M.waterTop.map.offset.set(t * 0.02, t * 0.01);
    },
  };
}

// ───────────── 1 + 16. Hook / outro: the cut bund, palms in a row, the roots on the cut face ─────────────
function hero(c, tl, mode) {
  const scene = new THREE.Scene();
  const R = cutBund(scene, { water: 0.55 });
  R.roots(1);
  const t0 = mode === "end" ? c.s(0) - 0.35 : 0;
  const keys = [
    { t: t0, p: [5.0, 2.9, 9.4], l: [-0.9, 1.6, -2.8] },
    { t: c.e(0) + 0.3, p: [4.4, 2.5, 8.4], l: [-0.8, 1.45, -2.5] },
  ];
  const P = new V3(0, 0.15, 0);
  return {
    scene,
    update(t) {
      glide(keys, t, 38);
      mats().root.color.set(0xf4dba6);
      R.flow(t);
      R.grove.all(1, t);
      const a = win(t, c.s(0) + 0.35, c.e(0) + 0.8, 0.3, 0.3);
      if (a < 0.003) return;
      ui.draw.push((X, tt) => ring(X, screen(P), 175, a, tt, 21));
    },
  };
}

// ───────────── 2. Why: mango? coconut? palmyra? on the bund ─────────────
function whyScene(c) {
  const scene = new THREE.Scene();
  const w = world(scene, { palms: [{ x: 0, y: CREST - 0.04, z: zc(0), h: 2.6, seed: 9 }], target: [0, 1, 0], box: 4 });
  w.water(0.5);
  const mg = mango(scene, -1.75, CREST - 0.05, zc(-1.75), 1.05);
  const co = coconut(scene, 1.75, CREST - 0.05, zc(1.75), 2.5, 6);
  const keys = [
    { t: c.s(0) - 0.4, p: [0.6, 2.8, 12.5], l: [0, 2.45, 0] },
    { t: c.e(0) + 0.4, p: [0.2, 2.6, 11.4], l: [0, 2.45, 0] },
  ];
  const T = [0.0, 0.2, 0.42].map((f) => at(c, 0, f));
  const PM = new V3(-1.75, 3.0, zc(-1.75)), PC = new V3(1.95, 3.55, zc(1.75)), PP = new V3(0, 4.0, 0);
  return {
    scene,
    update(t) {
      glide(keys, t, 38);
      w.flow(t);
      w.grove.all(1, t);
      ui.label("m", "மாமரம்", PM, win(t, T[0], c.e(0) + 0.4, 0.3, 0.2), "");
      ui.label("c", "தென்னை", PC, win(t, T[1], c.e(0) + 0.4, 0.3, 0.2), "cool");
      ui.label("p", "பனை", PP, win(t, T[2], c.e(0) + 0.4, 0.3, 0.2), "good");
      ui.draw.push((X) => {
        const pm = screen(new V3(-1.75, 1.9, zc(-1.75))), pc = screen(new V3(1.85, 2.3, zc(1.75)));
        cross(X, pm.x, pm.y, 120, win(t, at(c, 0, 0.18), c.e(0) + 0.4, 0.2, 0.2));
        cross(X, pc.x, pc.y, 120, win(t, at(c, 0, 0.38), c.e(0) + 0.4, 0.2, 0.2));
        bigText(X, "?", 540, 250, '210px "Pop"', "#ffd23c", win(t, at(c, 0, 0.62), c.e(0) + 0.4, 0.25, 0.2));
      });
    },
  };
}

// ───────────── 3–4. Build: an empty dip → earth heaped into a bund → rain water stays behind it ─────────────
function buildScene(c) {
  const scene = new THREE.Scene();
  const w = world(scene, { target: [0, 0.4, 0.5], box: 7 });
  const wk = person("Worker_Male", { height: 0.62, colors: { Skin: SKIN.brown, Shirt: 0xf2e4c8, Pants: 0x2b6cb0, Vest: 0xff8a1f, Hat: 0xf2e4c8 } });
  scene.add(wk.group);
  const tB0 = at(c, 0, 0.3), tB1 = at(c, 1, 0.4);
  const tW0 = at(c, 1, 0.45), tW1 = c.e(1);
  const keys = [
    { t: c.s(0) - 0.4, p: [6.0, 9.6, 15.0], l: [0, 0.0, -3.4] },
    { t: c.e(0), p: [5.5, 8.6, 13.6], l: [0, 0.0, -3.2] },
    { t: c.e(1) + 0.4, p: [4.8, 7.4, 12.2], l: [0, 0.2, -3.0] },
  ];
  return {
    scene,
    update(t) {
      glide(keys, t, 38);
      w.flow(t);
      // The bund rises from the middle out along its length.
      const span = tB1 - tB0;
      w.bund((x, j, y0) => {
        const d = Math.abs(x) / BX;
        const g = k(t, tB0 + d * span * 0.5, tB0 + d * span * 0.5 + span * 0.5);
        return Math.max(0.003, y0 * g);
      });
      w.water(lerp(0, 0.5, k(t, tW0, tW1)));
      // A worker carries earth toward the bund on line 3, then works there.
      const u = clamp01((t - (c.s(0) - 0.3)) / (tB0 - c.s(0) + 0.6));
      wk.group.position.set(lerp(2.6, 1.4, u), 0, lerp(4.2, 1.6, u));
      wk.group.rotation.y = Math.PI + 0.45;
      const walk = 1 - k(t, tB0, tB0 + 0.4);
      wk.blend([["Walk_Carry", t, walk], ["PickUp", 0.5 + 0.25 * Math.sin(t * 3), 1 - walk]]);
      ui.label("b", "மண் கரை", new V3(2.4, CREST + 0.1, zc(2.4)), win(t, at(c, 1, 0.3), c.e(1) + 0.4, 0.3, 0.2), "");
      ui.label("w", "மழைத்தண்ணி", new V3(-1.5, 0.5, -4.5), win(t, at(c, 1, 0.65), c.e(1) + 0.4, 0.3, 0.2), "cool");
      ui.label("here", "ஏரி இங்கே!", new V3(-1.2, 0.05, -3.2), win(t, at(c, 0, 0.15), c.e(0) + 0.2, 0.3, 0.2), "cool");
      ui.label("f", "வயல்", new V3(-2.6, 0.1, 3.4), win(t, at(c, 0, 0.3), c.e(0) + 0.2, 0.3, 0.2), "good");
      ui.draw.push((X) => tick(X, 540, 400, 120, win(t, at(c, 1, 0.85), c.e(1) + 0.4, 0.2, 0.2)));
    },
  };
}

// ───────────── 5–7. Breach: big rain, the tank fills, the water pushes, rain eats the earth, the bund breaks ─────────────
function breachScene(c) {
  const scene = new THREE.Scene();
  const w = world(scene, { target: [0, 0.4, 1], box: 6, rain: 260, breach: true });
  const tR0 = c.s(0) - 0.2, tL0 = at(c, 0, 0.2), tL1 = c.e(0);
  const tE0 = at(c, 1, 0.35), tE1 = c.e(1);
  const tB0 = at(c, 2, 0.12), tB1 = at(c, 2, 0.4), tF1 = c.e(2) + 0.4;
  const keys = [
    { t: c.s(0) - 0.4, p: [5.4, 4.4, 9.2], l: [0, 0.5, -0.6] },
    { t: c.e(0), p: [4.8, 3.6, 8.0], l: [0, 0.5, -0.3] },
    { t: c.e(1), p: [3.6, 2.6, 6.2], l: [0, 0.5, 0.2] },
    { t: c.e(2) + 0.5, p: [5.2, 4.6, 9.6], l: [0, 0.2, 1.6] },
  ];
  return {
    scene,
    update(t) {
      glide(keys, t, 38);
      w.flow(t);
      const rain = k(t, tR0, tR0 + 0.6) * (1 - 0.6 * k(t, tB1, tF1));
      w.rain(t, rain, 0, 0);
      const b = 0.2 * k(t, tE0, tE1) + 0.72 * k(t, tB0, tB1);
      const f = k(t, tB0 + 0.2, tF1);
      w.breach(t, b, f, win(t, tE0, tB1, 0.3, 0.2));
      w.water(lerp(0.5, 0.74, k(t, tL0, tL1)) - 0.34 * k(t, tB0, tF1));
      ui.label("full", "ஏரி நிறைய!", new V3(-2.5, 0.8, -4), win(t, at(c, 0, 0.5), c.e(0) + 0.3, 0.3, 0.2), "cool");
      ui.label("eat", "மண் கரையுது", new V3(0.5, 0.6, 0.8), win(t, at(c, 1, 0.5), c.e(1) + 0.2, 0.3, 0.2), "hot");
      ui.label("br", "உடைப்பு!", new V3(0, 0.45, 0.2), win(t, tB1, c.e(2) + 0.4, 0.3, 0.2), "hot");
      ui.label("fl", "வயல் எல்லாம் தண்ணி", new V3(2.6, 0.12, 4.2), win(t, at(c, 2, 0.6), c.e(2) + 0.4, 0.3, 0.2), "cool");
      ui.draw.push((X) => {
        // Line 6: the water pushes on the bund (arrows from the lake side).
        const pa = win(t, c.s(1), tB1, 0.3, 0.25);
        if (pa > 0.003)
          for (const x of [-1.6, 0, 1.6]) {
            const p = screen(new V3(x, 0.55, -2.6)), q = screen(new V3(x, 0.55, -1.0));
            arrow(X, p.x, p.y, Math.atan2(q.y - p.y, q.x - p.x), Math.max(90, Math.hypot(q.x - p.x, q.y - p.y)), pa, "#2f93e6", 28);
          }
        cross(X, 540, 400, 150, win(t, at(c, 2, 0.5), c.e(2) + 0.4, 0.2, 0.2));
      });
    },
  };
}

// ───────────── 8. Plant: the bund built again, palmyras grow along its crest ─────────────
function plantScene(c) {
  const scene = new THREE.Scene();
  const list = crestPalms();
  const w = world(scene, { palms: list, target: [0, 1, 0], box: 8 });
  w.water(0.5);
  const order = list.map((p, i) => i).sort((a, b) => Math.abs(list[a].x) - Math.abs(list[b].x));
  const rank = [];
  order.forEach((i, r) => (rank[i] = r));
  const keys = [
    { t: c.s(0) - 0.4, p: [6.8, 3.4, 9.5], l: [-0.6, 1.4, -0.4] },
    { t: c.e(0) + 0.4, p: [5.6, 3.0, 8.6], l: [-0.8, 1.6, -0.5] },
  ];
  const g0 = at(c, 0, 0.1), g1 = at(c, 0, 0.8);
  return {
    scene,
    update(t) {
      glide(keys, t, 38);
      w.flow(t);
      const step = (g1 - g0) / list.length;
      w.grove.all((i) => k(t, g0 + rank[i] * step * 0.55, g0 + rank[i] * step * 0.55 + (g1 - g0) * 0.5), t);
      ui.label("p", "பனைமரம்", new V3(0.7, 4.3, zc(0.7)), win(t, at(c, 0, 0.55), c.e(0) + 0.4, 0.3, 0.2), "good");
    },
  };
}

// ───────────── 9–10. Roots: the cut face, roots grow; they hold the earth like a net ─────────────
function rootsScene(c) {
  const M = mats();
  const scene = new THREE.Scene();
  const R = cutBund(scene, { water: 0.5 });
  const base = new THREE.Color(0xf4dba6), hot = new THREE.Color(0xffc23a);
  const keys = [
    { t: c.s(0) - 0.4, p: [3.4, 2.5, 6.2], l: [-0.3, 1.0, -1.6] },
    { t: at(c, 0, 0.55), p: [0.5, 0.95, 8.6], l: [0.0, 0.4, 0] },
    { t: c.e(1) + 0.4, p: [0.3, 0.8, 8.0], l: [0.0, 0.35, 0] },
  ];
  const tR0 = at(c, 0, 0.15), tR1 = c.e(0);
  const tN = at(c, 1, 0.2);
  return {
    scene,
    update(t) {
      glide(keys, t, 38);
      R.flow(t);
      R.grove.all(1, t);
      R.roots(k(t, tR0, tR1));
      const hl = win(t, tN, c.e(1) + 0.4, 0.5, 0.3);
      M.root.color.copy(base).lerp(hot, hl * 0.75);
      R.setWater(lerp(0.5, 0.62, k(t, at(c, 1, 0.45), c.e(1))));
      ui.label("cut", "உள்ளே", new V3(0.75, 0.55, 0), win(t, c.s(0) + 0.2, at(c, 0, 0.6), 0.3, 0.2), "");
      ui.label("r", "வேர்கள்", new V3(0.55, -0.25, 0), win(t, at(c, 0, 0.75), c.e(0) + 0.3, 0.3, 0.2), "");
      ui.label("net", "மண்ணை பிடிச்சுக்குது", new V3(-0.35, 0.1, 0), win(t, at(c, 1, 0.35), c.e(1) + 0.4, 0.3, 0.2), "good");
      ui.draw.push((X) => {
        const pa = win(t, at(c, 1, 0.45), c.e(1) + 0.4, 0.3, 0.2);
        if (pa > 0.003) {
          const p = screen(new V3(-1.9, 0.28, 0)), q = screen(new V3(-1.12, 0.28, 0));
          arrow(X, p.x, p.y, 0, Math.max(110, q.x - p.x), pa, "#2f93e6", 30);
        }
        tick(X, 540, 380, 120, win(t, at(c, 1, 0.75), c.e(1) + 0.4, 0.2, 0.2));
      });
    },
  };
}

// ───────────── 11. Hold: rain and full water again, the palm-lined bund stands ─────────────
function holdScene(c) {
  const scene = new THREE.Scene();
  const w = world(scene, { palms: crestPalms(), target: [0, 1, 0.5], box: 7, rain: 260 });
  const keys = [
    { t: c.s(0) - 0.4, p: [5.8, 4.4, 10.4], l: [0, 1.0, -0.4] },
    { t: c.e(0) + 0.4, p: [4.6, 3.6, 9.0], l: [0, 1.1, -0.2] },
  ];
  return {
    scene,
    update(t) {
      glide(keys, t, 38);
      w.flow(t);
      w.grove.all(1, t);
      w.rain(t, k(t, c.s(0) - 0.3, c.s(0) + 0.3), 0, 0);
      w.water(lerp(0.5, 0.74, k(t, c.s(0), at(c, 0, 0.5))));
      ui.label("ok", "கரை உறுதி!", new V3(0, CREST + 0.1, 0.2), win(t, at(c, 0, 0.6), c.e(0) + 0.4, 0.3, 0.2), "good");
      ui.draw.push((X) => {
        const pa = win(t, at(c, 0, 0.2), c.e(0) + 0.4, 0.3, 0.2);
        if (pa > 0.003)
          for (const x of [-1.6, 1.6]) {
            const p = screen(new V3(x, 0.6, -2.6)), q = screen(new V3(x, 0.6, -1.1));
            arrow(X, p.x, p.y, Math.atan2(q.y - p.y, q.x - p.x), Math.max(90, Math.hypot(q.x - p.x, q.y - p.y)), pa, "#2f93e6", 28);
          }
        tick(X, 540, 380, 130, win(t, at(c, 0, 0.7), c.e(0) + 0.4, 0.2, 0.2));
      });
    },
  };
}

// ───────────── 12–13. Gift: no daily watering, takes sun and drought; 100+ years; nungu, karupatti, leaves ─────────────
function giftScene(c) {
  const M = mats();
  const scene = new THREE.Scene();
  const w = world(scene, { palms: [{ x: 0, y: CREST - 0.04, z: 0, h: 2.6, seed: 12 }, { x: -1.6, y: CREST - 0.04, z: zc(-1.6), h: 2.4, seed: 13 }, { x: 1.6, y: CREST - 0.04, z: zc(1.6), h: 2.8, seed: 14 }], target: [0, 1, 1], box: 4 });
  w.water(0.5);
  // A watering can by the palm (line 12, crossed out).
  const can = new THREE.Group();
  const body = mesh(new THREE.CylinderGeometry(0.16, 0.18, 0.3, 24), M.can);
  body.position.y = 0.15;
  const spout = mesh(new THREE.CylinderGeometry(0.02, 0.03, 0.34, 10), M.can);
  spout.position.set(0.22, 0.26, 0);
  spout.rotation.z = -0.9;
  const handle = mesh(new THREE.TorusGeometry(0.1, 0.018, 8, 20, Math.PI), M.can);
  handle.position.set(-0.04, 0.3, 0);
  can.add(body, spout, handle);
  can.position.set(0.42, CREST - 0.01, 0.22);
  can.rotation.y = -0.4;
  const CAN_S = 1.7;
  scene.add(can);
  // Line 13: a mat with nungu, karupatti, a palm-leaf fan.
  const items = new THREE.Group();
  const matM = mesh(new THREE.BoxGeometry(1.9, 0.03, 0.9), M.mat);
  matM.position.y = 0.015;
  items.add(matM);
  const nungu = new THREE.Group();
  for (let i = 0; i < 3; i++) {
    const f = mesh(cached("nun", () => new THREE.SphereGeometry(0.12, 20, 14)), M.nungu);
    f.position.set(i * 0.2 - 0.2, 0.13, (i % 2) * 0.12);
    nungu.add(f);
  }
  const cut = mesh(new THREE.SphereGeometry(0.12, 20, 14, 0, Math.PI * 2, 0, Math.PI / 2), M.nungu);
  cut.position.set(0.05, 0.03, -0.2);
  nungu.add(cut);
  for (let i = 0; i < 3; i++) {
    const j = mesh(cached("jel", () => new THREE.SphereGeometry(0.045, 14, 10)), M.jelly);
    const a = (i / 3) * Math.PI * 2;
    j.position.set(0.05 + Math.cos(a) * 0.05, 0.13, -0.2 + Math.sin(a) * 0.05);
    nungu.add(j);
  }
  nungu.position.set(-0.6, 0.03, 0);
  items.add(nungu);
  const kar = new THREE.Group();
  for (let i = 0; i < 5; i++) {
    const b = mesh(cached("kar", () => new THREE.CylinderGeometry(0.08, 0.1, 0.09, 18)), M.karupatti);
    b.position.set(i < 3 ? (i - 1) * 0.2 : (i - 3.5) * 0.2, i < 3 ? 0.075 : 0.165, 0);
    kar.add(b);
  }
  kar.position.set(0.05, 0.03, 0.05);
  items.add(kar);
  const ola = mesh(new THREE.PlaneGeometry(0.62, 0.62).translate(0, 0.25, 0), M.ola);
  ola.position.set(0.62, 0.04, -0.05);
  ola.rotation.set(-0.35, 0, 0);
  items.add(ola);
  const olaStick = mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.32, 6), M.collar);
  olaStick.position.set(0.62, 0.05, 0.08);
  olaStick.rotation.x = 1.2;
  items.add(olaStick);
  items.position.set(0, 0, 2.35);
  scene.add(items);
  const keys = [
    { t: c.s(0) - 0.4, p: [1.8, 2.4, 9.4], l: [0, 2.05, 0.4] },
    { t: c.e(0), p: [1.4, 2.2, 8.6], l: [0, 1.9, 0.6] },
    { t: at(c, 1, 0.45), p: [0.4, 2.6, 7.4], l: [0, 0.5, 2.2] },
    { t: c.e(1) + 0.4, p: [0.3, 2.5, 7.1], l: [0, 0.45, 2.25] },
  ];
  const parts = [nungu, kar, ola];
  const T = [0.32, 0.5, 0.68].map((f) => at(c, 1, f));
  return {
    scene,
    update(t) {
      glide(keys, t, 38);
      w.flow(t);
      w.grove.all(1, t);
      const ca = k(t, c.s(0) - 0.2, at(c, 0, 0.2)) * (1 - k(t, c.e(0), c.e(0) + 0.4));
      can.visible = ca > 0.01;
      can.scale.setScalar(Math.max(0.001, ca * CAN_S));
      items.visible = t > c.s(1) - 0.4;
      parts.forEach((p, i) => {
        const u = k(t, T[i] - 0.3, T[i] + 0.1);
        p.visible = u > 0.01;
        p.scale.setScalar(Math.max(0.001, u));
      });
      olaStick.visible = ola.visible;
      ui.label("dry", "வெயில், வறட்சி தாங்கும்", new V3(-0.2, 2.4, 0.3), win(t, at(c, 0, 0.55), c.e(0) + 0.3, 0.3, 0.2), "good");
      ui.label("n", "நுங்கு", new V3(-0.6, 0.3, 2.35), win(t, T[0], c.e(1) + 0.4, 0.3, 0.2), "");
      ui.label("k", "கருப்பட்டி", new V3(0.05, 0.3, 2.4), win(t, T[1], c.e(1) + 0.4, 0.3, 0.2), "hot");
      ui.label("o", "ஓலை", new V3(0.66, 0.3, 2.4), win(t, T[2], c.e(1) + 0.4, 0.3, 0.2), "good");
      ui.draw.push((X) => {
        const cp = screen(new V3(0.42, CREST + 0.3, 0.22));
        cross(X, cp.x, cp.y, 110, win(t, at(c, 0, 0.3), c.e(0) + 0.2, 0.2, 0.2));
        // A flat toy sun (no glow).
        const sa = win(t, c.s(0) - 0.2, c.e(0) + 0.3, 0.3, 0.3);
        if (sa > 0.003) {
          X.save();
          X.globalAlpha = sa;
          X.translate(180, 250);
          X.fillStyle = "#ffcf2e";
          X.strokeStyle = "#f29a12";
          X.lineWidth = 8;
          for (let i = 0; i < 12; i++) {
            const a = (i / 12) * Math.PI * 2 + t * 0.2;
            X.beginPath();
            X.moveTo(Math.cos(a) * 82, Math.sin(a) * 82);
            X.lineTo(Math.cos(a) * 112, Math.sin(a) * 112);
            X.stroke();
          }
          X.beginPath();
          X.arc(0, 0, 66, 0, Math.PI * 2);
          X.fill();
          X.restore();
        }
        bigText(X, "100+", 540, 330, '150px "Pop"', "#ffd23c", win(t, c.s(1), c.e(1) + 0.4, 0.3, 0.2));
        bigText(X, "வருஷம்", 540, 430, '72px "Head"', "#ffffff", win(t, c.s(1), c.e(1) + 0.4, 0.3, 0.2));
      });
    },
  };
}

// ───────────── 14. Today: people sow palmyra seeds along a bund ─────────────
function todayScene(c) {
  const M = mats();
  const scene = new THREE.Scene();
  const old = [-4.9, -3.5, -2.1, 2.1, 3.5, 4.9];
  const sow = [-0.9, -0.45, 0, 0.45, 0.9];
  const list = crestPalms(old).concat(sow.map((x, i) => ({ x, y: CREST - 0.02, z: zc(x), h: 2.4, seed: 60 + i })));
  const w = world(scene, { palms: list, target: [0, 0.8, 0.3], box: 5 });
  w.water(0.5);
  const seeds = dots(scene, sow.length, M.seed, 0.07, 12);
  const kid = person("Casual_Female", { height: 0.52, colors: { Skin: SKIN.wheat, Shirt: 0xe2456a, Pants: 0x24324f, Hair: 0x1a1210 } });
  kid.group.position.set(0.28, CREST - 0.03, zc(0.28) + 0.2);
  kid.group.rotation.y = -0.5;
  scene.add(kid.group);
  const wk = person("Worker_Male", { height: 0.62, colors: { Skin: SKIN.brown, Shirt: 0xf2e4c8, Pants: 0x2b6cb0, Vest: 0x2a9d8f, Hat: 0xf2e4c8 } });
  wk.group.position.set(-0.62, CREST - 0.03, zc(-0.62) + 0.2);
  wk.group.rotation.y = 0.5;
  scene.add(wk.group);
  const keys = [
    { t: c.s(0) - 0.4, p: [1.0, 2.0, 6.0], l: [0, 1.15, 0] },
    { t: c.e(0) + 0.4, p: [0.7, 1.8, 5.3], l: [0, 1.1, 0] },
  ];
  const T = sow.map((x, i) => at(c, 0, 0.12 + i * 0.1));
  return {
    scene,
    update(t) {
      glide(keys, t, 38);
      w.flow(t);
      w.grove.all((i) => (i < old.length ? 1 : 0.12 * k(t, T[i - old.length] + 0.5, T[i - old.length] + 1.6)), t);
      sow.forEach((x, i) => {
        const u = k(t, T[i] - 0.4, T[i]);
        setDot(seeds, i, x, lerp(CREST + 0.6, CREST + 0.03, u), zc(x) + 0.05, u > 0.01 ? 1 : 1e-4, u > 0.01 ? 0.8 : 1e-4, u > 0.01 ? 1 : 1e-4);
      });
      seeds.instanceMatrix.needsUpdate = true;
      kid.pose("PickUp", 0.4 + 0.3 * Math.sin(t * 2.2));
      wk.pose("PickUp", 0.4 + 0.3 * Math.sin(t * 2.2 + 1.5));
      ui.label("s", "விதை", new V3(0.9, CREST + 0.08, zc(0.9)), win(t, at(c, 0, 0.3), c.e(0) + 0.4, 0.3, 0.2), "good");
      ui.draw.push((X) => {
        bigText(X, "1 கோடி", 540, 340, '120px "Head"', "#ffd23c", win(t, at(c, 0, 0.45), c.e(0) + 0.4, 0.3, 0.2));
        bigText(X, "பனை விதை", 540, 450, '72px "Head"', "#ffffff", win(t, at(c, 0, 0.45), c.e(0) + 0.4, 0.3, 0.2));
      });
    },
  };
}

// ───────────── 15. Name: the whole tank, palms all along its bund, the name tag ─────────────
function nameScene(c) {
  const scene = new THREE.Scene();
  const w = world(scene, { palms: crestPalms(), target: [0, 1, 0], box: 9 });
  w.water(0.5);
  const keys = [
    { t: c.s(0) - 0.4, p: [3.2, 6.5, 15.5], l: [0, 1.0, -1.5] },
    { t: c.e(0) + 0.4, p: [2.2, 5.6, 13.8], l: [0, 1.2, -1.2] },
  ];
  const tName = at(c, 0, 0.3);
  return {
    scene,
    update(t) {
      glide(keys, t, 38);
      w.flow(t);
      w.grove.all(1, t);
      ui.draw.push((X, tt) => {
        const a = win(t, tName, c.e(0) + 0.4, 0.3, 0.2);
        nameTag(X, "பனைமரம்", 540, 380, a, { font: '92px "Head"' });
        bigText(X, "தமிழ்நாட்டின் மாநில மரம்", 540, 540, '60px "Head"', "#ffffff", win(t, at(c, 0, 0.55), c.e(0) + 0.4, 0.3, 0.2));
        const p = screen(new V3(0.7, 3.6, zc(0.7)));
        sparkles(X, p.x, p.y, 200, a, tt, 8, 17);
      });
    },
  };
}

/** Thumbnail: the hook's cut bund, roots on the face, palms in a row. */
export const THUMB = {
  at: 1.6,
  y: 130,
  centerY: 520,
  lines: [
    { text: "ஏரிக்கரையில", kind: "ink", size: 96 },
    { text: "ஏன் <em>பனைமரம்?</em>", kind: "banner", size: 104 },
    { text: "வாங்க <em>பாக்கலாம்</em>", kind: "banner", size: 72, y: 0, color: "#0b1d4a", stroke: "#030a1f", tilt: 0.025 },
  ],
};

export const SCENES = {
  hook: (c, tl) => hero(c, tl, "start"),
  outro: (c, tl) => hero(c, tl, "end"),
  why: whyScene,
  build: buildScene,
  breach: breachScene,
  plant: plantScene,
  roots: rootsScene,
  hold: holdScene,
  gift: giftScene,
  today: todayScene,
  name: nameScene,
};
