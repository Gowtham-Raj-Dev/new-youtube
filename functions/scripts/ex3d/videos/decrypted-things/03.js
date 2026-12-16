/**
 * Decrypted Things 03 "Pressure Cooker Whistle": why a cooker whistles, told as a build-it story.
 * An open pot (water stuck at 100 °C, steam escapes, slow) → close the lid with a rubber gasket
 * (pressure climbs, ~120 °C, fast rice) → the pressure keeps climbing, the lid bulges → a vent pipe
 * (now everything leaks) → a heavy weight on the pipe (lifts only at the right pressure: puff = whistle)
 * → backups when the pipe is blocked: the safety-valve plug melts, the gasket pushes out of a lid window
 * → "every whistle = pressure full, letting a little out" → loops back to the hook.
 *
 * Sets: one toy kitchen (blue tile wall, counter, gas stove) with an aluminium cooker. Diagram scenes use
 * the cooker cut in half (orange cut faces) with a thermometer and a lid gauge; the real-looking scenes
 * (hook, valve, gasket, reveal, outro) use the whole cooker.
 * Scenes: hook (= outro), open, lid, bulge, vent, weight, valve, gasket, reveal.
 */
import { THREE, V3, ui, camera, W, H, clamp01, ease, lerp, k, win, fract, hash, lights, box, shell, lathe, band, caps, BACK, sprites, setSprite, dots, setDot, glide } from "/core.js";
import { cross, tick, arrow, sparkles, nameTag } from "/kit/icons.js";

// ───────────── helpers (kept in this file) ─────────────
/** A time `f` (0-1) of the way through the group's i-th line. */
const at = (c, i, f) => c.s(i) + (c.e(i) - c.s(i)) * f;
/** A world point → 2D frame pixels (call after the camera is set). */
const screen = (v) => {
  const p = v.clone().project(camera);
  return { x: ((p.x + 1) / 2) * W, y: ((1 - p.y) / 2) * H };
};
const std = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.55, metalness: 0, ...o });
const V2 = THREE.Vector2;

// ───────────── dimensions (metres, toy scale) ─────────────
const Y0 = 0.24; // pot base (world y), sitting on the stove grate
const POT_H = 0.66; // pot height
const LID0 = 0.675; // lid base (pot local)
const WATER = 0.33; // water level (pot local)
const PIPE_TOP = 0.2; // vent pipe top (lid local)
const VALVE = [-0.27, -0.12]; // safety valve x, z on the lid
const GAUGE = [0.27, -0.1]; // diagram gauge x, z on the lid
const WIN_A = 0.55; // gasket window: angle round the lid rim, from +z towards +x
const LID_W = Y0 + LID0; // lid base (world)
/** Lid top height (lid local) at radius r: a low dome. */
function domeY(r) {
  if (r <= 0.25) return 0.105 - 0.005 * (r / 0.25);
  if (r <= 0.45) return 0.1 - (0.025 * (r - 0.25)) / 0.2;
  return 0.075 - (0.025 * (r - 0.45)) / 0.085;
}
const VALVE_Y = domeY(Math.hypot(VALVE[0], VALVE[1]));
const GAUGE_Y = domeY(Math.hypot(GAUGE[0], GAUGE[1]));
// Key world points.
const W_SINK = 0.075; // the whistle's skirt slips down over the pipe by this much (it hides the pipe)
const P_WEIGHT = new V3(0, LID_W + PIPE_TOP + 0.005, 0); // the weight's middle
const P_PIPE = new V3(0, LID_W + PIPE_TOP, 0); // the pipe's mouth
const P_FOOT = new V3(0, LID_W + PIPE_TOP - W_SINK + 0.01, 0); // under the whistle's skirt, where the puff escapes
const P_VALVE = new V3(VALVE[0], LID_W + VALVE_Y + 0.075, VALVE[1]); // top of the valve plug
const P_GAUGE = new V3(GAUGE[0], LID_W + GAUGE_Y + 0.36 + 0.13, GAUGE[1]); // top of the gauge dial
const P_WIN = new V3(Math.sin(WIN_A) * 0.545, LID_W + 0.025, Math.cos(WIN_A) * 0.545); // the lid window
const P_GASKET = new V3(0.5, Y0 + POT_H + 0.008, 0.0); // the gasket, on the cut face

// ───────────── textures + materials (made once) ─────────────
function canvasTex(size, draw, repeat = null) {
  const c = document.createElement("canvas");
  c.width = c.height = size;
  draw(c.getContext("2d"), size);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  if (repeat) {
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(...repeat);
  }
  return t;
}
/** Kitchen wall tiles: sky-blue squares with pale grout, 4 × 4 per metre. */
const tileTex = () =>
  canvasTex(
    512,
    (g, s) => {
      g.fillStyle = "#e6f5ff";
      g.fillRect(0, 0, s, s);
      const n = 4, w = s / n;
      for (let i = 0; i < n; i++)
        for (let j = 0; j < n; j++) {
          const v = Math.round((hash(i * 7 + j, 3) - 0.5) * 14);
          g.fillStyle = `rgb(${118 + v},${196 + v},${238 + Math.min(0, v)})`;
          g.fillRect(i * w + 5, j * w + 5, w - 10, w - 10);
          g.fillStyle = "rgba(255,255,255,.22)";
          g.fillRect(i * w + 12, j * w + 12, w * 0.35, 8);
        }
    },
    [14, 7],
  );
/** The diagram gauge face: ticks, a green "right pressure" band and a red "danger" band. */
const gaugeTex = () =>
  canvasTex(256, (g) => {
    const cx = 128, cy = 128, R = 122;
    g.fillStyle = "#ffffff";
    g.beginPath();
    g.arc(cx, cy, R, 0, 7);
    g.fill();
    const ang = (v) => ((225 - 270 * v) * Math.PI) / 180;
    const zone = (v0, v1, col) => {
      g.strokeStyle = col;
      g.lineWidth = 24;
      g.beginPath();
      g.arc(cx, cy, R - 30, -ang(v0), -ang(v1));
      g.stroke();
    };
    zone(0.5, 0.75, "#22b04b");
    zone(0.8, 1.0, "#e5262b");
    g.strokeStyle = "#14213d";
    for (let i = 0; i <= 10; i++) {
      const a = ang(i / 10), r1 = R - 6, r0 = R - (i % 5 === 0 ? 44 : 26);
      g.lineWidth = i % 5 === 0 ? 7 : 4;
      g.beginPath();
      g.moveTo(cx + Math.cos(a) * r0, cy - Math.sin(a) * r0);
      g.lineTo(cx + Math.cos(a) * r1, cy - Math.sin(a) * r1);
      g.stroke();
    }
  });

/** Spun aluminium: fine lathe rings (constant v on a lathe = rings round the pot), soft light/dark bands. */
const brushedTex = (base = 214, seed = 1) =>
  canvasTex(512, (g, s) => {
    g.fillStyle = `rgb(${base},${base + 4},${base + 10})`;
    g.fillRect(0, 0, s, s);
    for (let y = 0; y < s; y++) {
      const v = (hash(y, seed) - 0.5) * 2;
      g.fillStyle = v > 0 ? `rgba(255,255,255,${(v * 0.16).toFixed(3)})` : `rgba(60,70,90,${(-v * 0.07).toFixed(3)})`;
      g.fillRect(0, y, s, 1);
    }
  });
