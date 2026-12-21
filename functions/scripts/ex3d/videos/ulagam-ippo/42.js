/**
 * Ulagam Ippo 42 "Toda Hut Tiny Door": why the Toda hut of the Nilgiris has a door only about 3 ft high.
 * Story: the Nilgiris (~2,000 m), frosty winter mornings, the Toda buffalo herders' huts → let's build one:
 * thick bamboo bent into arches → thin canes tied on with rattan → dried grass thatch in layers, down to the
 * ground → granite front and back walls → 18 ft × 9 ft × 10 ft → a big door would let the cold wind in and
 * the fire's warmth out → so the door is ~3 ft, you crawl in → a sliding plank closes it from inside →
 * the cold stays out (they say), wild animals can't get in → inside: no window, an earthen sleeping platform,
 * the fire at the far end → the curved roof sheds rain (and wind, they say) → "தோடர் குடிசை", the hamlet
 * is a "மந்து" → loops back to the hook.
 *
 * REAL look (kit/real.js). 1 unit = 1 m. The hut stands at the origin, its length along z, the door wall
 * facing +z. The thatch is a half-ellipse vault (half-width A, height B) built from overlapping grass rows,
 * so it can grow row by row and be cut in half (left side only) for the inside view.
 */
import { THREE, V3, ui, camera, W, H, clamp01, ease, lerp, k, win, fract, hash, glide, sprites, setSprite, dots, setDot, T } from "/core.js";
import { loadReal, realSky, pbr, rbox, worldUV, ground, blob, loadPeople, person, SKIN } from "/kit/real.js";
import { cross, tick, arrow, sparkles, nameTag } from "/kit/icons.js";
import { mergeVertices } from "three/addons/utils/BufferGeometryUtils.js";

// ≤ 4 HDRIs per video (GPU memory).
const SUNNY = "kloofendal_48d_partly_cloudy_puresky", GOLD = "qwantani_late_afternoon_puresky", MIST = "kloofendal_misty_morning_puresky", GREY = "kloofendal_overcast_puresky";

export async function preload() {
  await Promise.all([
    loadPeople(["Casual_Male"]),
    loadReal({
      hdri: [SUNNY, GOLD, MIST, GREY],
      tex: ["reed_roof_04", "granite_wall", "bamboo_wall", "leafy_grass", "rock_boulder_dry", "raw_wooden_floor_01", "bark_brown_02", "clay_floor_001", "clay_plaster", "brown_mud_dry", "hessian_230"],
    }),
  ]);
}

// ───────────── helpers ─────────────
const at = (c, i, f) => c.s(i) + (c.e(i) - c.s(i)) * f;
const screen = (v) => {
  const p = v.clone().project(camera);
  return { x: ((p.x + 1) / 2) * W, y: ((1 - p.y) / 2) * H };
};
function mesh(g, m, cast = true, recv = true) {
  const o = new THREE.Mesh(g, m);
  o.castShadow = cast;
  o.receiveShadow = recv;
  return o;
}
const GEO = new Map();
const cached = (key, make) => {
  if (!GEO.has(key)) GEO.set(key, make());
  return GEO.get(key);
};
/** Big outlined text. */
function bigText(X, text, x, y, font, fill, a, stroke = "#14213d") {
  if (a < 0.003) return;
  X.save();
  X.globalAlpha = Math.min(1, a * 1.4);
  X.textAlign = "center";
  X.font = font;
  X.lineWidth = 16;
  X.lineJoin = "round";
  X.strokeStyle = stroke;
  X.strokeText(text, x, y);
  X.fillStyle = fill;
  X.fillText(text, x, y);
  X.restore();
}
/** A measuring line with end bars and a number. */
function dim(X, p, q, text, a, off = [0, -50]) {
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
  bigText(X, text, (p.x + q.x) / 2 + off[0], (p.y + q.y) / 2 + off[1], '62px "Head"', "#ffd23c", a);
}
/** An arrow from screen point p to q. */
function arrowPQ(X, p, q, a, color, w = 28) {
  if (a < 0.003) return;
  arrow(X, p.x, p.y, Math.atan2(q.y - p.y, q.x - p.x), Math.max(60, Math.hypot(q.x - p.x, q.y - p.y)), a, color, w);
}
/** A red ring round a screen point. */
function ring(X, p, r, a, color = "#ff2d20") {
  if (a < 0.003) return;
  X.save();
  X.globalAlpha = Math.min(1, a * 1.4);
  X.lineWidth = 12;
  X.strokeStyle = color;
  X.shadowColor = "rgba(0,0,0,.35)";
  X.shadowBlur = 10;
  X.beginPath();
  X.arc(p.x, p.y, r * (0.75 + 0.25 * ease(Math.min(1, a))), 0, Math.PI * 2);
  X.stroke();
  X.restore();
}
/** A curved arrow through 3D points (wind over the roof); u = how much of it is drawn. */
function curveArrow(X, pts, a, color, w = 22, u = 1) {
  if (a < 0.003 || pts.length < 2) return;
  const n = Math.max(2, Math.round(pts.length * Math.min(1, u)));
  const P = pts.slice(0, n).map(screen);
  X.save();
  X.globalAlpha = Math.min(1, a * 1.4);
  X.lineCap = "round";
  X.lineJoin = "round";
  for (const [lw, c] of [[w + 10, "rgba(10,20,40,.55)"], [w, color]]) {
    X.lineWidth = lw;
    X.strokeStyle = c;
    X.beginPath();
    P.forEach((p, i) => (i ? X.lineTo(p.x, p.y) : X.moveTo(p.x, p.y)));
    X.stroke();
  }
  X.restore();
  const p = P[P.length - 2], q = P[P.length - 1];
  arrow(X, q.x, q.y, Math.atan2(q.y - p.y, q.x - p.x), 50, a, color, w + 4);
}

// ───────────── materials (once) ─────────────
let MAT = null;
function mats() {
  if (MAT) return MAT;
  MAT = {
    thatch: pbr("reed_roof_04", { tile: 1.1, side: THREE.DoubleSide, color: 0xcfc0a2, normalScale: 1.3 }),
    rim: pbr("reed_roof_04", { repeat: [14, 1], color: 0xc4b392, normalScale: 1.3 }),
    granite: pbr("granite_wall", { tile: 2.0, color: 0xcdc8c0 }),
    bamboo: pbr("bamboo_wall", { repeat: [0.2, 6], color: 0xe6d3a0, roughness: 0.8 }),
    cane: pbr("bamboo_wall", { repeat: [0.1, 10], color: 0xcdb27a, roughness: 0.85 }),
    rattan: pbr("hessian_230", { repeat: [3, 1], color: 0x8a6237 }),
    wood: pbr("raw_wooden_floor_01", { tile: 0.9, color: 0xb8a088 }),
    bark: pbr("bark_brown_02", { repeat: [1, 1] }),
    stone: pbr("rock_boulder_dry", { tile: 0.9, color: 0xb0aaa0 }),
    floor: pbr("clay_floor_001", { tile: 1.4, color: 0xb59a82 }),
    mud: pbr("clay_plaster", { tile: 1.2, color: 0xa98468 }),
    pot: pbr("clay_plaster", { tile: 0.6, color: 0x9a5536 }),
    grass: pbr("leafy_grass", { tile: 2.6 }),
    downs: pbr("leafy_grass", { tile: 3.5, color: 0xc8e8b0 }),
    straw: pbr("reed_roof_04", { repeat: [1, 2], color: 0xd9c79a }),
    drop: new THREE.MeshPhysicalMaterial({ color: 0xdfefff, roughness: 0.05, metalness: 0, clearcoat: 1, transparent: true, opacity: 0.75 }),
  };
  return MAT;
}

