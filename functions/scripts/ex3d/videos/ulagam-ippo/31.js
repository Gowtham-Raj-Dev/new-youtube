/**
 * Ulagam Ippo 31 "Pyramid Wet Sand": how the Egyptians may have dragged huge stones over the desert.
 * Build-it story: the Great Pyramid (≈2.3 million blocks) → no lorry, no crane → a wooden sled, a block,
 * ropes, pullers → dry sand: the sled digs in, a heap builds up in front → pour water in front → the wet
 * sand goes firm, the sled glides → water bridges between the grains → the 2014 Amsterdam lab test: the
 * right amount of water halves the force, too much makes mud → the Djehutihotep tomb painting shows a
 * man pouring water in front of a sled → "இதுக்குத்தான் அந்த ஆளு மணல்ல தண்ணி ஊத்துறாரு" (loop).
 *
 * Sets: a bright toy desert (sky, dunes, far pyramids, palms), the sled rig (block, pourer, 2 pullers),
 * a stepped pyramid of instanced blocks, a sand-grain close-up, a lab table, a tomb wall with a painted
 * mural (drawn on a canvas, no text). People: Quaternius CC0.
 */
import { THREE, V3, ui, camera, W, H, clamp01, ease, lerp, k, win, fract, hash, sky, lights, box, sprites, setSprite, dots, setDot, glide, tex, blotch } from "/core.js";
import { loadPeople, person, SKIN } from "/kit/people.js";
import { cross, tick, arrow, sparkles, nameTag } from "/kit/icons.js";

export async function preload() {
  await loadPeople(["Worker_Male", "Casual_Male", "Casual_Female"]);
}

// ───────────── helpers ─────────────
const at = (c, i, f) => c.s(i) + (c.e(i) - c.s(i)) * f;
const screen = (v) => {
  const p = v.clone().project(camera);
  return { x: ((p.x + 1) / 2) * W, y: ((1 - p.y) / 2) * H };
};
const std = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.6, metalness: 0, ...o });
const UP = new V3(0, 1, 0);
function mesh(g, m, shadow = true) {
  const o = new THREE.Mesh(g, m);
  o.castShadow = o.receiveShadow = shadow;
  return o;
}
/** A rope / stream: a unit cylinder stretched between two world points. */
function stick(mat, r = 0.018, seg = 8) {
  const m = mesh(new THREE.CylinderGeometry(r, r, 1, seg), mat);
  m.castShadow = false;
  return m;
}
function setStick(m, a, b) {
  const d = b.clone().sub(a);
  const L = d.length();
  m.position.copy(a).addScaledVector(d, 0.5);
  m.quaternion.setFromUnitVectors(UP, d.normalize());
  m.scale.set(1, Math.max(0.001, L), 1);
}
/** Big outlined 2D text (numbers in "Pop", Tamil in "Head"). */
function bigText(X, text, x, y, size, { font = "Pop", fill = "#ffffff", stroke = "#14213d", a = 1 } = {}) {
  if (a <= 0.003) return;
  X.save();
  X.globalAlpha = Math.min(1, a * 1.4);
  X.textAlign = "center";
  X.font = `${size}px "${font}"`;
  X.lineJoin = "round";
  X.lineWidth = Math.max(8, size * 0.14);
  X.strokeStyle = stroke;
  X.strokeText(text, x, y);
  X.fillStyle = fill;
  X.fillText(text, x, y);
  X.restore();
}
/** A red ring (+ arrow, sparkles) round a screen point. */
function ring(X, p, r, a, tt, seed = 3) {
  if (a <= 0.003) return;
  X.save();
  X.globalAlpha = Math.min(1, a * 1.4);
  X.lineWidth = 14;
  X.strokeStyle = "#ff2d20";
  X.shadowColor = "rgba(0,0,0,.35)";
  X.shadowBlur = 12;
  X.beginPath();
  X.arc(p.x, p.y, r * (0.7 + 0.3 * ease(a)) * (1 + 0.05 * Math.sin(tt * 7)), 0, Math.PI * 2);
  X.stroke();
  X.restore();
  arrow(X, p.x - r - 170, p.y - r - 150, Math.atan2(1, 1), 170, a, "#ff2d20", 30);
  sparkles(X, p.x, p.y, r * 1.4, a, tt, 6, seed);
}

let MAT = null;
function mats() {
  if (MAT) return MAT;
  const sandTex = tex(512, (g, s, r) => blotch(g, s, r, "#f1c47f", [[40, s / 9, ["#e8b46c", "#f7d697", "#e4aa60"], 0.4]], [[3500, 1.6, ["#c98f4a", "#fff1cc", "#d9a35e"], 0.55]]), { repeat: [60, 60], seed: 3 });
  const stoneTex = tex(256, (g, s, r) => {
    blotch(g, s, r, "#ead3a2", [[18, s / 6, ["#dcc08a", "#f3e2bb", "#d8b77c"], 0.45]], [[900, 1.4, ["#b99560", "#fff6dc"], 0.5]]);
    g.strokeStyle = "rgba(140,105,60,.45)";
    g.lineWidth = 2;
    for (let i = 0; i < 5; i++) {
      g.beginPath();
      let x = r() * s, y = r() * s;
      g.moveTo(x, y);
      for (let j = 0; j < 4; j++) g.lineTo((x += (r() - 0.5) * 50), (y += (r() - 0.5) * 50));
      g.stroke();
    }
  }, { seed: 7 });
  const wallTex = tex(512, (g, s, r) => {
    blotch(g, s, r, "#e2c48d", [[30, s / 8, ["#d6b57a", "#ecd4a4", "#cfa96b"], 0.4]], [[2500, 1.5, ["#a98352", "#fff3d6"], 0.45]]);
    g.strokeStyle = "rgba(150,110,60,.35)";
    g.lineWidth = 3;
    for (let y = 0; y <= s; y += s / 4) {
      g.beginPath();
      g.moveTo(0, y);
      g.lineTo(s, y);
      g.stroke();
      for (let x = ((y / (s / 4)) % 2) * (s / 4); x <= s; x += s / 2) {
        g.beginPath();
        g.moveTo(x, y);
        g.lineTo(x, y + s / 4);
        g.stroke();
      }
    }
  }, { repeat: [6, 3], seed: 9 });
  MAT = {
    sand: std(0xffffff, { map: sandTex, roughness: 0.95 }),
    dune: std(0xf2c07a, { roughness: 0.95 }),
    farPyr: std(0xeccb8e, { roughness: 0.9 }),
    block: std(0xffffff, { map: stoneTex, roughness: 0.85 }),
    pyr: std(0xf0d6a0, { map: stoneTex, roughness: 0.85 }),
    wood: std(0xa8652e, { roughness: 0.7 }),
    woodDark: std(0x7b4621, { roughness: 0.75 }),
    rope: std(0xe0bd7c, { roughness: 0.9 }),
    jar: std(0xc8643a, { roughness: 0.7 }),
    jarBand: std(0x2f5fa8, { roughness: 0.6 }),
    water: std(0x3aa2ff, { roughness: 0.08, transparent: true, opacity: 0.85 }),
    trunk: std(0x9b6a3c, { roughness: 0.85 }),
    leaf: std(0x3fae4a, { roughness: 0.7 }),
    red: std(0xe8392f, { roughness: 0.45 }),
    yellow: std(0xffc21a, { roughness: 0.45 }),
    tyre: std(0x262a33, { roughness: 0.8 }),
    glass: std(0x9fd6ff, { roughness: 0.15 }),
    white: std(0xf6f7fb, { roughness: 0.5 }),
    labBlue: std(0x2f6fdb, { roughness: 0.5 }),
    labWall: std(0xbfe3f5, { roughness: 0.9 }),
    labFloor: std(0xbfd0e2, { roughness: 0.9 }),
    steel: std(0xb8c2cf, { roughness: 0.35, metalness: 0.3 }),
    wall: std(0xffffff, { map: wallTex, roughness: 0.9 }),
    floorStone: std(0xd8b67c, { roughness: 0.9 }),
    lotus: std(0x3a9a7a, { roughness: 0.6 }),
    grain: std(0xe8b46a, { roughness: 0.75 }),
    grainDark: std(0xcf9550, { roughness: 0.75 }),
  };
  return MAT;
}

