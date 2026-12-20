/**
 * Real-look assets for ex3d (videos 42 on): CC0 HDRIs and PBR textures from Poly Haven (polyhaven.com,
 * every asset CC0, no attribution required; credits.json keeps the authors anyway).
 *
 *   node scripts/ex3d/real-assets.mjs                          the starter set below (skips what is already here)
 *   node scripts/ex3d/real-assets.mjs --hdri=id,id --tex=id,id  more (ids from polyhaven.com/hdris, /textures)
 *   node scripts/ex3d/real-assets.mjs --list                    what is here, with sizes
 *   options: --res=1k|2k (HDRIs, default 2k)  --tres=1k|2k (textures, default 1k)  --disp (also the height map)
 *
 * Files (served by render.mjs at /assets/real/…, read by kit/real.js through index.json):
 *   assets/real/hdri/<id>.hdr
 *   assets/real/tex/<id>/diff.jpg (sRGB colour)  nor.jpg (OpenGL normal)  arm.jpg (R = AO, G = rough, B = metal)  [disp.jpg]
 *   assets/real/index.json   { hdri: { id: { res, file } }, tex: { id: { res, maps: [...] } } }
 *   assets/real/credits.json { id: { type, name, authors, license: "CC0", url } }
 * The folder is git-ignored (≈100 MB): run this script once on a new machine.
 */
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { HERE, arg } from "./channels.mjs";

const DIR = path.join(HERE, "assets", "real");
const UA = { headers: { "User-Agent": "ex3d-asset-fetch/1.0" } };

/** The starter set (picked 2026-12-20 for the ancient Tamil/Indian craft videos 42–48). */
export const STARTER = {
  hdri: [
    "kloofendal_48d_partly_cloudy_puresky", // sunny midday, white clouds: temple courtyards, quarries, any bright outdoor
    "qwantani_late_afternoon_puresky", // low warm sun, long shadows: golden-hour hero shots, endings
    "kloofendal_overcast_puresky", // soft grey sky, no hard shadows: calm, workshops outside, monsoon
    "kloofendal_misty_morning_puresky", // white mist: Nilgiri hills, early morning
    "rainforest_trail", // green forest all round: Kerala forest hill temple, jungle paths
    "misty_pines", // tall trees in fog: Nilgiri sholas/eucalyptus, hill huts
    "secluded_beach", // blue sea, sand, rocks, sun: coast, pearl diving boats
    "hayloft", // warm wooden barn interior: workshops (bronze casting, manuscript copying)
    "smelting_tower_interior", // dim stone room with one bright door: temple sanctum, forge, caves
  ],
  tex: [
    "rock_01", // smooth grey weathered stone: carved granite pillars, sculptures, monolith
    "granite_tile_04", // grey granite slabs with joints: temple courtyard floors, steps
    "granite_wall", // rough coursed granite blocks: fort/temple walls, big block courses
    "sandstone_blocks_05", // neat dressed blocks: built walls, gopuram base (tint grey for granite)
    "old_sandstone_02", // chipped, chiselled sandstone: carving close-ups, quarry faces
    "rock_boulder_dry", // pale weathered boulder: raw quarry rock, hillside rock
    "coast_sand_01", // fine beach sand: shore, boats on sand
    "aerial_beach_01", // rippled sand: sea floor (pearl beds), dunes
    "brown_mud_dry", // dry soil with pebbles: work sites, village ground, ramps
    "cracked_red_ground", // red earth: Tamil Nadu red soil, laterite ground
    "forest_leaves_02", // leaf litter and moss: forest floor (Kerala, Nilgiri)
    "leafy_grass", // green grass ground: fields, hill slopes
    "raw_wooden_floor_01", // weathered planks: scaffolds, boats, boards, doors
    "bark_brown_02", // tree bark: logs, posts, tree trunks, rollers
    "palm_tree_bark", // palm trunk: coconut/palmyra trees, coast
    "bamboo_wall", // bamboo poles: scaffolds, hut walls
    "reed_roof_04", // thatch: hut roofs (Toda huts, village sheds)
    "clay_plaster", // mud plaster: hut walls, clay moulds (bronze casting)
    "clay_floor_001", // smooth clay floor: workshop/hut floors
    "rust_coarse_01", // rusted iron: tools, chains, old metal
    "hessian_230", // jute/burlap weave: sacks, cloth, rope look, palm-leaf bundle wraps
  ],
};

const md5 = (buf) => crypto.createHash("md5").update(buf).digest("hex");
const getJson = async (url) => {
  const r = await fetch(url, UA);
  if (!r.ok) throw new Error(`${url}: HTTP ${r.status}`);
  return r.json();
};
async function download(url, file, sum) {
  const r = await fetch(url, UA);
  if (!r.ok) throw new Error(`${url}: HTTP ${r.status}`);
  const buf = Buffer.from(await r.arrayBuffer());
  if (sum && md5(buf) !== sum) throw new Error(`${url}: md5 mismatch`);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, buf);
  return buf.length;
}
const readJ = (f, d) => (fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, "utf8")) : d);

