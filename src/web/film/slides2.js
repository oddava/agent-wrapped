// Coauthored 2026 · stories v2 · the nine new slides (production/round2/stories/BRIEF-v2.md §1).
// Same grammar as slides.js: pure functions of the slide's local beat clock τ, keyed SVG items, plates, beats, the cast.
// Every number is read from the fixture through data.js; nothing is shown without data behind it.

import { agent, pose, CAST, COLORWAYS } from './cast/cast.js';
import { numeral } from './cast/kit.js';
import { CREW } from './crew-copy.js';
import {
  clamp, E, spring, INK, PAPER, INKS, lerp, seg, B, F, PINK, YEL, RED, NIGHT, DARK, on2,
  measure, T, fitSize, fitAll, S, Tr, J, rect, cellPath, landOver, beatKick, idleHop, idleBlink, breath,
  arrive, plate, camKick, cellPattern,
} from './kit.js';

const q2 = (t, M) => (M.reduced ? t : on2(t));
const uOf = (L) => (L.P ? L.W / 1080 : L.H / 1080);
const bag = () => { const items = []; return { items, add: (k, svg, tf, op) => items.push({ k, svg, tf, op }) }; };
const out = (items, ground, fg, cam = '', extra = {}) => ({ items, ground, fg, cam, ...extra });
export function wrap(str, n) {
  const words = str.split(' ');
  if (n <= 1 || words.length < 2) return [str];
  const target = str.length / n, res = [];
  let cur = '';
  for (const w of words) { if (cur && (cur + ' ' + w).length > target * 1.08 && res.length < n - 1) { res.push(cur); cur = w; } else cur = cur ? cur + ' ' + w : w; }
  res.push(cur);
  return res;
}
/** headline block with the misregistered plate; returns its bottom */
function head(add, k, lines, { x, y0, size, fill = INK, plateFill = PINK, a, cls = 'ax', lh = 1.06, mis = 10, anchor = 'start' }) {
  if (!a) return y0 + (lines.length - 1) * size * lh;
  let p = '', s = '';
  lines.forEach((l, i) => { const y = y0 + i * size * lh; p += T(x, y, l, { cls, size, fill: plateFill, ls: -0.02, anchor }); s += T(x, y, l, { cls, size, fill, ls: -0.02, anchor }); });
  if (plateFill) add(k + 'p', p, J(Tr(mis, mis * 0.5), S(x, y0, a.s)), a.op);
  add(k, s, S(x, y0, a.s), a.op);
  return y0 + (lines.length - 1) * size * lh;
}
const VIOLET = INKS.violet, ORANGE = INKS.orange, GREEN = INKS.green;
export const CHRONO = {
  Nocturnal: COLORWAYS.Nocturnal.fork,
  Twilight: { color: VIOLET, shade: '#43307F', eye: YEL },
  Dawn: { color: ORANGE, shade: '#D9531C', eye: INK },
  Daylight: { color: YEL, shade: '#D8B900', eye: INK },
  'Round-the-Clock': { color: GREEN, shade: '#007E45', eye: INK },
};
const crown = (x, y, w, fill = YEL) => `<path d="M${x - w / 2} ${y} L${x - w / 2} ${y - w * 0.55} L${x - w * 0.25} ${y - w * 0.3} L${x} ${y - w * 0.68} L${x + w * 0.25} ${y - w * 0.3} L${x + w / 2} ${y - w * 0.55} L${x + w / 2} ${y} Z" fill="${fill}" stroke="${INK}" stroke-width="${(w * 0.06).toFixed(1)}" stroke-linejoin="round"/>`;
const zee = (x, y, s, fill) => `<path d="M${x} ${y} h${s} l${-s} ${s} h${s}" fill="none" stroke="${fill}" stroke-width="${(s * 0.18).toFixed(1)}" stroke-linejoin="round" stroke-linecap="round"/>`;
const CREW5 = ['bash', 'patch', 'grep', 'todo', 'fork'];

// =========================================================================================== HARNESSES
export function harnessesSlide(D) {
  const Hh = D.harness, n = Hh.rows.length;
  const A = { title: 0, row0: B(1), line: B(1) + n * B(1) + B(3) };
  const lastRow = A.row0 + (n - 1) * B(1);
  const settle = (Hh.line ? A.line : lastRow) + 0.3;
  const held = [Hh.title, ...Hh.rows.map((r) => `${r.name} ${r.pctLabel} ${r.kind} ${r.stats}`), Hh.line || ''];
  // the crew is spread across the harnesses by share (largest remainder), each harness a stage
  const alloc = (() => { const k = 5, raw = Hh.rows.map((r) => r.share * k), base = raw.map(Math.floor); let rest = k - base.reduce((a, b) => a + b, 0); raw.map((v, i) => [v - base[i], i]).sort((a, b) => b[0] - a[0]).forEach(([, i]) => { if (rest > 0) { base[i]++; rest--; } }); return base; })();
  return {
    id: 'harnesses', label: 'Harnesses', title: Hh.loyal ? `Loyal. ${Hh.rows[0].pctLabel} ${Hh.rows[0].name}.` : Hh.title,
    summary: Hh.rows.map((r) => `${r.name}: ${r.pctLabel} ${r.kind}, ${r.stats.replace('·', 'and')}.`).join(' ') + (Hh.line ? ' ' + Hh.line : ''),
    held, settle: () => settle,
    frame(τ, L, M) {
      const { P, W, H } = L, tq = q2(τ, M);
      const { items, add } = bag();
      const pat = cellPattern(L, τ, INK, 0.06, M.reduced ? 0.06 : 0.12); add('pat', pat.dim); add('pat-hot', pat.hot);
      const mis = plate(τ, M, [0]);
      const ts = P ? Math.min(150, fitSize(Hh.title, 'ax', W * 0.86)) : Math.min(140, fitSize(Hh.title, 'ax', W * 0.6));
      const x0 = P ? 48 : 64, ty = H * 0.04 + ts * 0.78;
      head(add, 'title', [Hh.title], { x: x0, y0: ty, size: ts, a: arrive(τ, A.title, M, 0.07), mis, plateFill: PAPER });
      // ---- the rows: name, a bar sized by share, the share, and sessions · days
      const lineLines = Hh.line ? (P ? wrap(Hh.line, 3) : wrap(Hh.line, 2)) : [];
      const ls = Hh.line ? (P ? fitAll(lineLines, 'ax112', W * 0.88, 0, 72) : fitAll(lineLines, 'ax112', W * 0.62, 0, 64)) : 0;
      const top = ty + H * (P ? 0.05 : 0.07);
      const bottom = Hh.line ? (P ? H * 0.9 - lineLines.length * ls * 1.12 - H * 0.04 : H * 0.94 - lineLines.length * ls * 1.12 - H * 0.03) : H * (P ? 0.86 : 0.94);
      const pitch = Math.min(P ? 320 : 330, (bottom - top) / n);
      const ns = Math.min(P ? 84 : 96, pitch * 0.27), bh = pitch * 0.24, ms = Math.max(P ? 40 : 30, Math.min(P ? 46 : 42, pitch * 0.14));
      const barX = x0, barMax = P ? W * 0.6 : W * 0.36;
      const maxShare = Math.max(...Hh.rows.map((r) => r.share));
      const kick = M.reduced ? 0 : beatKick(τ, settle);
      Hh.rows.forEach((r, i) => {
        const at = A.row0 + i * B(1);
        const a = arrive(τ, at, M, 0.05);
        if (!a) return;
        const y = top + i * pitch;
        const nameY = y + ns * 0.8;
        const by = nameY + ns * 0.35;
        const grow = M.reduced ? 1 : E.outCubic(clamp((τ - at) / B(1)));
        const bw = Math.max(bh * 0.6, (r.share / maxShare) * barMax) * grow;
        const ps = bh * 1.25;
        let svg = T(x0, nameY, r.name.toUpperCase(), { cls: 'ax', size: ns, fill: INK, ls: 0.01 });
        svg += rect(barX + mis * 0.5, by + mis * 0.4, bw, bh, PAPER) + rect(barX, by, bw, bh, INK);
        svg += T(barX + bw + 22, by + bh * 0.95, r.pctLabel, { cls: 'ax', size: ps, fill: INK, ls: -0.02 });
        if (!P) svg += T(barX + bw + 22 + measure(r.pctLabel, 'ax', ps, -0.02) + 14, by + bh * 0.92, r.kind, { cls: 'monob', size: ms, fill: INK });
        if (!P) svg += T(x0, by + bh + ms * 1.45, r.stats, { cls: 'monob', size: ms, fill: INK });
        else {
          const one = `${r.kind} · ${r.stats}`, f1 = fitSize(one, 'monob', W - 96);
          if (f1 >= 40) svg += T(x0, by + bh + ms * 1.45, one, { cls: 'monob', size: Math.min(ms, f1), fill: INK });
          else svg += T(x0, by + bh + 40 * 1.45, r.kind, { cls: 'monob', size: 40, fill: INK }) + T(x0, by + bh + 40 * 2.75, r.stats, { cls: 'monob', size: Math.min(40, fitSize(r.stats, 'monob', W - 96)), fill: INK });
        }
        add('row' + i, svg, S(x0, by, a.s * (1 + 0.012 * kick * (i === 0 ? 1 : 0))), a.op);
        // this harness's stage: its share of the crew stands on the right, hopping on the beat
        if (!P) {
          const cnt = alloc[i];
          const sc = Math.min(0.62, (pitch * 0.62) / 300);
          const startIdx = alloc.slice(0, i).reduce((s, v) => s + v, 0);
          for (let k = 0; k < cnt; k++) {
            const id = CREW5[startIdx + k];
            const x = W * 0.8 + k * W * 0.05, fy = by + bh;
            const drop = M.reduced ? 0 : (1 - E.outBack(clamp((τ - at) / B(1.5)))) * 200;
            add('c-' + id, agent(id, { x, y: fy - drop, s: sc, keyline: 0, expr: idleBlink(tq, M, k + i) ? 'blink' : i === 0 ? 'happy' : 'neutral', hop: idleHop(tq, M, { from: settle, every: 2, off: (startIdx + k) * 0.5, h: 18 }), ...breath(tq, M, 0.02, 4, k) }));
          }
          add('stage' + i, rect(W * 0.77, by + bh, W * 0.2, 8, INK), '', a.op);
        }
      });
      if (P) {
        // the crew on one floor under the rows, the leader's harness written on their stage
        const fy = H * 0.995, sc = (W * 0.18) / 200;
        if (τ >= lastRow) CREW5.forEach((id, k) => add('c-' + id, agent(id, { x: W * (0.12 + k * 0.19), y: fy, s: sc, keyline: 0, expr: idleBlink(tq, M, k) ? 'blink' : 'happy', hop: idleHop(tq, M, { from: settle, every: 2, off: k * 0.5, h: 22 }) })));
      }
      if (Hh.line) {
        const a = arrive(τ, A.line, M, 0.04);
        if (a) {
          const ly0 = P ? H * 0.9 - (lineLines.length - 1) * ls * 1.12 - (P ? H * 0.11 : 0) : H * 0.94 - (lineLines.length - 1) * ls * 1.12;
          add('line', lineLines.map((l, i) => T(x0, ly0 + i * ls * 1.12, l, { cls: 'ax112', size: ls, fill: INK })).join(''), S(x0, ly0, a.s), a.op);
        }
      }
      return out(items, YEL, INK, camKick(τ, M, [[0, 4, 12]]));
    },
  };
}

