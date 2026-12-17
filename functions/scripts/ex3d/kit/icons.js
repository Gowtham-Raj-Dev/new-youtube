/**
 * ex3d kit: flat 2D icons for the text layer (the "toy" look): a red cross, a green tick, a fat arrow,
 * sparkles and a name tag. Each takes the 2D context X and draws centred at (x, y); `a` is 0–1
 * (fade + pop). Use them from a scene's update(t): ui.draw.push((X) => cross(X, 540, 700, 160, a)).
 */
// A smooth grow (0.85 → 1, eased, no overshoot): the user wants calm, smooth motion (2026-12-17), not a bounce.
const pop = (a) => {
  const x = Math.min(1, Math.max(0, a));
  return 0.85 + 0.15 * x * x * (3 - 2 * x);
};

function shadow(X) {
  X.shadowColor = "rgba(0,0,0,.28)";
  X.shadowBlur = 18;
  X.shadowOffsetY = 8;
}

export function cross(X, x, y, size, a) {
  if (a <= 0.003) return;
  X.save();
  X.globalAlpha = Math.min(1, a * 1.6);
  X.translate(x, y);
  X.scale(pop(a), pop(a));
  shadow(X);
  X.lineCap = "round";
  for (const [w, c] of [[size * 0.34, "#ffffff"], [size * 0.22, "#e5262b"]]) {
    X.lineWidth = w;
    X.strokeStyle = c;
    X.beginPath();
    X.moveTo(-size / 2, -size / 2);
    X.lineTo(size / 2, size / 2);
    X.moveTo(size / 2, -size / 2);
    X.lineTo(-size / 2, size / 2);
    X.stroke();
    X.shadowColor = "transparent";
  }
  X.restore();
}

export function tick(X, x, y, size, a) {
  if (a <= 0.003) return;
  X.save();
  X.globalAlpha = Math.min(1, a * 1.6);
  X.translate(x, y);
  X.scale(pop(a), pop(a));
  shadow(X);
  X.lineCap = "round";
  X.lineJoin = "round";
  for (const [w, c] of [[size * 0.32, "#ffffff"], [size * 0.2, "#22b04b"]]) {
    X.lineWidth = w;
    X.strokeStyle = c;
    X.beginPath();
    X.moveTo(-size * 0.5, 0);
    X.lineTo(-size * 0.12, size * 0.38);
    X.lineTo(size * 0.55, -size * 0.42);
    X.stroke();
    X.shadowColor = "transparent";
  }
  X.restore();
}

/** A fat arrow from (x, y) pointing at `angle` (radians, 0 = right), `len` long. */
export function arrow(X, x, y, angle, len, a, color = "#ffffff", width = 34) {
  if (a <= 0.003) return;
  X.save();
  X.globalAlpha = Math.min(1, a * 1.5);
  X.translate(x, y);
  X.rotate(angle);
  shadow(X);
  const l = len * (0.5 + 0.5 * Math.min(1, a * 1.3));
  const head = width * 1.5;
  X.fillStyle = color;
  X.beginPath();
  X.moveTo(0, -width / 2);
  X.lineTo(l - head, -width / 2);
  X.lineTo(l - head, -head * 0.75);
  X.lineTo(l, 0);
  X.lineTo(l - head, head * 0.75);
  X.lineTo(l - head, width / 2);
  X.lineTo(0, width / 2);
  X.closePath();
  X.fill();
  X.restore();
}

/** Four-point sparkles around (x, y) within radius r; `t` keeps them twinkling. */
export function sparkles(X, x, y, r, a, t, n = 7, seed = 1) {
  if (a <= 0.003) return;
  X.save();
  X.fillStyle = "#ffffff";
  for (let i = 0; i < n; i++) {
    const h = (k) => {
      const s = Math.sin((i + 1) * 12.9898 + seed * 78.233 + k * 37.719) * 43758.5453;
      return s - Math.floor(s);
    };
    const px = x + (h(1) - 0.5) * 2 * r, py = y + (h(2) - 0.5) * 2 * r;
    const tw = 0.5 + 0.5 * Math.sin(t * 6 + h(3) * 6.28);
    const s = (10 + h(4) * 22) * tw * a;
    X.globalAlpha = a * (0.5 + 0.5 * tw);
    X.beginPath();
    X.moveTo(px, py - s);
    X.quadraticCurveTo(px, py, px + s, py);
    X.quadraticCurveTo(px, py, px, py + s);
    X.quadraticCurveTo(px, py, px - s, py);
    X.quadraticCurveTo(px, py, px, py - s);
    X.fill();
  }
  X.restore();
}

/** A rounded tag with big text: the "இதுக்கு பேரு …" name moments. */
export function nameTag(X, text, x, y, a, { font = '76px "Head"', bg = "#ffffff", ink = "#14213d", border = "#ff9f1c" } = {}) {
  if (a <= 0.003) return;
  X.save();
  X.globalAlpha = Math.min(1, a * 1.5);
  X.translate(x, y);
  X.scale(pop(a), pop(a));
  X.font = font;
  const w = X.measureText(text).width + 90, h = 130;
  shadow(X);
  X.beginPath();
  X.roundRect(-w / 2, -h / 2, w, h, 40);
  X.fillStyle = bg;
  X.fill();
  X.shadowColor = "transparent";
  X.lineWidth = 8;
  X.strokeStyle = border;
  X.stroke();
  X.fillStyle = ink;
  X.textAlign = "center";
  X.textBaseline = "middle";
  X.fillText(text, 0, 6);
  X.restore();
}
