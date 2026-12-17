/**
 * Ulagam Ippo 32 "Konark Sun Wheel": the Konark Sun Temple (Odisha, 13th century, King Narasimhadeva I)
 * is built as the Sun god's chariot: 24 carved stone wheels and 7 horses. The wheels are said to work as
 * sundials: the shadow of the axle pin moves over the spokes; a gap between two big spokes ≈ 3 hours.
 * Build-it story: the temple rises → make it a chariot → 24 wheels → 7 horses → one wheel up close, a man
 * for scale → 8 big + 8 thin spokes → the pin, the sun → the shadow sweeps → 3 h, 1½ h, minutes → read the
 * time → its name, UNESCO 1984 → "இதுக்குத்தான் … ஒரு குச்சி" (loop).
 *
 * Sets: a toy temple on a green lawn (instanced wheels and horses, a sun disc), and a stretch of the
 * carved plinth wall with one big wheel (D = 3 m), the man beside it. People: Quaternius CC0.
 */
import { THREE, V3, ui, camera, W, H, clamp01, ease, lerp, k, win, fract, hash, sky, lights, box, sprites, setSprite, dots, setDot, glide, tex, blotch } from "/core.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { loadPeople, person, SKIN } from "/kit/people.js";
import { cross, tick, arrow, sparkles, nameTag } from "/kit/icons.js";

export async function preload() {
  await loadPeople(["Casual_Male"]);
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
/** Big outlined 2D text. */
function bigText(X, text, x, y, size, { font = "Pop", fill = "#ffffff", stroke = "#14213d", a = 1 } = {}) {
  if (a <= 0.003) return;
  X.save();
  X.globalAlpha = Math.min(1, a * 1.4);
  X.textAlign = "center";
  X.font = `${size}px "${font}"`;
  X.lineJoin = "round";
  X.lineWidth = Math.max(8, size * 0.14);
  X.strokeStyle = stroke;
  X.strokeText(text, x, y);
  X.fillStyle = fill;
  X.fillText(text, x, y);
  X.restore();
}
/** A geometry placed by position / euler / scale, non-indexed (for merging). */
function part(g, [x, y, z] = [0, 0, 0], [rx, ry, rz] = [0, 0, 0], s = null) {
  const m = new THREE.Matrix4().compose(new V3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), s ? new V3(...s) : new V3(1, 1, 1));
  const out = (g.index ? g.toNonIndexed() : g).applyMatrix4(m);
  for (const k of Object.keys(out.attributes)) if (!["position", "normal", "uv"].includes(k)) out.deleteAttribute(k);
  return out;
}

let MAT = null;
function mats() {
  if (MAT) return MAT;
  const stoneTex = tex(256, (g, s, r) => blotch(g, s, r, "#d49a5e", [[22, s / 6, ["#c78a4f", "#e0ad72", "#bf8048"], 0.45]], [[1200, 1.4, ["#9c6a3a", "#f3cf9c"], 0.5]]), { repeat: [2, 2], seed: 4 });
  // The plinth wall: carved bands (mouldings, a frieze of little motifs).
  const wallTex = tex(512, (g, s, r) => {
    blotch(g, s, r, "#c4733f", [[24, s / 7, ["#b8683a", "#d0814c"], 0.4]], [[1600, 1.4, ["#8a4c26", "#e9a676"], 0.45]]);
    g.fillStyle = "rgba(110,55,25,.4)";
    for (const y of [40, 170, 300, 430]) g.fillRect(0, y, s, 14);
    g.strokeStyle = "rgba(120,70,30,.45)";
    g.lineWidth = 4;
    for (let x = 16; x < s; x += 64) {
      g.beginPath();
      g.arc(x + 16, 105, 22, 0, 7);
      g.stroke();
      g.beginPath();
      g.moveTo(x + 16, 210);
      g.lineTo(x + 40, 235);
      g.lineTo(x + 16, 260);
      g.lineTo(x - 8, 235);
      g.closePath();
      g.stroke();
      g.strokeRect(x, 340, 34, 70);
    }
  }, { repeat: [3, 1], seed: 6 });
  const lawnTex = tex(256, (g, s, r) => blotch(g, s, r, "#7cc46a", [[30, s / 8, ["#6fb85e", "#8fd27a", "#68ad58"], 0.45]], [[1500, 1.3, ["#4e9a45", "#a6e08f"], 0.5]]), { repeat: [40, 40], seed: 2 });
  const wheelTex = tex(256, (g, s, r) => blotch(g, s, r, "#efcb92", [[22, s / 6, ["#e6bd80", "#f7dba8", "#e0b375"], 0.45]], [[1200, 1.3, ["#b98a52", "#fff0cf"], 0.5]]), { repeat: [2, 2], seed: 8 });
  MAT = {
    wheel: std(0xffffff, { map: wheelTex, roughness: 0.75 }),
    stone: std(0xffffff, { map: stoneTex, roughness: 0.8 }),
    stoneDark: std(0xb87a44, { roughness: 0.8 }),
    carve: std(0x9c6236, { roughness: 0.8 }),
    wall: std(0xffffff, { map: wallTex, roughness: 0.85 }),
    lawn: std(0xffffff, { map: lawnTex, roughness: 0.95 }),
    court: std(0xead3a4, { roughness: 0.9 }),
    horse: std(0xdcaa72, { roughness: 0.75 }),
    tree: std(0x3fae4a, { roughness: 0.7 }),
    trunk: std(0x8a5a32, { roughness: 0.85 }),
    gold: std(0xffc21a, { roughness: 0.35, metalness: 0.2 }),
    sun: new THREE.MeshBasicMaterial({ color: 0xffd23c, fog: false }),
    sunRing: new THREE.MeshBasicMaterial({ color: 0xffe98a, fog: false, transparent: true, opacity: 0.55 }),
    bead: std(0xe3b07a, { roughness: 0.6 }),
    beadOn: std(0xffd23c, { roughness: 0.4, emissive: 0xffa000, emissiveIntensity: 0.5 }),
    shade: new THREE.MeshBasicMaterial({ color: 0x1b1008, transparent: true, opacity: 0.55, depthWrite: false }),
  };
  return MAT;
}

