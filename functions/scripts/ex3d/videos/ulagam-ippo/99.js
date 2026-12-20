/**
 * Ulagam Ippo 99: REAL LOOK TEST (not a video; the example for kit/real.js, AUTHORING "Real look").
 * Scenes: hook/outro (a granite vimana on a granite courtyard, sunny sky), carve (a lotus panel and a turned
 * pillar in golden-hour light), wood (logs lashed with rope on a forest floor), sea (a kattumaram on
 * rippling sea by a sandy shore). 1 unit = 1 m.
 */
import { THREE, V3, ui, camera, W, H, k, win, hash, glide } from "/core.js";
import { loadReal, realSky, pbr, metal, METAL, rbox, worldUV, ground, water, blob, rope, coil, loadPeople, person, SKIN } from "/kit/real.js";
import { tick, nameTag } from "/kit/icons.js";

const SUNNY = "kloofendal_48d_partly_cloudy_puresky", GOLD = "qwantani_late_afternoon_puresky", FOREST = "rainforest_trail", BEACH = "secluded_beach";

export async function preload() {
  await Promise.all([
    loadPeople(["Casual_Male"]),
    loadReal({
      hdri: [SUNNY, GOLD, FOREST, BEACH],
      tex: ["rock_01", "sandstone_blocks_05", "granite_tile_04", "brown_mud_dry", "old_sandstone_02", "raw_wooden_floor_01", "bark_brown_02", "hessian_230", "forest_leaves_02", "coast_sand_01", "palm_tree_bark"],
    }),
  ]);
}

const at = (c, i, f) => c.s(i) + (c.e(i) - c.s(i)) * f;

let MAT = null;
/** Materials once (pbr() textures are loaded by preload). Granite = the stone photos tinted grey. */
function mats() {
  if (MAT) return MAT;
  MAT = {
    blocks: pbr("sandstone_blocks_05", { tile: 2.2, color: 0xb9b6b0 }),
    smooth: pbr("rock_01", { tile: 1.6, color: 0xc8c4bc }),
    carved: pbr("rock_01", { tile: 1.1, color: 0xb3afa7 }),
    niche: pbr("rock_01", { tile: 1, color: 0x7d7a74 }),
    paving: pbr("granite_tile_04", { tile: 2.4, color: 0xd2cec6 }),
    planks: pbr("raw_wooden_floor_01", { tile: 1.4 }),
    bark: pbr("bark_brown_02", { repeat: [2, 2] }),
    palm: pbr("palm_tree_bark", { repeat: [1.5, 4] }),
    brass: metal(METAL.brass, { roughness: 0.28 }),
    iron: metal(METAL.iron, { roughness: 0.55 }),
  };
  return MAT;
}

/** A lathe (round) stone shape; `seg` 8 = octagonal with flat faces. */
function turned(profile, mat, seg = 48, flat = false) {
  let g = new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), seg);
  if (flat) {
    g = g.toNonIndexed();
    g.computeVertexNormals();
  }
  worldUV(g); // even texture scale on any lathe (a lathe's own UVs stretch the photo)
  const m = new THREE.Mesh(g, mat);
  m.castShadow = m.receiveShadow = true;
  return m;
}

