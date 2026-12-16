/**
 * Decrypted Things 04 "Ice Floats Why": why an ice cube floats although it is solid.
 * Build-it story: solid wax sinks in molten wax ("solid = heavy") → drop an ice cube: it floats, 1/10 out →
 * zoom in: V-shaped water molecules, close and jumbled → freezing: they hold hands (hydrogen bonds) in
 * hexagon rings with empty holes → the same water takes 9% more room → same weight, bigger size, so a
 * same-size piece of ice is lighter (balance) → lakes freeze from the top, 4 °C below, the fish live → if
 * ice sank, the lake would freeze from the bottom → "next time, look inside the ice" → the hook (loop).
 *
 * Scenes: hook and glass+outro (one hero glass: an ice cube with its hexagon lattice inside), wax, drop,
 * liquid+freeze (one molecule set), grow (two tubes), balance, lake, sink.
 */
import { THREE, V3, ui, camera, W, H, clamp01, ease, lerp, k, win, fract, hash, tex, sky, lights, box, shell, band, lathe, sprites, setSprite, dots, setDot, glide } from "/core.js";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { cross, tick, arrow, sparkles, nameTag } from "/kit/icons.js";

// ───────────── shared bits ─────────────
const at = (c, i, f) => c.s(i) + (c.e(i) - c.s(i)) * f;
const screen = (v) => {
  const p = v.clone().project(camera);
  return { x: ((p.x + 1) / 2) * W, y: ((1 - p.y) / 2) * H };
};
const std = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.55, metalness: 0, ...o });
const UP = new V3(0, 1, 0), ZZ = new V3(0, 0, 1);
const _d = new V3(), _p = new V3(), _e = new THREE.Euler(), _q = new THREE.Quaternion();

/** Table top: warm planks with a soft grain. */
function woodTex() {
  return tex(512, (g, s, r) => {
    g.fillStyle = "#f0ad62";
    g.fillRect(0, 0, s, s);
    for (let i = 0; i < 5; i++) {
      g.fillStyle = i % 2 ? "rgba(214,140,70,.35)" : "rgba(255,214,160,.25)";
      g.fillRect(0, (i * s) / 5, s, s / 5);
      g.fillStyle = "rgba(120,70,30,.35)";
      g.fillRect(0, (i * s) / 5, s, 3);
    }
    g.strokeStyle = "rgba(150,90,40,.18)";
    g.lineWidth = 2;
    for (let i = 0; i < 40; i++) {
      const y = r() * s;
      g.beginPath();
      g.moveTo(0, y);
      for (let x = 0; x <= s; x += 32) g.lineTo(x, y + Math.sin(x * 0.02 + i) * 4);
      g.stroke();
    }
  });
}
/** Ice: clear blue-white with a cloudy core, streaks and a few bubbles (like a real tray cube). */
function iceTex() {
  return tex(256, (g, s, r) => {
    g.fillStyle = "#e4f5ff";
    g.fillRect(0, 0, s, s);
    const gr = g.createRadialGradient(s / 2, s / 2, 4, s / 2, s / 2, s * 0.48);
    gr.addColorStop(0, "rgba(255,255,255,.95)");
    gr.addColorStop(0.55, "rgba(255,255,255,.35)");
    gr.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = gr;
    g.fillRect(0, 0, s, s);
    g.strokeStyle = "rgba(255,255,255,.55)";
    g.lineWidth = 2;
    for (let i = 0; i < 14; i++) {
      const a = r() * 6.28, l = 30 + r() * 60;
      g.beginPath();
      g.moveTo(s / 2, s / 2);
      g.lineTo(s / 2 + Math.cos(a) * l, s / 2 + Math.sin(a) * l);
      g.stroke();
    }
    g.strokeStyle = "rgba(255,255,255,.8)";
    for (let i = 0; i < 12; i++) {
      g.beginPath();
      g.arc(20 + r() * (s - 40), 20 + r() * (s - 40), 2 + r() * 4, 0, 7);
      g.stroke();
    }
    g.strokeStyle = "rgba(150,200,235,.6)";
    g.lineWidth = 6;
    g.strokeRect(3, 3, s - 6, s - 6);
  });
}
/** Lake water: light (cold, near the top) to deep blue (4 °C, at the bottom). */
function lakeTex() {
  return tex(256, (g, s) => {
    const gr = g.createLinearGradient(0, 0, 0, s);
    gr.addColorStop(0, "#a6e0ff");
    gr.addColorStop(1, "#1f62c4");
    g.fillStyle = gr;
    g.fillRect(0, 0, s, s);
  });
}
let MAT = null, ICE_T = null;
function mats() {
  if (MAT) return MAT;
  ICE_T = iceTex();
  MAT = {
    table: std(0xffffff, { roughness: 0.65, map: woodTex() }),
    glass: new THREE.MeshPhysicalMaterial({ color: 0xf2faff, roughness: 0.04, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.04, transparent: true, opacity: 0.2, depthWrite: false, side: THREE.DoubleSide }),
    shine: new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.38, depthWrite: false, side: THREE.DoubleSide }),
    shine2: new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.22, depthWrite: false, side: THREE.DoubleSide }),
    rim: std(0xffffff, { roughness: 0.15, transparent: true, opacity: 0.8 }),
    O: std(0xff3b30, { roughness: 0.3 }),
    H: std(0xf6f8fc, { roughness: 0.3 }),
    bond: std(0xffc21a, { roughness: 0.35 }),
    candle: std(0xfff1d0, { roughness: 0.7 }),
    wick: std(0x2b2b2b, { roughness: 0.8 }),
    flame: std(0xffb020, { emissive: 0xff8a00, emissiveIntensity: 0.9, roughness: 0.4 }),
    waxDot: std(0xa8541a, { roughness: 0.45 }),
    mark: std(0x14213d, { roughness: 0.5 }),
    brass: std(0xd8a23a, { roughness: 0.35, metalness: 0.4 }),
    beam: std(0x2f5fb3, { roughness: 0.45 }),
    stand: std(0x24324f, { roughness: 0.5 }),
    pan: std(0xe9eef3, { roughness: 0.3, metalness: 0.3 }),
    waterBlock: std(0x3aa6ff, { roughness: 0.15, transparent: true, opacity: 0.88 }),
    earth: std(0x8b5a2b, { roughness: 0.95 }),
    earthDark: std(0x6e4520, { roughness: 0.95 }),
    snow: std(0xffffff, { roughness: 0.8 }),
    pine: std(0x2e8b57, { roughness: 0.8 }),
    trunk: std(0x6b4423, { roughness: 0.9 }),
    stone: std(0x9aa3ad, { roughness: 0.9 }),
    weed: std(0x3aa655, { roughness: 0.8 }),
    fish: std(0xff8a1f, { roughness: 0.45 }),
    fish2: std(0xffd23c, { roughness: 0.45 }),
    fin: std(0xe0531a, { roughness: 0.5 }),
    eye: std(0xffffff, { roughness: 0.3 }),
    pupil: std(0x111111, { roughness: 0.3 }),
  };
  return MAT;
}
const iceMat = (opacity = 0.86) => new THREE.MeshPhysicalMaterial({ color: 0xf6fcff, map: (mats(), ICE_T), roughness: 0.12, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.08, transparent: true, opacity });
const waterMat = (color = 0x3aa6ff, opacity = 0.36) => new THREE.MeshPhysicalMaterial({ color, roughness: 0.06, metalness: 0, clearcoat: 1, transparent: true, opacity, depthWrite: false, side: THREE.DoubleSide });
function mesh(g, m, shadow = false) {
  const o = new THREE.Mesh(g, m);
  o.castShadow = o.receiveShadow = shadow;
  return o;
}
let SPH = null, CYL = null;
const sph = () => (SPH ??= new THREE.SphereGeometry(1, 22, 14));
const cyl = () => (CYL ??= new THREE.CylinderGeometry(1, 1, 1, 14));
const mixHex = (a, b, f) => {
  const pa = [1, 3, 5].map((i) => parseInt(a.slice(i, i + 2), 16)), pb = [1, 3, 5].map((i) => parseInt(b.slice(i, i + 2), 16));
  return `rgb(${pa.map((v, j) => Math.round(v + (pb[j] - v) * f)).join(",")})`;
};

