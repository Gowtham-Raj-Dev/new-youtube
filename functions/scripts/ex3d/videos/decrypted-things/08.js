/**
 * Decrypted Things 08 "Sky Blue Not Violet": why the daytime sky is blue and not violet.
 * Told as a build-it story: white sunlight → split into its colours → tiny air molecules scatter blue
 * and violet, red goes straight (Rayleigh scattering) → the sky fills with blue + violet → twist: violet
 * scatters even MORE (over 9x red), so the sky should be purple → fix 1: sunlight has less violet and
 * high air absorbs some → fix 2: our eyes barely respond to violet, strongly to blue → the mix looks
 * like blue + white = light blue sky → bonus: at sunset the long path scatters the blue away → noon
 * again → loops back to the hook.
 *
 * Sets: a toy sky dome over a little town with a girl (hook, dome, purple, reveal, outro), a floating
 * sunbeam diagram (sun), a molecule field with coloured light rods (air), scattering bars (chart),
 * sunlight-supply bars under a high air layer (supply), a giant eye with three sensor cups and level
 * bars (eye) and a long evening path (sunset). People: Quaternius CC0.
 */
import { THREE, V3, ui, camera, W, H, clamp01, ease, lerp, k, win, fract, hash, lights, box, glide } from "/core.js";
import { loadPeople, person, SKIN } from "/kit/people.js";
import { cross, tick, arrow, sparkles, nameTag } from "/kit/icons.js";

export async function preload() {
  await loadPeople(["Casual_Female"]);
}

// ───────────── shared bits ─────────────
const at = (c, i, f) => c.s(i) + (c.e(i) - c.s(i)) * f;
const screen = (v) => {
  const p = v.clone().project(camera);
  return { x: ((p.x + 1) / 2) * W, y: ((1 - p.y) / 2) * H };
};
const std = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.55, metalness: 0, ...o });
/** Rainbow, red → violet. */
const COL = { red: 0xff3b30, orange: 0xff8a1f, yellow: 0xffd60a, green: 0x34c759, blue: 0x1e7bff, indigo: 0x4b3fd6, violet: 0x9b30ff };
const RAINBOW = [COL.red, COL.orange, COL.yellow, COL.green, COL.blue, COL.indigo, COL.violet];
const MAT = {};
function mats() {
  if (MAT.grass) return MAT;
  MAT.grass = std(0x8fd16a, { roughness: 0.95 });
  MAT.road = std(0xd9cdb4, { roughness: 0.95 });
  MAT.leaf = std(0x2f9e4f, { roughness: 0.8 });
  MAT.trunk = std(0x8a5a32, { roughness: 0.9 });
  MAT.wallA = std(0xfff3e0, { roughness: 0.8 });
  MAT.wallB = std(0xffd9a8, { roughness: 0.8 });
  MAT.roofA = std(0xe2456a, { roughness: 0.6 });
  MAT.roofB = std(0x2a6fdb, { roughness: 0.6 });
  MAT.sun = std(0xffc61a, { roughness: 0.4, emissive: 0xffa000, emissiveIntensity: 0.55 });
  MAT.sunRing = std(0xff8a1f, { roughness: 0.4, emissive: 0xff6a00, emissiveIntensity: 0.3 });
  MAT.mol = std(0x7f93ab, { roughness: 0.35 });
  MAT.base = std(0xffffff, { roughness: 0.5 });
  MAT.slot = std(0xe3e8ef, { roughness: 0.7 });
  MAT.beam = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.3, emissive: 0xffffff, emissiveIntensity: 0.35, transparent: true, opacity: 0.85 });
  MAT.rod = RAINBOW.map((c) => std(c, { roughness: 0.35, emissive: c, emissiveIntensity: 0.25 }));
  MAT.cloud = std(0xffffff, { roughness: 1 });
  MAT.eye = std(0xffffff, { roughness: 0.25 });
  MAT.iris = std(0x7a4a22, { roughness: 0.4 });
  MAT.pupil = std(0x0d0d12, { roughness: 0.2 });
  MAT.nerve = std(0xffb3a8, { roughness: 0.6 });
  MAT.brainBase = std(0x2b3a55, { roughness: 0.6 });
  return MAT;
}
function mesh(g, m, shadow = true) {
  const o = new THREE.Mesh(g, m);
  o.castShadow = o.receiveShadow = shadow;
  return o;
}
/** Vertical gradient painter for ui.backdrop (top → bottom). */
const grad = (top, bottom) => (X) => {
  const g = X.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, top);
  g.addColorStop(1, bottom);
  X.fillStyle = g;
  X.fillRect(0, 0, W, H);
};
/** Mix two "#rrggbb" colours (f 0–1) into an rgb() string. */
function mixHex(a, b, f) {
  const pa = [1, 3, 5].map((i) => parseInt(a.slice(i, i + 2), 16));
  const pb = [1, 3, 5].map((i) => parseInt(b.slice(i, i + 2), 16));
  return `rgb(${pa.map((v, j) => Math.round(v + (pb[j] - v) * f)).join(",")})`;
}
/** Soft toy lights for diagram shots. */
function labLights(scene, sun = [-2, 4, 3], target = [0, 1, 0], box3 = 4) {
  return lights(scene, { sun, target, color: 0xffffff, power: 1.9, hemi: [0xffffff, 0x8a93a6, 0.8], box: box3, env: 0.5 });
}
/** A toy cloud: a cluster of squashed spheres. */
function cloud(scene, x, y, z, s = 1, seed = 1) {
  const g = new THREE.Group();
  for (let i = 0; i < 6; i++) {
    const r = (0.45 + hash(i, seed) * 0.45) * s;
    const b = mesh(new THREE.SphereGeometry(r, 20, 14), mats().cloud, false);
    b.position.set((i - 2.5) * 0.55 * s + (hash(i, seed + 1) - 0.5) * 0.3 * s, hash(i, seed + 2) * 0.35 * s, (hash(i, seed + 3) - 0.5) * 0.5 * s);
    b.scale.y = 0.72;
    g.add(b);
  }
  g.position.set(x, y, z);
  scene.add(g);
  return g;
}
/** The toy sun: a yellow ball with an orange ring. */
function sunBall(scene, r = 1) {
  const M = mats();
  const g = new THREE.Group();
  g.add(mesh(new THREE.SphereGeometry(r, 32, 20), M.sun, false));
  const ring = mesh(new THREE.TorusGeometry(r * 1.28, r * 0.07, 12, 64), M.sunRing, false);
  g.add(ring);
  g.userData.ring = ring;
  scene.add(g);
  return g;
}
const UP = new V3(0, 1, 0);
const _a = new V3(), _b = new V3(), _d = new V3(), _q = new THREE.Quaternion(), _m = new THREE.Matrix4(), _s = new V3(), _c = new THREE.Color();
/** A rod (unit cylinder along y, centred) stretched from point a to point b. */
function rodMesh(mat, r) {
  return mesh(new THREE.CylinderGeometry(r, r, 1, 20), mat, false);
}
function span(m, a, b, rScale = 1) {
  _d.subVectors(b, a);
  const len = _d.length();
  m.visible = len > 0.01;
  if (!m.visible) return;
  m.position.addVectors(a, b).multiplyScalar(0.5);
  m.quaternion.setFromUnitVectors(UP, _d.multiplyScalar(1 / len));
  m.scale.set(rScale, len, rScale);
}
/**
 * Light "dashes" (short photon streaks) as one instanced mesh with a colour per instance.
 * set(i, pos, dirQuat, scale) / hide(i), then done().
 */
