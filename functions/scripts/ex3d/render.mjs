/**
 * Renders a 3D Short of any channel: page/ (three.js engine) + the video's scene file in headless
 * Chrome, one frame at a time, into "<video>/3d/video.mp4", then mixes in the voice and music →
 * "<video>/<slug>.mp4". Make timeline.json, voice.wav and music.wav first:
 *   Decrypted Things (the 3D Shorts channel): ex-3d-voice → npm run ex-3d-prep -- --v=NN
 *   No voice yet:                npm run ex-3d-prep -- --v=NN --draft   (preview only, browser voice)
 *
 *   node scripts/ex3d/render.mjs --v=NN --preview                     live preview page, every video in a list
 *   node scripts/ex3d/render.mjs --c=<key> --v=16                     whole video (--c: Decrypted Things when left out)
 *   node scripts/ex3d/render.mjs --c=<key> --v=16 --still=2,12.5,40   a few frames as jpg in 3d/stills
 *   node scripts/ex3d/render.mjs --c=<key> --v=16 --from=10 --to=20   a part only (3d/part.mp4, no audio)
 *
 * three.js and puppeteer-core come from the three-d-models project (THREE_DIR / PUPPETEER_FROM);
 * Chrome from CHROME.
 */
import { spawn, spawnSync } from "node:child_process";
import fs from "node:fs";
import http from "node:http";
import { createRequire } from "node:module";
import os from "node:os";
import path from "node:path";
import { FFMPEG, FUNCTIONS, HERE, VIDEOS, arg, lookOf, pickChannel, pickVideo, readJson } from "./channels.mjs";

const SITES = path.resolve(FUNCTIONS, "..", "..");
const THREE_DIR = process.env.THREE_DIR ?? path.join(SITES, "three-d-models", "node_modules", "three");
const PUPPETEER_FROM = process.env.PUPPETEER_FROM ?? path.join(SITES, "three-d-models", "package.json");
const CHROME = process.env.CHROME ?? "C:/Program Files/Google/Chrome/Application/chrome.exe";
const puppeteer = createRequire(PUPPETEER_FROM)("puppeteer-core");

const CH = pickChannel();
const PREVIEW = arg("preview");
const HOST = CH.host ? path.join(CH.dir, CH.host) : null;
const THUMB_NAMES = ["thumbnail.png", "thumbnail.jpg", "thumbnail.jpeg", "thumbnail.webp"];

/** A video of the channel: folder, timeline (read fresh, so the preview follows edits), thumbnail picture. */
function videoCtx(no) {
  const V = pickVideo(CH, ["", "", `--v=${no}`]);
  const tlFile = path.join(V.out, "timeline.json");
  const tl = fs.existsSync(tlFile) ? JSON.parse(fs.readFileSync(tlFile, "utf8")) : null;
  const thumb = THUMB_NAMES.map((f) => path.join(V.dir, f)).find((f) => fs.existsSync(f)) ?? null;
  return { V, tl, thumb };
}
const MAIN = videoCtx(arg("v"));
const VID = MAIN.V;
const { slug, dir: DIR, out: OUT } = VID;
const tl = MAIN.tl;
if (!tl) throw new Error(`No timeline for ${slug}: run ex-3d-prep first (--draft for a video with no voice yet)`);
if (!fs.existsSync(VID.scenesFile)) throw new Error(`No scene file ${VID.scenesFile}`);
// A ready-made thumbnail picture (e.g. made with Gemini) in the video folder: shown for the video's last 0.1 s.
const THUMB_IMG = MAIN.thumb;
if (THUMB_IMG) console.log(`thumbnail picture: ${path.basename(THUMB_IMG)}`);
if (tl.draft && !PREVIEW && !arg("still")) throw new Error(`${slug} has only a DRAFT timeline (no voice yet): record its voice before rendering`);

/** Every video of the channel that has a script (for the preview's video list). */
// --from=NN: the preview's list shows only videos NN and later (e.g. a new batch, not the posted ones).
const LIST_FROM = Number(arg("from") ?? 0);
function videoList() {
  const dir = path.join(VIDEOS, CH.key);
  return fs
    .readdirSync(dir)
    .filter((f) => /^\d+\.json$/.test(f) && Number(f.replace(".json", "")) >= LIST_FROM)
    .sort()
    .map((f) => {
      const no = f.replace(".json", "");
      const s = readJson(path.join(dir, f));
      let state = "script", duration = null;
      try {
        const c = videoCtx(no);
        state = !c.tl ? "script" : c.tl.draft ? "draft" : "voice";
        duration = c.tl?.duration ?? null;
        if (fs.existsSync(path.join(c.V.dir, `${c.V.slug}.mp4`))) state = "rendered";
      } catch {}
      return { no, title: s.title, scene: fs.existsSync(path.join(dir, `${no}.js`)), state, duration };
    });
}

