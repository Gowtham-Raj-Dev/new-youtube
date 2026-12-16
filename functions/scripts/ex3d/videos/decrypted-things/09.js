/**
 * Decrypted Things 10 "Fan Capacitor Secret": why a ceiling fan only hums when its capacitor dies.
 * Build-it story: a motor with one coil on AC → the field only flips up/down, the rotor hums → it pulls
 * both ways equally (tug of war) → a second coil at 90° (in step: the field just flips on a slant) →
 * feed it through a capacitor (timing shifts, the coils take turns) → the field turns like a clock hand,
 * the rotor chases it, blades spin → it stays in the circuit while the fan runs → "this little box".
 *
 * Sets: a room ceiling with a toy ceiling fan, its canopy cut open to show the capacitor (hook, fan,
 * outro); a face-on motor cutaway on a light grid board (build, pulse, tug, second, cap, spin).
 */
import { THREE, V3, ui, camera, W, H, clamp01, ease, lerp, k, win, fract, hash, lights, glide, lathe, shell, tex, dots, setDot } from "/core.js";
import { cross, tick, arrow, sparkles, nameTag } from "/kit/icons.js";

// ───────────── helpers ─────────────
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

// AC as seen in the animation (slowed right down so the eye can follow it).
const OM = (Math.PI * 2) / 1.3;
const C1 = "#ff7a1a", C2 = "#2a7bff";

let MAT = null;
function mats() {
  if (MAT) return MAT;
  // Brushed steel face (fine circular brush marks + soft noise) and a laminated side (thin stacked plates).
  const brushed = tex(512, (g, s, rnd) => {
    g.fillStyle = "#b9c3d1";
    g.fillRect(0, 0, s, s);
    for (let i = 0; i < 2600; i++) {
      const x = rnd() * s, y = rnd() * s, l = 6 + rnd() * 30;
      g.strokeStyle = rnd() > 0.5 ? "rgba(255,255,255,.10)" : "rgba(60,72,92,.10)";
      g.lineWidth = 1;
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x + l, y + (rnd() - 0.5) * 2);
      g.stroke();
    }
  }, { repeat: [0.8, 0.8] });
  const lam = tex(256, (g, s) => {
    g.fillStyle = "#aeb9c8";
    g.fillRect(0, 0, s, s);
    const n = 32;
    for (let i = 0; i < n; i++) {
      const y = (i * s) / n;
      g.fillStyle = "#6f7c90";
      g.fillRect(0, y, s, 2);
      g.fillStyle = "rgba(255,255,255,.35)";
      g.fillRect(0, y + 3, s, 1);
    }
  }, { repeat: [24, 1] });
  MAT = {
    steel: std(0xffffff, { roughness: 0.34, metalness: 0.45, map: brushed }),
    steelSide: std(0xffffff, { roughness: 0.42, metalness: 0.4, map: lam }),
    steelDark: std(0x5d6b80, { roughness: 0.5, metalness: 0.3 }),
    rotorIron: std(0x6c7787, { roughness: 0.42, metalness: 0.45, map: brushed }),
    chrome: std(0xdfe5ee, { roughness: 0.18, metalness: 0.85 }),
    gold: std(0xd9a441, { roughness: 0.3, metalness: 0.75 }),
    rotorSide: std(0xffffff, {
      roughness: 0.4,
      map: tex(256, (g, s) => {
        g.fillStyle = "#c3ccd8";
        g.fillRect(0, 0, s, s);
        for (let i = 0; i < 16; i++) {
          g.fillStyle = "#8f9db0";
          g.fillRect((i * s) / 16, 0, s / 40, s);
          g.fillStyle = "rgba(255,255,255,.35)";
          g.fillRect((i * s) / 16 + s / 40, 0, s / 120, s);
        }
      }),
    }),
    rotorFace: std(0xdfe6ef, { roughness: 0.35 }),
    alu: std(0xeef2f7, { roughness: 0.3 }),
    mark: std(0xffc531, { roughness: 0.4 }),
    shaft: std(0x3b4252, { roughness: 0.3, metalness: 0.3 }),
    plate1: std(0xff7a1a, { roughness: 0.4 }),
    plate2: std(0x2a7bff, { roughness: 0.4 }),
    arrow: std(0xff2d55, { roughness: 0.35, emissive: 0x8a0020, emissiveIntensity: 0.35 }),
    arrowB: std(0x2a7bff, { roughness: 0.35, emissive: 0x0a2a7a, emissiveIntensity: 0.3 }),
    arrowO: std(0xff7a1a, { roughness: 0.35, emissive: 0x7a2a00, emissiveIntensity: 0.3 }),
    capBody: std(0x1d3f94, { roughness: 0.35 }),
    capBand: std(0xf4f6fa, { roughness: 0.4 }),
    capTop: std(0x101a33, { roughness: 0.5 }),
    wireR: std(0xe0322b, { roughness: 0.45 }),
    wireK: std(0x23262e, { roughness: 0.45 }),
    board: std(0xffffff, {
      roughness: 0.95,
      map: tex(
        512,
        (g, s) => {
          g.fillStyle = "#e6f1ff";
          g.fillRect(0, 0, s, s);
          g.strokeStyle = "rgba(42,111,219,.10)";
          g.lineWidth = 2;
          for (let i = 0; i <= s; i += 32) {
            g.beginPath();
            g.moveTo(i, 0);
            g.lineTo(i, s);
            g.moveTo(0, i);
            g.lineTo(s, i);
            g.stroke();
          }
        },
        { repeat: [6, 6] }
      ),
    }),
    // Fan and room
    fanWhite: new THREE.MeshPhysicalMaterial({ color: 0xf7f5ef, roughness: 0.28, metalness: 0, clearcoat: 0.8, clearcoatRoughness: 0.2, side: THREE.DoubleSide }),
    fanInside: std(0xd9dde3, { roughness: 0.7, side: THREE.DoubleSide }),
    blade: new THREE.MeshPhysicalMaterial({ color: 0x2d63c8, roughness: 0.3, metalness: 0.25, clearcoat: 1, clearcoatRoughness: 0.12 }),
    trim: std(0xffc531, { roughness: 0.4 }),
    arm: std(0xd3d9e2, { roughness: 0.2, metalness: 0.85 }),
    ceiling: std(0xffffff, {
      roughness: 0.95,
      map: tex(256, (g, s, rnd) => {
        g.fillStyle = "#f8f3ea";
        g.fillRect(0, 0, s, s);
        for (let i = 0; i < 900; i++) {
          g.fillStyle = rnd() > 0.5 ? "rgba(255,255,255,.35)" : "rgba(150,130,100,.06)";
          g.fillRect(rnd() * s, rnd() * s, 2 + rnd() * 3, 2 + rnd() * 3);
        }
      }, { repeat: [10, 10] }),
    }),
    wall: std(0xffffff, {
      roughness: 0.95,
      map: tex(256, (g, s, rnd) => {
        g.fillStyle = "#cfeadf";
        g.fillRect(0, 0, s, s);
        for (let i = 0; i < 900; i++) {
          g.fillStyle = rnd() > 0.5 ? "rgba(255,255,255,.22)" : "rgba(40,90,80,.05)";
          g.fillRect(rnd() * s, rnd() * s, 2 + rnd() * 3, 2 + rnd() * 3);
        }
      }, { repeat: [12, 4] }),
    }),
    wall2: std(0xfde3c2, { roughness: 0.95 }),
    frame: std(0xffffff, { roughness: 0.5 }),
    curtain: std(0xf2a03d, { roughness: 0.85, side: THREE.DoubleSide }),
    spark: std(0xffd23c, { roughness: 0.3, emissive: 0xffa000, emissiveIntensity: 0.8 }),
  };
  return MAT;
}
/** Copper winding: horizontal turns, so they wrap round the pole. Each coil set has its own material (glow). */
let COPPER = null;
function copperMat(emissive) {
  if (!COPPER)
    COPPER = tex(256, (g, s) => {
      // Enamelled copper wire turns: a dark gap, a body and a bright highlight per turn.
      g.fillStyle = "#c66a26";
      g.fillRect(0, 0, s, s);
      const n = 22;
      for (let i = 0; i < n; i++) {
        const y = (i * s) / n, h = s / n;
        const gr = g.createLinearGradient(0, y, 0, y + h);
        gr.addColorStop(0, "#7a3410");
        gr.addColorStop(0.25, "#c8682a");
        gr.addColorStop(0.5, "#ffc08a");
        gr.addColorStop(0.75, "#c8682a");
        gr.addColorStop(1, "#7a3410");
        g.fillStyle = gr;
        g.fillRect(0, y, s, h);
      }
    }, { repeat: [1, 4] });
  return std(0xffffff, { roughness: 0.3, metalness: 0.5, map: COPPER, emissive, emissiveIntensity: 0 });
}

