/**
 * Decrypted Things logo as a realistic 3D render (three.js in headless Chrome, under the Chrome lock):
 *   node scripts/ex3d/locked.mjs node scripts/ex3d/brand-mark-3d.mjs
 * The design the user picked: an open yellow box (navy inside, keyhole on the front, lid hinged open at
 * the back) with light beams coming out — a thing opened up, decrypted. Now glossy, lit and real.
 * → Channels/Decrypted Things/branding/logo.png (1600×1600 on the navy background, YouTube shows it as a circle)
 *   and mark.png (the same box on a transparent background, for the banner: brand-decrypted.mjs).
 */
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const FUNCTIONS = path.resolve(HERE, "..", "..");
const SITES = path.resolve(FUNCTIONS, "..", "..");
const THREE_DIR = process.env.THREE_DIR ?? path.join(SITES, "three-d-models", "node_modules", "three");
const puppeteer = createRequire(path.join(SITES, "three-d-models", "package.json"))("puppeteer-core");
const OUT = path.resolve(FUNCTIONS, "..", "Channels", "Decrypted Things", "branding");
fs.mkdirSync(OUT, { recursive: true });
const SIZE = 800;

const PAGE = `<!doctype html><html><head><meta charset="utf-8">
<style>
  html,body{margin:0;overflow:hidden}
  body.bg{background:radial-gradient(circle at 50% 42%, #2556e6 0%, #163196 38%, #0b1a55 70%, #060d2b 100%)}
  body.clear{background:transparent}
</style>
<script type="importmap">{"imports":{"three":"/three/build/three.module.js","three/addons/":"/three/examples/jsm/"}}</script>
</head><body class="bg"><script type="module">
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
const S = ${SIZE};
const r = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
r.setPixelRatio(2);
r.setSize(S, S);
r.setClearColor(0x000000, 0);
r.toneMapping = THREE.ACESFilmicToneMapping;
r.toneMappingExposure = 0.9;
r.outputColorSpace = THREE.SRGBColorSpace;
r.shadowMap.enabled = true;
document.body.appendChild(r.domElement);
const scene = new THREE.Scene();
scene.environment = new THREE.PMREMGenerator(r).fromScene(new RoomEnvironment(), 0.04).texture;
scene.environmentIntensity = 0.6;

// Materials: glossy painted golden yellow, deep matte navy inside, cream light.
const yellow = new THREE.MeshPhysicalMaterial({ color: 0xffb400, roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.08 });
const navyIn = new THREE.MeshStandardMaterial({ color: 0x0f2168, roughness: 0.85 });
const navyKey = new THREE.MeshPhysicalMaterial({ color: 0x0b1430, roughness: 0.4, clearcoat: 0.6 });

const box = new THREE.Group();
scene.add(box);
const W = 2, H = 1.7, T = 0.14, RC = 0.12, BV = 0.035;
/** A rounded square in the xz plane (as a 2D shape in x,y). */
const rsq = (s, rad) => {
  const h = s / 2, p = new THREE.Shape();
  p.moveTo(-h + rad, -h); p.lineTo(h - rad, -h); p.quadraticCurveTo(h, -h, h, -h + rad);
  p.lineTo(h, h - rad); p.quadraticCurveTo(h, h, h - rad, h); p.lineTo(-h + rad, h);
  p.quadraticCurveTo(-h, h, -h, h - rad); p.lineTo(-h, -h + rad); p.quadraticCurveTo(-h, -h, -h + rad, -h);
  return p;
};
const ext = (shape, depth) => {
  const g = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: true, bevelThickness: BV, bevelSize: BV, bevelSegments: 4, curveSegments: 10 });
  g.rotateX(-Math.PI / 2); // extrude upwards (+y)
  return g;
};
// Shell: one seamless hollow piece (rounded square ring, extruded up), and a floor slab.
const ring = rsq(W, RC);
const hole = new THREE.Path();
const hi = W / 2 - T;
hole.moveTo(-hi, -hi); hole.lineTo(-hi, hi); hole.lineTo(hi, hi); hole.lineTo(hi, -hi); hole.lineTo(-hi, -hi);
ring.holes.push(hole);
const shell = new THREE.Mesh(ext(ring, H - 2 * BV), yellow);
shell.position.y = BV;
const floor = new THREE.Mesh(ext(rsq(W, RC), T), yellow);
floor.position.y = BV;
for (const m of [shell, floor]) { m.castShadow = m.receiveShadow = true; box.add(m); }
// Navy lining inside.
const lin = (w, h, x, y, z, rx, ry) => {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), navyIn);
  m.position.set(x, y, z);
  m.rotation.set(rx, ry, 0);
  m.receiveShadow = true;
  box.add(m);
};
const iw = 2 * (hi - BV) - 0.004, y0 = T + 2 * BV, ih = H - y0 + 0.02, e = BV + 0.006;
lin(iw, ih, 0, y0 + ih / 2, hi - e, 0, Math.PI);
lin(iw, ih, 0, y0 + ih / 2, -hi + e, 0, 0);
lin(iw, ih, -hi + e, y0 + ih / 2, 0, 0, Math.PI / 2);
lin(iw, ih, hi - e, y0 + ih / 2, 0, 0, -Math.PI / 2);
lin(iw, iw, 0, y0 + e, 0, -Math.PI / 2, 0);

// Keyhole on the front wall (+z), set into the surface.
const kh = new THREE.Shape();
kh.absarc(0, 0.16, 0.17, 0, Math.PI * 2, false);
const kt = new THREE.Shape();
kt.moveTo(-0.08, 0.08); kt.lineTo(0.08, 0.08); kt.lineTo(0.15, -0.36); kt.lineTo(-0.15, -0.36); kt.closePath();
for (const sh of [kh, kt]) {
  const m = new THREE.Mesh(new THREE.ExtrudeGeometry(sh, { depth: 0.012, bevelEnabled: true, bevelThickness: 0.008, bevelSize: 0.008, bevelSegments: 2 }), navyKey);
  m.position.set(0, H * 0.5, W / 2 + BV + 0.002);
  box.add(m);
}

// Lid: one rounded slab, hinged on the left (-x) top edge, swung open past upright.
const hinge = new THREE.Group();
hinge.position.set(-W / 2 - BV, H + BV, 0);
box.add(hinge);
const lid = new THREE.Mesh(ext(rsq(W, RC), T - 2 * BV), yellow);
lid.position.set(W / 2 + BV, BV, 0);
lid.castShadow = true;
hinge.add(lid);
const under = new THREE.Mesh(new THREE.PlaneGeometry(W - 0.3, W - 0.3), navyIn);
under.rotation.x = Math.PI / 2;
under.position.set(W / 2 + BV, -0.004, 0);
hinge.add(under);
hinge.rotation.z = 1.95;

// View: the corner toward the camera, keyhole wall on the left, from a little above.
box.rotation.y = -Math.PI / 4;
box.position.set(0.28, -1.15, 0);

// Light from inside: a warm point light in the box and three soft beams fanning up towards the viewer.
const glowLight = new THREE.PointLight(0xfff0c0, 7, 4, 1.6);
glowLight.position.set(0, H * 0.6, 0);
box.add(glowLight);
const fade = (() => {
  const c = document.createElement("canvas");
  c.width = 4; c.height = 256;
  const g = c.getContext("2d");
  const gr = g.createLinearGradient(0, 0, 0, 256);
  gr.addColorStop(0, "#000");
  gr.addColorStop(0.45, "#8a8a8a");
  gr.addColorStop(1, "#ffffff");
  g.fillStyle = gr;
  g.fillRect(0, 0, 4, 256);
  return new THREE.CanvasTexture(c);
})();
for (const [a, len, w] of [[-0.5, 1.65, 0.13], [0.0, 2.05, 0.17], [0.52, 1.65, 0.13]]) {
  const geo = new THREE.CylinderGeometry(w, w * 0.3, len, 32, 1, true);
  geo.translate(0, len / 2, 0);
  const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: 0xfff4cc, alphaMap: fade, transparent: true, depthWrite: false, side: THREE.DoubleSide }));
  m.position.set(box.position.x, box.position.y + H * 0.55, 0);
  m.rotation.set(0, 0, -a);
  m.renderOrder = 2;
  scene.add(m);
}
const cam = new THREE.PerspectiveCamera(27, 1, 0.1, 100);
cam.position.set(0, 4.3, 11.8);
cam.lookAt(0, 0.55, 0);

const key = new THREE.DirectionalLight(0xffffff, 2.6);
key.position.set(-4, 7, 5);
key.castShadow = true;
key.shadow.mapSize.set(2048, 2048);
key.shadow.bias = -0.0004;
scene.add(key);
const rim = new THREE.DirectionalLight(0x8fb0ff, 2.2);
rim.position.set(5, 3, -4);
scene.add(rim);
scene.add(new THREE.HemisphereLight(0xffffff, 0x1b2a6b, 0.5));

// Keep the beams after the box in draw order (transparent).
r.render(scene, cam);
window.__done = true;
</script></body></html>`;

