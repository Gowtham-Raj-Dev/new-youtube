/**
 * Ulagam Ippo 27 "Kallanai Grand Anicut": why the stone dam on the Kaveri still stands after ~2,000 years.
 * Build-it story: let's dam the sandy river → no rock under it, only sand → a wall on the sand is undermined
 * and washed away → in Karikala Chola's time unhewn boulders were dropped in → they sink into the sand bed,
 * more go on top, sticky clay seals the gaps (the traditional explanation) → the water turns into canals
 * and the delta's fields go green → Arthur Cotton studied it → "இதுக்கு பேரு கல்லணை" → loops to the hook.
 *
 * Sets: the river world (hook/outro, river, boat, canal, cotton, name), all built from code: banks, palms,
 * huts, canals, paddy plots, a dam of instanced boulders; and a river-bed cutaway (sec, sink) with a
 * deforming sand top. People: Quaternius CC0.
 */
import { THREE, V3, ui, camera, W, H, clamp01, ease, lerp, k, win, fract, hash, sky, lights, dots, setDot, sprites, setSprite, glide } from "/core.js";
import { loadPeople, person, SKIN } from "/kit/people.js";
import { cross, tick, arrow, sparkles, nameTag } from "/kit/icons.js";

export async function preload() {
  await loadPeople(["Worker_Male", "Casual_Male", "Casual_Female"]);
}

// ───────────── helpers ─────────────
const at = (c, i, f) => c.s(i) + (c.e(i) - c.s(i)) * f;
const screen = (v) => {
  const p = v.clone().project(camera);
  return { x: ((p.x + 1) / 2) * W, y: ((1 - p.y) / 2) * H };
};
const std = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.55, metalness: 0, ...o });
function mesh(g, m, shadow = true) {
  const o = new THREE.Mesh(g, m);
  o.castShadow = o.receiveShadow = shadow;
  return o;
}
function canvasTex(size, draw, repeat = [1, 1]) {
  const c = document.createElement("canvas");
  c.width = c.height = size;
  draw(c.getContext("2d"), size);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(repeat[0], repeat[1]);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}
/** Speckled ground: a base colour and many soft dots (deterministic). */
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
/** Bright water: blue with white ripple crests running across the texture's u. */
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
/** River-bed strata for the cutaway face: wavy sand bands and pebbles. */
function strataTex() {
  return canvasTex(512, (g, s) => {
    const bands = ["#f1d9a6", "#e6c88e", "#efd5a0", "#dcbc80", "#e9cd95", "#d6b478", "#e3c48a", "#cfac70"];
    const n = bands.length;
    for (let b = 0; b < n; b++) {
      g.fillStyle = bands[b];
      g.beginPath();
      const y0 = (b / n) * s;
      g.moveTo(0, s);
      g.lineTo(0, y0);
      for (let x = 0; x <= s; x += 16) g.lineTo(x, y0 + Math.sin(x * 0.02 + b * 1.7) * 7);
      g.lineTo(s, s);
      g.closePath();
      g.fill();
    }
    for (let i = 0; i < 420; i++) {
      g.fillStyle = ["#b8935c", "#c9a46a", "#fff0cc", "#a8845a"][i % 4];
      g.globalAlpha = 0.5 + hash(i, 3) * 0.5;
      g.beginPath();
      g.ellipse(hash(i, 1) * s, hash(i, 2) * s, 2 + hash(i, 4) * 5, 1.5 + hash(i, 5) * 3, 0, 0, 7);
      g.fill();
    }
    g.globalAlpha = 1;
  }, [2, 1]);
}
function brickTex() {
  return canvasTex(256, (g, s) => {
    g.fillStyle = "#f1dcc0";
    g.fillRect(0, 0, s, s);
    const rows = 8, bw = s / 4;
    for (let r = 0; r < rows; r++)
      for (let i = -1; i < 5; i++) {
        g.fillStyle = ["#d9794a", "#cf6c3f", "#e0875a"][(r + i + 9) % 3];
        g.fillRect(i * bw + (r % 2) * bw * 0.5 + 3, r * (s / rows) + 3, bw - 6, s / rows - 6);
      }
  }, [1, 2]);
}

let MAT = null;
function mats() {
  if (MAT) return MAT;
  const river = waterTex([3, 9]);
  MAT = {
    river,
    water: std(0xffffff, { map: river, roughness: 0.12, envMapIntensity: 1.1 }),
    waterSee: new THREE.MeshStandardMaterial({ color: 0xffffff, map: river, roughness: 0.12, transparent: true, opacity: 0.74, depthWrite: false }),
    canalTex: waterTex([1, 2]),
    secWater: new THREE.MeshPhysicalMaterial({ color: 0x47a8f5, roughness: 0.05, metalness: 0, clearcoat: 1, transparent: true, opacity: 0.5, depthWrite: false }),
    sand: std(0xffffff, { map: canvasTex(256, speck("#ecd29c", ["#d4b277", "#f8e7bf", "#c9a56a"], 700, 2.2), [5, 30]), roughness: 0.95 }),
    strata: std(0xffffff, { map: strataTex(), roughness: 0.95 }),
    grass: std(0xffffff, { map: canvasTex(256, speck("#6fc24c", ["#5aad3c", "#86d262", "#4e9a35"], 900, 2.5), [12, 26]), roughness: 0.9 }),
    bank: std(0xc08f5c, { roughness: 0.95 }),
    stone: new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.85, flatShading: true }),
    stones: [0xd2ab7d, 0xc49b6e, 0xdcbb92, 0xb88e64, 0xe0c39b].map((c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.85, flatShading: true })),
    clay: std(0xa4532c, { roughness: 0.9 }),
    wall: std(0xffffff, { map: brickTex(), roughness: 0.8 }),
    field: std(0x9c7a4a, { roughness: 0.95 }),
    rice: std(0x58c23a, { roughness: 0.7 }),
    mudBed: std(0x7a5636, { roughness: 1 }),
    bund: std(0x9b7a52, { roughness: 1 }),
    trunk: std(0x8a6440, { roughness: 0.9 }),
    frond: std(0x3fa13a, { roughness: 0.7, side: THREE.DoubleSide }),
    hut: std(0xf3e6c8, { roughness: 0.9 }),
    roof: std(0xc8643a, { roughness: 0.8 }),
    log: std(0x9a6a3e, { roughness: 0.85 }),
    foam: std(0xffffff, { roughness: 0.4 }),
    flag: std(0xd8282b, { roughness: 0.7, side: THREE.DoubleSide }),
    flagY: std(0xffc23a, { roughness: 0.7, side: THREE.DoubleSide }),
    gold: std(0xffc83a, { roughness: 0.35, metalness: 0.35 }),
    pole: std(0x6b4a2a, { roughness: 0.8 }),
    hill: std(0x6fbf55, { roughness: 1 }),
    grain: std(0xd9b67a, { roughness: 0.9 }),
    streak: new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.75, depthWrite: false }),
    splash: null,
  };
  return MAT;
}

const GEO = new Map();
/** A lumpy boulder (unit size, a bit flattened), the same shape for the same seed. */
function rockGeo(seed = 1) {
  const key = "rock" + seed;
  if (!GEO.has(key)) {
    const g = new THREE.IcosahedronGeometry(1, 1);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      const id = Math.round(x * 20) * 1000 + Math.round(y * 20) * 37 + Math.round(z * 20) * 5;
      const s = 0.8 + 0.38 * hash(id, seed);
      p.setXYZ(i, x * s, y * s * 0.76, z * s);
    }
    g.computeVertexNormals();
    GEO.set(key, g);
  }
  return GEO.get(key);
}
const cached = (key, make) => {
  if (!GEO.has(key)) GEO.set(key, make());
  return GEO.get(key);
};

