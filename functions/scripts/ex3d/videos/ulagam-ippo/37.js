/**
 * Ulagam Ippo 37 "Keezhadi Ring Wells": why the wells of Keezhadi (near Madurai) are stacks of baked-clay rings.
 * Build-it story (line 2 and 14–17 are skipped in the script): Keezhadi is by the Vaigai, the ground is sand →
 * dig a plain pit → the sand slides in and fills it back → the Keezhadi fix: kiln-baked clay rings (77 cm wide,
 * 44 cm tall) → put the first ring in, take out only the sand inside → the ring sinks by itself, a new ring goes
 * on top (how they probably did it) → the sand outside pushes, the rings hold it → each ring locks into the next,
 * no sand leaks → only spring water comes in from below → loops back to the hook (the finished well, cut in half).
 *
 * REAL look (kit/real.js): sunny partly-cloudy sky for the riverbank cutaway (hook, dig, sink, outro), golden
 * hour for the kiln yard. No people: a wooden A-frame with a rope and a basket does the digging.
 * The well set is an excavation section: the ground is one big block (top y = 0) cut along z = 0, with a half
 * shaft (radius R) at x = 0; a trench floor lies in front (y = -HD). Everything in the shaft (rings, sand,
 * water) is cut in half too (back half, z <= 0). The cut face shows sand layers, a topsoil band and the wet
 * (water-bearing) sand at the bottom. 1 unit = 1 m.
 */
import { THREE, V3, V2, ui, camera, W, H, clamp01, ease, lerp, k, win, fract, hash, dots, setDot, sprites, setSprite, glide } from "/core.js";
import { loadReal, realSky, pbr, worldUV, ground, blob } from "/kit/real.js";
import { cross, tick, arrow, sparkles } from "/kit/icons.js";

const SUNNY = "kloofendal_48d_partly_cloudy_puresky", GOLD = "qwantani_late_afternoon_puresky";

export async function preload() {
  await loadReal({
    hdri: [SUNNY, GOLD],
    tex: ["coast_sand_01", "brown_mud_dry", "clay_plaster", "sandstone_blocks_05", "bark_brown_02", "hessian_230", "palm_tree_bark", "clay_floor_001", "raw_wooden_floor_01"],
  });
}

// ───────────── helpers ─────────────
const at = (c, i, f) => c.s(i) + (c.e(i) - c.s(i)) * f;
const screen = (v) => {
  const p = v.clone().project(camera);
  return { x: ((p.x + 1) / 2) * W, y: ((1 - p.y) / 2) * H };
};
const std = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.8, metalness: 0, ...o });
function mesh(g, m, shadow = true) {
  const o = new THREE.Mesh(g, m);
  o.castShadow = o.receiveShadow = shadow;
  return o;
}
/** Round UVs in metres: u = arc length at radius r (seam at the FRONT, +z, which is always cut away), v = height. */
function cylUV(geo, r) {
  const p = geo.attributes.position;
  const uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) {
    uv[i * 2] = Math.atan2(p.getX(i), -p.getZ(i)) * r;
    uv[i * 2 + 1] = p.getY(i);
  }
  geo.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
  return geo;
}
const lat = (pts, seg = 40, p0 = 0, pl = Math.PI * 2) => new THREE.LatheGeometry(pts.map(([r, y]) => new V2(r, y)), seg, p0, pl);

const HD = 3.0; // ground block depth (the cut face goes from y 0 down to -HD)
const WET = -1.95; // the water table: wet sand below it, and the well water settles at this level

/**
 * The section face: sand layers by world height (wavy bands), a browner topsoil band at the top and darker
 * wet sand below the water table. World-space, so the block and the sand in the shaft line up.
 */
function strata(mat) {
  mat.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vSW;")
      .replace("#include <project_vertex>", "#include <project_vertex>\nvSW = (modelMatrix * vec4(transformed, 1.0)).xyz;");
    sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec3 vSW;").replace(
      "#include <map_fragment>",
      `#include <map_fragment>
  {
    float y = vSW.y + 0.035 * sin(vSW.x * 2.3) + 0.018 * sin(vSW.x * 7.1 + 1.3);
    float b = 0.5 + 0.5 * sin(y * 10.0) * sin(y * 3.3 + 0.8);
    b = smoothstep(0.25, 0.75, b);
    vec3 band = mix(vec3(1.08, 1.04, 0.98), vec3(0.8, 0.7, 0.56), b);
    float top = smoothstep(-0.34, -0.22, y);
    band = mix(band, vec3(0.66, 0.54, 0.42), top);
    float wet = 1.0 - smoothstep(${(WET - 0.08).toFixed(3)}, ${(WET + 0.05).toFixed(3)}, y);
    band = mix(band, vec3(0.6, 0.58, 0.56), wet);
    diffuseColor.rgb *= band;
  }`,
    );
  };
  mat.customProgramCacheKey = () => "strata37";
  return mat;
}

