// Character motion tests. Pure function of time: renderAt(test, t) -> SVG string.
// 120 BPM: beat = 0.5 s, bar = 2 s. Characters animate on 2s (12 poses/s); type and camera on 1s.
import { agent, userCursor, CAST, svgDoc } from './cast.js';
import { text, defs, grain, rail, brand, cells, numeral, measure, INK, PAPER, INKS } from './kit.js';

const BEAT = 0.5;
const on2 = (t) => Math.floor(t * 12) / 12; // anime "twos" at 24 fps
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const lerp = (a, b, k) => a + (b - a) * k;
const easeOut = (k) => 1 - Math.pow(1 - k, 3);
const easeIn = (k) => k * k * k;
const back = (k, s = 2.2) => 1 + (s + 1) * Math.pow(k - 1, 3) + s * Math.pow(k - 1, 2);
// damped spring settle: 0 -> 1 with overshoot
const spring = (k, f = 3.2, d = 5) => (k <= 0 ? 0 : 1 - Math.exp(-d * k) * Math.cos(f * Math.PI * k));
const ph = (t, period) => (t % period) / period;
const pulse = (t, at, len) => clamp((t - at) / len);

// ── TEST 1: IDLE LOOP (4 bars, loops) ────────────────────────────────────────────────────────
export function idle(t) {
  const W = 1920, H = 1080; const T = on2(t);
  const beat = T / BEAT, bi = Math.floor(beat), bf = beat - bi; const bar = Math.floor(T / 2);
  let s = brand(64, 76);
  const hw = measure('Compacting', { f: 'arch', size: 150, wdth: 112, wght: 900, ls: -0.03 });
  s += text(60, 250, 'Compacting', { f: 'arch', size: 150, wdth: 112, wght: 900, ls: -0.03 });
  // ellipsis: the three cursor blocks step on the beat (on 1s, not 2s)
  const b1 = Math.floor(t / BEAT) % 4;
  [0, 1, 2].forEach((i) => { s += `<rect x="${60 + hw + 22 + i * 46}" y="${250 - 32}" width="28" height="32" fill="${INK}" opacity="${i < b1 ? 1 : (i === b1 ? 0.45 : 0.12)}"/>`; });
  const floor = 900;
  s += `<rect x="0" y="${floor}" width="${W}" height="${H - floor}" fill="#E7E1D5"/>`;
  // GREP: reads. Eyes sweep left->right each beat like reading lines, carriage-return snap; slow lean.
  const read = bf < 0.8 ? lerp(-0.7, 0.7, bf / 0.8) : lerp(0.7, -0.7, (bf - 0.8) / 0.2);
  const gBlink = (bi % 8 === 6 && bf < 0.25);
  s += agent('grep', { x: 300, y: floor, s: 0.95, view: '3q', lean: 8 + 5 * Math.sin(T * Math.PI / 2), look: read, expr: gBlink ? 'blink' : 'neutral', armL: 30, armR: 60 + 8 * Math.sin(T * Math.PI) });
  // PATCH: small squash on every beat; every 2 bars adjusts its plaster (arm up, beat 3).
  const sq = 1 - 0.06 * Math.exp(-bf * 6);
  const fid = (bar % 2 === 1 && bi % 4 === 2);
  s += agent('patch', { x: 640, y: floor, s: 0.95, sy: sq, sx: 1 / Math.sqrt(sq), armR: fid ? lerp(20, 160, clamp(bf * 3)) : 14, armL: 12, expr: fid ? 'determined' : (bi % 8 === 3 && bf < 0.25 ? 'blink' : 'neutral'), look: fid ? 0.5 : 0 });
  // BASH: can't wait. Hops on 8ths, leans forward, eyes determined, foot tap.
  const e8 = (T / (BEAT / 2)) % 1; const hop = Math.sin(e8 * Math.PI) * 22;
  const land = e8 < 0.2 ? 0.9 : 1;
  s += agent('bash', { x: 980, y: floor, s: 0.95, hop, sy: land, sx: 1 / Math.sqrt(land), lean: 6, expr: 'determined', legL: hop > 8 ? 10 : 0, armL: 30 + hop, armR: 30 + hop });
  // TODO: slabs wobble with overlapping action (each slab lags the one below by 1/6 beat); spinner eyes on 8ths.
  const w = [0, 1, 2].map((k) => 7 * Math.sin((beat - k * 0.18) * Math.PI));
  s += agent('todo', { x: 1310, y: floor, s: 0.95, wobble: w, expr: 'thinking', t: Math.floor(T / (BEAT / 2)), armL: 20 + 10 * Math.sin(beat * Math.PI), armR: 20 - 10 * Math.sin(beat * Math.PI) });
  // FORK: cool. Only nods on the backbeat (2 and 4). Smug. One blink per bar.
  const back4 = (bi % 2 === 1) ? Math.exp(-bf * 5) : 0;
  s += agent('fork', { x: 1620, y: floor, s: 0.95, lean: -4 + 6 * back4, sy: 1 - 0.03 * back4, expr: (bi % 4 === 0 && bf < 0.25) ? 'blink' : 'smug' });
  s += text(64, 1040, 'IDLE LOOP · 4 bars · 120 BPM · characters on 2s, type on 1s', { f: 'mono', size: 18, wght: 600, op: 0.6 });
  s += rail(W, H, { jp: '待機中', idx: '01' });
  return svgDoc(W, H, defs() + `<rect width="${W}" height="${H}" fill="${PAPER}"/>` + s + grain(W, H, 0.4));
}

