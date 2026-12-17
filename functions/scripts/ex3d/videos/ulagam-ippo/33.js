/**
 * Ulagam Ippo 33 "Musical Stone Pillars": why a solid granite pillar rings like a musical note.
 * Build-it story: a granite block → carved into a big pillar with thin columns round it → it is solid
 * stone → tap one column: a note → it rings because the thin column vibrates → a longer / thicker
 * column vibrates at another speed, another note → tap them in turn: a tune → sculptors probably tuned
 * them by carving and tapping (said, not proven) → 56 of them at Hampi's Vittala temple → Nellaiappar
 * temple, Tirunelveli: 48 small columns from one stone → tapping is stopped now to protect them → name.
 *
 * Sets: an open granite mandapa in the Hampi boulder country (hook, tap, ban, name), a carving yard
 * (carve), a row of columns (pitch), a big cluster (tune), the Ranga mantapa wide (hampi), a Tamil
 * temple with a gopuram (nellai). People: Quaternius CC0.
 */
import { THREE, V3, ui, camera, W, H, clamp01, ease, lerp, k, win, fract, hash, sky, lights, box, dots, setDot, sprites, setSprite, glide, tex, blotch } from "/core.js";
import { loadPeople, person, SKIN } from "/kit/people.js";
import { cross, tick, arrow, sparkles, nameTag } from "/kit/icons.js";

