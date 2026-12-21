/**
 * Ulagam Ippo 46 "Swamimalai Lost Wax": why Swamimalai casters cover a whole wax idol in clay and put it in the fire.
 * Build-it story: let's make one → beeswax + kungiliyam resin + a little oil, melted together → the whole idol
 * carved in that wax → a wax runner (funnel) under it → fine Kaveri alluvial clay painted on (hedged) → more,
 * coarser layers + iron wire → just a lump of clay now → into the fire (cutaway: look inside) → the wax melts and
 * runs out of the funnel → an idol-shaped hollow is left → copper + zinc + lead melted (1,000 °C+) → poured in
 * through the funnel, it fills the hollow → cooled, the mould is broken → a metal idol comes out → chiselled and
 * polished → the mould is gone, so every idol is one of a kind → Chola bronzes ~1,000 years ago the same way →
 * "Lost Wax Casting" → loops back to the hook (the mould in the fire, cut open, wax inside).
 *
 * REAL look (kit/real.js): hayloft (workshop), golden-hour yard (fire, pour, reveal), sunny courtyard (end).
 * The figure is a simple lamp-bearer (Deepalakshmi-like) on a lotus pedestal, not a deity.
 * Cutaways: clipping planes (world z = 0 cut, plus a level plane for melting/filling). The cut face is the
 * BACK faces of each closed shell drawn with a flat, camera-facing normal (flatCut), so every shell reads as a
 * solid section: outer clay, middle clay, fine inner clay, then wax / hollow / metal inside. 1 unit = 1 m.
 */
import { THREE, V3, ui, camera, renderer, W, H, clamp01, ease, lerp, k, win, fract, hash, glide, sprites, setSprite } from "/core.js";
import { loadReal, realSky, pbr, metal, METAL, rbox, worldUV, ground, blob } from "/kit/real.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { tick, arrow, sparkles, nameTag } from "/kit/icons.js";

const BARN = "hayloft", GOLD = "qwantani_late_afternoon_puresky", SUNNY = "kloofendal_48d_partly_cloudy_puresky";
renderer.localClippingEnabled = true;

export async function preload() {
  await loadReal({
    hdri: [BARN, GOLD, SUNNY],
    tex: ["raw_wooden_floor_01", "clay_plaster", "brown_mud_dry", "clay_floor_001", "bark_brown_02", "sandstone_blocks_05", "rust_coarse_01", "granite_tile_04", "rock_01", "cracked_red_ground"],
  });
}

// ───────────── helpers ─────────────
const at = (c, i, f) => c.s(i) + (c.e(i) - c.s(i)) * f;
const screen = (v) => {
  const p = v.clone().project(camera);
  return { x: ((p.x + 1) / 2) * W, y: ((1 - p.y) / 2) * H };
};
/** Round UVs in metres: u = arc length at radius R (seam at the back, -z), v = height. Use with pbr tile. */
function cylUV(geo, R = 0.17) {
  const p = geo.attributes.position;
  const uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) {
    uv[i * 2] = Math.atan2(p.getX(i), p.getZ(i)) * R;
    uv[i * 2 + 1] = p.getY(i);
  }
  geo.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
  return geo;
}
const lat = (pts, seg = 48) => new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), seg);
function mesh(g, m, shadow = true) {
  const o = new THREE.Mesh(g, m);
  o.castShadow = o.receiveShadow = shadow;
  return o;
}
/** A plane that keeps z <= c (the cut) and one that keeps y <= c / y >= c (levels). Set .constant per frame. */
const cutPlane = () => new THREE.Plane(new V3(0, 0, -1), 10);
const below = () => new THREE.Plane(new V3(0, -1, 0), 10);
const above = () => new THREE.Plane(new V3(0, 1, 0), 10);

/**
 * Makes a material draw a closed shell's inside as a flat section: BackSide, normal = facing the camera's +z cut,
 * colour photo mapped flat on world x/y. Use with the z cut plane: the far inside wall then reads as the cut face.
 */
function flatCut(mat, scale = 3) {
  mat.side = THREE.BackSide;
  mat.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vCutW;")
      .replace("#include <project_vertex>", "#include <project_vertex>\nvCutW = (modelMatrix * vec4(transformed, 1.0)).xyz;");
    sh.fragmentShader = sh.fragmentShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vCutW;")
      .replace("#include <map_fragment>", `#ifdef USE_MAP\n  diffuseColor *= texture2D(map, vCutW.xy * ${scale.toFixed(3)} + vec2(0.31, 0.17));\n#endif`)
      .replace("#include <normal_fragment_maps>", "#include <normal_fragment_maps>\n  normal = normalize((viewMatrix * vec4(0.0, 0.0, 1.0, 0.0)).xyz);");
  };
  mat.customProgramCacheKey = () => `flatcut${scale}`;
  return mat;
}

