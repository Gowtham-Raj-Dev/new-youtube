/**
 * Ulagam Ippo 38 "Kattumaram Tied Logs", REAL look (kit/real.js; remade 2026-12-22 from the toy version,
 * same script, voice and timeline): why Tamil fishermen tied logs together instead of building a hollow boat.
 * Story: hook (a kattumaram with a sail riding a breaking wave, the white water runs off it) → a hollow
 * boat and a few tied logs on the sand: why just logs? → a hollow plank boat is planked up on the beach →
 * our coast's big breaking surf → a breaking wave pours in, the boat fills and sinks → light logs rolled
 * in one by one, 3–7 of them, lashed tight with rope → side by side under falling water: the hollow boat
 * holds it, the logs have nowhere to hold it → a wave washes over the kattumaram and drains out through
 * the gaps, it rides on → கட்டு + மரம் = கட்டுமரம் → the English "Catamaran" → loop.
 * (Lines 3, 12–14 are skipped in the script: no dry / map scenes.)
 *
 * World: 1 unit = 1 m, sea level y = 0. The shore runs along x; open sea is -z, swells roll toward +z
 * and break near the craft (z ≈ 0) in the surf shots. Craft are built along their local +x (bow).
 * The sea near the action is a displaced mesh (makeSea: swells that shoal, steepen and break into white
 * water + spray), with the reflective material of kit/real.js water(); a foam layer shares its vertices.
 * The hollow boat writes an invisible "mask" over its opening so the sea never shows inside it.
 */
import { THREE, V3, ui, camera, W, H, clamp01, ease, lerp, k, win, fract, hash, sprites, setSprite, dots, setDot, glide } from "/core.js";
import { loadReal, realSky, pbr, rbox, worldUV, ground, water, blob, rope } from "/kit/real.js";
import { cross, tick, arrow, sparkles, nameTag } from "/kit/icons.js";

const SUNNY = "kloofendal_48d_partly_cloudy_puresky", GOLD = "qwantani_late_afternoon_puresky";

export async function preload() {
  await loadReal({ hdri: [SUNNY, GOLD], tex: ["raw_wooden_floor_01", "coast_sand_01", "hessian_230", "bamboo_wall", "bark_brown_02"] });
}

