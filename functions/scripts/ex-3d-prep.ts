/**
 * Lays out a 3D Ulagam Ippo Short's narration (ex-voice takes → one voice track) and writes what the
 * 3D renderer needs into "<video>/3d/": timeline.json (each line's scene, words and times),
 * voice.wav (24 kHz mono) and music.wav.
 *
 *   npm run ex-3d-prep -- [--v=16]        then   node scripts/ex3d/render.mjs [--v=16]
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { videoDir, voicePieces } from "../src/explainer/explainer";
import { pickVideo } from "../src/explainer/videos";
import { brightMusic } from "../src/auto/music";

const RATE = 24_000;
const START = 0.35;
/** Silence between two lines, and more where the picture moves on to a new scene. */
const GAP = 0.32;
const SCENE_GAP = 0.75;
const TAIL = 1.4;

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

function main() {
  const v = pickVideo();
  const voices = voicePieces(v);
  const missing = v.lines.filter((l) => !voices[l.n]);
  if (missing.length) throw new Error(`No voice for lines ${missing.map((l) => l.n).join(", ")} — run ex-voice first.`);

  let t = START;
  let scene = "";
  const lines = v.lines.map((l) => {
    const key = String(l.visual);
    if (scene && key !== scene) t += SCENE_GAP - GAP;
    scene = key;
    const len = voices[l.n].length / 2 / RATE;
    const out = { n: l.n, scene: key, start: +t.toFixed(3), end: +(t + len).toFixed(3), text: l.sub ?? l.tamil };
    t += len + GAP;
    return out;
  });
  const duration = +(lines[lines.length - 1].end + TAIL).toFixed(2);

  const pcm = Buffer.alloc(Math.ceil(duration * RATE) * 2);
  for (const l of lines) voices[l.n].copy(pcm, Math.round(l.start * RATE) * 2);

  const dir = join(videoDir(v), "3d");
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, "timeline.json"), JSON.stringify({ slug: v.slug, title: v.title, fps: 30, duration, lines }, null, 1));
  writeFileSync(join(dir, "voice.wav"), wav(pcm));
  writeFileSync(join(dir, "music.wav"), brightMusic(duration + 0.5, 16));
  console.log(`${v.slug}: ${lines.length} lines, ${duration.toFixed(1)} s → ${dir}`);
  for (const l of lines) console.log(`  ${String(l.n).padStart(2)} ${l.scene.padEnd(8)} ${l.start.toFixed(2)}–${l.end.toFixed(2)}`);
}

main();
