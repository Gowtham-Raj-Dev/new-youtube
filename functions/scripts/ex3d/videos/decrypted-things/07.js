/**
 * Decrypted Things 07 "Train Wheel Cone": a train has no steering, so how does it turn on a curve?
 * Build-it story: two flat wheels on one solid axle → fine on straight track → on a curve the outer
 * wheel must go farther, so they scrape and skid → a car's differential? the axle is one piece → make
 * the wheels slightly cone-shaped (about 1 in 20, shown exaggerated) → on a curve the wheelset slides
 * outward: the outer wheel rolls on its big part, the inner on its small part (glowing contact rings)
 * and it steers itself → on straight track it re-centres itself → the flange is only a backup guard.
 *
 * Sets: one toy railway (straight → left curve → straight, ballast, sleepers, trees) shared by every
 * scene; a blue toy coach on two bogies (hook, ride, finale, outro), single wheelsets elsewhere.
 * Exaggerations (said on screen): the cone taper, the sideways shift.
 */
import { THREE, V3, ui, camera, W, H, clamp01, ease, lerp, k, win, fract, hash, sky, lights, box, dots, setDot } from "/core.js";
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
function bx(w, h, d, m, x, y, z, parent, shadow = true) {
  const o = mesh(new THREE.BoxGeometry(w, h, d), m, shadow);
  o.position.set(x, y, z);
  if (parent) parent.add(o);
  return o;
}

// ───────────── dimensions (toy scale: gauge = 1) ─────────────
const G = 1.0, HALF = G / 2;
const SLP = 0.08; // sleeper top
const RT = SLP + 0.145; // rail top
const HEAD_W = 0.05;
const TW = 0.18; // tread width
const FE = 0.09; // the tread's flange-side edge sits FE inside the rail centre (wheelset centred)
const R0 = 0.39; // flat wheel radius (= cone radius at the rail centre)
const R1 = 0.44, R2 = 0.34; // cone: flange side (big), outer side (small) — exaggerated for the eye
const RF = 0.5; // flange radius
const S_MAX = 0.055; // biggest sideways shift we show
const L1 = 18, RC = 7, ARC = Math.PI / 2, L2 = 16;
const ARC_LEN = RC * ARC;
const U_END = L1 + ARC_LEN + L2;

/** The track centre line at distance u: position, travel direction (x, z). */
function pathAt(u) {
  if (u <= L1) return { x: 0, z: L1 - u, dx: 0, dz: -1 };
  if (u <= L1 + ARC_LEN) {
    const th = (u - L1) / RC;
    return { x: -RC + RC * Math.cos(th), z: -RC * Math.sin(th), dx: -Math.sin(th), dz: -Math.cos(th) };
  }
  const v = u - L1 - ARC_LEN;
  return { x: -RC + RC * Math.cos(ARC) - Math.sin(ARC) * v, z: -RC * Math.sin(ARC) - Math.cos(ARC) * v, dx: -Math.sin(ARC), dz: -Math.cos(ARC) };
}
/** 0 on straight track, 1 well inside the curve (smooth). */
const curveness = (u) => ease(clamp01((u - L1 + 0.3) / 1.6)) * ease(clamp01((L1 + ARC_LEN - u + 0.3) / 1.6));
const yawOf = (dx, dz) => Math.atan2(-dx, -dz);
/** Contact radius at distance d from the tread's flange-side edge; m = 0 flat, 1 cone. */
const rAt = (d, m) => lerp(R0, R1 - ((R1 - R2) * d) / TW, m);

/** Point in a frame (origin O, yaw psi; local x = right, local -z = forward) → world. */
function toWorld(O, psi, l) {
  const c = Math.cos(psi), s = Math.sin(psi);
  return [O[0] + l[0] * c + l[2] * s, O[1] + l[1], O[2] - l[0] * s + l[2] * c];
}
/** Catmull-Rom/Hermite path through keys (same as glide), returns { p, l }. */
function camPath(keys, t) {
  const n = keys.length;
  const g = (i) => keys[Math.max(0, Math.min(n - 1, i))];
  if (t <= keys[0].t) return { p: keys[0].p, l: keys[0].l };
  if (t >= keys[n - 1].t) return { p: keys[n - 1].p, l: keys[n - 1].l };
  let i = 0;
  while (i < n - 2 && t > keys[i + 1].t) i++;
  const a = g(i), b = g(i + 1);
  const dt = b.t - a.t || 1;
  const u = clamp01((t - a.t) / dt);
  const tan = (j, key) => {
    if (j <= 0 || j >= n - 1) return [0, 0, 0];
    const p = g(j - 1), q = g(j + 1);
    return [0, 1, 2].map((c) => (q[key][c] - p[key][c]) / (q.t - p.t));
  };
  const h = (key) => {
    const m0 = tan(i, key), m1 = tan(i + 1, key);
    const u2 = u * u, u3 = u2 * u;
    return [0, 1, 2].map((c) => (2 * u3 - 3 * u2 + 1) * a[key][c] + (u3 - 2 * u2 + u) * dt * m0[c] + (-2 * u3 + 3 * u2) * b[key][c] + (u3 - u2) * dt * m1[c]);
  };
  return { p: h("p"), l: h("l") };
}
/** Camera on keys given in a moving frame (a wheelset or the coach). */
function follow(keys, t, P, fov = 38, y0 = 0) {
  const { p, l } = camPath(keys, t);
  const psi = yawOf(P.dx, P.dz);
  const O = [P.x, y0, P.z];
  camera.position.set(...toWorld(O, psi, p));
  camera.lookAt(...toWorld(O, psi, l));
  camera.fov = fov;
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld(true);
}
/** Keep the crisp shadow area on what we look at. */
function sunAt(L, x, z) {
  L.sun.position.set(x + 4, 7, z + 3);
  L.sun.target.position.set(x, 0.3, z);
  L.sun.target.updateMatrixWorld();
}
/** A small rounded pill with text (for side-by-side words that ui.label would overlap). */
function pill(X, text, x, y, a, bg = "#ffffff", ink = "#14213d", size = 50) {
  if (a <= 0.003) return;
  X.save();
  X.globalAlpha = Math.min(1, a * 1.4);
  X.font = `${size}px "Lab"`;
  const w = X.measureText(text).width + size * 0.9, h = size * 1.45;
  x = Math.max(60 + w / 2, Math.min(900 - w / 2, x));
  X.shadowColor = "rgba(0,0,0,.3)";
  X.shadowBlur = 10;
  X.fillStyle = bg;
  X.beginPath();
  X.roundRect(x - w / 2, y - h / 2, w, h, h / 2);
  X.fill();
  X.shadowColor = "transparent";
  X.fillStyle = ink;
  X.textAlign = "center";
  X.textBaseline = "middle";
  X.fillText(text, x, y + size * 0.04);
  X.restore();
}
/** A 2D steering wheel icon. */
function steering(X, x, y, r, a) {
  if (a <= 0.003) return;
  X.save();
  X.globalAlpha = Math.min(1, a * 1.4);
  X.translate(x, y);
  X.scale(0.7 + 0.3 * ease(a), 0.7 + 0.3 * ease(a));
  X.shadowColor = "rgba(0,0,0,.3)";
  X.shadowBlur = 12;
  X.strokeStyle = "#14213d";
  X.lineWidth = r * 0.2;
  X.beginPath();
  X.arc(0, 0, r, 0, Math.PI * 2);
  X.stroke();
  X.lineWidth = r * 0.16;
  for (const ang of [Math.PI / 2, Math.PI * 1.15, -Math.PI * 0.15]) {
    X.beginPath();
    X.moveTo(0, 0);
    X.lineTo(Math.cos(ang) * r, Math.sin(ang) * r);
    X.stroke();
  }
  X.fillStyle = "#ffd23c";
  X.beginPath();
  X.arc(0, 0, r * 0.26, 0, Math.PI * 2);
  X.fill();
  X.restore();
}
/** A 2D gear icon (the "differential"). */
function gear(X, x, y, r, a) {
  if (a <= 0.003) return;
  X.save();
  X.globalAlpha = Math.min(1, a * 1.4);
  X.translate(x, y);
  X.scale(0.7 + 0.3 * ease(a), 0.7 + 0.3 * ease(a));
  X.shadowColor = "rgba(0,0,0,.3)";
  X.shadowBlur = 12;
  X.fillStyle = "#ff8a1f";
  X.beginPath();
  const n = 10;
  for (let i = 0; i < n * 2; i++) {
    const a0 = (i / (n * 2)) * Math.PI * 2, rr = i % 2 ? r * 0.78 : r;
    X.lineTo(Math.cos(a0 - 0.12) * rr, Math.sin(a0 - 0.12) * rr);
    X.lineTo(Math.cos(a0 + 0.12) * rr, Math.sin(a0 + 0.12) * rr);
  }
  X.closePath();
  X.fill();
  X.shadowColor = "transparent";
  X.fillStyle = "#ffffff";
  X.beginPath();
  X.arc(0, 0, r * 0.3, 0, Math.PI * 2);
  X.fill();
  X.restore();
}

