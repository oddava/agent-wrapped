// Coauthored 2026 · the 24 s proof. Every frame is a pure function of t (seconds on the cue clock).
// Cast: prototypes/round2-characters/cast.js (imported, never forked). Techniques inside the universe:
// OVERPRINT registration (a second ink plate that drifts out of register under tension and snaps
// back on the beat) and TEXT MODE exact counts (994 cells, 41 cells, 1,000 slots with 6 empty).
// Timing grammar: production/round2/motion/TIMING.md. Anchors: 8.0 hit · 12.0 reveal · 17.0 laugh ·
// 18.0 night · 23.0 stop. Poses on 2s (12 fps), type/camera/numerals on 1s.

import { agent, userCursor, COLORWAYS } from '/prototypes/round2-characters/cast.js';
import { numeral, INK, PAPER, INKS } from '/prototypes/round2-characters/kit.js';
import { clamp, E, spring, noise } from '/prototypes/lab/shared/motion.js';

const lerp = (a, b, p) => a + (b - a) * p;
const seg = (t, a, b, e = E.inOutCubic) => e(clamp((t - a) / (b - a)));
const sp = (t, a, o = {}) => (t < a ? 0 : spring(t - a, o));
const NOCT = COLORWAYS.Nocturnal.fork;
const MID = INKS.midnight;
export const STAB = {
  grep: 0.667, patch: 1.5, c260: 2.0, ourTurn: 4.0, s820: 5.0, s295: 5.5, one: 6.0, rise: 7.24, pickup: 7.5,
  hit: 8.0, tease: 8.625, tap: 9.5, guess: 10.0, hi1: 11.0, hi2: 11.5, reveal: 12.0, days: 14.0, six: 16.0,
  close: 17.0, night: 18.0, clock: 21.0, tick1: 22.0, tick2: 22.5, tick3: 22.833, shutter: 23.0,
};
export const STOPS = [[7.79, 8.0], [11.92, 12.0], [16.965, 17.0], [17.975, 18.0], [22.942, 23.0]];
export const DURATION = 26;

// ---------------------------------------------------------------- type (CSP-safe: classes + attributes)
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');
const mctx = document.createElement('canvas').getContext('2d');
const CLS = { ax: ['900', 'expanded'], ax112: ['900', 'semi-expanded'], ab: ['800', 'normal'], am: ['700', 'normal'], mono: ['500', 'normal'], monob: ['700', 'normal'] };
export function measure(str, cls, size, ls = 0) {
  const [w, st] = CLS[cls] || ['900', 'normal'];
  mctx.font = `${w} ${size}px ${cls.startsWith('mono') ? 'Martian' : 'Archivo'}`;
  mctx.fontStretch = st;
  mctx.letterSpacing = ls * size + 'px';
  return mctx.measureText(str).width;
}
function T(x, y, str, { cls = 'ax', size = 40, fill = INK, anchor = 'start', ls = 0, op = 1, rot = 0 } = {}) {
  const tf = rot ? ` transform="rotate(${rot} ${x} ${y})"` : '';
  return `<text class="${cls}" x="${x.toFixed(1)}" y="${y.toFixed(1)}" font-size="${size.toFixed(1)}" fill="${fill}" text-anchor="${anchor}" letter-spacing="${ls}em"${op < 1 ? ` opacity="${op}"` : ''}${tf}>${esc(str)}</text>`;
}
/** Hero type with an overprint plate: pink plate offset by `mis` px under the main ink. */
function plateType(x, y, str, size, fill, mis, plate = INKS.pink, cls = 'ax', ls = -0.03) {
  return T(x + mis, y + mis * 0.5, str, { cls, size, fill: plate, ls }) + T(x, y, str, { cls, size, fill, ls });
}
function brand(L, fg) {
  return T(64, 76, 'COAUTHORED', { cls: 'ax', size: 22, fill: fg, ls: 0.02 }) + T(64 + measure('COAUTHORED', 'ax', 22, 0.02) + 14, 76, '2026', { cls: 'ab', size: 22, fill: fg });
}
function rail(L, idx, jp, fg) {
  const x = L.W - (L.P ? 56 : 70);
  let s = T(x, 92, idx, { cls: 'ax', size: L.P ? 28 : 34, fill: fg, anchor: 'middle' });
  [...jp].forEach((ch, i) => { s += `<text class="dela" x="${x}" y="${170 + i * 48}" font-size="${L.P ? 38 : 46}" fill="${fg}" text-anchor="middle">${ch}</text>`; });
  return s;
}
function cellsGrid(x, y, n, lit, { cols, cw, ch, gap, fill, dim = 0.16, empty = 0, emptyBlink = 1 }) {
  let s = '';
  for (let i = 0; i < n; i++) {
    const cx = x + (i % cols) * (cw + gap), cy = y + Math.floor(i / cols) * (ch + gap);
    if (i >= n - empty) s += `<rect x="${cx + 1}" y="${cy + 1}" width="${cw - 2}" height="${ch - 2}" fill="none" stroke="${fill}" stroke-width="2" opacity="${emptyBlink}"/>`;
    else s += `<rect x="${cx}" y="${cy}" width="${cw}" height="${ch}" fill="${fill}"${i < lit ? '' : ` opacity="${dim}"`}/>`;
  }
  return s;
}
// hop that LANDS on beat a: crouch (anticipation) → stretch in air → 2-drawing landing squash
function hopLand(t, a, h = 120, dur = 0.333) {
  const p = (t - (a - dur)) / dur;
  if (p < -0.25 || t > a + 0.25) return { hop: 0, sx: 1, sy: 1 };
  if (p < 0) { const k = (p + 0.25) / 0.25; return { hop: 0, sx: 1 + 0.12 * k, sy: 1 - 0.14 * k }; }
  if (p < 1) return { hop: h * Math.sin(Math.PI * p), sx: 0.94, sy: 1.08 };
  const k = 1 - clamp((t - a) / 0.167);
  return { hop: 0, sx: 1 + 0.16 * k, sy: 1 - 0.18 * k };
}
const blinkAt = (t, list) => list.some((a) => t >= a && t < a + 0.084);