/** A kitchen table in front of a soft sky gradient, toy daylight. Table top at y = 0. */
function kitchen(scene, bg = ["#62b3f6", "#e8f5ff"]) {
  scene.background = sky(bg[0], bg[1]);
  lights(scene, { sun: [1.6, 3.2, 2.6], target: [0, 0.5, 0], color: 0xffffff, power: 2.1, hemi: [0xffffff, 0x8a93a6, 0.85], box: 1.7, env: 0.55 });
  const top = box(4.4, 0.1, 2.6, mats().table, 0, -0.05, -0.3, scene);
  top.castShadow = false;
  return top;
}

/**
 * A drinking glass (lathe shell) with a liquid inside, `level` high. Two shine strips and a rim so the
 * glass reads. setLevel(l) moves the liquid surface (the liquid scales about its bottom).
 */
function glassCup(scene, { R = 0.34, Hh = 1.05, level = 0.8, liquid = null, x = 0, z = 0, ctl = null, thick = 0.016 } = {}) {
  const M = mats();
  const g = new THREE.Group();
  const sh = shell(ctl ?? [[0, 0], [R - 0.035, 0.004], [R - 0.022, 0.2], [R, Hh]], thick);
  const cup = lathe(sh.section, M.glass, undefined, 64);
  cup.castShadow = cup.receiveShadow = false;
  cup.renderOrder = 4;
  g.add(cup);
  const rim = mesh(new THREE.TorusGeometry(R - thick / 2, thick * 0.55, 10, 64), M.rim);
  rim.rotation.x = Math.PI / 2;
  rim.position.y = Hh;
  rim.renderOrder = 4;
  g.add(rim);
  const pts = sh.outer.filter((p) => p.y > 0.1 && p.y < Hh - 0.06).map((p) => new THREE.Vector2(p.x + 0.003, p.y));
  for (const [st, len, m] of [[-0.78, 0.15, M.shine], [-0.5, 0.05, M.shine2], [0.62, 0.06, M.shine2]]) {
    const s = lathe(pts, m, [st, len], 6);
    s.castShadow = s.receiveShadow = false;
    s.renderOrder = 5;
    g.add(s);
  }
  let water = null;
  if (liquid) {
    const geo = new THREE.LatheGeometry(band(sh.inner, thick + 0.002, level), 64);
    geo.translate(0, -(thick + 0.002), 0);
    water = mesh(geo, liquid);
    water.position.y = thick + 0.002;
    water.renderOrder = 3;
    g.add(water);
  }
  g.position.set(x, 0, z);
  scene.add(g);
  const b = thick + 0.002;
  return { group: g, sh, water, setLevel: (l) => water && (water.scale.y = Math.max(0.001, (l - b) / (level - b))) };
}

const ICE_S = 0.3;
/** A tray ice cube with rounded edges. */
function iceCube(mat, s = ICE_S, hy = s) {
  const m = mesh(new RoundedBoxGeometry(s, hy, s, 4, s * 0.14), mat);
  m.renderOrder = 2;
  return m;
}

// ───────────── water molecules and the ice lattice ─────────────
const HALF = ((104.5 / 2) * Math.PI) / 180;
/** One water molecule: a red oxygen and two white hydrogens in a V (bisector = local +y). */
function molecule(sc = 1) {
  const M = mats();
  const g = new THREE.Group();
  const o = mesh(sph(), M.O);
  o.scale.setScalar(0.11 * sc);
  g.add(o);
  for (const s of [1, -1]) {
    const h = mesh(sph(), M.H);
    h.scale.setScalar(0.07 * sc);
    h.position.set(s * Math.sin(HALF) * 0.14 * sc, Math.cos(HALF) * 0.14 * sc, 0);
    g.add(h);
  }
  return g;
}
/**
 * A honeycomb patch (pointy-top hexagons, side a) clipped to |x| ≤ hw, |y| ≤ hh; the two sub-lattices sit
 * at z = ±pucker (ice layers are puckered). → { verts, bonds, hexes (full rings: centre + 6 ids), nbrs }.
 */
function honey(a, hw, hh, pucker) {
  const S3 = Math.sqrt(3);
  const all = [], key = new Map(), raw = [];
  const vid = (x, y, z) => {
    const kk = `${Math.round(x * 2000)}|${Math.round(y * 2000)}`;
    if (!key.has(kk)) {
      key.set(kk, all.length);
      all.push(new V3(x, y, z));
    }
    return key.get(kk);
  };
  for (let r = -14; r <= 14; r++)
    for (let q = -14; q <= 14; q++) {
      const cx = (q + (r & 1 ? 0.5 : 0)) * S3 * a, cy = r * 1.5 * a;
      if (Math.abs(cx) > hw + a || Math.abs(cy) > hh + a) continue;
      const ids = [];
      for (let j = 0; j < 6; j++) {
        const ang = Math.PI / 6 + (j * Math.PI) / 3;
        ids.push(vid(cx + a * Math.cos(ang), cy + a * Math.sin(ang), j % 2 === 0 ? pucker : -pucker));
      }
      raw.push({ c: new V3(cx, cy, 0), ids });
    }
  const map = new Map(), verts = [];
  all.forEach((v, i) => {
    if (Math.abs(v.x) <= hw && Math.abs(v.y) <= hh) {
      map.set(i, verts.length);
      verts.push(v);
    }
  });
  const bonds = [], seen = new Set();
  const hexes = [];
  for (const h of raw) {
    let full = true;
    for (let j = 0; j < 6; j++) {
      const a0 = h.ids[j], b0 = h.ids[(j + 1) % 6];
      if (!map.has(a0) || !map.has(b0)) {
        full = false;
        continue;
      }
      const i = map.get(a0), jj = map.get(b0);
      const kk = i < jj ? `${i}-${jj}` : `${jj}-${i}`;
      if (!seen.has(kk)) {
        seen.add(kk);
        bonds.push([i, jj]);
      }
    }
    if (full) hexes.push({ c: h.c, ids: h.ids.map((x) => map.get(x)) });
  }
  const nbrs = verts.map(() => []);
  for (const [i, j] of bonds) {
    nbrs[i].push(j);
    nbrs[j].push(i);
  }
  return { verts, bonds, hexes, nbrs };
}
/** The turn that points a molecule's two hydrogens along two of its lattice bonds. */
function latticeQuat(L, i) {
  const p = L.verts[i];
  let dirs = L.nbrs[i].map((j) => L.verts[j].clone().sub(p).normalize());
  if (dirs.length === 3) dirs.splice(Math.floor(hash(i, 7) * 3), 1);
  if (dirs.length === 0) dirs.push(new V3(0, 1, 0));
  if (dirs.length === 1) dirs.push(dirs[0].clone().applyAxisAngle(ZZ, 2.094));
  const m = dirs[0].clone().add(dirs[1]).normalize();
  const n = dirs[0].clone().cross(dirs[1]);
  if (n.lengthSq() < 1e-8) n.copy(ZZ);
  n.normalize();
  const x = m.clone().cross(n).normalize();
  return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, m, n));
}
/** Place a bond stick between a and b, leaving `gap` for the atoms; grow 0–1 from the middle. */
function placeBond(m, a, b, r, gap, grow = 1) {
  _d.subVectors(b, a);
  const len = _d.length();
  _d.divideScalar(len || 1);
  m.position.addVectors(a, b).multiplyScalar(0.5);
  m.quaternion.setFromUnitVectors(UP, _d);
  m.scale.set(r, Math.max(0.0001, (len - gap) * grow), r);
  m.visible = grow > 0.01;
}
/** A small static ice lattice (for inside the hero ice cube). */
function latticeGroup(a, hw, hh, pucker, sc, bondR) {
  const L = honey(a, hw, hh, pucker);
  const g = new THREE.Group();
  L.verts.forEach((p, i) => {
    const m = molecule(sc);
    m.position.copy(p);
    m.quaternion.copy(latticeQuat(L, i));
    g.add(m);
  });
  for (const [i, j] of L.bonds) {
    const b = mesh(cyl(), mats().bond);
    placeBond(b, L.verts[i], L.verts[j], bondR, 0.2 * sc);
    g.add(b);
  }
  return { group: g, L };
}

// ───────────── hook + glass/outro: the hero glass, an ice cube with its lattice, a red ring ─────────────
const L0 = 0.745, L1 = 0.8; // water level before / after the ice goes in
const FLOAT_Y = L1 + 0.083 * ICE_S - ICE_S / 2; // ice floats with ~1/10 out
const P0 = { p: [0.55, 1.2, 2.75], l: [0, 0.6, 0] };
const P1 = { p: [0.1, 0.83, 1.05], l: [0, 0.68, 0] };
/**
 * "start" (hook, 1 line): from P0 the camera pushes in on the ice; the red ring circles one empty hexagon.
 * "end" (glass + outro, 2 lines): a wide shot of the glass glides to P0 while the ice turns see-through
 * ("look inside"), then the very same push and ring as the hook, so the video loops.
 */
