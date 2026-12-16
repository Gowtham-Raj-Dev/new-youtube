/**
 * ElevenLabs voice for the 3D Shorts (channels whose channel.json has voice.provider "elevenlabs").
 * Needs ELEVENLABS_API_KEY in functions/.secret.local (or the environment).
 *
 *   node scripts/ex3d/voice.mjs --c=<key> --list                 voices on the account + Tamil voices in the library
 *   node scripts/ex3d/voice.mjs --c=<key> --try=<id>,<id>…       one sample line per voice → <channel>/voice-tests/
 *   node scripts/ex3d/voice.mjs --c=<key> --v=01                 every line of video 01 (cached: unchanged lines are not paid again)
 *   node scripts/ex3d/voice.mjs --c=<key> --v=01 --redo=3,7      say lines 3 and 7 again
 *
 * The script is scripts/ex3d/videos/<key>/<NN>.json: { title, folder?, lines: [{ n, scene, text, say? }] }
 * (`text` is the caption; `say`, when given, is what the voice reads, e.g. numbers or English words spelled out).
 * Each line becomes "<video>/3d/voice/<n>.mp3" + <n>.pcm (24 kHz mono, silence trimmed) + <n>.json
 * (word times from ElevenLabs' character alignment). Then: npm run ex-3d-prep -- --c=<key> --v=01
 */
import { spawnSync } from "node:child_process";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { FFMPEG, arg, pickChannel, pickVideo, secret } from "./channels.mjs";

const API = "https://api.elevenlabs.io/v1";
const KEY = secret("ELEVENLABS_API_KEY");
if (!KEY) {
  console.error("ELEVENLABS_API_KEY is missing: add the line ELEVENLABS_API_KEY=<key> to functions/.secret.local");
  process.exit(1);
}
const CH = pickChannel();
const V = CH.voice ?? {};
const RATE = 24_000;
const SAMPLE = "இந்த சின்ன ஓட்டை மட்டும் இல்லைன்னா, விமானம் பறக்கவே முடியாது. ஏன் தெரியுமா? வாங்க, உள்ள போய் பாக்கலாம்!";

async function call(url, init = {}, tries = 5) {
  for (let i = 1; ; i++) {
    const res = await fetch(url, { ...init, headers: { "xi-api-key": KEY, "content-type": "application/json", ...(init.headers ?? {}) } });
    if (res.ok) return res;
    const body = await res.text();
    if ((res.status === 429 || res.status >= 500) && i < tries) {
      console.log(`  ${res.status}, again in ${5 * i} s`);
      await new Promise((r) => setTimeout(r, 5000 * i));
      continue;
    }
    throw new Error(`ElevenLabs ${res.status}: ${body.slice(0, 400)}`);
  }
}

/** One take with character times: { mp3: Buffer, alignment }. */
async function speak(text, { voiceId = V.voiceId, prev, next } = {}) {
  if (!voiceId) throw new Error(`No voice.voiceId in ${CH.dir}\\channel.json`);
  const model = V.model ?? "eleven_multilingual_v2";
  const body = { text, model_id: model, voice_settings: V.settings ?? { stability: 0.45, similarity_boost: 0.8, style: 0.2, use_speaker_boost: true, speed: 1 } };
  // Flash/Turbo v2.5 can be held to one language; Multilingual v2 refuses the field.
  if (/flash|turbo/.test(model)) body.language_code = CH.language ?? "ta";
  // The lines around this one, so each take carries on in the same tone (v2 models only).
  if (V.context !== false && !/v3/.test(model)) {
    if (prev) body.previous_text = prev;
    if (next) body.next_text = next;
  }
  if (V.seed !== undefined) body.seed = V.seed;
  const res = await call(`${API}/text-to-speech/${voiceId}/with-timestamps?output_format=mp3_44100_128`, { method: "POST", body: JSON.stringify(body) });
  const j = await res.json();
  return { mp3: Buffer.from(j.audio_base64, "base64"), alignment: j.alignment ?? j.normalized_alignment };
}

function decode(mp3File) {
  const r = spawnSync(FFMPEG, ["-hide_banner", "-loglevel", "error", "-i", mp3File, "-f", "s16le", "-ac", "1", "-ar", String(RATE), "-"], { maxBuffer: 1 << 28 });
  if (r.status !== 0) throw new Error(`ffmpeg decode failed: ${r.stderr}`);
  return r.stdout;
}

