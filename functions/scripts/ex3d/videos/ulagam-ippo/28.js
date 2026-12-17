/**
 * Ulagam Ippo 28 "Delhi Iron Pillar": why the ~1,600-year-old iron pillar near the Qutb Minar has not rusted away.
 * Build-it story: the pillar (about 7 m, about 6 tonnes, Chandragupta II's time) → let's make an iron pillar
 * ourselves (forge-welded lumps) → ordinary iron in rain rusts, flakes and wastes away → but the Delhi pillar
 * didn't → its iron has a lot of phosphorus, very little sulphur → wet-dry cycles grow a thin film that
 * shields the iron → R. Balasubramaniam (IIT Kanpur): "misawite" → only about a hair's thickness in 1,600
 * years → rubbing wears it, so now a fence → loops to the hook.
 *
 * Sets: the courtyard (hook/outro, intro, why, fence) with the pillar, a fluted tower, an arch screen and a
 * colonnade; a village forge (forge); an ordinary pillar in the rain (rain); an iron lattice (atoms); a cut
 * block of iron with its surface film (film). People: Quaternius CC0.
 */
import { THREE, V3, ui, camera, W, H, clamp01, ease, lerp, k, win, fract, hash, sky, lights, dots, setDot, sprites, setSprite, glide } from "/core.js";
import { loadPeople, person, SKIN } from "/kit/people.js";
import { cross, tick, arrow, sparkles, nameTag } from "/kit/icons.js";

export async function preload() {
  await loadPeople(["Casual_Male", "Casual_Female", "Worker_Male"]);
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
const GEO = new Map();
const cached = (key, make) => {
  if (!GEO.has(key)) GEO.set(key, make());
  return GEO.get(key);
};
function canvasTex(size, draw, repeat = [1, 1]) {
  const c = document.createElement("canvas");
  c.width = c.height = size;
  draw(c.getContext("2d"), size);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(repeat[0], repeat[1]);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}
const blobs = (g, s, n, cols, rMin, rMax, seed, alpha = [0.5, 1]) => {
  for (let i = 0; i < n; i++) {
    g.globalAlpha = lerp(alpha[0], alpha[1], hash(i, seed + 4));
    g.fillStyle = cols[i % cols.length];
    const x = hash(i, seed) * s, y = hash(i, seed + 1) * s, r = lerp(rMin, rMax, hash(i, seed + 2));
    for (const dx of [-s, 0, s])
      for (const dy of [-s, 0, s]) {
        g.beginPath();
        g.ellipse(x + dx, y + dy, r, r * (0.6 + hash(i, seed + 3) * 0.6), hash(i, seed + 5) * 3, 0, 7);
        g.fill();
      }
  }
  g.globalAlpha = 1;
};
/** A 2D big number/word with a navy outline (01's counter style). */
function bigText(X, text, sub, a, y = 360) {
  if (a <= 0.003) return;
  X.save();
  X.globalAlpha = a;
  X.textAlign = "center";
  X.lineJoin = "round";
  X.font = '120px "Pop"';
  X.lineWidth = 16;
  X.strokeStyle = "#14213d";
  X.strokeText(text, 540, y);
  X.fillStyle = "#ffffff";
  X.fillText(text, 540, y);
  if (sub) {
    X.font = '64px "Head"';
    X.strokeText(sub, 540, y + 90);
    X.fillStyle = "#ffd23c";
    X.fillText(sub, 540, y + 90);
  }
  X.restore();
}

let MAT = null;
function mats() {
  if (MAT) return MAT;
  MAT = {
    iron: std(0xffffff, {
      map: canvasTex(256, (g, s) => {
        g.fillStyle = "#4b4a4c";
        g.fillRect(0, 0, s, s);
        blobs(g, s, 140, ["#3a3d44", "#5a5552", "#433f3d", "#55575e"], 6, 26, 3, [0.3, 0.7]);
      }, [3, 6]),
      roughness: 0.38,
      metalness: 0.6,
      envMapIntensity: 1.2,
    }),
    tile: std(0xffffff, {
      map: canvasTex(256, (g, s) => {
        g.fillStyle = "#c99a6a";
        g.fillRect(0, 0, s, s);
        const cols = ["#e8bd8c", "#dfb07e", "#efc898", "#e3b585"];
        for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) {
          g.fillStyle = cols[(i * 3 + j * 5) % 4];
          g.fillRect(i * 64 + 3, j * 64 + 3, 58, 58);
        }
        blobs(g, s, 120, ["#d7a676", "#f3d0a4"], 2, 6, 9, [0.2, 0.5]);
      }, [30, 30]),
      roughness: 0.85,
    }),
    red: std(0xd27a4b, { roughness: 0.75 }),
    redDark: std(0xb86238, { roughness: 0.8 }),
    cream: std(0xf1dcb8, { roughness: 0.8 }),
    stone: std(0xe5cba3, { roughness: 0.85 }),
    leaf: std(0x5fae45, { roughness: 0.8 }),
    trunk: std(0x8a6440, { roughness: 0.9 }),
    dirt: std(0xc7a172, { roughness: 1 }),
    grass: std(0x7cc65a, { roughness: 0.95 }),
    brick: std(0xc8643a, { roughness: 0.85 }),
    straw: std(0xe2c06a, { roughness: 0.95 }),
    wood: std(0x9a6a3e, { roughness: 0.85 }),
    anvil: std(0x3b3f46, { roughness: 0.35, metalness: 0.6 }),
    coal: std(0xff6a1a, { emissive: 0xff3a00, emissiveIntensity: 0.9, roughness: 0.6 }),
    rail: std(0x2b2f36, { roughness: 0.4, metalness: 0.5 }),
    rustSpots: new THREE.MeshStandardMaterial({
      map: canvasTex(256, (g, s) => {
        g.clearRect(0, 0, s, s);
        blobs(g, s, 90, ["#b5541c", "#8a3b12", "#d9772f", "#a04818"], 5, 22, 7, [0.75, 1]);
      }, [2, 5]),
      transparent: true,
      depthWrite: false,
      roughness: 0.95,
      opacity: 0,
    }),
    flake: std(0xb5541c, { roughness: 0.95, side: THREE.DoubleSide }),
    film: new THREE.MeshPhysicalMaterial({ color: 0x2a9d8f, roughness: 0.25, metalness: 0, clearcoat: 1, transparent: true, opacity: 0.85 }),
    wet: new THREE.MeshPhysicalMaterial({ color: 0x5cb8ff, roughness: 0.05, clearcoat: 1, transparent: true, opacity: 0, depthWrite: false }),
    drop: std(0x5cb8ff, { roughness: 0.1, transparent: true, opacity: 0.9 }),
    rain: new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.6, depthWrite: false }),
    fe: new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.35, metalness: 0.35 }),
    p: std(0x3cc45a, { roughness: 0.35 }),
    s: std(0xffd23c, { roughness: 0.35 }),
    hair: std(0x2a1a10, { roughness: 0.5 }),
    floor: std(0xdbe7f3, { roughness: 0.9 }),
  };
  return MAT;
}

