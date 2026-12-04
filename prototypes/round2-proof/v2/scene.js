// Coauthored 2026 · 24 s proof · v2. Every frame is a pure function of t on the cue clock.
// Brief: production/round2/proof/V2-BRIEF.md (ranked fixes from four reviews). Cast: cast.js (imported).
// A frame = keyed items for the retained stage (render.js): markup changes only when content changes;
// per-frame motion lives in transforms. Characters on 2s (12 fps), type/camera/numerals on 1s.
// Cue: Shortcut Parade, 180 BPM → beat = 1/3 s exactly. Beat times are written as fractions (n/3)
// so contacts land on the frame (v1's "2.667" was one drawing late).

import { agent, pose, userCursor, COLORWAYS, CAST, keylineDefs, IMPACT, FORK_TURN } from '/prototypes/round2-characters/cast.js';
import { yearCube } from '/prototypes/round2-characters/objects.js';
import { numeral, INK, PAPER, INKS } from '/prototypes/round2-characters/kit.js';
import { clamp, E, spring, noise } from '/prototypes/lab/shared/motion.js';

const lerp = (a, b, p) => a + (b - a) * p;
const seg = (t, a, b, e = E.inOutCubic) => e(clamp((t - a) / (b - a)));
const sp = (t, a, o = {}) => (t < a ? 0 : spring(t - a, o));
const B = (n) => n / 3; // beat n at 180 BPM
const F = 1 / 30;
const NOCT = COLORWAYS.Nocturnal.fork;
const NIGHT = '#1C1F4F', FLOOR = '#15173D', POOL1 = '#22265E', POOL2 = '#2C3175', SHADOW = '#0F1130';
const BLUE = INKS.blue, PINK = INKS.pink, YEL = INKS.yellow;

export const STAB = {
  grep: B(2), patch: 1.5, c260: 2.0, st1: B(8), st2: B(10), ourTurn: 4.0, blink: 4.5, s820: 5.0, s295: 5.5, one: 6.0,
  rise: 7.24, gulp: 7.5, hit: 8.0, land: 8.0 + 4 / 30, tap: 9.5, guess: 10.0, g1: B(31), riser: 10.87, hi1: 11.0, g2: B(33.5), hi2: 11.5, wind: B(34.75),
  reveal: 12.0, color: 12.0 + 2 / 30, hours: B(38), days: 14.0, six: 16.0, close: 17.0, pickup: 17.61, night: 18.0, roll: 19.0,
  lock0: B(59), lock1: 20.0, colon: B(61), lock2: B(62), clock: 21.0, tick1: 22.0, tick2: 22.5, tick3: 137 / 6, shutter: 23.0, talk: 24.0,
};
// musical stops: the whole picture freezes (≥ 2 frozen frames each; they start one frame early)
export const STOPS = [[7.79, 8.0], [11.9, 12.0], [16.9, 17.0], [17.9, 18.0], [22.9, 23.0]];
export const DURATION = 26;
const HITS = [STAB.ourTurn, STAB.hit, STAB.reveal, STAB.shutter]; // plates snap into register on these

// ------------------------------------------------------------------ type (CSP-safe: classes + attributes)
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
const mctx = document.createElement('canvas').getContext('2d');
const CLS = { ax: ['900', 'expanded'], ax112: ['900', 'semi-expanded'], ab: ['800', 'normal'], am: ['700', 'normal'], mono: ['500', 'normal'], monob: ['700', 'normal'] };
export function measure(str, cls, size, ls = 0) {
  const [w, st] = CLS[cls] || ['900', 'normal'];
  mctx.font = `${w} ${size}px ${cls.startsWith('mono') ? 'Martian' : 'Archivo'}`;
  mctx.fontStretch = st;
  mctx.letterSpacing = ls * size + 'px';
  return mctx.measureText(str).width;
}
function T(x, y, str, { cls = 'ax', size = 40, fill = INK, anchor = 'start', ls = 0, op = 1 } = {}) {
  return `<text class="${cls}" x="${x.toFixed(1)}" y="${y.toFixed(1)}" font-size="${size.toFixed(1)}" fill="${fill}" text-anchor="${anchor}" letter-spacing="${ls}em"${op < 1 ? ` opacity="${op}"` : ''}>${esc(str)}</text>`;
}
const fitSize = (str, cls, maxW, ls = 0) => (maxW / measure(str, cls, 100, ls)) * 100;
const S = (cx, cy, s) => (Math.abs(s - 1) < 1e-4 ? '' : `translate(${cx.toFixed(1)} ${cy.toFixed(1)}) scale(${s.toFixed(4)}) translate(${(-cx).toFixed(1)} ${(-cy).toFixed(1)})`);
const Tr = (x, y) => (Math.abs(x) > 0.05 || Math.abs(y) > 0.05 ? `translate(${x.toFixed(1)} ${y.toFixed(1)})` : '');
const J = (...a) => a.filter(Boolean).join(' ');
const rect = (x, y, w, h, fill, op = 1) => `<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${w.toFixed(1)}" height="${h.toFixed(1)}" fill="${fill}"${op < 1 ? ` opacity="${op.toFixed(3)}"` : ''}/>`;

// ------------------------------------------------------------------ shared motion grammar
const landOver = (t, a, over = 0.08) => (t < a ? 1 : 1 + over * (1 - spring(t - a, { freq: 3.2, zeta: 0.42 })));
/** a hop that LANDS on beat a: crouch → air → 2-drawing landing squash */
function hopLand(t, a, h = 120, dur = 1 / 3) {
  const p = (t - (a - dur)) / dur;
  if (p < -0.25 || t > a + 0.25) return { hop: 0, sx: 1, sy: 1 };
  if (p < 0) { const k = (p + 0.25) / 0.25; return { hop: 0, sx: 1 + 0.12 * k, sy: 1 - 0.14 * k }; }
  if (p < 1) return { hop: h * Math.sin(Math.PI * p), sx: 0.94, sy: 1.08 };
  const k = 1 - clamp((t - a) / (2 / 12));
  return { hop: 0, sx: 1 + 0.16 * k, sy: 1 - 0.18 * k };
}
/** one accent per beat: 2-frame attack, ~6-frame exponential decay */
function beatKick(t, from, to) {
  if (t < from || t >= to + 0.3) return 0;
  const b = from + Math.floor((t - from) / B(1) + 1e-6) * B(1);
  if (b > to) return 0;
  const d = t - b;
  return d < 2 * F ? d / (2 * F) : Math.exp(-(d - 2 * F) * 12);
}
/** a hop on every beat (≥ 40 px on screen), offset in drawings */
function beatHop(t, from, to, h, offset = 0) {
  const tt = t - offset;
  if (tt < from || tt > to) return 0;
  const ph = ((tt - from) / B(1)) % 1;
  return h * Math.sin(Math.PI * ph);
}
/** misregistration: snaps into register on each hit, drifts out; extra tension on the risers */
function misreg(t) {
  let last = -1;
  for (const h of HITS) if (t >= h) last = h;
  let d = last < 0 ? 6 + 10 * (1 - Math.exp(-t * 0.8)) : 14 * (1 - Math.exp(-(t - last) * 1.5));
  for (const a of [STAB.grep, STAB.patch]) if (t >= a && t < a + 0.3) d += 34 * Math.exp(-(t - a) * 12);
  if (t >= STAB.rise && t < STAB.hit) d += 36 * E.inQuad(clamp((t - STAB.rise) / 0.55));
  if (t >= STAB.wind && t < STAB.reveal) d += 40 * E.inQuad(clamp((t - STAB.wind) / (11.9 - STAB.wind)));
  if (t >= 22.25 && t < STAB.shutter) d += 26 * E.inQuad(clamp((t - 22.25) / 0.65));
  return d;
}
const blinkAt = (t, list) => list.some((a) => t >= a && t < a + 2 * F + 1e-6);