// ── A tiny static server for the page, three.js, the fonts, the video's scene file and the host picture.
// In the preview, "?v=NN" on the page and its files picks any video of the channel.
const PAGE_FILES = new Set(["core.js", "util.js", "materials.js"]);
const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".ttf": "font/ttf", ".png": "image/png", ".glb": "model/gltf-binary", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".webp": "image/webp", ".txt": "text/plain; charset=utf-8" };
const server = http.createServer((req, res) => {
  const [rawPath, query = ""] = req.url.split("?");
  const url = decodeURIComponent(rawPath);
  const qv = new URLSearchParams(query).get("v");
  let ctx = MAIN;
  if (PREVIEW && qv && qv.padStart(2, "0") !== VID.no) {
    try {
      ctx = videoCtx(qv);
    } catch (e) {
      res.writeHead(404).end(String(e.message));
      return;
    }
  } else if (PREVIEW) ctx = videoCtx(VID.no); // fresh timeline after a new prep
  let file = null;
  if (url === "/") file = path.join(HERE, "page", "index.html");
  else if (PAGE_FILES.has(url.slice(1))) file = path.join(HERE, "page", url.slice(1));
  else if (url === "/video.js") file = ctx.V.scenesFile;
  else if (url.startsWith("/kit/")) file = path.join(HERE, "kit", path.basename(url));
  else if (url.startsWith("/assets/") && !url.includes("..")) file = path.join(HERE, "assets", url.slice(8));
  else if (url === "/host.png" && HOST) file = HOST;
  else if (url === "/thumbnail" && ctx.thumb) file = ctx.thumb;
  // A poster for the preview's video list: the thumbnail picture, else the last checked still (the
  // thumbnail frame), else the contact sheet.
  else if (url === "/poster") {
    const stills = path.join(ctx.V.out, "stills");
    const last = fs.existsSync(stills) ? fs.readdirSync(stills).filter((f) => /^t[\d.]+\.jpg$/.test(f)).sort().at(-1) : null;
    file = ctx.thumb ?? (last ? path.join(stills, last) : path.join(ctx.V.out, "sheet.jpg"));
  }
  // The video's YouTube text (TITLE / DESCRIPTION / TAGS), for the preview's side panel.
  else if (url === "/meta") file = path.join(ctx.V.dir, `${ctx.V.slug}.txt`);
  // Preview mode: the player page, its settings, the audio and the video list.
  else if (url === "/preview") file = path.join(HERE, "page", "preview.html");
  else if (url === "/voice.wav" || url === "/music.wav" || url === "/sfx.wav") file = path.join(ctx.V.out, url.slice(1));
  else if (url === "/videos.json") {
    res.writeHead(200, { "content-type": "application/json", "cache-control": "no-store" });
    res.end(JSON.stringify({ channel: CH.name, current: ctx.V.no, videos: videoList() }));
    return;
  } else if (url === "/preview.json") {
    res.writeHead(200, { "content-type": "application/json", "cache-control": "no-store" });
    if (!ctx.tl) {
      res.end(JSON.stringify({ error: `${ctx.V.slug}: no timeline yet (run ex-3d-prep --draft)`, no: ctx.V.no }));
      return;
    }
    const v = `?v=${ctx.V.no}`;
    res.end(
      JSON.stringify({
        no: ctx.V.no,
        tl: { ...ctx.tl, theme: lookOf(CH, ctx.V.script).theme, thumb: ctx.V.script?.thumb ?? null, hookQ: ctx.V.script?.hookQ ?? null, host: !!HOST, thumbImage: !!ctx.thumb, watermark: CH.watermark ?? null, scenes: `/video.js${v}`, thumbUrl: `/thumbnail${v}` },
        audio: { voice: `/voice.wav${v}`, music: `/music.wav${v}`, sfx: `/sfx.wav${v}` },
        title: `${CH.name} · ${ctx.V.slug}`,
        script: ctx.V.script,
      }),
    );
    return;
  } else if (url.startsWith("/three/")) file = path.join(THREE_DIR, url.slice(7));
  else if (url.startsWith("/fonts/")) file = path.join(FUNCTIONS, "assets", "fonts", path.basename(url));
  if (!file || !fs.existsSync(file)) {
    res.writeHead(404).end();
    return;
  }
  const type = TYPES[path.extname(file)] ?? (file.endsWith(".wav") ? "audio/wav" : "application/octet-stream");
  // No caching, so a reload of the preview always shows the latest scene file. Byte ranges for the audio
  // (the browser needs them to seek).
  const size = fs.statSync(file).size;
  const m = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range ?? "");
  if (m) {
    const start = m[1] ? Number(m[1]) : Math.max(0, size - Number(m[2]));
    const end = m[1] && m[2] ? Math.min(size - 1, Number(m[2])) : size - 1;
    res.writeHead(206, { "content-type": type, "cache-control": "no-store", "accept-ranges": "bytes", "content-range": `bytes ${start}-${end}/${size}`, "content-length": end - start + 1 });
    fs.createReadStream(file, { start, end }).pipe(res);
    return;
  }
  res.writeHead(200, { "content-type": type, "cache-control": "no-store", "accept-ranges": "bytes", "content-length": size });
  fs.createReadStream(file).pipe(res);
});
await new Promise((r) => server.listen(PREVIEW ? Number(arg("port") ?? 5177) : 0, "127.0.0.1", r));
const PORT = server.address().port;