// =========================================================================================== CREW
export function crewSlide(D) {
  const C = D.crew, fams = C.fams, n = fams.length;
  const A = { title: 0, rise: B(1), labels: B(3), crown: B(6) };
  // every word on this slide is the bank's (crew beat): what is measured, who the cast is, and what each one did
  const title = CREW.title, sub = CREW.line;
  const lab = (f) => (f.count > 0 ? `${CAST[f.id].name} ${f.verb} ${f.pctLabel}` : `${CAST[f.id].name} · ${f.verb} · ${CREW.never}`);
  // a verb on two lines when it has two or more words ("searched / and read"): the podium slots are narrow
  const two = (v) => { const w = v.split(' '); if (w.length < 2) return [v]; const k = Math.ceil(w.length / 2); return [w.slice(0, w.length - k).join(' ') || w[0], w.slice(w.length - k).join(' ')].filter(Boolean); };
  return {
    id: 'crew', label: 'The crew', title, summary: `${sub} ${fams.map((f) => `${lab(f)}.`).join(' ')}`,
    held: [title, sub, ...fams.map((f) => lab(f))],
    settle: () => A.crown + 0.3,
    frame(τ, L, M) {
      const { P, W, H } = L, tq = q2(τ, M), u = uOf(L);
      const { items, add } = bag();
      const pat = cellPattern(L, τ, INK, 0.05, M.reduced ? 0.05 : 0.1); add('pat', pat.dim); add('pat-hot', pat.hot);
      const mis = plate(τ, M, [0, A.crown]);
      const tl = P ? (() => { const w = title.split(' '); const h = Math.ceil(w.length / 2); return [w.slice(0, h).join(' '), w.slice(h).join(' ')].filter(Boolean); })() : [title];
      const ts = P ? fitSize(tl[0], 'ax', W * 0.7) : Math.min(120, fitSize(title, 'ax', W * 0.5));
      const x0 = P ? 48 : 64, ty = H * 0.04 + ts * 0.78;
      const tEnd = head(add, 'title', tl, { x: x0, y0: ty, size: ts, a: arrive(τ, A.title, M, 0.07), mis });
      // the line that says what the podium measures
      const subLines = P ? wrap(sub, 2) : [sub];
      const ss = P ? Math.min(46, fitAll(subLines, 'ab', W - x0 * 2)) : Math.min(38, fitSize(sub, 'ab', W * 0.62));
      const sa = arrive(τ, A.title + B(1), M, 0.05);
      const subY = tEnd + ts * 0.32 + ss;
      if (sa) add('sub', subLines.map((l, i) => T(x0, subY + i * ss * 1.2, l, { cls: 'ab', size: ss, fill: INK })).join(''), S(x0, subY, sa.s), sa.op);
      const subEnd = subY + (subLines.length - 1) * ss * 1.2;
      const maxShare = Math.max(...fams.map((f) => f.share)) || 1;
      const grow = (i) => (M.reduced ? 1 : E.outBack(clamp((τ - A.rise - i * 2 * F) / B(1.5))));
      const la = arrive(τ, A.labels, M, 0.05);
      const crownOn = τ >= A.crown;
      if (!P) {
        // podium: the leader in the middle, the rest alternating outward (a bar chart you can stand on)
        const order = []; fams.forEach((f, i) => (i % 2 ? order.push(f) : order.unshift(f)));
        const slotW = (W - 128) / n, floor = Math.max(H * 0.62, subEnd + H * 0.42), maxH = Math.min(H * 0.26, floor - subEnd - H * 0.2);
        const lsz = Math.min(40, fitAll(order.flatMap((f) => [...two(f.verb), ...(f.count > 0 ? [] : [CREW.never])]), 'ax112', slotW * 0.88));
        order.forEach((f, j) => {
          const i = fams.indexOf(f), cx = 64 + slotW * (j + 0.5), cw = slotW * 0.56;
          const h = f.count > 0 ? Math.max(18, (f.share / maxShare) * maxH) * grow(i) : 0;
          const col = CAST[f.id].color;
          if (f.count > 0) add('col' + i, rect(cx - cw / 2 + mis * 0.6, floor - h + mis * 0.4, cw, h, PINK) + rect(cx - cw / 2, floor - h, cw, h, col === INKS.yellow ? '#E6CF00' : col));
          else add('col' + i, `<rect x="${(cx - cw / 2).toFixed(1)}" y="${(floor - 60).toFixed(1)}" width="${cw.toFixed(1)}" height="60" fill="none" stroke="${INK}" stroke-width="5" stroke-dasharray="14 10"/>`);
          const sc = Math.min(0.62, (slotW * 0.62) / 200) * (f.share === maxShare ? 1.12 : 1);
          if (f.count > 0 && τ >= A.rise) {
            const isLead = i === 0;
            const hopv = isLead && crownOn ? idleHop(tq, M, { from: A.crown, every: 2, h: 26 }) : idleHop(tq, M, { from: A.labels + 1, every: 2, off: j * 0.5, h: 14 });
            const o = { x: cx, y: floor - h, s: sc, keyline: 0, expr: isLead && crownOn ? 'triumph' : idleBlink(tq, M, j * 0.7) ? 'blink' : f.share < 0.08 ? 'neutral' : 'happy', hop: hopv, ...(isLead && crownOn ? { armL: 150, armR: 150 } : {}), ...breath(tq, M, 0.02, 4, j) };
            add('c-' + f.id, agent(f.id, o));
            if (isLead && crownOn) {
              const k = M.reduced ? 1 : 1 + 0.6 * (1 - spring(τ - A.crown, { freq: 4, zeta: 0.5 }));
              const topY = floor - h - CAST[f.id].height * sc - (hopv || 0) * sc;
              add('crown', crown(cx, topY - 6, 90 * sc * 1.4), S(cx, topY, k));
            }
          }
          if (la) {
            // name, then what it did (one or two lines), then its share of the calls ("never called" at zero)
            const ly = floor + lsz * 1.5, vl = two(f.verb), vy = ly + lsz * 1.2;
            const py = vy + (vl.length - 1) * lsz * 1.05 + (f.count > 0 ? lsz * 1.95 : lsz * 1.25);
            add('lab' + i, T(cx, ly, CAST[f.id].name, { cls: 'monob', size: Math.max(30, lsz * 0.72), fill: INK, anchor: 'middle' }) +
              vl.map((v, k) => T(cx, vy + k * lsz * 1.05, v, { cls: 'ax112', size: lsz, fill: INK, anchor: 'middle' })).join('') +
              T(cx, py, f.count > 0 ? f.pctLabel : CREW.never, { cls: f.count > 0 ? 'ax' : 'ab', size: f.count > 0 ? lsz * 1.6 : lsz * 0.9, fill: INK, anchor: 'middle' }), S(cx, ly, la.s), la.op);
          }
        });
        add('floor', rect(48, floor, W - 96, 8, INK));
      } else {
        // phone: one row per family: the character on its line, a bar to the right, the verb and share above it
        const top = subEnd + ss * 0.9, rowH = Math.min(260, (H * 0.97 - top) / n);
        const lsz = Math.min(64, rowH * 0.24);
        fams.forEach((f, i) => {
          const y = top + i * rowH + rowH * 0.78, bx = W * 0.27, maxW = W * 0.46;
          const w = f.count > 0 ? Math.max(14, (f.share / maxShare) * maxW) * grow(i) : 0;
          if (f.count > 0) add('col' + i, rect(bx + mis * 0.5, y - rowH * 0.3 + mis * 0.4, w, rowH * 0.3, PINK) + rect(bx, y - rowH * 0.3, w, rowH * 0.3, CAST[f.id].color === INKS.yellow ? '#E6CF00' : CAST[f.id].color));
          else add('col' + i, `<rect x="${bx.toFixed(1)}" y="${(y - rowH * 0.3).toFixed(1)}" width="${(maxW * 0.2).toFixed(1)}" height="${(rowH * 0.3).toFixed(1)}" fill="none" stroke="${INK}" stroke-width="5" stroke-dasharray="14 10"/>`);
          const sc = Math.min(0.62, (rowH * 0.72) / 300);
          if (f.count > 0 && τ >= A.rise) {
            const isLead = i === 0;
            add('c-' + f.id, agent(f.id, { x: W * 0.12, y, s: sc, keyline: 0, expr: isLead && crownOn ? 'triumph' : 'happy', hop: idleHop(tq, M, { from: A.labels + 1, every: 2, off: i * 0.5, h: 14 }) }));
            if (isLead && crownOn) { const k = M.reduced ? 1 : 1 + 0.6 * (1 - spring(τ - A.crown, { freq: 4, zeta: 0.5 })); const topY = y - CAST[f.id].height * sc; add('crown', crown(W * 0.12, topY - 6, 100 * sc * 1.4), S(W * 0.12, topY, k)); }
          }
          if (la) {
            const ls2 = Math.min(Math.max(34, lsz * 0.68), fitSize(`${CAST[f.id].name} ${f.verb}`, 'monob', W - bx - 40));
            add('lab' + i, T(bx, y - rowH * 0.3 - lsz * 0.35, `${CAST[f.id].name} ${f.verb}`, { cls: 'monob', size: ls2, fill: INK }) +
              (f.count > 0 ? T(bx + w + 16, y - rowH * 0.04, f.pctLabel, { cls: 'ax', size: lsz, fill: INK }) : T(bx + maxW * 0.2 + 16, y - rowH * 0.08, CREW.never, { cls: 'ab', size: Math.max(40, lsz * 0.62), fill: INK })), S(bx, y, la.s), la.op);
          }
        });
      }
      return out(items, PAPER, INK, camKick(τ, M, [[0, 4, 12], [A.crown, 3, 12]]));
    },
  };
}