/** Light granite counter: warm beige with dark and white specks. */
const graniteTex = () =>
  canvasTex(
    512,
    (g, s) => {
      g.fillStyle = "#e9c58f";
      g.fillRect(0, 0, s, s);
      for (let i = 0; i < 2600; i++) {
        const x = hash(i, 41) * s, y = hash(i, 42) * s, r = 1 + hash(i, 43) * 3.2, q = hash(i, 44);
        g.fillStyle = q < 0.45 ? "rgba(120,78,40,.55)" : q < 0.7 ? "rgba(40,30,24,.6)" : q < 0.88 ? "rgba(255,248,235,.8)" : "rgba(200,120,60,.5)";
        g.beginPath();
        g.arc(x, y, r, 0, 7);
        g.fill();
      }
    },
    [6, 1],
  );

/** A dense, lumpy steam puff (white core, a faint blue-grey underside for volume) so jets read on light sets. */
const steamTex = () =>
  canvasTex(128, (g, s) => {
    const blob = (x, y, r, a) => {
      const gr = g.createRadialGradient(x, y, 0, x, y, r);
      gr.addColorStop(0, `rgba(255,255,255,${a})`);
      gr.addColorStop(0.55, `rgba(250,252,255,${a * 0.8})`);
      gr.addColorStop(1, "rgba(255,255,255,0)");
      g.fillStyle = gr;
      g.beginPath();
      g.arc(x, y, r, 0, 7);
      g.fill();
    };
    blob(64, 64, 60, 0.75);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      blob(64 + Math.cos(a) * 22, 64 + Math.sin(a) * 22, 30, 0.6);
    }
    g.globalCompositeOperation = "source-atop";
    const sh = g.createLinearGradient(0, 30, 0, 128);
    sh.addColorStop(0, "rgba(150,165,190,0)");
    sh.addColorStop(1, "rgba(150,165,190,.55)");
    g.fillStyle = sh;
    g.fillRect(0, 0, s, s);
  });

let MAT = null;
function mats() {
  if (MAT) return MAT;
  MAT = {
    body: std(0xffffff, { roughness: 0.3, metalness: 0.42, map: brushedTex(206, 1) }),
    lid: std(0xffffff, { roughness: 0.26, metalness: 0.42, map: brushedTex(222, 2) }),
    bakelite: std(0x1a1c21, { roughness: 0.32 }),
    inside: std(0x97a3b4, { roughness: 0.5, side: THREE.DoubleSide }),
    cut: std(0xff9a3c, { roughness: 0.6, side: THREE.DoubleSide }),
    handle: std(0x24272e, { roughness: 0.5 }),
    weight: std(0x1b2233, { roughness: 0.3 }),
    steel: std(0xc4ccd6, { roughness: 0.24, metalness: 0.55 }),
    yellow: std(0xffd23c, { roughness: 0.4 }),
    gasket: std(0x2a2c31, { roughness: 0.55 }),
    bore: new THREE.MeshBasicMaterial({ color: 0x141922 }),
    water: std(0x3fa9f5, { roughness: 0.1, transparent: true, opacity: 0.5, depthWrite: false, side: THREE.DoubleSide }),
    rice: std(0xfffaf0, { roughness: 0.6 }),
    bubble: std(0xffffff, { roughness: 0.1, transparent: true, opacity: 0.8 }),
    red: std(0xe5262b, { roughness: 0.4 }),
    glass: std(0xffffff, { roughness: 0.05, transparent: true, opacity: 0.4, depthWrite: false }),
    tickM: std(0x14213d),
    stove: std(0x2f3542, { roughness: 0.6 }),
    stoveTop: std(0xc3c9d2, { roughness: 0.3, metalness: 0.3 }),
    grate: std(0x1b1e24, { roughness: 0.7 }),
    brass: std(0xc9962e, { roughness: 0.4, metalness: 0.3 }),
    flame: new THREE.MeshBasicMaterial({ color: 0x2f7dff }),
    flameIn: new THREE.MeshBasicMaterial({ color: 0x9fe3ff }),
    counter: std(0xffffff, { roughness: 0.4, map: graniteTex() }),
    cabinet: std(0x2a5d9f, { roughness: 0.7 }),
    wall: std(0xffffff, { roughness: 0.5, map: tileTex() }),
    gaugeFace: new THREE.MeshBasicMaterial({ map: gaugeTex() }),
    steamMap: steamTex(),
  };
  return MAT;
}
function mesh(g, m, shadow = true) {
  const o = new THREE.Mesh(g, m);
  o.castShadow = o.receiveShadow = shadow;
  return o;
}

// ───────────── the kitchen: tile wall, counter, gas stove ─────────────
function kitchen(scene) {
  const M = mats();
  scene.background = new THREE.Color(0xcfeaff);
  lights(scene, { sun: [-1.6, 3.4, 2.6], target: [0, 0.7, 0], color: 0xffffff, power: 2.0, hemi: [0xffffff, 0x8a93a6, 0.8], box: 1.8, env: 0.5 });
  const wall = mesh(new THREE.PlaneGeometry(14, 7), M.wall);
  wall.position.set(0, 2.2, -1.25);
  scene.add(wall);
  box(14, 0.06, 1.9, M.counter, 0, -0.03, -0.3, scene);
  box(14, 1.4, 1.8, M.cabinet, 0, -0.76, -0.33, scene);
  // Stove body, steel top, knobs.
  box(1.5, 0.1, 0.85, M.stove, 0, 0.05, 0.02, scene);
  box(1.5, 0.012, 0.85, M.stoveTop, 0, 0.106, 0.02, scene);
  for (const x of [-0.55, 0.55]) {
    const kn = mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.04, 20), M.grate);
    kn.rotation.x = Math.PI / 2;
    kn.position.set(x, 0.05, 0.46);
    scene.add(kn);
  }
  // Burner, cap, grate arms and legs (the pot sits on the arms at Y0).
  const burner = mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.03, 40), M.grate);
  burner.position.y = 0.125;
  scene.add(burner);
  const capB = mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.025, 32), M.brass);
  capB.position.y = 0.15;
  scene.add(capB);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    const arm = box(0.26, 0.022, 0.03, M.grate, Math.cos(a) * 0.3, Y0 - 0.011, Math.sin(a) * 0.3, scene);
    arm.rotation.y = -a;
    box(0.03, Y0 - 0.11, 0.03, M.grate, Math.cos(a) * 0.42, (Y0 + 0.11) / 2, Math.sin(a) * 0.42, scene);
  }
  // Blue flames round the burner.
  const flames = [];
  for (let i = 0; i < 18; i++) {
    const a = (i / 18) * Math.PI * 2;
    const f = new THREE.Group();
    const o = mesh(new THREE.ConeGeometry(0.024, 0.08, 10), M.flame, false);
    const n = mesh(new THREE.ConeGeometry(0.012, 0.045, 8), M.flameIn, false);
    o.position.y = 0.04;
    n.position.y = 0.025;
    f.add(o, n);
    f.position.set(Math.cos(a) * 0.15, 0.14, Math.sin(a) * 0.15);
    f.rotation.z = Math.cos(a) * -0.35;
    f.rotation.x = Math.sin(a) * 0.35;
    scene.add(f);
    flames.push(f);
  }
  return {
    /** Flames on (0-1), flickering. */
    flames(t, on) {
      flames.forEach((f, i) => {
        f.visible = on > 0.01;
        f.scale.set(1, Math.max(0.001, on * (0.8 + 0.25 * Math.sin(t * 23 + i * 1.7))), 1);
      });
    },
  };
}

// ───────────── the cooker ─────────────
/**
 * An aluminium pressure cooker on the stove. `cut`: the front half is cut away (orange cut faces) so we
 * see the water, rice, steam and thermometer inside. Parts can be shown or hidden (lid, pipe, weight …).
 */