/** A small granite vimana (Pallava/Chola style, simplified): moulded plinth, pilastered walls, three tiers, dome, kalasam. */
function vimana() {
  const M = mats();
  const g = new THREE.Group();
  let y = 0;
  const course = (w, h, mat, bevel = 0.03) => {
    g.add(rbox(w, h, w, mat, 0, y + h / 2, 0, null, { bevel, uvShift: [y * 1.7, y * 0.9] }));
    y += h;
  };
  course(6.8, 0.36, M.blocks);
  course(6.4, 0.3, M.smooth);
  course(6.1, 0.2, M.smooth, 0.09);
  course(6.3, 0.24, M.smooth);
  // Walls with pilasters and a niche on each side.
  const wy = y, wh = 2.6, ww = 5.4;
  g.add(rbox(ww, wh, ww, M.blocks, 0, wy + wh / 2, 0));
  for (let s = 0; s < 4; s++) {
    const side = new THREE.Group();
    for (const x of [-2.45, -1.25, 1.25, 2.45]) {
      side.add(rbox(0.34, wh, 0.16, M.smooth, x, wy + wh / 2, ww / 2 + 0.06, null, { bevel: 0.025 }));
      side.add(rbox(0.5, 0.16, 0.26, M.smooth, x, wy + wh - 0.08, ww / 2 + 0.1, null, { bevel: 0.03 }));
    }
    // Niche: a frame and a deep recess (dark because it is in its own shadow).
    side.add(rbox(1.3, 1.9, 0.2, M.smooth, 0, wy + 1.25, ww / 2 + 0.08, null, { bevel: 0.03 }));
    side.add(rbox(0.86, 1.5, 0.24, M.niche, 0, wy + 1.2, ww / 2 + 0.06, null, { bevel: 0.01 }));
    side.add(rbox(1.5, 0.2, 0.34, M.smooth, 0, wy + 2.25, ww / 2 + 0.14, null, { bevel: 0.05 }));
    side.rotation.y = (s * Math.PI) / 2;
    g.add(side);
  }
  y = wy + wh;
  course(6.2, 0.34, M.smooth, 0.14); // cornice
  for (const [w, h] of [[4.6, 0.85], [3.5, 0.75], [2.5, 0.65]]) {
    course(w, h, M.blocks);
    course(w + 0.3, 0.18, M.smooth, 0.07);
    // Little corner shrines (kutas) on each tier.
    for (const [sx, sz] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) {
      const q = w / 2 - 0.22;
      g.add(rbox(0.46, 0.42, 0.46, M.smooth, sx * q, y + 0.21, sz * q, null, { bevel: 0.04 }));
      const top = turned([[0.0, 0], [0.3, 0], [0.31, 0.08], [0.22, 0.24], [0.05, 0.34], [0.0, 0.36]], M.smooth, 8, true);
      top.position.set(sx * q, y + 0.42, sz * q);
      g.add(top);
    }
  }
  // Neck, octagonal dome, kalasam.
  const neck = turned([[0, 0], [0.95, 0], [0.95, 0.55], [1.05, 0.6], [0, 0.6]], M.blocks, 8, true);
  neck.position.y = y;
  g.add(neck);
  y += 0.6;
  const dome = turned([[0, 0], [1.25, 0], [1.38, 0.18], [1.32, 0.55], [1.05, 0.95], [0.55, 1.22], [0.22, 1.3], [0, 1.31]], M.smooth, 8, true);
  dome.position.y = y;
  g.add(dome);
  y += 1.3;
  const kal = turned([[0, 0], [0.16, 0], [0.24, 0.12], [0.2, 0.26], [0.08, 0.34], [0.1, 0.42], [0.03, 0.62], [0, 0.64]], M.brass, 32);
  kal.position.y = y;
  g.add(kal);
  g.userData.height = y + 0.64;
  return g;
}

/** Sunny courtyard set shared by hook and outro. */
function templeSet(scene) {
  const M = mats();
  const { sun } = realSky(scene, { hdri: SUNNY, sunFrom: [-0.8, 1], target: [0, 3, 0], box: 9, fog: 0.004 });
  ground(scene, "brown_mud_dry", { tile: 3, y: -0.02, fade: [35, 90] });
  scene.add(rbox(18, 0.12, 22, M.paving, 0, 0.0, 0, null, { bevel: 0.02 }));
  const v = vimana();
  v.position.y = 0.06;
  scene.add(v);
  const p = person("Casual_Male", { height: 1.7, colors: { Skin: SKIN.brown, Shirt: 0xf2efe6, Pants: 0xe9e4d6, Hair: 0x161010 } });
  p.group.position.set(5.2, 0.06, 7.2);
  p.group.rotation.y = -0.6;
  scene.add(p.group);
  return { sun, person: p, vimana: v };
}

