/**
 * Decrypted Things 09 "Rail Gap Sound": why trains go "tadak tadak".
 * Build-it story: rail pieces laid touching → summer sun, steel grows, pieces push → the track kinks →
 * leave small gaps + fishplates → rails grow safely into the gap → but each wheel knocks over the gap
 * ("tadak tadak") and hammers the rail ends → modern fix: weld into one long rail, clip it down hard,
 * laid at a middle temperature → where a long weld ends, a tapered sliding expansion joint → "listen on
 * old track…" → loops back to the hook (a wheel knocking over a fishplated gap).
 *
 * Scenes: hook (= outro), lay, heat, gap, wheel, weld, clip, joint, train, outro.
 */
import { THREE, V3, ui, camera, W, H, clamp01, ease, lerp, k, win, fract, hash, sky, lights, box, tex, blotch, sprites, setSprite, dots, setDot, glide } from "/core.js";
import { cross, tick, arrow, sparkles, nameTag } from "/kit/icons.js";

// ───────────── helpers (kept in this file) ─────────────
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

// Track dimensions (toy scale, metres). Rails run along x, at z = ±G.
const G = 0.5; // half gauge
const HW = 0.075, HH = 0.045; // rail head
const WBW = 0.026, WBH = 0.085; // rail web
const FW = 0.16, FH = 0.024; // rail foot
const SLH = 0.12; // sleeper height (top)
const RB = SLH + 0.01; // rail base (on a tie plate)
const RT = RB + FH + WBH + HH; // rail top
const GAP = 0.05; // joint gap (exaggerated)
const R = 0.4, WB = 1.8; // wheel radius, bogie wheelbase

let MAT = null;
function mats() {
  if (MAT) return MAT;
  const wood = tex(256, (g, s, r) => {
    g.fillStyle = "#8d5a2f";
    g.fillRect(0, 0, s, s);
    for (let i = 0; i < 70; i++) {
      g.strokeStyle = r() < 0.5 ? "rgba(60,32,12,.35)" : "rgba(180,122,70,.3)";
      g.lineWidth = 1 + r() * 3;
      const y = r() * s;
      g.beginPath();
      g.moveTo(0, y);
      for (let x = 0; x <= s; x += 16) g.lineTo(x, y + Math.sin(x * 0.04 + i) * 3);
      g.stroke();
    }
  });
  const gravel = tex(256, (g, s, r) => blotch(g, s, r, "#a29c92", [[24, 30, ["#857f75", "#bdb6aa"], 0.5]], [[1600, 5, ["#6d685f", "#cfc8bc", "#8c867c", "#5a554e", "#b0a89a"], 0.95]]), { repeat: [2, 2] });
  const grass = tex(256, (g, s, r) => blotch(g, s, r, "#86c766", [[30, 40, ["#74b85a", "#9bd57a"], 0.5]], [[900, 3, ["#5fa548", "#a7de86"], 0.7]]), { repeat: [60, 60] });
  // Rusty rail web/foot (real rails are rust-brown below a shiny running head).
  const rust = tex(256, (g, s, r) => blotch(g, s, r, "#7a4c33", [[22, 40, ["#5f3a27", "#8e5a3c", "#6b4a3a"], 0.5]], [[900, 3, ["#4a2e1f", "#a06a47", "#3d2a20", "#7d5a48"], 0.6]]), { repeat: [6, 1] });
  MAT = {
    head: std(0xd5dbe2, { roughness: 0.22, metalness: 0.6 }),
    web: std(0xffffff, { map: rust, roughness: 0.82, metalness: 0.1 }),
    wood: std(0xffffff, { map: wood, roughness: 0.85 }),
    concrete: std(0xcdc9c1, { roughness: 0.9 }),
    ballast: std(0xffffff, { map: gravel, roughness: 1 }),
    grass: std(0xffffff, { map: grass, roughness: 1 }),
    plate: std(0x4c5663, { roughness: 0.45, metalness: 0.3 }),
    bolt: std(0x2c3139, { roughness: 0.4, metalness: 0.4 }),
    clip: std(0xffc21a, { roughness: 0.4 }),
    wheel: std(0x3d4654, { roughness: 0.4, metalness: 0.3 }),
    tread: std(0xc7ced6, { roughness: 0.3, metalness: 0.4 }),
    hub: std(0xe8412c, { roughness: 0.45 }),
    frame: std(0x39424f, { roughness: 0.5, metalness: 0.25 }),
    spring: std(0xffc21a, { roughness: 0.4 }),
    axlebox: std(0x5a6270, { roughness: 0.45, metalness: 0.3 }),
    body: std(0x2a6fdb, { roughness: 0.45 }),
    coach: std(0xf3ecdc, { roughness: 0.55 }),
    stripe: std(0xffd23c, { roughness: 0.45 }),
    roof: std(0xe4e8ee, { roughness: 0.6 }),
    under: std(0x2b323d, { roughness: 0.7 }),
    glass: std(0x1b2a41, { roughness: 0.15 }),
    weldHot: std(0xff8a1f, { roughness: 0.4, emissive: 0xff4a00, emissiveIntensity: 0.55 }),
    weldCool: std(0x8e959e, { roughness: 0.45, metalness: 0.3 }),
    spark: new THREE.MeshBasicMaterial({ color: 0xffc43a }),
    worn: std(0x4a3a30, { roughness: 0.95 }),
    push: std(0xff3b2f, { roughness: 0.35 }),
  };
  return MAT;
}