// ───────────── the hut ─────────────
const A = 1.35, B = 3.0; // outer half-width at the ground (2.7 m wide, ~9 ft), height (3 m, ~10 ft)
const LB = 4.9, OV = 0.3; // wall to wall; thatch overhang at each end (5.5 m in all, ~18 ft)
const ZF = LB / 2, ZT = LB / 2 + OV; // front wall face, thatch front end
const WD = 0.35; // wall thickness
const DHW = 0.55, DBIG = 2.0, DSMALL = 0.85; // door hole half-width; tall (house) door; the real ~3 ft door
const NROW = 7; // thatch rows per side
/** A point of the vault's outer half-ellipse at angle th, pushed out along its normal by d. */
const ell = (th, d = 0) => {
  const nx = Math.cos(th) / A, ny = Math.sin(th) / B, l = Math.hypot(nx, ny);
  return [A * Math.cos(th) + (nx / l) * d, B * Math.sin(th) + (ny / l) * d];
};
/** Angle along one side: s 0 = ground, 1 = ridge. side +1 = right (x > 0), -1 = left. */
const thOf = (side, s) => (side > 0 ? (s * Math.PI) / 2 : Math.PI - (s * Math.PI) / 2);
const QARC = (() => {
  let L = 0, p = ell(0);
  for (let i = 1; i <= 64; i++) {
    const q = ell((i / 64) * (Math.PI / 2));
    L += Math.hypot(q[0] - p[0], q[1] - p[1]);
    p = q;
  }
  return L;
})();

/**
 * One row of thatch (a curved slab running the hut's whole length): its lower edge flares out and is ragged,
 * its upper edge tucks under the next row. Outer + inner surfaces, the lower edge and both end faces.
 */
function rowGeo(side, j) {
  return cached(`row${side}_${j}`, () => {
    const s0 = j === 0 ? -0.025 : j / NROW, s1 = j === NROW - 1 ? 1.035 : (j + 1) / NROW + 0.45 / NROW;
    const NU = 6, NZ = 34;
    const pos = [], uv = [], idx = [];
    const zOf = (iz) => -ZT + (2 * ZT * iz) / NZ;
    const off = (iu, iz) => {
      const u = iu / NU;
      const rag = iu === 0 ? 0.035 * (hash(iz * 13 + side * 7 + j * 101, 4) - 0.3) : 0;
      return 0.06 * (1 - u) + 0.012 * (hash(iz * 31 + iu * 7 + j * 977 + side * 3, 9) - 0.5) + rag;
    };
    const thick = (iu) => lerp(0.17, 0.07, iu / NU);
    const P = (iu, iz, inner) => {
      const s = lerp(s0, s1, iu / NU);
      const d = off(iu, iz) - (inner ? thick(iu) : 0);
      const [x, y] = ell(thOf(side, s), d);
      // The ends hang a little ragged.
      return [x, y, zOf(iz) + (iz === 0 ? -0.04 * hash(iu + j * 9, 2) : iz === NZ ? 0.04 * hash(iu + j * 9, 3) : 0)];
    };
    const grid = (inner) => {
      const base = pos.length / 3;
      for (let iz = 0; iz <= NZ; iz++)
        for (let iu = 0; iu <= NU; iu++) {
          pos.push(...P(iu, iz, inner));
          uv.push(zOf(iz), lerp(s0, s1, iu / NU) * QARC + j * 0.37 * side);
        }
      for (let iz = 0; iz < NZ; iz++)
        for (let iu = 0; iu < NU; iu++) {
          const a = base + iz * (NU + 1) + iu, b = a + 1, c = a + NU + 1, d = c + 1;
          if (inner) idx.push(a, b, c, b, d, c);
          else idx.push(a, c, b, b, c, d);
        }
    };
    grid(false);
    grid(true);
    // A strip between outer and inner along a line of (iu, iz) pairs.
    const strip = (line) => {
      const base = pos.length / 3;
      line.forEach(([iu, iz], n) => {
        pos.push(...P(iu, iz, false), ...P(iu, iz, true));
        uv.push(n * 0.08, 0, n * 0.08, 0.16);
      });
      for (let n = 0; n < line.length - 1; n++) {
        const a = base + n * 2, b = a + 1, c = a + 2, d = a + 3;
        idx.push(a, b, c, b, d, c);
      }
    };
    strip(Array.from({ length: NZ + 1 }, (_, iz) => [0, iz]));
    strip(Array.from({ length: NU + 1 }, (_, iu) => [iu, 0]));
    strip(Array.from({ length: NU + 1 }, (_, iu) => [iu, NZ]));
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    g.computeVertexNormals();
    return g;
  });
}
/** A curve along the vault at depth d (outer = 0) and length position z; angle from a to b. */
function archCurve(d, z, a = 0, b = Math.PI) {
  const c = new THREE.Curve();
  c.getPoint = (s, out = new V3()) => {
    const [x, y] = ell(lerp(a, b, s), d);
    return out.set(x, y, z);
  };
  return c;
}
/** Half a stone end wall (side -1 left, +1 right), its face in the xy plane, extruded WD along +z. */
function wallGeo(side, door) {
  return cached(`wall${side}${door}`, () => {
    const a = A - 0.045, b = B - 0.045;
    const s = new THREE.Shape();
    s.moveTo(0, b);
    for (let i = 1; i <= 28; i++) {
      const t = Math.PI / 2 + (side < 0 ? 1 : -1) * (i / 28) * (Math.PI / 2);
      s.lineTo(a * Math.cos(t), b * Math.sin(t));
    }
    if (door) {
      s.lineTo(side * DHW, 0);
      s.lineTo(side * DHW, DBIG);
      s.lineTo(0, DBIG);
    } else s.lineTo(0, 0);
    s.lineTo(0, b);
    return worldUV(new THREE.ExtrudeGeometry(s, { depth: WD, bevelEnabled: true, bevelThickness: 0.02, bevelSize: 0.015, bevelSegments: 2, curveSegments: 4 }));
  });
}
/** A rough field stone (unit size). */
function stoneGeo(n) {
  return cached(`stone${n}`, () => {
    const g = mergeVertices(new THREE.IcosahedronGeometry(1, 2).deleteAttribute("normal").deleteAttribute("uv"));
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      const f = 0.82 + 0.14 * Math.sin(x * 3.1 + n) * Math.cos(z * 2.7 - y * 1.9) + 0.1 * hash(Math.round(x * 50) * 7 + Math.round(y * 50) * 131 + Math.round(z * 50) * 977, 5);
      p.setXYZ(i, x * f, Math.max(-0.55, y * f * 0.75), z * f);
    }
    g.computeVertexNormals();
    return worldUV(g);
  });
}