/** A rounded rectangle shape (w × d, corner r), centred. */
function rrShape(w, d, r) {
  const s = new THREE.Shape();
  s.moveTo(-w / 2 + r, -d / 2);
  s.lineTo(w / 2 - r, -d / 2);
  s.quadraticCurveTo(w / 2, -d / 2, w / 2, -d / 2 + r);
  s.lineTo(w / 2, d / 2 - r);
  s.quadraticCurveTo(w / 2, d / 2, w / 2 - r, d / 2);
  s.lineTo(-w / 2 + r, d / 2);
  s.quadraticCurveTo(-w / 2, d / 2, -w / 2, d / 2 - r);
  s.lineTo(-w / 2, -d / 2 + r);
  s.quadraticCurveTo(-w / 2, -d / 2, -w / 2 + r, -d / 2);
  return s;
}
/** A wound coil block: rounded, turns stacked along local y (height h), centred at 0. */
let COILGEO = null;
function coilGeo() {
  if (COILGEO) return COILGEO;
  const h = 0.22;
  const g = new THREE.ExtrudeGeometry(rrShape(0.42, DEPTH + 0.1, 0.1), { depth: h, bevelEnabled: true, bevelThickness: 0.02, bevelSize: 0.02, bevelSegments: 3, curveSegments: 10 });
  g.rotateX(-Math.PI / 2);
  g.translate(0, -h / 2, 0);
  COILGEO = g;
  return g;
}

/** A rounded little box (the capacitor). */
function capBox(w, h, d) {
  const M = mats();
  const g = new THREE.Group();
  const s = new THREE.Shape();
  const r = Math.min(w, d) * 0.22;
  s.moveTo(-w / 2 + r, -d / 2);
  s.lineTo(w / 2 - r, -d / 2);
  s.quadraticCurveTo(w / 2, -d / 2, w / 2, -d / 2 + r);
  s.lineTo(w / 2, d / 2 - r);
  s.quadraticCurveTo(w / 2, d / 2, w / 2 - r, d / 2);
  s.lineTo(-w / 2 + r, d / 2);
  s.quadraticCurveTo(-w / 2, d / 2, -w / 2, d / 2 - r);
  s.lineTo(-w / 2, -d / 2 + r);
  s.quadraticCurveTo(-w / 2, -d / 2, -w / 2 + r, -d / 2);
  const body = new THREE.ExtrudeGeometry(s, { depth: h, bevelEnabled: true, bevelThickness: h * 0.04, bevelSize: h * 0.04, bevelSegments: 2, curveSegments: 10 });
  body.rotateX(-Math.PI / 2);
  body.translate(0, -h / 2, 0);
  g.add(mesh(body, M.capBody));
  const band = mesh(new THREE.BoxGeometry(w * 1.02, h * 0.22, d * 1.02), M.capBand, false);
  band.position.y = h * 0.05;
  g.add(band);
  const top = mesh(new THREE.BoxGeometry(w * 0.9, h * 0.06, d * 0.8), M.capTop, false);
  top.position.y = h / 2 + h * 0.04;
  g.add(top);
  return g;
}
/** A wire along points, as a tube. */
function wire(pts, mat, r = 0.022) {
  const curve = new THREE.CatmullRomCurve3(pts.map((p) => new V3(...p)));
  const m = mesh(new THREE.TubeGeometry(curve, 48, r, 10, false), mat, false);
  m.userData.curve = curve;
  return m;
}

// ───────────── the motor cutaway (face-on, axis along z) ─────────────
const RING_O = 1.2, RING_I = 0.9, DEPTH = 0.5, ROT_R = 0.47;
/**
 * Stator ring with coil 1 (top + bottom poles, orange) and, optionally, coil 2 (left + right, blue);
 * a squirrel-cage rotor with a yellow mark; the field arrow (red) in front. A light grid board behind.
 */
