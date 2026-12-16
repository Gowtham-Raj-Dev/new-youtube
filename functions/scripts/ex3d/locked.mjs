/**
 * Runs a command while holding the machine-wide Chrome lock, so only one headless Chrome (stills,
 * renders) runs at a time on this low-RAM PC, even when several agents work in parallel:
 *   node scripts/ex3d/locked.mjs node scripts/ex3d/render.mjs --v=05 --still=2,10,20
 * Waits for the lock (polls every 3 s; a lock older than 15 min is treated as stale), then runs the
 * command with the same stdio and exits with its code.
 */
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const LOCK = path.join(os.tmpdir(), "ex3d-chrome.lock");
const STALE_MS = 15 * 60 * 1000;
const cmd = process.argv.slice(2);
if (!cmd.length) throw new Error("usage: node locked.mjs <command> [args…]");

const sleep = (ms) => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);
let waited = 0;
for (;;) {
  try {
    fs.mkdirSync(LOCK);
    fs.writeFileSync(path.join(LOCK, "owner"), `${process.pid} ${cmd.join(" ")}`);
    break;
  } catch {
    try {
      if (Date.now() - fs.statSync(LOCK).mtimeMs > STALE_MS) {
        fs.rmSync(LOCK, { recursive: true, force: true });
        continue;
      }
    } catch {}
    if (waited % 60000 === 0) console.log(`waiting for the Chrome lock (${Math.round(waited / 1000)} s)…`);
    sleep(3000);
    waited += 3000;
  }
}
let code = 1;
try {
  const exe = cmd[0] === "node" ? process.execPath : cmd[0];
  const r = spawnSync(exe, cmd.slice(1), { stdio: "inherit" });
  code = r.status ?? 1;
} finally {
  fs.rmSync(LOCK, { recursive: true, force: true });
}
process.exit(code);