// ================================================================ A · OPENING (0–8)
function opening(t, tq, L, M) {
  const P = L.P;
  let s = brand(L, INK);
  const hsz = P ? 150 : 196;
  const hl = t < STAB.ourTurn ? 'Compacting' : t < STAB.s820 ? 'Our turn.' : t < STAB.s295 ? '820 sessions.' : t < STAB.one ? '295 days.' : 'One summary.';
  const hy = P ? 330 : 300;
  // 0–0.33: only the user's cursor blinks. Then the headline types on 2s.
  if (t < 0.333) s += userCursor(60, hy, hsz * 0.72, true, INKS.pink);
  const n = t < STAB.ourTurn ? Math.min(hl.length, Math.max(0, Math.floor((tq - 0.333) / (2 / 24)) + 1)) : hl.length;
  const typed = hl.slice(0, n);
  const fitSz = P ? Math.min(hsz, (L.W - 150) / measure(hl, 'ax112', 1, -0.03)) : hsz;
  s += T(60, hy, typed, { cls: 'ax112', size: fitSz, ls: -0.03 });
  if (t < STAB.ourTurn && n === hl.length) {
    const k = Math.floor(t / (60 / 180)) % 3;
    const ex = 60 + measure(hl, 'ax112', fitSz, -0.03) + 22;
    [0, 1, 2].forEach((i) => { s += `<rect x="${ex + i * fitSz * 0.29}" y="${hy - fitSz * 0.2}" width="${fitSz * 0.18}" height="${fitSz * 0.2}" fill="${INK}" opacity="${i === k ? 1 : 0.16}"/>`; });
  } else if (t >= 0.333 && t < STAB.ourTurn) s += userCursor(60 + measure(typed, 'ax112', fitSz, -0.03) + 10, hy, fitSz * 0.72, true, INKS.pink);
  if (t >= STAB.grep && t < STAB.ourTurn) s += T(66, hy + (P ? 70 : 74), '/compact 2026'.slice(0, Math.floor((t - STAB.grep) * 24)), { cls: 'mono', size: P ? 28 : 25 });
  if (t >= STAB.c260 && t < STAB.ourTurn) {
    const words = ['Your', 'agents', 'did', 'this', '260', 'times.'];
    const k = Math.min(words.length, 1 + Math.floor((t - STAB.c260) / (1 / 6)));
    s += T(66, hy + (P ? 150 : 150), words.slice(0, k).join(' '), { cls: 'ab', size: P ? 54 : 60 });
  }
  // the year: risen on 2.0, then each stomp squashes it flatter, until it is one line (= one summary)
  const base = L.H - 34;
  const stomps = [[2.667, 0.62], [3.333, 0.44], [STAB.s820, 0.3], [STAB.s295, 0.18], [STAB.one, 0.03]];
  let sy = 0.78, prev = 0.78;
  for (const [a, v] of stomps) if (tq >= a) { prev = sy; sy = v; }
  const last = stomps.filter(([a]) => tq >= a).pop();
  if (last) sy = lerp(prev, sy, Math.min(1.1, sp(t, last[0], { freq: 4, zeta: 0.5 })));
  const rise0 = P ? 420 : 250;
  const rise = t < STAB.c260 ? rise0 : rise0 * (1 - seg(t, STAB.c260, STAB.c260 + 0.25, E.outCubic));
  let mis = 12;
  if (t >= STAB.rise) mis = 12 + 42 * E.inQuad(clamp((Math.min(t, 7.79) - STAB.rise) / 0.55));
  let top;
  // 6.333: the flattened year contracts sideways into ONE ink block (= one summary); on the riser it swells
  const kc = seg(tq, 6.333, 6.667, E.inOutCubic);
  const ccx = L.W / 2;
  const blockOn = tq >= 6.667;
  const swell = M.reduced ? 0 : E.inQuad(clamp((Math.min(t, 7.79) - STAB.rise) / 0.55));
  const bk = blockOn ? 80 + (P ? 380 : 420) * swell : 0;
  s += `<g transform="translate(${ccx} 0) scale(${1 - 0.985 * kc} 1) translate(${-ccx} 0)"${blockOn ? ' opacity="0"' : ''}>`;
  if (!P) {
    const ysz = M.yearSize(L);
    const syAbs = 640 / ysz * sy;
    const yearAt = (dx, dy, fill) => `<g transform="translate(${-30 + dx} ${base + rise + dy}) scale(1 ${syAbs})">${T(0, 0, '2026', { cls: 'ax', size: ysz, fill, ls: -0.04 })}</g>`;
    s += yearAt(mis, 10 + mis * 0.4, INKS.pink) + yearAt(0, 0, INK);
    top = base + rise - ysz * 0.72 * syAbs;
  } else {
    // portrait: the year stacked 20 / 26, both lines squashed by the same stomps
    const ysz = ((L.W + 30) / measure('20', 'ax', 100, -0.04)) * 100;
    const capH = ysz * 0.72;
    const lineH = capH * sy * 1.25;
    const b2 = base + rise, b1 = b2 - lineH;
    const line = (str, b, dx, dy, fill) => `<g transform="translate(${-20 + dx} ${b + dy}) scale(1 ${sy})">${T(0, 0, str, { cls: 'ax', size: ysz, fill, ls: -0.04 })}</g>`;
    for (const [str, b] of [['20', b1], ['26', b2]]) s += line(str, b, mis, 10 + mis * 0.4, INKS.pink) + line(str, b, 0, 0, INK);
    top = b1 - capH * sy;
  }
  s += '</g>';
  if (blockOn) {
    const bx = ccx - bk / 2, by = base - bk;
    s += `<rect x="${bx + mis}" y="${by + mis * 0.5}" width="${bk}" height="${bk}" fill="${INKS.pink}"/><rect x="${bx}" y="${by}" width="${bk}" height="${bk}" fill="${INK}"/>`;
    top = base;
  }

  const xs0 = P ? { grep: 140, patch: 330, bash: 540, todo: 740, fork: 930 } : { grep: 330, patch: 640, bash: 980, todo: 1290, fork: 1600 };
  // the crew rides the contraction in, then is pushed out by the swelling block
  const slot = { grep: -2, patch: -1, bash: 0, todo: 1, fork: 2 };
  const xs = {};
  for (const k of Object.keys(xs0)) {
    const o = slot[k];
    const packed = o === 0 ? ccx + 40 : ccx + Math.sign(o) * (Math.max(bk, 80) / 2 + (P ? 80 : 100) + (Math.abs(o) - 1) * (P ? 150 : 190));
    xs[k] = lerp(xs0[k], packed, kc);
  }
  const sc = P ? 0.5 : 0.62;
  const stompBeats = [2.667, 3.333, STAB.s820, STAB.s295, STAB.one];
  const stompPose = (tt, k = 1) => {
    let r = { hop: 0, sx: 1, sy: 1 };
    for (const a of stompBeats) { const big = a === STAB.one; const h = hopLand(tt, a, big ? 170 : 90 * k, big ? 0.5 : 0.333); if (h.hop || h.sx !== 1) r = h; }
    return r;
  };
  const lookCam = t >= STAB.ourTurn && t < STAB.s820;
  const crouch = t >= STAB.pickup ? 1 : t >= STAB.rise ? 0.5 : 0;
  const cr = (o) => (crouch ? { ...o, sx: (o.sx || 1) * (1 + 0.1 * crouch), sy: (o.sy || 1) * (1 - 0.14 * crouch), armL: -20, armR: -20, expr: 'wide', hop: 0 } : o);
  const blink = blinkAt(tq, [4.5, 6.5, 6.583]);
  const ex = (e) => (blink ? 'blink' : e);
  if (t >= STAB.grep) {
    const peek = t < STAB.c260 ? lerp(150, 0, sp(tq, STAB.grep, { freq: 3, zeta: 0.6 })) : 0;
    const st = t >= STAB.c260 ? stompPose(tq) : { hop: 0, sx: 1, sy: 1 };
    s += agent('grep', cr({ x: xs.grep, y: top + 6 + peek, s: sc, lean: lookCam ? 0 : t < STAB.c260 ? 6 : 24, armL: t < STAB.c260 ? 20 : 150, armR: t < STAB.c260 ? 20 : 150, expr: ex(lookCam ? 'neutral' : t < STAB.c260 ? 'suspicious' : 'determined'), view: lookCam ? 'front' : '3q', ...st }));
  }
  if (t >= STAB.patch) {
    const drop = tq < STAB.patch + 0.167 ? lerp(-420, 0, E.inQuad(clamp((tq - STAB.patch) / 0.167))) : 0;
    const st = t >= STAB.c260 ? stompPose(tq) : hopLand(tq, STAB.patch + 0.167, 0, 0.001);
    s += agent('patch', cr({ x: xs.patch, y: top + 4 + drop, s: sc * 1.15, expr: ex(lookCam ? 'neutral' : 'determined'), armL: 70, armR: 70, ...st }));
  }
  if (t >= STAB.c260) {
    const air = tq < 2.5 ? lerp(240, 0, E.inQuad(clamp((tq - 2.0) / 0.5))) : 0;
    const onBlock = blockOn ? -bk : 0;
    s += agent('bash', cr({ x: xs.bash, y: top - air + onBlock, s: sc, lean: lookCam ? 0 : -14, armL: air > 0 ? 160 : 60, armR: air > 0 ? 160 : 60, expr: ex(lookCam ? 'neutral' : 'triumph'), ...stompPose(tq, 1.2) }));
    s += agent('todo', cr({ x: xs.todo, y: top + 6, s: sc, expr: ex(lookCam ? 'neutral' : t > STAB.one ? 'content' : 'thinking'), t: Math.floor(t * 3), armL: 20, armR: 20, wobble: [0, 1, 2].map((k) => 5 * Math.sin((t * 3 - k * 0.18) * Math.PI)), ...stompPose(tq) }));
    s += agent('fork', cr({ x: xs.fork, y: top + 6, s: sc * 0.97, expr: ex(lookCam ? 'neutral' : 'smug'), lean: lookCam ? 0 : -8, armL: 6, armR: 6, ...stompPose(tq) }));
  }
  s += rail(L, '01', '圧縮中', INK);
  return { ground: PAPER, s };
}

