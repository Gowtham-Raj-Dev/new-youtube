/**
 * Ulagam Ippo 29 "Yakhchal Desert Ice": how old Persia made ice in the desert and kept it into summer.
 * Build-it story: a block of ice in the desert melts → water comes in an underground channel (qanat) →
 * long shallow pools → a tall shade wall → clear winter night, the pools freeze → the ice is cut →
 * a deep pit with straw between the layers → a tall cone roof (hot air rises) → walls 2 m thick of
 * sarooj mortar → summer outside, ice inside → its name, yakhchal ("ice pit").
 *
 * Sets: the yakhchal complex outdoors (hook/outro, name, pools, cut), a desert with a fridge (intro),
 * a block of ice melting (melt), the qanat cut through the ground (qanat), and the yakhchal cut in half
 * (store, summer). People: Quaternius CC0.
 */
import { THREE, V2, V3, ui, camera, W, H, clamp01, ease, lerp, k, win, fract, hash, sky, lights, box, caps, sprites, setSprite, glide, tex, blotch } from "/core.js";
import { loadPeople, person, SKIN } from "/kit/people.js";
import { cross, tick, arrow, sparkles, nameTag } from "/kit/icons.js";

export async function preload() {
  await loadPeople(["Worker_Male", "Casual_Male"]);
}

// ───────────── shared bits ─────────────
const at = (c, i, f) => c.s(i) + (c.e(i) - c.s(i)) * f;
const screen = (v) => {
  const p = v.clone().project(camera);
  return { x: ((p.x + 1) / 2) * W, y: ((1 - p.y) / 2) * H };
};
const std = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.55, metalness: 0, ...o });
const mesh = (g, m, shadow = true) => {
  const o = new THREE.Mesh(g, m);
  o.castShadow = o.receiveShadow = shadow;
  return o;
};
let MAT = null;
function sandTex(repeat) {
  return tex(256, (g, s, r) => blotch(g, s, r, "#efcb8f", [[26, 30, ["#e5bb7a", "#f7dba8", "#eac184"], 0.55]], [[900, 1.6, ["#d4a566", "#fff2d2"], 0.35]]), { repeat, seed: 3 });
}
function mats() {
  if (MAT) return MAT;
  MAT = {
    sand: std(0xffffff, { map: sandTex([40, 40]), roughness: 0.97 }),
    sandCap: std(0xffffff, { map: sandTex([0.12, 0.12]), roughness: 0.97 }),
    adobe: std(0xcc8143, { roughness: 0.9 }),
    ledge: std(0xe39d5c, { roughness: 0.85 }),
    wall: std(0xd69b60, { roughness: 0.92 }),
    wallTop: std(0xe9b87c, { roughness: 0.88 }),
    mud: std(0x9c6b43, { roughness: 0.95 }),
    earth: std(0xb98552, { roughness: 1, side: THREE.DoubleSide }),
    earthDeep: std(0x9c6a3e, { roughness: 1 }),
    straw: std(0xf3cd4f, { roughness: 0.9 }),
    ice: new THREE.MeshPhysicalMaterial({ color: 0xd2f1ff, roughness: 0.12, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.1, transparent: true, opacity: 0.9 }),
    iceEdge: new THREE.LineBasicMaterial({ color: 0x4aa8e0, transparent: true, opacity: 0.85 }),
    trunk: std(0x8a5a34, { roughness: 0.9 }),
    leaf: std(0x3da34c, { roughness: 0.7, side: THREE.DoubleSide }),
    house: std(0xe4b47c, { roughness: 0.9 }),
    dark: std(0x3a2618, { roughness: 0.9 }),
    fridge: std(0xf4f6fa, { roughness: 0.3 }),
    fridgeDark: std(0x8f99a8, { roughness: 0.4 }),
    tunnel: std(0x3b2a1e, { roughness: 1 }),
    mountain: std(0xc89060, { roughness: 1 }),
    snow: std(0xffffff, { roughness: 0.6 }),
    cut: std(0xa86f3e, { roughness: 1 }),
    sun: new THREE.MeshBasicMaterial({ color: 0xffd23c }),
    puddle: std(0x55b6ee, { roughness: 0.05, transparent: true, opacity: 0.85 }),
  };
  return MAT;
}
/** Outline for an ice block, so it reads on the sand. */
function iceBlock(w, h, d) {
  const M = mats();
  const m = mesh(new THREE.BoxGeometry(w, h, d), M.ice);
  m.add(new THREE.LineSegments(new THREE.EdgesGeometry(m.geometry), M.iceEdge));
  return m;
}
function sand(scene, size = 260) {
  const g = mesh(new THREE.PlaneGeometry(size, size), mats().sand);
  g.rotation.x = -Math.PI / 2;
  g.castShadow = false;
  scene.add(g);
  return g;
}
/** A toy date palm: a leaning trunk and a crown of drooping leaves. */
function palm(scene, x, z, s = 1, seed = 1) {
  const M = mats();
  const g = new THREE.Group();
  const lean = (hash(seed, 2) - 0.5) * 0.25;
  const trunk = mesh(new THREE.CylinderGeometry(0.16 * s, 0.26 * s, 5 * s, 10), M.trunk);
  trunk.position.y = 2.5 * s;
  g.add(trunk);
  for (let i = 0; i < 7; i++) {
    const leaf = mesh(new THREE.ConeGeometry(0.35 * s, 2.6 * s, 4, 1), M.leaf);
    leaf.scale.z = 0.25;
    const a = (i / 7) * Math.PI * 2 + hash(seed, i);
    leaf.position.set(Math.cos(a) * 1.0 * s, 5 * s, Math.sin(a) * 1.0 * s);
    leaf.rotation.set(0, -a, 0);
    leaf.rotateZ(-Math.PI / 2 - 0.45);
    g.add(leaf);
  }
  g.rotation.z = lean;
  g.position.set(x, 0, z);
  scene.add(g);
  return g;
}
/** A little mud house with a round roof. */
function house(scene, x, z, s = 1, ry = 0) {
  const M = mats();
  const g = new THREE.Group();
  g.add(box(3 * s, 2.4 * s, 3 * s, M.house, 0, 1.2 * s, 0));
  const roof = mesh(new THREE.SphereGeometry(1.45 * s, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2), M.house);
  roof.position.y = 2.4 * s;
  g.add(roof);
  g.add(box(0.7 * s, 1.3 * s, 0.1, M.dark, 0, 0.65 * s, 1.5 * s + 0.03));
  g.position.set(x, 0, z);
  g.rotation.y = ry;
  scene.add(g);
  return g;
}

