import { onSchedule } from "firebase-functions/scheduler";
import { onRequest } from "firebase-functions/https";
import * as logger from "firebase-functions/logger";
import { getApps, initializeApp } from "firebase-admin/app";
import { getAuth, type UserRecord } from "firebase-admin/auth";
import { getFirestore } from "firebase-admin/firestore";
import { randomBytes } from "node:crypto";
import { ZOHO_CLIENT_ID, ZOHO_CLIENT_SECRET, ZOHO_REFRESH_TOKEN, zohoSend, OWNER, verifyOwner } from "./mail";

/**
 * codeloveDaily runs every 3 hours (IST). It does two jobs.
 *
 * 1. Users sync for admin.codelove.in → Users → Emails. It lists the Firebase Auth accounts of every login
 *    project and writes them to codelove-analytics `au/{projectId}`, in the same shape as the "Import users file"
 *    button (scripts/export-firebase-users.mjs), so new sign-ups show up without a manual export.
 *
 * 2. LinkinBio mails, once a day (the 12:00 IST run), from gowtham@codelove.in through Zoho:
 *    - r1: the account is at least 1 day old and the page still has no links and no socials
 *    - r2: the same, at least 3 days old. Nothing after that.
 *    - v100 / l100: the page crossed 100 views / 100 likes (analytics/{username}).
 *    Each mail goes once per person (codelove_lb/{uid} in this project), every mail has an unsubscribe link
 *    (codeloveUnsub), the owner gets none, and at most MAX_MAILS go out per run.
 *
 * Needs IAM: this project's runtime service account must have "Firebase Authentication Viewer" and
 * "Cloud Datastore User" on every project in AUTH_PROJECTS (Datastore User is enough for codelove-analytics
 * and link-in-bio-e5fa5; Auth Viewer for the rest).
 *
 * GET codeloveDailyRun with the owner's codelove-analytics ID token runs both jobs now; ?dry=1 sends nothing
 * and returns who would get which mail.
 */

// While false, the scheduled run only syncs users and logs who would get a LinkinBio mail.
const SEND = false;

const AUTH_PROJECTS: Record<string, string> = {
  "link-in-bio-e5fa5": "LinkinBio",
  "minisites-98ba5": "MiniSites",
  "for-all-cd03b": "UTubeFlow",
  "d-models-bfb95": "3D Models",
  "codelove-analytics": "Admin / Webly",
};
const LB = "link-in-bio-e5fa5";
const LB_URL = "https://linkinbio.codelove.in";
const UNSUB_URL = "https://asia-south1-fir-4b5dc.cloudfunctions.net/codeloveUnsub";
const DAY = 864e5;
// Reminders only for accounts made after this mail started, minus a month: old empty accounts are left alone.
const REMIND_SINCE = Date.parse("2026-11-22T00:00:00+05:30");
const MAX_MAILS = 60;
const MAIL_HOUR_IST = 12;

const projectApp = (projectId: string) => getApps().find((a) => a.name === `p_${projectId}`) ?? initializeApp({ projectId }, `p_${projectId}`);
const homeDb = () => getFirestore(getApps().find((a) => a.name === "[DEFAULT]") ?? initializeApp());

async function allUsers(projectId: string): Promise<UserRecord[]> {
  const auth = getAuth(projectApp(projectId));
  const out: UserRecord[] = [];
  let token: string | undefined;
  do {
    const page = await auth.listUsers(1000, token);
    out.push(...page.users);
    token = page.pageToken;
  } while (token);
  return out;
}

// ---------- 1. users sync ----------
async function syncUsers(): Promise<Record<string, number | string>> {
  const db = getFirestore(projectApp("codelove-analytics"));
  const result: Record<string, number | string> = {};
  for (const [id, name] of Object.entries(AUTH_PROJECTS)) {
    try {
      const users = (await allUsers(id)).map((u) => ({
        e: (u.email ?? "").toLowerCase(),
        n: u.displayName ?? "",
        ph: u.photoURL ?? "",
        p: u.providerData.map((x) => x.providerId).filter(Boolean).join(",") || (u.email ? "password" : "anonymous"),
        v: !!u.emailVerified,
        c: Date.parse(u.metadata.creationTime) || 0,
        l: Date.parse(u.metadata.lastSignInTime) || 0,
        ...(u.disabled ? { d: true } : {}),
      }));
      await db.collection("au").doc(id).set({ name, at: Date.now(), users, auto: true });
      result[id] = users.length;
    } catch (e) {
      const msg = String((e as Error).message ?? e);
      // a project without Firebase Authentication: nothing to list
      result[id] = /CONFIGURATION_NOT_FOUND|no-auth|not configured/i.test(msg) ? "no Authentication" : `failed: ${msg.slice(0, 120)}`;
      logger.warn("users sync", { id, msg });
    }
  }
  return result;
}

