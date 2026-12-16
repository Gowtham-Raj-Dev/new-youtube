/**
 * Decrypted Things 02 "Railway Track Stones": why railway tracks sit on heaps of crushed stone (ballast).
 * Build-it story: sleepers + rails straight on soil → a heavy train squashes the soil, the track sinks →
 * rain pools under the sleepers, mud, the track tilts → round pebbles roll away, the track slides →
 * sharp crushed stones lock together, the track holds → cutaway: the load spreads wide, rain drains
 * through the gaps → weeds struggle → "Track Ballast" → back to the hook shot (loop).
 *
 * Sets: an open-country track (hook, build, sink, rain, pebbles, lock, weeds, names, outro), a white
 * studio turntable for the stone close-ups (lock), and a diorama cutaway of the track bed (section).
 */
import { THREE, V3, ui, camera, W, H, clamp01, ease, lerp, k, win, fract, hash, sky, lights, box, tex, blotch, dots, setDot, glide } from "/core.js";
import { cross, tick, arrow, sparkles, nameTag } from "/kit/icons.js";

// ───────────── shared bits ─────────────
const at = (c, i, f) => c.s(i) + (c.e(i) - c.s(i)) * f;
const screen = (v) => {
  const p = v.clone().project(camera);
  return { x: ((p.x + 1) / 2) * W, y: ((1 - p.y) / 2) * H };
};
const std = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.55, metalness: 0, ...o });

// Track sizes (toy metres). Rails run along x; z = across the track; y = up.
const SL = 2.6, SW = 0.26, SH = 0.2, SP = 0.62; // sleeper length (z), width (x), height, spacing
const G = 0.72, RH = 0.16, PL = 0.02; // rail at z = ±G, rail height, base plate
const BT = 1.75, HB = 0.55, BB = BT + 0.88; // ballast bed: top half-width, height, bottom half-width
const ST = HB + 0.07; // sleeper top on the ballast
const SOIL_TOP = SH - 0.04; // sleeper top when laid straight on the soil
const railTop = (top) => top + PL + RH;
const RT = railTop(ST); // rail top on the ballast
const SL1 = Math.hypot(BB - BT, HB);
const PROF_LEN = 2 * SL1 + 2 * BT;
/** A point on the ballast bed's outline (left foot → over the top → right foot) and its outward normal. */
function profile(s) {
  if (s < SL1) {
    const u = s / SL1;
    return { z: lerp(-BB, -BT, u), y: u * HB, nz: -HB / SL1, ny: (BB - BT) / SL1 };
  }
  s -= SL1;
  if (s < 2 * BT) return { z: -BT + s, y: HB, nz: 0, ny: 1 };
  s -= 2 * BT;
  const u = Math.min(1, s / SL1);
  return { z: lerp(BT, BB, u), y: (1 - u) * HB, nz: HB / SL1, ny: (BB - BT) / SL1 };
}
/** Height of the ballast surface at z. */
const bedY = (z) => (Math.abs(z) < BT ? HB : Math.max(0, (HB * (BB - Math.abs(z))) / (BB - BT)));

let MAT = null;
function mats() {
  if (MAT) return MAT;
  const soilT = tex(256, (g, s, r) => blotch(g, s, r, "#a5703f", [[40, s / 7, ["#8d5c33", "#b8834f", "#96643a"], 0.55]], [[1400, 1.6, ["#5f3d22", "#d2a574", "#7a5030"], 0.55]]), { repeat: [14, 3], seed: 3 });
  const grassT = tex(256, (g, s, r) => blotch(g, s, r, "#6cc04a", [[40, s / 6, ["#5aae3c", "#7fd05a", "#4f9e36"], 0.5]], [[1600, 1.4, ["#3f8a2a", "#9be070"], 0.5]]), { repeat: [40, 40], seed: 5 });
  const cutT = tex(256, (g, s, r) => {
    // Earth in section: a darker topsoil band, then lighter packed layers, with pebbles and specks.
    const bands = [["#7a4e2c", 0.16], ["#a56f42", 0.34], ["#b98553", 0.3], ["#c99a66", 0.2]];
    let y = 0;
    for (const [col, h] of bands) {
      g.fillStyle = col;
      g.fillRect(0, y * s, s, h * s + 1);
      y += h;
    }
    for (let i = 0; i < 900; i++) {
      g.globalAlpha = 0.25 + r() * 0.5;
      g.fillStyle = ["#5f3d22", "#e0b989", "#8d6a4a"][Math.floor(r() * 3)];
      g.beginPath();
      g.ellipse(r() * s, r() * s, 1 + r() * 3, 1 + r() * 2, 0, 0, 7);
      g.fill();
    }
    g.globalAlpha = 1;
  }, { repeat: [5, 1], seed: 9 });
  const concT = tex(128, (g, s, r) => blotch(g, s, r, "#bdb9b1", [[20, s / 6, ["#aca8a0", "#cbc8c1"], 0.4]], [[900, 1.1, ["#9a968e", "#efeee9", "#878279"], 0.5]]), { seed: 7 });
  // Crushed granite: grey with black, white and rusty specks (instance colours tint it per stone).
  const granT = tex(256, (g, s, r) => blotch(g, s, r, "#c4c4c1", [[30, s / 6, ["#b0b0ad", "#d4d3cf", "#beb6ab"], 0.45]], [[6000, 1.1, ["#5a5a5a", "#ecece9", "#8b857d", "#3a3a3a", "#a8987f"], 0.42]]), { seed: 21 });
  // River pebbles: smooth, creamy, softly mottled.
  const pebT = tex(128, (g, s, r) => blotch(g, s, r, "#e6dccb", [[24, s / 4, ["#d6c7ad", "#f2ebdf", "#cbbca4"], 0.55]], [[500, 1.1, ["#b5a387", "#fbf7ef"], 0.35]]), { seed: 23 });
  MAT = {
    soil: std(0xffffff, { roughness: 0.95, map: soilT }),
    grass: std(0xffffff, { roughness: 1, map: grassT }),
    cut: std(0xffffff, { roughness: 1, map: cutT }),
    concrete: std(0xffffff, { roughness: 0.85, map: concT }),
    rail: std(0x7d5a46, { roughness: 0.78, metalness: 0.35 }), // rusty rail sides
    head: std(0xdfe3e8, { roughness: 0.28, metalness: 0.45 }), // polished running surface
    plate: std(0x3a3e45, { roughness: 0.6, metalness: 0.3 }),
    clip: std(0x55595f, { roughness: 0.4, metalness: 0.6 }),
    core: std(0x2c2e33, { roughness: 1 }),
    stone: std(0xffffff, { roughness: 0.93, map: granT }),
    pebble: std(0xffffff, { roughness: 0.26, map: pebT }),
    loco: std(0xd23a30, { roughness: 0.35, metalness: 0.15 }),
    coach: std(0x2a62c4, { roughness: 0.35, metalness: 0.15 }),
    cream: std(0xf6e8c8, { roughness: 0.5 }),
    roof: std(0x9aa1ab, { roughness: 0.45, metalness: 0.35 }),
    steel: std(0x7c838c, { roughness: 0.35, metalness: 0.8 }),
    under: std(0x30343b, { roughness: 0.8 }),
    frame: std(0x1f2329, { roughness: 0.5, metalness: 0.2 }),
    dark: std(0x262a31, { roughness: 0.7 }),
    wheel: std(0x4a4f57, { roughness: 0.35, metalness: 0.6 }),
    glass: std(0x16324f, { roughness: 0.15, metalness: 0.2 }),
    lamp: std(0xfff3b0, { roughness: 0.3, emissive: 0xffd34d, emissiveIntensity: 0.6 }),
    yellow: std(0xffd23c, { roughness: 0.5 }),
    trunk: std(0x7a5232, { roughness: 0.9 }),
    leaf: std(0x4fae3e, { roughness: 0.8 }),
    leaf2: std(0x3d9a35, { roughness: 0.8 }),
    drop: std(0x3fa0f5, { roughness: 0.15, emissive: 0x0f4e8a, emissiveIntensity: 0.35 }),
    arrow: std(0xff7a1a, { roughness: 0.35, emissive: 0x7a2a00, emissiveIntensity: 0.35 }),
    tuft: std(0x58b83c, { roughness: 0.85 }),
    studio: std(0xe6cfa6, { roughness: 0.75 }),
    rim: std(0x2a4f8f, { roughness: 0.45 }),
  };
  return MAT;
}