function dashPool(scene, n, len = 0.36, r = 0.035) {
  const m = new THREE.InstancedMesh(new THREE.CylinderGeometry(r, r, len, 8), new THREE.MeshBasicMaterial({ color: 0xffffff }), n);
  m.frustumCulled = false;
  m.castShadow = false;
  for (let i = 0; i < n; i++) m.setColorAt(i, _c.set(0xffffff));
  scene.add(m);
  return {
    mesh: m,
    color(i, hex) {
      m.setColorAt(i, _c.set(hex));
      m.instanceColor.needsUpdate = true;
    },
    set(i, x, y, z, q, s) {
      _a.set(x, y, z);
      _s.set(s, s, s);
      m.setMatrixAt(i, _m.compose(_a, q, _s));
    },
    hide(i) {
      _a.set(0, -99, 0);
      _s.set(0.0001, 0.0001, 0.0001);
      m.setMatrixAt(i, _m.compose(_a, _q.identity(), _s));
    },
    done() {
      m.instanceMatrix.needsUpdate = true;
    },
  };
}
/** A random unit direction and its rotation from +y, from hash seeds. */
function randDir(i, seed, upOnly = false) {
  const u = hash(i, seed) * 2 - 1;
  const th = hash(i, seed + 1) * Math.PI * 2;
  const s = Math.sqrt(1 - u * u);
  const d = new V3(s * Math.cos(th), upOnly ? Math.abs(u) * 0.8 + 0.2 : u, s * Math.sin(th)).normalize();
  return { d, q: new THREE.Quaternion().setFromUnitVectors(UP, d) };
}
/** Air molecules as instanced balls jiggling in a box; returns update(t, count). */
function molecules(scene, n, box3, r = 0.1, seed = 1) {
  const m = new THREE.InstancedMesh(new THREE.SphereGeometry(r, 16, 12), mats().mol, n);
  m.frustumCulled = false;
  m.castShadow = false;
  scene.add(m);
  const [x0, x1, y0, y1, z0, z1] = box3;
  const pos = [];
  for (let i = 0; i < n; i++) pos.push(new V3(lerp(x0, x1, hash(i, seed)), lerp(y0, y1, hash(i, seed + 1)), lerp(z0, z1, hash(i, seed + 2))));
  const id = new THREE.Quaternion();
  return {
    pos,
    update(t, count = n, scale = 1) {
      for (let i = 0; i < n; i++) {
        if (i >= count || scale < 0.002) {
          _a.set(0, -99, 0);
          _s.set(0.0001, 0.0001, 0.0001);
        } else {
          const p = pos[i];
          _a.set(p.x + Math.sin(t * 2.1 + i) * 0.03, p.y + Math.cos(t * 1.7 + i * 1.3) * 0.03, p.z + Math.sin(t * 1.9 + i * 0.7) * 0.03);
          _s.set(scale, scale, scale);
        }
        m.setMatrixAt(i, _m.compose(_a, id, _s));
      }
      m.instanceMatrix.needsUpdate = true;
    },
  };
}
/** A round colour chip with a word under it (2D). */
function chip(X, x, y, r, col, text, a, s = 1) {
  if (a < 0.003) return;
  X.save();
  X.globalAlpha = a;
  X.translate(x, y);
  X.scale(s, s);
  X.fillStyle = col;
  X.strokeStyle = "#ffffff";
  X.lineWidth = 10;
  X.shadowColor = "rgba(0,0,0,.25)";
  X.shadowBlur = 14;
  X.beginPath();
  X.arc(0, 0, r, 0, Math.PI * 2);
  X.fill();
  X.shadowColor = "transparent";
  X.stroke();
  if (text) {
    X.font = `${Math.round(r * 0.62)}px "Head"`;
    X.textAlign = "center";
    X.lineJoin = "round";
    X.lineWidth = 12;
    X.strokeStyle = "#14213d";
    X.strokeText(text, 0, r + r * 0.78);
    X.fillStyle = "#ffffff";
    X.fillText(text, 0, r + r * 0.78);
  }
  X.restore();
}
/** Big outlined 2D text. */
function bigText(X, text, x, y, font, fill, a, stroke = "#14213d", lw = 16) {
  if (a < 0.003) return;
  X.save();
  X.globalAlpha = a;
  X.font = font;
  X.textAlign = "center";
  X.lineJoin = "round";
  X.lineWidth = lw;
  X.strokeStyle = stroke;
  X.strokeText(text, x, y);
  X.fillStyle = fill;
  X.fillText(text, x, y);
  X.restore();
}

