// node sheet.mjs <stillsDir> <out.jpg> [cols=5] [w=270] : contact sheet of every jpg in a folder (sorted by name).
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
const [dir, out, cols = 5, w = 270] = process.argv.slice(2);
const FF = "D:/Gowtham/My-Live-Websites/youtube-for-me/functions/node_modules/ffmpeg-static/ffmpeg.exe";
const files = fs.readdirSync(dir).filter((f) => f.endsWith(".jpg")).sort();
const C = Number(cols), Wd = Number(w), Hd = Math.round((Wd * 16) / 9);
const rows = Math.ceil(files.length / C);
const args = ["-hide_banner", "-loglevel", "error", "-y"];
for (const f of files) args.push("-i", path.join(dir, f));
let fc = files.map((f, i) => `[${i}:v]scale=${Wd}:${Hd},drawtext=text='${f.replace(".jpg", "")}':x=6:y=6:fontsize=20:fontcolor=yellow:box=1:boxcolor=black@0.6[v${i}]`).join(";");
const layout = files.map((_, i) => `${(i % C) * Wd}_${Math.floor(i / C) * Hd}`).join("|");
fc += `;${files.map((_, i) => `[v${i}]`).join("")}xstack=inputs=${files.length}:layout=${layout}:fill=black,scale=${C * Wd}:${rows * Hd}[o]`;
args.push("-filter_complex", fc, "-map", "[o]", "-frames:v", "1", "-q:v", "3", out);
const r = spawnSync(FF, args, { encoding: "utf8" });
if (r.status !== 0) console.error(r.stderr);
else console.log(out);