function motorRig(scene, { coil2 = false, cap = false } = {}) {
  const M = mats();
  scene.background = new THREE.Color(0xe6f1ff);
  lights(scene, { sun: [-2.2, 3, 5], target: [0, 0, 0], color: 0xffffff, power: 2.0, hemi: [0xffffff, 0x8a93a6, 0.85], box: 2.6, env: 0.5 });
  const board = mesh(new THREE.PlaneGeometry(16, 16), M.board, false);
  board.receiveShadow = true;
  board.position.z = -0.95;
  scene.add(board);
  const g = new THREE.Group();
  scene.add(g);
  // Stator ring (laminated iron: a few grooves round the outside).
  const s = new THREE.Shape();
  s.absarc(0, 0, RING_O, 0, Math.PI * 2, false);
  const hole = new THREE.Path();
  hole.absarc(0, 0, RING_I, 0, Math.PI * 2, true);
  s.holes.push(hole);
  const rg = new THREE.ExtrudeGeometry(s, { depth: DEPTH, bevelEnabled: true, bevelThickness: 0.03, bevelSize: 0.03, bevelSegments: 3, curveSegments: 96 });
  rg.translate(0, 0, -DEPTH / 2);
  const ring = mesh(rg, [M.steel, M.steelSide]);
  g.add(ring);
  // Four bolts through the stack (front face), like a real stator.
  for (let j = 0; j < 4; j++) {
    const ang = Math.PI / 4 + (j * Math.PI) / 2;
    const b = mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.05, 6), M.chrome, false);
    b.rotation.x = Math.PI / 2;
    b.position.set(Math.cos(ang) * 1.06, Math.sin(ang) * 1.06, DEPTH / 2 + 0.045);
    g.add(b);
  }
  const m1 = copperMat(0xff5a00), m2 = copperMat(0xff6a10);
  const pole = (ang, coilMat, plateMat) => {
    const p = new THREE.Group();
    p.rotation.z = ang - Math.PI / 2;
    const core = mesh(new THREE.BoxGeometry(0.24, 0.36, DEPTH), M.steel);
    core.position.y = 0.74;
    const shoe = mesh(new THREE.BoxGeometry(0.5, 0.06, DEPTH), M.steel);
    shoe.position.y = 0.56;
    const coil = mesh(coilGeo(), coilMat);
    coil.position.y = 0.76;
    const plate = mesh(new THREE.BoxGeometry(0.46, 0.07, 0.02), plateMat, false);
    plate.position.set(0, 0.76, DEPTH / 2 + 0.07);
    p.add(core, shoe, coil, plate);
    g.add(p);
    return p;
  };
  const coilA = [pole(Math.PI / 2, m1, M.plate1), pole(-Math.PI / 2, m1, M.plate1)];
  const coilB = coil2 ? [pole(Math.PI, m2, M.plate2), pole(0, m2, M.plate2)] : [];
  // Rotor: an aluminium-barred drum, end ring, a yellow mark (so turning shows) and the shaft.
  const rotor = new THREE.Group();
  g.add(rotor);
  const drum = mesh(new THREE.CylinderGeometry(ROT_R, ROT_R, 0.56, 64, 1, true), M.rotorSide);
  drum.rotation.x = Math.PI / 2;
  rotor.add(drum);
  for (const z of [0.28, -0.28]) {
    const f = mesh(new THREE.CircleGeometry(ROT_R, 64), M.rotorIron);
    f.position.z = z;
    if (z < 0) f.rotation.y = Math.PI;
    rotor.add(f);
    const er = mesh(new THREE.TorusGeometry(ROT_R - 0.045, 0.045, 12, 64), M.alu, false);
    er.position.z = z;
    rotor.add(er);
  }
  // Cast aluminium cooling fins on the front end ring (they also show the rotor turning).
  for (let j = 0; j < 10; j++) {
    const ang = (j / 10) * Math.PI * 2;
    const fin = mesh(new THREE.BoxGeometry(0.03, 0.1, 0.09), M.alu, false);
    fin.position.set(Math.cos(ang) * (ROT_R - 0.045), Math.sin(ang) * (ROT_R - 0.045), 0.33);
    fin.rotation.z = ang - Math.PI / 2;
    rotor.add(fin);
  }
  const hubR = mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.04, 32), M.alu, false);
  hubR.rotation.x = Math.PI / 2;
  hubR.position.z = 0.29;
  rotor.add(hubR);
  const mark = mesh(new THREE.BoxGeometry(0.11, ROT_R - 0.12, 0.03), M.mark, false);
  mark.position.set(0, (ROT_R - 0.12) / 2 + 0.07, 0.325);
  rotor.add(mark);
  const shaft = mesh(new THREE.CylinderGeometry(0.065, 0.065, 1.0, 24), M.shaft);
  shaft.rotation.x = Math.PI / 2;
  rotor.add(shaft);
  // The field arrow: through the centre, in front of everything.
  const fa = new THREE.Group();
  fa.position.z = 0.9;
  g.add(fa);
  const inner = new THREE.Group();
  fa.add(inner);
  const sh = mesh(new THREE.CylinderGeometry(0.06, 0.06, 1.25, 20), M.arrow, false);
  sh.position.y = -0.175;
  const cone = mesh(new THREE.ConeGeometry(0.16, 0.4, 28), M.arrow, false);
  cone.position.y = 0.65;
  const tail = mesh(new THREE.SphereGeometry(0.08, 20, 14), M.arrow, false);
  tail.position.y = -0.8;
  inner.add(sh, cone, tail);
  // Optional capacitor, low-left, wired to coil 2's left pole.
  let capG = null;
  const wires = [];
  if (cap) {
    capG = capBox(0.4, 0.3, 0.24);
    capG.position.set(-1.02, -1.22, 0.5);
    g.add(capG);
    wires.push(wire([[-1.1, -1.04, 0.52], [-1.3, -0.7, 0.55], [-1.05, -0.22, 0.45], [-0.8, -0.1, 0.34]], M.wireR));
    wires.push(wire([[-0.94, -1.04, 0.5], [-1.05, -0.72, 0.5], [-0.92, -0.38, 0.42], [-0.78, 0.02, 0.33]], M.wireK));
    wires.forEach((w) => g.add(w));
  }
  return {
    group: g, coilA, coilB, rotor, fa, cap: capG, wires,
    /** Field = (x, y) in the motor's plane; the arrow's size follows its strength. */
    field(vx, vy) {
      const m = Math.hypot(vx, vy);
      fa.visible = m > 0.04;
      fa.rotation.z = Math.atan2(vy, vx) - Math.PI / 2;
      inner.scale.setScalar(Math.max(0.001, Math.min(1, m)));
    },
    /** Coil currents → copper glow. */
    glow(i1, i2 = 0) {
      m1.emissiveIntensity = 0.45 * Math.abs(i1);
      m2.emissiveIntensity = 0.4 * Math.abs(i2);
    },
  };
}
/** The base camera for the motor (face-on, a little from the right and above). */
const MP = { p: [1.5, 0.9, 8.4], l: [0, -0.05, 0] };
const mp = (t, dx = 0, dy = 0, dz = 0, lx = 0, ly = 0) => ({ t, p: [MP.p[0] + dx, MP.p[1] + dy, MP.p[2] + dz], l: [MP.l[0] + lx, MP.l[1] + ly, MP.l[2]] });