/** Bright outdoor set: sky, grass, soft toy sun. */
function outdoor(scene, { target = [0, 0.2, 0], box: bx = 4, sun = [4, 7, 5] } = {}) {
  const M = mats();
  scene.background = sky("#4fa3f7", "#dff1ff");
  scene.fog = new THREE.Fog(0xdff1ff, 22, 80);
  lights(scene, { sun: sun.map((v, i) => v + target[i]), target, color: 0xfff6e8, power: 2.6, hemi: [0xeaf5ff, 0x7d8a6a, 0.95], box: bx, env: 0.6 });
  const ground = mesh(new THREE.PlaneGeometry(300, 300), M.grass, false);
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -0.32;
  ground.receiveShadow = true;
  scene.add(ground);
}
/** The ballast bed (trapezoid, gravel) from x0 to x1. */
function ballast(scene, x0, x1) {
  const s = new THREE.Shape();
  s.moveTo(-1.5, -0.33);
  s.lineTo(1.5, -0.33);
  s.lineTo(1.08, 0.03);
  s.lineTo(-1.08, 0.03);
  s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth: x1 - x0, bevelEnabled: false });
  g.rotateY(Math.PI / 2);
  g.translate(x0, 0, 0);
  const m = mesh(g, mats().ballast, false);
  m.receiveShadow = true;
  scene.add(m);
  return m;
}
const SLEEPER_GEO = new THREE.BoxGeometry(0.24, SLH, 1.75);
const TIE_GEO = new THREE.BoxGeometry(0.2, 0.01, 0.22);
/** A row of sleepers (+ tie plates) as instances; set(f) moves them: f(i, x) → { dz, ry, dy, sc }. */
function sleeperRow(scene, xs, kind = "wood") {
  const M = mats();
  const sl = new THREE.InstancedMesh(SLEEPER_GEO, kind === "wood" ? M.wood : M.concrete, xs.length);
  const pl = new THREE.InstancedMesh(TIE_GEO, M.plate, xs.length * 2);
  sl.castShadow = sl.receiveShadow = true;
  pl.receiveShadow = true;
  sl.frustumCulled = pl.frustumCulled = false;
  scene.add(sl, pl);
  const o = new THREE.Object3D();
  const set = (f = null) => {
    xs.forEach((x, i) => {
      const r = f ? f(i, x) || {} : {};
      const dz = r.dz || 0, ry = r.ry || 0, dy = r.dy || 0, sc = r.sc ?? 1;
      o.position.set(x, SLH / 2 + dy, dz);
      o.rotation.set(0, ry, 0);
      o.scale.setScalar(Math.max(0.0001, sc));
      o.updateMatrix();
      sl.setMatrixAt(i, o.matrix);
      [-G, G].forEach((zz, j) => {
        o.position.set(x + zz * Math.sin(ry) * sc, SLH + 0.005 + dy, dz + zz * Math.cos(ry) * sc);
        o.updateMatrix();
        pl.setMatrixAt(2 * i + j, o.matrix);
      });
    });
    sl.instanceMatrix.needsUpdate = pl.instanceMatrix.needsUpdate = true;
  };
  set();
  return { set, xs };
}
const range = (a, b, step) => {
  const out = [];
  for (let x = a; x <= b + 1e-6; x += step) out.push(x);
  return out;
};
/** One rail part: a box from x 0 to len; with steps > 1 it can bend (non-indexed, base kept). */
function railPart(len, h, w, y, mat, steps) {
  let g = new THREE.BoxGeometry(len, h, w, steps, 1, 1);
  g.translate(len / 2, y, 0);
  const m = mesh(g, mat);
  if (steps > 1) {
    g = g.toNonIndexed();
    g.computeVertexNormals();
    g.userData.base = g.attributes.position.array.slice();
    m.geometry = g;
    m.frustumCulled = false;
  }
  return m;
}
/** A rail (I-section: foot, web, head) from local x 0 to len. */
function makeRail(len, steps = 1, mh = mats().head, mw = mats().web) {
  const g = new THREE.Group();
  g.add(railPart(len, FH, FW, RB + FH / 2, mw, steps));
  g.add(railPart(len, WBH, WBW, RB + FH + WBH / 2, mw, steps));
  g.add(railPart(len, HH, HW, RB + FH + WBH + HH / 2, mh, steps));
  return g;
}
/** Bend a stepped rail sideways: f(xWorld) → dz. */
function bendRail(rail, f) {
  for (const m of rail.children) {
    const pos = m.geometry.attributes.position, b = m.geometry.userData.base;
    if (!b) continue;
    for (let i = 0; i < pos.count; i++) pos.array[3 * i + 2] = b[3 * i + 2] + f(b[3 * i] * rail.scale.x + rail.position.x);
    pos.needsUpdate = true;
    m.geometry.computeVertexNormals();
  }
}
/** Both rail lines for the given pieces [[a, b], …]; returns [{ g, a, b, s }]. */
function rails(scene, pieces, { steps = 1, mh, mw } = {}) {
  const out = [];
  for (const [a, b] of pieces)
    for (const s of [-1, 1]) {
      const r = makeRail(b - a, steps, mh, mw);
      r.position.set(a, 0, s * G);
      scene.add(r);
      out.push({ g: r, a, b, s });
    }
  return out;
}
/** Place a rail piece so it covers [a + gap/2, b - gap/2]. */
function setPiece(p, gap) {
  const len = p.b - p.a;
  p.g.position.x = p.a + gap / 2;
  p.g.scale.x = (len - gap) / len;
}
/** Fishplates at joint x on rail line s: two plates either side of the web, four bolts. */
function fishplates(scene, x, s) {
  const M = mats();
  const g = new THREE.Group();
  const y = RB + FH + WBH / 2;
  const off = WBW / 2 + 0.01;
  const pin = mesh(new THREE.BoxGeometry(0.6, 0.072, 0.02), M.plate);
  const pout = mesh(new THREE.BoxGeometry(0.6, 0.072, 0.02), M.plate);
  pin.position.set(0, y, -off);
  pout.position.set(0, y, off);
  g.add(pin, pout);
  const bolts = [];
  for (const bx of [-0.21, -0.08, 0.08, 0.21]) {
    const b = new THREE.Group();
    const rod = mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.1, 12), M.bolt, false);
    rod.rotation.x = Math.PI / 2;
    const nut1 = mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.016, 6), M.bolt, false);
    nut1.rotation.x = Math.PI / 2;
    nut1.position.z = off + 0.018;
    const nut2 = nut1.clone();
    nut2.position.z = -off - 0.018;
    b.add(rod, nut1, nut2);
    b.position.set(bx, y, 0);
    g.add(b);
    bolts.push(b);
  }
  g.position.set(x, 0, s * G);
  if (s < 0) g.rotation.y = Math.PI;
  scene.add(g);
  return { g, pin, pout, bolts, off };
}
/** One wheelset: two flanged wheels on an axle (origin at the axle centre). */
function wheelset() {
  const M = mats();
  const g = new THREE.Group();
  const spins = [];
  for (const s of [-1, 1]) {
    const w = new THREE.Group();
    const cyl = (r, d, m, seg = 48) => {
      const o = mesh(new THREE.CylinderGeometry(r, r, d, seg), m);
      o.rotation.x = Math.PI / 2;
      return o;
    };
    const tread = cyl(R, 0.12, M.tread);
    const disc = cyl(R * 0.84, 0.136, M.wheel);
    const flange = cyl(R + 0.04, 0.025, M.wheel);
    flange.position.z = -s * 0.07;
    const hub = cyl(0.11, 0.18, M.axlebox, 24);
    const mark = box(0.06, R * 0.5, 0.01, M.stripe, 0, R * 0.47, s * 0.072);
    mark.castShadow = false;
    w.add(tread, disc, flange, hub, mark);
    w.position.z = s * G;
    g.add(w);
    spins.push(w);
  }
  const axle = mesh(new THREE.CylinderGeometry(0.05, 0.05, 2 * G + 0.25, 16), M.bolt, false);
  axle.rotation.x = Math.PI / 2;
  g.add(axle);
  return { group: g, spins };
}
/** A coil spring (helix tube), built once. */
let SPRING = null;
function springGeo() {
  if (SPRING) return SPRING;
  class Helix extends THREE.Curve {
    getPoint(u, out = new V3()) {
      const a = u * Math.PI * 2 * 5;
      return out.set(Math.cos(a) * 0.055, u * 0.17, Math.sin(a) * 0.055);
    }
  }
  SPRING = new THREE.TubeGeometry(new Helix(), 90, 0.013, 6, false);
  return SPRING;
}
/** A bogie: two wheelsets + yellow side frames; place(x, dip) rolls it to x. */
function bogie(scene) {
  const M = mats();
  const g = new THREE.Group();
  const sets = [-WB / 2, WB / 2].map((x) => {
    const ws = wheelset();
    ws.group.position.set(x, RT + R, 0);
    g.add(ws.group);
    return ws;
  });
  const frame = new THREE.Group();
  for (const s of [-1, 1]) {
    box(WB + 0.75, 0.2, 0.08, M.frame, 0, RT + R + 0.03, s * (G + 0.17), frame);
    for (const x of [-WB / 2, WB / 2]) box(0.26, 0.22, 0.12, M.plate, x, RT + R, s * (G + 0.17), frame);
    for (const x of [-0.35, 0.35]) {
      const sp = mesh(springGeo(), M.spring, false);
      sp.position.set(x, RT + R + 0.12, s * (G + 0.17));
      frame.add(sp);
    }
  }
  box(0.45, 0.16, 2 * G + 0.45, M.frame, 0, RT + R + 0.2, 0, frame);
  g.add(frame);
  scene.add(g);
  return {
    group: g,
    frame,
    /** x = bogie centre (in its parent); off = the parent's own x (for the wheel spin). */
    place(x, dip = () => 0, off = 0) {
      g.position.x = x;
      let fy = 0;
      for (const ws of sets) {
        const xw = x + ws.group.position.x;
        ws.spins.forEach((w) => (w.rotation.z = -(xw + off) / R));
        const d = dip(xw);
        ws.group.position.y = RT + R + d;
        fy += d / 2;
      }
      frame.position.y = fy;
    },
  };
}
/** A 3D push arrow along +z (shaft + cone). */
function arrow3(len = 0.3, r = 0.022) {
  const M = mats();
  const g = new THREE.Group();
  const shaft = mesh(new THREE.CylinderGeometry(r, r, len * 0.62, 16), M.push, false);
  shaft.rotation.x = Math.PI / 2;
  shaft.position.z = len * 0.31;
  const cone = mesh(new THREE.ConeGeometry(r * 2.4, len * 0.38, 20), M.push, false);
  cone.rotation.x = Math.PI / 2;
  cone.position.z = len * 0.81;
  g.add(shaft, cone);
  return g;
}

