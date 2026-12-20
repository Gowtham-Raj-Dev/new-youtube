/**
 * Ulagam Ippo 43 "Pearl Divers Stone": why the pearl divers of Korkai / the Gulf of Mannar jumped into the sea
 * with a heavy stone. Story: hook (a diver on a boat at golden hour, a granite stone hanging on a rope at his
 * feet; he steps on it and drops into the sea) → the Gulf of Mannar, Korkai the Pandya port (map) → pearl
 * oyster beds on the sea floor (underwater) → the beds are 10+ m deep, a 3-storey building (cut-away of the
 * sea) → a swimmer would use half his breath just getting down → the granite stone (8–10 kg), a hole and a
 * coir rope → the diver stands on the stone, pinches his nose → the stone takes him down in < 10 s, he lets
 * go of it, the boat pulls the stone back up → about a minute picking oysters into a basket → he shakes the
 * rope, the men on the boat pull him and the basket up → how a pearl forms (a tiny parasite, layers of
 * nacre) → a Greek travel book (the Periplus) wrote about Korkai's pearls → "முத்துக் குளித்தல்" → loop.
 *
 * Real look (kit/real.js): secluded_beach sky for the midday sea and the underwater light, the late-afternoon
 * sky for the hook/outro/name and the pearl macro. 1 unit = 1 m. Sea surface y = 0.
 * The cut-away ("depth", "drop", "up"): the sea is sliced along z = 0 (a tinted glass front, a deep-blue back
 * wall at z = -5.2), the boat floats at z = -2.6 (broadside, +z side to the camera), sea floor at y = -D.
 */
import { THREE, V3, ui, camera, W, H, clamp01, ease, lerp, k, win, fract, hash, sprites, setSprite, glide } from "/core.js";
import { loadReal, realSky, pbr, rbox, worldUV, ground, water, blob, rope, coil, loadPeople, person, SKIN } from "/kit/real.js";
import { tick, cross, arrow, nameTag } from "/kit/icons.js";

const SUNNY = "kloofendal_48d_partly_cloudy_puresky", GOLD = "qwantani_late_afternoon_puresky";

export async function preload() {
  await Promise.all([
    loadPeople(["Casual_Male"]),
    loadReal({
      hdri: [SUNNY, GOLD],
      tex: ["raw_wooden_floor_01", "bark_brown_02", "bamboo_wall", "rock_boulder_dry", "hessian_230", "aerial_beach_01", "rock_01"],
    }),
  ]);
}

// ───────────── helpers ─────────────
const at = (c, i, f) => c.s(i) + (c.e(i) - c.s(i)) * f;
const screen = (v) => {
  const p = v.clone().project(camera);
  return { x: ((p.x + 1) / 2) * W, y: ((1 - p.y) / 2) * H };
};
const D = 10.5; // sea floor depth in the cut-away
const FY = 0.1; // boat floor (top) height
const PY = 1.15; // rope beam height
const BL = 7.2, BB = 1.7; // boat length, beam
const STONE_H = 0.2;