// ───────────── the wheel (D = 3, axis +z): rim, hub, 8 big spokes with medallions, 8 thin spokes ─────────────
const R_OUT = 1.5, R_IN = 1.26, HUB = 0.3;
function ringGeo(r0, r1, d, seg = 72) {
  const s = new THREE.Shape();
  s.absarc(0, 0, r1, 0, Math.PI * 2, false);
  const h = new THREE.Path();
  h.absarc(0, 0, r0, 0, Math.PI * 2, true);
  s.holes.push(h);
  const g = new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false, curveSegments: seg });
  g.translate(0, 0, -d / 2);
  return g;
}
const spokeAng = (i) => (i * Math.PI) / 4; // big spoke i (0 = right, counter-clockwise)
function bigSpokeGeos() {
  const L = R_IN - HUB + 0.04;
  const list = [];
  for (let i = 0; i < 8; i++) {
    const a = spokeAng(i), mid = HUB + L / 2 - 0.02;
    list.push(part(new THREE.BoxGeometry(L, 0.2, 0.2), [Math.cos(a) * mid, Math.sin(a) * mid, 0], [0, 0, a]));
    // a round medallion half way out
    list.push(part(new THREE.CylinderGeometry(0.17, 0.17, 0.24, 24), [Math.cos(a) * 0.8, Math.sin(a) * 0.8, 0], [Math.PI / 2, 0, 0]));
  }
  return mergeGeometries(list);
}
function thinSpokeGeos() {
  const L = R_IN - HUB + 0.04;
  const list = [];
  for (let i = 0; i < 8; i++) {
    const a = spokeAng(i) + Math.PI / 8, mid = HUB + L / 2 - 0.02;
    list.push(part(new THREE.BoxGeometry(L, 0.07, 0.13), [Math.cos(a) * mid, Math.sin(a) * mid, -0.02], [0, 0, a]));
  }
  return mergeGeometries(list);
}
function rimGeo() {
  return mergeGeometries([
    part(ringGeo(R_IN, R_OUT, 0.26)),
    part(new THREE.TorusGeometry(R_OUT - 0.02, 0.05, 10, 96), [0, 0, 0.13]),
    part(new THREE.TorusGeometry(R_IN + 0.03, 0.035, 8, 96), [0, 0, 0.13]),
  ]);
}
function hubGeo() {
  return mergeGeometries([
    part(new THREE.CylinderGeometry(HUB, HUB, 0.34, 40), [0, 0, 0.02], [Math.PI / 2, 0, 0]),
    part(new THREE.TorusGeometry(HUB, 0.04, 8, 40), [0, 0, 0.19]),
    part(new THREE.CylinderGeometry(HUB * 0.62, HUB * 0.7, 0.1, 32), [0, 0, 0.22], [Math.PI / 2, 0, 0]),
  ]);
}
/** The whole wheel merged into one geometry (for the 24 instanced wheels on the temple). */
function wheelGeo() {
  return mergeGeometries([rimGeo(), hubGeo(), bigSpokeGeos(), thinSpokeGeos(), part(new THREE.CylinderGeometry(0.06, 0.06, 0.42, 16), [0, 0, 0.36], [Math.PI / 2, 0, 0])]);
}
/** The close-up wheel: separate parts (spokes appear, the pin pops out), beads on the rim, shadow, wedges. */
function bigWheel(scene, at3) {
  const M = mats();
  const g = new THREE.Group();
  g.position.copy(at3);
  scene.add(g);
  const rim = mesh(rimGeo(), M.wheel);
  const hub = mesh(hubGeo(), M.wheel);
  const big = mesh(bigSpokeGeos(), M.wheel);
  const thin = mesh(thinSpokeGeos(), M.stoneDark);
  const pin = new THREE.Group();
  pin.add(mesh(new THREE.CylinderGeometry(0.065, 0.065, 0.5, 18), M.stoneDark));
  pin.children[0].rotation.x = Math.PI / 2;
  pin.children[0].position.z = 0.25;
  const knob = mesh(new THREE.SphereGeometry(0.1, 18, 12), M.stoneDark);
  knob.position.z = 0.5;
  pin.add(knob);
  pin.position.z = 0.24;
  g.add(rim, hub, big, thin, pin);
  // Beads round the inside of the rim: 15 per gap between big spokes.
  const NB = 120;
  const beads = dots(scene, NB, M.bead, 1, 10);
  const beadsOn = dots(scene, NB, M.beadOn, 1, 10);
  beads.castShadow = beadsOn.castShadow = false;
  const beadPos = (i) => {
    const a = ((i + 0.5) / NB) * Math.PI * 2;
    return new V3(at3.x + Math.cos(a) * (R_IN - 0.05), at3.y + Math.sin(a) * (R_IN - 0.05), at3.z + 0.12);
  };
  // The pin's shadow (a dark tapered bar on the wheel face) and highlight wedges.
  const sh = new THREE.Shape();
  sh.moveTo(0, -0.07);
  sh.lineTo(1.2, -0.025);
  sh.lineTo(1.2, 0.025);
  sh.lineTo(0, 0.07);
  sh.closePath();
  const shadow = mesh(new THREE.ShapeGeometry(sh), M.shade, false);
  shadow.position.z = 0.145;
  shadow.renderOrder = 3;
  g.add(shadow);
  const wedgeM = [0, 1, 2].map((i) => new THREE.MeshBasicMaterial({ color: i === 2 ? 0x22b04b : 0xffd23c, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide }));
  // [0]: a whole gap between two big spokes (45°), [1] + [2]: its two halves.
  const wedges = [
    mesh(new THREE.RingGeometry(HUB + 0.04, R_IN - 0.02, 32, 1, 0, Math.PI / 4), wedgeM[0], false),
    mesh(new THREE.RingGeometry(HUB + 0.04, R_IN - 0.02, 16, 1, 0, Math.PI / 8), wedgeM[1], false),
    mesh(new THREE.RingGeometry(HUB + 0.04, R_IN - 0.02, 16, 1, Math.PI / 8, Math.PI / 8), wedgeM[2], false),
  ];
  wedges.forEach((w) => {
    w.position.z = 0.14;
    w.renderOrder = 2;
    g.add(w);
  });
  return {
    group: g, rim, hub, big, thin, pin, shadow, wedges, wedgeM,
    /** Beads: all plain, or lit from i0 to i1 (fraction lit for the count-up). */
    beads(a = 1, lit = null) {
      for (let i = 0; i < NB; i++) {
        const p = beadPos(i);
        const on = lit && lit(i);
        setDot(beads, i, p.x, p.y, on ? -99 : p.z, a > 0.01 && !on ? 0.045 : 0.0001);
        setDot(beadsOn, i, p.x, p.y, on ? p.z + 0.01 : -99, on ? 0.06 : 0.0001);
      }
      beads.instanceMatrix.needsUpdate = true;
      beadsOn.instanceMatrix.needsUpdate = true;
    },
    /** Shadow angle (radians, 0 = right) and opacity. */
    shade(angle, a) {
      shadow.visible = a > 0.01;
      shadow.rotation.z = angle;
      M.shade.opacity = 0.55 * a;
      const L = 1;
      shadow.scale.set(L, 1, 1);
    },
  };
}

