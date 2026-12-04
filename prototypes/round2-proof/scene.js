// Coauthored 2026 · 24 s proof · v3. Every frame is a pure function of t on the cue clock.
// Brief: production/round2/proof/V3-BRIEF.md (v2 reviews). v2 is frozen in ./v2/.
// A frame = keyed items for the retained stage (render.js): markup changes only when content changes;
// per-frame motion lives in transforms/opacity. Characters on 2s (12 fps), type/camera/numerals on 1s.
// Cue: Shortcut Parade, 180 BPM → beat = 1/3 s exactly; beat times are written as n/3 so contacts land on frames.

import { agent, pose, userCursor, COLORWAYS, CAST, keylineDefs, IMPACT, FORK_TURN, FORK_DARK, SWITCH_OFF } from '/prototypes/round2-characters/cast.js';
import { yearCube } from '/prototypes/round2-characters/objects.js';
import { numeral, INK, PAPER, INKS } from '/prototypes/round2-characters/kit.js';
import { clamp, E, spring, noise } from '/prototypes/lab/shared/motion.js';

const lerp = (a, b, p) => a + (b - a) * p;
const seg = (t, a, b, e = E.inOutCubic) => e(clamp((t - a) / (b - a)));
const sp = (t, a, o = {}) => (t < a ? 0 : spring(t - a, o));
const B = (n) => n / 3; // beat n at 180 BPM
const F = 1 / 30;
const NOCT = COLORWAYS.Nocturnal.fork;
const NIGHT = '#1C1F4F', DARK = '#0B0C1C', SHADE = '#151842', OFF = '#20245A', OFF_EYE = '#353B86';
const BLUE = INKS.blue, PINK = INKS.pink, YEL = INKS.yellow;

export const STAB = {
  grep: B(2), patch: 1.5, c260: 2.0, st1: B(8), st2: B(10), lure: B(11), ourTurn: 4.0, blink: 4.5, nowYear: B(14), n295: 5.0, crush: 6.0, one: B(19),
  rise: 7.24, gulp: 7.5, hit: 8.0, land: 8.0 + 4 / 30, go: B(28), sign1: 9.5, sign2: 10.0, refuse: B(31), hi1: 11.0, hi2: 11.5, wind: B(34.75),
  reveal: 12.0, color: 12.0 + 2 / 30, hours: B(38), push: B(38.75), days: 14.0, split: 15.0, field: 15.5, six: B(47), closeCut: 16.0, close: B(49), pickup: 17.61, cord: B(53), night: 18.0,
  stage: B(55), run: 19.0, h1: 20.0, h2: B(62), h3: B(64), h4: 22.0, h5: B(67), h6: B(68), shutter: 23.0,
  cut: 24.0, turn: B(73), collapse: B(74.5), end: B(76),
};
// musical stops: the whole picture freezes (≥ 2 frozen frames each; they start one frame early)
// the v4 edit's full-arrangement pauses (cues.json 7.79, 11.92, 22.942), started on the frame before so each holds ≥ 2 whole frames at 30 fps
export const STOPS = [[7.79, 8.0], [11.9, 12.0], [22.9, 23.0]];
export const DURATION = 28; // the cue's resolved tail: the final frame keeps breathing until the music ends
const HITS = [STAB.ourTurn, STAB.hit, STAB.reveal, STAB.shutter]; // plates snap into register on these

// ------------------------------------------------------------------ type (CSP-safe: classes + attributes)
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
// measure with real SVG text (canvas measureText ignores font-stretch in some engines, which misplaced items)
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
function T(x, y, str, { cls = 'ax', size = 40, fill = INK, anchor = 'start', ls = 0, op = 1 } = {}) {
  return `<text class="${cls}" x="${x.toFixed(1)}" y="${y.toFixed(1)}" font-size="${size.toFixed(1)}" fill="${fill}" text-anchor="${anchor}" letter-spacing="${ls}em"${op < 1 ? ` opacity="${op}"` : ''}>${esc(str)}</text>`;
}
const fitSize = (str, cls, maxW, ls = 0) => (maxW / measure(str, cls, 100, ls)) * 100;
const S = (cx, cy, s) => (Math.abs(s - 1) < 1e-4 ? '' : `translate(${cx.toFixed(1)} ${cy.toFixed(1)}) scale(${s.toFixed(4)}) translate(${(-cx).toFixed(1)} ${(-cy).toFixed(1)})`);
const Tr = (x, y) => (Math.abs(x) > 0.05 || Math.abs(y) > 0.05 ? `translate(${x.toFixed(1)} ${y.toFixed(1)})` : '');
const J = (...a) => a.filter(Boolean).join(' ');
const rect = (x, y, w, h, fill, op = 1) => `<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${w.toFixed(1)}" height="${h.toFixed(1)}" fill="${fill}"${op < 1 ? ` opacity="${op.toFixed(3)}"` : ''}/>`;
const cellPath = (x, y, w, h) => `M${x.toFixed(1)} ${y.toFixed(1)}h${w.toFixed(1)}v${h.toFixed(1)}h${(-w).toFixed(1)}z`;
function mixHex(a, b, k) { const h = (x) => [1, 3, 5].map((i) => parseInt(x.slice(i, i + 2), 16)); const A = h(a), Bb = h(b); return '#' + A.map((v, i) => Math.round(v + (Bb[i] - v) * k).toString(16).padStart(2, '0')).join(''); }

// ------------------------------------------------------------------ shared motion grammar
const landOver = (t, a, over = 0.08) => (t < a ? 1 : 1 + over * (1 - spring(t - a, { freq: 3.2, zeta: 0.42 })));
function hopLand(t, a, h = 120, dur = 1 / 3) {
  const p = (t - (a - dur)) / dur;
  if (p < -0.25 || t > a + 0.25) return { hop: 0, sx: 1, sy: 1 };
  if (p < 0) { const k = (p + 0.25) / 0.25; return { hop: 0, sx: 1 + 0.12 * k, sy: 1 - 0.14 * k }; }
  if (p < 1) return { hop: h * Math.sin(Math.PI * p), sx: 0.94, sy: 1.08 };
  const k = 1 - clamp((t - a) / (2 / 12));
  return { hop: 0, sx: 1 + 0.16 * k, sy: 1 - 0.18 * k };
}
function beatKick(t, from, to) {
  if (t < from || t >= to + 0.3) return 0;
  const b = from + Math.floor((t - from) / B(1) + 1e-6) * B(1);
  if (b > to) return 0;
  const d = t - b;
  return d < 2 * F ? d / (2 * F) : Math.exp(-(d - 2 * F) * 12);
}
function beatHop(t, from, to, h, offset = 0) {
  const tt = t - offset;
  if (tt < from || tt > to) return 0;
  return h * Math.sin(Math.PI * (((tt - from) / B(1)) % 1));
}
function misreg(t) {
  let last = -1;
  for (const h of HITS) if (t >= h) last = h;
  let d = last < 0 ? 6 + 10 * (1 - Math.exp(-t * 0.8)) : 14 * (1 - Math.exp(-(t - last) * 1.5));
  for (const a of [STAB.grep, STAB.patch]) if (t >= a && t < a + 0.3) d += 34 * Math.exp(-(t - a) * 12);
  if (t >= STAB.rise && t < STAB.hit) d += 36 * E.inQuad(clamp((t - STAB.rise) / 0.55));
  if (t >= STAB.wind && t < STAB.reveal) d += 40 * E.inQuad(clamp((t - STAB.wind) / (11.9 - STAB.wind)));
  return d;
}
const blinkAt = (t, list) => list.some((a) => t >= a && t < a + 2 * F + 1e-6);

// ------------------------------------------------------------------ chrome: a small brand line on non-hero frames only (no rail, no index)
export function chrome(t, L, show, fg) {
  if (!show) return [];
  const P = L.P;
  const bs = P ? 42 : 30, bx = P ? 56 : 64, by = P ? 96 : 70; // ≥ 22 px at 1440, ≥ 14 px at 390
  return [{ k: 'brand', svg: T(bx, by, 'COAUTHORED', { cls: 'ax', size: bs, fill: fg, ls: 0.02 }) + T(bx + measure('COAUTHORED', 'ax', bs, 0.02) + bs * 0.6, by, '2026', { cls: 'ab', size: bs, fill: fg }) }];
}
const BRAND_ON = [[STAB.n295, STAB.rise], [STAB.hit, STAB.go]];
const noFrontArm = (svg) => svg.replace(/<g data-part="arm-front">[\s\S]*?<\/g><\/g>/, '<g data-part="arm-front"></g>');
const brandOn = (t) => BRAND_ON.some(([a, b]) => t >= a && t < b);

function cellPattern(L, t, fill, opBase = 0.05, opBeat = 0.12) {
  const step = L.P ? 72 : 80, cw = 14, ch = 26;
  const cols = Math.ceil(L.W / step) + 1, rows = Math.ceil(L.H / step) + 1;
  let dim = '', hot = '';
  const beat = Math.floor(t / B(1) + 1e-6);
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
    const d = `M${i * step + 20} ${j * step + 20}h${cw}v${ch}h${-cw}z`;
    if ((i + j) % 8 === beat % 8) hot += d; else dim += d;
  }
  return { dim: `<path d="${dim}" fill="${fill}" opacity="${opBase}"/>`, hot: `<path d="${hot}" fill="${fill}" opacity="${opBeat}"/>` };
}