function hero(c, tl, mode) {
  const scene = new THREE.Scene();
  kitchen(scene);
  const gl = glassCup(scene, { level: L1, liquid: waterMat() });
  const im = iceMat(0.42);
  const ice = iceCube(im);
  ice.position.set(0, FLOAT_Y, 0);
  ice.rotation.set(0.04, 0.22, 0.03);
  scene.add(ice);
  const lat = latticeGroup(0.042, 0.112, 0.112, 0.006, 0.1, 0.0035);
  lat.group.position.z = 0.06;
  ice.add(lat.group);
  // A second, smaller cube behind (a real glass of ice water).
  const ice2 = iceCube(iceMat(0.8), 0.22);
  ice2.position.set(-0.16, L1 + 0.083 * 0.22 - 0.11, -0.17);
  ice2.rotation.set(0.05, -0.5, 0.02);
  scene.add(ice2);
  scene.updateMatrixWorld(true);
  const holeHex = lat.L.hexes.slice().sort((a, b) => a.c.lengthSq() - b.c.lengthSq())[0];
  const hole = lat.group.localToWorld(holeHex.c.clone());
  const holeEdge = lat.group.localToWorld(holeHex.c.clone().add(new V3(0.04, 0, 0)));
  const L = mode === "end" ? 1 : 0; // the hook line inside this group
  const t0 = mode === "end" ? c.s(1) - 0.35 : 0;
  const keys = [{ t: t0, ...P0 }, { t: c.e(L) + 0.3, ...P1 }];
  if (mode === "end") keys.unshift({ t: c.s(0) - 0.4, p: [-1.05, 1.5, 3.5], l: [0, 0.55, 0] });
  const ringA = (t) => win(t, c.s(L) + 0.3, c.e(L) + 0.8, 0.2, 0.3);
  return {
    scene,
    update(t) {
      glide(keys, t, 36);
      gl.setLevel(L1);
      ice.position.y = FLOAT_Y + Math.sin(t * 1.4) * 0.004;
      ice2.position.y = L1 + 0.083 * 0.22 - 0.11 + Math.sin(t * 1.7 + 1) * 0.004;
      // "Look inside": the ice clears so the lattice shows (end mode, line 17).
      im.opacity = mode === "end" ? lerp(0.86, 0.42, k(t, at(c, 0, 0.45), c.e(0) + 0.2)) : 0.42;
      if (mode === "end") {
        const sa = win(t, at(c, 0, 0.55), c.e(0) + 0.3, 0.2, 0.3);
        ui.draw.push((X, tt) => {
          const p = screen(ice.position);
          sparkles(X, p.x, p.y, 120, sa, tt, 7, 31);
        });
      }
      const a = ringA(t);
      if (a < 0.003) return;
      ui.draw.push((X, tt) => {
        const p = screen(hole), q = screen(holeEdge);
        const r = Math.max(40, Math.hypot(q.x - p.x, q.y - p.y) * 1.15) * (1 + 0.06 * Math.sin(tt * 7));
        X.save();
        X.globalAlpha = a;
        X.lineWidth = 14;
        X.strokeStyle = "#ff2d20";
        X.shadowColor = "rgba(0,0,0,.35)";
        X.shadowBlur = 12;
        X.beginPath();
        X.arc(p.x, p.y, r * (0.7 + 0.3 * ease(a)), 0, Math.PI * 2);
        X.stroke();
        X.restore();
        arrow(X, p.x + r + 150, p.y - r - 150, Math.atan2(1, -1), 170, a, "#ff2d20", 30);
        sparkles(X, p.x, p.y, r * 1.6, a, tt, 6, 21);
      });
    },
  };
}

// ───────────── 2–4. Wax: a solid block sinks in molten wax; packed vs loose particles ─────────────
function wax(c) {
  const M = mats();
  const scene = new THREE.Scene();
  kitchen(scene, ["#ffad66", "#fff3e3"]);
  const LV = 0.72;
  const liq = waterMat(0xff9418, 0.52);
  glassCup(scene, { level: LV, liquid: liq });
  // A candle beside the jar (what the wax is).
  const cg = new THREE.Group();
  const body = mesh(new THREE.CylinderGeometry(0.075, 0.08, 0.46, 32), M.candle, true);
  body.position.y = 0.23;
  const wick = mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.05, 8), M.wick);
  wick.position.y = 0.485;
  const flame = mesh(sph(), M.flame);
  flame.scale.set(0.032, 0.07, 0.032);
  flame.position.y = 0.56;
  cg.add(body, wick, flame);
  cg.position.set(-0.62, 0, -0.32);
  scene.add(cg);
  // The solid block (it turns see-through for the x-ray on line 4).
  const S = 0.24;
  const blockM = new THREE.MeshStandardMaterial({ color: 0xfff6dc, roughness: 0.5, transparent: true, opacity: 1 });
  const block = mesh(new RoundedBoxGeometry(S, S, S, 3, 0.03), blockM);
  block.renderOrder = 1;
  block.castShadow = true;
  const edgeM = new THREE.LineBasicMaterial({ color: 0xb8692a, transparent: true, opacity: 0.9 });
  block.add(new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(S * 0.995, S * 0.995, S * 0.995)), edgeM));
  scene.add(block);
  const ripple = mesh(new THREE.TorusGeometry(1, 0.06, 8, 48), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, depthWrite: false }));
  ripple.rotation.x = Math.PI / 2;
  ripple.position.y = LV + 0.004;
  ripple.renderOrder = 5;
  scene.add(ripple);
  const packed = dots(scene, 64, M.waxDot, 0.019, 10);
  const loose = dots(scene, 30, M.waxDot, 0.019, 10);
  packed.castShadow = loose.castShadow = false;
  const yTop = 1.3, yBot = 0.018 + S / 2 + 0.004;
  const tPop0 = at(c, 0, 0.12), tPop1 = at(c, 0, 0.35), tF0 = at(c, 0, 0.6), tHit = at(c, 0, 0.92), tBot = at(c, 1, 0.45);
  const tX0 = at(c, 2, 0.05), tX1 = at(c, 2, 0.3);
  const keys = [
    { t: c.s(0) - 0.4, p: [0.9, 1.35, 3.2], l: [0, 0.75, 0] },
    { t: c.e(0), p: [0.62, 1.2, 2.8], l: [0, 0.68, 0] },
    { t: at(c, 2, 0.4), p: [0.28, 0.9, 1.95], l: [0, 0.45, 0] },
    { t: c.e(2) + 0.5, p: [0.16, 0.85, 1.8], l: [0, 0.44, 0] },
  ];
  return {
    scene,
    update(t) {
      glide(keys, t, 36);
      const pop = k(t, tPop0, tPop1);
      block.visible = pop > 0.01;
      block.scale.setScalar(Math.max(0.001, pop * (1 + 0.15 * Math.sin(pop * Math.PI))));
      const u = clamp01((t - tF0) / (tHit - tF0));
      const yFall = lerp(yTop, LV, u * u);
      const y = t < tHit ? yFall + (t < tF0 ? Math.sin(t * 2) * 0.015 : 0) : lerp(LV, yBot, k(t, tHit, tBot));
      block.position.set(0, y, 0);
      block.rotation.set(0.1 * (1 - k(t, tHit, tBot)), 0.3 + 0.2 * k(t, tF0, tBot), 0);
      // Ripple on the surface where it goes in.
      const rs = clamp01((t - tHit) / 0.9);
      ripple.visible = t > tHit && rs < 1;
      ripple.scale.set(0.12 + rs * 0.2, 0.12 + rs * 0.2, 0.05);
      ripple.material.opacity = 0.8 * (1 - rs);
      // Line 4: x-ray: packed dots in the solid, loose jiggling ones in the liquid.
      const xr = k(t, tX0, tX1);
      blockM.opacity = 1 - 0.7 * xr;
      let n = 0;
      for (let a = 0; a < 4; a++)
        for (let b = 0; b < 4; b++)
          for (let cc = 0; cc < 4; cc++) {
            const s = xr * block.scale.x;
            if (s < 0.01) setDot(packed, n++, 0, -99, 0, 0.0001);
            else setDot(packed, n++, (a - 1.5) * 0.052 + Math.sin(t * 9 + n) * 0.002, y + (b - 1.5) * 0.052, (cc - 1.5) * 0.052, s);
          }
      packed.instanceMatrix.needsUpdate = true;
      for (let i = 0; i < 30; i++) {
        if (xr < 0.01) {
          setDot(loose, i, 0, -99, 0, 0.0001);
          continue;
        }
        const ang = hash(i, 11) * 6.28 + t * (0.4 + hash(i, 12) * 0.6);
        const rad = 0.17 + hash(i, 13) * 0.11;
        const yy = 0.32 + hash(i, 14) * 0.34 + Math.sin(t * 2.2 + i) * 0.03;
        setDot(loose, i, Math.cos(ang) * rad, yy, Math.sin(ang) * rad, xr);
      }
      loose.instanceMatrix.needsUpdate = true;
      // Labels and icons.
      const aSink = win(t, at(c, 1, 0.05), c.e(1) + 0.3, 0.25, 0.2);
      ui.label("sink", "மூழ்கிடுச்சு", new V3(0, yBot + S / 2 + 0.02, 0), aSink, "hot");
      const p = screen(new V3(0.42, 0.7, 0));
      ui.draw.push((X) => {
        arrow(X, p.x, p.y - 120, Math.PI / 2, 260, aSink, "#ffffff", 34);
        nameTag(X, "கெட்டி = கனம்", 540, 390, win(t, at(c, 1, 0.5), c.e(1) + 0.3, 0.2, 0.2), { border: "#ff6b1a" });
      });
      const ax = win(t, tX1 - 0.1, c.e(2) + 0.4, 0.25, 0.2);
      ui.label("pk", "நெருக்கம்", new V3(-0.02, yBot + S / 2 + 0.02, 0), ax, "hot");
      ui.label("ls", "தளர்வு", new V3(0.2, LV - 0.02, 0.12), ax, "cool");
    },
  };
}