// ───────────── the pillar (metres: ~6.1 m above the floor, 0.42 m across at the foot) ─────────────
const PB = 0.32; // pillar foot (top of the stone platform)
/** The pillar's shaft (a lathe) and its bell capital; returns { group, shaft, parts }. */
function pillar(mat) {
  const g = new THREE.Group();
  const shaftG = cached("shaft", () => new THREE.LatheGeometry([[0, 0], [0.215, 0], [0.21, 0.05], [0.2, 1.2], [0.185, 3.0], [0.168, 4.7], [0.16, 5.05], [0, 5.05]].map(([r, y]) => new THREE.Vector2(r, y)), 48));
  const shaft = mesh(shaftG, mat);
  g.add(shaft);
  const parts = [];
  const add = (geo, y, sx = 1) => {
    const m = mesh(geo, mat);
    m.position.y = y;
    m.scale.x = m.scale.z = sx;
    g.add(m);
    parts.push(m);
    return m;
  };
  add(cached("ring", () => new THREE.CylinderGeometry(0.2, 0.2, 0.07, 40)), 5.08);
  add(cached("bell", () => new THREE.LatheGeometry([[0.0, 0], [0.17, 0], [0.22, 0.05], [0.3, 0.2], [0.33, 0.32], [0.3, 0.4], [0.2, 0.43], [0, 0.43]].map(([r, y]) => new THREE.Vector2(r, y)), 40)), 5.11);
  add(cached("amal", () => new THREE.TorusGeometry(0.22, 0.07, 12, 32).rotateX(Math.PI / 2)), 5.62);
  add(cached("neck", () => new THREE.CylinderGeometry(0.19, 0.2, 0.12, 32)), 5.74);
  add(cached("plate", () => new THREE.BoxGeometry(0.56, 0.12, 0.56)), 5.86);
  add(cached("top", () => new THREE.BoxGeometry(0.34, 0.2, 0.34)), 6.02);
  return { group: g, shaft, parts };
}
/** Round tree: a trunk and a ball of leaves. */
function tree(scene, x, z, s = 1) {
  const M = mats();
  const t = mesh(cached("tTrunk", () => new THREE.CylinderGeometry(0.12, 0.18, 1.6, 8)), M.trunk);
  t.scale.setScalar(s);
  t.position.set(x, 0.8 * s, z);
  const l = mesh(cached("tLeaf", () => new THREE.IcosahedronGeometry(1.2, 1)), M.leaf);
  l.scale.setScalar(s);
  l.position.set(x, 2.3 * s, z);
  scene.add(t, l);
}
/** A pointed-arch screen wall (w × h, opening ow × oh), front at z = 0. */
function archScreen(w, h, ow, oh, d, mat) {
  const s = new THREE.Shape();
  s.moveTo(-w / 2, 0);
  s.lineTo(w / 2, 0);
  s.lineTo(w / 2, h);
  s.lineTo(-w / 2, h);
  s.lineTo(-w / 2, 0);
  const hole = new THREE.Path();
  hole.moveTo(-ow / 2, 0.01);
  hole.lineTo(ow / 2, 0.01);
  hole.lineTo(ow / 2, oh * 0.6);
  hole.quadraticCurveTo(ow / 2, oh * 0.85, 0, oh);
  hole.quadraticCurveTo(-ow / 2, oh * 0.85, -ow / 2, oh * 0.6);
  hole.lineTo(-ow / 2, 0.01);
  s.holes.push(hole);
  return mesh(new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false, curveSegments: 16 }), mat);
}
/** A fluted, storeyed sandstone tower (background landmark). */
function tower(scene, x, z) {
  const M = mats();
  const g = new THREE.Group();
  let y = 0;
  const storeys = [[9.5, 3.0, 2.55, M.red], [7.5, 2.45, 2.1, M.red], [6.0, 2.05, 1.8, M.red], [4.5, 1.75, 1.55, M.cream], [4.0, 1.5, 1.35, M.cream]];
  storeys.forEach(([h, rb, rt, m], i) => {
    const geo = new THREE.CylinderGeometry(rt, rb, h, 64, 1);
    const p = geo.attributes.position;
    for (let j = 0; j < p.count; j++) {
      const px = p.getX(j), pz = p.getZ(j), r = Math.hypot(px, pz);
      if (r < 0.01) continue;
      const a = Math.atan2(pz, px);
      const f = 1 + 0.08 * Math.max(0, Math.cos(a * 12)) ** 2;
      p.setX(j, px * f);
      p.setZ(j, pz * f);
    }
    geo.computeVertexNormals();
    const s = mesh(geo, m);
    s.position.y = y + h / 2;
    g.add(s);
    y += h;
    const b = mesh(new THREE.CylinderGeometry(rt + 0.5, rt + 0.3, 0.45, 40), M.cream);
    b.position.y = y;
    g.add(b);
    if (i < 3) {
      const band = mesh(new THREE.CylinderGeometry(rb * 0.97 + 0.12, rb * 0.97 + 0.12, 0.5, 48), M.cream, false);
      band.position.y = y - h * 0.45;
      g.add(band);
    }
  });
  const dome = mesh(new THREE.SphereGeometry(1.0, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2), M.cream);
  dome.position.y = y + 0.2;
  g.add(dome);
  g.position.set(x, 0, z);
  scene.add(g);
}

