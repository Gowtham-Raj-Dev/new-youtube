/**
 * Ulagam Ippo 40 "Palmyra On Tank Bunds": why old Tamil village tanks (eri) have rows of palmyra (panai) on
 * their bunds. Build-it story (lines 3 and 12–15 are skipped in the script): mango? coconut? why only palmyra?
 * → heap earth into a bund, rain water stays in → big rain, the tank is full → the water pushes, the rain eats
 * the earth → the bund breaks, the water runs into the fields → so palmyras were planted in a row on the bund
 * → cut the bund open: lots of roots → they hold the earth like a net (people say) → rain and water again:
 * the bund holds → loops back to the hook (the cut bund with its roots and the row of palms).
 *
 * REAL look (kit/real.js), remade 2026-12-22 from the old toy version (backup: 40-toy-backup.js in the
 * scratchpad). Sunny partly-cloudy sky; overcast for the rain (breach, hold). No people.
 * One set (tankSet), 1 unit = 1 m: an earthen bund 2.6 m high, 9.4 m wide at the base, running along z and
 * curving gently towards the water at both ends; tank water on -x, paddy fields on +x. cut: true cuts the bund
 * and the ground at z = 0 (camera on +z looks at the section: soil layers, the front palm's roots).
 */
import { THREE, V3, V2, ui, camera, W, H, clamp01, ease, lerp, k, win, fract, hash, dots, setDot, sprites, setSprite, glide } from "/core.js";
import { loadReal, realSky, pbr, worldUV, ground, water, blob, rbox } from "/kit/real.js";
import { cross, tick, arrow } from "/kit/icons.js";

const SUNNY = "kloofendal_48d_partly_cloudy_puresky", GREY = "kloofendal_overcast_puresky";

export async function preload() {
  await loadReal({
    hdri: [SUNNY, GREY],
    tex: ["brown_mud_dry", "leafy_grass", "palm_tree_bark", "hessian_230", "bark_brown_02", "forest_leaves_02"],
  });
}

// ───────────── helpers ─────────────
const at = (c, i, f) => c.s(i) + (c.e(i) - c.s(i)) * f;
const screen = (v) => {
  const p = v.clone().project(camera);
  return { x: ((p.x + 1) / 2) * W, y: ((1 - p.y) / 2) * H };
};
const std = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.8, metalness: 0, ...o });
function mesh(g, m, shadow = true) {
  const o = new THREE.Mesh(g, m);
  o.castShadow = o.receiveShadow = shadow;
  return o;
}
const sstep = (a, b, x) => {
  const u = clamp01((x - a) / (b - a));
  return u * u * (3 - 2 * u);
};
/** Concatenate geometries (position, normal, uv; indexed or not) into one indexed geometry. */
function mergeGeos(list) {
  let nv = 0, ni = 0;
  for (const g of list) {
    nv += g.attributes.position.count;
    ni += g.index ? g.index.count : g.attributes.position.count;
  }
  const pos = new Float32Array(nv * 3), nor = new Float32Array(nv * 3), uv = new Float32Array(nv * 2), idx = new Uint32Array(ni);
  let ov = 0, oi = 0;
  for (const g of list) {
    const c = g.attributes.position.count;
    pos.set(g.attributes.position.array, ov * 3);
    nor.set(g.attributes.normal.array, ov * 3);
    if (g.attributes.uv) uv.set(g.attributes.uv.array, ov * 2);
    if (g.index) {
      for (let i = 0; i < g.index.count; i++) idx[oi + i] = g.index.array[i] + ov;
      oi += g.index.count;
    } else {
      for (let i = 0; i < c; i++) idx[oi + i] = ov + i;
      oi += c;
    }
    ov += c;
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  out.setAttribute("normal", new THREE.BufferAttribute(nor, 3));
  out.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
  out.setIndex(new THREE.BufferAttribute(idx, 1));
  return out;
}
const GEO = new Map();
const cached = (key, make) => {
  if (!GEO.has(key)) GEO.set(key, make());
  return GEO.get(key);
};
/** A big outlined "?" (or any short text). */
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
/** A red ring round a screen point. */
function redRing(X, p, rx, ry, a) {
  if (a < 0.003) return;
  X.save();
  X.globalAlpha = Math.min(1, a * 1.4);
  X.lineWidth = 12;
  X.strokeStyle = "#ff2d20";
  X.shadowColor = "rgba(0,0,0,.35)";
  X.shadowBlur = 10;
  X.beginPath();
  X.ellipse(p.x, p.y, rx * (0.85 + 0.15 * ease(a)), ry * (0.85 + 0.15 * ease(a)), 0, 0, Math.PI * 2);
  X.stroke();
  X.restore();
}

// ───────────── materials ─────────────
const HD = 2.6; // depth of the ground block under the cut (y 0 → -HD)

/**
 * The section face: the bund's rammed earth in thin layers (it was built up layer by layer), the natural
 * ground below it darker, a dark topsoil band just under y = 0. World-space so bund, ground and slab line up.
 */
function strata(mat) {
  mat.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vSW;")
      .replace("#include <project_vertex>", "#include <project_vertex>\nvSW = (modelMatrix * vec4(transformed, 1.0)).xyz;");
    sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec3 vSW;").replace(
      "#include <map_fragment>",
      `#include <map_fragment>
  {
    float y = vSW.y + 0.03 * sin(vSW.x * 2.1) + 0.015 * sin(vSW.x * 6.3 + 1.3);
    float lb = smoothstep(0.3, 0.7, 0.5 + 0.5 * sin(y * 17.0));
    vec3 bund = mix(vec3(1.2, 1.1, 1.0), vec3(0.78, 0.68, 0.58), lb);
    float nb = 0.5 + 0.5 * sin(y * 6.5) * sin(y * 2.3 + 0.7);
    vec3 nat = mix(vec3(1.05, 0.72, 0.52), vec3(0.82, 0.52, 0.38), smoothstep(0.2, 0.8, nb));
    float tops = smoothstep(-0.45, -0.12, y) * (1.0 - step(0.0, y));
    nat = mix(nat, vec3(0.5, 0.4, 0.32), tops * 0.8);
    diffuseColor.rgb *= mix(nat, bund, step(0.0, y));
  }`,
    );
  };
  mat.customProgramCacheKey = () => "strata40";
  return mat;
}