// ───────────── materials (made once) ─────────────
const MAT = {};
function canvasTex(size, draw, repeat = [1, 1]) {
  const c = document.createElement("canvas");
  c.width = c.height = size;
  draw(c.getContext("2d"), size);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(...repeat);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}
function mats() {
  if (MAT.tread) return MAT;
  const DS = THREE.DoubleSide;
  // Steel wheel: a bright machined tread and flange, a darker rim, a painted dished web with
  // one white workshop stripe (so the spin reads), a machined hub.
  MAT.tread = std(0xd9dfe6, { metalness: 0.6, roughness: 0.22 });
  MAT.flange = std(0xc3cad2, { metalness: 0.6, roughness: 0.26, side: DS });
  MAT.rim = std(0x8f99a4, { metalness: 0.5, roughness: 0.38, side: DS });
  MAT.web = std(0xffffff, {
    metalness: 0.3,
    roughness: 0.5,
    side: DS,
    map: canvasTex(512, (g, s) => {
      g.fillStyle = "#5f6874";
      g.fillRect(0, 0, s, s);
      for (let i = 0; i < 260; i++) {
        const v = Math.round(84 + hash(i, 61) * 30);
        g.fillStyle = `rgba(${v},${v + 6},${v + 14},0.35)`;
        g.fillRect(hash(i, 62) * s, hash(i, 63) * s, 2 + hash(i, 64) * 30, 1 + hash(i, 65) * 3);
      }
      g.fillStyle = "#f4f6f8";
      g.fillRect(0, 0, s * 0.014, s);
      g.fillStyle = "#ffcf33";
      g.fillRect(s * 0.5, s * 0.55, s * 0.012, s * 0.45);
    }),
  });
  MAT.hub = std(0x6d7681, { metalness: 0.55, roughness: 0.32, side: DS });
  MAT.axle = std(0xa7b0ba, { metalness: 0.6, roughness: 0.3 });
  MAT.box = std(0x2e343e, { metalness: 0.2, roughness: 0.5 });
  MAT.bolt = std(0xc2c9d1, { metalness: 0.65, roughness: 0.3 });
  MAT.railHead = std(0xe9edf2, { metalness: 0.6, roughness: 0.18 });
  MAT.railBody = std(0x7d5643, { roughness: 0.82 });
  MAT.sleeper = std(0xffffff, {
    roughness: 0.92,
    map: canvasTex(256, (g, s) => {
      g.fillStyle = "#bdb8ae";
      g.fillRect(0, 0, s, s);
      for (let i = 0; i < 1400; i++) {
        const v = Math.round(150 + hash(i, 51) * 70);
        g.fillStyle = `rgba(${v},${v - 3},${v - 9},0.55)`;
        g.fillRect(hash(i, 52) * s, hash(i, 53) * s, 1 + hash(i, 54) * 3, 1 + hash(i, 55) * 3);
      }
    }),
  });
  MAT.clip = std(0x2b3038, { metalness: 0.35, roughness: 0.45 });
  MAT.pad = std(0x1c1e22, { roughness: 0.9 });
  MAT.stone = std(0xffffff, { roughness: 0.95, flatShading: true });
  MAT.ballast = std(0xffffff, {
    roughness: 1,
    map: canvasTex(512, (g, s) => {
      g.fillStyle = "#9c968d";
      g.fillRect(0, 0, s, s);
      for (let i = 0; i < 2600; i++) {
        const v = Math.round(115 + hash(i, 71) * 100);
        const x = hash(i, 72) * s, y = hash(i, 73) * s, rx = 4 + hash(i, 74) * 9, ry = 3 + hash(i, 75) * 7, r = hash(i, 76) * 3;
        g.fillStyle = `rgb(${v - 40},${v - 44},${v - 50})`;
        g.beginPath();
        g.ellipse(x + 1.5, y + 2, rx, ry, r, 0, 7);
        g.fill();
        g.fillStyle = `rgb(${v},${v - 5},${v - 12})`;
        g.beginPath();
        g.ellipse(x, y, rx, ry, r, 0, 7);
        g.fill();
        g.fillStyle = `rgba(255,255,255,0.18)`;
        g.beginPath();
        g.ellipse(x - rx * 0.3, y - ry * 0.35, rx * 0.45, ry * 0.35, r, 0, 7);
        g.fill();
      }
    }),
  });
  MAT.grass = std(0xffffff, {
    roughness: 1,
    map: canvasTex(
      512,
      (g, s) => {
        g.fillStyle = "#86c25a";
        g.fillRect(0, 0, s, s);
        const cols = ["#77b44d", "#93cd64", "#6fa947", "#9ed46f", "#80bb52"];
        for (let i = 0; i < 70; i++) {
          g.fillStyle = cols[i % 5];
          g.globalAlpha = 0.45;
          g.beginPath();
          g.arc(hash(i, 41) * s, hash(i, 42) * s, 20 + hash(i, 43) * 60, 0, 7);
          g.fill();
        }
        g.globalAlpha = 0.6;
        for (let i = 0; i < 3000; i++) {
          g.fillStyle = cols[(i * 7) % 5];
          g.fillRect(hash(i, 44) * s, hash(i, 45) * s, 1.5, 3 + hash(i, 46) * 5);
        }
        g.globalAlpha = 1;
      },
      [40, 40],
    ),
  });
  MAT.trunk = std(0x7a4f2c, { roughness: 0.9 });
  MAT.leaf = std(0xffffff, { roughness: 0.85, flatShading: true });
  MAT.body = std(0x2c62c4, { roughness: 0.34, metalness: 0.1 });
  MAT.band = std(0xf1e3c6, { roughness: 0.5 });
  MAT.win = std(0x15202f, { roughness: 0.08, metalness: 0.3 });
  MAT.winFrame = std(0xdde2e8, { roughness: 0.35, metalness: 0.4 });
  MAT.door = std(0x234f9a, { roughness: 0.45 });
  MAT.roof = std(0xbfc6ce, { roughness: 0.45, metalness: 0.25 });
  MAT.frame = std(0x2f343d, { roughness: 0.6, metalness: 0.15 });
  MAT.bellow = std(0x1d2026, { roughness: 0.85 });
  MAT.spring = std(0x4a515b, { roughness: 0.45, metalness: 0.3 });
  MAT.ringOut = std(0xff7a1a, { roughness: 0.4, emissive: 0xff5a00, emissiveIntensity: 0.55 });
  MAT.ringIn = std(0x2f9bff, { roughness: 0.4, emissive: 0x0a5fd0, emissiveIntensity: 0.55 });
  MAT.hotRail = std(0xff8a1f, { roughness: 0.4, emissive: 0xff5a00, emissiveIntensity: 0.35 });
  MAT.coolRail = std(0x3aa0ff, { roughness: 0.4, emissive: 0x0a5fd0, emissiveIntensity: 0.35 });
  MAT.spark = new THREE.MeshBasicMaterial({ color: 0xffc23a });
  MAT.diff = std(0xff8a1f, { roughness: 0.4 });
  MAT.gear = std(0x9aa3ad, { metalness: 0.4, roughness: 0.35 });
  MAT.mid = std(0xffd23c, { roughness: 0.5 });
  return MAT;
}

// ───────────── the railway ─────────────
function scaleUV(geo, su, sv) {
  const uv = geo.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * su, uv.getY(i) * sv);
  return geo;
}
// Real rail cross-sections (x = sideways, y = up from the sleeper top), counter-clockwise.
const RAIL_BODY = [[-0.065, 0], [0.065, 0], [0.065, 0.011], [0.017, 0.027], [0.012, 0.036], [0.012, 0.08], [0.024, 0.094], [-0.024, 0.094], [-0.012, 0.08], [-0.012, 0.036], [-0.017, 0.027], [-0.065, 0.011]];
const RAIL_HEAD = (() => {
  const p = [[-0.025, 0.092], [0.025, 0.092], [0.026, 0.126]];
  for (let i = 1; i < 12; i++) {
    const a = (i / 12) * Math.PI;
    p.push([0.026 * Math.cos(a), 0.126 + 0.019 * Math.pow(Math.sin(a), 0.6)]);
  }
  p.push([-0.026, 0.126]);
  return p;
})();
const BED = [[-1.55, 0], [1.55, 0], [1.12, 0.055], [-1.12, 0.055]];
/** A profile extruded along a straight piece (local -z, length len), at sideways x0. */
function straightProfile(prof, len, x0, m) {
  const s = new THREE.Shape(prof.map(([x, y]) => new THREE.Vector2(x, y)));
  const g = new THREE.ExtrudeGeometry(s, { depth: len, bevelEnabled: false, curveSegments: 4 });
  const o = mesh(g, m);
  o.position.set(x0, SLP, -len);
  return o;
}
/** The same profile swept round the curve (a lathe about the curve centre), centre radius rho. */
function curveProfile(prof, rho, m, y0 = SLP) {
  const pts = prof.map(([x, y]) => new THREE.Vector2(rho + x, y0 + y));
  pts.push(pts[0].clone());
  const g = new THREE.LatheGeometry(pts, 160, Math.PI / 2, ARC);
  const o = mesh(g, m);
  o.position.set(-RC, 0, 0);
  return o;
}
/** Top-down planar UVs (k per unit), so textures line up on straights and curves alike. */
function planarUV(geo, k) {
  const p = geo.attributes.position, uv = geo.attributes.uv;
  for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) * k, p.getZ(i) * k);
  uv.needsUpdate = true;
  return geo;
}
/** Distance from (x, z) to the track centre line (rough, for keeping trees off the line). */
function trackDist(x, z) {
  let d = Infinity;
  if (z >= 0) d = Math.min(d, Math.abs(x));
  if (x + RC >= 0 && z <= 0) d = Math.min(d, Math.abs(Math.hypot(x + RC, z) - RC));
  if (x <= -RC) d = Math.min(d, Math.abs(z + RC));
  d = Math.min(d, Math.hypot(x, z), Math.hypot(x + RC, z + RC));
  return d;
}
/**
 * The world: sky, light, grass, ballast, sleepers, two rails (straight → left curve → straight), trees.
 * Returns { L (lights), heads: { R: [...], L: [...] } } (rail-head meshes per side, to recolour).
 */