/** The courtyard: sandstone floor, the pillar on its platform, tower, arch screens, colonnade, trees, visitors. */
function site(scene, { visitors = true } = {}) {
  const M = mats();
  scene.background = sky("#3f95ee", "#ffe8cc");
  scene.fog = new THREE.Fog(0xffe8cc, 45, 130);
  lights(scene, { sun: [9, 16, 11], target: [0, 2.5, 0], color: 0xfff1dc, power: 2.8, hemi: [0xe8f4ff, 0x9a7f60, 0.75], box: 10, env: 0.6 });
  const floor = mesh(new THREE.PlaneGeometry(120, 120), M.tile, false);
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  scene.add(floor);
  const p1 = mesh(new THREE.BoxGeometry(2.6, 0.18, 2.6), M.stone);
  p1.position.y = 0.09;
  const p2 = mesh(new THREE.BoxGeometry(1.9, 0.14, 1.9), M.stone);
  p2.position.y = 0.25;
  scene.add(p1, p2);
  const pl = pillar(M.iron);
  pl.group.position.y = PB;
  scene.add(pl.group);
  tower(scene, -6, -36);
  const a1 = archScreen(10, 13, 4.6, 10, 1.4, M.red);
  a1.position.set(10, 0, -19);
  a1.rotation.y = -0.3;
  const a2 = archScreen(6, 9, 2.6, 6.5, 1.2, M.redDark);
  a2.position.set(16.5, 0, -15.5);
  a2.rotation.y = -0.45;
  scene.add(a1, a2);
  for (let i = 0; i < 11; i++) {
    const col = mesh(cached("col", () => new THREE.BoxGeometry(0.5, 3.6, 0.5)), M.stone);
    col.position.set(-11 + i * 1.9, 1.8, -10);
    scene.add(col);
  }
  const lintel = mesh(new THREE.BoxGeometry(20, 0.4, 0.8), M.stone);
  lintel.position.set(-1.5, 3.8, -10);
  scene.add(lintel);
  for (const [x, z, s] of [[-9, -5, 1.1], [-15, -14, 1.3], [7, -6, 1.0], [14, -4, 1.2], [-13, 2, 1.0]]) tree(scene, x, z, s);
  const ppl = [];
  if (visitors) {
    const a = person("Casual_Female", { height: 1.6, colors: { Skin: SKIN.wheat, Shirt: 0xe2456a, Pants: 0x24324f, Hair: 0x1a1210 } });
    a.group.position.set(2.1, 0, 2.4);
    a.group.rotation.y = -2.4;
    const b = person("Casual_Male", { height: 1.72, colors: { Skin: SKIN.brown, Shirt: 0x2b8cd6, Pants: 0x3a3a3a, Hair: 0x1a1210 } });
    b.group.position.set(-2.5, 0, 1.6);
    b.group.rotation.y = 2.1;
    scene.add(a.group, b.group);
    ppl.push(a, b);
  }
  return { pillar: pl, people: ppl };
}
const TOP = PB + 6.12; // pillar top

// ───────────── 1 + 16. Hook and outro: looking up the pillar, then the whole of it ─────────────
function hero(c, tl, mode) {
  const scene = new THREE.Scene();
  const S = site(scene);
  const t0 = mode === "end" ? c.s(0) - 0.35 : 0;
  const keys = [{ t: t0, p: [2.0, 0.9, 5.2], l: [0, 3.8, 0] }, { t: c.e(0) + 0.3, p: [4.6, 2.4, 13.6], l: [0, 2.75, 0] }];
  return {
    scene,
    update(t) {
      glide(keys, t, 42);
      S.people.forEach((p, i) => p.pose("Idle", t + i));
      const a = win(t, at(c, 0, 0.6), c.e(0) + 0.8, 0.25, 0.3);
      ui.label("age", "1,600 வருஷம்", new V3(0, 4.2, 0.2), a, "good");
      ui.draw.push((X, tt) => {
        const p = screen(new V3(0, 2.6, 0.2));
        sparkles(X, p.x, p.y, 200, win(t, c.s(0) + 0.1, c.e(0) + 0.8, 0.2, 0.3), tt, 9, 5);
        tick(X, 540, 300, 110, a);
      });
    },
  };
}

// ───────────── 2–3. Where it stands, how big, how old ─────────────
function intro(c) {
  const scene = new THREE.Scene();
  const S = site(scene);
  const keys = [
    { t: c.s(0) - 0.4, p: [3.0, 1.7, 16.5], l: [-1.2, 5.0, -8.0] },
    { t: at(c, 0, 0.5), p: [5.6, 2.2, 15.0], l: [0, 3.2, 0] },
    { t: c.e(0), p: [5.0, 2.4, 14.4], l: [0, 2.8, 0] },
    { t: at(c, 1, 0.5), p: [2.6, 2.3, 7.8], l: [0, 2.5, 0] },
    { t: c.e(1) + 0.5, p: [-2.2, 2.4, 7.6], l: [0, 2.5, 0] },
  ];
  const tH = at(c, 0, 0.55), tW = at(c, 0, 0.85);
  return {
    scene,
    update(t) {
      glide(keys, t, 40);
      S.people.forEach((p, i) => p.pose("Idle", t + i));
      ui.label("tower", "குதுப் மினார்", new V3(-6, 22, -36), win(t, at(c, 0, 0.15), at(c, 0, 0.5), 0.25, 0.2), "cool");
      // Height: an arrow up the pillar's side with "7 மீ"; weight: a tag at the foot.
      const ha = win(t, tH, c.e(0) + 0.2, 0.25, 0.2);
      if (ha > 0.003)
        ui.draw.push((X) => {
          const b = screen(new V3(0.75, PB, 0)), tp = screen(new V3(0.75, TOP, 0));
          const len = Math.hypot(tp.x - b.x, tp.y - b.y);
          const ang = Math.atan2(tp.y - b.y, tp.x - b.x);
          arrow(X, b.x, b.y, ang, len * ease(ha), ha, "#ff9f1c", 22);
          arrow(X, tp.x, tp.y, ang + Math.PI, len * 0.12, ha, "#ff9f1c", 22);
          X.save();
          X.globalAlpha = ha;
          X.font = '84px "Pop"';
          X.textAlign = "left";
          X.lineWidth = 12;
          X.lineJoin = "round";
          X.strokeStyle = "#14213d";
          X.strokeText("7 m", b.x + 40, (b.y + tp.y) / 2);
          X.fillStyle = "#ffffff";
          X.fillText("7 m", b.x + 40, (b.y + tp.y) / 2);
          X.restore();
        });
      ui.label("wt", "6 டன் எடை", new V3(-0.3, 0.9, 0.3), win(t, tW, c.e(0) + 0.3, 0.2, 0.2), "hot");
      // Line 3: the years counter and the inscription on the shaft.
      const yrs = Math.round(ease(clamp01((t - at(c, 1, 0.25)) / (at(c, 1, 0.7) - at(c, 1, 0.25)))) * 1600);
      ui.draw.push((X, tt) => {
        bigText(X, yrs.toLocaleString("en-US"), "வருஷம் முன்னாடி", win(t, at(c, 1, 0.2), c.e(1) + 0.3, 0.25, 0.25));
        const ia = win(t, at(c, 1, 0.72), c.e(1) + 0.4, 0.2, 0.2);
        if (ia > 0.003) {
          const p = screen(new V3(0, 2.25, 0.2));
          X.save();
          X.globalAlpha = ia;
          X.lineWidth = 10;
          X.strokeStyle = "#ffd23c";
          X.setLineDash([22, 14]);
          X.beginPath();
          X.roundRect(p.x - 110, p.y - 90, 220, 180, 30);
          X.stroke();
          X.restore();
          sparkles(X, p.x, p.y, 120, ia, tt, 6, 4);
        }
      });
      ui.label("ins", "சந்திரகுப்தர் கல்வெட்டு", new V3(0, 2.75, 0.2), win(t, at(c, 1, 0.75), c.e(1) + 0.4, 0.25, 0.2), "good");
    },
  };
}

