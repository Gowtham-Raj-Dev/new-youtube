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
import { sfxTrack, SFX_KINDS, type SfxKind } from "../src/auto/sfx";
import { foleyKinds, foleyLength, mixFoley, type FoleyEvent, type FoleyOpts } from "../src/auto/foley";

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

type Pace = { start?: number; gap?: number; sceneGap?: number; tail?: number };

/**
 * Sound effects from the script: a line's `"sfx": [["whoosh", 0], ["pop", 0.4]]` = a kind and how far through
 * that line (0 = its start, 1 = its end; up to -1 s before it as a negative number of seconds, e.g. -0.3).
 * Written as 3d/sfx.wav (48 kHz, its own track in the mix and the preview) plus `sfx: [{at, kind}]` in the
 * timeline. Times follow the line times, so they stay in step when the real voice replaces the draft.
 */
/**
 * Real recorded foley (Ulagam Ippo 37 on): any kind that is a file in scripts/ex3d/assets/sfx-real plays that
 * recording (src/auto/foley.ts), with optional settings as a third item:
 * `["birds", 0, { "len": 5, "gain": 0.25, "fade": 0.8, "from": 1.2 }]`. A synthesised kind of the same name
 * wins (old videos stay as they were). Timeline entries of file kinds carry `len` (how long they sound), so
 * the preview plays the whole bed. A sound is cut (with its fade-out) at the end of the video.
 */
const FOLEY_DIR = join(FUNCTIONS, "scripts", "ex3d", "assets", "sfx-real");
const FOLEY_KINDS = foleyKinds(FOLEY_DIR).filter((k) => !SFX_KINDS.includes(k as SfxKind));

type SfxCue = [string, number, FoleyOpts?];
type SfxEv = { at: number; kind: string; len?: number; opts?: FoleyOpts };
function sfxEvents(script: { lines: Array<{ n: number; sfx?: SfxCue[] }> } | null, lines: Array<{ n: number; start: number; end: number }>, duration?: number) {
  const events: SfxEv[] = [];
  for (const l of lines) {
    const cues = script?.lines.find((x) => x.n === l.n)?.sfx ?? [];
    for (const [kind, f, opts] of cues) {
      const file = FOLEY_KINDS.includes(kind);
      if (!SFX_KINDS.includes(kind as SfxKind) && !file)
        throw new Error(`Line ${l.n}: unknown sfx "${kind}" (synthesised: ${SFX_KINDS.join(", ")}; recorded: ${FOLEY_KINDS.join(", ")})`);
      const at = +Math.max(0, f < 0 ? l.start + Math.max(-1, f) : l.start + (l.end - l.start) * Math.min(1, f)).toFixed(3);
      if (!file) {
        events.push({ at, kind });
        continue;
      }
      let len = foleyLength(FOLEY_DIR, { at, kind, ...opts });
      if (duration != null && at + len > duration) {
        if (at >= duration - 0.05) throw new Error(`Line ${l.n}: sfx "${kind}" at ${at} s starts after the video ends (${duration} s)`);
        console.warn(`  sfx ${kind}@${at.toFixed(2)}: cut from ${len.toFixed(2)} s to the video end (${(duration - at).toFixed(2)} s)`);
        len = +(duration - at).toFixed(3);
      }
      events.push({ at, kind, len, opts: { ...opts, len } });
    }
  }
  return events.sort((a, b) => a.at - b.at);
}
/** The timeline's copy: `{at, kind}` (synthesised, as before) or `{at, kind, len}` (a recording). */
const tlSfx = (events: SfxEv[]) => events.map((e) => (e.len != null ? { at: e.at, kind: e.kind, len: e.len } : { at: e.at, kind: e.kind }));
function writeSfx(out: string, duration: number, events: SfxEv[]) {
  const file = join(out, "sfx.wav");
  if (!events.length) {
    if (existsSync(file)) writeFileSync(file, sfxTrack(duration + 0.5, []));
    return;
  }
  const synth = events.filter((e) => !e.opts).map((e) => ({ at: e.at, kind: e.kind as SfxKind }));
  const foley: FoleyEvent[] = events.filter((e) => e.opts).map((e) => ({ ...e.opts, at: e.at, kind: e.kind }));
  writeFileSync(file, sfxTrack(duration + 2.5, synth, foley.length ? (o, rate) => mixFoley(o, rate, FOLEY_DIR, foley) : undefined));
  console.log(`  sfx: ${events.map((e) => `${e.kind}@${e.at.toFixed(2)}${e.len != null ? `+${e.len.toFixed(1)}` : ""}`).join(" ")}`);
}

