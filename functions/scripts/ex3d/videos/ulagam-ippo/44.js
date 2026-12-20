/**
 * Ulagam Ippo 44 "Mamallapuram Rathas Top Down": the Pancha Rathas of Mamallapuram were not built from stacked
 * stones: each is carved out of ONE granite rock, starting at the top and working down.
 * Story: hook (a temple half out of its rock: the top is finished, the bottom is still rock) → the five rathas on
 * the sand, no stone stacked → each one a single rock → let's carve one: a granite hillock, the temple hidden
 * inside (x-ray) → mark the top, the roof first → down storey by storey → the uncut rock is the platform, no
 * scaffolding → chips fall down, away from the finished part → one wrong cut can't be undone → down to the
 * ground: done → Dharmaraja ratha, ~11 m, 3 storeys → elephant, lion, Nandi (monoliths too) → rough unfinished
 * base = the evidence (hedged) → Pallava king Mamalla, 1,300+ years (hedged) → "ratha" = chariot, never moved →
 * loops back to the hook.
 *
 * REAL look (kit/real.js): sunny sky for the carving, golden hour for the finished temple. The carving is done
 * with two clip planes: the temple shows only above the cut height yc, the rock only below it, and a cap
 * (the cut rock face, the carvers' platform) closes the rock at yc. 1 unit = 1 m. Temple front = +z.
 */
import { THREE, V3, ui, camera, renderer, W, H, clamp01, ease, lerp, k, win, fract, hash, glide, sprites, setSprite } from "/core.js";
import { loadReal, realSky, pbr, rbox, worldUV, ground, blob, loadPeople, person, SKIN } from "/kit/real.js";
import { cross, tick, arrow, sparkles, nameTag } from "/kit/icons.js";
import { mergeVertices } from "three/addons/utils/BufferGeometryUtils.js";

const SUNNY = "kloofendal_48d_partly_cloudy_puresky", GOLD = "qwantani_late_afternoon_puresky";

export async function preload() {
  await Promise.all([
    loadPeople(["Worker_Male", "Casual_Male"]),
    loadReal({ hdri: [SUNNY, GOLD], tex: ["rock_boulder_dry", "coast_sand_01", "bark_brown_02"] }),
  ]);
}

// ───────────── helpers ─────────────
const at = (c, i, f) => c.s(i) + (c.e(i) - c.s(i)) * f;
const screen = (v) => {
  const p = v.clone().project(camera);
  return { x: ((p.x + 1) / 2) * W, y: ((1 - p.y) / 2) * H };
};
function mesh(geo, mat, shadow = true) {
  const m = new THREE.Mesh(geo, mat);
  m.castShadow = m.receiveShadow = shadow;
  return m;
}
/** Big outlined text. */
function bigText(X, text, x, y, font, fill, a) {
  if (a < 0.003) return;
  X.save();
  X.globalAlpha = Math.min(1, a * 1.4);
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
/** A measuring line with end bars and a number. */
function dim(X, p, q, text, a, off = [-120, 24]) {
  if (a < 0.003) return;
  X.save();
  X.globalAlpha = Math.min(1, a * 1.4);
  const ang = Math.atan2(q.y - p.y, q.x - p.x);
  const nx = -Math.sin(ang) * 22, ny = Math.cos(ang) * 22;
  for (const [w, c] of [[12, "#14213d"], [6, "#ffffff"]]) {
    X.lineWidth = w;
    X.strokeStyle = c;
    X.lineCap = "round";
    X.beginPath();
    X.moveTo(p.x, p.y);
    X.lineTo(q.x, q.y);
    X.moveTo(p.x - nx, p.y - ny);
    X.lineTo(p.x + nx, p.y + ny);
    X.moveTo(q.x - nx, q.y - ny);
    X.lineTo(q.x + nx, q.y + ny);
    X.stroke();
  }
  X.restore();
  bigText(X, text, (p.x + q.x) / 2 + off[0], (p.y + q.y) / 2 + off[1], '72px "Pop"', "#ffd23c", a);
}
/** A red ring round a screen point. */
function ring(X, p, r, a) {
  if (a < 0.003) return;
  X.save();
  X.globalAlpha = Math.min(1, a * 1.4);
  X.lineWidth = 12;
  X.strokeStyle = "#ff2d20";
  X.shadowColor = "rgba(0,0,0,.35)";
  X.shadowBlur = 10;
  X.beginPath();
  X.arc(p.x, p.y, r * (0.75 + 0.25 * ease(a)), 0, Math.PI * 2);
  X.stroke();
  X.restore();
}

// ───────────── the two cut planes (shared by every material that is carved) ─────────────
// Temple materials keep y >= cut (CLIP_T), the rock keeps y <= cut (CLIP_R). Every update sets both.
const CLIP_T = new THREE.Plane(new V3(0, 1, 0), 100);
const CLIP_R = new THREE.Plane(new V3(0, -1, 0), 100);
function setCut(temple, rock = temple) {
  CLIP_T.constant = -temple;
  CLIP_R.constant = rock;
}

let MAT = null;
function mats() {
  if (MAT) return MAT;
  const clipT = { clippingPlanes: [CLIP_T], clipShadows: true };
  MAT = {
    // Weathered pink-grey granite of the rathas (one rock: no block joints anywhere).
    // Same photo as the hillock (it IS the same rock), finer and flatter: dressed granite.
    stone: pbr("rock_boulder_dry", { tile: 2.2, color: 0xf2dfcf, normalScale: 0.55, ...clipT }),
    stone2: pbr("rock_boulder_dry", { tile: 2.8, color: 0xe8d2bf, normalScale: 0.55, rotation: 0.7, ...clipT }),
    dark: pbr("rock_boulder_dry", { tile: 1.8, color: 0x9a8676, normalScale: 0.5, ...clipT }),
    // The raw hillock (the same granite, weathered), its fresh cut face, chips.
    hill: pbr("rock_boulder_dry", { tile: 4.0, color: 0xe0c8b4, side: THREE.DoubleSide, transparent: true, clippingPlanes: [CLIP_R], clipShadows: true }),
    cut: pbr("rock_boulder_dry", { tile: 1.6, color: 0xf4e4d6, normalScale: 0.8 }),
    chip: pbr("rock_boulder_dry", { tile: 0.8, color: 0xe2cdbb }),
    // Sculptures (never clipped).
    sculpt: pbr("rock_boulder_dry", { tile: 1.4, color: 0xf0dccb, normalScale: 0.5 }),
    rough: pbr("rock_boulder_dry", { tile: 2.2, color: 0xd4bca8 }),
    pole: pbr("bark_brown_02", { tile: 0.6, color: 0xfff0c0, transparent: true, depthWrite: false, emissive: 0x6a5a38 }),
  };
  return MAT;
}

// ───────────── geometry helpers ─────────────
/** A lathe (round) stone shape at real size; seg 8 + flat = octagonal faces. World UVs. */
function turned(profile, mat, seg = 32, flat = false, rot = 0) {
  let g = new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), seg);
  if (rot) g.rotateY(rot);
  if (flat) g = g.toNonIndexed();
  g.computeVertexNormals();
  worldUV(g);
  return mesh(g, mat);
}
/** A sphere-ish lump at real size (built scaled, so world UVs stay right). */
function lump(rx, ry, rz, mat, x, y, z, rot = [0, 0, 0]) {
  const g = new THREE.SphereGeometry(1, 28, 18);
  g.scale(rx, ry, rz);
  g.rotateX(rot[0]);
  g.rotateY(rot[1]);
  g.rotateZ(rot[2]);
  worldUV(g);
  const m = mesh(g, mat);
  m.position.set(x, y, z);
  return m;
}
function cyl(r0, r1, h, mat, x, y, z, seg = 16, rotZ = 0, rotX = 0) {
  const g = new THREE.CylinderGeometry(r0, r1, h, seg);
  if (rotZ) g.rotateZ(rotZ);
  if (rotX) g.rotateX(rotX);
  worldUV(g);
  const m = mesh(g, mat);
  m.position.set(x, y, z);
  return m;
}
/** A half-cylinder barrel vault along x (radius r, length L), flat side down at y. */
function vault(r, L, mat, x, y, z) {
  const g = new THREE.CylinderGeometry(r, r, L, 20, 1, false, 0, Math.PI);
  g.rotateZ(Math.PI / 2);
  worldUV(g);
  const m = mesh(g, mat);
  m.position.set(x, y, z);
  return m;
}
/** A horseshoe arch (kudu window) facing +z, standing at (x, y, z). */
function kudu(r, mat, x, y, z) {
  const g = new THREE.TorusGeometry(r, r * 0.28, 6, 14, Math.PI);
  worldUV(g);
  const m = mesh(g, mat, false);
  m.receiveShadow = true;
  m.position.set(x, y, z);
  return m;
}
/** An octagonal domed roof (Dravida sikhara) of radius R and height h. */
function octDome(R, h, mat) {
  return turned([[0, 0], [R * 0.92, 0], [R, h * 0.12], [R * 0.97, h * 0.38], [R * 0.8, h * 0.68], [R * 0.45, h * 0.92], [R * 0.12, h], [0, h]], mat, 8, true, Math.PI / 8);
}