// ================================================================== A · OPENING (0–8)
// frame 0 is an action: the crew is already crushing 2026; the premise reads ("/compact ×260" → "Our turn." → "Now we compact your year.")
function opening(t, tq, L, D, M) {
  const P = L.P, W = L.W, H = L.H;
  const items = [];
  const add = (k, svg, tf, op) => items.push({ k, svg, tf, op });
  const mis = M.reduced ? 10 : misreg(t);
  const u = P ? W / 1080 : H / 1080;

  // ---- 4.0–5.0 "Our turn." held a full beat, then "Now we compact your year." (pink flood pulled in by GREP's lure)
  if (t >= STAB.ourTurn && t < STAB.n295) {
    add('flood', rect(-40, -40, W + 80, H + 80, PINK));
    const words = P ? ['Our', 'turn.'] : ['Our turn.'];
    const sz = P ? fitSize('turn.', 'ax', W * 0.8, -0.03) : fitSize('Our turn.', 'ax', W * 0.7, -0.03);
    const s = M.reduced ? 1 : landOver(t, STAB.ourTurn, 0.07);
    const turn = M.reduced ? 0 : tq < STAB.ourTurn + 2 / 12 ? 1 : tq < STAB.ourTurn + 4 / 12 ? 0.5 : 0;
    const ex = !M.reduced && t >= STAB.blink && t < STAB.blink + F ? 'blinkHalf' : !M.reduced && t >= STAB.blink + F && t < STAB.blink + 2 * F ? 'blink' : 'wide';
    const ty = P ? H * 0.1 + sz * 0.72 : H * 0.08 + sz * 0.72;
    words.forEach((w, i) => add('ot' + i, T(W / 2, ty + i * sz * 0.84, w, { cls: 'ax', size: sz, fill: INK, anchor: 'middle', ls: -0.03 }), S(W / 2, ty - sz * 0.35, s)));
    const lastY = ty + (words.length - 1) * sz * 0.84;
    if (t >= STAB.nowYear) {
      const ns = P ? fitSize('Now we compact', 'ax112', W * 0.84) : fitSize('Now we compact your year.', 'ax112', W * 0.78);
      const ny = lastY + ns * 1.35;
      const svg = P ? T(W / 2, ny, 'Now we compact', { cls: 'ax112', size: ns, fill: INK, anchor: 'middle' }) + T(W / 2, ny + ns * 1.08, 'your year.', { cls: 'ax112', size: ns, fill: INK, anchor: 'middle' })
        : T(W / 2, ny, 'Now we compact your year.', { cls: 'ax112', size: ns, fill: INK, anchor: 'middle' });
      add('now', svg, S(W / 2, ny, M.reduced ? 1 : landOver(t, STAB.nowYear, 0.06)));
    }
    const C = '#E0379C';
    const G = P
      ? { patch: [0.84, 0.62, 0.62], bash: [0.62, 0.68, 0.72], todo: [0.36, 0.76, 0.95], fork: [0.84, 0.94, 1.3], grep: [0.2, 1.12, 2.4] }
      : { patch: [0.86, 0.66, 0.5], bash: [0.74, 0.72, 0.62], todo: [0.6, 0.82, 0.85], fork: [0.84, 1.0, 1.3], grep: [0.16, 1.18, 3.0] };
    const hopB = M.reduced ? 0 : 60 * Math.sin(Math.PI * clamp((t - STAB.ourTurn) / B(2)));
    const beat = (a) => (M.reduced ? 0 : beatHop(tq, a, STAB.n295, 40));
    add('ot-patch', agent('patch', { x: W * G.patch[0], y: H * G.patch[1], s: G.patch[2] * u, expr: ex, turn, keyline: 5, contact: C, hop: beat(STAB.nowYear) }));
    add('ot-bash', agent('bash', { x: W * G.bash[0], y: H * G.bash[1], s: G.bash[2] * u, expr: ex, turn, keyline: 5, contact: C, hop: hopB || beat(STAB.nowYear + B(1)) }));
    add('ot-todo', agent('todo', { x: W * G.todo[0], y: H * G.todo[1], s: G.todo[2] * u, expr: ex, turn, contact: C, cu: true, hop: beat(STAB.nowYear) }));
    add('ot-fork', agent('fork', { x: W * G.fork[0], y: H * G.fork[1], s: G.fork[2] * u, expr: ex, turn, contact: C, cu: true }));
    add('ot-grep', agent('grep', { x: W * G.grep[0], y: H * G.grep[1], s: G.grep[2] * u, expr: ex, turn, cu: true, crestRot: -4 }));
    return { ground: PINK, items, brand: false, fg: INK };
  }

  const pat = cellPattern(L, t, INK);
  add('pat', pat.dim); add('pat-hot', M.reduced ? '' : pat.hot);
  const floor = H - (P ? 60 : 40);
  const cube0 = P ? W * 0.42 : H * 0.3;
  const kc = M.reduced ? (t >= STAB.one ? 1 : 0) : seg(t, STAB.one, STAB.one + 3 * F, E.outCubic);
  let topY = floor, crew295 = null;

  // ---- the number being crushed: 2026 (from frame 0), "/compact ×260" from 2.0, then the crushed year under 295
  const show260 = t >= STAB.c260 && t < STAB.ourTurn && D.compactions > 0;
  const steps = [[0, 0.94], [STAB.grep, 0.88], [STAB.patch, 0.82], [STAB.c260, 1.0], [STAB.st1, 0.84], [STAB.st2, 0.7], [STAB.n295, 0.42], [STAB.crush, 0.28]];
  let sy = 1.06, prev = 1.06, lastA = -0.15;
  for (const [a, v] of steps) if (tq >= a - 1e-6) { prev = sy; sy = v; lastA = a; }
  if (!M.reduced) sy = lerp(prev, sy, Math.min(1.1, sp(t, lastA, { freq: 4, zeta: 0.5 }))); else sy = steps.filter(([a]) => t >= a).pop()[1];
  const flip = !M.reduced && t >= STAB.c260 && t < STAB.c260 + 2 * F ? 0.3 : 1;
  if (kc < 1) {
    const g = [];
    let top;
    const str = show260 ? String(D.compactions) : D.yearStr;
    const stack = P && !show260 && t < STAB.n295; // portrait: 20 / 26 only while the year is whole and alone
    if (!stack) {
      const maxW = P ? W * (show260 ? 0.76 : 0.94) : W * (show260 ? 0.5 : 0.8);
      const ysz = fitSize(str, 'ax', maxW, -0.04);
      const capH = ysz * 0.72, x0 = P ? W * 0.03 : W * 0.02;
      g.push({ k: 'yr-plate', svg: T(0, 0, str, { cls: 'ax', size: ysz, fill: PINK, ls: -0.04 }), tf: J(Tr(x0 + mis, floor + mis * 0.5), `scale(1 ${(sy * flip).toFixed(4)})`) });
      g.push({ k: 'yr', svg: T(0, 0, str, { cls: 'ax', size: ysz, fill: INK, ls: -0.04 }), tf: J(Tr(x0, floor), `scale(1 ${(sy * flip).toFixed(4)})`) });
      top = floor - capH * Math.min(sy, 1);
      if (show260) {
        const lab = `/compact ×${D.compactions}`;
        const lx = P ? x0 + 8 : x0 + measure(str, 'ax', ysz, -0.04) + 40;
        const ls = P ? fitSize(lab, 'monob', W * 0.76) : Math.min(120, fitSize(lab, 'monob', W * 0.84 - lx));
        const ly = P ? top - 300 : floor - capH * 0.45;
        g.push({ k: 'lab260', svg: T(lx, ly, lab, { cls: 'monob', size: ls, fill: INK }), tf: S(lx, ly, M.reduced ? 1 : landOver(t, STAB.c260, 0.1)) });
      }
    } else {
      const ysz = fitSize('20', 'ax', W * 0.92, -0.04);
      const capH = ysz * 0.72, lh = capH * sy * 1.12;
      [str.slice(0, 2), str.slice(2)].forEach((ln, i) => {
        const b = floor - (1 - i) * lh;
        g.push({ k: 'yr-plate' + i, svg: T(0, 0, ln, { cls: 'ax', size: ysz, fill: PINK, ls: -0.04 }), tf: J(Tr(W * 0.02 + mis, b + mis * 0.5), `scale(1 ${(sy * flip).toFixed(4)})`) });
        g.push({ k: 'yr' + i, svg: T(0, 0, ln, { cls: 'ax', size: ysz, fill: INK, ls: -0.04 }), tf: J(Tr(W * 0.02, b), `scale(1 ${(sy * flip).toFixed(4)})`) });
      });
      top = floor - lh - capH * sy;
    }
    // 295 stomps onto the crushed year; the captured window is disclosed with it
    if (t >= STAB.n295 - 3 * F) {
      const nsz = P ? fitSize(String(D.activeDays), 'ax', W * 0.78, -0.04) : H * 0.36;
      const drop = M.reduced ? 0 : t < STAB.n295 ? -H * 1.2 * (1 - clamp((t - (STAB.n295 - 3 * F)) / (3 * F))) : 0;
      const nsq = M.reduced ? 1 : (t >= STAB.n295 && t < STAB.n295 + 4 * F) || (t >= 5.5 && t < 5.5 + 3 * F) || (t >= STAB.crush && t < STAB.crush + 4 * F) ? 0.82 : 1;
      const w = measure(String(D.activeDays), 'ax', nsz, -0.04);
      const x = P ? 40 : W * 0.04, y = top - 10;
      crew295 = P ? null : { x, w };
      g.push({ k: 'n295p', svg: T(0, 0, String(D.activeDays), { cls: 'ax', size: nsz, fill: PINK, ls: -0.04 }), tf: J(Tr(x + mis * 0.6, y + drop + 6), `scale(1 ${nsq})`) });
      g.push({ k: 'n295', svg: T(0, 0, String(D.activeDays), { cls: 'ax', size: nsz, fill: INK, ls: -0.04 }), tf: J(Tr(x, y + drop), `scale(1 ${nsq})`) });
      if (t >= STAB.n295) {
        const lsz = P ? fitSize('an agent open.', 'ax112', W * 0.7) : Math.min(84, fitSize('an agent open.', 'ax112', W - (x + w + 40) - 70));
        const ms = P ? 56 : 52;
        let lab;
        if (P) {
          const ly = y - nsz * 0.72 - 300 - ms * 1.8;
          lab = T(56, ly - lsz * 1.05, 'days with', { cls: 'ax112', size: lsz, fill: INK }) + T(56, ly, 'an agent open.', { cls: 'ax112', size: lsz, fill: INK }) + T(56, ly + ms * 1.8, D.window, { cls: 'monob', size: ms, fill: INK });
        } else {
          const lx = x + w + 40, ly = y - nsz * 0.48, mw = Math.min(ms, fitSize(D.window, 'monob', W * 0.86 - lx));
          lab = T(lx, ly, 'days with', { cls: 'ax112', size: lsz, fill: INK }) + T(lx, ly + lsz * 1.05, 'an agent open.', { cls: 'ax112', size: lsz, fill: INK }) + T(lx, ly + lsz * 1.05 + mw * 1.8, D.window, { cls: 'monob', size: mw, fill: INK });
        }
        g.push({ k: 'l295', svg: lab });
      }
      top = y - nsz * 0.72;
    }
    const cx = W / 2;
    const sxK = lerp(1, cube0 / W, kc), syK = lerp(1, Math.min(1, cube0 / Math.max(1, floor - top)), kc);
    const sqz = kc > 0 ? `translate(${cx} ${floor}) scale(${sxK.toFixed(4)} ${syK.toFixed(4)}) translate(${-cx} ${-floor})` : '';
    items.push(...g.map((it) => ({ ...it, tf: J(sqz, it.tf) })));
    topY = lerp(top, floor - cube0, kc);
  }
  let cubeSize = cube0, cubeCx = W / 2, cubeCy = floor - cube0 / 2;
  if (kc >= 1) {
    const sw = M.reduced ? 0 : E.inQuad(clamp((Math.min(t, 7.8) - STAB.rise) / (7.8 - STAB.rise)));
    const gulp = M.reduced ? 0 : t >= STAB.gulp && t < 7.8 ? 0.2 * Math.exp(-(t - STAB.gulp) * 9) : 0;
    cubeSize = lerp(cube0, Math.max(W, H) * 1.1, sw) * (1 + gulp);
    cubeCy = lerp(floor - cube0 / 2, H / 2, sw);
    const c0 = cube0, c = cubeSize;
    const strata = [D.yearStr, String(D.compactions), String(D.activeDays), D.yearStr, String(D.compactions)];
    let inner = '';
    strata.forEach((st, i) => { inner += `<g transform="translate(${(-c0 * 0.52).toFixed(1)} ${(-c0 * 0.5 + c0 * (0.2 + i * 0.18)).toFixed(1)}) scale(1 0.22)">${T(0, 0, st, { cls: 'ax', size: c0 * 0.62, fill: PINK, ls: -0.06, op: 0.55 })}</g>`; });
    const cubeSvg = yearCube(0, 0, c0, { id: 'yc', plate: 0, k: 1 }) + `<clipPath id="ycs"><rect x="${(-c0 / 2).toFixed(1)}" y="${(-c0 / 2).toFixed(1)}" width="${c0.toFixed(1)}" height="${c0.toFixed(1)}"/></clipPath><g clip-path="url(#ycs)">${inner}</g>`;
    add('cube-plate', rect(-c0 / 2, -c0 / 2, c0, c0, PINK), J(Tr(cubeCx + mis, cubeCy + mis * 0.5), `scale(${(c / c0).toFixed(4)})`));
    add('cube', cubeSvg, J(Tr(cubeCx, cubeCy), `scale(${(c / c0).toFixed(4)})`));
  }
  // ---- headline
  const hsz = P ? fitSize('Compacting', 'ax112', W * 0.62, -0.03) : 150;
  const hy = P ? 230 : 210;
  if (t < STAB.ourTurn) {
    const word = 'Compacting';
    let h = T(60, hy, word, { cls: 'ax112', size: hsz, ls: -0.03 });
    const k = Math.floor(t / B(1)) % 3, ex = 60 + measure(word, 'ax112', hsz, -0.03) + 20;
    [0, 1, 2].forEach((i) => { h += rect(ex + i * hsz * 0.3, hy - hsz * 0.2, hsz * 0.19, hsz * 0.2, INK, i === k ? 1 : 0.16); });
    add('hl', h);
  } else if (t >= STAB.one) {
    const s = M.reduced ? 1 : landOver(t, STAB.one, 0.07);
    const osz = P ? fitSize('One summary.', 'ax112', W - 200, -0.03) : 150;
    add('hl', T(60, hy, 'One summary.', { cls: 'ax112', size: osz, ls: -0.03 }), S(60, hy, s), t >= 7.6 && !M.reduced ? 1 - clamp((t - 7.6) / 0.15) : 1);
  }
  // ---- the crew, crushing from frame 0
  const sc = P ? 0.62 : 0.78;
  const crouch = M.reduced ? 0 : t >= STAB.gulp ? 1 : t >= STAB.rise ? 0.5 : 0;
  const cr = (o) => (crouch ? { ...o, sx: (o.sx || 1) * (1 + 0.1 * crouch), sy: (o.sy || 1) * (1 - 0.14 * crouch), armL: 30, armR: 30, expr: 'wide', lookY: -0.5, hop: 0 } : o);
  const stomps = [STAB.grep, STAB.patch, STAB.st1, STAB.st2, STAB.n295, 5.5, STAB.crush];
  const stomp = (tt, k = 1) => { if (M.reduced) return {}; let r = { hop: 0, sx: 1, sy: 1 }; for (const a of stomps) { const h = hopLand(tt, a, 100 * k); if (h.hop || h.sx !== 1) r = h; } return r; };
  const pos = P ? [0.16, 0.4, 0.62, 0.8] : [0.14, 0.32, 0.5, 0.68];
  const around = (fx, i) => {
    if (kc < 1) return { x: crew295 ? crew295.x + crew295.w * (0.1 + fx * 0.9) : W * fx, y: topY + 6 };
    const side = i < 2 ? -1 : 1, rank = i < 2 ? 1 - i : i - 2;
    return { x: cubeCx + side * (cubeSize / 2 + (P ? 90 : 110) + rank * (P ? 150 : 180)), y: floor };
  };
  const push0 = t < STAB.grep && !M.reduced ? { ...pose('push'), sx: 1.06, sy: 0.92 } : {};
  {
    const g = around(pos[0], 0);
    add('grep', agent('grep', cr({ x: g.x, y: g.y, s: sc, turn: 1, expr: 'determined', crestRot: -10, armL: 30, armR: 140, ...push0, ...stomp(tq) })));
  }
  if (t >= STAB.patch - 3 * F) {
    const g = around(pos[1], 1);
    const fall = !M.reduced && t < STAB.patch ? -H * (1 - clamp((t - (STAB.patch - 3 * F)) / (3 * F))) : 0;
    add('patch', agent('patch', cr({ x: g.x, y: g.y + fall, s: sc * 1.1, expr: 'determined', armL: 70, armR: 70, ...stomp(tq) })));
  }
  if (t >= STAB.c260) {
    const g = around(pos[2], 2);
    const air = !M.reduced && tq < STAB.c260 + B(1) ? lerp(260, 0, E.inQuad(clamp((tq - STAB.c260) / B(1)))) : 0;
    add('bash', agent('bash', cr({ x: kc >= 1 ? cubeCx + 20 : g.x, y: (kc >= 1 ? cubeCy - cubeSize / 2 : g.y) - air, s: sc, lean: -12, ...(air > 0 ? pose('air') : {}), expr: 'triumph', ...stomp(tq, 1.2) })));
  }
  if (t >= STAB.st1 - 3 * F) {
    const g = around(pos[3], 3);
    const fall = !M.reduced && t < STAB.st1 ? -H * (1 - clamp((t - (STAB.st1 - 3 * F)) / (3 * F))) : 0;
    add('todo', agent('todo', cr({ x: g.x, y: g.y + fall, s: sc, expr: kc >= 1 ? 'content' : 'thinking', t: Math.floor(t * 6), wobble: [0, 1, 2].map((k) => 6 * Math.sin((t * 3 - k * 0.18) * Math.PI)), ...stomp(tq) })));
  }
  {
    const fx = (P ? W * 0.9 : W * 0.93) + (kc >= 1 ? (cubeSize - cube0) * 0.6 : 0);
    add('fork', agent('fork', cr({ x: fx, y: H + (P ? 60 : 30), s: P ? 0.95 : 1.05, turn: 0.6, flip: true, expr: blinkAt(tq, [1.0, 3.0]) ? 'blink' : 'smug', look: -0.4, lookY: -0.2, ...push0 })));
  }
  // ---- match cut 1 (3.667 → 4.0): GREP's lure snags the frame and drags the pink flood across into "Our turn."
  if (t >= STAB.lure && t < STAB.ourTurn && !M.reduced) {
    const p = E.inCubic(clamp((t - STAB.lure) / (STAB.ourTurn - STAB.lure)));
    const edge = W * (1.02 - 1.12 * p);
    add('lure-flood', rect(edge, -40, W - edge + 60, H + 80, PINK));
    add('lure-line', `<rect x="${(edge - 4).toFixed(1)}" y="-10" width="8" height="${(H * 0.5).toFixed(1)}" fill="${INK}"/>`);
    add('lure-grep', agent('grep', { x: edge + 90 * u, y: H * 0.98, s: 1.0 * u, turn: 1, flip: true, expr: 'determined', crestRot: 30, armL: 170, armR: 150, lean: -18 }));
  }
  return { ground: PAPER, items, brand: brandOn(t), fg: INK };
}