// ───────────── helpers ─────────────
const at = (c, i, f) => c.s(i) + (c.e(i) - c.s(i)) * f;
const screen = (v) => {
  const p = v.clone().project(camera);
  return { x: ((p.x + 1) / 2) * W, y: ((1 - p.y) / 2) * H };
};
const sm = (a, b, x) => {
  const u = clamp01((x - a) / (b - a));
  return u * u * (3 - 2 * u);
};
function cam(keys, t, fov) {
  camera.near = 0.05;
  camera.far = 400;
  glide(keys, t, fov);
}
function mesh(g, m, cast = true) {
  const o = new THREE.Mesh(g, m);
  o.castShadow = cast;
  o.receiveShadow = true;
  return o;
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

let MAT = null;
function mats() {
  if (MAT) return MAT;
  MAT = {
    log: pbr("raw_wooden_floor_01", { repeat: [1 / 3.4, 1], color: 0x9a8270 }),
    logEnd: pbr("raw_wooden_floor_01", { repeat: [0.3, 0.3], color: 0xd2b088 }),
    hull: pbr("raw_wooden_floor_01", { tile: 1.5, color: 0x93694a, side: THREE.DoubleSide }),
    plank: pbr("raw_wooden_floor_01", { tile: 0.9, color: 0xc29a72 }),
    rail: pbr("bark_brown_02", { repeat: [12, 1], color: 0x8a6a50 }),
    bamboo: pbr("bamboo_wall", { repeat: [0.25, 3], color: 0xd9c391 }),
    sail: new THREE.MeshStandardMaterial({ color: 0xe6dcc4, roughness: 0.95, side: THREE.DoubleSide }),
    inWater: new THREE.MeshPhysicalMaterial({ color: 0x1d6a72, roughness: 0.06, clearcoat: 1, clearcoatRoughness: 0.04 }),
    drop: new THREE.MeshPhysicalMaterial({ color: 0xcfe8ec, roughness: 0.05, clearcoat: 1, transparent: true, opacity: 0.55, depthWrite: false }),
    white: new THREE.MeshPhysicalMaterial({ color: 0xf0f1ee, roughness: 0.3, clearcoat: 0.8, clearcoatRoughness: 0.1 }),
    cloth: new THREE.MeshStandardMaterial({ color: 0xf6f6f2, roughness: 0.8, side: THREE.DoubleSide }),
    mask: new THREE.MeshBasicMaterial({ colorWrite: false, side: THREE.DoubleSide }),
  };
  return MAT;
}
const GEO = new Map();
const cached = (key, make) => {
  if (!GEO.has(key)) GEO.set(key, make());
  return GEO.get(key);
};

// ───────────── the beach ─────────────
/** Sand sloping up out of the sea from z = shoreZ; returns the sand height at z. */
function beach(scene, shoreZ, slope = 0.04) {
  const g = ground(scene, "coast_sand_01", { tile: 2.2, fade: [30, 85] });
  g.position.set(0, 0, shoreZ);
  g.rotation.x = -Math.atan(slope);
  return (z) => Math.max(0, (z - shoreZ) * slope);
}

// ───────────── the sea: swells that shoal, steepen and break ─────────────
let FOAM = null;
/** Seamless foam lace (cell edges + soft blotches), green channel, made once. */
function foamTex() {
  if (FOAM) return FOAM;
  const S = 256;
  // Two scales of bubble-cell edges (big lace + small froth), broken up by value noise.
  const sets = [[30, 51, 4.5], [110, 55, 2.2]].map(([N, sd, sig]) => ({ sig, pts: Array.from({ length: N }, (_, i) => [hash(i, sd) * S, hash(i, sd + 1) * S]) }));
  const grids = [6, 16, 40].map((G, gi) => ({ G, v: Array.from({ length: G * G }, (_, i) => hash(i, 57 + gi)) }));
  const noise = (x, y, { G, v }) => {
    const gx = (x / S) * G, gy = (y / S) * G, x0 = Math.floor(gx), y0 = Math.floor(gy), fx = gx - x0, fy = gy - y0;
    const at2 = (a, b) => v[((b + G) % G) * G + ((a + G) % G)];
    const sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
    return lerp(lerp(at2(x0, y0), at2(x0 + 1, y0), sx), lerp(at2(x0, y0 + 1), at2(x0 + 1, y0 + 1), sx), sy);
  };
  const c = document.createElement("canvas");
  c.width = c.height = S;
  const g = c.getContext("2d");
  const img = g.createImageData(S, S);
  for (let y = 0; y < S; y++)
    for (let x = 0; x < S; x++) {
      const lace = sets.map(({ sig, pts }) => {
        let d1 = 1e9, d2 = 1e9;
        for (const [px, py] of pts) {
          const dx = Math.abs(x - px), dy = Math.abs(y - py);
          const d = Math.hypot(Math.min(dx, S - dx), Math.min(dy, S - dy));
          if (d < d1) { d2 = d1; d1 = d; } else if (d < d2) d2 = d;
        }
        const e = d2 - d1;
        return Math.exp(-(e * e) / (2 * sig * sig));
      });
      const n0 = noise(x, y, grids[0]), n1 = noise(x, y, grids[1]), n2 = noise(x, y, grids[2]);
      const v = clamp01((0.45 * lace[0] + 0.4 * lace[1]) * (0.4 + 0.9 * n1) + 0.5 * n0 + 0.22 * n2 - 0.2);
      const i = (y * S + x) * 4;
      img.data[i] = img.data[i + 1] = img.data[i + 2] = Math.round(255 * v);
      img.data[i + 3] = 255;
    }
  g.putImageData(img, 0, 0);
  FOAM = new THREE.CanvasTexture(c);
  FOAM.wrapS = FOAM.wrapT = THREE.RepeatWrapping;
  FOAM.repeat.set(1 / 2.4, 1 / 2.4);
  return FOAM;
}
function foamMaterial() {
  const m = new THREE.MeshStandardMaterial({ color: 0xf4f7f6, roughness: 0.85, transparent: true, depthWrite: false, vertexColors: true, alphaMap: foamTex(), polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 });
  // Foam amount (vertex alpha) thresholds the lace: a little foam = only the bright streaks, a lot = solid white.
  m.onBeforeCompile = (sh) => {
    sh.fragmentShader = sh.fragmentShader.replace(
      "#include <alphamap_fragment>",
      "float fn = texture2D( alphaMap, vAlphaMapUv ).g;\n float fa = diffuseColor.a;\n diffuseColor.a = smoothstep( 1.0 - fa, 1.0 - fa + 0.32, fn ) * clamp( fa * 2.5, 0.0, 1.0 );",
    );
  };
  m.customProgramCacheKey = () => "foam38";
  return m;
}
/** Grid lines: fine (step) over [a, b], then growing steps out to `far`. */
function gridLine(a, b, step, farLo, farHi) {
  const out = [];
  for (let v = a; v <= b + 1e-6; v += step) out.push(v);
  let s = step, v = a;
  while (v > farLo) {
    s *= 1.16;
    v -= s;
    out.unshift(v);
  }
  s = step;
  v = out[out.length - 1];
  while (v < farHi) {
    s *= 1.16;
    v += s;
    out.push(v);
  }
  return out;
}
/** Swell list: crests reach z = 0 at tz0 + i·P; `big` = { tz, a, zb } override one of them (by nearest time). */
function swells({ tz0, P = 4.2, n0 = -2, n1 = 11, a = 0.5, zb = -0.8, spread = 0.2, big = [] }) {
  const out = [];
  for (let i = n0; i <= n1; i++) {
    const tz = tz0 + i * P;
    const w = { tz, a: a * (1 - spread / 2 + spread * hash(i + 40, 61)), zb, ph: hash(i + 40, 62) * 6.28, ph2: hash(i + 40, 63) * 6.28, bend: 0.4 + 0.5 * hash(i + 40, 64), zc0: 0 };
    for (const b of big) if (Math.abs(b.tz - tz) < P / 2) Object.assign(w, b);
    out.push(w);
  }
  return out;
}
/**
 * The sea: a displaced, reflective sheet (kit/real.js water material) + a foam layer on the same vertices.
 * waves: from swells(); shoreZ: where the sand comes out of the water; res "hi" (surf shots) | "lo".
 * Returns { h(x, z), foam(x, z), update(t) } (h/foam sample the last update's time).
 */
function makeSea(scene, { waves = [], shoreZ = 8, res = "hi", color = 0x125d66, v = 4.6, chop = 1, spray = 28 } = {}) {
  const wtr = water(scene, { y: 0, color, tile: 1.8, wave: 0.14, rough: 0.08, fade: [70, 175] });
  const fine = res === "hi" ? 0.2 : 0.45;
  const xs = gridLine(res === "hi" ? -12 : -8, res === "hi" ? 12 : 8, fine, -110, 110);
  const zs = gridLine(shoreZ - (res === "hi" ? 26 : 14), shoreZ + 2.5, fine * 0.8, -180, shoreZ + 2.5).filter((z) => z <= shoreZ + 2.6).reverse();
  const nx = xs.length, nz = zs.length, n = nx * nz;
  const pos = new Float32Array(n * 3), uv = new Float32Array(n * 2), col = new Float32Array(n * 4);
  for (let i = 0; i < nz; i++)
    for (let j = 0; j < nx; j++) {
      const q = i * nx + j;
      pos[q * 3] = xs[j];
      pos[q * 3 + 2] = zs[i];
      uv[q * 2] = xs[j];
      uv[q * 2 + 1] = zs[i];
      col[q * 4] = col[q * 4 + 1] = col[q * 4 + 2] = 1;
    }
  const idx = [];
  for (let i = 0; i < nz - 1; i++)
    for (let j = 0; j < nx - 1; j++) {
      const a = i * nx + j, b = a + 1, c = a + nx, d = c + 1;
      idx.push(a, b, c, b, d, c);
    }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  geo.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  wtr.mesh.geometry.dispose();
  wtr.mesh.geometry = geo;
  wtr.mesh.frustumCulled = false;
  const fgeo = new THREE.BufferGeometry();
  fgeo.setAttribute("position", geo.attributes.position);
  fgeo.setAttribute("normal", geo.attributes.normal);
  fgeo.setAttribute("uv", geo.attributes.uv);
  fgeo.setAttribute("color", new THREE.BufferAttribute(col, 4));
  fgeo.setIndex(geo.index);
  const foamM = new THREE.Mesh(fgeo, foamMaterial());
  foamM.renderOrder = 1;
  foamM.frustumCulled = false;
  foamM.receiveShadow = true;
  scene.add(foamM);
  const sp = sprites(scene, spray, { color: 0xf6fbfb });
  sp.forEach((s) => (s.renderOrder = 3));
  const act = [];
  let T = 0, F = 0;
  /** Height at (x, z); the foam amount is left in F. */
  function sample(x, z) {
    let y = chop * (0.035 * Math.sin(0.9 * x + 0.6 * z - 1.3 * T) + 0.025 * Math.sin(-0.5 * x + 1.1 * z - 1.9 * T + 1) + 0.015 * Math.sin(1.7 * x - 1.3 * z - 2.4 * T + 2));
    let f = 0;
    for (let i = 0; i < act.length; i++) {
      const w = act[i];
      const zc = w.zc0 + w.bend * Math.sin(0.11 * x + w.ph);
      const d = z - zc;
      if (d < -13 || d > 5) continue;
      const zb = w.zb + 0.9 * Math.sin(0.19 * x + w.ph2);
      const amod = 1 + 0.14 * Math.sin(0.27 * x + w.ph * 1.7);
      let A, wf, fo;
      if (zc < zb) {
        const pre = sm(zb - 6, zb, zc);
        A = w.a * amod * (0.35 + 0.65 * sm(-50, zb, zc));
        wf = 1.9 - 1.3 * pre;
        fo = 0.8 * pre ** 3 * Math.exp(-(((d - 0.05) / 0.45) ** 2));
      } else {
        const br = clamp01((zc - zb) / 2.2);
        const dec = 1 - sm(zb + 1, shoreZ + 1, zc);
        A = w.a * amod * (1 - 0.68 * ease(br)) * (0.3 + 0.7 * dec);
        wf = 0.6 + 0.35 * br;
        const q = d + 0.25;
        fo = (q > 0 ? Math.exp(-((q / (0.45 + 0.5 * br)) ** 2)) : Math.exp(q / (0.8 + 2.4 * br))) * (0.45 + 0.55 * dec) * clamp01(br * 4 + 0.2);
      }
      y += A * Math.exp(-((d / (d < 0 ? 3.4 : wf)) ** 2));
      f += fo;
    }
    f += 0.6 * Math.exp(-(((z - shoreZ + 0.3 + 0.2 * Math.sin(0.45 * x + 0.8 * T)) / 0.4) ** 2));
    F = f;
    return y;
  }
  return {
    h: (x, z) => sample(x, z),
    foam(x, z) {
      sample(x, z);
      return F;
    },
    update(t) {
      T = t;
      wtr.update(t);
      act.length = 0;
      for (const w of waves) {
        w.zc0 = v * (t - w.tz);
        if (w.zc0 > -185 && w.zc0 < shoreZ + 6) act.push(w);
      }
      for (let q = 0; q < n; q++) {
        pos[q * 3 + 1] = sample(pos[q * 3], pos[q * 3 + 2]);
        col[q * 4 + 3] = clamp01(F);
      }
      geo.attributes.position.needsUpdate = true;
      fgeo.attributes.color.needsUpdate = true;
      geo.computeVertexNormals();
      foamTex().offset.set(t * 0.01, -t * 0.035);
      // Spray off the breaking crests.
      const brk = act.filter((w) => w.zc0 > w.zb - 1 && w.zc0 < w.zb + 4.5);
      sp.forEach((s, i) => {
        if (!brk.length) return setSprite(s, 0, -50, 0, 0.01, 0);
        const w = brk[i % brk.length];
        const x = lerp(-9, 9, hash(i, 71));
        const zc = w.zc0 + w.bend * Math.sin(0.11 * x + w.ph);
        const zb = w.zb + 0.9 * Math.sin(0.19 * x + w.ph2);
        const u = clamp01((zc - zb + 1) / 5.5);
        const o = Math.sin(u * Math.PI) * Math.min(1, w.a * 1.2);
        if (o < 0.03) return setSprite(s, 0, -50, 0, 0.01, 0);
        const bob = fract(t * 0.9 + hash(i, 72));
        setSprite(s, x, sample(x, zc) + 0.1 + bob * 0.7 * w.a, zc + 0.25 + bob * 0.5, (0.45 + bob * 0.9) * w.a, 0.85 * o * (1 - bob));
      });
    },
  };
}
/** Sets a craft on the sea at (x, z) with heading yaw: heave from 6 samples, pitch along local x, roll across. */
function floatOn(sea, o, x, z, yaw, L, B, lift = 0, damp = 0.8) {
  const c = Math.cos(yaw), s = Math.sin(yaw);
  const hf = sea.h(x + (c * L) / 2, z - (s * L) / 2), hb = sea.h(x - (c * L) / 2, z + (s * L) / 2);
  const hp = sea.h(x + (s * B) / 2, z + (c * B) / 2), hm = sea.h(x - (s * B) / 2, z - (c * B) / 2);
  const hc = sea.h(x, z);
  o.position.set(x, (hf + hb + hp + hm + 2 * hc) / 6 + lift, z);
  o.rotation.set(Math.atan2(hm - hp, B) * damp, yaw, Math.atan2(hf - hb, L) * damp, "YZX");
}
/** A pool of white splash puffs: burst(t, t0, x, y, z, size) inside update (after reset). */
function splashes(scene, n = 16) {
  const sp = sprites(scene, n, { color: 0xf4fbfb });
  sp.forEach((s) => (s.renderOrder = 3));
  let i = 0;
  return {
    reset() {
      i = 0;
      sp.forEach((s) => setSprite(s, 0, -50, 0, 0.01, 0));
    },
    burst(t, t0, x, y, z, big = 1, count = 6, dur = 1.0) {
      const u = (t - t0) / dur;
      if (u < 0 || u > 1) return;
      for (let j = 0; j < count && i < n; j++, i++) {
        const a = (j / count) * Math.PI * 2 + hash(j, 3);
        const r = (0.2 + 0.6 * u) * big * (0.6 + 0.4 * hash(j, 4));
        const vy = (1.6 + hash(j, 5) * 1.6) * big;
        setSprite(sp[i], x + Math.cos(a) * r, y + Math.max(0, vy * u * dur - 4.9 * (u * dur) ** 2), z + Math.sin(a) * r, (0.3 + 0.6 * u) * big, 0.6 * (1 - u));
      }
    },
  };
}

// ───────────── the kattumaram: 5 logs (the middle three bent up at the bow), 3 rope lashings ─────────────
const LOGS = [
  { z: -0.6, r: 0.135, len: 4.7, lift: 0, x: -0.25, plank: 2 },
  { z: -0.315, r: 0.15, len: 5.5, lift: 0.26, x: 0, plank: 5 },
  { z: 0, r: 0.165, len: 5.8, lift: 0.38, x: 0.1, plank: 8 },
  { z: 0.315, r: 0.15, len: 5.5, lift: 0.26, x: 0, plank: 10 },
  { z: 0.6, r: 0.135, len: 4.7, lift: 0, x: -0.25, plank: 3 },
];
const RL = 5.8, RB = 1.5; // raft length / beam
const GAPS = [-0.455, -0.155, 0.155, 0.455]; // local z of the gaps between logs
const LASH_X = [-1.8, -0.25, 1.3];
/** A log along x: tapered ends, the bow (+x) bent up by `lift`; the grain runs along it (one plank of the photo). */
function logGeo(L) {
  return cached(`log${L.len}|${L.r}|${L.lift}|${L.plank}`, () => {
    const RS = 24, HS = 30;
    const g = new THREE.CylinderGeometry(L.r, L.r, L.len, RS, HS);
    g.rotateZ(-Math.PI / 2);
    const p = g.attributes.position, uv = g.attributes.uv;
    const nT = (RS + 1) * (HS + 1);
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), u = x / (L.len / 2);
      const tp = 1 - 0.38 * clamp01((Math.abs(u) - 0.72) / 0.28) ** 2;
      p.setY(i, p.getY(i) * tp + L.lift * clamp01((u - 0.3) / 0.7) ** 2);
      p.setZ(i, p.getZ(i) * tp);
      if (i < nT) uv.setXY(i, x + L.plank * 0.71, (L.plank * 3 + uv.getX(i) * 2.6) / 36);
    }
    g.computeVertexNormals();
    return g;
  });
}
/** A lashing: `turns` turns of a rounded-box loop round the log bundle at local x0. */
function lashCurve(x0, { A = 0.765, B = 0.19, turns = 3, width = 0.13 } = {}) {
  const c = new THREE.Curve();
  c.getPoint = (s, out = new V3()) => {
    const a = s * turns * Math.PI * 2, cs = Math.cos(a), sn = Math.sin(a);
    return out.set(x0 + (s - 0.5) * width, B * Math.sign(cs) * Math.abs(cs) ** 0.62, A * Math.sign(sn) * Math.abs(sn) ** 0.62);
  };
  return c;
}
let LASH = null;
const lashings = () => (LASH ??= LASH_X.map((x) => rope(lashCurve(x), { radius: 0.021, pitch: 0.08 })));
/**
 * The raft (group origin = the bundle's centre line, log bottoms at y = -0.165).
 * own: its own rope geometry (the logs scene grows it); paddle; sail (a lateen sail on a bamboo mast).
 */