/**
 * The hut. Options: frame (bamboo skeleton), inside (platform, fire, pot), enclosure (loose stone wall),
 * plank (sliding door + stakes). Returns its parts to animate.
 */
function hut({ frame = false, inside = false, enclosure = true, plank = true } = {}) {
  const M = mats();
  const g = new THREE.Group();
  const rows = { "-1": [], 1: [] };
  for (const side of [-1, 1])
    for (let j = 0; j < NROW; j++) {
      const m = mesh(rowGeo(side, j), M.thatch);
      g.add(m);
      rows[side].push(m);
    }
  // Thick bundled grass along the front and back edges.
  const rims = [];
  for (const z of [ZT - 0.06, -ZT + 0.06]) {
    const r = mesh(cached(`rim${z}`, () => new THREE.TubeGeometry(archCurve(0.03, z, -0.02, Math.PI + 0.02), 72, 0.12, 10)), M.rim);
    g.add(r);
    rims.push(r);
  }
  // End walls: front (with the door hole) and back, each in two halves.
  const walls = {};
  for (const side of [-1, 1]) {
    const f = mesh(wallGeo(side, true), M.granite);
    f.position.z = ZF - WD;
    const b = mesh(wallGeo(side, false), M.granite);
    b.position.z = -ZF;
    g.add(f, b);
    walls[`f${side}`] = f;
    walls[`b${side}`] = b;
  }
  // The stone that closes the top of the tall door hole (the door becomes ~3 ft): pivot at its top.
  const filler = new THREE.Group();
  filler.position.set(0, DBIG, ZF - WD / 2);
  filler.add(rbox(DHW * 2 + 0.04, DBIG - DSMALL, WD + 0.02, M.granite, 0, -(DBIG - DSMALL) / 2, 0, null, { bevel: 0.02, uvShift: [0.3, 0.6] }));
  g.add(filler);
  // Wooden door posts (a tall pair and a short pair) and a lintel.
  const posts = { tall: [], short: [] };
  for (const [key, hh] of [["tall", DBIG], ["short", DSMALL]])
    for (const sx of [-1, 1]) posts[key].push(rbox(0.13, hh, WD + 0.06, M.wood, sx * (DHW - 0.06), hh / 2, ZF - WD / 2 + 0.02, g, { bevel: 0.015 }));
  const lintel = rbox(DHW * 2 + 0.3, 0.14, WD + 0.08, M.wood, 0, DBIG + 0.07, ZF - WD / 2 + 0.02, g, { bevel: 0.02 });
  const floor = rbox(A * 2 - 0.2, 0.04, LB - 0.1, M.floor, 0, 0.0, 0, g, { bevel: 0.01 });
  const parts = { group: g, rows, rims, walls, filler, posts, lintel, floor };
  if (plank) {
    // Sliding plank door inside, held by two stout stakes.
    const pz = ZF - WD - 0.06;
    parts.plank = rbox(1.2, 1.05, 0.07, M.wood, 0, 0.53, pz, g, { bevel: 0.012 });
    parts.stakes = [];
    for (const sx of [-0.72, 0.72]) {
      const s = mesh(cached("stake", () => new THREE.CylinderGeometry(0.06, 0.07, 1.25, 12)), M.bark);
      s.position.set(sx, 0.62, pz - 0.11);
      g.add(s);
      parts.stakes.push(s);
    }
  }
  if (frame) {
    const arches = [];
    for (const z of [-ZF + 0.25, 0, ZF - 0.25]) {
      const a = new THREE.Group();
      a.position.z = z;
      a.add(mesh(cached("arch", () => new THREE.TubeGeometry(archCurve(-0.2, 0, -0.02, Math.PI + 0.02), 64, 0.055, 10)), M.bamboo));
      g.add(a);
      arches.push(a);
    }
    const poles = [];
    for (let i = 0; i < 11; i++) {
      const th = (Math.PI * (i + 0.5)) / 11;
      const [x, y] = ell(th, -0.13);
      const p = mesh(cached("pole", () => new THREE.CylinderGeometry(0.03, 0.03, ZT * 2 - 0.15, 10).rotateX(Math.PI / 2)), M.cane);
      p.position.set(x, y, 0);
      g.add(p);
      poles.push(p);
    }
    const hoops = [];
    for (let z = -ZT + 0.2; z <= ZT - 0.19; z += 0.3) {
      const h = mesh(cached("hoop", () => new THREE.TubeGeometry(archCurve(-0.09, 0, -0.01, Math.PI + 0.01), 56, 0.018, 6)), M.cane, false, true);
      h.position.z = z;
      g.add(h);
      hoops.push(h);
    }
    // Rattan ties where the thick arches meet the long canes.
    const lash = [];
    for (const z of [-ZF + 0.25, 0, ZF - 0.25])
      for (let i = 0; i < 11; i++) {
        const th = (Math.PI * (i + 0.5)) / 11;
        const [x, y] = ell(th, -0.16);
        const t = mesh(cached("lash", () => new THREE.TorusGeometry(0.075, 0.016, 6, 16)), M.rattan, false, true);
        t.position.set(x, y, z);
        t.rotation.set(th, Math.PI / 2, 0, "YXZ");
        g.add(t);
        lash.push(t);
      }
    parts.frame = { arches, poles, hoops, lash };
  }
  if (inside) {
    // An earthen platform along the left side, the fire at the far end (from the door), a clay pot.
    parts.platform = rbox(0.95, 0.5, 3.0, M.mud, -0.62, 0.25, 0.55, g, { bevel: 0.05 });
    const fire = new THREE.Group();
    fire.position.set(0.25, 0, -ZF + 0.75);
    for (let i = 0; i < 4; i++) {
      const l = mesh(cached("log", () => new THREE.CylinderGeometry(0.045, 0.05, 0.55, 10).rotateZ(Math.PI / 2)), M.bark);
      l.rotation.y = (i * Math.PI) / 4 + 0.2;
      l.position.y = 0.05 + (i % 2) * 0.06;
      fire.add(l);
    }
    for (let i = 0; i < 7; i++) {
      const s = mesh(cached("hs", () => worldUV(new THREE.DodecahedronGeometry(0.09, 0))), M.stone);
      const a = (i / 7) * Math.PI * 2;
      s.position.set(Math.cos(a) * 0.36, 0.05, Math.sin(a) * 0.36);
      fire.add(s);
    }
    const light = new THREE.PointLight(0xff8a3a, 6, 6, 1.6);
    light.position.set(0, 0.45, 0);
    fire.add(light);
    g.add(fire);
    const pot = mesh(cached("pot", () => worldUV(new THREE.LatheGeometry([[0.001, 0], [0.1, 0.01], [0.17, 0.1], [0.16, 0.2], [0.1, 0.27], [0.11, 0.31], [0.001, 0.31]].map(([r, y]) => new THREE.Vector2(r, y)), 28))), M.pot);
    pot.position.set(0.85, 0, -ZF + 1.15);
    g.add(pot);
    parts.fire = fire;
    parts.fireLight = light;
  }
  if (enclosure) {
    // A low wall of loose stones round the hut, with a gap in front of the door.
    const N = 230, rx = 3.4, rz = 4.7, cz = 0.4;
    const im = new THREE.InstancedMesh(stoneGeo(0), M.stone, N);
    im.castShadow = im.receiveShadow = true;
    const mtx = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
    let n = 0;
    for (let layer = 0; layer < 3; layer++) {
      const per = 82 - layer * 6;
      for (let i = 0; i < per && n < N; i++) {
        const a = ((i + (layer % 2) * 0.5) / per) * Math.PI * 2;
        if (Math.abs(Math.atan2(Math.sin(a), Math.cos(a)) - Math.PI / 2) < 0.62) continue; // the open front (+z)
        const sx = 0.2 + 0.08 * hash(n, 1), sy = 0.15 + 0.05 * hash(n, 2), sz = 0.18 + 0.07 * hash(n, 3);
        const x = Math.cos(a) * (rx - layer * 0.04) + (hash(n, 4) - 0.5) * 0.1;
        const z = cz + Math.sin(a) * (rz - layer * 0.04) + (hash(n, 5) - 0.5) * 0.1;
        e.set((hash(n, 6) - 0.5) * 0.5, -a + hash(n, 7), (hash(n, 8) - 0.5) * 0.5);
        mtx.compose(new V3(x, 0.1 + layer * 0.24, z), q.setFromEuler(e), new V3(sx, sy, sz));
        im.setMatrixAt(n++, mtx);
      }
    }
    im.count = n;
    g.add(im);
    parts.enclosure = im;
  }
  return parts;
}
/** Hides the right half (the cut-away inside view). */
function cutaway(h, on) {
  h.rows[1].forEach((m) => (m.visible = !on));
  h.walls.f1.visible = h.walls.b1.visible = !on;
  h.rims.forEach((r) => (r.visible = !on));
}
/** Door 0 → 1: the tall (2 m) door → the small (0.85 m) door. */
function setDoor(h, u) {
  h.filler.visible = u > 0.002;
  h.filler.scale.y = Math.max(0.002, u);
  const small = u > 0.97;
  h.posts.tall.forEach((p) => (p.visible = !small));
  h.posts.short.forEach((p) => (p.visible = small));
  h.lintel.position.y = lerp(DBIG, DSMALL, u) + 0.07;
}