// ───────────── the figure (lamp-bearer on a lotus pedestal), origin = pedestal bottom ─────────────
const FIG_TOP = 0.585;
const RUN = 0.1; // runner (funnel) length under the pedestal
const GEO = new Map();
/** The figure as one geometry. runner: add the wax funnel under the pedestal; pad: grow every part (clay coat). */
function figGeo({ runner = false, pad = 0, lamp = true } = {}) {
  const key = `${runner}|${pad}|${lamp}`;
  if (GEO.has(key)) return GEO.get(key);
  const parts = [];
  const add = (g) => parts.push(g.index ? g : g);
  // Lotus pedestal.
  add(lat([[0, 0], [0.085, 0], [0.085, 0.018], [0.07, 0.026], [0.08, 0.04], [0.06, 0.052], [0.064, 0.062], [0, 0.062]], 40));
  // Feet, then the legs in a close saree: narrow ankles, knees, wide hips (Chola-bronze silhouette).
  for (const s of [-1, 1]) add(new THREE.SphereGeometry(0.016, 14, 10).scale(0.8, 0.5, 1.6).translate(s * 0.014, 0.068, 0.018));
  add(lat([[0, 0.062], [0.024, 0.062], [0.027, 0.09], [0.03, 0.14], [0.034, 0.19], [0.044, 0.24], [0.054, 0.28], [0.052, 0.305], [0.034, 0.33], [0, 0.33]], 36).scale(1, 1, 0.7));
  add(new THREE.TorusGeometry(0.05, 0.005, 8, 36).rotateX(Math.PI / 2).scale(1, 1, 0.72).translate(0, 0.296, 0));
  // Hip sash hanging in a loop at the front, ribbons down the sides, a pleat strip down the front.
  add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new V3(-0.05, 0.29, 0.012), new V3(-0.03, 0.25, 0.036), new V3(0, 0.232, 0.042), new V3(0.03, 0.25, 0.036), new V3(0.05, 0.29, 0.012)]), 24, 0.0045, 6, false));
  for (const s of [-1, 1]) add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new V3(s * 0.052, 0.29, 0), new V3(s * 0.05, 0.24, 0.004), new V3(s * 0.044, 0.18, 0.006), new V3(s * 0.04, 0.13, 0.004)]), 16, 0.004, 6, false));
  add(new THREE.BoxGeometry(0.016, 0.2, 0.006).translate(0, 0.17, 0.024));
  // Torso, neck, head with a tall crown (karanda mukuta), a bun, a necklace.
  add(lat([[0, 0.3], [0.036, 0.3], [0.03, 0.33], [0.035, 0.36], [0.044, 0.385], [0.05, 0.405], [0.032, 0.42], [0.014, 0.428], [0, 0.428]], 36).scale(1, 1, 0.72));
  for (const s of [-1, 1]) add(new THREE.SphereGeometry(0.006, 10, 8).translate(s * 0.031, 0.458, 0.002));
  add(new THREE.CylinderGeometry(0.012, 0.014, 0.035, 14).translate(0, 0.44, 0));
  add(new THREE.SphereGeometry(0.032, 24, 18).scale(0.92, 1.12, 0.95).translate(0, 0.468, 0.004));
  add(lat([[0, 0.488], [0.029, 0.488], [0.025, 0.502], [0.027, 0.512], [0.019, 0.532], [0.02, 0.542], [0.011, 0.566], [0.004, FIG_TOP - 0.004], [0, FIG_TOP]], 28));
  add(new THREE.SphereGeometry(0.017, 16, 12).translate(0, 0.468, -0.03));
  add(new THREE.TorusGeometry(0.03, 0.0045, 8, 32).rotateX(Math.PI / 2 - 0.5).translate(0, 0.405, 0.014));
  // Arms: shoulders → elbows → hands together in front, holding the lamp.
  for (const s of [-1, 1]) {
    const curve = new THREE.CatmullRomCurve3([new V3(s * 0.045, 0.405, 0), new V3(s * 0.058, 0.375, 0.004), new V3(s * 0.058, 0.34, 0.018), new V3(s * 0.036, 0.345, 0.05), new V3(s * 0.016, 0.352, 0.062)]);
    add(new THREE.TubeGeometry(curve, 20, 0.0095, 8, false));
    add(new THREE.SphereGeometry(0.0115, 12, 10).translate(s * 0.014, 0.353, 0.064));
    add(new THREE.SphereGeometry(0.0105, 12, 10).translate(s * 0.046, 0.403, 0));
  }
  if (lamp) add(lat([[0, 0.0], [0.012, 0.0], [0.03, 0.01], [0.036, 0.018], [0.033, 0.02], [0.026, 0.013], [0, 0.009]], 28).translate(0, 0.362, 0.072));
  if (runner) add(new THREE.CylinderGeometry(0.02, 0.042, RUN, 24).translate(0, -RUN / 2, 0));
  let g = mergeGeometries(parts.map((p) => {
    const q = p.index ? p.toNonIndexed() : p;
    for (const a of Object.keys(q.attributes)) if (!["position", "normal", "uv"].includes(a)) q.deleteAttribute(a);
    return q;
  }));
  if (pad) {
    const pos = g.attributes.position, nor = g.attributes.normal;
    for (let i = 0; i < pos.count; i++) pos.setXYZ(i, pos.getX(i) + nor.getX(i) * pad, pos.getY(i) + nor.getY(i) * pad, pos.getZ(i) + nor.getZ(i) * pad);
  }
  g = worldUV(g);
  GEO.set(key, g);
  return g;
}

// ───────────── the clay mould: three shells round the figure (origin = pedestal bottom) ─────────────
const MOULD = [[0.046, -RUN - 0.004], [0.1, -0.1], [0.152, -0.072], [0.185, -0.01], [0.2, 0.09], [0.205, 0.2], [0.2, 0.32], [0.185, 0.43], [0.16, 0.52], [0.122, 0.6], [0.07, 0.65], [0, 0.668]];
const MID = 0.28; // the mould's middle (pivot for turning it)
function mouldGeo(s = 1, seg = 64, phi = [0, Math.PI * 2]) {
  const key = `m${s}|${seg}|${phi}`;
  if (GEO.has(key)) return GEO.get(key);
  const pts = MOULD.map(([r, y], i) => new THREE.Vector2(i === 0 ? r : r * s, i === MOULD.length - 1 ? y - (1 - s) * 0.12 : y));
  const g = cylUV(new THREE.LatheGeometry(pts, seg, phi[0], phi[1]));
  GEO.set(key, g);
  return g;
}

let MAT = null;
/** Materials once. */
function mats() {
  if (MAT) return MAT;
  MAT = {
    table: pbr("raw_wooden_floor_01", { tile: 1.2 }),
    floor: pbr("raw_wooden_floor_01", { tile: 2.2, color: 0x8a7a68 }),
    wax: new THREE.MeshPhysicalMaterial({ color: 0x4a2008, roughness: 0.38, clearcoat: 0.5, clearcoatRoughness: 0.35 }),
    waxLight: new THREE.MeshPhysicalMaterial({ color: 0xc07a2a, roughness: 0.35, clearcoat: 0.5 }),
    resin: new THREE.MeshPhysicalMaterial({ color: 0xc89a48, roughness: 0.3, clearcoat: 0.8 }),
    oil: new THREE.MeshStandardMaterial({ color: 0x7a5410, roughness: 0.08 }),
    brass: metal(METAL.brass, { roughness: 0.3, scratches: "rust_coarse_01", tile: 0.3 }),
    iron: pbr("rust_coarse_01", { tile: 0.3, color: 0x6a625c, metalness: 0.5, roughness: 1 }),
    wire: pbr("rust_coarse_01", { repeat: [8, 1], metalness: 0.6, roughness: 0.8 }),
    pot: pbr("clay_plaster", { tile: 0.35, color: 0xb06a42 }),
    fine: pbr("clay_plaster", { tile: 0.25, color: 0x8f877c }),
    midClay: pbr("clay_plaster", { tile: 0.3, color: 0xa87650 }),
    outer: pbr("brown_mud_dry", { tile: 0.45, color: 0xc9a88a }),
    fired: pbr("brown_mud_dry", { tile: 0.45, color: 0xb07658 }),
    brick: pbr("sandstone_blocks_05", { tile: 0.9, color: 0xb86a48 }),
    log: pbr("bark_brown_02", { repeat: [2, 1] }),
    ash: pbr("brown_mud_dry", { tile: 0.6, color: 0x5a524c }),
    ember: new THREE.MeshStandardMaterial({ color: 0x1a0a04, emissive: 0xff3a08, emissiveIntensity: 1.6, roughness: 0.9 }),
    coal: new THREE.MeshStandardMaterial({ color: 0x141210, roughness: 0.95 }),
    granite: pbr("rock_01", { tile: 0.8, color: 0xc8c4bc }),
    paving: pbr("granite_tile_04", { tile: 2.4, color: 0xd2cec6 }),
    copper: metal(METAL.copper, { roughness: 0.4 }),
    zinc: metal(0xb9bcc0, { roughness: 0.45 }),
    lead: metal(0x6d7178, { roughness: 0.55 }),
    crucible: pbr("clay_plaster", { tile: 0.25, color: 0x6e5a4c }),
    flame: new THREE.MeshBasicMaterial({ color: 0xffc860 }),
  };
  return MAT;
}

