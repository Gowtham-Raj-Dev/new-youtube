/**
 * Decrypted Things 06 "Tube Light Blink": why a tube light blinks two or three times before it lights.
 * Build-it story on a blue circuit board: a plain glass tube with gas, straight to a switch: nothing →
 * a filament at each end warms up: still nothing → a choke (copper coil): cut its current and it kicks a
 * big voltage → an arc → who cuts it? the starter (a strip that bends shut, then springs open) → the miss:
 * it closes and tries again (the blink) → inside, mercury vapour gives UV, the white coating turns it into
 * light → once lit the choke keeps the current in check.
 * Hook/outro: a real upright tube fitting on a home wall blinking on, a red ring on its starter (the loop).
 */
import { THREE, V3, ui, camera, W, H, clamp01, ease, lerp, k, win, fract, hash, sky, lights, box, dots, setDot, glide } from "/core.js";
import { cross, tick, arrow, sparkles } from "/kit/icons.js";

// ───────────── helpers ─────────────
const at = (c, i, f) => c.s(i) + (c.e(i) - c.s(i)) * f;
const screen = (v) => {
  const p = v.clone().project(camera);
  return { x: ((p.x + 1) / 2) * W, y: ((1 - p.y) / 2) * H };
};
const std = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.55, metalness: 0, ...o });
const basic = (color, o = {}) => new THREE.MeshBasicMaterial({ color, ...o });
const HIDE = (m, i) => setDot(m, i, 0, -99, 0, 0.0001);

let MAT = null;
function mats() {
  if (MAT) return MAT;
  MAT = {
    board: std(0x3f73c4, { roughness: 0.85 }),
    frame: std(0xf4f7fb, { roughness: 0.6 }),
    wire: std(0xf2f5f9, { roughness: 0.45 }),
    cap: std(0xd5dbe3, { metalness: 0.7, roughness: 0.3 }),
    pin: std(0xe0b14a, { metalness: 0.7, roughness: 0.3 }),
    filWire: std(0x8c96a3, { metalness: 0.5, roughness: 0.4 }),
    iron: std(0x3b4252, { metalness: 0.5, roughness: 0.45 }),
    copper: std(0xd9822b, { metalness: 0.55, roughness: 0.32 }),
    plate: std(0x59657a, { metalness: 0.4, roughness: 0.5 }),
    white: std(0xffffff, { roughness: 0.35 }),
    rocker: std(0xe9edf2, { roughness: 0.35 }),
    red: std(0xff3b30, { roughness: 0.4 }),
    base: std(0x1f2a3a, { roughness: 0.6 }),
    steel: std(0xc0c7d0, { metalness: 0.6, roughness: 0.3 }),
    elec: std(0xffd23c, { roughness: 0.3, emissive: 0xffa000, emissiveIntensity: 0.7 }),
    gas: std(0xeaf6ff, { roughness: 0.3 }),
    hg: std(0xa98cf0, { roughness: 0.3, metalness: 0.2 }),
    wall: std(0xcbe8d6, { roughness: 0.95 }),
    batten: std(0xf7f7f5, { roughness: 0.4, metalness: 0.1 }),
    navy: std(0x1b2a41, { roughness: 0.5 }),
    uv: std(0x8a4dff, { roughness: 0.3, emissive: 0x6a2cff, emissiveIntensity: 0.9 }),
    ray: std(0xfff3b0, { roughness: 0.3, emissive: 0xffe080, emissiveIntensity: 1 }),
    bulb: std(0xeaf6ff, { roughness: 0.1, transparent: true, opacity: 0.35, depthWrite: false }),
  };
  return MAT;
}
const glassMat = (opacity = 0.36) =>
  new THREE.MeshPhysicalMaterial({ color: 0xe8f7ff, roughness: 0.05, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.05, transparent: true, opacity, depthWrite: false, side: THREE.DoubleSide });

// Layout (metres, toy scale). The tube stands upright on the board; wires run at the tube's depth TZ.
const TZ = 0.09, TR = 0.065, YB = 0.4, YT = 2.0, FB = 0.5, FT = 1.9, YC = 1.2;
const CH = [0.45, 1.3], ST = [-0.42, 1.2], SW = [0.45, 0.42];
const RA = [[0.45, 0.52], [0.45, 1.1]];
const RB = [[0.45, 1.1], [0.45, 1.5]];
const RC = [[0.45, 1.5], [0.45, 2.15], [0.025, 2.15], [0.025, 2.04]];
const LA = [[-0.025, 2.04], [-0.025, 2.15], [-0.42, 2.15], [-0.42, 1.3]];
const LC = [[-0.42, 1.1], [-0.42, 0.25], [-0.025, 0.25], [-0.025, 0.36]];
const RET = [[0.025, 0.36], [0.025, 0.2], [0.38, 0.2], [0.38, 0.32]];
const SWIN = [[0.38, 0.32], [0.45, 0.42], [0.45, 0.52]];
const FILT = [[0.025, 2.04], [0.032, FT], [-0.032, FT], [-0.025, 2.04]];
const FILB = [[-0.025, 0.36], [-0.032, FB], [0.032, FB], [0.025, 0.36]];
const s1 = (a) => a.slice(1);
// A: the heating loop (starter closed): switch → choke → top filament → starter → bottom filament → back.
const LOOP_A = [...RA, ...s1(RB), ...s1(RC), ...s1(FILT), ...s1(LA), [-0.42, 1.1], ...s1(LC), ...s1(FILB), ...s1(RET), ...s1(SWIN)];
// B: lit: switch → choke → through the tube (the arc) → back.
const LOOP_B = [...RA, ...s1(RB), ...s1(RC), [0.032, FT], [0, FT - 0.04], [0, FB + 0.04], [0.032, FB], ...RET, ...s1(SWIN)];
// D: the naive tube: switch straight to the top pin (current stops there).
const DIRECT = [...RA, ...s1(RB), ...s1(RC)];