// ---------- 2. LinkinBio mails ----------
type Kind = "r1" | "r2" | "v100" | "l100";
type Plan = { uid: string; email: string; kind: Kind; username: string };

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
const button = (text: string, href: string) =>
  `<p style="margin:22px 0"><a href="${href}" style="background:#4f46e5;color:#fff;text-decoration:none;padding:11px 20px;border-radius:10px;font-weight:600;display:inline-block">${esc(text)}</a></p>`;

function mail(kind: Kind, first: string, username: string, n: number, unsub: string): { subject: string; html: string } {
  const page = username ? `${LB_URL}/u/${encodeURIComponent(username)}` : LB_URL;
  const pageText = username ? `linkinbio.codelove.in/u/${esc(username)}` : "your LinkinBio page";
  const hi = `<p style="margin:0 0 14px">Hi ${esc(first)},</p>`;
  let subject = "", body = "";
  if (kind === "r1") {
    subject = "Your LinkinBio page has no links yet";
    body = `${hi}<p style="margin:0 0 14px">You made your page <b>${pageText}</b>, but there are no links on it yet, so visitors see an empty page.</p>`
      + `<p style="margin:0 0 14px">Add your Instagram, YouTube, WhatsApp, shop or website. It takes about a minute.</p>`
      + button("Add my links", `${LB_URL}/dashboard/links`)
      + `<p style="margin:0 0 14px">Then put your page link in your Instagram or YouTube bio.</p>`;
  } else if (kind === "r2") {
    subject = "Your LinkinBio page is still empty";
    body = `${hi}<p style="margin:0 0 14px">A quick reminder: <b>${pageText}</b> still has no links. Add one link and your page is ready to share.</p>`
      + button("Finish my page", `${LB_URL}/dashboard/links`)
      + `<p style="margin:0 0 14px">This is my last reminder about it.</p>`;
  } else if (kind === "v100") {
    subject = "Your LinkinBio page crossed 100 views";
    body = `${hi}<p style="margin:0 0 14px">Your page <b>${pageText}</b> has been opened <b>${n.toLocaleString("en-IN")}</b> times. Congratulations!</p>`
      + `<p style="margin:0 0 14px">See which links people click, and move the most popular one to the top.</p>`
      + button("See my stats", `${LB_URL}/dashboard`);
  } else {
    subject = "100 people liked your LinkinBio page";
    body = `${hi}<p style="margin:0 0 14px">Your page <b>${pageText}</b> now has <b>${n.toLocaleString("en-IN")}</b> likes. People love it!</p>`
      + button("Open my page", page);
  }
  const html = `<div style="font:15px/1.6 Arial,Helvetica,sans-serif;color:#1f2328;max-width:600px">${body}`
    + `<p style="margin:18px 0 0">Gowtham<br><a href="${LB_URL}">LinkinBio</a> · <a href="https://codelove.in">CodeLove</a></p>`
    + `<p style="margin:24px 0 0;font-size:12px;color:#8b929b">You're getting this because you have a LinkinBio account. `
    + `<a href="${unsub}" style="color:#8b929b">Unsubscribe</a></p></div>`;
  return { subject, html };
}

function hasContent(d: FirebaseFirestore.DocumentData): boolean {
  const links = Array.isArray(d.links) ? d.links : [];
  if (links.some((l: { type?: string; url?: string }) => l && l.type !== "header" && String(l.url ?? "").trim())) return true;
  return Object.values(d.socials ?? {}).some((v) => String(v ?? "").trim());
}

async function planLinkinbio(): Promise<{ plans: Plan[]; users: Map<string, UserRecord> }> {
  const lbDb = getFirestore(projectApp(LB));
  const [authUsers, profiles, stats, sent] = await Promise.all([
    allUsers(LB),
    lbDb.collection("users").get(),
    lbDb.collection("analytics").get(),
    homeDb().collection("codelove_lb").get(),
  ]);
  const users = new Map(authUsers.map((u) => [u.uid, u]));
  const stat = new Map(stats.docs.map((d) => [d.id.toLowerCase(), d.data()]));
  const log = new Map(sent.docs.map((d) => [d.id, d.data()]));
  const now = Date.now();
  const plans: Plan[] = [];
  for (const doc of profiles.docs) {
    const u = users.get(doc.id);
    const email = (u?.email ?? "").toLowerCase();
    if (!u || !email || u.disabled || email === OWNER) continue;
    const had = log.get(doc.id) ?? {};
    if (had.unsub) continue;
    const d = doc.data();
    const username = String(d.profile?.username ?? "").toLowerCase();
    const made = Date.parse(u.metadata.creationTime) || 0;
    if (!hasContent(d) && made >= REMIND_SINCE) {
      if (!had.r1 && now - made >= DAY) plans.push({ uid: doc.id, email, kind: "r1", username });
      else if (had.r1 && !had.r2 && now - made >= 3 * DAY && now - had.r1 >= DAY) plans.push({ uid: doc.id, email, kind: "r2", username });
    }
    const s = username ? stat.get(username) : undefined;
    if (s && Number(s.views) >= 100 && !had.v100) plans.push({ uid: doc.id, email, kind: "v100", username });
    if (s && Number(s.likes) >= 100 && !had.l100) plans.push({ uid: doc.id, email, kind: "l100", username });
  }
  return { plans, users };
}