function hero(c, tl, mode) {
  const scene = new THREE.Scene();
  const set = templeSet(scene);
  const t0 = mode === "end" ? c.s(0) - 0.2 : 0;
  const keys = [
    { t: t0, p: [14, 1.7, 25], l: [0, 4.6, 0] },
    { t: c.e(0) + 0.6, p: [12.5, 1.65, 22.5], l: [0, 4.5, 0] },
  ];
  return {
    scene,
    update(t) {
      glide(keys, t, 38);
      set.person.pose("Idle", t);
    },
  };
}

/** Lotus panel + turned pillar, raking golden-hour light. */
function carve(c) {
  const scene = new THREE.Scene();
  const M = mats();
  realSky(scene, { hdri: GOLD, sunFrom: [-1, 0.45], target: [0, 1, 0], box: 3, background: 0.02 });
  ground(scene, "brown_mud_dry", { tile: 2.5, fade: [14, 40] });
  // The panel stands on a base block, its face to +z.
  scene.add(rbox(1.7, 0.5, 0.7, M.smooth, 0, 0.25, 0, null, { bevel: 0.03 }));
  const panel = new THREE.Group();
  panel.position.set(0, 1.25, 0);
  scene.add(panel);
  panel.add(rbox(1.5, 1.5, 0.32, M.carved, 0, 0, 0, null, { bevel: 0.02 }));
  // Border frame (raised bands).
  for (const [w, h, x, y] of [[1.5, 0.12, 0, 0.69], [1.5, 0.12, 0, -0.69], [0.12, 1.26, 0.69, 0], [0.12, 1.26, -0.69, 0]]) panel.add(rbox(w, h, 0.08, M.carved, x, y, 0.18, null, { bevel: 0.02 }));
  // The lotus: two rings of bevelled petals and a seed pod, cut out of the same stone.
  const petal = (len, wid) => {
    const s = new THREE.Shape();
    s.moveTo(0, 0);
    s.bezierCurveTo(wid, len * 0.25, wid * 0.8, len * 0.75, 0, len);
    s.bezierCurveTo(-wid * 0.8, len * 0.75, -wid, len * 0.25, 0, 0);
    return worldUV(new THREE.ExtrudeGeometry(s, { depth: 0.03, bevelEnabled: true, bevelThickness: 0.025, bevelSize: 0.018, bevelSegments: 4, curveSegments: 18 }));
  };
  const outer = petal(0.5, 0.17), inner = petal(0.34, 0.13);
  for (let i = 0; i < 8; i++) {
    for (const [geo, rot, z] of [[outer, 0, 0.16], [inner, Math.PI / 8, 0.2]]) {
      const m = new THREE.Mesh(geo, M.carved);
      m.rotation.z = (i * Math.PI) / 4 + rot;
      m.position.z = z;
      m.castShadow = m.receiveShadow = true;
      panel.add(m);
    }
  }
  const pod = turned([[0, 0], [0.15, 0], [0.155, 0.025], [0.12, 0.045], [0, 0.05]], M.carved, 40);
  pod.rotation.x = Math.PI / 2;
  pod.position.z = 0.22;
  panel.add(pod);
  // A turned pillar beside it.
  const pillar = turned([[0, 0], [0.32, 0], [0.32, 0.25], [0.26, 0.3], [0.2, 0.45], [0.27, 0.62], [0.2, 0.8], [0.18, 1.6], [0.24, 1.72], [0.2, 1.84], [0.3, 1.95], [0.3, 2.1], [0, 2.1]], M.smooth, 48);
  pillar.position.set(1.55, 0, -0.5);
  scene.add(pillar);
  // Chisel and mallet on the base.
  const chisel = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.016, 0.26, 10), M.iron);
  chisel.rotation.z = Math.PI / 2 - 0.15;
  chisel.position.set(-0.45, 0.515, 0.25);
  chisel.castShadow = true;
  scene.add(chisel);
  const mallet = rbox(0.12, 0.09, 0.09, M.planks, 0.35, 0.545, 0.22, scene, { bevel: 0.015 });
  const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.013, 0.28, 10), M.planks);
  handle.rotation.x = Math.PI / 2;
  handle.position.set(0.35, 0.53, 0.38);
  handle.castShadow = true;
  scene.add(handle);
  blob(scene, 0, 0, 2.4, 1.3, 0.5);
  const keys = [
    { t: c.s(0) - 0.5, p: [-1.5, 1.8, 5.4], l: [0.3, 1.0, 0] },
    { t: c.e(0) + 0.5, p: [1.5, 1.7, 5.2], l: [0.45, 1.0, 0] },
  ];
  return {
    scene,
    update(t) {
      glide(keys, t, 36);
      const a = win(t, at(c, 0, 0.55), c.e(0) + 0.4, 0.3, 0.3);
      ui.label("lotus", "தாமரை", new V3(0, 1.45, 0.25), a, "good");
    },
  };
}