// ───────────── the yakhchal: a stepped cone over a deep pit ─────────────
const R0 = 5, DH = 12, WB = 2, PR = 3, PD = 6; // dome base radius, height, wall at base; pit radius, depth
const outerR = (y) => Math.max(0.35, R0 * Math.pow(1 - y / DH, 0.8));
/** The dome's wall cut through (x = radius, y = height): stepped outside, 2 m thick at the base. */
function domeSection() {
  const N = 30, hi = DH - 2.4;
  const out = [];
  for (let i = 0; i <= N; i++) out.push(new V2(outerR((DH * i) / N), (DH * i) / N));
  out.push(new V2(0.0005, DH + 0.35));
  const inn = [];
  for (let i = N; i >= 0; i--) inn.push(new V2(i === N ? 0.0005 : (R0 - WB) * Math.pow(1 - i / N, 0.7), (hi * i) / N));
  return [...out, ...inn];
}
/** The cone; `half` = only its back half plus the cut face (for the section view). */
function dome(scene, { half = false, cutMat = null } = {}) {
  const M = mats();
  const g = new THREE.Group();
  const sec = domeSection();
  const [start, len] = half ? [Math.PI / 2, Math.PI] : [0, Math.PI * 2];
  g.add(mesh(new THREE.LatheGeometry(sec, 96, start, len), M.adobe));
  for (let j = 1; j <= 8; j++) {
    const y = (j * DH) / 9.6, r = outerR(y);
    const ring = mesh(new THREE.CylinderGeometry(r + 0.1, r + 0.18, 0.26, 96, 1, false, start, len), M.ledge);
    ring.position.y = y;
    g.add(ring);
  }
  let cut = null;
  if (half) {
    cut = caps(sec, cutMat ?? M.cut);
    cut.position.z = 0.002;
    g.add(cut);
  } else {
    // A door at the base, facing the camera side (+z).
    const door = mesh(new THREE.BoxGeometry(1.3, 2.1, 1.2), M.dark, false);
    door.position.set(0, 1.05, outerR(1) - 0.3);
    g.add(door);
    const arch = mesh(new THREE.CylinderGeometry(0.65, 0.65, 1.2, 20, 1, false, -Math.PI / 2, Math.PI), M.dark, false);
    arch.rotation.x = Math.PI / 2;
    arch.position.set(0, 2.1, outerR(1) - 0.3);
    g.add(arch);
  }
  scene.add(g);
  return { group: g, cut };
}

// The outdoor complex: the cone at the origin, a long shade wall to its right, the ice pools north of it.
const WALL = { x0: 7, x1: 41, z: -7.5, h: 8, t: 1.3 };
const POOLS = [-5, -2.4, 0.2];
const PL = 32, PW = 1.8, PX = 24; // pool length, width, centre x
/** The tall east–west shade wall, with buttresses on its sunny (south) side. */
function shadeWall(scene) {
  const M = mats();
  const g = new THREE.Group();
  const L = WALL.x1 - WALL.x0, xc = (WALL.x0 + WALL.x1) / 2;
  g.add(box(L, WALL.h, WALL.t, M.wall, xc, WALL.h / 2, WALL.z));
  g.add(box(L + 0.3, 0.35, WALL.t + 0.3, M.wallTop, xc, WALL.h + 0.17, WALL.z));
  for (let x = WALL.x0 + 2; x < WALL.x1; x += 4) g.add(box(0.9, WALL.h * 0.8, 1.1, M.wall, x, WALL.h * 0.4, WALL.z - 1.1));
  scene.add(g);
  return g;
}
/** Long shallow pools (mud rims); returns the water slabs (fill with scale.y). */
function icePools(scene, waterMat) {
  const M = mats();
  return POOLS.map((z) => {
    box(PL, 0.06, PW, M.mud, PX, 0.03, z, scene);
    for (const s of [-1, 1]) box(PL + 0.3, 0.38, 0.16, M.mud, PX, 0.19, z + s * (PW / 2 + 0.08), scene);
    for (const s of [-1, 1]) box(0.16, 0.38, PW + 0.3, M.mud, PX + s * (PL / 2 + 0.08), 0.19, z, scene);
    const w = mesh(new THREE.BoxGeometry(PL, 0.26, PW), waterMat, false);
    w.receiveShadow = true;
    w.position.set(PX, 0.19, z);
    scene.add(w);
    return w;
  });
}
const fillWater = (w, f) => {
  w.visible = f > 0.01;
  w.scale.y = Math.max(0.001, f);
  w.position.y = 0.06 + 0.13 * f;
};
/** The whole site, outdoors: sand, cone, wall, pools, palms, houses far off. */
function complex(scene, { waterMat, frozen = false } = {}) {
  sand(scene);
  const d = dome(scene);
  const wall = shadeWall(scene);
  const water = icePools(scene, waterMat);
  palm(scene, -8.5, 5, 1, 1);
  palm(scene, -11, -3, 1.15, 2);
  palm(scene, 44, 2, 1, 3);
  palm(scene, -6.5, 11, 0.85, 4);
  house(scene, -22, -14, 1, 0.4);
  house(scene, -16, -22, 1.2, -0.2);
  house(scene, 48, -16, 1.1, 0.3);
  house(scene, -28, 2, 0.9, 0.9);
  return { dome: d, wall, water };
}
const dayLights = (scene, target = [8, 3, 0], sun = [-6, 26, 30], box = 26) =>
  lights(scene, { sun, target, color: 0xfff1dc, power: 3.0, hemi: [0xe8f4ff, 0x9a8466, 0.95], box, env: 0.7 });
function waterMaterial() {
  return std(0x2f9be0, { roughness: 0.08, metalness: 0.05 });
}
const C_WATER = new THREE.Color(0x2f9be0), C_ICE = new THREE.Color(0xe2f5ff);

/** A flat 2D sun with rays (heat), centred at x, y. */
function sun2d(X, x, y, r, a, t) {
  if (a < 0.003) return;
  X.save();
  X.globalAlpha = a;
  X.translate(x, y);
  X.rotate(t * 0.4);
  X.fillStyle = "#ffb703";
  for (let i = 0; i < 12; i++) {
    X.rotate(Math.PI / 6);
    X.beginPath();
    X.moveTo(r * 1.15, -14);
    X.lineTo(r * 1.65, 0);
    X.lineTo(r * 1.15, 14);
    X.fill();
  }
  X.beginPath();
  X.arc(0, 0, r, 0, 7);
  X.fillStyle = "#ffd23c";
  X.fill();
  X.lineWidth = 8;
  X.strokeStyle = "#ff9f1c";
  X.stroke();
  X.restore();
}
/** Big outlined words (the counter, "?"). */
function bigText(X, text, x, y, font, a, fill = "#ffffff", stroke = "#14213d") {
  if (a < 0.003) return;
  X.save();
  X.globalAlpha = a;
  X.textAlign = "center";
  X.font = font;
  X.lineWidth = 16;
  X.lineJoin = "round";
  X.strokeStyle = stroke;
  X.strokeText(text, x, y);
  X.fillStyle = fill;
  X.fillText(text, x, y);
  X.restore();
}
/** Day → night sky as the 2D backdrop (n = 0 day, 1 night), with stars and a moon. */
function skyBackdrop(n) {
  const mix = (a, b) => `rgb(${a.map((v, j) => Math.round(v + (b[j] - v) * n)).join(",")})`;
  ui.backdrop = (X, t) => {
    const g = X.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, mix([66, 150, 240], [12, 24, 64]));
    g.addColorStop(0.7, mix([200, 230, 255], [44, 70, 138]));
    X.fillStyle = g;
    X.fillRect(0, 0, W, H);
    if (n < 0.03) return;
    X.fillStyle = "#ffffff";
    for (let i = 0; i < 80; i++) {
      X.globalAlpha = n * (0.55 + 0.45 * Math.sin(t * 3 + i * 1.7));
      X.beginPath();
      X.arc(hash(i, 11) * W, hash(i, 12) * H * 0.5, 1.6 + hash(i, 13) * 2.6, 0, 7);
      X.fill();
    }
    X.globalAlpha = n;
    X.fillStyle = "#fff5d1";
    X.beginPath();
    X.arc(820, 260, 56, 0, 7);
    X.fill();
    X.globalAlpha = 1;
  };
}