/** Push the vertices of a polyhedron in or out (same amount where faces meet), then flat-shade it: a rock. */
function rock(geo, amt, seed, jit = 0) {
  const p = geo.attributes.position;
  const keys = new Map();
  for (let i = 0; i < p.count; i++) {
    const key = `${p.getX(i).toFixed(3)},${p.getY(i).toFixed(3)},${p.getZ(i).toFixed(3)}`;
    if (!keys.has(key)) keys.set(key, keys.size);
    const id = keys.get(key);
    const f = 1 + (hash(id, seed) - 0.5) * amt;
    // Sideways jitter too, so faces break into uneven fracture planes (crushed-stone look).
    p.setXYZ(i, p.getX(i) * f + (hash(id, seed + 50) - 0.5) * jit, p.getY(i) * f + (hash(id, seed + 51) - 0.5) * jit, p.getZ(i) * f + (hash(id, seed + 52) - 0.5) * jit);
  }
  p.needsUpdate = true;
  geo.computeVertexNormals();
  // Per-face box-projected UVs, so the granite grain never smears across a stretched face.
  const uv = geo.attributes.uv, nr = geo.attributes.normal;
  if (uv && !geo.index)
    for (let i = 0; i < p.count; i += 3) {
      const ax = Math.abs(nr.getX(i)), ay = Math.abs(nr.getY(i)), az = Math.abs(nr.getZ(i));
      const ou = hash(i, seed + 60), ov = hash(i, seed + 61);
      for (let j = i; j < i + 3; j++) {
        const x = p.getX(j), y = p.getY(j), z = p.getZ(j);
        const [u, v] = ax >= ay && ax >= az ? [z, y] : ay >= az ? [x, z] : [x, y];
        uv.setXY(j, u * 0.4 + ou, v * 0.4 + ov);
      }
    }
  if (uv) uv.needsUpdate = true;
  return geo;
}
let STONE_GEOS = null, PEBBLE_GEO = null;
/** Four angular stone shapes (flat fracture faces), shared by every bed. */
const stoneGeos = () =>
  STONE_GEOS ||
  (STONE_GEOS = [
    rock(new THREE.DodecahedronGeometry(1, 0), 0.38, 11, 0.24),
    rock(new THREE.IcosahedronGeometry(1, 0), 0.3, 12, 0.22),
    rock(new THREE.DodecahedronGeometry(1, 0), 0.44, 13, 0.3),
    rock(new THREE.IcosahedronGeometry(1, 1), 0.34, 14, 0.2),
  ]);
/** A smooth river pebble: a sphere-like icosahedron with round normals. */
const pebbleGeo = () => {
  if (PEBBLE_GEO) return PEBBLE_GEO;
  const g = new THREE.IcosahedronGeometry(1, 1);
  const p = g.attributes.position, n = g.attributes.normal;
  for (let i = 0; i < p.count; i++) {
    const v = new V3(p.getX(i), p.getY(i), p.getZ(i)).normalize();
    n.setXYZ(i, v.x, v.y, v.z);
  }
  n.needsUpdate = true;
  return (PEBBLE_GEO = g);
};

const STONE_COLS = [0xb0b3b8, 0x9c9fa5, 0xc4c5c6, 0x8a8e94, 0xb6aea4, 0xa39a90, 0x7f838a, 0x96928c];
const PEBBLE_COLS = [0xf2e6d0, 0xe0cdb0, 0xfaf3e6, 0xd2c0a6, 0xebe0cf, 0xcdbfae];

/**
 * The ballast bed along x (x0 ± L/2): a dark core (so the gaps between stones read) and instanced
 * stones over its outline. `kind` "stone" = sharp crushed stone, "pebble" = smooth round pebbles.
 * `xs` = sleeper positions (no stones poke through them). `face` fills the +x end with stones (cutaway).
 * place(fn) re-poses every stone each frame: fn(i, base, pos, scale, quat) may change pos/scale/quat.
 */
function ballast(scene, { L = 12, x0 = 0, kind = "stone", xs = [], d = 0.115, seed = 1, face = false } = {}) {
  const M = mats();
  const list = [];
  const nx = Math.round(L / d), ns = Math.round(PROF_LEN / d), dx = L / nx, ds = PROF_LEN / ns;
  let n = 0;
  const underSleeper = (x, z, y) => Math.abs(z) < SL / 2 + 0.04 && y > ST - SH - 0.09 && xs.some((q) => Math.abs(x - q) < SW / 2 + 0.05);
  for (let ix = 0; ix < nx; ix++)
    for (let is = 0; is < ns; is++) {
      n++;
      const r = kind === "stone" ? 0.058 + hash(n, seed + 2) * 0.034 : 0.064 + hash(n, seed + 2) * 0.03;
      const x = x0 - L / 2 + (ix + 0.5 + (hash(n, seed) - 0.5) * 0.7) * dx;
      if (x < x0 - L / 2 + r * 0.6 || x > x0 + L / 2 - r * 0.6) continue;
      const p = profile((is + 0.5 + (hash(n, seed + 1) - 0.5) * 0.7) * ds);
      const y = p.y - p.ny * r * 0.25, z = p.z - p.nz * r * 0.25;
      if (underSleeper(x, z, y)) continue;
      list.push([x, y, z, r, n]);
    }
  if (face) {
    // The cut end: a full mosaic of stones across the trapezoid (with the dark core showing between).
    const xf = x0 + L / 2 - 0.06;
    for (let iy = 0; iy < 6; iy++)
      for (let iz = 0; iz < 48; iz++) {
        n++;
        const r = 0.06 + hash(n, seed + 2) * 0.03;
        const y = 0.06 + iy * 0.1 + (hash(n, seed + 3) - 0.5) * 0.03;
        const z = -BB + 0.07 + iz * 0.11 + (hash(n, seed + 4) - 0.5) * 0.04;
        if (y > HB - 0.02 || Math.abs(z) > BB - ((BB - BT) * y) / HB - 0.05) continue;
        if (Math.abs(z) < SL / 2 + 0.04 && y + r * 0.7 > ST - SH && xs.some((q) => Math.abs(xf - q) < SW / 2 + 0.05)) continue;
        list.push([xf + (hash(n, seed + 5) - 0.5) * 0.03, y, z, r, n]);
      }
  }
  const geos = kind === "stone" ? stoneGeos() : [pebbleGeo()];
  const nv = geos.length;
  const vOf = (id) => Math.min(nv - 1, Math.floor(hash(id, seed + 10) * nv));
  const counts = new Array(nv).fill(0);
  for (const it of list) counts[vOf(it[4])]++;
  const meshes = geos.map((geo, v) => {
    const m = new THREE.InstancedMesh(geo, kind === "stone" ? M.stone : M.pebble, Math.max(1, counts[v]));
    m.castShadow = false;
    m.receiveShadow = true;
    m.frustumCulled = false;
    m.count = counts[v];
    scene.add(m);
    return m;
  });
  const mesh = meshes[0];
  const used = new Array(nv).fill(0);
  const cols = kind === "stone" ? STONE_COLS : PEBBLE_COLS;
  const col = new THREE.Color();
  const base = list.map(([x, y, z, r, id]) => {
    const sx = r * (0.85 + hash(id, seed + 3) * 0.45);
    const sy = r * (kind === "stone" ? 0.7 + hash(id, seed + 4) * 0.4 : 0.58 + hash(id, seed + 4) * 0.14);
    const sz = r * (0.85 + hash(id, seed + 5) * 0.45);
    const e = kind === "stone" ? new THREE.Euler(hash(id, seed + 6) * 6.28, hash(id, seed + 7) * 6.28, hash(id, seed + 8) * 6.28) : new THREE.Euler((hash(id, seed + 6) - 0.5) * 0.4, hash(id, seed + 7) * 6.28, (hash(id, seed + 8) - 0.5) * 0.4);
    const v = vOf(id), j = used[v]++;
    meshes[v].setColorAt(j, col.setHex(cols[Math.floor(hash(id, seed + 9) * cols.length)]));
    return { p: new V3(x, y, z), s: new V3(sx, sy, sz), q: new THREE.Quaternion().setFromEuler(e), r, id, v, j };
  });
  meshes.forEach((m) => m.instanceColor && (m.instanceColor.needsUpdate = true));
  // The dark core under the stones.
  const sh = new THREE.Shape();
  sh.moveTo(-(BB - 0.09), 0.01);
  sh.lineTo(BB - 0.09, 0.01);
  sh.lineTo(BT - 0.07, HB - 0.07);
  sh.lineTo(-(BT - 0.07), HB - 0.07);
  sh.closePath();
  const cg = new THREE.ExtrudeGeometry(sh, { depth: L - 0.1, bevelEnabled: false });
  cg.translate(0, 0, -(L - 0.1) / 2);
  cg.rotateY(Math.PI / 2);
  const core = new THREE.Mesh(cg, M.core);
  core.position.x = x0;
  core.receiveShadow = true;
  scene.add(core);
  const m4 = new THREE.Matrix4(), tp = new V3(), ts = new V3(), tq = new THREE.Quaternion();
  const place = (fn) => {
    for (let i = 0; i < base.length; i++) {
      const b = base[i];
      tp.copy(b.p);
      ts.copy(b.s);
      tq.copy(b.q);
      if (fn) fn(i, b, tp, ts, tq);
      meshes[b.v].setMatrixAt(b.j, m4.compose(tp, tq, ts));
    }
    meshes.forEach((m) => (m.instanceMatrix.needsUpdate = true));
  };
  place(null);
  return { mesh, meshes, core, base, place };
}

