/**
 * Ulagam Ippo 39 "Kumizhi Tank Sluice": the kumizhi thoombu, the bottom sluice of old Tamil eris.
 * Story (lines 2, 6, 7, 14–16 are skipped in the script): build an earth bund, rain fills the eri → the fields
 * need water: just cut the bund at the top? → the rush eats the bund and breaks it → so the elders built a stone
 * box on the tank bed, inside the eri → a hole on top closed by a knob-shaped stone (kumizh), small holes at the
 * bottom → a tunnel under the bund straight to the fields → someone swims out and lifts the stone → the water
 * swirls in and drags the bottom silt out with it → the silt feeds the fields and the eri does not silt up (as
 * people explain it) → loops back to the hook.
 *
 * REAL look (kit/real.js, remade 2026-12-22 from the old toy diorama): sunny partly-cloudy sky, overcast sky for
 * the rain; earth, grass, granite blocks and water as photo textures. No people: ripples on the water show the
 * swimmer, clods fly out of the notch as it is dug.
 * The set: tank (x < XI) | earth bund (XI…XO) | paddy fields (x > XO), all running to the horizon. The tunnel
 * and the field channel run along x in the strip z ∈ [HZ0, 0]; cut views end the world at z = 0 (an excavation
 * section, like 37) and show the stone box, the tunnel and the water in section. 1 unit ≈ 2 m.
 */
import { THREE, V3, V2, ui, camera, W, H, clamp01, ease, lerp, k, win, fract, hash, dots, setDot, sprites, setSprite, glide } from "/core.js";
import { loadReal, realSky, pbr, rbox, worldUV, water } from "/kit/real.js";
import { cross, tick, arrow, sparkles } from "/kit/icons.js";

const SUNNY = "kloofendal_48d_partly_cloudy_puresky", GREY = "kloofendal_overcast_puresky";

export async function preload() {
  await loadReal({
    hdri: [SUNNY, GREY],
    tex: ["brown_mud_dry", "leafy_grass", "sandstone_blocks_05", "rock_01", "clay_floor_001", "palm_tree_bark", "hessian_230"],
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

const FADE = [26, 70];
/** Distance fade + a second, larger colour sample (as kit ground()), for every big ground surface. */
function fadeShader(mat, fade = FADE) {
  mat.transparent = true;
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uFade = { value: new V2(fade[0], fade[1]) };
    sh.fragmentShader = sh.fragmentShader
      .replace("#include <common>", "#include <common>\nuniform vec2 uFade;")
      .replace(
        "#include <map_fragment>",
        `#ifdef USE_MAP
  vec4 sampledDiffuseColor = texture2D( map, vMapUv );
  vec4 big = texture2D( map, vMapUv * 0.137 + vec2( 0.37, 0.61 ) );
  sampledDiffuseColor.rgb = mix( sampledDiffuseColor.rgb, sampledDiffuseColor.rgb * big.rgb / max( vec3( 0.08 ), vec3( dot( big.rgb, vec3( 0.333 ) ) ) ) * 0.95, 0.45 );
  diffuseColor *= sampledDiffuseColor;
#endif`,
      )
      .replace("#include <dithering_fragment>", "#include <dithering_fragment>\n gl_FragColor.a *= 1.0 - smoothstep( uFade.x, uFade.y, length( vViewPosition ) );");
  };
  mat.customProgramCacheKey = () => "fade39";
  return mat;
}
/** The section face: soil layers by world height (wavy bands), darker clay low down. */
function strata(mat) {
  mat.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vSW;")
      .replace("#include <project_vertex>", "#include <project_vertex>\nvSW = (modelMatrix * vec4(transformed, 1.0)).xyz;");
    sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec3 vSW;").replace(
      "#include <map_fragment>",
      `#include <map_fragment>
  {
    float y = vSW.y + 0.03 * sin(vSW.x * 2.1) + 0.015 * sin(vSW.x * 6.7 + 1.3);
    float b = 0.5 + 0.5 * sin(y * 11.0) * sin(y * 3.1 + 0.8);
    b = smoothstep(0.25, 0.75, b);
    vec3 band = mix(vec3(1.06, 1.02, 0.96), vec3(0.82, 0.72, 0.6), b);
    float low = 1.0 - smoothstep(-1.35, -0.95, y);
    band = mix(band, vec3(0.74, 0.66, 0.6), low);
    diffuseColor.rgb *= band;
  }`,
    );
  };
  mat.customProgramCacheKey = () => "strata39";
  return mat;
}

let MAT = null;
function mats() {
  if (MAT) return MAT;
  MAT = {
    cut: strata(pbr("brown_mud_dry", { tile: 1.1, color: 0xe2bf92 })),
    bed: fadeShader(pbr("brown_mud_dry", { tile: 1.4, color: 0x9a8268 })),
    dry: fadeShader(pbr("brown_mud_dry", { tile: 1.6, color: 0xc6ab8c })),
    field: fadeShader(pbr("leafy_grass", { tile: 1.1, color: 0xa8c070 })),
    bund: fadeShader(pbr("leafy_grass", { tile: 0.9, color: 0xc4bb8a })),
    floor: fadeShader(pbr("brown_mud_dry", { tile: 1.6, color: 0x6a5c4e })),
    trench: pbr("brown_mud_dry", { tile: 0.8, color: 0x84705a }),
    silt: pbr("clay_floor_001", { tile: 0.7, color: 0x6a5240, roughness: 0.75 }),
    stone: pbr("sandstone_blocks_05", { tile: 0.75, color: 0xaaa69e }),
    rock: pbr("rock_01", { tile: 0.7, color: 0xb2aea6 }),
    ridge: pbr("brown_mud_dry", { tile: 0.7, color: 0x8a6e54 }),
    palm: pbr("palm_tree_bark", { repeat: [1, 6], color: 0x7a6a5a }),
    frond: pbr("hessian_230", { repeat: [1, 4], color: 0x5e7a2c, side: THREE.DoubleSide }),
    siltDot: std(0x6b4a2e, { roughness: 1 }),
    clod: std(0x8a6a4a, { roughness: 1 }),
    rain: new THREE.MeshBasicMaterial({ color: 0xdfe7ee, transparent: true, opacity: 0.38, depthWrite: false }),
    plotWater: new THREE.MeshPhysicalMaterial({ color: 0x55665a, roughness: 0.05, clearcoat: 1, clearcoatRoughness: 0.05, transparent: true, opacity: 0.78 }),
    ring: new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.5, depthWrite: false }),
  };
  return MAT;
}

// ───────────── the set ─────────────
const BOT = -1.55; // excavation floor in front of the cut
const BED = -0.3; // tank bed
const FLD = -0.55; // field level (= tunnel roof)
const TY0 = -0.97; // tunnel / channel / stone-box floor
const TY1 = FLD;
const CREST = 0.85; // bund top
const WL = 0.55; // full tank
const XI = -1.6, XC0 = -0.45, XC1 = 0.45, XO = 1.6;
const XL = -70, XR = 70, ZFAR = -70, ZNEAR = 70;
const HZ0 = -0.4; // tunnel/channel strip z ∈ [HZ0, 0]
// The stone box (கல் பெட்டி): x ∈ CX ± CW, z ∈ [CZ0, 0], floor TY0, roof top TOP. Plug hole at (CX, CZ).
const CX = -4.2, CW = 0.65, CZ0 = -1.0, CZ = -0.5;
const TOP = BED + 0.5;
const WT = 0.12;
const R0 = TOP - WT; // roof underside
const FTOP = 1.45; // stone frame (two pillars + beam) top
const LIFT = 0.2; // how far the stone plug rises
const HOLE_Y = BED + 0.075; // the small bottom holes
const BACK_HOLES = [CX - 0.36, CX, CX + 0.36]; // in the back wall (x)
const SIDE_HOLES = [-0.72, -0.3]; // in the -x wall (z)
const PROF = [[XI, BED], [XC0, CREST], [XC1, CREST], [XO, TY1]]; // the bund's surface, inner toe → outer toe