// ── TEST 2: THE ≈ 994 REACTION (bars 6-9, cue 10.0 → 18.0; hit at t = 2.0) ───────────────────
export function reaction(t) {
  const W = 1920, H = 1080; const T = on2(t);
  if (t < 2.0) return tease(t, T);
  return reveal(t, T);
}

function tease(t, T) {
  const W = 1920, H = 1080;
  let s = brand(64, 76, PAPER);
  let big = 'Go on.', big2 = 'Guess.', size = 220;
  if (t >= 1.0) { big = 'Higher.'; big2 = ''; size = 260; }
  if (t >= 1.5) { size = 420; }
  // type is on 1s; it lands with a 2-frame overshoot
  const since = t >= 1.5 ? t - 1.5 : t >= 1.0 ? t - 1.0 : t;
  const k = 1 + 0.08 * Math.exp(-since * 30);
  if (big2) {
    s += text(60, 340, big, { f: 'arch', size: size * k, wdth: 125, wght: 900, ls: -0.03, fill: PAPER });
    const gw = measure(big2, { f: 'arch', size: size * k, wdth: 125, wght: 900, ls: -0.03 });
    s += text(60, 570, big2, { f: 'arch', size: size * k, wdth: 125, wght: 900, ls: -0.03, fill: PAPER });
    s += userCursor(60 + gw + 22, 570, 168, Math.floor(t / BEAT) % 2 === 0, INKS.pink);
  } else {
    s += text(t >= 1.5 ? 20 : 60, t >= 1.5 ? 600 : 420, big, { f: 'arch', size: size * k, wdth: 125, wght: 900, ls: -0.04, fill: t >= 1.5 ? INKS.pink : PAPER });
  }
  // anticipation: everyone crouches deeper on each "Higher." and holds, eyes widening
  const crouch = t < 1.0 ? 1 : t < 1.5 ? lerp(1, 0.9, easeOut(clamp((t - 1.0) / 0.2))) : lerp(0.9, 0.76, easeOut(clamp((t - 1.5) / 0.3)));
  const ex = t < 1.0 ? 'neutral' : 'wide';
  const y = 1010;
  const lean = t < 1.0 ? 0 : 10;
  const row = [['grep', 1060, { view: '3q' }], ['patch', 1240, {}], ['bash', 1420, { expr: t < 1.0 ? 'determined' : 'wide' }], ['todo', 1580, { t: Math.floor(T * 8) }], ['fork', 1730, {}]];
  row.forEach(([id, x, o]) => {
    s += agent(id, { x, y, s: 0.5, sy: crouch, sx: 1 / Math.sqrt(crouch), lean, expr: o.expr || (id === 'todo' && t < 1.0 ? 'thinking' : ex), armL: t >= 1.5 ? 40 : 8, armR: t >= 1.5 ? 40 : 8, ...o });
  });
  s += rail(W, H, { jp: '何時間', idx: '06', fg: PAPER });
  return svgDoc(W, H, defs() + `<rect width="${W}" height="${H}" fill="${INK}"/>` + s + grain(W, H, 0.3));
}

