/**
 * Ulagam Ippo 48 "சபரிமலை எப்படி கட்டினாங்க?" (Sabarimala How Built), REAL look (kit/real.js).
 * A temple on a forest hilltop with no road: the hill and the 5 km path from Pamba → people carrying stone
 * and wood up (today tractors) → the 1950 fire → rebuilt: granite base, the 18 steps, a sloped wooden roof
 * (monsoon rain runs off), copper sheets, panchaloha on the steps (1985), gold sheets on the roof (1998) →
 * the shrine glowing at dusk with lamps. The deity is never shown (doorway glow only).
 * Scenes: hook/outro (one shot), valley (2-5), carry (6-7), fire (8), base (9-10), roof (11-12),
 * metal (13-15), dusk (16). 1 unit = 1 m. Summit plateau at y = 0, temple platform 4.5 m high.
 */
import { THREE, V3, ui, camera, W, H, clamp01, ease, lerp, k, win, fract, hash, glide, sprites, setSprite, dots, setDot, T } from "/core.js";
import { loadReal, realSky, pbr, metal, METAL, rbox, worldUV, ground, water, blob, loadPeople, person, SKIN } from "/kit/real.js";
import { cross, tick, arrow, sparkles, nameTag } from "/kit/icons.js";

const SUNNY = "kloofendal_48d_partly_cloudy_puresky", GOLD = "qwantani_late_afternoon_puresky", FOREST = "rainforest_trail", OVER = "kloofendal_overcast_puresky";
const TEXS = ["sandstone_blocks_05", "granite_tile_04", "rock_01", "raw_wooden_floor_01", "bark_brown_02", "forest_leaves_02", "leafy_grass", "brown_mud_dry", "hessian_230", "rust_coarse_01", "rock_boulder_dry"];

export async function preload() {
  await Promise.all([loadPeople(["Casual_Male"]), loadReal({ hdri: [SUNNY, GOLD, FOREST, OVER], tex: TEXS })]);
}

