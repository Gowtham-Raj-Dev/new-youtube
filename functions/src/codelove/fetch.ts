import { onRequest } from "firebase-functions/https";
import * as logger from "firebase-functions/logger";
import { getApps, initializeApp } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { lookup } from "node:dns/promises";
import { isIP } from "node:net";

/**
 * Page-fetch proxy for the website tools on webly.codelove.in and admin.codelove.in (site health, page checker,
 * broken links, uptime…). Browsers can't read other websites (CORS), so the tools ask this function.
 *
 * GET ?u=<url>&m=get|head   with  Authorization: Bearer <codelove-analytics Firebase ID token>
 *   → { ok, status, url, ms, size, ct, text }   (same shape as webly-codelove/dev-server.js and worker/proxy.js)
 *
 * Only signed-in people (Firebase Auth of codelove-analytics, which both sites use) may call it, so it is not an
 * open proxy. Private / local addresses are refused (also after DNS lookup), pages are cut at 2 MB, and each person
 * may make 900 requests per 10 minutes per instance.
 */
const ORIGINS = ["https://webly.codelove.in", "https://admin.codelove.in", "http://localhost:5500"];
const MAX_BYTES = 2_000_000;
const WINDOW_MS = 10 * 60_000;
const PER_WINDOW = 900;

const clApp = () => getApps().find((a) => a.name === "codelove") ?? initializeApp({ projectId: "codelove-analytics" }, "codelove");
const hits = new Map<string, { n: number; t: number }>();

function privateIp(ip: string): boolean {
  if (isIP(ip) === 4) {
    const [a, b] = ip.split(".").map(Number);
    return a === 10 || a === 127 || a === 0 || (a === 169 && b === 254) || (a === 192 && b === 168) || (a === 172 && b >= 16 && b <= 31) || (a === 100 && b >= 64 && b <= 127) || a >= 224;
  }
  const x = ip.toLowerCase();
  return x === "::1" || x === "::" || /^(fc|fd|fe8|fe9|fea|feb)/.test(x) || x.startsWith("::ffff:") && privateIp(x.slice(7));
}
async function allowedHost(host: string): Promise<boolean> {
  const h = host.replace(/^\[|\]$/g, "").toLowerCase();
  if (!h.includes(".") && !h.includes(":")) return false;
  if (/\.(local|internal|localhost|lan|home|corp)$/.test(h) || h === "metadata.google.internal") return false;
  if (isIP(h)) return !privateIp(h);
  try {
    const all = await lookup(h, { all: true });
    return all.length > 0 && all.every((a) => !privateIp(a.address));
  } catch {
    return false;
  }
}

async function run(u: string, mode: string) {
  const t0 = Date.now();
  let cur = u, method = mode === "head" ? "HEAD" : "GET", r: Response | null = null;
  for (let hop = 0; hop < 6; hop++) {
    const x = new URL(cur);
    if (!/^https?:$/.test(x.protocol) || !(await allowedHost(x.hostname))) throw new Error("blocked");
    r = await fetch(x, {
      method, redirect: "manual", signal: AbortSignal.timeout(15_000),
      headers: { "user-agent": "Mozilla/5.0 (compatible; WeblyBot/1.0; +https://webly.codelove.in)", accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8" },
    });
    const loc = r.headers.get("location");
    if ([301, 302, 303, 307, 308].includes(r.status) && loc) { await r.body?.cancel().catch(() => {}); cur = new URL(loc, cur).href; if (method === "HEAD" && r.status === 303) method = "GET"; continue; }
    if (method === "HEAD" && [400, 403, 405, 501].includes(r.status)) { method = "GET"; continue; }
    break;
  }
  if (!r) throw new Error("no answer");
  const ct = r.headers.get("content-type") || "";
  let text = "", size = Number(r.headers.get("content-length")) || 0;
  if (mode !== "head" && /text|json|xml|javascript/i.test(ct)) {
    const reader = r.body?.getReader();
    const chunks: Uint8Array[] = [];
    let got = 0;
    if (reader) {
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        chunks.push(value); got += value.byteLength;
        if (got >= MAX_BYTES) { await reader.cancel().catch(() => {}); break; }
      }
    }
    size = got;
    text = new TextDecoder().decode(Buffer.concat(chunks).subarray(0, MAX_BYTES));
  } else {
    await r.body?.cancel().catch(() => {});
  }
  return { ok: r.status >= 200 && r.status < 300, status: r.status, url: cur, ms: Date.now() - t0, size, ct, text };
}

export const codeloveFetch = onRequest(
  { region: "asia-south1", timeoutSeconds: 60, memory: "256MiB", maxInstances: 3, concurrency: 40 },
  async (req, res) => {
    const origin = String(req.headers.origin ?? "");
    if (ORIGINS.includes(origin)) {
      res.set("Access-Control-Allow-Origin", origin);
      res.set("Vary", "Origin");
      res.set("Access-Control-Allow-Headers", "authorization");
      res.set("Access-Control-Allow-Methods", "GET, OPTIONS");
      res.set("Access-Control-Max-Age", "3600");
    }
    if (req.method === "OPTIONS") { res.status(204).send(""); return; }
    if (req.method !== "GET") { res.status(405).json({ error: "GET only" }); return; }

    let uid = "";
    try {
      const t = await getAuth(clApp()).verifyIdToken(String(req.headers.authorization ?? "").replace(/^Bearer\s+/i, ""));
      uid = t.uid;
    } catch {
      res.status(401).json({ error: "Sign in to use the tools." });
      return;
    }
    const now = Date.now(), h = hits.get(uid);
    if (!h || now - h.t > WINDOW_MS) hits.set(uid, { n: 1, t: now });
    else if (++h.n > PER_WINDOW) { res.status(429).json({ error: "Too many checks, wait a few minutes." }); return; }
    if (hits.size > 5000) hits.clear();

    const u = String(req.query.u ?? ""), m = String(req.query.m ?? "get");
    try { new URL(u); } catch { res.status(400).json({ error: "bad url" }); return; }
    try {
      res.set("Cache-Control", "no-store");
      res.json(await run(u, m));
    } catch (e) {
      const msg = (e as Error).message === "blocked" ? "blocked" : (e as Error).name === "TimeoutError" ? "timeout" : "unreachable";
      if (msg === "unreachable") logger.info("fetch failed", { host: (() => { try { return new URL(u).hostname; } catch { return ""; } })() });
      res.json({ ok: false, status: 0, url: u, ms: 0, size: 0, ct: "", text: "", error: msg });
    }
  },
);
