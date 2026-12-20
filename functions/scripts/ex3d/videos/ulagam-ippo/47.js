/**
 * Ulagam Ippo 47 "Periya Kovil How Built": how the Thanjavur Big Temple (Brihadisvara, Rajaraja Chola I,
 * finished 1010 CE) got a ~60 m granite tower without cranes. Build-it story, REAL look (kit/real.js):
 * hook (finished temple, golden hour) → the delta plain, no rock hill → granite needed → blocks hauled
 * ~50 km on log rollers by elephants and people (hedged) → plinth + walls → no mortar, blocks lock →
 * 13 tiers, smaller as they rise → cut away: hollow inside, lighter → how to lift? no crane → a long
 * earth ramp (~6 km, from "Sarapallam", hedged) → the 80-tonne top stone hauled up (hedged; some say
 * it is several pieces) → ramp removed: the tower, ~200 ft → its name → 1,000 years, UNESCO → loop.
 * 1 unit = 1 m. The vimana stands at the origin, its front (east, mandapa, Nandi) towards +z.
 */
import { THREE, V3, ui, camera, W, H, clamp01, ease, lerp, k, win, hash, glide } from "/core.js";
import { loadReal, realSky, pbr, metal, METAL, rbox, worldUV, ground, blob, rope } from "/kit/real.js";
import { cross, tick, arrow, sparkles, nameTag } from "/kit/icons.js";

const SUNNY = "kloofendal_48d_partly_cloudy_puresky", GOLD = "qwantani_late_afternoon_puresky";

export async function preload() {
  await loadReal({
    hdri: [SUNNY, GOLD],
    tex: ["sandstone_blocks_05", "rock_01", "granite_tile_04", "brown_mud_dry", "leafy_grass", "raw_wooden_floor_01", "bark_brown_02", "palm_tree_bark", "hessian_230", "granite_wall"],
  });
}

// ───────────── helpers ─────────────
const at = (c, i, f) => c.s(i) + (c.e(i) - c.s(i)) * f;
const screen = (v) => {
  const p = v.clone().project(camera);
  return { x: ((p.x + 1) / 2) * W, y: ((1 - p.y) / 2) * H };
};
/** glide with a far camera (the set is ~500 m deep). */
function cam(keys, t, fov) {
  camera.far = 2000;
  camera.near = 0.3;
  glide(keys, t, fov);
}
const std = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.8, metalness: 0, ...o });
function mesh(geo, mat, parent, x = 0, y = 0, z = 0, shadow = true) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.castShadow = m.receiveShadow = shadow;
  if (parent) parent.add(m);
  return m;
}
/** A dark pill with white text (2D), centred at x, y. */
function pill(X, text, x, y, a, { bg = "rgba(11,29,74,0.88)", size = 54, ink = "#fff" } = {}) {
  if (a < 0.01) return;
  X.save();
  X.globalAlpha = clamp01(a);
  X.font = `700 ${size}px "Cap"`;
  const w = X.measureText(text).width + size * 1.1, h = size * 1.55;
  X.fillStyle = bg;
  X.beginPath();
  X.roundRect(x - w / 2, y - h / 2, w, h, h / 2);
  X.fill();
  X.fillStyle = ink;
  X.textAlign = "center";
  X.textBaseline = "middle";
  X.fillText(text, x, y + size * 0.05);
  X.restore();
}

let MAT = null;
function mats() {
  if (MAT) return MAT;
  MAT = {
    blocks: pbr("sandstone_blocks_05", { tile: 3.6, color: 0xb9ae9e }),
    smooth: pbr("rock_01", { tile: 2.6, color: 0xc4baab }),
    niche: pbr("rock_01", { tile: 2, color: 0x6a645b }),
    rough: pbr("granite_wall", { tile: 1.6, color: 0xb4aea6 }),
    raw: pbr("rock_01", { tile: 1.1, color: 0xc2b9ad }),
    paving: pbr("granite_tile_04", { tile: 3, color: 0xcfc6b8 }),
    mud: pbr("brown_mud_dry", { tile: 4, color: 0xa8957c, side: THREE.DoubleSide }),
    planks: pbr("raw_wooden_floor_01", { tile: 1.2 }),
    bark: pbr("bark_brown_02", { repeat: [2, 1] }),
    palm: pbr("palm_tree_bark", { repeat: [1, 6] }),
    frond: pbr("hessian_230", { repeat: [1, 4], color: 0x5e7a2c, side: THREE.DoubleSide }),
    ele: pbr("brown_mud_dry", { repeat: [5, 3], color: 0xc4beb6 }),
    nandi: pbr("rock_01", { repeat: [3, 3], color: 0x45403b, roughness: 0.55 }),
    gold: metal(METAL.gold, { roughness: 0.3 }),
    brass: metal(METAL.brass, { roughness: 0.35 }),
    ivory: std(0xe6dcc4, { roughness: 0.5 }),
    cloth: std(0xd8cfbb),
    skin: std(0x5e3a24, { roughness: 0.7 }),
    saffron: std(0x8e1f1a),
    domeSide: pbr("rock_01", { tile: 2.6, color: 0xc4baab, side: THREE.DoubleSide }),
  };
  return MAT;
}

// ───────────── the temple ─────────────
const PL = 3.2, WALL = 13.5, TY = PL + WALL; // plinth top, wall top (tiers start)
const NT = 13, TH = 2.55;
const tierW = (i) => lerp(27.5, 10, i / (NT - 1));
const TOP = TY + NT * TH; // top of the 13th tier
const CAP_H = 1.2;
const NECK = 1.8;
const DOME_Y = TOP + CAP_H + NECK;
const HEIGHT = DOME_Y + 4.4 + 3.2; // ≈ 60.5 m

function latheGeo(points, seg, phiStart = 0, phiLen = Math.PI * 2) {
  const g = new THREE.LatheGeometry(points.map(([r, y]) => new THREE.Vector2(r, y)), seg, phiStart, phiLen);
  const n = g.toNonIndexed();
  n.computeVertexNormals();
  return worldUV(n);
}
/** Merges plain geometries (position + normal only). */
function mergeGeos(list) {
  const pos = [], nor = [];
  for (const g0 of list) {
    const g = g0.index ? g0.toNonIndexed() : g0;
    g.computeVertexNormals();
    pos.push(...g.attributes.position.array);
    nor.push(...g.attributes.normal.array);
  }
  const m = new THREE.BufferGeometry();
  m.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  m.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
  return m;
}
const GEO = {};
function geos() {
  if (GEO.ok) return GEO;
  GEO.ok = true;
  GEO.neck = latheGeo([[0, 0], [3.4, 0], [3.4, 1.5], [3.75, NECK], [0, NECK]], 8);
  const DP = [[0, 0], [4.3, 0], [4.6, 0.45], [4.45, 1.5], [3.9, 2.7], [2.7, 3.7], [1.3, 4.25], [0, 4.4]];
  GEO.wedges = [];
  for (let j = 0; j < 8; j++) GEO.wedges.push(latheGeo(DP, 1, (j * Math.PI) / 4 + Math.PI / 8, Math.PI / 4));
  const kg = new THREE.LatheGeometry([[0.001, 0], [0.95, 0], [1.25, 0.5], [1.05, 1.25], [0.45, 1.65], [0.6, 2.05], [0.18, 3.0], [0.001, 3.2]].map(([r, y]) => new THREE.Vector2(r, y)), 32);
  GEO.kal = worldUV(kg);
  GEO.kuta = [];
  GEO.roofX = [];
  GEO.roofZ = [];
  for (let i = 0; i < NT; i++) {
    const s = lerp(1.5, 0.85, i / (NT - 1));
    GEO.kuta.push(latheGeo([[0, 0], [0.82 * s, 0], [0.86 * s, 0.14 * s], [0.6 * s, 0.5 * s], [0.14 * s, 0.78 * s], [0, 0.82 * s]], 8));
    const r = new THREE.CylinderGeometry(0.62 * s, 0.62 * s, 3.4 * s, 12, 1, false, 0, Math.PI);
    r.rotateZ(Math.PI / 2);
    GEO.roofX.push(worldUV(r.toNonIndexed()));
    const rz = r.clone();
    rz.rotateY(Math.PI / 2);
    GEO.roofZ.push(worldUV(rz.toNonIndexed()));
  }
  // simple people (dhoti, torso, head), feet at 0
  GEO.legs = new THREE.CylinderGeometry(0.16, 0.22, 0.85, 8).translate(0, 0.425, 0);
  {
    const t = new THREE.CylinderGeometry(0.21, 0.15, 0.62, 8).translate(0, 1.16, 0);
    const parts = [t];
    for (const s of [-1, 1]) {
      const a = new THREE.CylinderGeometry(0.055, 0.045, 0.66, 6).translate(0, -0.33, 0);
      a.rotateZ(s * 0.12);
      a.rotateX(-0.35);
      a.translate(0, 1.44, s * 0.25);
      parts.push(a);
    }
    GEO.torso = mergeGeos(parts);
  }
  GEO.head = new THREE.SphereGeometry(0.12, 10, 8).translate(0, 1.6, 0);
  GEO.turban = new THREE.CylinderGeometry(0.14, 0.13, 0.1, 10).translate(0, 1.7, 0);
  return GEO;
}

