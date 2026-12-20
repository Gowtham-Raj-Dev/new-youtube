/**
 * ex3d kit: the REAL look (videos 42 on): photographed sky light (Poly Haven HDRIs), PBR textures, a sun
 * that matches the sky, soft shadows, tiled ground that fades into the horizon, water. Every asset is
 * CC0 (scripts/ex3d/real-assets.mjs downloads them into assets/real/, served at /assets/real/).
 *
 *   import { loadReal, realSky, pbr, metal, rbox, worldUV, ground, water, blob } from "/kit/real.js";
 *   export async function preload() { await loadReal({ hdri: ["kloofendal_48d_partly_cloudy_puresky"], tex: ["rock_01"] }); }
 *   // in a factory:
 *   const scene = new THREE.Scene();
 *   const { sun } = realSky(scene, { hdri: "kloofendal_48d_partly_cloudy_puresky", target: [0, 1, 0], box: 6 });
 *   ground(scene, "brown_mud_dry", { tile: 2.5 });
 *   rbox(2, 0.6, 1, pbr("rock_01", { tile: 1.5, color: 0xb8b4ac }), 0, 0.3, 0, scene);
 *
 * Opting in = calling realSky() on a scene: it sets that scene's sky, light, exposure and tone mapping, so a
 * video can mix real and toy scenes, and videos that never call it render exactly as before.
 * Loads are tracked (core.js `track`): setup waits for every HDRI and texture before frame 0, so no frame
 * ever shows a half-loaded material. A frame stays a pure function of t (no clocks, no Math.random).
 */
import { THREE, renderer, track } from "/core.js";
import { HDRLoader } from "three/addons/loaders/HDRLoader.js";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";

export { loadPeople, person, SKIN } from "/kit/people.js";

const BASE = "/assets/real/";
let INDEX = null;
const index = () => (INDEX ??= fetch(`${BASE}index.json`).then((r) => {
  if (!r.ok) throw new Error("assets/real/index.json missing: run node scripts/ex3d/real-assets.mjs");
  return r.json();
}));

/**
 * Per-HDRI tweaks, all optional multipliers on what is measured from the picture: sun (× sun strength),
 * exp (× auto exposure), env (sky light strength), blur (background blur 0–1). Unlisted HDRIs get 1 / 1 / 1 / 0.
 */
export const SKIES = {
  kloofendal_48d_partly_cloudy_puresky: { blur: 0 },
  qwantani_late_afternoon_puresky: { blur: 0 },
  kloofendal_overcast_puresky: { blur: 0 },
  kloofendal_misty_morning_puresky: { blur: 0 },
  rainforest_trail: { blur: 0.02 },
  misty_pines: { blur: 0.02 },
  secluded_beach: { blur: 0 },
  hayloft: { blur: 0.03 },
  smelting_tower_interior: { blur: 0.03 },
};

// ───────────────────────── HDRIs ─────────────────────────
const HDR = new Map(); // id → Promise<record>
const HDR_READY = new Map(); // id → record

/**
 * Reads the sky picture once: where the sun is (the brightest spot above the horizon), its colour, how
 * strong it is against the rest of the sky, and the colour just above the horizon (for fog).
 */