const GEO = new Map();
/** A flat-bottom rail profile (I-shape), extruded along x, `len` long, base at y = 0. */
function railGeo(len) {
  const key = `r${len}`;
  if (GEO.has(key)) return GEO.get(key);
  const s = new THREE.Shape();
  const P = [[-0.07, 0], [0.07, 0], [0.07, 0.022], [0.022, 0.042], [0.022, 0.104], [0.045, 0.114], [0.045, RH], [-0.045, RH], [-0.045, 0.114], [-0.022, 0.104], [-0.022, 0.042], [-0.07, 0.022]];
  s.moveTo(...P[0]);
  for (const p of P.slice(1)) s.lineTo(...p);
  s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth: len, bevelEnabled: false });
  g.translate(0, 0, -len / 2);
  g.rotateY(Math.PI / 2);
  GEO.set(key, g);
  return g;
}

/** A pre-stressed concrete sleeper: tapered sides (wide foot, narrower top), bevelled edges; centred. */
function sleeperGeo() {
  if (GEO.has("sleeper")) return GEO.get("sleeper");
  const s = new THREE.Shape();
  const b = 0.012;
  s.moveTo(-SW / 2 + b, -SH / 2 + b);
  s.lineTo(SW / 2 - b, -SH / 2 + b);
  s.lineTo(SW * 0.36 - b, SH / 2 - b);
  s.lineTo(-SW * 0.36 + b, SH / 2 - b);
  s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth: SL - 2 * b, bevelEnabled: true, bevelThickness: b, bevelSize: b, bevelSegments: 1 });
  g.translate(0, 0, -(SL - 2 * b) / 2);
  GEO.set("sleeper", g);
  return g;
}

/**
 * Sleepers + base plates + clips + two rails, in one group, ending flush at x0 + L/2. `top` = sleeper
 * top height. bend(fn) sinks it along x by fn(x) (rails follow in short segments).
 */
function track(scene, { L = 12, x0 = 0, top = ST } = {}) {
  const M = mats();
  const g = new THREE.Group();
  const xs = [];
  for (let x = x0 + L / 2 - SW / 2 - 0.02; x > x0 - L / 2 + SW / 2; x -= SP) xs.push(x);
  const slabG = sleeperGeo(), plateG = new THREE.BoxGeometry(0.2, PL, 0.34), clipG = new THREE.BoxGeometry(0.07, 0.05, 0.05);
  const sleepers = xs.map((x) => {
    const s = new THREE.Group();
    const slab = new THREE.Mesh(slabG, M.concrete);
    slab.castShadow = slab.receiveShadow = true;
    s.add(slab);
    for (const z of [-G, G]) {
      const p = new THREE.Mesh(plateG, M.plate);
      p.position.set(0, SH / 2 + PL / 2, z);
      s.add(p);
      for (const dz of [-0.1, 0.1]) {
        const cl = new THREE.Mesh(clipG, M.clip);
        cl.position.set(0, SH / 2 + PL + 0.025, z + dz);
        s.add(cl);
      }
    }
    s.position.set(x, top - SH / 2, 0);
    g.add(s);
    return s;
  });
  const SEG = SP / 2;
  const rg = railGeo(SEG + 0.004);
  const headG = GEO.get("head") || GEO.set("head", new THREE.BoxGeometry(SEG + 0.004, 0.01, 0.084)).get("head");
  const rails = [];
  for (const z of [-G, G])
    for (let x = x0 + L / 2 - SEG / 2; x > x0 - L / 2; x -= SEG) {
      const m = new THREE.Mesh(rg, M.rail);
      m.castShadow = m.receiveShadow = true;
      const hd = new THREE.Mesh(headG, M.head);
      hd.position.y = RH - 0.003;
      m.add(hd);
      m.position.set(x, top + PL, z);
      m.userData.x = x;
      g.add(m);
      rails.push(m);
    }
  scene.add(g);
  return {
    group: g,
    sleepers,
    rails,
    xs,
    top,
    bend(fn) {
      const d = (x) => (fn(x + 0.01) - fn(x - 0.01)) / 0.02;
      sleepers.forEach((s, i) => {
        s.position.y = top - SH / 2 + fn(xs[i]);
        s.rotation.z = Math.atan(d(xs[i]));
      });
      rails.forEach((m) => {
        m.position.y = top + PL + fn(m.userData.x);
        m.rotation.z = Math.atan(d(m.userData.x));
      });
    },
  };
}

/**
 * A toy train (front at local x = 0, running toward +x): a red loco and `cars` blue coaches, wheels on
 * the rails. Its group sits at rail-top height. `veh` = [{ g, cx }] for per-vehicle bobbing.
 */
function makeTrain(scene, { cars = 2 } = {}) {
  const M = mats();
  const g = new THREE.Group();
  const wheelG = new THREE.CylinderGeometry(0.21, 0.21, 0.1, 28);
  wheelG.rotateX(Math.PI / 2);
  const flangeG = new THREE.CylinderGeometry(0.235, 0.235, 0.025, 28);
  flangeG.rotateX(Math.PI / 2);
  const axleG = new THREE.CylinderGeometry(0.035, 0.035, 2 * G + 0.2, 10);
  axleG.rotateX(Math.PI / 2);
  const springG = new THREE.CylinderGeometry(0.055, 0.055, 0.16, 12);
  const bufG = new THREE.CylinderGeometry(0.07, 0.07, 0.16, 16);
  bufG.rotateZ(Math.PI / 2);
  /** Body cross-section (z, y): straight sides, a gently curved roof; extruded along x. */
  const bodyGeo = (len, roof) => {
    const key = `b${len}${roof}`;
    if (GEO.has(key)) return GEO.get(key);
    const s = new THREE.Shape();
    if (roof) {
      s.moveTo(1.005, 1.86);
      s.quadraticCurveTo(0.99, 2.14, 0, 2.16);
      s.quadraticCurveTo(-0.99, 2.14, -1.005, 1.86);
      s.closePath();
    } else {
      s.moveTo(-1, 0.6);
      s.lineTo(1, 0.6);
      s.lineTo(1, 1.86);
      s.quadraticCurveTo(0.985, 2.13, 0, 2.15);
      s.quadraticCurveTo(-0.985, 2.13, -1, 1.86);
      s.closePath();
    }
    const d = roof ? len - 0.04 : len - 0.06;
    const g = new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: !roof, bevelThickness: 0.03, bevelSize: 0.03, bevelSegments: 2, curveSegments: 14 });
    g.translate(0, 0, -d / 2);
    g.rotateY(Math.PI / 2);
    GEO.set(key, g);
    return g;
  };
  const veh = [];
  let x = 0;
  const add = (len, loco) => {
    const v = new THREE.Group();
    // Bogies: two wheelsets each, side frames outside the wheels, coil springs, a bolster.
    for (const bx of [-(len / 2 - 0.75), len / 2 - 0.75]) {
      for (const sz of [-1, 1]) {
        const fr = box(1.3, 0.12, 0.07, M.frame, bx, 0.3, sz * (G + 0.11));
        fr.castShadow = false;
        v.add(fr);
        for (const ax of [-0.33, 0.33]) v.add(box(0.16, 0.16, 0.09, M.under, bx + ax, 0.22, sz * (G + 0.12)));
        for (const sx of [-0.12, 0.12]) {
          const sp = new THREE.Mesh(springG, M.steel);
          sp.position.set(bx + sx, 0.44, sz * (G + 0.1));
          v.add(sp);
        }
      }
      v.add(box(0.32, 0.1, 2 * G + 0.3, M.frame, bx, 0.36, 0));
      for (const ax of [-0.33, 0.33]) {
        const a = new THREE.Mesh(axleG, M.steel);
        a.position.set(bx + ax, 0.21, 0);
        v.add(a);
        for (const z of [-G, G]) {
          const w = new THREE.Mesh(wheelG, M.wheel);
          w.position.set(bx + ax, 0.21, z);
          w.castShadow = true;
          const fl = new THREE.Mesh(flangeG, M.wheel);
          fl.position.set(bx + ax, 0.21, z - Math.sign(z) * 0.055);
          v.add(w, fl);
        }
      }
    }
    // Underframe, equipment boxes, buffers at both ends.
    v.add(box(len, 0.1, 1.9, M.frame, 0, 0.55, 0));
    v.add(box(len * 0.34, 0.2, 1.3, M.under, 0, 0.42, 0));
    for (const ex of [-1, 1])
      for (const z of [-0.6, 0.6]) {
        const b = new THREE.Mesh(bufG, M.steel);
        b.position.set(ex * (len / 2 + 0.06), 0.62, z);
        v.add(b);
      }
    const body = new THREE.Mesh(bodyGeo(len, false), loco ? M.loco : M.coach);
    body.castShadow = body.receiveShadow = true;
    const roof = new THREE.Mesh(bodyGeo(len, true), M.roof);
    v.add(body, roof);
    // A cream window band and a thin skirt line.
    v.add(box(len - 0.02, 0.36, 2.012, M.cream, 0, 1.45, 0));
    v.add(box(len - 0.02, 0.05, 2.012, M.cream, 0, 0.78, 0));
    if (loco) {
      // Cab front: framed windscreens, twin headlights, marker lamps, a yellow-black buffer beam.
      v.add(box(0.03, 0.44, 1.7, M.frame, len / 2 + 0.03, 1.62, 0));
      for (const z of [-0.42, 0.42]) v.add(box(0.03, 0.36, 0.7, M.glass, len / 2 + 0.045, 1.62, z));
      for (const z of [-0.2, 0.2]) {
        const lamp = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.05, 20), M.lamp);
        lamp.rotation.z = Math.PI / 2;
        lamp.position.set(len / 2 + 0.04, 2.0, z);
        v.add(lamp);
      }
      for (const z of [-0.72, 0.72]) v.add(box(0.03, 0.1, 0.14, M.lamp, len / 2 + 0.04, 1.1, z));
      v.add(box(0.05, 0.18, 2.0, M.yellow, len / 2 + 0.04, 0.82, 0));
      for (let i = 0; i < 5; i++) v.add(box(0.052, 0.18, 0.16, M.frame, len / 2 + 0.042, 0.82, -0.8 + i * 0.4));
      // Side windows and a cab door.
      for (let i = 0; i < 2; i++) v.add(box(0.5, 0.26, 2.022, M.glass, len / 2 - 1.3 - i * 0.7, 1.45, 0));
      v.add(box(0.36, 0.9, 2.016, M.frame, len / 2 - 0.45, 1.2, 0));
      v.add(box(0.28, 0.3, 2.024, M.glass, len / 2 - 0.45, 1.45, 0));
      // Folded pantograph on the roof.
      const pg = new THREE.Group();
      for (const z of [-0.35, 0.35]) {
        const ins = new THREE.Mesh(springG, M.cream);
        ins.position.set(-0.3, 2.22, z);
        pg.add(ins);
      }
      pg.add(box(0.9, 0.04, 0.8, M.frame, -0.3, 2.31, 0));
      pg.add(box(0.06, 0.05, 1.3, M.steel, 0.1, 2.36, 0));
      v.add(pg);
    } else {
      for (let i = 0; i < 4; i++) v.add(box(0.52, 0.27, 2.022, M.glass, -len / 2 + 0.62 + i * 0.72, 1.45, 0));
      for (const ex of [-1, 1]) v.add(box(0.32, 1.0, 2.016, M.frame, ex * (len / 2 - 0.24), 1.17, 0));
      // Gangway bellows towards the next coach.
      v.add(box(0.34, 1.3, 1.2, M.under, len / 2 + 0.15, 1.3, 0));
    }
    v.position.x = x - len / 2;
    g.add(v);
    veh.push({ g: v, cx: x - len / 2, len });
    x -= len + 0.3;
  };
  add(3.6, true);
  for (let i = 0; i < cars; i++) add(3.4, false);
  scene.add(g);
  return { group: g, veh, length: -x - 0.3 };
}