// =========================================================================================== ORCHESTRA
export function orchestraSlide(D) {
  const O = D.orchestra;
  const A = { n: 0, peak: B(3), row: B(3) };
  const N = Math.min(12, O.peak);
  const settle = A.row + N * B(0.5) + 0.3;
  return {
    id: 'orchestra', label: 'The orchestra', title: O.line1, summary: O.line2, held: [O.line1, O.line2],
    settle: () => settle,
    frame(τ, L, M) {
      const { P, W, H } = L, tq = q2(τ, M), u = uOf(L);
      const { items, add } = bag();
      const pat = cellPattern(L, τ, PAPER, 0.05, M.reduced ? 0.05 : 0.14); add('pat', pat.dim); add('pat-hot', pat.hot);
      const mis = plate(τ, M, [0, A.peak]);
      const kick = M.reduced ? 0 : beatKick(τ, 0);
      // ---- 1,397 (hero numeral) + "subagents."
      const x0 = P ? 48 : 64;
      const nsz = P ? Math.min(H * 0.2, (W * 0.86) / (numeral(O.spawns, 0, 0, 100).width / 100)) : Math.min(H * 0.32, (W * 0.5) / (numeral(O.spawns, 0, 0, 100).width / 100));
      const base = H * 0.05 + nsz * 0.74;
      const a1 = arrive(τ, A.n, M, 0.08);
      if (a1) {
        const g = numeral(O.spawns, x0, base, nsz, { fill: PAPER });
        add('n-p', numeral(O.spawns, x0 + mis, base + mis * 0.6, nsz, { fill: PINK }).svg, S(x0, base, a1.s), a1.op);
        add('n', g.svg, S(x0, base, a1.s), a1.op);
        const ss = P ? fitSize('subagents.', 'ax112', W * 0.6) : Math.min(110, fitSize('subagents.', 'ax112', W * 0.9 - (x0 + g.width + 40)));
        const sx = P ? x0 : x0 + g.width + 40, sy = P ? base + ss * 1.3 : base;
        add('sub', T(sx, sy, 'subagents.', { cls: 'ax112', size: ss, fill: PAPER }), S(sx, sy, a1.s), a1.op);
      }
      const ps = P ? fitSize(O.line2, 'ax', W * 0.7) : Math.min(170, fitSize(O.line2, 'ax', W * 0.42));
      const py = P ? base + nsz * 0.42 + ps * 1.15 : base + ps * 1.25;
      const a2 = arrive(τ, A.peak, M, 0.1);
      if (a2) { add('peak-p', T(x0 + mis, py + mis * 0.5, O.line2, { cls: 'ax', size: ps, fill: PINK, ls: -0.02 }), S(x0, py, a2.s), a2.op); add('peak', T(x0, py, O.line2, { cls: 'ax', size: ps, fill: YEL, ls: -0.02 }), S(x0, py, a2.s), a2.op); }
      // ---- FORK conducts (baton, bow tie); the row of N agents pops in on 8ths and plays on the beat
      const floor = H * 0.97;
      const fs = P ? (W * 0.3) / 152 : (H * 0.38) / 262;
      const beatN = Math.floor(Math.max(0, τ) / B(1));
      const swing = M.reduced ? 0 : Math.sin((τ / B(1)) * Math.PI) * 40;
      const fx = P ? W * 0.2 : W * 0.12;
      add('fork', agent('fork', { x: fx, y: floor, s: fs, acc: ['baton', 'bowtie'], flip: true, turn: 0.4, armR: 150 + swing, armL: 40 - swing * 0.4, expr: τ >= A.peak ? 'determined' : 'smug', keyline: 0, ...breath(tq, M, 0.015, 4) }));
      const cols = P ? Math.min(N, 4) : N, rows = Math.ceil(N / cols);
      const x1 = P ? W * 0.38 : W * 0.26, x2 = W - (P ? 40 : 64), y1 = P ? floor - rows * 200 * u : floor;
      const cell = (x2 - x1) / cols;
      const ms = Math.min(0.62, (cell * 0.8) / 200) * (P ? 1 : 1);
      const rowH = 300 * ms * 0.95;
      for (let i = 0; i < N; i++) {
        const at = A.row + i * B(0.5);
        if (τ < at && !(M.reduced && τ >= A.row)) continue;
        const id = CREW5[i % 4 === 3 ? 3 : i % 4];
        const r = Math.floor(i / cols), c = i % cols;
        const x = x1 + cell * (c + 0.5), y = (P ? floor - (rows - 1 - r) * rowH : floor);
        const pop = M.reduced ? 1 : 1 + 0.3 * (1 - spring(τ - at, { freq: 4, zeta: 0.5 }));
        const on = (beatN + i) % 2 === 0;
        add('m' + i, agent(id, { x, y, s: ms * pop, keyline: 0, expr: on ? 'happy' : 'neutral', armL: on ? 150 : 30, armR: on ? 30 : 150, hop: idleHop(tq, M, { from: settle, every: 2, off: i % 2, h: 16 }) }));
      }
      return out(items, VIOLET, PAPER, camKick(τ, M, [[0, 5, 12], [A.peak, 4, 12]]));
    },
  };
}