let MAT = null;
function mats() {
  if (MAT) return MAT;
  MAT = {
    earth: pbr("brown_mud_dry", { tile: 2.2, color: 0xc49474, vertexColors: true }),
    earthPlain: pbr("brown_mud_dry", { tile: 2.2, color: 0xb88c6c }),
    grassTop: pbr("leafy_grass", { tile: 2.5, color: 0xb4c47a }),
    cut: strata(pbr("brown_mud_dry", { tile: 1.1, color: 0xe6b48c })),
    ridge: pbr("leafy_grass", { tile: 1.5, color: 0x9aa46a }),
    trunk: pbr("palm_tree_bark", { repeat: [2, 1], color: 0x7a726b }),
    collar: pbr("palm_tree_bark", { repeat: [3, 1.5], color: 0x56463a }),
    fan: pbr("hessian_230", { repeat: [4, 2], color: 0x5a7a34, side: THREE.DoubleSide, roughness: 0.75 }),
    petiole: pbr("hessian_230", { repeat: [1, 6], color: 0x6e6c3c }),
    dead: pbr("hessian_230", { repeat: [4, 2], color: 0x8a6a42, side: THREE.DoubleSide }),
    fruit: std(0x1e1816, { roughness: 0.45 }),
    coco: pbr("palm_tree_bark", { repeat: [1, 6], color: 0x8a7a68 }),
    frond: pbr("hessian_230", { repeat: [1, 4], color: 0x5e7a2c, side: THREE.DoubleSide }),
    bark: pbr("bark_brown_02", { repeat: [1, 2], color: 0x9a8a7a }),
    canopy: pbr("forest_leaves_02", { tile: 1.3, color: 0x6a9a3c }),
    waterCut: new THREE.MeshStandardMaterial({ color: 0x2a5a5e, roughness: 0.1, transparent: true, opacity: 0.74, depthWrite: false, side: THREE.DoubleSide }),
    rain: new THREE.MeshBasicMaterial({ color: 0xdfe8ee, transparent: true, opacity: 0.32, depthWrite: false }),
    mud: std(0x6e4c32, { roughness: 0.95 }),
  };
  return MAT;
}

// ───────────── the bund ─────────────
/** Cross-section (x, y) from the water side (-x) to the field side (+x). */
const PROF = [[-4.7, 0], [-4.0, 0.35], [-2.6, 1.45], [-1.6, 2.3], [-1.0, 2.56], [0, 2.62], [1.0, 2.56], [1.6, 2.3], [2.6, 1.45], [4.0, 0.35], [4.7, 0]];
const BH = 2.62;
const KC = 0.0035;
/** The bund's centre line: it bends towards the water at both ends (round the tank). */
const xc = (z) => -KC * z * z;
const taper = (z) => 1 - sstep(80, 100, Math.abs(z));
function profY(x) {
  if (x <= PROF[0][0] || x >= PROF[PROF.length - 1][0]) return 0;
  for (let i = 0; i < PROF.length - 1; i++) if (x <= PROF[i + 1][0]) return lerp(PROF[i][1], PROF[i + 1][1], (x - PROF[i][0]) / (PROF[i + 1][0] - PROF[i][0]));
  return 0;
}
/** x of the slope at height y: side 1 = field side, -1 = water side. */
function slopeX(y, side = 1) {
  const n = PROF.length, mid = (n - 1) / 2;
  for (let s = 0; s < mid; s++) {
    const a = PROF[mid + side * s], b = PROF[mid + side * (s + 1)];
    if (y <= a[1] && y >= b[1]) return lerp(a[0], b[0], (a[1] - y) / Math.max(1e-6, a[1] - b[1]));
  }
  return side * 4.7;
}