function world(scene) {
  const M = mats();
  scene.background = sky("#4fa3f7", "#dff1ff");
  scene.fog = new THREE.Fog(0xdff1ff, 26, 80);
  const L = lights(scene, { sun: [4, 7, 3], target: [0, 0.3, 0], color: 0xfff6e8, power: 2.6, hemi: [0xeaf5ff, 0x7d8a6a, 0.95], box: 4, env: 0.6 });
  const grass = mesh(new THREE.PlaneGeometry(160, 160), M.grass);
  grass.rotation.x = -Math.PI / 2;
  grass.castShadow = false;
  scene.add(grass);
  const heads = { R: [], L: [] };
  const rails = (parent, len, curve) => {
    for (const side of [1, -1]) {
      const key = side > 0 ? "R" : "L";
      if (curve) {
        const rho = RC + side * HALF;
        parent.add(curveProfile(RAIL_BODY, rho, M.railBody));
        const h = curveProfile(RAIL_HEAD, rho, M.railHead);
        parent.add(h);
        heads[key].push(h);
      } else {
        parent.add(straightProfile(RAIL_BODY, len, side * HALF, M.railBody));
        const h = straightProfile(RAIL_HEAD, len, side * HALF, M.railHead);
        parent.add(h);
        heads[key].push(h);
      }
    }
  };
  // The ballast bed (sloped shoulders): straight 1 (from behind the start), the curve, straight 2.
  const seg = (S, d, len) => {
    const g = new THREE.Group();
    g.position.set(S.x, 0, S.z);
    g.rotation.y = yawOf(d.dx, d.dz);
    const sh = new THREE.Shape(BED.map(([x, y]) => new THREE.Vector2(x, y)));
    const b = mesh(planarUV(new THREE.ExtrudeGeometry(sh, { depth: len, bevelEnabled: false }), 0.8), M.ballast);
    b.castShadow = false;
    b.position.z = -len;
    g.add(b);
    rails(g, len, false);
    scene.add(g);
  };
  seg(pathAt(-10), pathAt(-10), L1 + 10);
  const arcG = new THREE.Group();
  const bedC = curveProfile(BED, RC, M.ballast, 0);
  planarUV(bedC.geometry, 0.8);
  bedC.castShadow = false;
  arcG.add(bedC);
  rails(arcG, 0, true);
  scene.add(arcG);
  seg(pathAt(L1 + ARC_LEN), pathAt(L1 + ARC_LEN), L2 + 10);
  // Concrete sleepers along the whole line, a rubber pad and two clips at each rail seat.
  const STEP = 0.42;
  const n = Math.floor((U_END + 20) / STEP);
  const sg = new THREE.BoxGeometry(1.72, 0.075, 0.2);
  const sp = sg.attributes.position;
  for (let i = 0; i < sp.count; i++) if (sp.getY(i) > 0) sp.setZ(i, sp.getZ(i) * 0.82); // tapered top
  sg.computeVertexNormals();
  const sl = new THREE.InstancedMesh(sg, M.sleeper, n);
  sl.receiveShadow = true;
  sl.castShadow = true;
  const pads = new THREE.InstancedMesh(new THREE.BoxGeometry(0.15, 0.008, 0.17), M.pad, n * 2);
  const clips = new THREE.InstancedMesh(new THREE.BoxGeometry(0.035, 0.03, 0.08), M.clip, n * 4);
  clips.castShadow = true;
  const o = new THREE.Object3D();
  const put = (im, idx, P, lx, y) => {
    o.position.set(P.x - P.dz * lx, y, P.z + P.dx * lx);
    o.rotation.set(0, yawOf(P.dx, P.dz), 0);
    o.updateMatrix();
    im.setMatrixAt(idx, o.matrix);
  };
  for (let i = 0; i < n; i++) {
    const P = pathAt(-10 + i * STEP);
    put(sl, i, P, 0, SLP - 0.0375);
    for (const [j, side] of [[0, 1], [1, -1]]) {
      put(pads, i * 2 + j, P, side * HALF, SLP - 0.002);
      put(clips, i * 4 + j * 2, P, side * HALF + 0.085, SLP + 0.015);
      put(clips, i * 4 + j * 2 + 1, P, side * HALF - 0.085, SLP + 0.015);
    }
  }
  scene.add(sl, pads, clips);
  // Loose stones on the bed between the sleepers (tiny flat-shaded rocks, grey tones).
  const NS = 4200;
  const stones = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(1, 0), M.stone, NS);
  stones.receiveShadow = true;
  const col = new THREE.Color();
  for (let i = 0; i < NS; i++) {
    const P = pathAt(-6 + hash(i, 31) * (U_END + 10));
    const lat = (hash(i, 32) - 0.5) * 2.3;
    const r = 0.022 + hash(i, 33) * 0.022;
    const edge = Math.abs(lat) > 1.12 ? (Math.abs(lat) - 1.12) * 0.128 : 0;
    o.position.set(P.x - P.dz * lat, 0.05 - edge, P.z + P.dx * lat);
    o.rotation.set(hash(i, 34) * 6, hash(i, 35) * 6, hash(i, 36) * 6);
    o.scale.set(r, r * 0.65, r * (0.8 + hash(i, 37) * 0.4));
    o.updateMatrix();
    stones.setMatrixAt(i, o.matrix);
    const v = 0.42 + hash(i, 38) * 0.38;
    stones.setColorAt(i, col.setRGB(v, v * 0.97, v * 0.93));
  }
  scene.add(stones);
  // Trees away from the line: a trunk and two stacked crowns each.
  const spots = [];
  for (let i = 0; i < 400 && spots.length < 46; i++) {
    const x = -24 + hash(i, 81) * 36, z = -22 + hash(i, 82) * 44;
    if (trackDist(x, z) < 2.8) continue;
    if (spots.some((s) => Math.hypot(s[0] - x, s[1] - z) < 1.6)) continue;
    spots.push([x, z, 0.8 + hash(i, 83) * 0.7, hash(i, 84)]);
  }
  o.scale.setScalar(1);
  const trunks = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.08, 0.12, 0.8, 10), M.trunk, spots.length);
  const crowns = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.62, 1), M.leaf, spots.length * 2);
  crowns.castShadow = trunks.castShadow = true;
  const greens = [0x3f9e48, 0x56b347, 0x2f8a4e, 0x6cb544];
  spots.forEach(([x, z, s, h], i) => {
    o.rotation.set(0, h * 6, 0);
    o.scale.setScalar(s);
    o.position.set(x, 0.4 * s, z);
    o.updateMatrix();
    trunks.setMatrixAt(i, o.matrix);
    o.scale.set(s, s * 1.15, s);
    o.position.set(x, 1.15 * s, z);
    o.updateMatrix();
    crowns.setMatrixAt(i * 2, o.matrix);
    o.scale.set(s * 0.72, s * 0.85, s * 0.72);
    o.position.set(x + 0.12 * s, 1.75 * s, z - 0.08 * s);
    o.updateMatrix();
    crowns.setMatrixAt(i * 2 + 1, o.matrix);
    const c0 = new THREE.Color(greens[Math.floor(h * 4) % 4]);
    crowns.setColorAt(i * 2, c0);
    crowns.setColorAt(i * 2 + 1, c0.clone().offsetHSL(0, 0, 0.05));
  });
  o.scale.setScalar(1);
  scene.add(trunks, crowns);
  return { L, heads };
}