/** A polyline path (board points) with at(u) → V3. */
function pathOf(pts, loop = true) {
  const P = pts.map((p) => new V3(p[0], p[1], TZ));
  const cum = [0];
  for (let i = 1; i < P.length; i++) cum.push(cum[i - 1] + P[i].distanceTo(P[i - 1]));
  const len = cum[cum.length - 1];
  return {
    len,
    at(u, out) {
      const d = (loop ? fract(u) : clamp01(u)) * len;
      let i = 1;
      while (i < P.length - 1 && cum[i] < d) i++;
      const f = (d - cum[i - 1]) / Math.max(1e-6, cum[i] - cum[i - 1]);
      return out.copy(P[i - 1]).lerp(P[i], clamp01(f));
    },
  };
}
const UP = new V3(0, 1, 0);
/** A rod between two points. */
function rod(a, b, r, mat, seg = 10) {
  const d = b.clone().sub(a);
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, d.length(), seg), mat);
  m.position.copy(a).add(b).multiplyScalar(0.5);
  m.quaternion.setFromUnitVectors(UP, d.normalize());
  m.castShadow = true;
  return m;
}
/** A wire along board points: rods + round joints. */
function wire(pts, parent, r = 0.009) {
  const M = mats();
  const g = new THREE.Group();
  const P = pts.map((p) => new V3(p[0], p[1], TZ));
  for (let i = 1; i < P.length; i++) g.add(rod(P[i - 1], P[i], r, M.wire));
  for (const p of P) {
    const j = new THREE.Mesh(new THREE.SphereGeometry(r, 10, 8), M.wire);
    j.position.copy(p);
    g.add(j);
  }
  parent.add(g);
  return g;
}
class HelixX extends THREE.Curve {
  getPoint(u, out = new V3()) {
    const a = u * Math.PI * 2 * 9;
    return out.set(-0.032 + 0.064 * u, 0.008 * Math.cos(a), 0.008 * Math.sin(a));
  }
}
class HelixY extends THREE.Curve {
  constructor(r, h, turns) {
    super();
    Object.assign(this, { r, h, turns });
  }
  getPoint(u, out = new V3()) {
    const a = u * Math.PI * 2 * this.turns;
    return out.set(this.r * Math.cos(a), -this.h / 2 + this.h * u, this.r * Math.sin(a));
  }
}
/** A jagged arc from y0 to y1 along the local y axis. */
function arcGeo(y0, y1, seed, r, amp) {
  const pts = [];
  const n = 22;
  for (let j = 0; j <= n; j++) {
    const u = j / n;
    const env = Math.sqrt(Math.sin(Math.PI * u));
    pts.push(new V3((hash(j, seed) - 0.5) * 2 * amp * env, lerp(y0, y1, u), (hash(j, seed + 9) - 0.5) * 2 * amp * env));
  }
  return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 160, r, 6, false);
}

/**
 * The tube light. `real`: a home fitting (batten, holders, starter on the batten; no board or wires).
 * Otherwise the diagram board: switch, wires, choke, starter, electrons. Scenes show/hide parts.
 */
