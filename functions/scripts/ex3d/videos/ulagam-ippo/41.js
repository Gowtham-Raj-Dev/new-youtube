/**
 * Ulagam Ippo 41 "Ooruni And Kulam": why an old Tamil village kept TWO ponds.
 * Build-it story: one pond in the middle of the village → drinking, bathing, washing, cattle all in it →
 * the water turns murky → people fall sick → a second pond is dug beside it, for drinking water only →
 * no bathing, no washing, no cattle → a fence round it → bathing/washing/cattle stay in the old pond →
 * dirt stays there, the drinking water stays clean → some villages: water only in clay pots → the Kural
 * (215) already compares a wise man's wealth to a full ooruni → Ramanathapuram villages still have them →
 * name: ஊருணி → loops back to the hook (both ponds, side by side).
 *
 * Layout (world units, ground y = 0): the kulam (old pond) at z = -2.2, the ooruni (drinking pond) in
 * front of it at z = +2.5, so the two stack top/bottom in the portrait frame. Both are square stepped
 * tanks (5 levels). Motion is calm: every grow/move is ease/k only, no overshoot.
 */
import { THREE, V3, ui, camera, W, H, clamp01, ease, lerp, k, win, fract, hash, sky, lights, box, dots, setDot, sprites, setSprite, glide, tex, blotch } from "/core.js";
import { loadPeople, person, SKIN } from "/kit/people.js";
import { cross, tick, arrow, sparkles, nameTag } from "/kit/icons.js";

export async function preload() {
  await loadPeople(["Casual_Female", "Casual_Male"]);
}