// ───────────── the temple (chariot): plinth, 24 wheels, hall, tower, steps, 7 horses, sun disc ─────────────
const WX = (i) => -8.25 + i * 1.5; // wheel x along each side
const PL = { x0: -9.3, x1: 9.3, z: 3.6, h: 1.9 };
function horseGeo() {
  return mergeGeometries([
    part(new THREE.CapsuleGeometry(0.22, 0.62, 6, 14), [0, 0.78, 0], [0, 0, Math.PI / 2]),
    part(new THREE.CylinderGeometry(0.1, 0.15, 0.5, 12), [0.42, 1.05, 0], [0, 0, -0.65]),
    part(new THREE.BoxGeometry(0.34, 0.15, 0.15), [0.66, 1.22, 0], [0, 0, -0.55]),
    part(new THREE.BoxGeometry(0.06, 0.12, 0.04), [0.56, 1.36, 0.05], [0, 0, 0.3]),
    part(new THREE.BoxGeometry(0.06, 0.12, 0.04), [0.56, 1.36, -0.05], [0, 0, 0.3]),
    part(new THREE.CylinderGeometry(0.05, 0.04, 0.6, 8), [0.36, 0.48, 0.1], [0, 0, 0.55]),
    part(new THREE.CylinderGeometry(0.05, 0.04, 0.6, 8), [0.3, 0.42, -0.1], [0, 0, 0.25]),
    part(new THREE.CylinderGeometry(0.05, 0.04, 0.6, 8), [-0.3, 0.32, 0.1], [0, 0, -0.1]),
    part(new THREE.CylinderGeometry(0.05, 0.04, 0.6, 8), [-0.34, 0.32, -0.1], [0, 0, 0.12]),
    part(new THREE.ConeGeometry(0.07, 0.45, 8), [-0.48, 0.66, 0], [0, 0, 2.4]),
    part(new THREE.BoxGeometry(0.42, 0.06, 0.05), [0.34, 1.12, 0], [0, 0, -0.65]),
  ]);
}
function tree(scene, x, z, s = 1) {
  const M = mats();
  const tr = mesh(new THREE.CylinderGeometry(0.15 * s, 0.22 * s, 1.6 * s, 10), M.trunk);
  tr.position.set(x, 0.8 * s, z);
  scene.add(tr);
  const cr = mesh(new THREE.SphereGeometry(1.2 * s, 20, 14), M.tree);
  cr.position.set(x, 2.3 * s, z);
  cr.scale.y = 0.9;
  scene.add(cr);
}
function temple(scene) {
  const M = mats();
  scene.background = sky("#3b95f0", "#d6efff");
  scene.fog = new THREE.Fog(0xd6efff, 110, 198);
  const L = lights(scene, { sun: [12, 22, 16], target: [0, 4, 0], color: 0xfff1da, power: 3.0, hemi: [0xe8f4ff, 0x6a8a55, 0.95], box: 16, env: 0.7 });
  const lawn = mesh(new THREE.PlaneGeometry(400, 400), M.lawn, false);
  lawn.receiveShadow = true;
  lawn.rotation.x = -Math.PI / 2;
  scene.add(lawn);
  const court = mesh(new THREE.BoxGeometry(34, 0.06, 18), M.court, false);
  court.receiveShadow = true;
  court.position.set(2, 0.03, 0);
  scene.add(court);
  for (const [x, z, s] of [[-16, -10, 1.3], [-19, 6, 1.1], [22, -16, 1.2], [-6, -14, 1.0], [10, -15, 1.1], [-14, 14, 1.2]]) tree(scene, x, z, s);
  // Everything that rises out of the ground in line 2 sits in `T` (moved up from below).
  const T = new THREE.Group();
  scene.add(T);
  const plinth = new THREE.Group();
  plinth.add(box(PL.x1 - PL.x0, PL.h, PL.z * 2, M.wall, 0, PL.h / 2, 0));
  plinth.add(box(PL.x1 - PL.x0 + 0.3, 0.22, PL.z * 2 + 0.3, M.stoneDark, 0, PL.h, 0));
  plinth.add(box(PL.x1 - PL.x0 + 0.3, 0.2, PL.z * 2 + 0.3, M.stoneDark, 0, 0.1, 0));
  T.add(plinth);
  // The hall (front, +x) with a stepped pyramid roof.
  const hall = new THREE.Group();
  hall.add(box(6.2, 3.0, 6.2, M.stone, 0, 1.5, 0));
  hall.add(box(6.6, 0.3, 6.6, M.stoneDark, 0, 3.05, 0));
  let y = 3.2;
  const tiers = [[6.8, 6.0, 5.2], [4.6, 3.9, 3.2], [2.7, 2.1]];
  tiers.forEach((tier, ti) => {
    tier.forEach((w) => {
      hall.add(box(w, 0.36, w, ti % 2 ? M.stoneDark : M.stone, 0, y + 0.18, 0));
      y += 0.5;
    });
    hall.add(box(tier[tier.length - 1] - 0.6, 0.5, tier[tier.length - 1] - 0.6, M.carve, 0, y + 0.25, 0));
    y += 0.5;
  });
  const am = mesh(new THREE.CylinderGeometry(1.0, 1.0, 0.45, 24), M.stoneDark);
  am.position.y = y + 0.22;
  hall.add(am);
  const kal = mesh(new THREE.SphereGeometry(0.4, 18, 12), M.gold);
  kal.position.y = y + 0.75;
  hall.add(kal);
  hall.position.set(4.2, PL.h, 0);
  T.add(hall);
  // The main tower (back, -x): a 4-sided curved spire.
  const tower = new THREE.Group();
  tower.add(box(6.4, 3.6, 6.4, M.stone, 0, 1.8, 0));
  const prof = [[4.5, 0], [4.5, 0.6], [4.25, 3], [3.6, 5.6], [2.6, 7.4], [1.5, 8.4], [0.01, 8.6]].map(([r, yy]) => new THREE.Vector2(r, yy));
  const spire = mesh(new THREE.LatheGeometry(prof, 4), std(0xffffff, { map: M.stone.map, roughness: 0.8, flatShading: true }));
  spire.rotation.y = Math.PI / 4;
  spire.position.y = 3.6;
  tower.add(spire);
  for (let i = 0; i < 6; i++) {
    const r = mesh(new THREE.BoxGeometry(6.3 - i * 0.62, 0.18, 6.3 - i * 0.62), M.stoneDark);
    r.position.y = 3.9 + i * 1.15;
    tower.add(r);
  }
  const am2 = mesh(new THREE.CylinderGeometry(1.2, 1.2, 0.5, 24), M.stoneDark);
  am2.position.y = 3.6 + 8.5;
  tower.add(am2);
  const kal2 = mesh(new THREE.SphereGeometry(0.45, 18, 12), M.gold);
  kal2.position.y = 3.6 + 9.05;
  tower.add(kal2);
  tower.position.set(-4.6, PL.h, 0);
  T.add(tower);
  // Steps at the front.
  for (let i = 0; i < 5; i++) T.add(box(0.5, PL.h * (1 - i / 5), 2.6, M.stoneDark, PL.x1 + 0.25 + i * 0.5, (PL.h * (1 - i / 5)) / 2, 0));
  // 24 wheels (12 a side) and 7 horses, instanced (they pop in one by one).
  const wheels = new THREE.InstancedMesh(wheelGeo(), M.wheel, 24);
  wheels.castShadow = wheels.receiveShadow = true;
  wheels.frustumCulled = false;
  scene.add(wheels);
  const horses = new THREE.InstancedMesh(horseGeo(), M.horse, 7);
  horses.castShadow = horses.receiveShadow = true;
  horses.frustumCulled = false;
  scene.add(horses);
  // Shafts from the plinth to the horses.
  const shafts = new THREE.Group();
  for (const z of [-1.6, 1.6]) shafts.add(box(5.2, 0.14, 0.14, M.stoneDark, PL.x1 + 2.6, 0.9, z));
  scene.add(shafts);
  const sun = new THREE.Group();
  sun.add(mesh(new THREE.CircleGeometry(7, 48), M.sun, false));
  const halo = mesh(new THREE.RingGeometry(8, 9.5, 48), M.sunRing, false);
  sun.add(halo);
  scene.add(sun);
  const d = new THREE.Object3D();
  return {
    T, plinth, hall, tower, wheels, horses, shafts, sun, light: L,
    /** rise 0-1 (line 2), wheels shown 0-24 (fractional = popping), horses 0-7, shaftA, sun position. */
    set(t, { rise = 1, nWheels = 24, nHorses = 7, shaft = 1, sunP = null } = {}) {
      T.position.y = -(1 - ease(rise)) * 16;
      T.visible = rise > 0.001;
      for (let i = 0; i < 24; i++) {
        const side = i % 2, j = (i / 2) | 0;
        const f = clamp01((nWheels - i) * 1.0);
        const s = f > 0.001 ? f * (1 + 0.2 * Math.sin(f * Math.PI)) : 0.0001;
        d.position.set(WX(side ? 11 - j : j), 0.8, side ? -PL.z - 0.02 : PL.z + 0.02);
        d.rotation.set(0, side ? Math.PI : 0, 0);
        d.scale.setScalar(s * 0.5);
        d.updateMatrix();
        wheels.setMatrixAt(i, d.matrix);
      }
      wheels.instanceMatrix.needsUpdate = true;
      for (let i = 0; i < 7; i++) {
        const f = clamp01((nHorses - i) * 1.0);
        const s = f > 0.001 ? f * (1 + 0.2 * Math.sin(f * Math.PI)) : 0.0001;
        const bob = Math.sin(t * 3 + i) * 0.04;
        d.position.set(PL.x1 + 4.8 + (i % 2) * 0.6, bob, (i - 3) * 1.05);
        d.rotation.set(0, 0, 0.04 * Math.sin(t * 3 + i));
        d.scale.setScalar(s * 2.0);
        d.updateMatrix();
        horses.setMatrixAt(i, d.matrix);
      }
      horses.instanceMatrix.needsUpdate = true;
      shafts.visible = shaft > 0.01;
      shafts.scale.set(Math.max(0.001, shaft), 1, 1);
      if (sunP) {
        sun.visible = true;
        sun.position.set(...sunP);
        sun.lookAt(camera.position);
      } else sun.visible = false;
    },
  };
}

