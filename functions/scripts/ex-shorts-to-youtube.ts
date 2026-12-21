/**
 * Uploads an Ulagam Ippo video's Shorts (its Shorts/ folder: "NN name.mp4" + "NN name.txt")
 * straight to YouTube, Private with a publish time each (YouTube makes them Public then),
 * with the title, description and tags from each .txt. Uses the channel's connection in the app.
 *
 *   npm run ex-shorts-to-youtube -- <folder no.> <first day YYYY-MM-DD> <HH:mm[,HH:mm…]>          dry run (shows the plan)
 *   npm run ex-shorts-to-youtube -- <folder no.> <first day YYYY-MM-DD> <HH:mm[,HH:mm…]> --go     uploads
 *
 * Options: --only=1,3 (just those parts), --full=<videoId> (adds the full video's link to each description),
 * --thumbs (nothing is uploaded: (re)sets the thumbnail of every video in youtube.json; day/time are ignored).
 * Slots go one per time per day, in part order. Writes Shorts/youtube.json; parts already in it are skipped,
 * so after a quota stop just run it again (next day) — remaining parts get the next free slots you give.
 */
import { closeSync, existsSync, mkdtempSync, openSync, readFileSync, readSync, readdirSync, rmSync, statSync, writeFileSync } from "node:fs";
import { homedir, tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { spawnSync } from "node:child_process";
import ffmpegPath from "ffmpeg-static";
import { applicationDefault, initializeApp } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";
import { COLLECTIONS, fitYoutubeTags } from "@shortflow/shared";
import { CHANNEL_DIR } from "../src/explainer/explainer";
import { decrypt } from "../src/lib/crypto";

const PROJECT = "fir-4b5dc";
/**
 * --c=<channel key> (Channels/<name>/channel.json "key"), e.g. decrypted-things: that channel's videos,
 * each folder being one Short ("NN name.mp4" + "NN name.txt" + thumbnail.png). Ulagam Ippo's Shorts/ by default.
 */
const CHANNEL = (() => {
  const key = process.argv.find((a) => a.startsWith("--c="))?.slice(4);
  if (!key) return { videos: join(CHANNEL_DIR, "Videos"), name: "Ulagam Ippo", match: /ulagam/i, shortsFolder: true };
  const channels = resolve(CHANNEL_DIR, "..");
  const dir = readdirSync(channels).find((d) => {
    const file = join(channels, d, "channel.json");
    return existsSync(file) && JSON.parse(readFileSync(file, "utf8").replace(/^﻿/, "")).key === key;
  });
  if (!dir) throw new Error(`No channel with key "${key}"`);
  const name = JSON.parse(readFileSync(join(channels, dir, "channel.json"), "utf8").replace(/^﻿/, "")).name as string;
  return { videos: join(channels, dir, "Videos"), name, match: new RegExp(name.replace(/\s+/g, "\\s*"), "i"), shortsFolder: false };
})();
const VIDEOS = CHANNEL.videos;
const IST_OFFSET_MS = 5.5 * 3600 * 1000;
/** Small pieces with a long wait: the uplink here can be very slow. Multiple of 256 KiB. */
const CHUNK = 2 * 1024 * 1024;

const pause = (ms: number) => new Promise((r) => setTimeout(r, ms));
const ist = (ms: number) => new Date(ms + IST_OFFSET_MS).toISOString().replace("T", " ").slice(0, 16);

async function gcp(token: string, url: string) {
  const res = await fetch(url, { headers: { Authorization: `Bearer ${token}` } });
  if (!res.ok) throw new Error(`${url}: ${res.status} ${(await res.text()).slice(0, 200)}`);
  return res.json() as Promise<any>;
}

interface Part {
  no: number;
  mp4: string;
  size: number;
  title: string;
  description: string;
  tags: string[];
}

function readPart(dir: string, mp4: string, fullId?: string): Part {
  const txt = mp4.replace(/\.mp4$/, ".txt");
  if (!existsSync(join(dir, txt))) throw new Error(`No ${txt}`);
  const details = readFileSync(join(dir, txt), "utf8").replace(/\r/g, "");
  const title = /TITLE:?\n(.+)\n/.exec(details)![1].trim();
  let description = /DESCRIPTION:?\n([\s\S]+?)\n\nTAGS:?\n/.exec(details)![1].trim();
  if (fullId) description = description.replace(/(👉 முழு வீடியோ[^\n]*)/, `$1\n▶ https://youtu.be/${fullId}`);
  const tags = fitYoutubeTags(/TAGS:?\n(.+)/.exec(details)![1].split(",").map((t) => t.trim()).filter(Boolean).slice(0, 30));
  const hashtags = (title + " " + description).match(/#[^\s#]+/g) ?? [];
  if (title.length > 100 || description.length > 5000 || hashtags.length > 15) {
    throw new Error(`${txt}: over YouTube's limits (title ${title.length}/100, description ${description.length}/5000, ${hashtags.length}/15 hashtags)`);
  }
  return { no: Number(mp4.slice(0, 2)), mp4, size: statSync(join(dir, mp4)).size, title, description, tags };
}

async function upload(yt: string, file: string, part: Part, publishAt: number): Promise<string> {
  const start = await fetch("https://www.googleapis.com/upload/youtube/v3/videos?uploadType=resumable&part=snippet,status", {
    method: "POST",
    headers: { Authorization: `Bearer ${yt}`, "Content-Type": "application/json; charset=UTF-8", "X-Upload-Content-Type": "video/mp4", "X-Upload-Content-Length": String(part.size) },
    body: JSON.stringify({
      snippet: { title: part.title, description: part.description, tags: part.tags, categoryId: "27", defaultLanguage: "ta", defaultAudioLanguage: "ta" },
      status: { privacyStatus: "private", publishAt: new Date(publishAt).toISOString(), selfDeclaredMadeForKids: false, containsSyntheticMedia: false, embeddable: true },
    }),
  });
  if (!start.ok) {
    const body = await start.text();
    throw Object.assign(new Error(`Upload start: ${start.status} ${body.slice(0, 300)}`), { quota: /quota|uploadLimitExceeded/i.test(body) });
  }
  const session = start.headers.get("location")!;

  const fd = openSync(file, "r");
  let offset = 0;
  let fails = 0;
  let lastLog = Date.now();
  try {
    while (true) {
      try {
        const end = Math.min(offset + CHUNK, part.size) - 1;
        const buf = Buffer.alloc(end - offset + 1);
        readSync(fd, buf, 0, buf.length, offset);
        const res = await fetch(session, {
          method: "PUT",
          headers: { Authorization: `Bearer ${yt}`, "Content-Type": "video/mp4", "Content-Range": `bytes ${offset}-${end}/${part.size}` },
          body: new Uint8Array(buf),
          signal: AbortSignal.timeout(600_000),
        });
        if (res.status === 308) {
          const r = /bytes=0-(\d+)/.exec(res.headers.get("range") ?? "");
          offset = r ? Number(r[1]) + 1 : 0;
          fails = 0;
        } else if (res.ok) {
          return ((await res.json()) as { id: string }).id;
        } else if (res.status >= 500 || res.status === 429) {
          throw new Error(`HTTP ${res.status}`);
        } else {
          throw Object.assign(new Error(`Upload refused: ${res.status} ${(await res.text()).slice(0, 300)}`), { fatal: true });
        }
      } catch (error: any) {
        if (error.fatal || ++fails > 10) throw error;
        console.log(`  piece failed (${String(error).slice(0, 60)}), resuming`);
        await pause(5000 * fails);
        const res = await fetch(session, { method: "PUT", headers: { Authorization: `Bearer ${yt}`, "Content-Range": `bytes */${part.size}` } }).catch(() => null);
        if (res?.status === 308) {
          const r = /bytes=0-(\d+)/.exec(res.headers.get("range") ?? "");
          offset = r ? Number(r[1]) + 1 : 0;
        } else if (res?.ok) {
          return ((await res.json()) as { id: string }).id;
        }
      }
      if (Date.now() - lastLog > 60_000) {
        lastLog = Date.now();
        console.log(`  uploading… ${((offset / part.size) * 100).toFixed(0)}% (${(offset / 1e6).toFixed(0)}/${(part.size / 1e6).toFixed(0)} MB)`);
      }
    }
  } finally {
    closeSync(fd);
  }
}

async function main() {
  const args = process.argv.slice(2);
  const go = args.includes("--go");
  const only = args.find((a) => a.startsWith("--only="))?.slice(7).split(",").map(Number);
  const fullId = args.find((a) => a.startsWith("--full="))?.slice(7);
  const [folderArg, firstDay, timesArg] = args.filter((a) => !a.startsWith("--"));
  if (!folderArg || !firstDay || !timesArg) throw new Error("Usage: ex-shorts-to-youtube <folder no.> <YYYY-MM-DD> <HH:mm[,HH:mm…]> [--go] [--only=1,2] [--full=<videoId>]");

  const name = readdirSync(VIDEOS).find((f) => f === folderArg || f.startsWith(`${folderArg} `));
  if (!name) throw new Error(`No video folder ${folderArg} in ${VIDEOS}`);
  const dir = CHANNEL.shortsFolder ? join(VIDEOS, name, "Shorts") : join(VIDEOS, name);
  const doneFile = join(dir, "youtube.json");
  const done: Record<string, { videoId: string; url: string; title: string; publishAt: string; uploadedAt: string }> = existsSync(doneFile) ? JSON.parse(readFileSync(doneFile, "utf8")) : {};

  const parts = readdirSync(dir)
    .filter((f) => /^\d\d .+\.mp4$/.test(f))
    .sort()
    .map((f) => readPart(dir, f, fullId))
    .filter((p) => !done[p.mp4] && (!only || only.includes(p.no)));
  for (const f of Object.keys(done)) console.log(`already up: ${f} → ${done[f].url} (public ${ist(Date.parse(done[f].publishAt))} IST)`);
  // --thumbs: the videos are up; only (re)set their thumbnails (e.g. after the channel got phone-verified).
  const thumbsOnly = args.includes("--thumbs");
  if (!parts.length && !thumbsOnly && !args.some((a) => /^--(republish|hold|list|delete|about-get|about-set|retitle|comment)=/.test(a))) return console.log("Nothing left to upload.");

  // One slot per given time per day, from the first day, skipping ones too close to now.
  const [y, m, d] = firstDay.split("-").map(Number);
  const times = timesArg.split(",");
  const slots: number[] = [];
  for (let day = 0; slots.length < parts.length; day++) {
    for (const time of times) {
      const [hh, mm] = time.split(":").map(Number);
      const at = Date.UTC(y, m - 1, d + day, hh, mm) - IST_OFFSET_MS;
      if (at > Date.now() + 30 * 60 * 1000 && slots.length < parts.length) slots.push(at);
    }
  }
  for (const [i, p] of parts.entries()) {
    console.log(`${ist(slots[i])} IST · ${p.mp4} (${(p.size / 1e6).toFixed(0)} MB) · "${p.title}" (${p.title.length}/100) · ${p.description.length}/5000 · ${p.tags.length} tags`);
  }

  // Google access as the Firebase CLI user, for Firestore, Secret Manager and the functions' settings.
  const cli = JSON.parse(readFileSync(join(homedir(), ".config", "configstore", "firebase-tools.json"), "utf8"));
  const credDir = mkdtempSync(join(tmpdir(), "ui-cred-"));
  const credFile = join(credDir, "adc.json");
  writeFileSync(credFile, JSON.stringify({
    type: "authorized_user",
    client_id: "563584335869-fgrhgmd47bqnekij5i8b5pr03ho849e6.apps.googleusercontent.com",
    client_secret: "j9iVZfS8kkCEFUPaAeJV0sAi",
    refresh_token: cli.tokens.refresh_token,
    quota_project_id: PROJECT,
  }));
  process.on("exit", () => rmSync(credDir, { recursive: true, force: true }));
  process.env.GOOGLE_APPLICATION_CREDENTIALS = credFile;
  process.env.GOOGLE_CLOUD_PROJECT = PROJECT;
  const credential = applicationDefault();
  initializeApp({ credential, projectId: PROJECT });
  const gToken = (await credential.getAccessToken()).access_token;
  const db = getFirestore();

  // The channel's connection in the app.
  const connections = await db.collection(COLLECTIONS.youtubeConnections).where("status", "==", "connected").get();
  const conn = connections.docs.find((c) => CHANNEL.match.test(`${c.get("channelTitle")} ${c.get("channelHandle")}`));
  if (!conn) throw new Error(`${CHANNEL.name} isn't connected in the app. Connected: ${connections.docs.map((c) => c.get("channelTitle")).join(", ")}`);

  const secret = async (id: string) =>
    Buffer.from((await gcp(gToken, `https://secretmanager.googleapis.com/v1/projects/${PROJECT}/secrets/${id}/versions/latest:access`)).payload.data, "base64").toString("utf8").trim();
  const fns = await gcp(gToken, `https://cloudfunctions.googleapis.com/v2/projects/${PROJECT}/locations/-/functions?pageSize=200`);
  const clientId = (fns.functions as any[]).map((f) => f.serviceConfig?.environmentVariables?.YOUTUBE_OAUTH_CLIENT_ID).find(Boolean);
  if (!clientId) throw new Error("YOUTUBE_OAUTH_CLIENT_ID not found on the deployed functions.");
  const cred = await db.collection(COLLECTIONS.youtubeCredentials).doc(conn.id).get();
  if (!cred.exists) throw new Error(`No credentials for ${conn.id}`);
  const refreshToken = decrypt(cred.get("encryptedRefreshToken"), await secret("TOKEN_ENCRYPTION_KEY"), conn.id);
  const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ refresh_token: refreshToken, client_id: clientId, client_secret: await secret("YOUTUBE_OAUTH_CLIENT_SECRET"), grant_type: "refresh_token" }),
  });
  const tokenJson = (await tokenRes.json()) as { access_token?: string; error?: string };
  if (!tokenJson.access_token) throw new Error(`Token refresh failed: ${tokenJson.error}`);
  const yt = tokenJson.access_token;

  const me = await gcp(yt, "https://www.googleapis.com/youtube/v3/channels?part=snippet,contentDetails&mine=true");
  const channel = me.items?.[0];
  console.log(`channel: ${channel?.snippet?.title} (${channel?.id})`);
  if (!CHANNEL.match.test(String(channel?.snippet?.title))) throw new Error(`That isn't the ${CHANNEL.name} channel.`);
  const uploads = channel?.contentDetails?.relatedPlaylists?.uploads;
  if (uploads) {
    const recent = await gcp(yt, `https://www.googleapis.com/youtube/v3/playlistItems?part=snippet,status&maxResults=10&playlistId=${uploads}`);
    console.log("recent uploads on the channel:");
    for (const it of recent.items ?? []) console.log(`  ${it.snippet.resourceId.videoId} · ${it.status?.privacyStatus} · ${it.snippet.title}`);
  }
  // --republish=<videoId>: that upload (already Private + scheduled) gets the given first day + first time as
  // its publish time, with no 30-minute rule (YouTube only needs it in the future).
  // --list=<out.json>: read-only, every upload of the channel with privacy, publish time, views, length.
  const listOut = args.find((a) => a.startsWith("--list="))?.slice(7);
  if (listOut && uploads) {
    const ids: string[] = [];
    let page = "";
    do {
      const r = await gcp(yt, `https://www.googleapis.com/youtube/v3/playlistItems?part=contentDetails&maxResults=50&playlistId=${uploads}${page ? `&pageToken=${page}` : ""}`);
      for (const it of r.items ?? []) ids.push(it.contentDetails.videoId);
      page = r.nextPageToken ?? "";
    } while (page);
    const rows: any[] = [];
    for (let i = 0; i < ids.length; i += 50) {
      const r = await gcp(yt, `https://www.googleapis.com/youtube/v3/videos?part=snippet,status,statistics,contentDetails&id=${ids.slice(i, i + 50).join(",")}`);
      for (const v of r.items ?? []) rows.push({ id: v.id, title: v.snippet.title, privacy: v.status.privacyStatus, publishAt: v.status.publishAt ?? null, published: v.snippet.publishedAt, views: Number(v.statistics.viewCount ?? 0), likes: Number(v.statistics?.likeCount ?? 0), comments: Number(v.statistics?.commentCount ?? 0), duration: v.contentDetails.duration });
    }
    writeFileSync(listOut, JSON.stringify(rows, null, 2));
    return console.log(`${rows.length} videos → ${listOut}`);
  }
  // --comment=<videoId> --text=<utf8 file>: posts one top-level comment as the channel (pinning has no API:
  // pin it in Studio / the app).
  const commentOn = args.find((a) => a.startsWith("--comment="))?.slice(10);
  if (commentOn) {
    const textFile = args.find((a) => a.startsWith("--text="))?.slice(7);
    if (!textFile) throw new Error("--comment needs --text=<file>");
    const textOriginal = readFileSync(textFile, "utf8").trim();
    const r = await fetch("https://www.googleapis.com/youtube/v3/commentThreads?part=snippet", {
      method: "POST",
      headers: { Authorization: `Bearer ${yt}`, "Content-Type": "application/json" },
      body: JSON.stringify({ snippet: { videoId: commentOn, topLevelComment: { snippet: { textOriginal } } } }),
    });
    const j = (await r.json()) as any;
    if (!r.ok) throw new Error(`comment failed ${r.status}: ${JSON.stringify(j.error ?? j).slice(0, 300)}`);
    return console.log(`comment posted on ${commentOn}: ${j.id} → https://youtube.com/shorts/${commentOn} (pin it in Studio)`);
  }
  // --about-get=<out.json>: read-only, the channel's About text, keywords, country and language.
  // --about-set=<in.json>: {description?, keywords?} replace those in the channel's About (the rest is kept).
  const aboutGet = args.find((a) => a.startsWith("--about-get="))?.slice(12);
  const aboutSet = args.find((a) => a.startsWith("--about-set="))?.slice(12);
  if (aboutGet || aboutSet) {
    const r = await gcp(yt, "https://www.googleapis.com/youtube/v3/channels?part=brandingSettings,snippet&mine=true");
    const ch = r.items?.[0];
    if (aboutGet) {
      writeFileSync(aboutGet, JSON.stringify({ id: ch.id, title: ch.snippet.title, ...ch.brandingSettings.channel }, null, 2));
      return console.log(`About → ${aboutGet}`);
    }
    const want = JSON.parse(readFileSync(aboutSet!, "utf8")) as { description?: string; keywords?: string };
    if (want.description && want.description.length > 1000) throw new Error(`description is ${want.description.length}/1000`);
    const channelPart = { ...ch.brandingSettings.channel, ...(want.description ? { description: want.description } : {}), ...(want.keywords ? { keywords: want.keywords } : {}) };
    const res = await fetch("https://www.googleapis.com/youtube/v3/channels?part=brandingSettings", {
      method: "PUT",
      headers: { Authorization: `Bearer ${yt}`, "Content-Type": "application/json" },
      body: JSON.stringify({ id: ch.id, brandingSettings: { ...ch.brandingSettings, channel: channelPart } }),
    });
    if (!res.ok) throw new Error(`About update failed ${res.status}: ${await res.text()}`);
    const after = (await gcp(yt, "https://www.googleapis.com/youtube/v3/channels?part=brandingSettings&mine=true")).items[0].brandingSettings.channel;
    return console.log(`About updated.\n--- description ---\n${after.description}\n--- keywords ---\n${after.keywords ?? ""}`);
  }
  // --delete=<ids.json>: PERMANENTLY deletes those uploads (a JSON array of ids), one by one, logging each.
  // Refuses any id found in a Videos/*/youtube.json (the videos we keep). Stops on a quota error: run again.
  const delFile = args.find((a) => a.startsWith("--delete="))?.slice(9);
  if (delFile) {
    const vids = join(CHANNEL_DIR, "Videos");
    if (!existsSync(vids)) throw new Error(`No ${vids}: can't check which videos to keep`);
    const protect = new Set<string>();
    for (const f of readdirSync(vids)) {
      const j = join(vids, f, "youtube.json");
      if (existsSync(j)) for (const m of readFileSync(j, "utf8").matchAll(/"videoId":\s*"([^"]+)"/g)) protect.add(m[1]);
    }
    const ids = JSON.parse(readFileSync(delFile, "utf8")) as string[];
    const logFile = `${delFile}.done.json`;
    const gone: string[] = existsSync(logFile) ? JSON.parse(readFileSync(logFile, "utf8")) : [];
    for (const id of ids) {
      if (gone.includes(id)) continue;
      if (protect.has(id)) { console.log(`SKIP (kept video): ${id}`); continue; }
      const res = await fetch(`https://www.googleapis.com/youtube/v3/videos?id=${id}`, { method: "DELETE", headers: { Authorization: `Bearer ${yt}` } });
      if (res.status === 204 || res.status === 404) {
        gone.push(id);
        writeFileSync(logFile, JSON.stringify(gone, null, 2));
        console.log(`deleted ${id}${res.status === 404 ? " (was already gone)" : ""}`);
      } else {
        const body = await res.text();
        console.log(`STOPPED at ${id}: ${res.status} ${body.slice(0, 200)}`);
        break;
      }
    }
    return console.log(`${gone.length}/${ids.length} deleted`);
  }
  // --hold=<videoId>: take that upload's publish time away; it stays Private (not deleted) until scheduled again.
  const hold = args.find((a) => a.startsWith("--hold="))?.slice(7);
  if (hold) {
    const res = await fetch("https://www.googleapis.com/youtube/v3/videos?part=status", {
      method: "PUT",
      headers: { Authorization: `Bearer ${yt}`, "Content-Type": "application/json" },
      body: JSON.stringify({ id: hold, status: { privacyStatus: "private", selfDeclaredMadeForKids: false, containsSyntheticMedia: false, embeddable: true } }),
    });
    if (!res.ok) throw new Error(`hold ${hold}: ${res.status} ${(await res.text()).slice(0, 300)}`);
    const got = await gcp(yt, `https://www.googleapis.com/youtube/v3/videos?part=status&id=${hold}`);
    for (const up of Object.values(done)) if (up.videoId === hold) (up as any).held = true;
    writeFileSync(doneFile, JSON.stringify(done, null, 2));
    return console.log(`${hold}: now ${got.items?.[0]?.status?.privacyStatus}, publishAt ${got.items?.[0]?.status?.publishAt ?? "none"}`);
  }
  // --retitle=<map.json>: {"<videoId>": "<new title>"} — changes only the title (description, tags, category kept),
  // reads it back, and updates the title in whichever Videos/*/youtube.json tracks that id.
  const retitleFile = args.find((a) => a.startsWith("--retitle="))?.slice(10);
  if (retitleFile) {
    const want = JSON.parse(readFileSync(retitleFile, "utf8")) as Record<string, string>;
    const vids = join(CHANNEL_DIR, "Videos");
    for (const [id, title] of Object.entries(want)) {
      if (title.length > 100 || /[<>]/.test(title)) { console.log(`SKIP ${id}: title ${title.length}/100 or has < >`); continue; }
      const cur = (await gcp(yt, `https://www.googleapis.com/youtube/v3/videos?part=snippet&id=${id}`)).items?.[0]?.snippet;
      if (!cur) { console.log(`SKIP ${id}: not found`); continue; }
      const snippet: any = { title, description: cur.description, categoryId: cur.categoryId, tags: cur.tags ?? [] };
      if (cur.defaultLanguage) snippet.defaultLanguage = cur.defaultLanguage;
      const res = await fetch("https://www.googleapis.com/youtube/v3/videos?part=snippet", {
        method: "PUT",
        headers: { Authorization: `Bearer ${yt}`, "Content-Type": "application/json" },
        body: JSON.stringify({ id, snippet }),
      });
      if (!res.ok) { console.log(`STOPPED at ${id}: ${res.status} ${(await res.text()).slice(0, 300)}`); break; }
      const after = (await gcp(yt, `https://www.googleapis.com/youtube/v3/videos?part=snippet&id=${id}`)).items?.[0]?.snippet;
      for (const f of existsSync(vids) ? readdirSync(vids) : []) {
        const j = join(vids, f, "youtube.json");
        if (!existsSync(j)) continue;
        const map = JSON.parse(readFileSync(j, "utf8"));
        let hit = false;
        for (const up of Object.values(map) as any[]) if (up.videoId === id) { up.oldTitle ??= up.title; up.title = after.title; hit = true; }
        if (hit) writeFileSync(j, JSON.stringify(map, null, 2));
      }
      console.log(`${id}: "${cur.title}" → "${after.title}" (desc ${after.description === cur.description ? "same" : "CHANGED"}, tags ${(after.tags ?? []).length})`);
    }
    return;
  }
  const republish = args.find((a) => a.startsWith("--republish="))?.slice(12);
  if (republish) {
    const [hh, mm] = times[0].split(":").map(Number);
    const at = Date.UTC(y, m - 1, d, hh, mm) - IST_OFFSET_MS;
    const res = await fetch("https://www.googleapis.com/youtube/v3/videos?part=status", {
      method: "PUT",
      headers: { Authorization: `Bearer ${yt}`, "Content-Type": "application/json" },
      body: JSON.stringify({ id: republish, status: { privacyStatus: "private", publishAt: new Date(at).toISOString(), selfDeclaredMadeForKids: false, containsSyntheticMedia: false, embeddable: true } }),
    });
    if (!res.ok) throw new Error(`republish ${republish}: ${res.status} ${(await res.text()).slice(0, 300)}`);
    for (const up of Object.values(done)) if (up.videoId === republish) up.publishAt = new Date(at).toISOString();
    writeFileSync(doneFile, JSON.stringify(done, null, 2));
    return console.log(`${republish}: now scheduled Public ${ist(at)} IST`);
  }
  if (thumbsOnly) {
    for (const [mp4, up] of Object.entries(done)) console.log(`${mp4} → ${up.videoId}: ${await setThumb(yt, dir, up.videoId)}`);
    return;
  }
  if (!go) return console.log("DRY RUN — add --go to upload");

  for (const [i, p] of parts.entries()) {
    // --unschedule=<id>: once this part is up, that older upload of it (e.g. the 1080p one replaced by 2K)
    // loses its publish time and stays Private (not deleted: the user can delete it in Studio).
    const unschedule = args.find((a) => a.startsWith("--unschedule="))?.slice(13);
    console.log(`→ ${p.mp4} (public ${ist(slots[i])} IST)`);
    let videoId: string;
    try {
      videoId = await upload(yt, join(dir, p.mp4), p, slots[i]);
    } catch (error: any) {
      if (error.quota) {
        console.log(`STOPPED: YouTube's daily upload quota/limit reached. ${parts.length - i} left — run again tomorrow with new dates.\n  ${error.message}`);
        return;
      }
      throw error;
    }
    done[p.mp4] = { videoId, url: `https://youtube.com/shorts/${videoId}`, title: p.title, publishAt: new Date(slots[i]).toISOString(), uploadedAt: new Date().toISOString() };
    writeFileSync(doneFile, JSON.stringify(done, null, 2));
    console.log(`  uploaded → https://youtube.com/shorts/${videoId} · scheduled Public ${ist(slots[i])} IST`);
    if (unschedule) {
      const res = await fetch("https://www.googleapis.com/youtube/v3/videos?part=status", {
        method: "PUT",
        headers: { Authorization: `Bearer ${yt}`, "Content-Type": "application/json" },
        body: JSON.stringify({ id: unschedule, status: { privacyStatus: "private", selfDeclaredMadeForKids: false, containsSyntheticMedia: false, embeddable: true } }),
      });
      console.log(res.ok ? `  old upload ${unschedule}: unscheduled, stays Private` : `  old upload ${unschedule} NOT unscheduled: ${res.status} ${(await res.text()).slice(0, 200)}`);
    }
    const thumb = await setThumb(yt, dir, videoId);
    if (thumb) console.log(`  ${thumb}`);
  }
}