// ───────────── The sky dome set (hook, dome, purple, reveal, outro) ─────────────
const DR = 3.6; // dome radius
const SKY = { clear: 0xdfeaf5, mix: 0x6f7dff, purple: 0x9b45ff, blue: 0x2f95ff };
function town(scene) {
  const M = mats();
  const ground = mesh(new THREE.PlaneGeometry(80, 80), M.grass);
  ground.rotation.x = -Math.PI / 2;
  scene.add(ground);
  const road = mesh(new THREE.PlaneGeometry(1.1, 40), M.road);
  road.rotation.x = -Math.PI / 2;
  road.rotation.z = 0.35;
  road.position.set(0.6, 0.005, 0);
  scene.add(road);
  const tree = (x, z, s = 1) => {
    const t = mesh(new THREE.CylinderGeometry(0.07 * s, 0.09 * s, 0.5 * s, 10), M.trunk);
    t.position.set(x, 0.25 * s, z);
    const c = mesh(new THREE.ConeGeometry(0.42 * s, 1.1 * s, 16), M.leaf);
    c.position.set(x, 0.95 * s, z);
    scene.add(t, c);
  };
  const house = (x, z, rot, wall, roof, s = 1) => {
    const g = new THREE.Group();
    g.add(box(0.9 * s, 0.7 * s, 0.8 * s, wall, 0, 0.35 * s, 0));
    const r = mesh(new THREE.ConeGeometry(0.75 * s, 0.55 * s, 4), roof);
    r.position.y = 0.7 * s + 0.27 * s;
    r.rotation.y = Math.PI / 4;
    g.add(r);
    g.position.set(x, 0, z);
    g.rotation.y = rot;
    scene.add(g);
  };
  tree(-2.2, -0.6, 1.1);
  tree(-1.6, 1.4, 0.9);
  tree(2.4, -1.2, 1.0);
  tree(2.0, 1.6, 0.8);
  tree(-5.5, -3, 1.4);
  tree(6, -4, 1.5);
  tree(-7, 2, 1.3);
  house(-1.0, -1.9, 0.3, M.wallA, M.roofA);
  house(1.6, -2.4, -0.4, M.wallB, M.roofB, 1.1);
  house(5.2, 0.5, 0.2, M.wallA, M.roofB, 1.2);
  house(-5.0, 0.2, -0.3, M.wallB, M.roofA, 1.1);
}
function domeScene(c, tl, mode) {
  const M = mats();
  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(0xe9eff6, 22, 55);
  lights(scene, { sun: [-4, 9, 5], target: [0, 1, 0], color: 0xfff6e6, power: 2.6, hemi: [0xffffff, 0x8a9a80, 0.9], box: 6, env: 0.6 });
  town(scene);
  const girl = person("Casual_Female", { height: 1.25, colors: { Skin: SKIN.wheat, Shirt: 0xffb020, Pants: 0x24324f, Hair: 0x1a1210 } });
  girl.group.position.set(0.3, 0, 1.2);
  girl.group.rotation.y = 0.5;
  scene.add(girl.group);
  // The dome: the "sky" over the town.
  const domeM = new THREE.MeshPhysicalMaterial({ color: SKY.blue, roughness: 0.15, metalness: 0, clearcoat: 1, transparent: true, opacity: 0.42, side: THREE.DoubleSide, depthWrite: false });
  const dome = new THREE.Mesh(new THREE.SphereGeometry(DR, 64, 32, 0, Math.PI * 2, 0, Math.PI / 2), domeM);
  dome.renderOrder = 2;
  scene.add(dome);
  const rim = mesh(new THREE.TorusGeometry(DR, 0.05, 10, 96), M.base, false);
  rim.rotation.x = Math.PI / 2;
  rim.position.y = 0.03;
  scene.add(rim);
  // The sun up and to the left, and its white beam into the dome.
  const SUN = new V3(-3.6, 4.7, -5.5);
  const sun = sunBall(scene, 0.95);
  sun.position.copy(SUN);
  const beam = rodMesh(M.beam, 0.16);
  scene.add(beam);
  const beamEnd = new V3(0.2, 0.05, 0.6);
  // Scattered blue/violet dashes all over the dome.
  const N = 170;
  const pool = dashPool(scene, N, 0.34, 0.03);
  const violetShare = mode === "purple" ? 0.7 : 0.38;
  const D = [];
  for (let i = 0; i < N; i++) {
    const rr = DR * 0.92 * Math.cbrt(0.15 + 0.85 * hash(i, 71));
    const th = hash(i, 72) * Math.PI * 2;
    const ph = Math.acos(hash(i, 73) * 0.92 + 0.05); // from the top
    const p = new V3(rr * Math.sin(ph) * Math.cos(th), Math.max(0.35, rr * Math.cos(ph)), rr * Math.sin(ph) * Math.sin(th));
    D.push({ p, ...randDir(i, 74), ph: hash(i, 76), sp: 0.5 + hash(i, 77) * 0.5 });
    pool.color(i, hash(i, 75) < violetShare ? COL.violet : hash(i, 78) < 0.3 ? COL.indigo : COL.blue);
  }
  scene.updateMatrixWorld(true);
  // Per mode: dome colour from → to, dashes, camera.
  const cA = new THREE.Color(), cB = new THREE.Color();
  let col0 = SKY.blue, col1 = SKY.blue, tC0 = 0, tC1 = 1, fill0 = 1, fill1 = 1, keys;
  const tEnd = c.e(c.n - 1);
  if (mode === "hook" || mode === "end") {
    const t0 = mode === "end" ? c.s(0) - 0.35 : 0;
    keys = [{ t: t0, p: [0.0, 6.4, 22.5], l: [0, 2.1, 0] }, { t: c.e(0) + 0.3, p: [0.6, 5.2, 19.6], l: [0, 2.2, 0] }];
  } else if (mode === "fill") {
    col0 = SKY.clear;
    col1 = SKY.mix;
    tC0 = c.s(0) + 0.1;
    tC1 = at(c, 0, 0.9);
    fill0 = 0;
    keys = [{ t: c.s(0) - 0.4, p: [3.6, 1.6, 8.5], l: [0, 2.6, 0] }, { t: tEnd + 0.5, p: [-2.5, 5.0, 19.5], l: [0, 2.2, 0] }];
  } else if (mode === "purple") {
    col0 = SKY.mix;
    col1 = SKY.purple;
    tC0 = at(c, 0, 0.1);
    tC1 = at(c, 0, 0.6);
    keys = [{ t: c.s(0) - 0.4, p: [-5.5, 4.4, 17.5], l: [0, 2.2, 0] }, { t: tEnd + 0.5, p: [-3.2, 5.6, 19.8], l: [0, 2.3, 0] }];
  } else {
    // reveal
    col0 = SKY.purple;
    col1 = SKY.blue;
    tC0 = at(c, 0, 0.45);
    tC1 = at(c, 0, 0.95);
    keys = [{ t: c.s(0) - 0.4, p: [5.0, 5.0, 18.5], l: [0, 2.0, 0] }, { t: tEnd + 0.5, p: [1.0, 5.6, 20.5], l: [0, 2.1, 0] }];
  }
  cA.set(col0);
  cB.set(col1);
  const tEq = at(c, 0, 0.12), tEq2 = at(c, 0, 0.45);
  return {
    scene,
    update(t) {
      ui.backdrop = grad("#f8fafd", "#e6edf5");
      glide(keys, t, 40);
      const cf = k(t, tC0, tC1);
      domeM.color.copy(cA).lerp(cB, cf);
      domeM.opacity = mode === "fill" ? lerp(0.16, 0.48, cf) : 0.5;
      sun.userData.ring.rotation.z = t * 0.3;
      sun.lookAt(camera.position);
      // The beam from the sun to the ground.
      span(beam, SUN, beamEnd);
      // Dashes zip about, more of them as the sky fills.
      const fill = mode === "fill" ? k(t, c.s(0), at(c, 0, 0.85)) : 1;
      const count = Math.round(N * lerp(fill0, fill1, fill));
      for (let i = 0; i < N; i++) {
        if (i >= count) {
          pool.hide(i);
          continue;
        }
        const d = D[i];
        const u = fract(t * d.sp + d.ph);
        const s = Math.sin(u * Math.PI);
        pool.set(i, d.p.x + d.d.x * (u - 0.5) * 0.9, d.p.y + d.d.y * (u - 0.5) * 0.9, d.p.z + d.d.z * (u - 0.5) * 0.9, d.q, Math.max(0.001, s));
      }
      pool.done();
      // The girl: looks about; cheers on the reveal.
      if (mode === "reveal" && t > c.s(1)) {
        const w = Math.min(1, (t - c.s(1)) * 3);
        girl.blend([["Victory", (t - c.s(1)) * 1.1, w], ["Idle", t, 1 - w]]);
      } else girl.pose("Idle", t);
      // Overlays per mode.
      if (mode === "hook" || mode === "end") {
        const a = win(t, c.s(0) + 0.1, c.e(0) + 0.8, 0.25, 0.3);
        const pop = 0.7 + 0.3 * ease(clamp01((t - c.s(0) - 0.1) / 0.35));
        ui.draw.push((X) => {
          chip(X, 320, 330, 92, "#9b30ff", "ஊதா", a, pop);
          chip(X, 740, 330, 92, "#2f8bff", "நீலம்", a, pop);
          cross(X, 320, 330, 150, win(t, at(c, 0, 0.3), c.e(0) + 0.8, 0.15, 0.3));
          tick(X, 740, 330, 140, win(t, at(c, 0, 0.55), c.e(0) + 0.8, 0.15, 0.3));
        });
      } else if (mode === "fill") {
        ui.label("mix", "நீலம் + ஊதா", new V3(0, DR + 0.05, 0), win(t, at(c, 0, 0.4), tEnd + 0.5, 0.3, 0.2), "cool");
      } else if (mode === "purple") {
        const a = win(t, at(c, 0, 0.35), tEnd + 0.6, 0.2, 0.2);
        const wob = 1 + 0.06 * Math.sin(t * 6);
        ui.draw.push((X) => {
          X.save();
          X.translate(540, 360);
          X.scale(wob, wob);
          bigText(X, "?", 0, 90, '300px "Pop"', "#b05cff", a, "#ffffff", 22);
          X.restore();
        });
        ui.label("pur", "ஊதா வானம்?", new V3(0, DR + 0.05, 0), win(t, at(c, 0, 0.5), tEnd + 0.6, 0.3, 0.2), "hot");
      } else {
        // reveal: violet + blue = blue + white
        const a1 = win(t, tEq, tEnd + 0.6, 0.25, 0.2), a2 = win(t, tEq2, tEnd + 0.6, 0.25, 0.2);
        ui.draw.push((X, tt) => {
          chip(X, 135, 300, 62, "#9b30ff", "ஊதா", a1);
          bigText(X, "+", 235, 325, '90px "Pop"', "#ffffff", a1);
          chip(X, 335, 300, 62, "#2f6bff", "நீலம்", a1);
          bigText(X, "=", 455, 325, '90px "Pop"', "#ffd23c", a2);
          chip(X, 575, 300, 62, "#2f6bff", "நீலம்", a2);
          bigText(X, "+", 675, 325, '90px "Pop"', "#ffffff", a2);
          chip(X, 785, 300, 62, "#ffffff", "வெள்ளை", a2);
          const a3 = win(t, c.s(1), tEnd + 0.6, 0.2, 0.2);
          tick(X, 870, 620, 110, a3);
          sparkles(X, 540, 860, 300, a3, tt, 9, 5);
        });
        ui.label("lb", "லைட் நீலம்", new V3(0, DR + 0.05, 0), win(t, c.s(1) + 0.1, tEnd + 0.6, 0.3, 0.2), "good");
      }
    },
  };
}

