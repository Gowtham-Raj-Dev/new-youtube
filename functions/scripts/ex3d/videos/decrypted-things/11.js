/**
 * Decrypted Things 11 "Zigzag Train Wire": why the overhead wire above a railway zigzags.
 * Build-it story: lay a track, poles and a straight wire → the pantograph and its contact strip →
 * a straight wire always rubs the strip's middle: a groove, the strip snaps, the train stops →
 * a small arm at each pole pulls the wire left, then right (stagger) → from above it zigzags →
 * the contact point slides across the strip like a wiper → the wear spreads evenly (heatmap) →
 * the name and the numbers (about 200 mm on straight track, up to 300 mm on curves) → look up next time.
 *
 * One shared world (track, poles with cantilevers, messenger + droppers + copper contact wire, steady
 * arms, a toy loco with a single-arm pantograph whose strip is 64 instanced slices that can wear, glow
 * with a heat colour and snap). Scenes: hook (= outro), track, panto, groove, arms, top, wiper, wear,
 * stagger, ride.
 */
import { THREE, V3, ui, camera, W, H, clamp01, ease, lerp, k, win, fract, hash, sky, lights, box, sprites, setSprite, tex, blotch } from "/core.js";
import { cross, tick, arrow, sparkles, nameTag } from "/kit/icons.js";

// ───────────── helpers ─────────────
const at = (c, i, f) => c.s(i) + (c.e(i) - c.s(i)) * f;
const screen = (v) => {
  const p = v.clone().project(camera);
  return { x: ((p.x + 1) / 2) * W, y: ((1 - p.y) / 2) * H };
};
const std = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.55, metalness: 0, ...o });
/** Set the shared camera by hand. */
function cam(p, l, fov = 38) {
  camera.position.copy(p);
  camera.lookAt(l);
  camera.fov = fov;
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld(true);
}
const _p0 = new V3(), _p1 = new V3(), _l0 = new V3(), _l1 = new V3();
/** Camera between two poses (each relative to `o`), f 0→1. */
function camLerp(o, A, B, f, fov) {
  _p0.set(...A.p).add(o);
  _p1.set(...B.p).add(o);
  _l0.set(...A.l).add(o);
  _l1.set(...B.l).add(o);
  cam(_p0.lerp(_p1, f).clone(), _l0.lerp(_l1, f).clone(), fov);
}

// World layout (toy scale): track along +x, poles on the left (-z), contact wire at y = WY.
const SPAN = 6; // pole spacing
const PZ = -2.6; // pole line
const WY = 4.3; // contact wire height
const WR = 0.03; // contact wire radius (toy, thick)
const MY = 5.3; // messenger at the bracket
const SAG = 0.32;
const STG = 0.5; // stagger (toy scale: 0.5 ↔ 200 mm)
const STRIP = 0.8; // contact strip half-width
const NS = 64; // strip slices
const SH = 0.09; // strip height (new)
const SB = 0.045; // strip bottom above the head's crossbar centre
const HEADY = WY - WR - SB - SH; // crossbar centre when raised (strip top touches the wire)
const PANX = -1.5; // pantograph head along the loco (local x)
const X0 = -60, X1 = 180; // track ends
const sgn = (i) => ((((i % 2) + 2) % 2) === 0 ? -1 : 1); // even poles pull left (-z), odd right

let MAT = null;
function mats() {
  if (MAT) return MAT;
  const grass = tex(256, (g, s, r) => blotch(g, s, r, "#93d36b", [[26, 26, ["#82c75c", "#a6dd7c", "#8acb62"], 0.55]], [[500, 1.6, ["#6fb34f", "#b7e690", "#7fbf58"], 0.6]]), { repeat: [70, 70], seed: 3 });
  const gravel = tex(256, (g, s, r) => blotch(g, s, r, "#a39e95", [[20, 18, ["#8f8a82", "#b3aea4"], 0.5]], [[1600, 2.4, ["#7a756e", "#c4bfb5", "#8d8378", "#6a665f"], 0.8]]), { repeat: [80, 1.2], seed: 5 });
  const slats = tex(64, (g, s) => {
    g.fillStyle = "#3b4a63";
    g.fillRect(0, 0, s, s);
    for (let y = 2; y < s; y += 8) {
      g.fillStyle = "#1f2838";
      g.fillRect(0, y, s, 4);
      g.fillStyle = "#6f7f99";
      g.fillRect(0, y + 4, s, 1);
    }
  }, { seed: 7 });
  MAT = {
    louvre: std(0xffffff, { map: slats, roughness: 0.5, metalness: 0.2 }),
    coach: std(0x2a63c9, { roughness: 0.42 }),
    grass: std(0xffffff, { map: grass, roughness: 0.95 }),
    ballast: std(0xffffff, { map: gravel, roughness: 1 }),
    sleeper: std(0xd8d2c6, { roughness: 0.85 }),
    rail: std(0x8a94a1, { roughness: 0.32, metalness: 0.55 }),
    concrete: std(0xdcd7cc, { roughness: 0.9 }),
    pole: std(0xc6cfd9, { roughness: 0.42, metalness: 0.25 }),
    steel: std(0x8c99a9, { roughness: 0.4, metalness: 0.35 }),
    insul: std(0xb4532a, { roughness: 0.3 }),
    wire: std(0xe08a2e, { roughness: 0.3, metalness: 0.35 }),
    msg: std(0x7f8b99, { roughness: 0.4, metalness: 0.3 }),
    arm: std(0x5d6b7c, { roughness: 0.4, metalness: 0.3 }),
    body: std(0x2f6fe0, { roughness: 0.42 }),
    roof: std(0xe8ecf2, { roughness: 0.5 }),
    dark: std(0x2a303b, { roughness: 0.6 }),
    yellow: std(0xffc928, { roughness: 0.45 }),
    white: std(0xffffff, { roughness: 0.45 }),
    glass: std(0x15264d, { roughness: 0.12, metalness: 0.2 }),
    lamp: std(0xfff4c8, { emissive: 0xffe08a, emissiveIntensity: 0.7 }),
    pan: std(0xaab3bd, { roughness: 0.35, metalness: 0.35 }),
    panBase: std(0x3b4252, { roughness: 0.5 }),
    strip: std(0xffffff, { roughness: 0.6 }),
    dot: std(0xffe14a, { emissive: 0xffa800, emissiveIntensity: 0.9, roughness: 0.3 }),
  };
  return MAT;
}

// ── rods: a unit cylinder stretched between two points (wires, arms) ──
const GEO = new Map();
const rodGeo = (seg) => {
  if (!GEO.has(seg)) GEO.set(seg, new THREE.CylinderGeometry(1, 1, 1, seg, 1));
  return GEO.get(seg);
};
function rod(mat, r, seg = 8, shadow = false) {
  const m = new THREE.Mesh(rodGeo(seg), mat);
  m.userData.r = r;
  m.castShadow = shadow;
  m.receiveShadow = false;
  return m;
}
const UP = new V3(0, 1, 0), _a = new V3(), _b = new V3(), _d = new V3(), _q = new THREE.Quaternion();
function place(m, ax, ay, az, bx, by, bz) {
  _a.set(ax, ay, az);
  _b.set(bx, by, bz);
  _d.subVectors(_b, _a);
  const len = _d.length();
  if (len < 1e-5) {
    m.visible = false;
    return;
  }
  m.position.copy(_a).add(_b).multiplyScalar(0.5);
  m.quaternion.setFromUnitVectors(UP, _d.multiplyScalar(1 / len));
  m.scale.set(m.userData.r, len, m.userData.r);
}