function gradTex(stops, h = 256) {
  const c = document.createElement("canvas");
  c.width = 4;
  c.height = h;
  const g = c.getContext("2d");
  const gr = g.createLinearGradient(0, 0, 0, h);
  for (const [o, col] of stops) gr.addColorStop(o, col);
  g.fillStyle = gr;
  g.fillRect(0, 0, 4, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
let CAUS = null, RADIAL = null;
/** Seamless caustic web (bright lines where two cells meet), made once, deterministic. */
function causticTex() {
  if (CAUS) return CAUS;
  const S = 256, N = 20;
  const pts = [];
  for (let i = 0; i < N; i++) pts.push([hash(i, 41) * S, hash(i, 42) * S]);
  const c = document.createElement("canvas");
  c.width = c.height = S;
  const g = c.getContext("2d");
  const img = g.createImageData(S, S);
  for (let y = 0; y < S; y++)
    for (let x = 0; x < S; x++) {
      let d1 = 1e9, d2 = 1e9;
      for (const [px, py] of pts)
        for (const ox of [-S, 0, S])
          for (const oy of [-S, 0, S]) {
            const d = Math.hypot(x - px - ox, y - py - oy);
            if (d < d1) { d2 = d1; d1 = d; } else if (d < d2) d2 = d;
          }
      const e = d2 - d1;
      const v = Math.exp(-(e * e) / (2 * 3.2 * 3.2)) * 0.85 + Math.exp(-(e * e) / (2 * 9 * 9)) * 0.15;
      const i = (y * S + x) * 4;
      img.data[i] = img.data[i + 1] = img.data[i + 2] = Math.round(255 * v);
      img.data[i + 3] = 255;
    }
  g.putImageData(img, 0, 0);
  CAUS = new THREE.CanvasTexture(c);
  CAUS.wrapS = CAUS.wrapT = THREE.RepeatWrapping;
  return CAUS;
}
function radialTex() {
  if (RADIAL) return RADIAL;
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const g = c.getContext("2d");
  const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  gr.addColorStop(0, "#fff");
  gr.addColorStop(0.55, "#bbb");
  gr.addColorStop(1, "#000");
  g.fillStyle = gr;
  g.fillRect(0, 0, 128, 128);
  RADIAL = new THREE.CanvasTexture(c);
  return RADIAL;
}

let MAT = null;
function mats() {
  if (MAT) return MAT;
  MAT = {
    hull: pbr("raw_wooden_floor_01", { tile: 1.1, color: 0x8a6446, side: THREE.DoubleSide }),
    deck: pbr("raw_wooden_floor_01", { tile: 0.9, color: 0xc29a72 }),
    rail: pbr("bark_brown_02", { repeat: [12, 1], color: 0x8a6a50 }),
    bamboo: pbr("bamboo_wall", { repeat: [0.25, 2], color: 0xd9c391 }),
    stone: pbr("rock_boulder_dry", { repeat: [2.5, 1], color: 0xa29e98 }),
    rope: pbr("hessian_230", { repeat: [1, 60], color: 0xa77e52 }),

    sand: pbr("aerial_beach_01", { tile: 2.4 }),
    shell: pbr("rock_01", { tile: 0.09, color: 0xb9a68e }),
    rock: pbr("rock_boulder_dry", { tile: 0.8, color: 0x80796e }),
    basket: pbr("bamboo_wall", { repeat: [3, 1], color: 0xb8925e, side: THREE.DoubleSide }),
    nacre: pbr("rock_01", { tile: 0.03, color: 0xcfcad6, normalScale: 0.25, roughness: 0.4, physical: true, iridescence: 1, iridescenceIOR: 1.5, iridescenceThicknessRange: [250, 650], clearcoat: 1, clearcoatRoughness: 0.08, side: THREE.BackSide }),
    pearl: new THREE.MeshPhysicalMaterial({ color: 0xe4ddd2, roughness: 0.1, iridescence: 0.75, iridescenceIOR: 1.45, iridescenceThicknessRange: [300, 600], clearcoat: 1, clearcoatRoughness: 0.05, sheen: 0.6, sheenColor: new THREE.Color(0xffe3ee) }),
    layerA: new THREE.MeshPhysicalMaterial({ color: 0xe8e1d6, roughness: 0.2, iridescence: 0.5, clearcoat: 0.8, side: THREE.DoubleSide }),
    layerB: new THREE.MeshPhysicalMaterial({ color: 0xb89f80, roughness: 0.3, iridescence: 0.3, clearcoat: 0.5, side: THREE.DoubleSide }),
    mantle: pbr("rock_01", { tile: 0.03, color: 0xd8bf9c, normalScale: 0.7, roughness: 0.6, physical: true, clearcoat: 0.9, clearcoatRoughness: 0.18 }),
    speck: new THREE.MeshStandardMaterial({ color: 0x3a2618, roughness: 0.6 }),
  };
  return MAT;
}

// ───────────── the boat (a plank vallam, 7.2 m) ─────────────
const ee = (x) => Math.min(1, Math.abs((2 * x) / BL));
const hw = (x) => Math.max(0.012, (BB / 2) * Math.pow(Math.max(0, 1 - Math.pow(ee(x), 2.2)), 0.5));
const topY = (x) => 0.5 + 0.3 * ee(x) ** 3;
const botY = (x) => -0.28 + 0.3 * ee(x) ** 2;
/** Half-width of the hull at height y (inside), at station x. */
function zAt(x, y) {
  const t = topY(x), b = botY(x);
  const r = clamp01((t - y) / (t - b));
  const a = Math.asin(Math.min(1, Math.pow(r, 1 / 0.6)));
  return hw(x) * Math.cos(a);
}
let HG = null;
function hullGeos() {
  if (HG) return HG;
  const nx = 56, ns = 20, pos = [], idx = [];
  for (let i = 0; i <= nx; i++) {
    const x = (i / nx - 0.5) * BL, w = hw(x), t = topY(x), b = botY(x);
    for (let j = 0; j <= ns; j++) {
      const a = (j / ns) * Math.PI;
      pos.push(x, t - (t - b) * Math.pow(Math.sin(a), 0.6), w * Math.cos(a));
    }
  }
  for (let i = 0; i < nx; i++)
    for (let j = 0; j < ns; j++) {
      const a = i * (ns + 1) + j, b = a + ns + 1;
      idx.push(a, b, a + 1, b, b + 1, a + 1);
    }
  const hull = new THREE.BufferGeometry();
  hull.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  hull.setIndex(idx);
  hull.computeVertexNormals();
  worldUV(hull);
  // Floor boards: the hull's outline at FY.
  const pts = [];
  for (let i = 0; i <= 40; i++) {
    const x = (i / 40 - 0.5) * BL * 0.95;
    pts.push([x, zAt(x, FY) * 0.97]);
  }
  const s = new THREE.Shape();
  s.moveTo(pts[0][0], pts[0][1]);
  for (const [x, z] of pts) s.lineTo(x, z);
  for (let i = pts.length - 1; i >= 0; i--) s.lineTo(pts[i][0], -pts[i][1]);
  const floor = new THREE.ExtrudeGeometry(s, { depth: 0.035, bevelEnabled: false });
  floor.rotateX(Math.PI / 2);
  floor.translate(0, FY, 0);
  worldUV(floor);
  const rails = [-1, 1].map((sd) => {
    const cp = [];
    for (let i = 0; i <= 30; i++) {
      const x = (i / 30 - 0.5) * BL * 0.985;
      cp.push(new V3(x, topY(x), sd * hw(x)));
    }
    return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(cp), 90, 0.032, 6, false);
  });
  HG = { hull, floor, rails };
  return HG;
}
const mesh = (g, m, shadow = true) => {
  const o = new THREE.Mesh(g, m);
  o.castShadow = o.receiveShadow = shadow;
  return o;
};
/** A boat (+ rope beams at the given x stations, sticking out on the +z side). Waterline y = 0. */
function boat(poles = []) {
  const M = mats(), G = hullGeos();
  const g = new THREE.Group();
  g.add(mesh(G.hull, M.hull), mesh(G.floor, M.deck));
  for (const r of G.rails) g.add(mesh(r, M.rail));
  for (const x of [-2.4, -1.0, 1.9]) {
    const y = topY(x) - 0.13;
    g.add(rbox(0.22, 0.05, zAt(x, y) * 1.96, M.deck, x, y, 0, null, { bevel: 0.012, uvShift: [x, 0.3] }));
  }
  for (const px of poles) {
    for (const z of [-0.6, 0.72]) {
      const post = mesh(new THREE.CylinderGeometry(0.035, 0.04, PY - FY, 10), M.bamboo);
      post.position.set(px, (PY + FY) / 2, z);
      g.add(post);
    }
    const beam = mesh(new THREE.CylinderGeometry(0.045, 0.045, 2.3, 12), M.bamboo);
    beam.rotation.x = Math.PI / 2;
    beam.position.set(px, PY, 0.3);
    g.add(beam);
  }
  return g;
}
/** Where a beam's rope hangs from (boat-local). */
const beamEnd = (px) => new V3(px, PY - 0.04, 1.4);

/** A sugar-loaf granite stone (≈ 10 kg) with a rope loop through a hole at the top. */
let SG = null;
function stone() {
  const M = mats();
  if (!SG) {
    const prof = [[0, 0], [0.095, 0], [0.108, 0.012], [0.11, 0.03], [0.098, 0.1], [0.078, 0.16], [0.06, 0.188], [0.03, 0.2], [0, 0.2]];
    SG = new THREE.LatheGeometry(prof.map(([r, y]) => new THREE.Vector2(r, y)), 36); // its own UVs (round × along): no box-projection seams
  }
  const g = new THREE.Group();
  g.add(mesh(SG, M.stone));
  const hole = new THREE.Mesh(new THREE.CircleGeometry(0.014, 16), new THREE.MeshStandardMaterial({ color: 0x15110e, roughness: 1 }));
  hole.position.set(0, 0.165, 0.066);
  hole.rotation.x = -0.35;
  g.add(hole);
  const loop = mesh(new THREE.TorusGeometry(0.032, 0.008, 6, 24), M.rope);
  loop.position.set(0, 0.2, 0);
  g.add(loop);
  return g;
}

/** A woven basket (open cylinder) with a rim and a handle bar; `fill` 0–1 shows oysters inside. */
function basket() {
  const M = mats();
  const g = new THREE.Group();
  g.add(mesh(new THREE.CylinderGeometry(0.22, 0.18, 0.3, 24, 1, true), M.basket).translateY(0.15));
  const bottom = mesh(new THREE.CircleGeometry(0.18, 24), M.basket);
  bottom.rotation.x = -Math.PI / 2;
  bottom.position.y = 0.01;
  g.add(bottom);
  const rim = mesh(new THREE.TorusGeometry(0.22, 0.014, 6, 32), M.rail);
  rim.rotation.x = Math.PI / 2;
  rim.position.y = 0.3;
  g.add(rim);
  const inside = new THREE.InstancedMesh(oysterGeo(), M.shell, 14);
  const d = new THREE.Object3D();
  for (let i = 0; i < 14; i++) {
    const a = i * 2.4, r = 0.05 + 0.08 * hash(i, 3);
    d.position.set(Math.cos(a) * r, 0.05 + Math.floor(i / 5) * 0.05, Math.sin(a) * r);
    d.rotation.set((hash(i, 4) - 0.5) * 0.8, hash(i, 5) * 6, (hash(i, 6) - 0.5) * 0.8);
    d.updateMatrix();
    inside.setMatrixAt(i, d.matrix);
  }
  inside.count = 0;
  g.add(inside);
  return { group: g, setFill: (f) => (inside.count = Math.round(clamp01(f) * 14)) };
}

let OG = null;
function oysterGeo() {
  if (OG) return OG;
  OG = new THREE.SphereGeometry(0.06, 16, 10);
  OG.scale(1, 0.3, 0.85);
  worldUV(OG);
  return OG;
}
/** Oyster clusters on the sea floor: `patches` [[x, z, r], …]. */
function oysterBed(scene, n, patches, y, seed = 1) {
  const m = new THREE.InstancedMesh(oysterGeo(), mats().shell, n);
  const d = new THREE.Object3D();
  for (let i = 0; i < n; i++) {
    const [px, pz, pr] = patches[Math.floor(hash(i, seed) * patches.length)];
    const a = hash(i, seed + 1) * Math.PI * 2, r = pr * Math.sqrt(hash(i, seed + 2));
    d.position.set(px + Math.cos(a) * r, y + 0.012, pz + Math.sin(a) * r);
    d.rotation.set((hash(i, seed + 3) - 0.5) * 0.7, hash(i, seed + 4) * 6.28, (hash(i, seed + 5) - 0.5) * 0.7);
    d.scale.setScalar(0.75 + 0.6 * hash(i, seed + 6));
    d.updateMatrix();
    m.setMatrixAt(i, d.matrix);
  }
  m.castShadow = m.receiveShadow = true;
  scene.add(m);
  return m;
}
function boulder(scene, x, y, z, r, seed) {
  const g = new THREE.IcosahedronGeometry(r, 3);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const v = new V3(p.getX(i), p.getY(i), p.getZ(i));
    const n = 1 + 0.18 * Math.sin(v.x * 7 + seed) * Math.cos(v.z * 6 + seed * 2) + 0.08 * Math.sin(v.y * 13 + seed);
    v.multiplyScalar(n);
    if (v.y < -r * 0.3) v.y = -r * 0.3;
    p.setXYZ(i, v.x, v.y * 0.7, v.z);
  }
  g.computeVertexNormals();
  worldUV(g);
  const m = mesh(g, mats().rock);
  m.position.set(x, y, z);
  m.rotation.y = seed;
  scene.add(m);
  return m;
}

/** A straight rope piece (moving ropes): a thin cylinder set between two points every frame. */
const UP = new V3(0, 1, 0), _d = new V3();
function ropeSeg(scene, r = 0.013) {
  const m = mesh(new THREE.CylinderGeometry(r, r, 1, 8, 1, true), mats().rope, false);
  scene.add(m);
  return (a, b) => {
    _d.subVectors(b, a);
    const L = _d.length();
    m.visible = L > 0.01;
    m.position.copy(a).addScaledVector(_d, 0.5);
    m.quaternion.setFromUnitVectors(UP, _d.normalize());
    m.scale.set(1, Math.max(0.001, L), 1);
  };
}

