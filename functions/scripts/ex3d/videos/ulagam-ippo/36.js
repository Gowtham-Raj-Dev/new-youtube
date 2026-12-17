/**
 * Ulagam Ippo 36 "Harappan Covered Drains": the covered brick street drains of the Indus cities (~4,500 years ago).
 * Build-it story: baked bricks of one size (1 : 2 : 4) → a straight street with houses → where does the used
 * water go? → on the street: puddles, smell, flies → a brick channel along the street → every house's
 * drain joins it → cover it with bricks and stone slabs → clean street → covers lift to clear a block →
 * pits where the dirt settles (researchers say) → the water flows out of town → Mohenjo-daro, Lothal,
 * Dholavira → "அப்பவே மூடின சாக்கடை" → loops back to the hook (the street's cut edge, water flowing under
 * the covers).
 *
 * The town is a toy diorama: a raised mud-brick platform (top y = 0) with its front edge at x = 4, the street
 * along x (z = 0), a drain channel on each side (inner z 0.85…1.15), houses beyond. Clear water only.
 */
import { THREE, V3, ui, camera, W, H, clamp01, ease, lerp, k, win, fract, hash, sky, lights, box, dots, setDot, glide } from "/core.js";
import { loadPeople, person, SKIN } from "/kit/people.js";
import { cross, tick, arrow, sparkles, nameTag } from "/kit/icons.js";

export async function preload() {
  await loadPeople(["Casual_Female", "Worker_Male"]);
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
function canvasTex(w, h, draw, repeat = [1, 1]) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  draw(c.getContext("2d"), w, h);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(...repeat);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}
/** Running-bond bricks (one canvas = 4 rows × 2 bricks), colour family `rgb`. */
function brickCanvas(g, w, h, [r, gg, b], mortar) {
  g.fillStyle = mortar;
  g.fillRect(0, 0, w, h);
  const rows = 4, bw = w / 2, bh = h / rows;
  for (let y = 0; y < rows; y++)
    for (let i = -1; i < 3; i++) {
      const x = i * bw + (y % 2) * (bw / 2);
      const v = hash(y * 7 + i, r) * 24 - 12;
      g.fillStyle = `rgb(${r + v},${gg + v * 0.7},${b + v * 0.5})`;
      g.fillRect(x + 3, y * bh + 3, bw - 6, bh - 6);
    }
}
const TEX = new Map();
/** A brick material whose texture repeats so one canvas ≈ 0.6 m × 0.3 m on a face of w × h metres. */
function brickMat(kind, w, h) {
  const key = `${kind}|${w.toFixed(2)}|${h.toFixed(2)}`;
  if (TEX.has(key)) return TEX.get(key);
  const base = kind === "burnt" ? [196, 98, 58] : kind === "mud" ? [201, 152, 102] : [214, 120, 72];
  const mortar = kind === "mud" ? "#e7cfa4" : "#ecd9b6";
  const t = canvasTex(256, 128, (g, cw, ch) => brickCanvas(g, cw, ch, base, mortar), [Math.max(1, w / 0.6), Math.max(1, h / 0.3)]);
  const m = std(0xffffff, { map: t, roughness: 0.85 });
  TEX.set(key, m);
  return m;
}
/** Flowing water: light streaks on blue; offset set per frame. */
let FLOW = null;
function flowTex() {
  if (FLOW) return FLOW;
  FLOW = canvasTex(256, 64, (g) => {
    g.fillStyle = "#45b4f2";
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
  });
  return FLOW;
}
const waterMat = (len) => {
  const t = flowTex().clone();
  t.needsUpdate = true;
  t.repeat.set(len / 0.6, 1);
  return std(0xffffff, { map: t, roughness: 0.12, metalness: 0.05, transparent: true, opacity: 0.92 });
};

let MAT = null;
function mats() {
  if (MAT) return MAT;
  MAT = {
    street: std(0xe0c08e, { roughness: 0.95 }),
    yard: std(0xe8cc9c, { roughness: 0.95 }),
    field: std(0x8cc46a, { roughness: 0.95 }),
    fieldDark: std(0x74b052, { roughness: 0.95 }),
    sand: std(0xecd3a4, { roughness: 0.95 }),
    roof: std(0xd2a374, { roughness: 0.9 }),
    door: std(0x6e4424, { roughness: 0.8 }),
    dark: std(0x3b2a20, { roughness: 0.9 }),
    slab: std(0xcfc6b5, { roughness: 0.85 }),
    clay: std(0xc8744a, { roughness: 0.8 }),
    puddle: std(0x8fb4c8, { roughness: 0.2, transparent: true, opacity: 0.85 }),
    fly: std(0x1c1c1c, { roughness: 0.6 }),
    silt: std(0xb08a5c, { roughness: 1 }),
    leaf: std(0x3f9a3a, { roughness: 0.8 }),
    trunk: std(0x8a5a32, { roughness: 0.9 }),
    hill: std(0x9fd07a, { roughness: 0.9 }),
    kiln: std(0xb86a40, { roughness: 0.85 }),
    glow: std(0xffa040, { emissive: 0xff6a10, emissiveIntensity: 1.1 }),
    basket: std(0xc9a25a, { roughness: 0.9 }),
    land: std(0xe9d3a0, { roughness: 0.95 }),
    landGreen: std(0xb7d98c, { roughness: 0.95 }),
    sea: std(0x4aa3e8, { roughness: 0.4, side: THREE.DoubleSide }),
    river: std(0x3d9be6, { roughness: 0.3 }),
    pin: std(0xe8261c, { roughness: 0.4 }),
    pinHead: std(0xffffff, { roughness: 0.4 }),
    white: std(0xffffff, { roughness: 0.6 }),
  };
  return MAT;
}

// ───────────── the town diorama ─────────────
const EDGE = 4; // front edge of the platform (x)
const BACK = -11; // far end
const PD = 0.7; // platform height (top y = 0, bottom -PD)
const CH0 = 0.85, CH1 = 1.15; // inner channel |z|
const CH_FLOOR = -0.35; // channel floor
const WATER_Y = -0.24; // water surface in the channel
const HOUSE_Z = 1.45; // house front |z|
const HOUSES = [2.2, -0.6, -3.4, -6.2, -9.0];
const SUMP = [3.4, EDGE]; // a deeper pit in the +z channel at the edge (x range)
const SUMP_D = 0.62; // its floor depth (y = -SUMP_D)
const OUT_Z = -(CH0 + CH1) / 2; // the -z channel spills out of town at the edge