function rig(scene, o = {}) {
  const M = mats();
  const real = !!o.real;
  const R = { real };
  const g = new THREE.Group();
  scene.add(g);
  // ── the tube (its own group, centred, so it can pop in) ──
  const tube = new THREE.Group();
  tube.position.set(0, YC, TZ);
  g.add(tube);
  R.tube = tube;
  const ty = (m, y) => (m.position.set(0, y - YC, 0), tube.add(m), m);
  R.glassM = glassMat();
  const glass = ty(new THREE.Mesh(new THREE.CylinderGeometry(TR, TR, YT - YB, 48, 1, true), R.glassM), YC);
  glass.renderOrder = 3;
  R.coatM = std(0xf1f3f6, { roughness: 0.75, emissive: 0xffffff, emissiveIntensity: 0, side: THREE.DoubleSide });
  R.coat = ty(new THREE.Mesh(new THREE.CylinderGeometry(TR - 0.006, TR - 0.006, YT - YB - 0.02, 40, 1, true), R.coatM), YC);
  R.coat.visible = !!o.coat;
  R.plasmaM = basic(0x8f8cff, { transparent: true, opacity: 0, depthWrite: false });
  R.plasma = ty(new THREE.Mesh(new THREE.CylinderGeometry(TR - 0.014, TR - 0.014, FT - FB - 0.04, 32), R.plasmaM), (FB + FT) / 2);
  R.endM = basic(0xff8a3a, { transparent: true, opacity: 0, depthWrite: false });
  for (const y of [FB, FT]) ty(new THREE.Mesh(new THREE.CylinderGeometry(TR - 0.004, TR - 0.004, 0.09, 32, 1, true), R.endM), y);
  for (const [cy, py] of [[0.425, 0.375], [1.975, 2.025]]) {
    const cap = ty(new THREE.Mesh(new THREE.CylinderGeometry(TR + 0.006, TR + 0.006, 0.07, 40), M.cap), cy);
    cap.castShadow = true;
    for (const px of [-0.025, 0.025]) {
      const p = ty(new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.03, 10), M.pin), py);
      p.position.x = px;
    }
  }
  R.filM = std(0x8c96a3, { metalness: 0.4, roughness: 0.4, emissive: 0xff5a00, emissiveIntensity: 0 });
  const coilG = new THREE.TubeGeometry(new HelixX(), 160, 0.0024, 6);
  R.fils = [FB, FT].map((y) => {
    const fg = new THREE.Group();
    fg.add(new THREE.Mesh(coilG, R.filM));
    for (const s of [-1, 1]) {
      const sup = new THREE.Mesh(new THREE.CylinderGeometry(0.0018, 0.0018, 0.06, 6), M.filWire);
      sup.position.set(s * 0.032, y < YC ? -0.03 : 0.03, 0);
      fg.add(sup);
    }
    return ty(fg, y);
  });
  R.arcCore = basic(0xffffff, { transparent: true, opacity: 1, depthWrite: false });
  R.arcSheath = basic(0x8a4dff, { transparent: true, opacity: 0.8, depthWrite: false });
  R.arcs = [0, 1, 2].map((i) => {
    const a = new THREE.Group();
    a.add(new THREE.Mesh(arcGeo(FB + 0.03 - YC, FT - 0.03 - YC, i * 13 + 3, 0.009, 0.034), R.arcCore));
    a.add(new THREE.Mesh(arcGeo(FB + 0.03 - YC, FT - 0.03 - YC, i * 13 + 3, 0.024, 0.034), R.arcSheath));
    a.visible = false;
    a.children.forEach((m) => (m.renderOrder = 5));
    tube.add(a);
    return a;
  });

  // ── the starter: a can with a glass bulb, a fixed contact and a two-metal strip that bends ──
  const sp = real ? [0.17, 1.15] : ST;
  const st = new THREE.Group();
  st.position.set(sp[0], sp[1], TZ);
  g.add(st);
  R.starter = st;
  R.canM = std(0xff8a1f, { roughness: 0.4, transparent: true, opacity: 1 });
  const can = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.15, 40), R.canM);
  can.position.y = -0.005;
  can.castShadow = true;
  const dome = new THREE.Mesh(new THREE.SphereGeometry(0.06, 32, 10, 0, Math.PI * 2, 0, Math.PI / 2), R.canM);
  dome.scale.y = 0.35;
  dome.position.y = 0.07;
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.066, 0.066, 0.022, 40), M.base);
  base.position.y = -0.089;
  const term = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.016, 10), M.pin);
  term.position.y = 0.092;
  st.add(can, dome, base, term);
  const bulb = new THREE.Mesh(new THREE.CylinderGeometry(0.027, 0.027, 0.085, 24, 1, true), M.bulb);
  bulb.position.y = -0.02;
  const bulbTop = new THREE.Mesh(new THREE.SphereGeometry(0.027, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2), M.bulb);
  bulbTop.position.y = 0.0225;
  const fixed = new THREE.Mesh(new THREE.CylinderGeometry(0.003, 0.003, 0.1, 8), M.filWire);
  fixed.position.set(0.013, -0.03, 0);
  st.add(bulb, bulbTop, fixed);
  const pivot = new THREE.Group();
  pivot.position.set(-0.014, -0.07, 0);
  const sa = new THREE.Mesh(new THREE.BoxGeometry(0.0035, 0.09, 0.014), M.steel);
  sa.position.set(-0.002, 0.045, 0);
  const sb = new THREE.Mesh(new THREE.BoxGeometry(0.0035, 0.09, 0.014), M.copper);
  sb.position.set(0.002, 0.045, 0);
  const tip = new THREE.Object3D();
  tip.position.set(0.004, 0.088, 0);
  pivot.add(sa, sb, tip);
  st.add(pivot);
  R.strip = pivot;
  R.tip = tip;
  R.bend = (x) => (pivot.rotation.z = -0.25 * clamp01(x));
  R.canOpacity = (x) => {
    R.canM.opacity = x;
    R.canM.depthWrite = x > 0.95;
  };

  if (real) {
    box(0.34, 1.62, 0.04, M.batten, 0.08, 1.2, 0.0, g);
    box(0.16, 0.09, 0.15, M.batten, 0, 0.375, 0.075, g);
    box(0.16, 0.09, 0.15, M.batten, 0, 2.025, 0.075, g);
    R.light = (t, lit) => {
      R.coatM.emissiveIntensity = lit * 1.6;
    };
    R.heat = (x) => {
      R.filM.emissiveIntensity = 2.2 * x;
      R.endM.opacity = 0.75 * x;
    };
    return R;
  }

  // ── the board ──
  box(1.5, 2.6, 0.03, M.board, 0.02, 1.15, -0.02, g);
  box(1.58, 2.68, 0.02, M.frame, 0.02, 1.15, -0.04, g);
  // ── the switch ──
  const sw = new THREE.Group();
  sw.position.set(SW[0], SW[1], TZ - 0.03);
  g.add(sw);
  box(0.17, 0.23, 0.05, M.white, 0, 0, 0, sw);
  const rk = new THREE.Group();
  rk.position.z = 0.03;
  box(0.07, 0.12, 0.03, M.rocker, 0, 0, 0, rk);
  box(0.024, 0.024, 0.006, M.red, 0, 0.035, 0.016, rk);
  sw.add(rk);
  R.sw = sw;
  R.switchOn = (x) => (rk.rotation.x = lerp(0.3, -0.3, clamp01(x)));
  // ── the choke: a see-through case, an iron core, a copper coil ──
  const ch = new THREE.Group();
  ch.position.set(CH[0], CH[1], TZ);
  g.add(ch);
  R.choke = ch;
  R.casingM = std(0x9fb3c8, { roughness: 0.35, transparent: true, opacity: 0.3, depthWrite: false });
  const casing = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.4, 0.16), R.casingM);
  ch.add(casing);
  ch.add(new THREE.LineSegments(new THREE.EdgesGeometry(casing.geometry), new THREE.LineBasicMaterial({ color: 0x14213d })));
  box(0.05, 0.36, 0.05, M.iron, 0, 0, 0, ch);
  box(0.18, 0.022, 0.13, M.plate, 0, 0.165, 0, ch);
  box(0.18, 0.022, 0.13, M.plate, 0, -0.165, 0, ch);
  const coil = new THREE.Mesh(new THREE.TubeGeometry(new HelixY(0.064, 0.27, 11), 420, 0.0105, 8), M.copper);
  coil.castShadow = true;
  ch.add(coil);
  for (const y of [-0.2, 0.2]) {
    const tm = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.03, 10), M.pin);
    tm.position.y = y;
    ch.add(tm);
  }
  // ── wires (the two bridges are the spots where the choke and the starter go) ──
  R.w = { RA: wire(RA, g), RB: wire(RB, g), RC: wire(RC, g), LA: wire(LA, g), LC: wire(LC, g), RET: wire(RET, g) };
  const half = (y, dy) => {
    const p = new THREE.Group();
    p.position.set(ST[0], y, TZ);
    p.add(rod(new V3(0, 0, 0), new V3(0, dy, 0), 0.009, M.wire));
    g.add(p);
    return p;
  };
  R.lbTop = half(1.3, -0.1);
  R.lbBot = half(1.1, 0.1);
  R.snap = (x) => {
    R.lbTop.rotation.z = 0.8 * x;
    R.lbBot.rotation.z = 0.8 * x;
  };
  R.bridge = (v) => (R.lbTop.visible = R.lbBot.visible = v);
  // ── electrons ──
  R.elec = dots(scene, 64, M.elec, 0.0135, 10);
  R.elec.castShadow = false;
  const paths = { A: pathOf(LOOP_A), B: pathOf(LOOP_B), D: pathOf(DIRECT, false) };
  const q = new V3();
  /** Electrons running round loop `key`; amt 0–1 thins them out. */
  R.flow = (t, key, amt, v = 0.5) => {
    const P = paths[key];
    for (let i = 0; i < 64; i++) {
      if (amt <= 0.001 || hash(i, 7) > amt) {
        HIDE(R.elec, i);
        continue;
      }
      P.at(i / 64 + (t * v) / P.len, q);
      setDot(R.elec, i, q.x, q.y, q.z + 0.012, 1);
    }
    R.elec.instanceMatrix.needsUpdate = true;
  };
  /** Electrons from the switch that queue up at the tube's top pin (no way through). */
  R.queue = (t, t0) => {
    const P = paths.D;
    const prog = ((t - t0) * 0.6) / P.len;
    for (let i = 0; i < 64; i++) {
      const u = Math.min(prog - i * 0.045, 1 - i * 0.03);
      if (i >= 22 || u < 0) {
        HIDE(R.elec, i);
        continue;
      }
      P.at(u, q);
      setDot(R.elec, i, q.x, q.y, q.z + 0.012, 1);
    }
    R.elec.instanceMatrix.needsUpdate = true;
  };
  R.light = (t, lit, arc = lit) => {
    if (R.coat.visible) {
      R.coatM.emissiveIntensity = lit * 1.6;
      R.plasmaM.opacity = 0;
    } else R.plasmaM.opacity = lit * 0.35;
    R.plasma.visible = R.plasmaM.opacity > 0.01;
    const v = Math.floor(t * 23) % 3;
    R.arcs.forEach((a, i) => (a.visible = arc > 0.05 && i === v && !R.coat.visible));
    R.arcSheath.opacity = 0.8 * clamp01(arc);
  };
  R.heat = (x) => {
    R.filM.emissiveIntensity = 2.2 * x;
    R.endM.opacity = R.coat.visible ? 0.75 * x : 0;
  };
  return R;
}

/** Soft toy lab light + sky, for the board. */
function lab(scene, target = [0, 1.15, 0], box = 1.7) {
  scene.background = sky("#4fa3f7", "#dff1ff");
  return lights(scene, { sun: [1.2, 3.4, 3.6].map((v, i) => v + target[i] * (i === 1 ? 1 : 0)), target, color: 0xffffff, power: 1.9, hemi: [0xffffff, 0x8a93a6, 0.8], box, env: 0.5 });
}
const WIDE = { p: [0.55, 1.4, 4.7], l: [0.03, 0.98, 0] };
const WIDE2 = { p: [0.42, 1.32, 4.45], l: [0.03, 0.99, 0] };