/** Section materials for one scene (their clip planes are this scene's own). */
function sectionMats(cut, waxLevel, metalLevel) {
  return {
    outer: Object.assign(pbr("brown_mud_dry", { tile: 0.45, color: 0xb98a6a }), { clippingPlanes: [cut], clipShadows: true }),
    outerCut: Object.assign(flatCut(pbr("brown_mud_dry", { color: 0xa07a5c, normalScale: 0 }), 3.2), { clippingPlanes: [cut] }),
    midCut: Object.assign(flatCut(pbr("clay_plaster", { color: 0xa0684a, normalScale: 0 }), 3.5), { clippingPlanes: [cut] }),
    fineCut: Object.assign(flatCut(pbr("clay_plaster", { color: 0x8a8478, normalScale: 0 }), 5), { clippingPlanes: [cut] }),
    hollow: new THREE.MeshStandardMaterial({ color: 0x4a3426, roughness: 0.95, side: THREE.BackSide, clippingPlanes: [cut] }),
    wax: Object.assign(flatCut(new THREE.MeshStandardMaterial({ color: 0xa8761e, roughness: 0.5 })), { clippingPlanes: [cut, waxLevel], polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 }),
    metal: Object.assign(flatCut(new THREE.MeshStandardMaterial({ color: 0x5a3010, metalness: 0.3, roughness: 0.4, emissive: 0xff3c00, emissiveIntensity: 1 })), { clippingPlanes: [cut, metalLevel], polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 }),
  };
}

/**
 * The mould as a cut-open model in a group whose pivot is the mould's middle: outer shell (+ its cut), middle and
 * fine layers (cut only), the figure as wax / hollow / metal sections. turn = rotation about z.
 */
function sectionMould(scene, S) {
  const g = new THREE.Group();
  const inner = new THREE.Group();
  inner.position.y = -MID;
  g.add(inner);
  const outer = mesh(mouldGeo(1), S.outer);
  inner.add(outer);
  inner.add(mesh(mouldGeo(1), S.outerCut, false));
  inner.add(mesh(mouldGeo(0.86), S.midCut, false));
  inner.add(mesh(figGeo({ runner: true, pad: 0.007 }), S.fineCut, false));
  const hollow = mesh(figGeo({ runner: true }), S.hollow, false);
  const wax = mesh(figGeo({ runner: true }), S.wax, false);
  const met = mesh(figGeo({ runner: true }), S.metal, false);
  inner.add(hollow, wax, met);
  scene.add(g);
  return { group: g, outer, wax, metal: met, hollow };
}

// ───────────── sets ─────────────
/** The workshop: a wooden table (top y = 0.75) in the barn. */
function workshop(scene) {
  const M = mats();
  realSky(scene, { hdri: BARN, sunFrom: [-1, 0.8], target: [0, 0.9, 0], box: 1.6, background: 0.04, capShade: 0.4 });
  ground(scene, M.floor, { fade: null, size: 30 });
  rbox(1.8, 0.06, 0.9, M.table, -0.1, 0.72, 0, scene, { bevel: 0.01 });
  for (const [x, z] of [[-0.92, -0.38], [0.72, -0.38], [-0.92, 0.38], [0.72, 0.38]]) rbox(0.07, 0.69, 0.07, M.table, x, 0.345, z, scene, { bevel: 0.01, uvShift: [x, z] });
  blob(scene, -0.1, 0, 2.2, 1.2, 0.45);
  // The figure's stand: two blocks with a gap for the funnel.
  for (const x of [-0.075, 0.075]) rbox(0.06, 0.11, 0.16, M.table, x, 0.805, 0, scene, { bevel: 0.008, uvShift: [x * 3, 0.4] });
}
const FIG_Y = 0.86; // figure origin on the stand

/** The golden-hour yard with a fire pit (logs, embers, glow); the mould rests over it. */
function fireYard(scene, { pit = [0, 0, 0], glow = true, R = 0.4 } = {}) {
  const M = mats();
  realSky(scene, { hdri: GOLD, sunFrom: [-0.7, 1], target: [0, 0.4, 0], box: 1.6, fog: 0.01, background: 0.03 });
  ground(scene, "brown_mud_dry", { tile: 1.6, fade: [10, 40] });
  const [px, , pz] = pit;
  // Ring of fire bricks.
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    const b = rbox(0.2, 0.1, 0.1, M.brick, px + Math.cos(a) * R, 0.05, pz + Math.sin(a) * R, scene, { bevel: 0.012, uvShift: [i * 0.37, i * 0.21] });
    b.rotation.y = -a + Math.PI / 2;
  }
  // Ash bed, logs and dung cakes, glowing embers.
  const ash = mesh(new THREE.CircleGeometry(R - 0.02, 32).rotateX(-Math.PI / 2), M.ash, false);
  ash.position.set(px, 0.006, pz);
  ash.receiveShadow = true;
  scene.add(ash);
  for (let i = 0; i < 5; i++) {
    const lg = mesh(new THREE.CylinderGeometry(0.035, 0.04, R * 1.5, 14).rotateZ(Math.PI / 2), M.log);
    lg.rotation.y = i * 0.66 + 0.2;
    lg.position.set(px + (hash(i, 3) - 0.5) * 0.1, 0.04 + (i % 2) * 0.06, pz + (hash(i, 4) - 0.5) * 0.1);
    scene.add(lg);
  }
  const embers = [];
  for (let i = 0; i < 40; i++) {
    const e = mesh(new THREE.DodecahedronGeometry(0.01 + hash(i, 5) * 0.012, 1), i % 3 === 2 ? M.coal : M.ember, false);
    const a = hash(i, 6) * Math.PI * 2, r = Math.sqrt(hash(i, 7)) * R * 0.75;
    e.position.set(px + Math.cos(a) * r, 0.02 + hash(i, 8) * 0.1, pz + Math.sin(a) * r);
    e.rotation.set(hash(i, 9) * 3, hash(i, 10) * 3, 0);
    scene.add(e);
    embers.push(e);
  }
  const fl = sprites(scene, 30, { color: 0xff6a1a, blending: THREE.AdditiveBlending });
  const light = new THREE.PointLight(0xff7a30, 0, 3, 1.4);
  light.position.set(px, 0.22, pz + 0.05);
  scene.add(light);
  return {
    /** Flames flicker: additive glow puffs rising off the embers (pure function of t). */
    update(t, a = 1) {
      fl.forEach((s, i) => {
        const u = fract(t * (0.6 + hash(i, 11) * 0.5) + hash(i, 12));
        const ang = hash(i, 13) * Math.PI * 2, r = Math.sqrt(hash(i, 14)) * R * 0.7;
        setSprite(s, px + Math.cos(ang) * r, 0.05 + u * 0.3, pz + Math.sin(ang) * r, 0.1 + (1 - u) * 0.16, a * 0.8 * Math.sin(u * Math.PI));
      });
      light.intensity = a * (glow ? 4 + 0.7 * Math.sin(t * 11) + 0.4 * Math.sin(t * 23 + 1) : 0);
    },
  };
}

// ───────────── hook + outro: the mould cut open, lying slanted over the fire, wax inside, wax dripping out ─────────────
const TILT = 0.9;
const MPOS = new V3(0, 0.6, 0);
/** The runner mouth in world space for a mould at `pos`, turned `turn` (z). */
const mouthOf = (pos, turn) => {
  const d = -RUN - MID;
  return new V3(pos.x - Math.sin(turn) * d, pos.y + Math.cos(turn) * d, pos.z);
};

