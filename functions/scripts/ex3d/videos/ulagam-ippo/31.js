/**
 * Ulagam Ippo 31 "Pyramid Wet Sand" — SHORT real-look remake (2026-12-23; the old toy file is kept in the
 * scratchpad as 31-toy-backup.js). Lines 4, 11, 13–16 are skipped in the script (≈45 s).
 * Story: the hook (a limestone block on a wooden sledge, a jar pouring water on the sand in front of it) →
 * the Great Pyramid: ≈23 lakh stones, each over 2 tonnes → no lorry, no crane: how? → the block goes on a
 * sledge, ropes are tied and pulled (ropes run off-frame: no people) → on dry sand the sledge sinks, a heap
 * of sand piles up in front, it won't move → pour water in front → the wet sand goes firm, the sledge glides
 * → why: water bridges between the sand grains (macro) → the right amount of water halves the pulling force
 * (a force dial, 8 ropes → 4) → loops back to the hook.
 *
 * REAL look (kit/real.js): sunny partly-cloudy sky (golden-hour sky for the grain macro), photo sand,
 * limestone, sandstone pyramid courses, weathered wood, terracotta jar, jute rope. 1 unit = 1 m.
 * The sledge runs along +x (its front); the camera stands on the +z side.
 */
import { THREE, V3, V2, ui, camera, W, H, clamp01, ease, lerp, k, win, fract, hash, dots, setDot, sprites, setSprite, glide } from "/core.js";
import { loadReal, realSky, pbr, rbox, worldUV, ground, rope, blob, loadPeople, person, SKIN } from "/kit/real.js";
import { cross, tick, arrow, sparkles } from "/kit/icons.js";

const SUNNY = "kloofendal_48d_partly_cloudy_puresky", GOLD = "qwantani_late_afternoon_puresky";

export async function preload() {
  await loadReal({
    hdri: [SUNNY, GOLD],
    tex: ["coast_sand_01", "sandstone_blocks_05", "old_sandstone_02", "raw_wooden_floor_01", "clay_plaster", "hessian_230", "rock_boulder_dry"],
  });
  await loadPeople(["Casual_Male", "Worker_Male"]);
}