/** A coconut palm (toy): a leaning trunk and 7 drooping fronds. */
function palm(scene, x, y, z, h = 1.5, seed = 1) {
  const M = mats();
  const g = new THREE.Group();
  const trunk = mesh(cached("trunk", () => new THREE.CylinderGeometry(0.045, 0.075, 1, 8)), M.trunk);
  trunk.scale.y = h;
  trunk.position.y = h / 2;
  g.add(trunk);
  const leafG = cached("leaf", () => new THREE.BoxGeometry(0.7, 0.02, 0.15).translate(0.35, 0, 0));
  for (let i = 0; i < 7; i++) {
    const piv = new THREE.Group();
    piv.position.y = h;
    piv.rotation.y = (i / 7) * Math.PI * 2 + hash(seed, 2);
    const leaf = mesh(leafG, M.frond, false);
    leaf.rotation.z = -0.35 - hash(i, seed) * 0.35;
    piv.add(leaf);
    g.add(piv);
  }
  g.rotation.z = (hash(seed, 3) - 0.5) * 0.28;
  g.rotation.x = (hash(seed, 4) - 0.5) * 0.2;
  g.position.set(x, y, z);
  scene.add(g);
  return g;
}
/** A small village hut: cream walls, a terracotta pyramid roof. */
function hut(scene, x, y, z, rot = 0) {
  const M = mats();
  const g = new THREE.Group();
  const w = mesh(cached("hutW", () => new THREE.BoxGeometry(0.8, 0.5, 0.6)), M.hut);
  w.position.y = 0.25;
  const r = mesh(cached("hutR", () => new THREE.ConeGeometry(0.62, 0.42, 4)), M.roof);
  r.position.y = 0.71;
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
    const b = mesh(cached("cloud", () => new THREE.SphereGeometry(1, 16, 12)), mats().foam, false);
    const r = (0.5 + hash(i, seed) * 0.45) * s;
    b.scale.set(r, r * 0.7, r);
    b.position.set((i - 2) * 0.6 * s, hash(i, seed + 2) * 0.3 * s, (hash(i, seed + 3) - 0.5) * 0.5 * s);
    g.add(b);
  }
  g.position.set(x, y, z);
  scene.add(g);
}

// ───────────── the river world ─────────────
const RW = 5, BED = -0.8, BANK = 0.6; // river half width, river bed, bank top
const UP_DAM = 0.42, DOWN_DAM = -0.38; // water levels with the dam
const STONE_COLS = [0xd2ab7d, 0xc49b6e, 0xdcbb92, 0xb88e64, 0xe0c39b, 0xcaa47a];

/** Dam boulders across the river at z ≈ 0: three base rows, two middle, one top (bottom layers first). */
function damLayout(z0 = 0, x0 = -RW + 0.2, x1 = RW - 0.15, step = 0.5) {
  const pts = [];
  const rows = [[-0.62, BED + 0.28, 0.42], [0, BED + 0.28, 0.45], [0.62, BED + 0.28, 0.42], [-0.32, BED + 0.8, 0.4], [0.32, BED + 0.8, 0.4], [0, BED + 1.25, 0.38]];
  rows.forEach(([z, y, r], ri) => {
    let i = 0;
    for (let x = x0 + (ri % 2) * 0.22; x <= x1; x += step, i++) {
      const h = hash(i * 7 + ri, 31);
      pts.push({ x: x + (h - 0.5) * 0.12, y: y + (hash(i, ri + 40) - 0.5) * 0.08, z: z0 + z + (hash(i, ri + 50) - 0.5) * 0.14, r: r * (0.9 + 0.22 * hash(i, ri + 60)), rot: new THREE.Euler(hash(i, ri + 70) * 3, hash(i, ri + 80) * 6, hash(i, ri + 90) * 3), layer: ri < 3 ? 0 : ri < 5 ? 1 : 2 });
    }
  });
  return pts;
}
function damMesh(scene, pts, seed = 2) {
  const m = new THREE.InstancedMesh(rockGeo(seed), mats().stone, pts.length);
  pts.forEach((p, i) => {
    setDot(m, i, p.x, p.y, p.z, p.r, p.r, p.r, p.rot);
    m.setColorAt(i, new THREE.Color(STONE_COLS[i % STONE_COLS.length]));
  });
  m.castShadow = m.receiveShadow = true;
  m.frustumCulled = false;
  scene.add(m);
  return m;
}

/**
 * The Kaveri: grassy banks (top y = BANK), a sand bed, flowing water (two planes: upstream z < 0 and
 * downstream z > 0), palms and huts; optional dam, canals (an L each side) and paddy plots.
 */