function raft(scene, { own = false, paddle = false, sail = false } = {}) {
  const M = mats();
  const group = new THREE.Group();
  scene.add(group);
  const logs = LOGS.map((L) => {
    const m = mesh(logGeo(L), [M.log, M.logEnd, M.logEnd]);
    m.position.set(L.x, L.r - 0.165, L.z);
    m.userData.L = L;
    group.add(m);
    return m;
  });
  const lashes = (own ? LASH_X.map((x) => rope(lashCurve(x), { radius: 0.021, pitch: 0.08 })) : lashings().map((g) => g.clone()));
  lashes.forEach((g) => group.add(g));
  if (paddle) {
    const pg = new THREE.Group();
    const pole = mesh(cached("pole", () => new THREE.CylinderGeometry(0.022, 0.022, 2.7, 10).rotateZ(Math.PI / 2)), M.bamboo);
    pg.add(pole);
    pg.add(rbox(0.5, 0.022, 0.19, M.plank, 1.55, 0, 0, null, { bevel: 0.008 }));
    pg.position.set(-0.5, 0.2, 0.1);
    pg.rotation.set(0.02, 0.12, 0.01);
    group.add(pg);
  }
  if (sail) {
    const sg = new THREE.Group();
    sg.position.set(0.9, 0.15, 0);
    const mast = mesh(cached("mast", () => new THREE.CylinderGeometry(0.03, 0.042, 2.6, 12).translate(0, 1.3, 0)), M.bamboo);
    sg.add(mast);
    const piv = new THREE.Group();
    piv.rotation.y = -0.7; // sheeted out, so the cloth faces the side
    sg.add(piv);
    const P1 = new V3(1.0, 0.35, 0), P2 = new V3(-0.95, 3.1, 0), P3 = new V3(-1.45, 0.5, 0);
    const sailG = cached("sail", () => {
      const N = 14, ps = [], ix = [], id = (i, j) => (i * (2 * N + 3 - i)) / 2 + j;
      for (let i = 0; i <= N; i++)
        for (let j = 0; j <= N - i; j++) {
          const a = i / N, b = j / N, cc = 1 - a - b;
          const p = new V3().addScaledVector(P1, cc).addScaledVector(P2, a).addScaledVector(P3, b);
          p.z = 6.5 * a * b * cc;
          ps.push(p.x, p.y, p.z);
        }
      for (let i = 0; i < N; i++)
        for (let j = 0; j < N - i; j++) {
          ix.push(id(i, j), id(i + 1, j), id(i, j + 1));
          if (j < N - i - 1) ix.push(id(i + 1, j), id(i + 1, j + 1), id(i, j + 1));
        }
      const g = new THREE.BufferGeometry();
      g.setAttribute("position", new THREE.Float32BufferAttribute(ps, 3));
      g.setIndex(ix);
      g.computeVertexNormals();
      return worldUV(g);
    });
    const sm2 = mesh(sailG, M.sail);
    sm2.castShadow = false; // a thin double-sided sheet shadows itself black
    piv.add(sm2);
    // The yard along the top edge of the sail.
    const yd = new V3().subVectors(P2, P1);
    const yard = mesh(cached("yard", () => new THREE.CylinderGeometry(0.022, 0.03, 1, 8)), M.bamboo);
    yard.scale.y = yd.length() + 0.4;
    yard.position.copy(P1).add(P2).multiplyScalar(0.5);
    yard.quaternion.setFromUnitVectors(new V3(0, 1, 0), yd.normalize());
    piv.add(yard);
    group.add(sg);
  }
  return {
    group, logs, lashes,
    /** f 0 → 1: the logs close up from small gaps to tight. */
    setTight(f) {
      logs.forEach((m) => {
        const L = m.userData.L;
        m.position.z = L.z * (1 + 0.24 * (1 - f));
      });
    },
  };
}