// ───────────── 2-5. The temple rises, becomes a chariot, 24 wheels, 7 horses ─────────────
function build(c) {
  const scene = new THREE.Scene();
  const TP = temple(scene);
  const tRise0 = c.s(0) - 0.2, tRise1 = at(c, 0, 0.6);
  const tSun0 = at(c, 1, 0.1), tSun1 = at(c, 1, 0.6), tShaft = at(c, 1, 0.8);
  const tW0 = at(c, 2, 0.2), tW1 = at(c, 2, 0.8);
  const tH0 = at(c, 3, 0.1), tH1 = at(c, 3, 0.55), tOk = at(c, 3, 0.8);
  const keys = [
    { t: c.s(0) - 0.4, p: [40, 8, 36], l: [0, 5.5, 0] },
    { t: c.e(0), p: [34, 11, 34], l: [0, 6.5, 0] },
    { t: at(c, 1, 0.6), p: [26, 13, 40], l: [-2, 7.5, 0] },
    { t: at(c, 2, 0.3), p: [14, 6, 34], l: [-1, 2.5, 0] },
    { t: c.e(2), p: [4, 5.5, 33], l: [0, 2.0, 0] },
    { t: c.e(3) + 0.5, p: [36, 6.5, 12], l: [8, 3.6, 0] },
  ];
  return {
    scene,
    update(t) {
      glide(keys, t, 42);
      const rise = k(t, tRise0, tRise1);
      const sunUp = k(t, tSun0, tSun1);
      const nW = clamp01((t - tW0) / (tW1 - tW0)) * 24;
      const nH = clamp01((t - tH0) / (tH1 - tH0)) * 7;
      TP.set(t, { rise, nWheels: nW, nHorses: nH, shaft: k(t, tShaft - 0.3, tShaft), sunP: sunUp > 0.001 ? [-40, -8 + sunUp * 36, -70] : null });
      // Labels and counters.
      ui.label("od", "ஒடிசா · சுமார் 1250", new V3(0, PL.h + 0.2, PL.z), win(t, at(c, 0, 0.3), c.e(0) + 0.3, 0.25, 0.2));
      ui.label("king", "ராஜா முதலாம் நரசிம்மதேவன்", new V3(-4.6, 14.5, 0), win(t, at(c, 0, 0.55), c.e(0) + 0.3, 0.25, 0.2), "cool");
      ui.label("ratha", "சூரிய பகவானின் தேர்", new V3(0, 9, 0), win(t, tSun1 - 0.3, c.e(1) + 0.3, 0.25, 0.2), "hot");
      const ca = win(t, tW0 - 0.1, c.e(2) + 0.4, 0.2, 0.2);
      const ha = win(t, tH0 - 0.1, c.e(3) + 0.5, 0.2, 0.2);
      ui.draw.push((X, tt) => {
        bigText(X, String(Math.min(24, Math.round(nW))), 540, 360, 150, { a: ca });
        bigText(X, "சக்கரம்", 540, 450, 66, { font: "Head", fill: "#ffd23c", a: ca });
        bigText(X, String(Math.min(7, Math.round(nH))), 540, 360, 150, { a: ha });
        bigText(X, "குதிரை", 540, 450, 66, { font: "Head", fill: "#ffd23c", a: ha });
        tick(X, 760, 330, 110, win(t, tOk, c.e(3) + 0.5, 0.15, 0.2));
        sparkles(X, 540, 380, 200, win(t, tW1 - 0.1, tW1 + 0.9, 0.1, 0.4), tt, 8, 3);
      });
    },
  };
}