// ───────────── 5–6. The ice cube goes in: dips, bobs up, floats with ~1/10 out ─────────────
function drop(c) {
  const scene = new THREE.Scene();
  kitchen(scene);
  const gl = glassCup(scene, { level: L1, liquid: waterMat() });
  const ice = iceCube(iceMat(0.86));
  scene.add(ice);
  const ripple = mesh(new THREE.TorusGeometry(1, 0.05, 8, 48), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, depthWrite: false }));
  ripple.rotation.x = Math.PI / 2;
  ripple.renderOrder = 5;
  scene.add(ripple);
  const splash = sprites(scene, 12, { color: 0xdff4ff });
  const tPop0 = at(c, 0, 0.06), tPop1 = at(c, 0, 0.28), tF0 = at(c, 0, 0.82), tHit = c.e(0) + 0.12;
  const yTop = 1.42, yHit = L0 + ICE_S / 2;
  // Damped bob after the hit (continuous with the fall).
  const A = yHit - FLOAT_Y, v0 = -1.2, beta = 2.2, om = 6.2;
  const B = (v0 + beta * A) / om;
  const iceY = (t) => {
    if (t < tF0) return yTop + Math.sin(t * 2) * 0.012;
    if (t < tHit) {
      const u = (t - tF0) / (tHit - tF0);
      return lerp(yTop, yHit, u * u);
    }
    const s = t - tHit;
    return FLOAT_Y + Math.exp(-beta * s) * (A * Math.cos(om * s) + B * Math.sin(om * s));
  };
  const keys = [
    { t: c.s(0) - 0.4, p: [0.6, 1.35, 3.3], l: [0, 0.8, 0] },
    { t: at(c, 1, 0.15), p: [0.42, 1.1, 2.6], l: [0, 0.72, 0] },
    { t: at(c, 1, 0.55), p: [0.12, 0.88, 1.8], l: [0, 0.72, 0] },
    { t: c.e(1) + 0.5, p: [0.08, 0.86, 1.7], l: [0, 0.72, 0] },
  ];
  return {
    scene,
    update(t) {
      glide(keys, t, 36);
      const pop = k(t, tPop0, tPop1);
      ice.visible = pop > 0.01;
      ice.scale.setScalar(Math.max(0.001, pop * (1 + 0.15 * Math.sin(pop * Math.PI))));
      const y = iceY(t);
      ice.position.set(0, y, 0);
      const s = Math.max(0, t - tHit);
      ice.rotation.set(0.05, 0.25 + 0.3 * k(t, tF0, tHit + 1), t > tHit ? 0.1 * Math.exp(-s * 1.5) * Math.sin(s * 5) : 0);
      // Water rises with the part of the ice under the surface.
      const sub = Math.min(1.09, clamp01((L1 - (y - ICE_S / 2)) / ICE_S) / 0.917);
      gl.setLevel(L0 + (L1 - L0) * sub);
      // Splash and a ripple.
      const rs = clamp01(s / 1.0);
      ripple.visible = t > tHit && rs < 1;
      ripple.position.y = L1 + 0.004;
      ripple.scale.set(0.22 + rs * 0.12, 0.22 + rs * 0.12, 0.05);
      ripple.material.opacity = 0.85 * (1 - rs);
      splash.forEach((sp, i) => {
        const ss = s - hash(i, 3) * 0.08;
        const ang = (i / 12) * 6.28 + hash(i, 4);
        const live = t > tHit && ss > 0 && ss < 0.6;
        const rr = 0.17 + ss * (0.25 + hash(i, 5) * 0.2);
        setSprite(sp, Math.cos(ang) * rr, L1 + ss * (1.4 + hash(i, 6)) - 4.5 * ss * ss, Math.sin(ang) * rr, 0.045, live ? 0.95 * (1 - ss / 0.6) : 0);
      });
      // Line 5: "should sink?": a down arrow and a question.
      const aQ = win(t, at(c, 0, 0.3), tF0 + 0.1, 0.25, 0.15);
      ui.label("q", "மூழ்குமா?", new V3(0, y + ICE_S / 2 + 0.02, 0), aQ, "hot");
      const pi = screen(new V3(0.3, y, 0));
      ui.draw.push((X) => arrow(X, pi.x + 40, pi.y - 60, Math.PI / 2, 230, aQ, "#ffffff", 32));
      // Line 6: it floats! a tick, then the 1/10 above / 9/10 below bracket.
      const aF = win(t, at(c, 1, 0.08), c.e(1) + 0.4, 0.25, 0.2);
      ui.label("f", "மிதக்குது!", new V3(0, y + ICE_S / 2 + 0.02, 0), win(t, at(c, 1, 0.08), at(c, 1, 0.5), 0.25, 0.2), "good");
      ui.draw.push((X) => tick(X, 540, 400, 130, win(t, at(c, 1, 0.1), at(c, 1, 0.55), 0.15, 0.2)));
      const aB = win(t, at(c, 1, 0.55), c.e(1) + 0.4, 0.25, 0.2);
      if (aB > 0.003 && aF > 0.003)
        ui.draw.push((X) => {
          const xw = -0.2;
          const top = screen(new V3(xw, y + ICE_S / 2, 0.1)), wl = screen(new V3(xw, L1, 0.1)), bot = screen(new V3(xw, y - ICE_S / 2, 0.1));
          const bx = Math.min(top.x, wl.x, bot.x) - 10;
          X.save();
          X.globalAlpha = aB;
          X.lineCap = "round";
          for (const [y0, y1, col, txt] of [[top.y, wl.y, "#ffd23c", "1/10"], [wl.y, bot.y, "#ffffff", "9/10"]]) {
            X.strokeStyle = "#14213d";
            X.lineWidth = 16;
            X.beginPath();
            X.moveTo(bx, y0 + 4);
            X.lineTo(bx, y1 - 4);
            X.stroke();
            X.strokeStyle = col;
            X.lineWidth = 9;
            X.stroke();
            X.font = '62px "Pop"';
            X.textAlign = "right";
            X.textBaseline = "middle";
            X.lineWidth = 12;
            X.lineJoin = "round";
            X.strokeStyle = "#14213d";
            const ty = Math.min((y0 + y1) / 2, y0 + 60);
            X.strokeText(txt, bx - 24, txt === "1/10" ? y0 - 10 : (y0 + y1) / 2);
            X.fillStyle = col;
            X.fillText(txt, bx - 24, txt === "1/10" ? y0 - 10 : (y0 + y1) / 2);
            void ty;
          }
          // the water line
          X.setLineDash([18, 12]);
          X.strokeStyle = "#ffffff";
          X.lineWidth = 5;
          X.beginPath();
          X.moveTo(bx, wl.y);
          X.lineTo(screen(new V3(0.34, L1, 0.1)).x, wl.y);
          X.stroke();
          X.restore();
        });
    },
  };
}