// ───────────── the Dharmaraja-style vimana (also Arjuna, smaller) ─────────────
/**
 * Plinth, an open pillared ground storey with solid corner blocks, a kudu cornice, upper tiers each ringed by
 * a parapet of little shrines (kutas at the corners, barrel-roofed salas in the middle), an octagonal neck and
 * dome, and a stub of uncut rock on top (the finial was never carved). Origin = base centre.
 */
function vimana({ hb = 4.2, plinth = 0.9, storey = 3.3, tiers = [[2.9, 1.9], [2.0, 1.5]], griva = [1.15, 0.6], dome = [1.65, 1.35], kuta = 0.9 } = {}) {
  const M = mats();
  const g = new THREE.Group();
  const put = (m) => (g.add(m), m);
  let y = 0;
  const course = (w, h, mat, bevel = 0.04) => {
    put(rbox(w, h, w, mat, 0, y + h / 2, 0, null, { bevel, uvShift: [y * 1.3, y * 0.7] }));
    y += h;
  };
  course(2 * hb, plinth * 0.42, M.stone, 0.06);
  course(2 * hb - 0.35, plinth * 0.22, M.stone2, 0.08);
  course(2 * hb - 0.12, plinth * 0.36, M.stone, 0.06);
  // Ground storey: a recessed back wall, four corner blocks, two pillars + a beam on each side.
  const sh = hb - 0.3, y0 = y, Hs = storey, cb = Math.min(1.6, sh * 0.4);
  const pr = 0.2 * (sh / 3.9);
  put(rbox(2 * sh - 1.6, Hs, 2 * sh - 1.6, M.dark, 0, y0 + Hs / 2, 0));
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) put(rbox(cb, Hs, cb, M.stone, sx * (sh - cb / 2), y0 + Hs / 2, sz * (sh - cb / 2), null, { bevel: 0.05, uvShift: [sx, sz] }));
  const kudus = (half, yy, n, r) => {
    for (let s = 0; s < 4; s++) {
      const sg = new THREE.Group();
      for (let i = 0; i < n; i++) sg.add(kudu(r, M.stone, (i - (n - 1) / 2) * ((2 * half * 0.8) / n), yy, half + 0.02));
      sg.rotation.y = (s * Math.PI) / 2;
      g.add(sg);
    }
  };
  for (let s = 0; s < 4; s++) {
    const sg = new THREE.Group();
    const span = sh - cb;
    for (const px of [-span * 0.48, span * 0.48]) {
      sg.add(rbox(pr * 2.6, 0.5, pr * 2.6, M.stone, px, y0 + 0.25, sh - 0.4, null, { bevel: 0.04 }));
      sg.add(cyl(pr, pr * 1.05, Hs - 1.0, M.stone2, px, y0 + 0.5 + (Hs - 1.0) / 2, sh - 0.4, 8));
      sg.add(rbox(pr * 3.2, 0.22, pr * 2.4, M.stone, px, y0 + Hs - 0.61, sh - 0.4, null, { bevel: 0.05 }));
    }
    sg.add(rbox(2 * sh - 2 * cb + 0.1, 0.4, 0.62, M.stone, 0, y0 + Hs - 0.2, sh - 0.33, null, { bevel: 0.04 }));
    // Sculpted panels on the corner blocks (shallow niches).
    for (const sx of [-1, 1]) sg.add(rbox(cb * 0.56, Hs * 0.58, 0.08, M.dark, sx * (sh - cb / 2), y0 + Hs * 0.5, sh + 0.01, null, { bevel: 0.02 }));
    sg.rotation.y = (s * Math.PI) / 2;
    g.add(sg);
  }
  y = y0 + Hs;
  put(rbox(2 * sh + 0.5, 0.5, 2 * sh + 0.5, M.stone, 0, y + 0.25, 0, null, { bevel: 0.2 }));
  kudus(sh + 0.25, y + 0.12, 7, 0.2 * (sh / 3.9));
  y += 0.5;
  let prev = sh + 0.25;
  /** Parapet of little shrines round a roof edge at half-size `half`. */
  const hara = (half, yy, s, cornersOnly = false) => {
    for (const sx of [-1, 1])
      for (const sz of [-1, 1]) {
        const x = sx * (half - s / 2), z = sz * (half - s / 2);
        put(rbox(s, s * 0.62, s, M.stone, x, yy + s * 0.31, z, null, { bevel: 0.05 }));
        const d = octDome(s * 0.56, s * 0.55, M.stone2);
        d.position.set(x, yy + s * 0.62, z);
        put(d);
      }
    if (cornersOnly) return;
    const L = 2 * half - 2 * s - 0.5;
    if (L < 0.8) return;
    for (let side = 0; side < 4; side++) {
      const sg = new THREE.Group();
      sg.add(rbox(L, s * 0.62, s * 0.8, M.stone, 0, yy + s * 0.31, half - s * 0.4, null, { bevel: 0.05 }));
      sg.add(vault(s * 0.4, L, M.stone2, 0, yy + s * 0.62, half - s * 0.4));
      sg.add(kudu(s * 0.22, M.stone, 0, yy + s * 0.35, half + 0.01));
      sg.rotation.y = (side * Math.PI) / 2;
      g.add(sg);
    }
  };
  for (const [th, wh] of tiers) {
    hara(prev - 0.05, y, kuta);
    put(rbox(2 * th, wh, 2 * th, M.stone, 0, y + wh / 2, 0, null, { bevel: 0.04, uvShift: [y, 0.3] }));
    for (let s = 0; s < 4; s++) {
      const sg = new THREE.Group();
      for (const px of [-th * 0.75, -th * 0.35, th * 0.35, th * 0.75]) sg.add(rbox(0.2, wh * 0.92, 0.1, M.stone2, px, y + wh / 2, th + 0.03, null, { bevel: 0.03 }));
      sg.add(rbox(th * 0.45, wh * 0.6, 0.1, M.dark, 0, y + wh * 0.48, th + 0.02, null, { bevel: 0.02 }));
      sg.rotation.y = (s * Math.PI) / 2;
      g.add(sg);
    }
    y += wh;
    put(rbox(2 * th + 0.45, 0.35, 2 * th + 0.45, M.stone, 0, y + 0.175, 0, null, { bevel: 0.14 }));
    kudus(th + 0.22, y + 0.06, 5, 0.15);
    y += 0.35;
    prev = th + 0.22;
    kuta *= 0.85;
  }
  hara(prev - 0.05, y, kuta * 0.9, true);
  const neck = turned([[0, 0], [griva[0], 0], [griva[0], griva[1]], [0, griva[1]]], M.stone, 8, true, Math.PI / 8);
  neck.position.y = y;
  put(neck);
  y += griva[1];
  const d = octDome(dome[0], dome[1], M.stone);
  d.position.y = y;
  put(d);
  y += dome[1];
  // The uncut stub of rock where a finial was never carved.
  const stub = turned([[0, 0], [0.32, 0], [0.26, 0.18], [0.1, 0.28], [0, 0.29]], M.dark, 7, true);
  stub.position.y = y - 0.04;
  put(stub);
  g.userData.height = y + 0.25;
  return g;
}