// ================================================================== B · THE QUIZ (8–12): the agents perform the wrong guesses at headline size
function quizGrid(L) {
  const P = L.P, W = L.W, H = L.H;
  const cols = P ? 25 : 50, rows = 1000 / cols;
  const gx = P ? 40 : 60, gw = W - gx * 2, gy = P ? H * 0.8 : H * 0.8, gh = P ? H * 0.17 : H * 0.17;
  return { cols, rows, gx, gy, cw: gw / cols, ch: gh / rows, gw, gh };
}
function sign(str, size, fill = INK, bg = PAPER) {
  const w = measure(str, 'monob', size) + size * 0.7, h = size * 1.3;
  return { w, h, svg: `<rect x="${(-w / 2).toFixed(1)}" y="${(-h).toFixed(1)}" width="${w.toFixed(1)}" height="${h.toFixed(1)}" rx="${(size * 0.12).toFixed(1)}" fill="${bg}"/>` + T(0, -h * 0.3, str, { cls: 'monob', size, fill, anchor: 'middle' }) };
}
function guess(t, tq, L, D, M) {
  const P = L.P, W = L.W, H = L.H;
  const items = [];
  const add = (k, svg, tf, op) => items.push({ k, svg, tf, op });
  const mis = M.reduced ? 6 : misreg(t);
  const G = quizGrid(L);
  const [g1, g2] = D.guesses;
  const wind = M.reduced ? 0 : E.inQuad(clamp((Math.min(t, 11.9) - STAB.wind) / (11.9 - STAB.wind)));
  const pull = 1 - 0.04 * wind;
  const Z = S(W / 2, H / 2, pull);
  // ---- the grid (1,000 hour-cells): each sign lights its guess; the second "Higher." floods to the real number on 16ths
  let pinkN = 0, paperN = 0;
  const fillTo = (a, n0, n1) => (M.reduced ? n1 : Math.round(n0 + (n1 - n0) * clamp((t - a) / B(1))));
  if (t >= STAB.sign1) pinkN = fillTo(STAB.sign1, 0, g1);
  if (t >= STAB.sign2) pinkN = fillTo(STAB.sign2, g1, g2);
  if (t >= STAB.hi1) { paperN = g2; pinkN = 0; }
  if (t >= STAB.hi2) paperN = M.reduced ? D.hoursR : Math.round(g2 + (D.hoursR - g2) * E.inQuad(clamp((Math.floor((t - STAB.hi2) / B(0.25)) * B(0.25)) / (11.9 - STAB.hi2))));
  const scanRow = Math.floor((t - STAB.hit) / B(1) + 1e-6) % G.rows;
  let dim = '', pp = '', pk = '', scan = '';
  for (let i = 0; i < 1000; i++) {
    const r = Math.floor(i / G.cols), c = i % G.cols;
    const d = cellPath(G.gx + c * G.cw, G.gy + r * G.ch, G.cw * 0.72, G.ch * 0.72);
    if (i < paperN) pp += d; else if (i < Math.max(paperN, pinkN)) pk += d; else if (r === scanRow && t < STAB.sign1 && !M.reduced) scan += d; else dim += d;
  }
  add('cells', `<path d="${dim}" fill="${PAPER}" opacity="0.09"/>`, Z);
  add('cells-scan', `<path d="${scan}" fill="${PAPER}" opacity="0.32"/>`, Z);
  add('cells-paper', `<path d="${pp}" fill="${PAPER}"/>`, Z);
  add('cells-pink', `<path d="${pk}" fill="${PINK}"/>`, Z);
  // ---- headline (one at a time, always inside the frame)
  const plate = (k, x, y, str, size, land) => {
    const s = M.reduced ? 1 : landOver(t, land, 0.07);
    add(k + 'p', T(x, y, str, { cls: 'ax', size, fill: PINK, ls: -0.03 }), J(Tr(mis, mis * 0.5), Z, S(x, y, s)));
    add(k, T(x, y, str, { cls: 'ax', size, fill: PAPER, ls: -0.03 }), J(Z, S(x, y, s)));
  };
  const x0 = P ? 48 : 64, top = P ? 120 : 90;
  if (t < STAB.go) {
    const a = P ? fitSize('with your agents?', 'ax', W * 0.88, -0.03) : fitSize('How many hours', 'ax', W * 0.5, -0.03);
    const a1 = P ? fitSize('How many hours', 'ax', W * 0.88, -0.03) : a;
    const a2 = P ? a : a * 0.72;
    plate('q1', x0, top + a1 * 0.75, 'How many hours', a1, STAB.hit);
    plate('q2', x0, top + a1 * 0.75 + a2 * 1.05, 'with your agents?', a2, STAB.hit + B(1));
  } else if (t < STAB.hi1) {
    const base = P ? fitSize('Guess.', 'ax', W * 0.8, -0.03) : fitSize('Go on.', 'ax', W * 0.4, -0.03);
    plate('q1', x0, top + base * 0.75, 'Go on.', base, STAB.go);
    plate('q2', x0, top + base * 1.7, 'Guess.', base, STAB.go + B(1));
  } else {
    const big = t >= STAB.hi2;
    const hs = fitSize('Higher.', 'ax', W * (big ? 0.9 : P ? 0.7 : 0.46) - x0, -0.03);
    plate(big ? 'q2' : 'q1', x0, top + hs * 0.75, 'Higher.', hs, big ? STAB.hi2 : STAB.hi1);
  }
  // ---- the cast performs the guesses, standing on the grid's top edge
  const sc = (P ? W * 0.27 : H * 0.27) / 250, gtop = G.gy - 4, scS = P ? sc * 0.6 : sc;
  const ss = P ? fitSize('600 h?', 'monob', W * 0.36) : H * 0.09;
  const X = P ? { grep: 0.07, fork: 0.23, bash: 0.53, todo: 0.83, patch: 0.95 } : { grep: 0.08, fork: 0.27, bash: 0.62, todo: 0.82, patch: 0.95 };
  const ko = !M.reduced && t >= STAB.hi2 ? (t - STAB.hi2) : 0; // the second "Higher." knocks the signs off
  const land = (i) => STAB.land + (i / 12) * 0.5;
  const drop = (o, i) => { if (!M.reduced && tq < land(i)) { const p = clamp((tq - STAB.hit) / (land(i) - STAB.hit)); return { ...o, ...pose('air'), hop: (H * 0.9 * (1 - p)) / sc }; } return o; };
  const wound = (o) => ({ ...(wind > 0 ? { ...o, sy: 0.88, sx: 1.1, armL: 30, armR: 30, expr: 'wide', lookY: -0.6 } : o), keyline: 6 });
  add('c-grep', agent('grep', wound(drop({ x: W * X.grep, y: gtop, s: scS, turn: 1, expr: 'squint', look: Math.sin(((t - STAB.hit) / B(1)) * Math.PI * 2), crestRot: 6 * Math.sin(tq * 6) }, 0))), Z);
  // BASH slams up "200 h?" on 9.5; TODO's "600 h?" lands on it at 10.0 and crushes it
  {
    const crushed = t >= STAB.sign2;
    let o = { x: W * X.bash, y: gtop, s: sc, expr: 'determined', armL: 172, armR: 172 };
    if (t < STAB.sign1) o = { ...o, armL: 20, armR: 20, expr: 'thinking', t: Math.floor(t * 6) };
    else if (!M.reduced && t < STAB.sign1 + 0.3) o = { ...o, sx: 0.92, sy: 1.1, hop: 50 * Math.exp(-(t - STAB.sign1) * 10) };
    if (crushed) o = { ...o, ...pose('land'), sx: 1.3, sy: 0.62, expr: 'error', armL: 100, armR: 100 };
    add('c-bash', agent('bash', wound(drop(o, 2))), Z);
    if (t >= STAB.sign1) {
      const s1 = sign(`${g1} h?`, ss, INK, PAPER);
      const bh = CAST.bash.height * sc * (crushed ? 0.62 : 1);
      const rise = M.reduced ? 0 : (1 - spring(t - STAB.sign1, { freq: 4, zeta: 0.45 })) * 60;
      const sq = crushed ? (M.reduced ? 0.22 : lerp(1, 0.22, clamp((t - STAB.sign2) / (2 * F)))) : 1;
      // knocked off by the second "Higher.": each sign spins away and shrinks to nothing inside the frame (sign1 a beat-16th later)
      const k1 = ko, k2 = ko;
      const off = k1 ? Tr(k1 * W * 0.6, k1 * H * 0.3) + ` rotate(${(k1 * 400).toFixed(1)}) scale(${Math.max(0.001, 1 - k1 * 5).toFixed(3)})` : '';
      const off2 = k2 ? Tr(-k2 * W * 0.6, -k2 * H * 0.6) + ` rotate(${(-k2 * 400).toFixed(1)}) scale(${Math.max(0.001, 1 - k2 * 5).toFixed(3)})` : '';
      if (!(M.reduced && t >= STAB.hi2)) add('sign1', s1.svg, J(Z, Tr(W * X.bash, gtop - bh - 6 + rise), off, `scale(1 ${sq.toFixed(3)})`));
      if (t >= STAB.sign2) {
        const s2 = sign(`${g2} h?`, ss * 1.05, INK, YEL);
        const fall = M.reduced ? 0 : t < STAB.sign2 + 3 * F ? -H * 0.25 * (1 - (t - STAB.sign2) / (3 * F)) : 0;
        const y2 = gtop - bh - 6 - s1.h * sq + fall;
        const struck = t >= STAB.hi1 ? `<rect x="${(-s2.w / 2 - 10).toFixed(1)}" y="${(-s2.h * 0.6).toFixed(1)}" width="${((s2.w + 20) * (M.reduced ? 1 : clamp((t - STAB.hi1) / (2 * F)))).toFixed(1)}" height="${(s2.h * 0.16).toFixed(1)}" fill="${INKS.red}"/>` : '';
        if (!(M.reduced && t >= STAB.hi2)) add('sign2', s2.svg + struck, J(Z, Tr(W * X.bash, y2), off2, t >= STAB.hi1 && t < STAB.hi1 + 0.3 && !M.reduced ? `rotate(${(-8 * Math.exp(-(t - STAB.hi1) * 10)).toFixed(2)})` : ''));
      }
    }
  }
  // TODO planned it ("600 h?"): points at its sign, deflates when it is struck
  add('c-todo', agent('todo', wound(drop({ x: W * X.todo, y: gtop, s: sc, expr: t >= STAB.hi1 ? 'crushed' : t >= STAB.sign2 ? 'triumph' : 'thinking', t: Math.floor(t * 6), armL: t >= STAB.sign2 && t < STAB.hi1 ? 120 : 20, armR: 20, ...(t >= STAB.hi1 ? { sy: 0.9, sx: 1.06 } : {}), hop: !M.reduced && t >= STAB.sign2 && t < STAB.hi1 ? beatHop(tq, STAB.sign2, STAB.hi1, 50) : 0 }, 3))), Z);
  // FORK refuses to guess: turns its back on the board, arms folded, head shake
  {
    const refusing = t >= STAB.refuse;
    const shake = refusing && !M.reduced && t < STAB.refuse + 0.4 ? Math.sin((t - STAB.refuse) * 30) : 0;
    add('c-fork', agent('fork', wound(drop({ x: W * X.fork, y: gtop, s: sc, flip: refusing, turn: refusing ? 1 : 0, expr: refusing ? 'side' : 'smug', look: refusing ? -0.8 + 0.6 * shake : 0, armL: refusing ? 70 : 10, armR: refusing ? 70 : 10 }, 1))), Z);
  }
  add('c-patch', agent('patch', wound(drop({ x: W * X.patch, y: gtop, s: scS * 1.05, expr: t >= STAB.hi2 ? 'wide' : 'neutral', look: -1, hop: M.reduced ? 0 : beatHop(tq, STAB.sign1, STAB.sign2, 50) }, 4))), Z);
  return { ground: INK, items, brand: brandOn(t), fg: PAPER };
}