let MAT = null;
function mats() {
  if (MAT) return MAT;
  MAT = {
    cut: strata(pbr("coast_sand_01", { tile: 0.9, color: 0xf4e0b8 })),
    loose: pbr("coast_sand_01", { tile: 0.6, color: 0xe8d4ae }),
    pile: pbr("coast_sand_01", { repeat: [3, 1], color: 0xe8d4ae }),
    chunk: pbr("coast_sand_01", { tile: 0.5, color: 0xdcc39a, side: THREE.DoubleSide }),
    ring: pbr("clay_plaster", { tile: 0.32, color: 0xd88c5e }),
    ring2: pbr("clay_plaster", { tile: 0.32, color: 0xb0623c, offset: [0.37, 0.21] }),
    ringCut: pbr("clay_plaster", { tile: 0.22, color: 0xe0a070, side: THREE.DoubleSide, normalScale: 0.5 }),
    edge: std(0x4a2212, { roughness: 0.9 }),
    pole: pbr("bark_brown_02", { repeat: [1, 3] }),
    beam: pbr("bark_brown_02", { repeat: [3, 1] }),
    rope: pbr("hessian_230", { repeat: [1, 40], color: 0xc9a978 }),
    basket: pbr("hessian_230", { repeat: [8, 2], color: 0xb39462, side: THREE.DoubleSide }),
    pot: pbr("clay_plaster", { tile: 0.25, color: 0xa65a36 }),
    waterBody: new THREE.MeshStandardMaterial({ color: 0x24525a, roughness: 0.12, transparent: true, opacity: 0.78, depthWrite: false }),
    waterTop: new THREE.MeshPhysicalMaterial({ color: 0x1d4b52, roughness: 0.06, clearcoat: 1, clearcoatRoughness: 0.05, transparent: true, opacity: 0.92 }),
    waterDot: std(0x9ad8ff, { roughness: 0.1 }),
    sandDot: std(0xa88a62, { roughness: 1 }),
    palm: pbr("palm_tree_bark", { repeat: [1, 6], color: 0x7a6a5a }),
    frond: pbr("hessian_230", { repeat: [1, 4], color: 0x5e7a2c, side: THREE.DoubleSide }),
    brick: pbr("sandstone_blocks_05", { repeat: [7, 2], color: 0xb86a48 }),
    log: pbr("bark_brown_02", { repeat: [2, 1] }),
    ember: new THREE.MeshStandardMaterial({ color: 0x1a0a04, emissive: 0xff3a08, emissiveIntensity: 1.5, roughness: 0.9 }),
    coal: std(0x161210, { roughness: 0.95 }),
    vent: std(0x120c08, { roughness: 1 }),
  };
  return MAT;
}

// ───────────── the ring ─────────────
const R = 0.4; // shaft radius
const RI = 0.335, RO = 0.385, RM = 0.36; // ring inner, outer, the step in the wall (the lock)
const RH = 0.44; // ring height (stacking pitch)
const SP = 0.05; // spigot height (top inner lip that sits in the next ring's socket)
const NR = 5; // rings in the finished well
const FINAL_FILL = -NR * RH - 0.25; // sand floor of the finished well
const FINAL_WATER = WET;

/** The ring's wall profile (r, y), closed: a socket at the bottom inside, a spigot on top inside. */
const CH = 0.007; // small chamfer on the outer edges, so every joint shows as a line
const PROFILE = [[RM, 0], [RO - CH, 0], [RO, CH], [RO, RH - CH], [RO - CH, RH], [RM, RH], [RM, RH + SP], [RI + CH, RH + SP], [RI, RH + SP - CH], [RI, SP], [RM, SP], [RM, 0]];
const GEO = new Map();
const cached = (key, make) => {
  if (!GEO.has(key)) GEO.set(key, make());
  return GEO.get(key);
};
/** A terracotta ring (origin at its bottom centre). half = the back half only, with cut faces at z = 0. */
function makeRing(half, j = 0) {
  const M = mats();
  const g = new THREE.Group();
  const body = mesh(cached(`ring${half}`, () => cylUV(lat(PROFILE, 72, half ? Math.PI / 2 : 0, half ? Math.PI : Math.PI * 2), RO)), j % 2 ? M.ring2 : M.ring);
  g.add(body);
  // A low moulded band round the outside (some Keezhadi rings carry a raised band); only on whole rings
  // (on the cut ones it would be hidden in the ground and poke out at the cut).
  if (!half) {
    const band = mesh(cached("band", () => cylUV(new THREE.TorusGeometry(RO, 0.009, 8, 96).rotateX(-Math.PI / 2), RO)), j % 2 ? M.ring2 : M.ring, false);
    band.position.y = 0.3;
    g.add(band);
  }
  if (half)
    for (const s of [-1, 1]) {
      const cap = mesh(cached(`cap${s}`, () => new THREE.ShapeGeometry(new THREE.Shape(PROFILE.map(([r, y]) => new V2(s * r, y))))), M.ringCut, false);
      cap.position.z = 0.0015;
      g.add(cap);
      // A thin dark edge round the section, so the lip and the socket read in the close-up.
      const edge = mesh(
        cached(`edge${s}`, () => {
          const path = new THREE.CurvePath();
          for (let i = 0; i < PROFILE.length - 1; i++) path.add(new THREE.LineCurve3(new V3(s * PROFILE[i][0], PROFILE[i][1], 0), new V3(s * PROFILE[i + 1][0], PROFILE[i + 1][1], 0)));
          return new THREE.TubeGeometry(path, 120, 0.0018, 4, false);
        }),
        M.edge,
        false,
      );
      edge.position.z = 0.003;
      g.add(edge);
    }
  return g;
}

/** A flat face at z = 0 from x0 to x1, top/bottom set per frame; uv = world (-x, y) like the block's cut face. */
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
        uv[i * 2] = -x;
        uv[i * 2 + 1] = y;
      });
      g.attributes.position.needsUpdate = true;
      g.attributes.uv.needsUpdate = true;
      m.visible = top > bot + 0.002;
    },
  };
}

/** A coconut palm (shared geometry, from 47). */
let PALMG = null;
function palm(parent, x, z, h = 9, rot = 0) {
  const M = mats();
  if (!PALMG) {
    const tr = new THREE.CylinderGeometry(0.17, 0.26, 11, 12, 8);
    const p = tr.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const yy = p.getY(i) + 5.5;
      p.setX(i, p.getX(i) + 0.012 * yy * yy);
    }
    tr.translate(0, 5.5, 0);
    tr.computeVertexNormals();
    const L = 4.6, N = 10, pos = [], uv = [], idx = [];
    for (let i = 0; i <= N; i++) {
      const u = i / N, w = 0.6 * Math.pow(Math.sin(Math.PI * Math.min(0.98, u * 0.9 + 0.08)), 0.7);
      const xx = u * L, yy = 0.9 * u - 2.4 * u * u;
      pos.push(xx, yy, -w, xx, yy + 0.12 * w, 0, xx, yy, w);
      uv.push(0, u, 0.5, u, 1, u);
      if (i < N) {
        const a = i * 3;
        idx.push(a, a + 3, a + 1, a + 1, a + 3, a + 4, a + 1, a + 4, a + 2, a + 2, a + 4, a + 5);
      }
    }
    const fr = new THREE.BufferGeometry();
    fr.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    fr.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
    fr.setIndex(idx);
    fr.computeVertexNormals();
    PALMG = { tr, fr };
  }
  const g = new THREE.Group();
  g.add(mesh(PALMG.tr, M.palm));
  const top = new V3(0.012 * 121, 11, 0);
  for (let j = 0; j < 12; j++) {
    const f = mesh(PALMG.fr, M.frond);
    f.position.copy(top);
    f.rotation.set(0, (j / 12) * Math.PI * 2 + hash(j, 3) * 0.4, (hash(j, 5) - 0.5) * 0.4, "YXZ");
    g.add(f);
  }
  g.scale.setScalar(h / 11);
  g.position.set(x, 0, z);
  g.rotation.y = rot;
  parent.add(g);
  return g;
}