// ── heat colours for the wear map ──
const HEAT = [[0, [0.18, 0.48, 1.0]], [0.3, [0.2, 0.82, 0.45]], [0.55, [1.0, 0.86, 0.16]], [0.8, [1.0, 0.45, 0.1]], [1, [0.9, 0.1, 0.08]]];
function heat(w, out) {
  w = clamp01(w);
  for (let i = 1; i < HEAT.length; i++) {
    if (w <= HEAT[i][0]) {
      const [a, ca] = HEAT[i - 1], [b, cb] = HEAT[i];
      const f = (w - a) / (b - a);
      return out.setRGB(lerp(ca[0], cb[0], f), lerp(ca[1], cb[1], f), lerp(ca[2], cb[2], f), THREE.SRGBColorSpace);
    }
  }
  return out.setRGB(0.9, 0.1, 0.08, THREE.SRGBColorSpace);
}
const CARBON = new THREE.Color(0x3a3f48), HOT = new THREE.Color(0xff4a1a);
const carbonCol = (wmax) => (w, z, out) => out.copy(CARBON).lerp(HOT, clamp01(w / wmax) * 0.9);
const heatCol = (scale) => (w, z, out) => heat(w / scale, out);
/** Wear profiles across the strip (z): straight wire → one groove; zigzag → even over the sweep. */
const grooveWear = (A) => (z) => A * Math.exp(-((z / 0.07) ** 2));
const evenWear = (A) => (z) => A * clamp01((STG + 0.07 - Math.abs(z)) / 0.08);

// ── the contact strip: NS slices that wear, colour and snap ──
const _qq = new THREE.Quaternion(), _pp = new V3(), _ss = new V3(), _mm = new THREE.Matrix4(), _cc = new THREE.Color(), XAX = new V3(1, 0, 0);
function makeStrip(parent) {
  const sw = (2 * STRIP) / NS;
  const m = new THREE.InstancedMesh(new THREE.BoxGeometry(0.17, SH, sw * 0.97), mats().strip, NS);
  m.castShadow = false;
  m.receiveShadow = true;
  m.frustumCulled = false;
  for (let i = 0; i < NS; i++) m.setColorAt(i, CARBON);
  parent.add(m);
  const s = {
    mesh: m,
    /** wearFn(z) → 0..1 worn depth, colFn(w, z, out) → colour, brk = snap angle (rad). */
    set(wearFn = () => 0, colFn = carbonCol(1), brk = 0) {
      for (let i = 0; i < NS; i++) {
        const z = -STRIP + (i + 0.5) * sw;
        const w = Math.min(0.95, Math.max(0, wearFn(z)));
        const h = SH * (1 - w);
        _qq.setFromAxisAngle(XAX, Math.sign(z) * brk);
        _pp.set(0, h / 2, z + Math.sign(z) * brk * 0.06).applyQuaternion(_qq);
        _pp.y += SB;
        _ss.set(1, 1 - w, 1);
        m.setMatrixAt(i, _mm.compose(_pp, _qq, _ss));
        m.setColorAt(i, colFn(w, z, _cc));
      }
      m.instanceMatrix.needsUpdate = true;
      m.instanceColor.needsUpdate = true;
    },
  };
  s.set();
  return s;
}

/** The pan head: crossbar, horns, holder and the strip (crossbar centre at the group origin). */
function makeHead() {
  const M = mats();
  const head = new THREE.Group();
  const bar = box(0.07, 0.06, 1.84, M.pan, 0, 0, 0);
  bar.castShadow = false;
  head.add(bar);
  for (const s of [-1, 1]) {
    const horn = box(0.06, 0.05, 0.34, M.pan, 0, -0.07, s * 1.05);
    horn.rotation.x = s * 0.55;
    horn.castShadow = false;
    head.add(horn);
    const hold = box(0.12, 0.08, 0.05, M.panBase, 0, -0.01, s * 0.86);
    hold.castShadow = false;
    head.add(hold);
  }
  const holder = box(0.2, 0.03, 1.66, M.panBase, 0, 0.03, 0);
  holder.castShadow = false;
  head.add(holder);
  const strip = makeStrip(head);
  return { head, strip };
}

/** A toy electric loco (8 long, nose at +x) with a single-arm pantograph; set(f) raises it 0→1. */
function makeTrain() {
  const M = mats();
  const g = new THREE.Group();
  box(8, 2.1, 2.2, M.body, 0, 1.95, 0, g);
  box(7.8, 0.14, 2.0, M.roof, 0, 3.07, 0, g);
  box(8.04, 0.3, 2.1, M.dark, 0, 0.78, 0, g);
  box(8.03, 0.2, 2.23, M.yellow, 0, 1.42, 0, g);
  box(8.03, 0.06, 2.23, M.white, 0, 1.6, 0, g);
  for (const s of [-1, 1]) {
    box(0.04, 0.62, 1.8, M.glass, s * 4.01, 2.42, 0, g);
    for (const z of [-0.72, 0.72]) {
      const l = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.05, 20), M.lamp);
      l.rotation.z = Math.PI / 2;
      l.position.set(s * 4.03, 1.12, z);
      g.add(l);
    }
    for (const z of [-1.11, 1.11]) box(0.7, 0.5, 0.02, M.glass, s * 3.25, 2.42, z, g);
    box(2.8, 0.45, 1.7, M.dark, s * 2.6, 0.55, 0, g);
    for (const dx of [-0.85, 0.85])
      for (const z of [-0.72, 0.72]) {
        const wh = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.12, 24), M.dark);
        wh.rotation.x = Math.PI / 2;
        wh.position.set(s * 2.6 + dx, 0.66, z);
        g.add(wh);
      }
  }
  // More real detail: side louvres, bogie frames, buffers, handrails, roof gear.
  for (const z of [-1.108, 1.108])
    for (const x of [-2.2, -1.45, -0.7, 0.05, 0.8, 1.55]) {
      const lv = box(0.6, 0.62, 0.02, M.louvre, x, 2.38, z, g);
      lv.castShadow = false;
    }
  for (const s of [-1, 1]) {
    for (const z of [-0.86, 0.86]) {
      const fr = box(2.5, 0.26, 0.06, M.dark, s * 2.6, 0.62, z, g);
      fr.castShadow = false;
      const bf = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.3, 16), M.steel);
      bf.rotation.z = Math.PI / 2;
      bf.position.set(s * 4.17, 0.98, z * 0.85);
      g.add(bf);
      const plate = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.04, 20), M.dark);
      plate.rotation.z = Math.PI / 2;
      plate.position.set(s * 4.33, 0.98, z * 0.85);
      g.add(plate);
    }
    const hr = rod(M.yellow, 0.02, 6);
    place(hr, s * 4.06, 1.3, -0.95, s * 4.06, 1.3, 0.95);
    g.add(hr);
  }
  box(1.2, 0.22, 0.9, M.roof, 2.2, 3.2, 0, g);
  box(0.9, 0.16, 0.7, M.steel, -3.0, 3.18, 0, g);
  // A trailing coach, so it reads as a train.
  const coach = new THREE.Group();
  coach.position.set(-8.5, 0, 0);
  box(8, 2.0, 2.2, M.coach, 0, 1.95, 0, coach);
  box(7.8, 0.14, 2.0, M.roof, 0, 3.02, 0, coach);
  box(8.03, 0.2, 2.23, M.yellow, 0, 1.42, 0, coach);
  box(8.04, 0.3, 2.1, M.dark, 0, 0.78, 0, coach);
  for (const z of [-1.108, 1.108]) for (let i = 0; i < 7; i++) box(0.62, 0.5, 0.02, M.glass, -3.0 + i, 2.35, z, coach);
  for (const s of [-1, 1]) box(2.4, 0.4, 1.7, M.dark, s * 2.6, 0.55, 0, coach);
  g.add(coach);
  // Pantograph: base on insulators, lower arm (two rails), upper arm, head.
  box(1.6, 0.06, 1.0, M.panBase, PANX + 0.25, 3.28, 0, g);
  for (const dx of [-0.6, 0.6])
    for (const z of [-0.4, 0.4]) {
      const ins = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 0.14, 14), M.insul);
      ins.position.set(PANX + 0.25 + dx, 3.19, z);
      g.add(ins);
    }
  const low = [rod(M.pan, 0.032, 10, true), rod(M.pan, 0.032, 10, true)];
  const up = rod(M.pan, 0.026, 10, true);
  const tie = rod(M.pan, 0.011, 6);
  const cross1 = rod(M.pan, 0.02, 8);
  g.add(...low, up, tie, cross1);
  const { head, strip } = makeHead();
  g.add(head);
  const Bx = PANX + 0.95, By = 3.34;
  let raised = -1;
  return {
    group: g,
    head,
    strip,
    raise(f) {
      if (Math.abs(f - raised) < 1e-4) return;
      raised = f;
      const py = lerp(3.55, HEADY, f);
      const kx = PANX - 0.85, ky = lerp(3.42, 3.86, f);
      place(low[0], Bx, By, -0.24, kx, ky, -0.08);
      place(low[1], Bx, By, 0.24, kx, ky, 0.08);
      place(cross1, kx, ky, -0.1, kx, ky, 0.1);
      place(up, kx, ky, 0, PANX, py - 0.02, 0);
      place(tie, Bx - 0.1, By + 0.05, 0, kx + 0.1, ky + 0.02, 0);
      head.position.set(PANX, py, 0);
    },
  };
}

