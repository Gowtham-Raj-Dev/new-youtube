/**
 * Ulagam Ippo 30 "Dragon Earthquake Detector": Zhang Heng's seismoscope (China, 132 CE).
 * Build-it story: quakes far away were only known days later → let's build an alarm: a big bronze jar,
 * 8 dragons for 8 directions, a bronze ball in each mouth, 8 open-mouthed toads below → inside, a
 * pendulum (the researchers' idea; the real inside is lost) → a faraway quake barely shakes the ground,
 * the pendulum leans that way, pushes one dragon's ball out → it drops into a toad: that's the direction →
 * the court story (no one felt it; a messenger came days later) → its name, made by Zhang Heng.
 *
 * Sets: a Han courtyard with the jar on a round plinth (hook/outro, build, court, name), the jar cut open
 * (inside), a wide landscape with a far town and the capital (quake). People: Quaternius CC0.
 */
import { THREE, V3, ui, camera, W, H, clamp01, ease, lerp, k, win, fract, hash, sky, lights, box, vessel, sprites, setSprite, glide, tex } from "/core.js";
import { loadPeople, person, SKIN } from "/kit/people.js";
import { cross, tick, arrow, sparkles, nameTag } from "/kit/icons.js";

export async function preload() {
  await loadPeople(["Casual_Male"]);
}

// ───────────── shared bits ─────────────
const at = (c, i, f) => c.s(i) + (c.e(i) - c.s(i)) * f;
const screen = (v) => {
  const p = v.clone().project(camera);
  return { x: ((p.x + 1) / 2) * W, y: ((1 - p.y) / 2) * H };
};
const std = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.55, metalness: 0, ...o });
const mesh = (g, m, shadow = true) => {
  const o = new THREE.Mesh(g, m);
  o.castShadow = o.receiveShadow = shadow;
  return o;
};
let MAT = null;
function mats() {
  if (MAT) return MAT;
  const tiles = tex(512, (g, s) => {
    g.fillStyle = "#eadcc3";
    g.fillRect(0, 0, s, s);
    for (let i = 0; i < 4; i++)
      for (let j = 0; j < 4; j++) {
        g.fillStyle = (i + j) % 2 ? "#e3d2b4" : "#efe3cc";
        g.fillRect(i * 128 + 3, j * 128 + 3, 122, 122);
      }
    g.strokeStyle = "rgba(140,110,80,.35)";
    g.lineWidth = 4;
    for (let i = 0; i <= 4; i++) {
      g.beginPath();
      g.moveTo(i * 128, 0);
      g.lineTo(i * 128, s);
      g.moveTo(0, i * 128);
      g.lineTo(s, i * 128);
      g.stroke();
    }
  }, { repeat: [14, 14] });
  MAT = {
    bronze: std(0xc98a35, { metalness: 0.55, roughness: 0.32 }),
    bronzeCut: std(0x8a5a24, { roughness: 0.7, side: THREE.DoubleSide }),
    gold: std(0xe8b84a, { metalness: 0.6, roughness: 0.28 }),
    ball: std(0xf0c75a, { metalness: 0.7, roughness: 0.18 }),
    toad: std(0x9c6a2a, { metalness: 0.5, roughness: 0.38 }),
    mouth: std(0x2a1608, { roughness: 0.9 }),
    eye: std(0xffffff, { roughness: 0.3 }),
    pupil: std(0x111111, { roughness: 0.3 }),
    floor: std(0xffffff, { map: tiles, roughness: 0.85 }),
    plinth: std(0xb8a287, { roughness: 0.85 }),
    plinthTop: std(0xc9b597, { roughness: 0.8 }),
    pillar: std(0xc8322b, { roughness: 0.55 }),
    roof: std(0x34465e, { roughness: 0.6 }),
    roofEdge: std(0x26344a, { roughness: 0.6 }),
    hallWall: std(0xf3e6cc, { roughness: 0.85 }),
    stone: std(0xbfae96, { roughness: 0.9 }),
    door: std(0x7a2a1c, { roughness: 0.7 }),
    grass: std(0x8cc865, { roughness: 0.95 }),
    road: std(0xd9bf8c, { roughness: 0.95 }),
    trunk: std(0x7a5030, { roughness: 0.9 }),
    leaf: std(0x4aa64e, { roughness: 0.8 }),
    hill: std(0x6fb35a, { roughness: 0.95 }),
    house: std(0xf0dfc0, { roughness: 0.85 }),
    lantern: std(0xe8382c, { roughness: 0.5 }),
    rod: std(0xb07a30, { metalness: 0.5, roughness: 0.35 }),
    wave: new THREE.MeshBasicMaterial({ color: 0xff8a3d, transparent: true, opacity: 0.6, depthWrite: false }),
  };
  return MAT;
}
const ROBE = { Skin: SKIN.light, Shirt: 0x2a6fdb, Pants: 0x1f3a6e, Hair: 0x161010 };
const ROBE2 = { Skin: SKIN.wheat, Shirt: 0xc8322b, Pants: 0x6b3a1e, Hair: 0x161010 };

