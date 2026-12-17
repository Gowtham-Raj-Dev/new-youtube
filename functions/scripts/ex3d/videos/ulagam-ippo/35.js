/**
 * Ulagam Ippo 35 "Wootz Steel Secret": the crucible steel of ancient South India.
 * Build-it story: a plain iron bar bends → iron pieces + dry leaves/twigs (carbon) into a small clay pot →
 * seal it → many pots in a pit furnace, bellows, hours of fire → the iron melts and soaks up carbon →
 * cool slowly → break the pot: a steel cake → polish: a wavy "watered" pattern → Kodumanal finds →
 * traders ship the cakes to Persia → swords with the same pattern → "Damascus", but the steel = Wootz
 * (from ukku / urukku) → loops back to the hook (the patterned blade on its display stand).
 *
 * Sets (all bright toy look, no weapons use, the sword is a craft object on a stand): a museum-like
 * display in a village yard (hook, outro, name), the forge yard (iron), a work table with a cutaway
 * crucible (pot, cake), a pit furnace with bellows (furnace), the crucible in section (melt), an
 * excavation (dig), a sea crossing (ship), a smith's anvil (sword). People: Quaternius CC0.
 */
import { THREE, V3, ui, camera, W, H, clamp01, ease, lerp, k, win, fract, hash, sky, lights, box, shell, lathe, band, caps, BACK, FRONT, dots, setDot, sprites, setSprite, glide } from "/core.js";
import { loadPeople, person, SKIN } from "/kit/people.js";
import { cross, tick, arrow, sparkles, nameTag } from "/kit/icons.js";

export async function preload() {
  await loadPeople(["Worker_Male"]);
}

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
function canvasTex(w, h, draw, repeat = [1, 1]) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  draw(c.getContext("2d"), w, h);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(...repeat);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}
/** The "watered" wootz pattern: light and dark wavy bands running along v. */
function wateredTex(repeat = [1, 1], seed = 1) {
  return canvasTex(512, 512, (g) => {
    const gr = g.createLinearGradient(0, 0, 512, 0);
    gr.addColorStop(0, "#77828f");
    gr.addColorStop(0.5, "#9aa5b1");
    gr.addColorStop(1, "#77828f");
    g.fillStyle = gr;
    g.fillRect(0, 0, 512, 512);
    for (let i = -4; i < 48; i++) {
      const light = i % 2 === 0;
      g.strokeStyle = light ? "rgba(240,245,250,.95)" : "rgba(40,48,60,.8)";
      g.lineWidth = light ? 4 + hash(i, seed) * 5 : 2.5 + hash(i, seed + 1) * 4;
      g.beginPath();
      for (let y = 0; y <= 512; y += 6) {
        const x = i * 11.4 + 20 * Math.sin((y / 512) * Math.PI * 4 + i * 0.55 + seed) + 8 * Math.sin((y / 512) * Math.PI * 10 + i * 1.7) + 4 * Math.sin((y / 512) * Math.PI * 22 + i);
        if (y === 0) g.moveTo(x, y);
        else g.lineTo(x, y);
      }
      g.stroke();
    }
  }, repeat);
}
/** Bricks (rows offset by half a brick), for walls. */
function brickTex(base = "#c4683f", repeat = [2, 2]) {
  return canvasTex(256, 256, (g) => {
    g.fillStyle = "#e6cfa6";
    g.fillRect(0, 0, 256, 256);
    for (let r = 0; r < 8; r++)
      for (let b = -1; b < 5; b++) {
        const x = b * 64 + (r % 2) * 32, y = r * 32;
        const v = hash(r * 9 + b, 4) * 26 - 13;
        g.fillStyle = `rgb(${196 + v},${104 + v * 0.6},${63 + v * 0.4})`;
        if (base !== "#c4683f") g.fillStyle = base;
        g.fillRect(x + 3, y + 3, 58, 26);
      }
  }, repeat);
}
/** Soil layers for the excavation walls. */
function soilTex() {
  return canvasTex(256, 256, (g) => {
    const cols = ["#b77a45", "#a7693a", "#c98d55", "#94592f", "#b57d4c", "#8a5530"];
    let y = 0;
    for (let i = 0; y < 256; i++) {
      const h = 22 + hash(i, 7) * 30;
      g.fillStyle = cols[i % cols.length];
      g.fillRect(0, y, 256, h + 1);
      y += h;
    }
    g.fillStyle = "rgba(255,255,255,.12)";
    for (let i = 0; i < 90; i++) g.fillRect(hash(i, 2) * 256, hash(i, 3) * 256, 3, 2);
  }, [2, 1]);
}
/** Sea: blue with light wave strokes. */
function seaTex() {
  return canvasTex(256, 256, (g) => {
    g.fillStyle = "#2f8fdc";
    g.fillRect(0, 0, 256, 256);
    g.strokeStyle = "rgba(255,255,255,.55)";
    g.lineWidth = 4;
    for (let i = 0; i < 14; i++) {
      const x = hash(i, 5) * 256, y = hash(i, 6) * 256;
      g.beginPath();
      g.arc(x, y, 14, Math.PI * 1.15, Math.PI * 1.85);
      g.stroke();
    }
  }, [14, 14]);
}

let MAT = null;
function mats() {
  if (MAT) return MAT;
  MAT = {
    sand: std(0xe8c590, { roughness: 0.95 }),
    sandPale: std(0xf0d9ae, { roughness: 0.95 }),
    hill: std(0x7fbf5a, { roughness: 0.9 }),
    hillFar: std(0x9fd07a, { roughness: 0.9 }),
    trunk: std(0x8a5a32, { roughness: 0.9 }),
    leaf: std(0x3f9a3a, { roughness: 0.8 }),
    mud: std(0xd9a066, { roughness: 0.9 }),
    thatch: std(0xc9a25a, { roughness: 0.95 }),
    dark: std(0x3b2a20, { roughness: 0.9 }),
    stone: std(0xd8c3a0, { roughness: 0.85 }),
    granite: std(0x8f949b, { roughness: 0.7 }),
    wood: std(0xa8723f, { roughness: 0.7 }),
    woodDark: std(0x6e4424, { roughness: 0.75 }),
    iron: std(0x6f7782, { roughness: 0.45, metalness: 0.45 }),
    anvil: std(0x454c57, { roughness: 0.4, metalness: 0.5 }),
    clay: std(0xc8744a, { roughness: 0.8 }),
    clayCut: std(0x9c4f2c, { roughness: 0.9 }),
    claySeal: std(0xe3ad74, { roughness: 0.9 }),
    clayBurnt: std(0x7f5a44, { roughness: 0.9 }),
    leafDry: std(0x7a9a2e, { roughness: 0.85 }),
    twig: std(0x7a4a24, { roughness: 0.85 }),
    ash: std(0xb9b2aa, { roughness: 1 }),
    brick: std(0xffffff, { roughness: 0.85, map: brickTex() }),
    brass: std(0xd9a640, { roughness: 0.3, metalness: 0.6 }),
    grip: std(0x3a2416, { roughness: 0.7 }),
    steel: std(0x8d98a5, { roughness: 0.3, metalness: 0.55 }),
    blade: std(0xffffff, { roughness: 0.25, metalness: 0.55, map: wateredTex([3, 1.4], 2) }),
    leather: std(0x8a5230, { roughness: 0.8 }),
    sail: std(0xfff1d6, { roughness: 0.8, side: THREE.DoubleSide }),
    sailStripe: std(0xe8582a, { roughness: 0.8, side: THREE.DoubleSide }),
    hull: std(0x9b5e32, { roughness: 0.75 }),
    crate: std(0xc99a5a, { roughness: 0.8 }),
    sea: std(0xffffff, { roughness: 0.35, map: seaTex() }),
    soil: std(0xffffff, { roughness: 0.95, map: soilTex() }),
    soilFloor: std(0xa86c3c, { roughness: 1 }),
    peg: std(0xffd23c, { roughness: 0.6 }),
    string: std(0xffffff, { roughness: 0.6 }),
    white: std(0xffffff, { roughness: 0.6 }),
    dome: std(0x4fa0d8, { roughness: 0.5 }),
    cloth: std(0xf5efe2, { roughness: 0.9 }),
  };
  return MAT;
}
/** A hot material (its own instance, its glow set per frame). */
const hotMat = (color, emissive) => std(color, { roughness: 0.7, emissive, emissiveIntensity: 0 });