// 2D bits
/** A big comic "தடக்!" burst. */
function bang(X, text, x, y, a, size = 104) {
  if (a < 0.01) return;
  X.save();
  X.globalAlpha = Math.min(1, a * 1.4);
  X.translate(x, y);
  const s = 0.7 + 0.3 * ease(Math.min(1, a * 1.6));
  X.scale(s, s);
  X.rotate(-0.08);
  X.font = `${size}px "Head"`;
  X.textAlign = "center";
  X.lineJoin = "round";
  X.lineWidth = 20;
  X.strokeStyle = "#14213d";
  X.strokeText(text, 0, 0);
  X.fillStyle = "#ffd23c";
  X.fillText(text, 0, 0);
  X.restore();
}
/** An impact ring growing out of (x, y); u = 0→1. */
function pulse(X, x, y, u, color = "#ff2d20") {
  if (u <= 0 || u >= 1) return;
  X.save();
  X.globalAlpha = 1 - u;
  X.lineWidth = 16 * (1 - u) + 3;
  X.strokeStyle = color;
  X.beginPath();
  X.ellipse(x, y, 40 + 230 * ease(u), (40 + 230 * ease(u)) * 0.55, 0, 0, Math.PI * 2);
  X.stroke();
  X.restore();
}
/** A cartoon sun with turning rays. */
function sun2d(X, x, y, a, t, r = 85) {
  if (a < 0.01) return;
  X.save();
  X.globalAlpha = Math.min(1, a * 1.4);
  X.translate(x, y);
  X.scale(0.6 + 0.4 * ease(a), 0.6 + 0.4 * ease(a));
  X.rotate(t * 0.4);
  X.fillStyle = "#ffb703";
  for (let i = 0; i < 12; i++) {
    X.rotate((Math.PI * 2) / 12);
    X.beginPath();
    X.moveTo(r + 14, -12);
    X.lineTo(r + 58 + 10 * Math.sin(t * 5 + i), 0);
    X.lineTo(r + 14, 12);
    X.closePath();
    X.fill();
  }
  X.beginPath();
  X.arc(0, 0, r, 0, Math.PI * 2);
  X.fillStyle = "#ffd23c";
  X.fill();
  X.lineWidth = 10;
  X.strokeStyle = "#ff9f1c";
  X.stroke();
  X.restore();
}
/** A camera shake added after the camera is set (hits = times of knocks). */
function shake(t, hits, amt = 0.012) {
  let s = 0;
  for (const h of hits) if (t > h) s += Math.exp(-(t - h) * 9);
  if (s < 0.001) return;
  camera.position.y += amt * s * Math.sin(t * 95);
  camera.position.x += amt * 0.5 * s * Math.sin(t * 71);
  camera.updateMatrixWorld(true);
}

// ───────────── the jointed track rig (hook, wheel, outro) ─────────────
function jointedSet(scene) {
  outdoor(scene, { target: [0, 0.4, G], box: 3 });
  ballast(scene, -40, 40);
  sleeperRow(scene, range(-30.3, 30.3, 0.6).filter((x) => Math.abs(x) > 0.2), "wood");
  // Joints every 7 m, the one in focus at x = 0; sleepers either side of it (supported joint).
  const pieces = [];
  for (let a = -35; a < 35; a += 7) pieces.push([a, a + 7]);
  rails(scene, pieces).forEach((p) => setPiece(p, GAP));
  for (let x = -28; x <= 28; x += 7) for (const s of [-1, 1]) fishplates(scene, x, s);
}

/** Hook / outro: side view of a fishplated joint; a bogie knocks over the gap twice; red ring on it. */
function hero(c, tl, mode) {
  const scene = new THREE.Scene();
  jointedSet(scene);
  const bg = bogie(scene);
  const GP = new V3(0, RT, G);
  const P0 = { p: [0.7, 0.62, G + 2.75], l: [0, 0.38, G] };
  const P1 = { p: [0.35, 0.52, G + 2.0], l: [0, 0.34, G] };
  const keys = mode === "end" ? [{ t: c.s(0) - 0.3, ...P1 }, { t: tl.duration, ...P0 }] : [{ t: 0, ...P0 }, { t: c.e(0) + 0.3, ...P1 }];
  const tA = at(c, 0, 0.3), tB = at(c, 0, 0.62);
  const v = WB / (tB - tA);
  const dip = (xw) => -0.02 * Math.exp(-((xw / 0.05) ** 2));
  return {
    scene,
    update(t) {
      glide(keys, t, 36);
      bg.place(-WB / 2 + v * (t - tA), dip);
      shake(t, [tA, tB]);
      const a = win(t, c.s(0) + 0.15, c.e(0) + 0.8, 0.2, 0.3);
      if (a < 0.003) return;
      ui.draw.push((X, tt) => {
        const p = screen(GP);
        pulse(X, p.x, p.y, (t - tA) / 0.55);
        pulse(X, p.x, p.y, (t - tB) / 0.55);
        X.save();
        X.globalAlpha = a;
        X.lineWidth = 14;
        X.strokeStyle = "#ff2d20";
        X.shadowColor = "rgba(0,0,0,.35)";
        X.shadowBlur = 12;
        X.beginPath();
        X.arc(p.x, p.y, 95 * (0.7 + 0.3 * ease(a)), 0, Math.PI * 2);
        X.stroke();
        X.restore();
        arrow(X, p.x + 300, p.y + 250, Math.atan2(-1, -1.15), 190, a, "#ff2d20", 30);
        bang(X, "தடக்!", 330, 430, win(t, tA, tA + 1.1, 0.08, 0.3));
        bang(X, "தடக்!", 740, 500, win(t, tB, tB + 1.1, 0.08, 0.3));
      });
    },
  };
}