// ───────────── the wall set (close-ups): a stretch of the plinth, the big wheel, its neighbours ─────────────
const WC = new V3(0, 1.62, 0.16); // the big wheel's centre
function wallSet(scene, { man = false } = {}) {
  const M = mats();
  scene.background = sky("#3b95f0", "#d6efff");
  scene.fog = new THREE.Fog(0xd6efff, 30, 120);
  const L = lights(scene, { sun: [4, 7, 8], target: [0, 1.6, 0], color: 0xfff1da, power: 2.6, hemi: [0xe8f4ff, 0x8a7a60, 0.9], box: 5, env: 0.6 });
  const lawn = mesh(new THREE.PlaneGeometry(300, 300), M.lawn, false);
  lawn.receiveShadow = true;
  lawn.rotation.x = -Math.PI / 2;
  scene.add(lawn);
  const court = mesh(new THREE.BoxGeometry(40, 0.06, 12), M.court, false);
  court.receiveShadow = true;
  court.position.set(0, 0.03, 4);
  scene.add(court);
  box(40, 3.8, 2.4, M.wall, 0, 1.9, -1.2, scene);
  box(40.3, 0.3, 2.7, M.stoneDark, 0, 3.8, -1.2, scene);
  box(40.3, 0.22, 2.7, M.stoneDark, 0, 0.11, -1.2, scene);
  // Trees behind, for depth (the sky shows above the wall).
  for (const [x, z, s] of [[-12, -8, 1.8], [12, -9, 2.0], [-20, -14, 2.2]]) tree(scene, x, z, s);
  const neigh = new THREE.InstancedMesh(wheelGeo(), M.wheel, 4);
  neigh.castShadow = neigh.receiveShadow = true;
  const d = new THREE.Object3D();
  [-6.6, -3.3, 3.3, 6.6].forEach((x, i) => {
    d.position.set(x, WC.y, WC.z);
    d.updateMatrix();
    neigh.setMatrixAt(i, d.matrix);
  });
  scene.add(neigh);
  const wheel = bigWheel(scene, WC);
  let guy = null;
  if (man) {
    guy = person("Casual_Male", { height: 1.7, colors: { Skin: SKIN.wheat, Shirt: 0x2f6fdb, Pants: 0x24324f, Hair: 0x15100c } });
    guy.group.position.set(1.75, 0, 1.0);
    guy.group.rotation.y = -0.35;
    scene.add(guy.group);
  }
  return { wheel, light: L, guy };
}