export async function preload() {
  await loadPeople(["Casual_Female", "Casual_Male", "Worker_Male"]);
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
const MAT = {};
function mats() {
  if (MAT.granite) return MAT;
  // Warm Hampi granite: pinkish tan with dark and light speckles.
  const gTex = tex(512, (g, s, r) => blotch(g, s, r, "#b9866a", [[50, 40, ["#a8765a", "#c99478", "#b07c62", "#c48c70"], 0.55]], [[16000, 1.5, ["#5a3e32", "#ecd6c4", "#7e5a4a", "#2e2420", "#d8b8a0"], 0.6]]), { repeat: [2, 2], seed: 331 });
  MAT.granite = std(0xffffff, { map: gTex, roughness: 0.62 });
  MAT.graniteHi = std(0xffe0b0, { map: gTex, roughness: 0.5, emissive: 0xff8a1f, emissiveIntensity: 0 });
  MAT.floor = std(0xffffff, { map: tex(512, (g, s, r) => {
    blotch(g, s, r, "#ddd0bc", [[30, 50, ["#d2c4ae", "#e8dccb"], 0.5]], [[6000, 1.4, ["#8a7c6c", "#fbf4ea"], 0.45]]);
    g.strokeStyle = "rgba(110,92,74,.6)";
    g.lineWidth = 4;
    for (let i = 0; i <= 4; i++) {
      g.beginPath(); g.moveTo(0, (i * s) / 4); g.lineTo(s, (i * s) / 4); g.stroke();
      g.beginPath(); g.moveTo((i * s) / 4, 0); g.lineTo((i * s) / 4, s); g.stroke();
    }
  }, { repeat: [6, 6], seed: 332 }), roughness: 0.8 });
  MAT.cutFace = std(0xffffff, { map: tex(256, (g, s, r) => blotch(g, s, r, "#e3c4a2", [[20, 30, ["#d6b28e", "#efd6b8"], 0.5]], [[3000, 1.6, ["#5a4030", "#ffffff", "#8a6a52"], 0.7]]), { seed: 333 }), roughness: 0.7 });
  MAT.ground = std(0xd6a46a, { roughness: 0.95 });
  MAT.grass = std(0x8cc35a, { roughness: 0.9 });
  MAT.boulder = std(0xc98a5e, { roughness: 0.85 });
  MAT.boulder2 = std(0xb7784e, { roughness: 0.85 });
  MAT.hill = std(0xa8c87a, { roughness: 1 });
  MAT.block = new THREE.MeshStandardMaterial({ color: 0xffffff, map: gTex, roughness: 0.6, transparent: true, opacity: 1 });
  MAT.wood = std(0x9a5a2a, { roughness: 0.6 });
  MAT.woodHead = std(0xe25b2a, { roughness: 0.45 });
  MAT.ring = new THREE.MeshBasicMaterial({ color: 0xffc42e, transparent: true, opacity: 0.8, depthWrite: false });
  MAT.scuff = std(0x5a3c2c, { roughness: 0.9, transparent: true, opacity: 0 });
  MAT.brass = std(0xd9a23e, { roughness: 0.3, metalness: 0.7 });
  MAT.rope = std(0xd8262c, { roughness: 0.7 });
  MAT.leaf = std(0x4f9a35, { roughness: 0.7 });
  MAT.trunk = std(0x8a6242, { roughness: 0.9 });
  MAT.cream = std(0xf4e3c4, { roughness: 0.7 });
  MAT.terra = std(0xd9774a, { roughness: 0.7 });
  MAT.blue = std(0x4f8fd9, { roughness: 0.6 });
  MAT.gold = std(0xf2c14a, { roughness: 0.3, metalness: 0.6 });
  MAT.chip = std(0xe8cfb0, { roughness: 0.8 });
  return MAT;
}

/** Sky, sun, the warm ground with a few Hampi boulders and green hills far off. */
function outdoor(scene, { target = [0, 1.4, 0], box: bx = 3.2, sun = [4, 7.5, 5.5], boulders = true, power = 2.7 } = {}) {
  const M = mats();
  scene.background = sky("#3f95ef", "#d4ecff");
  scene.fog = new THREE.Fog(0xd4ecff, 26, 75);
  lights(scene, { sun, target, color: 0xfff1da, power, hemi: [0xeaf5ff, 0x8a7a66, 0.95], box: bx, env: 0.6 });
  const ground = mesh(new THREE.PlaneGeometry(200, 200), M.ground);
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -0.01;
  scene.add(ground);
  for (let i = 0; i < 6; i++) {
    const p = mesh(new THREE.CircleGeometry(2 + hash(i, 5) * 3, 24), M.grass, false);
    p.rotation.x = -Math.PI / 2;
    p.position.set(-16 + hash(i, 6) * 32, 0.005 + i * 0.001, -6 - hash(i, 7) * 14);
    p.receiveShadow = true;
    scene.add(p);
  }
  if (boulders) {
    // Boulder heaps (Hampi's look) and soft green hills, all far behind.
    for (let i = 0; i < 16; i++) {
      const r = 0.9 + hash(i, 11) * 1.8;
      const b = mesh(new THREE.SphereGeometry(r, 20, 14), i % 2 ? M.boulder : M.boulder2, false);
      const heap = i % 4;
      b.position.set([-13, -5, 7, 15][heap] + (hash(i, 12) - 0.5) * 4, r * 0.6 + (i % 3 === 0 ? r * 0.9 : 0), -18 - hash(i, 13) * 8);
      b.scale.set(1.2, 0.78, 1);
      scene.add(b);
    }
    for (let i = 0; i < 4; i++) {
      const h = mesh(new THREE.SphereGeometry(10 + i * 2, 24, 12), M.hill, false);
      h.position.set(-30 + i * 20, -6, -48 - i * 4);
      h.scale.y = 0.55;
      scene.add(h);
    }
  }
  return ground;
}

/** A palm tree (trunk + drooping leaves). */
function palm(scene, x, z, h = 4.5, seed = 1) {
  const M = mats();
  const g = new THREE.Group();
  const tr = mesh(new THREE.CylinderGeometry(0.11, 0.16, h, 10), M.trunk);
  tr.position.y = h / 2;
  tr.rotation.z = (hash(seed, 1) - 0.5) * 0.12;
  g.add(tr);
  for (let i = 0; i < 7; i++) {
    const lf = mesh(new THREE.ConeGeometry(0.22, 1.9, 6), M.leaf, false);
    const a = (i / 7) * Math.PI * 2;
    lf.position.set(Math.cos(a) * 0.75, h - 0.1, Math.sin(a) * 0.75);
    lf.rotation.set(Math.sin(a) * 1.9, 0, -Math.cos(a) * 1.9);
    g.add(lf);
  }
  g.position.set(x, 0, z);
  scene.add(g);
  return g;
}

/**
 * A musical pillar: a stepped plinth, an octagonal core and `n` thin columns round it, a capital.
 * All one stone. `radii` sets each column's thickness. Returns { group, cols:[{pivot, mesh, a, r}], top }.
 * Column i stands at angle a_i = i/n·2π (a = π/2 faces +z, the front).
 */
function musicPillar({ n = 8, ring = 0.44, core = 0.25, h = 2.3, radii = null, colR = 0.075, plinth = 1.36, hiCols = [] } = {}) {
  const M = mats();
  const g = new THREE.Group();
  const add = (geo, m, x, y, z, shadow = true) => {
    const o = mesh(geo, m, shadow);
    o.position.set(x, y, z);
    g.add(o);
    return o;
  };
  add(new THREE.BoxGeometry(plinth, 0.3, plinth), M.granite, 0, 0.15, 0);
  add(new THREE.BoxGeometry(plinth - 0.2, 0.2, plinth - 0.2), M.granite, 0, 0.4, 0);
  const y0 = 0.5;
  const coreM = add(new THREE.CylinderGeometry(core, core, h, 8), M.granite, 0, y0 + h / 2, 0);
  coreM.rotation.y = Math.PI / 8;
  for (const f of [0.12, 0.5, 0.88]) add(new THREE.CylinderGeometry(core + 0.05, core + 0.05, 0.1, 8), M.granite, 0, y0 + h * f, 0).rotation.y = Math.PI / 8;
  const cols = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    const r = radii ? radii[i % radii.length] : colR;
    const pivot = new THREE.Group();
    pivot.position.set(Math.cos(a) * ring, y0, Math.sin(a) * ring);
    const m = mesh(new THREE.CylinderGeometry(r, r * 1.06, h, 18), hiCols.includes(i) ? M.graniteHi : M.granite);
    m.position.y = h / 2;
    pivot.add(m);
    for (const f of [0.06, 0.94]) {
      const collar = mesh(new THREE.CylinderGeometry(r + 0.022, r + 0.022, 0.07, 18), M.granite, false);
      collar.position.y = h * f;
      pivot.add(collar);
    }
    g.add(pivot);
    cols.push({ pivot, mesh: m, a, r, base: pivot.position.clone() });
  }
  const capY = y0 + h;
  add(new THREE.BoxGeometry(plinth, 0.22, plinth), M.granite, 0, capY + 0.11, 0);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2;
    const b = add(new THREE.BoxGeometry(0.34, 0.18, 0.5), M.granite, Math.cos(a) * (plinth / 2 + 0.12), capY + 0.3, Math.sin(a) * (plinth / 2 + 0.12));
    b.rotation.y = -a + Math.PI / 2;
  }
  add(new THREE.BoxGeometry(plinth + 0.5, 0.16, plinth + 0.5), M.granite, 0, capY + 0.47, 0);
  return { group: g, cols, top: capY + 0.55, y0, h };
}
/** Wobble column `col` (exaggerated) after a tap at tTap: a fast swing that dies away. */
function wobble(col, t, tTap, amp = 0.045, sustain = 1.6) {
  const u = t - tTap;
  const ang = u > 0 ? amp * Math.sin(u * 26) * Math.exp(-u / sustain) : 0;
  const ax = new V3(-Math.sin(col.a), 0, Math.cos(col.a));
  col.pivot.quaternion.setFromAxisAngle(ax, ang);
  return Math.abs(ang) / amp;
}
/** Three yellow rings that spread out round a point after a tap (sound going out). */
function ripples(scene) {
  const M = mats();
  const geo = new THREE.TorusGeometry(1, 0.014, 8, 56);
  const rs = [0, 1, 2].map(() => {
    const m = new THREE.Mesh(geo, M.ring.clone());
    m.rotation.x = Math.PI / 2;
    m.visible = false;
    scene.add(m);
    return m;
  });
  return (t, tTap, pos, r0 = 0.1, reach = 1.1) => {
    rs.forEach((m, i) => {
      const u = (t - tTap - i * 0.22) / 1.1;
      m.visible = u > 0 && u < 1;
      if (!m.visible) return;
      m.position.copy(pos);
      m.scale.setScalar(r0 + ease(u) * reach);
      m.material.opacity = 0.85 * (1 - u);
    });
  };
}
/** A music note icon (2D), white outline. */
function note(X, x, y, s, a, color = "#ff9f1c", dbl = false) {
  if (a <= 0.003) return;
  X.save();
  X.globalAlpha = Math.min(1, a);
  X.translate(x, y);
  X.lineJoin = "round";
  const path = () => {
    X.beginPath();
    X.ellipse(0, 0, s * 0.3, s * 0.21, -0.45, 0, 7);
    X.rect(s * 0.19, -s * 1.0, s * 0.09, s * 1.0);
    if (dbl) {
      X.ellipse(s * 0.62, -s * 0.18, s * 0.3, s * 0.21, -0.45, 0, 7);
      X.rect(s * 0.81, -s * 1.18, s * 0.09, s * 1.0);
      X.moveTo(s * 0.19, -s * 1.0);
      X.lineTo(s * 0.9, -s * 1.18);
      X.lineTo(s * 0.9, -s * 0.98);
      X.lineTo(s * 0.19, -s * 0.8);
      X.closePath();
    } else {
      X.moveTo(s * 0.28, -s * 1.0);
      X.quadraticCurveTo(s * 0.66, -s * 0.78, s * 0.56, -s * 0.4);
      X.quadraticCurveTo(s * 0.52, -s * 0.66, s * 0.28, -s * 0.7);
      X.closePath();
    }
  };
  X.shadowColor = "rgba(0,0,0,.25)";
  X.shadowBlur = 10;
  X.lineWidth = s * 0.16;
  X.strokeStyle = "#ffffff";
  path();
  X.stroke();
  X.shadowColor = "transparent";
  X.fillStyle = color;
  path();
  X.fill();
  X.restore();
}
/** Notes floating up from (x, y) after tTap. */
function noteBurst(X, x, y, t, tTap, n = 3, seed = 1, size = 70) {
  for (let i = 0; i < n; i++) {
    const u = (t - tTap - i * 0.2) / 1.5;
    if (u <= 0 || u >= 1) continue;
    const dx = (hash(i, seed) - 0.3) * 160 + Math.sin(u * 6 + i) * 24;
    note(X, x + dx + 40, y - 40 - ease(u) * 300, size * (0.85 + hash(i, seed + 1) * 0.4), Math.sin(u * Math.PI) * 1.3, ["#ff9f1c", "#2f9be8", "#ef3b2c", "#22b04b"][(i + seed) % 4], i % 2 === 1);
  }
}
/** A sine wave (2D) centred at (cx, cy): `cycles` across `w` px. */
function wave(X, cx, cy, w, amp, cycles, phase, a, color = "#2f9be8") {
  if (a <= 0.003) return;
  X.save();
  X.globalAlpha = a;
  X.lineCap = X.lineJoin = "round";
  const draw = () => {
    X.beginPath();
    for (let i = 0; i <= 120; i++) {
      const u = i / 120;
      const x = cx - w / 2 + u * w * Math.min(1, a * 1.4);
      const y = cy + Math.sin(u * cycles * Math.PI * 2 + phase) * amp;
      i ? X.lineTo(x, y) : X.moveTo(x, y);
    }
    X.stroke();
  };
  X.lineWidth = 18;
  X.strokeStyle = "#ffffff";
  draw();
  X.lineWidth = 9;
  X.strokeStyle = color;
  draw();
  X.restore();
}
/** Big number (Pop font), navy outline. */
function bigNum(X, text, x, y, a, size = 150, sub = "", subColor = "#ffd23c") {
  if (a <= 0.003) return;
  X.save();
  X.globalAlpha = Math.min(1, a * 1.4);
  X.textAlign = "center";
  X.lineJoin = "round";
  X.font = `${size}px "Pop"`;
  X.lineWidth = 18;
  X.strokeStyle = "#14213d";
  X.strokeText(text, x, y);
  X.fillStyle = "#ffffff";
  X.fillText(text, x, y);
  if (sub) {
    X.font = '64px "Head"';
    X.lineWidth = 14;
    X.strokeText(sub, x, y + 90);
    X.fillStyle = subColor;
    X.fillText(sub, x, y + 90);
  }
  X.restore();
}
/** A tapping stick (wooden, red tip), pivot at the hand end; tip along +x. */
function stick(scene) {
  const M = mats();
  const g = new THREE.Group();
  const s = mesh(new THREE.CylinderGeometry(0.022, 0.028, 0.6, 12), M.wood);
  s.rotation.z = Math.PI / 2;
  s.position.x = 0.3;
  const hd = mesh(new THREE.SphereGeometry(0.055, 16, 12), M.woodHead);
  hd.position.x = 0.62;
  g.add(s, hd);
  scene.add(g);
  return g;
}
/** Place the stick so its tip touches `p` from direction `dir` (unit, pointing from the hand to p); swing 0..1. */
function aimStick(st, p, dir, swing) {
  const back = 0.62 + 0.03 + swing * 0.3;
  st.position.copy(p).addScaledVector(dir, -back);
  st.position.y += swing * 0.08;
  const yaw = Math.atan2(-dir.z, dir.x);
  st.rotation.set(0, yaw, swing * 0.6);
}
/** A visitor's tap: Punch blended with Idle, the hit at tTap. */
function tapPose(p, t, tTap, w = 0.75, t0 = 0) {
  const d = p.duration("Punch") || 1;
  const a = win(t, tTap - 0.45, tTap + 0.5, 0.25, 0.35) * w;
  if (a < 0.01) p.pose("Idle", t - t0);
  else p.blend([["Punch", t - tTap + d * 0.38, a], ["Idle", t - t0, 1 - a]]);
}
const face = (p, from, to) => (p.group.rotation.y = Math.atan2(to[0] - from[0], to[2] - from[2]));