function world(scene, { dam = true, canals = false, fields = false, seeWater = false, clear = () => false } = {}) {
  const M = mats();
  scene.background = sky("#3f95ee", "#d9efff");
  scene.fog = new THREE.Fog(0xd9efff, 34, 95);
  lights(scene, { sun: [9, 15, 10], target: [0, 0, 1], color: 0xfff3dd, power: 2.7, hemi: [0xe8f4ff, 0x8a8070, 0.75], box: 15, env: 0.6 });
  for (const s of [-1, 1]) {
    const b = new THREE.Mesh(new THREE.BoxGeometry(40, 2, 100), [M.bank, M.bank, M.grass, M.bank, M.bank, M.bank]);
    b.position.set(s * (RW + 20), BANK - 1, 0);
    b.receiveShadow = true;
    scene.add(b);
  }
  const bed = mesh(new THREE.PlaneGeometry(RW * 2, 100), M.sand, false);
  bed.rotation.x = -Math.PI / 2;
  bed.position.y = BED;
  bed.receiveShadow = true;
  scene.add(bed);
  const wm = seeWater ? M.waterSee : M.water;
  const up = mesh(new THREE.PlaneGeometry(RW * 2, 50), wm, false);
  up.rotation.x = -Math.PI / 2;
  up.position.set(0, 0, -25);
  up.receiveShadow = true;
  const down = mesh(new THREE.PlaneGeometry(RW * 2, 50), wm, false);
  down.rotation.x = -Math.PI / 2;
  down.position.set(0, 0, 25);
  down.receiveShadow = true;
  scene.add(up, down);
  // Far hills and clouds.
  for (let i = 0; i < 7; i++) {
    const h = mesh(cached("hill", () => new THREE.SphereGeometry(1, 20, 12)), M.hill, false);
    h.scale.set(9 + hash(i, 5) * 6, 2.2 + hash(i, 6) * 2, 5);
    h.position.set(-40 + i * 13, -0.6, -60 - hash(i, 7) * 8);
    scene.add(h);
  }
  cloud(scene, -12, 13, -45, 3, 3);
  cloud(scene, 10, 15, -50, 3.6, 5);
  cloud(scene, 26, 11, -38, 2.6, 7);
  // Palms along both banks and a few huts.
  for (const s of [-1, 1])
    for (let i = 0; i < 9; i++) {
      const z = -15 + i * 3.6 + hash(i, s + 3) * 0.8;
      const px = s * (RW + 0.55 + hash(i, s + 9) * 0.5);
      if (Math.abs(z) < 1.6 || Math.abs(z + 2.2) < 1.0 || clear(px, z)) continue;
      palm(scene, px, BANK, z, 1.3 + hash(i, s + 11) * 0.6, i * 3 + (s > 0 ? 1 : 2));
    }
  for (const [x, z, r] of [[-16, -6, 0.3], [-17.5, -3.5, -0.2], [16.5, -7, 0.5], [18, -4, 0.1], [-16, 9, 0.2], [17, 11, -0.4]]) hut(scene, x, BANK, z, r);
  for (const [x, z, s] of [[-15, -9, 1], [15, -10, 2], [-19, 3, 3], [19.5, 4, 4], [-15.5, 14, 5], [16, 16, 6]]) palm(scene, x, BANK, z, 1.6, s + 40);

  // The dam.
  let dm = null, pts = null;
  if (dam) {
    pts = damLayout();
    dm = damMesh(scene, pts);
  }
  const foam = dots(scene, 70, M.foam, 0.07, 8);
  foam.castShadow = false;

  // Canals: from just upstream of the dam out sideways (A), then downstream through the fields (B).
  const canalParts = [];
  if (canals) {
    const strip = (x, z, rotY, len, w, mat, y, h = 0.02) => {
      const g = new THREE.Group();
      g.position.set(x, y, z);
      g.rotation.y = rotY;
      const m = mesh(cached(`strip${w}|${h}`, () => new THREE.BoxGeometry(1, h, w).translate(0.5, 0, 0)), mat, false);
      m.receiveShadow = true;
      m.scale.x = len;
      g.add(m);
      scene.add(g);
      return m;
    };
    for (const s of [-1, 1]) {
      const zA = -2.2, xB = s * (RW + 4);
      const rotA = s > 0 ? 0 : Math.PI;
      strip(s * (RW - 0.05), zA, rotA, 4.35, 0.9, M.mudBed, BANK + 0.004, 0.01);
      strip(xB, zA - 0.45, -Math.PI / 2, 18.5, 0.9, M.mudBed, BANK + 0.004, 0.01);
      // Little mud bunds along both sides of each canal (the inner ones stop where the canals meet).
      strip(s * (RW - 0.05), zA - 0.52, rotA, 4.35 + 0.52, 0.14, M.bund, BANK + 0.05, 0.1);
      strip(s * (RW - 0.05), zA + 0.52, rotA, 4.35 - 0.52, 0.14, M.bund, BANK + 0.05, 0.1);
      strip(xB + s * 0.52, zA - 0.52, -Math.PI / 2, 18.6, 0.14, M.bund, BANK + 0.05, 0.1);
      strip(xB - s * 0.52, zA + 0.52, -Math.PI / 2, 17.5, 0.14, M.bund, BANK + 0.05, 0.1);
      const wmA = std(0xffffff, { map: M.canalTex, roughness: 0.12 });
      const a = strip(s * (RW - 0.05), zA, rotA, 4.35, 0.82, wmA, BANK + 0.02, 0.02);
      const b = strip(xB, zA - 0.41, -Math.PI / 2, 18.5, 0.82, wmA, BANK + 0.02, 0.02);
      canalParts.push({ a, b, la: 4.35, lb: 18.5 });
    }
  }
  // Paddy plots on both sides, with rice tufts (instanced).
  let rice = null, ricePts = [];
  if (fields) {
    const plotG = cached("plot", () => new THREE.BoxGeometry(2.1, 0.05, 2.2));
    for (const s of [-1, 1])
      for (const cx of [7.15, 11.1, 13.4])
        for (let j = 0; j < 6; j++) {
          const z = 0.2 + j * 2.45;
          const p = mesh(plotG, M.field, false);
          p.receiveShadow = true;
          p.position.set(s * cx, BANK + 0.02, z);
          scene.add(p);
          for (let a = 0; a < 3; a++) for (let b = 0; b < 3; b++) ricePts.push([s * cx + (a - 1) * 0.6, BANK + 0.04, z + (b - 1) * 0.62]);
        }
    rice = new THREE.InstancedMesh(cached("tuft", () => new THREE.ConeGeometry(0.1, 0.3, 5).translate(0, 0.15, 0)), M.rice, ricePts.length);
    rice.frustumCulled = false;
    scene.add(rice);
  }
  const fieldBrown = new THREE.Color(0xa98456), fieldGreen = new THREE.Color(0x63b843);
  return {
    dam: dm,
    pts,
    up,
    down,
    /** Water levels (upstream, downstream) and the flowing ripples. */
    water(t, uy, dy) {
      up.position.y = uy;
      down.position.y = dy;
      M.river.offset.y = -fract(t * 0.22);
      M.canalTex.offset.x = -fract(t * 0.35);
    },
    /** Show the first n dam stones; `drop(i)` 0→1 brings stone i down from above. */
    damShow(n, drop = null) {
      if (!dm) return;
      pts.forEach((p, i) => {
        if (i >= n) return setDot(dm, i, 0, -99, 0, 0.0001);
        const d = drop ? drop(i) : 1;
        if (d < 0) return setDot(dm, i, 0, -99, 0, 0.0001);
        setDot(dm, i, p.x, p.y + (1 - d) * 1.3, p.z, p.r, p.r, p.r, p.rot);
      });
      dm.instanceMatrix.needsUpdate = true;
    },
    /** White foam along the dam's downstream foot (a = 0 hides it). */
    foam(t, a, dy = DOWN_DAM) {
      for (let i = 0; i < 70; i++) {
        const x = -RW + 0.2 + (i / 69) * (RW * 2 - 0.4);
        const u = fract(t * (0.5 + hash(i, 2) * 0.6) + hash(i, 3));
        const s = a * (0.6 + 0.8 * Math.sin(u * Math.PI));
        setDot(foam, i, x + (hash(i, 4) - 0.5) * 0.3, dy + 0.02 + u * 0.08, 1.05 + u * 0.9 + hash(i, 5) * 0.4, Math.max(0.0001, s), Math.max(0.0001, s * 0.5), Math.max(0.0001, s));
      }
      foam.instanceMatrix.needsUpdate = true;
    },
    /** Canal water fill 0→1 (out sideways first, then down the fields). */
    canal(f) {
      canalParts.forEach((c) => {
        const fa = clamp01(f / 0.3), fb = clamp01((f - 0.3) / 0.7);
        c.a.scale.x = Math.max(0.001, c.la * fa);
        c.a.visible = fa > 0.01;
        c.b.scale.x = Math.max(0.001, c.lb * fb);
        c.b.visible = fb > 0.01;
      });
    },
    /** Fields brown → green and the rice growing (0→1). */
    fields(gr, t = 0) {
      if (!rice) return;
      M.field.color.copy(fieldBrown).lerp(fieldGreen, clamp01(gr * 1.4));
      ricePts.forEach(([x, y, z], i) => {
        const s = clamp01((gr - hash(i, 3) * 0.3) / 0.7);
        const sway = Math.sin(t * 2 + x * 0.7 + z * 0.5) * 0.08;
        setDot(rice, i, x, y, z, Math.max(0.0001, s), Math.max(0.0001, s * (0.9 + hash(i, 4) * 0.3)), Math.max(0.0001, s), new THREE.Euler(sway, hash(i, 5) * 3, 0));
      });
      rice.instanceMatrix.needsUpdate = true;
    },
  };
}
const kid = (name, colors, h = 0.52) => person(name, { height: h, colors });

// ───────────── 1 + 16. Hook and outro: the finished dam, water spilling, green delta ─────────────
function hero(c, tl, mode) {
  const scene = new THREE.Scene();
  const w = world(scene, { dam: true, canals: true, fields: true, clear: (x, z) => x > 0 && z > -4 && z < 10 });
  w.damShow(999);
  w.canal(1);
  // Two people walking on the crest, for scale.
  const man = kid("Casual_Male", { Skin: SKIN.brown, Shirt: 0xffffff, Pants: 0x2b6cd6, Hair: 0x1a1210 });
  man.group.position.set(1.2, 0.74, 0.05);
  man.group.rotation.y = -Math.PI / 2;
  const girl = kid("Casual_Female", { Skin: SKIN.wheat, Shirt: 0xe2456a, Pants: 0x2b3a55, Hair: 0x1a1210 }, 0.48);
  girl.group.position.set(1.75, 0.74, -0.05);
  girl.group.rotation.y = -Math.PI / 2;
  scene.add(man.group, girl.group);
  const t0 = mode === "end" ? c.s(0) - 0.35 : 0;
  const keys = [{ t: t0, p: [15.5, 7.2, 8.5], l: [-1.2, -0.3, -1.2] }, { t: c.e(0) + 0.3, p: [11.2, 4.6, 5.6], l: [-0.8, -0.1, -0.6] }];
  const tLab = at(c, 0, 0.55);
  return {
    scene,
    update(t) {
      glide(keys, t, 38);
      w.water(t, UP_DAM, DOWN_DAM);
      w.foam(t, 1);
      w.fields(1, t);
      man.pose("Walk", t);
      girl.pose("Walk", t + 0.4);
      man.group.position.x = 1.2 - 0.16 * (t - t0);
      girl.group.position.x = 1.75 - 0.16 * (t - t0);
      const a = win(t, tLab, c.e(0) + 0.8, 0.25, 0.3);
      ui.label("age", "2,000 வருஷம்", new V3(-0.5, 0.95, 0), a, "good");
      ui.draw.push((X, tt) => {
        const p = screen(new V3(0, 0.6, 0));
        sparkles(X, p.x, p.y, 220, win(t, c.s(0) + 0.15, c.e(0) + 0.8, 0.2, 0.3), tt, 9, 5);
      });
    },
  };
}

