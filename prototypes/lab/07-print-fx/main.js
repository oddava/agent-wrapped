// 07 Print effects — two-ink riso "styleframes" (canvas-drawn separations: R = pink ink, G = blue ink)
// rendered by an OGL shader as rotated-screen halftones with multiply overprint, paper grain and
// misregistration; three print transitions: halftone flood, ink-smear (fake pixel sort), ordered dither.
import { Renderer, Program, Mesh, Triangle, Texture } from 'ogl';
import { lab, C } from '../shared/lab.js';
import { groove } from '../shared/synth.js';
import { E, seg, noise } from '../shared/motion.js';

const FW = 1600, FH = 1000;
const frag = /* glsl */ `#version 300 es
precision highp float;
uniform sampler2D tA, tB;
uniform float uP, uMode, uCell, uPulse, uSeed;
uniform vec2 uRes, uMis;
in vec2 vUv; out vec4 o;
const vec3 PAPER = vec3(0.953, 0.933, 0.890);
const vec3 PINK = vec3(1.0, 0.36, 0.66);   // fluorescent pink
const vec3 BLUE = vec3(0.0, 0.47, 0.80);   // riso medium blue
float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
vec2 toUv(vec2 f) { vec2 uv = f / uRes - 0.5; float a = uRes.x / uRes.y, fa = ${FW / FH};
  if (a > fa) uv.y *= fa / a; else uv.x *= a / fa; return uv + 0.5; }
float bayer(vec2 p) { // 8x8 ordered dither threshold
  ivec2 i = ivec2(mod(p, 8.0)); int m[64] = int[64](0,32,8,40,2,34,10,42,48,16,56,24,50,18,58,26,12,44,4,36,14,46,6,38,60,28,52,20,62,30,54,22,3,35,11,43,1,33,9,41,51,19,59,27,49,17,57,25,15,47,7,39,13,45,5,37,63,31,55,23,61,29,53,21);
  return (float(m[i.y * 8 + i.x]) + 0.5) / 64.0; }
// tone of one ink at uv for the current transition
float tone(vec2 uv, int ch, int src) {
  float a = texture(tA, uv)[ch], b = texture(tB, uv)[ch];
  float p = uP;
  if (uMode > 1.5) return src == 1 ? b : a;
  if (uMode < 0.5) {            // HALFTONE FLOOD: dots of A swell to solid ink, then B's dots shrink out of it
    float d = length((uv - 0.5) * vec2(1.6, 1.0));
    float q = clamp(p * 1.6 - d * 0.6, 0.0, 1.0);
    return q < 0.5 ? mix(a, 1.0, smoothstep(0.0, 0.5, q)) : mix(1.0, b, smoothstep(0.5, 1.0, q));
  } else if (uMode < 1.5) {     // INK SMEAR: columns drip downward by a per-column amount (fake pixel sort)
    float col = floor(uv.x * 220.0);
    float k = 0.25 + 0.75 * hash(vec2(col, 7.0));
    float s1 = smoothstep(0.0, 0.6, p) * k * 1.3, s2 = (1.0 - smoothstep(0.4, 1.0, p)) * k * 1.3;
    float va = 0.0; for (int i = 0; i < 6; i++) va = max(va, texture(tA, uv + vec2(0.0, s1 * float(i) / 5.0))[ch]);
    float vb = 0.0; for (int i = 0; i < 6; i++) vb = max(vb, texture(tB, uv - vec2(0.0, s2 * float(i) / 5.0))[ch]);
    float edge = 1.0 - uv.y;
    return mix(va, vb, step(edge, p * 1.2 - k * 0.2));
  }
  return a;                      // dither handled in main
}
float dots(vec2 f, float ang, int ch, vec2 off, int src) {
  float c = cos(ang), s = sin(ang); mat2 R = mat2(c, -s, s, c);
  vec2 q = R * (f + off);
  vec2 cell = (floor(q / uCell) + 0.5) * uCell;
  vec2 center = transpose(R) * cell - off;
  float t = clamp(tone(toUv(center), ch, src) * (1.0 + uPulse), 0.0, 1.0);
  float r = uCell * 0.72 * sqrt(t);
  float d = length(q - cell) + (hash(floor(f * 0.5) + uSeed) - 0.5) * 0.9;
  return clamp(r - d + 0.5, 0.0, 1.0);
}
void main() {
  vec2 f = gl_FragCoord.xy;
  // ORDERED DITHER DISSOLVE: chunky 6px cells switch source by an 8x8 Bayer threshold
  int src = (uMode > 1.5 && bayer(floor(f / 6.0)) < uP) ? 1 : 0;
  float pk = dots(f, 0.2618, 0, uMis, src), bl = dots(f, 1.309, 1, vec2(0.0), src);
  vec3 col = PAPER;
  col *= mix(vec3(1.0), PINK, pk * 0.95);  // multiply overprint: pink x blue = riso purple
  col *= mix(vec3(1.0), BLUE, bl * 0.95);
  col *= 1.0 - 0.06 * hash(f + uSeed * 3.7);
  float fibre = hash(floor(f / vec2(3.0, 1.0)) + 2.0) * hash(floor(f / vec2(1.0, 7.0)) + 5.0);
  col *= 1.0 - 0.05 * fibre;
  o = vec4(col, 1.0);
}`;
const vert = /* glsl */ `#version 300 es
in vec2 position; in vec2 uv; out vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position, 0.0, 1.0); }`;