// ───────────── 2–3. The sunbeam: white light, then split into its colours ─────────────
function sunScene(c) {
  const M = mats();
  const scene = new THREE.Scene();
  labLights(scene, [-3, 6, 5], [0, 1, 0], 6);
  cloud(scene, -2.4, 3.2, -3, 0.8, 11);
  cloud(scene, 2.6, -1.2, -4, 1.0, 13);
  cloud(scene, -2.2, -3.0, -2, 0.7, 17);
  const TOP = 4.2, BOT = -3.6;
  const sun = sunBall(scene, 1.15);
  sun.position.set(0, TOP + 0.6, 0);
  const beam = rodMesh(M.beam, 0.42);
  scene.add(beam);
  const rods = RAINBOW.map((cl, i) => {
    const r = rodMesh(M.rod[i], 0.085);
    scene.add(r);
    return r;
  });
  const tB0 = at(c, 0, 0.15), tB1 = at(c, 0, 0.75);
  const tS0 = at(c, 1, 0.1), tS1 = at(c, 1, 0.55);
  const keys = [
    { t: c.s(0) - 0.4, p: [1.2, 2.4, 11.5], l: [0, 1.6, 0] },
    { t: c.e(0), p: [0.6, 1.6, 13.0], l: [0, 1.5, 0] },
    { t: c.e(1) + 0.5, p: [-0.4, 1.8, 14.5], l: [0, 1.5, 0] },
  ];
  return {
    scene,
    update(t) {
      ui.backdrop = grad("#cfe8ff", "#f6fbff");
      glide(keys, t, 38);
      sun.userData.ring.rotation.z = t * 0.3;
      sun.lookAt(camera.position);
      // Line 2: a white beam shoots down from the sun.
      const g = k(t, tB0, tB1);
      const sp = k(t, tS0, tS1);
      const yEnd = lerp(TOP, BOT, g);
      _a.set(0, TOP, 0);
      _b.set(0, yEnd, 0);
      span(beam, _a, _b, Math.max(0.001, 1 - sp));
      beam.visible = beam.visible && sp < 0.99;
      // Line 3: it opens into seven coloured rods.
      rods.forEach((r, i) => {
        const x = (i - 3) * 0.24 * sp;
        _a.set(x * 0.25, TOP, 0);
        _b.set(x, yEnd, 0);
        span(r, _a, _b, Math.max(0.001, sp));
      });
      ui.label("white", "வெள்ளை வெளிச்சம்", new V3(0, 0.4, 0), win(t, tB1 - 0.2, tS0 + 0.3, 0.3, 0.2));
      ui.label("all", "எல்லா கலரும்", new V3(0.72, -2.2, 0), win(t, tS1, c.e(1) + 0.5, 0.3, 0.2), "good");
      const sa = win(t, tS1 - 0.1, tS1 + 1.2, 0.1, 0.4);
      if (sa > 0.003)
        ui.draw.push((X, tt) => {
          const p = screen(new V3(0, -0.5, 0));
          sparkles(X, p.x, p.y, 220, sa, tt, 9, 3);
        });
    },
  };
}

