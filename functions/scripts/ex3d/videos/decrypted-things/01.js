/**
 * Decrypted Things 01 "Flight Window Hole": why an airplane window has a tiny hole.
 * Told as a build-it story: one square glass → it cracks at the corners → round acrylic → a backup
 * layer → both carry the load → a tiny hole in the inner layer (breather hole) → no frost → a thin
 * scratch layer → "we started with a plain glass" (loops back to the first frame).
 *
 * Sets: an airport apron with a big fuselage and a worker (glass, loop), a toy airliner climbing
 * through clouds (climb), the window face-on (push, round, fog), the window in section (backup, hole,
 * names) and a cabin with a passenger (cabin). People: Quaternius CC0.
 */
import { THREE, V3, ui, clamp01, ease, lerp, k, win, fract, hash, sky, lights, box, dots, setDot, sprites, setSprite, glide, camera, W, H } from "/core.js";
import { loadPeople, person, SKIN } from "/kit/people.js";
import { makePlane } from "/kit/plane.js";
import { cross, tick, arrow, sparkles, nameTag } from "/kit/icons.js";

export async function preload() {
  await loadPeople(["Worker_Male", "Casual_Female"]);
}

// ───────────── shared bits ─────────────
const at = (c, i, f) => c.s(i) + (c.e(i) - c.s(i)) * f;
const screen = (v) => {
  const p = v.clone().project(camera);
  return { x: ((p.x + 1) / 2) * W, y: ((1 - p.y) / 2) * H };
};
const std = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.55, metalness: 0, ...o });
const MAT = {};
/** Fuselage skin, 1 texture per metre: off-white, panel seams with rivets, a blue band low down. */
function skinTexture() {
  const c = document.createElement("canvas");
  c.width = c.height = 512;
  const g = c.getContext("2d");
  g.fillStyle = "#eef1f5";
  g.fillRect(0, 0, 512, 512);
  g.fillStyle = "#2a6fdb";
  g.fillRect(0, 300, 512, 46);
  g.fillStyle = "#ff8a1f";
  g.fillRect(0, 352, 512, 10);
  g.strokeStyle = "rgba(90,104,126,.35)";
  g.lineWidth = 2;
  for (const x of [0, 256]) {
    g.beginPath();
    g.moveTo(x + 1, 0);
    g.lineTo(x + 1, 512);
    g.stroke();
  }
  g.beginPath();
  g.moveTo(0, 2);
  g.lineTo(512, 2);
  g.stroke();
  g.fillStyle = "rgba(90,104,126,.45)";
  for (let y = 10; y < 512; y += 22) for (const x of [9, 265]) g.fillRect(x, y, 3, 3);
  for (let x = 10; x < 512; x += 22) g.fillRect(x, 9, 3, 3);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}
function mats() {
  if (MAT.skin) return MAT;
  MAT.skin = std(0xffffff, { roughness: 0.42, map: skinTexture() });
  MAT.stripe = std(0x2a6fdb, { roughness: 0.4 });
  MAT.trim = std(0x3b4252, { roughness: 0.7 });
  MAT.lining = std(0xf3e1c0, { roughness: 0.85 });
  MAT.dark = std(0x1b2a41, { roughness: 0.4 });
  MAT.hole = new THREE.MeshBasicMaterial({ color: 0x0d1420 });
  MAT.apron = std(0x9aa3ad, { roughness: 0.95 });
  MAT.line = std(0xf4d03f, { roughness: 0.8 });
  MAT.lift = std(0xf39c12, { roughness: 0.5 });
  MAT.rail = std(0x2c3e50, { roughness: 0.5 });
  MAT.cloud = std(0xffffff, { roughness: 1 });
  MAT.seat = std(0x2f5fb3, { roughness: 0.8 });
  MAT.seatDark = std(0x23467f, { roughness: 0.85 });
  MAT.carpet = std(0x5a6475, { roughness: 1 });
  MAT.crack = new THREE.MeshBasicMaterial({ color: 0x1a1f2b });
  MAT.airIn = std(0x3fa9f5, { roughness: 0.3, emissive: 0x0f4e8a, emissiveIntensity: 0.5 });
  MAT.airOut = std(0x9ec9ec, { roughness: 0.3 });
  MAT.mist = std(0xffffff, { roughness: 0.2, transparent: true, opacity: 0.9 });
  MAT.arrow = std(0xff7a1a, { roughness: 0.35, emissive: 0x7a2a00, emissiveIntensity: 0.35 });
  return MAT;
}
/** A see-through pane; `tint` glass or acrylic. Each pane gets its own material (glow, fade). */
const paneMat = (tint = 0x9fdcff, opacity = 0.5) =>
  new THREE.MeshPhysicalMaterial({ color: tint, roughness: 0.04, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.05, transparent: true, opacity, side: THREE.DoubleSide, depthWrite: false, emissive: 0xff6a00, emissiveIntensity: 0 });
/** A crisp outline round a pane, so thin see-through layers still read on screen. */
function edges(m, color = 0x1d5fa8) {
  const l = new THREE.LineSegments(new THREE.EdgesGeometry(m.geometry, 30), new THREE.LineBasicMaterial({ color, transparent: true, opacity: 0.9 }));
  m.add(l);
  m.userData.edges = l;
  return m;
}
/** Softer light for the diagram shots (the toy look blows out under full sun). */
function labLights(scene, sun = [-2, 3, 2]) {
  return lights(scene, { sun, target: [0, 0, -0.05], color: 0xffffff, power: 1.9, hemi: [0xffffff, 0x8a93a6, 0.75], box: 1.6, env: 0.45 });
}
/**
 * Diagram backdrop split at the wall: warm cabin on the cabin side, blue sky with clouds outside.
 * `wall` is a world point on the wall plane, `cabin` a world point on the cabin side (to know which side).
 */
function splitBackdrop(wall, cabin) {
  ui.backdrop = (X) => {
    const a = screen(wall.clone().add(new V3(0, 3, 0))), b = screen(wall.clone().add(new V3(0, -3, 0)));
    const cab = screen(cabin);
    const skyG = X.createLinearGradient(0, 0, 0, H);
    skyG.addColorStop(0, "#1f63c9");
    skyG.addColorStop(1, "#8cc8ff");
    X.fillStyle = skyG;
    X.fillRect(0, 0, W, H);
    X.fillStyle = "rgba(255,255,255,.85)";
    for (const [cx, cy, r] of [[180, 520, 70], [250, 500, 90], [320, 530, 60], [780, 1380, 80], [860, 1350, 100], [940, 1390, 70], [120, 1500, 60]]) {
      X.beginPath();
      X.ellipse(cx, cy, r * 1.3, r * 0.75, 0, 0, 7);
      X.fill();
    }
    // Cabin side: a warm gradient, clipped to its half-plane.
    // From the line's middle (its ends are far off screen), reaching well past every edge.
    const far = 30000;
    const dx = b.x - a.x, dy = b.y - a.y, len = Math.hypot(dx, dy) || 1;
    const m = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
    // The wall line's normal, turned to point at the cabin.
    let nx = -dy / len, ny = dx / len;
    if (nx * (cab.x - m.x) + ny * (cab.y - m.y) < 0) [nx, ny] = [-nx, -ny];
    const ux = (dx / len) * far, uy = (dy / len) * far;
    const px = nx * far, py = ny * far;
    X.beginPath();
    X.moveTo(m.x - ux, m.y - uy);
    X.lineTo(m.x + ux, m.y + uy);
    X.lineTo(m.x + ux + px, m.y + uy + py);
    X.lineTo(m.x - ux + px, m.y - uy + py);
    X.closePath();
    const warm = X.createLinearGradient(0, 0, 0, H);
    warm.addColorStop(0, "#ffe7c2");
    warm.addColorStop(1, "#f3c58a");
    X.fillStyle = warm;
    X.fill();
  };
}