let MUDA = null;
/** Soft round alpha for the trodden mud patch in front of the door. */
function mudAlpha() {
  if (MUDA) return MUDA;
  const c = document.createElement("canvas");
  c.width = c.height = 256;
  const g = c.getContext("2d");
  const gr = g.createRadialGradient(128, 128, 20, 128, 128, 128);
  gr.addColorStop(0, "#fff");
  gr.addColorStop(0.55, "#bbb");
  gr.addColorStop(1, "#000");
  g.fillStyle = gr;
  g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 400; i++) {
    g.fillStyle = `rgba(0,0,0,${0.15 + hash(i, 3) * 0.3})`;
    g.beginPath();
    g.arc(hash(i, 1) * 256, hash(i, 2) * 256, 4 + hash(i, 4) * 10, 0, 7);
    g.fill();
  }
  MUDA = new THREE.CanvasTexture(c);
  return MUDA;
}
/** The meadow set: sky, grass, a trodden mud patch at the door. */
function meadow(scene, hdri, { target = [0, 1.2, 0], box = 6.5, fog = 0.006, sunFrom = [-0.9, 1], exposure = 1 } = {}) {
  const M = mats();
  const r = realSky(scene, { hdri, sunFrom, target, box, fog, exposure });
  ground(scene, M.grass, { fade: [40, 110] });
  const geo = worldUV(new THREE.CircleGeometry(2.2, 40).rotateX(-Math.PI / 2));
  const mud = mesh(geo, cached("mudMat", () => pbr("brown_mud_dry", { tile: 1.6, transparent: true, opacity: 0.85, alphaMap: mudAlpha(), depthWrite: false })), false, true);
  mud.position.set(0, 0.006, ZT + 1.2);
  scene.add(mud);
  return r;
}
const MAN = { Skin: SKIN.brown, Shirt: 0xeeeae0, Pants: 0x3b3f46, Hair: 0x161010 };
const man = () => person("Casual_Male", { height: 1.7, colors: MAN });

// ───────────── 1 + 19 (+18 name). Hero: the hut, the tiny door, a man beside it for scale ─────────────
function hero(c, tl, mode) {
  const scene = new THREE.Scene();
  const name = mode === "name";
  meadow(scene, name ? GOLD : SUNNY, { sunFrom: name ? [-1, 0.55] : [-0.9, 1], box: 7 });
  const h = hut({ enclosure: true });
  setDoor(h, 1);
  scene.add(h.group);
  blob(scene, 0, 0, 3.6, 6.4, 0.45);
  // Two more huts behind: a small hamlet.
  for (const [x, z, ry] of [[-8.5, -9, 0.5], [7.5, -13, -0.35]]) {
    const o = hut({ enclosure: true, plank: false });
    setDoor(o, 1);
    o.group.position.set(x, 0, z);
    o.group.rotation.y = ry;
    scene.add(o.group);
    blob(scene, x, z, 3.6, 6.4, 0.35);
  }
  h.plank.position.x = -1.25;
  const p = man();
  p.group.position.set(name ? 1.0 : -1.05, 0, ZT + 0.45);
  p.group.rotation.y = name ? -0.35 : 0.5;
  scene.add(p.group);
  const DOOR = new V3(0, DSMALL / 2, ZF + 0.02);
  let keys;
  if (name) keys = [{ t: c.s(0) - 0.4, p: [6.5, 3.2, 15.5], l: [-0.5, 1.4, -2] }, { t: c.e(0) + 0.5, p: [5.4, 2.8, 14.2], l: [-0.5, 1.3, -2] }];
  else {
    const t0 = mode === "end" ? c.s(0) - 0.2 : 0;
    keys = [{ t: t0, p: [1.6, 1.5, 14.2], l: [0.15, 1.2, 1.5] }, { t: c.e(0) + 0.4, p: [1.3, 1.4, 12.8], l: [0.15, 1.1, 1.7] }];
  }
  return {
    scene,
    update(t) {
      glide(keys, t, 36);
      p.pose("Idle", t);
      if (name) {
        const a = win(t, at(c, 0, 0.12), c.e(0) + 0.5, 0.25, 0.2);
        const b = win(t, at(c, 0, 0.55), c.e(0) + 0.5, 0.25, 0.2);
        ui.label("mund", "மந்து = தோடர் ஊர்", new V3(-8.5, 3.4, -9), b, "good");
        ui.draw.push((X, tt) => {
          nameTag(X, "தோடர் குடிசை", 540, 380, a, { font: '100px "Head"' });
          const q = screen(new V3(0, 1.5, 0));
          sparkles(X, q.x, q.y, 300, a, tt, 8, 17);
        });
        return;
      }
      const a = win(t, c.s(0) + 0.25, c.e(0) + 0.6, 0.25, 0.3);
      if (a < 0.003) return;
      ui.draw.push((X, tt) => {
        const q = screen(DOOR);
        const top = screen(new V3(0, DSMALL + 0.25, ZF));
        ring(X, q, Math.max(90, (q.y - top.y) * 1.25), a);
        arrow(X, Math.min(q.x + 260, 900), q.y - 300, Math.atan2(260, -230), 190, a, "#ff2d20", 30);
        sparkles(X, q.x, q.y, 150, a, tt, 6, 21);
      });
    },
  };
}