// ───────────── helpers ─────────────
const at = (c, i, f) => c.s(i) + (c.e(i) - c.s(i)) * f;
const screen = (v) => {
  const p = v.clone().project(camera);
  return { x: ((p.x + 1) / 2) * W, y: ((1 - p.y) / 2) * H, z: p.z };
};
const sm = (a, b, x) => {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
/** Camera with a far plane fit for the shot (the valley needs ~900 m), then the glide. */
function cam(keys, t, fov, far = 400) {
  camera.near = far > 500 ? 0.5 : 0.1;
  camera.far = far;
  glide(keys, t, fov);
}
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
function mesh(geo, mat, cast = true) {
  const m = new THREE.Mesh(geo, mat);
  m.castShadow = cast;
  m.receiveShadow = true;
  return m;
}
/** A squared beam from a to b (w across, h up), world UVs at real size. */
function beam(a, b, w, h, mat) {
  const len = a.distanceTo(b);
  const m = rbox(w, h, len, mat, 0, 0, 0, null, { bevel: Math.min(0.02, w / 4) });
  m.position.copy(a).add(b).multiplyScalar(0.5);
  m.lookAt(b);
  return m;
}

let MAT = null;
function mats() {
  if (MAT) return MAT;
  MAT = {
    blocks: pbr("sandstone_blocks_05", { tile: 2.4, color: 0xb2afa8 }),
    smooth: pbr("rock_01", { tile: 1.6, color: 0xbab6ae }),
    paving: pbr("granite_tile_04", { tile: 2.4, color: 0xc6c2ba }),
    step: pbr("granite_tile_04", { tile: 1.3, color: 0xaeaaa2 }),
    wood: pbr("raw_wooden_floor_01", { tile: 1.6, color: 0xb07a4c }),
    wall: pbr("raw_wooden_floor_01", { tile: 1.8, color: 0x8a5a38, rotation: Math.PI / 2 }),
    bark: pbr("bark_brown_02", { repeat: [1, 4] }),
    leaves: pbr("leafy_grass", { repeat: [2, 2], color: 0xffffff }),
    floor: pbr("forest_leaves_02", { tile: 5, color: 0x7c8556 }),
    path: pbr("brown_mud_dry", { tile: 2.5, color: 0xc2a582, side: THREE.DoubleSide }),
    rock: pbr("rock_boulder_dry", { tile: 1.2, color: 0x8f8a80 }),
    sack: pbr("hessian_230", { tile: 0.6, color: 0xe8dcc0 }),
    copper: metal(METAL.copper, { roughness: 0.36, scratches: "rust_coarse_01", tile: 1.5 }),
    gold: metal(0xffc94d, { roughness: 0.26, scratches: "rust_coarse_01", tile: 2, metalness: 0.88, emissive: 0x3a2400 }),
    bronze: metal(0xd0a55c, { roughness: 0.28, scratches: "rust_coarse_01", tile: 1 }),
    brass: metal(METAL.brass, { roughness: 0.3 }),
    iron: metal(METAL.iron, { roughness: 0.5, scratches: "rust_coarse_01" }),
    dark: new THREE.MeshStandardMaterial({ color: 0x120c08, roughness: 0.95 }),
    flame: new THREE.MeshBasicMaterial({ color: 0xffc061, toneMapped: false }),
    red: new THREE.MeshStandardMaterial({ color: 0x9e2419, roughness: 0.42, metalness: 0.15 }),
    rubber: new THREE.MeshStandardMaterial({ color: 0x1c1c1c, roughness: 0.85 }),
    rim: new THREE.MeshStandardMaterial({ color: 0xc9a227, roughness: 0.5, metalness: 0.3 }),
    bed: metal(0x6d776f, { roughness: 0.62, scratches: "rust_coarse_01" }),
    drop: new THREE.MeshStandardMaterial({ color: 0xdfe9f2, roughness: 0.1, transparent: true, opacity: 0.55 }),
    smoke: new THREE.MeshBasicMaterial({ color: 0x111111 }),
  };
  return MAT;
}

// ───────────── the land: summit plateau, slopes, 18 hills, the Pamba river ─────────────
const riverZ = (x) => 100 + 8 * Math.sin(x / 37 + 0.6);
const HILLS = Array.from({ length: 18 }, (_, i) => {
  const th = ((-118 + i * (236 / 17) + (hash(i, 5) - 0.5) * 8) * Math.PI) / 180;
  const R = 135 + hash(i, 6) * 75;
  return { x: Math.sin(th) * R, z: -Math.cos(th) * R, h: 24 + hash(i, 7) * 16, s: 24 + hash(i, 8) * 12 };
});
function hAt(x, z) {
  const r = Math.hypot(x, z);
  let y = -52 * sm(17, 92, r);
  y += (2.2 * Math.sin(x * 0.061 + 1.3) * Math.sin(z * 0.047 + 0.4) + 1.1 * Math.sin(x * 0.13 + z * 0.09) + 0.6 * Math.sin(x * 0.27 - z * 0.21)) * sm(18, 34, r);
  for (const hl of HILLS) y += hl.h * Math.exp(-((x - hl.x) ** 2 + (z - hl.z) ** 2) / (2 * hl.s * hl.s));
  const dz = Math.abs(z - riverZ(x));
  if (r > 60) y = lerp(Math.min(y, -59), y, sm(5, 16, dz));
  return y;
}
// The path from the river (Pamba) up the front slope (Neelimala), switchbacks, to the foot of the steps.
const PATH = new THREE.CatmullRomCurve3([[13, 92], [-12, 84], [15, 72], [-13, 60], [12, 47], [-9, 35], [3, 24], [0, 15], [0, 9]].map(([x, z]) => new V3(x, 0, z)));
const PLEN = PATH.getLength();
const PS = PATH.getSpacedPoints(360);
const pathDist = (x, z) => {
  let d = 1e9;
  for (const p of PS) d = Math.min(d, (p.x - x) ** 2 + (p.z - z) ** 2);
  return Math.sqrt(d);
};
/** A point on the path `d` metres from the river end, on the ground. */
function pathAt(d) {
  const u = clamp01(d / PLEN);
  const p = PATH.getPointAt(u), q = PATH.getPointAt(Math.min(1, u + 0.002));
  return { x: p.x, z: p.z, y: hAt(p.x, p.z), rot: Math.atan2(q.x - p.x, q.z - p.z) };
}

const CACHE = {};
function landGeo() {
  if (CACHE.land) return CACHE.land;
  const g = new THREE.PlaneGeometry(560, 560, 170, 170);
  g.rotateX(-Math.PI / 2);
  const p = g.attributes.position, uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i) - 40;
    p.setZ(i, z);
    p.setY(i, hAt(x, z));
    uv.setXY(i, x, -z);
  }
  g.computeVertexNormals();
  return (CACHE.land = g);
}
function pathGeo() {
  if (CACHE.path) return CACHE.path;
  const pos = [], uv = [], idx = [];
  let v = 0;
  for (let i = 0; i < PS.length; i++) {
    const a = PS[Math.max(0, i - 1)], b = PS[Math.min(PS.length - 1, i + 1)];
    const tx = b.x - a.x, tz = b.z - a.z, l = Math.hypot(tx, tz) || 1;
    const nx = -tz / l, nz = tx / l, p = PS[i];
    if (i > 0) v += PS[i].distanceTo(PS[i - 1]);
    for (const s of [-1, 1]) {
      const x = p.x + nx * 1.25 * s, z = p.z + nz * 1.25 * s;
      const r = Math.hypot(x, z);
      pos.push(x, hAt(x, z) + (r < 17 ? 0.03 : 0.3), z);
      uv.push(s * 1.25, v);
    }
    if (i > 0) {
      const o = (i - 1) * 2;
      idx.push(o, o + 2, o + 1, o + 1, o + 2, o + 3);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return (CACHE.path = g);
}
/** Tree list over the hills: [x, y, z, trunk height, crown radius]. Kept off the plateau, path, river and the hero view. */
function treeList() {
  if (CACHE.trees) return CACHE.trees;
  const out = [];
  let n = 0;
  for (let gx = -240; gx <= 240; gx += 6.5)
    for (let gz = -250; gz <= 140; gz += 6.5) {
      n++;
      const x = gx + (hash(n, 1) - 0.5) * 6.5, z = gz + (hash(n, 2) - 0.5) * 6.5;
      const r = Math.hypot(x, z);
      if (r < 21 || hash(n, 3) < 0.06) continue;
      if (Math.abs(z - riverZ(x)) < 7) continue;
      if (z > 8 && z < 46 && Math.abs(x) < 11) continue;
      { const sx = 22, sz = 42, u = clamp01((x * sx + (z - 10) * sz) / (sx * sx + sz * sz)); if (z > 12 && Math.hypot(x - u * sx, z - 10 - u * sz) < 11) continue; }
      if (r < 130 && pathDist(x, z) < 4) continue;
      out.push([x, hAt(x, z), z, 6 + hash(n, 4) * 5, 4.8 + hash(n, 5) * 2.8]);
    }
  return (CACHE.trees = out);
}
/** A lumpy crown (icosahedron pushed in and out, sphere normals). */
function crownGeo() {
  if (CACHE.crownG) return CACHE.crownG;
  const g = new THREE.IcosahedronGeometry(1, 1);
  const p = g.attributes.position, nrm = g.attributes.normal;
  const v = new V3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i).normalize();
    const f = 1 + 0.16 * Math.sin(v.x * 7.1) * Math.sin(v.y * 5.3 + 1) * Math.sin(v.z * 6.7 + 2) + 0.08 * Math.sin(v.x * 13 + v.z * 11);
    nrm.setXYZ(i, v.x, v.y, v.z);
    p.setXYZ(i, v.x * f, v.y * f * (v.y < -0.3 ? 0.6 : 1), v.z * f);
  }
  return (CACHE.crownG = g);
}
/** Instanced forest: trunks (+ two leafy crowns each, varied greens). */
function forest(scene, list, { shadow = false, crowns = true, girth = 1 } = {}) {
  const M = mats();
  const tg = CACHE.trunkG ?? (CACHE.trunkG = new THREE.CylinderGeometry(0.22, 0.38, 1, 8, 1, true).translate(0, 0.5, 0));
  const trunks = new THREE.InstancedMesh(tg, M.bark, list.length);
  const cr = crowns ? new THREE.InstancedMesh(crownGeo(), M.leaves, list.length * 2) : null;
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), s = new V3(), p = new V3(), col = new THREE.Color();
  let ci = 0;
  list.forEach(([x, y, z, th, r], i) => {
    const gw = girth * (0.8 + hash(i, 13) * 0.6);
    m4.compose(p.set(x, y - 0.3, z), q.identity(), s.set(gw, th, gw));
    trunks.setMatrixAt(i, m4);
    if (!cr) return;
    for (let b = 0; b < 2; b++) {
      e.set(hash(i, 9 + b) * 0.6, hash(i, 10 + b) * 6.28, 0);
      const ox = b ? (hash(i, 11) - 0.5) * r * 1.1 : 0, oz = b ? (hash(i, 12) - 0.5) * r * 1.1 : 0, sc = b ? 0.72 : 1;
      m4.compose(p.set(x + ox, y + th - (b ? r * 0.25 : 0), z + oz), q.setFromEuler(e), s.set(r * sc, r * 0.7 * sc, r * sc));
      cr.setMatrixAt(ci, m4);
      col.setHSL(0.24 + hash(i, 14 + b) * 0.07, 0.28 + hash(i, 15) * 0.2, 0.26 + hash(i, 16 + b) * 0.16);
      cr.setColorAt(ci++, col);
    }
  });
  for (const im of cr ? [trunks, cr] : [trunks]) {
    im.castShadow = shadow;
    im.receiveShadow = true;
    im.instanceMatrix.needsUpdate = true;
    if (im.instanceColor) im.instanceColor.needsUpdate = true;
    im.computeBoundingSphere();
    scene.add(im);
  }
}/** The whole hill: land, path, forest (+ river water when asked). */
function land(scene, { river = false, shadowTrees = false } = {}) {
  const M = mats();
  const l = mesh(landGeo(), M.floor, false);
  scene.add(l);
  scene.add(mesh(pathGeo(), M.path, false));
  forest(scene, treeList(), { shadow: shadowTrees });
  let w = null;
  if (river) w = water(scene, { y: -56.5, size: 560, color: 0x2a4a40, tile: 3, wave: 0.25, fade: null });
  return { water: w };
}