function diverMan() {
  return person("Casual_Male", { height: 1.66, colors: { Skin: SKIN.brown, Shirt: SKIN.brown, Pants: 0xe4dccb, Belt: 0xd4c9b2, Hair: 0x141010 } });
}
function ropeMan(shirt = 0xece6d8) {
  return person("Casual_Male", { height: 1.64, colors: { Skin: SKIN.dark, Shirt: shirt, Pants: 0x8a5a3c, Belt: 0x6b4a30, Hair: 0x141010 } });
}

/** Spray + an expanding ring where something enters the water. */
function splashFX(scene, n = 16) {
  const sp = sprites(scene, n, { color: 0xf4fbff });
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.8, 1, 48).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, depthWrite: false }));
  ring.position.y = 0.01;
  scene.add(ring);
  return (t, t0, x, z, s = 1) => {
    const u = t - t0;
    for (let i = 0; i < n; i++) {
      const life = 0.8 + hash(i, 2) * 0.5, f = u / life;
      if (u < 0 || f > 1) {
        setSprite(sp[i], 0, -50, 0, 0.01, 0);
        continue;
      }
      const a = hash(i, 3) * Math.PI * 2, r = (0.08 + 0.45 * hash(i, 4)) * f * s;
      const vy = 2.2 + hash(i, 5) * 2.2, y = Math.max(0, vy * u - 4.9 * u * u) * s;
      setSprite(sp[i], x + Math.cos(a) * r, y + 0.05, z + Math.sin(a) * r, (0.1 + 0.22 * hash(i, 6)) * s * (0.7 + f), 0.8 * (1 - f));
    }
    const f = u / 1.8;
    ring.visible = f > 0 && f < 1;
    if (ring.visible) {
      ring.position.x = x;
      ring.position.z = z;
      ring.scale.setScalar((0.25 + 1.6 * f) * s);
      ring.material.opacity = 0.5 * (1 - f);
    }
  };
}
/** Bubbles rising from a point (a pure function of t). */
function bubbles(scene, n = 10) {
  const sp = sprites(scene, n, { color: 0xe6fbff });
  return (t, x, y, z, a = 1, h = 1.6) => {
    for (let i = 0; i < n; i++) {
      const u = fract(t * 0.8 + hash(i, 7));
      setSprite(sp[i], x + Math.sin(t * 3 + i) * 0.05 + (hash(i, 8) - 0.5) * 0.12, y + u * h, z + (hash(i, 9) - 0.5) * 0.1, 0.035 + 0.04 * hash(i, 10), a * 0.75 * Math.sin(u * Math.PI));
    }
  };
}

// ───────────── 2D helpers ─────────────
function pill(X, text, x, y, a, { font = '52px "Lab"', bg = "rgba(8,28,44,0.82)", ink = "#ffffff", border = "rgba(255,255,255,0.85)" } = {}) {
  if (a < 0.003) return;
  X.save();
  X.globalAlpha = a;
  X.font = font;
  const w = X.measureText(text).width + 70, h = 96;
  X.beginPath();
  X.roundRect(x - w / 2, y - h / 2, w, h, 30);
  X.fillStyle = bg;
  X.fill();
  X.lineWidth = 4;
  X.strokeStyle = border;
  X.stroke();
  X.fillStyle = ink;
  X.textAlign = "center";
  X.textBaseline = "middle";
  X.fillText(text, x, y + 3);
  X.restore();
}
function redRing(X, x, y, r, a) {
  if (a < 0.003) return;
  X.save();
  X.globalAlpha = a;
  X.lineWidth = 12;
  X.strokeStyle = "#ff2d20";
  X.shadowColor = "rgba(0,0,0,0.5)";
  X.shadowBlur = 10;
  X.beginPath();
  X.arc(x, y, r * (0.75 + 0.25 * ease(a)), 0, Math.PI * 2);
  X.stroke();
  X.restore();
}
/** Underwater backdrop (the renderer is clear where nothing is drawn). */
const UBG = (X) => {
  const g = X.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, "#5cb8c8");
  g.addColorStop(0.3, "#2a8399");
  g.addColorStop(0.65, "#155a72");
  g.addColorStop(1, "#0a3044");
  X.fillStyle = g;
  X.fillRect(0, 0, W, H);
};

// Simplified coastline (lon, lat) of the tip of India and Sri Lanka for the inset map.
const INDIA = [[75.4, 11.9], [75.6, 11.6], [75.75, 11.2], [75.85, 10.8], [76.05, 10.4], [76.25, 9.95], [76.33, 9.5], [76.5, 9.1], [76.6, 8.9], [76.95, 8.5], [77.25, 8.17], [77.54, 8.08], [77.75, 8.2], [78.06, 8.37], [78.13, 8.5], [78.15, 8.8], [78.2, 8.95], [78.43, 9.08], [78.78, 9.2], [79.0, 9.27], [79.22, 9.28], [79.32, 9.3], [79.42, 9.2], [79.32, 9.34], [79.1, 9.42], [78.95, 9.55], [79.0, 9.75], [79.15, 10.0], [79.38, 10.33], [79.85, 10.3], [79.85, 10.8], [79.85, 11.3], [79.8, 11.9]];
const LANKA = [[79.95, 9.82], [80.23, 9.83], [80.5, 9.55], [80.83, 9.27], [81.23, 8.57], [81.45, 8.0], [81.7, 7.72], [81.85, 7.2], [81.75, 6.6], [81.12, 6.12], [80.59, 5.92], [80.22, 6.03], [80.05, 6.4], [79.85, 6.93], [79.84, 7.2], [79.8, 7.6], [79.83, 8.03], [79.9, 8.5], [79.92, 8.9], [79.73, 9.08], [79.95, 9.05], [80.05, 9.35], [80.0, 9.6]];
function drawMap(X, a, pin, t) {
  if (a < 0.003) return;
  const x0 = 250, y0 = 170, w = 580, h = 560;
  const lon0 = 76.2, lon1 = 82.0, lat0 = 5.6, lat1 = 11.2;
  const P = ([lo, la]) => [x0 + ((lo - lon0) / (lon1 - lon0)) * w, y0 + ((lat1 - la) / (lat1 - lat0)) * h];
  X.save();
  X.globalAlpha = a;
  X.translate(0, (1 - a) * 30);
  X.beginPath();
  X.roundRect(x0, y0, w, h, 34);
  X.fillStyle = "#1f6f8c";
  X.fill();
  X.save();
  X.clip();
  for (const poly of [INDIA, LANKA]) {
    X.beginPath();
    poly.forEach((p, i) => (i ? X.lineTo(...P(p)) : X.moveTo(...P(p))));
    if (poly === INDIA) {
      X.lineTo(...P([82, 11.9]));
      X.lineTo(...P([82, 13]));
      X.lineTo(...P([75, 13]));
    }
    X.closePath();
    X.fillStyle = "#d8c79c";
    X.fill();
    X.lineWidth = 3;
    X.strokeStyle = "#f6edd2";
    X.stroke();
  }
  // Gulf of Mannar glow + names.
  X.font = 'italic 34px "Lab"';
  X.fillStyle = "#e6f7ff";
  X.textAlign = "center";
  X.fillText("மன்னார் வளைகுடா", ...P([79.1, 7.85]));
  X.font = '36px "Lab"';
  X.fillStyle = "#3a2c18";
  X.fillText("இலங்கை", ...P([80.75, 7.55]));
  X.fillText("தமிழ்நாடு", ...P([77.9, 10.45]));
  X.restore();
  X.lineWidth = 4;
  X.strokeStyle = "rgba(255,255,255,0.9)";
  X.beginPath();
  X.roundRect(x0, y0, w, h, 34);
  X.stroke();
  if (pin > 0.003) {
    const [px, py] = P([78.03, 8.63]);
    X.globalAlpha = a * pin;
    const pulse = 1 + 0.25 * Math.sin(t * 5);
    X.fillStyle = "rgba(255,45,32,0.3)";
    X.beginPath();
    X.arc(px, py, 26 * pulse, 0, 7);
    X.fill();
    X.fillStyle = "#ff2d20";
    X.beginPath();
    X.arc(px, py, 13, 0, 7);
    X.fill();
    X.lineWidth = 4;
    X.strokeStyle = "#fff";
    X.stroke();
    pill(X, "கொற்கை", px - 40, py - 80, a * pin, { font: '46px "Lab"', bg: "#ff2d20", border: "#ffffff" });
  }
  X.restore();
}