// ───────────── 7–10. Molecules: one V, the jumbled liquid, then the hexagon lattice ─────────────
function mol(c) {
  const scene = new THREE.Scene();
  lights(scene, { sun: [2, 4, 6], target: [0, 0, 0], color: 0xffffff, power: 2.2, hemi: [0xffffff, 0x6f8fb0, 0.95], box: 4, env: 0.6 });
  const A = 0.42, HW = 1.5, HH = 2.05;
  const L = honey(A, HW, HH, 0.07);
  const N = L.verts.length;
  // Jumbled liquid spots: a jittered grid (a little smaller than the lattice), shuffled, matched by rows.
  const w = HW * 2 * 0.9, h = HH * 2 * 0.9;
  const cols = Math.max(1, Math.round(Math.sqrt((N * w) / h)));
  const rows = Math.ceil(N / cols) + 1;
  let cells = [];
  for (let r = 0; r < rows; r++)
    for (let q = 0; q < cols; q++) {
      const id = r * 37 + q;
      cells.push({
        x: ((q + 0.5) / cols - 0.5) * w + (hash(id, 1) - 0.5) * (w / cols) * 0.55,
        y: ((r + 0.5) / rows - 0.5) * h + (hash(id, 2) - 0.5) * (h / rows) * 0.55,
        z: (hash(id, 3) - 0.5) * 0.6,
        s: hash(id, 4),
      });
    }
  cells.sort((a, b) => a.s - b.s);
  cells = cells.slice(0, N);
  const keyOf = (p) => Math.round(p.y * 3) * 100 + p.x;
  cells.sort((a, b) => keyOf(a) - keyOf(b));
  const order = L.verts.map((v, i) => ({ i, x: v.x, y: v.y })).sort((a, b) => keyOf(a) - keyOf(b));
  const liq = new Array(N);
  order.forEach((o, n) => (liq[o.i] = new V3(cells[n].x, cells[n].y, cells[n].z)));
  const mols = [], qL = [];
  for (let i = 0; i < N; i++) {
    const m = molecule(1);
    scene.add(m);
    mols.push(m);
    qL.push(latticeQuat(L, i));
  }
  const bondMs = L.bonds.map(() => {
    const b = mesh(cyl(), mats().bond);
    scene.add(b);
    return b;
  });
  // The molecule we zoom in on: the one nearest the middle.
  let iF = 0;
  liq.forEach((p, i) => {
    if (p.lengthSq() < liq[iF].lengthSq()) iF = i;
  });
  const F = liq[iF];
  // Line 7: the molecule in focus turns its V flat to the camera.
  const QF = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0.12, 0));
  // Holes to point at on line 10: the three full rings nearest the middle.
  const holes = L.hexes.slice().sort((a, b) => a.c.lengthSq() - b.c.lengthSq()).slice(0, 3);
  const keys = [
    { t: c.s(0) - 0.4, p: [F.x + 0.9, F.y + 0.6, F.z + 4.0], l: [F.x, F.y, F.z] },
    { t: at(c, 0, 0.5), p: [F.x + 0.35, F.y + 0.25, F.z + 2.5], l: [F.x, F.y + 0.02, F.z] },
    { t: c.e(0) + 0.1, p: [F.x + 0.28, F.y + 0.2, F.z + 2.35], l: [F.x, F.y + 0.02, F.z] },
    { t: at(c, 1, 0.75), p: [0.9, 0.5, 9.0], l: [0, -0.15, 0] },
    { t: c.e(3) + 0.5, p: [-0.75, 0.4, 8.6], l: [0, -0.15, 0] },
  ];
  const tFr0 = at(c, 2, 0.05), tFr1 = at(c, 2, 0.55), tB0 = at(c, 2, 0.4), tB1 = at(c, 2, 0.8);
  return {
    scene,
    update(t) {
      const f = k(t, tFr0, tFr1);
      const gB = k(t, tB0, tB1);
      ui.backdrop = (X) => {
        const g = X.createLinearGradient(0, 0, 0, H);
        g.addColorStop(0, mixHex("#2f86d8", "#5fb0ec", f));
        g.addColorStop(1, mixHex("#93d3ff", "#e6f6ff", f));
        X.fillStyle = g;
        X.fillRect(0, 0, W, H);
      };
      glide(keys, t, 36);
      const wob = 1 - f;
      const faceF = 1 - k(t, c.e(0) + 0.1, at(c, 1, 0.45));
      for (let i = 0; i < N; i++) {
        const b = liq[i];
        _p.set(
          b.x + (Math.sin(t * 1.9 + i * 1.7) * 0.07 + Math.sin(t * 0.7 + i) * 0.05) * wob,
          b.y + (Math.cos(t * 1.6 + i * 2.3) * 0.07 + Math.cos(t * 0.5 + i * 0.4) * 0.05) * wob,
          b.z + Math.sin(t * 1.3 + i) * 0.06 * wob
        );
        _p.lerp(L.verts[i], f);
        _p.x += Math.sin(t * 11 + i * 3.1) * 0.006 * f;
        mols[i].position.copy(_p);
        _e.set(hash(i, 5) * 6 + t * (0.5 + hash(i, 6)), hash(i, 7) * 6 + t * (0.4 + hash(i, 8) * 0.8), hash(i, 9) * 6 + t * 0.3);
        _q.setFromEuler(_e).slerp(qL[i], f);
        if (i === iF) _q.slerp(QF, faceF * (1 - f));
        mols[i].quaternion.copy(_q);
      }
      L.bonds.forEach(([i, j], n) => placeBond(bondMs[n], mols[i].position, mols[j].position, 0.032, 0.2, gB));
      // Line 7: the V of the molecule in focus.
      const mF = mols[iF];
      mF.updateMatrixWorld(true);
      const aV = win(t, at(c, 0, 0.5), c.e(0) + 0.25, 0.25, 0.2);
      const oW = mF.localToWorld(new V3(0, 0, 0));
      const h1 = mF.localToWorld(new V3(Math.sin(HALF) * 0.14, Math.cos(HALF) * 0.14, 0));
      const h2 = mF.localToWorld(new V3(-Math.sin(HALF) * 0.14, Math.cos(HALF) * 0.14, 0));
      ui.label("o", "ஆக்சிஜன்", oW.clone().add(new V3(0, -0.3, 0)), win(t, at(c, 0, 0.2), c.e(0) + 0.2, 0.25, 0.2), "hot");
      ui.label("h", "ஹைட்ரஜன்", h1, win(t, at(c, 0, 0.3), c.e(0) + 0.2, 0.25, 0.2), "cool");
      if (aV > 0.003)
        ui.draw.push((X) => {
          const a = screen(h1), o = screen(oW), b = screen(h2);
          X.save();
          X.globalAlpha = aV;
          X.lineCap = X.lineJoin = "round";
          X.strokeStyle = "#14213d";
          X.lineWidth = 22;
          X.beginPath();
          X.moveTo(a.x, a.y);
          X.lineTo(o.x, o.y);
          X.lineTo(b.x, b.y);
          X.stroke();
          X.strokeStyle = "#ffd23c";
          X.lineWidth = 12;
          X.stroke();
          X.restore();
        });
      // Line 8: close and jumbled.
      ui.label("liq", "நெருக்கம், கலைஞ்சு", new V3(0, HH * 0.9 + 0.1, 0), win(t, at(c, 1, 0.65), c.e(1) + 0.2, 0.25, 0.2), "cool");
      // Line 9: hands held: the name.
      ui.draw.push((X) => nameTag(X, "ஹைட்ரஜன் பாண்ட்", 540, 330, win(t, at(c, 2, 0.7), c.e(2) + 0.3, 0.2, 0.2), { border: "#ffc21a" }));
      // Line 10: one ring traced, then the empty holes light up.
      const aR = k(t, at(c, 3, 0.05), at(c, 3, 0.45));
      const aH = win(t, at(c, 3, 0.45), c.e(3) + 0.5, 0.25, 0.2);
      const aE = win(t, at(c, 3, 0.05), c.e(3) + 0.5, 0.2, 0.2);
      if (aE > 0.003)
        ui.draw.push((X, tt) => {
          X.save();
          holes.forEach((hx, n) => {
            const pts = hx.ids.map((id) => screen(L.verts[id]));
            if (n === 0) {
              // trace the six sides one by one
              X.globalAlpha = aE;
              X.lineCap = X.lineJoin = "round";
              X.strokeStyle = "#ffffff";
              X.lineWidth = 12;
              const segs = aR * 6;
              X.beginPath();
              X.moveTo(pts[0].x, pts[0].y);
              for (let j = 1; j <= 6; j++) {
                const fr = clamp01(segs - (j - 1));
                if (fr <= 0) break;
                const p0 = pts[j - 1], p1 = pts[j % 6];
                X.lineTo(lerp(p0.x, p1.x, fr), lerp(p0.y, p1.y, fr));
              }
              X.stroke();
            }
            if (aH > 0.003) {
              X.globalAlpha = aH * 0.5;
              X.fillStyle = "#ffffff";
              X.beginPath();
              pts.forEach((p, j) => (j ? X.lineTo(p.x, p.y) : X.moveTo(p.x, p.y)));
              X.closePath();
              X.fill();
            }
          });
          X.restore();
          const c0 = screen(holes[0].c);
          sparkles(X, c0.x, c0.y, 80, aH, tt, 6, 17);
        });
      ui.label("hole", "காலி இடம்", holes[0].c.clone().add(new V3(0, A * 1.05, 0)), aH, "good");
    },
  };
}