// ───────────── the temple ─────────────
const ZC = -7.5; // sreekovil centre z (on the platform)
const PH = 4.5; // platform height = 18 steps × 0.25 m
const YB = PH + 1.2; // top of the granite base
const YW = YB + 2.3; // top of the walls
const YE = YW + 0.12, EX = 3.9, EZ = 4.7, RH = 3.1, YR = YE + RH, RR = EZ - EX; // hip roof
/** The roof's four faces [A, B, C, D] (eave left, eave right, top right, top left, seen from outside). */
function faces() {
  const v = (x, y, z) => new V3(x, y, z + ZC);
  return [
    [v(-EX, YE, EZ), v(EX, YE, EZ), v(0, YR, RR), v(0, YR, RR)],
    [v(EX, YE, EZ), v(EX, YE, -EZ), v(0, YR, -RR), v(0, YR, RR)],
    [v(EX, YE, -EZ), v(-EX, YE, -EZ), v(0, YR, -RR), v(0, YR, -RR)],
    [v(-EX, YE, -EZ), v(-EX, YE, EZ), v(0, YR, RR), v(0, YR, -RR)],
  ];
}
const ROWS = 7;
/** One row of roof sheets on all four faces (row 0 = eave), lifted `off` m off the roof. */
function sheetRow(j, off, gap = 0.014) {
  const pos = [];
  for (const [A, B, C, D] of faces()) {
    const u0 = j / ROWS + gap, u1 = (j + 1) / ROWS;
    const P0 = A.clone().lerp(D, u0), P1 = B.clone().lerp(C, u0), P2 = B.clone().lerp(C, u1), P3 = A.clone().lerp(D, u1);
    const n = new V3().subVectors(B, A).cross(new V3().subVectors(D, A)).normalize();
    const nc = Math.max(1, Math.round(P0.distanceTo(P1) / 0.9));
    for (let c = 0; c < nc; c++) {
      const s0 = c / nc + gap * 0.5, s1 = (c + 1) / nc - gap * 0.5;
      const q = [P0.clone().lerp(P1, s0), P0.clone().lerp(P1, s1), P3.clone().lerp(P2, s1), P3.clone().lerp(P2, s0)].map((p) => p.addScaledVector(n, off));
      for (const i of [0, 1, 2, 0, 2, 3]) pos.push(q[i].x, q[i].y, q[i].z);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  return worldUV(g);
}
function lathe(profile, mat, seg = 24) {
  return mesh(worldUV(new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), seg)), mat);
}
/**
 * The Sannidhanam (simplified Kerala temple): granite platform (4 courses), 18 steps with parapets and
 * their panchaloha covers, the sreekovil (granite base, wooden walls, door), the hip roof as frame /
 * wooden deck / copper rows / gold rows, ridge, 4 finials, flag post, lamps. `wood`/`wall` may be swapped
 * (the fire scene chars them). Everything starts visible; scenes hide what isn't built yet.
 */
function temple(scene, { wood, wall } = {}) {
  const M = mats();
  wood = wood ?? M.wood;
  wall = wall ?? M.wall;
  const P = { courses: [], plinth: [], steps: [], cov: [], frame: [], deck: [], copper: [], gold: [], finials: [], lamps: [], flames: [] };
  const add = (m) => (scene.add(m), m);
  // Platform: 4 granite courses + a paved top.
  for (let c = 0; c < 4; c++) P.courses.push(add(rbox(18 - c * 0.12, PH / 4 - 0.04, 16 - c * 0.12, M.blocks, 0, (c + 0.5) * (PH / 4) - 0.075, -6, null, { bevel: 0.05, uvShift: [c * 1.3, c * 0.7] })));
  P.cap = add(rbox(18.2, 0.16, 16.2, M.paving, 0, PH - 0.08, -6, null, { bevel: 0.03 }));
  // 18 steps (0.25 m rise, 0.35 m tread) from the plateau to the platform, front at z = 2 … 8.3.
  for (let i = 0; i < 18; i++) {
    const hgt = (i + 1) * 0.25, z = 2 + (17.5 - i) * 0.35;
    P.steps.push(add(rbox(3.4, hgt, 0.36, M.step, 0, hgt / 2, z, null, { bevel: 0.025, uvShift: [i * 0.37, 0] })));
    const cv = add(rbox(3.44, 0.05, 0.38, M.bronze, 0, hgt + 0.012, z, null, { bevel: 0.012 }));
    const fr = add(rbox(3.44, 0.25, 0.03, M.bronze, 0, hgt - 0.12, z + 0.185, null, { bevel: 0.008 }));
    P.cov.push([cv, fr]);
  }
  for (const s of [-1, 1]) {
    P.parapet = add(beam(new V3(s * 1.95, 0.75, 8.5), new V3(s * 1.95, PH + 0.7, 1.9), 0.45, 0.9, M.smooth));
    add(rbox(0.62, 1.3, 0.62, M.smooth, s * 1.95, 0.65, 8.6, null, { bevel: 0.04 }));
  }
  // Sreekovil base: 4 moulded granite courses.
  let y = PH;
  for (const [w, h, mat] of [[7.4, 0.45, M.blocks], [7.0, 0.3, M.smooth], [6.8, 0.2, M.smooth], [7.05, 0.25, M.smooth]]) {
    P.plinth.push(add(rbox(w, h, w + 1.6, mat, 0, y + h / 2, ZC, null, { bevel: 0.04, uvShift: [y, 0] })));
    y += h;
  }
  // Walls, corner posts, wall plate, door.
  const walls = new THREE.Group();
  walls.add(rbox(5.8, 2.3, 7.4, wall, 0, YB + 1.15, ZC, null, { bevel: 0.03 }));
  for (const [x, z] of [[-2.9, 3.7], [2.9, 3.7], [-2.9, -3.7], [2.9, -3.7], [-1.2, 3.7], [1.2, 3.7]]) walls.add(rbox(0.28, 2.3, 0.28, wood, x, YB + 1.15, ZC + z, null, { bevel: 0.03 }));
  walls.add(rbox(6.1, 0.2, 7.7, wood, 0, YW + 0.05, ZC, null, { bevel: 0.03 }));
  walls.add(rbox(1.5, 2.0, 0.12, M.brass, 0, YB + 1.0, ZC + 3.72, null, { bevel: 0.03 }));
  walls.add(rbox(1.1, 1.75, 0.14, M.dark, 0, YB + 0.92, ZC + 3.74, null, { bevel: 0.01 }));
  scene.add(walls);
  P.walls = walls;
  P.doorGlow = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 1.6), new THREE.MeshBasicMaterial({ color: 0xffb04a, toneMapped: false, transparent: true, opacity: 0 }));
  P.doorGlow.position.set(0, YB + 0.9, ZC + 3.82);
  scene.add(P.doorGlow);
  // Roof frame: rafters (eave → ridge/hip), purlins, hips, ridge, fascia.
  const F = faces();
  for (const [A, B, C, D] of F) {
    const n = new V3().subVectors(B, A).cross(new V3().subVectors(D, A)).normalize();
    const nr = Math.round(A.distanceTo(B) / 0.95);
    for (let i = 0; i <= nr; i++) {
      const s = i / nr;
      const a = A.clone().lerp(B, s).addScaledVector(n, -0.1), b = D.clone().lerp(C, s).addScaledVector(n, -0.1);
      if (a.distanceTo(b) > 0.3) P.frame.push(add(beam(a, b, 0.1, 0.16, wood)));
    }
    for (const u of [0.33, 0.66]) P.frame.push(add(beam(A.clone().lerp(D, u).addScaledVector(n, -0.02), B.clone().lerp(C, u).addScaledVector(n, -0.02), 0.08, 0.08, wood)));
    P.frame.push(add(beam(A.clone().addScaledVector(n, -0.05).add(new V3(0, -0.06, 0)), B.clone().addScaledVector(n, -0.05).add(new V3(0, -0.06, 0)), 0.08, 0.28, wood)));
    P.frame.push(add(beam(A, D, 0.16, 0.2, wood)));
  }
  P.frame.push(add(beam(new V3(0, YR, ZC - RR - 0.1), new V3(0, YR, ZC + RR + 0.1), 0.2, 0.24, wood)));
  for (let j = 0; j < ROWS; j++) {
    P.deck.push(add(mesh(sheetRow(j, 0.0, 0.004), wood)));
    P.copper.push(add(mesh(sheetRow(j, 0.035), M.copper)));
    P.gold.push(add(mesh(sheetRow(j, 0.06), M.gold)));
  }
  for (const L of [...P.deck, ...P.copper, ...P.gold]) L.material.side = THREE.DoubleSide;
  const ceil = new THREE.Mesh(new THREE.PlaneGeometry(EX * 2 - 0.1, EZ * 2 - 0.1), M.dark);
  ceil.rotation.x = Math.PI / 2;
  ceil.position.set(0, YE - 0.05, ZC);
  scene.add(ceil);
  P.ceil = ceil;
  P.ridge = add(rbox(0.3, 0.22, RR * 2 + 0.5, M.gold, 0, YR + 0.1, ZC, null, { bevel: 0.05 }));
  for (const z of [-0.6, -0.2, 0.2, 0.6]) {
    const f = lathe([[0, 0], [0.16, 0], [0.2, 0.1], [0.14, 0.22], [0.07, 0.3], [0.09, 0.42], [0.025, 0.72], [0, 0.74]], M.gold);
    f.position.set(0, YR + 0.18, ZC + z);
    P.finials.push(add(f));
  }
  // Flag post (gold-plated) on a stone pedestal, left of the path to the door.
  const flag = new THREE.Group();
  flag.add(rbox(1.3, 0.9, 1.3, M.smooth, 0, 0.45, 0, null, { bevel: 0.05 }));
  const pole = mesh(new THREE.CylinderGeometry(0.11, 0.19, 10.5, 20), M.gold);
  pole.position.y = 0.9 + 5.25;
  flag.add(pole);
  for (const h of [1.4, 4, 7, 9.8]) {
    const ring = mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.14, 20), M.gold);
    ring.position.y = h;
    flag.add(ring);
  }
  flag.position.set(-3.6, PH, -0.6);
  scene.add(flag);
  P.flag = flag;
  // Lamps: brass stands along the platform edge and both parapets, each with a small flame.
  const lampAt = [];
  for (let i = 0; i < 7; i++) lampAt.push([-8.4 + i * 1.1, PH, 1.7], [8.4 - i * 1.1, PH, 1.7]);
  for (let i = 0; i < 6; i++) {
    const u = (i + 0.5) / 6;
    for (const s of [-1, 1]) lampAt.push([s * 1.95, lerp(0.75, PH + 0.7, u) + 0.45, lerp(8.5, 1.9, u)]);
  }
  const lg = new THREE.Group();
  const fg = new THREE.ConeGeometry(0.05, 0.16, 10).translate(0, 0.08, 0);
  for (const [x, yy, z] of lampAt) {
    const l = lathe([[0, 0], [0.12, 0], [0.05, 0.05], [0.035, 0.34], [0.12, 0.38], [0.13, 0.42], [0, 0.42]], M.brass, 14);
    l.position.set(x, yy, z);
    l.castShadow = false;
    lg.add(l);
    const f = new THREE.Mesh(fg, M.flame);
    f.position.set(x, yy + 0.42, z);
    lg.add(f);
    P.flames.push(f);
  }
  scene.add(lg);
  P.lampGroup = lg;
  P.lampAt = lampAt;
  return P;
}
/** Visibility shortcuts. */
const show = (list, on) => list.forEach((m) => (Array.isArray(m) ? m.forEach((x) => (x.visible = on)) : (m.visible = on)));
function finished(P) {
  show(P.copper, false);
  show(P.deck, true);
  show(P.gold, true);
  show(P.frame, false);
}