// ───────────── 1 + 15. Hook and outro: the cone in the desert, a red ring on it ─────────────
function hero(c, tl, mode) {
  const scene = new THREE.Scene();
  scene.background = sky("#4fa3f7", "#d6edff");
  scene.fog = new THREE.Fog(0xd6edff, 60, 150);
  dayLights(scene, [6, 3, 0], [-4, 28, 34]);
  const site = complex(scene, { waterMat: waterMaterial() });
  site.water.forEach((w) => fillWater(w, 1));
  // A worker carries a block of ice to the door.
  const wk = person("Worker_Male", { height: 1.75, colors: { Skin: SKIN.brown, Shirt: 0xf2efe6, Pants: 0x6b4a2e, Vest: 0x2a6fdb, Hat: 0xf2efe6 } });
  scene.add(wk.group);
  const blk = iceBlock(0.6, 0.45, 0.45);
  wk.group.add(blk);
  blk.position.set(0, 1.05, 0.45);
  blk.scale.setScalar(1 / 1);
  const t0 = mode === "end" ? c.s(0) - 0.15 : 0;
  const keys = [{ t: t0, p: [-8, 4.2, 46], l: [-0.2, 3.6, -1] }, { t: c.e(0) + 0.3, p: [-5.5, 3.9, 38], l: [-0.3, 3.6, -1] }];
  const top = new V3(0, DH * 0.62, 0);
  return {
    scene,
    update(t) {
      glide(keys, t, 36);
      const u = t - t0;
      wk.group.position.set(6.5 - u * 0.8, 0, 8.5 - u * 0.5);
      wk.group.rotation.y = Math.atan2(-0.8, -0.5);
      wk.pose("Walk_Carry", u);
      const a = win(t, at(c, 0, 0.4), c.e(0) + 0.8, 0.2, 0.3);
      if (a < 0.003) return;
      ui.draw.push((X, tt) => {
        const p = screen(top);
        const q = screen(top.clone().add(new V3(R0 * 0.85, 0, 0)));
        const r = Math.max(120, Math.abs(q.x - p.x)) * (1 + 0.05 * Math.sin(tt * 7));
        X.save();
        X.globalAlpha = a;
        X.lineWidth = 14;
        X.strokeStyle = "#ff2d20";
        X.shadowColor = "rgba(0,0,0,.35)";
        X.shadowBlur = 12;
        X.beginPath();
        X.ellipse(p.x, p.y, r * (0.7 + 0.3 * ease(a)), r * 1.5 * (0.7 + 0.3 * ease(a)), 0, 0, Math.PI * 2);
        X.stroke();
        X.restore();
        arrow(X, p.x + r + 170, p.y - r - 120, Math.atan2(1, -1), 170, a, "#ff2d20", 30);
        sparkles(X, p.x, p.y, r * 1.3, a, tt, 7, 21);
      });
    },
  };
}

// ───────────── 2. 2,400 years ago: no fridge, yet ice in the desert ─────────────
function intro(c) {
  const M = mats();
  const scene = new THREE.Scene();
  scene.background = sky("#4fa3f7", "#d6edff");
  scene.fog = new THREE.Fog(0xd6edff, 30, 90);
  lights(scene, { sun: [-4, 9, 7], target: [0, 0.8, 0], color: 0xfff1dc, power: 3, hemi: [0xe8f4ff, 0x9a8466, 0.95], box: 6, env: 0.7 });
  sand(scene);
  // Dunes.
  for (let i = 0; i < 9; i++) {
    const d = mesh(new THREE.SphereGeometry(1, 24, 12), M.sand, false);
    d.scale.set(6 + hash(i, 1) * 6, 1.2 + hash(i, 2) * 1.6, 4 + hash(i, 3) * 4);
    d.position.set(-24 + i * 6 + hash(i, 4) * 3, 0, -14 - hash(i, 5) * 16);
    d.receiveShadow = true;
    scene.add(d);
  }
  palm(scene, -3.2, -2.5, 0.7, 5);
  palm(scene, 3.8, -4.5, 0.8, 6);
  house(scene, -7, -9, 1, 0.5);
  house(scene, 7, -11, 1.1, -0.4);
  // The fridge (a modern one, for the joke) and a few ice blocks.
  const fridge = new THREE.Group();
  fridge.add(box(1.0, 2.0, 0.8, M.fridge, 0, 1.0, 0));
  fridge.add(box(1.02, 0.03, 0.82, M.fridgeDark, 0, 1.35, 0));
  fridge.add(box(0.05, 0.5, 0.06, M.fridgeDark, 0.38, 1.7, 0.43));
  fridge.add(box(0.05, 0.4, 0.06, M.fridgeDark, 0.38, 0.95, 0.43));
  fridge.position.set(-0.55, 0, 0.5);
  fridge.rotation.y = 0.35;
  scene.add(fridge);
  const ice = [];
  for (let i = 0; i < 5; i++) {
    const b = iceBlock(0.6, 0.45, 0.6);
    b.userData.p = new V3(0.65 + (i % 3) * 0.64 + (i > 2 ? 0.32 : 0), 0.225 + (i > 2 ? 0.45 : 0), 0.7 + (i % 2) * 0.08);
    scene.add(b);
    ice.push(b);
  }
  const tF0 = at(c, 0, 0.5), tF1 = at(c, 0, 0.6), tX = at(c, 0, 0.75), tI = at(c, 0, 0.86);
  const keys = [{ t: c.s(0) - 0.4, p: [-2, 3.6, 14], l: [0.5, 1.1, 0] }, { t: at(c, 0, 0.5), p: [0.2, 3.0, 12.4], l: [0.5, 1.0, 0] }, { t: c.e(0) + 0.4, p: [2.4, 2.7, 11.6], l: [0.6, 0.95, 0] }];
  return {
    scene,
    update(t) {
      glide(keys, t, 36);
      const f = k(t, tF0, tF1);
      fridge.visible = f > 0.01;
      fridge.scale.setScalar(Math.max(0.001, f * (1 + 0.15 * Math.sin(f * Math.PI))));
      ice.forEach((b, i) => {
        const s = k(t, tI + i * 0.08, tI + i * 0.08 + 0.3);
        b.visible = s > 0.01;
        b.scale.setScalar(Math.max(0.001, s * (1 + 0.2 * Math.sin(s * Math.PI))));
        b.position.copy(b.userData.p);
      });
      const yrs = Math.round(ease(clamp01((t - c.s(0) - 0.1) / (tF0 - c.s(0) - 0.2))) * 2400);
      const aT = win(t, c.s(0), c.e(0) + 0.4, 0.25, 0.2);
      const fp = screen(new V3(-0.55, 1.1, 0.5));
      const ip = screen(new V3(1.3, 0.5, 0.7));
      ui.draw.push((X, tt) => {
        bigText(X, yrs.toLocaleString("en-US"), 540, 400, '130px "Pop"', aT);
        bigText(X, "வருஷம் முன்னாடி", 540, 500, '66px "Head"', aT, "#ffd23c");
        cross(X, fp.x, fp.y, 200, win(t, tX, c.e(0) + 0.4, 0.15, 0.2));
        sparkles(X, ip.x, ip.y, 140, win(t, tI + 0.2, c.e(0) + 0.6, 0.15, 0.3), tt, 8, 7);
      });
      ui.label("ice", "ஐஸ்!", new V3(1.3, 0.95, 0.7), win(t, tI + 0.25, c.e(0) + 0.4, 0.2, 0.2), "cool");
    },
  };
}