// ───────────── 11. Two tubes of the same water: one freezes and rises 9% ─────────────
function grow(c) {
  const M = mats();
  const scene = new THREE.Scene();
  kitchen(scene, ["#3ec7a6", "#e8fff8"]);
  const R = 0.15, TH = 1.35, LV = 0.95, B = 0.014;
  const ctl = [[0, 0], [R - 0.02, 0.003], [R - 0.005, 0.06], [R, TH]];
  const XL = -0.3, XR = 0.12;
  const left = glassCup(scene, { level: LV, liquid: waterMat(), x: XL, ctl, thick: 0.012, Hh: TH, R });
  const rwM = waterMat();
  const right = glassCup(scene, { level: LV, liquid: rwM, x: XR, ctl, thick: 0.012, Hh: TH, R });
  const iM = iceMat(0);
  const iGeo = new THREE.LatheGeometry(band(right.sh.inner, B, LV), 48);
  iGeo.translate(0, -B, 0);
  const iceCol = mesh(iGeo, iM);
  iceCol.position.set(XR, B, 0);
  iceCol.renderOrder = 2;
  scene.add(iceCol);
  // Scale marks on both tubes (50 … 110).
  const lvAt = (pc) => B + (LV - B) * pc;
  for (const x of [XL, XR])
    for (let m = 5; m <= 11; m++) {
      const mk = box(m === 10 ? 0.07 : 0.04, 0.007, 0.004, M.mark, x - 0.03, lvAt(m / 10), R + 0.004);
      mk.castShadow = false;
      scene.add(mk);
    }
  const frost = sprites(scene, 10, { color: 0xffffff });
  const fr0 = at(c, 0, 0.18), fr1 = at(c, 0, 0.45), g0 = at(c, 0, 0.42), g1 = at(c, 0, 0.75);
  const keys = [{ t: c.s(0) - 0.4, p: [0.2, 1.25, 3.3], l: [-0.08, 0.76, 0] }, { t: c.e(0) + 0.5, p: [0.02, 1.18, 2.75], l: [-0.08, 0.8, 0] }];
  return {
    scene,
    update(t) {
      glide(keys, t, 36);
      const fr = k(t, fr0, fr1), gr = k(t, g0, g1);
      rwM.opacity = 0.36 * (1 - fr);
      right.water.visible = fr < 0.99;
      iM.opacity = 0.92 * fr;
      iceCol.visible = fr > 0.01;
      iceCol.scale.y = 1 + 0.09 * gr;
      frost.forEach((s, i) => {
        const u = fract(t * 0.5 + hash(i, 2));
        setSprite(s, XR + (hash(i, 3) - 0.5) * 0.5, 0.2 + hash(i, 4) * 1.0 + u * 0.15, 0.2, 0.06 + u * 0.05, 0.8 * Math.sin(u * Math.PI) * win(t, fr0, c.e(0), 0.3, 0.4));
      });
      const aL = win(t, c.s(0) + 0.1, c.e(0) + 0.5, 0.25, 0.2);
      ui.label("w", "தண்ணி", new V3(XL, TH + 0.02, 0), aL, "cool");
      ui.label("i", "ஐஸ்", new V3(XR, TH + 0.02, 0), aL, "good");
      const aP = win(t, g1 - 0.15, c.e(0) + 0.5, 0.2, 0.2);
      ui.draw.push((X, tt) => {
        // the 100 line across both tubes, then the ice top.
        const a = screen(new V3(XL - R - 0.04, lvAt(1), R)), b = screen(new V3(XR + R + 0.04, lvAt(1), R));
        const top = screen(new V3(XR + R + 0.04, B + (LV - B) * (1 + 0.09 * gr), R));
        X.save();
        X.globalAlpha = aL;
        X.setLineDash([16, 10]);
        X.strokeStyle = "#ffffff";
        X.lineWidth = 5;
        X.beginPath();
        X.moveTo(a.x, a.y);
        X.lineTo(b.x, b.y);
        X.stroke();
        X.setLineDash([]);
        if (gr > 0.01) {
          X.strokeStyle = "#ffd23c";
          X.lineWidth = 8;
          X.beginPath();
          X.moveTo(b.x + 14, b.y);
          X.lineTo(b.x + 14, top.y);
          X.stroke();
          X.beginPath();
          X.moveTo(b.x - 30, top.y);
          X.lineTo(b.x + 26, top.y);
          X.stroke();
        }
        X.restore();
        X.save();
        X.globalAlpha = aP;
        X.textAlign = "center";
        X.font = '150px "Pop"';
        X.lineWidth = 18;
        X.lineJoin = "round";
        X.strokeStyle = "#14213d";
        X.strokeText("+9%", 540, 400);
        X.fillStyle = "#ffd23c";
        X.fillText("+9%", 540, 400);
        X.restore();
        sparkles(X, top.x - 40, top.y, 90, aP, tt, 6, 5);
      });
    },
  };
}