/** Rounded rectangle outline (centred). */
function rr(w, h, r) {
  r = Math.max(0.0005, Math.min(r, w / 2 - 0.0005, h / 2 - 0.0005));
  const s = new THREE.Shape();
  s.moveTo(-w / 2 + r, -h / 2);
  s.lineTo(w / 2 - r, -h / 2);
  s.quadraticCurveTo(w / 2, -h / 2, w / 2, -h / 2 + r);
  s.lineTo(w / 2, h / 2 - r);
  s.quadraticCurveTo(w / 2, h / 2, w / 2 - r, h / 2);
  s.lineTo(-w / 2 + r, h / 2);
  s.quadraticCurveTo(-w / 2, h / 2, -w / 2, h / 2 - r);
  s.lineTo(-w / 2, -h / 2 + r);
  s.quadraticCurveTo(-w / 2, -h / 2, -w / 2 + r, -h / 2);
  return s;
}
const GEO = new Map();
/** A pane slab w × h, t thick (centred on z = 0), corner radius r: cached by r (2 mm steps). */
function paneGeo(w, h, r, t = 0.012) {
  const key = `p${w}|${h}|${Math.round(r * 500)}|${t}`;
  if (!GEO.has(key)) {
    const g = new THREE.ExtrudeGeometry(rr(w, h, Math.round(r * 500) / 500), { depth: t, bevelEnabled: false, curveSegments: 24 });
    g.translate(0, 0, -t / 2);
    GEO.set(key, g);
  }
  return GEO.get(key);
}
/** A wall panel W × H, depth d, with a window opening w × h (radius r); front face at z = 0, back at -d. */
function wallGeo(Wd, Ht, d, w, h, r) {
  const key = `w${Wd}|${Ht}|${d}|${w}|${h}|${Math.round(r * 500)}`;
  if (!GEO.has(key)) {
    const s = new THREE.Shape();
    s.moveTo(-Wd / 2, -Ht / 2);
    s.lineTo(Wd / 2, -Ht / 2);
    s.lineTo(Wd / 2, Ht / 2);
    s.lineTo(-Wd / 2, Ht / 2);
    s.lineTo(-Wd / 2, -Ht / 2);
    s.holes.push(rr(w, h, Math.round(r * 500) / 500));
    const g = new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false, curveSegments: 24 });
    g.translate(0, 0, -d);
    GEO.set(key, g);
  }
  return GEO.get(key);
}
function mesh(g, m, shadow = true) {
  const o = new THREE.Mesh(g, m);
  o.castShadow = o.receiveShadow = shadow;
  return o;
}
/** A toy cloud: a cluster of squashed spheres. */
function cloud(scene, x, y, z, s = 1, seed = 1) {
  const g = new THREE.Group();
  for (let i = 0; i < 6; i++) {
    const r = (0.45 + hash(i, seed) * 0.45) * s;
    const b = mesh(new THREE.SphereGeometry(r, 20, 14), mats().cloud, false);
    b.position.set((i - 2.5) * 0.55 * s + (hash(i, seed + 1) - 0.5) * 0.3 * s, (hash(i, seed + 2) * 0.35) * s, (hash(i, seed + 3) - 0.5) * 0.5 * s);
    b.scale.y = 0.72;
    g.add(b);
  }
  g.position.set(x, y, z);
  scene.add(g);
  return g;
}
/** A 3D push arrow along +z (shaft + cone), `len` long. */
function arrow3(len = 0.22, r = 0.018) {
  const g = new THREE.Group();
  const shaft = mesh(new THREE.CylinderGeometry(r, r, len * 0.65, 16), mats().arrow, false);
  shaft.rotation.x = Math.PI / 2;
  shaft.position.z = len * 0.325;
  const cone = mesh(new THREE.ConeGeometry(r * 2.4, len * 0.35, 20), mats().arrow, false);
  cone.rotation.x = Math.PI / 2;
  cone.position.z = len * 0.825;
  g.add(shaft, cone);
  return g;
}
/** Air molecules as instanced balls, jiggling inside a box; returns update(t, count, flowFn?). */
function air(scene, n, mat, box3, r = 0.011) {
  const m = dots(scene, n, mat, r, 12);
  m.castShadow = false;
  const [x0, x1, y0, y1, z0, z1] = box3;
  return (t, count = n, place = null) => {
    for (let i = 0; i < n; i++) {
      if (i >= count) {
        setDot(m, i, 0, -99, 0, 0.0001);
        continue;
      }
      let x = lerp(x0, x1, fract(hash(i, 1) + Math.sin(t * 0.9 + i) * 0.04));
      let y = lerp(y0, y1, fract(hash(i, 2) + Math.cos(t * 0.8 + i * 1.3) * 0.05));
      let z = lerp(z0, z1, fract(hash(i, 3) + Math.sin(t * 1.1 + i * 0.7) * 0.05));
      if (place) [x, y, z] = place(i, x, y, z);
      setDot(m, i, x, y, z, 1);
    }
    m.instanceMatrix.needsUpdate = true;
  };
}

// Window size (metres) and the outer pane's corner radius: square glass, then round acrylic.
const WW = 0.28, WH = 0.38, R_SQ = 0.004, R_ROUND = 0.105;