/** The scrolling AC wave card (top of the frame): one row per coil, "now" at the right end. */
function waveCard(X, t, a, rows, note = null) {
  if (a < 0.003) return;
  X.save();
  X.globalAlpha = a;
  const x0 = 70, x1 = 1010, y0 = 150, rowH = 140;
  const h = rows.length * rowH + 24;
  X.fillStyle = "rgba(255,255,255,.94)";
  X.strokeStyle = "#0b1d4a";
  X.lineWidth = 6;
  X.beginPath();
  X.roundRect(x0, y0, x1 - x0, h, 34);
  X.fill();
  X.stroke();
  const gx0 = x0 + 250, gx1 = x1 - 60, PXS = 250;
  rows.forEach((r, i) => {
    const cy = y0 + 12 + rowH * i + rowH / 2;
    X.textAlign = "left";
    X.font = '44px "Lab"';
    X.fillStyle = r.color;
    X.fillText(r.name, x0 + 28, cy + 15);
    X.strokeStyle = "rgba(11,29,74,.2)";
    X.lineWidth = 3;
    X.beginPath();
    X.moveTo(gx0, cy);
    X.lineTo(gx1, cy);
    X.stroke();
    const amp = 46;
    X.strokeStyle = r.color;
    X.lineWidth = 9;
    X.lineJoin = X.lineCap = "round";
    X.beginPath();
    for (let px = 0; px <= gx1 - gx0; px += 5) {
      const tau = t - (gx1 - gx0 - px) / PXS;
      const y = cy - amp * Math.cos(OM * tau + r.phase);
      if (px === 0) X.moveTo(gx0 + px, y);
      else X.lineTo(gx0 + px, y);
    }
    X.stroke();
    const yNow = cy - amp * Math.cos(OM * t + r.phase);
    X.fillStyle = "#fff";
    X.beginPath();
    X.arc(gx1, yNow, 14, 0, 7);
    X.fill();
    X.lineWidth = 6;
    X.stroke();
  });
  if (note) {
    X.textAlign = "center";
    X.font = '52px "Head"';
    X.lineWidth = 12;
    X.lineJoin = "round";
    X.strokeStyle = "#ffffff";
    X.strokeText(note, 540, y0 + h + 66);
    X.fillStyle = "#1d4fd6";
    X.fillText(note, 540, y0 + h + 66);
  }
  X.restore();
}
/** "ம்ம்ம்" hum marks round a screen point. */
function hum(X, p, a, tt, r = 150) {
  if (a < 0.003) return;
  X.save();
  X.globalAlpha = a;
  X.strokeStyle = "#0b1d4a";
  X.lineCap = "round";
  for (let i = 0; i < 3; i++) {
    const rr = r + i * 34 + Math.sin(tt * 30 + i) * 4;
    X.lineWidth = 9 - i * 2;
    for (const s of [-1, 1]) {
      X.beginPath();
      X.arc(p.x, p.y, rr, s > 0 ? -0.45 : Math.PI - 0.45, s > 0 ? 0.45 : Math.PI + 0.45);
      X.stroke();
    }
  }
  X.font = '64px "Head"';
  X.textAlign = "center";
  X.lineWidth = 12;
  X.lineJoin = "round";
  X.strokeStyle = "#0b1d4a";
  const jx = Math.sin(tt * 40) * 3 + Math.min(p.x + r * 0.9, 780);
  X.strokeText("ம்ம்ம்…", jx, p.y - r - 40);
  X.fillStyle = "#ffd23c";
  X.fillText("ம்ம்ம்…", jx, p.y - r - 40);
  X.restore();
}

// ───────────── the ceiling fan (hook, fan, outro) ─────────────
const FAN_Y = 3.0; // canopy base (local y 0); the ceiling is at 3.2
function room(scene) {
  const M = mats();
  scene.background = new THREE.Color(0xfbf1e2);
  lights(scene, { sun: [2.2, -0.9, 3.6], target: [0, 2.6, 0], color: 0xfff6ea, power: 1.9, hemi: [0xffffff, 0xd9c7a8, 1.0], box: 2.6, env: 0.6 });
  const ceil = mesh(new THREE.PlaneGeometry(30, 30), M.ceiling, false);
  ceil.receiveShadow = true;
  ceil.rotation.x = Math.PI / 2;
  ceil.position.y = 3.2;
  scene.add(ceil);
  const wall = mesh(new THREE.PlaneGeometry(30, 10), M.wall, false);
  wall.receiveShadow = true;
  wall.position.set(0, -1.8, -5);
  scene.add(wall);
  // A warm cornice band where wall meets ceiling.
  const band = mesh(new THREE.BoxGeometry(30, 0.18, 0.2), M.wall2, false);
  band.position.set(0, 3.11, -4.9);
  scene.add(band);
  // A window on the back wall (sky with soft clouds, white frame, glass bars) and folded curtains.
  const skyTex = tex(256, (g, s, rnd) => {
    const gr = g.createLinearGradient(0, 0, 0, s);
    gr.addColorStop(0, "#5aaef5");
    gr.addColorStop(1, "#cfe9ff");
    g.fillStyle = gr;
    g.fillRect(0, 0, s, s);
    for (let i = 0; i < 9; i++) {
      const x = rnd() * s, y = s * (0.35 + rnd() * 0.4), r = 18 + rnd() * 26;
      const rg2 = g.createRadialGradient(x, y, 0, x, y, r);
      rg2.addColorStop(0, "rgba(255,255,255,.95)");
      rg2.addColorStop(1, "rgba(255,255,255,0)");
      g.fillStyle = rg2;
      g.fillRect(x - r, y - r, r * 2, r * 2);
    }
  });
  const sky = mesh(new THREE.PlaneGeometry(2.2, 1.6), new THREE.MeshBasicMaterial({ map: skyTex }), false);
  sky.position.set(-2.6, 1.6, -4.98);
  scene.add(sky);
  for (const [w, h, x, y] of [[2.4, 0.12, -2.6, 2.42], [2.4, 0.16, -2.6, 0.78], [0.12, 1.76, -3.74, 1.6], [0.12, 1.76, -1.46, 1.6], [0.06, 1.6, -2.6, 1.6], [2.2, 0.05, -2.6, 1.9]]) {
    const f = mesh(new THREE.BoxGeometry(w, h, 0.1), M.frame, false);
    f.castShadow = true;
    f.position.set(x, y, -4.94);
    scene.add(f);
  }
  // Curtains: planes with soft folds (vertices pushed in and out), hung each side of the window.
  for (const cx of [-4.05, -1.15]) {
    const cg = new THREE.PlaneGeometry(0.62, 2.3, 28, 1);
    const pa = cg.attributes.position;
    for (let i = 0; i < pa.count; i++) pa.setZ(i, Math.sin(pa.getX(i) * 32) * 0.035);
    cg.computeVertexNormals();
    const cu = mesh(cg, M.curtain, false);
    cu.receiveShadow = true;
    cu.position.set(cx, 1.45, -4.86);
    scene.add(cu);
  }
  const rail = mesh(new THREE.CylinderGeometry(0.02, 0.02, 3.6, 12), M.chrome, false);
  rail.rotation.z = Math.PI / 2;
  rail.position.set(-2.6, 2.62, -4.84);
  scene.add(rail);
  // Skirting along the bottom of the wall.
  const skirt = mesh(new THREE.BoxGeometry(30, 0.12, 0.04), M.frame, false);
  skirt.position.set(0, -0.0, -4.97);
  scene.add(skirt);
  const tube = mesh(new THREE.CylinderGeometry(0.035, 0.035, 1.2, 16), new THREE.MeshBasicMaterial({ color: 0xffffff }), false);
  tube.rotation.z = Math.PI / 2;
  tube.position.set(1.9, 3.1, -1.6);
  scene.add(tube);
  const tubeBase = mesh(new THREE.BoxGeometry(1.26, 0.04, 0.1), M.trim, false);
  tubeBase.position.set(1.9, 3.17, -1.6);
  scene.add(tubeBase);
}
function fanRig(scene) {
  const M = mats();
  const g = new THREE.Group();
  g.position.y = FAN_Y;
  scene.add(g);
  // Canopy, cut open at the front so the capacitor inside shows.
  const cp = shell([[0.05, 0], [0.15, 0.03], [0.21, 0.11], [0.22, 0.2]], 0.012);
  const canopy = lathe(cp.section, M.fanWhite, [0.95, Math.PI * 2 - 1.9]);
  canopy.castShadow = true;
  g.add(canopy);
  const cap = capBox(0.15, 0.1, 0.075);
  cap.position.set(0, 0.11, 0.1);
  g.add(cap);
  // Downrod, two wires down its front.
  const rod = mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.62, 24), M.fanWhite);
  rod.position.y = -0.28;
  g.add(rod);
  const wpath = (sx) => [[sx * 0.03, 0.06, 0.1], [sx * 0.018, -0.02, 0.05], [sx * 0.016, -0.3, 0.042], [sx * 0.016, -0.55, 0.042]];
  const wr = wire(wpath(-1), M.wireR, 0.008), wk = wire(wpath(1), M.wireK, 0.008);
  g.add(wr, wk);
  // Ceiling plate under the canopy, and a chrome coupling where the rod meets the motor.
  const plate = mesh(new THREE.CylinderGeometry(0.235, 0.235, 0.012, 48), M.fanWhite, false);
  plate.position.y = 0.195;
  g.add(plate);
  const MY = -0.66;
  const coup = mesh(new THREE.CylinderGeometry(0.05, 0.06, 0.07, 24), M.chrome, false);
  coup.position.y = MY + 0.17;
  g.add(coup);
  // Motor housing: one smooth turned body (a lathe profile), a gold trim band, a chrome finial.
  const V2 = THREE.Vector2;
  const prof = [[0.0005, 0.15], [0.07, 0.15], [0.16, 0.13], [0.26, 0.09], [0.315, 0.05], [0.33, 0.01], [0.33, -0.04], [0.31, -0.08], [0.24, -0.13], [0.13, -0.165], [0.0005, -0.18]].reverse().map(([r, y]) => new V2(r, y));
  const house = lathe(prof, M.fanWhite, [0, Math.PI * 2], 72);
  house.position.y = MY;
  g.add(house);
  const trim = mesh(new THREE.TorusGeometry(0.333, 0.016, 12, 72), M.gold, false);
  trim.rotation.x = Math.PI / 2;
  trim.position.y = MY - 0.015;
  g.add(trim);
  const trim2 = mesh(new THREE.TorusGeometry(0.29, 0.008, 8, 72), M.gold, false);
  trim2.rotation.x = Math.PI / 2;
  trim2.position.y = MY + 0.075;
  g.add(trim2);
  const fin = mesh(new THREE.SphereGeometry(0.04, 20, 14), M.chrome, false);
  fin.position.y = MY - 0.2;
  g.add(fin);
  // Blades: chrome brackets + tapered, rounded blades (extruded, bevelled), slightly pitched.
  const bs = new THREE.Shape();
  bs.moveTo(0.34, -0.055);
  bs.lineTo(1.3, -0.1);
  bs.quadraticCurveTo(1.46, -0.1, 1.46, 0);
  bs.quadraticCurveTo(1.46, 0.1, 1.3, 0.1);
  bs.lineTo(0.34, 0.055);
  bs.quadraticCurveTo(0.3, 0, 0.34, -0.055);
  const bgeo = new THREE.ExtrudeGeometry(bs, { depth: 0.01, bevelEnabled: true, bevelThickness: 0.004, bevelSize: 0.006, bevelSegments: 2, curveSegments: 12 });
  bgeo.rotateX(Math.PI / 2);
  const blades = new THREE.Group();
  blades.position.y = MY - 0.03;
  g.add(blades);
  for (let i = 0; i < 3; i++) {
    const b = new THREE.Group();
    b.rotation.y = (i * Math.PI * 2) / 3;
    const armM = mesh(new THREE.BoxGeometry(0.34, 0.022, 0.075), M.arm);
    armM.position.set(0.4, 0.012, 0);
    const pitch = new THREE.Group();
    pitch.rotation.x = 0.13;
    pitch.add(mesh(bgeo, M.blade));
    for (const sx of [0.42, 0.52]) {
      const sc = mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.03, 10), M.chrome, false);
      sc.position.set(sx, 0.02, 0);
      b.add(sc);
    }
    b.add(armM, pitch);
    blades.add(b);
  }
  // Current dots running down the wires (fan scene).
  const sparks = dots(scene, 16, M.spark, 0.012, 8);
  sparks.castShadow = false;
  const curves = [wr.userData.curve, wk.userData.curve];
  scene.updateMatrixWorld(true);
  return {
    group: g, cap, blades,
    capW: new V3(0, FAN_Y + 0.11, 0.1),
    motorW: new V3(0, FAN_Y + MY, 0),
    current(t, a) {
      for (let i = 0; i < 16; i++) {
        if (a < 0.01) {
          setDot(sparks, i, 0, -99, 0, 0.0001);
          continue;
        }
        const cv = curves[i % 2];
        // Red wire: down; black wire: up (a loop of current).
        let u = fract(t * 0.6 + i / 16);
        if (i % 2) u = 1 - u;
        const p = cv.getPoint(u);
        setDot(sparks, i, p.x, p.y + FAN_Y, p.z + 0.006, a);
      }
      sparks.instanceMatrix.needsUpdate = true;
    },
  };
}
/** The hook's wide pose (start of the loop) and its push-in on the capacitor. */
const P0 = { p: [1.0, 0.95, 3.7], l: [0, 2.62, 0] };
const P1 = { p: [0.3, 2.3, 2.5], l: [0, 2.7, 0.03] };