/** The temple. opts: { mandapa } (the finished front hall + Nandi pavilion). Returns handles to animate. */
function temple(parent, { mandapa = false } = {}) {
  const M = mats(), G = geos();
  const g = new THREE.Group();
  parent.add(g);
  const front = []; // pieces on the +z side (hidden for the cut-away)
  const plinth = [];
  let y = 0;
  for (const [w, h, mat, bev] of [[34, 1.0, M.blocks, 0.05], [33, 0.5, M.smooth, 0.05], [32.2, 0.6, M.smooth, 0.22], [33, 0.4, M.smooth, 0.05], [32, 0.7, M.blocks, 0.05]]) {
    plinth.push(rbox(w, h, w, mat, 0, y + h / 2, 0, g, { bevel: bev, uvShift: [y * 0.7, y * 0.3] }));
    y += h;
  }
  // Hollow walls in 4 courses (4 slabs each).
  const courses = [];
  const CH = WALL / 4;
  for (let q = 0; q < 4; q++) {
    const cy = PL + CH * q + CH / 2, sh = [q * 0.37, q * 0.21];
    const f = rbox(30, CH, 3, M.blocks, 0, cy, 13.5, g, { bevel: 0.04, uvShift: sh });
    const b = rbox(30, CH, 3, M.blocks, 0, cy, -13.5, g, { bevel: 0.04, uvShift: sh });
    const l = rbox(3, CH, 24.02, M.blocks, -13.5, cy, 0, g, { bevel: 0.04, uvShift: sh });
    const r = rbox(3, CH, 24.02, M.blocks, 13.5, cy, 0, g, { bevel: 0.04, uvShift: sh });
    front.push(f);
    courses.push([f, b, l, r]);
  }
  // Two storeys of pilasters + niches on each face, a cornice over each.
  const storeys = [new THREE.Group(), new THREE.Group()];
  storeys.forEach((sg) => g.add(sg));
  for (let st = 0; st < 2; st++) {
    const y0 = PL + st * (WALL / 2), sh = WALL / 2;
    for (let s = 0; s < 4; s++) {
      const side = new THREE.Group();
      for (const x of [-14.5, -10.9, -5.5, -2.3, 2.3, 5.5, 10.9, 14.5]) rbox(0.95, sh - 0.9, 0.5, M.smooth, x, y0 + (sh - 0.9) / 2 + 0.1, 15.2, side, { bevel: 0.05 });
      for (const x of [-8.2, 0, 8.2]) {
        const wN = x === 0 ? 3.4 : 2.7;
        rbox(wN, 4.4, 0.32, M.smooth, x, y0 + 3.0, 15.14, side, { bevel: 0.06 });
        rbox(wN - 0.9, 3.5, 0.34, M.niche, x, y0 + 2.85, 15.12, side, { bevel: 0.02 });
        rbox(wN + 0.5, 0.45, 0.6, M.smooth, x, y0 + 5.4, 15.25, side, { bevel: 0.08 });
      }
      rbox(31.6, 0.65, 1.3, M.smooth, 0, y0 + sh - 0.32, 15.05, side, { bevel: 0.18 });
      side.rotation.y = (s * Math.PI) / 2;
      storeys[st].add(side);
      if (s === 0) front.push(side);
    }
  }
  // 13 hollow tiers, each with a cornice and a parapet of little shrines.
  const tiers = [];
  for (let i = 0; i < NT; i++) {
    const tg = new THREE.Group();
    g.add(tg);
    tiers.push(tg);
    const y0 = TY + i * TH, w = tierW(i), th = 1.6, wh = 1.95, s = lerp(1.5, 0.85, i / (NT - 1));
    const sh = [i * 0.29, i * 0.17];
    const o = w / 2 - th / 2;
    const f = rbox(w, wh, th, M.blocks, 0, y0 + wh / 2, o, tg, { bevel: 0.05, uvShift: sh });
    rbox(w, wh, th, M.blocks, 0, y0 + wh / 2, -o, tg, { bevel: 0.05, uvShift: sh });
    rbox(th, wh, w - 2 * th + 0.02, M.blocks, -o, y0 + wh / 2, 0, tg, { bevel: 0.05, uvShift: sh });
    rbox(th, wh, w - 2 * th + 0.02, M.blocks, o, y0 + wh / 2, 0, tg, { bevel: 0.05, uvShift: sh });
    const co = o + 0.2;
    const cf = rbox(w + 0.9, 0.6, th + 0.4, M.smooth, 0, y0 + wh + 0.3, co, tg, { bevel: 0.14 });
    rbox(w + 0.9, 0.6, th + 0.4, M.smooth, 0, y0 + wh + 0.3, -co, tg, { bevel: 0.14 });
    rbox(th + 0.4, 0.58, w + 0.86, M.smooth, -co, y0 + wh + 0.29, 0, tg, { bevel: 0.14 });
    rbox(th + 0.4, 0.58, w + 0.86, M.smooth, co, y0 + wh + 0.29, 0, tg, { bevel: 0.14 });
    front.push(f, cf);
    const y1 = y0 + wh + 0.6, q = w / 2 - 0.75 * s;
    for (const [sx, sz] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) {
      const kb = rbox(1.3 * s, 0.95 * s, 1.3 * s, M.smooth, sx * q, y1 + 0.475 * s, sz * q, tg, { bevel: 0.05 });
      const kc = mesh(G.kuta[i], M.smooth, tg, sx * q, y1 + 0.95 * s, sz * q);
      if (sz > 0) front.push(kb, kc);
    }
    const qm = w / 2 - 0.65 * s;
    for (const [sx, sz] of [[0, 1], [0, -1], [1, 0], [-1, 0]]) {
      const alongX = sz !== 0;
      const sb = rbox(alongX ? 3.4 * s : 1.2 * s, 0.85 * s, alongX ? 1.2 * s : 3.4 * s, M.smooth, sx * qm, y1 + 0.425 * s, sz * qm, tg, { bevel: 0.05 });
      const sr = mesh(alongX ? G.roofX[i] : G.roofZ[i], M.smooth, tg, sx * qm, y1 + 0.85 * s, sz * qm);
      if (sz > 0) front.push(sb, sr);
    }
  }
  // The top: the big square block, the neck, the 8-piece dome, the gold kalasam.
  const cap = rbox(8.4, CAP_H, 8.4, M.smooth, 0, TOP + CAP_H / 2, 0, g, { bevel: 0.1 });
  const neck = mesh(G.neck, M.smooth, g, 0, TOP + CAP_H, 0);
  const dome = new THREE.Group();
  dome.position.y = DOME_Y;
  g.add(dome);
  const wedges = G.wedges.map((wg) => mesh(wg, M.domeSide, dome));
  const kal = mesh(G.kal, M.gold, g, 0, DOME_Y + 4.4, 0);
  // The sanctum's linga (seen in the cut-away).
  const lin = new THREE.Group();
  mesh(new THREE.CylinderGeometry(3.2, 3.4, 1.4, 24), M.nandi, lin, 0, PL + 0.7, 0);
  mesh(new THREE.CylinderGeometry(1.1, 1.1, 3.4, 24), M.nandi, lin, 0, PL + 3.1, 0);
  mesh(new THREE.SphereGeometry(1.1, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), M.nandi, lin, 0, PL + 4.8, 0);
  g.add(lin);
  let extra = null;
  if (mandapa) extra = hall(g);
  return { g, plinth, courses, storeys, tiers, front, cap, neck, dome, wedges, kal, extra };
}