function cooker(scene, { cut = false, gauge = false, thermo = false, window: hasWin = false } = {}) {
  const M = mats();
  const range = cut ? BACK : [0, Math.PI * 2];
  const g = new THREE.Group();
  g.position.y = Y0;
  scene.add(g);
  // Body: a lathe shell, a darker liner inside, handles.
  const sh = shell([[0, 0], [0.44, 0], [0.5, 0.05], [0.5, 0.6], [0.5, POT_H]], 0.022);
  g.add(lathe(sh.section, M.body, range));
  const lin = sh.inner.map((p) => new V2(Math.max(0.0005, p.x - 0.002), p.y + 0.002));
  g.add(mesh(new THREE.LatheGeometry(lin, 72, range[0], range[1]), M.inside, false));
  if (cut) g.add(caps(sh.section, M.cut));
  // Long bakelite handle on a steel bracket, a short helper handle opposite (rounded grips).
  const grip = (r, len, x, y) => {
    const o = mesh(new THREE.CapsuleGeometry(r, len, 6, 20), M.bakelite);
    o.rotation.z = Math.PI / 2;
    o.position.set(x, y, 0);
    return o;
  };
  g.add(grip(0.03, 0.27, -0.72, 0.6));
  g.add(box(0.07, 0.075, 0.07, M.steel, -0.535, 0.6, 0));
  g.add(grip(0.026, 0.07, 0.58, 0.52));
  g.add(box(0.04, 0.06, 0.06, M.steel, 0.515, 0.52, 0));
  // Rolled steel rim at the mouth and a darker base band (a real cooker's shape cues).
  const lip = mesh(new THREE.TorusGeometry(0.5, 0.011, 10, 96, cut ? Math.PI : Math.PI * 2), M.steel, false);
  lip.rotation.x = -Math.PI / 2;
  lip.position.y = POT_H - 0.004;
  g.add(lip);
  // Water, rice, bubbles (only seen in the cut view).
  const parts = { group: g };
  if (cut) {
    const prof = band(sh.inner, 0, WATER);
    const water = lathe(prof, M.water, range, 48);
    water.castShadow = water.receiveShadow = false;
    const wc = caps(prof, M.water);
    g.add(water, wc);
    parts.water = [water, wc];
    const rice = dots(scene, 60, M.rice, 0.016, 8);
    rice.castShadow = false;
    g.add(rice);
    const rot = [];
    for (let i = 0; i < 60; i++) rot.push(new THREE.Euler(hash(i, 4) * 3, hash(i, 5) * 3, hash(i, 6) * 3));
    parts.rice = (t, boil = 0, swell = 0, show = 1) => {
      for (let i = 0; i < 60; i++) {
        if (show < 0.01) {
          setDot(rice, i, 0, -99, 0, 0.0001);
          continue;
        }
        const ph = Math.PI / 2 + 0.12 + hash(i, 1) * (Math.PI - 0.24);
        const r = Math.sqrt(hash(i, 2)) * 0.42;
        const x = Math.sin(ph) * r, z = Math.min(-0.03, Math.cos(ph) * r);
        const y = 0.04 + hash(i, 3) * 0.07 + boil * 0.07 * (0.5 + 0.5 * Math.sin(t * 3.1 + i * 1.3));
        const s = (1 + swell * 0.35) * show;
        setDot(rice, i, x, y, z, s, s * 0.42 * (1 + swell * 0.5), s * 0.42 * (1 + swell * 0.5), rot[i]);
      }
      rice.instanceMatrix.needsUpdate = true;
    };
    const bub = dots(scene, 22, M.bubble, 0.012, 8);
    bub.castShadow = false;
    g.add(bub);
    parts.bubbles = (t, amt) => {
      for (let i = 0; i < 22; i++) {
        if (hash(i, 9) > amt) {
          setDot(bub, i, 0, -99, 0, 0.0001);
          continue;
        }
        const u = fract(t * 0.8 + hash(i, 10));
        const ph = Math.PI / 2 + 0.2 + hash(i, 11) * (Math.PI - 0.4);
        const r = 0.08 + hash(i, 12) * 0.34;
        setDot(bub, i, Math.sin(ph) * r + Math.sin(t * 4 + i) * 0.01, 0.05 + u * (WATER - 0.07), Math.min(-0.03, Math.cos(ph) * r), 0.6 + u * 0.8);
      }
      bub.instanceMatrix.needsUpdate = true;
    };
    // Steam trapped above the water (world sprites).
    const st = sprites(scene, 16, { color: 0xffffff });
    parts.steamIn = (t, amt) => {
      st.forEach((s, i) => {
        const x = lerp(-0.4, 0.4, fract(hash(i, 21) + Math.sin(t * 0.6 + i) * 0.05));
        const y = Y0 + lerp(WATER + 0.06, LID0 - 0.06, fract(hash(i, 22) + Math.cos(t * 0.5 + i) * 0.08));
        const z = lerp(-0.36, -0.08, hash(i, 23));
        setSprite(s, x, y, z, 0.15 + 0.06 * hash(i, 24), 0.8 * clamp01(amt * 16 - i));
      });
    };
    // Steam rising out of an open pot.
    const so = sprites(scene, 14, { color: 0xffffff, map: mats().steamMap });
    parts.steamOut = (t, amt) => {
      so.forEach((s, i) => {
        const u = fract(t * 0.32 + hash(i, 31));
        const x = (hash(i, 32) - 0.5) * 0.6 + Math.sin(t * 0.8 + i) * 0.05 + u * 0.35 * (hash(i, 33) - 0.4);
        setSprite(s, x, Y0 + WATER + 0.05 + u * 1.2, -0.12 + (hash(i, 34) - 0.5) * 0.25, 0.09 + u * 0.28, amt * 0.75 * Math.sin(u * Math.PI));
      });
    };
  }
  // Thermometer standing in the water (cut view).
  if (thermo) {
    const th = new THREE.Group();
    th.position.set(-0.3, 0.035, -0.2);
    const tube = mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.52, 16), M.glass, false);
    tube.position.y = 0.27;
    const bulb = mesh(new THREE.SphereGeometry(0.032, 20, 14), M.red, false);
    const col = mesh(new THREE.CylinderGeometry(0.0095, 0.0095, 1, 10), M.red, false);
    th.add(tube, bulb, col);
    for (let i = 0; i < 7; i++) th.add(box(0.026, 0.005, 0.005, M.tickM, 0.026, 0.1 + i * 0.065, 0.0));
    g.add(th);
    parts.thermo = th;
    /** Column height for a temperature (°C): 30 → low, 120 → near the top. */
    parts.setTemp = (T) => {
      const h = 0.05 + (clamp01((T - 20) / 105)) * 0.43;
      col.scale.y = h;
      col.position.y = 0.01 + h / 2;
    };
    parts.setTemp(30);
  }
  // Rubber gasket on the rim.
  const gasket = mesh(new THREE.TorusGeometry(0.5, 0.017, 12, 96, cut ? Math.PI : Math.PI * 2), M.gasket, false);
  gasket.rotation.x = -Math.PI / 2;
  gasket.position.y = POT_H + 0.008;
  g.add(gasket);
  parts.gasket = gasket;
  // The lid (a low dome), its handle, the pipe, the weight, the safety valve, an optional gauge.
  const lidG = new THREE.Group();
  lidG.position.y = LID0;
  g.add(lidG);
  parts.lidG = lidG;
  const L = [[0.0005, 0], [0.535, 0], [0.54, 0.05], [0.45, 0.075], [0.25, 0.1], [0.0005, 0.105]].map(([x, y]) => new V2(x, y));
  const lidMesh = lathe(L, M.lid, range);
  if (cut) lidMesh.add(caps(L, M.cut));
  lidG.add(lidMesh);
  parts.lidMesh = lidMesh;
  {
    const lg = mesh(new THREE.CapsuleGeometry(0.026, 0.27, 6, 20), M.bakelite);
    lg.rotation.z = Math.PI / 2;
    lg.position.set(-0.735, 0.03, 0);
    lidG.add(lg, box(0.08, 0.045, 0.07, M.steel, -0.565, 0.035, 0));
    // A riveted steel boss in the lid's centre, round the pipe.
    const boss = mesh(new THREE.CylinderGeometry(0.075, 0.085, 0.018, 40, 1, false, cut ? Math.PI / 2 : 0, cut ? Math.PI : Math.PI * 2), M.steel);
    boss.position.y = 0.105;
    lidG.add(boss);
  }
  // Vent pipe (half in the cut view, with its dark bore down through the lid).
  const pipeG = new THREE.Group();
  pipeG.position.y = 0.09;
  lidG.add(pipeG);
  const PH = PIPE_TOP - 0.09;
  if (cut) {
    const p = mesh(new THREE.CylinderGeometry(0.026, 0.026, PH, 24, 1, false, Math.PI / 2, Math.PI), M.steel, false);
    p.position.y = PH / 2;
    pipeG.add(p, box(0.052, PH, 0.002, M.cut, 0, PH / 2, 0.001), box(0.018, PH + 0.001, 0.003, M.bore, 0, PH / 2, 0.0025));
    parts.channel = box(0.018, 0.1, 0.003, M.bore, 0, 0.05, 0.0025);
    lidG.add(parts.channel);
  } else {
    const p = mesh(new THREE.CylinderGeometry(0.026, 0.026, PH, 24), M.steel, false);
    p.position.y = PH / 2;
    const hole = mesh(new THREE.CircleGeometry(0.012, 20), M.bore, false);
    hole.rotation.x = -Math.PI / 2;
    hole.position.y = PH + 0.001;
    pipeG.add(p, hole);
  }
  parts.pipeG = pipeG;
  // The weight (whistle): steel foot, navy body with a yellow band, round knob.
  const wG = new THREE.Group();
  wG.position.y = PIPE_TOP - W_SINK;
  // A real whistle: a heavy turned-steel skirt, a black bakelite cap with grip ribs, a rounded knob.
  const wProf = [[0.0005, 0], [0.066, 0], [0.071, 0.006], [0.071, 0.03], [0.06, 0.04], [0.0005, 0.04]].map(([x, y]) => new V2(x, y));
  const foot = lathe(wProf, M.steel, [0, Math.PI * 2], 40);
  const capProf = [[0.0005, 0.04], [0.056, 0.04], [0.058, 0.05], [0.05, 0.115], [0.034, 0.13], [0.0005, 0.13]].map(([x, y]) => new V2(x, y));
  const wBody = lathe(capProf, M.weight, [0, Math.PI * 2], 40);
  const band1 = mesh(new THREE.TorusGeometry(0.057, 0.0045, 8, 40), M.steel, false);
  band1.rotation.x = Math.PI / 2;
  band1.position.y = 0.047;
  const knob = mesh(new THREE.SphereGeometry(0.032, 20, 14), M.weight);
  knob.position.y = 0.142;
  knob.scale.y = 0.8;
  wG.add(foot, wBody, band1, knob);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const rib = box(0.008, 0.05, 0.012, M.weight, Math.sin(a) * 0.053, 0.082, Math.cos(a) * 0.053);
    rib.rotation.y = a;
    rib.castShadow = false;
    wG.add(rib);
  }
  lidG.add(wG);
  parts.wG = wG;
  // Safety valve: a steel housing with a yellow low-melting plug on top.
  const vG = new THREE.Group();
  vG.position.set(VALVE[0], VALVE_Y - 0.005, VALVE[1]);
  const hous = mesh(new THREE.CylinderGeometry(0.038, 0.046, 0.05, 24), M.steel);
  hous.position.y = 0.025;
  const plugM = std(0xf2b705, { roughness: 0.35 });
  const plug = mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.03, 24), plugM, false);
  plug.position.y = 0.065;
  vG.add(hous, plug);
  lidG.add(vG);
  Object.assign(parts, { vG, plug, plugM });
  /** Melt the plug: m 0 → 1 (yellow → red, then it slumps flat). */
  parts.melt = (heat, m) => {
    plugM.color.setRGB(lerp(0.95, 0.92, heat), lerp(0.72, 0.16, heat), lerp(0.02, 0.1, heat));
    const sy = 1 - 0.8 * m;
    plug.scale.set(1 + 0.35 * m, sy, 1 + 0.35 * m);
    plug.position.y = 0.05 + 0.015 * sy;
  };
  // Gasket window in the lid rim + the gasket bulging out of it (whole cooker only).
  if (hasWin) {
    // A steel frame round a dark slot, standing proud of the rim so it reads on screen.
    const fr = box(0.13, 0.042, 0.02, M.steel, Math.sin(WIN_A) * 0.542, 0.025, Math.cos(WIN_A) * 0.542);
    fr.castShadow = false;
    fr.rotation.y = WIN_A;
    const wn = box(0.1, 0.022, 0.02, M.bore, Math.sin(WIN_A) * 0.546, 0.025, Math.cos(WIN_A) * 0.546);
    wn.castShadow = false;
    wn.rotation.y = WIN_A;
    lidG.add(fr, wn);
    const blob = mesh(new THREE.SphereGeometry(0.05, 24, 16), M.gasket, false);
    blob.rotation.y = WIN_A;
    lidG.add(blob);
    parts.bulgeGasket = (s) => {
      blob.visible = s > 0.01;
      const r = 0.548 + s * 0.03;
      blob.position.set(Math.sin(WIN_A) * r, 0.025, Math.cos(WIN_A) * r);
      blob.scale.set(1.0, 0.42, Math.max(0.01, s * 1.1));
    };
    parts.bulgeGasket(0);
  }
  // Diagram gauge on a stalk.
  if (gauge) {
    const gG = new THREE.Group();
    gG.position.set(GAUGE[0], GAUGE_Y - 0.01, GAUGE[1]);
    const stalk = mesh(new THREE.CylinderGeometry(0.013, 0.013, 0.26, 12), M.weight);
    stalk.position.y = 0.13;
    const dial = new THREE.Group();
    dial.position.y = 0.36;
    const hs = mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.04, 48), M.weight);
    hs.rotation.x = Math.PI / 2;
    const face = mesh(new THREE.CircleGeometry(0.112, 48), M.gaugeFace, false);
    face.position.z = 0.0205;
    const rim = mesh(new THREE.TorusGeometry(0.12, 0.011, 10, 48), M.yellow, false);
    rim.position.z = 0.02;
    const needle = new THREE.Group();
    needle.position.z = 0.026;
    const nd = mesh(new THREE.BoxGeometry(0.095, 0.012, 0.004), M.red, false);
    nd.position.x = 0.035;
    const hub = mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.01, 16), M.weight, false);
    hub.rotation.x = Math.PI / 2;
    needle.add(nd, hub);
    dial.add(hs, face, rim, needle);
    gG.add(stalk, dial);
    lidG.add(gG);
    parts.gauge = gG;
    parts.setGauge = (v) => (needle.rotation.z = ((225 - 270 * clamp01(v)) * Math.PI) / 180);
    parts.setGauge(0);
  }
  /** The weight sitting on the pipe, lifted by `lift` (0-1), rocking a little. */
  parts.lift = (t, lift) => {
    wG.position.y = PIPE_TOP - W_SINK + lift * 0.05;
    wG.rotation.z = lift * 0.1 * Math.sin(t * 38);
  };
  return parts;
}