/** Bhima ratha: a long hall with a pillared front, a parapet and a barrel (wagon) roof. */
function bhima() {
  const M = mats();
  const g = new THREE.Group();
  const put = (m) => (g.add(m), m);
  const L = 12.4, D = 6.6;
  put(rbox(L, 0.45, D, M.stone, 0, 0.225, 0, null, { bevel: 0.06 }));
  put(rbox(L - 0.3, 0.35, D - 0.3, M.stone2, 0, 0.625, 0, null, { bevel: 0.08 }));
  const y0 = 0.8, Hs = 3.0;
  put(rbox(L - 1.4, Hs, D - 2.2, M.dark, 0, y0 + Hs / 2, -0.2));
  for (const sx of [-1, 1]) put(rbox(1.2, Hs, D - 0.6, M.stone, sx * (L / 2 - 0.9), y0 + Hs / 2, 0, null, { bevel: 0.05 }));
  for (let i = 0; i < 6; i++) {
    const x = -L / 2 + 2.1 + i * ((L - 4.2) / 5);
    put(rbox(0.55, 0.5, 0.55, M.stone, x, y0 + 0.25, D / 2 - 0.55, null, { bevel: 0.04 }));
    put(cyl(0.2, 0.21, Hs - 0.95, M.stone2, x, y0 + 0.5 + (Hs - 0.95) / 2, D / 2 - 0.55, 8));
  }
  put(rbox(L - 1.4, 0.45, 0.7, M.stone, 0, y0 + Hs - 0.225, D / 2 - 0.5, null, { bevel: 0.04 }));
  let y = y0 + Hs;
  put(rbox(L + 0.3, 0.45, D + 0.3, M.stone, 0, y + 0.225, 0, null, { bevel: 0.18 }));
  y += 0.45;
  // Parapet: kutas at the corners, salas along the long sides.
  for (const sx of [-1, 1])
    for (const sz of [-1, 1]) {
      put(rbox(0.9, 0.56, 0.9, M.stone, sx * (L / 2 - 0.5), y + 0.28, sz * (D / 2 - 0.5), null, { bevel: 0.05 }));
      const d = octDome(0.5, 0.5, M.stone2);
      d.position.set(sx * (L / 2 - 0.5), y + 0.56, sz * (D / 2 - 0.5));
      put(d);
    }
  for (const sz of [-1, 1])
    for (const x of [-3.2, 0, 3.2]) {
      put(rbox(2.2, 0.56, 0.7, M.stone, x, y + 0.28, sz * (D / 2 - 0.45), null, { bevel: 0.05 }));
      put(vault(0.35, 2.2, M.stone2, x, y + 0.56, sz * (D / 2 - 0.45)));
    }
  put(rbox(L - 2.4, 1.3, D - 2.6, M.stone, 0, y + 0.65, 0, null, { bevel: 0.05 }));
  y += 1.3;
  put(rbox(L - 2.0, 0.3, D - 2.2, M.stone, 0, y + 0.15, 0, null, { bevel: 0.12 }));
  y += 0.3;
  put(vault(2.0, L - 2.6, M.stone, 0, y, 0));
  for (const sx of [-1, 1]) {
    const k2 = kudu(1.55, M.stone2, sx * ((L - 2.6) / 2 + 0.05), y + 0.05, 0);
    k2.rotation.y = Math.PI / 2;
    put(k2);
  }
  g.userData.height = y + 2.0;
  return g;
}

/** Draupadi ratha: a small square shrine with a curved four-sided roof like a thatched hut. */
function draupadi() {
  const M = mats();
  const g = new THREE.Group();
  const put = (m) => (g.add(m), m);
  put(rbox(4.0, 0.7, 4.0, M.stone, 0, 0.35, 0, null, { bevel: 0.06 }));
  put(rbox(3.2, 2.6, 3.2, M.stone, 0, 0.7 + 1.3, 0, null, { bevel: 0.04 }));
  put(rbox(1.0, 1.8, 0.1, M.dark, 0, 0.7 + 1.1, 1.6, null, { bevel: 0.02 }));
  for (const px of [-1.25, -0.75, 0.75, 1.25]) put(rbox(0.18, 2.4, 0.08, M.stone2, px, 0.7 + 1.25, 1.62, null, { bevel: 0.02 }));
  const roof = turned([[0, 0], [2.85, 0], [2.95, 0.18], [2.6, 0.9], [1.7, 1.75], [0.6, 2.25], [0, 2.35]], M.stone2, 4, true, Math.PI / 4);
  roof.position.y = 3.3;
  put(roof);
  const top = turned([[0, 0], [0.25, 0], [0.18, 0.3], [0, 0.32]], M.dark, 8, true);
  top.position.y = 5.6;
  put(top);
  return g;
}

/** Nakula-Sahadeva ratha: apsidal ("elephant's back"): straight front, round back, vaulted roof. */
function nakula() {
  const M = mats();
  const g = new THREE.Group();
  const put = (m) => (g.add(m), m);
  const Wd = 3.2, Lf = 2.4; // width; straight length in front of the apse centre (front = +z)
  const shape = (w, extra) => {
    const s = new THREE.Shape();
    const r = w / 2 + extra;
    s.moveTo(-r, Lf + extra);
    s.lineTo(r, Lf + extra);
    s.lineTo(r, 0);
    s.absarc(0, 0, r, 0, Math.PI, true);
    s.lineTo(-r, Lf + extra);
    return s;
  };
  const slab = (w, extra, h, y, mat) => {
    const geo = new THREE.ExtrudeGeometry(shape(w, extra), { depth: h, bevelEnabled: true, bevelThickness: 0.04, bevelSize: 0.04, bevelSegments: 2, curveSegments: 20 });
    geo.rotateX(Math.PI / 2);
    geo.translate(0, y + h, 0);
    worldUV(geo);
    return put(mesh(geo, mat));
  };
  slab(Wd, 0.3, 0.6, 0, M.stone);
  slab(Wd, 0, 2.3, 0.6, M.stone);
  put(rbox(1.0, 1.6, 0.1, M.dark, 0, 1.45, Lf + 0.02, null, { bevel: 0.02 }));
  slab(Wd, 0.3, 0.35, 2.9, M.stone2);
  slab(Wd - 0.7, 0, 0.8, 3.25, M.stone);
  // Roof: a barrel along z over the straight part, a quarter dome over the apse.
  const r = (Wd - 0.7) / 2 + 0.1;
  const v = new THREE.CylinderGeometry(r, r, Lf, 20, 1, false, -Math.PI / 2, Math.PI);
  v.rotateX(Math.PI / 2);
  v.translate(0, 4.05, Lf / 2);
  worldUV(v);
  put(mesh(v, M.stone2));
  const ap = new THREE.SphereGeometry(r, 24, 12, Math.PI / 2, Math.PI, 0, Math.PI / 2);
  ap.translate(0, 4.05, 0);
  worldUV(ap);
  put(mesh(ap, M.stone2));
  const k2 = kudu(r * 0.95, M.stone, 0, 4.05, Lf + 0.03);
  put(k2);
  return g;
}