function reveal(t, T) {
  const W = 1920, H = 1080;
  const u = t - 2.0, U = T - 2.0; // time since the hit
  // impact frames: 2 frames (1/12 s) of inverted colour, then the real frame
  const impact = u < 1 / 12;
  const bg = impact ? INKS.pink : INKS.blue;
  const digit = impact ? INKS.blue : INKS.pink;
  const size = 820, base = 930;
  const nw = numeral('994', 0, 0, size).width;
  // the number slams in from 1.35x and settles with one overshoot (on 1s)
  const k = u < 0.25 ? lerp(1.35, 0.97, easeIn(u / 0.25)) : lerp(0.97, 1, spring(clamp((u - 0.25) / 0.6)));
  const cx = W / 2 - 40, cy = 620;
  const x = (W - 140 - nw) / 2 + 30;
  // plate misregistration: the yellow plate arrives 2 frames late and drifts into register over a beat
  const reg = u < 1 / 12 ? 60 : 16 + 30 * Math.exp(-u * 6);
  let num = numeral('994', x + reg, base + reg * 0.85, size, { fill: INKS.yellow }).svg + numeral('994', x, base, size, { fill: digit }).svg;
  const camT = `translate(${cx} ${cy}) scale(${k}) translate(${-cx} ${-cy})`;
  let s = `<g transform="${camT}">${num}</g>`;
  const n = numeral('994', x, base, size);
  const [d1, d2, d4] = n.boxes; const hH = d1.bottom - d1.top;
  // ≈ arrives on the "and" of beat 1, travels in from the left
  const aK = clamp((u - 0.25) / 0.25);
  s += `<g transform="translate(${lerp(-400, 0, back(aK))} 0)">${numeral('≈', 40, 300, 330, { fill: INKS.yellow }).svg}</g>`;
  // ── reactions (they ride the number's slam) ──
  s += `<g transform="${camT}">`;
  // smear frame: on the hit every agent is launched; 2 frames stretched (no speed lines), then poses
  const smear = u >= 1 / 12 && u < 3 / 12;
  // BASH: launches up off the second 9, hangs, lands on beat 3, then celebrates on every beat
  const bJ = clamp(U / 0.9);
  const bHop = u < 0.9 ? Math.sin(bJ * Math.PI) * 300 : 30 * Math.abs(Math.sin((U - 0.9) * Math.PI / BEAT));
  s += agent('bash', { x: d2.cx + 10, y: d2.top + 4, s: 0.5, hop: bHop, sy: smear ? 1.6 : (u > 0.85 && u < 1.0 ? 0.75 : 1), sx: smear ? 0.65 : 1, armL: 168, armR: 168, legL: 22, legR: 6, expr: u < 4.98 || u > 5.4 ? 'triumph' : 'triumph', lean: 8 });
  // TODO: slabs fly apart on the hit, then restack one by one (overlapping action), on beats 4, 5, 6
  const scat = [-60, 80, -110];
  const wob = scat.map((v, i) => v * (1 - spring(clamp((U - 1.5 - i * 0.5) / 0.8))));
  const tY = (i) => 0;
  s += agent('todo', { x: d2.cx - 150, y: d2.top + 44, s: 0.44, expr: U < 3.0 ? 'panic' : (U < 5.0 ? 'determined' : 'sleepy'), wobble: wob, lean: -14 * (1 - clamp((U - 3) / 0.5)), armL: 130, armR: 150, sy: smear ? 1.4 : 1, sx: smear ? 0.75 : 1 });
  // PATCH: pops up inside the 9's counter like a window, eyes wide; ducks back down at "So close."
  const pIn = u < 0.5 ? back(clamp((u - 0.15) / 0.3)) : (U > 5.0 ? 1 - easeIn(clamp((U - 5.0) / 0.25)) * 0.6 : 1);
  s += `<clipPath id="ctr"><rect x="${d1.x0}" y="${d1.top}" width="${d1.x1 - d1.x0}" height="${hH * 0.47 - 0}"/></clipPath>`;
  s += `<g clip-path="url(#ctr)">${agent('patch', { x: d1.cx - 8, y: d1.top + hH * 0.47 + (1 - pIn) * 120, s: 0.36, expr: U > 5.0 ? 'sleepy' : 'wide', mouth: U > 5.0 ? '' : 'o', armL: 150, armR: 150 })}</g>`;
  // FORK: the deadpan. Does not move on the hit. One slow blink on beat 2. Then a single smug nod.
  const fBl = U > 0.5 && U < 0.75;
  const nod = U > 1.0 && U < 1.5 ? Math.sin(clamp((U - 1.0) / 0.5) * Math.PI) : 0;
  s += agent('fork', { x: d4.x0 + (d4.x1 - d4.x0) * 0.66, y: d4.top + 2, s: 0.46, expr: fBl ? 'blink' : 'smug', lean: -10 + nod * 10 });
  // GREP: thrown backwards by the hit (falls), lies there two beats, gets up on beat 5, re-reads the number
  const fall = u < 0.4 ? easeOut(clamp(u / 0.3)) : (U < 2.5 ? 1 : 1 - spring(clamp((U - 2.5) / 0.7)));
  const gExpr = U < 2.5 ? (u < 0.2 ? 'wide' : 'error') : (U < 5.0 ? 'suspicious' : 'sleepy');
  s += agent('grep', { x: d2.cx + 150, y: base, s: 0.62, expr: gExpr, lean: -16 - 70 * fall, view: '3q', armL: 20 + 120 * fall, armR: 40 + 100 * fall, look: U > 2.5 && U < 5 ? Math.sin(U * 6) * 0.6 : 0 });
  s += '</g>';
  // captions: number first, words a beat+ later (script 8.1 and 9.1 / 9.3)
  s += text(W - 170, 1050, 'hours', { f: 'arch', size: 118, wdth: 125, wght: 900, fill: PAPER, anchor: 'end', ls: -0.02, op: clamp((u - 0.5) / 0.08) });
  if (U >= 2.0) {
    s += text(64, 1004, 'That’s ≈ 41 days.', { f: 'arch', size: 40, wdth: 112, wght: 900, fill: PAPER });
    const nOn = Math.min(41, Math.floor((t - 4.0) * 24 * 2)); // two cells per frame
    s += cells(66, 1024, Math.max(0, nOn), { cols: 41, cw: 9, ch: 18, gap: 4, fill: PAPER });
  }
  if (U >= 4.0) {
    const capY = 210;
    s += `<rect x="560" y="${capY - 62}" width="${U >= 5.0 ? 360 : 760}" height="82" fill="${INK}"/>`;
    s += text(580, capY, U >= 5.0 ? 'So close.' : 'Six short of a thousand.', { f: 'arch', size: 50, wdth: 112, wght: 900, fill: PAPER });
  }
  s += rail(W, H, { jp: '約九九四時間', idx: '07', fg: PAPER, bg });
  return svgDoc(W, H, defs() + `<rect width="${W}" height="${H}" fill="${bg}"/>` + s + grain(W, H, 0.45));
}

import { sceneSvg } from './scenes.js';
export const TESTS = {
  idle: { dur: 8, audioStart: 0, render: idle },
  reaction: { dur: 8, audioStart: 10, render: reaction },
  // pass 2: staged set pieces (time = cue time)
  night: { dur: 6, audioStart: 20, render: (t) => sceneSvg('night', 20 + t) },
  squash: { dur: 8, audioStart: 0, render: (t) => sceneSvg('squash', t) },
  reveal2: { dur: 4.5, audioStart: 11.5, render: (t) => sceneSvg('reveal', 11.5 + t) },
};