/** A thin rope (a cylinder from a to b), moved per frame with set(a, b). */
function ropeLine(scene, r = 0.007) {
  const m = mesh(new THREE.CylinderGeometry(r, r, 1, 6), mats().rope, false);
  scene.add(m);
  const up = new V3(0, 1, 0), d = new V3();
  return {
    mesh: m,
    set(a, b) {
      d.subVectors(b, a);
      const len = d.length();
      m.visible = len > 0.01;
      m.scale.set(1, Math.max(0.001, len), 1);
      m.position.copy(a).addScaledVector(d, 0.5);
      m.quaternion.setFromUnitVectors(up, d.normalize());
    },
  };
}

/** A measuring line with end bars and a number (text at an explicit offset from the middle). */
function dim(X, p, q, text, a, off) {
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
  X.textAlign = "center";
  X.font = '64px "Pop"';
  X.lineWidth = 14;
  X.lineJoin = "round";
  X.strokeStyle = "#14213d";
  const mx = (p.x + q.x) / 2 + off[0], my = (p.y + q.y) / 2 + off[1];
  X.strokeText(text, mx, my);
  X.fillStyle = "#ffd23c";
  X.fillText(text, mx, my);
  X.restore();
}

// ───────────── the cutaway well set ─────────────
const FRAME_Y = 1.25, FRAME_Z = -0.2; // the A-frame's beam height and depth (over the shaft)
/**
 * Sky and sun, the ground block cut at z = 0 with a half shaft, the trench floor in front, the Vaigai behind,
 * palms, a wooden A-frame over the shaft. Returns the shaft contents to animate: fill (sand floor), rings,
 * water, pile.
 */
function wellSet(scene, { rings = 0, target = [0, -1, 0], box = 2.6 } = {}) {
  const M = mats();
  // The sun from the front-left and fairly high, so it shines into the open half shaft.
  realSky(scene, { hdri: SUNNY, sunFrom: [-0.75, 1], target, box, fog: 0.005, sun: { dir: [-0.55, 1.0, 0.85] } });
  // The ground block: its top uses a ground() material (fades into the horizon), its sides the sand layers.
  const tmp = ground(scene, "coast_sand_01", { tile: 1.8, color: 0xcdb48c, fade: [28, 75] });
  scene.remove(tmp);
  const WW = 80, DD = 80;
  const s = new THREE.Shape();
  s.moveTo(-WW, 0);
  s.lineTo(-R, 0);
  s.absarc(0, 0, R, Math.PI, 2 * Math.PI, false);
  s.lineTo(WW, 0);
  s.lineTo(WW, -DD);
  s.lineTo(-WW, -DD);
  s.lineTo(-WW, 0);
  const bg = new THREE.ExtrudeGeometry(s, { depth: HD, bevelEnabled: false, curveSegments: 48 });
  bg.rotateX(Math.PI / 2); // shape y → world z, extrusion → down
  const block = mesh(worldUV(bg), [tmp.material, M.cut]);
  scene.add(block);
  // The trench floor in front of the section.
  const fl = ground(scene, "brown_mud_dry", { y: -HD, tile: 2.2, color: 0xa89074, fade: [20, 60] });
  fl.position.z = 80;
  // The Vaigai: a wide sandy bed with a channel of water far behind, palms beyond.
  const wtr = new THREE.Mesh(worldUV(new THREE.PlaneGeometry(160, 5).rotateX(-Math.PI / 2)), M.waterTop.clone());
  wtr.material.color.set(0x3f6f78);
  wtr.material.transparent = false;
  wtr.material.polygonOffset = true;
  wtr.material.polygonOffsetFactor = -4;
  wtr.position.set(0, 0.02, -12);
  scene.add(wtr);
  for (const [x, z, h, r] of [[-6, -34, 9, 0.3], [3, -40, 10, 2.1], [-14, -42, 11, 1], [10, -36, 9.5, 4], [18, -46, 11, 2.6], [-22, -38, 10, 5], [-1, -50, 10.5, 3.3]]) palm(scene, x, z, h, r);
  // The sand inside the shaft: a half disk on top and its cut face.
  const fillTop = mesh(worldUV(new THREE.CircleGeometry(R, 40, 0, Math.PI).rotateX(-Math.PI / 2)), M.loose, false);
  fillTop.receiveShadow = true;
  scene.add(fillTop);
  const fillFace = facePlane(M.cut, -R, R);
  scene.add(fillFace.mesh);
  // Water: a half cylinder inside the rings, its surface and its cut face.
  const wr = RI - 0.004;
  const wb = mesh(new THREE.CylinderGeometry(wr, wr, 1, 40, 1, true, Math.PI / 2, Math.PI), M.waterBody, false);
  scene.add(wb);
  const wt = mesh(new THREE.CircleGeometry(wr, 40, 0, Math.PI).rotateX(-Math.PI / 2), M.waterTop, false);
  scene.add(wt);
  const waterFace = facePlane(M.waterBody, -wr, wr);
  scene.add(waterFace.mesh);
  // Rings (cut in half).
  const rs = [];
  for (let j = 0; j < rings; j++) {
    const r = makeRing(true, j);
    scene.add(r);
    rs.push(r);
  }
  // Dug-out sand pile beside the well.
  const pile = mesh(lat([[0, 0.46], [0.12, 0.44], [0.26, 0.34], [0.4, 0.17], [0.52, 0.05], [0.6, 0]], 36), M.pile);
  pile.position.set(1.05, 0, -0.85);
  scene.add(pile);
  const pileShadow = blob(scene, 1.05, -0.85, 1.4, 1.2, 0.35);
  // The wooden A-frame over the shaft: two posts, a beam, a pulley.
  for (const x of [-0.66, 0.66]) {
    const p = mesh(new THREE.CylinderGeometry(0.04, 0.05, FRAME_Y + 0.08, 10), M.pole);
    p.position.set(x, (FRAME_Y + 0.08) / 2 - 0.02, FRAME_Z);
    p.rotation.z = x > 0 ? 0.03 : -0.03;
    scene.add(p);
    blob(scene, x, FRAME_Z, 0.3, 0.3, 0.5);
  }
  const beam = mesh(new THREE.CylinderGeometry(0.035, 0.035, 1.5, 10).rotateZ(Math.PI / 2), M.beam);
  beam.position.set(0, FRAME_Y, FRAME_Z);
  scene.add(beam);
  const wheel = mesh(new THREE.TorusGeometry(0.075, 0.022, 8, 24), M.beam);
  wheel.position.set(0, FRAME_Y - 0.09, FRAME_Z);
  scene.add(wheel);
  return {
    rings: rs,
    wheel,
    /** The sand floor in the shaft at y = top. */
    fill(top) {
      fillTop.position.y = top + 0.001;
      fillTop.visible = top > -HD + 0.01;
      fillFace.set(top, -HD);
    },
    /** Water from y = bot up to y = lvl. */
    water(bot, lvl) {
      const h = lvl - bot;
      wb.visible = wt.visible = h > 0.005;
      wb.scale.y = Math.max(0.001, h);
      wb.position.y = (bot + lvl) / 2;
      wt.position.y = lvl;
      waterFace.set(lvl, bot);
    },
    /** Pile size 0–1. */
    pileAt(u) {
      pile.visible = u > 0.01;
      pile.scale.set(0.45 + 0.55 * u, Math.max(0.001, u), 0.45 + 0.55 * u);
      pileShadow.visible = u > 0.01;
      pileShadow.scale.setScalar(0.45 + 0.55 * u);
    },
  };
}