const rect = (x0, x1, z0, z1) => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];
/** A flat ground piece: polygon of world (x, z) points at height y, world UVs. */
function flat(scene, pts, y, mat) {
  const g = new THREE.ShapeGeometry(new THREE.Shape(pts.map(([x, z]) => new V2(x, -z)))).rotateX(-Math.PI / 2);
  worldUV(g);
  const m = new THREE.Mesh(g, mat);
  m.position.y = y;
  m.receiveShadow = true;
  scene.add(m);
  return m;
}
/** A vertical polygon of (x, y) points in the plane z, facing +z (the cut face). */
function face(scene, pts, z, mat) {
  const g = new THREE.ShapeGeometry(new THREE.Shape(pts.map(([x, y]) => new V2(x, y))));
  worldUV(g);
  const m = mesh(g, mat, false);
  m.receiveShadow = true;
  m.position.z = z;
  scene.add(m);
  return m;
}
/** A box from corner ranges, world UVs, its pivot at the bottom centre (scale.y grows it from the ground). */
function pbox(x0, x1, y0, y1, z0, z1, m, parent, shadow = true) {
  const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
  const g = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0);
  g.translate(cx, (y0 + y1) / 2, cz);
  worldUV(g);
  g.translate(-cx, -y0, -cz);
  const o = mesh(g, m, shadow);
  o.position.set(cx, y0, cz);
  if (parent) parent.add(o);
  return o;
}

/** A coconut palm (shared geometry, from 37/47). */
let PALMG = null;
function palm(parent, x, y, z, h = 5, rot = 0) {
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
  g.position.set(x, y, z);
  g.rotation.y = rot;
  parent.add(g);
  return g;
}

/**
 * The bund: its surface swept along the rows zs (smooth normals round the crest). set(fn) scales each row's
 * height above the base by fn(z) (1 = full bund, 0 = flat): it rises, or a breach is cut in it.
 */
