/**
 * ex3d kit: animated people (Quaternius "Ultimate Animated Character Pack", CC0) for any video.
 * GLBs live in scripts/ex3d/assets/people/<Name>.glb (served at /assets/people/).
 *
 *   export async function preload() { await loadPeople(["Casual_Female"]); }   // in the video's scene file
 *   const p = person("Casual_Female", { height: 1.6, colors: { Skin: SKIN.wheat, Shirt: 0xd9485f } });
 *   scene.add(p.group);  p.pose("Idle", t);  p.blend([["Walk", t, 0.3], ["Idle", t, 0.7]]);
 *
 * Animations: Idle, Walk, Walk_Carry, SitDown, StandUp, PickUp, Victory, Defeat, Punch, RecieveHit,
 * Shoot_OneHanded. Poses are set from t every frame (no clock), so any frame can be drawn alone.
 */
import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { clone } from "three/addons/utils/SkeletonUtils.js";

const CACHE = new Map();
const loader = new GLTFLoader();

/** Warm Indian skin tones. */
export const SKIN = { light: 0xd6a27a, wheat: 0xb98058, brown: 0x8d5a3a, dark: 0x6b4128 };

export async function loadPeople(names) {
  await Promise.all(
    names.filter((n) => !CACHE.has(n)).map(async (n) => {
      const gltf = await loader.loadAsync(`/assets/people/${n}.glb`);
      CACHE.set(n, gltf);
    }),
  );
}

/**
 * A new copy of a person. `colors` recolours materials by name (Skin, Shirt, Pants, Hair, Belt, Vest,
 * Hat, Face…); `height` in metres (feet at y = 0, facing +z).
 */
export function person(name, { height = 1.65, colors = {}, rough = 0.75 } = {}) {
  const gltf = CACHE.get(name);
  if (!gltf) throw new Error(`person ${name}: not preloaded`);
  const root = clone(gltf.scene);
  const mats = new Map();
  root.traverse((o) => {
    if (!o.isMesh) return;
    o.castShadow = true;
    o.receiveShadow = true;
    o.frustumCulled = false;
    const list = Array.isArray(o.material) ? o.material : [o.material];
    const out = list.map((m) => {
      if (!mats.has(m.name)) {
        const c = m.clone();
        c.metalness = 0;
        c.roughness = rough;
        if (colors[m.name] !== undefined) c.color.set(colors[m.name]);
        else if (m.name === "Skin") c.color.set(SKIN.wheat);
        mats.set(m.name, c);
      }
      return mats.get(m.name);
    });
    o.material = Array.isArray(o.material) ? out : out[0];
  });
  const mixer = new THREE.AnimationMixer(root);
  const actions = {};
  for (const clip of gltf.animations) {
    const a = mixer.clipAction(clip);
    actions[clip.name.split("|").pop()] = a;
  }
  // Normalise the height from the idle pose.
  const group = new THREE.Group();
  group.add(root);
  blend([["Idle", 0, 1]]);
  root.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(root, true);
  const s = height / Math.max(0.01, box.max.y - box.min.y);
  root.scale.multiplyScalar(s);
  root.position.y = -box.min.y * s;

  /** Several animations at once: [[name, seconds into it, weight], …] (weights should add to 1). */
  function blend(list) {
    for (const a of Object.values(actions)) {
      a.enabled = false;
      a.weight = 0;
    }
    for (const [n, time, w] of list) {
      const a = actions[n];
      if (!a) throw new Error(`person ${name}: no animation ${n} (${Object.keys(actions).join(", ")})`);
      a.enabled = true;
      a.setEffectiveWeight(w);
      a.play();
      const d = a.getClip().duration;
      // Looping clips wrap; one-shot clips (SitDown, StandUp, PickUp, Victory…) hold their last frame.
      a.time = /Idle|Walk/.test(n) ? ((time % d) + d) % d : Math.min(Math.max(0, time), d - 0.001);
    }
    mixer.update(0);
  }
  return {
    group,
    materials: mats,
    actions,
    blend,
    pose: (n, time) => blend([[n, time, 1]]),
    duration: (n) => actions[n]?.getClip().duration ?? 0,
    /** World positions of the bones whose names match `re` (call after posing and updateMatrixWorld). */
    bones(re) {
      const out = [];
      root.traverse((o) => o.isBone && re.test(o.name) && out.push({ name: o.name, p: o.getWorldPosition(new THREE.Vector3()) }));
      return out;
    },
  };
}