/** Sky, fog and a sun that follows a point (so shadows stay crisp round the action). */
function outdoor(scene, bx = 9) {
  scene.background = sky("#4b9ef5", "#d7edff");
  scene.fog = new THREE.Fog(0xd7edff, 45, 120);
  const L = lights(scene, { sun: [8, 16, 9], target: [0, 2, 0], color: 0xfff3dd, power: 3.0, hemi: [0xe8f4ff, 0x8a8070, 0.95], box: bx, env: 0.7 });
  return (x) => {
    L.sun.position.set(x + 7, 16, 9);
    L.sun.target.position.set(x, 2, 0);
    L.sun.target.updateMatrixWorld();
  };
}

/**
 * The whole railway: ground, ballast, sleepers, rails, poles i ∈ [from, to] with cantilevers, the
 * messenger + droppers + contact wire, steady arms, optionally the loco. setPole(i → z) then apply().
 */
function world(scene, { from = -3, to = 16, train = true } = {}) {
  const M = mats();
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(420, 420), M.grass);
  ground.rotation.x = -Math.PI / 2;
  ground.position.set(60, 0, 0);
  ground.receiveShadow = true;
  scene.add(ground);
  const LEN = X1 - X0, XC = (X0 + X1) / 2;
  const ballast = box(LEN, 0.16, 3.6, M.ballast, XC, 0.08, 0, scene);
  ballast.castShadow = false;
  const nSl = Math.floor(LEN / 0.6);
  const sleepers = new THREE.InstancedMesh(new THREE.BoxGeometry(0.26, 0.08, 2.5), M.sleeper, nSl);
  sleepers.receiveShadow = true;
  sleepers.frustumCulled = false;
  scene.add(sleepers);
  const sleeperX = (i) => X0 + 0.3 + i * 0.6;
  const setSleepers = (upto = Infinity, pop = 1) => {
    for (let i = 0; i < nSl; i++) {
      const x = sleeperX(i);
      const s = x < upto ? 1 : clamp01(1 - (x - upto) / 3) * pop;
      _pp.set(x, 0.2, 0);
      _ss.set(1, Math.max(0.001, s), Math.max(0.001, s));
      sleepers.setMatrixAt(i, _mm.compose(_pp, _qq.identity(), _ss));
    }
    sleepers.instanceMatrix.needsUpdate = true;
  };
  setSleepers();
  const rails = [-0.72, 0.72].map((z) => {
    const r = box(LEN, 0.12, 0.09, M.rail, XC, 0.3, z, scene);
    r.castShadow = false;
    return r;
  });

  // Poles: mast, foundation, bracket out over the track, a diagonal stay, insulators.
  const poles = [];
  const mastGeo = new THREE.CylinderGeometry(0.12, 0.14, 6.1, 20);
  const discGeo = new THREE.CylinderGeometry(0.1, 0.1, 0.04, 16);
  for (let i = from; i <= to; i++) {
    const x = i * SPAN;
    const g = new THREE.Group();
    g.position.set(x, 0, PZ);
    box(0.6, 0.36, 0.6, M.concrete, 0, 0.18, 0, g);
    const mast = new THREE.Mesh(mastGeo, M.pole);
    mast.position.y = 3.05;
    mast.castShadow = true;
    g.add(mast);
    const br = box(0.08, 0.08, 3.7, M.steel, 0, MY + 0.05, 1.85, g);
    br.castShadow = true;
    const stay = rod(M.steel, 0.03, 8, true);
    place(stay, 0, 5.98, 0, 0, MY + 0.08, 2.9);
    g.add(stay);
    for (let j = 0; j < 4; j++) {
      const d = new THREE.Mesh(discGeo, M.insul);
      d.rotation.x = Math.PI / 2;
      d.position.set(0, MY + 0.05, 0.38 + j * 0.07);
      g.add(d);
    }
    scene.add(g);
    // Steady arm (hidden until shown): a drop tube from the bracket and an arm out to the wire.
    const drop = rod(M.arm, 0.03, 8, true);
    const arm = rod(M.arm, 0.028, 8, true);
    const clamp = new THREE.Mesh(new THREE.SphereGeometry(0.06, 14, 10), M.arm);
    scene.add(drop, arm, clamp);
    poles.push({ i, x, g, drop, arm, clamp, z: 0 });
  }
  const pole = (i) => poles[Math.max(0, Math.min(poles.length - 1, i - from))];

  // Wires per span: messenger (6 pieces, sagging), 4 droppers, 1 contact wire.
  const spans = [];
  for (let i = from; i < to; i++) {
    const msg = Array.from({ length: 6 }, () => rod(M.msg, 0.022, 6));
    const drops = Array.from({ length: 4 }, () => rod(M.msg, 0.009, 5));
    const cw = rod(M.wire, WR, 10, true);
    scene.add(...msg, ...drops, cw);
    spans.push({ i, msg, drops, cw });
  }
  const zAt = (x) => {
    const i = Math.floor(x / SPAN), u = x / SPAN - i;
    return lerp(pole(i).z, pole(i + 1).z, u);
  };
  const msgY = (u) => MY - SAG * 4 * u * (1 - u);

  const tr = train ? makeTrain() : null;
  if (tr) scene.add(tr.group);
  const dot = new THREE.Mesh(new THREE.SphereGeometry(0.055, 20, 14), M.dot);
  dot.visible = false;
  scene.add(dot);

  return {
    poles, spans, ballast, sleepers, setSleepers, rails, train: tr, dot, zAt, pole,
    /** Stagger per pole: fn(i) → z (world). */
    setPole(fn) {
      for (const p of poles) p.z = fn(p.i);
    },
    /** Update every wire and steady arm; `reveal` hides wire spans past x, `armA` pops the arms. */
    apply(reveal = Infinity, armA = 0) {
      for (const s of spans) {
        const xa = s.i * SPAN, za = pole(s.i).z, zb = pole(s.i + 1).z;
        const vis = xa + SPAN <= reveal + 1e-6 ? 1 : clamp01((reveal - xa) / SPAN);
        const show = vis > 0.001;
        for (let j = 0; j < 6; j++) {
          const u0 = (j / 6) * vis, u1 = ((j + 1) / 6) * vis;
          s.msg[j].visible = show;
          if (show) place(s.msg[j], xa + u0 * SPAN, msgY(u0), lerp(za, zb, u0), xa + u1 * SPAN, msgY(u1), lerp(za, zb, u1));
        }
        s.cw.visible = show;
        if (show) place(s.cw, xa, WY, za, xa + vis * SPAN, WY, lerp(za, zb, vis));
        for (let j = 0; j < 4; j++) {
          const u = (j + 1) / 5;
          s.drops[j].visible = u < vis;
          if (u < vis) place(s.drops[j], xa + u * SPAN, msgY(u), lerp(za, zb, u), xa + u * SPAN, WY, lerp(za, zb, u));
        }
      }
      for (const p of poles) {
        const a = typeof armA === "function" ? armA(p.i) : armA;
        const on = a > 0.003 && p.x <= reveal + 0.01;
        p.drop.visible = p.arm.visible = p.clamp.visible = on;
        if (!on) continue;
        const zd = sgn(p.i) * STG - 0.7;
        const yb = lerp(MY + 0.05, 4.62, ease(a));
        place(p.drop, p.x, MY + 0.05, zd, p.x, yb, zd);
        place(p.arm, p.x, yb, zd, p.x, lerp(yb, WY + 0.03, a), lerp(zd, p.z, a));
        p.clamp.position.set(p.x, WY + 0.03, p.z);
        p.clamp.scale.setScalar(Math.max(0.001, a));
      }
    },
    /** Put the loco so its pan head is at world x = hx; the dot sits where the wire touches the strip. */
    setTrain(hx, raise = 1, dotA = 1) {
      if (!tr) return;
      tr.group.position.set(hx - PANX, 0, 0);
      tr.raise(raise);
      const z = zAt(hx);
      dot.visible = dotA > 0.01 && raise > 0.98;
      dot.position.set(hx, WY - WR + 0.005, z);
      dot.scale.setScalar(Math.max(0.001, dotA));
    },
  };
}
const zig = (f = 1) => (i) => sgn(i) * STG * f;

