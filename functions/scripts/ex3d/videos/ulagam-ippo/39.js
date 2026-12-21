/**
 * Ulagam Ippo 39 "Kumizhi Tank Sluice": the kumizhi thoombu, the bottom sluice of old Tamil eris.
 * Build-it story: how do we send tank water to the fields? → build a bund, rain fills the eri → just cut the
 * bund at the top? → the rush eats the bund and breaks it → rain also brings soil: silt settles, year after
 * year the eri fills up → the fix: a stone box on the tank bed, inside the eri → a hole on top closed by a
 * knob-shaped stone (kumizh), small holes at the bottom → a tunnel under the bund to the fields → someone
 * lifts the stone → the water swirls in and drags the bottom silt out with it → the silt feeds the fields and
 * the eri stays deep (as people explain it) → the village neerkatti shares the water → Pandya inscriptions
 * (~1,200 years) and Chola tanks → "குமிழித் தூம்பு" → loops back to the hook.
 *
 * The set is a toy diorama block: tank (x < XI) | earth bund (XI…XO) | paddy fields (x > XO). The
 * tunnel and field channel run along x in the strip z ∈ [HZ0, 0], so cut views (front face at z = 0)
 * show the stone box and the tunnel in section.
 */
import { THREE, V3, ui, camera, W, H, clamp01, ease, lerp, k, win, fract, hash, sky, lights, dots, setDot, glide } from "/core.js";
import { loadPeople, person, SKIN } from "/kit/people.js";
import { cross, tick, arrow, sparkles, nameTag } from "/kit/icons.js";

export async function preload() {
  await loadPeople(["Worker_Male"]);
}