// ───────────── 3–4. Ice on the desert sand melts ─────────────
function melt(c) {
  const M = mats();
  const scene = new THREE.Scene();
  scene.background = sky("#3f9bf5", "#fff0cf");
  scene.fog = new THREE.Fog(0xfff0cf, 25, 80);
  lights(scene, { sun: [-3, 9, 4], target: [0, 0.4, 0], color: 0xfff0d0, power: 3.4, hemi: [0xfff4e0, 0xa08060, 0.95], box: 4, env: 0.7 });
  sand(scene);
  for (let i = 0; i < 7; i++) {
    const d = mesh(new THREE.SphereGeometry(1, 24, 12), M.sand, false);
    d.scale.set(5 + hash(i, 6) * 5, 1 + hash(i, 7) * 1.5, 4 + hash(i, 8) * 3);
    d.position.set(-16 + i * 6, 0, -12 - hash(i, 9) * 10);
    scene.add(d);
  }
  palm(scene, -7, -11, 0.8, 8);
  const blk = iceBlock(0.9, 0.7, 0.9);
  scene.add(blk);
  const puddle = mesh(new THREE.CylinderGeometry(1, 1, 0.02, 40), M.puddle, false);
  puddle.receiveShadow = true;
  puddle.position.set(0, 0.012, 0);
  scene.add(puddle);
  const man = person("Casual_Male", { height: 1.7, colors: { Skin: SKIN.wheat, Shirt: 0xf2efe6, Pants: 0x8a5a34, Hair: 0x1a1210 } });
  man.group.position.set(-1.0, 0, -0.7);
  man.group.rotation.y = 0.9;
  scene.add(man.group);
  const heat = sprites(scene, 10, { color: 0xffe2b0 });
  const drops = sprites(scene, 6, { color: 0x9fdcff });
  const tDrop0 = at(c, 0, 0.35), tDrop1 = at(c, 0, 0.6);
  const tM0 = at(c, 1, 0.12), tM1 = at(c, 1, 0.8), tX = at(c, 1, 0.82);
  const keys = [{ t: c.s(0) - 0.4, p: [3.2, 2.6, 6.2], l: [0, 0.8, 0] }, { t: c.e(0), p: [2.2, 1.9, 4.6], l: [-0.1, 0.6, 0] }, { t: c.e(1) + 0.4, p: [1.4, 2.1, 6.4], l: [-0.3, 0.55, 0] }];
  return {
    scene,
    update(t) {
      glide(keys, t, 36);
      const d = k(t, tDrop0, tDrop1);
      const m = k(t, tM0, tM1);
      const s = 1 - 0.85 * m;
      blk.visible = d > 0.001 && s > 0.02;
      blk.scale.set(s * (1 + 0.1 * m), s * s, s * (1 + 0.1 * m));
      blk.position.set(0, lerp(4, 0.35 * s * s, d), 0);
      blk.rotation.y = 0.4 + (1 - d) * 1.2;
      const pr = 0.3 + 1.2 * m;
      puddle.visible = m > 0.01;
      puddle.scale.set(pr, 1, pr * 0.9);
      // Heat shimmer rising, and drips running off.
      const hA = k(t, at(c, 1, 0.0), at(c, 1, 0.3));
      heat.forEach((h, i) => {
        const u = fract(t * 0.5 + hash(i, 3));
        setSprite(h, (hash(i, 4) - 0.5) * 4, 0.2 + u * 2.6, (hash(i, 5) - 0.5) * 2, 0.5 + u * 0.6, hA * 0.35 * Math.sin(u * Math.PI));
      });
      drops.forEach((p, i) => {
        const u = fract(t * 0.9 + hash(i, 6));
        const a = (i / 6) * Math.PI * 2;
        setSprite(p, Math.cos(a) * 0.45 * s, 0.7 * s * s * (1 - u), Math.sin(a) * 0.45 * s, 0.12, m > 0.02 && m < 0.98 ? 0.8 : 0);
      });
      const hit = t > tX ? Math.min(1, (t - tX) * 4) : 0;
      man.blend(hit > 0.001 ? [["RecieveHit", t - tX, hit], ["Idle", t, 1 - hit]] : [["Idle", t, 1]]);
      ui.draw.push((X, tt) => {
        sun2d(X, 790, 380, 80, win(t, at(c, 1, 0.0), c.e(1) + 0.4, 0.3, 0.2), tt);
        const bp = screen(new V3(0, 0.25, 0));
        cross(X, bp.x, bp.y, 170, win(t, tX, c.e(1) + 0.4, 0.15, 0.2));
      });
      ui.label("ice", "ஐஸ்", new V3(0, 0.8, 0), win(t, tDrop1, at(c, 1, 0.3), 0.2, 0.2), "cool");
      ui.label("hot", "கொளுத்துற வெயில்", new V3(0.2, 0.5, 0), win(t, at(c, 1, 0.3), c.e(1) + 0.4, 0.25, 0.2), "hot");
    },
  };
}