// ───────────── 2. The open river: "let's dam it ourselves" ─────────────
function river(c) {
  const scene = new THREE.Scene();
  const w = world(scene, { dam: false, clear: (x, z) => x > 0 && z > -3 && z < 6 });
  const boy = kid("Casual_Male", { Skin: SKIN.brown, Shirt: 0xffb020, Pants: 0x24324f, Hair: 0x1a1210 }, 0.5);
  const girl = kid("Casual_Female", { Skin: SKIN.wheat, Shirt: 0xe2456a, Pants: 0x2b3a55, Hair: 0x1a1210 }, 0.48);
  boy.group.position.set(5.75, BANK, 1.0);
  girl.group.position.set(6.1, BANK, 1.75);
  boy.group.rotation.y = -Math.PI / 2 - 0.2;
  girl.group.rotation.y = -Math.PI / 2 + 0.25;
  scene.add(boy.group, girl.group);
  const keys = [{ t: c.s(0) - 0.4, p: [9.0, 1.35, 3.2], l: [4.6, 0.85, 0.5] }, { t: c.e(0) + 0.5, p: [10.6, 2.7, 2.6], l: [2.0, 0.25, 0.1] }];
  const tLine = at(c, 0, 0.45), tLab = at(c, 0, 0.6);
  return {
    scene,
    update(t) {
      glide(keys, t, 40);
      w.water(t, 0, 0);
      w.foam(t, 0);
      const v = t > tLab ? Math.min(1, (t - tLab) * 3) : 0;
      boy.blend(v > 0.01 ? [["Victory", t - tLab, v], ["Idle", t, 1 - v]] : [["Idle", t, 1]]);
      girl.pose("Idle", t + 0.7);
      // A dashed line across the river: where our dam goes.
      const f = k(t, tLine, tLine + 0.7);
      if (f > 0.003)
        ui.draw.push((X) => {
          const a = screen(new V3(RW, BANK, 0)), b = screen(new V3(-RW, BANK, 0));
          X.save();
          X.globalAlpha = Math.min(1, f * 2);
          X.setLineDash([34, 22]);
          X.lineWidth = 14;
          X.lineCap = "round";
          X.strokeStyle = "#ffffff";
          X.shadowColor = "rgba(0,0,0,.3)";
          X.shadowBlur = 10;
          X.beginPath();
          X.moveTo(a.x, a.y);
          X.lineTo(lerp(a.x, b.x, f), lerp(a.y, b.y, f));
          X.stroke();
          X.restore();
        });
      ui.label("here", "அணை இங்கே?", new V3(0, 0.15, 0), win(t, tLab, c.e(0) + 0.5, 0.25, 0.2));
    },
  };
}

// ───────────── the river-bed cutaway (sec, sink) ─────────────
const SX = 2.0, SZ = 0.6, SB = -2.6, WL = 0.75; // half length (along the flow, +x), half depth, sand bottom, water level
/**
 * A slab of the river cut open: sand (with a deformable top) below, see-through water above, flow
 * streaks, sand grains, far banks behind. setSurface(fn) lowers the sand top by fn(x).
 */
function sectionRig(scene) {
  const M = mats();
  scene.background = sky("#3f95ee", "#d9efff");
  lights(scene, { sun: [3, 6, 7], target: [0, -0.6, 0], color: 0xffffff, power: 2.3, hemi: [0xffffff, 0x8a93a6, 0.85], box: 3.6, env: 0.55 });
  const Hs = -SB;
  const geo = new THREE.BoxGeometry(SX * 2, Hs, SZ * 2, 160, 1, 1);
  geo.translate(0, -Hs / 2, 0);
  const pos = geo.attributes.position;
  const top = [];
  for (let i = 0; i < pos.count; i++) if (Math.abs(pos.getY(i)) < 1e-5) top.push(i);
  const sand = new THREE.Mesh(geo, [M.strata, M.strata, M.sand, M.strata, M.strata, M.strata]);
  sand.receiveShadow = true;
  sand.castShadow = false;
  scene.add(sand);
  // Water: an upstream box and a downstream box (x split, levels), just behind the sand's front face.
  const wg = cached("secW", () => new THREE.BoxGeometry(1, 1, SZ * 2 - 0.03).translate(0.5, 0.5, 0));
  const upW = new THREE.Mesh(wg, M.secWater), dnW = new THREE.Mesh(wg, M.secWater);
  scene.add(upW, dnW);
  // Behind: the far bank with palms, so it reads as a river.
  const far = mesh(new THREE.BoxGeometry(30, 1.2, 6), M.grass, false);
  far.position.set(0, WL - 0.25, -SZ - 4.5);
  scene.add(far);
  const farW = mesh(new THREE.PlaneGeometry(30, 1.6), M.water, false);
  farW.rotation.x = -Math.PI / 2;
  farW.position.set(0, 0.2, -SZ - 0.85);
  scene.add(farW);
  for (let i = 0; i < 7; i++) palm(scene, -6 + i * 2 + hash(i, 4), WL + 0.35, -SZ - 2.6 - hash(i, 5) * 1.5, 1.1 + hash(i, 6) * 0.6, i + 20);
  cloud(scene, -3, 4.2, -12, 1.4, 11);
  cloud(scene, 3.5, 5.0, -14, 1.8, 13);
  // Flow streaks (front, inside the water) and loose sand grains.
  const streaks = [];
  for (let i = 0; i < 18; i++) {
    const m = new THREE.Mesh(cached("streak", () => new THREE.BoxGeometry(1, 0.018, 0.01)), M.streak);
    scene.add(m);
    streaks.push(m);
  }
  const grains = dots(scene, 40, M.grain, 0.03, 8);
  grains.castShadow = false;
  return {
    sand,
    upW,
    dnW,
    setSurface(fn) {
      for (const i of top) pos.setY(i, -fn(pos.getX(i)));
      pos.needsUpdate = true;
      geo.computeVertexNormals();
    },
    /** Water: split at x, levels up/down (top y). */
    water(x, uy, dy) {
      upW.position.set(-SX, -1.0, 0);
      upW.scale.set(Math.max(0.001, x + SX), uy + 1.0, 1);
      dnW.position.set(x, -1.0, 0);
      dnW.scale.set(Math.max(0.001, SX - x), dy + 1.0, 1);
      dnW.visible = SX - x > 0.01;
    },
    /** Streaks moving downstream (+x); `level(x)` = water top there; `speed`; a = opacity. */
    flow(t, level, speed = 1, a = 1, under = null) {
      streaks.forEach((m, i) => {
        const u = fract(t * 0.35 * speed * (0.7 + hash(i, 3) * 0.6) + hash(i, 1));
        const x = -SX + 0.15 + u * (SX * 2 - 0.3);
        const lv = level(x);
        let y = 0.12 + hash(i, 2) * (lv - 0.25);
        if (under && i < 5) y = under(x, i);
        m.position.set(x, y, SZ - 0.025);
        m.scale.x = 0.18 + 0.25 * Math.sin(u * Math.PI);
        m.visible = a > 0.02 && y < lv - 0.05 && y > -2.5;
      });
      M.streak.opacity = 0.75 * a;
    },
    /** Grains lifted from a scour at x0 and carried downstream. */
    grains(t, x0, a) {
      for (let i = 0; i < 40; i++) {
        const u = fract(t * (0.5 + hash(i, 2) * 0.5) + hash(i, 1));
        const s = a > 0.02 ? 1 - u : 0;
        setDot(grains, i, x0 + u * (1.2 + hash(i, 3) * 0.8), -0.2 + Math.sin(u * Math.PI) * (0.35 + hash(i, 4) * 0.4), SZ - 0.04 - hash(i, 5) * 0.2, Math.max(0.0001, s));
      }
      grains.instanceMatrix.needsUpdate = true;
    },
  };
}
const dip = (x, x0, d, w) => d * Math.exp(-(((x - x0) / w) ** 2));

