import { onRequest } from "firebase-functions/https";
import * as logger from "firebase-functions/logger";
import { getApps, initializeApp } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { getFirestore, FieldValue } from "firebase-admin/firestore";
import { ZOHO_CLIENT_ID, ZOHO_CLIENT_SECRET, ZOHO_REFRESH_TOKEN, zohoSend, OWNER, verifyOwner } from "./mail";

/**
 * Welcome mail: someone signs up on a *.codelove.in site → ONE mail from gowtham@codelove.in, with that site's
 * own welcome template. Free: runs only on a new sign-up, inside the Cloud Functions free tier.
 *
 * The tracker (admin.codelove.in/t.js) calls POST with the person's own Firebase ID token from that site
 * (Authorization: Bearer …) the first time it sees a new account on a site. Checks here:
 *   - the request comes from a https://*.codelove.in page (Origin) and the token is from one of our projects
 *   - the address is verified (no mail to typed-in addresses nobody confirmed)
 *   - the account is new (created in the last 3 days, so people from before this existed get nothing)
 *   - the site's template in codelove-analytics Firestore mt/{host_with_underscores} is switched on
 *   - only once per person per site (codelove_welcome/{site}__{email} in this project), and at most 150 a day
 * GET with the owner's codelove-analytics token lists the welcome mails sent (for admin.codelove.in).
 *
 * This path is the fast one (right after sign-up, verified addresses only). codeloveDaily (daily.ts) also
 * sends the welcome every 3 hours to every new account this one missed, email+password sign-ups included,
 * using the same template and the same codelove_welcome log, so nobody gets it twice.
 */
const PROJECTS = new Set([
  "link-in-bio-e5fa5", "minisites-98ba5", "for-all-cd03b", "d-models-bfb95", "video-maker-e4002", "codelove-analytics",
]);
const TEMPLATE_URL = "https://firestore.googleapis.com/v1/projects/codelove-analytics/databases/(default)/documents/mt/";
const API_KEY = "AIzaSyDxvgBOnJBPpUNgoYk_8Dpk85ahxMrqv5I"; // codelove-analytics web key (public)
const NEW_MS = 3 * 864e5;
const DAY_CAP = 150;

const projectApp = (projectId: string) => getApps().find((a) => a.name === `p_${projectId}`) ?? initializeApp({ projectId }, `p_${projectId}`);
const defaultDb = () => getFirestore(getApps().find((a) => a.name === "[DEFAULT]") ?? initializeApp());

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
export function html(text: string, siteName: string): string {
  const body = esc(text)
    .replace(/(https?:\/\/[^\s<]+)/g, '<a href="$1">$1</a>')
    .split(/\n{2,}/).map((p) => `<p style="margin:0 0 14px">${p.replace(/\n/g, "<br>")}</p>`).join("");
  return `<div style="font:15px/1.6 Arial,Helvetica,sans-serif;color:#1f2328;max-width:600px">${body}`
    + `<p style="margin:24px 0 0;font-size:12px;color:#8b929b">You're getting this because you signed up on ${esc(siteName)}. Don't want these mails? Just reply "stop" and I won't mail you again.</p></div>`;
}

export type Tpl = { on: boolean; s: string; b: string; n: string; l: string };
export async function template(siteKey: string): Promise<Tpl | null> {
  const r = await fetch(`${TEMPLATE_URL}${siteKey}?key=${API_KEY}`);
  if (r.status === 404) return null;
  if (!r.ok) throw new Error(`template ${r.status}`);
  const f = ((await r.json()) as { fields?: Record<string, { stringValue?: string; booleanValue?: boolean }> }).fields ?? {};
  return { on: f.on?.booleanValue === true, s: f.s?.stringValue ?? "", b: f.b?.stringValue ?? "", n: f.n?.stringValue ?? "", l: f.l?.stringValue ?? "" };
}