// ───────────── 1 + 14. The apron: a big fuselage, an empty square opening, a worker with the glass ─────────────
function apron(c, tl, mode) {
  const M = mats();
  const scene = new THREE.Scene();
  scene.background = sky("#4fa3f7", "#cfe9ff");
  scene.fog = new THREE.Fog(0xcfe9ff, 18, 60);
  lights(scene, { sun: [6, 9, 7], target: [0, 1.5, 1.5], color: 0xfff3dd, power: 3.2, hemi: [0xe8f4ff, 0x8a8070, 0.9], box: 5, env: 0.7 });
  const ground = mesh(new THREE.PlaneGeometry(80, 80), M.apron);
  ground.rotation.x = -Math.PI / 2;
  scene.add(ground);
  for (let i = -6; i < 7; i++) box(1.2, 0.005, 0.12, M.line, i * 2.2, 0.003, 4.2, scene);
  // Fuselage section (radius 2, along x) with a belly stripe.
  const R = 2, Y = 2.75;
  const fus = mesh(new THREE.CylinderGeometry(R, R, 24, 96), M.skin);
  fus.rotation.z = Math.PI / 2;
  fus.position.y = Y;
  scene.add(fus);
  const stripe = mesh(new THREE.CylinderGeometry(R + 0.006, R + 0.006, 24, 96, 1, true, Math.PI * 0.55, Math.PI * 0.18), M.stripe, false);
  stripe.rotation.z = Math.PI / 2;
  stripe.position.y = Y;
  scene.add(stripe);
  // The empty square opening on the side (at the fuselage's widest point, facing +z).
  const opening = mesh(new THREE.PlaneGeometry(WW + 0.03, WH + 0.03), M.hole, false);
  opening.position.set(0, Y, R + 0.004);
  scene.add(opening);
  const frame = mesh(wallGeo(WW + 0.09, WH + 0.09, 0.012, WW + 0.03, WH + 0.03, 0.004), M.trim, false);
  frame.position.set(0, Y, R + 0.016);
  scene.add(frame);
  // The glass the worker holds, then fits.
  const glassM = paneMat(0xdff3ff, 0.55);
  const glass = edges(mesh(paneGeo(WW, WH, R_SQ, 0.01), glassM, false));
  scene.add(glass);
  // A scissor lift and the worker on it.
  const liftH = 1.5;
  box(1.3, 0.12, 1.0, M.lift, 0.75, liftH, 2.75, scene);
  for (const s of [-1, 1]) {
    const x1 = mesh(new THREE.BoxGeometry(0.05, 1.75, 0.05), M.rail);
    x1.position.set(0.75 + s * 0.3, liftH / 2, 2.75);
    x1.rotation.z = s * 0.95;
    scene.add(x1);
  }
  box(1.4, 0.2, 1.1, M.rail, 0.75, 0.1, 2.75, scene);
  box(1.3, 0.04, 0.04, M.rail, 0.75, liftH + 0.55, 3.24, scene);
  box(0.04, 0.55, 0.04, M.rail, 0.12, liftH + 0.3, 3.24, scene);
  box(0.04, 0.55, 0.04, M.rail, 1.38, liftH + 0.3, 3.24, scene);
  const worker = person("Worker_Male", { height: 1.72, colors: { Skin: SKIN.brown, Vest: 0xff8a1f, Hat: 0xffd23c, Shirt: 0xeef2f5, Pants: 0x2b3a55 } });
  // On the lift beside the opening, turned three-quarters to us, the glass in front of him.
  const WR = -Math.PI / 2 + 0.75;
  worker.group.position.set(0.98, liftH + 0.06, 2.6);
  worker.group.rotation.y = WR;
  scene.add(worker.group);
  // Background: a toy airliner parked far away, clouds.
  const far = makePlane();
  far.group.scale.setScalar(2.2);
  far.group.position.set(-14, 1.1, -22);
  far.group.rotation.y = 0.6;
  scene.add(far.group);
  cloud(scene, -9, 9, -30, 2.4, 3);
  cloud(scene, 8, 11, -34, 2.8, 5);
  cloud(scene, 18, 8, -26, 2, 7);

  // Camera: starts wide on the worker and the empty opening (the loop's first and last frame).
  const K0 = { p: [1.9, 3.25, 9.6], l: [0.45, 2.45, 2.3] };
  const fwd = new V3(Math.sin(WR), 0, Math.cos(WR));
  const hold = worker.group.position.clone().add(fwd.clone().multiplyScalar(0.42)).add(new V3(0, 1.02, 0)); // the glass in his hands
  const fitted = new V3(0, Y, R + 0.012);
  const keys =
    mode === "loop"
      ? [{ t: c.s(0) - 0.3, p: [0.9, 3.0, 5.6], l: [0.3, 2.6, 2.2] }, { t: tl.duration, ...K0 }]
      : // Line 1 "let's make a window": wide, easing in; line 2 "fit a glass … done": the glass goes in.
        [{ t: c.s(0) - 0.4, ...K0 }, { t: c.e(0), p: [1.35, 3.05, 6.6], l: [0.35, 2.6, 2.2] }, { t: at(c, 1, 0.55), p: [0.45, 2.95, 4.1], l: [0.1, 2.7, 2.0] }, { t: c.e(1) + 1, p: [0.35, 2.9, 3.8], l: [0.05, 2.72, 2.0] }];
  const L = c.n - 1; // the glass goes in on the group's last line
  const tFit0 = at(c, L, 0.2), tFit1 = at(c, L, 0.5), tDone = at(c, L, 0.72);
  return {
    scene,
    item: null,
    update(t) {
      glide(keys, t, 34);
      // Glass: in his hands → flies to the opening (glass scene); always in his hands in the loop.
      const f = mode === "loop" ? 0 : k(t, tFit0, tFit1);
      glass.position.copy(hold).lerp(fitted, f);
      glass.position.y += Math.sin(f * Math.PI) * 0.12;
      glass.rotation.set(-0.15 * (1 - f), (WR + Math.PI) * (1 - f) * 0.35, 0);
      glassM.opacity = 0.55;
      // Worker: carrying, then cheering once it is in.
      const idleT = mode === "loop" ? t - tl.duration : t;
      if (mode !== "loop" && t > tDone) worker.blend([["Victory", (t - tDone) * 1.1, Math.min(1, (t - tDone) * 4)], ["Walk_Carry", 0.25, Math.max(0, 1 - (t - tDone) * 4)]]);
      else worker.blend([["Walk_Carry", 0.25, 0.75], ["Idle", idleT, 0.25]]);
      if (mode !== "loop") {
        ui.draw.push((X) => tick(X, 760, 620, 120, win(t, tDone, c.e(L) + 0.4, 0.15, 0.2)));
        ui.draw.push((X, tt) => sparkles(X, screen(fitted).x, screen(fitted).y, 90, win(t, tFit1 - 0.05, tFit1 + 0.9, 0.1, 0.4), tt, 7, 2));
      }
    },
  };
}