// ───────────── 5. The qanat: an underground channel brings the water ─────────────
const ys = (x) => (x < 14 ? (3.4 * (14 - x)) / 40 : 0); // the ground's top, sloping down from the hills
const TUN = { x0: -18, y0: -2.6, x1: 13.2, y1: -0.15 };
function qanat(c) {
  const M = mats();
  const scene = new THREE.Scene();
  scene.background = sky("#4fa3f7", "#d6edff");
  scene.fog = new THREE.Fog(0xd6edff, 40, 110);
  lights(scene, { sun: [-6, 16, 14], target: [0, -1, -2], color: 0xfff1dc, power: 2.8, hemi: [0xe8f4ff, 0x9a8466, 1.0], box: 22, env: 0.7 });
  // The ground cut through: front face (z = 0) shows the earth, the top is sand.
  const s = new THREE.Shape();
  s.moveTo(-26, -9);
  s.lineTo(28, -9);
  s.lineTo(28, 0);
  for (let x = 14; x >= -26; x -= 2) s.lineTo(x, ys(x));
  s.lineTo(-26, -9);
  const g = new THREE.ExtrudeGeometry(s, { depth: 14, bevelEnabled: false });
  g.translate(0, 0, -14);
  const earth = mesh(g, [M.cut, M.sandCap]);
  scene.add(earth);
  const back = mesh(new THREE.PlaneGeometry(200, 200), M.sand, false);
  back.rotation.x = -Math.PI / 2;
  back.position.set(0, 0, -100);
  scene.add(back);
  // Hills behind with snow.
  for (const [x, z, r, h] of [[-24, -26, 12, 15], [-10, -34, 10, 11], [8, -40, 12, 9]]) {
    const hill = mesh(new THREE.ConeGeometry(r, h, 40), M.mountain);
    hill.position.set(x, h / 2 + ys(Math.min(x, 14)), z);
    scene.add(hill);
    const cap = mesh(new THREE.ConeGeometry(r * 0.3, h * 0.3, 40), M.snow, false);
    cap.position.set(x, h * 0.85 + ys(Math.min(x, 14)) + 0.02, z);
    scene.add(cap);
  }
  // The tunnel (dark strip) and the water inside it, on the cut face.
  const dx = TUN.x1 - TUN.x0, dy = TUN.y1 - TUN.y0, len = Math.hypot(dx, dy), ang = Math.atan2(dy, dx);
  const tunnel = mesh(new THREE.BoxGeometry(len, 0.75, 0.05), M.tunnel, false);
  tunnel.position.set((TUN.x0 + TUN.x1) / 2, (TUN.y0 + TUN.y1) / 2, 0.02);
  tunnel.rotation.z = ang;
  scene.add(tunnel);
  // Earth layers on the cut face.
  for (const [y0, y1, col] of [[-9, -6.2, 0x9a663a], [-4.3, -3.7, 0xcf9f66]]) {
    const band = mesh(new THREE.PlaneGeometry(54, y1 - y0), std(col, { roughness: 1 }), false);
    band.position.set(1, (y0 + y1) / 2, 0.008);
    scene.add(band);
  }
  for (let i = 0; i < 40; i++) {
    const pb = mesh(new THREE.CircleGeometry(0.12 + hash(i, 21) * 0.18, 10), std(0x8b5a33, { roughness: 1 }), false);
    pb.position.set(-25 + hash(i, 22) * 52, -8.5 + hash(i, 23) * 7, 0.012);
    pb.scale.y = 0.65;
    scene.add(pb);
  }
  const waterM = std(0x1e88e5, { roughness: 0.1, emissive: 0x0a3f80, emissiveIntensity: 0.25 });
  const wg = new THREE.BoxGeometry(1, 0.42, 0.06);
  wg.translate(0.5, 0, 0);
  const water = mesh(wg, waterM, false);
  water.position.set(TUN.x0, TUN.y0 - 0.12, 0.04);
  water.rotation.z = ang;
  scene.add(water);
  // Vertical shafts with spoil mounds on top (the line of craters a qanat leaves).
  for (const x of [-14, -9.5, -5, -0.5, 4, 8.5]) {
    const yt = TUN.y0 + ((x - TUN.x0) / dx) * dy;
    const top = ys(x);
    const sh = mesh(new THREE.BoxGeometry(0.45, top - yt, 0.05), M.tunnel, false);
    sh.position.set(x, (top + yt) / 2, 0.02);
    scene.add(sh);
    const mound = mesh(new THREE.CylinderGeometry(0.35, 1.2, 0.45, 24, 1, true), M.mud);
    mound.position.set(x, top + 0.2, -0.9);
    scene.add(mound);
    const hole = mesh(new THREE.CircleGeometry(0.34, 20), M.tunnel, false);
    hole.rotation.x = -Math.PI / 2;
    hole.position.set(x, top + 0.43, -0.9);
    scene.add(hole);
  }
  // Water-bearing layer under the hills.
  const aq = mesh(new THREE.BoxGeometry(8, 1.6, 0.05), std(0x6fa9c9, { roughness: 1 }), false);
  aq.position.set(-22, -2.6, 0.015);
  scene.add(aq);
  // Out in the open: a channel on the sand to a pool.
  const chanM = std(0x2f9be0, { roughness: 0.08 });
  const chan = mesh(new THREE.BoxGeometry(1, 0.08, 0.7), chanM, false);
  chan.geometry.translate(0.5, 0, 0);
  chan.position.set(13.2, 0.05, -0.8);
  scene.add(chan);
  box(9, 0.12, 0.2, M.mud, 17.7, 0.06, -0.35, scene);
  box(9, 0.12, 0.2, M.mud, 17.7, 0.06, -1.25, scene);
  const worker = person("Worker_Male", { height: 1.75, colors: { Skin: SKIN.brown, Shirt: 0xf2efe6, Pants: 0x6b4a2e, Vest: 0x2a6fdb, Hat: 0xf2efe6 } });
  worker.group.position.set(-4, ys(-4) + 0.0, -2.2);
  worker.group.rotation.y = 0.5;
  scene.add(worker.group);
  const bub = sprites(scene, 14, { color: 0xdff4ff });
  const tW0 = at(c, 0, 0.3), tW1 = at(c, 0, 0.78), tO = at(c, 0, 0.8), tName = at(c, 0, 0.84);
  const front = (t) => k(t, tW0, tW1);
  const keys = [
    { t: c.s(0) - 0.4, p: [-18, 7.5, 24], l: [-16, -1.0, -1] },
    { t: tW0, p: [-15, 6.8, 23], l: [-13.5, -1.2, -1] },
    { t: at(c, 0, 0.55), p: [-2, 6.2, 23], l: [-1.5, -1.2, -1] },
    { t: tW1, p: [8.5, 6.4, 22.5], l: [9.5, -0.8, -1] },
    { t: c.e(0) + 0.4, p: [11.5, 7, 22], l: [12.5, -0.4, -1.2] },
  ];
  return {
    scene,
    update(t) {
      glide(keys, t, 36);
      const f = front(t);
      water.visible = f > 0.003;
      water.scale.x = Math.max(0.001, f * len);
      const o = k(t, tO, tO + 0.8);
      chan.visible = o > 0.003;
      chan.scale.x = Math.max(0.001, o * 9);
      bub.forEach((b, i) => {
        const u = fract(t * 0.35 + hash(i, 2));
        const along = Math.min(u, f);
        setSprite(b, TUN.x0 + along * dx, TUN.y0 + along * dy - 0.05, 0.1, 0.22, f > 0.02 && u < f ? 0.7 : 0);
      });
      worker.pose("Idle", t);
      const wp = new V3(TUN.x0 + f * dx, TUN.y0 + f * dy, 0.1);
      ui.label("src", "மலை தண்ணி", new V3(-21, -2.2, 0.1), win(t, c.s(0) + 0.1, at(c, 0, 0.45), 0.25, 0.2), "cool");
      ui.label("tun", "தரைக்கு அடியில", wp, win(t, at(c, 0, 0.4), at(c, 0, 0.75), 0.25, 0.2), "cool");
      ui.draw.push((X, tt) => {
        const p = screen(new V3(13.2, 0.1, -0.4));
        sparkles(X, p.x, p.y, 90, win(t, tO, c.e(0) + 0.5, 0.15, 0.3), tt, 7, 5);
        nameTag(X, "கனாத்", 540, 520, win(t, tName, c.e(0) + 0.4, 0.2, 0.2));
      });
    },
  };
}