function cors(req: { headers: Record<string, unknown> }, res: { set: (k: string, v: string) => void }): string {
  const origin = String(req.headers.origin ?? "");
  let host = "";
  try { const u = new URL(origin); if (u.protocol === "https:" && /(^|\.)codelove\.in$/.test(u.hostname)) host = u.hostname.replace(/^www\./, ""); } catch { /* none */ }
  if (host || origin === "http://localhost:5500") {
    res.set("Access-Control-Allow-Origin", origin);
    res.set("Vary", "Origin");
    res.set("Access-Control-Allow-Headers", "authorization, content-type");
    res.set("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
  }
  return host;
}

export const codeloveWelcome = onRequest(
  { secrets: [ZOHO_CLIENT_ID, ZOHO_CLIENT_SECRET, ZOHO_REFRESH_TOKEN], timeoutSeconds: 60, memory: "256MiB", maxInstances: 2 },
  async (req, res) => {
    const host = cors(req, res);
    if (req.method === "OPTIONS") { res.status(204).send(""); return; }
    const db = defaultDb();
    const idToken = String(req.headers.authorization ?? "").replace(/^Bearer\s+/i, "");

    // owner: list what was sent
    if (req.method === "GET") {
      if (!(await verifyOwner(idToken))) { res.status(403).json({ error: "owner only" }); return; }
      const snap = await db.collection("codelove_welcome").orderBy("at", "desc").limit(1000).get();
      res.json({ sent: snap.docs.map((d) => d.data()) });
      return;
    }
    if (req.method !== "POST") { res.status(405).json({ error: "GET or POST" }); return; }
    if (!host || host === "admin.codelove.in" || host === "downloader.codelove.in") { res.status(403).json({ error: "codelove.in sites only" }); return; }

    // who: their own ID token from the site they signed up on
    let email = "", name = "", uid = "";
    try {
      const aud = JSON.parse(Buffer.from(idToken.split(".")[1] ?? "", "base64url").toString()).aud as string;
      if (!PROJECTS.has(aud)) throw new Error("unknown project");
      const t = await getAuth(projectApp(aud)).verifyIdToken(idToken);
      email = String(t.email ?? "").toLowerCase();
      name = String(t.name ?? "");
      uid = t.uid;
      if (!email || t.email_verified !== true) { res.json({ ok: false, why: "unverified" }); return; }
    } catch {
      res.status(401).json({ ok: false, why: "token" });
      return;
    }
    const createdAt = Number(req.body?.createdAt) || 0;
    if (!createdAt || Date.now() - createdAt > NEW_MS) { res.json({ ok: false, why: "old account" }); return; }
    if (email === OWNER) { res.json({ ok: false, why: "owner" }); return; }

    const tpl = await template(host.replace(/\./g, "_")).catch((e) => { logger.warn("template", e); return null; });
    if (!tpl || !tpl.on || !tpl.s.trim() || !tpl.b.trim()) { res.json({ ok: false, why: "off" }); return; }

    const why = await sendWelcome(host, tpl, { email, name, uid }, "site");
    if (why === "send") res.status(502).json({ ok: false, why });
    else res.json(why ? { ok: false, why } : { ok: true });
  },
);

/** Key of a person's welcome in codelove_welcome: one per site + address. */
export const welcomeRef = (host: string, email: string) =>
  defaultDb().collection("codelove_welcome").doc(`${host.replace(/\./g, "_")}__${email.replace(/[^a-z0-9]/g, "_")}`.slice(0, 400));

/**
 * Sends one welcome mail with the site's template: once per person per site (codelove_welcome), at most
 * DAY_CAP a day. Returns "" when sent, else why not ("already", "cap", "send").
 */
export async function sendWelcome(host: string, tpl: Tpl, who: { email: string; name: string; uid: string }, via: string): Promise<string> {
  const db = defaultDb();
  const ref = welcomeRef(host, who.email);
  const day = new Date(Date.now() + 5.5 * 36e5).toISOString().slice(0, 10);
  const capRef = db.collection("codelove_welcome_days").doc(day);
  try {
    await db.runTransaction(async (tx) => {
      const [a, c] = await Promise.all([tx.get(ref), tx.get(capRef)]);
      if (a.exists) throw new Error("already");
      if ((c.get("n") ?? 0) >= DAY_CAP) throw new Error("cap");
      tx.create(ref, { e: who.email, site: host, uid: who.uid, at: Date.now(), ok: false, via });
      tx.set(capRef, { n: FieldValue.increment(1) }, { merge: true });
    });
  } catch (e) {
    return (e as Error).message;
  }

  const siteName = tpl.n || host;
  const link = tpl.l || `https://${host}`;
  const first = who.name.trim().split(/\s+/)[0] || "there";
  const fill = (s: string) => s.replace(/\{name\}/g, first).replace(/\{site\}/g, siteName).replace(/\{link\}/g, link);
  const subject = fill(tpl.s).slice(0, 200);
  try {
    await zohoSend(who.email, subject, html(fill(tpl.b), siteName));
    await ref.update({ ok: true, s: subject });
    logger.info("welcome sent", { site: host, via });
    return "";
  } catch (e) {
    logger.error("welcome send", e);
    await ref.delete().catch(() => {}); // let it try again later
    return "send";
  }
}
