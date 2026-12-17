/**
 * Ulagam Ippo 34 "Stepwell Chand Baori": why an ancient well in Rajasthan has about 3,500 steps.
 * Build-it story: dig a well in dry land → it fills in the rains, but in summer the water drops far
 * down → a rope and bucket is hard work → dig it wide and put steps down to the water → on three sides,
 * zigzag → a pillared pavilion on the fourth → an upside-down pyramid → walk down to the water at any
 * level → the bottom is 5–6 °C cooler (said) → Abhaneri, over 1,000 years old, 13 levels, ~30 m deep
 * (a ten-storey building fits) → name: stepwell, Chand Baori.
 *
 * One stepwell model is built from code: 13 terraces (stacked square rings), ~2,000 little steps in an
 * InstancedMesh (zigzag flights on every riser of three sides), a pillared pavilion on the fourth side,
 * water in the tank. People: Quaternius CC0 (kit/people.js).
 */
import { THREE, V3, ui, camera, W, H, clamp01, ease, lerp, k, win, fract, hash, sky, lights, box, dots, setDot, sprites, setSprite, glide, tex, blotch } from "/core.js";
import { loadPeople, person, SKIN } from "/kit/people.js";
import { cross, tick, arrow, sparkles, nameTag } from "/kit/icons.js";