/** Red ring (+ arrow) round a screen point. */
function ring(X, p, r, a, tt, arrowFrom = "lr") {
  if (a < 0.003) return;
  X.save();
  X.globalAlpha = a;
  X.lineWidth = 13;
  X.strokeStyle = "#ff2d20";
  X.shadowColor = "rgba(0,0,0,.35)";
  X.shadowBlur = 12;
  X.beginPath();
  X.arc(p.x, p.y, r * (0.7 + 0.3 * ease(a)) * (1 + 0.05 * Math.sin(tt * 7)), 0, Math.PI * 2);
  X.stroke();
  X.restore();
  if (arrowFrom === "lr") arrow(X, p.x + r + 150, p.y + r + 120, Math.atan2(-1, -1.2), 170, a, "#ff2d20", 30);
  else arrow(X, p.x - r - 150, p.y - r - 120, Math.atan2(1, 1.2), 170, a, "#ff2d20", 30);
}
/** A yellow line traced over the contact wire from x0 to `reach` (pole by pole), to show the zigzag. */
function traceZig(X, w, x0, x1, reach, a, width = 12) {
  if (a < 0.003) return;
  X.save();
  X.globalAlpha = a * 0.9;
  X.lineCap = X.lineJoin = "round";
  X.strokeStyle = "#ffd23c";
  X.lineWidth = width;
  X.shadowColor = "rgba(0,0,0,.35)";
  X.shadowBlur = 8;
  X.beginPath();
  let first = true;
  for (let xx = x0; xx <= x1 + 1e-6; xx += SPAN) {
    const x = Math.min(xx, reach);
    const p = screen(new V3(x, WY, w.zAt(x)));
    first ? X.moveTo(p.x, p.y) : X.lineTo(p.x, p.y);
    first = false;
    if (x >= reach) break;
  }
  X.stroke();
  X.restore();
}
/** Big outlined text (numbers in "Pop", Tamil in "Head"). */
function bigText(X, text, x, y, size, a, font = "Pop", fill = "#ffffff", ink = "#14213d") {
  if (a < 0.003) return;
  X.save();
  X.globalAlpha = Math.min(1, a * 1.4);
  X.textAlign = "center";
  X.font = `${size}px "${font}"`;
  X.lineJoin = "round";
  X.lineWidth = size * 0.16;
  X.strokeStyle = ink;
  X.strokeText(text, x, y);
  X.fillStyle = fill;
  X.fillText(text, x, y);
  X.restore();
}

// ───────────── hook + outro: behind and above the moving train, the zigzag running ahead ─────────────
function hero(c, tl, mode) {
  const scene = new THREE.Scene();
  const sun = outdoor(scene, 9);
  const w = world(scene, { from: -3, to: 22 });
  w.setPole(zig(1));
  w.apply(Infinity, 1);
  const v = 3.2;
  const t0 = c.s(0);
  const hx = (t) => 1.5 + v * (t - t0);
  const A = { p: [-9.2, 9.6, 3.4], l: [3.2, 3.9, -0.3] }, B = { p: [-6.6, 8.1, 2.6], l: [3.0, 4.0, -0.2] };
  const tA = mode === "end" ? c.s(0) - 0.15 : 0, tB = c.e(0) + 0.3;
  const o = new V3();
  return {
    scene,
    update(t) {
      const x = hx(t);
      w.setTrain(x, 1, 1);
      sun(x);
      o.set(x, 0, 0);
      camLerp(o, A, B, k(t, tA, tB), 40);
      const ra = win(t, c.s(0) + 0.35, c.e(0) + 0.8, 0.2, 0.3);
      if (ra < 0.003) return;
      const P = w.dot.position.clone();
      ui.draw.push((X, tt) => {
        const p = screen(P);
        ring(X, p, 62, ra, tt);
        sparkles(X, p.x, p.y, 95, ra, tt, 6, 21);
      });
    },
  };
}