/**
 * The digging basket on the rope: it goes down to the sand floor, comes up full, tips its sand onto the pile
 * (grains fly to the pile) and goes down again. go(t, active 0–1, floorY).
 */
function basketRig(scene) {
  const M = mats();
  const g = new THREE.Group();
  g.add(mesh(lat([[0, 0.004], [0.09, 0.004], [0.125, 0.12], [0.118, 0.12], [0.085, 0.01], [0, 0.01]], 28), M.basket));
  const sand = mesh(new THREE.CircleGeometry(0.11, 24).rotateX(-Math.PI / 2), M.loose, false);
  sand.position.y = 0.1;
  g.add(sand);
  const handle = mesh(new THREE.TorusGeometry(0.11, 0.006, 6, 24, Math.PI), M.rope, false);
  handle.position.y = 0.12;
  g.add(handle);
  scene.add(g);
  const line = ropeLine(scene);
  const grain = dots(scene, 16, M.sandDot, 0.022, 6);
  grain.castShadow = false;
  const Z = -0.16, TOPY = 0.55, P0 = new V3(), P1 = new V3(0, FRAME_Y - 0.12, FRAME_Z);
  const PER = 1.6; // one trip, s
  return (t, act, floor) => {
    const on = act > 0.01;
    g.visible = line.mesh.visible = on;
    let tipU = 0;
    if (on) {
      const u = fract(t / PER);
      // 0–0.4 down, 0.4–0.5 filling, 0.5–0.85 up, 0.85–1 tip at the top.
      const y = u < 0.4 ? lerp(TOPY, floor + 0.01, ease(u / 0.4)) : u < 0.5 ? floor + 0.01 : u < 0.85 ? lerp(floor + 0.01, TOPY, ease((u - 0.5) / 0.35)) : TOPY;
      tipU = u >= 0.85 ? Math.sin(((u - 0.85) / 0.15) * Math.PI) : 0;
      g.position.set(0, y, Z);
      g.rotation.z = -0.9 * tipU;
      sand.visible = u > 0.45 && u < 0.92;
      P0.set(0, y + 0.13, Z);
      line.set(P0, P1);
    }
    for (let i = 0; i < 16; i++) {
      const u = fract(t / PER);
      const f = (u - 0.86 - hash(i, 2) * 0.05) / 0.16;
      if (!on || f < 0 || f > 1) {
        setDot(grain, i, 0, -99, 0, 0.0001);
        continue;
      }
      const x0 = 0.12, y0 = TOPY + 0.1, x1 = 1.0 + (hash(i, 4) - 0.5) * 0.25, y1 = 0.35, z1 = -0.85 + (hash(i, 5) - 0.5) * 0.2;
      setDot(grain, i, lerp(x0, x1, f), lerp(y0, y1, f) + Math.sin(f * Math.PI) * 0.18, lerp(Z, z1, f), 1);
    }
    grain.instanceMatrix.needsUpdate = true;
  };
}

