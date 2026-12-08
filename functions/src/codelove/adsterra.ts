import { onRequest } from "firebase-functions/https";
import { verifyOwner } from "./mail";

/**
 * Adsterra publisher stats for the admin dashboard (admin.codelove.in → Adsterra).
 * Adsterra's API (api3.adsterratools.com) wants the key in an X-API-Key header and sends no CORS
 * headers, so a browser can't call it; the dashboard calls this instead.
 *
 * GET ?p=stats|domains|placements [&start_date&finish_date&group_by&domain&placement]
 *   with  Authorization: Bearer <owner's codelove-analytics Firebase ID token>
 *         X-Adsterra-Key: <Adsterra API token>
 *   → Adsterra's JSON as it is.
 *
 * The key is not stored here: the dashboard keeps it in the owner's browser (localStorage) and sends it
 * with each call. Only the owner may call this.
 */
const ORIGINS = ["https://admin.codelove.in", "http://localhost:5500", "http://localhost:5577"];
const API = "https://api3.adsterratools.com/publisher/";
const PATHS: Record<string, string> = { stats: "stats.json", domains: "domains.json", placements: "placements.json" };
const PASS = ["start_date", "finish_date", "group_by", "domain", "placement"];

export const codeloveAdsterra = onRequest(
  { region: "asia-south1", timeoutSeconds: 30, memory: "256MiB", maxInstances: 2, concurrency: 20 },
  async (req, res) => {
    const origin = String(req.headers.origin ?? "");
    if (ORIGINS.includes(origin)) {
      res.set("Access-Control-Allow-Origin", origin);
      res.set("Vary", "Origin");
      res.set("Access-Control-Allow-Headers", "authorization, x-adsterra-key");
      res.set("Access-Control-Allow-Methods", "GET, OPTIONS");
      res.set("Access-Control-Max-Age", "3600");
    }
    if (req.method === "OPTIONS") { res.status(204).send(""); return; }
    if (req.method !== "GET") { res.status(405).json({ error: "GET only" }); return; }

    if (!(await verifyOwner(String(req.headers.authorization ?? "").replace(/^Bearer\s+/i, "")))) {
      res.status(401).json({ error: "Only the owner can see Adsterra stats." });
      return;
    }
    const key = String(req.headers["x-adsterra-key"] ?? "").trim();
    if (!/^[A-Za-z0-9_-]{16,80}$/.test(key)) { res.status(400).json({ error: "Add your Adsterra API token on Setup." }); return; }
    const path = PATHS[String(req.query.p ?? "stats")];
    if (!path) { res.status(400).json({ error: "bad p" }); return; }

    const q = new URLSearchParams();
    for (const k of PASS) {
      const v = req.query[k];
      if (typeof v === "string" && /^[A-Za-z0-9_\-,]{1,40}$/.test(v)) q.set(k, v);
    }
    try {
      const r = await fetch(`${API}${path}${q.size ? "?" + q : ""}`, {
        headers: { "X-API-Key": key, accept: "application/json" },
        signal: AbortSignal.timeout(20_000),
      });
      const text = await r.text();
      res.set("Cache-Control", "no-store");
      res.status(r.status === 401 || r.status === 403 ? 403 : r.ok ? 200 : 502).type("application/json")
        .send(r.ok ? text : JSON.stringify({ error: r.status === 401 || r.status === 403 ? "Adsterra refused the API token." : `Adsterra answered ${r.status}.` }));
    } catch {
      res.status(502).json({ error: "Adsterra did not answer." });
    }
  },
);