// ───────────── people carrying loads (kept small / in the distance) ─────────────
const CARRIER = { Skin: SKIN.brown, Shirt: 0xd8ccb2, Pants: 0xefe8d6, Hair: 0x161010 };
function carrier(scene, kind, colors = CARRIER) {
  const M = mats();
  const p = person("Casual_Male", { height: 1.66, colors });
  scene.add(p.group);
  p.pose("Walk", 0);
  p.group.updateMatrixWorld(true);
  const head = (p.bones(/^head$/i)[0] ?? p.bones(/head/i)[0])?.p;
  const off = head ? 1.66 - head.y : 0.15;
  let load;
  if (kind === "stone") load = rbox(0.5, 0.24, 0.38, M.paving, 0, 0, 0, scene, { bevel: 0.03 });
  else if (kind === "beam") {
    load = rbox(0.18, 0.16, 2.6, M.wood, 0, 0, 0, scene, { bevel: 0.02 });
  } else {
    load = new THREE.Group();
    for (let i = 0; i < 3; i++) load.add(rbox(0.3, 0.06, 1.6, M.wood, (i - 1) * 0.1, 0.06 + (i % 2) * 0.05, 0, null, { bevel: 0.01 }));
    scene.add(load);
  }
  const pad = mesh(new THREE.TorusGeometry(0.09, 0.035, 8, 16), M.sack, false);
  pad.rotation.x = Math.PI / 2;
  scene.add(pad);
  return {
    p,
    load,
    /** Walk at (x, y, z) facing `rot`; the load rides on the head (or the shoulder for a beam). */
    place(x, y, z, rot, t, anim = "Walk") {
      p.group.position.set(x, y, z);
      p.group.rotation.y = rot;
      p.pose(anim, t);
      p.group.updateMatrixWorld(true);
      const hb = p.bones(/^head$/i)[0] ?? p.bones(/head/i)[0];
      const hp = hb ? hb.p : new V3(x, y + 1.5, z);
      if (kind === "beam") {
        const sh = p.bones(/shoulder|clavicle|upperarm/i).find((b) => /r/i.test(b.name.slice(-2))) ?? { p: hp.clone().add(new V3(0, -0.2, 0)) };
        load.position.set(sh.p.x, sh.p.y + 0.12, sh.p.z);
        load.rotation.set(0.12, rot, 0);
        pad.visible = false;
      } else {
        pad.position.set(hp.x, hp.y + off + 0.02, hp.z);
        load.position.set(hp.x, hp.y + off + (kind === "stone" ? 0.1 : 0.0), hp.z);
        load.rotation.set(0, rot + (kind === "stone" ? 0 : 0), 0);
      }
    },
    visible(on) {
      p.group.visible = on;
      load.visible = on;
      pad.visible = on && kind !== "beam";
    },
  };
}

// ───────────── 1 + 17. Hook / outro: the golden temple on its hilltop, two men carrying stone up ─────────────
function hero(c, tl, mode) {
  const scene = new THREE.Scene();
  realSky(scene, { hdri: GOLD, sunFrom: [-1, 0.5], target: [0, 3, -3], box: 22, fog: 0.004 });
  land(scene, { shadowTrees: true });
  const P = temple(scene);
  finished(P);
  const A = carrier(scene, "stone"), B = carrier(scene, "beam");
  const t0 = mode === "end" ? c.s(0) - 0.2 : 0;
  const keys = [
    { t: t0, p: [13, 6.5, 35], l: [0, 6.8, -2] },
    { t: t0 + (c.e(0) - c.s(0)) + 0.5, p: [11.5, 6.2, 32], l: [0, 6.6, -2] },
  ];
  return {
    scene,
    update(t) {
      cam(keys, t, 40);
      const lt = t - t0;
      // A climbs the 18 steps, B comes up the last bit of the path behind him.
      const za = 7.4 - lt * 0.42, zb = 11.6 - lt * 0.6;
      A.place(0.45, clamp01((8.3 - za) / 6.3) * PH, za, Math.PI, lt);
      B.place(-0.35, clamp01((8.3 - zb) / 6.3) * PH, zb, Math.PI, lt + 0.4);
      const la = win(t, t0 + 2.7, t0 + (c.e(0) - c.s(0)) + 0.6, 0.3, 0.3);
      if (la > 0.003) ui.label("load", "கருங்கல்", A.load.position.clone().add(new V3(0, 0.2, 0)), la, "");
    },
  };
}

