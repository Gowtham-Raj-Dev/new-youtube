/**
 * Ulagam Ippo 37 "Keezhadi Ring Wells": why the wells of Keezhadi (near Madurai) are stacks of baked-clay rings.
 * Build-it story: let's dig a well ourselves → Keezhadi is by the Vaigai, the ground is sand → dig a plain pit →
 * the sand slides in and fills it back → the Keezhadi fix: kiln-baked clay rings (77 cm wide, 44 cm tall) →
 * put the first ring in, dig only the sand inside → the ring sinks by itself, a new ring goes on top (how they
 * probably did it) → the sand outside pushes, the rings hold it → each ring locks into the next, no sand leaks →
 * only spring water comes in from below → Keezhadi on the map (near Madurai, Sivaganga district) → the dig:
 * brick buildings, a drain, a pot with Tamil-Brahmi letters → water storage (some may be soak pits) →
 * 2,000+ years old, "உறைகிணறு" → loops back to the hook (the finished well, cut in half).
 *
 * The well set is a cutaway: the ground is one big block (top y = 0) cut along z = 0, with a half shaft
 * (radius R) at x = 0. Everything in the shaft (rings, sand, water) is cut in half too (back half, z <= 0).
 * 1 unit = 1 m.
 */
import { THREE, V3, V2, ui, camera, W, H, clamp01, ease, lerp, k, win, fract, hash, sky, lights, box, dots, setDot, glide } from "/core.js";
import { loadPeople, person, SKIN } from "/kit/people.js";
import { cross, tick, arrow, sparkles, nameTag } from "/kit/icons.js";

export async function preload() {
  await loadPeople(["Casual_Male", "Worker_Male", "Worker_Female"]);
}

// ───────────── helpers ─────────────
const at = (c, i, f) => c.s(i) + (c.e(i) - c.s(i)) * f;
const screen = (v) => {
  const p = v.clone().project(camera);
  return { x: ((p.x + 1) / 2) * W, y: ((1 - p.y) / 2) * H };
};
const std = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.6, metalness: 0, ...o });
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
  t.repeat.set(repeat[0], repeat[1]);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}
/** Speckled ground: a base colour and many soft dots (deterministic). */
const speck = (base, cols, n, r = 2) => (g, w, h) => {
  g.fillStyle = base;
  g.fillRect(0, 0, w, h);
  for (let i = 0; i < n; i++) {
    g.fillStyle = cols[i % cols.length];
    g.globalAlpha = 0.3 + hash(i, 9) * 0.5;
    g.beginPath();
    g.arc(hash(i, 7) * w, hash(i, 8) * h, r * (0.5 + hash(i, 6)), 0, 7);
    g.fill();
  }
  g.globalAlpha = 1;
};
/** Sandy strata for the cut face: wavy horizontal sand bands and grains. */
function strataTex(repeat) {
  return canvasTex(512, 512, (g, s) => {
    const bands = ["#f3dcaa", "#e8c98f", "#f0d6a2", "#ddbd82", "#ebcf98", "#d8b77c", "#e6c68c", "#d2ae72"];
    const n = bands.length;
    for (let b = 0; b < n; b++) {
      g.fillStyle = bands[b];
      g.beginPath();
      const y0 = (b / n) * s;
      g.moveTo(0, s);
      g.lineTo(0, y0);
      for (let x = 0; x <= s; x += 16) g.lineTo(x, y0 + Math.sin(x * 0.0245 + b * 1.7) * 6);
      g.lineTo(s, s);
      g.closePath();
      g.fill();
    }
    for (let i = 0; i < 520; i++) {
      g.fillStyle = ["#b8935c", "#c9a46a", "#fff3d4", "#a8845a"][i % 4];
      g.globalAlpha = 0.45 + hash(i, 3) * 0.5;
      g.beginPath();
      g.ellipse(hash(i, 1) * s, hash(i, 2) * s, 1.5 + hash(i, 4) * 4, 1.2 + hash(i, 5) * 2.5, 0, 0, 7);
      g.fill();
    }
    g.globalAlpha = 1;
  }, repeat);
}
/** Twisted rope stripes (for the rope bands moulded on the rings). */
function ropeTex() {
  return canvasTex(128, 32, (g, w, h) => {
    g.fillStyle = "#cf7448";
    g.fillRect(0, 0, w, h);
    g.strokeStyle = "#9c4a26";
    g.lineWidth = 5;
    for (let x = -32; x < w + 32; x += 16) {
      g.beginPath();
      g.moveTo(x, 0);
      g.lineTo(x + 18, h);
      g.stroke();
    }
  }, [36, 1]);
}
function brickTex(repeat) {
  return canvasTex(256, 128, (g, w, h) => {
    g.fillStyle = "#ecd9b6";
    g.fillRect(0, 0, w, h);
    const rows = 4, bw = w / 2, bh = h / rows;
    for (let y = 0; y < rows; y++)
      for (let i = -1; i < 3; i++) {
        const v = hash(y * 7 + i, 3) * 24 - 12;
        g.fillStyle = `rgb(${200 + v},${102 + v * 0.7},${60 + v * 0.5})`;
        g.fillRect(i * bw + (y % 2) * (bw / 2) + 3, y * bh + 3, bw - 6, bh - 6);
      }
  }, repeat);
}
/** A pot with a band of scratched marks (old-letter style strokes, not real words). */
function potTex() {
  return canvasTex(256, 128, (g, w, h) => {
    g.fillStyle = "#b9532e";
    g.fillRect(0, 0, w, h);
    g.fillStyle = "#2a1a14";
    g.fillRect(0, 0, w, h * 0.12);
    g.strokeStyle = "#f3e2c4";
    g.lineWidth = 4;
    g.lineCap = "round";
    for (let i = 0; i < 9; i++) {
      const x = 14 + i * 27, y = h * 0.42;
      const kind = i % 4;
      g.beginPath();
      g.moveTo(x, y - 14);
      g.lineTo(x, y + 14);
      if (kind === 0) { g.moveTo(x - 8, y); g.lineTo(x + 8, y); }
      if (kind === 1) { g.moveTo(x, y - 14); g.lineTo(x + 10, y - 4); }
      if (kind === 2) { g.moveTo(x - 9, y + 14); g.lineTo(x + 9, y + 14); }
      if (kind === 3) { g.moveTo(x, y); g.lineTo(x + 10, y + 10); }
      g.stroke();
    }
  }, [1, 1]);
}