/** A 3D arrow pointing down (-y) from its origin: shaft + cone. */
function arrowDown(len, r, mat) {
  const g = new THREE.Group();
  const sh = new THREE.Mesh(new THREE.CylinderGeometry(r, r, len * 0.62, 16), mat);
  sh.position.y = -len * 0.31;
  const co = new THREE.Mesh(new THREE.ConeGeometry(r * 2.4, len * 0.38, 20), mat);
  co.rotation.x = Math.PI;
  co.position.y = -len * 0.81;
  g.add(sh, co);
  return g;
}

/** Toy trees far behind the track (z < 0). */
function trees(scene) {
  const M = mats();
  const crown = new THREE.IcosahedronGeometry(1, 1);
  for (let i = 0; i < 16; i++) {
    const x = -30 + i * 4 + (hash(i, 71) - 0.5) * 2.5, z = -9 - hash(i, 72) * 9, s = 0.8 + hash(i, 73) * 0.8;
    const t = new THREE.Mesh(new THREE.CylinderGeometry(0.08 * s, 0.14 * s, 1.6 * s, 10), M.trunk);
    t.position.set(x, 0.78 * s, z);
    t.castShadow = false;
    scene.add(t);
    // A crown of 4 overlapping leaf clumps, two greens, for a fuller, less toy-like tree.
    for (let j = 0; j < 4; j++) {
      const c = new THREE.Mesh(crown, (i + j) % 2 ? M.leaf : M.leaf2);
      const a = j * 1.7 + hash(i, 74) * 6;
      const rr = j === 0 ? 0 : 0.45 * s;
      c.position.set(x + Math.cos(a) * rr, (j === 0 ? 2.05 : 1.65 + hash(i * 4 + j, 75) * 0.35) * s, z + Math.sin(a) * rr * 0.6);
      const cs = (j === 0 ? 0.8 : 0.58 + hash(i * 4 + j, 76) * 0.2) * s;
      c.scale.set(cs, cs * 0.85, cs);
      c.castShadow = false;
      scene.add(c);
    }
  }
}

/** Open country: sky, sun, grass, a soil strip under the track (top at y = 0), trees. */
function world(scene, { skyTop = "#4fa3f7", skyBot = "#d6ecff", fog = 0xd6ecff, soilMat = null, target = [0, 0.4, 0], box: bx = 6.5 } = {}) {
  const M = mats();
  scene.background = sky(skyTop, skyBot);
  scene.fog = new THREE.Fog(fog, 24, 80);
  const L = lights(scene, { sun: [target[0] + 5, 9, target[2] + 6], target, color: 0xfff3dd, power: 3.0, hemi: [0xe8f4ff, 0x8a8070, 0.9], box: bx, env: 0.7 });
  const grass = new THREE.Mesh(new THREE.PlaneGeometry(200, 200), M.grass);
  grass.rotation.x = -Math.PI / 2;
  grass.position.y = -0.03;
  grass.receiveShadow = true;
  scene.add(grass);
  const soil = box(40, 0.5, 6.4, soilMat || M.soil, 0, -0.25, 0, scene);
  trees(scene);
  return { soil, sun: L.sun };
}

/** A wide outline ring + arrow + sparkles round a screen point (the hook's call-out). */
function ring(X, p, r, a, tt, from = [1, 1]) {
  X.globalAlpha = a;
  X.lineWidth = 14;
  X.strokeStyle = "#ff2d20";
  X.shadowColor = "rgba(0,0,0,.35)";
  X.shadowBlur = 12;
  X.beginPath();
  X.arc(p.x, p.y, r * (0.7 + 0.3 * ease(a)), 0, Math.PI * 2);
  X.stroke();
  X.shadowColor = "transparent";
  X.globalAlpha = 1;
  arrow(X, p.x + from[0] * (r + 150), p.y + from[1] * (r + 150), Math.atan2(-from[1], -from[0]), 170, a, "#ff2d20", 30);
  sparkles(X, p.x, p.y, r * 1.4, a, tt, 6, 21);
}

// ───────────── 1 + 17. Hook and outro: low over the stones, a train rolls past, a red ring on the stones ─────────────
function hero(c, tl, mode) {
  const scene = new THREE.Scene();
  world(scene, { target: [-0.4, 0.4, 0.8], box: 4.5 });
  const tr = track(scene, { L: 12, top: ST });
  const bed = ballast(scene, { L: 12, xs: tr.xs, seed: 3 });
  const train = makeTrain(scene, { cars: 2 });
  train.group.position.y = RT;
  const R0 = new V3(0.35, HB + 0.02, 1.75);
  // "end" plays the hook's shot timed to its own line, so the video's end matches its start.
  const t0 = mode === "end" ? c.s(0) - 0.35 : 0;
  const P0 = { p: [3.3, 1.9, 6.8], l: [-0.2, 1.0, 0.6] };
  const keys = [{ t: t0, ...P0 }, { t: c.e(0) + 0.3, p: [2.6, 1.55, 5.6], l: [-0.1, 0.85, 0.8] }];
  const tStart = c.s(0) - 0.4;
  return {
    scene,
    update(t) {
      glide(keys, t, 36);
      train.group.position.x = -5.5 + (t - tStart) * 3.4;
      const a = win(t, c.s(0) + 0.3, c.e(0) + 0.8, 0.2, 0.3);
      if (a < 0.003) return;
      ui.draw.push((X, tt) => {
        const p = screen(R0);
        ring(X, p, 120 * (1 + 0.05 * Math.sin(tt * 7)), a, tt, [1, 1]);
      });
    },
  };
}

