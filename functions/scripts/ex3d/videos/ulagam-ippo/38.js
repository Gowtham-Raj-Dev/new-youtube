/**
 * Ulagam Ippo 38 "Kattumaram Tied Logs": why Tamil fishermen tied logs together instead of building a hollow boat.
 * Build-it story: a hollow boat is the obvious boat → the east coast's big breaking surf → a wave pours in,
 * the hollow boat fills and sinks → light logs, 3–7 of them, tied tight with rope → no hollow, nowhere for
 * water to collect → the wave washes over and drains through the gaps, it (almost) can't sink → ashore the
 * ropes come off and the logs dry in the sun (so they don't soak up water and rot, people say) → used from
 * Odisha to Kanyakumari → கட்டு + மரம் = கட்டுமரம் → the English "Catamaran" came from it → loop.
 *
 * World: the shore runs along x; the sea is z < ~0.8 (rest level y = 0), the sand rises for z > 0.8.
 * Swells roll in toward +z and break near z ≈ -2. Craft lie along their local +x (bow); in the sea they
 * are turned so the bow points out to sea (-z).
 * Calm style: no whoosh/pop sounds, objects grow in with ease only (no overshoot).
 */
import { THREE, V3, ui, camera, W, H, clamp01, ease, lerp, k, win, fract, hash, sky, lights, box, sprites, setSprite, dots, setDot, glide } from "/core.js";
import { loadPeople, person, SKIN } from "/kit/people.js";
import { cross, tick, arrow, sparkles, nameTag } from "/kit/icons.js";

export async function preload() {
  await loadPeople(["Worker_Male", "Casual_Male"]);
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
/** Wood grain along u (the log's length). */
const grain = (base, line) => (g, s) => {
  g.fillStyle = base;
  g.fillRect(0, 0, s, s);
  g.strokeStyle = line;
  for (let i = 0; i < 26; i++) {
    g.globalAlpha = 0.25 + hash(i, 3) * 0.35;
    g.lineWidth = 1 + hash(i, 4) * 2.5;
    const y = hash(i, 5) * s;
    g.beginPath();
    g.moveTo(0, y);
    for (let x = 0; x <= s; x += 16) g.lineTo(x, y + Math.sin(x * 0.03 + i) * 3);
    g.stroke();
  }
  g.globalAlpha = 1;
};
const smooth = (a, b, x) => {
  const u = clamp01((x - a) / (b - a));
  return u * u * (3 - 2 * u);
};

let MAT = null;
function mats() {
  if (MAT) return MAT;
  MAT = {
    sea: new THREE.MeshStandardMaterial({ color: 0xffffff, vertexColors: true, roughness: 0.45, metalness: 0, envMapIntensity: 0.45 }),
    farSea: std(0x2f8fe4, { roughness: 0.35 }),
    sand: std(0xffffff, { map: canvasTex(256, speck("#f1d8a6", ["#e2c387", "#fbecc8", "#d9b97c"], 800, 2.2), [14, 10]), roughness: 0.95 }),
    log: std(0xffffff, { map: canvasTex(256, grain("#c58a4e", "#8a5a2e"), [1, 1]), roughness: 0.8 }),
    logEnd: std(0xe7c08a, { roughness: 0.8 }),
    rope: std(0xeacb86, { roughness: 0.9 }),
    hull: std(0xd0662e, { roughness: 0.65 }),
    hullCap: std(0xd0662e, { roughness: 0.65, side: THREE.DoubleSide }),
    rim: std(0xffffff, { roughness: 0.5 }),
    fill: std(0x46a8f0, { roughness: 0.12, transparent: true, opacity: 0.9 }),
    drop: std(0x8fd6ff, { roughness: 0.15 }),
    trunk: std(0x8a6440, { roughness: 0.9 }),
    frond: std(0x3fa13a, { roughness: 0.7, side: THREE.DoubleSide }),
    hut: std(0xf3e6c8, { roughness: 0.9 }),
    roof: std(0xc8643a, { roughness: 0.8 }),
    foam: std(0xffffff, { roughness: 0.5 }),
    pole: std(0x7a5230, { roughness: 0.8 }),
    blade: std(0xc8743a, { roughness: 0.7 }),
    plank: std(0xd39a5c, { roughness: 0.8 }),
    cat: std(0xf6f8fb, { roughness: 0.35 }),
    catStripe: std(0x2a6fdb, { roughness: 0.4 }),
    sail: std(0xffffff, { roughness: 0.6, side: THREE.DoubleSide }),
    mast: std(0xc9ced6, { roughness: 0.4, metalness: 0.3 }),
    board: std(0xa8723f, { roughness: 0.7 }),
    mapSea: std(0x4aa3e8, { roughness: 0.4 }),
    land: std(0xe9d3a0, { roughness: 0.95 }),
    pin: std(0xe8261c, { roughness: 0.4 }),
    pinHead: std(0xffffff, { roughness: 0.4 }),
    sun: new THREE.MeshBasicMaterial({ color: 0xffd23c }),
  };
  return MAT;
}

const GEO = new Map();
const cached = (key, make) => {
  if (!GEO.has(key)) GEO.set(key, make());
  return GEO.get(key);
};

// ───────────── the beach ─────────────
/** Sand height at z (the shore line is near z ≈ 0.8). */
const sandY = (z) => -0.7 + 0.7 * smooth(-4, 1.2, z) + 0.04 * Math.max(0, z - 1.2);

function palm(scene, x, z, h = 1.6, seed = 1) {
  const M = mats();
  const g = new THREE.Group();
  const trunk = mesh(cached("trunk", () => new THREE.CylinderGeometry(0.05, 0.08, 1, 8)), M.trunk);
  trunk.scale.y = h;
  trunk.position.y = h / 2;
  g.add(trunk);
  const leafG = cached("leaf", () => new THREE.BoxGeometry(0.8, 0.02, 0.17).translate(0.4, 0, 0));
  for (let i = 0; i < 7; i++) {
    const piv = new THREE.Group();
    piv.position.y = h;
    piv.rotation.y = (i / 7) * Math.PI * 2 + hash(seed, 2);
    const leaf = mesh(leafG, M.frond, false);
    leaf.rotation.z = -0.35 - hash(i, seed) * 0.35;
    piv.add(leaf);
    g.add(piv);
  }
  g.rotation.z = (hash(seed, 3) - 0.5) * 0.3;
  g.rotation.x = (hash(seed, 4) - 0.5) * 0.2;
  g.position.set(x, sandY(z), z);
  scene.add(g);
}
function hut(scene, x, z, rot = 0) {
  const M = mats();
  const g = new THREE.Group();
  const w = mesh(cached("hutW", () => new THREE.BoxGeometry(1.0, 0.6, 0.8)), M.hut);
  w.position.y = 0.3;
  const r = mesh(cached("hutR", () => new THREE.ConeGeometry(0.8, 0.5, 4)), M.roof);
  r.position.y = 0.85;
  r.rotation.y = Math.PI / 4;
  r.scale.z = 0.85;
  g.add(w, r);
  g.position.set(x, sandY(z), z);
  g.rotation.y = rot;
  scene.add(g);
}
function cloud(scene, x, y, z, s = 1, seed = 1) {
  const g = new THREE.Group();
  for (let i = 0; i < 5; i++) {
    const b = mesh(cached("cloud", () => new THREE.SphereGeometry(1, 16, 12)), mats().foam, false);
    const r = (0.5 + hash(i, seed) * 0.45) * s;
    b.scale.set(r, r * 0.65, r);
    b.position.set((i - 2) * 0.6 * s, hash(i, seed + 2) * 0.3 * s, (hash(i, seed + 3) - 0.5) * 0.5 * s);
    g.add(b);
  }
  g.position.set(x, y, z);
  scene.add(g);
}

/** Sky, light, sand, palms, huts. */
function beach(scene, { target = [0, 0, 0], bx = 5, sun = [5, 8, 6] } = {}) {
  const M = mats();
  scene.background = sky("#4fa3f7", "#dff1ff");
  scene.fog = new THREE.Fog(0xdff1ff, 26, 90);
  lights(scene, { sun, target, color: 0xfff3dd, power: 2.5, hemi: [0xe8f4ff, 0x8a8070, 0.95], box: bx, env: 0.6 });
  const g = new THREE.PlaneGeometry(80, 44, 80, 88);
  g.rotateX(-Math.PI / 2);
  g.translate(0, 0, 18);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) p.setY(i, sandY(p.getZ(i)));
  g.computeVertexNormals();
  const s = mesh(g, M.sand, false);
  s.receiveShadow = true;
  scene.add(s);
  for (const [x, z, h, sd] of [[-3.2, 7, 1.8, 1], [-1.6, 8.5, 2.1, 2], [2.4, 7.5, 1.9, 3], [4.2, 9, 2.2, 4], [0.6, 10.5, 2.0, 5], [-5, 9.5, 2.0, 6], [6.5, 8, 1.7, 7]]) palm(scene, x, z, h, sd);
  // A longer row of palms along the beach (seen from the sea-side shots).
  for (let i = 0; i < 9; i++) palm(scene, -7.5 - i * 2.1 + hash(i, 11) * 0.8, 6.2 + hash(i, 12) * 2.5, 1.8 + hash(i, 13) * 0.6, 20 + i);
  hut(scene, -2.6, 10, 0.3);
  hut(scene, 3.4, 11, -0.2);
  hut(scene, -10.5, 9.5, 0.5);
  hut(scene, -15, 9, 0.2);
  cloud(scene, -9, 9, -40, 2.2, 1);
  cloud(scene, 8, 11, -46, 2.6, 4);
  cloud(scene, 2, 7.5, -36, 1.6, 7);
}

