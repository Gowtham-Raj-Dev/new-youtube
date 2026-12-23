import { onSchedule } from "firebase-functions/scheduler";
import { onRequest } from "firebase-functions/https";
import * as logger from "firebase-functions/logger";
import { getApps, initializeApp } from "firebase-admin/app";
import { getAuth, type UserRecord } from "firebase-admin/auth";
import { getFirestore } from "firebase-admin/firestore";
import { randomBytes } from "node:crypto";
import { ZOHO_CLIENT_ID, ZOHO_CLIENT_SECRET, ZOHO_REFRESH_TOKEN, zohoSend, OWNER, verifyOwner } from "./mail";
import { sendWelcome, template as welcomeTemplate, welcomeRef } from "./welcome";

/**
 * codeloveDaily runs every 3 hours (IST). It does three jobs.
 *
 * 1. Users sync for admin.codelove.in → Users → Emails. It lists the Firebase Auth accounts of every login
 *    project and writes them to codelove-analytics `au/{projectId}`, in the same shape as the "Import users file"
 *    button (scripts/export-firebase-users.mjs), so new sign-ups show up without a manual export.
 *
 * 2. Welcome mails (every run): every account made in the last WELCOME_WINDOW that has no welcome yet gets the
 *    site's welcome template (welcome.ts sendWelcome, same log, so never twice). codeloveWelcome sends it right
 *    after sign-up only to verified addresses; this catches the rest, email+password sign-ups included.
 *
 * 3. LinkinBio mails, once a day (the first run from 12:00 IST on, marked in codelove_lb_runs/{date}), from
 *    gowtham@codelove.in through Zoho:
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

// While false, the scheduled run only syncs users and logs who would get a welcome / LinkinBio mail.
const SEND = true;

const AUTH_PROJECTS: Record<string, string> = {
  "link-in-bio-e5fa5": "LinkinBio",
  "minisites-98ba5": "MiniSites",
  "for-all-cd03b": "UTubeFlow",
  "d-models-bfb95": "3D Models",
  "video-maker-e4002": "Video Maker",
  "codelove-analytics": "Admin / Webly",
};
// login project → the site whose welcome template (codelove-analytics mt/) its new accounts get
const WELCOME_HOSTS: Record<string, string> = {
  "link-in-bio-e5fa5": "linkinbio.codelove.in",
  "minisites-98ba5": "minisites.codelove.in",
  "for-all-cd03b": "utubeflow.codelove.in",
  "d-models-bfb95": "models.codelove.in",
  "video-maker-e4002": "videomaker.codelove.in",
};
// login projects where an account owns a page (Firestore users/{uid}.profile): its title + username go into au/ as
// pt / pg, so Emails can show and search "Pravi IVF…" and not only the Google name of the account
const PAGE_PROJECTS = ["link-in-bio-e5fa5", "minisites-98ba5"];
const WELCOME_WINDOW = 7 * 864e5; // accounts newer than this get a welcome if they have none yet
const WELCOME_WAIT = 15 * 60e3; // leave fresh sign-ups to codeloveWelcome first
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
async function syncUsers(): Promise<{ result: Record<string, number | string>; lists: Map<string, UserRecord[]> }> {
  const db = getFirestore(projectApp("codelove-analytics"));
  const result: Record<string, number | string> = {};
  const lists = new Map<string, UserRecord[]>();
  for (const [id, name] of Object.entries(AUTH_PROJECTS)) {
    try {
      const records = await allUsers(id);
      lists.set(id, records);
      const pages = new Map<string, { pg: string; pt: string }>();
      if (PAGE_PROJECTS.includes(id)) {
        try {
          const snap = await getFirestore(projectApp(id)).collection("users").select("profile.username", "profile.displayName").get();
          for (const d of snap.docs) {
            const pg = String(d.get("profile.username") ?? "").trim().slice(0, 80);
            const pt = String(d.get("profile.displayName") ?? "").trim().slice(0, 120);
            if (pg || pt) pages.set(d.id, { pg, pt });
          }
        } catch (e) {
          logger.warn("users sync pages", { id, msg: String((e as Error).message ?? e) });
        }
      }
      const users = records.map((u) => ({
        ...(pages.get(u.uid) ?? {}),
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
      const noAuth = /CONFIGURATION_NOT_FOUND|no-auth|not configured|no configuration corresponding/i.test(msg);
      result[id] = noAuth ? "no Authentication" : `failed: ${msg.slice(0, 120)}`;
      if (!noAuth) logger.warn("users sync", { id, msg });
    }
  }
  return { result, lists };
}

// ---------- 2. welcome mails ----------
async function sendWelcomes(lists: Map<string, UserRecord[]>, dry: boolean): Promise<{ sent: number; list: Array<Record<string, string>> }> {
  const now = Date.now();
  const list: Array<Record<string, string>> = [];
  let sent = 0;
  for (const [pid, host] of Object.entries(WELCOME_HOSTS)) {
    const fresh = (lists.get(pid) ?? []).filter((u) => {
      const email = (u.email ?? "").toLowerCase();
      const age = now - (Date.parse(u.metadata.creationTime) || 0);
      return email && !u.disabled && email !== OWNER && age <= WELCOME_WINDOW && age >= WELCOME_WAIT;
    });
    if (!fresh.length) continue;
    const tpl = await welcomeTemplate(host.replace(/\./g, "_")).catch((e) => { logger.warn("welcome template", { host, e: String(e) }); return null; });
    if (!tpl || !tpl.on || !tpl.s.trim() || !tpl.b.trim()) continue;
    for (const u of fresh) {
      const email = u.email!.toLowerCase();
      if ((await welcomeRef(host, email).get()).exists) continue;
      const row = { site: host, to: email.replace(/^(.{3}).*@/, "$1***@"), verified: String(!!u.emailVerified) };
      if (dry) { list.push(row); continue; }
      const why = await sendWelcome(host, tpl, { email, name: u.displayName ?? "", uid: u.uid }, "daily");
      if (!why) sent++;
      list.push({ ...row, result: why || "sent" });
      if (why === "cap") return { sent, list };
    }
  }
  return { sent, list };
}

// ---------- 3. LinkinBio mails ----------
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
    const { result, lists } = await syncUsers();
    logger.info("users sync", result);
    const w = await sendWelcomes(lists, !SEND);
    if (w.list.length) logger.info(SEND ? "welcome mails" : "welcome mails (dry run, SEND=false)", w);
    const hour = Number(new Intl.DateTimeFormat("en-IN", { hour: "numeric", hourCycle: "h23", timeZone: "Asia/Kolkata" }).format(new Date()));
    // LinkinBio mails once a day: the first run from MAIL_HOUR_IST on (a failed run is picked up by the next one)
    if (hour < MAIL_HOUR_IST) return;
    const mark = homeDb().collection("codelove_lb_runs").doc(new Date(Date.now() + 5.5 * 36e5).toISOString().slice(0, 10));
    if (SEND && (await mark.get()).exists) return;
    const r = await sendLinkinbio(!SEND);
    if (SEND) await mark.set({ at: Date.now(), planned: r.planned, sent: r.sent });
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
  const dry = !SEND || req.query.dry === "1";
  const { result: synced, lists } = await syncUsers();
  const welcomes = await sendWelcomes(lists, dry);
  const mails = await sendLinkinbio(dry);
  res.json({ synced, welcomes, mails, send: SEND });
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