// ───────────── 2D icons ─────────────
/** A yellow lightning bolt (the voltage kick). */
function bolt(X, x, y, s, a) {
  if (a < 0.003) return;
  const P = [[-0.1, -1], [0.5, -1], [0.15, -0.2], [0.55, -0.2], [-0.3, 1], [-0.05, 0.12], [-0.45, 0.12]];
  const sc = s * (0.7 + 0.3 * ease(a));
  X.save();
  X.globalAlpha = a;
  X.translate(x, y);
  X.scale(sc, sc);
  X.beginPath();
  P.forEach(([px, py], i) => (i ? X.lineTo(px, py) : X.moveTo(px, py)));
  X.closePath();
  X.lineJoin = "round";
  X.lineWidth = 14 / sc;
  X.strokeStyle = "#14213d";
  X.stroke();
  X.fillStyle = "#ffd23c";
  X.fill();
  X.restore();
}
/** A current meter: green → yellow → red band, a needle at v (0–1), an optional red ghost needle. */
function gauge(X, cx, cy, r, v, a, ghost = -1) {
  if (a < 0.003) return;
  X.save();
  X.globalAlpha = a;
  X.fillStyle = "#ffffff";
  X.strokeStyle = "#14213d";
  X.lineWidth = 6;
  X.beginPath();
  X.roundRect(cx - r - 46, cy - r - 46, 2 * r + 92, r + 112, 34);
  X.fill();
  X.stroke();
  for (const [a0, a1, col] of [[0, 0.5, "#2ecc71"], [0.5, 0.75, "#ffc93c"], [0.75, 1, "#ff3b30"]]) {
    X.beginPath();
    X.arc(cx, cy, r, Math.PI + a0 * Math.PI, Math.PI + a1 * Math.PI);
    X.lineWidth = 30;
    X.strokeStyle = col;
    X.stroke();
  }
  const needle = (u, col) => {
    const ang = Math.PI + clamp01(u) * Math.PI;
    X.beginPath();
    X.moveTo(cx, cy);
    X.lineTo(cx + Math.cos(ang) * (r - 8), cy + Math.sin(ang) * (r - 8));
    X.lineWidth = 12;
    X.lineCap = "round";
    X.strokeStyle = col;
    X.stroke();
  };
  if (ghost >= 0) needle(ghost, "#ff3b30");
  needle(v, "#14213d");
  X.beginPath();
  X.arc(cx, cy, 16, 0, Math.PI * 2);
  X.fillStyle = "#14213d";
  X.fill();
  X.font = '44px "Head"';
  X.textAlign = "center";
  X.fillText("கரண்ட்", cx, cy + 56);
  X.restore();
}
/** Red ring + arrow + sparkles round a screen point (the hook's call-out). */
function ring(X, p, r, a, tt) {
  X.globalAlpha = a;
  X.lineWidth = 14;
  X.strokeStyle = "#ff2d20";
  X.shadowColor = "rgba(0,0,0,.35)";
  X.shadowBlur = 12;
  X.beginPath();
  X.arc(p.x, p.y, r * (0.7 + 0.3 * ease(a)) * (1 + 0.05 * Math.sin(tt * 7)), 0, Math.PI * 2);
  X.stroke();
  X.shadowColor = "transparent";
  X.globalAlpha = 1;
  arrow(X, p.x + r + 150, p.y + r + 120, Math.atan2(-1, -1.2), 160, a, "#ff2d20", 30);
  sparkles(X, p.x, p.y, r * 1.4, a, tt, 6, 21);
}

// ───────────── 1 + 20. Hook and outro: a real fitting on a home wall, blinking on ─────────────
/** Starter closed (ends glow) → opens → a flash; twice it fails, the third time it stays on. */
function blinkAt(t, s) {
  const closed = [[s + 0.15, s + 0.6], [s + 0.74, s + 1.25], [s + 1.39, s + 1.9]];
  const flash = [[s + 0.6, s + 0.74], [s + 1.25, s + 1.39]];
  let heat = 0, lit = 0, shut = 0;
  for (const [a, b] of closed) if (t >= a && t < b) (heat = Math.min(1, (t - a) * 5)), (shut = 1);
  for (const [a, b] of flash) if (t >= a && t < b) lit = 0.85;
  if (t >= s + 1.9) (lit = Math.min(1, 0.7 + (t - s - 1.9) * 3)), (heat = 0.35);
  return { heat, lit, shut };
}
function hero(c, tl, mode) {
  const M = mats();
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0xcbe8d6);
  const L = lights(scene, { sun: [1.6, 3.4, 3.4], target: [0, 1.1, 0], color: 0xfff6ea, power: 1.3, hemi: [0xffffff, 0x9aa6b5, 0.6], box: 1.8, env: 0.4 });
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(10, 7), M.wall);
  wall.position.set(0, 1.2, -0.03);
  wall.receiveShadow = true;
  scene.add(wall);
  const R = rig(scene, { real: true, coat: true });
  // A switchboard and a wall clock (no numbers) beside it.
  const sb = new THREE.Group();
  sb.position.set(-0.5, 0.8, 0);
  scene.add(sb);
  box(0.27, 0.35, 0.035, M.white, 0, 0, 0, sb);
  const rockers = [[-0.065, 0.075], [0.065, 0.075], [-0.065, -0.075], [0.065, -0.075]].map(([x, y]) => {
    const p = new THREE.Group();
    p.position.set(x, y, 0.025);
    box(0.075, 0.1, 0.022, M.rocker, 0, 0, 0, p);
    sb.add(p);
    p.rotation.x = 0.3;
    return p;
  });
  box(0.02, 0.02, 0.006, M.red, -0.065, 0.14, 0.02, sb);
  const ck = new THREE.Group();
  ck.position.set(-0.5, 1.7, 0.0);
  scene.add(ck);
  const face = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.025, 48), M.white);
  face.rotation.x = Math.PI / 2;
  face.castShadow = true;
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.016, 10, 48), M.navy);
  ck.add(face, rim);
  for (let i = 0; i < 12; i++) {
    const d = box(0.012, i % 3 ? 0.02 : 0.035, 0.004, M.navy, 0, 0, 0.016, ck);
    d.position.set(Math.sin((i / 12) * Math.PI * 2) * 0.12, Math.cos((i / 12) * Math.PI * 2) * 0.12, 0.016);
    d.rotation.z = -(i / 12) * Math.PI * 2;
  }
  const hand = (len, w, ang) => {
    const p = new THREE.Group();
    p.position.z = 0.02;
    box(w, len, 0.005, M.navy, 0, len / 2 - 0.01, 0, p);
    p.rotation.z = ang;
    ck.add(p);
  };
  hand(0.08, 0.014, -2.1);
  hand(0.115, 0.009, 0.6);
  // Light spilling on the wall when the tube is on.
  const pl = new THREE.PointLight(0xfff4e0, 0, 0, 2);
  pl.position.set(0.05, 1.25, 0.45);
  scene.add(pl);
  scene.updateMatrixWorld(true);
  const SP = R.starter.getWorldPosition(new V3());
  const SPr = SP.clone().add(new V3(0.075, 0, 0));
  const s0 = c.s(0);
  const t0 = mode === "end" ? s0 - 0.35 : 0;
  const keys = [{ t: t0, p: [0.5, 1.22, 4.1], l: [0.0, 1.03, 0] }, { t: c.e(0) + 0.3, p: [0.42, 1.12, 2.35], l: [0.1, 1.02, 0] }];
  return {
    scene,
    update(t) {
      glide(keys, t, 38);
      const b = blinkAt(t, s0);
      R.light(t, b.lit);
      R.heat(b.heat);
      R.bend(b.shut);
      rockers[0].rotation.x = t > s0 + 0.08 ? -0.3 : 0.3;
      L.hemi.intensity = 0.6 + 0.45 * b.lit;
      L.sun.intensity = 1.3 + 0.5 * b.lit;
      pl.intensity = 2.5 * b.lit;
      const a = win(t, s0 + 0.3, c.e(0) + 0.8, 0.2, 0.3);
      if (a < 0.003) return;
      ui.draw.push((X, tt) => {
        const p = screen(SP), q = screen(SPr);
        ring(X, p, Math.max(70, Math.hypot(q.x - p.x, q.y - p.y) * 1.6), a, tt);
      });
    },
  };
}