// ───────────── steam + whistle helpers ─────────────
/** A steady jet of steam from `o` along `dir` (rising as it goes). */
function jet(pool, t, o, dir, amt, { rate = 1.5, len = 0.55, size = 0.05, grow = 0.2, spread = 0.07, seed = 1 } = {}) {
  pool.forEach((s, i) => {
    const u = fract(t * rate + hash(i, seed));
    const sx = (hash(i, seed + 1) - 0.5) * spread * (0.3 + u);
    const sz = (hash(i, seed + 2) - 0.5) * spread * (0.3 + u);
    setSprite(s, o.x + dir.x * u * len + sx, o.y + dir.y * u * len + u * u * len * 0.35, o.z + dir.z * u * len + sz, size + u * grow, amt * 0.9 * Math.pow(Math.sin(u * Math.PI), 0.6));
  });
}
/** One puff of steam bursting out round the weight's foot, `age` s old. */
function puff(pool, age, o, seed = 1) {
  pool.forEach((s, i) => {
    if (age < 0 || age > 1.3) return setSprite(s, 0, -99, 0, 0.01, 0);
    const ang = hash(i, seed) * Math.PI * 2;
    const v = 0.5 + 0.5 * hash(i, seed + 1);
    const out = 1 - Math.pow(1 - Math.min(1, age / 0.6), 2);
    // Most sprites burst sideways out from under the skirt; every third one shoots up as the hiss plume.
    const up = i % 3 === 0;
    // Puffs go out sideways and behind the whistle (z ≤ o.z), never in front of it, so it stays readable.
    const r = up ? 0.1 + out * 0.08 * v : 0.1 + out * 0.3 * v;
    const y = up ? 0.1 + out * 0.42 * v + age * 0.2 : 0.02 + age * 0.4 * v;
    setSprite(s, o.x + Math.cos(ang) * r, o.y + y, o.z - Math.abs(Math.sin(ang)) * r * 0.6 - 0.03, 0.07 + age * 0.26, (1 - age / 1.3) * Math.min(1, age * 10));
  });
}
/** Whistle cycles from t0, every `period` s: { lift 0-1, age since the last puff began }. */
function cyc(t, t0, period = 1.25) {
  if (t < t0) return { lift: 0, age: -1 };
  const age = (t - t0) % period;
  return { lift: age < 0.42 ? Math.sin((age / 0.42) * Math.PI) : 0, age };
}