// ───────────── 3–6. Sand under the river; a wall on it is undermined and washed away ─────────────
function sec(c) {
  const M = mats();
  const scene = new THREE.Scene();
  const R = sectionRig(scene);
  // The probe pole (line 3): it slides all the way down, no rock.
  const pole = mesh(new THREE.CylinderGeometry(0.035, 0.035, 3.6, 12), M.pole);
  scene.add(pole);
  // The wall (line 4), pivoting on its downstream foot.
  const WWd = 0.46, WHt = 1.45;
  const piv = new THREE.Group();
  const wall = mesh(new THREE.BoxGeometry(WWd, WHt, SZ * 2 - 0.02), M.wall);
  wall.position.set(-WWd / 2, WHt / 2, 0);
  piv.add(wall);
  scene.add(piv);
  const tPole0 = at(c, 0, 0.15), tPole1 = at(c, 0, 0.55);
  const tW0 = at(c, 1, 0.2), tW1 = at(c, 1, 0.62);
  const tF0 = c.s(2), tF1 = at(c, 2, 0.35), tS0 = at(c, 2, 0.3), tS1 = c.e(2) + 0.2;
  const tT0 = c.s(3), tT1 = at(c, 3, 0.42), tFall = at(c, 3, 0.58), tGone = c.e(3) + 0.2;
  const keys = [
    { t: c.s(0) - 0.4, p: [1.2, 4.2, 8.5], l: [0, 0.2, 0] },
    { t: at(c, 0, 0.45), p: [2.6, 1.2, 10.4], l: [0, -0.75, 0] },
    { t: c.e(1), p: [1.4, 1.0, 9.8], l: [0.1, -0.5, 0] },
    { t: c.e(2), p: [-1.2, 0.7, 9.6], l: [0.2, -0.55, 0] },
    { t: c.e(3) + 0.5, p: [-2.4, 1.3, 10.4], l: [0.3, -0.5, 0] },
  ];
  return {
    scene,
    update(t) {
      glide(keys, t, 40);
      // Pole: down through the sand (line 3), then out (line 4).
      const pd = k(t, tPole0, tPole1), pu = k(t, c.s(1), c.s(1) + 0.5);
      pole.position.set(-1.0, 2.6 - pd * 2.75 + pu * 4, SZ - 0.02);
      pole.visible = pu < 0.99;
      // Wall: rises (line 4), scour (line 5), tilts, falls and is carried off (line 6).
      const g = k(t, tW0, tW1);
      const scour = k(t, tS0, tS1) * 0.6 + k(t, tT0, tT1) * 0.35;
      R.setSurface((x) => dip(x, 0.42, 0.75 * scour, 0.42) + dip(x, 0.05, 0.45 * scour, 0.3) + dip(x, 1.5, 0.2 * k(t, tFall, tGone), 0.5));
      const tilt = k(t, tT0, tT1) * 0.38 + k(t, tT1, tFall) * 1.1;
      const slide = k(t, tFall, tGone);
      piv.visible = g > 0.01 && slide < 0.97;
      wall.scale.y = Math.max(0.001, g);
      wall.position.y = (WHt / 2) * g + (t > tW1 && t < tW1 + 0.25 ? Math.sin((t - tW1) * 25) * 0.02 : 0);
      piv.position.set(WWd / 2 + slide * 2.2, -0.45 * scour - slide * 0.35, 0);
      piv.rotation.z = -tilt - slide * 0.4;
      // Water: calm, then a flood held by the wall; equal again once the wall is gone.
      const fl = k(t, tF0, tF1) * (1 - k(t, tFall - 0.1, tFall + 0.5));
      const hasWall = g > 0.5 && slide < 0.5;
      const uy = WL + 0.55 * fl, dy = WL - 0.25 * fl;
      R.water(hasWall ? 0 : 0, uy, hasWall ? dy : uy);
      R.flow(t, (x) => (x < 0 ? uy : dy), 1 + fl, 1, t > tS0 && t < tT1 ? (x, i) => -0.25 - 0.15 * Math.sin((x + 0.6) * 2) : null);
      R.grains(t, 0.15, win(t, tS0, tGone, 0.3, 0.4));
      // Labels and icons.
      const tipP = new V3(-1.0, 2.6 - pd * 2.75 + pu * 4 - 1.8, SZ);
      ui.label("sand", "மணல்", new V3(1.2, -1.0, SZ), win(t, at(c, 0, 0.45), c.e(0) + 0.3, 0.25, 0.2));
      ui.label("rock", "பாறை இல்ல!", tipP, win(t, at(c, 0, 0.62), c.e(0) + 0.2, 0.2, 0.2), "hot");
      ui.label("wall", "சுவர்", new V3(0, WHt + 0.05, SZ), win(t, tW1, c.e(1) + 0.3, 0.25, 0.2), "cool");
      ui.label("eat", "மணல் அரிக்குது", new V3(0.45, -0.55, SZ), win(t, at(c, 2, 0.5), c.e(2) + 0.2, 0.25, 0.2), "hot");
      ui.draw.push((X) => {
        cross(X, 540, 400, 140, win(t, at(c, 0, 0.82), c.e(0) + 0.3, 0.15, 0.2));
        // Water sneaking under the wall.
        const sa = win(t, at(c, 2, 0.35), c.e(2) + 0.2, 0.25, 0.2);
        if (sa > 0.003) {
          const p = screen(new V3(-0.9, -0.35, SZ)), q = screen(new V3(0.9, -0.35, SZ));
          arrow(X, p.x, p.y, Math.atan2(q.y - p.y, q.x - p.x), Math.hypot(q.x - p.x, q.y - p.y), sa, "#2f93e6", 30);
        }
        cross(X, 540, 400, 160, win(t, tFall, c.e(3) + 0.4, 0.15, 0.2));
      });
    },
  };
}