// ───────────── the sea: swells rolling in, breaking white near the shore ─────────────
/**
 * A displaced sea. amp(t) = swell height; P = seconds between crests at a point;
 * sync = [t, z]: a crest is at z at time t (so a wave hits a boat on cue).
 * h(x, z) samples the surface at the last update's t.
 */
function makeSea(scene, { amp = () => 0.3, P = 7, sync = null, x0 = -14, x1 = 14, z0 = -30, z1 = 3, nx = 84, nz = 100 } = {}) {
  const M = mats();
  const g = new THREE.PlaneGeometry(x1 - x0, z1 - z0, nx, nz);
  g.rotateX(-Math.PI / 2);
  g.translate((x0 + x1) / 2, 0, (z0 + z1) / 2);
  const pos = g.attributes.position;
  const n = pos.count;
  const bx = new Float32Array(n), bz = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    bx[i] = pos.getX(i);
    bz[i] = pos.getZ(i);
  }
  const col = new Float32Array(n * 3);
  g.setAttribute("color", new THREE.BufferAttribute(col, 3));
  const sea = mesh(g, M.sea, false);
  sea.receiveShadow = true;
  scene.add(sea);
  const far = mesh(new THREE.PlaneGeometry(400, 200), M.farSea, false);
  far.rotation.x = -Math.PI / 2;
  far.position.set(0, -0.03, z0 - 99.5);
  scene.add(far);
  const Z0 = -16, Z1 = 0.6, NW = 2;
  let off = 0;
  if (sync) off = ((sync[1] - Z0) / (Z1 - Z0)) * P - sync[0];
  const deep = new THREE.Color("#1f7fdc"), shal = new THREE.Color("#3db4e6"), white = new THREE.Color("#ffffff");
  const cr = Array.from({ length: NW }, () => ({ zc: 0, a: 0, br: 0 }));
  let T = 0;
  const spray = sprites(scene, 26, { color: 0xffffff });
  function setT(t) {
    T = t;
    const A = amp(t);
    for (let j = 0; j < NW; j++) {
      const u = fract((t + off) / P + j / NW);
      const zc = lerp(Z0, Z1, u);
      const grow = lerp(0.55, 1, clamp01((zc - Z0) / 10));
      const br = clamp01((zc + 3.4) / 2.4); // 0 → 1 as it breaks
      cr[j].zc = zc;
      cr[j].br = br;
      cr[j].a = A * grow * (1 - ease(br));
    }
  }
  function h(x, z) {
    let y = 0.035 * Math.sin(1.3 * x + 0.9 * z - 1.7 * T) + 0.025 * Math.sin(-0.8 * x + 1.7 * z - 2.3 * T + 1);
    for (let j = 0; j < NW; j++) {
      const c = cr[j];
      const d = z - c.zc;
      const w = d > 0 ? 1.3 : 2.6;
      y += c.a * Math.exp(-(d * d) / (w * w)) * (1 + 0.08 * Math.sin(x * 0.7 + c.zc));
      if (c.br > 0) y += 0.05 * c.br * Math.exp(-((d / 0.5) ** 2));
    }
    return y;
  }
  return {
    h,
    crests: cr,
    update(t) {
      setT(t);
      for (let i = 0; i < n; i++) {
        const x = bx[i], z = bz[i];
        pos.setY(i, h(x, z));
        let f = 0;
        for (let j = 0; j < NW; j++) {
          const c = cr[j];
          const d = z - c.zc - 0.1;
          f += Math.exp(-((d / 0.55) ** 2)) * (0.1 + 0.9 * c.br) + Math.exp(-((d / 0.9) ** 2)) * c.a * 0.55;
        }
        f += 0.75 * Math.exp(-(((z - 0.55 - 0.12 * Math.sin(t * 1.3 + x * 0.5)) / 0.35) ** 2)); // shore foam
        f = clamp01(f);
        const s = clamp01((z + 9) / 9);
        const r = lerp(deep.r, shal.r, s), gg = lerp(deep.g, shal.g, s), b = lerp(deep.b, shal.b, s);
        col[i * 3] = lerp(r, white.r, f);
        col[i * 3 + 1] = lerp(gg, white.g, f);
        col[i * 3 + 2] = lerp(b, white.b, f);
      }
      pos.needsUpdate = true;
      g.attributes.color.needsUpdate = true;
      g.computeVertexNormals();
      // Spray on the breaking crests.
      spray.forEach((s, i) => {
        const c = cr[i % NW];
        const x = lerp(-7, 7, hash(i, 1));
        const o = Math.sin(c.br * Math.PI) * 0.75;
        if (o < 0.02) return setSprite(s, 0, -9, 0, 0.01, 0);
        const bob = fract(t * 0.8 + hash(i, 2));
        setSprite(s, x, h(x, c.zc) + 0.1 + bob * 0.25, c.zc + 0.15, 0.45 + bob * 0.35, o * (1 - bob));
      });
    },
  };
}
/** Put a craft (outer group) on the water at (x, z): heave, pitch (bow toward -z) and a little roll. */
function floatOn(sea, o, x, z, len, sink = 0) {
  const hb = sea.h(x, z - len / 2), hs = sea.h(x, z + len / 2), hm = sea.h(x, z);
  o.position.set(x, Math.max(hm, (hb + hs) / 2) - sink, z);
  o.rotation.x = Math.atan2(hb - hs, len);
  o.rotation.z = (sea.h(x - 0.5, z) - sea.h(x + 0.5, z)) * 0.5;
}