// ───────────── 2D helpers ─────────────
function tempCounter(X, T, a, x = 290, y = 330) {
  if (a <= 0.003) return;
  X.save();
  X.globalAlpha = Math.min(1, a);
  X.textAlign = "center";
  X.lineJoin = "round";
  const s = `${Math.round(T)}°C`;
  X.font = '124px "Pop"';
  X.lineWidth = 18;
  X.strokeStyle = "#14213d";
  X.strokeText(s, x, y);
  X.fillStyle = T > 101 ? "#ffd23c" : "#ffffff";
  X.fillText(s, x, y);
  X.font = '56px "Head"';
  X.lineWidth = 12;
  X.strokeText("தண்ணி சூடு", x, y + 82);
  X.fillStyle = "#ffffff";
  X.fillText("தண்ணி சூடு", x, y + 82);
  X.restore();
}
/** A clock with a racing hand ("it takes ages"). */
function clock(X, x, y, r, a, t) {
  if (a <= 0.003) return;
  X.save();
  X.globalAlpha = Math.min(1, a * 1.5);
  X.translate(x, y);
  const sc = 0.7 + 0.3 * Math.min(1, a * 1.4);
  X.scale(sc, sc);
  X.shadowColor = "rgba(0,0,0,.28)";
  X.shadowBlur = 18;
  X.shadowOffsetY = 8;
  X.beginPath();
  X.arc(0, 0, r, 0, 7);
  X.fillStyle = "#ffffff";
  X.fill();
  X.shadowColor = "transparent";
  X.lineWidth = 14;
  X.strokeStyle = "#14213d";
  X.stroke();
  for (let i = 0; i < 12; i++) {
    const q = (i / 12) * Math.PI * 2;
    X.lineWidth = 6;
    X.beginPath();
    X.moveTo(Math.cos(q) * r * 0.72, Math.sin(q) * r * 0.72);
    X.lineTo(Math.cos(q) * r * 0.86, Math.sin(q) * r * 0.86);
    X.stroke();
  }
  X.lineCap = "round";
  const hand = (ang, len, w, col) => {
    X.strokeStyle = col;
    X.lineWidth = w;
    X.beginPath();
    X.moveTo(0, 0);
    X.lineTo(Math.cos(ang - Math.PI / 2) * len, Math.sin(ang - Math.PI / 2) * len);
    X.stroke();
  };
  hand(t * 0.6, r * 0.45, 12, "#14213d");
  hand(t * 7, r * 0.7, 8, "#e5262b");
  X.restore();
}
/** Sound arcs either side of a point (the whistle). */
function soundArcs(X, p, a) {
  if (a <= 0.02) return;
  X.save();
  X.lineCap = "round";
  for (let j = 0; j < 3; j++) {
    const r = 80 + j * 42 + a * 14;
    X.globalAlpha = Math.min(1, a * 1.4) * (1 - j * 0.2);
    for (const [s, w] of [["#14213d", 18], ["#ffd23c", 10]]) {
      X.strokeStyle = s;
      X.lineWidth = w;
      X.beginPath();
      X.arc(p.x, p.y, r, -0.55, 0.55);
      X.stroke();
      X.beginPath();
      X.arc(p.x, p.y, r, Math.PI - 0.55, Math.PI + 0.55);
      X.stroke();
    }
  }
  X.restore();
}
/** The red "look here" ring with an arrow and sparkles (hook, outro). */
function ring(X, p, r, a, tt) {
  if (a <= 0.003) return;
  X.save();
  X.globalAlpha = a;
  X.lineWidth = 14;
  X.strokeStyle = "#ff2d20";
  X.shadowColor = "rgba(0,0,0,.35)";
  X.shadowBlur = 12;
  X.beginPath();
  X.arc(p.x, p.y, r * (0.7 + 0.3 * ease(a)) * (1 + 0.05 * Math.sin(tt * 7)), 0, Math.PI * 2);
  X.stroke();
  X.restore();
  arrow(X, p.x - r - 190, p.y + r + 150, Math.atan2(-1, 1), 170, a, "#ff2d20", 30);
  sparkles(X, p.x, p.y, r * 1.4, a, tt, 6, 21);
}
const ICON = [820, 300]; // ticks and crosses: top right, clear of the counter and the captions

// ───────────── 1 + 18. Hook / outro: the whole cooker, the weight puffing, a red ring on it ─────────────
function hero(c, tl, mode) {
  const scene = new THREE.Scene();
  const kit = kitchen(scene);
  const ck = cooker(scene, { window: true });
  const pool = sprites(scene, 18, { color: 0xffffff, map: mats().steamMap });
  // The hook opens on a close shot of the whistle (A) and drifts in. The outro glides in from the reveal's
  // wide shot and lands exactly on A, so the last frame matches the first and the Short loops.
  const t0 = mode === "end" ? c.s(0) - 0.35 : 0;
  // Low, near lid height: the whistle stands out against the blue tiles, so its puffs read.
  const A = { p: [0.46, 1.34, 1.5], l: [0, 1.14, 0] };
  const keys =
    mode === "end"
      ? [{ t: t0, p: [0.48, 1.76, 2.75], l: [-0.06, 0.95, 0] }, { t: c.e(0), ...A }]
      : [{ t: 0, ...A }, { t: c.e(0) + 0.3, p: [0.32, 1.3, 1.16], l: [0, 1.16, 0] }];
  return {
    scene,
    update(t) {
      glide(keys, t, 36);
      kit.flames(t, 1);
      const w = cyc(t, t0 + 0.35, 1.25);
      ck.lift(t, w.lift);
      puff(pool, w.age, P_FOOT, 3);
      const a = win(t, c.s(0) + 0.3, c.e(0) + 0.8, 0.2, 0.3);
      const p = screen(P_WEIGHT);
      ui.draw.push((X, tt) => {
        soundArcs(X, p, w.lift);
        ring(X, p, 120, a, tt);
      });
    },
  };
}