// ───────────── 2-3. Lay the track, put up poles, string a straight wire ─────────────
function track(c) {
  const scene = new THREE.Scene();
  const sun = outdoor(scene, 14);
  sun(6);
  const w = world(scene, { from: -3, to: 14, train: false });
  w.setPole(() => 0);
  const tB0 = at(c, 0, 0.1), tB1 = at(c, 0, 0.35); // ballast
  const tS0 = at(c, 0, 0.3), tS1 = at(c, 0, 0.95); // sleepers run out
  const tR0 = at(c, 1, 0.0), tR1 = at(c, 1, 0.18); // rails drop in
  const tP0 = at(c, 1, 0.16), tP1 = at(c, 1, 0.42); // poles pop
  const tW0 = at(c, 1, 0.4), tW1 = at(c, 1, 0.66); // wire strung
  const tOk = at(c, 1, 0.72);
  const keys = [
    { t: c.s(0) - 0.4, p: [-10, 9.5, 13.5], l: [6, 0.6, -0.5] },
    { t: c.e(0), p: [-9, 8.6, 12.5], l: [6.5, 1.6, -0.6] },
    { t: c.e(1) + 0.5, p: [-7.5, 7.4, 10.5], l: [7.5, 3.1, -0.8] },
  ];
  const kk = (t) => {
    // piecewise eased camera between the keys
    if (t <= keys[1].t) return [keys[0], keys[1], k(t, keys[0].t, keys[1].t)];
    return [keys[1], keys[2], k(t, keys[1].t, keys[2].t)];
  };
  return {
    scene,
    update(t) {
      const [A, B, f] = kk(t);
      camLerp(new V3(), A, B, f, 38);
      // Line 2: gravel bed rises, sleepers run out along the track.
      const b = k(t, tB0, tB1);
      w.ballast.scale.y = Math.max(0.001, b);
      w.ballast.position.y = 0.08 * b;
      w.ballast.visible = b > 0.001;
      w.setSleepers(lerp(-20, 90, k(t, tS0, tS1)), 1);
      // Line 3: rails drop in, poles pop up one by one, the wire runs out straight.
      const r = k(t, tR0, tR1);
      w.rails.forEach((m) => {
        m.visible = r > 0.001;
        m.position.y = 0.3 + (1 - r) * 2.5;
      });
      for (const p of w.poles) {
        const d = clamp01((p.i + 3) / 14);
        const s = k(t, lerp(tP0, tP1 - 0.3, d), lerp(tP0, tP1 - 0.3, d) + 0.35);
        p.g.visible = s > 0.001;
        p.g.scale.set(1, Math.max(0.001, s * (1 + 0.12 * Math.sin(s * Math.PI))), 1);
      }
      w.apply(lerp(-18, 84, k(t, tW0, tW1)), 0);
      ui.label("rail", "தண்டவாளம்", new V3(1.5, 0.36, 0.72), win(t, tR1, at(c, 1, 0.4), 0.25, 0.2));
      ui.label("pole", "கம்பம்", new V3(6, 5.9, PZ), win(t, tP1 - 0.2, at(c, 1, 0.62), 0.25, 0.2), "cool");
      ui.label("wire", "கரண்ட் கம்பி", new V3(9, WY, 0), win(t, tW1 - 0.3, c.e(1) + 0.4, 0.25, 0.2), "hot");
      ui.draw.push((X) => tick(X, 540, 420, 130, win(t, tOk, c.e(1) + 0.4, 0.15, 0.2)));
      ui.draw.push((X) => bigText(X, "நேரா", 540, 600, 84, win(t, tOk, c.e(1) + 0.4, 0.2, 0.2), "Head", "#ffd23c"));
    },
  };
}

// ───────────── 4-5. The loco rolls in, the pantograph rises; close on the strip ─────────────
function panto(c) {
  const scene = new THREE.Scene();
  const sun = outdoor(scene, 8);
  sun(3);
  const w = world(scene, { from: -4, to: 12 });
  w.setPole(() => 0);
  w.apply(Infinity, 0);
  const HX = 3.0;
  const tArr = at(c, 0, 0.3), tUp0 = at(c, 0, 0.32), tUp1 = at(c, 0, 0.55), tName = at(c, 0, 0.6);
  const keys = [
    { t: c.s(0) - 0.4, p: [10.5, 4.2, 11.5], l: [2.0, 3.0, 0] },
    { t: c.e(0), p: [9.2, 4.9, 9.6], l: [2.4, 3.5, 0] },
    { t: at(c, 1, 0.45), p: [5.6, 5.5, 2.9], l: [3.0, 4.15, 0] },
    { t: c.e(1) + 0.4, p: [5.2, 5.45, 2.6], l: [3.0, 4.2, 0] },
  ];
  const spark = sprites(scene, 8, { color: 0xffd04a });
  return {
    scene,
    update(t) {
      let i = 0;
      while (i < keys.length - 2 && t > keys[i + 1].t) i++;
      camLerp(new V3(), keys[i], keys[i + 1], k(t, keys[i].t, keys[i + 1].t), 38);
      const hx = lerp(-16, HX, k(t, c.s(0) - 0.6, tArr));
      const up = k(t, tUp0, tUp1);
      w.setTrain(hx, up, k(t, tUp1, tUp1 + 0.25));
      // A few sparks the moment it touches.
      const sp = win(t, tUp1 - 0.02, tUp1 + 0.5, 0.05, 0.3);
      spark.forEach((s, j) => {
        const u = fract(t * 2.5 + hash(j, 4));
        setSprite(s, hx + (hash(j, 5) - 0.5) * 0.3, WY - 0.02 + u * 0.25, (hash(j, 6) - 0.5) * 0.3, 0.08 * (1 - u) + 0.03, sp * (1 - u));
      });
      ui.draw.push((X) => nameTag(X, "பேண்டோகிராஃப்", 540, 420, win(t, tName, c.e(0) + 0.3, 0.2, 0.2)));
      if (t < c.e(0) + 0.3) {
        const head = new V3(HX, HEADY, 0);
        const a = win(t, tName, c.e(0) + 0.3, 0.2, 0.2);
        ui.draw.push((X) => {
          const p = screen(head);
          arrow(X, 540, 520, Math.atan2(p.y - 520, p.x - 540), Math.max(60, Math.hypot(p.x - 540, p.y - 520) - 90), a, "#ff9f1c", 26);
        });
      }
      // Line 5: the strip, the wire, the contact point.
      ui.label("strip", "பட்டை", new V3(HX, WY - 0.02, 0.6), win(t, at(c, 1, 0.15), c.e(1) + 0.4, 0.25, 0.2), "cool");
      ui.label("cw", "கம்பி", new V3(HX + 1.6, WY + 0.03, 0), win(t, at(c, 1, 0.5), c.e(1) + 0.4, 0.25, 0.2), "hot");
      const P = w.dot.position.clone();
      const ra = win(t, at(c, 1, 0.55), c.e(1) + 0.4, 0.2, 0.2);
      ui.draw.push((X, tt) => {
        const p = screen(P);
        ring(X, p, 48, ra, tt, "ul");
      });
    },
  };
}

