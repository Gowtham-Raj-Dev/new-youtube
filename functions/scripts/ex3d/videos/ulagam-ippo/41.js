/**
 * Ulagam Ippo 41 "Ooruni And Kulam": why an old Tamil village kept TWO ponds.
 * Build-it story (lines 2 and 13–15 are skipped in the script): dig one pond in the middle of the village for the
 * rain water → drinking, bathing, washing, cattle all in it → the water turns murky → drink that: germs, stomach
 * ache, fever → a second pond is dug beside it, for drinking water only → no bathing, no washing, no cattle → a
 * fence round it → bathing/washing/cattle stay in the old pond → the dirt stays there, the drinking water stays
 * clean → Ramanathapuram villages still have them → name: ஊருணி → loops back to the hook (both ponds).
 *
 * REAL look (kit/real.js), remade 2026-12-23 from the old toy version (backup: 41-toy-backup.js in the
 * scratchpad). Sunny partly-cloudy sky. No people or animals: objects tell the story — a lever pole (ஏற்றம்)
 * with a clay pot on a rope = drinking, a towel + brass pot and ripples = bathing, a washing stone with clothes
 * and suds = washing, a wooden yoke + hoof prints down the steps + a mud cloud = cattle.
 * Layout (1 unit = 1 m, ground y = 0): the kulam (old pond, 8 m square, granite steps) at z = -5.6, the ooruni
 * (new drinking pond, 6.4 m) in front of it at z = +4.2, so the two stack top/bottom in the portrait frame.
 */
import { THREE, V3, ui, camera, W, H, clamp01, ease, lerp, k, win, fract, hash, dots, setDot, glide } from "/core.js";
import { loadReal, realSky, pbr, metal, METAL, rbox, worldUV, ground, water, blob } from "/kit/real.js";
import { cross, tick, sparkles, nameTag } from "/kit/icons.js";

const SUNNY = "kloofendal_48d_partly_cloudy_puresky";

export async function preload() {
  await loadReal({
    hdri: [SUNNY],
    tex: ["brown_mud_dry", "granite_tile_04", "clay_plaster", "reed_roof_04", "palm_tree_bark", "hessian_230", "bark_brown_02", "rock_boulder_dry", "leafy_grass", "forest_leaves_02"],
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
const GEO = new Map();
const cached = (key, make) => {
  if (!GEO.has(key)) GEO.set(key, make());
  return GEO.get(key);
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
const lat = (pts, seg = 32) => new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), seg);

// ───────────── materials ─────────────
const CLEAR = new THREE.Color(0x1d5a60);
const MURKY = new THREE.Color(0x4a4426);
let MAT = null;
function mats() {
  if (MAT) return MAT;
  MAT = {
    step: pbr("granite_tile_04", { tile: 1.3, color: 0xd6cab6 }),
    step2: pbr("granite_tile_04", { tile: 1.3, color: 0xc4b6a2, offset: [0.37, 0.21] }),
    coping: pbr("granite_tile_04", { tile: 1.0, color: 0xcabda8, offset: [0.13, 0.6] }),
    floor: pbr("brown_mud_dry", { tile: 1.6, color: 0x6a5644 }),
    post: pbr("bark_brown_02", { repeat: [1, 2], color: 0x9a8472 }),
    pole: pbr("bark_brown_02", { repeat: [5, 1], color: 0x9a8472 }),
    rail: pbr("bark_brown_02", { repeat: [6, 1], color: 0xa88e78 }),
    rope: pbr("hessian_230", { repeat: [1, 30], color: 0xc9a978 }),
    pot: pbr("clay_plaster", { repeat: [3, 1], color: 0xb4623a }),
    brass: metal(METAL.brass, { roughness: 0.3 }),
    towel: pbr("hessian_230", { tile: 0.25, color: 0xf2ece0 }),
    cloth: [pbr("hessian_230", { tile: 0.25, color: 0xc8324a }), pbr("hessian_230", { tile: 0.25, color: 0x2a62b8 }), pbr("hessian_230", { tile: 0.25, color: 0xe0a82a }), pbr("hessian_230", { tile: 0.25, color: 0x2f8a5a })],
    stone: pbr("rock_boulder_dry", { tile: 0.9, color: 0xa8a29a }),
    yoke: pbr("bark_brown_02", { repeat: [5, 1], color: 0xb89270 }),
    hoof: new THREE.MeshBasicMaterial({ color: 0x1e140c, transparent: true, opacity: 0.75, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3 }),
    scum: std(0x3a3018, { roughness: 0.95 }),
    algae: std(0x4c5a20, { roughness: 0.9 }),
    suds: std(0xf2f2ec, { roughness: 0.55 }),
    rain: new THREE.MeshBasicMaterial({ color: 0xdfe8ee, transparent: true, opacity: 0.32, depthWrite: false }),
    ripple: new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.5, depthWrite: false }),
    wall: pbr("clay_plaster", { tile: 1.4, color: 0xe2d2b6 }),
    wall2: pbr("clay_plaster", { tile: 1.4, color: 0xd8b48e, offset: [0.4, 0.3] }),
    thatch: pbr("reed_roof_04", { tile: 1.6, color: 0xc4ae84 }),
    door: std(0x4a3424, { roughness: 0.85 }),
    field: pbr("leafy_grass", { tile: 2.5, color: 0x8ea456 }),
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
    pin: std(0xe8261c, { roughness: 0.35 }),
    pinDot: std(0xffffff, { roughness: 0.4 }),
  };
  return MAT;
}

// ───────────── the ponds ─────────────
const LH = 0.26, NL = 6, D = 0.36; // step height, levels, step width
const FLOOR = -NL * LH;
const KUL = { x: -0.4, z: -5.6, R: 4.0 }; // the old pond → the kulam
const OOR = { x: 0.4, z: 4.2, R: 3.2 }; // the new drinking pond → the ooruni
const FH = OOR.R + 0.6; // fence half-size round the ooruni
const WL_K = -0.62, WL_O = -0.4; // water levels (kulam: 2 dry steps; ooruni: 1)
const tread = (P, kk) => ({ y: -kk * LH, r: P.R - (kk + 0.5) * D }); // step kk: its height, distance from the centre
const wetR = (P, wl) => P.R - (Math.floor(-wl / LH) + 1) * D; // half-size of the open water at level wl