export async function preload() {
  await loadPeople(["Casual_Female", "Casual_Male", "Worker_Male"]);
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
const MAT = {};
function mats() {
  if (MAT.stone) return MAT;
  const sTex = tex(512, (g, s, r) => blotch(g, s, r, "#b8824e", [[50, 46, ["#a87444", "#c48e5a", "#b07a48", "#c99660"], 0.5]], [[9000, 1.5, ["#6e4a2c", "#e2c098", "#8a6038"], 0.5]]), { repeat: [3, 3], seed: 341 });
  MAT.stone = std(0xffffff, { map: sTex, roughness: 0.8 });
  MAT.step = std(0xf0c47e, { roughness: 0.7 });
  MAT.tread = std(0xffffff, { map: sTex, color: 0xffe2b8, roughness: 0.8 });
  MAT.dark = std(0x6a3e22, { roughness: 0.85 });
  MAT.pav = std(0xf2cf96, { roughness: 0.65 });
  MAT.sand = std(0xffffff, { map: tex(512, (g, s, r) => blotch(g, s, r, "#d9a462", [[40, 60, ["#cc9656", "#e4b274", "#d29c5c", "#b9a05a"], 0.5]], [[6000, 1.3, ["#9a6e3e", "#f2d29e"], 0.4]]), { repeat: [24, 24], seed: 342 }), roughness: 0.95 });
  MAT.earth = std(0xffffff, { map: tex(512, (g, s, r) => {
    blotch(g, s, r, "#b07a4a", [[30, 40, ["#a06a3e", "#c08a58"], 0.5]], [[4000, 1.4, ["#6a4428", "#d8a878"], 0.5]]);
    for (let i = 0; i < 9; i++) {
      g.globalAlpha = 0.35;
      g.fillStyle = i % 2 ? "#8e5a34" : "#cf9a64";
      g.fillRect(0, (i * s) / 9 + r() * 10, s, 10 + r() * 18);
    }
    g.globalAlpha = 1;
  }, { repeat: [1, 1], seed: 343 }), roughness: 0.95 });
  MAT.fill = std(0xc8945e, { roughness: 0.95 });
  MAT.hole = new THREE.MeshBasicMaterial({ color: 0x2a1a10 });
  MAT.water = std(0x2f9be0, { roughness: 0.12, metalness: 0.05, emissive: 0x0a3a66, emissiveIntensity: 0.25 });
  MAT.rope = std(0xa8783e, { roughness: 0.9 });
  MAT.bucket = std(0xc9822e, { roughness: 0.35, metalness: 0.5 });
  MAT.pot = std(0xc4572a, { roughness: 0.6 });
  MAT.bush = std(0x8a9a3a, { roughness: 0.9 });
  MAT.dry = std(0xa07a44, { roughness: 0.9 });
  MAT.trunk = std(0x7a5a3a, { roughness: 0.9 });
  MAT.leaf = std(0x6aa83e, { roughness: 0.8 });
  MAT.house = std(0xf2dcb8, { roughness: 0.8 });
  MAT.roof = std(0xc4683a, { roughness: 0.7 });
  MAT.bldg = std(0x8fc0ea, { roughness: 0.5 });
  MAT.bldgWin = std(0x2a4f7a, { roughness: 0.3 });
  MAT.sun = new THREE.MeshBasicMaterial({ color: 0xffe066 });
  MAT.cloud = std(0xffffff, { roughness: 1 });
  MAT.rain = std(0x6fc3ff, { roughness: 0.2, transparent: true, opacity: 0.8 });
  MAT.cool = new THREE.SpriteMaterial({ color: 0x8fd6ff, transparent: true, opacity: 0.5, depthWrite: false });
  return MAT;
}

// ───────────── the stepwell model ─────────────
const N = 13; // levels
const LH = 0.6; // level height
const A = 5.5; // half-width of the top opening (step sides)
const D = 0.31; // each level steps in by this much
const rAt = (i) => A - (i + 1) * D; // opening half-width of layer i
const RB = rAt(N - 1); // the tank's half-width (≈1.47)
const RP = RB; // the pavilion facade (+z side) stands at z = RP
const O = A + 0.6; // outer edge of the layer rings
const DEPTH = N * LH;
const NS = 6; // little steps per flight
const SW = 0.09; // little step width along the face
const SP = D * 0.62; // how far the little steps stick out

/**
 * The whole stepwell at the origin (rim at y = 0). Returns { group, steps (InstancedMesh), inst (per-step
 * data), water, setWater(y), reveal(fn), pav (pavilion group, origin at the tank floor), floorY }.
 */
function stepwell(scene, { ground = true } = {}) {
  const M = mats();
  const g = new THREE.Group();
  // Ground with a square hole (the rim of the layer rings fills the rest).
  if (ground) {
    const sh = new THREE.Shape([new THREE.Vector2(-120, -120), new THREE.Vector2(120, -120), new THREE.Vector2(120, 120), new THREE.Vector2(-120, 120)]);
    sh.holes.push(new THREE.Path([new THREE.Vector2(-O, -O), new THREE.Vector2(-O, O), new THREE.Vector2(O, O), new THREE.Vector2(O, -O)]));
    const gr = mesh(new THREE.ShapeGeometry(sh), M.sand, false);
    gr.rotation.x = -Math.PI / 2;
    gr.receiveShadow = true;
    g.add(gr);
  }
  // Terraces: layer i is a square ring from y = -(i+1)·LH to -i·LH, open in the middle.
  const B = (w, h, d, m, x, y, z) => {
    const o = mesh(new THREE.BoxGeometry(w, h, d), m);
    o.position.set(x, y, z);
    g.add(o);
    return o;
  };
  for (let i = 0; i < N; i++) {
    const r = rAt(i), yc = -(i + 0.5) * LH;
    B(2 * O, LH, O - r, M.stone, 0, yc, -(O + r) / 2); // back (-z)
    B(2 * O, LH, O - RP, M.stone, 0, yc, (O + RP) / 2); // front (+z, the pavilion side)
    B(O - r, LH, r + RP, M.stone, (O + r) / 2, yc, (RP - r) / 2); // right
    B(O - r, LH, r + RP, M.stone, -(O + r) / 2, yc, (RP - r) / 2); // left
    // A lighter edge strip on each tread (reads the terraces from far away).
    if (i < N - 1) {
      const r2 = rAt(i + 1), ty = -(i + 1) * LH + 0.012;
      const s1 = B(2 * r, 0.025, D, M.tread, 0, ty, -(r + r2) / 2);
      const s2 = B(D, 0.025, r + RP, M.tread, (r + r2) / 2, ty, (RP - r) / 2);
      const s3 = B(D, 0.025, r + RP, M.tread, -(r + r2) / 2, ty, (RP - r) / 2);
      for (const s of [s1, s2, s3]) s.castShadow = false;
    }
  }
  // Tank floor.
  B(2 * O, 0.4, 2 * O, M.stone, 0, -DEPTH - 0.2, 0);
  // Little steps: zigzag flights (pairs going up left and right) on every riser of three sides.
  const inst = [];
  const faces = (i) => {
    const r = rAt(i), m = SP + 0.02;
    return [
      { f: 0, a: new V3(-r + m, 0, -r), dir: new V3(1, 0, 0), n: new V3(0, 0, 1), len: 2 * r - 2 * m }, // back
      { f: 1, a: new V3(-r, 0, -r + m), dir: new V3(0, 0, 1), n: new V3(1, 0, 0), len: r + RP - m - 0.05 }, // left wall faces +x
      { f: 2, a: new V3(r, 0, -r + m), dir: new V3(0, 0, 1), n: new V3(-1, 0, 0), len: r + RP - m - 0.05 }, // right wall faces -x
    ];
  };
  const P = 2 * NS * SW;
  for (let i = 0; i < N; i++) {
    const yb = -(i + 1) * LH;
    for (const F of faces(i)) {
      const pairs = Math.floor(F.len / P);
      const off = (F.len - pairs * P) / 2;
      for (let pI = 0; pI < pairs; pI++) {
        for (let side = 0; side < 2; side++)
          for (let j = 0; j < NS; j++) {
            const u = off + pI * P + (side === 0 ? (j + 0.5) * SW : P - (j + 0.5) * SW);
            const hgt = ((j + 1) * LH) / NS;
            const c = F.a.clone().addScaledVector(F.dir, u).addScaledVector(F.n, SP / 2);
            c.y = yb + hgt / 2;
            const along = F.f === 0;
            inst.push({ f: F.f, i, p: c, s: new V3(along ? SW * 0.98 : SP, hgt, along ? SP : SW * 0.98) });
          }
      }
    }
  }
  const steps = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), M.step, inst.length);
  steps.castShadow = steps.receiveShadow = true;
  steps.frustumCulled = false;
  g.add(steps);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new V3();
  const reveal = (fn = null) => {
    inst.forEach((d, n) => {
      const a = fn ? fn(d) : 1;
      if (a < 0.01) {
        m4.compose(new V3(0, -99, 0), q, sc.set(0.0001, 0.0001, 0.0001));
      } else {
        sc.copy(d.s);
        sc.y *= a;
        const p = d.p.clone();
        p.y = p.y - d.s.y / 2 + (d.s.y * a) / 2;
        m4.compose(p, q, sc);
      }
      steps.setMatrixAt(n, m4);
    });
    steps.instanceMatrix.needsUpdate = true;
  };
  reveal();
  // Water in the tank: a box whose top is the water level (its sides hide in the walls).
  const water = mesh(new THREE.BoxGeometry(1, 1, 1), M.water, false);
  water.receiveShadow = true;
  g.add(water);
  const setWater = (y) => {
    const i = Math.min(N - 1, Math.max(0, Math.floor(-y / LH)));
    const r = rAt(i) - 0.002;
    const h = Math.max(0.01, y + DEPTH);
    water.scale.set(2 * r, h, r + RP - 0.004);
    water.position.set(0, -DEPTH + h / 2, (RP - r) / 2);
  };
  setWater(-DEPTH + 0.5);
  // The pavilion on the +z side: three galleries of pillars, one above the other, facing the steps.
  const pav = new THREE.Group();
  const PB = (w, h, d, m, x, y, z) => {
    const o = mesh(new THREE.BoxGeometry(w, h, d), m);
    o.position.set(x, y, z);
    pav.add(o);
  };
  const GW = 2 * RB - 0.1, GH = DEPTH / 3;
  for (let s = 0; s < 3; s++) {
    const y0 = s * GH;
    PB(GW, GH - 0.25, 0.06, M.dark, 0, y0 + GH / 2, -0.03);
    PB(GW + 0.2, 0.16, 0.5, M.pav, 0, y0 + GH - 0.08, -0.25);
    PB(GW + 0.3, 0.1, 0.6, M.pav, 0, y0 + GH + 0.01, -0.3);
    for (let j = 0; j < 5; j++) PB(0.15, GH - 0.26, 0.15, M.pav, -GW / 2 + 0.12 + (j * (GW - 0.24)) / 4, y0 + (GH - 0.26) / 2, -0.35);
    PB(0.5, 0.65, 0.05, M.pav, 0, y0 + GH * 0.45, -0.07); // a little shrine niche
  }
  pav.position.set(0, -DEPTH, RP);
  g.add(pav);
  // A low parapet round the rim (three step sides).
  for (const [w, d, x, z] of [[2 * O, 0.25, 0, -O + 0.12], [0.25, O + RP, O - 0.12, (RP - O) / 2], [0.25, O + RP, -O + 0.12, (RP - O) / 2]]) B(w, 0.35, d, M.stone, x, 0.175, z);
  scene.add(g);
  return { group: g, steps, inst, reveal, water, setWater, pav };
}