const server = http.createServer((req, res) => {
  const url = decodeURIComponent(req.url.split("?")[0]);
  if (url === "/") return res.writeHead(200, { "content-type": "text/html" }).end(PAGE);
  const f = url.startsWith("/three/") ? path.join(THREE_DIR, url.slice(7)) : null;
  if (!f || !fs.existsSync(f)) return res.writeHead(404).end();
  res.writeHead(200, { "content-type": "text/javascript" }).end(fs.readFileSync(f));
});
await new Promise((ok) => server.listen(0, "127.0.0.1", ok));
const browser = await puppeteer.launch({
  executablePath: process.env.CHROME ?? "C:/Program Files/Google/Chrome/Application/chrome.exe",
  headless: true,
  args: ["--no-sandbox", "--ignore-gpu-blocklist", "--enable-gpu-rasterization"],
});
try {
  const p = await browser.newPage();
  p.on("pageerror", (e) => console.log("pageerror:", e.message));
  await p.setViewport({ width: SIZE, height: SIZE, deviceScaleFactor: 2 });
  await p.goto(`http://127.0.0.1:${server.address().port}/`);
  await p.waitForFunction(() => window.__done, { timeout: 60000 });
  await p.screenshot({ path: path.join(OUT, "logo.png") });
  await p.evaluate(() => (document.body.className = "clear"));
  await p.screenshot({ path: path.join(OUT, "mark.png"), omitBackground: true });
  console.log(`logo.png + mark.png → ${OUT}`);
} finally {
  await browser.close();
  server.close();
}