/** A square stepped tank at P (granite steps, mud floor, a coping) and its water (a separate sheet). */
function pond(scene, P, murk = 0) {
  const M = mats();
  const g = new THREE.Group();
  const R = P.R;
  for (let i = 0; i < NL; i++) {
    const r = R - (i + 1) * D, w = R - r, yc = -(i + 0.5) * LH, m = i % 2 ? M.step2 : M.step;
    const o = { bevel: 0.035, uvShift: [i * 0.37, i * 0.53] };
    g.add(rbox(2 * R, LH, w, m, 0, yc, -(R + r) / 2, null, o));
    g.add(rbox(2 * R, LH, w, m, 0, yc, (R + r) / 2, null, o));
    g.add(rbox(w, LH, 2 * r, m, -(R + r) / 2, yc, 0, null, o));
    g.add(rbox(w, LH, 2 * r, m, (R + r) / 2, yc, 0, null, o));
  }
  g.add(rbox(2 * R, 0.2, 2 * R, M.floor, 0, FLOOR - 0.1, 0));
  const cw = 0.35;
  g.add(rbox(2 * R + 2 * cw, 0.1, cw, M.coping, 0, 0.03, -R - cw / 2, null, { bevel: 0.03 }));
  g.add(rbox(2 * R + 2 * cw, 0.1, cw, M.coping, 0, 0.03, R + cw / 2, null, { bevel: 0.03 }));
  g.add(rbox(cw, 0.1, 2 * R, M.coping, -R - cw / 2, 0.03, 0, null, { bevel: 0.03 }));
  g.add(rbox(cw, 0.1, 2 * R, M.coping, R + cw / 2, 0.03, 0, null, { bevel: 0.03 }));
  g.position.set(P.x, 0, P.z);
  scene.add(g);
  // The water: one sheet the size of the tank; where it passes through the steps above it, the stone hides it.
  const wt = water(scene, { y: 0, color: CLEAR, tile: 1.1, wave: 0.16, opacity: 0.84, fade: null });
  wt.mesh.geometry.dispose();
  wt.mesh.geometry = worldUV(new THREE.PlaneGeometry(2 * R - 0.02, 2 * R - 0.02).rotateX(-Math.PI / 2));
  wt.material.transparent = true;
  wt.mesh.position.set(P.x, -0.4, P.z);
  const W = {
    group: g, water: wt,
    level(y) {
      wt.mesh.position.y = y;
      wt.mesh.visible = y > FLOOR + 0.01;
    },
    /** 0 = clear, 1 = murky brown-green. */
    murk(m) {
      wt.material.color.lerpColors(CLEAR, MURKY, m);
      wt.material.opacity = lerp(0.84, 0.98, m);
      wt.material.roughness = lerp(0.12, 0.3, m);
      wt.material.clearcoat = lerp(0.5, 0.25, m);
    },
  };
  W.murk(murk);
  return W;
}
/** Ground over a pond before it is dug (the ground's own material, so it matches). */
function lid(scene, P, mat) {
  const l = new THREE.Mesh(worldUV(new THREE.PlaneGeometry(2 * P.R + 0.8, 2 * P.R + 0.8).rotateX(-Math.PI / 2)), mat);
  l.position.set(P.x, 0.004, P.z);
  l.receiveShadow = true;
  scene.add(l);
  return l;
}
/** Scum and algae on a pond's water; show(a 0–1, y). */
function scum(scene, P, wl, n = 30) {
  const M = mats();
  const s1 = dots(scene, n, M.scum, 0.13, 8);
  const s2 = dots(scene, n, M.algae, 0.16, 8);
  s1.castShadow = s2.castShadow = false;
  const rr = wetR(P, wl) - 0.35;
  return (a, y, t = 0) => {
    for (let i = 0; i < n; i++) {
      const u = clamp01(a * 1.6 - hash(i, 7) * 0.6);
      for (const [m, sd] of [[s1, 3], [s2, 5]]) {
        if (u < 0.01) setDot(m, i, 0, -99, 0, 0.0001);
        else {
          const dx = Math.sin(t * 0.13 + i) * 0.08, dz = Math.cos(t * 0.11 + i * 1.3) * 0.08;
          setDot(m, i, P.x + (hash(i, sd) - 0.5) * 2 * rr + dx, y + 0.006, P.z + (hash(i, sd + 1) - 0.5) * 2 * rr + dz, u * (0.5 + hash(i, sd + 2) * 0.8), 0.05 * u, u * (0.5 + hash(i, sd + 3) * 0.8));
        }
      }
    }
    s1.instanceMatrix.needsUpdate = s2.instanceMatrix.needsUpdate = true;
  };
}
/** Expanding rings on the water: go(t, x, y, z, a, period, rmax) loops; burst(t, t0, …) plays once from t0. */
function ripples(scene, n = 4) {
  const geo = cached("ripple", () => new THREE.RingGeometry(0.9, 1, 56).rotateX(-Math.PI / 2));
  const rs = [];
  for (let i = 0; i < n; i++) {
    const m = new THREE.Mesh(geo, mats().ripple.clone());
    m.renderOrder = 3;
    m.visible = false;
    scene.add(m);
    rs.push(m);
  }
  const put = (m, x, y, z, u, a) => {
    m.visible = a > 0.01 && u > 0 && u < 1;
    m.position.set(x, y + 0.012, z);
    m.scale.setScalar(Math.max(0.01, u));
    m.material.opacity = a * 0.6 * (1 - u);
  };
  return {
    go(t, x, y, z, a, period = 1.5, rmax = 1.0) {
      rs.forEach((m, i) => {
        const u = fract(t / period + i / n);
        put(m, x, y, z, u, a);
        m.scale.setScalar(Math.max(0.01, 0.06 + u * rmax));
      });
    },
    burst(t, t0, x, y, z, rmax = 1.2) {
      rs.forEach((m, i) => {
        const u = (t - t0 - i * 0.18) / 1.3;
        put(m, x, y, z, u, 1);
        m.scale.setScalar(Math.max(0.01, 0.05 + ease(clamp01(u)) * rmax));
      });
    },
  };
}
/** A soft brown cloud spreading in the water (stirred-up mud). set(t, x, y, z, u 0–1). */
let MUDTEX = null;
function mudCloud(scene) {
  if (!MUDTEX) {
    const c = document.createElement("canvas");
    c.width = c.height = 128;
    const g = c.getContext("2d");
    for (let i = 0; i < 9; i++) {
      const x = 64 + (hash(i, 1) - 0.5) * 50, y = 64 + (hash(i, 2) - 0.5) * 50, r = 26 + hash(i, 3) * 30;
      const gr = g.createRadialGradient(x, y, 0, x, y, r);
      gr.addColorStop(0, "rgba(122,86,46,0.78)");
      gr.addColorStop(1, "rgba(122,86,46,0)");
      g.fillStyle = gr;
      g.fillRect(0, 0, 128, 128);
    }
    MUDTEX = new THREE.CanvasTexture(c);
    MUDTEX.colorSpace = THREE.SRGBColorSpace;
  }
  const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: MUDTEX, transparent: true, depthWrite: false, opacity: 1 }));
  m.renderOrder = 2;
  m.visible = false;
  scene.add(m);
  return (t, x, y, z, u, size = 2.6) => {
    m.visible = u > 0.01;
    m.position.set(x, y + 0.008, z);
    m.scale.setScalar(Math.max(0.01, 0.4 + ease(u) * size));
    m.rotation.y = t * 0.05;
    m.material.opacity = Math.min(1, u * 2);
  };
}
/** Floating soap suds drifting from (x, z) towards the pond centre (dx, dz direction). show(t, a). */
function suds(scene, x, y, z, dx, dz, n = 22) {
  const m = dots(scene, n, mats().suds, 0.06, 8);
  m.castShadow = false;
  return (t, a) => {
    for (let i = 0; i < n; i++) {
      const u = clamp01(a * 1.5 - hash(i, 2) * 0.5);
      if (u < 0.01) {
        setDot(m, i, 0, -99, 0, 0.0001);
        continue;
      }
      const d = 0.15 + hash(i, 3) * 1.1 * u + Math.sin(t * 0.4 + i) * 0.04, s = (hash(i, 4) - 0.5) * 1.4;
      setDot(m, i, x + dx * d - dz * s, y + 0.01, z + dz * d + dx * s, u * (0.6 + hash(i, 5)), 0.35 * u, u * (0.6 + hash(i, 6)));
    }
    m.instanceMatrix.needsUpdate = true;
  };
}
/** Cloven hoof prints along a list of points [x, y, z] (heading from one to the next). show(u 0–1 of them). */
function hoofPrints(scene, pts) {
  const geo = cached("hoof", () => new THREE.CircleGeometry(0.5, 14).rotateX(-Math.PI / 2));
  const ms = [];
  for (let i = 0; i < pts.length * 2; i++) {
    const m = new THREE.Mesh(geo, mats().hoof);
    m.renderOrder = 2;
    m.visible = false;
    scene.add(m);
    ms.push(m);
  }
  return (u) => {
    const shown = u * pts.length;
    pts.forEach((p, i) => {
      const q = pts[Math.min(i + 1, pts.length - 1)], b = pts[Math.max(i - 1, 0)];
      const ang = Math.atan2(q[0] - b[0], q[2] - b[2]);
      const side = i % 2 ? 1 : -1;
      const v = clamp01(shown - i);
      for (let h = 0; h < 2; h++) {
        const off = (h ? 1 : -1) * 0.085;
        const o = ms[i * 2 + h];
        o.visible = v > 0.01;
        o.position.set(p[0] + Math.cos(ang) * (side * 0.21 + off), p[1] + 0.008, p[2] - Math.sin(ang) * (side * 0.21 + off));
        o.rotation.set(0, ang, 0);
        o.scale.set(Math.max(0.001, v) * 0.15, 1, Math.max(0.001, v) * 0.26);
      }
    });
  };
}
// ───────────── objects ─────────────
const POT_H = 0.36;
/** A round clay pot (kudam), base at y 0, and the water in its mouth. */
function potMesh(scene, waterColor) {
  const M = mats();
  const g = new THREE.Group();
  g.add(mesh(cached("pot", () => lat([[0.001, 0], [0.08, 0.008], [0.16, 0.07], [0.19, 0.16], [0.165, 0.25], [0.1, 0.305], [0.088, 0.33], [0.108, 0.36], [0.094, 0.36], [0.078, 0.335], [0.078, 0.29], [0.001, 0.29]], 32)), M.pot));
  const wm = new THREE.MeshPhysicalMaterial({ color: waterColor, roughness: 0.08, clearcoat: 1 });
  const w = mesh(cached("potw", () => new THREE.CircleGeometry(0.08, 24).rotateX(-Math.PI / 2)), wm, false);
  w.position.y = 0.33;
  g.add(w);
  scene.add(g);
  return { group: g, waterMat: wm };
}
/** A thin rope (a cylinder from a to b), moved per frame with set(a, b). */
function ropeLine(scene, r = 0.012) {
  const m = mesh(cached("ropeline", () => new THREE.CylinderGeometry(r, r, 1, 6)), mats().rope, false);
  scene.add(m);
  const up = new V3(0, 1, 0), d = new V3();
  return {
    mesh: m,
    set(a, b) {
      d.subVectors(b, a);
      const len = d.length();
      m.visible = len > 0.01;
      m.scale.set(1, Math.max(0.001, len), 1);
      m.position.copy(a).addScaledVector(d, 0.5);
      m.quaternion.setFromUnitVectors(up, d.normalize());
    },
  };
}
/**
 * The ஏற்றம் (lever pole): a post at (x, z) on the bank, a long pole pivoting on top with a stone at its back
 * end, a rope from the tip with a clay pot. Local +x points over the water (ry turns it). set(a): pole angle
 * (negative = tip down, pot in the water). L = rope length.
 */