// ───────────── the kattumaram ─────────────
const LR = 0.1, LSP = 0.205, LL = 2.4; // log radius, spacing, length
const RA = 2 * LSP + LR + 0.025, RB = LR + 0.03; // rope ellipse half-width / half-height
const ROPE_X = [-0.8, 0.0, 0.72];
const ROPE_STEPS = 16;
/** A log along x: tapered ends, the bow end (+x) bent up by `lift`. */
function logGeo(len, lift) {
  return cached(`log${len}|${lift}`, () => {
    const g = new THREE.CylinderGeometry(LR, LR, len, 18, 18);
    g.rotateZ(-Math.PI / 2);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), u = x / (len / 2);
      const tp = 1 - 0.32 * clamp01((Math.abs(u) - 0.72) / 0.28) ** 2;
      p.setY(i, p.getY(i) * tp + lift * clamp01((u - 0.3) / 0.7) ** 2);
      p.setZ(i, p.getZ(i) * tp);
    }
    g.computeVertexNormals();
    return g;
  });
}
class RopeCurve extends THREE.Curve {
  constructor(f) {
    super();
    this.f = f;
  }
  getPoint(u, target = new V3()) {
    const th = u * this.f * Math.PI * 2;
    return target.set(0, RB * Math.cos(th), RA * Math.sin(th));
  }
}
function ropeGeo(step) {
  return cached(`rope${step}`, () => new THREE.TubeGeometry(new RopeCurve(step / ROPE_STEPS), Math.max(4, step * 4), 0.024, 6, false));
}
/**
 * The raft: 5 logs (the middle three bent up at the bow), 3 rope lashings.
 * opts.crew: 0–2 fishermen; opts.ownMats: per-log materials (for wet → dry).
 * Returns { outer, inner, logs, ropes, setWrap(f), crew }.
 */
function raft(scene, { crew = 0, ownMats = false, paddle = true } = {}) {
  const M = mats();
  const outer = new THREE.Group();
  const inner = new THREE.Group();
  outer.add(inner);
  scene.add(outer);
  const logs = [];
  const LIFT = [0, 0.22, 0.32, 0.22, 0];
  for (let i = 0; i < 5; i++) {
    const len = i === 0 || i === 4 ? LL * 0.86 : LL;
    const m = ownMats ? [M.log.clone(), M.logEnd.clone(), M.logEnd.clone()] : [M.log, M.logEnd, M.logEnd];
    const lg = mesh(logGeo(len, LIFT[i]), m);
    lg.userData.home = new V3(i === 0 || i === 4 ? -0.12 : 0, i === 2 ? -0.015 : i === 0 || i === 4 ? 0.02 : 0, (i - 2) * LSP);
    lg.position.copy(lg.userData.home);
    inner.add(lg);
    logs.push(lg);
  }
  const ropes = ROPE_X.map((x, j) => {
    const r = mesh(ropeGeo(ROPE_STEPS), M.rope, false);
    r.position.set(x, j === 2 ? 0.03 : 0, 0);
    inner.add(r);
    return r;
  });
  const people = [];
  const COLS = [
    { Skin: SKIN.brown, Shirt: 0xffffff, Pants: 0x2b6cd6, Vest: 0xffffff, Hat: 0xe84a3c },
    { Skin: SKIN.dark, Shirt: 0xffc23a, Pants: 0x1f8a70, Vest: 0xffc23a, Hat: 0xffffff },
  ];
  for (let i = 0; i < crew; i++) {
    const p = person("Worker_Male", { height: 0.78, colors: COLS[i] });
    p.group.position.set(i ? 0.45 : -0.6, LR - 0.01, i ? -0.06 : 0.08);
    p.group.rotation.y = Math.PI / 2 + (i ? 0.25 : -0.3);
    inner.add(p.group);
    people.push(p);
  }
  if (crew && paddle) {
    const pg = new THREE.Group();
    const pole = mesh(new THREE.CylinderGeometry(0.014, 0.014, 1.3, 8), M.pole);
    const blade = mesh(new THREE.BoxGeometry(0.12, 0.3, 0.02), M.blade);
    blade.position.y = -0.62;
    pg.add(pole, blade);
    pg.position.set(-0.55, 0.42, -0.32);
    pg.rotation.set(0.5, 0, -0.35);
    inner.add(pg);
  }
  return {
    outer, inner, logs, ropes, crew: people,
    /** f 0→1 wraps the three lashings one after another. */
    setWrap(f) {
      ropes.forEach((r, j) => {
        const fj = clamp01((f - j * 0.28) / 0.44);
        const st = Math.round(fj * ROPE_STEPS);
        r.visible = st > 0;
        if (st > 0) r.geometry = ropeGeo(st);
      });
    },
    pose(t) {
      people.forEach((p, i) => p.pose("Idle", t + i * 0.7));
    },
  };
}

// ───────────── the hollow boat (the "obvious" boat) ─────────────
const HL = 2.4, HW = 0.9, HH = 0.42, HT = 0.05;
const taperF = (u) => 0.16 + 0.84 * Math.sqrt(Math.max(0, 1 - Math.abs(u) ** 3));
/** U-section hull along x. taper = pointed ends + sheer; without it a straight trough (for the cutaway). */
function hullGeo(taper) {
  return cached(`hull${taper}`, () => {
    const sh = new THREE.Shape();
    const N = 16, outer = [], inner = [];
    for (let i = 0; i <= N; i++) {
      const a = Math.PI + (i / N) * Math.PI;
      outer.push([Math.cos(a) * (HW / 2), HH + Math.sin(a) * HH]);
      inner.push([Math.cos(a) * (HW / 2 - HT), HH + Math.sin(a) * (HH - HT)]);
    }
    sh.moveTo(...outer[0]);
    outer.slice(1).forEach((p) => sh.lineTo(...p));
    inner.reverse().forEach((p) => sh.lineTo(...p));
    sh.closePath();
    const g = new THREE.ExtrudeGeometry(sh, { depth: HL, steps: taper ? 28 : 1, bevelEnabled: false, curveSegments: 4 });
    g.translate(0, 0, -HL / 2);
    g.rotateY(Math.PI / 2);
    if (taper) {
      const p = g.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const u = p.getX(i) / (HL / 2);
        p.setZ(i, p.getZ(i) * taperF(u));
        p.setY(i, p.getY(i) + 0.14 * u * u);
      }
    }
    g.computeVertexNormals();
    return g;
  });
}
/** The end wall (outer U, closed at the top), in the yz plane. */
function capGeo() {
  return cached("cap", () => {
    const sh = new THREE.Shape();
    const N = 16;
    for (let i = 0; i <= N; i++) {
      const a = Math.PI + (i / N) * Math.PI;
      const x = Math.cos(a) * (HW / 2), y = HH + Math.sin(a) * HH;
      if (i) sh.lineTo(x, y);
      else sh.moveTo(x, y);
    }
    sh.closePath();
    return new THREE.ShapeGeometry(sh, 4).rotateY(Math.PI / 2);
  });
}
/** Water inside the hull: the inner U, bottom at y = 0 (scale.y = level). */
function fillGeo(taper, len) {
  return cached(`fill${taper}|${len}`, () => {
    const sh = new THREE.Shape();
    const N = 16, r = (HW / 2 - HT) * 0.96, ry = (HH - HT) * 0.97;
    for (let i = 0; i <= N; i++) {
      const a = Math.PI + (i / N) * Math.PI;
      const x = Math.cos(a) * r, y = ry * (1 + Math.sin(a));
      if (i) sh.lineTo(x, y);
      else sh.moveTo(x, y);
    }
    sh.closePath();
    const g = new THREE.ExtrudeGeometry(sh, { depth: len, steps: taper ? 14 : 1, bevelEnabled: false, curveSegments: 4 });
    g.translate(0, 0, -len / 2);
    g.rotateY(Math.PI / 2);
    if (taper) {
      const p = g.attributes.position;
      for (let i = 0; i < p.count; i++) p.setZ(i, p.getZ(i) * taperF(p.getX(i) / (HL / 2)) * 0.97);
    }
    return g;
  });
}
function hullBoat(scene, { taper = true, nearCap = true } = {}) {
  const M = mats();
  const outer = new THREE.Group();
  const inner = new THREE.Group();
  outer.add(inner);
  scene.add(outer);
  const body = mesh(hullGeo(taper), M.hull);
  inner.add(body);
  const caps = [];
  for (const s of [-1, 1]) {
    if (!nearCap && s < 0) continue;
    const cp = mesh(capGeo(), M.hullCap);
    cp.position.set((s * HL) / 2, taper ? 0.14 : 0, 0);
    cp.scale.z = taper ? taperF(1) : 1;
    inner.add(cp);
    caps.push(cp);
  }
  // A white rim stripe along the top edges (straight hull only reads better with it too).
  const rimG = taper ? null : new THREE.BoxGeometry(HL, 0.04, 0.06);
  if (rimG)
    for (const s of [-1, 1]) {
      const r = mesh(rimG, M.rim, false);
      r.position.set(0, HH, s * (HW / 2 - 0.025));
      inner.add(r);
    }
  const fl = mesh(fillGeo(taper, taper ? HL * 0.7 : HL - 0.02), M.fill, false);
  fl.position.y = HT + 0.004 + (taper ? 0.01 : 0);
  inner.add(fl);
  return {
    outer, inner, body, caps, fill: fl,
    setFill(f) {
      fl.visible = f > 0.01;
      fl.scale.y = Math.max(0.001, f * 0.92);
    },
  };
}