// ───────────── 1 + 16. Hook / outro: the wheel, the pin's shadow on the spokes, a red ring on the pin ─────────────
function hero(c, tl, mode) {
  const scene = new THREE.Scene();
  const S = wallSet(scene);
  const b = c.s(0);
  const keys = [
    { t: b - 0.15, p: [2.6, 2.4, 10.6], l: [0.1, 1.95, 0] },
    { t: c.e(0) + 0.4, p: [0.9, 2.0, 7.0], l: [0.0, 1.75, 0] },
  ];
  const pinTip = WC.clone().add(new V3(0, 0, 0.75));
  return {
    scene,
    update(t) {
      glide(keys, t, 36);
      const u = t - b;
      const ang = -Math.PI / 4 - 0.05 * u; // about 9 o'clock in the morning, creeping on
      S.wheel.shade(ang, 1);
      S.wheel.beads(1);
      const sa = Math.PI + ang;
      S.light.sun.position.set(WC.x + Math.cos(sa) * 6, WC.y + Math.sin(sa) * 6, 7);
      const a = win(t, at(c, 0, 0.45), c.e(0) + 0.8, 0.2, 0.3);
      if (a < 0.003) return;
      ui.draw.push((X, tt) => {
        const p = screen(pinTip);
        X.save();
        X.globalAlpha = Math.min(1, a * 1.4);
        X.lineWidth = 14;
        X.strokeStyle = "#ff2d20";
        X.shadowColor = "rgba(0,0,0,.35)";
        X.shadowBlur = 12;
        X.beginPath();
        X.arc(p.x, p.y, 105 * (0.7 + 0.3 * ease(a)) * (1 + 0.05 * Math.sin(tt * 7)), 0, Math.PI * 2);
        X.stroke();
        X.restore();
        arrow(X, p.x + 260, p.y - 260, Math.atan2(1, -1), 170, a, "#ff2d20", 30);
        sparkles(X, p.x, p.y, 150, a, tt, 6, 21);
      });
    },
  };
}

// ───────────── 6-7. One wheel up close, a man for scale; 8 big + 8 thin spokes ─────────────
function wheelScene(c) {
  const scene = new THREE.Scene();
  const S = wallSet(scene, { man: true });
  const w = S.wheel;
  const tBig = at(c, 1, 0.2), tThin = at(c, 1, 0.62);
  const keys = [
    { t: c.s(0) - 0.4, p: [11, 4.0, 17], l: [0.5, 2.0, 0] },
    { t: c.e(0), p: [4.4, 2.4, 11.5], l: [0.8, 1.7, 0] },
    { t: at(c, 1, 0.5), p: [1.4, 2.3, 10.2], l: [0.1, 1.9, 0] },
    { t: c.e(1) + 0.5, p: [-0.8, 2.3, 10.0], l: [0, 1.9, 0] },
  ];
  return {
    scene,
    update(t) {
      glide(keys, t, 36);
      S.guy.pose("Idle", t);
      const fb = k(t, tBig - 0.25, tBig + 0.15), ft = k(t, tThin - 0.25, tThin + 0.15);
      w.big.visible = fb > 0.01;
      w.big.scale.setScalar(Math.max(0.001, fb * (1 + 0.12 * Math.sin(fb * Math.PI))));
      w.thin.visible = ft > 0.01;
      w.thin.scale.setScalar(Math.max(0.001, ft * (1 + 0.12 * Math.sin(ft * Math.PI))));
      w.pin.visible = false;
      w.shade(0, 0);
      w.beads(1);
      ui.label("big", "நம்மள விட பெருசு!", new V3(0, WC.y + R_OUT + 0.05, WC.z), win(t, at(c, 0, 0.45), c.e(0) + 0.3, 0.25, 0.2), "hot");
      ui.label("bs", "8 பெரிய ஆரம்", new V3(Math.cos(spokeAng(1)) * 0.8, WC.y + Math.sin(spokeAng(1)) * 0.8, 0.3), win(t, tBig + 0.1, c.e(1) + 0.4, 0.25, 0.2), "");
      ui.label("ts", "8 மெல்லிய ஆரம்", new V3(Math.cos(spokeAng(3) + Math.PI / 8) * 0.95, WC.y + Math.sin(spokeAng(3) + Math.PI / 8) * 0.95 - 0.55, 0.3), win(t, tThin + 0.1, c.e(1) + 0.4, 0.25, 0.2), "cool");
      ui.draw.push((X, tt) => {
        const p = screen(WC);
        sparkles(X, p.x, p.y, 320, win(t, tBig, tBig + 0.9, 0.1, 0.4), tt, 9, 4);
        sparkles(X, p.x, p.y, 320, win(t, tThin, tThin + 0.9, 0.1, 0.4), tt, 9, 7);
      });
    },
  };
}