// ───────────── the hollow boat: a planked hull, ribs, thwarts (5 m) ─────────────
const BL = 5.0, BB = 1.3;
const ee = (x) => Math.min(1, Math.abs((2 * x) / BL));
const hw = (x) => Math.max(0.012, (BB / 2) * Math.pow(Math.max(0, 1 - Math.pow(ee(x), 2.2)), 0.5));
const topY = (x) => 0.42 + 0.28 * ee(x) ** 3;
const botY = (x) => -0.3 + 0.28 * ee(x) ** 2;
/** Half-width of the hull (inside) at height y, at station x. */
function zAt(x, y) {
  const t = topY(x), b = botY(x);
  const r = clamp01((t - y) / (t - b));
  return hw(x) * Math.cos(Math.asin(Math.min(1, Math.pow(r, 1 / 0.6))));
}
const NS = 20, NX = 48;
let HG = null;
function hullGeos() {
  if (HG) return HG;
  const pos = [];
  for (let i = 0; i <= NX; i++) {
    const x = (i / NX - 0.5) * BL, w = hw(x), t = topY(x), b = botY(x);
    for (let j = 0; j <= NS; j++) {
      const a = (j / NS) * Math.PI;
      pos.push(x, t - (t - b) * Math.pow(Math.sin(a), 0.6), w * Math.cos(a));
    }
  }
  // Strips ordered from the keel outward, so a draw range planks the hull up from the bottom.
  const strips = [...Array(NS).keys()].sort((p, q) => Math.abs(p + 0.5 - NS / 2) - Math.abs(q + 0.5 - NS / 2));
  const idx = [];
  for (const j of strips)
    for (let i = 0; i < NX; i++) {
      const a = i * (NS + 1) + j, b = a + NS + 1;
      idx.push(a, b, a + 1, b, b + 1, a + 1);
    }
  const hull = new THREE.BufferGeometry();
  hull.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  hull.setIndex(idx);
  hull.computeVertexNormals();
  worldUV(hull);
  const rails = [-1, 1].map((sd) => {
    const cp = [];
    for (let i = 0; i <= 30; i++) {
      const x = (i / 30 - 0.5) * BL * 0.985;
      cp.push(new V3(x, topY(x), sd * hw(x)));
    }
    return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(cp), 90, 0.032, 6, false);
  });
  const ribs = [-1.6, -0.8, 0, 0.8, 1.6].map((x) => {
    const w = hw(x), t = topY(x) - 0.02, b = botY(x);
    const cp = [];
    for (let j = 0; j <= NS; j++) {
      const a = (j / NS) * Math.PI;
      cp.push(new V3(x, t - (t - b) * Math.pow(Math.sin(a), 0.6) + 0.02, w * Math.cos(a) * 0.955));
    }
    return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(cp), 40, 0.024, 6, false);
  });
  const kp = [];
  for (let i = 0; i <= 30; i++) {
    const x = (i / 30 - 0.5) * BL * 0.99;
    kp.push(new V3(x, botY(x) - 0.012, 0));
  }
  const keel = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(kp), 60, 0.04, 8, false);
  // Stem and stern posts close the thin slit where the two sides meet at the ends.
  const posts = [-1, 1].map((s) => {
    const x = (s * BL) / 2;
    return new THREE.CylinderGeometry(0.035, 0.04, topY(x) - botY(x) + 0.06, 8).translate(x * 0.998, (topY(x) + botY(x)) / 2 + 0.01, 0);
  });
  const strip = (yOf, wOf, n = 48, span = 0.99) => {
    const ps = [], ix = [];
    for (let i = 0; i <= n; i++) {
      const x = (i / n - 0.5) * BL * span, y = yOf(x), w = wOf(x, y);
      ps.push(x, y, -w, x, y, w);
      if (i < n) ix.push(2 * i, 2 * i + 1, 2 * i + 2, 2 * i + 1, 2 * i + 3, 2 * i + 2);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(ps, 3));
    g.setIndex(ix);
    g.computeVertexNormals();
    return g;
  };
  const mask = strip((x) => topY(x) - 0.006, (x) => hw(x) * 0.995);
  const FL = botY(0) + 0.03, TOPIN = topY(0) - 0.06;
  const fills = [];
  for (let q = 0; q <= 32; q++) {
    const y = FL + (q / 32) * (TOPIN - FL);
    fills.push(worldUV(strip(() => y, (x) => (y > botY(x) + 0.004 ? zAt(x, y) * 0.985 : 0), 40, 0.98)));
  }
  HG = { hull, rails, ribs, keel, posts, mask, fills, count: idx.length };
  return HG;
}
/** The hollow boat (group origin at the waterline mark; bottom at y = -0.3). */
function hollowBoat(scene, { own = false } = {}) {
  const M = mats(), G = hullGeos();
  const group = new THREE.Group();
  scene.add(group);
  const hull = mesh(own ? G.hull.clone() : G.hull, M.hull); // own: the build scene changes its draw range
  group.add(hull);
  const frame = new THREE.Group();
  frame.add(mesh(G.keel, M.plank));
  for (const p of G.posts) frame.add(mesh(p, M.hull));
  for (const r of G.ribs) frame.add(mesh(r, M.plank));
  group.add(frame);
  const extras = new THREE.Group();
  for (const r of G.rails) extras.add(mesh(r, M.rail));
  for (const x of [-1.35, 0.25, 1.45]) {
    const y = topY(x) - 0.12;
    extras.add(rbox(0.2, 0.045, zAt(x, y) * 1.96, M.plank, x, y, 0, null, { bevel: 0.012, uvShift: [x, 0.3] }));
  }
  group.add(extras);
  const fill = mesh(G.fills[0], M.inWater, false);
  fill.visible = false;
  group.add(fill);
  const mask = new THREE.Mesh(G.mask, M.mask);
  mask.renderOrder = 5;
  group.add(mask);
  return {
    group, hull, frame, extras, fill, mask,
    /** 0 → 1: water inside, up to just under the rim. */
    setFill(f) {
      const q = Math.round(clamp01(f) * 32);
      fill.visible = q > 0;
      fill.geometry = G.fills[q];
    },
    /** 0 → 1: the planks go on from the keel up (the ribs stay). */
    setReveal(f) {
      hull.geometry.setDrawRange(0, Math.floor((G.count * clamp01(f)) / 3) * 3);
      hull.visible = f > 0.001;
    },
  };
}
/** A modern sailing catamaran (for the name: the English word came from கட்டுமரம்), ~8 m. */
function catamaran(scene) {
  const M = mats();
  const g = new THREE.Group();
  for (const s of [-1, 1]) {
    const hl = mesh(new THREE.CapsuleGeometry(0.36, 7.2, 8, 20).rotateZ(Math.PI / 2), M.white);
    hl.scale.set(1, 0.75, 0.62);
    hl.position.set(0, 0.12, s * 1.7);
    g.add(hl);
  }
  g.add(rbox(4.2, 0.16, 3.6, M.white, -0.4, 0.5, 0, null, { bevel: 0.05 }));
  g.add(rbox(2.2, 0.55, 2.4, M.white, -0.9, 0.85, 0, null, { bevel: 0.12 }));
  const mast = mesh(new THREE.CylinderGeometry(0.06, 0.07, 10, 10), M.white);
  mast.position.set(0.2, 5.5, 0);
  g.add(mast);
  const sailG = new THREE.BufferGeometry().setFromPoints([new V3(0.3, 0.9, 0), new V3(0.3, 10.2, 0), new V3(-3.6, 0.95, 0)]);
  sailG.computeVertexNormals();
  g.add(mesh(sailG, M.cloth, false));
  const jibG = new THREE.BufferGeometry().setFromPoints([new V3(0.1, 0.9, 0), new V3(3.6, 0.6, 0), new V3(0.15, 8.5, 0)]);
  jibG.computeVertexNormals();
  g.add(mesh(jibG, M.cloth, false));
  scene.add(g);
  return g;
}
/** Small water drops (instanced). */
function dropPool(scene, n, r = 0.03) {
  const d = dots(scene, n, mats().drop, r, 8);
  d.castShadow = false;
  return d;
}
const HIDE = (d, i) => setDot(d, i, 0, -99, 0, 0.0001);