// ───────────── 2-4. An open pot: boils at 100 °C, steam escapes, it takes ages ─────────────
function open(c) {
  const scene = new THREE.Scene();
  const kit = kitchen(scene);
  const ck = cooker(scene, { cut: true, thermo: true });
  ck.lidG.visible = false;
  ck.gasket.visible = false;
  const tPop0 = at(c, 0, 0.15), tPop1 = at(c, 0, 0.5);
  const tH0 = at(c, 1, 0.1), tH1 = at(c, 1, 0.75);
  const keys = [
    { t: c.s(0) - 0.4, p: [0.9, 1.85, 4.5], l: [-0.1, 0.68, 0] },
    { t: c.e(0), p: [0.55, 1.75, 3.95], l: [-0.1, 0.72, 0] },
    { t: c.e(1), p: [0.15, 1.7, 3.6], l: [-0.1, 0.78, 0] },
    { t: c.e(2) + 0.5, p: [-0.2, 1.8, 3.5], l: [-0.05, 0.85, 0] },
  ];
  return {
    scene,
    update(t) {
      glide(keys, t, 36);
      // Line 2: the pot pops onto the stove.
      const pop = k(t, tPop0, tPop1);
      ck.group.scale.setScalar(Math.max(0.001, pop * (1 + 0.15 * Math.sin(pop * Math.PI))));
      // Line 3: flame on, it heats to 100 and boils.
      kit.flames(t, k(t, c.s(1) - 0.1, c.s(1) + 0.3));
      const T = lerp(30, 100, k(t, tH0, tH1));
      ck.setTemp(T);
      const boil = k(t, at(c, 1, 0.55), at(c, 1, 0.85));
      ck.rice(t, boil, 0, 1);
      ck.bubbles(t, boil);
      ck.steamOut(t, boil);
      ck.steamIn(t, 0);
      const ta = win(t, c.s(1), c.e(2) + 0.5, 0.3, 0.2);
      // Line 4: stuck at 100, steam drifts away, the clock races.
      const stuck = t > c.s(2) ? 0.5 + 0.5 * Math.sin((t - c.s(2)) * 8) : 0;
      ui.label("pot", "திறந்த பாத்திரம்", new V3(0.42, Y0 + POT_H, -0.05), win(t, tPop1, at(c, 1, 0.45), 0.25, 0.2));
      ui.label("steam", "ஆவி வெளிய", new V3(0.12, Y0 + POT_H + 0.35, -0.1), win(t, c.s(2), c.e(2) + 0.4, 0.3, 0.2), "cool");
      const top = screen(new V3(0, Y0 + POT_H + 0.1, -0.1));
      ui.draw.push((X, tt) => {
        tempCounter(X, T, ta);
        if (stuck > 0) {
          X.save();
          X.globalAlpha = 0.35 + 0.4 * stuck;
          X.strokeStyle = "#e5262b";
          X.lineWidth = 10;
          X.beginPath();
          X.roundRect(110, 210, 360, 150, 30);
          X.stroke();
          X.restore();
        }
        const aw = win(t, c.s(2), c.e(2) + 0.4, 0.3, 0.2);
        arrow(X, top.x - 70, top.y - 60, -Math.PI / 2 - 0.45, 190, aw, "#ffffff", 28);
        arrow(X, top.x + 70, top.y - 60, -Math.PI / 2 + 0.45, 190, aw, "#ffffff", 28);
        clock(X, ICON[0], ICON[1] + 20, 95, win(t, at(c, 2, 0.45), c.e(2) + 0.5, 0.25, 0.2), tt);
      });
    },
  };
}

// ───────────── 5-7. Gasket + tight lid: pressure climbs, ~120 °C, rice cooks fast ─────────────
function lid(c) {
  const scene = new THREE.Scene();
  const kit = kitchen(scene);
  const ck = cooker(scene, { cut: true, thermo: true, gauge: true });
  ck.pipeG.visible = false;
  ck.channel.visible = false;
  ck.wG.visible = false;
  ck.vG.visible = false;
  const tG0 = at(c, 0, 0.08), tG1 = at(c, 0, 0.35), tL0 = at(c, 0, 0.5), tL1 = at(c, 0, 0.85);
  const keys = [
    { t: c.s(0) - 0.4, p: [0.55, 1.9, 3.9], l: [-0.05, 0.9, 0] },
    { t: c.e(0), p: [0.3, 1.8, 3.6], l: [-0.05, 0.88, 0] },
    { t: c.e(1), p: [-0.05, 1.72, 3.45], l: [-0.03, 0.86, 0] },
    { t: c.e(2) + 0.5, p: [-0.3, 1.68, 3.35], l: [-0.03, 0.84, 0] },
  ];
  return {
    scene,
    update(t) {
      glide(keys, t, 36);
      kit.flames(t, 1);
      // Line 5: the gasket drops onto the rim, then the lid comes down.
      const gd = k(t, tG0, tG1);
      ck.gasket.visible = gd > 0.01;
      ck.gasket.position.y = POT_H + 0.008 + (1 - gd) * 0.45;
      const ld = k(t, tL0, tL1);
      ck.lidG.visible = ld > 0.01;
      ck.lidG.position.y = LID0 + (1 - ld) * 0.7;
      // Line 6: steam trapped, the needle climbs. Line 7: ~120 °C, rice swells.
      const p1 = k(t, c.s(1), c.e(1));
      const p2 = k(t, c.s(2), at(c, 2, 0.5));
      ck.setGauge(0.02 + p1 * 0.38 + p2 * 0.24);
      const T = lerp(100, 120, p2);
      ck.setTemp(T);
      ck.steamOut(t, 1 - ld);
      ck.steamIn(t, Math.max(0.2 * ld, ld * (0.2 + 0.8 * p1)));
      ck.bubbles(t, 1);
      const sw = k(t, at(c, 2, 0.55), at(c, 2, 0.85));
      ck.rice(t, 1, sw, 1);
      ui.label("gk", "ரப்பர் கேஸ்கட்", P_GASKET.clone().add(new V3(0, 0.01, 0)), win(t, tG1, c.e(0) + 0.3, 0.25, 0.2), "cool");
      ui.label("pr", "பிரஷர் ஏறுது", P_GAUGE, win(t, c.s(1) + 0.2, at(c, 2, 0.5), 0.3, 0.2), "hot");
      ui.label("ok", "சரியான பிரஷர்", P_GAUGE, win(t, at(c, 2, 0.5), c.e(2) + 0.4, 0.2, 0.2), "good");
      const rp = screen(new V3(0.05, Y0 + 0.08, -0.2));
      ui.draw.push((X, tt) => {
        tempCounter(X, T, win(t, c.s(0), c.e(2) + 0.5, 0.3, 0.2));
        sparkles(X, rp.x, rp.y, 150, win(t, at(c, 2, 0.6), c.e(2) + 0.4, 0.2, 0.3), tt, 8, 5);
        tick(X, ICON[0], ICON[1], 130, win(t, at(c, 2, 0.7), c.e(2) + 0.5, 0.15, 0.2));
      });
    },
  };
}