/**
 * Lines one after another, a longer breath where the scene changes; one PCM track.
 * `pace` (channel.json) overrides the gaps; `loop` videos end right after the last word, no fade.
 */
function layout(pieces: Piece[], dir: string, meta: { slug: string; title: string }, musicName = "bright", seed = 16, pace: Pace = {}, loop = false) {
  const GAP_ = pace.gap ?? GAP, SCENE_GAP_ = pace.sceneGap ?? SCENE_GAP;
  let t = pace.start ?? START;
  let scene = "";
  const lines = pieces.map((p) => {
    if (scene && p.scene !== scene) t += SCENE_GAP_ - GAP_;
    scene = p.scene;
    const len = p.pcm.length / 2 / RATE;
    const out: Record<string, unknown> = { n: p.n, scene: p.scene, start: +t.toFixed(3), end: +(t + len).toFixed(3), text: p.text };
    const at = t;
    if (p.words) out.words = p.words.map((w) => ({ s: +(at + w.s).toFixed(3), e: +(at + w.e).toFixed(3) }));
    t += len + GAP_;
    return out as { n: number; scene: string; start: number; end: number; text: string };
  });
  const duration = +(lines[lines.length - 1].end + (pace.tail ?? TAIL)).toFixed(2);
  const pcm = Buffer.alloc(Math.ceil(duration * RATE) * 2);
  pieces.forEach((p, i) => p.pcm.copy(pcm, Math.round(lines[i].start * RATE) * 2));

  const out = join(dir, "3d");
  mkdirSync(out, { recursive: true });
  writeFileSync(join(out, "timeline.json"), JSON.stringify({ slug: meta.slug, title: meta.title, fps: 30, duration, ...(loop ? { loop: true } : {}), lines }, null, 1));
  writeFileSync(join(out, "voice.wav"), wav(pcm));
  const make = MUSIC[musicName] ?? music.brightMusic;
  writeFileSync(join(out, "music.wav"), make(duration + 0.5, seed));
  console.log(`${meta.slug}: ${lines.length} lines, ${duration.toFixed(1)} s, music ${musicName} → ${out}`);
  for (const l of lines) console.log(`  ${String(l.n).padStart(2)} ${l.scene.padEnd(10)} ${l.start.toFixed(2)}–${l.end.toFixed(2)}`);
}

/**
 * flow scripts: the voice comes from whole takes used as they are (no cuts inside a run of lines, no
 * re-spacing), so the speech flows naturally and no word is clipped. Line times come from
 * <take>.flow.json (ex-3d-voice). Consecutive lines of one take play as one run with their own pauses;
 * runs (another take, or a "same" line that reuses a line's audio) are joined with a breath (pace.joinGap).
 * "skip" lines were recorded in a take but are left out.
 */
type FlowLine = { n: number; scene: string; text: string; take?: string; same?: number; skip?: boolean };
type FlowTime = { n: number; start: number; end: number };