// ───────────── 2-5. Valley: the hill in the forest, 1,260 m, 18 hills, the path from Pamba, no road ─────────────
function valley(c) {
  const scene = new THREE.Scene();
  realSky(scene, { hdri: SUNNY, sunFrom: [-0.8, 0.6], target: [0, 0, -4], box: 30, fog: 0.0014 });
  const L = land(scene, { river: true });
  const P = temple(scene);
  finished(P);
  const T0 = new V3(0, 12, ZC);
  const keys = [
    { t: c.s(0) - 0.5, p: [40, 95, 250], l: [0, -8, 0] },
    { t: c.e(0), p: [30, 80, 215], l: [0, -8, -10] },
    { t: at(c, 1, 0.6), p: [-10, 150, 250], l: [0, -30, -70] },
    { t: c.s(2), p: [38, 45, 195], l: [0, -24, 42] },
    { t: c.e(2), p: [30, 40, 185], l: [0, -24, 44] },
    { t: c.e(3) + 0.5, p: [22, 42, 178], l: [0, -20, 36] },
  ];
  const tHill = at(c, 1, 0.45);
  const nameP = new V3(-6, 2, 10);
  const pambaP = (() => { const q = pathAt(2); return new V3(q.x, q.y + 1, q.z); })();
  const neeliP = (() => { const q = pathAt(PLEN * 0.45); return new V3(q.x, q.y + 1, q.z); })();
  const peaks = HILLS.map((h) => new V3(h.x, hAt(h.x, h.z) + 3, h.z));
  const tr0 = c.s(2) + 0.2, tr1 = at(c, 2, 0.85);
  return {
    scene,
    update(t) {
      cam(keys, t, 40, 900);
      L.water.update(t);
      ui.label("name", "சபரிமலை", T0, win(t, at(c, 0, 0.12), c.e(1) + 0.2, 0.3, 0.3), "");
      ui.label("forest", "பெரியார் காடு", new V3(-60, hAt(-60, 30) + 16, 30), win(t, at(c, 0, 0.5), c.e(0) + 0.3, 0.3, 0.3), "good");
      const ah = win(t, c.s(1) + 0.1, at(c, 1, 0.5), 0.3, 0.3);
      ui.draw.push((X, tt) => {
        // Line 3: height badge, then the 18 hills numbered one by one.
        bigText(X, "1,260 m", 540, 390, '120px "Pop"', "#ffd23c", ah);
        bigText(X, "கடல் மட்டத்துல இருந்து", 540, 470, '56px "Head"', "#ffffff", ah);
        const an = win(t, tHill, c.e(1) + 0.3, 0.2, 0.3);
        if (an > 0.003) {
          peaks.forEach((v, i) => {
            const ai = an * k(t, tHill + i * 0.11, tHill + i * 0.11 + 0.2);
            const p = screen(v);
            if (ai < 0.01 || p.z > 1 || p.x < 30 || p.x > 1050 || p.y < 60 || p.y > 1500) return;
            X.save();
            X.globalAlpha = Math.min(1, ai * 1.3);
            for (const [lw, col] of [[14, "#14213d"], [7, "#ffd23c"]]) {
              X.lineWidth = lw;
              X.strokeStyle = col;
              X.beginPath();
              X.arc(p.x, p.y, 34 + 8 * Math.sin(tt * 3 + i), 0, Math.PI * 2);
              X.stroke();
            }
            X.restore();
          });
          bigText(X, "18 மலைகள்", 540, 420, '96px "Head"', "#ffffff", an);
        }
        // Line 4: the path traced from the river to the top.
        const ap = win(t, tr0 - 0.2, c.e(3) + 0.3, 0.3, 0.3);
        if (ap > 0.003) {
          const u = k(t, tr0, tr1);
          const n = Math.floor(u * (PS.length - 1));
          X.save();
          X.globalAlpha = Math.min(1, ap * 1.3);
          X.lineCap = X.lineJoin = "round";
          for (const [w, col] of [[22, "#14213d"], [11, "#ffd23c"]]) {
            X.lineWidth = w;
            X.strokeStyle = col;
            X.beginPath();
            for (let i = 0; i <= n; i++) {
              const q = PS[i];
              const p = screen(new V3(q.x, hAt(q.x, q.z) + 0.6, q.z));
              if (i === 0) X.moveTo(p.x, p.y);
              else X.lineTo(p.x, p.y);
            }
            X.stroke();
          }
          X.restore();
          bigText(X, "5 km", 540, 400, '130px "Pop"', "#ffd23c", ap * k(t, at(c, 2, 0.5), at(c, 2, 0.65)) * (1 - k(t, c.e(2), c.e(2) + 0.3)));
        }
        // Line 5: no road.
        const ar = win(t, c.s(3) + 0.1, c.e(3) + 0.4, 0.2, 0.3);
        if (ar > 0.003) {
          bigText(X, "ரோடு", 540, 300, '90px "Head"', "#ffffff", ar);
          cross(X, 540, 430, 140, ar);
        }
      });
      ui.label("pamba", "பம்பா ஆறு", pambaP, win(t, c.s(2) - 0.1, c.e(2) + 0.2, 0.3, 0.3), "cool");
      ui.label("neeli", "நீலிமலை", neeliP, win(t, at(c, 2, 0.35), c.e(3) + 0.2, 0.3, 0.3), "");
    },
  };
}