// ───────────── helpers ─────────────
const at = (c, i, f) => c.s(i) + (c.e(i) - c.s(i)) * f;
const screen = (v) => {
  const p = v.clone().project(camera);
  return { x: ((p.x + 1) / 2) * W, y: ((1 - p.y) / 2) * H };
};
const std = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.75, metalness: 0, ...o });
function mesh(g, m, shadow = true) {
  const o = new THREE.Mesh(g, m);
  o.castShadow = o.receiveShadow = shadow;
  return o;
}
function canvasTex(w, h, draw, repeat = [1, 1]) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  draw(c.getContext("2d"), w, h);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(repeat[0], repeat[1]);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}
/** Speckled surface: base colour + soft dots (deterministic). */
const speck = (base, cols, n, r = 2) => (g, w, h) => {
  g.fillStyle = base;
  g.fillRect(0, 0, w, h);
  for (let i = 0; i < n; i++) {
    g.fillStyle = cols[i % cols.length];
    g.globalAlpha = 0.3 + hash(i, 9) * 0.5;
    g.beginPath();
    g.arc(hash(i, 7) * w, hash(i, 8) * h, r * (0.5 + hash(i, 6)), 0, 7);
    g.fill();
  }
  g.globalAlpha = 1;
};
/** Bright ripples for the tank surface. */
function rippleTex(rep) {
  return canvasTex(256, 256, (g, s) => {
    g.fillStyle = "#3d9fea";
    g.fillRect(0, 0, s, s);
    g.lineCap = "round";
    for (let i = 0; i < 70; i++) {
      const x = hash(i, 1) * s, y = hash(i, 2) * s, l = 16 + hash(i, 3) * 40;
      g.strokeStyle = `rgba(255,255,255,${0.2 + hash(i, 4) * 0.35})`;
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
/** Running water: light streaks on blue (u along the flow). */
function flowTex(rep, base = "#45b4f2") {
  return canvasTex(256, 64, (g) => {
    g.fillStyle = base;
    g.fillRect(0, 0, 256, 64);
    g.strokeStyle = "rgba(255,255,255,.7)";
    g.lineWidth = 3;
    for (let i = 0; i < 9; i++) {
      const y = 6 + hash(i, 3) * 52, x = hash(i, 4) * 256, l = 30 + hash(i, 5) * 50;
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x + l, y + (hash(i, 6) - 0.5) * 4);
      g.stroke();
    }
  }, rep);
}
/** Granite with rows of carved strokes (an old inscription look, no readable letters). */
function inscribedTex() {
  return canvasTex(128, 256, (g, w, h) => {
    speck("#cdb898", ["#b39d7c", "#e2d1b4", "#a48d70"], 300, 1.6)(g, w, h);
    g.strokeStyle = "rgba(90,74,60,.75)";
    g.lineWidth = 2.2;
    for (let r = 0; r < 13; r++) {
      let x = 12;
      const y = 22 + r * 17;
      while (x < w - 16) {
        const l = 4 + hash(r * 31 + x, 2) * 9;
        g.beginPath();
        g.moveTo(x, y + (hash(x, r) - 0.5) * 4);
        g.quadraticCurveTo(x + l / 2, y - 6 * hash(x + r, 5), x + l, y + (hash(x, r + 3) - 0.5) * 5);
        g.stroke();
        x += l + 4 + hash(x, r + 7) * 4;
      }
    }
  });
}

let MAT = null;
function mats() {
  if (MAT) return MAT;
  MAT = {
    earth: std(0xffffff, { map: canvasTex(256, 256, speck("#d0a26c", ["#b98955", "#e0b984", "#a87a48"], 650, 2.6), [2, 1]), roughness: 0.95 }),
    bed: std(0xffffff, { map: canvasTex(256, 256, speck("#c49a66", ["#a88050", "#d6b07c"], 500, 2.4), [6, 4]), roughness: 1 }),
    grass: std(0xffffff, { map: canvasTex(256, 256, speck("#74c04f", ["#5aad3c", "#8bd466", "#4e9a35"], 900, 2.5), [10, 10]), roughness: 0.9 }),
    field: std(0xffffff, { map: canvasTex(256, 256, speck("#b68f5c", ["#9f7a4a", "#c9a36e"], 600, 2.4), [6, 6]), roughness: 1 }),
    ridge: std(0x9a7446, { roughness: 1 }),
    granite: std(0xffffff, { map: canvasTex(128, 128, speck("#cdb898", ["#b39d7c", "#e2d1b4", "#a48d70"], 300, 1.8)), roughness: 0.8 }),
    stoneDark: std(0x8a7a66, { roughness: 0.85 }),
    inscribed: std(0xffffff, { map: inscribedTex(), roughness: 0.8 }),
    silt: std(0xffffff, { map: canvasTex(128, 128, speck("#8f5e34", ["#7a4c27", "#a5713f"], 260, 2)), roughness: 1 }),
    siltDot: std(0x6b4423, { roughness: 1 }),
    swirl: std(0xffffff, { roughness: 0.3 }),
    rain: new THREE.MeshBasicMaterial({ color: 0xcfe8ff, transparent: true, opacity: 0.8 }),
    trunk: std(0x8a5a32, { roughness: 0.9 }),
    leaf: std(0x3f9a3a, { roughness: 0.8 }),
    hill: std(0x86c75f, { roughness: 1 }),
    cloud: std(0xffffff, { roughness: 0.9 }),
    rainCloud: std(0xe6edf5, { roughness: 0.9 }),
    plotWater: std(0x5cb8f0, { roughness: 0.15, transparent: true, opacity: 0.8 }),
    flood: std(0x9c8058, { roughness: 0.3, transparent: true, opacity: 0.9 }),
  };
  return MAT;
}

// ───────────── the diorama ─────────────
const BOT = -1.55; // block bottom
const BED = -0.3; // tank bed
const FLD = -0.55; // field level (= tunnel roof)
const TY0 = -0.97; // tunnel / channel / stone-box floor
const TY1 = FLD;
const CREST = 0.85; // bund top
const WL = 0.55; // full tank
const XT0 = -10, XI = -1.6, XC0 = -0.45, XC1 = 0.45, XO = 1.6, XF1 = 8;
const ZB = 6, ZF = 6;
const HZ0 = -0.4; // tunnel/channel strip z ∈ [HZ0, 0]
// The stone box (கல் பெட்டி): x ∈ CX ± CW, z ∈ [CZ0, 0], floor TY0, roof top TOP. Plug hole at (CX, CZ).
const CX = -4.2, CW = 0.65, CZ0 = -1.0, CZ = -0.5;
const TOP = BED + 0.5;
const WT = 0.12;
const FTOP = 1.45; // stone frame (two pillars + beam) top
const LIFT = 0.32; // how far the stone plug rises
const HOLE_Y = BED + 0.075; // the small bottom holes
const BACK_HOLES = [CX - 0.36, CX, CX + 0.36]; // in the back wall (x)
const SIDE_HOLES = [-0.72, -0.3]; // in the -x wall (z)

function box6(w, h, d, m, x, y, z, scene) {
  const o = mesh(new THREE.BoxGeometry(w, h, d), m);
  o.position.set(x, y, z);
  if (scene) scene.add(o);
  return o;
}
/** A box from corner ranges, its pivot at the bottom (so scale.y grows it from the ground). */
function pbox(x0, x1, y0, y1, z0, z1, m, parent) {
  const g = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0);
  g.translate(0, (y1 - y0) / 2, 0);
  const o = mesh(g, m);
  o.position.set((x0 + x1) / 2, y0, (z0 + z1) / 2);
  if (parent) parent.add(o);
  return o;
}
function palm(scene, x, y, z, s = 1) {
  const M = mats();
  const g = new THREE.Group();
  const tr = mesh(new THREE.CylinderGeometry(0.06, 0.1, 2.4, 10), M.trunk);
  tr.position.y = 1.2;
  tr.rotation.z = 0.08;
  g.add(tr);
  for (let i = 0; i < 6; i++) {
    const l = mesh(new THREE.SphereGeometry(0.65, 12, 8), M.leaf);
    l.scale.set(1, 0.12, 0.3);
    const a = (i / 6) * Math.PI * 2;
    l.position.set(Math.cos(a) * 0.5 + 0.1, 2.35, Math.sin(a) * 0.5);
    l.rotation.set(0, -a, -0.35);
    g.add(l);
  }
  g.position.set(x, y, z);
  g.scale.setScalar(s);
  scene.add(g);
  return g;
}
function cloud(scene, x, y, z, s = 1, m = null) {
  const g = new THREE.Group();
  for (let i = 0; i < 5; i++) {
    const b = mesh(new THREE.SphereGeometry(0.9 + hash(i, s * 3) * 0.5, 16, 10), m || mats().cloud, false);
    b.position.set((i - 2) * 0.9, hash(i, 5) * 0.4, hash(i, 6) * 0.5);
    g.add(b);
  }
  g.position.set(x, y, z);
  g.scale.set(s, s * 0.7, s);
  scene.add(g);
  return g;
}
/** A slab of ground with its own top material. */
function slab(scene, x0, x1, y0, y1, z0, z1, top) {
  const M = mats();
  if (x1 - x0 < 1e-4 || y1 - y0 < 1e-4 || z1 - z0 < 1e-4) return null;
  return box6(x1 - x0, y1 - y0, z1 - z0, [M.earth, M.earth, top, M.earth, M.earth, M.earth], (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, scene);
}
/** A box whose top can be bent per x (silt layer): set(fn) puts the top at BED + fn(x). */
function siltPiece(scene, x0, x1, z0, z1, segs) {
  const M = mats();
  const g = new THREE.BoxGeometry(x1 - x0, 1, z1 - z0, segs, 1, 1);
  g.translate((x0 + x1) / 2, 0.5, (z0 + z1) / 2);
  const pos = g.attributes.position;
  const top = [];
  for (let i = 0; i < pos.count; i++) if (pos.getY(i) > 0.5) top.push(i);
  const m = mesh(g, M.silt);
  m.castShadow = false;
  m.position.y = BED - 0.004;
  scene.add(m);
  return {
    m,
    set(fn) {
      let mx = 0;
      for (const i of top) {
        const h = Math.max(0.001, fn(pos.getX(i)));
        mx = Math.max(mx, h);
        pos.setY(i, h + 0.004);
      }
      pos.needsUpdate = true;
      g.computeVertexNormals();
      m.visible = mx > 0.006;
    },
  };
}
const dip = (x, x0, d, w) => d * Math.exp(-(((x - x0) / w) ** 2));
/** A point `u` (0–1) along a polyline (by length). */
function along(pts, lens, total, u, out) {
  let d = clamp01(u) * total;
  for (let i = 0; i < lens.length; i++) {
    if (d <= lens[i] || i === lens.length - 1) {
      const f = lens[i] > 0 ? clamp01(d / lens[i]) : 0;
      return out.copy(pts[i]).lerp(pts[i + 1], f);
    }
    d -= lens[i];
  }
  return out.copy(pts[pts.length - 1]);
}
function polyline(pts) {
  const lens = [];
  let total = 0;
  for (let i = 0; i < pts.length - 1; i++) {
    const l = pts[i].distanceTo(pts[i + 1]);
    lens.push(l);
    total += l;
  }
  return { pts, lens, total };
}

/**
 * Build the tank world. opts: cut (front face at z = 0, showing the section), sluice (the stone box, frame
 * and tunnel), tunnelFill (earth fills the tunnel until it is "built").
 */
function world(scene, { cut = false, sluice = false, tunnelFill = false, target = [-2, 0, 0], bx = 9, sun = [7, 11, 8] } = {}) {
  const M = mats();
  scene.background = sky("#4fa3f7", "#dff1ff");
  scene.fog = new THREE.Fog(0xdff1ff, 34, 95);
  lights(scene, { sun, target, color: 0xfff3dd, power: 2.6, hemi: [0xe8f4ff, 0x8a8070, 0.95], box: bx, env: 0.6 });
  const Z1 = cut ? 0 : ZF;
  // Lawn round the block, far hills, clouds.
  const lawn = mesh(new THREE.PlaneGeometry(200, 200), M.grass, false);
  lawn.rotation.x = -Math.PI / 2;
  lawn.position.y = BOT;
  lawn.receiveShadow = true;
  scene.add(lawn);
  for (const [x, z, r] of [[-6, -22, 10], [10, -26, 12], [-22, -14, 9], [24, -12, 8]]) {
    const h = mesh(new THREE.SphereGeometry(r, 24, 14), M.hill, false);
    h.scale.y = 0.32;
    h.position.set(x, BOT, z);
    scene.add(h);
  }
  cloud(scene, -8, 7.5, -26, 1.6);
  cloud(scene, 7, 8.5, -30, 2.0);
  // Ground slabs.
  if (sluice) {
    slab(scene, XT0, CX - CW, BOT, BED, -ZB, Z1, M.bed);
    slab(scene, CX - CW, CX + CW, BOT, BED, -ZB, CZ0, M.bed);
    slab(scene, CX - CW, CX + CW, BOT, TY0, CZ0, 0, M.stoneDark);
    if (!cut) slab(scene, CX - CW, CX + CW, BOT, BED, 0, Z1, M.bed);
    slab(scene, CX + CW, XI, BOT, BED, -ZB, HZ0, M.bed);
    slab(scene, CX + CW, XI, BOT, TY0, HZ0, 0, M.earth);
    slab(scene, CX + CW, XI, TY1, BED, HZ0, 0, M.bed);
    if (!cut) slab(scene, CX + CW, XI, BOT, BED, 0, Z1, M.bed);
    slab(scene, XI, XO, BOT, TY1, -ZB, HZ0, M.earth);
    slab(scene, XI, XO, BOT, TY0, HZ0, 0, M.earth);
    if (!cut) slab(scene, XI, XO, BOT, TY1, 0, Z1, M.earth);
  } else {
    slab(scene, XT0, XI, BOT, BED, -ZB, Z1, M.bed);
    slab(scene, XI, XO, BOT, TY1, -ZB, Z1, M.earth);
  }
  // Fields with the channel trench in the strip.
  slab(scene, XO, XF1, BOT, FLD, -ZB, HZ0, M.field);
  slab(scene, XO, XF1, BOT, TY0, HZ0, 0, M.field);
  if (!cut) slab(scene, XO, XF1, BOT, FLD, 0, Z1, M.field);
  // The bund: an earth trapezoid, in 0.25-wide slices (so a breach can be cut).
  const sh = new THREE.Shape();
  sh.moveTo(XI, TY1);
  sh.lineTo(XO, TY1);
  sh.lineTo(XC1, CREST);
  sh.lineTo(XC0, CREST);
  sh.lineTo(XI, BED);
  sh.closePath();
  const SL = 0.25;
  const bg = new THREE.ExtrudeGeometry(sh, { depth: SL, bevelEnabled: false });
  const bund = [];
  for (let z = -ZB; z < Z1 - 1e-4; z += SL) {
    const m = mesh(bg, [M.earth, M.grass]);
    m.position.z = z;
    scene.add(m);
    bund.push({ m, zc: z + SL / 2 });
  }
  // Water (tank): one box, its top a ripple sheet, its sides see-through.
  const wTex = rippleTex([7, 5]);
  const wTop = std(0xffffff, { map: wTex, roughness: 0.1, transparent: true, opacity: 0.8, depthWrite: false });
  const wSide = new THREE.MeshPhysicalMaterial({ color: 0x47a8f5, roughness: 0.05, metalness: 0, clearcoat: 1, transparent: true, opacity: 0.4, depthWrite: false });
  const wz0 = -ZB + 0.004, wz1 = Z1 - 0.004;
  const wg = new THREE.BoxGeometry(1, 1, wz1 - wz0);
  wg.translate(0.5, 0.5, (wz0 + wz1) / 2);
  const water = new THREE.Mesh(wg, [wSide, wSide, wTop, wSide, wSide, wSide]);
  water.position.set(XT0 + 0.004, BED, 0);
  water.renderOrder = 2;
  scene.add(water);
  const cTop = new THREE.Color(0xffffff), cSide = new THREE.Color(0x47a8f5);
  const mTop = new THREE.Color(0xc9a77a), mSide = new THREE.Color(0x9a7a50);
  // Silt layer on the tank bed.
  const silt = [];
  const sz0 = -ZB + 0.002, sz1 = Z1 - 0.002;
  if (sluice) {
    silt.push(siltPiece(scene, XT0, CX - CW, sz0, sz1, 48));
    silt.push(siltPiece(scene, CX + CW, XI + 0.25, sz0, sz1, 24));
    silt.push(siltPiece(scene, CX - CW, CX + CW, sz0, CZ0, 8));
    if (!cut) silt.push(siltPiece(scene, CX - CW, CX + CW, 0, sz1, 8));
  } else silt.push(siltPiece(scene, XT0, XI + 0.25, sz0, sz1, 64));
  // Paddy plots (ridges, water sheets, paddy).
  const plots = [];
  const px = [XO + 0.35, XF1 - 0.2], nx = 3, gx = (px[1] - px[0]) / nx;
  const zones = [[-ZB + 0.2, HZ0 - 0.18]];
  if (!cut) zones.push([0.18, ZF - 0.2]);
  for (const [za, zb] of zones)
    for (let j = 0; j < 2; j++)
      for (let i = 0; i < nx; i++) {
        const x0 = px[0] + i * gx, x1 = x0 + gx - 0.1;
        const z0 = za + ((zb - za) / 2) * j, z1 = z0 + (zb - za) / 2 - 0.1;
        plots.push({ x0, x1, z0, z1, cx: (x0 + x1) / 2, cz: (z0 + z1) / 2 });
      }
  const ridgeH = 0.07;
  for (const p of plots) {
    box6(p.x1 - p.x0 + 0.1, ridgeH, 0.08, M.ridge, p.cx, FLD + ridgeH / 2, p.z0 - 0.04, scene);
    box6(p.x1 - p.x0 + 0.1, ridgeH, 0.08, M.ridge, p.cx, FLD + ridgeH / 2, p.z1 + 0.04, scene);
    box6(0.08, ridgeH, p.z1 - p.z0, M.ridge, p.x0 - 0.04, FLD + ridgeH / 2, p.cz, scene);
    box6(0.08, ridgeH, p.z1 - p.z0, M.ridge, p.x1 + 0.04, FLD + ridgeH / 2, p.cz, scene);
    const wp = mesh(new THREE.PlaneGeometry(p.x1 - p.x0, p.z1 - p.z0), M.plotWater, false);
    wp.rotation.x = -Math.PI / 2;
    wp.position.set(p.cx, FLD + 0.03, p.cz);
    wp.receiveShadow = true;
    scene.add(wp);
    p.water = wp;
  }
  const paddyM = std(0x7cc43c, { roughness: 0.7 });
  const spots = [];
  for (const p of plots)
    for (let x = p.x0 + 0.16; x < p.x1 - 0.1; x += 0.27)
      for (let z = p.z0 + 0.16; z < p.z1 - 0.1; z += 0.27) spots.push([x + (hash(spots.length, 3) - 0.5) * 0.06, z + (hash(spots.length, 4) - 0.5) * 0.06]);
  const pg = new THREE.ConeGeometry(0.06, 0.3, 5);
  pg.translate(0, 0.15, 0);
  const paddy = new THREE.InstancedMesh(pg, paddyM, spots.length);
  paddy.castShadow = false;
  paddy.receiveShadow = true;
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new V3(), ps = new V3();
  spots.forEach(([x, z], i) => {
    q.setFromAxisAngle(new V3(0, 1, 0), hash(i, 7) * 6);
    sc.set(1, 0.8 + hash(i, 8) * 0.4, 1);
    ps.set(x, 0, z);
    paddy.setMatrixAt(i, m4.compose(ps, q, sc));
  });
  const paddyG = new THREE.Group();
  paddyG.add(paddy);
  paddyG.position.y = FLD;
  scene.add(paddyG);
  const dry = new THREE.Color(0xc8c060), lush = new THREE.Color(0x4fb532);
  // Channel water (trench in the strip, out of the tunnel to the far end).
  const chTex = flowTex([XF1 - XO, 1]);
  const chM = std(0xffffff, { map: chTex, roughness: 0.12, transparent: true, opacity: 0.88 });
  const chG = new THREE.BoxGeometry(XF1 - XO - 0.01, 1, -HZ0 - 0.012);
  chG.translate((XF1 + XO) / 2, 0.5, HZ0 / 2 - 0.002);
  const channel = mesh(chG, chM, false);
  channel.position.y = TY0;
  scene.add(channel);
  const cBlue = new THREE.Color(0xffffff), cMud = new THREE.Color(0xc89b68);
  // Palms on the field side.
  for (const [x, z, s] of [[XF1 - 0.4, -5.2, 1.0], [XF1 - 0.45, 5.4, 0.9], [XO + 0.2, -5.6, 0.8], [XO + 2.6, -5.65, 0.9]]) if (z < Z1) palm(scene, x, FLD, z, s);

  const o = {
    scene, bund, water, silt, plots, paddyG, channel, Z1,
    /** Tank water level (top y); hidden at or below the bed. */
    setWater(level, t = 0) {
      const lv = Math.max(BED + 0.001, level);
      const xe = XI + ((lv - BED) / (CREST - BED)) * (XC0 - XI) + 0.03;
      water.scale.set(xe - XT0, lv - BED, 1);
      water.visible = level > BED + 0.01;
      wTex.offset.set(t * 0.03, t * 0.02);
    },
    /** 0 = clear blue, 1 = muddy brown. */
    setMud(m) {
      wTop.color.copy(cTop).lerp(mTop, m);
      wSide.color.copy(cSide).lerp(mSide, m);
    },
    setSilt(fn) {
      silt.forEach((s) => s.set(fn));
    },
    /** Paddy growth g (0 = tiny, dry; 1 = tall, green). */
    setPaddy(g) {
      paddyG.scale.set(1, Math.max(0.001, lerp(0.3, 1, g)), 1);
      paddyM.color.copy(dry).lerp(lush, clamp01(g));
    },
    /** Plot i flooded 0–1 (the sheet grows from the channel side). */
    setPlot(i, f) {
      const p = plots[i];
      p.water.visible = f > 0.01;
      p.water.scale.set(1, Math.max(0.001, f), 1);
      const side = p.cz < 0 ? 1 : -1; // grow from the channel edge
      p.water.position.z = p.cz + side * (1 - f) * (p.z1 - p.z0) * 0.5;
    },
    setChannel(a, t, mud = 0) {
      channel.visible = a > 0.01;
      channel.scale.y = Math.max(0.001, 0.22 * a);
      chTex.offset.x = -t * 0.5;
      chM.color.copy(cBlue).lerp(cMud, mud);
    },
    /** A bund breach at z0: depth 0–1, half-width w. */
    setBreach(z0, depth, w) {
      bund.forEach(({ m, zc }) => {
        const s = 1 - depth * Math.exp(-(((zc - z0) / w) ** 2) * 1.5);
        m.scale.y = Math.max(0.02, s);
        m.position.y = TY1 * (1 - m.scale.y);
      });
    },
  };
  o.setWater(WL);
  o.setSilt(() => 0);
  o.setPaddy(1);
  plots.forEach((_, i) => o.setPlot(i, 1));
  o.setChannel(1, 0);
  if (sluice) Object.assign(o, stoneBox(scene, { cut, tunnelFill }));
  return o;
}

/** The kumizhi: stone box, roof with the top hole, the knob plug on a stone rod, two pillars + beam; the tunnel. */
function stoneBox(scene, { cut, tunnelFill }) {
  const M = mats();
  const g = new THREE.Group();
  scene.add(g);
  const x0 = CX - CW, x1 = CX + CW, z1 = cut ? 0 : 0;
  const R0 = TOP - WT; // roof bottom
  const floor = pbox(x0, x1, TY0 - 0.001, TY0 + 0.05, CZ0, z1, M.granite, g);
  const walls = [];
  // Back wall (z = CZ0): solid below the bed, three small holes at bed level, solid above.
  const bw = new THREE.Group();
  pbox(x0, x1, TY0, BED, CZ0, CZ0 + WT, M.granite, bw);
  const hw = 0.2;
  const edges = [x0, ...BACK_HOLES.flatMap((h) => [h - hw / 2, h + hw / 2]), x1];
  for (let i = 0; i < edges.length; i += 2) pbox(edges[i], edges[i + 1], BED, BED + 0.15, CZ0, CZ0 + WT, M.granite, bw);
  pbox(x0, x1, BED + 0.15, R0, CZ0, CZ0 + WT, M.granite, bw);
  g.add(bw);
  walls.push(bw);
  // -x wall (along z): two small holes.
  const sw = new THREE.Group();
  pbox(x0, x0 + WT, TY0, BED, CZ0 + WT, z1, M.granite, sw);
  const ez = [CZ0 + WT, ...SIDE_HOLES.flatMap((h) => [h - hw / 2, h + hw / 2]), z1];
  for (let i = 0; i < ez.length; i += 2) pbox(x0, x0 + WT, BED, BED + 0.15, ez[i], ez[i + 1], M.granite, sw);
  pbox(x0, x0 + WT, BED + 0.15, R0, CZ0 + WT, z1, M.granite, sw);
  g.add(sw);
  walls.push(sw);
  // +x wall: the tunnel mouth at the bottom (strip HZ0…0).
  const ew = new THREE.Group();
  pbox(x1 - WT, x1, TY0, R0, CZ0 + WT, HZ0, M.granite, ew);
  pbox(x1 - WT, x1, TY1, R0, HZ0, z1, M.granite, ew);
  g.add(ew);
  walls.push(ew);
  if (!cut) {
    const fw = new THREE.Group();
    pbox(x0 + WT, x1 - WT, TY0, R0, -WT, 0, M.granite, fw);
    g.add(fw);
    walls.push(fw);
  }
  // Roof slabs round the square top hole (half size HH at CX, CZ).
  const HH = 0.17;
  const roof = new THREE.Group();
  pbox(x0, CX - HH, R0, TOP, CZ0, z1, M.granite, roof);
  pbox(CX + HH, x1, R0, TOP, CZ0, z1, M.granite, roof);
  pbox(CX - HH, CX + HH, R0, TOP, CZ0, CZ - HH, M.granite, roof);
  pbox(CX - HH, CX + HH, R0, TOP, CZ + HH, z1, M.granite, roof);
  g.add(roof);
  // Plug (kumizh): a stone knob, its cone sitting in the hole; a square stone rod up through the beam.
  const plug = new THREE.Group();
  const prof = [[0.001, -0.16], [0.11, -0.16], [0.2, 0.02], [0.21, 0.06], [0.12, 0.1], [0.07, 0.16]].map(([r, y]) => new THREE.Vector2(r, y));
  const knob = mesh(new THREE.LatheGeometry(prof, 28), M.granite);
  plug.add(knob);
  const ball = mesh(new THREE.SphereGeometry(0.12, 20, 14), M.granite);
  ball.position.y = 0.16;
  plug.add(ball);
  const rodLen = FTOP + 0.45 - (TOP + 0.2);
  const rod = mesh(new THREE.BoxGeometry(0.09, rodLen, 0.09), M.stoneDark);
  rod.position.y = 0.2 + rodLen / 2;
  plug.add(rod);
  const handle = mesh(new THREE.BoxGeometry(0.42, 0.07, 0.07), M.stoneDark);
  handle.position.y = 0.2 + rodLen;
  plug.add(handle);
  plug.position.set(CX, TOP, CZ);
  g.add(plug);
  // Two pillars on the roof, a beam on top (the rod passes through it); the +x pillar carries the inscription.
  const pillars = [];
  for (const s of [-1, 1]) {
    const m = s > 0 ? [M.granite, M.granite, M.granite, M.granite, M.inscribed, M.granite] : M.granite;
    const pl = pbox(CX + s * 0.47 - 0.1, CX + s * 0.47 + 0.1, TOP, FTOP, CZ - 0.1, CZ + 0.1, m, g);
    pillars.push(pl);
  }
  const beam = pbox(CX - 0.62, CX + 0.62, FTOP, FTOP + 0.13, CZ - 0.13, CZ + 0.13, M.granite, g);
  // The tunnel: lining slices from the box to the bund's outer toe (floor, roof, back wall), and earth fills.
  const NT = 12, tx0 = x1, tx1 = XO;
  const tunnel = [];
  for (let i = 0; i < NT; i++) {
    const a = tx0 + ((tx1 - tx0) * i) / NT, b = tx0 + ((tx1 - tx0) * (i + 1)) / NT;
    const seg = new THREE.Group();
    pbox(a, b, TY0 - 0.001, TY0 + 0.04, HZ0, 0, M.granite, seg);
    pbox(a, b, TY1 - 0.04, TY1 + 0.001, HZ0, 0, M.granite, seg);
    pbox(a, b, TY0, TY1, HZ0, HZ0 + 0.04, M.stoneDark, seg);
    scene.add(seg);
    const fill = tunnelFill ? slab(scene, a, b, TY0 + 0.001, TY1 - 0.001, HZ0 + 0.001, -0.001, M.earth) : null;
    tunnel.push({ seg, fill, a, b });
  }
  // Water running in the tunnel.
  const tTex = flowTex([6, 1]);
  const tM = std(0xffffff, { map: tTex, roughness: 0.12, transparent: true, opacity: 0.82 });
  const tG = new THREE.BoxGeometry(tx1 - tx0 + 0.02, 0.22, -HZ0 - 0.06);
  tG.translate((tx0 + tx1) / 2, TY0 + 0.15, HZ0 / 2 + 0.01);
  const tWater = mesh(tG, tM, false);
  scene.add(tWater);
  const cBlue = new THREE.Color(0xffffff), cMud = new THREE.Color(0xc89b68);

  // Flow particles: white swirl into the top hole; silt from the bed into the bottom holes; silt down the tunnel.
  const swirl = dots(scene, 26, M.swirl, 0.03, 8);
  const inS = dots(scene, 30, M.siltDot, 0.034, 8);
  const outS = dots(scene, 46, M.siltDot, 0.036, 8);
  for (const d of [swirl, inS, outS]) d.castShadow = false;
  const inPaths = [];
  for (let i = 0; i < 30; i++) {
    const back = i % 5 < 3;
    let p0, p1, p2;
    if (back) {
      const hx = BACK_HOLES[i % 3];
      p0 = new V3(hx + (hash(i, 1) - 0.5) * 0.5, BED + 0.06, CZ0 - 0.45 - hash(i, 2) * 0.8);
      p1 = new V3(hx, HOLE_Y, CZ0 + 0.06);
      p2 = new V3(hx + 0.1, TY0 + 0.12, CZ0 + 0.35 + hash(i, 3) * 0.2);
    } else {
      const hz = SIDE_HOLES[i % 2];
      p0 = new V3(CX - CW - 0.45 - hash(i, 2) * 0.9, BED + 0.06, hz + (hash(i, 1) - 0.5) * 0.4);
      p1 = new V3(CX - CW + 0.06, HOLE_Y, hz);
      p2 = new V3(CX - 0.25, TY0 + 0.12, hz + 0.1);
    }
    inPaths.push(polyline([p0, p1, p2, new V3(CX + 0.2, TY0 + 0.1, -0.22)]));
  }
  const outPaths = [];
  for (let i = 0; i < 46; i++) {
    const zz = -0.12 - hash(i, 4) * 0.2, yy = TY0 + 0.06 + hash(i, 5) * 0.13;
    outPaths.push(polyline([new V3(CX + 0.1, yy, -0.25), new V3(x1, yy, zz), new V3(XO, yy, zz), new V3(XO + 1.2 + hash(i, 6) * 4.5, yy + 0.02, zz)]));
  }
  const tmp = new V3();
  return {
    box: { g, floor, walls, roof, plug, pillars, beam },
    tunnel, tWater,
    /** Plug lift 0–1. */
    setLift(u) {
      plug.position.y = TOP + LIFT * u;
    },
    /** Flow on/off (a), muddy-ness of the tunnel water. */
    flow(t, a, mud = 0.6) {
      tWater.visible = a > 0.02;
      tWater.scale.y = Math.max(0.001, a);
      tTex.offset.x = -t * 0.9;
      tM.color.copy(cBlue).lerp(cMud, mud);
      for (let i = 0; i < 26; i++) {
        const u = fract(t * 0.55 + hash(i, 1));
        const r = lerp(0.62, 0.13, u), ang = t * 2.6 + i * 0.9 + u * 5;
        const y = lerp(TOP + 0.55, TOP + 0.02, u);
        setDot(swirl, i, CX + r * Math.cos(ang), y, CZ + r * Math.sin(ang) * 0.8, a > 0.02 ? Math.sin(u * Math.PI) * 1.3 + 0.2 : 0.0001);
      }
      swirl.instanceMatrix.needsUpdate = true;
      inPaths.forEach((pl, i) => {
        const u = fract(t * 0.32 + hash(i, 9));
        along(pl.pts, pl.lens, pl.total, u, tmp);
        setDot(inS, i, tmp.x, tmp.y, tmp.z, a > 0.02 ? 1 : 0.0001);
      });
      inS.instanceMatrix.needsUpdate = true;
      outPaths.forEach((pl, i) => {
        const u = fract(t * 0.16 + hash(i, 10));
        along(pl.pts, pl.lens, pl.total, u, tmp);
        setDot(outS, i, tmp.x, tmp.y, tmp.z, a > 0.02 ? 1 - 0.5 * clamp01((u - 0.8) / 0.2) : 0.0001);
      });
      outS.instanceMatrix.needsUpdate = true;
    },
    /** Tunnel slices built up to n (0–NT, fractional = the next slice growing). */
    setTunnel(n) {
      tunnel.forEach(({ seg, fill }, i) => {
        const u = clamp01(n - i);
        seg.visible = u > 0.001;
        seg.scale.set(1, 1, Math.max(0.001, u));
        seg.position.z = 0;
        if (fill) fill.visible = u < 0.999;
      });
    },
  };
}

const MAN = { Skin: SKIN.brown, Shirt: 0xf6f1e6, Pants: 0xf2ead8, Vest: 0xe8a33c, Hat: 0xf6f1e6, Hair: 0x1a1210 };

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
/** A red ring round a world point (radius in px). */
function ring(X, p, r, a, tt) {
  if (a < 0.003) return;
  X.save();
  X.globalAlpha = a;
  X.lineWidth = 14;
  X.strokeStyle = "#ff2d20";
  X.shadowColor = "rgba(0,0,0,.3)";
  X.shadowBlur = 10;
  X.beginPath();
  X.arc(p.x, p.y, r * (0.75 + 0.25 * ease(a)) * (1 + 0.03 * Math.sin(tt * 5)), 0, Math.PI * 2);
  X.stroke();
  X.restore();
}
/** Silt bed: base thickness, sucked low round the box when flowing (f 0–1). */
const siltFlow = (base, f) => (x) => Math.max(0.01, base - dip(x, CX, base * 0.85 * f, 1.25));

// ───────────── 1 + 17. Hook / outro: the cutaway, plug up, water swirling in, silt carried to the fields ─────────────
function hero(c, tl, mode) {
  const scene = new THREE.Scene();
  const w = world(scene, { cut: true, sluice: true, target: [CX + 1, 0, -0.5], bx: 4.5 });
  w.setSilt(siltFlow(0.16, 0.7));
  w.setLift(1);
  w.setChannel(1, 0, 0.55);
  const t0 = mode === "end" ? c.s(0) - 0.35 : 0;
  const keys = [
    { t: t0, p: [CX + 2.3, 2.0, 8.0], l: [CX + 0.25, 0.78, -0.5] },
    { t: c.e(0) + 0.3, p: [CX + 2.1, 1.9, 7.6], l: [CX + 0.22, 0.74, -0.5] },
  ];
  const P = new V3(CX, BED + 0.05, CZ0 + 0.1);
  return {
    scene,
    update(t) {
      glide(keys, t, 38);
      w.setWater(WL, t);
      w.setChannel(1, t, 0.55);
      w.flow(t, 1, 0.6);
      const a = win(t, c.s(0) + 0.3, c.e(0) + 0.8, 0.25, 0.3);
      if (a < 0.003) return;
      ui.draw.push((X, tt) => {
        const p = screen(P);
        ring(X, p, 120, a, tt);
        arrow(X, Math.max(130, p.x - 300), p.y - 300, Math.atan2(1, 1), 170, a, "#ff2d20", 30);
        sparkles(X, p.x, p.y, 170, a, tt, 6, 21);
      });
    },
  };
}

// ───────────── 2–3. Build: dry land and fields → the bund rises → rain fills the eri ─────────────
function build(c) {
  const M = mats();
  const scene = new THREE.Scene();
  const w = world(scene, { target: [-1, 0, 0], bx: 11 });
  w.setPaddy(0.15);
  w.plots.forEach((_, i) => w.setPlot(i, 0));
  // Rain: dark-ish clouds and falling streaks over the tank.
  const rc = [cloud(scene, -6, 4.2, -2, 1.3, M.rainCloud), cloud(scene, -3.5, 4.6, 1.5, 1.1, M.rainCloud)];
  const drops = dots(scene, 70, M.rain, 0.02, 6);
  drops.castShadow = false;
  const keys = [
    { t: c.s(0) - 0.4, p: [XF1 + 5.5, 5.6, 6.5], l: [-1.0, -0.6, -0.5] },
    { t: c.e(0), p: [XF1 + 4.6, 4.9, 5.6], l: [-1.6, -0.4, -0.6] },
    { t: c.e(1) + 0.4, p: [XF1 + 3.4, 4.4, 5.0], l: [-3.0, -0.1, -0.8] },
  ];
  const tB0 = at(c, 1, 0.02), tB1 = at(c, 1, 0.42), tR0 = at(c, 1, 0.45), tF1 = c.e(1) + 0.2;
  return {
    scene,
    update(t) {
      glide(keys, t, 38);
      // Bund rises (slices from back to front).
      w.bund.forEach(({ m }, j) => {
        const u = k(t, tB0 + j * 0.012, tB0 + j * 0.012 + (tB1 - tB0) * 0.55);
        m.visible = u > 0.001;
        m.scale.y = Math.max(0.001, u);
        m.position.y = TY1 * (1 - m.scale.y);
      });
      // Rain, then the water rises.
      const ra = win(t, tR0, tF1 + 0.6, 0.3, 0.4);
      rc.forEach((g, i) => {
        g.visible = ra > 0.02;
        g.position.y = 4.4 + i * 0.4 + (1 - ra) * 1.5;
      });
      for (let i = 0; i < 70; i++) {
        const u = fract(t * 1.1 + hash(i, 1));
        if (ra > 0.05) setDot(drops, i, -8 + hash(i, 2) * 6.2, 4 - u * 4, -4 + hash(i, 3) * 8, 1, 4, 1);
        else setDot(drops, i, 0, -99, 0, 0.0001);
      }
      drops.instanceMatrix.needsUpdate = true;
      w.setWater(lerp(BED - 0.01, WL, k(t, tR0 + 0.2, tF1)), t);
      w.setChannel(0, t);
      ui.label("field", "வயல்", new V3(XO + 3.6, FLD + 0.2, 2.4), win(t, at(c, 0, 0.15), at(c, 1, 0.3), 0.25, 0.2), "good");
      ui.label("bund", "மண் கரை", new V3(0, CREST, 3.5), win(t, tB1, c.e(1) + 0.4, 0.25, 0.2));
      ui.label("eri", "ஏரி", new V3(-5.5, WL, 2.0), win(t, at(c, 1, 0.8), c.e(1) + 0.4, 0.25, 0.2), "cool");
      ui.draw.push((X) => bigText(X, "?", 540, 470, '200px "Pop"', "#ffd23c", win(t, at(c, 0, 0.25), c.e(0) + 0.1, 0.25, 0.25)));
    },
  };
}

// ───────────── 4–5. Cut the bund at the top → the rush eats it, the bund breaks ─────────────
function cutScene(c) {
  const M = mats();
  const scene = new THREE.Scene();
  const w = world(scene, { target: [0.5, 0, 2.5], bx: 6 });
  w.setPaddy(0.2);
  w.plots.forEach((_, i) => w.setPlot(i, 0));
  const ZBR = 2.5;
  const man = person("Worker_Male", { height: 0.9, colors: MAN });
  man.group.position.set(0.05, CREST, ZBR - 0.7);
  man.group.rotation.y = 0;
  scene.add(man.group);
  // Gush (a sloped sheet of muddy water through the breach), flood on the fields, clods.
  const gTex = flowTex([3, 1], "#8fb7d8");
  const gM = std(0xffffff, { map: gTex, roughness: 0.15, transparent: true, opacity: 0.92, side: THREE.DoubleSide });
  const gush = mesh(new THREE.BoxGeometry(1, 0.1, 1), gM, false);
  scene.add(gush);
  const flood = mesh(new THREE.CircleGeometry(1, 40), M.flood, false);
  flood.rotation.x = -Math.PI / 2;
  scene.add(flood);
  const clods = dots(scene, 24, std(0x9a7446, { roughness: 1 }), 0.06, 8);
  const keys = [
    { t: c.s(0) - 0.4, p: [5.6, 3.2, 7.4], l: [-0.3, 0.7, 2.2] },
    { t: c.e(0), p: [5.0, 2.9, 6.8], l: [-0.3, 0.65, 2.3] },
    { t: c.e(1) + 0.4, p: [7.6, 4.8, 8.6], l: [0.4, -0.2, 1.8] },
  ];
  const tD0 = at(c, 0, 0.2), tD1 = at(c, 0, 0.75), tG0 = c.s(1), tG1 = at(c, 1, 0.75);
  const A = new V3(), B = new V3();
  return {
    scene,
    update(t) {
      glide(keys, t, 38);
      // Line 4: a small notch dug at the top. Line 5: it is eaten deep and wide.
      const dig = k(t, tD0, tD1), er = k(t, tG0, tG1);
      const depth = 0.2 * dig + 0.75 * er, wd = lerp(0.3, 1.0, er);
      w.setBreach(ZBR, depth, wd);
      const dg = win(t, tD0 - 0.2, tG0 + 0.1, 0.3, 0.3);
      man.blend([["PickUp", 0.5 + 0.25 * Math.sin(t * 4), dg], ["Idle", t, 1 - dg]]);
      man.group.position.z = ZBR - 0.7 - er * 0.9;
      // Water level falls as it rushes out.
      const yN = TY1 + (CREST - TY1) * (1 - depth);
      const lv = lerp(WL, Math.max(BED + 0.15, yN + 0.05), k(t, at(c, 1, 0.2), c.e(1) + 0.4));
      w.setWater(lv, t);
      w.setMud(0.3 * er);
      const ga = k(t, at(c, 0, 0.7), at(c, 0, 0.9));
      gush.visible = ga > 0.01 && lv > yN;
      A.set(XC0 - 0.3, Math.max(yN, lv - 0.08) + 0.04, ZBR);
      B.set(XO + 0.9, FLD + 0.05, ZBR);
      gush.position.copy(A).lerp(B, 0.5);
      gush.scale.set(A.distanceTo(B), 1, Math.max(0.05, wd * 1.4 * (0.25 + 0.75 * er)));
      gush.rotation.z = Math.atan2(B.y - A.y, B.x - A.x);
      gTex.offset.x = -t * 1.4;
      const fl = k(t, at(c, 1, 0.1), c.e(1) + 0.3);
      flood.visible = fl > 0.01;
      flood.position.set(XO + 0.8 + fl * 1.6, FLD + 0.06, ZBR);
      flood.scale.set(0.2 + fl * 2.6, 0.2 + fl * 2.2, 1);
      for (let i = 0; i < 24; i++) {
        const u = fract(t * 0.7 + hash(i, 1));
        const p = A.clone().lerp(B, u);
        setDot(clods, i, p.x, p.y + 0.05 + Math.sin(u * Math.PI) * 0.2, ZBR + (hash(i, 2) - 0.5) * wd, er > 0.05 ? 1 : 0.0001);
      }
      clods.instanceMatrix.needsUpdate = true;
      ui.label("cut", "மேல வெட்டு", new V3(0, CREST, ZBR), win(t, at(c, 0, 0.35), c.e(0) + 0.2, 0.25, 0.2));
      ui.label("brk", "கரை உடையுது!", new V3(-0.3, 0.2, ZBR - 0.5), win(t, at(c, 1, 0.4), c.e(1) + 0.4, 0.25, 0.2), "hot");
      ui.draw.push((X) => {
        bigText(X, "?", 540, 330, '200px "Pop"', "#ffd23c", win(t, at(c, 0, 0.7), c.e(0) + 0.15, 0.25, 0.2));
        cross(X, 540, 400, 150, win(t, at(c, 1, 0.6), c.e(1) + 0.4, 0.15, 0.2));
      });
    },
  };
}

// ───────────── 6–7. Silt: rain water brings soil in; it settles; year by year the eri fills up ─────────────
function siltScene(c) {
  const M = mats();
  const scene = new THREE.Scene();
  const w = world(scene, { cut: true, target: [-4.5, 0, -1], bx: 6 });
  w.setPaddy(0.5);
  const rc = cloud(scene, -5.5, 3.8, -2.5, 1.3, M.rainCloud);
  const drops = dots(scene, 50, M.rain, 0.02, 6);
  drops.castShadow = false;
  const soil = dots(scene, 70, M.siltDot, 0.045, 8);
  soil.castShadow = false;
  const keys = [
    { t: c.s(0) - 0.4, p: [-1.8, 2.0, 7.6], l: [-5.2, 0.35, -1.2] },
    { t: c.e(0), p: [-2.2, 1.5, 6.6], l: [-5.2, 0.2, -1.0] },
    { t: c.e(1) + 0.4, p: [-2.5, 1.1, 6.0], l: [-5.2, 0.1, -0.8] },
  ];
  const tS0 = at(c, 1, 0.05), tS1 = at(c, 1, 0.8);
  return {
    scene,
    update(t) {
      glide(keys, t, 38);
      const grow = k(t, tS0, tS1);
      const H0 = 0.02 + 0.03 * k(t, at(c, 0, 0.4), c.e(0)) + 0.55 * grow;
      w.setSilt((x) => H0 * (1 - 0.25 * clamp01((x + 2.6) / 1.2)) + 0.03 * Math.sin(x * 1.7));
      w.setWater(WL, t);
      w.setMud(0.65 * win(t, at(c, 0, 0.2), c.e(1) + 0.6, 0.6, 1.4));
      w.setChannel(0.6, t);
      const ra = win(t, c.s(0) - 0.4, at(c, 1, 0.3), 0.3, 0.5);
      rc.visible = ra > 0.02;
      for (let i = 0; i < 50; i++) {
        const u = fract(t * 1.1 + hash(i, 1));
        if (ra > 0.05) setDot(drops, i, -8 + hash(i, 2) * 5, 3.5 - u * (3.5 - WL), -4 + hash(i, 3) * 3.8, 1, 4, 1);
        else setDot(drops, i, 0, -99, 0, 0.0001);
      }
      drops.instanceMatrix.needsUpdate = true;
      // Soil bits drift down to the bed, near the cut face so they show in section.
      const sa = win(t, at(c, 0, 0.35), c.e(1) + 0.4, 0.3, 0.4);
      for (let i = 0; i < 70; i++) {
        const u = fract(t * 0.35 + hash(i, 4));
        const x = -8.5 + hash(i, 5) * 6.6;
        const floorY = BED + H0;
        setDot(soil, i, x + Math.sin(u * 3 + i) * 0.08, lerp(WL - 0.02, floorY + 0.02, u), -0.12 - hash(i, 6) * 0.5, sa > 0.05 ? 1 - 0.6 * u : 0.0001);
      }
      soil.instanceMatrix.needsUpdate = true;
      const yrs = Math.round(lerp(1, 50, grow));
      ui.label("mud", "மண்", new V3(-6.5, WL + 0.1, -0.3), win(t, at(c, 0, 0.55), c.e(0) + 0.2, 0.25, 0.2), "hot");
      ui.label("silt", "வண்டல்", new V3(-4.2, BED + H0, 0), win(t, at(c, 1, 0.15), c.e(1) + 0.4, 0.25, 0.2));
      ui.label("full", "ஏரி மேடு!", new V3(-6.8, BED + H0 + 0.1, 0), win(t, at(c, 1, 0.75), c.e(1) + 0.4, 0.25, 0.2), "hot");
      ui.draw.push((X) => {
        const ya = win(t, tS0, c.e(1) + 0.4, 0.3, 0.2);
        bigText(X, `${yrs}`, 540, 330, '130px "Pop"', "#ffffff", ya);
        bigText(X, "வருஷம்", 540, 420, '64px "Head"', "#ffd23c", ya);
        cross(X, 540, 560, 120, win(t, at(c, 1, 0.82), c.e(1) + 0.4, 0.15, 0.2));
      });
    },
  };
}

// ───────────── 8–10. Fix: a stone box on the tank bed → top hole + knob stone, small bottom holes → tunnel ─────────────
function fix(c) {
  const scene = new THREE.Scene();
  const w = world(scene, { cut: true, sluice: true, tunnelFill: true, target: [CX + 1.5, 0, -0.5], bx: 5 });
  w.setSilt(() => 0.05);
  w.setPaddy(0.5);
  const B = w.box;
  const keys = [
    { t: c.s(0) - 0.4, p: [CX + 2.6, 1.9, 5.4], l: [CX + 0.2, -0.3, -0.5] },
    { t: c.e(0), p: [CX + 2.0, 1.3, 4.4], l: [CX + 0.1, -0.15, -0.5] },
    { t: at(c, 1, 0.6), p: [CX + 2.1, 1.35, 5.2], l: [CX + 0.1, 0.32, -0.5] },
    { t: c.e(1), p: [CX + 2.2, 1.25, 5.0], l: [CX + 0.2, 0.25, -0.5] },
    { t: at(c, 2, 0.15), p: [CX + 2.6, 0.5, 4.2], l: [CX + 1.5, -0.65, -0.2] },
    { t: c.e(2) + 0.4, p: [XO + 2.3, 1.9, 5.4], l: [CX + 2.4, -0.6, -0.3] },
  ];
  const tW0 = at(c, 0, 0.1), tW1 = at(c, 0, 0.45), tR0 = at(c, 0, 0.6), tR1 = at(c, 0, 0.88);
  const tK0 = at(c, 1, 0.18), tK1 = at(c, 1, 0.42), tP0 = at(c, 1, 0.45), tP1 = at(c, 1, 0.7);
  const tT0 = at(c, 2, 0.1), tT1 = at(c, 2, 0.75);
  return {
    scene,
    update(t) {
      glide(keys, t, 38);
      w.setWater(BED + 0.12, t);
      w.setChannel(0, t);
      // Line 8: floor, then walls rise; then the two pillars and the beam.
      const wl = k(t, tW0, tW1);
      B.floor.visible = wl > 0.001;
      B.walls.forEach((g, i) => {
        const u = k(t, tW0 + i * 0.12, tW1 + i * 0.12);
        g.visible = u > 0.001;
        g.scale.y = Math.max(0.001, u);
        g.position.y = TY0 * (1 - g.scale.y);
      });
      const r = k(t, tR0, tR1);
      B.roof.visible = r > 0.001;
      B.roof.position.y = (1 - r) * 1.2;
      // Line 9: the knob stone drops into the top hole; the two pillars and the beam rise round its rod.
      const kk = k(t, tK0, tK1);
      B.plug.visible = kk > 0.001;
      B.plug.position.y = TOP + (1 - kk) * 1.4;
      const pl = k(t, tP0, tP1);
      B.pillars.forEach((p) => {
        p.visible = pl > 0.001;
        p.scale.y = Math.max(0.001, pl);
      });
      const bm = k(t, tP1 - 0.1, tP1 + 0.3);
      B.beam.visible = bm > 0.001;
      B.beam.position.y = FTOP + (1 - bm) * 0.6;
      // Line 10: the tunnel, slice by slice from the box to the fields.
      w.setTunnel(12 * k(t, tT0, tT1));
      w.flow(t, 0);
      const hp = new V3(CX, TOP + 0.3, CZ);
      ui.label("box", "கல் பெட்டி", new V3(CX - 0.3, TOP, 0), win(t, at(c, 0, 0.55), c.e(0) + 0.3, 0.25, 0.2));
      ui.label("top", "மேல ஓட்டை", new V3(CX, TOP, CZ + 0.17), win(t, c.s(1) - 0.1, tK0 + 0.45, 0.2, 0.2), "cool");
      ui.label("knob", "குமிழ் கல்", hp, win(t, tK1, c.e(1) + 0.3, 0.25, 0.2), "good");
      ui.label("low", "கீழ சின்ன ஓட்டை", new V3(CX - 0.36, HOLE_Y, CZ0 + 0.1), win(t, at(c, 1, 0.66), c.e(1) + 0.3, 0.25, 0.2), "hot");
      ui.label("tun", "சுரங்கக் குழாய்", new V3(CX + 2.6, TY1, 0), win(t, at(c, 2, 0.45), c.e(2) + 0.4, 0.25, 0.2), "cool");
      ui.label("fld", "வயலுக்கு", new V3(XO + 0.9, FLD + 0.1, -0.2), win(t, at(c, 2, 0.75), c.e(2) + 0.4, 0.25, 0.2), "good");
    },
  };
}

// ───────────── 11–13. Lift + flow: the stone is lifted; water swirls in and drags the bed silt down the tunnel ─────────────
function work(c) {
  const scene = new THREE.Scene();
  const w = world(scene, { cut: true, sluice: true, target: [CX + 1.5, 0, -0.5], bx: 5 });
  const man = person("Worker_Male", { height: 0.95, colors: MAN });
  man.group.position.set(CX + 0.12, FTOP + 0.13, CZ + 0.24);
  man.group.rotation.y = Math.PI * 0.1;
  scene.add(man.group);
  const keys = [
    { t: c.s(0) - 0.4, p: [CX + 2.1, 2.4, 4.8], l: [CX + 0.1, 0.8, -0.5] },
    { t: c.e(0), p: [CX + 1.8, 2.0, 4.2], l: [CX + 0.1, 0.55, -0.5] },
    { t: at(c, 1, 0.35), p: [CX + 1.5, 0.55, 3.6], l: [CX + 0.25, -0.3, -0.5] },
    { t: c.e(1), p: [CX + 2.4, 0.5, 4.0], l: [CX + 0.9, -0.45, -0.45] },
    { t: at(c, 2, 0.55), p: [XO + 2.6, 1.0, 4.9], l: [XO + 0.4, -0.6, -0.6] },
    { t: c.e(2) + 0.4, p: [XO + 3.4, 1.5, 5.6], l: [XO + 1.3, -0.6, -0.8] },
  ];
  const tL0 = at(c, 0, 0.45), tL1 = at(c, 0, 0.85);
  const tF = at(c, 0, 0.85);
  return {
    scene,
    update(t) {
      glide(keys, t, 38);
      w.setWater(WL, t);
      const lift = k(t, tL0, tL1);
      w.setLift(lift);
      const pull = win(t, tL0 - 0.4, c.e(0) + 0.6, 0.35, 0.4);
      man.blend([["PickUp", 0.55 + 0.2 * lift, pull], ["Idle", t, 1 - pull]]);
      const fa = k(t, tF, tF + 0.6);
      w.flow(t, fa, 0.6);
      // Silt round the box is drawn away; fields get fed and grow green.
      const draw = k(t, c.s(1), c.e(2));
      w.setSilt(siltFlow(0.16, draw * 0.7));
      w.setChannel(fa, t, 0.55);
      w.setPaddy(lerp(0.45, 1, k(t, at(c, 2, 0.2), c.e(2))));
      ui.label("lift", "தூக்கு!", new V3(CX, FTOP + 0.55, CZ), win(t, at(c, 0, 0.4), c.e(0) + 0.2, 0.25, 0.2), "good");
      ui.label("sw", "சுழல்", new V3(CX - 0.45, TOP + 0.4, CZ + 0.4), win(t, at(c, 1, 0.1), at(c, 1, 0.5), 0.25, 0.2), "cool");
      ui.label("mud", "சேறு உள்ள போகுது", new V3(CX - 0.36, HOLE_Y, CZ0 + 0.1), win(t, at(c, 1, 0.45), c.e(1) + 0.3, 0.25, 0.2), "hot");
      ui.label("fert", "வண்டல் = உரம்", new V3(XO + 2.2, FLD + 0.25, -1.2), win(t, at(c, 2, 0.4), c.e(2) + 0.4, 0.25, 0.2), "good");
      ui.draw.push((X) => {
        const sa = win(t, at(c, 1, 0.55), c.e(1) + 0.3, 0.25, 0.2);
        if (sa > 0.003) {
          const p = screen(new V3(CX + 0.75, TY0 + 0.4, 0)), q = screen(new V3(CX + 2.0, TY0 + 0.4, 0));
          arrow(X, p.x, p.y, Math.atan2(q.y - p.y, q.x - p.x), Math.max(140, Math.hypot(q.x - p.x, q.y - p.y)), sa, "#ffffff", 30);
        }
        tick(X, 540, 380, 120, win(t, at(c, 2, 0.6), c.e(2) + 0.4, 0.15, 0.2));
      });
    },
  };
}

// ───────────── 14. Keeper: the village neerkatti opens the water into each plot ─────────────
function keeper(c) {
  const scene = new THREE.Scene();
  const w = world(scene, { sluice: true, target: [XO + 3, 0, 0], bx: 6 });
  w.setLift(1);
  w.setSilt(siltFlow(0.16, 0.6));
  w.setPaddy(0.85);
  const man = person("Worker_Male", { height: 0.95, colors: MAN });
  man.group.rotation.y = Math.PI / 2;
  man.group.position.set(XO + 0.3, FLD, 0.09);
  scene.add(man.group);
  const x0 = XO + 0.3, sp = 0.55;
  const mxAt = (t) => Math.min(XF1 - 0.6, x0 + Math.max(0, t - c.s(0) + 0.2) * sp);
  const ta = c.s(0) - 0.4, tb = c.e(0) + 0.4;
  const keys = [
    { t: ta, p: [mxAt(ta) - 0.5, 1.9, 4.6], l: [mxAt(ta) + 0.35, FLD + 0.35, -0.2] },
    { t: tb, p: [mxAt(tb) - 0.5, 1.9, 4.6], l: [mxAt(tb) + 0.35, FLD + 0.35, -0.2] },
  ];
  return {
    scene,
    update(t) {
      glide(keys, t, 38);
      w.setWater(WL, t);
      w.setChannel(1, t, 0.4);
      w.flow(t, 1, 0.5);
      const u = Math.max(0, t - c.s(0) + 0.2);
      const mx = Math.min(XF1 - 0.6, x0 + u * sp);
      man.group.position.x = mx;
      man.pose("Walk", u);
      w.plots.forEach((p, i) => {
        const tp = c.s(0) - 0.2 + (p.cx - x0) / sp - 0.4;
        w.setPlot(i, k(t, tp, tp + 0.9));
      });
      ui.label("nk", "நீர்க்கட்டி", new V3(mx, FLD + 1.05, 0.09), win(t, at(c, 0, 0.12), c.e(0) + 0.4, 0.25, 0.2));
      ui.draw.push((X) => tick(X, 540, 380, 120, win(t, at(c, 0, 0.7), c.e(0) + 0.4, 0.15, 0.2)));
    },
  };
}

// ───────────── 15. History: the inscribed sluice pillar; Pandya inscriptions, Chola tanks ─────────────
function history(c) {
  const scene = new THREE.Scene();
  const w = world(scene, { sluice: true, target: [CX, 0.5, 0], bx: 6 });
  w.setLift(0);
  w.setSilt(() => 0.08);
  w.setPaddy(0.9);
  const P = new V3(CX + 0.47, 1.0, CZ + 0.1);
  const keys = [
    { t: c.s(0) - 0.4, p: [CX + 1.0, 1.15, 1.35], l: [CX + 0.47, 0.98, CZ] },
    { t: at(c, 0, 0.5), p: [CX + 1.25, 1.25, 1.9], l: [CX + 0.45, 0.9, CZ] },
    { t: c.e(0) + 0.4, p: [CX + 6.5, 4.2, 8.5], l: [CX + 0.6, 0.2, -0.8] },
  ];
  return {
    scene,
    update(t) {
      glide(keys, t, 38);
      w.setWater(WL, t);
      w.setChannel(1, t, 0.3);
      w.flow(t, 0);
      ui.label("ins", "பாண்டியர் கல்வெட்டு", P, win(t, at(c, 0, 0.12), at(c, 0, 0.55), 0.25, 0.2));
      ui.label("chola", "சோழர் கால ஏரி", new V3(CX - 1.6, WL + 0.1, 1.0), win(t, at(c, 0, 0.62), c.e(0) + 0.4, 0.25, 0.2), "cool");
      ui.draw.push((X, tt) => {
        const a = win(t, at(c, 0, 0.05), c.e(0) + 0.4, 0.25, 0.2);
        bigText(X, "1,200", 540, 300, '130px "Pop"', "#ffffff", a);
        bigText(X, "வருஷம் பழசு", 540, 395, '64px "Head"', "#ffd23c", a);
      });
    },
  };
}

// ───────────── 16. Name: the cutaway, "kumizh" stone + "thoombu" pipe → குமிழித் தூம்பு ─────────────
function nameScene(c) {
  const scene = new THREE.Scene();
  const w = world(scene, { cut: true, sluice: true, target: [CX + 1.5, 0, -0.5], bx: 5 });
  w.setLift(1);
  w.setSilt(siltFlow(0.16, 0.7));
  w.setPaddy(1);
  const keys = [
    { t: c.s(0) - 0.4, p: [CX + 4.6, 1.8, 7.8], l: [CX + 1.4, 0.05, -0.5] },
    { t: c.e(0) + 0.4, p: [CX + 4.2, 1.6, 7.2], l: [CX + 1.3, 0.0, -0.5] },
  ];
  const tName = at(c, 0, 0.55);
  return {
    scene,
    update(t) {
      glide(keys, t, 38);
      w.setWater(WL, t);
      w.setChannel(1, t, 0.55);
      w.flow(t, 1, 0.6);
      ui.label("kz", "குமிழ் கல்", new V3(CX, TOP + LIFT + 0.3, CZ), win(t, at(c, 0, 0.05), c.e(0) + 0.4, 0.25, 0.2), "good");
      ui.label("tb", "தூம்பு (குழாய்)", new V3(CX + 1.8, TY1, 0), win(t, at(c, 0, 0.28), c.e(0) + 0.4, 0.25, 0.2), "cool");
      ui.draw.push((X, tt) => {
        const a = win(t, tName, c.e(0) + 0.4, 0.25, 0.2);
        nameTag(X, "குமிழித் தூம்பு!", 540, 300, a, { font: '80px "Head"' });
        sparkles(X, 540, 300, 300, a, tt, 9, 17);
      });
    },
  };
}

/** Thumbnail: the hook's cutaway (stone up, silt pulled into the box). */
export const THUMB = {
  at: 2.6,
  y: 130,
  centerY: 520,
  lines: [
    { text: "ஏரிக்கு அடியில", kind: "ink", size: 92 },
    { text: "ஏன் இந்த <em>கல் குமிழ்?</em>", kind: "banner", size: 96 },
    { text: "வாங்க <em>பாக்கலாம்</em>", kind: "banner", size: 72, y: 0, color: "#0b1d4a", stroke: "#030a1f", tilt: 0.025 },
  ],
};

export const GROUP = { lift: "work", flow: "work" };

export const SCENES = {
  hook: (c, tl) => hero(c, tl, "start"),
  outro: (c, tl) => hero(c, tl, "end"),
  build,
  cut: cutScene,
  silt: siltScene,
  fix,
  work,
  lift: work,
  flow: work,
  keeper,
  history,
  name: nameScene,
};