// ------------------------------------------------------------------ chrome (brand + rail), outside the camera
export function chrome(t, L, section, fg) {
  const P = L.P;
  const bs = P ? 40 : 22, bx = P ? 56 : 64, by = P ? 96 : 76;
  const items = [{ k: 'brand', svg: T(bx, by, 'COAUTHORED', { cls: 'ax', size: bs, fill: fg, ls: 0.02 }) + T(bx + measure('COAUTHORED', 'ax', bs, 0.02) + bs * 0.6, by, '2026', { cls: 'ab', size: bs, fill: fg }) }];
  const [idx, jp] = section;
  const x = L.W - (P ? 64 : 70);
  let r = T(x, P ? 100 : 92, idx, { cls: 'ax', size: P ? 40 : 34, fill: fg, anchor: 'middle' });
  [...jp].forEach((ch, i) => { r += `<text class="dela" x="${x}" y="${(P ? 180 : 170) + i * (P ? 56 : 48)}" font-size="${P ? 48 : 46}" fill="${fg}" text-anchor="middle" lang="ja">${ch}</text>`; });
  items.push({ k: 'rail', svg: r });
  return items;
}

// ------------------------------------------------------------------ background: a quiet, beat-driven cursor-cell pattern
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

  // ---- 4.0–5.0 "Our turn.": the frame floods pink, the crew in close-up turns to camera, one unison blink
  if (t >= STAB.ourTurn && t < STAB.s820) {
    add('flood', rect(-40, -40, W + 80, H + 80, PINK));
    const words = P ? ['Our', 'turn.'] : ['Our turn.'];
    const sz = P ? fitSize('turn.', 'ax', W * 0.9, -0.03) : fitSize('Our turn.', 'ax', W * 0.9, -0.03);
    const s = M.reduced ? 1 : landOver(t, STAB.ourTurn, 0.07);
    words.forEach((w, i) => {
      const y = P ? H * 0.2 + i * sz * 0.82 : H * 0.4;
      add('ot' + i, T(W / 2, y, w, { cls: 'ax', size: sz, fill: INK, anchor: 'middle', ls: -0.03 }), S(W / 2, y - sz * 0.35, s));
    });
    const turn = M.reduced ? 0 : tq < STAB.ourTurn + 2 / 12 ? 1 : tq < STAB.ourTurn + 4 / 12 ? 0.5 : 0;
    const ex = !M.reduced && t >= STAB.blink && t < STAB.blink + F ? 'blinkHalf' : !M.reduced && t >= STAB.blink + F && t < STAB.blink + 2 * F ? 'blink' : 'neutral';
    if (!P) {
      const k = (H * 0.5) / 270;
      [['grep', 0.13, 1], ['patch', 0.31, 1.15], ['bash', 0.5, 1.1], ['todo', 0.69, 1], ['fork', 0.87, 1.02]]
        .forEach(([id, fx, ss], i) => add('cu-' + id, agent(id, { x: W * fx, y: H + 30, s: k * ss, turn, flip: i > 2, expr: ex, lookY: 0, armL: 14, armR: 14, cu: true })));
    } else {
      const k = (H * 0.46) / 266;
      add('cu-grep', agent('grep', { x: W * 0.16, y: H - 420, s: k * 0.5, turn, expr: ex, cu: true }));
      add('cu-patch', agent('patch', { x: W * 0.84, y: H - 380, s: k * 0.55, turn, flip: true, expr: ex, cu: true }));
      add('cu-fork', agent('fork', { x: W * 0.5, y: H + 40, s: k * 0.86, turn, expr: ex, cu: true }));
    }
    return { ground: PINK, items, section: ['01', '圧縮中'], fg: INK };
  }

  const pat = cellPattern(L, t, INK);
  add('pat', pat.dim); add('pat-hot', M.reduced ? '' : pat.hot);

  // ---- the year, and the numbers that crush it
  const showNum = t >= STAB.c260 && t < STAB.st1 ? String(D.compactions) : D.yearStr;
  const flip = !M.reduced && ((t >= STAB.c260 && t < STAB.c260 + 2 * F) || (t >= STAB.st1 && t < STAB.st1 + 2 * F)) ? 0.3 : 1; // split-flap: 2 squeezed frames
  const steps = [[0, 1], [STAB.patch, 0.96], [STAB.st1, 0.78], [STAB.st2, 0.62], [STAB.s820, 0.46], [STAB.s295, 0.3]];
  let sy = 1, prev = 1, lastA = 0;
  for (const [a, v] of steps) if (tq >= a - 1e-6) { prev = sy; sy = v; lastA = a; }
  if (!M.reduced && lastA > 0) sy = lerp(prev, sy, Math.min(1.1, sp(t, lastA, { freq: 4, zeta: 0.5 })));
  // 6.0 → 6.333: everything is compacted into ONE cube
  const kc = M.reduced ? (t >= STAB.one ? 1 : 0) : seg(t, STAB.one, STAB.one + 3 * F, E.outCubic);
  const floor = H - (P ? 60 : 40);
  const cube0 = P ? W * 0.42 : H * 0.3;
  let topY = floor;
  if (kc < 1) {
    const g = [];
    let top;
    if (!P) {
      const ysz = fitSize(showNum.length === 4 ? '2026' : showNum, 'ax', W * 1.02, -0.04);
      const capH = ysz * 0.72;
      g.push({ k: 'yr-plate', svg: T(0, 0, showNum, { cls: 'ax', size: ysz, fill: PINK, ls: -0.04 }), tf: J(Tr(-W * 0.01 + mis, floor + mis * 0.5), `scale(1 ${(sy * flip).toFixed(4)})`) });
      g.push({ k: 'yr', svg: T(0, 0, showNum, { cls: 'ax', size: ysz, fill: INK, ls: -0.04 }), tf: J(Tr(-W * 0.01, floor), `scale(1 ${(sy * flip).toFixed(4)})`) });
      top = floor - capH * sy;
    } else {
      // portrait: always stacked 20 / 26 so a crop can never read "2020"
      const lines = showNum.length === 4 ? [showNum.slice(0, 2), showNum.slice(2)] : [showNum];
      const ysz = fitSize(lines.length === 2 ? '20' : showNum, 'ax', W * 1.0, -0.04);
      const capH = ysz * 0.72, lh = capH * sy * 1.16;
      lines.forEach((ln, i) => {
        const b = floor - (lines.length - 1 - i) * lh;
        g.push({ k: 'yr-plate' + i, svg: T(0, 0, ln, { cls: 'ax', size: ysz, fill: PINK, ls: -0.04 }), tf: J(Tr(-10 + mis, b + mis * 0.5), `scale(1 ${(sy * flip).toFixed(4)})`) });
        g.push({ k: 'yr' + i, svg: T(0, 0, ln, { cls: 'ax', size: ysz, fill: INK, ls: -0.04 }), tf: J(Tr(-10, b), `scale(1 ${(sy * flip).toFixed(4)})`) });
      });
      top = floor - (lines.length - 1) * lh - capH * sy;
    }
    // 820 and 295 stomp down onto the year: each lands ON its stab and stays ≥ 0.8 s
    const nsz = P ? fitSize(String(Math.max(D.sessions, D.activeDays)), 'ax', W * 0.78, -0.04) : Math.min(H * 0.6, fitSize(String(Math.max(D.sessions, D.activeDays)), 'ax', W * 0.43, -0.04));
    const drop = (a) => (M.reduced ? 0 : t < a ? -H * 1.2 * (1 - clamp((t - (a - 3 * F)) / (3 * F))) : 0);
    const nsq = (a) => (M.reduced ? 1 : t >= a && t < a + 4 * F ? 0.82 : 1);
    let numTop = top;
    if (t >= STAB.s820 - 3 * F) {
      const x = P ? 40 : W * 0.05;
      g.push({ k: 'n820p', svg: T(0, 0, String(D.sessions), { cls: 'ax', size: nsz, fill: PINK, ls: -0.04 }), tf: J(Tr(x + mis * 0.6, top + drop(STAB.s820) + 6), `scale(1 ${nsq(STAB.s820)})`) });
      g.push({ k: 'n820', svg: T(0, 0, String(D.sessions), { cls: 'ax', size: nsz, fill: INK, ls: -0.04 }), tf: J(Tr(x, top + drop(STAB.s820)), `scale(1 ${nsq(STAB.s820)})`) });
      g.push({ k: 'l820', svg: T(x + 8, top - nsz * 0.78, 'sessions.', { cls: 'ax112', size: P ? 64 : 58, fill: INK }), op: t >= STAB.s820 ? 1 : 0 });
      numTop = top - nsz * 0.72;
    }
    if (t >= STAB.s295 - 3 * F) {
      const w = measure(String(D.activeDays), 'ax', nsz, -0.04);
      const x = P ? (W - w) / 2 + 40 : W * 0.95 - w;
      const y = P ? top - nsz * 0.72 - 110 : top;
      g.push({ k: 'n295p', svg: T(0, 0, String(D.activeDays), { cls: 'ax', size: nsz, fill: PINK, ls: -0.04 }), tf: J(Tr(x + mis * 0.6, y + drop(STAB.s295) + 6), `scale(1 ${nsq(STAB.s295)})`) });
      g.push({ k: 'n295', svg: T(0, 0, String(D.activeDays), { cls: 'ax', size: nsz, fill: INK, ls: -0.04 }), tf: J(Tr(x, y + drop(STAB.s295)), `scale(1 ${nsq(STAB.s295)})`) });
      g.push({ k: 'l295', svg: T(x + 8, y - nsz * 0.78, 'days.', { cls: 'ax112', size: P ? 64 : 58, fill: INK }), op: t >= STAB.s295 ? 1 : 0 });
      if (P) numTop = y - nsz * 0.72;
    }
    // squeeze everything toward the cube's footprint
    const cx = W / 2;
    const sxK = lerp(1, cube0 / W, kc), syK = lerp(1, Math.min(1, cube0 / Math.max(1, floor - numTop)), kc);
    const sqz = kc > 0 ? `translate(${cx} ${floor}) scale(${sxK.toFixed(4)} ${syK.toFixed(4)}) translate(${-cx} ${-floor})` : '';
    items.push(...g.map((it) => ({ ...it, tf: J(sqz, it.tf) })));
    topY = lerp(top, floor - cube0, kc);
  }

  // ---- 6.333 → 8.0: one dense cube, crushed digits still visible; it swells until the camera is inside it
  let cubeSize = cube0, cubeCx = W / 2, cubeCy = floor - cube0 / 2;
  if (kc >= 1) {
    const sw = M.reduced ? 0 : E.inQuad(clamp((Math.min(t, 7.8) - STAB.rise) / (7.8 - STAB.rise)));
    const gulp = M.reduced ? 0 : t >= STAB.gulp && t < 7.8 ? 0.2 * Math.exp(-(t - STAB.gulp) * 9) : 0;
    const big = Math.max(W, H) * 1.1;
    cubeSize = lerp(cube0, big, sw) * (1 + gulp);
    cubeCy = lerp(floor - cube0 / 2, H / 2, sw);
    const c = cubeSize, x0 = cubeCx - c / 2, y0 = cubeCy - c / 2, c0 = cube0;
    // built once at its compacted size, then scaled: the crushed year (designer's cube) + legible pink strata of the numbers
    const strata = [D.yearStr, String(D.sessions), String(D.activeDays), D.yearStr, String(D.compactions)];
    let inner = '';
    strata.forEach((st, i) => { inner += `<g transform="translate(${(-c0 * 0.52).toFixed(1)} ${(-c0 * 0.5 + c0 * (0.2 + i * 0.18)).toFixed(1)}) scale(1 0.22)">${T(0, 0, st, { cls: 'ax', size: c0 * 0.62, fill: PINK, ls: -0.06, op: 0.55 })}</g>`; });
    const cubeSvg = yearCube(0, 0, c0, { id: 'yc', plate: 0, k: 1 }) + `<clipPath id="ycs"><rect x="${(-c0 / 2).toFixed(1)}" y="${(-c0 / 2).toFixed(1)}" width="${c0.toFixed(1)}" height="${c0.toFixed(1)}"/></clipPath><g clip-path="url(#ycs)">${inner}</g>`;
    add('cube-plate', rect(-c0 / 2, -c0 / 2, c0, c0, PINK), J(Tr(cubeCx + mis, cubeCy + mis * 0.5), `scale(${(c / c0).toFixed(4)})`));
    add('cube', cubeSvg, J(Tr(cubeCx, cubeCy), `scale(${(c / c0).toFixed(4)})`));
    topY = y0;
  }

  // ---- headline: only "Compacting" types (the one typewriter in the film); then "One summary."
  const hsz = P ? fitSize('Compacting', 'ax112', W * 0.62, -0.03) : 150;
  const hy = P ? 260 : 250;
  if (t < STAB.ourTurn) {
    const word = 'Compacting';
    const n = M.reduced ? word.length : Math.min(word.length, 1 + Math.floor(tq / (1 / 12)));
    const typed = word.slice(0, n);
    let h = T(60, hy, typed, { cls: 'ax112', size: hsz, ls: -0.03 });
    if (n === word.length) {
      const k = Math.floor(t / B(1)) % 3, ex = 60 + measure(word, 'ax112', hsz, -0.03) + 20;
      [0, 1, 2].forEach((i) => { h += rect(ex + i * hsz * 0.3, hy - hsz * 0.2, hsz * 0.19, hsz * 0.2, INK, i === k ? 1 : 0.16); });
    } else h += userCursor(60 + measure(typed, 'ax112', hsz, -0.03) + 10, hy, hsz * 0.72, true, PINK);
    add('hl', h);
    if (t >= STAB.patch && D.lines.did) {
      const ds = Math.min(P ? 64 : 60, P ? fitSize(D.lines.did, 'ab', W - 120) : 60);
      add('did', T(64, hy + (P ? 90 : 96), D.lines.did, { cls: 'ab', size: ds }));
    }
  } else if (t >= STAB.one) {
    const s = M.reduced ? 1 : landOver(t, STAB.one, 0.07);
    const osz = P ? fitSize('One summary.', 'ax112', W - 200, -0.03) : 150;
    add('hl', T(60, hy, 'One summary.', { cls: 'ax112', size: osz, ls: -0.03 }), S(60, hy, s), t >= 7.6 && !M.reduced ? 1 - clamp((t - 7.6) / 0.15) : 1);
  }

  // ---- the crew (bigger than v1); FORK is the foreground body
  const sc = P ? 0.62 : 0.78;
  const crouch = M.reduced ? 0 : t >= STAB.gulp ? 1 : t >= STAB.rise ? 0.5 : 0;
  const cr = (o) => (crouch ? { ...o, sx: (o.sx || 1) * (1 + 0.1 * crouch), sy: (o.sy || 1) * (1 - 0.14 * crouch), armL: 30, armR: 30, expr: 'wide', lookY: -0.5, hop: 0 } : o);
  const stomps = [STAB.st1, STAB.st2, STAB.s820, STAB.s295];
  const stomp = (tt, k = 1) => { if (M.reduced) return {}; let r = { hop: 0, sx: 1, sy: 1 }; for (const a of stomps) { const h = hopLand(tt, a, 100 * k); if (h.hop || h.sx !== 1) r = h; } return r; };
  const pos = P ? [0.16, 0.4, 0.62, 0.84] : [0.16, 0.36, 0.56, 0.74];
  // around the cube after the compaction; pushed off the frame as it swells
  const around = (fx, i) => {
    if (kc < 1) return { x: W * fx, y: topY + 6 };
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
    const y = kc >= 1 ? cubeCy - cubeSize / 2 : g.y;
    const x = kc >= 1 ? cubeCx + 20 : g.x;
    add('bash', agent('bash', cr({ x, y: y - air, s: sc, lean: -12, ...(air > 0 ? pose('air') : {}), expr: 'triumph', ...stomp(tq, 1.2) })));
  }
  if (t >= STAB.st1 - 3 * F) {
    const g = around(pos[3], 3);
    const fall = !M.reduced && t < STAB.st1 ? -H * (1 - clamp((t - (STAB.st1 - 3 * F)) / (3 * F))) : 0;
    add('todo', agent('todo', cr({ x: g.x, y: g.y + fall, s: sc, expr: kc >= 1 ? 'content' : 'thinking', t: Math.floor(t * 6), wobble: [0, 1, 2].map((k) => 6 * Math.sin((t * 3 - k * 0.18) * Math.PI)), crestRot: 8 * Math.sin(tq * 5), ...stomp(tq) })));
  }
  {
    // FORK: the foreground body, watching (designer board K1–K3); slides off as the cube swells
    const fs = P ? 1.25 : 1.45;
    const fx = (P ? W * 0.86 : W * 0.9) + (kc >= 1 ? (cubeSize - cube0) * 0.6 : 0);
    add('fork', agent('fork', cr({ x: fx, y: H + (P ? 80 : 60), s: fs, turn: 0.6, flip: true, expr: blinkAt(tq, [1.0, 3.0]) ? 'blink' : 'smug', look: t < STAB.c260 ? -0.6 : -0.3, lookY: -0.2 })));
  }
  return { ground: PAPER, items, section: ['01', '圧縮中'], fg: INK };
}