// ───────────── 2–4. Hills: the Nilgiris, frost at dawn, the Toda hamlet ─────────────
/** Land height of the hills (flat round the hamlet, rolling downs further out). */
function groundAt(x, z) {
  const r = Math.hypot(x, z + 10);
  const m = THREE.MathUtils.smoothstep(r, 42, 115) * 1.6;
  const h = 9 + 9 * Math.sin(x * 0.031 + 1.2) * Math.cos(z * 0.027 + 0.4) + 5 * Math.sin(x * 0.07 + z * 0.052) + 2.5 * Math.sin(x * 0.17 - z * 0.13);
  return m * Math.max(0, h) * (z < 20 ? 1 : 0.4);
}
let FROST = null;
function frostTex() {
  if (FROST) return FROST;
  const c = document.createElement("canvas");
  c.width = c.height = 512;
  const g = c.getContext("2d");
  g.fillStyle = "#141414";
  g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 7000; i++) {
    const v = 150 + Math.floor(hash(i, 3) * 105);
    g.fillStyle = `rgb(${v},${v},${v})`;
    g.fillRect(hash(i, 1) * 512, hash(i, 2) * 512, 1 + hash(i, 4) * 3, 1 + hash(i, 5) * 3);
  }
  FROST = new THREE.CanvasTexture(c);
  FROST.wrapS = FROST.wrapT = THREE.RepeatWrapping;
  FROST.repeat.set(0.6, 0.6);
  return FROST;
}
function hills(c) {
  const scene = new THREE.Scene();
  const M = mats();
  realSky(scene, { hdri: MIST, sunFrom: [-0.7, -1], target: [0, 1, -3], box: 14, fog: 0.005 });
  const S = 360, N = 150;
  const geo = new THREE.PlaneGeometry(S, S, N, N).rotateX(-Math.PI / 2);
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) p.setY(i, groundAt(p.getX(i), p.getZ(i)));
  geo.computeVertexNormals();
  worldUV(geo);
  scene.add(mesh(geo, M.downs, false, true));
  // Frost: white specks over the same land (line 3).
  const frostMat = new THREE.MeshStandardMaterial({ color: 0xf4f8fc, roughness: 0.55, transparent: true, opacity: 0, alphaMap: frostTex(), depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
  const frost = new THREE.Mesh(geo, frostMat);
  frost.receiveShadow = true;
  frost.position.y = 0.01;
  scene.add(frost);
  // The hamlet: three huts.
  for (const [x, z, ry] of [[0, 0, 0], [-6.5, -5, 0.45], [6, -8, -0.3]]) {
    const o = hut({ enclosure: true, plank: false });
    setDoor(o, 1);
    o.group.position.set(x, 0, z);
    o.group.rotation.y = ry;
    scene.add(o.group);
    blob(scene, x, z, 3.6, 6.4, 0.35);
  }
  // Dark shola woods in the hill folds (clumps, far and hazy).
  const shola = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), new THREE.MeshStandardMaterial({ color: 0x1f3320, roughness: 0.95 }), 90);
  const mtx = new THREE.Matrix4();
  for (let i = 0; i < 90; i++) {
    const cl = Math.floor(i / 15), a = hash(cl, 3) * Math.PI - Math.PI / 2;
    const R = 55 + hash(cl, 4) * 60;
    const x = Math.sin(a) * R + (hash(i, 5) - 0.5) * 14, z = -10 - Math.cos(a) * R + (hash(i, 6) - 0.5) * 10;
    const s = 3 + hash(i, 7) * 3.5;
    mtx.compose(new V3(x, groundAt(x, z) + s * 0.4, z), new THREE.Quaternion(), new V3(s, s * 0.9, s));
    shola.setMatrixAt(i, mtx);
  }
  // scene.add(shola); (read as clouds in the mist)
  const keys = [
    { t: c.s(0) - 0.4, p: [14, 14, 48], l: [-2, 7, -40] },
    { t: c.e(0), p: [12, 11, 40], l: [-2, 5, -30] },
    { t: at(c, 1, 0.45), p: [3.5, 1.3, 15], l: [0, 0.2, 7] },
    { t: c.e(1), p: [3.2, 1.25, 14.2], l: [0.2, 0.15, 6.5] },
    { t: at(c, 2, 0.5), p: [7, 3.2, 17], l: [-0.5, 1.3, -3] },
    { t: c.e(2) + 0.4, p: [6.3, 2.8, 15.5], l: [-0.5, 1.2, -3] },
  ];
  return {
    scene,
    update(t) {
      glide(keys, t, 38);
      const fr = k(t, at(c, 1, 0.2), at(c, 1, 0.75)) * (1 - 0.6 * k(t, c.s(2), at(c, 2, 0.4)));
      frostMat.opacity = 0.95 * fr;
      frost.visible = fr > 0.01;
      ui.label("nil", "நீலகிரி மலை", new V3(-14, groundAt(-14, -85) + 1, -85), win(t, at(c, 0, 0.1), c.e(0) + 0.2, 0.25, 0.2), "good");
      ui.label("frost", "பனி", new V3(0.4, 0.05, 7.5), win(t, at(c, 1, 0.5), c.e(1) + 0.2, 0.25, 0.2), "cool");
      ui.label("toda", "தோடர் குடிசைகள்", new V3(0, 3.2, 0), win(t, at(c, 2, 0.35), c.e(2) + 0.4, 0.25, 0.2), "good");
      ui.draw.push((X) => {
        bigText(X, "≈ 2,000 மீ", 540, 420, '120px "Pop"', "#ffffff", win(t, at(c, 0, 0.45), c.e(0) + 0.2, 0.25, 0.2));
        bigText(X, "0°C", 540, 430, '150px "Pop"', "#bfe6ff", win(t, at(c, 1, 0.3), c.e(1) + 0.2, 0.25, 0.2), "#0b2340");
      });
    },
  };
}