// ───────────── 2-3. Build: sleepers and rails laid straight on the soil ─────────────
function build(c) {
  const scene = new THREE.Scene();
  world(scene, { target: [0, 0.2, 0], box: 5 });
  const tr = track(scene, { L: 14, top: SOIL_TOP });
  // Sleepers drop in one by one (near the camera first), then the rails.
  const tS0 = at(c, 1, 0.05), tR0 = at(c, 1, 0.5), tR1 = at(c, 1, 0.72), tDone = at(c, 1, 0.8);
  const order = tr.xs.map((x, i) => ({ i, d: Math.abs(x - 1.2) })).sort((a, b) => a.d - b.d).map((o, j) => [o.i, j]);
  const delay = new Map(order);
  const keys = [{ t: c.s(0) - 0.4, p: [5.6, 4.2, 8.2], l: [0, 0.0, 0] }, { t: c.e(0), p: [5.0, 3.7, 7.3], l: [0, 0.05, 0] }, { t: c.e(1) + 0.6, p: [3.9, 2.8, 5.9], l: [0, 0.15, 0] }];
  return {
    scene,
    update(t) {
      glide(keys, t, 36);
      tr.sleepers.forEach((s, i) => {
        const u = k(t, tS0 + delay.get(i) * 0.07, tS0 + delay.get(i) * 0.07 + 0.35);
        s.visible = u > 0.001;
        s.position.y = SOIL_TOP - SH / 2 + (1 - u) * 2.2;
      });
      const r = k(t, tR0, tR1);
      tr.rails.forEach((m) => {
        m.visible = r > 0.001;
        m.position.y = SOIL_TOP + PL + (1 - r) * 1.6;
      });
      ui.label("soil", "மண்ணு", new V3(1.6, 0.0, 2.4), win(t, c.s(0) + 0.4, c.e(1) + 0.4, 0.3, 0.2));
      ui.label("sl", "ஸ்லீப்பர் கட்டை", new V3(-0.45, SOIL_TOP, 1.1), win(t, at(c, 1, 0.3), c.e(1) + 0.4, 0.3, 0.2), "cool");
      ui.label("rl", "தண்டவாளம்", new V3(-1.6, railTop(SOIL_TOP), -G), win(t, tR1, c.e(1) + 0.4, 0.3, 0.2), "good");
      ui.draw.push((X) => tick(X, 540, 420, 130, win(t, tDone, c.e(1) + 0.4, 0.15, 0.2)));
    },
  };
}

// ───────────── 4-6. Sink: a heavy train squashes the soil; the track sinks into a dip ─────────────
function sink(c) {
  const scene = new THREE.Scene();
  world(scene, { target: [0, 0.4, 0], box: 6.5 });
  const tr = track(scene, { L: 22, top: SOIL_TOP });
  const train = makeTrain(scene, { cars: 2 });
  const rtop = railTop(SOIL_TOP);
  // Red pressure patches on the soil under the sleepers near the middle.
  const patchM = new THREE.MeshBasicMaterial({ color: 0xff3020, transparent: true, opacity: 0, depthWrite: false });
  const patches = tr.xs
    .filter((x) => Math.abs(x) < 2.6)
    .map((x) => {
      const p = new THREE.Mesh(new THREE.PlaneGeometry(SW + 0.16, SL + 0.16), patchM);
      p.rotation.x = -Math.PI / 2;
      p.position.set(x, 0.006, 0);
      scene.add(p);
      return p;
    });
  // Train: the front reaches x = 0 as line 5 starts, the tail clears the dip mid line 6.
  const v = (train.length + 2) / (at(c, 2, 0.55) - c.s(1));
  const xFront = (t) => (t - c.s(1)) * v;
  const depth = (t) => 0.17 * k(t, at(c, 1, 0.55), at(c, 2, 0.45));
  const dip = (A) => (x) => -A * Math.exp(-(x * x) / 2.2);
  const keys = [
    { t: c.s(0) - 0.4, p: [-1.2, 2.9, 9.6], l: [-3.2, 1.0, 0] },
    { t: c.e(0), p: [0.6, 2.6, 9.0], l: [-1.2, 0.9, 0] },
    { t: at(c, 1, 0.6), p: [2.6, 2.7, 8.2], l: [0, 0.6, 0] },
    { t: c.e(2) + 0.5, p: [3.4, 3.0, 7.6], l: [0.2, 0.2, 0] },
  ];
  return {
    scene,
    update(t) {
      glide(keys, t, 38);
      const A = depth(t);
      const f = dip(A);
      tr.bend(f);
      const xf = xFront(t);
      train.group.position.set(xf, rtop, 0);
      train.veh.forEach((o) => {
        const gx = xf + o.cx;
        o.g.position.y = (f(gx - o.len / 2 + 0.75) + f(gx + o.len / 2 - 0.75)) / 2;
        o.g.rotation.z = Math.atan((f(gx + o.len / 2 - 0.75) - f(gx - o.len / 2 + 0.75)) / (o.len - 1.5));
      });
      // Line 5: the soil under the sleepers glows red (only that little area carries it).
      patchM.opacity = 0.55 * win(t, at(c, 1, 0.25), c.e(2) - 0.4, 0.4, 0.4) * (0.75 + 0.25 * Math.sin(t * 8));
      patches.forEach((p, i) => (p.position.y = 0.006 + f(p.position.x)));
      const tailPast = xf - train.length;
      ui.label("heavy", "கனமான ரயில்", new V3(xf - 1.8, rtop + 2.2, 0), win(t, at(c, 0, 0.45), c.e(0) + 0.3, 0.25, 0.2), "hot");
      ui.label("small", "கொஞ்ச இடம் தான்", new V3(Math.max(tailPast + 0.3, 0.9), 0.02, 1.3), win(t, at(c, 1, 0.35), c.e(1) + 0.2, 0.3, 0.2), "hot");
      const aw = win(t, at(c, 1, 0.2), at(c, 2, 0.3), 0.3, 0.3);
      if (aw > 0.003)
        ui.draw.push((X) => {
          for (const x of [-0.62, 0, 0.62]) {
            const p = screen(new V3(x, rtop + 0.1, G + 0.3));
            arrow(X, p.x, p.y - 150, Math.PI / 2, 130, aw, "#ff4a1a", 26);
          }
        });
      ui.label("dip", "குழி!", new V3(0.3, f(0.3) + rtop, -G), win(t, at(c, 2, 0.55), c.e(2) + 0.5, 0.25, 0.2), "hot");
      ui.draw.push((X) => cross(X, 540, 420, 150, win(t, at(c, 2, 0.6), c.e(2) + 0.5, 0.15, 0.2)));
    },
  };
}