/** The open granite mandapa: floor slab, the hero pillar at the origin, two pillars behind. */
function mandapa(scene, { hiCols = [] } = {}) {
  const M = mats();
  outdoor(scene);
  const fl = mesh(new THREE.BoxGeometry(12, 0.4, 9), M.floor);
  fl.position.set(0, -0.2, -1.5);
  scene.add(fl);
  box(12.4, 0.25, 9.4, M.granite, 0, -0.42, -1.5, scene);
  const hero = musicPillar({ hiCols, radii: [0.07, 0.085, 0.065, 0.08, 0.072, 0.09, 0.068, 0.078] });
  scene.add(hero.group);
  for (const [x, z] of [[-3.2, -3.2], [3.2, -3.2], [-3.2, 0.2]]) {
    const p = musicPillar({ n: 8 });
    p.group.position.set(x, 0, z);
    scene.add(p.group);
  }
  palm(scene, 6.5, -6, 5, 3);
  palm(scene, -7, -8, 4.5, 4);
  return hero;
}

// ───────────── hook + outro: a visitor taps the front column; it rings ─────────────
/** The visitor who taps column 0 (the right side, a = 0): stands to its right, facing -x. */
function tapper(scene, col, name, colors) {
  const p = person(name, { height: 1.5, colors });
  const stand = [col.base.x + 0.5, 0, col.base.z + 0.06];
  p.group.position.set(...stand);
  face(p, stand, [col.base.x, 0, col.base.z + 0.06]);
  scene.add(p.group);
  return p;
}
function hero(c, tl, mode) {
  const scene = new THREE.Scene();
  const pl = mandapa(scene, { hiCols: [0] });
  const col = pl.cols[0];
  const kid = tapper(scene, col, "Casual_Female", { Skin: SKIN.wheat, Shirt: 0xff7a1a, Pants: 0x2f5fb3, Hair: 0x1a1210 });
  const rip = ripples(scene);
  const hit = col.base.clone().add(new V3(0, 0.72, 0));
  const t0 = mode === "end" ? c.s(0) - 0.15 : 0;
  const tTap = at(c, 0, 0.6);
  const keys = [{ t: t0, p: [-0.6, 2.2, 9.4], l: [0.45, 1.6, 0] }, { t: c.e(0) + 0.3, p: [0.2, 1.85, 6.6], l: [0.55, 1.5, 0] }];
  return {
    scene,
    update(t) {
      glide(keys, t, 38);
      tapPose(kid, t, tTap, 0.8);
      const w = wobble(col, t, tTap);
      MAT.graniteHi.emissiveIntensity = 0.35 * Math.min(1, w * 1.5);
      rip(t, tTap, hit, 0.1, 0.9);
      const a = win(t, tTap - 0.05, c.e(0) + 0.8, 0.1, 0.3);
      if (a < 0.003) return;
      ui.draw.push((X, tt) => {
        const p = screen(hit);
        noteBurst(X, p.x, p.y, t, tTap, 4, 2, 80);
        sparkles(X, p.x, p.y, 120, a, tt, 6, 21);
      });
    },
  };
}