// ───────────── 8-13. The sundial: the pin, the sun moves, the shadow sweeps, 3 h, 1½ h, minutes, the time ─────────────
/** Shadow angle for an hour of the day (6 = right, 12 = straight down, 18 = left). */
const shadowAt = (h) => -((h - 6) / 12) * Math.PI;
function dial(c) {
  const scene = new THREE.Scene();
  const S = wallSet(scene);
  const w = S.wheel;
  const tPin = at(c, 0, 0.15), tSun = at(c, 0, 0.55);
  const tSw0 = c.s(1), tSw1 = c.e(1);
  const tGap = at(c, 2, 0.4), tHalf = at(c, 3, 0.4), tBead = at(c, 4, 0.3);
  const tRead = at(c, 5, 0.45);
  // The hour as a function of t: dawn → sweeps to 16:00 (line 9) → back to the 9-12 gap (10, 11, 12) → 9:00 (line 13).
  const hourAt = (t) => {
    if (t < tSw0) return 6.6;
    if (t < tSw1 + 0.2) return lerp(6.6, 16.5, ease((t - tSw0) / (tSw1 + 0.2 - tSw0)));
    if (t < c.s(2) + 0.6) return lerp(16.5, 10.5, ease((t - tSw1 - 0.2) / (c.s(2) + 0.4 - tSw1)));
    if (t < c.s(5)) return 10.5;
    return lerp(10.5, 9.0, k(t, c.s(5), tRead));
  };
  const keys = [
    { t: c.s(0) - 0.4, p: [1.8, 2.4, 10.6], l: [0.1, 2.0, 0] },
    { t: c.e(0), p: [0.7, 2.2, 10.0], l: [0, 1.95, 0] },
    { t: c.e(1), p: [-0.5, 2.2, 10.0], l: [0, 1.95, 0] },
    { t: at(c, 2, 0.5), p: [0.4, 1.8, 7.4], l: [0.3, 1.3, 0] },
    { t: c.e(3), p: [0.6, 1.7, 6.8], l: [0.35, 1.25, 0] },
    { t: at(c, 4, 0.6), p: [0.7, 1.5, 6.2], l: [0.4, 1.15, 0] },
    { t: c.e(5) + 0.5, p: [0.1, 2.3, 10.2], l: [0, 1.95, 0] },
  ];
  return {
    scene,
    update(t) {
      glide(keys, t, 36);
      // The pin pops out of the hub.
      const fp = k(t, tPin - 0.2, tPin + 0.2);
      w.pin.visible = fp > 0.01;
      w.pin.scale.set(1, 1, Math.max(0.001, fp * (1 + 0.25 * Math.sin(fp * Math.PI))));
      const h = hourAt(t);
      const ang = shadowAt(h);
      const sunA = k(t, tSun - 0.3, tSun + 0.3);
      w.shade(ang, sunA);
      const sa = Math.PI + ang;
      S.light.sun.position.set(WC.x + Math.cos(sa) * 6, WC.y + Math.sin(sa) * 6 + 1, 7);
      // Gap (line 10): the 9-12 gap = shadow angles -45°..-90°; halves (line 11); beads (line 12).
      const gA = win(t, tGap - 0.2, c.e(4) + 0.3, 0.3, 0.3);
      const hA = win(t, tHalf - 0.2, c.e(3) + 0.4, 0.3, 0.3);
      w.wedges.forEach((m) => (m.rotation.z = -Math.PI / 2));
      w.wedgeM[0].opacity = 0.45 * gA * (1 - hA);
      w.wedgeM[1].opacity = 0.5 * hA;
      w.wedgeM[2].opacity = 0.5 * hA;
      // Beads in that gap light up one by one (line 12): bead i sits at angle (i + 0.5) / 120 * 360°.
      const bN = k(t, tBead - 0.2, at(c, 4, 0.9)) * 15;
      w.beads(1, (i) => i >= 90 && i < 105 && 104 - i < bN && t < c.e(4) + 0.4);
      // 2D: the sun on its arc, hour badges.
      const sunPos = (hh) => {
        const a = Math.PI - ((hh - 6) / 12) * Math.PI;
        return { x: 540 + Math.cos(a) * 340, y: 560 - Math.sin(a) * 300 };
      };
      ui.draw.push((X, tt) => {
        if (sunA > 0.003) {
          const p = sunPos(h);
          X.save();
          X.globalAlpha = Math.min(1, sunA * 1.4);
          X.strokeStyle = "rgba(255,255,255,.6)";
          X.setLineDash([14, 16]);
          X.lineWidth = 5;
          X.beginPath();
          X.ellipse(540, 560, 340, 300, 0, Math.PI, 0);
          X.stroke();
          X.setLineDash([]);
          X.translate(p.x, p.y);
          X.rotate(tt * 0.6);
          X.fillStyle = "#ffb020";
          for (let i = 0; i < 10; i++) {
            X.rotate(Math.PI / 5);
            X.beginPath();
            X.moveTo(-12, -62);
            X.lineTo(12, -62);
            X.lineTo(0, -92);
            X.fill();
          }
          X.fillStyle = "#ffd23c";
          X.strokeStyle = "#ffffff";
          X.lineWidth = 8;
          X.beginPath();
          X.arc(0, 0, 54, 0, 7);
          X.fill();
          X.stroke();
          X.restore();
        }
        // Line 9: the shadow's sweep arrow.
        const sw = win(t, tSw0 + 0.2, tSw1 + 0.2, 0.2, 0.2);
        if (sw > 0.003) {
          const c0 = screen(WC);
          const tipA = ang - 0.35;
          const tp = screen(WC.clone().add(new V3(Math.cos(tipA) * 1.45, Math.sin(tipA) * 1.45, 0.2)));
          arrow(X, tp.x, tp.y, Math.atan2(tp.y - c0.y, tp.x - c0.x) + Math.PI / 2, 110, sw, "#ffffff", 22);
        }
        // Line 13: a clock badge reading the shadow.
        const ra = win(t, tRead, c.e(5) + 0.5, 0.2, 0.3);
        if (ra > 0.003) clockBadge(X, 540, 300, 96, h, ra);
        tick(X, 820, 300, 100, win(t, tRead + 0.2, c.e(5) + 0.5, 0.15, 0.2));
      });
      const gp = (f, r = 0.78) => {
        const a = -Math.PI / 4 - (Math.PI / 4) * f;
        return WC.clone().add(new V3(Math.cos(a) * r, Math.sin(a) * r, 0.2));
      };
      ui.label("gap", "3 மணி நேரம்", gp(0.5), gA * (1 - hA), "hot");
      ui.label("h1", "1½ மணி", gp(0.2, 1.1), hA, "good");
      ui.label("h2", "1½ மணி", gp(0.8, 0.5), hA * k(t, tHalf + 0.3, tHalf + 0.6), "");
      ui.label("bd", "நிமிஷம்", gp(0.5, 1.2), win(t, tBead + 0.2, c.e(4) + 0.3, 0.25, 0.2), "cool");
      ui.label("pin", "குச்சி", WC.clone().add(new V3(0, 0.1, 0.75)), win(t, tPin + 0.15, at(c, 0, 0.9), 0.2, 0.2), "");
    },
  };
}
/** A round clock badge showing hour h (2D). */
function clockBadge(X, x, y, r, h, a) {
  X.save();
  X.globalAlpha = Math.min(1, a * 1.5);
  X.translate(x, y);
  const s = a < 0.6 ? 0.7 + a * 0.5 : 1;
  X.scale(s, s);
  X.shadowColor = "rgba(0,0,0,.3)";
  X.shadowBlur = 16;
  X.fillStyle = "#ffffff";
  X.beginPath();
  X.arc(0, 0, r, 0, 7);
  X.fill();
  X.shadowColor = "transparent";
  X.lineWidth = 9;
  X.strokeStyle = "#ff9f1c";
  X.stroke();
  X.fillStyle = "#14213d";
  for (let i = 0; i < 12; i++) {
    const q = (i / 12) * Math.PI * 2;
    X.beginPath();
    X.arc(Math.sin(q) * r * 0.8, -Math.cos(q) * r * 0.8, i % 3 ? 4 : 8, 0, 7);
    X.fill();
  }
  const hq = ((h % 12) / 12) * Math.PI * 2, mq = (h % 1) * Math.PI * 2;
  X.lineCap = "round";
  X.strokeStyle = "#14213d";
  X.lineWidth = 11;
  X.beginPath();
  X.moveTo(0, 0);
  X.lineTo(Math.sin(hq) * r * 0.48, -Math.cos(hq) * r * 0.48);
  X.stroke();
  X.lineWidth = 7;
  X.beginPath();
  X.moveTo(0, 0);
  X.lineTo(Math.sin(mq) * r * 0.7, -Math.cos(mq) * r * 0.7);
  X.stroke();
  X.restore();
}

