# ex3d authoring guide: a new Decrypted Things Short (NN.json + NN.js)

Read this instead of the engine. Reference video: `videos/decrypted-things/01.js` + `01.json` (Flight Window Hole).

## 0. Ulagam Ippo originals (27 on) — what differs from the Decrypted guide below
Everything below applies, with these changes:
- **Files:** `scripts/ex3d/videos/ulagam-ippo/NN.json` + `NN.js` (no `"scenes"` key: the scene file is the channel's own). Video folder `../Channels/Ulagam Ippo/Videos/NN <folder>/`.
- **Script head:** `{ "title", "folder", "look": "decrypted-things", "flow": true, "sources": ["<url>", …], "lines": [...] }`. The look gives the toy theme, music, pace and loop. `sources` = where each fact was checked (not read by the engine).
- **Every command takes `--c=ulagam-ippo`:** `node .local/ex-3d-prep.js --c=ulagam-ippo --v=NN --draft`, stills `node scripts/ex3d/locked.mjs node scripts/ex3d/render.mjs --c=ulagam-ippo --v=NN --still=…`.
- **Voice:** the channel's boy voice (8-year-old Tamil boy, cheerful), recorded later as one take. Write lines a kid says to friends: simple spoken Tamil, short sentences, "நாமளே ஒரு … செஞ்சு பாக்கலாம்" build-it story.
- **The loop (the user's main rule):** line 1 starts with **"இதுக்குத்தான் …"** and the last line repeats it exactly (`"same": 1`). The `hook` and `outro` scenes are the same shot (one function with a mode), so the end flows straight back into the start.
- **Watermark** "@UlagamIppo" bottom right (y ≈ 1868), same place as Decrypted.
- **THUMB:** exported from NN.js as in section 3. The text is centred as one block by default. Use 2 big lines plus the call-out `{ "text": "வாங்க <em>பாக்கலாம்</em>", "kind": "banner", "size": 72, "y": 0, "color": "#0b1d4a", "stroke": "#030a1f", "tilt": 0.025 }`. Few words, large, readable on a phone. `at` must be a frame where the hero object is fully built and centred.
- **Sound effects** (new): any line may have `"sfx": [["kind", f], …]`. `f` is how far through that line (0 = start, 1 = end), or a negative number = seconds before the line starts (≥ -1). Match them to your visual events (`at(c, i, f)` uses the same f). Kinds: `whoosh` (camera move, thing flies in), `pop` (object appears), `tick`, `ding` (right answer), `thud` (heavy thing lands), `boom`, `splash` (water), `clang` (metal), `grind` (stone dragged), `rumble` (earthquake), `chime` (reveal, its name), `rise` (build-up before a reveal), `wind`, `sting`. About 1–3 per line, never on every word; always a `chime` (or `ding`) on the name reveal and a sound on the hook's first beat. Re-run the draft prep after changing them; it prints every cue time. *(27–36 only: from 37 on use the real foley below.)*
- **Real foley (37 on, the rule):** only real recordings that match what is on screen, soft, under the voice. **No synthesised kinds at all** (no whoosh/pop/thud/boom/clang/grind/rumble/rise/chime/ding/splash/wind/sting: the user hears them as unrelated "pushhh/dushh" noise), and no sound where nothing on screen makes one (map, name card, captions: silence is fine). Any file `scripts/ex3d/assets/sfx-real/<kind>.wav` is a kind (a synthesised kind of the same name would win, so the real wind is `grasswind`). Cue: `["kind", f, { "len": s, "from": s, "fade": s | [in, out], "gain": g }]` — `len` = seconds to play (longer than the file → it loops with a 1 s crossfade; cut with its fade at the video end), `from` = offset into the file, `fade` default 1 s for beds / 5+60 ms for one-offs. Files are levelled on load (bed RMS -20 dBFS, one-off loudest 250 ms -18 dBFS, peak ≤ -4 dBFS), so gains compare across files.
  - Beds (9.5 s): `grasswind` (wind in grass), `palms` (palm fronds), `waves`, `birds` (forest dawn), `rain` (rain on a wooden deck/roof), `stream`, `underwater`, `fire` (steady flame), `insects` (night), `breeze` (low open-air wind), `stove` (indoor wood fire crackle). One-offs: `plunge` (into water, 1.7 s), `drip` (small splash), `pour` (liquid pour, sound at 1–4.5 s: use `from: 1`), `crackle`, `sizzle`, `tap` (hammer taps at 0 / 0.55 / 1.15 s: chisel, nailing sheets; `len` 0.45 = one tap), `knock` (3 wood knocks at 0 / 0.25 / 0.55 s: `len: 0.2` = one; blocks/boards set down), `rustle` (paper/leaves/thatch/sand, sharp: keep low), `scratch` (stylus/pencil, 0.45 s), `clink` (3 small metal clinks), `ripple` (small splashes: bathing, swimming), `thread` (rope/cord/wire pulled), `steps` (walking).
  - Recipe per video: 1–2 ambience beds for the setting (gain ~0.25–0.5, long fades, ≤ ~12 s each; the hook and outro get the same bed so the loop joins), plus 3–8 one-offs exactly on the action (`at(c, i, f)` times in the scene file), gain ~0.2–0.6. Check: `sfx.wav` RMS ~15 dB under `voice.wav` (render mixes sfx at 0.42 under a lifted voice, so it ends up ~25 dB under). Elephants, tractors, crowds: no recording → keep quiet.
- **Ancient topics:** keep the bright toy look (clear sky, warm sandstone, terracotta, bronze, green fields), not dark ruins. Oversized hero objects, simple people (kit/people.js) for scale. No text baked into 3D.
- **Facts:** only what reliable sources support. When something is a researchers' explanation and not proven, the line says so in kid words ("இப்படித்தான் பண்ணியிருக்கலாம்னு சொல்றாங்க").
- **YouTube text:** after the draft prep made the folder, write `<video folder>/<NN folder>.txt` in the format of `Videos/18 Railway Track Stones/18 Railway Track Stones.txt` (TITLE with `#shorts`, Tamil DESCRIPTION + one English paragraph + the like/subscribe/comment lines + the ℹ️ line with "Voice: AI text-to-speech", hashtags, TAGS ≤ 500 chars).
The skeleton at the end was rendered and checked (stills + sheet) on 2026-12-16.

## 0b. Real look (42 on) — photographed light instead of the toy look
Videos 42+ (ancient Tamil/Indian architecture and crafts) use `kit/real.js`: real sky light from CC0 Poly Haven HDRIs, PBR photo textures, a sun matched to the sky, soft shadows. Example: `videos/ulagam-ippo/99.js` (test scenes: granite vimana, lotus carving, logs + rope, kattumaram on the sea).
- **Opt in per scene** (not per script): calling `realSky(scene, {...})` in a factory makes that scene real (its sky, light, exposure, tone mapping, caption shade live in `scene.userData`). Scenes that don't call it, and all old videos, render exactly as before (checked: 37 still byte-identical). Keep `"look": "decrypted-things"` in the script (music, pace, loop, captions). This rule overrides §5 "bright toy look" for these videos only.
- **Assets:** `node scripts/ex3d/real-assets.mjs` once per machine (git-ignored, ~100 MB, slow line: ~10 min). More: `--hdri=id,id --tex=id,id` (ids from polyhaven.com; only Poly Haven = CC0). `--list` shows what is there. A missing id throws a clear error at setup.
- **Imports:** `import { loadReal, realSky, pbr, metal, METAL, rbox, worldUV, ground, water, blob, rope, coil, loadPeople, person, SKIN } from "/kit/real.js";`
- **preload:** `await loadReal({ hdri: [...], tex: [...] })` (+ `loadPeople`). Anything not preloaded still loads before frame 0 (setup waits for every tracked load), but preloading keeps the materials simple.

| call | what |
|---|---|
| `realSky(scene, { hdri, sunFrom:[x,z] \| rotate:deg, target:[x,y,z], box, background:true\|false\|0–1 blur, exposure, env, bg, tone:"aces"\|"agx"\|"neutral", sun:false\|{power,color,dir,radius,mapSize}, fog: density\|[near,far], capShade })` → `{ sun }` | sky + light. `sunFrom` turns the sky so the sun shines from that side (camera on +z: `[-1, 1]` = front-left); its height is the HDRI's. `box` = shadow half-size round `target` (just over the set). The sun's real energy is cut out of the HDRI into the directional light (real shadow contrast) and the exposure is automatic from the HDRI's brightness: `exposure` and `sun.scale` are **multipliers** (1 = as measured; e.g. `exposure: 1.2` brighter), `sun.power` an absolute override. Per-HDRI background blur defaults are in `SKIES`. |
| `pbr(id, { tile=1, repeat, color, normalScale, roughness, metalness, ao, rotation, offset, physical, …material fields })` | MeshStandardMaterial from the photo set (colour sRGB, GL normal, AO/rough/metal). `tile` = metres per repeat on world-size UVs (`rbox`, `ground`, `worldUV`); `repeat:[u,v]` for ordinary UVs (cylinders, lathes: u = round, v = along). `color` tints the photo (grey it for granite: `0xb9b6b0`). Make materials once (a lazy `mats()`), never in update. |
| `metal(METAL.bronze, { roughness=0.32, scratches:"rust_coarse_01", tile, patina:0–1 })` | metals (`METAL` = bronze, brass, copper, gold, iron, silver) |
| `rbox(w,h,d, mat, x,y,z, scene?, { bevel=0.02, uvShift:[u,v] })` | block with rounded edges + world UVs (use instead of `box` for stone/wood; `uvShift` so neighbours don't repeat the same patch) |
| `worldUV(geometry)` | world-size box-projected UVs for any geometry (extrudes, custom) built at real size |
| `ground(scene, id \| material, { tile=2.5, y=0, size=160, fade:[30,75] \| null })` | ground plane that fades into the horizon (no hard edge) and hides tiling; `fade:null` indoors |
| `water(scene, { y, color, tile=1.5, speed, wave=0.25, opacity, fade })` → `{ mesh, update(t) }` | reflective sea/pond; call `update(t)` every frame |
| `rope(curve, { radius=0.02, pitch=0.07, color, mat })`, `coil([x,y,z], { axis, r, width, turns })` | 3-strand twisted jute rope along any curve; coil = a lashing curve round an axis |
| `blob(scene, x, z, w, d, opacity=0.55, y=0)` | soft contact shadow under objects (makes them sit on the ground) |

**Downloaded starter set** (ids for `hdri` / `pbr`):
- HDRIs: `kloofendal_48d_partly_cloudy_puresky` sunny midday + clouds (temples, courtyards, quarries) · `qwantani_late_afternoon_puresky` golden hour, low sun (carving close-ups, endings, long shadows) · `kloofendal_overcast_puresky` soft grey (calm, shadowless) · `kloofendal_misty_morning_puresky` white mist (Nilgiri mornings) · `rainforest_trail` forest all round (Kerala forest temple) · `misty_pines` tall trees in fog (Nilgiri sholas, hill huts) · `secluded_beach` blue sea, sand, rocks (coast, pearl diving) · `hayloft` warm wooden barn (workshops: bronze casting, palm-leaf copying) · `smelting_tower_interior` dim stone room with one bright door (sanctum, forge, cave).
- Textures: stone `rock_01` (smooth grey: pillars, sculpture), `granite_tile_04` (granite slabs: courtyard floors, steps), `granite_wall` (rough granite courses), `sandstone_blocks_05` (dressed blocks; tint grey = granite walls), `old_sandstone_02` (chiselled: carving, quarry faces), `rock_boulder_dry` (raw boulder) · ground `coast_sand_01` (beach), `aerial_beach_01` (rippled sand: sea floor), `brown_mud_dry` (dry soil), `cracked_red_ground` (red earth), `forest_leaves_02` (forest floor), `leafy_grass` (grass) · wood/plant `raw_wooden_floor_01` (weathered planks), `bark_brown_02` (logs, trunks), `palm_tree_bark` (palm/palmyra trunks), `bamboo_wall` (bamboo), `reed_roof_04` (thatch) · clay `clay_plaster` (mud walls, casting moulds), `clay_floor_001` (clay floor) · `rust_coarse_01` (rusted iron; also scratches for `metal`) · `hessian_230` (jute: sacks, cloth, rope, palm-leaf bundle wraps). No palm-leaf or water photo: palm leaves = `pbr("hessian_230", { color: 0xd8c08a })` on thin bent planes, water = `water()`.

**Making it look real (checked in 99's stills):**
- Real sizes in metres; build geometry at size (scale breaks world UVs). Rounded edges (`rbox`) everywhere; nothing perfectly sharp or perfectly clean.
- Light from the side (`sunFrom`) shows relief; front light flattens it. Golden hour + raking light for carvings. Overcast/misty skies: shadows go very soft by themselves.
- Keep `box` tight (shadow sharpness) and the camera low (eye height ~1.6 m) for scale; a person (`person()`) next to big things. The Quaternius people are still low-poly: keep them small in frame or in the distance.
- `fog` (0.003–0.01 outdoors) gives distance haze in the sky's own colour; misty HDRIs want 0.02+.
- Captions: real scenes get a soft dark gradient at the bottom (`capShade` 0.35) so white captions read over bright ground; THUMB and hookQ lines already have outlines.
- Cost (99, measured 2026-12-20): ≈ 0.27–0.40 s a frame at 2K once warm; the first frame of each scene 1–2 s, setup ≈ 20 s (shader compile + sky conversion). Fewer, bigger meshes; `rope` makes ~3k-segment tubes (fine for a few). No post-processing/bloom.
- **GPU memory** (the AMD GPU shares the 7 GB RAM): use **≤ 4 HDRIs per video**, keep `mapSize` 2048 (4096 crashed the GPU with 4 skies). A lost WebGL context shows as an **all-black still** (log: `CONTEXT_LOST_WEBGL` or `VALIDATE_STATUS false`): free RAM (close Chrome/VS Code windows) and run it again.
- Debug: `window.__realDebug = true;` at the top of a scene file logs each sky's measured sun direction, strength and exposure in the still log.
- Too dark/bright: `exposure: 1.2` / `0.85` (multiplier). Shadows too weak/strong: `sun: { scale: 1.3 }`. Background too sharp/busy: `background: 0.05` (blur).

**Files per video** (paths from `functions/`):
- script `scripts/ex3d/videos/decrypted-things/NN.json`
- scene file `scripts/ex3d/videos/decrypted-things/NN.js`
- video folder `../Channels/Decrypted Things/Videos/NN <folder>/` (made by the draft prep), timeline in `3d/timeline.json`, stills in `3d/stills/`

**Never edit** `page/*`, `kit/*`, `render.mjs`, `channels.mjs`, `locked.mjs`, `sheet.mjs`, `ex-3d-prep.ts`, `.local/*`, `channel.json`, or another video's files. Put every helper inside your own NN.js.

## 1. Scene file (NN.js)

### Imports (absolute URLs, served by render.mjs)
```js
import { THREE, V3, ui, camera, W, H, clamp01, ease, lerp, k, win, fract, hash, sky, lights, box, glide } from "/core.js";
import { loadPeople, person, SKIN } from "/kit/people.js";       // optional
import { makePlane } from "/kit/plane.js";                       // optional
import { cross, tick, arrow, sparkles, nameTag } from "/kit/icons.js";
```
Everything `/core.js` exports: `THREE, W(1080), H(1920), V2, V3, canvas, renderer, camera, ENV, X, ui, T, M, clamp01, ease, lerp, k, win, fract, hash, rng, tex, blotch, sky, splinePts, radiusAt, shell, band, caps, lathe, vessel, BACK, FRONT, lights, room, windowLight, box, sprites, setSprite, dots, setDot, glide, rrect, runs, drawRuns, wrap`.
Use `THREE` from core (don't load three.js a second way).

### Exports
| export | required | what |
|---|---|---|
| `SCENES` | yes | `{ sceneKey: (c, tl) => ({ scene, update(t) }) }`. Every `scene` in the JSON must be a key here, or setup throws `No scene "x"`. |
| `THUMB` | yes (for us) | thumbnail frame, see section 3 |
| `preload(tl)` | if needed | `async`, runs before materials: `await loadPeople([...])` |
| `materials({ THREE, T, M, tex, blotch })` | optional | runs once after the shared T/M are built: add `M.myThing = …` |
| `GROUP` | optional | `{ sceneKey: groupKey }`: consecutive lines whose keys map to the same group share ONE factory call |
| `theme` | don't | the channel's `"toy"` theme comes from channel.json |

Setup order: import NN.js → fonts → `preload(tl)` → shared materials → `materials()` → one factory call per group → shader compile.

### Groups, factories and cues
- Lines (after `skip` ones are dropped) are grouped: consecutive lines with the same `GROUP[scene] ?? scene` form one group. The factory runs **once per group**. A key used in two separate places (not back to back) is built twice, as two separate groups.
- Factory arguments: `c` = cues for the group's own lines: `c.s(i)` = start (s) of line i, `c.e(i)` = end, `c.n` = number of lines (i is clamped to the last line). `tl` = the timeline (`tl.duration`, `tl.lines[{n,scene,start,end,text,say}]`, `tl.loop`, `tl.draft`, `tl.fps`).
- Returns `{ scene: THREE.Scene, update(t) }` (01 also returns `item: null`; `item` is only for numbered-list videos, so leave it out).
- A group is on screen from `from` = halfway between the previous group's last line end and its own first start (0 for the first group), until the next group's `from` (the last group runs to the end). Start camera keys a little before `c.s(0)` (01: `c.s(0) - 0.4`). The toy theme makes **hard cuts** (no fades), and loop videos have no fade at the end either.
- Handy local helper (from 01): `const at = (c, i, f) => c.s(i) + (c.e(i) - c.s(i)) * f;`, a time `f` of the way through line i.
- Animate only relative to `c.s/c.e`. Times change when the real voice replaces the draft.

### update(t)
- Called for each frame of the group, and once at `t = THUMB.at` for the thumbnail. Build every mesh, material, geometry and time constant in the factory; update(t) only moves, shows and hides things.
- **One camera is shared by all scenes: set it in every update**, with `glide(...)` or by hand: `camera.position.set(..); camera.lookAt(..); camera.fov = 42; camera.updateProjectionMatrix(); camera.updateMatrixWorld(true);` (the matrices must be current before `ui.label` / projecting points).
- `ui` is cleared each frame (`labels`, `draw`, `note`, `hook`, `backdrop`), so push what you want again in every update.
- A frame must be a pure function of t: no `Math.random`, no clocks, no state that builds up between frames. Use `hash(i, seed)` (0–1, deterministic) or `rng(seed)` (in the factory only).

### Timing and motion (util.js)
- `clamp01(x)`; `lerp(a, b, f)`; `ease(x)` (cubic in-out, clamped); `fract(x)`; `hash(i, s=0)`.
- `k(t, a, b)`: eased 0→1 between a and b (0 before, 1 after).
- `win(t, a, b, fi=0.35, fo=0.35)`: 0→1→0, in over `fi` s from a, out over `fo` s before b. Use it for every label and icon.
- Loops/oscillation: `Math.sin(t * w + i)`, `fract(t * speed + hash(i, 3))`.

### Camera: `glide(keys, t, fov = null, zoom = 1)`
`keys = [{ t, p: [x,y,z], l: [x,y,z] }, …]` (p = position, l = look-at). A smooth path that passes through every key without stopping; it eases only at the first and last key, and holds them outside the range. Pass a fov (01 uses 34–42; the default camera fov is 38, near 0.01, **far 200**: anything beyond 200 units disappears).
How far to stand: at fov 36 the frame shows about **0.65·d high × 0.37·d wide** at distance d. To show an object `w` wide, use d ≳ w / 0.3. The frame is narrow, so check how wide things are, not how tall. Pull back until the whole object fits, with a margin.

### Light, sky, backdrops
- `lights(scene, { sun=[3,4.5,2.5], target=[0,0.3,0], color, power=3.2, hemi=[sky,ground,int], box=2.5, env=0.55 })` → `{ sun, hemi }`. Shadows are cast from the sun; `box` = shadow area half-size around `target` (keep it just over the set, for crisp shadows). It also sets the soft room environment.
  - Diagram / close shots (01 `labLights`): `{ sun:[-2,3,2], target:[0,0,-0.05], color:0xffffff, power:1.9, hemi:[0xffffff,0x8a93a6,0.75], box:1.6, env:0.45 }`. Full sun washes out the toy look.
  - Outdoor (01 apron): `power 3.2, hemi:[0xe8f4ff,0x8a8070,0.9], env 0.7` + `scene.fog = new THREE.Fog(0xcfe9ff, 18, 60)`.
- Background: `scene.background = sky("#4fa3f7", "#cfe9ff")` (vertical gradient) or `new THREE.Color(…)`. Or leave it null and set a 2D painter **every frame**: `ui.backdrop = (X, t) => { …fill 1080×1920… }`; it is drawn under the 3D (the renderer is transparent). With neither, the background is **black**.
- **splitBackdrop lesson (01 section views):** the 2D backdrop is split along a wall line projected to the screen (sky on one side, a warm cabin on the other). Points projected far along a wall land off-screen, or flip when they are behind the camera, so never build the polygon from the projected ends. Project two nearby points, take the line's **midpoint**, its unit direction and its normal (flipped to point at a known cabin-side point), then fill a half-plane reaching `far = 30000` px both ways. Copy `splitBackdrop(wall, cabin)` from 01 into your own file if you need it.

### Materials
- In the toy look, use plain colours: `const std = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.55, metalness: 0, ...o });`. Make them once (a lazy `mats()` like 01, or in `materials()`), never in update.
- Shared `M.*` (village set): `clay cut mud mudCut floor wall ochre wood rope brass gold water drop seep cloth white grainOld grainNew grainBit leaf sand tiles rafter redOxide granite ground plant trunk kolam marigold tomato brinjal chilli carrot ribbon`. Shared `T.*`: same textures plus `T.soft` (soft round sprite), `T.ring`, `T.flags` (array of materials).
- `tex(size, (g, s, rnd) => draw…, { repeat:[1,1], color:true, seed:1 })` → a CanvasTexture (repeat wrapping). `blotch(g, s, r, base, soft, fine)` fills it with organic colour variation: `soft`/`fine` = `[[count, radius, [colours], alpha], …]`.
- See-through panes (01 `paneMat`): `MeshPhysicalMaterial({ transparent, opacity, depthWrite:false, side:DoubleSide, clearcoat:1 })` plus an `EdgesGeometry` outline so they read on screen. `emissive` + `emissiveIntensity` may pulse gently ("this layer carries the load"). There is no bloom.

### Geometry helpers (core.js)
- `box(w, h, d, mat, x, y, z, scene?)` → mesh (casts and receives shadows; added to the scene if one is given).
- `shell(ctl, thick, n=72)` → `{ outer, inner, section }` from a profile `ctl = [[radius, y], …]` (bottom → top); `lathe(points, mat, [start, len] = full, seg = 72)` → a mesh. A hollow cup is `lathe(shell(ctl, t).section, mat)`. `radiusAt(pts, y)` = the profile radius at height y. `vessel(ctl, thick, { mat, cutMat, water:{level} })` → `{ group, open(x) }`, a pot that cuts away (x 0→1 slides the front half off).
- `sprites(scene, n, { map:T.soft, color, blending })` → a pool; `setSprite(s, x, y, z, size, opacity)` (steam, dust, glows).
- `dots(scene, n, mat, r=0.006, seg=8)` → an InstancedMesh; `setDot(mesh, i, x, y, z, s=1, sy, sz, rot)` per instance, then `mesh.instanceMatrix.needsUpdate = true` (air molecules, drops). Hide unused ones with `setDot(m, i, 0, -99, 0, 0.0001)`.
- `room()` and `windowLight()` build the old village sets (warm Ulagam look); not needed here.

### 2D layer: labels, icons, notes
- `ui.label(id, text, posV3, a, kind)`: a pill with a stem and a dot pinned to a 3D point. The pill sits about 90–175 px **above** the point, and its x is kept within 40…930. Kinds in the toy theme: `""` (orange), `"cool"` (blue), `"hot"` (red), `"good"` (green). Only short Tamil words.
- `ui.draw.push((X, t) => …)`: free 2D drawing after the labels. Fonts: `"Cap"` (captions, bold Tamil), `"Lab"`, `"Head"` (Tamil headings), `"Pop"` (Latin digits, e.g. `'120px "Pop"'`).
- Icons (kit/icons.js, `a` = 0–1 fade + pop): `cross(X, x, y, size, a)`, `tick(X, x, y, size, a)`, `arrow(X, x, y, angle, len, a, color="#fff", width=34)` (angle 0 = right, `-Math.PI/2` = up), `sparkles(X, x, y, r, a, t, n=7, seed=1)`, `nameTag(X, text, x, y, a, { font, bg, ink, border })` (the big "இதுக்கு பேரு …" tag).
- From 3D to the screen (01 helper): `const screen = v => { const p = v.clone().project(camera); return { x: (p.x+1)/2*W, y: (1-p.y)/2*H }; };`. Call it inside `ui.draw` callbacks or after the camera is set.
- `ui.note = { html: "a <em>b</em>", a }` puts a pill at y 1060; `ui.hook = { html, a }` puts big words from y 540 (the captions hide while `ui.hook` is set and t < 0.5). Mostly unused in 01.

### People (kit/people.js, Quaternius CC0)
- `preload`: `await loadPeople(["Casual_Female"])`. Models: `Casual_Female, Casual2_Female, Casual_Male, Worker_Female, Worker_Male`.
- `const p = person(name, { height: 1.65, colors: { Skin: SKIN.wheat, Shirt: 0xe2456a, Pants:…, Hair:…, Vest:…, Hat:… }, rough: 0.75 })`: feet at y 0, facing +z. Add `p.group` to the scene and move or turn `p.group`. `SKIN = { light, wheat, brown, dark }`.
- Every frame: `p.pose("Idle", t)` or `p.blend([["RecieveHit", t - t0, w], ["Idle", t, 1 - w]])` (weights add up to 1). Animations: `Idle, Walk, Walk_Carry, SitDown, StandUp, PickUp, Victory, Defeat, Punch, RecieveHit` (sic), `Shoot_OneHanded`. Idle and Walk loop; the others hold their last frame. `p.duration(name)` gives a clip's length.
- `p.bones(/hip|pelvis/i)` → `[{ name, p: V3 world }]`, after posing and `scene.updateMatrixWorld(true)`. 01 `cabin` poses `SitDown` once in the factory, lowers the group so the feet touch the floor (`bones(/foot|toe/i)`), then builds the seat around the hip bone.

### Plane (kit/plane.js)
`const plane = makePlane({ body:0xffffff, stripe:0x2a6fdb, tail:0xff8a1f, window, engine })` → `{ group, materials }`. Nose +x, about 6 units long, belly at y ≈ -0.33. Scale it with `group.scale`.

## 2. Script (NN.json)
```json
{
 "title": "<YouTube title, Tamil + emoji>",
 "folder": "<English Folder Name>",
 "flow": true,
 "lines": [
  { "n": 1, "take": "all", "scene": "hook", "text": "<hook line>", "say": "<optional>" },
  { "n": 2, "take": "all", "scene": "build", "text": "…" },
  …
  { "n": 14, "take": "all", "same": 1, "scene": "outro", "text": "<exact text of line 1>", "say": "<line 1's say, if any>" }
 ]
}
```
- `text` = the caption (digits and English words allowed: "35,000", "Flight"). `say` = what the voice reads, only when it differs: Tamil script, **numbers spelled out**, English words in Tamil script ("35,000 அடி" → "முப்பத்தஞ்சாயிரம் அடி", "Flight" → "ஃப்ளைட்").
- Line 1 = the hook (a punchy payoff or question about the thing). The middle lines tell a build-it story ("let's make one ourselves → problem → fix → next problem → … → its name"). The last line repeats line 1 for the loop, with `"same": 1` (it reuses line 1's recorded audio) and the next free `n`.
- `"skip": true` drops a line (not in the timeline, not spoken). Every line takes `"take": "all"` (one continuous recording).
- Draft timing (`--draft`): each line lasts `max(1.2, letters × 0.064 + 0.25)` s, counting the letters of `say ?? text` without spaces. 0.45 s between lines, 0.65 s at a scene change; the first line starts at 0.15 s; 0.25 s tail. **Target 55–75 s** (≈ 14–18 lines, ≈ 700–1000 letters of `say ?? text` in all).

## 3. THUMB (thumbnail frame)
The video's last 0.1 s show `THUMB`: the 3D at time `THUMB.at`, with **no ui labels or icons**, plus the title lines. If the folder has a `thumbnail.png/jpg/webp`, that picture replaces the 3D (the text is still written on top).
```js
export const THUMB = {
  at: 20.5,            // a time when the key object is fully shown (check timeline.json; re-check after the real voice)
  y: 130,              // top of the first line
  lines: [
    { text: "Flight ஜன்னல்ல", kind: "ink", size: 92 },               // navy text with a white outline (color/em to change)
    { text: "ஏன் இந்த <em>ஓட்டை?</em>", kind: "banner", size: 88 },  // white on a tilted red band, <em> = yellow
    { text: "வாங்க <em>தெரிஞ்சுக்கலாம்</em>", kind: "banner", size: 72, y: 1650, color: "#0b1d4a", stroke: "#030a1f", tilt: 0.025 },
  ],
};
```
Lines shrink to fit the width (ink 960 px, banner 880 px). Each `kind:"banner"` line accepts `color` (band), `stroke`, `em` and `tilt` (default -0.035). Keep the last line exactly as shown: the navy "வாங்க தெரிஞ்சுக்கலாம்" banner at y 1650.

## 4. Frame layout (1080 × 1920)
- **Captions** (engine-drawn, toy theme): centred at x 500, 76 px, baselines at y ≈ 1664 (and 1756 for a 2nd line), so text fills ≈ y 1590–1790. Keep key objects, labels and icons **above y ≈ 1450**.
- **Watermark** "@DecryptedThings" bottom right (y ≈ 1868).
- The Shorts buttons sit on the right edge in the lower half: keep important things within x ≈ 60–900. The top (y 150–500) is safe, and is where 01 puts its ticks and crosses (`tick(X, 540, 420, …)`).
- Aim the camera so the subject sits around y 500–1300.

## 5. Rules
- Pure function of t (`hash`, never `Math.random`). Build geometry and materials once per factory (cache geometries in a `Map` if they are rebuilt, as 01's `paneGeo` does). Never allocate in update except small `V3`s.
- Keep triangle counts sane: spheres 20×14, cylinders ≤ 96 segments, `dots` for many small things, ≤ ~2 people per scene, shadows only on things that matter (`castShadow = false` on tiny parts).
- The look: bright, clean, toy-like (01): saturated plain colours, white/sky backgrounds, soft shadows, oversized hero objects. **No glow or bloom**, no dark moody sets, no text baked into 3D.
- Pull the camera back far enough that whole objects show (check the stills). One idea per shot. Every line gets visible change (something moves, appears, a label or an icon).
- No brands or logos, no real airline or company liveries.

## 6. Commands (run from `D:/Gowtham/My-Live-Websites/youtube-for-me/functions`)
```powershell
# draft timeline (no voice): makes the video folder + 3d/timeline.json (prints the line count and duration)
node .local/ex-3d-prep.js --v=NN --draft
# stills under the machine-wide Chrome lock (ONLY this way; never a full render, never --preview)
node scripts/ex3d/locked.mjs node scripts/ex3d/render.mjs --v=NN --still=0.5,3.2,8,15.4
# contact sheet, then look at it with the Read tool
node scripts/ex3d/sheet.mjs "<video>/3d/stills" "<scratch>/sheet.jpg" 5 270
```
- Line times: `<video>/3d/timeline.json` (`lines[].start/end`, `duration`). The render log also prints each group's `key from–to`.
- Stills are saved as `t012.5.jpg` (old ones stay: delete them before a new batch, or the sheet mixes them). Thumbnail frame: `--still=<duration - 0.05>`.
- Harmless log noise: one `404` (favicon), `X4122` shader warnings, "PCFSoftShadowMap has been removed".
- The draft prep refuses a video that already has its real voice; never use `--force`. No npm scripts, no voice recording, no upload, no git.
- Page errors show up as `page error: …` in the still log. A thrown factory error stops setup.

## 7. Skeleton NN.js (verified: hook → build (3 lines) → outro, with THUMB)
Script used: 5 lines: `1 hook`, `2-4 build`, `5 outro (same: 1)`. Draft ≈ 14 s.
```js
/**
 * Decrypted Things NN "<Title>": one-line story summary.
 * Scenes: hook (= outro, the loop), build (lines 2-4: cup → hot tea → handle).
 */
import { THREE, V3, ui, camera, W, H, clamp01, ease, lerp, k, win, fract, hash, sky, lights, box, shell, lathe, radiusAt, sprites, setSprite, glide } from "/core.js";
import { loadPeople, person, SKIN } from "/kit/people.js";
import { cross, tick, arrow, sparkles, nameTag } from "/kit/icons.js";

export async function preload() {
  await loadPeople(["Casual_Female"]);
}

// ───────────── helpers (keep them in this file) ─────────────
/** A time `f` (0-1) of the way through the group's i-th line. */
const at = (c, i, f) => c.s(i) + (c.e(i) - c.s(i)) * f;
/** A world point → 2D frame pixels (call after glide / camera set). */
const screen = (v) => {
  const p = v.clone().project(camera);
  return { x: ((p.x + 1) / 2) * W, y: ((1 - p.y) / 2) * H };
};
const std = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.55, metalness: 0, ...o });
let MAT = null;
/** Materials, made once (on first use: T/M from core exist by then). */
function mats() {
  if (MAT) return MAT;
  MAT = {
    cup: std(0xffffff, { roughness: 0.3 }),
    tea: std(0x8a4a1c, { roughness: 0.15 }),
    handle: std(0xff7a1a, { roughness: 0.35 }),
    table: std(0xf2b15b, { roughness: 0.6 }),
    floor: std(0xcfe6ff, { roughness: 0.9 }),
  };
  return MAT;
}

/** The shared set: sky, soft toy light, floor, a table (top at y = 0.8). */
function set(scene) {
  const M = mats();
  scene.background = sky("#4fa3f7", "#dff1ff");
  lights(scene, { sun: [2.5, 4, 3], target: [0, 0.8, 0], color: 0xffffff, power: 2.2, hemi: [0xffffff, 0x8a93a6, 0.8], box: 2.2, env: 0.5 });
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(30, 30), M.floor);
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  scene.add(floor);
  box(1.6, 0.06, 0.9, M.table, 0, 0.77, 0, scene);
  for (const [x, z] of [[-0.72, -0.37], [0.72, -0.37], [-0.72, 0.37], [0.72, 0.37]]) box(0.06, 0.74, 0.06, M.table, x, 0.37, z, scene);
}

const TEA = 0.235; // tea level inside the cup
/** A toy cup (oversized, 0.26 tall) on the table: a lathe shell, tea inside, a handle, steam. */
function cup(scene) {
  const M = mats();
  const g = new THREE.Group();
  const sh = shell([[0, 0], [0.09, 0.005], [0.1, 0.12], [0.11, 0.26]], 0.012);
  g.add(lathe(sh.section, M.cup));
  const teaY = TEA;
  const tea = new THREE.Mesh(new THREE.CylinderGeometry(radiusAt(sh.inner, teaY) - 0.002, radiusAt(sh.inner, 0.02), teaY - 0.02, 48), M.tea);
  tea.position.y = 0.02 + (teaY - 0.02) / 2;
  g.add(tea);
  const handle = new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.016, 14, 40, Math.PI), M.handle);
  handle.rotation.z = -Math.PI / 2;
  handle.position.set(0.1, 0.13, 0);
  handle.castShadow = true;
  g.add(handle);
  g.position.set(0, 0.8, 0.1);
  scene.add(g);
  const steam = sprites(scene, 6, { color: 0xffffff });
  return {
    group: g, tea, handle,
    /** Steam puffs rising from the cup, a pure function of t. */
    steam(t, a) {
      steam.forEach((s, i) => {
        const u = fract(t * 0.45 + hash(i, 3));
        setSprite(s, (hash(i, 4) - 0.5) * 0.1, 1.08 + u * 0.35, 0.1, 0.08 + u * 0.12, a * 0.7 * Math.sin(u * Math.PI));
      });
    },
  };
}

// ───────────── hook + outro: the cup close up, a red ring on the handle ─────────────
function hero(c, tl, mode) {
  const scene = new THREE.Scene();
  set(scene);
  const cp = cup(scene);
  scene.updateMatrixWorld(true);
  const H0 = cp.handle.getWorldPosition(new V3()).add(new V3(0.06, 0, 0));
  // "end" plays the same shot as the hook, timed to its own line: the video's end matches its start.
  const t0 = mode === "end" ? c.s(0) - 0.15 : 0;
  const keys = [{ t: t0, p: [0.45, 1.38, 1.8], l: [0.06, 0.96, 0.1] }, { t: c.e(0) + 0.3, p: [0.36, 1.3, 1.5], l: [0.07, 0.95, 0.1] }];
  return {
    scene,
    update(t) {
      glide(keys, t, 36);
      cp.steam(t, 1);
      const a = win(t, c.s(0) + 0.2, c.e(0) + 0.8, 0.2, 0.3);
      if (a < 0.003) return;
      ui.draw.push((X, tt) => {
        const p = screen(H0);
        X.globalAlpha = a;
        X.lineWidth = 14;
        X.strokeStyle = "#ff2d20";
        X.beginPath();
        X.arc(p.x, p.y, 120 * (0.7 + 0.3 * ease(a)), 0, Math.PI * 2);
        X.stroke();
        arrow(X, p.x + 250, p.y - 250, Math.atan2(1, -1), 170, a, "#ff2d20", 30);
        sparkles(X, p.x, p.y, 160, a, tt, 6, 21);
      });
    },
  };
}

// ───────────── build: lines 2-4 (c.n = 3) ─────────────
function build(c) {
  const scene = new THREE.Scene();
  set(scene);
  const cp = cup(scene);
  cp.handle.visible = false;
  const pax = person("Casual_Female", { height: 1.6, colors: { Skin: SKIN.wheat, Shirt: 0xe2456a, Pants: 0x24324f, Hair: 0x1a1210 } });
  pax.group.position.set(-0.35, 0, -0.75);
  scene.add(pax.group);
  // Times, from the cues once (not per frame).
  const tPop0 = at(c, 0, 0.2), tPop1 = at(c, 0, 0.6);
  const tTea0 = c.s(1), tTea1 = at(c, 1, 0.4), tHot = at(c, 1, 0.6);
  const tH0 = at(c, 2, 0.4), tH1 = at(c, 2, 0.75);
  const keys = [
    { t: c.s(0) - 0.4, p: [1.4, 1.75, 4.2], l: [0, 1.0, 0] },
    { t: c.e(0), p: [1.1, 1.6, 3.6], l: [0, 1.0, 0] },
    { t: at(c, 1, 0.5), p: [0.75, 1.75, 2.3], l: [0.05, 0.98, 0.1] },
    { t: c.e(2) + 0.5, p: [0.6, 1.7, 2.1], l: [0.08, 0.98, 0.1] },
  ];
  return {
    scene,
    update(t) {
      glide(keys, t, 36);
      // Line 2: the cup pops up on the table.
      const pop = k(t, tPop0, tPop1);
      cp.group.scale.setScalar(Math.max(0.001, pop * (1 + 0.15 * Math.sin(pop * Math.PI))));
      // Line 3: tea fills, steam, a hot label, a red cross; she flinches.
      const fill = k(t, tTea0, tTea1);
      cp.tea.visible = fill > 0.01;
      cp.tea.scale.y = Math.max(0.001, fill);
      cp.tea.position.y = 0.02 + ((TEA - 0.02) * fill) / 2;
      cp.steam(t, fill);
      const hit = t > tHot ? Math.min(1, (t - tHot) * 4) * (1 - k(t, c.e(1), c.e(1) + 0.4)) : 0;
      pax.blend(hit > 0.001 ? [["RecieveHit", t - tHot, hit], ["Idle", t, 1 - hit]] : [["Idle", t, 1]]);
      ui.label("hot", "80°C சூடு", new V3(0, 1.08, 0.1), win(t, tTea1, c.e(1) + 0.3, 0.25, 0.2), "hot");
      ui.draw.push((X) => cross(X, 540, 420, 150, win(t, tHot, c.e(1) + 0.3, 0.15, 0.2)));
      // Line 4: the handle flies in, a name tag, a tick.
      const h = k(t, tH0, tH1);
      cp.handle.visible = h > 0.01;
      cp.handle.position.set(0.1 + (1 - h) * 0.5, 0.13 + Math.sin(h * Math.PI) * 0.1, 0);
      const hp = screen(cp.handle.getWorldPosition(new V3()));
      ui.draw.push((X, tt) => {
        sparkles(X, hp.x, hp.y, 110, win(t, tH1 - 0.05, tH1 + 0.9, 0.1, 0.4), tt, 7, 2);
        tick(X, 540, 420, 130, win(t, tH1, c.e(2) + 0.5, 0.15, 0.2));
        nameTag(X, "கைப்பிடி", 540, 640, win(t, tH1, c.e(2) + 0.5, 0.2, 0.2));
      });
    },
  };
}

/** Thumbnail frame (last 0.1 s; a thumbnail.png in the video folder replaces the 3D). `at` = a good moment. */
export const THUMB = {
  at: 1.6,
  y: 130,
  lines: [
    { text: "Cup-க்கு", kind: "ink", size: 96 },
    { text: "ஏன் இந்த <em>கைப்பிடி?</em>", kind: "banner", size: 88 },
    { text: "வாங்க <em>தெரிஞ்சுக்கலாம்</em>", kind: "banner", size: 72, y: 1650, color: "#0b1d4a", stroke: "#030a1f", tilt: 0.025 },
  ],
};

export const SCENES = {
  hook: (c, tl) => hero(c, tl, "start"),
  build,
  outro: (c, tl) => hero(c, tl, "end"),
};
```
To start a new video: copy this, rename the scenes, keep `hook`/`outro` as one function with a mode (`"end"` = the same shot timed to the outro line, so the end matches the start for the loop), then add one factory per story beat.