// ───────────── 2-3. Lay a track: sleepers, then rail pieces touching end to end ─────────────
function lay(c) {
  const scene = new THREE.Scene();
  outdoor(scene, { target: [0, 0, 0], box: 8 });
  ballast(scene, -7.6, 7.6);
  const xs = range(-7.2, 7.2, 0.6);
  const row = sleeperRow(scene, xs, "wood");
  const pieces = rails(scene, [[-7, -3.5], [-3.5, 0], [0, 3.5], [3.5, 7]]);
  const tS0 = at(c, 0, 0.1), tS1 = at(c, 0, 0.85);
  const tR = (j) => at(c, 1, 0.05 + j * 0.13);
  const tDone = at(c, 1, 0.78);
  const keys = [
    { t: c.s(0) - 0.4, p: [6.5, 5.2, 10.5], l: [0, 0, 0] },
    { t: c.e(0), p: [5.2, 4.0, 8.2], l: [0, 0.1, 0] },
    { t: c.e(1) + 0.5, p: [2.6, 2.1, 4.6], l: [-0.3, 0.2, 0.2] },
  ];
  return {
    scene,
    update(t) {
      glide(keys, t, 38);
      row.set((i, x) => {
        const u = k(t, tS0 + ((x + 7.2) / 14.4) * (tS1 - tS0 - 0.3), tS0 + ((x + 7.2) / 14.4) * (tS1 - tS0 - 0.3) + 0.3);
        return { sc: u, dy: (1 - u) * 0.5 };
      });
      pieces.forEach((p, i) => {
        const j = Math.floor(i / 2);
        const u = k(t, tR(j), tR(j) + 0.4);
        p.g.visible = u > 0.01;
        p.g.position.y = (1 - u) * 1.6;
      });
      ui.label("touch", "இடைவெளி இல்ல", new V3(0, RT, G), win(t, tR(3) + 0.3, c.e(1) + 0.4, 0.25, 0.2), "cool");
      ui.draw.push((X) => tick(X, 540, 400, 130, win(t, tDone, c.e(1) + 0.5, 0.15, 0.2)));
    },
  };
}

// ───────────── 4-6. Heat: the sun, the steel grows, pieces push, the track kinks ─────────────
function heat(c) {
  const M = mats();
  const scene = new THREE.Scene();
  outdoor(scene, { target: [-1, 0, 0], box: 7 });
  ballast(scene, -40, 40);
  const xs = range(-30.3, 30.3, 0.6);
  const row = sleeperRow(scene, xs, "wood");
  const mh = M.head.clone(), mw = M.web.clone();
  const H0 = new THREE.Color(0xd5dbe2), H1 = new THREE.Color(0xffa35c), W0 = new THREE.Color(0xffffff), W1 = new THREE.Color(0xff6a3a);
  const bentPieces = [[-10.5, -7], [-7, -3.5], [-3.5, 0], [0, 3.5], [3.5, 7]];
  const bent = rails(scene, bentPieces, { steps: 40, mh, mw });
  rails(scene, [[-40, -10.5], [7, 40]], { mh, mw });
  // Push arrows at the near-side joints (line 5).
  const joints = [-3.5, 0, 3.5];
  const arrows = [];
  for (const x of joints)
    for (const d of [-1, 1]) {
      const a = arrow3(0.3);
      a.rotation.y = d < 0 ? Math.PI / 2 : -Math.PI / 2; // left one points +x, right one -x
      a.userData = { x, d };
      scene.add(a);
      arrows.push(a);
    }
  const press = sprites(scene, 3, { color: 0xff3b2f });
  const shimmer = sprites(scene, 14, { color: 0xffffff });
  const XC = -1.6;
  const kink = (x, A) => A * Math.sin((x - XC) * 1.5) * Math.exp(-(((x - XC) / 2.4) ** 2));
  const tHot0 = at(c, 0, 0.35), tHot1 = at(c, 0, 0.95);
  const tK0 = at(c, 2, 0.12), tK1 = at(c, 2, 0.55);
  const keys = [
    { t: c.s(0) - 0.4, p: [4.6, 3.0, 7.4], l: [0, 0.2, 0] },
    { t: c.e(0), p: [3.4, 2.0, 5.2], l: [0, 0.25, 0.2] },
    { t: at(c, 1, 0.6), p: [1.3, 1.05, G + 2.6], l: [0, 0.3, G] },
    { t: c.s(2) + 0.2, p: [3.5, 3.2, 2.6], l: [-0.6, 0.15, 0.2] },
    { t: c.e(2) + 0.5, p: [6.8, 5.6, 0.5], l: [-2.2, 0, 0] },
  ];
  let lastA = -1;
  return {
    scene,
    update(t) {
      glide(keys, t, 38);
      const h = k(t, tHot0, tHot1);
      mh.color.lerpColors(H0, H1, h);
      mw.color.lerpColors(W0, W1, h);
      const A = 0.42 * k(t, tK0, tK1);
      if (Math.abs(A - lastA) > 1e-5) {
        lastA = A;
        const f = (x) => kink(x, A);
        bent.forEach((p) => bendRail(p.g, f));
        row.set((i, x) => ({ dz: f(x), ry: -Math.atan((f(x + 0.01) - f(x - 0.01)) / 0.02) }));
      }
      // Shimmer above the rails.
      shimmer.forEach((s, i) => {
        const u = fract(t * 0.5 + hash(i, 3));
        setSprite(s, -4 + hash(i, 4) * 8, RT + 0.1 + u * 0.9, (hash(i, 5) - 0.5) * 1.6, 0.5 + u * 0.4, h * 0.22 * Math.sin(u * Math.PI));
      });
      // Line 5: the pieces push each other at every joint.
      const pu = win(t, c.s(1), c.s(2) + 0.3, 0.3, 0.25);
      arrows.forEach((a) => {
        const { x, d } = a.userData;
        a.visible = pu > 0.01;
        a.position.set(x + d * (0.42 - 0.06 * Math.abs(Math.sin(t * 8))), RT + 0.16, G);
        a.scale.setScalar(0.4 + 0.6 * pu);
      });
      joints.forEach((x, i) => setSprite(press[i], x, RT + 0.05, G, 0.35 + 0.08 * Math.sin(t * 10 + i), 0.75 * pu));
      ui.label("hot", "சூடானா நீளமாகும்", new V3(-2.2, RT, G), win(t, tHot0 + 0.3, c.e(0) + 0.3, 0.25, 0.2), "hot");
      ui.label("push", "இடமே இல்ல!", new V3(0, RT + 0.2, G), win(t, at(c, 1, 0.45), c.e(1) + 0.2, 0.25, 0.2), "hot");
      ui.label("kink", "வளைஞ்சிடுச்சு!", new V3(XC + 0.3, RT, kink(XC + 0.3, 0.42)), win(t, tK1, c.e(2) + 0.4, 0.25, 0.2), "hot");
      ui.draw.push((X, tt) => {
        sun2d(X, 830, 330, win(t, c.s(0), c.e(2) + 0.6, 0.4, 0.2), tt);
        cross(X, 300, 380, 150, win(t, tK1, c.e(2) + 0.5, 0.15, 0.2));
      });
    },
  };
}