// ───────────── wheels ─────────────
/** One wheel, local +x = outward (flange side at x = 0). setCone(m): 0 flat → 1 cone (morphs the tread). */
/** A lathe surface from [[radius, axial], …] (axial +x = outward); open polylines keep crisp edges. */
function lath(pts, m, seg = 72, shadow = true) {
  const o = mesh(new THREE.LatheGeometry(pts.map(([r, a]) => new THREE.Vector2(r, a)), seg), m, shadow);
  o.rotation.z = -Math.PI / 2; // lathe +y → +x
  return o;
}
const RIM_IN = 0.3;
function makeWheel(treadMat, flangeMat) {
  const M = mats();
  const w = new THREE.Group();
  const geo = new THREE.CylinderGeometry(R0, R0, TW, 96, 1, true);
  const base = geo.attributes.position.array.slice();
  const tread = mesh(geo, treadMat || M.tread);
  tread.rotation.z = -Math.PI / 2; // +y (top, small end) → +x (outer side)
  tread.position.x = TW / 2;
  // Flange: a rounded lip on the inner edge of the rim.
  const flange = lath([[RIM_IN - 0.01, -0.04], [RF - 0.03, -0.04], [RF - 0.008, -0.033], [RF, -0.02], [RF - 0.006, -0.008], [RF - 0.03, 0], [R1 + 0.004, 0.0], [RIM_IN - 0.01, 0.0], [RIM_IN - 0.01, -0.04]], flangeMat || M.flange, 96);
  // Rim: the outer face (scales with the tread's small end) and the inside of the rim.
  const rimFace = lath([[R0, TW], [RIM_IN, TW]], M.rim, 96, false);
  const rimIn = lath([[RIM_IN, TW], [RIM_IN, -0.04]], M.rim, 72, false);
  // Dished web (painted, one white stripe), both faces.
  const webOut = lath([[RIM_IN, 0.13], [0.26, 0.122], [0.215, 0.092], [0.17, 0.066], [0.135, 0.068]], M.web, 72);
  const webIn = lath([[0.135, 0.02], [0.17, 0.016], [0.215, 0.042], [0.26, 0.074], [RIM_IN, 0.088]], M.web, 72);
  // Hub boss with its end faces, six bolts.
  const hub = new THREE.Group();
  hub.add(lath([[0.135, -0.07], [0.135, 0.2]], M.hub, 48), lath([[0.135, 0.2], [0.06, 0.2]], M.hub, 48), lath([[0.06, -0.07], [0.135, -0.07]], M.hub, 48, false));
  const boltG = new THREE.CylinderGeometry(0.014, 0.014, 0.02, 8);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const b = mesh(boltG, M.bolt, false);
    b.rotation.z = -Math.PI / 2;
    b.position.set(0.21, Math.cos(a) * 0.105, Math.sin(a) * 0.105);
    hub.add(b);
  }
  w.add(tread, flange, rimFace, rimIn, webOut, webIn, hub);
  const face = rimFace;
  let mm = -1;
  return {
    group: w,
    tread,
    flange,
    setCone(m) {
      if (Math.abs(m - mm) < 1e-4) return;
      mm = m;
      const p = geo.attributes.position.array;
      const fTop = lerp(1, R2 / R0, m), fBot = lerp(1, R1 / R0, m);
      for (let i = 0; i < p.length; i += 3) {
        const f = base[i + 1] > 0 ? fTop : fBot;
        p[i] = base[i] * f;
        p[i + 2] = base[i + 2] * f;
      }
      geo.attributes.position.needsUpdate = true;
      geo.computeVertexNormals();
      geo.computeBoundingSphere();
      face.scale.set(fTop, 1, fTop); // lathe local y = the axle direction: keep it
    },
  };
}
/**
 * A wheelset: two wheels + one solid axle. group (position, yaw) → roll (tilt) → spin (rolling).
 * place(P, s, dist): on the track point P, shifted s sideways (+ = right), rolled dist along.
 */
function wheelset(scene, { cone = 1, treadMat = null, flangeMat = null } = {}) {
  const M = mats();
  const group = new THREE.Group(), roll = new THREE.Group(), spin = new THREE.Group();
  group.add(roll);
  roll.add(spin);
  const R = makeWheel(treadMat, flangeMat), Lw = makeWheel(treadMat, flangeMat);
  R.group.position.x = HALF - FE;
  Lw.group.position.x = -(HALF - FE);
  Lw.group.rotation.y = Math.PI;
  const axle = mesh(new THREE.CylinderGeometry(0.055, 0.055, 1.44, 32), M.axle);
  axle.rotation.z = Math.PI / 2;
  spin.add(R.group, Lw.group, axle);
  // Axle boxes (bearing housings) outside each wheel: they hold still while the wheels spin.
  const boxes = new THREE.Group();
  for (const side of [1, -1]) {
    const xb = side * (HALF - FE + 0.265);
    const hb = mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.1, 32), M.box);
    hb.rotation.z = Math.PI / 2;
    hb.position.x = xb;
    const cap = mesh(new THREE.CylinderGeometry(0.065, 0.07, 0.025, 32), M.box, false);
    cap.rotation.z = Math.PI / 2;
    cap.position.x = xb + side * 0.06;
    const lug = mesh(new THREE.BoxGeometry(0.1, 0.05, 0.22), M.box);
    lug.position.set(xb, 0.07, 0);
    boxes.add(hb, cap, lug);
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + 0.6;
      const b = mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.02, 8), M.bolt, false);
      b.rotation.z = Math.PI / 2;
      b.position.set(xb + side * 0.075, Math.cos(a) * 0.045, Math.sin(a) * 0.045);
      boxes.add(b);
    }
  }
  roll.add(boxes);
  const ringGeo = new THREE.TorusGeometry(1, 0.03, 10, 96);
  const ringR = mesh(ringGeo, M.ringOut, false), ringL = mesh(ringGeo, M.ringIn, false);
  ringR.rotation.y = ringL.rotation.y = Math.PI / 2;
  ringR.visible = ringL.visible = false;
  roll.add(ringR, ringL);
  scene.add(group);
  let m = cone;
  R.setCone(m);
  Lw.setCone(m);
  const api = {
    group, roll, spin, R, L: Lw, axle, boxes, ringR, ringL, rR: R0, rL: R0, s: 0,
    setCone(x) {
      m = x;
      R.setCone(x);
      Lw.setCone(x);
    },
    place(P, s, dist) {
      const rx = -P.dz, rz = P.dx;
      const rR = rAt(FE - s, m), rL = rAt(FE + s, m);
      api.rR = rR;
      api.rL = rL;
      api.s = s;
      group.position.set(P.x + rx * s, RT + (rR + rL) / 2, P.z + rz * s);
      group.rotation.y = yawOf(P.dx, P.dz);
      roll.rotation.z = Math.asin((rR - rL) / G);
      spin.rotation.x = -dist / R0;
      ringR.position.x = HALF - s;
      ringL.position.x = -HALF - s;
      ringR.scale.setScalar(rR + 0.008);
      ringL.scale.setScalar(rL + 0.008);
    },
    /** Contact rings on (a > 0.5) / off. */
    rings(a) {
      ringR.visible = ringL.visible = a > 0.02;
      const g = 0.6 + 0.4 * ease(clamp01(a));
      ringR.scale.multiplyScalar(g);
      ringL.scale.multiplyScalar(g);
    },
    /** A world point in the roll frame (x, y from the axle centre). */
    pt(x, y, z = 0) {
      group.updateMatrixWorld(true);
      return roll.localToWorld(new V3(x, y, z));
    },
  };
  return api;
}