// ───────────── shared set pieces ─────────────
/** Bright village yard: sky, sand, green hills, palms; returns nothing. */
function village(scene, { target = [0, 0.6, 0], box: bx = 3, ground = null, hut = true, palms = true } = {}) {
  const M = mats();
  scene.background = sky("#4fa3f7", "#dff1ff");
  scene.fog = new THREE.Fog(0xdff1ff, 16, 55);
  lights(scene, { sun: [4, 7, 5], target, color: 0xfff3dd, power: 2.6, hemi: [0xe8f4ff, 0x8a8070, 0.95], box: bx, env: 0.6 });
  const gr = mesh(new THREE.PlaneGeometry(90, 90), ground ?? M.sand, false);
  gr.rotation.x = -Math.PI / 2;
  gr.receiveShadow = true;
  scene.add(gr);
  for (const [x, z, r, m] of [[-14, -32, 9, M.hillFar], [6, -36, 12, M.hillFar], [20, -30, 8, M.hill], [-4, -26, 6, M.hill]]) {
    const h = mesh(new THREE.SphereGeometry(r, 24, 14), m, false);
    h.scale.y = 0.35;
    h.position.set(x, 0, z);
    scene.add(h);
  }
  if (palms) for (const [x, z, s] of [[-3.2, -5, 1], [3.6, -7, 1.2], [-6.5, -11, 1.3], [7, -12, 1.1]]) palm(scene, x, z, s);
  if (hut) hutAt(scene, 2.4, -3.2);
}
function palm(scene, x, z, s = 1) {
  const M = mats();
  const g = new THREE.Group();
  const tr = mesh(new THREE.CylinderGeometry(0.07, 0.11, 2.6, 10), M.trunk);
  tr.position.y = 1.3;
  tr.rotation.z = 0.08;
  g.add(tr);
  for (let i = 0; i < 6; i++) {
    const l = mesh(new THREE.SphereGeometry(0.7, 12, 8), M.leaf);
    l.scale.set(1, 0.12, 0.3);
    const a = (i / 6) * Math.PI * 2;
    l.position.set(Math.cos(a) * 0.55 + 0.1, 2.55, Math.sin(a) * 0.55);
    l.rotation.set(0, -a, -0.35);
    g.add(l);
  }
  g.position.set(x, 0, z);
  g.scale.setScalar(s);
  scene.add(g);
}
function hutAt(scene, x, z, rot = -0.4) {
  const M = mats();
  const g = new THREE.Group();
  g.add(box(1.6, 1.15, 1.4, M.mud, 0, 0.575, 0));
  const roof = mesh(new THREE.ConeGeometry(1.25, 0.95, 8), M.thatch);
  roof.position.y = 1.6;
  g.add(roof);
  g.add(box(0.42, 0.75, 0.04, M.dark, 0, 0.375, 0.71));
  g.position.set(x, 0, z);
  g.rotation.y = rot;
  scene.add(g);
}

/** The crucible profile (height 0.28) and its shell. */
const POT = [[0, 0], [0.072, 0.004], [0.088, 0.04], [0.094, 0.2], [0.09, 0.28]];
const POT_T = 0.014;
const potShell = () => shell(POT, POT_T, 48);

/** The sword (a talwar-like curved blade, 1.0 long), origin at the guard, blade up +y. */
let BLADE_GEO = null;
function bladeGeo() {
  if (BLADE_GEO) return BLADE_GEO;
  const s = new THREE.Shape();
  const cx = (y) => 0.075 * y * y;
  const w = (y) => 0.072 * (1 - 0.45 * y);
  const n = 24;
  s.moveTo(cx(0) - w(0) / 2, 0);
  for (let i = 1; i <= n; i++) {
    const y = (i / n) * 0.93;
    s.lineTo(cx(y) - w(y) / 2, y);
  }
  s.lineTo(cx(1.0) + 0.012, 1.0);
  for (let i = n; i >= 0; i--) {
    const y = (i / n) * 0.93;
    s.lineTo(cx(y) + w(y) / 2, y);
  }
  const g = new THREE.ExtrudeGeometry(s, { depth: 0.008, bevelEnabled: true, bevelThickness: 0.003, bevelSize: 0.004, bevelSegments: 1, curveSegments: 4 });
  g.translate(0, 0, -0.004);
  BLADE_GEO = g;
  return g;
}
function sword() {
  const M = mats();
  const g = new THREE.Group();
  const blade = mesh(bladeGeo(), M.blade);
  g.add(blade);
  g.add(box(0.17, 0.026, 0.036, M.brass, 0, -0.005, 0));
  const grip = mesh(new THREE.CylinderGeometry(0.017, 0.019, 0.17, 16), M.grip);
  grip.position.y = -0.1;
  g.add(grip);
  const disc = mesh(new THREE.CylinderGeometry(0.042, 0.042, 0.012, 24), M.brass);
  disc.position.y = -0.19;
  g.add(disc);
  const knob = mesh(new THREE.SphereGeometry(0.016, 12, 8), M.brass);
  knob.position.y = -0.2;
  g.add(knob);
  return { group: g, blade };
}
/** The wootz cake: a low dome of steel with a polished top that can show the pattern (fade with `shine`). */
function cake(r = 0.075) {
  const M = mats();
  const g = new THREE.Group();
  const body = lathe([new THREE.Vector2(0.0005, 0), new THREE.Vector2(r * 0.95, 0), new THREE.Vector2(r, r * 0.25), new THREE.Vector2(r * 0.9, r * 0.5), new THREE.Vector2(0.0005, r * 0.56)], M.steel, undefined, 40);
  g.add(body);
  const topM = std(0xffffff, { roughness: 0.22, metalness: 0.5, map: wateredTex([1, 1], 5), transparent: true, opacity: 0 });
  const top = mesh(new THREE.CircleGeometry(r * 0.86, 40), topM, false);
  top.rotation.x = -Math.PI / 2;
  top.position.y = r * 0.565;
  g.add(top);
  return { group: g, body, top, topM, shine: (a) => { topM.opacity = a; top.visible = a > 0.01; } };
}

/** The display: a sandstone pedestal with the sword upright, a small one with the cake tilted to us. */
function display(scene) {
  const M = mats();
  box(0.5, 0.62, 0.4, M.stone, 0, 0.31, 0, scene);
  box(0.56, 0.05, 0.46, M.stone, 0, 0.645, 0, scene);
  box(0.26, 0.12, 0.18, M.woodDark, 0, 0.73, 0, scene);
  const sw = sword();
  sw.group.position.set(-0.03, 0.97, 0);
  scene.add(sw.group);
  // The cake on a little wooden stand at the front of the same pedestal, tilted to us.
  box(0.16, 0.06, 0.12, M.woodDark, 0.0, 0.7, 0.16, scene);
  const ck = cake(0.07);
  ck.group.position.set(0.0, 0.745, 0.2);
  ck.group.rotation.x = 0.75;
  ck.shine(1);
  scene.add(ck.group);
  return { sword: sw, cake: ck };
}

/** A 2D clock at (x, y), its hand at angle `ang`. */
function clock(X, x, y, r, a, ang) {
  if (a < 0.003) return;
  X.save();
  X.globalAlpha = a;
  X.translate(x, y);
  X.scale(0.6 + 0.4 * ease(a), 0.6 + 0.4 * ease(a));
  X.fillStyle = "#ffffff";
  X.strokeStyle = "#14213d";
  X.lineWidth = 12;
  X.shadowColor = "rgba(0,0,0,.3)";
  X.shadowBlur = 14;
  X.beginPath();
  X.arc(0, 0, r, 0, Math.PI * 2);
  X.fill();
  X.shadowColor = "transparent";
  X.stroke();
  X.lineWidth = 6;
  for (let i = 0; i < 12; i++) {
    const q = (i / 12) * Math.PI * 2;
    X.beginPath();
    X.moveTo(Math.cos(q) * r * 0.78, Math.sin(q) * r * 0.78);
    X.lineTo(Math.cos(q) * r * 0.9, Math.sin(q) * r * 0.9);
    X.stroke();
  }
  X.lineCap = "round";
  X.lineWidth = 12;
  X.strokeStyle = "#ff7a1a";
  X.beginPath();
  X.moveTo(0, 0);
  X.lineTo(Math.sin(ang) * r * 0.72, -Math.cos(ang) * r * 0.72);
  X.stroke();
  X.strokeStyle = "#14213d";
  X.beginPath();
  X.moveTo(0, 0);
  X.lineTo(Math.sin(ang / 12) * r * 0.45, -Math.cos(ang / 12) * r * 0.45);
  X.stroke();
  X.restore();
}
/** Big outlined text (Pop for digits, Head for Tamil). */
function bigText(X, text, x, y, font, fill, a) {
  if (a < 0.003) return;
  X.save();
  X.globalAlpha = a;
  X.textAlign = "center";
  X.font = font;
  X.lineWidth = 16;
  X.lineJoin = "round";
  X.strokeStyle = "#14213d";
  X.strokeText(text, x, y);
  X.fillStyle = fill;
  X.fillText(text, x, y);
  X.restore();
}
/** A rounded word chip (for the name's origin). */
function chip(X, text, x, y, a, bg = "#ffffff", ink = "#14213d", border = "#ff9f1c") {
  if (a < 0.003) return;
  X.save();
  X.globalAlpha = a;
  X.font = '64px "Head"';
  const w = X.measureText(text).width + 60, h = 100;
  const s = 0.7 + 0.3 * ease(a);
  X.translate(x, y);
  X.scale(s, s);
  X.shadowColor = "rgba(0,0,0,.3)";
  X.shadowBlur = 14;
  X.beginPath();
  X.roundRect(-w / 2, -h / 2, w, h, 28);
  X.fillStyle = bg;
  X.fill();
  X.shadowColor = "transparent";
  X.lineWidth = 8;
  X.strokeStyle = border;
  X.stroke();
  X.fillStyle = ink;
  X.textAlign = "center";
  X.fillText(text, 0, 22);
  X.restore();
}

