/**
 * Gemini voice for script-based 3D Shorts channels (channel.json voice.provider "gemini", with
 * voice.narrator + voice.style). ElevenLabs channels use scripts/ex3d/voice.mjs instead.
 *
 * The script (scripts/ex3d/videos/<key>/<NN>.json) groups lines into takes ("take": "k1"); each take
 * is one Gemini request, kept for good in "<video>/3d/voice/<take>.pcm", then cut into its lines:
 * <n>.pcm + <n>.json, the same files voice.mjs writes, so ex-3d-prep reads either.
 *
 *   npm run ex-3d-voice -- --c=decrypted-things --v=01            records missing takes, cuts all
 *   npm run ex-3d-voice -- --c=decrypted-things --v=01 --redo=k2  records take k2 again
 *
 * Manual cuts when the pauses fool the cutting: <take>.splits.json = [[from, to], …] seconds per line,
 * or { "skip": s } to drop the first s seconds (Gemini sometimes reads the style note aloud).
 */
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { geminiSpeech, splitAtLongestPauses, splitAtPauses } from "../src/auto/voice";
import { speedUp } from "../src/explainer/explainer";

const RATE = 24_000;
const BPS = RATE * 2;
const FUNCTIONS = resolve(__dirname, "..");
const CHANNELS = resolve(FUNCTIONS, "..", "Channels");
const SCRIPTS = join(FUNCTIONS, "scripts", "ex3d", "videos");
const readJson = (file: string) => JSON.parse(readFileSync(file, "utf8").replace(/^﻿/, ""));
const argOf = (name: string) => process.argv.find((a) => a.startsWith(`--${name}=`))?.slice(name.length + 3);

/** same: reuse line <same>'s audio (not recorded). skip: recorded in its take but left out of the video. */
type Line = { n: number; take: string; text: string; say?: string; same?: number; skip?: boolean };
/** Read after a flow take's last line and dropped (see record). */
const TAIL = "நன்றி.";

function speechBounds(pcm: Buffer) {
  const W = 480;
  const loud: boolean[] = [];
  for (let w = 0; (w + 1) * W * 2 <= pcm.length; w++) {
    let sum = 0;
    for (let i = 0; i < W; i++) sum += (pcm.readInt16LE((w * W + i) * 2) / 32768) ** 2;
    loud.push(Math.sqrt(sum / W) >= 0.0126);
  }
  return { from: Math.max(0, loud.indexOf(true)) * W * 2, to: (loud.lastIndexOf(true) + 1) * W * 2 };
}

function split(pcm: Buffer, letters: number[]): Buffer[] {
  if (letters.length === 1) {
    const { from, to } = speechBounds(pcm);
    return [pcm.subarray(Math.max(0, from - 2400), Math.min(pcm.length, to + 3600))];
  }
  const even = (parts: Buffer[] | null) => {
    if (!parts || parts.length !== letters.length) return false;
    const per = parts.reduce((s, p) => s + p.length, 0) / letters.reduce((s, n) => s + n, 0);
    return parts.every((p, i) => p.length >= BPS * 0.4 && p.length / (letters[i] * per) > 0.5 && p.length / (letters[i] * per) < 1.8);
  };
  const a = splitAtPauses(pcm, letters);
  if (even(a)) return a!;
  const b = splitAtLongestPauses(pcm, letters.length);
  if (even(b)) return b!;
  console.log("  no clean cut — shared out by length (check it)");
  const { from, to } = speechBounds(pcm);
  const total = letters.reduce((s, n) => s + n, 0);
  let at = from;
  return letters.map((n) => {
    const len = Math.round(((to - from) * n) / total / 2) * 2;
    const part = pcm.subarray(at, at + len);
    at += len;
    return part;
  });
}

async function record(keys: string[], text: string, narrator: string): Promise<Buffer | null> {
  for (const key of keys) {
    for (let attempt = 1; attempt <= 3; attempt++) {
      try {
        return await geminiSpeech(key, [{ text, speaker: "Narrator" }], { Narrator: narrator });
      } catch (error) {
        const s = String(error);
        console.log(`  ${s.slice(0, 160)}`);
        if (/429/.test(s) && /day|daily|PerDay/i.test(s)) break;
        if (!/429|fetch failed|ECONNRESET|ETIMEDOUT|500|503/.test(s)) break;
        await new Promise((r) => setTimeout(r, /429/.test(s) ? 65_000 : 10_000));
      }
    }
  }
  return null;
}