/** The front hall (mandapa) and the Nandi pavilion. */
function hall(g) {
  const M = mats(), G = geos();
  rbox(22, PL, 43, M.blocks, 0, PL / 2, 36.5, g, { bevel: 0.06 });
  rbox(19, 9, 42, M.blocks, 0, PL + 4.5, 36.5, g, { bevel: 0.05, uvShift: [0.4, 0.2] });
  rbox(20.6, 0.7, 43.6, M.smooth, 0, PL + 9.35, 36.5, g, { bevel: 0.2 });
  for (let z = 18; z <= 56; z += 3.2) for (const sx of [-1, 1]) rbox(0.45, 8.2, 0.8, M.smooth, sx * 9.62, PL + 4.3, z, g, { bevel: 0.05 });
  for (let z = 18; z <= 56; z += 6.3)
    for (const sx of [-1, 1]) {
      rbox(1.0, 1.0, 2.6, M.smooth, sx * 9.6, PL + 10.2, z, g, { bevel: 0.05 });
      mesh(G.roofZ[4], M.smooth, g, sx * 9.6, PL + 10.7, z);
    }
  rbox(4.2, 6.2, 0.3, M.niche, 0, PL + 3.1, 58.05, g, { bevel: 0.02 });
  rbox(5.6, 7.2, 0.5, M.smooth, 0, PL + 3.6, 57.9, g, { bevel: 0.06 });
  for (let s = 0; s < 4; s++) rbox(8, PL - s * 0.8, 1.0, M.smooth, 0, (PL - s * 0.8) / 2, 58.5 + s, g, { bevel: 0.04 });
  // Nandi pavilion
  const nz = 88;
  rbox(13, 1.4, 15, M.smooth, 0, 0.7, nz, g, { bevel: 0.08 });
  for (const x of [-5.2, 5.2]) for (const z of [-6.2, 0, 6.2]) rbox(0.85, 5.6, 0.85, M.smooth, x, 1.4 + 2.8, nz + z, g, { bevel: 0.06 });
  rbox(13.4, 0.8, 15.4, M.smooth, 0, 7.4, nz, g, { bevel: 0.15 });
  rbox(11, 0.6, 13, M.blocks, 0, 8.1, nz, g, { bevel: 0.08 });
  const n = nandi();
  n.position.set(0, 1.4, nz);
  g.add(n);
  return { nandiZ: nz };
}

/** The big stone bull, lying, facing the temple (-z). About 6 m long. */
function nandi() {
  const M = mats();
  const g = new THREE.Group();
  const S = (r, sx, sy, sz, w = 24, h = 16) => new THREE.SphereGeometry(r, w, h).scale(sx, sy, sz);
  rbox(3.6, 0.45, 7.4, M.smooth, 0, 0.225, 0, g, { bevel: 0.06 });
  const b = 0.45;
  mesh(S(1, 1.25, 1.1, 2.6), M.nandi, g, 0, b + 1.15, 0.3);
  mesh(S(0.75, 1, 0.9, 1.1), M.nandi, g, 0, b + 2.15, -1.25);
  mesh(S(0.9, 0.9, 1.15, 1), M.nandi, g, 0, b + 1.8, -2.15);
  const head = mesh(S(0.6, 0.8, 1.15, 0.95), M.nandi, g, 0, b + 2.4, -2.95);
  head.rotation.x = 0.45;
  mesh(S(0.42, 0.95, 0.8, 1), M.nandi, g, 0, b + 1.8, -3.35);
  for (const sx of [-1, 1]) {
    const h = mesh(new THREE.ConeGeometry(0.12, 0.6, 10), M.nandi, g, sx * 0.33, b + 3.2, -2.8);
    h.rotation.z = -sx * 0.4;
    mesh(S(0.3, 1, 0.4, 0.6, 12, 8), M.nandi, g, sx * 0.62, b + 2.75, -2.7);
    const leg = new THREE.CylinderGeometry(0.26, 0.22, 1.5, 12);
    leg.rotateX(Math.PI / 2);
    mesh(leg, M.nandi, g, sx * 0.6, b + 0.28, -2.0);
    mesh(S(0.85, 0.7, 0.8, 1.1), M.nandi, g, sx * 0.85, b + 0.8, 1.6);
  }
  const bell = mesh(new THREE.TorusGeometry(0.92, 0.1, 8, 28), M.brass, g, 0, b + 1.8, -2.15);
  bell.rotation.x = Math.PI / 2 - 0.5;
  return g;
}

/** An elephant (primitives, real size, faces +x). step(t) swings the legs. */
function elephant() {
  const M = mats();
  const g = new THREE.Group();
  const S = (r, sx, sy, sz, w = 22, h = 14) => new THREE.SphereGeometry(r, w, h).scale(sx, sy, sz);
  mesh(S(1, 1.6, 1.15, 1.0), M.ele, g, 0, 2.05, 0);
  mesh(S(0.8, 0.95, 1.05, 0.9), M.ele, g, 1.75, 2.55, 0);
  const trunk = new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new V3(2.3, 2.45, 0), new V3(2.7, 1.9, 0), new V3(2.8, 1.1, 0), new V3(2.7, 0.45, 0), new V3(2.85, 0.25, 0)]), 24, 0.16, 10);
  mesh(trunk, M.ele, g);
  for (const sz of [-1, 1]) {
    const ear = mesh(S(0.75, 0.1, 1, 0.8, 14, 10), M.ele, g, 1.45, 2.5, sz * 0.72);
    ear.rotation.y = sz * 0.5;
    const tusk = mesh(new THREE.ConeGeometry(0.07, 0.6, 8), M.ivory, g, 2.35, 1.85, sz * 0.25);
    tusk.rotation.z = -2.2;
  }
  const legs = [];
  for (const [x, z] of [[1.0, 0.5], [1.0, -0.5], [-1.0, 0.5], [-1.0, -0.5]]) {
    const p = new THREE.Group();
    p.position.set(x, 1.7, z);
    mesh(new THREE.CylinderGeometry(0.32, 0.28, 1.7, 14).translate(0, -0.85, 0), M.ele, p);
    g.add(p);
    legs.push(p);
  }
  const tail = mesh(new THREE.CylinderGeometry(0.04, 0.03, 1.1, 6).translate(0, -0.55, 0), M.ele, g, -1.55, 2.4, 0);
  tail.rotation.z = -0.3;
  // A cloth on the back + harness rope round the chest.
  mesh(S(1.02, 0.95, 0.16, 0.95, 16, 8), M.saffron, g, -0.1, 3.08, 0, false);
  return {
    g,
    step(t, speed = 3) {
      legs.forEach((L, i) => (L.rotation.z = Math.sin(t * speed + (i % 2 ? Math.PI : 0) + (i > 1 ? Math.PI / 2 : 0)) * 0.22));
    },
  };
}