// ───────────── 6-8. Straight wire: always the middle → a groove → the strip snaps, the train stops ─────────────
function groove(c) {
  const scene = new THREE.Scene();
  const sun = outdoor(scene, 7);
  const w = world(scene, { from: -4, to: 20 });
  w.setPole(() => 0);
  w.apply(Infinity, 0);
  const v = 8;
  const tB = at(c, 2, 0.22); // the snap
  const T = 1.5; // braking time
  const x0 = (t) => -4 + v * (t - c.s(0) + 0.6);
  const xb = x0(tB);
  const hx = (t) => {
    if (t < tB) return x0(t);
    const u = Math.min(t - tB, T);
    return xb + v * (u - (u * u) / (2 * T));
  };
  const tG0 = at(c, 1, 0.1), tG1 = at(c, 1, 0.85);
  const spark = sprites(scene, 12, { color: 0xffc23a });
  const A = { p: [-5.0, 6.15, 1.3], l: [0.4, 4.15, 0] };
  const B = { p: [-4.3, 5.75, 1.0], l: [0.4, 4.1, 0] };
  const o = new V3();
  return {
    scene,
    update(t) {
      const x = hx(t);
      const brk = 0.42 * k(t, tB, tB + 0.3);
      const drop = k(t, tB + 0.05, tB + 0.5);
      sun(x);
      w.setTrain(x, 1 - 0.12 * drop, 1 - drop);
      const G = 0.82 * k(t, tG0, tG1);
      w.train.strip.set(grooveWear(G), carbonCol(0.8), brk);
      o.set(x, 0, 0);
      camLerp(o, A, B, k(t, c.s(0) - 0.4, c.e(2) + 0.4), 38);
      // Line 6: a ring on the middle, "always here".
      const a6 = win(t, at(c, 0, 0.3), c.e(0) + 0.2, 0.25, 0.2);
      ui.draw.push((X, tt) => {
        const p = screen(new V3(x, WY - WR, 0));
        if (a6 > 0.003) ring(X, p, 50, a6, tt, "ul");
      });
      ui.label("mid", "எப்பவும் நடுவுல", new V3(x, WY + 0.06, 0), a6, "hot");
      // Line 7: fast-forward, the groove deepens (heat-red middle).
      const a7 = win(t, c.s(1), c.e(1) + 0.2, 0.25, 0.2);
      ui.draw.push((X) => {
        if (a7 < 0.003) return;
        X.save();
        X.globalAlpha = a7;
        X.fillStyle = "#ffffff";
        X.strokeStyle = "#14213d";
        X.lineWidth = 10;
        X.lineJoin = "round";
        for (const dx of [-55, 25]) {
          X.beginPath();
          X.moveTo(500 + dx, 360);
          X.lineTo(570 + dx, 410);
          X.lineTo(500 + dx, 460);
          X.closePath();
          X.stroke();
          X.fill();
        }
        X.restore();
      });
      ui.label("gr", "பள்ளம்", new V3(x, WY - 0.06, 0.05), win(t, at(c, 1, 0.55), c.e(1) + 0.2, 0.25, 0.2), "hot");
      // Line 8: snap, sparks, current cut, the train stops.
      const sp = win(t, tB - 0.02, tB + 0.6, 0.05, 0.35);
      spark.forEach((s, j) => {
        const u = fract((t - tB) * 1.8 + hash(j, 7));
        setSprite(s, x + (hash(j, 8) - 0.5) * 0.25, WY - 0.05 + u * 0.4, (hash(j, 9) - 0.5) * 0.35, 0.09 * (1 - u) + 0.03, sp * (1 - u));
      });
      ui.draw.push((X) => cross(X, 540, 420, 160, win(t, tB + 0.1, c.e(2) + 0.5, 0.15, 0.2)));
      ui.label("cut", "கரண்ட் கட்!", new V3(x, WY + 0.15, -0.3), win(t, tB + 0.25, c.e(2) + 0.5, 0.25, 0.2), "hot");
    },
  };
}

// ───────────── 9-10. Steady arms at each pole pull the wire: left, right, left ─────────────
function arms(c) {
  const scene = new THREE.Scene();
  const sun = outdoor(scene, 12);
  sun(8);
  const w = world(scene, { from: -3, to: 16, train: false });
  const tA0 = at(c, 0, 0.12), tA1 = at(c, 0, 0.42);
  const win9 = [at(c, 0, 0.5), at(c, 0, 0.88)];
  const win10a = [at(c, 1, 0.05), at(c, 1, 0.4)];
  const win10b = [at(c, 1, 0.5), at(c, 1, 0.8)];
  const win10c = [at(c, 1, 0.78), c.e(1)];
  const fp = (i, t) => (i <= 0 ? k(t, ...win9) : i === 1 ? k(t, ...win10a) : i === 2 ? k(t, ...win10b) : k(t, ...win10c));
  const keys = [
    { t: c.s(0) - 0.4, p: [-8.2, 8.4, 3.9], l: [8.5, 3.9, -0.7] },
    { t: c.e(1) + 0.5, p: [-6.0, 7.8, 3.2], l: [10, 4.0, -0.6] },
  ];
  return {
    scene,
    update(t) {
      camLerp(new V3(), keys[0], keys[1], k(t, keys[0].t, keys[1].t), 40);
      w.setPole((i) => sgn(i) * STG * fp(i, t));
      const aA = k(t, tA0, tA1);
      w.apply(Infinity, aA);
      ui.label("arm", "குட்டி கை", new V3(0, 4.8, -0.9), win(t, tA1 - 0.1, at(c, 0, 0.75), 0.25, 0.2), "cool");
      // Pull arrows at each pole as it moves.
      const marks = [
        [0, win9, "இடது", -1],
        [6, win10a, "வலது", 1],
        [12, win10b, "இடது", -1],
      ];
      for (const [x, [a0, a1], txt, s] of marks) {
        const a = win(t, a0 - 0.1, a1 + 0.5, 0.2, 0.25);
        if (a < 0.003) continue;
        const z = w.pole(x / SPAN).z;
        const P = new V3(x, WY, z), Q = new V3(x, WY, z + s * 0.8);
        ui.draw.push((X) => {
          const p = screen(P), q = screen(Q);
          arrow(X, p.x, p.y + 10, Math.atan2(q.y - p.y, q.x - p.x), 150, a, "#ff9f1c", 26);
        });
        ui.label("p" + x, txt, new V3(x, WY + 0.05, z), a, s < 0 ? "" : "good");
      }
    },
  };
}

// ───────────── 11. From above: the zigzag ─────────────
function top(c) {
  const scene = new THREE.Scene();
  const sun = outdoor(scene, 14);
  const w = world(scene, { from: -4, to: 14 });
  w.setPole(zig(1));
  w.apply(Infinity, 1);
  const hx = (t) => 1 + 2.2 * (t - c.s(0));
  const tL = at(c, 0, 0.35);
  return {
    scene,
    update(t) {
      const x = hx(t);
      w.setTrain(x, 1, 1);
      sun(x + 4);
      const f = k(t, c.s(0) - 0.4, c.e(0) + 0.4);
      const cx = lerp(5.5, 7.5, f);
      cam(new V3(cx - 3.2, lerp(17.5, 16.5, f), 0), new V3(cx + 1.2, 0, 0), 46);
      // Trace the zigzag in yellow, and a dashed centre line.
      const a = win(t, tL, c.e(0) + 0.5, 0.35, 0.2);
      if (a > 0.003)
        ui.draw.push((X) => {
          X.save();
          X.globalAlpha = a * 0.9;
          X.lineCap = X.lineJoin = "round";
          X.setLineDash([22, 18]);
          X.strokeStyle = "#ffffff";
          X.lineWidth = 7;
          X.beginPath();
          for (let i = -2; i <= 4; i++) {
            const p = screen(new V3(i * SPAN, WY, 0));
            i === -2 ? X.moveTo(p.x, p.y) : X.lineTo(p.x, p.y);
          }
          X.stroke();
          X.setLineDash([]);
          X.strokeStyle = "#ffd23c";
          X.lineWidth = 12;
          X.shadowColor = "rgba(0,0,0,.35)";
          X.shadowBlur = 8;
          X.beginPath();
          const reach = lerp(-12, 24, k(t, tL, tL + 1.0));
          for (let i = -2; i <= 4; i++) {
            const xx = Math.min(i * SPAN, reach);
            const p = screen(new V3(xx, WY, w.zAt(xx)));
            i === -2 ? X.moveTo(p.x, p.y) : X.lineTo(p.x, p.y);
            if (xx >= reach) break;
          }
          X.stroke();
          X.restore();
        });
      ui.label("zz", "ஜிக்ஜாக்", new V3(12, WY, w.zAt(12)), win(t, tL + 0.5, c.e(0) + 0.5, 0.25, 0.2), "good");
    },
  };
}