/** The bund as a deformable grid (z rows × profile points), its colours patchy with grass. */
function bundGrid(scene, z0, z1) {
  const M = mats();
  const NJ = PROF.length, NZ = Math.round((z1 - z0) / 0.5);
  const s = [0];
  for (let j = 1; j < NJ; j++) s.push(s[j - 1] + Math.hypot(PROF[j][0] - PROF[j - 1][0], PROF[j][1] - PROF[j - 1][1]));
  const nv = (NZ + 1) * NJ;
  const pos = new Float32Array(nv * 3), uv = new Float32Array(nv * 2), col = new Float32Array(nv * 3), base = new Float32Array(nv), zs = new Float32Array(nv), xs = new Float32Array(nv);
  for (let i = 0; i <= NZ; i++) {
    const z = z0 + ((z1 - z0) * i) / NZ, tp = taper(z);
    for (let j = 0; j < NJ; j++) {
      const v = i * NJ + j;
      const y = PROF[j][1] * tp;
      pos.set([xc(z) + PROF[j][0], y + 0.004, z], v * 3);
      uv.set([s[j], z], v * 2);
      base[v] = y;
      zs[v] = z;
      xs[v] = PROF[j][0];
      // Grass patches on the slopes, a bare path on the crest.
      const crest = Math.abs(PROF[j][0]) < 1.1 ? 0.35 : 1;
      const gr = clamp01(0.55 + 0.6 * Math.sin(z * 0.37 + j * 1.7) * Math.sin(z * 0.13 + j * 0.6 + 1.0)) * crest;
      col.set([lerp(1, 0.5, gr), lerp(1, 0.78, gr), lerp(1, 0.32, gr)], v * 3);
    }
  }
  const idx = [];
  for (let i = 0; i < NZ; i++)
    for (let j = 0; j < NJ - 1; j++) {
      const a = i * NJ + j, b = (i + 1) * NJ + j;
      idx.push(a, b, a + 1, a + 1, b, b + 1);
    }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  geo.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
  geo.setAttribute("color", new THREE.BufferAttribute(col, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  const m = mesh(geo, M.earth);
  m.frustumCulled = false;
  scene.add(m);
  return {
    mesh: m,
    /** Deform: fn(z, x, y0) → y (x across the bund, y0 its built height there). */
    deform(fn) {
      for (let v = 0; v < nv; v++) pos[v * 3 + 1] = fn(zs[v], xs[v], base[v]) + 0.004;
      geo.attributes.position.needsUpdate = true;
      geo.computeVertexNormals();
    },
  };
}

// ───────────── trees ─────────────
/** One palmyra fan leaf: a pleated fan (arc radians) in the local x-z plane, petiole end at the origin, +x out. */
function fanGeo(RL, arc, sd) {
  const NA = 31, NR = 5, pos = [], uv = [], idx = [];
  for (let a = 0; a < NA; a++) {
    const fa = a / (NA - 1), al = (fa - 0.5) * arc;
    const ridge = a % 2 === 0;
    for (let r = 0; r <= NR; r++) {
      const fr = r / NR;
      const rr = lerp(0.04, (ridge ? 1 : 0.8) * RL * (0.93 + 0.14 * hash(a, sd)), fr);
      const pleat = (ridge ? 1 : -1) * 0.06 * fr * RL;
      const droop = -0.28 * fr * fr * RL * (0.5 + 0.5 * Math.abs(Math.sin(al)));
      pos.push(Math.cos(al) * rr, pleat + droop, Math.sin(al) * rr);
      uv.push(fa, fr);
    }
  }
  for (let a = 0; a < NA - 1; a++)
    for (let r = 0; r < NR; r++) {
      const p = a * (NR + 1) + r, q = (a + 1) * (NR + 1) + r;
      idx.push(p, q, p + 1, p + 1, q, q + 1);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}
const UP = new V3(0, 1, 0);
/** Point the fan along d (its petiole direction) at P, rolled round d. */
function placeFan(g, d, P, roll) {
  const s = Math.abs(d.y) > 0.97 ? new V3(1, 0, 0) : new V3().crossVectors(d, UP).normalize();
  const y = new V3().crossVectors(s, d).normalize();
  const m = new THREE.Matrix4().makeBasis(d, y, s);
  m.premultiply(new THREE.Matrix4().makeRotationAxis(d, roll));
  m.setPosition(P);
  return g.applyMatrix4(m);
}
function stalkGeo(d, L, r0 = 0.045, r1 = 0.025) {
  const g = new THREE.CylinderGeometry(r1, r0, L, 5, 1);
  g.translate(0, L / 2, 0);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, d));
  return g;
}
const dirOf = (el, az) => new V3(Math.cos(el) * Math.cos(az), Math.sin(el), Math.cos(el) * Math.sin(az));
/** A palmyra crown (origin = trunk top): ~28 fan leaves on stiff petioles, a few dry hanging leaves, fruit. */
function crownGeo(seed) {
  return cached(`crown${seed}`, () => {
    const leaves = [], stalks = [], dead = [], fruit = [];
    const N = 28, h = (i, k) => hash(i, seed * 13 + k);
    for (let i = 0; i < N; i++) {
      const u = i / (N - 1);
      const el = lerp(1.25, -0.42, Math.pow(u, 0.85)) + (h(i, 1) - 0.5) * 0.16;
      const az = i * 2.39996 + seed * 1.3 + (h(i, 2) - 0.5) * 0.3;
      const d = dirOf(el, az);
      const L = 1.1 + h(i, 3) * 0.45;
      stalks.push(stalkGeo(d, L));
      leaves.push(placeFan(fanGeo(1.0 + h(i, 4) * 0.3, 4.0, i + seed * 50), d, d.clone().multiplyScalar(L), (h(i, 5) - 0.5) * 0.9));
    }
    for (let i = 0; i < 7; i++) {
      const d = dirOf(-1.2 - h(i, 6) * 0.25, i * 0.9 + seed);
      const L = 0.5;
      stalks.push(stalkGeo(d, L, 0.04, 0.025));
      dead.push(placeFan(fanGeo(0.85, 1.5, i + 300), d, d.clone().multiplyScalar(L), (h(i, 7) - 0.5) * 0.6));
    }
    for (let j = 0; j < 3; j++) {
      const c = dirOf(-0.3, j * 2.1 + seed).multiplyScalar(0.5).add(new V3(0, -0.3, 0));
      for (let i = 0; i < 8; i++) {
        const s = new THREE.SphereGeometry(0.075, 10, 8);
        s.translate(c.x + (h(i + j * 9, 8) - 0.5) * 0.25, c.y - h(i + j * 9, 9) * 0.25, c.z + (h(i + j * 9, 10) - 0.5) * 0.25);
        fruit.push(s);
      }
    }
    return { leaves: mergeGeos(leaves), stalks: mergeGeos(stalks), dead: mergeGeos(dead), fruit: mergeGeos(fruit) };
  });
}
/** A straight palmyra trunk H m tall (base flare, uv v in metres). */
function trunkGeo(H) {
  return cached(`trunk${H.toFixed(1)}`, () => {
    const g = new THREE.CylinderGeometry(0.22, 0.29, H, 14, Math.ceil(H / 0.5), false);
    g.translate(0, H / 2, 0);
    const p = g.attributes.position, uv = g.attributes.uv;
    for (let i = 0; i < p.count; i++) {
      const y = p.getY(i);
      const f = (1 + 0.5 * Math.exp(-y / 0.4)) * (1 + 0.05 * Math.sin((Math.PI * y) / H));
      p.setX(i, p.getX(i) * f);
      p.setZ(i, p.getZ(i) * f);
      uv.setY(i, y);
    }
    g.translate(0, -0.25, 0);
    g.computeVertexNormals();
    return g;
  });
}
/** A palmyra palm with its base at (x, y, z). Returns its group (scale it to grow it). */
function palmyra(parent, x, y, z, Ht, seed = 0, rot = 0) {
  const M = mats();
  const g = new THREE.Group();
  g.add(mesh(trunkGeo(Ht), M.trunk));
  const col = mesh(cached("collar", () => new THREE.CylinderGeometry(0.3, 0.25, 0.9, 12)), M.collar);
  col.position.y = Ht - 0.55;
  g.add(col);
  const cr = crownGeo(seed % 3);
  const top = new THREE.Group();
  top.position.y = Ht - 0.25;
  top.add(mesh(cr.leaves, M.fan), mesh(cr.stalks, M.petiole), mesh(cr.dead, M.dead), mesh(cr.fruit, M.fruit, false));
  g.add(top);
  g.position.set(x, y, z);
  g.rotation.y = rot;
  parent.add(g);
  return g;
}

/** A coconut palm (shared geometry, from 37/47): curved trunk, feather fronds. */
let PALMG = null;
function coconut(parent, x, y, z, h = 9, rot = 0) {
  const M = mats();
  if (!PALMG) {
    const tr = new THREE.CylinderGeometry(0.17, 0.26, 11, 12, 8);
    const p = tr.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const yy = p.getY(i) + 5.5;
      p.setX(i, p.getX(i) + 0.012 * yy * yy);
    }
    tr.translate(0, 5.5, 0);
    tr.computeVertexNormals();
    const L = 4.6, N = 10, pos = [], uv = [], idx = [];
    for (let i = 0; i <= N; i++) {
      const u = i / N, w = 0.6 * Math.pow(Math.sin(Math.PI * Math.min(0.98, u * 0.9 + 0.08)), 0.7);
      const xx = u * L, yy = 0.9 * u - 2.4 * u * u;
      pos.push(xx, yy, -w, xx, yy + 0.12 * w, 0, xx, yy, w);
      uv.push(0, u, 0.5, u, 1, u);
      if (i < N) {
        const a = i * 3;
        idx.push(a, a + 3, a + 1, a + 1, a + 3, a + 4, a + 1, a + 4, a + 2, a + 2, a + 4, a + 5);
      }
    }
    const fr = new THREE.BufferGeometry();
    fr.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    fr.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
    fr.setIndex(idx);
    fr.computeVertexNormals();
    PALMG = { tr, fr };
  }
  const g = new THREE.Group();
  g.add(mesh(PALMG.tr, M.coco));
  const top = new V3(0.012 * 121, 11, 0);
  for (let j = 0; j < 12; j++) {
    const f = mesh(PALMG.fr, M.frond);
    f.position.copy(top);
    f.rotation.set(0, (j / 12) * Math.PI * 2 + hash(j, 3) * 0.4, (hash(j, 5) - 0.5) * 0.4, "YXZ");
    g.add(f);
  }
  g.scale.setScalar(h / 11);
  g.position.set(x, y, z);
  g.rotation.y = rot;
  parent.add(g);
  return g;
}

/** A mango tree (~8 m): short trunk, three limbs, a dense round leafy crown of lumpy blobs. */
function mangoGeo() {
  return cached("mango", () => {
    const blobs = [[0, 5.0, 0, 2.2], [1.6, 4.4, 0.5, 1.7], [-1.5, 4.5, -0.4, 1.8], [0.4, 4.3, -1.6, 1.7], [-0.5, 4.2, 1.6, 1.7], [0.2, 6.2, 0.2, 1.6], [1.2, 5.7, -0.9, 1.4], [-1.1, 5.8, 0.9, 1.4]];
    const parts = blobs.map(([x, y, z, r], b) => {
      const s = new THREE.SphereGeometry(r, 22, 16);
      const p = s.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const vx = p.getX(i), vy = p.getY(i), vz = p.getZ(i);
        const n = 1 + 0.1 * Math.sin(vx * 3.1 + b) * Math.sin(vy * 2.7 + 1.3) + 0.07 * Math.sin(vz * 4.3 + vx * 1.7 + b * 2);
        p.setXYZ(i, x + vx * n, y + vy * n * 0.85, z + vz * n);
      }
      s.computeVertexNormals();
      return s;
    });
    const canopy = worldUV(mergeGeos(parts));
    const wood = [];
    const t = new THREE.CylinderGeometry(0.24, 0.34, 3.2, 10);
    t.translate(0, 1.6, 0);
    wood.push(t);
    for (const [ax, az] of [[0.8, 0.2], [-0.7, -0.3], [0.1, -0.8]]) {
      const d = new V3(ax, 1.4, az).normalize();
      wood.push(stalkGeo(d, 1.9, 0.2, 0.12).translate(0, 2.9, 0));
    }
    return { canopy, wood: mergeGeos(wood) };
  });
}
function mango(parent, x, y, z, s = 1, rot = 0) {
  const M = mats();
  const G = mangoGeo();
  const g = new THREE.Group();
  g.add(mesh(G.wood, M.bark), mesh(G.canopy, M.canopy));
  g.scale.setScalar(s);
  g.position.set(x, y, z);
  g.rotation.y = rot;
  parent.add(g);
  return g;
}