/** The sky and the warm desert light; ground beyond the well (shrubs, trees, a few houses). */
function desert(scene, { target = [0, -3, -1], bx = 9, sun = [12, 16, 9], props = true } = {}) {
  const M = mats();
  scene.background = sky("#3a8ff0", "#d8efff");
  scene.fog = new THREE.Fog(0xcfe8ff, 80, 230);
  lights(scene, { sun, target, color: 0xfff0d6, power: 2.3, hemi: [0xeaf5ff, 0x8a6a48, 0.8], box: bx, env: 0.45 });
  if (!props) return;
  // Shrubs and trees round about (khejri-like: round green crowns).
  for (let i = 0; i < 26; i++) {
    const a = hash(i, 1) * Math.PI * 2, r = 9 + hash(i, 2) * 22;
    const x = Math.cos(a) * r, z = Math.sin(a) * r;
    if (i % 3 === 0) {
      const tr = mesh(new THREE.CylinderGeometry(0.12, 0.16, 1.4, 8), M.trunk);
      tr.position.set(x, 0.7, z);
      scene.add(tr);
      const cr = mesh(new THREE.SphereGeometry(1.0 + hash(i, 3) * 0.5, 18, 12), M.leaf);
      cr.scale.y = 0.6;
      cr.position.set(x, 1.7, z);
      scene.add(cr);
    } else {
      const b = mesh(new THREE.SphereGeometry(0.35 + hash(i, 4) * 0.35, 14, 10), i % 2 ? M.bush : M.dry, false);
      b.scale.y = 0.6;
      b.position.set(x, 0.15, z);
      scene.add(b);
    }
  }
}
/** Flat-roofed village houses at given spots. */
function houses(scene, spots) {
  const M = mats();
  for (const [x, z, s, ry] of spots) {
    const h = mesh(new THREE.BoxGeometry(2.2 * s, 1.6 * s, 1.8 * s), M.house);
    h.position.set(x, 0.8 * s, z);
    h.rotation.y = ry;
    scene.add(h);
    const r = mesh(new THREE.BoxGeometry(2.4 * s, 0.16 * s, 2.0 * s), M.roof);
    r.position.set(x, 1.65 * s, z);
    r.rotation.y = ry;
    scene.add(r);
    const d = mesh(new THREE.BoxGeometry(0.5 * s, 0.9 * s, 0.05), M.dark, false);
    d.position.set(x + Math.sin(ry) * 0.92 * s, 0.45 * s, z + Math.cos(ry) * 0.92 * s);
    d.rotation.y = ry;
    scene.add(d);
  }
}
/** A woman carrying a clay pot (Walk_Carry) — a pot in front of her. */
function potCarrier(scene, colors, height = 0.85) {
  const M = mats();
  const p = person("Casual_Female", { height, colors });
  const pot = mesh(new THREE.SphereGeometry(0.13 * height, 16, 12), M.pot);
  pot.position.set(0, 0.62 * height, 0.28 * height);
  pot.scale.y = 0.85;
  p.group.add(pot);
  scene.add(p.group);
  return p;
}
/** A big number (Pop font) with a Tamil line under it. */
function bigNum(X, text, x, y, a, size = 150, sub = "", subColor = "#ffd23c") {
  if (a <= 0.003) return;
  X.save();
  X.globalAlpha = Math.min(1, a * 1.4);
  X.textAlign = "center";
  X.lineJoin = "round";
  X.font = `${size}px "Pop"`;
  X.lineWidth = 18;
  X.strokeStyle = "#14213d";
  X.strokeText(text, x, y);
  X.fillStyle = "#ffffff";
  X.fillText(text, x, y);
  if (sub) {
    X.font = '64px "Head"';
    X.lineWidth = 14;
    X.strokeText(sub, x, y + 90);
    X.fillStyle = subColor;
    X.fillText(sub, x, y + 90);
  }
  X.restore();
}
/** A 2D sun with rays. */
function sun2d(X, x, y, r, a, t) {
  if (a <= 0.003) return;
  X.save();
  X.globalAlpha = Math.min(1, a * 1.4);
  X.translate(x, y);
  X.rotate(t * 0.4);
  X.fillStyle = "#ffb703";
  for (let i = 0; i < 12; i++) {
    X.rotate(Math.PI / 6);
    X.beginPath();
    X.moveTo(r * 1.15, -r * 0.14);
    X.lineTo(r * 1.65, 0);
    X.lineTo(r * 1.15, r * 0.14);
    X.fill();
  }
  X.beginPath();
  X.arc(0, 0, r, 0, 7);
  X.fillStyle = "#ffd23c";
  X.fill();
  X.lineWidth = 8;
  X.strokeStyle = "#ffffff";
  X.stroke();
  X.restore();
}
/** A dashed line between two screen points. */
function dash(X, a, b, alpha, color = "#ffd23c", w = 10) {
  if (alpha <= 0.003) return;
  X.save();
  X.globalAlpha = alpha;
  X.setLineDash([26, 18]);
  X.lineCap = "round";
  X.lineWidth = w + 8;
  X.strokeStyle = "#14213d";
  X.beginPath();
  X.moveTo(a.x, a.y);
  X.lineTo(b.x, b.y);
  X.stroke();
  X.lineWidth = w;
  X.strokeStyle = color;
  X.stroke();
  X.restore();
}