function fireStage(scene, cut, waxLevel, metalLevel) {
  const M = mats();
  const yard = fireYard(scene, { pit: [-0.18, 0, -0.02], R: 0.3 });
  // Two brick piers hold the mould over the fire.
  for (const [x, h] of [[-0.36, 0.44], [0.08, 0.3]]) rbox(0.12, h, 0.16, M.brick, x, h / 2, -0.02, scene, { bevel: 0.012, uvShift: [x * 2, h] });
  const S = sectionMats(cut, waxLevel, metalLevel);
  const md = sectionMould(scene, S);
  md.group.position.copy(MPOS);
  md.group.rotation.z = TILT;
  // A brass pan catches the wax.
  const mouth = mouthOf(MPOS, TILT);
  const pan = mesh(lat([[0, 0], [0.065, 0], [0.09, 0.035], [0.094, 0.045], [0.088, 0.045], [0.082, 0.035], [0, 0.008]], 40), M.brass);
  pan.position.set(mouth.x + 0.04, 0, 0.0);
  scene.add(pan);
  const pool = mesh(new THREE.CylinderGeometry(0.08, 0.066, 0.012, 36), mats().waxLight, false);
  pool.position.set(pan.position.x, 0.012, 0);
  scene.add(pool);
  blob(scene, pan.position.x, 0, 0.26, 0.26, 0.5);
  const drops = [];
  for (let i = 0; i < 5; i++) {
    const d = mesh(new THREE.SphereGeometry(0.006, 12, 8).scale(1, 1.6, 1), mats().waxLight, false);
    scene.add(d);
    drops.push(d);
  }
  return {
    md, S, yard, mouth, pan, pool,
    /** Wax drips from the mouth into the pan; rate 0–1; pool level 0–1. */
    drip(t, rate, fill) {
      drops.forEach((d, i) => {
        const u = fract(t * 1.6 + i / drops.length);
        d.visible = rate > 0.02 && hash(Math.floor(t * 1.6 + i / drops.length) * 7 + i, 3) < rate + 0.15;
        d.position.set(mouth.x + 0.004, lerp(mouth.y - 0.01, 0.04, u * u), 0.0);
      });
      pool.scale.y = Math.max(0.05, fill);
      pool.position.y = 0.008 + 0.006 * Math.max(0.05, fill);
      pool.visible = fill > 0.01;
    },
  };
}

function hero(c, tl, mode) {
  const scene = new THREE.Scene();
  const cut = cutPlane(), wl = below(), ml = below();
  const st = fireStage(scene, cut, wl, ml);
  cut.constant = 0;
  ml.constant = -10; // no metal
  const t0 = mode === "end" ? c.s(0) - 0.2 : 0;
  const keys = [
    { t: t0, p: [0.0, 0.86, 2.5], l: [-0.06, 0.6, 0] },
    { t: c.e(0) + 0.6, p: [-0.02, 0.83, 2.25], l: [-0.06, 0.58, 0] },
  ];
  const figC = new V3(MPOS.x - 0.12, MPOS.y + 0.09, 0.02);
  const clayP = new V3(MPOS.x + 0.236, MPOS.y - 0.02, 0.02);
  return {
    scene,
    update(t) {
      glide(keys, t, 36);
      st.yard.update(t);
      // The top of the wax just starts to go: a few drops already falling.
      wl.constant = 0.8 - 0.05 * clamp01((t - t0) / 6);
      st.drip(t, 0.6, 0.35);
      const a = win(t, c.s(0) + 2.4, c.e(0) + 0.6, 0.3, 0.3);
      ui.label("wax", "மெழுகு சிலை", figC, a, "");
      ui.label("clay", "மண்", clayP, win(t, c.s(0) + 2.7, c.e(0) + 0.6, 0.3, 0.3), "cool");
    },
  };
}