// ───────────── 8. No way out: the pressure keeps climbing, the lid bulges ─────────────
function bulge(c) {
  const scene = new THREE.Scene();
  const kit = kitchen(scene);
  const ck = cooker(scene, { cut: true, thermo: true, gauge: true });
  ck.pipeG.visible = false;
  ck.channel.visible = false;
  ck.wG.visible = false;
  ck.vG.visible = false;
  ck.setTemp(120);
  const keys = [
    { t: c.s(0) - 0.4, p: [-0.25, 1.7, 3.3], l: [0.02, 0.95, 0] },
    { t: c.e(0) + 0.5, p: [0.12, 1.55, 2.55], l: [0.05, 1.02, 0] },
  ];
  return {
    scene,
    update(t) {
      glide(keys, t, 36);
      kit.flames(t, 1);
      const p = k(t, at(c, 0, 0.05), at(c, 0, 0.6));
      const b = k(t, at(c, 0, 0.45), at(c, 0, 0.85));
      const shake = t > at(c, 0, 0.5) ? Math.sin(t * 61) : 0;
      ck.setGauge(0.62 + p * 0.38 + shake * 0.012);
      ck.lidMesh.scale.y = 1 + 1.1 * b;
      ck.lidG.position.x = shake * 0.006 * b;
      ck.steamIn(t, 1);
      ck.bubbles(t, 1);
      ck.rice(t, 1, 1, 1);
      ui.label("hi", "பிரஷர் ஏறிக்கிட்டே!", P_GAUGE, win(t, at(c, 0, 0.2), c.e(0) + 0.4, 0.25, 0.2), "hot");
      ui.label("lid", "மூடி உப்புது", new V3(-0.3, LID_W + 0.12 + 0.1 * b, 0), win(t, at(c, 0, 0.65), c.e(0) + 0.4, 0.2, 0.2), "hot");
      ui.draw.push((X) => cross(X, 230, 330, 150, win(t, at(c, 0, 0.8), c.e(0) + 0.5, 0.15, 0.2)));
    },
  };
}

// ───────────── 9-10. A vent pipe: now all the steam leaks, the pressure falls ─────────────
function vent(c) {
  const scene = new THREE.Scene();
  const kit = kitchen(scene);
  const ck = cooker(scene, { cut: true, thermo: true, gauge: true });
  ck.wG.visible = false;
  ck.vG.visible = false;
  ck.setTemp(120);
  const pool = sprites(scene, 16, { color: 0xffffff, map: mats().steamMap });
  const tP0 = at(c, 0, 0.3), tP1 = at(c, 0, 0.65);
  const tLeak = c.s(1) - 0.1;
  const keys = [
    { t: c.s(0) - 0.4, p: [0.4, 1.62, 2.7], l: [0.02, 1.0, 0] },
    { t: c.e(0), p: [0.2, 1.56, 2.4], l: [0.02, 1.05, 0] },
    { t: c.e(1) + 0.5, p: [-0.25, 1.75, 3.25], l: [0.0, 1.02, 0] },
  ];
  return {
    scene,
    update(t) {
      glide(keys, t, 36);
      kit.flames(t, 1);
      const g = k(t, tP0, tP1);
      ck.pipeG.visible = ck.channel.visible = g > 0.01;
      ck.pipeG.scale.y = Math.max(0.001, g);
      const leak = k(t, tLeak, tLeak + 0.4);
      const drop = k(t, tLeak + 0.2, at(c, 1, 0.75));
      const shake = drop < 0.5 ? Math.sin(t * 61) * (1 - drop * 2) : 0;
      ck.setGauge(lerp(0.97, 0.08, drop) + shake * 0.012);
      ck.lidMesh.scale.y = 1 + 1.1 * (1 - k(t, tLeak, tLeak + 1.2));
      ck.lidMesh.position.y = 0;
      ck.steamIn(t, lerp(1, 0.15, drop));
      ck.bubbles(t, 1);
      ck.rice(t, 1, 1, 1);
      jet(pool, t, P_PIPE, new V3(0, 1, 0), leak, { rate: 1.6, len: 0.7, size: 0.05, grow: 0.22, spread: 0.08, seed: 7 });
      ui.label("pipe", "குழாய்", P_PIPE, win(t, tP1, c.e(0) + 0.2, 0.25, 0.2));
      ui.label("leak", "எல்லாம் லீக்!", new V3(0.08, LID_W + 0.6, 0), win(t, tLeak + 0.4, c.e(1) + 0.4, 0.25, 0.2), "hot");
      const pp = screen(P_PIPE);
      ui.draw.push((X, tt) => {
        sparkles(X, pp.x, pp.y, 90, win(t, tP1 - 0.05, tP1 + 0.9, 0.1, 0.4), tt, 7, 2);
        cross(X, ICON[0], ICON[1], 150, win(t, at(c, 1, 0.7), c.e(1) + 0.5, 0.15, 0.2));
      });
    },
  };
}

// ───────────── 11-13. A heavy weight on the pipe: it lifts only at the right pressure → whistle ─────────────
function weight(c) {
  const scene = new THREE.Scene();
  const kit = kitchen(scene);
  const ck = cooker(scene, { cut: true, gauge: true });
  ck.vG.visible = false;
  const leakPool = sprites(scene, 16, { color: 0xffffff, map: mats().steamMap });
  const pool = sprites(scene, 18, { color: 0xffffff, map: mats().steamMap });
  const tD0 = at(c, 0, 0.3), tD1 = at(c, 0, 0.55);
  const tW = c.s(2) + 0.1;
  const keys = [
    { t: c.s(0) - 0.4, p: [0.35, 1.8, 3.2], l: [0.05, 0.98, 0] },
    { t: c.e(0), p: [0.2, 1.72, 2.9], l: [0.05, 1.0, 0] },
    { t: c.e(1), p: [0.05, 1.68, 2.8], l: [0.05, 1.02, 0] },
    { t: c.e(2) + 0.5, p: [-0.1, 1.64, 2.65], l: [0.05, 1.04, 0] },
  ];
  return {
    scene,
    update(t) {
      glide(keys, t, 36);
      kit.flames(t, 1);
      // Line 11: the weight drops onto the pipe; the leak stops.
      const d = k(t, tD0, tD1);
      const bounce = t > tD1 ? Math.abs(Math.sin((t - tD1) * 14)) * Math.exp(-(t - tD1) * 7) * 0.03 : 0;
      jet(leakPool, t, P_PIPE, new V3(0, 1, 0), 1 - k(t, tD1 - 0.1, tD1 + 0.1), { rate: 1.6, len: 0.7, size: 0.05, grow: 0.22, spread: 0.08, seed: 7 });
      // Line 12: pressure builds to the green band. Line 13: lift, puff, drop … whistle.
      const build = k(t, c.s(1), at(c, 1, 0.85));
      const w = cyc(t, tW, 1.3);
      const tremble = t > at(c, 1, 0.8) && t < tW ? Math.sin(t * 45) * 0.12 : 0;
      ck.lift(t, w.lift + Math.abs(tremble) * 0.3);
      ck.wG.position.y = PIPE_TOP - W_SINK + (1 - d) * 0.6 + bounce + w.lift * 0.05;
      puff(pool, w.age, P_FOOT, 3);
      ck.setGauge(0.08 + build * 0.56 - w.lift * 0.05);
      ck.steamIn(t, 0.15 + 0.85 * build);
      ui.label("wt", "கனமான வெயிட்", P_WEIGHT.clone().add(new V3(0, 0.16, 0)), win(t, tD1, c.e(0) + 0.3, 0.25, 0.2), "good");
      ui.label("ok", "சரியான பிரஷர்", P_GAUGE, win(t, at(c, 1, 0.75), c.e(1) + 0.3, 0.25, 0.2), "good");
      const p = screen(P_WEIGHT);
      ui.draw.push((X) => {
        soundArcs(X, p, w.lift);
        nameTag(X, "விசில்!", 540, 470, win(t, at(c, 2, 0.7), c.e(2) + 0.5, 0.2, 0.2), { font: '96px "Head"' });
      });
    },
  };
}

