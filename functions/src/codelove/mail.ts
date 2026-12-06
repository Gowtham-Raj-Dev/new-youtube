import { onRequest } from "firebase-functions/https";
import * as logger from "firebase-functions/logger";
import { defineSecret } from "firebase-functions/params";
import { getApps, initializeApp } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";

/**
 * Sends mail from gowtham@codelove.in (Zoho Mail) for the admin dashboard at admin.codelove.in
 * (Users → Emails → Send). Zoho's API does not answer browsers (no CORS), so the dashboard calls this.
 *
 * Only the owner may call it: the dashboard sends its Firebase ID token from the codelove-analytics
 * project, which is verified here. Zoho access comes from a Self Client refresh token (scopes
 * ZohoMail.messages.CREATE, ZohoMail.accounts.READ) kept in Secret Manager:
 *   firebase functions:secrets:set ZOHO_CLIENT_ID / ZOHO_CLIENT_SECRET / ZOHO_REFRESH_TOKEN
 *
 * POST { items: [{ email, subject, html }] }  (at most 20 per call, sent one by one)
 *   → { results: [{ email, ok, error? }] }
 */
export const ZOHO_CLIENT_ID = defineSecret("ZOHO_CLIENT_ID");
export const ZOHO_CLIENT_SECRET = defineSecret("ZOHO_CLIENT_SECRET");
export const ZOHO_REFRESH_TOKEN = defineSecret("ZOHO_REFRESH_TOKEN");

export const OWNER = "gowthamraje1221@gmail.com";
const FROM = "gowtham@codelove.in";
const FROM_NAME = "Gowtham · CodeLove";
const ORIGINS = ["https://admin.codelove.in", "http://localhost:5500"];
// codelove.in's mail is hosted in Zoho's India data centre (MX = mx.zoho.in).
const ZOHO_ACCOUNTS = "https://accounts.zoho.in";
const ZOHO_MAIL = "https://mail.zoho.in";
const MAX_ITEMS = 20;
const EMAIL_RE = /^[^\s@<>",;]{1,64}@[^\s@<>",;]{1,190}\.[a-z]{2,}$/i;

const clApp = () => getApps().find((a) => a.name === "codelove") ?? initializeApp({ projectId: "codelove-analytics" }, "codelove");

let token: { value: string; exp: number } | null = null;
let accountId: string | null = null;

async function zohoToken(): Promise<string> {
  if (token && token.exp > Date.now() + 60_000) return token.value;
  const body = new URLSearchParams({
    refresh_token: ZOHO_REFRESH_TOKEN.value(),
    client_id: ZOHO_CLIENT_ID.value(),
    client_secret: ZOHO_CLIENT_SECRET.value(),
    grant_type: "refresh_token",
  });
  const res = await fetch(`${ZOHO_ACCOUNTS}/oauth/v2/token`, { method: "POST", body });
  const json = (await res.json()) as { access_token?: string; expires_in?: number; error?: string };
  if (!json.access_token) throw new Error(`Zoho sign-in failed: ${json.error ?? res.status}`);
  token = { value: json.access_token, exp: Date.now() + (json.expires_in ?? 3600) * 1000 };
  return token.value;
}

