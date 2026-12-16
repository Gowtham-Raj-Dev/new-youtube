/**
 * Decrypted Things 05 "Train Wheels Turning": a train has no steering, so how does it take a curve?
 * Told as a build-it story: two flat wheels on one solid axle → on a curve the outer rail is longer but
 * both wheels turn together → they skid and squeal → a flange on the inside rubs the rail and wears →
 * the real trick: cone-shaped treads (big inside, small outside) → on the curve the wheelset shifts
 * outward, the outer wheel rolls on a big circle, the inner on a small one → it steers itself → the
 * paper-cup demo → the flange is only a backup (loops back to the first frame).
 *
 * Sets: a toy coach on a curved track (hook, ask, outro), a wheelset on the track (build, curve, skid,
 * flange, cone, roll, backup) and two glued paper cups on a wooden table track (cups).
 * The taper is drawn far steeper than the real one (about 1 in 20), so it reads on a phone.
 */
import { THREE, V3, ui, camera, W, H, clamp01, ease, lerp, k, win, fract, hash, sky, lights, box, dots, setDot, glide } from "/core.js";
import { cross, tick, arrow, sparkles, nameTag } from "/kit/icons.js";

// ───────────── helpers ─────────────
/** A time `f` (0-1) of the way through the group's i-th line. */
const at = (c, i, f) => c.s(i) + (c.e(i) - c.s(i)) * f;
/** A world point → 2D frame pixels (call after the camera is set). */
const screen = (v) => {
  const p = v.clone().project(camera);
  return { x: ((p.x + 1) / 2) * W, y: ((1 - p.y) / 2) * H };
};
const std = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.55, metalness: 0, ...o });
const UP = new V3(0, 1, 0);
const GEO = new Map();
/** A geometry made once and cached by key. */
const geo = (key, make) => {
  if (!GEO.has(key)) GEO.set(key, make());
  return GEO.get(key);
};
function mesh(g, m, shadow = true) {
  const o = new THREE.Mesh(g, m);
  o.castShadow = o.receiveShadow = shadow;
  return o;
}
/** A canvas texture (repeat wrapping, sRGB). */
function canvasTex(w, h, draw, repeat = [1, 1]) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const g = c.getContext("2d");
  draw(g, w, h);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(...repeat);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}
/** Speckles: n little marks in the given colours, placed by hash (deterministic). */
function speckle(g, w, h, n, colors, rMin, rMax, seed, round = true) {
  for (let i = 0; i < n; i++) {
    g.fillStyle = colors[Math.floor(hash(i, seed) * colors.length)];
    const x = hash(i, seed + 1) * w, y = hash(i, seed + 2) * h, r = rMin + hash(i, seed + 3) * (rMax - rMin);
    if (round) {
      g.beginPath();
      g.arc(x, y, r, 0, 7);
      g.fill();
    } else g.fillRect(x, y, r * 0.5, r * 1.6);
  }
}

let MAT = null;
/** Materials, made once. */
function mats() {
  if (MAT) return MAT;
  const grass = canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = "#8fd06c";
    g.fillRect(0, 0, w, h);
    speckle(g, w, h, 900, ["#7cc15c", "#a3dd7f", "#86c964", "#9bd676"], 2, 5, 11, false);
  }, [40, 40]);
  const gravel = canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = "#a8a29a";
    g.fillRect(0, 0, w, h);
    speckle(g, w, h, 1400, ["#8c867e", "#c4beb5", "#77726b", "#d4cec5", "#9b958c"], 2, 6, 21);
  });
  // Wheel face: a real-looking dished steel wheel web (dark painted steel, a machined rim, bolt circle).
  const face = canvasTex(512, 512, (g) => {
    const C = 256;
    const rad = g.createRadialGradient(C, C, 20, C, C, 256);
    rad.addColorStop(0, "#5b636d");
    rad.addColorStop(0.35, "#3a4049");
    rad.addColorStop(0.7, "#2c3139");
    rad.addColorStop(0.86, "#434a53");
    rad.addColorStop(0.9, "#9aa3ad");
    rad.addColorStop(1, "#c9d0d7");
    g.fillStyle = rad;
    g.fillRect(0, 0, 512, 512);
    // Faint radial machining / paint streaks.
    for (let i = 0; i < 260; i++) {
      const a = hash(i, 41) * Math.PI * 2, r0 = 70 + hash(i, 42) * 120, r1 = r0 + 20 + hash(i, 43) * 60;
      g.strokeStyle = hash(i, 44) > 0.5 ? "rgba(255,255,255,.05)" : "rgba(0,0,0,.08)";
      g.lineWidth = 1 + hash(i, 45) * 2;
      g.beginPath();
      g.moveTo(C + Math.cos(a) * r0, C + Math.sin(a) * r0);
      g.lineTo(C + Math.cos(a) * r1, C + Math.sin(a) * r1);
      g.stroke();
    }
    // Rim edge line and the hub boss with a bolt circle.
    g.lineWidth = 6;
    g.strokeStyle = "rgba(20,24,30,.55)";
    g.beginPath();
    g.arc(C, C, 222, 0, 7);
    g.stroke();
    g.fillStyle = "#4b525b";
    g.beginPath();
    g.arc(C, C, 74, 0, 7);
    g.fill();
    g.strokeStyle = "rgba(255,255,255,.18)";
    g.lineWidth = 4;
    g.stroke();
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      g.fillStyle = "#1c2026";
      g.beginPath();
      g.arc(C + Math.cos(a) * 54, C + Math.sin(a) * 54, 8, 0, 7);
      g.fill();
      g.fillStyle = "rgba(255,255,255,.25)";
      g.beginPath();
      g.arc(C + Math.cos(a) * 54 - 2, C + Math.sin(a) * 54 - 2, 3, 0, 7);
      g.fill();
    }
    g.scale(2, 2);
    // The marker that shows the wheel turning.
    g.fillStyle = "#ffd23c";
    g.beginPath();
    g.arc(128 + 96, 128, 15, 0, 7);
    g.fill();
  });
  const wood = canvasTex(512, 512, (g, w, h) => {
    g.fillStyle = "#eab77e";
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 70; i++) {
      g.strokeStyle = hash(i, 31) > 0.5 ? "rgba(170,110,60,.22)" : "rgba(255,230,190,.25)";
      g.lineWidth = 1 + hash(i, 32) * 3;
      const y = hash(i, 33) * h;
      g.beginPath();
      g.moveTo(0, y);
      g.bezierCurveTo(w * 0.3, y + (hash(i, 34) - 0.5) * 20, w * 0.6, y + (hash(i, 35) - 0.5) * 20, w, y);
      g.stroke();
    }
  }, [6, 6]);
  // Paper cup wall: canvas top = the cup's bottom (outer end), canvas bottom = the rim (the glued joint).
  const cup = canvasTex(512, 256, (g, w, h) => {
    g.fillStyle = "#ffffff";
    g.fillRect(0, 0, w, h);
    g.fillStyle = "#1d3c8f";
    g.fillRect(0, h * 0.8, w, h * 0.2);
    g.fillStyle = "#ef3b2c";
    g.fillRect(0, h * 0.06, w, h * 0.05);
    g.fillStyle = "#ffc21a";
    for (let i = 0; i < 9; i++) {
      for (let r = 0; r < 2; r++) {
        g.beginPath();
        g.arc(((i + r * 0.5) / 9) * w + 20, h * (0.3 + r * 0.25), 16, 0, 7);
        g.fill();
      }
    }
  });
  // Weathered wooden sleeper: grain along its length (box top/side uv u = length).
  const sleeperTex = canvasTex(256, 64, (g, w, h) => {
    g.fillStyle = "#8a6446";
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 40; i++) {
      g.strokeStyle = hash(i, 51) > 0.5 ? "rgba(60,38,22,.16)" : "rgba(190,150,110,.14)";
      g.lineWidth = 1 + hash(i, 52) * 2;
      const y = hash(i, 53) * h;
      g.beginPath();
      g.moveTo(0, y);
      g.bezierCurveTo(w * 0.35, y + (hash(i, 54) - 0.5) * 8, w * 0.7, y + (hash(i, 55) - 0.5) * 8, w, y);
      g.stroke();
    }
    speckle(g, w, h, 60, ["rgba(50,32,20,.35)", "rgba(120,100,85,.3)"], 1, 3, 57);
  });
  MAT = {
    grass: std(0xffffff, { map: grass, roughness: 0.95 }),
    ballast: std(0xffffff, { map: gravel, roughness: 1 }),
    sleeper: std(0xffffff, { map: sleeperTex, roughness: 0.9 }),
    // Plain rust colour: the sweep's uv is constant across each flat face, so a map would streak.
    rail: std(0x7a5a47, { roughness: 0.7, metalness: 0.3 }),
    railHead: std(0xdde3ea, { roughness: 0.18, metalness: 0.9 }),
    tread: std(0xd8dee5, { roughness: 0.2, metalness: 0.85 }),
    flange: std(0xb4bdc6, { roughness: 0.28, metalness: 0.8 }),
    face: std(0xffffff, { map: face, roughness: 0.55, metalness: 0.35 }),
    faceIn: std(0x343a42, { roughness: 0.6, metalness: 0.3 }),
    hub: std(0x14213d, { roughness: 0.4 }),
    axle: std(0x2a3a5c, { roughness: 0.35, metalness: 0.3 }),
    ringOut: std(0xffc21a, { roughness: 0.35, emissive: 0x6a3a00, emissiveIntensity: 0.4 }),
    ringIn: std(0x23a8ff, { roughness: 0.35, emissive: 0x003a66, emissiveIntensity: 0.4 }),
    paintOut: std(0xffb000, { roughness: 0.5, emissive: 0x5a3000, emissiveIntensity: 0.35 }),
    paintIn: std(0x2196ff, { roughness: 0.5, emissive: 0x00305a, emissiveIntensity: 0.35 }),
    scrub: std(0x3a2a22, { roughness: 0.9 }),
    spark: new THREE.MeshBasicMaterial({ color: 0xffa21a }),
    spark2: new THREE.MeshBasicMaterial({ color: 0xffe27a }),
    coach: std(0x2a6fdb, { roughness: 0.4 }),
    roof: std(0xeef2f6, { roughness: 0.5 }),
    glass: std(0x1d3557, { roughness: 0.06, metalness: 0.7 }),
    stripe: std(0xffd23c, { roughness: 0.45 }),
    frame: std(0x2b3445, { roughness: 0.6 }),
    lamp: std(0xfff3c4, { roughness: 0.3, emissive: 0xffe08a, emissiveIntensity: 0.6 }),
    trunk: std(0x8a5a3b, { roughness: 0.8 }),
    leaf: std(0x3fae49, { roughness: 0.8 }),
    leaf2: std(0x6cc24a, { roughness: 0.8 }),
    table: std(0xffffff, { map: wood, roughness: 0.7 }),
    ruler: std(0xffd23c, { roughness: 0.5 }),
    cup: std(0xffffff, { map: cup, roughness: 0.65 }),
    cupEnd: std(0xf7f3ea, { roughness: 0.7 }),
    tape: std(0x9fe0ff, { roughness: 0.25, transparent: true, opacity: 0.85 }),
  };
  return MAT;
}