// ───────────── 7-9. Gaps + fishplates: the rail grows into the gap ─────────────
function gap(c) {
  const M = mats();
  const scene = new THREE.Scene();
  outdoor(scene, { target: [0, 0.3, G], box: 3 });
  ballast(scene, -40, 40);
  sleeperRow(scene, range(-30.3, 30.3, 0.6).filter((x) => Math.abs(x) > 0.2), "wood");
  const mh = M.head.clone(), mw = M.web.clone();
  const H0 = new THREE.Color(0xd5dbe2), H1 = new THREE.Color(0xffb27a), W0 = new THREE.Color(0xffffff), W1 = new THREE.Color(0xff8a5a);
  const pieces = [];
  for (let a = -35; a < 35; a += 3.5) pieces.push([a, a + 3.5]);
  const ps = rails(scene, pieces, { mh, mw });
  const plates = [];
  for (let x = -31.5; x <= 31.5; x += 3.5) for (const s of [-1, 1]) plates.push({ x, s, ...fishplates(scene, x, s) });
  const tO0 = at(c, 0, 0.3), tO1 = at(c, 0, 0.62);
  const tP0 = at(c, 1, 0.08), tP1 = at(c, 1, 0.35);
  const tB = (j) => at(c, 1, 0.38 + j * 0.06);
  const tName = at(c, 1, 0.62);
  const tE0 = at(c, 2, 0.15), tE1 = at(c, 2, 0.6);
  const GP = new V3(0, RT, G);
  const keys = [
    { t: c.s(0) - 0.4, p: [2.2, 1.6, G + 3.4], l: [0, 0.2, G] },
    { t: c.e(0), p: [1.2, 1.0, G + 2.2], l: [0, 0.24, G] },
    { t: at(c, 1, 0.6), p: [0.75, 0.82, G + 1.45], l: [0, 0.22, G] },
    { t: c.e(2) + 0.5, p: [-0.7, 0.9, G + 1.55], l: [0, 0.24, G] },
  ];
  return {
    scene,
    update(t) {
      glide(keys, t, 36);
      const open = k(t, tO0, tO1), grow = k(t, tE0, tE1);
      const g = 0.1 * open - 0.065 * grow;
      ps.forEach((p) => setPiece(p, g));
      mh.color.lerpColors(H0, H1, grow * 0.8);
      mw.color.lerpColors(W0, W1, grow * 0.8);
      const pin = k(t, tP0, tP1);
      plates.forEach((pl) => {
        pl.g.visible = pin > 0.01;
        pl.pin.position.z = -pl.off - (1 - pin) * 0.5;
        pl.pout.position.z = pl.off + (1 - pin) * 0.5;
        pl.pin.position.y = pl.pout.position.y = RB + FH + WBH / 2 + (1 - pin) * 0.25;
        pl.bolts.forEach((b, j) => {
          const u = k(t, tB(j), tB(j) + 0.25);
          b.visible = u > 0.01;
          b.scale.setScalar(Math.max(0.001, u * (1 + 0.25 * Math.sin(u * Math.PI))));
        });
      });
      ui.label("gap", "குட்டி இடைவெளி", GP, win(t, tO1, c.e(0) + 0.3, 0.25, 0.2), "good");
      ui.label("grow", "இடைவெளிக்குள்ள நகருது", GP, win(t, tE1 - 0.2, c.e(2) + 0.4, 0.25, 0.2), "good");
      ui.draw.push((X, tt) => {
        const p = screen(GP);
        sparkles(X, p.x, p.y, 120, win(t, tO1 - 0.1, tO1 + 0.9, 0.1, 0.4), tt, 7, 3);
        nameTag(X, "ஃபிஷ் ப்ளேட்", 540, 500, win(t, tName, c.e(1) + 0.3, 0.2, 0.2));
        sun2d(X, 850, 330, win(t, c.s(2), c.e(2) + 0.5, 0.3, 0.2), tt, 70);
        const ea = win(t, tE0, c.e(2) + 0.3, 0.25, 0.2);
        arrow(X, p.x - 260, p.y - 30, 0, 170, ea, "#ff7a1a", 26);
        arrow(X, p.x + 260, p.y - 30, Math.PI, 170, ea, "#ff7a1a", 26);
        tick(X, 300, 390, 130, win(t, at(c, 2, 0.7), c.e(2) + 0.5, 0.15, 0.2));
      });
    },
  };
}

// ───────────── 10-11. The wheel knocks at each gap; the rail ends wear ─────────────
function wheel(c) {
  const M = mats();
  const scene = new THREE.Scene();
  jointedSet(scene);
  const bg = bogie(scene);
  // Worn, hammered rail ends either side of the gap.
  const worn = [-1, 1].map((d) => {
    const m = mesh(new THREE.BoxGeometry(0.09, 0.008, HW + 0.004), M.worn, false);
    m.position.set(d * (GAP / 2 + 0.045), RT - 0.002, G);
    scene.add(m);
    return m;
  });
  const T1 = at(c, 0, 0.62), T2 = at(c, 1, 0.18);
  const v = WB / (T2 - T1);
  const dip = (xw) => -0.022 * Math.exp(-((xw / 0.05) ** 2));
  const tW = at(c, 1, 0.5);
  const GP = new V3(0, RT, G);
  const keys = [
    { t: c.s(0) - 0.4, p: [0.6, 0.85, G + 3.7], l: [0, 0.45, G] },
    { t: c.e(0), p: [0.2, 0.7, G + 3.2], l: [0, 0.42, G] },
    { t: c.e(1) + 0.5, p: [0.25, 0.75, G + 1.6], l: [0, 0.25, G] },
  ];
  return {
    scene,
    update(t) {
      glide(keys, t, 36);
      bg.place(-WB / 2 + v * (t - T1), dip);
      shake(t, [T1, T2]);
      const w = k(t, tW, tW + 0.5);
      worn.forEach((m) => {
        m.visible = w > 0.01;
        m.scale.set(1, 1, Math.max(0.001, w));
      });
      ui.label("knock", "குட்டி அடி", GP, win(t, T1 + 0.1, c.e(0) + 0.3, 0.2, 0.2), "hot");
      ui.label("wear", "தேஞ்சு போகும்", GP, win(t, tW + 0.2, c.e(1) + 0.5, 0.25, 0.2), "hot");
      ui.draw.push((X) => {
        const p = screen(GP);
        pulse(X, p.x, p.y, (t - T1) / 0.6);
        pulse(X, p.x, p.y, (t - T2) / 0.6);
        bang(X, "தடக்!", 320, 400, win(t, T1, T1 + 1.2, 0.08, 0.3));
        bang(X, "தடக்!", 750, 470, win(t, T2, T2 + 1.3, 0.08, 0.3));
      });
    },
  };
}