// ───────────── the seismoscope: jar, 8 dragons with balls, 8 toads, a pendulum inside ─────────────
const PLINTH = 0.15;
const JAR = [[0, 0], [0.62, 0.02], [0.9, 0.25], [1.02, 0.7], [1.0, 1.15], [0.88, 1.55], [0.68, 1.82], [0.6, 1.95]];
const JAW_OPEN = 0.65;
/** A dragon clinging to the jar, head down and out (local +x = outward), a ball in its mouth. */
function dragon() {
  const M = mats();
  const g = new THREE.Group();
  const curve = new THREE.CatmullRomCurve3([new V3(0.42, 1.99, 0), new V3(0.68, 1.92, 0.07), new V3(0.9, 1.74, -0.06), new V3(1.03, 1.52, 0.05), new V3(1.08, 1.36, 0)]);
  g.add(mesh(new THREE.TubeGeometry(curve, 28, 0.065, 10), M.bronze));
  // Back spines.
  for (let i = 1; i < 6; i++) {
    const p = curve.getPoint(i / 6.5);
    const sp = mesh(new THREE.ConeGeometry(0.03, 0.1, 6), M.gold, false);
    sp.position.copy(p).add(new V3(0.02, 0.06, 0));
    g.add(sp);
  }
  const head = new THREE.Group();
  head.position.set(1.1, 1.34, 0);
  head.rotation.z = -0.55;
  head.scale.setScalar(1.4);
  const skull = mesh(new THREE.SphereGeometry(0.11, 20, 14), M.bronze);
  skull.scale.set(1.25, 1, 1);
  skull.position.set(0, 0.02, 0);
  head.add(skull);
  head.add(box(0.27, 0.08, 0.15, M.bronze, 0.17, 0.035, 0));
  const nose = mesh(new THREE.SphereGeometry(0.045, 12, 8), M.gold, false);
  nose.position.set(0.3, 0.07, 0);
  head.add(nose);
  const jaw = new THREE.Group();
  jaw.position.set(0.04, -0.03, 0);
  jaw.add(box(0.25, 0.045, 0.13, M.bronze, 0.12, -0.02, 0));
  head.add(jaw);
  for (const s of [-1, 1]) {
    const e = mesh(new THREE.SphereGeometry(0.034, 12, 8), M.eye, false);
    e.position.set(0.07, 0.1, s * 0.065);
    head.add(e);
    const p = mesh(new THREE.SphereGeometry(0.018, 10, 6), M.pupil, false);
    p.position.set(0.095, 0.105, s * 0.08);
    head.add(p);
    const horn = mesh(new THREE.ConeGeometry(0.026, 0.17, 8), M.gold, false);
    horn.position.set(-0.07, 0.13, s * 0.05);
    horn.rotation.z = 1.0;
    head.add(horn);
  }
  const ball = mesh(new THREE.SphereGeometry(0.075, 20, 14), M.ball);
  ball.position.set(0.3, -0.03, 0);
  head.add(ball);
  g.add(head);
  return { group: g, head, jaw, ball };
}
/** A squatting toad below a dragon, head up, mouth open to the sky. */
function toad() {
  const M = mats();
  const g = new THREE.Group();
  const body = mesh(new THREE.SphereGeometry(0.2, 20, 14), M.toad);
  body.scale.set(1.15, 0.72, 1.05);
  body.position.set(1.54, 0.14, 0);
  g.add(body);
  const head = mesh(new THREE.SphereGeometry(0.16, 20, 14), M.toad);
  head.position.set(1.38, 0.26, 0);
  g.add(head);
  const mouth = mesh(new THREE.CylinderGeometry(0.11, 0.09, 0.03, 20), M.mouth, false);
  mouth.position.set(1.36, 0.385, 0);
  g.add(mouth);
  const lip = mesh(new THREE.TorusGeometry(0.115, 0.024, 8, 24), M.toad, false);
  lip.rotation.x = Math.PI / 2;
  lip.position.set(1.36, 0.39, 0);
  g.add(lip);
  for (const s of [-1, 1]) {
    const e = mesh(new THREE.SphereGeometry(0.045, 12, 8), M.toad, false);
    e.position.set(1.45, 0.36, s * 0.09);
    g.add(e);
    const p = mesh(new THREE.SphereGeometry(0.022, 10, 6), M.pupil, false);
    p.position.set(1.45, 0.4, s * 0.1);
    g.add(p);
    const fl = mesh(new THREE.CylinderGeometry(0.03, 0.04, 0.16, 8), M.toad, false);
    fl.position.set(1.33, 0.08, s * 0.12);
    g.add(fl);
    const bl = mesh(new THREE.SphereGeometry(0.09, 12, 8), M.toad, false);
    bl.scale.set(1.4, 0.55, 0.8);
    bl.position.set(1.64, 0.06, s * 0.17);
    g.add(bl);
  }
  return { group: g, mouth: new V3(1.36, 0.4, 0) };
}
/**
 * The whole instrument on its plinth. `cutaway`: the jar can open (front half away) and shows a pendulum
 * and 8 push rods inside. Dragon i points at angle a = i·π/4 (dir = (cos a, 0, sin a)).
 */