// ================================================================== B · THE GUESS (8–12)
function guess(t, tq, L, D, M) {
  const P = L.P, W = L.W, H = L.H;
  const items = [];
  const add = (k, svg, tf, op) => items.push({ k, svg, tf, op });
  const mis = M.reduced ? 6 : misreg(t);
  // the counter: exactly as many cells as hours; one row lights per beat; the number itself stays hidden
  const n = D.hoursR, cols = P ? 36 : 71, rows = Math.ceil(n / cols);
  const gx = P ? 36 : 40, gw = W - gx * 2, gy = P ? H * 0.44 : H * 0.36, gh = P ? H * 0.42 : H * 0.6;
  const cw = gw / cols, ch = gh / rows;
  const litRows = Math.min(rows, Math.max(0, Math.floor((t - 8 + 1e-6) / B(1))));
  let dim = '', lit = '';
  for (let i = 0; i < n; i++) {
    const r = Math.floor(i / cols), c = i % cols;
    const d = `M${(gx + c * cw).toFixed(1)} ${(gy + r * ch).toFixed(1)}h${(cw * 0.72).toFixed(1)}v${(ch * 0.72).toFixed(1)}h${(-cw * 0.72).toFixed(1)}z`;
    if (r < litRows) lit += d; else dim += d;
  }
  const tick = M.reduced ? 0 : beatKick(t, STAB.hit + B(1), STAB.reveal) * 0.12 + (t >= STAB.tap && t < STAB.tap + 0.6 ? 0.5 * Math.exp(-(t - STAB.tap) * 7) : 0);
  add('cells', `<path d="${dim}" fill="${PAPER}" opacity="0.07"/>`);
  add('cells-lit', `<path d="${lit}" fill="${PAPER}"/>`, '', Math.round((0.2 + tick) * 100) / 100);

  // the wind-up: one beat before the hit everything is pulled 4 % toward the centre, plates drift
  const wind = M.reduced ? 0 : E.inQuad(clamp((Math.min(t, 11.9) - STAB.wind) / (11.9 - STAB.wind)));
  const pull = 1 - 0.04 * wind;
  const plate = (k, x, y, str, size, fill, land) => {
    const s = M.reduced ? 1 : landOver(t, land, 0.07);
    add(k + 'p', T(x, y, str, { cls: 'ax', size, fill: PINK, ls: -0.03 }), J(Tr(mis, mis * 0.5), S(W / 2, H / 2, pull), S(x, y, s)));
    add(k, T(x, y, str, { cls: 'ax', size, fill, ls: -0.03 }), J(S(W / 2, H / 2, pull), S(x, y, s)));
  };
  const x0 = P ? 56 : 64;
  const base = P ? fitSize('Guess.', 'ax', W * 0.7, -0.03) : 236;
  if (t < STAB.guess) {
    plate('q1', x0, P ? 380 : 230, 'How many', base * 0.62, PAPER, STAB.hit);
    plate('q2', x0, P ? 380 + base * 1.0 : 230 + base * 1.02, 'hours', base * 1.35, PAPER, STAB.hit);
  } else if (t < STAB.hi1) {
    plate('q1', x0, P ? 380 : 260, 'Go on.', base, PAPER, STAB.guess);
    plate('q2', x0, P ? 380 + base * 0.86 : 260 + base * 0.86, 'Guess.', base, PAPER, STAB.guess + B(1));
  } else {
    // each "Higher." bigger than the last: 1.6×, then 2.6× (cropped by the frame)
    const h1 = P ? fitSize('Higher.', 'ax', W * 0.94, -0.03) : base * 1.6, h2 = h1 * (P ? 1.6 : 2.6 / 1.6), apart = 24 * wind;
    plate('q1', x0, (P ? 360 : 230) - apart, 'Higher.', h1, PAPER, STAB.hi1);
    if (t >= STAB.hi2) plate('q2', P ? -40 : -60, (P ? 360 + h2 * 0.86 : 230 + h2 * 0.8) + apart, 'Higher.', h2, PAPER, STAB.hi2);
  }
  // the question stays as a subtitle until the game starts (reading time)
  if (t < STAB.hi1) add('sub', T(x0 + 4, P ? H * 0.29 : (t < STAB.guess ? 230 + base * 1.02 + 80 : 260 + base * 0.86 + 74), 'How many hours with your agents?', { cls: 'am', size: P ? 46 : 40, fill: PAPER, op: 0.85 }));
  // the self-playing quiz: the user's cursor types a (deliberately low) guess; each "Higher." strikes it out
  const qx = P ? 56 : W * 0.6, qy = P ? H * 0.345 : 330, qs = P ? 96 : 110;
  const [g1, g2] = D.guesses;
  const guessLine = (k, a, strike, str, y) => {
    if (t < a) return;
    const typed = M.reduced ? str : str.slice(0, Math.floor((t - a) * 12) + 1);
    let svg = T(qx, y, typed, { cls: 'monob', size: qs, fill: PINK });
    const w = measure(str, 'monob', qs);
    if (t >= strike) svg += rect(qx - 10, y - qs * 0.38, (w + 20) * (M.reduced ? 1 : clamp((t - strike) / (2 * F))), qs * 0.13, PAPER);
    else if (typed.length === str.length) svg += userCursor(qx + w + 14, y, qs * 0.8, Math.floor(t * 3) % 2 === 0, PINK);
    add(k, svg, S(W / 2, H / 2, pull));
  };
  const showG = P ? t < STAB.hi1 : t < STAB.hi2 + 2 * F;
  if (showG) guessLine('ga', STAB.g1, STAB.hi1, `${g1} h?`, qy);
  if (showG) guessLine('gb', STAB.g2, STAB.hi2, `${g2} h?`, qy + qs * 1.15);
  if (t >= STAB.guess && t < STAB.g1) add('cur', userCursor(qx, qy, qs * 0.8, Math.floor(t * 3) % 2 === 0, PINK));

  // the crew drops in from the top and lands at 8.133; hops on 9.5; turns to the cursor; crouches for the wind-up
  const sc = P ? 0.72 : 0.78;
  const xs = P ? [0.14, 0.34, 0.54, 0.73, 0.9] : [0.56, 0.66, 0.76, 0.86, 0.95];
  const y = P ? H - 90 : H - 40;
  const waiting = t >= STAB.guess;
  ['grep', 'patch', 'bash', 'todo', 'fork'].forEach((id, i) => {
    const land = STAB.land + (i / 12) * 0.5;
    let o = { x: W * xs[i], y, s: sc * (id === 'patch' ? 1.05 : 1), expr: 'thinking', t: Math.floor(t * 6) + i, look: waiting ? -1 : 0, turn: waiting ? 0.6 : 0, flip: waiting && !P };
    if (!M.reduced && tq < land) { const p = clamp((tq - STAB.hit) / (land - STAB.hit)); o = { ...o, ...pose('air'), hop: (H * 0.9 * (1 - p)) / sc }; }
    else if (!M.reduced) o = { ...o, ...hopLand(tq, land, 0, 0.001) };
    if (!M.reduced) o.hop = (o.hop || 0) + beatHop(tq, STAB.tap, STAB.tap + B(1), 70, i / 24);
    if (t >= STAB.riser && t < STAB.wind) o = { ...o, lookY: -0.6, expr: 'wide' };
    if (wind > 0) o = { ...o, sy: 0.86, sx: 1.12, armL: 30, armR: 30, expr: 'wide', lookY: -0.6 };
    if (id === 'bash' && waiting && t < STAB.hi1 && !M.reduced) o.legL = Math.floor((t - STAB.guess) * 3) % 2 ? 12 : 0;
    add('c-' + id, agent(id, o));
  });
  return { ground: INK, items, section: ['02', '何時間'], fg: PAPER };
}