// ───────────── 2–4. carve: a granite block drops, is carved, and one column shows its solid inside ─────────────
function carve(c) {
  const M = mats();
  const scene = new THREE.Scene();
  outdoor(scene);
  const yard = mesh(new THREE.CircleGeometry(5, 40), std(0xe7c9a0, { roughness: 0.95 }), false);
  yard.rotation.x = -Math.PI / 2;
  yard.position.y = 0.003;
  yard.receiveShadow = true;
  scene.add(yard);
  const pl = musicPillar({ radii: [0.07, 0.085, 0.065, 0.08, 0.072, 0.09, 0.068, 0.078] });
  scene.add(pl.group);
  const block = mesh(new THREE.BoxGeometry(1.55, 3.3, 1.55), M.block);
  scene.add(block);
  // Chips and dust while carving.
  const chips = dots(scene, 40, M.chip, 0.03, 8);
  chips.castShadow = false;
  const dust = sprites(scene, 8, { color: 0xf3e2c8 });
  const sculptor = person("Worker_Male", { height: 1.72, colors: { Skin: SKIN.brown, Vest: 0xff8a1f, Hat: 0xffffff, Shirt: 0xf3efe6, Pants: 0x8a3b2a } });
  const sp = [1.25, 0, 0.75];
  sculptor.group.position.set(...sp);
  face(sculptor, sp, [0, 0, 0]);
  scene.add(sculptor.group);
  // The column piece that comes out to show its cut face.
  const front = pl.cols[2];
  const piece = new THREE.Group();
  const pm = mesh(new THREE.CylinderGeometry(front.r, front.r, 0.3, 24), M.granite);
  const cap = mesh(new THREE.CircleGeometry(front.r - 0.001, 32), M.cutFace, false);
  cap.position.y = 0.151;
  cap.rotation.x = -Math.PI / 2;
  piece.add(pm, cap);
  piece.visible = false;
  scene.add(piece);
  const tDrop0 = at(c, 0, 0.3), tDrop1 = at(c, 0, 0.55);
  const tC0 = at(c, 1, 0.15), tC1 = at(c, 1, 0.78);
  const tOut0 = at(c, 2, 0.12), tOut1 = at(c, 2, 0.42);
  const pieceFrom = front.base.clone().add(new V3(0, 1.4, 0));
  const pieceTo = new V3(0.05, 1.75, 1.55);
  const keys = [
    { t: c.s(0) - 0.4, p: [4.6, 3.6, 11.4], l: [0.45, 1.8, 0] },
    { t: c.e(0), p: [3.6, 3.0, 10.2], l: [0.45, 1.75, 0] },
    { t: at(c, 1, 0.6), p: [2.0, 2.6, 9.0], l: [0.3, 1.75, 0] },
    { t: at(c, 2, 0.35), p: [0.7, 2.2, 5.6], l: [0.05, 1.8, 1.1] },
    { t: c.e(2) + 0.5, p: [0.45, 2.1, 5.0], l: [0.05, 1.8, 1.3] },
  ];
  return {
    scene,
    update(t) {
      glide(keys, t, 38);
      // Line 2: the block drops in.
      const d = k(t, tDrop0, tDrop1);
      block.position.set(0, 1.65 + (1 - d) * 6, 0);
      block.visible = t > tDrop0 - 0.05;
      const shake = t > tDrop1 && t < tDrop1 + 0.3 ? Math.sin(t * 80) * 0.01 * (1 - (t - tDrop1) / 0.3) : 0;
      block.position.x += shake;
      // Line 3: carving. The block fades away round the finished pillar.
      const cv = k(t, tC0, tC1);
      M.block.opacity = 1 - cv;
      block.visible = block.visible && cv < 0.995;
      pl.group.visible = t > tDrop1;
      const chisel = t > tC0 - 0.3 && t < tC1;
      if (chisel) {
        const d0 = sculptor.duration("Punch") || 1;
        const ph = fract((t - tC0) / 0.7);
        sculptor.blend([["Punch", ph * d0, 0.85], ["Idle", t, 0.15]]);
      } else if (t > tC1 && t < c.e(1) + 0.3) sculptor.blend([["Victory", (t - tC1) * 1.1, 1]]);
      else sculptor.pose("Idle", t);
      for (let i = 0; i < 40; i++) {
        const u = fract((t - tC0) * 0.9 + hash(i, 3));
        const on = chisel && cv < 0.97;
        if (!on) {
          setDot(chips, i, 0, -99, 0, 0.0001);
          continue;
        }
        const a = hash(i, 4) * Math.PI * 2, y0 = 0.6 + hash(i, 5) * 2.4;
        setDot(chips, i, Math.cos(a) * (0.75 + u * 0.9), y0 + u * 0.6 - u * u * 1.6, Math.sin(a) * (0.75 + u * 0.9), 1);
      }
      chips.instanceMatrix.needsUpdate = true;
      dust.forEach((s, i) => {
        const u = fract((t - tC0) * 0.5 + hash(i, 6));
        const a = hash(i, 7) * Math.PI * 2;
        setSprite(s, Math.cos(a) * (0.9 + u * 0.5), 0.4 + hash(i, 8) * 2.6 + u * 0.4, Math.sin(a) * (0.9 + u * 0.5), 0.5 + u * 0.8, chisel ? 0.5 * Math.sin(u * Math.PI) * (1 - cv * 0.6) : 0);
      });
      // Line 4: one column piece flies out, its cut end towards us.
      const o = k(t, tOut0, tOut1);
      piece.visible = t > tOut0;
      piece.position.lerpVectors(pieceFrom, pieceTo, o);
      piece.rotation.set(o * Math.PI * 0.5, 0, 0);
      piece.scale.setScalar(1 + o * 3);
      ui.label("one", "ஒரே கல்லு", new V3(0, pl.top + 0.1, 0), win(t, at(c, 1, 0.8), c.e(1) + 0.3, 0.25, 0.2), "good");
      const capP = pieceTo.clone().add(new V3(0, 0, 0.6));
      ui.label("solid", "உள்ள முழுக்க கல்லு", pieceTo.clone().add(new V3(0, 0.27, 0.6)), win(t, at(c, 2, 0.55), c.e(2) + 0.4, 0.25, 0.2), "cool");
      ui.draw.push((X, tt) => {
        cross(X, 540, 420, 130, win(t, c.s(2) + 0.1, at(c, 2, 0.62), 0.15, 0.2));
        tick(X, 540, 420, 130, win(t, at(c, 2, 0.78), c.e(2) + 0.4, 0.15, 0.2));
        const p = screen(capP);
        sparkles(X, p.x, p.y, 110, win(t, tOut1 - 0.05, tOut1 + 1.0, 0.1, 0.4), tt, 7, 5);
        sparkles(X, 540, 900, 260, win(t, tC1 - 0.1, tC1 + 1.0, 0.1, 0.4), tt, 9, 6);
      });
    },
  };
}

// ───────────── 5–7. tap: a gentle tap, a note, the column vibrates ─────────────
function tap(c) {
  const scene = new THREE.Scene();
  const pl = mandapa(scene, { hiCols: [0] });
  const col = pl.cols[0];
  const kid = tapper(scene, col, "Casual_Male", { Skin: SKIN.brown, Shirt: 0x2fa36b, Pants: 0x24324f, Hair: 0x1a1210 });
  const rip = ripples(scene);
  const hit = col.base.clone().add(new V3(0, 0.72, 0));
  const tTap = c.s(1) + 0.08;
  const tTap2 = at(c, 2, 0.08);
  const keys = [
    { t: c.s(0) - 0.4, p: [-1.4, 2.3, 8.6], l: [0.4, 1.6, 0] },
    { t: c.e(0), p: [-0.3, 1.9, 6.0], l: [0.6, 1.45, 0] },
    { t: c.e(1), p: [0.1, 1.8, 5.3], l: [0.65, 1.45, 0] },
    { t: c.e(2) + 0.5, p: [-0.5, 1.85, 5.2], l: [0.55, 1.5, 0] },
  ];
  return {
    scene,
    update(t) {
      glide(keys, t, 38);
      tapPose(kid, t, tTap, 0.8);
      const w1 = wobble(col, t, tTap, 0.045, 1.2);
      const w2 = t > tTap2 ? wobble(col, t, tTap2, 0.07, 2.4) : w1;
      MAT.graniteHi.emissiveIntensity = Math.max(0.25 * win(t, c.s(0) + 0.3, c.e(0) + 0.3, 0.3, 0.1), 0.35 * Math.min(1, w2 * 1.5));
      rip(t, t > tTap2 ? tTap2 : tTap, hit, 0.1, 0.8);
      ui.label("this", "இந்த குட்டி தூண்", col.base.clone().add(new V3(0, pl.h + 0.05, 0)), win(t, at(c, 0, 0.3), c.e(0) + 0.2, 0.25, 0.2));
      ui.label("note", "ஸ்வரம்!", hit.clone().add(new V3(0.05, 0.25, 0)), win(t, tTap + 0.2, c.e(1) + 0.3, 0.2, 0.2), "good");
      ui.label("vib", "அதிருது", col.base.clone().add(new V3(0, pl.h * 0.75, 0)), win(t, at(c, 2, 0.15), at(c, 2, 0.6), 0.2, 0.2), "hot");
      ui.label("snd", "அதிர்வு = சத்தம்", col.base.clone().add(new V3(0, pl.h * 0.75, 0)), win(t, at(c, 2, 0.6), c.e(2) + 0.4, 0.2, 0.2), "cool");
      ui.draw.push((X, tt) => {
        const p = screen(hit);
        noteBurst(X, p.x, p.y, t, tTap, 3, 5, 76);
        // Line 7: the vibration drawn as a fast wave beside the column.
        const wa = win(t, at(c, 2, 0.12), c.e(2) + 0.4, 0.25, 0.2);
        wave(X, 330, 820, 380, 36, 6, -tt * 22, wa, "#ef3b2c");
        // Motion marks round the column while it swings.
        const m = Math.min(1, w2 * 2) * win(t, at(c, 2, 0.1), c.e(2) + 0.4, 0.15, 0.2);
        if (m > 0.01) {
          const q = screen(col.base.clone().add(new V3(0, pl.h * 0.55, 0)));
          X.save();
          X.globalAlpha = m;
          X.strokeStyle = "#ffffff";
          X.lineWidth = 8;
          X.lineCap = "round";
          for (const s of [-1, 1])
            for (let j = 0; j < 3; j++) {
              X.beginPath();
              X.arc(q.x, q.y, 70 + j * 26, s > 0 ? -0.4 : Math.PI - 0.4, s > 0 ? 0.4 : Math.PI + 0.4);
              X.stroke();
            }
          X.restore();
        }
      });
    },
  };
}