function layoutFlow(
  takes: Record<string, { pcm: Buffer; flow: FlowTime[] }>,
  script: { title: string; lines: FlowLine[] },
  dir: string,
  meta: { slug: string },
  musicName: string,
  seed: number,
  pace: Pace & { joinGap?: number },
  loop: boolean,
) {
  const lead = pace.start ?? 0.15;
  const joinGap = pace.joinGap ?? 0.45;
  const used = script.lines.filter((l) => !l.skip);
  // Where each used line's audio is: its take and its times there (a "same" line points at another line).
  const src = used.map((l) => {
    const n = l.same ?? l.n;
    const owner = script.lines.find((x) => x.n === n);
    const take = owner?.take ?? "k1";
    const f = takes[take]?.flow.find((x) => x.n === n);
    if (!f) throw new Error(`No flow time for line ${n} (take ${take}): run ex-3d-voice again`);
    return { line: l, take, f };
  });
  // Runs: back-to-back lines of one take, in the take's own order.
  const runs: Array<typeof src> = [];
  src.forEach((s, i) => {
    const prev = src[i - 1];
    const sorted = prev && takes[s.take].flow.filter((x) => x.n !== 0).sort((a, b) => a.start - b.start);
    const next = prev && sorted.findIndex((x) => x.n === prev.f.n) + 1;
    if (prev && prev.take === s.take && !s.line.same && sorted[next]?.n === s.f.n) runs[runs.length - 1].push(s);
    else runs.push([s]);
  });
  const pieces: Buffer[] = [];
  const lines: Array<{ n: number; scene: string; start: number; end: number; text: string }> = [];
  let t = lead;
  for (const run of runs) {
    const T = takes[run[0].take];
    const all = [...T.flow].sort((a, b) => a.start - b.start);
    const first = run[0].f, last = run[run.length - 1].f;
    // Neighbours in the take (other lines or the tail word): never take any of their sound.
    const before = all.filter((x) => x.end <= first.start + 1e-6 && x !== first).pop();
    const after = all.find((x) => x.start >= last.end - 1e-6 && x !== last);
    const from = Math.max(0, first.start - 0.12, before ? before.end + 0.03 : 0);
    const to = Math.min(T.pcm.length / 2 / RATE, last.end + 0.3, after ? after.start - 0.05 : Infinity);
    const body = Buffer.from(T.pcm.subarray(Math.round(from * RATE) * 2, Math.round(to * RATE) * 2));
    // 10 ms fades at the run's edges: no clicks at the joins or the loop.
    const nb = body.length / 2, fade = Math.round(0.01 * RATE);
    for (let i = 0; i < fade && i < nb; i++) {
      body.writeInt16LE(Math.round(body.readInt16LE(i * 2) * (i / fade)), i * 2);
      body.writeInt16LE(Math.round(body.readInt16LE((nb - 1 - i) * 2) * (i / fade)), (nb - 1 - i) * 2);
    }
    for (const s of run)
      lines.push({ n: s.line.n, scene: s.line.scene, start: +(t + s.f.start - from).toFixed(3), end: +(t + s.f.end - from).toFixed(3), text: s.line.text });
    pieces.push(body);
    t += to - from + joinGap;
  }
  t -= joinGap;
  const duration = +(t + (pace.tail ?? 0.2)).toFixed(2);
  const pcm = Buffer.alloc(Math.ceil(duration * RATE) * 2);
  let at = lead;
  runs.forEach((_, i) => {
    pieces[i].copy(pcm, Math.round(at * RATE) * 2);
    at += pieces[i].length / 2 / RATE + joinGap;
  });
  const out = join(dir, "3d");
  mkdirSync(out, { recursive: true });
  const sfx = sfxEvents(script as never, lines, duration);
  writeFileSync(join(out, "timeline.json"), JSON.stringify({ slug: meta.slug, title: script.title, fps: 30, duration, ...(loop ? { loop: true } : {}), lines, ...(sfx.length ? { sfx: tlSfx(sfx) } : {}) }, null, 1));
  writeFileSync(join(out, "voice.wav"), wav(pcm));
  const make = MUSIC[musicName] ?? music.brightMusic;
  writeFileSync(join(out, "music.wav"), make(duration + 0.5, seed));
  console.log(`${meta.slug}: ${lines.length} lines in ${runs.length} flowing run(s), ${duration.toFixed(1)} s, music ${musicName} → ${out}`);
  for (const l of lines) console.log(`  ${String(l.n).padStart(2)} ${l.scene.padEnd(10)} ${l.start.toFixed(2)}–${l.end.toFixed(2)}`);
  writeSfx(out, duration, sfx);
}