// ───────────── 7-8. Rain: water pools under the sleepers, the soil turns to mud, the track tilts ─────────────
function rain(c) {
  const M = mats();
  const scene = new THREE.Scene();
  const soilM = M.soil.clone();
  world(scene, { skyTop: "#7c9cc0", skyBot: "#dbe6f0", fog: 0xdbe6f0, soilMat: soilM, target: [0, 0.2, 0], box: 5 });
  const tr = track(scene, { L: 14, top: SOIL_TOP });
  const waterM = new THREE.MeshStandardMaterial({ color: 0x3f9be8, roughness: 0.06, metalness: 0.1, transparent: true, opacity: 0, depthWrite: false });
  const sheet = new THREE.Mesh(new THREE.PlaneGeometry(14, 1), waterM);
  sheet.rotation.x = -Math.PI / 2;
  sheet.position.y = 0.012;
  scene.add(sheet);
  // Ripple rings on the water.
  const ringM = new THREE.MeshBasicMaterial({ color: 0xe8f6ff, transparent: true, opacity: 0, depthWrite: false });
  const ringG = new THREE.RingGeometry(0.8, 1, 32);
  const ripples = [];
  for (let i = 0; i < 14; i++) {
    const m = new THREE.Mesh(ringG, ringM.clone());
    m.rotation.x = -Math.PI / 2;
    scene.add(m);
    ripples.push(m);
  }
  const drops = dots(scene, 320, M.drop, 0.016, 6);
  drops.castShadow = false;
  const white = new THREE.Color(0xffffff), mud = new THREE.Color(0x6e5644);
  const keys = [{ t: c.s(0) - 0.4, p: [4.2, 2.9, 6.2], l: [0, 0.1, 0] }, { t: c.e(0), p: [3.4, 2.3, 5.2], l: [0, 0.1, 0] }, { t: c.e(1) + 0.5, p: [2.6, 1.6, 4.4], l: [-0.2, 0.1, 0] }];
  return {
    scene,
    update(t) {
      glide(keys, t, 38);
      // Rain everywhere near the track.
      for (let i = 0; i < 320; i++) {
        const u = fract(t * 1.25 + hash(i, 51));
        const x = -4 + hash(i, 52) * 7, z = -3 + hash(i, 53) * 7;
        const y = 4.2 - u * 4.3;
        if (y < 0.02) setDot(drops, i, 0, -99, 0, 0.0001);
        else setDot(drops, i, x, y, z, 1, 5, 1);
      }
      drops.instanceMatrix.needsUpdate = true;
      // Line 7: water spreads out under and round the sleepers.
      const w = k(t, at(c, 0, 0.25), c.e(0));
      waterM.opacity = 0.78 * w;
      sheet.visible = w > 0.01;
      sheet.scale.y = 0.6 + 3.2 * w;
      ripples.forEach((m, i) => {
        const u = fract(t * 0.9 + hash(i, 61));
        m.position.set(-2.5 + hash(i, 62) * 5, 0.016, (hash(i, 63) - 0.5) * (0.6 + 3 * w));
        m.scale.setScalar(0.05 + u * 0.22);
        m.material.opacity = 0.7 * w * (1 - u);
      });
      // Line 8: the soil goes dark and wet, washes out; the track sinks unevenly and tilts.
      const m8 = k(t, c.s(1), at(c, 1, 0.6));
      soilM.color.copy(white).lerp(mud, m8);
      soilM.roughness = lerp(0.95, 0.35, m8);
      const tl8 = k(t, at(c, 1, 0.45), c.e(1));
      tr.group.rotation.x = 0.075 * tl8;
      tr.group.position.y = -0.03 * tl8;
      tr.bend((x) => -0.07 * tl8 * (0.6 + 0.4 * Math.sin(x * 1.4 + 0.5)));
      ui.label("water", "தண்ணி தேங்குது", new V3(0.95, 0.02, 1.4), win(t, at(c, 0, 0.55), c.e(0) + 0.3, 0.3, 0.2), "cool");
      ui.label("mud", "சேறு", new V3(-0.9, 0.0, 1.6), win(t, at(c, 1, 0.3), c.e(1) + 0.4, 0.3, 0.2), "hot");
      ui.draw.push((X) => cross(X, 540, 420, 150, win(t, at(c, 1, 0.75), c.e(1) + 0.4, 0.15, 0.2)));
    },
  };
}

// ───────────── 9-10. Pebbles: round pebbles poured in; a train passes, they roll, the track slides ─────────────
function pebbles(c) {
  const scene = new THREE.Scene();
  world(scene, { target: [0, 0.4, 0], box: 5.5 });
  const tr = track(scene, { L: 12, top: ST });
  const bed = ballast(scene, { L: 12, kind: "pebble", xs: tr.xs, seed: 7 });
  bed.core.visible = true;
  const train = makeTrain(scene, { cars: 2 });
  // Ghost rails where the track was (seen once it has slid).
  const ghostM = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, depthWrite: false });
  const ghosts = [-G, G].map((z) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(12, 0.03, 0.09), ghostM);
    m.position.set(0, RT + 0.01, z);
    scene.add(m);
    return m;
  });
  const tP0 = c.s(0) + 0.1, tP1 = at(c, 0, 0.6), tT0 = at(c, 0, 0.6), tT1 = at(c, 0, 0.85);
  const tTr0 = c.s(1) - 0.2, tTr1 = at(c, 1, 0.55);
  const tRoll0 = at(c, 1, 0.12), tRoll1 = at(c, 1, 0.7);
  const axis = new V3(1, 0, 0), rq = new THREE.Quaternion();
  const keys = [{ t: c.s(0) - 0.4, p: [5.4, 4.0, 7.6], l: [0, 0.3, 0] }, { t: c.e(0), p: [4.6, 3.3, 6.6], l: [0, 0.4, 0] }, { t: c.e(1) + 0.5, p: [3.8, 3.0, 6.2], l: [0, 0.5, 0.2] }];
  return {
    scene,
    update(t) {
      glide(keys, t, 38);
      const roll = (i, b) => {
        // Outer and shoulder pebbles get shoved outwards by the passing train.
        const az = Math.abs(b.p.z);
        if (az < SL / 2 - 0.3) return 0;
        const d = hash(b.id, 33);
        return k(t, tRoll0 + d * 0.5, tRoll1 + d * 0.4) * (0.12 + 0.55 * hash(b.id, 34)) * (az > BT - 0.2 ? 1 : 0.5);
      };
      bed.place((i, b, p, s, q) => {
        const u = k(t, tP0 + hash(b.id, 31) * (tP1 - tP0 - 0.4), tP0 + hash(b.id, 31) * (tP1 - tP0 - 0.4) + 0.4);
        if (u <= 0) {
          s.setScalar(0.0001);
          return;
        }
        p.y += (1 - u) * 2.6;
        const m = roll(i, b);
        if (m > 0) {
          const sg = Math.sign(b.p.z);
          p.z += sg * m;
          p.y = Math.min(p.y, Math.max(0.04, bedY(p.z) - b.r * 0.3));
          q.premultiply(rq.setFromAxisAngle(axis, sg * m / b.r));
        }
      });
      const drop = k(t, tT0, tT1);
      const slide = k(t, at(c, 1, 0.2), at(c, 1, 0.75));
      tr.group.position.set(0, (1 - drop) * 2.2, 0.34 * slide + (slide > 0 && slide < 1 ? Math.sin(t * 40) * 0.015 : 0));
      tr.group.visible = drop > 0.001;
      const tf = k(t, tTr0, tTr1);
      train.group.visible = tf > 0 && tf < 1;
      train.group.position.set(lerp(-7, 7 + train.length, tf), RT, tr.group.position.z);
      ghostM.opacity = 0.55 * k(t, at(c, 1, 0.6), at(c, 1, 0.8));
      ghosts.forEach((g) => (g.visible = ghostM.opacity > 0.01));
      ui.label("peb", "உருண்டை கூழாங்கல்", new V3(0.5, HB, 1.9), win(t, at(c, 0, 0.5), c.e(0) + 0.3, 0.3, 0.2), "cool");
      ui.label("roll", "உருண்டு ஓடுது", new V3(1.2, 0.2, BB + 0.25), win(t, at(c, 1, 0.55), c.e(1) + 0.4, 0.3, 0.2), "hot");
      const sa = win(t, at(c, 1, 0.6), c.e(1) + 0.4, 0.2, 0.2);
      if (sa > 0.003)
        ui.draw.push((X) => {
          const a0 = screen(new V3(-1.2, RT + 0.15, 0)), a1 = screen(new V3(-1.2, RT + 0.15, 1));
          arrow(X, a0.x, a0.y - 60, Math.atan2(a1.y - a0.y, a1.x - a0.x), 180, sa, "#ff4a1a", 28);
          cross(X, 540, 420, 150, sa);
        });
    },
  };
}