/** Multi-material box: [px, nx, py, ny, pz, nz]. */
function mbox(w, h, d, m6, x, y, z, scene) {
  const o = mesh(new THREE.BoxGeometry(w, h, d), m6);
  o.position.set(x, y, z);
  if (scene) scene.add(o);
  return o;
}

/**
 * Build the town: sky, low fields, the platform (with or without channels), houses, palms.
 * opts.drains: false = a plain street (no channels yet).
 */
function town(scene, { drains = true, bare = false, target = [1, 0, 0.5], box: bx = 6 } = {}) {
  const M = mats();
  scene.background = sky("#4fa3f7", "#dff1ff");
  scene.fog = new THREE.Fog(0xdff1ff, 22, 70);
  lights(scene, { sun: [6, 9, 5], target, color: 0xfff3dd, power: 2.5, hemi: [0xe8f4ff, 0x8a8070, 0.95], box: bx, env: 0.6 });
  // Low fields round the platform.
  const low = mesh(new THREE.PlaneGeometry(140, 140), M.field, false);
  low.rotation.x = -Math.PI / 2;
  low.position.y = -PD;
  low.receiveShadow = true;
  scene.add(low);
  for (const [x, z, r] of [[24, -20, 9], [-10, -34, 12], [30, 14, 8]]) {
    const h = mesh(new THREE.SphereGeometry(r, 24, 14), M.hill, false);
    h.scale.y = 0.3;
    h.position.set(x, -PD, z);
    scene.add(h);
  }
  const L = EDGE - BACK, cx = (EDGE + BACK) / 2, Y = -PD / 2;
  const side = brickMat("mud", 12, PD), front = brickMat("mud", 2, PD);
  const lining = bare ? M.street : brickMat("burnt", L, 0.4);
  const o = {};
  if (!drains) {
    o.street = mbox(L, PD, 2 * HOUSE_Z, [front, front, M.street, M.street, side, side], cx, Y, 0, scene);
  } else {
    // Centre street, the two outer strips (house side), and the channel floors.
    o.street = mbox(L, PD, 2 * CH0, [front, front, M.street, M.street, lining, lining], cx, Y, 0, scene);
    for (const s of [-1, 1]) {
      // +z: the floor stops at the sump (a deeper pit at the edge, seen in section on the cut face).
      const x1 = s > 0 ? SUMP[0] : EDGE;
      mbox(x1 - BACK, PD + CH_FLOOR, CH1 - CH0, [s > 0 ? lining : front, front, lining, lining, lining, lining], (x1 + BACK) / 2, (-PD + CH_FLOOR) / 2, s * (CH0 + CH1) / 2, scene);
      if (s > 0) mbox(EDGE - SUMP[0], PD - SUMP_D, CH1 - CH0, [front, lining, lining, lining, lining, lining], (EDGE + SUMP[0]) / 2, (-PD - SUMP_D) / 2, (CH0 + CH1) / 2, scene);
    }
  }
  for (const s of [-1, 1]) {
    const z0 = drains ? CH1 : HOUSE_Z;
    mbox(L, PD, 7 - z0, [front, front, M.yard, M.yard, s > 0 ? side : lining, s > 0 ? lining : side], cx, Y, s * (z0 + (7 - z0) / 2), scene);
  }
  // Houses on both sides (brick boxes, flat roofs, a door to the street).
  o.houses = [];
  for (const s of [-1, 1])
    HOUSES.forEach((x, i) => {
      const g = new THREE.Group();
      const hh = 2.4 + hash(i, s + 5) * 1.0, w = 2.6, d = 3.0;
      const wallF = brickMat("burnt", w, hh), wallS = brickMat("burnt", d, hh);
      g.add(mbox(w, hh, d, [wallS, wallS, M.roof, M.roof, wallF, wallF], 0, hh / 2, 0));
      g.add(box(w + 0.12, 0.12, d + 0.12, M.roof, 0, hh + 0.06, 0));
      const door = box(0.6, 1.3, 0.04, M.door, -0.5, 0.65, (-s * d) / 2 - s * 0.02);
      g.add(door);
      for (const wx of [0.4, 0.9]) g.add(box(0.22, 0.12, 0.04, M.dark, wx, hh - 0.5, (-s * d) / 2 - s * 0.02));
      g.position.set(x, 0, s * (HOUSE_Z + d / 2));
      scene.add(g);
      o.houses.push({ group: g, x, s, h: hh });
    });
  // Palms behind the houses.
  for (const [x, z] of [[1, 6], [-4, -6.2], [-8, 6.5], [3, -6.5]]) palm(scene, x, z, 1.4);
  return o;
}
function palm(scene, x, z, s = 1) {
  const M = mats();
  const g = new THREE.Group();
  const tr = mesh(new THREE.CylinderGeometry(0.07, 0.11, 2.6, 10), M.trunk);
  tr.position.y = 1.3;
  tr.rotation.z = 0.08;
  g.add(tr);
  for (let i = 0; i < 6; i++) {
    const l = mesh(new THREE.SphereGeometry(0.7, 12, 8), M.leaf);
    l.scale.set(1, 0.12, 0.3);
    const a = (i / 6) * Math.PI * 2;
    l.position.set(Math.cos(a) * 0.55 + 0.1, 2.55, Math.sin(a) * 0.55);
    l.rotation.set(0, -a, -0.35);
    g.add(l);
  }
  g.position.set(x, 0, z);
  g.scale.setScalar(s);
  scene.add(g);
}
/** A flat ribbon along a curve (width along z), UV u along the curve: a sheet of falling water. */
function ribbon(curve, width, n = 24) {
  const pos = [], uv = [], idx = [];
  for (let i = 0; i <= n; i++) {
    const p = curve.getPoint(i / n);
    pos.push(p.x, p.y, p.z - width / 2, p.x, p.y, p.z + width / 2);
    uv.push(i / n, 0, i / n, 1);
    if (i < n) {
      const a = i * 2;
      idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}
/** Water in both channels (+ the outflow at the edge falling to the fields and away). */
function channelWater(scene, { outflow = true } = {}) {
  const L = EDGE - BACK;
  const wm = waterMat(L);
  const out = [];
  for (const s of [-1, 1]) {
    const w = mesh(new THREE.BoxGeometry(L, WATER_Y - CH_FLOOR, CH1 - CH0 - 0.004), wm, false);
    w.position.set((EDGE + BACK) / 2, (WATER_Y + CH_FLOOR) / 2, s * (CH0 + CH1) / 2);
    scene.add(w);
    out.push(w);
  }
  // The sump at the edge, full of water.
  const sumpM = std(0x5cc0f5, { roughness: 0.1, transparent: true, opacity: 0.55, depthWrite: false });
  const sump = mesh(new THREE.BoxGeometry(SUMP[1] - SUMP[0] - 0.004, CH_FLOOR + SUMP_D, CH1 - CH0 - 0.004), sumpM, false);
  sump.position.set((SUMP[0] + SUMP[1]) / 2 - 0.002, (CH_FLOOR - SUMP_D) / 2, (CH0 + CH1) / 2);
  scene.add(sump);
  out.push(sump);
  let fall = null, stream = null, fm = null;
  if (outflow) {
    fm = waterMat(1.2);
    fm.side = THREE.DoubleSide;
    const curve = new THREE.QuadraticBezierCurve3(new V3(EDGE - 0.05, WATER_Y - 0.01, OUT_Z), new V3(EDGE + 0.3, WATER_Y, OUT_Z), new V3(EDGE + 0.42, -PD + 0.01, OUT_Z));
    fall = mesh(ribbon(curve, CH1 - CH0 - 0.04), fm, false);
    scene.add(fall);
    stream = mesh(new THREE.PlaneGeometry(9, 0.3), waterMat(9), false);
    stream.rotation.x = -Math.PI / 2;
    stream.position.set(EDGE + 0.45 + 4.5, -PD + 0.012, OUT_Z);
    scene.add(stream);
  }
  return {
    meshes: out, fall, stream, mat: wm,
    /** Flow: the texture slides toward the edge (+x); `a` 0–1 shows the water. */
    update(t, a = 1, speed = 1) {
      wm.map.offset.x = -t * 0.6 * speed;
      out.forEach((m) => (m.visible = a > 0.01));
      if (fall) {
        fm.map.offset.x = -t * 0.9 * speed;
        fall.visible = stream.visible = a > 0.5;
        stream.material.map.offset.x = -t * 0.6 * speed;
      }
    },
  };
}
/** Cover slabs over both channels: alternating burnt-brick and stone. Returns the list (x, s, mesh). */
function covers(scene, { from = BACK + 0.3, to = EDGE } = {}) {
  const M = mats();
  const list = [];
  const n = Math.floor((to - from) / 0.52);
  const brickTop = brickMat("burnt", 0.5, 0.36);
  for (const s of [-1, 1])
    for (let i = 0; i < n; i++) {
      const x = to - 0.26 - i * 0.52;
      const m = i % 2 ? M.slab : brickTop;
      const c = box(0.5, 0.06, 0.42, m, x, 0.03, s * (CH0 + CH1) / 2);
      scene.add(c);
      list.push({ x, s, i, mesh: c });
    }
  return list;
}
/** Small clay drains from each house door across the strip into the channel. */
function housePipes(scene) {
  const M = mats();
  const list = [];
  for (const s of [-1, 1])
    for (const x of HOUSES) {
      const p = mesh(new THREE.CylinderGeometry(0.06, 0.06, HOUSE_Z - CH1 + 0.1, 12), M.clay);
      p.rotation.x = Math.PI / 2;
      p.position.set(x - 0.5, 0.04, s * (CH1 + (HOUSE_Z - CH1) / 2));
      scene.add(p);
      list.push({ x: x - 0.5, s, mesh: p });
    }
  return list;
}
/** A walker going along the street (toward -x), position from time `u` (seconds). */
function walker(scene, colors, z) {
  const p = person("Casual_Female", { height: 1.58, colors });
  p.group.rotation.y = -Math.PI / 2;
  p.group.position.z = z;
  scene.add(p.group);
  return {
    p,
    at(u, x0, speed = 0.75) {
      p.group.position.x = x0 - u * speed;
      p.pose("Walk", u);
    },
  };
}
const GIRL = { Skin: SKIN.wheat, Shirt: 0xe2456a, Pants: 0x24324f, Hair: 0x1a1210 };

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

// ───────────── 1 + 16. Hook / outro: the street's cut edge, clear water under the covers ─────────────
function hero(c, tl, mode) {
  const scene = new THREE.Scene();
  town(scene, { target: [2.5, 0, 0.8], box: 4 });
  const water = channelWater(scene);
  covers(scene);
  housePipes(scene);
  const wk = walker(scene, GIRL, -0.6);
  const t0 = mode === "end" ? c.s(0) - 0.35 : 0;
  const keys = [{ t: t0, p: [8.6, 1.6, 0.9], l: [3.3, -0.2, 0.55] }, { t: c.e(0) + 0.3, p: [6.4, 0.55, 1.2], l: [3.7, -0.4, 0.95] }];
  const P = new V3(EDGE, -0.3, 1.0);
  return {
    scene,
    update(t) {
      glide(keys, t, 36);
      water.update(t);
      wk.at(t - t0, 3.2);
      const a = win(t, c.s(0) + 0.3, c.e(0) + 0.8, 0.2, 0.3);
      if (a < 0.003) return;
      ui.draw.push((X, tt) => {
        const p = screen(P);
        const q = screen(P.clone().add(new V3(0, 0, 0.3)));
        const r = Math.max(90, Math.hypot(q.x - p.x, q.y - p.y) * 1.2) * (1 + 0.05 * Math.sin(tt * 7));
        X.globalAlpha = a;
        X.lineWidth = 14;
        X.strokeStyle = "#ff2d20";
        X.shadowColor = "rgba(0,0,0,.35)";
        X.shadowBlur = 12;
        X.beginPath();
        X.arc(p.x, p.y, r * (0.7 + 0.3 * ease(a)), 0, Math.PI * 2);
        X.stroke();
        X.shadowColor = "transparent";
        arrow(X, Math.max(120, p.x - r - 170), p.y - r - 150, Math.atan2(1, 1), 170, a, "#ff2d20", 30);
        sparkles(X, p.x, p.y, r * 1.5, a, tt, 6, 21);
      });
    },
  };
}

// ───────────── 2–3. Bricks: a kiln and stacks; one brick, 1 : 2 : 4 ─────────────
function brickScene(c) {
  const M = mats();
  const scene = new THREE.Scene();
  scene.background = sky("#4fa3f7", "#dff1ff");
  scene.fog = new THREE.Fog(0xdff1ff, 14, 50);
  lights(scene, { sun: [4, 7, 5], target: [0, 0.3, 0], color: 0xfff3dd, power: 2.6, hemi: [0xe8f4ff, 0x8a8070, 0.95], box: 3, env: 0.6 });
  const gr = mesh(new THREE.PlaneGeometry(90, 90), M.sand, false);
  gr.rotation.x = -Math.PI / 2;
  gr.receiveShadow = true;
  scene.add(gr);
  for (const [x, z, r] of [[-14, -30, 9], [8, -34, 12], [20, -26, 7]]) {
    const h = mesh(new THREE.SphereGeometry(r, 24, 14), M.hill, false);
    h.scale.y = 0.35;
    h.position.set(x, 0, z);
    scene.add(h);
  }
  palm(scene, -2.6, -4, 1);
  palm(scene, 3.2, -5.5, 1.1);
  // The kiln: a brick dome with a glowing mouth.
  const kiln = mesh(new THREE.SphereGeometry(0.9, 28, 16, 0, Math.PI * 2, 0, Math.PI / 2), brickMat("burnt", 2.4, 0.9));
  kiln.position.set(-1.2, 0, -1.6);
  scene.add(kiln);
  const mouth = mesh(new THREE.CircleGeometry(0.28, 24, 0, Math.PI), M.glow, false);
  mouth.position.set(-1.2, 0.0, -0.69);
  scene.add(mouth);
  // Stacks of identical bricks (instanced), building up on line 2.
  const BW = 0.24, BL = 0.48, BH = 0.12; // the hero brick 1 : 2 : 4 (toy size)
  const sb = 0.5; // stack bricks at half that
  const brickM = brickMat("burnt", 0.3, 0.15);
  const plainBrick = std(0xc8643a, { roughness: 0.85 });
  const stack = new THREE.InstancedMesh(new THREE.BoxGeometry(BL * sb, BH * sb, BW * sb), plainBrick, 60);
  stack.castShadow = stack.receiveShadow = true;
  scene.add(stack);
  const slots = [];
  for (let s = 0; s < 2; s++)
    for (let layer = 0; layer < 6; layer++)
      for (let i = 0; i < 5; i++) {
        const rot = layer % 2 ? Math.PI / 2 : 0;
        const ox = s ? 0.9 : 0.15, oz = s ? -0.9 : -0.6;
        const dx = layer % 2 ? (i - 2) * 0.0 : 0;
        slots.push({ x: ox + (layer % 2 ? (i - 2) * 0.125 : 0), y: (layer + 0.5) * BH * sb, z: oz + (layer % 2 ? 0 : (i - 2) * 0.125), rot, dx });
      }
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new V3(1, 1, 1), ps = new V3();
  // The hero brick.
  const hero = mesh(new THREE.BoxGeometry(BL, BH, BW), [brickM, brickM, brickM, brickM, brickM, brickM]);
  hero.material = std(0xc9663b, { roughness: 0.8 });
  scene.add(hero);
  const worker = person("Worker_Male", { height: 1.7, colors: { Skin: SKIN.brown, Shirt: 0xf2e4c8, Pants: 0x8a4b2a, Vest: 0x2a9d8f, Hat: 0xf2e4c8 } });
  worker.group.position.set(-1.1, 0, -2.6);
  worker.group.rotation.y = 0.5;
  scene.add(worker.group);
  const keys = [
    { t: c.s(0) - 0.4, p: [2.2, 2.3, 6.4], l: [-0.2, 0.75, -0.9] },
    { t: c.e(0), p: [1.6, 1.9, 5.2], l: [-0.1, 0.65, -0.7] },
    { t: at(c, 1, 0.35), p: [0.95, 1.95, 1.75], l: [0.2, 0.42, 0.2] },
    { t: c.e(1) + 0.4, p: [0.7, 1.9, 1.65], l: [0.2, 0.43, 0.2] },
  ];
  const HB = new V3(0.2, 0.42, 0.2); // hero brick resting spot (centre)
  const tFly0 = at(c, 1, 0.05), tFly1 = at(c, 1, 0.25);
  const tH = at(c, 1, 0.45), tWd = at(c, 1, 0.6), tL = at(c, 1, 0.75);
  return {
    scene,
    update(t) {
      glide(keys, t, 36);
      // Stack grows across line 2.
      const n = Math.round(k(t, at(c, 0, 0.15), at(c, 0, 0.85)) * slots.length);
      slots.forEach((s, i) => {
        q.setFromAxisAngle(new V3(0, 1, 0), s.rot);
        const on = i < n;
        ps.set(s.x, on ? s.y : -9, s.z);
        sc.setScalar(on ? 1 : 0.001);
        stack.setMatrixAt(i, m4.compose(ps, q, sc));
      });
      stack.instanceMatrix.needsUpdate = true;
      worker.blend([["Walk_Carry", 0.25, 0.6], ["Idle", t, 0.4]]);
      // The hero brick flies from the stack to the front, turning.
      const f = k(t, tFly0, tFly1);
      hero.visible = f > 0.001;
      hero.position.set(lerp(0.15, HB.x, f), lerp(0.4, HB.y, f) + Math.sin(f * Math.PI) * 0.25, lerp(-0.6, HB.z, f));
      hero.rotation.set(0.12 * f, -0.5 + Math.sin(t * 0.6) * 0.08 * f, 0);
      hero.scale.setScalar(Math.max(0.001, lerp(0.5, 1, f)));
      // Dimension pills on the three edges.
      hero.updateMatrixWorld(true);
      const pt = (x, y, z) => new V3(x, y, z).applyMatrix4(hero.matrixWorld);
      ui.label("h", "உயரம் 1", pt(BL / 2, 0, BW / 2), win(t, tH, c.e(1) + 0.4, 0.2, 0.2), "cool");
      ui.label("w", "அகலம் 2", pt(-BL / 2, BH / 2, 0), win(t, tWd, c.e(1) + 0.4, 0.2, 0.2), "good");
      ui.label("l", "நீளம் 4", pt(0, BH / 2, -BW / 2), win(t, tL, c.e(1) + 0.4, 0.2, 0.2));
      ui.label("k", "சூளை", new V3(-1.2, 0.95, -1.6), win(t, c.s(0) + 0.3, c.e(0) + 0.2, 0.25, 0.2), "hot");
      ui.draw.push((X, tt) => {
        bigText(X, "1 : 2 : 4", 540, 420, '130px "Pop"', "#ffd23c", win(t, at(c, 1, 0.82), c.e(1) + 0.4, 0.2, 0.2));
        const p = screen(HB);
        sparkles(X, p.x, p.y, 220, win(t, tFly1 - 0.05, tFly1 + 0.9, 0.1, 0.4), tt, 8, 3);
      });
    },
  };
}

// ───────────── 4–6. Street: houses go up; used water runs on the street; puddles, flies ─────────────
function streetScene(c) {
  const M = mats();
  const scene = new THREE.Scene();
  const tw = town(scene, { drains: false, target: [0.5, 0, 0], box: 5 });
  // Water from one house: a stream out of a wall spout, puddles spreading on the street.
  const H0 = HOUSES[1];
  const spout = mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.3, 12), M.clay);
  spout.rotation.x = Math.PI / 2;
  spout.position.set(H0 + 0.3, 0.55, HOUSE_Z - 0.1);
  scene.add(spout);
  const wm = waterMat(1);
  const stream = mesh(new THREE.CylinderGeometry(0.035, 0.05, 0.55, 12, 1, true), wm, false);
  stream.position.set(H0 + 0.3, 0.28, HOUSE_Z - 0.26);
  scene.add(stream);
  const puddleG = new THREE.CircleGeometry(1, 32);
  const puddles = [];
  for (let i = 0; i < 9; i++) {
    const p = mesh(puddleG, M.puddle, false);
    p.rotation.x = -Math.PI / 2;
    p.position.set(H0 + 0.3 + (i ? (hash(i, 1) - 0.5) * 3.2 : 0), 0.006 + i * 0.0006, HOUSE_Z - 0.45 - (i ? hash(i, 2) * 1.8 : 0));
    p.userData = { r: 0.25 + hash(i, 3) * 0.35, sx: 1 + hash(i, 4) * 0.6, born: i ? 0.15 + hash(i, 5) * 0.7 : 0 };
    p.scale.set(0.001, 0.001, 1);
    scene.add(p);
    puddles.push(p);
  }
  const flies = dots(scene, 24, M.fly, 0.018, 6);
  flies.castShadow = false;
  const keys = [
    { t: c.s(0) - 0.4, p: [10, 8, 0.9], l: [-2.5, 0, 0] },
    { t: c.e(0), p: [8, 6, 0.6], l: [-2.0, 0.2, 0.2] },
    { t: at(c, 1, 0.5), p: [3.8, 2.7, 0.0], l: [-0.6, 0.0, 0.8] },
    { t: c.e(2) + 0.4, p: [3.0, 2.3, -0.2], l: [-0.7, 0.0, 0.7] },
  ];
  const tW0 = at(c, 1, 0.3), tP1 = c.e(2);
  return {
    scene,
    update(t) {
      glide(keys, t, 38);
      // Line 4: houses pop up, near ones first.
      tw.houses.forEach((h, i) => {
        const j = HOUSES.indexOf(h.x);
        const u = k(t, at(c, 0, 0.05 + j * 0.1 + (h.s > 0 ? 0 : 0.05)), at(c, 0, 0.2 + j * 0.1 + (h.s > 0 ? 0 : 0.05)));
        h.group.visible = u > 0.001;
        h.group.scale.set(1, Math.max(0.001, u * (1 + 0.12 * Math.sin(u * Math.PI))), 1);
      });
      // Line 5–6: the water.
      const w = k(t, tW0, tW0 + 0.4);
      spout.visible = t > c.s(1) - 0.3;
      stream.visible = w > 0.01;
      stream.scale.set(1, Math.max(0.01, w), 1);
      stream.position.y = 0.55 - 0.275 * w;
      wm.map.offset.y = -t * 1.5;
      const spread = clamp01((t - tW0) / (tP1 - tW0));
      puddles.forEach((p) => {
        const d = p.userData;
        const u = ease(clamp01((spread - d.born) / 0.3));
        p.visible = u > 0.01;
        p.scale.set(d.r * d.sx * u + 0.001, d.r * u + 0.001, 1);
      });
      // Flies over the puddles on line 6.
      const fa = k(t, c.s(2), c.s(2) + 0.5);
      for (let i = 0; i < 24; i++) {
        if (fa < 0.01) {
          setDot(flies, i, 0, -99, 0, 0.0001);
          continue;
        }
        const pd = puddles[i % puddles.length].position;
        setDot(flies, i, pd.x + Math.sin(t * 5 + i) * 0.25, 0.25 + 0.15 * Math.sin(t * 7 + i * 2), pd.z + Math.cos(t * 6 + i * 1.3) * 0.25, fa);
      }
      flies.instanceMatrix.needsUpdate = true;
      ui.draw.push((X) => tick(X, 540, 400, 120, win(t, at(c, 0, 0.8), c.e(0) + 0.3, 0.15, 0.2)));
      ui.label("used", "குளிச்ச, கழுவுன தண்ணி", new V3(H0 + 0.3, 0.6, HOUSE_Z - 0.3), win(t, at(c, 1, 0.35), c.e(1) + 0.2, 0.25, 0.2), "cool");
      ui.draw.push((X) => bigText(X, "?", 540, 470, '200px "Pop"', "#ffd23c", win(t, at(c, 1, 0.6), c.e(1) + 0.3, 0.2, 0.2)));
      const pp = puddles[0].position;
      ui.label("fly", "கொசு", new V3(pp.x - 1.0, 0.45, pp.z - 0.6), win(t, at(c, 2, 0.3), c.e(2) + 0.4, 0.2, 0.2), "hot");
      ui.label("smell", "நாத்தம்", new V3(pp.x + 0.6, 0.3, pp.z - 0.2), win(t, at(c, 2, 0.2), c.e(2) + 0.4, 0.2, 0.2), "hot");
      ui.draw.push((X) => cross(X, 540, 330, 150, win(t, at(c, 2, 0.65), c.e(2) + 0.4, 0.15, 0.2)));
    },
  };
}