// ───────────── 1 + 16. hook / outro: from high above, down into the well to the zigzag steps ─────────────
function hero(c, tl, mode) {
  const scene = new THREE.Scene();
  desert(scene);
  const sw = stepwell(scene);
  sw.setWater(-DEPTH + 0.9);
  // People on the steps with pots.
  const ppl = [
    { p: potCarrier(scene, { Skin: SKIN.wheat, Shirt: 0xe2456a, Pants: 0xf2c14a, Hair: 0x1a1210 }), lv: 6, x: -1.6, f: 0 },
    { p: potCarrier(scene, { Skin: SKIN.brown, Shirt: 0x2f9be8, Pants: 0xff7a1a, Hair: 0x1a1210 }), lv: 9, x: 0.9, f: 0 },
  ];
  for (const q of ppl) {
    const r = rAt(q.lv - 1);
    q.p.group.position.set(q.x, -q.lv * LH, -r + D * 0.75);
    q.p.group.rotation.y = 0;
  }
  const t0 = mode === "end" ? c.s(0) - 0.15 : 0;
  const keys = [
    { t: t0, p: [0, 15, 21], l: [0, -4.4, -4.2] },
    { t: at(c, 0, 0.5), p: [0, 5.0, 0.7], l: [0, -3.8, -3.6] },
    { t: c.e(0) + 0.4, p: [0, -2.0, 0.7], l: [0, -4.4, -4.6] },
  ];
  return {
    scene,
    update(t) {
      glide(keys, t, 42);
      ppl.forEach((q, i) => q.p.blend([["Walk_Carry", 0.3 + i * 0.2, 0.7], ["Idle", t + i, 0.3]]));
      const a = win(t, at(c, 0, 0.55), c.e(0) + 0.8, 0.2, 0.3);
      if (a < 0.003) return;
      ui.draw.push((X, tt) => {
        bigNum(X, "3,500", 540, 420, a, 150, "படிக்கட்டு");
        sparkles(X, 540, 380, 220, a, tt, 8, 3);
      });
    },
  };
}

// ───────────── 2–3. dig: dry Rajasthan land, a small well dug, hot sun ─────────────
function dig(c) {
  const M = mats();
  const scene = new THREE.Scene();
  desert(scene, { target: [0, 0.5, 0], bx: 4, sun: [5, 8, 4] });
  const gr = mesh(new THREE.PlaneGeometry(240, 240), M.sand, false);
  gr.rotation.x = -Math.PI / 2;
  gr.receiveShadow = true;
  scene.add(gr);
  // The hole (dark square, growing) and its earth mound.
  const hole = mesh(new THREE.PlaneGeometry(1, 1), M.hole, false);
  hole.rotation.x = -Math.PI / 2;
  hole.position.y = 0.01;
  scene.add(hole);
  const rim = [];
  for (let s = 0; s < 4; s++) {
    const b = mesh(new THREE.BoxGeometry(1, 0.12, 0.12), M.stone);
    rim.push(b);
    scene.add(b);
  }
  const mound = mesh(new THREE.ConeGeometry(0.9, 0.7, 20), M.fill);
  mound.position.set(-1.6, 0, -0.6);
  scene.add(mound);
  const digger = person("Worker_Male", { height: 1.0, colors: { Skin: SKIN.brown, Vest: 0xff8a1f, Hat: 0xffffff, Shirt: 0xf3efe6, Pants: 0x8a3b2a } });
  digger.group.position.set(0.95, 0, 0.5);
  digger.group.rotation.y = -2.2;
  scene.add(digger.group);
  const tool = mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.6, 8), M.trunk);
  scene.add(tool);
  // Dry bushes and a few houses close by.
  houses(scene, [[-5, -6, 1, 0.3], [4.5, -8, 1.1, -0.4], [-9, -12, 1.2, 0.1]]);
  const sunBall = new THREE.Mesh(new THREE.SphereGeometry(1.6, 24, 16), M.sun);
  sunBall.position.set(6, 16, -40);
  scene.add(sunBall);
  const tD0 = at(c, 0, 0.3), tD1 = at(c, 0, 0.85);
  const keys = [
    { t: c.s(0) - 0.4, p: [3.2, 3.4, 6.2], l: [0, 0.4, 0] },
    { t: c.e(0), p: [2.4, 2.8, 5.0], l: [0, 0.4, 0] },
    { t: c.e(1) + 0.5, p: [-1.0, 2.0, 6.8], l: [0.6, 2.2, -4] },
  ];
  return {
    scene,
    update(t) {
      glide(keys, t, 40);
      const d = k(t, tD0, tD1);
      const s = 0.05 + d * 1.05;
      hole.scale.set(s, s, 1);
      hole.visible = d > 0.01;
      rim.forEach((b, i) => {
        b.visible = d > 0.98;
        const h = s / 2 + 0.06;
        b.scale.x = s + 0.24;
        b.position.set(i < 2 ? 0 : (i === 2 ? h : -h), 0.06, i < 2 ? (i === 0 ? h : -h) : 0);
        b.rotation.y = i < 2 ? 0 : Math.PI / 2;
      });
      mound.scale.setScalar(Math.max(0.01, d));
      mound.position.y = 0.35 * d;
      const dg = t > tD0 - 0.3 && t < tD1 + 0.2;
      const d0 = digger.duration("Punch") || 1;
      if (dg) digger.blend([["Punch", fract((t - tD0) / 0.7) * d0, 0.85], ["Idle", t, 0.15]]);
      else digger.pose("Idle", t);
      tool.position.set(0.6, 0.35, 0.25);
      tool.rotation.set(0.6, 0, 0.8 + (dg ? Math.sin(t * 9) * 0.4 : 0));
      tool.visible = dg;
      // Line 3: sun + labels.
      const l3 = win(t, c.s(1), c.e(1) + 0.5, 0.25, 0.2);
      ui.label("well", "கிணறு", new V3(0, 0.05, 0), win(t, tD1, c.e(0) + 0.3, 0.25, 0.2), "good");
      ui.label("rain", "மழை கம்மி", new V3(-2.2, 2.6, -4), win(t, at(c, 1, 0.3), c.e(1) + 0.5, 0.25, 0.2), "cool");
      ui.label("hot", "வெயில் ஜாஸ்தி", new V3(2.6, 1.5, -4), win(t, at(c, 1, 0.55), c.e(1) + 0.5, 0.25, 0.2), "hot");
      ui.draw.push((X, tt) => {
        sun2d(X, 780, 330, 90, l3, tt);
        sparkles(X, screen(new V3(0, 0, 0)).x, screen(new V3(0, 0, 0)).y, 120, win(t, tD1 - 0.05, tD1 + 0.9, 0.1, 0.4), tt, 7, 2);
        // Heat shimmer lines over the ground.
        if (l3 > 0.01) {
          X.save();
          X.globalAlpha = l3 * 0.8;
          X.strokeStyle = "#ffffff";
          X.lineWidth = 7;
          X.lineCap = "round";
          for (let i = 0; i < 4; i++) {
            const x = 220 + i * 200, y = 1180 - ((tt * 60 + i * 50) % 120);
            X.beginPath();
            for (let j = 0; j <= 20; j++) X.lineTo(x + Math.sin(j * 0.6 + tt * 4) * 12, y - j * 7);
            X.stroke();
          }
          X.restore();
        }
      });
    },
  };
}