function analyse(tex) {
  const { data, width: w, height: h } = tex.image;
  const half = data instanceof Uint16Array;
  const f = half ? THREE.DataUtils.fromHalfFloat : (x) => x;
  const put = half ? THREE.DataUtils.toHalfFloat : (x) => x;
  const ch = data.length / (w * h);
  const px = (x, y) => {
    const i = (y * w + x) * ch;
    return [f(data[i]), f(data[i + 1]), f(data[i + 2])];
  };
  const lum = ([r, g, b]) => 0.2126 * r + 0.7152 * g + 0.0722 * b;
  const latOf = (y) => (0.5 - (y + 0.5) / h) * Math.PI;
  const dw = ((2 * Math.PI) / w) * (Math.PI / h); // × cos(lat) = a pixel's solid angle
  const step = Math.max(1, Math.round(w / 512));
  let max = 0, sum = 0, n = 0;
  for (let y = 0; y < h / 2; y++)
    for (let x = 0; x < w; x++) {
      const l = lum(px(x, y));
      sum += l;
      n++;
      if (l > max) max = l;
    }
  const mean = sum / n;
  // The sun: everything brighter than T. Its light above T is taken OUT of the picture and given to the
  // directional light (same energy, same direction), so the sky light keeps only the soft part and the sun
  // casts real shadows. Without this the sun's energy is smeared all over the sky light and shadows vanish.
  const T = mean * 5;
  let cx = 0, cy = 0, cz = 0;
  const E = [0, 0, 0];
  for (let y = 0; y < h; y++) {
    const da = dw * Math.cos(latOf(y));
    for (let x = 0; x < w; x++) {
      const c = px(x, y);
      const l = lum(c);
      if (l <= T) continue;
      const k = T / l;
      if (y < h / 2) {
        const d = dirOf((x + 0.5) / w, 1 - (y + 0.5) / h);
        const ex = (l - T) * da;
        cx += d.x * ex;
        cy += d.y * ex;
        cz += d.z * ex;
        for (let j = 0; j < 3; j++) E[j] += c[j] * (1 - k) * da;
      }
      const i = (y * w + x) * ch;
      for (let j = 0; j < 3; j++) data[i + j] = put(c[j] * k);
    }
  }
  const dir = new THREE.Vector3(cx, cy, cz);
  if (dir.lengthSq() < 1e-12) dir.set(0.4, 0.8, 0.4);
  dir.normalize();
  if (dir.y < 0.05) dir.y = 0.05;
  dir.normalize();
  const m = Math.max(...E) || 1;
  const sunColor = new THREE.Color().setRGB(E[0] / m, E[1] / m, E[2] / m, THREE.LinearSRGBColorSpace);
  const sunE = lum(E);
  // What the sky (without the sun) gives a flat ground.
  let skyE = 0;
  for (let y = 0; y < h / 2; y += 2)
    for (let x = 0; x < w; x += 2) skyE += lum(px(x, y)) * Math.sin(latOf(y)) * dw * Math.cos(latOf(y)) * 4;
  // Horizon: the band just above it, averaged all round.
  const hz = [0, 0, 0];
  let hn = 0;
  for (let y = Math.floor(h * 0.44); y < Math.floor(h * 0.49); y += 1)
    for (let x = 0; x < w; x += step) {
      const c = px(x, y);
      hz[0] += c[0];
      hz[1] += c[1];
      hz[2] += c[2];
      hn++;
    }
  const horizon = new THREE.Color().setRGB(hz[0] / hn, hz[1] / hn, hz[2] / hn, THREE.LinearSRGBColorSpace);
  // 0 = no visible sun (overcast, indoors), 1 = a hard clear-sky sun.
  const sunny = THREE.MathUtils.clamp(sunE / (sunE + skyE + 1e-6) / 0.6, 0, 1);
  // Auto exposure: a light grey ground in full light comes out light grey, in any sky (bright noon or a dim barn).
  const exposure = THREE.MathUtils.clamp(3.6 /Math.max(1e-4, skyE + sunE * dir.y), 0.02, 50);
  tex.needsUpdate = true;
  return { dir, sunColor, horizon, sunny, sunE, skyE, exposure, peak: max, mean };
}
/** The world direction of a point (u, v) of an equirect picture, as three.js samples it (v = 1 at the top). */
function dirOf(u, v) {
  const phi = (u - 0.5) * Math.PI * 2, lat = (v - 0.5) * Math.PI;
  return new THREE.Vector3(Math.cos(phi) * Math.cos(lat), Math.sin(lat), Math.sin(phi) * Math.cos(lat));
}