function seismoscope(scene, { cutaway = false } = {}) {
  const M = mats();
  const root = new THREE.Group();
  const plinth = mesh(new THREE.CylinderGeometry(1.95, 2.05, PLINTH, 64), M.plinth);
  plinth.position.y = PLINTH / 2;
  root.add(plinth);
  const dev = new THREE.Group();
  dev.position.y = PLINTH;
  root.add(dev);
  const jar = vessel(JAR, 0.06, { mat: M.bronze, cutMat: M.bronzeCut });
  dev.add(jar.group);
  for (const [y, r] of [[0.25, 0.92], [1.55, 0.9]]) {
    const band = mesh(new THREE.TorusGeometry(r, 0.03, 8, 64), M.gold, false);
    band.rotation.x = Math.PI / 2;
    band.position.y = y;
    jar.group.add(band);
  }
  // Lid: two halves so the front can go with the cut.
  const lidPts = [[0.0005, 0.44], [0.2, 0.42], [0.45, 0.31], [0.62, 0.13], [0.68, 0.0], [0.6, -0.02]].map(([x, y]) => new THREE.Vector2(x, y));
  const lidBack = mesh(new THREE.LatheGeometry(lidPts, 64, Math.PI / 2, Math.PI), M.bronze);
  const lidFront = mesh(new THREE.LatheGeometry(lidPts, 64, -Math.PI / 2, Math.PI), M.bronze);
  const knob = mesh(new THREE.SphereGeometry(0.1, 16, 10), M.gold);
  knob.position.y = 0.48;
  const lid = new THREE.Group();
  lid.add(lidBack, lidFront, knob);
  lid.position.y = 1.86;
  dev.add(lid);
  const dragons = [], toads = [];
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4;
    const d = dragon();
    d.group.rotation.y = -a;
    d.a = a;
    dev.add(d.group);
    dragons.push(d);
    const t = toad();
    t.group.rotation.y = -a;
    t.a = a;
    dev.add(t.group);
    toads.push(t);
  }
  let pend = null, rods = [];
  if (cutaway) {
    pend = new THREE.Group();
    pend.position.set(0, 1.9, 0);
    const rod = mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.0, 12), M.rod);
    rod.position.y = -0.5;
    const bob = mesh(new THREE.CylinderGeometry(0.2, 0.22, 0.45, 32), M.gold);
    bob.position.y = -1.15;
    const pin = mesh(new THREE.SphereGeometry(0.06, 12, 8), M.gold, false);
    pend.add(rod, bob, pin);
    dev.add(pend);
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4;
      const r = new THREE.Group();
      const bar = mesh(new THREE.BoxGeometry(0.7, 0.05, 0.05), M.rod, false);
      bar.position.x = 0.58;
      r.add(bar);
      const tip = mesh(new THREE.BoxGeometry(0.05, 0.36, 0.05), M.rod, false);
      tip.position.set(0.92, 0.17, 0);
      r.add(tip);
      r.rotation.y = -a;
      r.position.y = 0.78;
      r.a = a;
      dev.add(r);
      rods.push(r);
    }
  }
  scene.add(root);
  return { root, dev, jar, lid, lidFront, dragons, toads, pend, rods };
}
/** World position of dragon i's ball (resting in its mouth) and of toad i's mouth. */
function ballSpots(s, i) {
  s.root.updateMatrixWorld(true);
  const b = s.dragons[i].ball.getWorldPosition(new V3());
  const m = s.toads[i].mouth.clone().applyMatrix4(s.toads[i].group.matrixWorld);
  return { b, m };
}

// ───────────── the Han courtyard ─────────────
function tree(scene, x, z, s = 1) {
  const M = mats();
  const t = mesh(new THREE.CylinderGeometry(0.15 * s, 0.22 * s, 2 * s, 10), M.trunk);
  t.position.set(x, s, z);
  scene.add(t);
  for (let i = 0; i < 3; i++) {
    const b = mesh(new THREE.SphereGeometry((1.0 + hash(i, x) * 0.4) * s, 20, 14), M.leaf);
    b.position.set(x + (i - 1) * 0.6 * s, (2.3 + hash(i, z) * 0.6) * s, z + (hash(i, 3) - 0.5) * 0.6 * s);
    scene.add(b);
  }
}
/** A Han hall: stone base, red pillars, cream wall, a dark tiled roof with a ridge. */
function hall(scene, x, z, s = 1) {
  const M = mats();
  const g = new THREE.Group();
  g.add(box(14, 0.7, 6, M.stone, 0, 0.35, 0));
  g.add(box(4, 0.35, 1.4, M.stone, 0, 0.17, 3.6));
  g.add(box(12.6, 3.4, 0.3, M.hallWall, 0, 2.4, -1.6));
  g.add(box(2.2, 2.4, 0.1, M.door, 0, 1.9, -1.42));
  for (const wx of [-4, 4]) g.add(box(1.6, 1.2, 0.1, M.door, wx, 2.5, -1.42));
  for (let i = 0; i < 6; i++) {
    const p = mesh(new THREE.CylinderGeometry(0.2, 0.22, 3.4, 16), M.pillar);
    p.position.set(-5 + i * 2, 2.4, 1.6);
    g.add(p);
  }
  g.add(box(13.4, 0.3, 4.2, M.pillar, 0, 4.2, 0));
  for (const sgn of [-1, 1]) {
    const r = box(15.6, 0.22, 3.6, M.roof, 0, 5.05, sgn * 1.45);
    r.rotation.x = sgn * 0.5;
    g.add(r);
  }
  g.add(box(14.6, 0.35, 0.4, M.roofEdge, 0, 5.85, 0));
  for (const sx of [-1, 1]) {
    const orn = mesh(new THREE.ConeGeometry(0.22, 0.7, 8), M.roofEdge);
    orn.position.set(sx * 7.3, 6.1, 0);
    orn.rotation.z = -sx * 0.5;
    g.add(orn);
    const lan = mesh(new THREE.SphereGeometry(0.3, 16, 12), M.lantern);
    lan.scale.y = 1.25;
    lan.position.set(sx * 3, 3.6, 2.4);
    g.add(lan);
  }
  g.position.set(x, 0, z);
  g.scale.setScalar(s);
  scene.add(g);
  return g;
}
function courtyard(scene) {
  const M = mats();
  scene.background = sky("#4fa3f7", "#dcefff");
  scene.fog = new THREE.Fog(0xdcefff, 30, 80);
  const floor = mesh(new THREE.PlaneGeometry(70, 70), M.floor);
  floor.rotation.x = -Math.PI / 2;
  floor.castShadow = false;
  scene.add(floor);
  hall(scene, 0, -10);
  tree(scene, -8, -4, 1.1);
  tree(scene, 8.5, -5, 1.2);
  tree(scene, -10, 5, 1.0);
  for (const [x, z] of [[-6.5, -2.5], [6.5, -2.5]]) {
    box(0.5, 1.0, 0.5, M.stone, x, 0.5, z, scene);
    const l = mesh(new THREE.SphereGeometry(0.28, 14, 10), M.lantern);
    l.position.set(x, 1.25, z);
    scene.add(l);
  }
  return lights(scene, { sun: [4, 9, 7], target: [0, 1, 0], color: 0xfff3e0, power: 2.6, hemi: [0xffffff, 0x9a8a70, 0.9], box: 4, env: 0.6 });
}