// ───────────── sculptures (separate monoliths) ─────────────
/** A standing elephant (life size, ~2.6 m), facing +x, on a rough base. */
function elephant() {
  const M = mats(), S = M.sculpt;
  const g = new THREE.Group();
  g.add(rbox(4.4, 0.3, 2.0, M.rough, 0.2, 0.15, 0, null, { bevel: 0.08 }));
  g.add(lump(1.75, 0.95, 0.85, S, 0, 1.95, 0));
  g.add(lump(0.9, 0.7, 0.8, S, -0.75, 1.85, 0));
  for (const [x, z] of [[1.0, 0.45], [1.0, -0.45], [-1.05, 0.45], [-1.05, -0.45]]) g.add(cyl(0.34, 0.37, 1.6, S, x, 1.05, z, 18));
  g.add(lump(0.6, 0.72, 0.58, S, 1.6, 2.2, 0));
  for (const sz of [-1, 1]) g.add(lump(0.08, 0.6, 0.48, S, 1.32, 2.2, sz * 0.5, [0, sz * 0.25, 0]));
  const curve = new THREE.CatmullRomCurve3([new V3(1.95, 2.0, 0), new V3(2.15, 1.45, 0), new V3(2.1, 0.9, 0), new V3(2.22, 0.42, 0)]);
  const tg = new THREE.TubeGeometry(curve, 24, 0.17, 12, false);
  worldUV(tg);
  g.add(mesh(tg, S));
  g.add(cyl(0.04, 0.06, 0.9, S, -1.62, 1.6, 0, 8, -0.25));
  return g;
}
/** A seated lion (~2 m with its pedestal), facing +x. */
function lion() {
  const M = mats(), S = M.sculpt;
  const g = new THREE.Group();
  g.add(rbox(1.3, 0.55, 1.0, M.rough, 0, 0.275, 0, null, { bevel: 0.06 }));
  g.add(lump(0.42, 0.62, 0.36, S, -0.05, 1.12, 0, [0, 0, -0.35]));
  for (const sz of [-1, 1]) {
    g.add(lump(0.32, 0.26, 0.17, S, -0.25, 0.8, sz * 0.2));
    g.add(cyl(0.085, 0.1, 0.75, S, 0.3, 0.92, sz * 0.15, 10));
  }
  g.add(lump(0.4, 0.42, 0.4, S, 0.12, 1.62, 0));
  g.add(lump(0.25, 0.26, 0.24, S, 0.34, 1.62, 0));
  g.add(lump(0.12, 0.1, 0.13, S, 0.55, 1.55, 0));
  return g;
}
/** A recumbent Nandi bull (~1.6 m), facing +x. */
function nandi() {
  const M = mats(), S = M.sculpt;
  const g = new THREE.Group();
  g.add(rbox(2.6, 0.3, 1.3, M.rough, 0.1, 0.15, 0, null, { bevel: 0.06 }));
  g.add(lump(1.0, 0.5, 0.55, S, 0, 0.8, 0));
  g.add(lump(0.32, 0.3, 0.3, S, 0.5, 1.22, 0));
  g.add(lump(0.3, 0.3, 0.26, S, 1.0, 1.2, 0, [0, 0, -0.5]));
  g.add(lump(0.17, 0.15, 0.17, S, 1.2, 0.98, 0));
  for (const sz of [-1, 1]) {
    g.add(cyl(0.03, 0.05, 0.3, S, 1.0, 1.52, sz * 0.12, 8, 0, sz * 0.4));
    g.add(lump(0.35, 0.12, 0.13, S, 0.75, 0.42, sz * 0.32));
  }
  return g;
}

// ───────────── the granite hillock ─────────────
const TOP = 13.5;
/** The hillock's radius (along the axes) at height y: steep sides, a rounded top. */
const rAt = (y) => (y < 5 ? 6.0 - 0.06 * y : 5.7 * Math.sqrt(Math.max(0, 1 - ((y - 5) / 8.5) ** 2)));
/** A soft-cornered plan (superellipse n = 2.6): roomy enough for the square temple, not a box. */
const SQN = 2.6;
const sq = (th) => Math.pow(Math.abs(Math.cos(th)) ** SQN + Math.abs(Math.sin(th)) ** SQN, -1 / SQN);
/** Arc length up the rock's profile (for even texture scale on the sides and the dome). */
const PROF_S = (() => {
  const n = 400, out = [0];
  for (let i = 1; i <= n; i++) {
    const y0 = -0.6 + ((TOP + 0.6) * (i - 1)) / n, y1 = -0.6 + ((TOP + 0.6) * i) / n;
    out.push(out[i - 1] + Math.hypot(y1 - y0, rAt(Math.min(y1, TOP)) - rAt(Math.min(y0, TOP))));
  }
  return (y) => {
    const f = clamp01((y + 0.6) / (TOP + 0.6)) * n, i = Math.min(n - 1, Math.floor(f));
    return lerp(out[i], out[i + 1], f - i);
  };
})();
/** Deterministic bumps on the rock surface (metres, outward). */
const bump = (x, y, z) => 0.11 * Math.sin(1.3 * x + 0.7 * z + 2.1 * y) + 0.07 * Math.sin(2.9 * z - 1.7 * x + 0.9 * y + 1.3) + 0.045 * Math.sin(5.1 * x + 4.3 * y - 3.7 * z) + 0.025 * Math.sin(9.7 * y + 8.1 * x - 7.3 * z);
/** A point on the rock at height y, direction th (x = sin, z = cos). */
function rockR(th, y) {
  const r0 = rAt(y) * sq(th);
  const x0 = Math.sin(th) * r0, z0 = Math.cos(th) * r0;
  return r0 + bump(x0, y, z0) * Math.min(1, rAt(y) / 2);
}
let HILL = null;
function hillGeo() {
  if (HILL) return HILL;
  const prof = [];
  for (let i = 0; i <= 70; i++) {
    const y = -0.6 + (TOP + 0.6) * (i / 70) ** 0.9;
    prof.push(new THREE.Vector2(rAt(Math.min(y, TOP)), y));
  }
  let g = new THREE.LatheGeometry(prof, 120);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const th = Math.atan2(x, z);
    const r = rockR(th, y);
    p.setXYZ(i, Math.sin(th) * r, y, Math.cos(th) * r);
  }
  g.deleteAttribute("uv");
  g.deleteAttribute("normal");
  g = mergeVertices(g, 1e-4);
  g.computeVertexNormals();
  // Lathe-style UVs in metres (round = arc length, up = profile length): no box-projection seams.
  const q = g.attributes.position, uv = new Float32Array(q.count * 2);
  for (let i = 0; i < q.count; i++) {
    const x = q.getX(i), y = q.getY(i), z = q.getZ(i);
    uv[i * 2] = Math.atan2(x, z) * Math.max(0.3, rAt(Math.min(y, TOP)));
    uv[i * 2 + 1] = PROF_S(y);
  }
  g.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
  HILL = g;
  return g;
}
/** The cut face at height yc: a fan that follows the rock's outline exactly (updated per frame). */
function capMesh() {
  const N = 120;
  const pos = new Float32Array((N + 1) * 3), uv = new Float32Array((N + 1) * 2), nor = new Float32Array((N + 1) * 3);
  const idx = [];
  for (let i = 0; i < N; i++) idx.push(0, 1 + i, 1 + ((i + 1) % N));
  for (let i = 0; i <= N; i++) nor[i * 3 + 1] = 1;
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  g.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
  g.setAttribute("normal", new THREE.BufferAttribute(nor, 3));
  g.setIndex(idx);
  const m = mesh(g, mats().cut, false);
  m.receiveShadow = true;
  m.frustumCulled = false;
  return {
    mesh: m,
    set(yc) {
      m.visible = yc > 0.02 && yc < TOP - 0.05;
      if (!m.visible) return;
      for (let i = 0; i <= N; i++) {
        let x = 0, z = 0;
        if (i > 0) {
          const th = ((i - 1) / N) * Math.PI * 2;
          const r = rockR(th, yc) - 0.015;
          x = Math.sin(th) * r;
          z = Math.cos(th) * r;
        }
        pos[i * 3] = x;
        pos[i * 3 + 1] = yc + 0.004;
        pos[i * 3 + 2] = z;
        uv[i * 2] = x;
        uv[i * 2 + 1] = z;
      }
      g.attributes.position.needsUpdate = true;
      g.attributes.uv.needsUpdate = true;
    },
  };
}

/** The temple's half-width in a height band (from its own meshes): where the carvers can stand. */
function extents(group) {
  group.updateMatrixWorld(true);
  const boxes = [];
  group.traverse((o) => o.isMesh && boxes.push(new THREE.Box3().setFromObject(o)));
  return (y0, y1) => {
    let m = 0.5;
    for (const b of boxes) if (b.max.y > y0 && b.min.y < y1) m = Math.max(m, Math.abs(b.min.x), Math.abs(b.max.x), Math.abs(b.min.z), Math.abs(b.max.z));
    return m;
  };
}