async function zohoAccount(auth: string): Promise<string> {
  if (accountId) return accountId;
  const res = await fetch(`${ZOHO_MAIL}/api/accounts`, { headers: { Authorization: auth } });
  const json = (await res.json()) as { data?: Array<{ accountId: string; primaryEmailAddress?: string; mailboxAddress?: string; emailAddress?: Array<{ mailId: string }> }> };
  const list = json.data ?? [];
  const mine = list.find((a) => [a.primaryEmailAddress, a.mailboxAddress, ...(a.emailAddress ?? []).map((e) => e.mailId)].some((m) => m?.toLowerCase() === FROM)) ?? list[0];
  if (!mine) throw new Error(`No Zoho Mail account found (${res.status}).`);
  accountId = String(mine.accountId);
  return accountId;
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** True when the token is the owner's verified codelove-analytics sign-in. */
export async function verifyOwner(idToken: string): Promise<boolean> {
  try {
    const user = await getAuth(clApp()).verifyIdToken(idToken);
    return user.email?.toLowerCase() === OWNER && user.email_verified === true;
  } catch {
    return false;
  }
}

/** Sends one mail from gowtham@codelove.in; throws with Zoho's reason when it fails. */
export async function zohoSend(email: string, subject: string, html: string): Promise<void> {
  const auth = `Zoho-oauthtoken ${await zohoToken()}`;
  const account = await zohoAccount(auth);
  const r = await fetch(`${ZOHO_MAIL}/api/accounts/${account}/messages`, {
    method: "POST",
    headers: { Authorization: auth, "Content-Type": "application/json" },
    body: JSON.stringify({ fromAddress: `${FROM_NAME} <${FROM}>`, toAddress: email, subject, content: html, mailFormat: "html", askReceipt: "no" }),
  });
  const j = (await r.json().catch(() => ({}))) as { status?: { code?: number; description?: string }; data?: { moreInfo?: string } };
  if (!r.ok || (j.status?.code ?? 200) !== 200) throw new Error(j.data?.moreInfo || j.status?.description || `HTTP ${r.status}`);
}

export const codeloveSendMail = onRequest(
  { secrets: [ZOHO_CLIENT_ID, ZOHO_CLIENT_SECRET, ZOHO_REFRESH_TOKEN], timeoutSeconds: 120, memory: "256MiB", maxInstances: 2 },
  async (req, res) => {
    const origin = String(req.headers.origin ?? "");
    if (ORIGINS.includes(origin)) {
      res.set("Access-Control-Allow-Origin", origin);
      res.set("Vary", "Origin");
      res.set("Access-Control-Allow-Headers", "authorization, content-type");
      res.set("Access-Control-Allow-Methods", "POST, OPTIONS");
    }
    if (req.method === "OPTIONS") { res.status(204).send(""); return; }
    if (req.method !== "POST") { res.status(405).json({ error: "POST only" }); return; }

    // Owner only, proven by a codelove-analytics ID token with a verified address.
    if (!(await verifyOwner(String(req.headers.authorization ?? "").replace(/^Bearer\s+/i, "")))) {
      res.status(403).json({ error: "Only the owner can send mail." });
      return;
    }

    const items = Array.isArray(req.body?.items) ? (req.body.items as Array<Record<string, unknown>>) : [];
    if (!items.length || items.length > MAX_ITEMS) { res.status(400).json({ error: `Send 1 to ${MAX_ITEMS} mails per call.` }); return; }

    let auth: string, account: string;
    try {
      auth = `Zoho-oauthtoken ${await zohoToken()}`;
      account = await zohoAccount(auth);
    } catch (e) {
      logger.error("zoho setup", e);
      res.status(502).json({ error: (e as Error).message });
      return;
    }

    const results: Array<{ email: string; ok: boolean; error?: string }> = [];
    for (const [i, it] of items.entries()) {
      const email = String(it.email ?? "").trim().toLowerCase();
      const subject = String(it.subject ?? "").trim().slice(0, 200);
      const html = String(it.html ?? "").slice(0, 60_000);
      if (!EMAIL_RE.test(email) || !subject || !html) { results.push({ email, ok: false, error: "bad email, subject or message" }); continue; }
      if (i) await sleep(1200); // Zoho throttles fast bursts
      try {
        const r = await fetch(`${ZOHO_MAIL}/api/accounts/${account}/messages`, {
          method: "POST",
          headers: { Authorization: auth, "Content-Type": "application/json" },
          body: JSON.stringify({ fromAddress: `${FROM_NAME} <${FROM}>`, toAddress: email, subject, content: html, mailFormat: "html", askReceipt: "no" }),
        });
        const j = (await r.json().catch(() => ({}))) as { status?: { code?: number; description?: string }; data?: { moreInfo?: string } };
        if (r.ok && (j.status?.code ?? 200) === 200) results.push({ email, ok: true });
        else results.push({ email, ok: false, error: j.data?.moreInfo || j.status?.description || `HTTP ${r.status}` });
      } catch (e) {
        results.push({ email, ok: false, error: (e as Error).message });
      }
    }
    logger.info("codeloveSendMail", { sent: results.filter((r) => r.ok).length, failed: results.filter((r) => !r.ok).length });
    res.json({ results });
  },
);