// ───────────── 12–13. A balance: same weight, bigger size; trim to the same size → ice is lighter ─────────────
function balance(c) {
  const M = mats();
  const scene = new THREE.Scene();
  kitchen(scene, ["#9b87f5", "#f4f0ff"]);
  const PIV = new V3(0, 1.05, 0), ARM = 0.5, S = 0.26;
  box(0.62, 0.05, 0.3, M.stand, 0, 0.025, 0, scene);
  const post = mesh(new THREE.CylinderGeometry(0.03, 0.035, 1.0, 20), M.stand, true);
  post.position.y = 0.55;
  scene.add(post);
  const piv = mesh(sph(), M.brass);
  piv.scale.setScalar(0.045);
  piv.position.copy(PIV);
  scene.add(piv);
  const beam = new THREE.Group();
  beam.position.copy(PIV);
  const bar = box(ARM * 2 + 0.06, 0.045, 0.06, M.beam, 0, 0, 0.04);
  beam.add(bar);
  const needle = mesh(new THREE.ConeGeometry(0.025, 0.2, 12), M.brass);
  needle.position.set(0, 0.12, 0.04);
  beam.add(needle);
  scene.add(beam);
  const pans = [-1, 1].map((sgn) => {
    const g = new THREE.Group();
    const rod = mesh(new THREE.CylinderGeometry(0.007, 0.007, 0.36, 8), M.stand);
    rod.position.y = -0.18;
    const pan = mesh(new THREE.CylinderGeometry(0.17, 0.15, 0.025, 40), M.pan, true);
    pan.position.y = -0.37;
    const hook = mesh(sph(), M.brass);
    hook.scale.setScalar(0.02);
    g.add(rod, pan, hook);
    scene.add(g);
    return { g, sgn };
  });
  const water = mesh(new RoundedBoxGeometry(S, S, S, 3, 0.025), M.waterBlock);
  water.renderOrder = 2;
  const iceM = iceMat(0.92);
  const ice = iceCube(iceM, S);
  const sliceM = iceMat(0.92);
  const SL = S * 0.09;
  const slice = mesh(new RoundedBoxGeometry(S, SL, S, 2, SL * 0.3), sliceM);
  slice.renderOrder = 2;
  pans[0].g.add(water);
  pans[1].g.add(ice, slice);
  const PAN_TOP = -0.37 + 0.0125;
  water.position.y = PAN_TOP + S / 2;
  ice.position.y = PAN_TOP + S / 2;
  slice.position.y = PAN_TOP + S + SL / 2 + 0.002;
  const tPut = c.s(0) - 0.1, tSl0 = at(c, 1, 0.05), tSl1 = at(c, 1, 0.32), tT0 = at(c, 1, 0.35), tT1 = at(c, 1, 0.62);
  const keys = [{ t: c.s(0) - 0.4, p: [0.35, 1.3, 3.7], l: [0, 0.78, 0] }, { t: c.e(1) + 0.5, p: [0.15, 1.15, 3.45], l: [0, 0.76, 0] }];
  const tmp = new V3();
  return {
    scene,
    update(t) {
      glide(keys, t, 40);
      const s = Math.max(0, t - tPut);
      const wob = 0.06 * Math.exp(-s * 2.5) * Math.sin(s * 7);
      const tilt = 0.13 * k(t, tT0, tT1) + (t > tT1 ? 0.02 * Math.exp(-(t - tT1) * 3) * Math.sin((t - tT1) * 8) : 0);
      beam.rotation.z = wob + tilt;
      for (const p of pans) {
        tmp.set(p.sgn * ARM, 0, 0.04).applyEuler(beam.rotation).add(PIV);
        p.g.position.copy(tmp);
      }
      // Line 13: the extra 9% slice slides off and fades.
      const sl = k(t, tSl0, tSl1);
      slice.position.x = sl * 0.32;
      slice.position.y = PAN_TOP + S + SL / 2 + 0.002 + Math.sin(sl * Math.PI) * 0.06 - sl * sl * 0.15;
      sliceM.opacity = 0.92 * (1 - k(t, tSl1 - 0.1, tSl1 + 0.15));
      slice.visible = sliceM.opacity > 0.01;
      const wTop = pans[0].g.position.clone().add(new V3(0, PAN_TOP + S + 0.02, 0));
      const iTop = pans[1].g.position.clone().add(new V3(0, PAN_TOP + S + SL + 0.02, 0));
      ui.label("eq", "எடை அதே", PIV.clone().add(new V3(0, 0.24, 0)), win(t, at(c, 0, 0.1), c.e(0) + 0.2, 0.25, 0.2), "good");
      ui.label("big", "+9% பெருசு", iTop, win(t, at(c, 0, 0.45), c.e(0) + 0.2, 0.25, 0.2), "hot");
      const aE = win(t, at(c, 0, 0.05), c.e(0) + 0.3, 0.2, 0.2);
      ui.draw.push((X) => {
        // "=" sign up top for the equal weight.
        if (aE < 0.003) return;
        X.save();
        X.globalAlpha = aE;
        X.font = '150px "Pop"';
        X.textAlign = "center";
        X.lineWidth = 18;
        X.lineJoin = "round";
        X.strokeStyle = "#14213d";
        X.strokeText("=", 540, 430);
        X.fillStyle = "#ffffff";
        X.fillText("=", 540, 430);
        X.restore();
      });
      const aT = win(t, tT1 - 0.1, c.e(1) + 0.5, 0.25, 0.2);
      ui.label("hv", "கனம்", wTop, aT, "hot");
      ui.label("lt", "லேசு", iTop.clone().add(new V3(0, -SL, 0)), aT, "good");
      ui.draw.push((X) => tick(X, 540, 400, 130, win(t, tT1, c.e(1) + 0.5, 0.15, 0.2)));
    },
  };
}