// ───────────── 7–10. Drain: a brick channel along the street; house drains join; covers; clean ─────────────
function drainScene(c) {
  const M = mats();
  const scene = new THREE.Scene();
  town(scene, { bare: true, target: [1, 0, 0.6], box: 5 });
  const water = channelWater(scene, { outflow: false });
  // The lining, built segment by segment (burnt bricks on the channel walls), line 7.
  const L = EDGE - BACK, N = 28, seg = L / N;
  const lin = [];
  const lm = brickMat("burnt", seg, 0.4);
  for (const s of [-1, 1])
    for (let i = 0; i < N; i++) {
      const x = EDGE - seg / 2 - i * seg;
      const g = new THREE.Group();
      g.add(box(seg - 0.01, 0.36, 0.05, lm, 0, -0.18, s * (CH0 + 0.025)));
      g.add(box(seg - 0.01, 0.36, 0.05, lm, 0, -0.18, s * (CH1 - 0.025)));
      g.add(box(seg - 0.01, 0.04, CH1 - CH0, lm, 0, CH_FLOOR + 0.02, s * (CH0 + CH1) / 2));
      g.position.x = x;
      scene.add(g);
      lin.push({ g, i, s });
    }
  const pipes = housePipes(scene);
  const cov = covers(scene);
  const drips = dots(scene, 40, std(0x7fd0ff, { roughness: 0.2 }), 0.025, 8);
  drips.castShadow = false;
  const wk = walker(scene, GIRL, -0.2);
  const keys = [
    { t: c.s(0) - 0.4, p: [6.6, 3.4, 0.3], l: [1.2, -0.2, 0.75] },
    { t: c.e(0), p: [5.6, 2.6, 0.25], l: [1.4, -0.2, 0.9] },
    { t: c.e(1), p: [4.9, 2.2, 0.15], l: [1.2, -0.1, 1.0] },
    { t: c.e(2), p: [5.8, 2.7, 0.1], l: [1.0, -0.1, 0.8] },
    { t: c.e(3) + 0.4, p: [6.8, 2.1, -0.2], l: [1.0, 0.45, 0.3] },
  ];
  return {
    scene,
    update(t) {
      glide(keys, t, 38);
      // Line 7: lining segments pop in from the edge backwards.
      lin.forEach(({ g, i }) => {
        const u = k(t, at(c, 0, 0.15) + i * 0.06, at(c, 0, 0.15) + i * 0.06 + 0.25);
        g.visible = u > 0.001;
        g.scale.set(1, Math.max(0.001, u), 1);
      });
      // Line 8: pipes pop, water flows in, then along.
      pipes.forEach((p, i) => {
        const u = k(t, at(c, 1, 0.05 + (i % 5) * 0.05), at(c, 1, 0.15 + (i % 5) * 0.05));
        p.mesh.visible = u > 0.001;
        p.mesh.scale.setScalar(Math.max(0.001, u));
      });
      const wa = k(t, at(c, 1, 0.4), at(c, 1, 0.6));
      water.update(t, wa);
      for (let i = 0; i < 40; i++) {
        const pp = pipes[i % pipes.length];
        const u = fract(t * 1.2 + hash(i, 8));
        const on = t > at(c, 1, 0.3);
        setDot(drips, i, pp.x + (hash(i, 9) - 0.5) * 0.05, 0.04 - u * 0.25, pp.s * lerp(HOUSE_Z - 0.05, (CH0 + CH1) / 2, u), on ? 1 : 0.0001);
      }
      drips.instanceMatrix.needsUpdate = true;
      // Line 9: covers drop in, nearest first.
      cov.forEach(({ mesh: m, i, s }) => {
        const t0 = at(c, 2, 0.2) + i * 0.09 + (s < 0 ? 0.15 : 0);
        const u = k(t, t0, t0 + 0.3);
        m.visible = u > 0.001;
        m.position.y = 0.03 + (1 - u) * 0.6;
      });
      // Line 10: someone walks down the clean street.
      wk.p.group.visible = t > c.s(3) - 0.5;
      wk.at(Math.max(0, t - c.s(3) + 0.5), 3.4);
      ui.label("ch", "செங்கல் கால்வாய்", new V3(2.6, -0.05, 1.0), win(t, at(c, 0, 0.5), c.e(0) + 0.3, 0.25, 0.2));
      ui.label("pipe", "வீட்டு குழாய்", new V3(HOUSES[0] - 0.5, 0.1, (CH1 + HOUSE_Z) / 2), win(t, at(c, 1, 0.25), c.e(1) + 0.3, 0.25, 0.2), "cool");
      ui.label("cov", "மூடி", new V3(1.0, 0.08, 1.0), win(t, at(c, 2, 0.6), c.e(2) + 0.3, 0.25, 0.2), "good");
      ui.label("ok", "சுத்தம்!", new V3(1.5, 0.6, 0), win(t, at(c, 3, 0.3), c.e(3) + 0.4, 0.25, 0.2), "good");
      ui.draw.push((X) => tick(X, 540, 400, 130, win(t, at(c, 3, 0.35), c.e(3) + 0.4, 0.15, 0.2)));
    },
  };
}