// ───────────── 2. Climb: the airliner rises through the clouds ─────────────
function climb(c) {
  const scene = new THREE.Scene();
  lights(scene, { sun: [6, 12, 8], target: [6, 3, 0], color: 0xffffff, power: 3, hemi: [0xdff0ff, 0x6a8fb8, 1], box: 9, env: 0.8 });
  // The whole airliner climbs (nose up) along a path; the camera flies beside it, side-on, far enough
  // back that the full plane fits the tall frame. Clouds stay put in the world, so we rise past them.
  const plane = makePlane();
  plane.group.rotation.set(0, 0.1, 0.44);
  scene.add(plane.group);
  // Air streaks rushing back along the body (in the plane's own frame), growing and fading.
  const streakM = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.6, depthWrite: false });
  const streakG = new THREE.BoxGeometry(1, 0.02, 0.02);
  const streaks = [];
  for (let i = 0; i < 40; i++) {
    let y = (hash(i, 31) - 0.5) * 3.6, z = (hash(i, 32) - 0.5) * 6;
    if (Math.abs(y) < 0.55 && Math.abs(z) < 1.2) y += y < 0 ? -0.7 : 0.7;
    const m = new THREE.Mesh(streakG, streakM);
    m.userData = { y, z, len: 0.9 + hash(i, 33) * 2.2, sp: 0.7 + hash(i, 34) * 0.7, ph: hash(i, 35) };
    plane.group.add(m);
    streaks.push(m);
  }
  // Clouds: far behind, around the path and a few close in front (low in the frame), at many heights.
  for (let i = 0; i < 30; i++) {
    const band = i % 3; // 0 far, 1 mid, 2 near
    const z = band === 0 ? -14 - hash(i, 41) * 12 : band === 1 ? -5 - hash(i, 41) * 5 : 3 + hash(i, 41) * 3;
    const x = -8 + hash(i, 42) * 30;
    const y = -5 + hash(i, 43) * 16 - (band === 2 ? 3 : 0);
    cloud(scene, x, y, z, (band === 0 ? 2.4 : band === 1 ? 1.5 : 1.1) + hash(i, 44) * 1.2, i + 60);
  }
  const t0 = c.s(0) - 0.6, t1 = c.e(c.n - 1) + 0.6;
  const path = (u) => new V3(u * 9, u * 4.2, 0);
  return {
    scene,
    item: null,
    update(t) {
      const u = clamp01((t - t0) / (t1 - t0));
      const p = path(u);
      plane.group.position.copy(p);
      plane.group.rotation.x = 0.04 * Math.sin(t * 1.3);
      streaks.forEach((m) => {
        const d = m.userData;
        const ph = fract(t * d.sp * 0.9 + d.ph);
        const s = d.len * Math.sin(ph * Math.PI);
        m.visible = s > 0.05;
        m.scale.x = Math.max(0.001, s);
        m.position.set(4 - ph * 11, d.y, d.z);
      });
      // The sky deepens as we climb.
      scene.background = null;
      ui.backdrop = (X) => {
        const mix = (a, b) => `rgb(${a.map((v, j) => Math.round(v + (b[j] - v) * u)).join(",")})`;
        const g = X.createLinearGradient(0, 0, 0, H);
        g.addColorStop(0, mix([79, 151, 239], [22, 61, 146]));
        g.addColorStop(1, mix([201, 230, 255], [85, 145, 219]));
        X.fillStyle = g;
        X.fillRect(0, 0, W, H);
      };
      // Camera beside the plane (a touch ahead of it), drifting slowly.
      camera.position.set(p.x + 0.6 - u * 0.5, p.y + 0.7, 15.5 - u * 1.0);
      camera.lookAt(p.x - 0.15, p.y + 0.1, 0);
      camera.fov = 42;
      camera.updateProjectionMatrix();
      camera.updateMatrixWorld(true);
      const feet = Math.round(ease(clamp01((t - c.s(0)) / (c.e(c.n - 1) - c.s(0) + 0.2))) * 35000);
      ui.draw.push((X) => {
        X.globalAlpha = win(t, t0 + 0.1, t1, 0.25, 0.2);
        X.textAlign = "center";
        X.font = '120px "Pop"';
        X.lineWidth = 16;
        X.lineJoin = "round";
        X.strokeStyle = "#14213d";
        X.strokeText(feet.toLocaleString("en-US"), 540, 400);
        X.fillStyle = "#ffffff";
        X.fillText(feet.toLocaleString("en-US"), 540, 400);
        X.font = '64px "Head"';
        X.strokeText("அடி உயரம்", 540, 490);
        X.fillStyle = "#ffd23c";
        X.fillText("அடி உயரம்", 540, 490);
        arrow(X, 900, 560, -Math.PI / 2, 200, 1, "#ffffff", 28);
      });
    },
  };
}

// ───────────── Face-on window (push, round, fog) ─────────────
/** The fuselage skin around one window, seen from outside (+z) or from the cabin (-z). */
function faceRig(scene, { inside = false } = {}) {
  const M = mats();
  const g = new THREE.Group();
  const wall = mesh(wallGeo(1.8, 2.2, 0.1, WW, WH, R_SQ), inside ? M.lining : M.skin);
  const pane = edges(mesh(paneGeo(WW, WH, R_SQ, 0.012), paneMat(0xbfe7ff, 0.45), false));
  pane.position.z = -0.03;
  g.add(wall, pane);
  if (inside) g.rotation.y = Math.PI;
  scene.add(g);
  let r = R_SQ;
  return {
    group: g,
    wall,
    pane,
    radius(x) {
      if (Math.abs(x - r) < 0.001) return;
      r = x;
      wall.geometry = wallGeo(1.8, 2.2, 0.1, WW + 0.002, WH + 0.002, x);
      pane.geometry = paneGeo(WW, WH, x, 0.012);
      pane.userData.edges.geometry.dispose();
      pane.userData.edges.geometry = new THREE.EdgesGeometry(pane.geometry, 30);
    },
  };
}
/** Behind a face-on window from outside: the warm cabin. */
const cabinBehind = (X) => {
  const g = X.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, "#f6dcb2");
  g.addColorStop(1, "#d9b483");
  X.fillStyle = g;
  X.fillRect(0, 0, W, H);
};
/** What is seen through the window: sky and a few clouds far behind. */
function outsideView(scene, z = 6) {
  scene.background = sky("#3f8fe8", "#cfe8ff");
  cloud(scene, -1.2, -0.6, z, 0.9, 41);
  cloud(scene, 1.4, -0.9, z + 2, 1.1, 43);
}

/**
 * 1 + 16. Hook and outro: the cabin window face-on with its tiny breather hole, a red ring on it.
 * "start": the camera pushes in on the hole. "end": the camera comes back to the start's first pose
 * exactly at the video's end, so the loop joins up.
 */