// ───────────── 1 + 18. Hook / outro: the patterned sword on its display, a red ring on the pattern ─────────────
function hero(c, tl, mode) {
  const scene = new THREE.Scene();
  village(scene, { target: [0, 0.9, 0], box: 2.2 });
  const d = display(scene);
  scene.updateMatrixWorld(true);
  const P = new V3(0.005, 1.5, 0.01); // the middle of the blade
  const t0 = mode === "end" ? c.s(0) - 0.35 : 0;
  const keys = [{ t: t0, p: [0.4, 1.3, 3.2], l: [0.0, 1.17, 0] }, { t: c.e(0) + 0.3, p: [0.12, 1.5, 1.55], l: [0.0, 1.45, 0] }];
  // A glint sweeping up the blade.
  const glint = sprites(scene, 1, { color: 0xffffff });
  return {
    scene,
    update(t) {
      glide(keys, t, 36);
      const g = fract((t - c.s(0)) / 2.2);
      setSprite(glint[0], 0.02 + 0.075 * Math.pow(0.1 + g * 0.8, 2), 1.0 + g * 0.9, 0.03, 0.12, 0.8 * Math.sin(g * Math.PI));
      const a = win(t, c.s(0) + 0.25, c.e(0) + 0.8, 0.2, 0.3);
      if (a < 0.003) return;
      ui.draw.push((X, tt) => {
        const p = screen(P);
        const q = screen(P.clone().add(new V3(0.09, 0, 0)));
        const r = Math.max(90, Math.hypot(q.x - p.x, q.y - p.y)) * (1 + 0.05 * Math.sin(tt * 7));
        X.globalAlpha = a;
        X.lineWidth = 14;
        X.strokeStyle = "#ff2d20";
        X.shadowColor = "rgba(0,0,0,.35)";
        X.shadowBlur = 12;
        X.beginPath();
        X.ellipse(p.x, p.y, r * (0.7 + 0.3 * ease(a)), r * 1.5 * (0.7 + 0.3 * ease(a)), 0, 0, Math.PI * 2);
        X.stroke();
        X.shadowColor = "transparent";
        arrow(X, Math.min(880, p.x + r + 190), p.y - r - 140, Math.atan2(1, -1), 170, a, "#ff2d20", 30);
        sparkles(X, p.x, p.y, r * 1.6, a, tt, 6, 21);
      });
    },
  };
}

// ───────────── 2–3. Iron: a plain iron bar on two stones; a stone presses, it bends ─────────────
function ironScene(c) {
  const M = mats();
  const scene = new THREE.Scene();
  village(scene, { target: [0, 0.4, 0], box: 2.5 });
  box(0.24, 0.3, 0.3, M.stone, -0.55, 0.15, 0, scene);
  box(0.24, 0.3, 0.3, M.stone, 0.55, 0.15, 0, scene);
  const N = 26, L = 1.3;
  const bar = new THREE.Group();
  const segG = new THREE.BoxGeometry((L / N) * 1.04, 0.05, 0.05);
  const segs = [];
  for (let i = 0; i < N; i++) {
    const m = mesh(segG, M.iron);
    bar.add(m);
    segs.push(m);
  }
  scene.add(bar);
  const rock = mesh(new THREE.SphereGeometry(0.17, 24, 16), M.granite);
  rock.scale.y = 0.72;
  scene.add(rock);
  const smith = person("Worker_Male", { height: 1.7, colors: { Skin: SKIN.brown, Shirt: 0xf2e4c8, Pants: 0x8a4b2a, Vest: 0xe2456a, Hat: 0xf2e4c8 } });
  smith.group.position.set(0.42, 0, -0.65);
  smith.group.rotation.y = -0.35;
  scene.add(smith.group);
  const tDrop0 = at(c, 0, 0.45), tDrop1 = at(c, 0, 0.7);
  const tPress = at(c, 1, 0.3), tBend = at(c, 1, 0.68);
  const keys = [
    { t: c.s(0) - 0.4, p: [0.7, 1.35, 4.6], l: [0.05, 0.88, 0] },
    { t: c.e(0), p: [0.4, 1.25, 4.1], l: [0.05, 0.82, 0] },
    { t: c.e(1) + 0.4, p: [-0.25, 1.1, 3.4], l: [0.0, 0.72, 0] },
  ];
  const Y0 = 0.325;
  return {
    scene,
    update(t) {
      glide(keys, t, 36);
      const drop = k(t, tDrop0, tDrop1);
      const yb = lerp(1.6, Y0, drop * drop);
      const b = 0.2 * k(t, tPress, tBend);
      segs.forEach((m, i) => {
        const x = -L / 2 + (i + 0.5) * (L / N);
        const u = x / 0.55;
        m.position.set(x, yb - b * (1 - u * u), 0);
        m.rotation.z = Math.atan((2 * b * x) / (0.55 * 0.55));
      });
      bar.rotation.y = (1 - drop) * 0.6;
      // The pressing stone: down from above onto the middle, then follows the bend.
      const r = k(t, c.s(1) - 0.1, tPress);
      rock.visible = t > c.s(1) - 0.3;
      rock.position.set(0, lerp(1.7, yb + 0.025 + 0.12, r) - b, 0);
      // The smith: surprised when it bends.
      const hit = t > tBend ? Math.min(1, (t - tBend) * 4) : 0;
      smith.blend(hit > 0.001 ? [["RecieveHit", (t - tBend) * 0.8, hit], ["Idle", t, 1 - hit]] : [["Idle", t, 1]]);
      ui.label("bar", "சாதா இரும்பு", new V3(-0.35, Y0 + 0.04, 0), win(t, tDrop1, tPress, 0.25, 0.2));
      ui.label("bend", "வளையுது!", new V3(0, Y0 - b + 0.2, 0), win(t, at(c, 1, 0.55), c.e(1) + 0.4, 0.2, 0.2), "hot");
      ui.draw.push((X, tt) => {
        cross(X, 260, 420, 150, win(t, at(c, 1, 0.75), c.e(1) + 0.4, 0.15, 0.2));
        const p = screen(new V3(0, Y0, 0));
        sparkles(X, p.x, p.y, 120, win(t, tDrop1 - 0.05, tDrop1 + 0.7, 0.1, 0.3), tt, 6, 3);
      });
    },
  };
}

// ───────────── 4–6. Pot: iron pieces + leaves into a small clay crucible (cut open), lid, seal ─────────────
function workTable(scene) {
  const M = mats();
  box(1.3, 0.06, 0.8, M.wood, 0, 0.72, 0, scene);
  for (const [x, z] of [[-0.58, -0.34], [0.58, -0.34], [-0.58, 0.34], [0.58, 0.34]]) box(0.07, 0.69, 0.07, M.woodDark, x, 0.345, z, scene);
  return 0.75; // table top
}
/** A crucible cut open (back half + cut faces) with a front half that slides away. */
function cutPot(mat, cutMat) {
  const sh = potShell();
  const g = new THREE.Group();
  const back = lathe(sh.section, mat, BACK, 48);
  const frontMat = mat.clone();
  frontMat.transparent = true;
  const front = lathe(sh.section, frontMat, FRONT, 48);
  const cap = caps(sh.section, cutMat);
  g.add(back, front, cap);
  return {
    group: g, sh, back, front, cap, frontMat,
    open(x) {
      const e = ease(x);
      cap.visible = x > 0.001;
      front.position.set(0, -0.01 * e, 0.45 * e);
      front.rotation.x = 0.3 * e;
      frontMat.opacity = 1 - clamp01(x * 1.6);
      front.visible = x < 0.98;
      frontMat.depthWrite = x < 0.001;
    },
  };
}
function potScene(c) {
  const M = mats();
  const scene = new THREE.Scene();
  village(scene, { target: [0, 0.8, 0], box: 1.4 });
  const top = workTable(scene);
  const pot = cutPot(M.clay, M.clayCut);
  pot.group.position.set(0, top, 0);
  scene.add(pot.group);
  const inB = pot.sh.inner[0].y;
  // Iron pieces.
  const ironG = new THREE.BoxGeometry(0.042, 0.028, 0.034);
  const irons = [];
  for (let i = 0; i < 9; i++) {
    const m = mesh(ironG, M.iron);
    const rest = new V3((hash(i, 1) - 0.5) * 0.1, inB + 0.016 + Math.floor(i / 4) * 0.026, -0.045 + hash(i, 2) * 0.06);
    m.userData = { rest, rot: new THREE.Euler(hash(i, 3) * 0.6, hash(i, 4) * 3, hash(i, 5) * 0.6) };
    pot.group.add(m);
    irons.push(m);
  }
  // Dry leaves and twigs (carbon).
  const leafG = new THREE.SphereGeometry(0.03, 12, 8);
  const twigG = new THREE.CylinderGeometry(0.005, 0.006, 0.12, 6);
  const leaves = [];
  for (let i = 0; i < 14; i++) {
    const twig = i % 4 === 3;
    const m = mesh(twig ? twigG : leafG, twig ? M.twig : M.leafDry);
    if (!twig) m.scale.set(1, 0.2, 0.55);
    const rest = new V3((hash(i, 11) - 0.5) * 0.11, inB + 0.09 + hash(i, 12) * 0.07, -0.05 + hash(i, 13) * 0.07);
    m.userData = { rest, rot: new THREE.Euler(hash(i, 14) * 1.2, hash(i, 15) * 3, twig ? 1.3 : hash(i, 16) * 0.8) };
    pot.group.add(m);
    leaves.push(m);
  }
  // Lid and its clay seal.
  const lid = mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.022, 40), M.clay);
  pot.group.add(lid);
  const seal = mesh(new THREE.TorusGeometry(0.096, 0.014, 10, 48), M.claySeal);
  seal.rotation.x = Math.PI / 2;
  seal.position.y = 0.28;
  pot.group.add(seal);
  const T = { pop0: c.s(0) - 0.2, pop1: at(c, 0, 0.12), open0: at(c, 0, 0.12), open1: at(c, 0, 0.35), ir0: at(c, 0, 0.4), ir1: at(c, 0, 0.7), lf0: at(c, 1, 0.08), lf1: at(c, 1, 0.5), close0: c.s(2), close1: at(c, 2, 0.2), lid0: at(c, 2, 0.12), lid1: at(c, 2, 0.3), sl0: at(c, 2, 0.45), sl1: at(c, 2, 0.78) };
  const keys = [
    { t: c.s(0) - 0.4, p: [0.4, 1.4, 1.65], l: [0, 0.86, 0] },
    { t: at(c, 0, 0.6), p: [0.15, 1.28, 1.25], l: [0, 0.87, 0] },
    { t: c.e(1), p: [-0.14, 1.28, 1.2], l: [0, 0.88, 0] },
    { t: c.e(2) + 0.4, p: [-0.34, 1.26, 1.3], l: [0, 0.9, 0] },
  ];
  const drop = (m, f, j) => {
    const u = clamp01(f * 2.2 - j * 0.12);
    const e = u * u;
    m.visible = u > 0.001;
    m.position.copy(m.userData.rest).add(new V3(0, (1 - e) * 0.55, 0));
    m.rotation.set(m.userData.rot.x + (1 - u) * 3, m.userData.rot.y, m.userData.rot.z);
  };
  return {
    scene,
    update(t) {
      glide(keys, t, 36);
      const pp = k(t, T.pop0, T.pop1);
      pot.group.scale.setScalar(Math.max(0.001, pp * (1 + 0.15 * Math.sin(pp * Math.PI))));
      pot.open(k(t, T.open0, T.open1) * (1 - k(t, T.close0, T.close1)));
      const fi = clamp01((t - T.ir0) / (T.ir1 - T.ir0));
      irons.forEach((m, i) => drop(m, fi, i % 9));
      const fl = clamp01((t - T.lf0) / (T.lf1 - T.lf0));
      leaves.forEach((m, i) => drop(m, fl, i % 9));
      const ld = k(t, T.lid0, T.lid1);
      lid.visible = ld > 0.001;
      lid.position.set(0, 0.291 + (1 - ld) * 0.3, 0);
      const sl = k(t, T.sl0, T.sl1);
      seal.visible = sl > 0.01;
      seal.scale.set(1, 1, Math.max(0.01, sl));
      seal.material.opacity = 1;
      ui.label("pot", "களிமண் பானை", new V3(0.09, top + 0.2, 0), win(t, at(c, 0, 0.12), at(c, 0, 0.45), 0.25, 0.2));
      ui.label("iron", "இரும்பு துண்டு", new V3(0.02, top + 0.06, 0.02), win(t, T.ir1 - 0.2, c.e(0) + 0.3, 0.25, 0.2), "cool");
      ui.label("carb", "இலை = கார்பன்", new V3(0.0, top + 0.16, 0.02), win(t, at(c, 1, 0.45), c.e(1) + 0.3, 0.25, 0.2), "good");
      ui.label("seal", "சீல்", new V3(0.09, top + 0.29, 0.03), win(t, T.sl1 - 0.1, c.e(2) + 0.4, 0.25, 0.2));
      ui.draw.push((X, tt) => {
        tick(X, 540, 420, 130, win(t, at(c, 2, 0.82), c.e(2) + 0.4, 0.15, 0.2));
        const p = screen(new V3(0, top + 0.28, 0));
        sparkles(X, p.x, p.y, 150, win(t, T.sl1 - 0.1, T.sl1 + 0.9, 0.1, 0.4), tt, 7, 5);
      });
    },
  };
}