// ───────────── 11-12. Lock: a round pebble rolls off, a sharp stone drops in, stones lock; the track holds ─────────────
function lock(c) {
  const M = mats();
  const scene = new THREE.Scene();
  const wd = world(scene, { target: [0, 0.4, 0], box: 5.5 });
  const tr = track(scene, { L: 12, top: ST });
  ballast(scene, { L: 12, xs: tr.xs, seed: 5 });
  const train = makeTrain(scene, { cars: 2 });
  train.group.position.y = RT;
  // Studio turntable at x = 40 for the close-ups.
  const SX = 40;
  const disc = new THREE.Mesh(new THREE.CylinderGeometry(2.4, 2.4, 0.12, 64), M.studio);
  disc.position.set(SX, 0.06, 0);
  disc.receiveShadow = true;
  scene.add(disc);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(2.4, 0.04, 10, 96), M.rim);
  rim.rotation.x = Math.PI / 2;
  rim.position.set(SX, 0.12, 0);
  scene.add(rim);
  const pebble = new THREE.Mesh(new THREE.SphereGeometry(1, 40, 28), std(0xead9bd, { roughness: 0.22, map: M.pebble.map }));
  pebble.scale.set(0.34, 0.22, 0.29);
  pebble.castShadow = true;
  scene.add(pebble);
  const stoneM = std(0xa9adb2, { roughness: 0.92, map: M.stone.map });
  const hero = new THREE.Mesh(rock(new THREE.IcosahedronGeometry(1, 1), 0.5, 21, 0.28), stoneM);
  hero.scale.set(0.34, 0.27, 0.31);
  hero.castShadow = true;
  scene.add(hero);
  // Neighbours that slide in and pack round it.
  const ring6 = [];
  for (let i = 0; i < 7; i++) {
    const m = new THREE.Mesh(rock(new THREE.DodecahedronGeometry(1, 0), 0.5, 30 + i, 0.3), std([0x9ea2a7, 0xb8b9ba, 0xaaa094, 0x8c9096][i % 4], { roughness: 0.92, map: M.stone.map }));
    const r = 0.22 + hash(i, 81) * 0.06;
    m.scale.set(r, r * 0.8, r * 0.9);
    m.castShadow = true;
    const a = (i / 7) * Math.PI * 2 + 0.3;
    m.userData = { a, r, rot: new THREE.Euler(hash(i, 82) * 6, hash(i, 83) * 6, hash(i, 84) * 6) };
    scene.add(m);
    ring6.push(m);
  }
  const tCut = at(c, 1, 0.5);
  const tPeb0 = at(c, 0, 0.08), tPeb1 = at(c, 0, 0.42), tSt0 = at(c, 0, 0.38), tSt1 = at(c, 0, 0.6);
  const tLk0 = c.s(1) - 0.1, tLk1 = at(c, 1, 0.38);
  const studioKeys = [{ t: c.s(0) - 0.4, p: [SX + 0.6, 2.0, 5.4], l: [SX - 0.4, 0.45, 0] }, { t: c.e(0), p: [SX - 0.2, 2.0, 5.2], l: [SX, 0.4, 0] }, { t: tCut, p: [SX - 0.5, 2.9, 5.9], l: [SX, 0.35, 0] }];
  const wideKeys = [{ t: tCut, p: [4.6, 2.6, 6.4], l: [0, 0.6, 0.3] }, { t: c.e(1) + 0.5, p: [3.9, 2.2, 5.6], l: [0, 0.6, 0.3] }];
  const v = new V3();
  return {
    scene,
    update(t) {
      if (t < tCut) {
        wd.sun.position.set(SX + 3, 7, 5);
        wd.sun.target.position.set(SX, 0.2, 0);
        wd.sun.target.updateMatrixWorld();
        glide(studioKeys, t, 36);
        // The round pebble: in the middle, then it rolls away to the left.
        const pr = k(t, tPeb0, tPeb1);
        pebble.visible = pr < 0.999;
        pebble.position.set(SX - pr * 2.6, 0.12 + 0.21, 0);
        pebble.rotation.set(0, 0, pr * 9);
        // The sharp crushed stone drops in.
        const sd = k(t, tSt0, tSt1);
        hero.visible = sd > 0.001;
        hero.position.set(SX, 0.12 + 0.23 + (1 - sd) * 1.8, 0);
        hero.rotation.set(0.3, t * 0.25, 0.1);
        // Neighbours pack in round it.
        ring6.forEach((m, i) => {
          const u = k(t, tLk0 + i * 0.08, tLk1 + i * 0.08);
          m.visible = u > 0.001;
          const R = lerp(1.9, 0.5, u);
          m.position.set(SX + Math.cos(m.userData.a) * R, 0.12 + m.userData.r * 0.75, Math.sin(m.userData.a) * R * 0.85);
          m.rotation.set(m.userData.rot.x + (1 - u) * 3, m.userData.rot.y, m.userData.rot.z);
        });
        train.group.visible = false;
        ui.draw.push((X) => {
          const pp = screen(v.set(SX - pr * 2.6, 0.35, 0));
          cross(X, pp.x, pp.y - 160, 110, win(t, tPeb0, tPeb1 + 0.1, 0.15, 0.2));
        });
        ui.label("sharp", "கூர்மையான மூலை", new V3(SX + 0.1, 0.62, 0), win(t, tSt1, tLk0 + 0.2, 0.25, 0.2), "good");
        ui.label("lk", "பூட்டிக்கும்", new V3(SX + 0.2, 0.62, 0), win(t, tLk1 - 0.2, tCut, 0.25, 0.15), "good");
        const hs = screen(v.set(SX, 0.4, 0));
        ui.draw.push((X, tt) => {
          sparkles(X, hs.x, hs.y, 150, win(t, tSt1 - 0.05, tSt1 + 1.0, 0.1, 0.4), tt, 7, 5);
          sparkles(X, hs.x, hs.y, 260, win(t, tLk1 - 0.1, tCut, 0.1, 0.2), tt, 9, 8);
        });
      } else {
        wd.sun.position.set(5, 9, 6);
        wd.sun.target.position.set(0, 0.4, 0);
        wd.sun.target.updateMatrixWorld();
        glide(wideKeys, t, 38);
        // A train speeds past; the track does not move.
        const tf = k(t, tCut - 0.1, c.e(1) - 0.2);
        train.group.visible = tf > 0 && tf < 1;
        train.group.position.x = lerp(-6.5, 6 + train.length, tf);
        ui.label("hold", "நகராது", new V3(-0.4, RT, G), win(t, at(c, 1, 0.82), c.e(1) + 0.4, 0.25, 0.2), "good");
        ui.draw.push((X) => tick(X, 540, 420, 130, win(t, at(c, 1, 0.85), c.e(1) + 0.4, 0.15, 0.2)));
      }
    },
  };
}

// ───────────── 13-14. Section: the bed cut open; the load spreads wide; rain drains through ─────────────
function section(c) {
  const M = mats();
  const scene = new THREE.Scene();
  scene.background = sky("#3f8fe8", "#d9edff");
  lights(scene, { sun: [6, 8, 7], target: [-1, 0.4, 0], color: 0xfff3dd, power: 2.6, hemi: [0xffffff, 0x8a8070, 0.95], box: 5, env: 0.7 });
  // The diorama block: earth cut at x = 0 (cut face +x), grass on top, a soil strip under the bed.
  const LB = 9, ZB = 4.2, DB = 1.5;
  const earth = new THREE.Mesh(new THREE.BoxGeometry(LB, DB, ZB * 2), [M.cut, M.soil, M.grass, M.soil, M.cut, M.soil]);
  earth.position.set(-LB / 2, -0.03 - DB / 2, 0);
  earth.receiveShadow = true;
  scene.add(earth);
  const strip = box(LB, 0.03, 6.0, M.soil, -LB / 2, -0.015, 0, scene);
  strip.castShadow = false;
  const tr = track(scene, { L: LB, x0: -LB / 2, top: ST });
  ballast(scene, { L: LB, x0: -LB / 2, xs: tr.xs, seed: 9, face: true });
  // The loco standing on the rails just behind the cut.
  const loco = makeTrain(scene, { cars: 1 });
  loco.group.position.set(-0.55, RT, 0);
  // Load: two big arrows onto the rails, a fan of arrows through the stones, an orange spreading wedge.
  const XA = 0.16;
  const big = [-G, G].map((z) => {
    const a = arrowDown(0.75, 0.05, M.arrow);
    a.position.set(XA, RT + 0.85, z);
    scene.add(a);
    return a;
  });
  const yb = ST - SH; // sleeper bottom
  const fan = [];
  for (const z of [-G, G])
    for (const ang of [-0.75, -0.38, 0, 0.38, 0.75]) {
      const a = arrowDown(0.42, 0.022, M.arrow);
      a.position.set(XA, yb - 0.02, z);
      a.rotation.x = ang;
      a.userData.ang = ang;
      scene.add(a);
      fan.push(a);
    }
  const wedge = new THREE.Shape();
  wedge.moveTo(-G - 0.25, 0);
  wedge.lineTo(G + 0.25, 0);
  wedge.lineTo(G + 0.25 + 0.75, -yb);
  wedge.lineTo(-G - 0.25 - 0.75, -yb);
  wedge.closePath();
  const wedgeM = new THREE.MeshBasicMaterial({ color: 0xff8a1f, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide });
  const wedgeMesh = new THREE.Mesh(new THREE.ShapeGeometry(wedge), wedgeM);
  wedgeMesh.rotation.y = Math.PI / 2;
  wedgeMesh.position.set(XA - 0.04, yb, 0);
  scene.add(wedgeMesh);
  // A wide, shallow pressure bulb in the soil: wide = gentle.
  const bulb = new THREE.Shape();
  bulb.absellipse(0, 0, BB + 0.2, 0.45, Math.PI, Math.PI * 2, false);
  const bulbM = new THREE.MeshBasicMaterial({ color: 0xffb347, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide });
  const bulbMesh = new THREE.Mesh(new THREE.ShapeGeometry(bulb, 48), bulbM);
  bulbMesh.rotation.y = Math.PI / 2;
  bulbMesh.position.set(0.02, -0.035, 0);
  scene.add(bulbMesh);
  // Rain drops in front of the cut face: fall, pass down through the stones, run out at the bottom.
  const ND = 70;
  const drops = dots(scene, ND, M.drop, 0.028, 8);
  drops.castShadow = false;
  const keys = [
    { t: c.s(0) - 0.4, p: [9.2, 3.6, 6.4], l: [-0.6, 0.85, 0] },
    { t: c.e(0), p: [9.6, 3.0, 5.4], l: [-0.6, 0.6, 0] },
    { t: c.e(1) + 0.5, p: [9.8, 2.4, 4.6], l: [-0.6, 0.35, 0] },
  ];
  const tB = c.s(0) + 0.2, tF0 = at(c, 0, 0.3), tF1 = at(c, 0, 0.6), tS = at(c, 0, 0.65);
  return {
    scene,
    update(t) {
      glide(keys, t, 38);
      const la = win(t, tB, c.e(0) + 0.6, 0.3, 0.4);
      big.forEach((a, i) => {
        a.visible = la > 0.01;
        a.position.y = RT + 0.85 + Math.sin(t * 6 + i) * 0.03;
        a.scale.setScalar(Math.max(0.001, la));
      });
      const fa = Math.min(la, k(t, tF0, tF1));
      fan.forEach((a) => {
        a.visible = fa > 0.01;
        a.scale.set(1, Math.max(0.001, fa), 1);
      });
      wedgeM.opacity = 0.42 * Math.min(la, k(t, tF0, tF1));
      wedgeMesh.visible = wedgeM.opacity > 0.005;
      bulbM.opacity = 0.5 * Math.min(la, k(t, tS, tS + 0.6));
      bulbMesh.visible = bulbM.opacity > 0.005;
      ui.label("spread", "அகலமா பரவுது", new V3(XA, 0.25, BB - 0.35), win(t, tF1, c.e(0) + 0.3, 0.3, 0.2), "good");
      ui.label("less", "அழுத்தம் குறைவு", new V3(XA, -0.3, -1.4), win(t, tS + 0.4, c.e(0) + 0.3, 0.3, 0.2), "cool");
      // Line 14: rain through the gaps.
      const ra = k(t, c.s(1) - 0.2, c.s(1) + 0.4);
      for (let i = 0; i < ND; i++) {
        if (ra < 0.01) {
          setDot(drops, i, 0, -99, 0, 0.0001);
          continue;
        }
        const u = fract((t - c.s(1)) * 0.42 + hash(i, 41));
        const z0 = (hash(i, 42) - 0.5) * 2 * (BB - 0.2);
        if (u < 0.62) {
          const y = lerp(3.6, 0.03, u / 0.62);
          setDot(drops, i, 0.1, y, z0 + Math.sin(u * 40 + i) * (y < HB ? 0.03 : 0), 1, y > HB ? 2.4 : 1.3, 1);
        } else {
          const w = (u - 0.62) / 0.38;
          const sg = z0 < 0 ? -1 : 1;
          const z = z0 + sg * (BB + 0.6 - Math.abs(z0)) * w;
          const y = Math.abs(z) > BB ? 0.03 - (Math.abs(z) - BB) * 0.5 : 0.03;
          setDot(drops, i, 0.1, y, z, 1.1, 0.7, 1.3);
        }
      }
      drops.instanceMatrix.needsUpdate = true;
      ui.label("drain", "தண்ணி வடியுது", new V3(XA, 0.05, -(BB - 0.4)), win(t, at(c, 1, 0.35), c.e(1) + 0.4, 0.3, 0.2), "cool");
      ui.draw.push((X) => tick(X, 540, 420, 130, win(t, at(c, 1, 0.7), c.e(1) + 0.4, 0.15, 0.2)));
    },
  };
}