// ───────────── 4–7. Air: tiny molecules; red goes straight, blue + violet scatter ─────────────
function airScene(c) {
  const M = mats();
  const scene = new THREE.Scene();
  labLights(scene, [-3, 6, 5], [0, 0.5, 0], 6);
  const TOP = 5.5, FT = 1.6, FB = -1.2, BOT = -4.5; // rods from TOP; the molecule field FT…FB
  const mol = molecules(scene, 60, [-1.7, 1.7, FB, FT, -1.0, 1.0], 0.1, 5);
  // The light wave for scale (red, long) beside one molecule.
  const wavePts = [];
  for (let i = 0; i <= 120; i++) {
    const x = -1.8 + (i / 120) * 3.6;
    wavePts.push(new V3(x, Math.sin((x / 1.6) * Math.PI * 2) * 0.28, 0));
  }
  const wave = mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(wavePts), 200, 0.045, 10), M.rod[0], false);
  wave.position.set(0, 2.85, 1.2);
  scene.add(wave);
  const bigMol = mesh(new THREE.SphereGeometry(0.1, 16, 12), M.mol, false);
  bigMol.position.set(0.95, 2.85, 1.2);
  scene.add(bigMol);
  const rods = RAINBOW.map((cl, i) => {
    const r = rodMesh(M.rod[i], 0.075);
    scene.add(r);
    return r;
  });
  const X0 = (i) => (i - 3) * 0.24;
  // Scattered dashes from the molecules (blue, indigo, violet only).
  const N = 150;
  const pool = dashPool(scene, N, 0.3, 0.03);
  const SD = [];
  const top = mol.pos.map((p, i) => i).filter((i) => mol.pos[i].y > 0.1);
  for (let i = 0; i < N; i++) {
    SD.push({ m: top[i % top.length], ...randDir(i, 91), ph: hash(i, 93), sp: 0.55 + hash(i, 94) * 0.5 });
    pool.color(i, [COL.blue, COL.indigo, COL.violet][i % 3]);
  }
  // Times.
  const tR0 = c.s(0), tR1 = at(c, 0, 0.55); // rods come down to the field
  const tW = at(c, 0, 0.3);
  const tRed0 = c.s(1), tRed1 = at(c, 1, 0.6); // warm rods go through
  const tSc0 = c.s(2), tSc1 = at(c, 2, 0.5); // blue + violet scatter
  const tName = at(c, 3, 0.25);
  const keys = [
    { t: c.s(0) - 0.4, p: [1.0, 3.4, 10.5], l: [0, 1.8, 0] },
    { t: c.e(0), p: [0.6, 2.2, 11.5], l: [0, 1.0, 0] },
    { t: c.e(1), p: [-0.6, 0.0, 13.0], l: [0, -0.3, 0] },
    { t: c.e(2), p: [0.9, 1.4, 11.0], l: [0, 0.6, 0] },
    { t: c.e(3) + 0.5, p: [0.2, 1.0, 13.5], l: [0, 0.2, 0] },
  ];
  const redEnd = new V3(X0(0), -2.6, 0);
  return {
    scene,
    update(t) {
      ui.backdrop = grad("#eef2f8", "#dbe3ee");
      glide(keys, t, 38);
      mol.update(t, 60, k(t, c.s(0) - 0.3, c.s(0) + 0.4));
      // Line 4: the wave and one molecule for scale.
      const wa = win(t, tW, c.e(0) + 0.2, 0.3, 0.3);
      wave.visible = bigMol.visible = wa > 0.01;
      wave.scale.setScalar(Math.max(0.001, wa));
      bigMol.scale.setScalar(Math.max(0.001, wa));
      wave.position.x = Math.sin(t * 2) * 0.05;
      // Rods: all come down to the field; then warm ones go on through; cool ones stop in it.
      const down = k(t, tR0, tR1);
      const through = k(t, tRed0, tRed1);
      const cool = k(t, tSc0, tSc0 + 0.5);
      rods.forEach((r, i) => {
        const warm = i <= 3;
        let y = lerp(TOP, FT, down);
        if (warm) y = lerp(y, BOT, through);
        else y = lerp(y, 0.6, cool);
        // Green goes through but a little thinner; blue/violet thin out as they scatter.
        const thin = warm ? (i === 3 ? 0.8 : 1) : 1 - 0.35 * cool;
        _a.set(X0(i), TOP, 0);
        _b.set(X0(i), y, 0);
        span(r, _a, _b, thin);
      });
      // Line 6: dashes fly off the molecules in every direction.
      const sc = k(t, tSc0, tSc1);
      const count = Math.round(N * sc);
      for (let i = 0; i < N; i++) {
        if (i >= count) {
          pool.hide(i);
          continue;
        }
        const d = SD[i];
        const p = mol.pos[d.m];
        const u = fract(t * d.sp + d.ph);
        const L = 0.2 + u * 2.4;
        pool.set(i, p.x + d.d.x * L, p.y + d.d.y * L, p.z + d.d.z * L, d.q, Math.max(0.001, Math.sin(u * Math.PI) * 1.1));
      }
      pool.done();
      ui.label("wave", "ஒளி அலை", new V3(-0.8, 3.2, 1.2), wa, "hot");
      ui.label("mol", "மூலக்கூறு", new V3(0.95, 2.95, 1.2), win(t, tW + 0.4, c.e(0) + 0.2, 0.3, 0.3), "cool");
      ui.label("red", "சிவப்பு: நேரா", redEnd, win(t, tRed1 - 0.2, c.e(1) + 0.3, 0.3, 0.2), "hot");
      ui.label("sc", "நீலம், ஊதா: சிதறல்", new V3(0.6, 1.6, 0.5), win(t, tSc1, c.e(2) + 0.3, 0.3, 0.2), "cool");
      const na = win(t, tName, c.e(3) + 0.5, 0.2, 0.2);
      if (na > 0.003)
        ui.draw.push((X, tt) => {
          sparkles(X, 540, 330, 260, win(t, tName - 0.1, tName + 1.1, 0.1, 0.4), tt, 8, 7);
          nameTag(X, "ரேலி ஸ்கேட்டரிங்", 540, 330, na);
        });
    },
  };
}