// ───────────── 12. Weld the pieces into one long rail ─────────────
function weld(c) {
  const M = mats();
  const scene = new THREE.Scene();
  outdoor(scene, { target: [-2, 0.2, 0], box: 6 });
  ballast(scene, -60, 60);
  sleeperRow(scene, range(-45, 45, 0.6).map((x) => x + 0.3), "concrete");
  const joints = [-10.5, -7, -3.5, 0, 3.5, 7, 10.5];
  const edges = [-60, ...joints, 60];
  const pieces = [];
  for (let i = 0; i < edges.length - 1; i++) pieces.push([edges[i], edges[i + 1]]);
  rails(scene, pieces).forEach((p) => {
    const ga = p.a === -60 ? 0 : 0.06, gb = p.b === 60 ? 0 : 0.06;
    p.g.position.x = p.a + ga / 2;
    p.g.scale.x = (p.b - p.a - ga / 2 - gb / 2) / (p.b - p.a);
  });
  // A weld (filler + collar) at each joint, growing in, orange hot, then cooling to grey.
  const welds = [];
  for (const x of joints)
    for (const s of [-1, 1]) {
      const g = new THREE.Group();
      const fill = mesh(new THREE.BoxGeometry(0.065, FH + WBH + HH, HW), M.weldHot);
      fill.position.y = RB + (FH + WBH + HH) / 2;
      const collar = mesh(new THREE.BoxGeometry(0.11, WBH + 0.02, WBW + 0.05), M.weldHot);
      collar.position.y = RB + FH + WBH / 2;
      const foot = mesh(new THREE.BoxGeometry(0.11, FH + 0.012, FW + 0.02), M.weldHot);
      foot.position.y = RB + FH / 2;
      g.add(fill, collar, foot);
      g.position.set(x, 0, s * G);
      scene.add(g);
      const tw = x === 0 ? at(c, 0, 0.12) : at(c, 0, 0.42) + (Math.abs(x) / 10.5) * (at(c, 0, 0.85) - at(c, 0, 0.42)) + (s < 0 ? 0.08 : 0);
      welds.push({ g, parts: [fill, collar, foot], tw });
    }
  const sparks = dots(scene, 40, M.spark, 0.012, 6);
  sparks.castShadow = false;
  const tS = at(c, 0, 0.12);
  const keys = [
    { t: c.s(0) - 0.4, p: [0.85, 0.8, G + 1.55], l: [0, 0.24, G] },
    { t: at(c, 0, 0.35), p: [0.95, 0.9, G + 1.75], l: [0, 0.24, G] },
    { t: c.e(0) + 0.6, p: [7.5, 3.0, 2.4], l: [-8, 0.1, 0] },
  ];
  return {
    scene,
    update(t) {
      glide(keys, t, 36);
      welds.forEach((w) => {
        const u = k(t, w.tw, w.tw + 0.35);
        w.g.visible = u > 0.01;
        w.g.scale.set(1, Math.max(0.001, u), 1);
        const hot = t < w.tw + 1.1;
        w.parts.forEach((p) => (p.material = hot ? M.weldHot : M.weldCool));
      });
      for (let i = 0; i < 40; i++) {
        const tau = t - tS - hash(i, 7) * 0.9;
        if (tau < 0 || tau > 0.6) {
          setDot(sparks, i, 0, -99, 0, 0.0001);
          continue;
        }
        const ang = hash(i, 8) * Math.PI * 2, sp = 0.6 + hash(i, 9) * 0.9;
        setDot(sparks, i, Math.cos(ang) * sp * tau, RT + 0.02 + (1.2 + hash(i, 10)) * tau - 4.9 * tau * tau, G + Math.sin(ang) * sp * tau * 0.6, 1 - tau / 0.6);
      }
      sparks.instanceMatrix.needsUpdate = true;
      ui.label("weld", "வெல்ட்", new V3(0, RT, G), win(t, at(c, 0, 0.2), at(c, 0, 0.55), 0.2, 0.2), "");
      ui.label("long", "ஒரே நீளமான ரெயில்", new V3(-3.5, RT, G), win(t, at(c, 0, 0.82), c.e(0) + 0.5, 0.25, 0.2), "good");
      ui.draw.push((X, tt) => sparkles(X, 540, 760, 220, win(t, at(c, 0, 0.85), c.e(0) + 0.6, 0.2, 0.3), tt, 8, 5));
    },
  };
}

// ───────────── 13-14. Clips hold the long rail; laid at a middle temperature ─────────────
function clip(c) {
  const M = mats();
  const scene = new THREE.Scene();
  outdoor(scene, { target: [0, 0.2, G], box: 2.5 });
  ballast(scene, -60, 60);
  const xs = range(-30, 30, 0.6);
  sleeperRow(scene, xs, "concrete");
  const rl = rails(scene, [[-60, 60]]);
  // Clips on sleepers near the camera: a shoulder in the concrete and a yellow spring clip on the foot.
  const clipGeo = new THREE.TorusGeometry(0.05, 0.012, 10, 28, Math.PI * 1.45);
  const clips = [];
  for (const x of xs.filter((x) => Math.abs(x) < 3.1))
    for (const s of [-1, 1])
      for (const d of [-1, 1]) {
        const z = s * G + d * (FW / 2 + 0.03);
        box(0.09, 0.06, 0.05, M.plate, x, SLH + 0.03, z + d * 0.045, scene);
        const m = mesh(clipGeo, M.clip, false);
        m.rotation.set(0, d > 0 ? Math.PI / 2 : -Math.PI / 2, 0);
        m.position.set(x, RB + FH + 0.03, z);
        scene.add(m);
        clips.push({ m, x, y: RB + FH + 0.03 });
      }
  const pushers = [-1, 1].map((d) => {
    const a = arrow3(0.36, 0.025);
    a.rotation.y = d > 0 ? Math.PI / 2 : -Math.PI / 2;
    a.userData.d = d;
    scene.add(a);
    return a;
  });
  const tC = (x) => at(c, 0, 0.1) + ((x + 3) / 6) * (at(c, 0, 0.42) - at(c, 0, 0.1));
  const tPush = at(c, 0, 0.6);
  const keys = [
    { t: c.s(0) - 0.4, p: [1.5, 1.15, G + 1.75], l: [0, 0.18, G - 0.05] },
    { t: c.e(0), p: [0.9, 1.0, G + 1.6], l: [0, 0.2, G - 0.05] },
    { t: c.e(1) + 0.5, p: [-1.3, 1.5, G + 2.4], l: [0, 0.15, 0.1] },
  ];
  return {
    scene,
    update(t) {
      glide(keys, t, 36);
      clips.forEach((cl) => {
        const u = k(t, tC(cl.x), tC(cl.x) + 0.35);
        cl.m.visible = u > 0.01;
        cl.m.position.y = cl.y + (1 - u) * 0.6;
      });
      const pu = win(t, tPush, c.e(0) + 0.2, 0.3, 0.25);
      pushers.forEach((a) => {
        const d = a.userData.d;
        a.visible = pu > 0.01;
        a.position.set(d * (0.12 + 0.05 * Math.abs(Math.sin(t * 7))), RT + 0.08, G);
        a.scale.setScalar(0.4 + 0.6 * pu);
      });
      // The rail strains a hair, but stays put.
      rl.forEach((p) => (p.g.position.x = -60 + (pu > 0.01 ? Math.sin(t * 60) * 0.002 * pu : 0)));
      ui.label("clip", "க்ளிப்",new V3(0.3, RB + FH + 0.06, G + FW / 2 + 0.03), win(t, at(c, 0, 0.35), at(c, 0, 0.62), 0.2, 0.2), "");
      ui.label("hold", "நகரவே முடியாது", new V3(0, RT + 0.1, G), win(t, at(c, 0, 0.72), c.e(0) + 0.3, 0.25, 0.2), "good");
      ui.draw.push((X, tt) => {
        tick(X, 540, 390, 120, win(t, at(c, 0, 0.8), c.e(0) + 0.3, 0.15, 0.2));
        gauge(X, win(t, c.s(1) - 0.1, c.e(1) + 0.5, 0.3, 0.2), k(t, at(c, 1, 0.25), at(c, 1, 0.75)), tt);
      });
    },
  };
}
/** Line 14: a cold → hot gauge across the top, the marker settling in the middle. */
function gauge(X, a, f, tt) {
  if (a < 0.01) return;
  X.save();
  X.globalAlpha = Math.min(1, a * 1.4);
  const x0 = 170, x1 = 910, y = 360, hgt = 48;
  X.shadowColor = "rgba(0,0,0,.3)";
  X.shadowBlur = 14;
  const gr = X.createLinearGradient(x0, 0, x1, 0);
  gr.addColorStop(0, "#2f8cff");
  gr.addColorStop(0.5, "#7ad35a");
  gr.addColorStop(1, "#ff3b2f");
  X.fillStyle = gr;
  X.beginPath();
  X.roundRect(x0, y - hgt / 2, x1 - x0, hgt, hgt / 2);
  X.fill();
  X.shadowColor = "transparent";
  X.lineWidth = 8;
  X.strokeStyle = "#ffffff";
  X.stroke();
  X.font = '58px "Head"';
  X.textAlign = "center";
  X.lineJoin = "round";
  X.lineWidth = 12;
  X.strokeStyle = "#14213d";
  for (const [tx, txt, col] of [[x0 + 60, "குளிர்", "#9fd0ff"], [x1 - 60, "வெயில்", "#ffb199"]]) {
    X.strokeText(txt, tx, y + 100);
    X.fillStyle = col;
    X.fillText(txt, tx, y + 100);
  }
  // The marker slides from the hot end to the middle.
  const mx = lerp(x1 - 40, (x0 + x1) / 2, ease(f)) + Math.sin(tt * 6) * 4 * (1 - f);
  X.fillStyle = "#ffffff";
  X.strokeStyle = "#14213d";
  X.lineWidth = 6;
  X.beginPath();
  X.moveTo(mx, y - hgt / 2 - 4);
  X.lineTo(mx - 26, y - hgt / 2 - 46);
  X.lineTo(mx + 26, y - hgt / 2 - 46);
  X.closePath();
  X.fill();
  X.stroke();
  const ta = clamp01(f * 3 - 2);
  if (ta > 0) {
    X.globalAlpha = Math.min(1, a * 1.4) * ta;
    X.font = '64px "Head"';
    X.lineWidth = 14;
    X.strokeText("நடு", mx, y - 100);
    X.fillStyle = "#ffd23c";
    X.fillText("நடு", mx, y - 100);
  }
  X.restore();
}