// ───────────── the desert set ─────────────
function palm(scene, x, z, s = 1) {
  const M = mats();
  const g = new THREE.Group();
  const tr = mesh(new THREE.CylinderGeometry(0.12 * s, 0.2 * s, 4 * s, 10), M.trunk);
  tr.position.y = 2 * s;
  tr.rotation.z = 0.08;
  g.add(tr);
  for (let i = 0; i < 7; i++) {
    const lf = mesh(new THREE.SphereGeometry(1, 14, 8), M.leaf);
    const a = (i / 7) * Math.PI * 2;
    lf.scale.set(1.5 * s, 0.12 * s, 0.38 * s);
    lf.position.set(Math.cos(a) * 1.1 * s - 0.16 * s, 3.9 * s - 0.25 * s, Math.sin(a) * 1.1 * s);
    lf.rotation.set(0, -a, -0.45);
    g.add(lf);
  }
  g.position.set(x, 0, z);
  scene.add(g);
  return g;
}
/** Sky, sun, sand floor, dunes, far pyramids and palms. `c` = the set's centre (shadow box). */
function desert(scene, { c = [0, 0.5, 0], box: bx = 6, fog = [45, 190], pyramids = true, palms = true } = {}) {
  const M = mats();
  scene.background = sky("#3d97f2", "#d9efff");
  scene.fog = new THREE.Fog(0xd9efff, fog[0], fog[1]);
  lights(scene, { sun: [c[0] + 6, c[1] + 10, c[2] + 7], target: c, color: 0xfff1da, power: 3.0, hemi: [0xe8f4ff, 0x9a7a55, 0.95], box: bx, env: 0.7 });
  const ground = mesh(new THREE.PlaneGeometry(500, 500), M.sand, false);
  ground.receiveShadow = true;
  ground.rotation.x = -Math.PI / 2;
  scene.add(ground);
  for (let i = 0; i < 9; i++) {
    const d = mesh(new THREE.SphereGeometry(1, 24, 10, 0, Math.PI * 2, 0, Math.PI / 2), M.dune, false);
    d.scale.set(14 + hash(i, 2) * 14, 2.5 + hash(i, 3) * 3, 7 + hash(i, 4) * 6);
    d.position.set(-90 + i * 22 + hash(i, 5) * 8, 0, -60 - hash(i, 6) * 40);
    scene.add(d);
  }
  if (pyramids)
    for (const [x, z, s] of [[-34, -78, 20], [-6, -104, 30], [24, -86, 15]]) {
      const p = mesh(new THREE.ConeGeometry(s * 0.72, s * 0.64 * 1.28, 4), M.farPyr, false);
      p.rotation.y = Math.PI / 4;
      p.position.set(x + c[0], (s * 0.64 * 1.28) / 2, z);
      scene.add(p);
    }
  if (palms) for (const [x, z, s] of [[-11, -16, 1], [-14, -21, 0.85], [15, -19, 1.1], [19, -26, 0.9]]) palm(scene, x + c[0], z, s);
  return ground;
}

// ───────────── the sled rig: sled, block, pourer with a jar, 2 pullers, ropes, wet strip, heap ─────────────
const TOP = 0.22; // sled deck height
function jarGeo() {
  const pts = [[0, -0.15], [0.07, -0.145], [0.115, -0.08], [0.13, 0.0], [0.1, 0.09], [0.06, 0.125], [0.075, 0.16], [0.06, 0.16]].map(([x, y]) => new THREE.Vector2(x, y));
  return new THREE.LatheGeometry(pts, 28);
}
function rig(scene, { pourer = true, pullers = 2, block = true } = {}) {
  const M = mats();
  const sled = new THREE.Group();
  scene.add(sled);
  const parts = [];
  for (const z of [-0.42, 0.42]) {
    parts.push(box(2.7, 0.14, 0.16, M.wood, 0, 0.07, z));
    const curl = box(0.44, 0.13, 0.16, M.wood, 1.47, 0.19, z);
    curl.rotation.z = 0.65;
    parts.push(curl);
  }
  for (let i = 0; i < 6; i++) parts.push(box(0.2, 0.08, 1.14, M.woodDark, -1.05 + i * 0.42, 0.18, 0));
  parts.forEach((p) => sled.add(p));
  // The stone, lashed with two rope bands.
  const stone = new THREE.Group();
  stone.add(box(1.3, 1.05, 1.0, M.block, 0, 0.525, 0));
  for (const x of [-0.38, 0.38]) stone.add(box(0.06, 1.08, 1.03, M.rope, x, 0.525, 0));
  stone.position.set(-0.35, TOP, 0);
  stone.visible = block;
  sled.add(stone);
  // The pourer: on the sled's front, facing the way it goes (+x), a jar in his hands.
  let man = null, jar = null, stream = null, mouth = null;
  if (pourer) {
    man = person("Casual_Male", { height: 1.66, colors: { Skin: SKIN.brown, Shirt: 0xf7f1e3, Pants: 0xf7f1e3, Hair: 0x15100c, Shoes: 0x8a5a32 } });
    man.group.position.set(0.72, TOP - 0.02, 0);
    man.group.rotation.y = Math.PI / 2;
    sled.add(man.group);
    man.pose("Walk_Carry", 0.25);
    scene.updateMatrixWorld(true);
    const hands = man.bones(/hand/i);
    const hp = hands.length ? hands.reduce((s, b) => s.add(b.p), new V3()).multiplyScalar(1 / hands.length) : new V3(1.1, 1.15, 0);
    const local = sled.worldToLocal(hp.clone());
    jar = new THREE.Group();
    const body = mesh(jarGeo(), M.jar);
    const band = mesh(new THREE.TorusGeometry(0.128, 0.012, 8, 28), M.jarBand, false);
    band.rotation.x = Math.PI / 2;
    jar.add(body, band);
    jar.position.copy(local).add(new V3(0.1, 0.06, 0));
    sled.add(jar);
    mouth = new THREE.Object3D();
    mouth.position.set(0, 0.16, 0);
    jar.add(mouth);
    stream = stick(M.water, 0.028, 10);
    scene.add(stream);
  }
  // Pullers walk ahead (+x), leaning, each with a rope to the sled's curled front.
  const P = [];
  for (let i = 0; i < pullers; i++) {
    const p = person("Worker_Male", { height: 1.72, colors: { Skin: i ? SKIN.dark : SKIN.brown, Vest: 0xf7f1e3, Shirt: i ? SKIN.dark : SKIN.brown, Pants: 0xf7f1e3, Hat: 0x15100c, Shoes: 0x8a5a32 } });
    const lean = new THREE.Group();
    lean.add(p.group);
    p.group.rotation.y = Math.PI / 2;
    scene.add(lean);
    const rope = stick(M.rope, 0.022);
    scene.add(rope);
    P.push({ p, lean, rope, z: i % 2 ? -0.5 : 0.5, dx: 3.0 + i * 1.3 });
  }
  // Wet strip on the sand ahead (world), a heap of dry sand at the runners' front (moves with the sled).
  const wetM = std(0xb07a42, { roughness: 0.35, transparent: true, opacity: 0, depthWrite: false });
  const wet = mesh(new THREE.PlaneGeometry(1, 1.5), wetM, false);
  wet.receiveShadow = true;
  wet.rotation.x = -Math.PI / 2;
  wet.visible = false;
  scene.add(wet);
  const heap = mesh(new THREE.SphereGeometry(1, 28, 12, 0, Math.PI * 2, 0, Math.PI / 2), M.dune);
  heap.visible = false;
  scene.add(heap);
  const splash = sprites(scene, 8, { color: 0xbfe4ff });
  const dust = sprites(scene, 10, { color: 0xf3d59c });
  const api = {
    sled, stone, man, jar, P, wet, wetM, heap,
    /** Place everything: sled x, sink depth, puller gait time + lean, heap size, pour 0-1, wet strip [x0, x1, a]. */
    set(t, { x = 0, sink = 0, gait = t, lean = 0.2, heap: hp = 0, pour = 0, wet: w = null, pull = 1, dustA = 0 } = {}) {
      sled.position.set(x, -sink, 0);
      sled.updateMatrixWorld(true);
      P.forEach((q, i) => {
        q.lean.position.set(x + q.dx, 0, q.z);
        q.lean.rotation.z = -lean;
        q.p.pose("Walk", gait * 0.9 + i * 0.37);
        const hand = new V3(x + q.dx + 0.12, 1.12, q.z - Math.sign(q.z) * 0.12);
        const tie = sled.localToWorld(new V3(1.62, 0.33, Math.sign(q.z) * 0.36));
        q.rope.visible = pull > 0.01;
        setStick(q.rope, tie, tie.clone().lerp(hand, pull));
      });
      if (jar) {
        jar.rotation.z = -lerp(0.35, 1.95, ease(pour));
        jar.updateMatrixWorld(true);
        const m = mouth.getWorldPosition(new V3());
        const g = new V3(m.x + 0.12, 0.01, m.z);
        stream.visible = pour > 0.6;
        const f = clamp01((pour - 0.6) / 0.25);
        setStick(stream, m, m.clone().lerp(g, f));
        splash.forEach((s, i) => {
          const u = fract(t * 1.7 + hash(i, 4));
          setSprite(s, g.x + (hash(i, 5) - 0.5) * 0.35 * u, 0.03 + Math.sin(u * Math.PI) * 0.18, g.z + (hash(i, 6) - 0.5) * 0.4 * u, 0.09 + 0.05 * u, f > 0.99 ? 0.75 * (1 - u) : 0);
        });
        api.pourAt = g;
      }
      heap.visible = hp > 0.01;
      heap.scale.set(0.34 * hp + 0.001, 0.3 * hp + 0.001, 0.7 * hp + 0.001);
      heap.position.set(x + 1.6 + 0.1 * hp, 0, 0);
      if (w) {
        const [x0, x1, a] = w;
        wet.visible = a > 0.01 && x1 > x0 + 0.01;
        wet.scale.set(Math.max(0.01, x1 - x0), 1, 1);
        wet.position.set((x0 + x1) / 2, 0.004, 0);
        wetM.opacity = 0.85 * a;
      } else wet.visible = false;
      dust.forEach((s, i) => {
        const u = fract(t * 1.2 + hash(i, 7));
        setSprite(s, x + 1.55 + (hash(i, 8) - 0.5) * 0.5, 0.05 + u * 0.5, (hash(i, 9) - 0.5) * 1.1, 0.25 + u * 0.35, dustA * 0.55 * Math.sin(u * Math.PI));
      });
    },
  };
  return api;
}