// ───────────── 8–9. pitch: a row of columns, long ones low, short ones high ─────────────
function pitch(c) {
  const M = mats();
  const scene = new THREE.Scene();
  outdoor(scene, { target: [0, 1.2, 0] });
  const fl = mesh(new THREE.BoxGeometry(8, 0.3, 5), M.floor);
  fl.position.set(0, -0.15, -0.5);
  scene.add(fl);
  // A long plinth with five columns: heights fall from left to right, the thickness changes too.
  const HS = [2.5, 2.15, 1.8, 1.45, 1.1], RS = [0.085, 0.1, 0.09, 0.11, 0.1];
  box(3.9, 0.35, 0.8, M.granite, 0, 0.175, 0, scene);
  const cols = HS.map((h, i) => {
    const x = -1.5 + i * 0.75;
    const pivot = new THREE.Group();
    pivot.position.set(x, 0.35, 0);
    const m = mesh(new THREE.CylinderGeometry(RS[i], RS[i] * 1.06, h, 20), M.granite);
    m.position.y = h / 2;
    pivot.add(m);
    for (const f of [0.04, 0.97]) {
      const cl = mesh(new THREE.CylinderGeometry(RS[i] + 0.025, RS[i] + 0.025, 0.07, 20), M.granite, false);
      cl.position.y = h * f;
      pivot.add(cl);
    }
    const top = mesh(new THREE.BoxGeometry(0.34, 0.14, 0.34), M.granite);
    top.position.y = h + 0.07;
    pivot.add(top);
    scene.add(pivot);
    return { pivot, a: Math.PI / 2, h, x, r: RS[i] };
  });
  const st = stick(scene);
  const rip = ripples(scene);
  const taps = [
    { i: 1, t: at(c, 0, 0.28) },
    { i: 0, t: at(c, 1, 0.08) },
    { i: 4, t: at(c, 1, 0.58) },
  ];
  const keys = [
    { t: c.s(0) - 0.4, p: [1.4, 2.2, 8.4], l: [-0.4, 1.5, 0] },
    { t: c.e(0), p: [0.6, 2.0, 7.8], l: [-0.45, 1.45, 0] },
    { t: at(c, 1, 0.45), p: [-0.2, 1.9, 8.6], l: [0.1, 1.4, 0] },
    { t: c.e(1) + 0.5, p: [1.0, 1.8, 8.8], l: [0.55, 1.35, 0] },
  ];
  return {
    scene,
    update(t) {
      glide(keys, t, 38);
      // Which tap is current (the last one started), and the stick at its column.
      let cur = taps[0];
      for (const tp of taps) if (t > tp.t - 0.8) cur = tp;
      const cc = cols[cur.i];
      const hp = new V3(cc.x, 0.35 + cc.h * 0.55, cc.r + 0.01);
      aimStick(st, hp, new V3(0.25, 0, -1).normalize(), t < cur.t ? 1 - k(t, cur.t - 0.4, cur.t) : k(t, cur.t, cur.t + 0.4) * 0.7);
      st.visible = t > taps[0].t - 1.2;
      cols.forEach((cl, i) => {
        let w = 0;
        for (const tp of taps) if (tp.i === i && t > tp.t) w = wobble(cl, t, tp.t, 0.05, i === 0 ? 2.2 : 0.9);
      });
      rip(t, cur.t, new V3(cc.x, hp.y, 0), 0.12, 0.7);
      // Line 8: the two columns compared (length and thickness).
      const cmp = win(t, at(c, 0, 0.4), c.e(0) + 0.2, 0.25, 0.2);
      ui.label("l", "நீளம் வேற", new V3(cols[0].x, 0.35 + cols[0].h + 0.2, 0), cmp);
      ui.label("th", "தடிமன் வேற", new V3(cols[1].x + 0.02, 0.35 + cols[1].h + 0.2, 0), win(t, at(c, 0, 0.55), c.e(0) + 0.2, 0.25, 0.2), "cool");
      // Line 9: long → slow wave, low note; short → fast wave, high note.
      const lo = win(t, taps[1].t + 0.05, at(c, 1, 0.52), 0.25, 0.2);
      const hi = win(t, taps[2].t + 0.05, c.e(1) + 0.4, 0.25, 0.2);
      ui.label("lo", "கீழ் ஸ்வரம்", new V3(cols[0].x, 0.35 + cols[0].h + 0.2, 0), lo, "cool");
      ui.label("hi", "மேல் ஸ்வரம்", new V3(cols[4].x, 0.35 + cols[4].h + 0.2, 0), hi, "hot");
      ui.draw.push((X, tt) => {
        const p = screen(hp);
        noteBurst(X, p.x, p.y, t, cur.t, 2, 3 + cur.i, 64);
        wave(X, 540, 400, 560, 60, 1.5, -tt * 5, lo, "#2f9be8");
        wave(X, 540, 400, 560, 40, 7, -tt * 24, hi, "#ef3b2c");
        // Dimension bars on line 8: the height of the first two columns.
        if (cmp > 0.01)
          for (const j of [0, 1]) {
            const a = screen(new V3(cols[j].x - 0.28, 0.35, 0.1)), b = screen(new V3(cols[j].x - 0.28, 0.35 + cols[j].h, 0.1));
            X.save();
            X.globalAlpha = cmp;
            X.strokeStyle = j ? "#2f9be8" : "#ff9f1c";
            X.lineWidth = 8;
            X.beginPath();
            X.moveTo(a.x, a.y);
            X.lineTo(b.x, b.y);
            X.moveTo(a.x - 16, a.y);
            X.lineTo(a.x + 16, a.y);
            X.moveTo(b.x - 16, b.y);
            X.lineTo(b.x + 16, b.y);
            X.stroke();
            X.restore();
          }
      });
    },
  };
}