// ───────────── 7–8. Furnace: rows of sealed pots in a brick pit, charcoal, bellows, fire for hours ─────────────
function furnaceScene(c) {
  const M = mats();
  const scene = new THREE.Scene();
  village(scene, { target: [0, 0.3, 0], box: 2.4, hut: true });
  // Brick walls (long side along z).
  const OX = 0.5, OZ = 0.64, WH = 0.18, TH = 0.1;
  box(OX * 2, WH, TH, M.brick, 0, WH / 2, OZ - TH / 2, scene);
  box(OX * 2, WH, TH, M.brick, 0, WH / 2, -OZ + TH / 2, scene);
  box(TH, WH, OZ * 2, M.brick, OX - TH / 2, WH / 2, 0, scene);
  box(TH, WH, OZ * 2, M.brick, -OX + TH / 2, WH / 2, 0, scene);
  const ash = mesh(new THREE.PlaneGeometry(OX * 2 - TH * 2, OZ * 2 - TH * 2), M.ash, false);
  ash.rotation.x = -Math.PI / 2;
  ash.position.y = 0.02;
  ash.receiveShadow = true;
  scene.add(ash);
  // 12 sealed pots (3 × 4), each glowing later.
  const potM = hotMat(0xc8744a, 0xff5a10);
  const potG = new THREE.LatheGeometry(potShell().outer, 32);
  const lidG = new THREE.CylinderGeometry(0.1, 0.1, 0.03, 24);
  const pots = [];
  for (let i = 0; i < 12; i++) {
    const g = new THREE.Group();
    const m = mesh(potG, potM);
    const l = mesh(lidG, potM);
    l.position.y = 0.29;
    g.add(m, l);
    g.position.set(((i % 3) - 1) * 0.24, 0.02, (Math.floor(i / 3) - 1.5) * 0.26);
    g.scale.setScalar(0.85);
    scene.add(g);
    pots.push(g);
  }
  // Charcoal around them.
  const coalM = hotMat(0x2b2420, 0xff4a08);
  const coal = dots(scene, 140, coalM, 0.035, 8);
  coal.castShadow = false;
  // Flames: little cones, flickering.
  const flameM = std(0xffb030, { emissive: 0xff7a10, emissiveIntensity: 1.2, transparent: true, opacity: 0.9, roughness: 0.6 });
  const flameG = new THREE.ConeGeometry(0.045, 0.2, 10);
  const flames = [];
  for (let i = 0; i < 18; i++) {
    const f = mesh(flameG, flameM, false);
    f.userData = { x: (hash(i, 21) - 0.5) * 0.7, z: (hash(i, 22) - 0.5) * 1.0, ph: hash(i, 23) * 6 };
    scene.add(f);
    flames.push(f);
  }
  const sparks = dots(scene, 30, std(0xffd040, { emissive: 0xffa020, emissiveIntensity: 1 }), 0.008, 6);
  sparks.castShadow = false;
  // Bellows on the left with a pipe into the wall, and the worker.
  const bel = [];
  // Behind the furnace (seen over it): two bellows, a pipe into the back wall, the worker.
  for (const x of [-0.17, 0.17]) {
    const b = mesh(new THREE.SphereGeometry(0.18, 20, 14), M.leather);
    b.scale.set(0.7, 0.5, 1.1);
    b.position.set(x, 0.09, -0.98);
    scene.add(b);
    bel.push(b);
  }
  const pipe = mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.4, 12), M.clayCut);
  pipe.rotation.x = Math.PI / 2;
  pipe.position.set(0, 0.12, -0.72);
  scene.add(pipe);
  const worker = person("Worker_Male", { height: 1.68, colors: { Skin: SKIN.brown, Shirt: 0xf2e4c8, Pants: 0x2b6cb0, Vest: 0xff8a1f, Hat: 0xf2e4c8 } });
  worker.group.position.set(0.05, 0, -1.42);
  worker.group.rotation.y = 0;
  scene.add(worker.group);
  const keys = [
    { t: c.s(0) - 0.4, p: [0.45, 2.3, 3.9], l: [0, 0.5, -0.45] },
    { t: c.e(0), p: [0.2, 2.15, 3.6], l: [0, 0.5, -0.45] },
    { t: at(c, 1, 0.5), p: [0.7, 1.95, 3.4], l: [0, 0.55, -0.5] },
    { t: c.e(1) + 0.4, p: [0.9, 1.8, 3.2], l: [0, 0.6, -0.5] },
  ];
  const tCoal = c.s(1) - 0.1, tHot0 = at(c, 1, 0.3), tHot1 = at(c, 1, 0.7);
  return {
    scene,
    update(t) {
      glide(keys, t, 38);
      pots.forEach((g, i) => {
        const u = k(t, at(c, 0, 0.08 + i * 0.055), at(c, 0, 0.16 + i * 0.055));
        g.visible = u > 0.001;
        g.scale.setScalar(0.85 * Math.max(0.001, u * (1 + 0.2 * Math.sin(u * Math.PI))));
      });
      const cf = k(t, tCoal, tCoal + 0.6);
      for (let i = 0; i < 140; i++) {
        if (i >= cf * 140) {
          setDot(coal, i, 0, -99, 0, 0.0001);
          continue;
        }
        const x = (hash(i, 31) - 0.5) * 0.74, z = (hash(i, 32) - 0.5) * 1.04;
        setDot(coal, i, x, 0.04 + hash(i, 33) * 0.16, z, 0.8 + hash(i, 34) * 0.6);
      }
      coal.instanceMatrix.needsUpdate = true;
      const hot = k(t, tHot0, tHot1);
      const flick = 0.85 + 0.15 * Math.sin(t * 9);
      coalM.emissiveIntensity = 1.6 * hot * flick;
      potM.emissiveIntensity = 0.55 * hot;
      flames.forEach((f, i) => {
        const d = f.userData;
        const s = hot * (0.7 + 0.35 * Math.sin(t * 11 + d.ph));
        f.visible = s > 0.02;
        f.position.set(d.x, 0.24 + s * 0.08, d.z);
        f.scale.set(Math.max(0.01, s), Math.max(0.01, s * (1 + 0.3 * Math.sin(t * 7 + d.ph))), Math.max(0.01, s));
      });
      for (let i = 0; i < 30; i++) {
        const u = fract(t * 0.7 + hash(i, 41));
        setDot(sparks, i, (hash(i, 42) - 0.5) * 0.7, 0.3 + u * 0.9, (hash(i, 43) - 0.5) * 0.9, hot * (1 - u) + 0.0001);
      }
      sparks.instanceMatrix.needsUpdate = true;
      // Bellows pump in turn (from line 8).
      const pump = k(t, c.s(1), c.s(1) + 0.3);
      bel.forEach((b, i) => (b.scale.y = 0.5 * (1 - pump * 0.35 * (0.5 + 0.5 * Math.sin(t * 6 + i * Math.PI)))));
      worker.blend(pump > 0.01 ? [["PickUp", 0.55 + 0.12 * Math.sin(t * 6), pump * 0.6], ["Idle", t, 1 - pump * 0.6]] : [["Idle", t, 1]]);
      ui.label("pots", "சீல் பண்ண பானைகள்", new V3(0.05, 0.32, 0.3), win(t, at(c, 0, 0.5), c.e(0) + 0.2, 0.25, 0.2));
      ui.label("bel", "துருத்தி", new V3(-0.17, 0.2, -0.98), win(t, at(c, 1, 0.08), at(c, 1, 0.6), 0.25, 0.2), "cool");
      ui.label("fire", "ரொம்ப சூடு", new V3(0.05, 0.45, 0), win(t, at(c, 1, 0.5), c.e(1) + 0.4, 0.25, 0.2), "hot");
      const ca = win(t, at(c, 1, 0.45), c.e(1) + 0.4, 0.25, 0.2);
      ui.draw.push((X) => clock(X, 240, 300, 90, ca, (t - at(c, 1, 0.45)) * 9));
    },
  };
}