// ───────────── 1 + 16. Hook and outro: one dragon close up, a red ring on its ball ─────────────
function hero(c, tl, mode) {
  const scene = new THREE.Scene();
  courtyard(scene);
  const s = seismoscope(scene);
  const I = 2; // the dragon facing the camera (+z)
  const { b } = ballSpots(s, I);
  const t0 = mode === "end" ? c.s(0) - 0.15 : 0;
  const keys = [{ t: t0, p: [2.4, 2.7, 8.6], l: [0, 1.05, 0.5] }, { t: c.e(0) + 0.3, p: [1.3, 2.2, 6.6], l: [0, 1.05, 0.6] }];
  return {
    scene,
    update(t) {
      glide(keys, t, 36);
      const a = win(t, at(c, 0, 0.4), c.e(0) + 0.8, 0.2, 0.3);
      if (a < 0.003) return;
      ui.draw.push((X, tt) => {
        const p = screen(b);
        const r = 95 * (1 + 0.06 * Math.sin(tt * 7));
        X.save();
        X.globalAlpha = a;
        X.lineWidth = 14;
        X.strokeStyle = "#ff2d20";
        X.shadowColor = "rgba(0,0,0,.35)";
        X.shadowBlur = 12;
        X.beginPath();
        X.arc(p.x, p.y, r * (0.7 + 0.3 * ease(a)), 0, Math.PI * 2);
        X.stroke();
        X.restore();
        arrow(X, p.x + r + 170, p.y - r - 150, Math.atan2(1, -1), 170, a, "#ff2d20", 30);
        sparkles(X, p.x, p.y, r * 1.6, a, tt, 7, 21);
      });
    },
  };
}