// ───────────── 7–8. Karikala Chola's time: boulders dropped into the river ─────────────
function boat(c) {
  const M = mats();
  const scene = new THREE.Scene();
  const w = world(scene, { dam: true, seeWater: true, clear: (x, z) => x < 0 && z > -1 && z < 8 });
  const WY = -0.22; // low water in this shot, so the stones show
  // The king on the left bank, a red-and-gold flag beside him.
  const king = kid("Casual_Male", { Skin: SKIN.brown, Shirt: 0xffc23a, Pants: 0xc0282b, Hair: 0x14100c }, 0.56);
  king.group.position.set(-5.75, BANK, 3.0);
  king.group.rotation.y = 0.85;
  scene.add(king.group);
  const crown = new THREE.Group();
  const band = mesh(new THREE.CylinderGeometry(0.075, 0.07, 0.05, 20), M.gold, false);
  crown.add(band);
  for (let i = 0; i < 7; i++) {
    const s = mesh(cached("spike", () => new THREE.ConeGeometry(0.018, 0.05, 6)), M.gold, false);
    const a = (i / 7) * Math.PI * 2;
    s.position.set(Math.cos(a) * 0.068, 0.045, Math.sin(a) * 0.068);
    crown.add(s);
  }
  scene.add(crown);
  const flagG = new THREE.Group();
  const fpole = mesh(new THREE.CylinderGeometry(0.018, 0.018, 1.3, 8), M.pole);
  fpole.position.y = 0.65;
  flagG.add(fpole);
  const cloth = mesh(new THREE.PlaneGeometry(0.5, 0.32, 8, 1), M.flag, false);
  cloth.position.set(0.25, 1.12, 0);
  const stripe = mesh(new THREE.PlaneGeometry(0.5, 0.07, 8, 1), M.flagY, false);
  stripe.position.set(0.25, 1.12, 0.003);
  flagG.add(cloth, stripe);
  flagG.position.set(-6.15, BANK, 2.65);
  flagG.rotation.y = 0.4;
  scene.add(flagG);
  // A log raft with a big boulder and two workers, just below the line of the dam.
  const raft = new THREE.Group();
  for (let i = 0; i < 7; i++) {
    const lg = mesh(cached("log", () => new THREE.CylinderGeometry(0.07, 0.07, 1.7, 10)), M.log);
    lg.rotation.x = Math.PI / 2;
    lg.position.set(-0.45 + i * 0.15, 0, 0);
    raft.add(lg);
  }
  raft.position.set(1.6, WY + 0.04, 1.7);
  scene.add(raft);
  const rock = mesh(rockGeo(5), M.stones[2]);
  rock.scale.setScalar(0.42);
  scene.add(rock);
  const workers = [0, 1].map((i) => {
    const p = kid("Worker_Male", { Skin: i ? SKIN.dark : SKIN.brown, Shirt: 0xffffff, Pants: i ? 0x2b6cd6 : 0x8a5a2b, Vest: 0xff8a1f, Hat: 0xf4efe0 }, 0.5);
    p.group.position.set(1.42 + i * 0.4, WY + 0.11, 2.25);
    p.group.rotation.y = Math.PI;
    scene.add(p.group);
    return p;
  });
  const splash = sprites(scene, 14, { color: 0xffffff });
  const ring = mesh(new THREE.TorusGeometry(1, 0.03, 8, 40), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, depthWrite: false }), false);
  ring.rotation.x = Math.PI / 2;
  scene.add(ring);
  const base = w.pts.filter((p) => p.layer === 0).length;
  const tCount0 = at(c, 0, 0.3), tCount1 = at(c, 0, 0.75);
  const tPush = at(c, 1, 0.3), tOff = at(c, 1, 0.48), tLand = at(c, 1, 0.62);
  const dropT = (i) => at(c, 1, 0.05) + (i / base) * (c.e(1) - c.s(1)) * 0.95;
  // Two camera runs (the king, then the raft), so the big move between them cannot swing the first.
  const keysA = [
    { t: c.s(0) - 0.4, p: [-2.3, 1.3, 6.2], l: [-5.85, 0.9, 2.95] },
    { t: c.e(0) + 0.2, p: [-2.9, 1.15, 5.3], l: [-5.9, 0.92, 3.0] },
  ];
  const keysB = [
    { t: c.e(0) + 0.2, p: [3.0, 2.0, 7.2], l: [0.6, -0.1, 1.2] },
    { t: at(c, 1, 0.35), p: [5.2, 2.3, 6.4], l: [1.0, -0.2, 0.9] },
    { t: c.e(1) + 0.5, p: [8.0, 4.4, 8.2], l: [-0.6, -0.4, 0.2] },
  ];
  const rockStart = new V3(1.55, WY + 0.4, 1.55);
  return {
    scene,
    update(t) {
      glide(t < c.e(0) + 0.2 ? keysA : keysB, t, 40);
      w.water(t, WY, WY);
      w.foam(t, 0);
      // The line of boulders: one after another they drop into the river (line 8).
      w.damShow(base, (i) => (t < dropT(i) - 0.05 ? -99 : k(t, dropT(i), dropT(i) + 0.3)));
      // People.
      king.pose("Idle", t);
      crown.position.set(-5.75, BANK + 0.535, 3.0);
      cloth.rotation.y = Math.sin(t * 3) * 0.15;
      stripe.rotation.y = cloth.rotation.y;
      const push = t > tPush ? Math.min(1, (t - tPush) * 4) * (1 - k(t, tLand + 0.3, tLand + 0.8)) : 0;
      workers.forEach((p, i) => p.blend(push > 0.01 ? [["Punch", (t - tPush) * 0.9 + i * 0.1, push], ["Idle", t + i, 1 - push]] : [["Idle", t + i, 1]]));
      raft.position.y = WY + 0.04 + Math.sin(t * 2.2) * 0.015;
      raft.rotation.z = Math.sin(t * 1.7) * 0.02 + (t > tOff && t < tLand + 0.4 ? Math.sin((t - tOff) * 18) * 0.03 : 0);
      // The raft's boulder: rolls off the raft's front edge and plunges.
      const r1 = k(t, tPush, tOff), r2 = clamp01((t - tOff) / (tLand - tOff));
      const fallen = new V3(1.55, BED + 0.3, 0.75);
      if (t < tOff) rock.position.set(rockStart.x, rockStart.y + raft.position.y - WY, rockStart.z - r1 * 0.55);
      else rock.position.set(rockStart.x, lerp(rockStart.y, fallen.y, r2 * r2), lerp(rockStart.z - 0.55, fallen.z, r2));
      rock.rotation.set(-(r1 * 1.4 + r2 * 2.2), 0.3, 0.1);
      // Splashes: one for every stone that lands, plus a big one for ours.
      splash.forEach((s) => setSprite(s, 0, 0, 0, 0, 0));
      let si = 0;
      const burst = (x, z, t0, big = 1) => {
        const u = (t - t0) / 0.6;
        if (u < 0 || u > 1 || si >= splash.length) return;
        setSprite(splash[si++], x, WY + 0.15 + u * 0.4 * big, z, (0.35 + u * 0.6) * big, 0.85 * (1 - u));
      };
      burst(1.55, 0.95, tLand, 1.7);
      for (let i = 0; i < base; i++) burst(w.pts[i].x, w.pts[i].z, dropT(i) + 0.2);
      const ru = clamp01((t - tLand) / 0.9);
      ring.visible = ru > 0 && ru < 1;
      ring.position.set(1.55, WY + 0.02, 0.95);
      ring.scale.setScalar(0.2 + ru * 0.9);
      ring.material.opacity = 0.8 * (1 - ru);
      // Line 7: years counter + the king's name tag.
      const yrs = Math.round(ease(clamp01((t - tCount0) / (tCount1 - tCount0))) * 2000);
      const ya = win(t, tCount0 - 0.2, c.e(0) + 0.3, 0.25, 0.25);
      if (ya > 0.003)
        ui.draw.push((X) => {
          X.save();
          X.globalAlpha = ya;
          X.textAlign = "center";
          X.lineJoin = "round";
          X.font = '120px "Pop"';
          X.lineWidth = 16;
          X.strokeStyle = "#14213d";
          X.strokeText(yrs.toLocaleString("en-US"), 540, 360);
          X.fillStyle = "#ffffff";
          X.fillText(yrs.toLocaleString("en-US"), 540, 360);
          X.font = '64px "Head"';
          X.strokeText("வருஷம் முன்னாடி", 540, 450);
          X.fillStyle = "#ffd23c";
          X.fillText("வருஷம் முன்னாடி", 540, 450);
          X.restore();
        });
      ui.label("king", "கரிகால சோழன்", new V3(-5.75, BANK + 0.72, 3.0), win(t, at(c, 0, 0.6), c.e(0) + 0.2, 0.25, 0.2), "good");
      ui.label("rock", "செதுக்காத கல்", rock.position.clone().add(new V3(0, 0.35, 0)), win(t, c.s(1) + 0.1, tOff, 0.25, 0.15));
    },
  };
}