// ───────────── 9–10. How much each colour scatters: violet tallest, over 9x red ─────────────
/** 7 bars on a white base (left red → right violet). heights in units; returns { bars, top(i) }. */
function barRow(scene, hts, { w = 0.36, gap = 0.5, slot = 0 } = {}) {
  const M = mats();
  box(gap * 7 + 0.3, 0.14, 0.8, M.base, 0, -0.07, 0, scene);
  const bars = RAINBOW.map((cl, i) => {
    const x = (i - 3) * gap;
    if (slot) box(w + 0.08, slot, 0.06, M.slot, x, slot / 2, -0.24, scene);
    const geo = new THREE.BoxGeometry(w, 1, w);
    geo.translate(0, 0.5, 0);
    const b = mesh(geo, M.rod[i]);
    b.position.set(x, 0, 0);
    scene.add(b);
    return b;
  });
  return {
    bars,
    set(i, h) {
      bars[i].visible = h > 0.004;
      bars[i].scale.y = Math.max(0.001, h);
    },
    top: (i, h) => new V3((i - 3) * gap, h, 0),
  };
}
function chartScene(c) {
  const scene = new THREE.Scene();
  labLights(scene, [-2, 6, 5], [0, 1.4, 0], 4);
  // ∝ 1/λ⁴, violet = 3: red 0.32 … violet 3.0 (≈ 9.4x).
  const HT = [0.32, 0.52, 0.68, 0.97, 1.57, 2.05, 3.0];
  const row = barRow(scene, HT);
  const keys = [
    { t: c.s(0) - 0.4, p: [1.8, 2.6, 9.6], l: [0, 1.45, 0] },
    { t: c.e(0), p: [0.6, 2.2, 10.2], l: [0, 1.45, 0] },
    { t: c.e(1) + 0.5, p: [-0.8, 2.0, 10.4], l: [0, 1.4, 0] },
  ];
  const tG0 = at(c, 0, 0.05), tG1 = at(c, 0, 0.55);
  return {
    scene,
    update(t) {
      ui.backdrop = grad("#fff6e8", "#f1e4cf");
      glide(keys, t, 38);
      HT.forEach((h, i) => row.set(i, h * k(t, tG0 + i * 0.06, tG1 + i * 0.06)));
      const a0 = win(t, at(c, 0, 0.5), c.e(1) + 0.5, 0.3, 0.2);
      ui.label("v", "ஊதா", row.top(6, HT[6]), a0, "hot");
      ui.label("b", "நீலம்", row.top(4, HT[4]), win(t, at(c, 0, 0.6), c.e(1) + 0.5, 0.3, 0.2), "cool");
      ui.label("r", "சிவப்பு", row.top(0, HT[0]), win(t, c.s(1), c.e(1) + 0.5, 0.3, 0.2));
      const a1 = win(t, at(c, 1, 0.3), c.e(1) + 0.5, 0.2, 0.2);
      ui.draw.push((X) => {
        bigText(X, "எவ்வளவு சிதறுது?", 540, 250, '64px "Head"', "#ffd23c", win(t, c.s(0), c.e(1) + 0.5, 0.3, 0.2));
        X.save();
        const s = 0.8 + 0.2 * ease(clamp01((t - at(c, 1, 0.3)) / 0.3));
        X.translate(300, 440);
        X.scale(s, s);
        bigText(X, "9x", 0, 0, '150px "Pop"', "#b05cff", a1, "#ffffff", 20);
        X.restore();
        const v = screen(row.top(6, HT[6] + 0.1));
        arrow(X, 470, 420, Math.atan2(v.y - 420, v.x - 470), Math.min(260, Math.hypot(v.x - 470, v.y - 420) - 60), a1, "#b05cff", 26);
      });
    },
  };
}

// ───────────── 12–13. Fix 1: less violet in sunlight; the high air soaks up some ─────────────
function supplyScene(c) {
  const M = mats();
  const scene = new THREE.Scene();
  labLights(scene, [-2, 7, 5], [0, 2, 0], 5);
  // Sunlight per colour (illustrative): violet clearly less than blue.
  const SUP = [0.75, 0.88, 0.93, 0.97, 1.0, 0.86, 0.62].map((v) => v * 2.2);
  const V_AFTER = 0.44 * 2.2;
  const row = barRow(scene, SUP);
  const sun = sunBall(scene, 0.75);
  sun.position.set(0, 7.0, -0.8);
  // The high air layer.
  const slabM = new THREE.MeshPhysicalMaterial({ color: 0xd9c8ff, roughness: 0.3, clearcoat: 1, transparent: true, opacity: 0.55, depthWrite: false });
  const slab = mesh(new THREE.BoxGeometry(4.4, 0.45, 1.6), slabM, false);
  const slabEdge = new THREE.LineSegments(new THREE.EdgesGeometry(slab.geometry), new THREE.LineBasicMaterial({ color: 0x6b4fd6 }));
  slab.add(slabEdge);
  const SY = 4.6;
  scene.add(slab);
  // Falling light dashes: violet ones stop in the layer, the rest pass through.
  const N = 54;
  const pool = dashPool(scene, N, 0.34, 0.035);
  const DQ = new THREE.Quaternion();
  const F = [];
  for (let i = 0; i < N; i++) {
    const vi = i % 3 === 0;
    F.push({ x: (hash(i, 61) - 0.5) * 3.4, z: (hash(i, 62) - 0.5) * 0.9, ph: hash(i, 63), vi });
    pool.color(i, vi ? COL.violet : [COL.blue, COL.green, COL.yellow, COL.red][i % 4]);
  }
  const tG0 = at(c, 0, 0.05), tG1 = at(c, 0, 0.5);
  const tL0 = c.s(1) - 0.2, tL1 = at(c, 1, 0.25), tAbs0 = at(c, 1, 0.3), tAbs1 = at(c, 1, 0.9);
  const keys = [
    { t: c.s(0) - 0.4, p: [1.6, 2.0, 9.0], l: [0, 1.2, 0] },
    { t: c.e(0), p: [0.8, 2.4, 10.0], l: [0, 1.6, 0] },
    { t: c.e(1) + 0.5, p: [-0.9, 3.4, 12.6], l: [0, 3.0, 0] },
  ];
  return {
    scene,
    update(t) {
      ui.backdrop = grad("#d6ecff", "#fdf6ea");
      glide(keys, t, 38);
      sun.userData.ring.rotation.z = t * 0.3;
      sun.lookAt(camera.position);
      SUP.forEach((h, i) => {
        let v = h * k(t, tG0 + i * 0.05, tG1 + i * 0.05);
        if (i === 6) v = lerp(v, V_AFTER, k(t, tAbs0, tAbs1));
        row.set(i, v);
      });
      // Line 13: the layer slides in; violet dashes vanish into it.
      const l = k(t, tL0, tL1);
      slab.visible = l > 0.01;
      slab.position.set(lerp(-5, 0, l), SY, 0);
      const fa = k(t, tL1 - 0.2, tL1 + 0.3);
      for (let i = 0; i < N; i++) {
        const f = F[i];
        if (fa < 0.01) {
          pool.hide(i);
          continue;
        }
        const u = fract(t * 0.55 + f.ph);
        const yTop = 6.6, yStop = f.vi ? SY + 0.05 : 2.6;
        const y = lerp(yTop, yStop, u);
        const s = f.vi ? Math.max(0.001, 1 - k(u, 0.75, 1)) : Math.sin(u * Math.PI);
        pool.set(i, f.x, y, f.z, DQ, Math.max(0.001, s * fa));
      }
      pool.done();
      const vTop = row.top(6, lerp(SUP[6], V_AFTER, k(t, tAbs0, tAbs1)));
      ui.label("vl", "ஊதா கம்மி", vTop, win(t, at(c, 0, 0.45), c.e(1) + 0.5, 0.3, 0.2), "hot");
      ui.label("bl", "நீலம்", row.top(4, SUP[4]), win(t, at(c, 0, 0.5), c.e(0) + 0.3, 0.3, 0.2), "cool");
      ui.label("layer", "மேல் காத்து", new V3(-1.4, SY + 0.25, 0), win(t, tL1, c.e(1) + 0.5, 0.3, 0.2), "");
      ui.draw.push((X) => bigText(X, "சூரிய வெளிச்சம்", 540, 250, '64px "Head"', "#ffd23c", win(t, c.s(0), c.e(0) + 0.3, 0.3, 0.2)));
    },
  };
}