// ───────────── the coach ─────────────
const BY = 1.12; // body bottom
const WS_OFF = [1.7, 0.8, -0.8, -1.7];
function coach(scene) {
  const M = mats();
  const body = new THREE.Group();
  // Body shell: a rounded-corner section (slightly tumbled-in sides) extruded along the coach.
  const sec = new THREE.Shape();
  sec.moveTo(-0.7, 0);
  sec.lineTo(0.7, 0);
  sec.quadraticCurveTo(0.75, 0, 0.75, 0.06);
  sec.lineTo(0.76, 1.08);
  sec.quadraticCurveTo(0.76, 1.15, 0.7, 1.15);
  sec.lineTo(-0.7, 1.15);
  sec.quadraticCurveTo(-0.76, 1.15, -0.76, 1.08);
  sec.lineTo(-0.75, 0.06);
  sec.quadraticCurveTo(-0.75, 0, -0.7, 0);
  const shellG = new THREE.ExtrudeGeometry(sec, { depth: 3.9, bevelEnabled: true, bevelThickness: 0.03, bevelSize: 0.02, bevelSegments: 3, curveSegments: 6 });
  const shellM = mesh(shellG, M.body);
  shellM.position.set(0, BY, -1.95);
  body.add(shellM);
  const SX = 0.785; // just outside the side wall
  for (const side of [1, -1]) {
    bx(0.012, 0.09, 3.7, M.band, side * SX, BY + 0.4, 0, body, false);
    bx(0.012, 0.035, 3.7, M.band, side * SX, BY + 0.98, 0, body, false);
    for (let i = 0; i < 5; i++) {
      const z = -1.2 + i * 0.6;
      bx(0.014, 0.4, 0.5, M.winFrame, side * SX, BY + 0.71, z, body, false);
      bx(0.018, 0.33, 0.43, M.win, side * (SX + 0.002), BY + 0.71, z, body, false);
      bx(0.02, 0.02, 0.43, M.winFrame, side * (SX + 0.004), BY + 0.75, z, body, false);
    }
    for (const z of [-1.72, 1.72]) {
      bx(0.014, 0.9, 0.32, M.door, side * SX, BY + 0.5, z, body, false);
      bx(0.018, 0.26, 0.16, M.win, side * (SX + 0.002), BY + 0.75, z, body, false);
      bx(0.03, 0.4, 0.02, M.winFrame, side * (SX + 0.01), BY + 0.55, z + 0.19, body, false);
    }
    // Skirt and under-frame boxes.
    bx(0.02, 0.14, 2.0, M.frame, side * 0.62, BY - 0.12, 0, body);
  }
  for (const z of [-1.99, 1.99]) {
    bx(0.42, 0.32, 0.02, M.win, 0, BY + 0.74, z, body, false);
    bx(0.9, 0.95, 0.12, M.bellow, 0, BY + 0.52, z * 1.03, body);
    bx(1.0, 0.06, 0.04, M.band, 0, BY + 0.4, z * 1.005, body, false);
  }
  const roofG = new THREE.CylinderGeometry(0.775, 0.775, 3.96, 48, 1, false, Math.PI / 2, Math.PI);
  roofG.rotateX(Math.PI / 2);
  roofG.scale(1, 0.3, 1);
  const roof = mesh(roofG, M.roof);
  roof.position.y = BY + 1.15;
  body.add(roof);
  for (let i = 0; i < 4; i++) {
    const v = mesh(new THREE.CylinderGeometry(0.1, 0.12, 0.08, 20), M.roof);
    v.position.set(0, BY + 1.39, -1.35 + i * 0.9);
    body.add(v);
  }
  bx(1.3, 0.12, 3.5, M.frame, 0, BY - 0.06, 0, body);
  bx(0.7, 0.22, 0.9, M.frame, 0.1, BY - 0.22, 0, body);
  scene.add(body);
  const bogies = [0, 1].map(() => {
    const b = new THREE.Group();
    const yc = RT + R0;
    for (const side of [1, -1]) {
      bx(0.09, 0.2, 1.55, M.frame, side * 0.73, yc + 0.02, 0, b);
      for (const z of [-0.45, 0.45]) bx(0.15, 0.17, 0.2, M.frame, side * 0.73, yc, z, b);
      for (const z of [-0.25, 0.25]) {
        const sp = mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.2, 14), M.spring);
        sp.position.set(side * 0.73, yc + 0.22, z);
        b.add(sp);
      }
    }
    bx(1.46, 0.12, 0.34, M.frame, 0, yc + 0.17, 0, b);
    bx(1.3, 0.07, 0.5, M.frame, 0, BY - 0.15, 0, b);
    scene.add(b);
    return b;
  });
  const ws = WS_OFF.map(() => wheelset(scene, { cone: 1 }));
  return {
    body,
    ws,
    /** The coach with its centre at track distance u. */
    update(u) {
      ws.forEach((w, i) => {
        const uu = u + WS_OFF[i];
        w.place(pathAt(uu), S_MAX * 0.75 * curveness(uu), uu);
      });
      const Pf = pathAt(u + 1.25), Pr = pathAt(u - 1.25);
      [Pf, Pr].forEach((P, i) => {
        bogies[i].position.set(P.x, 0, P.z);
        bogies[i].rotation.y = yawOf(P.dx, P.dz);
      });
      const dx = Pf.x - Pr.x, dz = Pf.z - Pr.z, len = Math.hypot(dx, dz) || 1;
      body.position.set((Pf.x + Pr.x) / 2, 0, (Pf.z + Pr.z) / 2);
      body.rotation.y = yawOf(dx / len, dz / len);
    },
  };
}

// ───────────── 1 + 19. hook / outro: the coach on the curve, a red ring on the outer wheel ─────────────
const HOOK_U0 = L1 + 1.6, HOOK_V = 0.9;
const HOOK_K0 = { p: [2.7, 1.45, -3.4], l: [0.35, 0.62, 0.3] };
function hero(c, tl, mode) {
  const scene = new THREE.Scene();
  const { L } = world(scene);
  const co = coach(scene);
  // "end" plays the hook's shot again, timed to its own line, so the end matches the start.
  const shift = mode === "end" ? c.s(0) - tl.lines[0].start : 0;
  const keys = [{ t: 0, ...HOOK_K0 }, { t: c.e(0) - shift + 0.3, p: [1.6, 0.9, -2.05], l: [0.45, 0.5, 0.15] }];
  return {
    scene,
    update(t) {
      const tau = t - shift;
      const u = HOOK_U0 + HOOK_V * tau;
      co.update(u);
      const Pw = pathAt(u + WS_OFF[0]);
      sunAt(L, Pw.x, Pw.z);
      follow(keys, tau, Pw, 38);
      const a = win(t, c.s(0) + 0.3, c.e(0) + 0.8, 0.2, 0.3);
      if (a < 0.003) return;
      const w = co.ws[0];
      const C = w.pt(HALF + 0.02, 0);
      const Top = w.pt(HALF + 0.02, R0);
      ui.draw.push((X, tt) => {
        const p = screen(C), q = screen(Top);
        const r = Math.max(80, Math.hypot(q.x - p.x, q.y - p.y) * 1.1) * (1 + 0.05 * Math.sin(tt * 7));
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
        arrow(X, Math.min(880, p.x + r + 170), p.y - r - 150, Math.atan2(1, -1), 180, a, "#ff2d20", 30);
        sparkles(X, p.x, p.y, r * 1.3, a, tt, 6, 21);
      });
    },
  };
}

// ───────────── 2 + 18. ride / finale: the coach goes round the curve on its own ─────────────
function ride(c, tl, mode) {
  const scene = new THREE.Scene();
  const { L } = world(scene);
  const co = coach(scene);
  if (mode === "ride") {
    const t0 = c.s(0) - 0.4;
    const U0 = L1 - 4.5, V = 1.6;
    const keys = [
      { t: t0, p: [3.4, 3.6, -7.2], l: [0, 1.0, -0.5] },
      { t: c.e(0) + 0.4, p: [6.2, 6.8, -3.5], l: [-0.6, 0.6, -3.0] },
    ];
    return {
      scene,
      update(t) {
        const u = U0 + V * (t - t0);
        co.update(u);
        const P = pathAt(u);
        sunAt(L, P.x, P.z);
        follow(keys, t, P, 40);
        // No steering wheel (crossed), then the curve ahead with a question.
        ui.draw.push((X) => {
          steering(X, 540, 400, 105, win(t, c.s(0) + 0.1, c.e(0) + 0.4, 0.25, 0.2));
          cross(X, 540, 400, 190, win(t, at(c, 0, 0.25), c.e(0) + 0.4, 0.15, 0.2));
        });
        const Pc = pathAt(L1 + ARC_LEN * 0.55);
        ui.label("bend", "வளைவு?", new V3(Pc.x - Pc.dz * (HALF + 0.3), RT, Pc.z + Pc.dx * (HALF + 0.3)), win(t, at(c, 0, 0.5), c.e(0) + 0.4, 0.3, 0.2), "hot");
      },
    };
  }
  // finale: a wide follow that ends on the hook's first pose (the loop joins up).
  const T0 = c.s(0) - 0.4, T1 = c.e(0) + 0.65;
  const keys = [
    { t: T0, p: [5.2, 3.4, -7.4], l: [0, 1.0, 0.8] },
    { t: T1, ...HOOK_K0 },
  ];
  const U1 = HOOK_U0 - HOOK_V * 0.15; // where the hook starts (its first frame)
  const U0 = U1 - 1.6 * (T1 - T0);
  return {
    scene,
    update(t) {
      const u = lerp(U0, U1, clamp01((t - T0) / (T1 - T0)));
      co.update(u);
      const Pw = pathAt(u + WS_OFF[0]);
      sunAt(L, Pw.x, Pw.z);
      follow(keys, t, Pw, 38);
      ui.draw.push((X) => {
        const a1 = win(t, c.s(0), at(c, 0, 0.75), 0.25, 0.2);
        steering(X, 330, 400, 90, a1);
        cross(X, 330, 400, 150, win(t, at(c, 0, 0.12), at(c, 0, 0.75), 0.15, 0.2));
        gear(X, 750, 400, 90, win(t, at(c, 0, 0.22), at(c, 0, 0.75), 0.25, 0.2));
        cross(X, 750, 400, 150, win(t, at(c, 0, 0.4), at(c, 0, 0.75), 0.15, 0.2));
        tick(X, 540, 410, 140, win(t, at(c, 0, 0.72), c.e(0) + 0.5, 0.15, 0.2));
      });
    },
  };
}