function etram(scene, x, z, ry, L, waterColor) {
  const M = mats();
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  g.rotation.y = ry;
  scene.add(g);
  g.add(mesh(cached("epost", () => new THREE.CylinderGeometry(0.06, 0.085, 1.78, 10).translate(0, 0.89, 0)), M.post));
  const fork = mesh(cached("efork", () => new THREE.TorusGeometry(0.07, 0.022, 6, 12, Math.PI).rotateZ(Math.PI).rotateY(Math.PI / 2)), M.post);
  fork.position.y = 1.81;
  g.add(fork);
  const piv = new THREE.Group();
  piv.position.y = 1.74;
  g.add(piv);
  piv.add(mesh(cached("epole", () => new THREE.CylinderGeometry(0.032, 0.05, 3.1, 8).rotateZ(Math.PI / 2).translate(0.55, 0, 0)), M.pole));
  piv.add(rbox(0.3, 0.24, 0.26, M.stone, -0.85, -0.15, 0));
  blob(scene, x, z, 0.5, 0.5, 0.45);
  const pot = potMesh(scene, waterColor);
  const line = ropeLine(scene);
  const tip = new V3(), knot = new V3();
  return {
    group: g, pot: pot.group, potWater: pot.waterMat,
    set(a, show = 1) {
      g.visible = pot.group.visible = show > 0.01;
      line.mesh.visible = show > 0.01;
      g.scale.setScalar(Math.max(0.001, show));
      piv.rotation.z = a;
      g.updateMatrixWorld(true);
      tip.set(2.1, 0, 0);
      piv.localToWorld(tip);
      const ln = L * show;
      pot.group.position.set(tip.x, tip.y - ln - POT_H, tip.z);
      pot.group.scale.setScalar(Math.max(0.001, show));
      knot.set(tip.x, tip.y - ln + 0.01, tip.z);
      if (show > 0.01) line.set(knot, tip);
    },
  };
}
/** A washing stone on the bank (slab tilted towards the water) with a heap of clothes. ry: +z of it → the water. */
function washStone(scene, x, z, ry) {
  const M = mats();
  const g = new THREE.Group();
  g.add(rbox(0.8, 0.32, 0.5, M.stone, 0, 0.16, -0.05, null, { bevel: 0.06 }));
  const slab = rbox(1.1, 0.14, 0.66, M.stone, 0, 0.36, 0.02, null, { bevel: 0.05, uvShift: [0.3, 0.2] });
  slab.rotation.x = 0.28;
  g.add(slab);
  const clothes = [];
  for (let i = 0; i < 4; i++) {
    const cl = rbox(0.5 - i * 0.05, 0.035, 0.36, M.cloth[i], (i - 1.5) * 0.08, 0.46 + i * 0.03, -0.04 + (i % 2) * 0.04, null, { bevel: 0.015 });
    cl.rotation.set(0.28, i * 0.35, 0);
    g.add(cl);
    clothes.push(cl);
  }
  g.position.set(x, 0, z);
  g.rotation.y = ry;
  scene.add(g);
  blob(scene, x, z, 1.5, 1.1, 0.5);
  return g;
}
/** A folded towel and a small brass pot (chombu) on a step: the bathing place. */
function bathKit(scene, x, y, z) {
  const M = mats();
  const g = new THREE.Group();
  g.add(rbox(0.5, 0.07, 0.3, M.towel, 0, 0.035, 0, null, { bevel: 0.025 }));
  g.add(rbox(0.46, 0.05, 0.28, M.cloth[1], 0.02, 0.095, 0.01, null, { bevel: 0.02 }));
  const ch = mesh(cached("chombu", () => lat([[0.001, 0], [0.06, 0.005], [0.085, 0.06], [0.07, 0.12], [0.045, 0.15], [0.06, 0.18], [0.052, 0.18], [0.04, 0.16], [0.001, 0.16]], 24)), M.brass);
  ch.position.set(0.42, 0, 0.02);
  g.add(ch);
  g.position.set(x, y, z);
  scene.add(g);
  return g;
}
/** A wooden yoke lying on the ground (a beam with two pairs of neck pegs). */
function yoke(scene, x, z, ry) {
  const M = mats();
  const g = new THREE.Group();
  const beam = mesh(cached("yoke", () => new THREE.CylinderGeometry(0.06, 0.06, 1.8, 10).rotateZ(Math.PI / 2)), M.yoke);
  beam.position.y = 0.06;
  g.add(beam);
  for (const px of [-0.62, -0.3, 0.3, 0.62]) {
    const p = mesh(cached("peg", () => new THREE.CylinderGeometry(0.025, 0.025, 0.4, 6).rotateX(Math.PI / 2)), M.yoke);
    p.position.set(px, 0.05, 0.16);
    g.add(p);
  }
  g.position.set(x, 0, z);
  g.rotation.y = ry;
  scene.add(g);
  blob(scene, x, z, 2.0, 0.6, 0.4);
  return g;
}
/** Wooden post-and-rail fence round the ooruni (continuous, cattle can't get in). grow(u 0–1). */
function fence(scene) {
  const M = mats();
  const posts = [], rails = [];
  const HP = 1.0;
  const pg = cached("fpost", () => new THREE.CylinderGeometry(0.05, 0.06, HP, 8).translate(0, HP / 2, 0));
  const rg = cached("frail", () => new THREE.CylinderGeometry(0.03, 0.03, 1, 6).rotateZ(Math.PI / 2));
  const sides = [
    [[FH, FH], [-FH, FH]],
    [[-FH, FH], [-FH, -FH]],
    [[-FH, -FH], [FH, -FH]],
    [[FH, -FH], [FH, FH]],
  ];
  sides.forEach(([a, b], si) => {
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const n = Math.round(len / 0.95);
    for (let i = 0; i < n; i++) {
      const f = i / n;
      const p = mesh(pg, M.post);
      p.position.set(OOR.x + lerp(a[0], b[0], f), 0, OOR.z + lerp(a[1], b[1], f));
      p.rotation.set((hash(posts.length, 4) - 0.5) * 0.06, hash(posts.length, 5) * 3, (hash(posts.length, 6) - 0.5) * 0.06);
      scene.add(p);
      posts.push({ m: p, o: (si + f) / 4 });
    }
    for (const y of [0.42, 0.82]) {
      const r = mesh(rg, M.rail);
      r.scale.x = len;
      r.position.set(OOR.x + (a[0] + b[0]) / 2, y, OOR.z + (a[1] + b[1]) / 2);
      r.rotation.y = -Math.atan2(b[1] - a[1], b[0] - a[0]);
      scene.add(r);
      rails.push({ m: r, o: si / 4, len });
    }
  });
  const grow = (u) => {
    for (const p of posts) {
      const e = ease(clamp01((u * 1.25 - p.o * 0.8) / 0.3));
      p.m.visible = e > 0.002;
      p.m.scale.set(1, Math.max(0.001, e), 1);
    }
    for (const r of rails) {
      const e = ease(clamp01((u * 1.25 - r.o * 0.8 - 0.25) / 0.3));
      r.m.visible = e > 0.002;
      r.m.scale.x = Math.max(0.001, e) * r.len;
    }
  };
  grow(1);
  return grow;
}