// ───────────── 2-5. A plain glass tube with gas, straight to a switch: nothing ─────────────
function tubeScene(c) {
  const M = mats();
  const scene = new THREE.Scene();
  lab(scene);
  const R = rig(scene);
  R.fils.forEach((f) => (f.visible = false));
  R.choke.visible = R.starter.visible = R.w.LA.visible = R.w.LC.visible = false;
  R.bridge(false);
  const wires = [R.w.RA, R.w.RB, R.w.RC, R.w.RET, R.sw];
  // Gas and mercury vapour inside the tube.
  const gas = dots(scene, 30, M.gas, 0.009, 8), hg = dots(scene, 20, M.hg, 0.011, 10);
  gas.castShadow = hg.castShadow = false;
  const atoms = (m, n, seed, t, a) => {
    for (let i = 0; i < n; i++) {
      if (a < 0.02 || hash(i, seed + 5) > a) {
        HIDE(m, i);
        continue;
      }
      const ang = hash(i, seed) * 6.283 + t * 0.7 * (hash(i, seed + 1) - 0.5);
      const rr = 0.045 * Math.sqrt(hash(i, seed + 2));
      const y = lerp(YB + 0.12, YT - 0.12, fract(hash(i, seed + 3) + 0.012 * Math.sin(t * 1.4 + i)));
      setDot(m, i, Math.cos(ang) * rr, y, TZ + Math.sin(ang) * rr, 1);
    }
    m.instanceMatrix.needsUpdate = true;
  };
  const tPop0 = at(c, 0, 0.12), tPop1 = at(c, 0, 0.5);
  const tGas = c.s(1) + 0.1, tWire = c.s(2) + 0.05, tFlip = at(c, 2, 0.35), tNo = at(c, 2, 0.75);
  const keys = [
    { t: c.s(0) - 0.4, p: [0.9, 1.6, 4.6], l: [0, 1.05, 0] },
    { t: c.e(0), p: [0.5, 1.4, 3.7], l: [0, 1.05, 0] },
    { t: at(c, 1, 0.45), p: [0.24, 1.34, 1.45], l: [0, 1.2, TZ] },
    { t: at(c, 2, 0.35), ...WIDE },
    { t: c.e(3) + 0.5, ...WIDE2 },
  ];
  return {
    scene,
    update(t) {
      glide(keys, t, 36);
      const pop = k(t, tPop0, tPop1);
      R.tube.scale.setScalar(Math.max(0.001, pop * (1 + 0.12 * Math.sin(pop * Math.PI))));
      const ga = k(t, tGas, tGas + 0.8);
      atoms(gas, 30, 11, t, ga);
      atoms(hg, 20, 23, t, ga);
      const wOn = t > tWire;
      wires.forEach((w) => (w.visible = wOn));
      R.switchOn(k(t, tFlip, tFlip + 0.15));
      if (t > tFlip) R.queue(t, tFlip + 0.1);
      else R.flow(t, "A", 0);
      R.light(t, 0, 0);
      R.heat(0);
      ui.label("gas", "கேஸ்", new V3(0.02, 1.42, TZ + 0.03), win(t, tGas + 0.3, c.e(1) + 0.2, 0.25, 0.2), "cool");
      ui.label("hg", "பாதரச ஆவி", new V3(-0.01, 1.04, TZ + 0.03), win(t, at(c, 1, 0.45), c.e(1) + 0.2, 0.25, 0.2), "");
      ui.label("sw", "ஸ்விட்ச்", new V3(SW[0], SW[1] + 0.12, TZ), win(t, tWire + 0.2, tNo, 0.25, 0.2), "");
      ui.label("no", "கரண்ட் பாயாது", new V3(0, 1.0, TZ), win(t, tNo, c.e(3) + 0.4, 0.25, 0.2), "hot");
      const sp = screen(new V3(SW[0], SW[1], TZ));
      ui.draw.push((X, tt) => {
        sparkles(X, sp.x, sp.y, 110, win(t, tWire, tWire + 0.9, 0.1, 0.4), tt, 7, 5);
        cross(X, 540, 400, 150, win(t, tNo, c.e(3) + 0.4, 0.15, 0.2));
      });
    },
  };
}

// ───────────── 6-7. A filament at each end warms up; still no light ─────────────
function filamentScene(c) {
  const scene = new THREE.Scene();
  lab(scene);
  const R = rig(scene);
  R.choke.visible = R.starter.visible = false;
  R.switchOn(1);
  const tF0 = at(c, 0, 0.12), tF1 = at(c, 0, 0.4);
  const keys = [
    { t: c.s(0) - 0.4, ...WIDE2 },
    { t: at(c, 0, 0.5), p: [0.26, 0.62, 1.0], l: [0, 0.53, TZ] },
    { t: c.e(0), p: [0.2, 0.6, 0.9], l: [0, 0.53, TZ] },
    { t: at(c, 1, 0.5), ...WIDE },
    { t: c.e(1) + 0.5, ...WIDE2 },
  ];
  return {
    scene,
    update(t) {
      glide(keys, t, 36);
      const f = k(t, tF0, tF1);
      R.fils.forEach((g) => g.scale.setScalar(Math.max(0.001, f * (1 + 0.3 * Math.sin(f * Math.PI)))));
      R.flow(t, "A", k(t, at(c, 0, 0.4), at(c, 0, 0.55)));
      R.heat(k(t, at(c, 0, 0.5), at(c, 0, 0.9)));
      R.light(t, 0, 0);
      ui.label("fil", "ஃபிலமென்ட்", new V3(0, FB + 0.01, TZ + 0.02), win(t, at(c, 0, 0.3), at(c, 0, 0.62), 0.25, 0.2), "cool");
      ui.label("hot", "சூடாகுது", new V3(0, FB + 0.01, TZ + 0.02), win(t, at(c, 0, 0.64), c.e(0) + 0.3, 0.25, 0.2), "hot");
      ui.label("volt", "வோல்டேஜ் பத்தல", new V3(0, 1.0, TZ), win(t, c.s(1) + 0.5, c.e(1) + 0.4, 0.25, 0.2), "hot");
      ui.draw.push((X) => cross(X, 540, 400, 150, win(t, c.s(1) + 0.3, c.e(1) + 0.4, 0.15, 0.2)));
    },
  };
}