// ───────────── 4–5. season: the well cut open; rain fills it, summer drops it, a long rope ─────────────
function season(c) {
  const M = mats();
  const scene = new THREE.Scene();
  desert(scene, { target: [0, -3, 0], bx: 6, sun: [4, 10, 8], props: false });
  // Cutaway block of earth with a shaft (front removed).
  const SH = 0.55, DP = 7.8, BW = 10;
  const blk = (w, h, d, x, y, z, m = M.earth) => box(w, h, d, m, x, y, z, scene);
  const sideW = BW / 2 - SH;
  blk(sideW, DP, 2, -(SH + sideW / 2), -DP / 2, 0); // left of the shaft
  blk(sideW, DP, 2, SH + sideW / 2, -DP / 2, 0); // right
  blk(2 * SH, DP, 1 - SH, 0, -DP / 2, -(SH + 1) / 2); // behind the shaft (the front part is cut away)
  blk(BW, 8, 2, 0, -DP - 4, 0);
  // Ground beyond, and a rim of stones round the top.
  const gr = mesh(new THREE.PlaneGeometry(240, 240), M.sand, false);
  gr.rotation.x = -Math.PI / 2;
  gr.position.set(0, 0, -121);
  gr.receiveShadow = true;
  scene.add(gr);
  for (const x of [-SH - 0.25, SH + 0.25]) box(0.5, 0.25, 1.0, M.stone, x, 0.125, 0, scene);
  // Water in the shaft.
  const water = mesh(new THREE.BoxGeometry(2 * SH, 1, 2 * SH - 0.02), M.water, false);
  scene.add(water);
  // Rain drops and clouds; a pulley frame, a rope and a bucket.
  const rain = dots(scene, 60, M.rain, 0.04, 8);
  rain.castShadow = false;
  const clouds = new THREE.Group();
  for (let i = 0; i < 5; i++) {
    const b = mesh(new THREE.SphereGeometry(0.7 + hash(i, 2) * 0.4, 18, 12), M.cloud, false);
    b.position.set(-1.6 + i * 0.8, 2.3 + hash(i, 3) * 0.3, -0.5);
    b.scale.y = 0.7;
    clouds.add(b);
  }
  scene.add(clouds);
  for (const x of [-SH - 0.15, SH + 0.15]) box(0.08, 1.5, 0.08, M.trunk, x, 0.75, 0, scene);
  box(2 * SH + 0.5, 0.08, 0.08, M.trunk, 0, 1.5, 0, scene);
  const rope = mesh(new THREE.CylinderGeometry(0.018, 0.018, 1, 8), M.rope, false);
  scene.add(rope);
  const bucket = mesh(new THREE.CylinderGeometry(0.17, 0.13, 0.26, 18), M.bucket);
  scene.add(bucket);
  const pul = person("Casual_Male", { height: 1.0, colors: { Skin: SKIN.brown, Shirt: 0xf2c14a, Pants: 0x24324f, Hair: 0x1a1210 } });
  pul.group.position.set(SH + 0.75, 0, 0.25);
  pul.group.rotation.y = -Math.PI / 2;
  scene.add(pul.group);
  const tUp0 = at(c, 0, 0.12), tUp1 = at(c, 0, 0.42), tDn0 = at(c, 0, 0.58), tDn1 = at(c, 0, 0.95);
  const tB0 = c.s(1), tB1 = at(c, 1, 0.42), tB2 = at(c, 1, 0.8);
  const LOW = -DP + 0.6;
  const keys = [
    { t: c.s(0) - 0.4, p: [1.6, -2.6, 19.8], l: [0, -4.1, 0] },
    { t: c.e(0), p: [0.8, -3.0, 19.4], l: [0, -4.2, 0] },
    { t: c.e(1) + 0.5, p: [-0.8, -2.8, 19.2], l: [0, -4.15, 0] },
  ];
  return {
    scene,
    update(t) {
      glide(keys, t, 40);
      // Water: rises in the rain, falls in the summer.
      const lvl = t < tDn0 ? lerp(LOW - 1.2, -0.9, k(t, tUp0, tUp1)) : lerp(-0.9, LOW, k(t, tDn0, tDn1));
      const h = lvl + DP;
      water.scale.y = Math.max(0.01, h);
      water.position.set(0, -DP + h / 2, 0);
      const raining = win(t, c.s(0) - 0.2, at(c, 0, 0.5), 0.2, 0.3);
      clouds.visible = raining > 0.02;
      clouds.position.x = (1 - raining) * -1.5;
      for (let i = 0; i < 60; i++) {
        if (raining < 0.02) {
          setDot(rain, i, 0, -99, 0, 0.0001);
          continue;
        }
        const u = fract(t * 1.4 + hash(i, 5));
        setDot(rain, i, -2 + hash(i, 6) * 4, 2.0 - u * 3.0, -0.4 + hash(i, 7) * 0.8, 1, 2.2, 1);
      }
      rain.instanceMatrix.needsUpdate = true;
      // The bucket: down the rope to the water, then back up a bit (hard work).
      const bd = t < tB1 ? k(t, tB0, tB1) : 1 - 0.35 * k(t, tB1 + 0.2, tB2);
      const by = lerp(1.2, LOW + 0.15, bd);
      bucket.position.set(0, by, 0);
      bucket.visible = t > tB0 - 0.5;
      rope.visible = bucket.visible;
      rope.scale.y = Math.max(0.01, 1.5 - by);
      rope.position.set(0, (1.5 + by) / 2, 0);
      const pull = t > tB1 + 0.1 ? 1 : 0;
      pul.blend(pull ? [["Walk_Carry", (t - tB1) * 1.2, 0.6], ["Idle", t, 0.4]] : [["Idle", t, 1]]);
      ui.label("rainy", "மழைக்காலம்", new V3(0, -0.7, 0.5), win(t, tUp1 - 0.2, tDn0, 0.25, 0.2), "cool");
      ui.label("sum", "வெயில் காலம்", new V3(0, LOW + 0.3, 0.5), win(t, tDn1 - 0.2, c.e(0) + 0.3, 0.25, 0.2), "hot");
      ui.label("deep", "ரொம்ப ஆழம்!", new V3(-SH - 0.6, -DP / 2, 1.0), win(t, at(c, 1, 0.5), c.e(1) + 0.4, 0.25, 0.2), "hot");
      ui.draw.push((X, tt) => {
        sun2d(X, 860, 250, 70, win(t, tDn0 - 0.3, c.e(1) + 0.4, 0.3, 0.2), tt);
        // Line 5: a depth arrow beside the shaft, and a cross.
        const da = win(t, at(c, 1, 0.3), c.e(1) + 0.4, 0.25, 0.2);
        if (da > 0.01) {
          const a = screen(new V3(-SH - 0.6, 0, 1.0)), b = screen(new V3(-SH - 0.6, LOW, 1.0));
          X.save();
          X.globalAlpha = da;
          X.strokeStyle = "#ef3b2c";
          X.lineWidth = 10;
          X.beginPath();
          X.moveTo(a.x, a.y);
          X.lineTo(b.x, b.y - 30);
          X.stroke();
          X.restore();
          arrow(X, b.x, b.y - 60, Math.PI / 2, 60, da, "#ef3b2c", 26);
        }
        cross(X, 540, 420, 150, win(t, at(c, 1, 0.84), c.e(1) + 0.4, 0.15, 0.2));
      });
    },
  };
}