// ───────────── 1 + 17. Hook / outro: the kattumaram (sail up) rides a breaking wave; the white water runs off ─────────────
function hero(c, tl, mode) {
  const scene = new THREE.Scene();
  realSky(scene, { hdri: SUNNY, sunFrom: [-1, 0.55], target: [0, 0.4, 0], box: 5, fog: 0.004 });
  beach(scene, 8);
  const t0 = mode === "end" ? c.s(0) - 0.27 : 0; // the outro replays the hook shot on its own clock
  const sea = makeSea(scene, { waves: swells({ tz0: 2.15, a: 0.48, zb: -0.4, big: [{ tz: 2.15, a: 1.0, zb: -1.5 }] }) });
  const r = raft(scene, { paddle: true, sail: true });
  const washM = new THREE.MeshStandardMaterial({ color: 0xf2f6f5, roughness: 0.8, transparent: true, depthWrite: false, alphaMap: foamTex(), opacity: 0 });
  const wash = mesh(new THREE.PlaneGeometry(RL * 0.82, RB * 0.86).rotateX(-Math.PI / 2), washM, false);
  wash.position.y = 0.17;
  r.group.add(wash);
  const sp = splashes(scene, 14);
  const drops = dropPool(scene, 36);
  const YAW = 2.2;
  const keys = [
    { t: t0, p: [5.3, 3.2, 10.0], l: [-0.3, 0.35, -1.0] },
    { t: t0 + (c.e(0) - c.s(0)) + 0.6, p: [4.8, 3.0, 9.2], l: [-0.3, 0.3, -0.9] },
  ];
  const v = new V3();
  return {
    scene,
    update(t) {
      cam(keys, t, 38);
      const lt = t - t0;
      sea.update(lt);
      floatOn(sea, r.group, 0, 0, YAW, RL, RB, 0.05);
      r.group.updateMatrixWorld(true);
      // White water over the deck (lt ≈ 2.3), draining away through the gaps.
      const wa = win(lt, 2.25, 3.9, 0.15, 1.1);
      washM.opacity = 0.95 * wa;
      wash.visible = false; // a sheet on the deck read as a white card; the drops + sea foam tell it
      wash.position.y = 0.17 - 0.08 * k(lt, 2.6, 3.9);
      sp.reset();
      sp.burst(lt, 2.05, -0.3, 0.6, -0.3, 1.3, 8, 1.2);
      for (let i = 0; i < 36; i++) {
        const born = 2.45 + hash(i, 1) * 1.3, u = (lt - born) / 0.55;
        if (u < 0 || u > 1) {
          HIDE(drops, i);
          continue;
        }
        v.set(lerp(-2.2, 2.0, hash(i, 2)), 0.12 - u * 0.55, i % 3 ? GAPS[i % 4] : (hash(i, 3) > 0.5 ? 1 : -1) * 0.76).applyMatrix4(r.group.matrixWorld);
        setDot(drops, i, v.x, v.y, v.z, 1, 1.6, 1);
      }
      drops.instanceMatrix.needsUpdate = true;
      // After the hook question fades: what it is made of.
      const la = win(lt, 2.65, 4.4, 0.25, 0.3);
      if (la > 0.003) {
        ui.label("rope", "கயிறு", new V3(LASH_X[0], 0.2, 0.55).applyMatrix4(r.group.matrixWorld), la, "good");
        ui.label("log", "மரக்கட்டை", new V3(-2.6, 0.12, -0.6).applyMatrix4(r.group.matrixWorld), win(lt, 2.95, 4.4, 0.25, 0.3), "");
      }
    },
  };
}

// ───────────── 2. Puzzle: a hollow boat and a few tied logs side by side on the sand ─────────────
function puzzle(c) {
  const scene = new THREE.Scene();
  realSky(scene, { hdri: SUNNY, sunFrom: [-1, 0.6], target: [0, 0.3, 0], box: 4.5, fog: 0.004 });
  const sandY = beach(scene, -4.5, 0.035);
  const sea = makeSea(scene, { waves: swells({ tz0: 3, P: 5, a: 0.3, zb: -9.5, n1: 12 }), shoreZ: -4.5, res: "lo", spray: 10 });
  const hb = hollowBoat(scene);
  const HX = -0.9, HZ = 0.3;
  hb.group.position.set(HX, sandY(HZ) + 0.29, HZ);
  hb.group.rotation.set(0.04, Math.PI / 2, 0, "YZX");
  const r = raft(scene, { paddle: true });
  const RX = 1.0, RZ = 0.1;
  r.group.position.set(RX, sandY(RZ) + 0.165, RZ);
  r.group.rotation.y = Math.PI / 2 + 0.05;
  blob(scene, HX, HZ, 1.9, 5.4, 0.5, sandY(HZ));
  blob(scene, RX, RZ, 2.0, 6.0, 0.5, sandY(RZ));
  const keys = [
    { t: c.s(0) - 0.4, p: [0.3, 5.7, 9.9], l: [0.05, 0.0, -0.9] },
    { t: c.e(0) + 0.4, p: [0.25, 5.4, 9.3], l: [0.05, 0.0, -0.9] },
  ];
  return {
    scene,
    update(t) {
      cam(keys, t, 40);
      sea.update(t);
      ui.label("hol", "உள்ள குழி", new V3(HX, sandY(HZ) + 0.1, HZ + 1.1), win(t, at(c, 0, 0.1), c.e(0) + 0.4, 0.25, 0.2), "cool");
      ui.label("log", "வெறும் கட்டை", new V3(RX, sandY(RZ) + 0.33, RZ - 1.3), win(t, at(c, 0, 0.55), c.e(0) + 0.4, 0.25, 0.2), "");
      ui.draw.push((X) => bigText(X, "?", 540, 470, '220px "Pop"', "#ffd23c", win(t, at(c, 0, 0.68), c.e(0) + 0.4, 0.25, 0.2)));
    },
  };
}