/** 1 + 17. Hook and outro: the fan, still and humming; a red ring on the little box in its canopy. */
function hookScene(c, tl, mode) {
  const scene = new THREE.Scene();
  room(scene);
  const fan = fanRig(scene);
  fan.blades.rotation.y = 0.35;
  fan.current(0, 0);
  const t0 = mode === "end" ? c.s(0) - 0.35 : 0;
  const keys = [{ t: t0, ...P0 }, { t: at(c, 0, 0.45), p: [0.65, 1.7, 3.1], l: [0, 2.68, 0.02] }, { t: c.e(0) + 0.3, ...P1 }];
  return {
    scene,
    update(t) {
      glide(keys, t, 40);
      // A faint hum shiver in the blades.
      fan.blades.rotation.y = 0.35 + Math.sin(t * 90) * 0.004;
      const a = win(t, c.s(0) + 0.3, c.e(0) + 0.8, 0.2, 0.3);
      const hA = win(t, at(c, 0, 0.5), c.e(0) + 0.8, 0.25, 0.3);
      ui.draw.push((X, tt) => {
        if (a > 0.003) {
          const p = screen(fan.capW);
          const q = screen(fan.capW.clone().add(new V3(0.11, 0, 0)));
          const r = Math.max(70, Math.hypot(q.x - p.x, q.y - p.y)) * (1 + 0.05 * Math.sin(tt * 7));
          X.save();
          X.globalAlpha = a;
          X.lineWidth = 14;
          X.strokeStyle = "#ff2d20";
          X.shadowColor = "rgba(0,0,0,.3)";
          X.shadowBlur = 12;
          X.beginPath();
          X.arc(p.x, p.y, r * (0.7 + 0.3 * ease(a)), 0, Math.PI * 2);
          X.stroke();
          X.restore();
          arrow(X, p.x + r + 150, p.y + r + 150, Math.atan2(-1, -1), 170, a, "#ff2d20", 30);
          sparkles(X, p.x, p.y, r * 1.4, a, tt, 6, 21);
        }
        const m = screen(fan.motorW);
        hum(X, { x: Math.min(820, m.x), y: Math.min(1320, m.y) }, hA, tt, 190);
      });
    },
  };
}