// ───────────── 14-15. Pull back: the whole temple, its name; UNESCO 1984 ─────────────
function nameScene(c) {
  const scene = new THREE.Scene();
  const TP = temple(scene);
  const tName = at(c, 0, 0.55), tUn = at(c, 1, 0.45);
  const keys = [
    { t: c.s(0) - 0.4, p: [26, 4, 22], l: [6, 3.0, 0] },
    { t: c.e(0), p: [40, 8, 30], l: [2, 3.6, 0] },
    { t: c.e(1) + 0.5, p: [46, 9, 14], l: [3, 3.6, 0] },
  ];
  return {
    scene,
    update(t) {
      glide(keys, t, 42);
      TP.set(t, { sunP: [-40, 26, -70] });
      ui.draw.push((X, tt) => {
        nameTag(X, "கோனார்க் சூரியக் கோயில்", 540, 1290, win(t, tName, c.e(1) + 0.5, 0.2, 0.2), { font: '66px "Head"' });
        sparkles(X, 540, 1290, 320, win(t, tName, tName + 1.2, 0.1, 0.4), tt, 9, 8);
        const ua = win(t, tUn, c.e(1) + 0.5, 0.2, 0.2);
        bigText(X, "UNESCO · 1984", 540, 360, 92, { a: ua });
        bigText(X, "உலக பாரம்பரிய சின்னம்", 540, 450, 58, { font: "Head", fill: "#ffd23c", a: ua });
        tick(X, 540, 560, 90, win(t, tUn + 0.3, c.e(1) + 0.5, 0.15, 0.2));
      });
    },
  };
}

/** Thumbnail frame: the hook's wheel, face-on, the pin's shadow on the spokes; the text block centred on top. */
export const THUMB = {
  at: 0.3,
  y: 130,
  lines: [
    { text: "இந்த <em>சக்கரம்</em>", kind: "ink", size: 108 },
    { text: "நேரம் <em>சொல்லுமா?</em>", kind: "banner", size: 92 },
    { text: "வாங்க <em>பாக்கலாம்</em>", kind: "banner", size: 72, y: 0, color: "#0b1d4a", stroke: "#030a1f", tilt: 0.025 },
  ],
};

export const SCENES = {
  hook: (c, tl) => hero(c, tl, "start"),
  temple: build,
  wheel: wheelScene,
  dial,
  name: nameScene,
  outro: (c, tl) => hero(c, tl, "end"),
};