// ───────────── 8-10. The choke; cut its current: a voltage kick; an arc ─────────────
function chokeScene(c) {
  const scene = new THREE.Scene();
  lab(scene);
  const R = rig(scene);
  R.starter.visible = false;
  R.switchOn(1);
  const tIn0 = at(c, 0, 0.08), tIn1 = at(c, 0, 0.45);
  const tSnap = at(c, 1, 0.45);
  const tArc = c.s(2) + 0.15;
  const keys = [
    { t: c.s(0) - 0.4, p: [0.78, 1.52, 1.55], l: [0.42, 1.28, TZ] },
    { t: c.e(0), p: [0.62, 1.4, 1.15], l: [0.45, 1.28, TZ] },
    { t: at(c, 1, 0.35), p: [0.35, 1.45, 3.5], l: [0.0, 1.12, 0] },
    { t: c.e(1), p: [0.3, 1.42, 3.7], l: [0.0, 1.1, 0] },
    { t: at(c, 2, 0.4), p: [0.5, 1.32, 3.65], l: [0.04, 1.14, 0] },
    { t: c.e(2) + 0.5, p: [0.4, 1.28, 3.45], l: [0.04, 1.14, 0] },
  ];
  const brk = new V3(ST[0], 1.2, TZ);
  return {
    scene,
    update(t) {
      glide(keys, t, 36);
      const inn = k(t, tIn0, tIn1);
      R.choke.position.x = CH[0] + (1 - inn) * 0.9;
      R.w.RB.visible = t < tIn0 + 0.1;
      R.snap(k(t, tSnap, tSnap + 0.2));
      const cur = k(t, at(c, 0, 0.6), at(c, 0, 0.9)) * (t < tSnap ? 1 : 0);
      const arc = k(t, tArc, tArc + 0.15);
      R.flow(t, arc > 0.01 ? "B" : "A", Math.max(cur, arc));
      R.heat(Math.max(cur, 0.45 * arc));
      R.light(t, 0.9 * arc, arc);
      const cw = new V3(CH[0], CH[1] + 0.05, TZ + 0.08);
      ui.label("coil", "காப்பர் சுருள்", cw, win(t, at(c, 0, 0.55), c.e(0) + 0.3, 0.25, 0.2), "");
      ui.label("kick", "பெரிய வோல்டேஜ்!", new V3(CH[0], CH[1] + 0.2, TZ), win(t, tSnap + 0.1, c.e(1) + 0.3, 0.2, 0.2), "hot");
      ui.label("arc", "மின்னல் பொறி", new V3(0, 1.0, TZ), win(t, tArc + 0.3, c.e(2) + 0.4, 0.25, 0.2), "good");
      const cp = screen(new V3(CH[0], CH[1], TZ)), bp = screen(brk);
      ui.draw.push((X, tt) => {
        sparkles(X, bp.x, bp.y, 80, win(t, tSnap, tSnap + 0.8, 0.08, 0.4), tt, 7, 9);
        bolt(X, cp.x - 10, cp.y, 95, win(t, tSnap + 0.05, c.e(1) + 0.3, 0.12, 0.2));
        tick(X, 540, 400, 130, win(t, at(c, 2, 0.5), c.e(2) + 0.4, 0.15, 0.2));
      });
    },
  };
}

// ───────────── 11-13. The starter: its strip bends shut, then springs open ─────────────
function starterScene(c) {
  const scene = new THREE.Scene();
  lab(scene);
  const R = rig(scene);
  R.bridge(false);
  R.switchOn(1);
  const tIn0 = at(c, 0, 0.45), tIn1 = at(c, 0, 0.75);
  const tClose0 = at(c, 1, 0.5), tClose1 = at(c, 1, 0.72);
  const tOpen0 = at(c, 2, 0.12), tOpen1 = at(c, 2, 0.22);
  const tArc = at(c, 2, 0.42);
  const keys = [
    { t: c.s(0) - 0.4, ...WIDE },
    { t: at(c, 0, 0.4), p: [-0.12, 1.42, 1.75], l: [-0.38, 1.2, TZ] },
    { t: c.e(0), p: [-0.3, 1.3, 0.85], l: [-0.42, 1.2, TZ] },
    { t: at(c, 1, 0.4), p: [-0.33, 1.25, 0.72], l: [-0.42, 1.19, TZ] },
    { t: at(c, 2, 0.25), p: [-0.32, 1.26, 0.78], l: [-0.42, 1.19, TZ] },
    { t: at(c, 2, 0.62), ...WIDE },
    { t: c.e(2) + 0.5, ...WIDE2 },
  ];
  return {
    scene,
    update(t) {
      glide(keys, t, 36);
      const pop = k(t, tIn0, tIn1);
      R.starter.visible = pop > 0.001;
      R.starter.scale.setScalar(Math.max(0.001, pop * (1 + 0.2 * Math.sin(pop * Math.PI))));
      R.canOpacity(lerp(1, 0.22, k(t, at(c, 1, 0.05), at(c, 1, 0.3))));
      const shut = k(t, tClose0, tClose1) * (1 - k(t, tOpen0, tOpen1));
      R.bend(shut);
      const arc = k(t, tArc, tArc + 0.12);
      const cur = shut > 0.95 ? 1 : 0;
      R.flow(t, arc > 0.01 ? "B" : "A", Math.max(cur, arc));
      R.heat(Math.max(k(t, tClose1, tClose1 + 0.6) * (1 - k(t, tOpen1, tOpen1 + 0.6)), 0.45 * arc));
      R.light(t, 0.9 * arc, arc);
      const tipW = R.tip.getWorldPosition(new V3());
      const top = R.starter.getWorldPosition(new V3()).add(new V3(0, 0.1, 0));
      ui.label("st", "ஸ்டார்ட்டர்", top, win(t, tIn1, c.e(0) + 0.2, 0.25, 0.2), "good");
      ui.label("strip", "வளையுற ஸ்ட்ரிப்", tipW, win(t, at(c, 1, 0.25), at(c, 1, 0.68), 0.25, 0.15), "cool");
      ui.label("shut", "ஒட்டிக்கிச்சு", tipW, win(t, tClose1, c.e(1) + 0.2, 0.2, 0.15), "good");
      ui.label("open", "விலகிருச்சு!", tipW, win(t, tOpen1, at(c, 2, 0.5), 0.15, 0.15), "hot");
      ui.label("on", "லைட் ஆன்", new V3(0, 1.0, TZ), win(t, at(c, 2, 0.62), c.e(2) + 0.4, 0.25, 0.2), "good");
      const tp = screen(tipW), cp = screen(new V3(CH[0], CH[1], TZ));
      ui.draw.push((X, tt) => {
        sparkles(X, tp.x, tp.y, 90, win(t, tOpen1 - 0.05, tOpen1 + 0.7, 0.08, 0.4), tt, 7, 4);
        bolt(X, cp.x - 10, cp.y, 80, win(t, tArc - 0.1, tArc + 0.8, 0.1, 0.3));
        tick(X, 540, 400, 130, win(t, at(c, 2, 0.7), c.e(2) + 0.4, 0.15, 0.2));
      });
    },
  };
}