/** Many simple people (instanced). list: [{x,z,y,rot,lean,turban}]. Returns update(t, fn) */
function crowd(parent, n) {
  const M = mats(), G = geos();
  const parts = [[G.legs, M.cloth], [G.torso, M.skin], [G.head, M.skin], [G.turban, M.cloth]];
  const ims = parts.map(([geo, mat]) => {
    const im = new THREE.InstancedMesh(geo, mat, n);
    im.castShadow = true;
    im.receiveShadow = true;
    parent.add(im);
    return im;
  });
  const o = new THREE.Object3D();
  return {
    set(i, x, y, z, rot = 0, lean = 0, hasTurban = true) {
      o.position.set(x, y, z);
      o.rotation.set(0, rot, lean, "YXZ");
      o.updateMatrix();
      ims.forEach((im, j) => {
        if (j === 3 && !hasTurban) {
          o.scale.setScalar(0.0001);
          o.updateMatrix();
          im.setMatrixAt(i, o.matrix);
          o.scale.setScalar(1);
          o.updateMatrix();
        } else im.setMatrixAt(i, o.matrix);
      });
    },
    hide(i) {
      o.position.set(0, -99, 0);
      o.scale.setScalar(0.0001);
      o.updateMatrix();
      ims.forEach((im) => im.setMatrixAt(i, o.matrix));
      o.scale.setScalar(1);
    },
    done() {
      ims.forEach((im) => (im.instanceMatrix.needsUpdate = true));
    },
  };
}

/** A coconut palm (shared geometry). */
let PALMG = null;
function palm(parent, x, z, h = 11, rot = 0) {
  const M = mats();
  if (!PALMG) {
    const tr = new THREE.CylinderGeometry(0.17, 0.26, 11, 12, 8);
    const p = tr.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const yy = p.getY(i) + 5.5;
      p.setX(i, p.getX(i) + 0.012 * yy * yy);
    }
    tr.translate(0, 5.5, 0);
    tr.computeVertexNormals();
    // frond: a strip along +x that droops
    const L = 4.6, N = 10, pos = [], uv = [], idx = [];
    for (let i = 0; i <= N; i++) {
      const u = i / N, w = 0.6 * Math.pow(Math.sin(Math.PI * Math.min(0.98, u * 0.9 + 0.08)), 0.7);
      const xx = u * L, yy = 0.9 * u - 2.4 * u * u;
      pos.push(xx, yy, -w, xx, yy + 0.12 * w, 0, xx, yy, w);
      uv.push(0, u, 0.5, u, 1, u);
      if (i < N) {
        const a = i * 3;
        idx.push(a, a + 3, a + 1, a + 1, a + 3, a + 4, a + 1, a + 4, a + 2, a + 2, a + 4, a + 5);
      }
    }
    const fr = new THREE.BufferGeometry();
    fr.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    fr.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
    fr.setIndex(idx);
    fr.computeVertexNormals();
    PALMG = { tr, fr };
  }
  const g = new THREE.Group();
  mesh(PALMG.tr, M.palm, g);
  const top = new V3(0.012 * 121, 11, 0);
  for (let j = 0; j < 12; j++) {
    const f = mesh(PALMG.fr, M.frond, null, top.x, top.y, top.z);
    f.rotation.set(0, (j / 12) * Math.PI * 2 + hash(j, 3) * 0.4, (hash(j, 5) - 0.5) * 0.4, "YXZ");
    f.castShadow = true;
    g.add(f);
  }
  g.scale.setScalar(h / 11);
  g.position.set(x, 0, z);
  g.rotation.y = rot;
  parent.add(g);
  return g;
}

/** Wooden sled on log rollers (faces +x). */
function sled(parent, len = 4.2, wid = 2.4) {
  const M = mats();
  const g = new THREE.Group();
  const rollers = [];
  for (let i = 0; i < 5; i++) {
    const r = new THREE.CylinderGeometry(0.16, 0.16, wid + 0.5, 14);
    r.rotateX(Math.PI / 2);
    const m = mesh(r, M.bark, g, -len / 2 + 0.3 + (i * (len - 0.6)) / 4, 0.16, 0);
    rollers.push(m);
  }
  rbox(len, 0.18, wid, M.planks, 0, 0.41, 0, g, { bevel: 0.03 });
  for (const z of [-wid / 2 + 0.15, wid / 2 - 0.15]) rbox(len + 0.4, 0.16, 0.22, M.planks, 0.1, 0.4, z, g, { bevel: 0.03 });
  parent.add(g);
  return { g, rollers, top: 0.5 };
}