// ───────────── 6-7. Carry: men with headloads on the forest path; today a tractor ─────────────
function carry(c) {
  const scene = new THREE.Scene();
  const M = mats();
  realSky(scene, { hdri: FOREST, sunFrom: [0.9, -0.4], target: [0, 1, -8], box: 14, fog: 0.012 });
  // Ground climbing away from the camera (-z), forest floor; the path a lighter strip.
  const slope = (z) => -z * 0.14;
  const gg = new THREE.PlaneGeometry(90, 120, 90, 120);
  gg.rotateX(-Math.PI / 2);
  const gp = gg.attributes.position, gu = gg.attributes.uv;
  for (let i = 0; i < gp.count; i++) {
    const x = gp.getX(i), z = gp.getZ(i) - 30;
    gp.setZ(i, z);
    gp.setY(i, slope(z) + 0.25 * Math.sin(x * 0.7) * Math.sin(z * 0.5) * sm(2, 5, Math.abs(x)) + 0.06 * Math.sin(x * 3.1 + z * 2.3));
    gu.setXY(i, x, -z);
  }
  gg.computeVertexNormals();
  scene.add(mesh(gg, M.floor, false));
  const pg = new THREE.PlaneGeometry(2.4, 110, 4, 110);
  pg.rotateX(-Math.PI / 2);
  const pp = pg.attributes.position, pu = pg.attributes.uv;
  for (let i = 0; i < pp.count; i++) {
    const z = pp.getZ(i) - 30;
    pp.setZ(i, z);
    pp.setY(i, slope(z) + 0.05 + 0.06 * Math.sin(pp.getX(i) * 3.1 + z * 2.3));
    pu.setXY(i, pp.getX(i), -z);
  }
  pg.computeVertexNormals();
  scene.add(mesh(pg, M.path, false));
  // Tall trunks and crowns, boulders by the path.
  const tl = [];
  for (let i = 0; i < 70; i++) {
    const side = i % 2 ? 1 : -1;
    const z = 8 - hash(i, 2) * 85, x = side * ((z > -14 ? 5 : 2.8) + hash(i, 1) * 22);
    tl.push([x, slope(z), z, 34 + hash(i, 3) * 8, 0]);
  }
  forest(scene, tl, { shadow: true, crowns: false, girth: 2.2 });
  for (let i = 0; i < 10; i++) {
    const side = i % 2 ? 1 : -1, z = -3 - i * 6 - hash(i, 7) * 3, s = 0.5 + hash(i, 8) * 0.8;
    const r = mesh(worldUV(new THREE.DodecahedronGeometry(s, 1)), M.rock);
    r.scale.set(1.4, 0.45, 1.1);
    r.position.set(side * (1.9 + hash(i, 9) * 1.5), slope(z) + s * 0.12, z);
    r.rotation.set(hash(i, 10) * 3, hash(i, 11) * 3, 0);
    scene.add(r);
  }
  const A = carrier(scene, "stone"), B = carrier(scene, "beam");
  // The tractor (nose to -z) with a trailer of sacks.
  const tr = new THREE.Group();
  const body = new THREE.Group();
  body.add(rbox(0.8, 0.72, 1.7, M.red, 0, 1.05, -0.95, null, { bevel: 0.08 }));
  body.add(rbox(0.74, 0.62, 0.06, M.iron, 0, 1.0, -1.82, null, { bevel: 0.02 }));
  body.add(rbox(0.95, 0.62, 1.05, M.red, 0, 0.95, 0.25, null, { bevel: 0.06 }));
  for (const s of [-1, 1]) {
    body.add(rbox(0.5, 0.07, 1.2, M.red, s * 0.86, 1.55, 0.35, null, { bevel: 0.03 }));
    body.add(rbox(0.06, 0.5, 1.2, M.red, s * 0.62, 1.3, 0.35, null, { bevel: 0.02 }));
  }
  body.add(rbox(0.46, 0.12, 0.42, M.rubber, 0, 1.46, 0.5, null, { bevel: 0.04 }));
  body.add(rbox(0.46, 0.4, 0.08, M.rubber, 0, 1.68, 0.72, null, { bevel: 0.03 }));
  const ex = mesh(new THREE.CylinderGeometry(0.045, 0.05, 0.9, 10), M.iron);
  ex.position.set(0.28, 1.8, -1.2);
  body.add(ex);
  const sw = mesh(new THREE.TorusGeometry(0.18, 0.02, 8, 24), M.rubber);
  sw.rotation.x = -1.1;
  sw.position.set(0, 1.75, 0.05);
  body.add(sw);
  tr.add(body);
  const wheels = [];
  const wheel = (r, w, x, y, z) => {
    const g = new THREE.Group();
    const tyre = mesh(new THREE.CylinderGeometry(r, r, w, 28), M.rubber);
    tyre.rotation.z = Math.PI / 2;
    g.add(tyre);
    const hub = mesh(new THREE.CylinderGeometry(r * 0.55, r * 0.55, w + 0.02, 18), M.rim);
    hub.rotation.z = Math.PI / 2;
    g.add(hub);
    for (let i = 0; i < 10; i++) {
      const lug = rbox(w + 0.03, 0.06, 0.12, M.rubber, 0, 0, 0, null, { bevel: 0.01 });
      const a = (i / 10) * Math.PI * 2;
      lug.position.set(0, Math.cos(a) * r, Math.sin(a) * r);
      lug.rotation.x = -a;
      g.add(lug);
    }
    g.position.set(x, y, z);
    g.userData.r = r;
    tr.add(g);
    wheels.push(g);
  };
  wheel(0.72, 0.38, -0.82, 0.72, 0.35);
  wheel(0.72, 0.38, 0.82, 0.72, 0.35);
  wheel(0.38, 0.2, -0.56, 0.38, -1.45);
  wheel(0.38, 0.2, 0.56, 0.38, -1.45);
  tr.add(rbox(0.12, 0.12, 1.2, M.iron, 0, 0.62, 1.3, null, { bevel: 0.02 }));
  // Trailer
  tr.add(rbox(1.75, 0.12, 2.6, M.bed, 0, 0.9, 3.25, null, { bevel: 0.02 }));
  for (const s of [-1, 1]) tr.add(rbox(0.06, 0.45, 2.6, M.bed, s * 0.86, 1.15, 3.25, null, { bevel: 0.01 }));
  tr.add(rbox(1.75, 0.45, 0.06, M.bed, 0, 1.15, 4.53, null, { bevel: 0.01 }));
  tr.add(rbox(1.75, 0.45, 0.06, M.bed, 0, 1.15, 1.97, null, { bevel: 0.01 }));
  wheel(0.4, 0.22, -0.98, 0.4, 3.25);
  wheel(0.4, 0.22, 0.98, 0.4, 3.25);
  for (let i = 0; i < 8; i++) tr.add(rbox(0.72, 0.34, 0.5, M.sack, ((i % 2) - 0.5) * 0.78, 1.15 + Math.floor(i / 4) * 0.33, 2.4 + (Math.floor(i / 2) % 2) * 0.62 + Math.floor(i / 4) * 0.3, null, { bevel: 0.12 }));
  scene.add(tr);
  const tS = c.s(1);
  const keys = [
    { t: c.s(0) - 0.5, p: [5, slope(15) + 3.6, 15], l: [0.2, slope(-6) + 1.0, -6] },
    { t: c.e(0) + 0.2, p: [4, slope(12) + 3.4, 12], l: [0, slope(-9) + 1.0, -9] },
    { t: tS - 0.1, p: [-3.2, slope(13) + 3.6, 13], l: [0.3, slope(-4) + 1.2, -4] },
    { t: c.e(1) + 0.5, p: [-2.8, slope(10) + 3.4, 10], l: [0.2, slope(-8) + 1.2, -8] },
  ];
  return {
    scene,
    update(t) {
      cam(keys, t, 40);
      const lt = t - c.s(0) + 0.5;
      const za = -2 - lt * 0.95, zb = -4.6 - lt * 0.95;
      A.place(0.5, slope(za), za, Math.PI, lt);
      B.place(-0.45, slope(zb), zb, Math.PI, lt + 0.4);
      const on = t < tS - 0.05;
      A.visible(on);
      B.visible(on);
      ui.label("st", "கருங்கல்", A.load.position.clone().add(new V3(0, 0.2, 0)), win(t, at(c, 0, 0.12), at(c, 0, 0.52), 0.25, 0.2), "");
      ui.label("bm", "மரம்", B.load.position.clone().add(new V3(0, 0.1, -1.1)), win(t, at(c, 0, 0.52), c.e(0), 0.25, 0.2), "good");
      // Tractor crawls up the path from behind the camera.
      tr.visible = !on;
      const d = (t - tS) * 1.6;
      const z = -1 - d;
      tr.position.set(0.1, slope(z), z);
      tr.rotation.x = Math.atan(0.14);
      for (const w of wheels) w.rotation.x = -d / w.userData.r;
      ui.label("tr", "இன்னைக்கு", new V3(0.1, slope(z) + 2.3, z - 0.6), win(t, at(c, 1, 0.2), c.e(1) + 0.4, 0.3, 0.3), "cool");
    },
  };
}

// ───────────── 8. Fire: the old shrine chars and falls; smoke ─────────────
function fire(c) {
  const scene = new THREE.Scene();
  realSky(scene, { hdri: OVER, sunFrom: [-1, 0.6], target: [0, 4, -5], box: 20, fog: 0.008 });
  land(scene);
  const wood = pbr("raw_wooden_floor_01", { tile: 1.6, color: 0xb07a4c });
  const wall = pbr("raw_wooden_floor_01", { tile: 1.8, color: 0x8a5a38, rotation: Math.PI / 2 });
  const P = temple(scene, { wood, wall });
  show(P.copper, false);
  show(P.gold, false);
  show(P.cov, false);
  show(P.finials, false);
  P.ridge.visible = false;
  P.flag.visible = false;
  P.lampGroup.visible = false;
  show(P.frame, true);
  const W0 = new THREE.Color(0xb07a4c), W1 = new THREE.Color(0x8a5a38), CH = new THREE.Color(0x17120f);
  const smoke = sprites(scene, 26, { map: T.soft, color: 0x3a3632 });
  const tB = at(c, 0, 0.12), tC = at(c, 0, 0.45), tGone0 = at(c, 0, 0.6), tGone1 = at(c, 0, 0.75);
  const keys = [
    { t: c.s(0) - 0.5, p: [14, 6.5, 30], l: [0, 6.5, -6] },
    { t: c.e(0) + 0.5, p: [11, 7.0, 25], l: [0, 5.8, -6] },
  ];
  const roofParts = [...P.deck, ...P.frame];
  return {
    scene,
    update(t) {
      cam(keys, t, 40);
      const ch = k(t, tB, tC);
      wood.color.lerpColors(W0, CH, ch);
      wall.color.lerpColors(W1, CH, ch);
      // Roof deck rows drop away from the top, then the whole charred shell goes.
      P.deck.forEach((d, j) => (d.visible = t < lerp(tC, tGone0, (ROWS - j) / ROWS)));
      const gone = k(t, tGone0, tGone1);
      for (const m of [...P.frame, P.walls, P.ceil]) m.visible = gone < 0.98;
      P.walls.scale.y = Math.max(0.001, 1 - gone);
      smoke.forEach((s, i) => {
        const u = fract(t * 0.22 + hash(i, 3));
        const a = win(t, tB, c.e(0) + 0.4, 0.6, 0.8) * Math.sin(u * Math.PI) * 0.75;
        setSprite(s, (hash(i, 4) - 0.5) * 6 + u * 4, YW + u * 16, ZC + (hash(i, 5) - 0.5) * 6, 3 + u * 9, a);
      });
      ui.draw.push((X) => {
        bigText(X, "1950", 540, 400, '150px "Pop"', "#ffffff", win(t, c.s(0) + 0.05, tGone0, 0.3, 0.3));
      });
    },
  };
}