// ───────────── 6–8. steps: dig it wide → steps on the back → on three sides → the pavilion ─────────────
function stepsScene(c) {
  const M = mats();
  const scene = new THREE.Scene();
  desert(scene);
  const sw = stepwell(scene);
  sw.setWater(-DEPTH + 0.7);
  // Earth that fills the pit at first; its top sinks as we "dig it wide".
  const fill = mesh(new THREE.BoxGeometry(2 * A, 1, A + RP), M.fill, false);
  fill.receiveShadow = true;
  scene.add(fill);
  const shaft = mesh(new THREE.PlaneGeometry(1.1, 1.1), M.hole, false);
  shaft.rotation.x = -Math.PI / 2;
  scene.add(shaft);
  const tF0 = at(c, 0, 0.08), tF1 = at(c, 0, 0.5);
  const tS0 = at(c, 0, 0.55), tS1 = at(c, 0, 0.92);
  const tW0 = at(c, 1, 0.25), tW1 = at(c, 1, 0.7);
  const tP0 = at(c, 2, 0.2), tP1 = at(c, 2, 0.62);
  const keys = [
    { t: c.s(0) - 0.4, p: [0, 15, 23], l: [0, -3.2, -1.3] },
    { t: c.e(0), p: [3, 14, 22], l: [0, -3.4, -1.3] },
    { t: c.e(1), p: [15, 13, 15], l: [0, -3.4, -1] },
    { t: at(c, 2, 0.45), p: [6, 11, -17], l: [0, -3.8, 0.6] },
    { t: c.e(2) + 0.5, p: [3, 9, -15.5], l: [0, -4.0, 0.8] },
  ];
  return {
    scene,
    update(t) {
      glide(keys, t, 42);
      const f = k(t, tF0, tF1);
      const top = lerp(0.002, -DEPTH + 0.72, f);
      const h = top + DEPTH;
      fill.visible = f < 0.995;
      fill.scale.y = Math.max(0.01, h);
      fill.position.set(0, -DEPTH + h / 2, (RP - A) / 2);
      shaft.visible = f < 0.1;
      shaft.position.set(0, 0.006, 0);
      // Steps: back face top-down first, then the two sides; the pavilion rises last.
      const sb = (t - tS0) / (tS1 - tS0), ss = (t - tW0) / (tW1 - tW0);
      sw.reveal((d) => {
        const u = d.f === 0 ? sb : ss;
        return clamp01(u * (N + 2) - d.i);
      });
      const pv = k(t, tP0, tP1);
      sw.pav.scale.set(1, Math.max(0.001, pv), 1);
      sw.pav.visible = pv > 0.002;
      ui.label("wide", "அகலமா", new V3(0, 0.3, -A + 0.4), win(t, tF0 + 0.2, tS0, 0.25, 0.2));
      ui.label("st", "படிக்கட்டு", new V3(0, -2.4, -rAt(3)), win(t, at(c, 0, 0.7), c.e(0) + 0.3, 0.25, 0.2), "good");
      ui.label("pv", "தூண் மண்டபம்", new V3(0, -1.6, RP - 0.3), win(t, tP1 - 0.2, c.e(2) + 0.5, 0.25, 0.2), "cool");
      ui.draw.push((X, tt) => {
        // Line 7: "3" sides: a big number and arrows to the three walls.
        const a3 = win(t, at(c, 1, 0.2), c.e(1) + 0.3, 0.25, 0.2);
        bigNum(X, "3", 540, 380, a3, 160, "பக்கமும்");
        if (a3 > 0.01)
          for (const p of [new V3(0, -3.6, -rAt(5)), new V3(-rAt(5), -3.6, -0.5), new V3(rAt(5), -3.6, -0.5)]) {
            const s = screen(p);
            const dx = s.x - 540, dy = s.y - 560, l = Math.hypot(dx, dy) || 1;
            arrow(X, 540 + (dx / l) * 50, 560 + (dy / l) * 50, Math.atan2(dy, dx), Math.max(80, l - 110), a3, "#ff9f1c", 26);
          }
        sparkles(X, 540, 900, 300, win(t, tP1 - 0.1, tP1 + 1.0, 0.1, 0.4), tt, 9, 5);
      });
    },
  };
}