// ================================================================ B · THE GUESS (8–12)
const counter = (t) => (t < STAB.tease ? 0 : t >= STAB.reveal ? 994 : Math.floor(994 * Math.pow(clamp((t - STAB.tease) / (11.92 - STAB.tease)), 1.5) * 0.985));
function guess(t, tq, L, M) {
  const P = L.P;
  let s = brand(L, PAPER);
  const ten = t >= 10.87 ? E.inQuad(clamp((Math.min(t, 11.92) - 10.87) / 1.05)) : 0;
  const mis = 4 + 32 * ten;
  const hsz = P ? 190 : 236;
  const x0 = 60;
  const y1 = P ? 400 : 330, y2 = P ? 620 : 560;
  const land0 = (a) => (t < a ? 0 : 1 + 0.07 * Math.exp(-(t - a) * 30));
  const fit = (str, sz) => (P ? Math.min(sz, (L.W - 170) / measure(str, 'ax', 1, -0.03)) : sz);
  const land = land0;
  if (t < STAB.guess) {
    s += plateType(x0, y1, 'How many', fit('How many', hsz) * land(STAB.hit), PAPER, mis);
    s += plateType(x0, y2, 'hours?', fit('How many', hsz) * land(STAB.hit), PAPER, mis);
  } else if (t < STAB.hi1) {
    s += plateType(x0, y1, 'Go on.', hsz * land(STAB.guess), PAPER, mis);
    const g = t >= STAB.guess + 1 / 3;
    if (g) s += plateType(x0, y2, 'Guess.', hsz * land(STAB.guess + 1 / 3), PAPER, mis);
  } else {
    s += plateType(x0, y1, 'Higher.', hsz * land(STAB.hi1), PAPER, mis);
    if (t >= STAB.hi2) s += plateType(x0 + (P ? 0 : 120), y2 + (P ? 60 : 40), 'Higher.', (P ? fit('Higher.', hsz * 1.3) : hsz * 1.12) * land(STAB.hi2), PAPER, mis);
  }
  // the self-playing quiz: the user's cursor types a guess, the cast stamps it out on each "Higher."
  const qx = x0, qy = P ? 790 : 690, qs = P ? 64 : 58;
  const guesses = [[10.333, '200 h', STAB.hi1], [11.167, '600 h', STAB.hi2]];
  let gx = qx;
  for (const [a, str, strike] of guesses) {
    if (t < a) break;
    const typed = str.slice(0, Math.floor((t - a) * 24 / 2) + 1);
    s += T(gx, qy, typed, { cls: 'monob', size: qs, fill: INKS.pink });
    const w = measure(str, 'monob', qs);
    if (t >= strike) { const k = seg(t, strike, strike + 0.083, E.linear); s += `<rect x="${gx - 8}" y="${qy - qs * 0.36}" width="${(w + 16) * k}" height="${qs * 0.12}" fill="${PAPER}"/>`; }
    if (t < strike && typed.length === str.length) s += userCursor(gx + w + 10, qy, qs * 0.8, Math.floor(t * 3) % 2 === 0, INKS.pink);
    gx += w + 60;
  }
  if (t >= STAB.guess && t < 10.333) s += userCursor(qx, qy, qs * 0.8, Math.floor(t * 3) % 2 === 0, INKS.pink);
  s += T(66, P ? 900 : 762, 'How many hours with your agents?', { cls: 'am', size: P ? 38 : 34, fill: PAPER, op: 0.8 });
  // TEXT MODE: the counter is a page of exactly 994 cells filling up; the number itself stays hidden
  const cols = P ? 36 : 71;
  const cw = P ? 22 : 20, gap = P ? 6 : 4, ch = P ? 16 : 13;
  const gy = P ? 1100 : 800;
  s += cellsGrid(P ? 38 : 66, gy, 994, counter(tq < STAB.reveal ? t : 12), { cols, cw, ch, gap, fill: PAPER, dim: 0.12 });
  // the cast lands from the cut (cut on action), waits with spinner eyes, turns to the cursor
  const xs = P ? [150, 345, 545, 745, 935] : [1440, 1560, 1680, 1790, 1880].map((v) => v - 60);
  let y = P ? gy - 4 : gy - 4;
  y -= (P ? 0 : 30) * sp(tq, STAB.hi1, { freq: 3.2, zeta: 0.55 }) + (P ? 0 : 40) * sp(tq, STAB.hi2, { freq: 3.2, zeta: 0.5 });
  const landing = (d) => {
    const a = STAB.hit + 0.25 + d;
    if (tq < a) { const p = clamp((tq - STAB.hit) / (a - STAB.hit)); return { hop: 220 * (1 - p * p), sx: 0.92, sy: 1.1, armL: 160, armR: 160 }; }
    return hopLand(tq, a, 0, 0.001);
  };
  const waiting = t >= STAB.guess;
  const look = waiting ? -1 : 0;
  const wide = t >= 11.6; // the ~0.3 s physical wind-up: crouch, eyes wide, then frozen in the stop
  const crouch = t >= 11.6 ? { sx: 1.1, sy: 0.84 } : t >= STAB.hi2 ? { sy: 1.06, sx: 0.96 } : {};
  const think = Math.floor(t * 6);
  const sc = P ? 0.58 : 0.55;
  // GREP stamps the struck guesses: it steps toward the guess line on each "Higher."
  const stamp = (a) => (t >= a && t < a + 0.25 ? { armR: 160, lean: -20 } : {});
  s += agent('grep', { x: xs[0], y, s: sc, expr: wide ? 'wide' : t >= STAB.tap && t < STAB.guess ? 'thinking' : 'wide', t: think, lean: waiting ? -6 : 10, view: '3q', flip: waiting, armR: t >= STAB.tap && t < STAB.guess ? 150 : 10, ...landing(0), ...stamp(STAB.hi1), ...crouch });
  s += agent('patch', { x: xs[1], y, s: sc, expr: wide ? 'wide' : 'neutral', look, ...landing(1 / 12), ...crouch });
  const tap = waiting && t < STAB.hi1 ? (Math.floor((t - STAB.guess) * 3) % 2 === 1 ? 10 : 0) : 0;
  s += agent('bash', { x: xs[2], y, s: sc, expr: wide ? 'wide' : 'determined', lean: 8, legL: tap, look, ...landing(2 / 12), ...stamp(STAB.hi2), ...crouch });
  s += agent('todo', { x: xs[3], y, s: sc * 0.96, expr: wide ? 'wide' : 'thinking', t: think, look, wobble: t >= STAB.hi1 && !wide ? [0, -10, -24].map((v) => v * Math.sin(tq * 9)) : [0, 0, 0], ...landing(1 / 12), ...crouch });
  s += agent('fork', { x: xs[4], y, s: sc, expr: wide ? 'wide' : 'neutral', look, ...landing(3 / 12), ...crouch });
  s += rail(L, '06', '何時間', PAPER);
  return { ground: INK, s };
}