// ───────────── 10–11. tune: tap round the cluster: ச ரி க ம; then the sculptor tuning ─────────────
function tune(c) {
  const scene = new THREE.Scene();
  const pl = mandapa(scene);
  const st = stick(scene);
  const rip = ripples(scene);
  const order = [3, 2, 1, 0]; // left → right across the front
  const SW = ["ச", "ரி", "க", "ம"];
  const COLORS = ["#ff9f1c", "#2f9be8", "#22b04b", "#ef3b2c"];
  const taps = order.map((i, j) => ({ i, t: at(c, 0, 0.35 + j * 0.05), sw: SW[j], color: COLORS[j] }));
  const sculptor = person("Worker_Male", { height: 1.72, colors: { Skin: SKIN.brown, Vest: 0xff8a1f, Hat: 0xffffff, Shirt: 0xf3efe6, Pants: 0x8a3b2a } });
  const tc = pl.cols[0];
  const sp = [tc.base.x + 0.6, 0, tc.base.z + 0.06];
  sculptor.group.position.set(...sp);
  face(sculptor, sp, [tc.base.x, 0, tc.base.z + 0.06]);
  scene.add(sculptor.group);
  const chips = dots(scene, 24, mats().chip, 0.025, 8);
  chips.castShadow = false;
  const tS = c.s(1);
  const keys = [
    { t: c.s(0) - 0.4, p: [0.9, 3.0, 7.6], l: [0, 1.75, 0] },
    { t: c.e(0), p: [-0.4, 2.8, 7.0], l: [0, 1.75, 0] },
    { t: at(c, 1, 0.3), p: [-0.6, 2.4, 7.0], l: [0.6, 1.6, 0] },
    { t: c.e(1) + 0.5, p: [-1.1, 2.3, 6.4], l: [0.6, 1.6, 0] },
  ];
  return {
    scene,
    update(t) {
      glide(keys, t, 38);
      const line2 = t > c.e(0) + 0.2;
      // Line 10: the stick hops along the front columns.
      st.visible = !line2;
      let cur = taps[0];
      for (const tp of taps) if (t > tp.t - 0.15) cur = tp;
      const col = pl.cols[cur.i];
      const dir = new V3(-Math.cos(col.a), 0, -Math.sin(col.a));
      const hp = col.base.clone().add(new V3(0, 1.0, 0)).addScaledVector(dir, -col.r);
      aimStick(st, hp, dir, t < cur.t ? 1 - k(t, cur.t - 0.2, cur.t) : k(t, cur.t, cur.t + 0.25) * 0.6);
      pl.cols.forEach((cl) => cl.pivot.quaternion.identity());
      for (const tp of taps) if (t > tp.t) wobble(pl.cols[tp.i], t, tp.t, 0.04, 0.6);
      rip(t, cur.t, col.base.clone().add(new V3(0, 1.0, 0)), 0.1, 0.5);
      // Line 11: the sculptor chisels, then taps to listen.
      if (line2) {
        const d0 = sculptor.duration("Punch") || 1;
        const ph = fract((t - tS) / 0.8);
        const on = t < at(c, 1, 0.75);
        sculptor.blend(on ? [["Punch", ph * d0, 0.8], ["Idle", t, 0.2]] : [["Idle", t, 1]]);
        for (let i = 0; i < 24; i++) {
          const u = fract((t - tS) * 1.2 + hash(i, 9));
          if (!on) {
            setDot(chips, i, 0, -99, 0, 0.0001);
            continue;
          }
          const a = tc.a + (hash(i, 10) - 0.5) * 1.6;
          setDot(chips, i, tc.base.x + Math.cos(a) * u * 0.6, 1.3 + u * 0.3 - u * u * 1.1, tc.base.z + Math.sin(a) * u * 0.6, 1);
        }
      } else {
        sculptor.pose("Idle", t);
        for (let i = 0; i < 24; i++) setDot(chips, i, 0, -99, 0, 0.0001);
      }
      chips.instanceMatrix.needsUpdate = true;
      sculptor.group.visible = line2 || t < c.s(0);
      ui.label("say", "இப்படி இருக்கலாம்", tc.base.clone().add(new V3(0, pl.h + 0.2, 0)), win(t, at(c, 1, 0.35), c.e(1) + 0.4, 0.25, 0.2), "cool");
      ui.draw.push((X, tt) => {
        for (const tp of taps) {
          const a = win(t, tp.t, at(c, 0, 0.92), 0.12, 0.25);
          if (a < 0.01) continue;
          const p = screen(pl.cols[tp.i].base.clone().add(new V3(0, pl.h + 0.35 + taps.indexOf(tp) * 0.3, 0)));
          X.save();
          X.globalAlpha = Math.min(1, a * 1.5);
          X.translate(p.x, p.y);
          const s = 0.8 + 0.25 * Math.sin(clamp01((t - tp.t) * 4) * Math.PI);
          X.scale(s, s);
          X.beginPath();
          X.arc(0, 0, 78, 0, 7);
          X.fillStyle = tp.color;
          X.fill();
          X.lineWidth = 10;
          X.strokeStyle = "#ffffff";
          X.stroke();
          X.fillStyle = "#ffffff";
          X.font = '80px "Head"';
          X.textAlign = "center";
          X.textBaseline = "middle";
          X.fillText(tp.sw, 0, 6);
          X.restore();
        }
        // "A whole song": notes swirl up after the last tap.
        const tl0 = taps[3].t + 0.3;
        for (let i = 0; i < 6; i++) {
          const u = (t - tl0 - i * 0.12) / 1.6;
          if (u <= 0 || u >= 1) continue;
          const ang = i * 1.05 + u * 2.2;
          note(X, 540 + Math.cos(ang) * (180 + u * 140), 760 - u * 380 + Math.sin(ang) * 60, 66, Math.sin(u * Math.PI) * 1.3, COLORS[i % 4], i % 2 === 0);
        }
        // Line 11: a question mark: nobody knows exactly how.
        const qa = win(t, at(c, 1, 0.5), c.e(1) + 0.4, 0.2, 0.2);
        if (qa > 0.01) {
          X.save();
          X.globalAlpha = Math.min(1, qa * 1.5);
          X.font = '200px "Pop"';
          X.textAlign = "center";
          X.lineWidth = 20;
          X.lineJoin = "round";
          X.strokeStyle = "#14213d";
          X.strokeText("?", 250, 520);
          X.fillStyle = "#ffd23c";
          X.fillText("?", 250, 520);
          X.restore();
        }
      });
    },
  };
}