// ───────────── 9–10. Melt: the crucible in section, glowing; iron melts, soaks up carbon; cools slowly ─────────────
function meltScene(c) {
  const M = mats();
  const scene = new THREE.Scene();
  lights(scene, { sun: [-1.5, 3, 2.5], target: [0, 0.14, 0], color: 0xffffff, power: 1.9, hemi: [0xffffff, 0x8a93a6, 0.75], box: 0.8, env: 0.45 });
  const sh = potShell();
  const wallM = hotMat(0xc8744a, 0xff5a10);
  const cutM = hotMat(0x9c4f2c, 0xff3a00);
  const back = lathe(sh.section, wallM, BACK, 48);
  const cap = caps(sh.section, cutM);
  scene.add(back, cap);
  const lid = mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.024, 40, 1, false, Math.PI / 2, Math.PI), wallM);
  lid.position.y = 0.292;
  scene.add(lid);
  const sealM = hotMat(0xe3ad74, 0xff6a10);
  const seal = mesh(new THREE.TorusGeometry(0.096, 0.014, 10, 48, Math.PI), sealM);
  seal.rotation.set(Math.PI / 2, 0, Math.PI);
  seal.position.y = 0.28;
  scene.add(seal);
  // Molten steel: a pool that rises.
  const inB = sh.inner[0].y;
  const LV = 0.12;
  const meltM = std(0xffb347, { emissive: 0xff7a10, emissiveIntensity: 1.1, roughness: 0.3 });
  const poolProf = band(sh.inner, inB, LV);
  const pool = new THREE.Group();
  pool.add(lathe(poolProf, meltM, BACK, 40), caps(poolProf, meltM));
  pool.children[1].position.z = 0.0008;
  scene.add(pool);
  // Iron pieces (shrink as they melt) and leaves (go dark, shrink).
  const ironM = hotMat(0x6f7782, 0xff5a10);
  const irons = [];
  for (let i = 0; i < 9; i++) {
    const m = mesh(new THREE.BoxGeometry(0.042, 0.028, 0.034), ironM);
    m.position.set((hash(i, 1) - 0.5) * 0.1, inB + 0.016 + Math.floor(i / 4) * 0.026, -0.045 + hash(i, 2) * 0.04);
    m.rotation.set(hash(i, 3) * 0.6, hash(i, 4) * 3, hash(i, 5) * 0.6);
    scene.add(m);
    irons.push(m);
  }
  const leafM = hotMat(0x7a9a2e, 0xff3a00);
  const leaves = [];
  for (let i = 0; i < 10; i++) {
    const m = mesh(new THREE.SphereGeometry(0.03, 12, 8), leafM);
    m.scale.set(1, 0.2, 0.55);
    m.position.set((hash(i, 11) - 0.5) * 0.11, inB + 0.1 + hash(i, 12) * 0.06, -0.05 + hash(i, 13) * 0.04);
    m.rotation.set(hash(i, 14), hash(i, 15) * 3, hash(i, 16) * 0.8);
    scene.add(m);
    leaves.push(m);
  }
  // Carbon specks: from the leaves down into the pool.
  const carbon = dots(scene, 40, std(0x161616, { roughness: 0.8 }), 0.006, 8);
  carbon.castShadow = false;
  // Coals under and round the pot.
  const coalM = hotMat(0x2b2420, 0xff4a08);
  const coal = dots(scene, 60, coalM, 0.03, 8);
  coal.castShadow = false;
  for (let i = 0; i < 60; i++) {
    const a = Math.PI * (0.05 + hash(i, 51) * 0.9) + Math.PI;
    const r = 0.13 + hash(i, 52) * 0.12;
    setDot(coal, i, Math.cos(a) * r, -0.01 + hash(i, 53) * 0.08, Math.sin(a) * r * 0.6 - 0.05, 0.8 + hash(i, 54) * 0.6);
  }
  coal.instanceMatrix.needsUpdate = true;
  const tM0 = at(c, 0, 0.05), tM1 = at(c, 0, 0.75), tC0 = at(c, 0, 0.35), tC1 = at(c, 0, 0.95);
  const tCool0 = at(c, 1, 0.1), tCool1 = c.e(1) + 0.3;
  const keys = [
    { t: c.s(0) - 0.4, p: [0.22, 0.42, 0.95], l: [0, 0.13, 0] },
    { t: c.e(0), p: [0.08, 0.3, 0.72], l: [0, 0.1, 0] },
    { t: c.e(1) + 0.4, p: [-0.16, 0.34, 0.85], l: [0, 0.12, 0] },
  ];
  const warm = new THREE.Color(), grey = new THREE.Color(0x8d98a5), hotC = new THREE.Color(0xffb347);
  return {
    scene,
    update(t) {
      ui.backdrop = (X) => {
        const g = X.createLinearGradient(0, 0, 0, H);
        g.addColorStop(0, "#ffe7c2");
        g.addColorStop(1, "#f3c58a");
        X.fillStyle = g;
        X.fillRect(0, 0, W, H);
      };
      glide(keys, t, 36);
      const cool = k(t, tCool0, tCool1);
      const heat = 1 - cool;
      const flick = 0.9 + 0.1 * Math.sin(t * 8);
      wallM.emissiveIntensity = 0.55 * heat * flick;
      cutM.emissiveIntensity = 0.5 * heat * flick;
      sealM.emissiveIntensity = 0.5 * heat;
      coalM.emissiveIntensity = 1.5 * heat * flick;
      const m = k(t, tM0, tM1);
      pool.visible = m > 0.01;
      pool.scale.y = Math.max(0.01, m);
      pool.position.y = inB * (1 - Math.max(0.01, m));
      meltM.emissiveIntensity = 1.1 * heat;
      warm.copy(hotC).lerp(grey, cool);
      meltM.color.copy(warm);
      meltM.metalness = 0.5 * cool;
      ironM.emissiveIntensity = 0.9 * m * heat;
      irons.forEach((ir, i) => {
        const s = 1 - k(t, tM0 + i * 0.08, tM1 - 0.2 + i * 0.04);
        ir.visible = s > 0.02;
        ir.scale.setScalar(Math.max(0.01, s));
      });
      leafM.emissiveIntensity = 0.4 * k(t, tM0, tC0) * heat;
      leafM.color.setHex(0x7a9a2e).lerp(new THREE.Color(0x1c1a18), k(t, tM0, tC0));
      leaves.forEach((lf, i) => {
        const s = 1 - k(t, tC0 + i * 0.05, tC1);
        lf.visible = s > 0.02;
        lf.scale.set(Math.max(0.01, s), 0.2 * Math.max(0.01, s), 0.55 * Math.max(0.01, s));
      });
      for (let i = 0; i < 40; i++) {
        const born = tC0 + hash(i, 61) * (tC1 - tC0 - 0.5);
        const u = clamp01((t - born) / 0.7);
        if (u <= 0 || u >= 1) {
          setDot(carbon, i, 0, -99, 0, 0.0001);
          continue;
        }
        const lf = leaves[i % leaves.length].position;
        setDot(carbon, i, lerp(lf.x, (hash(i, 62) - 0.5) * 0.1, u), lerp(lf.y, inB + LV * m * 0.6, u), lerp(lf.z, 0.0, u), 1.2 * (1 - u * 0.5));
      }
      carbon.instanceMatrix.needsUpdate = true;
      ui.label("melt", "இரும்பு உருகுது", new V3(0.0, inB + 0.06, 0.02), win(t, at(c, 0, 0.15), at(c, 0, 0.5), 0.25, 0.2), "hot");
      ui.label("carb", "கார்பன் உள்ள போகுது", new V3(0.0, inB + 0.13, 0.02), win(t, at(c, 0, 0.5), c.e(0) + 0.3, 0.25, 0.2), "good");
      ui.label("cool", "மெதுவா ஆறுது", new V3(0.0, 0.3, 0.02), win(t, at(c, 1, 0.25), c.e(1) + 0.4, 0.25, 0.2), "cool");
      const ca = win(t, at(c, 1, 0.1), c.e(1) + 0.4, 0.25, 0.2);
      ui.draw.push((X) => clock(X, 800, 330, 95, ca, (t - at(c, 1, 0.1)) * 1.6));
    },
  };
}