const indexFile = path.join(DIR, "index.json");
const creditsFile = path.join(DIR, "credits.json");
const index = readJ(indexFile, { hdri: {}, tex: {} });
const credits = readJ(creditsFile, {});
const save = () => {
  fs.mkdirSync(DIR, { recursive: true });
  fs.writeFileSync(indexFile, JSON.stringify(index, null, 1));
  fs.writeFileSync(creditsFile, JSON.stringify(credits, null, 1));
};

if (arg("list")) {
  let total = 0;
  const size = (f) => (fs.existsSync(f) ? fs.statSync(f).size : 0);
  for (const [id, h] of Object.entries(index.hdri)) {
    const s = size(path.join(DIR, h.file));
    total += s;
    console.log(`hdri ${id} ${h.res} ${(s / 1e6).toFixed(1)} MB`);
  }
  for (const [id, t] of Object.entries(index.tex)) {
    const s = t.maps.reduce((a, m) => a + size(path.join(DIR, "tex", id, `${m}.jpg`)), 0);
    total += s;
    console.log(`tex  ${id} ${t.res} [${t.maps.join(",")}] ${(s / 1e6).toFixed(1)} MB`);
  }
  console.log(`total ${(total / 1e6).toFixed(1)} MB in ${DIR}`);
  process.exit(0);
}

const list = (name) => (arg(name) && arg(name) !== true ? String(arg(name)).split(",").map((s) => s.trim()).filter(Boolean) : []);
const wantH = list("hdri"), wantT = list("tex");
const starter = !wantH.length && !wantT.length;
const hdris = starter ? STARTER.hdri : wantH;
const texes = starter ? STARTER.tex : wantT;
const RES = String(arg("res") ?? "2k");
const TRES = String(arg("tres") ?? "1k");
const DISP = !!arg("disp");

/** Poly Haven's info for an id, checked to be the right kind (0 = HDRI, 1 = texture). */
async function info(id, type) {
  const i = await getJson(`https://api.polyhaven.com/info/${encodeURIComponent(id)}`);
  if (i.type !== type) throw new Error(`${id} is not a${type === 0 ? "n HDRI" : " texture"} on Poly Haven`);
  credits[id] = { type: type === 0 ? "hdri" : "texture", name: i.name, authors: Object.keys(i.authors ?? {}), license: "CC0", url: `https://polyhaven.com/a/${id}` };
  return i;
}

let got = 0, bytes = 0;
const fail = [];
/** Runs the jobs `n` at a time (the CDN is slow per connection on this line, ~150 KB/s). */
async function pool(jobs, n = 4) {
  let i = 0;
  await Promise.all(Array.from({ length: Math.min(n, jobs.length) }, async () => {
    while (i < jobs.length) await jobs[i++]();
  }));
}
const hdriJob = (id) => async () => {
  const file = `hdri/${id}.hdr`;
  if (index.hdri[id] && fs.existsSync(path.join(DIR, file))) return;
  try {
    await info(id, 0);
    const f = await getJson(`https://api.polyhaven.com/files/${encodeURIComponent(id)}`);
    const res = f.hdri[RES] ? RES : "1k";
    const e = f.hdri[res].hdr;
    const n = await download(e.url, path.join(DIR, file), e.md5);
    bytes += n;
    index.hdri[id] = { res, file };
    got++;
    console.log(`hdri ${id} ${res} ${(e.size / 1e6).toFixed(1)} MB`);
    save();
  } catch (e) {
    fail.push(id);
    console.error(`hdri ${id}: ${e.message}`);
  }
};
// Poly Haven map names → our file names.
const MAPS = { diff: "Diffuse", nor: "nor_gl", arm: "arm", disp: "Displacement" };
const texJob = (id) => async () => {
  const want = ["diff", "nor", "arm", ...(DISP ? ["disp"] : [])];
  const have = index.tex[id]?.maps ?? [];
  if (want.every((m) => have.includes(m) && fs.existsSync(path.join(DIR, "tex", id, `${m}.jpg`)))) return;
  try {
    await info(id, 1);
    const f = await getJson(`https://api.polyhaven.com/files/${encodeURIComponent(id)}`);
    const maps = [];
    let size = 0;
    for (const m of want) {
      const e = f[MAPS[m]]?.[TRES]?.jpg ?? f[MAPS[m]]?.["1k"]?.jpg;
      if (!e) {
        if (m === "diff") throw new Error("no diffuse map");
        continue;
      }
      const out = path.join(DIR, "tex", id, `${m}.jpg`);
      if (!fs.existsSync(out)) size += await download(e.url, out, e.md5);
      maps.push(m);
    }
    bytes += size;
    index.tex[id] = { res: TRES, maps };
    got++;
    console.log(`tex  ${id} [${maps.join(",")}] ${(size / 1e6).toFixed(1)} MB`);
    save();
  } catch (e) {
    fail.push(id);
    console.error(`tex ${id}: ${e.message}`);
  }
};
await pool([...hdris.map(hdriJob), ...texes.map(texJob)], Number(arg("jobs") ?? 4));
save();
console.log(`${got} new asset(s), ${(bytes / 1e6).toFixed(1)} MB downloaded${fail.length ? `; FAILED: ${fail.join(", ")}` : ""}. Index: ${indexFile}`);
if (fail.length) process.exitCode = 1;