/**
 * --draft: no recorded voice yet. Line times are estimated from the text (≈ the Gemini narrator's pace),
 * voice.wav is silent, and timeline.json says draft: true, so the preview page speaks the lines with the
 * browser's own Tamil voice (Microsoft Edge: "Pallavi Online"). For looking at a video before its voice
 * is recorded; never rendered.
 */
function layoutDraft(script: { title: string; lines: FlowLine[] }, dir: string, meta: { slug: string }, musicName: string, seed: number, pace: Pace, loop: boolean) {
  const PER_LETTER = 0.064, GAP_LINE = 0.45, GAP_SCENE = 0.65;
  let t = pace.start ?? 0.15;
  let scene = "";
  const lines = script.lines
    .filter((l) => !l.skip)
    .map((l) => {
      if (scene && l.scene !== scene) t += GAP_SCENE - GAP_LINE;
      scene = l.scene;
      const say = (l as FlowLine & { say?: string }).say ?? l.text;
      const len = Math.max(1.2, say.replace(/\s+/g, "").length * PER_LETTER + 0.25);
      const out = { n: l.n, scene: l.scene, start: +t.toFixed(3), end: +(t + len).toFixed(3), text: l.text, say };
      t += len + GAP_LINE;
      return out;
    });
  const duration = +(lines[lines.length - 1].end + (pace.tail ?? 0.3)).toFixed(2);
  const out = join(dir, "3d");
  mkdirSync(out, { recursive: true });
  const sfx = sfxEvents(script as never, lines, duration);
  writeFileSync(join(out, "timeline.json"), JSON.stringify({ slug: meta.slug, title: script.title, fps: 30, duration, draft: true, ...(loop ? { loop: true } : {}), lines, ...(sfx.length ? { sfx: tlSfx(sfx) } : {}) }, null, 1));
  writeFileSync(join(out, "voice.wav"), wav(Buffer.alloc(Math.ceil(duration * RATE) * 2)));
  const make = MUSIC[musicName] ?? music.brightMusic;
  writeFileSync(join(out, "music.wav"), make(duration + 0.5, seed));
  console.log(`${meta.slug}: DRAFT ${lines.length} lines, ~${duration.toFixed(1)} s (estimated; browser voice in the preview) → ${out}`);
  writeSfx(out, duration, sfx);
}

/** JSON from a file, a BOM (Notepad, PowerShell) allowed. */
const readJson = (file: string) => JSON.parse(readFileSync(file, "utf8").replace(/^﻿/, ""));

function argOf(name: string) {
  return process.argv.find((a) => a.startsWith(`--${name}=`))?.slice(name.length + 3);
}