// ───────────── underwater set (beds, collect) ─────────────
function underSet(scene) {
  const M = mats();
  realSky(scene, { hdri: SUNNY, background: false, sunFrom: [-0.5, 0.5], target: [0, 0, 0], box: 4, fog: 0.085, fogColor: 0x1d6f86, sun: { scale: 0.55, color: 0xbff2ff }, env: 0.6, exposure: 0.95, capShade: 0.3 });
  ground(scene, "aerial_beach_01", { tile: 2.4, fade: [10, 26] }); // its own material (ground() changes the shader)
  oysterBed(scene, 300, [[0, 0, 1.0], [1.6, -1.2, 0.9], [-1.5, -0.8, 0.8], [-0.6, 1.4, 0.6], [2.4, 0.8, 0.7], [-2.6, -2.6, 1.1], [0.8, -3.2, 1.0], [3.2, -2.8, 0.9]], 0, 3);
  boulder(scene, -2.2, 0, -1.8, 0.55, 1.3);
  boulder(scene, 2.9, 0, -3.6, 0.75, 2.1);
  boulder(scene, -3.4, 0, 0.9, 0.4, 3.7);
  // Caustics: two layers of a moving web, fading out from the centre.
  const caus = causticTex();
  const layers = [6.5, 4.3].map((rep, i) => {
    const map = caus.clone();
    map.repeat.set(rep, rep);
    const m = new THREE.Mesh(
      new THREE.PlaneGeometry(16, 16).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ map, alphaMap: radialTex(), color: 0x8fdcef, transparent: true, opacity: 0.28 - i * 0.08, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, fog: false }),
    );
    m.position.y = 0.025 + i * 0.004;
    scene.add(m);
    return map;
  });
  // Light shafts from the surface.
  const shaftMat = new THREE.MeshBasicMaterial({ color: 0xcff6ff, alphaMap: gradTex([[0, "#000"], [0.15, "#fff"], [1, "#000"]]), transparent: true, opacity: 0.06, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, fog: false, side: THREE.DoubleSide });
  for (let i = 0; i < 6; i++) {
    const s = new THREE.Mesh(new THREE.PlaneGeometry(0.5 + hash(i, 1) * 0.9, 10), shaftMat);
    s.position.set(-3 + i * 1.3 + hash(i, 2) * 0.6, 5, -2.5 - hash(i, 3) * 2);
    s.rotation.z = 0.28;
    scene.add(s);
  }
  // Drifting specks.
  const motes = sprites(scene, 36, { color: 0xd8f4ff });
  return {
    update(t) {
      ui.backdrop = UBG;
      layers[0].offset.set(t * 0.035, t * 0.02);
      layers[1].offset.set(-t * 0.025, t * 0.03);
      motes.forEach((s, i) => {
        const u = fract(t * 0.03 + hash(i, 5));
        setSprite(s, (hash(i, 1) - 0.5) * 8 + Math.sin(t * 0.3 + i) * 0.2, 0.2 + hash(i, 2) * 2.6 + u * 0.4, (hash(i, 3) - 0.5) * 6, 0.012 + 0.012 * hash(i, 4), 0.35 * Math.sin(u * Math.PI));
      });
    },
  };
}

// ───────────── cut-away set (depth, drop, up) ─────────────
const BZ = -2.6; // boat centre z in the cut-away
const PX1 = 0.45, PX2 = -0.35; // stone rope beam, basket rope beam
const ZD = BZ + 1.4; // where the ropes hang (in front of the boat)
function cutSet(scene) {
  const M = mats();
  realSky(scene, { hdri: SUNNY, sunFrom: [-0.7, 1], target: [0, -4, -2.5], box: 9, capShade: 0.3 });
  const wtr = water(scene, { y: 0, color: 0x0b4a5a, fade: [60, 160] });
  wtr.mesh.position.z = -80; // only behind the cut (z < 0)
  // The slice: a tinted front "glass", a deep back wall, the underside of the surface, a bright water line.
  const front = new THREE.Mesh(new THREE.PlaneGeometry(30, D), new THREE.MeshBasicMaterial({ map: gradTex([[0, "#7fd6e4"], [0.5, "#1f7d99"], [1, "#0a3550"]]), transparent: true, opacity: 0.42, depthWrite: false, toneMapped: false }));
  front.position.set(0, -D / 2, 0.01);
  front.renderOrder = 5;
  scene.add(front);
  const back = new THREE.Mesh(new THREE.PlaneGeometry(30, D + 0.2), new THREE.MeshBasicMaterial({ map: gradTex([[0, "#58bccd"], [0.35, "#1f7891"], [1, "#0b3349"]]), toneMapped: false }));
  back.position.set(0, -D / 2 + 0.1, -5.2);
  scene.add(back);
  const under = new THREE.Mesh(new THREE.PlaneGeometry(30, 5.2).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x9fe3ee, transparent: true, opacity: 0.55, toneMapped: false, depthWrite: false }));
  under.position.set(0, -0.004, -2.6);
  scene.add(under);
  const line = new THREE.Mesh(new THREE.BoxGeometry(30, 0.05, 0.05), new THREE.MeshBasicMaterial({ color: 0xeafcff, transparent: true, opacity: 0.85, toneMapped: false }));
  line.position.set(0, 0, 0.02);
  scene.add(line);
  rbox(30, 6, 5.2, M.sand, 0, -D - 3, -2.6, scene, { bevel: 0.05 });
  oysterBed(scene, 220, [[-3, -2, 1.2], [-0.8, -3.6, 1.2], [1.3, -1.8, 1.0], [3.2, -3, 1.3], [-4.6, -3.8, 1.0], [0.2, -0.9, 0.6], [2.6, -0.8, 0.6]], -D, 11);
  boulder(scene, -1.9, -D, -4.2, 0.6, 1.1);
  boulder(scene, 3.9, -D, -4.4, 0.8, 2.7);
  // Shafts of light inside the slice.
  const shaftMat = new THREE.MeshBasicMaterial({ color: 0xd8f8ff, alphaMap: gradTex([[0, "#fff"], [1, "#000"]]), transparent: true, opacity: 0.08, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, side: THREE.DoubleSide });
  for (let i = 0; i < 6; i++) {
    const s = new THREE.Mesh(new THREE.PlaneGeometry(0.7 + hash(i, 1) * 1.2, D), shaftMat);
    s.position.set(-5 + i * 2.1 + hash(i, 2), -D / 2, -3.2 - hash(i, 3) * 1.6);
    s.rotation.z = 0.22;
    scene.add(s);
  }
  const b = boat([PX1, PX2]);
  b.position.z = BZ;
  scene.add(b);
  const men = [ropeMan(), ropeMan(0xd8e2e6)];
  men[0].group.position.set(PX1 + 0.1, FY, BZ + 0.25);
  men[1].group.position.set(PX2 - 0.15, FY, BZ + 0.05);
  men[0].group.rotation.y = 1.1;
  men[1].group.rotation.y = -1.1;
  men.forEach((m) => scene.add(m.group));
  return {
    wtr, boat: b, men,
    update(t, pull = 0) {
      wtr.update(t);
      men.forEach((m, i) => {
        m.pose("Idle", t + i * 0.7);
        m.group.rotation.x = -pull * (0.22 + 0.08 * Math.sin(t * 7 + i * 1.5));
      });
    },
  };
}
/** Boat-local beam end → world (cut-away boat sits at z = BZ). */
const cutEnd = (px) => beamEnd(px).add(new V3(0, 0, BZ));