// ───────────── wax: lines 2-5 (ingredients → melt → carve the idol → the runner) ─────────────
function wax(c) {
  const scene = new THREE.Scene();
  const M = mats();
  workshop(scene);
  // Ingredients on the left of the table.
  const cake = mesh(new THREE.CylinderGeometry(0.06, 0.064, 0.035, 32), M.waxLight);
  const CAKE = new V3(-0.62, 0.77, 0.16);
  scene.add(cake);
  const lumps = [];
  for (let i = 0; i < 6; i++) {
    const l = mesh(new THREE.IcosahedronGeometry(0.016 + hash(i, 2) * 0.01, 1).scale(1, 0.7, 1), M.resin);
    l.userData.p = new V3(-0.45 + (hash(i, 3) - 0.5) * 0.08, 0.762, 0.22 + (hash(i, 4) - 0.5) * 0.06);
    l.rotation.set(hash(i, 5) * 3, hash(i, 6) * 3, 0);
    scene.add(l);
    lumps.push(l);
  }
  const cup = mesh(lat([[0, 0], [0.03, 0], [0.04, 0.03], [0.042, 0.045], [0.038, 0.045], [0.034, 0.03], [0, 0.006]], 32), M.brass);
  const CUP = new V3(-0.3, 0.75, 0.2);
  cup.position.copy(CUP);
  scene.add(cup);
  const oil = mesh(new THREE.CircleGeometry(0.036, 28).rotateX(-Math.PI / 2), M.oil, false);
  oil.position.set(CUP.x, CUP.y + 0.034, CUP.z);
  scene.add(oil);
  // The melting pot (on a little brass brazier with embers).
  const POT = new V3(-0.48, 0.75, -0.14);
  const brazier = mesh(lat([[0, 0], [0.08, 0], [0.11, 0.06], [0.115, 0.07], [0, 0.07]], 36), M.iron);
  brazier.position.copy(POT);
  scene.add(brazier);
  for (let i = 0; i < 7; i++) {
    const e = mesh(new THREE.DodecahedronGeometry(0.016, 0), M.ember, false);
    e.position.set(POT.x + (hash(i, 1) - 0.5) * 0.12, POT.y + 0.07, POT.z + (hash(i, 2) - 0.5) * 0.12);
    scene.add(e);
  }
  const pot = mesh(cylUV(lat([[0, 0.0], [0.07, 0.005], [0.1, 0.05], [0.1, 0.09], [0.088, 0.12], [0.094, 0.13], [0.086, 0.132], [0.08, 0.122], [0.09, 0.09], [0.09, 0.05], [0.065, 0.012], [0, 0.01]], 40)), M.pot);
  pot.position.set(POT.x, POT.y + 0.07, POT.z);
  scene.add(pot);
  const melt = mesh(new THREE.CylinderGeometry(0.086, 0.07, 0.01, 36), M.wax, false);
  scene.add(melt);
  // The wax idol (revealed bottom → top, "carved"), and the runner that slides in under it.
  const reveal = below();
  const waxMat = M.wax.clone();
  waxMat.clippingPlanes = [reveal];
  waxMat.clipShadows = true;
  const fig = mesh(figGeo({}), waxMat);
  fig.position.set(0, FIG_Y, 0);
  scene.add(fig);
  const runner = mesh(new THREE.CylinderGeometry(0.02, 0.042, RUN, 24), M.wax);
  scene.add(runner);
  const tool = mesh(new THREE.CylinderGeometry(0.004, 0.006, 0.16, 8).rotateZ(1.1), M.table);
  scene.add(tool);
  const tPour = at(c, 1, 0.62);
  const tC0 = at(c, 2, 0.1), tC1 = at(c, 2, 0.85);
  const tR0 = at(c, 3, 0.15), tR1 = at(c, 3, 0.5);
  const keys = [
    { t: c.s(0) - 0.5, p: [0.5, 1.5, 2.7], l: [-0.22, 0.98, 0] },
    { t: c.e(0), p: [0.2, 1.4, 2.2], l: [-0.3, 0.92, 0] },
    { t: at(c, 1, 0.5), p: [-0.3, 1.25, 1.3], l: [-0.45, 0.82, 0.05] },
    { t: c.e(1) + 0.2, p: [-0.22, 1.27, 1.35], l: [-0.4, 0.84, 0] },
    { t: at(c, 2, 0.45), p: [0.28, 1.28, 1.7], l: [0, 1.13, 0] },
    { t: c.e(2), p: [0.3, 1.25, 1.6], l: [0, 1.12, 0] },
    { t: at(c, 3, 0.5), p: [0.42, 1.12, 1.8], l: [0, 1.02, 0] },
    { t: c.e(3) + 0.5, p: [0.45, 1.15, 1.9], l: [0, 1.06, 0] },
  ];
  return {
    scene,
    update(t) {
      glide(keys, t, 36);
      // Line 3: wax cake, resin and oil slide into the pot; the melt rises.
      const m = k(t, tPour - 0.6, tPour + 0.9);
      const into = (p, f, s) => {
        const q = new V3(lerp(p.x, POT.x, f), p.y + Math.sin(f * Math.PI) * 0.12 + f * 0.1, lerp(p.z, POT.z, f));
        return q;
      };
      const show = (o, f) => {
        o.visible = f < 0.98;
        o.scale.setScalar(Math.max(0.001, 1 - Math.max(0, f - 0.6) / 0.4));
      };
      cake.position.copy(into(CAKE, k(t, tPour - 0.6, tPour), 1));
      show(cake, k(t, tPour - 0.6, tPour));
      lumps.forEach((l, i) => {
        const f = k(t, tPour - 0.3 + i * 0.05, tPour + 0.3 + i * 0.05);
        l.position.copy(into(l.userData.p, f));
        show(l, f);
      });
      oil.visible = t < tPour + 0.4;
      cup.rotation.z = Math.sin(k(t, tPour + 0.1, tPour + 0.7) * Math.PI) * 0.9;
      melt.visible = m > 0.01;
      melt.position.set(POT.x, POT.y + 0.07 + 0.02 + 0.07 * m, POT.z);
      const la = win(t, at(c, 1, 0.05), tPour - 0.3, 0.25, 0.25);
      ui.label("cake", "தேன் மெழுகு", CAKE.clone().add(new V3(0, 0.03, 0)), la, "");
      ui.label("resin", "குங்கிலியம்", new V3(-0.45, 0.78, 0.22), win(t, at(c, 1, 0.15), tPour - 0.2, 0.25, 0.25), "good");
      ui.label("oil", "எண்ணெய்", CUP.clone().add(new V3(0, 0.05, 0)), win(t, at(c, 1, 0.25), tPour, 0.25, 0.25), "cool");
      ui.label("melt", "மெழுகு கலவை", new V3(POT.x, POT.y + 0.22, POT.z), win(t, tPour + 0.9, c.e(1) + 0.3, 0.25, 0.25), "hot");
      // Line 4: the idol appears from the bottom up (carved), a wooden tool at the line.
      const r = k(t, tC0, tC1);
      reveal.constant = FIG_Y - 0.002 + (FIG_TOP + 0.01) * r;
      fig.visible = r > 0.005;
      tool.visible = r > 0.005 && r < 0.995;
      tool.position.set(0.09 + Math.sin(t * 9) * 0.01, reveal.constant + 0.01, 0.08);
      ui.label("idol", "மெழுகு சிலை", new V3(0, FIG_Y + FIG_TOP * 0.8, 0.05), win(t, tC1 - 0.2, c.e(2) + 0.3, 0.25, 0.25), "");
      // Line 5: the runner slides in under the pedestal.
      const rr = k(t, tR0, tR1);
      runner.visible = rr > 0.001;
      runner.position.set(0, FIG_Y - RUN / 2, (1 - rr) * 0.35);
      const RM = new V3(0, FIG_Y - RUN + 0.02, 0.04);
      ui.label("run", "மெழுகு குழாய்", RM, win(t, tR1, c.e(3) + 0.5, 0.25, 0.25), "hot");
      const aa = win(t, tR1, c.e(3) + 0.5, 0.25, 0.25);
      if (aa > 0.003)
        ui.draw.push((X) => {
          const p = screen(RM);
          arrow(X, p.x + 230, p.y + 60, Math.PI, 150, aa, "#ffd34d", 28);
        });
    },
  };
}

// ───────────── clay: lines 6-8 (fine clay painted on → coarser layers + wire → just a lump) ─────────────
function clay(c) {
  const scene = new THREE.Scene();
  const M = mats();
  workshop(scene);
  const l1 = above(), l2 = above(), l3 = above();
  const mk = (base, plane) => {
    const m = base.clone();
    m.clippingPlanes = [plane];
    m.clipShadows = true;
    return m;
  };
  const fig = mesh(figGeo({ runner: true }), M.wax);
  fig.position.set(0, FIG_Y, 0);
  scene.add(fig);
  const coat = mesh(figGeo({ runner: true, pad: 0.006 }), mk(M.fine, l1));
  coat.position.copy(fig.position);
  scene.add(coat);
  const mid = mesh(mouldGeo(0.86), mk(M.midClay, l2));
  mid.position.copy(fig.position);
  scene.add(mid);
  const out = mesh(mouldGeo(1), mk(M.outer, l3));
  out.position.copy(fig.position);
  scene.add(out);
  // Iron wire bands round the lump.
  const wires = [0.06, 0.24, 0.42].map((y) => {
    const r = { 0.06: 0.202, 0.24: 0.206, 0.42: 0.19 }[y];
    const w = mesh(new THREE.TorusGeometry(r, 0.0032, 6, 64).rotateX(Math.PI / 2), M.iron);
    w.position.set(0, FIG_Y + y, 0);
    scene.add(w);
    return w;
  });
  // A bowl of the fine river clay beside it.
  const bowl = mesh(cylUV(lat([[0, 0], [0.06, 0], [0.1, 0.05], [0.104, 0.058], [0.096, 0.058], [0.09, 0.05], [0.055, 0.008], [0, 0.008]], 36)), M.pot);
  bowl.position.set(-0.36, 0.75, 0.1);
  scene.add(bowl);
  const slip = mesh(new THREE.CircleGeometry(0.088, 32).rotateX(-Math.PI / 2), M.fine, false);
  slip.position.set(-0.36, 0.75 + 0.045, 0.1);
  scene.add(slip);
  const TOP = FIG_Y + 0.67, BOT = FIG_Y - RUN - 0.01;
  const t1a = at(c, 0, 0.45), t1b = c.e(0) + 0.2;
  const t2a = at(c, 1, 0.05), t2b = at(c, 1, 0.4), t3a = at(c, 1, 0.42), t3b = at(c, 1, 0.75), tW = at(c, 1, 0.8);
  const keys = [
    { t: c.s(0) - 0.5, p: [-0.1, 1.3, 1.9], l: [-0.16, 1.0, 0] },
    { t: at(c, 0, 0.5), p: [0.2, 1.32, 1.9], l: [-0.02, 1.12, 0] },
    { t: c.e(1), p: [0.35, 1.35, 2.0], l: [0, 1.12, 0] },
    { t: c.e(2) + 0.5, p: [-0.25, 1.4, 2.0], l: [0, 1.12, 0] },
  ];
  return {
    scene,
    update(t) {
      glide(keys, t, 36);
      l1.constant = -lerp(TOP, BOT, k(t, t1a, t1b));
      l2.constant = -lerp(TOP + 0.02, BOT, k(t, t2a, t2b));
      l3.constant = -lerp(TOP + 0.02, BOT, k(t, t3a, t3b));
      mid.visible = t > t2a;
      out.visible = t > t3a;
      fig.visible = t < t2b + 0.1;
      coat.visible = t < t3b + 0.1;
      wires.forEach((w, i) => {
        const f = k(t, tW + i * 0.15, tW + i * 0.15 + 0.35);
        w.visible = f > 0.01;
        w.position.y = FIG_Y + [0.06, 0.24, 0.42][i] + (1 - f) * 0.25;
      });
      ui.label("silt", "காவிரி வண்டல் மண்", new V3(-0.36, 0.82, 0.1), win(t, at(c, 0, 0.1), c.e(0) + 0.2, 0.25, 0.25), "cool");
      ui.label("L1", "1. மெல்லிய மண்", new V3(0.02, FIG_Y + 0.47, 0.04), win(t, t1b - 0.3, t2a + 0.2, 0.25, 0.2), "good");
      ui.label("L2", "2. களிமண் + மணல்", new V3(0.08, FIG_Y + 0.5, 0.1), win(t, t2b - 0.2, t3a + 0.25, 0.2, 0.2), "");
      ui.label("L3", "3. கெட்டி மண்", new V3(0.1, FIG_Y + 0.52, 0.12), win(t, t3b - 0.2, c.e(1) + 0.3, 0.2, 0.25), "hot");
      ui.label("wire", "கம்பி", new V3(0.16, FIG_Y + 0.24, 0.06), win(t, tW + 0.5, c.e(1) + 0.3, 0.2, 0.25), "cool");
      const q = win(t, at(c, 2, 0.35), c.e(2) + 0.6, 0.25, 0.3);
      ui.label("where", "சிலை எங்கே?", new V3(0, FIG_Y + 0.62, 0.05), q, "hot");
    },
  };
}

