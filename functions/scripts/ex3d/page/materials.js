/**
 * ex3d material library: textures drawn from code (no downloads) and the materials built on them.
 * buildMaterials() fills T and M once per page; a video's scene file can add its own with
 * `export function materials({ T, M, tex, blotch }) { … }`.
 */
import * as THREE from "three";
import { tex, blotch } from "./util.js";

export const T = {};
export const M = {};
export function buildMaterials() {
  T.clay = tex(1024, (g, s, r) => {
    blotch(g, s, r, "#a4522c", [[90, 60, ["#8e4222", "#b8643a", "#c27048", "#7d3a1e"], 0.45]], [[9000, 1.6, ["#5e2a12", "#d08a5c", "#7a3818"], 0.35]]);
    // Wheel rings (rings run around the pot: horizontal in the lathe's UVs).
    for (let i = 0; i < 70; i++) {
      g.globalAlpha = 0.05 + r() * 0.08;
      g.fillStyle = r() < 0.5 ? "#5a2810" : "#d7956a";
      g.fillRect(0, r() * s, s, 1 + r() * 3);
    }
    g.globalAlpha = 1;
  }, { repeat: [3, 1], seed: 11 });
  T.clayBump = tex(512, (g, s, r) => {
    blotch(g, s, r, "#808080", [[60, 30, ["#707070", "#909090"], 0.5]], [[5000, 1.4, ["#505050", "#b0b0b0"], 0.6]]);
    for (let i = 0; i < 50; i++) {
      g.globalAlpha = 0.25;
      g.fillStyle = r() < 0.5 ? "#606060" : "#a0a0a0";
      g.fillRect(0, r() * s, s, 1 + r() * 2);
    }
    g.globalAlpha = 1;
  }, { repeat: [3, 1], color: false, seed: 12 });
  M.clay = new THREE.MeshStandardMaterial({ map: T.clay, bumpMap: T.clayBump, bumpScale: 2, roughness: 0.86, envMapIntensity: 0.55, side: THREE.DoubleSide });
  // The cut face of a clay wall, full of tiny pores.
  T.cut = tex(512, (g, s, r) => {
    blotch(g, s, r, "#8a3c1e", [[40, 30, ["#7a3216", "#9c4826"], 0.5]], [[260, 2.6, ["#2a0f04"], 0.9], [500, 1.3, ["#3a1608"], 0.8]]);
  }, { repeat: [14, 14], seed: 13 });
  M.cut = new THREE.MeshStandardMaterial({ map: T.cut, roughness: 0.95, side: THREE.DoubleSide, envMapIntensity: 0.4, polygonOffset: true, polygonOffsetFactor: -1 });
  // Unbaked mud (the kudhir): paler, greyer, with straw flecks.
  T.mud = tex(1024, (g, s, r) => {
    blotch(g, s, r, "#9c7a58", [[80, 70, ["#8a6a4a", "#b08e68", "#7e6044"], 0.5]], [[6000, 1.8, ["#5e4630", "#c4a47c"], 0.4], [500, 1, ["#d8c088"], 0.6]]);
    g.strokeStyle = "#d9c38f";
    for (let i = 0; i < 220; i++) {
      g.globalAlpha = 0.25 + r() * 0.3;
      g.lineWidth = 1 + r();
      const x = r() * s, y = r() * s, a = r() * Math.PI, l = 6 + r() * 16;
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l);
      g.stroke();
    }
    g.globalAlpha = 1;
  }, { repeat: [2, 2], seed: 14 });
  M.mud = new THREE.MeshStandardMaterial({ map: T.mud, bumpMap: T.clayBump, bumpScale: 3, roughness: 0.95, envMapIntensity: 0.45, side: THREE.DoubleSide });
  M.mudCut = new THREE.MeshStandardMaterial({ map: T.mud, color: 0xb09070, roughness: 1, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -1 });
  // Cow-dung swept mud floor.
  T.floor = tex(1024, (g, s, r) => {
    blotch(g, s, r, "#6e5636", [[120, 80, ["#5f4a2e", "#7d6442", "#665032", "#7a5c38"], 0.5]], [[7000, 1.5, ["#4a3820", "#8e7450"], 0.35]]);
    g.strokeStyle = "#4f3d24";
    for (let i = 0; i < 160; i++) {
      g.globalAlpha = 0.08;
      g.lineWidth = 6 + r() * 10;
      const x = r() * s, y = r() * s;
      g.beginPath();
      g.arc(x, y, 40 + r() * 80, r() * 6, r() * 6 + 1.5);
      g.stroke();
    }
    g.globalAlpha = 1;
  }, { repeat: [4, 4], seed: 15 });
  M.floor = new THREE.MeshStandardMaterial({ map: T.floor, roughness: 0.9, envMapIntensity: 0.4 });
  // Lime-washed wall with a red ochre (kaavi) band at the foot.
  T.wall = tex(1024, (g, s, r) => {
    blotch(g, s, r, "#ece3d2", [[90, 90, ["#e0d4bf", "#f4ecdc", "#d8cbb2", "#e6dcc8"], 0.55]], [[3000, 1.4, ["#cbbca0", "#fffaf0"], 0.4]]);
  }, { repeat: [3, 2], seed: 16 });
  M.wall = new THREE.MeshStandardMaterial({ map: T.wall, roughness: 0.95, envMapIntensity: 0.5 });
  T.ochre = tex(512, (g, s, r) => {
    blotch(g, s, r, "#8e3320", [[60, 50, ["#7e2a18", "#a03c26", "#86301c"], 0.5]], [[2500, 1.4, ["#5a1a0c", "#b8583c"], 0.35]]);
  }, { repeat: [4, 1], seed: 17 });
  M.ochre = new THREE.MeshStandardMaterial({ map: T.ochre, roughness: 0.92 });
  T.wood = tex(512, (g, s, r) => {
    g.fillStyle = "#5c3a1e";
    g.fillRect(0, 0, s, s);
    for (let i = 0; i < 140; i++) {
      g.globalAlpha = 0.12 + r() * 0.2;
      g.fillStyle = r() < 0.5 ? "#3c2410" : "#7a5230";
      const y = r() * s;
      g.fillRect(0, y, s, 1 + r() * 4);
    }
    g.globalAlpha = 1;
  }, { repeat: [1, 2], seed: 18 });
  M.wood = new THREE.MeshStandardMaterial({ map: T.wood, roughness: 0.7, envMapIntensity: 0.5 });
  T.rope = tex(256, (g, s, r) => {
    g.fillStyle = "#a07a48";
    g.fillRect(0, 0, s, s);
    g.strokeStyle = "#5c4022";
    g.lineWidth = 7;
    for (let i = -4; i < 8; i++) {
      g.beginPath();
      g.moveTo(i * 40, 0);
      g.lineTo(i * 40 + s * 0.7, s);
      g.stroke();
    }
    for (let i = 0; i < 400; i++) {
      g.fillStyle = r() < 0.5 ? "#c49a62" : "#6e5030";
      g.fillRect(r() * s, r() * s, 2, 2);
    }
  }, { repeat: [1, 40], seed: 19 });
  M.rope = new THREE.MeshStandardMaterial({ map: T.rope, roughness: 1, envMapIntensity: 0.3 });
  M.brass = new THREE.MeshStandardMaterial({ color: 0xc99a3e, metalness: 1, roughness: 0.28, envMapIntensity: 1.1 });
  M.gold = new THREE.MeshStandardMaterial({ color: 0xffc94a, metalness: 1, roughness: 0.18, envMapIntensity: 1.4 });
  // Solid water (a see-through lathe showed its segment seams as stripes).
  M.water = new THREE.MeshPhysicalMaterial({ color: 0x4f9fc4, roughness: 0.08, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.05, envMapIntensity: 1.3, side: THREE.DoubleSide });
  M.drop = new THREE.MeshStandardMaterial({ color: 0x9fb8c8, roughness: 0.02, metalness: 0.1, transparent: true, opacity: 0.4, envMapIntensity: 2.2 });
  M.seep = new THREE.MeshStandardMaterial({ color: 0x5ec8ff, emissive: 0x1d7ec4, emissiveIntensity: 0.9, roughness: 0.1 });
  M.cloth = new THREE.MeshStandardMaterial({ color: 0xf2ede2, roughness: 0.95 });
  M.white = new THREE.MeshStandardMaterial({ color: 0xf6f1e6, roughness: 0.6 });
  // Paddy: two layers — old grain darker, new grain bright gold.
  const grain = (base, cols, seed) => tex(512, (g, s, r) => {
    g.fillStyle = base;
    g.fillRect(0, 0, s, s);
    for (let i = 0; i < 1700; i++) {
      const x = r() * s, y = r() * s, a = r() * Math.PI;
      g.save();
      g.translate(x, y);
      g.rotate(a);
      g.fillStyle = cols[Math.floor(r() * cols.length)];
      g.strokeStyle = "rgba(60,36,8,.55)";
      g.lineWidth = 1.5;
      g.beginPath();
      g.ellipse(0, 0, 13, 5, 0, 0, 7);
      g.fill();
      g.stroke();
      g.fillStyle = "rgba(255,240,190,.35)";
      g.beginPath();
      g.ellipse(-2, -1.5, 7, 1.6, 0, 0, 7);
      g.fill();
      g.restore();
    }
  }, { repeat: [5, 5], seed });
  T.grainOld = grain("#7a5a26", ["#9c7432", "#8a6428", "#a8823e", "#7e5e24"], 21);
  T.grainNew = grain("#b88a32", ["#e2b552", "#d6a640", "#efc664", "#c99a3c"], 22);
  M.grainOld = new THREE.MeshStandardMaterial({ map: T.grainOld, roughness: 0.85, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2 });
  M.grainNew = new THREE.MeshStandardMaterial({ map: T.grainNew, roughness: 0.8, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2 });
  M.grainBit = new THREE.MeshStandardMaterial({ color: 0xe0b04e, roughness: 0.7 });
  M.leaf = new THREE.MeshStandardMaterial({ color: 0x3f7f2a, roughness: 0.6, side: THREE.DoubleSide });
  T.sand = tex(512, (g, s, r) => {
    blotch(g, s, r, "#6e5434", [[50, 40, ["#5e4628", "#7a5e3c"], 0.5]], [[9000, 1.2, ["#3e2c18", "#9a7c54", "#b0946a"], 0.6]]);
  }, { repeat: [6, 6], seed: 23 });
  M.sand = new THREE.MeshStandardMaterial({ map: T.sand, roughness: 0.55, envMapIntensity: 0.8, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -1 });
  T.tiles = tex(512, (g, s, r) => {
    g.fillStyle = "#7a3018";
    g.fillRect(0, 0, s, s);
    const rows = 8, cols = 10;
    for (let y = 0; y < rows; y++)
      for (let x = 0; x < cols; x++) {
        const w = s / cols, h = s / rows;
        const gr = g.createLinearGradient(x * w, 0, (x + 1) * w, 0);
        const base = ["#b0502a", "#a4482a", "#b85a32", "#9a4224"][Math.floor(r() * 4)];
        gr.addColorStop(0, "#5a200c");
        gr.addColorStop(0.35, base);
        gr.addColorStop(0.6, base);
        gr.addColorStop(1, "#4a1a08");
        g.fillStyle = gr;
        g.fillRect(x * w + 1, y * h, w - 2, h - 3);
        g.fillStyle = "rgba(0,0,0,.35)";
        g.fillRect(x * w, y * h + h - 4, w, 4);
      }
    for (let i = 0; i < 1500; i++) {
      g.fillStyle = r() < 0.5 ? "rgba(40,20,10,.25)" : "rgba(220,160,120,.15)";
      g.fillRect(r() * s, r() * s, 3, 3);
    }
  }, { repeat: [1, 1], seed: 24 });
  M.tiles = new THREE.MeshStandardMaterial({ map: T.tiles, roughness: 0.8, envMapIntensity: 0.5, side: THREE.FrontSide });
  M.rafter = new THREE.MeshStandardMaterial({ map: T.wood, roughness: 0.8, side: THREE.BackSide });
  M.redOxide = new THREE.MeshStandardMaterial({ color: 0x7c2a1e, roughness: 0.32, envMapIntensity: 0.9 });
  T.granite = tex(512, (g, s, r) => {
    blotch(g, s, r, "#8a8378", [[40, 40, ["#7a746a", "#9a948a"], 0.5]], [[8000, 1.6, ["#3a3630", "#c8c2b6", "#5a5048"], 0.6]]);
  }, { repeat: [3, 3], seed: 25 });
  M.granite = new THREE.MeshStandardMaterial({ map: T.granite, roughness: 0.6 });
  T.ground = tex(1024, (g, s, r) => {
    blotch(g, s, r, "#8a6a44", [[100, 90, ["#7a5c3a", "#9a7a50", "#6e5434", "#a08458"], 0.5]], [[9000, 1.5, ["#5a4428", "#b49870"], 0.4]]);
  }, { repeat: [10, 10], seed: 26 });
  M.ground = new THREE.MeshStandardMaterial({ map: T.ground, roughness: 0.95 });
  M.plant = new THREE.MeshStandardMaterial({ color: 0x3d7a2c, roughness: 0.7 });
  M.trunk = new THREE.MeshStandardMaterial({ color: 0x6a5238, roughness: 0.9 });
  T.kolam = tex(1024, (g, s) => {
    g.clearRect(0, 0, s, s);
    g.strokeStyle = "rgba(250,248,240,.92)";
    g.fillStyle = "rgba(250,248,240,.95)";
    g.lineWidth = 7;
    const n = 7, step = s / (n + 1);
    for (let y = 1; y <= n; y++)
      for (let x = 1; x <= n; x++) {
        if (Math.abs(x - 4) + Math.abs(y - 4) > 3) continue;
        g.beginPath();
        g.arc(x * step, y * step, 7, 0, 7);
        g.fill();
        g.beginPath();
        g.arc(x * step, y * step, step * 0.42, 0, 7);
        g.stroke();
      }
    g.beginPath();
    g.arc(s / 2, s / 2, step * 3.6, 0, 7);
    g.stroke();
  }, { seed: 27 });
  M.kolam = new THREE.MeshStandardMaterial({ map: T.kolam, transparent: true, roughness: 0.9, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 });
  // Soft round sprite (vapour, dust, heat) and a ring (ripples).
  T.soft = tex(128, (g, s) => {
    const gr = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
    gr.addColorStop(0, "rgba(255,255,255,1)");
    gr.addColorStop(0.4, "rgba(255,255,255,.45)");
    gr.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = gr;
    g.fillRect(0, 0, s, s);
  });
  T.ring = tex(128, (g, s) => {
    g.strokeStyle = "rgba(255,255,255,.9)";
    g.lineWidth = 6;
    g.beginPath();
    g.arc(s / 2, s / 2, s / 2 - 8, 0, 7);
    g.stroke();
  });
  T.flags = ["#e63946", "#f4a261", "#2a9d8f", "#e9c46a", "#7b2cbf", "#ff006e"].map((c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.8, side: THREE.DoubleSide }));
  M.marigold = new THREE.MeshStandardMaterial({ color: 0xff8c1a, roughness: 0.8 });
  M.tomato = new THREE.MeshStandardMaterial({ color: 0xc8261a, roughness: 0.35, envMapIntensity: 1 });
  M.brinjal = new THREE.MeshStandardMaterial({ color: 0x3e1650, roughness: 0.25, envMapIntensity: 1.2 });
  M.chilli = new THREE.MeshStandardMaterial({ color: 0x2f8a1e, roughness: 0.35 });
  M.carrot = new THREE.MeshStandardMaterial({ color: 0xe8701a, roughness: 0.6 });
  M.ribbon = new THREE.MeshStandardMaterial({ color: 0x1d4fa8, roughness: 0.6, side: THREE.DoubleSide });
}