// ================================================================== C · ≈ 994 (12–18)
function revealGeom(L, D) {
  const W = L.W, H = L.H;
  const unit = numeral('≈', 0, 0, 50).width + 4 + numeral(D.hoursStr, 0, 0, 100).width; // width at size 100
  const size = Math.min(H * 0.86, ((W * 0.97) / unit) * 100);
  const aw = numeral('≈', 0, 0, size * 0.5).width;
  const nw = numeral(D.hoursStr, 0, 0, size).width;
  const total = aw + size * 0.04 + nw;
  const x = (W - total) / 2;
  return { size, ax: x, nx: x + aw + size * 0.04, base: H * 0.5 + size * 0.36, cx: W / 2, cy: H * 0.5 - size * 0.0 };
}
function reveal(t, tq, L, D, M) {
  const P = L.P, W = L.W, H = L.H;
  const items = [];
  const add = (k, svg, tf, op) => items.push({ k, svg, tf, op });
  const dt = t - STAB.reveal;
  const impact = M.reduced ? 0 : dt < F ? 1 : dt < 2 * F ? 2 : 0;
  const close = t >= STAB.close;
  // the ink-dominant impact pair: ink silhouettes on yellow, then yellow on ink; held at 116 % through both
  const ground = impact === 1 ? YEL : impact === 2 ? INK : BLUE;
  const fill = impact === 1 ? INK : impact === 2 ? YEL : PINK;
  const scaleIn = M.reduced ? 1 : t < STAB.color ? 1.16 : 1 + 0.16 * (1 - spring(t - STAB.color, { freq: 2.4, zeta: 0.4 }));
  // the plate: registered on the hit, drifts out, kicks on every beat of the celebration
  const kick = M.reduced ? 0 : beatKick(t, STAB.hours, B(50));
  const off = M.reduced ? 12 : 4 + 12 * (1 - Math.exp(-dt * 3)) + 9 * kick;
  // "So close.": the whole number (with ≈) pulls back to make room for BASH's close-up; never cropped to "94"
  const backK = close ? (M.reduced ? 1 : seg(t, STAB.close, STAB.close + 2 * F, E.outCubic)) : 0;
  let boxes = [], numTf = '';
  const accent = (a) => (t >= a && t < a + 0.4 ? Math.exp(-(t - a) * 10) : 0);
  const pump = M.reduced || close ? 1 : 1 + 0.06 * kick + 0.12 * (accent(STAB.days) + accent(STAB.six));
  if (!impact && !close) { const pat = cellPattern(L, t, PAPER, 0.06, M.reduced ? 0.06 : 0.22); add('bpat', pat.dim); add('bpat-hot', pat.hot); }
  if (!P) {
    const G = revealGeom(L, D);
    const numS = scaleIn * pump * lerp(1, 0.48, backK);
    numTf = J(backK ? Tr(W * 0.22 * backK, -H * 0.22 * backK) : '', S(G.cx, G.cy, numS));
    const n = numeral(D.hoursStr, G.nx, G.base, G.size, { fill });
    const ap = numeral('≈', G.ax, G.base - G.size * 0.2, G.size * 0.5, { fill });
    if (!impact) add('num-plate', numeral(D.hoursStr, G.nx, G.base, G.size, { fill: YEL }).svg + numeral('≈', G.ax, G.base - G.size * 0.2, G.size * 0.5, { fill: YEL }).svg, J(numTf, Tr(off, off * 0.6)));
    add('num', ap.svg + n.svg, numTf);
    boxes = n.boxes;
  } else {
    // portrait: ≈ with 9 / 9 / 4 stacked, landing as three hits two drawings apart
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
    numTf = close ? J(Tr(0, -0.33 * H * backK), S(W / 2, H * 0.63, lerp(1, 0.4, backK))) : '';
    add('num', svg, numTf);
  }
  // "hours" lands two beats after the number with 8 % overshoot
  if (t >= STAB.hours && !impact && !close) {
    const hsz = P ? 150 : 170, hx = P ? W - 48 : W - 120, hy = P ? H * 0.855 : H - 190;
    add('hours', T(hx, hy, 'hours', { cls: 'ax', size: hsz, fill: PAPER, anchor: 'end', ls: -0.02 }), S(hx - hsz, hy - hsz * 0.35, M.reduced ? 1 : landOver(t, STAB.hours, 0.08)));
  }
  // captions sit on a solid ink bar, never over the numerals
  const barH = P ? 150 : 118, barY = H - barH;
  const capX = P ? 48 : close ? W * 0.5 : t >= STAB.six ? W * 0.27 : W * 0.34;
  const bar = (txt) => rect(-10, barY, W + 20, barH + 10, INK) + T(capX, barY + barH * 0.66, txt, { cls: 'ax112', size: P ? 54 : 58, fill: PAPER });
  if (t >= STAB.days && t < STAB.six) {
    // the 41 day-cells run the full frame width, one per frame
    const nD = D.days, lit = M.reduced ? nD : Math.min(nD, Math.floor((t - STAB.days) / F) + 1);
    const cy0 = barY - (P ? 70 : 66), cw = (W - 80) / nD;
    let d = '', dd = '';
    for (let i = 0; i < nD; i++) { const p = `M${(40 + i * cw).toFixed(1)} ${cy0.toFixed(1)}h${(cw * 0.7).toFixed(1)}v${P ? 50 : 46}h${(-cw * 0.7).toFixed(1)}z`; if (i < lit) d += p; else dd += p; }
    add('days', `<path d="${dd}" fill="${PAPER}" opacity="0.18"/><path d="${d}" fill="${YEL}"/>`);
  }
  let capSvg = '';
  if (t >= STAB.days && t < STAB.six) capSvg = bar(D.lines.daysLine);
  if (t >= STAB.six && !close && D.sixShort) {
    capSvg = bar(D.sixShort);
    // the last ten hours before 1,000: filled up to the real number, the rest empty and blinking on 8ths
    const cell = P ? 70 : 52, gap = P ? 14 : 10, filled = 10 - D.gapR;
    const on = M.reduced || Math.floor((t - STAB.six) * 6) % 2 === 0;
    const sx = W - (P ? 48 : 80) - 10 * (cell + gap);
    const sy0 = P ? barY - cell - 40 : barY + (barH - cell) / 2;
    for (let i = 0; i < 10; i++) {
      const x = sx + i * (cell + gap);
      capSvg += i < filled ? rect(x, sy0, cell, cell, YEL) : `<rect x="${x.toFixed(1)}" y="${sy0.toFixed(1)}" width="${cell}" height="${cell}" fill="none" stroke="${PAPER}" stroke-width="6" opacity="${on ? 1 : 0.3}"/>`;
    }
  }
  if (close) {
    // "Six short…" stays up (reading time); "So close." is the big line
    const hh = P ? barH * 2.6 : barH * 2;
    capSvg = rect(-10, H - hh, W + 20, hh + 10, INK) + T(capX, H - hh + (P ? 80 : 70), D.sixShort || '', { cls: 'ax112', size: P ? 46 : 46, fill: PAPER }) + T(capX, H - (P ? 70 : 40), 'So close.', { cls: 'ax', size: P ? 124 : 120, fill: PAPER, ls: -0.02 });
  }

  // ---- the cast: two actors on the number, BASH as the big foreground body, FORK unmoved
  const sil = impact ? { silhouette: impact === 1 ? INK : YEL } : {};
  const imp = (id) => (impact ? IMPACT[id] : {});
  const [d1, d2, d4] = boxes;
  if (d1 && !close) {
    const hH = d1.bottom - d1.top;
    const pp = M.reduced ? 1 : sp(tq, STAB.reveal + 1 / 12, { freq: 3, zeta: 0.45 });
    const hop = M.reduced ? 0 : beatHop(tq, STAB.hours, B(50), 110, 2 / 12);
    add('patch', agent('patch', { x: d1.cx - 6, y: d1.top + hH * 0.52 + 80 * (1 - pp), s: P ? 0.5 : 0.46, expr: t < STAB.days ? 'wide' : 'happy', mouth: t < STAB.days ? 'o' : 'grin', armL: 150, armR: 150, hop, ...imp('patch'), ...sil }), numTf);
  }
  if (d2 && !close) {
    // GREP: knocked flat at the base of the second digit (paper keyline on blue); up on the 41-days beat, then hops
    const gx = P ? W * 0.72 : d2.cx + (d2.bottom - d2.top) * 0.3, gy = P ? H * 0.62 : d2.bottom - 6;
    const fall = M.reduced ? (t < STAB.days ? 84 : 0) : t < STAB.days ? 84 * E.outBack(clamp((tq - (STAB.reveal + 1 / 12)) / 0.25)) : 84 * (1 - seg(tq, STAB.days - 0.25, STAB.days + 1 / 12));
    const hop = t >= STAB.days && !M.reduced ? beatHop(tq, STAB.days + B(1), B(50), 70, 1 / 12) : 0;
    add('grep', agent('grep', { x: gx, y: gy, s: P ? 0.66 : 0.62, expr: t < STAB.days ? (dt < 0.5 ? 'tiny' : 'error') : t >= STAB.six ? 'squint' : 'happy', lean: -fall, turn: 1, flip: P, armL: fall > 40 ? 160 : 40, armR: fall > 40 ? 160 : 120, hop, keyline: impact ? 0 : 6, ...imp('grep'), ...sil }), numTf);
  }
  if (d4 && !close) add('fork', agent('fork', { x: d4.x0 + (d4.x1 - d4.x0) * 0.42, y: d4.top + 2, s: P ? 0.55 : 0.5, expr: blinkAt(tq, [13 + 1 / 3, 15 + 2 / 3]) ? 'blink' : 'smug', lean: -8, ...imp('fork'), ...sil }), numTf);
  // BASH: crosses the frame in the air on the hit (one ghost), lands big in the corner on 12.667, celebrates every beat
  {
    const bigS = P ? 1.5 : 1.55;
    let o;
    if (!M.reduced && tq < STAB.hours) {
      const p = clamp((tq - STAB.color) / (STAB.hours - STAB.color));
      o = { x: lerp(W * 1.1, W * 0.17, E.outCubic(p)), y: H * lerp(0.35, 1.0, p * p) + 40, s: bigS, ...pose(p < 0.4 ? 'launch' : 'air') };
    } else {
      o = { x: W * (P ? 0.22 : 0.15), y: P ? H - 160 : H + 40, s: P ? 1.15 : bigS, expr: t >= STAB.six ? 'suspicious' : 'triumph', armL: 150, armR: 150, lean: 8 };
      if (!M.reduced) { o = { ...o, ...hopLand(tq, STAB.hours, 0, 0.001) }; o.hop = beatHop(tq, STAB.hours + B(1), B(50), 60); }
    }
    if (close) {
      // the close-up: BASH's face fills ≥ 45 % of the frame; one unison deflate, error eyes; sleepy on the pickup
      const k = (H * (P ? 0.5 : 0.62)) / 190;
      const second = M.reduced || tq >= STAB.close + 1 / 12;
      o = { x: W * (P ? 0.5 : 0.25), y: H * (P ? 0.8 : 0.86), s: P ? (H * 0.4) / 190 : k, ...pose(second ? 'soClose2' : 'soClose'), turn: 0.2, cu: true };
      if (t >= STAB.pickup) o = { ...o, expr: t >= STAB.pickup + 1 / 12 ? 'shut' : 'half', lookY: 0.7 };
    }
    if (!impact) {
      if (!close && !M.reduced && tq < STAB.hours && tq >= STAB.color) add('bash-ghost', agent('bash', { ...o, x: o.x + 120, silhouette: INKS.red, opacity: 0.3 }));
      add('bash', agent('bash', o));
    } else add('bash', agent('bash', { ...o, x: W * 0.88, y: H * 0.45, s: bigS, ...IMPACT.bash, ...sil }));
  }
  if (capSvg) add('cap', capSvg);
  // 17.61: the light dims 10 % before the night
  if (t >= STAB.pickup) add('dim', rect(-20, -20, W + 40, H + 40, INK, 0.1 * (M.reduced ? 1 : E.inQuad(clamp((t - STAB.pickup) / B(1))))));
  // the ground breathes with the kick (≤ 0.07 relative-luminance step: below the 0.1 flash threshold)
  const groundOut = !impact && !close && !M.reduced && kick > 0 ? mixHex(BLUE, '#FFFFFF', 0.11 * kick) : ground;
  return { ground: groundOut, items, section: ['03', '約九九四時間'], fg: impact === 1 ? INK : PAPER, impact };
}