async function sendLinkinbio(dry: boolean): Promise<{ planned: number; sent: number; preview: Array<Record<string, string>> }> {
  const { plans, users } = await planLinkinbio();
  const lbStats = getFirestore(projectApp(LB)).collection("analytics");
  const log = homeDb().collection("codelove_lb");
  const preview: Array<Record<string, string>> = [];
  let sent = 0;
  for (const p of plans.slice(0, MAX_MAILS)) {
    const u = users.get(p.uid)!;
    const first = (u.displayName ?? "").trim().split(/\s+/)[0] || "there";
    const masked = p.email.replace(/^(.{3}).*@/, "$1***@");
    if (dry) { preview.push({ to: masked, kind: p.kind, page: p.username, verified: String(!!u.emailVerified) }); continue; }
    const ref = log.doc(p.uid);
    const t = ((await ref.get()).get("t") as string | undefined) ?? randomBytes(12).toString("hex");
    let n = 0;
    if (p.kind === "v100" || p.kind === "l100") {
      const s = (await lbStats.doc(p.username).get()).data() ?? {};
      n = Number(p.kind === "v100" ? s.views : s.likes) || 100;
    }
    const m = mail(p.kind, first, p.username, n, `${UNSUB_URL}?u=${encodeURIComponent(p.uid)}&t=${t}`);
    try {
      await zohoSend(p.email, m.subject, m.html);
      await ref.set({ t, e: p.email, [p.kind]: Date.now() }, { merge: true });
      sent++;
      preview.push({ to: masked, kind: p.kind, page: p.username });
    } catch (e) {
      logger.error("linkinbio mail", { kind: p.kind, err: String(e) });
    }
  }
  return { planned: plans.length, sent, preview };
}

const opts = { secrets: [ZOHO_CLIENT_ID, ZOHO_CLIENT_SECRET, ZOHO_REFRESH_TOKEN], timeoutSeconds: 300, memory: "512MiB" as const };

export const codeloveDaily = onSchedule(
  { ...opts, schedule: "0 */3 * * *", timeZone: "Asia/Kolkata", region: "asia-south1" },
  async () => {
    const synced = await syncUsers();
    logger.info("users sync", synced);
    const hour = Number(new Intl.DateTimeFormat("en-IN", { hour: "numeric", hourCycle: "h23", timeZone: "Asia/Kolkata" }).format(new Date()));
    if (hour !== MAIL_HOUR_IST) return;
    const r = await sendLinkinbio(!SEND);
    logger.info(SEND ? "linkinbio mails" : "linkinbio mails (dry run, SEND=false)", r);
  },
);

// Owner only: run now. ?dry=1 (or SEND=false) sends nothing and lists who would get which mail.
export const codeloveDailyRun = onRequest({ ...opts, region: "asia-south1", maxInstances: 1 }, async (req, res) => {
  res.set("Access-Control-Allow-Origin", "https://admin.codelove.in");
  res.set("Access-Control-Allow-Headers", "authorization");
  if (req.method === "OPTIONS") { res.status(204).send(""); return; }
  const idToken = String(req.headers.authorization ?? "").replace(/^Bearer\s+/i, "");
  if (!(await verifyOwner(idToken))) { res.status(403).json({ error: "owner only" }); return; }
  const synced = await syncUsers();
  const mails = await sendLinkinbio(!SEND || req.query.dry === "1");
  res.json({ synced, mails, send: SEND });
});

// Unsubscribe link in every LinkinBio mail.
export const codeloveUnsub = onRequest({ region: "asia-south1", maxInstances: 2, memory: "256MiB" }, async (req, res) => {
  const uid = String(req.query.u ?? ""), t = String(req.query.t ?? "");
  const page = (msg: string) => `<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><title>LinkinBio</title>`
    + `<div style="font:16px/1.6 Arial,sans-serif;max-width:480px;margin:15vh auto;padding:0 20px;text-align:center">${msg}`
    + `<p><a href="${LB_URL}">linkinbio.codelove.in</a></p></div>`;
  if (!uid || !t || uid.length > 128) { res.status(400).send(page("This link is not valid.")); return; }
  const ref = homeDb().collection("codelove_lb").doc(uid);
  const doc = await ref.get();
  if (!doc.exists || doc.get("t") !== t) { res.status(400).send(page("This link is not valid.")); return; }
  await ref.set({ unsub: Date.now() }, { merge: true });
  res.send(page("<b>You're unsubscribed.</b><br>You won't get any more LinkinBio mails from us."));
});