let MAT = null;
function mats() {
  if (MAT) return MAT;
  MAT = {
    strata: std(0xffffff, { map: strataTex([0.5, 0.45]), roughness: 0.95 }),
    top: std(0xffffff, { map: canvasTex(256, 256, speck("#e6cc93", ["#cfae72", "#f6e4bb", "#8fc062", "#79b04f"], 900, 2.4), [0.6, 0.6]), roughness: 0.95 }),
    loose: std(0xffffff, { map: canvasTex(256, 256, speck("#efd6a0", ["#d6b679", "#fbecc6", "#c7a467"], 800, 2.2), [3, 3]), roughness: 0.95 }),
    field: std(0x8cc46a, { roughness: 0.95 }),
    hill: std(0x9fd07a, { roughness: 0.9 }),
    ring: std(0xc96a3f, { roughness: 0.8, side: THREE.DoubleSide }),
    ring2: std(0xe08e5c, { roughness: 0.8, side: THREE.DoubleSide }),
    ringCut: std(0x9e4a28, { roughness: 0.9, side: THREE.DoubleSide }),
    rope: std(0xffffff, { map: ropeTex(), roughness: 0.8 }),
    water: new THREE.MeshStandardMaterial({ color: 0x3aa2f0, roughness: 0.1, transparent: true, opacity: 0.82, depthWrite: false }),
    waterDot: std(0x7fd0ff, { roughness: 0.2 }),
    sandDot: std(0xdcbc82, { roughness: 1 }),
    wood: std(0x9a6a3e, { roughness: 0.85 }),
    pot: std(0xb9532e, { roughness: 0.75 }),
    potMarks: std(0xffffff, { map: potTex(), roughness: 0.75 }),
    rope2: std(0xe8d4a8, { roughness: 0.9 }),
    trunk: std(0x8a5a32, { roughness: 0.9 }),
    leaf: std(0x3f9a3a, { roughness: 0.8 }),
    hut: std(0xf3e6c8, { roughness: 0.9 }),
    roof: std(0xc9a25a, { roughness: 0.9 }),
    river: std(0x3d9be6, { roughness: 0.3 }),
    kiln: std(0xc0703f, { roughness: 0.85 }),
    kilnMouth: std(0x3a2418, { roughness: 1 }),
    brick: std(0xffffff, { map: brickTex([3, 2]), roughness: 0.85 }),
    floor: std(0xcaa679, { roughness: 1 }),
    stake: std(0xf5f0e6, { roughness: 0.7 }),
    land: std(0xe9d3a0, { roughness: 0.95 }),
    landGreen: std(0xb7d98c, { roughness: 0.95 }),
    district: std(0xf6e08c, { roughness: 0.95, side: THREE.DoubleSide }),
    pin: std(0xe8261c, { roughness: 0.4 }),
    pinHead: std(0xffffff, { roughness: 0.4 }),
    board: std(0xa8723f, { roughness: 0.7 }),
    gop: [0xf2c14e, 0xe2564a, 0x4aa3e8, 0x5cbf6a, 0xf28a3c].map((c) => std(c, { roughness: 0.6 })),
  };
  return MAT;
}

// ───────────── the ring ─────────────
const R = 0.4; // shaft radius
const HD = 3.0; // ground block depth (the cut face goes from y 0 down to -HD)
const RI = 0.335, RO = 0.385, RM = 0.36; // ring inner, outer, the step in the wall (the lock)
const RH = 0.44; // ring height (stacking pitch)
const SP = 0.035; // spigot height (top inner lip that sits in the next ring's socket)
const NR = 5; // rings in the finished well
const FINAL_FILL = -NR * RH - 0.25; // sand floor of the finished well
const FINAL_WATER = -1.95;

/** The ring's wall profile (r, y), closed: a socket at the bottom inside, a spigot on top inside. */
const PROFILE = [[RM, 0], [RO, 0], [RO, RH], [RM, RH], [RM, RH + SP], [RI, RH + SP], [RI, SP], [RM, SP], [RM, 0]];
const GEO = new Map();
const cached = (key, make) => {
  if (!GEO.has(key)) GEO.set(key, make());
  return GEO.get(key);
};
/** A terracotta ring (origin at its bottom centre). half = the back half only, with cut faces at z = 0. */
function makeRing(half, j = 0) {
  const M = mats();
  const g = new THREE.Group();
  const pts = PROFILE.map(([r, y]) => new V2(r, y));
  const body = mesh(cached(`ring${half}`, () => new THREE.LatheGeometry(pts, 72, half ? Math.PI / 2 : 0, half ? Math.PI : Math.PI * 2)), j % 2 ? M.ring2 : M.ring);
  g.add(body);
  for (const y of [0.13, 0.3]) {
    const band = mesh(cached(`band${half}`, () => new THREE.TorusGeometry(RO + 0.004, 0.013, 8, 96, half ? Math.PI : Math.PI * 2)), M.rope, false);
    band.rotation.x = -Math.PI / 2;
    band.position.y = y;
    g.add(band);
  }
  if (half)
    for (const s of [-1, 1]) {
      const sh = new THREE.Shape(PROFILE.map(([r, y]) => new V2(s * r, y)));
      const cap = mesh(cached(`cap${s}`, () => new THREE.ShapeGeometry(sh)), M.ringCut, false);
      cap.position.z = 0.0015;
      g.add(cap);
    }
  return g;
}