// ================================================================ C · ≈ 994 (12–18)
function reveal(t, tq, L, M) {
  const P = L.P;
  const dt = t - STAB.reveal;
  const impact = M.reduced ? 0 : dt < 1 / 30 ? 1 : dt < 2 / 30 ? 2 : 0;
  const close = t >= STAB.close;
  let s = impact === 1 ? '' : brand(L, PAPER);
  const fill = impact === 1 ? INKS.blue : INKS.pink;
  const plate = INKS.yellow;
  const reg = M.reduced ? 0 : 1 - sp(t, STAB.reveal, { freq: 3, zeta: 0.5 });
  const enter = M.reduced ? 1 : 1 + 0.16 * (1 - sp(t, STAB.reveal, { freq: 2.2, zeta: 0.42 }));
  const boxes = [];
  if (!P) {
    let size = 900 * enter, base = 960, shift = 0;
    if (close) { size = 1180; base = 1060; shift = -520; }
    const nw = numeral('994', 0, 0, size).width;
    const x = (L.W - 140 - nw) / 2 + 60 + shift;
    s += numeral('994', x + 18 + 80 * reg, base + 14 + 50 * reg, size, { fill: impact === 1 ? INKS.pink : plate }).svg;
    const n = numeral('994', x, base, size, { fill });
    s += n.svg; boxes.push(...n.boxes);
    if (!close) s += numeral('≈', 36, 290, 320, { fill: plate }).svg; // the ≈ travels with its number
  } else {
    const size = 760;
    const rows = [['9', -40, 760, 0], ['9', null, 1300, 1 / 12], ['4', -36, 1830, 2 / 12]];
    rows.forEach(([d, xx, b, delay]) => {
      const a = STAB.reveal + (M.reduced ? 0 : delay);
      if (t < a && !impact) { boxes.push(null); return; }
      let x = xx;
      if (x == null) x = L.W - numeral(d, 0, 0, size).width + 40;
      const k = M.reduced ? 1 : 1 + 0.16 * (1 - sp(t, a, { freq: 2.4, zeta: 0.42 }));
      const r2 = M.reduced ? 0 : 1 - sp(t, a, { freq: 3, zeta: 0.5 });
      const zx = x + 250, zy = b - 280;
      s += `<g transform="translate(${zx} ${zy}) scale(${k}) translate(${-zx} ${-zy})">`;
      s += numeral(d, x + 14 + 60 * r2, b + 12 + 40 * r2, size, { fill: impact === 1 ? INKS.pink : plate }).svg;
      const r = numeral(d, x, b, size, { fill });
      s += r.svg + '</g>';
      boxes.push(r.boxes[0]);
    });
    if (!close && t >= STAB.reveal) s += numeral('≈', 720, 520, 250, { fill: plate }).svg;
  }
  if (impact === 1) return { ground: INKS.pink, s };
  // caption: two beats after the number (number first, words second)
  if (t >= 12.667 && !close) s += P ? T(L.W - 40, L.H - 70, 'hours', { cls: 'ax', size: 104, fill: PAPER, anchor: 'end' }) : T(L.W - 170, 1052, 'hours', { cls: 'ax', size: 118, fill: PAPER, anchor: 'end', ls: -0.02 });
  const capY = P ? 1480 : 990, capX = P ? 600 : 64;
  if (t >= STAB.days && t < STAB.six) {
    s += T(capX, capY, 'That’s ≈ 41 days.', { cls: 'ax112', size: 40, fill: PAPER });
    const lit = Math.min(41, Math.floor((t - STAB.days) * 60));
    s += cellsGrid(capX + 2, capY + 20, 41, lit, { cols: P ? 21 : 41, cw: 9, ch: 18, gap: P ? 11 : 4, fill: PAPER, dim: 0.2 });
  }
  if (t >= STAB.six && !close) {
    if (P) { s += T(capX, capY, 'Six short of', { cls: 'ax112', size: 40, fill: PAPER }) + T(capX, capY + 48, 'a thousand.', { cls: 'ax112', size: 40, fill: PAPER }); }
    else s += T(capX, capY, 'Six short of a thousand.', { cls: 'ax112', size: 44, fill: PAPER });
    // TEXT MODE: 1,000 slots, 994 filled, the last 6 empty and blinking on the beat
    const blink = Math.floor(t * 3) % 2 === 0 ? 1 : 0.35;
    s += P ? cellsGrid(capX + 2, capY + 74, 1000, 994, { cols: 36, cw: 9, ch: 4, gap: 3, fill: PAPER, empty: 6, emptyBlink: blink })
      : cellsGrid(capX + 2, capY + 22, 1000, 994, { cols: 50, cw: 12, ch: 4, gap: 4, fill: PAPER, empty: 6, emptyBlink: blink });
  }
  const closeText = close ? T(64, P ? 1260 : 1030, 'So close.', { cls: 'ax', size: P ? 170 : 190, fill: PAPER, ls: -0.03 }) : '';

  // the cast reacts in a chain, one drawing apart: PATCH pops out of the 9, GREP is knocked flat,
  // BASH launches and lands, TODO's slabs scatter, FORK does not move at all
  const [d1, d2, d4] = P ? [boxes[0], boxes[1], boxes[2]] : boxes;
  const dfl = close ? { sy: 0.9, sx: 1.04 } : {};
  const look6 = t >= STAB.six && !close ? 1 : 0;
  const sil = impact === 2 ? { silhouette: INK } : {};
  if (d1) {
    const pp = M.reduced ? 1 : sp(tq, 12.083, { freq: 3, zeta: 0.45 });
    const hH = d1.bottom - d1.top;
    const climb = M.reduced ? 0 : seg(tq, 15.0, 15.333, E.outBack) * hH * 0.24; // PATCH climbs onto the counter's rim
    s += agent('patch', { x: d1.cx - 8, y: d1.top + hH * 0.47 + 70 * (1 - pp) - climb, s: 0.36, expr: close ? 'sleepy' : 'wide', mouth: close ? 'flat' : 'o', armL: 150, armR: 150, look: look6, ...sil, ...dfl });
    if (P) s += agent('fork', { x: d1.cx + 120, y: d1.top + 4, s: 0.46, expr: close ? 'blink' : blinkAt(tq, [13.333]) ? 'blink' : 'smug', lean: -8, ...sil, ...dfl });
  }
  if (d2) {
    const landed = tq >= 12.667 || M.reduced;
    let bash = { hop: landed ? 0 : 120 + 40 * Math.sin(clamp(dt / 0.667) * Math.PI), armL: landed ? 40 : 168, armR: landed ? 40 : 168, legL: landed ? 0 : 22 };
    if (dt < 0.1 && !impact && !M.reduced) bash = { ...bash, sx: 0.6, sy: 1.6 };
    if (landed && !M.reduced) bash = { ...bash, ...hopLand(tq, 12.667, 0, 0.001) };
    // then BASH celebrates: little hops on the 8ths (on 2s), calmer after the 41-days beat
    if (tq > 12.9 && !close && !M.reduced) { const e = t < STAB.days ? 1 / 6 : 1 / 3; const ph = ((tq - 12.9) / e) % 1; bash = { ...bash, hop: (t < STAB.days ? 26 : 12) * Math.sin(Math.PI * ph), armL: 120, armR: 120 }; }
    s += agent('bash', { x: d2.cx + (P ? 60 : 10), y: d2.top + 4, s: 0.5, expr: close ? 'error' : t >= STAB.six ? 'suspicious' : 'triumph', mouth: close ? 'wobble' : undefined, lean: 8, look: look6, ...bash, ...sil, ...(close ? dfl : {}) });
    if (dt >= 1 / 15 && dt < 0.2 && !M.reduced) for (const k of [1, 2]) s += agent('bash', { x: d2.cx + (P ? 60 : 10), y: d2.top + 4 + k * 70, s: 0.5, hop: bash.hop, silhouette: INKS.red, opacity: 0.35 / k, sx: 0.8, sy: 1.3 });
    const scatter = M.reduced || t >= STAB.days ? [0, 0, 0] : [-14, 34, -40].map((v, i) => v * Math.cos(tq * 10 + i) * Math.exp(-dt * 1.2));
    s += agent('todo', { x: d2.cx - (P ? 170 : 150), y: d2.top + (P ? 60 : 44), s: 0.44, expr: t >= STAB.days && t < STAB.days + 0.5 ? 'triumph' : close ? 'sleepy' : 'panic', wobble: scatter, lean: -14, armL: 130, armR: t >= STAB.days && t < STAB.six ? 60 : 150, look: look6, ...sil, ...dfl });
    // GREP: knocked flat by the arrival (falls back over 3 drawings), gets up on the 41-days beat
    const gx = P ? (d4 ? d4.x0 + 480 : 700) : d2.cx + 170, gy = P ? (d4 ? d4.bottom - 8 : 1830) : 960;
    let fall = 0;
    if (!M.reduced) fall = t < STAB.days ? 84 * E.outBack(clamp((tq - 12.083) / 0.25)) : 84 * (1 - seg(tq, STAB.days - 0.25, STAB.days + 0.083, E.inOutCubic));
    else fall = t < STAB.days ? 84 : 0;
    const gExpr = t < STAB.days ? (dt < 0.5 ? 'panic' : 'error') : close ? 'sleepy' : t >= STAB.six ? 'suspicious' : 'wide';
    s += agent('grep', { x: gx, y: gy, s: P ? 0.56 : 0.62, expr: gExpr, lean: -fall + (t >= STAB.six && !close ? 18 : 0), view: '3q', flip: P, armL: fall > 40 ? 160 : 20, armR: fall > 40 ? 160 : t >= STAB.six ? 120 : 40, ...sil, ...dfl });
  }
  // FORK: never reacts. Only nods on the backbeat, once the dust has settled.
  const nodF = !M.reduced && t > 13.0 && !close ? 6 * Math.exp(-((tq / (60 / 180)) % 2) * 3) : 0;
  if (d4 && !P) s += agent('fork', { x: d4.x0 + (d4.x1 - d4.x0) * 0.4, y: d4.top + 2, s: 0.46, expr: close ? 'blink' : blinkAt(tq, [13.333]) ? 'blink' : 'smug', lean: -10 + nodF, look: look6, ...sil, ...dfl });
  s += closeText;
  if (!impact) s += rail(L, '07', '約九九四時間', PAPER);
  return { ground: impact === 2 ? INKS.yellow : INKS.blue, s };
}

