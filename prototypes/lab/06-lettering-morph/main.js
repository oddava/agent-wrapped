// 06 Liquid lettering morph — canvas-drawn type and shapes → CPU signed distance fields (shared/sdf.js)
// → one RGBA16F texture → OGL fragment shader that blends fields with a "liquid" bulge, renders flat
// ink with letterpress edge grain and riso-style misregistration that slips on the kick.
import { Renderer, Program, Mesh, Triangle, Texture } from 'ogl';
import { lab, C } from '../shared/lab.js';
import { groove } from '../shared/synth.js';
import { sdfFromDrawing, pack4 } from '../shared/sdf.js';
import { E, seg, wobble, noise, lerp } from '../shared/motion.js';

const TW = 1280, TH = 800;
const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255);
const LOOK = [
  { bg: C.lemon, ink: C.ink, mis: C.cobalt },
  { bg: C.night, ink: C.lemon, mis: C.pink },
  { bg: C.pink, ink: C.night, mis: C.tomato },
  { bg: C.cobalt, ink: C.paper, mis: C.tomato },
];

const frag = /* glsl */ `#version 300 es
precision highp float;
uniform sampler2D tSdf;
uniform vec4 wA, wB;
uniform float uMix, uBulge, uLand, uTexPerPx, uSeed;
uniform vec2 uRes, uMis;
uniform vec3 uBg, uInk, uMisInk;
in vec2 vUv;
out vec4 fragColor;
float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
vec2 toTex(vec2 frag) {
  vec2 uv = frag / uRes - 0.5;
  float a = uRes.x / uRes.y, ta = ${TW / TH};
  if (a > ta) uv.x *= a / ta; else uv.y *= ta / a;
  return uv + 0.5;
}
float field(vec2 frag) {
  vec2 uv = toTex(frag);
  if (any(lessThan(uv, vec2(0.0))) || any(greaterThan(uv, vec2(1.0)))) return 1e3;
  vec4 s = texture(tSdf, uv);
  // directional morph: the left of the frame transforms first, sweeping right
  float m = clamp((uMix - uv.x * 0.45) / 0.55, 0.0, 1.0);
  m = m * m * (3.0 - 2.0 * m);
  return mix(dot(s, wA), dot(s, wB), m) - uBulge * sin(3.14159 * m) - uLand;
}
float ink(vec2 frag) {
  float d = field(frag) / uTexPerPx;                     // distance in screen px
  d += (hash(floor(frag * 0.5) + uSeed) - 0.5) * 1.1;    // letterpress edge roughness
  return clamp(0.5 - d, 0.0, 1.0);
}
void main() {
  vec2 p = gl_FragCoord.xy;
  float a2 = ink(p - uMis);
  float a1 = ink(p);
  vec3 c = mix(uBg, uMisInk, a2);
  c = mix(c, uInk, a1);
  c *= 1.0 - 0.045 * hash(p + uSeed * 3.1);              // paper grain, boils at 12 fps
  fragColor = vec4(c, 1.0);
}`;
const vert = /* glsl */ `#version 300 es
in vec2 position; in vec2 uv; out vec2 vUv;
void main() { vUv = uv; gl_Position = vec4(position, 0.0, 1.0); }`;

const events = [
  ...groove(4, { drop: [15] }),
  ...[3, 7, 11, 15].flatMap(b => [{ beat: b - 0.2, type: 'riser', beats: 1.2, gain: 0.45 }, { beat: b + 1, type: 'stab', notes: [[65, 68, 72], [61, 65, 68], [63, 67, 70], [68, 72, 75]][((b + 1) / 4) % 4], gain: 0.9 }]),
  { beat: 0, type: 'impact', gain: 0.5 },
];