// ───────────── the set ─────────────
/** Palm stations on the crest (z), every ~5 m. */
const ROW = [];
for (let i = 0; i < 25; i++) ROW.push({ z: 60 - i * 5 + (hash(i, 91) - 0.5) * 0.8, h: 8.6 + hash(i, 92) * 2.2, seed: i % 3, rot: hash(i, 93) * 6.28 });
const ROW_CUT = ROW.filter((p) => p.z < -2.5).map((p) => p);
ROW_CUT.unshift({ z: -0.62, h: 7.6, seed: 1, rot: 0.7 }); // the front palm (roots on the section) a little younger

/**
 * Sky, ground (fields with earth ridges), the bund, the tank water (with a section face when cut), palms on
 * the crest, a far shore with trees. opts: hdri, cut, sunFrom, target, box, palms (list of ROW items), lvl.
 */
function tankSet(scene, { hdri = SUNNY, cut = false, sunFrom = [-0.7, 1], target = [0, 2, -3], box = 16, palms = [], lvl = 2.0, exposure = 1 } = {}) {
  const M = mats();
  realSky(scene, { hdri, sunFrom, target, box, fog: 0.006, exposure });
  const Z1 = cut ? 0 : 100;
  if (!cut) ground(scene, "leafy_grass", { tile: 2.5, color: 0xb4c47a, size: 280, fade: [50, 125] });
  else {
    const tmp = ground(scene, "leafy_grass", { tile: 2.5, color: 0xb4c47a, fade: [50, 125] });
    scene.remove(tmp);
    const s = new THREE.Shape();
    s.moveTo(-130, 0);
    s.lineTo(130, 0);
    s.lineTo(130, -130);
    s.lineTo(-130, -130);
    s.closePath();
    const bg = new THREE.ExtrudeGeometry(s, { depth: HD, bevelEnabled: false });
    bg.rotateX(Math.PI / 2); // shape y → world z (≤ 0), extrusion → down
    const block = mesh(worldUV(bg), [tmp.material, M.cut]);
    scene.add(block);
    const fl = ground(scene, "brown_mud_dry", { y: -HD, tile: 2.2, color: 0x9c8068, size: 260, fade: [35, 90] });
    fl.position.z = 130;
  }
  // Paddy field ridges (varappu) on the field side.
  for (const x of [10, 17, 24, 31, 38]) rbox(0.7, 0.2, cut ? 100 : 200, M.ridge, x, 0.02, cut ? -50 : 0, scene, { bevel: 0.09, uvShift: [x * 0.3, 0] });
  for (const z of cut ? [-7, -19, -31, -43] : [-31, -19, -7, 5, 17, 29]) rbox(36, 0.18, 0.7, M.ridge, 26, 0.01, z, scene, { bevel: 0.08, uvShift: [0, z * 0.2] });
  // The bund (and its section cap).
  const bund = bundGrid(scene, -100, Z1);
  if (cut) {
    const sh = new THREE.Shape(PROF.map(([x, y]) => new V2(x, y + 0.004)));
    const cap = mesh(new THREE.ShapeGeometry(sh), M.cut, false);
    cap.receiveShadow = true;
    cap.position.z = 0.002;
    scene.add(cap);
  }
  // Tank water: its field-side edge follows the bund's centre line 1.6 m on the water side (inside the bund).
  const W0 = water(scene, { y: lvl, color: 0x1f4f52, tile: 1.6, wave: 0.22, fade: [55, 135] });
  {
    // (its far shore at x = -78: land with trees beyond)
    const pts = [new V2(-78, 100)];
    for (let z = -100; z <= Z1 + 0.001; z += 2) pts.push(new V2(Math.max(-77, xc(z) - 1.6 + (Math.abs(z) > 80 ? -6 * sstep(80, 100, Math.abs(z)) : 0)), -Math.min(z, Z1 - 0.01)));
    pts.push(new V2(-78, -(Z1 - 0.01)));
    const sg = new THREE.ShapeGeometry(new THREE.Shape(pts));
    sg.rotateX(-Math.PI / 2);
    W0.mesh.geometry.dispose();
    W0.mesh.geometry = worldUV(sg);
  }
  // The water's section face (cut only), updated with the level.
  let sec = null;
  if (cut) {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(12), 3));
    g.setAttribute("normal", new THREE.BufferAttribute(new Float32Array([0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1]), 3));
    g.setIndex([0, 2, 1, 2, 3, 1]);
    sec = mesh(g, M.waterCut, false);
    sec.frustumCulled = false;
    sec.renderOrder = 2;
    scene.add(sec);
  }
  const setLevel = (l) => {
    W0.mesh.visible = l > 0.01;
    W0.mesh.position.y = l;
    if (sec) {
      const p = sec.geometry.attributes.position;
      const xi = slopeX(Math.max(0, l), -1);
      [[-60, l], [xi, l], [-60, 0.002], [-4.7, 0.002]].forEach(([x, y], i) => p.setXYZ(i, x, y, 0.004));
      p.needsUpdate = true;
      sec.visible = l > 0.02;
    }
  };
  setLevel(lvl);
  // Palms on the crest.
  const pg = palms.map((p) => palmyra(scene, xc(p.z), BH * taper(p.z) - 0.04, p.z, p.h, p.seed, p.rot));
  // Far shore across the tank and a few trees beyond the fields.
  for (let i = 0; i < 14; i++) {
    const z = -90 + i * 13 + (hash(i, 71) - 0.5) * 6;
    if (cut && z > -5) continue;
    const x = -85 - hash(i, 72) * 15;
    if (i % 3 === 1) mango(scene, x, 0, z, 1.1 + hash(i, 73) * 0.3, hash(i, 74) * 6);
    else coconut(scene, x, 0, z, 10 + hash(i, 75) * 4, hash(i, 76) * 6);
  }
  for (const [x, z, h] of [[46, -40, 11], [52, -22, 12], [48, 10, 10], [55, 28, 12], [44, -60, 11]]) if (!cut || z < -5) coconut(scene, x, 0, z, h, x);
  return {
    bund, palms: pg, setLevel,
    update(t) {
      W0.update(t);
    },
  };
}

/** Rain: thin falling streaks around (cx, cz). Returns go(t, amount 0–1). */
function rainFx(scene, cx, cz, sx = 28, sz = 28, n = 320) {
  const m = dots(scene, n, mats().rain, 0.012, 4);
  m.castShadow = false;
  return (t, a) => {
    for (let i = 0; i < n; i++) {
      const on = hash(i, 41) < a;
      const u = fract(t * (1.2 + hash(i, 42) * 0.5) + hash(i, 43));
      setDot(m, i, cx + (hash(i, 44) - 0.5) * sx, 15 - u * 15.5, cz + (hash(i, 45) - 0.5) * sz, on ? 1 : 1e-4, on ? 42 : 1e-4, on ? 1 : 1e-4);
    }
    m.instanceMatrix.needsUpdate = true;
  };
}