// ───────────── 6–8. Pools fill, the shade wall rises, a clear winter night freezes them ─────────────
function poolsScene(c) {
  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(0xc8e6ff, 50, 140);
  const target = [24, 0, -2];
  const L = lights(scene, { sun: [28, 10, -24], target, color: 0xfff1dc, power: 3.0, hemi: [0xe8f4ff, 0x9a8466, 0.95], box: 22, env: 0.7 });
  const waterM = waterMaterial();
  const site = complex(scene, { waterMat: waterM });
  const worker = person("Worker_Male", { height: 1.75, colors: { Skin: SKIN.brown, Shirt: 0xf2efe6, Pants: 0x6b4a2e, Vest: 0x2a6fdb, Hat: 0xf2efe6 } });
  worker.group.position.set(10.5, 0, 2.2);
  worker.group.rotation.y = 2.4;
  scene.add(worker.group);
  const flakes = sprites(scene, 16, { color: 0xffffff });
  const fogDay = new THREE.Color(0xc8e6ff), fogNight = new THREE.Color(0x2c4685);
  const hemiDay = new THREE.Color(0xe8f4ff), hemiNight = new THREE.Color(0x7f9bff);
  const tF0 = at(c, 0, 0.22), tF1 = at(c, 0, 0.75);
  const tW0 = at(c, 1, 0.08), tW1 = at(c, 1, 0.5);
  const tN0 = c.s(2), tN1 = at(c, 2, 0.4), tI0 = at(c, 2, 0.5), tI1 = at(c, 2, 0.78);
  const keys = [
    { t: c.s(0) - 0.4, p: [6, 5, 14], l: [18, 0.5, -2] },
    { t: c.e(0), p: [5, 5.8, 18], l: [20, 1.5, -3] },
    { t: at(c, 1, 0.6), p: [3, 7, 25], l: [22, 3.4, -4] },
    { t: c.e(1), p: [3.5, 7, 25], l: [22.5, 3.3, -4] },
    { t: c.e(2) + 0.4, p: [6, 6.4, 23], l: [23, 2.8, -4] },
  ];
  return {
    scene,
    update(t) {
      glide(keys, t, 38);
      // Line 6: the water comes in.
      const f = k(t, tF0, tF1);
      site.water.forEach((w, i) => fillWater(w, k(t, tF0 + i * 0.25, tF1 + i * 0.25)));
      // Line 7: the wall rises out of the sand.
      const r = k(t, tW0, tW1);
      site.wall.position.y = -(WALL.h + 0.6) * (1 - r);
      site.wall.visible = r > 0.01;
      // Line 8: night falls and the water freezes.
      const n = k(t, tN0, tN1);
      skyBackdrop(n);
      scene.fog.color.copy(fogDay).lerp(fogNight, n);
      L.sun.intensity = lerp(3.0, 0.15, n);
      L.hemi.intensity = lerp(0.95, 0.45, n);
      L.hemi.color.copy(hemiDay).lerp(hemiNight, n);
      scene.environmentIntensity = lerp(0.7, 0.18, n);
      const ic = k(t, tI0, tI1);
      waterM.color.copy(C_WATER).lerp(C_ICE, ic);
      waterM.roughness = lerp(0.08, 0.35, ic);
      flakes.forEach((s, i) => {
        const u = fract(t * 0.25 + hash(i, 4));
        setSprite(s, 10 + hash(i, 5) * 26, 5 - u * 5, -5 + hash(i, 6) * 6, 0.25, n * 0.8 * Math.sin(u * Math.PI));
      });
      worker.pose("Idle", t);
      ui.label("sh", "ஆழம் கம்மி", new V3(14, 0.4, POOLS[2]), win(t, at(c, 0, 0.5), c.e(0) + 0.3, 0.25, 0.2), "cool");
      ui.label("wall", "உயரமான சுவர்", new V3(20, WALL.h, WALL.z), win(t, tW1 - 0.2, at(c, 1, 0.75), 0.25, 0.2));
      ui.label("shade", "நிழல்", new V3(17, 0.4, POOLS[1]), win(t, at(c, 1, 0.6), c.e(1) + 0.3, 0.25, 0.2), "cool");
      ui.label("night", "குளிர் ராத்திரி", new V3(26, WALL.h + 0.5, WALL.z), win(t, at(c, 2, 0.15), at(c, 2, 0.55), 0.25, 0.2), "cool");
      ui.label("ice", "ஐஸ்!", new V3(15, 0.4, POOLS[2]), win(t, tI1 - 0.1, c.e(2) + 0.4, 0.2, 0.2), "good");
      ui.draw.push((X, tt) => {
        const p = screen(new V3(16, 0.4, POOLS[1]));
        sparkles(X, p.x, p.y, 220, win(t, tI1 - 0.2, c.e(2) + 0.5, 0.15, 0.3), tt, 10, 3);
      });
    },
  };
}

// ───────────── 9. Morning: the ice is cut into blocks; but the sun will melt it? ─────────────
function cut(c) {
  const M = mats();
  const scene = new THREE.Scene();
  scene.background = sky("#5aaaf5", "#ffe6c4");
  lights(scene, { sun: [4, 14, 16], target: [11, 0, 0], color: 0xfff0d8, power: 2.8, hemi: [0xe8f4ff, 0x9a8466, 0.95], box: 9, env: 0.7 });
  const waterM = waterMaterial();
  waterM.color.copy(C_ICE);
  waterM.roughness = 0.35;
  const site = complex(scene, { waterMat: waterM });
  // The nearest pool: its first 4 m become loose blocks, the rest stays a sheet.
  const z = POOLS[2];
  const w0 = site.water[2];
  w0.visible = false;
  const x0 = PX - PL / 2;
  const sheet = mesh(new THREE.BoxGeometry(PL - 4, 0.26, PW), waterM, false);
  sheet.position.set(x0 + 4 + (PL - 4) / 2, 0.19, z);
  scene.add(sheet);
  site.water.forEach((w, i) => i < 2 && fillWater(w, 1));
  const blocks = [];
  for (let i = 0; i < 10; i++) {
    const col = i % 5, row = Math.floor(i / 5);
    const b = iceBlock(0.78, 0.26, 0.86);
    b.userData.a = new V3(x0 + 0.4 + col * 0.8, 0.19, z + (row ? 0.44 : -0.44));
    // Stack beside the pool: 2 layers.
    const sc = i % 5, sl = Math.floor(i / 5);
    b.userData.b = new V3(x0 + 0.6 + sc * 0.82, 0.13 + sl * 0.28, z + 2.1);
    scene.add(b);
    blocks.push(b);
  }
  const lines = [];
  const lineM = std(0x1f5f8a, { roughness: 0.6 });
  for (let i = 1; i < 6; i++) {
    const l = mesh(new THREE.BoxGeometry(0.04, 0.02, PW), lineM, false);
    l.position.set(x0 + i * 0.8, 0.33, z);
    scene.add(l);
    lines.push(l);
  }
  const lng = mesh(new THREE.BoxGeometry(4, 0.02, 0.04), lineM, false);
  lng.position.set(x0 + 2, 0.33, z);
  scene.add(lng);
  lines.push(lng);
  const wk = person("Worker_Male", { height: 1.75, colors: { Skin: SKIN.brown, Shirt: 0xf2efe6, Pants: 0x6b4a2e, Vest: 0x2a6fdb, Hat: 0xf2efe6 } });
  wk.group.position.set(x0 + 5.2, 0, z + 1.5);
  wk.group.rotation.y = -Math.PI / 2 - 0.4;
  scene.add(wk.group);
  const drips = sprites(scene, 8, { color: 0x9fdcff });
  const tC0 = at(c, 0, 0.12), tC1 = at(c, 0, 0.4), tL0 = at(c, 0, 0.42), tL1 = at(c, 0, 0.66), tS = at(c, 0, 0.72), tQ = at(c, 0, 0.84);
  const keys = [{ t: c.s(0) - 0.4, p: [x0 + 8, 4.6, z + 9], l: [x0 + 2.4, 0.5, z + 0.4] }, { t: c.e(0) + 0.4, p: [x0 + 6.6, 3.8, z + 8], l: [x0 + 2.4, 0.6, z + 0.9] }];
  return {
    scene,
    update(t) {
      glide(keys, t, 36);
      lines.forEach((l, i) => {
        const s = k(t, tC0 + i * 0.12, tC0 + i * 0.12 + 0.3);
        l.visible = s > 0.01 && t < tL0 + 0.1;
        if (i < 5) l.scale.z = Math.max(0.001, s);
        else l.scale.x = Math.max(0.001, s);
      });
      blocks.forEach((b, i) => {
        const u = k(t, tL0 + i * 0.08, tL0 + i * 0.08 + 0.45);
        b.position.copy(b.userData.a).lerp(b.userData.b, u);
        b.position.y += Math.sin(u * Math.PI) * 0.9;
        b.rotation.y = Math.sin(u * Math.PI) * 0.3;
      });
      const pick = t > tL0 && t < tL1 + 0.3;
      wk.blend(pick ? [["PickUp", (t - tL0) * 1.2, 1]] : [["Idle", t, 1]]);
      const melt = k(t, tS, tS + 0.8);
      drips.forEach((d, i) => {
        const u = fract(t * 1.1 + hash(i, 2));
        const b = blocks[(i * 3) % 10].userData.b;
        setSprite(d, b.x + (hash(i, 3) - 0.5) * 0.6, b.y + 0.1 - u * 0.4, b.z + 0.45, 0.1, melt * 0.85);
      });
      ui.label("blk", "ஐஸ் கட்டி", blocks[2].position.clone().add(new V3(0, 0.25, 0)), win(t, tL1 - 0.1, tS, 0.2, 0.2), "cool");
      ui.draw.push((X, tt) => {
        sun2d(X, 780, 400, 78, win(t, tS, c.e(0) + 0.4, 0.3, 0.2), tt);
        bigText(X, "?", 360, 470, '190px "Pop"', win(t, tQ, c.e(0) + 0.4, 0.15, 0.2), "#ffd23c");
      });
    },
  };
}