// ───────────── 1 + 17. Hook / outro: the man on the sled pours water, the sled slides on ─────────────
function hero(c, tl, mode) {
  const scene = new THREE.Scene();
  desert(scene, { c: [1.5, 0.6, 0], box: 7 });
  const R = rig(scene);
  // Same shot for the start and the end (the loop): everything is timed from the line's own start.
  const b = c.s(0);
  const keys = [
    { t: b - 0.15, p: [7.4, 2.7, 8.6], l: [1.3, 0.95, 0] },
    { t: c.e(0) + 0.4, p: [4.9, 1.7, 5.6], l: [1.8, 0.6, 0] },
  ];
  return {
    scene,
    update(t) {
      glide(keys, t, 36);
      const u = t - b;
      const x = 0.25 * u;
      R.set(t, { x, gait: u, lean: 0.18, pour: 1, wet: [x + 1.5, x + 7, 1] });
      const a = win(t, at(c, 0, 0.35), c.e(0) + 0.8, 0.2, 0.3);
      const g = R.pourAt;
      if (a > 0.003 && g)
        ui.draw.push((X, tt) => {
          const p = screen(g.clone().add(new V3(0, 0.05, 0)));
          ring(X, p, 95, a, tt, 21);
        });
    },
  };
}

// ───────────── 2-3. The Great Pyramid builds up; a block next to a man; no lorry, no crane ─────────────
function pyramid(c) {
  const M = mats();
  const scene = new THREE.Scene();
  desert(scene, { c: [0, 2, 0], box: 14, fog: [70, 195], pyramids: false });
  // A stepped pyramid: 12 layers of unit blocks (each layer one block narrower), centred at (0, 0, -4).
  const L = 12, BH = 0.64;
  const list = [];
  for (let l = 0; l < L; l++) {
    const n = L - l;
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) list.push({ x: (i - (n - 1) / 2) * 1.0, y: l * BH + BH / 2, z: -4 + (j - (n - 1) / 2) * 1.0, l });
  }
  const inst = new THREE.InstancedMesh(new THREE.BoxGeometry(0.97, BH * 0.97, 0.97), M.pyr, list.length);
  inst.castShadow = inst.receiveShadow = true;
  inst.frustumCulled = false;
  scene.add(inst);
  // The foreground block with a man beside it (scale), on the sand.
  const fg = box(1.15, 1.0, 1.0, M.block, 2.6, 0.5, 6.2, scene);
  const man = person("Casual_Male", { height: 1.68, colors: { Skin: SKIN.brown, Shirt: 0xf7f1e3, Pants: 0xf7f1e3, Hair: 0x15100c } });
  man.group.position.set(3.9, 0, 6.4);
  man.group.rotation.y = -0.6;
  scene.add(man.group);
  // A toy lorry and a toy crane (line 3), both crossed out.
  const lorry = new THREE.Group();
  lorry.add(box(2.4, 0.5, 1.1, M.red, 0, 0.75, 0), box(0.8, 0.75, 1.05, M.red, 1.25, 1.2, 0), box(0.06, 0.4, 0.9, M.glass, 1.66, 1.35, 0), box(1.5, 0.45, 1.1, M.yellow, -0.4, 1.22, 0));
  for (const [x, z] of [[-0.8, 0.55], [0.9, 0.55], [-0.8, -0.55], [0.9, -0.55]]) {
    const w = mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.22, 20), M.tyre);
    w.rotation.x = Math.PI / 2;
    w.position.set(x, 0.3, z);
    lorry.add(w);
  }
  lorry.position.set(-0.5, 0, 9.0);
  lorry.rotation.y = 0.5;
  scene.add(lorry);
  const crane = new THREE.Group();
  crane.add(box(1.6, 0.5, 1.4, M.yellow, 0, 0.25, 0), box(0.35, 4.6, 0.35, M.yellow, 0, 2.8, 0), box(0.7, 0.6, 0.7, M.red, 0, 4.9, 0));
  const boom = box(3.6, 0.22, 0.22, M.yellow, 1.5, 5.0, 0);
  crane.add(boom);
  const cable = box(0.03, 1.8, 0.03, M.tyre, 3.1, 4.05, 0);
  crane.add(cable, box(0.3, 0.2, 0.3, M.red, 3.1, 3.1, 0));
  crane.position.set(2.7, 0, 7.0);
  crane.rotation.y = 2.2;
  scene.add(crane);
  const tB0 = c.s(0) - 0.2, tB1 = at(c, 0, 0.62);
  const tFg = at(c, 0, 0.78);
  const tLo = at(c, 1, 0.12), tCr = at(c, 1, 0.35), tX = at(c, 1, 0.62);
  const keys = [
    { t: c.s(0) - 0.4, p: [9, 8, 30], l: [0, 3.2, -3] },
    { t: at(c, 0, 0.6), p: [6, 5.5, 22], l: [0.8, 2.6, -1] },
    { t: c.e(0), p: [5.2, 2.6, 12.5], l: [2.6, 1.0, 5] },
    { t: at(c, 1, 0.45), p: [1.6, 3.6, 23], l: [1.0, 2.4, 4] },
    { t: c.e(1) + 0.5, p: [0.8, 4.0, 25], l: [0.9, 2.6, 4] },
  ];
  const dummy = new THREE.Object3D();
  return {
    scene,
    update(t) {
      glide(keys, t, 38);
      // Blocks drop in, layer by layer.
      const prog = clamp01((t - tB0) / (tB1 - tB0)) * L;
      list.forEach((b, i) => {
        const f = clamp01((prog - b.l) * 1.6 - hash(i, 2) * 0.6);
        dummy.position.set(b.x, b.y + (1 - ease(f)) * 3, b.z);
        dummy.scale.setScalar(f > 0.001 ? 1 : 0.0001);
        dummy.updateMatrix();
        inst.setMatrixAt(i, dummy.matrix);
      });
      inst.instanceMatrix.needsUpdate = true;
      const fgf = k(t, tFg - 0.35, tFg);
      fg.position.y = 0.5 + (1 - fgf) * 3;
      fg.visible = fgf > 0.001;
      man.pose("Idle", t);
      const lo = k(t, tLo - 0.2, tLo + 0.15), cr = k(t, tCr - 0.2, tCr + 0.15);
      lorry.visible = lo > 0.01;
      lorry.scale.setScalar(Math.max(0.001, lo * (1 + 0.15 * Math.sin(lo * Math.PI))));
      crane.visible = cr > 0.01;
      crane.scale.setScalar(Math.max(0.001, cr * (1 + 0.15 * Math.sin(cr * Math.PI))));
      const count = Math.round(ease(clamp01((t - c.s(0)) / (tB1 - c.s(0)))) * 2300000);
      const ca = win(t, c.s(0) + 0.2, c.e(0) + 0.3, 0.25, 0.2);
      ui.draw.push((X) => {
        bigText(X, count.toLocaleString("en-IN"), 540, 330, 124, { a: ca });
        bigText(X, "கல்லு!", 540, 430, 70, { font: "Head", fill: "#ffd23c", a: ca });
      });
      ui.label("ton", "ஒவ்வொன்னும் 2+ டன்", new V3(2.6, 1.05, 6.2), win(t, tFg + 0.05, c.e(0) + 0.3, 0.25, 0.2), "hot");
      const xa = win(t, tX, c.e(1) + 0.5, 0.15, 0.2);
      const lp = screen(new V3(-0.5, 1.0, 9.0)), cp = screen(new V3(2.7, 2.6, 7.0));
      ui.draw.push((X, tt) => {
        cross(X, lp.x, lp.y, 150, xa);
        cross(X, cp.x, cp.y, 150, xa);
        bigText(X, "?", 540, 420, 190, { fill: "#ffd23c", a: win(t, tX + 0.2, c.e(1) + 0.5, 0.2, 0.2) * (0.9 + 0.1 * Math.sin(tt * 6)) });
      });
    },
  };
}