// ───────────── roots on the section face ─────────────
const RZ = 0.016; // just in front of the cut face
/** The front palm's fibrous roots, flat on the cut face: fanning down through the bund into the ground. */
function rootCurves() {
  return cached("roots", () => {
    const out = [];
    const top = BH - 0.06;
    const lim = (x, y) => {
      const m = y > 0.05 ? slopeX(y, x >= 0 ? 1 : -1) * (x >= 0 ? 1 : -1) - 0.2 : 3.4;
      return Math.max(-m, Math.min(m, x));
    };
    const N = 52;
    for (let i = 0; i < N; i++) {
      const f = (i + 0.5) / N;
      const th = lerp(-1.1, 1.1, f) + (hash(i, 61) - 0.5) * 0.18;
      const tn = Math.sin(th);
      // A third stay shallow in the bund, the rest go down into the ground (palmyra roots go deep).
      const deep = hash(i, 60) < 0.33 ? 0.5 + hash(i, 62) * 0.9 : -0.3 - hash(i, 62) * 1.9;
      const x0 = (hash(i, 63) - 0.5) * 0.4;
      const spread = 1.6 + hash(i, 59) * 1.2;
      const pts = [];
      for (let kk = 0; kk <= 8; kk++) {
        const s = kk / 8;
        const y = lerp(top, deep, Math.pow(s, 0.9));
        const wig = 0.13 * Math.sin(s * 8 + i * 1.7) * s + 0.06 * Math.sin(s * 19 + i * 0.9) * s;
        const x = x0 + tn * spread * Math.pow(s, 0.75) + wig;
        pts.push(new V3(lim(x, y), y, RZ));
      }
      out.push({ pts, r: 0.022 + hash(i, 69) * 0.016 });
    }
    // Side roots running out under the crest and down the slopes.
    for (let i = 0; i < 12; i++) {
      const s = i % 2 ? 1 : -1;
      const y0 = top - 0.1 - hash(i, 71) * 0.25;
      const reach = 1.2 + hash(i, 72) * 1.0;
      const pts = [new V3(s * 0.08, y0, RZ), new V3(s * reach * 0.4, y0 - 0.12 - hash(i, 73) * 0.1, RZ), new V3(s * reach * 0.75, y0 - 0.45 - hash(i, 74) * 0.2, RZ), new V3(s * reach, y0 - 1.0 - hash(i, 75) * 0.3, RZ)];
      pts.forEach((p) => (p.x = lim(p.x, p.y)));
      out.push({ pts, r: 0.02 + hash(i, 76) * 0.01 });
    }
    // Fine rootlets off the main roots.
    for (let i = 0; i < 110; i++) {
      const m = out[(i * 7) % N].pts;
      const p = new THREE.CatmullRomCurve3(m).getPoint(0.2 + hash(i, 81) * 0.75);
      const s = hash(i, 82) > 0.5 ? 1 : -1;
      const l = 0.2 + hash(i, 83) * 0.4;
      const pts = [p.clone(), new V3(p.x + s * l * 0.45, p.y - l * 0.15 + 0.04 * Math.sin(i), RZ), new V3(p.x + s * l * 0.8, p.y - l * 0.45, RZ), new V3(p.x + s * l, p.y - l * 0.85, RZ)];
      pts.forEach((q) => (q.x = lim(q.x, q.y)));
      out.push({ pts, r: 0.009 + hash(i, 84) * 0.004 });
    }
    const TS = 28, RS = 5;
    return out.map(({ pts, r }) => ({ geo: new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), TS, r, RS, false), TS, RS }));
  });
}
/** The roots in a scene (own material: its colour is animated). grow(u 0–1), tint(0–1 lighter). */
function rootSet(scene) {
  const mat = pbr("bark_brown_02", { repeat: [1, 10], color: 0x7a5434 });
  const ms = rootCurves().map(({ geo }) => {
    const m = mesh(geo, mat, false);
    m.receiveShadow = true;
    scene.add(m);
    return m;
  });
  const c0 = new THREE.Color(0x7a5434), c1 = new THREE.Color(0xf6dca8);
  return {
    grow(u) {
      ms.forEach((m, i) => {
        const v = clamp01(u * 1.5 - (i / ms.length) * 0.5);
        const segs = Math.round(ease(v) * 28);
        m.visible = segs > 0;
        m.geometry.setDrawRange(0, segs * 5 * 6);
      });
    },
    tint(a) {
      mat.color.copy(c0).lerp(c1, a);
    },
  };
}

// ───────────── 1 + 16. Hook / outro: the cut bund, palms in a row, the roots in the section ─────────────
function hero(c, tl, mode) {
  const scene = new THREE.Scene();
  const S = tankSet(scene, { cut: true, palms: ROW_CUT, lvl: 2.0, target: [0, 3, -12], box: 22, sunFrom: [-0.8, 1] });
  const R = rootSet(scene);
  // Wide first (the whole row under the hook question), then down to the section with its roots.
  // The outro runs it backwards (section → wide), so the last frame is the first frame: a clean loop.
  const WIDE = { p: [12, 7, 38], l: [-2.2, 5.0, -6] }, MID = { p: [11.4, 6.9, 36.5], l: [-2.1, 4.8, -5.6] }, NEAR = { p: [7, 6.5, 22], l: [-0.4, 1.4, -2] };
  const keys =
    mode === "end"
      ? [{ t: c.s(0) - 0.35, ...NEAR }, { t: tl.duration - 0.9, ...MID }, { t: tl.duration, ...WIDE }]
      : [{ t: 0, ...WIDE }, { t: 0.9, ...MID }, { t: c.e(0) + 0.3, ...NEAR }];
  const RC = new V3(0, 0.9, 0), RE = new V3(2.5, 0.9, 0);
  return {
    scene,
    update(t) {
      glide(keys, t, 40);
      S.update(t);
      R.grow(1);
      R.tint(0.25);
      const a = mode === "end" ? win(t, c.s(0) - 0.2, at(c, 0, 0.45), 0.25, 0.3) : win(t, at(c, 0, 0.62), c.e(0) + 0.8, 0.3, 0.3);
      if (a < 0.003) return;
      ui.draw.push((X) => {
        const p = screen(RC), q = screen(RE);
        const rx = Math.abs(q.x - p.x) + 30;
        redRing(X, p, rx, rx * 0.95, a);
      });
    },
  };
}