// ───────────── 12. Riding behind the pan: the contact point sweeps like a wiper ─────────────
function wiper(c) {
  const scene = new THREE.Scene();
  const sun = outdoor(scene, 7);
  const w = world(scene, { from: -3, to: 18 });
  w.setPole(zig(1));
  w.apply(Infinity, 1);
  const v = 6.2;
  const hx = (t) => 2 + v * (t - c.s(0) + 0.5);
  const A = { p: [-5.3, 6.25, 0.0], l: [0.4, 4.1, 0] };
  const B = { p: [-4.6, 5.95, 0.0], l: [0.4, 4.12, 0] };
  const o = new V3();
  return {
    scene,
    update(t) {
      const x = hx(t);
      w.setTrain(x, 1, 1);
      sun(x);
      o.set(x, 0, 0);
      camLerp(o, A, B, k(t, c.s(0) - 0.4, c.e(0) + 0.4), 38);
      // A fading trail of where the wire touched the strip lately.
      const a = win(t, c.s(0) + 0.2, c.e(0) + 0.6, 0.3, 0.2);
      const pts = [];
      for (let j = 0; j < 14; j++) pts.push(new V3(x, WY - WR + 0.01, w.zAt(hx(t - j * 0.07))));
      ui.draw.push((X) => {
        if (a < 0.003) return;
        X.save();
        pts.forEach((P, j) => {
          const p = screen(P);
          X.globalAlpha = a * (1 - j / 14) * 0.85;
          X.fillStyle = "#ffd23c";
          X.beginPath();
          X.arc(p.x, p.y, 16 * (1 - j / 18), 0, 7);
          X.fill();
        });
        X.restore();
        // Double arrow over the strip, end to end.
        const l = screen(new V3(x, WY + 0.32, -STG)), r = screen(new V3(x, WY + 0.32, STG));
        const aw = win(t, at(c, 0, 0.35), c.e(0) + 0.6, 0.3, 0.2);
        const mx = (l.x + r.x) / 2, my = (l.y + r.y) / 2, half = Math.abs(r.x - l.x) / 2;
        arrow(X, mx, my, 0, half, aw, "#ffffff", 22);
        arrow(X, mx, my, Math.PI, half, aw, "#ffffff", 22);
      });
      ui.label("wp", "வைப்பர் மாதிரி!", new V3(x, WY + 0.55, 0), win(t, at(c, 0, 0.7), c.e(0) + 0.6, 0.25, 0.2), "good");
    },
  };
}

// ───────────── 13-14. Wear map: straight wire (one red groove) vs zigzag (even) ─────────────
function wear(c) {
  const M = mats();
  const scene = new THREE.Scene();
  scene.background = sky("#5aa8f6", "#e3f2ff");
  lights(scene, { sun: [-3, 4, 2.5], target: [0, 0, 0], color: 0xffffff, power: 1.9, hemi: [0xffffff, 0x8a93a6, 0.8], box: 2.5, env: 0.5 });
  // Two pan heads seen from above at an angle: far = straight wire, near = zigzag wire.
  // Each head is stretched along x so the strip's top face (the heat map) reads clearly.
  const XT = 0.8, XB = -0.8;
  const mk = (x) => {
    const h = makeHead();
    h.head.position.set(x, 0, 0);
    h.head.scale.x = 2.6;
    scene.add(h.head);
    for (const s of [-1, 1]) {
      const st = rod(M.pan, 0.03, 10);
      place(st, x, -0.03, s * 0.5, x + 0.15, -1.1, s * 0.15);
      scene.add(st);
    }
    return h;
  };
  const Ht = mk(XT), Hb = mk(XB);
  const dotT = new THREE.Mesh(new THREE.SphereGeometry(0.06, 20, 14), M.dot), dotB = dotT.clone();
  scene.add(dotT, dotB);
  const tBrk = at(c, 1, 0.25);
  return {
    scene,
    update(t) {
      cam(new V3(-5.6, 5.0, 0.0), new V3(0.05, -0.15, 0), 38);
      // Far: the straight wire's groove (already worn), snaps on line 14.
      const brk = 0.3 * k(t, tBrk, tBrk + 0.3);
      Ht.strip.set(grooveWear(0.82), heatCol(0.82), brk);
      dotT.visible = brk < 0.01;
      dotT.position.set(XT, SB + SH * (1 - 0.82) + 0.01, 0);
      // Near: the zigzag sweeps the dot across and the wear builds evenly.
      const g = k(t, c.s(0) + 0.1, at(c, 0, 0.9));
      Hb.strip.set(evenWear(0.3 * g), heatCol(0.82), 0);
      const sweep = fract((t - c.s(0)) * 0.9);
      const z = STG * (sweep < 0.5 ? -1 + 4 * sweep : 3 - 4 * sweep);
      dotB.position.set(XB, SB + SH * (1 - 0.3 * g) + 0.01, z);
      const a = win(t, c.s(0) - 0.3, c.e(1) + 0.5, 0.25, 0.2);
      ui.label("st", "நேர் கம்பி", new V3(XT, 0.15, 0.62), a, "hot");
      ui.label("zz", "ஜிக்ஜாக் கம்பி", new V3(XB, 0.15, 0.62), a, "good");
      const pT = screen(new V3(XT, 0.1, -STRIP - 0.2)), pB = screen(new V3(XB, 0.1, -STRIP - 0.2));
      const pN = screen(new V3(XB, -0.2, 0));
      const aEven = win(t, at(c, 0, 0.55), c.e(0) + 0.15, 0.25, 0.15);
      const aLong = win(t, at(c, 1, 0.4), c.e(1) + 0.5, 0.25, 0.2);
      ui.draw.push((X) => {
        cross(X, Math.max(130, pT.x - 40), pT.y - 30, 110, win(t, tBrk + 0.15, c.e(1) + 0.5, 0.15, 0.2));
        tick(X, Math.max(130, pB.x - 40), pB.y - 30, 110, win(t, at(c, 1, 0.3), c.e(1) + 0.5, 0.15, 0.2));
        // Heat legend at the top: what the colours mean.
        if (a > 0.003) {
          X.save();
          X.globalAlpha = a;
          const gr = X.createLinearGradient(240, 0, 840, 0);
          HEAT.forEach(([s, [r, g2, b]]) => gr.addColorStop(s, `rgb(${(r * 255) | 0},${(g2 * 255) | 0},${(b * 255) | 0})`));
          X.fillStyle = "#14213d";
          X.beginPath();
          X.roundRect(232, 392, 616, 50, 25);
          X.fill();
          X.fillStyle = gr;
          X.beginPath();
          X.roundRect(240, 400, 600, 34, 17);
          X.fill();
          X.restore();
          bigText(X, "தேய்மானம்", 540, 360, 70, a, "Head", "#ffffff");
          bigText(X, "குறைவு", 290, 505, 44, a, "Head", "#ffffff");
          bigText(X, "அதிகம்", 790, 505, 44, a, "Head", "#ffffff");
        }
        const y = Math.min(1380, pN.y + 210);
        bigText(X, "சமமா தேயுது", 540, y, 66, aEven, "Head", "#7dff9a");
        bigText(X, "ரொம்ப நாள் தாங்கும்", 540, y, 66, aLong, "Head", "#7dff9a");
      });
    },
  };
}