// ───────────── 14–16. Lake cross-section: ice lid on top, 4 °C below, fish; or (sink) frozen from below ─────────────
const LW = 2.2, LD = 2.0, ICE_TH = 0.24;
function fish(mat) {
  const M = mats();
  const g = new THREE.Group();
  const body = mesh(sph(), mat, true);
  body.scale.set(0.2, 0.11, 0.075);
  const tailP = new THREE.Group();
  tailP.position.x = -0.17;
  const tail = mesh(new THREE.ConeGeometry(0.09, 0.15, 16), M.fin);
  tail.rotation.z = -Math.PI / 2;
  tail.position.x = -0.06;
  tail.scale.z = 0.3;
  tailP.add(tail);
  const dorsal = mesh(new THREE.ConeGeometry(0.05, 0.09, 12), M.fin);
  dorsal.position.set(-0.01, 0.11, 0);
  dorsal.rotation.z = 0.5;
  dorsal.scale.z = 0.3;
  const eye = mesh(sph(), M.eye);
  eye.scale.setScalar(0.026);
  eye.position.set(0.12, 0.03, 0.05);
  const pupil = mesh(sph(), M.pupil);
  pupil.scale.setScalar(0.014);
  pupil.position.set(0.135, 0.032, 0.068);
  g.add(body, tailP, dorsal, eye, pupil);
  return { g, tailP };
}
function pine(scene, x, z, s = 1) {
  const M = mats();
  const g = new THREE.Group();
  const tr = mesh(new THREE.CylinderGeometry(0.035, 0.045, 0.16, 10), M.trunk, true);
  tr.position.y = 0.08;
  g.add(tr);
  [[0.22, 0.32, 0.26], [0.17, 0.28, 0.44], [0.12, 0.24, 0.6]].forEach(([r, h, y]) => {
    const c = mesh(new THREE.ConeGeometry(r, h, 16), M.pine, true);
    c.position.y = y;
    g.add(c);
    const sn = mesh(new THREE.ConeGeometry(r * 0.45, h * 0.35, 16), M.snow);
    sn.position.y = y + h * 0.33;
    g.add(sn);
  });
  g.position.set(x, 0.155, z);
  g.scale.setScalar(s);
  scene.add(g);
}
function lakeSet(scene, bg) {
  const M = mats();
  scene.background = sky(bg[0], bg[1]);
  lights(scene, { sun: [2, 5, 4], target: [0, -0.8, 0], color: 0xffffff, power: 2.3, hemi: [0xeef6ff, 0x7d8ca0, 0.95], box: 3, env: 0.55 });
  // Banks and the bed.
  for (const s of [-1, 1]) {
    box(0.9, LD + 0.12, 1.3, M.earth, s * (LW / 2 + 0.45), -LD / 2 + 0.06, 0, scene);
    box(0.92, 0.07, 1.32, M.snow, s * (LW / 2 + 0.45), 0.155, 0, scene);
    pine(scene, s * (LW / 2 + 0.5), -0.25, 1);
    pine(scene, s * (LW / 2 + 0.3), 0.3, 0.7);
  }
  box(LW + 1.8, 0.35, 1.3, M.earthDark, 0, -LD - 0.175, 0, scene);
  for (let i = 0; i < 9; i++) {
    const st = mesh(sph(), M.stone, true);
    st.scale.set(0.07 + hash(i, 1) * 0.06, 0.04 + hash(i, 2) * 0.03, 0.06);
    st.position.set((hash(i, 3) - 0.5) * (LW - 0.2), -LD + 0.02, 0.1 + (hash(i, 4) - 0.5) * 0.6);
    scene.add(st);
  }
  for (let i = 0; i < 6; i++) {
    const wd = mesh(new THREE.ConeGeometry(0.035, 0.3 + hash(i, 5) * 0.25, 8), M.weed);
    wd.position.set(-0.95 + i * 0.38 + hash(i, 6) * 0.1, -LD + 0.17, -0.2 + hash(i, 7) * 0.3);
    scene.add(wd);
  }
  // Water (gradient, see-through so the fish show).
  const wGeo = new THREE.BoxGeometry(LW, LD, 1.0);
  wGeo.translate(0, -LD / 2, 0);
  const water = mesh(wGeo, new THREE.MeshStandardMaterial({ color: 0xffffff, map: lakeTex(), roughness: 0.15, transparent: true, opacity: 0.55, depthWrite: false }));
  water.renderOrder = 2;
  scene.add(water);
  // Ice: a lid on top, or a layer growing from the bed (sink).
  const lidGeo = new THREE.BoxGeometry(LW, 1, 1.02);
  lidGeo.translate(0, -0.5, 0);
  const lid = mesh(lidGeo, iceMat(0.95));
  lid.renderOrder = 3;
  scene.add(lid);
  const bedGeo = new THREE.BoxGeometry(LW, 1, 1.02);
  bedGeo.translate(0, 0.5, 0);
  const bed = mesh(bedGeo, iceMat(0.95));
  bed.renderOrder = 3;
  bed.position.y = -LD;
  scene.add(bed);
  const f1 = fish(M.fish), f2 = fish(M.fish2);
  f2.g.scale.setScalar(0.8);
  scene.add(f1.g, f2.g);
  const snow = sprites(scene, 36, { color: 0xffffff });
  return {
    /** Water between the lid (th thick, from the top) and the bed layer (hb thick, from the bottom). */
    ice(th, hb) {
      lid.visible = th > 0.003;
      lid.scale.y = Math.max(0.001, th + 0.03 * (th / ICE_TH));
      lid.position.y = 0.03 * (th / ICE_TH);
      bed.visible = hb > 0.003;
      bed.scale.y = Math.max(0.001, hb);
      water.position.y = -th;
      water.scale.y = Math.max(0.001, (LD - th - hb) / LD);
    },
    /** Swim: phase φ drives the path; `still` 0–1 stops the tail. */
    swim(f, y, amp, phase, z, still = 0) {
      const ph = phase;
      f.g.position.set(Math.sin(ph) * amp, y + Math.sin(ph * 2.3) * 0.04, z);
      const face = clamp01(0.5 - Math.cos(ph) * 2.5);
      f.g.rotation.y = face * Math.PI;
      f.tailP.rotation.y = Math.sin(ph * 9) * 0.45 * (1 - still);
    },
    f1, f2,
    snow(t, a) {
      snow.forEach((s, i) => {
        const u = fract(t * 0.18 + hash(i, 1));
        setSprite(s, (hash(i, 2) - 0.5) * 3.8, 2.2 - u * 2.1, (hash(i, 3) - 0.5) * 1.2 + 0.3, 0.05 + hash(i, 4) * 0.03, a * 0.95 * Math.min(1, (1 - u) * 6));
      });
    },
  };
}
function lake(c) {
  const scene = new THREE.Scene();
  const L = lakeSet(scene, ["#7fb3e6", "#f2f8ff"]);
  const keys = [
    { t: c.s(0) - 0.4, p: [1.4, 0.9, 7.0], l: [0, -0.95, 0] },
    { t: at(c, 1, 0.2), p: [0.9, 0.5, 6.5], l: [0, -1.0, 0] },
    { t: c.e(1) + 0.5, p: [0.5, 0.3, 6.2], l: [0, -1.0, 0] },
  ];
  return {
    scene,
    update(t) {
      glide(keys, t, 38);
      const th = ICE_TH * k(t, at(c, 0, 0.3), c.e(0));
      L.ice(th, 0);
      L.snow(t, 1);
      L.swim(L.f1, -1.6, 0.62, t * 0.55, 0.12);
      L.swim(L.f2, -1.15, 0.5, t * 0.7 + 2, -0.05);
      // Line 14: cold from above, freezing from the top.
      const aC = win(t, at(c, 0, 0.1), at(c, 0, 0.8), 0.25, 0.2);
      ui.draw.push((X) => {
        for (const x of [330, 540, 750]) arrow(X, x, 330, Math.PI / 2, 150, aC, "#e3f4ff", 26);
      });
      ui.label("top", "மேல இருந்து உறையுது", new V3(0, 0.05, 0.5), win(t, at(c, 0, 0.55), c.e(0) + 0.3, 0.25, 0.2), "cool");
      // Line 15: the lid, 0 °C under it, 4 °C at the bottom, fish fine.
      const a2 = win(t, c.s(1) + 0.1, c.e(1) + 0.5, 0.25, 0.2);
      ui.label("lid", "ஐஸ் மூடி", new V3(-0.55, 0.05, 0.5), a2, "good");
      ui.label("t0", "0°C", new V3(0.62, -0.35, 0.5), win(t, at(c, 1, 0.3), c.e(1) + 0.5, 0.25, 0.2), "cool");
      ui.label("t4", "4°C", new V3(-0.55, -1.8, 0.5), win(t, at(c, 1, 0.4), c.e(1) + 0.5, 0.25, 0.2), "good");
      ui.draw.push((X) => tick(X, 540, 380, 120, win(t, at(c, 1, 0.75), c.e(1) + 0.5, 0.15, 0.2)));
    },
  };
}
/** 16. What if ice sank: chunks drop, the lake freezes from the bed up, the fish get stuck. */
function sink(c) {
  const scene = new THREE.Scene();
  const L = lakeSet(scene, ["#8193a8", "#e1e8ef"]);
  const chunks = [];
  for (let i = 0; i < 5; i++) {
    const m = iceCube(iceMat(0.95), 0.3, 0.14);
    m.position.set(-0.8 + i * 0.4, -0.07, (hash(i, 2) - 0.5) * 0.4);
    scene.add(m);
    chunks.push(m);
  }
  const tS = c.s(0), HB = 1.55;
  const hbAt = (t) => HB * k(t, at(c, 0, 0.35), c.e(0) + 0.3);
  // When the bed ice reaches each fish (its y), it stops.
  const yF1 = -1.6, yF2 = -1.15;
  const keys = [{ t: c.s(0) - 0.4, p: [-1.0, 0.5, 6.7], l: [0, -1.0, 0] }, { t: c.e(0) + 0.5, p: [-0.55, 0.3, 6.3], l: [0, -1.0, 0] }];
  const phaseOf = (t, yF, w, ph0) => {
    // integrate the swim speed: full until the ice reaches the fish, then it slows to a stop
    let tStop = c.e(0) + 5;
    for (let s = c.s(0) - 1; s < c.e(0) + 1; s += 0.02)
      if (-LD + hbAt(s) > yF - 0.12) {
        tStop = s;
        break;
      }
    return { tStop, ph: (tt) => ph0 + w * (Math.min(tt, tStop) + Math.max(0, Math.min(tt, tStop + 0.5) - tStop) * 0.5) };
  };
  const s1 = phaseOf(0, yF1, 0.55, 0), s2 = phaseOf(0, yF2, 0.7, 2);
  return {
    scene,
    update(t) {
      glide(keys, t, 38);
      const hb = hbAt(t);
      L.ice(0, hb);
      L.snow(t, 1);
      chunks.forEach((m, i) => {
        const t0 = tS + 0.2 + i * 0.25;
        const u = clamp01((t - t0) / 1.4);
        const yEnd = -LD + 0.07 + (i % 2) * 0.1;
        m.position.y = lerp(-0.07, yEnd, u * u);
        m.rotation.set(u * 0.6 * (hash(i, 3) - 0.5), u * (hash(i, 4) - 0.5), u * 0.8 * (hash(i, 5) - 0.5));
        m.visible = -LD + hb < m.position.y + 0.05 || u < 1;
      });
      L.swim(L.f1, yF1, 0.62, s1.ph(t), 0.12, k(t, s1.tStop, s1.tStop + 0.5));
      L.swim(L.f2, yF2, 0.5, s2.ph(t), -0.05, k(t, s2.tStop, s2.tStop + 0.5));
      ui.draw.push((X) => nameTag(X, "ஐஸ் மூழ்கினா?", 540, 340, win(t, c.s(0), at(c, 0, 0.55), 0.2, 0.2), { border: "#e5262b" }));
      ui.label("bot", "அடியில இருந்து உறையுது", new V3(0, -LD + hb + 0.02, 0.5), win(t, at(c, 0, 0.45), c.e(0) + 0.3, 0.25, 0.2), "hot");
      ui.draw.push((X) => cross(X, 540, 360, 150, win(t, at(c, 0, 0.62), c.e(0) + 0.4, 0.15, 0.2)));
    },
  };
}

/**
 * The thumbnail frame (last 0.1 s) when the folder has no thumbnail picture: the frozen hexagon lattice
 * (line 10), with the question on top.
 */
export const THUMB = {
  at: 40.6,
  y: 130,
  lines: [
    { text: "Ice கட்டி", kind: "ink", size: 96 },
    { text: "ஏன் <em>மிதக்குது?</em>", kind: "banner", size: 88 },
    { text: "வாங்க <em>தெரிஞ்சுக்கலாம்</em>", kind: "banner", size: 72, y: 1650, color: "#0b1d4a", stroke: "#030a1f", tilt: 0.025 },
  ],
};

export const GROUP = { liquid: "mol", freeze: "mol", glass: "end", outro: "end" };

export const SCENES = {
  hook: (c, tl) => hero(c, tl, "start"),
  wax,
  drop,
  liquid: mol,
  freeze: mol,
  grow,
  balance,
  lake,
  sink,
  glass: (c, tl) => hero(c, tl, "end"),
  outro: (c, tl) => hero(c, tl, "end"),
};