// ───────────── 5–10. Build: arches, canes + rattan, thatch rows, stone walls, the size ─────────────
function build(c) {
  const scene = new THREE.Scene();
  const M = mats();
  meadow(scene, SUNNY, { sunFrom: [-1, 0.8], box: 6 });
  const h = hut({ frame: true, enclosure: false, plank: false });
  scene.add(h.group);
  setDoor(h, 0);
  const shade = blob(scene, 0, 0, 3.6, 6.4, 0.45);
  // Building stuff lying on the grass (line 5): bamboo poles and grass bundles.
  const stuff = new THREE.Group();
  for (let i = 0; i < 6; i++) {
    const b = mesh(cached("lpole", () => new THREE.CylinderGeometry(0.05, 0.05, 4.2, 10).rotateX(Math.PI / 2)), M.bamboo);
    b.position.set(2.9 + i * 0.12, 0.05 + (i % 2) * 0.09, 0.2);
    b.rotation.y = 0.06 * (hash(i, 2) - 0.5);
    stuff.add(b);
  }
  for (let i = 0; i < 4; i++) {
    const s = mesh(cached("bundle", () => new THREE.CylinderGeometry(0.22, 0.26, 1.4, 16).rotateZ(Math.PI / 2)), M.straw);
    s.position.set(-3.0 - (i % 2) * 0.1, 0.24 + Math.floor(i / 2) * 0.4, 0.3 + (i % 2) * 0.5 - Math.floor(i / 2) * 0.25);
    s.rotation.y = Math.PI / 2 + 0.3 * (hash(i, 7) - 0.5);
    stuff.add(s);
  }
  scene.add(stuff);
  const F = h.frame;
  const tA = [at(c, 1, 0.1), at(c, 1, 0.7)];
  const tP = at(c, 2, 0.05), tH = at(c, 2, 0.35);
  const tT = [at(c, 3, 0.05), at(c, 3, 0.85)];
  const tW = [at(c, 4, 0.1), at(c, 4, 0.6)];
  const keys = [
    { t: c.s(0) - 0.4, p: [-7.5, 3.4, 10.5], l: [0, 0.9, 0] },
    { t: c.e(0), p: [-7, 3.2, 9.6], l: [0, 1.0, 0] },
    { t: c.e(1), p: [-6.2, 2.7, 8.4], l: [0, 1.3, 0] },
    { t: at(c, 2, 0.6), p: [-3.4, 2.3, 5.4], l: [-0.6, 1.8, 1.2] },
    { t: c.e(2), p: [-3.6, 2.2, 5.6], l: [-0.6, 1.7, 1.2] },
    { t: at(c, 3, 0.6), p: [-6.8, 2.6, 8.8], l: [0, 1.4, 0] },
    { t: c.e(4), p: [-4.6, 2.0, 10.6], l: [0, 1.35, 0.5] },
    { t: at(c, 5, 0.4), p: [-8.3, 3.0, 13.4], l: [0.3, 1.4, 0.9] },
    { t: c.e(5) + 0.4, p: [-8.6, 3.1, 13.8], l: [0.3, 1.4, 0.9] },
  ];
  return {
    scene,
    update(t) {
      glide(keys, t, 38);
      stuff.visible = t < tT[1];
      // Line 6: the thick arches swing up from the ground.
      F.arches.forEach((a, i) => {
        const u = k(t, tA[0] + i * 0.25, tA[1] + i * 0.15);
        a.visible = u > 0.002;
        a.rotation.z = (1 - u) * Math.PI * 0.5;
      });
      // Line 7: long canes slide in, hoops front to back, rattan ties.
      F.poles.forEach((p, i) => {
        const u = k(t, tP + i * 0.05, tP + i * 0.05 + 0.5);
        p.visible = u > 0.002;
        p.position.z = (1 - u) * 6;
      });
      F.hoops.forEach((hp, i) => {
        const u = k(t, tH + i * 0.05, tH + i * 0.05 + 0.3);
        hp.visible = u > 0.002;
        hp.position.y = (1 - u) * 0.6;
      });
      F.lash.forEach((l) => (l.visible = t > tH));
      // Line 8: thatch rows, bottom first, dropping into place.
      const step = (tT[1] - tT[0]) / (NROW + 1);
      for (const side of [-1, 1])
        h.rows[side].forEach((m, j) => {
          const u = k(t, tT[0] + j * step, tT[0] + (j + 1.6) * step);
          m.visible = u > 0.002;
          m.position.y = (1 - u) * 0.8;
        });
      h.rims.forEach((r) => (r.visible = t > tT[1] - 0.2));
      // Line 9: the stone walls rise.
      const w = k(t, tW[0], tW[1]);
      for (const key of ["f-1", "f1", "b-1", "b1"]) {
        h.walls[key].visible = w > 0.002;
        h.walls[key].scale.y = Math.max(0.002, w);
      }
      h.posts.tall.forEach((p) => (p.visible = w > 0.6));
      h.lintel.visible = w > 0.6;
      shade.material.opacity = 0.45 * k(t, tT[0], tT[1]);
      ui.label("site", "இங்க கட்டலாம்!", new V3(0, 0.05, 0.5), win(t, at(c, 0, 0.35), c.e(0) + 0.2, 0.25, 0.2), "good");
      ui.label("arch", "தடிமனான மூங்கில்", new V3(-A + 0.1, 1.6, ZF - 0.25), win(t, at(c, 1, 0.5), c.e(1) + 0.2, 0.25, 0.2));
      const [lx, ly] = ell((Math.PI * 7.5) / 11, -0.16);
      ui.label("tie", "பிரம்பு கட்டு", new V3(lx, ly, ZF - 0.25), win(t, at(c, 2, 0.5), c.e(2) + 0.2, 0.25, 0.2), "good");
      ui.label("grass", "காய்ஞ்ச புல்", new V3(-A * 0.75, 1.9, 1.5), win(t, at(c, 3, 0.4), c.e(3) + 0.2, 0.25, 0.2));
      ui.label("wall", "கருங்கல் சுவர்", new V3(-0.75, 1.2, ZF), win(t, at(c, 4, 0.55), c.e(4) + 0.2, 0.25, 0.2), "cool");
      ui.draw.push((X) => {
        const a1 = win(t, at(c, 5, 0.05), c.e(5) + 0.4, 0.25, 0.2), a2 = win(t, at(c, 5, 0.35), c.e(5) + 0.4, 0.25, 0.2), a3 = win(t, at(c, 5, 0.6), c.e(5) + 0.4, 0.25, 0.2);
        dim(X, screen(new V3(-A - 0.25, 0.05, ZT)), screen(new V3(-A - 0.25, 0.05, -ZT)), "18 அடி", a1, [-40, 70]);
        dim(X, screen(new V3(-A, 0.05, ZT + 0.35)), screen(new V3(A, 0.05, ZT + 0.35)), "9 அடி", a2, [0, 80]);
        dim(X, screen(new V3(-A - 0.3, 0, ZT + 0.3)), screen(new V3(-A - 0.3, B, ZT + 0.3)), "10 அடி", a3, [-115, 0]);
      });
    },
  };
}

/** Flame sprites over a fire point (pure function of t). */
function flicker(flames, F, t) {
  flames.forEach((s, i) => {
    const u = fract(t * 1.4 + hash(i, 3));
    setSprite(s, F.x + (hash(i, 4) - 0.5) * 0.25, 0.12 + u * 0.45, F.z + (hash(i, 5) - 0.5) * 0.25, 0.32 - u * 0.2, 0.9 * Math.sin(u * Math.PI));
  });
}