// ───────────── 1 + 18. Hero: the finished well cut in half, a clay pot on a rope ─────────────
function hero(c, tl, mode) {
  const M = mats();
  const scene = new THREE.Scene();
  const w = wellSet(scene, { rings: NR, target: [0, -0.8, 0], box: 2.6 });
  w.rings.forEach((r, j) => (r.position.y = (j - NR) * RH));
  w.fill(FINAL_FILL);
  w.pileAt(0);
  const pot = mesh(cylUV(lat([[0.001, 0], [0.08, 0.01], [0.13, 0.08], [0.12, 0.16], [0.065, 0.21], [0.075, 0.25], [0.001, 0.25]], 32), 0.12), M.pot);
  scene.add(pot);
  const line = ropeLine(scene);
  const t0 = mode === "end" ? c.s(0) - 0.35 : 0;
  const keys = [{ t: t0, p: [1.5, 0.25, 7.1], l: [0, -0.9, -0.2] }, { t: c.e(0) + 0.3, p: [1.25, -0.15, 7.5], l: [0, -1.0, -0.2] }];
  const P0 = new V3(-RO - 0.02, 0.02, 0), P1 = new V3(RO + 0.02, -NR * RH, 0);
  const top = new V3(0, FRAME_Y - 0.12, FRAME_Z), knot = new V3();
  return {
    scene,
    update(t) {
      glide(keys, t, 36);
      // The water ripples a touch; the pot is lowered to the water and back, slowly.
      w.water(FINAL_FILL, FINAL_WATER + 0.006 * Math.sin(t * 2.2));
      const py = FINAL_WATER - 0.1 + 0.1 * Math.sin(t * 0.9);
      pot.position.set(0, py, -0.17);
      knot.set(0, py + 0.25, -0.17);
      line.set(knot, top);
      w.wheel.rotation.z = t * 0.9;
      const a = win(t, c.s(0) + 0.3, c.e(0) + 0.8, 0.25, 0.3);
      if (a < 0.003) return;
      ui.draw.push((X, tt) => {
        const p = screen(P0), q = screen(P1);
        X.save();
        X.globalAlpha = Math.min(1, a * 1.4);
        X.lineWidth = 12;
        X.strokeStyle = "#ff2d20";
        X.shadowColor = "rgba(0,0,0,.35)";
        X.shadowBlur = 10;
        X.beginPath();
        X.roundRect(p.x - 18, p.y - 18, q.x - p.x + 36, q.y - p.y + 36, 40);
        X.stroke();
        X.restore();
        arrow(X, Math.min(q.x + 230, 930), (p.y + q.y) / 2 - 120, Math.PI * 0.82, 170, a, "#ff2d20", 30);
      });
    },
  };
}

// ───────────── 3–5. Dig: by the Vaigai, all sand; a plain pit; the sand slides back in ─────────────
function dig(c) {
  const M = mats();
  const scene = new THREE.Scene();
  const w = wellSet(scene, { rings: 0, target: [0, -0.6, 0], box: 2.4 });
  w.water(0, 0);
  const basket = basketRig(scene);
  // Wall slabs that peel off and slide in (line 5): thin half shells on the shaft wall.
  const chunks = [];
  for (let i = 0; i < 4; i++) {
    const y0 = -0.05 - i * 0.32, h = 0.3;
    const prof = [[R - 0.08, 0], [R - 0.002, 0], [R - 0.002, h], [R - 0.08, h], [R - 0.08, 0]];
    const a0 = Math.PI / 2 + (i % 2 ? 0.3 : 0.05), len = Math.PI * 0.5;
    const m = mesh(cylUV(lat(prof, 24, a0 + (i > 1 ? Math.PI * 0.35 : 0), len), R), M.chunk, false);
    scene.add(m);
    chunks.push({ m, y0: y0 - h, i });
  }
  const fallG = dots(scene, 60, M.sandDot, 0.04, 6);
  fallG.castShadow = false;
  // The heap of slid-in sand on the pit floor (line 5): a half cone and its cut face.
  const HEAP = 0.38;
  const heap = new THREE.Group();
  heap.add(mesh(new THREE.ConeGeometry(R - 0.01, HEAP, 32, 1, true, Math.PI / 2, Math.PI), M.chunk, false));
  const triM = mesh(new THREE.ShapeGeometry(new THREE.Shape([new V2(-R + 0.01, -HEAP / 2), new V2(R - 0.01, -HEAP / 2), new V2(0, HEAP / 2)])), M.cut, false);
  triM.position.z = 0.002;
  heap.add(triM);
  scene.add(heap);
  const keys = [
    { t: c.s(0) - 0.4, p: [2.6, 2.4, 7.4], l: [0, 0.2, -3.5] },
    { t: at(c, 0, 0.5), p: [1.6, 0.95, 6.3], l: [0, -0.45, -0.5] },
    { t: c.e(0), p: [1.35, 0.75, 5.9], l: [0, -0.55, -0.4] },
    { t: at(c, 1, 0.5), p: [1.1, 0.85, 5.9], l: [0, -0.45, -0.4] },
    { t: c.e(2) + 0.4, p: [0.9, 0.75, 5.6], l: [0, -0.4, -0.4] },
  ];
  const tD0 = at(c, 1, 0.1), tD1 = at(c, 1, 0.95), DEEP = -1.45;
  const tC0 = at(c, 2, 0.08), tC1 = at(c, 2, 0.7), SHALLOW = -0.32;
  return {
    scene,
    update(t) {
      glide(keys, t, 36);
      // Line 4: dig; line 5: the sand slides back in.
      const dug = k(t, tD0, tD1), back = k(t, tC0, tC1);
      const top = lerp(0, DEEP, dug) + (SHALLOW - DEEP) * back;
      w.fill(top);
      w.pileAt(0.15 + 0.85 * dug);
      basket(t, t > tD0 - 0.3 && t < tD1 + 0.2 ? 1 : 0, top);
      // Slabs: shown on the wall once the pit is deep, then slide down into the pit.
      chunks.forEach(({ m, y0, i }) => {
        const u = k(t, tC0 + i * 0.18, tC0 + i * 0.18 + 1.0);
        const y = lerp(y0, top - 0.25, u * u);
        m.position.y = y;
        m.scale.setScalar(1 - 0.5 * u);
        m.visible = t > tD1 - 0.2 && u < 0.999 && y + 0.3 > top;
      });
      // The heap grows on the pit floor as the walls slide in.
      const hg = k(t, tC0, tC0 + 0.9);
      heap.visible = hg > 0.01;
      heap.scale.set(1, Math.max(0.001, hg), 1);
      heap.position.y = top + (HEAP / 2) * hg;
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
      ui.label("river", "வைகை ஆறு", new V3(-1.5, 0.05, -12), win(t, at(c, 0, 0.08), at(c, 0, 0.5), 0.25, 0.2), "cool");
      ui.label("sand", "மணல்", new V3(-0.9, -0.9, 0), win(t, at(c, 0, 0.55), c.e(0) + 0.3, 0.25, 0.2));
      ui.label("pit", "குழி", new V3(-0.15, top + 0.05, -0.1), win(t, at(c, 1, 0.35), c.e(1) + 0.15, 0.25, 0.2), "cool");
      ui.label("slide", "மணல் சரியுது!", new V3(0.25, -0.35, -0.2), win(t, at(c, 2, 0.15), c.e(2) + 0.4, 0.2, 0.2), "hot");
      ui.draw.push((X) => {
        const ad = win(t, at(c, 1, 0.3), c.e(1) + 0.1, 0.25, 0.2);
        if (ad > 0.003) {
          const p = screen(new V3(R + 0.3, -0.15, 0)), q = screen(new V3(R + 0.3, DEEP + 0.15, 0));
          arrow(X, p.x, p.y, Math.atan2(q.y - p.y, q.x - p.x), Math.max(140, Math.hypot(q.x - p.x, q.y - p.y)), ad, "#ffffff", 30);
        }
        cross(X, 540, 400, 150, win(t, at(c, 2, 0.45), c.e(2) + 0.4, 0.15, 0.2));
      });
    },
  };
}