// ───────────── 4–5. A village forge: hot lumps hammered together into a pillar ─────────────
const TS = 0.55; // toy pillar: the real shape, squashed in height (about 3.4 m)
function forge(c) {
  const M = mats();
  const scene = new THREE.Scene();
  scene.background = sky("#4a9cf0", "#ffe8cc");
  lights(scene, { sun: [4, 7, 5], target: [0.3, 1, 0], color: 0xfff1dc, power: 2.6, hemi: [0xe8f4ff, 0x9a7f60, 0.8], box: 4, env: 0.55 });
  const ground = mesh(new THREE.PlaneGeometry(60, 60), M.grass, false);
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  scene.add(ground);
  const pad = mesh(new THREE.BoxGeometry(5.2, 0.06, 4.2), M.dirt);
  pad.position.y = 0.03;
  scene.add(pad);
  // Thatched shelter.
  for (const [x, z] of [[-2.3, -1.8], [2.3, -1.8], [-2.3, 1.8], [2.3, 1.8]]) {
    const p = mesh(cached("post", () => new THREE.CylinderGeometry(0.07, 0.08, 3.4, 8)), M.wood);
    p.position.set(x, 1.7, z);
    scene.add(p);
  }
  const roof = mesh(new THREE.ConeGeometry(3.9, 1.3, 4), M.straw);
  roof.rotation.y = Math.PI / 4;
  roof.scale.z = 0.8;
  roof.position.y = 4.0;
  scene.add(roof);
  for (const [x, z, s] of [[-6, -6, 1.1], [6.5, -7, 1.3], [-9, 1, 1.0], [9, -2, 1.1]]) tree(scene, x, z, s);
  // Hearth with glowing coals, lumps waiting on it.
  const hearth = mesh(new THREE.BoxGeometry(1.1, 0.75, 0.9), M.brick);
  hearth.position.set(-1.45, 0.375, -0.7);
  scene.add(hearth);
  const coals = dots(scene, 26, M.coal, 0.08, 10);
  for (let i = 0; i < 26; i++) setDot(coals, i, -1.45 + (hash(i, 1) - 0.5) * 0.9, 0.78, -0.7 + (hash(i, 2) - 0.5) * 0.7, 0.7 + hash(i, 3) * 0.6);
  coals.instanceMatrix.needsUpdate = true;
  const anvil = new THREE.Group();
  anvil.add(Object.assign(mesh(new THREE.BoxGeometry(0.3, 0.5, 0.3), M.anvil), {}));
  const atop = mesh(new THREE.BoxGeometry(0.62, 0.16, 0.28), M.anvil);
  atop.position.y = 0.33;
  const horn = mesh(new THREE.ConeGeometry(0.1, 0.3, 12), M.anvil);
  horn.rotation.z = Math.PI / 2;
  horn.position.set(0.45, 0.33, 0);
  anvil.add(atop, horn);
  anvil.children[0].position.y = 0.25;
  anvil.position.set(-0.3, 0, 0.75);
  scene.add(anvil);
  // The lumps (8 discs) and the finished toy pillar.
  const N = 8, LH = (5.05 * TS) / N;
  const SX = 0.95, SZ = 0.1;
  const lumps = [];
  for (let i = 0; i < N; i++) {
    const m = std(0xff7a1a, { emissive: 0xff4a00, emissiveIntensity: 0.9, roughness: 0.5, metalness: 0.2 });
    const l = mesh(cached("lump", () => new THREE.CylinderGeometry(0.19, 0.2, 1, 24)), m);
    l.scale.y = LH * 0.96;
    l.userData = { m, from: new V3(-1.45 + (hash(i, 7) - 0.5) * 0.6, 0.86, -0.7 + (hash(i, 8) - 0.5) * 0.4), to: new V3(SX, 0.06 + LH * (i + 0.5), SZ) };
    scene.add(l);
    lumps.push(l);
  }
  const done = pillar(std(0x8a8f96, { roughness: 0.4, metalness: 0.55 }));
  done.group.scale.set(1, TS, 1);
  done.group.position.set(SX, 0.06, SZ);
  scene.add(done.group);
  const smith = person("Worker_Male", { height: 1.7, colors: { Skin: SKIN.brown, Shirt: 0xffffff, Pants: 0x8a5a2b, Vest: 0xd9485f, Hat: 0xffffff } });
  smith.group.position.set(0.25, 0.06, 0.2);
  smith.group.rotation.y = Math.PI / 2;
  scene.add(smith.group);
  const hammer = new THREE.Group();
  const hh = mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.5, 8), M.wood);
  hh.position.y = 0.25;
  const hd = mesh(new THREE.BoxGeometry(0.2, 0.1, 0.1), M.anvil);
  hd.position.y = 0.5;
  hammer.add(hh, hd);
  scene.add(hammer);
  const sparks = sprites(scene, 10, { color: 0xffc040, blending: THREE.AdditiveBlending });
  const heat = new THREE.Color(0xff7a1a), cold = new THREE.Color(0x8a8f96);
  const tL0 = at(c, 1, 0.06), tL1 = at(c, 1, 0.66), tCool0 = at(c, 1, 0.68), tCool1 = at(c, 1, 0.86);
  const lt = (i) => tL0 + (i / N) * (tL1 - tL0);
  const keys = [
    { t: c.s(0) - 0.4, p: [1.0, 2.1, 6.4], l: [-0.6, 1.0, -0.2] },
    { t: c.e(0), p: [2.0, 1.9, 5.6], l: [0.0, 1.1, 0] },
    { t: c.e(1) + 0.5, p: [4.0, 2.4, 7.2], l: [0.6, 1.75, 0] },
  ];
  const up = new V3(0, 1, 0);
  return {
    scene,
    update(t) {
      glide(keys, t, 40);
      // Hammer blows while the lumps arrive.
      const pd = smith.duration("Punch") || 1;
      const hitting = t > tL0 && t < tL1 + 0.3;
      if (hitting) smith.blend([["Punch", ((t - tL0) * 1.4) % pd, 1]]);
      else smith.pose("Idle", t);
      scene.updateMatrixWorld(true);
      const fist = smith.bones(/^Fist\.?R$/)[0], low = smith.bones(/^LowerArm\.?R$/)[0];
      if (fist && low) {
        hammer.position.copy(fist.p);
        hammer.quaternion.setFromUnitVectors(up, fist.p.clone().sub(low.p).normalize());
      }
      const cool = k(t, tCool0, tCool1);
      lumps.forEach((l, i) => {
        const u = clamp01((t - lt(i)) / 0.45);
        const { from, to, m } = l.userData;
        l.position.lerpVectors(from, to, ease(u));
        l.position.y += Math.sin(u * Math.PI) * 0.8;
        m.color.copy(heat).lerp(cold, cool);
        m.emissiveIntensity = 0.9 * (1 - cool) * (0.8 + 0.2 * Math.sin(t * 9 + i));
        l.visible = t > c.s(0) + 0.2 && cool < 0.98 && (t > at(c, 0, 0.55) || i < 0);
      });
      // Line 4 shows the lumps heating on the hearth (they pop in), then they fly over in line 5.
      const pop = k(t, at(c, 0, 0.55), at(c, 0, 0.8));
      lumps.forEach((l, i) => {
        if (t < tL0) {
          l.visible = pop > 0.01;
          l.position.copy(l.userData.from).add(new V3(0, (i % 3) * 0.12, 0));
          l.scale.set(pop, LH * 0.96 * pop, pop);
        } else l.scale.set(1, LH * 0.96, 1);
      });
      done.group.visible = cool > 0.95;
      // Sparks at each blow.
      sparks.forEach((s, i) => {
        const tb = lt(Math.floor(i / 2) * 2);
        const u = (t - tb - 0.4) / 0.5;
        const ok = u > 0 && u < 1 && t < tL1 + 0.5;
        setSprite(s, SX + Math.cos(i * 2.3) * u * 0.6, 0.6 + Math.floor(i / 2) * 0.3 + Math.sin(i * 1.7) * u * 0.4, SZ + 0.25, 0.12, ok ? 1 - u : 0);
      });
      ui.label("lump", "இரும்பு கட்டி", new V3(-1.45, 1.2, -0.7), win(t, at(c, 0, 0.6), c.e(0) + 0.3, 0.25, 0.2), "hot");
      ui.label("ready", "தூண் ரெடி!", new V3(SX, 0.06 + 6.12 * TS + 0.15, SZ), win(t, at(c, 1, 0.88), c.e(1) + 0.4, 0.2, 0.2), "good");
      ui.draw.push((X, tt) => {
        tick(X, 540, 330, 120, win(t, at(c, 1, 0.88), c.e(1) + 0.4, 0.15, 0.2));
        const p = screen(new V3(SX, 1.8, SZ));
        sparkles(X, p.x, p.y, 200, win(t, tCool1 - 0.1, c.e(1) + 0.4, 0.15, 0.3), tt, 8, 6);
      });
    },
  };
}