// ───────────── 2-3. Build: ring, coil, rotor ─────────────
function build(c) {
  const scene = new THREE.Scene();
  const mo = motorRig(scene);
  mo.field(0, 0);
  mo.glow(0);
  const tRing0 = at(c, 0, 0.25), tRing1 = at(c, 0, 0.75);
  const tCoil0 = at(c, 1, 0.25), tCoil1 = at(c, 1, 0.5);
  const tRot0 = at(c, 1, 0.62), tRot1 = at(c, 1, 0.88);
  const ring = mo.group.children.filter((o) => !mo.coilA.includes(o) && o !== mo.rotor && o !== mo.fa);
  const keys = [
    { t: c.s(0) - 0.4, p: [3.2, 2.2, 7.6], l: [0, 0.1, 0] },
    { t: c.e(0), p: [2.3, 1.4, 8.2], l: [0, 0, 0] },
    { t: c.e(1) + 0.5, ...MP },
  ];
  return {
    scene,
    update(t) {
      glide(keys, t, 36);
      const r = k(t, tRing0, tRing1);
      ring.forEach((o) => {
        o.visible = r > 0.01;
        o.scale.setScalar(Math.max(0.001, r * (1 + 0.12 * Math.sin(r * Math.PI))));
      });
      mo.group.rotation.z = (1 - r) * -1.2;
      const cA = k(t, tCoil0, tCoil1);
      mo.coilA.forEach((p, i) => {
        p.visible = cA > 0.01;
        const off = (1 - cA) * 1.6 * (i ? -1 : 1);
        p.position.set(0, off, 0);
      });
      const ro = k(t, tRot0, tRot1);
      mo.rotor.visible = ro > 0.01;
      mo.rotor.position.z = (1 - ro) * 3.5;
      mo.rotor.rotation.z = (1 - ro) * 3;
      ui.label("ring", "இரும்பு வளையம்", new V3(0.85, 0.88, 0.3), win(t, c.s(1), c.e(1) + 0.4, 0.3, 0.2));
      ui.label("coil", "காயில்", new V3(0, -0.78, 0.35), win(t, tCoil1, c.e(1) + 0.4, 0.3, 0.2), "hot");
      ui.label("rot", "ரோட்டர்", new V3(-0.15, 0.1, 0.3), win(t, tRot1, c.e(1) + 0.4, 0.3, 0.2), "cool");
      ui.draw.push((X, tt) => sparkles(X, 540, 950, 260, win(t, tRing1 - 0.2, tRing1 + 0.9, 0.1, 0.4), tt, 8, 3));
    },
  };
}

// ───────────── 4-6. AC in one coil: the field flips up and down; the rotor only hums ─────────────
function pulse(c) {
  const scene = new THREE.Scene();
  const mo = motorRig(scene);
  const tOn = at(c, 0, 0.35);
  const keys = [mp(c.s(0) - 0.4, -0.2, -0.1, 0.4), mp(c.e(1), 0.3, 0.1, -0.2), mp(c.e(2) + 0.5, -0.6, 0.2, -1.2)];
  return {
    scene,
    update(t) {
      glide(keys, t, 36);
      const on = k(t, tOn - 0.3, tOn + 0.2);
      // Line 4: slow at first (the field just appears); from line 5 it flips steadily.
      const i1 = on * Math.cos(OM * (t - tOn));
      mo.glow(i1);
      mo.field(0, i1);
      const humA = k(t, c.s(2), c.s(2) + 0.4);
      mo.rotor.rotation.z = Math.sin(t * 2 * Math.PI * 9) * 0.02 * on;
      mo.rotor.position.x = Math.sin(t * 2 * Math.PI * 11) * 0.008 * humA;
      ui.label("mag", "காந்தம்", new V3(0.05, 0.95, 0.9), win(t, tOn + 0.2, c.e(0) + 0.2, 0.25, 0.2), "hot");
      ui.label("ac", "AC கரண்ட்", new V3(0, -0.8, 0.35), win(t, c.s(0) + 0.2, at(c, 0, 0.6), 0.25, 0.2));
      ui.draw.push((X, tt) => {
        waveCard(X, t, win(t, c.s(0) + 0.1, c.e(2) + 0.6, 0.3, 0.2), [{ name: "காயில் 1", color: C1, phase: -OM * tOn }]);
        // Line 5: up / down marks beside the arrow.
        const ud = win(t, c.s(1) + 0.3, c.e(1) + 0.3, 0.25, 0.2);
        if (ud > 0.003) {
          const up = Math.cos(OM * (t - tOn)) > 0;
          arrow(X, 860, 1000, -Math.PI / 2, 150, ud * (up ? 1 : 0.25), "#ff2d55", 26);
          arrow(X, 860, 1060, Math.PI / 2, 150, ud * (up ? 0.25 : 1), "#ff2d55", 26);
        }
        // Line 6: hum, and a cross on the rotor.
        const p = screen(new V3(0, 0, 0.3));
        hum(X, p, humA * (1 - k(t, c.e(2) + 0.3, c.e(2) + 0.6)), tt, 200);
        cross(X, p.x, p.y, 150, win(t, at(c, 2, 0.45), c.e(2) + 0.6, 0.15, 0.2));
      });
    },
  };
}

// ───────────── 7-8. Tug of war: it pulls both ways equally ─────────────
function curvedArrow(mat, r = 0.68, from = 0.56 * Math.PI, len = 0.6 * Math.PI) {
  const g = new THREE.Group();
  const arc = mesh(new THREE.TorusGeometry(r, 0.045, 10, 48, len), mat, false);
  g.add(arc);
  const cone = mesh(new THREE.ConeGeometry(0.12, 0.26, 24), mat, false);
  cone.position.set(Math.cos(len) * r, Math.sin(len) * r, 0);
  cone.rotation.z = len;
  g.add(cone);
  g.rotation.z = from;
  return g;
}
function tug(c) {
  const scene = new THREE.Scene();
  const M = mats();
  const mo = motorRig(scene);
  // Left: anticlockwise (blue); right: its mirror, clockwise (orange).
  const L = curvedArrow(M.arrowB);
  const R = new THREE.Group();
  R.add(curvedArrow(M.arrowO));
  R.scale.x = -1;
  for (const a of [L, R]) {
    a.position.z = 0.5;
    mo.group.add(a);
  }
  const keys = [mp(c.s(0) - 0.4, 0.4, 0.2, -0.6), mp(c.e(0), -0.1, 0, -0.9), mp(c.e(1) + 0.5, -0.4, -0.1, -0.2)];
  return {
    scene,
    update(t) {
      glide(keys, t, 36);
      const i1 = Math.cos(OM * t);
      mo.glow(i1);
      mo.field(0, i1);
      mo.rotor.rotation.z = Math.sin(t * 2 * Math.PI * 9) * 0.02;
      const s = 0.75 + 0.25 * Math.abs(i1);
      const show = k(t, c.s(0) + 0.3, c.s(0) + 0.8);
      L.scale.setScalar(Math.max(0.001, show * s));
      R.scale.set(-Math.max(0.001, show * s), Math.max(0.001, show * s), 1);
      const la = win(t, at(c, 0, 0.35), c.e(1) + 0.4, 0.25, 0.2);
      ui.label("l", "இந்த பக்கம்", new V3(-0.72, -0.05, 0.5), la, "cool");
      ui.label("r", "அந்த பக்கம்", new V3(0.72, -0.05, 0.5), la);
      ui.draw.push((X) => {
        // Line 8: a rope tug-of-war card: equal pulls, the flag stays in the middle.
        const a = win(t, c.s(1), c.e(1) + 0.5, 0.3, 0.2);
        if (a > 0.003) {
          X.save();
          X.globalAlpha = a;
          X.fillStyle = "rgba(255,255,255,.94)";
          X.strokeStyle = "#0b1d4a";
          X.lineWidth = 6;
          X.beginPath();
          X.roundRect(70, 160, 940, 290, 34);
          X.fill();
          X.stroke();
          const jx = Math.sin(t * 23) * 6;
          X.strokeStyle = "#b07a3c";
          X.lineWidth = 16;
          X.lineCap = "round";
          X.beginPath();
          X.moveTo(150, 290);
          X.lineTo(930, 290);
          X.stroke();
          X.strokeStyle = "#8a5a28";
          X.lineWidth = 4;
          for (let x = 160; x < 925; x += 26) {
            X.beginPath();
            X.moveTo(x, 282);
            X.lineTo(x + 12, 298);
            X.stroke();
          }
          X.fillStyle = "#ff2d20";
          X.beginPath();
          X.moveTo(540 + jx, 290);
          X.lineTo(510 + jx, 360);
          X.lineTo(570 + jx, 360);
          X.closePath();
          X.fill();
          X.font = '50px "Head"';
          X.textAlign = "center";
          X.fillStyle = "#0b1d4a";
          X.fillText("சமம்", 540, 430);
          X.restore();
          arrow(X, 360, 220, Math.PI, 190, a, C2, 28);
          arrow(X, 720, 220, 0, 190, a, C1, 28);
        }
        const p = screen(new V3(0, 0, 0.3));
        cross(X, p.x, p.y, 150, win(t, at(c, 1, 0.6), c.e(1) + 0.5, 0.15, 0.2));
      });
    },
  };
}