// ───────────── 3-4. build: two flat wheels, one solid axle, same speed ─────────────
function build(c) {
  const scene = new THREE.Scene();
  const { L } = world(scene);
  const ws = wheelset(scene, { cone: 0 });
  const U = 10;
  const tR0 = at(c, 0, 0.3), tL0 = at(c, 0, 0.55), tA0 = at(c, 1, 0.05), tA1 = at(c, 1, 0.3), tSpin = at(c, 1, 0.5);
  const keys = [
    { t: c.s(0) - 0.4, p: [3.0, 2.1, -4.6], l: [0, 0.55, 0] },
    { t: c.e(0), p: [2.2, 1.55, -3.6], l: [0, 0.55, 0] },
    { t: c.e(1) + 0.5, p: [1.7, 1.25, -3.0], l: [0, 0.5, 0.2] },
  ];
  return {
    scene,
    update(t) {
      const roll = Math.max(0, t - tSpin);
      const dist = 0.9 * roll * roll / (1 + roll); // eases into a steady roll
      const P = pathAt(U + dist);
      ws.place(P, 0, U + dist);
      sunAt(L, P.x, P.z);
      // Wheels drop in (right, then left) with a little bounce; the axle grows from the middle.
      const dropR = k(t, tR0, tR0 + 0.45), dropL = k(t, tL0, tL0 + 0.45);
      ws.R.group.visible = dropR > 0.01;
      ws.L.group.visible = dropL > 0.01;
      ws.R.group.position.y = (1 - dropR) * 1.4 + Math.sin(dropR * Math.PI) * 0.08;
      ws.L.group.position.y = (1 - dropL) * 1.4 + Math.sin(dropL * Math.PI) * 0.08;
      const ax = k(t, tA0, tA1);
      ws.axle.visible = ax > 0.01;
      ws.axle.scale.y = Math.max(0.001, ax);
      ws.boxes.visible = ax > 0.98;
      follow(keys, t, pathAt(U), 38);
      const aW = win(t, tL0 + 0.4, c.e(0) + 0.2, 0.25, 0.2);
      ui.label("wr", "சக்கரம்", ws.pt(HALF + 0.05, R0 + 0.02), aW);
      ui.label("wl", "சக்கரம்", ws.pt(-HALF - 0.05, R0 + 0.02), aW);
      ui.label("ax", "ஒரே அச்சு", ws.pt(0, 0.06), win(t, tA1, tSpin + 0.3, 0.25, 0.2), "cool");
      // Spinning together: two curved arrows, the same size, and "same speed".
      const sp = win(t, tSpin, c.e(1) + 0.5, 0.25, 0.2);
      if (sp > 0.003) {
        const pr = screen(ws.pt(HALF + TW / 2, 0)), pl = screen(ws.pt(-HALF - TW / 2, 0));
        const rr = screen(ws.pt(HALF + TW / 2, R0)).y;
        ui.draw.push((X, tt) => {
          for (const p of [pr, pl]) {
            const r = Math.max(70, Math.abs(p.y - rr) + 40);
            X.save();
            X.globalAlpha = sp;
            X.strokeStyle = "#ff9f1c";
            X.lineWidth = 16;
            X.lineCap = "round";
            const a0 = -Math.PI * 0.9 + tt * 3;
            X.beginPath();
            X.arc(p.x, p.y, r, a0, a0 + Math.PI * 1.1);
            X.stroke();
            const ae = a0 + Math.PI * 1.1;
            const hx = p.x + Math.cos(ae) * r, hy = p.y + Math.sin(ae) * r;
            const dirA = ae + Math.PI / 2;
            X.fillStyle = "#ff9f1c";
            X.beginPath();
            X.moveTo(hx + Math.cos(dirA) * 30, hy + Math.sin(dirA) * 30);
            X.lineTo(hx + Math.cos(dirA + 2.3) * 26, hy + Math.sin(dirA + 2.3) * 26);
            X.lineTo(hx + Math.cos(dirA - 2.3) * 26, hy + Math.sin(dirA - 2.3) * 26);
            X.closePath();
            X.fill();
            X.restore();
          }
          nameTag(X, "ஒரே வேகம்", 540, 420, win(t, tSpin + 0.3, c.e(1) + 0.5, 0.2, 0.2));
        });
      }
    },
  };
}

// ───────────── 5-7. skid: fine on the straight; on the curve the flat wheels scrape ─────────────
function skid(c) {
  const M = mats();
  const scene = new THREE.Scene();
  const { L, heads } = world(scene);
  const hotM = std(0xd9dfe6, { metalness: 0.6, roughness: 0.22, emissive: 0xff2a10, emissiveIntensity: 0 });
  const ws = wheelset(scene, { cone: 0, treadMat: hotM });
  const sparks = dots(scene, 60, M.spark, 0.016, 8);
  sparks.castShadow = false;
  const t0 = c.s(0) - 0.4;
  const U0 = L1 - 4.2, V = 1.25;
  const uAt = (t) => U0 + V * (t - t0);
  const keys = [
    { t: t0, p: [2.4, 1.6, -4.0], l: [0, 0.5, 0] },
    { t: c.e(0), p: [2.0, 1.7, -3.2], l: [0, 0.5, 0] },
    { t: at(c, 1, 0.55), p: [2.2, 9.5, 3.4], l: [-1.6, 0, -3.6] },
    { t: c.s(2) + 0.2, p: [2.3, 1.2, -2.6], l: [0.3, 0.45, 0] },
    { t: c.e(2) + 0.5, p: [1.9, 0.95, -2.1], l: [0.4, 0.42, 0] },
  ];
  const tSkid = at(c, 2, 0.45);
  return {
    scene,
    update(t) {
      const u = uAt(t);
      const P = pathAt(u);
      const sk = k(t, tSkid, tSkid + 0.3);
      const jit = sk * (Math.sin(t * 53) * 0.012 + Math.sin(t * 31) * 0.008);
      ws.place(P, jit, u);
      ws.group.rotation.y += sk * Math.sin(t * 41) * 0.03;
      sunAt(L, P.x, P.z);
      follow(keys, t, P, 38);
      // Line 5: straight, all fine.
      ui.draw.push((X) => tick(X, 540, 420, 130, win(t, at(c, 0, 0.45), c.e(0) + 0.3, 0.15, 0.2)));
      // Line 6: the two rails coloured: outer (longer) orange, inner blue; the outer wheel has farther to go.
      const col = t > c.s(1) - 0.2 && t < c.e(2) + 1 ? 1 : 0;
      heads.R.forEach((h) => (h.material = col ? M.hotRail : M.railHead));
      heads.L.forEach((h) => (h.material = col ? M.coolRail : M.railHead));
      const Pm = pathAt(L1 + ARC_LEN * 0.42);
      const aR = win(t, at(c, 1, 0.3), c.e(1) + 0.2, 0.25, 0.2);
      ui.label("out", "வெளி: அதிக தூரம்", new V3(Pm.x - Pm.dz * HALF, RT, Pm.z + Pm.dx * HALF), aR, "hot");
      const Pi = pathAt(L1 + ARC_LEN * 0.62);
      ui.label("in", "உள்: கம்மி", new V3(Pi.x + Pi.dz * HALF, RT, Pi.z - Pi.dx * HALF), aR, "cool");
      // Line 7: scraping: the treads flash red, sparks fly back from both contacts, a red cross.
      hotM.emissiveIntensity = sk * (0.35 + 0.25 * Math.sin(t * 18));
      const rx = -P.dz, rz = P.dx;
      for (let i = 0; i < 60; i++) {
        if (sk < 0.02) {
          setDot(sparks, i, 0, -99, 0, 0.0001);
          continue;
        }
        const side = i % 2 ? 1 : -1;
        const ph = fract(t * 2.4 + hash(i, 91));
        const sp = 0.6 + hash(i, 92) * 0.8;
        const back = ph * 0.9 * sp, up = ph * 0.9 * sp * (0.6 + hash(i, 93)) - ph * ph * 1.1;
        const lat = (hash(i, 94) - 0.5) * 0.35 * ph + side * 0.06 * ph;
        const cx = P.x + rx * (side * HALF + lat) - P.dx * back;
        const cz = P.z + rz * (side * HALF + lat) - P.dz * back;
        setDot(sparks, i, cx, RT + 0.01 + Math.max(0, up), cz, sk * (1 - ph) * 1.4 + 0.0001);
      }
      sparks.instanceMatrix.needsUpdate = true;
      ui.draw.push((X) => cross(X, 540, 420, 160, win(t, tSkid + 0.25, c.e(2) + 0.5, 0.15, 0.2)));
      ui.label("slip", "உரசல்!", ws.pt(HALF + 0.05, R0 + 0.05), win(t, tSkid + 0.2, c.e(2) + 0.5, 0.2, 0.2), "hot");
    },
  };
}