// ───────────── 6–8. Our ordinary pillar in the rain: rust, flakes, wasting away ─────────────
function rain(c) {
  const M = mats();
  const scene = new THREE.Scene();
  scene.background = sky("#7fa8d6", "#e2ecf5");
  lights(scene, { sun: [3, 8, 5], target: [0, 1.5, 0], color: 0xffffff, power: 2.0, hemi: [0xe8f0ff, 0x7a8090, 0.95], box: 4, env: 0.6 });
  const ground = mesh(new THREE.PlaneGeometry(60, 60), M.grass, false);
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  scene.add(ground);
  const pad = mesh(new THREE.CylinderGeometry(1.2, 1.3, 0.12, 40), M.stone);
  pad.position.y = 0.06;
  scene.add(pad);
  for (const [x, z, s] of [[-5, -6, 1.1], [5.5, -7, 1.3], [-8, -1, 1.0], [8, -3, 1.1], [-2.5, -11, 1.2]]) tree(scene, x, z, s);
  // Clouds overhead.
  for (let i = 0; i < 6; i++) {
    const cl = mesh(cached("cl", () => new THREE.SphereGeometry(1, 16, 12)), std(0xf2f4f8, { roughness: 1 }), false);
    cl.scale.set(2.2 + hash(i, 2) * 1.5, 0.9, 1.6);
    cl.position.set(-5 + i * 2.2, 7.5 + hash(i, 3) * 0.8, -4 - hash(i, 4) * 3);
    scene.add(cl);
  }
  const ironM = std(0x8a8f96, { roughness: 0.4, metalness: 0.55 });
  const pl = pillar(ironM);
  pl.group.scale.set(1, TS, 1);
  pl.group.position.y = 0.12;
  scene.add(pl.group);
  const spots = mesh(pl.shaft.geometry, M.rustSpots, false);
  spots.scale.set(1.025, 1.0, 1.025);
  pl.group.add(spots);
  // Rain streaks and splashes.
  const drops = new THREE.InstancedMesh(cached("rainG", () => new THREE.BoxGeometry(0.012, 0.32, 0.012)), M.rain, 260);
  drops.frustumCulled = false;
  scene.add(drops);
  const splash = sprites(scene, 16, { color: 0xdff1ff });
  // Flakes falling off and lying round the foot.
  const flakes = new THREE.InstancedMesh(cached("flake", () => new THREE.BoxGeometry(0.07, 0.008, 0.05)), M.flake, 90);
  flakes.frustumCulled = false;
  scene.add(flakes);
  const grey = new THREE.Color(0x8a8f96), rust = new THREE.Color(0xa9521f);
  const tRain = at(c, 0, 0.3);
  const tS0 = at(c, 1, 0.2), tS1 = at(c, 1, 0.75);
  const tF0 = at(c, 2, 0.15), tF1 = at(c, 2, 0.85), tThin0 = at(c, 2, 0.3), tThin1 = at(c, 2, 0.88);
  const keys = [
    { t: c.s(0) - 0.4, p: [3.6, 2.4, 8.8], l: [0, 1.8, 0] },
    { t: c.e(0), p: [2.6, 2.1, 7.2], l: [0, 1.7, 0] },
    { t: c.e(1), p: [1.6, 2.0, 5.4], l: [0, 1.7, 0] },
    { t: c.e(2) + 0.5, p: [-2.0, 1.8, 5.6], l: [0, 1.5, 0] },
  ];
  return {
    scene,
    update(t) {
      glide(keys, t, 40);
      const rr = k(t, c.s(0) + 0.2, tRain + 0.4);
      const e = new THREE.Euler();
      for (let i = 0; i < 260; i++) {
        const on = hash(i, 9) < rr;
        const u = fract(t * (1.6 + hash(i, 3) * 0.6) + hash(i, 4));
        const x = (hash(i, 1) - 0.5) * 9, z = (hash(i, 2) - 0.5) * 7;
        if (!on) setDot(drops, i, 0, -99, 0, 0.0001);
        else setDot(drops, i, x, 7 - u * 7.2, z, 1, 1, 1, e);
      }
      drops.instanceMatrix.needsUpdate = true;
      splash.forEach((s, i) => {
        const u = fract(t * 1.3 + hash(i, 5));
        setSprite(s, (hash(i + Math.floor(t * 1.3 + hash(i, 5)), 6) - 0.5) * 4, 0.14 + u * 0.08, (hash(i + Math.floor(t * 1.3 + hash(i, 5)), 7) - 0.5) * 3, 0.1 + u * 0.15, rr * 0.7 * (1 - u));
      });
      ironM.roughness = lerp(0.4, 0.15, rr);
      // Line 7: rust spots; line 8: a full rusty coat.
      const sp = k(t, tS0, tS1), coat = k(t, tF0 - 0.2, tF0 + 1.0);
      M.rustSpots.opacity = sp;
      spots.visible = sp > 0.01;
      ironM.color.copy(grey).lerp(rust, Math.max(sp * 0.25, coat));
      ironM.metalness = lerp(0.55, 0.05, Math.max(sp * 0.5, coat));
      ironM.roughness = lerp(ironM.roughness, 0.9, Math.max(sp * 0.5, coat));
      // Line 8: flakes fall, the shaft thins.
      const thin = k(t, tThin0, tThin1);
      pl.group.scale.set(1 - 0.32 * thin, TS, 1 - 0.32 * thin);
      for (let i = 0; i < 90; i++) {
        const t0 = lerp(tF0, tF1, hash(i, 1));
        const u = clamp01((t - t0) / 0.7);
        if (t < t0) {
          setDot(flakes, i, 0, -99, 0, 0.0001);
          continue;
        }
        const a = hash(i, 2) * Math.PI * 2, h = 0.3 + hash(i, 3) * 2.4;
        const r0 = 0.19, r1 = 0.35 + hash(i, 4) * 0.7;
        const r = lerp(r0, r1, u);
        e.set(u * 4 * hash(i, 5), a, u * 3);
        setDot(flakes, i, Math.cos(a) * r, lerp(h, 0.13, u * u), Math.sin(a) * r, 1, 1, 1, e);
      }
      flakes.instanceMatrix.needsUpdate = true;
      ui.label("rust", "துரு", new V3(0.2, 1.9, 0.2), win(t, at(c, 1, 0.72), c.e(1) + 0.3, 0.2, 0.2), "hot");
      ui.label("thin", "தேஞ்சு போகுது", new V3(0.2, 1.6, 0.2), win(t, at(c, 2, 0.45), c.e(2) + 0.4, 0.25, 0.2), "hot");
      ui.draw.push((X) => cross(X, 540, 360, 150, win(t, at(c, 2, 0.86), c.e(2) + 0.4, 0.15, 0.2)));
    },
  };
}