// ───────────── 11–13. Clean: a cover lifts, the block is cleared; a pit where silt settles; water leaves town ─────────────
function cleanScene(c) {
  const M = mats();
  const scene = new THREE.Scene();
  town(scene, { target: [3, -0.3, 1], box: 3 });
  const water = channelWater(scene);
  const cov = covers(scene);
  housePipes(scene);
  // The lifted cover (2nd from the edge on +z) and the block under it.
  const lift = cov.find((o) => o.s > 0 && o.i === 2);
  const LX = lift.x;
  const block = dots(scene, 16, M.silt, 0.05, 8);
  block.castShadow = false;
  const basket = mesh(new THREE.CylinderGeometry(0.2, 0.15, 0.18, 20, 1, false), M.basket);
  basket.position.set(LX - 0.65, 0.09, 0.35);
  scene.add(basket);
  const worker = person("Worker_Male", { height: 1.7, colors: { Skin: SKIN.brown, Shirt: 0xf2e4c8, Pants: 0x2b6cb0, Vest: 0xff8a1f, Hat: 0xf2e4c8 } });
  worker.group.position.set(LX - 0.1, 0, 0.3);
  worker.group.rotation.y = 0;
  scene.add(worker.group);
  // Silt settling in the sump (the pit at the edge, seen in section on the cut face).
  const settle = dots(scene, 40, M.silt, 0.03, 6);
  settle.castShadow = false;
  const keys = [
    { t: c.s(0) - 0.4, p: [LX + 2.0, 3.9, -0.9], l: [LX - 0.2, 0.0, 0.7] },
    { t: c.e(0), p: [LX + 1.6, 3.6, -0.7], l: [LX - 0.2, 0.0, 0.75] },
    // Line 12: in front of the cut edge, looking at the section (the sump).
    { t: at(c, 1, 0.3), p: [EDGE + 2.2, -0.1, 1.6], l: [EDGE - 0.4, -0.35, 1.0] },
    { t: c.e(1), p: [EDGE + 2.0, -0.15, 1.3], l: [EDGE - 0.45, -0.38, 1.0] },
    // Line 13: rise and pull back over the fields, the water leaving town.
    { t: c.e(2) + 0.4, p: [EDGE + 7.5, 3.4, 2.2], l: [EDGE + 1.8, -0.6, -0.6] },
  ];
  const tUp0 = at(c, 0, 0.25), tUp1 = at(c, 0, 0.45), tDn = at(c, 0, 0.92);
  return {
    scene,
    update(t) {
      glide(keys, t, 38);
      // Lid lifts and tilts aside, then goes back near the end of line 11.
      const up = k(t, tUp0, tUp1) * (1 - k(t, tDn, tDn + 0.35));
      lift.mesh.position.set(LX - up * 0.15, 0.03 + up * 0.35, 1.0 + up * 0.45);
      lift.mesh.rotation.x = up * 1.0;
      // The block: lumps in the channel, scooped out into the basket.
      const clear = k(t, at(c, 0, 0.5), at(c, 0, 0.85));
      for (let i = 0; i < 16; i++) {
        const u = clamp01(clear * 1.8 - hash(i, 4) * 0.8);
        const x0 = LX + (hash(i, 1) - 0.5) * 0.35, y0 = CH_FLOOR + 0.04 + hash(i, 2) * 0.08, z0 = 1.0 + (hash(i, 3) - 0.5) * 0.2;
        const x1 = LX - 0.65 + (hash(i, 5) - 0.5) * 0.15, y1 = 0.16, z1 = 0.35 + (hash(i, 6) - 0.5) * 0.15;
        setDot(block, i, lerp(x0, x1, u), lerp(y0, y1, u) + Math.sin(u * Math.PI) * 0.35, lerp(z0, z1, u), t < c.e(0) + 0.6 ? 1 : 1);
      }
      block.instanceMatrix.needsUpdate = true;
      const scoop = win(t, tUp1 - 0.1, tDn + 0.2, 0.25, 0.25);
      worker.blend([["PickUp", 0.5 + 0.25 * Math.sin(t * 5), scoop], ["Idle", t, 1 - scoop]]);
      // Water: slow behind the block, flows once it is cleared.
      water.update(t, 1, lerp(0.15, 1, clear));
      // Line 12: silt settles to the bottom of the pit.
      for (let i = 0; i < 40; i++) {
        const born = at(c, 1, 0.2) + hash(i, 11) * (c.e(1) - at(c, 1, 0.2)) * 0.7;
        const u = clamp01((t - born) / 1.2);
        const x = lerp(SUMP[0] - 0.2, SUMP[0] + 0.05 + hash(i, 12) * 0.5, u);
        const y = lerp(WATER_Y - 0.04, CH_FLOOR - 0.27 + Math.floor(i / 10) * 0.025, u * u);
        setDot(settle, i, x, y, (CH0 + CH1) / 2 + (hash(i, 13) - 0.5) * 0.2, t > born ? 1 : 0.0001);
      }
      settle.instanceMatrix.needsUpdate = true;
      ui.label("blk", "அடைப்பு", new V3(LX, -0.05, 1.0), win(t, at(c, 0, 0.12), at(c, 0, 0.6), 0.2, 0.2), "hot");
      ui.label("lid", "தூக்குற மூடி", lift.mesh.position.clone().add(new V3(0, 0.1, 0)), win(t, tUp1, c.e(0) + 0.2, 0.25, 0.2), "good");
      ui.label("pit", "குழி: கழிவு கீழ தங்கும்", new V3(EDGE - 0.3, CH_FLOOR - 0.2, 1.0), win(t, at(c, 1, 0.35), c.e(1) + 0.3, 0.25, 0.2), "cool");
      ui.label("out", "ஊருக்கு வெளிய", new V3(EDGE + 3.5, -PD + 0.05, OUT_Z), win(t, at(c, 2, 0.45), c.e(2) + 0.4, 0.25, 0.2), "good");
      ui.draw.push((X) => {
        tick(X, 540, 400, 120, win(t, at(c, 0, 0.85), c.e(0) + 0.3, 0.15, 0.2));
        if (t > at(c, 2, 0.3)) {
          const a = win(t, at(c, 2, 0.3), c.e(2) + 0.4, 0.2, 0.2);
          const p0 = screen(new V3(EDGE + 1.0, -PD + 0.05, OUT_Z)), p1 = screen(new V3(EDGE + 3.0, -PD + 0.05, OUT_Z));
          arrow(X, p0.x, p0.y - 60, Math.atan2(p1.y - p0.y, p1.x - p0.x), Math.max(120, Math.hypot(p1.x - p0.x, p1.y - p0.y)), a, "#ffffff", 30);
        }
      });
    },
  };
}