// ───────────── hook / reveal / outro: the finished temple ─────────────
function finale(c, tl, mode) {
  const scene = new THREE.Scene();
  const M = mats();
  realSky(scene, { hdri: GOLD, sunFrom: [-1, 0.55], target: [0, 18, 30], box: 70, fog: 0.0016, background: 0.02 });
  ground(scene, "brown_mud_dry", { tile: 4, size: 1600, y: -0.05, fade: [260, 700] });
  rbox(130, 0.12, 230, M.paving, 0, 0.0, 40, scene, { bevel: 0.02 });
  rbox(130, 6, 1.6, M.blocks, 0, 3, -62, scene, { bevel: 0.08 });
  for (const sx of [-1, 1]) rbox(1.6, 6, 230, M.blocks, sx * 65, 3, 40, scene, { bevel: 0.08 });
  const T = temple(scene, { mandapa: true });
  for (let i = 0; i < 9; i++) palm(scene, (i % 2 ? 1 : -1) * (80 + hash(i, 1) * 40), -80 + i * 25 + hash(i, 2) * 10, 10 + hash(i, 3) * 4, hash(i, 4) * 6);
  // People in the courtyard (tiny: for scale).
  const NP = 26, cr = crowd(scene, NP);
  const ppl = [];
  for (let i = 0; i < NP; i++) {
    const side = i % 2 ? 1 : -1;
    ppl.push({ x: side * (8 + hash(i, 1) * 30), z: 60 + hash(i, 2) * 60, rot: hash(i, 3) * 6.28, sp: 0.3 + hash(i, 4) * 0.5, tur: hash(i, 5) > 0.6 });
  }
  // The earth ramp (reveal only): falls away in line 1.
  let ramp = null;
  if (mode === "reveal") ramp = makeRamp(scene);
  const name = mode === "reveal";
  const t0 = mode === "end" ? c.s(0) - 0.2 : 0;
  const keys =
    mode === "reveal"
      ? [
          { t: c.s(0) - 0.4, p: [95, 40, 170], l: [-40, 22, -20] },
          { t: at(c, 0, 0.7), p: [70, 14, 150], l: [0, 27, 0] },
          { t: c.s(1), p: [48, 6, 138], l: [0, 28, 10] },
          { t: c.s(2), p: [30, 3, 128], l: [0, 27, 20] },
          { t: c.e(2) + 0.5, p: [22, 2.2, 122], l: [0, 28, 20] },
        ]
      : [
          { t: t0, p: [52, 1.7, 118], l: [0, 40, 4] },
          { t: c.e(0) + 0.6, p: [47, 1.9, 108], l: [0, 40, 4] },
        ];
  const top = new V3(0, HEIGHT, 0), foot = new V3(0, 0, 0);
  return {
    scene,
    update(t) {
      cam(keys, t, 40);
      for (let i = 0; i < NP; i++) {
        const p = ppl[i];
        cr.set(i, p.x + Math.sin(t * 0.1 * p.sp + i) * 3, 0.06, p.z + Math.cos(t * 0.1 * p.sp + i) * 3, p.rot, 0, p.tur);
      }
      cr.done();
      if (ramp) {
        const f = k(t, at(c, 0, 0.05), at(c, 0, 0.5));
        ramp.mesh.scale.y = Math.max(0.001, 1 - f);
        ramp.mesh.visible = f < 0.995;
        ramp.convoy.visible = false;
      }
      if (!name) return;
      // Line 1: the height marker.
      const aH = win(t, at(c, 0, 0.6), c.e(0) + 0.2, 0.3, 0.25);
      if (aH > 0.01)
        ui.draw.push((X) => {
          const a = screen(new V3(-22, 0, 0)), b = screen(new V3(-22, HEIGHT, 0));
          X.save();
          X.globalAlpha = aH;
          X.strokeStyle = "#ffd23a";
          X.lineWidth = 8;
          X.beginPath();
          X.moveTo(a.x, a.y);
          X.lineTo(b.x, b.y);
          X.moveTo(a.x - 26, a.y);
          X.lineTo(a.x + 26, a.y);
          X.moveTo(b.x - 26, b.y);
          X.lineTo(b.x + 26, b.y);
          X.stroke();
          X.restore();
          pill(X, "≈ 200 அடி", Math.max(170, a.x - 10), (a.y + b.y) / 2, aH, { size: 58, bg: "rgba(20,12,4,0.78)", ink: "#ffd23a" });
        });
      // Line 2: the name.
      const aN = win(t, at(c, 1, 0.66), c.e(1) + 0.3, 0.3, 0.2);
      const aR = win(t, at(c, 1, 0.05), c.e(1) + 0.3, 0.3, 0.2);
      ui.draw.push((X, tt) => {
        pill(X, "ராஜராஜ சோழன் · 1010", 540, 300, aR * (1 - aN), { size: 56 });
        nameTag(X, "தஞ்சை பெரிய கோயில்", 540, 330, aN);
        sparkles(X, 540, 330, 300, aN, tt, 7, 4);
      });
      // Line 3: 1,000 years + UNESCO.
      const a3 = win(t, at(c, 2, 0.05), c.e(2) + 0.4, 0.3, 0.25), a4 = win(t, at(c, 2, 0.5), c.e(2) + 0.4, 0.3, 0.25);
      ui.draw.push((X) => {
        pill(X, "1,000+ வருஷம்", 540, 260, a3, { size: 60 });
        tick(X, 540, 420, 110, a3);
        pill(X, "UNESCO உலக பாரம்பரிய சின்னம்", 540, 580, a4, { size: 48, bg: "rgba(14,80,50,0.9)" });
      });
    },
  };
}

/** The earth ramp: from the top of the tiers, down and away to the back-left (~420 m shown; it fades in the haze). */
const RL = 420, RH = TOP + CAP_H, RYAW = -0.5;
function makeRamp(scene) {
  const M = mats();
  const R = new THREE.Group();
  R.position.set(-4.2, 0, 0);
  R.rotation.y = RYAW;
  scene.add(R);
  const wt = 5, sl = 0.42;
  const P = (x, h, side) => [x, h, side];
  const v = [];
  const q = (a, b, c2, d) => v.push(...a, ...b, ...c2, ...a, ...c2, ...d);
  const T0 = (side) => P(0, RH, side * wt), TL = (side) => P(-RL, 0, side * wt);
  const B0 = (side) => P(0, 0, side * (wt + sl * RH)), BL = (side) => P(-RL, 0, side * wt);
  q(T0(-1), T0(1), TL(1), TL(-1)); // top
  q(B0(1), BL(1), TL(1), T0(1)); // +z side
  q(B0(-1), T0(-1), TL(-1), BL(-1)); // -z side
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(v, 3));
  geo.computeVertexNormals();
  worldUV(geo);
  const m = mesh(geo, M.mud, R);
  // The convoy on the ramp: a sled with the dome pieces, two elephants, a line of people.
  const convoy = new THREE.Group();
  R.add(convoy);
  const sd = sled(convoy, 10, 9.6);
  const dome = new THREE.Group();
  dome.position.set(0, sd.top, 0);
  const wedges = geos().wedges.map((wg) => mesh(wg, mats().domeSide, dome));
  convoy.add(dome);
  const eles = [elephant(), elephant()];
  eles.forEach((e, i) => {
    e.g.position.set(14, 0, i ? -2.2 : 2.2);
    convoy.add(e.g);
  });
  for (const z of [-3.2, 3.2]) convoy.add(rope(new THREE.CatmullRomCurve3([new V3(5, 0.6, z * 1.2), new V3(12, 1.6, z * 0.75), new V3(13.4, 2.3, z * 0.68)]), { radius: 0.05, pitch: 0.18 }));
  const cr = crowd(convoy, 24);
  return { R, mesh: m, convoy, dome, wedges, eles, cr };
}
/** Puts the convoy u of the way down the ramp (0 = top). */
function convoyAt(r, u) {
  r.convoy.position.set(-u * RL, RH * (1 - u) + 0.02, 0);
  r.convoy.rotation.z = Math.atan2(RH, RL);
}

// ───────────── plain: lines 2-3 ─────────────
function plain(c) {
  const scene = new THREE.Scene();
  const M = mats();
  realSky(scene, { hdri: SUNNY, sunFrom: [-1, 0.6], target: [0, 1, 0], box: 12, fog: 0.004 });
  ground(scene, "leafy_grass", { tile: 2.5, size: 1200, fade: [120, 450] });
  for (let i = 0; i < 26; i++) {
    const a = hash(i, 1) * 6.28, d = 25 + hash(i, 2) * 200;
    palm(scene, Math.cos(a) * d, -Math.abs(Math.sin(a)) * d - 10, 9 + hash(i, 3) * 5, hash(i, 4) * 6);
  }
  const blk = new THREE.Group();
  rbox(2.8, 1.5, 1.6, M.raw, 0, 0.75, 0, blk, { bevel: 0.08 });
  rbox(2.2, 1.2, 1.4, M.raw, 0.3, 2.1, 0.05, blk, { bevel: 0.08, uvShift: [0.3, 0.6] });
  blk.position.set(0, 0, -6);
  scene.add(blk);
  const sh = blob(scene, 0, -6, 3.6, 2.2, 0.5);
  const tB = at(c, 1, 0.45), tL = at(c, 1, 0.62);
  const keys = [
    { t: c.s(0) - 0.4, p: [-6, 1.7, 14], l: [10, 3, -60] },
    { t: c.e(0), p: [-2, 1.7, 12], l: [-10, 3, -60] },
    { t: at(c, 1, 0.4), p: [3, 2.6, 6], l: [0, 1.2, -6] },
    { t: c.e(1) + 0.4, p: [4, 2.8, 4.6], l: [0, 1.3, -6] },
  ];
  return {
    scene,
    update(t) {
      if (t < c.s(1) - 0.2) cam(keys.slice(0, 2), t, 40);
      else cam([{ ...keys[2], p: [4, 2.9, 7.5], t: c.s(1) - 0.2 }, keys[3]], t, 40);
      const f = k(t, tB, tL);
      blk.visible = f > 0.001;
      sh.visible = blk.visible;
      blk.position.y = (1 - f * f) * 10;
      const a1 = win(t, at(c, 0, 0.35), c.e(0) + 0.3, 0.25, 0.25);
      ui.draw.push((X) => {
        cross(X, 540, 420, 140, a1);
        pill(X, "கல் மலை இல்ல", 540, 610, a1);
      });
      ui.label("blk", "கருங்கல்", new V3(0, 2.8, -6), win(t, tL + 0.1, c.e(1) + 0.4, 0.25, 0.2), "cool");
    },
  };
}