// ================================================================== C · ≈ 994 (12.0–18.0): one hero, 41 days that complete, one near-miss in near-silence
function revealGeom(L, D) {
  const W = L.W, H = L.H;
  const unit = numeral('≈', 0, 0, 50).width + 4 + numeral(D.hoursStr, 0, 0, 100).width;
  const size = Math.min(H * 0.8, ((W * 0.86) / unit) * 100);
  const aw = numeral('≈', 0, 0, size * 0.5).width, nw = numeral(D.hoursStr, 0, 0, size).width;
  const total = aw + size * 0.04 + nw;
  const x = (W - total) / 2;
  return { size, ax: x, nx: x + aw + size * 0.04, base: H * 0.5 + size * 0.36, cx: W / 2, cy: H * 0.5 };
}
function fieldGeom(L) {
  const P = L.P, W = L.W, H = L.H;
  const cols = P ? 25 : 50, rows = 1000 / cols;
  const gx = P ? 40 : 80, gw = W - gx * 2, gy = P ? H * 0.3 : H * 0.34, gh = P ? H * 0.5 : H * 0.5;
  return { cols, rows, gx, gy, cw: gw / cols, ch: gh / rows };
}
function daysGeom(L, n) {
  const P = L.P, W = L.W, H = L.H, cols = 7, rowsN = Math.ceil(n / cols);
  const gh = P ? H * 0.42 : H * 0.62, c = Math.min(gh / rowsN, (P ? W * 0.7 : W * 0.32) / cols);
  return { cols, rowsN, c, gx0: P ? W - cols * c - 50 : W * 0.62, gy0: P ? H * 0.36 : H * 0.26 };
}
export function sixRow(L, n) {
  const P = L.P, W = L.W, H = L.H;
  const c = P ? 110 : 96, gap = P ? 18 : 16;
  const w = n * c + (n - 1) * gap;
  return { x: P ? (W - w) / 2 : W * 0.6 - w / 2 + 40, y: P ? H * 0.5 : H * 0.72, c, gap, w };
}
function reveal(t, tq, L, D, M) {
  const P = L.P, W = L.W, H = L.H;
  const items = [];
  const add = (k, svg, tf, op) => items.push({ k, svg, tf, op });
  const dt = t - STAB.reveal;
  const impact = M.reduced ? 0 : dt < F ? 1 : dt < 2 * F ? 2 : 0;
  const gap = Math.max(0, 1000 - D.hoursR);
  const phase = t < STAB.push ? 'num' : t < STAB.days ? 'nine' : t < STAB.split ? 'days' : t < STAB.field ? 'split' : t < STAB.closeCut ? 'field' : 'close';
  const ground = impact === 1 ? YEL : impact === 2 ? INK : BLUE;
  const loud = t < 15.3; // the chorus; the near-miss plays in near-silence
  const kick = M.reduced || !loud ? 0 : beatKick(t, STAB.hours, 15.3);
  const accent = (a) => (t >= a && t < a + 0.4 ? Math.exp(-(t - a) * 10) : 0);
  // a quiet rhythm layer under every hold: the cell pattern breathes on the beat even in the near-silence
  if (!impact) { const pat = cellPattern(L, t, PAPER, 0.05, M.reduced ? 0.05 : loud ? 0.22 : 0.09); add('bpat', pat.dim); add('bpat-hot', pat.hot); }

  if (phase === 'num') {
    const fill = impact === 1 ? INK : impact === 2 ? YEL : PINK;
    const scaleIn = M.reduced ? 1 : t < STAB.color ? 1.16 : 1 + 0.16 * (1 - spring(t - STAB.color, { freq: 2.4, zeta: 0.4 }));
    const pump = M.reduced ? 1 : 1 + 0.07 * kick;
    const off = M.reduced ? 12 : 4 + 12 * (1 - Math.exp(-dt * 3)) + 12 * kick;
    let boxes = [], numTf = '';
    if (!P) {
      const G = revealGeom(L, D);
      const n = numeral(D.hoursStr, G.nx, G.base, G.size, { fill });
      boxes = n.boxes;
      numTf = S(G.cx, G.cy, scaleIn * pump);
      const ap = numeral('≈', G.ax, G.base - G.size * 0.2, G.size * 0.5, { fill });
      if (!impact) add('num-plate', numeral(D.hoursStr, G.nx, G.base, G.size, { fill: YEL }).svg + numeral('≈', G.ax, G.base - G.size * 0.2, G.size * 0.5, { fill: YEL }).svg, J(numTf, Tr(off, off * 0.6)));
      add('num', ap.svg + n.svg, numTf);
    } else {
      // portrait: "≈" set as its own word left of the first digit's mid-height, never above a digit (no accent reading)
      const size = W * 0.62;
      const rows = [[D.hoursStr[0], 0.3, 0.44, 0], [D.hoursStr[1], 0.42, 0.65, 2 / 12], [D.hoursStr[2], 0.18, 0.86, 4 / 12]];
      let svg = '';
      rows.forEach(([d, fx, fy, delay]) => {
        if (!d) return;
        const a = STAB.reveal + (M.reduced ? 0 : delay);
        if (t < a && !impact) { boxes.push(null); return; }
        const x = W * fx, b = H * fy;
        const k = (M.reduced ? 1 : t < a + 2 * F ? 1.16 : 1 + 0.16 * (1 - spring(t - a - 2 * F, { freq: 2.4, zeta: 0.4 }))) * pump;
        const r = numeral(d, x, b, size, { fill });
        svg += `<g transform="${S(x + size * 0.3, b - size * 0.36, k)}">${impact ? '' : numeral(d, x + off, b + off * 0.6, size, { fill: YEL }).svg}${r.svg}</g>`;
        boxes.push(r.boxes[0]);
      });
      const as = size * 0.42, axx = W * 0.04, ay = H * 0.44 - size * 0.24;
      svg = (impact ? '' : numeral('≈', axx + off * 0.6, ay + off * 0.4, as, { fill: YEL }).svg) + numeral('≈', axx, ay, as, { fill }).svg + svg;
      add('num', svg);
    }
    if (t >= STAB.hours && !impact) {
      const hsz = P ? 140 : 170, hx = P ? W - 48 : W - 120, hy = P ? H * 0.965 : H - 70;
      add('hours', T(hx, hy, 'hours', { cls: 'ax', size: hsz, fill: PAPER, anchor: 'end', ls: -0.02 }), S(hx - hsz, hy - hsz * 0.35, M.reduced ? 1 : landOver(t, STAB.hours, 0.08)));
    }
    const sil = impact ? { silhouette: impact === 1 ? INK : YEL } : {};
    const imp = (id) => (impact ? IMPACT[id] : {});
    const [d1, d2, d4] = boxes;
    if (d1) {
      const hH = d1.bottom - d1.top;
      const pp = M.reduced ? 1 : sp(tq, STAB.reveal + 1 / 12, { freq: 3, zeta: 0.45 });
      add('patch', agent('patch', { x: d1.cx - 6, y: d1.top + hH * 0.52 + 80 * (1 - pp), s: P ? 0.44 : 0.46, expr: 'wide', mouth: 'o', armL: 150, armR: 150, hop: M.reduced ? 0 : beatHop(tq, STAB.hours, STAB.push, 110, 2 / 12), ...imp('patch'), ...sil }), numTf);
    }
    if (d2) {
      const gx = P ? W * 0.86 : d2.cx + (d2.bottom - d2.top) * 0.3, gy = P ? H * 0.6 : d2.bottom - 6;
      const fall = M.reduced ? 84 : 84 * E.outBack(clamp((tq - (STAB.reveal + 1 / 12)) / 0.25));
      add('grep', agent('grep', { x: gx, y: gy, s: P ? 0.5 : 0.62, expr: dt < 0.5 ? 'tiny' : 'error', lean: -fall, turn: 1, flip: P, armL: 160, armR: 160, keyline: impact ? 0 : 6, ...imp('grep'), ...sil }), numTf);
    }
    if (d4) add('fork', agent('fork', { x: d4.x0 + (d4.x1 - d4.x0) * 0.42, y: d4.top + 2, s: 0.5, expr: 'smug', lean: -8, ...imp('fork'), ...sil }), numTf);
    {
      const bigS = P ? 1.1 : 1.55;
      let o;
      if (!M.reduced && tq < STAB.hours) { const p = clamp((tq - STAB.color) / (STAB.hours - STAB.color)); o = { x: lerp(W * 1.1, W * 0.17, E.outCubic(p)), y: H * lerp(0.35, 1.0, p * p) + 40, s: bigS, ...pose(p < 0.4 ? 'launch' : 'air') }; }
      else { o = { x: W * (P ? 0.2 : 0.13), y: P ? H + 20 : H + 40, s: bigS, expr: 'triumph', armL: 150, armR: 150, lean: 8 }; if (!M.reduced) o.hop = beatHop(tq, STAB.hours + B(1), STAB.push, 60); }
      if (!impact) add('bash', agent('bash', o));
      else add('bash', agent('bash', { ...o, x: W * 0.88, y: H * 0.45, s: bigS, ...IMPACT.bash, ...sil }));
    }
  } else if (phase === 'nine') {
    // ---- PATCH trapped in the 9's counter: a cut-in, then a slow push while it pouts on the beat
    const NINE = { cx: 421.5, cy: 467, rx: 140.5, ry: 81 };
    const size = P ? (W * 0.42) / (NINE.rx / 1000) : 2600 * (H / 1080), k = size / 1000;
    const push = M.reduced ? 1 : 1 + 0.16 * seg(t, STAB.push, STAB.days, E.inOutCubic);
    const punch = M.reduced ? 1 : (1 + 0.18 * (1 - spring(t - STAB.push, { freq: 3, zeta: 0.5 })) + 0.07 * kick) * push;
    const cx = W / 2, cy = H * (P ? 0.46 : 0.5);
    const gx = cx - NINE.cx * k, base = cy + NINE.cy * k, off = M.reduced ? 26 : 22 + 40 * kick;
    add('nine', numeral(D.hoursStr[0], gx + off, base + off * 0.8, size, { fill: YEL }).svg + numeral(D.hoursStr[0], gx, base, size, { fill: PINK }).svg, S(cx, cy, punch));
    const rx = NINE.rx * k, ry = NINE.ry * k;
    const di = M.reduced ? 0 : Math.floor((tq - STAB.push) / B(1) + 1e-6) % 3;
    const o = [
      { sx: 1.12, sy: 0.86, armL: 84, armR: 84, expr: 'indignant', crestRot: -22 },
      { sx: 1.18, sy: 0.8, armL: 90, armR: 78, expr: 'indignant', crestRot: -30, lean: -5, look: 0.4 },
      { sx: 1.08, sy: 0.9, armL: 80, armR: 88, expr: 'determined', mouth: 'pout', crestRot: -16, lean: 4, look: -0.5, lookY: -0.3 },
    ][di];
    add('patch', `<clipPath id="nine-ctr"><ellipse cx="${cx}" cy="${cy}" rx="${rx.toFixed(1)}" ry="${ry.toFixed(1)}"/></clipPath><g clip-path="url(#nine-ctr)"><rect x="${(cx - rx).toFixed(1)}" y="${(cy - ry).toFixed(1)}" width="${(rx * 2).toFixed(1)}" height="${(ry * 2).toFixed(1)}" fill="${BLUE}"/>${agent('patch', { x: cx + 6, y: cy + ry + 6, s: 2.55 * (size / 2600), cu: true, ...o })}</g>`, S(cx, cy, punch));
  } else if (phase === 'days' || phase === 'split') {
    // ---- 14.0 "That's ≈ 41 days.": the grid completes (all 41 cells) and holds; 15.0 each day splits into hour-cells that pour into the 1,000 field
    const n = D.days, Dg = daysGeom(L, n);
    const pump = M.reduced ? 1 : 1 + 0.07 * kick + 0.12 * accent(STAB.days);
    const rowT = B(0.5);
    const row = M.reduced ? Dg.rowsN : Math.min(Dg.rowsN, Math.floor((t - STAB.days) / rowT + 1e-6) + 1);
    const inRow = M.reduced ? Dg.cols : Math.min(Dg.cols, Math.floor(((t - STAB.days) % rowT) / F) + 1);
    const lit = M.reduced || t - STAB.days >= Dg.rowsN * rowT ? n : Math.min(n, (row - 1) * Dg.cols + inRow);
    const lx = P ? 48 : 64, ly = P ? H * 0.2 : H * 0.3;
    const ts = P ? fitSize(D.lines.daysLine, 'ax', W * 0.8) : fitSize(D.lines.daysLine, 'ax', W * 0.5);
    const lineOp = phase === 'split' ? 1 - clamp((t - STAB.split) / 0.2) : 1;
    add('d-line', T(lx, ly, D.lines.daysLine, { cls: 'ax', size: ts, fill: PAPER }), S(lx, ly, pump), lineOp);
    if (phase === 'days') {
      let on = '', off = '';
      for (let i = 0; i < n; i++) { const p = cellPath(Dg.gx0 + (i % Dg.cols) * Dg.c, Dg.gy0 + Math.floor(i / Dg.cols) * Dg.c, Dg.c * 0.82, Dg.c * 0.82); if (i < lit) on += p; else off += p; }
      add('d-cells', `<path d="${off}" fill="${PAPER}" opacity="0.18"/><path d="${on}" fill="${YEL}"/>`, S(Dg.gx0 + (Dg.cols * Dg.c) / 2, Dg.gy0 + (Dg.rowsN * Dg.c) / 2, pump));
      const done = lit >= n;
      const ry = Dg.gy0 + (Math.min(row, Dg.rowsN) - 1) * Dg.c + Dg.c * 0.82;
      const sweep = M.reduced ? 0 : ((t - STAB.days) % rowT) / rowT;
      const uu = P ? W / 1080 : H / 1080;
      add('grep', agent('grep', { keyline: 5, x: Dg.gx0 - Dg.c * 0.7, y: done ? Dg.gy0 + Dg.rowsN * Dg.c : ry, s: 0.62 * uu, expr: done ? 'happy' : 'squint', turn: 1, look: -1 + 2 * sweep, hop: done && !M.reduced ? beatHop(tq, STAB.days + 1, STAB.split, 60) : 0 }));
      const hopT = M.reduced ? 0 : 70 * Math.sin(Math.PI * clamp(((t - STAB.days) % rowT) / rowT));
      add('todo', agent('todo', { x: P ? W * 0.2 : W * 0.24, y: P ? H * 0.95 : H * 0.96, s: 1.0 * uu, expr: done ? 'triumph' : 'determined', armR: Math.floor((t - STAB.days) / rowT) % 2 ? 160 : 40, hop: done ? (M.reduced ? 0 : beatHop(tq, STAB.days + 1, STAB.split, 90)) : hopT, cu: true }));
    } else {
      // match cut 2: every day cell splits into a 4×6 block of hour-cells, then the hours pour into the 1,000 field
      const Fg = fieldGeom(L);
      const sub = M.reduced ? 1 : clamp((t - STAB.split) / B(0.5));
      const pour = M.reduced ? 1 : E.inOutCubic(clamp((t - STAB.split - B(0.5)) / (STAB.field - STAB.split - B(0.5))));
      let d = '';
      const dc = Dg.c * 0.82;
      for (let h = 0; h < D.hoursR; h++) {
        const day = Math.min(n - 1, Math.floor(h / 24)), hh = h % 24;
        const dx = Dg.gx0 + (day % Dg.cols) * Dg.c, dy = Dg.gy0 + Math.floor(day / Dg.cols) * Dg.c;
        const sx = dx + (hh % 4) * (dc / 4), syy = dy + Math.floor(hh / 4) * (dc / 6);
        const fx = Fg.gx + (h % Fg.cols) * Fg.cw, fy = Fg.gy + Math.floor(h / Fg.cols) * Fg.ch;
        const shrink = 1 - 0.3 * sub;
        d += cellPath(lerp(sx, fx, pour), lerp(syy, fy, pour), lerp((dc / 4) * shrink, Fg.cw * 0.78, pour), lerp((dc / 6) * shrink, Fg.ch * 0.78, pour));
      }
      const pop = M.reduced ? 1 : 1 + 0.22 * Math.exp(-(t - STAB.split) * 9);
      add('split', `<path d="${d}" fill="${PINK}"/>`, S(Dg.gx0 + (Dg.cols * Dg.c) / 2, Dg.gy0 + (Dg.rowsN * Dg.c) / 2, pop * (1 - pour) + pour));
    }
  } else if (phase === 'field') {
    // ---- 15.5: the 1,000-cell field, six empty; the near-miss lands in near-silence
    const Fg = fieldGeom(L);
    let on = '', emp = '';
    for (let i = 0; i < 1000; i++) { const r = Math.floor(i / Fg.cols), c = i % Fg.cols; const p = cellPath(Fg.gx + c * Fg.cw, Fg.gy + r * Fg.ch, Fg.cw * 0.78, Fg.ch * 0.78); if (i < D.hoursR) on += p; else emp += p; }
    const blink = M.reduced || t < STAB.six || Math.floor((t - STAB.six) * 6) % 2 === 0;
    add('f-cells', `<path d="${on}" fill="${PINK}"/>`);
    add('f-empty', `<path d="${emp}" fill="none" stroke="${PAPER}" stroke-width="4"/>`, '', blink ? 1 : 0.35);
    if (D.lines.gap && t >= STAB.six) {
      const s = M.reduced ? 1 : landOver(t, STAB.six, 0.12);
      if (P) {
        const [l1, l2] = D.lines.gap.includes(' of ') ? [D.lines.gap.split(' of ')[0] + ' of', D.lines.gap.split(' of ')[1]] : [D.lines.gap, ''];
        const ts = fitSize(l1, 'ax', W * 0.8);
        add('f-line', T(48, H * 0.1 + ts * 0.75, l1, { cls: 'ax', size: ts, fill: PAPER }) + (l2 ? T(48, H * 0.1 + ts * 1.8, l2, { cls: 'ax', size: ts, fill: PAPER }) : ''), S(48, H * 0.12, s));
      } else {
        const ts = fitSize(D.lines.gap, 'ax', W * 0.74);
        add('f-line', T(64, H * 0.08 + ts * 0.75, D.lines.gap, { cls: 'ax', size: ts, fill: PAPER }), S(64, H * 0.2, s));
      }
    }
    // BASH tiptoes toward the empty cells in the quiet
    const lastR = Math.floor(999 / Fg.cols), ex = Fg.gx + (999 % Fg.cols) * Fg.cw, ey = Fg.gy + lastR * Fg.ch + Fg.ch;
    const p = M.reduced ? 1 : seg(t, STAB.field, STAB.closeCut, E.inOutCubic);
    add('bash', agent('bash', { x: lerp(W * 0.08, ex - (P ? 160 : 260), p), y: ey + (P ? 60 : 40), s: P ? 0.7 : 0.8, expr: p >= 0.95 ? 'wide' : 'determined', hop: M.reduced ? 0 : 18 * Math.abs(Math.sin(t * 9)), lean: -6 }));
  } else {
    // ---- 16.0–18.0: BASH's "So close." close-up in near-silence; FORK pulls the cord at 17.667; the lights go down at 18.0
    const k = (H * (P ? 0.42 : 0.62)) / 190;
    const second = M.reduced || tq >= STAB.closeCut + 1 / 12;
    // the nose barely sags (the old droop read as a tongue on the chin)
    let o = { x: W * (P ? 0.46 : 0.25), y: H * 0.86, s: P ? (W * 0.8) / 206 : k, ...pose(second ? 'soClose2' : 'soClose'), droop: second ? 6 : 3, point: 0, armL: 0, armR: 0, turn: 0.2, cu: true };
    if (t >= STAB.pickup) o = { ...o, expr: t >= STAB.pickup + 1 / 12 ? 'shut' : 'half', lookY: 0.7 };
    add('bash', noFrontArm(agent('bash', o)));
    const sx = P ? 48 : W * 0.52;
    const bigS = P ? fitSize('So close.', 'ax', W * 0.78) : fitSize('So close.', 'ax', W * 0.38);
    const yTop = P ? H * 0.08 : H * 0.18;
    if (t >= STAB.close) add('c-line', T(sx, yTop + bigS * 0.75, 'So close.', { cls: 'ax', size: bigS, fill: PAPER, ls: -0.02 }), S(sx, yTop + bigS * 0.4, M.reduced ? 1 : landOver(t, STAB.close, 0.06)));
    if (D.oneMoreNight) {
      const R = sixRow(L, gap);
      const blink = M.reduced || Math.floor((t - STAB.closeCut) * 3) % 2 === 0;
      let e = '';
      for (let i = 0; i < gap; i++) e += `<rect x="${(R.x + i * (R.c + R.gap)).toFixed(1)}" y="${R.y.toFixed(1)}" width="${R.c}" height="${R.c}" fill="none" stroke="${PAPER}" stroke-width="6"/>`;
      add('six', e, '', blink ? 1 : 0.55);
    }
    // match cut 3: a cord drops into frame and FORK pulls it on the last beat before the night
    if (t >= STAB.cord) {
      const cx = W * (P ? 0.93 : 0.95);
      const uu = P ? W / 1080 : H / 1080;
      const pull = M.reduced ? 1 : seg(t, 17.8, 17.9, E.inCubic);
      const len = (H - 266 * 0.9 * uu - 40) * Math.min(1, (t - STAB.cord) / (3 * F)) + 80 * pull;
      add('cord', `<rect x="${(cx - 3).toFixed(1)}" y="-10" width="6" height="${(len + 10).toFixed(1)}" fill="${PAPER}"/><circle cx="${cx}" cy="${(len + 14).toFixed(1)}" r="16" fill="${PAPER}"/>`);
      add('fork-cord', agent('fork', { x: cx - 30 * uu, y: len + 20 + 266 * 0.9 * uu, s: 0.9 * uu, expr: pull > 0 ? 'determined' : 'smug', armL: 175, armR: 10, flip: true, sy: 1 - 0.12 * pull, sx: 1 + 0.08 * pull }));
    }
  }
  if (t >= STAB.pickup && phase === 'close') add('dim', rect(-20, -20, W + 40, H + 40, INK, 0.12 * (M.reduced ? 1 : E.inQuad(clamp((t - STAB.pickup) / B(1))))));
  const groundOut = !impact && phase !== 'close' && !M.reduced && kick > 0 ? mixHex(BLUE, '#FFFFFF', 0.11 * kick) : ground;
  return { ground: groundOut, items, brand: false, fg: impact === 1 ? INK : PAPER, impact };
}