function hookScene(c, tl, mode) {
  const scene = new THREE.Scene();
  labLights(scene, [-1, 2, -3]);
  const face = faceRig(scene, { inside: true });
  face.radius(R_ROUND);
  face.pane.material = paneMat(0xa9dcff, 0.38);
  outsideView(scene, 5);
  // The hole on the cabin side of the pane (the rig is turned round: cabin side = local +z).
  const hole = new THREE.Group();
  hole.add(mesh(new THREE.CircleGeometry(0.0068, 32), std(0x1b2430, { roughness: 0.8 }), false));
  const rim = mesh(new THREE.TorusGeometry(0.0078, 0.0016, 10, 32), std(0xe9eef3, { roughness: 0.4 }), false);
  hole.add(rim);
  hole.position.set(0, -WH / 2 + 0.05, -0.0225);
  face.group.add(hole);
  scene.updateMatrixWorld(true);
  const H0 = hole.getWorldPosition(new V3());
  const P0 = { p: [0.0, 0.02, -1.05], l: [0, -0.03, 0] };
  // Start and end are the same shot with the same line (the user: start = end, then it loops):
  // the camera pushes in on the hole and the red ring comes on as "இதுக்குத்தான் இந்த ஓட்டை…" is said.
  const t0 = mode === "end" ? c.s(0) - 0.35 : 0;
  const keys = [{ t: t0, ...P0 }, { t: c.e(0) + 0.3, p: [0.0, -0.09, -0.52], l: [0, -0.13, 0] }];
  const ringA = (t) => win(t, c.s(0) + 0.3, c.e(0) + 0.8, 0.2, 0.3);
  return {
    scene,
    item: null,
    update(t) {
      glide(keys, t, 36);
      const a = ringA(t);
      if (a < 0.003) return;
      ui.draw.push((X, tt) => {
        const p = screen(H0);
        const q = screen(H0.clone().add(new V3(0.022, 0, 0)));
        const r = Math.max(46, Math.hypot(q.x - p.x, q.y - p.y)) * (1 + 0.06 * Math.sin(tt * 7));
        X.globalAlpha = a;
        X.lineWidth = 14;
        X.strokeStyle = "#ff2d20";
        X.shadowColor = "rgba(0,0,0,.35)";
        X.shadowBlur = 12;
        X.beginPath();
        X.arc(p.x, p.y, r * (0.7 + 0.3 * ease(a)), 0, Math.PI * 2);
        X.stroke();
        X.shadowColor = "transparent";
        arrow(X, p.x + r + 150, p.y + r + 150, Math.atan2(-1, -1), 170, a, "#ff2d20", 30);
        sparkles(X, p.x, p.y, r * 1.5, a, tt, 6, 21);
      });
    },
  };
}

/** 3–4. Inside air pushes the window out; the square corners crack. */
function push(c) {
  const M = mats();
  const scene = new THREE.Scene();
  labLights(scene, [1.5, 2, 3]);
  // A section of the wall (left = cabin -z, right = outside +z) for line 3, and the face view for line 4.
  const sec = sectionRig(scene, { panes: 1 });
  sec.group.position.x = -6;
  const face = faceRig(scene);
  const inAir = air(scene, 70, M.airIn, [-6.14, -5.86, -0.42, 0.42, -0.46, -0.17]);
  const outAir = air(scene, 70, M.airOut, [-6.14, -5.86, -0.42, 0.42, 0.04, 0.4]);
  const arrows = [-0.1, 0.04, 0.16].map((y) => {
    const a = arrow3(0.26);
    a.position.set(-6, y, -0.46);
    scene.add(a);
    return a;
  });
  // Corner stress (red glow) and cracks running from each corner.
  const glow = sprites(scene, 4, { color: 0xff2a1a, blending: THREE.AdditiveBlending });
  const cracks = [];
  const corners = [[1, 1], [-1, 1], [1, -1], [-1, -1]];
  for (const [sx, sy] of corners) {
    const grp = new THREE.Group();
    let x = (sx * WW) / 2, y = (sy * WH) / 2;
    for (let j = 0; j < 4; j++) {
      const len = 0.05 + hash(j, sx * 3 + sy) * 0.04;
      const ang = Math.atan2(-sy, -sx) + (hash(j, sx + sy * 7) - 0.5) * 1.0;
      const seg = mesh(new THREE.BoxGeometry(len, 0.0035, 0.002), M.crack, false);
      seg.position.set(x + (Math.cos(ang) * len) / 2, y + (Math.sin(ang) * len) / 2, 0.003);
      seg.rotation.z = ang;
      seg.userData.order = j;
      grp.add(seg);
      x += Math.cos(ang) * len;
      y += Math.sin(ang) * len;
    }
    face.pane.add(grp);
    cracks.push(grp);
  }
  const tCut = c.e(0) + 0.2;
  const keys = [{ t: c.s(1) - 0.3, p: [0.5, 0.12, 1.55], l: [0, -0.02, 0] }, { t: c.e(1) + 0.5, p: [0.12, 0.04, 1.2], l: [0, -0.03, 0] }];
  return {
    scene,
    item: null,
    update(t) {
      if (t < tCut) {
        // Section: lots of air inside, little outside, arrows pushing out.
        splitBackdrop(new V3(-6, 0, -0.075), new V3(-6, 0, -0.5));
        camera.position.set(-6.0 - 2.5, 0.3, -0.04);
        camera.lookAt(-6, -0.06, -0.04);
        camera.fov = 42;
        camera.updateProjectionMatrix();
        camera.updateMatrixWorld(true);
        const s = k(t, c.s(0) + 0.2, c.s(0) + 1.2);
        inAir(t, 70);
        outAir(t, Math.round(8 + 62 * (1 - s)));
        const push = k(t, at(c, 0, 0.45), at(c, 0, 0.6));
        arrows.forEach((a, i) => {
          a.visible = push > 0.01;
          a.position.z = -0.46 + push * 0.18 + Math.sin(t * 7 + i) * 0.015;
          a.scale.setScalar(0.6 + 0.4 * push);
        });
        ui.label("in", "உள்ள: காத்து அதிகம்", new V3(-6, 0.4, -0.32), win(t, c.s(0) + 0.6, tCut, 0.3, 0.2), "cool");
        ui.label("out", "வெளிய: கம்மி", new V3(-6, -0.22, 0.26), win(t, c.s(0) + 0.3, tCut, 0.3, 0.2));
      } else {
        ui.backdrop = cabinBehind;
        glide(keys, t, 36);
        inAir(t, 0);
        outAir(t, 0);
        const st = k(t, c.s(1) + 0.1, at(c, 1, 0.45));
        corners.forEach(([sx, sy], i) => setSprite(glow[i], (sx * WW) / 2, (sy * WH) / 2, 0.02, 0.09 + 0.03 * Math.sin(t * 9 + i), 0.85 * st));
        const cr = k(t, at(c, 1, 0.55), at(c, 1, 0.85));
        cracks.forEach((g) => g.children.forEach((s) => (s.visible = cr * 4 > s.userData.order + 0.05)));
        face.group.position.x = cr > 0 && cr < 1 ? Math.sin(t * 70) * 0.004 : 0;
        ui.draw.push((X) => cross(X, 540, 420, 170, win(t, at(c, 1, 0.8), c.e(1) + 0.5, 0.15, 0.2)));
      }
    },
  };
}