// ───────────── 14. Map: Mohenjo-daro, Lothal, Dholavira on a toy map ─────────────
function mapScene(c) {
  const M = mats();
  const scene = new THREE.Scene();
  scene.background = sky("#4fa3f7", "#dff1ff");
  lights(scene, { sun: [2, 6, 3], target: [0, 0, 0], color: 0xffffff, power: 2.2, hemi: [0xffffff, 0x8a93a6, 0.9], box: 3, env: 0.55 });
  // A table-top map board.
  const board = mesh(new THREE.BoxGeometry(4.4, 0.12, 4.4), M.land);
  board.position.y = -0.06;
  scene.add(board);
  box(4.6, 0.3, 4.6, std(0xa8723f, { roughness: 0.7 }), 0, -0.27, 0, scene);
  // Sea (lower left): a shape with a wavy coast, gulfs near Kutch and Khambhat.
  const sea = new THREE.Shape();
  const coast = [[-2.2, -0.2], [-1.6, 0.0], [-1.2, 0.35], [-0.7, 0.5], [-0.4, 0.75], [0.3, 0.8], [0.6, 0.95], [0.9, 1.3], [1.3, 1.05], [1.45, 1.6], [1.6, 2.2]];
  sea.moveTo(-2.2, 2.2);
  coast.forEach(([x, z]) => sea.lineTo(x, z));
  sea.lineTo(-2.2, 2.2);
  const seaM = mesh(new THREE.ShapeGeometry(sea, 12), M.sea, false);
  seaM.rotation.x = Math.PI / 2;
  seaM.position.y = 0.004;
  seaM.receiveShadow = true;
  scene.add(seaM);
  // A green band along the river.
  const river = new THREE.CatmullRomCurve3([new V3(0.2, 0.01, -2.2), new V3(-0.1, 0.01, -1.6), new V3(-0.6, 0.01, -1.3), new V3(-0.85, 0.01, -0.8), new V3(-1.0, 0.01, -0.3), new V3(-1.35, 0.01, 0.1)]);
  const green = mesh(new THREE.TubeGeometry(river, 48, 0.16, 8, false), M.landGreen, false);
  green.scale.y = 0.05;
  scene.add(green);
  const riv = mesh(new THREE.TubeGeometry(river, 48, 0.045, 8, false), M.river, false);
  riv.scale.y = 0.3;
  riv.position.y = 0.006;
  scene.add(riv);
  // Pins: Mohenjo-daro (on the Indus), Dholavira (Kutch), Lothal (near the gulf).
  const sites = [
    { name: "மொஹஞ்சதாரோ", p: new V3(-0.72, 0, -1.05) },
    { name: "தோலாவிரா", p: new V3(-0.05, 0, 0.35) },
    { name: "லோத்தல்", p: new V3(0.95, 0, 0.85) },
  ];
  const pins = sites.map((s) => {
    const g = new THREE.Group();
    const cone = mesh(new THREE.ConeGeometry(0.06, 0.28, 16), M.pin);
    cone.rotation.x = Math.PI;
    cone.position.y = 0.14;
    const head = mesh(new THREE.SphereGeometry(0.09, 20, 14), M.pin);
    head.position.y = 0.32;
    const dot = mesh(new THREE.SphereGeometry(0.035, 12, 8), M.pinHead);
    dot.position.set(0, 0.34, 0.07);
    g.add(cone, head, dot);
    g.position.copy(s.p);
    scene.add(g);
    return g;
  });
  const keys = [
    { t: c.s(0) - 0.4, p: [0.4, 5.4, 3.9], l: [0.12, 0, -0.35] },
    { t: c.e(0) + 0.4, p: [0.0, 4.9, 3.6], l: [0.12, 0, -0.4] },
  ];
  const T = [0.06, 0.2, 0.34].map((f) => at(c, 0, f));
  return {
    scene,
    update(t) {
      glide(keys, t, 38);
      pins.forEach((g, i) => {
        const u = k(t, T[i], T[i] + 0.35);
        g.visible = u > 0.001;
        g.position.y = (1 - u) * 0.6;
        g.scale.setScalar(Math.max(0.001, u));
        ui.label(`s${i}`, sites[i].name, sites[i].p.clone().add(new V3(0, 0.42, 0)), win(t, T[i] + 0.2, c.e(0) + 0.4, 0.25, 0.2), i === 0 ? "" : i === 1 ? "good" : "cool");
      });
      ui.label("riv", "சிந்து நதி", new V3(-1.15, 0.02, -0.1), win(t, at(c, 0, 0.5), c.e(0) + 0.4, 0.25, 0.2), "cool");
      ui.draw.push((X) => {
        bigText(X, "4,500", 540, 250, '120px "Pop"', "#ffffff", win(t, at(c, 0, 0.55), c.e(0) + 0.4, 0.25, 0.2));
        bigText(X, "வருஷம் முன்னாடி", 540, 340, '64px "Head"', "#ffd23c", win(t, at(c, 0, 0.55), c.e(0) + 0.4, 0.25, 0.2));
      });
    },
  };
}