// ───────────── 11–12. Cake: break the cooled pot, the steel cake; polish it, the wavy pattern ─────────────
function cakeScene(c) {
  const M = mats();
  const scene = new THREE.Scene();
  village(scene, { target: [0, 0.8, 0], box: 1.4 });
  const top = workTable(scene);
  const sh = potShell();
  // Two halves of the cooled, sooty pot (left x < 0, right x > 0) + lid.
  const halfL = lathe(sh.section, M.clayBurnt, [Math.PI, Math.PI], 48);
  const halfR = lathe(sh.section, M.clayBurnt, [0, Math.PI], 48);
  const pivL = new THREE.Group(), pivR = new THREE.Group();
  pivL.position.set(-0.09, top, 0);
  pivR.position.set(0.09, top, 0);
  halfL.position.x = 0.09;
  halfR.position.x = -0.09;
  const capL = caps(sh.section, M.clayCut);
  capL.rotation.y = Math.PI / 2;
  capL.position.x = 0.09;
  pivL.add(halfL, capL);
  const capR = caps(sh.section, M.clayCut);
  capR.rotation.y = Math.PI / 2;
  capR.position.x = -0.09;
  pivR.add(halfR, capR);
  scene.add(pivL, pivR);
  const lid = mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.022, 40), M.clayBurnt);
  scene.add(lid);
  const ck = cake(0.07);
  scene.add(ck.group);
  // A small hammer that taps the pot.
  const hammer = new THREE.Group();
  const hh = mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.32, 10), M.wood);
  hh.position.y = -0.16;
  const head = mesh(new THREE.BoxGeometry(0.1, 0.05, 0.05), M.anvil);
  head.position.y = -0.32;
  hammer.add(hh, head);
  scene.add(hammer);
  // The polishing cloth.
  const cloth = mesh(new THREE.BoxGeometry(0.12, 0.02, 0.09), M.cloth);
  scene.add(cloth);
  const glint = sprites(scene, 1, { color: 0xffffff });
  const tHit = at(c, 0, 0.35), tSplit1 = at(c, 0, 0.55), tUp0 = at(c, 0, 0.55), tUp1 = at(c, 0, 0.78);
  const tRub0 = at(c, 1, 0.08), tRub1 = at(c, 1, 0.55), tShow = at(c, 1, 0.7);
  const C0 = new V3(0, top + sh.inner[0].y, 0), C1 = new V3(0, top + 0.2, 0.08);
  const keys = [
    { t: c.s(0) - 0.4, p: [0.3, 1.3, 1.3], l: [0, 0.88, 0] },
    { t: c.e(0), p: [0.12, 1.18, 1.0], l: [0, 0.92, 0] },
    { t: c.e(1) + 0.4, p: [0.02, 1.16, 0.82], l: [0, 0.94, 0.06] },
  ];
  return {
    scene,
    update(t) {
      glide(keys, t, 36);
      // Hammer: lifts, taps the lid edge at tHit, goes away.
      const hv = win(t, c.s(0) - 0.2, tHit + 0.4, 0.25, 0.25);
      hammer.visible = hv > 0.01;
      const sw = t < tHit ? k(t, tHit - 0.45, tHit) : 1 - k(t, tHit, tHit + 0.3);
      hammer.position.set(0.25 - 0.1 * sw, top + 0.62 - 0.2 * sw, 0.04);
      hammer.rotation.z = -1.2 + 0.9 * sw;
      // Split: halves fall apart.
      const sp = k(t, tHit + 0.05, tSplit1);
      pivL.rotation.z = sp * 0.9;
      pivR.rotation.z = -sp * 0.9;
      pivL.position.x = -0.09 - sp * 0.05;
      pivR.position.x = 0.09 + sp * 0.05;
      lid.position.set(-sp * 0.25, top + 0.291 + Math.sin(sp * Math.PI) * 0.12 - sp * 0.27, sp * 0.1);
      lid.rotation.z = sp * 1.4;
      // Cake rises to the middle and turns its face to us.
      const up = k(t, tUp0, tUp1);
      ck.group.position.copy(C0).lerp(C1, up);
      ck.group.position.y += Math.sin(up * Math.PI) * 0.05;
      const face = k(t, tUp1, c.e(0) + 0.6);
      ck.group.rotation.set(0.15 + face * 1.05, t * 0.15 * (1 - face), 0);
      ck.group.scale.setScalar(1 + 0.55 * face);
      // Polish: the cloth rubs, the pattern comes up.
      const rv = win(t, tRub0 - 0.1, tRub1 + 0.2, 0.2, 0.25);
      cloth.visible = rv > 0.01;
      ck.group.updateMatrixWorld(true);
      const rubP = new V3(0.03 * Math.sin(t * 14), 0.045, 0.03 * Math.cos(t * 11)).applyMatrix4(ck.group.matrixWorld);
      cloth.position.copy(rubP).add(new V3(0, 0, 0.012 + (1 - rv) * 0.2));
      cloth.rotation.set(ck.group.rotation.x, 0, 0.3 * Math.sin(t * 9));
      ck.shine(k(t, tRub0 + 0.2, tShow));
      const gl = fract((t - tShow) / 1.6);
      const gp = new V3(-0.06 + gl * 0.12, 0.045, -0.03 + gl * 0.06).applyMatrix4(ck.group.matrixWorld);
      setSprite(glint[0], gp.x, gp.y, gp.z + 0.01, 0.06, t > tShow ? 0.8 * Math.sin(gl * Math.PI) : 0);
      ui.label("cake", "ஸ்டீல் கட்டி", C1.clone().add(new V3(0, 0.05, 0)), win(t, tUp1 - 0.1, c.e(0) + 0.3, 0.25, 0.2), "cool");
      ui.label("pat", "அலை அலையா!", C1.clone().add(new V3(0, 0.09, 0)), win(t, tShow, c.e(1) + 0.4, 0.25, 0.2), "good");
      const cp = screen(ck.group.position);
      ui.draw.push((X, tt) => {
        sparkles(X, cp.x, cp.y, 170, win(t, tUp1 - 0.1, tUp1 + 0.9, 0.1, 0.4), tt, 7, 8);
        sparkles(X, cp.x, cp.y, 260, win(t, tShow - 0.1, c.e(1) + 0.4, 0.1, 0.3), tt, 9, 12);
      });
    },
  };
}