// ───────────── village dressing (from 40: palmyra, coconut, mango) ─────────────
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
function crownGeo(seed) {
  return cached(`crown${seed}`, () => {
    const leaves = [], stalks = [], dead = [], fruit = [];
    const N = 28, h = (i, kk) => hash(i, seed * 13 + kk);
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
      stalks.push(stalkGeo(d, 0.5, 0.04, 0.025));
      dead.push(placeFan(fanGeo(0.85, 1.5, i + 300), d, d.clone().multiplyScalar(0.5), (h(i, 7) - 0.5) * 0.6));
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
function trunkGeo(Ht) {
  return cached(`trunk${Ht.toFixed(1)}`, () => {
    const g = new THREE.CylinderGeometry(0.22, 0.29, Ht, 14, Math.ceil(Ht / 0.5), false);
    g.translate(0, Ht / 2, 0);
    const p = g.attributes.position, uv = g.attributes.uv;
    for (let i = 0; i < p.count; i++) {
      const y = p.getY(i);
      const f = (1 + 0.5 * Math.exp(-y / 0.4)) * (1 + 0.05 * Math.sin((Math.PI * y) / Ht));
      p.setX(i, p.getX(i) * f);
      p.setZ(i, p.getZ(i) * f);
      uv.setY(i, y);
    }
    g.translate(0, -0.25, 0);
    g.computeVertexNormals();
    return g;
  });
}
function palmyra(parent, x, z, Ht, seed = 0, rot = 0) {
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
  g.position.set(x, 0, z);
  g.rotation.y = rot;
  parent.add(g);
  return g;
}
let PALMG = null;
function coconut(parent, x, z, h = 9, rot = 0) {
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
  g.position.set(x, 0, z);
  g.rotation.y = rot;
  parent.add(g);
  return g;
}
function mangoGeo() {
  return cached("mango", () => {
    const blobs = [[0, 5.0, 0, 2.2], [1.6, 4.4, 0.5, 1.7], [-1.5, 4.5, -0.4, 1.8], [0.4, 4.3, -1.6, 1.7], [-0.5, 4.2, 1.6, 1.7], [0.2, 6.2, 0.2, 1.6], [1.2, 5.7, -0.9, 1.4], [-1.1, 5.8, 0.9, 1.4]];
    const parts = blobs.map(([x, y, z, r], b) => {
      const s = new THREE.SphereGeometry(r, 18, 12);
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
    for (const [ax, az] of [[0.8, 0.2], [-0.7, -0.3], [0.1, -0.8]]) wood.push(stalkGeo(new V3(ax, 1.4, az).normalize(), 1.9, 0.2, 0.12).translate(0, 2.9, 0));
    return { canopy, wood: mergeGeos(wood) };
  });
}
function mango(parent, x, z, s = 1, rot = 0) {
  const M = mats();
  const G = mangoGeo();
  const g = new THREE.Group();
  g.add(mesh(G.wood, M.bark), mesh(G.canopy, M.canopy));
  g.scale.setScalar(s);
  g.position.set(x, 0, z);
  g.rotation.y = rot;
  parent.add(g);
  return g;
}
/** A village house: lime-washed mud walls, a thatched gable roof, a dark door (facing +z, then turned ry). */
function house(scene, x, z, ry, w = 4.2, d = 3.2, h = 2.3, alt = false) {
  const M = mats();
  const g = new THREE.Group();
  g.add(rbox(w, h, d, alt ? M.wall2 : M.wall, 0, h / 2, 0, null, { bevel: 0.05 }));
  const roof = mesh(
    cached(`roof${w}|${d}`, () => {
      const s = new THREE.Shape([new THREE.Vector2(-w / 2 - 0.4, 0), new THREE.Vector2(w / 2 + 0.4, 0), new THREE.Vector2(0, 1.6)]);
      const geo = new THREE.ExtrudeGeometry(s, { depth: d + 0.7, bevelEnabled: false });
      geo.translate(0, 0, -(d + 0.7) / 2);
      geo.computeVertexNormals();
      return worldUV(geo);
    }),
    M.thatch,
  );
  roof.position.y = h - 0.05;
  g.add(roof);
  g.add(rbox(0.8, 1.6, 0.08, M.door, w * 0.18, 0.8, d / 2 + 0.02));
  g.position.set(x, 0, z);
  g.rotation.y = ry;
  scene.add(g);
  blob(scene, x, z, w + 1.4, d + 1.4, 0.4);
  return g;
}

/**
 * The village: sky + sun, the ground with square holes for the ponds, houses, palms, trees, fields.
 * Returns the ground material (for lids).
 */
function village(scene, { holes, target = [0, 0, -1], box = 14 }) {
  const M = mats();
  realSky(scene, { hdri: SUNNY, sunFrom: [-0.9, 0.55], target, box, fog: 0.0055, exposure: 1.1 });
  const tmp = ground(scene, "brown_mud_dry", { tile: 2.6, color: 0xe6ccb0, fade: [55, 130] });
  scene.remove(tmp);
  const sh = new THREE.Shape([new THREE.Vector2(-130, -130), new THREE.Vector2(130, -130), new THREE.Vector2(130, 130), new THREE.Vector2(-130, 130)]);
  for (const P of holes) {
    const x = P.x, y = -P.z, R = P.R;
    sh.holes.push(new THREE.Path([new THREE.Vector2(x - R, y - R), new THREE.Vector2(x - R, y + R), new THREE.Vector2(x + R, y + R), new THREE.Vector2(x + R, y - R)]));
  }
  const gr = new THREE.Mesh(worldUV(new THREE.ShapeGeometry(sh).rotateX(-Math.PI / 2)), tmp.material);
  gr.receiveShadow = true;
  gr.renderOrder = -1;
  scene.add(gr);
  // Houses round the ponds (behind the kulam and at the sides).
  for (const [x, z, ry, alt] of [[-7.5, -15.5, 0.1, 0], [-1.5, -17, -0.05, 1], [4.8, -15.8, 0.12, 0], [10.8, -12, -0.5, 1], [-12.5, -10.5, 0.45, 1], [12.5, 1.5, -1.4, 0], [-12, 3.5, 1.5, 0]]) house(scene, x, z, ry, 4.2, 3.2, 2.3, alt);
  // Palms and trees: palmyras (this is Ramanathapuram), a few coconuts and big shade trees.
  [[-8.5, -7.5, 9.6], [8.2, -7, 10.4], [-11, 1, 9.2], [12, 7, 10.8], [-5, -21, 10], [1.5, -23, 11], [8, -22, 9.8], [-12, -24, 10.6], [14, -20, 11.2], [-17, -16, 9.6]].forEach(([x, z, h], i) => palmyra(scene, x, z, h, i, hash(i, 31) * 6));
  [[-14, -19, 10], [13, -26, 11], [-18, -4, 10.5], [17, -6, 9.5], [-16, 10, 10], [16, 12, 11]].forEach(([x, z, h], i) => coconut(scene, x, z, h, hash(i, 33) * 6));
  [[-10.5, -14.5, 1.0], [8.5, -19.5, 1.1], [15, -1.5, 0.95]].forEach(([x, z, s], i) => mango(scene, x, z, s, hash(i, 35) * 6));
  // Green paddy fields beyond the houses, with earth ridges.
  for (const [x, z, w, d] of [[-14, -36, 26, 18], [14, -36, 26, 18], [-30, -12, 18, 26], [30, -12, 18, 26]]) {
    rbox(w, 0.06, d, M.field, x, 0.02, z, scene, { bevel: 0.02, uvShift: [x * 0.1, z * 0.1] });
    rbox(w + 0.4, 0.2, 0.6, M.ridge, x, 0.05, z + d / 2, scene, { bevel: 0.08 });
  }
  return { groundMat: tmp.material };
}

// ───────────── shared placements ─────────────
const KE = { x: KUL.x + 1.3, z: KUL.z + KUL.R + 0.45 }; // the kulam's lever pole (front bank)
const OE = { x: OOR.x - 0.9, z: OOR.z + OOR.R + 0.45 }; // the ooruni's lever pole (front bank, inside the fence)
const L_K = 1.64, L_O = 1.42; // rope lengths (pot just under the water when the pole dips to -0.22)
const DIP = -0.22, UPA = 0.2;
const BATH = { x: KUL.x - tread(KUL, 1).r, y: tread(KUL, 1).y, z: KUL.z + 0.9 }; // towel + chombu on step 1, left side
const BATH_W = { x: KUL.x - wetR(KUL, WL_K) + 0.75, z: KUL.z + 0.9 }; // the bathing ripples
const WASH = { x: KUL.x - 1.1, z: KUL.z - KUL.R - 0.62 }; // the washing stone on the back bank
const WASH_W = { x: KUL.x - 1.1, z: KUL.z - wetR(KUL, WL_K) + 0.55 };
// Cattle: a yoke behind the back-right corner, hoof prints from it down the back steps, a mud cloud in the water.
const COW_X = KUL.x + 2.1;
const YOKE = { x: KUL.x + 3.0, z: KUL.z - KUL.R - 1.5 };
const HOOF_K = (() => {
  const pts = [];
  for (let d = 2.6; d > 0.45; d -= 0.42) pts.push([COW_X + (d - 0.45) * 0.25, 0, KUL.z - KUL.R - d]);
  for (let kk = 0; -kk * LH > WL_K; kk++) pts.push([COW_X, -kk * LH, KUL.z - tread(KUL, kk).r]);
  return pts;
})();
const MUD_K = { x: COW_X, z: KUL.z - wetR(KUL, WL_K) + 0.8 };
// Hoof prints that come up to the ooruni's fence and stop there (line 10).
const HOOF_O = (() => {
  const pts = [];
  for (let d = 4.6; d > 0.35; d -= 0.42) pts.push([OOR.x + FH + d, 0, OOR.z + 0.6 + (d - 0.35) * 0.18]);
  return pts;
})();

/** The kulam in use: washing stone, bathing kit, yoke + hoof prints. Returns the parts to animate. */
function kulamProps(scene) {
  const ws = washStone(scene, WASH.x, WASH.z, 0);
  const bk = bathKit(scene, BATH.x, BATH.y, BATH.z);
  const yk = yoke(scene, YOKE.x, YOKE.z, -0.25);
  /** Pop a prop in (u 0–1). */
  const pop = (g, u) => {
    g.visible = u > 0.01;
    g.scale.setScalar(Math.max(0.001, ease(u)));
  };
  return { ws, bk, yk, pop, hoof: hoofPrints(scene, HOOF_K), suds: suds(scene, WASH_W.x, WL_K, WASH_W.z, 0, 1), mud: mudCloud(scene), rip: ripples(scene, 4), rip2: ripples(scene, 3) };
}

/** Rain streaks around (cx, cz). go(t, amount 0–1). */
function rainFx(scene, cx, cz, sx = 16, sz = 16, n = 220) {
  const m = dots(scene, n, mats().rain, 0.012, 4);
  m.castShadow = false;
  return (t, a) => {
    for (let i = 0; i < n; i++) {
      const on = hash(i, 41) < a;
      const u = fract(t * (1.2 + hash(i, 42) * 0.5) + hash(i, 43));
      setDot(m, i, cx + (hash(i, 44) - 0.5) * sx, 12 - u * 13, cz + (hash(i, 45) - 0.5) * sz, on ? 1 : 1e-4, on ? 40 : 1e-4, on ? 1 : 1e-4);
    }
    m.instanceMatrix.needsUpdate = true;
  };
}

// ───────────── 2D: magnifier with germs, the rule card ─────────────
function lens(X, cx, cy, r, a, t, from) {
  if (a < 0.003) return;
  X.save();
  X.globalAlpha = Math.min(1, a * 1.4);
  const rr = r * (0.75 + 0.25 * ease(a));
  if (from) {
    X.strokeStyle = "rgba(255,255,255,.92)";
    X.lineWidth = 6;
    X.setLineDash([16, 12]);
    X.beginPath();
    X.moveTo(from.x, from.y);
    X.lineTo(cx, cy + rr);
    X.stroke();
    X.setLineDash([]);
    X.fillStyle = "#ffffff";
    X.beginPath();
    X.arc(from.x, from.y, 9, 0, Math.PI * 2);
    X.fill();
  }
  X.save();
  X.beginPath();
  X.arc(cx, cy, rr, 0, Math.PI * 2);
  X.clip();
  const gr = X.createRadialGradient(cx, cy - rr * 0.3, rr * 0.1, cx, cy, rr);
  gr.addColorStop(0, "#9a8a52");
  gr.addColorStop(1, "#4a4020");
  X.fillStyle = gr;
  X.fillRect(cx - rr, cy - rr, 2 * rr, 2 * rr);
  for (let i = 0; i < 13; i++) {
    const px = cx + (hash(i, 1) - 0.5) * 1.55 * rr + Math.sin(t * 0.9 + i) * 10;
    const py = cy + (hash(i, 2) - 0.5) * 1.55 * rr + Math.cos(t * 0.8 + i * 1.7) * 10;
    const ang = hash(i, 3) * Math.PI + Math.sin(t * 1.3 + i) * 0.3;
    X.save();
    X.translate(px, py);
    X.rotate(ang);
    X.lineWidth = 4;
    X.strokeStyle = "#16260a";
    if (i % 3) {
      const L = 46 + hash(i, 4) * 26, w = 18;
      X.beginPath();
      X.moveTo(L / 2, 0);
      for (let s = 0; s <= 10; s++) X.lineTo(L / 2 + s * 3.2, Math.sin(s * 1.3 + t * 6 + i) * 5);
      X.stroke();
      X.beginPath();
      X.roundRect(-L / 2, -w / 2, L, w, w / 2);
      X.fillStyle = i % 2 ? "#5d8a22" : "#8fa033";
      X.fill();
      X.stroke();
    } else {
      const rb = 15 + hash(i, 5) * 9;
      for (let j = 0; j < 3; j++) {
        X.beginPath();
        X.arc((j - 1) * rb * 1.4, 0, rb, 0, Math.PI * 2);
        X.fillStyle = "#6f8f2a";
        X.fill();
        X.stroke();
      }
    }
    X.restore();
  }
  X.restore();
  X.beginPath();
  X.arc(cx, cy, rr, 0, Math.PI * 2);
  X.lineWidth = 22;
  X.strokeStyle = "#14213d";
  X.stroke();
  X.lineWidth = 12;
  X.strokeStyle = "#f4efe2";
  X.stroke();
  X.restore();
}
/** The ooruni's rules: three rows "✕ …", each fading in at its own alpha. */
function ruleCard(X, rows, as) {
  const x0 = 150, w = 780, y0 = 300, rh = 104;
  rows.forEach((txt, i) => {
    const a = as[i];
    if (a < 0.003) return;
    const y = y0 + i * (rh + 20);
    X.save();
    X.globalAlpha = Math.min(1, a * 1.4);
    X.translate(0, (1 - ease(a)) * 18);
    X.shadowColor = "rgba(0,0,0,.3)";
    X.shadowBlur = 14;
    X.shadowOffsetY = 5;
    X.beginPath();
    X.roundRect(x0, y, w, rh, 32);
    X.fillStyle = "rgba(255,238,230,.97)";
    X.fill();
    X.shadowColor = "transparent";
    X.lineWidth = 7;
    X.strokeStyle = "#ef3b2c";
    X.stroke();
    const cx = x0 + 64, cy = y + rh / 2;
    X.beginPath();
    X.arc(cx, cy, 34, 0, Math.PI * 2);
    X.fillStyle = "#ef3b2c";
    X.fill();
    X.strokeStyle = "#ffffff";
    X.lineWidth = 9;
    X.lineCap = "round";
    X.beginPath();
    X.moveTo(cx - 14, cy - 14);
    X.lineTo(cx + 14, cy + 14);
    X.moveTo(cx + 14, cy - 14);
    X.lineTo(cx - 14, cy + 14);
    X.stroke();
    X.font = '60px "Head"';
    X.fillStyle = "#5a1204";
    X.textAlign = "left";
    X.textBaseline = "middle";
    X.fillText(txt, x0 + 124, cy + 4);
    X.restore();
  });
}

// ───────────── the full village (both ponds, fence, objects in use) ─────────────
function fullVillage(scene, o = {}) {
  village(scene, { holes: [KUL, OOR], ...o });
  const kul = pond(scene, KUL, 1);
  kul.level(WL_K);
  const sc = scum(scene, KUL, WL_K, 36);
  sc(0.75, WL_K);
  const oor = pond(scene, OOR, 0);
  oor.level(WL_O);
  fence(scene);
  const kp = kulamProps(scene);
  kp.hoof(1);
  kp.suds(0, 1);
  const et = etram(scene, OE.x, OE.z, Math.PI / 2, L_O, CLEAR);
  return { kul, oor, kp, et, sc };
}

// ───────────── 1 + 18. Hook / outro: both ponds, side by side ─────────────
function hero(c, tl, mode) {
  const scene = new THREE.Scene();
  const v = fullVillage(scene, { target: [0, 0, -0.8], box: 13 });
  const WIDE = { p: [4.5, 15.5, 22.5], l: [0, -0.5, -1.6] }, MID = { p: [4.4, 15.2, 22], l: [0, -0.5, -1.7] }, NEAR = { p: [3.5, 12, 17], l: [0, -0.5, -2.5] };
  // The outro runs the move backwards (near → wide), so the last frame is the first frame: a clean loop.
  const keys =
    mode === "end"
      ? [{ t: c.s(0) - 0.35, ...NEAR }, { t: tl.duration - 0.9, ...MID }, { t: tl.duration, ...WIDE }]
      : [{ t: 0, ...WIDE }, { t: 0.9, ...MID }, { t: c.e(0) + 0.3, ...NEAR }];
  return {
    scene,
    update(t) {
      glide(keys, t, 40);
      v.kul.water.update(t);
      v.oor.water.update(t);
      v.sc(0.75, WL_K, t);
      v.kp.suds(t, 1);
      v.kp.rip.go(t, BATH_W.x, WL_K, BATH_W.z, 1, 1.6, 1.0);
      v.kp.mud(t, MUD_K.x, WL_K, MUD_K.z, 1);
      // The pot goes down into the clear ooruni and up again, slowly.
      v.et.set(lerp(DIP, UPA, 0.5 + 0.5 * Math.cos(t * 1.1)));
      // Labels only after the hook question has gone (start) / gone again before the loop point (end).
      const a = mode === "end" ? win(t, c.s(0) - 0.2, at(c, 0, 0.55), 0.25, 0.3) : win(t, at(c, 0, 0.7), c.e(0) + 0.8, 0.25, 0.3);
      ui.label("oo", "குடிக்க மட்டும்", new V3(OOR.x + 0.6, WL_O, OOR.z - 0.4), a, "good");
      ui.label("ku", "குளிக்க, துவைக்க", new V3(KUL.x + 0.4, WL_K, KUL.z - 0.6), a, "hot");
    },
  };
}

// ───────────── 3–6. One pond for everything → murky → sick ─────────────
function oneScene(c) {
  const scene = new THREE.Scene();
  const vl = village(scene, { holes: [KUL], target: [KUL.x, 0, KUL.z], box: 9 });
  const pd = pond(scene, KUL, 0);
  const ld = lid(scene, KUL, vl.groundMat);
  const sc = scum(scene, KUL, WL_K, 44);
  const kp = kulamProps(scene);
  const et = etram(scene, KE.x, KE.z, Math.PI / 2, L_K, CLEAR);
  const rain = rainFx(scene, KUL.x, KUL.z, 16, 16, 220);
  // Times (group lines: 0 = line 3 dig, 1 = line 4 uses, 2 = line 5 murky, 3 = line 6 sick).
  const tDig0 = at(c, 0, 0.05), tDig1 = at(c, 0, 0.38), tFill0 = at(c, 0, 0.4), tFill1 = c.e(0) + 0.2;
  const tDrink = at(c, 1, 0.02), tBath = at(c, 1, 0.14), tWash = at(c, 1, 0.3), tWashHit = at(c, 1, 0.35), tCow = at(c, 1, 0.44), tCowHit = at(c, 1, 0.6);
  const tMurk0 = at(c, 2, 0.05), tMurk1 = at(c, 2, 0.75);
  const tLift0 = c.s(3) - 0.35, tLift1 = at(c, 3, 0.12), tLens = at(c, 3, 0.25), tAche = at(c, 3, 0.42), tFever = at(c, 3, 0.6), tX = at(c, 3, 0.74);
  // The raised pot for line 6 (pole up): where it hangs.
  et.set(UPA);
  scene.updateMatrixWorld(true);
  const PU = et.pot.position.clone();
  const keys = [
    { t: c.s(0) - 0.4, p: [KUL.x + 3.8, 15, KUL.z + 18.5], l: [KUL.x, -0.6, KUL.z - 0.2] },
    { t: c.e(0), p: [KUL.x + 3.6, 14.4, KUL.z + 17.8], l: [KUL.x, -0.6, KUL.z - 0.2] },
    { t: at(c, 1, 0.5), p: [KUL.x + 3.4, 14, KUL.z + 17.2], l: [KUL.x, -0.6, KUL.z - 0.3] },
    { t: c.e(1), p: [KUL.x + 3.3, 13.8, KUL.z + 17], l: [KUL.x, -0.6, KUL.z - 0.3] },
    { t: at(c, 2, 0.7), p: [KUL.x + 2.8, 10, KUL.z + 12.5], l: [KUL.x, -0.6, KUL.z - 0.3] },
    { t: at(c, 3, 0.15), p: [PU.x + 1.5, PU.y + 2.1, PU.z + 3.6], l: [PU.x, PU.y + 0.32, PU.z] },
    { t: c.e(3) + 0.4, p: [PU.x + 1.4, PU.y + 2.0, PU.z + 3.4], l: [PU.x, PU.y + 0.32, PU.z] },
  ];
  return {
    scene,
    update(t) {
      glide(keys, t, 40);
      pd.water.update(t);
      // Line 3: dig (the steps come out of the ground), the rain fills it.
      const dig = k(t, tDig0, tDig1);
      ld.visible = dig < 0.01;
      pd.group.visible = dig >= 0.01;
      pd.group.scale.set(1, Math.max(0.01, dig), 1);
      const fill = k(t, tFill0, tFill1);
      pd.level(fill < 0.01 ? -9 : lerp(FLOOR + 0.004, WL_K, fill));
      rain(t, 0.75 * win(t, at(c, 0, 0.32), c.e(0) + 0.6, 0.3, 0.4));
      // Line 5: the water turns murky, scum floats in.
      const murk = k(t, tMurk0, tMurk1);
      pd.murk(murk);
      sc(murk, WL_K, t);
      // Line 4: the uses appear one by one with the words.
      const uDrink = k(t, tDrink - 0.3, tDrink + 0.3);
      // Pole: dips the pot (drinking) during line 4, rests up, and lifts the murky pot for line 6.
      const dipA = DIP + (UPA - DIP) * (1 - win(t, tDrink + 0.2, at(c, 1, 0.32), 0.45, 0.45));
      et.set(t > c.e(1) + 0.3 ? UPA : dipA, uDrink);
      et.potWater.color.lerpColors(CLEAR, MURKY, murk);
      kp.pop(kp.bk, k(t, tBath - 0.25, tBath + 0.2));
      kp.pop(kp.ws, k(t, tWash - 0.25, tWash + 0.2));
      kp.pop(kp.yk, k(t, tCow - 0.25, tCow + 0.2));
      kp.rip.go(t, BATH_W.x, WL_K, BATH_W.z, k(t, tBath, tBath + 0.3) * (fill > 0.9 ? 1 : 0), 1.6, 1.0);
      kp.rip2.burst(t, tWashHit, WASH_W.x, WL_K, WASH_W.z + 0.1, 1.1);
      kp.suds(t, k(t, tWash, tWash + 0.8));
      kp.hoof(k(t, tCow - 0.1, tCowHit - 0.05));
      kp.mud(t, MUD_K.x, WL_K, MUD_K.z, k(t, tCowHit, tCowHit + 1.4));
      // Labels.
      const e4 = c.e(1) + 0.3;
      ui.label("rain", "மழைத் தண்ணி", new V3(KUL.x - 0.4, WL_K, KUL.z - 0.4), win(t, at(c, 0, 0.55), c.e(0) + 0.3, 0.25, 0.2), "cool");
      ui.label("drink", "குடிக்க", new V3(KE.x + 0.2, 0.9, KE.z - 1.6), win(t, tDrink, e4, 0.25, 0.2), "cool");
      ui.label("bath", "குளிக்க", new V3(BATH_W.x - 0.3, WL_K, BATH_W.z), win(t, tBath, e4, 0.25, 0.2), "cool");
      ui.label("wash", "துவைக்க", new V3(WASH_W.x - 0.2, WL_K, WASH_W.z + 0.2), win(t, tWash, e4, 0.25, 0.2), "cool");
      ui.label("cow", "மாடு கழுவ", new V3(YOKE.x, 0.15, YOKE.z), win(t, tCow, e4, 0.25, 0.2), "cool");
      ui.label("dirt", "அழுக்கு!", new V3(KUL.x - 0.3, WL_K, KUL.z - 0.3), win(t, at(c, 2, 0.35), c.e(2) + 0.3, 0.25, 0.2), "hot");
      // Line 6: the pot of murky water up close, a magnifier: germs; stomach ache, fever.
      ui.label("ache", "வயிறு வலி", new V3(PU.x - 0.5, PU.y + 0.12, PU.z + 0.1), win(t, tAche, c.e(3) + 0.4, 0.25, 0.2), "hot");
      ui.label("fever", "காய்ச்சல்", new V3(PU.x + 0.5, PU.y + 0.12, PU.z + 0.1), win(t, tFever, c.e(3) + 0.4, 0.25, 0.2), "hot");
      const aL = win(t, tLens, c.e(3) + 0.4, 0.3, 0.2);
      if (aL > 0.003 || t > tLift0) {
        const pm = screen(new V3(PU.x, PU.y + 0.33, PU.z));
        ui.draw.push((X, tt) => {
          lens(X, 540, 470, 185, aL, tt, pm);
          cross(X, 880, 330, 110, win(t, tX, c.e(3) + 0.4, 0.15, 0.2));
        });
      }
    },
  };
}

// ───────────── 7–12. Two ponds: a new one for drinking only, a fence; the old one for the rest ─────────────
function twoScene(c) {
  const scene = new THREE.Scene();
  const vl = village(scene, { holes: [KUL, OOR], target: [0, 0, -0.8], box: 13 });
  const kul = pond(scene, KUL, 1);
  kul.level(WL_K);
  const sc = scum(scene, KUL, WL_K, 36);
  const oor = pond(scene, OOR, 0);
  const ld = lid(scene, OOR, vl.groundMat);
  const fg = fence(scene);
  const kp = kulamProps(scene);
  const et = etram(scene, OE.x, OE.z, Math.PI / 2, L_O, CLEAR);
  const hoofO = hoofPrints(scene, HOOF_O);
  // Group lines: 0 = 7 dig, 1 = 8 drink only, 2 = 9 rules, 3 = 10 fence, 4 = 11 old pond, 5 = 12 clean.
  const tDig0 = at(c, 0, 0.12), tDig1 = at(c, 0, 0.5), tF0 = at(c, 0, 0.5), tF1 = c.e(0) + 0.3;
  const tPole = at(c, 1, 0.05), tDip = at(c, 1, 0.3);
  const tHoof0 = c.s(3) - 0.1, tHoof1 = at(c, 3, 0.4), tFen0 = at(c, 3, 0.3), tFen1 = at(c, 3, 0.85);
  const tBath = at(c, 4, 0.03), tWash = at(c, 4, 0.17), tWashHit = at(c, 4, 0.3), tCow = at(c, 4, 0.36), tCowHit = at(c, 4, 0.6);
  const keys = [
    { t: c.s(0) - 0.4, p: [4.6, 15.8, 22.8], l: [0, -0.5, -1.4] },
    { t: c.e(0), p: [4.4, 15, 22], l: [0.1, -0.5, -1.0] },
    { t: at(c, 1, 0.55), p: [OOR.x + 4.2, 9.5, OOR.z + 11.5], l: [OOR.x, -0.5, OOR.z + 0.4] },
    { t: c.e(1), p: [OOR.x + 4, 9.6, OOR.z + 11.4], l: [OOR.x, -0.5, OOR.z + 0.2] },
    { t: at(c, 2, 0.5), p: [OOR.x + 3.6, 12, OOR.z + 11.5], l: [OOR.x, -0.4, OOR.z - 1.6] },
    { t: c.e(2), p: [OOR.x + 3.6, 12, OOR.z + 11.5], l: [OOR.x, -0.4, OOR.z - 1.6] },
    { t: at(c, 3, 0.45), p: [OOR.x + 9.5, 12, OOR.z + 12.5], l: [OOR.x + 3.0, -0.4, OOR.z - 0.2] },
    { t: c.e(3), p: [OOR.x + 9.2, 12, OOR.z + 12.2], l: [OOR.x + 2.9, -0.4, OOR.z - 0.2] },
    { t: at(c, 4, 0.25), p: [KUL.x + 3.4, 14, KUL.z + 17.2], l: [KUL.x, -0.6, KUL.z - 0.3] },
    { t: c.e(4), p: [KUL.x + 3.3, 13.8, KUL.z + 17], l: [KUL.x, -0.6, KUL.z - 0.3] },
    { t: at(c, 5, 0.5), p: [4.5, 15.5, 22.5], l: [0, -0.5, -1.6] },
    { t: c.e(5) + 0.4, p: [4.5, 15.7, 22.8], l: [0, -0.5, -1.7] },
  ];
  return {
    scene,
    update(t) {
      glide(keys, t, 40);
      kul.water.update(t);
      oor.water.update(t);
      sc(0.75, WL_K, t);
      // Line 7: the new pond is dug and fills with clear water.
      const dig = k(t, tDig0, tDig1);
      ld.visible = dig < 0.01;
      oor.group.visible = dig >= 0.01;
      oor.group.scale.set(1, Math.max(0.01, dig), 1);
      const fill = k(t, tF0, tF1);
      oor.level(fill < 0.01 ? -9 : lerp(FLOOR + 0.004, WL_O, fill));
      // Line 8: the lever pole and pot appear, the pot dips into the clean water.
      const uP = k(t, tPole - 0.2, tPole + 0.35);
      et.set(lerp(UPA, DIP, win(t, tDip, at(c, 1, 0.9), 0.5, 0.5)), uP);
      // Line 10: hoof prints come up to the fence line, the fence grows round the pond.
      hoofO(k(t, tHoof0, tHoof1));
      fg(k(t, tFen0, tFen1));
      // Line 11: the old pond in use: ripples (bathing), a splash at the washing stone, suds, the cattle's mud.
      kp.hoof(1);
      kp.rip.go(t, BATH_W.x, WL_K, BATH_W.z, win(t, tBath, c.e(5) + 0.4, 0.3, 0.3), 1.6, 1.0);
      kp.rip2.burst(t, tWashHit, WASH_W.x, WL_K, WASH_W.z + 0.1, 1.1);
      kp.suds(t, 0.5 + 0.5 * k(t, tWash, tWash + 0.8));
      kp.mud(t, MUD_K.x, WL_K, MUD_K.z, 0.35 + 0.65 * k(t, tCowHit, tCowHit + 1.2));
      // Labels.
      const OW = new V3(OOR.x + 0.5, WL_O, OOR.z - 0.5);
      ui.label("new", "புது குளம்", OW, win(t, at(c, 0, 0.62), c.e(0) + 0.3, 0.25, 0.2), "good");
      ui.label("only", "குடிக்க மட்டும்", new V3(OOR.x + 0.8, WL_O, OOR.z - 0.6), win(t, at(c, 1, 0.2), c.e(1) + 0.3, 0.25, 0.2), "good");
      ui.label("fen", "வேலி", new V3(OOR.x + FH, 1.0, OOR.z - 1.6), win(t, at(c, 3, 0.62), c.e(3) + 0.3, 0.25, 0.2), "good");
      const e11 = c.e(4) + 0.3;
      ui.label("k1", "குளிக்க", new V3(BATH_W.x - 0.3, WL_K, BATH_W.z), win(t, tBath, e11, 0.25, 0.2), "cool");
      ui.label("k2", "துவைக்க", new V3(WASH_W.x - 0.2, WL_K, WASH_W.z + 0.2), win(t, tWash, e11, 0.25, 0.2), "cool");
      ui.label("k3", "மாடு கழுவ", new V3(YOKE.x, 0.15, YOKE.z), win(t, tCow, e11, 0.25, 0.2), "cool");
      const e12 = c.e(5) + 0.4;
      ui.label("dirt", "அழுக்கு இங்கயே", new V3(KUL.x + 0.4, WL_K, KUL.z - 0.6), win(t, at(c, 5, 0.08), e12, 0.25, 0.2), "hot");
      ui.label("clean", "சுத்தமான தண்ணி", new V3(OOR.x + 0.6, WL_O, OOR.z - 0.4), win(t, at(c, 5, 0.5), e12, 0.25, 0.2), "good");
      ui.draw.push((X, tt) => {
        // Line 9: the rules, one row per "கூடாது".
        const e9 = c.e(2) + 0.3;
        ruleCard(X, ["குளிக்கக் கூடாது", "துவைக்கக் கூடாது", "மாடு இறங்கக் கூடாது"], [win(t, at(c, 2, 0.02), e9, 0.25, 0.2), win(t, at(c, 2, 0.34), e9, 0.25, 0.2), win(t, at(c, 2, 0.64), e9, 0.25, 0.2)]);
        const p = screen(new V3(OOR.x, WL_O, OOR.z));
        sparkles(X, p.x, p.y, 200, win(t, at(c, 1, 0.3), c.e(1) + 0.3, 0.25, 0.3), tt, 8, 41);
        sparkles(X, p.x, p.y, 200, win(t, at(c, 5, 0.55), e12, 0.25, 0.3), tt, 8, 42);
        // Line 10: the hoof trail ends at the fence: a red cross there.
        const hp = screen(new V3(OOR.x + FH + 0.9, 0, OOR.z + 0.7));
        cross(X, hp.x, hp.y - 60, 100, win(t, at(c, 3, 0.8), c.e(3) + 0.3, 0.15, 0.2));
        tick(X, 860, 330, 120, win(t, at(c, 5, 0.6), e12, 0.2, 0.2));
      });
    },
  };
}

// ───────────── 16–17. Name: the whole village from above, a pin, "ஊருணி" ─────────────
function nameScene(c) {
  const M = mats();
  const scene = new THREE.Scene();
  const v = fullVillage(scene, { target: [0, 0, -2], box: 20 });
  const pin = new THREE.Group();
  const cone = mesh(new THREE.ConeGeometry(0.5, 2.2, 20), M.pin);
  cone.rotation.x = Math.PI;
  cone.position.y = 1.1;
  const hd = mesh(new THREE.SphereGeometry(0.75, 24, 16), M.pin);
  hd.position.y = 2.55;
  const dt = mesh(new THREE.SphereGeometry(0.28, 14, 10), M.pinDot);
  dt.position.set(0, 2.6, 0.62);
  pin.add(cone, hd, dt);
  pin.position.set(OOR.x - FH - 2.2, 0, OOR.z + 0.5);
  scene.add(pin);
  const pinBlob = blob(scene, pin.position.x, pin.position.z, 1.6, 1.6, 0.5);
  const keys = [
    { t: c.s(0) - 0.4, p: [11, 34, 38], l: [0, -0.6, -3] },
    { t: c.e(0), p: [9.5, 30, 34], l: [0, -0.6, -2.4] },
    { t: c.e(1) + 0.4, p: [5.5, 18.5, 24.5], l: [0.2, -0.6, -1.2] },
  ];
  const tPin = at(c, 0, 0.15), tName = at(c, 1, 0.22);
  return {
    scene,
    update(t) {
      glide(keys, t, 40);
      v.kul.water.update(t);
      v.oor.water.update(t);
      v.sc(0.75, WL_K, t);
      v.kp.suds(t, 1);
      v.kp.rip.go(t, BATH_W.x, WL_K, BATH_W.z, 1, 1.6, 1.0);
      v.kp.mud(t, MUD_K.x, WL_K, MUD_K.z, 1);
      v.et.set(lerp(DIP, UPA, 0.5 + 0.5 * Math.cos(t * 1.1)));
      const u = k(t, tPin, tPin + 0.6);
      pin.visible = u > 0.001;
      pin.position.y = (1 - u) * 3;
      pin.scale.setScalar(Math.max(0.001, u));
      pinBlob.material.opacity = 0.5 * u;
      ui.label("ram", "ராமநாதபுரம் பக்கம்", pin.position.clone().add(new V3(0, 3.3, 0)), win(t, tPin + 0.4, c.e(0) + 0.2, 0.25, 0.2), "");
      ui.label("kul", "குளம்", new V3(KUL.x + 0.4, WL_K, KUL.z - 0.6), win(t, tName + 0.4, c.e(1) + 0.4, 0.25, 0.2), "cool");
      ui.draw.push((X, tt) => {
        const a = win(t, tName, c.e(1) + 0.4, 0.3, 0.2);
        nameTag(X, "ஊருணி", 540, 300, a, { font: '96px "Head"' });
        const p = screen(new V3(OOR.x, WL_O, OOR.z));
        sparkles(X, p.x, p.y, 230, a, tt, 9, 17);
      });
    },
  };
}

/** Thumbnail: the hook frame (no labels): the clear fenced ooruni in front, the murky kulam with clothes behind. */
export const THUMB = {
  at: 3.25,
  y: 130,
  shift: 0.22,
  lines: [
    { text: "ஊருக்கு ரெண்டு குளம்", kind: "ink", size: 84 },
    { text: "ஏன் <em>தனித்தனியா?</em>", kind: "banner", size: 96 },
    { text: "ஒண்ணு <em>குடிக்க மட்டும்!</em>", kind: "banner", size: 72, y: 0, color: "#0b1d4a", stroke: "#030a1f", tilt: 0.025 },
  ],
};

export const SCENES = {
  hook: (c, tl) => hero(c, tl, "start"),
  outro: (c, tl) => hero(c, tl, "end"),
  one: oneScene,
  two: twoScene,
  name: nameScene,
};