// ───────────── 12. hampi: the Ranga mantapa wide, a stone chariot, "56" ─────────────
function hampi(c) {
  const M = mats();
  const scene = new THREE.Scene();
  outdoor(scene, { target: [0, 1.5, 0], box: 9, sun: [10, 12, 9], power: 2.9 });
  scene.fog = new THREE.Fog(0xd4ecff, 40, 110);
  // Three-tier platform.
  box(8.8, 0.5, 6.8, M.granite, 0, 0.25, 0, scene);
  box(8.2, 0.45, 6.2, M.floor, 0, 0.72, 0, scene);
  // Carved band (a row of small reliefs).
  for (let i = 0; i < 16; i++) box(0.32, 0.22, 0.05, M.boulder2, -3.75 + i * 0.5, 0.25, 3.42, scene);
  // Steps up at the front.
  for (let i = 0; i < 3; i++) box(1.6, 0.32, 0.4, M.granite, 0, 0.16 + i * 0.3, 3.95 - i * 0.35, scene);
  // A grid of musical pillars (smaller clusters).
  const proto = musicPillar({ n: 6, ring: 0.32, core: 0.17, h: 2.3, colR: 0.06, plinth: 0.95 });
  for (let ix = 0; ix < 4; ix++)
    for (let iz = 0; iz < 3; iz++) {
      const g = ix === 0 && iz === 0 ? proto.group : proto.group.clone();
      g.position.set(-3.0 + ix * 2.0, 0.95, -2.0 + iz * 2.0);
      scene.add(g);
    }
  // Roof slab with a deep eave.
  const roofY = 0.95 + proto.top;
  box(8.6, 0.3, 6.6, M.granite, 0, roofY + 0.15, 0, scene);
  box(9.4, 0.12, 7.4, M.granite, 0, roofY + 0.02, 0, scene);
  box(7.6, 0.35, 5.6, M.granite, 0, roofY + 0.45, 0, scene);
  // The stone chariot in front-left (Hampi's icon), a toy version.
  const ch = new THREE.Group();
  const cb = (w, h, d, x, y, z, m = M.granite) => {
    const o = mesh(new THREE.BoxGeometry(w, h, d), m);
    o.position.set(x, y, z);
    ch.add(o);
  };
  cb(2.0, 0.5, 1.6, 0, 0.55, 0);
  cb(1.7, 0.9, 1.3, 0, 1.25, 0);
  cb(1.9, 0.18, 1.5, 0, 1.79, 0);
  cb(1.3, 0.5, 1.0, 0, 2.13, 0);
  cb(0.9, 0.4, 0.7, 0, 2.58, 0);
  const dome = mesh(new THREE.SphereGeometry(0.42, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2), M.granite);
  dome.position.y = 2.78;
  ch.add(dome);
  for (const s of [-1, 1]) {
    const wh = mesh(new THREE.CylinderGeometry(0.55, 0.55, 0.16, 28), M.boulder2);
    wh.rotation.x = Math.PI / 2;
    wh.position.set(0, 0.55, s * 0.88);
    ch.add(wh);
    const hub = mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.2, 16), M.granite);
    hub.rotation.x = Math.PI / 2;
    hub.position.set(0, 0.55, s * 0.9);
    ch.add(hub);
  }
  ch.position.set(-3.2, 0, 6.4);
  ch.rotation.y = 0.9;
  scene.add(ch);
  palm(scene, 6.0, 3, 5.5, 7);
  palm(scene, -7.0, -3, 5, 8);
  // Two visitors on the front steps for scale.
  const v1 = person("Casual_Female", { height: 1.6, colors: { Skin: SKIN.wheat, Shirt: 0xe2456a, Pants: 0x24324f, Hair: 0x1a1210 } });
  v1.group.position.set(1.4, 0, 4.6);
  v1.group.rotation.y = -0.4;
  scene.add(v1.group);
  const v2 = person("Casual_Male", { height: 1.7, colors: { Skin: SKIN.brown, Shirt: 0xf2c14a, Pants: 0x3b4252, Hair: 0x1a1210 } });
  v2.group.position.set(2.2, 0, 4.9);
  v2.group.rotation.y = -0.8;
  scene.add(v2.group);
  const tPop = at(c, 0, 0.3);
  const keys = [
    { t: c.s(0) - 0.6, p: [-9, 6.5, 19], l: [-0.6, 1.6, 1.5] },
    { t: c.e(0) + 0.6, p: [-4, 5.5, 20], l: [-0.4, 1.7, 1.6] },
  ];
  return {
    scene,
    update(t) {
      glide(keys, t, 40);
      v1.pose("Idle", t);
      v2.pose("Idle", t + 0.7);
      const n = Math.round(56 * k(t, c.s(0) + 0.1, tPop));
      ui.label("v", "விட்டலர் கோயில், ஹம்பி", new V3(1.5, 0.95, 3.1), win(t, c.s(0) + 0.2, c.e(0) + 0.4, 0.25, 0.2));
      ui.label("age", "500+ வருஷம்", new V3(-3.2, 3.2, 6.4), win(t, at(c, 0, 0.7), c.e(0) + 0.4, 0.25, 0.2), "good");
      ui.draw.push((X, tt) => {
        bigNum(X, String(n), 540, 400, win(t, c.s(0) + 0.05, c.e(0) + 0.4, 0.2, 0.2), 170, "இசைத் தூண்கள்");
        sparkles(X, 540, 360, 200, win(t, tPop - 0.05, tPop + 1.0, 0.1, 0.4), tt, 8, 12);
      });
    },
  };
}

// ───────────── 13. nellai: a Tamil temple, one pillar with 48 small columns from one stone ─────────────
function nellai(c) {
  const M = mats();
  const scene = new THREE.Scene();
  outdoor(scene, { boulders: false, target: [0, 1.6, 0], box: 4 });
  scene.fog = new THREE.Fog(0xd4ecff, 30, 90);
  const fl = mesh(new THREE.BoxGeometry(14, 0.3, 10), M.floor);
  fl.position.set(0, -0.15, -2);
  scene.add(fl);
  // Gopuram behind: stacked tiers, cream with terracotta and blue bands, a barrel top with gold kalasams.
  const gp = new THREE.Group();
  gp.add(box(7.5, 3.2, 3.4, M.granite, 0, 1.6, 0));
  let y = 3.2;
  for (let i = 0; i < 7; i++) {
    const w = 7 - i * 0.78, d = 3.1 - i * 0.28, h = 1.25;
    gp.add(box(w, h, d, i % 2 ? M.cream : M.terra, 0, y + h / 2, 0));
    gp.add(box(w + 0.2, 0.14, d + 0.2, i % 2 ? M.blue : M.cream, 0, y + h, 0));
    // Little niches along the front.
    for (let j = 0; j < 5 - Math.floor(i / 2); j++) gp.add(box(0.36, 0.55, 0.06, M.blue, (j - (4 - Math.floor(i / 2)) / 2) * (w / (5.2 - Math.floor(i / 2))), y + h * 0.5, d / 2 + 0.03));
    y += h;
  }
  const barrel = mesh(new THREE.CylinderGeometry(0.9, 0.9, 1.9, 24, 1, false, 0, Math.PI), M.terra);
  barrel.rotation.z = Math.PI / 2;
  barrel.rotation.y = Math.PI / 2;
  barrel.position.set(0, y, 0);
  gp.add(barrel);
  for (let j = -2; j <= 2; j++) {
    const kl = mesh(new THREE.SphereGeometry(0.16, 14, 10), M.gold);
    kl.position.set(j * 0.38, y + 1.05, 0);
    gp.add(kl);
  }
  gp.position.set(0.8, 0, -13);
  scene.add(gp);
  // The pillar: a big core with 48 thin columns round it.
  const pl = musicPillar({ n: 48, ring: 0.74, core: 0.45, h: 2.4, colR: 0.03, plinth: 1.95 });
  scene.add(pl.group);
  const kid = person("Casual_Female", { height: 1.5, colors: { Skin: SKIN.brown, Shirt: 0x8e44ad, Pants: 0xf2c14a, Hair: 0x1a1210 } });
  kid.group.position.set(-1.35, 0, 1.6);
  kid.group.rotation.y = 2.5;
  scene.add(kid.group);
  // Columns pop in one by one (counted to 48).
  const t0 = at(c, 0, 0.3), t1 = at(c, 0, 0.62);
  const order = pl.cols.map((cl, i) => i).sort((a, b) => ((pl.cols[a].a - Math.PI / 2 + Math.PI * 4) % (Math.PI * 2)) - ((pl.cols[b].a - Math.PI / 2 + Math.PI * 4) % (Math.PI * 2)));
  const keys = [
    { t: c.s(0) - 0.6, p: [-1.5, 4.5, 15], l: [0.4, 5.2, -8] },
    { t: at(c, 0, 0.32), p: [1.6, 2.9, 9.8], l: [-0.15, 2.4, -1] },
    { t: c.e(0) + 0.6, p: [0.9, 2.6, 8.8], l: [-0.2, 2.1, -0.5] },
  ];
  return {
    scene,
    update(t) {
      glide(keys, t, 38);
      kid.pose("Idle", t);
      const u = k(t, t0, t1);
      const shown = t < t0 - 0.6 ? 48 : Math.round(48 * clamp01((t - t0) / (t1 - t0)));
      order.forEach((ci, j) => {
        const cl = pl.cols[ci];
        const a = clamp01((t - (t0 + ((t1 - t0) * j) / 48)) / 0.15);
        const on = t < t0 - 0.6 ? 1 : a;
        cl.pivot.visible = on > 0.01;
        cl.pivot.scale.set(1, Math.max(0.01, on), 1);
      });
      ui.label("nel", "நெல்லையப்பர் கோயில், திருநெல்வேலி", new V3(0.8, 9, -13), win(t, c.s(0) + 0.1, at(c, 0, 0.32), 0.25, 0.2));
      ui.label("one", "ஒரே கல்லு", new V3(0, 1.3, 1.0), win(t, t1 + 0.1, c.e(0) + 0.4, 0.25, 0.2), "good");
      ui.draw.push((X, tt) => {
        bigNum(X, String(t < t0 ? 0 : shown), 540, 400, win(t, t0 - 0.2, c.e(0) + 0.4, 0.2, 0.2), 170, "குட்டி தூண்கள்");
        sparkles(X, 540, 900, 240, win(t, t1 - 0.05, t1 + 1.0, 0.1, 0.4), tt, 9, 14);
      });
    },
  };
}

