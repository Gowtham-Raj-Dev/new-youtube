/**
 * Finds where each line starts in a flow take (one continuous Gemini narration), so ex-3d-voice can cut
 * it right: Gemini listens to the take and gives each line's start time and any reading problems; each
 * cut then snaps to the nearest real pause (silence) in the audio. Writes "<take>.splits.json".
 *   node scripts/ex3d/align-voice.mjs --v=02 [--c=decrypted-things] [--take=all]
 * Then: npm run ex-3d-voice -- --c=<key> --v=02   (uses the splits) and ex-3d-prep.
 * Exit code 2 when Gemini heard a problem (missing / repeated / extra words): listen, maybe --redo.
 */
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { FFMPEG, FUNCTIONS, VIDEOS, arg, pickChannel, pickVideo, readJson } from "./channels.mjs";

const RATE = 24000, BPS = RATE * 2, TAIL = "நன்றி.";
const CH = pickChannel();
const V = pickVideo(CH);
const take = arg("take") ?? "all";
const script = readJson(path.join(VIDEOS, CH.key, `${V.no}.json`));
const lines = script.lines.filter((l) => (l.take ?? "k1") === take && !l.same);
const texts = [...lines.map((l) => l.say ?? l.text), ...(script.flow ? [TAIL] : [])];
const dir = path.join(V.out, "voice");
const pcm = fs.readFileSync(path.join(dir, `${take}.pcm`));
const dur = pcm.length / BPS;