/** Loads one HDRI (cached): { id, tex, dir, sunColor, horizon, sunny }. */
export function loadHdri(id) {
  if (!HDR.has(id)) {
    const p = index().then(async (ix) => {
      const e = ix.hdri?.[id];
      if (!e) throw new Error(`HDRI "${id}" not downloaded: node scripts/ex3d/real-assets.mjs --hdri=${id}`);
      // Read as 32-bit float: half floats clip the sun at 65504 and lose most of its energy.
      const tex = await new HDRLoader().setDataType(THREE.FloatType).loadAsync(BASE + e.file);
      tex.mapping = THREE.EquirectangularReflectionMapping;
      const rec = { id, tex, ...analyse(tex) };
      // With the sun taken out everything fits in half floats: half the GPU memory (this PC shares it with RAM).
      const d = tex.image.data, hd = new Uint16Array(d.length);
      for (let i = 0; i < d.length; i++) hd[i] = THREE.DataUtils.toHalfFloat(Math.min(d[i], 65000));
      tex.image.data = hd;
      tex.type = THREE.HalfFloatType;
      tex.needsUpdate = true;
      HDR_READY.set(id, rec);
      return rec;
    });
    HDR.set(id, track(p));
  }
  return HDR.get(id);
}

// ───────────────────────── textures ─────────────────────────
const TEX = new Map(); // id → Promise<{ diff, nor, arm, disp }>
const TEX_READY = new Map();
const loader = new THREE.TextureLoader();
const ANISO = () => Math.min(8, renderer.capabilities.getMaxAnisotropy());

/** Loads one Poly Haven texture set (cached): { diff, nor, arm, disp? } base textures. */
export function loadTex(id) {
  if (!TEX.has(id)) {
    const p = index().then(async (ix) => {
      const e = ix.tex?.[id];
      if (!e) throw new Error(`texture "${id}" not downloaded: node scripts/ex3d/real-assets.mjs --tex=${id}`);
      const out = {};
      await Promise.all(
        e.maps.map(async (m) => {
          const t = await loader.loadAsync(`${BASE}tex/${id}/${m}.jpg`);
          t.colorSpace = m === "diff" ? THREE.SRGBColorSpace : THREE.NoColorSpace;
          t.wrapS = t.wrapT = THREE.RepeatWrapping;
          t.anisotropy = ANISO();
          out[m] = t;
        }),
      );
      TEX_READY.set(id, out);
      return out;
    });
    TEX.set(id, track(p));
  }
  return TEX.get(id);
}

/** Preload (in the scene file's preload()): `await loadReal({ hdri: [...], tex: [...] })`. Optional: realSky and pbr load on demand too. */
export async function loadReal({ hdri = [], tex = [] } = {}) {
  await Promise.all([...hdri.map(loadHdri), ...tex.map(loadTex)]);
}

/** Runs fn(value) now if the asset is loaded, else when it is (setup waits for it either way). */
function whenLoaded(ready, load, id, fn) {
  if (ready.has(id)) fn(ready.get(id));
  else track(load(id).then(fn));
}

// ───────────────────────── sky, sun, exposure ─────────────────────────
const TONE = { aces: THREE.ACESFilmicToneMapping, agx: THREE.AgXToneMapping, neutral: THREE.NeutralToneMapping };

/**
 * Makes `scene` real: the HDRI lights it (scene.environment) and, unless background is false, is its sky.
 * A directional sun is put where the HDRI's sun is (turned with `rotate`), casting soft shadows over a
 * square of half-size `box` around `target`.
 *   hdri        id (see SKIES / AUTHORING "Real look")
 *   background  true (sharp) | false (none: ui.backdrop or black) | 0–1 blur
 *   rotate      degrees: turns the sky (and the sun with it) round the vertical axis
 *   sunFrom     [x, z]: instead of rotate, turn the sky so the sun shines from that direction (e.g. [-1, 1] = front-left
 *               for a camera on +z); its height stays the HDRI's (low in golden-hour skies, high at midday)
 *   exposure    × the automatic exposure (1: the HDRI's own brightness sets it, so a dim barn and noon both read)
 *   env (sky light strength, 1), bg (background brightness, 1), tone "aces" | "agx" | "neutral"
 *   sun         false (none) | { scale (× the sky's real sun strength, 1), power (absolute instead), color,
 *               dir: [x,y,z] (towards the sun), radius (shadow softness), mapSize (2048), bias, normalBias }
 *               The sun's light is cut out of the HDRI and given to this light, so shadows have the real contrast.
 *   target, box shadow area (keep box just over the set: sharper shadows)
 *   fog         0 | density (FogExp2, e.g. 0.02) | [near, far]: in the horizon colour of the HDRI (or fogColor)
 *   capShade    0–1 dark gradient behind the captions (default 0.35; 0 = none)
 * Returns { sun, sky: Promise<record> }. sun is a DirectionalLight (its position is set when the HDRI is read).
 */