// ───────────── 14–15. Fix 2: the eye: violet barely registers, blue lights the sensors up ─────────────
function eyeScene(c) {
  const M = mats();
  const scene = new THREE.Scene();
  labLights(scene, [-3, 6, 6], [0, 0.4, 0], 5);
  const EYE = new V3(0, 1.8, 0);
  const eye = new THREE.Group();
  eye.add(mesh(new THREE.SphereGeometry(0.95, 40, 28), M.eye));
  const iris = mesh(new THREE.CylinderGeometry(0.46, 0.46, 0.05, 40), M.iris, false);
  iris.rotation.x = Math.PI / 2;
  iris.position.z = 0.9;
  const pupil = mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.06, 32), M.pupil, false);
  pupil.rotation.x = Math.PI / 2;
  pupil.position.z = 0.92;
  const shine = mesh(new THREE.SphereGeometry(0.07, 12, 10), M.eye, false);
  shine.position.set(0.13, 0.13, 0.98);
  eye.add(iris, pupil, shine);
  eye.position.copy(EYE);
  // Look up and to the left (towards the light coming in).
  const IN = new V3(-2.6, 2.2, 2.2).normalize();
  eye.quaternion.setFromUnitVectors(new V3(0, 0, 1), IN);
  scene.add(eye);
  // Three sensor cups (red, green, blue) under the eye, nerves to them, and a level bar under each.
  const CX = [-1.0, 0, 1.0], CY = -0.1, BASE = -2.3, MAXH = 1.4;
  const cupCol = [COL.red, COL.green, COL.blue];
  const bars = [];
  CX.forEach((x, i) => {
    const m = std(cupCol[i], { roughness: 0.35 });
    const cup = mesh(new THREE.ConeGeometry(0.3, 0.55, 32), m);
    cup.rotation.x = Math.PI; // tip down: a cup
    cup.position.set(x, CY, 0);
    scene.add(cup);
    const rim = mesh(new THREE.TorusGeometry(0.3, 0.035, 10, 40), M.base, false);
    rim.rotation.x = Math.PI / 2;
    rim.position.set(x, CY + 0.275, 0);
    scene.add(rim);
    const nerve = mesh(new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(new V3(x * 0.25, EYE.y - 0.85, 0), new V3(x * 0.6, 0.9, 0), new V3(x, CY + 0.3, 0)), 24, 0.03, 8), M.nerve, false);
    scene.add(nerve);
    box(0.5, MAXH + 0.08, 0.08, M.slot, x, BASE + (MAXH + 0.08) / 2, -0.25, scene);
    const geo = new THREE.BoxGeometry(0.4, 1, 0.3);
    geo.translate(0, 0.5, 0);
    const b = mesh(geo, m);
    b.position.set(x, BASE, 0);
    scene.add(b);
    bars.push(b);
  });
  box(3.1, 0.14, 0.8, M.base, 0, BASE - 0.07, 0, scene);
  // The incoming light rod (violet, then blue).
  const rodV = rodMesh(M.rod[6], 0.09), rodB = rodMesh(M.rod[4], 0.09);
  scene.add(rodV, rodB);
  const FROM = EYE.clone().add(IN.clone().multiplyScalar(5.5));
  const TO = EYE.clone().add(IN.clone().multiplyScalar(0.98));
  // Responses (0–1 of MAXH): violet weak, blue strong.
  const RV = [0.05, 0.04, 0.22], RB = [0.06, 0.24, 0.95];
  const tPop0 = c.s(0) - 0.1, tPop1 = at(c, 0, 0.2);
  const tV0 = at(c, 0, 0.45), tV1 = at(c, 0, 0.62), tVr = at(c, 0, 0.85);
  const tB0 = c.s(1), tB1 = at(c, 1, 0.25), tBr = at(c, 1, 0.55);
  const keys = [
    { t: c.s(0) - 0.4, p: [1.4, 0.8, 11.0], l: [0, -0.2, 0] },
    { t: c.e(0), p: [0.6, 0.2, 12.0], l: [0, -0.5, 0] },
    { t: c.e(1) + 0.5, p: [-0.7, 0.0, 12.2], l: [0, -0.55, 0] },
  ];
  return {
    scene,
    update(t) {
      ui.backdrop = grad("#e9f3ff", "#fbfdff");
      glide(keys, t, 38);
      const pop = k(t, tPop0, tPop1);
      eye.scale.setScalar(Math.max(0.001, pop * (1 + 0.12 * Math.sin(pop * Math.PI))));
      // Violet rod in (line 14), out at line 15 as the blue one comes.
      const v = k(t, tV0, tV1), vOut = k(t, tB0 - 0.2, tB0 + 0.2);
      _a.copy(FROM);
      _b.lerpVectors(FROM, TO, v);
      span(rodV, _a, _b, Math.max(0.001, 1 - vOut));
      rodV.visible = rodV.visible && vOut < 0.99;
      const b = k(t, tB0, tB1);
      _b.lerpVectors(FROM, TO, b);
      span(rodB, _a, _b);
      // Bars.
      const rv = k(t, tV1, tVr) * (1 - k(t, tB0, tB1));
      const rb = k(t, tB1, tBr);
      bars.forEach((bar, i) => {
        const h = (RV[i] * rv + RB[i] * rb) * MAXH;
        bar.visible = h > 0.004;
        bar.scale.y = Math.max(0.001, h);
      });
      ui.label("eye", "கண்", EYE.clone().add(new V3(0.55, 0.85, 0)), win(t, tPop1, at(c, 0, 0.5), 0.25, 0.2), "");
      ui.label("weak", "ஊதா: கம்மி", new V3(CX[2], BASE + RV[2] * MAXH + 0.05, 0), win(t, tVr - 0.15, tB0 + 0.1, 0.25, 0.2), "hot");
      ui.label("strong", "நீலம்: பளிச்!", new V3(CX[2], BASE + RB[2] * MAXH + 0.05, 0), win(t, tBr - 0.1, c.e(1) + 0.5, 0.25, 0.2), "good");
      ui.draw.push((X, tt) => {
        cross(X, 830, 330, 120, win(t, tVr, tB0 + 0.1, 0.15, 0.2));
        tick(X, 830, 330, 120, win(t, tBr, c.e(1) + 0.5, 0.15, 0.2));
        const p = screen(new V3(CX[2], BASE + RB[2] * MAXH, 0));
        sparkles(X, p.x, p.y, 120, win(t, tBr - 0.05, tBr + 1.0, 0.1, 0.4), tt, 7, 12);
      });
    },
  };
}