/** 5–6. Acrylic replaces the glass and the corners round off; the load spreads evenly. */
function round(c) {
  const M = mats();
  const scene = new THREE.Scene();
  labLights(scene, [1.5, 2, 3]);
  const face = faceRig(scene);
  // The cracked glass leaves; the acrylic (bluer) comes in.
  const old = edges(mesh(paneGeo(WW, WH, R_SQ, 0.012), paneMat(0xbfe7ff, 0.45), false));
  scene.add(old);
  face.pane.material = paneMat(0x7fcbff, 0.55);
  const tIn0 = at(c, 0, 0.12), tIn1 = at(c, 0, 0.45), tR0 = at(c, 0, 0.55), tR1 = at(c, 0, 0.95);
  const keys = [{ t: c.s(0) - 0.4, p: [0.14, 0.06, 1.35], l: [0, -0.03, 0] }, { t: c.e(1) + 0.4, p: [-0.12, 0.04, 1.28], l: [0, -0.03, 0] }];
  return {
    scene,
    item: null,
    update(t) {
      ui.backdrop = cabinBehind;
      glide(keys, t, 36);
      const out = k(t, tIn0, tIn1);
      old.position.set(0, -out * 0.25, -0.03 + out * 0.5);
      old.rotation.x = out * 0.8;
      old.material.opacity = 0.5 * (1 - out);
      old.visible = out < 0.99;
      const inn = k(t, tIn0 + 0.25, tIn1 + 0.2);
      face.pane.position.z = -0.03 + (1 - inn) * 0.4;
      face.pane.visible = inn > 0.01;
      face.radius(lerp(R_SQ, R_ROUND, k(t, tR0, tR1)));
      ui.label("acr", "அக்ரிலிக்", new V3(0.1, 0.17, 0.0), win(t, tIn1, c.e(0) + 0.3, 0.3, 0.2), "cool");
      ui.draw.push((X, tt) => sparkles(X, 540, 860, 230, win(t, tR1 - 0.3, tR1 + 1.2, 0.2, 0.4), tt, 9, 4));
      // Line 6: even little arrows all round the edge, and a tick.
      const ev = win(t, c.s(1), c.e(1) + 0.4, 0.3, 0.2);
      if (ev > 0.003)
        ui.draw.push((X) => {
          for (let i = 0; i < 12; i++) {
            const a = (i / 12) * Math.PI * 2;
            const p = screen(new V3(Math.cos(a) * (WW / 2 + 0.03), Math.sin(a) * (WH / 2 + 0.03), 0.01));
            const c0 = screen(new V3(0, 0, 0.01));
            arrow(X, p.x, p.y, Math.atan2(p.y - c0.y, p.x - c0.x), 70, ev, "#ffb020", 16);
          }
          tick(X, 540, 420, 130, win(t, c.s(1) + 0.4, c.e(1) + 0.4, 0.15, 0.2));
        });
    },
  };
}

// ───────────── Section rig (backup, hole, names, push line 3) ─────────────
/**
 * The window wall cut through: skin (outside, +z) to lining (cabin, -z). `panes` 1–3: outer at
 * z = -0.02, middle at -0.06, inner (scratch) at -0.13. spread(k) pulls them apart for the exploded view.
 */
function sectionRig(scene, { panes = 3 } = {}) {
  const M = mats();
  const g = new THREE.Group();
  const D = 0.3; // depth of the cut piece along x
  const skinTop = box(D, 0.36, 0.03, M.skin, 0, WH / 2 + 0.18, -0.015);
  const skinBot = box(D, 0.36, 0.03, M.skin, 0, -WH / 2 - 0.18, -0.015);
  const frameTop = box(D, 0.05, 0.1, M.trim, 0, WH / 2 + 0.025, -0.07);
  const frameBot = box(D, 0.05, 0.1, M.trim, 0, -WH / 2 - 0.025, -0.07);
  const linTop = box(D, 0.36, 0.025, M.lining, 0, WH / 2 + 0.18, -0.15);
  const linBot = box(D, 0.36, 0.025, M.lining, 0, -WH / 2 - 0.18, -0.15);
  g.add(skinTop, skinBot, frameTop, frameBot, linTop, linBot);
  const P = [];
  const z = [-0.02, -0.065, -0.135];
  for (let i = 0; i < 3; i++) {
    const p = edges(mesh(new THREE.BoxGeometry(D - 0.01, WH, i === 2 ? 0.006 : 0.012), paneMat(i === 0 ? 0x5fbfff : i === 1 ? 0x8fd6ff : 0xcfeeff, 0.55), false), i === 0 ? 0x0f4f9a : 0x1d6fc0);
    p.position.z = z[i];
    p.visible = i < panes;
    g.add(p);
    P.push(p);
  }
  // The breather hole in the middle pane, low down: dark, with a bright ring so it reads.
  const hole = new THREE.Group();
  const bore = mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.016, 24), M.hole, false);
  bore.rotation.x = Math.PI / 2;
  const ring = mesh(new THREE.TorusGeometry(0.014, 0.0035, 10, 32), std(0xffd23c, { emissive: 0xffa000, emissiveIntensity: 0.6 }), false);
  hole.add(bore, ring);
  hole.position.set(0, -WH / 2 + 0.06, z[1]);
  hole.visible = false;
  P[1].add(hole);
  hole.position.set(0, -WH / 2 + 0.06, 0);
  scene.add(g);
  return {
    group: g,
    panes: P,
    hole,
    z,
    spread(x) {
      const zz = [z[0] + 0.1 * x, z[1], z[2] - 0.12 * x];
      P.forEach((p, i) => (p.position.z = zz[i]));
    },
  };
}

/** 7–8. A backup layer behind the first one; now both carry the load. */
function backup(c) {
  const M = mats();
  const scene = new THREE.Scene();
  labLights(scene, [-2, 3, 1]);
  const sec = sectionRig(scene, { panes: 2 });
  const inAir = air(scene, 60, M.airIn, [-0.14, 0.14, -0.4, 0.4, -0.62, -0.18]);
  const arrows = [-0.1, 0.04, 0.16].map((y) => {
    const a = arrow3(0.24);
    a.position.set(0, y, -0.5);
    scene.add(a);
    return a;
  });
  const tIn0 = at(c, 0, 0.4), tIn1 = at(c, 0, 0.7);
  const keys = [{ t: c.s(0) - 0.4, p: [-2.0, 0.55, 0.75], l: [0, -0.02, -0.18] }, { t: c.e(1) + 0.4, p: [-2.25, 0.4, -0.45], l: [0, -0.02, -0.22] }];
  return {
    scene,
    item: null,
    update(t) {
      splitBackdrop(new V3(0, 0, -0.075), new V3(0, 0, -0.5));
      glide(keys, t, 36);
      inAir(t, 60);
      // The middle (backup) pane slides in from the cabin side.
      const inn = k(t, tIn0, tIn1);
      sec.panes[1].visible = inn > 0.01;
      sec.panes[1].position.z = sec.z[1] - (1 - inn) * 0.45;
      // Line 7 starts with "what if this breaks too?": the outer pane shudders.
      sec.panes[0].position.x = t < at(c, 0, 0.3) ? Math.sin(t * 60) * 0.004 * win(t, c.s(0), at(c, 0, 0.3), 0.1, 0.1) : 0;
      // Line 8: arrows hit, both panes glow with the load.
      const load = k(t, c.s(1), c.s(1) + 0.6);
      arrows.forEach((a, i) => {
        a.visible = load > 0.01;
        a.position.z = -0.5 + load * 0.15 + Math.sin(t * 7 + i) * 0.012;
      });
      const pulse = 0.55 + 0.45 * Math.sin(t * 6);
      sec.panes[0].material.emissiveIntensity = load * pulse * 0.9;
      sec.panes[1].material.emissiveIntensity = load * pulse * 0.9;
      ui.draw.push((X) => cross(X, 540, 430, 110, win(t, c.s(0) + 0.1, at(c, 0, 0.35), 0.1, 0.2)));
      ui.label("bk", "பேக்கப்", new V3(0, WH / 2 + 0.04, sec.z[1] - 0.02), win(t, tIn1, c.e(0) + 0.2, 0.3, 0.2), "good");
      ui.label("both", "ரெண்டுமே தாங்குது", new V3(0, WH / 2 + 0.04, -0.04), win(t, c.s(1) + 0.4, c.e(1) + 0.4, 0.3, 0.2), "hot");
    },
  };
}