export function realSky(scene, o = {}) {
  const id = o.hdri ?? "kloofendal_48d_partly_cloudy_puresky";
  const P = { ...{ sun: 1, exp: 1, env: 1, blur: 0 }, ...SKIES[id] };
  const rot = THREE.MathUtils.degToRad(o.rotate ?? 0);
  const target = new THREE.Vector3(...(o.target ?? [0, 0, 0]));
  const box = o.box ?? 8;
  const so = o.sun === false ? null : o.sun ?? {};
  scene.userData.real = true;
  scene.userData.toneMapping = TONE[o.tone ?? "aces"];
  scene.userData.capShade = o.capShade ?? 0.35;
  scene.environmentIntensity = o.env ?? P.env;
  scene.backgroundIntensity = o.bg ?? 1;
  let sun = null;
  if (so) {
    sun = new THREE.DirectionalLight(0xffffff, 0);
    sun.castShadow = true;
    const ms = so.mapSize ?? 2048;
    sun.shadow.mapSize.set(ms, ms);
    Object.assign(sun.shadow.camera, { left: -box, right: box, top: box, bottom: -box, near: 0.5, far: 200 });
    sun.shadow.bias = so.bias ?? -0.0003;
    sun.shadow.normalBias = so.normalBias ?? 0.03;
    sun.target.position.copy(target);
    scene.add(sun, sun.target);
  }
  const apply = (rec) => {
    // sunFrom [x, z]: turn the whole sky so its sun stands in that compass direction from the target.
    let r = rot;
    if (o.sunFrom) r = Math.atan2(-o.sunFrom[1], o.sunFrom[0]) - Math.atan2(-rec.dir.z, rec.dir.x);
    scene.environmentRotation.set(0, r, 0);
    scene.backgroundRotation.set(0, r, 0);
    scene.userData.skyTurn = r;
    scene.environment = rec.tex;
    scene.userData.exposure = rec.exposure * P.exp * (o.exposure ?? 1);
    const bgo = o.background ?? true;
    if (bgo !== false) {
      scene.background = rec.tex;
      scene.backgroundBlurriness = typeof bgo === "number" ? bgo : P.blur;
    }
    if (sun) {
      const dir = so.dir ? new THREE.Vector3(...so.dir).normalize() : rec.dir.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), r);
      sun.position.copy(target).addScaledVector(dir, 60);
      sun.shadow.camera.far = 120;
      sun.shadow.camera.near = 1;
      sun.color.copy(so.color !== undefined ? new THREE.Color(so.color) : rec.sunColor);
      // Clear skies get the full sun; misty/overcast ones a faint one with very soft shadows.
      sun.intensity = so.power ?? rec.sunE * P.sun * (so.scale ?? 1);
      sun.shadow.radius = so.radius ?? THREE.MathUtils.lerp(9, 2.5, rec.sunny);
      sun.shadow.blurSamples = 16;
      sun.shadow.camera.updateProjectionMatrix();
    }
    if (o.fog) {
      const c = new THREE.Color(o.fogColor ?? rec.horizon.clone().multiplyScalar((o.bg ?? 1)));
      scene.fog = Array.isArray(o.fog) ? new THREE.Fog(c, o.fog[0], o.fog[1]) : new THREE.FogExp2(c, o.fog);
    }
    scene.userData.sky = rec;
    // ?realdebug on the page URL (or window.__realDebug) logs what was measured from the HDRI.
    if (window.__realDebug || location.search.includes("realdebug")) console.warn(`real ${id}: dir ${rec.dir.toArray().map((x) => x.toFixed(2))} sunny ${rec.sunny.toFixed(2)} sunE ${rec.sunE.toFixed(2)} skyE ${rec.skyE.toFixed(2)} exp ${scene.userData.exposure.toFixed(3)} peak ${rec.peak.toFixed(0)} mean ${rec.mean.toFixed(2)} turn ${r.toFixed(2)} pos ${sun?.position.toArray().map((x) => x.toFixed(1))} I ${sun?.intensity} col ${sun?.color.getHexString()}`);
  };
  whenLoaded(HDR_READY, loadHdri, id, apply);
  return { sun, sky: loadHdri(id) };
}