// ───────────── 14-15. Pipe blocked? The safety-valve plug melts and lets the steam out ─────────────
function valve(c) {
  const scene = new THREE.Scene();
  const kit = kitchen(scene);
  const ck = cooker(scene, { gauge: true, window: true });
  const pool = sprites(scene, 16, { color: 0xffffff, map: mats().steamMap });
  const tHeat0 = at(c, 1, 0.1), tHeat1 = at(c, 1, 0.4), tM1 = at(c, 1, 0.6);
  const keys = [
    { t: c.s(0) - 0.4, p: [0.15, 1.95, 2.35], l: [0.0, 1.06, 0] },
    { t: c.e(0), p: [-0.05, 1.85, 2.05], l: [-0.05, 1.06, 0] },
    { t: at(c, 1, 0.45), p: [-0.45, 1.55, 1.25], l: [-0.25, 1.06, -0.1] },
    { t: c.e(1) + 0.5, p: [-0.55, 1.5, 1.1], l: [-0.26, 1.08, -0.11] },
  ];
  return {
    scene,
    update(t) {
      glide(keys, t, 36);
      kit.flames(t, 1);
      ck.lift(t, 0);
      // Line 14: the pipe is blocked, the needle runs into the red.
      const up = k(t, at(c, 0, 0.2), at(c, 0, 0.9));
      const fall = k(t, tM1, at(c, 1, 0.95));
      const shake = up > 0.6 && fall < 0.3 ? Math.sin(t * 61) * 0.012 : 0;
      ck.setGauge(lerp(0.62, 0.97, up) - fall * 0.5 + shake);
      // Line 15: the plug heats, melts, and steam shoots out of the valve.
      ck.melt(k(t, tHeat0, tHeat1), k(t, tHeat1, tM1));
      jet(pool, t, P_VALVE, new V3(-0.15, 1, 0.1), k(t, tM1 - 0.1, tM1 + 0.3), { rate: 1.5, len: 0.55, size: 0.045, grow: 0.2, spread: 0.08, seed: 11 });
      ui.label("blk", "அடைப்பு!", P_WEIGHT.clone().add(new V3(0, 0.16, 0)), win(t, at(c, 0, 0.25), c.e(0) + 0.1, 0.25, 0.2), "hot");
      ui.label("sv", "சேஃப்டி வால்வ்", P_VALVE, win(t, c.s(1), tM1, 0.25, 0.15));
      ui.label("melt", "மெட்டல் உருகிடுச்சு", P_VALVE, win(t, tM1, c.e(1) + 0.4, 0.15, 0.2), "hot");
      const wp = screen(P_WEIGHT);
      const vp = screen(P_VALVE);
      ui.draw.push((X, tt) => {
        cross(X, wp.x, wp.y, 110, win(t, at(c, 0, 0.3), c.e(0) + 0.1, 0.15, 0.2));
        sparkles(X, vp.x, vp.y, 90, win(t, tM1 - 0.1, tM1 + 1.0, 0.1, 0.4), tt, 7, 6);
        tick(X, ICON[0], ICON[1], 130, win(t, at(c, 1, 0.82), c.e(1) + 0.5, 0.15, 0.2));
      });
    },
  };
}

// ───────────── 16. The gasket pushes out through a window in the lid ─────────────
function gasket(c) {
  const scene = new THREE.Scene();
  const kit = kitchen(scene);
  const ck = cooker(scene, { window: true });
  const pool = sprites(scene, 16, { color: 0xffffff, map: mats().steamMap });
  const tB0 = at(c, 0, 0.4), tB1 = at(c, 0, 0.65);
  const out = new V3(Math.sin(WIN_A), 0.15, Math.cos(WIN_A)).normalize();
  const jetDir = new V3(Math.sin(WIN_A), 0.9, Math.cos(WIN_A)).normalize();
  const jetO = P_WIN.clone().addScaledVector(out, 0.1).add(new V3(0, 0.03, 0));
  // A three-quarter view: the window sits near the lid's silhouette, so the rubber pushing out shows in profile.
  const keys = [
    { t: c.s(0) - 0.4, p: [1.45, 1.5, 1.25], l: [0.15, 0.92, 0.3] },
    { t: c.e(0) + 0.5, p: [1.18, 1.26, 0.86], l: [0.26, 0.95, 0.42] },
  ];
  return {
    scene,
    update(t) {
      glide(keys, t, 36);
      kit.flames(t, 1);
      ck.lift(t, 0);
      const b = k(t, tB0, tB1);
      ck.bulgeGasket(b);
      jet(pool, t, jetO, jetDir, k(t, tB1 - 0.1, tB1 + 0.3), { rate: 1.5, len: 0.5, size: 0.035, grow: 0.16, spread: 0.06, seed: 15 });
      ui.label("win", "மூடி ஜன்னல்", P_WIN, win(t, at(c, 0, 0.1), tB0 + 0.2, 0.25, 0.15));
      ui.label("gk", "கேஸ்கட் பிதுங்குது", P_WIN, win(t, tB0 + 0.2, c.e(0) + 0.4, 0.15, 0.2), "cool");
      ui.draw.push((X) => tick(X, ICON[0], ICON[1], 130, win(t, at(c, 0, 0.82), c.e(0) + 0.5, 0.15, 0.2)));
    },
  };
}

// ───────────── 17. Reveal: the whole cooker whistling, its three escape routes named ─────────────
function reveal(c) {
  const scene = new THREE.Scene();
  const kit = kitchen(scene);
  const ck = cooker(scene, { window: true });
  const pool = sprites(scene, 18, { color: 0xffffff, map: mats().steamMap });
  const keys = [
    { t: c.s(0) - 0.4, p: [1.25, 1.95, 3.35], l: [-0.08, 0.86, 0] },
    { t: c.e(0) + 0.5, p: [0.48, 1.76, 2.75], l: [-0.06, 0.95, 0] },
  ];
  return {
    scene,
    update(t) {
      glide(keys, t, 36);
      kit.flames(t, 1);
      const w = cyc(t, c.s(0) + 0.2, 1.2);
      ck.lift(t, w.lift);
      puff(pool, w.age, P_FOOT, 3);
      ui.label("w", "வெயிட்", P_WEIGHT.clone().add(new V3(0, 0.3, 0)), win(t, at(c, 0, 0.08), c.e(0) + 0.5, 0.25, 0.2), "good");
      ui.label("v", "சேஃப்டி வால்வ்", P_VALVE, win(t, at(c, 0, 0.25), c.e(0) + 0.5, 0.25, 0.2));
      ui.label("g", "கேஸ்கட்", P_WIN, win(t, at(c, 0, 0.42), c.e(0) + 0.5, 0.25, 0.2), "cool");
      const p = screen(P_WEIGHT);
      ui.draw.push((X) => soundArcs(X, p, w.lift));
    },
  };
}

/** Thumbnail frame (last 0.1 s): the hook's close shot, the whistle lifted mid-puff (1.9 s). */
export const THUMB = {
  at: 1.9,
  y: 130,
  lines: [
    { text: "குக்கர் ஏன்", kind: "ink", size: 96 },
    { text: "<em>விசில்</em> அடிக்குது?", kind: "banner", size: 88 },
    { text: "வாங்க <em>தெரிஞ்சுக்கலாம்</em>", kind: "banner", size: 72, y: 1650, color: "#0b1d4a", stroke: "#030a1f", tilt: 0.025 },
  ],
};

export const SCENES = {
  hook: (c, tl) => hero(c, tl, "start"),
  open,
  lid,
  bulge,
  vent,
  weight,
  valve,
  gasket,
  reveal,
  outro: (c, tl) => hero(c, tl, "end"),
};