// ───────────── 18–19. Bonus: sunset's long path (blue scattered away), then noon again ─────────────
function sunsetScene(c) {
  const M = mats();
  const scene = new THREE.Scene();
  const L = lights(scene, { sun: [-10, 6, -2], target: [2, 0.5, 0], color: 0xffc58a, power: 2.4, hemi: [0xffe2c2, 0x8a7060, 0.9], box: 12, env: 0.55 });
  const ground = mesh(new THREE.PlaneGeometry(90, 40), M.grass);
  ground.rotation.x = -Math.PI / 2;
  scene.add(ground);
  for (let i = 0; i < 9; i++) {
    const x = -14 + i * 3.1 + hash(i, 5) * 1.2, z = -2.5 - hash(i, 6) * 3;
    const t = mesh(new THREE.CylinderGeometry(0.09, 0.12, 0.6, 10), M.trunk);
    t.position.set(x, 0.3, z);
    const cn = mesh(new THREE.ConeGeometry(0.5, 1.3, 16), M.leaf);
    cn.position.set(x, 1.15, z);
    scene.add(t, cn);
  }
  const PER = new V3(8, 0, 0.6);
  const girl = person("Casual_Female", { height: 1.4, colors: { Skin: SKIN.wheat, Shirt: 0xffb020, Pants: 0x24324f, Hair: 0x1a1210 } });
  girl.group.position.copy(PER);
  girl.group.rotation.y = -Math.PI / 2 - 0.2;
  scene.add(girl.group);
  const EYE = PER.clone().add(new V3(0, 1.3, 0));
  const sun = sunBall(scene, 1.3);
  const S0 = new V3(-17, 1.5, -3), S1 = new V3(-1.5, 9.3, -3);
  const mol = molecules(scene, 140, [-15, 7, 0.4, 5.5, -2.5, 2], 0.09, 9);
  // Rods red, orange, yellow, green, blue; how far each gets (fraction of the path) at sunset vs noon.
  const IDX = [0, 1, 2, 3, 4];
  const FAR_SUNSET = [1, 1, 0.97, 0.55, 0.22];
  const rods = IDX.map((ci) => {
    const r = rodMesh(M.rod[ci], 0.07);
    scene.add(r);
    return r;
  });
  const OFF = [-0.24, -0.12, 0, 0.12, 0.24];
  // Blue dashes scattered near where the blue rod gives out (sunset), or all around her (noon).
  const N = 110;
  const pool = dashPool(scene, N, 0.34, 0.035);
  const SD = [];
  for (let i = 0; i < N; i++) {
    SD.push({ ...randDir(i, 111), ph: hash(i, 113), sp: 0.5 + hash(i, 114) * 0.5, r: hash(i, 115) });
    pool.color(i, i % 3 === 0 ? COL.violet : COL.blue);
  }
  const tA0 = c.s(0), tA1 = at(c, 0, 0.35);
  const tN0 = c.s(1) - 0.2, tN1 = at(c, 1, 0.6);
  const keys = [
    { t: c.s(0) - 0.4, p: [20.0, 3.5, 3.2], l: [-3, 0.6, -1.2] },
    { t: c.e(0), p: [19.0, 3.2, 2.6], l: [-3, 0.8, -1.2] },
    { t: c.e(1) + 0.5, p: [23.0, 3.2, 7.0], l: [0, 3.5, -1] },
  ];
  const sp = new V3(), a = new V3(), b = new V3(), dir = new V3(), side = new V3();
  return {
    scene,
    update(t) {
      const n = k(t, tN0, tN1);
      ui.backdrop = (X) => grad(mixHex("#f2665a", "#4fa3f7", n), mixHex("#ffd08a", "#cfe9ff", n))(X);
      glide(keys, t, 40);
      sp.lerpVectors(S0, S1, n);
      sp.y += Math.sin(n * Math.PI) * 2.5;
      sun.position.copy(sp);
      sun.lookAt(camera.position);
      sun.userData.ring.rotation.z = t * 0.3;
      L.sun.position.set(sp.x, Math.max(3, sp.y), sp.z);
      L.sun.color.set(n > 0.5 ? 0xfff6e6 : 0xffc58a);
      mol.update(t, 140, 1);
      girl.pose("Idle", t);
      const grow = k(t, tA0, tA1);
      dir.subVectors(EYE, sp).normalize();
      side.set(-dir.y, dir.x, 0).normalize();
      rods.forEach((r, j) => {
        a.copy(sp).addScaledVector(side, OFF[j]);
        const far = lerp(FAR_SUNSET[j], 1, n) * grow;
        b.lerpVectors(sp, EYE, far).addScaledVector(side, OFF[j] * (1 - far));
        span(r, a, b);
      });
      // Scattered blue: around the blue rod's end at sunset, over her head at noon.
      _d.lerpVectors(sp, EYE, FAR_SUNSET[4]);
      const cx = lerp(_d.x, EYE.x - 1.5, n), cy = lerp(_d.y, 3.4, n), cz = lerp(_d.z, 0, n);
      const R = lerp(1.6, 3.4, n);
      const cnt = Math.round(N * k(t, at(c, 0, 0.3), at(c, 0, 0.55)));
      for (let i = 0; i < N; i++) {
        if (i >= cnt) {
          pool.hide(i);
          continue;
        }
        const d = SD[i];
        const u = fract(t * d.sp + d.ph);
        const L2 = R * (0.2 + d.r * 0.8) * (0.6 + u * 0.4);
        pool.set(i, cx + d.d.x * L2, Math.max(0.3, cy + d.d.y * L2), cz + d.d.z * L2, d.q, Math.max(0.001, Math.sin(u * Math.PI)));
      }
      pool.done();
      const midP = new V3().lerpVectors(S0, EYE, 0.5).setY(4.2);
      ui.label("long", "ரொம்ப தூரம்", midP, win(t, at(c, 0, 0.15), at(c, 0, 0.6), 0.3, 0.2));
      ui.label("blueGone", "நீலம் சிதறிடுச்சு", new V3().lerpVectors(S0, EYE, 0.25).setY(3.2), win(t, at(c, 0, 0.45), at(c, 0, 0.8), 0.3, 0.2), "cool");
      ui.label("warm", "சிவப்பு, ஆரஞ்சு", EYE.clone().add(new V3(-1.4, 0.7, 0)), win(t, at(c, 0, 0.7), c.e(0) + 0.2, 0.3, 0.2), "hot");
      ui.label("noon", "பகல்: நீலம்", new V3(EYE.x - 1.5, 5.6, 0), win(t, tN1, c.e(1) + 0.5, 0.3, 0.2), "good");
    },
  };
}

/** Thumbnail frame (last 0.1 s; a thumbnail.png in the video folder replaces the 3D). */
export const THUMB = {
  at: 22.0,
  y: 130,
  lines: [
    { text: "வானம் ஏன்", kind: "ink", size: 96 },
    { text: "<em>ஊதா</em> கலர்ல இல்ல?", kind: "banner", size: 88 },
    { text: "வாங்க <em>தெரிஞ்சுக்கலாம்</em>", kind: "banner", size: 72, y: 1650, color: "#0b1d4a", stroke: "#030a1f", tilt: 0.025 },
  ],
};

export const SCENES = {
  hook: (c, tl) => domeScene(c, tl, "hook"),
  sun: sunScene,
  air: airScene,
  dome: (c, tl) => domeScene(c, tl, "fill"),
  chart: chartScene,
  purple: (c, tl) => domeScene(c, tl, "purple"),
  supply: supplyScene,
  eye: eyeScene,
  reveal: (c, tl) => domeScene(c, tl, "reveal"),
  sunset: sunsetScene,
  outro: (c, tl) => domeScene(c, tl, "end"),
};