// ───────────────────────── materials ─────────────────────────
/**
 * A PBR material from a downloaded texture set: colour (sRGB), OpenGL normal, AO/rough/metal (arm), and
 * the height map when downloaded with --disp.
 *   tile        metres per texture repeat, for meshes with world-size UVs (rbox, ground, worldUV); default 1
 *   repeat      [u, v] or n: plain repeats instead (for ordinary UVs, e.g. a cylinder's 0–1)
 *   color       tint multiplied into the photo (0xffffff = as photographed). Grey it for granite, warm it for sandstone.
 *   normalScale (1), roughness (× the map, 1), metalness (× the map; 0 for stone/wood), ao (map strength, 1)
 *   rotation    radians, offset [u, v], displacement (metres; needs --disp and a finely divided mesh)
 *   physical    true → MeshPhysicalMaterial (then any MeshPhysicalMaterial field: clearcoat, sheen, …)
 * Any other field goes straight to the material (side, transparent, opacity, envMapIntensity, …).
 */
export function pbr(id, o = {}) {
  const { tile = 1, repeat = null, color = 0xffffff, normalScale = 1, roughness = 1, metalness = 0, ao = 1, rotation = 0, offset = [0, 0], displacement = 0, physical = false, ...rest } = o;
  const M = physical ? THREE.MeshPhysicalMaterial : THREE.MeshStandardMaterial;
  const mat = new M({ color, roughness, metalness, aoMapIntensity: ao, normalScale: new THREE.Vector2(normalScale, normalScale), ...rest });
  const rep = repeat === null ? [1 / tile, 1 / tile] : Array.isArray(repeat) ? repeat : [repeat, repeat];
  const set = (t) => {
    if (!t) return null;
    const c = t.clone();
    c.repeat.set(rep[0], rep[1]);
    c.offset.set(offset[0], offset[1]);
    c.rotation = rotation;
    return c;
  };
  whenLoaded(TEX_READY, loadTex, id, (s) => {
    mat.map = set(s.diff);
    mat.normalMap = set(s.nor);
    if (s.arm) {
      mat.aoMap = set(s.arm);
      mat.roughnessMap = mat.aoMap;
      // Poly Haven's metal channel is 0 for stone/wood; only a metal texture gets metal from it.
      if (metalness > 0) mat.metalnessMap = mat.aoMap;
    }
    if (s.disp && displacement) {
      mat.displacementMap = set(s.disp);
      mat.displacementScale = displacement;
      mat.displacementBias = -displacement / 2;
    }
    mat.needsUpdate = true;
  });
  mat.userData.tex = id;
  return mat;
}

/** Plain metals (linear-ish base colours). */
export const METAL = { bronze: 0xb5895a, brass: 0xd6b15e, copper: 0xd08a63, gold: 0xf2c45a, iron: 0x8a8d91, silver: 0xe6e6e8 };

/**
 * A metal: `color` = METAL.bronze etc.; `scratches` = a texture id whose roughness map breaks up the
 * shine (e.g. "rust_coarse_01" with roughness ~0.5), tiled at `tile`. patina: 0–1 mixes in a green-brown tint.
 */