// ───────────── 1 + 17 (and 15–16): the hook / outro / name shot ─────────────
function hero(c, tl, mode) {
  const scene = new THREE.Scene();
  const name = mode === "name";
  if (name) realSky(scene, { hdri: GOLD, sunFrom: [-1, 0.15], target: [0.3, 0.6, 0.4], box: 4.5 });
  else realSky(scene, { hdri: SUNNY, sunFrom: [1, 0.35], target: [0.3, 0.6, 0.6], box: 3.5, fog: 0.003 });
  const wtr = water(scene, { y: 0, color: 0x0d5566, fade: [60, 160] });
  const b = boat([0.45]);
  scene.add(b);
  const far = [[-9, -22, 0.5], [7, -34, -0.7], [-18, -46, 0.2]].map(([x, z, r]) => {
    const g = boat([]);
    g.position.set(x, 0, z);
    g.rotation.y = r;
    scene.add(g);
    return g;
  });
  const dv = diverMan();
  scene.add(dv.group);
  const mate = ropeMan();
  mate.group.position.set(-2.2, FY, -0.1);
  mate.group.rotation.y = 0.9;
  mate.group.visible = name;
  scene.add(mate.group);
  const st = stone();
  scene.add(st);
  const rp = ropeSeg(scene);
  const splash = splashFX(scene);
  const E = beamEnd(0.45);
  const SH = new V3(0.45, 0.56, 1.4); // the stone hanging at rest
  const tJ = name ? 1e9 : at(c, 0, 0.55), tW = name ? 1e9 : at(c, 0, 0.72);
  const t0 = mode === "end" ? c.s(0) - 0.2 : 0;
  const keys = name
    ? [{ t: c.s(0) - 0.4, p: [-8.8, 4.6, -14.2], l: [0.2, 0.6, 0.8] }, { t: c.e(1) + 0.4, p: [-7.4, 4.0, -12.2], l: [0.3, 0.6, 0.9] }]
    : [{ t: t0, p: [3.0, 3.3, -4.7], l: [0.05, 0.62, 1.2] }, { t: c.e(0) + 0.3, p: [2.6, 3.0, -4.1], l: [0.15, 0.5, 1.4] }];
  const FOOT0 = new V3(-0.05, FY, 0.5);
  return {
    scene,
    update(t) {
      glide(keys, t, 36);
      wtr.update(t);
      const bob = Math.sin(t * 1.2) * 0.025;
      b.position.y = bob - 0.01;
      b.rotation.x = Math.sin(t * 0.9) * 0.012;
      far.forEach((g, i) => (g.position.y = Math.sin(t * 1.1 + i) * 0.03));
      mate.pose("Idle", t + 0.6);
      mate.group.position.y = FY + bob;
      // Diver: on the deck → steps onto the stone → falls with it into the sea.
      const sway = Math.sin(t * 1.6) * 0.02;
      const s1 = k(t, tJ, tJ + 0.3);
      const fall = Math.max(0, t - (tJ + 0.3));
      const top = SH.y + STONE_H;
      let foot, sp;
      if (fall <= 0) {
        foot = new V3(lerp(FOOT0.x, SH.x, s1), lerp(FOOT0.y + bob, top + bob, s1) + Math.sin(s1 * Math.PI) * 0.25, lerp(FOOT0.z, SH.z, s1));
        sp = new V3(SH.x + sway * (1 - s1), SH.y + bob, SH.z);
      } else {
        const drop = 0.5 * 9.8 * fall * fall + Math.max(0, fall - 0.4) * 1.5;
        foot = new V3(SH.x, top + bob - drop, SH.z);
        sp = new V3(SH.x, SH.y + bob - drop, SH.z);
      }
      dv.group.position.copy(foot);
      dv.group.rotation.y = lerp(0.1, 0, s1);
      dv.group.visible = foot.y > -2.2;
      dv.pose("Idle", t);
      st.position.copy(sp);
      st.visible = sp.y > -1;
      const e = E.clone();
      e.y += bob;
      rp(e, sp.clone().add(new V3(0, STONE_H + 0.02, 0)));
      splash(t, tW, SH.x, SH.z, 1);
      if (name) {
        ui.draw.push((X) => {
          const a1 = win(t, at(c, 0, 0.1), c.e(0) + 0.2, 0.3, 0.3);
          if (a1 > 0.003) {
            X.save();
            X.globalAlpha = a1;
            X.translate(0, (1 - a1) * 24);
            X.beginPath();
            X.roundRect(170, 230, 740, 300, 30);
            X.fillStyle = "rgba(240,226,190,0.94)";
            X.fill();
            X.lineWidth = 5;
            X.strokeStyle = "#7a5a2e";
            X.stroke();
            X.textAlign = "center";
            X.fillStyle = "#3b2a14";
            X.font = '64px "Head"';
            X.fillText("கிரேக்க பயண நூல்", 540, 330);
            X.font = '60px "Pop"';
            X.fillText("Periplus", 540, 410);
            X.font = '40px "Lab"';
            X.fillText("சுமார் 2,000 வருஷம் முன்னாடி", 540, 482);
            X.restore();
          }
          nameTag(X, "முத்துக் குளித்தல்", 540, 380, win(t, at(c, 1, 0.42), c.e(1) + 0.5, 0.25, 0.2), { font: '96px "Head"' });
        });
        return;
      }
      // The stone at his feet, ringed in red until he jumps.
      const a = t < tJ ? 1 : 1 - k(t, tJ, tJ + 0.25);
      if (a > 0.003)
        ui.draw.push((X) => {
          const p = screen(sp.clone().add(new V3(0, 0.1, 0)));
          redRing(X, p.x, p.y, 105, a);
          arrow(X, p.x - 230, p.y + 190, Math.atan2(-190, 230), 150, a, "#ff2d20", 28);
        });
    },
  };
}

// ───────────── 2. The Gulf of Mannar, boats out at the pearl banks; inset map with Korkai ─────────────
function sea(c) {
  const scene = new THREE.Scene();
  realSky(scene, { hdri: SUNNY, sunFrom: [-1, 0.4], target: [0, 0, -14], box: 22, fog: 0.003 });
  const wtr = water(scene, { y: 0, color: 0x0d5566, tile: 2.5, wave: 0.18, fade: [70, 160] });
  const boats = [[0, -7, 0.35], [-7, -18, -0.4], [6.5, -24, 0.9], [-2, -36, 0.1], [11, -44, -0.6], [-13, -50, 0.4]].map(([x, z, r]) => {
    const g = boat(x === 0 ? [0.45] : []);
    g.position.set(x, 0, z);
    g.rotation.y = r;
    scene.add(g);
    return g;
  });
  const men = [];
  const keys = [{ t: c.s(0) - 0.4, p: [4.5, 6.8, 9.5], l: [0, 0, -14] }, { t: c.e(0) + 0.4, p: [2.5, 5.6, 6.5], l: [-0.5, 0, -14] }];
  return {
    scene,
    update(t) {
      glide(keys, t, 38);
      wtr.update(t);
      boats.forEach((g, i) => {
        g.position.y = Math.sin(t * 1.1 + i * 1.7) * 0.035 - 0.01;
        g.rotation.z = Math.sin(t * 0.9 + i) * 0.015;
      });
      men.forEach((m, i) => m.pose("Idle", t + i));
      ui.draw.push((X, tt) => drawMap(X, win(t, at(c, 0, 0.12), c.e(0) + 0.5, 0.35, 0.3), k(t, at(c, 0, 0.5), at(c, 0, 0.62)), tt));
    },
  };
}

// ───────────── 3. Under the sea: pearl oyster beds ─────────────
function beds(c) {
  const scene = new THREE.Scene();
  const u = underSet(scene);
  const keys = [{ t: c.s(0) - 0.4, p: [-1.8, 1.7, 5.2], l: [0.2, 0.1, -0.6] }, { t: c.e(0) + 0.4, p: [0.9, 0.95, 3.1], l: [0.3, 0.05, -0.3] }];
  return {
    scene,
    update(t) {
      glide(keys, t, 38);
      u.update(t);
      ui.label("oy", "முத்துச் சிப்பி", new V3(0.1, 0.06, 0.1), win(t, at(c, 0, 0.35), c.e(0) + 0.4, 0.3, 0.3), "good");
    },
  };
}