// ───────────── 11–15. Door: a tall door lets cold in and heat out → the ~3 ft door, the sliding plank ─────────────
function door(c) {
  const scene = new THREE.Scene();
  meadow(scene, SUNNY, { sunFrom: [-0.9, 1], box: 5 });
  const h = hut({ inside: true, enclosure: true });
  scene.add(h.group);
  blob(scene, 0, 0, 3.6, 6.4, 0.45);
  const p = man();
  p.group.position.set(-1.2, 0, ZT + 0.35);
  p.group.rotation.y = 0.75;
  scene.add(p.group);
  const flames = sprites(scene, 10, { map: T.soft, color: 0xff8a2a, blending: THREE.AdditiveBlending });
  const FIRE = new V3(0.25, 0, -ZF + 0.75);
  const tS = [at(c, 2, 0.05), at(c, 2, 0.45)];
  const tPl = [at(c, 3, 0.2), at(c, 3, 0.8)];
  const tBend = [at(c, 2, 0.55), at(c, 2, 0.85)];
  const keys = [
    { t: c.s(0) - 0.4, p: [1.9, 1.7, 16.5], l: [0, 1.35, 2.4] },
    { t: c.e(0), p: [1.6, 1.6, 15.5], l: [0, 1.3, 2.4] },
    { t: c.e(1), p: [1.4, 1.5, 15.0], l: [0, 1.2, 2.4] },
    { t: c.e(2), p: [1.6, 1.3, 13.6], l: [-0.1, 0.95, 2.4] },
    { t: at(c, 3, 0.5), p: [1.45, 1.05, 9.8], l: [0.45, 0.6, 2.5] },
    { t: c.e(3), p: [1.35, 1.05, 9.4], l: [0.45, 0.6, 2.5] },
    { t: c.e(4) + 0.4, p: [2.0, 1.6, 15.5], l: [0, 1.2, 2.3] },
  ];
  const D = (y) => new V3(0, y, ZF + 0.02);
  return {
    scene,
    update(t) {
      glide(keys, t, 36);
      setDoor(h, k(t, tS[0], tS[1]));
      h.plank.position.x = lerp(-1.25, 0, k(t, tPl[0], tPl[1]));
      const bend = k(t, tBend[0], tBend[1]) * (1 - k(t, c.e(2), c.e(2) + 0.4));
      p.blend(bend > 0.002 ? [["PickUp", 0.55, bend], ["Idle", t, 1 - bend]] : [["Idle", t, 1]]);
      flicker(flames, FIRE, t);
      h.fireLight.intensity = 6 + Math.sin(t * 9) * 0.8 + Math.sin(t * 13.7) * 0.5;
      ui.label("big", "பெரிய கதவு?", D(DBIG), win(t, at(c, 0, 0.35), c.e(0) + 0.2, 0.25, 0.2), "hot");
      ui.label("cold", "குளிர் காத்து", D(0.5).add(new V3(-0.9, 0, 1.4)), win(t, at(c, 1, 0.05), c.e(1) + 0.2, 0.25, 0.2), "cool");
      ui.label("warm", "சூடு வெளிய!", D(1.6).add(new V3(0.9, 0, 1.2)), win(t, at(c, 1, 0.5), c.e(1) + 0.2, 0.25, 0.2), "hot");
      ui.label("plank", "மரப்பலகை கதவு", D(0.95), win(t, at(c, 3, 0.45), c.e(3) + 0.1, 0.25, 0.2), "good");
      ui.label("noCold", "குளிர் வராது", D(0.9).add(new V3(-0.6, 1.1, 0.4)), win(t, at(c, 4, 0.1), c.e(4) + 0.4, 0.25, 0.2), "cool");
      ui.label("noAnimal", "மிருகம் நுழையாது", D(0.9).add(new V3(0.75, 0.25, 0.6)), win(t, at(c, 4, 0.5), c.e(4) + 0.4, 0.25, 0.2), "good");
      ui.draw.push((X) => {
        // Line 11: the tall door outlined.
        const a0 = win(t, at(c, 0, 0.3), c.e(0) + 0.2, 0.25, 0.2);
        if (a0 > 0.003) {
          const p0 = screen(new V3(-DHW, 0, ZF)), p1 = screen(new V3(DHW, DBIG, ZF));
          X.save();
          X.globalAlpha = Math.min(1, a0 * 1.4);
          X.lineWidth = 10;
          X.strokeStyle = "#ffd23c";
          X.setLineDash([26, 16]);
          X.strokeRect(p0.x - 10, p1.y - 10, p1.x - p0.x + 20, p0.y - p1.y + 20);
          X.restore();
        }
        // Line 12: cold air streams in low, warm air leaves high.
        const a1 = win(t, at(c, 1, 0.05), c.e(1) + 0.15, 0.25, 0.2), a2 = win(t, at(c, 1, 0.45), c.e(1) + 0.15, 0.25, 0.2);
        for (let i = 0; i < 3; i++) {
          const y = 0.3 + i * 0.3, u = fract(t * 0.6 + i * 0.33);
          arrowPQ(X, screen(new V3(-0.2 + i * 0.15, y, ZF + 2.4 - u * 0.6)), screen(new V3(-0.15 + i * 0.12, y, ZF - 0.6 - u * 0.6)), a1, "#7cc8ff", 26);
        }
        for (let i = 0; i < 2; i++) {
          const y = 1.45 + i * 0.32, u = fract(t * 0.6 + i * 0.5);
          arrowPQ(X, screen(new V3(0.1 - i * 0.2, y, ZF - 0.5 + u * 0.5)), screen(new V3(0.2 - i * 0.2, y + 0.15, ZF + 2.0 + u * 0.5)), a2, "#ff8a1f", 26);
        }
        cross(X, 540, 380, 140, win(t, at(c, 1, 0.6), c.e(1) + 0.15, 0.15, 0.2));
        // Line 13: the ~3 ft size.
        const a3 = win(t, at(c, 2, 0.4), c.e(2) + 0.3, 0.25, 0.2);
        dim(X, screen(new V3(DHW + 0.25, 0, ZF + 0.05)), screen(new V3(DHW + 0.25, DSMALL, ZF + 0.05)), "3 அடி", a3, [115, 0]);
        // Line 15: cold air stops at the wall.
        const a4 = win(t, at(c, 4, 0.05), c.e(4) + 0.4, 0.25, 0.2);
        for (let i = 0; i < 3; i++) {
          const y = 0.45 + i * 0.55;
          arrowPQ(X, screen(new V3(-0.9 + i * 0.6, y, ZF + 2.2)), screen(new V3(-0.9 + i * 0.6, y, ZF + 0.4)), a4, "#7cc8ff", 24);
        }
        tick(X, 540, 300, 130, win(t, at(c, 4, 0.7), c.e(4) + 0.4, 0.15, 0.2));
      });
    },
  };
}