export function metal(color = METAL.bronze, { roughness = 0.32, scratches = null, tile = 0.5, repeat = null, patina = 0, ...rest } = {}) {
  const c = new THREE.Color(color);
  if (patina) c.lerp(new THREE.Color(0x4f6b4a), patina);
  const mat = new THREE.MeshStandardMaterial({ color: c, metalness: 1, roughness, ...rest });
  if (scratches) {
    const rep = repeat === null ? [1 / tile, 1 / tile] : Array.isArray(repeat) ? repeat : [repeat, repeat];
    whenLoaded(TEX_READY, loadTex, scratches, (s) => {
      const r = (s.arm ?? s.diff).clone();
      r.repeat.set(rep[0], rep[1]);
      mat.roughnessMap = r;
      mat.needsUpdate = true;
    });
  }
  return mat;
}

// ───────────────────────── geometry ─────────────────────────
/**
 * World-size UVs: each face takes the texture by its own size (box projection on the dominant normal axis),
 * so one material tiles evenly over blocks of any size. Build the geometry at its real size (don't scale
 * the mesh). Works on any geometry with normals; returns it.
 */
export function worldUV(geo) {
  const p = geo.attributes.position, n = geo.attributes.normal;
  const uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) {
    const ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i)), az = Math.abs(n.getZ(i));
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    let u, v;
    if (ay >= ax && ay >= az) [u, v] = [x, z];
    else if (ax >= az) [u, v] = [z * Math.sign(n.getX(i) || 1), y];
    else [u, v] = [-x * Math.sign(n.getZ(i) || 1), y];
    uv[i * 2] = u;
    uv[i * 2 + 1] = v;
  }
  geo.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
  return geo;
}

const RB = new Map();
/**
 * A stone/wood block with softly rounded edges (real edges catch the light; sharp CG boxes look fake),
 * with world-size UVs. Same arguments as core's box(), plus { bevel (m, 0.02), seg (2), uvShift [u,v] }.
 * uvShift moves the texture so neighbouring blocks don't show the same patch.
 */
export function rbox(w, h, d, mat, x = 0, y = 0, z = 0, scene = null, { bevel = 0.02, seg = 2, uvShift = null } = {}) {
  const key = `${w}|${h}|${d}|${bevel}|${seg}|${uvShift}`;
  let g = RB.get(key);
  if (!g) {
    g = worldUV(new RoundedBoxGeometry(w, h, d, seg, Math.min(bevel, w / 2.01, h / 2.01, d / 2.01)));
    if (uvShift) {
      const uv = g.attributes.uv;
      for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) + uvShift[0], uv.getY(i) + uvShift[1]);
    }
    RB.set(key, g);
  }
  const m = new THREE.Mesh(g, mat);
  m.position.set(x, y, z);
  m.castShadow = m.receiveShadow = true;
  if (scene) scene.add(m);
  return m;
}

/** Adds the distance fade and a second, larger sample of the colour map (hides the tiling) to a material. */
function groundShader(mat, fade, detail) {
  mat.transparent = fade !== null;
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uFade = { value: new THREE.Vector2(...(fade ?? [1e6, 1e6 + 1])) };
    sh.fragmentShader = sh.fragmentShader
      .replace("#include <common>", "#include <common>\nuniform vec2 uFade;")
      .replace(
        "#include <map_fragment>",
        detail
          ? `#ifdef USE_MAP
  vec4 sampledDiffuseColor = texture2D( map, vMapUv );
  vec4 big = texture2D( map, vMapUv * 0.137 + vec2( 0.37, 0.61 ) );
  sampledDiffuseColor.rgb = mix( sampledDiffuseColor.rgb, sampledDiffuseColor.rgb * big.rgb / max( vec3( 0.08 ), vec3( dot( big.rgb, vec3( 0.333 ) ) ) ) * 0.95, 0.45 );
  diffuseColor *= sampledDiffuseColor;
#endif`
          : "#include <map_fragment>",
      )
      .replace("#include <dithering_fragment>", "#include <dithering_fragment>\n gl_FragColor.a *= 1.0 - smoothstep( uFade.x, uFade.y, length( vViewPosition ) );");
  };
  mat.customProgramCacheKey = () => `ground${fade ? 1 : 0}${detail ? 1 : 0}`;
  return mat;
}

