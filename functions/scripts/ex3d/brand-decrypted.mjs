/**
 * Decrypted Things channel art, drawn in code (re-run after tweaks):
 *   node scripts/ex3d/brand-decrypted.mjs
 * → Channels/Decrypted Things/branding/logo.png (800×800 profile picture, shown as a circle)
 *   and banner.png (2560×1440; everything important sits in YouTube's 1546×423 safe area in the middle).
 * The look matches the videos: navy, yellow #ffd23c, white with a thick navy outline.
 * The mark is an open box: a thing opened up to show what is inside (= decrypted).
 */
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const FUNCTIONS = path.resolve(HERE, "..", "..");
const require = createRequire(import.meta.url);
const { createCanvas, GlobalFonts, loadImage } = require("@napi-rs/canvas");
const FONTS = path.join(FUNCTIONS, "assets", "fonts");
GlobalFonts.registerFromPath(path.join(FONTS, "Poppins-ExtraBold.ttf"), "Pop");
GlobalFonts.registerFromPath(path.join(FONTS, "MuktaMalar-ExtraBold.ttf"), "Cap");
const OUT = path.resolve(FUNCTIONS, "..", "Channels", "Decrypted Things", "branding");
fs.mkdirSync(OUT, { recursive: true });

const NAVY = "#0b1430", DEEP = "#081022", BLUE = "#1f4fd8", YEL = "#ffd23c", YEL2 = "#e5a800", CREAM = "#fff1b8";

function backdrop(X, w, h, cx, cy) {
  const g = X.createRadialGradient(cx, cy, 0, cx, cy, Math.max(w, h) * 0.75);
  g.addColorStop(0, BLUE);
  g.addColorStop(0.55, "#12266b");
  g.addColorStop(1, DEEP);
  X.fillStyle = g;
  X.fillRect(0, 0, w, h);
}

function poly(X, pts, fill, stroke, lw) {
  X.beginPath();
  pts.forEach(([x, y], i) => (i ? X.lineTo(x, y) : X.moveTo(x, y)));
  X.closePath();
  if (fill) { X.fillStyle = fill; X.fill(); }
  if (stroke) { X.lineJoin = "round"; X.strokeStyle = stroke; X.lineWidth = lw; X.stroke(); }
}

