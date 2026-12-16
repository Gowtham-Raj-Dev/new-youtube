/**
 * Renders a 3D Short of any channel: page/ (three.js engine) + the video's scene file in headless
 * Chrome, one frame at a time, into "<video>/3d/video.mp4", then mixes in the voice and music →
 * "<video>/<slug>.mp4". Make timeline.json, voice.wav and music.wav first:
 *   Ulagam Ippo (Gemini voice):  npm run ex-3d-prep -- --v=16
 *   ElevenLabs channels:         node scripts/ex3d/voice.mjs --c=<key> --v=<NN>
 *
 *   node scripts/ex3d/render.mjs --c=<key> --v=16                     whole video (--c: Ulagam Ippo when left out)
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
import { FFMPEG, FUNCTIONS, HERE, arg, pickChannel, pickVideo } from "./channels.mjs";

const SITES = path.resolve(FUNCTIONS, "..", "..");
const THREE_DIR = process.env.THREE_DIR ?? path.join(SITES, "three-d-models", "node_modules", "three");
const PUPPETEER_FROM = process.env.PUPPETEER_FROM ?? path.join(SITES, "three-d-models", "package.json");
const CHROME = process.env.CHROME ?? "C:/Program Files/Google/Chrome/Application/chrome.exe";
const puppeteer = createRequire(PUPPETEER_FROM)("puppeteer-core");

const CH = pickChannel();
const VID = pickVideo(CH);
const { slug, dir: DIR, out: OUT } = VID;
const tl = JSON.parse(fs.readFileSync(path.join(OUT, "timeline.json"), "utf8"));
const HOST = CH.host ? path.join(CH.dir, CH.host) : null;
if (!fs.existsSync(VID.scenesFile)) throw new Error(`No scene file ${VID.scenesFile}`);

// ── A tiny static server for the page, three.js, the fonts, the video's scene file and the host picture.
const PAGE_FILES = new Set(["core.js", "util.js", "materials.js"]);
const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".ttf": "font/ttf", ".png": "image/png" };
const server = http.createServer((req, res) => {
  const url = decodeURIComponent(req.url.split("?")[0]);
  let file = null;
  if (url === "/") file = path.join(HERE, "page", "index.html");
  else if (PAGE_FILES.has(url.slice(1))) file = path.join(HERE, "page", url.slice(1));
  else if (url === "/video.js") file = VID.scenesFile;
  else if (url.startsWith("/kit/")) file = path.join(HERE, "kit", path.basename(url));
  else if (url === "/host.png" && HOST) file = HOST;
  else if (url.startsWith("/three/")) file = path.join(THREE_DIR, url.slice(7));
  else if (url.startsWith("/fonts/")) file = path.join(FUNCTIONS, "assets", "fonts", path.basename(url));
  if (!file || !fs.existsSync(file)) {
    res.writeHead(404).end();
    return;
  }
  res.writeHead(200, { "content-type": TYPES[path.extname(file)] ?? "application/octet-stream" });
  fs.createReadStream(file).pipe(res);
});
await new Promise((r) => server.listen(0, "127.0.0.1", r));
const PORT = server.address().port;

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
  if (m.type() === "error" || m.type() === "warning") console.log(`page ${m.type()}:`, m.text().slice(0, 200));
});
await page.goto(`http://127.0.0.1:${PORT}/`);
await page.waitForFunction("window.__ready === true", { timeout: 120_000 });
const gpu = await page.evaluate(() => {
  const gl = document.createElement("canvas").getContext("webgl2");
  const ext = gl?.getExtension("WEBGL_debug_renderer_info");
  return ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : "?";
});
console.log(`${CH.name} · ${slug}: ${tl.duration} s · WebGL: ${gpu}`);
const plan = await page.evaluate((t) => window.__setup(t), { ...tl, theme: CH.theme, host: !!HOST, scenes: "/video.js" });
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
const r = spawnSync(FFMPEG, ["-y", "-hide_banner", "-loglevel", "error",
  "-i", silent, "-i", path.join(OUT, "voice.wav"), "-i", path.join(OUT, "music.wav"),
  "-filter_complex",
  "[1:a]aresample=48000,highpass=f=70,acompressor=threshold=-18dB:ratio=3,volume=1.6,aformat=channel_layouts=stereo,asplit[voice][key];" +
    "[2:a]volume=0.32[music];[music][key]sidechaincompress=threshold=0.04:ratio=3:attack=30:release=600[bed];" +
    "[voice][bed]amix=inputs=2:duration=first:normalize=0,alimiter=limit=0.95[a]",
  "-map", "0:v", "-map", "[a]", "-c:v", "copy", "-c:a", "aac", "-b:a", "192k", "-ar", "48000", "-movflags", "+faststart", "-t", String(tl.duration), final], { stdio: "inherit" });
if (r.status !== 0) throw new Error("mix failed");
console.log(`done: ${final}`);