// ───────────── 4. Build: the hollow plank boat goes together on the beach ─────────────
function build(c) {
  const scene = new THREE.Scene();
  const M = mats();
  realSky(scene, { hdri: SUNNY, sunFrom: [-1, 0.7], target: [0, 0.3, 0], box: 4, fog: 0.004 });
  const sandY = beach(scene, -4.5, 0.035);
  const sea = makeSea(scene, { waves: swells({ tz0: 7, P: 5, a: 0.3, zb: -9.5, n1: 12 }), shoreZ: -4.5, res: "lo", spray: 10 });
  const hb = hollowBoat(scene, { own: true });
  const BZ = 0.2;
  hb.group.position.set(0, sandY(BZ) + 0.29, BZ);
  hb.group.rotation.set(0, Math.PI / 2 + 0.55, 0, "YZX");
  blob(scene, 0, BZ, 3.6, 3.6, 0.45, sandY(BZ));
  // The stack of planks that goes into the hull.
  const planks = [];
  for (let i = 0; i < 6; i++) {
    const p = rbox(2.6, 0.035, 0.2, M.plank, 0, 0, 0, scene, { bevel: 0.008, uvShift: [i * 0.7, i * 0.3] });
    p.position.set(-1.9 + (i % 2) * 0.04, sandY(2.0) + 0.018 + i * 0.037, 2.0 + (i % 2 ? 0.1 : -0.1));
    p.rotation.y = 0.35 + (hash(i, 2) - 0.5) * 0.1;
    planks.push(p);
  }
  const tR0 = at(c, 0, 0.12), tR1 = at(c, 0, 0.6);
  const keys = [
    { t: c.s(0) - 0.45, p: [2.4, 3.6, 6.9], l: [0.1, 0.25, 0.2] },
    { t: c.e(0) + 0.4, p: [1.9, 3.3, 6.2], l: [0.1, 0.2, 0.2] },
  ];
  return {
    scene,
    update(t) {
      cam(keys, t, 40);
      sea.update(t);
      const f = k(t, tR0, tR1);
      hb.setReveal(f);
      hb.mask.visible = false; // no sea here; the mask would cut the sand out of the open frame
      const ex = k(t, tR1 - 0.05, tR1 + 0.25);
      hb.extras.visible = ex > 0.01;
      hb.extras.position.y = (1 - ex) * 0.25;
      planks.forEach((p, i) => (p.visible = f < (6 - i) / 6.2));
      ui.label("hol", "உள்ள குழி", new V3(0, sandY(BZ) + 0.12, BZ).add(new V3(0, 0, 0)), win(t, at(c, 0, 0.66), c.e(0) + 0.4, 0.25, 0.2), "cool");
    },
  };
}

// ───────────── 5–6. Surf: big breaking waves; one pours in, the hollow boat fills and sinks ─────────────
function surf(c) {
  const scene = new THREE.Scene();
  realSky(scene, { hdri: SUNNY, sunFrom: [-1, 0.55], target: [0, 0.4, 0], box: 5, fog: 0.004 });
  beach(scene, 8);
  const tHit = at(c, 1, 0.12);
  const sea = makeSea(scene, { waves: swells({ tz0: tHit - 0.05, P: 2.9, a: 0.75, zb: -2.0, n0: -3, n1: 14, big: [{ tz: tHit - 0.05, a: 1.25, zb: -1.6 }, { tz: tHit - 2.95, a: 0.95, zb: -2.4 }] }) });
  const hb = hollowBoat(scene);
  const sp = splashes(scene, 18);
  const pour = dropPool(scene, 40, 0.035);
  const vv = new V3();
  const YAW = 2.55;
  const tSink0 = at(c, 1, 0.45), tSink1 = c.e(1);
  const keys = [
    { t: c.s(0) - 0.45, p: [4.8, 2.5, 9.4], l: [-0.4, 0.8, -2.2] },
    { t: c.e(0), p: [4.6, 2.5, 9.0], l: [-0.35, 0.7, -1.8] },
    { t: c.e(1) + 0.4, p: [4.4, 3.0, 8.6], l: [-0.2, 0.35, -0.6] },
  ];
  return {
    scene,
    update(t) {
      cam(keys, t, 38);
      sea.update(t);
      const fill = k(t, tHit - 0.05, tHit + 0.85);
      const flooded = fill > 0.93;
      hb.setFill(flooded ? 0 : fill);
      hb.mask.visible = !flooded;
      const sink = k(t, tSink0, tSink1);
      floatOn(sea, hb.group, 0, 0, YAW, BL, BB, 0.08 - 0.1 * fill - 0.95 * sink);
      hb.group.rotation.z += sink * 0.2; // the bow stays up longest
      hb.group.rotation.x += sink * 0.25;
      sp.reset();
      sp.burst(t, tHit - 0.25, -0.2, 0.7, -0.4, 1.6, 9, 1.2);
      sp.burst(t, tSink0, 0, 0.1, 0, 1.0, 6, 1.2);
      // The wave's white water tumbling over the seaward rim (local +z) into the boat.
      hb.group.updateMatrixWorld(true);
      for (let i = 0; i < 40; i++) {
        const born = tHit - 0.1 + hash(i, 5) * 0.8, u = (t - born) / 0.45;
        if (u < 0 || u > 1) {
          HIDE(pour, i);
          continue;
        }
        const lx = lerp(-1.7, 1.7, hash(i, 6));
        vv.set(lx, lerp(0.75, 0.05, u * u) + Math.sin(u * Math.PI) * 0.15, lerp(0.85, -0.2 + 0.3 * hash(i, 7), u)).applyMatrix4(hb.group.matrixWorld);
        setDot(pour, i, vv.x, vv.y, vv.z, 1.4, 1.4, 1.4);
      }
      pour.instanceMatrix.needsUpdate = true;
      const cr = sea; // crest label rides the incoming big wave
      const zc = 4.6 * (t - (tHit - 0.05)) + 0.4;
      ui.label("wave", "பெரிய அலை", new V3(-1.4, cr.h(-1.4, zc) + 0.15, zc), win(t, at(c, 0, 0.35), c.e(0) + 0.15, 0.25, 0.2), "cool");
      ui.label("in", "தண்ணி உள்ள", new V3(0.3, 0.45, 0.2), win(t, tHit + 0.1, at(c, 1, 0.55), 0.2, 0.2), "hot");
      ui.draw.push((X) => cross(X, 540, 420, 150, win(t, at(c, 1, 0.62), c.e(1) + 0.4, 0.15, 0.2)));
    },
  };
}