async function main() {
  const key = (argOf("c") ?? "").toLowerCase();
  const chDir = readdirSync(CHANNELS)
    .map((d) => join(CHANNELS, d))
    .find((d) => existsSync(join(d, "channel.json")) && readJson(join(d, "channel.json")).key === key);
  if (!chDir) throw new Error(`No channel with key "${key}" (--c=<key>)`);
  const ch = readJson(join(chDir, "channel.json"));
  if (ch.voice?.provider !== "gemini") throw new Error(`${ch.name} uses ${ch.voice?.provider}: run scripts/ex3d/voice.mjs`);
  const no = (argOf("v") ?? "").padStart(2, "0");
  const script = readJson(join(SCRIPTS, ch.key, `${no}.json`)) as { title: string; folder?: string; flow?: boolean; lines: Line[] };
  const vids = join(chDir, "Videos");
  mkdirSync(vids, { recursive: true });
  let slug = readdirSync(vids).find((d) => d.startsWith(`${no} `));
  if (!slug) {
    slug = `${no} ${script.folder ?? script.title.replace(/[\\/:*?"<>|#]/g, "").trim()}`;
    mkdirSync(join(vids, slug), { recursive: true });
  }
  const dir = join(vids, slug, "3d", "voice");
  mkdirSync(dir, { recursive: true });
  const secret = readFileSync(join(FUNCTIONS, ".secret.local"), "utf8");
  const keys = [...secret.matchAll(/^GEMINI_API_KEY\w*=(.+)$/gm)].map((m) => m[1].trim());
  const redo = new Set((argOf("redo") ?? "").split(",").filter(Boolean));
  const say = (l: Line) => l.say ?? l.text;

  const takes = [...new Set(script.lines.filter((l) => !l.same).map((l) => l.take ?? "k1"))];
  for (const take of takes) {
    const lines = script.lines.filter((l) => (l.take ?? "k1") === take && !l.same);
    const file = join(dir, `${take}.pcm`);
    if (redo.has(take)) rmSync(file, { force: true });
    if (!existsSync(file)) {
      process.stdout.write(`${take}: recording ${lines.length} lines…\n`);
      // flow scripts: one continuous story, kept whole (ex-3d-prep uses the take as it is, never cut).
      // Don't add pace words here: on 2026-12-18 "lively/excited kid" and "normal speed, not slow" variants both made
      // Gemini invent its own story instead of reading the lines. That day it also read this note ~30% slower.
      const flowNote = script.flow
        ? " Read all the lines as ONE continuous, flowing story: each sentence leads naturally into the next, relaxed pace, finish every word fully, never rushed, a natural breath between sentences."
        : "";
      // Gemini sometimes cuts the very end of a take: flow takes get a throwaway closing word, dropped later.
      const raw = await record(keys, `${ch.voice.style}${flowNote}\n\n${[...lines.map(say), ...(script.flow ? [TAIL] : [])].join("\n")}`, ch.voice.narrator);
      if (!raw) {
        console.error(`${take}: recording FAILED`);
        continue;
      }
      // voice.rate (Ulagam Ippo's boy: Leda played 1.12×), applied once here so the cuts and times match.
      const pcm = ch.voice.rate ? speedUp(raw, ch.voice.rate) : raw;
      writeFileSync(file, pcm);
      console.log(`${take}: ${(pcm.length / BPS).toFixed(1)} s`);
    }
    const pcm = readFileSync(file);
    const manual = join(dir, `${take}.splits.json`);
    let body = pcm;
    let parts: Buffer[] | null = null;
    if (existsSync(manual)) {
      const m = readJson(manual) as Array<[number, number]> | { skip: number };
      if (Array.isArray(m)) parts = m.map(([a, b]) => pcm.subarray(Math.round(a * RATE) * 2, Math.round(b * RATE) * 2));
      else body = pcm.subarray(Math.round(m.skip * RATE) * 2);
    }
    const texts = [...lines.map(say), ...(script.flow ? [TAIL] : [])];
    parts ??= split(body, texts.map((s) => s.length));
    // Where each line's speech sits in the whole take (seconds), for flow scripts; the tail word is n 0.
    const flow = parts.map((p, i) => {
      const at = (p.byteOffset - pcm.byteOffset) / BPS;
      const { from, to } = speechBounds(p);
      return { n: lines[i]?.n ?? 0, start: +(at + from / BPS).toFixed(3), end: +(at + to / BPS).toFixed(3) };
    });
    writeFileSync(join(dir, `${take}.flow.json`), JSON.stringify(flow, null, 1));
    parts.slice(0, lines.length).forEach((p, i) => {
      const l = lines[i];
      const { from, to } = speechBounds(p);
      // A little air either side of the speech, so cuts never clip a word.
      const piece = p.subarray(Math.max(0, from - 1440), Math.min(p.length, to + 2880));
      writeFileSync(join(dir, `${l.n}.pcm`), piece);
      const sec = piece.length / BPS;
      writeFileSync(join(dir, `${l.n}.json`), JSON.stringify({ take, say: say(l), duration: +sec.toFixed(3), words: [] }));
      const per = sec / say(l).length;
      console.log(`  ${String(l.n).padStart(2)} ${sec.toFixed(2)} s  ${per.toFixed(3)} s/letter${per > 0.09 || per < 0.045 ? "  ← check" : ""}`);
    });
  }
}

void main().catch((error) => {
  console.error(error);
  process.exit(1);
});