// ───────────── helpers ─────────────
const at = (c, i, f) => c.s(i) + (c.e(i) - c.s(i)) * f;
const screen = (v) => {
  const p = v.clone().project(camera);
  return { x: ((p.x + 1) / 2) * W, y: ((1 - p.y) / 2) * H };
};
const XAX = new V3(1, 0, 0), YAX = new V3(0, 1, 0);
function mesh(g, m, shadow = true) {
  const o = new THREE.Mesh(g, m);
  o.castShadow = o.receiveShadow = shadow;
  return o;
}
/** Big outlined 2D text. */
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
/** A red ring round a screen point. */
function ring(X, p, r, a, tt) {
  if (a <= 0.003) return;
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
/** A force gauge (2D): half-dial with a needle, value 0-100 %. */
function dial(X, x, y, r, v, txt, a) {
  if (a <= 0.003) return;
  X.save();
  X.globalAlpha = Math.min(1, a * 1.5);
  X.shadowColor = "rgba(0,0,0,.3)";
  X.shadowBlur = 18;
  X.fillStyle = "#ffffff";
  X.beginPath();
  X.arc(x, y, r + 26, Math.PI, 0);
  X.closePath();
  X.fill();
  X.shadowColor = "transparent";
  for (const [col, a0, a1] of [["#22b04b", 0, 0.5], ["#ffb020", 0.5, 0.8], ["#e5262b", 0.8, 1]]) {
    X.strokeStyle = col;
    X.lineWidth = 28;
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

/** Soft-edged mask for the wet strip (green channel = alpha): ragged long sides, a soft tail at the far end. */
function wetMask() {
  const S = 256, T = 128;
  const c = document.createElement("canvas");
  c.width = S;
  c.height = T;
  const g = c.getContext("2d");
  const img = g.createImageData(S, T);
  const nz = (x, s) => {
    const i = Math.floor(x), f = x - i, u = f * f * (3 - 2 * f);
    return lerp(hash(i, s), hash(i + 1, s), u);
  };
  for (let y = 0; y < T; y++)
    for (let x = 0; x < S; x++) {
      const u = x / (S - 1), v = y / (T - 1);
      const e = Math.min(v, 1 - v) + (nz(u * 22, v < 0.5 ? 3 : 4) - 0.5) * 0.12 + (nz(u * 61, v < 0.5 ? 5 : 6) - 0.5) * 0.05;
      const tail = 1 - u + (nz(v * 9, 7) - 0.5) * 0.06;
      const a = THREE.MathUtils.smoothstep(e, 0.04, 0.24) * THREE.MathUtils.smoothstep(u, 0, 0.03) * THREE.MathUtils.smoothstep(tail, 0, 0.1);
      const i = (y * S + x) * 4;
      img.data[i] = img.data[i + 1] = img.data[i + 2] = Math.round(255 * a);
      img.data[i + 3] = 255;
    }
  g.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.NoColorSpace;
  return t;
}

const SAND = 0xf3d8ac;
const WLEN = 8, WW = 1.9; // wet strip size (it is scaled along x from its start)
let MAT = null;
function mats() {
  if (MAT) return MAT;
  const mask = wetMask();
  mask.repeat.set(1 / WLEN, 1 / WW);
  mask.offset.set(0, 0.5);
  MAT = {
    stone: pbr("rock_boulder_dry", { tile: 1.7, color: 0xfff0d4 }),
    pyr: pbr("sandstone_blocks_05", { tile: 2.2, color: 0xe8cfa2 }),
    pyrFar: pbr("sandstone_blocks_05", { tile: 1.6, color: 0xe6cca0 }),
    wood: pbr("raw_wooden_floor_01", { tile: 0.9, color: 0xa88866 }),
    clay: pbr("clay_plaster", { repeat: [3, 1.5], color: 0xc4744a, side: THREE.DoubleSide }),
    wet: pbr("coast_sand_01", { tile: 2.2, color: 0x58391f, roughness: 0.4, transparent: true, opacity: 1, depthWrite: false, alphaMap: mask, polygonOffset: true, polygonOffsetFactor: -2 }),
    stream: new THREE.MeshPhysicalMaterial({ color: 0xa9cfdc, roughness: 0.08, clearcoat: 0.6, clearcoatRoughness: 0.05, transparent: true, opacity: 0.62, depthWrite: false, ior: 1.33 }),
    drop: new THREE.MeshPhysicalMaterial({ color: 0xd6eef4, roughness: 0.03, clearcoat: 1, transparent: true, opacity: 0.7, depthWrite: false, ior: 1.33 }),
    grain: pbr("rock_boulder_dry", { repeat: [1, 1], roughness: 0.7 }),
    bridge: new THREE.MeshPhysicalMaterial({ color: 0x9fd2ea, roughness: 0.03, clearcoat: 1, clearcoatRoughness: 0.02, transparent: true, opacity: 0.78, depthWrite: false, ior: 1.33 }),
  };
  return MAT;
}

// ───────────── the desert ─────────────
/** A stepped pyramid of N courses (base B, height Hh) at (x, z). */
function pyramid(scene, x, z, B, Hh, N, mat, rot = 0) {
  const g = new THREE.Group();
  const h = Hh / N;
  for (let i = 0; i < N; i++) {
    const s = B * (1 - i / N);
    const m = rbox(s, h, s, mat, 0, h * (i + 0.5), 0, g, { bevel: Math.min(0.25, h * 0.18), uvShift: [hash(i, 2) * 3, 0] });
    m.castShadow = false;
  }
  g.position.set(x, 0, z);
  g.rotation.y = rot;
  scene.add(g);
  return g;
}
/** Sky, sand to the horizon, pyramids (near = one big pyramid filling the frame, else small far ones). */
function desert(scene, { near = false, hdri = SUNNY, target = [1, 0.4, 0], box = 5, sunFrom = [-1, 0.9], exposure = 1 } = {}) {
  const M = mats();
  realSky(scene, { hdri, sunFrom, target, box, fog: 0.0032, exposure });
  const gr = ground(scene, "coast_sand_01", { tile: 2.2, color: SAND, size: 420, fade: [80, 190] });
  if (near) {
    pyramid(scene, 0, -120, 64, 40, 30, M.pyr, 0.06);
    pyramid(scene, -52, -165, 46, 29, 22, M.pyr, 0.3);
    pyramid(scene, 40, -170, 28, 18, 16, M.pyr, -0.2);
  } else {
    pyramid(scene, -70, -120, 30, 19, 18, M.pyrFar, 0.4);
    pyramid(scene, -100, -92, 20, 13, 14, M.pyrFar, 0.1);
    pyramid(scene, -38, -146, 22, 14, 14, M.pyrFar, 0.2);
  }
  return gr;
}

/**
 * Sand pushed up round the sledge (pull scene): a height field drawn with the ground's own material and
 * world UVs, so where it is flat it is the ground. set(heap, sink, sx): heaps in front of the runner noses,
 * rims along the sunk runners; sx = the sledge's x.
 */
function sandField(scene, mat) {
  const X0 = -2.1, X1 = 2.9, Z0 = -1.15, Z1 = 1.15, NX = 110, NZ = 50;
  const g = new THREE.PlaneGeometry(X1 - X0, Z1 - Z0, NX, NZ).rotateX(-Math.PI / 2).translate((X0 + X1) / 2, 0, (Z0 + Z1) / 2);
  worldUV(g);
  const m = new THREE.Mesh(g, mat);
  m.receiveShadow = true;
  m.renderOrder = -1;
  m.position.y = 0.002;
  m.frustumCulled = false;
  scene.add(m);
  const P = g.attributes.position;
  const sm = (a, b, x) => THREE.MathUtils.smoothstep(x, a, b);
  return {
    set(heap, sink, sx) {
      m.visible = heap > 0.004 || sink > 0.004;
      if (!m.visible) return;
      for (let i = 0; i < P.count; i++) {
        const x = P.getX(i) - sx, z = P.getZ(i), az = Math.abs(z);
        const n = 1 + 0.22 * Math.sin(z * 23 + x * 9) * Math.sin(z * 7 - x * 13 + 1.3);
        let h = 0;
        if (heap > 0.004) {
          for (const s of [-1, 1]) h += 0.15 * Math.exp(-(((x - 1.97) / 0.15) ** 2) - (((z - s * RZ) / 0.25) ** 2));
          h += 0.05 * Math.exp(-(((x - 1.93) / 0.2) ** 2)) * Math.exp(-((z / 0.85) ** 4));
          h *= heap * n;
        }
        if (sink > 0.004) {
          const along = sm(-1.95, -1.6, x) * (1 - sm(1.45, 1.85, x));
          h += sink * 0.1 * along * n * (Math.exp(-(((az - RZ - 0.12) / 0.045) ** 2)) + 0.8 * Math.exp(-(((az - RZ + 0.12) / 0.045) ** 2)));
        }
        P.setY(i, h);
      }
      P.needsUpdate = true;
      g.computeVertexNormals();
    },
  };
}

// ───────────── the sledge rig ─────────────
const DECK = 0.32; // crossbeam tops (the block sits here)
const DECKTOP = 0.38; // front deck plank top (the jar)
const BX = -0.25; // block centre x
const TIP = new V3(1.74, 0.37, 0); // rope tie point on each runner nose (z = ±RZ)
const RZ = 0.5;
const TIPANG = 2.0; // jar tilt when pouring (rad)
const SEGL = 4; // pull rope segment length (scaled to fit each frame)
const HAND_Y = 0.98, HAND_Z = 0.72, BODY_Z = 0.95; // pull rope height/line at the hands, puller file
const LINEN = 0xebe2cc;
const TONES = [SKIN.brown, SKIN.wheat, 0xa06a46];
const HEAD = 0.7; // the Quaternius people have toy-sized heads: shrink them towards real proportions
/** The head bone of a person (scaled after every pose). */
function headOf(p) {
  let h = null;
  p.group.traverse((o) => {
    if (!h && o.isBone && /head/i.test(o.name) && !/end|top/i.test(o.name)) h = o;
  });
  return h;
}
let SEGP = null;
const segProto = () => (SEGP ??= rope(new THREE.LineCurve3(new V3(0, 0, 0), new V3(SEGL, 0, 0)), { radius: 0.024, pitch: 0.12, color: 0xc4a274 }));
function lashCurve(x) {
  const P = [[0.26, -0.585], [0.9, -0.58], [1.44, -0.578], [1.5, -0.5], [1.505, 0], [1.5, 0.5], [1.44, 0.578], [0.9, 0.58], [0.26, 0.585]];
  return new THREE.CatmullRomCurve3(P.map(([y, z]) => new V3(x, y, z)));
}

/** The sledge with its block, lashings, pull ropes, the jar, the stream, the wet strip and the sand heaps. */
function rig(scene, { pullers = 3, groundMat = null } = {}) {
  const M = mats();
  const g = new THREE.Group();
  scene.add(g);
  // Runners: a side profile with an upturned nose, extruded across.
  const sh = new THREE.Shape();
  sh.moveTo(-1.74, 0.03);
  sh.lineTo(1.2, 0.02);
  sh.quadraticCurveTo(1.62, 0.04, 1.8, 0.36);
  sh.lineTo(1.68, 0.43);
  sh.quadraticCurveTo(1.5, 0.22, 1.18, 0.2);
  sh.lineTo(-1.7, 0.2);
  sh.lineTo(-1.76, 0.12);
  sh.closePath();
  const rg = new THREE.ExtrudeGeometry(sh, { depth: 0.14, bevelEnabled: true, bevelSize: 0.015, bevelThickness: 0.015, bevelSegments: 2, curveSegments: 10 });
  rg.translate(0, 0, -0.07);
  worldUV(rg);
  for (const z of [-RZ, RZ]) {
    const r = mesh(rg, M.wood);
    r.position.z = z;
    g.add(r);
  }
  // Crossbeams on the runners, a front deck plank.
  [-1.45, -0.85, -0.25, 0.35, 0.95].forEach((x, i) => rbox(0.16, 0.12, 1.34, M.wood, x, 0.26, 0, g, { bevel: 0.02, uvShift: [i * 0.37, 0] }));
  rbox(0.14, 0.12, 1.3, M.wood, 1.3, 0.27, 0, g, { bevel: 0.02, uvShift: [0.5, 0.2] });
  rbox(0.52, 0.05, 1.12, M.wood, 1.14, 0.355, 0, g, { bevel: 0.012, uvShift: [0.2, 0.6] });
  // The block.
  const block = rbox(2.0, 1.15, 1.1, M.stone, BX, DECK + 0.575, 0, g, { bevel: 0.05 });
  // Lashings over the block.
  const lash = [-0.85, 0.35].map((x) => {
    const r = rope(lashCurve(x), { radius: 0.02, pitch: 0.07, color: 0xb8956a });
    g.add(r);
    return r;
  });
  // Pullers: two files of workers ahead (+x), one rope per file from the runner nose through their hands.
  // They follow the sledge in x only (pg), so they don't sink with it. Workers 3+ can fade out (force scene).
  const pg = new THREE.Group();
  scene.add(pg);
  const pulls = [];
  for (const side of [-1, 1])
    for (let j = 0; j < pullers; j++) {
      const tone = TONES[(j + (side > 0 ? 1 : 0)) % 3];
      const p = person("Worker_Male", { height: 1.68 + 0.08 * hash(j, side + 5), colors: { Skin: tone, Shirt: tone, Vest: LINEN, Pants: LINEN, Belt: 0x8a6a44, Hat: LINEN, Hair: 0x15100c, Shoes: tone } });
      const lean = new THREE.Group();
      p.group.rotation.y = Math.PI / 2;
      lean.add(p.group);
      lean.position.set(TIP.x + 3.1 + j * 1.2 + (hash(j, side + 9) - 0.5) * 0.2, 0, side * BODY_Z);
      pg.add(lean);
      const fade = j >= 2 ? [...p.materials.values()] : null;
      if (fade) fade.forEach((m) => (m.transparent = true));
      pulls.push({ p, lean, side, j, fade, head: headOf(p) });
    }
  const lastX = TIP.x + 3.1 + (pullers - 1) * 1.2;
  const ropes = [-1, 1].map((side) => {
    const a = segProto().clone(), b = segProto().clone();
    scene.add(a, b);
    return { side, a, b };
  });
  // The pourer: stands on the front deck facing the way it goes (+x), the clay jar in his hands.
  const man = person("Casual_Male", { height: 1.68, colors: { Skin: SKIN.wheat, Shirt: LINEN, Pants: LINEN, Hair: 0x15100c, Shoes: SKIN.brown } });
  man.group.position.set(1.06, DECKTOP, 0);
  man.group.rotation.y = Math.PI / 2;
  g.add(man.group);
  man.pose("Walk_Carry", 0.3);
  headOf(man)?.scale.setScalar(HEAD);
  g.updateMatrixWorld(true);
  // His two fists (bones "Fist.L"/"Fist.R", loaded as FistL/FistR), sledge-local: the jar sits between them.
  const fists = man.bones(/fist/i).map((b) => g.worldToLocal(b.p.clone()));
  if (fists.length < 2) throw new Error("31: pourer fist bones not found");
  const hp = fists[0].clone().add(fists[1]).multiplyScalar(0.5);
  const hAxis = fists[1].clone().sub(fists[0]);
  const gap = hAxis.length();
  hAxis.normalize();
  if (hAxis.z < 0) hAxis.negate();
  const jarG = new THREE.Group();
  const prof = [[0.001, 0], [0.12, 0.005], [0.19, 0.06], [0.235, 0.17], [0.225, 0.29], [0.16, 0.38], [0.095, 0.43], [0.088, 0.47], [0.105, 0.5], [0.092, 0.515], [0.08, 0.505]];
  const jm = mesh(new THREE.LatheGeometry(prof.map(([r, y]) => new V2(r, y)), 36), M.clay);
  // Belly (r 0.235 at y 0.17 of the lathe) fills the gap between the fists (minus the fists themselves).
  const JS = THREE.MathUtils.clamp((gap / 2 - 0.045) / 0.235, 0.4, 0.95);
  const JY = JS * 1.7; // a taller, slimmer water jar so it reads at this size
  jm.scale.set(JS, JY, JS);
  jm.position.y = -0.17 * JY;
  jarG.add(jm);
  jarG.position.copy(hp);
  g.add(jarG);
  // The jar turns about the line through both fists, so the hands stay on its sides while it tips forward.
  const q0 = new THREE.Quaternion().setFromUnitVectors(new V3(0, 0, 1), hAxis), qt = new THREE.Quaternion(), ZA = new V3(0, 0, 1);
  const jarTilt = (u) => {
    qt.setFromAxisAngle(ZA, -lerp(0.12, TIPANG, ease(u)));
    jarG.quaternion.copy(q0).multiply(qt);
  };
  // The stream (sledge-local, from the mouth at full tilt), grown with drawRange.
  jarTilt(1);
  jarG.updateMatrix();
  const mouth = new V3(0.07 * JS, (0.51 - 0.17) * JY, 0).applyMatrix4(jarG.matrix);
  jarTilt(0);
  const IMP = new V3(mouth.x + 0.2, 0.004, 0);
  const sp = [];
  for (let i = 0; i <= 10; i++) {
    const s = i / 10;
    sp.push(new V3(mouth.x + 0.2 * Math.sqrt(s), lerp(mouth.y, 0.004, s * s), 0));
  }
  const NS = 40, NR = 8;
  const stream = mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(sp), NS, 0.02, NR, false), M.stream, false);
  stream.renderOrder = 3;
  g.add(stream);
  const splash = sprites(scene, 12, { color: 0xffffff });
  const drops = dots(scene, 10, M.drop, 1, 10);
  drops.castShadow = false;
  // Contact shadow, the wet strip, sand heaps in front of the runners and rims along them.
  const shade = blob(scene, 0, 0, 4.1, 1.8, 0.42);
  const wg = new THREE.PlaneGeometry(WLEN, WW).rotateX(-Math.PI / 2).translate(WLEN / 2, 0, 0);
  worldUV(wg);
  const wet = new THREE.Mesh(wg, M.wet);
  wet.receiveShadow = true;
  wet.renderOrder = 1;
  wet.position.y = 0.006;
  scene.add(wet);
  const field = groundMat ? sandField(scene, groundMat) : null;
  const tmp = new V3(), dd = new V3();
  return {
    g, block, pulls, IMP,
    /** Everything at time t from the plain numbers in P (pure). */
    pose(t, P) {
      const { x = 0, sink = 0, block: bl = 1, lash: la = 1, rope: ro = 1, slack = null, tip = 0, flow = 0, wet: wr = [0, 0], heap = 0, shake = 0, walk = 0, lean = 0, gait = t } = P;
      g.position.set(x + shake * 0.01 * Math.sin(t * 43), -0.16 * sink, 0);
      shade.position.x = x;
      block.visible = bl > 0.001;
      block.position.y = DECK + 0.575 + 2.6 * (1 - bl * bl);
      lash.forEach((r) => {
        r.visible = la > 0.001;
        r.scale.y = Math.max(0.001, la);
      });
      pg.position.x = x;
      for (const p of pulls) {
        const s = slack ? slack(p) : 0;
        if (p.fade) p.fade.forEach((m) => (m.opacity = 1 - s));
        p.lean.visible = s < 0.99;
        p.lean.rotation.z = -lean * (0.9 + 0.2 * hash(p.j, p.side + 2));
        const ph = gait * 0.9 + p.j * 0.37 + (p.side > 0 ? 0.21 : 0);
        p.p.blend(walk > 0.999 ? [["Walk", ph, 1]] : walk < 0.001 ? [["Idle", t + p.j * 0.7, 1]] : [["Walk", ph, walk], ["Idle", t + p.j * 0.7, 1 - walk]]);
        p.head?.scale.setScalar(HEAD);
      }
      // Ropes: runner nose → first worker's hands (segment a), then along the file (segment b); grown by ro.
      for (const r of ropes) {
        const A = tmp.set(x + TIP.x, TIP.y - 0.16 * sink, r.side * RZ);
        const B1 = dd.set(x + TIP.x + 3.1, HAND_Y + (shake ? 0.004 * Math.sin(t * 61 + r.side) : 0), r.side * HAND_Z);
        const la1 = A.distanceTo(B1), la2 = lastX + 1.3 - (TIP.x + 3.1), L = (la1 + la2) * ro;
        r.a.visible = ro > 0.001;
        r.a.position.copy(A);
        r.a.quaternion.setFromUnitVectors(XAX, B1.clone().sub(A).normalize());
        r.a.scale.x = Math.max(0.001, Math.min(L, la1) / SEGL);
        r.b.visible = L > la1 + 0.01;
        r.b.position.copy(B1);
        r.b.quaternion.identity();
        r.b.scale.x = Math.max(0.001, (L - la1) / SEGL);
      }
      jarTilt(tip);
      stream.visible = flow > 0.01;
      stream.geometry.setDrawRange(0, Math.ceil(flow * NS) * NR * 6);
      g.updateMatrixWorld(true);
      const ip = g.localToWorld(tmp.copy(IMP));
      const on = flow > 0.95;
      splash.forEach((s, i) => {
        const u = fract(t * 1.6 + hash(i, 1));
        setSprite(s, ip.x + (hash(i, 2) - 0.3) * 0.22 * u, Math.max(0.01, -0.16 * sink) + 0.02 + Math.sin(u * Math.PI) * 0.09, ip.z + (hash(i, 3) - 0.5) * 0.25 * u, 0.05 + 0.05 * hash(i, 4), on ? 0.7 * (1 - u) : 0);
      });
      for (let i = 0; i < 10; i++) {
        const u = fract(t * 1.9 + hash(i, 5));
        if (!on) setDot(drops, i, 0, -99, 0, 0.0001);
        else setDot(drops, i, ip.x + (hash(i, 6) - 0.3) * 0.3 * u, 0.02 + Math.sin(u * Math.PI) * 0.16, ip.z + (hash(i, 7) - 0.5) * 0.3 * u, 0.012 + 0.008 * hash(i, 8));
      }
      drops.instanceMatrix.needsUpdate = true;
      const wl = wr[1] - wr[0];
      wet.visible = wl > 0.02;
      wet.position.x = wr[0];
      wet.scale.x = Math.max(0.001, wl / WLEN);
      if (field) field.set(heap, sink, x);
    },
  };
}

// ───────────── 1 + 17. Hook / outro: the block on its sledge, the jar pouring water on the sand in front ─────────────
function hero(c, tl, mode) {
  const scene = new THREE.Scene();
  desert(scene, { target: [1, 0.4, 0], box: 4.5 });
  const R = rig(scene, { pullers: 3 });
  const t0 = mode === "end" ? c.s(0) - 0.35 : 0;
  const keys = [
    { t: t0, p: [7.3, 1.85, 5.5], l: [0.55, 0.62, 0] },
    { t: c.e(0) + 0.3, p: [6.9, 1.75, 5.1], l: [0.65, 0.6, 0] },
  ];
  return {
    scene,
    update(t) {
      glide(keys, t, 38);
      R.pose(t, { tip: 1, flow: 1, wet: [1.5, 4.2], walk: 0.7, lean: 0.2 });
      const a = win(t, c.s(0) + 0.35, c.e(0) + 0.8, 0.25, 0.3);
      if (a < 0.003) return;
      ui.draw.push((X, tt) => {
        const p = screen(R.g.localToWorld(R.IMP.clone()));
        ring(X, p, 105, a, tt);
        arrow(X, Math.min(p.x + 290, 930), p.y + 250, Math.atan2(-1, -1.05), 190, a, "#ff2d20", 30);
      });
    },
  };
}

// ───────────── 2–3. The Great Pyramid: 23 lakh stones, each 2+ tonnes → no lorry, no crane: how? ─────────────
function pyramidScene(c) {
  const M = mats();
  const scene = new THREE.Scene();
  desert(scene, { near: true, target: [0, 0.5, 22], box: 4, sunFrom: [-1, 0.7] });
  const BZ = 22;
  const block = rbox(2.0, 1.15, 1.1, M.stone, 0.15, 0.575, BZ, scene, { bevel: 0.05 });
  block.rotation.y = 0.18;
  blob(scene, 0.15, BZ, 2.6, 1.7, 0.45);
  // A few more blocks waiting further off.
  for (const [x, z, r] of [[-7.5, 8, 0.5], [9, -4, -0.3], [-3, -14, 0.9]]) {
    rbox(2.0, 1.15, 1.1, M.stone, x, 0.575, z, scene, { bevel: 0.05, uvShift: [x, z] }).rotation.y = r;
    blob(scene, x, z, 2.6, 1.7, 0.4);
  }
  const keys = [
    { t: c.s(0) - 0.4, p: [0, 9, 50], l: [0, 17, -110] },
    { t: at(c, 0, 0.55), p: [0.3, 7.5, 46], l: [0, 16, -110] },
    { t: at(c, 0, 0.72), p: [0.9, 3.6, 37], l: [0.1, 5, -40] },
    { t: at(c, 0, 0.88), p: [1.9, 1.4, 30.6], l: [0.75, 1.35, BZ] },
    { t: c.e(1) + 0.4, p: [3.1, 1.25, 29.8], l: [0.8, 1.45, BZ] },
  ];
  return {
    scene,
    update(t) {
      glide(keys, t, 40);
      ui.label("pyr", "23 லட்சம் கல்லு", new V3(0, 22, -106), win(t, at(c, 0, 0.18), at(c, 0, 0.6), 0.25, 0.2));
      ui.label("ton", "ஒரு கல் = 2 டன்+", new V3(0.15, 1.15, BZ), win(t, at(c, 0, 0.86), c.e(0) + 0.15, 0.25, 0.2), "hot");
      ui.draw.push((X) => {
        const a1 = win(t, at(c, 1, 0.08), c.e(1) + 0.3, 0.2, 0.2), a2 = win(t, at(c, 1, 0.3), c.e(1) + 0.3, 0.2, 0.2);
        bigText(X, "லாரி", 290, 330, 92, { font: "Head", a: a1 });
        cross(X, 290, 440, 110, a1);
        bigText(X, "கிரேன்", 790, 330, 92, { font: "Head", a: a2 });
        cross(X, 790, 440, 110, a2);
        bigText(X, "?", 540, 640, 210, { fill: "#ffd23c", a: win(t, at(c, 1, 0.62), c.e(1) + 0.3, 0.25, 0.2) });
      });
    },
  };
}

// ───────────── 5–9. Pull: block on, ropes → dry sand: sinks, heap → water poured → firm, it glides ─────────────
// Two groups share this: "sled" (line 5, seen from behind the sledge, the workers' file ahead) and "pull"
// (lines 6–9, from the front side). The cues are re-indexed so index 0–4 = lines 5–9 in both: lines outside
// the group get times long past (rest) or far ahead (sled), so every state is right at the cut.
function pull(c0, mode = "rest") {
  const c = mode === "sled"
    ? { s: (i) => (i === 0 ? c0.s(0) : c0.e(0) + 50 + i), e: (i) => (i === 0 ? c0.e(0) : c0.e(0) + 50.5 + i), n: 5 }
    : { s: (i) => (i === 0 ? c0.s(0) - 30 : c0.s(i - 1)), e: (i) => (i === 0 ? c0.s(0) - 29 : c0.e(i - 1)), n: 5 };
  const scene = new THREE.Scene();
  const gr = desert(scene, { target: [2, 0.4, 0], box: 6 });
  const R = rig(scene, { pullers: 3, groundMat: gr.material });
  const tB0 = at(c, 0, 0.05), tB1 = at(c, 0, 0.2);
  const tL0 = at(c, 0, 0.27), tL1 = at(c, 0, 0.42);
  const tR0 = at(c, 0, 0.42), tR1 = at(c, 0, 0.58);
  const tC0 = at(c, 0, 0.66), tC1 = c.e(0);
  const tS0 = at(c, 1, 0.12), tS1 = at(c, 1, 0.6);
  const tH0 = at(c, 2, 0.05), tH1 = at(c, 2, 0.5);
  const tJ0 = at(c, 3, 0.04), tJ1 = at(c, 3, 0.22), tT0 = at(c, 3, 0.28), tT1 = at(c, 3, 0.48);
  const tF = at(c, 3, 0.5);
  const tFm0 = c.s(4), tFm1 = at(c, 4, 0.3);
  const tG0 = at(c, 4, 0.36), tG1 = c.e(4) + 0.4;
  const CREEP = 0.12, GO = 3.4;
  const keys = mode === "sled" ? [
    { t: c.s(0) - 0.4, p: [-4.8, 3.5, 3.3], l: [2.0, 0.5, 0] },
    { t: c.e(0) + 0.4, p: [-4.7, 3.9, 3.3], l: [3.6, 0.8, 0] },
  ] : [
    { t: c.s(1) - 0.4, p: [5.2, 1.45, 5.3], l: [1.3, 0.38, 0.1] },
    { t: at(c, 1, 0.55), p: [4.6, 1.2, 4.6], l: [1.45, 0.3, 0.15] },
    { t: at(c, 2, 0.45), p: [4.3, 0.95, 3.7], l: [1.75, 0.22, 0.1] },
    { t: at(c, 3, 0.3), p: [5.6, 1.7, 5.8], l: [1.45, 0.45, 0] },
    { t: tG0, p: [5.6, 1.8, 6.5], l: [1.25, 0.5, 0] },
  ];
  return {
    scene,
    update(t) {
      glide(keys, t, 38);
      const firm = k(t, tFm0, tFm1);
      const go = GO * k(t, tG0, tG1);
      const x = CREEP * k(t, tC0, tC1) + go;
      if (t > tG0) {
        // Line 9: the camera rides along with the gliding sledge (glide holds its last key until here).
        camera.position.set(5.6 + go, 1.8, 6.5);
        camera.lookAt(1.25 + go, 0.5, 0);
        camera.updateProjectionMatrix();
        camera.updateMatrixWorld(true);
      }
      const sink = k(t, tS0, tS1) * (1 - firm);
      const heap = k(t, tH0, tH1) * (1 - firm);
      const shake = t > tH0 && t < c.e(2) + 0.1 ? 1 : 0;
      const flow = k(t, tF, tF + 0.25);
      const w0 = 1.5 + CREEP;
      const wEnd = flow > 0.01 ? Math.max(w0 + 0.12 + 1.5 * k(t, tF + 0.1, c.e(3)), t > tG0 ? x + 2.4 : 0) : w0;
      // Workers: stand → pull together (L5) → strain, half walking in place, leaning hard (dry) → ease off while
      // the water is poured (L8) → walk on easily with the gliding sledge (L9).
      const st0 = at(c, 0, 0.6), st1 = at(c, 0, 0.72);
      let walk = k(t, st0, st1), lean = 0.22 * k(t, st0, st1);
      const dryK = k(t, c.s(1) - 0.2, c.s(1) + 0.3), pourK = k(t, c.s(3), c.s(3) + 0.5), goK = k(t, tG0 - 0.4, tG0);
      walk = lerp(lerp(lerp(walk, 0.45, dryK), 0.15, pourK), 1, goK);
      lean = lerp(lerp(lerp(lean, 0.36, dryK), 0.1, pourK), 0.17, goK);
      R.pose(t, { x, sink, block: clamp01((t - tB0) / (tB1 - tB0)), lash: k(t, tL0, tL1), rope: k(t, tR0, tR1), tip: clamp01((t - tT0) / (tT1 - tT0)), flow, wet: [w0, wEnd], heap, shake, walk, lean });
      ui.label("sled", "மர சறுக்கு வண்டி", new V3(0.9, 0.36, 0.62), win(t, c.s(0) - 0.1, at(c, 0, 0.3), 0.25, 0.2));
      ui.label("rope", "கயிறு", new V3(x + TIP.x + 1.2, 0.68, 0.62), win(t, at(c, 0, 0.56), c.e(0) + 0.2, 0.25, 0.2));
      ui.label("dry", "காஞ்ச மணல்", new V3(0.6, 0.02, 0.85), win(t, at(c, 1, 0.08), c.e(1) + 0.2, 0.25, 0.2));
      ui.label("heap", "மணல் குவியல்", new V3(2.05, 0.18, RZ), win(t, at(c, 2, 0.15), at(c, 2, 0.6), 0.25, 0.2), "hot");
      ui.label("water", "தண்ணி", new V3(R.IMP.x + x + 0.75, 0.01, 0.55), win(t, at(c, 3, 0.55), c.e(3) + 0.1, 0.25, 0.2), "cool");
      ui.label("firm", "ஈர மணல் = கெட்டி", new V3(x + 2.9, 0.01, 0.6), win(t, c.s(4) + 0.05, at(c, 4, 0.5), 0.25, 0.2), "cool");
      ui.draw.push((X) => {
        cross(X, 850, 330, 140, win(t, at(c, 2, 0.62), c.e(2) + 0.25, 0.15, 0.2));
        const da = win(t, at(c, 1, 0.12), c.e(1) + 0.2, 0.2, 0.2);
        if (da > 0.003) {
          const p = screen(new V3(1.75 + x, 0.4, RZ + 0.05));
          arrow(X, p.x + 120, p.y - 150, Math.PI / 2, 125, da, "#ffffff", 30);
        }
        tick(X, 850, 330, 130, win(t, at(c, 4, 0.55), c.e(4) + 0.4, 0.15, 0.2));
      });
    },
  };
}

// ───────────── 10. Why: water bridges between the sand grains (macro) ─────────────
function grainGeo(seed) {
  const g = new THREE.SphereGeometry(1, 22, 16);
  const p = g.attributes.position;
  const a = hash(seed, 1) * 6, b = hash(seed, 2) * 6, d = hash(seed, 3) * 6;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const f = 1 + 0.1 * Math.sin(3.1 * x + a) * Math.cos(2.7 * y + b) + 0.06 * Math.sin(5.3 * z + d) + 0.03 * Math.sin(8.1 * (x + y) + a);
    p.setXYZ(i, x * f * 1.12, y * f * 0.9, z * f);
  }
  g.computeVertexNormals();
  return g;
}
function grains(c) {
  const M = mats();
  const scene = new THREE.Scene();
  realSky(scene, { hdri: GOLD, sunFrom: [-1, 0.7], target: [0, 0.3, 0], box: 1.3, background: 0.5, exposure: 1.25 });
  ground(scene, "coast_sand_01", { tile: 0.35, color: 0xf0d4a8, fade: [3, 8] });
  // The grain pile: 6 layers of 3 rows × 11, the top layer gappy.
  const G = [];
  for (let ly = 0; ly < 6; ly++)
    for (let zz = 0; zz < 3; zz++)
      for (let i = 0; i < 11; i++) {
        const n = G.length;
        if (ly === 5 && hash(n, 9) < 0.35) continue;
        G.push({ x: (i - 5) * 0.125 + (ly % 2) * 0.0625 + (hash(n, 5) - 0.5) * 0.012, y: 0.06 + ly * 0.106, z: (zz - 1) * 0.125 + (ly % 2) * 0.03, r: 0.056 + hash(n, 3) * 0.009, v: Math.floor(hash(n, 4) * 3), n });
      }
  const COLS = [0xf6e2bc, 0xedd09e, 0xfff6e6, 0xe4c08e, 0xfaeed6, 0xdcb27e].map((h) => new THREE.Color(h));
  const vars = [0, 1, 2].map((v) => {
    const list = G.filter((g) => g.v === v);
    const im = new THREE.InstancedMesh(grainGeo(v + 1), M.grain, list.length);
    im.castShadow = im.receiveShadow = true;
    list.forEach((g, i) => im.setColorAt(i, COLS[Math.floor(hash(g.n, 6) * COLS.length)]));
    scene.add(im);
    return { im, list };
  });
  // Water bridges at each touch.
  const B = [];
  for (let i = 0; i < G.length; i++)
    for (let j = i + 1; j < G.length; j++) {
      const a = G[i], b = G[j];
      const d = Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
      if (d < 0.145) B.push({ m: new V3((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2), q: new THREE.Quaternion().setFromUnitVectors(YAX, new V3(b.x - a.x, b.y - a.y, b.z - a.z).normalize()), d, h: hash(B.length, 4) });
    }
  const lp = [];
  for (let i = 0; i <= 10; i++) {
    const y = i / 10 - 0.5;
    lp.push(new V2(0.42 + 0.58 * (2 * y) ** 2, y));
  }
  const bridges = new THREE.InstancedMesh(new THREE.LatheGeometry(lp, 20), M.bridge, B.length);
  bridges.renderOrder = 2;
  scene.add(bridges);
  const drops = dots(scene, 14, M.drop, 1, 14);
  drops.castShadow = false;
  // A runner (the sledge's wooden foot) slides over the top at the end.
  const TOPY = 0.06 + 5 * 0.106 + 0.062;
  const runner = rbox(1.0, 0.09, 0.42, M.wood, 0, TOPY + 0.05, 0.02, scene, { bevel: 0.015 });
  // A front-row bridge near the middle (for the label).
  let lab = B[0].m;
  for (const b of B) if (b.m.z > 0.12 && Math.abs(b.m.x - 0.03) + Math.abs(b.m.y - 0.38) < Math.abs(lab.x - 0.03) + Math.abs(lab.y - 0.38) + (lab.z > 0.12 ? 0 : 9)) lab = b.m;
  const tD0 = at(c, 0, 0.16), tD1 = at(c, 0, 0.36), tB0 = at(c, 0, 0.42), tB1 = at(c, 0, 0.7), tRun = at(c, 0, 0.76);
  const keys = [
    { t: c.s(0) - 0.4, p: [0.6, 0.78, 2.5], l: [0, 0.36, 0] },
    { t: at(c, 0, 0.55), p: [0.3, 0.6, 1.85], l: [0.02, 0.38, 0] },
    { t: c.e(0) + 0.5, p: [-0.35, 0.72, 2.1], l: [0, 0.42, 0] },
  ];
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), sc = new V3(), ps = new V3();
  return {
    scene,
    update(t) {
      glide(keys, t, 34);
      const lock = k(t, tB0, tB1);
      for (const { im, list } of vars) {
        list.forEach((g, i) => {
          const j = (1 - lock) * 0.011;
          e.set(g.n + (1 - lock) * 0.4 * Math.sin(t * 5 + g.n), g.n * 1.7, g.n * 0.3 + (1 - lock) * 0.4 * Math.cos(t * 4 + g.n));
          q.setFromEuler(e);
          ps.set(g.x + Math.sin(t * 9 + g.n) * j, g.y + Math.abs(Math.cos(t * 8 + g.n * 1.7)) * j, g.z);
          im.setMatrixAt(i, m4.compose(ps, q, sc.setScalar(g.r)));
        });
        im.instanceMatrix.needsUpdate = true;
      }
      B.forEach((b, i) => {
        const f = clamp01((lock - b.h * 0.5) * 2);
        const s = f < 0.01 ? 0.0001 : 0.036 * f;
        bridges.setMatrixAt(i, m4.compose(b.m, b.q, sc.set(s, f < 0.01 ? 0.0001 : b.d * 0.55, s)));
      });
      bridges.instanceMatrix.needsUpdate = true;
      for (let i = 0; i < 14; i++) {
        const st = tD0 + hash(i, 11) * (tD1 - tD0);
        const u = clamp01((t - st) / 0.3);
        if (u <= 0 || u >= 1) setDot(drops, i, 0, -99, 0, 0.0001);
        else setDot(drops, i, -0.3 + hash(i, 12) * 0.6, 0.9 - u * 0.26, 0.05 + hash(i, 13) * 0.12, 0.011, 0.015, 0.011);
      }
      drops.instanceMatrix.needsUpdate = true;
      const run = k(t, tRun, c.e(0) + 0.5);
      runner.visible = run > 0.001;
      runner.position.x = -1.5 + run * 1.5;
      ui.label("loose", "காஞ்சது: உருளும்", new V3(-0.1, 0.5, 0.17), win(t, c.s(0), at(c, 0, 0.36), 0.25, 0.2), "hot");
      ui.label("bridge", "தண்ணி பாலம்", lab, win(t, at(c, 0, 0.6), c.e(0) + 0.3, 0.25, 0.2), "cool");
      ui.draw.push((X) => tick(X, 540, 400, 120, win(t, at(c, 0, 0.84), c.e(0) + 0.4, 0.15, 0.2)));
    },
  };
}

