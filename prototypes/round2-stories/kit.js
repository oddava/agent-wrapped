// Shared drawing grammar for the slides, lifted from the proof's scene.js (prototypes/round2-proof, frozen) so the
// art stays identical: CSP-safe SVG text (classes + attributes, never style=""), misregistered plates, landings,
// hops and the beat-pulsed cell pattern. Times here are a slide's LOCAL clock τ (0 = the slide's entry hit).
import { INK, PAPER, INKS } from '/prototypes/round2-characters/kit.js';
import { clamp, E, spring, noise } from '/prototypes/lab/shared/motion.js';

export { clamp, E, spring, noise, INK, PAPER, INKS };
export const lerp = (a, b, p) => a + (b - a) * p;
export const seg = (t, a, b, e = E.inOutCubic) => e(clamp((t - a) / (b - a)));
export const sp = (t, a, o = {}) => (t < a ? 0 : spring(t - a, o));
export const B = (n) => n / 3; // beat n at 180 BPM
export const F = 1 / 30;
export const BLUE = INKS.blue, PINK = INKS.pink, YEL = INKS.yellow, RED = INKS.red;
export const NIGHT = '#1C1F4F', DARK = '#0B0C1C';
export const on2 = (t) => Math.floor(t * 12 + 1e-6) / 12; // characters on 2s

export const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
const NSM = 'http://www.w3.org/2000/svg';
let msvg = null, mtext = null;
const mcache = new Map();
export function measure(str, cls, size, ls = 0) {
  const key = `${cls}|${size}|${ls}|${str}`;
  if (mcache.has(key)) return mcache.get(key);
  if (!msvg) {
    msvg = document.createElementNS(NSM, 'svg'); msvg.setAttribute('width', '10'); msvg.setAttribute('height', '10'); msvg.setAttribute('aria-hidden', 'true');
    msvg.classList.add('measure'); mtext = document.createElementNS(NSM, 'text'); msvg.appendChild(mtext); document.body.appendChild(msvg);
  }
  mtext.setAttribute('class', cls); mtext.setAttribute('font-size', String(size)); mtext.setAttribute('letter-spacing', `${ls}em`);
  mtext.textContent = str;
  const w = mtext.getComputedTextLength();
  if (document.fonts.status === 'loaded') mcache.set(key, w);
  return w;
}
export function T(x, y, str, { cls = 'ax', size = 40, fill = INK, anchor = 'start', ls = 0, op = 1, ov = '' } = {}) {
  return `<text class="${cls}" x="${x.toFixed(1)}" y="${y.toFixed(1)}" font-size="${size.toFixed(1)}" fill="${fill}" text-anchor="${anchor}" letter-spacing="${ls}em"${op < 1 ? ` opacity="${op}"` : ''}${ov ? ` data-ov="${ov}"` : ''}>${esc(str)}</text>`;
}
export const fitSize = (str, cls, maxW, ls = 0) => (maxW / measure(str, cls, 100, ls)) * 100;
export const fitAll = (lines, cls, maxW, ls = 0, max = 1e9) => Math.min(max, ...lines.map((l) => fitSize(l, cls, maxW, ls)));
export const S = (cx, cy, s) => (Math.abs(s - 1) < 1e-4 ? '' : `translate(${cx.toFixed(1)} ${cy.toFixed(1)}) scale(${s.toFixed(4)}) translate(${(-cx).toFixed(1)} ${(-cy).toFixed(1)})`);
export const Tr = (x, y) => (Math.abs(x) > 0.05 || Math.abs(y) > 0.05 ? `translate(${x.toFixed(1)} ${y.toFixed(1)})` : '');
export const J = (...a) => a.filter(Boolean).join(' ');
export const rect = (x, y, w, h, fill, op = 1) => `<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${w.toFixed(1)}" height="${h.toFixed(1)}" fill="${fill}"${op < 1 ? ` opacity="${op.toFixed(3)}"` : ''}/>`;
export const cellPath = (x, y, w, h) => `M${x.toFixed(1)} ${y.toFixed(1)}h${w.toFixed(1)}v${h.toFixed(1)}h${(-w).toFixed(1)}z`;
export function mixHex(a, b, k) { const h = (x) => [1, 3, 5].map((i) => parseInt(x.slice(i, i + 2), 16)); const A = h(a), Bb = h(b); return '#' + A.map((v, i) => Math.round(v + (Bb[i] - v) * k).toString(16).padStart(2, '0')).join(''); }