// ───────────── 9–11. The cutaway: boulders sink into the sand, more on top, clay in the gaps ─────────────
function sink(c) {
  const M = mats();
  const scene = new THREE.Scene();
  const R = sectionRig(scene);
  const L1 = [-1.3, -0.65, 0, 0.65, 1.3].map((x, i) => ({ x, r: 0.36, layer: 0, i }));
  const L2 = [-0.98, -0.33, 0.33, 0.98].map((x, i) => ({ x, r: 0.34, layer: 1, i }));
  const L3 = [-0.66, 0, 0.66].map((x, i) => ({ x, r: 0.32, layer: 2, i }));
  const all = [...L1, ...L2, ...L3];
  all.forEach((s, j) => {
    s.m = mesh(rockGeo(10 + j), M.stones[j % M.stones.length]);
    s.m.scale.setScalar(s.r);
    s.m.rotation.set(hash(j, 1) * 2, hash(j, 2) * 6, hash(j, 3) * 0.6);
    scene.add(s.m);
  });
  // When each stone lands (line 10: 2 + 2 + 3, matching the three thuds), how far it sinks.
  L2.forEach((s, i) => (s.land = at(c, 1, i < 2 ? 0.12 : 0.42) + (i % 2) * 0.08));
  L3.forEach((s, i) => (s.land = at(c, 1, 0.72) + i * 0.06));
  const rest = (s) => (s.layer === 0 ? 0.22 : s.layer === 1 ? 0.15 : 0.62);
  const sinkTo = (s) => (s.layer === 0 ? -0.55 : s.layer === 1 ? -0.12 : 0.47);
  const clay = [];
  for (const [x, y, sx] of [[-0.98, -0.12, 0.3], [-0.33, -0.1, 0.32], [0.33, -0.1, 0.32], [0.98, -0.12, 0.3], [-0.66, 0.22, 0.3], [0, 0.24, 0.32], [0.66, 0.22, 0.3], [-0.33, 0.52, 0.26], [0.33, 0.52, 0.26], [-1.3, 0.05, 0.22], [1.3, 0.05, 0.22]]) {
    const b = mesh(cached("blob", () => new THREE.SphereGeometry(1, 18, 12)), M.clay);
    b.position.set(x, y, SZ - 0.3);
    b.userData.s = new V3(sx * 1.15, 0.26, 0.33);
    scene.add(b);
    clay.push(b);
  }
  const tS0 = at(c, 0, 0.15), tS1 = c.e(0);
  const tClay0 = at(c, 2, 0.12), tClay1 = at(c, 2, 0.55), tUp = at(c, 2, 0.55);
  const keys = [
    { t: c.s(0) - 0.4, p: [2.4, 1.0, 9.8], l: [0, -0.5, 0] },
    { t: c.e(0), p: [1.2, 0.5, 8.6], l: [0, -0.55, 0] },
    { t: c.e(1), p: [-1.0, 1.4, 9.6], l: [0, -0.2, 0] },
    { t: c.e(2) + 0.5, p: [-2.6, 1.6, 10.2], l: [0.1, -0.2, 0] },
  ];
  return {
    scene,
    update(t) {
      glide(keys, t, 40);
      // Line 9: the base row starts on the sand and sinks as the sand under it is scoured away.
      const s1 = k(t, tS0, tS1);
      let surf = [];
      all.forEach((s) => {
        let y, d = 1;
        if (s.layer === 0) y = lerp(rest(s), sinkTo(s), s1);
        else {
          d = k(t, s.land - 0.35, s.land);
          const sk = k(t, s.land + 0.1, s.land + 0.9);
          y = lerp(rest(s), sinkTo(s), sk) + (1 - d) * 2.6;
        }
        s.m.visible = d > 0.001;
        s.m.position.set(s.x, y, SZ - 0.06);
      });
      // Scour dips next to the base stones while they sink, filling back once they have settled.
      const sc = Math.sin(clamp01((t - tS0) / (tS1 - tS0 + 0.4)) * Math.PI);
      R.setSurface((x) => L1.reduce((a, s) => a + dip(x, s.x + 0.33, 0.26 * sc, 0.16), 0) + 0.05 * s1 * Math.max(0, 1 - Math.abs(x) / 1.8));
      // Water: flowing; held back once the clay seals the mound.
      const hold = k(t, tUp, c.e(2) + 0.3);
      const uy = WL + 0.6 * hold, dy = WL - 0.25 * hold;
      R.water(hold > 0.01 ? -0.2 : 0, uy, hold > 0.01 ? dy : uy);
      R.flow(t, (x) => (x < -0.2 ? uy : dy), 1.2 - 0.6 * hold, 1);
      R.grains(t, -1.1, win(t, tS0, tS1 + 0.3, 0.3, 0.4));
      // Clay fills the gaps (line 11).
      clay.forEach((b, i) => {
        const f = k(t, tClay0 + i * 0.05, tClay0 + 0.4 + i * 0.05);
        b.visible = f > 0.01;
        b.scale.copy(b.userData.s).multiplyScalar(Math.max(0.001, f));
      });
      // Arrows: stones going down (line 9); labels.
      const da = win(t, at(c, 0, 0.3), c.e(0) + 0.2, 0.25, 0.2);
      if (da > 0.003)
        ui.draw.push((X) => {
          for (const s of [L1[0], L1[2], L1[4]]) {
            const p = screen(new V3(s.x, s.m.position.y + 0.75, SZ));
            arrow(X, p.x, p.y - 60, Math.PI / 2, 120, da, "#ff9f1c", 26);
          }
        });
      ui.label("down", "கல்லு இறங்குது", new V3(0, 0.45, SZ), win(t, at(c, 0, 0.45), c.e(0) + 0.2, 0.25, 0.2), "cool");
      ui.label("layer", "அடுக்கு அடுக்கா", new V3(0, 1.0, SZ), win(t, at(c, 1, 0.8), c.e(1) + 0.2, 0.25, 0.2), "good");
      ui.label("clay", "களிமண்", new V3(0.66, 0.3, SZ), win(t, at(c, 2, 0.3), c.e(2) + 0.4, 0.25, 0.2), "hot");
      ui.draw.push((X) => tick(X, 540, 400, 130, win(t, at(c, 2, 0.8), c.e(2) + 0.4, 0.15, 0.2)));
    },
  };
}

// ───────────── 12–13. Water held, turned into canals; the delta's fields go green ─────────────
function canal(c) {
  const scene = new THREE.Scene();
  const w = world(scene, { dam: true, canals: true, fields: true, clear: (x, z) => x < 0 && z > 3 });
  w.damShow(999);
  // Two farmers on the canal bunds, between the plots.
  const farmer = kid("Casual_Female", { Skin: SKIN.brown, Shirt: 0x2bb0a0, Pants: 0x7a3fb0, Hair: 0x1a1210 }, 0.55);
  farmer.group.position.set(-RW - 4 + 0.55, BANK + 0.1, 5.6);
  farmer.group.rotation.y = Math.PI / 2 + 0.6;
  scene.add(farmer.group);
  const farmer2 = kid("Casual_Male", { Skin: SKIN.dark, Shirt: 0xffffff, Pants: 0x2b6cd6, Hair: 0x1a1210 }, 0.55);
  farmer2.group.position.set(-RW - 4 - 0.55, BANK + 0.1, 8.4);
  farmer2.group.rotation.y = Math.PI / 2 - 0.4;
  scene.add(farmer2.group);
  const tRise1 = at(c, 0, 0.45), tC0 = at(c, 0, 0.5), tC1 = c.e(0) + 0.6;
  const tG0 = at(c, 1, 0.15), tG1 = at(c, 1, 0.75), tYay = at(c, 1, 0.82);
  const keys = [
    { t: c.s(0) - 0.4, p: [5.5, 4.8, 6.8], l: [-3.0, -0.2, -1.4] },
    { t: c.e(0), p: [1.2, 5.8, 9.0], l: [-6.5, 0.2, 0.5] },
    { t: at(c, 1, 0.5), p: [-3.6, 4.8, 12.6], l: [-9.0, 0.4, 4.5] },
    { t: c.e(1) + 0.5, p: [-4.2, 3.8, 13.4], l: [-9.2, 0.5, 5.2] },
  ];
  return {
    scene,
    update(t) {
      glide(keys, t, 40);
      const rise = k(t, c.s(0), tRise1);
      w.water(t, lerp(DOWN_DAM, UP_DAM, rise), DOWN_DAM);
      w.foam(t, rise);
      w.canal(k(t, tC0, tC1));
      w.fields(k(t, tG0, tG1), t);
      const v = t > tYay ? Math.min(1, (t - tYay) * 3) : 0;
      farmer.blend(v > 0.01 ? [["Victory", t - tYay, v], ["Idle", t, 1 - v]] : [["Idle", t, 1]]);
      farmer2.pose("Idle", t + 1.3);
      const fa = win(t, tC0, c.e(1) - 0.4, 0.3, 0.3);
      if (fa > 0.003)
        ui.draw.push((X) => {
          for (const [a, b] of [[new V3(-RW - 0.3, BANK, -2.2), new V3(-RW - 3.4, BANK, -2.2)], [new V3(-RW - 4, BANK, 0.2), new V3(-RW - 4, BANK, 4.2)]]) {
            const p = screen(a), q = screen(b);
            arrow(X, p.x, p.y, Math.atan2(q.y - p.y, q.x - p.x), Math.max(60, Math.hypot(q.x - p.x, q.y - p.y)), fa, "#2f93e6", 28);
          }
        });
      ui.label("canal", "கால்வாய்", new V3(-RW - 2.4, BANK + 0.1, -2.2), win(t, at(c, 0, 0.6), c.e(0) + 0.3, 0.25, 0.2), "cool");
      ui.label("field", "வயல்", new V3(-11.1, BANK + 0.4, 5.1), win(t, at(c, 1, 0.45), c.e(1) + 0.4, 0.25, 0.2), "good");
      ui.draw.push((X) => tick(X, 540, 400, 130, win(t, at(c, 1, 0.85), c.e(1) + 0.4, 0.15, 0.2)));
    },
  };
}