const WORKER = { Skin: SKIN.brown, Shirt: 0xe8e0cc, Pants: 0xe8e0cc, Vest: 0xd9cfb8, Hat: 0xefe8d8, Hair: 0x161010 };

/**
 * The carving set: sand, the hillock with the temple inside, the cut face, chip piles, two carvers, falling
 * chips, dust, and a ghost bamboo scaffold (line 8). Returns handles; set(t, yc, o) poses everything.
 */
function carveSet(scene, { hdri = SUNNY, sunFrom = [-0.9, 1] } = {}) {
  renderer.localClippingEnabled = true;
  const M = mats();
  realSky(scene, { hdri, sunFrom, target: [0, 5, 0], box: 13, fog: 0.004 });
  ground(scene, "coast_sand_01", { tile: 2.6, color: 0xe2d2bc, fade: [45, 110] });
  const temple = vimana();
  scene.add(temple);
  const ext = extents(temple);
  const hill = mesh(hillGeo(), M.hill);
  scene.add(hill);
  const cap = capMesh();
  scene.add(cap.mesh);
  blob(scene, 0, 0, 15, 15, 0.45);
  // Chip piles round the foot of the rock (grow as the work goes on).
  const NC = 90;
  const cg = new THREE.DodecahedronGeometry(1, 0);
  worldUV(cg);
  const chips = new THREE.InstancedMesh(cg, M.chip, NC);
  chips.castShadow = chips.receiveShadow = true;
  chips.frustumCulled = false;
  scene.add(chips);
  const mtx = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), sv = new V3(), pv = new V3();
  const chipAt = (i, x, y, z, s, rx) => {
    e.set(rx, rx * 1.7, rx * 0.6);
    q.setFromEuler(e);
    sv.set(s, s * 0.7, s * 0.9);
    pv.set(x, y, z);
    mtx.compose(pv, q, sv);
    chips.setMatrixAt(i, mtx);
  };
  // Falling chips (line 9).
  const NF = 12;
  const fall = new THREE.InstancedMesh(cg, M.chip, NF);
  fall.castShadow = true;
  fall.frustumCulled = false;
  scene.add(fall);
  // Carvers.
  const men = [0, 1].map(() => {
    const p = person("Worker_Male", { height: 1.65, colors: WORKER });
    scene.add(p.group);
    return p;
  });
  const dust = sprites(scene, 10, { color: 0xe6d8c6 });
  // Ghost bamboo scaffold (what you'd need building bottom-up).
  const scaf = new THREE.Group();
  const HS = 4.75;
  const addPole = (x0, y0, z0, x1, y1, z1) => {
    const a = new V3(x0, y0, z0), b = new V3(x1, y1, z1);
    const len = a.distanceTo(b);
    const m = mesh(new THREE.CylinderGeometry(0.045, 0.05, len, 8), M.pole, false);
    m.position.copy(a).add(b).multiplyScalar(0.5);
    m.quaternion.setFromUnitVectors(new V3(0, 1, 0), b.clone().sub(a).normalize());
    scaf.add(m);
  };
  for (const u of [-1, -0.33, 0.33, 1]) {
    addPole(u * HS, 0, HS, u * HS, 11.8, HS);
    addPole(u * HS, 0, -HS, u * HS, 11.8, -HS);
    if (Math.abs(u) < 1) {
      addPole(HS, 0, u * HS, HS, 11.8, u * HS);
      addPole(-HS, 0, u * HS, -HS, 11.8, u * HS);
    }
  }
  for (const yy of [2.2, 4.6, 7.0, 9.4, 11.4]) {
    addPole(-HS, yy, HS, HS, yy, HS);
    addPole(-HS, yy, -HS, HS, yy, -HS);
    addPole(HS, yy, -HS, HS, yy, HS);
    addPole(-HS, yy, -HS, -HS, yy, HS);
  }
  scene.add(scaf);
  return {
    temple, ext,
    /**
     * yc = cut height; o: { xray 0–1, prog 0–1 (chip piles), men 0/1, work (chiselling), fallA (line 9), scaf 0–1 }.
     */
    set(t, yc, o = {}) {
      const xray = o.xray ?? 0;
      setCut(xray > 0.001 ? -100 : yc, xray > 0.001 ? TOP + 1 : yc);
      M.hill.opacity = 1 - 0.62 * xray;
      M.hill.depthWrite = xray < 0.001;
      hill.castShadow = xray < 0.001;
      hill.visible = yc > 0.01 || xray > 0.001;
      cap.set(xray > 0.001 ? TOP + 1 : yc);
      // Chip piles.
      const prog = o.prog ?? clamp01(1 - yc / TOP);
      for (let i = 0; i < NC; i++) {
        const th = hash(i, 1) * Math.PI * 2;
        const rr = rAt(0) * sq(th) + 0.2 + hash(i, 2) ** 1.6 * 3.2;
        const on = prog > hash(i, 3) * 0.95;
        const s = on ? 0.12 + hash(i, 4) * 0.32 : 0.0001;
        chipAt(i, Math.sin(th) * rr, s * 0.35, Math.cos(th) * rr, s, hash(i, 5) * 6);
      }
      chips.instanceMatrix.needsUpdate = true;
      // Falling chips from the cut edge.
      const fa = o.fallA ?? 0;
      for (let i = 0; i < NF; i++) {
        const u = fract(t * 0.55 + hash(i, 7));
        const th = -0.9 + hash(i, 8) * 1.8;
        const r0 = rockR(th, yc) - 0.2, r1 = r0 + 1.0 + hash(i, 9) * 1.6;
        const y = Math.max(0.1, yc + 0.3 + 0.6 * u - 1.0 * (yc + 0.6) * u * u);
        const r = lerp(r0, r1, u);
        const s = fa > 0.01 && yc > 0.3 ? 0.13 + hash(i, 10) * 0.15 : 0.0001;
        e.set(t * 3 + i, t * 2, i);
        q.setFromEuler(e);
        sv.set(s, s * 0.7, s * 0.9);
        pv.set(Math.sin(th) * r, y, Math.cos(th) * r);
        mtx.compose(pv, q, sv);
        fall.setMatrixAt(i, mtx);
      }
      fall.instanceMatrix.needsUpdate = true;
      // Carvers on the cut face: one in front, one on the left side, just outside the temple.
      const on = (o.men ?? 1) > 0.5 && yc > 0.4 && yc < TOP - 0.3 && xray < 0.001;
      const half = ext(yc, yc + 1.8);
      const spots = [[0, 1], [-1, 0.35]];
      men.forEach((p, i) => {
        p.group.visible = on;
        if (!on) return;
        const [dx, dz] = spots[i];
        const th = Math.atan2(dx, dz);
        const rr = rockR(th, yc) * 0.97;
        const d = Math.min(rr - 0.25, half + 1.1);
        p.group.position.set(Math.sin(th) * d, yc, Math.cos(th) * d);
        p.group.rotation.y = th + Math.PI;
        if (o.work) p.blend([["PickUp", 0.55 + 0.22 * Math.sin(t * 4.2 + i * 1.7), 0.85], ["Idle", t, 0.15]]);
        else p.pose("Idle", t + i);
      });
      dust.forEach((s, i) => {
        const p = men[i % 2].group.position;
        const u = fract(t * 0.7 + hash(i, 11));
        const a = on && o.work ? 0.55 * Math.sin(u * Math.PI) : 0;
        const th = Math.atan2(p.x, p.z);
        setSprite(s, p.x - Math.sin(th) * 0.55 + (hash(i, 12) - 0.5) * 0.5, yc + 0.4 + u * 0.9, p.z - Math.cos(th) * 0.55, 0.3 + u * 0.6, a);
      });
      const sa = o.scaf ?? 0;
      scaf.visible = sa > 0.003;
      M.pole.opacity = 0.85 * sa;
    },
  };
}