// ── Preview: watch the video live in the browser (voice + music, scrub, scene jumps, every video of the
// channel in a list) before rendering. Opens in Microsoft Edge: it has the free Tamil voice the preview uses
// for DRAFT videos (no recorded voice yet).
//   node scripts/ex3d/render.mjs --c=<key> --v=01 --preview      (Ctrl+C to stop; reload the page after edits)
if (PREVIEW) {
  const url = `http://127.0.0.1:${PORT}/preview?v=${VID.no}`;
  console.log(`preview: ${url}  (reload after editing the scene file; Ctrl+C to stop)`);
  const edge = "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe";
  if (!arg("no-open")) {
    if (fs.existsSync(edge)) spawn(edge, [url], { detached: true, stdio: "ignore" }).unref();
    else spawn("cmd", ["/c", "start", "", url], { detached: true, stdio: "ignore" }).unref();
  }
  await new Promise(() => {});
}

const profile = fs.mkdtempSync(path.join(os.tmpdir(), "ex3d-chrome-"));
const browser = await puppeteer.launch({
  executablePath: CHROME,
  headless: true,
  userDataDir: profile,
  protocolTimeout: 0,
  defaultViewport: null,
  args: ["--no-sandbox", "--no-first-run", "--hide-scrollbars", "--mute-audio", "--ignore-gpu-blocklist", "--enable-gpu-rasterization", "--window-size=1080,1920"],
});
const page = (await browser.pages())[0] ?? (await browser.newPage());
await page.setViewport({ width: 1080, height: 1920, deviceScaleFactor: 1 });
const cdp = await page.createCDPSession();
page.on("pageerror", (e) => console.error("page error:", String(e.message ?? e).split("\n")[0]));
page.on("console", (m) => {
  if (m.type() === "error" || m.type() === "warning" || m.type() === "warn") console.log(`page ${m.type()}:`, m.text().slice(0, 200));
});
// 2K (1440×2560) by default: YouTube gives 2K uploads a sharper stream (the user, 2026-12-16). --1080 for Full HD.
const SCALE = arg("1080") ? 1 : 1440 / 1080;
await page.goto(`http://127.0.0.1:${PORT}/?scale=${SCALE}`);
await page.waitForFunction("window.__ready === true", { timeout: 120_000 });
const gpu = await page.evaluate(() => {
  const gl = document.createElement("canvas").getContext("webgl2");
  const ext = gl?.getExtension("WEBGL_debug_renderer_info");
  return ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : "?";
});
console.log(`${CH.name} · ${slug}: ${tl.duration} s · ${Math.round(1080 * SCALE)}×${Math.round(1920 * SCALE)} · WebGL: ${gpu}`);
const plan = await page.evaluate((t) => window.__setup(t), { ...tl, theme: lookOf(CH, VID.script).theme, thumb: VID.script?.thumb ?? null, hookQ: VID.script?.hookQ ?? null, host: !!HOST, thumbImage: !!THUMB_IMG, watermark: CH.watermark ?? null, scenes: "/video.js" });
console.log(plan.join("\n"));

const timing = { draw: 0, shot: 0, n: 0 };
async function frame(t) {
  const a = Date.now();
  // The page composes the 3D frame and the text layer itself and returns the JPEG (base64).
  const data = await page.evaluate((x) => window.__frame(x), t);
  const b = Date.now();
  timing.draw += b - a;
  timing.shot += Date.now() - b;
  timing.n++;
  if (process.env.TIMING && timing.n % 30 === 0) console.log(`draw ${(timing.draw / timing.n).toFixed(0)} ms · shot ${(timing.shot / timing.n).toFixed(0)} ms`);
  return Buffer.from(data, "base64");
}