/** Logs on a plank sled, lashed with rope, forest floor. */
function wood(c) {
  const scene = new THREE.Scene();
  const M = mats();
  realSky(scene, { hdri: FOREST, sunFrom: [1, 0.6], target: [0, 0.4, 0], box: 3.5 });
  ground(scene, "forest_leaves_02", { tile: 2.2, fade: [12, 35] });
  // Sled: three planks across two runners.
  for (const z of [-0.45, 0, 0.45]) rbox(3.2, 0.07, 0.4, M.planks, 0, 0.17, z, scene, { bevel: 0.012, uvShift: [z * 3, z * 2] });
  for (const z of [-0.55, 0.55]) rbox(3.6, 0.13, 0.14, M.planks, 0, 0.065, z, scene, { bevel: 0.02, uvShift: [z, 0.5] });
  // Two logs lying on it.
  const logs = [];
  for (const [z, r] of [[-0.27, 0.24], [0.25, 0.26]]) {
    const geo = new THREE.CylinderGeometry(r, r * 1.03, 2.9, 40, 1, true);
    geo.rotateZ(Math.PI / 2);
    const m = new THREE.Mesh(geo, M.bark);
    m.position.set(0, 0.205 + r, z);
    m.castShadow = m.receiveShadow = true;
    scene.add(m);
    for (const sx of [-1, 1]) {
      const cap = new THREE.Mesh(new THREE.CircleGeometry(r * (sx > 0 ? 1.03 : 1) - 0.01, 40), pbr("raw_wooden_floor_01", { repeat: [0.3, 0.3], color: 0xd9b48a, roughness: 1.1 }));
      cap.rotation.y = (sx * Math.PI) / 2;
      cap.position.set(sx * 1.45, 0.205 + r, z);
      cap.receiveShadow = true;
      scene.add(cap);
    }
    logs.push({ z, r });
  }
  // Rope lashings round both logs and the sled, at two places.
  for (const x of [-0.85, 0.85]) {
    const curve = coil([x, 0.47, -0.01], { axis: "x", r: 0.56, width: 0.16, turns: 4 });
    const squash = new THREE.Curve();
    squash.getPoint = (s, out = new THREE.Vector3()) => {
      const p = curve.getPoint(s, out);
      p.z = (p.z + 0.01) * 0.98 - 0.01;
      p.y = 0.47 + (p.y - 0.47) * 0.55;
      return p;
    };
    scene.add(rope(squash, { radius: 0.022 }));
  }
  // A loose rope trailing to the front (the pull rope).
  const pull = new THREE.CatmullRomCurve3([new V3(1.6, 0.18, 0), new V3(2.1, 0.05, 0.25), new V3(2.6, 0.03, 0.9), new V3(2.8, 0.03, 1.6)]);
  scene.add(rope(pull, { radius: 0.024 }));
  blob(scene, 0, 0, 4.2, 1.9, 0.5);
  const keys = [
    { t: c.s(0) - 0.5, p: [4.6, 2.4, 6.0], l: [0.3, 0.45, 0] },
    { t: c.e(0) + 0.5, p: [3.4, 2.2, 5.6], l: [0.45, 0.45, 0] },
  ];
  return {
    scene,
    update(t) {
      glide(keys, t, 38);
    },
  };
}