// ================================================================== D · THE NIGHT (18–26): a campfire scene, the clock is the only light
const POSE_LEAN = { doze1: 6, doze2: 14, doze3: 22 };
const mins = (s) => { const [h, m] = s.split(':').map(Number); return h * 60 + m; };
function nightClock(t, D) {
  const a = mins(D.night.start), b = mins(D.night.end) + (mins(D.night.end) < a ? 1440 : 0);
  // steps land on beats and on the three ticks only (≤ 3 changes per second)
  const keys = [[STAB.clock, 0], [B(64), 0.07], [B(65), 0.14], [STAB.tick1, 0.25], [STAB.tick2, 0.5], [STAB.tick3, 0.83], [STAB.shutter, 1]];
  let k = 0;
  for (const [at, v] of keys) if (t >= at - 1e-6) k = v;
  const m = Math.round(lerp(a, b, k)) % 1440;
  return String(Math.floor(m / 60)).padStart(2, '0') + String(m % 60).padStart(2, '0');
}
function mixHex(a, b, k) { const h = (x) => [1, 3, 5].map((i) => parseInt(x.slice(i, i + 2), 16)); const A = h(a), Bb = h(b); return '#' + A.map((v, i) => Math.round(v + (Bb[i] - v) * k).toString(16).padStart(2, '0')).join(''); }
const nightCw = (id, cw) => { const c = cw?.color || CAST[id].color, s = cw?.shade || CAST[id].shade; return { color: mixHex(c, NIGHT, 0.6), shade: mixHex(s, NIGHT, 0.68), eye: cw?.eye || mixHex(PAPER, NIGHT, 0.12) }; };
const litCw = (id, cw) => { const c = cw?.color || CAST[id].color, s = cw?.shade || CAST[id].shade; return { color: mixHex(c, YEL, 0.18), shade: mixHex(s, YEL, 0.22), eye: cw?.eye || CAST[id].eye }; };
// two-tone cel light from one source and a cast shadow toward camera (after the designer's scenes.js helpers)
function litAgent(id, o, Lx, Ly, uid) {
  const ch = CAST[id], s = o.s || 1, cy = o.y - ch.height * 0.5 * s;
  const r = Math.max(10, Math.hypot(o.x - Lx, cy - Ly) - ch.height * s * 0.3);
  return agent(id, { ...o, colorway: nightCw(id, o.colorway) }) + `<clipPath id="${uid}"><circle cx="${Lx.toFixed(1)}" cy="${Ly.toFixed(1)}" r="${r.toFixed(1)}"/></clipPath><g clip-path="url(#${uid})">${agent(id, { ...o, colorway: litCw(id, o.colorway) })}</g>`;
}
function shadowOf(id, o, Lx, Ly) {
  const ang = (Math.atan2(o.x - Lx, Math.max(40, o.y - Ly)) * 180) / Math.PI;
  return `<g transform="translate(${o.x.toFixed(1)} ${o.y.toFixed(1)}) skewX(${ang.toFixed(1)}) scale(1 -0.4) translate(${(-o.x).toFixed(1)} ${(-o.y).toFixed(1)})">${agent(id, { ...o, silhouette: SHADOW })}</g>`;
}
function night(t, tq, L, D, M) {
  const P = L.P, W = L.W, H = L.H;
  const items = [];
  const add = (k, svg, tf, op) => items.push({ k, svg, tf, op });
  const truck = M.reduced ? 0 : lerp(P ? 30 : 70, P ? -30 : -70, seg(t, STAB.night, DURATION, E.inOutCubic));
  const par = (f) => Tr(truck * f, 0);
  const horizon = P ? H * 0.48 : H * 0.6;
  add('floor', rect(-200, horizon, W + 400, H - horizon + 200, FLOOR) + `<ellipse cx="${W / 2}" cy="${(horizon + (P ? 260 : 210)).toFixed(1)}" rx="${P ? 640 : 920}" ry="${P ? 280 : 220}" fill="${POOL1}"/><ellipse cx="${W / 2}" cy="${(horizon + (P ? 190 : 150)).toFixed(1)}" rx="${P ? 420 : 580}" ry="${P ? 170 : 130}" fill="${POOL2}"/>`, par(0.35));
  // ---- the clock: ≈ 994 (carried over the cut) → calm reels locking one per beat → steps on the ticks → 03:58
  const size0 = P ? W * 0.21 : H * 0.3;
  const clockCx = W / 2 + (P ? 0 : W * 0.06), base = P ? H * 0.36 : H * 0.52;
  const Lx = clockCx, Ly = base - size0 * 0.36; // the light source (crew lighting is computed in the crew's own frame)
  let clockSvg = '', clockTf = '';
  if (!D.night || t < STAB.roll) {
    const bridge = M.reduced ? 1 : clamp((t - STAB.night) / (2 * F));
    const size = lerp(P ? W * 0.5 : H * 0.86 * 0.5, size0 * (P ? 1.9 : 1.1), bridge);
    const aw = numeral('≈', 0, 0, size * 0.5).width, nw = numeral(D.hoursStr, 0, 0, size).width;
    const x = clockCx - (aw + size * 0.04 + nw) / 2;
    clockSvg = numeral('≈', x, base - size * 0.2, size * 0.5, { fill: YEL }).svg + numeral(D.hoursStr, x + aw + size * 0.04, base, size, { fill: YEL }).svg;
  } else {
    const size = P ? W * 0.27 : size0;
    const cell = size * 0.78, colW = size * 0.3, capH = 0.736 * size, pitch = size * 0.95;
    const tgt = [...D.night.start.replace(':', '')].map(Number);
    const start = [(tgt[0] + 9) % 10, 9, 9, 4];
    const locks = [STAB.lock0, STAB.lock1, STAB.lock2, STAB.clock];
    const running = t >= STAB.clock;
    const digits = running ? nightClock(t, D) : null;
    const colonK = M.reduced ? 1 : t < STAB.colon ? 0 : t < STAB.colon + 3 * F ? E.outCubic((t - STAB.colon) / (3 * F)) * 1.04 : 1;
    const total = cell * 4 + colW * Math.min(1, colonK);
    let x = clockCx - total / 2;
    const parts = [];
    for (let i = 0; i < 4; i++) {
      if (i === 2) {
        const cx = x + (colW * Math.min(1, colonK)) / 2, bw = size * 0.1, bh = size * 0.155 * colonK;
        if (colonK > 0) parts.push(`<rect x="${(cx - bw / 2).toFixed(1)}" y="${(base - capH * 0.78).toFixed(1)}" width="${bw.toFixed(1)}" height="${bh.toFixed(1)}" rx="${(size * 0.014).toFixed(1)}" fill="${YEL}"/><rect x="${(cx - bw / 2).toFixed(1)}" y="${(base - capH * 0.36).toFixed(1)}" width="${bw.toFixed(1)}" height="${bh.toFixed(1)}" rx="${(size * 0.014).toFixed(1)}" fill="${YEL}"/>`);
        x += colW * Math.min(1, colonK);
      }
      if (running || M.reduced) {
        const d = running ? digits[i] : String(tgt[i]);
        const w = numeral(d, 0, 0, size).width;
        parts.push(numeral(d, x + (cell - w) / 2, base, size, { fill: YEL }).svg);
      } else {
        // a calm reel: decelerates (ease-out-cubic) into its lock, dimmed while rolling, lights up on its beat with a 4 % knock
        const lk = locks[i];
        const dist = ((((tgt[i] - start[i]) % 10) + 10) % 10) || 10;
        const u = clamp((t - STAB.roll) / (lk - STAB.roll));
        if (t >= lk) {
          const w = numeral(String(tgt[i]), 0, 0, size).width;
          parts.push(`<g transform="${S(x + cell / 2, base - capH / 2, t < lk + 2 * F ? 1.04 : 1)}">${numeral(String(tgt[i]), x + (cell - w) / 2, base, size, { fill: YEL }).svg}</g>`);
        } else {
          const p = start[i] + dist * E.outCubic(u), dd = Math.floor(p), fr = p - dd;
          let reel = '';
          for (const k of [0, 1]) {
            const dig = String((((dd + k) % 10) + 10) % 10), w = numeral(dig, 0, 0, size).width;
            reel += numeral(dig, x + (cell - w) / 2, base - fr * pitch + k * pitch, size, { fill: YEL }).svg.replace(/fill="[^"]*"/g, `fill="none" stroke="${YEL}" stroke-width="${(size * 0.012).toFixed(1)}"`);
          }
          parts.push(`<clipPath id="rl${i}"><rect x="${x.toFixed(1)}" y="${(base - capH - size * 0.06).toFixed(1)}" width="${cell.toFixed(1)}" height="${(capH + size * 0.12).toFixed(1)}"/></clipPath><g clip-path="url(#rl${i})">${reel}</g>`);
        }
      }
      x += cell;
    }
    clockSvg = parts.join('');
    // the ticks land: a 3 % knock on each step; the slam on 03:58
    let knock = 0;
    for (const a of [STAB.clock, B(64), B(65), STAB.tick1, STAB.tick2, STAB.tick3]) if (t >= a && t < a + 0.3) knock = 0.03 * Math.exp(-(t - a) * 14);
    if (t >= STAB.shutter) knock = 0.05 * (1 - spring(t - STAB.shutter, { freq: 4, zeta: 0.5 }));
    clockTf = S(clockCx, base - size * 0.36, 1 + (M.reduced ? 0 : knock));
    // "21:49 →" composed into the clock line once it runs: the arrow points at the big clock
    if (running || (M.reduced && t >= STAB.clock)) {
      const ssz = P ? 64 : 72, label = `${D.night.start} →`;
      const lw = measure(label, 'ab', ssz);
      const lx = P ? clockCx - lw / 2 : clockCx - total / 2 - lw - 36;
      const ly = P ? base - size * 1.05 : base;
      add('from', `<text class="dela" x="${lx.toFixed(1)}" y="${ly.toFixed(1)}" font-size="${ssz}" fill="${PAPER}">${esc(label)}</text>`, par(0.35));
    }
  }
  add('clock', clockSvg, J(par(0.35), clockTf));

  // ---- the crew around the clock, in depth; shadows fall toward camera; FORK (nocturnal) is the only one awake
  const awake = tq >= STAB.shutter;
  const asleep = tq >= STAB.clock && !awake;
  const ticks = [STAB.tick1, STAB.tick2, STAB.tick3, B(64), B(65)];
  const nod = (i) => { if (M.reduced) return 0; let l = 0; for (const a of ticks) { const d = tq - a - i / 24; if (d >= 0 && d < 0.3) l = Math.sin((Math.PI * d) / 0.3); } return l; };
  const crewPos = P
    ? { grep: [0.2, 0.6, 0.95], patch: [0.8, 0.62, 0.98], todo: [0.64, 0.56, 0.72], fork: [0.4, 0.7, 1.35], bash: [0.72, 1.0, 2.5] }
    : { grep: [0.31, 0.7, 0.86], patch: [0.69, 0.72, 0.88], todo: [0.79, 0.66, 0.68], fork: [0.52, 0.84, 1.2], bash: [0.07, 1.1, 2.05] };
  const crewPose = (id, i) => {
    const [fx, fy, s] = crewPos[id];
    const o = { x: W * fx, y: H * fy, s, flip: fx > 0.5, turn: id === 'bash' ? 0.4 : 1 };
    if (awake) return { ...o, ...pose('snap'), turn: o.turn };
    if (asleep) { const n = nod(i); const lvl = tq >= STAB.tick3 ? 'doze3' : tq >= STAB.tick2 ? 'doze2' : 'doze1'; return { ...o, ...pose(lvl), turn: o.turn, lean: (POSE_LEAN[lvl] || 6) + 10 * n }; }
    return { ...o, ...pose('sitAwake'), turn: o.turn, expr: 'thinking', t: Math.floor(t * 6) + i };
  };
  const opts = ['todo', 'grep', 'patch'].map((id, i) => [id, crewPose(id, i)]);
  // FORK faces the clock (3/4) throughout; on the 24.0 downbeat it turns to camera through one in-between drawing
  const fi = M.reduced ? (t >= STAB.talk ? 3 : 0) : tq < STAB.talk ? 0 : Math.min(3, Math.floor((tq - STAB.talk) * 12 + 1e-6) + 1);
  const [ffx, ffy, ffs] = crewPos.fork;
  const forkO = { x: W * ffx, y: H * ffy, s: ffs, flip: true, sit: true, colorway: NOCT, armL: 10, armR: 10, ...(t < STAB.talk ? { turn: 1, expr: t < STAB.shutter ? 'neutral' : 'wide', lookY: -0.2 } : FORK_TURN[fi]) };
  let mid = '';
  opts.forEach(([id, o]) => { mid += shadowOf(id, o, Lx, Ly); });
  mid += shadowOf('fork', forkO, Lx, Ly);
  opts.forEach(([id, o], i) => { mid += litAgent(id, o, Lx, Ly, `lit${i}`); });
  mid += litAgent('fork', forkO, Lx, Ly, 'litf');
  add('crew', mid, par(1));
  const bo = crewPose('bash', 4);
  add('bashfg', shadowOf('bash', bo, Lx, Ly) + litAgent('bash', bo, Lx, Ly, 'litb'), par(1.8));

  // ---- words: no typewriter here; the night's hook type is large
  const tx = P ? 56 : 64, ty = P ? 220 : 170, s1 = P ? 84 : 78;
  if (D.oneMoreNight && t < B(62)) {
    add('w1', T(tx, ty, 'One more night', { cls: 'ax112', size: s1, fill: PAPER }));
    if (t >= STAB.roll) add('w2', T(tx, ty + s1 * 1.08, 'would have done it.', { cls: 'ax112', size: s1, fill: YEL }));
  } else if (D.lines.night && t < STAB.shutter && t >= (D.oneMoreNight ? B(62) : STAB.night)) {
    add('w1', T(tx, ty, D.lines.night, { cls: 'ax112', size: s1, fill: PAPER }));
  }
  if (t >= STAB.talk && D.lines.talk) {
    const ls = P ? fitSize(D.lines.talk.slice(0, 22), 'ax', W - 160) : 84;
    const svg = P ? T(tx, 240, D.lines.talk.slice(0, 22), { cls: 'ax', size: ls, fill: PAPER }) + T(tx, 240 + ls * 1.15, D.lines.talk.slice(22), { cls: 'ax', size: ls, fill: PAPER })
      : T(W - 130, H - 70, D.lines.talk, { cls: 'ax', size: 72, fill: PAPER, anchor: 'end' });
    add('talk', svg);
    // 話がある as hook type: large, vertical, yellow
    const js = P ? 150 : 150, jx = W - 110;
    let j = '';
    if (P) j = `<text class="dela" x="${W / 2}" y="${(H * 0.36 + 230).toFixed(1)}" font-size="${js}" fill="${YEL}" text-anchor="middle" lang="ja">話がある</text>`;
    else [...'話がある'].forEach((c, i) => { j += `<text class="dela" x="${jx}" y="${(230 + i * js * 1.02).toFixed(1)}" font-size="${js}" fill="${YEL}" text-anchor="middle" lang="ja">${c}</text>`; });
    add('hook', j);
  }
  return { ground: NIGHT, items, section: ['04', '深夜'], fg: YEL, hideRail: t >= STAB.talk };
}