// ================================================================ D · THE NIGHT (18–26)
const m0 = 21 * 60 + 49, m1 = 27 * 60 + 58;
export function clockMin(t) {
  if (t < STAB.clock) return m0;
  const keys = [[21.0, m0], [22.0, 23 * 60 + 39], [22.5, 25 * 60 + 12], [22.833, 27 * 60 + 20], [23.0, m1]];
  for (let i = 1; i < keys.length; i++) if (t < keys[i][0]) return Math.round(lerp(keys[i - 1][1], keys[i][1], E.outCubic((t - keys[i - 1][0]) / (keys[i][0] - keys[i - 1][0]))));
  return m1;
}
const hhmm = (m) => { const h = Math.floor(m / 60) % 24, mm = m % 60; return [String(h).padStart(2, '0'), String(mm).padStart(2, '0')]; };
function night(t, tq, L, M) {
  const P = L.P;
  let s = brand(L, PAPER);
  const yel = INKS.yellow;
  // ONE light source: the user's cursor, a tall block at the left edge. Its light is a flat wedge.
  const cy = P ? 1720 : 990, cs = P ? 56 : 64;
  const line = 'We need to talk about 03:58.';
  const nType = M.reduced ? (t >= STAB.shutter ? line.length : 0) : t >= 23.5 ? Math.min(line.length, Math.floor((t - 23.5) * 24)) : 0;
  const copyNow = t < 19.0 ? 'One more night' : t < 20.0 ? (P ? 'would have done it.' : 'One more night would have done it.') : t < STAB.shutter ? 'A night like this:' : P ? line.slice(22, Math.max(22, nType)) : line.slice(0, nType);
  const cxEnd = 64 + measure(copyNow, 'ab', cs) + (copyNow ? 14 : 0);
  const cur = { x: cxEnd, y: (P && t >= 19.0 && t < 20.0) || (P && nType > 22) ? cy + 76 : cy, h: cs * 0.9 };
  const lightOn = seg(tq, STAB.night, STAB.night + 0.667, E.outCubic);
  const flick = t >= STAB.shutter && t < STAB.shutter + 0.084 ? 0.4 : 1;
  const lx = cur.x + 30, ly = cur.y - cur.h * 0.5;
  s += `<defs><radialGradient id="lamp" cx="${lx}" cy="${ly}" r="${P ? 1500 : 1700}" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="${PAPER}" stop-opacity="${(0.2 * lightOn * flick).toFixed(3)}"/><stop offset="0.45" stop-color="${PAPER}" stop-opacity="${(0.06 * lightOn * flick).toFixed(3)}"/><stop offset="1" stop-color="${PAPER}" stop-opacity="0"/></radialGradient></defs><rect width="${L.W}" height="${L.H}" fill="url(#lamp)"/>`;
  // digits: 994 → slot smear → 21:49 → running clock → 03:58
  let hh, mm, colon = 0, reelPos = null;
  const tgt = [2, 1, 4, 9], start = [0, 9, 9, 4], locks = [20.5, 20.667, 20.833, 21.0];
  if (t < 19.0) { hh = '9'; mm = '94'; }
  else if (t < STAB.clock && !M.reduced) {
    reelPos = tgt.map((g, i) => { const u = clamp((t - 19.0) / (locks[i] - 19.0)); const dist = 20 + ((((g - start[i]) % 10) + 10) % 10); return g - dist * (1 - E.outCubic(u)); });
    hh = '88'; mm = '88';
    colon = clamp((t - 20.5) / 0.167);
  } else if (t < STAB.clock) { hh = '21'; mm = '49'; colon = 1; }
  else { [hh, mm] = hhmm(clockMin(tq)); colon = 1; }
  const big = P ? 520 : 640, small = P ? 330 : 470;
  let size = t < 19.0 ? big : lerp(big, small, M.reduced ? 1 : seg(t, 19.0, 19.5, E.inOutCubic));
  if (P) { const want = numeral(hh, 0, 0, 100).width + numeral(mm, 0, 0, 100).width + 32 * colon; size = Math.min(size, ((L.W - 110) / want) * 100); }
  const base = P ? 1140 : 830;
  const wA = numeral(hh, 0, 0, size).width, wB = numeral(mm, 0, 0, size).width, colW = size * 0.32 * colon;
  const x0 = (L.W - (P ? 0 : 140) - (wA + colW + wB)) / 2 + (P ? 0 : 40);
  const slam = M.reduced || t < STAB.shutter ? 1 : 1 + 0.04 * (1 - sp(t, STAB.shutter, { freq: 5, zeta: 0.6 }));
  const capH = 0.736 * size, pitch = size * 0.95;
  const reel = (str, x, idx) => {
    let out = '', cx = x;
    [...str].forEach((ch, j) => {
      const w = numeral(ch, 0, 0, size).width;
      const p = reelPos ? reelPos[idx[j]] : null;
      if (p == null) out += numeral(ch, cx, base, size, { fill: yel }).svg;
      else {
        // a clipped reel: digits scroll up through a window, braking into the lock (velocity → ghost smear)
        const i = idx[j], d = Math.floor(p), fr = p - d;
        const v = Math.abs(p - (reelPos.prev?.[i] ?? p));
        out += `<clipPath id="rl${i}"><rect x="${cx - 6}" y="${base - capH - size * 0.08}" width="${w + 12}" height="${capH + size * 0.16}"/></clipPath><g clip-path="url(#rl${i})">`;
        for (const k of [0, 1]) {
          const dig = String((((d + k) % 10) + 10) % 10), yy = base - fr * pitch + k * pitch;
          const dx = cx + (w - numeral(dig, 0, 0, size).width) / 2; // centre narrow digits in the reel window
          out += numeral(dig, dx, yy, size, { fill: yel }).svg;
          if (v > 0.2) out += `<g opacity="0.3">${numeral(dig, dx, yy - pitch * 0.18, size, { fill: yel }).svg}</g>`;
        }
        out += '</g>';
      }
      cx += w - size * 0.02;
    });
    return out;
  };
  if (reelPos) reelPos.prev = tgt.map((g, i) => { const tp = t - 1 / 30; const u = clamp((tp - 19.0) / (locks[i] - 19.0)); const dist = 20 + ((((g - start[i]) % 10) + 10) % 10); return g - dist * (1 - E.outCubic(u)); });
  s += `<g transform="translate(${L.W / 2} ${base}) scale(${slam}) translate(${-L.W / 2} ${-base})">`;
  s += reel(hh, x0, hh.length === 2 ? [0, 1] : [1]);
  if (colon > 0) {
    const cx = x0 + wA + colW / 2, hgt = 0.736 * size, bw = size * 0.12, bh = size * 0.19 * colon;
    const bl = t >= 24.5 && t < 24.584 ? 0.15 : 1; // the colon is two cursor blocks: they blink once, like eyes
    s += `<rect x="${cx - bw / 2}" y="${base - hgt * 0.78}" width="${bw}" height="${bh * bl}" rx="${bw * 0.14}" fill="${yel}"/><rect x="${cx - bw / 2}" y="${base - hgt * 0.36}" width="${bw}" height="${bh * bl}" rx="${bw * 0.14}" fill="${yel}"/>`;
  }
  s += reel(mm, x0 + wA + colW, [2, 3]);
  s += '</g>';
  // TEXT MODE: the night ruler, 10-minute cells from 18:00, lit up to the running clock
  if (t >= STAB.clock) {
    const now = clockMin(tq);
    const rx = P ? 60 : 64, ry = P ? 260 : 150, step = P ? 13 : 14;
    for (let i = 0; i < 72; i++) {
      const m = 18 * 60 + i * 10, mmn = m % 1440;
      const lit = m + 10 > m0 && m <= now;
      const peak = m === 23 * 60 + 30 && now >= 23 * 60 + 39;
      s += `<rect x="${rx + i * step}" y="${peak ? ry - 10 : ry}" width="${step - 4}" height="${peak ? 40 : 24}" fill="${lit ? yel : PAPER}" opacity="${lit ? 1 : 0.16}"/>`;
      if (mmn % 180 === 0) s += T(rx + i * step, ry + 60, String(Math.floor(mmn / 60)).padStart(2, '0') + ':00', { cls: 'mono', size: 15, fill: PAPER, op: 0.55 });
    }
    if (now >= 23 * 60 + 39) s += T(rx + 33 * step - 4, ry - 22, '23:39 peak', { cls: 'monob', size: 15, fill: yel });
    s += `<text class="dela" x="${rx}" y="${ry + 180}" font-size="84" fill="${PAPER}" opacity="0.92">21:49 →</text>`;
  }
  // the user cursor: the light, blinking slowly (on the half-bar), steady after the shutter
  const curOn = t >= STAB.shutter ? true : Math.floor(t / 0.667) % 2 === 0;
  s += userCursor(cur.x, cur.y, cur.h, curOn || M.reduced, INKS.pink);
  // copy
  if (t < 20.0) {
    s += T(64, cy, 'One more night', { cls: 'ab', size: cs, fill: PAPER });
    if (t >= 19.0) s += P ? T(64, cy + 76, 'would have done it.', { cls: 'ab', size: cs, fill: yel }) : T(64 + measure('One more night', 'ab', cs) + 22, cy, 'would have done it.', { cls: 'ab', size: cs, fill: yel });
  } else if (t < STAB.shutter) s += T(64, cy, 'A night like this:', { cls: 'ab', size: cs, fill: PAPER, op: 0.85 });
  if (nType > 0) {
    const n = nType;
    if (P) { s += T(64, cy, line.slice(0, Math.min(n, 22)), { cls: 'ab', size: cs, fill: PAPER }); if (n > 22) s += T(64, cy + 76, line.slice(22, n), { cls: 'ab', size: cs, fill: PAPER }); }
    else s += T(64, cy, line.slice(0, n), { cls: 'ab', size: cs, fill: PAPER });
  }
  // the crew: slump as the night arrives, nod off on the ticks, eyes snap open on the shutter.
  // Lit from the cursor side; FORK (nocturnal colourway) is the only one awake, and turns to camera last.
  const y = P ? base + 180 : base + 40;
  const xs = P ? [150, 330, 520, 760, 940] : [130, 360, 560, 1130, 1420].map((v) => v + x0);
  const sc = P ? 0.44 : 0.5;
  const ticks = [STAB.tick1, STAB.tick2, STAB.tick3];
  const nod = (i) => { let l = 0; for (const a of ticks) { const tt = tq - a - i / 24; if (tt >= 0 && tt < 0.3 && !M.reduced) l = 12 * Math.sin((Math.PI * tt) / 0.3); } return l; };
  const awake = t >= STAB.shutter;
  const ex = (e) => (awake ? 'wide' : t >= STAB.clock ? e : 'neutral');
  const settle = M.reduced ? 1 : seg(tq, STAB.night, STAB.night + 0.667, E.outCubic);
  const shade = (id, o) => agent(id, o) + agent(id, { ...o, silhouette: MID, opacity: Math.min(0.55, 0.12 + Math.abs(o.x - lx) / (P ? 2400 : 3600)) * settle }); // farther from the cursor's light = darker
  s += shade('grep', { x: xs[0], y, s: sc, expr: ex('sleepy'), lean: awake ? 0 : 18 * settle + nod(0), view: '3q', armL: 70, armR: 80 });
  s += shade('patch', { x: xs[1], y, s: sc, expr: ex(tq >= STAB.tick2 ? 'blink' : 'sleepy'), sy: awake ? 1 : 1 - 0.1 * settle, sx: awake ? 1 : 1 + 0.06 * settle, armL: 4, armR: 4 });
  s += shade('bash', { x: xs[2], y, s: sc, expr: ex('sleepy'), lean: awake ? -4 : 34 * settle + nod(2), sy: awake ? 1 : 0.92, armL: 0, armR: 0 });
  const forkFront = t >= 24.667;
  s += agent('fork', { x: xs[3], y, s: sc * 1.14, expr: awake ? (forkFront ? 'smug' : 'wide') : 'suspicious', view: forkFront ? 'front' : '3q', colorway: NOCT, lean: nod(3) * 0.3 });
  s += shade('todo', { x: xs[4], y, s: sc * 0.92, expr: ex('sleepy'), wobble: awake ? [0, 0, 0] : [0, 10 * settle, 24 * settle], lean: awake ? 0 : 8 + nod(4) });
  s += rail(L, '12', '話がある', yel);
  return { ground: MID, s };
}