// ───────────── 15-16. The name and the numbers: front view at a pole ─────────────
function stagger(c) {
  const scene = new THREE.Scene();
  const sun = outdoor(scene, 7);
  sun(0);
  const w = world(scene, { from: -4, to: 12 });
  const tName = at(c, 0, 0.3);
  const t200 = at(c, 1, 0.12), tCurve0 = at(c, 1, 0.55), tCurve1 = at(c, 1, 0.75);
  const keys = [
    { t: c.s(0) - 0.4, p: [6.4, 6.6, 1.2], l: [0, 4.0, -0.15] },
    { t: c.e(1) + 0.4, p: [5.6, 6.2, 0.5], l: [0, 4.05, -0.2] },
  ];
  return {
    scene,
    update(t) {
      camLerp(new V3(), keys[0], keys[1], k(t, keys[0].t, keys[1].t), 38);
      const cv = k(t, tCurve0, tCurve1);
      w.setPole((i) => sgn(i) * STG * (i === 0 ? 1 + 0.5 * cv : 1));
      w.apply(Infinity, 1);
      w.setTrain(0, 1, 1);
      ui.draw.push((X) => nameTag(X, "ஸ்டேக்கர்", 540, 420, win(t, tName, c.e(0) + 0.35, 0.2, 0.2)));
      // Centre line and the offset, measured.
      const z = w.pole(0).z;
      const a = win(t, c.s(0) + 0.2, c.e(1) + 0.4, 0.3, 0.2);
      const a2 = win(t, t200, c.e(1) + 0.4, 0.25, 0.2);
      const C0 = new V3(0, WY - 0.03, 0), C1 = new V3(0, WY + 0.75, 0);
      const D0 = new V3(0, WY + 0.4, 0), D1 = new V3(0, WY + 0.4, z);
      const G1 = new V3(0, WY + 0.4, -z);
      const ghost = win(t, t200 + 0.3, tCurve0, 0.3, 0.25);
      ui.draw.push((X) => {
        if (a < 0.003) return;
        const c0 = screen(C0), c1 = screen(C1), d0 = screen(D0), d1 = screen(D1), g1 = screen(G1);
        X.save();
        X.globalAlpha = a;
        X.setLineDash([18, 14]);
        X.strokeStyle = "#ffffff";
        X.lineWidth = 7;
        X.shadowColor = "rgba(0,0,0,.4)";
        X.shadowBlur = 8;
        X.beginPath();
        X.moveTo(c0.x, c0.y);
        X.lineTo(c1.x, c1.y);
        X.stroke();
        X.setLineDash([]);
        X.restore();
        const len = Math.hypot(d1.x - d0.x, d1.y - d0.y);
        const ang = Math.atan2(d1.y - d0.y, d1.x - d0.x);
        arrow(X, d0.x, d0.y, ang, len, a2, "#ffd23c", 16);
        // the other side too (faint): it alternates
        if (ghost > 0.003) {
          X.save();
          X.globalAlpha = ghost * 0.6;
          arrow(X, d0.x, d0.y, Math.atan2(g1.y - d0.y, g1.x - d0.x), Math.hypot(g1.x - d0.x, g1.y - d0.y), 1, "#ffffff", 14);
          X.restore();
        }
        const mx = (d0.x + d1.x) / 2, my = Math.min(d0.y, d1.y) - 40;
        const s200 = a2 * (1 - k(t, tCurve0, tCurve0 + 0.2));
        const s300 = a2 * k(t, tCurve0 + 0.1, tCurve0 + 0.35);
        bigText(X, "200 mm", mx, my, 78, s200, "Pop", "#ffd23c");
        bigText(X, "300 mm", mx, my, 78, s300, "Pop", "#ff8a3d");
        bigText(X, "நேர் பாதை", 540, 340, 70, s200, "Head", "#ffffff");
        bigText(X, "வளைவு", 540, 340, 70, s300, "Head", "#ffffff");
        // A little curve icon for "on curves".
        if (s300 > 0.003) {
          X.save();
          X.globalAlpha = s300;
          X.lineCap = "round";
          X.strokeStyle = "#14213d";
          X.lineWidth = 26;
          X.beginPath();
          X.arc(540, 545, 120, Math.PI * 1.15, Math.PI * 1.85);
          X.stroke();
          X.strokeStyle = "#ffd23c";
          X.lineWidth = 14;
          X.stroke();
          X.restore();
        }
      });
    },
  };
}

// ───────────── 17. Look up: low beside the track as the train runs under the zigzag ─────────────
function ride(c) {
  const scene = new THREE.Scene();
  const sun = outdoor(scene, 10);
  const w = world(scene, { from: -3, to: 14 });
  w.setPole(zig(1));
  w.apply(Infinity, 1);
  // Standing beside the track ahead of the train, looking back along the line and up at the wire;
  // the train rolls towards us under the zigzag, traced in yellow.
  const hx = (t) => -14 + 3.6 * (t - c.s(0) + 0.5);
  const tTr = at(c, 0, 0.25);
  return {
    scene,
    update(t) {
      const x = hx(t);
      w.setTrain(x, 1, 1);
      sun(x + 6);
      const f = k(t, c.s(0) - 0.4, c.e(0) + 0.4);
      cam(new V3(lerp(17, 16, f), 1.8, lerp(5.2, 4.8, f)), new V3(3.5, lerp(4.0, 4.4, f), -0.6), 44);
      const a = win(t, at(c, 0, 0.35), c.e(0) + 0.5, 0.25, 0.2);
      const ta = win(t, tTr, c.e(0) + 0.5, 0.3, 0.2);
      ui.draw.push((X) => {
        traceZig(X, w, -12, 12, lerp(-12, 12.01, k(t, tTr, tTr + 1.2)), ta, 10);
        arrow(X, 540, 470, -Math.PI / 2, 190, a * (0.85 + 0.15 * Math.sin(t * 6)), "#ffd23c", 34);
      });
    },
  };
}

/** Thumbnail frame: the hook's view (train under the zigzag, at its pushed-in pose). */
export const THUMB = {
  at: 3.4,
  y: 130,
  lines: [
    { text: "ரயில் கரண்ட் கம்பி", kind: "ink", size: 92 },
    { text: "ஏன் <em>Zigzag?</em>", kind: "banner", size: 96 },
    { text: "வாங்க <em>தெரிஞ்சுக்கலாம்</em>", kind: "banner", size: 72, y: 1650, color: "#0b1d4a", stroke: "#030a1f", tilt: 0.025 },
  ],
};

export const SCENES = {
  hook: (c, tl) => hero(c, tl, "start"),
  outro: (c, tl) => hero(c, tl, "end"),
  track,
  panto,
  groove,
  arms,
  top,
  wiper,
  wear,
  stagger,
  ride,
};