function bundMesh(scene, zs, mat) {
  const nz = zs.length, np = PROF.length;
  const pos = new Float32Array(nz * np * 3), uv = new Float32Array(nz * np * 2);
  const arc = [0];
  for (let i = 1; i < np; i++) arc.push(arc[i - 1] + Math.hypot(PROF[i][0] - PROF[i - 1][0], PROF[i][1] - PROF[i - 1][1]));
  const idx = [];
  for (let j = 0; j < nz; j++)
    for (let i = 0; i < np; i++) {
      const v = j * np + i;
      pos.set([PROF[i][0], PROF[i][1], zs[j]], v * 3);
      uv.set([zs[j], arc[i]], v * 2);
      if (j < nz - 1 && i < np - 1) {
        const a = v, b = v + 1, c = v + np, d = c + 1;
        idx.push(a, c, b, b, c, d);
      }
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  g.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  const m = mesh(g, mat);
  m.frustumCulled = false;
  scene.add(m);
  const P = g.attributes.position;
  return {
    mesh: m,
    set(fn) {
      for (let j = 0; j < nz; j++) {
        const s = Math.max(0.001, fn(zs[j]));
        for (let i = 0; i < np; i++) P.setY(j * np + i, TY1 + (PROF[i][1] - TY1) * s);
      }
      P.needsUpdate = true;
      g.computeVertexNormals();
    },
  };
}
/** The bund's surface height at x for a row scaled by s. */
function bundY(x, s = 1) {
  if (x <= XI) return BED;
  if (x >= XO) return FLD;
  for (let i = 0; i < PROF.length - 1; i++) {
    const [x0, y0] = PROF[i], [x1, y1] = PROF[i + 1];
    if (x <= x1) return TY1 + (lerp(y0, y1, (x - x0) / (x1 - x0)) - TY1) * s;
  }
  return FLD;
}

/** A silt layer: a box whose top bends per x. set(fn) puts the top at BED + fn(x). */
function siltPiece(scene, x0, x1, z0, z1, segs) {
  const M = mats();
  const g = new THREE.BoxGeometry(x1 - x0, 1, z1 - z0, segs, 1, 1);
  g.translate((x0 + x1) / 2, BED - 0.004 + 0.5, (z0 + z1) / 2);
  worldUV(g);
  g.translate(0, -(BED - 0.004), 0);
  const pos = g.attributes.position;
  const top = [];
  for (let i = 0; i < pos.count; i++) if (pos.getY(i) > 0.5) top.push(i);
  const m = mesh(g, M.silt);
  m.castShadow = false;
  m.position.y = BED - 0.004;
  scene.add(m);
  return {
    m,
    set(fn) {
      let mx = 0;
      for (const i of top) {
        const h = Math.max(0.001, fn(pos.getX(i)));
        mx = Math.max(mx, h);
        pos.setY(i, h + 0.004);
      }
      pos.needsUpdate = true;
      g.computeVertexNormals();
      m.visible = mx > 0.006;
    },
  };
}
const dip = (x, x0, d, w) => d * Math.exp(-(((x - x0) / w) ** 2));
function along(pts, lens, total, u, out) {
  let d = clamp01(u) * total;
  for (let i = 0; i < lens.length; i++) {
    if (d <= lens[i] || i === lens.length - 1) {
      const f = lens[i] > 0 ? clamp01(d / lens[i]) : 0;
      return out.copy(pts[i]).lerp(pts[i + 1], f);
    }
    d -= lens[i];
  }
  return out.copy(pts[pts.length - 1]);
}
function polyline(pts) {
  const lens = [];
  let total = 0;
  for (let i = 0; i < pts.length - 1; i++) {
    const l = pts[i].distanceTo(pts[i + 1]);
    lens.push(l);
    total += l;
  }
  return { pts, lens, total };
}
/** A strip of quads at z (facing +z) whose corners are set per frame: set([[x0, x1, y0, y1], …]). */
function quads(scene, n, mat, z) {
  const g = new THREE.BufferGeometry();
  const pos = new Float32Array(n * 12);
  const nor = new Float32Array(n * 12);
  for (let i = 0; i < n * 4; i++) nor[i * 3 + 2] = 1;
  const idx = [];
  for (let i = 0; i < n; i++) idx.push(i * 4, i * 4 + 2, i * 4 + 1, i * 4 + 2, i * 4 + 3, i * 4 + 1);
  g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  g.setAttribute("normal", new THREE.BufferAttribute(nor, 3));
  g.setIndex(idx);
  const m = new THREE.Mesh(g, mat);
  m.frustumCulled = false;
  m.renderOrder = 2;
  m.position.z = z;
  scene.add(m);
  return {
    mesh: m,
    set(list) {
      pos.fill(0);
      list.forEach(([x0, x1, y0, y1], i) => {
        if (y1 <= y0 + 0.002 || x1 <= x0) return;
        pos.set([x0, y1, 0, x1, y1, 0, x0, y0, 0, x1, y0, 0], i * 12);
      });
      g.attributes.position.needsUpdate = true;
    },
  };
}
/** Re-shapes a kit water() sheet to the rectangle x0…x1 × z0…z1 (anchored at x0 so scale.x trims it). */
function waterRect(w, x0, x1, z0, z1) {
  const g = new THREE.PlaneGeometry(x1 - x0, z1 - z0).rotateX(-Math.PI / 2);
  g.translate((x1 - x0) / 2, 0, (z0 + z1) / 2);
  worldUV(g);
  w.mesh.geometry.dispose();
  w.mesh.geometry = g;
  w.mesh.position.x = x0;
  w.mesh.frustumCulled = false;
  return x1 - x0;
}

/**
 * Build the tank world. opts: cut (the world ends at z = 0, the section shows), sluice (the stone box, frame
 * and tunnel; cut views only), tunnelFill (earth fills the tunnel until it is "built"), hdri, target/box (shadow
 * area), dryFields (bare soil instead of green paddy), zs (bund rows for animated bunds).
 */
function world(scene, { cut = false, sluice = false, tunnelFill = false, hdri = SUNNY, sunFrom = [-0.8, 1], target = [-2, 0, 0], box = 9, dryFields = false, zs = null, exposure = 1 } = {}) {
  const M = mats();
  realSky(scene, { hdri, sunFrom, target, box, fog: 0.006, exposure });
  const Z1 = cut ? 0 : ZNEAR;
  // Tank bed (a notch round the stone box's pit in cut views).
  if (sluice) flat(scene, [[XL, 0], [CX - CW, 0], [CX - CW, CZ0], [CX + CW, CZ0], [CX + CW, 0], [XI, 0], [XI, ZFAR], [XL, ZFAR]], BED, M.bed);
  else flat(scene, rect(XL, XI + 0.02, ZFAR, Z1), BED, M.bed);
  // Fields (with the open channel trench along the cut in cut views).
  const fieldMat = dryFields ? M.dry : M.field;
  if (cut) {
    flat(scene, rect(XO - 0.02, XR, ZFAR, HZ0), FLD, fieldMat);
    flat(scene, rect(XO - 0.02, XR, HZ0, 0), TY0, M.trench);
    pbox(XO, XR, TY0, FLD, HZ0 - 0.004, HZ0, M.cut, scene, false);
    // The section face (z = 0): ground below the bed / tunnel / channel, and the earth over the tunnel.
    face(scene, [[XL, BOT], [XR, BOT], [XR, TY0], [CX - CW, TY0], [CX - CW, BED], [XL, BED]], 0, M.cut);
    face(scene, [[CX + CW, TY1], [XI + 0.001, TY1], [XI + 0.001, BED], [CX + CW, BED]], 0, M.cut);
    // The excavation floor in front of the section.
    flat(scene, rect(XL, XR, 0, ZNEAR), BOT, M.floor);
    // The pit the box sits in (seen before the box is built).
    if (sluice) {
      pbox(CX - CW, CX + CW, TY0, BED, CZ0, CZ0 + 0.002, M.cut, scene, false);
      pbox(CX - CW, CX - CW + 0.002, TY0, BED, CZ0, 0, M.cut, scene, false);
      pbox(CX + CW - 0.002, CX + CW, TY0, BED, CZ0, HZ0, M.cut, scene, false);
      pbox(CX + CW - 0.002, CX + CW, TY1, BED, HZ0, 0, M.cut, scene, false);
    }
  } else flat(scene, rect(XO - 0.02, XR, ZFAR, ZNEAR), FLD, fieldMat);
  // The bund.
  const rows = zs ?? (cut ? [ZFAR, -40, -20, -10, -5, -2, 0] : [ZFAR, -40, -20, -10, 0, 10, 20, 40, ZNEAR]);
  const bund = bundMesh(scene, rows, M.bund);
  if (cut) face(scene, [...PROF, [XI, TY1]], 0, M.cut);
  // Palms: on the bund's outer toe and over the fields.
  const PALMS = [[XO + 0.45, -4.6, 4.8, 0.3], [XO + 0.4, -9.5, 5.2, 2.1], [XO + 0.5, -15, 5, 1.0], [4.2, -8, 5.2, 4], [7.5, -11, 5.6, 2.6], [10.5, -7.2, 4.7, 5], [13, -13, 5.3, 1.7], [5.8, -18, 5.4, 3.3]];
  for (const [x, z, h, r] of PALMS) if (z < Z1 - 1) palm(scene, x, FLD, z, h, r);
  // Paddy plots (ridges, water sheets, paddy) just behind the channel (cut views) or dry plots (others).
  const plots = [];
  const paddyM = std(0x6fa83a, { roughness: 0.75 });
  let paddyG = null;
  if (!dryFields) {
    const px = [XO + 0.35, 7.8], nx = 3, gx = (px[1] - px[0]) / nx;
    const zones = cut ? [[-5.8, HZ0 - 0.18]] : [[-5.8, -0.4], [0.4, 5.8]];
    for (const [za, zb] of zones)
      for (let j = 0; j < 2; j++)
        for (let i = 0; i < nx; i++) {
          const x0 = px[0] + i * gx, x1 = x0 + gx - 0.1;
          const z0 = za + ((zb - za) / 2) * j, z1 = z0 + (zb - za) / 2 - 0.1;
          plots.push({ x0, x1, z0, z1, cx: (x0 + x1) / 2, cz: (z0 + z1) / 2 });
        }
    const rH = 0.06;
    for (const p of plots) {
      rbox(p.x1 - p.x0 + 0.1, rH, 0.09, M.ridge, p.cx, FLD + rH / 2, p.z0 - 0.045, scene, { bevel: 0.025 });
      rbox(p.x1 - p.x0 + 0.1, rH, 0.09, M.ridge, p.cx, FLD + rH / 2, p.z1 + 0.045, scene, { bevel: 0.025 });
      rbox(0.09, rH, p.z1 - p.z0, M.ridge, p.x0 - 0.045, FLD + rH / 2, p.cz, scene, { bevel: 0.025 });
      rbox(0.09, rH, p.z1 - p.z0, M.ridge, p.x1 + 0.045, FLD + rH / 2, p.cz, scene, { bevel: 0.025 });
      const wp = new THREE.Mesh(new THREE.PlaneGeometry(p.x1 - p.x0, p.z1 - p.z0), M.plotWater);
      wp.rotation.x = -Math.PI / 2;
      wp.position.set(p.cx, FLD + 0.025, p.cz);
      wp.receiveShadow = true;
      scene.add(wp);
      p.water = wp;
    }
    const spots = [];
    for (const p of plots)
      for (let x = p.x0 + 0.07; x < p.x1 - 0.04; x += 0.12)
        for (let z = p.z0 + 0.07; z < p.z1 - 0.04; z += 0.12) spots.push([x + (hash(spots.length, 3) - 0.5) * 0.04, z + (hash(spots.length, 4) - 0.5) * 0.04]);
    // Each clump = 4 thin blades leaning out a little.
    const pg = new THREE.ConeGeometry(0.011, 0.2, 4);
    pg.translate(0, 0.1, 0);
    const NB = 4;
    const paddy = new THREE.InstancedMesh(pg, paddyM, spots.length * NB);
    paddy.castShadow = false;
    paddy.receiveShadow = true;
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new V3(), ps = new V3(), eu = new THREE.Euler();
    spots.forEach(([x, z], i) => {
      for (let b = 0; b < NB; b++) {
        const n = i * NB + b, ang = hash(i, 7) * 6 + (b / NB) * Math.PI * 2;
        eu.set(0.28 + hash(n, 9) * 0.2, ang, 0, "YXZ");
        q.setFromEuler(eu);
        sc.set(1, 0.75 + hash(n, 8) * 0.5, 1);
        ps.set(x + Math.sin(ang) * 0.012, 0, z + Math.cos(ang) * 0.012);
        paddy.setMatrixAt(n, m4.compose(ps, q, sc));
      }
    });
    paddyG = new THREE.Group();
    paddyG.add(paddy);
    paddyG.position.y = FLD;
    scene.add(paddyG);
  } else {
    // Dry plots: ridge lines over bare soil.
    for (let j = 0; j <= 8; j++) rbox(11.5, 0.06, 0.1, M.ridge, XO + 0.3 + 5.75, FLD + 0.03, -8 + j * 2, scene, { bevel: 0.025 });
    for (let i = 0; i <= 5; i++) rbox(0.1, 0.06, 16, M.ridge, XO + 0.3 + i * 2.3, FLD + 0.03, 0, scene, { bevel: 0.025 });
  }
  const dry = new THREE.Color(0xb8b060), lush = new THREE.Color(0x5e9e2e);
  // Tank water: a sky-reflecting sheet up to the bund's inner slope, and (cut views) its see-through section.
  const lake = water(scene, { y: WL, color: 0x1d4f52, tile: 1.1, wave: 0.2, fade: FADE });
  const lakeX1 = XC0 + 0.05;
  const lakeW = waterRect(lake, XL, lakeX1, ZFAR, Z1);
  const lakeMud = new THREE.Color(0x6a5434), lakeCol = new THREE.Color(0x1d4f52);
  const faceMat = new THREE.MeshStandardMaterial({ color: 0x2f6a66, roughness: 0.1, transparent: true, opacity: 0.5, depthWrite: false });
  const lakeFace = cut ? quads(scene, 3, faceMat, -0.003) : null;
  const faceCol = new THREE.Color(0x2f6a66), faceMud = new THREE.Color(0x7a6444);
  // Silt layer on the tank bed (cut views: the pieces leave out the box).
  const silt = [];
  if (cut) {
    silt.push(siltPiece(scene, -22, CX - CW, -30, 0, 64));
    silt.push(siltPiece(scene, CX + CW, XI + 0.25, -30, 0, 24));
    silt.push(siltPiece(scene, CX - CW, CX + CW, -30, CZ0, 8));
  }
  let level = WL;
  const o = {
    scene, bund, silt, plots, lake, Z1,
    /** Tank water level (top y); hidden at or below the bed. */
    setWater(lv0, t = 0) {
      const lv = Math.max(BED + 0.001, lv0);
      level = lv;
      const xe = XI + ((lv - BED) / (CREST - BED)) * (XC0 - XI) + 0.03;
      lake.mesh.scale.x = (xe - XL) / lakeW;
      lake.mesh.position.y = lv;
      lake.mesh.visible = lv0 > BED + 0.01;
      lake.update(t);
      if (lakeFace) {
        lakeFace.mesh.visible = lake.mesh.visible;
        lakeFace.set(sluice ? [[XL, CX - CW, BED, lv], [CX - CW, CX + CW, TOP, lv], [CX + CW, xe, BED, lv]] : [[XL, xe, BED, lv]]);
      }
    },
    /** 0 = clear, 1 = muddy brown. */
    setMud(m) {
      lake.material.color.copy(lakeCol).lerp(lakeMud, m);
      faceMat.color.copy(faceCol).lerp(faceMud, m);
    },
    setSilt(fn) {
      silt.forEach((s) => s.set(fn));
    },
    /** Paddy growth g (0 = short, pale; 1 = tall, green). */
    setPaddy(g) {
      if (!paddyG) return;
      paddyG.scale.set(1, Math.max(0.001, lerp(0.4, 1, g)), 1);
      paddyM.color.copy(dry).lerp(lush, clamp01(g));
    },
    /** Plot i flooded 0–1. */
    setPlot(i, f) {
      const p = plots[i];
      if (!p) return;
      p.water.visible = f > 0.01;
      p.water.scale.set(1, Math.max(0.001, f), 1);
    },
    get level() {
      return level;
    },
  };
  o.setWater(WL);
  o.setSilt(() => 0);
  o.setPaddy(1);
  plots.forEach((_, i) => o.setPlot(i, 1));
  if (sluice) Object.assign(o, stoneBox(scene, { tunnelFill, getLevel: () => level }));
  return o;
}

/** The kumizhi: stone box, roof with the top hole, the knob plug on a stone rod, two pillars + beam; the tunnel. */
function stoneBox(scene, { tunnelFill, getLevel }) {
  const M = mats();
  const g = new THREE.Group();
  scene.add(g);
  const x0 = CX - CW, x1 = CX + CW, z1 = 0;
  const floor = pbox(x0, x1, TY0 - 0.001, TY0 + 0.05, CZ0, z1, M.stone, g);
  const walls = [];
  // Back wall (z = CZ0): solid below the bed, three small holes at bed level, solid above.
  const bw = new THREE.Group();
  pbox(x0, x1, TY0, BED, CZ0, CZ0 + WT, M.stone, bw);
  const hw = 0.2;
  const edges = [x0, ...BACK_HOLES.flatMap((h) => [h - hw / 2, h + hw / 2]), x1];
  for (let i = 0; i < edges.length; i += 2) pbox(edges[i], edges[i + 1], BED, BED + 0.15, CZ0, CZ0 + WT, M.stone, bw);
  pbox(x0, x1, BED + 0.15, R0, CZ0, CZ0 + WT, M.stone, bw);
  g.add(bw);
  walls.push(bw);
  // -x wall (along z): two small holes.
  const sw = new THREE.Group();
  pbox(x0, x0 + WT, TY0, BED, CZ0 + WT, z1, M.stone, sw);
  const ez = [CZ0 + WT, ...SIDE_HOLES.flatMap((h) => [h - hw / 2, h + hw / 2]), z1];
  for (let i = 0; i < ez.length; i += 2) pbox(x0, x0 + WT, BED, BED + 0.15, ez[i], ez[i + 1], M.stone, sw);
  pbox(x0, x0 + WT, BED + 0.15, R0, CZ0 + WT, z1, M.stone, sw);
  g.add(sw);
  walls.push(sw);
  // +x wall: the tunnel mouth at the bottom (strip HZ0…0).
  const ew = new THREE.Group();
  pbox(x1 - WT, x1, TY0, R0, CZ0 + WT, HZ0, M.stone, ew);
  pbox(x1 - WT, x1, TY1, R0, HZ0, z1, M.stone, ew);
  g.add(ew);
  walls.push(ew);
  // Roof slabs round the square top hole (half size HH at CX, CZ).
  const HH = 0.17;
  const roof = new THREE.Group();
  pbox(x0, CX - HH, R0, TOP, CZ0, z1, M.stone, roof);
  pbox(CX + HH, x1, R0, TOP, CZ0, z1, M.stone, roof);
  pbox(CX - HH, CX + HH, R0, TOP, CZ0, CZ - HH, M.stone, roof);
  pbox(CX - HH, CX + HH, R0, TOP, CZ + HH, z1, M.stone, roof);
  g.add(roof);
  // Plug (kumizh): a stone knob, its cone sitting in the hole; a square stone rod up through the beam.
  const plug = new THREE.Group();
  const prof = [[0.001, -0.16], [0.11, -0.16], [0.2, 0.02], [0.21, 0.06], [0.15, 0.09], [0.08, 0.13], [0.001, 0.16]].map(([r, y]) => new V2(r, y));
  const kg = new THREE.LatheGeometry(prof, 40);
  kg.computeVertexNormals();
  plug.add(mesh(kg, M.rock));
  const rodLen = FTOP + 0.3 - (TOP + 0.15);
  plug.add(Object.assign(rbox(0.09, rodLen, 0.09, M.rock, 0, 0.15 + rodLen / 2, 0, null, { bevel: 0.015 })));
  plug.add(rbox(0.46, 0.08, 0.08, M.rock, 0, 0.15 + rodLen, 0, null, { bevel: 0.02 }));
  plug.position.set(CX, TOP, CZ);
  g.add(plug);
  // Two pillars on the roof, a beam on top (the rod passes through it).
  const frame = new THREE.Group();
  for (const s of [-1, 1]) rbox(0.2, FTOP - TOP, 0.2, M.rock, CX + s * 0.47, (TOP + FTOP) / 2, CZ, frame, { bevel: 0.025, uvShift: [s * 0.3, 0.1] });
  rbox(1.3, 0.14, 0.26, M.rock, CX, FTOP + 0.07, CZ, frame, { bevel: 0.03 });
  g.add(frame);
  // The tunnel: lining slices from the box to the bund's outer toe (floor, roof, back wall), and earth fills.
  const NT = 12, tx0 = x1, tx1 = XO;
  const tunnel = [];
  for (let i = 0; i < NT; i++) {
    const a = tx0 + ((tx1 - tx0) * i) / NT, b = tx0 + ((tx1 - tx0) * (i + 1)) / NT;
    const seg = new THREE.Group();
    pbox(a, b, TY0 - 0.001, TY0 + 0.04, HZ0, 0, M.stone, seg);
    pbox(a, b, TY1 - 0.045, TY1 + 0.001, HZ0, 0, M.stone, seg);
    pbox(a, b, TY0, TY1, HZ0, HZ0 + 0.045, M.stone, seg);
    scene.add(seg);
    const fill = tunnelFill ? pbox(a, b, TY0 + 0.001, TY1 - 0.001, HZ0 + 0.001, -0.001, M.cut, scene, false) : null;
    tunnel.push({ seg, fill, a, b });
  }
  // Water: in the box and the tunnel (see-through sections), and in the field channel (a sheet + section).
  const wMat = new THREE.MeshStandardMaterial({ color: 0x5f6a52, roughness: 0.1, transparent: true, opacity: 0.6, depthWrite: false });
  const inner = quads(scene, 3, wMat, -0.003);
  const ch = water(scene, { y: TY0 + 0.2, color: 0x5a4a30, tile: 0.5, wave: 0.3, speed: 0.35, fade: FADE });
  waterRect(ch, XO - 0.05, XR, HZ0, -0.002);
  const cMud = new THREE.Color(0x5a4a30), cClear = new THREE.Color(0x2a5450);
  // Flow particles: bubbles swirling into the top hole; silt from the bed into the bottom holes; silt down the tunnel.
  const swirl = sprites(scene, 26, { color: 0xeaf6ff });
  const inS = dots(scene, 30, M.siltDot, 0.019, 8);
  const outS = dots(scene, 46, M.siltDot, 0.02, 8);
  for (const d of [inS, outS]) d.castShadow = false;
  const inPaths = [];
  for (let i = 0; i < 30; i++) {
    const back = i % 5 < 3;
    let p0, p1, p2;
    if (back) {
      const hx = BACK_HOLES[i % 3];
      p0 = new V3(hx + (hash(i, 1) - 0.5) * 0.5, BED + 0.06, CZ0 - 0.45 - hash(i, 2) * 0.8);
      p1 = new V3(hx, HOLE_Y, CZ0 + 0.06);
      p2 = new V3(hx + 0.1, TY0 + 0.12, CZ0 + 0.35 + hash(i, 3) * 0.2);
    } else {
      const hz = SIDE_HOLES[i % 2];
      p0 = new V3(CX - CW - 0.45 - hash(i, 2) * 0.9, BED + 0.06, hz + (hash(i, 1) - 0.5) * 0.4);
      p1 = new V3(CX - CW + 0.06, HOLE_Y, hz);
      p2 = new V3(CX - 0.25, TY0 + 0.12, hz + 0.1);
    }
    inPaths.push(polyline([p0, p1, p2, new V3(CX + 0.2, TY0 + 0.1, -0.22)]));
  }
  const outPaths = [];
  for (let i = 0; i < 46; i++) {
    const zz = -0.1 - hash(i, 4) * 0.22, yy = TY0 + 0.06 + hash(i, 5) * 0.12;
    outPaths.push(polyline([new V3(CX + 0.1, yy, -0.25), new V3(x1, yy, zz), new V3(XO, yy, zz), new V3(XO + 1.2 + hash(i, 6) * 4.5, yy + 0.02, zz)]));
  }
  const tmp = new V3();
  return {
    box: { g, floor, walls, roof, plug, frame },
    tunnel,
    /** Plug lift 0–1. */
    setLift(u) {
      plug.position.y = TOP + LIFT * u;
    },
    /** Flow on/off (a), muddiness of the outflow. */
    flow(t, a, mud = 0.6) {
      const on = a > 0.02;
      const lv = getLevel();
      inner.mesh.visible = on;
      wMat.opacity = 0.6 * clamp01(a * 1.5);
      inner.set([[x0 + WT, x1 - WT, TY0 + 0.05, Math.min(R0, lv)], [x1, XO, TY0 + 0.04, TY0 + 0.04 + 0.26 * a], [XO, XR, TY0, TY0 + 0.2 * a]]);
      ch.mesh.visible = on;
      ch.mesh.position.y = TY0 + 0.2 * a;
      ch.material.color.copy(cClear).lerp(cMud, mud);
      wMat.color.set(0x2f6a66).lerp(cMud, mud * 0.8);
      ch.update(t);
      for (let i = 0; i < 26; i++) {
        const u = fract(t * 0.55 + hash(i, 1));
        const r = lerp(0.6, 0.1, u), ang = t * 2.6 + i * 0.9 + u * 5;
        const y = lerp(Math.min(lv, TOP + 0.7) - 0.04, TOP + 0.02, u);
        setSprite(swirl[i], CX + r * Math.cos(ang), y, CZ + r * Math.sin(ang) * 0.8, 0.05 + 0.05 * (1 - u), on ? 0.75 * Math.sin(u * Math.PI) * clamp01(a) : 0);
      }
      inPaths.forEach((pl, i) => {
        const u = fract(t * 0.32 + hash(i, 9));
        along(pl.pts, pl.lens, pl.total, u, tmp);
        setDot(inS, i, tmp.x, tmp.y, tmp.z, on ? 1 : 0.0001);
      });
      inS.instanceMatrix.needsUpdate = true;
      outPaths.forEach((pl, i) => {
        const u = fract(t * 0.16 + hash(i, 10));
        along(pl.pts, pl.lens, pl.total, u, tmp);
        setDot(outS, i, tmp.x, tmp.y, tmp.z, on ? 1 - 0.5 * clamp01((u - 0.8) / 0.2) : 0.0001);
      });
      outS.instanceMatrix.needsUpdate = true;
    },
    /** Tunnel slices built up to n (0–NT, fractional = the next slice growing). */
    setTunnel(n) {
      tunnel.forEach(({ seg, fill }, i) => {
        const u = clamp01(n - i);
        seg.visible = u > 0.001;
        seg.scale.set(1, 1, Math.max(0.001, u));
        if (fill) fill.visible = u < 0.999;
      });
    },
  };
}

/** A red ring round a screen point (radius in px). */
function ring(X, p, r, a, tt) {
  if (a < 0.003) return;
  X.save();
  X.globalAlpha = Math.min(1, a * 1.4);
  X.lineWidth = 12;
  X.strokeStyle = "#ff2d20";
  X.shadowColor = "rgba(0,0,0,.35)";
  X.shadowBlur = 10;
  X.beginPath();
  X.arc(p.x, p.y, r * (0.75 + 0.25 * ease(a)) * (1 + 0.03 * Math.sin(tt * 5)), 0, Math.PI * 2);
  X.stroke();
  X.restore();
}
/** Big outlined text. */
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
/** Silt bed: base thickness, sucked low round the box when flowing (f 0–1). */
const siltFlow = (base, f) => (x) => Math.max(0.01, base - dip(x, CX, base * 0.85 * f, 1.25));
const CUT_SKY = { cut: true, sluice: true, sunFrom: [-0.8, 1] };

// ───────────── 1 + 17. Hook / outro: the cutaway, plug up, water swirling in, silt carried to the fields ─────────────
function hero(c, tl, mode) {
  const scene = new THREE.Scene();
  const w = world(scene, { ...CUT_SKY, target: [CX + 0.6, 0, -0.5], box: 4.5 });
  w.setSilt(siltFlow(0.2, 0.8));
  w.setLift(1);
  w.setMud(0.08);
  const t0 = mode === "end" ? c.s(0) - 0.35 : 0;
  const keys = [
    { t: t0, p: [CX + 2.5, 1.75, 9.6], l: [CX + 0.25, 0.22, -0.5] },
    { t: c.e(0) + 0.3, p: [CX + 2.3, 1.65, 9.1], l: [CX + 0.25, 0.2, -0.5] },
  ];
  const P = new V3(CX, TOP + LIFT + 0.02, CZ + 0.1);
  return {
    scene,
    update(t) {
      glide(keys, t, 38);
      w.setWater(WL, t);
      w.flow(t, 1, 0.6);
      const a = win(t, c.s(0) + 0.35, c.e(0) + 0.8, 0.25, 0.3);
      if (a < 0.003) return;
      ui.draw.push((X, tt) => {
        const p = screen(P);
        ring(X, p, 95, a, tt);
        arrow(X, Math.min(p.x + 300, 900), p.y + 270, Math.atan2(-1, -1.1), 200, a, "#ff2d20", 30);
      });
    },
  };
}

// ───────────── 3. Build: bare fields → the bund rises → rain fills the eri ─────────────
const ZS_FINE = (() => {
  const z = [ZFAR, -40, -25, -15];
  for (let v = -12; v <= 12.001; v += 0.25) z.push(+v.toFixed(2));
  z.push(20, 40, ZNEAR);
  return z;
})();
function build(c) {
  const M = mats();
  const scene = new THREE.Scene();
  const w = world(scene, { hdri: GREY, sunFrom: [-0.6, 1], target: [-1, 0, 0], box: 12, dryFields: true, zs: ZS_FINE, exposure: 0.95 });
  const drops = dots(scene, 260, M.rain, 0.011, 5);
  drops.castShadow = false;
  const keys = [
    { t: c.s(0) - 0.4, p: [7.8, 6.4, 10.5], l: [-1.8, -0.4, -1.2] },
    { t: c.e(0) + 0.4, p: [6.8, 5.8, 9.6], l: [-2.6, -0.2, -1.4] },
  ];
  const tB0 = at(c, 0, 0.02), tB1 = at(c, 0, 0.42), tR0 = at(c, 0, 0.46), tF1 = c.e(0) + 0.2;
  return {
    scene,
    update(t) {
      glide(keys, t, 38);
      // The bund rises, a wave from the back to the front.
      w.bund.set((z) => k(t, tB0 + (z + 12) * 0.012, tB0 + (z + 12) * 0.012 + (tB1 - tB0) * 0.6));
      // Rain, then the water rises.
      const ra = win(t, tR0, tF1 + 0.6, 0.3, 0.4);
      for (let i = 0; i < 260; i++) {
        const u = fract(t * 1.3 + hash(i, 1));
        if (ra > 0.05 && hash(i, 5) < ra) setDot(drops, i, -12 + hash(i, 2) * 22, 4.5 - u * 5.2, -7 + hash(i, 3) * 13, 1, 9, 1);
        else setDot(drops, i, 0, -99, 0, 0.0001);
      }
      drops.instanceMatrix.needsUpdate = true;
      w.setWater(lerp(BED - 0.01, WL, k(t, tR0 + 0.2, tF1)), t);
      ui.label("bund", "மண் கரை", new V3(0, CREST, 1.0), win(t, at(c, 0, 0.2), at(c, 0, 0.62), 0.25, 0.2));
      ui.label("eri", "ஏரி நிறையுது", new V3(-2.8, WL, -1.5), win(t, at(c, 0, 0.72), c.e(0) + 0.4, 0.25, 0.2), "cool");
    },
  };
}

// ───────────── 4–5. Cut the bund at the top → the rush eats it, the bund breaks ─────────────
const ZBR = 2.5;
const ZS_BREACH = (() => {
  const z = [ZFAR, -40, -20, -10, -5, -2];
  for (let v = -0.5; v <= 5.501; v += 0.1) z.push(+v.toFixed(2));
  z.push(8, 12, 20, 40, ZNEAR);
  return z;
})();
function cutScene(c) {
  const M = mats();
  const scene = new THREE.Scene();
  const w = world(scene, { target: [0.5, 0, 2.5], box: 6, dryFields: true, zs: ZS_BREACH });
  // The gush: a ribbon of muddy water down the notch and onto the field; a muddy flood spreading; foam; clods.
  const gw = water(scene, { color: 0x6a5232, tile: 0.45, wave: 0.42, speed: 0.7, fade: null });
  const NG = 28;
  const gpos = new Float32Array(NG * 2 * 3), guv = new Float32Array(NG * 2 * 2), gidx = [];
  for (let i = 0; i < NG - 1; i++) gidx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
  const gg = new THREE.BufferGeometry();
  gg.setAttribute("position", new THREE.BufferAttribute(gpos, 3));
  gg.setAttribute("uv", new THREE.BufferAttribute(guv, 2));
  gg.setIndex(gidx);
  gw.mesh.geometry.dispose();
  gw.mesh.geometry = gg;
  gw.mesh.position.set(0, 0, 0);
  gw.mesh.frustumCulled = false;
  gw.mesh.renderOrder = 2;
  const floodM = new THREE.MeshPhysicalMaterial({ color: 0x6e5a3e, roughness: 0.08, clearcoat: 1, clearcoatRoughness: 0.1, transparent: true, opacity: 0.9 });
  const flood = mesh(new THREE.CircleGeometry(1, 48).rotateX(-Math.PI / 2), floodM, false);
  flood.receiveShadow = true;
  scene.add(flood);
  const foam = sprites(scene, 26, { color: 0xf2eee6 });
  const clods = dots(scene, 22, M.clod, 0.05, 8);
  const keys = [
    { t: c.s(0) - 0.4, p: [10.5, 5.2, 11.5], l: [0.8, -0.2, 1.2] },
    { t: at(c, 0, 0.42), p: [7.2, 3.7, 9.0], l: [0.2, 0.2, 2.0] },
    { t: c.e(0), p: [6.2, 3.2, 8.2], l: [0.1, 0.3, 2.2] },
    { t: c.e(1) + 0.4, p: [8.6, 4.6, 10.2], l: [0.8, -0.2, 2.0] },
  ];
  const tD0 = at(c, 0, 0.42), tD1 = at(c, 0, 0.72), tG0 = c.s(1), tG1 = at(c, 1, 0.75);
  const tPour = at(c, 0, 0.72);
  const A = new V3();
  return {
    scene,
    update(t) {
      glide(keys, t, 38);
      // Line 4: a small notch dug at the top. Line 5: it is eaten deep and wide.
      const dig = k(t, tD0, tD1), er = k(t, tG0, tG1);
      const depth = 0.28 * dig + 0.64 * er, wd = lerp(0.32, 1.0, er);
      const sAt = (z) => 1 - depth * Math.exp(-(((z - ZBR) / wd) ** 2) * 1.5);
      w.bund.set(sAt);
      const s0 = sAt(ZBR);
      const yN = bundY(XC0 + 0.45, s0); // the notch floor at the crest
      // While the notch is dug, clods are thrown out of it.
      const digging = t > tD0 - 0.1 && t < tD1 + 0.05;
      // Water level falls as it rushes out.
      const lv = lerp(WL, Math.max(BED + 0.15, yN + 0.05), k(t, at(c, 1, 0.2), c.e(1) + 0.4));
      w.setWater(lv, t);
      w.setMud(0.35 * er);
      const ga = k(t, tPour - 0.05, tPour + 0.3);
      const half = Math.max(0.04, wd * 0.55 * (0.3 + 0.7 * er)) * ga;
      gw.mesh.visible = ga > 0.01;
      for (let i = 0; i < NG; i++) {
        const x = lerp(XC0 - 0.5, XO + 1.3, i / (NG - 1));
        // From the lake surface the water slopes smoothly down into the notch, then follows its floor.
        const yIn = lerp(lv - 0.015, yN + 0.04, ease(clamp01((x - (XC0 - 0.5)) / 0.95)));
        const y = Math.max(bundY(x, s0) + 0.03, x < XC0 + 0.45 ? yIn : -9) + (x > XO ? 0.01 : 0);
        for (const sd of [0, 1]) {
          const v = i * 2 + sd;
          gpos.set([x, y, ZBR + (sd ? half : -half) * (x > XO ? 1 + (x - XO) * 0.6 : 1)], v * 3);
          guv.set([x, ZBR + (sd ? half : -half)], v * 2);
        }
      }
      gg.attributes.position.needsUpdate = true;
      gg.attributes.uv.needsUpdate = true;
      gg.computeVertexNormals();
      gw.update(t);
      gw.material.color.set(0x6a5232);
      const fl = k(t, tPour + 0.3, c.e(1) + 0.3);
      flood.visible = fl > 0.01;
      flood.position.set(XO + 0.9 + fl * 1.8, FLD + 0.03, ZBR);
      flood.scale.set(0.3 + fl * 2.8, 1, 0.25 + fl * 2.3);
      for (let i = 0; i < 26; i++) {
        const u = fract(t * 0.9 + hash(i, 1));
        const x = lerp(XC0 + 0.1, XO + 1.2, u);
        A.set(x, Math.max(bundY(x, s0), FLD) + 0.05, ZBR + (hash(i, 2) - 0.5) * half * 1.6);
        setSprite(foam[i], A.x, A.y, A.z, 0.06 + 0.06 * hash(i, 3) + er * 0.05, ga > 0.05 ? 0.7 * Math.sin(u * Math.PI) * ga : 0);
      }
      for (let i = 0; i < 22; i++) {
        let on = false;
        if (er > 0.05) {
          const u = fract(t * 0.7 + hash(i, 1));
          const x = lerp(XC0, XO + 1.0, u);
          setDot(clods, i, x, Math.max(bundY(x, s0), FLD) + 0.06 + Math.sin(u * Math.PI) * 0.12, ZBR + (hash(i, 2) - 0.5) * wd, 0.6 + hash(i, 4) * 0.6);
          on = true;
        } else if (digging) {
          // Clods kicked out by each chop.
          const ph = fract((t - tD0) / 0.42);
          const f = (ph - 0.75) / 0.25;
          if (f > 0 && f < 1 && i < 8) {
            const sx = (hash(i, 5) - 0.3) * 0.7;
            setDot(clods, i, 0.05 + sx * f, yN + 0.05 + Math.sin(f * Math.PI) * 0.22, ZBR + (hash(i, 6) - 0.5) * 0.5 * f, 0.6 + hash(i, 4) * 0.4);
            on = true;
          }
        }
        if (!on) setDot(clods, i, 0, -99, 0, 0.0001);
      }
      clods.instanceMatrix.needsUpdate = true;
      ui.label("fld", "காய்ஞ்ச வயல்", new V3(5.0, FLD + 0.1, 1.0), win(t, at(c, 0, 0.04), at(c, 0, 0.4), 0.25, 0.2), "good");
      ui.label("cut", "மேல வெட்டு", new V3(0, yN, ZBR), win(t, at(c, 0, 0.45), c.e(0) + 0.15, 0.25, 0.2));
      ui.label("brk", "கரை உடையுது!", new V3(-0.2, Math.max(yN, 0.1), ZBR), win(t, at(c, 1, 0.4), c.e(1) + 0.4, 0.25, 0.2), "hot");
      ui.draw.push((X) => {
        bigText(X, "?", 540, 380, '200px "Pop"', "#ffd23c", win(t, at(c, 0, 0.72), c.e(0) + 0.15, 0.25, 0.2));
        cross(X, 540, 400, 150, win(t, at(c, 1, 0.6), c.e(1) + 0.4, 0.15, 0.2));
      });
    },
  };
}

// ───────────── 8–10. Fix: a stone box on the tank bed → top hole + knob stone, small bottom holes → tunnel ─────────────
function fix(c) {
  const scene = new THREE.Scene();
  const w = world(scene, { ...CUT_SKY, tunnelFill: true, target: [CX + 1.5, -0.3, -0.5], box: 5 });
  w.setPaddy(0.5);
  w.setWater(BED - 0.01);
  const B = w.box;
  const keys = [
    { t: c.s(0) - 0.4, p: [CX + 2.4, 1.6, 5.2], l: [CX + 0.15, -0.3, -0.5] },
    { t: c.e(0), p: [CX + 1.9, 1.2, 4.5], l: [CX + 0.1, -0.15, -0.5] },
    { t: at(c, 1, 0.55), p: [CX + 1.9, 1.3, 5.0], l: [CX + 0.05, 0.25, -0.5] },
    { t: c.e(1), p: [CX + 1.8, 0.8, 4.4], l: [CX + 0.05, -0.15, -0.5] },
    { t: at(c, 2, 0.12), p: [CX + 1.9, 0.9, 5.4], l: [CX + 1.1, -0.5, -0.3] },
    { t: at(c, 2, 0.75), p: [XO - 0.2, 1.0, 5.6], l: [XO - 0.9, -0.55, -0.3] },
    { t: c.e(2) + 0.4, p: [XO + 1.3, 1.4, 6.2], l: [XO + 0.2, -0.5, -0.4] },
  ];
  // Line 8: the walls land on the first knock, the roof + frame on the second.
  const tW0 = at(c, 0, 0.08), tK1n = at(c, 0, 0.45), tR0 = at(c, 0, 0.62), tR1 = at(c, 0, 0.88);
  // Line 9: the knob stone drops into the top hole on its knock (0.42).
  const tK0 = at(c, 1, 0.2), tK1 = at(c, 1, 0.42);
  const tT0 = at(c, 2, 0.1), tT1 = at(c, 2, 0.75);
  return {
    scene,
    update(t) {
      glide(keys, t, 38);
      w.setWater(BED - 0.01, t);
      B.floor.visible = t > tW0 - 0.05;
      B.walls.forEach((g, i) => {
        const end = tK1n - (B.walls.length - 1 - i) * 0.12;
        const u = k(t, tW0 + i * 0.1, end);
        g.visible = u > 0.001;
        g.scale.y = Math.max(0.001, u);
        g.position.y = TY0 * (1 - g.scale.y);
      });
      const r = k(t, tR0, tR1);
      B.roof.visible = r > 0.001;
      B.roof.position.y = (1 - r) * (1 - r) * 1.4;
      B.frame.visible = r > 0.001;
      B.frame.position.y = (1 - r) * (1 - r) * 2.2;
      const kk = k(t, tK0, tK1);
      B.plug.visible = kk > 0.001;
      B.plug.position.y = TOP + (1 - kk) * (1 - kk) * 1.6;
      w.setTunnel(12 * k(t, tT0, tT1));
      w.flow(t, 0);
      ui.label("box", "கல் பெட்டி", new V3(CX - 0.3, TOP, 0), win(t, at(c, 0, 0.5), c.e(0) + 0.3, 0.25, 0.2));
      ui.label("top", "மேல ஓட்டை", new V3(CX, TOP, CZ + 0.17), win(t, c.s(1) - 0.05, tK0 + 0.35, 0.2, 0.2), "cool");
      ui.label("knob", "குமிழ் கல்", new V3(CX + 0.12, TOP + 0.2, CZ), win(t, tK1 - 0.05, at(c, 1, 0.62), 0.25, 0.2), "good");
      ui.label("low", "கீழ சின்ன ஓட்டை", new V3(CX - 0.36, HOLE_Y, CZ0 + 0.1), win(t, at(c, 1, 0.64), c.e(1) + 0.3, 0.25, 0.2), "hot");
      ui.label("tun", "சுரங்கக் குழாய்", new V3(CX + 2.6, TY1, 0), win(t, at(c, 2, 0.4), c.e(2) + 0.4, 0.25, 0.2), "cool");
      ui.label("fld", "வயலுக்கு", new V3(XO + 0.9, FLD + 0.1, -0.2), win(t, at(c, 2, 0.75), c.e(2) + 0.4, 0.25, 0.2), "good");
    },
  };
}

// ───────────── 11–13. Lift + flow: the stone is lifted; water swirls in and drags the bed silt down the tunnel ─────────────
function work(c) {
  const M = mats();
  const scene = new THREE.Scene();
  const w = world(scene, { ...CUT_SKY, target: [CX + 1.5, 0, -0.5], box: 5.5 });
  w.setMud(0.04);
  // Ripples where the swimmer goes (line 11): rings spawned along a path to the frame, splashes.
  const NRP = 8;
  const rings = [];
  const rg = new THREE.RingGeometry(0.72, 1, 48).rotateX(-Math.PI / 2);
  for (let i = 0; i < NRP + 2; i++) {
    const m = new THREE.Mesh(rg, M.ring.clone());
    m.renderOrder = 3;
    scene.add(m);
    rings.push(m);
  }
  const splash = sprites(scene, 12, { color: 0xffffff });
  const PA = new V3(CX - 1.9, WL + 0.006, -2.2), PB = new V3(CX - 0.3, WL + 0.006, CZ - 0.05);
  const keys = [
    { t: c.s(0) - 0.4, p: [CX + 1.6, 2.3, 5.0], l: [CX - 0.6, 0.6, -1.0] },
    { t: c.e(0), p: [CX + 1.8, 1.7, 4.6], l: [CX + 0.05, 0.6, -0.5] },
    { t: at(c, 1, 0.35), p: [CX + 1.6, 0.8, 4.6], l: [CX + 0.2, -0.2, -0.5] },
    { t: c.e(1), p: [CX + 2.6, 0.75, 5.7], l: [CX + 0.95, -0.4, -0.45] },
    { t: at(c, 2, 0.12), p: [XO + 3.0, 1.6, 6.0], l: [XO + 1.2, -0.5, -1.0] },
    { t: at(c, 2, 0.42), p: [XO + 2.8, 1.5, 5.6], l: [XO + 1.2, -0.5, -1.0] },
    { t: at(c, 2, 0.66), p: [CX + 2.4, 1.5, 8.6], l: [CX + 0.4, -0.1, -0.5] },
    { t: c.e(2) + 0.4, p: [CX + 2.3, 1.5, 8.2], l: [CX + 0.35, -0.1, -0.5] },
  ];
  const tR0 = at(c, 0, 0.1), tR1 = at(c, 0, 0.42);
  const tL0 = at(c, 0, 0.45), tL1 = at(c, 0, 0.85);
  const tF = at(c, 0, 0.85);
  const tmp = new V3();
  return {
    scene,
    update(t) {
      glide(keys, t, 38);
      w.setWater(WL, t);
      const lift = k(t, tL0, tL1);
      w.setLift(lift);
      const fa = k(t, tF, tF + 0.6);
      w.flow(t, fa, 0.6);
      // Silt round the box is drawn away; the fields get fed and grow green.
      const draw = k(t, c.s(1), c.e(2));
      w.setSilt(siltFlow(0.2, draw * 0.8));
      w.setPaddy(lerp(0.4, 1, k(t, at(c, 2, 0.05), at(c, 2, 0.5))));
      // Swimmer ripples (each ring grows and fades), a few splashes; then rings round the rod as it lifts.
      for (let i = 0; i < rings.length; i++) {
        const m = rings[i];
        let born, pos;
        if (i < NRP) {
          born = tR0 + ((tR1 - tR0) * i) / (NRP - 1);
          pos = tmp.copy(PA).lerp(PB, i / (NRP - 1));
        } else {
          born = tL0 + (i - NRP) * 0.35;
          pos = tmp.set(CX, WL + 0.006, CZ);
        }
        const u = (t - born) / 1.4;
        m.visible = u > 0 && u < 1;
        if (!m.visible) continue;
        m.position.copy(pos);
        m.scale.setScalar(0.06 + 0.5 * Math.sqrt(u));
        m.material.opacity = 0.85 * (1 - u) ** 0.7;
      }
      for (let i = 0; i < 12; i++) {
        const born = tR0 + hash(i, 3) * (tR1 - tR0);
        const u = (t - born) / 0.5;
        const p = tmp.copy(PA).lerp(PB, clamp01((born - tR0) / (tR1 - tR0)));
        setSprite(splash[i], p.x + (hash(i, 4) - 0.5) * 0.25, WL + 0.03 + Math.sin(clamp01(u) * Math.PI) * 0.12, p.z + (hash(i, 5) - 0.5) * 0.25, 0.12 + 0.08 * hash(i, 6), u > 0 && u < 1 ? 0.95 * (1 - u) : 0);
      }
      const la = win(t, at(c, 0, 0.42), c.e(0) + 0.2, 0.25, 0.2);
      ui.label("lift", "தூக்கு!", new V3(CX + 0.47, FTOP + 0.14, CZ), la, "good");
      ui.label("sw", "சுழல்", new V3(CX - 0.45, TOP + 0.3, CZ + 0.4), win(t, at(c, 1, 0.06), at(c, 1, 0.46), 0.25, 0.2), "cool");
      ui.label("mud", "சேறு உள்ள போகுது", new V3(CX - 0.36, HOLE_Y, CZ0 + 0.1), win(t, at(c, 1, 0.5), c.e(1) + 0.3, 0.25, 0.2), "hot");
      ui.label("fert", "வண்டல் = உரம்", new V3(XO + 2.2, FLD + 0.2, -1.2), win(t, at(c, 2, 0.06), at(c, 2, 0.5), 0.25, 0.2), "good");
      ui.label("deep", "ஏரி ஆழமா இருக்கும்", new V3(CX - 1.3, BED + 0.06, 0), win(t, at(c, 2, 0.66), c.e(2) + 0.4, 0.25, 0.2), "cool");
      ui.draw.push((X) => {
        // An up arrow beside the rod while it is lifted.
        const ua = Math.min(la, win(t, tL0 - 0.2, tL1 + 0.5, 0.2, 0.3));
        if (ua > 0.003) {
          const p = screen(new V3(CX - 0.2, TOP + 0.5 + LIFT * lift, CZ));
          arrow(X, p.x - 70, p.y + 80, -Math.PI / 2, 150, ua, "#ffffff", 30);
        }
        const sa = win(t, at(c, 1, 0.58), c.e(1) + 0.3, 0.25, 0.2);
        if (sa > 0.003) {
          const p = screen(new V3(CX + 0.75, TY0 + 0.15, 0)), q = screen(new V3(CX + 1.55, TY0 + 0.15, 0));
          arrow(X, p.x, p.y, Math.atan2(q.y - p.y, q.x - p.x), Math.max(140, Math.hypot(q.x - p.x, q.y - p.y)), sa, "#ffffff", 30);
        }
        tick(X, 540, 400, 120, win(t, at(c, 2, 0.3), at(c, 2, 0.55), 0.15, 0.2));
        tick(X, 840, 330, 120, win(t, at(c, 2, 0.78), c.e(2) + 0.4, 0.15, 0.2));
      });
    },
  };
}

/** Thumbnail: the hook's cutaway (stone up, water swirling in). */
export const THUMB = {
  at: 0.6,
  y: 130,
  shift: 0.24,
  lines: [
    { text: "ஏரிக்கு அடியில ஏன்", kind: "ink", size: 92 },
    { text: "இந்த <em>கல் பெட்டி?</em>", kind: "banner", size: 100 },
    { text: "அடி சேறை <em>வெளியே இழுக்கும்!</em>", kind: "banner", size: 72, y: 0, color: "#0b1d4a", stroke: "#030a1f", tilt: 0.025 },
  ],
};

export const GROUP = { lift: "work", flow: "work" };

export const SCENES = {
  hook: (c, tl) => hero(c, tl, "start"),
  outro: (c, tl) => hero(c, tl, "end"),
  build,
  cut: cutScene,
  fix,
  work,
  lift: work,
  flow: work,
};