async function close() {
  await browser.close().catch(() => {});
  server.close();
  await new Promise((r) => setTimeout(r, 300));
  fs.rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 300 });
}

const still = arg("still");
if (still) {
  const dir = path.join(OUT, "stills");
  fs.mkdirSync(dir, { recursive: true });
  for (const s of still.split(",").map(Number)) {
    const t0 = Date.now();
    const jpg = await frame(s);
    fs.writeFileSync(path.join(dir, `t${s.toFixed(1).padStart(5, "0")}.jpg`), jpg);
    console.log(`still ${s} s (${Date.now() - t0} ms)`);
  }
  await close();
  process.exit(0);
}

const FPS = tl.fps;
const from = Number(arg("from") ?? 0);
const to = Math.min(tl.duration, Number(arg("to") ?? tl.duration));
const part = arg("from") !== undefined || arg("to") !== undefined;
const silent = path.join(OUT, part ? "part.mp4" : "video.mp4");
const ff = spawn(FFMPEG, ["-y", "-hide_banner", "-loglevel", "error", "-f", "image2pipe", "-c:v", "mjpeg", "-framerate", String(FPS), "-i", "pipe:0",
  "-c:v", "libx264", "-preset", "medium", "-crf", "17", "-pix_fmt", "yuv420p", "-profile:v", "high", "-threads", "2", "-movflags", "+faststart", silent], { stdio: ["pipe", "inherit", "inherit"] });
const done = new Promise((r, j) => ff.on("close", (c) => (c === 0 ? r() : j(new Error(`ffmpeg ${c}`)))));
const first = Math.round(from * FPS), last = Math.ceil(to * FPS);
const t0 = Date.now();
for (let f = first; f < last; f++) {
  const jpg = await frame(f / FPS);
  if (!ff.stdin.write(jpg)) await new Promise((r) => ff.stdin.once("drain", r));
  if ((f - first) % 150 === 0 && f > first) {
    const per = (Date.now() - t0) / (f - first);
    console.log(`frame ${f}/${last} · ${(per).toFixed(0)} ms/frame · ~${Math.round(((last - f) * per) / 60000)} min left`);
  }
}
ff.stdin.end();
await done;
await close();
console.log(`video: ${silent} (${((Date.now() - t0) / 60000).toFixed(1)} min)`);
if (part) process.exit(0);

// ── Mix: voice (lifted, compressed), music under it (ducked by the voice).
const final = path.join(DIR, `${slug}.mp4`);
// Sound effects (3d/sfx.wav from ex-3d-prep, when the script has any): their own track, not ducked.
const SFX = path.join(OUT, "sfx.wav");
const hasSfx = Array.isArray(tl.sfx) && tl.sfx.length > 0 && fs.existsSync(SFX);
const r = spawnSync(FFMPEG, ["-y", "-hide_banner", "-loglevel", "error",
  "-i", silent, "-i", path.join(OUT, "voice.wav"), "-i", path.join(OUT, "music.wav"), ...(hasSfx ? ["-i", SFX] : []),
  "-filter_complex",
  "[1:a]aresample=48000,highpass=f=70,acompressor=threshold=-18dB:ratio=3,volume=1.6,aformat=channel_layouts=stereo,asplit[voice][key];" +
    "[2:a]volume=0.32[music];[music][key]sidechaincompress=threshold=0.04:ratio=3:attack=30:release=600[bed];" +
    (hasSfx
      ? "[3:a]aresample=48000,volume=0.42,aformat=channel_layouts=stereo[fx];[voice][bed][fx]amix=inputs=3:duration=first:normalize=0,alimiter=limit=0.95[a]"
      : "[voice][bed]amix=inputs=2:duration=first:normalize=0,alimiter=limit=0.95[a]"),
  "-map", "0:v", "-map", "[a]", "-c:v", "copy", "-c:a", "aac", "-b:a", "192k", "-ar", "48000", "-movflags", "+faststart", "-t", String(tl.duration), final], { stdio: "inherit" });
if (r.status !== 0) throw new Error("mix failed");
console.log(`done: ${final}`);
// The YouTube thumbnail: the video's own thumbnail frame (picture + title), as thumbnail-yt.jpg (not
// thumbnail.jpg: that name is read back as a bare picture by the next render).
spawnSync(FFMPEG, ["-y", "-hide_banner", "-loglevel", "error", "-sseof", "-0.05", "-i", final, "-frames:v", "1", "-q:v", "2", path.join(DIR, "thumbnail-yt.jpg")]);
console.log(`thumbnail: ${path.join(DIR, "thumbnail-yt.jpg")}`);