// ───────────── fire: lines 9-11 (into the fire, cut open, wax melts and runs out, a hollow is left) ─────────────
function fire(c) {
  const scene = new THREE.Scene();
  const cut = cutPlane(), wl = below(), ml = below();
  const st = fireStage(scene, cut, wl, ml);
  ml.constant = -10;
  const tDown0 = c.s(0) - 0.4, tDown1 = at(c, 0, 0.15);
  const tCut0 = at(c, 0, 0.45), tCut1 = at(c, 0, 0.95);
  const tM0 = at(c, 1, 0.05), tM1 = at(c, 2, 0.15);
  const keys = [
    { t: c.s(0) - 0.4, p: [0.7, 1.0, 3.1], l: [0, 0.45, 0] },
    { t: at(c, 0, 0.6), p: [0.25, 0.82, 2.6], l: [0.02, 0.5, 0] },
    { t: c.e(1), p: [0.12, 0.76, 2.25], l: [0.04, 0.48, 0] },
    { t: c.e(2) + 0.5, p: [0.04, 0.74, 2.1], l: [0.02, 0.52, 0] },
  ];
  const TOPW = MPOS.y + (FIG_TOP - MID) * Math.cos(TILT) + 0.03, BOTW = mouthOf(MPOS, TILT).y - 0.03;
  return {
    scene,
    update(t) {
      glide(keys, t, 36);
      st.yard.update(t);
      // Line 9: the mould comes down onto the piers, then the front is cut away.
      const d = k(t, tDown0, tDown1);
      st.md.group.position.set(MPOS.x, MPOS.y + (1 - d) * 0.35, MPOS.z);
      cut.constant = lerp(0.3, 0, k(t, tCut0, tCut1));
      // Lines 10-11: the wax level drops from the top to the mouth; drops fall, the pan fills.
      const m = k(t, tM0, tM1);
      wl.constant = lerp(TOPW, BOTW, m);
      const running = m > 0.001 && m < 0.999 ? 1 : 0;
      st.drip(t, running, m);
      const figC = new V3(MPOS.x + 0.07, MPOS.y + 0.1, 0.02);
      ui.label("look", "உள்ள பாருங்க!", figC, win(t, tCut1 - 0.1, c.e(0) + 0.2, 0.25, 0.2), "");
      ui.label("melt", "மெழுகு உருகுது", figC, win(t, tM0 + 0.2, c.e(1) + 0.2, 0.25, 0.2), "hot");
      const mo = st.mouth;
      ui.label("out", "வெளிய ஓடுது", new V3(mo.x + 0.03, mo.y - 0.12, 0.02), win(t, tM0 + 0.6, c.e(1) + 0.3, 0.25, 0.2), "");
      ui.label("hole", "காலி இடம்!", figC, win(t, at(c, 2, 0.3), c.e(2) + 0.5, 0.25, 0.3), "cool");
      const a = win(t, at(c, 2, 0.3), c.e(2) + 0.5, 0.25, 0.3);
      if (a > 0.003)
        ui.draw.push((X, tt) => {
          const p = screen(new V3(MPOS.x + 0.02, MPOS.y + 0.02, 0));
          sparkles(X, p.x, p.y, 200, a, tt, 7, 5);
        });
    },
  };
}