// ───────────── 15-16. The expansion joint: tapered rails sliding side by side ─────────────
function joint(c) {
  const M = mats();
  const scene = new THREE.Scene();
  outdoor(scene, { target: [0.5, 0.2, 0], box: 4 });
  ballast(scene, -60, 60);
  sleeperRow(scene, range(-30, 30, 0.6).map((x) => x + 0.3), "concrete");
  const L = 1.6; // taper length
  const mov = new THREE.Group(); // the long rail + its tapered tongue: slides
  scene.add(mov);
  // The sliding tongue's head is tinted while it is explained (a teaching highlight).
  const tongueHead = M.head.clone();
  const TG0 = new THREE.Color(0xd5dbe2), TG1 = new THREE.Color(0xffd23c);
  for (const s of [-1, 1]) {
    // Moving side: the long rail ends at x = 0, then a tongue whose outer side tapers to a point.
    const r = makeRail(40, 1);
    r.position.set(-40, 0, s * G);
    mov.add(r);
    const tf = box(L, FH, FW * 0.8, M.web, L / 2, RB + FH / 2, s * G);
    const tw = box(L, WBH, WBW, M.web, L / 2, RB + FH + WBH / 2, s * (G - 0.02));
    const sh = new THREE.Shape();
    const zi = s * (G - HW / 2), zo = s * (G + HW / 2), zp = s * (G - HW / 2 + 0.012);
    sh.moveTo(0, -zi);
    sh.lineTo(L, -zi);
    sh.lineTo(L, -zp);
    sh.lineTo(0, -zo);
    sh.closePath();
    const hg = new THREE.ExtrudeGeometry(sh, { depth: HH, bevelEnabled: false });
    hg.rotateX(-Math.PI / 2);
    hg.translate(0, RB + FH + WBH, 0);
    const head = mesh(hg, tongueHead);
    mov.add(tf, tw, head);
    // Fixed side: a stock rail running alongside the tongue (outside it), then bending back in line.
    const so = s * (G + HW);
    const sr = makeRail(1.95, 1);
    sr.position.set(-0.35, 0, so);
    scene.add(sr);
    const bend = makeRail(0.42, 1);
    bend.position.set(1.6, 0, so);
    bend.rotation.y = s * Math.atan2(HW, 0.4);
    scene.add(bend);
    const fixed = makeRail(40, 1);
    fixed.position.set(2.0, 0, s * G);
    scene.add(fixed);
  }
  const bg = bogie(scene);
  const tSl = at(c, 0, 0.45);
  const tName = at(c, 1, 0.05);
  const tRoll0 = at(c, 1, 0.3), tRoll1 = c.e(1) + 0.6;
  const MP = new V3(0.8, RT, G + 0.04);
  const keys = [
    { t: c.s(0) - 0.4, p: [-2.2, 2.8, G + 1.6], l: [0.9, RT, G] },
    { t: at(c, 0, 0.45), p: [-1.25, 2.0, G + 0.45], l: [0.95, RT, G + 0.03] },
    { t: c.e(0), p: [-1.1, 1.9, G + 0.4], l: [0.95, RT, G + 0.03] },
    { t: c.e(1) + 0.6, p: [-1.4, 2.6, 4.0], l: [0.8, 0.25, 0.1] },
  ];
  return {
    scene,
    update(t) {
      glide(keys, t, 38);
      const a = k(t, tSl - 0.3, tSl + 0.2);
      mov.position.x = 0.16 * Math.sin((t - tSl) * 2.4) * a;
      tongueHead.color.lerpColors(TG0, TG1, k(t, at(c, 0, 0.2), at(c, 0, 0.4)) * (1 - k(t, c.s(1) + 0.4, c.s(1) + 1.2)));
      const rx = lerp(-7, 7, clamp01((t - tRoll0) / (tRoll1 - tRoll0)));
      bg.group.visible = t > tRoll0 - 0.1 && t < tRoll1;
      bg.place(rx);
      ui.label("slide", "வழுக்கி நகரும்", MP, win(t, tSl, c.e(0) + 0.3, 0.25, 0.2), "good");
      ui.label("smooth", "தடக் இல்ல", new V3(0.8, RT, G), win(t, at(c, 1, 0.55), c.e(1) + 0.5, 0.25, 0.2), "good");
      ui.draw.push((X, tt) => {
        const p = screen(MP);
        const ea = win(t, tSl, c.e(0) + 0.3, 0.25, 0.2);
        // Two arrows along the rail's on-screen direction, beside the tongue.
        const q = screen(MP.clone().add(new V3(0.4, 0, 0)));
        const ang = Math.atan2(q.y - p.y, q.x - p.x);
        const nx = -Math.sin(ang) * 150, ny = Math.cos(ang) * 150;
        const ox = p.x + (nx > 0 ? nx : -nx), oy = p.y + (nx > 0 ? ny : -ny);
        arrow(X, ox + Math.cos(ang) * 20, oy + Math.sin(ang) * 20, ang, 140, ea, "#ff7a1a", 24);
        arrow(X, ox - Math.cos(ang) * 20, oy - Math.sin(ang) * 20, ang + Math.PI, 140, ea, "#ff7a1a", 24);
        nameTag(X, "எக்ஸ்பான்ஷன் ஜாயின்ட்", 540, 480, win(t, tName, c.e(1) + 0.5, 0.2, 0.2));
        tick(X, 540, 330, 110, win(t, at(c, 1, 0.6), c.e(1) + 0.5, 0.15, 0.2));
        sparkles(X, p.x, p.y, 150, win(t, tName, tName + 1.2, 0.2, 0.4), tt, 7, 8);
      });
    },
  };
}