// ───────────── 9. But the Delhi pillar did not. Why? ─────────────
function why(c) {
  const scene = new THREE.Scene();
  const S = site(scene);
  const keys = [{ t: c.s(0) - 0.4, p: [-4.4, 1.8, 11.0], l: [0, 2.9, 0] }, { t: c.e(0) + 0.5, p: [-2.6, 2.2, 10.0], l: [0, 3.0, 0] }];
  return {
    scene,
    update(t) {
      glide(keys, t, 42);
      S.people.forEach((p, i) => p.pose("Idle", t + i));
      ui.label("ok", "டெல்லி தூண்: பளபள", new V3(0, 3.6, 0.2), win(t, c.s(0) + 0.3, c.e(0) + 0.4, 0.25, 0.2), "good");
      const qa = win(t, at(c, 0, 0.68), c.e(0) + 0.4, 0.15, 0.2);
      ui.draw.push((X, tt) => {
        const p = screen(new V3(0, 2.4, 0.2));
        sparkles(X, p.x, p.y, 160, win(t, c.s(0), c.e(0) + 0.4, 0.2, 0.2), tt, 7, 11);
        if (qa > 0.003) {
          X.save();
          X.globalAlpha = Math.min(1, qa * 1.5);
          X.translate(790, 520);
          const s = 0.7 + 0.3 * Math.min(1, qa * 1.4);
          X.scale(s, s);
          X.font = '220px "Pop"';
          X.textAlign = "center";
          X.textBaseline = "middle";
          X.lineWidth = 22;
          X.lineJoin = "round";
          X.strokeStyle = "#14213d";
          X.strokeText("?", 0, 0);
          X.fillStyle = "#ffd23c";
          X.fillText("?", 0, 0);
          X.restore();
        }
      });
    },
  };
}

// ───────────── 10. Inside the iron: lots of phosphorus, very little sulphur ─────────────
function atoms(c) {
  const M = mats();
  const scene = new THREE.Scene();
  scene.background = sky("#bfe0ff", "#eef7ff");
  lights(scene, { sun: [-2, 4, 5], target: [0, 0, 0], color: 0xffffff, power: 1.9, hemi: [0xffffff, 0x8a93a6, 0.85], box: 3.5, env: 0.5 });
  const NX = 8, NY = 11, NZ = 2, SP = 0.48;
  const pos = [];
  for (let z = 0; z < NZ; z++) for (let y = 0; y < NY; y++) for (let x = 0; x < NX; x++) pos.push(new V3((x - (NX - 1) / 2) * SP + (y % 2) * SP * 0.5 - SP * 0.25, (y - (NY - 1) / 2) * SP * 0.87, -z * SP * 0.8));
  const pIdx = [12, 21, 30, 37, 44, 53, 60, 66, 75, 83].map((i) => i % (NX * NY));
  const sIdx = [26, 70];
  const fe = new THREE.InstancedMesh(cached("atom", () => new THREE.SphereGeometry(0.2, 20, 14)), M.fe, pos.length);
  fe.castShadow = fe.receiveShadow = true;
  pos.forEach((p, i) => {
    const skip = pIdx.includes(i) || sIdx.includes(i);
    setDot(fe, i, p.x, p.y, p.z, skip ? 0.0001 : 1);
    fe.setColorAt(i, new THREE.Color(z(i) ? 0x7d8794 : 0xa3adb8));
  });
  function z(i) {
    return i >= NX * NY;
  }
  scene.add(fe);
  const P = pIdx.map((i) => {
    const m = mesh(cached("atomP", () => new THREE.SphereGeometry(0.22, 20, 14)), M.p);
    m.position.copy(pos[i]);
    scene.add(m);
    return m;
  });
  const Sx = sIdx.map((i) => {
    const m = mesh(cached("atomS", () => new THREE.SphereGeometry(0.22, 20, 14)), M.s);
    m.position.copy(pos[i]);
    scene.add(m);
    return m;
  });
  const tP = at(c, 0, 0.28), tS = at(c, 0, 0.62);
  const keys = [{ t: c.s(0) - 0.4, p: [1.2, 0.8, 6.6], l: [0, 0, 0] }, { t: c.e(0) + 0.5, p: [-1.6, 0.3, 6.2], l: [0, -0.1, 0] }];
  return {
    scene,
    update(t) {
      glide(keys, t, 40);
      const pp = k(t, tP, tP + 0.5);
      P.forEach((m, i) => {
        const b = 1 + 0.35 * Math.sin(clamp01((t - tP - i * 0.03) / 0.5) * Math.PI);
        m.scale.setScalar(Math.max(0.001, pp * b));
        m.position.z = pos[pIdx[i]].z + 0.03 * Math.sin(t * 3 + i);
      });
      const sg = 1 - 0.65 * k(t, tS, tS + 0.6);
      Sx.forEach((m, i) => m.scale.setScalar(Math.max(0.001, k(t, c.s(0), c.s(0) + 0.3) * sg)));
      ui.label("fe", "இரும்பு", pos[NX * 6 + 2].clone().add(new V3(0, 0.15, 0.2)), win(t, c.s(0) + 0.1, c.e(0) + 0.4, 0.25, 0.2), "cool");
      ui.label("p", "பாஸ்பரஸ் நிறைய", P[3].position.clone().add(new V3(0, 0.15, 0.2)), win(t, tP + 0.2, c.e(0) + 0.4, 0.25, 0.2), "good");
      ui.label("s", "சல்ஃபர் கம்மி", Sx[1].position.clone().add(new V3(0, 0.15, 0.2)), win(t, tS, c.e(0) + 0.4, 0.25, 0.2), "hot");
      ui.draw.push((X, tt) => {
        for (const m of P) {
          const p = screen(m.position);
          sparkles(X, p.x, p.y, 40, win(t, tP, tP + 1.0, 0.1, 0.4), tt, 3, 7);
        }
      });
    },
  };
}