// =========================================================================================== PILOT (+ leash)
export function pilotSlide(D) {
  const Pp = D.pilot;
  const A = { l1: 0, leash: B(4) };
  const settle = (Pp.leash ? A.leash : B(2)) + 0.3;
  return {
    id: 'pilot', label: 'Who flew', title: Pp.line1, summary: `${Pp.line2}${Pp.leash ? ' ' + Pp.leash : ''}`, held: [Pp.line1, Pp.line2, Pp.leash || ''],
    settle: () => settle,
    frame(τ, L, M) {
      const { P, W, H } = L, tq = q2(τ, M), u = uOf(L);
      const { items, add } = bag();
      const pat = cellPattern(L, τ, INK, 0.05, M.reduced ? 0.05 : 0.1); add('pat', pat.dim); add('pat-hot', pat.hot);
      const mis = plate(τ, M, [0]);
      const x0 = P ? 48 : 64;
      const l1 = P ? wrap(Pp.line1, 2) : [Pp.line1];
      const s1 = P ? fitAll(l1, 'ax', W * 0.86) : Math.min(120, fitSize(Pp.line1, 'ax', W * 0.86));
      const y1 = H * 0.05 + s1 * 0.78;
      const a = arrive(τ, A.l1, M, 0.06);
      const yEnd = head(add, 'l1', l1, { x: x0, y0: y1, size: s1, a, mis, plateFill: PAPER });
      const s2 = s1 * 0.9, y2 = yEnd + s2 * 1.35;
      // "You took 8%." in paper, the cursor block after it
      if (a) {
        const w2 = measure(Pp.line2, 'ax', s2, -0.02);
        add('l2', T(x0, y2, Pp.line2, { cls: 'ax', size: s2, fill: PAPER, ls: -0.02 }), S(x0, y2, a.s), a.op);
        const on = M.reduced || Math.floor(Math.max(0, τ) / B(1)) % 2 === 0;
        add('cur', rect(x0 + w2 + s2 * 0.14, y2 - s2 * 0.74, s2 * 0.42, s2 * 0.74, PINK), '', on ? a.op : 0);
      }
      // ---- 100 turns as a 25×4 strip (landscape) / 10×10 (phone): agents' turns in ink, yours in paper
      const cols = P ? 20 : 25, rows = P ? 5 : 4;
      const gx = x0, gw = P ? W - 96 : W - 128, gy = P ? H * 0.47 : H * 0.46, cw = gw / cols, ch = P ? cw : Math.min(cw * 0.9, H * 0.26 / rows);
      const lit = M.reduced ? 100 : Math.round(100 * E.outCubic(clamp(Math.floor(Math.max(0, τ) / B(0.25)) * B(0.25) / B(3))));
      let ag = '', yo = '', dim = '';
      for (let i = 0; i < 100; i++) {
        const r = Math.floor(i / cols), c = i % cols;
        const d = cellPath(gx + c * cw, gy + r * ch, cw * 0.8, ch * 0.8);
        if (i >= lit) dim += d; else if (i < Pp.agent) ag += d; else yo += d;
      }
      add('cells', `<path d="${dim}" fill="${INK}" opacity="0.12"/><path d="${ag}" fill="${INK}"/><path d="${yo}" fill="${PAPER}"/>`);
      // the crew rides on the strip; the user is the cursor at its end
      const gBottom = gy + rows * ch;
      const sc = P ? (W * 0.13) / 200 : (H * 0.17) / 300;
      ['grep', 'bash', 'patch', 'todo', 'fork'].forEach((id, k) => {
        if (τ < B(1) + k * F * 2 && !M.reduced) return;
        add('c-' + id, agent(id, { x: gx + gw * (0.08 + k * 0.17) * (P ? 1 : 1), y: gy - 6, s: sc, keyline: 0, expr: idleBlink(tq, M, k) ? 'blink' : 'happy', hop: idleHop(tq, M, { from: 1, every: 2, off: k * 0.4, h: 16 }) }));
      });
      if (Pp.leash) {
        const la = arrive(τ, A.leash, M, 0.04);
        if (la) {
          const ll = P ? wrap(Pp.leash, 3) : wrap(Pp.leash, Pp.leash.length > 44 ? 2 : 1);
          const s3 = P ? fitAll(ll, 'ax112', W * 0.88, 0, 70) : Math.min(64, fitAll(ll, 'ax112', W * 0.62));
          const ly = gBottom + s3 * 1.6;
          add('leash', ll.map((l, i) => T(x0, ly + i * s3 * 1.12, l, { cls: 'ax112', size: s3, fill: INK })).join(''), S(x0, ly, la.s), la.op);
        }
      }
      // the user, big: a cursor that stands to one side of the strip and blinks on the beat
      if (false) {
        const cx = W * 0.8, ch2 = H * 0.36, cwid = ch2 * 0.5, cy = gBottom;
        const on = M.reduced || Math.floor(Math.max(0, τ) / B(1)) % 2 === 0;
        add('bigcur', rect(cx + mis * 0.6, cy - ch2 + mis * 0.4, cwid, ch2, PAPER) + rect(cx, cy - ch2, cwid, ch2, PINK), '', on ? 1 : 0.35);
      }
      return out(items, ORANGE, INK, camKick(τ, M, [[0, 4, 12]]));
    },
  };
}