// ───────────── 2. Why: mango? coconut? only palmyra? ─────────────
function whyScene(c) {
  const scene = new THREE.Scene();
  const S = tankSet(scene, { cut: false, lvl: 1.9, target: [0, 4, 0], box: 14, sunFrom: [0.9, 0.8] });
  const ZM = 5.2, ZP = -5.2;
  mango(scene, xc(ZM), BH - 0.05, ZM, 0.9, 0.4);
  const cg = coconut(scene, xc(0) - 0.3, BH - 0.05, 0, 9.5, 0.4);
  palmyra(scene, xc(ZP), BH - 0.05, ZP, 9.4, 2, 1.1);
  scene.updateMatrixWorld(true);
  const PM = new V3(xc(ZM), BH + 4.7, ZM), PC = cg.localToWorld(new V3(0.012 * 121, 10.2, 0)), PP = new V3(xc(ZP), BH + 9.0, ZP);
  const keys = [
    { t: c.s(0) - 0.4, p: [48, 8.2, 1.5], l: [0, 6.8, -0.4] },
    { t: c.e(0) + 0.4, p: [45, 8, 1.4], l: [0, 6.8, -0.4] },
  ];
  return {
    scene,
    update(t) {
      glide(keys, t, 40);
      S.update(t);
      const aM = win(t, at(c, 0, 0.02), c.e(0) + 0.4, 0.25, 0.2), aC = win(t, at(c, 0, 0.24), c.e(0) + 0.4, 0.25, 0.2), aP = win(t, at(c, 0, 0.52), c.e(0) + 0.4, 0.25, 0.2);
      ui.label("m", "மாமரம்", PM.clone().add(new V3(0, 2.6, 0)), aM, "");
      ui.label("c", "தென்னை", PC.clone().add(new V3(0, 1.6, 0)), aC, "cool");
      ui.label("p", "பனை", PP.clone().add(new V3(0, 1.8, 0)), aP, "good");
      ui.draw.push((X) => {
        const pm = screen(PM), pc = screen(PC), pp = screen(PP);
        cross(X, pm.x, pm.y + 40, 120, win(t, at(c, 0, 0.14), c.e(0) + 0.4, 0.2, 0.2));
        cross(X, pc.x, pc.y + 60, 120, win(t, at(c, 0, 0.36), c.e(0) + 0.4, 0.2, 0.2));
        bigText(X, "?", pp.x, pp.y + 120, '170px "Pop"', "#ffd23c", win(t, at(c, 0, 0.66), c.e(0) + 0.4, 0.25, 0.2));
      });
    },
  };
}

// ───────────── 4. Build: heap earth into a bund; rain water stays behind it ─────────────
function buildScene(c) {
  const scene = new THREE.Scene();
  const S = tankSet(scene, { cut: false, lvl: 0, target: [0, 1, 0], box: 14, sunFrom: [0.9, 0.8] });
  const rain = rainFx(scene, 0, 0, 30, 30, 200);
  const tB0 = at(c, 0, 0.02), tB1 = at(c, 0, 0.5), tW0 = at(c, 0, 0.5), tW1 = c.e(0) + 0.3;
  const keys = [
    { t: c.s(0) - 0.45, p: [19, 16, 32], l: [-3, 1.8, -8] },
    { t: c.e(0) + 0.4, p: [17.5, 14.5, 29], l: [-3, 1.8, -8] },
  ];
  return {
    scene,
    update(t) {
      glide(keys, t, 38);
      S.update(t);
      // The bund heaps up as a wave from the far end to the near end.
      const p = clamp01((t - tB0) / (tB1 - tB0));
      S.bund.deform((z, x, y0) => y0 * ease(clamp01((p - clamp01((40 - z) / 80) * 0.45) / 0.55)));
      const lv = lerp(-0.2, 1.45, k(t, tW0, tW1));
      S.setLevel(lv);
      rain(t, 0.6 * win(t, at(c, 0, 0.45), c.e(0) + 1.2, 0.3, 0.3));
      ui.label("b", "மண் கரை", new V3(xc(4), BH + 0.1, 4), win(t, at(c, 0, 0.28), c.e(0) + 0.4, 0.3, 0.2), "");
      ui.label("w", "மழைத்தண்ணி", new V3(-14, Math.max(0, lv), -22), win(t, at(c, 0, 0.66), c.e(0) + 0.4, 0.3, 0.2), "cool");
      ui.draw.push((X) => tick(X, 820, 330, 120, win(t, at(c, 0, 0.86), c.e(0) + 0.4, 0.2, 0.2)));
    },
  };
}