// ───────────── 11–14. The cut block: wet-dry cycles grow a thin film, drops bounce off, its name ─────────────
function film(c) {
  const M = mats();
  const scene = new THREE.Scene();
  scene.background = sky("#bfe0ff", "#fff3e0");
  lights(scene, { sun: [2.5, 5, 4], target: [0, -0.4, 0], color: 0xffffff, power: 2.1, hemi: [0xffffff, 0x8a93a6, 0.8], box: 3.5, env: 0.6 });
  const floor = mesh(new THREE.PlaneGeometry(40, 40), M.floor, false);
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -1.2;
  floor.receiveShadow = true;
  scene.add(floor);
  const BW = 3.0, BD = 1.6;
  const block = mesh(new THREE.BoxGeometry(BW, 1.2, BD), M.iron);
  block.position.y = -0.6;
  scene.add(block);
  const wet = mesh(new THREE.BoxGeometry(BW - 0.1, 0.03, BD - 0.1), M.wet, false);
  scene.add(wet);
  const filmM = mesh(new THREE.BoxGeometry(BW, 1, BD), M.film, false);
  scene.add(filmM);
  const drops = new THREE.InstancedMesh(cached("dropG", () => new THREE.SphereGeometry(0.07, 14, 10)), M.drop, 36);
  drops.frustumCulled = false;
  scene.add(drops);
  // The scientist (line 13) and a hair (line 14).
  const sci = person("Casual_Male", { height: 1.75, colors: { Skin: SKIN.wheat, Shirt: 0xffffff, Pants: 0x2b3a55, Hair: 0x1a1210 } });
  sci.group.position.set(0.95, -1.2, -1.25);
  sci.group.rotation.y = -0.25;
  scene.add(sci.group);
  const TH = 0.07; // film thickness on screen (a hair's width)
  const hairCurve = new THREE.CatmullRomCurve3([new V3(-1.6, 0, 0.62), new V3(-0.6, 0, 0.52), new V3(0.4, 0, 0.66), new V3(1.4, 0, 0.56)]);
  const hair = mesh(new THREE.TubeGeometry(hairCurve, 60, TH / 2, 10, false), M.hair);
  scene.add(hair);
  const cyc = [[at(c, 0, 0.08), at(c, 0, 0.3)], [at(c, 0, 0.4), at(c, 0, 0.62)]]; // two wet → dry cycles
  const tBounce = at(c, 1, 0.3);
  const keys = [
    { t: c.s(0) - 0.4, p: [1.6, 3.3, 10.4], l: [0, -0.35, 0] },
    { t: c.e(0), p: [1.1, 2.7, 9.8], l: [0, -0.3, 0] },
    { t: c.e(1), p: [-0.9, 2.5, 9.8], l: [0, -0.25, 0] },
    { t: c.e(2), p: [0.9, 2.0, 10.0], l: [0.2, -0.1, 0] },
    { t: c.e(3) + 0.5, p: [-1.2, 1.0, 5.0], l: [-0.4, -0.15, 0.4] },
  ];
  return {
    scene,
    update(t) {
      glide(keys, t, 40);
      // Film thickness grows a step with each dry spell (line 11), then stays.
      const grow = 0.5 * k(t, cyc[0][1], cyc[0][1] + 0.5) + 0.5 * k(t, cyc[1][1], cyc[1][1] + 0.5);
      const th = Math.max(0.0005, TH * grow);
      filmM.scale.y = th;
      filmM.position.y = th / 2;
      filmM.visible = grow > 0.01;
      // Water sheet: wet during a cycle, then it dries.
      let wa = 0;
      for (const [a, b] of cyc) wa = Math.max(wa, win(t, a + 0.3, b, 0.25, 0.35));
      M.wet.opacity = 0.6 * wa;
      wet.visible = wa > 0.01;
      wet.position.y = th + 0.02;
      // Drops: rain in the cycles (line 11) and again in line 12, where they bounce off.
      const e = new THREE.Euler();
      for (let i = 0; i < 36; i++) {
        const x = (hash(i, 1) - 0.5) * (BW - 0.4), zz = (hash(i, 2) - 0.5) * (BD - 0.4);
        let tStart = -1;
        if (i < 24) tStart = cyc[i % 2][0] + hash(i, 3) * 0.5;
        else tStart = tBounce + hash(i, 3) * 1.2;
        const u = (t - tStart) / 0.45;
        if (u < 0 || u > 2) {
          setDot(drops, i, 0, -99, 0, 0.0001);
          continue;
        }
        let y;
        if (u <= 1) y = lerp(2.6, th + 0.06, u * u);
        else y = i >= 24 ? th + 0.06 + Math.sin((u - 1) * Math.PI) * 0.6 : -99;
        const xo = i >= 24 && u > 1 ? (u - 1) * (hash(i, 4) - 0.5) * 1.2 : 0;
        setDot(drops, i, x + xo, y, zz, 1, u <= 1 ? 1.35 : 1, 1, e);
      }
      drops.instanceMatrix.needsUpdate = true;
      // The scientist appears for line 13.
      const sa = k(t, at(c, 2, 0.05), at(c, 2, 0.25));
      sci.group.visible = sa > 0.01 && t < c.e(2) + 0.3;
      sci.group.scale.setScalar(Math.max(0.001, sa) * 1.4); // a big "teacher" behind the block
      sci.pose("Idle", t);
      // The hair slides in for line 14.
      const hs = k(t, at(c, 3, 0.25), at(c, 3, 0.55));
      hair.visible = hs > 0.01;
      hair.position.set((1 - hs) * 3.5, th + TH / 2, 0);
      // Labels and icons.
      ui.label("film", "மெல்லிய படலம்", new V3(-0.9, th, 0.6), win(t, at(c, 0, 0.78), c.e(0) + 0.3, 0.25, 0.2), "cool");
      ui.label("shield", "கவசம்", new V3(0.6, th + 0.05, 0.4), win(t, at(c, 1, 0.82), c.e(1) + 0.3, 0.25, 0.2), "good");
      ui.label("iit", "IIT கான்பூர்", new V3(0.95, 1.35, -1.25), win(t, at(c, 2, 0.18), at(c, 2, 0.7), 0.25, 0.2), "cool");
      ui.label("hair", "தலைமுடி அளவு", new V3(-0.6, th + 0.1, 0.55), win(t, at(c, 3, 0.58), c.e(3) + 0.4, 0.25, 0.2), "hot");
      ui.draw.push((X, tt) => {
        // Sun while it dries.
        let da = 0;
        for (const [, b] of cyc) da = Math.max(da, win(t, b - 0.05, b + 0.55, 0.15, 0.2));
        if (da > 0.003) {
          X.save();
          X.globalAlpha = da;
          X.translate(820, 330);
          X.fillStyle = "#ffc83a";
          X.strokeStyle = "#ffc83a";
          X.lineWidth = 12;
          X.lineCap = "round";
          for (let i = 0; i < 10; i++) {
            const a = (i / 10) * Math.PI * 2 + tt;
            X.beginPath();
            X.moveTo(Math.cos(a) * 70, Math.sin(a) * 70);
            X.lineTo(Math.cos(a) * 100, Math.sin(a) * 100);
            X.stroke();
          }
          X.beginPath();
          X.arc(0, 0, 55, 0, 7);
          X.fill();
          X.restore();
        }
        // Line 12: drops bounce off: arrows down, blocked.
        const ba = win(t, at(c, 1, 0.45), c.e(1) + 0.3, 0.2, 0.2);
        if (ba > 0.003) {
          for (const x of [-0.9, 0.2, 1.1]) {
            const p = screen(new V3(x, th + 0.9, 0.2));
            arrow(X, p.x, p.y - 80, Math.PI / 2, 120, ba, "#2f93e6", 24);
          }
        }
        tick(X, 540, 330, 120, win(t, at(c, 1, 0.85), c.e(1) + 0.3, 0.15, 0.2));
        const p = screen(new V3(0, th, 0.5));
        sparkles(X, p.x, p.y, 260, win(t, at(c, 2, 0.78), c.e(2) + 0.3, 0.15, 0.3), tt, 9, 12);
        nameTag(X, "மிசாவைட்", 540, 1250, win(t, at(c, 2, 0.8), c.e(2) + 0.3, 0.2, 0.2), { font: '92px "Head"' });
        bigText(X, "1,600", "வருஷம்", win(t, c.s(3), c.e(3) + 0.3, 0.25, 0.25));
      });
    },
  };
}