// ================================================================ frame
const on2 = (t) => Math.floor(t * 12 + 1e-6) / 12;
// Reduced motion: hold each card's settled pose (no shakes, flashes, smears or rolls), cut between them.
const RM_KEYS = [0, 1.2, 2.6, 3.4, 4.0, 5.0, 5.5, 6.4, 8.6, 10.6, 11.45, 11.7, 12.0, 13.4, 14.8, 16.4, 17.0, 18.0, 19.4, 21.0, 22.0, 22.5, 22.833, 23.0, 24.8];
export function frameAt(t, L, M) {
  let tt = t;
  if (M.reduced) { let k = 0; for (const x of RM_KEYS) if (x <= t) k = x; tt = k; }
  const stop = STOPS.find(([a, b]) => tt >= a && tt < b);
  const tq = M.reduced ? tt : stop ? on2(stop[0] - 1e-3) : on2(tt);
  const f = tt < STAB.hit ? opening(tt, tq, L, M) : tt < STAB.reveal ? guess(tt, tq, L, M) : tt < STAB.night ? reveal(tt, tq, L, M) : night(tt, tq, L, M);
  // camera: a small kick on 8.0, the one big shake + punch on 12.0
  let cx = 0, cy = 0, cs = 1;
  if (!M.reduced) {
    const kick = (a, amp, dec) => { if (tt >= a && tt < a + 0.8) { const e = Math.exp(-(tt - a) * dec) * amp; cx += noise(a * 9 + (tt - a) * 34) * e; cy += noise(a * 5 + 40 + (tt - a) * 37) * e; } };
    kick(STAB.hit, 8, 10); kick(STAB.reveal, 30, 7);
    if (tt >= STAB.reveal && tt < STAB.reveal + 1) cs = 1 + 0.06 * (1 - sp(tt, STAB.reveal, { freq: 2.4, zeta: 0.45 }));
    if (tt >= 12.5 && tt < STAB.close) cs *= 1 + 0.035 * seg(tt, 12.5, STAB.close, E.linear);
    if (tt >= 23.5) cs *= 1 + 0.04 * seg(tt, 23.5, DURATION, E.inOutCubic);
  }
  const flash = !M.reduced && tt >= STAB.shutter && tt < STAB.shutter + 1 / 30 ? 0.5 : 0;
  return { ...f, cam: { x: cx, y: cy, s: cs }, flash, grainSeed: stop ? Math.floor(stop[0] * 12) : Math.floor(tt * 12) };
}
// caption track for screen readers (announced once per card)
export const CAPTIONS = [[0, 'Compacting 2026.'], [2, 'Your agents did this 260 times.'], [4, 'Our turn.'], [5, '820 sessions.'], [5.5, '295 days.'], [6, 'One summary.'], [8, 'How many hours with your agents?'], [10, 'Go on. Guess.'], [11, 'Higher.'], [11.5, 'Higher.'], [12, 'About 994 hours.'], [14, 'That’s about 41 days.'], [16, 'Six short of a thousand.'], [17, 'So close.'], [18, 'One more night would have done it.'], [20, 'A night like this: 21:49 to 03:58.'], [23, 'We need to talk about 03:58.']];