// ───────────── pour: lines 12-13 (the three metals melt in a crucible, poured through the funnel) ─────────────
function pour(c) {
  const scene = new THREE.Scene();
  const M = mats();
  const cut = cutPlane(), wl = below(), ml = below();
  const yard = fireYard(scene, { pit: [0.62, 0, -0.25] });
  const S = sectionMats(cut, wl, ml);
  const md = sectionMould(scene, S);
  const MP = new V3(-0.05, MID + 0.02 + 0.06, 0); // flipped: the funnel is on top
  md.group.position.copy(MP);
  md.group.rotation.z = Math.PI;
  md.hollow.visible = true;
  md.wax.visible = false;
  cut.constant = 0;
  wl.constant = -10;
  // A sand bed it stands in.
  const bed = mesh(cylUV(lat([[0, 0.0], [0.34, 0.0], [0.24, 0.08], [0, 0.1]], 40)), pbr("brown_mud_dry", { tile: 0.6, color: 0xc8a27a }));
  bed.position.set(MP.x, 0, -0.05);
  bed.scale.z = 0.5;
  scene.add(bed);
  blob(scene, MP.x, 0, 0.6, 0.5, 0.5);
  // Crucible with the melt, the three metals that go in.
  const cr = new THREE.Group();
  const crucible = mesh(cylUV(lat([[0, 0], [0.05, 0], [0.075, 0.06], [0.078, 0.14], [0.07, 0.15], [0.064, 0.14], [0.064, 0.06], [0.044, 0.012], [0, 0.012]], 36)), M.crucible);
  cr.add(crucible);
  const meltMat = new THREE.MeshStandardMaterial({ color: 0x2a1206, emissive: 0xff4a08, emissiveIntensity: 1.2, roughness: 0.3 });
  const melt = mesh(new THREE.CircleGeometry(0.063, 32).rotateX(-Math.PI / 2), meltMat, false);
  melt.position.y = 0.12;
  cr.add(melt);
  // Tongs: two iron rods gripping the crucible, running off to the right.
  for (const z of [-0.03, 0.03]) {
    const rod = mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.9, 8).rotateZ(-(Math.PI / 2 - 0.25)), M.iron);
    rod.position.set(0.52, 0.23, z);
    cr.add(rod);
  }
  scene.add(cr);
  const CR0 = new V3(0.62, 0.11, -0.25);
  const ing = [M.copper, M.zinc, M.lead].map((m, i) => {
    const b = rbox(0.05, 0.018, 0.026, m, 0, 0, 0, scene, { bevel: 0.005 });
    return b;
  });
  const stream = mesh(new THREE.CylinderGeometry(0.006, 0.008, 1, 12), new THREE.MeshStandardMaterial({ color: 0x200800, emissive: 0xff5a08, emissiveIntensity: 1.2 }), false);
  scene.add(stream);
  const mouth = new V3(MP.x, MP.y + MID + RUN, 0);
  const tI = [at(c, 0, 0.05), at(c, 0, 0.2), at(c, 0, 0.35)];
  const tLift0 = c.s(1) - 0.2, tLift1 = at(c, 1, 0.2), tPour0 = at(c, 1, 0.25), tPour1 = c.e(1);
  const FILL0 = MP.y - (FIG_TOP - MID) - 0.01, FILL1 = mouth.y;
  const keys = [
    { t: c.s(0) - 0.5, p: [1.05, 0.75, 1.25], l: [0.6, 0.22, -0.25] },
    { t: c.e(0), p: [0.95, 0.72, 1.15], l: [0.6, 0.24, -0.25] },
    { t: at(c, 1, 0.3), p: [0.4, 0.9, 2.5], l: [0.1, 0.55, 0] },
    { t: c.e(1) + 0.5, p: [0.2, 0.85, 2.3], l: [0.05, 0.52, 0] },
  ];
  return {
    scene,
    update(t) {
      glide(keys, t, 36);
      yard.update(t);
      // Line 12: copper, zinc, lead drop in; it glows.
      ing.forEach((b, i) => {
        const f = k(t, tI[i], tI[i] + 0.6);
        b.visible = f < 0.99;
        b.position.set(CR0.x - 0.12 + i * 0.12 + (0.12 - i * 0.12) * f, CR0.y + 0.3 - 0.2 * f * f, CR0.z + 0.1 * (1 - f));
        b.rotation.set(0, i, f * 2);
      });
      const glow = k(t, at(c, 0, 0.5), at(c, 0, 0.8));
      melt.visible = glow > 0.01;
      meltMat.emissiveIntensity = 1.2 * glow;
      // Line 13: the crucible is lifted over the funnel and tipped; the metal rises inside.
      const lf = k(t, tLift0, tLift1);
      const tip = k(t, tLift1, tPour0) * 1.25;
      cr.position.set(lerp(CR0.x, mouth.x + 0.13, lf), lerp(CR0.y, mouth.y + 0.12, lf) + Math.sin(lf * Math.PI) * 0.15, lerp(CR0.z, 0, lf));
      cr.rotation.z = tip;
      const fill = k(t, tPour0 + 0.15, tPour1 - 0.1);
      ml.constant = lerp(FILL0, FILL1, fill);
      md.metal.visible = fill > 0.001;
      S.metal.emissiveIntensity = 0.9;
      const pouring = t > tPour0 && fill < 0.999;
      stream.visible = pouring;
      if (pouring) {
        const lip = new V3(cr.position.x - 0.07, cr.position.y + 0.15 * Math.cos(tip) - 0.02, 0);
        const len = Math.max(0.02, lip.y - mouth.y + 0.01);
        stream.scale.y = len;
        stream.position.set(lerp(lip.x, mouth.x, 0.5), mouth.y + len / 2, 0.0);
      }
      const names = [["cu", "செம்பு", ""], ["zn", "துத்தநாகம்", "cool"], ["pb", "ஈயம்", "good"]];
      names.forEach(([id, txt, kind], i) => ui.label(id, txt, new V3(CR0.x - 0.12 + i * 0.12, CR0.y + 0.3, CR0.z + 0.1), win(t, tI[i] - 0.3, tI[i] + 0.4, 0.2, 0.2), kind));
      ui.label("hot", "1,000°C+", new V3(CR0.x, CR0.y + 0.16, CR0.z), win(t, at(c, 0, 0.7), c.e(0) + 0.2, 0.25, 0.25), "hot");
      ui.label("fill", "உலோகம் நிரம்புது", new V3(MP.x, MP.y - 0.05, 0.02), win(t, at(c, 1, 0.45), c.e(1) + 0.5, 0.25, 0.3), "hot");
    },
  };
}

// ───────────── reveal: lines 14-16 (the mould breaks, the metal idol, chiselled and polished) ─────────────
function reveal(c) {
  const scene = new THREE.Scene();
  const M = mats();
  realSky(scene, { hdri: GOLD, sunFrom: [-0.8, 1], target: [0, 0.35, 0], box: 1.3, fog: 0.01, background: 0.03 });
  ground(scene, "brown_mud_dry", { tile: 1.6, fade: [10, 40] });
  const Y0 = 0.22; // figure origin (on two bricks, runner between)
  for (const x of [-0.08, 0.08]) rbox(0.09, Y0, 0.2, M.brick, x, Y0 / 2, 0, scene, { bevel: 0.012, uvShift: [x * 4, 0.3] });
  blob(scene, 0, 0, 0.7, 0.6, 0.5);
  // The cast metal idol: raw (dark, rough, clay dust) → polished.
  const idolMat = metal(METAL.bronze, { roughness: 0.75, scratches: "rust_coarse_01", tile: 0.08 });
  const idol = mesh(figGeo({}), idolMat);
  idol.position.set(0, Y0, 0);
  scene.add(idol);
  const sprue = mesh(new THREE.CylinderGeometry(0.02, 0.042, RUN, 24), idolMat);
  sprue.position.set(0, Y0 - RUN / 2, 0);
  scene.add(sprue);
  // The mould in shards (6 round × 2 high), falling away.
  const shards = [];
  const N = 6;
  for (let j = 0; j < 2; j++)
    for (let i = 0; i < N; i++) {
      const pts = MOULD.filter(([, y]) => (j === 0 ? y <= 0.24 : y >= 0.2)).map(([r, y]) => new THREE.Vector2(r, y - MID));
      const g = cylUV(new THREE.LatheGeometry(pts, 10, (i / N) * Math.PI * 2, (Math.PI * 2) / N));
      const mm = mesh(g, M.fired.clone());
      mm.material.side = THREE.DoubleSide;
      const piv = new THREE.Group();
      piv.add(mm);
      scene.add(piv);
      const a = ((i + 0.5) / N) * Math.PI * 2;
      shards.push({ piv, dir: new V3(Math.sin(a), 0, Math.cos(a)), j, i });
    }
  const chisel = mesh(new THREE.CylinderGeometry(0.004, 0.006, 0.15, 8), M.iron);
  scene.add(chisel);
  const raw = new THREE.Color(0x4a3a2a), shine = new THREE.Color(METAL.bronze).lerp(new THREE.Color(METAL.gold), 0.35);
  const tB = at(c, 0, 0.45);
  const tSh0 = at(c, 2, 0.05), tSh1 = at(c, 2, 0.9), tCut = at(c, 2, 0.3);
  const keys = [
    { t: c.s(0) - 0.5, p: [0.35, 0.8, 2.2], l: [0, 0.46, 0] },
    { t: c.e(0) + 0.3, p: [0.2, 0.75, 2.0], l: [0, 0.46, 0] },
    { t: c.e(1), p: [0.08, 0.66, 1.55], l: [0, 0.5, 0] },
    { t: c.e(2) + 0.5, p: [-0.2, 0.66, 1.5], l: [0, 0.52, 0] },
  ];
  return {
    scene,
    update(t) {
      glide(keys, t, 36);
      // Line 14: the mould cracks and the shards fall outward onto the ground.
      const b = clamp01((t - tB) / 0.9);
      shards.forEach(({ piv, dir, j, i }) => {
        const d = (0.05 + 0.2 * hash(i + j * 9, 4)) * ease(b);
        const drop = b * b * (Y0 + MID - 0.05 - (j === 1 ? -0.15 : 0.1));
        piv.position.set(dir.x * d, Y0 + MID - Math.min(drop, Y0 + MID - 0.05 - (j === 0 ? 0 : 0.05)), dir.z * d);
        piv.rotation.set(dir.z * b * 1.2, 0, -dir.x * b * 1.2);
        piv.visible = !(b >= 1 && dir.z > 0.6 && j === 1);
      });
      // Line 16: the chisel works, the sprue is cut off, the metal goes from raw to polished.
      const s = k(t, tSh0, tSh1);
      idolMat.color.copy(raw).lerp(shine, s);
      idolMat.roughness = lerp(0.75, 0.22, s);
      sprue.visible = t < tCut;
      chisel.visible = t > tSh0 - 0.2 && t < tSh1 + 0.2;
      chisel.position.set(0.1, Y0 + 0.3 + Math.sin(t * 7) * 0.08, 0.08 + Math.sin(t * 13) * 0.01);
      chisel.rotation.z = 0.9;
      ui.label("idol", "உலோக சிலை!", new V3(0, Y0 + FIG_TOP - 0.05, 0.02), win(t, at(c, 1, 0.25), c.e(1) + 0.3, 0.25, 0.25), "good");
      const a = win(t, at(c, 1, 0.3), c.e(1) + 0.3, 0.2, 0.25);
      const a2 = win(t, tSh1 - 0.3, c.e(2) + 0.5, 0.2, 0.3);
      if (a > 0.003 || a2 > 0.003)
        ui.draw.push((X, tt) => {
          const p = screen(new V3(0, Y0 + 0.32, 0.04));
          sparkles(X, p.x, p.y, 260, Math.max(a, a2), tt, 8, 3);
        });
    },
  };
}