// ───────────── 7–8. Logs: light logs rolled in one by one; 3 lashings pull them tight ─────────────
function logsScene(c) {
  const scene = new THREE.Scene();
  realSky(scene, { hdri: SUNNY, sunFrom: [-1, 0.6], target: [0, 0.2, 0.5], box: 4, fog: 0.004 });
  const sandY = beach(scene, -4.5, 0.035);
  const sea = makeSea(scene, { waves: swells({ tz0: 20, P: 5, a: 0.3, zb: -9.5, n1: 12 }), shoreZ: -4.5, res: "lo", spray: 10 });
  const r = raft(scene, { own: true });
  const RZ = 0.6;
  r.group.position.set(0, sandY(RZ) + 0.165, RZ);
  r.group.rotation.y = 1.2;
  const sh = blob(scene, 0, RZ, 6.2, 2.4, 0.45, sandY(RZ));
  sh.rotation.y = 1.2;
  const strands = r.lashes.map((g) => g.children.map((m) => ({ m, n: m.geometry.index.count })));
  const ORDER = [2, 1, 3, 0, 4];
  const LAND = [0.2, 0.32, 0.44, 0.56, 0.68].map((f) => at(c, 0, f)); // knocks at 0.32 and 0.56
  const WR = [[0.2, 0.42], [0.5, 0.7], [0.75, 0.95]].map(([a, b]) => [at(c, 1, a), at(c, 1, b)]); // thread sounds
  const keys = [
    { t: c.s(0) - 0.4, p: [1.3, 5.2, 10.4], l: [0, 0.1, 0.2] },
    { t: c.e(0), p: [1.2, 5.0, 9.9], l: [0, 0.1, 0.2] },
    { t: c.e(1) + 0.4, p: [1.6, 4.4, 9.0], l: [0, 0.1, 0.3] },
  ];
  return {
    scene,
    update(t) {
      cam(keys, t, 40);
      sea.update(t);
      // Line 7: each log rolls in from the side and settles (ease only).
      ORDER.forEach((li, j) => {
        const lg = r.logs[li], L = lg.userData.L;
        const u = k(t, LAND[j] - 0.55, LAND[j]);
        lg.visible = u > 0.001;
        const off = (1 - u) * 1.6 * (L.z >= 0 ? 1 : -1) * (li === 2 ? -1 : 1);
        lg.userData.off = off;
        lg.rotation.x = -off / L.r;
      });
      // Line 8: the lashings wind on; the first one pulls the logs tight.
      r.setTight(k(t, WR[0][0], WR[0][1] + 0.2));
      r.logs.forEach((lg) => (lg.position.z += lg.userData.off ?? 0));
      strands.forEach((ss, j) => {
        const g = k(t, WR[j][0], WR[j][1]);
        r.lashes[j].visible = g > 0.005;
        for (const s of ss) s.m.geometry.setDrawRange(0, Math.floor((s.n * g) / 3) * 3);
      });
      r.group.updateMatrixWorld(true);
      ui.label("light", "லேசான மரம்", new V3(0.6, 0.18, 0).applyMatrix4(r.group.matrixWorld), win(t, at(c, 0, 0.72), c.e(0) + 0.15, 0.25, 0.2), "good");
      ui.label("rope", "கயிறு", new V3(LASH_X[1], 0.2, 0.3).applyMatrix4(r.group.matrixWorld), win(t, at(c, 1, 0.5), c.e(1) + 0.4, 0.25, 0.2), "");
      ui.draw.push((X) => {
        const a = win(t, at(c, 1, 0.02), c.e(1) + 0.4, 0.25, 0.2);
        bigText(X, "3 – 7", 540, 380, '140px "Pop"', "#ffd23c", a);
        bigText(X, "கட்டைகள்", 540, 470, '70px "Head"', "#ffffff", a);
      });
    },
  };
}

// ───────────── 9. Compare: water falls on both; the hollow boat holds it, the logs have nowhere to hold it ─────────────
function compare(c) {
  const scene = new THREE.Scene();
  realSky(scene, { hdri: SUNNY, sunFrom: [-1, 0.5], target: [0, 0, -0.5], box: 4.5, fog: 0.004 });
  const sea = makeSea(scene, { waves: swells({ tz0: 26, P: 5, a: 0.16, zb: 6, n1: 12 }), shoreZ: 14, res: "lo", spray: 4 });
  const hb = hollowBoat(scene);
  const r = raft(scene);
  const HX = -1.05, RX = 1.1;
  const drops = dropPool(scene, 64, 0.032);
  const sp = splashes(scene, 16);
  const tP0 = at(c, 0, 0.2), tP1 = at(c, 0, 0.78);
  const keys = [
    { t: c.s(0) - 0.4, p: [0.3, 5.6, 8.7], l: [0.05, 0.0, -0.9] },
    { t: c.e(0) + 0.4, p: [0.25, 5.3, 8.1], l: [0.05, 0.0, -0.8] },
  ];
  const v = new V3();
  return {
    scene,
    update(t) {
      cam(keys, t, 40);
      sea.update(t);
      const f = k(t, tP0 + 0.2, tP1 + 0.2) * 0.6;
      hb.setFill(f);
      floatOn(sea, hb.group, HX, -0.6, Math.PI / 2, BL, BB, 0.16 - 0.12 * f);
      floatOn(sea, r.group, RX, -0.6, Math.PI / 2, RL, RB, 0.05);
      r.group.updateMatrixWorld(true);
      sp.reset();
      // Water falling on both (drops: even = into the hollow boat, odd = onto the logs and on through the gaps).
      for (let i = 0; i < 64; i++) {
        const born = tP0 + hash(i, 1) * (tP1 - tP0 - 0.4), u = (t - born) / 0.55;
        const raftSide = i % 2 === 1;
        if (u < 0 || u > (raftSide ? 1.6 : 1)) {
          HIDE(drops, i);
          continue;
        }
        const lx = lerp(-1.6, 1.6, hash(i, 2));
        if (raftSide) {
          const gz = GAPS[Math.floor(hash(i, 3) * 4)];
          const yy = u < 1 ? lerp(2.4, 0.18, u * u) : 0.18 - (u - 1) * 0.7;
          v.set(lx, yy, u < 1 ? gz + (hash(i, 4) - 0.5) * 0.12 : gz).applyMatrix4(r.group.matrixWorld);
          if (u < 1) v.y = r.group.position.y + yy;
        } else {
          v.set(HX + (hash(i, 4) - 0.5) * 0.8, lerp(2.4, 0.1, u * u), -0.6 - lx);
        }
        setDot(drops, i, v.x, v.y, v.z, 1, 1.5, 1);
      }
      drops.instanceMatrix.needsUpdate = true;
      for (let j = 0; j < 4; j++) {
        sp.burst(t, tP0 + 0.45 + j * 0.35, RX + (j % 2 ? 0.3 : -0.3), 0.25, -0.6 + (j - 1.5) * 0.8, 0.35, 3, 0.6);
        sp.burst(t, tP0 + 0.6 + j * 0.35, HX, 0.15, -0.6 + (j - 1.5) * 0.7, 0.3, 3, 0.6);
      }
      ui.label("log", "குழியே இல்ல", new V3(RX, 0.25, -1.9), win(t, at(c, 0, 0.27), c.e(0) + 0.4, 0.25, 0.2), "good");
      ui.label("hol", "தண்ணி நிக்குது", new V3(HX, 0.15, 1.3), win(t, at(c, 0, 0.5), c.e(0) + 0.4, 0.25, 0.2), "hot");
      ui.draw.push((X) => {
        const ph = screen(new V3(HX, 0.4, -0.6)), pr = screen(new V3(RX, 0.4, -0.6));
        tick(X, Math.min(880, pr.x), 400, 130, win(t, at(c, 0, 0.6), c.e(0) + 0.4, 0.15, 0.2));
        cross(X, Math.max(170, ph.x), 400, 130, win(t, at(c, 0, 0.72), c.e(0) + 0.4, 0.15, 0.2));
      });
    },
  };
}