/**
 * The video's own thumbnail, when the folder has one (YouTube allows it only on phone-verified channels).
 * thumbnail-yt.jpg (the rendered thumbnail frame, title on it) first, else the bare picture.
 */
async function setThumb(yt: string, dir: string, videoId: string): Promise<string> {
  if (!existsSync(join(dir, "thumbnail-yt.jpg")) && !existsSync(join(dir, "thumbnail.png"))) return "";
  let jpg = join(dir, "thumbnail-yt.jpg");
  if (!existsSync(jpg)) {
    jpg = join(mkdtempSync(join(tmpdir(), "yt-thumb-")), "thumbnail.jpg");
    spawnSync(ffmpegPath as unknown as string, ["-hide_banner", "-loglevel", "error", "-y", "-i", join(dir, "thumbnail.png"), "-q:v", "3", jpg]);
  }
  const res = await fetch(`https://www.googleapis.com/upload/youtube/v3/thumbnails/set?videoId=${videoId}&uploadType=media`, {
    method: "POST",
    headers: { Authorization: `Bearer ${yt}`, "Content-Type": "image/jpeg" },
    body: new Uint8Array(readFileSync(jpg)),
  }).catch((e) => ({ ok: false, status: 0, text: async () => String(e) }) as const);
  return res.ok ? "thumbnail set" : `thumbnail not set (${res.status} ${(await res.text()).slice(0, 160)})`;
}

void main().catch((error) => {
  console.error(error);
  process.exit(1);
});