function main() {
  // 3D Shorts are a Decrypted Things format now (user, 2026-12-16); Ulagam Ippo's old path stays for --c=ulagam-ippo.
  const c = (argOf("c") ?? "decrypted-things").toLowerCase();
  const scriptNo = (argOf("v") ?? "").padStart(2, "0");
  const ulagamScript = existsSync(join(SCRIPTS, "ulagam-ippo", `${scriptNo}.json`));
  // Ulagam Ippo's script-based videos (mirrors of Decrypted Things Shorts in the boy's voice) take the script path below.
  if ((c === "ulagam-ippo" || c === "ulagam ippo") && !ulagamScript) {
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
      return existsSync(f) && readJson(f).key === (c === "ulagam ippo" ? "ulagam-ippo" : c);
    });
  if (!chDir) throw new Error(`No channel with key "${c}"`);
  const own = readJson(join(chDir, "channel.json"));
  const no = (argOf("v") ?? "").padStart(2, "0");
  const script = readJson(join(SCRIPTS, own.key, `${no}.json`)) as { title: string; folder?: string; flow?: boolean; look?: string; music?: string; lines: Array<{ n: number; scene: string; text: string; take?: string }> };
  // A mirror's music, pace and loop come from the channel it copies ("look").
  const lookDir = script.look && readdirSync(CHANNELS).map((d) => join(CHANNELS, d)).find((d) => existsSync(join(d, "channel.json")) && readJson(join(d, "channel.json")).key === script.look);
  const ch = lookDir ? { ...readJson(join(lookDir, "channel.json")), key: own.key } : own;
  mkdirSync(join(chDir, "Videos"), { recursive: true });
  let slug = readdirSync(join(chDir, "Videos")).find((d) => d.startsWith(`${no} `));
  if (!slug && process.argv.includes("--draft")) {
    // A new video: its folder from the script (the draft comes before any voice).
    slug = `${no} ${script.folder ?? script.title.replace(/[\\/:*?"<>|#]/g, "").trim()}`;
    mkdirSync(join(chDir, "Videos", slug), { recursive: true });
  }
  if (!slug) throw new Error(`No folder for video ${no}: run ex3d/voice.mjs first`);
  const dir = join(chDir, "Videos", slug);
  const vdir = join(dir, "3d", "voice");
  if (process.argv.includes("--draft")) {
    const real = existsSync(vdir) && readdirSync(vdir).some((f) => f.endsWith(".flow.json") || /^\d+\.pcm$/.test(f));
    if (real && !process.argv.includes("--force")) throw new Error(`Video ${no} already has its real voice: a draft would replace its timeline (add --force to do it anyway)`);
    layoutDraft(script as { title: string; lines: FlowLine[] }, dir, { slug }, (script as { music?: string }).music ?? ch.music ?? "bright", Number(no) || 1, ch.pace ?? {}, !!ch.loop);
    return;
  }
  if (script.flow) {
    const names = [...new Set(script.lines.filter((l) => !(l as FlowLine).same).map((l) => l.take ?? "k1"))];
    const takes: Record<string, { pcm: Buffer; flow: FlowTime[] }> = {};
    for (const name of names) {
      const flowFile = join(vdir, `${name}.flow.json`);
      if (!existsSync(flowFile)) throw new Error(`No ${name}.flow.json: run ex-3d-voice --c=${ch.key} --v=${no}`);
      takes[name] = { pcm: readFileSync(join(vdir, `${name}.pcm`)), flow: readJson(flowFile) };
    }
    layoutFlow(takes, script as { title: string; lines: FlowLine[] }, dir, { slug }, (script as { music?: string }).music ?? ch.music ?? "bright", Number(no) || 1, ch.pace ?? {}, !!ch.loop);
    return;
  }
  const pieces = script.lines.map((l) => {
    const pcmFile = join(vdir, `${l.n}.pcm`);
    if (!existsSync(pcmFile)) throw new Error(`No voice for line ${l.n} — run ex3d/voice.mjs --c=${ch.key} --v=${no}`);
    const meta = readJson(join(vdir, `${l.n}.json`)) as { words: Word[] };
    // Word times are kept only when the caption has the same words as the voice read.
    const same = meta.words.length === l.text.split(/\s+/).filter(Boolean).length;
    return { n: l.n, scene: l.scene, text: l.text, pcm: readFileSync(pcmFile), words: same ? meta.words : undefined };
  });
  layout(pieces, dir, { slug, title: script.title }, (script as { music?: string }).music ?? ch.music ?? "bright", Number(no) || 1, ch.pace ?? {}, !!ch.loop);
}

main();