// ───────────── 6–7. Ring: the kiln, baked rings; one ring with its size ─────────────
function ringScene(c) {
  const M = mats();
  const scene = new THREE.Scene();
  realSky(scene, { hdri: GOLD, sunFrom: [-0.8, 1], target: [-0.2, 0.4, -0.6], box: 2.6, fog: 0.008, background: 0.02 });
  ground(scene, "clay_floor_001", { tile: 2.2, color: 0xb89c80, fade: [16, 55] });
  for (const [x, z, h, r] of [[-5.5, -12, 8.5, 0.4], [3.5, -14, 9.5, 2.3], [-1.5, -17, 10, 4.1], [8, -16, 9, 1.2]]) palm(scene, x, z, h, r);
  // The kiln: a brick dome with a glowing mouth, a vent on top with a little smoke.
  const KP = new V3(-1.05, 0, -1.9), KR = 1.15;
  const dome = mesh(new THREE.SphereGeometry(KR, 48, 20, 0, Math.PI * 2, 0, Math.PI / 2), M.brick);
  dome.scale.y = 0.88;
  dome.position.copy(KP);
  scene.add(dome);
  blob(scene, KP.x, KP.z, 3.0, 3.0, 0.45);
  const glowTex = (() => {
    const cv = document.createElement("canvas");
    cv.width = cv.height = 128;
    const g = cv.getContext("2d");
    g.fillStyle = "#000";
    g.fillRect(0, 0, 128, 128);
    const gr = g.createRadialGradient(64, 128, 4, 64, 128, 110);
    gr.addColorStop(0, "#ffd080");
    gr.addColorStop(0.35, "#ff6a10");
    gr.addColorStop(0.75, "#3a0c02");
    gr.addColorStop(1, "#000");
    g.fillStyle = gr;
    g.fillRect(0, 0, 128, 128);
    const t = new THREE.CanvasTexture(cv);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  })();
  const mouth = mesh(new THREE.CircleGeometry(0.36, 28, 0, Math.PI), new THREE.MeshStandardMaterial({ color: 0x080402, emissive: 0xffffff, emissiveMap: glowTex, emissiveIntensity: 1.4, roughness: 1 }), false);
  mouth.position.set(KP.x, 0.002, KP.z + KR + 0.005);
  scene.add(mouth);
  // An arch of bricks round the mouth.
  const arch = mesh(new THREE.TorusGeometry(0.4, 0.05, 8, 24, Math.PI), M.brick);
  arch.position.set(KP.x, 0, KP.z + KR - 0.02);
  scene.add(arch);
  const vent = mesh(new THREE.CircleGeometry(0.16, 20).rotateX(-Math.PI / 2), M.vent, false);
  vent.position.set(KP.x, KR * 0.88 + 0.003, KP.z);
  scene.add(vent);
  for (let i = 0; i < 9; i++) {
    const e = mesh(new THREE.DodecahedronGeometry(0.03 + hash(i, 5) * 0.02, 0), i % 3 === 2 ? M.coal : M.ember, false);
    e.position.set(KP.x + (hash(i, 6) - 0.5) * 0.5, 0.02, KP.z + KR + 0.08 + hash(i, 7) * 0.18);
    e.rotation.set(hash(i, 9) * 3, hash(i, 10) * 3, 0);
    scene.add(e);
  }
  // Firewood by the kiln.
  for (let i = 0; i < 5; i++) {
    const lg = mesh(new THREE.CylinderGeometry(0.05, 0.055, 1.1, 12).rotateZ(Math.PI / 2), M.log);
    lg.rotation.y = 0.5 + (hash(i, 2) - 0.5) * 0.2;
    lg.position.set(-2.55 + (i % 3) * 0.11, 0.05 + Math.floor(i / 3) * 0.095, -0.75 + (i % 3) * 0.06);
    scene.add(lg);
  }
  const fire = new THREE.PointLight(0xff7a30, 0, 3.2, 1.5);
  fire.position.set(KP.x, 0.25, KP.z + KR + 0.25);
  scene.add(fire);
  const flames = sprites(scene, 14, { color: 0xff7a20, blending: THREE.AdditiveBlending });
  const smoke = sprites(scene, 8, { color: 0x8a847c });
  // Finished rings stacked by the kiln, and the hero ring in front.
  for (const [x, z, n] of [[0.85, -1.85, 3], [1.35, -1.0, 2], [-2.3, -2.6, 2]])
    for (let j = 0; j < n; j++) {
      const r = makeRing(false, j + (x > 1 ? 1 : 0));
      r.position.set(x, j * RH, z);
      r.rotation.y = hash(j, x * 10) * 3;
      scene.add(r);
      if (j === 0) blob(scene, x, z, 1.1, 1.1, 0.5);
    }
  const hr = makeRing(false);
  const HP = new V3(0, 0, 0.35);
  hr.position.copy(HP);
  scene.add(hr);
  blob(scene, HP.x, HP.z, 1.1, 1.1, 0.55);
  const keys = [
    { t: c.s(0) - 0.4, p: [-0.25, 1.55, 4.3], l: [-0.95, 0.55, -1.6] },
    { t: at(c, 0, 0.45), p: [-0.2, 1.45, 3.9], l: [-0.85, 0.5, -1.4] },
    { t: c.e(0), p: [0.42, 1.25, 4.1], l: [0.05, 0.3, 0.1] },
    { t: c.e(1) + 0.4, p: [0.2, 1.15, 4.0], l: [-0.08, 0.25, 0.3] },
  ];
  const tR = at(c, 0, 0.62);
  return {
    scene,
    update(t) {
      glide(keys, t, 36);
      fire.intensity = 3.2 + 0.6 * Math.sin(t * 11) + 0.35 * Math.sin(t * 23 + 1);
      flames.forEach((s, i) => {
        const u = fract(t * (0.7 + hash(i, 11) * 0.5) + hash(i, 12));
        setSprite(s, KP.x + (hash(i, 13) - 0.5) * 0.45, 0.05 + u * 0.32, KP.z + KR + 0.04, 0.12 + (1 - u) * 0.14, 0.75 * Math.sin(u * Math.PI));
      });
      smoke.forEach((s, i) => {
        const u = fract(t * 0.16 + hash(i, 21));
        setSprite(s, KP.x + u * 0.5 + (hash(i, 22) - 0.5) * 0.15, KR * 0.88 + 0.1 + u * 1.6, KP.z + (hash(i, 23) - 0.5) * 0.2, 0.3 + u * 0.8, 0.32 * Math.sin(u * Math.PI));
      });
      hr.rotation.y = t * 0.25;
      ui.label("kiln", "சூளை", new V3(KP.x, KR * 0.88 + 0.05, KP.z), win(t, at(c, 0, 0.12), tR + 0.2, 0.25, 0.2), "hot");
      ui.label("ring", "சுட்ட மண் வளையம்", new V3(0, RH + 0.05, HP.z), win(t, tR, c.e(0) + 0.25, 0.25, 0.2), "good");
      ui.draw.push((X) => {
        const a1 = win(t, at(c, 1, 0.08), c.e(1) + 0.4, 0.25, 0.2), a2 = win(t, at(c, 1, 0.5), c.e(1) + 0.4, 0.25, 0.2);
        dim(X, screen(new V3(-RO, RH + SP + 0.12, HP.z)), screen(new V3(RO, RH + SP + 0.12, HP.z)), "77 cm", a1, [0, -44]);
        dim(X, screen(new V3(-RO - 0.07, 0, HP.z + 0.2)), screen(new V3(-RO - 0.07, RH, HP.z + 0.2)), "44 cm", a2, [130, 22]);
      });
    },
  };
}