// ───────────── 9–10. pyramid: the upside-down pyramid; walk down to the water at any level ─────────────
function pyramid(c) {
  const scene = new THREE.Scene();
  desert(scene);
  const sw = stepwell(scene);
  const walker = potCarrier(scene, { Skin: SKIN.wheat, Shirt: 0xe2456a, Pants: 0xf2c14a, Hair: 0x1a1210 }, 0.9);
  const HIGH = -4 * LH + 0.15, LOWW = -DEPTH + 0.6;
  const tH = at(c, 1, 0.42), tL0 = at(c, 1, 0.45), tL1 = at(c, 1, 0.6);
  const levelOf = (t) => (t < c.s(1) ? 0 : t < tH ? 3.75 * k(t, c.s(1), tH) : 3.75 + 8.4 * k(t, tL1, at(c, 1, 0.96)));
  const keys = [
    { t: c.s(0) - 0.4, p: [-16, 11, 15], l: [0, -3.4, -1] },
    { t: c.e(0), p: [-8, 16, 20], l: [0, -3.6, -1.2] },
    { t: at(c, 1, 0.25), p: [-2.6, 3.4, 0.9], l: [0, -3.2, -3.6] },
    { t: c.e(1) + 0.5, p: [-2.2, -0.8, 0.9], l: [-0.2, -5.4, -3.2] },
  ];
  return {
    scene,
    update(t) {
      glide(keys, t, 42);
      const lv = levelOf(t);
      sw.setWater(t < tL0 ? HIGH : lerp(HIGH, LOWW, k(t, tL0, tL1)));
      // Walk down the back steps (one level = LH down, D in), zigzagging a little.
      const i = Math.floor(lv), f = lv - i;
      const y = -(i + ease(f)) * LH;
      const z = -A + 0.2 + (i + ease(f)) * D;
      const x = -1.2 + (i % 2 ? 1 - f : f) * 0.6;
      walker.group.position.set(x, y, z);
      walker.group.rotation.y = 0;
      const moving = (t > c.s(1) && t < tH) || (t > tL1 && t < at(c, 1, 0.96));
      walker.blend(moving ? [["Walk_Carry", t * 1.3, 1]] : [["Idle", t, 1]]);
      ui.label("hi", "தண்ணி மேல", new V3(1.0, HIGH + 0.1, -rAt(3) + 0.6), win(t, c.s(1), tL0, 0.25, 0.2), "cool");
      ui.label("lo", "தண்ணி அடியில", new V3(0.6, LOWW + 0.1, -0.5), win(t, tL1, c.e(1) + 0.4, 0.25, 0.2), "cool");
      ui.draw.push((X) => {
        // Line 9: the upside-down pyramid outline (a cut through the middle).
        const pa = win(t, at(c, 0, 0.3), c.e(0) + 0.3, 0.25, 0.2);
        const P1 = screen(new V3(-A, 0, -0.5)), P2 = screen(new V3(A, 0, -0.5));
        const P3 = screen(new V3(RB, -DEPTH, -0.5)), P4 = screen(new V3(-RB, -DEPTH, -0.5));
        dash(X, P1, P2, pa);
        dash(X, P2, P3, pa);
        dash(X, P3, P4, pa);
        dash(X, P4, P1, pa);
        tick(X, 540, 400, 130, win(t, at(c, 0, 0.7), c.e(0) + 0.3, 0.15, 0.2));
        tick(X, 540, 400, 120, win(t, tH, tL0, 0.15, 0.1));
        tick(X, 540, 400, 120, win(t, at(c, 1, 0.92), c.e(1) + 0.4, 0.15, 0.2));
      });
    },
  };
}

// ───────────── 11–12. cool: down at the bottom it is cooler ─────────────
function cool(c) {
  const scene = new THREE.Scene();
  desert(scene);
  const sw = stepwell(scene);
  sw.setWater(-DEPTH + 0.5);
  const sitter = person("Casual_Male", { height: 0.9, colors: { Skin: SKIN.brown, Shirt: 0x2fa36b, Pants: 0x24324f, Hair: 0x1a1210 } });
  sitter.group.position.set(0.3, -(N - 1) * LH, -rAt(N - 2) + 0.2);
  scene.add(sitter.group);
  const fan = sprites(scene, 14, { color: 0x9fdcff });
  const keys = [
    { t: c.s(0) - 0.4, p: [-1.5, 3.5, 1.0], l: [0, -2.6, -3.2] },
    { t: c.e(0), p: [-1.0, -3.0, 1.0], l: [0.2, -6.4, -2.2] },
    { t: c.e(1) + 0.5, p: [-0.7, -4.4, 0.9], l: [0.2, -6.6, -2.0] },
  ];
  return {
    scene,
    update(t) {
      glide(keys, t, 42);
      sitter.blend([["Victory", Math.min(1.2, Math.max(0, t - c.s(0) - 1.0)), 0.5], ["Idle", t, 0.5]]);
      // Cool air wisps near the bottom.
      fan.forEach((s, i) => {
        const u = fract(t * 0.25 + hash(i, 2));
        setSprite(s, -1.2 + hash(i, 3) * 2.4, -DEPTH + 0.6 + u * 2.2, -1.2 + hash(i, 4) * 2.2, 0.9 + u * 0.8, 0.35 * Math.sin(u * Math.PI) * k(t, c.s(0), at(c, 0, 0.6)));
      });
      ui.label("cool", "ஜில்லுனு", new V3(0.3, -(N - 1) * LH + 1.0, -rAt(N - 2) + 0.2), win(t, at(c, 0, 0.6), c.e(0) + 0.3, 0.25, 0.2), "cool");
      ui.draw.push((X, tt) => {
        // A thermometer on the left: hot at the top, cool at the bottom (needle falls as we go down).
        const ta = win(t, c.s(0) + 0.2, c.e(1) + 0.5, 0.3, 0.2);
        if (ta > 0.01) {
          const lvl = 1 - 0.55 * k(t, at(c, 0, 0.3), c.e(0));
          X.save();
          X.globalAlpha = ta;
          X.fillStyle = "#ffffff";
          X.strokeStyle = "#14213d";
          X.lineWidth = 8;
          X.beginPath();
          X.roundRect(120, 330, 70, 560, 35);
          X.fill();
          X.stroke();
          X.beginPath();
          X.arc(155, 930, 62, 0, 7);
          X.fill();
          X.stroke();
          const col = lvl > 0.7 ? "#ef3b2c" : "#2f9be8";
          X.fillStyle = col;
          X.beginPath();
          X.arc(155, 930, 46, 0, 7);
          X.fill();
          const top = 880 - lvl * 520;
          X.fillRect(137, top, 36, 930 - top);
          X.restore();
        }
        sun2d(X, 820, 300, 70, win(t, c.s(0), at(c, 0, 0.5), 0.25, 0.3), tt);
        bigNum(X, "5–6°C", 600, 420, win(t, at(c, 1, 0.35), c.e(1) + 0.5, 0.2, 0.2), 150, "குளுமை", "#8fd6ff");
      });
    },
  };
}