// ───────────── 16. Inside: cut away — no window, an earthen platform, the fire at the far end ─────────────
function inside(c) {
  const scene = new THREE.Scene();
  meadow(scene, GREY, { sunFrom: [1, 0.6], box: 5, exposure: 0.85 });
  const h = hut({ inside: true, enclosure: false });
  setDoor(h, 1);
  h.plank.position.x = -1.25;
  cutaway(h, true);
  scene.add(h.group);
  blob(scene, 0, 0, 3.6, 6.4, 0.45);
  const flames = sprites(scene, 10, { map: T.soft, color: 0xff8a2a, blending: THREE.AdditiveBlending });
  const smoke = sprites(scene, 14, { map: T.soft, color: 0x9a9690 });
  const FIRE = new V3(0.25, 0, -ZF + 0.75);
  const keys = [
    { t: c.s(0) - 0.4, p: [8.2, 4.6, 8.4], l: [-0.3, 0.9, -0.1] },
    { t: c.e(0) + 0.4, p: [7.4, 4.1, 7.2], l: [-0.3, 0.8, -0.3] },
  ];
  return {
    scene,
    update(t) {
      glide(keys, t, 38);
      flicker(flames, FIRE, t);
      smoke.forEach((s, i) => {
        const u = fract(t * 0.18 + hash(i, 6));
        setSprite(s, FIRE.x - u * 0.6 + (hash(i, 7) - 0.5) * 0.4, 0.6 + u * 2.0, FIRE.z + u * 2.2 * hash(i, 8), 0.4 + u * 0.9, 0.28 * Math.sin(u * Math.PI));
      });
      h.fireLight.intensity = 6 + Math.sin(t * 9) * 0.8 + Math.sin(t * 13.7) * 0.5;
      ui.label("win", "ஜன்னல் இல்ல", new V3(-A + 0.25, 2.0, 0.2), win(t, at(c, 0, 0.05), c.e(0) + 0.4, 0.25, 0.2), "hot");
      ui.label("bed", "மண் மேடை", new V3(-0.62, 0.52, -0.6), win(t, at(c, 0, 0.35), c.e(0) + 0.4, 0.25, 0.2));
      ui.label("fire", "நெருப்பு", FIRE.clone().add(new V3(0, 0.6, 0)), win(t, at(c, 0, 0.65), c.e(0) + 0.4, 0.25, 0.2), "hot");
      ui.label("door", "சின்ன கதவு", new V3(0.45, DSMALL + 0.1, ZF + 0.1), win(t, at(c, 0, 0.2), c.e(0) + 0.4, 0.25, 0.2), "good");
    },
  };
}

// ───────────── 17. Rain: water slides down the curved roof, wind goes over it ─────────────
function rain(c) {
  const scene = new THREE.Scene();
  meadow(scene, GREY, { sunFrom: [-1, 0.8], box: 6, fog: 0.02, exposure: 0.9 });
  const h = hut({ enclosure: true, plank: false });
  setDoor(h, 1);
  scene.add(h.group);
  blob(scene, 0, 0, 3.6, 6.4, 0.5);
  // Rain streaks: short lines falling in a box round the hut.
  const NR = 600;
  const streaks = dots(scene, NR, new THREE.MeshBasicMaterial({ color: 0xe4ecf4, transparent: true, opacity: 0.5, depthWrite: false }), 0.008, 5);
  streaks.castShadow = false;
  // Drops sliding down the left roof.
  const drops = dots(scene, 40, mats().drop, 0.035, 8);
  drops.castShadow = false;
  const windPts = [];
  for (let i = 0; i <= 24; i++) {
    const s = i / 24, th = Math.PI - s * Math.PI;
    const [x, y] = ell(th, 0.55 + 0.25 * Math.sin(s * Math.PI));
    windPts.push(new V3(x * 1.25 - (s < 0.1 ? (0.1 - s) * 18 : 0) + (s > 0.9 ? (s - 0.9) * 18 : 0), y, ZT + 0.2));
  }
  const keys = [
    { t: c.s(0) - 0.4, p: [-9.5, 2.6, 12.5], l: [0, 1.4, 0] },
    { t: at(c, 0, 0.5), p: [-8.6, 2.4, 11.4], l: [0, 1.4, 0] },
    { t: c.e(0) + 0.4, p: [-2.6, 2.0, 15.5], l: [0, 1.5, 0.5] },
  ];
  return {
    scene,
    update(t) {
      glide(keys, t, 38);
      for (let i = 0; i < NR; i++) {
        const x = (hash(i, 1) - 0.5) * 16, z = (hash(i, 2) - 0.5) * 16;
        const y = 9 - fract(t * 0.9 + hash(i, 3)) * 9.5;
        setDot(streaks, i, x, y, z, 1, 22, 1);
      }
      streaks.instanceMatrix.needsUpdate = true;
      for (let i = 0; i < 40; i++) {
        const u = fract(t * 0.55 + hash(i, 11));
        const th = Math.PI / 2 + 0.15 + u * (Math.PI / 2 - 0.15);
        const [x, y] = ell(th, 0.06);
        const z = -ZT + 0.3 + hash(i, 12) * (2 * ZT - 0.6);
        setDot(drops, i, x, y, z, 1, 1.4, 1);
      }
      drops.instanceMatrix.needsUpdate = true;
      ui.label("slide", "மழை வழுக்கி ஓடும்", new V3(-A * 0.85, 3.05, ZT - 0.3), win(t, at(c, 0, 0.12), at(c, 0, 0.42), 0.25, 0.2), "cool");
      ui.draw.push((X) => {
        const a = win(t, at(c, 0, 0.05), at(c, 0, 0.6), 0.25, 0.2);
        for (let i = 0; i < 3; i++) {
          const pts = [];
          for (let j = 0; j <= 10; j++) {
            const [x, y] = ell(Math.PI / 2 + 0.25 + (j / 10) * (Math.PI / 2 - 0.35), 0.25);
            pts.push(new V3(x, y, ZT - 0.5 - i * 1.6));
          }
          curveArrow(X, pts, a, "#7cc8ff", 18);
        }
        const aw = win(t, at(c, 0, 0.5), c.e(0) + 0.4, 0.25, 0.2);
        curveArrow(X, windPts, aw, "#ffffff", 22, clamp01(k(t, at(c, 0, 0.5), at(c, 0, 0.8)) + 0.15));
        bigText(X, "காத்து", 540, 420, '90px "Head"', "#ffffff", aw);
      });
    },
  };
}

/** Thumbnail: the hook shot (no labels). */
export const THUMB = {
  at: 1.2,
  y: 130,
  centerY: 420,
  lines: [
    { text: "இந்த குடிசைக்கு ஏன்", kind: "ink", size: 92 },
    { text: "இவ்ளோ <em>சின்ன கதவு?</em>", kind: "banner", size: 100 },
    { text: "வாங்க <em>பாக்கலாம்</em>", kind: "banner", size: 72, y: 0, color: "#0b1d4a", stroke: "#030a1f", tilt: 0.025 },
  ],
};

export const SCENES = {
  hook: (c, tl) => hero(c, tl, "start"),
  outro: (c, tl) => hero(c, tl, "end"),
  name: (c, tl) => hero(c, tl, "name"),
  hills,
  build,
  door,
  inside,
  rain,
};