// ───────────── 4-5. Build the sled, load the stone, ropes, everyone pulls ─────────────
function sledScene(c) {
  const scene = new THREE.Scene();
  desert(scene, { c: [1.5, 0.6, 0], box: 7 });
  const R = rig(scene, { pourer: false });
  const pieces = R.sled.children.filter((o) => o !== R.stone);
  const home = pieces.map((o) => o.position.clone());
  const tS0 = at(c, 0, 0.35), tS1 = at(c, 0, 0.75);
  const tDrop = at(c, 1, 0.22), tRope0 = at(c, 1, 0.3), tRope1 = at(c, 1, 0.55), tPull = at(c, 1, 0.7);
  const keys = [
    { t: c.s(0) - 0.4, p: [3.4, 2.4, 6.4], l: [0.1, 0.5, 0] },
    { t: c.e(0), p: [2.8, 2.2, 5.8], l: [0.1, 0.55, 0] },
    { t: at(c, 1, 0.4), p: [5.0, 2.7, 7.6], l: [1.2, 0.8, 0] },
    { t: c.e(1) + 0.5, p: [16, 3.4, 2.2], l: [2.2, 0.9, -0.1] },
  ];
  return {
    scene,
    update(t) {
      glide(keys, t, 36);
      // Line 4: the sled's parts fly in one by one.
      pieces.forEach((o, i) => {
        const f = k(t, tS0 + (i / pieces.length) * (tS1 - tS0 - 0.25), tS0 + (i / pieces.length) * (tS1 - tS0 - 0.25) + 0.3);
        o.visible = f > 0.01;
        o.position.copy(home[i]).add(new V3(0, (1 - f) * 1.6, 0));
      });
      // Line 5: the stone drops on, ropes run out to the pullers, they start to pull.
      const d = k(t, tDrop - 0.3, tDrop);
      R.stone.visible = d > 0.001;
      R.stone.position.y = TOP + (1 - d) * 2.6;
      const pull = k(t, tRope0, tRope1);
      const go = k(t, tPull, c.e(1) + 0.6);
      R.set(t, { x: go * 0.25, gait: t * 0.8, lean: 0.1 + go * 0.12, pull });
      R.P.forEach((q) => (q.lean.visible = pull > 0.01));
      ui.label("sled", "மர சறுக்கு வண்டி", new V3(0.4, 0.3, 0.4), win(t, tS1 - 0.1, c.e(0) + 0.3, 0.25, 0.2), "good");
      ui.label("stone", "2 டன் கல்", new V3(-0.35 + go * 0.25, 1.3, 0), win(t, tDrop + 0.1, tRope1 + 0.4, 0.25, 0.2), "hot");
      ui.draw.push((X, tt) => {
        const p = screen(new V3(0.2, 0.3, 0));
        sparkles(X, p.x, p.y, 160, win(t, tS1 - 0.1, tS1 + 1.0, 0.1, 0.4), tt, 8, 5);
      });
    },
  };
}

// ───────────── 6-7. Dry sand: the sled digs in, a heap builds up in front, stuck ─────────────
function dry(c) {
  const scene = new THREE.Scene();
  desert(scene, { c: [1.5, 0.6, 0], box: 7 });
  const R = rig(scene, { pourer: false });
  const X0 = 0.25;
  const tSink0 = at(c, 0, 0.2), tSink1 = at(c, 0, 0.75);
  const tHeap0 = c.s(1), tHeap1 = at(c, 1, 0.6), tX = at(c, 1, 0.75);
  const keys = [
    { t: c.s(0) - 0.4, p: [3.9, 1.35, 4.4], l: [0.8, 0.5, 0] },
    { t: c.e(0), p: [3.4, 1.0, 3.5], l: [1.2, 0.35, 0] },
    { t: at(c, 1, 0.5), p: [4.0, 1.3, 3.9], l: [1.8, 0.35, 0] },
    { t: c.e(1) + 0.5, p: [15.5, 3.2, 2.2], l: [2.1, 0.85, -0.1] },
  ];
  return {
    scene,
    update(t) {
      glide(keys, t, 36);
      const sink = 0.11 * k(t, tSink0, tSink1);
      const hp = k(t, tHeap0, tHeap1);
      // Straining: they walk on the spot, slowly, leaning hard; the sled barely creeps.
      R.set(t, { x: X0 + 0.08 * k(t, c.s(0), tHeap1), sink, gait: t * 0.45, lean: 0.25, heap: hp * 1.25, dustA: win(t, tSink0, tHeap1 + 0.4, 0.3, 0.4) });
      ui.label("dry", "காஞ்ச மணல்", new V3(2.3, 0.05, 0.5), win(t, c.s(0) + 0.2, c.e(0) + 0.2, 0.25, 0.2));
      ui.label("sink", "அமுங்குது", new V3(X0 + 0.9, 0.1, 0.45), win(t, tSink1 - 0.3, c.e(0) + 0.3, 0.25, 0.2), "hot");
      ui.label("heap", "மணல் குவியல்", new V3(X0 + 1.75, 0.35, 0.3), win(t, tHeap1 - 0.4, c.e(1) + 0.4, 0.25, 0.2), "hot");
      ui.draw.push((X) => cross(X, 540, 420, 160, win(t, tX, c.e(1) + 0.5, 0.15, 0.2)));
    },
  };
}