// ───────────── 2–3. Quakes far away; the news takes days to reach the capital ─────────────
function cnHouse(scene, x, z, s = 1, ry = 0) {
  const M = mats();
  const g = new THREE.Group();
  g.add(box(2.4, 1.6, 2, M.house, 0, 0.8, 0));
  for (const sgn of [-1, 1]) {
    const r = box(3.0, 0.14, 1.4, M.roof, 0, 1.95, sgn * 0.55);
    r.rotation.x = sgn * 0.55;
    g.add(r);
  }
  g.add(box(2.9, 0.16, 0.2, M.roofEdge, 0, 2.32, 0));
  g.add(box(0.6, 0.9, 0.06, M.door, 0, 0.45, 1.01));
  g.position.set(x, 0, z);
  g.rotation.y = ry;
  g.scale.setScalar(s);
  scene.add(g);
  return g;
}
const TOWN = new V3(0, 0, -52), CAP = new V3(0, 0, -8);
function quake(c) {
  const M = mats();
  const scene = new THREE.Scene();
  scene.background = sky("#4fa3f7", "#dcefff");
  scene.fog = new THREE.Fog(0xdcefff, 80, 190);
  lights(scene, { sun: [12, 30, 10], target: [0, 0, -24], color: 0xfff3e0, power: 2.8, hemi: [0xffffff, 0x8aa070, 0.95], box: 40, env: 0.6 });
  const ground = mesh(new THREE.PlaneGeometry(260, 260), M.grass);
  ground.rotation.x = -Math.PI / 2;
  ground.castShadow = false;
  scene.add(ground);
  const road = mesh(new THREE.PlaneGeometry(2.2, CAP.z - TOWN.z), M.road, false);
  road.rotation.x = -Math.PI / 2;
  road.position.set(0, 0.02, (CAP.z + TOWN.z) / 2);
  road.receiveShadow = true;
  scene.add(road);
  for (let i = 0; i < 14; i++) {
    const side = i % 2 ? 1 : -1;
    const h = mesh(new THREE.ConeGeometry(5 + hash(i, 1) * 5, 4 + hash(i, 2) * 6, 24), M.hill);
    h.position.set(side * (12 + hash(i, 3) * 14), 2, -70 + i * 6);
    scene.add(h);
  }
  for (let i = 0; i < 10; i++) tree(scene, (i % 2 ? 1 : -1) * (3 + hash(i, 5) * 4), -45 + i * 5, 0.8);
  // The far town: houses that shake.
  const houses = [];
  for (let i = 0; i < 7; i++) {
    const x = (i % 2 ? 1 : -1) * (2.4 + (i % 3) * 2.2), z = TOWN.z - 2 + Math.floor(i / 2) * 2.6;
    houses.push(cnHouse(scene, x, z, 1, (hash(i, 7) - 0.5) * 0.4));
  }
  // The capital near us: a palace hall.
  hall(scene, 0, CAP.z + 2, 0.9).rotation.y = Math.PI;
  const rings = [0, 1, 2].map(() => {
    const r = mesh(new THREE.TorusGeometry(1, 0.12, 6, 64), M.wave, false);
    r.rotation.x = Math.PI / 2;
    r.position.copy(TOWN).setY(0.15);
    scene.add(r);
    return r;
  });
  const dust = sprites(scene, 16, { color: 0xd8c3a0 });
  const man = person("Casual_Male", { height: 1.7, colors: ROBE2 });
  scene.add(man.group);
  const tQ0 = at(c, 0, 0.5), tQ1 = c.e(0) + 0.3;
  const keys = [
    { t: c.s(0) - 0.4, p: [14, 11, TOWN.z + 25], l: [0, 1.0, TOWN.z] },
    { t: c.e(0), p: [11, 9, TOWN.z + 21], l: [0, 1.0, TOWN.z] },
    { t: at(c, 1, 0.5), p: [7, 21, 32], l: [0, 0, -24] },
    { t: c.e(1) + 0.4, p: [6, 20, 34], l: [0, 0, -24] },
  ];
  return {
    scene,
    update(t) {
      glide(keys, t, 38);
      const q = win(t, tQ0, tQ1, 0.15, 0.4);
      houses.forEach((h, i) => {
        h.rotation.z = Math.sin(t * 38 + i) * 0.05 * q;
        h.position.y = Math.abs(Math.sin(t * 30 + i * 2)) * 0.12 * q;
      });
      rings.forEach((r, i) => {
        const u = fract((t - tQ0) * 0.5 + i / 3);
        const on = t > tQ0 ? 1 : 0;
        r.visible = on > 0;
        r.scale.setScalar(2 + u * 22);
        r.material.opacity = 0.6 * (1 - u) * on;
      });
      dust.forEach((d, i) => {
        const u = fract(t * 0.6 + hash(i, 2));
        setSprite(d, (hash(i, 3) - 0.5) * 12, 0.3 + u * 2.5, TOWN.z + (hash(i, 4) - 0.5) * 8, 1 + u * 1.5, q * 0.6 * Math.sin(u * Math.PI));
      });
      // The messenger sets off on the long road (line 3).
      const u = clamp01((t - c.s(1)) / (c.e(1) - c.s(1) + 0.5));
      man.group.visible = t > c.s(1) - 0.5;
      man.group.position.set(0.4, 0.02, TOWN.z + 6 + u * 10);
      man.pose("Walk", t);
      const aY = win(t, c.s(0) + 0.05, at(c, 0, 0.55), 0.25, 0.25);
      const yrs = Math.round(ease(clamp01((t - c.s(0) - 0.1) / 1.4)) * 1900);
      const aD = win(t, at(c, 1, 0.65), c.e(1) + 0.4, 0.2, 0.2);
      ui.draw.push((X) => {
        X.save();
        X.globalAlpha = aY;
        X.textAlign = "center";
        X.lineJoin = "round";
        X.lineWidth = 16;
        X.strokeStyle = "#14213d";
        X.font = '130px "Pop"';
        X.strokeText(yrs.toLocaleString("en-US"), 540, 400);
        X.fillStyle = "#ffffff";
        X.fillText(yrs.toLocaleString("en-US"), 540, 400);
        X.font = '66px "Head"';
        X.strokeText("வருஷம் முன்னாடி", 540, 500);
        X.fillStyle = "#ffd23c";
        X.fillText("வருஷம் முன்னாடி", 540, 500);
        X.restore();
        // The long road from the town to the capital, dotted, with an arrow.
        const a2 = win(t, at(c, 1, 0.3), c.e(1) + 0.4, 0.3, 0.2);
        if (a2 > 0.003) {
          const p0 = screen(TOWN.clone().add(new V3(0, 0.3, 6))), p1 = screen(CAP.clone().add(new V3(0, 0.3, -5)));
          X.save();
          X.globalAlpha = a2;
          X.setLineDash([22, 18]);
          X.lineWidth = 12;
          X.strokeStyle = "#ffffff";
          X.beginPath();
          X.moveTo(p0.x, p0.y);
          X.lineTo(p1.x, p1.y);
          X.stroke();
          X.restore();
          arrow(X, p1.x, p1.y - 70, Math.PI / 2, 70, a2, "#ffffff", 26);
        }
        bigText(X, "பல நாள்!", 540, 470, '110px "Head"', aD, "#ffd23c");
      });
      ui.label("far", "தூரத்துல", TOWN.clone().add(new V3(0, 3, 0)), win(t, at(c, 0, 0.6), at(c, 1, 0.4), 0.25, 0.2), "hot");
      ui.label("cap", "தலைநகரம்", CAP.clone().add(new V3(0, 5.6, 2)), win(t, at(c, 1, 0.45), c.e(1) + 0.4, 0.25, 0.2), "cool");

    },
  };
}