// ───────────── 4–5. The depth (cut-away): 10+ m, a 3-storey building; a swimmer runs out of breath ─────────────
function depth(c) {
  const scene = new THREE.Scene();
  const S = cutSet(scene);
  const sw = diverMan();
  sw.group.rotation.z = Math.PI; // head down
  scene.add(sw.group);
  const bub = bubbles(scene);
  const splash = splashFX(scene);
  const t5 = c.s(1), t5e = c.e(1);
  const keys = [{ t: c.s(0) - 0.4, p: [1.6, -4.6, 25.4], l: [0.2, -5.6, -2.6] }, { t: c.e(1) + 0.4, p: [1.3, -4.9, 26.6], l: [0.2, -5.8, -2.6] }];
  return {
    scene,
    update(t) {
      glide(keys, t, 36);
      S.update(t);
      // Line 5: a swimmer (no stone) going down head first, slowly.
      const f = k(t, t5 + 0.2, t5e + 0.2);
      const y = lerp(0.2, -D + 1.9, f * 0.92);
      sw.group.visible = t > t5 - 0.1;
      sw.group.position.set(2.3 + Math.sin(t * 2) * 0.05, y + 1.66, ZD);
      sw.pose("Walk", t * 0.6);
      bub(t, 2.3, y + 0.1, ZD, sw.group.visible ? 1 : 0, 1.2);
      splash(t, t5 + 0.1, 2.3, ZD, 0.7);
      const aR = win(t, at(c, 0, 0.05), c.e(1) + 0.5, 0.3, 0.3);
      const grow = k(t, at(c, 0, 0.05), at(c, 0, 0.5));
      const aB = win(t, at(c, 0, 0.45), c.e(0) + 0.3, 0.3, 0.3);
      ui.draw.push((X) => {
        // Depth ruler on the left.
        if (aR > 0.003) {
          const p0 = screen(new V3(-4.2, 0, 0)), p1 = screen(new V3(-4.2, -D, 0));
          const yb = lerp(p0.y, p1.y, grow);
          X.save();
          X.globalAlpha = aR;
          X.strokeStyle = "#ffffff";
          X.lineWidth = 6;
          X.beginPath();
          X.moveTo(p0.x, p0.y);
          X.lineTo(p0.x, yb);
          X.stroke();
          for (let m = 0; m <= 10; m++) {
            const py = lerp(p0.y, p1.y, m / D);
            if (py > yb + 1) break;
            X.beginPath();
            X.moveTo(p0.x, py);
            X.lineTo(p0.x + (m % 5 === 0 ? 34 : 18), py);
            X.stroke();
          }
          X.restore();
          if (grow > 0.95) {
            const py = lerp(p0.y, p1.y, 10 / D);
            pill(X, "10 மீ", p0.x + 150, py - 70, aR * k(t, at(c, 0, 0.45), at(c, 0, 0.6)), { font: '48px "Pop"', bg: "#ff2d20" });
          }
        }
        // A 3-storey building beside it, for scale.
        if (aB > 0.003) {
          const b0 = screen(new V3(-3.7, -D, 0)), b1 = screen(new V3(-2.2, -D + 10, 0));
          const hgt = (b0.y - b1.y) * k(t, at(c, 0, 0.45), at(c, 0, 0.75));
          X.save();
          X.globalAlpha = aB;
          X.fillStyle = "rgba(255,255,255,0.16)";
          X.strokeStyle = "rgba(255,255,255,0.95)";
          X.lineWidth = 5;
          X.fillRect(b0.x, b0.y - hgt, b1.x - b0.x, hgt);
          X.strokeRect(b0.x, b0.y - hgt, b1.x - b0.x, hgt);
          for (let fl = 1; fl < 3; fl++) {
            const fy = b0.y - ((b0.y - b1.y) * fl) / 3;
            if (fy < b0.y - hgt) continue;
            X.beginPath();
            X.moveTo(b0.x, fy);
            X.lineTo(b1.x, fy);
            X.stroke();
          }
          for (let fl = 0; fl < 3; fl++)
            for (const wx of [0.22, 0.62]) {
              const fy = b0.y - ((b0.y - b1.y) * (fl + 0.62)) / 3;
              if (fy < b0.y - hgt) continue;
              X.strokeRect(b0.x + (b1.x - b0.x) * wx, fy, (b1.x - b0.x) * 0.2, (b0.y - b1.y) * 0.1);
            }
          X.restore();
          pill(X, "3 மாடி", b1.x + 120, b1.y + 70, aB * k(t, at(c, 0, 0.7), at(c, 0, 0.8)), { font: '46px "Lab"' });
        }
        // Line 5: the breath bar beside the swimmer, draining to half.
        const aS = win(t, t5 + 0.2, t5e + 0.5, 0.3, 0.3);
        if (aS > 0.003) {
          const p = screen(new V3(2.3, y + 0.3, ZD));
          const lvl = 1 - 0.5 * f;
          const bx = Math.min(p.x + 70, 820), by = p.y - 120;
          X.save();
          X.globalAlpha = aS;
          X.fillStyle = "rgba(8,28,44,0.85)";
          X.beginPath();
          X.roundRect(bx - 12, by - 12, 64, 264, 18);
          X.fill();
          X.fillStyle = lvl > 0.65 ? "#3ed36a" : "#ffb020";
          X.fillRect(bx, by + 240 * (1 - lvl), 40, 240 * lvl);
          X.strokeStyle = "#fff";
          X.lineWidth = 3;
          X.strokeRect(bx, by, 40, 240);
          X.restore();
          pill(X, "மூச்சு", bx + 20, by - 64, aS, { font: '44px "Lab"' });
          if (f > 0.9) cross(X, 540, 420, 130, win(t, at(c, 1, 0.8), t5e + 0.5, 0.15, 0.2));
        }
      });
    },
  };
}

// ───────────── 6–7. The stone on the deck: granite, 8–10 kg; a hole, a coir rope ─────────────
function stoneScene(c) {
  const scene = new THREE.Scene();
  const M = mats();
  realSky(scene, { hdri: SUNNY, sunFrom: [-1, 0.25], target: [0.3, FY, 0], box: 1.2, background: 0.04 });
  const wtr = water(scene, { y: 0, color: 0x0b4a5a, fade: [60, 160] });
  const b = boat([0.45]);
  scene.add(b);
  const st = stone();
  scene.add(st);
  const SP = new V3(0.15, FY, 0.05);
  blob(scene, SP.x, SP.z, 0.36, 0.36, 0.5, FY + 0.001);
  // Coir rope: out of the loop, over the deck, coiled up (grows along its length in line 7).
  const CC = [SP.x + 0.42, SP.z + 0.16]; // coil centre on the deck
  const pts = [new V3(SP.x, FY + 0.175, SP.z + 0.03), new V3(SP.x + 0.01, FY + 0.17, SP.z + 0.09), new V3(SP.x + 0.06, FY + 0.09, SP.z + 0.15), new V3(SP.x + 0.15, FY + 0.03, SP.z + 0.2), new V3(SP.x + 0.26, FY + 0.02, SP.z + 0.24)];
  for (let i = 0; i <= 60; i++) {
    const a = Math.PI * 0.9 + (i / 60) * Math.PI * 2 * 2.6, r = 0.12 - (i / 60) * 0.04;
    pts.push(new V3(CC[0] + Math.cos(a) * r, FY + 0.016 + (i / 60) * 0.016, CC[1] + Math.sin(a) * r));
  }
  const rp = rope(new THREE.CatmullRomCurve3(pts), { radius: 0.014, color: 0xb57e4a });
  scene.add(rp);
  const strands = rp.children.map((m) => ({ m, n: m.geometry.index.count }));
  const tLand = at(c, 0, 0.2);
  const keys = [
    { t: c.s(0) - 0.4, p: [0.95, 0.95, 1.25], l: [0.2, FY + 0.12, 0.02] },
    { t: c.e(0), p: [0.75, 0.82, 1.05], l: [0.22, FY + 0.12, 0.0] },
    { t: c.e(1) + 0.4, p: [1.0, 0.72, 0.8], l: [SP.x + 0.22, FY + 0.05, SP.z + 0.1] },
  ];
  return {
    scene,
    update(t) {
      glide(keys, t, 36);
      wtr.update(t);
      const fallU = clamp01((t - (tLand - 0.35)) / 0.35);
      st.position.set(SP.x, FY + (1 - fallU * fallU) * 0.6, SP.z);
      st.rotation.y = 0.6;
      const g = k(t, at(c, 1, 0.1), at(c, 1, 0.75));
      for (const s of strands) s.m.geometry.setDrawRange(0, Math.floor((s.n * g) / 6) * 6);
      rp.visible = g > 0.005;
      const a1 = win(t, tLand + 0.1, c.e(0) + 0.3, 0.25, 0.25);
      ui.label("granite", "கருங்கல்", new V3(SP.x, FY + 0.21, SP.z), a1, "cool");
      ui.draw.push((X) => pill(X, "8 – 10 கிலோ", 540, 330, win(t, at(c, 0, 0.45), c.e(0) + 0.3, 0.25, 0.25), { font: '60px "Lab"', bg: "#ff2d20" }));
      ui.label("hole", "ஓட்டை", new V3(SP.x + 0.02, FY + 0.17, SP.z + 0.07), win(t, c.s(1) - 0.1, at(c, 1, 0.45), 0.25, 0.2), "hot");
      ui.label("coir", "தென்னை நார் கயிறு", new V3(CC[0], FY + 0.04, CC[1]), win(t, at(c, 1, 0.5), c.e(1) + 0.4, 0.25, 0.25), "good");
    },
  };
}