// ───────────── 15. Rubbing wears the film off, so now a fence ─────────────
function fence(c) {
  const M = mats();
  const scene = new THREE.Scene();
  const S = site(scene);
  const R = 1.75, NP = 20;
  const posts = [];
  for (let i = 0; i < NP; i++) {
    const a = (i / NP) * Math.PI * 2;
    const p = mesh(cached("fpost", () => new THREE.CylinderGeometry(0.025, 0.025, 1.1, 8).translate(0, 0.55, 0)), M.rail);
    p.position.set(Math.cos(a) * R, 0, Math.sin(a) * R);
    scene.add(p);
    posts.push(p);
  }
  const rails = [0.5, 1.05].map((y) => {
    const r = mesh(cached("frail", () => new THREE.TorusGeometry(R, 0.022, 8, 64).rotateX(Math.PI / 2)), M.rail);
    r.position.y = y;
    scene.add(r);
    return r;
  });
  const [girl, man] = S.people;
  const tUp0 = at(c, 0, 0.3), tUp1 = at(c, 0, 0.55);
  const keys = [{ t: c.s(0) - 0.4, p: [4.4, 2.6, 8.6], l: [0, 1.7, 0] }, { t: c.e(0) + 0.5, p: [3.2, 2.9, 7.6], l: [0, 1.9, 0] }];
  return {
    scene,
    update(t) {
      glide(keys, t, 42);
      // The visitor walks up to the pillar, hand out; the fence rises and she stops outside it.
      const w = k(t, c.s(0) - 0.2, tUp0 + 0.2);
      girl.group.position.set(lerp(2.1, 1.35, w), 0, lerp(2.4, 1.75, w));
      girl.blend(w > 0.02 && w < 0.98 ? [["Walk", t, 1]] : [["Idle", t, 1]]);
      man.pose("Idle", t + 1);
      posts.forEach((p, i) => {
        const f = k(t, tUp0 + (i / NP) * 0.25, tUp0 + 0.25 + (i / NP) * 0.25);
        p.scale.y = Math.max(0.001, f);
        p.visible = f > 0.01;
      });
      const rf = k(t, tUp1 - 0.1, tUp1 + 0.2);
      rails.forEach((r) => {
        r.visible = rf > 0.01;
        r.scale.setScalar(Math.max(0.001, 0.6 + 0.4 * rf));
      });
      ui.label("rub", "தேய்ச்சா போயிடும்", new V3(0, 1.6, 0.25), win(t, c.s(0) + 0.1, at(c, 0, 0.6), 0.25, 0.2), "hot");
      ui.label("fence", "வேலி", new V3(-R * 0.7, 1.15, R * 0.7), win(t, at(c, 0, 0.62), c.e(0) + 0.4, 0.25, 0.2), "good");
      ui.draw.push((X) => tick(X, 540, 330, 120, win(t, at(c, 0, 0.85), c.e(0) + 0.4, 0.15, 0.2)));
    },
  };
}

/** Thumbnail: the whole pillar in the courtyard (the hook's end pose), no labels. */
export const THUMB = {
  at: 2.40,
  y: 130,
  lines: [
    { text: "1,600 வருஷமா", kind: "ink", size: 104 },
    { text: "துருப்பிடிக்காத <em>இரும்பு!</em>", kind: "banner", size: 92 },
    { text: "வாங்க <em>பாக்கலாம்</em>", kind: "banner", size: 72, y: 0, color: "#0b1d4a", stroke: "#030a1f", tilt: 0.025 },
  ],
};

export const SCENES = {
  hook: (c, tl) => hero(c, tl, "start"),
  outro: (c, tl) => hero(c, tl, "end"),
  intro,
  forge,
  rain,
  why,
  atoms,
  film,
  fence,
};