// ───────────── 10–13. The yakhchal cut in half: pit, straw, cone, thick walls; then summer ─────────────
function section(c, tl, mode) {
  const M = mats();
  const scene = new THREE.Scene();
  scene.background = sky(mode === "summer" ? "#3f9bf5" : "#4fa3f7", mode === "summer" ? "#fff0cf" : "#d6edff");
  scene.fog = new THREE.Fog(mode === "summer" ? 0xfff0cf : 0xd6edff, 45, 120);
  lights(scene, { sun: [-10, 22, 20], target: [0, 1, -2], color: 0xfff1dc, power: mode === "summer" ? 3.3 : 2.8, hemi: [0xe8f4ff, 0x9a8466, 1.0], box: 16, env: 0.75 });
  // Ground behind the cut (z < 0), with a half-round pit at the origin.
  const s = new THREE.Shape();
  s.moveTo(-70, 0);
  s.lineTo(-PR, 0);
  for (let i = 1; i <= 32; i++) {
    const a = Math.PI - (Math.PI * i) / 32;
    s.lineTo(PR * Math.cos(a), -PR * Math.sin(a));
  }
  s.lineTo(70, 0);
  s.lineTo(70, -70);
  s.lineTo(-70, -70);
  s.lineTo(-70, 0);
  const g = new THREE.ExtrudeGeometry(s, { depth: PD, bevelEnabled: false, curveSegments: 4 });
  g.rotateX(Math.PI / 2);
  const ground = mesh(g, [M.sandCap, M.earth]);
  ground.castShadow = false;
  scene.add(ground);
  box(140, 8, 70, M.earthDeep, 0, -PD - 4, -35, scene);
  const cutM = std(0xb0743f, { roughness: 1, side: THREE.DoubleSide, emissive: 0xff7a1a, emissiveIntensity: 0 });
  const d = dome(scene, { half: true, cutMat: cutM });
  palm(scene, -9, -6, 1, 1);
  palm(scene, 10, -9, 1.1, 3);
  house(scene, -16, -16, 1, 0.3);
  // Ice in layers, straw between them (half-round, filling the back half of the pit).
  const layers = [];
  const LH = 1.05;
  for (let L = 0; L < 4; L++) {
    const grp = new THREE.Group();
    const y = -PD + L * (LH + 0.14);
    for (let ix = -2; ix <= 2; ix++)
      for (let iz = 0; iz < 3; iz++) {
        const x = ix * 1.12, z = -0.55 - iz * 1.05;
        const far = Math.max(Math.hypot(Math.abs(x) + 0.5, Math.abs(z) + 0.5), 0);
        if (far > PR - 0.05) continue;
        const b = iceBlock(1.0, LH - 0.06, 0.95);
        b.position.set(x, y + LH / 2, z);
        grp.add(b);
      }
    const straw = mesh(new THREE.CylinderGeometry(PR - 0.05, PR - 0.05, 0.14, 48, 1, false, Math.PI / 2, Math.PI), M.straw);
    straw.position.y = y + LH + 0.07;
    grp.add(straw);
    const cap = mesh(new THREE.PlaneGeometry(2 * (PR - 0.05), 0.14), M.straw, false);
    cap.position.set(0, y + LH + 0.07, 0.001);
    grp.add(cap);
    grp.userData.y = 0;
    scene.add(grp);
    layers.push(grp);
  }
  const man = person("Worker_Male", { height: 1.75, colors: { Skin: SKIN.brown, Shirt: 0xf2efe6, Pants: 0x6b4a2e, Vest: 0x2a6fdb, Hat: 0xf2efe6 } });
  man.group.position.set(7.2, 0, -2.5);
  man.group.rotation.y = -0.6;
  scene.add(man.group);
  const hot = sprites(scene, 12, { color: 0xff9a3c });
  const shimmer = sprites(scene, 10, { color: 0xffe2b0 });
  let sunBall = null;
  if (mode === "summer") {
    sunBall = mesh(new THREE.SphereGeometry(2.2, 32, 20), M.sun, false);
    sunBall.position.set(-8, 17, -30);
    scene.add(sunBall);
  }
  const S = mode === "store";
  const tLay = (L) => at(c, 0, 0.18 + L * 0.16);
  const tD0 = at(c, 1, 0.05), tD1 = at(c, 1, 0.45), tH = at(c, 1, 0.55);
  const tT0 = at(c, 2, 0.1), tS = at(c, 2, 0.35), tOK = at(c, 2, 0.7);
  const keys = S
    ? [
        { t: c.s(0) - 0.4, p: [0.8, 1.8, 22], l: [0, -2.4, 0] },
        { t: c.e(0), p: [-0.6, 1.4, 21], l: [0, -2.5, 0] },
        { t: at(c, 1, 0.5), p: [1.5, 4, 27], l: [0, 3, 0] },
        { t: c.e(1), p: [0.5, 3.5, 28], l: [0, 3, 0] },
        { t: at(c, 2, 0.35), p: [-2.6, 2.6, 20], l: [-3.0, 2.2, 0] },
        { t: c.e(2) + 0.4, p: [-2.0, 3.0, 21], l: [-2.8, 2.4, 0] },
      ]
    : [{ t: c.s(0) - 0.4, p: [-3, 2.6, 35], l: [0, 1.5, 0] }, { t: c.e(0) + 0.4, p: [2.5, 2.1, 33], l: [0, 1.5, 0] }];
  return {
    scene,
    update(t) {
      glide(keys, t, 40);
      layers.forEach((grp, L) => {
        const u = S ? k(t, tLay(L), tLay(L) + 0.5) : 1;
        grp.visible = u > 0.01;
        grp.position.y = (1 - u) * 7;
      });
      const grow = S ? k(t, tD0, tD1) : 1;
      d.group.visible = grow > 0.01;
      d.group.scale.set(1, Math.max(0.001, grow * (1 + 0.06 * Math.sin(grow * Math.PI))), 1);
      // Hot air rising up the cone (line 11) — and the summer heat outside.
      const ha = S ? win(t, tH, c.e(1) + 0.2, 0.3, 0.3) : 0;
      hot.forEach((h, i) => {
        const u = fract(t * 0.45 + hash(i, 3));
        setSprite(h, (hash(i, 4) - 0.5) * 2.2 * (1 - u), 1 + u * 9.5, -0.6, 0.7 + u * 0.4, ha * 0.75 * Math.sin(u * Math.PI));
      });
      const sa = mode === "summer" ? 1 : S ? win(t, tT0, c.e(2) + 0.4, 0.3, 0.2) : 0;
      shimmer.forEach((h, i) => {
        const u = fract(t * 0.5 + hash(i, 7));
        const side = i % 2 ? 1 : -1;
        setSprite(h, side * (7 + hash(i, 8) * 6), 0.3 + u * 3, -1 - hash(i, 9) * 3, 0.9 + u * 0.6, sa * 0.35 * Math.sin(u * Math.PI));
      });
      cutM.emissiveIntensity = S ? 0.28 * win(t, tT0, c.e(2) + 0.3, 0.3, 0.2) * (0.6 + 0.4 * Math.sin(t * 6)) : 0;
      man.pose("Idle", t);
      if (S) {
        ui.label("pit", "ஆழமான குழி", new V3(0, -0.6, -1), win(t, c.s(0) + 0.1, at(c, 0, 0.5), 0.25, 0.2), "cool");
        ui.label("straw", "வைக்கோல்", new V3(1.6, -PD + LH + 0.2, -0.3), win(t, at(c, 0, 0.6), c.e(0) + 0.3, 0.25, 0.2));
        ui.label("hot", "சூடு மேல போகும்", new V3(0, 10.2, -0.5), win(t, tH + 0.2, c.e(1) + 0.2, 0.25, 0.2), "hot");
        ui.label("cool", "குளுமை", new V3(0, -2.2, -0.5), win(t, tH + 0.5, c.e(1) + 0.2, 0.25, 0.2), "cool");
        ui.label("sar", "சாரூஜ் சாந்து", new V3(-2.9, 4.6, 0.02), win(t, tS, c.e(2) + 0.3, 0.25, 0.2));
        const aT = win(t, tT0, c.e(2) + 0.3, 0.25, 0.2);
        const aOK = win(t, tOK, c.e(2) + 0.4, 0.15, 0.2);
        ui.draw.push((X, tt) => {
          // "2 m" across the base of the left wall.
          const a = screen(new V3(-R0, 0.5, 0.05)), b = screen(new V3(-(R0 - WB), 0.5, 0.05));
          if (aT > 0.003) {
            X.save();
            X.globalAlpha = aT;
            X.strokeStyle = "#ffffff";
            X.lineWidth = 10;
            X.beginPath();
            X.moveTo(a.x, a.y);
            X.lineTo(b.x, b.y);
            X.stroke();
            X.restore();
            arrow(X, (a.x + b.x) / 2, a.y, Math.PI, (b.x - a.x) / 2, aT, "#ffffff", 14);
            arrow(X, (a.x + b.x) / 2, a.y, 0, (b.x - a.x) / 2, aT, "#ffffff", 14);
            bigText(X, "2 மீ", (a.x + b.x) / 2, a.y + 110, '84px "Head"', aT, "#ffd23c");
          }
          // Heat from outside stops at the wall.
          [1.2, 2.8, 4.4].forEach((y, i) => {
            const w = screen(new V3(-outerR(y) - 0.25, y, 0));
            const len = Math.min(220, w.x - 50);
            arrow(X, w.x - len, w.y, 0, len, win(t, tS + 0.1 + i * 0.08, c.e(2) + 0.3, 0.2, 0.2), "#ff6b1a", 24);
            if (i === 1) cross(X, w.x - 10, w.y - 95, 100, win(t, tOK - 0.1, c.e(2) + 0.4, 0.15, 0.2));
          });
          tick(X, 820, 330, 130, aOK);
        });
      } else {
        ui.label("out", "கோடை வெயில்", new V3(-8.5, 3.2, -2), win(t, c.s(0) + 0.1, c.e(0) + 0.3, 0.25, 0.2), "hot");
        ui.label("in", "ஐஸ் அப்படியே!", new V3(0, -1.4, -0.5), win(t, at(c, 0, 0.5), c.e(0) + 0.3, 0.25, 0.2), "good");
        ui.draw.push((X, tt) => {
          const p = screen(new V3(0, -3, 0));
          sparkles(X, p.x, p.y, 200, win(t, at(c, 0, 0.6), c.e(0) + 0.5, 0.15, 0.3), tt, 9, 4);
          tick(X, 760, 420, 130, win(t, at(c, 0, 0.75), c.e(0) + 0.4, 0.15, 0.2));
        });
      }
    },
  };
}