// ───────────── 14-15. The miss: the kick fails, the starter closes and tries again ─────────────
function missScene(c) {
  const scene = new THREE.Scene();
  lab(scene);
  const R = rig(scene);
  R.bridge(false);
  R.switchOn(1);
  R.canOpacity(0.3);
  const e1 = at(c, 0, 0.55), c2 = at(c, 0, 0.8), e2 = at(c, 1, 0.22), c3 = at(c, 1, 0.32), e3 = at(c, 1, 0.55);
  const FL = 0.16;
  const keys = [{ t: c.s(0) - 0.4, p: [0.6, 1.42, 4.75], l: [0.02, 0.98, 0] }, { t: c.e(1) + 0.5, p: [0.3, 1.32, 4.4], l: [0.02, 0.99, 0] }];
  return {
    scene,
    update(t) {
      glide(keys, t, 36);
      const shut = t < e1 || (t >= c2 && t < e2) || (t >= c3 && t < e3);
      const on = t >= e3;
      const flash = (t >= e1 && t < e1 + FL) || (t >= e2 && t < e2 + FL);
      R.bend(shut ? 1 : 0);
      R.flow(t, on ? "B" : "A", shut || on ? 1 : 0);
      R.heat(shut ? 1 : on ? 0.45 : 0.25);
      R.light(t, on ? Math.min(1, 0.7 + (t - e3) * 2) : flash ? 0.75 : 0, on || flash ? 1 : 0);
      const sTop = R.starter.getWorldPosition(new V3()).add(new V3(0, 0.1, 0));
      ui.label("miss", "பொறி பிடிக்கல", new V3(0, 1.0, TZ), win(t, e1 + 0.15, c2 + 0.4, 0.2, 0.2), "hot");
      ui.label("again", "திரும்ப ஒட்டுது", sTop, win(t, c.s(1), e2 + 0.1, 0.2, 0.15), "cool");
      ui.label("blink", "மின்னுது!", new V3(0, 1.0, TZ), win(t, e2 + 0.1, c.e(1) + 0.4, 0.2, 0.2), "good");
      const cp = screen(new V3(CH[0], CH[1], TZ));
      ui.draw.push((X) => {
        for (const e of [e1, e2, e3]) bolt(X, cp.x - 10, cp.y, 70, win(t, e - 0.05, e + 0.45, 0.05, 0.2));
        const pa = win(t, e1 + 0.05, c.e(1) + 0.5, 0.15, 0.2);
        if (pa > 0.003) {
          X.globalAlpha = pa * 0.94;
          X.fillStyle = "#ffffff";
          X.strokeStyle = "#14213d";
          X.lineWidth = 6;
          X.beginPath();
          X.roundRect(220, 215, 640, 245, 40);
          X.fill();
          X.stroke();
          X.globalAlpha = 1;
        }
        X.textAlign = "center";
        X.font = '64px "Pop"';
        X.lineWidth = 12;
        X.lineJoin = "round";
        [[e1, 330, 0], [e2, 540, 0], [e3, 750, 1]].forEach(([e, x, ok], i) => {
          const a = win(t, e + 0.05, c.e(1) + 0.5, 0.15, 0.2);
          if (a < 0.003) return;
          X.globalAlpha = a;
          X.strokeStyle = "#14213d";
          X.strokeText(String(i + 1), x, 300);
          X.fillStyle = "#ffffff";
          X.fillText(String(i + 1), x, 300);
          X.globalAlpha = 1;
          (ok ? tick : cross)(X, x, 400, 100, a);
        });
      });
    },
  };
}

// ───────────── 16-17. Inside: mercury vapour gives UV, the white coating turns it into light ─────────────
function uvScene(c) {
  const M = mats();
  const scene = new THREE.Scene();
  lab(scene, [0, 0, 0], 1);
  const r = 0.15, h = 1.0;
  // The tube cut open: the back half of the glass and of the white coating, a faint front half.
  const back = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, 64, 1, true, Math.PI / 2, Math.PI), glassMat(0.4));
  const coatM = std(0xf3f5f8, { roughness: 0.8, emissive: 0xfff8e8, emissiveIntensity: 0, side: THREE.DoubleSide });
  const coat = new THREE.Mesh(new THREE.CylinderGeometry(r - 0.01, r - 0.01, h, 64, 1, true, Math.PI / 2, Math.PI), coatM);
  coat.receiveShadow = true;
  const front = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, 64, 1, true, -Math.PI / 2, Math.PI), glassMat(0.1));
  scene.add(back, coat, front);
  for (const s of [-1, 1]) box(0.012, h, 0.004, M.white, s * (r - 0.005), 0, 0.0, scene).castShadow = false;
  // The arc down the middle.
  const core = basic(0xffffff), sheath = basic(0xb48cff, { transparent: true, opacity: 0.55, depthWrite: false });
  const arcs = [0, 1, 2].map((i) => {
    const g = new THREE.Group();
    g.add(new THREE.Mesh(arcGeo(-h / 2, h / 2, i * 17 + 5, 0.006, 0.025), core));
    g.add(new THREE.Mesh(arcGeo(-h / 2, h / 2, i * 17 + 5, 0.018, 0.025), sheath));
    scene.add(g);
    return g;
  });
  const hg = dots(scene, 26, M.hg, 0.01, 10), uv = dots(scene, 60, M.uv, 0.0075, 8), ray = dots(scene, 50, M.ray, 0.0085, 8);
  hg.castShadow = uv.castShadow = ray.castShadow = false;
  const keys = [{ t: c.s(0) - 0.4, p: [0.6, 0.62, 1.55], l: [0, 0.04, 0] }, { t: c.e(1) + 0.4, p: [0.38, 0.52, 1.4], l: [0, 0.03, 0] }];
  const coatPt = new V3(Math.sin(Math.PI * 0.8) * (r - 0.01), 0.18, Math.cos(Math.PI * 0.8) * (r - 0.01));
  return {
    scene,
    update(t) {
      glide(keys, t, 36);
      const v = Math.floor(t * 23) % 3;
      arcs.forEach((a, i) => (a.visible = i === v));
      for (let i = 0; i < 26; i++) {
        const ang = hash(i, 3) * 6.283 + t * 0.5 * (hash(i, 4) - 0.5);
        const rr = 0.03 + 0.08 * hash(i, 5);
        setDot(hg, i, Math.cos(ang) * rr, lerp(-0.45, 0.45, hash(i, 6)) + 0.02 * Math.sin(t * 1.3 + i), Math.sin(ang) * rr, 1);
      }
      hg.instanceMatrix.needsUpdate = true;
      // Line 16: UV flies out from the arc to the coating.
      const ua = k(t, c.s(0) + 0.3, c.s(0) + 1.0);
      for (let i = 0; i < 60; i++) {
        if (ua < 0.02 || hash(i, 9) > ua) {
          HIDE(uv, i);
          continue;
        }
        const th = Math.PI / 2 + 0.25 + hash(i, 10) * (Math.PI - 0.5);
        const u = fract(t * 0.8 + hash(i, 11));
        const rr = lerp(0.015, r - 0.016, u);
        setDot(uv, i, Math.sin(th) * rr, lerp(-0.42, 0.42, hash(i, 12)), Math.cos(th) * rr, 1);
      }
      uv.instanceMatrix.needsUpdate = true;
      // Line 17: the coating lights up and sends visible light out.
      const glow = k(t, at(c, 1, 0.1), at(c, 1, 0.55));
      coatM.emissiveIntensity = 1.1 * glow;
      for (let i = 0; i < 50; i++) {
        if (glow < 0.05 || hash(i, 13) > glow) {
          HIDE(ray, i);
          continue;
        }
        const th = Math.PI / 2 + 0.2 + hash(i, 14) * (Math.PI - 0.4);
        const y = lerp(-0.42, 0.42, hash(i, 15));
        const u = fract(t * 0.6 + hash(i, 16));
        const rr = r - 0.02 - u * 0.05;
        setDot(ray, i, Math.sin(th) * rr * (1 - u * 0.3), y, Math.cos(th) * rr + u * 0.42, 1);
      }
      ray.instanceMatrix.needsUpdate = true;
      ui.label("hg", "பாதரச ஆவி", new V3(-0.04, 0.22, 0.03), win(t, c.s(0) + 0.1, at(c, 0, 0.45), 0.25, 0.15), "");
      ui.label("uv", "UV: கண்ணுக்கு தெரியாது", new V3(0.06, 0.1, -0.06), win(t, at(c, 0, 0.5), c.e(0) + 0.3, 0.25, 0.2), "cool");
      ui.label("coat", "வெள்ளை பவுடர்", coatPt, win(t, c.s(1) + 0.1, at(c, 1, 0.62), 0.25, 0.15), "");
      ui.label("light", "வெளிச்சம்!", coatPt, win(t, at(c, 1, 0.64), c.e(1) + 0.4, 0.2, 0.2), "good");
      ui.draw.push((X) => tick(X, 540, 380, 120, win(t, at(c, 1, 0.7), c.e(1) + 0.4, 0.15, 0.2)));
    },
  };
}