// ───────────── track ─────────────
const GA = 0.5; // half gauge (rail centres at ±0.5)
const RB = 0.12; // rail foot height (top of the sleepers)
const RT = 0.22; // rail top
const R0 = 0.3; // wheel radius at the middle of the tread
const TW = 0.24; // tread width
const TAPER = 0.3; // shown taper (dr per unit across the tread), much steeper than the real 1:20
const SHIFT = 0.065; // how far the coned wheelset slides outward on the curve
const RF = 0.39; // flange radius
const FW = 0.035; // flange thickness
const FL_SHIFT = 0.085; // flat wheels: the slide at which the flange hits the outer rail

/**
 * A track path: a straight along +z up to z = 0, then (unless `straight`) a curve of radius Rc turning
 * towards -x. path(s) → { p (ground point), t (forward), o (outward: away from the curve's centre) }.
 */
function makePath(Rc = 6, straight = false) {
  return (s) => {
    if (straight || s < 0) return { p: new V3(0, 0, s), t: new V3(0, 0, 1), o: new V3(1, 0, 0) };
    const f = s / Rc;
    return { p: new V3(-Rc + Rc * Math.cos(f), 0, Rc * Math.sin(f)), t: new V3(-Math.sin(f), 0, Math.cos(f)), o: new V3(Math.cos(f), 0, Math.sin(f)) };
  };
}
const _m4 = new THREE.Matrix4();
/** Turn an object to a path frame: local x = outward, y = up, z = forward. */
function orient(obj, F) {
  _m4.makeBasis(F.o, UP, F.t);
  obj.quaternion.setFromRotationMatrix(_m4);
}
/** A path frame point: lateral `x` (outward), height `y`, forward `z`. */
const fp = (F, x, y, z = 0) => F.p.clone().addScaledVector(F.o, x).add(new V3(0, y, 0)).addScaledVector(F.t, z);

/**
 * Sweep a 2D profile [[lateral, y], …] (counter-clockwise) along the path from s0 to s1, offset `off`
 * sideways and `y0` up. Flat across the profile's edges, smooth along the path. Vertices run along the
 * path, so setDrawRange(0, perSeg * i) shows the first i segments (paint that follows a wheel).
 */