// ───────────── 14. The name: the whole site, "யக்சால்" = ice pit ─────────────
function nameScene(c) {
  const scene = new THREE.Scene();
  scene.background = sky("#4fa3f7", "#d6edff");
  scene.fog = new THREE.Fog(0xd6edff, 60, 150);
  dayLights(scene, [6, 3, 0], [-4, 28, 34]);
  const site = complex(scene, { waterMat: waterMaterial() });
  site.water.forEach((w) => fillWater(w, 1));
  const wk = person("Worker_Male", { height: 1.75, colors: { Skin: SKIN.brown, Shirt: 0xf2efe6, Pants: 0x6b4a2e, Vest: 0x2a6fdb, Hat: 0xf2efe6 } });
  wk.group.position.set(4.5, 0, 7.5);
  wk.group.rotation.y = 0.3;
  scene.add(wk.group);
  const tN = at(c, 0, 0.5), tM = at(c, 0, 0.8);
  const keys = [{ t: c.s(0) - 0.4, p: [-4, 2.5, 26], l: [0.5, 5, -1] }, { t: at(c, 0, 0.55), p: [-7, 5.5, 40], l: [1.8, 4.0, -1] }, { t: c.e(0) + 0.4, p: [-8, 6, 44], l: [2.2, 3.8, -1] }];
  return {
    scene,
    update(t) {
      glide(keys, t, 36);
      wk.pose(t > tN ? "Victory" : "Idle", t > tN ? t - tN : t);
      const top = screen(new V3(0, DH * 0.55, 0));
      ui.draw.push((X, tt) => {
        sparkles(X, top.x, top.y, 260, win(t, tN - 0.1, c.e(0) + 0.6, 0.15, 0.3), tt, 10, 9);
        nameTag(X, "யக்சால்", 540, 400, win(t, tN, c.e(0) + 0.5, 0.2, 0.2), { font: '96px "Head"' });
        nameTag(X, "= ஐஸ் குழி", 540, 560, win(t, tM, c.e(0) + 0.5, 0.2, 0.2), { font: '64px "Head"', border: "#2a6fdb" });
      });
    },
  };
}

/** Thumbnail frame: the whole yakhchal site, wide (end of the name line). */
export const THUMB = {
  at: 60.2,
  lines: [
    { text: "Fridge இல்லாம", kind: "ink", size: 104 },
    { text: "பாலைவனத்துல <em>ஐஸ்!</em>", kind: "banner", size: 92 },
    { text: "வாங்க <em>பாக்கலாம்</em>", kind: "banner", size: 72, y: 0, color: "#0b1d4a", stroke: "#030a1f", tilt: 0.025 },
  ],
};

export const SCENES = {
  hook: (c, tl) => hero(c, tl, "start"),
  outro: (c, tl) => hero(c, tl, "end"),
  intro,
  melt,
  qanat,
  pools: poolsScene,
  cut,
  store: (c, tl) => section(c, tl, "store"),
  summer: (c, tl) => section(c, tl, "summer"),
  name: nameScene,
};