// =========================================================================================== BOUNCE
export function bounceSlide(D) {
  const Bb = D.bounce;
  const A = { n: 0, back: B(3) };
  const settle = A.back + B(3) + 0.3;
  const N = Math.min(1600, Bb.errors);
  const stay = Math.round(N * (1 - Bb.rate));
  // which cells stay red: a fixed, seeded scatter (the share is exact, the positions are decoration)
  let seed = 0x9e3779b9; const rnd = () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const order = [...Array(N).keys()].map((i) => [rnd(), i]).sort((a, b) => a[0] - b[0]).map((x) => x[1]);
  const red = new Set(order.slice(0, stay));
  return {
    id: 'bounce', label: 'Bounce back', title: Bb.line1, summary: `${Bb.line2}${Bb.nemesis ? ' ' + Bb.nemesis : ''}`, held: [Bb.line1, Bb.line2, Bb.nemesis || ''],
    settle: () => settle,
    frame(τ, L, M) {
      const { P, W, H } = L, tq = q2(τ, M), u = uOf(L);
      const { items, add } = bag();
      const mis = plate(τ, M, [0, A.back]);
      const x0 = P ? 48 : 64;
      const s1 = P ? fitSize(Bb.line1, 'ax', W * 0.86) : Math.min(130, fitSize(Bb.line1, 'ax', W * 0.5));
      const y1 = H * 0.05 + s1 * 0.78;
      head(add, 'l1', [Bb.line1], { x: x0, y0: y1, size: s1, a: arrive(τ, A.n, M, 0.08), mis, fill: PAPER, plateFill: INK });
      const a2 = arrive(τ, A.back, M, 0.05);
      const l2 = P ? wrap(Bb.line2, 2) : wrap(Bb.line2, 2);
      const s2 = P ? fitAll(l2, 'ax', W * 0.86) : Math.min(96, fitAll(l2, 'ax', W * 0.46));
      const y2 = y1 + s1 * 0.5 + s2 * 1.3;
      if (a2) {
        add('l2', l2.map((l, i) => T(x0, y2 + i * s2 * 1.06, l, { cls: 'ax', size: s2, fill: YEL, ls: -0.02 })).join(''), S(x0, y2, a2.s), a2.op);
        if (Bb.nemesis) {
          const nl = P ? wrap(Bb.nemesis, 2) : wrap(Bb.nemesis, 2);
          const s3 = P ? fitAll(nl, 'monob', W * 0.88, 0, 46) : Math.min(40, fitAll(nl, 'monob', W * 0.46));
          const y3 = y2 + (l2.length - 1) * s2 * 1.06 + s3 * 2.2;
          add('nem', nl.map((l, i) => T(x0, y3 + i * s3 * 1.4, l, { cls: 'monob', size: s3, fill: PAPER })).join(''), S(x0, y3, a2.s), a2.op);
        }
      }
      // ---- every error a cell: red at first; from the beat on "shaken off", 93% flip to paper on 16ths
      const side = Math.ceil(Math.sqrt(N * (P ? 1.25 : 0.8)));
      const cols = P ? Math.ceil(N / Math.ceil(Math.sqrt(N / 1.25))) : side, rowsN = Math.ceil(N / cols);
      const gw = P ? W - 96 : W * 0.38, gx = P ? 48 : W * 0.58, gy = P ? H * 0.5 : H * 0.1;
      const cw = Math.min(gw / cols, (P ? H * 0.32 : H * 0.62) / rowsN);
      const sweep = M.reduced ? (τ >= A.back ? 1 : 0) : clamp(Math.floor(Math.max(0, τ - A.back) / B(0.25)) * B(0.25) / B(2));
      const flipped = Math.round(N * sweep);
      let rd = '', ok = '';
      for (let i = 0, k = 0; i < N; i++) {
        const r = Math.floor(i / cols), c = i % cols;
        const d = cellPath(gx + c * cw, gy + r * cw, cw * 0.74, cw * 0.74);
        if (red.has(i)) rd += d; else { if (k < flipped) ok += d; else rd += d; k++; }
      }
      const pulse = M.reduced ? 1 : 0.85 + 0.15 * beatKick(τ, 0);
      add('cells', `<path d="${ok}" fill="${PAPER}"/><path d="${rd}" fill="${RED}" opacity="${pulse.toFixed(3)}"/>`);
      // ---- BASH faceplants on the hit and gets back up on the beat
      const bs = P ? (W * 0.42) / 206 : (H * 0.36) / 190;
      const bx = P ? W * 0.62 : W * 0.3, by = H * 0.985;
      let o;
      if (τ < A.back) o = { ...pose('land'), lean: 80, sx: 1.15, sy: 0.7, expr: 'error', armL: 160, armR: 170, hop: 0 };
      else if (τ < A.back + B(1)) o = { ...pose('crouch'), expr: 'determined', lean: 20 };
      else if (τ < A.back + B(2)) o = { ...pose('air'), hop: M.reduced ? 0 : 60 };
      else o = { expr: idleBlink(tq, M, 0.4) ? 'blink' : 'triumph', armL: 150, armR: 150, hop: idleHop(tq, M, { from: A.back + B(3), every: 2, h: 20 }), ...breath(tq, M, 0.02, 4) };
      if (M.reduced) o = τ < A.back ? { ...pose('land'), lean: 80, sx: 1.15, sy: 0.7, expr: 'error' } : { expr: 'triumph', armL: 150, armR: 150 };
      add('bash', agent('bash', { x: bx, y: by, s: bs, keyline: 0, cu: true, ...o }));
      return out(items, GREEN, PAPER, camKick(τ, M, [[0, 6, 12], [A.back, 4, 12]]));
    },
  };
}