function sweep(path, s0, s1, n, prof, off = 0, y0 = 0, closed = true) {
  const pos = [], nor = [], uv = [];
  const m = prof.length, edges = closed ? m : m - 1;
  const F = [];
  for (let i = 0; i <= n; i++) F.push({ s: lerp(s0, s1, i / n), ...path(lerp(s0, s1, i / n)) });
  for (let i = 0; i < n; i++) {
    const A = F[i], B = F[i + 1];
    for (let j = 0; j < edges; j++) {
      const p0 = prof[j], p1 = prof[(j + 1) % m];
      const dl = p1[0] - p0[0], dy = p1[1] - p0[1], len = Math.hypot(dl, dy) || 1;
      const nl = dy / len, ny = -dl / len;
      const P = (Fr, q) => Fr.p.clone().addScaledVector(Fr.o, off + q[0]).add(new V3(0, y0 + q[1], 0));
      const N = (Fr) => Fr.o.clone().multiplyScalar(nl).add(new V3(0, ny, 0)).normalize();
      const a = P(A, p0), b = P(A, p1), c = P(B, p1), d = P(B, p0);
      const na = N(A), nb = N(B);
      for (const [v, nn, u, w] of [[a, na, A.s, p0[0]], [b, na, A.s, p1[0]], [c, nb, B.s, p1[0]], [a, na, A.s, p0[0]], [c, nb, B.s, p1[0]], [d, nb, B.s, p0[0]]]) {
        pos.push(v.x, v.y, v.z);
        nor.push(nn.x, nn.y, nn.z);
        uv.push(u, w + off);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.userData = { perSeg: edges * 6, n };
  return g;
}
const RAIL = [[-0.06, 0], [0.06, 0], [0.06, 0.016], [0.014, 0.03], [0.014, 0.068], [0.036, 0.074], [0.036, 0.1], [-0.036, 0.1], [-0.036, 0.074], [-0.014, 0.068], [-0.014, 0.03], [-0.06, 0.016]];
const BALLAST = [[-1.0, 0], [1.0, 0], [0.78, 0.07], [-0.78, 0.07]];

/** Ballast, sleepers and two rails along the path from s0 to s1. */
function trackSet(scene, path, s0, s1, n = 220) {
  const M = mats();
  const bal = mesh(sweep(path, s0, s1, n, BALLAST), M.ballast);
  bal.castShadow = false;
  scene.add(bal);
  const sg = geo("sleeper", () => new THREE.BoxGeometry(1.5, 0.05, 0.17));
  for (let s = s0 + 0.2; s < s1; s += 0.42) {
    const F = path(s);
    const sl = mesh(sg, M.sleeper);
    sl.position.copy(F.p).add(new V3(0, 0.095, 0));
    orient(sl, F);
    scene.add(sl);
  }
  const rails = [-1, 1].map((side) => {
    const r = mesh(sweep(path, s0, s1, n, RAIL, side * GA, RB), M.rail);
    scene.add(r);
    // The polished running band on the rail head (shiny where the wheels roll, rusty elsewhere).
    const hb = mesh(sweep(path, s0, s1, n, [[0.031, 0.1012], [-0.031, 0.1012]], side * GA, RB, false), M.railHead, false);
    hb.receiveShadow = true;
    scene.add(hb);
    return r;
  });
  return { rails };
}
/** A coloured strip on top of one rail's head (side ±1) from s0 to s1; grow(f) paints the first f of it. */
function strip(scene, path, s0, s1, side, mat, n = 140) {
  const g = sweep(path, s0, s1, n, [[0.037, 0.1045], [-0.037, 0.1045]], side * GA, RB, false);
  mat.polygonOffset = true;
  mat.polygonOffsetFactor = mat.polygonOffsetUnits = -2;
  const m = mesh(g, mat, false);
  m.receiveShadow = true;
  scene.add(m);
  return {
    mesh: m,
    grow(f) {
      const i = Math.round(clamp01(f) * n);
      m.visible = i > 0;
      g.setDrawRange(0, g.userData.perSeg * i);
    },
  };
}
/** Sun, sky, grass. */
function outdoor(scene, target = [0, 0.5, 0], bx = 6) {
  const M = mats();
  scene.background = sky("#4fa3f7", "#dff1ff");
  scene.fog = new THREE.Fog(0xdff1ff, 24, 75);
  lights(scene, { sun: [target[0] + 5, 9, target[2] + 4], target, color: 0xfff3dd, power: 2.6, hemi: [0xe8f4ff, 0x8a8070, 0.95], box: bx, env: 0.65 });
  const g = mesh(new THREE.PlaneGeometry(200, 200), M.grass, false);
  g.receiveShadow = true;
  g.rotation.x = -Math.PI / 2;
  g.position.y = -0.003;
  scene.add(g);
}
/** Toy trees beside the path: spots = [[s, lateral, size], …]. */
function trees(scene, path, spots) {
  const M = mats();
  const tg = geo("trunk", () => new THREE.CylinderGeometry(0.07, 0.1, 0.7, 10));
  const cg = geo("crown", () => new THREE.SphereGeometry(0.55, 20, 14));
  const kg = geo("cone", () => new THREE.ConeGeometry(0.55, 1.3, 18));
  spots.forEach(([s, d, sc = 1], i) => {
    const F = path(s);
    const p = F.p.clone().addScaledVector(F.o, d);
    const tr = mesh(tg, M.trunk);
    tr.position.set(p.x, 0.35 * sc, p.z);
    tr.scale.setScalar(sc);
    const pine = hash(i, 71) > 0.5;
    const cr = mesh(pine ? kg : cg, hash(i, 72) > 0.5 ? M.leaf : M.leaf2);
    cr.position.set(p.x, (pine ? 1.25 : 1.05) * sc, p.z);
    cr.scale.set(sc, sc * (pine ? 1 : 1.1), sc);
    scene.add(tr, cr);
  });
}

// ───────────── wheelset ─────────────
/** The tread: a cylinder (flat) or a truncated cone (taper > 0), big end inward (-x), axis along x. */
function treadGeo(taper) {
  const q = Math.round(taper * 100) / 100;
  return geo(`tread${q}`, () => {
    const rIn = R0 + (q * TW) / 2, rOut = R0 - (q * TW) / 2;
    const g = new THREE.CylinderGeometry(rOut, rIn, TW, 80, 1);
    g.rotateZ(-Math.PI / 2); // +y (top, small end) → +x (outer side)
    return g;
  });
}
/**
 * Two wheels on one solid axle. Right wheel (side +1) = the outer one on the curve.
 * place(path, s, shift, roll) sits it on the rails: with a taper, a shift outward makes the outer wheel
 * ride on a bigger radius and the inner on a smaller one (and the axle tilts a touch).
 */
function wheelset(scene, { taper = 0, flange = 1, mTread, mFlange } = {}) {
  const M = mats();
  const root = new THREE.Group(), tilt = new THREE.Group(), spin = new THREE.Group();
  root.add(tilt);
  tilt.add(spin);
  scene.add(root);
  const axle = mesh(geo("axle", () => {
    const g = new THREE.CylinderGeometry(0.042, 0.042, 1.0, 24);
    g.rotateZ(-Math.PI / 2);
    return g;
  }), M.axle);
  spin.add(axle);
  const fg = geo("flange", () => {
    const g = new THREE.CylinderGeometry(RF, RF, FW, 80);
    g.rotateZ(-Math.PI / 2);
    return g;
  });
  const hg = geo("hub", () => {
    const g = new THREE.CylinderGeometry(0.075, 0.075, 0.05, 28);
    g.rotateZ(-Math.PI / 2);
    return g;
  });
  const wheels = [-1, 1].map((side) => {
    const g = new THREE.Group();
    g.position.x = side * GA;
    g.scale.x = side;
    const tread = mesh(treadGeo(taper), [mTread ?? M.tread, M.face, M.faceIn]);
    const fl = mesh(fg, mFlange ?? M.flange);
    fl.position.x = -TW / 2 - FW / 2;
    const hub = mesh(hg, M.hub, false);
    hub.position.x = TW / 2 + 0.02;
    g.add(tread, fl, hub);
    spin.add(g);
    return { group: g, tread, flange: fl, side };
  });
  const rg = geo("ring", () => {
    const g = new THREE.TorusGeometry(1, 0.036, 10, 96);
    g.rotateY(Math.PI / 2);
    return g;
  });
  const rings = [M.ringIn, M.ringOut].map((m) => {
    const r = mesh(rg, m, false);
    r.visible = false;
    tilt.add(r);
    return r;
  });
  let cur = -1;
  const api = {
    root, tilt, spin, axle, wheels, rings,
    F: null, rO: R0, rI: R0, shift: 0,
    setTaper(x) {
      const q = Math.round(x * 100) / 100;
      if (q === cur) return;
      cur = q;
      wheels.forEach((w) => (w.tread.geometry = treadGeo(q)));
    },
    setFlange(f) {
      const lo = (R0 + (Math.max(0, cur) * TW) / 2) / RF;
      const sc = lerp(lo * 0.97, 1, clamp01(f));
      wheels.forEach((w) => {
        w.flange.visible = f > 0.01;
        w.flange.scale.set(1, sc, sc);
      });
    },
    /** Rings on the contact circles: inner (a[0]) and outer (a[1]) wheel, 0-1 each. */
    setRings(aIn, aOut) {
      [aIn, aOut].forEach((a, i) => {
        rings[i].visible = a > 0.01;
        const r = i ? api.rO : api.rI;
        rings[i].scale.setScalar((r + 0.004) * (0.6 + 0.4 * ease(a)));
      });
    },
    place(path, s, shift = 0, roll = null) {
      const F = path(s);
      const tp = Math.max(0, cur);
      const rO = R0 + tp * shift, rI = R0 - tp * shift;
      root.position.copy(F.p).addScaledVector(F.o, shift).add(new V3(0, RT + (rO + rI) / 2, 0));
      orient(root, F);
      tilt.rotation.z = Math.atan2(rO - rI, 2 * GA);
      spin.rotation.x = roll ?? s / R0;
      rings[1].position.x = GA - shift;
      rings[0].position.x = -GA - shift;
      Object.assign(api, { F, rO, rI, shift });
    },
    /** World point on the wheelset (its own frame: x outward, y up from the axle centre, z forward). */
    pt(x, y, z = 0) {
      root.updateMatrixWorld(true);
      return tilt.localToWorld(new V3(x, y, z));
    },
  };
  api.setTaper(taper);
  api.setFlange(flange);
  return api;
}

// ───────────── coach ─────────────
/** A toy coach on two bogies (four wheelsets). place(path, s, shift) puts its centre at s. */
function coach(scene, { taper = TAPER } = {}) {
  const M = mats();
  const body = new THREE.Group();
  const L = 3.6, Wd = 1.5, Hb = 1.12, y0 = 0.94;
  body.add(box(Wd, Hb, L, M.coach, 0, y0 + Hb / 2, 0));
  const roof = mesh(geo("roof", () => {
    const g = new THREE.CylinderGeometry(Wd / 2 + 0.03, Wd / 2 + 0.03, L + 0.04, 40, 1, false, -Math.PI / 2, Math.PI);
    g.rotateX(-Math.PI / 2);
    g.scale(1, 0.32, 1);
    return g;
  }), M.roof);
  roof.position.y = y0 + Hb;
  body.add(roof);
  for (const side of [-1, 1]) {
    for (let i = 0; i < 5; i++) {
      body.add(box(0.03, 0.42, 0.5, M.glass, side * (Wd / 2 + 0.005), y0 + 0.7, -1.4 + i * 0.7));
      body.add(box(0.026, 0.5, 0.58, M.roof, side * (Wd / 2 + 0.002), y0 + 0.7, -1.4 + i * 0.7));
    }    body.add(box(0.03, 0.09, L, M.stripe, side * (Wd / 2 + 0.008), y0 + 0.3, 0));
  }
  for (const end of [-1, 1]) {
    body.add(box(1.0, 0.42, 0.03, M.glass, 0, y0 + 0.72, end * (L / 2 + 0.006)));
    body.add(box(Wd, 0.09, 0.03, M.stripe, 0, y0 + 0.3, end * (L / 2 + 0.008)));
    for (const side of [-1, 1]) {
      const lamp = mesh(geo("lamp", () => new THREE.CylinderGeometry(0.08, 0.08, 0.04, 20).rotateX(Math.PI / 2)), M.lamp, false);
      lamp.position.set(side * 0.5, y0 + 0.16, end * (L / 2 + 0.02));
      body.add(lamp);
    }
  }
  body.add(box(1.2, 0.1, L - 0.3, M.frame, 0, y0 - 0.05, 0));
  for (const z of [-1.1, 0, 1.1]) body.add(box(0.5, 0.07, 0.34, M.frame, 0, y0 + Hb + 0.27, z));
  scene.add(body);
  const bogies = [-1.25, 1.25].map(() => {
    const g = new THREE.Group();
    for (const side of [-1, 1]) g.add(box(0.06, 0.13, 1.3, M.frame, side * (GA + TW / 2 + 0.075), RT + R0, 0));
    g.add(box(1.46, 0.08, 0.12, M.frame, 0, RT + R0 + 0.12, 0));
    g.add(box(0.9, 0.12, 0.3, M.frame, 0, y0 - 0.14, 0));
    scene.add(g);
    return g;
  });
  const sets = [-1.63, -0.87, 0.87, 1.63].map(() => wheelset(scene, { taper, flange: 1 }));
  return {
    body,
    sets,
    place(path, s, shift = 0) {
      [-1.25, 1.25].forEach((d, i) => {
        const F = path(s + d);
        bogies[i].position.copy(F.p).addScaledVector(F.o, shift);
        orient(bogies[i], F);
      });
      [-1.63, -0.87, 0.87, 1.63].forEach((d, i) => sets[i].place(path, s + d, shift));
      const a = path(s - 1.25).p, b = path(s + 1.25).p;
      const dir = b.clone().sub(a).normalize();
      const x = UP.clone().cross(dir);
      body.position.copy(a).add(b).multiplyScalar(0.5).addScaledVector(x, shift);
      _m4.makeBasis(x, UP, dir);
      body.quaternion.setFromRotationMatrix(_m4);
    },
  };
}

// ───────────── camera helpers ─────────────
/** glide()'s smooth path through keys, returning { p, l } (for cameras that ride along a path frame). */
function hermite(keys, t) {
  const n = keys.length;
  if (t <= keys[0].t) return { p: keys[0].p, l: keys[0].l };
  if (t >= keys[n - 1].t) return { p: keys[n - 1].p, l: keys[n - 1].l };
  const K = (i) => keys[Math.max(0, Math.min(n - 1, i))];
  let i = 0;
  while (i < n - 2 && t > keys[i + 1].t) i++;
  const a = K(i), b = K(i + 1);
  const dt = b.t - a.t || 1;
  const u = clamp01((t - a.t) / dt);
  const tan = (j, key) => (j <= 0 || j >= n - 1 ? [0, 0, 0] : [0, 1, 2].map((c) => (K(j + 1)[key][c] - K(j - 1)[key][c]) / (K(j + 1).t - K(j - 1).t)));
  const h = (key) => {
    const m0 = tan(i, key), m1 = tan(i + 1, key);
    const u2 = u * u, u3 = u2 * u;
    return [0, 1, 2].map((c) => (2 * u3 - 3 * u2 + 1) * a[key][c] + (u3 - 2 * u2 + u) * dt * m0[c] + (-2 * u3 + 3 * u2) * b[key][c] + (u3 - u2) * dt * m1[c]);
  };
  return { p: h("p"), l: h("l") };
}
/** Camera from keys given in a path frame F (x outward, y up, z forward). */
function follow(keys, t, F, fov = 40) {
  const { p, l } = hermite(keys, t);
  camera.position.copy(fp(F, p[0], p[1], p[2]));
  camera.lookAt(fp(F, l[0], l[1], l[2]));
  camera.fov = fov;
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld(true);
}
/** Flying sparks from a point (world), pure function of t. `dir` = the way they spray. */
function sparkPool(scene, n = 40) {
  const M = mats();
  const a = dots(scene, n, M.spark, 0.014, 6);
  const b = dots(scene, n, M.spark2, 0.01, 6);
  a.castShadow = b.castShadow = false;
  return (t, p, dir, amt) => {
    [a, b].forEach((m, w) => {
      for (let i = 0; i < n; i++) {
        const u = fract(t * (1.6 + w * 0.5) + hash(i, 5 + w));
        if (amt < 0.02 || hash(i, 9 + w) > amt) {
          setDot(m, i, 0, -99, 0, 0.0001);
          continue;
        }
        const sp = 0.4 + hash(i, 6 + w) * 0.6;
        const side = (hash(i, 7 + w) - 0.5) * 0.5;
        const x = p.x + (dir.x * sp + side * dir.z) * u * 0.9;
        const z = p.z + (dir.z * sp - side * dir.x) * u * 0.9;
        const y = p.y + (0.5 + hash(i, 8 + w)) * u * 0.55 - u * u * 0.6;
        setDot(m, i, x, y, z, 1 - u * 0.7);
      }
      m.instanceMatrix.needsUpdate = true;
    });
  };
}
/** 2D: a steering wheel icon. */
function steeringIcon(X, x, y, r, a) {
  if (a < 0.003) return;
  const s = 0.6 + 0.4 * ease(a);
  X.save();
  X.globalAlpha = a;
  X.translate(x, y);
  X.scale(s, s);
  X.fillStyle = "rgba(255,255,255,.9)";
  X.beginPath();
  X.arc(0, 0, r * 1.28, 0, 7);
  X.fill();
  X.strokeStyle = "#14213d";
  X.fillStyle = "#14213d";
  X.lineWidth = r * 0.2;
  X.beginPath();
  X.arc(0, 0, r, 0, 7);
  X.stroke();
  X.beginPath();
  X.arc(0, 0, r * 0.24, 0, 7);
  X.fill();
  X.lineWidth = r * 0.16;
  for (const ang of [Math.PI / 2, (Math.PI * 7) / 6, -Math.PI / 6]) {
    X.beginPath();
    X.moveTo(0, 0);
    X.lineTo(Math.cos(ang) * r, Math.sin(ang) * r);
    X.stroke();
  }
  X.restore();
}
/** 2D: big outlined words (Tamil "Head" font). */
function shout(X, text, x, y, size, a, fill = "#ffffff", stroke = "#14213d", rot = 0) {
  if (a < 0.003) return;
  X.save();
  X.globalAlpha = a;
  X.translate(x, y);
  X.rotate(rot);
  const s = 0.7 + 0.3 * ease(a);
  X.scale(s, s);
  X.font = `${size}px "Head"`;
  X.textAlign = "center";
  X.textBaseline = "middle";
  X.lineJoin = "round";
  X.lineWidth = size * 0.2;
  X.strokeStyle = stroke;
  X.strokeText(text, 0, 0);
  X.fillStyle = fill;
  X.fillText(text, 0, 0);
  X.restore();
}

// Tree spots along the Rc = 6 curve (s, lateral, size): outside and inside the bend, clear of the track.
const TREES = [[-9, 3.2, 1.2], [-6, -3.4, 1], [-3, 3.6, 1.3], [-1, -3, 0.9], [1.5, 3.4, 1.1], [3.5, -2.4, 0.8], [5.5, 4.2, 1.4], [7.5, -3, 1], [9.5, 3.2, 1.1], [12, -2.6, 1.2], [13, 4.5, 1.3], [-12, -3.2, 1.2], [4.5, 6.5, 1.6], [0, 7, 1.5]];

// ───────────── hook + outro: the coach on the curve, rings on its front wheels ─────────────
/**
 * The toy coach takes the bend; we look at its front wheelset: cone wheels with a yellow (big) and a blue
 * (small) contact ring, a red circle on the outer wheel. "end" is the same shot timed to the outro line.
 */
function hero(c, tl, mode) {
  const scene = new THREE.Scene();
  const path = makePath(6);
  const S0 = 2.4, V = 0.5;
  const t0 = mode === "end" ? c.s(0) - 0.35 : 0;
  const tm = path(S0 + 2.6).p;
  outdoor(scene, [tm.x, 0.6, tm.z], 4.5);
  trackSet(scene, path, -12, 14);
  trees(scene, path, TREES);
  const co = coach(scene);
  const front = co.sets[3];
  const tB = c.e(0) + 0.3;
  const keys = [
    { t: t0, p: [2.5, 1.85, 4.8], l: [0.1, 0.85, -0.6] },
    { t: tB, p: [1.35, 0.62, 2.25], l: [0.3, 0.47, 0.0] },
  ];
  return {
    scene,
    update(t) {
      const s = S0 + V * (t - t0);
      co.place(path, s, SHIFT);
      front.setRings(1, 1);
      follow(keys, t, front.F, 40);
      const a = win(t, c.s(0) + 0.3, c.e(0) + 0.8, 0.2, 0.3);
      if (a < 0.003) return;
      const wc = front.pt(GA, 0, 0);
      const top = front.pt(GA, front.rO, 0);
      ui.draw.push((X, tt) => {
        const p = screen(wc), q = screen(top);
        const r = Math.max(60, Math.hypot(q.x - p.x, q.y - p.y) * 1.3) * (1 + 0.04 * Math.sin(tt * 7));
        X.save();
        X.globalAlpha = a;
        X.lineWidth = 14;
        X.strokeStyle = "#ff2d20";
        X.shadowColor = "rgba(0,0,0,.3)";
        X.shadowBlur = 10;
        X.beginPath();
        X.arc(p.x, p.y, r * (0.7 + 0.3 * ease(a)), 0, Math.PI * 2);
        X.stroke();
        X.restore();
        arrow(X, p.x - r - 150, p.y - r - 120, Math.atan2(1, 1), 170, a, "#ff2d20", 30);
        sparkles(X, p.x, p.y, r * 1.2, a, tt, 6, 21);
      });
    },
  };
}

// ───────────── 2. ask: the coach rolls into the bend; no steering wheel ─────────────
function ask(c) {
  const scene = new THREE.Scene();
  const path = makePath(6);
  outdoor(scene, [-0.6, 0.6, 0.6], 6);
  trackSet(scene, path, -16, 14);
  trees(scene, path, TREES);
  const co = coach(scene);
  const T0 = c.s(0) - 0.6, T1 = c.e(0) + 0.6;
  const keys = [{ t: c.s(0) - 0.4, p: [2.6, 4.6, -11.5], l: [-0.6, 0.6, -0.5] }, { t: c.e(0) + 0.4, p: [2.2, 5.6, -9.6], l: [-1.6, 0.5, 1.6] }];
  // The bend's path in the air (for a 2D dotted arrow): s from 0.5 to 6.
  const bend = [];
  for (let s = 0.4; s <= 6.01; s += 0.4) bend.push(fp(path(s), 0, 2.6));
  return {
    scene,
    update(t) {
      co.place(path, lerp(-6.5, 1.8, clamp01((t - T0) / (T1 - T0))), SHIFT * clamp01(0));
      glide(keys, t, 42);
      const aW = win(t, c.s(0) + 0.15, c.e(0) + 0.5, 0.25, 0.2);
      const aX = win(t, at(c, 0, 0.3), c.e(0) + 0.5, 0.15, 0.2);
      const aQ = win(t, at(c, 0, 0.5), c.e(0) + 0.5, 0.3, 0.2);
      const pts = bend.map(screen);
      ui.draw.push((X) => {
        steeringIcon(X, 540, 400, 110, aW);
        cross(X, 540, 400, 170, aX);
        if (aQ > 0.003) {
          const n = Math.max(2, Math.round(pts.length * ease(aQ)));
          X.save();
          X.globalAlpha = aQ;
          X.setLineDash([26, 20]);
          X.lineCap = "round";
          X.lineWidth = 20;
          X.strokeStyle = "#ffffff";
          X.beginPath();
          pts.slice(0, n).forEach((p, i) => (i ? X.lineTo(p.x, p.y) : X.moveTo(p.x, p.y)));
          X.stroke();
          X.setLineDash([]);
          X.restore();
          const p1 = pts[n - 1], p0 = pts[n - 2];
          arrow(X, p0.x, p0.y, Math.atan2(p1.y - p0.y, p1.x - p0.x), 90, aQ, "#ffffff", 26);
          shout(X, "?", p1.x + 40, p1.y - 110, 170, aQ, "#ffd23c");
        }
      });
    },
  };
}

// ───────────── 3-4. build: two flat wheels, one solid axle, they spin together ─────────────
function build(c) {
  const scene = new THREE.Scene();
  const path = makePath(6, true);
  outdoor(scene, [0, 0.5, 0.6], 3);
  trackSet(scene, path, -14, 16);
  trees(scene, path, [[-6, 3, 1.2], [-3, -3.2, 1], [-9, -3, 1.3], [-12, 3.5, 1.2], [3, 3.4, 1], [6, -3.4, 1.2]]);
  const ws = wheelset(scene, { taper: 0, flange: 0 });
  const tL0 = at(c, 0, 0.3), tL1 = at(c, 0, 0.55), tR0 = at(c, 0, 0.5), tR1 = at(c, 0, 0.75);
  const tA0 = at(c, 1, 0.22), tA1 = at(c, 1, 0.45), tRoll = at(c, 1, 0.6);
  const keys = [
    { t: c.s(0) - 0.4, p: [2.0, 2.1, 6.4], l: [0, 0.45, 0.2] },
    { t: c.e(0), p: [1.5, 1.7, 5.4], l: [0, 0.48, 0.3] },
    { t: c.e(1) + 0.5, p: [1.4, 1.65, 6.0], l: [0, 0.48, 1.1] },
  ];
  return {
    scene,
    update(t) {
      glide(keys, t, 38);
      const s = Math.max(0, t - tRoll) * 0.75;
      ws.place(path, s, 0);
      // Wheels drop in one by one, then the axle slides through.
      [[tL0, tL1], [tR0, tR1]].forEach(([a, b], i) => {
        const f = k(t, a, b);
        const g = ws.wheels[i].group;
        g.visible = f > 0.01;
        const sc = Math.max(0.001, f * (1 + 0.12 * Math.sin(f * Math.PI)));
        g.scale.set(ws.wheels[i].side * sc, sc, sc);
        g.position.y = (1 - f) * 0.7;
      });
      const ax = k(t, tA0, tA1);
      ws.axle.visible = ax > 0.01;
      ws.axle.scale.x = Math.max(0.001, ax);
      // Before the axle is in, the wheels just sit (no spin).
      if (t < tRoll) ws.spin.rotation.x = 0;
      ui.label("flat", "தட்டையான சக்கரம்", ws.pt(GA, R0 + 0.02), win(t, c.s(1), tA0 + 0.1, 0.25, 0.2), "cool");
      ui.label("axle", "ஒரே கம்பி", ws.pt(0, 0.05), win(t, tA1, tRoll + 0.3, 0.25, 0.2));
      ui.label("one", "ஒன்னா சுத்தும்", ws.pt(0, 0.05), win(t, tRoll + 0.2, c.e(1) + 0.5, 0.25, 0.2), "good");
      ui.draw.push((X) => tick(X, 540, 420, 120, win(t, tRoll + 0.3, c.e(1) + 0.5, 0.15, 0.2)));
    },
  };
}

// ───────────── 5-7. curve: the bend; the outer rail is longer, both wheels turn the same ─────────────
function curve(c) {
  const scene = new THREE.Scene();
  const path = makePath(6);
  outdoor(scene, [-1.2, 0.4, 2.4], 7);
  trackSet(scene, path, -14, 14);
  trees(scene, path, TREES);
  const ws = wheelset(scene, { taper: 0, flange: 0 });
  const out = strip(scene, path, 0, 7.5, 1, mats().paintOut);
  const inn = strip(scene, path, 0, 7.5, -1, mats().paintIn);
  const T0 = c.s(0) - 0.6, T1 = c.e(2) + 0.6;
  const keys = [
    { t: c.s(0) - 0.4, p: [1.7, 2.3, -8.2], l: [0, 0.45, -2.6] },
    { t: c.e(0), p: [3.0, 5.6, -5.6], l: [-0.6, 0.3, 1.0] },
    { t: at(c, 1, 0.6), p: [4.0, 9.6, -3.6], l: [-1.7, 0, 3.0] },
    { t: c.e(2) + 0.5, p: [2.4, 6.0, -3.0], l: [-0.6, 0.25, 2.0] },
  ];
  return {
    scene,
    update(t) {
      glide(keys, t, 40);
      const s = lerp(-4.2, 2.4, clamp01((t - T0) / (T1 - T0)));
      ws.place(path, s, 0);
      const g = k(t, at(c, 1, 0.05), at(c, 1, 0.55));
      out.grow(g);
      inn.grow(g);
      const a6 = win(t, at(c, 1, 0.35), c.e(1) + 0.3, 0.25, 0.2);
      ui.label("long", "வெளி Rail: நீளம்", fp(path(6.6), GA, RT), a6, "hot");
      ui.label("short", "உள்: குட்டை", fp(path(3.6), -GA, RT), a6, "cool");
      ui.label("far", "அதிக தூரம் போகணும்", ws.pt(GA, R0), win(t, c.s(2), at(c, 2, 0.5), 0.25, 0.2), "hot");
      ui.label("same", "ரெண்டும் ஒரே சுத்து", ws.pt(0, 0.05), win(t, at(c, 2, 0.5), c.e(2) + 0.5, 0.25, 0.2), "cool");
    },
  };
}

// ───────────── 8. skid: flat wheels scrub and squeal on the bend ─────────────
function skid(c) {
  const scene = new THREE.Scene();
  const path = makePath(6);
  const P = path(2.4).p;
  outdoor(scene, [P.x, 0.4, P.z], 3);
  trackSet(scene, path, -8, 12);
  trees(scene, path, TREES);
  const ws = wheelset(scene, { taper: 0, flange: 0 });
  const scO = strip(scene, path, 1.2, 3.8, 1, mats().scrub, 80);
  const scI = strip(scene, path, 1.2, 3.8, -1, mats().scrub, 80);
  const sparks = sparkPool(scene, 44);
  const sparks2 = sparkPool(scene, 30);
  const F = path(2.4);
  const keys = [
    { t: c.s(0) - 0.4, p: fp(F, 2.8, 1.15, 2.2).toArray(), l: fp(F, 0.25, 0.35, 0).toArray() },
    { t: c.e(0) + 0.4, p: fp(F, 2.1, 0.8, 1.7).toArray(), l: fp(F, 0.35, 0.33, 0.1).toArray() },
  ];
  return {
    scene,
    update(t) {
      glide(keys, t, 40);
      const s = 1.8 + (t - c.s(0)) * 0.3;
      const jit = 0.008 * Math.sin(t * 47) * win(t, c.s(0), c.e(0) + 1, 0.3, 0.3);
      ws.place(path, s, jit);
      ws.root.rotateY(0.025 * Math.sin(t * 31));
      scO.grow((s - 1.2) / 2.6);
      scI.grow((s - 1.2) / 2.6);
      const Fs = path(s);
      const amt = win(t, at(c, 0, 0.1), c.e(0) + 0.6, 0.3, 0.3);
      const back = Fs.t.clone().multiplyScalar(-1).addScaledVector(Fs.o, 0.4).normalize();
      sparks(t, fp(Fs, GA, RT + 0.01), back, amt);
      sparks2(t + 0.37, fp(Fs, -GA, RT + 0.01), Fs.t.clone().multiplyScalar(-1).addScaledVector(Fs.o, -0.4).normalize(), amt * 0.7);
      const cp = fp(Fs, GA + 0.1, RT);
      ui.label("slip", "வழுக்குது!", cp, win(t, at(c, 0, 0.15), c.e(0) + 0.4, 0.25, 0.2), "hot");
      ui.draw.push((X) => {
        const p = screen(fp(Fs, GA, RT + 0.45));
        const sh = 0.06 * Math.sin(t * 40);
        shout(X, "கிரீச்!", Math.min(820, p.x + 170), p.y - 300, 120, win(t, at(c, 0, 0.55), c.e(0) + 0.5, 0.12, 0.2), "#ffd23c", "#b3121a", -0.12 + sh);
        cross(X, 540, 400, 150, win(t, at(c, 0, 0.7), c.e(0) + 0.5, 0.15, 0.2));
      });
    },
  };
}

// ───────────── 9-10. flange: a lip on the inside; it rubs the outer rail and wears ─────────────
function flangeScene(c) {
  const scene = new THREE.Scene();
  const path = makePath(6);
  outdoor(scene, [0, 0.4, 1.2], 3.5);
  trackSet(scene, path, -10, 14);
  trees(scene, path, TREES);
  const ws = wheelset(scene, { taper: 0, flange: 0 });
  const sparks = sparkPool(scene, 44);
  const tF0 = at(c, 0, 0.3), tF1 = at(c, 0, 0.6);
  const tS0 = c.s(1) + 0.05, tS1 = at(c, 1, 0.3);
  // Front view (in the wheelset's frame), then in close on the outer wheel and the rail.
  const keys = [
    { t: c.s(0) - 0.4, p: [0.1, 0.95, 4.2], l: [0.05, 0.45, 0] },
    { t: c.e(0), p: [0.35, 0.8, 3.6], l: [0.1, 0.42, 0] },
    { t: at(c, 1, 0.45), p: [1.25, 0.72, 2.0], l: [0.45, 0.32, 0] },
    { t: c.e(1) + 0.4, p: [1.35, 0.7, 1.85], l: [0.47, 0.3, 0] },
  ];
  return {
    scene,
    update(t) {
      const s = 0.6 + (t - c.s(0)) * 0.12;
      const f = k(t, tF0, tF1);
      ws.setFlange(f);
      const sh = FL_SHIFT * k(t, tS0, tS1);
      const rub = t > tS1 ? 1 : 0;
      ws.place(path, s, sh - rub * 0.002 * (1 + Math.sin(t * 53)));
      follow(keys, t, path(s), 40);
      const Fs = ws.F;
      ui.label("lip", "விளிம்பு", ws.pt(GA - TW / 2 - FW / 2, RF), win(t, tF1 - 0.1, c.e(0) + 0.3, 0.25, 0.2), "good");
      if (sh > 0.001) ui.draw.push((X) => {
        const a = win(t, tS0, tS1 + 0.4, 0.2, 0.2);
        const p0 = screen(ws.pt(0, 0.55)), p1 = screen(ws.pt(0.35, 0.55));
        arrow(X, p0.x, p0.y, Math.atan2(p1.y - p0.y, p1.x - p0.x), 180, a, "#ffffff", 30);
      });
      const amt = win(t, tS1, c.e(1) + 0.6, 0.15, 0.3);
      sparks(t, fp(Fs, GA - 0.04, RT - 0.02), Fs.t.clone().multiplyScalar(-1).addScaledVector(Fs.o, -0.5).normalize(), amt);
      ui.label("wear", "உரசி தேயுது", fp(Fs, GA - 0.04, RT + 0.02), win(t, tS1 + 0.2, c.e(1) + 0.4, 0.25, 0.2), "hot");
      ui.draw.push((X) => cross(X, 540, 400, 150, win(t, at(c, 1, 0.6), c.e(1) + 0.4, 0.15, 0.2)));
    },
  };
}

// ───────────── 11-14. cone: the treads become cones; on the bend the wheelset slides out; rings ─────────────
function coneScene(c) {
  const scene = new THREE.Scene();
  const path = makePath(6);
  outdoor(scene, [0, 0.4, 0], 3.5);
  trackSet(scene, path, -12, 14);
  trees(scene, path, TREES);
  const ws = wheelset(scene, { taper: 0, flange: 1 });
  const tT0 = at(c, 0, 0.4), tT1 = at(c, 0, 0.9);
  const tSh0 = at(c, 2, 0.2), tSh1 = at(c, 2, 0.75);
  const tO0 = at(c, 3, 0.05), tO1 = at(c, 3, 0.3), tI0 = at(c, 3, 0.45), tI1 = at(c, 3, 0.7);
  const keys = [
    { t: c.s(0) - 0.4, p: [1.0, 0.95, 3.7], l: [0, 0.45, 0] },
    { t: at(c, 1, 0.5), p: [0.45, 0.8, 3.4], l: [0, 0.48, 0] },
    { t: c.s(2), p: [0.15, 0.85, 3.5], l: [0.05, 0.45, 0] },
    { t: at(c, 3, 0.25), p: [1.9, 1.25, 2.7], l: [0.1, 0.42, 0] },
    { t: c.e(3) + 0.4, p: [2.1, 1.35, 2.4], l: [0.12, 0.42, 0] },
  ];
  // Wheelset position: on the straight for 11-12, into the bend for 13-14.
  const sAt = (t) => (t < c.s(2) ? lerp(-1.4, -0.15, clamp01((t - c.s(0) + 0.5) / (c.s(2) - c.s(0) + 0.5))) : lerp(-0.15, 0.9, clamp01((t - c.s(2)) / (c.e(3) + 0.6 - c.s(2)))));
  return {
    scene,
    update(t) {
      const s = sAt(t);
      ws.setTaper(TAPER * k(t, tT0, tT1));
      ws.setFlange(1);
      const sh = SHIFT * k(t, tSh0, tSh1);
      ws.place(path, s, sh);
      ws.setRings(k(t, tI0, tI1), k(t, tO0, tO1));
      follow(keys, t, path(s), 40);
      ui.draw.push((X, tt) => sparkles(X, 540, 820, 330, win(t, tT1 - 0.3, tT1 + 1.0, 0.2, 0.4), tt, 9, 4));
      // 12: big on the inside, small on the outside (diameter bars on the right wheel).
      const a12 = win(t, c.s(1), c.e(1) + 0.3, 0.25, 0.2);
      const xi = GA - TW / 2 + 0.012, xo = GA + TW / 2 - 0.012;
      const rIn = R0 + (TAPER * TW) / 2, rOut = R0 - (TAPER * TW) / 2;
      ui.label("big", "பெருசு", ws.pt(-xi, rIn), a12, "");
      ui.label("small", "சின்னது", ws.pt(xo, rOut), a12, "cool");
      if (a12 > 0.003) ui.draw.push((X) => {
        X.save();
        X.globalAlpha = a12;
        X.lineCap = "round";
        for (const [x, r, col] of [[-xi, rIn, "#ffb000"], [xo, rOut, "#1f9bff"]]) {
          const p = screen(ws.pt(x, r + 0.005)), q = screen(ws.pt(x, -r - 0.005));
          X.lineWidth = 12;
          X.strokeStyle = "#ffffff";
          X.beginPath();
          X.moveTo(p.x, p.y);
          X.lineTo(q.x, q.y);
          X.stroke();
          X.lineWidth = 7;
          X.strokeStyle = col;
          X.stroke();
        }
        X.restore();
        shout(X, "(நிஜத்துல சாய்வு ரொம்ப லேசு)", 540, 330, 44, a12, "#14213d", "#ffffff");
      });
      // 13: the wheelset slides outward on the bend.
      const a13 = win(t, tSh0 - 0.1, c.e(2) + 0.3, 0.25, 0.2);
      if (a13 > 0.003) ui.draw.push((X) => {
        const p0 = screen(ws.pt(-0.05, 0.6)), p1 = screen(ws.pt(0.35, 0.6));
        arrow(X, p0.x, p0.y, Math.atan2(p1.y - p0.y, p1.x - p0.x), 190, a13, "#ffffff", 32);
      });
      ui.label("out", "வெளிய நகருது", ws.pt(0.15, 0.7), a13, "");
      // 14: the contact circles.
      ui.label("ro", "பெரிய வட்டம்", ws.pt(GA - ws.shift, ws.rO), win(t, tO1 - 0.1, c.e(3) + 0.4, 0.25, 0.2), "");
      ui.label("ri", "சின்ன வட்டம்", ws.pt(-GA - ws.shift, ws.rI), win(t, tI1 - 0.1, c.e(3) + 0.4, 0.25, 0.2), "cool");
    },
  };
}

// ───────────── 15. roll: one turn each, the outer wheel goes further: it steers itself ─────────────
function roll(c) {
  const scene = new THREE.Scene();
  const path = makePath(6);
  outdoor(scene, [-0.9, 0.4, 2.4], 5);
  trackSet(scene, path, -10, 14);
  trees(scene, path, TREES);
  const ws = wheelset(scene, { taper: TAPER, flange: 1 });
  const S0 = 0.2, S1 = 4.8;
  const out = strip(scene, path, S0, S0 + 6, 1, mats().paintOut, 150);
  const inn = strip(scene, path, S0, S0 + 6, -1, mats().paintIn, 150);
  const T0 = c.s(0) - 0.5, T1 = c.e(0) + 0.6;
  const keys = [
    { t: c.s(0) - 0.4, p: [3.0, 3.0, -1.4], l: [-0.1, 0.4, 1.0] },
    { t: c.e(0) + 0.5, p: [2.9, 3.9, 0.6], l: [-1.2, 0.35, 3.4] },
  ];
  return {
    scene,
    update(t) {
      glide(keys, t, 42);
      const s = lerp(S0, S1, clamp01((t - T0) / (T1 - T0)));
      ws.place(path, s, SHIFT);
      ws.setRings(1, 1);
      out.grow((s - S0) / 6);
      inn.grow((s - S0) / 6);
      ui.label("one", "ஒரே சுத்து", ws.pt(0, 0.08), win(t, c.s(0), at(c, 0, 0.45), 0.25, 0.2), "cool");
      ui.label("far", "வெளி: அதிக தூரம்", fp(path(Math.max(S0 + 0.3, s - 1.6)), GA, RT), win(t, at(c, 0, 0.3), at(c, 0, 0.75), 0.25, 0.2), "");
      ui.label("self", "தானா திரும்புது!", ws.pt(0, 0.08), win(t, at(c, 0, 0.65), c.e(0) + 0.5, 0.25, 0.2), "good");
      ui.draw.push((X) => tick(X, 540, 400, 130, win(t, at(c, 0, 0.7), c.e(0) + 0.5, 0.15, 0.2)));
    },
  };
}

// ───────────── 16-17. cups: two paper cups glued rim to rim roll round a bend by themselves ─────────────
const CG = 0.3; // cup track half gauge
const CUP_H = 0.4, CUP_RIM = 0.29, CUP_BOT = 0.2, CUP_SL = (CUP_RIM - CUP_BOT) / CUP_H;
const C_RT = 0.1; // ruler top
const C_SHIFT = 0.035;
function cups(c) {
  const M = mats();
  const scene = new THREE.Scene();
  scene.background = sky("#bfe3ff", "#fff3df");
  const path = makePath(2.4);
  lights(scene, { sun: [2.5, 6, 3.5], target: [-0.6, 0.2, 0.6], color: 0xffffff, power: 2.2, hemi: [0xffffff, 0x9a8a70, 0.9], box: 3.6, env: 0.55 });
  const table = mesh(new THREE.PlaneGeometry(40, 40), M.table, false);
  table.receiveShadow = true;
  table.rotation.x = -Math.PI / 2;
  scene.add(table);
  // Two yellow rulers bent round a bend, as the rails.
  for (const side of [-1, 1]) scene.add(mesh(sweep(path, -4, 5, 160, [[-0.035, 0], [0.035, 0], [0.035, C_RT], [-0.035, C_RT]], side * CG, 0), M.ruler));
  // The cups: two truncated cones, big ends (rims) glued in the middle, a strip of tape round the joint.
  const root = new THREE.Group(), tilt = new THREE.Group(), spin = new THREE.Group();
  root.add(tilt);
  tilt.add(spin);
  scene.add(root);
  const cg = new THREE.CylinderGeometry(CUP_BOT, CUP_RIM, CUP_H, 64, 1);
  cg.rotateZ(-Math.PI / 2);
  const halves = [-1, 1].map((side) => {
    const m = mesh(cg, [M.cup, M.cupEnd, M.cupEnd]);
    m.scale.x = side;
    spin.add(m);
    return m;
  });
  const tape = mesh(new THREE.CylinderGeometry(CUP_RIM + 0.006, CUP_RIM + 0.006, 0.07, 64).rotateZ(-Math.PI / 2), M.tape, false);
  spin.add(tape);
  const tG0 = at(c, 0, 0.35), tG1 = at(c, 0, 0.6), tD0 = at(c, 0, 0.65), tD1 = at(c, 0, 0.92);
  const tGo = c.s(1) - 0.3, tEnd = c.e(1) + 0.6;
  const keys = [
    { t: c.s(0) - 0.4, p: [2.3, 1.8, 2.4], l: [0, 0.45, -1.3] },
    { t: c.e(0), p: [2.4, 2.2, 1.9], l: [-0.1, 0.35, -0.8] },
    { t: c.e(1) + 0.5, p: [2.4, 3.6, -1.4], l: [-0.9, 0.2, 1.0] },
  ];
  const look = new V3();
  return {
    scene,
    update(t) {
      const s = lerp(-1.3, 3.0, k(t, tGo, tEnd) * 0.25 + clamp01((t - tGo) / (tEnd - tGo)) * 0.75);
      // The camera glides, and its aim follows the rolling cups (so they never leave the frame).
      glide(keys, t, 40);
      const Fc = path(s);
      look.copy(Fc.p).add(new V3(0, 0.3, 0));
      const dir = camera.getWorldDirection(new V3());
      const base = camera.position.clone().addScaledVector(dir, camera.position.distanceTo(look));
      camera.lookAt(base.lerp(look, 0.75));
      camera.updateMatrixWorld(true);
      const sh = C_SHIFT * clamp01(s / 0.5);
      const F = path(s);
      const rO = CUP_RIM - CUP_SL * (CG - sh), rI = CUP_RIM - CUP_SL * (CG + sh);
      const drop = 1 - k(t, tD0, tD1);
      root.position.copy(F.p).addScaledVector(F.o, sh).add(new V3(0, C_RT + (rO + rI) / 2 + drop * 0.6, 0));
      orient(root, F);
      tilt.rotation.z = Math.atan2(rO - rI, 2 * CG);
      spin.rotation.x = (s + 1.3) / ((rO + rI) / 2);
      const g = k(t, tG0, tG1);
      halves.forEach((m, i) => (m.position.x = (i ? 1 : -1) * (CUP_H / 2 + (1 - g) * 0.45)));
      tape.visible = g > 0.98;
      ui.label("glue", "வாய் பக்கம் ஒட்டு", root.localToWorld(new V3(0, CUP_RIM + 0.02, 0)), win(t, tG1, c.e(0) + 0.2, 0.25, 0.2), "");
      ui.label("self", "தானா திரும்புது!", root.localToWorld(new V3(0, CUP_RIM + 0.02, 0)), win(t, at(c, 1, 0.35), c.e(1) + 0.5, 0.25, 0.2), "good");
      ui.draw.push((X) => tick(X, 540, 400, 130, win(t, at(c, 1, 0.4), c.e(1) + 0.5, 0.15, 0.2)));
    },
  };
}

// ───────────── 18. backup: the flange is only a guard; the cone shape does the steering ─────────────
function backup(c) {
  const M = mats();
  const scene = new THREE.Scene();
  const path = makePath(6, true);
  outdoor(scene, [0.4, 0.4, 0], 2.5);
  trackSet(scene, path, -12, 14);
  trees(scene, path, [[-6, 3, 1.2], [-3, -3.2, 1], [-9, -3, 1.3], [-12, 3.5, 1.2], [3, 3.4, 1], [6, -3.4, 1.2]]);
  const mTread = M.tread.clone(), mFlange = M.flange.clone();
  const ws = wheelset(scene, { taper: TAPER, flange: 1, mTread, mFlange });
  const cSteel = new THREE.Color(0xaeb8c2), cGreen = new THREE.Color(0x22b04b), cTread = new THREE.Color(0xd3dae1), cGold = new THREE.Color(0xffc21a);
  const tA = at(c, 0, 0.05), tB = at(c, 0, 0.5);
  const keys = [{ t: c.s(0) - 0.4, p: [2.4, 1.2, 2.5], l: [0.3, 0.5, 0] }, { t: c.e(0) + 0.4, p: [2.1, 1.05, 2.15], l: [0.36, 0.48, 0] }];
  return {
    scene,
    update(t) {
      glide(keys, t, 40);
      ws.place(path, (t - c.s(0)) * 0.12, 0);
      const fA = k(t, tA, tA + 0.5) * (1 - k(t, tB, tB + 0.4) * 0.6);
      mFlange.color.copy(cSteel).lerp(cGreen, fA);
      mFlange.metalness = 0.6 * (1 - fA);
      const fB = k(t, tB, tB + 0.5);
      mTread.color.copy(cTread).lerp(cGold, fB);
      mTread.metalness = 0.65 * (1 - fB);
      ui.label("bk", "விளிம்பு = பேக்கப்", ws.pt(GA - TW / 2 - FW / 2, RF), win(t, tA + 0.1, tB + 0.2, 0.25, 0.2), "good");
      ui.label("st", "Shape = Steering", ws.pt(GA + 0.05, R0), win(t, tB + 0.1, c.e(0) + 0.4, 0.25, 0.2), "");
      ui.draw.push((X) => nameTag(X, "கூம்பு சக்கரம்", 540, 420, win(t, tB + 0.3, c.e(0) + 0.4, 0.2, 0.2)));
    },
  };
}

/** Thumbnail frame (last 0.1 s; a thumbnail.png in the video folder replaces the 3D). */
export const THUMB = {
  at: 51.2,
  y: 130,
  lines: [
    { text: "Train-க்கு Steering இல்ல!", kind: "ink", size: 90 },
    { text: "அப்புறம் எப்படி <em>திரும்புது?</em>", kind: "banner", size: 84 },
    { text: "வாங்க <em>தெரிஞ்சுக்கலாம்</em>", kind: "banner", size: 72, y: 1650, color: "#0b1d4a", stroke: "#030a1f", tilt: 0.025 },
  ],
};

export const SCENES = {
  hook: (c, tl) => hero(c, tl, "start"),
  ask,
  build,
  curve,
  skid,
  flange: flangeScene,
  cone: coneScene,
  roll,
  cups,
  backup,
  outro: (c, tl) => hero(c, tl, "end"),
};
