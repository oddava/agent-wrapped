// Route B — CO-OP: cel-shaded 3D display type (three.js MeshToonMaterial + OutlineEffect)
import * as THREE from 'three';
import { TTFLoader } from 'three/addons/loaders/TTFLoader.js';
import { Font } from 'three/addons/loaders/FontLoader.js';
import { TextGeometry } from 'three/addons/geometries/TextGeometry.js';
import { OutlineEffect } from 'three/addons/effects/OutlineEffect.js';

const P = window.__P, F = window.__F, V = window.__V, W = window.__W, H = window.__H;
await Promise.all(['100px Dela', '100px Bungee'].map(f => document.fonts.load(f)));

const ttf = await new Promise((res, rej) => new TTFLoader().load('../../../production/round2/art/fonts/DelaGothicOne-LatinSubset.ttf', res, undefined, rej));
const font = new Font(ttf);

const canvas = document.getElementById('gl');
const glc = document.createElement('canvas');
const renderer = new THREE.WebGLRenderer({ canvas: glc, antialias: true, alpha: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(2);
renderer.setSize(W, H);
renderer.setClearColor(0x000000, 0);
const outline = new OutlineEffect(renderer, { defaultThickness: 0.0035, defaultColor: [0.055, 0.055, 0.063], defaultAlpha: 1 });

// three-step cel ramp: deep shadow / shadow / lit
function ramp(steps) {
  const d = new Uint8Array(steps.length * 4);
  steps.forEach((v, i) => d.set([v, v, v, 255], i * 4));
  const t = new THREE.DataTexture(d, steps.length, 1); t.needsUpdate = true;
  t.minFilter = t.magFilter = THREE.NearestFilter; return t;
}
const RAMP = ramp([110, 200, 255]);
const toon = (hex, extra = {}) => new THREE.MeshToonMaterial({ color: new THREE.Color(hex), gradientMap: RAMP, ...extra });

function word(str, { size = 1, depth = 0.5, face, side, bevel = 0.03, letterSpacing = 0 }) {
  const g = new THREE.Group();
  let x = 0;
  const meshes = [];
  for (const ch of str) {
    const geo = new TextGeometry(ch, { font, size, depth, curveSegments: 10, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel * 0.7, bevelSegments: 2 });
    geo.computeBoundingBox();
    const bb = geo.boundingBox;
    const m = new THREE.Mesh(geo, [toon(face), toon(side)]);
    geo.translate(-bb.min.x, 0, -depth / 2);
    m.position.x = x;
    x += (bb.max.x - bb.min.x) + letterSpacing * size;
    g.add(m); meshes.push(m);
  }
  meshes.forEach(m => (m.position.x -= x / 2));
  g.userData.meshes = meshes;
  return g;
}

function stripeTexture(a, b, n = 10) {
  const c = document.createElement('canvas'); c.width = c.height = 512;
  const x = c.getContext('2d'); x.fillStyle = a; x.fillRect(0, 0, 512, 512); x.fillStyle = b;
  for (let i = -n; i < n * 2; i++) { x.beginPath(); const w = 512 / n; x.moveTo(i * w, 0); x.lineTo(i * w + w / 2, 0); x.lineTo(i * w + w / 2 - 512, 512); x.lineTo(i * w - 512, 512); x.fill(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}

const scene = new THREE.Scene();
scene.add(new THREE.AmbientLight(0xffffff, 0.9));
const key = new THREE.DirectionalLight(0xffffff, 2.4); key.position.set(-3, 5, 6); scene.add(key);
const cam = new THREE.PerspectiveCamera(32, W / H, 0.1, 100);

if (F === 'open') {
  // the year jammed between two hydraulic walls; low hero angle
  const digits = word('2026', { size: 2.2, depth: 1.1, face: P.yel, side: '#F28C00', letterSpacing: -0.06 });
  const rots = [[0.08, 0.30, -0.16], [-0.10, -0.06, 0.12], [0.06, 0.10, -0.10], [-0.04, -0.12, 0.16]];
  digits.userData.meshes.forEach((m, i) => { m.rotation.set(...rots[i]); m.scale.x = 0.80; m.position.x *= 0.80; m.position.y += [0.05, -0.12, 0.1, -0.05][i]; m.position.z += [0.2, -0.3, 0.25, 0.5][i]; });
  digits.position.set(0, -1.0, 0);
  scene.add(digits);
  const hz = stripeTexture('#FFD21F', '#0E0E10', 6);
  for (const sgn of [-1, 1]) {
    const box = new THREE.Mesh(new THREE.BoxGeometry(4, 9, 3.5), [toon('#ffffff'), toon('#ffffff'), toon('#FFD21F', { map: hz }), toon('#FFD21F', { map: hz }), toon('#FFD21F', { map: hz }), toon('#FFD21F', { map: hz })]);
    box.material.forEach(m => { if (!m.map) m.color.set('#C9C9C9'); });
    box.position.set(sgn * 5.55, 0, -0.2);
    box.rotation.y = sgn * -0.18;
    box.rotation.z = sgn * 0.05;
    scene.add(box);
    const plate = new THREE.Mesh(new THREE.BoxGeometry(0.32, 9, 3.8), toon('#ffffff'));
    plate.position.set(sgn * 3.5, 0, -0.1); plate.rotation.copy(box.rotation); scene.add(plate);
  }
  cam.position.set(0.3, -2.9, 10.5); cam.lookAt(0, -0.4, 0);
} else if (F === 'reveal') {
  const n = word('994', { size: V ? 2.0 : 3.0, depth: 1.3, face: P.red, side: '#8E0A00', letterSpacing: -0.04 });
  if (!V) {
    n.position.set(0.55, -1.5, 0); n.rotation.set(0.10, -0.26, 0.03);
    const a = word('≈', { size: 1.5, depth: 0.7, face: '#ffffff', side: '#B7B7C2' }); a.position.set(-4.1, 0.25, 0.8); a.rotation.set(0.15, 0.4, 0.08); scene.add(a);
    cam.position.set(-1.0, -3.4, 11.0); cam.lookAt(0.2, -0.2, 0);
  } else {
    n.scale.setScalar(1); n.position.set(0, -0.4, 0); n.rotation.set(0.1, -0.35, 0.02);
    // stack: 99 over 4
    const m = n.userData.meshes; m[0].position.set(-1.65, 1.35, 0); m[1].position.set(0.15, 1.35, 0); m[2].position.set(-0.8, -1.25, 0.2);
    const a = word('≈', { size: 1.1, depth: 0.6, face: '#ffffff', side: '#B7B7C2' }); a.position.set(-1.6, 4.1, 0.5); a.rotation.set(0.15, 0.4, 0.08); scene.add(a);
    cam.fov = 40; cam.updateProjectionMatrix();
    cam.position.set(-0.8, -2.6, 12.0); cam.lookAt(0, 0.6, 0);
  }
  scene.add(n);
} else {
  const n = word('03:58', { size: 1.85, depth: 1.0, face: P.yel, side: '#C46A00', letterSpacing: -0.02 });
  n.position.set(-0.5, -0.55, 0); n.rotation.set(0.12, 0.28, -0.04);
  scene.add(n);
  cam.position.set(1.0, -2.2, 12.5); cam.lookAt(-0.2, 0.2, 0);
}
cam.aspect = W / H; cam.updateProjectionMatrix();

window.__draw('bg');
// keyline pass: render colour, then a flat silhouette; dilate silhouette into a thick ink keyline (sticker/key-art edge)
const DPR = 2;
const colour = document.createElement('canvas'); colour.width = W * DPR; colour.height = H * DPR;
renderer.render(scene, cam); colour.getContext('2d').drawImage(glc, 0, 0);
const sil = document.createElement('canvas'); sil.width = W * DPR; sil.height = H * DPR;
scene.overrideMaterial = new THREE.MeshBasicMaterial({ color: 0x0e0e10 });
renderer.render(scene, cam); sil.getContext('2d').drawImage(glc, 0, 0);
scene.overrideMaterial = null;
// inner contour lines: slight outline-effect pass on top at low thickness, clean enough for creases
const inner = document.createElement('canvas'); inner.width = W * DPR; inner.height = H * DPR;
outline.render(scene, cam); inner.getContext('2d').drawImage(glc, 0, 0);
canvas.width = W * DPR; canvas.height = H * DPR; canvas.style.width = W + 'px'; canvas.style.height = H + 'px';
const cx = canvas.getContext('2d');
const R = 9 * DPR;
// drop: hard offset shadow in ink
for (let a = 0; a < Math.PI * 2; a += Math.PI / 24) cx.drawImage(sil, Math.cos(a) * R + 10 * DPR, Math.sin(a) * R + 12 * DPR);
for (let a = 0; a < Math.PI * 2; a += Math.PI / 24) cx.drawImage(sil, Math.cos(a) * R, Math.sin(a) * R);
cx.drawImage(inner, 0, 0);
window.__draw('fg');
window.__ready = true;