// ───────────── 15. Name: the whole town from above, the covered drains glowing, the name tag ─────────────
function nameScene(c) {
  const scene = new THREE.Scene();
  town(scene, { target: [0, 0, 0], box: 8 });
  const water = channelWater(scene);
  const cov = covers(scene);
  housePipes(scene);
  const wk = walker(scene, GIRL, -0.25);
  const keys = [
    { t: c.s(0) - 0.4, p: [11, 7.5, 0.6], l: [0.5, -0.3, 0.3] },
    { t: c.e(0) + 0.4, p: [9.6, 6.2, 0.3], l: [1.0, -0.3, 0.5] },
  ];
  const tName = at(c, 0, 0.42);
  return {
    scene,
    update(t) {
      glide(keys, t, 38);
      water.update(t);
      wk.at(t - c.s(0), 2.5);
      // The covers "pop" in a wave toward the edge as the name comes.
      cov.forEach(({ mesh: m, i }) => {
        const w = Math.exp(-Math.pow((t - tName) * 3 - (12 - i) * 0.25, 2));
        m.position.y = 0.03 + 0.08 * w;
      });
      ui.draw.push((X, tt) => {
        const a = win(t, tName, c.e(0) + 0.4, 0.2, 0.2);
        nameTag(X, "அப்பவே மூடின சாக்கடை!", 540, 420, a, { font: '72px "Head"' });
        const p = screen(new V3(EDGE - 1.5, 0.05, 1.0));
        sparkles(X, p.x, p.y, 220, a, tt, 9, 17);
        tick(X, 540, 600, 110, win(t, tName + 0.2, c.e(0) + 0.4, 0.15, 0.2));
      });
    },
  };
}

/** Thumbnail: the hook's street edge with water under the covers. */
export const THUMB = {
  at: 3.0,
  y: 130,
  centerY: 520,
  lines: [
    { text: "4,500 வருஷம் முன்னாடியே", kind: "ink", size: 88 },
    { text: "<em>மூடின</em> சாக்கடை!", kind: "banner", size: 100 },
    { text: "வாங்க <em>பாக்கலாம்</em>", kind: "banner", size: 72, y: 0, color: "#0b1d4a", stroke: "#030a1f", tilt: 0.025 },
  ],
};

export const SCENES = {
  hook: (c, tl) => hero(c, tl, "start"),
  outro: (c, tl) => hero(c, tl, "end"),
  brick: brickScene,
  street: streetScene,
  drain: drainScene,
  clean: cleanScene,
  map: mapScene,
  name: nameScene,
};