// ───────────── haul: lines 4-5 ─────────────
function haul(c) {
  const scene = new THREE.Scene();
  const M = mats();
  realSky(scene, { hdri: SUNNY, sunFrom: [-1, 0.8], target: [4, 1.5, 0], box: 16, fog: 0.0016 });
  ground(scene, "brown_mud_dry", { tile: 3, size: 1400, fade: [120, 520] });
  // A far rocky hill (the quarry) on the horizon.
  const hg = new THREE.IcosahedronGeometry(60, 4);
  const p = hg.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const n = 1 + 0.12 * Math.sin(x * 0.11 + z * 0.07) + 0.08 * Math.sin(y * 0.19 + x * 0.05);
    p.setXYZ(i, x * n * 1.6, Math.max(-5, y * n * 0.42), z * n);
  }
  hg.computeVertexNormals();
  worldUV(hg);
  mesh(hg, pbr("granite_wall", { tile: 14, color: 0x6f6a64 }), scene, -150, -4, -330, false);
  for (let i = 0; i < 12; i++) palm(scene, -60 + i * 18 + hash(i, 1) * 8, -40 - hash(i, 2) * 80, 9 + hash(i, 3) * 4, i);
  const conv = new THREE.Group();
  scene.add(conv);
  const sd = sled(conv, 4.4, 2.4);
  rbox(3.4, 1.6, 2.0, M.raw, 0, sd.top + 0.8, 0, conv, { bevel: 0.07 });
  const e = elephant();
  e.g.position.set(7.4, 0, 0);
  conv.add(e.g);
  for (const z of [-0.6, 0.6]) conv.add(rope(new THREE.CatmullRomCurve3([new V3(2.2, 0.55, z), new V3(4.5, 1.2, z * 0.8), new V3(6.6, 2.0, z * 0.55)]), { radius: 0.035, pitch: 0.1 }));
  const NP = 6, cr = crowd(conv, NP);
  const bl = blob(scene, 0, 0, 5, 3, 0.45);
  // Camera keys in the convoy's frame (it follows the convoy along x).
  const keys = [
    { t: c.s(0) - 0.4, p: [16, 3.2, 22], l: [-30, 6, -110] },
    { t: c.e(0), p: [14, 2.8, 18], l: [-20, 4, -80] },
    { t: at(c, 1, 0.35), p: [26, 3.4, 7], l: [3, 1.4, 0] },
    { t: c.e(1) + 0.4, p: [24, 3.0, 6], l: [3.5, 1.4, 0] },
  ];
  return {
    scene,
    update(t) {
      const x = (t - c.s(0)) * 0.45;
      if (t < c.s(1) - 0.2) cam(keys.slice(0, 2), t, 40);
      else cam([{ ...keys[2], t: c.s(1) - 0.2 }, keys[3]], t, 40);
      camera.position.x += x;
      camera.updateMatrixWorld(true);
      conv.position.x = x;
      bl.position.x = x;
      sd.rollers.forEach((r) => (r.rotation.z = -x / 0.16));
      e.step(t, 2.6);
      for (let i = 0; i < NP; i++) {
        const side = i % 2 ? 1 : -1;
        cr.set(i, 2.6 + Math.floor(i / 2) * 1.3, 0, side * 1.6, 0, -0.3 - 0.05 * Math.sin(t * 3 + i), i % 3 !== 0);
      }
      cr.done();
      // Line 4: the distance (2D): hill → 50 km → Thanjavur.
      const a = win(t, at(c, 0, 0.15), c.e(0) + 0.3, 0.3, 0.25);
      if (a > 0.01)
        ui.draw.push((X) => {
          X.save();
          X.globalAlpha = a;
          X.strokeStyle = "#fff";
          X.lineWidth = 8;
          X.setLineDash([24, 18]);
          X.beginPath();
          X.moveTo(220, 420);
          X.lineTo(220 + 640 * ease(clamp01(a * 1.2)), 420);
          X.stroke();
          X.setLineDash([]);
          for (const [xx, col] of [[220, "#9aa3ad"], [860, "#ffd23a"]]) {
            X.fillStyle = col;
            X.beginPath();
            X.arc(xx, 420, 22, 0, 7);
            X.fill();
          }
          X.restore();
          pill(X, "மலை", 220, 520, a, { size: 46 });
          pill(X, "தஞ்சை", 860, 520, a, { size: 46 });
          pill(X, "≈ 50 கி.மீ.", 540, 330, a, { size: 60, bg: "rgba(160,40,20,0.9)" });
        });
      const tL = at(c, 1, 0.25);
      ui.label("rl", "மரக்கட்டை உருளை", new V3(x - 1.6, 0.3, 1.2), win(t, tL, c.e(1) + 0.3, 0.25, 0.2), "");
      ui.label("el", "யானை", new V3(x + 8.6, 3.4, 0), win(t, at(c, 1, 0.5), c.e(1) + 0.3, 0.25, 0.2), "good");
    },
  };
}

// ───────────── walls: line 6 (plinth, then walls, course by course) ─────────────
function buildSet(scene) {
  realSky(scene, { hdri: SUNNY, sunFrom: [-1, 0.7], target: [0, 18, 0], box: 40, fog: 0.0022 });
  ground(scene, "brown_mud_dry", { tile: 3.5, size: 1600, fade: [220, 650] });
  for (let i = 0; i < 14; i++) palm(scene, -150 + i * 22 + hash(i, 1) * 10, -110 - hash(i, 2) * 90, 9 + hash(i, 3) * 4, i);
  // Spare blocks lying around the site.
  const M = mats();
  for (let i = 0; i < 14; i++) rbox(2.2, 1.1, 1.4, M.rough, 26 + hash(i, 1) * 14, 0.55 + (i % 3 === 2 ? 1.1 : 0), 10 + (i % 5) * 3.2 + hash(i, 2), scene, { bevel: 0.06, uvShift: [i * 0.3, i * 0.1] });
}
function walls(c) {
  const scene = new THREE.Scene();
  buildSet(scene);
  const T = temple(scene);
  T.tiers.forEach((tg) => (tg.visible = false));
  for (const o of [T.cap, T.neck, T.dome, T.kal]) o.visible = false;
  const NP = 14, cr = crowd(scene, NP);
  const pieces = [...T.plinth.map((m) => [m]), ...T.courses];
  const N = pieces.length; // 5 + 4
  const tAt = (j) => (j < 5 ? at(c, 0, 0.04 + j * 0.06) : at(c, 0, 0.45 + (j - 5) * 0.1));
  const keys = [
    { t: c.s(0) - 0.4, p: [52, 22, 70], l: [0, 4, 0] },
    { t: c.e(0) + 0.4, p: [46, 20, 64], l: [0, 7, 0] },
  ];
  return {
    scene,
    update(t) {
      cam(keys, t, 40);
      pieces.forEach((arr, j) => {
        const f = k(t, tAt(j), tAt(j) + 0.3);
        arr.forEach((m) => {
          m.visible = f > 0.001;
          if (!m.userData.y0) m.userData.y0 = m.position.y;
          m.position.y = m.userData.y0 + (1 - f) * 2.5;
        });
      });
      const ws = k(t, tAt(8), tAt(8) + 0.3);
      T.storeys.forEach((s) => (s.visible = ws > 0.5));
      for (let i = 0; i < NP; i++) cr.set(i, -20 + hash(i, 1) * 44, 0, 18 + hash(i, 2) * 10, hash(i, 3) * 6, 0, i % 3 !== 0);
      cr.done();
      ui.label("pl", "அடித்தளம்", new V3(10, PL, 17), win(t, at(c, 0, 0.15), c.e(0) + 0.3, 0.25, 0.2), "cool");
      ui.label("wl", "கருங்கல் சுவர்", new V3(-6, PL + WALL, 15), win(t, at(c, 0, 0.62), c.e(0) + 0.3, 0.25, 0.2), "");
    },
  };
}