// ───────────── 9-10. A second coil at 90°, in step: the field only flips on a slant ─────────────
function second(c) {
  const scene = new THREE.Scene();
  const mo = motorRig(scene, { coil2: true });
  const tIn0 = at(c, 0, 0.35), tIn1 = at(c, 0, 0.7);
  const keys = [mp(c.s(0) - 0.4, 0.2, 0.3, 0.4), mp(c.e(0), -0.4, 0.1, 0.2), mp(c.e(1) + 0.5, 0.3, 0, -0.4)];
  return {
    scene,
    update(t) {
      glide(keys, t, 36);
      const cin = k(t, tIn0, tIn1);
      mo.coilB.forEach((p, i) => {
        p.visible = cin > 0.01;
        p.position.x = (1 - cin) * 1.8 * (i ? 1 : -1);
      });
      const i1 = Math.cos(OM * t);
      const i2 = k(t, c.s(1) - 0.2, c.s(1) + 0.3) * i1; // line 10: both pulse together
      mo.glow(i1, i2);
      mo.field(-i2, i1);
      ui.label("c2", "காயில் 2", new V3(-0.78, -0.1, 0.35), win(t, tIn1, c.e(0) + 0.4, 0.3, 0.2), "cool");
      ui.label("tilt", "சாய்வா புரளுது", new V3(0.72, -0.95, 0.6), win(t, at(c, 1, 0.45), c.e(1) + 0.4, 0.3, 0.2), "hot");
      ui.draw.push((X) => {
        // The 90° arc from coil 1 (top) to coil 2 (left).
        const a = win(t, tIn1 - 0.2, c.e(0) + 0.3, 0.3, 0.2);
        if (a > 0.003) {
          X.save();
          X.globalAlpha = a;
          X.strokeStyle = "#0b1d4a";
          X.lineWidth = 8;
          X.setLineDash([18, 14]);
          X.beginPath();
          for (let j = 0; j <= 24; j++) {
            const ang = Math.PI / 2 + (j / 24) * (Math.PI / 2);
            const p = screen(new V3(Math.cos(ang) * 1.42, Math.sin(ang) * 1.42, 0.3));
            if (j) X.lineTo(p.x, p.y);
            else X.moveTo(p.x, p.y);
          }
          X.stroke();
          X.setLineDash([]);
          const m = screen(new V3(Math.cos(Math.PI * 0.75) * 1.62, Math.sin(Math.PI * 0.75) * 1.62, 0.3));
          X.font = '96px "Pop"';
          X.textAlign = "center";
          X.lineWidth = 14;
          X.lineJoin = "round";
          X.strokeStyle = "#ffffff";
          X.strokeText("90°", Math.max(130, m.x), m.y);
          X.fillStyle = "#0b1d4a";
          X.fillText("90°", Math.max(130, m.x), m.y);
          X.restore();
        }
        waveCard(X, t, win(t, c.s(1) - 0.1, c.e(1) + 0.6, 0.3, 0.2), [
          { name: "காயில் 1", color: C1, phase: 0 },
          { name: "காயில் 2", color: C2, phase: 0 },
        ]);
        const p = screen(new V3(0, 0, 0.3));
        cross(X, p.x, p.y, 150, win(t, at(c, 1, 0.75), c.e(1) + 0.6, 0.15, 0.2));
      });
    },
  };
}

// ───────────── 11-12. The capacitor on coil 2: its timing shifts, the coils take turns ─────────────
function capScene(c) {
  const scene = new THREE.Scene();
  const mo = motorRig(scene, { coil2: true, cap: true });
  const tC0 = at(c, 0, 0.3), tC1 = at(c, 0, 0.6);
  const tS0 = at(c, 1, 0.05), tS1 = at(c, 1, 0.5);
  const keys = [mp(c.s(0) - 0.4, -0.8, -0.6, 0.6, -0.4, -0.5), mp(at(c, 0, 0.7), -1.4, -0.9, -0.9, -0.5, -0.45), mp(c.e(1) + 0.5, 0.2, 0.1, 0.6, -0.25, -0.2)];
  const capPos = mo.cap.position.clone();
  return {
    scene,
    update(t) {
      glide(keys, t, 36);
      const ci = k(t, tC0, tC1);
      mo.cap.visible = ci > 0.01;
      mo.cap.position.set(capPos.x - (1 - ci) * 1.2, capPos.y - (1 - ci) * 0.6, capPos.z);
      mo.cap.rotation.y = (1 - ci) * 2.5;
      const wv = k(t, tC1 - 0.1, tC1 + 0.4);
      mo.wires.forEach((w) => {
        w.visible = wv > 0.01;
        w.scale.setScalar(Math.max(0.001, wv));
        w.position.set((1 - wv) * -1.3, (1 - wv) * -1.2, 0);
      });
      // Coil 2's timing slides a quarter cycle (line 12).
      const ph = (Math.PI / 2) * k(t, tS0, tS1);
      const i1 = Math.cos(OM * t), i2 = Math.cos(OM * t + ph);
      mo.glow(i1, i2);
      mo.field(-i2, i1);
      ui.label("cap", "கெப்பாசிட்டர்", mo.cap.position.clone().add(new V3(0, 0.22, 0)), win(t, tC1, c.e(0) + 0.5, 0.3, 0.2), "cool");
      ui.draw.push((X, tt) => {
        const cp = screen(mo.cap.position);
        sparkles(X, cp.x, cp.y, 140, win(t, tC1 - 0.1, tC1 + 1.0, 0.1, 0.4), tt, 7, 5);
        const wa = win(t, c.s(1) - 0.1, c.e(1) + 0.6, 0.3, 0.2);
        waveCard(X, t, wa, [
          { name: "காயில் 1", color: C1, phase: 0 },
          { name: "காயில் 2", color: C2, phase: ph },
        ], ph > 0.3 ? "டைமிங் மாறிடுச்சு!" : null);
        tick(X, 900, 640, 110, win(t, at(c, 1, 0.7), c.e(1) + 0.6, 0.15, 0.2));
      });
    },
  };
}