// ───────────── 1 + 17. Hero: the temple half out of its rock ─────────────
const HOOK_YC = 3.9;
function hero(c, tl, mode) {
  const scene = new THREE.Scene();
  const set = carveSet(scene);
  const t0 = mode === "end" ? c.s(0) - 0.35 : 0;
  const keys = [
    { t: t0, p: [15.5, 2.6, 30], l: [0, 6.9, 0] },
    { t: c.e(0) + 0.6, p: [13.5, 2.9, 27], l: [0, 6.7, 0] },
  ];
  const top = new V3(0, 10.9, 0), cutP = new V3(0, HOOK_YC + 0.2, 0);
  return {
    scene,
    update(t) {
      glide(keys, t, 38);
      set.set(t, HOOK_YC, { prog: 0.7, work: true });
      // After the hook words fade: a down arrow beside the temple, top → cut.
      const a = win(t, c.s(0) + 2.3, c.e(0) + 0.8, 0.3, 0.3);
      if (a < 0.003) return;
      ui.draw.push((X) => {
        const p = screen(top), q = screen(cutP);
        const x = Math.min(930, Math.max(p.x, q.x) + 300);
        arrow(X, x, p.y + 20, Math.PI / 2, Math.max(150, q.y - p.y - 40), a, "#ffd23c", 34);
      });
    },
  };
}

// ───────────── the five rathas on the sand (lines 2–3, and 15–16 at golden hour) ─────────────
const POS = {
  dharma: new V3(6, 0, 0),
  bhima: new V3(-5.5, 0, 0.4),
  arjuna: new V3(-15.2, 0, 0.6),
  draupadi: new V3(-21.6, 0, 0.6),
  nakula: new V3(-9.5, 0, -12),
  elephant: new V3(-4.6, 0, -12.6),
  lion: new V3(-18.6, 0, 4.2),
  nandi: new V3(-15.2, 0, -5.4),
};
function siteSet(scene, hdri, sunFrom) {
  renderer.localClippingEnabled = true;
  const M = mats();
  realSky(scene, { hdri, sunFrom, target: [-6, 3, -3], box: 22, fog: 0.004 });
  ground(scene, "coast_sand_01", { tile: 2.6, color: 0xe2d2bc, fade: [55, 130] });
  const add = (g, p, ry = 0) => {
    g.position.copy(p);
    g.rotation.y = ry;
    scene.add(g);
    return g;
  };
  const d = add(vimana(), POS.dharma);
  add(bhima(), POS.bhima);
  // Arjuna and Draupadi share one plinth.
  scene.add(rbox(13.0, 0.35, 6.4, M.stone, (POS.arjuna.x + POS.draupadi.x) / 2, 0.175, 0.6, null, { bevel: 0.06 }));
  const ar = add(vimana({ hb: 2.6, plinth: 0.7, storey: 2.6, tiers: [[1.6, 1.25]], griva: [0.75, 0.4], dome: [1.1, 0.95], kuta: 0.7 }), POS.arjuna.clone().setY(0.35));
  add(draupadi(), POS.draupadi.clone().setY(0.35));
  add(nakula(), POS.nakula, Math.PI / 2);
  add(elephant(), POS.elephant, Math.PI);
  add(lion(), POS.lion, -Math.PI / 2 + 0.3);
  add(nandi(), POS.nandi, -Math.PI / 2);
  for (const [x, z, w, dd] of [[6, 0, 11, 11], [-5.5, 0.4, 15, 9], [-18.4, 0.6, 15, 8.5], [-9.5, -12, 7, 8], [-4.6, -12.6, 5.5, 3]]) blob(scene, x, z, w, dd, 0.4);
  return { dharma: d, arjuna: ar };
}

function site(c) {
  const scene = new THREE.Scene();
  siteSet(scene, SUNNY, [-0.7, 1]);
  const keys = [
    { t: c.s(0) - 0.4, p: [36, 16, 13], l: [-9, 1.5, -2] },
    { t: at(c, 0, 0.42), p: [33, 13, 15], l: [-6, 2.0, -2] },
    { t: at(c, 0, 0.82), p: [26, 3.4, 29], l: [5.8, 5.6, 0] },
    { t: c.e(1) + 0.4, p: [25, 3.1, 28], l: [5.8, 5.6, 0] },
  ];
  // Fake block joints drawn over Dharmaraja (line 2: "not stacked"), then the outline of one rock (line 3).
  const D = POS.dharma;
  const corners = [new V3(D.x - 4.2, 0.1, D.z + 4.2), new V3(D.x + 4.2, 0.1, D.z + 4.2), new V3(D.x + 4.2, 0.1, D.z - 4.2)];
  return {
    scene,
    update(t) {
      glide(keys, t, 38);
      setCut(-100, -100);
      const aJ = win(t, at(c, 0, 0.45), c.e(0) + 0.25, 0.25, 0.25);
      const aX = win(t, at(c, 0, 0.62), c.e(0) + 0.25, 0.2, 0.25);
      ui.label("dh", "தர்மராஜ ரதம்", new V3(D.x, 11.2, D.z), win(t, at(c, 0, 0.1), at(c, 0, 0.55), 0.25, 0.2), "");
      ui.label("bh", "பீம ரதம்", new V3(POS.bhima.x, 7.9, POS.bhima.z), win(t, at(c, 0, 0.15), at(c, 0, 0.55), 0.25, 0.2), "cool");
      ui.draw.push((X) => {
        if (aJ > 0.003) {
          // Stacked-block lines (the idea we are ruling out).
          X.save();
          X.globalAlpha = Math.min(1, aJ * 1.2) * 0.9;
          X.strokeStyle = "#ffffff";
          X.lineWidth = 5;
          X.setLineDash([18, 12]);
          for (let j = 1; j < 9; j++) {
            const y = j * 1.15;
            const half = y < 4.6 ? 4.0 : y < 7 ? 2.9 : 2.0;
            const p = screen(new V3(D.x - half, y, D.z + half)), q = screen(new V3(D.x + half, y, D.z + half)), r = screen(new V3(D.x + half, y, D.z - half));
            X.beginPath();
            X.moveTo(p.x, p.y);
            X.lineTo(q.x, q.y);
            X.lineTo(r.x, r.y);
            X.stroke();
          }
          X.restore();
          cross(X, 540, 470, 170, aX);
        }
        // Line 3: one rock: a yellow outline of the whole temple + "ஒரே பாறை".
        const a3 = win(t, at(c, 1, 0.2), c.e(1) + 0.4, 0.3, 0.25);
        if (a3 > 0.003) {
          const pts = [...corners, new V3(D.x + 4.2, 4.7, D.z - 4.2), new V3(D.x + 1.7, 10.9, D.z - 1.7), new V3(D.x - 1.7, 10.9, D.z + 1.7), new V3(D.x - 4.2, 4.7, D.z + 4.2)].map(screen);
          X.save();
          X.globalAlpha = Math.min(1, a3 * 1.3);
          X.lineJoin = "round";
          for (const [w, col] of [[16, "rgba(20,33,61,.7)"], [8, "#ffd23c"]]) {
            X.lineWidth = w;
            X.strokeStyle = col;
            X.beginPath();
            pts.forEach((p, i) => (i ? X.lineTo(p.x, p.y) : X.moveTo(p.x, p.y)));
            X.closePath();
            X.stroke();
          }
          X.restore();
          tick(X, 540, 420, 130, win(t, at(c, 1, 0.5), c.e(1) + 0.4, 0.15, 0.25));
          nameTag(X, "ஒரே பாறை!", 540, 610, win(t, at(c, 1, 0.45), c.e(1) + 0.4, 0.2, 0.25));
        }
      });
    },
  };
}