/** The open box, centred on (cx, cy) with edge s. */
function box(X, cx, cy, s) {
  const dx = s * Math.cos(Math.PI / 6), dy = s / 2;
  const Ft = [cx, cy], Fb = [cx, cy + s];
  const Lt = [cx - dx, cy - dy], Lb = [cx - dx, cy - dy + s];
  const Rt = [cx + dx, cy - dy], Rb = [cx + dx, cy - dy + s];
  const Bt = [cx, cy - 2 * dy];
  const lw = s * 0.06;
  const v = [-s * 0.2, -s * 0.92]; // the lid, opened up and leaning back

  // Lid, hinged on the back-left edge.
  poly(X, [Lt, Bt, [Bt[0] + v[0], Bt[1] + v[1]], [Lt[0] + v[0], Lt[1] + v[1]]], YEL2, NAVY, lw);
  poly(X, [[Lt[0] + v[0] * 0.18, Lt[1] + v[1] * 0.18], [Bt[0] + v[0] * 0.18, Bt[1] + v[1] * 0.18], [Bt[0] + v[0] * 0.82, Bt[1] + v[1] * 0.82], [Lt[0] + v[0] * 0.82, Lt[1] + v[1] * 0.82]], "rgba(255,255,255,0.18)", null, 0);

  // Inside: the opening with its back walls in shade.
  poly(X, [Lt, Ft, Rt, Bt], NAVY, null, 0);
  X.save();
  poly(X, [Lt, Ft, Rt, Bt], null, null, 0);
  X.clip();
  const d = s * 0.55;
  poly(X, [Lt, Bt, [Bt[0], Bt[1] + d], [Lt[0], Lt[1] + d]], "#2a4bb0", null, 0);
  poly(X, [Bt, Rt, [Rt[0], Rt[1] + d], [Bt[0], Bt[1] + d]], "#1a3486", null, 0);
  X.restore();

  // Rays rising out of the opening (what's inside, revealed).
  X.save();
  X.lineCap = "round";
  const ox = cx + dx * 0.12, oy = cy - dy * 0.9;
  for (const [a, len, w] of [[-0.75, 0.78, 0.065], [0.05, 0.92, 0.08], [0.85, 0.78, 0.065]]) {
    const ang = -Math.PI / 2 + a;
    const x0 = ox + Math.cos(ang) * s * 0.42, y0 = oy + Math.sin(ang) * s * 0.42;
    const x1 = ox + Math.cos(ang) * s * len, y1 = oy + Math.sin(ang) * s * len;
    X.beginPath(); X.moveTo(x0, y0); X.lineTo(x1, y1);
    X.strokeStyle = NAVY; X.lineWidth = s * w + lw; X.stroke();
    X.strokeStyle = CREAM; X.lineWidth = s * w; X.stroke();
  }
  X.restore();

  // Walls.
  poly(X, [Lt, Ft, Fb, Lb], YEL, null, 0);
  poly(X, [Ft, Rt, Rb, Fb], YEL2, null, 0);
  // Keyhole on the front-left wall (drawn in the wall's own plane).
  X.save();
  X.transform(dx / s, dy / s, 0, 1, cx - dx / 2, cy - dy / 2 + s / 2);
  X.fillStyle = NAVY;
  X.beginPath();
  X.arc(0, -s * 0.09, s * 0.12, 0, Math.PI * 2);
  X.moveTo(-s * 0.06, -s * 0.04);
  X.lineTo(s * 0.06, -s * 0.04);
  X.lineTo(s * 0.1, s * 0.22);
  X.lineTo(-s * 0.1, s * 0.22);
  X.closePath();
  X.fill();
  X.restore();
  // Outlines on top.
  poly(X, [Lt, Ft, Fb, Lb], null, NAVY, lw);
  poly(X, [Ft, Rt, Rb, Fb], null, NAVY, lw);
  poly(X, [Lt, Ft, Rt, Bt], null, NAVY, lw);
}

// The 3D box (brand-mark-3d.mjs → mark.png, transparent 1600 px). Its real edges come from the alpha channel.
const MARK = path.join(OUT, "mark.png");
if (!fs.existsSync(MARK)) throw new Error("Run brand-mark-3d.mjs first (it makes mark.png)");
const mark = await loadImage(MARK);
const mb = (() => {
  const c = createCanvas(mark.width, mark.height), X = c.getContext("2d");
  X.drawImage(mark, 0, 0);
  const d = X.getImageData(0, 0, mark.width, mark.height).data;
  let x0 = mark.width, y0 = mark.height, x1 = 0, y1 = 0;
  for (let y = 0; y < mark.height; y += 2) for (let x = 0; x < mark.width; x += 2) {
    if (d[(y * mark.width + x) * 4 + 3] > 40) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  }
  return { x0, y0, w: x1 - x0, h: y1 - y0 };
})();
/** Draws the box so its visible part is h px tall with its top-left at (x, y); returns its width. */
const drawMark = (X, x, y, h) => {
  const s = h / mb.h;
  X.drawImage(mark, x - mb.x0 * s, y - mb.y0 * s, mark.width * s, mark.height * s);
  return mb.w * s;
};
/** The same background as the 3D logo render: royal blue in the middle to deep navy. */
function bg3d(X, w, h, cx, cy, R) {
  const g = X.createRadialGradient(cx, cy, 0, cx, cy, R);
  g.addColorStop(0, "#2556e6");
  g.addColorStop(0.38, "#163196");
  g.addColorStop(0.7, "#0b1a55");
  g.addColorStop(1, "#060d2b");
  X.fillStyle = g;
  X.fillRect(0, 0, w, h);
}
const outlined = (X, s, x, y, font, fill, lw) => {
  X.font = font;
  X.lineJoin = "round";
  X.strokeStyle = NAVY;
  X.lineWidth = lw;
  X.strokeText(s, x, y);
  X.fillStyle = fill;
  X.fillText(s, x, y);
};