// ───────────── 13. Dig: the Kodumanal excavation, furnace bricks and crucible shards ─────────────
function digScene(c) {
  const M = mats();
  const scene = new THREE.Scene();
  village(scene, { target: [0, 0, 0], box: 2.4, hut: false });
  // A pit 1.6 × 1.2, 0.4 deep: soil walls (the ground plane is hidden under a raised rim of soil).
  const PW = 1.15, PD = 0.85, DEP = 0.35;
  const rim = (w, d, x, z) => box(w, DEP, d, M.sand, x, -DEP / 2 + 0.002, z, scene);
  const floor = mesh(new THREE.PlaneGeometry(PW, PD), M.soilFloor);
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -DEP + 0.004;
  scene.add(floor);
  // Soil walls: back (facing +z), left (facing +x), right (facing -x).
  for (const [w, x, z, ry] of [[PW, 0, -PD / 2 + 0.002, 0], [PD, -PW / 2 + 0.002, 0, Math.PI / 2], [PD, PW / 2 - 0.002, 0, -Math.PI / 2]]) {
    const wall = mesh(new THREE.PlaneGeometry(w, DEP), M.soil, false);
    wall.position.set(x, -DEP / 2, z);
    wall.rotation.y = ry;
    scene.add(wall);
  }
  // The yard around the pit sits at y = 0: we fake the hole by cutting the ground plane into 4 pieces.
  scene.children.filter((o) => o.isMesh && o.geometry.type === "PlaneGeometry" && o.geometry.parameters.width === 90).forEach((o) => (o.visible = false));
  rim(40, 20, 0, -PD / 2 - 10);
  rim(40, 20, 0, PD / 2 + 10);
  rim(20, PD, -PW / 2 - 10, 0);
  rim(20, PD, PW / 2 + 10, 0);
  // Pegs and strings round the pit.
  for (const [x, z] of [[-PW / 2, -PD / 2], [PW / 2, -PD / 2], [-PW / 2, PD / 2], [PW / 2, PD / 2]]) box(0.03, 0.22, 0.03, M.peg, x, 0.11, z, scene);
  box(PW, 0.008, 0.008, M.string, 0, 0.18, -PD / 2, scene);
  box(PW, 0.008, 0.008, M.string, 0, 0.18, PD / 2, scene);
  box(0.008, 0.008, PD, M.string, -PW / 2, 0.18, 0, scene);
  box(0.008, 0.008, PD, M.string, PW / 2, 0.18, 0, scene);
  // Furnace remains: a half ring of bricks.
  const finds = [];
  for (let i = 0; i < 9; i++) {
    const a = Math.PI * (0.05 + (i / 8) * 0.9);
    const b = box(0.12, 0.07, 0.07, M.brick, -0.22 + Math.cos(a) * 0.22, -DEP + 0.04, -0.12 - Math.sin(a) * 0.2, scene);
    b.rotation.y = -a + Math.PI / 2;
    finds.push(b);
  }
  // Crucible shards: pieces of a pot wall, one almost whole pot.
  const sh = potShell();
  for (let i = 0; i < 6; i++) {
    const s = lathe(sh.section, M.clayBurnt, [hash(i, 71) * 6, 1.0 + hash(i, 72) * 0.9], 16);
    s.scale.setScalar(0.8);
    s.position.set(0.22 + (hash(i, 73) - 0.5) * 0.4, -DEP + 0.03, 0.12 + (hash(i, 74) - 0.5) * 0.3);
    s.rotation.set(Math.PI / 2 + (hash(i, 75) - 0.5) * 0.6, 0, hash(i, 76) * 3);
    scene.add(s);
    finds.push(s);
  }
  // Tools left on the edge: a brush and a trowel.
  const brush = mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.22, 8), M.wood);
  brush.rotation.set(Math.PI / 2, 0, 0.6);
  brush.position.set(0.68, 0.015, 0.25);
  scene.add(brush);
  box(0.06, 0.03, 0.05, M.leather, 0.62, 0.02, 0.34, scene);
  const trowel = mesh(new THREE.ConeGeometry(0.05, 0.12, 4), M.iron);
  trowel.rotation.set(-Math.PI / 2, 0, 0.3);
  trowel.scale.set(1, 1, 0.15);
  trowel.position.set(-0.7, 0.01, 0.3);
  scene.add(trowel);
  const keys = [
    { t: c.s(0) - 0.4, p: [-0.45, 1.95, 2.75], l: [0.05, -0.15, -0.1] },
    { t: at(c, 0, 0.55), p: [0.05, 1.8, 2.5], l: [0.12, -0.15, -0.1] },
    { t: c.e(0) + 0.4, p: [0.5, 1.8, 2.55], l: [0.18, -0.12, -0.1] },
  ];
  const tF = at(c, 0, 0.12);
  return {
    scene,
    update(t) {
      glide(keys, t, 38);
      finds.forEach((f, i) => {
        const u = k(t, tF + i * 0.1, tF + i * 0.1 + 0.3);
        f.visible = u > 0.001;
        f.scale.setScalar(Math.max(0.001, u * (1 + 0.25 * Math.sin(u * Math.PI))));
      });
      ui.label("fur", "சூளை", new V3(-0.22, -DEP + 0.08, -0.2), win(t, at(c, 0, 0.3), c.e(0) + 0.4, 0.25, 0.2), "hot");
      ui.label("shard", "பானை துண்டு", new V3(0.25, -DEP + 0.06, 0.15), win(t, at(c, 0, 0.42), c.e(0) + 0.4, 0.25, 0.2));
      const yrs = Math.round(ease(clamp01((t - at(c, 0, 0.55)) / ((c.e(0) - at(c, 0, 0.55)) * 0.6))) * 2000);
      const ya = win(t, at(c, 0, 0.55), c.e(0) + 0.4, 0.25, 0.2);
      ui.draw.push((X) => {
        nameTag(X, "கொடுமணல், தமிழ்நாடு", 540, 250, win(t, c.s(0) + 0.1, c.e(0) + 0.4, 0.25, 0.2), { font: '64px "Head"' });
        bigText(X, `${yrs.toLocaleString("en-US")}+`, 540, 450, '120px "Pop"', "#ffffff", ya);
        bigText(X, "வருஷம் பழசு", 540, 535, '64px "Head"', "#ffd23c", ya);
      });
    },
  };
}

// ───────────── 14. Ship: traders carry the cakes across the sea to Persia ─────────────
function shipScene(c) {
  const M = mats();
  const scene = new THREE.Scene();
  scene.background = sky("#4fa3f7", "#dff1ff");
  scene.fog = new THREE.Fog(0xdff1ff, 14, 45);
  lights(scene, { sun: [4, 8, 5], target: [0, 0, 0], color: 0xfff3dd, power: 2.6, hemi: [0xe8f4ff, 0x6a8fb8, 1], box: 4, env: 0.6 });
  const sea = mesh(new THREE.PlaneGeometry(120, 120), M.sea, false);
  sea.rotation.x = -Math.PI / 2;
  sea.receiveShadow = true;
  scene.add(sea);
  // Left: South Indian coast (green, sand, palms, a hut). Right: Persia (pale sand, a blue dome).
  const coastL = mesh(new THREE.BoxGeometry(8, 0.3, 14), M.hill);
  coastL.position.set(-5.0, 0.05, -2);
  scene.add(coastL);
  const beachL = mesh(new THREE.BoxGeometry(1.0, 0.2, 14), M.sand);
  beachL.position.set(-0.75, 0.02, -2);
  scene.add(beachL);
  palm(scene, -1.6, -1.0, 0.55);
  palm(scene, -2.2, 0.7, 0.5);
  palm(scene, -1.5, 1.6, 0.45);
  hutAt(scene, -2.6, -0.6, 0.3);
  const coastR = mesh(new THREE.BoxGeometry(8, 0.3, 14), M.sandPale);
  coastR.position.set(8.4, 0.05, -2);
  scene.add(coastR);
  const bld = box(1.2, 0.8, 1.0, M.white, 6.0, 0.6, -1.2, scene);
  const dome = mesh(new THREE.SphereGeometry(0.42, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), M.dome);
  dome.position.set(6.0, 1.0, -1.2);
  scene.add(dome);
  box(0.8, 0.5, 0.8, M.white, 7.2, 0.4, 0.4, scene);
  palm(scene, 5.2, 0.8, 0.5);
  // The ship.
  const ship = new THREE.Group();
  const hull = mesh(new THREE.BoxGeometry(1.1, 0.22, 0.42), M.hull);
  hull.position.y = 0.11;
  ship.add(hull);
  const bow = mesh(new THREE.ConeGeometry(0.21, 0.4, 4), M.hull);
  bow.rotation.set(0, Math.PI / 4, -Math.PI / 2);
  bow.scale.set(1, 1, 0.7);
  bow.position.set(0.74, 0.12, 0);
  ship.add(bow);
  const mast = mesh(new THREE.CylinderGeometry(0.02, 0.025, 1.1, 8), M.woodDark);
  mast.position.set(0.05, 0.75, 0);
  ship.add(mast);
  const sail = mesh(new THREE.PlaneGeometry(0.7, 0.62, 8, 4), M.sail);
  sail.rotation.y = Math.PI / 2 - 0.85;
  sail.position.set(0.08, 0.8, 0);
  ship.add(sail);
  const stripe = mesh(new THREE.PlaneGeometry(0.7, 0.12), M.sailStripe);
  stripe.rotation.y = Math.PI / 2 - 0.85;
  stripe.position.set(0.08 + 0.006 * Math.cos(0.85), 0.82, 0.006 * Math.sin(0.85));
  ship.add(stripe);
  for (let i = 0; i < 3; i++) {
    const cr = box(0.18, 0.14, 0.18, M.crate, -0.38 + i * 0.2 + (i === 2 ? 0.15 : 0), 0.29, (i - 1) * 0.06);
    ship.add(cr);
    const ck = mesh(new THREE.CylinderGeometry(0.05, 0.055, 0.03, 16), M.steel);
    ck.position.set(cr.position.x, 0.375, cr.position.z);
    ship.add(ck);
  }
  scene.add(ship);
  const wake = dots(scene, 40, M.white, 0.03, 8);
  wake.castShadow = false;
  const x0 = 0.6, x1 = 4.3;
  const t0 = c.s(0) - 0.3, t1 = c.e(0) + 0.3;
  return {
    scene,
    update(t) {
      const u = clamp01((t - t0) / (t1 - t0));
      const x = lerp(x0, x1, ease(u * 0.15 + u * 0.85));
      const splash = Math.exp(-Math.pow((t - at(c, 0, 0.4)) * 3, 2));
      ship.position.set(x, -0.04 + 0.03 * Math.sin(t * 2.4) - 0.04 * splash, 0.3);
      ship.rotation.set(0.05 * Math.sin(t * 1.9), 0, 0.04 * Math.sin(t * 2.4 + 1) + 0.08 * splash);
      M.sea.map.offset.set(t * 0.02, t * 0.01);
      for (let i = 0; i < 40; i++) {
        const w = fract(t * 0.8 + hash(i, 81));
        setDot(wake, i, x - 0.6 - w * 1.4, 0.01, 0.3 + (hash(i, 82) - 0.5) * (0.2 + w * 0.6), (1 - w) * 1.2 + 0.0001, 0.3 * (1 - w) + 0.0001, (1 - w) * 1.2 + 0.0001);
      }
      wake.instanceMatrix.needsUpdate = true;
      const lx = x + lerp(-0.45, 0.45, u);
      camera.position.set(lx - 0.3, 1.9, 4.3);
      camera.lookAt(lx, 0.25, -0.1);
      camera.fov = 40;
      camera.updateProjectionMatrix();
      camera.updateMatrixWorld(true);
      ui.label("from", "தென்னிந்தியா", new V3(-1.0, 0.3, 0.4), win(t, c.s(0), at(c, 0, 0.45), 0.25, 0.25), "good");
      ui.label("cargo", "ஸ்டீல் கட்டிகள்", ship.position.clone().add(new V3(-0.2, 0.42, 0)), win(t, at(c, 0, 0.25), at(c, 0, 0.7), 0.25, 0.2), "cool");
      ui.label("to", "பெர்ஷியா", new V3(5.4, 0.9, 0.4), win(t, at(c, 0, 0.7), c.e(0) + 0.3, 0.25, 0.2));
      ui.draw.push((X) => arrow(X, 540, 440, 0, 260, win(t, c.s(0), c.e(0) + 0.3, 0.3, 0.2), "#ffffff", 34));
    },
  };
}