// ───────────── 4–11. Carve: hillock → x-ray → mark the top → roof → down → platform → chips → mistake → done ─────────────
function carve(c) {
  const scene = new THREE.Scene();
  const set = carveSet(scene);
  // Cut height over time.
  const Y = [
    [at(c, 2, 0.35), TOP],
    [c.e(2), 9.2],
    [at(c, 3, 0.1), 9.2],
    [c.e(3), 4.6],
    [at(c, 4, 0.2), 4.6],
    [at(c, 4, 0.9), HOOK_YC],
    [at(c, 5, 0.05), HOOK_YC],
    [c.e(5), 2.3],
    [at(c, 7, 0.05), 2.3],
    [at(c, 7, 0.8), 0],
  ];
  const ycAt = (t) => {
    if (t <= Y[0][0]) return Y[0][1];
    for (let i = 1; i < Y.length; i++) if (t <= Y[i][0]) return lerp(Y[i - 1][1], Y[i][1], ease((t - Y[i - 1][0]) / (Y[i][0] - Y[i - 1][0])));
    return Y[Y.length - 1][1];
  };
  const keys = [
    { t: c.s(0) - 0.4, p: [21, 3.2, 38], l: [0, 6.2, 0] },
    { t: c.e(0), p: [18, 3.4, 33], l: [0, 6.4, 0] },
    { t: c.e(1), p: [14.5, 4.2, 28], l: [0, 6.4, 0] },
    { t: at(c, 2, 0.5), p: [13, 14.5, 26], l: [0, 9.6, 0] },
    { t: c.e(2), p: [12.5, 14, 25], l: [0, 9.4, 0] },
    { t: c.e(3), p: [15, 7.5, 27], l: [0, 6.2, 0] },
    { t: at(c, 4, 0.5), p: [15, 8.0, 25], l: [0, 6.6, 1] },
    { t: c.e(4), p: [14.5, 7.8, 24.5], l: [0, 6.4, 1] },
    { t: at(c, 5, 0.4), p: [14.5, 3.6, 22], l: [0, 3.8, 1] },
    { t: c.e(5), p: [14, 3.4, 21], l: [0, 3.5, 1] },
    { t: at(c, 6, 0.5), p: [5.2, 2.6, 12.5], l: [2.2, 2.4, 3.5] },
    { t: c.e(6), p: [5.0, 2.5, 12.0], l: [2.2, 2.4, 3.5] },
    { t: c.e(7) + 0.5, p: [17, 2.2, 31], l: [0, 6.0, 0] },
  ];
  const tops = new V3(0, 10.95, 0);
  const crackP = new V3(3.0, 2.6, 3.92);
  return {
    scene,
    update(t) {
      glide(keys, t, 38);
      const yc = ycAt(t);
      const xray = win(t, at(c, 1, 0.2), at(c, 2, 0.15), 0.45, 0.4);
      const working = (t > at(c, 2, 0.35) && t < at(c, 7, 0.8));
      set.set(t, yc, {
        xray,
        work: working && !(t > c.s(6) && t < c.e(6)),
        men: t > at(c, 2, 0.3) ? 1 : 0,
        fallA: t > c.s(5) && t < c.e(5) + 0.2 ? 1 : 0,
        scaf: win(t, at(c, 4, 0.45), c.e(4) + 0.2, 0.3, 0.3),
      });
      // Labels.
      ui.label("rock", "கருங்கல் பாறை", new V3(-2.5, 9.5, 3.5), win(t, at(c, 0, 0.35), at(c, 1, 0.25), 0.25, 0.2), "");
      ui.label("in", "கோயில் உள்ள!", new V3(0, 7.5, 3), win(t, at(c, 1, 0.45), at(c, 2, 0.1), 0.25, 0.2), "good");
      ui.label("top", "உச்சி", tops, win(t, at(c, 2, 0.1), at(c, 2, 0.55), 0.2, 0.2), "hot");
      ui.label("roof", "கூரை முதல்ல", new V3(0, 10.4, 1.4), win(t, at(c, 2, 0.7), c.e(2) + 0.2, 0.25, 0.2), "good");
      ui.label("plat", "வெட்டாத பாறை = மேடை", new V3(-3.6, yc + 0.05, 3.4), win(t, at(c, 4, 0.05), at(c, 4, 0.5), 0.25, 0.2), "good");
      ui.label("scaf", "சாரம்?", new V3(4.75, 11.6, 4.75), win(t, at(c, 4, 0.5), c.e(4) + 0.2, 0.25, 0.2), "hot");
      ui.label("chips", "உடைச்ச கல்", new V3(2.5, 0.4, 7.6), win(t, at(c, 5, 0.3), c.e(5) + 0.2, 0.25, 0.2), "");
      ui.draw.push((X, tt) => {
        // Line 6: a ring on the top point.
        const p = screen(tops);
        ring(X, p, 110, win(t, at(c, 2, 0.05), at(c, 2, 0.5), 0.2, 0.2));
        // Line 7: down arrow along the right side.
        const ad = win(t, c.s(3), c.e(3) + 0.2, 0.25, 0.25);
        if (ad > 0.003) {
          const a0 = screen(new V3(5.5, 10, 2)), a1 = screen(new V3(5.5, 4.8, 2));
          arrow(X, Math.min(940, a0.x + 40), a0.y, Math.PI / 2, Math.max(160, a1.y - a0.y), ad, "#ffd23c", 34);
        }
        // Line 8: no scaffolding (cross), the rock as the floor (tick).
        cross(X, 540, 430, 150, win(t, at(c, 4, 0.6), c.e(4) + 0.2, 0.15, 0.25));
        // Line 9: the finished top is safe.
        tick(X, 540, 430, 130, win(t, at(c, 5, 0.55), c.e(5) + 0.2, 0.15, 0.25));
        // Line 10: a crack on a corner block + a cross.
        const ac = win(t, at(c, 6, 0.3), c.e(6) + 0.2, 0.15, 0.25);
        if (ac > 0.003) {
          const q = screen(crackP);
          X.save();
          X.globalAlpha = Math.min(1, ac * 1.4);
          X.lineJoin = "round";
          const pts = [[0, -150], [26, -95], [-18, -50], [30, 0], [-12, 55], [22, 110], [0, 160]];
          for (const [w, col] of [[16, "#14213d"], [8, "#ff2d20"]]) {
            X.lineWidth = w;
            X.strokeStyle = col;
            X.beginPath();
            pts.slice(0, 1 + Math.round(6 * clamp01(ac * 1.5))).forEach(([dx, dy], i) => (i ? X.lineTo(q.x + dx, q.y + dy) : X.moveTo(q.x + dx, q.y + dy)));
            X.stroke();
          }
          X.restore();
          cross(X, 540, 430, 150, win(t, at(c, 6, 0.55), c.e(6) + 0.2, 0.15, 0.25));
        }
        // Line 11: done.
        const a11 = win(t, at(c, 7, 0.75), c.e(7) + 0.6, 0.2, 0.3);
        if (a11 > 0.003) {
          tick(X, 540, 420, 140, a11);
          const m = screen(new V3(0, 5.5, 0));
          sparkles(X, m.x, m.y, 330, a11, tt, 9, 5);
        }
      });
    },
  };
}

// ───────────── 12. Real size: Dharmaraja at golden hour, a man for scale, 11 m, 3 storeys ─────────────
function real(c) {
  const scene = new THREE.Scene();
  renderer.localClippingEnabled = true;
  realSky(scene, { hdri: GOLD, sunFrom: [-1, 0.55], target: [0, 5, 0], box: 10, fog: 0.004 });
  ground(scene, "coast_sand_01", { tile: 2.6, color: 0xe2d2bc, fade: [45, 110] });
  scene.add(vimana());
  blob(scene, 0, 0, 11, 11, 0.45);
  const man = person("Casual_Male", { height: 1.7, colors: { Skin: SKIN.brown, Shirt: 0xf2efe6, Pants: 0x3a4a6a, Hair: 0x161010 } });
  man.group.position.set(3.4, 0, 6.6);
  man.group.rotation.y = -0.5;
  scene.add(man.group);
  const keys = [
    { t: c.s(0) - 0.4, p: [15, 1.7, 36], l: [0, 5.6, 0] },
    { t: c.e(0) + 0.5, p: [13.5, 1.65, 33], l: [0, 5.6, 0] },
  ];
  return {
    scene,
    update(t) {
      glide(keys, t, 38);
      setCut(-100, -100);
      man.pose("Idle", t);
      ui.label("man", "1.7 m", new V3(3.4, 1.8, 6.6), win(t, at(c, 0, 0.45), c.e(0) + 0.4, 0.25, 0.2), "cool");
      ui.draw.push((X) => {
        const a = win(t, at(c, 0, 0.25), c.e(0) + 0.4, 0.3, 0.25);
        dim(X, screen(new V3(-4.5, 0, 4.6)), screen(new V3(-4.5, 10.95, 4.6)), "11 m", a, [115, -60]);
        const as = win(t, at(c, 0, 0.6), c.e(0) + 0.4, 0.25, 0.25);
        [[2.5, "1"], [5.9, "2"], [7.9, "3"]].forEach(([y, s], i) => {
          const p = screen(new V3(4.4, y, 4.4));
          bigText(X, s, Math.min(960, p.x + 70), p.y + 26, '84px "Pop"', "#ffffff", win(t, at(c, 0, 0.6 + i * 0.08), c.e(0) + 0.4, 0.2, 0.25));
        });
        if (as > 0.003) bigText(X, "மாடி", 830, 440, '72px "Head"', "#ffd23c", as);
      });
    },
  };
}

