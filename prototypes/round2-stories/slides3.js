// Coauthored 2026 · stories v2.1 · ACT TWO: THE DIALOGUE (production/round2/stories/BRIEF-v2.1-content.md).
// The grammar of a script page and subtitles: a speaker label (AGENTS / YOU; YOU is always the user's pink cursor),
// the quoted words as the hero type, a counter that ticks beside them, and the copy bank's line as the subtitle.
// Every sentence comes from production/narrative/content/copybank-content.json via content.js; every displayed term is
// a display form (curly apostrophes, capitals, "…"); swear words only ever appear censored as they arrive in the data.

import { agent, CAST } from '/prototypes/round2-characters/cast.js';
import { numeral } from '/prototypes/round2-characters/kit.js';
import {
  clamp, E, spring, INK, PAPER, INKS, lerp, B, F, PINK, YEL, RED, NIGHT, DARK, BLUE, on2,
  measure, T, fitSize, fitAll, S, Tr, J, rect, landOver, beatKick, idleHop, idleBlink, breath, arrive, plate, camKick, cellPattern,
} from './kit.js';
import { wrap } from './slides2.js';
import { clockGeom, clockSvg } from './slides.js';

const q2 = (t, M) => (M.reduced ? t : on2(t));
const uOf = (L) => (L.P ? L.W / 1080 : L.H / 1080);
const bag = () => { const items = []; return { items, add: (k, svg, tf, op) => items.push({ k, svg, tf, op }) }; };
const out = (items, ground, fg, cam = '', extra = {}) => ({ items, ground, fg, cam, ...extra });
const quote = (s) => `“${s.replace(/'/g, '’')}”`;
const num = (s) => { const m = /^([\d,]+)(.*)$/.exec(String(s)); return m ? { v: Number(m[1].replace(/,/g, '')), rest: m[2] } : null; };
/** the counter ticks up to its value on 16ths over `dur`, then holds */
function tick(nstr, τ, at, dur, M) {
  const p = num(nstr);
  if (!p) return String(nstr);
  if (M.reduced || τ >= at + dur) return nstr;
  const k = E.outCubic(clamp(Math.floor(Math.max(0, τ - at) / B(0.25)) * B(0.25) / dur));
  return Math.round(p.v * k).toLocaleString('en-US') + p.rest;
}
const holdOf = (text) => text;
/** the subtitle: the bank line, set as a subtitle block (centred on the phone, left on desktop), ≤ 3 lines */
function subtitle(add, k, text, L, M, τ, at, { fill = PAPER, y = null, maxW = null } = {}) {
  const a = arrive(τ, at, M, 0.04);
  if (!a) return;
  const { P, W, H } = L;
  text = text.replace(/'/g, '’'); // typographic apostrophes (the bank stores ASCII)
  const lines = wrap(text, P ? (text.length > 64 ? 4 : 3) : text.length > 60 ? 2 : 1);
  const s = P ? fitAll(lines, 'ax112', maxW || W * 0.88, 0, 64) : Math.min(60, fitAll(lines, 'ax112', maxW || W * 0.86));
  const x = P ? 48 : 64, y0 = y ?? H * 0.95 - (lines.length - 1) * s * 1.14;
  add(k, lines.map((l, i) => T(x, y0 + i * s * 1.14, l, { cls: 'ax112', size: s, fill })).join(''), S(x, y0, a.s), a.op);
}
/** the speaker: AGENTS (a crew member) or YOU (the pink cursor), with its label */
function speaker(add, k, who, x, baseY, L, M, τ, { scale = 1, fill = PAPER, id = 'patch', talk = true, lblSize = null } = {}) {
  const { P } = L, u = uOf(L), tq = q2(τ, M);
  const ls = lblSize || (P ? 44 : 36);
  add(k + '-lbl', T(x, baseY, who, { cls: 'monob', size: ls, fill, ls: 0.12 }));
  if (who === 'YOU') {
    const h = 120 * u * scale, on = M.reduced || Math.floor(Math.max(0, τ) / B(1)) % 2 === 0;
    add(k + '-cur', rect(x, baseY + ls * 0.6, h * 0.5, h, PINK), '', on ? 1 : 0.25);
  } else {
    const mouth = talk && !M.reduced && Math.floor(Math.max(0, τ) / B(0.5)) % 2 === 0;
    add(k + '-ag', agent(id, { x: x + 60 * u * scale, y: baseY + ls * 0.6 + 200 * u * scale * 0.9, s: 0.62 * u * scale, keyline: 0, expr: idleBlink(tq, M, 0.6) ? 'blink' : 'happy', mouth: mouth ? 'o' : undefined, hop: idleHop(tq, M, { from: 1, every: 2, h: 12 }) }));
  }
}

// =========================================================================================== C0 · the opener
export function openerSlide(D, a) {
  const [l1, ...rest] = a.text.replace(/'/g, '’').split(/(?<=\.) /);
  const l2 = rest.join(' ');
  return {
    id: 'c0', label: 'Act two', title: l1, summary: l2, held: [a.text], settle: () => B(3) + 0.3,
    cues: () => [{ name: 'dialogue-card', at: 0 }],
    frame(τ, L, M) {
      const { P, W, H } = L, tq = q2(τ, M), u = uOf(L);
      const { items, add } = bag();
      const pat = cellPattern(L, τ, INK, 0.06, M.reduced ? 0.06 : 0.12); add('pat', pat.dim); add('pat-hot', pat.hot);
      const mis = plate(τ, M, [0]);
      // a theatre card: the act title huge, the promise under it
      const t1 = P ? wrap(l1, 2) : [l1];
      const s1 = P ? fitAll(t1, 'ax', W * 0.86) : Math.min(170, fitSize(l1, 'ax', W * 0.86));
      const x = P ? 48 : 64, y1 = H * (P ? 0.1 : 0.14) + s1 * 0.78;
      const a1 = arrive(τ, 0, M, 0.08);
      if (a1) {
        add('t1p', t1.map((l, i) => T(x + mis, y1 + i * s1 * 1.04 + mis * 0.5, l, { cls: 'ax', size: s1, fill: YEL, ls: -0.02 })).join(''), S(x, y1, a1.s), a1.op);
        add('t1', t1.map((l, i) => T(x, y1 + i * s1 * 1.04, l, { cls: 'ax', size: s1, fill: INK, ls: -0.02 })).join(''), S(x, y1, a1.s), a1.op);
      }
      const a2 = arrive(τ, B(3), M, 0.05);
      if (a2 && l2) {
        const t2 = P ? wrap(l2, 2) : [l2];
        const s2 = P ? fitAll(t2, 'ax112', W * 0.86, 0, 90) : Math.min(84, fitSize(l2, 'ax112', W * 0.7));
        const y2 = y1 + (t1.length - 1) * s1 * 1.04 + s2 * 1.6;
        add('t2', t2.map((l, i) => T(x, y2 + i * s2 * 1.12, l, { cls: 'ax112', size: s2, fill: INK })).join(''), S(x, y2, a2.s), a2.op);
      }
      // the cast steps up to their marks; YOU (the cursor) takes the last one
      const floor = H * 0.97, ids = ['grep', 'patch', 'bash', 'todo', 'fork'], sc = P ? (W * 0.15) / 200 : (H * 0.24) / 300;
      ids.forEach((id, i) => {
        const at = B(1) + i * F * 2;
        if (τ < at && !M.reduced) return;
        const pop = M.reduced ? 0 : (1 - E.outBack(clamp((τ - at) / B(1)))) * 120;
        const x0 = P ? W * (0.1 + i * 0.16) : W * (0.3 + i * 0.1);
        add('c-' + id, agent(id, { x: x0, y: floor + pop, s: sc, keyline: 0, expr: idleBlink(tq, M, i * 0.7) ? 'blink' : 'happy', hop: idleHop(tq, M, { from: B(4), every: 2, off: i * 0.4, h: 14 }) }));
      });
      const cx = P ? W * 0.9 : W * 0.82, ch = sc * 260;
      const on = M.reduced || Math.floor(Math.max(0, τ) / B(1)) % 2 === 0;
      // YOU is the cursor; on the pink card it prints in ink so it doesn't vanish into the ground
      if (τ >= B(2) || M.reduced) add('you', rect(cx, floor - ch, ch * 0.5, ch, INK), '', on ? 1 : 0.3);
      return out(items, PINK, INK, camKick(τ, M, [[0, 6, 12]]));
    },
  };
}

// =========================================================================================== the hero line (C1, C1b, and the word fallbacks)
export function heroSlide(D, a, { ground = INK, fg = PAPER, accent = PINK, id = 'patch' } = {}) {
  const h = a.hero || {};
  const label = h.term ? quote(h.term) : null;
  const cnt = h.n ? (h.unit ? `${h.n} ${h.unit}` : `×${h.n}`) : null;
  return {
    id: a.id, label: 'The dialogue', title: a.text, summary: '', held: [a.text], settle: () => B(4) + 0.3,
    frame(τ, L, M) {
      const { P, W, H } = L, u = uOf(L);
      const { items, add } = bag();
      const pat = cellPattern(L, τ, fg, 0.04, M.reduced ? 0.04 : 0.09); add('pat', pat.dim); add('pat-hot', pat.hot);
      const mis = plate(τ, M, [0]);
      const x = P ? 48 : 64;
      const lblY = H * (P ? 0.08 : 0.1);
      speaker(add, 'sp', h.who || 'AGENTS', x, lblY, L, M, τ, { fill: fg, id, scale: P ? 1.1 : 1 });
      const a1 = arrive(τ, 0, M, 0.08);
      // the quoted words, as the hero type
      let yQ = lblY + H * (P ? 0.2 : 0.3);
      if (label && a1) {
        const ql = P ? wrap(label, label.length > 14 ? 2 : 1) : wrap(label, label.length > 26 ? 2 : 1);
        const qs = P ? fitAll(ql, 'ax', W * 0.86, -0.02, 210) : Math.min(200, fitAll(ql, 'ax', W * 0.86, -0.02));
        const qx = P ? x : x + (h.who === 'YOU' ? 0 : 0);
        yQ = lblY + H * (P ? 0.16 : 0.2) + qs * 0.8;
        add('q-p', ql.map((l, i) => T(qx + mis, yQ + i * qs * 1.04 + mis * 0.5, l, { cls: 'ax', size: qs, fill: accent, ls: -0.02 })).join(''), S(qx, yQ, a1.s), a1.op);
        add('q', ql.map((l, i) => T(qx, yQ + i * qs * 1.04, l, { cls: 'ax', size: qs, fill: fg, ls: -0.02 })).join(''), S(qx, yQ, a1.s), a1.op);
        yQ += (ql.length - 1) * qs * 1.04 + qs * 0.4;
      }
      // the counter beside them, ticking
      if (cnt && a1) {
        const shown = h.unit ? cnt : '×' + tick(h.n, τ, 0, B(3), M);
        const cs = P ? Math.min(220, fitSize(cnt, 'ax', W * 0.8)) : Math.min(240, fitSize(cnt, 'ax', W * 0.5));
        const cy = yQ + cs * (label ? 0.95 : 1.6);
        add('n', T(x, cy, shown, { cls: 'ax', size: cs, fill: YEL, ls: -0.02 }), S(x, cy, a1.s * (M.reduced ? 1 : 1 + 0.03 * beatKick(τ, B(3), B(3)))), a1.op);
      }
      subtitle(add, 'sub', a.text, L, M, τ, B(4), { fill: fg });
      return out(items, ground, fg, camKick(τ, M, [[0, 5, 12]]));
    },
  };
}

// =========================================================================================== C2 · the apology ledger
export function ledgerSlide(D, a) {
  const { agent: na, user: nu } = a.ledger;
  const PER_ROW = 50; // ten tally groups of five
  const rowsA = Math.ceil(na / PER_ROW), rowsU = Math.ceil(nu / PER_ROW);
  const rows = [...Array(rowsA)].map((_, i) => ({ col: 0, i, n: Math.min(PER_ROW, na - i * PER_ROW) })).concat([...Array(rowsU)].map((_, i) => ({ col: 1, i, n: Math.min(PER_ROW, nu - i * PER_ROW) })));
  const rowAt = (k) => B(2) + k * B(0.5);
  const last = rowAt(Math.max(0, rows.length - 1));
  const capAt = Math.max(B(4), last + B(1));
  return {
    id: 'c2', label: 'Apologies', title: a.text, summary: '', held: [a.text], settle: () => capAt + 0.3,
    cues: () => rows.map((_, k) => ({ name: 'ledger-tick', at: rowAt(k) })),
    frame(τ, L, M) {
      const { P, W, H } = L, u = uOf(L);
      const { items, add } = bag();
      // ruled ledger paper with a red margin
      const top = H * (P ? 0.06 : 0.08), x0 = P ? 40 : 64, x1 = W - (P ? 40 : 64), mid = (x0 + x1) / 2;
      const ruleStep = P ? 74 : 64;
      let rules = '';
      for (let y = top + ruleStep * 2.6; y < H * 0.82; y += ruleStep) rules += `M${x0} ${y.toFixed(1)}H${x1}`;
      add('paper', `<path d="${rules}" stroke="${BLUE}" stroke-opacity="0.22" stroke-width="2" fill="none"/>` + rect(mid - 2, top, 4, H * 0.8 - top, RED, 0.5));
      // the two column heads: who, then the total (ticking)
      const hs = P ? 44 : 38, ns = P ? Math.min(160, W * 0.13) : Math.min(150, H * 0.13);
      const a1 = arrive(τ, 0, M, 0.06);
      if (a1) {
        add('h0', T(x0 + 10, top + hs, 'AGENTS', { cls: 'monob', size: hs, fill: INK, ls: 0.12 }) + T(x0 + 10, top + hs + ns * 0.95, tick(na.toLocaleString('en-US'), τ, 0, last + B(0.5), M), { cls: 'ax', size: ns, fill: INK, ls: -0.02 }), S(x0, top, a1.s), a1.op);
        add('h1', T(mid + 24, top + hs, 'YOU', { cls: 'monob', size: hs, fill: INK, ls: 0.12 }) + T(mid + 24, top + hs + ns * 0.95, τ >= rowAt(rowsA) || M.reduced ? nu.toLocaleString('en-US') : '0', { cls: 'ax', size: ns, fill: PINK, ls: -0.02 }), S(mid, top, a1.s), a1.op);
      }
      // the tallies: each mark is one apology; groups of five; a row fills on its tick
      const colW = mid - x0 - 40, gW = colW / 10, mH = Math.min(ruleStep * 0.72, gW * 1.2), stroke = Math.max(3, gW * 0.09);
      const y0 = top + hs + ns * 1.25;
      const rowH = Math.min(ruleStep, (H * 0.8 - y0) / Math.max(rowsA, rowsU, 1));
      let ink = '', pink = '';
      rows.forEach((r, k) => {
        const at = rowAt(k);
        if (τ < at && !M.reduced) return;
        // a row is stamped on its tick (two frames), so the picture hit is as dry as the ledger tick under it
        const marks = M.reduced ? r.n : Math.min(r.n, Math.ceil(r.n * clamp((τ - at) / B(0.125))));
        const bx = r.col === 0 ? x0 + 16 : mid + 28, by = y0 + r.i * rowH + mH;
        let d = '';
        for (let m = 0; m < marks; m++) {
          const g = Math.floor(m / 5), j = m % 5, gx = bx + g * gW;
          if (j < 4) { const xx = gx + (j + 0.6) * gW * 0.17; d += `M${xx.toFixed(1)} ${(by - mH).toFixed(1)}V${by.toFixed(1)}`; }
          else d += `M${(gx - gW * 0.02).toFixed(1)} ${(by - mH * 0.25).toFixed(1)}L${(gx + gW * 0.84).toFixed(1)} ${(by - mH * 0.8).toFixed(1)}`;
        }
        if (r.col === 0) ink += d; else pink += d;
      });
      add('tally', `<path d="${ink}" stroke="${INK}" stroke-width="${stroke.toFixed(1)}" stroke-linecap="round" fill="none"/><path d="${pink}" stroke="${PINK}" stroke-width="${(stroke * 1.2).toFixed(1)}" stroke-linecap="round" fill="none"/>`);
      subtitle(add, 'sub', a.text, L, M, τ, capAt, { fill: INK });
      return out(items, PAPER, INK, camKick(τ, M, [[0, 3, 12]]));
    },
  };
}

// =========================================================================================== C3 · please & thanks
export function mannersSlide(D, a) {
  const m = a.manners;
  return {
    id: 'c3', label: 'Manners', title: a.text, summary: '', held: [a.text], settle: () => B(4) + 0.3,
    frame(τ, L, M) {
      const { P, W, H } = L, u = uOf(L);
      const { items, add } = bag();
      const pat = cellPattern(L, τ, PAPER, 0.05, M.reduced ? 0.05 : 0.1); add('pat', pat.dim); add('pat-hot', pat.hot);
      const mis = plate(τ, M, [0]);
      const x = P ? 48 : 64, lblY = H * (P ? 0.07 : 0.1);
      speaker(add, 'sp', 'YOU', x, lblY, L, M, τ, { fill: PAPER });
      // two quoted words, each with its own counter; please lands, thanks lands a beat later
      const rowsY = P ? [H * 0.36, H * 0.58] : [H * 0.44, H * 0.7];
      [[m.pleaseLabel, m.please, 0], [m.thanksLabel, m.thanks, B(1)]].forEach(([w, v, at], i) => {
        const a1 = arrive(τ, at, M, 0.08);
        if (!a1) return;
        const ql = quote(w), cnt = '×' + tick(v.toLocaleString('en-US'), τ, at, B(3), M);
        const qs = P ? Math.min(170, fitSize(ql, 'ax', W * 0.6)) : Math.min(150, fitSize(ql, 'ax', W * 0.4));
        const y = rowsY[i], cx = P ? x : x + measure(ql, 'ax', qs, -0.02) + 40;
        add('q' + i + 'p', T(x + mis, y + mis * 0.5, ql, { cls: 'ax', size: qs, fill: PINK, ls: -0.02 }), S(x, y, a1.s), a1.op);
        add('q' + i, T(x, y, ql, { cls: 'ax', size: qs, fill: PAPER, ls: -0.02 }), S(x, y, a1.s), a1.op);
        add('n' + i, T(cx, P ? y + qs * 1.05 : y, cnt, { cls: 'ax', size: qs * (P ? 0.9 : 1), fill: YEL, ls: -0.02 }), S(x, y, a1.s), a1.op); // one origin: the pair lands as one line
      });
      subtitle(add, 'sub', a.text, L, M, τ, B(4), { fill: PAPER });
      return out(items, BLUE, PAPER, camKick(τ, M, [[0, 4, 12]]));
    },
  };
}

// =========================================================================================== C4 · the swear jar (always censored)
export function jarSlide(D, a) {
  const J0 = a.jar, total = J0.n;
  const N = Math.max(8, Math.min(220, total)); // coins drawn: density from the total (one coin per swear up to 220)
  const terms = [...new Set(J0.terms)].slice(0, 2); // already censored in the data ("f***", "d***")
  let seed = 7; const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
  const coins = [...Array(N)].map(() => [rnd(), rnd(), rnd()]);
  return {
    id: 'c4', label: 'The swear jar', title: a.text, summary: '', held: [a.text], settle: () => B(7) + 0.3,
    cues: () => [{ name: 'jar-coin', at: B(4) }],
    frame(τ, L, M) {
      const { P, W, H } = L, tq = q2(τ, M), u = uOf(L);
      const { items, add } = bag();
      const pat = cellPattern(L, τ, PAPER, 0.04, M.reduced ? 0.04 : 0.08); add('pat', pat.dim); add('pat-hot', pat.hot);
      // the jar
      const jw = P ? W * 0.62 : H * 0.5, jh = jw * 1.15, jx = P ? (W - jw) / 2 : W * 0.6, jy = P ? H * 0.2 : H * 0.12;
      const neck = jw * 0.16, rad = jw * 0.12;
      const jarPath = `M${jx + neck} ${jy}H${jx + jw - neck}V${jy + neck * 0.9}Q${jx + jw} ${jy + neck * 1.2} ${jx + jw} ${jy + neck * 2.2}V${jy + jh - rad}Q${jx + jw} ${jy + jh} ${jx + jw - rad} ${jy + jh}H${jx + rad}Q${jx} ${jy + jh} ${jx} ${jy + jh - rad}V${jy + neck * 2.2}Q${jx} ${jy + neck * 1.2} ${jx + neck} ${jy + neck * 0.9}Z`;
      add('jar-back', `<path d="${jarPath}" fill="${PAPER}" opacity="0.08"/>`);
      // the coins pour in on 16ths from B(1) to B(4); the pile height comes from the total
      const pour = M.reduced ? 1 : clamp(Math.floor(Math.max(0, τ - B(1)) / B(0.25)) * B(0.25) / B(3));
      const shown = Math.round(N * pour);
      const cr = Math.max(10, Math.min(jw * 0.07, Math.sqrt((jw * jh * 0.55) / N) * 0.48));
      const perRow = Math.max(3, Math.floor((jw - cr * 2) / (cr * 2.05)));
      let cs = '';
      for (let i = 0; i < shown; i++) {
        const r = Math.floor(i / perRow), c = i % perRow, [ox, oy] = coins[i];
        const cxp = jx + cr * 1.4 + c * cr * 2.05 + (r % 2) * cr + (ox - 0.5) * cr * 0.4, cyp = jy + jh - cr * 1.2 - r * cr * 1.7 + (oy - 0.5) * cr * 0.3;
        if (cyp < jy + neck * 2) break;
        cs += `M${(cxp + cr).toFixed(1)} ${cyp.toFixed(1)}a${cr.toFixed(1)} ${(cr * 0.62).toFixed(1)} 0 1 0 ${(-2 * cr).toFixed(1)} 0a${cr.toFixed(1)} ${(cr * 0.62).toFixed(1)} 0 1 0 ${(2 * cr).toFixed(1)} 0`;
      }
      add('coins', `<path d="${cs}" fill="${YEL}" stroke="#C9A900" stroke-width="3"/>`);
      // one coin in the air on every 16th while pouring
      if (!M.reduced && τ >= B(1) && τ < B(4)) { const ph = ((τ - B(1)) / B(0.25)) % 1; add('drop', `<ellipse cx="${(jx + jw * 0.5).toFixed(1)}" cy="${(jy - cr * 3 + ph * (jh * 0.7)).toFixed(1)}" rx="${cr.toFixed(1)}" ry="${(cr * 0.62).toFixed(1)}" fill="${YEL}"/>`); }
      add('jar', `<path d="${jarPath}" fill="none" stroke="${PAPER}" stroke-width="${(jw * 0.018).toFixed(1)}" stroke-linejoin="round"/>` + rect(jx + neck * 0.7, jy - jw * 0.06, jw - neck * 1.4, jw * 0.07, PAPER));
      // the total lands on the jar (the coin-drop accent); the top censored words float as tokens above it
      const a1 = arrive(τ, B(4), M, 0.12);
      if (a1) {
        const ns = jw * 0.34, nx = jx + jw / 2, ny = jy + jh * 0.42;
        add('n-bg', rect(nx - ns * 1.1, ny - ns * 0.8, ns * 2.2, ns * 0.98, INK, 0.85), S(nx, ny, a1.s), a1.op);
        add('n', T(nx, ny, total.toLocaleString('en-US'), { cls: 'ax', size: ns, fill: YEL, anchor: 'middle', ls: -0.02 }), S(nx, ny, a1.s), a1.op);
      }
      if (τ >= B(2) || M.reduced) {
        const tsz = P ? 64 : 56;
        terms.forEach((w, i) => {
          const tx = P ? W * (0.26 + i * 0.48) : W * (0.12 + i * 0.2), ty = P ? H * 0.13 : H * 0.62;
          add('tok' + i, `<rect x="${(tx - tsz * 1.6).toFixed(1)}" y="${(ty - tsz * 1.05).toFixed(1)}" width="${(tsz * 3.2).toFixed(1)}" height="${(tsz * 1.5).toFixed(1)}" rx="${(tsz * 0.75).toFixed(1)}" fill="${YEL}"/>` + T(tx, ty, w, { cls: 'monob', size: tsz, fill: INK, anchor: 'middle' }), Tr(0, M.reduced ? 0 : -6 * Math.sin(tq * 3 + i)));
        });
      }
      subtitle(add, 'sub', a.text, L, M, τ, B(7), { fill: PAPER, maxW: P ? W * 0.88 : W * 0.5, y: P ? null : H * 0.3 });
      return out(items, INKS.green, PAPER, camKick(τ, M, [[B(4), 8, 10]]));
    },
  };
}

// =========================================================================================== C5 · mixed reviews (their confidence vs your reality)
export function reviewsSlide(D, a) {
  const R = a.reviews;
  const ratio = clamp(Math.sqrt(R.userN / R.agentN), 0.32, 1); // the size gap IS the punchline
  return {
    id: 'c5', label: 'Mixed reviews', title: a.text, summary: '', held: [a.text], settle: () => B(4) + 0.3,
    cues: () => [{ name: 'review-split', at: 0 }],
    frame(τ, L, M) {
      const { P, W, H } = L, u = uOf(L);
      const { items, add } = bag();
      const mis = plate(τ, M, [0, B(1)]);
      const card = (k, who, term, nv, at, x, y, w, scale, bg, fg) => {
        const a1 = arrive(τ, at, M, 0.1);
        if (!a1) return 0;
        const ql = wrap(quote(term), quote(term).length > 16 ? 2 : 1);
        const qs = Math.min(150 * scale * (P ? 1.15 : 1), fitAll(ql, 'ax', w - 80, -0.02));
        const ls = P ? 44 : 36;
        const ns = qs * 1.25;
        const h = ls * 2.2 + ql.length * qs * 1.05 + ns * 1.1 + 40;
        let svg = rect(x + mis * 0.7, y + mis * 0.5, w, h, fg === INK ? PINK : YEL) + rect(x, y, w, h, bg);
        svg += T(x + 40, y + ls * 1.6, who, { cls: 'monob', size: ls, fill: fg, ls: 0.12 });
        ql.forEach((l, i) => { svg += T(x + 40, y + ls * 2.2 + qs * 0.85 + i * qs * 1.05, l, { cls: 'ax', size: qs, fill: fg, ls: -0.02 }); });
        svg += T(x + 40, y + ls * 2.2 + ql.length * qs * 1.05 + ns * 0.9, '×' + tick(nv.toLocaleString('en-US'), τ, at, B(2), M), { cls: 'ax', size: ns, fill: fg, ls: -0.02 });
        add(k, svg, S(x + w / 2, y + h / 2, a1.s), a1.op);
        return h;
      };
      const pad = P ? 40 : 64;
      if (!P) {
        const w1 = W * 0.52, w2 = W * 0.34;
        card('agents', 'AGENTS', R.agentTerm, R.agentN, 0, pad, H * 0.07, w1, 1, PAPER, INK);
        card('you', 'YOU', R.userTerm, R.userN, B(1), pad + w1 + W * 0.04, H * 0.2, w2, ratio, INK, PAPER);
      } else {
        const h1 = card('agents', 'AGENTS', R.agentTerm, R.agentN, 0, pad, H * 0.05, W - pad * 2, 1, PAPER, INK);
        card('you', 'YOU', R.userTerm, R.userN, B(1), pad + W * 0.18, H * 0.05 + (h1 || H * 0.3) + 50, W * 0.7 - pad, ratio, INK, PAPER);
      }
      subtitle(add, 'sub', a.text, L, M, τ, B(4), { fill: INK });
      return out(items, YEL, INK, camKick(τ, M, [[0, 6, 12], [B(1), 4, 12]]));
    },
  };
}

// =========================================================================================== C6 · why o'clock (rhymes the night's clock; hands off to the main event)
export function whySlide(D, a) {
  const clockTo = a.clock?.hour || null; // "22:00"
  const h = a.hero || {};
  return {
    id: 'c6', label: 'Why', title: a.text, summary: '', held: [a.text], settle: () => B(7) + 0.3,
    cues: () => (clockTo ? [{ name: 'why-clock', at: B(4) }] : []),
    frame(τ, L, M) {
      const { P, W, H } = L, tq = q2(τ, M), u = uOf(L);
      const { items, add } = bag();
      const pat = cellPattern(L, τ, PAPER, 0.04, M.reduced ? 0.04 : 0.08); add('pat', pat.dim); add('pat-hot', pat.hot);
      const x = P ? 48 : 64, lblY = H * (P ? 0.07 : 0.1);
      speaker(add, 'sp', 'YOU', x, lblY, L, M, τ, { fill: PAPER });
      const a1 = arrive(τ, 0, M, 0.08);
      const word = h.term ? quote(h.term) : null;
      const whole = word ? `${word} ×${h.n}` : String(h.n);
      const qs = Math.min(P ? 190 : 170, fitSize(whole, 'ax', W * 0.86, -0.02) * (word ? 1 : 0.77));
      const yq = lblY + H * (P ? 0.14 : 0.2);
      if (a1) {
        if (word) add('q', T(x, yq, word, { cls: 'ax', size: qs, fill: PAPER, ls: -0.02 }) + T(x + measure(word, 'ax', qs, -0.02) + 30, yq, '×' + tick(h.n, τ, 0, B(3), M), { cls: 'ax', size: qs, fill: YEL, ls: -0.02 }), S(x, yq, a1.s), a1.op);
        else add('q', T(x, yq, h.n, { cls: 'ax', size: qs * 1.3, fill: YEL, ls: -0.02 }), S(x, yq, a1.s), a1.op);
      }
      if (clockTo) {
        // the night's clock, rolling hour by hour on 8ths to the peak "why" hour; it lands on the accent
        const G0 = clockGeom(L), G = { ...G0, base: P ? H * 0.56 : H * 0.62 };
        const target = Number(clockTo.slice(0, 2));
        const steps = M.reduced ? target : Math.min(target, Math.floor(Math.max(0, τ - B(1)) / ((B(3)) / Math.max(1, target))));
        const hrs = τ >= B(4) || M.reduced ? target : steps;
        const knock = !M.reduced && τ >= B(4) && τ < B(4) + 0.4 ? 0.06 * Math.exp(-(τ - B(4)) * 10) : 0;
        const ca = M.reduced ? 1 : clamp((τ - B(1)) / 0.15);
        add('clock', clockSvg(G, `${String(hrs).padStart(2, '0')}:00`, YEL), S(G.cx, G.base - G.size * 0.36, 1 + knock), ca);
      }
      subtitle(add, 'sub', a.text, L, M, τ, clockTo ? B(7) : B(4), { fill: PAPER });
      return out(items, NIGHT, PAPER, camKick(τ, M, clockTo ? [[B(4), 8, 10]] : [[0, 4, 12]]));
    },
  };
}

// =========================================================================================== the act, assembled (order and fallbacks: content.js planAct)
export function actSlides(D, plan) {
  if (!plan?.playable) return [];
  return plan.slides.map((a) => {
    if (a.id === 'c0') return openerSlide(D, a);
    if (a.id === 'c1') return heroSlide(D, a, { ground: INK, fg: PAPER, accent: PINK, id: 'patch' });
    if (a.id === 'c1b') return heroSlide(D, a, { ground: YEL, fg: INK, accent: PINK });
    if (a.id === 'c2') return ledgerSlide(D, a);
    if (a.id === 'c3') return mannersSlide(D, a);
    if (a.id === 'c4') return a.jar ? jarSlide(D, a) : heroSlide(D, a, { ground: INKS.green, fg: PAPER, accent: INK });
    if (a.id === 'c5') return a.reviews ? reviewsSlide(D, a) : heroSlide(D, a, { ground: YEL, fg: INK, accent: PINK });
    if (a.id === 'c6') return whySlide(D, a);
    return heroSlide(D, a);
  });
}

// =========================================================================================== the phrases drawer's backdrop (the drawer itself is HTML: real buttons)
export function phrasesSlide(D) {
  return {
    id: 'phrases', label: 'Your phrases', title: 'Your phrases', summary: '', held: ['Your phrases'], wait: true, drawer: true,
    settle: () => 0.4,
    until: (st) => (st.drawerDone ? st.drawerDone : null),
    frame(τ, L, M) {
      const { P, W, H } = L, tq = q2(τ, M), u = uOf(L);
      const { items, add } = bag();
      const pat = cellPattern(L, τ, PAPER, 0.04, M.reduced ? 0.04 : 0.08); add('pat', pat.dim); add('pat-hot', pat.hot);
      // the crew turned away (it's your call); the cursor waits by the drawer
      const sc = P ? (W * 0.13) / 200 : (H * 0.16) / 300, floor = H * 0.985;
      ['grep', 'patch', 'bash', 'todo', 'fork'].forEach((id, i) => add('c-' + id, agent(id, { x: P ? W * (0.1 + i * 0.12) : W * (0.06 + i * 0.05), y: floor, s: sc, keyline: 0, turn: 1, flip: i % 2 === 1, expr: 'side', hop: idleHop(tq, M, { from: 0.4, every: 4, off: i * 0.5, h: 8 }) })));
      return out(items, INK, PAPER, '', { drawer: true });
    },
  };
}