// ───────────── 13–14. place: Abhaneri from above; 13 levels, 30 m, a 10-storey building fits ─────────────
function place(c) {
  const M = mats();
  const scene = new THREE.Scene();
  desert(scene, { bx: 11 });
  const sw = stepwell(scene);
  sw.setWater(-DEPTH + 0.5);
  houses(scene, [[-11, -9, 1.3, 0.2], [-14, -3, 1.1, -0.3], [11, -10, 1.2, 0.4], [16, -3, 1.3, -0.2], [-9, -15, 1.1, 0.5], [4, -16, 1.2, 0.1]]);
  // A ten-storey toy building that comes down into the tank.
  const bld = new THREE.Group();
  const BH = DEPTH, FH = BH / 10;
  const core = mesh(new THREE.BoxGeometry(2.2, BH, 2.0), M.bldg);
  core.position.y = BH / 2;
  bld.add(core);
  for (let f = 0; f < 10; f++) {
    for (const s of [-1, 1]) {
      const w = mesh(new THREE.BoxGeometry(1.7, FH * 0.42, 0.04), M.bldgWin, false);
      w.position.set(0, f * FH + FH * 0.55, s * 1.01);
      bld.add(w);
    }
    const band = mesh(new THREE.BoxGeometry(2.26, 0.05, 2.06), M.house, false);
    band.position.y = f * FH;
    bld.add(band);
  }
  bld.position.set(0, -DEPTH, -0.35);
  scene.add(bld);
  const tB0 = at(c, 1, 0.45), tB1 = at(c, 1, 0.82);
  const keys = [
    { t: c.s(0) - 0.6, p: [-22, 24, 30], l: [0, -2.5, -1] },
    { t: c.e(0), p: [-12, 18, 24], l: [0, -3, -1] },
    { t: at(c, 1, 0.4), p: [7, 15, 17], l: [0, -3.4, -0.8] },
    { t: c.e(1) + 0.5, p: [9, 14, 17], l: [0, -3.4, -0.6] },
  ];
  return {
    scene,
    update(t) {
      glide(keys, t, 40);
      const b = k(t, tB0, tB1);
      bld.visible = t > tB0 - 0.1;
      bld.position.y = -DEPTH + (1 - b) * 14;
      ui.label("ab", "அபானேரி, ராஜஸ்தான்", new V3(0, -3, -1), win(t, c.s(0) + 0.2, c.e(0) + 0.2, 0.25, 0.2));
      ui.label("10", "10 மாடி", new V3(0, -DEPTH + BH + 0.3 + (1 - b) * 14, -0.35), win(t, tB1 - 0.1, c.e(1) + 0.4, 0.2, 0.2), "cool");
      ui.draw.push((X, tt) => {
        bigNum(X, "1,000+", 540, 400, win(t, at(c, 0, 0.55), c.e(0) + 0.2, 0.2, 0.2), 140, "வருஷம்");
        // Line 14: "13 levels" counts up, then the 30 m depth arrow.
        const n = Math.round(13 * k(t, c.s(1) + 0.1, at(c, 1, 0.3)));
        const la = win(t, c.s(1), c.e(1) + 0.5, 0.2, 0.2);
        bigNum(X, `${n} அடுக்கு`, 540, 330, la, 96);
        const da = win(t, at(c, 1, 0.3), c.e(1) + 0.5, 0.25, 0.2);
        if (da > 0.01) {
          const a = screen(new V3(-RB - 0.2, 0.05, -A)), z = screen(new V3(-RB - 0.2, -DEPTH, -RB));
          X.save();
          X.globalAlpha = da;
          X.strokeStyle = "#ffd23c";
          X.lineWidth = 12;
          X.beginPath();
          X.moveTo(a.x, a.y);
          X.lineTo(a.x, z.y);
          X.stroke();
          X.restore();
          arrow(X, a.x, a.y + 40, Math.PI / 2, 50, da, "#ffd23c", 22);
          bigNum(X, "~30 m", Math.max(200, Math.min(820, a.x - 150)), (a.y + z.y) / 2 + 30, da, 80);
        }
        sparkles(X, 540, 900, 260, win(t, tB1 - 0.05, tB1 + 1.0, 0.1, 0.4), tt, 9, 8);
      });
    },
  };
}

// ───────────── 15. name: the whole stepwell turning, the name tag ─────────────
function nameScene(c) {
  const scene = new THREE.Scene();
  desert(scene);
  const sw = stepwell(scene);
  sw.setWater(-DEPTH + 0.7);
  const p1 = potCarrier(scene, { Skin: SKIN.wheat, Shirt: 0xe2456a, Pants: 0xf2c14a, Hair: 0x1a1210 });
  p1.group.position.set(-1.3, -5 * LH, -rAt(4) + D * 0.75);
  const tName = at(c, 0, 0.5);
  const keys = [
    { t: c.s(0) - 0.5, p: [12, 15, 17], l: [-0.6, -4.4, -3.6] },
    { t: c.e(0) + 0.6, p: [3, 16, 21], l: [0, -4.4, -4.0] },
  ];
  return {
    scene,
    update(t) {
      glide(keys, t, 42);
      p1.blend([["Walk_Carry", 0.4, 0.7], ["Idle", t, 0.3]]);
      const a = win(t, tName, c.e(0) + 0.5, 0.2, 0.2);
      ui.label("sw", "படிக்கிணறு", new V3(0, -2.0, -rAt(2)), win(t, c.s(0) + 0.1, c.e(0) + 0.5, 0.25, 0.2), "good");
      ui.draw.push((X, tt) => {
        sparkles(X, 540, 900, 320, a, tt, 10, 31);
        nameTag(X, "சாந்த் பாவ்ரி", 540, 380, a);
      });
    },
  };
}

/** Thumbnail: the whole stepwell from above (name shot, no labels), title centred. */
export const THUMB = {
  at: 57.96,
  y: 130,
  lines: [
    { text: "3,500 <em>படிக்கட்டு</em>", kind: "ink", size: 120 },
    { text: "ஏன் இந்த <em>கிணறு?</em>", kind: "banner", size: 100 },
    { text: "வாங்க <em>பாக்கலாம்</em>", kind: "banner", size: 72, y: 0, color: "#0b1d4a", stroke: "#030a1f", tilt: 0.025 },
  ],
};

export const SCENES = {
  hook: (c, tl) => hero(c, tl, "start"),
  dig,
  season,
  steps: stepsScene,
  pyramid,
  cool,
  place,
  name: nameScene,
  outro: (c, tl) => hero(c, tl, "end"),
};