lab({
  id: '06', title: 'Liquid lettering morph', tool: 'OGL 1.0.11 · CPU SDF (EDT) from canvas type · RGBA16F', bars: 4, events,
  holds: [1.0, 3.0, 5.0, 7.0],
  mount(stage, { size, onResize }) {
    const renderer = new Renderer({ dpr: size.dpr, webgl: 2, alpha: false, antialias: false });
    const gl = renderer.gl;
    gl.canvas.className = 'lab-canvas';
    stage.appendChild(gl.canvas);
    const fit = () => renderer.setSize(size.w, size.h);
    fit(); onResize(fit);

    const t0 = performance.now();
    const font = (ctx, px, stretch = 'normal') => { ctx.font = `900 ${px}px Anybody`; ctx.fontStretch = stretch; ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic'; };
    const fields = [
      sdfFromDrawing((ctx, w, h) => { font(ctx, 760); ctx.fillText('9', w / 2, h / 2 + 270); }, TW, TH),
      sdfFromDrawing((ctx, w, h) => {
        ctx.beginPath(); ctx.arc(w / 2, h / 2, 290, 0, Math.PI * 2); ctx.fill();
        ctx.globalCompositeOperation = 'destination-out';
        ctx.beginPath(); ctx.arc(w / 2 + 120, h / 2 - 80, 250, 0, Math.PI * 2); ctx.fill();
      }, TW, TH),
      sdfFromDrawing((ctx, w, h) => { font(ctx, 360, 'semi-condensed'); ctx.letterSpacing = '-12px'; ctx.fillText('23:39', w / 2, h / 2 + 128); }, TW, TH),
      sdfFromDrawing((ctx, w, h) => { font(ctx, 350, 'semi-condensed'); ctx.letterSpacing = '-14px'; ctx.fillText('1,397', w / 2, h / 2 + 124); }, TW, TH),
    ];
    const sdfMs = performance.now() - t0;
    console.info(`SDF bake: ${sdfMs.toFixed(0)} ms for 4 × ${TW}×${TH}`);
    window.__sdfBakeMs = sdfMs;

    const texture = new Texture(gl, {
      image: pack4(fields, TW, TH), width: TW, height: TH, type: gl.FLOAT, format: gl.RGBA, internalFormat: gl.RGBA16F,
      generateMipmaps: false, minFilter: gl.LINEAR, magFilter: gl.LINEAR, flipY: false,
    });
    const W4 = i => [0, 1, 2, 3].map(k => (k === i ? 1 : 0));
    const program = new Program(gl, {
      vertex: vert, fragment: frag,
      uniforms: {
        tSdf: { value: texture }, wA: { value: W4(0) }, wB: { value: W4(1) }, uMix: { value: 0 }, uBulge: { value: 0 }, uLand: { value: 0 },
        uTexPerPx: { value: 1 }, uSeed: { value: 0 }, uRes: { value: [1, 1] }, uMis: { value: [0, 0] },
        uBg: { value: hex(C.lemon) }, uInk: { value: hex(C.ink) }, uMisInk: { value: hex(C.cobalt) },
      },
    });
    const mesh = new Mesh(gl, { geometry: new Triangle(gl), program });

    return {
      update(t) {
        const u = program.uniforms;
        const bar = Math.floor(t / 2), local = t - bar * 2, next = (bar + 1) % 4;
        // hold, then morph on beat 4 so the new shape lands exactly on the downbeat
        const m = E.inOutQuart(seg(local, 1.3, 2.0));
        u.wA.value = W4(bar); u.wB.value = W4(next); u.uMix.value = m;
        // liquid bulge mid-morph + a jelly wobble after landing (in texels)
        const land = wobble(local, { freq: 3.2, decay: 6 }) * 14;
        u.uBulge.value = 30; u.uLand.value = land;
        // colours cut on the landing downbeat (a hit), never lerp: flat ink stays flat
        const look = LOOK[bar];
        u.uInk.value = hex(look.ink); u.uMisInk.value = hex(look.mis); u.uBg.value = hex(look.bg);
        // registration slips on every kick, then drifts back toward a resting offset
        const beatT = (t % 0.5);
        const k = Math.floor(t / 0.5);
        const slip = Math.exp(-beatT * 10);
        const px = size.dpr;
        u.uMis.value = [(7 + noise(k * 1.7) * 16 * slip) * px, (-5 + noise(k * 2.9 + 4) * 12 * slip) * px];
        u.uRes.value = [gl.canvas.width, gl.canvas.height];
        const a = size.w / size.h, ta = TW / TH;
        u.uTexPerPx.value = (a > ta ? TH / gl.canvas.height : TW / gl.canvas.width);
        u.uSeed.value = Math.floor(t * 12) * 0.137;
        renderer.render({ scene: mesh });
      },
    };
  },
});