// ───────────── 9-10. Base: granite courses, then the 18 steps one by one ─────────────
function base(c) {
  const scene = new THREE.Scene();
  realSky(scene, { hdri: SUNNY, sunFrom: [-1, 0.7], target: [0, 3, -4], box: 16, fog: 0.004 });
  land(scene, { shadowTrees: true });
  const P = temple(scene);
  for (const m of [P.walls, P.doorGlow, P.ceil, P.ridge, P.flag, P.lampGroup]) m.visible = false;
  show([...P.frame, ...P.deck, ...P.copper, ...P.gold, ...P.finials], false);
  show(P.cov, false);
  const drop = [...P.courses, P.cap, ...P.plinth];
  const base0 = drop.map((m) => m.position.y);
  const tD0 = at(c, 0, 0.05), tD1 = at(c, 0, 0.9);
  const tS0 = at(c, 1, 0.02), tS1 = at(c, 1, 0.58), tName = at(c, 1, 0.64);
  const stepY = P.steps.map((m) => m.position.y);
  const keys = [
    { t: c.s(0) - 0.5, p: [16, 17, 24], l: [0, 2.2, -5] },
    { t: c.e(0), p: [13, 13, 21], l: [0, 2.4, -4] },
    { t: at(c, 1, 0.3), p: [10, 4.5, 21], l: [0, 2.6, 3] },
    { t: c.e(1) + 0.5, p: [8, 4.2, 20], l: [0, 2.8, 2.5] },
  ];
  return {
    scene,
    update(t) {
      cam(keys, t, 40);
      drop.forEach((m, i) => {
        const a = tD0 + (i / drop.length) * (tD1 - tD0);
        const u = k(t, a, a + 0.35);
        m.visible = u > 0.001;
        m.position.y = base0[i] + (1 - u) * 2.5;
      });
      P.steps.forEach((m, i) => {
        const a = tS0 + (i / 18) * (tS1 - tS0);
        const u = k(t, a, a + 0.18);
        m.visible = u > 0.001;
        m.position.y = stepY[i] + (1 - u) * 0.6;
      });
      ui.label("gr", "கருங்கல்", new V3(-6, PH + 0.3, 2), win(t, at(c, 0, 0.3), c.e(0) + 0.2, 0.3, 0.3), "");
      const n = Math.min(18, Math.floor(((t - tS0) / (tS1 - tS0)) * 18) + 1);
      ui.draw.push((X, tt) => {
        const ac = win(t, tS0, tName - 0.05, 0.2, 0.2);
        if (ac > 0.003 && n > 0) {
          const top = P.steps[n - 1];
          const p = screen(new V3(1.9, top.position.y * 2, top.position.z));
          bigText(X, String(n), Math.min(940, p.x + 70), p.y, '110px "Pop"', "#ffd23c", ac);
        }
        const an = win(t, tName, c.e(1) + 0.5, 0.2, 0.2);
        nameTag(X, "பதினெட்டாம் படி", 540, 380, an, { font: '96px "Head"' });
        const q = screen(new V3(0, 2.3, 5.2));
        sparkles(X, q.x, q.y, 220, an, tt, 8, 17);
      });
    },
  };
}

// ───────────── 11-12. Roof: the wooden frame + deck, then rain running off the slope ─────────────
function roof(c) {
  const scene = new THREE.Scene();
  realSky(scene, { hdri: OVER, sunFrom: [-1, 0.6], target: [0, 7, ZC], box: 12, fog: 0.012 });
  land(scene);
  const P = temple(scene);
  for (const m of [P.ridge, P.flag, P.lampGroup, P.doorGlow]) m.visible = false;
  show([...P.copper, ...P.gold, ...P.finials, ...P.cov], false);
  const tF0 = at(c, 0, 0.02), tF1 = at(c, 0, 0.4), tK0 = at(c, 0, 0.4), tK1 = at(c, 0, 0.75);
  const rain = dots(scene, 260, mats().drop, 0.018, 5);
  rain.castShadow = false;
  const run = dots(scene, 60, mats().drop, 0.03, 8);
  run.castShadow = false;
  const F = faces();
  const tR = c.s(1) - 0.3;
  const keys = [
    { t: c.s(0) - 0.5, p: [13, 9.5, 12], l: [0, 8.6, ZC] },
    { t: c.e(0), p: [11.5, 10, 9], l: [0, 8.8, ZC] },
    { t: c.e(1) + 0.5, p: [10.5, 8.8, 7], l: [0, 8.6, ZC + 1] },
  ];
  const slopeAt = (j, u) => {
    const [A, B, C, D] = F[j];
    const s = 0.5;
    return A.clone().lerp(B, s).lerp(D.clone().lerp(C, s), 1 - u);
  };
  return {
    scene,
    update(t) {
      cam(keys, t, 40);
      P.frame.forEach((m, i) => (m.visible = t > tF0 + (i / P.frame.length) * (tF1 - tF0)));
      P.deck.forEach((m, j) => (m.visible = t > tK0 + (j / ROWS) * (tK1 - tK0)));
      P.ceil.visible = t > tK0;
      // Rain falling (line 12 and a little before).
      const ra = k(t, tR, tR + 0.6);
      for (let i = 0; i < 260; i++) {
        if (ra < 0.01 || hash(i, 1) > ra) {
          setDot(rain, i, 0, -99, 0, 0.0001);
          continue;
        }
        const u = fract(t * 1.4 + hash(i, 2));
        setDot(rain, i, (hash(i, 3) - 0.5) * 16, YR + 4 - u * 12, ZC + (hash(i, 4) - 0.5) * 14 + 3, 1, 14, 1);
      }
      rain.instanceMatrix.needsUpdate = true;
      // Water sliding down the front and right faces, falling off the eaves.
      for (let i = 0; i < 60; i++) {
        if (ra < 0.01) {
          setDot(run, i, 0, -99, 0, 0.0001);
          continue;
        }
        const j = i % 2, u = fract(t * 0.55 + hash(i, 5));
        const [A, B, C, D] = F[j];
        const s = 0.1 + hash(i, 6) * 0.8;
        const n = new V3().subVectors(B, A).cross(new V3().subVectors(D, A)).normalize();
        let p;
        if (u < 0.75) p = D.clone().lerp(C, s).lerp(A.clone().lerp(B, s), u / 0.75).addScaledVector(n, 0.07);
        else {
          const e = A.clone().lerp(B, s).addScaledVector(n, 0.07);
          const f = (u - 0.75) / 0.25;
          p = e.add(new V3(n.x * f * 0.6, -f * f * 3, n.z * f * 0.6));
        }
        setDot(run, i, p.x, p.y, p.z, 1, 1.3, 1);
      }
      run.instanceMatrix.needsUpdate = true;
      const al = win(t, at(c, 0, 0.45), c.e(0) + 0.3, 0.3, 0.3);
      ui.label("slope", "சாய்வான கூரை", slopeAt(0, 0.45), al, "");
      const aa = win(t, c.s(1) + 0.1, c.e(1) + 0.4, 0.25, 0.3);
      ui.draw.push((X) => {
        if (aa < 0.003) return;
        for (const j of [0, 1]) {
          const p = screen(slopeAt(j, 0.15)), q = screen(slopeAt(j, 0.85));
          const ang = Math.atan2(q.y - p.y, q.x - p.x);
          arrow(X, (p.x + q.x) / 2 - Math.cos(ang) * 40, (p.y + q.y) / 2 - Math.sin(ang) * 40, ang, Math.min(220, Math.hypot(q.x - p.x, q.y - p.y) * 0.8), aa, "#5fd3ff", 30);
        }
        bigText(X, "மழைத்தண்ணி ஓடிடும்", 540, 400, '80px "Head"', "#ffffff", aa);
      });
    },
  };
}