// ───────────── 18. Once lit, the choke keeps the current in check ─────────────
function limitScene(c) {
  const scene = new THREE.Scene();
  lab(scene);
  const R = rig(scene, { coat: true });
  R.bridge(false);
  R.switchOn(1);
  R.canOpacity(0.3);
  const tG = at(c, 0, 0.55);
  const keys = [{ t: c.s(0) - 0.4, p: [0.75, 1.5, 5.25], l: [0.08, 1.05, 0] }, { t: c.e(0) + 0.5, p: [0.5, 1.45, 5.0], l: [0.06, 1.05, 0] }];
  return {
    scene,
    update(t) {
      glide(keys, t, 36);
      R.flow(t, "B", 1, 0.4);
      R.heat(0.4);
      R.light(t, 1, 0);
      const ghost = k(t, tG, tG + 0.6);
      R.casingM.opacity = lerp(0.3, 0.1, ghost);
      ui.label("lim", "கரண்ட் அளவா", new V3(CH[0], CH[1] + 0.22, TZ), win(t, at(c, 0, 0.12), tG, 0.25, 0.2), "good");
      ui.label("bad", "டியூப் கெட்டுரும்", new V3(0, 1.0, TZ), win(t, tG + 0.4, c.e(0) + 0.4, 0.25, 0.2), "hot");
      const cp = screen(new V3(CH[0], CH[1], TZ));
      ui.draw.push((X, tt) => {
        gauge(X, 540, 255, 110, 0.3 + 0.02 * Math.sin(tt * 3), win(t, c.s(0) - 0.2, c.e(0) + 0.4, 0.25, 0.2), ghost > 0.01 ? lerp(0.3, 0.96, ghost) : -1);
        cross(X, cp.x, cp.y, 120, win(t, tG, c.e(0) + 0.4, 0.15, 0.2));
      });
    },
  };
}

// ───────────── 19. Choke, starter, the spark again and again (leads into the hook) ─────────────
function namesScene(c) {
  const scene = new THREE.Scene();
  lab(scene);
  const R = rig(scene, { coat: true });
  R.bridge(false);
  R.switchOn(1);
  R.canOpacity(0.3);
  const f1 = at(c, 0, 0.5), f2 = at(c, 0, 0.66), on = at(c, 0, 0.82);
  const keys = [{ t: c.s(0) - 0.4, p: [-0.35, 1.45, 4.7], l: [0.03, 0.99, 0] }, { t: c.e(0) + 0.5, p: [0.65, 1.38, 4.55], l: [0.03, 0.99, 0] }];
  return {
    scene,
    update(t) {
      glide(keys, t, 36);
      const flash = (t >= f1 && t < f1 + 0.14) || (t >= f2 && t < f2 + 0.14);
      const lit = t >= on ? 1 : flash ? 0.85 : 0;
      const shut = t < f1 || (t >= f1 + 0.2 && t < f2) || (t >= f2 + 0.2 && t < on);
      R.bend(shut ? 1 : 0);
      R.heat(shut ? 1 : 0.3);
      R.flow(t, lit ? "B" : "A", shut || lit ? 1 : 0);
      R.light(t, lit, 0);
      const sTop = R.starter.getWorldPosition(new V3()).add(new V3(0, 0.1, 0));
      ui.label("ch", "சோக்", new V3(CH[0], CH[1] + 0.22, TZ), win(t, at(c, 0, 0.05), c.e(0) + 0.4, 0.25, 0.2), "");
      ui.label("st", "ஸ்டார்ட்டர்", sTop, win(t, at(c, 0, 0.25), c.e(0) + 0.4, 0.25, 0.2), "cool");
      ui.label("sp", "பொறி", new V3(0, 1.0, TZ), win(t, f1, c.e(0) + 0.4, 0.2, 0.2), "hot");
      const cp = screen(new V3(CH[0], CH[1], TZ));
      ui.draw.push((X) => {
        for (const e of [f1, f2, on]) bolt(X, cp.x - 10, cp.y, 65, win(t, e - 0.05, e + 0.4, 0.05, 0.2));
      });
    },
  };
}

/** Thumbnail frame (last 0.1 s; a thumbnail.png in the video folder replaces the 3D): the arc in the tube. */
export const THUMB = {
  at: 34.0,
  y: 130,
  lines: [
    { text: "Tube light ஏன்", kind: "ink", size: 92 },
    { text: "உடனே <em>எரியல?</em>", kind: "banner", size: 88 },
    { text: "வாங்க <em>தெரிஞ்சுக்கலாம்</em>", kind: "banner", size: 72, y: 1650, color: "#0b1d4a", stroke: "#030a1f", tilt: 0.025 },
  ],
};

export const SCENES = {
  hook: (c, tl) => hero(c, tl, "start"),
  tube: tubeScene,
  filament: filamentScene,
  choke: chokeScene,
  starter: starterScene,
  miss: missScene,
  uv: uvScene,
  limit: limitScene,
  names: namesScene,
  outro: (c, tl) => hero(c, tl, "end"),
};