/**
 * The ground: a big textured plane (`size` m square at height y) that fades out between fade[0] and fade[1]
 * metres from the camera, so it melts into the sky's horizon instead of ending in a line. `tile` = metres
 * per texture repeat (sand 1.5–3, soil 2–3, grass 2, paving = the slab size × slabs in the photo).
 * id may be a texture id or a ready material. fade: null = no fade (e.g. a floor inside a room).
 */
export function ground(scene, id, { size = 160, y = 0, tile = 2.5, fade = [30, 75], detail = true, ...o } = {}) {
  const mat = typeof id === "string" ? pbr(id, { tile, ...o }) : id;
  groundShader(mat, fade, detail);
  const geo = new THREE.PlaneGeometry(size, size);
  geo.rotateX(-Math.PI / 2);
  worldUV(geo);
  const m = new THREE.Mesh(geo, mat);
  m.position.y = y;
  m.receiveShadow = true;
  m.renderOrder = -1;
  scene.add(m);
  return m;
}

// ───────────────────────── rope ─────────────────────────
/**
 * A twisted rope along any THREE.Curve: `strands` (3) strands winding round each other every `pitch` m,
 * jute-textured (hessian_230, tinted `color`) unless `mat` is given. radius = the whole rope's radius.
 * Returns a Group (cast/receive shadows).
 */
export function rope(curve, { radius = 0.02, pitch = 0.07, strands = 3, mat = null, color = 0xc9a978, radial = 6 } = {}) {
  const L = curve.getLength();
  const n = Math.max(16, Math.min(3000, Math.ceil((L / pitch) * 12)));
  const fr = curve.computeFrenetFrames(n, false);
  const m = mat ?? pbr("hessian_230", { repeat: [L / 0.035, 1], color, normalScale: 1.4 });
  const grp = new THREE.Group();
  for (let k = 0; k < strands; k++) {
    const pts = [];
    for (let i = 0; i <= n; i++) {
      const s = i / n;
      const a = (Math.PI * 2 * k) / strands + ((s * L) / pitch) * Math.PI * 2;
      pts.push(curve.getPointAt(s).addScaledVector(fr.normals[i], Math.cos(a) * radius * 0.5).addScaledVector(fr.binormals[i], Math.sin(a) * radius * 0.5));
    }
    const mesh = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), n, radius * 0.55, radial, false), m);
    mesh.castShadow = mesh.receiveShadow = true;
    grp.add(mesh);
  }
  return grp;
}

/** A coil (lashing) curve: `turns` turns of radius r round an axis ("x" | "y" | "z") through `at`, `width` m long. */
export function coil(at = [0, 0, 0], { axis = "x", r = 0.2, width = 0.12, turns = 4 } = {}) {
  const c = new THREE.Curve();
  c.getPoint = (s, out = new THREE.Vector3()) => {
    const a = s * turns * Math.PI * 2, w = (s - 0.5) * width;
    const p = axis === "x" ? [w, Math.cos(a) * r, Math.sin(a) * r] : axis === "y" ? [Math.cos(a) * r, w, Math.sin(a) * r] : [Math.cos(a) * r, Math.sin(a) * r, w];
    return out.set(at[0] + p[0], at[1] + p[1], at[2] + p[2]);
  };
  return c;
}