// ───────────── helpers ─────────────
const at = (c, i, f) => c.s(i) + (c.e(i) - c.s(i)) * f;
const screen = (v) => {
  const p = v.clone().project(camera);
  return { x: ((p.x + 1) / 2) * W, y: ((1 - p.y) / 2) * H };
};
const std = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.6, metalness: 0, ...o });
function mesh(g, m, shadow = true) {
  const o = new THREE.Mesh(g, m);
  o.castShadow = o.receiveShadow = shadow;
  return o;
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
/** Walk along keys [{t, p:[x,y,z], ry?}]: linear between keys, heading from the move (or the key's ry). */
function track(keys, t) {
  const n = keys.length;
  if (t <= keys[0].t) return { p: keys[0].p, ry: keys[0].ry ?? head(keys[0].p, keys[1].p), moving: false };
  if (t >= keys[n - 1].t) {
    const l = keys[n - 1];
    return { p: l.p, ry: l.ry ?? head(keys[n - 2].p, l.p), moving: false };
  }
  let i = 0;
  while (i < n - 2 && t > keys[i + 1].t) i++;
  const a = keys[i], b = keys[i + 1];
  const f = clamp01((t - a.t) / (b.t - a.t));
  const p = [0, 1, 2].map((j) => lerp(a.p[j], b.p[j], f));
  const still = Math.hypot(b.p[0] - a.p[0], b.p[2] - a.p[2]) < 0.01;
  return { p, ry: still ? b.ry ?? a.ry ?? 0 : head(a.p, b.p), moving: !still };
}
const head = (a, b) => Math.atan2(b[0] - a[0], b[2] - a[2]);
/** Smooth angle blend (shortest way). */
function turn(a, b, f) {
  let d = b - a;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return a + d * f;
}

// ───────────── materials ─────────────
const MAT = {};
function mats() {
  if (MAT.earth) return MAT;
  const eTex = tex(512, (g, s, r) => blotch(g, s, r, "#d4875a", [[40, 60, ["#c97c4c", "#dc9566", "#cf8556", "#d99a6a"], 0.5]], [[6000, 1.3, ["#ad6a42", "#eaa97c"], 0.35]]), { repeat: [0.12, 0.12], seed: 411 });
  MAT.earth = std(0xffffff, { map: eTex, roughness: 0.95 });
  const lTex = tex(256, (g, s, r) => blotch(g, s, r, "#d4875a", [[20, 40, ["#c97c4c", "#dc9566", "#cf8556"], 0.5]], [[1500, 1.3, ["#ad6a42", "#eaa97c"], 0.35]]), { repeat: [1, 1], seed: 412 });
  MAT.lid = std(0xffffff, { map: lTex, roughness: 0.95 });
  MAT.path = std(0xe8b384, { roughness: 0.95 });
  MAT.stoneA = std(0xe2cba4, { roughness: 0.8 });
  MAT.stoneB = std(0xcdb08a, { roughness: 0.8 });
  MAT.floor = std(0xb89a74, { roughness: 0.9 });
  MAT.rim = std(0xf0dfbf, { roughness: 0.75 });
  MAT.field = std(0x7cc455, { roughness: 0.95 });
  MAT.field2 = std(0x95d464, { roughness: 0.95 });
  MAT.bund = std(0xb7804f, { roughness: 0.95 });
  MAT.wall = std(0xf6e6c6, { roughness: 0.85 });
  MAT.roof = std(0xc8582e, { roughness: 0.7 });
  MAT.door = std(0x6e4424, { roughness: 0.8 });
  MAT.trunk = std(0x8a5a32, { roughness: 0.9 });
  MAT.leaf = std(0x3f9a3a, { roughness: 0.8 });
  MAT.crown = std(0x4fae44, { roughness: 0.85 });
  MAT.wood = std(0x8a5a32, { roughness: 0.85 });
  MAT.rail = std(0xa8743e, { roughness: 0.85 });
  MAT.pot = std(0xc4572a, { roughness: 0.6 });
  MAT.cow = std(0xf6f1e6, { roughness: 0.8 });
  MAT.cowPatch = std(0x9a6a44, { roughness: 0.8 });
  MAT.horn = std(0xe9dcc0, { roughness: 0.6 });
  MAT.nose = std(0xe8a0a0, { roughness: 0.6 });
  MAT.hoof = std(0x3b2a20, { roughness: 0.8 });
  MAT.slab = std(0x9fa3a8, { roughness: 0.85 });
  MAT.cloth = [std(0xe2456a), std(0x2a9df4), std(0xffc93c), std(0x2fa36b)];
  MAT.basket = std(0xc9a25a, { roughness: 0.9 });
  MAT.scum = std(0x6b5a2a, { roughness: 0.9 });
  MAT.algae = std(0x5d8a2a, { roughness: 0.9 });
  MAT.rain = std(0x8fd6ff, { roughness: 0.2 });
  MAT.leafPaper = std(0xe9cf8e, { roughness: 0.75 });
  MAT.board = std(0x7a4a26, { roughness: 0.7 });
  MAT.string = std(0xc0392b, { roughness: 0.7 });
  MAT.pin = std(0xe8261c, { roughness: 0.4 });
  MAT.pinHead = std(0xffffff, { roughness: 0.4 });
  return MAT;
}
/** Water texture: soft light ripples on white (the material colour gives the hue). */
let RIP = null;
function rippleTex() {
  if (RIP) return RIP;
  const c = document.createElement("canvas");
  c.width = c.height = 256;
  const g = c.getContext("2d");
  g.fillStyle = "#e9eef2";
  g.fillRect(0, 0, 256, 256);
  g.lineWidth = 3;
  for (let i = 0; i < 26; i++) {
    const x = hash(i, 1) * 256, y = hash(i, 2) * 256, r = 14 + hash(i, 3) * 34;
    g.strokeStyle = i % 3 ? "rgba(255,255,255,.85)" : "rgba(170,185,200,.5)";
    g.beginPath();
    g.ellipse(x, y, r, r * 0.35, 0, Math.PI * 0.1, Math.PI * 0.9);
    g.stroke();
  }
  RIP = new THREE.CanvasTexture(c);
  RIP.wrapS = RIP.wrapT = THREE.RepeatWrapping;
  RIP.colorSpace = THREE.SRGBColorSpace;
  return RIP;
}
const CLEAR = new THREE.Color(0x2fa8f0);
const MURKY = new THREE.Color(0x7f7a3a);
function waterMat(color) {
  const t = rippleTex().clone();
  t.needsUpdate = true;
  t.repeat.set(1.4, 1.4);
  return std(color, { map: t, roughness: 0.12, metalness: 0.05 });
}

// ───────────── the village ─────────────
const LH = 0.22, NL = 5, D = 0.2; // step height, levels, step inset
const KUL = { x: 0, z: -2.2, R: 2.0 }; // the old pond → the kulam
const OOR = { x: 0, z: 2.5, R: 1.7 }; // the new drinking pond → the ooruni
const FH = OOR.R + 0.35; // fence half-size round the ooruni
const WL_K = -0.42, WL_O = -0.3; // water levels
const FLOOR = -NL * LH;
const tread = (P, kk) => ({ y: -kk * LH, r: P.R - (kk + 0.5) * D }); // step kk: height, distance from centre

/** Sky, light, ground (with square holes for the ponds), fields, houses, trees. */
function village(scene, { holes, target = [0, 0, 0], bx = 7 }) {
  const M = mats();
  scene.background = sky("#4fa3f7", "#dff1ff");
  scene.fog = new THREE.Fog(0xdff1ff, 30, 90);
  lights(scene, { sun: [6, 10, 7], target, color: 0xfff3dd, power: 2.5, hemi: [0xe8f4ff, 0x8a7060, 0.95], box: bx, env: 0.6 });
  const sh = new THREE.Shape([new THREE.Vector2(-120, -120), new THREE.Vector2(120, -120), new THREE.Vector2(120, 120), new THREE.Vector2(-120, 120)]);
  for (const P of holes) {
    const x = P.x, y = -P.z, R = P.R;
    sh.holes.push(new THREE.Path([new THREE.Vector2(x - R, y - R), new THREE.Vector2(x - R, y + R), new THREE.Vector2(x + R, y + R), new THREE.Vector2(x + R, y - R)]));
  }
  const gr = mesh(new THREE.ShapeGeometry(sh), M.earth, false);
  gr.rotation.x = -Math.PI / 2;
  gr.receiveShadow = true;
  scene.add(gr);
  // A light footpath from the front up to the ooruni's gate.
  const path = mesh(new THREE.PlaneGeometry(1.0, 6), M.path, false);
  path.rotation.x = -Math.PI / 2;
  path.position.set(OOR.x + 0.2, 0.004, OOR.z + FH + 3);
  path.receiveShadow = true;
  scene.add(path);
  // Green paddy fields on both sides and behind (thin slabs with low bunds).
  for (const [x, z, w, d] of [[-8.5, 1, 7, 5.5], [8.5, 1, 7, 5.5], [-8.5, -5, 7, 5.5], [8.5, -5.5, 7, 5.5], [-8.5, 7, 7, 5.5], [8.5, 7, 7, 5.5], [0, -12, 9, 5]]) {
    const f = box(w, 0.04, d, (x + z) % 2 ? M.field : M.field2, x, 0.02, z, scene);
    f.castShadow = false;
    const b = box(w + 0.2, 0.08, 0.16, M.bund, x, 0.04, z - d / 2, scene);
    b.castShadow = false;
  }
  // Houses round the ponds.
  const houses = [[-4.6, -6.2, 0.2, 1], [-1.2, -7.0, 0, 0.9], [2.6, -6.8, -0.15, 1.05], [5.0, -4.2, -0.6, 0.95], [-5.0, -2.6, 0.5, 0.9]].map(([x, z, ry, s]) => house(scene, x, z, ry, s));
  for (const [x, z, s] of [[-3.4, 0.3, 1.0], [4.0, 0.0, 1.1], [-5.8, 4.6, 1.2], [6.0, 5.2, 1.0], [6.6, -8.5, 1.2]]) palm(scene, x, z, s);
  tree(scene, -3.6, -4.4, 1.0);
  tree(scene, -4.4, 6.4, 0.85);
  // A far tree line and wide fields, so the top of the frame is green, not bare ground.
  for (let i = 0; i < 16; i++) tree(scene, -18 + i * 2.4 + hash(i, 21) * 1.2, -15.5 - hash(i, 22) * 4, 1.1 + hash(i, 23) * 0.6);
  for (let i = 0; i < 8; i++) palm(scene, -15 + i * 4.2 + hash(i, 24) * 1.5, -13.5 - hash(i, 25) * 2, 1.3);
  for (const [x, z, w, d] of [[-10, -24, 18, 10], [9, -25, 18, 12], [0, -34, 40, 12]]) {
    const f = box(w, 0.04, d, x > 0 ? M.field : M.field2, x, 0.02, z, scene);
    f.castShadow = false;
  }
  return { houses };
}
function house(scene, x, z, ry, s) {
  const M = mats();
  const g = new THREE.Group();
  g.add(box(1.6, 1.1, 1.4, M.wall, 0, 0.55, 0));
  const roof = mesh(new THREE.ConeGeometry(1.3, 0.75, 4), M.roof);
  roof.rotation.y = Math.PI / 4;
  roof.scale.set(1.08, 1, 0.95);
  roof.position.y = 1.47;
  g.add(roof);
  g.add(box(0.36, 0.7, 0.04, M.door, 0.2, 0.35, 0.71));
  g.position.set(x, 0, z);
  g.rotation.y = ry;
  g.scale.setScalar(s);
  scene.add(g);
  return { group: g, s };
}
function palm(scene, x, z, s = 1) {
  const M = mats();
  const g = new THREE.Group();
  const tr = mesh(new THREE.CylinderGeometry(0.06, 0.1, 2.4, 10), M.trunk);
  tr.position.y = 1.2;
  tr.rotation.z = 0.07;
  g.add(tr);
  for (let i = 0; i < 6; i++) {
    const l = mesh(new THREE.SphereGeometry(0.65, 12, 8), M.leaf);
    l.scale.set(1, 0.12, 0.3);
    const a = (i / 6) * Math.PI * 2;
    l.position.set(Math.cos(a) * 0.5 + 0.08, 2.35, Math.sin(a) * 0.5);
    l.rotation.set(0, -a, -0.35);
    g.add(l);
  }
  g.position.set(x, 0, z);
  g.scale.setScalar(s);
  scene.add(g);
}
function tree(scene, x, z, s = 1) {
  const M = mats();
  const g = new THREE.Group();
  const tr = mesh(new THREE.CylinderGeometry(0.14, 0.2, 1.4, 10), M.trunk);
  tr.position.y = 0.7;
  g.add(tr);
  for (const [dx, dy, dz, r] of [[0, 1.8, 0, 0.9], [0.6, 1.6, 0.2, 0.65], [-0.55, 1.65, -0.1, 0.7], [0.1, 2.3, -0.2, 0.6]]) {
    const c = mesh(new THREE.SphereGeometry(r, 18, 12), M.crown);
    c.position.set(dx, dy, dz);
    g.add(c);
  }
  g.position.set(x, 0, z);
  g.scale.setScalar(s);
  scene.add(g);
}

/** A square stepped pond at P (rim y = 0): rings of stone, a floor, a coping, water. */
function pond(scene, P, color) {
  const M = mats();
  const g = new THREE.Group();
  const R = P.R;
  const B = (w, h, d, m, x, y, z, sh = true) => {
    const o = mesh(new THREE.BoxGeometry(w, h, d), m, sh);
    o.position.set(x, y, z);
    g.add(o);
    return o;
  };
  for (let i = 0; i < NL; i++) {
    const r = R - (i + 1) * D, yc = -(i + 0.5) * LH, m = i % 2 ? M.stoneB : M.stoneA;
    B(2 * R, LH, R - r, m, 0, yc, -(R + r) / 2);
    B(2 * R, LH, R - r, m, 0, yc, (R + r) / 2);
    B(R - r, LH, 2 * r, m, -(R + r) / 2, yc, 0);
    B(R - r, LH, 2 * r, m, (R + r) / 2, yc, 0);
  }
  B(2 * R, 0.2, 2 * R, M.floor, 0, FLOOR - 0.1, 0);
  // Coping: a light stone border on the ground round the hole.
  const cw = 0.2;
  B(2 * R + 2 * cw, 0.06, cw, M.rim, 0, 0.03, -R - cw / 2);
  B(2 * R + 2 * cw, 0.06, cw, M.rim, 0, 0.03, R + cw / 2);
  B(cw, 0.06, 2 * R, M.rim, -R - cw / 2, 0.03, 0);
  B(cw, 0.06, 2 * R, M.rim, R + cw / 2, 0.03, 0);
  const wm = waterMat(color);
  const water = mesh(new THREE.BoxGeometry(1, 1, 1), wm, false);
  water.receiveShadow = true;
  g.add(water);
  const setWater = (y) => {
    const lev = Math.min(NL - 1, Math.max(0, Math.floor(-y / LH)));
    const r = R - (lev + 1) * D - 0.003;
    const h = Math.max(0.005, y - FLOOR);
    water.scale.set(2 * r, h, 2 * r);
    water.position.set(0, FLOOR + h / 2, 0);
    water.visible = h > 0.01;
  };
  g.position.set(P.x, 0, P.z);
  scene.add(g);
  return {
    group: g, water, mat: wm, setWater,
    /** Ripples drift slowly. */
    flow(t, s = 1) {
      wm.map.offset.set(t * 0.02 * s, t * 0.035 * s);
    },
  };
}
/** Ground lid over a pond hole (hidden once the digging starts). */
function lid(scene, P) {
  const l = mesh(new THREE.PlaneGeometry(2 * P.R + 0.02, 2 * P.R + 0.02), mats().lid, false);
  l.rotation.x = -Math.PI / 2;
  l.position.set(P.x, 0.002, P.z);
  l.receiveShadow = true;
  scene.add(l);
  return l;
}
/** Scum and algae floating on a pond (two instanced sets); show(a, y) scales them in. */
function scum(scene, P, n = 26) {
  const M = mats();
  const s1 = dots(scene, n, M.scum, 0.16, 10);
  const s2 = dots(scene, n, M.algae, 0.2, 10);
  s1.castShadow = s2.castShadow = false;
  const rr = P.R - 2 * D - 0.2;
  return (a, y) => {
    for (let i = 0; i < n; i++) {
      const u = clamp01(a * 1.6 - hash(i, 7) * 0.6);
      for (const [m, sd] of [[s1, 3], [s2, 5]]) {
        if (u < 0.01) setDot(m, i, 0, -99, 0, 0.0001);
        else setDot(m, i, P.x + (hash(i, sd) - 0.5) * 2 * rr, y + 0.005, P.z + (hash(i, sd + 1) - 0.5) * 2 * rr, u * (0.6 + hash(i, sd + 2) * 0.7), 0.06 * u, u * (0.6 + hash(i, sd + 3) * 0.7));
      }
    }
    s1.instanceMatrix.needsUpdate = s2.instanceMatrix.needsUpdate = true;
  };
}
/** Wooden fence round the ooruni with a gap (gate) at the front. Returns grow(u 0..1). */
function fence(scene) {
  const M = mats();
  const posts = [], rails = [];
  const pg = new THREE.CylinderGeometry(0.045, 0.05, 0.6, 8);
  const H0 = 0.6, GATE = 0.5;
  const sides = [
    { a: [-FH, -FH], b: [FH, -FH] },
    { a: [FH, -FH], b: [FH, FH] },
    { a: [-FH, FH], b: [-FH, -FH] },
    { a: [FH, FH], b: [GATE, FH] },
    { a: [-GATE, FH], b: [-FH, FH] },
  ];
  sides.forEach((s, si) => {
    const len = Math.hypot(s.b[0] - s.a[0], s.b[1] - s.a[1]);
    const n = Math.max(2, Math.round(len / 0.42) + 1);
    for (let i = 0; i < n; i++) {
      const f = i / (n - 1);
      const p = mesh(pg, M.wood);
      p.position.set(OOR.x + lerp(s.a[0], s.b[0], f), H0 / 2, OOR.z + lerp(s.a[1], s.b[1], f));
      scene.add(p);
      posts.push({ m: p, o: hash(posts.length, 9) * 0.15 + (si + f) * 0.12 });
    }
    for (const y of [0.22, 0.46]) {
      const r = mesh(new THREE.BoxGeometry(len, 0.05, 0.04), M.rail);
      r.position.set(OOR.x + (s.a[0] + s.b[0]) / 2, y, OOR.z + (s.a[1] + s.b[1]) / 2);
      r.rotation.y = -Math.atan2(s.b[1] - s.a[1], s.b[0] - s.a[0]);
      scene.add(r);
      rails.push({ m: r, o: 0.5 + si * 0.03 + (y > 0.3 ? 0.05 : 0) });
    }
  });
  const grow = (u) => {
    for (const p of posts) {
      const v = clamp01((u - p.o * 0.5) / 0.35);
      const e = ease(v);
      p.m.visible = e > 0.002;
      p.m.scale.set(1, Math.max(0.001, e), 1);
      p.m.position.y = (H0 * e) / 2;
    }
    for (const r of rails) {
      const e = ease(clamp01((u - r.o) / 0.3));
      r.m.visible = e > 0.002;
      r.m.scale.set(Math.max(0.001, e), 1, 1);
    }
  };
  grow(1);
  return grow;
}
/** A toy cow (boxes), facing +z, feet at y = 0. walk(t, moving). */
function cow(scene, s = 0.85) {
  const M = mats();
  const g = new THREE.Group();
  const inner = new THREE.Group();
  g.add(inner);
  const B = (w, h, d, m, x, y, z, par = inner) => {
    const o = mesh(new THREE.BoxGeometry(w, h, d), m);
    o.position.set(x, y, z);
    par.add(o);
    return o;
  };
  B(0.5, 0.46, 1.05, M.cow, 0, 0.72, 0);
  B(0.51, 0.3, 0.32, M.cowPatch, 0, 0.78, -0.12);
  B(0.42, 0.16, 0.3, M.cow, 0, 1.0, 0.36); // hump
  const headG = new THREE.Group();
  headG.position.set(0, 0.92, 0.55);
  inner.add(headG);
  B(0.3, 0.3, 0.38, M.cow, 0, 0.02, 0.18, headG);
  B(0.24, 0.14, 0.1, M.nose, 0, -0.06, 0.4, headG);
  for (const sx of [-1, 1]) {
    const h = mesh(new THREE.ConeGeometry(0.04, 0.22, 8), M.horn);
    h.position.set(sx * 0.12, 0.25, 0.1);
    h.rotation.z = -sx * 0.4;
    headG.add(h);
    B(0.14, 0.06, 0.08, M.cow, sx * 0.21, 0.08, 0.06, headG);
  }
  const tail = B(0.04, 0.4, 0.04, M.cow, 0, 0.62, -0.55);
  tail.rotation.x = 0.2;
  const legs = [];
  for (const [x, z] of [[-0.16, 0.36], [0.16, 0.36], [-0.16, -0.36], [0.16, -0.36]]) {
    const lg = new THREE.Group();
    lg.position.set(x, 0.52, z);
    inner.add(lg);
    B(0.12, 0.5, 0.12, M.cow, 0, -0.25, 0, lg);
    B(0.13, 0.06, 0.13, M.hoof, 0, -0.49, 0, lg);
    legs.push(lg);
  }
  g.scale.setScalar(s);
  scene.add(g);
  return {
    group: g,
    pose(t, moving, look = 0) {
      legs.forEach((l, i) => (l.rotation.x = moving ? Math.sin(t * 7 + (i === 0 || i === 3 ? 0 : Math.PI)) * 0.45 : 0));
      inner.position.y = moving ? Math.abs(Math.sin(t * 7)) * 0.02 : 0;
      headG.rotation.x = moving ? 0.05 : 0.12 + Math.sin(t * 1.3) * 0.05;
      headG.rotation.y = look;
      tail.rotation.z = Math.sin(t * 2.1) * 0.25;
    },
  };
}
const WOMAN = { Skin: SKIN.wheat, Shirt: 0xe2456a, Pants: 0x7b2d8b, Hair: 0x1a1210 };
const WOMAN2 = { Skin: SKIN.brown, Shirt: 0xffb703, Pants: 0x2a9d8f, Hair: 0x1a1210 };
const MAN = { Skin: SKIN.brown, Shirt: SKIN.brown, Pants: 0xf7f1e3, Hair: 0x15100c };
/** A village woman with a clay pot held in front (child of her group). */
function potWoman(scene, colors = WOMAN, h = 1.3) {
  const p = person("Casual_Female", { height: h, colors });
  const pot = mesh(new THREE.SphereGeometry(0.13 * h, 16, 12), mats().pot);
  pot.scale.y = 0.85;
  pot.position.set(0, 0.62 * h, 0.28 * h);
  const neck = mesh(new THREE.CylinderGeometry(0.05 * h, 0.065 * h, 0.06 * h, 14), mats().pot);
  neck.position.y = 0.12 * h;
  pot.add(neck);
  p.group.add(pot);
  scene.add(p.group);
  return { p, pot, h };
}
/** The bathing man (veshti, bare top). */
function bather(scene) {
  const p = person("Casual_Male", { height: 1.35, colors: MAN });
  scene.add(p.group);
  return p;
}
/** A washing stone on a pond's bank with clothes (grow 0..1). */
function washStone(scene, x, z, ry) {
  const M = mats();
  const g = new THREE.Group();
  const slab = mesh(new THREE.BoxGeometry(0.9, 0.12, 0.55), M.slab);
  slab.position.set(0, 0.22, 0);
  slab.rotation.x = 0.25;
  g.add(slab);
  g.add(box(0.7, 0.18, 0.4, M.slab, 0, 0.09, -0.05));
  const clothes = [];
  for (let i = 0; i < 4; i++) {
    const cl = mesh(new THREE.BoxGeometry(0.42 - i * 0.04, 0.035, 0.3), M.cloth[i]);
    cl.position.set((i - 1.5) * 0.06, 0.3 + i * 0.035, -0.02 + (i % 2) * 0.03);
    cl.rotation.set(0.25, i * 0.3, 0);
    g.add(cl);
    clothes.push(cl);
  }
  const bk = mesh(new THREE.CylinderGeometry(0.2, 0.15, 0.2, 18), M.basket);
  bk.position.set(0.65, 0.1, 0.1);
  g.add(bk);
  g.position.set(x, 0, z);
  g.rotation.y = ry;
  scene.add(g);
  return {
    group: g,
    grow(u) {
      clothes.forEach((cl, i) => {
        const e = ease(clamp01(u * 1.6 - i * 0.2));
        cl.visible = e > 0.01;
        cl.scale.setScalar(Math.max(0.001, e));
      });
      bk.scale.setScalar(Math.max(0.001, ease(clamp01(u * 1.5))));
      bk.visible = u > 0.01;
    },
  };
}
/** Splash puffs (white soft sprites) at a point, around time t0. */
function splasher(scene, n = 8) {
  const sp = sprites(scene, n, { color: 0xffffff });
  return (t, t0, x, y, z, size = 0.5) => {
    sp.forEach((s, i) => {
      const u = (t - t0 - hash(i, 2) * 0.25) / 0.9;
      if (u <= 0 || u >= 1) return setSprite(s, 0, -99, 0, 0.01, 0);
      const a = hash(i, 3) * Math.PI * 2, r = 0.15 + u * size * (0.6 + hash(i, 4) * 0.6);
      setSprite(s, x + Math.cos(a) * r, y + Math.sin(u * Math.PI) * size * 0.6, z + Math.sin(a) * r, size * (0.35 + u * 0.4), 0.85 * Math.sin(u * Math.PI));
    });
  };
}
/** Place a person (or cow) from a track at time t. */
function place(obj, tr) {
  obj.position.set(tr.p[0], tr.p[1], tr.p[2]);
  obj.rotation.y = tr.ry;
}

// ───────────── the full village (both ponds, fence, people at work) ─────────────
function fullVillage(scene, o = {}) {
  village(scene, { holes: [KUL, OOR], ...o });
  const kul = pond(scene, KUL, MURKY);
  kul.setWater(WL_K);
  const sc = scum(scene, KUL, 18);
  sc(0.75, WL_K);
  const oor = pond(scene, OOR, CLEAR);
  oor.setWater(WL_O);
  const fg = fence(scene);
  const ws = washStone(scene, KUL.x - KUL.R - 0.45, KUL.z - 0.9, Math.PI / 2);
  ws.grow(1);
  return { kul, oor, fg, ws };
}
const MAN_IN = tread(KUL, 4); // where the bather stands (y, distance from the kulam centre)
const COW_IN = tread(KUL, 4);

// ───────────── 1 + 18. Hook / outro: both ponds side by side ─────────────
function hero(c, tl, mode) {
  const scene = new THREE.Scene();
  const v = fullVillage(scene, { target: [0, 0, 0.2], bx: 6 });
  const wm = potWoman(scene);
  wm.p.group.position.set(OOR.x + 0.25, 0, OOR.z + OOR.R + 0.18);
  wm.p.group.rotation.y = Math.PI;
  const man = bather(scene);
  man.group.position.set(KUL.x - MAN_IN.r, MAN_IN.y, KUL.z + 0.2);
  man.group.rotation.y = Math.PI / 2 + 0.4;
  const cw = cow(scene);
  cw.group.position.set(KUL.x + COW_IN.r - 0.15, COW_IN.y, KUL.z - 0.3);
  cw.group.rotation.y = -Math.PI / 2 - 0.3;
  const splash = splasher(scene);
  const t0 = mode === "end" ? c.s(0) - 0.35 : 0;
  const keys = [
    { t: t0, p: [3.2, 7.6, 14.2], l: [0, 0.9, -0.4] },
    { t: c.e(0) + 0.3, p: [2.5, 6.8, 12.8], l: [0, 0.8, -0.3] },
  ];
  return {
    scene,
    update(t) {
      glide(keys, t, 38);
      v.kul.flow(t, 0.5);
      v.oor.flow(t);
      wm.p.pose("Idle", t);
      man.pose("Idle", t);
      cw.pose(t, false, Math.sin(t * 0.8) * 0.2);
      splash(t, at(c, 0, 0.25), man.group.position.x + 0.2, WL_K, man.group.position.z, 0.45);
      const a1 = win(t, at(c, 0, 0.3), c.e(0) + 0.8, 0.25, 0.3);
      const a2 = win(t, at(c, 0, 0.45), c.e(0) + 0.8, 0.25, 0.3);
      ui.label("oo", "குடிக்க மட்டும்", new V3(OOR.x - 0.4, WL_O, OOR.z), a1, "good");
      ui.label("ku", "குளிக்க, துவைக்க", new V3(KUL.x - 0.3, WL_K, KUL.z), a2, "hot");
    },
  };
}

// ───────────── 2–6. One pond for everything → murky → sick ─────────────
function oneScene(c) {
  const M = mats();
  const scene = new THREE.Scene();
  const vl = village(scene, { holes: [KUL], target: [0, 0, -1.5], bx: 6 });
  const pd = pond(scene, KUL, CLEAR);
  const ld = lid(scene, KUL);
  const sc = scum(scene, KUL, 26);
  const ws = washStone(scene, KUL.x - KUL.R - 0.45, KUL.z - 1.0, Math.PI / 2);
  const rain = dots(scene, 60, M.rain, 0.02, 6);
  rain.castShadow = false;
  const wm = potWoman(scene);
  const man = bather(scene);
  const cw = cow(scene);
  const splash = splasher(scene, 10);
  // Times.
  const tDig0 = at(c, 1, 0.08), tDig1 = at(c, 1, 0.45), tFill0 = at(c, 1, 0.45), tFill1 = at(c, 1, 0.9);
  const tMurk0 = at(c, 3, 0.1), tMurk1 = at(c, 3, 0.7);
  const tDrink = at(c, 4, 0.12), tSick = at(c, 4, 0.42);
  const WP = [KUL.x + 0.6, 0, KUL.z + KUL.R + 0.2];
  const wKeys = [
    { t: c.s(0) + 0.1, p: [-3.4, 0, 1.6] },
    { t: c.e(0) + 0.4, p: [KUL.x + 4.4, 0, 1.6] },
    { t: c.s(2) - 0.4, p: [KUL.x + 4.4, 0, 1.6], ry: -0.4 },
    { t: at(c, 2, 0.22), p: WP, ry: Math.PI },
  ];
  const mKeys = [
    { t: at(c, 2, 0.08), p: [KUL.x - 3.6, 0, KUL.z + 1.4] },
    { t: at(c, 2, 0.3), p: [KUL.x - KUL.R - 0.15, 0, KUL.z + 0.5] },
    { t: at(c, 2, 0.45), p: [KUL.x - MAN_IN.r, MAN_IN.y, KUL.z + 0.3] },
    { t: at(c, 2, 0.5), p: [KUL.x - MAN_IN.r, MAN_IN.y, KUL.z + 0.3], ry: Math.PI / 2 + 0.4 },
  ];
  const cKeys = [
    { t: at(c, 2, 0.35), p: [KUL.x + 1.0, 0, KUL.z - KUL.R - 2.6] },
    { t: at(c, 2, 0.58), p: [KUL.x + 0.6, 0, KUL.z - KUL.R - 0.3] },
    { t: at(c, 2, 0.72), p: [KUL.x + 0.5, COW_IN.y, KUL.z - COW_IN.r] },
    { t: at(c, 2, 0.76), p: [KUL.x + 0.5, COW_IN.y, KUL.z - COW_IN.r], ry: 0.3 },
  ];
  const keys = [
    { t: c.s(0) - 0.4, p: [3.0, 6.0, 7.5], l: [0, 0.3, -3.5] },
    { t: c.e(0), p: [3.2, 7.6, 7.8], l: [0, -0.3, -2.6] },
    { t: at(c, 1, 0.6), p: [2.8, 8.0, 7.6], l: [0, -0.7, -2.2] },
    { t: c.e(2), p: [3.0, 8.2, 7.8], l: [0, -0.5, -2.0] },
    { t: at(c, 3, 0.6), p: [2.4, 5.8, 5.4], l: [0, -0.6, -2.1] },
    { t: at(c, 4, 0.3), p: [3.1, 1.9, 4.8], l: [0.4, 0.55, -0.3] },
    { t: c.e(4) + 0.4, p: [2.9, 1.8, 4.5], l: [0.45, 0.55, -0.3] },
  ];
  return {
    scene,
    update(t) {
      glide(keys, t, 38);
      // Line 2: the houses rise, one by one.
      vl.houses.forEach((h, i) => {
        const u = k(t, at(c, 0, 0.05 + i * 0.08), at(c, 0, 0.3 + i * 0.08));
        h.group.visible = u > 0.002;
        h.group.scale.set(h.s, Math.max(0.001, u) * h.s, h.s);
      });
      // Line 3: digging (the pit deepens), rain, water fills.
      const dig = k(t, tDig0, tDig1);
      ld.visible = dig < 0.01;
      pd.group.visible = dig >= 0.01;
      pd.group.scale.set(1, Math.max(0.01, dig), 1);
      const fill = k(t, tFill0, tFill1);
      pd.setWater(lerp(FLOOR + 0.004, WL_K, fill));
      pd.water.visible = fill > 0.01;
      pd.flow(t, 1 - 0.7 * k(t, tMurk0, tMurk1));
      const ra = win(t, at(c, 1, 0.3), c.e(1), 0.3, 0.4);
      for (let i = 0; i < 60; i++) {
        if (ra < 0.02) {
          setDot(rain, i, 0, -99, 0, 0.0001);
          continue;
        }
        const u = fract(t * 1.3 + hash(i, 1));
        setDot(rain, i, KUL.x + (hash(i, 2) - 0.5) * 6, 4.5 - u * 5, KUL.z + (hash(i, 3) - 0.5) * 6, ra, ra * 8, ra);
      }
      rain.instanceMatrix.needsUpdate = true;
      // Line 5: the water turns murky, scum floats in.
      const murk = k(t, tMurk0, tMurk1);
      pd.mat.color.lerpColors(CLEAR, MURKY, murk);
      sc(murk, WL_K);
      // Line 4: the woman, the bather, clothes, the cow.
      const wt = track(wKeys, t);
      wm.p.group.visible = t > wKeys[0].t;
      place(wm.p.group, wt);
      const dip = win(t, at(c, 2, 0.24), at(c, 2, 0.6), 0.3, 0.3);
      // Line 6: she turns to us, drinks from the pot, then doubles over.
      const tn = k(t, c.s(4) - 0.4, tDrink);
      wm.p.group.rotation.y = turn(Math.PI, 0.35, tn);
      const lift = k(t, tDrink, tDrink + 0.4) * (1 - k(t, tSick - 0.1, tSick + 0.2));
      const down = k(t, tSick, tSick + 0.5);
      wm.pot.position.set(lerp(0, 0.3, down) * wm.h, lerp(lerp(0.62, 0.95, lift), 0.1, down) * wm.h, lerp(lerp(0.28, 0.16, lift), 0.4, down) * wm.h);
      wm.pot.rotation.x = -lift * 0.9;
      const sick = k(t, tSick, tSick + 0.5);
      if (sick > 0.001) wm.p.blend([["Defeat", t - tSick, sick], ["Idle", t, 1 - sick]]);
      else if (dip > 0.001) wm.p.blend([["PickUp", 0.6, dip], [wt.moving ? "Walk_Carry" : "Idle", t, 1 - dip]]);
      else wm.p.pose(wt.moving ? "Walk_Carry" : "Idle", t);
      const mt = track(mKeys, t);
      man.group.visible = t > mKeys[0].t;
      place(man.group, mt);
      man.pose(mt.moving ? "Walk" : "Idle", t);
      ws.grow(k(t, at(c, 2, 0.4), at(c, 2, 0.6)));
      const ct = track(cKeys, t);
      cw.group.visible = t > cKeys[0].t;
      place(cw.group, ct);
      cw.pose(t, ct.moving, Math.sin(t * 0.8) * 0.15);
      splash(t, at(c, 2, 0.66), cw.group.position.x, WL_K, cw.group.position.z + 0.3, 0.6);
      // 2D: "?" on line 2; the four uses on line 4; dirt; sick.
      ui.draw.push((X) => {
        bigText(X, "?", 540, 470, '220px "Pop"', "#ffd23c", win(t, at(c, 0, 0.2), c.e(0) + 0.2, 0.3, 0.3));
      });
      const e4 = c.e(2) + 0.3;
      ui.label("drink", "குடிக்க", new V3(WP[0], 1.2, WP[2]), win(t, at(c, 2, 0.15), e4, 0.25, 0.2), "cool");
      ui.label("bath", "குளிக்க", man.group.position.clone().add(new V3(0, 1.2, 0)), win(t, at(c, 2, 0.32), e4, 0.25, 0.2), "cool");
      ui.label("wash", "துவைக்க", ws.group.position.clone().add(new V3(0, 0.4, 0)), win(t, at(c, 2, 0.48), e4, 0.25, 0.2), "cool");
      ui.label("cow", "மாடு", cw.group.position.clone().add(new V3(0, 1.0, 0)), win(t, at(c, 2, 0.64), e4, 0.25, 0.2), "cool");
      ui.label("dirt", "அழுக்கு!", new V3(KUL.x - 0.4, WL_K, KUL.z - 0.4), win(t, at(c, 3, 0.4), c.e(3) + 0.3, 0.25, 0.2), "hot");
      ui.label("ache", "வயிறு வலி", new V3(WP[0] - 0.3, 0.75, WP[2]), win(t, tSick + 0.1, c.e(4) + 0.4, 0.25, 0.2), "hot");
      ui.label("fever", "காய்ச்சல்", new V3(WP[0] + 0.6, 1.3, WP[2] + 0.2), win(t, at(c, 4, 0.6), c.e(4) + 0.4, 0.25, 0.2), "hot");
      ui.draw.push((X) => cross(X, 540, 330, 150, win(t, at(c, 4, 0.5), c.e(4) + 0.4, 0.2, 0.2)));
    },
  };
}

// ───────────── 7–13. Two ponds: a new one for drinking only, a fence; the old one for the rest ─────────────
function twoScene(c) {
  const scene = new THREE.Scene();
  village(scene, { holes: [KUL, OOR], target: [0, 0, 0.5], bx: 7 });
  const kul = pond(scene, KUL, MURKY);
  kul.setWater(WL_K);
  const sc = scum(scene, KUL, 18);
  sc(0.75, WL_K);
  const oor = pond(scene, OOR, CLEAR);
  const ld = lid(scene, OOR);
  const fg = fence(scene);
  const ws = washStone(scene, KUL.x - KUL.R - 0.45, KUL.z - 0.9, Math.PI / 2);
  const wm = potWoman(scene);
  const man = bather(scene);
  const cw = cow(scene);
  const splash = splasher(scene, 10);
  const splash2 = splasher(scene, 8);
  const T1 = tread(OOR, 1), T2 = tread(OOR, 2);
  const PK = wm.p.duration("PickUp");
  const POT0 = new V3(), HAND = new V3(), PW = new V3();
  const wKeys = [
    { t: c.s(1) - 0.2, p: [OOR.x + 3.6, 0, OOR.z + FH + 2.4] },
    { t: at(c, 1, 0.75), p: [OOR.x + 0.25, 0, OOR.z + OOR.R + 0.22] },
    { t: at(c, 1, 0.8), p: [OOR.x + 0.25, 0, OOR.z + OOR.R + 0.22], ry: Math.PI },
    { t: c.s(6) - 0.1, p: [OOR.x + 0.25, 0, OOR.z + OOR.R + 0.22], ry: Math.PI },
    { t: at(c, 6, 0.28), p: [OOR.x + 0.25, T2.y, OOR.z + T2.r + 0.05] },
    { t: at(c, 6, 0.3), p: [OOR.x + 0.25, T2.y, OOR.z + T2.r + 0.05], ry: Math.PI },
  ];
  const STOP = [OOR.x + FH + 0.75, 0, OOR.z + 0.2];
  const cKeys = [
    { t: c.s(3) - 0.3, p: [OOR.x + 6.0, 0, OOR.z + 0.6] },
    { t: at(c, 3, 0.7), p: STOP },
    { t: at(c, 3, 0.75), p: STOP, ry: -Math.PI / 2 },
    { t: c.s(4) - 0.2, p: STOP, ry: -Math.PI / 2 - 0.4 },
    { t: at(c, 4, 0.35), p: [KUL.x + KUL.R + 0.9, 0, KUL.z + 0.3] },
    { t: at(c, 4, 0.45), p: [KUL.x + KUL.R + 0.2, 0, KUL.z + 0.1] },
    { t: at(c, 4, 0.65), p: [KUL.x + COW_IN.r - 0.1, COW_IN.y, KUL.z] },
    { t: at(c, 4, 0.7), p: [KUL.x + COW_IN.r - 0.1, COW_IN.y, KUL.z], ry: -Math.PI / 2 - 0.3 },
  ];
  const mKeys = [
    { t: c.s(4) - 0.2, p: [KUL.x - 3.8, 0, KUL.z + 2.0] },
    { t: at(c, 4, 0.3), p: [KUL.x - KUL.R - 0.15, 0, KUL.z + 0.6] },
    { t: at(c, 4, 0.45), p: [KUL.x - MAN_IN.r, MAN_IN.y, KUL.z + 0.3] },
    { t: at(c, 4, 0.5), p: [KUL.x - MAN_IN.r, MAN_IN.y, KUL.z + 0.3], ry: Math.PI / 2 + 0.4 },
  ];
  const keys = [
    { t: c.s(0) - 0.4, p: [4.2, 10.4, 13.4], l: [0, -0.6, 0.6] },
    { t: c.e(0), p: [3.6, 9.4, 12.6], l: [0, -0.6, 0.9] },
    { t: at(c, 1, 0.6), p: [2.6, 6.6, 10.6], l: [0.2, -0.4, 2.4] },
    { t: c.e(2), p: [2.2, 6.4, 10.2], l: [0.2, -0.4, 2.3] },
    { t: c.e(3), p: [6.0, 6.2, 9.4], l: [2.3, -0.3, 1.6] },
    { t: at(c, 4, 0.6), p: [4.6, 7.6, 5.0], l: [0.0, -0.6, -1.9] },
    { t: c.e(5), p: [3.8, 10.4, 12.8], l: [0, -0.6, 0.6] },
  ];
  // Line 13: its own two-key move (eased, no overshoot) down to the woman at the water.
  const keysB = [
    { t: c.e(5), p: [3.8, 10.4, 12.8], l: [0, -0.6, 0.6] },
    { t: at(c, 6, 0.15), p: [-5.0, 3.0, 3.4], l: [0.5, 0.0, 3.9] },
    { t: at(c, 6, 0.42), p: [-3.6, 1.75, 1.9], l: [0.2, 0.05, 3.6] },
  ];
  const tDig0 = at(c, 0, 0.15), tDig1 = at(c, 0, 0.55), tF0 = at(c, 0, 0.5), tF1 = at(c, 0, 0.92);
  return {
    scene,
    update(t) {
      glide(t > c.e(5) ? keysB : keys, t, 38);
      kul.flow(t, 0.5);
      oor.flow(t);
      // Line 7: the new pond is dug and fills with clear water.
      const dig = k(t, tDig0, tDig1);
      ld.visible = dig < 0.01;
      oor.group.visible = dig >= 0.01;
      oor.group.scale.set(1, Math.max(0.01, dig), 1);
      const fill = k(t, tF0, tF1);
      oor.setWater(lerp(FLOOR + 0.004, WL_O, fill));
      oor.water.visible = fill > 0.01;
      // Line 10: the fence grows round it.
      fg(k(t, at(c, 3, 0.02), at(c, 3, 0.65)));
      // Line 11: washing clothes appear on the old pond's stone.
      ws.grow(k(t, at(c, 4, 0.35), at(c, 4, 0.6)));
      // The woman: comes to the ooruni (line 8), steps down and dips her clay pot (line 13).
      const wt = track(wKeys, t);
      wm.p.group.visible = t > wKeys[0].t;
      place(wm.p.group, wt);
      const dip = win(t, at(c, 6, 0.32), c.e(6) + 0.6, 0.35, 0.3);
      const pkT = Math.min(PK * 0.56, Math.max(0, t - at(c, 6, 0.32)) * 0.9);
      if (dip > 0.001) wm.p.blend([["PickUp", pkT, dip], ["Idle", t, 1 - dip]]);
      else wm.p.pose(wt.moving ? "Walk_Carry" : "Idle", t);
      // The pot stays in her hands: midpoint of the hand bones, the pot hanging just below, mouth tipped forward.
      POT0.set(0, 0.62 * wm.h, 0.28 * wm.h);
      if (dip > 0.001) {
        wm.p.group.updateMatrixWorld(true);
        // The rig has no hand bones: a hand = lower-arm joint + the upper→lower arm vector (forearm ≈ upper arm).
        const hs = wm.p.bones(/^(Upper|Lower)Arm[LR]$/);
        if (hs.length === 4) {
          HAND.set(0, 0, 0);
          for (const sd of ["L", "R"]) {
            const u = hs.find((b) => b.name === "UpperArm" + sd).p, l = hs.find((b) => b.name === "LowerArm" + sd).p;
            HAND.add(l.clone().multiplyScalar(2).sub(u));
          }
          HAND.multiplyScalar(0.5);
          wm.p.group.worldToLocal(HAND);
          HAND.y -= 0.09 * wm.h;
          wm.pot.position.lerpVectors(POT0, HAND, ease(dip));
        } else wm.pot.position.copy(POT0);
      } else wm.pot.position.copy(POT0);
      wm.pot.rotation.x = 0.7 * ease(dip);
      const pw = wm.pot.getWorldPosition(PW);
      splash2(t, at(c, 6, 0.55), pw.x, WL_O, pw.z, 0.25);
      // The cow: tries the ooruni, the fence stops it (line 10), goes to the kulam (line 11).
      const ct = track(cKeys, t);
      cw.group.visible = t > cKeys[0].t;
      place(cw.group, ct);
      cw.pose(t, ct.moving, ct.moving ? 0 : Math.sin(t * 0.8) * 0.2);
      splash(t, at(c, 4, 0.6), cw.group.position.x, WL_K, cw.group.position.z, 0.6);
      // The bather goes into the kulam (line 11).
      const mt = track(mKeys, t);
      man.group.visible = t > mKeys[0].t;
      place(man.group, mt);
      man.pose(mt.moving ? "Walk" : "Idle", t);
      // Labels and icons.
      const OW = new V3(OOR.x, WL_O, OOR.z);
      ui.label("new", "புது குளம்", OW.clone().add(new V3(-0.4, 0, 0)), win(t, at(c, 0, 0.6), c.e(0) + 0.3, 0.25, 0.2), "good");
      ui.label("only", "குடிக்க மட்டும்", OW.clone().add(new V3(-0.4, 0, 0)), win(t, at(c, 1, 0.2), c.e(1) + 0.3, 0.25, 0.2), "good");
      const e9 = c.e(2) + 0.3;
      ui.label("n1", "குளிக்கக் கூடாது", new V3(OOR.x - 1.0, 0, OOR.z - 0.6), win(t, at(c, 2, 0.05), e9, 0.25, 0.2), "hot");
      ui.label("n2", "துவைக்கக் கூடாது", new V3(OOR.x + 0.9, 0, OOR.z + 0.1), win(t, at(c, 2, 0.35), e9, 0.25, 0.2), "hot");
      ui.label("n3", "மாடு கூடாது", new V3(OOR.x - 0.6, 0, OOR.z + 1.4), win(t, at(c, 2, 0.65), e9, 0.25, 0.2), "hot");
      ui.label("fen", "வேலி", new V3(OOR.x + FH, 0.6, OOR.z - 0.8), win(t, at(c, 3, 0.4), c.e(3) + 0.3, 0.25, 0.2), "good");
      const e11 = c.e(4) + 0.3;
      ui.label("k1", "குளியல்", man.group.position.clone().add(new V3(0, 1.2, 0)), win(t, at(c, 4, 0.3), e11, 0.25, 0.2), "cool");
      ui.label("k2", "துவைக்க", ws.group.position.clone().add(new V3(0, 0.45, 0)), win(t, at(c, 4, 0.45), e11, 0.25, 0.2), "cool");
      ui.label("k3", "மாடு", cw.group.position.clone().add(new V3(0, 1.0, 0)), win(t, at(c, 4, 0.65), e11, 0.25, 0.2), "cool");
      const e12 = c.e(5) + 0.3;
      ui.label("dirt", "அழுக்கு இங்கயே", new V3(KUL.x + 0.3, WL_K, KUL.z - 0.3), win(t, at(c, 5, 0.1), e12, 0.25, 0.2), "hot");
      ui.label("clean", "சுத்தமான தண்ணி", OW, win(t, at(c, 5, 0.5), e12, 0.25, 0.2), "good");
      ui.label("pot", "மண் பானை", wm.pot.getWorldPosition(new V3()).add(new V3(0, 0.15, 0)), win(t, at(c, 6, 0.3), c.e(6) + 0.4, 0.25, 0.2), "");
      ui.draw.push((X, tt) => {
        cross(X, 540, 330, 140, win(t, at(c, 2, 0.1), e9, 0.2, 0.2));
        const p = screen(OW);
        sparkles(X, p.x, p.y, 200, win(t, at(c, 1, 0.3), c.e(1) + 0.3, 0.25, 0.3), tt, 8, 41);
        sparkles(X, p.x, p.y, 200, win(t, at(c, 5, 0.55), e12, 0.25, 0.3), tt, 8, 42);
        tick(X, 540, 330, 130, win(t, at(c, 5, 0.6), e12, 0.2, 0.2));
      });
    },
  };
}

// ───────────── 14–15. The Kural: a full ooruni, a palm-leaf book, the verse on a card ─────────────
/** A palm-leaf manuscript (olai suvadi): thin leaves between two boards, tied with a red string. */
function olai(scene, x, y, z, ry) {
  const M = mats();
  const g = new THREE.Group();
  for (let i = 0; i < 10; i++) {
    const l = box(1.1, 0.012, 0.16, M.leafPaper, (hash(i, 1) - 0.5) * 0.02, 0.03 + i * 0.013, (hash(i, 2) - 0.5) * 0.01);
    l.castShadow = false;
    g.add(l);
  }
  g.add(box(1.14, 0.025, 0.18, M.board, 0, 0.012, 0));
  g.add(box(1.14, 0.025, 0.18, M.board, 0, 0.17, 0));
  for (const sx of [-0.3, 0.3]) {
    const s = mesh(new THREE.TorusGeometry(0.07, 0.008, 6, 20), M.string, false);
    s.position.set(sx, 0.095, 0);
    s.rotation.y = Math.PI / 2;
    s.scale.set(1, 1.3, 1);
    g.add(s);
  }
  // A low wooden stand.
  const st = new THREE.Group();
  st.add(box(1.3, 0.06, 0.4, M.wood, 0, -0.03, 0));
  for (const sx of [-0.55, 0.55]) st.add(box(0.08, 0.28, 0.3, M.wood, sx, -0.2, 0));
  g.add(st);
  g.position.set(x, y, z);
  g.rotation.y = ry;
  scene.add(g);
  return g;
}
/** The verse card (2D): title pill + the two lines, "ஊருணி" in orange. */
function kuralCard(X, a, glow) {
  if (a < 0.003) return;
  const l1a = "ஊருணி", l1b = " நீர்நிறைந் தற்றே உலகவாம்", l2 = "பேரறி வாளன் திரு.";
  X.save();
  X.globalAlpha = Math.min(1, a * 1.4);
  const cy = 360, w = 940, h = 250;
  X.shadowColor = "rgba(0,0,0,.25)";
  X.shadowBlur = 18;
  X.shadowOffsetY = 8;
  X.beginPath();
  X.roundRect(540 - w / 2, cy - h / 2, w, h, 36);
  X.fillStyle = "#fff8e6";
  X.fill();
  X.shadowColor = "transparent";
  X.lineWidth = 8;
  X.strokeStyle = "#ff9f1c";
  X.stroke();
  // Title pill.
  X.font = '44px "Head"';
  const tt = "திருக்குறள் 215";
  const tw = X.measureText(tt).width + 60;
  X.beginPath();
  X.roundRect(540 - tw / 2, cy - h / 2 - 38, tw, 70, 35);
  X.fillStyle = "#ff9f1c";
  X.fill();
  X.fillStyle = "#ffffff";
  X.textAlign = "center";
  X.textBaseline = "middle";
  X.fillText(tt, 540, cy - h / 2 - 2);
  // Verse.
  let size = 60;
  X.font = `${size}px "Head"`;
  let full = X.measureText(l1a + l1b).width;
  if (full > w - 70) {
    size = Math.floor((size * (w - 70)) / full);
    X.font = `${size}px "Head"`;
    full = X.measureText(l1a + l1b).width;
  }
  const x0 = 540 - full / 2;
  X.textAlign = "left";
  X.fillStyle = glow > 0.5 ? "#e8590c" : "#14213d";
  X.fillText(l1a, x0, cy - 25);
  X.fillStyle = "#14213d";
  X.fillText(l1b, x0 + X.measureText(l1a).width, cy - 25);
  if (glow > 0.01) {
    X.globalAlpha = Math.min(1, a * 1.4) * glow;
    X.strokeStyle = "#e8590c";
    X.lineWidth = 7;
    X.beginPath();
    X.moveTo(x0, cy + 14);
    X.lineTo(x0 + X.measureText(l1a).width, cy + 14);
    X.stroke();
    X.globalAlpha = Math.min(1, a * 1.4);
  }
  X.textAlign = "center";
  X.fillText(l2, 540, cy + 62);
  X.restore();
}
function kuralScene(c) {
  const scene = new THREE.Scene();
  village(scene, { holes: [KUL, OOR], target: [0, 0, 2.5], bx: 5 });
  const kul = pond(scene, KUL, MURKY);
  kul.setWater(WL_K);
  const oor = pond(scene, OOR, CLEAR);
  oor.setWater(-0.12);
  fence(scene);
  const book = olai(scene, OOR.x + 1.05, 0.34, OOR.z + FH + 0.75, -0.35);
  const w1 = potWoman(scene, WOMAN);
  const w2 = potWoman(scene, WOMAN2, 1.25);
  const T1 = tread(OOR, 0);
  const k1 = [
    { t: c.s(1) - 0.3, p: [OOR.x - 0.2, 0, OOR.z + OOR.R + 0.25], ry: Math.PI },
    { t: at(c, 1, 0.15), p: [OOR.x - 0.2, 0, OOR.z + OOR.R + 0.25], ry: Math.PI },
    { t: at(c, 1, 0.3), p: [OOR.x - 0.3, 0, OOR.z + FH + 0.4] },
    { t: at(c, 1, 1.0) + 0.6, p: [OOR.x - 2.6, 0, OOR.z + FH + 2.0] },
  ];
  const k2 = [
    { t: c.s(1) - 0.3, p: [OOR.x + 3.4, 0, OOR.z + FH + 2.0] },
    { t: at(c, 1, 0.6), p: [OOR.x + 0.35, 0, OOR.z + FH + 0.1] },
    { t: at(c, 1, 0.85), p: [OOR.x + 0.4, 0, OOR.z + OOR.R + 0.22] },
    { t: at(c, 1, 0.9), p: [OOR.x + 0.4, 0, OOR.z + OOR.R + 0.22], ry: Math.PI },
  ];
  const keys = [
    { t: c.s(0) - 0.4, p: [1.4, 3.2, OOR.z + 7.4], l: [0.2, 0.1, OOR.z + 0.4] },
    { t: c.e(0), p: [1.0, 2.9, OOR.z + 6.8], l: [0.2, 0.0, OOR.z + 0.6] },
    { t: c.e(1) + 0.4, p: [0.4, 3.4, OOR.z + 7.6], l: [0.0, -0.1, OOR.z + 0.4] },
  ];
  return {
    scene,
    update(t) {
      glide(keys, t, 38);
      oor.flow(t);
      kul.flow(t, 0.5);
      const a1 = track(k1, t);
      w1.p.group.visible = t > k1[0].t;
      place(w1.p.group, a1);
      w1.p.pose(a1.moving ? "Walk_Carry" : "Idle", t);
      const a2 = track(k2, t);
      w2.p.group.visible = t > k2[0].t;
      place(w2.p.group, a2);
      w2.p.pose(a2.moving ? "Walk_Carry" : "Idle", t + 0.4);
      const ca = win(t, at(c, 0, 0.05), c.e(1) + 0.4, 0.35, 0.25);
      const glow = k(t, at(c, 0, 0.55), at(c, 0, 0.75));
      ui.draw.push((X, tt) => {
        kuralCard(X, ca, glow);
        bigText(X, "1,500+ வருஷம்", 540, 640, '84px "Head"', "#ffd23c", win(t, at(c, 0, 0.1), c.e(0) + 0.2, 0.3, 0.25));
        const p = screen(new V3(OOR.x, -0.12, OOR.z));
        sparkles(X, p.x, p.y, 220, win(t, at(c, 1, 0.3), c.e(1) + 0.4, 0.3, 0.3), tt, 8, 7);
      });
      ui.label("olai", "ஓலைச் சுவடி", book.position.clone().add(new V3(0, 0.2, 0)), win(t, at(c, 0, 0.3), c.e(0) + 0.2, 0.25, 0.2), "");
      ui.label("help", "ஊருக்கே உதவும்", new V3(OOR.x - 0.5, -0.12, OOR.z - 0.3), win(t, at(c, 1, 0.45), c.e(1) + 0.4, 0.25, 0.2), "good");
    },
  };
}

// ───────────── 16–17. Name: the whole village from above, a pin, "ஊருணி" ─────────────
function nameScene(c) {
  const M = mats();
  const scene = new THREE.Scene();
  const v = fullVillage(scene, { target: [0, 0, 0], bx: 8 });
  const wm = potWoman(scene);
  const man = bather(scene);
  man.group.position.set(KUL.x - MAN_IN.r, MAN_IN.y, KUL.z + 0.2);
  man.group.rotation.y = Math.PI / 2 + 0.4;
  const cw = cow(scene);
  cw.group.position.set(KUL.x + COW_IN.r - 0.15, COW_IN.y, KUL.z - 0.3);
  cw.group.rotation.y = -Math.PI / 2 - 0.3;
  const wKeys = [
    { t: c.s(0) - 0.4, p: [OOR.x + 0.2, 0, OOR.z + FH + 3.4] },
    { t: at(c, 1, 0.3), p: [OOR.x + 0.25, 0, OOR.z + OOR.R + 0.22] },
    { t: at(c, 1, 0.35), p: [OOR.x + 0.25, 0, OOR.z + OOR.R + 0.22], ry: Math.PI },
  ];
  // The pin over the ooruni.
  const pin = new THREE.Group();
  const cone = mesh(new THREE.ConeGeometry(0.16, 0.7, 18), M.pin);
  cone.rotation.x = Math.PI;
  cone.position.y = 0.35;
  const hd = mesh(new THREE.SphereGeometry(0.24, 20, 14), M.pin);
  hd.position.y = 0.82;
  const dt = mesh(new THREE.SphereGeometry(0.09, 12, 8), M.pinHead);
  dt.position.set(0, 0.86, 0.19);
  pin.add(cone, hd, dt);
  pin.position.set(OOR.x - 1.2, 0, OOR.z + FH + 0.5);
  scene.add(pin);
  const keys = [
    { t: c.s(0) - 0.4, p: [5.0, 15.5, 15.0], l: [0, -0.6, 0.2] },
    { t: c.e(0), p: [4.2, 13.6, 14.0], l: [0, -0.6, 0.4] },
    { t: c.e(1) + 0.4, p: [3.2, 11.2, 12.6], l: [0, -0.6, 0.6] },
  ];
  const tPin = at(c, 0, 0.2), tName = at(c, 1, 0.25);
  return {
    scene,
    update(t) {
      glide(keys, t, 38);
      v.kul.flow(t, 0.5);
      v.oor.flow(t);
      man.pose("Idle", t);
      cw.pose(t, false, Math.sin(t * 0.8) * 0.2);
      const wt = track(wKeys, t);
      place(wm.p.group, wt);
      wm.p.pose(wt.moving ? "Walk_Carry" : "Idle", t);
      const u = k(t, tPin, tPin + 0.6);
      pin.visible = u > 0.001;
      pin.position.y = (1 - u) * 1.2;
      pin.scale.setScalar(Math.max(0.001, u));
      ui.label("ram", "ராமநாதபுரம் பக்கம்", pin.position.clone().add(new V3(0, 1.1, 0)), win(t, tPin + 0.4, c.e(0) + 0.2, 0.25, 0.2), "");
      ui.label("kul", "குளம்", new V3(KUL.x, WL_K, KUL.z), win(t, tName + 0.4, c.e(1) + 0.4, 0.25, 0.2), "cool");
      ui.draw.push((X, tt) => {
        const a = win(t, tName, c.e(1) + 0.4, 0.3, 0.2);
        nameTag(X, "ஊருணி", 540, 290, a, { font: '96px "Head"' });
        const p = screen(new V3(OOR.x, WL_O, OOR.z));
        sparkles(X, p.x, p.y, 230, a, tt, 9, 17);
      });
    },
  };
}

/** Thumbnail: the hook frame, both ponds (clear ooruni in front, murky kulam behind). */
export const THUMB = {
  at: 2.6,
  y: 130,
  centerY: 520,
  lines: [
    { text: "ஒரு ஊருக்கு", kind: "ink", size: 92 },
    { text: "ஏன் <em>ரெண்டு</em> குளம்?", kind: "banner", size: 100 },
    { text: "வாங்க <em>பாக்கலாம்</em>", kind: "banner", size: 72, y: 0, color: "#0b1d4a", stroke: "#030a1f", tilt: 0.025 },
  ],
};

export const SCENES = {
  hook: (c, tl) => hero(c, tl, "start"),
  outro: (c, tl) => hero(c, tl, "end"),
  one: oneScene,
  two: twoScene,
  kural: kuralScene,
  name: nameScene,
};
