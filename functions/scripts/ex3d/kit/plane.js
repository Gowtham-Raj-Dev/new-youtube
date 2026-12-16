/**
 * ex3d kit: a toy-like twin-engine airliner built from code (no brand, no real airline livery).
 * Nose points +x, length ≈ 6 units, belly at y ≈ -0.33 when the group sits at y = 0.
 *
 *   const plane = makePlane({ body: 0xffffff, stripe: 0x2a6fdb, tail: 0xff8a1f });
 *   scene.add(plane.group);
 */
import * as THREE from "three";

const V2 = THREE.Vector2;

function mat(color, rough = 0.35, metal = 0.05) {
  return new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal });
}

/** A swept, tapered surface (wing or fin) from a 2D outline, extruded `thick`. */
function surface(points, thick, m) {
  const shape = new THREE.Shape(points.map(([x, y]) => new V2(x, y)));
  const g = new THREE.ExtrudeGeometry(shape, { depth: thick, bevelEnabled: true, bevelThickness: thick * 0.4, bevelSize: thick * 0.4, bevelSegments: 3 });
  g.translate(0, 0, -thick / 2);
  const mesh = new THREE.Mesh(g, m);
  mesh.castShadow = mesh.receiveShadow = true;
  return mesh;
}

export function makePlane({ body = 0xffffff, stripe = 0x2a6fdb, tail = 0xff8a1f, window = 0x1b2a41, engine = 0xd9dde3 } = {}) {
  const group = new THREE.Group();
  const M = { body: mat(body, 0.32), stripe: mat(stripe, 0.4), tail: mat(tail, 0.4), win: mat(window, 0.15, 0.2), engine: mat(engine, 0.3, 0.3), dark: mat(0x2b2f36, 0.5) };

  // Fuselage: a lathe profile (radius by position along the body), turned to lie along x.
  const R = 0.36;
  const prof = [[0, -3.0], [0.12, -2.98], [0.2, -2.9], [0.26, -2.6], [0.33, -2.0], [R, -1.2], [R, 1.9], [0.34, 2.35], [0.29, 2.65], [0.2, 2.86], [0.1, 2.97], [0.001, 3.0]];
  const pts = new THREE.SplineCurve(prof.map(([r, y]) => new V2(r, y))).getSpacedPoints(80);
  const fus = new THREE.Mesh(new THREE.LatheGeometry(pts, 64), M.body);
  fus.rotation.z = -Math.PI / 2;
  fus.castShadow = fus.receiveShadow = true;
  group.add(fus);
  // Tail cone tilts up a little: lift the rear by squashing the bottom (cheap: a wedge-shaped cap).
  // Belly stripe and cheat line.
  const band = new THREE.Mesh(new THREE.CylinderGeometry(R + 0.004, R + 0.004, 3.1, 64, 1, true, Math.PI * 0.62, Math.PI * 0.76), M.stripe);
  band.rotation.z = -Math.PI / 2;
  band.position.x = 0.3;
  group.add(band);

  // Cockpit windows: a dark band at the nose.
  const cock = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.16, 32, 1, true, -Math.PI * 0.32, Math.PI * 0.64), M.win);
  cock.rotation.z = -Math.PI / 2;
  cock.rotation.y = 0;
  cock.position.set(2.48, 0.1, 0);
  cock.scale.set(1, 1, 1);
  group.add(cock);

  // Cabin windows: small rounded dark pills along both sides.
  const winG = new THREE.CapsuleGeometry(0.028, 0.03, 4, 10);
  for (const side of [1, -1])
    for (let i = 0; i < 22; i++) {
      const w = new THREE.Mesh(winG, M.win);
      w.position.set(-1.55 + i * 0.16, 0.1, side * (R - 0.004));
      w.rotation.x = Math.PI / 2;
      w.scale.set(1, 0.4, 1);
      group.add(w);
    }

  // Wings (swept back), low on the body.
  const wingPts = [[0.55, 0], [-0.25, 0], [-1.05, 2.7], [-0.75, 2.75]];
  for (const side of [1, -1]) {
    const w = surface(wingPts, 0.05, M.body);
    w.rotation.x = Math.PI / 2;
    w.position.set(0.15, -0.18, 0);
    w.scale.set(1, side, 1);
    w.rotation.z = 0;
    w.rotation.y = 0;
    const holder = new THREE.Group();
    holder.add(w);
    holder.rotation.x = side * -0.06; // dihedral
    group.add(holder);
    // Engine under the wing.
    const eng = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.11, 0.55, 32), M.engine);
    eng.rotation.z = -Math.PI / 2;
    eng.position.set(0.25, -0.33, side * 0.95);
    eng.castShadow = true;
    group.add(eng);
    const fan = new THREE.Mesh(new THREE.CircleGeometry(0.11, 32), M.dark);
    fan.rotation.y = Math.PI / 2;
    fan.position.set(0.53, -0.33, side * 0.95);
    group.add(fan);
    const pylon = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.12, 0.03), M.body);
    pylon.position.set(0.2, -0.23, side * 0.95);
    group.add(pylon);
    // Tailplane.
    const tp = surface([[0, 0], [-0.4, 0], [-0.62, 1.0], [-0.45, 1.02]], 0.03, M.body);
    tp.rotation.x = Math.PI / 2;
    tp.scale.set(1, side, 1);
    tp.position.set(-2.35, 0.08, 0);
    group.add(tp);
  }
  // Fin.
  const fin = surface([[0, 0], [-0.85, 0], [-1.05, 1.05], [-0.72, 1.07]], 0.035, M.tail);
  fin.position.set(-1.95, 0.22, 0);
  group.add(fin);

  return { group, materials: M };
}