// ───────────── end: lines 17-19 (on a granite pedestal, lamp lit; one mould = one idol; Chola; the name) ─────────────
function end(c) {
  const scene = new THREE.Scene();
  const M = mats();
  realSky(scene, { hdri: SUNNY, sunFrom: [0.7, 1], target: [0, 0.6, 0], box: 1.6, fog: 0.006 });
  ground(scene, "brown_mud_dry", { tile: 2.2, fade: [12, 50] });
  scene.add(rbox(3.2, 0.06, 2.4, M.paving, 0, 0.03, 0, null, { bevel: 0.01 }));
  rbox(0.4, 0.5, 0.36, M.granite, 0, 0.31, 0, scene, { bevel: 0.03 });
  rbox(0.46, 0.06, 0.42, M.granite, 0, 0.59, 0, scene, { bevel: 0.02 });
  const idolMat = metal(new THREE.Color(METAL.bronze).lerp(new THREE.Color(METAL.gold), 0.35).getHex(), { roughness: 0.24, scratches: "rust_coarse_01", tile: 0.08 });
  const idol = mesh(figGeo({}), idolMat);
  idol.position.set(0, 0.62, 0);
  scene.add(idol);
  const flame = mesh(new THREE.SphereGeometry(0.008, 12, 10).scale(1, 2.2, 1), M.flame, false);
  flame.position.set(0, 0.62 + 0.385, 0.098);
  scene.add(flame);
  // Broken mould pieces on the ground.
  for (let i = 0; i < 7; i++) {
    const pts = MOULD.filter(([, y]) => y >= 0.05 && y <= 0.45).map(([r, y]) => new THREE.Vector2(r, y - 0.25));
    const g = cylUV(new THREE.LatheGeometry(pts, 8, 0, 0.7 + hash(i, 2) * 0.5));
    const m = mesh(g, M.fired.clone());
    m.material.side = THREE.DoubleSide;
    m.position.set(0.4 + hash(i, 3) * 0.35, 0.25, 0.28 + hash(i, 4) * 0.35);
    m.rotation.set((hash(i, 5) - 0.5) * 0.5, hash(i, 6) * 6, 0.35 * (hash(i, 7) - 0.5));
    scene.add(m);
  }
  blob(scene, 0, 0, 0.7, 0.6, 0.45, 0.06);
  const keys = [
    { t: c.s(0) - 0.5, p: [1.3, 1.05, 2.6], l: [0.22, 0.62, 0] },
    { t: c.e(0) + 0.2, p: [0.9, 1.05, 2.3], l: [0.15, 0.7, 0] },
    { t: c.e(1), p: [0.3, 1.05, 1.9], l: [0, 0.86, 0] },
    { t: c.e(2) + 0.5, p: [0.08, 1.05, 1.8], l: [0, 0.88, 0] },
  ];
  return {
    scene,
    update(t) {
      glide(keys, t, 36);
      flame.scale.set(1, 1 + 0.15 * Math.sin(t * 13), 1);
      ui.label("broken", "உடைஞ்ச அச்சு", new V3(0.56, 0.2, 0.46), win(t, at(c, 0, 0.1), at(c, 0, 0.5), 0.25, 0.2), "cool");
      ui.label("one", "ஒன்னே ஒன்னு!", new V3(0, 1.2, 0.02), win(t, at(c, 0, 0.5), c.e(0) + 0.2, 0.25, 0.25), "good");
      ui.label("chola", "சோழர் காலம் • 1,000 வருஷம்", new V3(0, 1.2, 0.02), win(t, at(c, 1, 0.1), c.e(1) + 0.2, 0.25, 0.25), "");
      const a = win(t, at(c, 2, 0.25), c.e(2) + 0.6, 0.25, 0.3);
      const a1 = win(t, at(c, 0, 0.5), c.e(0) + 0.2, 0.2, 0.25);
      if (a > 0.003 || a1 > 0.003)
        ui.draw.push((X, tt) => {
          if (a1 > 0.003) tick(X, 540, 420, 130, a1);
          if (a > 0.003) {
            nameTag(X, "Lost Wax Casting", 540, 230, a);
            nameTag(X, "மெழுகு வார்ப்பு", 540, 370, a);
            const p = screen(new V3(0, 0.95, 0.05));
            sparkles(X, p.x, p.y, 220, a, tt, 8, 9);
          }
        });
    },
  };
}

export const THUMB = {
  at: 3.2,
  centerY: 400,
  lines: [
    { text: "சிலையை ஏன்", kind: "ink", size: 100 },
    { text: "<em>நெருப்புல</em> போடுறாங்க?", kind: "banner", size: 96 },
    { text: "வாங்க <em>பாக்கலாம்</em>", kind: "banner", size: 72, y: 0, color: "#0b1d4a", stroke: "#030a1f", tilt: 0.025 },
  ],
};

export const SCENES = {
  hook: (c, tl) => hero(c, tl, "start"),
  wax,
  clay,
  fire,
  pour,
  reveal,
  end,
  outro: (c, tl) => hero(c, tl, "end"),
};