// ───────────── 5–7. Breach: big rain, the tank fills; the water pushes, rain eats the earth; the bund breaks ─────────────
function breachScene(c) {
  const M = mats();
  const scene = new THREE.Scene();
  const S = tankSet(scene, { hdri: GREY, cut: false, lvl: 1.3, target: [1.5, 1, 0], box: 14, sunFrom: [0.9, 0.8] });
  const rain = rainFx(scene, 4, 1, 32, 30, 340);
  // The gush through the breach: a ribbon (x samples × 3 across), rebuilt from the level and the notch.
  const NS = 34;
  const gpos = new Float32Array((NS + 1) * 3 * 3), guv = new Float32Array((NS + 1) * 3 * 2), gidx = [];
  for (let i = 0; i < NS; i++)
    for (let j = 0; j < 2; j++) {
      const a = i * 3 + j, b = (i + 1) * 3 + j;
      gidx.push(a, a + 1, b, a + 1, b + 1, b);
    }
  const gg = new THREE.BufferGeometry();
  gg.setAttribute("position", new THREE.BufferAttribute(gpos, 3));
  gg.setAttribute("uv", new THREE.BufferAttribute(guv, 2));
  gg.setIndex(gidx);
  // Muddy water with the kit's moving ripples (uv in metres: u across, v along the flow).
  const GW = water(scene, { y: 0, color: 0x5c4630, tile: 0.8, speed: 0.45, wave: 0.38, rough: 0.08, fade: null });
  GW.material.side = THREE.DoubleSide;
  GW.material.color.set(0x4a3420);
  GW.material.clearcoat = 0.2;
  GW.material.specularIntensity = 0.3;
  GW.material.roughness = 0.28;
  GW.mesh.geometry.dispose();
  GW.mesh.geometry = gg;
  const gush = GW.mesh;
  gush.frustumCulled = false;
  gush.receiveShadow = false;
  // The flood over the fields: shallow muddy water, a half disc growing from the breach.
  const FL = water(scene, { y: 0.07, color: 0x5e4a34, tile: 0.08, wave: 0.12, opacity: 0.9, fade: [55, 135] });
  FL.mesh.geometry.dispose();
  FL.mesh.geometry = worldUV(new THREE.CircleGeometry(1, 48, -Math.PI / 2, Math.PI).rotateX(-Math.PI / 2));
  FL.material.clearcoat = 0.15;
  FL.material.specularIntensity = 0.35;
  FL.material.roughness = 0.3;
  // Mud washing down the field-side slope (line 6) and earth tumbling in the gush (line 7).
  const mud = dots(scene, 60, M.mud, 0.1, 6);
  mud.castShadow = false;
  const spray = sprites(scene, 14, { color: 0xc8b8a0 });
  const notch = (z) => Math.exp(-Math.pow(z / 1.9, 4));
  const tL0 = c.s(0) - 0.2, tL1 = c.e(0);
  const tE0 = at(c, 1, 0.45), tE1 = c.e(1);
  const tB0 = c.s(2) - 0.15, tB1 = at(c, 2, 0.36);
  const tG = at(c, 2, 0.12); // the pour cue
  const tF0 = at(c, 2, 0.2), tF1 = c.e(2) + 0.4;
  const keys = [
    { t: c.s(0) - 0.45, p: [30, 15, 7], l: [-2, 1.2, -1] },
    { t: c.e(0), p: [28, 13.5, 6.5], l: [-1, 1.0, -1] },
    { t: at(c, 1, 0.6), p: [24, 11, 5.5], l: [0, 1.0, -0.8] },
    { t: c.e(1), p: [24, 11, 5.5], l: [0.3, 1.0, -0.8] },
    { t: at(c, 2, 0.45), p: [29, 14, 6], l: [3, 0.2, -1] },
    { t: c.e(2) + 0.4, p: [32, 15.5, 6], l: [3.5, 0, -1] },
  ];
  const pv = new V3();
  return {
    scene,
    update(t) {
      glide(keys, t, 38);
      S.update(t);
      const erode = k(t, tE0, tE1), b = k(t, tB0, tB1);
      const dig = 0.12 * erode + 0.76 * b;
      S.bund.deform((z, x, y0) => y0 * (1 - dig * notch(z) * (0.6 + 0.4 * sstep(-3, 2, x))) - (x > 1 ? 0.07 * erode * Math.exp(-Math.pow(z / 6, 2)) : 0));
      const lvl = lerp(1.3, 2.28, k(t, tL0, tL1)) + 0.08 * k(t, c.s(1), at(c, 1, 0.5)) - 0.5 * k(t, tB1, c.e(2) + 0.6);
      S.setLevel(lvl);
      rain(t, 0.9 - 0.35 * k(t, c.s(2), c.e(2)));
      // The gush.
      const gu = k(t, tG, tG + 0.45);
      gush.visible = gu > 0.01;
      if (gush.visible) {
        const crv = new THREE.CatmullRomCurve3([
          new V3(-3.6, lvl + 0.01, 0), new V3(-2.0, lerp(lvl, 0.6, 0.45), 0), new V3(-0.6, BH * (1 - dig) + 0.16, 0),
          new V3(1.4, profY(1.4) * (1 - dig) + 0.14, 0), new V3(3.2, profY(3.2) * (1 - dig) + 0.12, 0), new V3(5.0, 0.1, 0), new V3(5.2 + 4.5 * gu, 0.09, 0),
        ]);
        let arcL = 0;
        const prev = new V3();
        for (let i = 0; i <= NS; i++) {
          const q = crv.getPoint(i / NS);
          if (i) arcL += q.distanceTo(prev);
          prev.copy(q);
          const hw = lerp(1.25, 2.4, sstep(-0.5, 5, q.x)) * Math.min(1, gu * 1.4);
          for (let j = 0; j < 3; j++) {
            const v = (i * 3 + j) * 3;
            gpos[v] = q.x;
            gpos[v + 1] = q.y + (j === 1 ? 0.06 : 0);
            gpos[v + 2] = (j - 1) * hw;
            guv[(i * 3 + j) * 2] = (j - 1) * hw;
            guv[(i * 3 + j) * 2 + 1] = arcL - t * 2.2; // the ripples run down the flow
          }
        }
        gg.attributes.position.needsUpdate = true;
        gg.attributes.uv.needsUpdate = true;
        gg.computeVertexNormals();
        GW.update(t);
      }
      // The flood.
      const f = k(t, tF0, tF1);
      FL.mesh.visible = f > 0.01;
      FL.mesh.position.set(4.6, 0.07, 0);
      FL.mesh.scale.set(0.5 + 13 * f, 1, 0.5 + 11 * f);
      FL.update(t);
      // Mud trickling down the outer slope (line 6), clods in the gush (line 7).
      for (let i = 0; i < 60; i++) {
        let on = false;
        if (i < 36) {
          const u = fract(t * (0.45 + hash(i, 2) * 0.3) + hash(i, 1));
          const z = (hash(i, 3) - 0.5) * 9;
          const x = lerp(1.2, 4.6, u);
          on = t > tE0 - 0.1 && t < tB0 + 0.4;
          setDot(mud, i, x, profY(x) * (1 - dig * notch(z)) + 0.04, z, on ? 0.8 + hash(i, 4) * 0.5 : 1e-4);
        } else {
          const u = fract(t * (0.9 + hash(i, 2) * 0.4) + hash(i, 1));
          on = gu > 0.3;
          const x = lerp(-1, 7, u);
          setDot(mud, i, x, profY(x) * (1 - dig) + 0.2 + Math.sin(u * 9 + i) * 0.05, (hash(i, 3) - 0.5) * 2.2, on ? 1.2 + hash(i, 4) : 1e-4);
        }
      }
      mud.instanceMatrix.needsUpdate = true;
      spray.forEach((s, i) => {
        const u = fract(t * 0.8 + hash(i, 5));
        setSprite(s, 4.8 + u * 1.6, 0.2 + u * 0.7, (hash(i, 6) - 0.5) * 3, 0.8 + u * 1.2, gu * 0.45 * Math.sin(u * Math.PI));
      });
      // Labels, arrows.
      ui.label("full", "ஏரி முழுக்க தண்ணி", new V3(-14, lvl, -2), win(t, at(c, 0, 0.45), c.e(0) + 0.3, 0.3, 0.2), "cool");
      const aP = win(t, c.s(1) + 0.1, at(c, 1, 0.55), 0.25, 0.2);
      ui.label("push", "தண்ணி தள்ளுது", new V3(-12, lvl, 0), aP, "cool");
      ui.label("eat", "மண் கரையுது", new V3(3.0, profY(3.0) + 0.1, 0), win(t, at(c, 1, 0.58), c.e(1) + 0.2, 0.25, 0.2), "hot");
      ui.label("br", "கரை உடைஞ்சுது!", new V3(0, 1.2, -2.6), win(t, at(c, 2, 0.2), c.e(2) + 0.4, 0.25, 0.2), "hot");
      ui.label("fl", "வயல்ல தண்ணி", new V3(9, 0.2, -5), win(t, at(c, 2, 0.55), c.e(2) + 0.4, 0.25, 0.2), "cool");
      ui.draw.push((X) => {
        if (aP > 0.003)
          for (const z of [-4.5, 0, 4.5]) {
            const nudge = 0.25 * Math.sin(t * 3 + z);
            const p = screen(pv.set(-7.2 + nudge, lvl + 0.15, z)), q = screen(pv.set(slopeX(lvl, -1) - 0.2, lvl + 0.15, z));
            arrow(X, p.x, p.y, Math.atan2(q.y - p.y, q.x - p.x), Math.max(90, Math.hypot(q.x - p.x, q.y - p.y)), aP, "#ff8a1f", 26);
          }
        cross(X, 540, 360, 140, win(t, at(c, 2, 0.4), c.e(2) + 0.4, 0.15, 0.2));
      });
    },
  };
}

// ───────────── 8. Plant: palmyras along the crest, one after another ─────────────
function plantScene(c) {
  const scene = new THREE.Scene();
  const S = tankSet(scene, { cut: false, palms: ROW, lvl: 1.9, target: [0, 4, -4], box: 20, sunFrom: [0.9, 0.8] });
  const g0 = at(c, 0, 0.08), g1 = at(c, 0, 0.78);
  const keys = [
    { t: c.s(0) - 0.4, p: [19, 9.5, 42], l: [-1.5, 5.2, -6] },
    { t: c.e(0) + 0.4, p: [17.5, 10, 39], l: [-1.5, 5.6, -6] },
  ];
  return {
    scene,
    update(t) {
      glide(keys, t, 40);
      S.update(t);
      // Near palms first, then on down the row.
      S.palms.forEach((g, i) => {
        const z = ROW[i].z;
        const d = clamp01((22 - z) / 60);
        const u = ease(clamp01((t - lerp(g0, g1 - 0.7, d)) / 0.7));
        g.visible = u > 0.01;
        g.scale.setScalar(Math.max(0.001, u));
      });
      ui.label("p", "பனை வரிசை", new V3(xc(-5), BH + 11.2, -5), win(t, at(c, 0, 0.6), c.e(0) + 0.4, 0.3, 0.2), "good");
    },
  };
}