// ───────────── stack: line 7 (close up, blocks lock, no mortar) ─────────────
function stack(c) {
  const scene = new THREE.Scene();
  const M = mats();
  realSky(scene, { hdri: SUNNY, sunFrom: [-1, 0.9], target: [0, 1, 0], box: 4, background: 0.03 });
  ground(scene, "brown_mud_dry", { tile: 2.5, fade: [25, 70] });
  const BW = 1.3, BH = 0.62, BD = 0.9;
  const blocks = [];
  for (let r = 0; r < 3; r++)
    for (let i = 0; i < 4; i++) {
      const x = (i - 1.5) * BW + (r % 2 ? BW / 2 : 0) - 0.3;
      const b = new THREE.Group();
      rbox(BW - 0.03, BH, BD, M.raw, 0, BH / 2, 0, b, { bevel: 0.04, uvShift: [r * 0.37 + i * 0.21, i * 0.13] });
      // the tongue on top (locks into the groove of the block above)
      rbox(BW - 0.25, 0.1, 0.26, M.raw, 0, BH + 0.05, 0, b, { bevel: 0.02, uvShift: [i * 0.5, r * 0.3] });
      b.position.set(x, r * BH, 0);
      scene.add(b);
      blocks.push(b);
    }
  // A groove cut under the last block (seen as it comes down).
  const last = blocks[blocks.length - 1];
  last.children[1].visible = false;
  const lastX = last.position.x, lastY = last.position.y;
  // A dark groove plate under it
  const groove = rbox(BW - 0.22, 0.02, 0.28, M.niche, 0, 0.0, 0, last, { bevel: 0.005 });
  blob(scene, 0, 0, 7, 2.2, 0.45);
  const tD0 = at(c, 0, 0.35), tD1 = at(c, 0, 0.72);
  const keys = [
    { t: c.s(0) - 0.4, p: [3.4, 3.3, 6.4], l: [0.2, 1.2, 0] },
    { t: c.e(0) + 0.4, p: [3.8, 2.8, 5.4], l: [0.5, 1.2, 0] },
  ];
  return {
    scene,
    update(t) {
      cam(keys, t, 38);
      const f = k(t, tD0, tD1);
      last.position.set(lastX, lastY + (1 - f) * 1.4, 0);
      last.rotation.z = (1 - f) * 0.05 * Math.sin(t * 2);
      groove.visible = f < 0.98;
      const a1 = win(t, at(c, 0, 0.05), c.e(0) + 0.3, 0.25, 0.2);
      ui.draw.push((X) => {
        pill(X, "சிமெண்ட்", 540, 300, a1, { size: 58 });
        cross(X, 540, 470, 120, a1);
      });
      ui.label("lk", "பூட்டு", new V3(lastX - BW / 2 + 0.1, lastY + 0.05, BD / 2), win(t, at(c, 0, 0.15), tD1 + 0.1, 0.25, 0.15), "good");
      const a2 = win(t, tD1, c.e(0) + 0.3, 0.15, 0.2);
      ui.draw.push((X) => tick(X, 540, 470, 120, a2 * (1 - a1 * 0) * (t > tD1 ? 1 : 0)));
    },
  };
}

// ───────────── tower: lines 8-9 (13 tiers rise, then the cut-away) ─────────────
function tower(c) {
  const scene = new THREE.Scene();
  buildSet(scene);
  const T = temple(scene);
  for (const o of [T.cap, T.neck, T.dome, T.kal]) o.visible = false;
  const NP = 12, cr = crowd(scene, NP);
  const tT = (i) => at(c, 0, 0.04 + (i * 0.8) / (NT - 1));
  const tCut = at(c, 1, 0.05);
  const fronts = T.front.map((m) => ({ m, x: m.position.x }));
  const keys = [
    { t: c.s(0) - 0.4, p: [56, 20, 78], l: [0, 22, 0] },
    { t: c.e(0), p: [70, 34, 104], l: [0, 30, 0] },
    { t: at(c, 1, 0.3), p: [40, 26, 82], l: [0, 26, 0] },
    { t: c.e(1) + 0.4, p: [30, 24, 70], l: [0, 27, 0] },
  ];
  return {
    scene,
    update(t) {
      cam(keys, t, 40);
      let n = 0;
      T.tiers.forEach((tg, i) => {
        const f = k(t, tT(i), tT(i) + 0.22);
        tg.visible = f > 0.001;
        tg.position.y = (1 - f) * 2;
        if (f > 0.5) n = i + 1;
      });
      const cut = k(t, tCut, tCut + 0.8);
      fronts.forEach(({ m, x }) => {
        m.position.x = x + cut * 90;
        m.visible = cut < 0.99;
      });
      for (let i = 0; i < NP; i++) cr.set(i, -22 + hash(i, 1) * 44, 0, 19 + hash(i, 2) * 8, hash(i, 3) * 6, 0, i % 3 !== 0);
      cr.done();
      const aN = win(t, tT(0), c.e(0) + 0.2, 0.2, 0.2);
      ui.draw.push((X) => {
        if (aN < 0.01) return;
        X.save();
        X.globalAlpha = aN;
        X.font = '700 150px "Pop"';
        X.textAlign = "center";
        X.lineWidth = 14;
        X.strokeStyle = "#0b1d4a";
        X.fillStyle = "#ffd23a";
        X.strokeText(String(n), 540, 420);
        X.fillText(String(n), 540, 420);
        X.restore();
        pill(X, "அடுக்கு", 540, 520, aN, { size: 50 });
      });
      ui.label("hol", "உள்ள காலி!", new V3(0, 32, 2), win(t, at(c, 1, 0.3), c.e(1) + 0.4, 0.25, 0.2), "good");
      ui.label("lt", "எடை குறைவு", new V3(-6, 44, 2), win(t, at(c, 1, 0.6), c.e(1) + 0.4, 0.25, 0.2), "cool");
    },
  };
}