// --- styleframes as two-ink separations (red channel = pink ink, green channel = blue ink)
function frame(draw) {
  const c = document.createElement('canvas'); c.width = FW; c.height = FH;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#000'; ctx.fillRect(0, 0, FW, FH);
  ctx.globalCompositeOperation = 'lighter';
  const ink = (which, a = 1) => (which === 'pink' ? `rgba(255,0,0,${a})` : `rgba(0,255,0,${a})`);
  const type = (px, stretch = 'normal') => { ctx.font = `900 ${px}px Anybody`; ctx.fontStretch = stretch; ctx.textBaseline = 'alphabetic'; };
  draw(ctx, ink, type);
  return c;
}
const makeFrames = () => [
  frame((ctx, ink, type) => { // A: sunrise poster
    const g = ctx.createRadialGradient(1060, 420, 40, 1060, 420, 520);
    g.addColorStop(0, ink('pink', 1)); g.addColorStop(0.55, ink('pink', 0.75)); g.addColorStop(1, ink('pink', 0.08));
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(1060, 420, 520, 0, Math.PI * 2); ctx.fill();
    const sky = ctx.createLinearGradient(0, 0, 0, FH); sky.addColorStop(0, ink('blue', 0.35)); sky.addColorStop(1, ink('blue', 0));
    ctx.fillStyle = sky; ctx.fillRect(0, 0, FW, FH);
    type(560); ctx.fillStyle = ink('blue'); ctx.letterSpacing = '-30px'; ctx.fillText('994', 90, 760);
    type(130, 'expanded'); ctx.letterSpacing = '0px'; ctx.fillStyle = ink('pink'); ctx.fillText('HOURS', 110, 905);
    ctx.fillStyle = ink('blue'); type(110); ctx.fillText('≈', 60, 260);
  }),
  frame((ctx, ink, type) => { // B: night
    // knock-out: the moon is printed in pink only; the blue sky plate has a crescent-shaped hole
    const layer = () => { const c = document.createElement('canvas'); c.width = FW; c.height = FH; return [c, c.getContext('2d')]; };
    const [cres, c2] = layer();
    c2.fillStyle = ink('pink'); c2.beginPath(); c2.arc(1180, 330, 210, 0, Math.PI * 2); c2.fill();
    c2.globalCompositeOperation = 'destination-out'; c2.beginPath(); c2.arc(1270, 270, 185, 0, Math.PI * 2); c2.fill();
    const [plate, p2] = layer();
    const sky = p2.createLinearGradient(0, 0, 0, FH); sky.addColorStop(0, ink('blue', 1)); sky.addColorStop(1, ink('blue', 0.25));
    p2.fillStyle = sky; p2.fillRect(0, 0, FW, FH);
    p2.globalCompositeOperation = 'destination-out'; p2.drawImage(cres, 0, 0);
    ctx.drawImage(plate, 0, 0); ctx.drawImage(cres, 0, 0);
    type(330, 'semi-condensed'); ctx.letterSpacing = '-10px'; ctx.fillStyle = ink('pink'); ctx.fillText('23:39', 80, 880);
    type(64, 'expanded'); ctx.letterSpacing = '0px'; ctx.fillStyle = ink('pink', 0.9); ctx.fillText('PEAK HOUR', 92, 560);
  }),
  frame((ctx, ink, type) => { // C: the orchestra of nine
    for (let i = 0; i < 9; i++) {
      const x = 860 + (i % 3) * 230, y = 210 + Math.floor(i / 3) * 230;
      ctx.fillStyle = ink('pink', 0.4 + (i / 8) * 0.6); ctx.beginPath(); ctx.arc(x, y, 95, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = ink('blue'); ctx.lineWidth = 16; ctx.beginPath(); ctx.arc(x + 14, y + 10, 95, 0, Math.PI * 2); ctx.stroke();
    }
    type(700); ctx.fillStyle = ink('blue'); ctx.fillText('9', 90, 800);
    type(70, 'expanded'); ctx.fillStyle = ink('pink'); ctx.fillText('AGENTS AT ONCE', 96, 900);
  }),
];

const events = [
  ...groove(4, { drop: [7] }),
  { beat: 0, type: 'impact', gain: 0.5 }, { beat: 3, type: 'riser', beats: 2, gain: 0.5 },
  { beat: 6, type: 'stab', notes: [61, 65, 68, 72] }, { beat: 8, type: 'stab', notes: [61, 65, 68, 72], gain: 0.8 },
  { beat: 10, type: 'riser', beats: 2, gain: 0.5 }, { beat: 12, type: 'impact', gain: 0.6 },
  { beat: 14, type: 'snap' }, { beat: 14.5, type: 'snap' }, { beat: 15, type: 'snap' }, { beat: 15.5, type: 'snap' },
];

lab({
  id: '07', title: 'Print effects', tool: 'OGL 1.0.11 shader · riso two-ink halftone · multiply overprint · 3 print transitions', bars: 4, events,
  holds: [1.0, 3.6, 5.8, 7.0],
  mount(stage, { size, onResize }) {
    const renderer = new Renderer({ dpr: size.dpr, webgl: 2, alpha: false, antialias: false });
    const gl = renderer.gl; gl.canvas.className = 'lab-canvas'; stage.appendChild(gl.canvas);
    const fit = () => renderer.setSize(size.w, size.h); fit(); onResize(fit);
    const frames = makeFrames(); // after document.fonts.ready, or canvas falls back to a serif
    const tex = frames.map(c => new Texture(gl, { image: c, generateMipmaps: false, minFilter: gl.LINEAR, flipY: true }));
    const program = new Program(gl, {
      vertex: vert, fragment: frag,
      uniforms: { tA: { value: tex[0] }, tB: { value: tex[1] }, uP: { value: 0 }, uMode: { value: 0 }, uCell: { value: 9 }, uPulse: { value: 0 }, uSeed: { value: 0 }, uRes: { value: [1, 1] }, uMis: { value: [0, 0] } },
    });
    const mesh = new Mesh(gl, { geometry: new Triangle(gl), program });
    // Timeline: A hold → halftone flood → B → ink smear → C → dither → A
    const plan = [
      { at: 1.35, len: 0.9, a: 0, b: 1, mode: 0 },
      { at: 3.4, len: 1.1, a: 1, b: 2, mode: 1 },
      { at: 6.8, len: 1.2, a: 2, b: 0, mode: 2 },
    ];
    return {
      update(t) {
        const u = program.uniforms;
        let a = 0, b = 0, p = 0, mode = 0;
        if (t < plan[0].at) { a = 0; b = 0; }
        for (const s of plan) if (t >= s.at) { a = s.a; b = s.b; mode = s.mode; p = s.mode === 2 ? E.inOutCubic(seg(t, s.at, s.at + s.len)) : E.inOutQuart(seg(t, s.at, s.at + s.len)); }
        if (p >= 1) { a = b; p = 0; mode = 0; }
        u.tA.value = tex[a]; u.tB.value = tex[b]; u.uP.value = p; u.uMode.value = mode;
        const bt = t % 0.5, k = Math.floor(t / 0.5);
        u.uPulse.value = 0.22 * Math.exp(-bt * 9);            // ink density breathes on the kick
        const slip = Math.exp(-bt * 8) * size.dpr;            // registration slips on the kick
        u.uMis.value = [3 * size.dpr + noise(k * 1.3) * 9 * slip, -2 * size.dpr + noise(k * 2.1 + 3) * 7 * slip];
        u.uCell.value = Math.max(6, Math.round(Math.min(size.w, size.h) / 95)) * size.dpr;
        u.uRes.value = [gl.canvas.width, gl.canvas.height];
        u.uSeed.value = Math.floor(t * 12) * 0.173;
        renderer.render({ scene: mesh });
      },
    };
  },
});