// ───────────── 12. The right amount of water halves the pulling force: a dial, 8 ropes → 4 ─────────────
function force(c) {
  const scene = new THREE.Scene();
  desert(scene, { target: [2, 0.4, 0], box: 6.5 });
  const R = rig(scene, { pullers: 4 });
  const tN0 = at(c, 0, 0.28), tN1 = at(c, 0, 0.7);
  const tG0 = at(c, 0, 0.45), tG1 = c.e(0) + 0.4;
  const keys = [
    { t: c.s(0) - 0.4, p: [-5.2, 4.6, 3.4], l: [3.6, 0.8, 0] },
    { t: c.e(0) + 0.4, p: [-4.4, 4.5, 3.4], l: [4.4, 0.8, 0] },
  ];
  return {
    scene,
    update(t) {
      glide(keys, t, 38);
      const x = 1.3 * k(t, tG0, tG1);
      R.pose(t, {
        x, tip: 1, flow: 1, wet: [-2.4, x + 5.4], walk: lerp(0.5, 1, k(t, tG0 - 0.3, tG0)), lean: lerp(0.28, 0.16, k(t, tN0, tN1)),
        slack: (p) => (p.j >= 2 ? k(t, tN0 + 0.07 * (p.j - 2) + (p.side > 0 ? 0.05 : 0), tN0 + 0.4 + 0.07 * (p.j - 2) + (p.side > 0 ? 0.05 : 0)) : 0),
      });
      const v = 100 - 50 * k(t, tN0, tN1);
      const da = win(t, c.s(0) - 0.1, c.e(0) + 0.4, 0.25, 0.2);
      ui.draw.push((X) => {
        bigText(X, "இழுக்குற சக்தி", 540, 200, 60, { font: "Head", a: da });
        dial(X, 540, 400, 150, v, `${Math.round(v)}%`, da);
        tick(X, 860, 360, 100, win(t, at(c, 0, 0.74), c.e(0) + 0.4, 0.15, 0.2));
      });
      ui.label("wet", "சரியான ஈரம்", new V3(x + 3.2, 0.01, 0.75), win(t, c.s(0), at(c, 0, 0.5), 0.25, 0.2), "cool");
      ui.label("half", "சக்தி பாதி!", new V3(x + 3.2, 0.01, 0.75), win(t, at(c, 0, 0.7), c.e(0) + 0.4, 0.2, 0.2), "good");
    },
  };
}

/** Thumbnail: the hook (block on the sledge, the jar pouring water on the sand in front). */
export const THUMB = {
  at: 1.6,
  y: 130,
  shift: 0.23,
  lines: [
    { text: "பிரமிடு கட்டும்போது", kind: "ink", size: 96 },
    { text: "ஏன் மணல்ல <em>தண்ணி?</em>", kind: "banner", size: 104 },
    { text: "இழுக்க <em>பாதி சக்தி போதும்!</em>", kind: "banner", size: 70, y: 0, color: "#0b1d4a", stroke: "#030a1f", tilt: 0.025 },
  ],
};

export const GROUP = { dry: "pull", water: "pull" };

export const SCENES = {
  hook: (c, tl) => hero(c, tl, "start"),
  outro: (c, tl) => hero(c, tl, "end"),
  pyramid: pyramidScene,
  pull: (c) => pull(c, "rest"),
  sled: (c) => pull(c, "sled"),
  dry: (c) => pull(c, "rest"),
  water: (c) => pull(c, "rest"),
  grains,
  lab: force,
};