// ───────────── 14. ban: worn columns, a rope barricade, a red cross on the tap ─────────────
function ban(c) {
  const M = mats();
  const scene = new THREE.Scene();
  const pl = mandapa(scene);
  // Scuff marks on the front columns.
  const scuffs = [];
  for (const ci of [1, 2, 3]) {
    const cl = pl.cols[ci];
    for (let j = 0; j < 3; j++) {
      const s = mesh(new THREE.SphereGeometry(cl.r * 0.72, 12, 8), M.scuff, false);
      s.scale.set(1, 1.7, 1);
      s.position.set(Math.cos(cl.a) * cl.r * 0.42, 0.75 + j * 0.2 + hash(ci, j) * 0.1, Math.sin(cl.a) * cl.r * 0.42);
      cl.pivot.add(s);
      scuffs.push(s);
    }
  }
  // Barricade: three brass posts and a red rope in front of the pillar.
  const posts = [[-1.1, 1.25], [0, 1.45], [1.1, 1.25]];
  for (const [x, z] of posts) {
    const p = mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.95, 12), M.brass);
    p.position.set(x, 0.475, z);
    scene.add(p);
    const b = mesh(new THREE.CylinderGeometry(0.16, 0.18, 0.05, 20), M.brass);
    b.position.set(x, 0.025, z);
    scene.add(b);
    const k0 = mesh(new THREE.SphereGeometry(0.06, 14, 10), M.brass);
    k0.position.set(x, 0.97, z);
    scene.add(k0);
  }
  for (let s = 0; s < 2; s++) {
    const [a, b] = [posts[s], posts[s + 1]];
    const curve = new THREE.QuadraticBezierCurve3(new V3(a[0], 0.9, a[1]), new V3((a[0] + b[0]) / 2, 0.62, (a[1] + b[1]) / 2), new V3(b[0], 0.9, b[1]));
    scene.add(mesh(new THREE.TubeGeometry(curve, 20, 0.025, 8), M.rope));
  }
  const kid = person("Casual_Male", { height: 1.55, colors: { Skin: SKIN.brown, Shirt: 0x2fa36b, Pants: 0x24324f, Hair: 0x1a1210 } });
  const stand = [1.0, 0, 1.85];
  kid.group.position.set(...stand);
  face(kid, stand, [0.3, 0, 0.2]);
  scene.add(kid.group);
  const tScuff0 = at(c, 0, 0.08), tScuff1 = at(c, 0, 0.45);
  const tReach = at(c, 0, 0.68);
  const keys = [
    { t: c.s(0) - 0.4, p: [-1.0, 2.1, 5.8], l: [0.4, 1.45, 0.3] },
    { t: at(c, 0, 0.5), p: [-1.4, 2.3, 6.9], l: [0.55, 1.5, 0.5] },
    { t: c.e(0) + 0.5, p: [-1.8, 2.5, 7.9], l: [0.6, 1.55, 0.6] },
  ];
  return {
    scene,
    update(t) {
      glide(keys, t, 38);
      M.scuff.opacity = 0.55 * k(t, tScuff0, tScuff1);
      // He reaches out to tap, then stops (holds back) when the cross comes.
      const d = kid.duration("Punch") || 1;
      const reach = win(t, tReach - 0.5, tReach + 0.5, 0.3, 0.35) * 0.55;
      kid.blend(reach > 0.01 ? [["Punch", Math.min(t - tReach + d * 0.3, d * 0.3), reach], ["Idle", t, 1 - reach]] : [["Idle", t, 1]]);
      ui.label("dmg", "சேதம்", pl.cols[2].base.clone().add(new V3(0, 1.3, 0.1)), win(t, at(c, 0, 0.25), at(c, 0, 0.62), 0.25, 0.2), "hot");
      ui.label("no", "தட்டக்கூடாது", new V3(0, 1.05, 1.45), win(t, at(c, 0, 0.74), c.e(0) + 0.4, 0.25, 0.2), "hot");
      ui.draw.push((X) => cross(X, 540, 420, 170, win(t, at(c, 0, 0.72), c.e(0) + 0.4, 0.15, 0.2)));
    },
  };
}

// ───────────── 15. name: the pillar, notes all round, the name tag ─────────────
function nameScene(c) {
  const scene = new THREE.Scene();
  const pl = mandapa(scene);
  const tName = at(c, 0, 0.55);
  const keys = [
    { t: c.s(0) - 0.5, p: [-2.8, 2.6, 8.0], l: [0, 1.95, 0] },
    { t: c.e(0) + 0.6, p: [1.8, 2.4, 8.4], l: [0, 1.9, 0] },
  ];
  return {
    scene,
    update(t) {
      glide(keys, t, 40);
      pl.cols.forEach((cl, i) => wobble(cl, t, c.s(0) + i * 0.18, 0.02, 0.5));
      const a = win(t, tName, c.e(0) + 0.5, 0.2, 0.2);
      ui.draw.push((X, tt) => {
        for (let i = 0; i < 8; i++) {
          const ang = (i / 8) * Math.PI * 2 + tt * 0.6;
          const r = 300 + 30 * Math.sin(tt * 2 + i);
          note(X, 540 + Math.cos(ang) * r, 880 + Math.sin(ang) * r * 0.75, 64, win(t, c.s(0) + 0.1 + i * 0.08, c.e(0) + 0.5, 0.3, 0.2), ["#ff9f1c", "#2f9be8", "#ef3b2c", "#22b04b"][i % 4], i % 2 === 1);
        }
        sparkles(X, 540, 900, 300, a, tt, 10, 31);
        nameTag(X, "இசைத் தூண்கள்", 540, 400, a);
      });
    },
  };
}

/** Thumbnail: the pillar in the name shot (no labels), with the title centred on it. */
export const THUMB = {
  at: 69.55,
  y: 130,
  lines: [
    { text: "கல் தூண் <em>பாடுமா?</em>", kind: "ink", size: 124 },
    { text: "தட்டினா <em>ஸ்வரம்!</em>", kind: "banner", size: 100 },
    { text: "வாங்க <em>பாக்கலாம்</em>", kind: "banner", size: 72, y: 0, color: "#0b1d4a", stroke: "#030a1f", tilt: 0.025 },
  ],
};

export const SCENES = {
  hook: (c, tl) => hero(c, tl, "start"),
  carve,
  tap,
  pitch,
  tune,
  hampi,
  nellai,
  ban,
  name: nameScene,
  outro: (c, tl) => hero(c, tl, "end"),
};