// ───────────── 4–7. Build it: the jar drops in, dragons, balls, toads ─────────────
function build(c) {
  const M = mats();
  const scene = new THREE.Scene();
  courtyard(scene);
  const s = seismoscope(scene);
  const ringG = new THREE.Group();
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4;
    const bar = mesh(new THREE.BoxGeometry(1.2, 0.02, 0.08), M.gold, false);
    bar.position.set(Math.cos(a) * 2.7, 0.02, Math.sin(a) * 2.7);
    bar.rotation.y = -a;
    ringG.add(bar);
  }
  scene.add(ringG);
  const man = person("Casual_Male", { height: 1.7, colors: ROBE });
  man.group.position.set(-2.6, 0, 1.2);
  man.group.rotation.y = 1.0;
  scene.add(man.group);
  const dust = sprites(scene, 10, { color: 0xd8c3a0 });
  const tJ0 = at(c, 0, 0.35), tJ1 = at(c, 0, 0.6);
  const tD = (i) => at(c, 1, 0.42 + i * 0.06);
  const tB = (i) => at(c, 2, 0.3 + i * 0.05);
  const tT = (i) => at(c, 3, 0.25 + i * 0.05);
  // Orbit round the jar the whole time.
  const keys = [];
  const T0 = c.s(0) - 0.4, T1 = c.e(3) + 0.4;
  for (let j = 0; j <= 6; j++) {
    const u = j / 6, t = lerp(T0, T1, u);
    const ang = 0.55 + u * 1.5, d = lerp(9.5, 7.6, u), y = lerp(3.4, 2.4, u);
    keys.push({ t, p: [Math.sin(ang) * d, y, Math.cos(ang) * d], l: [0, lerp(1.25, 1.0, u), 0] });
  }
  return {
    scene,
    update(t) {
      glide(keys, t, 36);
      const j = k(t, tJ0, tJ1);
      s.dev.position.y = PLINTH + (1 - j) * 6;
      s.jar.group.visible = s.lid.visible = j > 0.001;
      s.dragons.forEach((d, i) => {
        const p = k(t, tD(i), tD(i) + 0.3);
        d.group.visible = p > 0.01;
        d.group.scale.setScalar(Math.max(0.001, p * (1 + 0.2 * Math.sin(p * Math.PI))));
        const bp = k(t, tB(i), tB(i) + 0.25);
        d.ball.visible = bp > 0.01;
        d.ball.scale.setScalar(Math.max(0.001, bp * (1 + 0.4 * Math.sin(bp * Math.PI))));
      });
      s.toads.forEach((td, i) => {
        const p = k(t, tT(i), tT(i) + 0.3);
        td.group.visible = p > 0.01;
        td.group.scale.setScalar(Math.max(0.001, p * (1 + 0.2 * Math.sin(p * Math.PI))));
      });
      const r8 = k(t, tD(0), tD(7) + 0.3);
      ringG.visible = r8 > 0.01;
      ringG.scale.setScalar(Math.max(0.001, r8));
      const land = t > tJ1 ? win(t, tJ1, tJ1 + 1.2, 0.05, 0.8) : 0;
      dust.forEach((d, i) => {
        const a = hash(i, 3) * Math.PI * 2, u = clamp01((t - tJ1) / 1.2);
        setSprite(d, Math.cos(a) * (1.3 + u * 1.6), 0.2 + u * 0.4, Math.sin(a) * (1.3 + u * 1.6), 0.6 + u, land * 0.7);
      });
      man.pose("Idle", t);
      ui.label("jar", "வெண்கல ஜாடி", new V3(0, 2.5, 0), win(t, at(c, 1, 0.1), at(c, 1, 0.45), 0.25, 0.2));
      ui.label("dr", "8 ட்ராகன்", new V3(0, 2.0, 0.9), win(t, tD(7), c.e(1) + 0.3, 0.25, 0.2), "hot");
      ui.label("ball", "வெண்கல உருண்டை", ballSpots(s, 1).b, win(t, tB(7), c.e(2) + 0.3, 0.25, 0.2), "");
      ui.label("toad", "தவளை", ballSpots(s, 1).m, win(t, tT(7), c.e(3) + 0.4, 0.25, 0.2), "good");
      ui.draw.push((X, tt) => {
        const p = screen(new V3(0, 1.0, 0));
        sparkles(X, p.x, p.y, 300, win(t, tT(7), c.e(3) + 0.6, 0.15, 0.3), tt, 10, 5);
      });
    },
  };
}