// ───────────── 8. diff: a car's differential? The axle is one solid piece ─────────────
function diff(c) {
  const M = mats();
  const scene = new THREE.Scene();
  const { L } = world(scene);
  const axleHot = std(0xa7b0ba, { metalness: 0.6, roughness: 0.3, emissive: 0xff3a10, emissiveIntensity: 0 });
  const ws = wheelset(scene, { cone: 0 });
  ws.axle.material = axleHot;
  const U = 10;
  const P = pathAt(U);
  ws.place(P, 0, U);
  sunAt(L, P.x, P.z);
  const box3 = new THREE.Group();
  bx(0.3, 0.3, 0.34, M.diff, 0, 0, 0, box3);
  const g1 = mesh(new THREE.TorusGeometry(0.2, 0.045, 10, 30), M.gear);
  g1.rotation.y = Math.PI / 2;
  box3.add(g1);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    bx(0.05, 0.06, 0.06, M.gear, 0, Math.cos(a) * 0.25, Math.sin(a) * 0.25, box3, false);
  }
  scene.add(box3);
  const C = ws.pt(0, 0);
  const tIn0 = at(c, 0, 0.04), tIn1 = at(c, 0, 0.22), tOne = at(c, 0, 0.5), tNo = at(c, 0, 0.72);
  const keys = [
    { t: c.s(0) - 0.4, p: [1.9, 1.5, -3.1], l: [0, 0.5, 0] },
    { t: c.e(0) + 0.5, p: [1.5, 1.2, -2.6], l: [0, 0.5, 0] },
  ];
  return {
    scene,
    update(t) {
      follow(keys, t, P, 38);
      const d = k(t, tIn0, tIn1), off = k(t, tNo, tNo + 0.7);
      box3.visible = d > 0.01 && off < 0.99;
      box3.position.set(C.x, C.y + (1 - d) * 1.2 - off * 0.25, C.z + off * 1.2);
      box3.rotation.x = off * 1.4;
      box3.scale.setScalar(Math.max(0.001, 1 - off * 0.6));
      axleHot.emissiveIntensity = win(t, tOne, c.e(0) + 0.5, 0.2, 0.2) * (0.35 + 0.25 * Math.sin(t * 10));
      ui.label("diff", "டிஃபரென்ஷியல்?", C.clone().add(new V3(0, 0.25, 0)), win(t, tIn1, tOne, 0.25, 0.15));
      ui.label("one", "ஒரே துண்டு", ws.pt(-0.3, 0.05), win(t, tOne, c.e(0) + 0.5, 0.2, 0.2), "hot");
      ui.draw.push((X) => {
        gear(X, 540, 400, 80, win(t, tIn0, tNo + 0.1, 0.2, 0.2));
        cross(X, 540, 400, 170, win(t, tNo, c.e(0) + 0.5, 0.15, 0.2));
      });
    },
  };
}

// ───────────── 9-10. cone: the treads turn into cones (big by the flange, small outside) ─────────────
function coneScene(c) {
  const scene = new THREE.Scene();
  const { L } = world(scene);
  const ws = wheelset(scene, { cone: 0 });
  const U = 10;
  const P = pathAt(U);
  sunAt(L, P.x, P.z);
  const tM0 = at(c, 0, 0.3), tM1 = at(c, 0, 0.85);
  // Camera behind the wheelset, looking forward: right wheel on the right; then in on the right wheel.
  const keys = [
    { t: c.s(0) - 0.4, p: [0.0, 0.95, 4.3], l: [0, 0.5, 0] },
    { t: c.e(0) + 0.2, p: [0.15, 0.85, 3.9], l: [0.05, 0.5, 0] },
    { t: at(c, 1, 0.35), p: [0.57, 0.92, 2.95], l: [0.5, 0.72, 0] },
    { t: c.e(1) + 0.5, p: [0.56, 0.9, 2.8], l: [0.5, 0.72, 0] },
  ];
  return {
    scene,
    update(t) {
      const m = k(t, tM0, tM1);
      ws.setCone(m);
      ws.place(P, 0, U);
      follow(keys, t, P, 36);
      const sp = win(t, tM1 - 0.2, tM1 + 1.0, 0.15, 0.4);
      const big = ws.pt(HALF - FE + 0.012, R1 * lerp(R0 / R1, 1, m));
      const small = ws.pt(HALF - FE + TW - 0.012, R2 * lerp(R0 / R2, 1, m));
      const bigL = ws.pt(-(HALF - FE + 0.012), R1 * lerp(R0 / R1, 1, m));
      const smallL = ws.pt(-(HALF - FE + TW - 0.012), R2 * lerp(R0 / R2, 1, m));
      ui.draw.push((X, tt) => {
        const pr = screen(ws.pt(HALF, R0)), pl = screen(ws.pt(-HALF, R0));
        sparkles(X, pr.x, pr.y, 120, sp, tt, 6, 5);
        sparkles(X, pl.x, pl.y, 120, sp, tt, 6, 6);
      });
      // Line 9 end: a little label on each wheel.
      ui.label("cn", "கூம்பு", ws.pt(-HALF, R0 + 0.06), win(t, tM1, c.e(0) + 0.3, 0.25, 0.2), "cool");
      // Line 10: big by the flange, small outside; the slope line; 1 in 20 (shown bigger).
      const a1 = win(t, c.s(1), c.e(1) + 0.5, 0.25, 0.2);
      if (a1 > 0.003) {
        const b = screen(big), s = screen(small);
        ui.draw.push((X) => {
          X.save();
          X.globalAlpha = a1;
          X.setLineDash([22, 14]);
          X.lineWidth = 9;
          X.strokeStyle = "#ff2d20";
          const dx = s.x - b.x, dy = s.y - b.y;
          X.beginPath();
          X.moveTo(b.x - dx * 0.35, b.y - dy * 0.35);
          X.lineTo(s.x + dx * 0.35, s.y + dy * 0.35);
          X.stroke();
          X.restore();
          pill(X, "பெருசு", b.x - 170, b.y - 60, win(t, c.s(1) + 0.1, c.e(1) + 0.5, 0.25, 0.2), "#ff7a1a", "#ffffff");
          pill(X, "சின்னது", s.x + 170, s.y - 10, win(t, at(c, 1, 0.3), c.e(1) + 0.5, 0.25, 0.2), "#2f9bff", "#ffffff");
          pill(X, "சாய்வு ≈ 1:20", 540, 250, win(t, at(c, 1, 0.6), c.e(1) + 0.5, 0.25, 0.2), "#ffffff", "#14213d", 64);
          pill(X, "(படத்துல பெருசா காட்டியிருக்கோம்)", 540, 340, win(t, at(c, 1, 0.65), c.e(1) + 0.5, 0.25, 0.2), "rgba(20,33,61,.85)", "#ffffff", 36);
        });
      }
      void bigL;
      void smallL;
    },
  };
}

// ───────────── 11-13. curve: the cone wheelset shifts out and steers itself round ─────────────
function curve(c) {
  const scene = new THREE.Scene();
  const { L } = world(scene);
  const ws = wheelset(scene, { cone: 1 });
  const t0 = c.s(0) - 0.4;
  const U0 = L1 + 0.6, V = 0.72;
  const uAt = (t) => U0 + V * (t - t0);
  const tS0 = at(c, 0, 0.3), tS1 = at(c, 0, 0.8);
  const tRing = at(c, 1, 0.1);
  const keys = [
    { t: t0, p: [-0.25, 1.15, 3.6], l: [0, 0.5, 0] },
    { t: c.e(0), p: [-0.1, 1.05, 3.1], l: [0, 0.48, 0] },
    { t: at(c, 1, 0.45), p: [2.3, 1.65, 2.3], l: [0, 0.42, 0] },
    { t: c.e(1) + 0.2, p: [2.2, 1.75, 2.0], l: [0, 0.42, 0] },
    { t: at(c, 2, 0.6), p: [1.6, 6.2, 3.8], l: [-0.6, 0, -1.6] },
    { t: c.e(2) + 0.5, p: [1.5, 6.6, 3.9], l: [-0.7, 0, -1.8] },
  ];
  return {
    scene,
    update(t) {
      const u = uAt(t);
      const P = pathAt(u);
      const s = S_MAX * k(t, tS0, tS1);
      ws.place(P, s, u);
      const ra = k(t, tRing - 0.1, tRing + 0.4);
      ws.rings(ra);
      sunAt(L, P.x, P.z);
      follow(keys, t, P, 38);
      // Line 11: an arrow outward (to the right of travel = outside of the curve).
      const a0 = win(t, tS0 - 0.2, c.e(0) + 0.3, 0.2, 0.2);
      const ctr = screen(ws.pt(0, 0.25));
      ui.draw.push((X) => arrow(X, ctr.x + 40, ctr.y - 40, 0, 230, a0, "#ff9f1c", 30));
      ui.label("outw", "வெளிப்பக்கம்", ws.pt(HALF + 0.2, R0 + 0.1), win(t, tS0, c.e(0) + 0.3, 0.25, 0.2));
      // Line 12: two circles compared at the top: big (outer, orange) vs small (inner, blue).
      const a1 = win(t, tRing, c.e(1) + 0.4, 0.25, 0.2);
      ui.draw.push((X) => {
        if (a1 <= 0.003) return;
        X.save();
        X.globalAlpha = Math.min(1, a1 * 1.4);
        X.lineWidth = 16;
        X.shadowColor = "rgba(0,0,0,.3)";
        X.shadowBlur = 10;
        X.strokeStyle = "#ff7a1a";
        X.beginPath();
        X.arc(340, 400, 125 * (0.7 + 0.3 * ease(a1)), 0, 7);
        X.stroke();
        X.strokeStyle = "#2f9bff";
        X.beginPath();
        X.arc(760, 420, 92 * (0.7 + 0.3 * ease(a1)), 0, 7);
        X.stroke();
        X.restore();
        pill(X, "வெளி: பெருசு", 340, 400, a1, "#ff7a1a", "#ffffff", 40);
        pill(X, "உள்: சின்னது", 760, 420, a1, "#2f9bff", "#ffffff", 40);
      });
      // Line 13: the two wheels' paths (outer longer), the wheelset turns by itself; a tick.
      const a2 = win(t, c.s(2) - 0.1, c.e(2) + 0.5, 0.3, 0.2);
      if (a2 > 0.003) {
        const pts = [[], []];
        for (let j = 0; j <= 24; j++) {
          const uu = Math.max(L1 - 1, u - 4.5 + (j / 24) * 4.5);
          const Q = pathAt(uu);
          const ss = S_MAX * curveness(uu);
          for (const [i, side] of [[0, 1], [1, -1]]) pts[i].push(screen(new V3(Q.x - Q.dz * (side * HALF), RT + 0.01, Q.z + Q.dx * (side * HALF))));
          void ss;
        }
        ui.draw.push((X, tt) => {
          X.save();
          X.globalAlpha = a2;
          X.lineCap = "round";
          X.lineJoin = "round";
          [["#ff7a1a", 0], ["#2f9bff", 1]].forEach(([col, i]) => {
            X.strokeStyle = col;
            X.lineWidth = 14;
            X.beginPath();
            pts[i].forEach((p, j) => (j ? X.lineTo(p.x, p.y) : X.moveTo(p.x, p.y)));
            X.stroke();
          });
          X.restore();
          tick(X, 540, 420, 140, win(t, at(c, 2, 0.6), c.e(2) + 0.5, 0.15, 0.2));
          const w = screen(ws.pt(0, 0));
          sparkles(X, w.x, w.y, 200, win(t, at(c, 2, 0.6), at(c, 2, 0.6) + 1.2, 0.15, 0.4), tt, 8, 7);
        });
      }
      ui.label("self", "தானா திரும்புது", ws.pt(-HALF - 0.2, R0 + 0.1), win(t, at(c, 2, 0.55), c.e(2) + 0.5, 0.25, 0.2), "good");
    },
  };
}