// =========================================================================================== MAIN EVENT ("We didn't look.")
export function mainEventSlide(D) {
  // with word counts on, "We didn't look." would no longer be true: the punchline comes from the content bank
  // (content-main-event: "We only counted."), or is cut back to "We don't know." when that beat isn't eligible
  const content = D.act?.on;
  const bankA = D.act?.punchline?.replace(/'/g, '’');
  const Me = { ...D.mainevent, ...(content ? { a: bankA || 'We don’t know.' } : {}) };
  const A = { d: 0, q: B(4) };
  const settle = A.q + 0.3;
  return {
    id: 'mainevent', label: 'The main event', title: `${Me.date} ${Me.facts}`, summary: `${Me.q} ${Me.a}`, held: [Me.date, Me.facts, Me.q, Me.a],
    settle: () => settle,
    frame(τ, L, M) {
      const { P, W, H } = L, tq = q2(τ, M), u = uOf(L);
      const { items, add } = bag();
      const pat = cellPattern(L, τ, PAPER, 0.04, M.reduced ? 0.04 : 0.08); add('pat', pat.dim); add('pat-hot', pat.hot);
      const mis = plate(τ, M, [0]);
      const x0 = P ? 48 : 64;
      const ds = P ? fitSize(Me.date, 'ax', W * 0.6) : Math.min(200, fitSize(Me.date, 'ax', W * 0.4));
      const y1 = H * 0.04 + ds * 0.78;
      const a1 = arrive(τ, A.d, M, 0.08);
      head(add, 'date', [Me.date], { x: x0, y0: y1, size: ds, a: a1, mis, fill: PAPER, plateFill: PINK });
      const fl = Me.facts.split(/(?<=\.) /);
      const fs = P ? fitAll(fl, 'ax112', W * 0.86, 0, 90) : Math.min(76, fitAll(fl, 'ax112', W * 0.48));
      const y2 = y1 + fs * 1.6;
      if (a1) add('facts', fl.map((l, i) => T(x0, y2 + i * fs * 1.1, l, { cls: 'ax112', size: fs, fill: PAPER })).join(''), S(x0, y2, a1.s), a1.op);
      const a2 = arrive(τ, A.q, M, 0.05);
      const qs = P ? fitAll([Me.q, Me.a], 'ax', W * 0.86) : Math.min(80, fitAll([Me.q, Me.a], 'ax', W * 0.48));
      const y3 = P ? y2 + (fl.length - 1) * fs * 1.1 + qs * 2.0 : Math.max(y2 + (fl.length - 1) * fs * 1.1 + qs * 2.2, H * 0.74);
      if (a2) add('qa', T(x0, y3, Me.q, { cls: 'ax', size: qs, fill: PAPER }) + T(x0, y3 + qs * 1.15, Me.a, { cls: 'ax', size: qs, fill: YEL }), S(x0, y3, a2.s), a2.op);
      // ---- the closed door: a sliver of light under it pulses on the beat; the crew peeks
      const dw = P ? W * 0.44 : W * 0.2, dh = P ? H * 0.36 : H * 0.74;
      const dx = P ? W * 0.32 - dw / 2 : W * 0.6, dy = H * 0.97 - dh;
      const glow = M.reduced ? 0.8 : 0.55 + 0.45 * beatKick(τ, 0);
      let door = rect(dx - 16, dy - 16, dw + 32, dh + 16, INK) + rect(dx - 10, dy - 10, dw + 20, dh + 10, '#2A2A33');
      door += rect(dx, dy, dw, dh, PAPER) + rect(dx + dw * 0.12, dy + dh * 0.08, dw * 0.76, dh * 0.36, '#E4DFD3') + rect(dx + dw * 0.12, dy + dh * 0.52, dw * 0.76, dh * 0.38, '#E4DFD3');
      door += `<circle cx="${(dx + dw * 0.84).toFixed(1)}" cy="${(dy + dh * 0.5).toFixed(1)}" r="${(dw * 0.045).toFixed(1)}" fill="${INK}"/>`;
      add('door', door);
      add('light', rect(dx, dy + dh - 2, dw, 10, YEL), '', glow);
      // a "do not disturb" redaction bar instead of a label: nothing to read, on purpose
      add('redact', rect(dx + dw * 0.2, dy + dh * 0.22, dw * 0.6, dh * 0.04, INK) + rect(dx + dw * 0.2, dy + dh * 0.29, dw * 0.42, dh * 0.04, INK));
      const peek = (k) => (M.reduced ? 1 : E.outCubic(clamp((τ - B(1) - k * B(1)) / B(1))));
      const sc = P ? (W * 0.16) / 200 : (H * 0.2) / 300;
      const sway = M.reduced ? 0 : Math.sin(τ * Math.PI * 1.5) * 6;
      add('grep', agent('grep', { x: dx + dw + 30 + 60 * (1 - peek(0)), y: dy + dh * 0.62, s: sc * 1.1, turn: 1, flip: true, lean: -18 + sway, expr: 'squint', look: -1, crestRot: -20, keyline: 0 }), '', peek(0));
      add('patch', agent('patch', { x: dx + dw + (P ? 210 : 190) * u + 60 * (1 - peek(1)), y: H * 0.97, s: sc * 1.1, lean: -12, flip: true, expr: idleBlink(tq, M, 0.7) ? 'blink' : 'wide', look: -1, keyline: 0 }), '', peek(1));
      add('bash', agent('bash', { x: dx + dw + (P ? 360 : 330) * u + 60 * (1 - peek(2)), y: H * 0.97, s: sc, lean: -8, flip: true, expr: 'thinking', look: -1, t: Math.max(0, Math.floor(τ * 6)), keyline: 0, hop: idleHop(tq, M, { from: settle, every: 4, h: 14 }) }), '', peek(2));
      return out(items, INK, PAPER, camKick(τ, M, [[0, 4, 12]]));
    },
  };
}

// =========================================================================================== NIGHT SHIFT
export function nightShiftSlide(D) {
  const Ns = D.nightshift;
  const A = { n: 0, joke: B(4) };
  const settle = A.joke + 0.3;
  return {
    id: 'nightshift', label: 'The night shift', title: `${Ns.hours} ${Ns.rest}`, summary: Ns.joke, held: [Ns.hours, Ns.rest, Ns.joke],
    settle: () => settle,
    frame(τ, L, M) {
      const { P, W, H } = L, tq = q2(τ, M), u = uOf(L);
      const { items, add } = bag();
      const mis = plate(τ, M, [0]);
      const x0 = P ? 48 : 64;
      const hs = P ? fitSize(Ns.hours, 'ax', W * 0.86) : Math.min(190, fitSize(Ns.hours, 'ax', W * 0.6));
      const y1 = H * 0.04 + hs * 0.78;
      const a1 = arrive(τ, A.n, M, 0.08);
      head(add, 'hours', [Ns.hours], { x: x0, y0: y1, size: hs, a: a1, mis, fill: YEL, plateFill: PINK });
      const rl = P ? wrap(Ns.rest, 3) : wrap(Ns.rest, 2);
      const rs = P ? fitAll(rl, 'ax112', W * 0.86, 0, 80) : Math.min(72, fitAll(rl, 'ax112', W * 0.56));
      const y2 = y1 + rs * 1.7;
      if (a1) add('rest', rl.map((l, i) => T(x0, y2 + i * rs * 1.1, l, { cls: 'ax112', size: rs, fill: PAPER })).join(''), S(x0, y2, a1.s), a1.op);
      const a2 = arrive(τ, A.joke, M, 0.05);
      const jl = P ? wrap(Ns.joke, 2) : wrap(Ns.joke, 2);
      const js = P ? fitAll(jl, 'ax', W * 0.86, 0, 90) : Math.min(84, fitAll(jl, 'ax', W * 0.5));
      const y3 = P ? y2 + (rl.length - 1) * rs * 1.1 + js * 1.9 : H * 0.8;
      if (a2) add('joke', jl.map((l, i) => T(x0, y3 + i * js * 1.08, l, { cls: 'ax', size: js, fill: PAPER })).join(''), S(x0, y3, a2.s), a2.op);
      // ---- the lamp's halftone pool, the crew at work in it, the user's cursor asleep on its side with Zs on the beat
      const cxp = P ? W * 0.6 : W * 0.76, cyp = H * 0.9, rx = P ? W * 0.36 : W * 0.2, ry = P ? H * 0.08 : H * 0.12, stepD = 30;
      let dots = '';
      for (let yy = cyp - ry; yy <= cyp + ry; yy += stepD * 0.6) for (let xx = cxp - rx; xx <= cxp + rx; xx += stepD) { const q = ((xx - cxp) / rx) ** 2 + ((yy - cyp) / ry) ** 2; if (q > 1) continue; const r = (1 - q) * stepD * 0.24; if (r > 0.8) dots += `M${(xx + r).toFixed(1)} ${yy.toFixed(1)}a${r.toFixed(1)} ${r.toFixed(1)} 0 1 0 ${(-2 * r).toFixed(1)} 0a${r.toFixed(1)} ${r.toFixed(1)} 0 1 0 ${(2 * r).toFixed(1)} 0`; }
      add('pool', `<path d="${dots}" fill="${YEL}"/>`);
      const sc = P ? (W * 0.15) / 200 : (H * 0.2) / 300;
      ['bash', 'patch', 'todo'].forEach((id, k) => {
        const work = M.reduced ? 0 : Math.floor(τ / B(1) + k) % 2;
        add('c-' + id, agent(id, { x: cxp + (k - 1) * rx * 0.55, y: cyp + ry * 0.2, s: sc, keyline: 0, expr: 'determined', armL: work ? 120 : 60, armR: work ? 60 : 120, t: Math.max(0, Math.floor(τ * 6)), hop: idleHop(tq, M, { from: 0, every: 1, off: k * 0.33, h: 10 }) }));
      });
      const cux = P ? W * 0.16 : W * 0.52, cuy = H * 0.94, cl = P ? 150 * u : 170 * u;
      add('sleeper', rect(cux - cl / 2, cuy - cl * 0.46, cl, cl * 0.46, '#B23A7C'));
      for (let k = 0; k < 3; k++) {
        const ph = ((Math.max(0, τ) / B(2)) + k / 3) % 1;
        const zs = (34 + 18 * k) * u;
        add('z' + k, zee(cux + cl * 0.3 + ph * 60 * u + k * 30 * u, cuy - cl * 0.7 - ph * 160 * u - k * 40 * u, zs, PAPER), '', M.reduced ? 0.8 : 1 - ph);
      }
      return out(items, NIGHT, PAPER, camKick(τ, M, [[0, 4, 12]]));
    },
  };
}

// =========================================================================================== IDENTITY (the reveal)
export function identitySlide(D) {
  const I = D.identity;
  // the cycle: names change on 8ths, slow to quarters, nearly land on the runner-up, then the reveal on the downbeat
  const steps = [];
  { let t = 0; const names = I.cycle.length ? I.cycle : ['…']; names.forEach((nm, i) => { steps.push([t, nm]); t += i < names.length - 3 ? B(0.5) : B(1); }); if (I.runner) t += B(2); steps.push([t, null]); /* the near-miss holds two beats */ }
  const landAt = steps[steps.length - 1][0];
  const A = { land: landAt, tag: landAt + B(4) };
  const settle = A.tag + 0.3;
  const shownName = I.provisional ? I.name : I.name;
  return {
    id: 'identity', label: 'Your type', title: I.title, summary: `${I.tagline}${I.evidence ? ' ' + I.evidence : ''}`, held: [I.title, I.tagline, I.evidence || ''],
    settle: () => settle,
    cues: () => [{ name: 'identity', at: A.land }],
    frame(τ, L, M) {
      const { P, W, H } = L, tq = q2(τ, M), u = uOf(L);
      const { items, add } = bag();
      const landed = τ >= A.land;
      const pat = cellPattern(L, τ, INK, 0.05, M.reduced ? 0.05 : landed ? 0.14 : 0.08); add('pat', pat.dim); add('pat-hot', pat.hot);
      const mis = plate(τ, M, [A.land]);
      const x0 = P ? 48 : 64;
      const nameW = P ? W * 0.86 : W * 0.56;
      const all = [...I.cycle, shownName];
      const nsz = Math.min(P ? 210 : 190, fitAll(all, 'ax', nameW));
      const lsz = Math.min(P ? 240 : 250, fitSize(shownName, 'ax', nameW));
      const cy = P ? H * 0.12 + nsz : H * 0.2 + nsz;
      const chs = P ? 64 : 60;
      if (!landed) {
        if (!M.reduced) {
          const cur = [...steps].reverse().find(([t]) => τ >= t);
          const nm = cur ? cur[1] : I.cycle[0];
          const near = I.runner && nm === I.runner;
          const wob = near ? Math.sin((τ - cur[0]) * 40) * 6 * Math.exp(-(τ - cur[0]) * 3) : 0;
          if (nm) add('cycle', T(x0, cy, nm, { cls: 'ax', size: nsz, fill: near ? PAPER : INK, ls: -0.02 }), `translate(${wob.toFixed(1)} 0)`, near ? 1 : 0.55);
          add('chrono', T(x0, cy - lsz * 0.86, 'You are…', { cls: 'ax112', size: chs, fill: INK }));
        }
      } else {
        const k = M.reduced ? 1 : landOver(τ, A.land, 0.12);
        const op = M.reduced ? clamp((τ - A.land) / 0.3) : 1;
        if (I.chrono) add('chrono', T(x0, cy - lsz * 0.86, I.chrono, { cls: 'ax112', size: chs, fill: INK }), S(x0, cy, k), op);
        else add('chrono', T(x0, cy - lsz * 0.86, 'Provisional', { cls: 'ax112', size: chs, fill: INK }), S(x0, cy, k), op);
        add('name-p', T(x0 + mis, cy + mis * 0.5, shownName, { cls: 'ax', size: lsz, fill: YEL, ls: -0.02 }), S(x0, cy, k), op);
        add('name', T(x0, cy, shownName, { cls: 'ax', size: lsz, fill: INK, ls: -0.02 }), S(x0, cy, k), op);
      }
      const a2 = arrive(τ, A.tag, M, 0.05);
      if (a2) {
        const tl = P ? wrap(I.tagline, 2) : wrap(I.tagline, I.tagline.length > 34 ? 2 : 1);
        const ts = P ? fitAll(tl, 'ax112', W * 0.86, 0, 90) : Math.min(76, fitAll(tl, 'ax112', W * 0.52));
        const ty = cy + Math.max(nsz, lsz) * 0.45 + ts * 1.3;
        let svg = tl.map((l, i) => T(x0, ty + i * ts * 1.12, l, { cls: 'ax112', size: ts, fill: INK })).join('');
        if (I.evidence) {
          const split = I.evidence.includes(' · ') ? I.evidence.split(' · ').map((x, i, a) => (i < a.length - 1 ? x + ' ·' : x)) : wrap(I.evidence, 2);
          const el = (P && I.evidence.length > 26) || (!P && fitSize(I.evidence, 'monob', W * 0.52) < 32) ? split : [I.evidence];
          const es = P ? fitAll(el, 'monob', W * 0.86, 0, 46) : Math.min(40, fitAll(el, 'monob', W * 0.52));
          const ey = ty + (tl.length - 1) * ts * 1.12 + es * 2.2;
          svg += el.map((l, i) => T(x0, ey + i * es * 1.4, l, { cls: 'monob', size: es, fill: INK })).join('');
        }
        add('tag', svg, S(x0, ty, a2.s), a2.op);
      }
      // ---- the collectible: the lead character in the chronotype colourway, bow tie (and FORK's baton)
      if (landed || M.reduced) {
        const id = I.lead, cw = I.chrono ? CHRONO[I.chrono] : null;
        const sc = P ? (H * 0.3) / CAST[id].height : (H * 0.66) / CAST[id].height;
        const fx = P ? W * 0.62 : W * 0.78, fy = H * 0.985;
        const pop = M.reduced ? 1 : 1 + 0.25 * (1 - spring(Math.max(0, τ - A.land), { freq: 3.2, zeta: 0.45 }));
        const swing = M.reduced ? 0 : Math.sin((τ / B(1)) * Math.PI) * 30;
        const acc = id === 'fork' ? ['baton', 'bowtie'] : I.provisional ? ['shoshinsha', 'bowtie'] : ['bowtie'];
        add('lead', agent(id, { x: fx, y: fy, s: sc * pop, acc, colorway: cw || undefined, cu: true, flip: true, turn: 0.2, armR: id === 'fork' ? 150 + swing : 150, armL: id === 'fork' ? 30 : 150, expr: idleBlink(tq, M, 0.5, 2.9) ? 'blink' : 'smug', keyline: 0, ...breath(tq, M, 0.015, 8) }));
      }
      return out(items, PINK, INK, camKick(τ, M, [[A.land, 10, 10]]));
    },
  };
}

// =========================================================================================== SHARE (9:16 card, Save image, Replay)
/** the card as a display list in 1080×1920 card units: shapes (SVG, no text) + texts (drawn as SVG text in the film, fillText in the PNG) */
/** the card's colourways ("Customize card"); every one keeps ink-on-colour contrast for the title and solid tiles for the stats */
export const CARD_THEME = {
  pink: { bg: PINK, ink: INK, plate: YEL, ribbon: INK, ribbonText: YEL, tile: INK, tileText: PAPER, label: PINK, shadow: YEL, rays: PAPER, halo: YEL, ped: INK, pedText: YEL },
  yellow: { bg: YEL, ink: INK, plate: PINK, ribbon: INK, ribbonText: YEL, tile: INK, tileText: PAPER, label: YEL, shadow: PINK, rays: PAPER, halo: PINK, ped: INK, pedText: YEL },
  blue: { bg: INKS.blue, ink: PAPER, plate: INK, ribbon: YEL, ribbonText: INK, tile: PAPER, tileText: INK, label: INKS.blue, shadow: INK, rays: PAPER, halo: YEL, ped: INK, pedText: YEL },
  night: { bg: DARK, ink: PAPER, plate: PINK, ribbon: PINK, ribbonText: INK, tile: NIGHT, tileText: PAPER, label: YEL, shadow: PINK, rays: INKS.violet, halo: YEL, ped: PINK, pedText: INK },
};
export function cardLayout(D) {
  const I = D.identity, S_ = D.share, W = 1080, H = 1920, M = 84, CW = W - 2 * M, CX = W / 2;
  const C = CARD_THEME[D.card?.theme] || CARD_THEME.pink;
  const shapes = [], texts = [];
  const t = (x, y, str, o) => texts.push({ x, y, str, ...o });
  const rr = (x, y, w, h, r, fill, more = '') => `<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${w.toFixed(1)}" height="${h.toFixed(1)}" rx="${r}" fill="${fill}"${more}/>`;
  // ---- ground: the plate, a faint cell pattern, and a certificate frame
  shapes.push(rect(0, 0, W, H, C.bg));
  let cells = '';
  for (let j = 0; j < 22; j++) for (let i = 0; i < 12; i++) if ((i * 7 + j * 3) % 5 === 0) cells += cellPath(40 + i * 86, 40 + j * 86, 14, 26);
  shapes.push(`<path d="${cells}" fill="${C.ink}" opacity="0.06"/>`);
  shapes.push(rr(30, 30, W - 60, H - 60, 40, 'none', ` stroke="${C.ink}" stroke-width="6"`));
  const behind = shapes.length; // the sunburst is inserted here, under the title and the tiles
  // ---- header: wordmark, and the name or handle the user typed (else the year)
  t(M, 128, 'COAUTHORED', { cls: 'monob', size: 40, fill: C.ink });
  const who = D.card?.handle || '';
  t(W - M, 128, who || D.yearStr, { cls: 'monob', size: who ? Math.min(40, fitSize(who, 'monob', CW * 0.5)) : 40, fill: C.ink, anchor: 'end' });
  // ---- the award ribbon
  const kick = `YOUR ${D.yearStr} TITLE`, ks = 32, kw = measure(kick, 'monob', ks) + 72;
  shapes.push(rr(CX - kw / 2, 182, kw, 66, 33, C.ribbon));
  t(CX, 182 + 45, kick, { cls: 'monob', size: ks, fill: C.ribbonText, anchor: 'middle' });
  // ---- the title: chronotype, name (one or two lines, on a misregistered plate), tagline
  let y = 300;
  if (I.chrono || I.provisional) {
    const c = I.chrono || 'Provisional', cs = Math.min(64, fitSize(c, 'ax112', CW));
    y += cs; t(CX, y, c, { cls: 'ax112', size: cs, fill: C.ink, anchor: 'middle' });
  }
  let nl = [I.name], ns = Math.min(168, fitSize(I.name, 'ax', CW, -0.02));
  if (ns < 118 && I.name.includes(' ')) { nl = wrap(I.name, 2); ns = Math.min(150, fitAll(nl, 'ax', CW, -0.02)); }
  y += 18;
  nl.forEach((l) => {
    y += ns * 0.92;
    t(CX + 8, y + 8, l, { cls: 'ax', size: ns, fill: C.plate, ls: -0.02, anchor: 'middle' });
    t(CX, y, l, { cls: 'ax', size: ns, fill: C.ink, ls: -0.02, anchor: 'middle' });
  });
  const tl = wrap(I.tagline, I.tagline.length > 26 ? 2 : 1), ts = Math.min(46, fitAll(tl, 'ax112', CW));
  y += Math.max(26, ns * 0.22); // room for the name's descenders and its plate
  tl.forEach((l) => { y += ts * 1.22; t(CX, y, l, { cls: 'ax112', size: ts, fill: C.ink, anchor: 'middle' }); });
  const heroTop = y + 40;
  // ---- the stats: tiles, two to a row, a lone last tile spans the row; value big, label under it, never overlapping
  // the user's picks from "Customize card" (never private phrases, never the safety counts), else the default stats
  const all = (D.card?.stats || [...S_.stats, ...(D.shareExtra || [])]).slice(0, 6);
  const gap = 24, tileH = 180, tileW = (CW - gap) / 2, rows = Math.ceil(all.length / 2);
  const statsTop = 1752 - rows * tileH - Math.max(0, rows - 1) * gap;
  all.forEach((st, i) => {
    const r = Math.floor(i / 2), c = i % 2, span = i === all.length - 1 && all.length % 2 === 1;
    const x = M + c * (tileW + gap), ty = statsTop + r * (tileH + gap), w = span ? CW : tileW, inner = w - 64;
    shapes.push(rr(x + 10, ty + 10, w, tileH, 28, C.shadow), rr(x, ty, w, tileH, 28, C.tile));
    const vs = Math.min(84, fitSize(st.value, 'ax', inner, -0.02));
    t(x + 32, ty + 32 + vs * 0.78, st.value, { cls: 'ax', size: vs, fill: C.tileText, ls: -0.02 });
    const label = /^[A-Z][a-z]/.test(st.label) ? st.label[0].toLowerCase() + st.label.slice(1) : st.label;
    let ll = [label], lz = Math.min(30, fitSize(label, 'monob', inner));
    if (lz < 24 && label.includes(' ')) { ll = wrap(label, 2); lz = Math.min(28, fitAll(ll, 'monob', inner)); }
    ll.forEach((l, j) => t(x + 32, ty + tileH - 30 - (ll.length - 1 - j) * lz * 1.2, l, { cls: 'monob', size: lz, fill: C.label }));
  });
  // ---- the trophy: a sunburst, a podium engraved with the year, the lead character on top
  // with few stats the band is tall: the trophy keeps its size and sits in the middle of it
  const room = statsTop - 24 - heroTop, trophyH = Math.min(room, 660);
  const pedTop = statsTop - 150 - (room - trophyH) / 2, heroH = pedTop - heroTop - (room - trophyH) / 2;
  const id = I.lead, cw = I.chrono ? CHRONO[I.chrono] : undefined, cast = CAST[id];
  const sc = Math.max(0.6, Math.min(2.3, (heroH - 20) / cast.height, 400 / cast.height, 380 / cast.width));
  // the halo sits behind the character; the rays reach past it, and end near the tagline where there's room
  const cy = pedTop - cast.height * sc * 0.5, halo = Math.min(cast.height * sc * 0.58, (cy - heroTop) * 0.8);
  const R = Math.max(halo * 1.5, Math.min(520, cy - heroTop + 4));
  const bodyColor = cw ? cw.color : cast.color;
  const haloFill = bodyColor === C.halo ? (C.halo === PAPER ? YEL : PAPER) : C.halo; // never a halo the colour of the character
  let rays = '';
  for (let k = 0; k < 18; k++) {
    const a0 = (k / 18) * Math.PI * 2, a1 = a0 + Math.PI / 36;
    rays += `M${CX.toFixed(1)} ${cy.toFixed(1)}L${(CX + R * Math.cos(a0)).toFixed(1)} ${(cy + R * Math.sin(a0)).toFixed(1)}L${(CX + R * Math.cos(a1)).toFixed(1)} ${(cy + R * Math.sin(a1)).toFixed(1)}Z`;
  }
  // clipped to the band between the tagline and the tiles, so no ray crosses a word
  const band = `<clipPath id="card-band"><rect x="36" y="${(heroTop - 12).toFixed(1)}" width="${W - 72}" height="${(statsTop - 12 - heroTop).toFixed(1)}"/></clipPath>`;
  shapes.splice(behind, 0, `${band}<g clip-path="url(#card-band)"><path d="${rays}" fill="${C.rays}" opacity="0.5"/><circle cx="${CX}" cy="${cy.toFixed(1)}" r="${halo.toFixed(1)}" fill="${haloFill}"/></g>`);
  shapes.push(rr(CX - 250, pedTop, 500, 30, 10, C.ped), `<path d="M${CX - 220} ${pedTop + 30}h440l26 96h-492z" fill="${C.ped}"/>`);
  t(CX, pedTop + 104, D.yearStr, { cls: 'ax', size: 58, fill: C.pedText, anchor: 'middle', ls: 0.04 });
  const acc = id === 'fork' ? ['baton', 'bowtie'] : I.provisional ? ['shoshinsha', 'bowtie'] : ['bowtie'];
  shapes.push(agent(id, { x: CX, y: pedTop + 14 * sc, s: sc, acc, colorway: cw, cu: true, flip: true, turn: 0.2, armR: 150, armL: id === 'fork' ? 30 : 150, expr: 'smug' }));
  // ---- footer
  t(M, 1846, 'npx coauthored', { cls: 'monob', size: 40, fill: C.ink });
  t(W - M, 1846, 'made with my agents', { cls: 'mono', size: 30, fill: C.ink, anchor: 'end' });
  return { W, H, shapes: shapes.join(''), texts };
}
export function shareSlide(D) {
  const S_ = D.share;
  const A = { card: 0, line: B(4) };
  const settle = A.line + 0.3;
  let cache = null;
  return {
    id: 'share', label: 'Your card', title: `${D.identity.title}. ${D.identity.tagline}`, summary: `${S_.stats.map((s) => `${s.label}: ${s.value}`).join('. ')}. ${S_.closing}`,
    held: [S_.closing], last: true, share: true,
    settle: () => settle,
    frame(τ, L, M) {
      const { P, W, H } = L, tq = q2(τ, M);
      const { items, add } = bag();
      const key = JSON.stringify([D.shareExtra || [], D.card || null]);
      if (!cache || cache.key !== key) cache = { ...cardLayout(D), key };
      const C = cache;
      const ch = P ? Math.min(H * 0.72, (W * 0.84) * (16 / 9)) : H * 0.9;
      const k = ch / C.H, cw = C.W * k;
      const cx = P ? (W - cw) / 2 : W * 0.06, cy = P ? H * 0.03 : (H - ch) / 2;
      const a = arrive(τ, A.card, M, 0.05) || { s: 1, op: 0 };
      const st = M.reduced ? 1 : 1 + 0.08 * (1 - spring(Math.max(0, τ), { freq: 3.5, zeta: 0.5 }));
      const textSvg = C.texts.map((x) => T(x.x, x.y, x.str, { cls: x.cls, size: x.size, fill: x.fill, anchor: x.anchor || 'start', ls: x.ls || 0 })).join('');
      add('card', `<g transform="translate(${cx.toFixed(1)} ${cy.toFixed(1)}) scale(${k.toFixed(5)})">${C.shapes}${textSvg}</g>`, S(cx + cw / 2, cy + ch / 2, st), a.op);
      const la = arrive(τ, A.line, M, 0.04);
      if (la) {
        const ll = P ? wrap(S_.closing, 2) : wrap(S_.closing, 2);
        const ls = P ? fitAll(ll, 'ax112', W * 0.86, 0, 64) : Math.min(76, fitAll(ll, 'ax112', W * 0.5));
        const lx = P ? 48 : W * 0.06 + cw + W * 0.06, ly = P ? cy + ch + ls * 1.5 : H * 0.36;
        add('line', ll.map((l, i) => T(lx, ly + i * ls * 1.15, l, { cls: 'ax112', size: ls, fill: PAPER })).join(''), S(lx, ly, la.s), la.op);
      }
      // the save/replay buttons are HTML; tell the runtime where the free space is
      const btn = P ? { x: 48, y: H * 0.92, w: W - 96, h: H * 0.06 } : { x: W * 0.06 + cw + W * 0.06, y: H * 0.62, w: W * 0.4, h: H * 0.1 };
      return out(items, DARK, PAPER, '', { buttons: btn });
    },
  };
}