// ───────────── 13-15. Metal: copper sheets, panchaloha on the steps (1985), gold sheets (1998) ─────────────
function metalScene(c) {
  const scene = new THREE.Scene();
  realSky(scene, { hdri: SUNNY, sunFrom: [-1, 0.8], target: [0, 5, -3], box: 16, fog: 0.004 });
  land(scene, { shadowTrees: true });
  const P = temple(scene);
  for (const m of [P.flag, P.lampGroup, P.doorGlow]) m.visible = false;
  show(P.frame, false);
  const tC0 = at(c, 0, 0.08), tC1 = at(c, 0, 0.7);
  const tS0 = at(c, 1, 0.15), tS1 = at(c, 1, 0.75);
  const tG0 = at(c, 2, 0.05), tG1 = at(c, 2, 0.5);
  const keys = [
    { t: c.s(0) - 0.5, p: [12, 12, 12], l: [0, 8.8, ZC] },
    { t: c.e(0), p: [10, 11.5, 10], l: [0, 8.9, ZC] },
    { t: c.s(1) + 0.2, p: [7, 3.6, 17], l: [0, 2.4, 4] },
    { t: c.e(1), p: [6, 3.2, 15.5], l: [0, 2.5, 4] },
    { t: c.s(2) + 0.3, p: [14, 9, 16], l: [0, 7.6, ZC] },
    { t: c.e(2) + 0.5, p: [15, 7, 21], l: [0, 6.8, ZC + 1] },
  ];
  return {
    scene,
    update(t) {
      cam(keys, t, 40);
      P.copper.forEach((m, j) => (m.visible = t > tC0 + (j / ROWS) * (tC1 - tC0)));
      P.gold.forEach((m, j) => (m.visible = t > tG0 + (j / ROWS) * (tG1 - tG0)));
      const gDone = t > tG1;
      P.ridge.visible = gDone;
      show(P.finials, gDone);
      P.cov.forEach((cv, i) => cv.forEach((m) => (m.visible = t > tS0 + (i / 18) * (tS1 - tS0))));
      ui.label("cu", "செம்பு தகடு", new V3(EX * 0.45, YE + RH * 0.45, ZC + EZ * 0.55), win(t, at(c, 0, 0.3), c.e(0) + 0.2, 0.3, 0.3), "hot");
      ui.label("pl", "ஐம்பொன்", new V3(0.6, 1.0, 6.9), win(t, at(c, 1, 0.4), c.e(1) + 0.2, 0.3, 0.3), "");
      ui.label("au", "தங்கம்", new V3(EX * 0.35, YE + RH * 0.4, ZC + EZ * 0.55), win(t, at(c, 2, 0.5), c.e(2) + 0.4, 0.3, 0.3), "");
      ui.draw.push((X, tt) => {
        bigText(X, "1985", 540, 400, '150px "Pop"', "#ffd23c", win(t, c.s(1), c.e(1) + 0.3, 0.3, 0.2));
        const a = win(t, c.s(2), c.e(2) + 0.5, 0.3, 0.2);
        bigText(X, "1998", 540, 400, '150px "Pop"', "#ffd23c", a);
        const q = screen(new V3(0, YE + RH * 0.5, ZC + 2));
        sparkles(X, q.x, q.y, 300, a * k(t, tG1 - 0.2, tG1 + 0.3), tt, 9, 5);
      });
    },
  };
}

// ───────────── 16. Dusk: lamps lit, the gold roof glowing in the forest ─────────────
function dusk(c) {
  const scene = new THREE.Scene();
  realSky(scene, { hdri: GOLD, sunFrom: [1, -0.3], target: [0, 4, -4], box: 20, exposure: 0.42, bg: 0.7, fog: 0.006 });
  land(scene);
  const P = temple(scene);
  finished(P);
  P.doorGlow.material.opacity = 0.9;
  const glow = sprites(scene, P.flames.length, { map: T.soft, color: 0xffa040, blending: THREE.AdditiveBlending });
  const pl = new THREE.PointLight(0xffa24a, 0, 16, 1.6);
  pl.position.set(0, PH + 2.2, 0);
  scene.add(pl);
  const pl2 = new THREE.PointLight(0xffa24a, 0, 12, 1.6);
  pl2.position.set(0, 2.5, 7.5);
  scene.add(pl2);
  const devotee = (x, z, r) => {
    const d = person("Casual_Male", { height: 1.66, colors: { Skin: SKIN.brown, Shirt: 0x15151a, Pants: 0x15151a, Hair: 0x161010 } });
    d.group.position.set(x, 0, z);
    d.group.rotation.y = r;
    scene.add(d.group);
    return d;
  };
  const D1 = devotee(0.5, 10.5, Math.PI), D2 = devotee(-1.0, 12.2, Math.PI + 0.2);
  const keys = [
    { t: c.s(0) - 0.5, p: [9, 4, 31], l: [0, 6.5, -4] },
    { t: c.e(0) + 0.5, p: [14, 9, 44], l: [0, 6, -5] },
  ];
  return {
    scene,
    update(t) {
      cam(keys, t, 40);
      const li = k(t, c.s(0) - 0.3, at(c, 0, 0.35));
      P.flames.forEach((f, i) => {
        const on = li > hash(i, 3) * 0.9;
        f.visible = on;
        f.scale.y = 1 + 0.15 * Math.sin(t * 9 + i);
        const q = P.lampAt[i];
        setSprite(glow[i], q[0], q[1] + 0.5, q[2], 0.9, on ? 0.55 : 0);
      });
      pl.intensity = 30 * li;
      pl2.intensity = 18 * li;
      P.doorGlow.material.opacity = 0.9 * li;
      D1.pose("Idle", t);
      D2.pose("Idle", t + 0.7);
    },
  };
}

/** Thumbnail = the hook shot (golden temple on the hill, men carrying stone). */
export const THUMB = {
  at: 2.0,
  y: 130,
  centerY: 330,
  lines: [
    { text: "காட்டு மலை உச்சியில", kind: "ink", size: 92 },
    { text: "கோயில் <em>எப்படி?</em>", kind: "banner", size: 104 },
    { text: "வாங்க <em>பாக்கலாம்</em>", kind: "banner", size: 72, y: 0, color: "#0b1d4a", stroke: "#030a1f", tilt: 0.025 },
  ],
};

export const SCENES = {
  hook: (c, tl) => hero(c, tl, "start"),
  valley,
  carry,
  fire,
  base,
  roof,
  metal: metalScene,
  dusk,
  outro: (c, tl) => hero(c, tl, "end"),
};