// ───────────── 14-15. center: on a straight, pushed aside, the cones bring it back ─────────────
function center(c) {
  const M = mats();
  const scene = new THREE.Scene();
  const { L } = world(scene);
  const ws = wheelset(scene, { cone: 1 });
  // A yellow dashed centre line on the sleepers.
  for (let u = -10; u < L1 + 2; u += 0.42) bx(0.05, 0.01, 0.13, M.mid, 0, SLP + 0.005, L1 - u, scene, false);
  const t0 = c.s(0) - 0.4;
  const U0 = 3, V = 0.6;
  const tP0 = at(c, 0, 0.2), tP1 = at(c, 0, 0.6);
  const keys = [
    { t: t0, p: [0.0, 1.35, 3.4], l: [0, 0.42, -0.2] },
    { t: c.e(1) + 0.5, p: [0.0, 1.2, 3.0], l: [0, 0.42, -0.2] },
  ];
  return {
    scene,
    update(t) {
      const u = U0 + V * (t - t0);
      const P = pathAt(u);
      let s = -S_MAX * k(t, tP0, tP1);
      if (t > c.s(1)) {
        const tau = t - c.s(1);
        s = -S_MAX * Math.exp(-1.0 * tau) * Math.cos(2.4 * tau);
      }
      ws.place(P, s, u);
      ws.rings(1);
      sunAt(L, P.x, P.z);
      follow(keys, t, P, 38);
      const ctr = screen(ws.pt(0, 0.25));
      // Line 14: a push from the right.
      ui.draw.push((X) => arrow(X, ctr.x + 330, ctr.y - 60, Math.PI, 220, win(t, tP0 - 0.3, tP1 + 0.2, 0.2, 0.25), "#ff2d20", 34));
      ui.label("mid", "நடு", new V3(P.x, SLP + 0.01, P.z - 1.2), win(t, c.s(0), c.e(1) + 0.5, 0.25, 0.2), "good");
      // Line 15: back to the middle, a tick.
      ui.draw.push((X) => {
        arrow(X, ctr.x - 300, ctr.y - 60, 0, 200, win(t, c.s(1), at(c, 1, 0.45), 0.2, 0.25), "#2ecc71", 30);
        tick(X, 540, 420, 130, win(t, at(c, 1, 0.65), c.e(1) + 0.5, 0.15, 0.2));
      });
    },
  };
}

// ───────────── 16-17. flange: the rim inside the rail is only a backup guard ─────────────
function flange(c) {
  const M = mats();
  const scene = new THREE.Scene();
  const { L } = world(scene);
  const flM = std(0xc3cad2, { metalness: 0.6, roughness: 0.26, side: THREE.DoubleSide, emissive: 0xff6a00, emissiveIntensity: 0 });
  const ws = wheelset(scene, { cone: 1, flangeMat: flM });
  const t0 = c.s(0) - 0.4;
  const U0 = 4, V = 0.35;
  const keys = [
    { t: t0, p: [0.05, 0.9, 2.6], l: [0.35, 0.35, 0] },
    { t: c.e(0), p: [0.14, 0.66, 2.0], l: [0.45, 0.3, 0] },
    { t: c.e(1) + 0.5, p: [0.2, 0.56, 1.75], l: [0.46, 0.28, 0] },
  ];
  void M;
  return {
    scene,
    update(t) {
      const u = U0 + V * (t - t0);
      const P = pathAt(u);
      ws.place(P, 0, u);
      sunAt(L, P.x, P.z);
      follow(keys, t, P, 38);
      flM.emissiveIntensity = win(t, at(c, 0, 0.3), c.e(1) + 0.5, 0.3, 0.2) * (0.3 + 0.2 * Math.sin(t * 6));
      const fl = ws.pt(HALF - FE - 0.0175, -0.3);
      const tName = at(c, 0, 0.55);
      ui.draw.push((X) => {
        const p = screen(fl);
        arrow(X, p.x - 210, p.y - 260, Math.atan2(260, 210), 230, win(t, at(c, 0, 0.3), c.e(0) + 0.3, 0.2, 0.2), "#ff9f1c", 28);
        nameTag(X, "ஃப்ளேஞ்ச்", 540, 420, win(t, tName, c.e(0) + 0.4, 0.2, 0.2));
      });
      // Line 17: backup guard; the gap between the flange and the rail head.
      ui.label("bk", "பேக்கப் காவல்", ws.pt(HALF - FE - 0.02, -0.2), win(t, c.s(1), c.e(1) + 0.5, 0.25, 0.2), "good");
      const a = win(t, at(c, 1, 0.45), c.e(1) + 0.5, 0.25, 0.2);
      if (a > 0.003) {
        const g0 = screen(ws.pt(HALF - FE, -R0 - 0.02));
        const g1 = screen(ws.pt(HALF - HEAD_W / 2, -R0 - 0.02));
        ui.draw.push((X) => {
          X.save();
          X.globalAlpha = a;
          X.strokeStyle = "#ffd23c";
          X.lineWidth = 8;
          const y = (g0.y + g1.y) / 2;
          X.beginPath();
          X.moveTo(g0.x, y);
          X.lineTo(g1.x, y);
          X.stroke();
          for (const [x, d] of [[g0.x, 1], [g1.x, -1]]) {
            X.beginPath();
            X.moveTo(x, y);
            X.lineTo(x + d * 18, y - 14);
            X.lineTo(x + d * 18, y + 14);
            X.closePath();
            X.fillStyle = "#ffd23c";
            X.fill();
          }
          X.restore();
          pill(X, "இடைவெளி", (g0.x + g1.x) / 2, Math.min(1380, y + 110), a, "#ffd23c", "#14213d", 44);
        });
      }
    },
  };
}

/** Thumbnail frame (last 0.1 s): the cone wheelset on the curve with its two contact rings. */
export const THUMB = {
  at: 47.0,
  y: 130,
  lines: [
    { text: "ரயில் சக்கரம்", kind: "ink", size: 96 },
    { text: "ஏன் <em>கூம்பு</em> மாதிரி?", kind: "banner", size: 88 },
    { text: "வாங்க <em>தெரிஞ்சுக்கலாம்</em>", kind: "banner", size: 72, y: 1650, color: "#0b1d4a", stroke: "#030a1f", tilt: 0.025 },
  ],
};

export const SCENES = {
  hook: (c, tl) => hero(c, tl, "start"),
  ride: (c, tl) => ride(c, tl, "ride"),
  build,
  skid,
  diff,
  cone: coneScene,
  curve,
  center,
  flange,
  finale: (c, tl) => ride(c, tl, "finale"),
  outro: (c, tl) => hero(c, tl, "end"),
};