// ───────────── 14. Arthur Cotton studies it, then builds one like it ─────────────
function cotton(c) {
  const scene = new THREE.Scene();
  const w = world(scene, { dam: true, canals: true, fields: true, clear: (x, z) => x > 0 && z > -12 });
  w.damShow(999);
  w.canal(1);
  const eng =kid("Worker_Male", { Skin: SKIN.light, Shirt: 0xffffff, Pants: 0xc8b48a, Vest: 0xc8b48a, Hat: 0xf6f1e4 }, 0.55);
  eng.group.position.set(5.7, BANK, -4.3);
  eng.group.rotation.y = -Math.PI / 2 + 0.45;
  scene.add(eng.group);
  // His own dam further downstream, built stone by stone.
  const pts2 = damLayout(11, -RW + 0.2, RW - 0.15, 0.62).filter((p) => p.layer < 2);
  const dm2 = damMesh(scene, pts2, 4);
  const tB0 = at(c, 0, 0.55), tB1 = at(c, 0, 0.85);
  const keys = [
    { t: c.s(0) - 0.4, p: [8.4, 1.45, -7.6], l: [4.6, 0.8, -3.4] },
    { t: at(c, 0, 0.45), p: [7.6, 3.2, -9.0], l: [2.2, 0.3, -1.0] },
    { t: c.e(0) + 0.5, p: [3.0, 9.5, -8.0], l: [0.0, -0.4, 6.0] },
  ];
  return {
    scene,
    update(t) {
      glide(keys, t, 40);
      w.water(t, UP_DAM, DOWN_DAM);
      w.foam(t, 1);
      w.fields(1, t);
      eng.pose("Idle", t);
      pts2.forEach((p, i) => {
        const ti = tB0 + (i / pts2.length) * (tB1 - tB0);
        const d = k(t, ti, ti + 0.3);
        if (d < 0.001) setDot(dm2, i, 0, -99, 0, 0.0001);
        else setDot(dm2, i, p.x, p.y + (1 - d) * 2, p.z, p.r * d, p.r * d, p.r * d, p.rot);
      });
      dm2.instanceMatrix.needsUpdate = true;
      ui.label("eng", "ஆர்தர் காட்டன்", new V3(5.7, BANK + 0.68, -4.3), win(t, at(c, 0, 0.12), at(c, 0, 0.5), 0.25, 0.2), "cool");
      ui.label("old", "பழைய அணை",new V3(1.5, 0.8, 0), win(t, tB1, c.e(0) + 0.4, 0.25, 0.2), "");
      ui.label("new", "அவரோட அணை", new V3(1.5, 0.45, 11), win(t, tB1, c.e(0) + 0.4, 0.25, 0.2), "good");
      const ya = win(t, c.s(0), at(c, 0, 0.62), 0.25, 0.25);
      ui.draw.push((X, tt) => {
        X.save();
        X.globalAlpha = ya;
        X.textAlign = "center";
        X.lineJoin = "round";
        X.font = '110px "Pop"';
        X.lineWidth = 16;
        X.strokeStyle = "#14213d";
        X.strokeText("1800s", 540, 360);
        X.fillStyle = "#ffffff";
        X.fillText("1800s", 540, 360);
        X.restore();
        const p = screen(new V3(0, 0.3, 0));
        const ra = win(t, at(c, 0, 0.3), at(c, 0, 0.62), 0.2, 0.2);
        if (ra > 0.003) {
          X.save();
          X.globalAlpha = ra;
          X.lineWidth = 12;
          X.strokeStyle = "#ffd23c";
          X.setLineDash([26, 16]);
          X.beginPath();
          X.ellipse(p.x, p.y, 300, 120, -0.25, 0, Math.PI * 2);
          X.stroke();
          X.restore();
        }
        sparkles(X, screen(new V3(0, 0.2, 11)).x, screen(new V3(0, 0.2, 11)).y, 160, win(t, tB1 - 0.1, c.e(0) + 0.4, 0.15, 0.3), tt, 7, 8);
      });
    },
  };
}

// ───────────── 15. The name: கல்லணை ─────────────
function name(c) {
  const scene = new THREE.Scene();
  const w = world(scene, { dam: true, canals: true, fields: true });
  w.damShow(999);
  w.canal(1);
  const tName = at(c, 0, 0.3), tWork = at(c, 0, 0.75);
  // The dam sits in the upper half of the frame (the name tag and the thumbnail text go below it).
  const keys = [{ t: c.s(0) - 0.4, p: [6.0, 10.5, 17.5], l: [0.2, -0.5, 5.2] }, { t: c.e(0) + 0.5, p: [9.5, 8.6, 15.0], l: [0.8, -0.5, 4.6] }];
  return {
    scene,
    update(t) {
      glide(keys, t, 40);
      w.water(t, UP_DAM, DOWN_DAM);
      w.foam(t, 1);
      w.fields(1, t);
      ui.label("work", "இன்னிக்கும் வேலை செய்யுது", new V3(0, 0.9, 0), win(t, tWork, c.e(0) + 0.4, 0.25, 0.2), "good");
      ui.draw.push((X, tt) => {
        const p = screen(new V3(0, 0.5, 0));
        sparkles(X, p.x, p.y, 240, win(t, tName - 0.1, c.e(0) + 0.4, 0.15, 0.3), tt, 9, 3);
        nameTag(X, "கல்லணை", 540, 1250, win(t, tName, c.e(0) + 0.4, 0.2, 0.2), { font: '96px "Head"' });
        tick(X, 540, 300, 110, win(t, tWork, c.e(0) + 0.4, 0.15, 0.2));
      });
    },
  };
}

/** Thumbnail: the finished dam with the green delta (from the name shot, no labels). */
export const THUMB = {
  at: 60.78,
  y: 130,
  lines: [
    { text: "2,000 வருஷமா", kind: "ink", size: 104 },
    { text: "உடையாத <em>அணை!</em>", kind: "banner", size: 96 },
    { text: "வாங்க <em>பாக்கலாம்</em>", kind: "banner", size: 72, y: 0, color: "#0b1d4a", stroke: "#030a1f", tilt: 0.025 },
  ],
};

export const SCENES = {
  hook: (c, tl) => hero(c, tl, "start"),
  outro: (c, tl) => hero(c, tl, "end"),
  river,
  sec,
  boat,
  sink,
  canal,
  cotton,
  name,
};