// ── Logo 1600×1600 with the name (YouTube shows it as a circle: all inside the circle).
{
  const S = 1600, c = createCanvas(S, S), X = c.getContext("2d");
  bg3d(X, S, S, S / 2, S * 0.42, S * 0.77);
  const bh = 720, bw = mb.w * (bh / mb.h);
  drawMark(X, S / 2 - bw / 2, 170, bh);
  X.textAlign = "center";
  X.textBaseline = "alphabetic";
  outlined(X, "Decrypted", S / 2, 1105, '170px "Pop"', "#ffffff", 26);
  outlined(X, "Things", S / 2, 1275, '170px "Pop"', YEL, 26);
  fs.writeFileSync(path.join(OUT, "logo.png"), c.toBuffer("image/png"));
}

// ── Banner 2560×1440. Desktop shows only the middle 2560×423 strip, phones the middle 1546×423:
// everything sits in x 507–2053, y 508–931.
{
  const W = 2560, H = 1440, c = createCanvas(W, H), X = c.getContext("2d");
  bg3d(X, W, H, W / 2, H / 2, W * 0.62);
  // A faint isometric grid, like a blueprint.
  X.save();
  X.strokeStyle = "rgba(255,255,255,0.045)";
  X.lineWidth = 2;
  const step = 90, k = Math.tan(Math.PI / 6);
  for (let x = -H; x < W + H; x += step) {
    X.beginPath(); X.moveTo(x, 0); X.lineTo(x + H / k, H); X.stroke();
    X.beginPath(); X.moveTo(x, 0); X.lineTo(x - H / k, H); X.stroke();
  }
  X.restore();

  const NAME = 120, TAG = 46;
  const tagline = "தினமும் பாக்குற விஷயங்களோட ரகசியம் · 3D-ல";
  const pill = "3D EXPLAINERS · தமிழில்";
  X.font = `${NAME}px "Pop"`;
  const wName = X.measureText("Decrypted Things").width, wDec = X.measureText("Decrypted ").width;
  X.font = `${TAG}px "Cap"`;
  const wTag = X.measureText(tagline).width;
  const bh = 400, bw = mb.w * (bh / mb.h), gap = 60;
  const textW = Math.max(wName, wTag);
  const x0 = Math.round(W / 2 - (bw + gap + textW) / 2);
  // A soft light behind the box so it stands out.
  const bx = x0 + bw / 2, by = 520 + bh / 2;
  const halo = X.createRadialGradient(bx, by, 0, bx, by, bh * 0.85);
  halo.addColorStop(0, "rgba(120,170,255,0.35)");
  halo.addColorStop(1, "rgba(120,170,255,0)");
  X.fillStyle = halo;
  X.fillRect(bx - bh, by - bh, bh * 2, bh * 2);
  drawMark(X, x0, 520, bh);

  const tx = x0 + bw + gap;
  X.textAlign = "left";
  X.textBaseline = "alphabetic";
  // Pill above the name.
  X.font = '36px "Pop", "Cap"';
  const pw = X.measureText(pill).width + 56;
  X.fillStyle = YEL;
  X.beginPath();
  X.roundRect(tx + 4, 585, pw, 62, 31);
  X.fill();
  X.fillStyle = NAVY;
  X.font = '36px "Pop", "Cap"';
  X.fillText(pill, tx + 32, 628);
  outlined(X, "Decrypted ", tx, 790, `${NAME}px "Pop"`, "#ffffff", 20);
  outlined(X, "Things", tx + wDec, 790, `${NAME}px "Pop"`, YEL, 20);
  outlined(X, tagline, tx + 6, 880, `${TAG}px "Cap"`, "#e8eeff", 10);
  const right = tx + textW;
  if (x0 < 507 || right > 2053) console.warn(`banner content spans x ${x0}–${Math.round(right)}, past the safe area 507–2053`);
  fs.writeFileSync(path.join(OUT, "banner.png"), c.toBuffer("image/png"));
}
console.log(`logo.png + banner.png → ${OUT}`);