// ── 1. Ask Gemini (audio as mp3) for each line's start.
const mp3 = path.join(os.tmpdir(), `align-${CH.key}-${V.no}-${take}.mp3`);
const ff = spawnSync(FFMPEG, ["-hide_banner", "-loglevel", "error", "-y", "-f", "s16le", "-ar", String(RATE), "-ac", "1", "-i", "pipe:0", "-b:a", "64k", mp3], { input: pcm });
if (ff.status !== 0) throw new Error(`ffmpeg: ${ff.stderr}`);
const prompt = `This is a Tamil narration (${dur.toFixed(1)} s). It should read these numbered lines in order, nothing else:
${texts.map((t, i) => `${i + 1}. ${t}`).join("\n")}

Listen carefully and give, for every line, the time in seconds (to 0.1 s) where its FIRST word starts. Also list any problems: a line missing, a line or words repeated, words added that are not in the lines (e.g. English instructions read aloud), or a line cut off. Small pronunciation differences are not problems.
Reply as JSON only: {"starts": [{"line": 1, "start": 0.4}, ...], "problems": ["..."]}`;
const secret = fs.readFileSync(path.join(FUNCTIONS, ".secret.local"), "utf8");
const keys = [...secret.matchAll(/^GEMINI_API_KEY(?:_\d)?\s*=\s*(.+)$/gm)].map((m) => m[1].trim().replace(/^["']|["']$/g, ""));
let answer = null;
outer: for (const model of ["gemini-3.5-flash", "gemini-3.8-flash", "gemini-3.5-flash-lite"])
  for (const key of keys) {
    const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
      method: "POST",
      headers: { "x-goog-api-key": key, "content-type": "application/json" },
      body: JSON.stringify({
        contents: [{ role: "user", parts: [{ inlineData: { mimeType: "audio/mp3", data: fs.readFileSync(mp3).toString("base64") } }, { text: prompt }] }],
        generationConfig: { responseMimeType: "application/json", temperature: 0 },
      }),
    }).catch((e) => ({ ok: false, json: async () => ({ error: { message: String(e) } }) }));
    const j = await res.json();
    if (!res.ok) {
      console.log(`  ${model}: ${String(j.error?.message ?? "failed").slice(0, 100)}`);
      continue;
    }
    try {
      answer = JSON.parse(j.candidates[0].content.parts.map((p) => p.text).join(""));
      console.log(`aligned with ${model}`);
      break outer;
    } catch {
      console.log(`  ${model}: unreadable answer`);
    }
  }
fs.rmSync(mp3, { force: true });
if (!answer?.starts?.length) throw new Error("Gemini gave no alignment");

// ── 2. Pauses: 10 ms windows well below the take's speech level.
const W = RATE / 100;
const db = [];
for (let i = 0; i + W <= pcm.length / 2; i += W) {
  let s = 0;
  for (let k = 0; k < W; k++) s += (pcm.readInt16LE((i + k) * 2) / 32768) ** 2;
  db.push(10 * Math.log10(s / W + 1e-12));
}
const sorted = [...db].sort((a, b) => a - b);
const speech = sorted[Math.floor(sorted.length * 0.7)];
const quietDb = Math.min(speech - 22, -32);
const runs = [];
for (let w = 0; w < db.length; ) {
  if (db[w] >= quietDb) { w++; continue; }
  const from = w;
  while (w < db.length && db[w] < quietDb) w++;
  if (w - from >= 5) runs.push({ from: from / 100, to: w / 100 });
}
/**
 * The cut just before a line that Gemini says starts at s: a real breath pause near s. Short silences
 * inside words (the closure of a double consonant, e.g. "எ-ப்படி") are skipped when a sentence pause
 * (≥ 0.18 s) is near, or the cut would take the line's first letter into the line before.
 */
const snap = (s, lo, hi) => {
  const near = runs.filter((r) => r.to >= lo && r.from <= hi && Math.abs(r.to - s) < 0.9);
  const long = near.filter((r) => r.to - r.from >= 0.18);
  let best = null, bestCost = Infinity;
  for (const r of long.length ? long : near) {
    const c = Math.abs(r.to - s) - 0.4 * Math.min(r.to - r.from, 0.6); // closeness, then length
    if (c < bestCost) [best, bestCost] = [r, c];
  }
  if (best) return Math.max(best.from, best.to - 0.06); // just before the line's first sound
  // No pause near: the quietest 10 ms within ±0.3 s.
  let q = Math.round(s * 100);
  for (let w = Math.max(0, Math.round((s - 0.3) * 100)); w <= Math.min(db.length - 1, Math.round((s + 0.3) * 100)); w++) if (db[w] < db[q]) q = w;
  return q / 100;
};

const starts = texts.map((_, i) => answer.starts.find((x) => Number(x.line) === i + 1)?.start);
if (starts.some((s) => typeof s !== "number")) throw new Error(`Gemini missed lines: ${JSON.stringify(answer.starts)}`);
const cuts = [];
for (let i = 0; i < texts.length; i++) {
  // The first line starts with the take: Gemini often speaks from the very first sample.
  if (i === 0) { cuts.push(0); continue; }
  const lo = cuts[i - 1] + 0.3, hi = i < texts.length - 1 ? starts[i + 1] - 0.3 : dur;
  cuts.push(Math.min(Math.max(snap(starts[i], lo, hi), lo), hi));
}
// The tail word ("நன்றி.") is the last short burst of speech after a real pause. Gemini often puts its
// start too early (at a comma pause inside the last line), which would cut off the last line's end.
if (script.flow && cuts.length > 1) {
  const end = db.findLastIndex((d) => d >= quietDb) / 100;
  const pause = runs.filter((r) => r.to - r.from >= 0.15 && r.to < end - 0.15 && end - r.to <= 1.1).pop();
  const k = cuts.length - 1;
  if (pause && pause.to - 0.06 > cuts[k]) {
    const at = Math.max(pause.from, pause.to - 0.06);
    console.log(`  tail word moved ${cuts[k].toFixed(2)} → ${at.toFixed(2)} (last line keeps its end)`);
    cuts[k] = at;
  }
}
const splits = cuts.map((a, i) => [+a.toFixed(2), +(i < cuts.length - 1 ? cuts[i + 1] : dur).toFixed(2)]);
fs.writeFileSync(path.join(dir, `${take}.splits.json`), JSON.stringify(splits));

// ── 3. Report: per line seconds and s/letter (0.05–0.09 is normal speech).
splits.forEach(([a, b], i) => {
  const letters = texts[i].replace(/\s+/g, "").length;
  const rate = (b - a) / letters;
  // The silence the cut sits in (a cut in under 0.15 s of quiet may be inside a word).
  const gap = i ? runs.find((r) => r.from <= a + 0.07 && r.to >= a) : null;
  const gapNote = !i ? "" : gap ? ` pause ${(gap.to - gap.from).toFixed(2)}` : " NO PAUSE";
  const warn = rate < 0.045 || rate > 0.11 || (i && (!gap || gap.to - gap.from < 0.15));
  console.log(`${String(i + 1).padStart(3)} ${a.toFixed(2).padStart(6)}–${b.toFixed(2).padEnd(6)} ${(rate).toFixed(3)} s/letter${gapNote}${warn ? "  ← check" : ""}  ${texts[i].slice(0, 40)}`);
});
const problems = (answer.problems ?? []).filter((p) => p && !/^none/i.test(p));
if (problems.length) {
  console.log(`PROBLEMS heard by Gemini:\n- ${problems.join("\n- ")}`);
  process.exit(2);
}
console.log(`${take}.splits.json written (${splits.length} pieces, last = tail word)`);