// ================================================================== D · THE NIGHT (18.0–25.333): one job, the clock and the sleeping agents
const mins = (s) => { const [h, m] = s.split(':').map(Number); return h * 60 + m; };
// elapsed minutes: each HOUR CHANGE on the clock lands on one of six downbeats
function nightKnots(D) {
  const start = mins(D.night.start), total = D.night.minutes;
  const toHour = (60 - (start % 60)) % 60 || 60;
  const hourEls = [0, 1, 2, 3, 4, 5].map((k) => toHour + 60 * k).filter((v) => v < total);
  const times = [STAB.h1, STAB.h2, STAB.h3, STAB.h4, STAB.h5, STAB.h6];
  return { total, knots: [[STAB.run, 0], ...hourEls.map((v, i) => [times[i], v]), [22.9, total - 1], [STAB.shutter, total]], hits: hourEls.map((_, i) => times[i]) };
}
function nightElapsed(t, K) {
  const k = K.knots;
  if (t <= k[0][0]) return 0;
  for (let i = 1; i < k.length; i++) if (t < k[i][0]) { const [a, va] = k[i - 1], [b, vb] = k[i]; return va + (vb - va) * E.inOutCubic((t - a) / (b - a)); }
  return K.total;
}
const OFF_ORDER = ['todo', 'patch', 'grep', 'bash']; // one switches off per hour hit; FORK never does
const CONTACT = '#121436';
const angleTo = (x, y, L) => (Math.atan2(L.y - y, L.x - x) * 180) / Math.PI;
function night(t, tq, L, D, M) {
  const P = L.P, W = L.W, H = L.H;
  const items = [];
  const add = (k, svg, tf, op) => items.push({ k, svg, tf, op });
  const lightsCut = t >= STAB.cut;
  const ending = t >= STAB.end;
  const ground = ending || lightsCut ? DARK : NIGHT;
  const uP = P ? W / 1080 : H / 1080;
  if (!D.night) return { ground, items, brand: false, fg: YEL };
  const K = nightKnots(D);
  const gapN = 1000 - D.hoursR;
  if (t < STAB.stage) {
    // 18.0–18.333: the lights are down; BASH sits as one flat navy silhouette (no double image), the cord swings
    const k = (H * (P ? 0.42 : 0.62)) / 190;
    add('bash', noFrontArm(agent('bash', { x: W * (P ? 0.46 : 0.25), y: H * 0.86, s: P ? (W * 0.8) / 206 : k, ...pose('soClose2'), droop: 6, point: 0, armL: 0, armR: 0, turn: 0.2, silhouette: '#15183F' })));
    if (D.oneMoreNight) { const R = sixRow(L, gapN); let e = ''; for (let i = 0; i < gapN; i++) e += `<rect x="${(R.x + i * (R.c + R.gap)).toFixed(1)}" y="${R.y.toFixed(1)}" width="${R.c}" height="${R.c}" fill="none" stroke="${PAPER}" stroke-width="6"/>`; add('six', e); }
    const sw = M.reduced ? 0 : 10 * Math.sin((t - STAB.night) * 18) * Math.exp(-(t - STAB.night) * 4);
    const cx2 = W * (P ? 0.93 : 0.95);
    add('cord', `<rect x="${(cx2 - 3).toFixed(1)}" y="-10" width="6" height="${(H - 266 * 0.9 * uP + 60).toFixed(1)}" fill="${PAPER}" opacity="0.5"/>`, `rotate(${sw.toFixed(2)} ${cx2} 0)`);
    return { ground, items, brand: false, fg: YEL };
  }
  const truck = M.reduced ? 0 : lerp(P ? 24 : 50, P ? -24 : -50, seg(t, STAB.stage, STAB.cut, E.inOutCubic));
  const par = (f) => Tr(truck * f, 0);
  const clockCx = W / 2, size = P ? W * 0.25 : H * 0.27, base = P ? H * 0.34 : H * 0.44;
  const Lk = { x: clockCx, y: base - size * 0.36 };
  const el = nightElapsed(t, K);
  const hitsDone = K.hits.filter((a) => tq >= a).length;
  // riso-yellow halftone pool (flat dots, no translucent mud); it tightens with each hour
  if (!lightsCut) {
    const rx = (P ? W * 0.5 : W * 0.42) * (1 - 0.06 * hitsDone), ry = (P ? H * 0.16 : H * 0.24) * (1 - 0.06 * hitsDone);
    const cxp = W / 2, cyp = P ? H * 0.74 : H * 0.82, stepD = P ? 30 : 34;
    let dots = '';
    for (let yy = cyp - ry; yy <= cyp + ry; yy += stepD * 0.6) for (let xx = cxp - rx; xx <= cxp + rx; xx += stepD) {
      const q = ((xx - cxp) / rx) ** 2 + ((yy - cyp) / ry) ** 2;
      if (q > 1) continue;
      const r = (1 - q) * stepD * 0.24;
      if (r > 0.8) dots += `M${(xx + r).toFixed(1)} ${yy.toFixed(1)}a${r.toFixed(1)} ${r.toFixed(1)} 0 1 0 ${(-2 * r).toFixed(1)} 0a${r.toFixed(1)} ${r.toFixed(1)} 0 1 0 ${(2 * r).toFixed(1)} 0`;
    }
    add('pool', `<path d="${dots}" fill="${YEL}"/>`, par(0.6));
  }
  const SEATS = P
    ? { grep: [0.2, 0.66, 0.95], patch: [0.8, 0.66, 0.95], todo: [0.16, 0.9, 1.3], bash: [0.82, 0.92, 1.35], fork: [0.5, 0.8, 1.15] }
    : { grep: [0.3, 0.76, 0.95], patch: [0.72, 0.76, 0.95], todo: [0.1, 1.0, 1.35], bash: [0.9, 1.0, 1.4], fork: [0.5, 0.94, 1.1] };
  const snap = tq >= STAB.shutter && !lightsCut;
  const order = Object.keys(SEATS).sort((a, b) => SEATS[a][1] - SEATS[b][1]);
  for (const id of order) {
    const [fx, fy, sc0] = SEATS[id];
    const o = { x: W * fx, y: H * fy, s: sc0 * uP, cam: 'high', flip: fx > 0.5 };
    const ang = angleTo(o.x, o.y - CAST[id].height * o.s * 0.5, Lk);
    if (id === 'fork') {
      if (ending) continue;
      let d;
      if (!lightsCut) d = { ...FORK_DARK[tq >= STAB.h6 ? 1 : 0], acc: ['baton'], armR: snap ? 160 : 130, armL: 30, turn: 0.5, colorway: { color: INK, shade: '#2C2C36', eye: YEL } };
      else { const fi = M.reduced ? (t >= STAB.turn ? 3 : 0) : tq < STAB.turn ? 0 : Math.min(3, Math.floor((tq - STAB.turn) * 12 + 1e-6) + 1); d = { ...FORK_TURN[fi], sit: true, eyesOnly: true, eyeColor: YEL }; }
      if (snap) d = { ...d, expr: 'snap' };
      add('c-fork', agent('fork', { ...o, contact: lightsCut ? null : CONTACT, ...d, lit: d.eyesOnly ? undefined : { angle: ang, k: d.litK ?? 0.8, shadow: '#0A0A12' } }), par(1), t >= STAB.collapse && !M.reduced ? 1 - clamp((t - STAB.collapse) / 0.2) : 1);
      continue;
    }
    if (ending) continue;
    const idx = OFF_ORDER.indexOf(id), hourAt = K.hits[idx] ?? 99;
    let di = M.reduced ? (t >= hourAt ? 3 : 0) : tq >= hourAt ? Math.min(3, 1 + Math.floor((tq - hourAt) * 12 + 1e-6)) : 0;
    if (snap) di = 3;
    const d = SWITCH_OFF[id][di];
    let svg;
    if (lightsCut) svg = agent(id, { ...o, ...d, silhouette: '#121433' });
    else if (snap) svg = agent(id, { ...o, ...d, expr: 'snap', mouth: '', lookY: -0.2, lit: { angle: ang, k: 0 }, eyeColor: PAPER, contact: CONTACT });
    else svg = agent(id, { ...o, ...d, t: Math.floor(t * 6), lit: { angle: ang, k: d.litK }, eyeColor: d.litK === 0 ? OFF_EYE : undefined, contact: CONTACT });
    add('c-' + id, svg, par(id === 'bash' || id === 'todo' ? 1.5 : 1));
  }
  // ---- the clock: a real reel. Minutes blur between hits; each hour change is a 2-frame flip + knock on its beat; 03:58 lands with the invert
  if (!ending) {
    const cell = size * 0.78, colW = size * 0.3, capH = 0.736 * size;
    const invert = !M.reduced && t >= STAB.shutter && t < STAB.shutter + 2 * F;
    const digitFill = invert ? NIGHT : YEL;
    const total4 = cell * 4 + colW;
    let parts = '';
    if (invert) parts += rect(clockCx - total4 * 0.62, base - capH * 1.35, total4 * 1.24, capH * 1.7, YEL);
    const glyph = (ch, xx, syy = 1) => { const w = numeral(ch, 0, 0, size).width; const g = numeral(ch, xx + (cell - w) / 2, base, size, { fill: digitFill }).svg; return syy === 1 ? g : `<g transform="translate(0 ${(base - capH / 2).toFixed(1)}) scale(1 ${syy}) translate(0 ${(-(base - capH / 2)).toFixed(1)})">${g}</g>`; };
    const startM = mins(D.night.start), mNow = startM + el;
    const hh = Math.floor(mNow / 60) % 24, mm = Math.min(59, Math.floor(mNow - Math.floor(mNow / 60) * 60 + 1e-6));
    const mRate = (nightElapsed(t + F, K) - el) * 30;
    const hitNow = K.hits.find((a) => t >= a && t < a + 2 * F);
    let x = clockCx - total4 / 2;
    const hd = [Math.floor(hh / 10), hh % 10];
    for (let i = 0; i < 4; i++) {
      if (i === 2) { const cx = x + colW / 2, bw = size * 0.1, bh = size * 0.155; parts += rect(cx - bw / 2, base - capH * 0.78, bw, bh, digitFill) + rect(cx - bw / 2, base - capH * 0.36, bw, bh, digitFill); x += colW; }
      if (i < 2) parts += glyph(String(hd[i]), x, hitNow && !M.reduced ? 0.72 : 1); // the hour flips on its beat (a shallow flip: a deep one strobes)
      else {
        // minutes blur: while the reel runs fast each digit is ONE glyph, stretched, stepping on 8ths (never overprinted)
        const fast = !M.reduced && mRate > 40 && t >= STAB.run && t < 22.9;
        if (fast) { const t8 = Math.floor(t / B(0.5) + 1e-6) * B(0.5); const m8 = startM + nightElapsed(t8, K); const mm8 = Math.floor(m8 - Math.floor(m8 / 60) * 60); parts += glyph(String(i === 2 ? Math.floor(mm8 / 10) : mm8 % 10), x, 1.25); }
        else parts += glyph(String(i === 2 ? Math.floor(mm / 10) : mm % 10), x);
      }
      x += cell;
    }
    let knock = 0;
    for (const a of K.hits) if (t >= a && t < a + 0.3) knock = 0.1 * Math.exp(-(t - a) * 12);
    if (t >= STAB.shutter) knock = 0.05 * (1 - spring(t - STAB.shutter, { freq: 4, zeta: 0.5 }));
    // match cut 4 (24.833 → 25.333): the 03:58 collapses into the user's cursor on the end card
    let col = '';
    if (t >= STAB.collapse && !M.reduced) {
      const p = E.inCubic(clamp((t - STAB.collapse) / (STAB.end - STAB.collapse)));
      const tgt = endCursor(L, D);
      const sx = lerp(1, tgt.w / total4, p), syy = lerp(1, tgt.h / capH, p);
      const cxNow = lerp(clockCx, tgt.x + tgt.w / 2, p), cyNow = lerp(base - capH / 2, tgt.y - tgt.h / 2, p);
      col = `translate(${cxNow.toFixed(1)} ${cyNow.toFixed(1)}) scale(${sx.toFixed(4)} ${syy.toFixed(4)}) translate(${(-clockCx).toFixed(1)} ${(-(base - capH / 2)).toFixed(1)})`;
      if (p > 0.6) parts = rect(clockCx - total4 / 2, base - capH, total4, capH, mixHex(YEL, PINK, (p - 0.6) / 0.4));
    }
    const dolly = M.reduced ? 0 : 0.16 * seg(t, STAB.cut, STAB.collapse, E.inOutCubic);
    add('clock', parts, col || J(par(0.35), S(clockCx, base - size * 0.36, 1 + (M.reduced ? 0 : knock) + dolly)));
  }
  // ---- the six hour-cells: the real night fills one per hour hit; after 03:58 they become the hatched ghost of "one more night"
  if (D.oneMoreNight && !lightsCut) {
    const R = sixRow(L, gapN);
    const cs0 = P ? 96 : 76, gp0 = 14, w0 = gapN * cs0 + (gapN - 1) * gp0;
    const tx = clockCx - w0 / 2, ty = base + size * 0.3;
    const g = M.reduced ? 1 : seg(t, STAB.stage, STAB.stage + 0.5, E.inOutCubic);
    const ox = lerp(R.x, tx, g), oy = lerp(R.y, ty, g), cs = lerp(R.c, cs0, g), gp = lerp(R.gap, gp0, g);
    const ghost = t >= STAB.shutter;
    const filled = ghost ? gapN : Math.min(gapN, hitsDone);
    const hatch = (x0, y0, c) => { let d = ''; for (let q = 1; q <= 4; q++) { const a = (c * q) / 5; d += `M${(x0 + a).toFixed(1)} ${y0.toFixed(1)}L${x0.toFixed(1)} ${(y0 + a).toFixed(1)}M${(x0 + c).toFixed(1)} ${(y0 + a).toFixed(1)}L${(x0 + a).toFixed(1)} ${(y0 + c).toFixed(1)}`; } return `<path d="${d}" stroke="${YEL}" stroke-width="${(c * 0.07).toFixed(1)}" fill="none"/>`; };
    let e = '';
    for (let i = 0; i < gapN; i++) {
      const xx = ox + i * (cs + gp);
      const hitT = K.hits[Math.min(i, K.hits.length - 1)];
      const pop = !M.reduced && i === filled - 1 && !ghost && t - hitT < 0.4 ? 1 + 0.3 * Math.exp(-(t - hitT) * 10) : 1;
      const inner = i < filled ? (ghost ? hatch(xx, oy, cs) : rect(xx, oy, cs, cs, YEL)) : '';
      e += `<g transform="${S(xx + cs / 2, oy + cs / 2, pop) || 'translate(0 0)'}">${inner}<rect x="${xx.toFixed(1)}" y="${oy.toFixed(1)}" width="${cs.toFixed(1)}" height="${cs.toFixed(1)}" fill="none" stroke="${i < filled ? YEL : PAPER}" stroke-width="5"${ghost ? ` stroke-dasharray="${(cs * 0.18).toFixed(1)} ${(cs * 0.1).toFixed(1)}"` : ''}/></g>`;
    }
    add('six', e);
  }
  // ---- words: "Your longest night." + the date line hold until 03:58 lands; only then the hypothetical
  const tx = P ? 48 : 64, ty = P ? 130 : 100, s1 = P ? fitSize('Your longest night.', 'ax112', W - 96) : 72, ms = P ? 42 : 38;
  if (!lightsCut) {
    if (t < STAB.shutter || !D.lines.more) add('w1', T(tx, ty, D.lines.night, { cls: 'ax112', size: s1, fill: PAPER }) + (D.nightHeader ? T(tx, ty + s1 * 0.6 + ms * 1.4, D.nightHeader, { cls: 'monob', size: ms, fill: PAPER }) : ''));
    else {
      const s2 = P ? fitSize(D.lines.more[0], 'ax112', W - 96) : fitSize(D.lines.more[0], 'ax112', W * 0.5);
      add('w1', T(tx, ty, D.lines.more[0], { cls: 'ax112', size: s2, fill: PAPER }) + T(tx, ty + s2 * 1.1, D.lines.more[1], { cls: 'ax112', size: s2, fill: YEL }), '', M.reduced ? 1 : clamp((t - STAB.shutter) / (2 * F)));
    }
  }
  // ---- the end card (25.333 → 28.0): the line big, 03:58 yellow, the cursor on the beat, FORK blinks, the 話がある hanko stamps on the stinger
  if (ending && D.lines.talk) {
    const lay = endLayout(L, D);
    let svg = '';
    lay.lines.forEach(([str, x, y, fill]) => { svg += T(x, y, str, { cls: 'ax', size: lay.ls, fill }); });
    add('talk', svg);
    const on = M.reduced || Math.floor((t - STAB.end) / B(1) + 1e-6) % 2 === 0;
    const cur = endCursor(L, D);
    add('cursor', `<rect x="${cur.x.toFixed(1)}" y="${(cur.y - cur.h).toFixed(1)}" width="${cur.w.toFixed(1)}" height="${cur.h.toFixed(1)}" fill="${PINK}"/>`, '', on ? 1 : 0);
    const fblink = !M.reduced && ((t >= STAB.end && t < STAB.end + 2 * F) || (t >= STAB.end + B(4) && t < STAB.end + B(4) + 2 * F) || (t >= STAB.end + B(6) && t < STAB.end + B(6) + 2 * F));
    add('fork-eyes', agent('fork', { x: lay.eyes[0], y: lay.eyes[1], s: lay.eyes[2], ...FORK_TURN[3], sit: true, eyesOnly: true, eyeColor: YEL, ...(fblink ? { expr: 'blink' } : {}) }));
    const hs = lay.hanko[2], stamp = M.reduced ? 1 : 1 + 0.5 * (1 - spring(t - STAB.end, { freq: 4, zeta: 0.55 }));
    const hk = `<rect x="${(-hs / 2).toFixed(1)}" y="${(-hs / 2).toFixed(1)}" width="${hs.toFixed(1)}" height="${hs.toFixed(1)}" rx="${(hs * 0.08).toFixed(1)}" fill="${INKS.red}"/><rect x="${(-hs * 0.42).toFixed(1)}" y="${(-hs * 0.42).toFixed(1)}" width="${(hs * 0.84).toFixed(1)}" height="${(hs * 0.84).toFixed(1)}" fill="none" stroke="${DARK}" stroke-width="${(hs * 0.03).toFixed(1)}"/>` +
      [['話', -0.19, -0.04], ['が', 0.19, -0.04], ['あ', -0.19, 0.34], ['る', 0.19, 0.34]].map(([c, dx, dy]) => `<text class="dela" x="${(dx * hs).toFixed(1)}" y="${(dy * hs).toFixed(1)}" font-size="${(hs * 0.32).toFixed(1)}" fill="${DARK}" text-anchor="middle" lang="ja" data-ov="hanko">${c}</text>`).join('');
    add('hanko', hk, `translate(${lay.hanko[0].toFixed(1)} ${lay.hanko[1].toFixed(1)}) rotate(-8) scale(${stamp.toFixed(3)})`);
    add('mark', T(lay.mark[0], lay.mark[1], 'coauthored · npx coauthored', { cls: 'monob', size: lay.mark[2], fill: PAPER, op: 0.85 }));
  }
  return { ground, items, brand: false, fg: YEL };
}
function endLayout(L, D) {
  const P = L.P, W = L.W, H = L.H;
  const b = D.lines.talk.split(' about ')[1];
  if (P) {
    const ls = fitSize('to talk about', 'ax', W * 0.88);
    const x = 48, y0 = H * 0.42;
    return { ls, lines: [['We need', x, y0, PAPER], ['to talk about', x, y0 + ls * 1.05, PAPER], [b, x, y0 + ls * 2.25, YEL]], last: [x, y0 + ls * 2.25, b], eyes: [W * 0.5, H * 0.15 + 75 * 12 * (W / 1080), 12 * (W / 1080)], hanko: [W * 0.66, H * 0.74, W * 0.44], mark: [48, H - 80, 40] };
  }
  const ls = fitSize('We need to talk', 'ax', W * 0.7);
  const x = W * 0.06, y0 = H * 0.44;
  const wa = measure('about ', 'ax', ls) + ls * 0.1;
  return { ls, lines: [['We need to talk', x, y0, PAPER], ['about', x, y0 + ls * 1.02, PAPER], [b, x + wa, y0 + ls * 1.02, YEL]], last: [x + wa, y0 + ls * 1.02, b], eyes: [W * 0.84, H * 0.2 + 75 * 8 * (H / 1080), 8 * (H / 1080)], hanko: [W * 0.8, H * 0.7, H * 0.32], mark: [x, H - 60, 34] };
}
function endCursor(L, D) {
  const lay = endLayout(L, D);
  const [x, y, str] = lay.last;
  const w = lay.ls * 0.42, h = lay.ls * 0.74;
  return { x: x + measure(str, 'ax', lay.ls) + lay.ls * 0.12, y, w, h };
}