/** A flat face at z = 0 from x0 to x1, top/bottom set per frame; uv = world (x, 1 + y) to match the strata. */
function facePlane(mat, x0, x1) {
  const g = new THREE.BufferGeometry();
  const pos = new Float32Array(12), uv = new Float32Array(8);
  g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  g.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
  g.setAttribute("normal", new THREE.BufferAttribute(new Float32Array([0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1]), 3));
  g.setIndex([0, 2, 1, 2, 3, 1]);
  const m = mesh(g, mat, false);
  m.receiveShadow = true;
  m.frustumCulled = false;
  return {
    mesh: m,
    set(top, bot) {
      const P = [[x0, top], [x1, top], [x0, bot], [x1, bot]];
      P.forEach(([x, y], i) => {
        pos[i * 3] = x;
        pos[i * 3 + 1] = y;
        pos[i * 3 + 2] = 0;
        uv[i * 2] = x;
        uv[i * 2 + 1] = 1 + y;
      });
      g.attributes.position.needsUpdate = true;
      g.attributes.uv.needsUpdate = true;
      m.visible = top > bot + 0.002;
    },
  };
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
function hut(scene, x, z, ry = 0) {
  const M = mats();
  const g = new THREE.Group();
  const w = mesh(new THREE.CylinderGeometry(1.1, 1.1, 1.4, 24), M.hut);
  w.position.y = 0.7;
  const r = mesh(new THREE.ConeGeometry(1.45, 1.3, 24), M.roof);
  r.position.y = 2.0;
  g.add(w, r);
  g.position.set(x, 0, z);
  g.rotation.y = ry;
  scene.add(g);
}
const BOY = { Skin: SKIN.brown, Shirt: 0xffb020, Pants: 0x24324f, Hair: 0x1a1210 };
const boy = () => person("Casual_Male", { height: 1.2, colors: BOY });

/** Big outlined text. */
function bigText(X, text, x, y, font, fill, a) {
  if (a < 0.003) return;
  X.save();
  X.globalAlpha = Math.min(1, a * 1.4);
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
/** A rounded outline (calm highlight) around a screen box. */
function outline(X, x0, y0, x1, y1, a, color = "#ff2d20") {
  if (a < 0.003) return;
  X.save();
  X.globalAlpha = Math.min(1, a * 1.4);
  X.lineWidth = 12;
  X.strokeStyle = color;
  X.shadowColor = "rgba(0,0,0,.3)";
  X.shadowBlur = 10;
  const r = 40;
  X.beginPath();
  X.roundRect(x0, y0, x1 - x0, y1 - y0, r);
  X.stroke();
  X.restore();
}
/** A measuring line with end bars and a number. */
function dim(X, p, q, text, a, side = -1) {
  if (a < 0.003) return;
  X.save();
  X.globalAlpha = Math.min(1, a * 1.4);
  const ang = Math.atan2(q.y - p.y, q.x - p.x);
  const nx = -Math.sin(ang) * 18, ny = Math.cos(ang) * 18;
  for (const [w, c] of [[12, "#14213d"], [6, "#ffffff"]]) {
    X.lineWidth = w;
    X.strokeStyle = c;
    X.lineCap = "round";
    X.beginPath();
    X.moveTo(p.x, p.y);
    X.lineTo(q.x, q.y);
    X.moveTo(p.x - nx, p.y - ny);
    X.lineTo(p.x + nx, p.y + ny);
    X.moveTo(q.x - nx, q.y - ny);
    X.lineTo(q.x + nx, q.y + ny);
    X.stroke();
  }
  X.restore();
  const mx = (p.x + q.x) / 2, my = (p.y + q.y) / 2;
  const off = Math.abs(ang) < 0.8 ? [0, side * 50] : [side * -110, 24];
  bigText(X, text, mx + off[0], my + off[1], '64px "Pop"', "#ffd23c", a);
}

// ───────────── the cutaway well set ─────────────
/**
 * Sky, the ground block cut at z = 0 with a half shaft, a lower field in front, the Vaigai far behind,
 * palms and huts. Returns the shaft contents to animate: fill (sand floor), rings, water, pile.
 */
function wellSet(scene, { rings = 0, target = [0, -1, 0], bx = 4 } = {}) {
  const M = mats();
  scene.background = sky("#4fa3f7", "#dff1ff");
  scene.fog = new THREE.Fog(0xdff1ff, 24, 80);
  lights(scene, { sun: [3, 6, 7], target, color: 0xfff3dd, power: 2.4, hemi: [0xe8f4ff, 0x8a8070, 0.95], box: bx, env: 0.6 });
  // The ground block: a 40 m × 26 m slab, its front cut along z = 0 with a half-round notch (the shaft).
  const WW = 20, DD = 26;
  const s = new THREE.Shape();
  s.moveTo(-WW, 0);
  s.lineTo(-R, 0);
  s.absarc(0, 0, R, Math.PI, 2 * Math.PI, false);
  s.lineTo(WW, 0);
  s.lineTo(WW, -DD);
  s.lineTo(-WW, -DD);
  s.lineTo(-WW, 0);
  const block = mesh(new THREE.ExtrudeGeometry(s, { depth: HD, bevelEnabled: false, curveSegments: 48 }), [M.top, M.strata]);
  block.rotation.x = Math.PI / 2; // shape v → world z, extrusion → down
  scene.add(block);
  const low = mesh(new THREE.PlaneGeometry(90, 60), M.field, false);
  low.rotation.x = -Math.PI / 2;
  low.position.set(0, -HD, 30);
  low.receiveShadow = true;
  scene.add(low);
  // The Vaigai: a flat blue band far behind, hills beyond.
  const river = mesh(new THREE.PlaneGeometry(80, 2.6), M.river, false);
  river.rotation.x = -Math.PI / 2;
  river.position.set(0, 0.01, -13);
  scene.add(river);
  for (const [x, z, r] of [[16, -24, 8], [-12, -25, 10], [2, -26, 7]]) {
    const h = mesh(new THREE.SphereGeometry(r, 24, 14), M.hill, false);
    h.scale.y = 0.3;
    h.position.set(x, 0, z);
    scene.add(h);
  }
  palm(scene, -3.2, -4.5, 1.1);
  palm(scene, 3.6, -6.5, 1.2);
  palm(scene, -6.5, -9, 1.3);
  hut(scene, 5.5, -9.5, 0.3);
  hut(scene, -5.2, -10.5, 0);
  // The sand inside the shaft: a half disk on top and its cut face.
  const fillTop = mesh(new THREE.CircleGeometry(R, 40, 0, Math.PI), M.loose, false);
  fillTop.rotation.x = -Math.PI / 2;
  fillTop.receiveShadow = true;
  scene.add(fillTop);
  const fillFace = facePlane(M.strata, -R, R);
  scene.add(fillFace.mesh);
  // Water: a half cylinder inside the rings + its cut face.
  const wr = RI - 0.004;
  const water = mesh(new THREE.CylinderGeometry(wr, wr, 1, 40, 1, false, Math.PI / 2, Math.PI), M.water, false);
  scene.add(water);
  const waterFace = facePlane(M.water, -wr, wr);
  scene.add(waterFace.mesh);
  // Rings (cut in half).
  const rs = [];
  for (let j = 0; j < rings; j++) {
    const r = makeRing(true, j);
    scene.add(r);
    rs.push(r);
  }
  // Dug-out sand pile beside the well.
  const pile = mesh(new THREE.ConeGeometry(0.42, 0.5, 32), M.loose);
  pile.position.set(0.98, 0.25, -0.75);
  scene.add(pile);
  return {
    rings: rs,
    pile,
    /** The sand floor in the shaft at y = top. */
    fill(top) {
      fillTop.position.y = top + 0.001;
      fillTop.visible = top > -HD + 0.01;
      fillFace.set(top, -HD);
    },
    /** Water from y = bot up to y = lvl. */
    water(bot, lvl) {
      const h = lvl - bot;
      water.visible = h > 0.005;
      water.scale.y = Math.max(0.001, h);
      water.position.y = (bot + lvl) / 2;
      waterFace.set(lvl, bot);
    },
    /** Pile size 0–1. */
    pileAt(u) {
      pile.visible = u > 0.01;
      pile.scale.set(0.4 + 0.6 * u, Math.max(0.001, u), 0.4 + 0.6 * u);
      pile.position.y = 0.25 * u;
    },
  };
}
/** Sand grains thrown from the shaft to the pile (active while a > 0). */
function grains(scene) {
  const d = dots(scene, 14, mats().sandDot, 0.035, 6);
  d.castShadow = false;
  return (t, a, fromY) => {
    for (let i = 0; i < 14; i++) {
      if (a < 0.01) {
        setDot(d, i, 0, -99, 0, 0.0001);
        continue;
      }
      const u = fract(t * 0.9 + hash(i, 1));
      const x0 = (hash(i, 2) - 0.5) * 0.3, z0 = -0.15 - hash(i, 3) * 0.1;
      const x1 = 0.98 + (hash(i, 4) - 0.5) * 0.2, y1 = 0.42, z1 = -0.75;
      setDot(d, i, lerp(x0, x1, u), lerp(fromY + 0.05, y1, u) + Math.sin(u * Math.PI) * 1.0, lerp(z0, z1, u), a);
    }
    d.instanceMatrix.needsUpdate = true;
  };
}

// ───────────── 1 + 18 (and 17). Hero: the finished well, a pot on a rope, the boy at the rim ─────────────
function hero(c, tl, mode) {
  const M = mats();
  const scene = new THREE.Scene();
  const w = wellSet(scene, { rings: NR, target: [0, -0.8, 0], bx: 4 });
  w.rings.forEach((r, j) => (r.position.y = (j - NR) * RH));
  w.fill(FINAL_FILL);
  w.pileAt(0);
  // A wooden frame with a rope and a clay pot.
  for (const x of [-0.62, 0.62]) box(0.08, 1.25, 0.08, M.wood, x, 0.625, -0.22, scene);
  box(1.36, 0.08, 0.08, M.wood, 0, 1.25, -0.22, scene);
  const wheel = mesh(new THREE.TorusGeometry(0.09, 0.025, 8, 24), M.wood);
  wheel.position.set(0, 1.15, -0.22);
  scene.add(wheel);
  const pot = mesh(new THREE.LatheGeometry([[0.001, 0], [0.08, 0.01], [0.13, 0.08], [0.12, 0.16], [0.065, 0.21], [0.075, 0.25], [0.001, 0.25]].map(([r, y]) => new V2(r, y)), 32), M.pot);
  scene.add(pot);
  const rope = mesh(new THREE.CylinderGeometry(0.008, 0.008, 1, 6), M.rope2, false);
  scene.add(rope);
  const kid = boy();
  kid.group.position.set(-0.8, 0, -1.2);
  kid.group.rotation.y = 0.45;
  scene.add(kid.group);
  let keys, tName = 0;
  if (mode === "name") {
    keys = [{ t: c.s(0) - 0.4, p: [1.9, 0.8, 7.8], l: [0, -0.5, -0.3] }, { t: c.e(0) + 0.4, p: [1.4, 0.5, 6.9], l: [0, -0.6, -0.3] }];
    tName = at(c, 0, 0.6);
  } else {
    const t0 = mode === "end" ? c.s(0) - 0.35 : 0;
    keys = [{ t: t0, p: [1.5, 0.45, 6.2], l: [0, -0.5, -0.2] }, { t: c.e(0) + 0.3, p: [1.25, -0.05, 6.8], l: [0, -0.75, -0.2] }];
  }
  const P0 = new V3(-RO - 0.02, 0.02, 0), P1 = new V3(RO + 0.02, -NR * RH, 0);
  return {
    scene,
    update(t) {
      glide(keys, t, 36);
      // The water ripples a touch; the pot bobs slowly at the water.
      const lvl = FINAL_WATER + 0.008 * Math.sin(t * 2.2);
      w.water(FINAL_FILL, lvl);
      const py = FINAL_WATER - 0.12 + 0.12 * Math.sin(t * 0.9);
      pot.position.set(0, py, -0.2);
      rope.position.set(0, (py + 0.25 + 1.15) / 2, -0.2);
      rope.scale.y = 1.15 - (py + 0.25);
      wheel.rotation.z = t * 0.9;
      kid.pose("Idle", t);
      if (mode === "name") {
        ui.draw.push((X, tt) => {
          bigText(X, "2,000+ வருஷம்", 540, 380, '110px "Pop"', "#ffffff", win(t, at(c, 0, 0.05), tName - 0.05, 0.25, 0.2));
          const a = win(t, tName, c.e(0) + 0.4, 0.2, 0.2);
          nameTag(X, "உறைகிணறு", 540, 360, a, { font: '104px "Head"' });
          const p = screen(new V3(0, -1.1, 0));
          sparkles(X, p.x, p.y, 260, a, tt, 9, 17);
        });
        return;
      }
      const a = win(t, c.s(0) + 0.3, c.e(0) + 0.8, 0.25, 0.3);
      if (a < 0.003) return;
      ui.draw.push((X, tt) => {
        const p = screen(P0), q = screen(P1);
        outline(X, p.x - 18, p.y - 18, q.x + 18, q.y + 18, a);
        arrow(X, Math.min(q.x + 230, 960), p.y + 40, Math.PI * 0.82, 170, a, "#ff2d20", 30);
        sparkles(X, (p.x + q.x) / 2, (p.y + q.y) / 2, 260, a, tt, 6, 21);
      });
    },
  };
}

// ───────────── 2–5. Dig: let's dig a well; sand everywhere; a plain pit; the sand slides back in ─────────────
function dig(c) {
  const M = mats();
  const scene = new THREE.Scene();
  const w = wellSet(scene, { rings: 0, target: [0, -0.6, 0], bx: 3.5 });
  w.water(0, 0);
  const throwSand = grains(scene);
  // A dashed half circle marking the well on the ground (line 2).
  const mark = mesh(new THREE.RingGeometry(R + 0.02, R + 0.07, 48, 1, 0, Math.PI), std(0xffffff, { roughness: 0.6, transparent: true, opacity: 0.95 }), false);
  mark.rotation.x = -Math.PI / 2;
  mark.position.y = 0.012;
  scene.add(mark);
  // Wall chunks that peel off and slide in (line 5): thin half shells on the shaft wall.
  const chunks = [];
  for (let i = 0; i < 4; i++) {
    const y0 = -0.05 - i * 0.32, h = 0.3;
    const prof = [[R - 0.08, 0], [R - 0.002, 0], [R - 0.002, h], [R - 0.08, h], [R - 0.08, 0]].map(([r, y]) => new V2(r, y));
    const a0 = Math.PI / 2 + (i % 2 ? 0.3 : 0.05), len = Math.PI * 0.5;
    const m = mesh(new THREE.LatheGeometry(prof, 24, a0 + (i > 1 ? Math.PI * 0.35 : 0), len), M.loose, false);
    scene.add(m);
    chunks.push({ m, y0: y0 - h, i });
  }
  const fallG = dots(scene, 60, M.sandDot, 0.045, 6);
  fallG.castShadow = false;
  // The heap of slid-in sand on the pit floor (line 5): a half cone and its cut face.
  const HEAP = 0.38;
  const heap = new THREE.Group();
  heap.add(mesh(new THREE.ConeGeometry(R - 0.01, HEAP, 32, 1, true, Math.PI / 2, Math.PI), M.loose, false));
  const tri = new THREE.Shape([new V2(-R + 0.01, -HEAP / 2), new V2(R - 0.01, -HEAP / 2), new V2(0, HEAP / 2)]);
  const triM = mesh(new THREE.ShapeGeometry(tri), M.strata, false);
  triM.position.z = 0.002;
  heap.add(triM);
  scene.add(heap);
  const kid = boy();
  kid.group.position.set(-0.8, 0, -1.0);
  kid.group.rotation.y = 0.9;
  scene.add(kid.group);
  const keys = [
    { t: c.s(0) - 0.4, p: [3.4, 2.6, 7.8], l: [0, 0.1, -1.4] },
    { t: c.e(0), p: [2.3, 1.5, 6.0], l: [0, -0.1, -0.7] },
    { t: at(c, 1, 0.55), p: [1.4, 0.8, 6.0], l: [0, -0.5, -0.4] },
    { t: c.e(1), p: [1.3, 0.75, 5.9], l: [0, -0.5, -0.4] },
    { t: at(c, 2, 0.5), p: [1.1, 0.95, 6.1], l: [0, -0.32, -0.4] },
    { t: c.e(3) + 0.4, p: [0.9, 0.8, 5.8], l: [0, -0.3, -0.4] },
  ];
  const tD0 = at(c, 2, 0.1), tD1 = at(c, 2, 0.95), DEEP = -1.45;
  const tC0 = at(c, 3, 0.08), tC1 = at(c, 3, 0.7), SHALLOW = -0.32;
  return {
    scene,
    update(t) {
      glide(keys, t, 36);
      // Line 4: dig; line 5: the sand slides back in.
      const dug = k(t, tD0, tD1), back = k(t, tC0, tC1);
      const top = lerp(0, DEEP, dug) + (SHALLOW - DEEP) * back;
      w.fill(top);
      w.pileAt(dug);
      mark.visible = t < tD0 + 0.6;
      mark.material.opacity = 0.95 * (1 - k(t, tD0, tD0 + 0.6));
      const digging = t > tD0 && t < tD1 ? 1 : 0;
      throwSand(t, digging, top);
      kid.blend(
        digging
          ? [["PickUp", 0.55 + 0.25 * Math.sin(t * 4.5), 0.85], ["Idle", t, 0.15]]
          : t > tC0
            ? [["RecieveHit", Math.min(t - tC0, 0.9), 0.6 * (1 - k(t, c.e(3) - 0.3, c.e(3) + 0.3))], ["Idle", t, 1 - 0.6 * (1 - k(t, c.e(3) - 0.3, c.e(3) + 0.3))]]
            : [["Idle", t, 1]],
      );
      // Chunks: shown on the wall once the pit is deep, then slide down into the pit.
      chunks.forEach(({ m, y0, i }) => {
        const u = k(t, tC0 + i * 0.18, tC0 + i * 0.18 + 1.0);
        const showWall = t > tD1 - 0.2 && u < 0.999;
        m.visible = showWall && y0 + 0.3 > top;
        const y = lerp(y0, top - 0.25, u * u);
        m.position.y = y;
        m.scale.set(1 - 0.5 * u, 1 - 0.5 * u, 1 - 0.5 * u);
        m.visible = m.visible && y + 0.3 > top;
      });
      // The heap grows on the pit floor as the walls slide in.
      const hg = k(t, tC0, tC0 + 0.9);
      heap.visible = hg > 0.01;
      heap.scale.set(1, Math.max(0.001, hg), 1);
      heap.position.y = top + (HEAP / 2) * hg;
      // Falling sand grains from the walls during the slide.
      for (let i = 0; i < 60; i++) {
        const born = tC0 + hash(i, 11) * (tC1 - tC0) * 0.85;
        const u = clamp01((t - born) / 0.7);
        const ang = Math.PI / 2 + hash(i, 12) * Math.PI;
        const r0 = R - 0.02, r1 = R * 0.4 * hash(i, 13);
        const y0 = -0.05 - hash(i, 14) * 0.6;
        const on = t > born && u < 1;
        setDot(fallG, i, Math.sin(ang) * lerp(r0, r1, u), lerp(y0, top, u * u), Math.cos(ang) * lerp(r0, r1, u), on ? 1 : 0.0001);
      }
      fallG.instanceMatrix.needsUpdate = true;
      ui.label("here", "கிணறு இங்க!", new V3(0, 0.05, -0.2), win(t, at(c, 0, 0.4), c.e(0) + 0.3, 0.25, 0.2), "good");
      ui.label("sand", "மணல்", new V3(0.95, -0.75, 0), win(t, at(c, 1, 0.45), c.e(1) + 0.3, 0.25, 0.2));
      ui.label("river", "வைகை ஆறு", new V3(-1.2, 0.05, -13), win(t, at(c, 1, 0.1), at(c, 1, 0.75), 0.25, 0.2), "cool");
      ui.label("pit", "குழி", new V3(0.2, top + 0.05, -0.1), win(t, at(c, 2, 0.35), c.e(2) + 0.2, 0.25, 0.2), "cool");
      ui.label("slide", "மணல் சரியுது!", new V3(0.3, -0.45, -0.25), win(t, at(c, 3, 0.15), c.e(3) + 0.4, 0.2, 0.2), "hot");
      ui.draw.push((X) => {
        const p = screen(new V3(R + 0.25, -0.15, 0)), q = screen(new V3(R + 0.25, DEEP + 0.15, 0));
        arrow(X, p.x, p.y, Math.atan2(q.y - p.y, q.x - p.x), Math.max(140, Math.hypot(q.x - p.x, q.y - p.y)), win(t, at(c, 2, 0.3), c.e(2) + 0.1, 0.25, 0.2), "#ffffff", 30);
        cross(X, 540, 400, 150, win(t, at(c, 3, 0.45), c.e(3) + 0.4, 0.15, 0.2));
      });
    },
  };
}

// ───────────── 6–7. Ring: the kiln, baked rings; one ring with its size ─────────────
function ringScene(c) {
  const M = mats();
  const scene = new THREE.Scene();
  scene.background = sky("#4fa3f7", "#dff1ff");
  scene.fog = new THREE.Fog(0xdff1ff, 14, 50);
  lights(scene, { sun: [3, 6, 5], target: [0, 0.3, -0.5], color: 0xfff3dd, power: 2.5, hemi: [0xe8f4ff, 0x8a8070, 0.95], box: 3.5, env: 0.6 });
  const gr = mesh(new THREE.PlaneGeometry(90, 90), M.top, false);
  gr.rotation.x = -Math.PI / 2;
  gr.receiveShadow = true;
  scene.add(gr);
  for (const [x, z, r] of [[-14, -30, 9], [8, -34, 12], [20, -26, 7]]) {
    const h = mesh(new THREE.SphereGeometry(r, 24, 14), M.hill, false);
    h.scale.y = 0.35;
    h.position.set(x, 0, z);
    scene.add(h);
  }
  palm(scene, -2.8, -4.2, 1);
  palm(scene, 3.0, -5.0, 1.1);
  // The kiln: a clay dome with a dark mouth.
  const kiln = mesh(new THREE.SphereGeometry(0.95, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2), M.kiln);
  kiln.scale.y = 0.95;
  kiln.position.set(-1.0, 0, -1.8);
  scene.add(kiln);
  const mouth = mesh(new THREE.CircleGeometry(0.3, 24, 0, Math.PI), M.kilnMouth, false);
  mouth.position.set(-1.0, 0.0, -0.83);
  scene.add(mouth);
  // Finished rings stacked by the kiln.
  for (const [x, z, n] of [[0.75, -1.9, 3], [1.1, -1.15, 2]])
    for (let j = 0; j < n; j++) {
      const r = makeRing(false, j);
      r.position.set(x, j * RH, z);
      scene.add(r);
    }
  const potter = person("Worker_Male", { height: 1.65, colors: { Skin: SKIN.brown, Shirt: 0xf2e4c8, Pants: 0x8a4b2a, Vest: 0x2a9d8f, Hat: 0xf2e4c8 } });
  potter.group.position.set(-0.05, 0, -2.7);
  potter.group.rotation.y = 0;
  scene.add(potter.group);
  // The hero ring, in front.
  const hr = makeRing(false);
  const HP = new V3(0, 0, 0.35);
  hr.position.copy(HP);
  scene.add(hr);
  const keys = [
    { t: c.s(0) - 0.4, p: [0.6, 2.0, 6.3], l: [-0.1, 0.45, -1.1] },
    { t: at(c, 0, 0.5), p: [0.5, 1.75, 5.4], l: [-0.1, 0.4, -0.8] },
    { t: c.e(0), p: [0.45, 1.25, 4.1], l: [0, 0.3, 0.1] },
    { t: c.e(1) + 0.4, p: [0.35, 1.1, 3.75], l: [0, 0.25, 0.25] },
  ];
  const tR0 = at(c, 0, 0.5), tR1 = at(c, 0, 0.85);
  return {
    scene,
    update(t) {
      glide(keys, t, 36);
      potter.pose("Idle", t);
      const g = k(t, tR0, tR1);
      hr.visible = g > 0.001;
      hr.scale.setScalar(Math.max(0.001, g));
      hr.rotation.y = t * 0.35;
      ui.label("kiln", "சூளை", new V3(-1.0, 1.0, -1.8), win(t, at(c, 0, 0.15), c.e(0) + 0.2, 0.25, 0.2), "hot");
      ui.label("ring", "சுட்ட மண் வளையம்", new V3(0, RH + 0.05, 0.35), win(t, tR1 - 0.1, c.e(0) + 0.3, 0.25, 0.2), "good");
      ui.draw.push((X) => {
        const a1 = win(t, at(c, 1, 0.1), c.e(1) + 0.4, 0.25, 0.2), a2 = win(t, at(c, 1, 0.45), c.e(1) + 0.4, 0.25, 0.2);
        dim(X, screen(new V3(-RO, RH + 0.14, HP.z)), screen(new V3(RO, RH + 0.14, HP.z)), "77 cm", a1, -1);
        dim(X, screen(new V3(-RO - 0.12, 0, HP.z)), screen(new V3(-RO - 0.12, RH, HP.z)), "44 cm", a2, -1);
      });
    },
  };
}

// ───────────── 8–13. Sink: ring in, dig inside, it sinks, new ring on top; sand held; the lock; water ─────────────
function sink(c) {
  const scene = new THREE.Scene();
  const w = wellSet(scene, { rings: NR, target: [0, -1.1, 0], bx: 4 });
  const throwSand = grains(scene);
  const kid = boy();
  kid.group.position.set(-0.8, 0, -1.0);
  kid.group.rotation.y = 0.9;
  scene.add(kid.group);
  const seep = dots(scene, 18, mats().waterDot, 0.03, 8);
  seep.castShadow = false;
  // Ring 0 is set in a shallow pit (line 8), then 4 rounds: place a ring on top, dig, the stack sinks one ring.
  const T0 = at(c, 0, 0.55), T1 = at(c, 2, 0.85), L = (T1 - T0) / (NR - 1);
  const place = (j) => (j === 0 ? [at(c, 0, 0.08), at(c, 0, 0.4)] : [T0 + (j - 1) * L, T0 + (j - 1) * L + 0.32 * L]);
  const sinkWin = (j) => [T0 + (j - 1) * L + 0.3 * L, T0 + j * L];
  const J = (RO + RI) / 2;
  const JOINT = new V3(RM + 0.012, -3 * RH, 0);
  const keys = [
    { t: c.s(0) - 0.4, p: [1.1, 0.9, 5.4], l: [0, -0.3, -0.3] },
    { t: at(c, 0, 0.6), p: [1.0, 0.8, 5.9], l: [0, -0.45, -0.3] },
    { t: c.e(1), p: [1.2, 0.3, 7.2], l: [0, -0.85, -0.3] },
    { t: c.e(2), p: [1.3, 0.1, 8.0], l: [0, -1.0, -0.3] },
    { t: c.e(3), p: [1.2, 0.0, 8.0], l: [0, -1.0, -0.3] },
    { t: at(c, 4, 0.25), p: [RM + 0.32, -1.2, 1.05], l: [RM, -1.32, 0] },
    { t: c.e(4), p: [RM + 0.28, -1.22, 0.95], l: [RM, -1.32, 0] },
    { t: at(c, 5, 0.35), p: [1.0, -1.45, 4.6], l: [0, -1.9, -0.3] },
    { t: c.e(5) + 0.4, p: [1.0, -1.3, 5.2], l: [0, -1.7, -0.3] },
  ];
  return {
    scene,
    update(t) {
      glide(keys, t, 36);
      let s = 0;
      for (let j = 1; j < NR; j++) s += RH * k(t, ...sinkWin(j));
      const deeper = 0.25 * k(t, c.s(5), at(c, 5, 0.3));
      const fillTop = -RH - s - deeper;
      w.fill(fillTop);
      const lift = 0.07 * (k(t, at(c, 4, 0.15), at(c, 4, 0.4)) - k(t, at(c, 4, 0.5), at(c, 4, 0.8)));
      let newest = -1;
      w.rings.forEach((r, j) => {
        const [p0, p1] = place(j);
        const d = k(t, p0, p1);
        r.visible = d > 0.001;
        if (d > 0.001) newest = j;
        r.position.y = -RH - s + j * RH + (1 - d) * 0.9 + (j >= 2 ? lift : 0);
      });
      // Water at the end (line 13).
      const lvl = lerp(FINAL_FILL, FINAL_WATER, k(t, at(c, 5, 0.3), at(c, 5, 0.9)));
      w.water(FINAL_FILL, lvl);
      for (let i = 0; i < 18; i++) {
        const u = fract(t * 0.5 + hash(i, 21));
        const on = t > at(c, 5, 0.25) && t < c.e(5) + 0.5;
        setDot(seep, i, (hash(i, 22) - 0.5) * 0.55, lerp(-HD + 0.2, FINAL_FILL, u), 0.02, on ? 1 : 0.0001);
      }
      seep.instanceMatrix.needsUpdate = true;
      // Digging while the stack sinks.
      let dig = 0;
      for (let j = 1; j < NR; j++) {
        const [a, b] = sinkWin(j);
        if (t > a && t < b) dig = 1;
      }
      if (t > c.s(5) && t < at(c, 5, 0.3)) dig = 1;
      throwSand(t, dig, fillTop);
      w.pileAt(0.35 + 0.65 * clamp01(s / ((NR - 1) * RH)));
      kid.blend(dig ? [["PickUp", 0.55 + 0.25 * Math.sin(t * 4.5), 0.85], ["Idle", t, 0.15]] : [["Idle", t, 1]]);
      // Labels and icons.
      ui.label("first", "முதல் வளையம்", new V3(RO, 0.02, 0), win(t, at(c, 0, 0.35), c.e(0) + 0.2, 0.25, 0.2), "good");
      if (newest >= 1) {
        const r = w.rings[newest];
        ui.label("new", "புது வளையம்", new V3(-RO, r.position.y + RH, 0), win(t, place(newest)[0] + 0.1, Math.min(place(newest)[1] + 1.1, c.e(2)), 0.2, 0.2), "good");
      }
      ui.label("push", "மணல் தள்ளுது", new V3(-0.95, -0.5, 0), win(t, at(c, 3, 0.1), c.e(3) + 0.2, 0.25, 0.2), "hot");
      ui.label("hold", "வளையம் தாங்குது", new V3(RO, -1.85, 0), win(t, at(c, 3, 0.45), c.e(3) + 0.2, 0.25, 0.2), "good");
      ui.label("lock", "பூட்டு", JOINT.clone().add(new V3(0.02, 0.03, 0)), win(t, at(c, 4, 0.45), c.e(4) + 0.1, 0.25, 0.15), "good");
      ui.label("spring", "ஊத்து தண்ணி", new V3(0.25, -2.6, 0), win(t, at(c, 5, 0.3), c.e(5) + 0.4, 0.25, 0.2), "cool");
      ui.draw.push((X, tt) => {
        // Line 9–10: the stack goes down.
        const ad = win(t, at(c, 1, 0.2), c.e(2) + 0.2, 0.25, 0.2);
        if (ad > 0.003) {
          const p = screen(new V3(RO + 0.35, -0.1, 0)), q = screen(new V3(RO + 0.35, -1.0, 0));
          arrow(X, p.x, p.y, Math.PI / 2, Math.max(150, q.y - p.y), ad, "#ffffff", 30);
        }
        // Line 11: sand pushes from both sides and stops at the rings.
        const ap = win(t, at(c, 3, 0.05), c.e(3) + 0.2, 0.25, 0.2);
        if (ap > 0.003)
          for (const y of [-0.55, -1.15, -1.75])
            for (const sd of [-1, 1]) {
              const nudge = 0.04 * Math.sin(t * 3 + y * 4);
              const p = screen(new V3(sd * (1.05 + nudge), y, 0)), q = screen(new V3(sd * (RO + 0.04), y, 0));
              arrow(X, p.x, p.y, Math.atan2(q.y - p.y, q.x - p.x), Math.hypot(q.x - p.x, q.y - p.y), ap, "#ff8a1f", 26);
            }
        tick(X, 540, 360, 120, win(t, at(c, 3, 0.55), c.e(3) + 0.2, 0.15, 0.2));
        // Line 12: a circle on the lock.
        const al = win(t, at(c, 4, 0.2), c.e(4) + 0.1, 0.2, 0.15);
        if (al > 0.003) {
          const p = screen(JOINT);
          const r = 150;
          X.save();
          X.globalAlpha = Math.min(1, al * 1.4);
          X.lineWidth = 12;
          X.strokeStyle = "#ff2d20";
          X.beginPath();
          X.arc(p.x, p.y, r, 0, Math.PI * 2);
          X.stroke();
          X.restore();
        }
        tick(X, 540, 360, 120, win(t, at(c, 5, 0.75), c.e(5) + 0.4, 0.15, 0.2));
      });
    },
  };
}

// ───────────── 14. Map: Keezhadi near Madurai, Sivaganga district, by the Vaigai ─────────────
function mapScene(c) {
  const M = mats();
  const scene = new THREE.Scene();
  scene.background = sky("#4fa3f7", "#dff1ff");
  lights(scene, { sun: [2, 6, 3], target: [0, 0, 0], color: 0xffffff, power: 2.2, hemi: [0xffffff, 0x8a93a6, 0.9], box: 3, env: 0.55 });
  const board = mesh(new THREE.BoxGeometry(4.4, 0.12, 4.4), M.land);
  board.position.y = -0.06;
  scene.add(board);
  box(4.6, 0.3, 4.6, M.board, 0, -0.27, 0, scene);
  // Sivaganga district: a tinted patch to the east.
  const dist = new THREE.Shape();
  [[-0.15, -0.55], [1.2, -0.75], [2.15, -0.3], [2.15, 2.15], [0.5, 2.15], [-0.35, 1.0], [-0.1, 0.3]].forEach(([x, z], i) => (i ? dist.lineTo(x, z) : dist.moveTo(x, z)));
  const dm = mesh(new THREE.ShapeGeometry(dist), M.district, false);
  dm.rotation.x = Math.PI / 2;
  dm.position.y = 0.003;
  dm.receiveShadow = true;
  scene.add(dm);
  // The Vaigai: from the hills (west) through Madurai to the east.
  const river = new THREE.CatmullRomCurve3([new V3(-2.15, 0.01, -1.4), new V3(-1.4, 0.01, -0.95), new V3(-0.7, 0.01, -0.45), new V3(0.1, 0.01, -0.05), new V3(0.9, 0.01, 0.45), new V3(1.6, 0.01, 1.2), new V3(2.15, 0.01, 1.7)]);
  const green = mesh(new THREE.TubeGeometry(river, 64, 0.16, 8, false), M.landGreen, false);
  green.scale.y = 0.05;
  scene.add(green);
  const riv = mesh(new THREE.TubeGeometry(river, 64, 0.05, 8, false), M.river, false);
  riv.scale.y = 0.3;
  riv.position.y = 0.006;
  scene.add(riv);
  // Madurai: a little temple tower.
  const MP = new V3(-0.85, 0, -0.75);
  const gop = new THREE.Group();
  for (let i = 0; i < 5; i++) {
    const s = 0.34 - i * 0.055;
    const b = mesh(new THREE.BoxGeometry(s, 0.1, s * 0.6), M.gop[i % 5]);
    b.position.y = 0.05 + i * 0.1;
    gop.add(b);
  }
  const top = mesh(new THREE.SphereGeometry(0.04, 12, 8), M.gop[0]);
  top.position.y = 0.55;
  gop.add(top);
  gop.position.copy(MP);
  scene.add(gop);
  // Keezhadi: a pin and a tiny ring well.
  const KP = new V3(0.3, 0, 0.32);
  const pin = new THREE.Group();
  const cone = mesh(new THREE.ConeGeometry(0.06, 0.28, 16), M.pin);
  cone.rotation.x = Math.PI;
  cone.position.y = 0.14;
  const head = mesh(new THREE.SphereGeometry(0.09, 20, 14), M.pin);
  head.position.y = 0.32;
  pin.add(cone, head);
  pin.position.copy(KP);
  scene.add(pin);
  const mini = new THREE.Group();
  for (let j = 0; j < 2; j++) {
    const r = makeRing(false, j);
    r.position.y = j * RH;
    mini.add(r);
  }
  mini.scale.setScalar(0.22);
  mini.position.set(KP.x + 0.28, 0, KP.z + 0.08);
  scene.add(mini);
  const keys = [
    { t: c.s(0) - 0.4, p: [0.15, 6.6, 3.0], l: [0.0, 0, -0.2] },
    { t: c.e(0) + 0.4, p: [0.1, 5.9, 2.6], l: [0.0, 0, -0.15] },
  ];
  const tK = at(c, 0, 0.05), tM = at(c, 0, 0.35), tD = at(c, 0, 0.6);
  return {
    scene,
    update(t) {
      glide(keys, t, 38);
      const u = k(t, tK, tK + 0.45);
      pin.visible = u > 0.001;
      pin.position.y = (1 - u) * 0.5;
      pin.scale.setScalar(Math.max(0.001, u));
      const g = k(t, tM - 0.2, tM + 0.3);
      gop.scale.set(1, Math.max(0.001, g), 1);
      gop.visible = g > 0.001;
      ui.label("kz", "கீழடி", KP.clone().add(new V3(0, 0.42, 0)), win(t, tK + 0.2, c.e(0) + 0.4, 0.25, 0.2), "good");
      ui.label("md", "மதுரை", MP.clone().add(new V3(0, 0.6, 0)), win(t, tM, c.e(0) + 0.4, 0.25, 0.2));
      ui.label("dist", "சிவகங்கை மாவட்டம்", new V3(1.35, 0.02, -0.35), win(t, tD, c.e(0) + 0.4, 0.25, 0.2), "cool");
      ui.label("vg", "வைகை ஆறு", new V3(1.75, 0.02, 1.4), win(t, at(c, 0, 0.2), c.e(0) + 0.4, 0.25, 0.2), "cool");
      ui.draw.push((X) => {
        const a = win(t, tM + 0.3, c.e(0) + 0.4, 0.25, 0.2);
        if (a < 0.003) return;
        const p = screen(MP), q = screen(KP);
        X.save();
        X.globalAlpha = Math.min(1, a * 1.4);
        X.setLineDash([22, 16]);
        X.lineCap = "round";
        for (const [lw, col] of [[14, "#14213d"], [7, "#ffffff"]]) {
          X.lineWidth = lw;
          X.strokeStyle = col;
          X.beginPath();
          X.moveTo(p.x, p.y);
          X.lineTo(q.x, q.y);
          X.stroke();
        }
        X.restore();
        bigText(X, "12 km", (p.x + q.x) / 2 - 120, (p.y + q.y) / 2 + 70, '64px "Pop"', "#ffd23c", a);
      });
    },
  };
}

// ───────────── 15–16. Site: the excavation, brick walls, a drain, a marked pot; ring wells ─────────────
const TD = 1.0; // trench depth
const TA = [-1.1, 1.1, -1.4, 0.6]; // trench A x0, x1, z0, z1 (front)
const TB = [-1.1, 1.1, -4.4, -2.3]; // trench B (back)
function siteScene(c) {
  const M = mats();
  const scene = new THREE.Scene();
  scene.background = sky("#4fa3f7", "#dff1ff");
  scene.fog = new THREE.Fog(0xdff1ff, 22, 70);
  lights(scene, { sun: [4, 8, 6], target: [0, -0.6, -1.8], color: 0xfff3dd, power: 2.5, hemi: [0xe8f4ff, 0x8a8070, 0.95], box: 4.5, env: 0.6 });
  // Ground with two square trenches.
  const s = new THREE.Shape();
  s.moveTo(-18, -26);
  s.lineTo(18, -26);
  s.lineTo(18, 22);
  s.lineTo(-18, 22);
  s.lineTo(-18, -26);
  for (const [x0, x1, z0, z1] of [TA, TB]) {
    const h = new THREE.Path();
    h.moveTo(x0, z0);
    h.lineTo(x0, z1);
    h.lineTo(x1, z1);
    h.lineTo(x1, z0);
    h.lineTo(x0, z0);
    s.holes.push(h);
  }
  const gnd = mesh(new THREE.ExtrudeGeometry(s, { depth: TD, bevelEnabled: false }), [M.top, M.strata]);
  gnd.rotation.x = Math.PI / 2;
  scene.add(gnd);
  const floor = mesh(new THREE.PlaneGeometry(40, 40), M.floor, false);
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -TD;
  floor.receiveShadow = true;
  scene.add(floor);
  palm(scene, -3.4, -6.5, 1.2);
  palm(scene, 3.6, -7.5, 1.1);
  hut(scene, 4.8, -10, 0.4);
  // Corner stakes.
  for (const [x0, x1, z0, z1] of [TA, TB])
    for (const [x, z] of [[x0, z0], [x0, z1], [x1, z0], [x1, z1]]) box(0.05, 0.4, 0.05, M.stake, x, 0.2, z, scene);
  // Trench A: brick walls (an L), a small brick drain, a pot with marks.
  const yF = -TD;
  const bw1 = box(1.7, 0.5, 0.24, M.brick, 0.1, yF + 0.25, -1.05, scene);
  const bw2 = box(0.24, 0.5, 1.0, M.brick, -0.83, yF + 0.25, -0.43, scene);
  const drain = new THREE.Group();
  drain.add(box(1.5, 0.12, 0.08, M.brick, 0, 0.06, -0.12));
  drain.add(box(1.5, 0.12, 0.08, M.brick, 0, 0.06, 0.12));
  drain.add(box(1.5, 0.02, 0.32, M.brick, 0, 0.01, 0));
  drain.position.set(0.15, yF, 0.25);
  scene.add(drain);
  const pot = mesh(new THREE.LatheGeometry([[0.001, 0], [0.1, 0.01], [0.17, 0.1], [0.16, 0.2], [0.09, 0.27], [0.1, 0.31], [0.001, 0.31]].map(([r, y]) => new V2(r, y)), 36), M.potMarks);
  pot.position.set(-0.45, yF, -0.65);
  pot.rotation.y = -0.6;
  scene.add(pot);
  const digger = person("Worker_Female", { height: 1.55, colors: { Skin: SKIN.wheat, Shirt: 0xe2456a, Pants: 0x2b3a55, Hair: 0x1a1210, Vest: 0xffc23a } });
  digger.group.position.set(0.35, yF, -0.2);
  digger.group.rotation.y = 2.3;
  scene.add(digger.group);
  // Trench B: two ring wells standing up from the trench floor.
  const WELLS = [new V3(-0.45, yF, -3.55), new V3(0.5, yF, -2.95)];
  const wellWater = [];
  WELLS.forEach((p) => {
    for (let j = 0; j < 2; j++) {
      const r = makeRing(false, j);
      r.position.set(p.x, p.y + j * RH, p.z);
      scene.add(r);
    }
    const inner = mesh(new THREE.CircleGeometry(RI - 0.004, 40), M.loose, false);
    inner.rotation.x = -Math.PI / 2;
    inner.position.set(p.x, p.y + 0.3, p.z);
    scene.add(inner);
    const wt = mesh(new THREE.CircleGeometry(RI - 0.004, 40), M.water, false);
    wt.rotation.x = -Math.PI / 2;
    wt.position.set(p.x, p.y + 0.3, p.z);
    scene.add(wt);
    wellWater.push(wt);
  });
  const boss = person("Worker_Male", { height: 1.7, colors: { Skin: SKIN.brown, Shirt: 0xffffff, Pants: 0x2b6cb0, Vest: 0xff8a1f, Hat: 0xf2e4c8 } });
  boss.group.position.set(1.65, 0, -1.85);
  boss.group.rotation.y = -1.9;
  scene.add(boss.group);
  const keys = [
    { t: c.s(0) - 0.4, p: [0.6, 3.9, 4.6], l: [0, -0.8, -1.0] },
    { t: c.e(0), p: [0.4, 3.6, 3.8], l: [0, -0.9, -0.9] },
    { t: at(c, 1, 0.3), p: [0.5, 3.0, 0.3], l: [0, -0.9, -3.2] },
    { t: c.e(1) + 0.4, p: [0.4, 2.8, 0.1], l: [0, -0.9, -3.25] },
  ];
  const tB = at(c, 0, 0.3), tDr = at(c, 0, 0.5), tP = at(c, 0, 0.68);
  const tW = at(c, 1, 0.12), tS = at(c, 1, 0.55);
  return {
    scene,
    update(t) {
      glide(keys, t, 38);
      digger.blend([["PickUp", 0.6 + 0.2 * Math.sin(t * 3), 0.7], ["Idle", t, 0.3]]);
      boss.pose("Idle", t);
      const f = k(t, tW, tW + 1.0);
      wellWater[0].position.y = WELLS[0].y + lerp(0.3, 0.68, f);
      wellWater[0].visible = f > 0.01;
      wellWater[1].visible = false;
      ui.label("bw", "செங்கல் கட்டடம்", new V3(0.55, yF + 0.5, -1.05), win(t, tB, c.e(0) + 0.3, 0.25, 0.2));
      ui.label("dr", "வாய்க்கால்", new V3(-0.35, yF + 0.12, 0.25), win(t, tDr, c.e(0) + 0.3, 0.25, 0.2), "cool");
      ui.label("pot", "தமிழி எழுத்து பானை", new V3(-0.45, yF + 0.32, -0.65), win(t, tP, c.e(0) + 0.3, 0.25, 0.2), "good");
      ui.label("store", "தண்ணி சேமிக்க", WELLS[0].clone().add(new V3(0, 2 * RH + 0.05, 0)), win(t, tW + 0.3, c.e(1) + 0.4, 0.25, 0.2), "cool");
      ui.label("soak", "கழிவு நீர் குழி?", WELLS[1].clone().add(new V3(0.1, 2 * RH + 0.05, 0)), win(t, tS, c.e(1) + 0.4, 0.25, 0.2), "hot");
    },
  };
}

/** Thumbnail: the finished well from the name shot (no labels). */
export const THUMB = {
  at: 1.2,
  y: 130,
  centerY: 420,
  lines: [
    { text: "கீழடி கிணறு ஏன்", kind: "ink", size: 92 },
    { text: "<em>வளையம்</em> வளையமா?", kind: "banner", size: 100 },
    { text: "வாங்க <em>பாக்கலாம்</em>", kind: "banner", size: 72, y: 0, color: "#0b1d4a", stroke: "#030a1f", tilt: 0.025 },
  ],
};

export const SCENES = {
  hook: (c, tl) => hero(c, tl, "start"),
  outro: (c, tl) => hero(c, tl, "end"),
  name: (c, tl) => hero(c, tl, "name"),
  dig,
  ring: ringScene,
  sink,
  map: mapScene,
  site: siteScene,
};