// ───────────── 13. Animals: elephant, lion, Nandi ─────────────
function animals(c) {
  const scene = new THREE.Scene();
  renderer.localClippingEnabled = true;
  realSky(scene, { hdri: GOLD, sunFrom: [-1, 0.7], target: [0, 1.5, -2.5], box: 9.5, fog: 0.004 });
  ground(scene, "coast_sand_01", { tile: 2.6, color: 0xe2d2bc, fade: [35, 90] });
  // The Nakula-Sahadeva ratha behind, the elephant beside it (as at the site), the lion and Nandi in front.
  const nk = nakula();
  nk.position.set(1.6, 0, -6.5);
  nk.rotation.y = -Math.PI / 2;
  scene.add(nk);
  const el = elephant();
  el.position.set(-3.6, 0, -3.2);
  el.rotation.y = 0.48;
  scene.add(el);
  const li = lion();
  li.position.set(3.6, 0, 0.4);
  li.rotation.y = -0.9;
  scene.add(li);
  const nd = nandi();
  nd.position.set(-0.4, 0, 2.6);
  nd.rotation.y = 0.48;
  scene.add(nd);
  blob(scene, -3.4, -3.2, 5.5, 3.5, 0.45);
  blob(scene, 3.6, 0.4, 1.8, 1.8, 0.45);
  blob(scene, -0.4, 2.6, 3.2, 2.0, 0.45);
  blob(scene, 1.6, -6.5, 6, 6, 0.4);
  const keys = [
    { t: c.s(0) - 0.4, p: [9.5, 3.2, 21], l: [-0.2, 2.0, -1.5] },
    { t: c.e(0) + 0.5, p: [8.0, 2.8, 19], l: [-0.2, 1.9, -1.5] },
  ];
  return {
    scene,
    update(t) {
      glide(keys, t, 38);
      setCut(-100, -100);
      ui.label("el", "யானை", new V3(-3.6, 3.0, -3.2), win(t, at(c, 0, 0.08), c.e(0) + 0.4, 0.25, 0.2), "");
      ui.label("li", "சிங்கம்", new V3(3.6, 2.1, 0.4), win(t, at(c, 0, 0.2), c.e(0) + 0.4, 0.25, 0.2), "cool");
      ui.label("nd", "நந்தி", new V3(0.5, 1.1, 2.9), win(t, at(c, 0, 0.32), c.e(0) + 0.4, 0.25, 0.2), "good");
      ui.draw.push((X) => nameTag(X, "ஒரே கல் சிலை", 540, 330, win(t, at(c, 0, 0.6), c.e(0) + 0.4, 0.2, 0.25)));
    },
  };
}

// ───────────── 14. Base: the rough, unfinished bottom (cut stopped at 0.8 m) ─────────────
function base(c) {
  const scene = new THREE.Scene();
  const set = carveSet(scene, { hdri: GOLD, sunFrom: [-1, 0.6] });
  const keys = [
    { t: c.s(0) - 0.4, p: [10.5, 2.2, 15.5], l: [1.5, 1.6, 3.0] },
    { t: c.e(0) + 0.5, p: [8.6, 1.7, 13.0], l: [1.8, 1.3, 3.2] },
  ];
  return {
    scene,
    update(t) {
      glide(keys, t, 38);
      set.set(t, 0.85, { prog: 1, men: 0 });
      ui.label("rough", "கரடுமுரடு", new V3(3.0, 0.9, 5.0), win(t, at(c, 0, 0.15), c.e(0) + 0.4, 0.25, 0.2), "hot");
      ui.label("fine", "முடிச்சது", new V3(-1.2, 4.2, 4.0), win(t, at(c, 0, 0.35), c.e(0) + 0.4, 0.25, 0.2), "good");
    },
  };
}

// ───────────── 15–16. Name: the group at golden hour; Mamalla, 1,300+ years; "ratha" = chariot, never moved ─────────────
function name(c) {
  const scene = new THREE.Scene();
  siteSet(scene, GOLD, [-1, 0.5]);
  const keys = [
    { t: c.s(0) - 0.4, p: [-30, 2.4, 26], l: [-6, 4.0, -1] },
    { t: c.e(0), p: [-24, 2.2, 22], l: [-3, 4.2, -1] },
    { t: at(c, 1, 0.4), p: [16, 1.8, 18], l: [5, 3.0, 0] },
    { t: c.e(1) + 0.4, p: [15, 1.7, 17], l: [5, 3.0, 0] },
  ];
  const wheelP = new V3(POS.dharma.x + 2.6, 1.4, POS.dharma.z + 4.4);
  return {
    scene,
    update(t) {
      glide(keys, t, 38);
      setCut(-100, -100);
      ui.draw.push((X, tt) => {
        bigText(X, "கி.பி. 7-ஆம் நூற்றாண்டு", 540, 400, '86px "Cap"', "#ffffff", win(t, at(c, 0, 0.1), c.e(0) + 0.2, 0.25, 0.25));
        bigText(X, "1,300+ வருஷம்", 540, 540, '110px "Pop"', "#ffd23c", win(t, at(c, 0, 0.55), c.e(0) + 0.2, 0.25, 0.25));
        const an = win(t, at(c, 1, 0.28), c.e(1) + 0.4, 0.2, 0.25);
        nameTag(X, "ரதம் = தேர்", 540, 400, an, { font: '96px "Head"' });
        // A ghost wheel at the temple's foot, crossed out: it never moved.
        const aw = win(t, at(c, 1, 0.55), c.e(1) + 0.4, 0.2, 0.25);
        if (aw > 0.003) {
          const p = screen(wheelP);
          X.save();
          X.globalAlpha = Math.min(1, aw * 1.3) * 0.95;
          X.strokeStyle = "#ffffff";
          X.lineWidth = 10;
          X.setLineDash([20, 12]);
          X.beginPath();
          X.arc(p.x, p.y, 105, 0, Math.PI * 2);
          X.stroke();
          X.setLineDash([]);
          X.lineWidth = 7;
          for (let i = 0; i < 8; i++) {
            const a = (i / 8) * Math.PI * 2;
            X.beginPath();
            X.moveTo(p.x, p.y);
            X.lineTo(p.x + Math.cos(a) * 100, p.y + Math.sin(a) * 100);
            X.stroke();
          }
          X.restore();
          cross(X, p.x, p.y, 210, win(t, at(c, 1, 0.68), c.e(1) + 0.4, 0.15, 0.25));
        }
        sparkles(X, 540, 400, 300, an, tt, 7, 9);
      });
    },
  };
}

/** Thumbnail: the hook frame (the temple half out of its rock). */
export const THUMB = {
  at: 1.4,
  y: 130,
  centerY: 400,
  lines: [
    { text: "மேல இருந்து கீழ", kind: "ink", size: 92 },
    { text: "<em>செதுக்கின</em> கோயில்!", kind: "banner", size: 96 },
    { text: "வாங்க <em>பாக்கலாம்</em>", kind: "banner", size: 72, y: 0, color: "#0b1d4a", stroke: "#030a1f", tilt: 0.025 },
  ],
};

export const SCENES = {
  hook: (c, tl) => hero(c, tl, "start"),
  site,
  carve,
  real,
  animals,
  base,
  name,
  outro: (c, tl) => hero(c, tl, "end"),
};
