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
  grep: B(2), patch: 1.5, c260: 2.0, st1: B(8), st2: B(10), ourTurn: 4.0, blink: 4.5, n295: 5.0, n820: 5.5, crush: 6.0, one: B(19),
  rise: 7.24, gulp: 7.5, hit: 8.0, land: 8.0 + 4 / 30, tap: 9.5, guess: 10.0, g1: B(31), riser: 10.87, hi1: 11.0, g2: B(33.5), hi2: 11.5, wind: B(34.75),
  reveal: 12.0, color: 12.0 + 2 / 30, hours: B(38), push: B(38.75), days: 14.0, field: B(46), six: 16.0, dash: B(48.5), closeCut: B(50), close: 17.0, pickup: 17.61,
  night: 18.0, stage: B(55), roll0: B(57), lock: B(58), run: 19.4, h1: B(61), h2: 21.0, h3: B(65), h4: 22.0, h5: 22.5, h6: 137 / 6, shutter: 23.0,
  cut: 24.0, turn: 24.5, fblink: 25.0, end: B(76), more: 21.0,
};
// musical stops: the whole picture freezes (≥ 2 frozen frames each; they start one frame early)
export const STOPS = [[7.79, 8.0], [11.9, 12.0], [16.9, 17.0], [17.9, 18.0], [22.9, 23.0]];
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
  const bs = P ? 40 : 24, bx = P ? 56 : 64, by = P ? 96 : 76;
  return [{ k: 'brand', svg: T(bx, by, 'COAUTHORED', { cls: 'ax', size: bs, fill: fg, ls: 0.02 }) + T(bx + measure('COAUTHORED', 'ax', bs, 0.02) + bs * 0.6, by, '2026', { cls: 'ab', size: bs, fill: fg }) }];
}
const BRAND_ON = [[0, STAB.c260], [STAB.n295, STAB.rise], [STAB.hit, STAB.hi1], [STAB.days, STAB.closeCut], [STAB.stage, STAB.shutter]];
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
function opening(t, tq, L, D, M) {
  const P = L.P, W = L.W, H = L.H;
  const items = [];
  const add = (k, svg, tf, op) => items.push({ k, svg, tf, op });
  const mis = M.reduced ? 10 : misreg(t);

  // ---- 4.0–5.0 "Our turn.": pink flood, a composed shot with depth and scale contrast
  if (t >= STAB.ourTurn && t < STAB.n295) {
    add('flood', rect(-40, -40, W + 80, H + 80, PINK));
    const words = P ? ['Our', 'turn.'] : ['Our turn.'];
    const sz = P ? fitSize('turn.', 'ax', W * 0.9, -0.03) : fitSize('Our turn.', 'ax', W * 0.9, -0.03);
    const s = M.reduced ? 1 : landOver(t, STAB.ourTurn, 0.07);
    const turn = M.reduced ? 0 : tq < STAB.ourTurn + 2 / 12 ? 1 : tq < STAB.ourTurn + 4 / 12 ? 0.5 : 0;
    const ex = !M.reduced && t >= STAB.blink && t < STAB.blink + F ? 'blinkHalf' : !M.reduced && t >= STAB.blink + F && t < STAB.blink + 2 * F ? 'blink' : 'neutral';
    // the designer's depth group: type first, then the crew stepping back in space; GREP huge in the foreground
    words.forEach((w, i) => {
      const y = P ? H * 0.14 + i * sz * 0.82 : H * 0.3;
      add('ot' + i, T(W / 2, y, w, { cls: 'ax', size: sz, fill: INK, anchor: 'middle', ls: -0.03 }), S(W / 2, y - sz * 0.35, s));
    });
    const u = P ? W / 1080 : H / 1080, e = ex === 'neutral' ? 'wide' : ex;
    const C = '#E0379C';
    const G = P
      ? { patch: [0.86, 0.5, 0.5], bash: [0.7, 0.58, 0.78], todo: [0.5, 0.68, 1.15], fork: [0.76, 0.84, 1.6], grep: [0.22, 1.18, 3.4] }
      : { patch: [1700 / 1920, 600 / 1080, 0.5], bash: [1440 / 1920, 700 / 1080, 0.78], todo: [1130 / 1920, 830 / 1080, 1.15], fork: [840 / 1920, 1010 / 1080, 1.7], grep: [250 / 1920, 1.48, 4.4] };
    const hopB = M.reduced ? 0 : 60 * Math.sin(Math.PI * clamp((t - STAB.ourTurn) / B(2)));
    add('ot-patch', agent('patch', { x: W * G.patch[0], y: H * G.patch[1], s: G.patch[2] * u, expr: e, turn, keyline: 5, contact: C }));
    add('ot-bash', agent('bash', { x: W * G.bash[0], y: H * G.bash[1], s: G.bash[2] * u, expr: e, turn, keyline: 5, contact: C, hop: hopB }));
    add('ot-todo', agent('todo', { x: W * G.todo[0], y: H * G.todo[1], s: G.todo[2] * u, expr: e, turn, contact: C, cu: true }));
    add('ot-fork', agent('fork', { x: W * G.fork[0], y: H * G.fork[1], s: G.fork[2] * u, expr: e, turn, contact: C, cu: true }));
    add('ot-grep', agent('grep', { x: W * G.grep[0], y: H * G.grep[1], s: G.grep[2] * u, expr: e, turn, cu: true, crestRot: -4 }));
    return { ground: PINK, items, brand: false, fg: INK };
  }

  const pat = cellPattern(L, t, INK);
  add('pat', pat.dim); add('pat-hot', M.reduced ? '' : pat.hot);
  const floor = H - (P ? 60 : 40);
  const cube0 = P ? W * 0.42 : H * 0.3;
  const kc = M.reduced ? (t >= STAB.one ? 1 : 0) : seg(t, STAB.one, STAB.one + 3 * F, E.outCubic);
  let topY = floor;

  // ---- the big number: 2026 (complete, FORK beside the 6), 260 at the same scale 2.0–4.0, then the crushed year + 295
  const show260 = t >= STAB.c260 && t < STAB.ourTurn && D.compactions > 0;
  const steps = [[0, 1], [STAB.patch, 0.96], [STAB.st1, 0.82], [STAB.st2, 0.68], [STAB.n295, 0.46], [STAB.crush, 0.3]];
  let sy = 1, prev = 1, lastA = 0;
  for (const [a, v] of steps) if (tq >= a - 1e-6) { prev = sy; sy = v; lastA = a; }
  if (!M.reduced && lastA > 0) sy = lerp(prev, sy, Math.min(1.1, sp(t, lastA, { freq: 4, zeta: 0.5 })));
  const flip = !M.reduced && t >= STAB.c260 && t < STAB.c260 + 2 * F ? 0.3 : 1;
  if (kc < 1) {
    const g = [];
    let top;
    const str = show260 ? String(D.compactions) : D.yearStr;
    if (!P) {
      const ysz = fitSize(str, 'ax', W * (show260 ? 0.8 : 0.84), -0.04);
      const capH = ysz * 0.72, x0 = W * 0.02;
      g.push({ k: 'yr-plate', svg: T(0, 0, str, { cls: 'ax', size: ysz, fill: PINK, ls: -0.04 }), tf: J(Tr(x0 + mis, floor + mis * 0.5), `scale(1 ${(sy * flip).toFixed(4)})`) });
      g.push({ k: 'yr', svg: T(0, 0, str, { cls: 'ax', size: ysz, fill: INK, ls: -0.04 }), tf: J(Tr(x0, floor), `scale(1 ${(sy * flip).toFixed(4)})`) });
      top = floor - capH * Math.min(sy, 1);
    } else {
      // portrait: the year stacked 20 / 26; 260 stacked 2 / 6 / 0 down the frame like the 9 / 9 / 4
      const lines = show260 ? [...str] : [str.slice(0, 2), str.slice(2)];
      const ysz = fitSize(show260 ? '0' : '20', 'ax', W * (show260 ? 0.62 : 1.0), -0.04);
      const capH = ysz * 0.72, lh = capH * sy * 1.12;
      lines.forEach((ln, i) => {
        const b = floor - (lines.length - 1 - i) * lh;
        const x = show260 ? [W * 0.06, W * 0.34, W * 0.12][i] : -10;
        g.push({ k: 'yr-plate' + i, svg: T(0, 0, ln, { cls: 'ax', size: ysz, fill: PINK, ls: -0.04 }), tf: J(Tr(x + mis, b + mis * 0.5), `scale(1 ${(sy * flip).toFixed(4)})`) });
        g.push({ k: 'yr' + i, svg: T(0, 0, ln, { cls: 'ax', size: ysz, fill: INK, ls: -0.04 }), tf: J(Tr(x, b), `scale(1 ${(sy * flip).toFixed(4)})`) });
      });
      top = show260 ? floor - capH * sy : floor - (lines.length - 1) * lh - capH * sy;
    }
    // 295 stomps down on its own beat and holds ≥ 1.2 s; 820 sessions is system text stamped beside it
    if (t >= STAB.n295 - 3 * F) {
      const nsz = P ? fitSize(String(D.activeDays), 'ax', W * 0.8, -0.04) : H * 0.4;
      const drop = M.reduced ? 0 : t < STAB.n295 ? -H * 1.2 * (1 - clamp((t - (STAB.n295 - 3 * F)) / (3 * F))) : 0;
      const nsq = M.reduced ? 1 : (t >= STAB.n295 && t < STAB.n295 + 4 * F) || (t >= STAB.n820 && t < STAB.n820 + 3 * F) || (t >= STAB.crush && t < STAB.crush + 4 * F) ? 0.82 : 1;
      const w = measure(String(D.activeDays), 'ax', nsz, -0.04);
      const x = P ? (W - w) / 2 : W * 0.04, y = top;
      g.push({ k: 'n295p', svg: T(0, 0, String(D.activeDays), { cls: 'ax', size: nsz, fill: PINK, ls: -0.04 }), tf: J(Tr(x + mis * 0.6, y + drop + 6), `scale(1 ${nsq})`) });
      g.push({ k: 'n295', svg: T(0, 0, String(D.activeDays), { cls: 'ax', size: nsz, fill: INK, ls: -0.04 }), tf: J(Tr(x, y + drop), `scale(1 ${nsq})`) });
      const ls = P ? 60 : 64;
      const lx = P ? 56 : x + w + 40, ly = P ? y - nsz * 0.72 - 260 : y - nsz * 0.42;
      const lsz = P ? 60 : Math.min(80, fitSize('an agent open.', 'ax112', W - lx - 70));
      const lab = P ? T(lx, ly, D.lines.days, { cls: 'ax112', size: lsz, fill: INK }) : T(lx, ly - lsz * 0.5, 'days with', { cls: 'ax112', size: lsz, fill: INK }) + T(lx, ly + lsz * 0.55, 'an agent open.', { cls: 'ax112', size: lsz, fill: INK });
      g.push({ k: 'l295', svg: lab, op: t >= STAB.n295 ? 1 : 0 });
      if (t >= STAB.n820) g.push({ k: 'l820', svg: T(lx, P ? ly - 60 * 1.3 : ly + lsz * 1.6, `/ ${D.lines.sessions}`, { cls: 'monob', size: P ? 44 : 42, fill: INK }) });
      var top295 = y - nsz * 0.72, x295 = x, w295 = w;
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
    const strata = [D.yearStr, String(D.sessions), String(D.activeDays), D.yearStr, String(D.compactions)];
    let inner = '';
    strata.forEach((st, i) => { inner += `<g transform="translate(${(-c0 * 0.52).toFixed(1)} ${(-c0 * 0.5 + c0 * (0.2 + i * 0.18)).toFixed(1)}) scale(1 0.22)">${T(0, 0, st, { cls: 'ax', size: c0 * 0.62, fill: PINK, ls: -0.06, op: 0.55 })}</g>`; });
    const cubeSvg = yearCube(0, 0, c0, { id: 'yc', plate: 0, k: 1 }) + `<clipPath id="ycs"><rect x="${(-c0 / 2).toFixed(1)}" y="${(-c0 / 2).toFixed(1)}" width="${c0.toFixed(1)}" height="${c0.toFixed(1)}"/></clipPath><g clip-path="url(#ycs)">${inner}</g>`;
    add('cube-plate', rect(-c0 / 2, -c0 / 2, c0, c0, PINK), J(Tr(cubeCx + mis, cubeCy + mis * 0.5), `scale(${(c / c0).toFixed(4)})`));
    add('cube', cubeSvg, J(Tr(cubeCx, cubeCy), `scale(${(c / c0).toFixed(4)})`));
  }

  // ---- headline: "Compacting" is composed from frame 1 (no half-typed word); then "One summary."
  const hsz = P ? fitSize('Compacting', 'ax112', W * 0.62, -0.03) : 150;
  const hy = P ? 260 : 250;
  if (t < STAB.ourTurn) {
    const word = 'Compacting';
    let h = T(60, hy, word, { cls: 'ax112', size: hsz, ls: -0.03 });
    const k = Math.floor(t / B(1)) % 3, ex = 60 + measure(word, 'ax112', hsz, -0.03) + 20;
    [0, 1, 2].forEach((i) => { h += rect(ex + i * hsz * 0.3, hy - hsz * 0.2, hsz * 0.19, hsz * 0.2, INK, i === k ? 1 : 0.16); });
    add('hl', h);
    if (t >= STAB.patch && D.lines.did) add('did', T(64, hy + (P ? 90 : 96), D.lines.did, { cls: 'ab', size: Math.min(P ? 64 : 60, P ? fitSize(D.lines.did, 'ab', W - 120) : 60) }));
  } else if (t >= STAB.one) {
    const s = M.reduced ? 1 : landOver(t, STAB.one, 0.07);
    const osz = P ? fitSize('One summary.', 'ax112', W - 200, -0.03) : 150;
    add('hl', T(60, hy, 'One summary.', { cls: 'ax112', size: osz, ls: -0.03 }), S(60, hy, s), t >= 7.6 && !M.reduced ? 1 - clamp((t - 7.6) / 0.15) : 1);
  }

  // ---- the crew (characters on 2s); FORK beside the year, never on it
  const sc = P ? 0.62 : 0.78;
  const crouch = M.reduced ? 0 : t >= STAB.gulp ? 1 : t >= STAB.rise ? 0.5 : 0;
  const cr = (o) => (crouch ? { ...o, sx: (o.sx || 1) * (1 + 0.1 * crouch), sy: (o.sy || 1) * (1 - 0.14 * crouch), armL: 30, armR: 30, expr: 'wide', lookY: -0.5, hop: 0 } : o);
  const stomps = [STAB.st1, STAB.st2, STAB.n295, STAB.n820, STAB.crush];
  const stomp = (tt, k = 1) => { if (M.reduced) return {}; let r = { hop: 0, sx: 1, sy: 1 }; for (const a of stomps) { const h = hopLand(tt, a, 100 * k); if (h.hop || h.sx !== 1) r = h; } return r; };
  const pos = P ? [0.16, 0.4, 0.62, 0.84] : [0.14, 0.32, 0.5, 0.68];
  const around = (fx, i) => {
    if (kc < 1) return { x: (t >= STAB.n295 && !P && typeof x295 === 'number') ? x295 + w295 * (0.1 + fx * 0.9) : W * fx, y: topY + 6 };
    const side = i < 2 ? -1 : 1, rank = i < 2 ? 1 - i : i - 2;
    return { x: cubeCx + side * (cubeSize / 2 + (P ? 90 : 110) + rank * (P ? 150 : 180)), y: floor };
  };
  {
    const g = around(pos[0], 0);
    const st = t < STAB.c260 ? (M.reduced ? {} : hopLand(tq, STAB.grep, 150)) : stomp(tq);
    add('grep', agent('grep', cr({ x: g.x, y: g.y, s: sc, turn: 1, expr: t < STAB.c260 ? 'thinking' : 'determined', t: Math.floor(t * 6), crestRot: t < STAB.c260 ? 6 * Math.sin(tq * 6) : 0, armL: 30, armR: t < STAB.c260 ? 60 : 140, ...st })));
  }
  if (t >= STAB.patch - 3 * F) {
    const g = around(pos[1], 1);
    const fall = !M.reduced && t < STAB.patch ? -H * (1 - clamp((t - (STAB.patch - 3 * F)) / (3 * F))) : 0;
    const st = t < STAB.c260 ? (M.reduced ? {} : hopLand(tq, STAB.patch, 0, 0.001)) : stomp(tq);
    add('patch', agent('patch', cr({ x: g.x, y: g.y + fall, s: sc * 1.1, expr: 'determined', armL: 70, armR: 70, ...st })));
  }
  if (t >= STAB.c260) {
    const g = around(pos[2], 2);
    const air = !M.reduced && tq < STAB.c260 + B(1) ? lerp(260, 0, E.inQuad(clamp((tq - STAB.c260) / B(1)))) : 0;
    add('bash', agent('bash', cr({ x: kc >= 1 ? cubeCx + 20 : g.x, y: (kc >= 1 ? cubeCy - cubeSize / 2 : g.y) - air, s: sc, lean: -12, ...(air > 0 ? pose('air') : {}), expr: 'triumph', ...stomp(tq, 1.2) })));
  }
  if (t >= STAB.st1 - 3 * F) {
    const g = around(pos[3], 3);
    const fall = !M.reduced && t < STAB.st1 ? -H * (1 - clamp((t - (STAB.st1 - 3 * F)) / (3 * F))) : 0;
    add('todo', agent('todo', cr({ x: g.x, y: g.y + fall, s: sc, expr: kc >= 1 ? 'content' : 'thinking', t: Math.floor(t * 6), wobble: [0, 1, 2].map((k) => 6 * Math.sin((t * 3 - k * 0.18) * Math.PI)), crestRot: 8 * Math.sin(tq * 5), ...stomp(tq) })));
  }
  {
    const fs = P ? 0.95 : 1.05;
    const fx = (P ? W * 0.9 : W * 0.93) + (kc >= 1 ? (cubeSize - cube0) * 0.6 : 0);
    add('fork', agent('fork', cr({ x: fx, y: H + (P ? 60 : 30), s: fs, turn: 0.6, flip: true, expr: blinkAt(tq, [1.0, 3.0]) ? 'blink' : 'smug', look: t < STAB.c260 ? -0.6 : -0.3, lookY: -0.2 })));
  }
  return { ground: PAPER, items, brand: brandOn(t), fg: INK };
}

// ================================================================== B · THE QUIZ (8–12): the grid is the data
function quizGrid(L) {
  const P = L.P, W = L.W, H = L.H;
  const cols = P ? 25 : 50, rows = 1000 / cols;
  const gx = P ? 40 : 60, gw = W - gx * 2, gy = P ? H * 0.5 : H * 0.5, gh = P ? H * 0.44 : H * 0.46;
  return { cols, rows, gx, gy, cw: gw / cols, ch: gh / rows, gw, gh };
}
function guess(t, tq, L, D, M) {
  const P = L.P, W = L.W, H = L.H;
  const items = [];
  const add = (k, svg, tf, op) => items.push({ k, svg, tf, op });
  const mis = M.reduced ? 6 : misreg(t);
  const G = quizGrid(L);
  const [g1, g2] = D.guesses;
  // lit counts: the guesses light their share of 1,000 hour-cells; "Higher." floods to the real number (on 16ths)
  const typeFill = (a, n0, n1) => n0 + (n1 - n0) * clamp((t - a) / B(1.5));
  let pinkN = 0, paperN = 0;
  if (t >= STAB.g1) pinkN = Math.round(typeFill(STAB.g1, 0, g1));
  if (t >= STAB.hi1) { paperN = g1; pinkN = 0; }
  if (t >= STAB.g2) pinkN = Math.round(typeFill(STAB.g2, g1, g2));
  if (t >= STAB.hi2) { paperN = g2; pinkN = 0; }
  if (t >= STAB.hi2) paperN = Math.round(g2 + (D.hoursR - g2) * E.inQuad(clamp(Math.floor((t - STAB.hi2) / (F * 1.25)) * (F * 1.25) / (11.9 - STAB.hi2))));
  if (M.reduced && t >= STAB.hi2) paperN = D.hoursR;
  // GREP scans one row per beat (the bible's "eyes sweep a line per beat")
  const scanRow = Math.floor((t - STAB.hit) / B(1) + 1e-6) % G.rows;
  let dim = '', pp = '', pk = '', scan = '';
  for (let i = 0; i < 1000; i++) {
    const r = Math.floor(i / G.cols), c = i % G.cols;
    const d = cellPath(G.gx + c * G.cw, G.gy + r * G.ch, G.cw * 0.72, G.ch * 0.72);
    if (i < paperN) pp += d; else if (i < Math.max(paperN, pinkN)) pk += d; else if (r === scanRow && t < STAB.guess && !M.reduced) scan += d; else dim += d;
  }
  const tapK = M.reduced ? 0 : t >= STAB.tap && t < STAB.tap + 0.5 ? Math.exp(-(t - STAB.tap) * 8) : 0;
  add('cells', `<path d="${dim}" fill="${PAPER}"/>`, '', Math.round((0.09 + 0.3 * tapK) * 100) / 100);
  add('cells-scan', `<path d="${scan}" fill="${PAPER}" opacity="0.3"/>`);
  add('cells-paper', `<path d="${pp}" fill="${PAPER}"/>`);
  add('cells-pink', `<path d="${pk}" fill="${PINK}"/>`);

  const wind = M.reduced ? 0 : E.inQuad(clamp((Math.min(t, 11.9) - STAB.wind) / (11.9 - STAB.wind)));
  const pull = 1 - 0.04 * wind;
  const plate = (k, x, y, str, size, fill, land) => {
    const s = M.reduced ? 1 : landOver(t, land, 0.07);
    add(k + 'p', T(x, y, str, { cls: 'ax', size, fill: PINK, ls: -0.03 }), J(Tr(mis, mis * 0.5), S(W / 2, H / 2, pull), S(x, y, s)));
    add(k, T(x, y, str, { cls: 'ax', size, fill, ls: -0.03 }), J(S(W / 2, H / 2, pull), S(x, y, s)));
  };
  const x0 = P ? 56 : 64;
  const top = P ? 230 : 140; // headline area sits below the brand line, inside the frame
  if (t < STAB.guess) {
    const a = P ? fitSize('with your agents?', 'ax', W * 0.86, -0.03) : 104;
    plate('q1', x0, top + a * 1.6, 'How many hours', P ? fitSize('How many hours', 'ax', W * 0.9, -0.03) : 150, PAPER, STAB.hit);
    plate('q2', x0, top + a * 1.6 + a * 1.25, 'with your agents?', a, PAPER, STAB.hit + B(1));
  } else if (t < STAB.hi1) {
    const base = P ? fitSize('Guess.', 'ax', W * 0.62, -0.03) : 170;
    plate('q1', x0, top + base * 0.9, 'Go on.', base, PAPER, STAB.guess);
    plate('q2', x0, top + base * 1.8, 'Guess.', base, PAPER, STAB.guess + B(1));
  } else {
    // each "Higher." bigger than the last (1.6× then 2.6×); the second is cropped at the RIGHT, never at the top
    const h1 = P ? fitSize('Higher.', 'ax', W * 0.86, -0.03) : 170;
    const h2 = h1 * (P ? 1.45 : 1.62);
    const apart = 24 * wind;
    plate('q1', x0, top + h1 * 0.86 - apart, 'Higher.', h1, PAPER, STAB.hi1);
    if (t >= STAB.hi2) plate('q2', x0 - (P ? 20 : 30), top + h1 * 0.86 + h2 * 0.84 + apart, 'Higher.', h2, PAPER, STAB.hi2);
  }
  // the guesses: typed by the user's cursor, struck on each "Higher."; shown on the phone too
  const qs = P ? 72 : 84;
  const qx = P ? W - 56 : W - 80, qy0 = P ? G.gy - 40 - qs * 1.2 : top + 40;
  const guessLine = (k, a, strike, str, y) => {
    if (t < a) return;
    const typed = M.reduced ? str : str.slice(0, Math.floor((t - a) * 12) + 1);
    const w = measure(str, 'monob', qs);
    let svg = T(qx - w, y, typed, { cls: 'monob', size: qs, fill: PINK });
    if (t >= strike) svg += rect(qx - w - 10, y - qs * 0.38, (w + 20) * (M.reduced ? 1 : clamp((t - strike) / (2 * F))), qs * 0.13, PAPER);
    else if (typed.length === str.length) svg += userCursor(qx + 14, y, qs * 0.8, Math.floor(t * 3) % 2 === 0, PINK);
    add(k, svg, S(W / 2, H / 2, pull));
  };
  guessLine('ga', STAB.g1, STAB.hi1, `${g1} h?`, P ? qy0 : qy0 + qs);
  guessLine('gb', STAB.g2, STAB.hi2, `${g2} h?`, P ? qy0 + qs * 1.15 : qy0 + qs * 2.2);
  if (t >= STAB.guess && t < STAB.g1) add('cur', userCursor(qx - 30, P ? qy0 : qy0 + qs, qs * 0.8, Math.floor(t * 3) % 2 === 0, PINK));

  // the crew sits ON the grid: each stands on a row edge at ≈ 15 % of frame height; they drop in at 8.133
  const sc = (P ? W * 0.17 : H * 0.15) / 250;
  const spots = P ? [[0.15, 6], [0.38, 14], [0.62, 4], [0.8, 20], [0.92, 10]] : [[0.1, 3], [0.3, 9], [0.52, 1], [0.7, 12], [0.88, 6]];
  const waiting = t >= STAB.guess;
  ['grep', 'patch', 'bash', 'todo', 'fork'].forEach((id, i) => {
    const [fx, row] = spots[i];
    const y = G.gy + row * G.ch;
    const land = STAB.land + (i / 12) * 0.5;
    // perched on a row edge; legs swing on the beat (alternating, on 2s)
    const sw = M.reduced ? 0 : 16 * Math.sin(((tq - STAB.hit) / B(1)) * Math.PI + i);
    let o = { x: W * fx, y, s: sc * (id === 'patch' ? 1.05 : 1), perch: true, legL: sw, legR: -sw, expr: 'thinking', t: Math.floor(t * 6) + i, look: waiting ? 1 : 0 };
    if (id === 'grep') o = { ...o, expr: 'squint', look: Math.sin(((t - STAB.hit) / B(1)) * Math.PI * 2) };
    if (!M.reduced && tq < land) { const p = clamp((tq - STAB.hit) / (land - STAB.hit)); o = { ...o, perch: false, ...pose('air'), hop: (H * 0.9 * (1 - p)) / sc }; }
    if (!M.reduced) o.hop = (o.hop || 0) + beatHop(tq, STAB.tap, STAB.tap + B(1), 70, i / 24);
    if (t >= STAB.riser && t < STAB.wind) o = { ...o, lookY: -0.6, expr: 'wide' };
    if (wind > 0) o = { ...o, sy: 0.9, sx: 1.08, armL: 30, armR: 30, expr: 'wide', lookY: -0.6, legL: 0, legR: 0 };
    add('c-' + id, agent(id, o), S(W / 2, H / 2, pull));
  });
  return { ground: INK, items, brand: brandOn(t), fg: PAPER };
}

// ================================================================== C · ≈ 994 (12.0–18.333)
function revealGeom(L, D) {
  const W = L.W, H = L.H;
  const unit = numeral('≈', 0, 0, 50).width + 4 + numeral(D.hoursStr, 0, 0, 100).width;
  const size = Math.min(H * 0.8, ((W * 0.86) / unit) * 100); // fits inside the frame at 100 % (the ≈ never clips)
  const aw = numeral('≈', 0, 0, size * 0.5).width, nw = numeral(D.hoursStr, 0, 0, size).width;
  const total = aw + size * 0.04 + nw;
  const x = (W - total) / 2;
  return { size, ax: x, nx: x + aw + size * 0.04, base: H * 0.5 + size * 0.36, cx: W / 2, cy: H * 0.5 };
}
// the 1,000-cell field (15.333–16.667) and the six empty cells it leaves
function fieldGeom(L) {
  const P = L.P, W = L.W, H = L.H;
  const cols = P ? 25 : 50, rows = 1000 / cols;
  const gx = P ? 40 : 80, gw = W - gx * 2, gy = P ? H * 0.3 : H * 0.3, gh = P ? H * 0.58 : H * 0.58;
  return { cols, rows, gx, gy, cw: gw / cols, ch: gh / rows };
}
// where the empty cells sit after the field: one row, carried into the night
export function sixRow(L, n) {
  const P = L.P, W = L.W, H = L.H;
  const c = P ? 110 : 96, gap = P ? 18 : 16;
  const w = n * c + (n - 1) * gap;
  return { x: P ? (W - w) / 2 : W * 0.6 - w / 2 + 40, y: P ? H * 0.2 : H * 0.76, c, gap, w };
}
function reveal(t, tq, L, D, M) {
  const P = L.P, W = L.W, H = L.H;
  const items = [];
  const add = (k, svg, tf, op) => items.push({ k, svg, tf, op });
  const dt = t - STAB.reveal;
  const impact = M.reduced ? 0 : dt < F ? 1 : dt < 2 * F ? 2 : 0;
  const gap = Math.max(0, 1000 - D.hoursR);
  const phase = t < STAB.days ? 'num' : t < STAB.field ? 'days' : t < STAB.closeCut ? 'field' : 'close';
  let ground = impact === 1 ? YEL : impact === 2 ? INK : BLUE;
  const kick = M.reduced ? 0 : beatKick(t, STAB.hours, STAB.closeCut);
  const accent = (a) => (t >= a && t < a + 0.4 ? Math.exp(-(t - a) * 10) : 0);
  const pat = cellPattern(L, t, PAPER, 0.06, M.reduced ? 0.06 : 0.22);
  if (!impact && phase !== 'close') { add('bpat', pat.dim); add('bpat-hot', pat.hot); }

  if (phase === 'num' && t >= STAB.push) {
    // ---- 12.917–14.0: cut in on PATCH trapped in the 9's counter (designer's close-up; counter clip from CHANGES.md)
    const NINE = { cx: 421.5, cy: 467, rx: 140.5, ry: 81 };
    const size = P ? (W * 0.42) / (NINE.rx / 1000) : 2600 * (H / 1080), k = size / 1000;
    const punch = M.reduced ? 1 : 1 + 0.18 * (1 - spring(t - STAB.push, { freq: 3, zeta: 0.5 })) + 0.07 * kick;
    const cx = W / 2, cy = H * (P ? 0.46 : 0.5);
    const gx = cx - NINE.cx * k, base = cy + NINE.cy * k;
    const off = M.reduced ? 26 : 22 + 40 * kick;
    add('nine', numeral(D.hoursStr[0], gx + off, base + off * 0.8, size, { fill: YEL }).svg + numeral(D.hoursStr[0], gx, base, size, { fill: PINK }).svg, S(cx, cy, punch));
    const rx = NINE.rx * k, ry = NINE.ry * k;
    const di = M.reduced ? 0 : Math.floor((tq - STAB.push) / B(1) + 1e-6) % 3;
    const o = [
      { sx: 1.12, sy: 0.86, armL: 84, armR: 84, expr: 'indignant', crestRot: -22 },
      { sx: 1.18, sy: 0.8, armL: 90, armR: 78, expr: 'indignant', crestRot: -30, lean: -5, look: 0.4 },
      { sx: 1.08, sy: 0.9, armL: 80, armR: 88, expr: 'determined', mouth: 'pout', crestRot: -16, lean: 4, look: -0.5, lookY: -0.3 },
    ][di];
    add('patch', `<clipPath id="nine-ctr"><ellipse cx="${cx}" cy="${cy}" rx="${rx.toFixed(1)}" ry="${ry.toFixed(1)}"/></clipPath><g clip-path="url(#nine-ctr)"><rect x="${(cx - rx).toFixed(1)}" y="${(cy - ry).toFixed(1)}" width="${(rx * 2).toFixed(1)}" height="${(ry * 2).toFixed(1)}" fill="${BLUE}"/>${agent('patch', { x: cx + 6, y: cy + ry + 6, s: 2.55 * (size / 2600), cu: true, ...o })}</g>`, S(cx, cy, punch));
    add('cap9', T(P ? 56 : 64, P ? H * 0.9 : H - 80, `≈ ${D.hoursStr} hours.`, { cls: 'ax112', size: P ? 60 : 64, fill: PAPER }));
  } else if (phase === 'num') {
    // ---- the hit, then a push-in on PATCH trapped in the 9's counter (12.9 → 13.6)
    const fill = impact === 1 ? INK : impact === 2 ? YEL : PINK;
    const scaleIn = M.reduced ? 1 : t < STAB.color ? 1.16 : 1 + 0.16 * (1 - spring(t - STAB.color, { freq: 2.4, zeta: 0.4 }));
    const pump = M.reduced ? 1 : 1 + 0.07 * kick;
    const off = M.reduced ? 12 : 4 + 12 * (1 - Math.exp(-dt * 3)) + 12 * kick;
    let boxes = [], numTf = '';
    if (!P) {
      const G = revealGeom(L, D);
      const n = numeral(D.hoursStr, G.nx, G.base, G.size, { fill });
      boxes = n.boxes;
      const d1 = boxes[0];
      const pk = M.reduced ? 1 : seg(t, STAB.push, STAB.push + 0.6, E.inOutCubic);
      const pX = d1 ? d1.cx : G.cx, pY = d1 ? (d1.top + d1.bottom) / 2 - G.size * 0.12 : G.cy;
      const cam = pk > 0 ? J(Tr((W * 0.36 - pX) * pk, (H * 0.5 - pY) * pk), S(pX, pY, 1 + 1.3 * pk)) : '';
      numTf = J(cam, S(G.cx, G.cy, scaleIn * pump));
      const ap = numeral('≈', G.ax, G.base - G.size * 0.2, G.size * 0.5, { fill });
      if (!impact) add('num-plate', numeral(D.hoursStr, G.nx, G.base, G.size, { fill: YEL }).svg + numeral('≈', G.ax, G.base - G.size * 0.2, G.size * 0.5, { fill: YEL }).svg, J(numTf, Tr(off, off * 0.6)));
      add('num', ap.svg + n.svg, numTf);
      // the push-in caption: what PATCH is doing in there
      if (pk > 0.6 && !M.reduced) add('push-cap', T(W * 0.62, H * 0.86, 'hours', { cls: 'ax', size: 170, fill: PAPER, ls: -0.02 }));
    } else {
      const size = W * 0.78;
      const rows = [[D.hoursStr[0], 0.06, 0.44, 0], [D.hoursStr[1], 0.44, 0.65, 2 / 12], [D.hoursStr[2], 0.1, 0.86, 4 / 12]];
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
      const axx = W * 0.06, ay = H * 0.44 - size * 0.736 + 60;
      svg = (impact ? '' : numeral('≈', axx + off, ay + off * 0.6, size * 0.42, { fill: YEL }).svg) + numeral('≈', axx, ay, size * 0.42, { fill }).svg + svg;
      const d1 = boxes[0];
      const pk = M.reduced ? 1 : seg(t, STAB.push, STAB.push + 0.6, E.inOutCubic);
      const pX = d1 ? d1.cx : W / 2, pY = d1 ? (d1.top + d1.bottom) / 2 : H * 0.3;
      numTf = pk > 0 ? J(Tr((W * 0.5 - pX) * pk, (H * 0.42 - pY) * pk), S(pX, pY, 1 + 0.9 * pk)) : '';
      add('num', svg, numTf);
    }
    if (t >= STAB.hours && !impact && t < STAB.push + 0.3) {
      const hsz = P ? 150 : 170, hx = P ? W - 48 : W - 120, hy = P ? H * 0.95 : H - 70;
      add('hours', T(hx, hy, 'hours', { cls: 'ax', size: hsz, fill: PAPER, anchor: 'end', ls: -0.02 }), S(hx - hsz, hy - hsz * 0.35, M.reduced ? 1 : landOver(t, STAB.hours, 0.08)), t > STAB.push ? 1 - clamp((t - STAB.push) / 0.25) : 1);
    }
    // cast: PATCH in the 9 (the push-in subject), GREP knocked flat, FORK unmoved, BASH launches and lands big
    const sil = impact ? { silhouette: impact === 1 ? INK : YEL } : {};
    const imp = (id) => (impact ? IMPACT[id] : {});
    const [d1, d2, d4] = boxes;
    if (d1) {
      const hH = d1.bottom - d1.top;
      const pp = M.reduced ? 1 : sp(tq, STAB.reveal + 1 / 12, { freq: 3, zeta: 0.45 });
      const trapped = t >= STAB.push ? { ...pose('pushUp'), expr: Math.floor((t - STAB.push) * 6) % 2 ? 'determined' : 'wide', mouth: 'o', cu: true } : { expr: 'wide', mouth: 'o', armL: 150, armR: 150 };
      const hop = M.reduced || t >= STAB.push ? 0 : beatHop(tq, STAB.hours, STAB.push, 110, 2 / 12);
      const wig = !M.reduced && t >= STAB.push ? 4 * Math.sin(t * 24) : 0;
      add('patch', agent('patch', { x: d1.cx - 6 + wig, y: d1.top + hH * 0.52 + 80 * (1 - pp), s: P ? 0.5 : 0.46, hop, ...trapped, ...imp('patch'), ...sil }), numTf);
    }
    if (d2) {
      const gx = P ? W * 0.72 : d2.cx + (d2.bottom - d2.top) * 0.3, gy = P ? H * 0.62 : d2.bottom - 6;
      const fall = M.reduced ? 84 : 84 * E.outBack(clamp((tq - (STAB.reveal + 1 / 12)) / 0.25));
      add('grep', agent('grep', { x: gx, y: gy, s: P ? 0.66 : 0.62, expr: dt < 0.5 ? 'tiny' : 'error', lean: -fall, turn: 1, flip: P, armL: 160, armR: 160, keyline: impact ? 0 : 6, ...imp('grep'), ...sil }), numTf);
    }
    if (d4) add('fork', agent('fork', { x: d4.x0 + (d4.x1 - d4.x0) * 0.42, y: d4.top + 2, s: P ? 0.55 : 0.5, expr: blinkAt(tq, [13 + 1 / 3]) ? 'blink' : 'smug', lean: -8, ...imp('fork'), ...sil }), numTf);
    {
      const bigS = P ? 1.5 : 1.55;
      let o;
      if (!M.reduced && tq < STAB.hours) {
        const p = clamp((tq - STAB.color) / (STAB.hours - STAB.color));
        o = { x: lerp(W * 1.1, W * 0.17, E.outCubic(p)), y: H * lerp(0.35, 1.0, p * p) + 40, s: bigS, ...pose(p < 0.4 ? 'launch' : 'air') };
      } else {
        o = { x: W * (P ? 0.22 : 0.13), y: P ? H - 160 : H + 40, s: P ? 1.15 : bigS, expr: 'triumph', armL: 150, armR: 150, lean: 8 };
        if (!M.reduced) { o = { ...o, ...hopLand(tq, STAB.hours, 0, 0.001) }; o.hop = beatHop(tq, STAB.hours + B(1), STAB.days, 60); }
      }
      if (!impact) {
        if (!M.reduced && tq < STAB.hours && tq >= STAB.color) add('bash-ghost', agent('bash', { ...o, x: o.x + 120, silhouette: INKS.red, opacity: 0.3 }));
        if (t < STAB.push + 0.3 || P) add('bash', agent('bash', o), '', t > STAB.push && !P ? 1 - clamp((t - STAB.push) / 0.25) : 1);
      } else add('bash', agent('bash', { ...o, x: W * 0.88, y: H * 0.45, s: bigS, ...IMPACT.bash, ...sil }));
    }
  } else if (phase === 'days') {
    // ---- 14.0: "That's ≈ 41 days." set in the composition; 41 day-cells as a big 7-wide grid filling one per frame
    const pump = M.reduced ? 1 : 1 + 0.07 * kick + 0.12 * accent(STAB.days);
    const ts = P ? fitSize(D.lines.daysLine, 'ax', W * 0.86) : fitSize(D.lines.daysLine, 'ax', W * 0.5);
    add('d-line', T(P ? 56 : 64, P ? H * 0.2 : H * 0.3, D.lines.daysLine, { cls: 'ax', size: ts, fill: PAPER }), S(P ? 56 : 64, P ? H * 0.2 : H * 0.3, pump));
    add('d-ref', T(P ? 56 : 64, (P ? H * 0.2 : H * 0.3) + ts * 0.9, `≈ ${D.hoursStr} hours, back to back.`, { cls: 'am', size: P ? 48 : 46, fill: PAPER, op: 0.9 }));
    const n = D.days, cols = 7, rowsN = Math.ceil(n / cols);
    const gh = P ? H * 0.42 : H * 0.62, c = Math.min(gh / rowsN, (P ? W * 0.7 : W * 0.32) / cols), gx0 = P ? W - cols * c - 50 : W * 0.62, gy0 = P ? H * 0.38 : H * 0.38;
    // a row lights on each 8th (left → right, one cell per frame), GREP reads along it, TODO ticks it off
    const rowT = B(0.5);
    const row = M.reduced ? rowsN : Math.min(rowsN, Math.floor((t - STAB.days) / rowT + 1e-6) + 1);
    const inRow = M.reduced ? cols : Math.min(cols, Math.floor(((t - STAB.days) % rowT) / F) + 1);
    const lit = Math.min(n, (row - 1) * cols + (row > rowsN - 0 && t - STAB.days >= rowsN * rowT ? cols : inRow));
    let on = '', off = '';
    for (let i = 0; i < n; i++) { const p = cellPath(gx0 + (i % cols) * c, gy0 + Math.floor(i / cols) * c, c * 0.82, c * 0.82); if (i < lit) on += p; else off += p; }
    add('d-cells', `<path d="${off}" fill="${PAPER}" opacity="0.18"/><path d="${on}" fill="${YEL}"/>`, S(gx0 + cols * c / 2, gy0 + rowsN * c / 2, pump));
    const done = lit >= n;
    const ry = gy0 + (Math.min(row, rowsN) - 1) * c + c * 0.82;
    // GREP stands at the left end of the current row, eyes sweeping along it
    const sweep = M.reduced ? 0 : ((t - STAB.days) % rowT) / rowT;
    add('grep', agent('grep', { x: gx0 - c * 0.7, y: done ? gy0 + rowsN * c : ry, s: (P ? 0.7 : 0.62) * (H / 1080) * (P ? 0.55 : 1), expr: done ? 'happy' : 'squint', turn: 1, look: -1 + 2 * sweep, hop: done && !M.reduced ? beatHop(tq, STAB.days + 1, STAB.field, 60) : 0 }));
    // TODO ticks each row off with a hop
    const hopT = M.reduced ? 0 : 70 * Math.sin(Math.PI * clamp(((t - STAB.days) % rowT) / rowT));
    add('todo', agent('todo', { x: P ? W * 0.18 : W * 0.24, y: P ? H * 0.94 : H * 0.96, s: (P ? 0.95 : 1.05) * (H / 1080) * (P ? 0.55 : 1), expr: done ? 'triumph' : 'determined', armR: Math.floor((t - STAB.days) / rowT) % 2 ? 160 : 40, hop: done ? (M.reduced ? 0 : beatHop(tq, STAB.days + 1, STAB.field, 90)) : hopT, cu: true }));
  } else if (phase === 'field') {
    // ---- 15.333: the 1,000-cell field floods pink (on 16ths); the empty ones stay; BASH runs at them
    const Fg = fieldGeom(L);
    const lit = M.reduced ? D.hoursR : Math.min(D.hoursR, Math.round(D.hoursR * E.outCubic(clamp(Math.floor((t - STAB.field) / (B(1) / 4)) * (B(1) / 4) / B(1.25)))));
    let on = '', off = '', emp = '';
    for (let i = 0; i < 1000; i++) {
      const r = Math.floor(i / Fg.cols), c = i % Fg.cols;
      const p = cellPath(Fg.gx + c * Fg.cw, Fg.gy + r * Fg.ch, Fg.cw * 0.78, Fg.ch * 0.78);
      if (i < lit) on += p; else if (i >= D.hoursR) emp += p; else off += p;
    }
    const blink = M.reduced || t < STAB.six || Math.floor((t - STAB.six) * 6) % 2 === 0;
    add('f-cells', `<path d="${off}" fill="${PAPER}" opacity="0.15"/><path d="${on}" fill="${PINK}"/>`, S(W / 2, H / 2, M.reduced ? 1 : 1 + 0.06 * kick + 0.08 * accent(STAB.six)));
    add('f-empty', `<path d="${emp}" fill="none" stroke="${PAPER}" stroke-width="4"/>`, S(W / 2, H / 2, M.reduced ? 1 : 1 + 0.06 * kick + 0.08 * accent(STAB.six)), blink ? 1 : 0.35);
    const ts = P ? fitSize('Six short of', 'ax', W * 0.86) : 96;
    const head = D.lines.gap;
    if (head && t >= STAB.six) {
      const s = M.reduced ? 1 : landOver(t, STAB.six, 0.25);
      if (P) add('f-line', T(56, H * 0.12, head.split(' of ')[0] + ' of', { cls: 'ax', size: ts, fill: PAPER }) + T(56, H * 0.12 + ts, 'a thousand.', { cls: 'ax', size: ts, fill: PAPER }), S(56, H * 0.12, s));
      else add('f-line', T(64, H * 0.2, head, { cls: 'ax', size: ts, fill: PAPER }), S(64, H * 0.2, s));
    } else add('f-line', T(P ? 56 : 64, P ? H * 0.16 : H * 0.2, `≈ ${D.hoursStr} of 1,000 hours.`, { cls: 'ax', size: P ? fitSize(`≈ ${D.hoursStr} of 1,000 hours.`, 'ax', W * 0.86) : 96, fill: PAPER }));
    // BASH dashes at the empty cells (16.0 → 16.5)
    const lastR = Math.floor(999 / Fg.cols), ex = Fg.gx + (999 % Fg.cols) * Fg.cw, ey = Fg.gy + lastR * Fg.ch + Fg.ch;
    const p = M.reduced ? 1 : seg(t, STAB.six, STAB.dash, E.inQuad);
    const bx = lerp(W * 0.08, ex - (P ? 160 : 260), p);
    add('bash', agent('bash', { x: bx, y: ey + (P ? 60 : 40), s: P ? 0.9 : 0.8, ...(p > 0 && p < 1 ? { stretch: 40 * p, point: 14, lean: -10, expr: 'determined' } : { expr: p >= 1 ? 'wide' : 'neutral' }), cu: false }));
  } else {
    // ---- 16.667: BASH's "So close." close-up, held to 18.333 (the lights go down on it at 18.0)
    ground = BLUE;
    const k = (H * (P ? 0.42 : 0.62)) / 190;
    const second = M.reduced || tq >= STAB.closeCut + 1 / 12;
    let o = { x: W * (P ? 0.5 : 0.25), y: H * (P ? 0.78 : 0.86), s: P ? (H * 0.4) / 190 : k, ...pose(second ? 'soClose2' : 'soClose'), turn: 0.2, cu: true };
    if (t >= STAB.pickup) o = { ...o, expr: t >= STAB.pickup + 1 / 12 ? 'shut' : 'half', lookY: 0.7 };
    add('bash', agent('bash', o));
    const sx = P ? 56 : W * 0.52;
    if (t >= STAB.close) {
      const s = M.reduced ? 1 : landOver(t, STAB.close, 0.06);
      const cs = P ? fitSize('So close.', 'ax', W * 0.86) : fitSize('So close.', 'ax', W * 0.44);
      add('c-line', T(sx, P ? H * 0.12 + cs * 0.75 : H * 0.42, 'So close.', { cls: 'ax', size: cs, fill: PAPER, ls: -0.02 }), S(sx, P ? H * 0.12 : H * 0.42, s));
    }
    add('c-ref', T(sx, P ? H * 0.12 : H * 0.2, `≈ ${D.hoursStr} hours.${D.sixShort ? ` ${D.sixShort.replace(' of a thousand.', '.')}` : ''}`, { cls: 'am', size: P ? 46 : 44, fill: PAPER, op: 0.92 }));
  }
  // the empty cells: from 16.667 they sit as one big row, and carry into the night
  if (phase === 'close' && D.oneMoreNight) {
    const R = sixRow(L, gap);
    const blink = M.reduced || Math.floor((t - STAB.closeCut) * 3) % 2 === 0;
    let e = '';
    for (let i = 0; i < gap; i++) e += `<rect x="${(R.x + i * (R.c + R.gap)).toFixed(1)}" y="${R.y.toFixed(1)}" width="${R.c}" height="${R.c}" fill="none" stroke="${PAPER}" stroke-width="6"/>`;
    add('six', e, '', blink ? 1 : 0.55);
  }
  if (t >= STAB.pickup && phase === 'close') add('dim', rect(-20, -20, W + 40, H + 40, INK, 0.1 * (M.reduced ? 1 : E.inQuad(clamp((t - STAB.pickup) / B(1))))));
  const groundOut = !impact && phase !== 'close' && !M.reduced && kick > 0 ? mixHex(BLUE, '#FFFFFF', 0.11 * kick) : ground;
  return { ground: groundOut, items, brand: brandOn(t) && !impact, fg: impact === 1 ? INK : PAPER, impact };
}

// ================================================================== D · THE NIGHT (18.0–28): one warm key, the clock as a campfire
const mins = (s) => { const [h, m] = s.split(':').map(Number); return h * 60 + m; };
// elapsed minutes since the start of the longest night; each full hour lands on a beat
function nightElapsed(t, total) {
  const knots = [[STAB.run, 0], [STAB.h1, 60], [STAB.h2, 120], [STAB.h3, 180], [STAB.h4, 240], [STAB.h5, 300], [STAB.h6, 360], [22.9, total - 1], [STAB.shutter, total]];
  if (t <= knots[0][0]) return 0;
  for (let i = 1; i < knots.length; i++) if (t < knots[i][0]) { const [a, va] = knots[i - 1], [b, vb] = knots[i]; return va + (vb - va) * E.inOutCubic((t - a) / (b - a)); }
  return total;
}
const HOURS = () => [STAB.h1, STAB.h2, STAB.h3, STAB.h4, STAB.h5, STAB.h6];
const OFF_ORDER = ['todo', 'patch', 'grep', 'bash']; // one switches off per hour (designer's order); FORK never does
const CONTACT = '#121436';
const angleTo = (x, y, L) => (Math.atan2(L.y - y, L.x - x) * 180) / Math.PI;
function night(t, tq, L, D, M) {
  const P = L.P, W = L.W, H = L.H;
  const items = [];
  const add = (k, svg, tf, op) => items.push({ k, svg, tf, op });
  const lightsCut = t >= STAB.cut;
  const ending = t >= STAB.end;
  const ground = ending || lightsCut ? DARK : NIGHT;
  if (t < STAB.stage) {
    // ---- 18.0–18.333: the lights go down on BASH's close-up (one warm key from the right)
    const k = (H * (P ? 0.42 : 0.62)) / 190;
    const o = { x: W * (P ? 0.5 : 0.25), y: H * (P ? 0.78 : 0.86), s: P ? (H * 0.4) / 190 : k, ...pose('soClose2'), expr: 'shut', lookY: 0.7, turn: 0.2, cu: true };
    add('bash', agent('bash', { ...o, lit: { angle: -20, k: 0.6 } }));
    if (D.oneMoreNight) {
      const R = sixRow(L, 1000 - D.hoursR);
      let e = '';
      for (let i = 0; i < 1000 - D.hoursR; i++) e += `<rect x="${(R.x + i * (R.c + R.gap)).toFixed(1)}" y="${R.y.toFixed(1)}" width="${R.c}" height="${R.c}" fill="none" stroke="${PAPER}" stroke-width="6"/>`;
      add('six', e);
    }
    return { ground, items, brand: false, fg: YEL };
  }
  const uP = P ? W / 1080 : H / 1080;
  const truck = M.reduced ? 0 : lerp(P ? 24 : 50, P ? -24 : -50, seg(t, STAB.stage, STAB.cut, E.inOutCubic));
  const par = (f) => Tr(truck * f, 0);
  // the clock at the top of the stage; the crew sits around it in an arc (high camera, designer's seats)
  const clockCx = W / 2, size = P ? W * 0.27 : H * 0.27, base = P ? H * 0.3 : H * 0.38;
  const Lk = { x: clockCx, y: base - size * 0.36 };
  const total = D.night ? D.night.minutes : 0;
  const el = D.night ? nightElapsed(t, total) : 0;
  const hoursDone = Math.min(6, Math.floor(el / 60 + 1e-6));
  const poolKick = M.reduced ? 0 : HOURS().reduce((m, a) => (t >= a && t < a + 0.25 ? Math.max(m, Math.exp(-(t - a) * 14)) : m), 0);
  if (!lightsCut) add('pool', `<ellipse cx="${W / 2}" cy="${(P ? H * 0.66 : H * 0.8).toFixed(1)}" rx="${((P ? W * 0.56 : W * 0.46) * (1 - 0.06 * hoursDone)).toFixed(1)}" ry="${((P ? H * 0.2 : H * 0.3) * (1 - 0.06 * hoursDone)).toFixed(1)}" fill="${poolKick > 0.05 ? mixHex('#262A62', YEL, 0.25 * poolKick) : '#262A62'}"/>`, par(0.6));
  const SEATS = P
    ? { grep: [220 / 1080, 1000 / 1920, 1.25], patch: [860 / 1080, 980 / 1920, 1.25], todo: [270 / 1080, 1520 / 1920, 1.7], bash: [800 / 1080, 1600 / 1920, 1.8], fork: [540 / 1080, 1250 / 1920, 1.45] }
    : { grep: [330 / 1920, 760 / 1080, 1.05], patch: [1560 / 1920, 750 / 1080, 1.05], todo: [250 / 1920, 1060 / 1080, 1.5], bash: [1620 / 1920, 1070 / 1080, 1.55], fork: [960 / 1920, 960 / 1080, 1.15] };
  const snap = tq >= STAB.shutter && !lightsCut;
  const order = Object.keys(SEATS).sort((a, b) => SEATS[a][1] - SEATS[b][1]); // back to front
  for (const id of order) {
    const [fx, fy, sc0] = SEATS[id];
    const o = { x: W * fx, y: H * fy, s: sc0 * uP * (P ? 0.95 : 1), cam: 'high', flip: fx > 0.5 };
    const ang = angleTo(o.x, o.y - CAST[id].height * o.s * 0.5, Lk);
    if (id === 'fork') {
      let d;
      if (!lightsCut) d = { ...FORK_DARK[tq >= STAB.h6 ? 1 : 0], acc: ['baton'], armR: snap ? 160 : 130, armL: 30, turn: 0.5, colorway: { color: INK, shade: '#2C2C36', eye: YEL } };
      else {
        const fi = M.reduced ? (t >= STAB.turn ? 3 : 0) : tq < STAB.turn ? 0 : Math.min(3, Math.floor((tq - STAB.turn) * 12 + 1e-6) + 1);
        const blink = !M.reduced && t >= STAB.fblink && t < STAB.fblink + 2 * F;
        d = { ...FORK_TURN[fi], sit: true, eyesOnly: true, eyeColor: YEL, ...(blink ? { expr: 'blink' } : {}) };
      }
      if (snap) d = { ...d, expr: 'snap' };
      if (!ending) add('c-fork', agent('fork', { ...o, contact: lightsCut ? null : CONTACT, ...d, lit: d.eyesOnly ? undefined : { angle: ang, k: d.litK ?? 0.8, shadow: '#0A0A12' } }), par(1));
      continue;
    }
    if (ending) continue;
    // switching off: on its hour, an agent steps through the designer's 4 drawings on 2s
    const idx = OFF_ORDER.indexOf(id);
    const hourAt = HOURS()[idx];
    let di = 0;
    if (M.reduced) di = t >= hourAt ? 3 : 0;
    else if (tq >= hourAt) di = Math.min(3, 1 + Math.floor((tq - hourAt) * 12 + 1e-6));
    if (hoursDone >= 6 || snap) di = 3;
    const d = SWITCH_OFF[id][di];
    let svg;
    if (lightsCut) svg = agent(id, { ...o, ...d, silhouette: '#15183F' });
    else if (snap) svg = agent(id, { ...o, ...d, expr: 'snap', mouth: '', lookY: -0.2, lit: { angle: ang, k: 0 }, eyeColor: PAPER, contact: CONTACT });
    else svg = agent(id, { ...o, ...d, t: Math.floor(t * 6), lit: { angle: ang, k: d.litK }, eyeColor: d.litK === 0 ? OFF_EYE : undefined, contact: CONTACT });
    add('c-' + id, svg, par(id === 'bash' || id === 'todo' ? 1.5 : 1));
  }

  // ---- the clock: ≈ 994 until the 19.0 beat, a 2-frame split-flap to 21:49, then a mechanical roll to 03:58
  if (!ending) {
    const cell = size * 0.78, colW = size * 0.3, capH = 0.736 * size, pitch = size * 0.95;
    const invert = !M.reduced && t >= STAB.shutter && t < STAB.shutter + 2 * F;
    const digitFill = invert ? NIGHT : YEL;
    const total4 = cell * 4 + colW;
    let parts = '';
    if (invert) parts += rect(clockCx - total4 * 0.62, base - capH * 1.35, total4 * 1.24, capH * 1.7, YEL);
    const solid = (ch, xx, fill = digitFill) => { const w = numeral(ch, 0, 0, size).width; return numeral(ch, xx + (cell - w) / 2, base, size, { fill }).svg; };
    // a drawn motion-blur strip: several digits stacked and vertically compressed, scrolling with the reel
    const blurStrip = (pos, xx, key) => {
      const fr = pos - Math.floor(pos), d0 = Math.floor(pos);
      let g = '';
      for (let k = -1; k <= 2; k++) {
        const dig = String((((d0 + k) % 10) + 10) % 10), w = numeral(dig, 0, 0, size).width;
        const yy = base - capH * 0.5 + (k - fr) * capH * 0.36;
        g += `<g transform="translate(${(xx + (cell - w) / 2).toFixed(1)} ${yy.toFixed(1)}) scale(1 0.42)">${numeral(dig, 0, capH * 0.5 / 0.42, size, { fill: YEL }).svg}</g>`;
      }
      return `<clipPath id="bl${key}"><rect x="${xx.toFixed(1)}" y="${(base - capH).toFixed(1)}" width="${cell.toFixed(1)}" height="${capH.toFixed(1)}"/></clipPath><g clip-path="url(#bl${key})">${g}</g>`;
    };
    const reel = (pos, xx, key) => {
      const d = Math.floor(pos), fr = pos - d;
      let r = '';
      for (const k of [0, 1]) r += `<g transform="translate(0 ${(-fr * pitch + k * pitch).toFixed(1)})">${solid(String((((d + k) % 10) + 10) % 10), xx)}</g>`;
      return `<clipPath id="rl${key}"><rect x="${xx.toFixed(1)}" y="${(base - capH - size * 0.06).toFixed(1)}" width="${cell.toFixed(1)}" height="${(capH + size * 0.12).toFixed(1)}"/></clipPath><g clip-path="url(#rl${key})">${r}</g>`;
    };
    let flipY = 1;
    if (t < STAB.roll0 || !D.night) {
      const aw = numeral('≈', 0, 0, size * 0.55).width, nw = numeral(D.hoursStr, 0, 0, size * 1.1).width;
      const xx = clockCx - (aw + nw + size * 0.05) / 2;
      parts = numeral('≈', xx, base - size * 0.2, size * 0.55, { fill: YEL }).svg + numeral(D.hoursStr, xx + aw + size * 0.05, base, size * 1.1, { fill: YEL }).svg;
      if (!M.reduced && t >= STAB.roll0 - 2 * F) flipY = 0.3;
    } else {
      if (!M.reduced && t < STAB.roll0 + 2 * F) flipY = 0.3; // split-flap: two squeezed frames, then 21:49 whole
      const startM = mins(D.night.start), mNow = startM + el;
      const startM_q = (tt) => { const m = startM + nightElapsed(tt, total); return m - Math.floor(m / 60) * 60; };
      const hh = Math.floor(mNow / 60) % 24, mm = mNow - Math.floor(mNow / 60) * 60, mmI = Math.min(59, Math.round(mm));
      const mRate = (nightElapsed(t + F, total) - nightElapsed(t, total)) * 30;
      let x = clockCx - total4 / 2;
      const hd = [Math.floor(hh / 10), hh % 10];
      for (let i = 0; i < 4; i++) {
        if (i === 2) {
          const cx = x + colW / 2, bw = size * 0.1, bh = size * 0.155;
          parts += rect(cx - bw / 2, base - capH * 0.78, bw, bh, digitFill) + rect(cx - bw / 2, base - capH * 0.36, bw, bh, digitFill);
          x += colW;
        }
        if (i < 2) parts += solid(String(hd[i]), x);
        else {
          const pos = i === 2 ? mm / 10 : mm % 10, spd = i === 2 ? mRate / 10 : mRate;
          const dI = i === 2 ? Math.floor(mmI / 10) : mmI % 10;
          const settled = t >= STAB.shutter || M.reduced || t < STAB.run;
          const over = !M.reduced && t >= STAB.shutter && t < STAB.shutter + 0.4 && i === 3 ? 0.18 * Math.exp(-(t - STAB.shutter) * 10) * Math.sin((t - STAB.shutter) * 40) : 0;
          const t8 = Math.floor(t / B(0.5) + 1e-6) * B(0.5); // the blur strip steps on 8ths: the reel ticks with the music instead of shimmering
          const posQ = i === 2 ? (startM_q(t8) % 60) / 10 : startM_q(t8) % 10;
          parts += settled ? (over ? reel(dI + over, x, i) : solid(String(dI), x)) : spd > 6 ? blurStrip(posQ, x, i) : spd > 0.5 ? reel(pos, x, i) : solid(String(dI), x);
        }
        x += cell;
      }
    }
    let knock = 0;
    for (const a of HOURS()) if (t >= a && t < a + 0.3) knock = (a >= STAB.h4 ? 0.13 : 0.08) * Math.exp(-(t - a) * 12);
    if (t >= STAB.shutter) knock = 0.05 * (1 - spring(t - STAB.shutter, { freq: 4, zeta: 0.5 }));
    add('clock', parts, J(par(0.35), S(clockCx, base - size * 0.36, 1 + (M.reduced ? 0 : knock)), flipY < 1 ? `translate(0 ${(base - capH / 2).toFixed(1)}) scale(1 ${flipY}) translate(0 ${(-(base - capH / 2)).toFixed(1)})` : ''), lightsCut ? 0.85 : 1);
    if (D.night && t >= STAB.roll0 && !lightsCut) {
      const ls = P ? 52 : 52, label = `${D.night.start} →`, lw = measure(label, 'ab', ls);
      if (!P) add('from', `<text class="dela" x="${(clockCx - total4 / 2 - lw - 30).toFixed(1)}" y="${(base - capH * 0.3).toFixed(1)}" font-size="${ls}" fill="${PAPER}">${esc(label)}</text>`, par(0.35));
      else add('from', `<text class="dela" x="${(clockCx - lw / 2).toFixed(1)}" y="${(base - capH - 40).toFixed(1)}" font-size="${ls}" fill="${PAPER}">${esc(label)}</text>`);
    }
  }
  // ---- "one more night like this": a GHOST row of six hour-cells. The real night is already inside the 994;
  // this row is the hypothetical: dashed outlines that fill with a translucent ghost as the clock runs.
  if (D.oneMoreNight && !ending) {
    const gapN = 1000 - D.hoursR;
    const R = sixRow(L, gapN);
    const cs0 = P ? 92 : 72, gp0 = 12, w0 = gapN * cs0 + (gapN - 1) * gp0;
    const tx = clockCx - w0 / 2, ty = base + size * 0.14;
    const g = M.reduced ? 1 : seg(t, STAB.stage, STAB.stage + 0.5, E.inOutCubic);
    const ox = lerp(R.x, tx, g), oy = lerp(R.y, ty, g), cs = lerp(R.c, cs0, g), gp = lerp(R.gap, gp0, g);
    const filled = t >= STAB.shutter ? gapN : Math.min(gapN, hoursDone);
    let e = '';
    for (let i = 0; i < gapN; i++) {
      const xx = ox + i * (cs + gp);
      const pop = !M.reduced && i === filled - 1 && t < STAB.shutter + 0.3 ? 1 + 0.3 * Math.exp(-(t - HOURS()[Math.min(i, 5)]) * 10) : 1;
      const hatch = (x0, y0, c) => { let d = ''; for (let q = 1; q <= 4; q++) { const a = (c * q) / 5; d += `M${(x0 + a).toFixed(1)} ${y0.toFixed(1)}L${x0.toFixed(1)} ${(y0 + a).toFixed(1)}M${(x0 + c).toFixed(1)} ${(y0 + a).toFixed(1)}L${(x0 + a).toFixed(1)} ${(y0 + c).toFixed(1)}`; } return `<path d="${d}" stroke="${YEL}" stroke-width="${(c * 0.07).toFixed(1)}" fill="none"/>`; };
      e += `<g transform="${S(xx + cs / 2, oy + cs / 2, pop)}">${i < filled ? hatch(xx, oy, cs) : ''}<rect x="${xx.toFixed(1)}" y="${oy.toFixed(1)}" width="${cs.toFixed(1)}" height="${cs.toFixed(1)}" fill="none" stroke="${i < filled ? YEL : PAPER}" stroke-width="5" stroke-dasharray="${(cs * 0.18).toFixed(1)} ${(cs * 0.1).toFixed(1)}"/></g>`;
    }
    if (t >= STAB.roll0) {
      const ms = P ? 38 : 34;
      e += T(ox - 16, oy + cs * 0.68, `≈ ${D.hoursStr} +`, { cls: 'monob', size: ms, fill: PAPER, anchor: 'end' });
      const rl = t >= STAB.shutter ? '→ would be ≈ 1,000' : filled ? `+${filled} h` : 'one more night';
      e += P ? T(ox + (gapN * (cs + gp)) / 2, oy + cs + ms * 1.3, rl, { cls: 'monob', size: ms, fill: t >= STAB.shutter ? YEL : PAPER, anchor: 'middle' })
        : T(ox + gapN * (cs + gp) + 12, oy + cs * 0.68, rl, { cls: 'monob', size: ms, fill: t >= STAB.shutter ? YEL : PAPER });
    }
    add('six', e, '', lightsCut ? 1 - clamp((t - STAB.cut) / 0.2) : 1);
  }
  // ---- words (no typewriter here)
  const tx = P ? 56 : 64, ty = P ? H * 0.06 + 40 : 96, s1 = P ? 70 : 64;
  if (!lightsCut) {
    if (D.lines.night && (t < STAB.more || !D.lines.more)) add('w1', T(tx, ty, D.lines.night, { cls: 'ax112', size: s1, fill: PAPER }) + (D.nightDur && t >= STAB.roll0 ? T(tx, ty + s1 * 0.95, `${D.night.start} → ${D.night.end} · ${D.nightDur}`, { cls: 'monob', size: P ? 40 : 34, fill: PAPER, op: 0.85 }) : ''));
    if (D.lines.more && t >= STAB.more) add('w1', T(tx, ty, D.lines.more[0], { cls: 'ax112', size: s1, fill: PAPER }) + T(tx, ty + s1 * 1.05, D.lines.more[1], { cls: 'ax112', size: s1, fill: YEL }));
  }
  if (t >= STAB.shutter && !ending && D.night) {
    const js = P ? 150 : 150;
    const svg = P ? `<text class="dela" x="${W / 2}" y="${(base + size * 1.3).toFixed(1)}" font-size="${js}" fill="${YEL}" text-anchor="middle" lang="ja">話がある</text>`
      : [...'話がある'].map((c, i) => `<text class="dela" x="${W - 120}" y="${(220 + i * js * 1.02).toFixed(1)}" font-size="${js}" fill="${YEL}" text-anchor="middle" lang="ja">${c}</text>`).join('');
    add('hook', svg, '', lightsCut ? 0.85 : 1);
  }
  // ---- the share frame (25.333 → 28): the line BIG (≥ 75 % of the width), 03:58 yellow, FORK's eyes, the cursor on the beat, the mark
  if (ending && D.lines.talk) {
    const [a, b] = D.lines.talk.split(' about ');
    const lines = P ? ['We need', 'to talk about', b] : ['We need to talk', 'about ' + b];
    const ls = P ? fitSize('to talk about', 'ax', W * 0.86) : fitSize('We need to talk', 'ax', W * 0.8);
    const tx2 = P ? 56 : W * 0.06, ty2 = P ? H * 0.34 : H * 0.42;
    let svg = '', curX = 0, curY = 0;
    lines.forEach((ln, i) => {
      const y = ty2 + i * ls * 1.02;
      if (ln.includes(b)) {
        const pre = ln.replace(b, '').trimEnd();
        const pw = pre ? measure(pre, 'ax', ls) + ls * 0.28 : 0;
        if (pre) svg += T(tx2, y, pre, { cls: 'ax', size: ls, fill: PAPER });
        svg += T(tx2 + pw, y, b, { cls: 'ax', size: ls, fill: YEL });
        curX = tx2 + pw + measure(b, 'ax', ls) + ls * 0.12; curY = y;
      } else svg += T(tx2, y, ln, { cls: 'ax', size: ls, fill: PAPER });
    });
    add('talk', svg, '', M.reduced ? 1 : clamp((t - STAB.end) / (2 * F)));
    const on = M.reduced || Math.floor((t - STAB.end) / B(1) + 1e-6) % 2 === 0;
    add('cursor', userCursor(curX, curY, ls * 0.72, true, PINK), '', on ? 1 : 0);
    // FORK's eyes stay in the frame, watching you
    const fbk = !M.reduced && (t - STAB.end) % (B(8)) < 2 * F && t > STAB.end + B(4);
    add('fork-eyes', agent('fork', { x: P ? W * 0.72 : W * 0.84, y: P ? H * 0.24 : H * 0.3, s: (P ? 3.2 : 3.0) * uP, ...FORK_TURN[3], sit: true, eyesOnly: true, eyeColor: YEL, ...(fbk ? { expr: 'blink' } : {}) }));
    add('mark', T(tx2, H - (P ? 110 : 70), 'coauthored · npx coauthored', { cls: 'monob', size: P ? 42 : 34, fill: PAPER, op: 0.8 }));
  }
  return { ground, items, brand: false, fg: YEL };
}

// ================================================================== frame
const on2 = (t) => Math.floor(t * 12 + 1e-6) / 12;
export const RM_KEYS = [0.2, 1.6, 2.2, 4.1, 5.1, 5.6, 6.5, 8.2, 10.1, 10.6, 11.1, 11.6, 12.1, 12.8, 13.6, 14.6, 15.8, 16.1, 16.8, 17.1, 18.4, 19.5, 20.4, 21.1, 21.7, 22.1, 22.6, 22.95, 23.05, 24.1, 24.9, 25.4];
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
    kick(STAB.hit, 6, 12); kick(STAB.reveal, 30, 6); kick(STAB.shutter, 10, 10);
  }
  return { ...f, cam: Tr(cx, cy), chrome: chrome(tt, L, f.brand, f.fg), grainSeed: Math.floor(tt * 12), tt };
}
export function captions(D) {
  const c = [[0, 'Compacting 2026.'], ...(D.lines.did ? [[STAB.patch, D.lines.did]] : []), [STAB.ourTurn, 'Our turn.'], [STAB.n295, `${D.activeDays} ${D.lines.days}`], [STAB.n820, `${D.lines.sessions}.`], [STAB.one, 'One summary.'], [STAB.hit, 'How many hours with your agents?'], [STAB.guess, 'Go on. Guess.'], [STAB.g1, `A guess: ${D.guesses[0]} hours?`], [STAB.hi1, `Higher. (${D.guesses[0]} is struck out.)`], [STAB.g2, `A guess: ${D.guesses[1]} hours?`], [STAB.hi2, `Higher. (${D.guesses[1]} is struck out.)`], [STAB.reveal, `About ${D.hoursStr} hours.`], [STAB.days, D.lines.daysLine.replace('≈', 'about')]];
  if (D.lines.gap) c.push([STAB.six, D.lines.gap]);
  c.push([STAB.close, 'So close.']);
  if (D.night) c.push([STAB.stage, `${D.lines.night} ${D.night.start} to ${D.night.end}, ${D.nightDur.replace('≈', 'about')}.`]);
  if (D.lines.more) c.push([STAB.more, D.lines.more.join(' ')], [STAB.shutter, 'About one thousand.']);
  if (D.lines.talk) c.push([STAB.end, D.lines.talk]);
  return c;
}
export const DEFS = () => `<defs>${keylineDefs()}</defs>`;