// ───────────── 8-9. Pour water ahead: the wet sand goes firm and the sled glides ─────────────
function water(c) {
  const scene = new THREE.Scene();
  desert(scene, { c: [3, 0.6, 0], box: 9 });
  const R = rig(scene);
  const X0 = 0.33;
  const tMan = at(c, 0, 0.1), tPour0 = at(c, 0, 0.3), tPour1 = at(c, 0, 0.6);
  const tFirm = at(c, 1, 0.15), tGo0 = at(c, 1, 0.3), tGo1 = c.e(1) + 0.6, tOk = at(c, 1, 0.85);
  const keys = [
    { t: c.s(0) - 0.4, p: [5.6, 2.4, 6.6], l: [1.3, 0.95, 0] },
    { t: c.e(0), p: [4.8, 1.7, 5.0], l: [2.0, 0.6, 0] },
    { t: at(c, 1, 0.4), p: [7.4, 2.2, 6.0], l: [2.8, 0.7, 0] },
    { t: c.e(1) + 0.6, p: [18, 3.4, 3.0], l: [4.4, 0.9, 0] },
  ];
  return {
    scene,
    update(t) {
      glide(keys, t, 36);
      const m = k(t, tMan - 0.2, tMan + 0.2);
      R.man.group.visible = m > 0.01;
      R.man.group.scale.setScalar(Math.max(0.001, m));
      R.jar.visible = m > 0.5;
      const pour = k(t, tPour0, tPour1);
      const go = k(t, tGo0, tGo1);
      const x = X0 + go * 2.6;
      const wetLen = k(t, tPour1 - 0.1, c.e(0)) * 5.2;
      const sink = 0.11 * (1 - k(t, tFirm - 0.4, tGo0 + 0.3));
      R.set(t, { x, sink, gait: t * (0.45 + 0.6 * go), lean: 0.25 - 0.1 * go, heap: 1.25 * (1 - k(t, tPour1, tFirm + 0.3)), pour: Math.max(0.15, pour), wet: [X0 + 1.45, X0 + 1.45 + wetLen, k(t, tPour1 - 0.2, tPour1 + 0.4)] });
      ui.label("wet", "ஈர மணல்: கெட்டி", new V3(x + 2.6, 0.05, 0.55), win(t, tFirm, c.e(1) + 0.4, 0.25, 0.2), "cool");
      ui.draw.push((X, tt) => {
        tick(X, 540, 420, 140, win(t, tOk, c.e(1) + 0.5, 0.15, 0.2));
        if (go > 0.05 && go < 0.98) {
          const p = screen(new V3(x - 1.4, 0.4, 0));
          for (let i = 0; i < 3; i++) arrow(X, p.x - 60 - i * 30, p.y + i * 40 - 40, Math.PI, 90, 0.8 * win(t, tGo0, tGo1, 0.2, 0.3), "#ffffff", 14);
        }
      });
    },
  };
}

// ───────────── 10. Close-up of sand grains: water bridges hold them together ─────────────
function grains(c) {
  const M = mats();
  const scene = new THREE.Scene();
  lights(scene, { sun: [-1.5, 3, 2.5], target: [0, 0, 0], color: 0xffffff, power: 2.0, hemi: [0xffffff, 0x9a8a70, 0.8], box: 1.6, env: 0.5 });
  // A bed of grains: 3 rows deep, 4 layers, 13 across (radius ~0.06).
  const G = [];
  for (let ly = 0; ly < 4; ly++)
    for (let zz = 0; zz < 3; zz++)
      for (let i = 0; i < 13; i++) {
        const r = 0.055 + hash(G.length, 3) * 0.012;
        G.push({ x: (i - 6) * 0.125 + (ly % 2) * 0.062 + (zz % 2) * 0.03, y: 0.06 + ly * 0.105, z: (zz - 1) * 0.12, r, front: zz === 2 });
      }
  const gm = dots(scene, G.length, M.grain, 1, 16);
  // Bridges: a squashed blue blob at each touch between neighbours in a row and between layers (front row).
  const B = [];
  G.forEach((a, i) => {
    G.forEach((b, j) => {
      if (j <= i) return;
      const d = Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
      if (d < 0.15) B.push({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, z: (a.z + b.z) / 2, s: 0.022 + hash(B.length, 4) * 0.008 });
    });
  });
  const bm = dots(scene, B.length, M.water, 1, 12);
  bm.castShadow = false;
  // Falling drops.
  const drops = dots(scene, 10, M.water, 1, 14);
  drops.castShadow = false;
  // A runner (a sled's wooden foot) sliding over the top at the end.
  const runner = box(0.9, 0.1, 0.5, M.wood, 0, 0.5, 0, scene);
  const tDrop0 = at(c, 0, 0.3), tDrop1 = at(c, 0, 0.45), tBr0 = at(c, 0, 0.45), tBr1 = at(c, 0, 0.65), tRun = at(c, 0, 0.75);
  const keys = [
    { t: c.s(0) - 0.4, p: [0.55, 0.75, 1.9], l: [0, 0.2, 0] },
    { t: at(c, 0, 0.55), p: [0.25, 0.55, 1.35], l: [0, 0.2, 0] },
    { t: c.e(0) + 0.5, p: [-0.4, 0.8, 1.7], l: [0, 0.24, 0] },
  ];
  return {
    scene,
    update(t) {
      ui.backdrop = (X) => {
        const g = X.createLinearGradient(0, 0, 0, H);
        g.addColorStop(0, "#fff3d9");
        g.addColorStop(1, "#f2c98a");
        X.fillStyle = g;
        X.fillRect(0, 0, W, H);
      };
      glide(keys, t, 36);
      const lock = k(t, tBr0, tBr1);
      G.forEach((g, i) => {
        const j = (1 - lock) * 0.012;
        setDot(gm, i, g.x + Math.sin(t * 9 + i) * j, g.y + Math.cos(t * 8 + i * 1.7) * j, g.z, g.r);
      });
      gm.instanceMatrix.needsUpdate = true;
      B.forEach((b, i) => {
        const f = clamp01((lock - hash(i, 9) * 0.5) * 2);
        if (f < 0.01) setDot(bm, i, 0, -99, 0, 0.0001);
        else setDot(bm, i, b.x, b.y, b.z, b.s * f, b.s * f * 0.8, b.s * f);
      });
      bm.instanceMatrix.needsUpdate = true;
      for (let i = 0; i < 10; i++) {
        const st = tDrop0 + hash(i, 11) * (tDrop1 - tDrop0);
        const u = clamp01((t - st) / 0.45);
        if (u <= 0 || u >= 1) setDot(drops, i, 0, -99, 0, 0.0001);
        else setDot(drops, i, -0.6 + hash(i, 12) * 1.2, 0.9 - u * 0.55, (hash(i, 13) - 0.5) * 0.3, 0.03, 0.04, 0.03);
      }
      drops.instanceMatrix.needsUpdate = true;
      const run = k(t, tRun, c.e(0) + 0.5);
      runner.visible = run > 0.001;
      runner.position.set(-1.4 + run * 1.4, 0.5, 0);
      ui.label("loose", "காஞ்சது: உருளும்", new V3(-0.35, 0.42, 0.12), win(t, c.s(0) + 0.1, tBr0, 0.25, 0.2));
      ui.label("bridge", "தண்ணி பாலம்", new V3(0.06, 0.37, 0.18), win(t, tBr1 - 0.2, c.e(0) + 0.4, 0.25, 0.2), "cool");
      ui.draw.push((X) => tick(X, 540, 400, 120, win(t, tRun + 0.2, c.e(0) + 0.5, 0.15, 0.2)));
    },
  };
}