/** 9–10. A tiny hole in the inner (backup) layer: cabin air fills the gap; only the outer layer is loaded. */
function holeScene(c) {
  const M = mats();
  const scene = new THREE.Scene();
  labLights(scene, [-2, 3, 1]);
  const sec = sectionRig(scene, { panes: 2 });
  const inAir = air(scene, 60, M.airIn, [-0.14, 0.14, -0.4, 0.4, -0.62, -0.18]);
  const gapAir = air(scene, 26, M.airIn, [-0.13, 0.13, -0.17, 0.17, -0.055, -0.03], 0.008);
  const tHole = at(c, 0, 0.7);
  scene.updateMatrixWorld(true);
  const holeP = sec.hole.getWorldPosition(new V3());
  const keys = [{ t: c.s(0) - 0.4, p: [-1.5, 0.2, -0.55], l: [0, -0.08, -0.12] }, { t: c.e(0) + 0.3, p: [-0.85, -0.05, -0.4], l: [0, -0.12, -0.08] }, { t: c.e(1) + 0.4, p: [-2.0, 0.4, 0.45], l: [0, -0.04, -0.12] }];
  return {
    scene,
    item: null,
    update(t) {
      splitBackdrop(new V3(0, 0, -0.075), new V3(0, 0, -0.5));
      glide(keys, t, 36);
      inAir(t, 60);
      sec.hole.visible = t > tHole;
      // Air through the hole into the gap (line 10).
      const fill = k(t, c.s(1), c.s(1) + 1.6);
      gapAir(t, Math.round(26 * fill), (i, x, y, z) => {
        const born = hash(i, 8) * 1.4;
        const u = clamp01((t - c.s(1) - born) / 0.6);
        // From the hole outwards into the gap.
        return [lerp(holeP.x, x, u), lerp(holeP.y, y, u), lerp(holeP.z - 0.01, z, u)];
      });
      // Load: both glow at first; once the gap fills, only the outer pane.
      const pulse = 0.55 + 0.45 * Math.sin(t * 6);
      sec.panes[0].material.emissiveIntensity = 0.9 * pulse;
      sec.panes[1].material.emissiveIntensity = 0.9 * pulse * (1 - k(t, c.s(1) + 0.8, c.s(1) + 2));
      ui.draw.push((X, tt) => {
        const p = screen(holeP);
        sparkles(X, p.x, p.y, 70, win(t, tHole - 0.05, tHole + 1.0, 0.1, 0.4), tt, 7, 9);
      });
      ui.label("hole", "குட்டி ஓட்டை", holeP.clone().add(new V3(0, 0.0, -0.01)), win(t, tHole + 0.1, c.e(0) + 0.3, 0.25, 0.2), "good");
      ui.label("outer", "வெளி லேயர்: முழு அழுத்தம்", new V3(0, WH / 2 + 0.03, sec.z[0]), win(t, c.s(1) + 1.6, c.e(1) + 0.4, 0.3, 0.2), "hot");
      ui.draw.push((X) => tick(X, 540, 430, 120, win(t, c.e(1) - 0.6, c.e(1) + 0.4, 0.15, 0.2)));
    },
  };
}

/** 11. Moisture leaves through the same hole: the frost on the window clears. */
function fog(c) {
  const M = mats();
  const scene = new THREE.Scene();
  labLights(scene, [-1, 2, -3]);
  const face = faceRig(scene, { inside: true });
  face.radius(R_ROUND);
  face.pane.material = paneMat(0xa9dcff, 0.4);
  outsideView(scene, 5);
  // Frost: a white rounded sheet on the cabin side of the pane, fading out.
  const frostM = new THREE.MeshStandardMaterial({ color: 0xf4f8fb, roughness: 0.9, transparent: true, opacity: 0.92, depthWrite: false });
  const frost = mesh(paneGeo(WW - 0.004, WH - 0.004, R_ROUND - 0.002, 0.002), frostM, false);
  face.group.add(frost);
  frost.position.z = -0.015; // cabin side of the pane (the group is turned round)
  const drops = air(scene, 40, M.mist, [-0.12, 0.12, -0.17, 0.17, 0.05, 0.06], 0.006);
  const keys = [{ t: c.s(0) - 0.4, p: [0.12, 0.05, -1.45], l: [0, -0.02, 0] }, { t: c.e(0) + 0.4, p: [-0.1, 0.02, -1.25], l: [0, -0.02, 0] }];
  return {
    scene,
    item: null,
    update(t) {
      glide(keys, t, 36);
      const clear = k(t, at(c, 0, 0.3), at(c, 0, 0.95));
      frostM.opacity = 0.92 * (1 - clear);
      frost.visible = clear < 0.995;
      // Droplets drift to the hole (bottom centre) and out.
      drops(t, 40, (i, x, y, z) => {
        const u = clamp01((t - at(c, 0, 0.2) - hash(i, 5) * 1.2) / 1.1);
        return [lerp(x, 0, u), lerp(y, -WH / 2 + 0.06, u), 0.01];
      });
      ui.label("ok", "பனி இல்ல", new V3(0, WH / 2 + 0.04, -0.05), win(t, at(c, 0, 0.75), c.e(0) + 0.4, 0.25, 0.2), "good");
    },
  };
}