// ───────────── ramp: lines 10-14 ─────────────
function rampScene(c) {
  const scene = new THREE.Scene();
  const M = mats();
  realSky(scene, { hdri: SUNNY, sunFrom: [-1, 0.7], target: [0, 22, 0], box: 48, fog: 0.0011 });
  ground(scene, "brown_mud_dry", { tile: 4, size: 1800, fade: [300, 800] });
  for (let i = 0; i < 16; i++) palm(scene, 40 + i * 20 + hash(i, 1) * 10, -120 - hash(i, 2) * 100, 9 + hash(i, 3) * 4, i);
  const T = temple(scene);
  for (const o of [T.neck, T.dome, T.kal]) o.visible = false;
  const r = makeRamp(scene);
  // The dome stone waiting at the foot of the tower (line 10).
  const wait = new THREE.Group();
  const sd = sled(wait, 10, 9.6);
  geos().wedges.forEach((wg) => mesh(wg, M.domeSide, wait, 0, sd.top, 0));
  wait.position.set(30, 0, 50);
  wait.rotation.y = 0.4;
  scene.add(wait);
  const NG = 10, gcr = crowd(scene, NG);
  const g0 = at(c, 1, 0.05), g1 = at(c, 1, 0.7);
  // Ramp-local points (x along the ramp, 0 = the tower end) → world.
  r.R.updateMatrixWorld(true);
  const RW = (x, y, z) => r.R.localToWorld(new V3(x, y, z)).toArray();
  const SL = RH / RL, cx0 = -0.2 * RL, cx1 = -0.165 * RL;
  const keys = [
    // 10: low near the waiting stone, looking up at the tower: no crane
    { t: c.s(0) - 0.4, p: [62, 4, 94], l: [2, 24, 2] },
    { t: c.e(0), p: [66, 5, 100], l: [0, 25, 0] },
    // 11-12: pull back high, the ramp stretches away
    { t: at(c, 1, 0.6), p: [120, 62, 150], l: [-80, 20, -50] },
    { t: c.e(2), p: [128, 70, 150], l: [-120, 12, -80] },
    // 13: on the ramp, behind and beside the convoy, looking up the ramp to the tower
    { t: c.s(3) - 0.2, p: RW(cx0 + 34, RH + (cx0 + 34) * SL + 7, 15), l: RW(cx0 + 6, RH + (cx0 + 6) * SL + 1, 0) },
    { t: c.e(3), p: RW(cx1 + 31, RH + (cx1 + 31) * SL + 6, 13), l: RW(cx1 + 6, RH + (cx1 + 6) * SL + 1, 0) },
    // 14: at the top
    { t: c.s(4), p: [22, 63, 30], l: [0, DOME_Y + 1.2, 0] },
    { t: c.e(4) + 0.4, p: [19, 61, 26], l: [0, DOME_Y + 1.2, 0] },
  ];
  const cutT = c.e(2) + 0.25, topT = c.e(3) + 0.2;
  return {
    scene,
    update(t) {
      // Hard camera jumps between beats (13, 14) via separate key sets.
      if (t < cutT) cam(keys.slice(0, 4), t, 40);
      else if (t < topT) cam(keys.slice(4, 6), t, 40);
      else cam(keys.slice(6), t, 40);
      const g = k(t, g0, g1);
      r.mesh.scale.x = Math.max(0.002, g);
      r.mesh.visible = g > 0.001;
      // Waiting stone: only in line 10-12.
      wait.visible = t < cutT;
      // Convoy on the ramp: line 13.
      const onRamp = t >= cutT && t < topT;
      r.convoy.visible = onRamp;
      if (onRamp) {
        const u = lerp(0.2, 0.165, k(t, c.s(3), c.e(3)));
        convoyAt(r, u);
        r.eles.forEach((e) => e.step(t, 2.2));
        for (let i = 0; i < 24; i++) {
          const side = i % 2 ? 1 : -1, row = Math.floor(i / 2);
          r.cr.set(i, 6.5 + row * 1.1, 0, side * (4.2 + (row % 3) * 0.5), 0, -0.3 - 0.05 * Math.sin(t * 3 + i), i % 3 !== 0);
        }
        r.cr.done();
      }
      // The top: dome in place, the pieces part a little (line 14).
      const top = t >= topT;
      T.neck.visible = top;
      T.dome.visible = top;
      const ex = k(t, at(c, 4, 0.2), at(c, 4, 0.5));
      T.wedges.forEach((w, j) => {
        const a = (j * Math.PI) / 4 + Math.PI / 4;
        w.position.set(Math.sin(a) * ex * 0.7, 0, Math.cos(a) * ex * 0.7);
      });
      for (let i = 0; i < NG; i++) gcr.set(i, 18 + hash(i, 1) * 16, 0, 26 + hash(i, 2) * 14, hash(i, 3) * 6, 0, i % 3 !== 0);
      gcr.done();
      // Line 10: no crane.
      const a0 = win(t, at(c, 0, 0.45), c.e(0) + 0.3, 0.25, 0.2);
      ui.draw.push((X) => {
        pill(X, "Crane", 540, 300, a0, { size: 60 });
        cross(X, 540, 470, 120, a0);
      });
      ui.label("q", "இதை எப்படி மேல?", new V3(30, 6, 50), win(t, at(c, 0, 0.1), c.e(0) + 0.3, 0.25, 0.2), "hot");
      // Line 11-12: the ramp and its start.
      ui.label("rp", "மண் சரிவு பாதை ≈ 6 கி.மீ.", new V3(-80 * Math.cos(RYAW) - 4, RH * 0.8 + 2, 80 * Math.sin(RYAW)), win(t, at(c, 1, 0.55), c.e(1) + 0.3, 0.25, 0.2), "");
      const far = new V3(-4.2 - 330 * Math.cos(RYAW), 6, 330 * Math.sin(RYAW));
      ui.label("sp", "சாரப்பள்ளம்", far, win(t, at(c, 2, 0.1), c.e(2) + 0.2, 0.25, 0.2), "good");
      const aA = win(t, at(c, 2, 0.15), c.e(2) + 0.2, 0.25, 0.2);
      if (aA > 0.01)
        ui.draw.push((X) => {
          const p0 = screen(far), p1 = screen(new V3(-4.2, RH, 0));
          arrow(X, p0.x + (p1.x - p0.x) * 0.25, p0.y + (p1.y - p0.y) * 0.25, Math.atan2(p1.y - p0.y, p1.x - p0.x), 160, aA, "#ffd23a", 26);
        });
      // Line 13: 80 tonnes.
      if (onRamp) {
        const w = r.dome.getWorldPosition(new V3()).add(new V3(0, 5, 0));
        ui.label("ton", "80 டன்?", w, win(t, at(c, 3, 0.1), topT, 0.25, 0.15), "hot");
      }
      // Line 14: several pieces.
      ui.label("pc", "பல துண்டு?", new V3(0, DOME_Y + 4.6, 0), win(t, at(c, 4, 0.3), c.e(4) + 0.3, 0.25, 0.2), "cool");
    },
  };
}

/** Thumbnail: the finished temple (hook shot). */
export const THUMB = {
  at: 2.2,
  y: 130,
  centerY: 420,
  lines: [
    { text: "Crane இல்லாம 200 அடி", kind: "ink", size: 92 },
    { text: "எப்படி <em>கட்டினாங்க?</em>", kind: "banner", size: 96 },
    { text: "வாங்க <em>பாக்கலாம்</em>", kind: "banner", size: 72, y: 0, color: "#0b1d4a", stroke: "#030a1f", tilt: 0.025 },
  ],
};

export const SCENES = {
  hook: (c, tl) => finale(c, tl, "start"),
  plain,
  haul,
  walls,
  stack,
  tower,
  ramp: rampScene,
  reveal: (c, tl) => finale(c, tl, "reveal"),
  outro: (c, tl) => finale(c, tl, "end"),
};