// ================================================================== frame
const on2 = (t) => Math.floor(t * 12 + 1e-6) / 12;
export const RM_KEYS = [0.2, 1.6, 2.2, 3.4, 4.1, 4.8, 5.2, 6.5, 8.2, 9.4, 9.6, 10.1, 10.4, 11.1, 11.6, 12.1, 12.8, 13.2, 14.6, 15.2, 15.6, 15.8, 16.1, 16.4, 17.7, 18.4, 19.2, 20.1, 20.7, 21.4, 22.1, 22.4, 22.7, 23.05, 24.1, 24.6, 25.4];
export function frameAt(t, L, D, M) {
  let tt = t;
  if (M.reduced) { let k = RM_KEYS[0]; for (const x of RM_KEYS) if (x <= t) k = x; tt = k; }
  const stop = !M.reduced && STOPS.find(([a, b]) => tt >= a && tt < b);
  if (stop) tt = stop[0] - 1e-3;
  const tq = M.reduced ? tt : on2(tt);
  const f = tt < STAB.hit ? opening(tt, tq, L, D, M) : tt < STAB.reveal ? guess(tt, tq, L, D, M) : tt < STAB.night ? reveal(tt, tq, L, D, M) : night(tt, tq, L, D, M);
  let cx = 0, cy = 0;
  if (!M.reduced) {
    const kick = (a, amp, dec) => { if (tt >= a && tt < a + 0.8) { const e = Math.exp(-(tt - a) * dec) * amp; cx += noise(a * 9 + (tt - a) * 34) * e; cy += noise(a * 5 + 40 + (tt - a) * 37) * e; } };
    // no kicks on high-contrast cell grids or the clock: shaking them reads as flashing (flash.mjs)
    kick(STAB.hit, 6, 12); kick(STAB.reveal, 30, 6); kick(STAB.shutter, 10, 10); kick(STAB.end, 8, 12);
  }
  return { ...f, cam: Tr(cx, cy), chrome: chrome(tt, L, f.brand, f.fg), grainSeed: Math.floor(tt * 12), tt };
}
export function captions(D) {
  const c = [[0, `Compacting ${D.yearStr}.`]];
  if (D.compactions > 0) c.push([STAB.c260, `/compact ×${D.compactions}. Your agents compacted their context ${D.compactions} times.`]);
  c.push([STAB.ourTurn, 'Our turn.'], [STAB.nowYear, 'Now we compact your year.'], [STAB.n295, `${D.activeDays} days with an agent open, ${D.window}.`], [STAB.one, 'One summary.']);
  c.push([STAB.hit, 'How many hours with your agents?'], [STAB.go, 'Go on. Guess.'], [STAB.sign1, `BASH guesses ${D.guesses[0]} hours.`], [STAB.sign2, `TODO guesses ${D.guesses[1]} hours.`], [STAB.refuse, 'FORK refuses to guess.'], [STAB.hi1, 'Higher.'], [STAB.hi2, 'Higher.']);
  c.push([STAB.reveal, `About ${D.hoursStr.replace('≈', '').trim()} hours.`], [STAB.days, D.lines.daysLine.replace('≈', 'about')]);
  if (D.lines.gap) c.push([STAB.six, D.lines.gap]);
  if (D.lines.gap) c.push([STAB.close, 'So close.']);
  if (D.night) c.push([STAB.stage, `${D.lines.night} ${D.nightHeader}. ${D.night.start} to ${D.night.end}.`]);
  if (D.lines.more) c.push([STAB.shutter, D.lines.more.join(' ')]);
  if (D.lines.talk) c.push([STAB.end, D.lines.talk]);
  return c;
}
export const DEFS = () => `<defs>${keylineDefs()}</defs>`;
