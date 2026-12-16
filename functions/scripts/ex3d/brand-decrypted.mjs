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

// The logo itself is the realistic 3D render (brand-mark-3d.mjs → logo.png + mark.png); the banner uses
// that same 3D box (mark.png) when it exists, else the flat drawing.
const MARK = path.join(OUT, "mark.png");
const mark = fs.existsSync(MARK) ? await loadImage(MARK) : null;

// ── Banner 2560×1440 (safe area: x 507–2053, y 508–931).
{
  const W = 2560, H = 1440, c = createCanvas(W, H), X = c.getContext("2d");
  backdrop(X, W, H, W / 2, H / 2);
  // A faint isometric grid, like a blueprint.
  X.save();
  X.strokeStyle = "rgba(255,255,255,0.05)";
  X.lineWidth = 2;
  const step = 90, k = Math.tan(Math.PI / 6);
  for (let x = -H; x < W + H; x += step) {
    X.beginPath(); X.moveTo(x, 0); X.lineTo(x + H / k, H); X.stroke();
    X.beginPath(); X.moveTo(x, 0); X.lineTo(x - H / k, H); X.stroke();
  }
  X.restore();

  if (mark) X.drawImage(mark, 470, 520, 400, 400); // 1600 px render, the box fills its middle
  else box(X, 700, 730, 118);

  const text = (s, x, y, font, fill, lw) => {
    X.font = font;
    X.lineJoin = "round";
    X.strokeStyle = NAVY;
    X.lineWidth = lw;
    X.strokeText(s, x, y);
    X.fillStyle = fill;
    X.fillText(s, x, y);
  };
  X.textBaseline = "alphabetic";
  X.textAlign = "left";
  const x0 = 870;
  X.font = '112px "Pop"';
  const wDec = X.measureText("Decrypted ").width;
  text("Decrypted ", x0, 735, '112px "Pop"', "#ffffff", 18);
  text("Things", x0 + wDec, 735, '112px "Pop"', YEL, 18);
  text("தினமும் பாக்குற விஷயங்களோட ரகசியம் · 3D-ல", x0 + 6, 820, '46px "Cap"', "#e8eeff", 10);
  // Check: everything inside the safe area (x 507–2053).
  X.font = '112px "Pop"';
  const right = Math.max(x0 + X.measureText("Decrypted Things").width, (X.font = '46px "Cap"', x0 + 6 + X.measureText("தினமும் பாக்குற விஷயங்களோட ரகசியம் · 3D-ல").width));
  if (right > 2053) console.warn(`banner text ends at x=${Math.round(right)}, past the safe area`);
  fs.writeFileSync(path.join(OUT, "banner.png"), c.toBuffer("image/png"));
}
console.log(`banner.png → ${OUT}`);
