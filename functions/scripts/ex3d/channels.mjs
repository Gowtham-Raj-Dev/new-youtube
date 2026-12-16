/**
 * Channels for the 3D Shorts: every folder in youtube-for-me/Channels with a channel.json.
 *
 *   channel.json  { key, name, language, voice: { provider: "gemini" | "elevenlabs", … }, host?, theme, music }
 *
 * A video of a channel is "<channel>/Videos/<NN> <Title>"; its 3D scene file is
 * scripts/ex3d/videos/<key>/<NN>.js and, for ElevenLabs channels, its script is
 * scripts/ex3d/videos/<key>/<NN>.json.
 */
import fs from "node:fs";
import path from "node:path";

export const HERE = import.meta.dirname;
export const FUNCTIONS = path.resolve(HERE, "..", "..");
export const CHANNELS = path.resolve(FUNCTIONS, "..", "Channels");
export const VIDEOS = path.join(HERE, "videos");
export const FFMPEG = path.join(FUNCTIONS, "node_modules", "ffmpeg-static", "ffmpeg.exe");

export const arg = (name, argv = process.argv) => {
  const a = argv.find((x) => x === `--${name}` || x.startsWith(`--${name}=`));
  return a === undefined ? undefined : a.includes("=") ? a.slice(a.indexOf("=") + 1) : true;
};

/** JSON from a file, a BOM (Notepad, PowerShell) allowed. */
export const readJson = (file) => JSON.parse(fs.readFileSync(file, "utf8").replace(/^﻿/, ""));

export function channels() {
  return fs
    .readdirSync(CHANNELS, { withFileTypes: true })
    .filter((d) => d.isDirectory() && fs.existsSync(path.join(CHANNELS, d.name, "channel.json")))
    .map((d) => ({ ...readJson(path.join(CHANNELS, d.name, "channel.json")), dir: path.join(CHANNELS, d.name) }));
}

/** --c=<key or folder name>, Decrypted Things when left out (the 3D Shorts channel; Ulagam Ippo makes no more 3D Shorts). */
export function pickChannel(argv = process.argv) {
  const want = String(arg("c", argv) ?? "decrypted-things").toLowerCase();
  const all = channels();
  const ch = all.find((c) => c.key === want || path.basename(c.dir).toLowerCase() === want);
  if (!ch) throw new Error(`No channel "${want}". Channels: ${all.map((c) => c.key).join(", ")}`);
  return ch;
}

/** --v=<NN>: the video folder (made from the script's slug for a new ElevenLabs video). */
export function pickVideo(ch, argv = process.argv) {
  const no = String(arg("v", argv) ?? "").padStart(2, "0");
  if (no === "00") throw new Error("Say which video: --v=<number>");
  const vids = path.join(ch.dir, "Videos");
  fs.mkdirSync(vids, { recursive: true });
  const scriptFile = path.join(VIDEOS, ch.key, `${no}.json`);
  const script = fs.existsSync(scriptFile) ? readJson(scriptFile) : null;
  let slug = fs.readdirSync(vids).find((d) => d.startsWith(`${no} `));
  if (!slug && script) {
    slug = `${no} ${script.folder ?? script.title.replace(/[\\/:*?"<>|#]/g, "").trim()}`;
    fs.mkdirSync(path.join(vids, slug), { recursive: true });
  }
  if (!slug) throw new Error(`No video ${no} in ${ch.name} (and no script ${scriptFile})`);
  // A mirror (another channel's video in this channel's voice): its script says "scenes": "<key>/<NN>".
  const scenesFile = script?.scenes ? path.join(VIDEOS, `${script.scenes}.js`) : path.join(VIDEOS, ch.key, `${no}.js`);
  return { no, slug, dir: path.join(vids, slug), out: path.join(vids, slug, "3d"), script, scriptFile, scenesFile };
}

/**
 * The look (theme, music, pace, loop) a video is made with: its own channel's, or for a mirror with
 * "look": "<key>" (e.g. Ulagam Ippo's copy of a Decrypted Things Short) that channel's. Voice, host and
 * watermark always stay the video's own channel's.
 */
export function lookOf(ch, script) {
  if (!script?.look) return ch;
  const other = channels().find((c) => c.key === script.look);
  if (!other) throw new Error(`No channel "${script.look}" for the look`);
  return other;
}

export function secret(name) {
  if (process.env[name]) return process.env[name];
  const file = path.join(FUNCTIONS, ".secret.local");
  if (!fs.existsSync(file)) return undefined;
  for (const line of fs.readFileSync(file, "utf8").split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/);
    if (m && m[1] === name) return m[2].replace(/^["']|["']$/g, "");
  }
  return undefined;
}