// ───────────── 11-13. The lab test (2014): right water = half the force; too much = mud ─────────────
function lab(c) {
  const M = mats();
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0xbfe3f5);
  lights(scene, { sun: [2, 4.5, 3.5], target: [0, 1, 0], color: 0xffffff, power: 2.2, hemi: [0xffffff, 0x8a93a6, 0.85], box: 3, env: 0.55 });
  const floor = mesh(new THREE.PlaneGeometry(20, 20), M.labFloor, false);
  floor.receiveShadow = true;
  floor.rotation.x = -Math.PI / 2;
  scene.add(floor);
  const wall = mesh(new THREE.PlaneGeometry(20, 8), M.labWall, false);
  wall.receiveShadow = true;
  wall.position.set(0, 4, -2.2);
  scene.add(wall);
  // A window with sky, a shelf with flasks.
  box(1.6, 1.1, 0.05, M.white, -1.6, 2.4, -2.18, scene);
  box(1.45, 0.95, 0.02, std(0x8ccaff, { roughness: 0.2 }), -1.6, 2.4, -2.14, scene);
  box(1.4, 0.05, 0.3, M.white, 1.6, 2.1, -2.05, scene);
  [[1.1, 0x3fae4a], [1.45, 0xff7a1a], [1.8, 0x2f6fdb], [2.1, 0xe8392f]].forEach(([x, col], i) => {
    const f = mesh(new THREE.CylinderGeometry(0.06, 0.1, 0.26 + i * 0.04, 16), std(col, { roughness: 0.2 }));
    f.position.set(x, 2.25 + i * 0.02, -2.05);
    scene.add(f);
  });
  // The table, turned so the tray runs away from the camera (group local +x = world -z).
  const G = new THREE.Group();
  G.rotation.y = Math.PI / 2;
  scene.add(G);
  box(2.8, 0.08, 1.1, std(0xf2a65a, { roughness: 0.6 }), 0, 0.92, 0, G);
  for (const [x, z] of [[-1.3, -0.45], [1.3, -0.45], [-1.3, 0.45], [1.3, 0.45]]) box(0.07, 0.9, 0.07, M.labBlue, x, 0.45, z, G);
  // The sand tray: a frame, a sand slab, a water layer (line 13).
  const TY = 0.96;
  for (const [w, d, x, z] of [[2.1, 0.04, 0, 0.27], [2.1, 0.04, 0, -0.27], [0.04, 0.58, -1.05, 0], [0.04, 0.58, 1.05, 0]]) box(w, 0.14, d, M.steel, x, TY + 0.07, z, G);
  const sandM = std(0xf1c47f, { roughness: 0.95 });
  box(2.06, 0.08, 0.5, sandM, 0, TY + 0.04, 0, G);
  const wl = std(0x3aa2ff, { roughness: 0.05, transparent: true, opacity: 0.55, depthWrite: false });
  const waterL = box(2.06, 0.06, 0.5, wl, 0, TY + 0.11, 0, G);
  waterL.castShadow = false;
  // A mini sled with a block, a string to a spring scale on a stand.
  const mini = new THREE.Group();
  for (const z of [-0.07, 0.07]) mini.add(box(0.36, 0.025, 0.03, M.wood, 0, 0.0125, z));
  mini.add(box(0.3, 0.02, 0.2, M.woodDark, 0, 0.035, 0), box(0.2, 0.15, 0.16, M.block, -0.02, 0.12, 0));
  G.add(mini);
  box(0.05, 0.5, 0.05, M.steel, 1.2, 1.2, 0, G);
  box(0.3, 0.05, 0.3, M.steel, 1.2, 0.98, 0, G);
  const scale = mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.26, 18), M.red);
  scale.rotation.z = Math.PI / 2;
  scale.position.set(1.02, 1.38, 0);
  G.add(scale);
  const string = stick(M.tyre, 0.004, 6);
  scene.add(string);
  const sci = person("Casual_Female", { height: 1.62, colors: { Skin: SKIN.light, Shirt: 0xffffff, Pants: 0x2b3a55, Hair: 0x5a3a22 } });
  sci.group.position.set(-1.15, 0, -1.4);
  sci.group.rotation.y = 0.9;
  scene.add(sci.group);
  const DRY = new THREE.Color(0xf1c47f), WET = new THREE.Color(0xc08850), MUD = new THREE.Color(0x6e4a2c);
  const tIn = at(c, 0, 0.55);
  const tWet0 = c.s(1), tWet1 = at(c, 1, 0.3), tSl0 = at(c, 1, 0.35), tSl1 = at(c, 1, 0.9);
  const tFl0 = at(c, 2, 0.1), tFl1 = at(c, 2, 0.45), tX = at(c, 2, 0.8);
  const keys = [
    { t: c.s(0) - 0.4, p: [1.6, 2.9, 4.2], l: [-0.3, 1.0, -0.4] },
    { t: c.e(0), p: [1.1, 2.7, 3.4], l: [-0.15, 1.0, -0.3] },
    { t: at(c, 1, 0.5), p: [0.7, 2.6, 2.9], l: [0, 0.98, -0.2] },
    { t: c.e(1), p: [0.6, 2.6, 2.8], l: [0, 0.98, -0.2] },
    { t: c.e(2) + 0.5, p: [-0.5, 2.5, 2.8], l: [0, 0.98, -0.1] },
  ];
  return {
    scene,
    update(t) {
      glide(keys, t, 36);
      sci.pose("Idle", t);
      const inn = k(t, tIn - 0.3, tIn);
      mini.visible = inn > 0.001;
      const slide = k(t, tSl0, tSl1);
      const flood = k(t, tFl0, tFl1);
      const sinkM = 0.045 * k(t, tFl1 - 0.2, tFl1 + 0.6);
      mini.position.set(-0.75 + slide * 1.0, TY + 0.08 + (1 - inn) * 0.5 - sinkM, 0);
      const wetF = k(t, tWet0, tWet1);
      sandM.color.copy(DRY).lerp(WET, wetF).lerp(MUD, flood);
      sandM.roughness = 0.95 - 0.6 * flood;
      waterL.visible = flood > 0.01;
      waterL.scale.y = Math.max(0.01, flood);
      waterL.position.y = TY + 0.08 + 0.03 * flood;
      G.updateMatrixWorld(true);
      setStick(string, mini.localToWorld(new V3(0.18, 0.05, 0)), G.localToWorld(new V3(0.89, 1.38, 0)));
      string.visible = inn > 0.5;
      ui.label("lab", "ஆம்ஸ்டர்டாம் லேப் · 2014", new V3(0, 1.25, 0), win(t, c.s(0) + 0.3, c.e(0) + 0.3, 0.25, 0.2), "cool");
      // Line 12: a big force dial, the needle drops from 100 to 50; 8 pullers become 4.
      const da = win(t, c.s(1), c.e(2) + 0.4, 0.25, 0.2);
      const v = 100 - 50 * k(t, at(c, 1, 0.3), at(c, 1, 0.75)) + 50 * k(t, tFl1, tX);
      ui.draw.push((X) => dial(X, 540, 470, 190, v, `${Math.round(v)}%`, da));
      ui.draw.push((X) => crew(X, 540, 680, 8 - Math.round(4 * k(t, at(c, 1, 0.5), at(c, 1, 0.8))), win(t, at(c, 1, 0.3), c.e(1) + 0.3, 0.25, 0.2)));
      ui.label("half", "சக்தி பாதி!", new V3(0.0, 1.12, 0.25), win(t, at(c, 1, 0.8), c.e(1) + 0.3, 0.2, 0.2), "good");
      ui.label("mud", "ரொம்ப தண்ணி = சேறு", new V3(-0.3, 1.12, 0.25), win(t, tFl1, c.e(2) + 0.4, 0.25, 0.2), "hot");
      ui.draw.push((X) => {
        tick(X, 860, 470, 110, win(t, at(c, 1, 0.82), c.e(1) + 0.2, 0.15, 0.2));
        cross(X, 860, 470, 130, win(t, tX, c.e(2) + 0.5, 0.15, 0.2));
      });
    },
  };
}
/** A force gauge (2D): half-dial with a needle, value 0-100 %. */
function dial(X, x, y, r, v, txt, a) {
  if (a <= 0.003) return;
  X.save();
  X.globalAlpha = Math.min(1, a * 1.5);
  X.shadowColor = "rgba(0,0,0,.25)";
  X.shadowBlur = 18;
  X.fillStyle = "#ffffff";
  X.beginPath();
  X.arc(x, y, r + 26, Math.PI, 0);
  X.closePath();
  X.fill();
  X.shadowColor = "transparent";
  const segs = [["#22b04b", 0, 0.5], ["#ffb020", 0.5, 0.8], ["#e5262b", 0.8, 1]];
  for (const [col, a0, a1] of segs) {
    X.strokeStyle = col;
    X.lineWidth = 30;
    X.beginPath();
    X.arc(x, y, r - 10, Math.PI + a0 * Math.PI, Math.PI + a1 * Math.PI);
    X.stroke();
  }
  const ang = Math.PI + (v / 100) * Math.PI * 0.98;
  X.strokeStyle = "#14213d";
  X.lineWidth = 12;
  X.lineCap = "round";
  X.beginPath();
  X.moveTo(x, y);
  X.lineTo(x + Math.cos(ang) * (r - 34), y + Math.sin(ang) * (r - 34));
  X.stroke();
  X.fillStyle = "#14213d";
  X.beginPath();
  X.arc(x, y, 18, 0, 7);
  X.fill();
  X.restore();
  bigText(X, txt, x, y + 92, 84, { a });
}
/** A row of `n` of 8 little puller icons (2D). */
function crew(X, x, y, n, a) {
  if (a <= 0.003) return;
  X.save();
  for (let i = 0; i < 8; i++) {
    const px = x - 3.5 * 78 + i * 78;
    X.globalAlpha = Math.min(1, a * 1.5) * (i < n ? 1 : 0.18);
    X.fillStyle = i < n ? "#ff8a1f" : "#8a93a6";
    X.strokeStyle = "#ffffff";
    X.lineWidth = 6;
    X.beginPath();
    X.arc(px, y - 30, 17, 0, 7);
    X.fill();
    X.stroke();
    X.beginPath();
    X.roundRect(px - 20, y - 8, 40, 56, 14);
    X.fill();
    X.stroke();
  }
  X.restore();
}