// ───────────── 15. Sword: the cake hammered on the anvil becomes a patterned blade ─────────────
function swordScene(c) {
  const M = mats();
  const scene = new THREE.Scene();
  village(scene, { target: [0, 0.8, 0], box: 1.8, ground: M.sandPale, hut: false });
  box(2.4, 1.6, 1.6, M.white, -2.6, 0.8, -5.5, scene);
  const dome = mesh(new THREE.SphereGeometry(0.75, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), M.dome);
  dome.position.set(-2.6, 1.6, -5.5);
  palm(scene, 1.8, -4.5, 1);
  scene.add(dome);
  // Anvil on a stump.
  const stump = mesh(new THREE.CylinderGeometry(0.2, 0.22, 0.5, 20), M.woodDark);
  stump.position.y = 0.25;
  scene.add(stump);
  box(0.42, 0.12, 0.16, M.anvil, 0, 0.56, 0, scene);
  box(0.2, 0.12, 0.12, M.anvil, 0, 0.5, 0, scene);
  const horn = mesh(new THREE.ConeGeometry(0.06, 0.2, 14), M.anvil);
  horn.rotation.z = Math.PI / 2;
  horn.position.set(0.3, 0.59, 0);
  scene.add(horn);
  const TOP = 0.62;
  // The hot cake → bar.
  const hotM = std(0xffa040, { emissive: 0xff6a10, emissiveIntensity: 1, roughness: 0.4 });
  const piece = mesh(new THREE.CylinderGeometry(0.06, 0.065, 0.04, 28), hotM);
  scene.add(piece);
  const sw = sword();
  scene.add(sw.group);
  const hammer = new THREE.Group();
  const hh = mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.4, 10), M.wood);
  hh.position.y = -0.2;
  const head = mesh(new THREE.BoxGeometry(0.12, 0.06, 0.06), M.anvil);
  head.position.y = -0.4;
  hammer.add(hh, head);
  scene.add(hammer);
  const smith = person("Worker_Male", { height: 1.7, colors: { Skin: SKIN.light, Shirt: 0xfff1d6, Pants: 0x5a3e8a, Vest: 0x2a9d8f, Hat: 0xe2456a } });
  smith.group.position.set(0.7, 0, -2.3);
  smith.group.rotation.y = -0.3;
  scene.add(smith.group);
  const sparks = dots(scene, 30, std(0xffd040, { emissive: 0xffa020, emissiveIntensity: 1 }), 0.007, 6);
  sparks.castShadow = false;
  const hits = [at(c, 0, 0.12), at(c, 0, 0.32)];
  const tForm0 = at(c, 0, 0.4), tForm1 = at(c, 0, 0.55), tUp0 = at(c, 0, 0.55), tUp1 = at(c, 0, 0.78);
  const keys = [
    { t: c.s(0) - 0.4, p: [0.3, 1.3, 1.85], l: [0, 0.68, 0] },
    { t: at(c, 0, 0.45), p: [0.2, 1.3, 2.0], l: [0, 0.74, 0] },
    { t: at(c, 0, 0.75), p: [0.3, 1.35, 2.9], l: [0, 1.1, 0] },
    { t: c.e(0) + 0.4, p: [0.12, 1.4, 2.6], l: [0, 1.15, 0] },
  ];
  return {
    scene,
    update(t) {
      glide(keys, t, 36);
      // Hammer strikes.
      let sw0 = 0, lastHit = -99;
      for (const h of hits) {
        if (t > h - 0.4 && t < h + 0.25) sw0 = t < h ? k(t, h - 0.35, h) : 1 - k(t, h, h + 0.25);
        if (t >= h) lastHit = h;
      }
      const hv = win(t, c.s(0) - 0.3, tForm0, 0.2, 0.2);
      hammer.visible = hv > 0.01;
      hammer.position.set(0.05, TOP + 0.47 + 0.12 * (1 - sw0), -0.05);
      hammer.rotation.x = -1.1 + 0.95 * sw0;
      // The piece stretches with each hit, then becomes the blade.
      const n = hits.filter((h) => t >= h).length;
      const sq = Math.exp(-Math.pow((t - lastHit) * 8, 2));
      const L = 1 + n * 1.6;
      const form = k(t, tForm0, tForm1);
      piece.visible = form < 0.99;
      piece.position.set(0, TOP + 0.02, 0);
      piece.scale.set(L * (1 - form) + 0.001, Math.max(0.05, (1 - 0.2 * n) * (1 - 0.3 * sq)), Math.max(0.05, 1 - 0.15 * n));
      hotM.emissiveIntensity = 1 - 0.6 * form;
      // The sword: lies on the anvil, then rises upright facing us.
      const up = k(t, tUp0, tUp1);
      sw.group.visible = form > 0.01;
      sw.group.scale.setScalar(Math.max(0.001, form));
      const lying = new V3(-0.35, TOP + 0.02, 0.02), upright = new V3(0, 0.72, 0.15);
      sw.group.position.copy(lying).lerp(upright, up);
      sw.group.rotation.set((1 - up) * -Math.PI / 2, 0, (1 - up) * -Math.PI / 2);
      for (let i = 0; i < 30; i++) {
        const u = clamp01((t - lastHit) / 0.6);
        const a = hash(i, 91) * Math.PI * 2;
        const sp = 0.2 + hash(i, 92) * 0.4;
        const on = lastHit > 0 && u < 1;
        setDot(sparks, i, Math.cos(a) * sp * u, TOP + 0.05 + Math.sin(u * Math.PI) * 0.15 * (0.5 + hash(i, 93)), Math.sin(a) * sp * u * 0.6, on ? 1 - u : 0.0001);
      }
      sparks.instanceMatrix.needsUpdate = true;
      smith.pose("Idle", t);
      ui.label("blade", "அதே அலை டிசைன்", new V3(0.03, 1.35, 0.15), win(t, at(c, 0, 0.72), c.e(0) + 0.4, 0.25, 0.2), "good");
      const sp = screen(new V3(0.03, 1.2, 0.15));
      ui.draw.push((X, tt) => sparkles(X, sp.x, sp.y, 260, win(t, tUp1 - 0.1, c.e(0) + 0.4, 0.1, 0.3), tt, 9, 14));
    },
  };
}

// ───────────── 16–17. Name: Damascus swords, but the steel is Wootz (ukku / urukku) ─────────────
function nameScene(c) {
  const scene = new THREE.Scene();
  village(scene, { target: [0, 0.9, 0], box: 2.2 });
  const d = display(scene);
  const keys = [
    { t: c.s(0) - 0.4, p: [-0.85, 1.35, 3.1], l: [-0.1, 1.08, 0] },
    { t: c.e(0), p: [-0.2, 1.3, 2.95], l: [-0.15, 1.05, 0] },
    { t: c.e(1) + 0.4, p: [0.55, 1.35, 2.85], l: [-0.1, 1.08, 0] },
  ];
  const glint = sprites(scene, 1, { color: 0xffffff });
  const tName = at(c, 0, 0.78);
  return {
    scene,
    update(t) {
      glide(keys, t, 36);
      const g = fract((t - c.s(0)) / 2.2);
      setSprite(glint[0], 0.02 + 0.075 * Math.pow(0.1 + g * 0.8, 2), 1.0 + g * 0.9, 0.03, 0.12, 0.8 * Math.sin(g * Math.PI));
      ui.label("dam", "டமாஸ்கஸ் வாள்", new V3(0.02, 1.6, 0.02), win(t, c.s(0) + 0.2, tName - 0.05, 0.25, 0.2), "cool");
      const ckP = new V3(0, 0.77, 0.21);
      const nt = win(t, tName, c.e(1) + 0.4, 0.2, 0.2);
      ui.draw.push((X, tt) => {
        const p = screen(ckP);
        sparkles(X, p.x, p.y, 140, win(t, tName - 0.1, c.e(1) + 0.4, 0.1, 0.3), tt, 7, 31);
        nameTag(X, "வூட்ஸ் ஸ்டீல்", 540, 330, nt, { font: '84px "Head"' });
        // Line 17: the two words it came from, arrows up into the name.
        const a1 = win(t, at(c, 1, 0.12), c.e(1) + 0.4, 0.2, 0.2), a2 = win(t, at(c, 1, 0.32), c.e(1) + 0.4, 0.2, 0.2);
        chip(X, "உருக்கு", 270, 600, a1);
        arrow(X, 300, 535, -Math.PI / 2 + 0.45, 120, a1, "#ff9f1c", 24);
        chip(X, "உக்கு", 810, 600, a2);
        arrow(X, 780, 535, -Math.PI / 2 - 0.45, 120, a2, "#ff9f1c", 24);
      });
    },
  };
}

/** Thumbnail: the display (sword upright + cake) from the hook's wide pose. */
export const THUMB = {
  at: 1.1,
  y: 130,
  centerY: 1210,
  lines: [
    { text: "உலகமே தேடுன", kind: "ink", size: 104 },
    { text: "நம்ம ஊரு <em>Steel!</em>", kind: "banner", size: 96 },
    { text: "வாங்க <em>பாக்கலாம்</em>", kind: "banner", size: 72, y: 0, color: "#0b1d4a", stroke: "#030a1f", tilt: 0.025 },
  ],
};

export const SCENES = {
  hook: (c, tl) => hero(c, tl, "start"),
  outro: (c, tl) => hero(c, tl, "end"),
  iron: ironScene,
  pot: potScene,
  furnace: furnaceScene,
  melt: meltScene,
  cake: cakeScene,
  dig: digScene,
  ship: shipScene,
  sword: swordScene,
  name: nameScene,
};