/** A kattumaram (lashed-log boat) bobbing on the sea, sandy shore in front. */
function sea(c) {
  const scene = new THREE.Scene();
  const M = mats();
  realSky(scene, { hdri: BEACH, sunFrom: [-0.35, -1], target: [-0.6, 0, -6], box: 5 });
  const sand = ground(scene, "coast_sand_01", { tile: 2, fade: [30, 70] });
  sand.rotation.x = -0.05; // dips under the water away from the camera
  sand.position.set(0, -0.05, 4);
  const wtr = water(scene, { y: 0, fade: [60, 160] });
  // The boat: five logs tied side by side, two rope bands.
  const boat = new THREE.Group();
  for (let i = 0; i < 5; i++) {
    const r = 0.15 - Math.abs(i - 2) * 0.012;
    const geo = new THREE.CylinderGeometry(r, r * 0.8, 4.6 - Math.abs(i - 2) * 0.3, 24);
    geo.rotateX(Math.PI / 2);
    const m = new THREE.Mesh(geo, M.bark);
    m.position.set((i - 2) * 0.28, 0.02, 0);
    m.castShadow = m.receiveShadow = true;
    boat.add(m);
  }
  for (const z of [-1.2, 1.1]) {
    const cv = coil([0, 0.02, z], { axis: "z", r: 0.75, width: 0.1, turns: 3 });
    const flat = new THREE.Curve();
    flat.getPoint = (s, out = new THREE.Vector3()) => {
      const p = cv.getPoint(s, out);
      p.y = 0.02 + (p.y - 0.02) * 0.22;
      return p;
    };
    boat.add(rope(flat, { radius: 0.02 }));
  }
  boat.position.set(-0.6, 0, -6);
  boat.rotation.y = 0.5;
  scene.add(boat);
  // A palm trunk at the edge of the frame.
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.22, 7, 24), M.palm);
  trunk.position.set(2.6, 3.3, 1.5);
  trunk.rotation.z = 0.14;
  trunk.castShadow = true;
  scene.add(trunk);
  const keys = [
    { t: c.s(0) - 0.5, p: [1.4, 1.8, 6.5], l: [-0.6, 0.6, -6] },
    { t: c.e(0) + 0.5, p: [0.8, 1.7, 5.2], l: [-0.6, 0.6, -6] },
  ];
  return {
    scene,
    update(t) {
      glide(keys, t, 36);
      wtr.update(t);
      boat.position.y = Math.sin(t * 1.3) * 0.035 - 0.02;
      boat.rotation.z = Math.sin(t * 1.1 + 0.5) * 0.025;
      boat.rotation.x = Math.sin(t * 0.9) * 0.015;
      const a = win(t, at(c, 0, 0.5), c.e(0) + 0.4, 0.25, 0.3);
      if (a > 0.003) ui.draw.push((X, tt) => tick(X, 540, 420, 130, a));
    },
  };
}

export const THUMB = {
  at: 1.4,
  y: 130,
  lines: [
    { text: "இது <em>நிஜமா?</em>", kind: "ink", size: 96 },
    { text: "கருங்கல் <em>கோயில்</em>", kind: "banner", size: 88 },
    { text: "வாங்க <em>பாக்கலாம்</em>", kind: "banner", size: 72, y: 0, color: "#0b1d4a", stroke: "#030a1f", tilt: 0.025 },
  ],
};

export const SCENES = {
  hook: (c, tl) => hero(c, tl, "start"),
  carve,
  wood,
  sea,
  outro: (c, tl) => hero(c, tl, "end"),
};