// ───────────── 10–11. Ride: a wave washes over the kattumaram, drains through the gaps; it rides on ─────────────
function ride(c) {
  const scene = new THREE.Scene();
  realSky(scene, { hdri: SUNNY, sunFrom: [-1, 0.55], target: [0, 0.4, 0], box: 5, fog: 0.004 });
  beach(scene, 8);
  const tHit = at(c, 0, 0.25); // pour
  const sea = makeSea(scene, { waves: swells({ tz0: tHit - 0.1, P: 4, a: 0.75, zb: -0.7, n0: -3, n1: 12, big: [{ tz: tHit - 0.1, a: 1.05, zb: -1.5 }] }) });
  const r = raft(scene, { paddle: true });
  const washM = new THREE.MeshStandardMaterial({ color: 0xf2f6f5, roughness: 0.8, transparent: true, depthWrite: false, alphaMap: foamTex(), opacity: 0 });
  const wash = mesh(new THREE.PlaneGeometry(RL * 0.82, RB * 0.86).rotateX(-Math.PI / 2), washM, false);
  r.group.add(wash);
  const sp = splashes(scene, 16);
  const drops = dropPool(scene, 56, 0.03);
  const YAW = 2.2;
  const tW0 = tHit + 0.05, tW1 = tHit + 1.9;
  const keys = [
    { t: c.s(0) - 0.4, p: [3.2, 2.6, 5.6], l: [-0.3, 0.3, -0.4] },
    { t: c.e(0), p: [2.9, 2.4, 5.1], l: [-0.3, 0.25, -0.35] },
    { t: at(c, 1, 0.5), p: [4.4, 3.2, 8.5], l: [-0.3, 0.55, -0.9] },
    { t: c.e(1) + 0.4, p: [4.6, 3.3, 8.9], l: [-0.3, 0.6, -1.0] },
  ];
  const v = new V3();
  return {
    scene,
    update(t) {
      cam(keys, t, 38);
      sea.update(t);
      floatOn(sea, r.group, 0, 0, YAW, RL, RB, 0.05);
      r.group.updateMatrixWorld(true);
      const wa = win(t, tW0, tW1, 0.12, 1.3);
      washM.opacity = 0.95 * wa;
      wash.visible = false; // a sheet on the deck read as a white card; the drops + sea foam tell it
      wash.position.y = 0.175 - 0.09 * k(t, tW0 + 0.3, tW1);
      sp.reset();
      sp.burst(t, tHit - 0.3, -0.4, 0.6, -0.4, 1.5, 9, 1.2);
      // Water pouring down through the gaps (and off the sides).
      for (let i = 0; i < 56; i++) {
        const born = tW0 + 0.2 + hash(i, 1) * 1.5, u = (t - born) / 0.6;
        if (u < 0 || u > 1) {
          HIDE(drops, i);
          continue;
        }
        const z = i % 5 ? GAPS[i % 4] : (hash(i, 3) > 0.5 ? 1 : -1) * 0.77;
        v.set(lerp(-2.0, 1.8, hash(i, 2)), 0.14 - u * 0.5, z).applyMatrix4(r.group.matrixWorld);
        setDot(drops, i, v.x, v.y, v.z, 1, 1.7, 1);
      }
      drops.instanceMatrix.needsUpdate = true;
      const ga = win(t, tHit + 0.4, c.e(0) + 0.15, 0.25, 0.2);
      if (ga > 0.003) {
        const pts = GAPS.map((g, i) => screen(new V3(0.2 + i * 0.25, 0.17, g).applyMatrix4(r.group.matrixWorld)));
        ui.draw.push((X) => pts.forEach((p) => arrow(X, p.x, p.y - 95, Math.PI / 2, 85, ga, "#ffffff", 18)));
      }
      ui.label("gap", "இடுக்கு வழியா", new V3(-1.7, 0.17, GAPS[2]).applyMatrix4(r.group.matrixWorld), win(t, tHit + 0.6, c.e(0) + 0.25, 0.25, 0.2), "cool");
      ui.label("ok", "மூழ்காது!", new V3(0.3, 0.2, 0).applyMatrix4(r.group.matrixWorld), win(t, at(c, 1, 0.3), c.e(1) + 0.4, 0.25, 0.2), "good");
      ui.draw.push((X) => tick(X, 540, 400, 140, win(t, at(c, 1, 0.45), c.e(1) + 0.4, 0.15, 0.2)));
    },
  };
}

// ───────────── 15–16. Name: the kattumaram on the beach at golden hour; கட்டு + மரம்; "Catamaran" ─────────────
function nameScene(c) {
  const scene = new THREE.Scene();
  realSky(scene, { hdri: GOLD, sunFrom: [-1, 0.25], target: [0, 0.3, 0.3], box: 4.5, fog: 0.004 });
  const sandY = beach(scene, -3.5, 0.035);
  const sea = makeSea(scene, { waves: swells({ tz0: 36, P: 5, a: 0.3, zb: -8.5, n1: 12 }), shoreZ: -3.5, res: "lo", spray: 10 });
  const r = raft(scene, { paddle: true });
  const RZ = 0.4;
  r.group.position.set(0, sandY(RZ) + 0.165, RZ);
  r.group.rotation.y = 1.15;
  const sh = blob(scene, 0, RZ, 6.2, 2.4, 0.5, sandY(RZ));
  sh.rotation.y = 1.15;
  const cat = catamaran(scene);
  const CAT = new V3(-7, 0, -40);
  r.group.updateMatrixWorld(true);
  const pK = new V3(LASH_X[2], 0.2, 0.5).applyMatrix4(r.group.matrixWorld);
  const pM = new V3(-2.1, 0.12, -0.45).applyMatrix4(r.group.matrixWorld);
  const keys = [
    { t: c.s(0) - 0.4, p: [2.0, 3.0, 8.8], l: [0, 0.3, 0.0] },
    { t: c.e(0), p: [1.8, 2.9, 8.3], l: [0, 0.3, -0.1] },
    { t: at(c, 1, 0.45), p: [1.6, 2.4, 7.6], l: [-0.7, 1.4, -6] },
    { t: c.e(1) + 0.4, p: [1.7, 2.45, 7.8], l: [-0.75, 1.45, -6.2] },
  ];
  const tName = at(c, 0, 0.62);
  return {
    scene,
    update(t) {
      cam(keys, t, 38);
      sea.update(t);
      cat.position.set(CAT.x, sea.h(CAT.x, CAT.z) - 0.05, CAT.z);
      cat.rotation.set(0, -0.6, (sea.h(CAT.x, CAT.z - 2) - sea.h(CAT.x, CAT.z + 2)) * 0.1);
      ui.label("kattu", "கட்டு", pK, win(t, at(c, 0, 0.02), c.e(0) + 0.2, 0.25, 0.2), "");
      ui.label("maram", "மரம்", pM, win(t, at(c, 0, 0.18), c.e(0) + 0.2, 0.25, 0.2), "good");
      ui.draw.push((X, tt) => {
        const a = win(t, tName, c.e(0) + 0.3, 0.2, 0.2);
        nameTag(X, "கட்டுமரம்!", 540, 400, a, { font: '84px "Head"' });
        const b = win(t, at(c, 1, 0.08), c.e(1) + 0.4, 0.25, 0.2);
        bigText(X, "கட்டுமரம்", 540, 250, '70px "Head"', "#ffffff", b);
        arrow(X, 540, 285, Math.PI / 2, 70, b, "#ffffff", 22);
        bigText(X, "Catamaran", 540, 450, '120px "Pop"', "#ffd23c", b);
      });
    },
  };
}

/** Thumbnail: the hook's kattumaram on the face of the breaking wave. */
export const THUMB = {
  at: 1.7,
  y: 130,
  shift: 0.26,
  lines: [
    { text: "கட்டுமரம் மட்டும் ஏன்", kind: "ink", size: 92 },
    { text: "தண்ணில <em>மூழ்காது?</em>", kind: "banner", size: 104 },
    { text: "Catamaran = <em>தமிழ் வார்த்தை!</em>", kind: "banner", size: 68, y: 0, color: "#0b1d4a", stroke: "#030a1f", tilt: 0.025 },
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
  name: nameScene,
};