// ───────────── 8–12. Inside: the pendulum; a faraway quake; the ball drops into a toad ─────────────
function inside(c) {
  const M = mats();
  const scene = new THREE.Scene();
  courtyard(scene);
  const s = seismoscope(scene, { cutaway: true });
  const I = 4; // the dragon pointing left (−x): the quake's side
  const { b: B0, m: M0 } = ballSpots(s, I);
  const fall = mesh(new THREE.SphereGeometry(0.105, 20, 14), M.ball);
  fall.visible = false;
  scene.add(fall);
  const front = (o) => Math.sin(o.a) > 0.05; // parts in the front half (towards the camera)
  const waves = [0, 1, 2, 3].map(() => {
    const r = mesh(new THREE.TorusGeometry(1, 0.05, 6, 64, Math.PI), M.wave, false);
    r.rotation.x = Math.PI / 2;
    r.rotation.z = Math.PI / 2;
    scene.add(r);
    return r;
  });
  const man = person("Casual_Male", { height: 1.7, colors: ROBE });
  man.group.position.set(2.7, 0, 0.6);
  man.group.rotation.y = -1.2;
  scene.add(man.group);
  const tO0 = at(c, 0, 0.1), tO1 = at(c, 0, 0.45);
  const tQ0 = at(c, 1, 0.1), tQ1 = c.e(3);
  const tL0 = at(c, 2, 0.3), tL1 = at(c, 2, 0.7);
  const tP0 = at(c, 3, 0.35), tP1 = at(c, 3, 0.65);
  const tF0 = at(c, 3, 0.88), tF1 = at(c, 4, 0.05);
  const keys = [
    { t: c.s(0) - 0.4, p: [3.2, 2.6, 7.6], l: [0, 1.1, 0] },
    { t: c.e(0), p: [1.2, 2.2, 6.4], l: [0, 1.15, 0] },
    { t: c.e(1), p: [0.3, 2.0, 6.0], l: [-0.2, 1.1, 0] },
    { t: c.e(2), p: [-0.6, 1.9, 5.4], l: [-0.5, 1.05, 0] },
    { t: at(c, 3, 0.7), p: [-1.3, 1.6, 4.6], l: [-0.95, 0.95, 0] },
    { t: c.e(4) + 0.4, p: [-1.0, 2.0, 5.8], l: [-1.0, 1.0, 0] },
  ];
  return {
    scene,
    update(t) {
      glide(keys, t, 36);
      // Line 8: the front half opens; the pendulum appears and sways a little.
      const o = k(t, tO0, tO1);
      s.jar.open(o);
      s.lidFront.visible = o < 0.3;
      s.dragons.forEach((d) => front(d) && ((d.group.visible = o < 0.5), d.group.scale.setScalar(Math.max(0.001, 1 - k(o, 0, 0.5)))));
      s.toads.forEach((td) => front(td) && ((td.group.visible = o < 0.5), td.group.scale.setScalar(Math.max(0.001, 1 - k(o, 0, 0.5)))));
      s.rods.forEach((r) => (r.visible = !front(r) && o > 0.3));
      // Line 9: a faraway quake: waves come from the left, the ground barely shakes.
      const q = win(t, tQ0, tQ1, 0.3, 0.4);
      waves.forEach((w, i) => {
        const u = fract((t - tQ0) * 0.45 + i / 4);
        w.visible = q > 0.01;
        w.scale.setScalar(0.6 + u * 2.2);
        w.position.set(-7 + u * 4.2, 0.03, 0.4);
        w.material.opacity = 0.6 * q;
      });
      s.root.position.x = Math.sin(t * 34) * 0.006 * q;
      // Line 10: the pendulum leans towards the left; line 11: it pushes the left rod; the jaw opens.
      const lean = k(t, tL0, tL1);
      s.pend.rotation.z = -0.32 * lean + Math.sin(t * 2.2) * 0.04 * (1 - lean) * o;
      const push = k(t, tP0, tP1);
      s.rods.forEach((r) => (r.position.x = r.a === Math.PI ? -0.12 * push : 0));
      s.dragons[I].jaw.rotation.z = -JAW_OPEN * push;
      // The ball falls into the toad's mouth (end of 11 → start of 12).
      const f = clamp01((t - tF0) / (tF1 - tF0));
      s.dragons[I].ball.visible = t < tF0;
      fall.visible = t >= tF0;
      fall.position.set(lerp(B0.x, M0.x, f), lerp(B0.y, M0.y + 0.02, f * f), lerp(B0.z, M0.z, f));
      man.pose("Idle", t);
      ui.label("pend", "ஊசல்", new V3(0, 0.95, 0), win(t, at(c, 0, 0.5), at(c, 1, 0.2), 0.25, 0.2), "cool");
      ui.label("light", "லேசா தான்", new V3(-2.5, 0.2, 0.4), win(t, at(c, 1, 0.25), c.e(1) + 0.2, 0.25, 0.2), "hot");
      ui.label("lean", "இந்த பக்கம் சாயுது", new V3(-0.3, 0.65, 0), win(t, tL1 - 0.1, c.e(2) + 0.2, 0.25, 0.2), "cool");
      ui.label("land", "இந்த பக்கம் தான்!", M0.clone().add(new V3(0, 0.05, 0)), win(t, at(c, 4, 0.55), c.e(4) + 0.4, 0.25, 0.2), "hot");
      ui.draw.push((X, tt) => {
        const pp = screen(new V3(0, 0.75, 0));
        bigText(X, "?", 870, 470, '150px "Pop"', win(t, at(c, 0, 0.6), c.e(0) + 0.3, 0.2, 0.2), "#ffd23c");
        arrow(X, pp.x + 40, pp.y, Math.PI, 170, win(t, tL0, c.e(2) + 0.2, 0.25, 0.2), "#2a6fdb", 26);
        const tp = screen(M0);
        sparkles(X, tp.x, tp.y, 110, win(t, tF1 - 0.05, tF1 + 1.0, 0.1, 0.4), tt, 8, 2);
        arrow(X, tp.x - 40, tp.y + 150, Math.PI, 200, win(t, at(c, 4, 0.55), c.e(4) + 0.4, 0.2, 0.2), "#ff2d20", 34);
        tick(X, 760, 400, 120, win(t, at(c, 4, 0.6), c.e(4) + 0.4, 0.15, 0.2));
      });
    },
  };
}
/** Big outlined words. */
function bigText(X, text, x, y, font, a, fill = "#ffffff", stroke = "#14213d") {
  if (a < 0.003) return;
  X.save();
  X.globalAlpha = a;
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

// ───────────── 13–14. At the court: a ball drops, nobody felt anything… then a messenger arrives ─────────────
function court(c) {
  const M = mats();
  const scene = new THREE.Scene();
  courtyard(scene);
  const s = seismoscope(scene);
  const I = 4;
  const { b: B0, m: M0 } = ballSpots(s, I);
  const fall = mesh(new THREE.SphereGeometry(0.105, 20, 14), M.ball);
  scene.add(fall);
  const off = person("Casual_Male", { height: 1.7, colors: ROBE });
  off.group.position.set(1.2, 0, 2.3);
  off.group.rotation.y = -0.4;
  scene.add(off.group);
  const msg = person("Casual_Male", { height: 1.68, colors: ROBE2 });
  scene.add(msg.group);
  const tF0 = at(c, 0, 0.12), tF1 = at(c, 0, 0.25), tX = at(c, 0, 0.78);
  const tW0 = at(c, 1, 0.05), tW1 = at(c, 1, 0.6), tOK = at(c, 1, 0.82);
  const keys = [
    { t: c.s(0) - 0.4, p: [-2.6, 2.2, 6.4], l: [-0.9, 0.9, 0.3] },
    { t: c.e(0), p: [-1.2, 2.6, 8.2], l: [-0.6, 1.1, 0.5] },
    { t: at(c, 1, 0.6), p: [-0.6, 3.0, 10.5], l: [-1.6, 1.0, 0.5] },
    { t: c.e(1) + 0.4, p: [-0.2, 3.1, 11], l: [-1.4, 1.1, 0.5] },
  ];
  return {
    scene,
    update(t) {
      glide(keys, t, 36);
      const f = clamp01((t - tF0) / (tF1 - tF0));
      s.dragons[I].ball.visible = t < tF0;
      s.dragons[I].jaw.rotation.z = t < tF0 ? 0 : -JAW_OPEN;
      fall.position.set(lerp(B0.x, M0.x, f), lerp(B0.y, M0.y + 0.02, f * f), lerp(B0.z, M0.z, f));
      off.pose("Idle", t);
      // The messenger walks in from the left (the side of the fallen ball).
      const w = k(t, tW0, tW1);
      msg.group.position.set(lerp(-9, -3.0, w), 0, lerp(1.2, 1.6, w));
      msg.group.rotation.y = Math.PI / 2 - 0.15;
      msg.group.visible = t > tW0 - 0.3;
      msg.blend(w < 0.999 ? [["Walk", t, 1]] : [["Idle", t, 1]]);
      const tp = screen(M0);
      ui.label("msg", "தூதுவர்", new V3(msg.group.position.x, 1.9, msg.group.position.z), win(t, at(c, 1, 0.3), at(c, 1, 0.75), 0.25, 0.2), "cool");
      ui.label("yes", "அங்க நிலநடுக்கம்!", new V3(msg.group.position.x, 1.9, msg.group.position.z), win(t, tOK - 0.05, c.e(1) + 0.4, 0.25, 0.2), "hot");
      ui.draw.push((X, tt) => {
        sparkles(X, tp.x, tp.y, 100, win(t, tF1 - 0.05, tF1 + 0.9, 0.1, 0.4), tt, 7, 6);
        const op = screen(new V3(1.2, 2.1, 2.3));
        bigText(X, "?", Math.min(870, op.x + 20), op.y - 10, '150px "Pop"', win(t, at(c, 0, 0.45), c.e(0) + 0.3, 0.2, 0.2), "#ffd23c");
        cross(X, 540, 400, 140, win(t, tX, c.e(0) + 0.3, 0.15, 0.2));
        arrow(X, tp.x - 30, tp.y - 160, Math.PI, 220, win(t, tOK, c.e(1) + 0.4, 0.2, 0.2), "#ff2d20", 34);
        tick(X, 540, 400, 140, win(t, tOK, c.e(1) + 0.4, 0.15, 0.2));
      });
    },
  };
}

// ───────────── 15. The name: Seismoscope, made by Zhang Heng ─────────────
function nameScene(c) {
  const scene = new THREE.Scene();
  courtyard(scene);
  const s = seismoscope(scene);
  const zh = person("Casual_Male", { height: 1.7, colors: ROBE });
  zh.group.position.set(1.7, 0, 1.7);
  zh.group.rotation.y = -0.5;
  scene.add(zh.group);
  const tN = at(c, 0, 0.28), tZ = at(c, 0, 0.72);
  const keys = [{ t: c.s(0) - 0.4, p: [3.5, 1.8, 6.5], l: [0.4, 1.3, 0] }, { t: at(c, 0, 0.6), p: [1.5, 3.6, 9.5], l: [0.5, 1.6, 0] }, { t: c.e(0) + 0.4, p: [0.9, 4.4, 10.5], l: [0.5, 2.1, 0] }];
  return {
    scene,
    update(t) {
      glide(keys, t, 36);
      zh.pose(t > tZ ? "Victory" : "Idle", t > tZ ? t - tZ : t);
      const p = screen(new V3(0, 1.2, 0));
      ui.draw.push((X, tt) => {
        sparkles(X, p.x, p.y, 280, win(t, tN - 0.1, c.e(0) + 0.6, 0.15, 0.3), tt, 10, 9);
        nameTag(X, "சீஸ்மோஸ்கோப்", 540, 400, win(t, tN, c.e(0) + 0.5, 0.2, 0.2), { font: '84px "Head"' });
        nameTag(X, "செஞ்சவர்: ஜாங் ஹெங்", 540, 560, win(t, tZ, c.e(0) + 0.5, 0.2, 0.2), { font: '60px "Head"', border: "#2a6fdb" });
      });
    },
  };
}

/** Thumbnail frame: the whole instrument from above-front (end of the name line). */
export const THUMB = {
  at: 59.6,
  lines: [
    { text: "1,900 வருஷம் முன்னாடியே", kind: "ink", size: 92 },
    { text: "நிலநடுக்க <em>Alarm!</em>", kind: "banner", size: 96 },
    { text: "வாங்க <em>பாக்கலாம்</em>", kind: "banner", size: 72, y: 0, color: "#0b1d4a", stroke: "#030a1f", tilt: 0.025 },
  ],
};

export const SCENES = {
  hook: (c, tl) => hero(c, tl, "start"),
  outro: (c, tl) => hero(c, tl, "end"),
  quake,
  build,
  inside,
  court,
  name: nameScene,
};