/** A pool of white splash puffs; burst(x, y, z, t0, size) inside update. */
function splashes(scene, n = 18) {
  const sp = sprites(scene, n, { color: 0xffffff });
  let i = 0;
  return {
    reset() {
      i = 0;
      sp.forEach((s) => setSprite(s, 0, -9, 0, 0.01, 0));
    },
    burst(t, t0, x, y, z, big = 1, count = 6, dur = 0.9) {
      const u = (t - t0) / dur;
      if (u < 0 || u > 1) return;
      for (let j = 0; j < count && i < n; j++, i++) {
        const a = (j / count) * Math.PI * 2 + hash(j, 3);
        const r = (0.2 + 0.5 * u) * big * (0.6 + 0.4 * hash(j, 4));
        setSprite(sp[i], x + Math.cos(a) * r, y + (0.25 + 0.5 * Math.sin(u * Math.PI)) * big * (0.6 + 0.5 * hash(j, 5)), z + Math.sin(a) * r, (0.35 + 0.55 * u) * big, 0.9 * (1 - u));
      }
    },
  };
}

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
/** A red ring (hook/outro highlight). */
function ring(X, p, r, a, tt) {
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

const SEA_Z = -4.6; // where the craft ride the surf
/** The surf view: from the sea, looking back at the beach over the craft. */
const surfKeys = (t0, t1) => [
  { t: t0, p: [4.7, 2.4, SEA_Z - 5.6], l: [0.15, 0.4, SEA_Z - 0.2] },
  { t: t1, p: [4.3, 2.2, SEA_Z - 5.2], l: [0.15, 0.38, SEA_Z - 0.2] },
];

// ───────────── 1 + 17. Hook / outro: the kattumaram with two fishermen riding over a swell ─────────────
function hero(c, tl, mode) {
  const scene = new THREE.Scene();
  beach(scene, { target: [0, 0, SEA_Z], bx: 3 });
  const t0 = mode === "end" ? c.s(0) - 0.35 : 0;
  const tCrest = t0 + 2.6; // the crest passes under the raft (thumbnail time ≈ t0 + 2.2)
  const sea = makeSea(scene, { amp: () => 0.42, sync: [tCrest, SEA_Z] });
  const r = raft(scene, { crew: 2 });
  const sp = splashes(scene, 12);
  const keys = surfKeys(t0, c.e(0) + 0.3);
  return {
    scene,
    update(t) {
      glide(keys, t, 36);
      sea.update(t);
      floatOn(sea, r.outer, 0, SEA_Z, LL, 0.04);
      r.inner.rotation.y = Math.PI / 2;
      r.pose(t);
      sp.reset();
      sp.burst(t, tCrest - 0.55, 0, 0.1, SEA_Z - 1.2, 0.9, 6, 1.0);
      const a = win(t, c.s(0) + 0.6, c.e(0) + 0.8, 0.25, 0.3);
      if (a < 0.003) return;
      r.outer.updateMatrixWorld(true);
      const P = r.ropes[1].getWorldPosition(new V3());
      ui.draw.push((X, tt) => {
        const p = screen(P);
        ring(X, p, 120, a, tt);
        arrow(X, Math.min(880, p.x + 290), p.y + 230, Math.atan2(-0.75, -1), 150, a, "#ff2d20", 30);
        sparkles(X, p.x, p.y, 170, a, tt, 6, 21);
      });
      ui.label("rope", "கயிறு", P.clone().add(new V3(0.35, RB, 0)), win(t, c.s(0) + 1.0, c.e(0) + 0.8, 0.25, 0.3), "good");
    },
  };
}

// ───────────── 2. Puzzle: a hollow boat and a few tied logs side by side on the sand ─────────────
function puzzle(c) {
  const scene = new THREE.Scene();
  beach(scene, { target: [0, 0, 4], bx: 3 });
  const sea = makeSea(scene, { amp: () => 0.25 });
  const hb = hullBoat(scene);
  hb.setFill(0);
  hb.outer.position.set(0, sandY(3.0) + 0.0, 3.0);
  const r = raft(scene);
  r.outer.position.set(0.05, sandY(4.9) + LR, 4.9);
  const keys = [
    { t: c.s(0) - 0.4, p: [1.4, 4.4, 10.9], l: [0.25, 0.1, 3.9] },
    { t: c.e(0) + 0.4, p: [1.0, 4.1, 10.2], l: [0.25, 0.1, 3.9] },
  ];
  return {
    scene,
    update(t) {
      glide(keys, t, 38);
      sea.update(t);
      ui.label("hol", "உள்ள குழி", new V3(0.2, sandY(3) + 0.2, 3.0), win(t, at(c, 0, 0.08), c.e(0) + 0.4, 0.25, 0.2), "cool");
      ui.label("log", "வெறும் கட்டை", new V3(0.4, sandY(4.9) + 2 * LR, 4.9), win(t, at(c, 0, 0.55), c.e(0) + 0.4, 0.25, 0.2), "");
      ui.draw.push((X) => bigText(X, "?", 540, 470, '220px "Pop"', "#ffd23c", win(t, at(c, 0, 0.7), c.e(0) + 0.4, 0.25, 0.2)));
    },
  };
}

// ───────────── 3–4. Build: a kid on the beach; a hollow wooden boat grows in ─────────────
function build(c) {
  const M = mats();
  const scene = new THREE.Scene();
  beach(scene, { target: [0, 0, 4], bx: 3 });
  const sea = makeSea(scene, { amp: () => 0.25 });
  const hb = hullBoat(scene);
  hb.setFill(0);
  hb.outer.position.set(-0.2, sandY(3.6), 3.6);
  const boy = person("Casual_Male", { height: 0.62, colors: { Skin: SKIN.brown, Shirt: 0xffb020, Pants: 0x24324f, Hair: 0x1a1210 } });
  boy.group.position.set(0.75, sandY(5.0), 5.0);
  boy.group.rotation.y = -0.2;
  scene.add(boy.group);
  // A small pile of planks (the wood we'll use).
  const planks = [];
  for (let i = 0; i < 4; i++) {
    const p = mesh(cached("plank", () => new THREE.BoxGeometry(1.2, 0.06, 0.22)), M.plank);
    p.position.set(-0.6 + (i % 2) * 0.05, sandY(5) + 0.03 + i * 0.065, 5.0 + (i % 2 ? 0.12 : -0.12));
    p.rotation.y = (hash(i, 2) - 0.5) * 0.2;
    scene.add(p);
    planks.push(p);
  }
  const keys = [
    { t: c.s(0) - 0.4, p: [1.4, 1.9, 8.6], l: [0.2, 0.4, 4.6] },
    { t: c.e(0), p: [1.4, 2.7, 9.6], l: [0.05, 0.3, 4.2] },
    { t: c.e(1) + 0.4, p: [1.1, 3.9, 10.4], l: [-0.05, 0.15, 4.1] },
  ];
  const tB0 = at(c, 1, 0.1), tB1 = at(c, 1, 0.55);
  return {
    scene,
    update(t) {
      glide(keys, t, 38);
      sea.update(t);
      const v = k(t, at(c, 0, 0.3), at(c, 0, 0.5)) * (1 - k(t, c.e(0), c.e(0) + 0.5));
      boy.blend(v > 0.01 ? [["Victory", t - at(c, 0, 0.3), v], ["Idle", t, 1 - v]] : [["Idle", t, 1]]);
      // Line 4: the boat rises out of the sand (smooth, no overshoot); the planks go into it.
      const b = k(t, tB0, tB1);
      hb.outer.visible = b > 0.001;
      hb.outer.scale.set(1, Math.max(0.001, b), 1);
      planks.forEach((p, i) => {
        const u = k(t, tB0 + i * 0.08, tB0 + 0.35 + i * 0.08);
        p.visible = u < 0.999;
        p.scale.setScalar(Math.max(0.001, 1 - u));
      });
      ui.label("hol", "உள்ள குழி", new V3(-0.2, sandY(3.6) + 0.15, 3.6), win(t, at(c, 1, 0.55), c.e(1) + 0.4, 0.25, 0.2), "cool");
      ui.draw.push((X) => tick(X, 540, 400, 120, win(t, at(c, 1, 0.7), c.e(1) + 0.4, 0.15, 0.2)));
    },
  };
}

// ───────────── 5–6. Surf: the swells grow; a wave pours in; the hollow boat fills and sinks ─────────────
function surf(c) {
  const scene = new THREE.Scene();
  beach(scene, { target: [0, 0, SEA_Z], bx: 3 });
  const tHit = at(c, 1, 0.15);
  const sea = makeSea(scene, { amp: (t) => lerp(0.16, 0.5, k(t, c.s(0), at(c, 0, 0.7))), sync: [tHit, SEA_Z] });
  const hb = hullBoat(scene);
  const sp = splashes(scene, 16);
  const keys = surfKeys(c.s(0) - 0.4, c.e(1) + 0.4);
  return {
    scene,
    update(t) {
      glide(keys, t, 36);
      sea.update(t);
      const fill = k(t, tHit - 0.1, tHit + 0.7);
      const sink = k(t, tHit + 0.6, c.e(1) - 0.1);
      hb.setFill(fill);
      floatOn(sea, hb.outer, 0, SEA_Z, HL, 0.16 + sink * 0.36);
      hb.outer.rotation.z += sink * 0.3;
      hb.inner.rotation.y = Math.PI / 2;
      sp.reset();
      sp.burst(t, tHit - 0.2, 0, 0.3, SEA_Z - 0.4, 1.3, 8, 1.1);
      sp.burst(t, tHit + 0.9, 0, 0.0, SEA_Z, 1.0, 6, 1.2);
      // Line 5: "big wave" on the incoming crest.
      ui.label("wave", "பெரிய அலை", new V3(-1.2, 0.4, SEA_Z + 1.0), win(t, at(c, 0, 0.35), c.e(0) + 0.2, 0.25, 0.2), "cool");
      ui.label("in", "தண்ணி நிறையுது", new V3(0, 0.45, SEA_Z), win(t, tHit + 0.15, tHit + 1.4, 0.2, 0.2), "hot");
      ui.draw.push((X) => cross(X, 540, 380, 150, win(t, at(c, 1, 0.62), c.e(1) + 0.4, 0.15, 0.2)));
    },
  };
}

// ───────────── 7–8. Logs: light logs come in one by one; ropes wrap them tight ─────────────
function logsScene(c) {
  const scene = new THREE.Scene();
  beach(scene, { target: [0, 0, 3.8], bx: 3 });
  const sea = makeSea(scene, { amp: () => 0.25 });
  const r = raft(scene);
  r.outer.position.set(0, sandY(3.8) + LR, 3.8);
  const man = person("Worker_Male", { height: 0.8, colors: { Skin: SKIN.brown, Shirt: 0xffffff, Pants: 0x2b6cd6, Vest: 0xffffff, Hat: 0xe84a3c } });
  man.group.position.set(0.6, sandY(2.8), 2.8);
  man.group.rotation.y = -0.2;
  scene.add(man.group);
  const keys = [
    { t: c.s(0) - 0.4, p: [1.3, 3.3, 10.6], l: [0.1, 0.3, 3.5] },
    { t: c.e(0), p: [1.2, 3.0, 9.9], l: [0.05, 0.25, 3.6] },
    { t: c.e(1) + 0.4, p: [1.5, 2.5, 9.0], l: [0.0, 0.2, 3.7] },
  ];
  const ORDER = [2, 1, 3, 0, 4];
  return {
    scene,
    update(t) {
      glide(keys, t, 38);
      sea.update(t);
      man.pose("Idle", t);
      // Line 7: each log slides in from the left and grows (ease only).
      ORDER.forEach((li, j) => {
        const u = k(t, at(c, 0, 0.12 + j * 0.12), at(c, 0, 0.32 + j * 0.12));
        const lg = r.logs[li];
        lg.visible = u > 0.001;
        lg.scale.setScalar(Math.max(0.001, u));
        lg.position.set(lg.userData.home.x - (1 - u) * 1.2, lg.userData.home.y, lg.userData.home.z);
      });
      // Line 8: the ropes wrap round.
      r.setWrap(k(t, at(c, 1, 0.1), at(c, 1, 0.75)));
      ui.label("light", "லேசான மரம்", new V3(0.3, sandY(3.8) + 2 * LR + 0.02, 3.8), win(t, at(c, 0, 0.6), c.e(0) + 0.2, 0.25, 0.2), "good");
      ui.label("rope", "கயிறு", new V3(ROPE_X[1], sandY(3.8) + LR + RB + 0.02, 3.8 + 0.1), win(t, at(c, 1, 0.45), c.e(1) + 0.4, 0.25, 0.2), "");
      ui.draw.push((X) => {
        bigText(X, "3 – 7", 540, 380, '140px "Pop"', "#ffd23c", win(t, at(c, 1, 0.05), c.e(1) + 0.4, 0.25, 0.2));
        bigText(X, "கட்டைகள்", 540, 470, '70px "Head"', "#ffffff", win(t, at(c, 1, 0.05), c.e(1) + 0.4, 0.25, 0.2));
      });
    },
  };
}

// ───────────── 9. Compare: end-on cutaway, the hollow boat fills, the logs have no space to fill ─────────────
function compare(c) {
  const scene = new THREE.Scene();
  beach(scene, { target: [0, 0, -6], bx: 3, sun: [3, 7, 6] });
  const sea = makeSea(scene, { amp: () => 0.08 });
  const hb = hullBoat(scene);
  const r = raft(scene);
  const drops = dots(scene, 24, mats().drop, 0.03, 8);
  drops.castShadow = false;
  const CZ = -6;
  const keys = [
    { t: c.s(0) - 0.4, p: [0.05, 3.0, CZ + 6.4], l: [0.05, -0.05, CZ - 0.2] },
    { t: c.e(0) + 0.4, p: [0.05, 2.8, CZ + 5.9], l: [0.05, -0.05, CZ - 0.2] },
  ];
  const tF0 = at(c, 0, 0.2), tF1 = at(c, 0, 0.55);
  return {
    scene,
    update(t) {
      glide(keys, t, 38);
      sea.update(t);
      const f = k(t, tF0, tF1);
      hb.setFill(f);
      floatOn(sea, hb.outer, -0.58, CZ, HL, 0.14 + f * 0.12);
      hb.inner.rotation.y = Math.PI / 2;
      floatOn(sea, r.outer, 0.64, CZ, LL, 0.04);
      r.inner.rotation.y = Math.PI / 2;
      // Drops pouring into the hull (2D arrows tell the story; a few drops for life).
      for (let i = 0; i < 24; i++) {
        const u = fract(t * 1.4 + hash(i, 1));
        const on = t > tF0 - 0.2 && t < tF1 + 0.2;
        setDot(drops, i, -0.58 + (hash(i, 2) - 0.5) * 0.5, 1.0 - u * 0.75, CZ + 0.4 + (hash(i, 3) - 0.5) * 1.2, on ? 1 : 0.0001);
      }
      drops.instanceMatrix.needsUpdate = true;
      ui.label("hol", "குழி: தண்ணி நிறையும்", new V3(-0.58, 0.42, CZ + 1.1), win(t, at(c, 0, 0.15), c.e(0) + 0.4, 0.25, 0.2), "hot");
      ui.label("log", "குழியே இல்ல", new V3(0.64, 0.14, CZ + 1.1), win(t, at(c, 0, 0.45), c.e(0) + 0.4, 0.25, 0.2), "good");
      ui.draw.push((X) => {
        const ph = screen(new V3(-0.58, 0.5, CZ + 1.2)), pr = screen(new V3(0.64, 0.5, CZ + 1.2));
        cross(X, Math.max(170, ph.x), 360, 130, win(t, at(c, 0, 0.55), c.e(0) + 0.4, 0.15, 0.2));
        tick(X, Math.min(880, pr.x), 360, 130, win(t, at(c, 0, 0.7), c.e(0) + 0.4, 0.15, 0.2));
      });
    },
  };
}

// ───────────── 10–11. Ride: a wave washes over the kattumaram, drains through the gaps, it floats on ─────────────
function ride(c) {
  const scene = new THREE.Scene();
  beach(scene, { target: [0, 0, SEA_Z], bx: 3 });
  const tHit = at(c, 0, 0.2);
  const sea = makeSea(scene, { amp: () => 0.5, sync: [tHit + 0.35, SEA_Z] });
  const r = raft(scene, { crew: 2 });
  const sp = splashes(scene, 18);
  const drops = dots(scene, 48, mats().drop, 0.028, 8);
  drops.castShadow = false;
  const v = new V3();
  const keys = surfKeys(c.s(0) - 0.4, c.e(1) + 0.4);
  return {
    scene,
    update(t) {
      glide(keys, t, 36);
      sea.update(t);
      floatOn(sea, r.outer, 0, SEA_Z, LL, 0.04);
      r.inner.rotation.y = Math.PI / 2;
      r.pose(t);
      r.outer.updateMatrixWorld(true);
      sp.reset();
      sp.burst(t, tHit - 0.15, 0, 0.35, SEA_Z - 0.6, 1.4, 8, 1.1);
      sp.burst(t, tHit + 0.1, 0, 0.25, SEA_Z + 0.3, 1.0, 6, 1.0);
      // Water on the deck falls through the gaps between the logs.
      for (let i = 0; i < 48; i++) {
        const born = tHit + 0.15 + hash(i, 1) * 1.3;
        const u = (t - born) / 0.7;
        if (u < 0 || u > 1) {
          setDot(drops, i, 0, -99, 0, 0.0001);
          continue;
        }
        const gap = (Math.floor(hash(i, 2) * 4) - 1.5) * LSP;
        v.set(lerp(-1.0, 1.0, hash(i, 3)), LR + 0.04 - u * 0.45, gap).applyMatrix4(r.inner.matrixWorld);
        setDot(drops, i, v.x, v.y, v.z, 1);
      }
      drops.instanceMatrix.needsUpdate = true;
      const ga = win(t, tHit + 0.35, c.e(0) + 0.3, 0.25, 0.2);
      if (ga > 0.003) {
        const pts = [-1.5, -0.5, 0.5, 1.5].map((g) => screen(new V3(0.95, LR + 0.02, g * LSP).applyMatrix4(r.inner.matrixWorld)));
        ui.draw.push((X) => pts.forEach((p) => arrow(X, p.x, p.y - 70, Math.PI / 2, 90, ga, "#ffffff", 18)));
      }
      ui.label("gap", "இடுக்கு வழியா", new V3(0.95, LR, 0.5 * LSP).applyMatrix4(r.inner.matrixWorld), win(t, tHit + 0.5, c.e(0) + 0.3, 0.25, 0.2), "cool");
      ui.label("ok", "மூழ்காது!", new V3(1.0, 0, -2.2 * LSP).applyMatrix4(r.inner.matrixWorld), win(t, at(c, 1, 0.3), c.e(1) + 0.4, 0.25, 0.2), "good");
      ui.draw.push((X) => tick(X, 540, 380, 140, win(t, at(c, 1, 0.45), c.e(1) + 0.4, 0.15, 0.2)));
    },
  };
}

// ───────────── 12–13. Dry: ashore, the ropes come off, the logs are spread out in the sun ─────────────
function dryScene(c) {
  const M = mats();
  const scene = new THREE.Scene();
  beach(scene, { target: [0, 0, 3.8], bx: 3.5 });
  const sea = makeSea(scene, { amp: () => 0.25 });
  const r = raft(scene, { ownMats: true });
  const Z = 3.8;
  r.outer.position.set(0, sandY(Z) + LR, Z);
  const man = person("Worker_Male", { height: 0.8, colors: { Skin: SKIN.dark, Shirt: 0xffc23a, Pants: 0x1f8a70, Vest: 0xffc23a, Hat: 0xffffff } });
  man.group.position.set(-0.9, sandY(Z - 1.4), Z - 1.4);
  man.group.rotation.y = 0.5;
  scene.add(man.group);
  // A toy sun in the sky (a plain disc, no glow).
  const sun = new THREE.Mesh(new THREE.CircleGeometry(1.6, 40), M.sun);
  sun.position.set(3.5, 7.5, -26);
  scene.add(sun);
  const wet = new THREE.Color(0xd2b69c), dry = new THREE.Color(0xffffff), wetEnd = new THREE.Color(0xcda070), dryEnd = new THREE.Color(0xe7c08a);
  const vap = dots(scene, 40, M.drop, 0.022, 6);
  vap.castShadow = false;
  const keys = [
    { t: c.s(0) - 0.4, p: [1.3, 3.0, Z + 6.8], l: [0.15, 0.35, Z - 0.4] },
    { t: c.e(0), p: [1.1, 3.6, Z + 7.0], l: [0.15, 0.2, Z - 0.3] },
    { t: c.e(1) + 0.4, p: [0.8, 4.0, Z + 7.4], l: [0.15, 0.15, Z - 0.3] },
  ];
  const tU0 = at(c, 0, 0.15), tU1 = at(c, 0, 0.45), tS0 = at(c, 0, 0.45), tS1 = at(c, 0, 0.75);
  const SPREAD = [-2.3, -1.15, 0, 1.15, 2.3];
  return {
    scene,
    update(t) {
      glide(keys, t, 38);
      sea.update(t);
      man.pose("Idle", t);
      sun.lookAt(camera.position);
      r.setWrap(1 - k(t, tU0, tU1));
      const s = k(t, tS0, tS1);
      const dr = k(t, tS1, c.e(1));
      r.logs.forEach((lg, i) => {
        const hm = lg.userData.home;
        const u = clamp01(s * 1.25 - Math.abs(i - 2) * 0.1);
        lg.position.set(hm.x, hm.y + Math.sin(u * Math.PI) * 0.12, lerp(hm.z, SPREAD[i] * LSP * 2.2, u));
        lg.material[0].color.copy(wet).lerp(dry, dr);
        lg.material[1].color.copy(wetEnd).lerp(dryEnd, dr);
        lg.material[2].color.copy(wetEnd).lerp(dryEnd, dr);
      });
      // Water leaving the wet logs as small rising drops (fades as they dry).
      for (let i = 0; i < 40; i++) {
        const li = i % 5;
        const lg = r.logs[li];
        const u = fract(t * 0.6 + hash(i, 4));
        const a = (1 - dr) * k(t, tS1 - 0.3, tS1 + 0.2);
        setDot(vap, i, lerp(-0.9, 0.9, hash(i, 5)), sandY(Z) + 2 * LR + u * 0.55, Z + lg.position.z, a > 0.05 ? (1 - u) * a : 0.0001);
      }
      vap.instanceMatrix.needsUpdate = true;
      ui.label("untie", "கயிறு அவுத்து", new V3(ROPE_X[1], sandY(Z) + 2 * LR + 0.05, Z), win(t, tU0, tS0 + 0.2, 0.25, 0.2), "");
      ui.label("dry", "வெயில்ல காயுது", new V3(0.5, sandY(Z) + 2 * LR, Z + SPREAD[3] * LSP * 2.2), win(t, tS1, c.e(0) + 0.3, 0.25, 0.2), "hot");
      ui.label("rot", "சீக்கிரம் அழுகாது", new V3(-0.3, sandY(Z) + 2 * LR, Z), win(t, at(c, 1, 0.35), c.e(1) + 0.4, 0.25, 0.2), "good");
      ui.draw.push((X) => tick(X, 540, 380, 130, win(t, at(c, 1, 0.55), c.e(1) + 0.4, 0.15, 0.2)));
    },
  };
}

// ───────────── 14. Map: the east coast from Odisha to Kanyakumari, little kattumarams along it ─────────────
const ll = (lon, lat) => [(lon - 79) * 0.11, -(lat - 15.5) * 0.11];
const WEST = [[68.4, 25], [68.4, 23.6], [69, 22.4], [70.4, 20.9], [72.7, 21.0], [72.85, 19.0], [73.3, 17.0], [73.8, 15.5], [74.6, 13.6], [74.85, 12.8], [75.7, 11.3], [76.25, 9.95], [76.9, 8.5], [77.55, 8.08]];
const EAST = [[77.55, 8.08], [78.15, 8.8], [78.9, 9.3], [79.85, 10.3], [79.85, 11.5], [80.3, 13.1], [80.15, 14.5], [80.2, 15.7], [81.3, 16.3], [82.3, 16.6], [83.3, 17.7], [84.8, 19.2], [85.85, 19.8], [86.9, 20.8], [87.5, 21.6], [88.4, 21.7], [89.3, 22.0], [89.3, 25]];
function mapScene(c) {
  const M = mats();
  const scene = new THREE.Scene();
  scene.background = sky("#4fa3f7", "#dff1ff");
  lights(scene, { sun: [2, 6, 3], target: [0, 0, 0], color: 0xffffff, power: 2.2, hemi: [0xffffff, 0x8a93a6, 0.9], box: 2.2, env: 0.55 });
  const board = mesh(new THREE.BoxGeometry(3.2, 0.14, 2.8), M.board);
  board.position.set(0.1, -0.07, 0.1);
  scene.add(board);
  const seaP = mesh(new THREE.PlaneGeometry(3.0, 2.6), M.mapSea, false);
  seaP.rotation.x = -Math.PI / 2;
  seaP.position.set(0.1, 0.002, 0.1);
  seaP.receiveShadow = true;
  scene.add(seaP);
  const sh = new THREE.Shape();
  const outline = [...WEST, ...EAST.slice(1)].map(([lo, la]) => ll(lo, la));
  // Shape in (x, -z) so that after rotation.x = -π/2 it lands at (x, z).
  sh.moveTo(outline[0][0], -outline[0][1]);
  outline.slice(1).forEach(([x, z]) => sh.lineTo(x, -z));
  sh.closePath();
  const land = mesh(new THREE.ExtrudeGeometry(sh, { depth: 0.06, bevelEnabled: false }), M.land);
  land.rotation.x = -Math.PI / 2;
  scene.add(land);
  const sl = new THREE.Shape();
  const [cx, cz] = ll(80.75, 7.75);
  sl.absellipse(cx, -cz, 0.09, 0.17, 0, Math.PI * 2, false, 0);
  const lanka = mesh(new THREE.ExtrudeGeometry(sl, { depth: 0.06, bevelEnabled: false }), M.land);
  lanka.rotation.x = -Math.PI / 2;
  scene.add(lanka);
  // The coast path from Odisha (Puri) south to Kanyakumari, a little off shore.
  const path = EAST.slice(0, 13).reverse().map(([lo, la]) => {
    const [x, z] = ll(lo, la);
    return new V3(x + 0.07, 0.07, z + 0.02);
  });
  const curve = new THREE.CatmullRomCurve3(path);
  const boats = [];
  for (let i = 0; i < 8; i++) {
    const g = new THREE.Group();
    for (let j = 0; j < 3; j++) {
      const lg = mesh(cached("minilog", () => new THREE.CylinderGeometry(0.014, 0.014, 0.13, 8).rotateZ(Math.PI / 2)), M.blade, false);
      lg.position.z = (j - 1) * 0.028;
      g.add(lg);
    }
    const p = curve.getPoint(0.04 + (i / 7) * 0.92);
    g.position.set(p.x + 0.05, 0.02, p.z);
    g.rotation.y = hash(i, 3) * 2;
    scene.add(g);
    boats.push(g);
  }
  const pins = [ll(85.85, 19.8), ll(77.55, 8.08)].map(([x, z]) => {
    const g = new THREE.Group();
    const cone = mesh(new THREE.ConeGeometry(0.045, 0.22, 16), M.pin);
    cone.rotation.x = Math.PI;
    cone.position.y = 0.17;
    const head = mesh(new THREE.SphereGeometry(0.07, 20, 14), M.pin);
    head.position.y = 0.3;
    g.add(cone, head);
    g.position.set(x, 0.06, z);
    scene.add(g);
    return g;
  });
  const keys = [
    { t: c.s(0) - 0.4, p: [0.35, 4.6, 2.5], l: [0.3, 0, 0.12] },
    { t: c.e(0) + 0.4, p: [0.3, 4.2, 2.3], l: [0.3, 0, 0.15] },
  ];
  const tP0 = at(c, 0, 0.05), tP1 = at(c, 0, 0.3), tL0 = at(c, 0, 0.1), tL1 = at(c, 0, 0.6);
  const N = 60;
  return {
    scene,
    update(t) {
      glide(keys, t, 38);
      pins.forEach((g, i) => {
        const u = k(t, i ? tP1 : tP0, (i ? tP1 : tP0) + 0.4);
        g.visible = u > 0.001;
        g.scale.setScalar(Math.max(0.001, u));
      });
      const f = k(t, tL0, tL1);
      boats.forEach((g, i) => {
        const u = clamp01((f - i / 8) * 6);
        g.visible = u > 0.01;
        g.scale.setScalar(Math.max(0.001, ease(u)));
      });
      ui.label("od", "ஒடிசா", new V3(...[ll(85.85, 19.8)[0], 0.4, ll(85.85, 19.8)[1]]), win(t, tP0 + 0.2, c.e(0) + 0.4, 0.25, 0.2), "");
      ui.label("kk", "கன்னியாகுமரி", new V3(...[ll(77.55, 8.08)[0], 0.4, ll(77.55, 8.08)[1]]), win(t, tP1 + 0.2, c.e(0) + 0.4, 0.25, 0.2), "good");
      if (f > 0.003)
        ui.draw.push((X) => {
          X.save();
          X.setLineDash([22, 16]);
          X.lineWidth = 10;
          X.lineCap = "round";
          X.strokeStyle = "#ffffff";
          X.shadowColor = "rgba(0,0,0,.3)";
          X.shadowBlur = 8;
          X.beginPath();
          const m = Math.max(1, Math.round(N * f));
          for (let i = 0; i <= m; i++) {
            const p = screen(curve.getPoint((i / N) * 1));
            if (i) X.lineTo(p.x, p.y);
            else X.moveTo(p.x, p.y);
          }
          X.stroke();
          X.restore();
        });
      ui.draw.push((X) => bigText(X, "கிழக்கு கடற்கரை", 540, 330, '78px "Head"', "#ffd23c", win(t, at(c, 0, 0.45), c.e(0) + 0.4, 0.25, 0.2)));
    },
  };
}

// ───────────── 15–16. Name: the kattumaram on the shore; கட்டு + மரம்; a modern catamaran took the name ─────────────
function modernCat(scene) {
  const M = mats();
  const g = new THREE.Group();
  for (const s of [-1, 1]) {
    const hl = mesh(new THREE.CapsuleGeometry(0.22, 3.0, 6, 16).rotateZ(Math.PI / 2), M.cat);
    hl.scale.set(1, 0.8, 0.8);
    hl.position.set(0, 0.1, s * 0.85);
    g.add(hl);
    const st = mesh(new THREE.BoxGeometry(3.0, 0.05, 0.02), M.catStripe, false);
    st.position.set(0, 0.12, s * (0.85 + 0.18));
    g.add(st);
  }
  const deck = mesh(new THREE.BoxGeometry(1.8, 0.08, 1.9), M.cat);
  deck.position.y = 0.3;
  g.add(deck);
  const cabin = mesh(new THREE.BoxGeometry(0.9, 0.3, 1.2), M.cat);
  cabin.position.set(-0.2, 0.48, 0);
  g.add(cabin);
  const mast = mesh(new THREE.CylinderGeometry(0.03, 0.03, 3.2, 10), M.mast);
  mast.position.set(0.2, 1.9, 0);
  g.add(mast);
  const sailG = new THREE.BufferGeometry().setFromPoints([new V3(0.25, 0.45, 0), new V3(0.25, 3.4, 0), new V3(1.6, 0.45, 0)]);
  sailG.computeVertexNormals();
  const sail = mesh(sailG, M.sail, false);
  g.add(sail);
  scene.add(g);
  return g;
}
function nameScene(c) {
  const scene = new THREE.Scene();
  beach(scene, { target: [0, 0, 2.6], bx: 3 });
  const sea = makeSea(scene, { amp: () => 0.22 });
  const r = raft(scene);
  const Z = 2.6;
  r.outer.position.set(0, sandY(Z) + LR, Z);
  r.outer.rotation.y = 0.25;
  const man = person("Worker_Male", { height: 0.8, colors: { Skin: SKIN.brown, Shirt: 0xffffff, Pants: 0x2b6cd6, Vest: 0xffffff, Hat: 0xe84a3c } });
  man.group.position.set(-0.7, sandY(Z - 0.9), Z - 0.9);
  man.group.rotation.y = 0.4;
  scene.add(man.group);
  const cat = modernCat(scene);
  const CAT = new V3(0.9, 0, -6.0);
  const keys = [
    { t: c.s(0) - 0.4, p: [1.3, 2.7, Z + 7.6], l: [0.1, 0.25, Z - 0.3] },
    { t: c.e(0), p: [1.1, 2.9, Z + 7.3], l: [0.1, 0.25, Z - 0.4] },
    { t: at(c, 1, 0.45), p: [1.5, 2.6, Z + 6.4], l: [0.5, 1.5, Z - 4.0] },
    { t: c.e(1) + 0.4, p: [1.6, 2.7, Z + 6.6], l: [0.55, 1.55, Z - 4.2] },
  ];
  const tName = at(c, 0, 0.62);
  const tCat0 = at(c, 1, 0.15), tCat1 = at(c, 1, 0.5);
  return {
    scene,
    update(t) {
      glide(keys, t, 38);
      sea.update(t);
      man.pose("Idle", t);
      const u = k(t, tCat0, tCat1);
      cat.visible = u > 0.001;
      cat.scale.setScalar(Math.max(0.001, u));
      cat.position.set(CAT.x, sea.h(CAT.x, CAT.z) - 0.05, CAT.z);
      cat.rotation.set(0, -0.5, (sea.h(CAT.x, CAT.z - 1) - sea.h(CAT.x, CAT.z + 1)) * 0.2);
      r.outer.updateMatrixWorld(true);
      const pR = r.ropes[0].getWorldPosition(new V3()).add(new V3(0, RB, 0));
      const pL = new V3(0.55, LR, 0.4).applyMatrix4(r.inner.matrixWorld);
      ui.label("kattu", "கட்டு", pR, win(t, at(c, 0, 0.0), c.e(0) + 0.3, 0.25, 0.2), "");
      ui.label("maram", "மரம்", pL, win(t, at(c, 0, 0.18), c.e(0) + 0.3, 0.25, 0.2), "good");
      ui.label("cat", "பேரு மட்டும்", new V3(CAT.x, 1.2, CAT.z), win(t, tCat1, c.e(1) + 0.4, 0.25, 0.2), "cool");
      ui.draw.push((X, tt) => {
        const a = win(t, tName, c.e(0) + 0.3, 0.2, 0.2);
        nameTag(X, "கட்டுமரம்!", 540, 400, a, { font: '84px "Head"' });
        const p = screen(new V3(0, sandY(Z) + LR, Z));
        sparkles(X, p.x, p.y, 230, a, tt, 9, 17);
        const b = win(t, at(c, 1, 0.08), c.e(1) + 0.4, 0.25, 0.2);
        bigText(X, "கட்டுமரம்", 540, 250, '70px "Head"', "#ffffff", b);
        arrow(X, 540, 280, Math.PI / 2, 70, b, "#ffffff", 22);
        bigText(X, "Catamaran", 540, 450, '120px "Pop"', "#ffd23c", b);
      });
    },
  };
}

/** Thumbnail: the hook's kattumaram riding up the swell. */
export const THUMB = {
  at: 1.6,
  y: 130,
  centerY: 520,
  lines: [
    { text: "கட்டை மட்டும் கட்டி", kind: "ink", size: 92 },
    { text: "ஏன் <em>மூழ்காது?</em>", kind: "banner", size: 104 },
    { text: "வாங்க <em>பாக்கலாம்</em>", kind: "banner", size: 72, y: 0, color: "#0b1d4a", stroke: "#030a1f", tilt: 0.025 },
  ],
};

export const SCENES = {
  hook: (c, tl) => hero(c, tl, "start"),
  outro: (c, tl) => hero(c, tl, "end"),
  puzzle,
  build,
  surf,
  logs: logsScene,
  compare,
  ride,
  dry: dryScene,
  map: mapScene,
  name: nameScene,
};