// ================================================================== frame
const on2 = (t) => Math.floor(t * 12 + 1e-6) / 12;
// Reduced motion: its own timeline of composed stills (settled poses), each card held ≥ 1.5× its reading time
export const RM_KEYS = [0.4, 1.6, 2.1, 2.9, 3.5, 4.2, 5.1, 5.6, 6.5, 8.2, 10.1, 10.5, 11.1, 11.6, 12.1, 12.8, 14.1, 16.0, 17.0, 18.1, 19.1, 20.7, 21.1, 22.0, 22.5, 22.85, 23.05, 24.05];
export function frameAt(t, L, D, M) {
  let tt = t;
  if (M.reduced) { let k = RM_KEYS[0]; for (const x of RM_KEYS) if (x <= t) k = x; tt = k; }
  const stop = !M.reduced && STOPS.find(([a, b]) => tt >= a && tt < b);
  if (stop) tt = stop[0] - 1e-3; // the whole picture freezes in the musical stops
  const tq = M.reduced ? tt : on2(tt);
  const f = tt < STAB.hit ? opening(tt, tq, L, D, M) : tt < STAB.reveal ? guess(tt, tq, L, D, M) : tt < STAB.night ? reveal(tt, tq, L, D, M) : night(tt, tq, L, D, M);
  // camera: a small kick on 8.0; the one big shake on 12.0
  let cx = 0, cy = 0;
  if (!M.reduced) {
    const kick = (a, amp, dec) => { if (tt >= a && tt < a + 0.8) { const e = Math.exp(-(tt - a) * dec) * amp; cx += noise(a * 9 + (tt - a) * 34) * e; cy += noise(a * 5 + 40 + (tt - a) * 37) * e; } };
    kick(STAB.hit, 6, 12); kick(STAB.reveal, 30, 6);
  }
  const ch = chrome(tt, L, f.section, f.fg).filter((it) => !(f.hideRail && it.k === 'rail') && !(f.impact && it.k === 'brand'));
  return { ...f, cam: Tr(cx, cy), chrome: ch, grainSeed: Math.floor(tt * 12), tt };
}
// transcript: every card, in order, including the guesses
export function captions(D) {
  const c = [[0, 'Compacting 2026.'], ...(D.lines.did ? [[STAB.patch, D.lines.did]] : []), [STAB.ourTurn, 'Our turn.'], [STAB.s820, D.lines.sessions], [STAB.s295, D.lines.days], [STAB.one, 'One summary.'], [STAB.hit, 'How many hours with your agents?'], [STAB.guess, 'Go on. Guess.'], [STAB.g1, `A guess: ${D.guesses[0]} hours?`], [STAB.hi1, `Higher. (${D.guesses[0]} is struck out.)`], [STAB.g2, `A guess: ${D.guesses[1]} hours?`], [STAB.hi2, `Higher. (${D.guesses[1]} is struck out.)`], [STAB.reveal, `About ${D.hoursStr} hours.`], [STAB.days, D.lines.daysLine.replace('≈', 'about')]];
  if (D.sixShort) c.push([STAB.six, D.sixShort], [STAB.close, 'So close.']);
  if (D.oneMoreNight) c.push([STAB.night, 'One more night'], [STAB.roll, 'would have done it.']);
  if (D.night) c.push([B(62), `${D.lines.night} ${D.night.start} to ${D.night.end}.`], [STAB.talk, D.lines.talk]);
  return c;
}
export const DEFS = () => `<defs>${keylineDefs()}</defs>`;