// ───────────────────────── water ─────────────────────────
let WATER_N = null;
/** A seamless wave normal map, made once from a sum of waves (no download, deterministic). */
function waterNormals() {
  if (WATER_N) return WATER_N;
  const S = 512;
  const c = document.createElement("canvas");
  c.width = c.height = S;
  const g = c.getContext("2d");
  const img = g.createImageData(S, S);
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const waves = [];
  for (let i = 0; i < 28; i++) {
    const kx = Math.round((rnd() - 0.5) * 18) || 1, ky = Math.round((rnd() - 0.5) * 18);
    const k = Math.hypot(kx, ky);
    waves.push([kx, ky, 1 / Math.pow(k, 1.4), rnd() * Math.PI * 2]);
  }
  for (let y = 0; y < S; y++)
    for (let x = 0; x < S; x++) {
      let dx = 0, dy = 0;
      for (const [kx, ky, a, ph] of waves) {
        const s = Math.cos(((kx * x + ky * y) / S) * Math.PI * 2 + ph) * a;
        dx += s * kx;
        dy += s * ky;
      }
      const nx = -dx * 0.9, ny = -dy * 0.9, len = Math.hypot(nx, ny, 1);
      const i = (y * S + x) * 4;
      img.data[i] = ((nx / len) * 0.5 + 0.5) * 255;
      img.data[i + 1] = ((ny / len) * 0.5 + 0.5) * 255;
      img.data[i + 2] = ((1 / len) * 0.5 + 0.5) * 255;
      img.data[i + 3] = 255;
    }
  g.putImageData(img, 0, 0);
  WATER_N = new THREE.CanvasTexture(c);
  WATER_N.wrapS = WATER_N.wrapT = THREE.RepeatWrapping;
  WATER_N.colorSpace = THREE.NoColorSpace;
  WATER_N.anisotropy = ANISO();
  return WATER_N;
}

/**
 * Water: a sheet that reflects the real sky, with two layers of moving ripples. Call `update(t)` every
 * frame (pure function of t). size (m), y, color (the deep colour), tile (m per ripple tile, 1.5),
 * speed (tiles a second, 0.025), wave (ripple strength, 0.25; > 0.4 looks like liquid metal), opacity
 * (< 1 shows the bed: shallow water), fade [near, far] like ground(). Returns { mesh, material, update(t) }.
 */
export function water(scene, { size = 160, y = 0, color = 0x145a68, tile = 1.5, speed = 0.025, wave = 0.25, rough = 0.04, opacity = 1, fade = [30, 75] } = {}) {
  const n = waterNormals();
  const a = n.clone(), b = n.clone();
  a.repeat.set(1 / tile, 1 / tile);
  b.repeat.set(1 / (tile * 2.3), 1 / (tile * 2.3));
  b.rotation = 0.9;
  const mat = new THREE.MeshPhysicalMaterial({
    color, roughness: rough + 0.08, metalness: 0, normalMap: a, normalScale: new THREE.Vector2(wave, wave),
    clearcoat: 0.5, clearcoatRoughness: rough, clearcoatNormalMap: b, clearcoatNormalScale: new THREE.Vector2(wave * 0.8, wave * 0.8),
    ior: 1.33, specularIntensity: 1, transparent: opacity < 1 || !!fade, opacity, depthWrite: true,
  });
  groundShader(mat, fade, false);
  mat.customProgramCacheKey = () => `water${fade ? 1 : 0}`;
  const geo = new THREE.PlaneGeometry(size, size);
  geo.rotateX(-Math.PI / 2);
  worldUV(geo);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.y = y;
  mesh.receiveShadow = true;
  scene.add(mesh);
  return {
    mesh, material: mat,
    update(t) {
      a.offset.set(t * speed, t * speed * 0.55);
      b.offset.set(-t * speed * 0.6, t * speed * 0.35);
    },
  };
}

// ───────────────────────── contact shadow ─────────────────────────
let BLOB = null;
/**
 * A soft dark patch on the ground under an object (where the sky light can't reach): makes things sit ON
 * the ground. w × d metres at (x, y + 0.003, z), opacity 0–1. Returns the mesh (move/fade it as you like).
 */
export function blob(scene, x, z, w, d = w, opacity = 0.55, y = 0) {
  if (!BLOB) {
    const c = document.createElement("canvas");
    c.width = c.height = 128;
    const g = c.getContext("2d");
    const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    gr.addColorStop(0, "rgba(0,0,0,1)");
    gr.addColorStop(0.5, "rgba(0,0,0,0.55)");
    gr.addColorStop(1, "rgba(0,0,0,0)");
    g.fillStyle = gr;
    g.fillRect(0, 0, 128, 128);
    BLOB = new THREE.CanvasTexture(c);
  }
  const m = new THREE.Mesh(
    new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ map: BLOB, color: 0x000000, transparent: true, opacity, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }),
  );
  m.position.set(x, y + 0.003, z);
  m.renderOrder = 1;
  scene.add(m);
  return m;
}