// ───────────── 8–13. Sink: ring in, dig inside, it sinks, new ring on top; sand held; the lock; water ─────────────
function sink(c) {
  const M = mats();
  const scene = new THREE.Scene();
  const w = wellSet(scene, { rings: NR, target: [0, -1.1, 0], box: 2.8 });
  const basket = basketRig(scene);
  const seep = dots(scene, 22, M.waterDot, 0.026, 8);
  seep.castShadow = false;
  // Ropes that lower each new ring from the beam.
  const ropes = [ropeLine(scene, 0.006), ropeLine(scene, 0.006)];
  // Rings land exactly on the knock cues of the script (line 8: 0.4, 0.756; line 9: 0.213, 0.763; line 10: 0.28).
  const LAND = [at(c, 0, 0.4), at(c, 0, 0.756), at(c, 1, 0.213), at(c, 1, 0.763), at(c, 2, 0.28)];
  const DROP = 0.42;
  const sinkWin = (j) => [LAND[j - 1] + 0.12, LAND[j] - DROP - 0.03]; // the stack goes down one ring before ring j comes
  const JOINT = new V3(RM + 0.012, -3 * RH, 0);
  const keys = [
    { t: c.s(0) - 0.4, p: [1.1, 0.75, 5.5], l: [0, -0.4, -0.3] },
    { t: at(c, 0, 0.6), p: [1.0, 0.6, 5.9], l: [0, -0.55, -0.3] },
    { t: c.e(1), p: [1.2, 0.2, 7.3], l: [0, -0.9, -0.3] },
    { t: c.e(2), p: [1.3, 0.05, 8.0], l: [0, -1.05, -0.3] },
    { t: c.e(3), p: [1.2, -0.05, 8.0], l: [0, -1.05, -0.3] },
    { t: at(c, 4, 0.25), p: [0.62, -1.22, 1.55], l: [0.3, -1.3, 0] },
    { t: c.e(4), p: [0.58, -1.24, 1.4], l: [0.3, -1.3, 0] },
    { t: at(c, 5, 0.35), p: [1.0, -1.4, 4.7], l: [0, -1.95, -0.3] },
    { t: c.e(5) + 0.4, p: [1.0, -1.25, 5.3], l: [0, -1.75, -0.3] },
  ];
  const rp = [new V3(), new V3()], top = new V3(0, FRAME_Y - 0.12, FRAME_Z);
  return {
    scene,
    update(t) {
      glide(keys, t, 36);
      let s = 0;
      for (let j = 1; j < NR; j++) s += RH * k(t, ...sinkWin(j));
      const deeper = 0.25 * k(t, c.s(5), at(c, 5, 0.3));
      const fillTop = -RH - s - deeper;
      w.fill(fillTop);
      // Line 12: the rings above the joint lift a little and settle back: the lip goes into the socket.
      const lift = 0.1 * (k(t, at(c, 4, 0.12), at(c, 4, 0.35)) - k(t, at(c, 4, 0.48), at(c, 4, 0.75)));
      let newest = -1, dropping = -1;
      w.rings.forEach((r, j) => {
        const d = k(t, LAND[j] - DROP, LAND[j]);
        r.visible = t > LAND[j] - DROP - 0.01;
        if (r.visible) newest = j;
        if (d > 0 && d < 1) dropping = j;
        r.position.y = -RH - s + j * RH + (1 - d) * 0.75 + (j >= 2 ? lift : 0);
      });
      // The ring being lowered hangs from two ropes.
      ropes.forEach((rr, i) => {
        if (dropping < 0) return rr.set(top, top);
        const y = w.rings[dropping].position.y + RH;
        rp[i].set((i ? 1 : -1) * 0.3, y, -0.2);
        rr.set(rp[i], top);
      });
      // Water at the end (line 13).
      const lvl = lerp(FINAL_FILL, FINAL_WATER, k(t, at(c, 5, 0.3), at(c, 5, 0.9)));
      w.water(FINAL_FILL, lvl);
      for (let i = 0; i < 22; i++) {
        const u = fract(t * 0.5 + hash(i, 21));
        const on = t > at(c, 5, 0.25) && t < c.e(5) + 0.5;
        setDot(seep, i, (hash(i, 22) - 0.5) * 0.55, lerp(-HD + 0.15, Math.min(lvl, FINAL_FILL + 0.05), u), 0.02, on ? 1 : 0.0001);
      }
      seep.instanceMatrix.needsUpdate = true;
      // Digging inside while the stack sinks (line 8 on) and the last bit deeper (line 13).
      let dig = 0;
      if (t > LAND[0] + 0.1 && t < LAND[NR - 1] - 0.1) dig = 1;
      if (t > c.s(5) - 0.4 && t < at(c, 5, 0.32)) dig = 1;
      basket(t, dig, fillTop);
      w.pileAt(0.35 + 0.65 * clamp01(s / ((NR - 1) * RH)));
      // Labels and icons.
      ui.label("first", "முதல் வளையம்", new V3(-RO, 0.02, 0), win(t, LAND[0] - 0.1, LAND[1] - DROP, 0.2, 0.15), "good");
      ui.label("inside", "உள்ள மணல் மட்டும்", new V3(0.12, fillTop + 0.02, -0.05), win(t, at(c, 0, 0.6), LAND[1] - DROP - 0.05, 0.2, 0.15), "cool");
      if (newest >= 1 && t < c.e(2) + 0.2) {
        const r = w.rings[newest];
        ui.label("new", "புது வளையம்", new V3(-RO, r.position.y + RH, 0), win(t, LAND[newest] - 0.15, Math.min(LAND[newest] + 1.1, c.e(2) + 0.2), 0.2, 0.2), "good");
      }
      ui.label("push", "மணல் தள்ளுது", new V3(-1.0, -0.45, 0), win(t, at(c, 3, 0.1), c.e(3) + 0.2, 0.25, 0.2), "hot");
      ui.label("hold", "வளையம் தாங்குது", new V3(RO + 0.02, 0.02, 0), win(t, at(c, 3, 0.45), c.e(3) + 0.2, 0.25, 0.2), "good");
      ui.label("lock", "பூட்டு", JOINT.clone().add(new V3(-0.03, 0.06, 0)), win(t, at(c, 4, 0.45), c.e(4) + 0.1, 0.25, 0.15), "good");
      ui.label("spring", "ஊத்து தண்ணி", new V3(-0.2, -2.6, 0.02), win(t, at(c, 5, 0.3), c.e(5) + 0.4, 0.25, 0.2), "cool");
      ui.draw.push((X) => {
        // Lines 9–10: the stack goes down.
        const ad = win(t, at(c, 1, 0.05), c.e(2) + 0.2, 0.25, 0.2);
        if (ad > 0.003) {
          const p = screen(new V3(RO + 0.32, -0.15, 0)), q = screen(new V3(RO + 0.32, -1.05, 0));
          arrow(X, p.x, p.y, Math.PI / 2, Math.max(150, q.y - p.y), ad, "#ffffff", 30);
        }
        // Line 11: sand pushes from both sides and stops at the rings.
        const ap = win(t, at(c, 3, 0.05), c.e(3) + 0.2, 0.25, 0.2);
        if (ap > 0.003)
          for (const y of [-0.7, -1.2, -1.75])
            for (const sd of [-1, 1]) {
              const nudge = 0.04 * Math.sin(t * 3 + y * 4);
              const p = screen(new V3(sd * (1.05 + nudge), y, 0)), q = screen(new V3(sd * (RO + 0.04), y, 0));
              arrow(X, p.x, p.y, Math.atan2(q.y - p.y, q.x - p.x), Math.hypot(q.x - p.x, q.y - p.y), ap, "#ff8a1f", 26);
            }
        tick(X, 840, 330, 120, win(t, at(c, 3, 0.55), c.e(3) + 0.2, 0.15, 0.2));
        // Line 12: a circle on the lock.
        const al = win(t, at(c, 4, 0.2), c.e(4) + 0.1, 0.2, 0.15);
        if (al > 0.003) {
          const p = screen(JOINT);
          X.save();
          X.globalAlpha = Math.min(1, al * 1.4);
          X.lineWidth = 12;
          X.strokeStyle = "#ff2d20";
          X.beginPath();
          X.arc(p.x, p.y, 150, 0, Math.PI * 2);
          X.stroke();
          X.restore();
        }
        tick(X, 800, 520, 120, win(t, at(c, 5, 0.75), c.e(5) + 0.4, 0.15, 0.2));
      });
    },
  };
}

/** Thumbnail: the finished well from the hook shot (no labels). */
export const THUMB = {
  at: 1.6,
  y: 130,
  shift: 0.2,
  lines: [
    { text: "கீழடி கிணறு ஏன்", kind: "ink", size: 92 },
    { text: "<em>வளையம்</em> வளையமா இருக்கு?", kind: "banner", size: 92 },
    { text: "மணல் <em>சரியாத ரகசியம்!</em>", kind: "banner", size: 70, y: 0, color: "#0b1d4a", stroke: "#030a1f", tilt: 0.025 },
  ],
};

export const SCENES = {
  hook: (c, tl) => hero(c, tl, "start"),
  outro: (c, tl) => hero(c, tl, "end"),
  dig,
  ring: ringScene,
  sink,
};