/** Words with their times, from the character alignment. */
function words(al) {
  const out = [];
  let cur = null;
  al.characters.forEach((c, i) => {
    if (/\s/.test(c)) {
      if (cur) out.push(cur);
      cur = null;
      return;
    }
    if (!cur) cur = { w: "", s: al.character_start_times_seconds[i], e: 0 };
    cur.w += c;
    cur.e = al.character_end_times_seconds[i];
  });
  if (cur) out.push(cur);
  return out;
}

// ── --list
if (arg("list")) {
  const mine = await (await call(`${API}/voices`)).json();
  console.log(`Voices on the account (${mine.voices.length}):`);
  for (const v of mine.voices) console.log(`  ${v.voice_id}  ${v.name}  [${v.category}] ${Object.values(v.labels ?? {}).join(", ")}`);
  const lang = CH.language ?? "ta";
  const lib = await (await call(`${API}/shared-voices?page_size=40&language=${lang}&sort=usage_character_count_1y`)).json();
  console.log(`\nLibrary voices for "${lang}" (add one in the ElevenLabs Voice Library, "Add to my voices", before using it):`);
  for (const v of lib.voices ?? []) console.log(`  ${v.voice_id}  ${v.name}  ${[v.gender, v.age, v.accent, v.use_case, v.descriptive].filter(Boolean).join(", ")}`);
  process.exit(0);
}

// ── --try
const tryIds = arg("try");
if (tryIds) {
  const ids = tryIds === true ? [V.voiceId] : String(tryIds).split(",");
  const dir = path.join(CH.dir, "voice-tests");
  fs.mkdirSync(dir, { recursive: true });
  for (const id of ids.filter(Boolean)) {
    try {
      const { mp3 } = await speak(String(arg("text") ?? SAMPLE), { voiceId: id });
      const file = path.join(dir, `${id}.mp3`);
      fs.writeFileSync(file, mp3);
      console.log(`  ${id} → ${file}`);
    } catch (e) {
      console.log(`  ${id}: ${e.message}`);
    }
  }
  process.exit(0);
}

// ── a video
const VID = pickVideo(CH);
if (!VID.script) throw new Error(`No script ${VID.scriptFile}`);
const lines = VID.script.lines;
const dir = path.join(VID.out, "voice");
fs.mkdirSync(dir, { recursive: true });
const redo = new Set(String(arg("redo") ?? "").split(",").filter(Boolean).map(Number));
const sayOf = (l) => l?.say ?? l?.text;
let made = 0, chars = 0;
for (const [i, l] of lines.entries()) {
  const say = sayOf(l);
  const hash = crypto.createHash("sha1").update(JSON.stringify([say, V.voiceId, V.model, V.settings, V.seed])).digest("hex").slice(0, 12);
  const meta = path.join(dir, `${l.n}.json`);
  if (!redo.has(l.n) && fs.existsSync(meta) && JSON.parse(fs.readFileSync(meta, "utf8")).hash === hash) continue;
  process.stdout.write(`line ${l.n}… `);
  const { mp3, alignment } = await speak(say, { prev: sayOf(lines[i - 1]), next: sayOf(lines[i + 1]) });
  const mp3File = path.join(dir, `${l.n}.mp3`);
  fs.writeFileSync(mp3File, mp3);
  const pcm = decode(mp3File);
  const all = words(alignment);
  if (!all.length) throw new Error(`Line ${l.n}: no alignment`);
  // Trim the silence around the speech, a little air kept.
  const len = pcm.length / 2 / RATE;
  const a = Math.max(0, all[0].s - 0.04), b = Math.min(len, all.at(-1).e + 0.15);
  fs.writeFileSync(path.join(dir, `${l.n}.pcm`), pcm.subarray(Math.round(a * RATE) * 2, Math.round(b * RATE) * 2));
  const ws = all.map((w) => ({ w: w.w, s: +(w.s - a).toFixed(3), e: +(w.e - a).toFixed(3) }));
  fs.writeFileSync(meta, JSON.stringify({ hash, say, duration: +(b - a).toFixed(3), words: ws }));
  const perChar = (b - a) / say.length;
  console.log(`${(b - a).toFixed(2)} s, ${ws.length} words${perChar > 0.11 ? "  ← slow: listen, it may have added something" : ""}`);
  made++;
  chars += say.length;
}
console.log(made ? `${made} line(s) said (${chars} characters) → ${dir}` : "Every line already said (use --redo=n to say one again).");