// ------------------------------------------------------------------ motion grammar
export const landOver = (t, a, over = 0.08) => (t < a ? 1 : 1 + over * (1 - spring(t - a, { freq: 3.2, zeta: 0.42 })));
export function hopLand(t, a, h = 120, dur = 1 / 3) {
  const p = (t - (a - dur)) / dur;
  if (p < -0.25 || t > a + 0.25) return { hop: 0, sx: 1, sy: 1 };
  if (p < 0) { const k = (p + 0.25) / 0.25; return { hop: 0, sx: 1 + 0.12 * k, sy: 1 - 0.14 * k }; }
  if (p < 1) return { hop: h * Math.sin(Math.PI * p), sx: 0.94, sy: 1.08 };
  const k = 1 - clamp((t - a) / (2 / 12));
  return { hop: 0, sx: 1 + 0.16 * k, sy: 1 - 0.18 * k };
}
/** a decaying pulse on every beat from `from` (the music's pulse, made visible) */
export function beatKick(t, from = 0, to = 1e9) {
  if (t < from || t >= to + 0.3) return 0;
  const b = from + Math.floor((t - from) / B(1) + 1e-6) * B(1);
  if (b > to) return 0;
  const d = t - b;
  return d < 2 * F ? d / (2 * F) : Math.exp(-(d - 2 * F) * 12);
}
export function beatHop(t, from, to, h, every = 1) {
  if (t < from || t > to) return 0;
  return h * Math.sin(Math.PI * (((t - from) / B(every)) % 1));
}
/** living hold: a small hop in the first half of every `every` beats (offset in beats), characters on 2s */
export function idleHop(t, M, { from = 0, every = 2, off = 0, h = 26 } = {}) {
  if (M.reduced || t < from) return 0;
  const p = (t - from - B(off)) / B(every);
  if (p < 0) return 0;
  const f = p - Math.floor(p);
  return f < 0.5 ? h * Math.sin((Math.PI * f) / 0.5) : 0;
}
export const idleBlink = (t, M, seed = 0, period = 3.1) => !M.reduced && t > 0.4 && (t + seed) % period < 2 * F + 1e-6;
export function breath(t, M, k = 0.02, beats = 4, ph = 0) {
  if (M.reduced) return {};
  const s = Math.sin((2 * Math.PI * t) / B(beats) + ph);
  return { sy: 1 + k * s, sx: 1 - k * 0.6 * s };
}
/** a text element's arrival: a landing overshoot; reduced motion = a 0.3 s fade, no movement */
export function arrive(t, a, M, over = 0.07) {
  if (t < a) return null;
  if (M.reduced) return { s: 1, op: clamp((t - a) / 0.3) };
  return { s: landOver(t, a, over), op: 1 };
}
/** the misregistered ink plate: snaps into register on a hit, then drifts slowly through the hold */
export function plate(t, M, hits = [0], base = 12) {
  if (M.reduced) return 10;
  let d = base + 5 * Math.sin(t * 1.3);
  for (const h of hits) if (t >= h && t < h + 0.6) d = lerp(2, d, 1 - Math.exp(-(t - h) * 4));
  return d;
}
export function camKick(t, M, list) {
  if (M.reduced) return '';
  let cx = 0, cy = 0;
  for (const [a, amp, dec] of list) if (t >= a && t < a + 0.8) { const e = Math.exp(-(t - a) * dec) * amp; cx += noise(a * 9 + (t - a) * 34) * e; cy += noise(a * 5 + 40 + (t - a) * 37) * e; }
  return Tr(cx, cy);
}
export function cellPattern(L, t, fill, opBase = 0.05, opBeat = 0.12) {
  const step = L.P ? 72 : 80, cw = 14, ch = 26;
  const cols = Math.ceil(L.W / step) + 1, rows = Math.ceil(L.H / step) + 1;
  let dim = '', hot = '';
  const beat = Math.floor(Math.max(0, t) / B(1) + 1e-6);
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
    const d = `M${i * step + 20} ${j * step + 20}h${cw}v${ch}h${-cw}z`;
    if ((i + j) % 8 === beat % 8) hot += d; else dim += d;
  }
  return { dim: `<path d="${dim}" fill="${fill}" opacity="${opBase}"/>`, hot: `<path d="${hot}" fill="${fill}" opacity="${opBeat}"/>` };
}
/** paper sign with mono lettering (the quiz) */
export function sign(str, size, fill = INK, bg = PAPER) {
  const w = measure(str, 'monob', size) + size * 0.8, h = size * 1.35;
  return { w, h, svg: `<rect x="${(-w / 2).toFixed(1)}" y="${(-h).toFixed(1)}" width="${w.toFixed(1)}" height="${h.toFixed(1)}" rx="${(size * 0.12).toFixed(1)}" fill="${bg}"/>` + T(0, -h * 0.3, str, { cls: 'monob', size, fill, anchor: 'middle' }) };
}
export const noFrontArm = (svg) => svg.replace(/<g data-part="arm-front">[\s\S]*?<\/g><\/g>/, '<g data-part="arm-front"></g>');