// ───────────── 17. An old jointed track: a toy train rolls by, "tadak" at every gap ─────────────
function trainCar(scene, len, loco) {
  const M = mats();
  const g = new THREE.Group();
  const bogies = [-(len / 2 - 1.5), len / 2 - 1.5].map((x) => {
    const b = bogie(scene);
    scene.remove(b.group);
    g.add(b.group);
    return { b, x };
  });
  const y0 = RT + R + 0.42;
  box(len - 1.0, 0.3, 1.5, M.under, 0, y0 - 0.05, 0, g);
  const bodyM = loco ? M.body : M.coach;
  const body = box(len, 1.55, 2.0, bodyM, 0, y0 + 0.85, 0, g);
  box(len + 0.02, 0.16, 2.02, loco ? M.stripe : M.body, 0, y0 + 0.5, 0, g);
  box(len - 0.2, 0.14, 1.8, M.roof, 0, y0 + 1.7, 0, g);
  // Windows on both sides.
  const n = loco ? 3 : 6;
  for (let i = 0; i < n; i++) {
    const x = loco ? len / 2 - 1.1 - i * 0.95 : -len / 2 + 0.9 + (i * (len - 1.8)) / (n - 1);
    for (const s of [-1, 1]) {
      const w = box(loco ? 0.6 : 0.85, 0.5, 0.02, M.glass, x, y0 + 1.15, s * 1.005, g);
      w.castShadow = false;
    }
  }
  // Buffers and a coupler at both ends.
  for (const e of [-1, 1]) {
    for (const s of [-1, 1]) {
      const bf = mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.22, 16), M.axlebox, false);
      bf.rotation.z = Math.PI / 2;
      bf.position.set(e * (len / 2 + 0.11), y0 + 0.05, s * 0.6);
      g.add(bf);
    }
    box(0.24, 0.1, 0.18, M.under, e * (len / 2 + 0.1), y0 - 0.02, 0, g);
  }
  if (loco) {
    box(0.04, 0.9, 1.9, M.under, len / 2 + 0.01, y0 + 0.35, 0, g);
    const hl = mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.06, 20), M.stripe, false);
    hl.rotation.z = Math.PI / 2;
    hl.position.set(len / 2 + 0.03, y0 + 1.62, 0);
    g.add(hl);
    box(0.02, 0.55, 1.5, M.glass, len / 2 + 0.005, y0 + 1.15, 0, g);
    for (const s of [-1, 1]) {
      const lamp = mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.06, 20), M.stripe, false);
      lamp.rotation.z = Math.PI / 2;
      lamp.position.set(len / 2 + 0.03, y0 + 0.35, s * 0.6);
      g.add(lamp);
    }
  }
  body.castShadow = true;
  scene.add(g);
  return {
    g,
    place(x) {
      g.position.x = x;
      bogies.forEach(({ b, x: bx }) => b.place(bx, () => 0, x));
    },
    wheelXs(x) {
      const out = [];
      for (const { x: bx } of bogies) for (const d of [-WB / 2, WB / 2]) out.push(x + bx + d);
      return out;
    },
    bogies,
  };
}
function train(c) {
  const scene = new THREE.Scene();
  outdoor(scene, { target: [0, 0.6, 0], box: 9, sun: [4, 8, 6] });
  ballast(scene, -60, 60);
  sleeperRow(scene, range(-40, 40, 0.6).map((x) => x + 0.3), "wood");
  const pieces = [];
  for (let a = -38.5; a < 38.5; a += 3.5) pieces.push([a, a + 3.5]);
  rails(scene, pieces).forEach((p) => setPiece(p, GAP));
  for (let x = -35; x <= 35; x += 3.5) for (const s of [-1, 1]) fishplates(scene, x, s);
  const loco = trainCar(scene, 7, true);
  const coach = trainCar(scene, 8, false);
  const t0 = c.s(0) - 0.4, t1 = c.e(0) + 0.7;
  const x0 = -9, x1 = 4.5;
  const v = (x1 - x0) / (t1 - t0);
  const front = (t) => x0 + v * (t - t0);
  const keys = [
    { t: t0, p: [9.0, 2.3, 9.4], l: [-2.6, 1.0, 0] },
    { t: t1, p: [7.8, 2.0, 8.0], l: [-1.2, 0.9, 0] },
  ];
  return {
    scene,
    update(t) {
      glide(keys, t, 40);
      const fx = front(t);
      const lx = fx - 3.5, cx = fx - 7 - 0.4 - 4;
      loco.place(lx);
      coach.place(cx);
      // "தடக்" at every gap a near-side wheel just crossed.
      const hits = [];
      for (const wx of [...loco.wheelXs(lx), ...coach.wheelXs(cx)]) {
        const gx = Math.floor(wx / 3.5) * 3.5;
        const tau = (wx - gx) / v;
        if (tau < 0.5) hits.push([gx, tau]);
      }
      ui.draw.push((X) => {
        hits.forEach(([gx, tau], i) => {
          const p = screen(new V3(gx, RT, G));
          if (p.x < 40 || p.x > 1040) return;
          const a = 1 - tau / 0.5;
          pulse(X, p.x, p.y, tau / 0.5, "#ffd23c");
          bang(X, "தடக்!", Math.min(860, Math.max(220, p.x)), 330 + (i % 2) * 120, a, 92);
        });
      });
    },
  };
}

/** Thumbnail frame (last 0.1 s; a thumbnail.png in the video folder replaces the 3D). */
export const THUMB = {
  at: 1.3,
  y: 130,
  lines: [
    { text: "Train போகும்போது", kind: "ink", size: 92 },
    { text: "ஏன் <em>தடக் தடக்?</em>", kind: "banner", size: 96 },
    { text: "வாங்க <em>தெரிஞ்சுக்கலாம்</em>", kind: "banner", size: 72, y: 1650, color: "#0b1d4a", stroke: "#030a1f", tilt: 0.025 },
  ],
};

export const SCENES = {
  hook: (c, tl) => hero(c, tl, "start"),
  lay,
  heat,
  gap,
  wheel,
  weld,
  clip,
  joint,
  train,
  outro: (c, tl) => hero(c, tl, "end"),
};