// ───────────── 13-14. The field turns like a clock hand; the rotor chases it; blades spin ─────────────
function spin(c) {
  const scene = new THREE.Scene();
  const M = mats();
  const mo = motorRig(scene, { coil2: true, cap: true });
  // Blades for line 14, on the rotor's front.
  const hub = new THREE.Group();
  hub.position.z = 0.62;
  mo.rotor.add(hub);
  const hubM = mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.12, 40), M.shaft, false);
  hubM.rotation.x = Math.PI / 2;
  hub.add(hubM);
  const bladeG = [];
  for (let i = 0; i < 3; i++) {
    const b = new THREE.Group();
    b.rotation.z = (i * Math.PI * 2) / 3;
    const bl = mesh(new THREE.BoxGeometry(0.36, 1.45, 0.03), M.blade, false);
    bl.position.y = 0.95;
    bl.rotation.y = 0.35;
    const tip = mesh(new THREE.BoxGeometry(0.366, 0.08, 0.034), M.trim, false);
    tip.position.y = 1.64;
    tip.rotation.y = 0.35;
    b.add(bl, tip);
    hub.add(b);
    bladeG.push(b);
  }
  const t0 = c.s(0) - 0.6; // field already turning as we cut in
  const tR0 = at(c, 0, 0.45), tR1 = at(c, 1, 0.3); // rotor spins up
  const WR = OM * 0.9;
  const rotAng = (t) => {
    if (t < tR0) return 0;
    const d = tR1 - tR0;
    if (t < tR1) return (WR * (t - tR0) ** 2) / (2 * d);
    return WR * (d / 2 + (t - tR1));
  };
  const tB0 = at(c, 1, 0.15), tB1 = at(c, 1, 0.45);
  const keys = [mp(c.s(0) - 0.4, 0, 0, 0.6, -0.25, -0.1), mp(c.e(0), -0.4, -0.1, 0.4, -0.25, -0.1), mp(at(c, 1, 0.5), 0.6, 0.4, 3.4, -0.1, -0.15), mp(c.e(1) + 0.5, 0.9, 0.6, 3.6, -0.1, -0.15)];
  return {
    scene,
    update(t) {
      glide(keys, t, 36);
      const i1 = Math.cos(OM * t), i2 = Math.cos(OM * t + Math.PI / 2);
      mo.glow(i1, i2);
      mo.field(-i2, i1);
      mo.rotor.rotation.z = -rotAng(t);
      const b = k(t, tB0, tB1);
      hub.visible = b > 0.01;
      hub.scale.setScalar(Math.max(0.001, b));
      ui.label("rt", "சுத்துது!", new V3(0.3, 1.2, 0.5), win(t, at(c, 0, 0.75), c.e(0) + 0.2, 0.3, 0.2), "good");
      ui.draw.push((X, tt) => {
        // Clock-face ticks round the stator (line 13).
        const ca = win(t, c.s(0) + 0.1, c.e(0) + 0.4, 0.3, 0.3);
        if (ca > 0.003) {
          X.save();
          X.globalAlpha = ca;
          X.strokeStyle = "#0b1d4a";
          X.lineCap = "round";
          for (let j = 0; j < 12; j++) {
            const ang = (j / 12) * Math.PI * 2;
            const a = screen(new V3(Math.cos(ang) * 1.34, Math.sin(ang) * 1.34, 0.3));
            const b2 = screen(new V3(Math.cos(ang) * (j % 3 ? 1.44 : 1.52), Math.sin(ang) * (j % 3 ? 1.44 : 1.52), 0.3));
            X.lineWidth = j % 3 ? 6 : 11;
            X.beginPath();
            X.moveTo(a.x, a.y);
            X.lineTo(b2.x, b2.y);
            X.stroke();
          }
          X.restore();
        }
        waveCard(X, t, win(t, c.s(0) - 0.6, c.e(0) + 0.3, 0.2, 0.3), [
          { name: "காயில் 1", color: C1, phase: 0 },
          { name: "காயில் 2", color: C2, phase: Math.PI / 2 },
        ]);
        const fa = win(t, tB1, c.e(1) + 0.6, 0.15, 0.2);
        tick(X, 540, 330, 130, fa);
        sparkles(X, 540, 900, 330, win(t, tB1 - 0.1, tB1 + 1.2, 0.1, 0.4), tt, 9, 8);
      });
    },
  };
}

// ───────────── 15-16. The real fan running; the capacitor stays on; "this little box is the hero" ─────────────
function fanScene(c) {
  const scene = new THREE.Scene();
  room(scene);
  const fan = fanRig(scene);
  const keys = [
    { t: c.s(0) - 0.4, p: [1.7, 0.55, 5.0], l: [0, 2.5, 0] },
    { t: at(c, 0, 0.75), p: [0.9, 1.5, 3.9], l: [0, 2.75, 0] },
    { t: at(c, 1, 0.45), p: [0.25, 2.45, 2.1], l: [0, 3.0, 0.04] },
    { t: c.e(1) + 0.65, ...P0 },
  ];
  return {
    scene,
    update(t) {
      glide(keys, t, 40);
      fan.blades.rotation.y = -t * 7.5;
      const cur = k(t, c.s(0) + 0.3, c.s(0) + 0.9);
      fan.current(t, cur);
      ui.label("on", "எப்பவும் வேலை", fan.capW.clone().add(new V3(0, 0.08, 0)), win(t, at(c, 0, 0.4), c.e(0) + 0.3, 0.3, 0.2), "good");
      ui.draw.push((X, tt) => {
        const p = screen(fan.capW);
        const a = win(t, at(c, 1, 0.1), c.e(1) + 0.4, 0.2, 0.2);
        sparkles(X, p.x, p.y, 150, a, tt, 7, 12);
        nameTag(X, "கெப்பாசிட்டர்", 540, Math.min(1200, Math.max(700, p.y + 380)), a);
      });
    },
  };
}

/** Thumbnail frame: the motor with its turning field, capacitor wired in (line 13). */
export const THUMB = {
  at: 56.0,
  y: 130,
  lines: [
    { text: "ஃபேன் Capacitor போனா", kind: "ink", size: 88 },
    { text: "ஏன் <em>சுத்தாது?</em>", kind: "banner", size: 92 },
    { text: "வாங்க <em>தெரிஞ்சுக்கலாம்</em>", kind: "banner", size: 72, y: 1650, color: "#0b1d4a", stroke: "#030a1f", tilt: 0.025 },
  ],
};

export const SCENES = {
  hook: (c, tl) => hookScene(c, tl, "start"),
  build,
  pulse,
  tug,
  second,
  cap: capScene,
  spin,
  fan: fanScene,
  outro: (c, tl) => hookScene(c, tl, "end"),
};