/** 12. The cabin: a passenger at the window; a thin scratch layer slides in where hands touch. */
function cabin(c) {
  const M = mats();
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0xe6d6bc);
  // Sky far behind the wall: only seen through the windows.
  const skyWall = new THREE.Mesh(new THREE.PlaneGeometry(14, 3), new THREE.MeshBasicMaterial({ color: 0x7dbcf5 }));
  skyWall.rotation.y = Math.PI / 2;
  skyWall.position.set(-5, 1.2, 0);
  scene.add(skyWall);
  const ceil = mesh(new THREE.PlaneGeometry(8, 8), M.lining, false);
  ceil.rotation.x = Math.PI / 2;
  ceil.position.y = 2.4;
  scene.add(ceil);
  lights(scene, { sun: [2, 3, 2.5], target: [0, 0.9, 0], color: 0xfff6ea, power: 1.7, hemi: [0xffffff, 0x8f98a8, 0.8], box: 3, env: 0.5 });
  const floor = mesh(new THREE.PlaneGeometry(8, 8), M.carpet);
  floor.rotation.x = -Math.PI / 2;
  scene.add(floor);
  // Side wall (window side at x = -0.55, seen from the aisle), with a row of windows.
  const wall = new THREE.Group();
  for (let i = -3; i <= 3; i++) {
    const w = mesh(wallGeo(0.95, 2.4, 0.06, WW, WH, R_ROUND), M.lining);
    w.position.set(i * 0.95, 1.2, 0);
    wall.add(w);
    const p = mesh(paneGeo(WW, WH, R_ROUND, 0.01), paneMat(0xa9dcff, 0.35), false);
    p.position.set(i * 0.95, 1.2, -0.03);
    wall.add(p);
  }
  wall.rotation.y = Math.PI / 2;
  wall.position.set(-0.6, 0, 0);
  scene.add(wall);
  const view = cloud(scene, -4, 0.6, 0.5, 0.9, 51);
  // The passenger, seated facing forward (+z); her seat is built round the pose (hips, feet), so she
  // sits IN it: bottom on the cushion, back on the backrest, feet on the floor.
  const pax = person("Casual_Female", { height: 1.6, colors: { Skin: SKIN.wheat, Shirt: 0xe2456a, Pants: 0x24324f, Hair: 0x1a1210 } });
  pax.group.position.set(-0.27, 0, 0.05);
  scene.add(pax.group);
  pax.pose("SitDown", 3);
  scene.updateMatrixWorld(true);
  const feet = pax.bones(/foot|toe/i);
  const footY = feet.length ? Math.min(...feet.map((b) => b.p.y)) : 0.06;
  pax.group.position.y -= footY - 0.07;
  scene.updateMatrixWorld(true);
  const hipB = pax.bones(/hip|pelvis/i)[0];
  const hip = hipB ? hipB.p : new V3(-0.27, 0.55, 0.05);
  const seatTop = hip.y - 0.075;
  const seatAt = (x, withPerson) => {
    const z = hip.z;
    box(0.52, 0.13, 0.5, M.seat, x, seatTop - 0.065, z + 0.1, scene); // cushion
    const back = box(0.52, 0.78, 0.12, M.seat, x, seatTop + 0.36, z - 0.2, scene); // backrest
    back.rotation.x = -0.1;
    box(0.4, 0.2, 0.13, M.seatDark, x, seatTop + 0.78, z - 0.24, scene); // headrest
    for (const s of [-1, 1]) box(0.05, 0.05, 0.42, M.seatDark, x + s * 0.285, seatTop + 0.2, z + 0.04, scene); // armrests
    box(0.4, seatTop - 0.13, 0.36, M.seatDark, x, (seatTop - 0.13) / 2, z + 0.05, scene); // base
    return withPerson;
  };
  seatAt(hip.x, true);
  seatAt(hip.x + 0.58, false);
  if (!hipB) console.warn("cabin: no hip bone found:", pax.bones(/./).map((b) => b.name).join(","));  // The thin scratch layer for the window beside her.
  const scratch = mesh(paneGeo(WW + 0.04, WH + 0.04, R_ROUND + 0.01, 0.004), paneMat(0xffffff, 0.45), false);
  scratch.rotation.y = Math.PI / 2;
  scene.add(scratch);
  const keys = [{ t: c.s(0) - 0.4, p: [3.0, 1.75, 2.9], l: [-0.4, 0.95, -0.1] }, { t: c.e(0) + 0.4, p: [2.2, 1.55, 1.9], l: [-0.55, 1.1, -0.05] }];
  return {
    scene,
    item: null,
    update(t) {
      glide(keys, t, 40);
      const s = k(t, at(c, 0, 0.45), at(c, 0, 0.8));
      scratch.position.set(-0.52 + (1 - s) * 0.5, 1.2, 0);
      scratch.visible = s > 0.01;
      view.position.z = 0.5 + Math.sin(t * 0.2) * 0.2;
      ui.label("scr", "மெல்லிய உள் லேயர்", new V3(-0.5, 1.2 + WH / 2 + 0.03, 0), win(t, at(c, 0, 0.75), c.e(0) + 0.4, 0.25, 0.2), "cool");
    },
  };
}

/** 13. All three layers apart, named, and the breather hole. */
function names(c) {
  const M = mats();
  const scene = new THREE.Scene();
  labLights(scene, [-2, 3, 1]);
  const sec = sectionRig(scene, { panes: 3 });
  sec.hole.visible = true;
  const keys = [{ t: c.s(0) - 0.4, p: [-1.8, 0.5, 0.7], l: [0, -0.02, -0.08] }, { t: c.e(0) + 0.3, p: [-2.0, 0.38, -0.25], l: [0, -0.03, -0.08] }];
  return {
    scene,
    item: null,
    update(t) {
      splitBackdrop(new V3(0, 0, -0.075), new V3(0, 0, -0.5));
      glide(keys, t, 36);
      sec.spread(k(t, c.s(0), c.s(0) + 0.8));
      sec.panes.forEach((p) => (p.material.emissiveIntensity = 0));
      const a = win(t, c.s(0) + 0.3, c.e(0) + 0.4, 0.25, 0.2);
      ui.label("o", "வெளி", new V3(0, WH / 2 + 0.03, sec.panes[0].position.z), a);
      ui.label("m", "நடு", new V3(0, WH / 2 + 0.03, sec.panes[1].position.z), a);
      ui.label("i", "உள்", new V3(0, WH / 2 + 0.03, sec.panes[2].position.z), a);
      const tName = at(c, 0, 0.55);
      const p = screen(sec.hole.getWorldPosition(new V3()));
      ui.draw.push((X, tt) => {
        sparkles(X, p.x, p.y, 60, win(t, tName - 0.2, c.e(0) + 0.4, 0.1, 0.3), tt, 6, 13);
        arrow(X, p.x, p.y + 230, -Math.PI / 2, 190, win(t, tName, c.e(0) + 0.4, 0.2, 0.2), "#ff9f1c", 26);
        nameTag(X, "ப்ரீதர் ஹோல்", 540, Math.min(1150, p.y + 330), win(t, tName, c.e(0) + 0.4, 0.2, 0.2));
      });
    },
  };
}

/**
 * The thumbnail frame (last 0.1 s) when the folder has no thumbnail picture: the rounded window with its
 * arrows (20.5 s) and a big question on top.
 */
export const THUMB = {
  at: 20.5,
  y: 130,
  lines: [
    { text: "Flight ஜன்னல்ல", kind: "ink", size: 92 },
    { text: "ஏன் இந்த <em>ஓட்டை?</em>", kind: "banner", size: 88 },
    // Bottom call-out (the user's thumbnail, 2026-12-16).
    { text: "வாங்க <em>தெரிஞ்சுக்கலாம்</em>", kind: "banner", size: 72, y: 1650, color: "#0b1d4a", stroke: "#030a1f", tilt: 0.025 },
  ],
};

export const SCENES = {
  hook: (c, tl) => hookScene(c, tl, "start"),
  outro: (c, tl) => hookScene(c, tl, "end"),
  glass: (c, tl) => apron(c, tl, "glass"),
  climb,
  push,
  round,
  backup,
  hole: holeScene,
  fog,
  cabin,
  names,
  loop: (c, tl) => apron(c, tl, "loop"),
};