// ───────────── 15. Weeds: grass all round, but sprouts on the stones wilt ─────────────
function weeds(c) {
  const M = mats();
  const scene = new THREE.Scene();
  world(scene, { target: [0, 0.4, 0.6], box: 5 });
  const tr = track(scene, { L: 12, top: ST });
  ballast(scene, { L: 12, xs: tr.xs, seed: 13 });
  // Grass tufts on the soil and the field beside the bed.
  const NT = 900;
  const tufts = new THREE.InstancedMesh(new THREE.ConeGeometry(0.03, 0.26, 4), M.tuft, NT);
  tufts.castShadow = false;
  tufts.frustumCulled = false;
  const e = new THREE.Euler(), q = new THREE.Quaternion(), m4 = new THREE.Matrix4(), p = new V3(), s = new V3();
  for (let i = 0; i < NT; i++) {
    const side = i % 2 ? 1 : -1;
    const z = side * (BB + 0.12 + hash(i, 91) * 3.2);
    const x = -6 + hash(i, 92) * 12;
    const h = 0.6 + hash(i, 93) * 0.9;
    e.set((hash(i, 94) - 0.5) * 0.5, hash(i, 95) * 6, (hash(i, 96) - 0.5) * 0.5);
    tufts.setMatrixAt(i, m4.compose(p.set(x, 0.12 * h, z), q.setFromEuler(e), s.set(1, h, 1)));
  }
  scene.add(tufts);
  // Three sprouts on the ballast shoulder: they try, then droop and brown.
  const sproutM = std(0x55c040, { roughness: 0.7 });
  const green = new THREE.Color(0x55c040), brown = new THREE.Color(0x9a7a3a);
  const sprouts = [[-0.3, 1.55], [0.95, 1.6], [0.35, -1.55]].map(([x, z]) => {
    const g = new THREE.Group();
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.016, 0.22, 8), sproutM);
    stem.position.y = 0.11;
    g.add(stem);
    for (const sgn of [-1, 1]) {
      const lf = new THREE.Mesh(new THREE.SphereGeometry(0.07, 12, 8), sproutM);
      lf.scale.set(1, 0.25, 0.5);
      lf.position.set(sgn * 0.06, 0.2, 0);
      lf.rotation.z = sgn * 0.5;
      g.add(lf);
    }
    g.position.set(x, HB - 0.02, z);
    scene.add(g);
    return g;
  });
  const tG0 = at(c, 0, 0.15), tG1 = at(c, 0, 0.45), tW = at(c, 0, 0.55), tW1 = at(c, 0, 0.9);
  const keys = [{ t: c.s(0) - 0.4, p: [4.0, 2.6, 6.2], l: [0, 0.4, 0.8] }, { t: c.e(0) + 0.5, p: [3.2, 2.1, 5.1], l: [0.2, 0.4, 1.0] }];
  return {
    scene,
    update(t) {
      glide(keys, t, 38);
      const grow = k(t, tG0, tG1), wilt = k(t, tW, tW1);
      sproutM.color.copy(green).lerp(brown, wilt);
      sprouts.forEach((g, i) => {
        g.visible = grow > 0.01 && wilt < 0.99;
        g.scale.setScalar(Math.max(0.001, grow * (1 - 0.85 * wilt)));
        g.rotation.z = wilt * (i % 2 ? 1.1 : -1.1);
      });
      ui.label("weed", "செடி வளர்றது கஷ்டம்", new V3(0.3, HB, 1.6), win(t, at(c, 0, 0.5), c.e(0) + 0.4, 0.3, 0.2), "good");
      ui.label("grass", "மண்ணுல புல்லு", new V3(-1.2, 0.2, BB + 1.4), win(t, c.s(0) + 0.1, c.e(0) + 0.4, 0.3, 0.2));
    },
  };
}

// ───────────── 16. Names: the whole track, "Track Ballast" ─────────────
function names(c) {
  const scene = new THREE.Scene();
  world(scene, { target: [0, 0.4, 0], box: 7 });
  const tr = track(scene, { L: 22, top: ST });
  ballast(scene, { L: 22, xs: tr.xs, seed: 17, d: 0.125 });
  const keys = [{ t: c.s(0) - 0.4, p: [7.5, 5.0, 9.5], l: [0, 0.3, 0] }, { t: at(c, 0, 0.55), p: [5.2, 3.0, 7.6], l: [0, 0.4, 0.4] }, { t: c.e(0) + 0.6, p: [2.8, 1.6, 5.4], l: [-0.2, 0.7, 1.0] }];
  const tName = at(c, 0, 0.2);
  return {
    scene,
    update(t) {
      glide(keys, t, 36);
      const a = win(t, tName, c.e(0) + 0.5, 0.25, 0.2);
      const p = screen(new V3(0.4, HB, 1.9));
      ui.draw.push((X, tt) => {
        sparkles(X, p.x, p.y, 200, win(t, tName - 0.1, tName + 1.3, 0.1, 0.4), tt, 9, 3);
        nameTag(X, "ட்ராக் பேலஸ்ட்", 540, 520, a);
      });
    },
  };
}

/** Thumbnail frame (last 0.1 s; a thumbnail.png in the video folder replaces the 3D): the cutaway with the load spreading. */
export const THUMB = {
  at: 54.4,
  y: 130,
  lines: [
    { text: "Railway Track-ல", kind: "ink", size: 92 },
    { text: "ஏன் இவ்வளவு <em>கல்லு?</em>", kind: "banner", size: 88 },
    { text: "வாங்க <em>தெரிஞ்சுக்கலாம்</em>", kind: "banner", size: 72, y: 1650, color: "#0b1d4a", stroke: "#030a1f", tilt: 0.025 },
  ],
};

export const SCENES = {
  hook: (c, tl) => hero(c, tl, "start"),
  build,
  sink,
  rain,
  pebbles,
  lock,
  section,
  weeds,
  names,
  outro: (c, tl) => hero(c, tl, "end"),
};
