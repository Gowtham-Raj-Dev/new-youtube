/**
 * Lays out a 3D Short's narration (one voice track) and writes what the 3D renderer needs into
 * "<video>/3d/": timeline.json (each line's scene, words and times), voice.wav (24 kHz mono) and music.wav.
 *
 *   Ulagam Ippo (Gemini takes from ex-voice):   npm run ex-3d-prep -- --v=16
 *   ElevenLabs channels (after ex3d/voice.mjs): npm run ex-3d-prep -- --c=<key> --v=01
 *   then:                                       node scripts/ex3d/render.mjs [--c=<key>] --v=<NN>
 */
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { videoDir, voicePieces } from "../src/explainer/explainer";
import { pickVideo } from "../src/explainer/videos";
import * as music from "../src/auto/music";

const RATE = 24_000;
const START = 0.35;
/** Silence between two lines, and more where the picture moves on to a new scene. */
const GAP = 0.32;
const SCENE_GAP = 0.75;
const TAIL = 1.4;

// The bundle runs from functions/.local.
const FUNCTIONS = resolve(__dirname, "..");
const CHANNELS = resolve(FUNCTIONS, "..", "Channels");
const SCRIPTS = join(FUNCTIONS, "scripts", "ex3d", "videos");

function wav(pcm: Buffer): Buffer {
  const h = Buffer.alloc(44);
  h.write("RIFF", 0);
  h.writeUInt32LE(36 + pcm.length, 4);
  h.write("WAVE", 8);
  h.write("fmt ", 12);
  h.writeUInt32LE(16, 16);
  h.writeUInt16LE(1, 20);
  h.writeUInt16LE(1, 22);
  h.writeUInt32LE(RATE, 24);
  h.writeUInt32LE(RATE * 2, 28);
  h.writeUInt16LE(2, 32);
  h.writeUInt16LE(16, 34);
  h.write("data", 36);
  h.writeUInt32LE(pcm.length, 40);
  return Buffer.concat([h, pcm]);
}

type Word = { w: string; s: number; e: number };
type Piece = { n: number; scene: string; text: string; pcm: Buffer; words?: Word[] };

const MUSIC: Record<string, (s: number, seed: number) => Buffer> = {
  bright: music.brightMusic,
  calm: music.calmMusic,
  pulse: music.pulseMusic,
  lofi: music.lofiMusic,
  night: music.nightMusic,
  voyage: music.voyageMusic,
  horror: music.horrorMusic,
  ruins: music.ruinsMusic,
  nightcam: music.nightcamMusic,
  studio: music.studioMusic,
};

/** Lines one after another, a longer breath where the scene changes; one PCM track. */
function layout(pieces: Piece[], dir: string, meta: { slug: string; title: string }, musicName = "bright", seed = 16) {
  let t = START;
  let scene = "";
  const lines = pieces.map((p) => {
    if (scene && p.scene !== scene) t += SCENE_GAP - GAP;
    scene = p.scene;
    const len = p.pcm.length / 2 / RATE;
    const out: Record<string, unknown> = { n: p.n, scene: p.scene, start: +t.toFixed(3), end: +(t + len).toFixed(3), text: p.text };
    const at = t;
    if (p.words) out.words = p.words.map((w) => ({ s: +(at + w.s).toFixed(3), e: +(at + w.e).toFixed(3) }));
    t += len + GAP;
    return out as { n: number; scene: string; start: number; end: number; text: string };
  });
  const duration = +(lines[lines.length - 1].end + TAIL).toFixed(2);
  const pcm = Buffer.alloc(Math.ceil(duration * RATE) * 2);
  pieces.forEach((p, i) => p.pcm.copy(pcm, Math.round(lines[i].start * RATE) * 2));

  const out = join(dir, "3d");
  mkdirSync(out, { recursive: true });
  writeFileSync(join(out, "timeline.json"), JSON.stringify({ slug: meta.slug, title: meta.title, fps: 30, duration, lines }, null, 1));
  writeFileSync(join(out, "voice.wav"), wav(pcm));
  const make = MUSIC[musicName] ?? music.brightMusic;
  writeFileSync(join(out, "music.wav"), make(duration + 0.5, seed));
  console.log(`${meta.slug}: ${lines.length} lines, ${duration.toFixed(1)} s, music ${musicName} → ${out}`);
  for (const l of lines) console.log(`  ${String(l.n).padStart(2)} ${l.scene.padEnd(10)} ${l.start.toFixed(2)}–${l.end.toFixed(2)}`);
}

/** JSON from a file, a BOM (Notepad, PowerShell) allowed. */
const readJson = (file: string) => JSON.parse(readFileSync(file, "utf8").replace(/^﻿/, ""));

function argOf(name: string) {
  return process.argv.find((a) => a.startsWith(`--${name}=`))?.slice(name.length + 3);
}

function main() {
  const c = (argOf("c") ?? "ulagam-ippo").toLowerCase();
  if (c === "ulagam-ippo" || c === "ulagam ippo") {
    // Ulagam Ippo: the locked Gemini kid voice, takes cut by ex-voice.
    const v = pickVideo();
    const voices = voicePieces(v);
    const missing = v.lines.filter((l) => !voices[l.n]);
    if (missing.length) throw new Error(`No voice for lines ${missing.map((l) => l.n).join(", ")} — run ex-voice first.`);
    const pieces = v.lines.map((l) => ({ n: l.n, scene: String(l.visual), text: l.sub ?? l.tamil, pcm: voices[l.n] }));
    layout(pieces, videoDir(v), { slug: v.slug, title: v.title }, "bright", 16);
    return;
  }

  // ElevenLabs channels: script from scripts/ex3d/videos/<key>/<NN>.json, takes from ex3d/voice.mjs.
  const chDir = readdirSync(CHANNELS)
    .map((d) => join(CHANNELS, d))
    .find((d) => {
      const f = join(d, "channel.json");
      return existsSync(f) && readJson(f).key === c;
    });
  if (!chDir) throw new Error(`No channel with key "${c}"`);
  const ch = readJson(join(chDir, "channel.json"));
  const no = (argOf("v") ?? "").padStart(2, "0");
  const script = readJson(join(SCRIPTS, ch.key, `${no}.json`)) as { title: string; lines: Array<{ n: number; scene: string; text: string }> };
  const slug = readdirSync(join(chDir, "Videos")).find((d) => d.startsWith(`${no} `));
  if (!slug) throw new Error(`No folder for video ${no}: run ex3d/voice.mjs first`);
  const dir = join(chDir, "Videos", slug);
  const vdir = join(dir, "3d", "voice");
  const pieces = script.lines.map((l) => {
    const pcmFile = join(vdir, `${l.n}.pcm`);
    if (!existsSync(pcmFile)) throw new Error(`No voice for line ${l.n} — run ex3d/voice.mjs --c=${ch.key} --v=${no}`);
    const meta = readJson(join(vdir, `${l.n}.json`)) as { words: Word[] };
    // Word times are kept only when the caption has the same words as the voice read.
    const same = meta.words.length === l.text.split(/\s+/).filter(Boolean).length;
    return { n: l.n, scene: l.scene, text: l.text, pcm: readFileSync(pcmFile), words: same ? meta.words : undefined };
  });
  layout(pieces, dir, { slug, title: script.title }, ch.music ?? "bright", Number(no) || 1);
}

main();