// ───────────── 14-16. The tomb painting of Djehutihotep: a man pours water in front of the sled ─────────────
const MW = 4.4, MH = 2.2, MY = 2.3; // mural size and centre height
function muralTexture() {
  const S = 2048, SH = 1024;
  const c = document.createElement("canvas");
  c.width = S;
  c.height = SH;
  const g = c.getContext("2d");
  // Aged plaster.
  g.fillStyle = "#ecd6a4";
  g.fillRect(0, 0, S, SH);
  for (let i = 0; i < 260; i++) {
    g.globalAlpha = 0.07 + hash(i, 1) * 0.08;
    g.fillStyle = hash(i, 2) > 0.5 ? "#d9bb80" : "#f6e6c0";
    g.beginPath();
    g.arc(hash(i, 3) * S, hash(i, 4) * SH, 20 + hash(i, 5) * 90, 0, 7);
    g.fill();
  }
  g.globalAlpha = 1;
  // Border bands.
  const bands = ["#2f5fa8", "#ecd6a4", "#c2452d", "#ecd6a4", "#e3a92b"];
  bands.forEach((col, i) => {
    g.fillStyle = col;
    g.fillRect(0, i * 12, S, 12);
    g.fillRect(0, SH - (i + 1) * 12, S, 12);
  });
  const ground = 900;
  g.strokeStyle = "#5a3a1e";
  g.lineWidth = 5;
  g.beginPath();
  g.moveTo(40, ground);
  g.lineTo(S - 40, ground);
  g.stroke();
  const SKINC = "#b4532a", HAIR = "#1b1410", KILT = "#f7f1e3", LINE = "#3b2614";
  /** An Egyptian-style figure facing right, feet at (x, y), height s. pose: "pull" | "pour" | "clap" | "carry". */
  function fig(x, y, s, pose = "pull") {
    g.lineJoin = g.lineCap = "round";
    g.strokeStyle = SKINC;
    g.lineWidth = s * 0.07;
    // legs in stride
    g.beginPath();
    g.moveTo(x, y - s * 0.45);
    g.lineTo(x - s * 0.13, y);
    g.moveTo(x, y - s * 0.45);
    g.lineTo(x + s * 0.16, y);
    g.stroke();
    // kilt
    g.fillStyle = KILT;
    g.strokeStyle = LINE;
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(x - s * 0.09, y - s * 0.62);
    g.lineTo(x + s * 0.09, y - s * 0.62);
    g.lineTo(x + s * 0.16, y - s * 0.4);
    g.lineTo(x - s * 0.14, y - s * 0.4);
    g.closePath();
    g.fill();
    g.stroke();
    // torso
    g.fillStyle = SKINC;
    g.beginPath();
    g.moveTo(x - s * 0.13, y - s * 0.95);
    g.lineTo(x + s * 0.13, y - s * 0.95);
    g.lineTo(x + s * 0.07, y - s * 0.62);
    g.lineTo(x - s * 0.08, y - s * 0.62);
    g.closePath();
    g.fill();
    // arms
    g.strokeStyle = SKINC;
    g.lineWidth = s * 0.055;
    g.beginPath();
    if (pose === "pull") {
      g.moveTo(x + s * 0.08, y - s * 0.9);
      g.lineTo(x - s * 0.18, y - s * 0.72);
      g.moveTo(x - s * 0.08, y - s * 0.9);
      g.lineTo(x - s * 0.24, y - s * 0.76);
    } else if (pose === "pour") {
      g.moveTo(x + s * 0.08, y - s * 0.9);
      g.lineTo(x + s * 0.3, y - s * 0.8);
      g.moveTo(x - s * 0.06, y - s * 0.9);
      g.lineTo(x + s * 0.26, y - s * 0.68);
    } else if (pose === "clap") {
      g.moveTo(x + s * 0.08, y - s * 0.9);
      g.lineTo(x + s * 0.2, y - s * 1.12);
      g.moveTo(x - s * 0.06, y - s * 0.9);
      g.lineTo(x + s * 0.16, y - s * 1.14);
    } else {
      g.moveTo(x + s * 0.08, y - s * 0.92);
      g.lineTo(x + s * 0.12, y - s * 1.16);
      g.moveTo(x - s * 0.06, y - s * 0.92);
      g.lineTo(x - s * 0.02, y - s * 1.16);
    }
    g.stroke();
    if (pose === "carry") {
      g.fillStyle = "#c8643a";
      g.beginPath();
      g.ellipse(x + s * 0.05, y - s * 1.28, s * 0.11, s * 0.13, 0, 0, 7);
      g.fill();
    }
    // head + hair
    g.fillStyle = SKINC;
    g.beginPath();
    g.arc(x + s * 0.02, y - s * 1.06, s * 0.09, 0, 7);
    g.fill();
    g.fillStyle = HAIR;
    g.beginPath();
    g.moveTo(x - s * 0.08, y - s * 1.14);
    g.quadraticCurveTo(x + s * 0.02, y - s * 1.2, x + s * 0.09, y - s * 1.11);
    g.lineTo(x - s * 0.02, y - s * 1.08);
    g.lineTo(x - s * 0.07, y - s * 0.98);
    g.closePath();
    g.fill();
    g.fillStyle = "#ffffff";
    g.beginPath();
    g.arc(x + s * 0.06, y - s * 1.07, s * 0.014, 0, 7);
    g.fill();
  }
  // The sled.
  g.fillStyle = "#8a5a2e";
  g.fillRect(250, ground - 34, 640, 30);
  g.beginPath();
  g.moveTo(890, ground - 34);
  g.quadraticCurveTo(940, ground - 40, 950, ground - 80);
  g.lineTo(935, ground - 84);
  g.quadraticCurveTo(925, ground - 50, 890, ground - 4);
  g.fill();
  // The giant seated statue on it.
  const st = "#e2c38a";
  g.fillStyle = st;
  g.strokeStyle = LINE;
  g.lineWidth = 4;
  g.beginPath();
  g.rect(300, ground - 300, 380, 266); // throne
  g.fill();
  g.stroke();
  g.beginPath();
  g.moveTo(520, ground - 300);
  g.lineTo(800, ground - 300);
  g.lineTo(800, ground - 34);
  g.lineTo(700, ground - 34);
  g.lineTo(700, ground - 230);
  g.lineTo(520, ground - 230);
  g.closePath(); // lap and shins
  g.fill();
  g.stroke();
  g.beginPath();
  g.moveTo(400, ground - 300);
  g.lineTo(580, ground - 300);
  g.lineTo(600, ground - 560);
  g.lineTo(390, ground - 560);
  g.closePath(); // torso
  g.fill();
  g.stroke();
  // Head with a striped headdress.
  g.beginPath();
  g.moveTo(400, ground - 560);
  g.lineTo(590, ground - 560);
  g.lineTo(570, ground - 700);
  g.quadraticCurveTo(495, ground - 760, 420, ground - 700);
  g.closePath();
  g.fillStyle = "#2f5fa8";
  g.fill();
  g.stroke();
  g.strokeStyle = "#e3a92b";
  g.lineWidth = 8;
  for (let i = 0; i < 6; i++) {
    g.beginPath();
    g.moveTo(410 + i * 30, ground - 565);
    g.lineTo(425 + i * 26, ground - 715);
    g.stroke();
  }
  g.fillStyle = st;
  g.strokeStyle = LINE;
  g.lineWidth = 4;
  g.beginPath();
  g.ellipse(560, ground - 630, 48, 62, 0, 0, 7);
  g.fill();
  g.stroke();
  g.fillStyle = LINE;
  g.beginPath();
  g.arc(578, ground - 645, 7, 0, 7);
  g.fill();
  // A man on the statue's knee clapping the rhythm.
  fig(735, ground - 300, 120, "clap");
  // The pourer on the sled's front, and the water falling to the sand.
  fig(900, ground - 84, 150, "pour");
  g.fillStyle = "#c8643a";
  g.beginPath();
  g.ellipse(950, ground - 192, 18, 26, -1.0, 0, 7);
  g.fill();
  g.strokeStyle = "#2f7fd8";
  g.lineWidth = 7;
  for (let i = 0; i < 3; i++) {
    g.beginPath();
    let y = ground - 182;
    g.moveTo(968 + i * 10, y);
    while (y < ground - 6) {
      y += 18;
      g.lineTo(968 + i * 10 + (((y / 18) | 0) % 2 ? 9 : -9), y);
    }
    g.stroke();
  }
  g.fillStyle = "#2f7fd8";
  g.beginPath();
  g.ellipse(985, ground - 2, 60, 9, 0, 0, 7);
  g.fill();
  // Four rows of pullers with ropes from the sled.
  const rows = [370, 545, 720, 895];
  rows.forEach((ry, ri) => {
    if (ri < 3) {
      g.strokeStyle = "rgba(90,58,30,.55)";
      g.lineWidth = 3;
      g.beginPath();
      g.moveTo(1010, ry + 8);
      g.lineTo(S - 40, ry + 8);
      g.stroke();
    }
    g.strokeStyle = "#7a5a2e";
    g.lineWidth = 6;
    g.beginPath();
    g.moveTo(940, ground - 70);
    g.lineTo(1060, ry - 140 * 0.74);
    g.lineTo(S - 60, ry - 140 * 0.74);
    g.stroke();
    for (let i = 0; i < 8; i++) fig(1100 + i * 115 + (ri % 2) * 30, ry, 140, "pull");
  });
  // Water carriers behind the statue.
  fig(120, ground, 150, "carry");
  fig(210, ground, 150, "carry");
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}
/** Mural pixel (0-2048, 0-1024) → world point on the wall. */
const muralPt = (px, py) => new V3(-MW / 2 + (MW * px) / 2048, MY + MH / 2 - (MH * py) / 1024, 0.02);
function painting(c) {
  const M = mats();
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0xe9cf9c);
  lights(scene, { sun: [1.5, 6, 8], target: [0, 2.2, 0], color: 0xfff0d8, power: 2.3, hemi: [0xfff6e6, 0x9a7a55, 0.9], box: 6, env: 0.6 });
  const wall = mesh(new THREE.PlaneGeometry(16, 8), M.wall, false);
  wall.receiveShadow = true;
  wall.position.set(0, 4, 0);
  scene.add(wall);
  const floor = mesh(new THREE.PlaneGeometry(16, 20), M.floorStone, false);
  floor.receiveShadow = true;
  floor.rotation.x = -Math.PI / 2;
  scene.add(floor);
  const mural = mesh(new THREE.PlaneGeometry(MW, MH), new THREE.MeshStandardMaterial({ map: muralTexture(), roughness: 0.85 }), false);
  mural.receiveShadow = true;
  mural.position.set(0, MY, 0.015);
  scene.add(mural);
  // A carved frame round it, two lotus columns.
  for (const [w, h, x, y] of [[MW + 0.24, 0.12, 0, MY + MH / 2 + 0.06], [MW + 0.24, 0.12, 0, MY - MH / 2 - 0.06], [0.12, MH, -MW / 2 - 0.06, MY], [0.12, MH, MW / 2 + 0.06, MY]]) box(w, h, 0.08, M.woodDark, x, y, 0.04, scene);
  for (const x of [-3.3, 3.3]) {
    const col = mesh(new THREE.CylinderGeometry(0.32, 0.36, 5, 24), M.pyr);
    col.position.set(x, 2.5, 0.7);
    scene.add(col);
    const cap = mesh(new THREE.CylinderGeometry(0.55, 0.32, 0.6, 24), M.lotus);
    cap.position.set(x, 5.2, 0.7);
    scene.add(cap);
    for (const y of [0.9, 4.4]) {
      const b = mesh(new THREE.TorusGeometry(0.34, 0.04, 8, 24), M.jarBand, false);
      b.rotation.x = Math.PI / 2;
      b.position.set(x, y, 0.7);
      scene.add(b);
    }
  }
  const dust = sprites(scene, 14, { color: 0xfff1c8 });
  const P = muralPt(985, 890); // the water on the sand
  const MAN = muralPt(930, 760);
  const tRing = at(c, 1, 0.72), tName = at(c, 2, 0.1);
  const keys = [
    { t: c.s(0) - 0.4, p: [0.8, 2.0, 15.5], l: [0, 2.3, 0] },
    { t: c.e(0), p: [0.2, 2.3, 11.2], l: [0, 2.3, 0] },
    { t: at(c, 1, 0.45), p: [-0.6, 2.25, 5.6], l: [-0.6, 2.2, 0] },
    { t: c.e(1), p: [-0.45, 2.0, 3.6], l: [-0.45, 2.0, 0] },
    { t: c.e(2) + 0.5, p: [-0.2, 2.3, 7.4], l: [-0.2, 2.1, 0] },
  ];
  return {
    scene,
    update(t) {
      glide(keys, t, 40);
      dust.forEach((s, i) => {
        const u = fract(t * 0.08 + hash(i, 2));
        setSprite(s, -3 + hash(i, 3) * 6, 0.5 + u * 4, 1 + hash(i, 4) * 3, 0.05 + hash(i, 5) * 0.05, 0.6 * Math.sin(u * Math.PI));
      });
      ui.label("old", "~3,900 வருஷம் பழசு", muralPt(1024, 40).add(new V3(0, 0.05, 0)), win(t, at(c, 0, 0.5), c.e(0) + 0.3, 0.25, 0.2));
      ui.label("statue", "பெரிய சிலை", muralPt(520, 300), win(t, c.s(1) + 0.2, at(c, 1, 0.65), 0.25, 0.2));
      const ra = win(t, tRing, c.e(2) + 0.5, 0.2, 0.3);
      ui.draw.push((X, tt) => {
        const p = screen(P), m = screen(MAN);
        ring(X, { x: (p.x + m.x) / 2, y: (p.y + m.y) / 2 }, Math.max(110, Math.abs(p.y - m.y) * 0.75), ra, tt, 17);
        nameTag(X, "ஜெஹுட்டிஹோடெப் ஓவியம்", 540, 1300, win(t, tName, c.e(2) + 0.5, 0.2, 0.2), { font: '64px "Head"' });
        sparkles(X, 540, 1300, 300, win(t, tName, tName + 1.2, 0.1, 0.4), tt, 9, 8);
      });
    },
  };
}

/** Thumbnail frame: the hook shot, the pourer and the sled close (the text block is centred on top). */
export const THUMB = {
  at: 3.2,
  y: 130,
  lines: [
    { text: "பிரமிடு <em>ரகசியம்</em>", kind: "ink", size: 104 },
    { text: "மணல்ல ஏன் <em>தண்ணி?</em>", kind: "banner", size: 92 },
    { text: "வாங்க <em>பாக்கலாம்</em>", kind: "banner", size: 72, y: 0, color: "#0b1d4a", stroke: "#030a1f", tilt: 0.025 },
  ],
};

export const SCENES = {
  hook: (c, tl) => hero(c, tl, "start"),
  pyramid,
  sled: sledScene,
  dry,
  water,
  grains,
  lab,
  painting,
  outro: (c, tl) => hero(c, tl, "end"),
};