// ───────────── 8–10. Drop (cut-away): on the stone, nose pinched → down in < 10 s → stone goes back up ─────────────
function drop(c) {
  const scene = new THREE.Scene();
  const S = cutSet(scene);
  const dv = diverMan();
  scene.add(dv.group);
  const st = stone();
  scene.add(st);
  const bk = basket();
  scene.add(bk.group);
  const rpS = ropeSeg(scene), rpB = ropeSeg(scene);
  const bub = bubbles(scene, 12);
  const splash = splashFX(scene);
  const E1 = cutEnd(PX1), E2 = cutEnd(PX2);
  const Y0 = -1.1; // feet on the stone, head above water
  const tD0 = at(c, 1, 0.08), tD1 = at(c, 1, 0.85);
  const tOff0 = at(c, 2, 0.08), tOff1 = at(c, 2, 0.3), tUp0 = at(c, 2, 0.35), tUp1 = at(c, 2, 0.95);
  const close = { p: [2.7, -1.25, 10.8], l: [0.45, -1.3, ZD] };
  const wide = { p: [1.4, -4.9, 26.4], l: [0.2, -5.8, -2.6] };
  const keys = [
    { t: c.s(0) - 0.4, ...close },
    { t: c.e(0), p: [2.5, -1.3, 10.2], l: [0.45, -1.35, ZD] },
    { t: at(c, 1, 0.55), ...wide },
    { t: c.e(2) + 0.4, p: [1.2, -4.8, 25.8], l: [0.2, -5.7, -2.6] },
  ];
  return {
    scene,
    update(t) {
      glide(keys, t, 36);
      const pull = win(t, tUp0, tUp1 + 0.2, 0.2, 0.3);
      S.update(t, pull);
      // Descent: accelerates, then a steady fast sink.
      const u = clamp01((t - tD0) / (tD1 - tD0));
      const fd = u < 0.25 ? (u * u) / 0.5 : 0.125 + (u - 0.25) * 1.1667;
      const feet = lerp(Y0, -D + STONE_H, clamp01(fd));
      const off = k(t, tOff0, tOff1);
      const sx = PX1, dx = PX1 + off * 0.55;
      dv.group.position.set(dx, feet - (off > 0 ? Math.sin(off * Math.PI) * -0.15 + off * STONE_H : 0), ZD);
      dv.group.rotation.y = lerp(Math.PI, -0.3, off);
      dv.pose("Idle", t);
      // Stone: under his feet, then hauled back up.
      const up = k(t, tUp0, tUp1);
      const sy = lerp(feet - STONE_H, E1.y - 0.55, up);
      st.position.set(sx, sy, ZD);
      rpS(E1, new V3(sx, sy + STONE_H + 0.02, ZD));
      // Basket: lowered beside him, lands on the sea floor a little after him.
      const bu = clamp01((t - tD0 - 0.3) / (tD1 - tD0 + 0.6));
      const by = lerp(-0.6, -D, ease(bu));
      bk.group.position.set(PX2 + 0.1, by, ZD);
      bk.setFill(0);
      rpB(E2, new V3(PX2 + 0.1, by + 0.31, ZD));
      const head = dv.group.position.y + 1.6;
      bub(t, dx, head, ZD, t > tD0 ? 1 : 0, 0.9);
      splash(t, tD0 - 0.05, PX1, ZD, 0.8);
      // Labels and counters.
      ui.label("onstone", "கல்லு மேல கால்", new V3(sx, sy + 0.1, ZD), win(t, at(c, 0, 0.1), c.e(0) + 0.2, 0.25, 0.2), "good");
      ui.label("nose", "விரலால மூக்கு அடைப்பு", new V3(dx, Y0 + 1.55, ZD), win(t, at(c, 0, 0.5), c.e(0) + 0.2, 0.25, 0.2), "cool");
      const secs = Math.max(1, Math.min(9, Math.ceil(u * 9)));
      ui.draw.push((X) => {
        pill(X, `${secs} விநாடி`, 540, 760, win(t, tD0 + 0.2, at(c, 2, 0.15), 0.25, 0.3), { font: '64px "Lab"', bg: "#0b1d4a" });
        if (u > 0.98) tick(X, 800, 760, 90, win(t, tD1, at(c, 2, 0.15), 0.15, 0.3));
        const aU = win(t, tUp0, c.e(2) + 0.3, 0.2, 0.3);
        if (aU > 0.003) {
          const p = screen(new V3(sx + 0.55, sy + 0.2, ZD));
          arrow(X, p.x + 40, p.y + 60, -Math.PI / 2, 140, aU, "#ffd23f", 26);
          pill(X, "கல்லு மேல போகுது", Math.min(Math.max(p.x + 40, 300), 760), Math.max(p.y - 130, 260), aU, { font: '44px "Lab"' });
        }
      });
    },
  };
}

// ───────────── 11. Collect (underwater): about a minute, oysters into the basket ─────────────
function collect(c) {
  const scene = new THREE.Scene();
  const u = underSet(scene);
  const dv = diverMan();
  dv.group.position.set(0, 0, 0);
  dv.group.rotation.y = 2.0;
  scene.add(dv.group);
  const bk = basket();
  bk.group.position.set(0.66, 0, -0.12);
  scene.add(bk.group);
  blob(scene, 0.66, -0.12, 0.6, 0.6, 0.45, 0.004);
  const st = stone();
  st.position.set(-0.55, 0, 0.35);
  st.rotation.z = 1.2;
  st.position.y = 0.1;
  scene.add(st);
  const rpB = ropeSeg(scene);
  const bub = bubbles(scene, 10);
  const flyers = [0, 1, 2, 3, 4].map(() => {
    const m = mesh(oysterGeo(), mats().shell);
    scene.add(m);
    return m;
  });
  const dur = dv.duration("PickUp") || 1.2;
  const cyc = 1.5;
  const t0 = c.s(0) - 0.3;
  const keys = [{ t: c.s(0) - 0.4, p: [4.2, 2.1, 6.9], l: [0.3, 0.55, -0.05] }, { t: c.e(0) + 0.4, p: [3.6, 1.8, 6.0], l: [0.35, 0.5, -0.05] }];
  const HAND = new V3(0.42, 0.03, -0.3), TOP = new V3(0.66, 0.34, -0.12);
  return {
    scene,
    update(t) {
      glide(keys, t, 38);
      u.update(t);
      const ph = (((t - t0) % cyc) + cyc) % cyc;
      dv.pose("PickUp", Math.min(dur - 0.001, (ph / cyc) * dur * 1.1));
      const prog = clamp01((t - c.s(0)) / (c.e(0) - c.s(0)));
      bk.setFill(prog * 0.95);
      rpB(new V3(0.66, 0.34, -0.12), new V3(0.66, 7, -0.4));
      flyers.forEach((m, i) => {
        const ts = c.s(0) + 0.2 + i * ((c.e(0) - c.s(0)) / 5);
        const f = (t - ts) / 0.55;
        m.visible = f > 0 && f < 1;
        if (!m.visible) return;
        m.position.lerpVectors(HAND, TOP, f);
        m.position.y += Math.sin(f * Math.PI) * 0.35;
        m.rotation.set(f * 3, f * 2, 0);
      });
      bub(t, 0.12, 1.25, 0.05, 1, 1.6);
      ui.draw.push((X) => {
        const a = win(t, c.s(0) + 0.1, c.e(0) + 0.4, 0.3, 0.3);
        if (a < 0.003) return;
        X.save();
        X.globalAlpha = a;
        const cx = 250, cy = 330, r = 92;
        X.fillStyle = "rgba(8,28,44,0.8)";
        X.beginPath();
        X.arc(cx, cy, r + 24, 0, 7);
        X.fill();
        X.strokeStyle = "rgba(255,255,255,0.25)";
        X.lineWidth = 18;
        X.beginPath();
        X.arc(cx, cy, r, 0, 7);
        X.stroke();
        X.strokeStyle = "#ffd23f";
        X.lineCap = "round";
        X.beginPath();
        X.arc(cx, cy, r, -Math.PI / 2, -Math.PI / 2 + prog * Math.PI * 2);
        X.stroke();
        X.fillStyle = "#fff";
        X.textAlign = "center";
        X.font = '62px "Pop"';
        X.fillText(`0:${String(Math.round(prog * 60)).padStart(2, "0")}`, cx, cy + 22);
        X.restore();
        pill(X, "சுமார் 1 நிமிஷம்", cx, cy + 170, a, { font: '46px "Lab"' });
      });
      ui.label("basket", "கூடை", new V3(0.66, 0.34, -0.12), win(t, at(c, 0, 0.45), c.e(0) + 0.3, 0.25, 0.25), "good");
    },
  };
}