// ───────────── 9–10. Roots: cut the bund open — lots of roots; they hold the earth like a net ─────────────
function rootsScene(c) {
  const M = mats();
  const scene = new THREE.Scene();
  const S = tankSet(scene, { cut: true, palms: ROW_CUT, lvl: 2.0, target: [0, 2, -6], box: 16, sunFrom: [-0.8, 1] });
  const R = rootSet(scene);
  // The slab that is lifted off the front (z 0 → 2.2): the bund piece and the ground piece under it.
  const DZ = 2.2;
  const slab = new THREE.Group();
  const sb = mesh(worldUV(new THREE.ExtrudeGeometry(new THREE.Shape(PROF.map(([x, y]) => new V2(x, y + 0.004))), { depth: DZ, bevelEnabled: false })), [M.cut, M.earthPlain]);
  slab.add(sb);
  const gb = mesh(worldUV(new THREE.BoxGeometry(18, HD, DZ).translate(0, -HD / 2, DZ / 2)), [M.cut, M.cut, M.grassTop, M.cut, M.cut, M.cut]);
  slab.add(gb);
  scene.add(slab);
  const tS0 = at(c, 0, 0.08), tS1 = at(c, 0, 0.42);
  const tR0 = at(c, 0, 0.4), tR1 = at(c, 1, 0.1);
  const keys = [
    { t: c.s(0) - 0.45, p: [5, 5, 24], l: [0, 0.8, -1] },
    { t: at(c, 0, 0.5), p: [3.8, 3.8, 19], l: [0, 0.7, -0.5] },
    { t: c.e(0), p: [3, 3, 16], l: [0, 0.7, 0] },
    { t: c.e(1) + 0.4, p: [2, 2.4, 13.5], l: [0, 0.55, 0] },
  ];
  return {
    scene,
    update(t) {
      glide(keys, t, 38);
      S.update(t);
      const sl = k(t, tS0, tS1);
      slab.visible = sl < 0.999;
      slab.position.set(sl * sl * 16, sl * 0.6, sl * 1.5);
      R.grow(k(t, tR0, tR1));
      const net = k(t, at(c, 1, 0.3), at(c, 1, 0.6));
      R.tint(0.15 + 0.6 * net);
      ui.label("cut", "உள்ளே", new V3(-1.2, 1.1, 0.02), win(t, at(c, 0, 0.36), at(c, 0, 0.62), 0.2, 0.15), "");
      ui.label("r", "நிறைய வேர்கள்!", new V3(1.3, 0.9, 0.02), win(t, at(c, 0, 0.66), c.e(0) + 0.2, 0.25, 0.2), "");
      ui.label("net", "மண்ணை பிடிச்சுக்குது", new V3(-1.1, 1.3, 0.02), win(t, at(c, 1, 0.3), c.e(1) + 0.4, 0.25, 0.2), "good");
      ui.draw.push((X) => {
        // Line 10: arrows squeezing in from both sides onto the root net, then a tick.
        const aq = win(t, at(c, 1, 0.42), c.e(1) + 0.4, 0.25, 0.2);
        if (aq > 0.003)
          for (const [x0, x1, y] of [[-2.6, -1.5, 0.35], [2.6, 1.5, 0.35], [-2.2, -1.2, -0.7], [2.2, 1.2, -0.7]]) {
            const nudge = 0.08 * Math.sin(t * 4 + y * 3);
            const p = screen(new V3(x0 + Math.sign(x0) * nudge, y, 0.02)), q = screen(new V3(x1, y, 0.02));
            arrow(X, p.x, p.y, Math.atan2(q.y - p.y, q.x - p.x), Math.max(80, Math.hypot(q.x - p.x, q.y - p.y)), aq, "#ffd23c", 24);
          }
        tick(X, 830, 320, 120, win(t, at(c, 1, 0.75), c.e(1) + 0.4, 0.15, 0.2));
      });
    },
  };
}

// ───────────── 11. Hold: rain, the water pushes, the bund with its roots stays ─────────────
function holdScene(c) {
  const scene = new THREE.Scene();
  const S = tankSet(scene, { hdri: GREY, cut: true, palms: ROW_CUT, lvl: 2.0, target: [-1, 2, -6], box: 16, sunFrom: [-0.8, 1] });
  const R = rootSet(scene);
  const rain = rainFx(scene, -1, -4, 24, 24, 300);
  const keys = [
    { t: c.s(0) - 0.45, p: [0.8, 6.4, 40], l: [-2.2, 1.9, -1] },
    { t: c.e(0) + 0.4, p: [0.5, 6.0, 37], l: [-2.2, 1.8, -1] },
  ];
  return {
    scene,
    update(t) {
      glide(keys, t, 38);
      S.update(t);
      R.grow(1);
      R.tint(0.3);
      const lvl = lerp(1.9, 2.3, k(t, c.s(0), at(c, 0, 0.55)));
      S.setLevel(lvl);
      rain(t, 0.85);
      const aP = win(t, at(c, 0, 0.28), c.e(0) + 0.4, 0.25, 0.2);
      ui.label("ok", "கரை உடையாது!", new V3(0, BH + 0.05, 0), win(t, at(c, 0, 0.62), c.e(0) + 0.4, 0.25, 0.2), "good");
      ui.draw.push((X) => {
        if (aP > 0.003)
          for (const y of [0.5, 1.15, 1.8]) {
            const nudge = 0.2 * Math.sin(t * 3 + y * 2);
            const p = screen(new V3(-7.4 + nudge, y, 0.02)), q = screen(new V3(slopeX(y, -1) - 0.12, y, 0.02));
            arrow(X, p.x, p.y, Math.atan2(q.y - p.y, q.x - p.x), Math.max(90, Math.hypot(q.x - p.x, q.y - p.y)), aP, "#ff8a1f", 26);
          }
        tick(X, 830, 330, 130, win(t, at(c, 0, 0.7), c.e(0) + 0.4, 0.15, 0.2));
      });
    },
  };
}

/** Thumbnail: the hook shot (no labels): the cut bund, roots, the row of palmyras. */
export const THUMB = {
  at: 0.5,
  y: 130,
  shift: 0.2,
  lines: [
    { text: "ஏரிக் கரையில பனை மரம்", kind: "ink", size: 92 },
    { text: "ஏன் <em>வரிசையா</em> நட்டாங்க?", kind: "banner", size: 96 },
    { text: "மாமரம் இல்ல, <em>தென்னை இல்ல!</em>", kind: "banner", size: 72, y: 0, color: "#0b1d4a", stroke: "#030a1f", tilt: 0.025 },
  ],
};

export const SCENES = {
  hook: (c, tl) => hero(c, tl, "start"),
  outro: (c, tl) => hero(c, tl, "end"),
  why: whyScene,
  build: buildScene,
  breach: breachScene,
  plant: plantScene,
  roots: rootsScene,
  hold: holdScene,
};