// ───────────── 12. Up (cut-away): he shakes the rope, the men pull him and the basket up ─────────────
function upScene(c) {
  const scene = new THREE.Scene();
  const S = cutSet(scene);
  const dv = diverMan();
  scene.add(dv.group);
  const bk = basket();
  scene.add(bk.group);
  bk.setFill(1);
  const st = stone();
  scene.add(st);
  const rpB = ropeSeg(scene), rpS = ropeSeg(scene);
  const bub = bubbles(scene, 10);
  const splash = splashFX(scene);
  const E1 = cutEnd(PX1), E2 = cutEnd(PX2);
  const tS0 = at(c, 0, 0.05), tS1 = at(c, 0, 0.3), tP0 = at(c, 0, 0.33), tP1 = at(c, 0, 0.88);
  const keys = [{ t: c.s(0) - 0.4, p: [1.4, -4.9, 26.4], l: [0.2, -5.8, -2.6] }, { t: c.e(0) + 0.4, p: [1.3, -4.2, 25.6], l: [0.2, -5.0, -2.6] }];
  return {
    scene,
    update(t) {
      glide(keys, t, 36);
      const pull = win(t, tP0, tP1 + 0.3, 0.15, 0.3);
      S.update(t, pull);
      const lift = k(t, tP0, tP1);
      const feet = lerp(-D, -1.15, lift);
      const shake = t > tS0 && t < tS1 ? Math.sin(t * 38) * 0.07 : 0;
      dv.group.position.set(PX2 + 0.42, feet, ZD);
      dv.group.rotation.y = -0.5;
      dv.pose("Idle", t);
      bk.group.position.set(PX2 + 0.05, feet + 0.15, ZD);
      rpB(E2, new V3(PX2 + 0.05 + shake, feet + 0.46, ZD));
      st.position.set(PX1, E1.y - 0.55, ZD);
      rpS(E1, new V3(PX1, E1.y - 0.55 + STONE_H + 0.02, ZD));
      bub(t, PX2 + 0.42, feet + 1.6, ZD, 1, 0.9);
      splash(t, tP1, PX2 + 0.35, ZD, 0.8);
      ui.label("sig", "கயிறு ஆட்டினா சிக்னல்!", new V3(PX2 + 0.05, -D + 0.8, ZD), win(t, tS0, tS1 + 0.5, 0.2, 0.25), "hot");
      const aU = win(t, tP0, c.e(0) + 0.3, 0.2, 0.3);
      if (aU > 0.003)
        ui.draw.push((X) => {
          const p = screen(new V3(PX2 + 0.9, feet + 0.8, ZD));
          arrow(X, p.x + 30, p.y + 80, -Math.PI / 2, 150, aU, "#ffd23f", 26);
          arrow(X, p.x + 30, p.y + 260, -Math.PI / 2, 150, aU * 0.6, "#ffd23f", 26);
        });
    },
  };
}

// ───────────── 13–14. How a pearl forms (macro on the deck, golden hour) ─────────────
function pearlScene(c) {
  const scene = new THREE.Scene();
  const M = mats();
  realSky(scene, { hdri: GOLD, sunFrom: [-1, 0.35], target: [0, 0.02, 0], box: 0.35, background: 0.3 });
  for (let i = 0; i < 7; i++) rbox(0.17, 0.03, 1.4, M.deck, -0.51 + i * 0.172, -0.015, 0, scene, { bevel: 0.008, uvShift: [i * 0.37, i * 0.53] });
  const OY = 0.02;
  const og = new THREE.Group();
  og.position.y = OY;
  scene.add(og);
  const low = new THREE.SphereGeometry(0.06, 48, 20, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2);
  low.scale(1, 0.3, 0.85);
  worldUV(low);
  const upp = new THREE.SphereGeometry(0.06, 48, 20, 0, Math.PI * 2, 0, Math.PI / 2);
  upp.scale(1, 0.22, 0.85);
  worldUV(upp);
  og.add(mesh(low, M.shell), mesh(low, M.nacre));
  const mantle = mesh(worldUV(new THREE.SphereGeometry(0.05, 40, 16).scale(1, 0.12, 0.8)), M.mantle);
  mantle.position.y = -0.006;
  og.add(mantle);
  const lid = new THREE.Group();
  lid.position.set(0, 0, -0.05);
  const lo = mesh(upp, M.shell), li = mesh(upp, M.nacre);
  lo.position.z = li.position.z = 0.05;
  lid.add(lo, li);
  og.add(lid);
  // Two closed oysters lying near it.
  for (const [x, z, r] of [[0.16, -0.12, 0.6], [-0.15, -0.08, 2.1]]) {
    const g = new THREE.Group();
    g.add(mesh(low, M.shell));
    const u2 = mesh(upp, M.shell);
    g.add(u2);
    g.position.set(x, 0.018, z);
    g.rotation.y = r;
    scene.add(g);
  }
  blob(scene, 0, 0, 0.18, 0.16, 0.5, 0.001);
  const P = new V3(0.012, OY + 0.006, 0.008);
  const speck = mesh(new THREE.SphereGeometry(0.0013, 12, 8), M.speck);
  scene.add(speck);
  const RL = [0.0024, 0.0035, 0.0046, 0.0057, 0.0068, 0.008];
  const wedges = RL.map((r, i) => {
    const m = mesh(new THREE.SphereGeometry(r, 40, 24, Math.PI * 0.75, Math.PI * 1.5), i % 2 ? M.layerB : M.layerA); // the open quarter faces +z (the camera)
    m.position.copy(P);
    scene.add(m);
    return m;
  });
  const pearl = mesh(new THREE.SphereGeometry(0.008, 48, 32), M.pearl);
  pearl.position.copy(P);
  scene.add(pearl);
  const tOpen0 = at(c, 0, 0.04), tOpen1 = at(c, 0, 0.3);
  const tSp0 = at(c, 0, 0.3), tSp1 = at(c, 0, 0.55);
  const tL = [at(c, 0, 0.68), at(c, 0, 0.84), at(c, 1, 0.0), at(c, 1, 0.12), at(c, 1, 0.24), at(c, 1, 0.36)];
  const tPearl = at(c, 1, 0.55);
  const keys = [
    { t: c.s(0) - 0.4, p: [0.04, 0.36, 0.5], l: [0, 0.015, 0] },
    { t: at(c, 0, 0.35), p: [0.06, 0.22, 0.32], l: [0.008, 0.018, 0.004] },
    { t: at(c, 0, 0.7), p: [0.05, 0.085, 0.13], l: [0.012, 0.026, 0.008] },
    { t: c.e(1) + 0.4, p: [0.06, 0.095, 0.16], l: [0.012, 0.025, 0.006] },
  ];
  return {
    scene,
    update(t) {
      glide(keys, t, 34);
      lid.rotation.x = -1.2 * k(t, tOpen0, tOpen1);
      const s = k(t, tSp0, tSp1);
      speck.position.set(lerp(0.06, P.x, s), lerp(OY + 0.05, P.y, s) + Math.sin(s * Math.PI) * 0.01, lerp(0.05, P.z, s));
      speck.visible = t > tSp0 - 0.05 && t < tPearl;
      wedges.forEach((m, i) => {
        const g = clamp01((t - tL[i]) / 0.3);
        m.visible = g > 0.001 && t < tPearl;
        m.scale.setScalar(Math.max(0.001, 0.7 + 0.3 * ease(g)));
        m.rotation.y = 0.2;
      });
      pearl.visible = t >= tPearl;
      pearl.rotation.y = t * 0.3;
      ui.label("par", "குட்டி ஒட்டுண்ணி", P.clone().add(new V3(0, 0.002, 0)), win(t, tSp1 - 0.1, at(c, 0, 0.75), 0.25, 0.2), "hot");
      ui.label("lay", "அடுக்கு மேல அடுக்கு", P.clone().add(new V3(0, 0.008, 0)), win(t, at(c, 0, 0.8), tPearl, 0.25, 0.2), "cool");
      ui.label("pearl", "முத்து", P.clone().add(new V3(0, 0.008, 0)), win(t, tPearl + 0.15, c.e(1) + 0.4, 0.25, 0.25), "good");
    },
  };
}

export const THUMB = {
  at: 1.6,
  y: 130,
  centerY: 400,
  lines: [
    { text: "கால்ல கல்லோட", kind: "ink", size: 96 },
    { text: "கடல்ல <em>ஏன்</em> குதிச்சாங்க?", kind: "banner", size: 90 },
    { text: "வாங்க <em>பாக்கலாம்</em>", kind: "banner", size: 72, y: 0, color: "#0b1d4a", stroke: "#030a1f", tilt: 0.025 },
  ],
};

export const SCENES = {
  hook: (c, tl) => hero(c, tl, "start"),
  sea,
  beds,
  depth,
  stone: stoneScene,
  drop,
  collect,
  up: upScene,
  pearl: pearlScene,
  name: (c, tl) => hero(c, tl, "name"),
  outro: (c, tl) => hero(c, tl, "end"),
};
