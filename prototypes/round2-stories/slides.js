// Coauthored 2026 · stories v1. Eight tap-through slides re-timed from the 24 s proof (prototypes/round2-proof).
// Spec: production/round2/stories/BRIEF.md. Each slide is a pure function of its own local beat clock τ
// (τ = 0 on the slide's entry hit, beats are n/3 s at 180 BPM) plus a little runtime state (the quiz picks,
// the night's hit schedule). Entrance ≤ 2.5 s, then a living hold: the cast idles on the beat, plates drift.
// A frame = keyed items for the retained stage (render.js): markup changes only when content changes.

import { agent, pose, CAST, keylineDefs, IMPACT, FORK_TURN, FORK_DARK, SWITCH_OFF } from '/prototypes/round2-characters/cast.js';
import { yearCube } from '/prototypes/round2-characters/objects.js';
import { numeral } from '/prototypes/round2-characters/kit.js';
import {
  clamp, E, spring, INK, PAPER, INKS, lerp, seg, sp, B, F, BLUE, PINK, YEL, RED, NIGHT, DARK, on2,
  measure, T, fitSize, fitAll, S, Tr, J, rect, cellPath, mixHex, landOver, hopLand, beatKick, beatHop, idleHop, idleBlink, breath,
  arrive, plate, camKick, cellPattern, sign, noFrontArm,
} from './kit.js';
import { fmtInt } from './data.js';
import { harnessesSlide, crewSlide, orchestraSlide, pilotSlide, bounceSlide, mainEventSlide, nightShiftSlide, identitySlide, shareSlide } from './slides2.js';
import { actSlides, phrasesSlide } from './slides3.js';

export const DEFS = () => `<defs>${keylineDefs()}</defs>`;
const q2 = (t, M) => (M.reduced ? t : on2(t));
const uOf = (L) => (L.P ? L.W / 1080 : L.H / 1080);
function wrap(str, n) {
  const words = str.split(' ');
  if (n <= 1 || words.length < 2) return [str];
  const target = str.length / n, out = [];
  let cur = '';
  for (const w of words) {
    if (cur && (cur + ' ' + w).length > target * 1.08 && out.length < n - 1) { out.push(cur); cur = w; } else cur = cur ? cur + ' ' + w : w;
  }
  out.push(cur);
  return out;
}
function frameOut(items, ground, fg, cam = '') { return { items, ground, fg, cam }; }
function bag() { const items = []; return { items, add: (k, svg, tf, op) => items.push({ k, svg, tf, op }) }; }

// =========================================================================================== 1 · COMPACT (the premise)
function compactSlide(D) {
  const [lab, sentence] = D.lines.compact;
  const A = { s1: 0, s2: B(2), hit: B(6), line: B(9) }; // music: FM hook at 0, compression taps at ⅔ s and 2 s
  const nStr = fmtInt(D.compactions);
  return {
    id: 'compact', label: 'Compacted', title: lab, summary: sentence, held: [lab, sentence],
    settle: () => A.line + 0.3,
    frame(τ, L, M) {
      const { P, W, H } = L, tq = q2(τ, M);
      const { items, add } = bag();
      const mis = plate(τ, M, [A.hit]);
      const pat = cellPattern(L, τ, INK); add('pat', pat.dim); add('pat-hot', M.reduced ? '' : pat.hot);
      const floor = P ? H * 0.8 : H - 40;
      const show = τ >= A.hit;
      let sy;
      if (!show) {
        const steps = [[-9, 1.0], [A.s1, 0.92], [A.s2, 0.8]];
        let prev = 1, cur = 1, last = -9;
        for (const [a, v] of steps) if (tq >= a) { prev = cur; cur = v; last = a; }
        sy = M.reduced ? cur : lerp(prev, cur, Math.min(1.1, sp(τ, last, { freq: 4, zeta: 0.5 })));
      } else {
        const flip = !M.reduced && τ < A.hit + 2 * F ? 0.3 : 1;
        const slam = M.reduced ? 1 : lerp(0.8, 1, Math.min(1.1, sp(τ, A.hit + 2 * F, { freq: 4, zeta: 0.45 })));
        // the living hold: the crew keeps compacting it, one group stomp every two bars
        let dip = 0;
        const k = τ - A.hit - B(8);
        if (!M.reduced && k >= 0) dip = 0.06 * Math.exp(-(k % B(8)) * 9);
        sy = flip * slam * (1 - dip);
      }
      const str = show ? nStr : D.yearStr;
      const stack = P && !show;
      let top, x0, w;
      if (!stack) {
        const maxW = P ? W * (show ? 0.78 : 0.9) : W * (show ? 0.5 : 0.8);
        const ysz = Math.min(fitSize(str, 'ax', maxW, -0.04), H * (P ? 0.22 : 0.42)), capH = ysz * 0.72; // a short number must not grow into the sentence
        x0 = P ? W * 0.05 : 64; w = measure(str, 'ax', ysz, -0.04);
        add('yr-plate', T(0, 0, str, { cls: 'ax', size: ysz, fill: PINK, ls: -0.04 }), J(Tr(x0 + mis, floor + mis * 0.5), `scale(1 ${sy.toFixed(4)})`));
        add('yr', T(0, 0, str, { cls: 'ax', size: ysz, fill: INK, ls: -0.04 }), J(Tr(x0, floor), `scale(1 ${sy.toFixed(4)})`));
        top = floor - capH * Math.min(sy, 1);
        if (show) {
          const a = arrive(τ, A.hit, M, 0.1);
          const lx = P ? x0 : x0 + w + 44;
          const ls = P ? Math.min(118, fitSize(lab, 'monob', W * 0.86)) : Math.min(116, fitSize(lab, 'monob', W * 0.84 - lx));
          const ly = P ? floor - capH - 300 * 0.62 - 90 : floor - capH * 0.42;
          add('lab', T(lx, ly, lab, { cls: 'monob', size: ls, fill: INK }), S(lx, ly, a.s), a.op);
        }
      } else {
        const ysz = fitSize('20', 'ax', W * 0.86, -0.04), capH = ysz * 0.72, lh = capH * sy * 1.12;
        x0 = W * 0.05; w = measure('20', 'ax', ysz, -0.04);
        [str.slice(0, 2), str.slice(2)].forEach((ln, i) => {
          const b = floor - (1 - i) * lh;
          add('yr-plate' + i, T(0, 0, ln, { cls: 'ax', size: ysz, fill: PINK, ls: -0.04 }), J(Tr(x0 + mis, b + mis * 0.5), `scale(1 ${sy.toFixed(4)})`));
          add('yr' + i, T(0, 0, ln, { cls: 'ax', size: ysz, fill: INK, ls: -0.04 }), J(Tr(x0, b), `scale(1 ${sy.toFixed(4)})`));
        });
        top = floor - lh - capH * sy;
      }
      // ---- headline: "Compacting…" types over the crush; the sentence replaces it once 260 has been readable
      if (!show) {
        const word = 'Compacting';
        const hsz = P ? fitSize(word, 'ax112', W * 0.66, -0.03) : 140, hy = P ? H * 0.06 + hsz * 0.8 : H * 0.07 + hsz * 0.78;
        const n = M.reduced ? word.length : clamp(Math.floor((τ + 0.2) / 0.045), 1, word.length);
        let h = T(64 * (P ? 0.75 : 1), hy, word.slice(0, n), { cls: 'ax112', size: hsz, ls: -0.03 });
        if (n === word.length) {
          const k = Math.floor(Math.max(0, τ) / B(1)) % 3, ex = 64 * (P ? 0.75 : 1) + measure(word, 'ax112', hsz, -0.03) + hsz * 0.12;
          [0, 1, 2].forEach((i) => { h += rect(ex + i * hsz * 0.3, hy - hsz * 0.2, hsz * 0.19, hsz * 0.2, INK, i === k ? 1 : 0.16); });
        }
        add('hl', h);
      } else {
        const a = arrive(τ, A.line, M, 0.05);
        if (a) {
          const lines = P ? wrap(sentence, 4) : wrap(sentence, 2);
          const sz = P ? fitAll(lines, 'ax112', W * 0.88, -0.01, 130) : fitAll(lines, 'ax112', W * 0.72, -0.01, 100);
          const x = P ? 48 : 64, y0 = H * 0.06 + sz * 0.8;
          add('line', lines.map((l, i) => T(x, y0 + i * sz * 1.1, l, { cls: 'ax112', size: sz, fill: INK, ls: -0.01 })).join(''), S(x, y0, a.s), a.op);
        }
      }
      // ---- the crew on top of the number, crushing it; one by one they land on the beat
      const sc = P ? 0.62 : 0.78;
      const crew = ['grep', 'patch', 'bash', 'todo'];
      const lands = { grep: -9, patch: A.s1, todo: A.s2, bash: A.hit };
      const stompsAt = [A.s1, A.s2, A.hit];
      for (let k = 1; k < 12; k++) stompsAt.push(A.hit + k * B(8));
      const stomp = (h = 90) => { if (M.reduced) return {}; let r = {}; for (const a of stompsAt) { const x = hopLand(tq, a, h); if (x.hop || x.sx !== 1) r = x; } return r; };
      crew.forEach((id, i) => {
        const la = lands[id];
        if (τ < la - 3 * F && !(M.reduced && τ >= la)) return;
        if (M.reduced && τ < la) return;
        const fall = !M.reduced && τ < la ? -H * (1 - clamp((τ - (la - 3 * F)) / (3 * F))) : 0;
        const held = τ >= A.line + 0.3;
        const base = {
          grep: { turn: 1, expr: 'determined', crestRot: -10, armL: 30, armR: 140 },
          patch: { expr: 'determined', armL: 70, armR: 70 },
          bash: { lean: -12, expr: 'triumph', ...(fall < 0 ? pose('air') : {}) },
          todo: { expr: show ? 'content' : 'thinking', t: Math.max(0, Math.floor(τ * 6)), wobble: [0, 1, 2].map((k) => 6 * Math.sin((τ * 3 - k * 0.18) * Math.PI)) },
        }[id];
        const idle = held ? { ...breath(tq, M, 0.025, 4, i), hop: idleHop(tq, M, { from: A.line, every: 2, off: i * 0.5, h: 14 }) } : {};
        const blink = idleBlink(tq, M, i * 0.9) ? { expr: 'blink' } : {};
        add(id, agent(id, { x: x0 + w * (0.14 + i * 0.24), y: top + 6 + fall, s: sc * (id === 'patch' ? 1.1 : 1), ...base, ...idle, ...stomp(), ...blink }));
      });
      add('fork', agent('fork', { x: P ? W * 0.91 : W * 0.93, y: H + (P ? 60 : 30), s: P ? 0.95 : 1.05, turn: 0.6, flip: true, expr: idleBlink(tq, M, 0.3, 2.7) ? 'blink' : 'smug', look: -0.4, lookY: -0.2, ...breath(tq, M, 0.015, 8) }));
      return frameOut(items, PAPER, INK, camKick(τ, M, [[A.hit, 7, 12]]));
    },
  };
}

// =========================================================================================== 2 · OUR TURN
function ourTurnSlide() {
  const A = { hit: 0, blink: B(1.5), now: B(4) };
  return {
    id: 'ourturn', label: 'Our turn', title: 'Our turn.', summary: 'Now we compact your year.', held: ['Our turn.', 'Now we compact your year.'],
    settle: () => A.now + 0.3,
    frame(τ, L, M) {
      const { P, W, H } = L, tq = q2(τ, M), u = uOf(L);
      const { items, add } = bag();
      add('flood', rect(-40, -40, W + 80, H + 80, PINK));
      const words = P ? ['Our', 'turn.'] : ['Our turn.'];
      const sz = P ? fitSize('turn.', 'ax', W * 0.8, -0.03) : fitSize('Our turn.', 'ax', W * 0.66, -0.03);
      const a = arrive(τ, A.hit, M, 0.07) || { s: 1, op: 0 };
      const ty = P ? H * 0.07 + sz * 0.72 : H * 0.07 + sz * 0.72;
      words.forEach((w, i) => add('ot' + i, T(W / 2, ty + i * sz * 0.84, w, { cls: 'ax', size: sz, fill: INK, anchor: 'middle', ls: -0.03 }), S(W / 2, ty - sz * 0.35, a.s), a.op));
      const lastY = ty + (words.length - 1) * sz * 0.84;
      const b = arrive(τ, A.now, M, 0.06);
      if (b) {
        const ns = P ? fitSize('Now we compact', 'ax112', W * 0.84) : fitSize('Now we compact your year.', 'ax112', W * 0.74);
        const ny = lastY + ns * 1.35;
        const svg = P ? T(W / 2, ny, 'Now we compact', { cls: 'ax112', size: ns, fill: INK, anchor: 'middle' }) + T(W / 2, ny + ns * 1.08, 'your year.', { cls: 'ax112', size: ns, fill: INK, anchor: 'middle' })
          : T(W / 2, ny, 'Now we compact your year.', { cls: 'ax112', size: ns, fill: INK, anchor: 'middle' });
        add('now', svg, S(W / 2, ny, b.s), b.op);
      }
      // the crew turns to camera on the hit (2 drawings), blinks together, then idles on the beat
      const C = '#E0379C';
      const G = P
        ? { patch: [0.84, 0.62, 0.62], bash: [0.62, 0.68, 0.72], todo: [0.36, 0.76, 0.95], fork: [0.84, 0.94, 1.3], grep: [0.2, 1.12, 2.4] }
        : { patch: [0.86, 0.66, 0.5], bash: [0.74, 0.72, 0.62], todo: [0.6, 0.82, 0.85], fork: [0.84, 1.0, 1.3], grep: [0.16, 1.18, 3.0] };
      const turn = M.reduced ? 0 : tq < 0 ? 1 : tq < 2 / 12 ? 1 : tq < 4 / 12 ? 0.5 : 0;
      const ex = (i) => (!M.reduced && τ >= A.blink && τ < A.blink + F ? 'blinkHalf' : !M.reduced && τ >= A.blink + F && τ < A.blink + 2 * F ? 'blink' : τ > A.now + 0.5 && idleBlink(tq, M, i * 0.83, 3.3) ? 'blink' : 'wide');
      const hopB = M.reduced ? 0 : 60 * Math.sin(Math.PI * clamp(τ / B(2)));
      const hop = (i) => idleHop(tq, M, { from: A.now, every: 2, off: i * 0.5, h: 34 });
      add('ot-patch', agent('patch', { x: W * G.patch[0], y: H * G.patch[1], s: G.patch[2] * u, expr: ex(0), turn, keyline: 5, contact: C, hop: hop(0) }));
      add('ot-bash', agent('bash', { x: W * G.bash[0], y: H * G.bash[1], s: G.bash[2] * u, expr: ex(1), turn, keyline: 5, contact: C, hop: hopB || hop(1) }));
      add('ot-todo', agent('todo', { x: W * G.todo[0], y: H * G.todo[1], s: G.todo[2] * u, expr: ex(2), turn, contact: C, cu: true, hop: hop(2) }));
      add('ot-fork', agent('fork', { x: W * G.fork[0], y: H * G.fork[1], s: G.fork[2] * u, expr: ex(3), turn, contact: C, cu: true, ...breath(tq, M, 0.012, 8) }));
      add('ot-grep', agent('grep', { x: W * G.grep[0], y: H * G.grep[1], s: G.grep[2] * u, expr: ex(4), turn, cu: true, crestRot: -4 + (M.reduced ? 0 : 5 * Math.sin(tq * 2.2)) }));
      return frameOut(items, PINK, INK, camKick(τ, M, [[0, 6, 12]]));
    },
  };
}

// =========================================================================================== 3 · SUMMARY (the scale)
function summarySlide(D) {
  const A = { n1: 0, n2: B(3), cube: B(5) }; // music: stomps at 0 and 1 s, cube tap at 1⅔ s
  const n1 = fmtInt(D.sessions), n2 = fmtInt(D.activeDays);
  const lab1 = D.sessions === 1 ? 'session' : 'sessions';
  const [l2a, l2b] = D.lines.daysLabel;
  return {
    id: 'summary', label: 'The scale', title: `${n1} ${lab1}`, summary: `${n2} ${l2a} ${l2b}${D.window ? ' ' + D.window + '.' : ''}`.replace('open. ', 'open, '),
    held: [`${n1} ${lab1}`, `${n2} ${l2a} ${l2b}`, D.window],
    settle: () => A.cube + 0.4,
    cues: () => [{ name: 'stomp', at: A.n2 }],
    frame(τ, L, M) {
      const { P, W, H } = L, tq = q2(τ, M);
      const { items, add } = bag();
      const mis = plate(τ, M, [A.n1, A.n2]);
      const pat = cellPattern(L, τ, INK); add('pat', pat.dim); add('pat-hot', M.reduced ? '' : pat.hot);
      const floor = H - (P ? 60 : 40);
      // ---- geometry
      const widest = n1.length >= n2.length ? n1 : n2;
      let nsz, x, y1, y2, l1, l2s, lab1At, lab2At, winAt, mw, c0, cx;
      if (!P) {
        nsz = Math.min(H * 0.3, fitSize(widest.length < 3 ? '000' : widest, 'ax', W * 0.42, -0.04));
        x = 64; y1 = H * 0.06 + nsz * 0.72; y2 = y1 + nsz * 0.97;
        const w1 = measure(n1, 'ax', nsz, -0.04), w2 = measure(n2, 'ax', nsz, -0.04);
        l1 = Math.min(104, fitSize(lab1, 'ax112', W * 0.74 - (x + w1 + 40)));
        lab1At = [x + w1 + 40, y1];
        const lx = x + w2 + 40;
        l2s = Math.min(96, fitAll([l2a, l2b], 'ax112', W * 0.76 - lx));
        mw = Math.min(56, fitSize(D.window || 'x', 'monob', W * 0.76 - lx));
        lab2At = [lx, y2 - nsz * 0.72 + l2s * 0.9];
        winAt = [lx, lab2At[1] + l2s * 1.08 + mw * 1.9];
        c0 = Math.min(H * 0.3, W * 0.17); cx = W * 0.82;
      } else {
        nsz = fitSize(widest.length < 3 ? '000' : widest, 'ax', W * 0.6, -0.04);
        x = 56; y1 = H * 0.05 + nsz * 0.72;
        const w1 = measure(n1, 'ax', nsz, -0.04);
        l1 = Math.min(120, fitSize(lab1, 'ax112', W * 0.86));
        lab1At = [x, y1 + l1 * 1.3];
        y2 = lab1At[1] + nsz * 0.3 + nsz * 0.72;
        l2s = Math.min(120, fitAll([l2a, l2b], 'ax112', W * 0.86));
        lab2At = [x, y2 + l2s * 1.3];
        mw = Math.min(66, fitSize(D.window || 'x', 'monob', W * 0.86));
        winAt = [x, lab2At[1] + l2s * 1.08 + mw * 1.9];
        c0 = W * 0.4; cx = W * 0.5;
      }
      // ---- the two numbers stomp in on their beats (dropping from above in the 3 frames before)
      const num = (k, str, y, at) => {
        if (τ < at) return; // lands ON the hit
        // a stomp in place: two stretched frames (it arrives from above), then the squash on contact (never leaves the frame)
        const drop = 0;
        const nsq = M.reduced ? 1 : τ < at + F ? 1.2 : τ < at + 5 * F ? 0.82 : 1;
        const op = M.reduced ? clamp((τ - at) / 0.3) : 1;
        add(k + 'p', T(0, 0, str, { cls: 'ax', size: nsz, fill: PINK, ls: -0.04 }), J(Tr(x + mis * 0.6, y + drop + mis * 0.4), `scale(1 ${nsq})`), op);
        add(k, T(0, 0, str, { cls: 'ax', size: nsz, fill: INK, ls: -0.04 }), J(Tr(x, y + drop), `scale(1 ${nsq})`), op);
      };
      num('n1', n1, y1, A.n1);
      num('n2', n2, y2, A.n2);
      const a1 = arrive(τ, A.n1 + 2 * F, M, 0.08);
      if (a1) add('l1', T(lab1At[0], lab1At[1], lab1, { cls: 'ax112', size: l1, fill: INK }), S(lab1At[0], lab1At[1], a1.s), a1.op);
      const a2 = arrive(τ, A.n2 + 2 * F, M, 0.08);
      if (a2) {
        let svg = T(lab2At[0], lab2At[1], l2a, { cls: 'ax112', size: l2s, fill: INK }) + T(lab2At[0], lab2At[1] + l2s * 1.08, l2b, { cls: 'ax112', size: l2s, fill: INK });
        if (D.window) svg += T(winAt[0], winAt[1], D.window, { cls: 'monob', size: mw, fill: INK });
        add('l2', svg, S(lab2At[0], lab2At[1], a2.s), a2.op);
      }
      // ---- the crushed year, stomped flatter on each number, then compacted into the cube on B(6)
      const cy = floor - c0 / 2;
      const kc = M.reduced ? (τ >= A.cube ? 1 : 0) : seg(τ, A.cube - 3 * F, A.cube, E.outCubic); // the squeeze completes on the cube tap
      let topY;
      if (kc < 1) {
        const slabW = c0 * 1.7, ysz = fitSize(D.yearStr, 'ax', slabW, -0.04), capH = ysz * 0.72;
        const steps = [[-9, 0.6], [A.n1, 0.44], [A.n2, 0.3]];
        let syv = 0.6; for (const [a, v] of steps) if (tq >= a) syv = v;
        const sxK = lerp(1, c0 / slabW, kc), syK = lerp(1, c0 / (capH * syv), kc);
        const tf = `translate(${cx.toFixed(1)} ${floor.toFixed(1)}) scale(${sxK.toFixed(4)} ${syK.toFixed(4)}) translate(${(-cx).toFixed(1)} ${(-floor).toFixed(1)})`;
        if (kc <= 0.5) add('slab-p', T(cx - slabW / 2, 0, D.yearStr, { cls: 'ax', size: ysz, fill: PINK, ls: -0.04 }), J(tf, Tr(mis, floor + mis * 0.5), `scale(1 ${syv})`));
        if (kc <= 0.5) add('slab', T(cx - slabW / 2, 0, D.yearStr, { cls: 'ax', size: ysz, fill: INK, ls: -0.04 }), J(tf, Tr(0, floor), `scale(1 ${syv})`));
        topY = floor - capH * syv;
      } else {
        const gulp = M.reduced ? 1 : 1 + 0.18 * (1 - spring(τ - A.cube, { freq: 3.4, zeta: 0.45 })) + (τ > A.cube + 1 ? 0.03 * beatKick(τ, A.cube + 1) : 0);
        let inner = '';
        [D.yearStr, n1, n2, D.yearStr, n1].forEach((st, i) => { inner += `<g transform="translate(${(-c0 * 0.52).toFixed(1)} ${(-c0 * 0.5 + c0 * (0.2 + i * 0.18)).toFixed(1)}) scale(1 0.22)">${T(0, 0, st, { cls: 'ax', size: c0 * 0.62, fill: PINK, ls: -0.06, op: 0.55 })}</g>`; });
        const cubeSvg = yearCube(0, 0, c0, { id: 'sc', plate: 0, k: 1 }) + `<clipPath id="scs"><rect x="${(-c0 / 2).toFixed(1)}" y="${(-c0 / 2).toFixed(1)}" width="${c0.toFixed(1)}" height="${c0.toFixed(1)}"/></clipPath><g clip-path="url(#scs)">${inner}</g>`;
        add('cube-plate', rect(-c0 / 2, -c0 / 2, c0, c0, PINK), J(Tr(cx + mis, cy + mis * 0.5), S(0, c0 / 2, gulp)));
        add('cube', cubeSvg, J(Tr(cx, cy), S(0, c0 / 2, gulp)));
        topY = floor - c0 * 1.06;
      }
      // ---- the crew: on the slab, stomping it; then around the cube, with BASH on top
      const sc = P ? 0.62 : 0.75;
      const stomps = [A.n1, A.n2];
      const stomp = () => { if (M.reduced) return {}; let r = {}; for (const a of stomps) { const h = hopLand(tq, a, 80); if (h.hop || h.sx !== 1) r = h; } return r; };
      const held = τ >= A.cube + 0.4;
      const idle = (i) => (held ? { hop: idleHop(tq, M, { from: A.cube + 0.4, every: 2, off: i * 0.5, h: 20 }), ...(idleBlink(tq, M, i * 0.7) ? { expr: 'blink' } : {}) } : {});
      const slabW = c0 * 1.7;
      const spot = (i) => {
        if (kc < 1) return { x: cx - slabW / 2 + slabW * (0.12 + i * 0.25), y: topY + 4 };
        const side = i < 2 ? -1 : 1, rank = i < 2 ? 1 - i : 0;
        if (i === 2) return { x: cx + c0 * 0.05, y: topY };
        return { x: cx + side * (c0 / 2 + (P ? 70 : 90) + rank * (P ? 120 : 160)), y: floor };
      };
      const ids = ['grep', 'patch', 'bash', 'todo'];
      ids.forEach((id, i) => {
        const p = spot(i);
        const land = kc >= 1 && !M.reduced ? hopLand(tq, A.cube + B(1), 90) : {};
        const base = { grep: { turn: 1, expr: 'squint', crestRot: -8 }, patch: { expr: 'determined', armL: 70, armR: 70 }, bash: { expr: kc >= 1 ? 'triumph' : 'determined', lean: -10, armL: kc >= 1 ? 150 : 40, armR: kc >= 1 ? 150 : 40 }, todo: { expr: 'content', t: Math.max(0, Math.floor(τ * 6)) } }[id];
        add(id, agent(id, { x: p.x, y: p.y, s: sc * (id === 'patch' ? 1.1 : 1), keyline: 0, ...base, ...(kc < 1 ? stomp() : land), ...idle(i) }));
      });
      return frameOut(items, PAPER, INK, camKick(τ, M, [[A.n1, 6, 12], [A.n2, 5, 12]]));
    },
  };
}

// =========================================================================================== 4 · QUIZ (interactive)
function quizSlide(D) {
  const Q = D.quiz;
  const A = { q: 0, drop: B(3), signs: B(4) };
  const settle = A.signs + 0.3;
  const reactText = (kind) => (kind === 'skip' ? 'Fine. We’ll tell you.' : kind === 'high' ? Q.highLine : 'Higher.');
  const verdictAt = (r) => r.at + (r.kind === 'skip' ? 0 : B(1));
  const geom = (L) => {
    const { P, W, H } = L;
    const N = Math.min(1000, Q.opts[2].v);
    let cols = P ? 25 : 50; if (N < cols) cols = N;
    const rows = Math.ceil(N / cols);
    const gx = P ? 40 : 64, gw = W - gx * 2, gy = H * (P ? 0.79 : 0.8), gh = H * (P ? 0.17 : 0.15);
    const cw = gw / cols, ch = Math.min(gh / rows, cw * 1.4);
    const sc = P ? (W * 0.3) / 250 : (H * 0.26) / 250;
    const X = P ? [0.19, 0.5, 0.81] : [0.4, 0.63, 0.86];
    let ss = P ? fitSize(Q.opts[2].label, 'monob', W * 0.26) : Math.min(H * 0.065, fitSize(Q.opts[2].label, 'monob', W * 0.17));
    return { N, cols, rows, gx, gy, cw, ch, sc, X, ss, gtop: gy - 4 };
  };
  return {
    id: 'quiz', label: 'Guess', wait: true,
    title: 'How many hours with your agents?',
    summary: `Guess: ${Q.opts.map((o, i) => `${i + 1}, ${o.aria}`).join('; ')}. Press 1, 2 or 3, or tap a sign.`,
    held: ['How many hours with your agents?', ...Q.opts.map((o) => o.label)],
    hintAt: () => settle + 1.5,
    settle: () => settle,
    reactText, verdictAt,
    /** when the slide may advance (null = wait for the viewer) */
    until(st, M) {
      const r = st.quiz?.reaction;
      if (!r || r.kind === 'low1') return null;
      const txt = reactText(r.kind);
      return verdictAt(r) + 0.3 + (2.5 + 0.06 * txt.length) * (M.reduced ? 1.5 : 1);
    },
    frame(τ, L, M, st) {
      const { P, W, H } = L, tq = q2(τ, M);
      const { items, add } = bag();
      const g = geom(L);
      const picks = st.quiz?.picks || [];
      const r = st.quiz?.reaction || null;
      const pickAt = (i) => { const p = picks.find((p) => p.i === i); return p && τ >= p.at ? p.at : null; };
      const vAt = r ? verdictAt(r) : 1e9;
      const verdict = r && τ >= vAt ? r.kind : null;
      const mis = plate(τ, M, [A.q, ...picks.map((p) => p.at)]);
      // ---- the floor: 1,000 hour-cells (or the high guess, if smaller); a guess lights its count
      let paperN = 0, pinkN = 0, hollowFrom = 1e9;
      const fillTo = (a, n) => (M.reduced ? n : Math.round(n * clamp((τ - a) / B(1))));
      for (const p of picks) {
        if (τ < p.at) continue;
        const o = Q.opts[p.i];
        if (o.low) { pinkN = Math.max(pinkN, fillTo(p.at, o.v)); if (τ >= p.at + B(2)) paperN = Math.max(paperN, o.v); }
        else { pinkN = Math.max(pinkN, fillTo(p.at, Math.min(o.v, g.N))); if (τ >= p.at + B(3)) { paperN = Math.max(paperN, D.hoursR); hollowFrom = D.hoursR; pinkN = 0; } }
      }
      if (verdict === 'low2' && !M.reduced) paperN = Math.max(paperN, Math.round(lerp(paperN, D.hoursR, E.inQuad(clamp((τ - vAt) / B(4))))));
      else if (verdict === 'low2') paperN = D.hoursR;
      const scanRow = Math.floor(Math.max(0, τ) / B(1) + 1e-6) % g.rows;
      let dim = '', pp = '', pk = '', scan = '', hol = '';
      for (let i = 0; i < g.N; i++) {
        const rr = Math.floor(i / g.cols), c = i % g.cols;
        const d = cellPath(g.gx + c * g.cw, g.gy + rr * g.ch, g.cw * 0.72, g.ch * 0.72);
        if (i >= hollowFrom) hol += d;
        else if (i < paperN) pp += d; else if (i < Math.max(paperN, pinkN)) pk += d; else if (rr === scanRow && !picks.length && !M.reduced) scan += d; else dim += d;
      }
      const holOn = M.reduced || Math.floor(τ / B(1)) % 2 === 0;
      add('cells', `<path d="${dim}" fill="${PAPER}" opacity="0.09"/>`);
      add('cells-scan', `<path d="${scan}" fill="${PAPER}" opacity="0.3"/>`);
      add('cells-paper', `<path d="${pp}" fill="${PAPER}"/>`);
      add('cells-pink', `<path d="${pk}" fill="${PINK}"/>`);
      add('cells-hollow', `<path d="${hol}" fill="none" stroke="${PINK}" stroke-width="3"/>`, '', holOn ? 1 : 0.4);
      // ---- the words: the question, then the verdict in its place (always one headline at a time)
      const x0 = P ? 48 : 64, top = H * (P ? 0.05 : 0.06);
      const head = (k, lines, size, at, over = 0.07) => {
        const a = arrive(τ, at, M, over);
        if (!a) return;
        let svgP = '', svgK = '';
        lines.forEach((l, i) => { const y = top + size * 0.76 + i * size * 1.04; svgP += T(x0, y, l, { cls: 'ax', size, fill: PINK, ls: -0.03 }); svgK += T(x0, y, l, { cls: 'ax', size, fill: PAPER, ls: -0.03 }); });
        const cy = top + size * 0.4;
        add(k + 'p', svgP, J(Tr(mis, mis * 0.5), S(x0, cy, a.s)), a.op);
        add(k, svgK, S(x0, cy, a.s), a.op);
      };
      if (!verdict) {
        const lines = P ? ['How many', 'hours with', 'your agents?'] : ['How many hours', 'with your agents?'];
        head('q', lines, P ? fitAll(lines, 'ax', W * 0.86, -0.03) : fitAll(lines, 'ax', W * 0.6, -0.03), A.q);
      } else {
        const txt = reactText(verdict);
        const big = verdict === 'low2';
        const lines = P && txt.length > 10 ? wrap(txt, 2) : [txt];
        const wmax = big ? (P ? W * 0.8 : W * 0.86) : verdict === 'low1' ? (P ? W * 0.7 : W * 0.44) : (P ? W * 0.86 : W * 0.66);
        head('v-' + verdict, lines, fitAll(lines, 'ax', wmax, -0.03), vAt, big ? 0.12 : 0.08);
      }
      // ---- the cast holds the guesses up as signs (the signs ARE the buttons; real <button>s sit over them)
      const hot = [];
      const holders = Q.opts.map((o, i) => ({ o, i, x: W * g.X[i] }));
      const ko = verdict === 'low2' && !M.reduced ? τ - vAt : 0;
      const down = verdict === 'skip';
      for (const { o, i, x } of holders) {
        const id = o.who;
        const land = A.drop + i * 2 * F;
        if (M.reduced && τ < A.drop) continue;
        let o2 = { x, y: g.gtop, s: g.sc, keyline: 6, armL: 172, armR: 172 };
        const picked = pickAt(i);
        const idleH = idleHop(tq, M, { from: settle, every: 2, off: i * 0.67, h: 22 });
        if (id === 'bash') o2 = { ...o2, expr: 'determined', hop: idleH };
        if (id === 'todo') o2 = { ...o2, expr: 'triumph', t: Math.max(0, Math.floor(τ * 6)), hop: idleH };
        if (id === 'fork') o2 = { ...o2, expr: idleBlink(tq, M, 1.1, 2.6) ? 'blink' : 'smug', hop: idleH };
        if (picked != null) {
          if (id === 'bash') o2 = { ...o2, ...pose('land'), sx: 1.3, sy: 0.62, expr: 'error', armL: 100, armR: 100, hop: 0 };
          if (id === 'todo') o2 = { ...o2, expr: 'crushed', sy: 0.9, sx: 1.06, hop: 0 };
          if (id === 'fork') o2 = { ...o2, expr: τ >= picked + B(1) && τ < picked + B(1) + 2 * F ? 'blink' : 'smug', lean: -8, hop: idleHop(tq, M, { from: picked + B(2), every: 1, h: 16 }) };
        } else if (verdict === 'high') o2 = { ...o2, look: 1, expr: 'wide', hop: 0 };
        else if (verdict === 'low2') o2 = { ...o2, expr: 'wide', hop: 0 };
        if (down) o2 = { ...o2, armL: 20, armR: 20, expr: id === 'fork' ? 'side' : 'wide', flip: id === 'fork', turn: id === 'fork' ? 1 : 0, hop: 0 };
        if (!M.reduced && tq < land) { const p = clamp((tq - (A.drop - B(1))) / (land - (A.drop - B(1)))); o2 = { ...o2, ...pose('air'), hop: (H * 0.9 * (1 - p)) / g.sc }; }
        add('c-' + id, agent(id, o2));
        // the sign
        if (τ < A.signs - 2 * F) continue;
        const s1 = sign(o.label, g.ss, INK, id === 'todo' ? YEL : id === 'fork' ? PINK : PAPER);
        const bh = CAST[id].height * g.sc * (o2.sy || 1);
        const rise = M.reduced ? 0 : (1 - spring(τ - A.signs, { freq: 4, zeta: 0.45 })) * 60;
        let sq = 1, extra = '', tf2 = '';
        if (picked != null && id === 'bash') sq = M.reduced ? 0.22 : lerp(1, 0.22, clamp((τ - picked) / (2 * F)));
        if (picked != null && id === 'todo') extra = `<rect x="${(-s1.w / 2 - 10).toFixed(1)}" y="${(-s1.h * 0.6).toFixed(1)}" width="${((s1.w + 20) * (M.reduced ? 1 : clamp((τ - picked) / (2 * F)))).toFixed(1)}" height="${(s1.h * 0.16).toFixed(1)}" fill="${RED}"/>`;
        if (picked != null && id === 'fork' && !M.reduced) tf2 = `rotate(${(6 * Math.sin((τ - picked) * Math.PI * 3) * Math.exp(-(τ - picked) * 1.2)).toFixed(2)})`;
        const hopPx = (o2.hop || 0) * g.sc;
        const sy0 = g.gtop - bh - 6 + rise - hopPx;
        let off = '';
        if (ko > 0 && picked == null && ko * 4 >= 0.97) continue;
        if (ko > 0 && picked == null) off = J(Tr(ko * W * (i - 1) * 0.5, -ko * H * 0.5), `rotate(${(ko * 400 * (i % 2 ? 1 : -1)).toFixed(1)})`, `scale(${Math.max(0.001, 1 - ko * 4).toFixed(3)})`);
        if (down) { add('sign' + i, s1.svg, J(Tr(x, sy0 + bh * 0.55), 'rotate(-4)'), M.reduced ? 1 : 1 - 0.3 * clamp((τ - r.at) / 0.3)); continue; }
        add('sign' + i, s1.svg + extra, J(Tr(x, sy0), off, tf2, `scale(1 ${sq.toFixed(3)})`));
        const pickable = τ >= settle - 0.1 && !picked && (!r || r.kind === 'low1');
        if (pickable) hot.push({ i, x: x - Math.max(s1.w, 150 * g.sc) / 2, y: sy0 - s1.h, w: Math.max(s1.w, 150 * g.sc), h: g.gtop - (sy0 - s1.h) });
        // keyboard hint badge (desktop layout only)
        if (!P && pickable) {
          const bx = x - s1.w / 2 - g.ss * 0.55, by = sy0 - s1.h * 0.5, br = g.ss * 0.42;
          add('key' + i, `<circle cx="${bx.toFixed(1)}" cy="${by.toFixed(1)}" r="${br.toFixed(1)}" fill="${PAPER}" opacity="0.18"/>` + T(bx, by + br * 0.42, String(i + 1), { cls: 'monob', size: Math.max(32, br * 1.05), fill: PAPER, anchor: 'middle', ov: 'key' + i }));
        }
      }
      // the affordance: ~1.5 s after the signs are up with no input, a hint (keyboard users get the keys)
      if (!picks.length && !r && τ >= settle + 1.5) {
        const hint = st.hintKeys ? 'Press 1–3' : 'Tap a sign';
        const hsz = P ? 52 : 42;
        const hx = P ? W / 2 : W * g.X[1], hy = P ? H * 0.47 : H * 0.37;
        const hop = M.reduced ? 0 : -8 * beatKick(τ, settle + 1.5);
        add('hint', T(hx, hy, hint, { cls: 'monob', size: hsz, fill: YEL, anchor: 'middle' }), Tr(0, hop), M.reduced ? 1 : clamp((τ - settle - 1.5) / 0.3));
      }
      // spectators (desktop): GREP squints at the board, PATCH watches
      if (!P) {
        const scS = g.sc * 0.75;
        const shocked = verdict === 'low2' || verdict === 'high';
        add('c-grep', agent('grep', { x: W * 0.07, y: g.gtop, s: scS, turn: 1, keyline: 6, expr: shocked ? 'wide' : 'squint', look: Math.sin(Math.max(0, τ) / B(1) * Math.PI), crestRot: M.reduced ? 0 : 6 * Math.sin(tq * 6), hop: idleHop(tq, M, { from: settle, every: 4, off: 1, h: 14 }) }));
        add('c-patch', agent('patch', { x: W * 0.2, y: g.gtop, s: scS * 1.05, keyline: 6, expr: shocked ? 'wide' : idleBlink(tq, M, 0.5) ? 'blink' : 'neutral', look: 1, hop: idleHop(tq, M, { from: settle, every: 2, off: 1.5, h: 18 }) }));
      }
      return { ...frameOut(items, INK, PAPER, camKick(τ, M, r ? [[vAt, 6, 12]] : [])), hot };
    },
  };
}

// =========================================================================================== 5 · REVEAL (the hero)
function revealSlide(D) {
  const nine = D.hoursStr[0] === '9';
  const A = { slam: 0, nine: B(2), back: nine ? B(5) : B(3) };
  A.days = A.back + B(5);
  const dl = D.lines.daysLine;
  const n = D.days, rowsN = Math.ceil(n / 7);
  const settle = dl ? A.days + rowsN * B(0.5) + 0.3 : A.back + 0.3;
  const num = `≈ ${D.hoursStr}`;
  const heldGeom = (L) => {
    const { P, W, H } = L;
    const unit = numeral('≈', 0, 0, 50).width + 4 + numeral(D.hoursStr, 0, 0, 100).width;
    if (!P) {
      const size = Math.min(H * (dl ? 0.44 : 0.56), ((W * (dl ? 0.56 : 0.8)) / unit) * 100);
      const ax = 64, base = H * (dl ? 0.56 : 0.6);
      const hs = Math.min(170, size * 0.36);
      const c = Math.min((W * 0.3) / 7, (H * 0.56) / Math.max(1, rowsN));
      return { size, ax, base, hs, hx: 64, hy: base + hs * 1.1, ds: dl ? Math.min(110, fitSize(dl, 'ax', W * 0.5)) : 0, dx: 64, dy: H * 0.93, grid: { c, gx0: W * 0.64, gy0: H * 0.24 } };
    }
    const size = Math.min(H * 0.2, ((W * 0.9) / unit) * 100);
    const ax = W * 0.05, base = H * 0.06 + 140 + size * 0.72;
    const hs = Math.min(190, size * 0.42);
    const hy = base + hs * 1.15;
    const ds = dl ? Math.min(120, fitSize(dl, 'ax', W * 0.88)) : 0;
    const dy = hy + H * 0.04 + ds;
    const c = Math.min((W * 0.62) / 7, (H * 0.9 - (dy + H * 0.04)) / Math.max(1, rowsN));
    return { size, ax, base, hs, hx: ax, hy, ds, dx: ax, dy, grid: { c, gx0: (W - 7 * c) / 2 + c * 0.6, gy0: dy + H * 0.04 } };
  };
  return {
    id: 'reveal', label: 'The hours', title: `${num} hours`, summary: dl ? dl : `About ${D.hoursStr} hours.`, held: [`${num} hours`, dl || ''],
    settle: () => settle,
    frame(τ, L, M) {
      const { P, W, H } = L, tq = q2(τ, M);
      const { items, add } = bag();
      const impact = M.reduced ? 0 : τ >= 0 && τ < F ? 1 : τ >= F && τ < 2 * F ? 2 : 0;
      const phase = τ < (nine && !M.reduced ? A.nine : A.back) ? 'num' : τ < A.back ? 'nine' : 'held';
      const ground = impact === 1 ? YEL : impact === 2 ? INK : BLUE;
      const kick = M.reduced ? 0 : beatKick(τ, B(1));
      if (!impact) { const pat = cellPattern(L, τ, PAPER, 0.05, M.reduced ? 0.05 : 0.18); add('bpat', pat.dim); add('bpat-hot', pat.hot); }
      if (phase === 'num') {
        // ---- the hit: ≈ 994 slams in full frame, colour floods, the cast is thrown onto the digits
        const fill = impact === 1 ? INK : impact === 2 ? YEL : PINK;
        const scaleIn = M.reduced ? 1 : τ < 2 * F ? 1.16 : 1 + 0.16 * (1 - spring(τ - 2 * F, { freq: 2.4, zeta: 0.4 }));
        const pump = M.reduced ? 1 : 1 + 0.07 * kick;
        const off = M.reduced ? 12 : 4 + 12 * (1 - Math.exp(-Math.max(0, τ) * 3)) + 12 * kick;
        let boxes = [], numTf = '';
        if (!P) {
          const unit = numeral('≈', 0, 0, 50).width + 4 + numeral(D.hoursStr, 0, 0, 100).width;
          const size = Math.min(H * 0.8, ((W * 0.86) / unit) * 100);
          const aw = numeral('≈', 0, 0, size * 0.5).width, nw = numeral(D.hoursStr, 0, 0, size).width;
          const gx = (W - (aw + size * 0.04 + nw)) / 2, nx = gx + aw + size * 0.04, base = H * 0.5 + size * 0.36;
          const nn = numeral(D.hoursStr, nx, base, size, { fill });
          boxes = nn.boxes; numTf = S(W / 2, H / 2, scaleIn * pump);
          const ap = numeral('≈', gx, base - size * 0.2, size * 0.5, { fill });
          if (!impact) add('num-plate', numeral(D.hoursStr, nx, base, size, { fill: YEL }).svg + numeral('≈', gx, base - size * 0.2, size * 0.5, { fill: YEL }).svg, J(numTf, Tr(off, off * 0.6)));
          add('num', ap.svg + nn.svg, numTf);
        } else {
          const size = W * 0.62;
          const rows = [[D.hoursStr[0], 0.3, 0.44, 0], [D.hoursStr[1], 0.42, 0.65, 2 / 12], [D.hoursStr[2], 0.18, 0.86, 4 / 12]];
          let svg = '';
          rows.forEach(([d, fx, fy, delay]) => {
            if (!d) return;
            const a = M.reduced ? 0 : delay;
            if (τ < a && !impact) { boxes.push(null); return; }
            const x = W * fx, b = H * fy;
            const k = (M.reduced ? 1 : τ < a + 2 * F ? 1.16 : 1 + 0.16 * (1 - spring(τ - a - 2 * F, { freq: 2.4, zeta: 0.4 }))) * pump;
            const rr = numeral(d, x, b, size, { fill });
            svg += `<g transform="${S(x + size * 0.3, b - size * 0.36, k)}">${impact ? '' : numeral(d, x + off, b + off * 0.6, size, { fill: YEL }).svg}${rr.svg}</g>`;
            boxes.push(rr.boxes[0]);
          });
          const as = size * 0.42, axx = W * 0.04, ay = H * 0.44 - size * 0.24;
          svg = (impact ? '' : numeral('≈', axx + off * 0.6, ay + off * 0.4, as, { fill: YEL }).svg) + numeral('≈', axx, ay, as, { fill }).svg + svg;
          add('num', svg);
        }
        const sil = impact ? { silhouette: impact === 1 ? INK : YEL } : {};
        const imp = (id) => (impact ? IMPACT[id] : {});
        const [d1, d2, d4] = boxes;
        if (d1) {
          const hH = d1.bottom - d1.top;
          const pp = M.reduced ? 1 : sp(tq, 1 / 12, { freq: 3, zeta: 0.45 });
          add('patch', agent('patch', { x: d1.cx - 6, y: d1.top + hH * 0.52 + 80 * (1 - pp), s: P ? 0.44 : 0.46, expr: 'wide', mouth: 'o', armL: 150, armR: 150, ...imp('patch'), ...sil }), numTf);
        }
        if (d2) {
          const gx = P ? W * 0.86 : d2.cx + (d2.bottom - d2.top) * 0.3, gy = P ? H * 0.6 : d2.bottom - 6;
          const fall = M.reduced ? 84 : 84 * E.outBack(clamp((tq - 1 / 12) / 0.25));
          add('grep', agent('grep', { x: gx, y: gy, s: P ? 0.5 : 0.62, expr: τ < 0.5 ? 'tiny' : 'error', lean: -fall, turn: 1, flip: P, armL: 160, armR: 160, keyline: impact ? 0 : 6, ...imp('grep'), ...sil }), numTf);
        }
        if (d4) add('fork', agent('fork', { x: d4.x0 + (d4.x1 - d4.x0) * 0.42, y: d4.top + 2, s: 0.5, expr: 'smug', lean: -8, ...imp('fork'), ...sil }), numTf);
        const bigS = P ? 1.1 : 1.55;
        const p = clamp((tq - 2 * F) / (A.nine - 2 * F));
        const o = M.reduced ? null : { x: lerp(W * 1.1, W * 0.1, E.outCubic(p)), y: H * lerp(0.35, 1.0, p * p) + 40, s: bigS, ...pose(p < 0.4 ? 'launch' : 'air') };
        if (o && !impact) add('bash', agent('bash', o));
        else if (impact) add('bash', agent('bash', { x: W * 0.88, y: H * 0.45, s: bigS, ...IMPACT.bash, ...sil }));
      } else if (phase === 'nine') {
        // ---- PATCH trapped in the 9's counter: a cut-in, a slow push while it pouts on the beat
        const NINE = { cx: 421.5, cy: 467, rx: 140.5, ry: 81 };
        const size = P ? (W * 0.42) / (NINE.rx / 1000) : 2600 * (H / 1080), k = size / 1000;
        const push = 1 + 0.16 * seg(τ, A.nine, A.back, E.inOutCubic);
        const punch = (1 + 0.18 * (1 - spring(τ - A.nine, { freq: 3, zeta: 0.5 })) + 0.07 * kick) * push;
        const cx = W / 2, cy = H * (P ? 0.46 : 0.5);
        const gx = cx - NINE.cx * k, base = cy + NINE.cy * k, off = 22 + 40 * kick;
        add('nine', numeral(D.hoursStr[0], gx + off, base + off * 0.8, size, { fill: YEL }).svg + numeral(D.hoursStr[0], gx, base, size, { fill: PINK }).svg, S(cx, cy, punch));
        const rx = NINE.rx * k, ry = NINE.ry * k;
        const di = Math.floor((tq - A.nine) / B(1) + 1e-6) % 3;
        const o = [
          { sx: 1.12, sy: 0.86, armL: 84, armR: 84, expr: 'indignant', crestRot: -22 },
          { sx: 1.18, sy: 0.8, armL: 90, armR: 78, expr: 'indignant', crestRot: -30, lean: -5, look: 0.4 },
          { sx: 1.08, sy: 0.9, armL: 80, armR: 88, expr: 'determined', mouth: 'pout', crestRot: -16, lean: 4, look: -0.5, lookY: -0.3 },
        ][Math.max(0, di)];
        add('patch9', `<clipPath id="nine-ctr"><ellipse cx="${cx}" cy="${cy}" rx="${rx.toFixed(1)}" ry="${ry.toFixed(1)}"/></clipPath><g clip-path="url(#nine-ctr)"><rect x="${(cx - rx).toFixed(1)}" y="${(cy - ry).toFixed(1)}" width="${(rx * 2).toFixed(1)}" height="${(ry * 2).toFixed(1)}" fill="${BLUE}"/>${agent('patch', { x: cx + 6, y: cy + ry + 6, s: 2.55 * (size / 2600), cu: true, ...o })}</g>`, S(cx, cy, punch));
      } else {
        // ---- the held composition: ≈ 994 / hours, then "That's ≈ 41 days." with the 41-cell grid completing
        const G = heldGeom(L);
        const pump = M.reduced ? 1 : 1 + 0.025 * kick;
        const aw = numeral('≈', 0, 0, G.size * 0.5).width;
        const nx = G.ax + aw + G.size * 0.04;
        const cut = M.reduced ? 1 : landOver(τ, A.back, 0.06);
        const mis = plate(τ, M, [A.back], 14) + 4 * kick;
        const nn = numeral(D.hoursStr, nx, G.base, G.size, { fill: PINK });
        const plateSvg = numeral(D.hoursStr, nx, G.base, G.size, { fill: YEL }).svg + numeral('≈', G.ax, G.base - G.size * 0.2, G.size * 0.5, { fill: YEL }).svg;
        const numTf = S(G.ax + nn.width / 2, G.base - G.size * 0.36, cut * pump);
        add('num-plate', plateSvg, J(numTf, Tr(mis, mis * 0.6)));
        add('num', numeral('≈', G.ax, G.base - G.size * 0.2, G.size * 0.5, { fill: PINK }).svg + nn.svg, numTf);
        const ha = arrive(τ, A.back, M, 0.08);
        if (ha) add('hours', T(G.hx, G.hy, 'hours', { cls: 'ax', size: G.hs, fill: PAPER, ls: -0.02 }), S(G.hx, G.hy - G.hs * 0.35, ha.s), ha.op);
        // the cast in the held frame: PATCH still stuck in the 9, FORK smug on the last digit
        const [d1] = nn.boxes, dl4 = nn.boxes[nn.boxes.length - 1];
        if (d1 && nine) {
          const k = G.size / 1000, NINE = { cx: 421.5, cy: 467, rx: 140.5 };
          const ccx = nx + NINE.cx * k - (numeral('9', 0, 0, G.size).boxes[0].x0 - 0) * 0, ccy = G.base - NINE.cy * k;
          const di = M.reduced ? 0 : Math.floor((tq - A.back) / B(2) + 1e-6) % 3;
          const o = [{ expr: 'indignant', crestRot: -22, armL: 84, armR: 84 }, { expr: 'indignant', crestRot: -30, lean: -5, armL: 90, armR: 78 }, { expr: 'determined', mouth: 'pout', crestRot: -16, lean: 4, armL: 80, armR: 88 }][Math.max(0, di)];
          add('patch', agent('patch', { x: ccx + 2, y: ccy + NINE.rx * k * 0.52, s: (NINE.rx * k * 1.6) / 192, ...o }), numTf);
        }
        if (dl4) add('fork', agent('fork', { x: dl4.x0 + (dl4.x1 - dl4.x0) * 0.45, y: dl4.top + 2, s: (P ? 0.42 : 0.5) * (G.size / 450), expr: idleBlink(tq, M, 0.4, 2.8) ? 'blink' : 'smug', lean: -8, hop: idleHop(tq, M, { from: A.back + 1, every: 4, h: 18 }) }), numTf);
        if (dl) {
          const da = arrive(τ, A.days, M, 0.06);
          if (da) add('d-line', T(G.dx, G.dy, dl, { cls: 'ax', size: G.ds, fill: PAPER }), S(G.dx, G.dy, da.s * (M.reduced ? 1 : 1 + 0.02 * kick)), da.op);
          const g = G.grid, rowT = B(0.5);
          if (τ >= A.days - 2 * F) {
            const row = M.reduced ? rowsN : Math.min(rowsN, Math.floor((τ - A.days) / rowT + 1e-6) + 1);
            const inRow = M.reduced ? 7 : Math.min(7, Math.floor(((τ - A.days) % rowT) / F) + 1);
            const lit = M.reduced || τ - A.days >= rowsN * rowT ? n : τ < A.days ? 0 : Math.min(n, (row - 1) * 7 + inRow);
            let on = '', offc = '';
            for (let i = 0; i < n; i++) { const p = cellPath(g.gx0 + (i % 7) * g.c, g.gy0 + Math.floor(i / 7) * g.c, g.c * 0.82, g.c * 0.82); if (i < lit) on += p; else offc += p; }
            const gp = M.reduced ? 1 : 1 + 0.03 * kick + (τ >= A.days && τ < A.days + 0.4 ? 0.1 * Math.exp(-(τ - A.days) * 10) : 0);
            add('d-cells', `<path d="${offc}" fill="${PAPER}" opacity="0.18"/><path d="${on}" fill="${YEL}"/>`, S(g.gx0 + 3.5 * g.c, g.gy0 + (rowsN * g.c) / 2, gp));
            const done = lit >= n;
            const uu = uOf(L);
            const ry = g.gy0 + (Math.min(row, rowsN) - 1) * g.c + g.c * 0.82;
            const sweep = M.reduced ? 0 : ((τ - A.days) % rowT) / rowT;
            if (!P) {
              add('grep', agent('grep', { keyline: 5, x: g.gx0 - g.c * 0.62, y: done ? g.gy0 + rowsN * g.c : ry, s: 0.56 * uu, expr: done ? (idleBlink(tq, M, 0.2) ? 'blink' : 'happy') : 'squint', turn: 1, look: done ? Math.sin(τ * 1.7) : -1 + 2 * sweep, hop: done ? idleHop(tq, M, { from: settle, every: 2, off: 1, h: 20 }) : 0 }));
              add('todo', agent('todo', { x: W * 0.87, y: H * 0.99, s: 0.86 * uu, expr: done ? 'triumph' : 'determined', armR: Math.floor((τ - A.days) / rowT) % 2 ? 160 : 40, hop: done ? idleHop(tq, M, { from: settle, every: 2, h: 30 }) : M.reduced ? 0 : 50 * Math.sin(Math.PI * clamp(((τ - A.days) % rowT) / rowT)), cu: true }));
            } else {
              const gb = g.gy0 + rowsN * g.c;
              add('todo', agent('todo', { x: W * 0.84, y: Math.min(H - 10, gb + 236 * 0.7 * uu + 30), s: 0.7 * uu, expr: done ? 'triumph' : 'determined', armR: Math.floor((τ - A.days) / rowT) % 2 ? 160 : 40, hop: done ? idleHop(tq, M, { from: settle, every: 2, h: 30 }) : 0 }));
              add('grep', agent('grep', { keyline: 5, x: W * 0.22, y: Math.min(H - 10, gb + 300 * 0.62 * uu + 30), s: 0.62 * uu, expr: done ? 'happy' : 'squint', turn: 1, look: 1, hop: done ? idleHop(tq, M, { from: settle, every: 2, off: 1, h: 20 }) : 0 }));
            }
          }
        }
      }
      const groundOut = !impact && !M.reduced && kick > 0 && phase !== 'held' ? mixHex(BLUE, '#FFFFFF', 0.11 * kick) : ground;
      return { ...frameOut(items, groundOut, impact === 1 ? INK : PAPER, camKick(τ, M, [[0, 30, 6], [A.back, 5, 12]])), impact };
    },
  };
}

// =========================================================================================== 6 · SO CLOSE (the joke)
function soCloseSlide(D) {
  const A = { field: 0, six: 0, bash: B(2), close: B(3) }; // music: "Six short" tap at 0, "So close" stab at 1 s
  const gap = Math.max(0, 1000 - D.hoursR);
  const line = D.lines.gap;
  return {
    id: 'soclose', label: 'So close', title: line, summary: 'So close.', held: [line, 'So close.'],
    settle: () => A.close + 0.3,
    cues: () => [{ name: 'soclose', at: A.close }],
    frame(τ, L, M) {
      const { P, W, H } = L, tq = q2(τ, M);
      const { items, add } = bag();
      const pat = cellPattern(L, τ, PAPER, 0.04, M.reduced ? 0.04 : 0.09); add('bpat', pat.dim); add('bpat-hot', pat.hot);
      // ---- the line
      const lines = P ? (line.includes(' of ') ? [line.split(' of ')[0] + ' of', line.split(' of ')[1]] : wrap(line, 2)) : [line];
      const ls = P ? fitAll(lines, 'ax', W * 0.88, 0, 170) : Math.min(130, fitSize(line, 'ax', W * 0.74));
      const lx = P ? 48 : 64, ly0 = H * 0.04 + ls * 0.8;
      const la = arrive(τ, A.six, M, 0.12);
      if (la) add('f-line', lines.map((l, i) => T(lx, ly0 + i * ls * 1.08, l, { cls: 'ax', size: ls, fill: PAPER })).join(''), S(lx, ly0, la.s), la.op);
      const lyEnd = ly0 + (lines.length - 1) * ls * 1.08;
      // ---- the 1,000-cell field: the hours pour in on 16ths, the gap stays empty and blinks on the beat
      const cols = P ? 25 : 50, rows = 1000 / cols;
      const gx = P ? 40 : 64, gw = W - gx * 2, gy = lyEnd + H * (P ? 0.04 : 0.06), gh = H * (P ? 0.36 : 0.34);
      const cw = gw / cols, ch = gh / rows;
      const filled = M.reduced ? D.hoursR : Math.round(D.hoursR * E.outCubic(clamp(Math.floor(Math.max(0, τ) / B(0.25)) * B(0.25) / B(1.5))));
      let on = '', emp = '';
      for (let i = 0; i < 1000; i++) { const r = Math.floor(i / cols), c = i % cols; const p = cellPath(gx + c * cw, gy + r * ch, cw * 0.78, ch * 0.78); if (i < filled) on += p; else if (i >= D.hoursR) emp += p; }
      const blink = M.reduced || τ < A.six || Math.floor((τ - A.six) / B(1)) % 2 === 0;
      add('f-cells', `<path d="${on}" fill="${PINK}"/>`);
      if (D.precise) add('f-empty', `<path d="${emp}" fill="none" stroke="${PAPER}" stroke-width="4"/>`, '', blink ? 1 : 0.35);
      else add('f-empty', `<path d="${emp}" fill="${PAPER}" opacity="0.14"/>`);
      // ---- BASH's close-up rises into frame and says it
      const sizeK = P ? (W * 0.56) / 206 : (H * 0.42) / 190;
      const bx = W * (P ? 0.3 : 0.2), by = H * 1.02;
      if (τ >= A.bash - 2 * F || M.reduced) {
        if (!(M.reduced && τ < A.bash)) {
          const rise = M.reduced ? 0 : (1 - spring(τ - A.bash + 2 * F, { freq: 2.6, zeta: 0.6 })) * H * 0.4;
          const second = M.reduced ? true : tq >= A.close;
          const alt = !M.reduced && τ > A.close + 1.5 && Math.floor((tq - A.close) / B(8)) % 2 === 1;
          let o = { x: bx, y: by + Math.max(0, rise), s: sizeK, ...pose(second && !alt ? 'soClose2' : 'soClose'), droop: second ? 6 : 3, point: 0, armL: 0, armR: 0, turn: 0.2, cu: true, look: 0.5, lookY: -0.2, ...breath(tq, M, 0.012, 8) };
          if (idleBlink(tq, M, 0.6, 3.4)) o = { ...o, expr: 'blink' };
          add('bash', noFrontArm(agent('bash', o)));
        }
      }
      const ca = arrive(τ, A.close, M, 0.06);
      if (ca) {
        const cs = P ? fitSize('So close.', 'ax', W * 0.82) : Math.min(220, fitSize('So close.', 'ax', W * 0.5));
        const cx = P ? 48 : W * 0.44, cy = P ? H * 0.715 : H * 0.92;
        add('c-line', T(cx, cy, 'So close.', { cls: 'ax', size: cs, fill: PAPER, ls: -0.02 }), S(cx, cy - cs * 0.35, ca.s), ca.op);
      }
      return frameOut(items, BLUE, PAPER, camKick(τ, M, [[A.close, 4, 12]]));
    },
  };
}

// =========================================================================================== 7 · THE NIGHT
const mins = (s) => { const [h, m] = s.split(':').map(Number); return h * 60 + m; };
// music: cord click at 0, the turn at ⅓ s, quiet ticks on the beat; the hours land on every other beat from bar 3, 03:58 on bar 6
export const NIGHT_DEFAULT = { lights: B(1), stage: B(2), header: B(2), run: B(4), hours: [B(8), B(10), B(12), B(14), B(16), B(18)], shutter: B(20), more: B(24) };
function nightKnots(D, s) {
  const start = mins(D.night.start), total = D.night.minutes;
  const toHour = (60 - (start % 60)) % 60 || 60;
  const hourEls = [0, 1, 2, 3, 4, 5].map((k) => toHour + 60 * k).filter((v) => v < total);
  return { total, knots: [[s.run, 0], ...hourEls.map((v, i) => [s.hours[i], v]), [s.shutter - 0.1, total - 1], [s.shutter, total]], hits: hourEls.map((_, i) => s.hours[i]) };
}
function nightElapsed(t, K) {
  const k = K.knots;
  if (t <= k[0][0]) return 0;
  for (let i = 1; i < k.length; i++) if (t < k[i][0]) { const [a, va] = k[i - 1], [b, vb] = k[i]; return va + (vb - va) * E.inOutCubic((t - a) / (b - a)); }
  return K.total;
}
export function clockGeom(L) {
  const { P, W, H } = L;
  const size = P ? W * 0.25 : H * 0.27, base = P ? H * 0.34 : H * 0.46;
  const cell = size * 0.78, colW = size * 0.3, capH = 0.736 * size;
  return { cx: W / 2, size, base, cell, colW, capH, total4: cell * 4 + colW };
}
export function clockSvg(G, hhmm, fill, { hourSquash = 1, minuteStretch = 0, colonOn = true } = {}) {
  let x = G.cx - G.total4 / 2, parts = '';
  const glyph = (ch, xx, syy = 1) => { const w = numeral(ch, 0, 0, G.size).width; const g = numeral(ch, xx + (G.cell - w) / 2, G.base, G.size, { fill }).svg; return syy === 1 ? g : `<g transform="translate(0 ${(G.base - G.capH / 2).toFixed(1)}) scale(1 ${syy}) translate(0 ${(-(G.base - G.capH / 2)).toFixed(1)})">${g}</g>`; };
  const d = hhmm.replace(':', '');
  for (let i = 0; i < 4; i++) {
    if (i === 2) { const cx = x + G.colW / 2, bw = G.size * 0.1, bh = G.size * 0.155; if (colonOn) parts += rect(cx - bw / 2, G.base - G.capH * 0.78, bw, bh, fill) + rect(cx - bw / 2, G.base - G.capH * 0.36, bw, bh, fill); x += G.colW; }
    parts += glyph(d[i], x, i < 2 ? hourSquash : minuteStretch && i >= 2 ? minuteStretch : 1);
    x += G.cell;
  }
  return parts;
}
const OFF_ORDER = ['todo', 'patch', 'grep', 'bash'];
const CONTACT = '#121436', OFF_EYE = '#353B86';
const angleTo = (x, y, L) => (Math.atan2(L.y - y, L.x - x) * 180) / Math.PI;
export function sixRow(L, n) {
  const { P, W, H } = L;
  const c = P ? 110 : 96, gap = P ? 18 : 16;
  const w = n * c + (n - 1) * gap;
  return { x: P ? (W - w) / 2 : W * 0.6 - w / 2 + 40, y: P ? H * 0.5 : H * 0.72, c, gap, w };
}
function nightSlide(D) {
  const gapN = 1000 - D.hoursR;
  const more = D.lines.more;
  const sOf = (st) => st.sched || NIGHT_DEFAULT;
  const pad = (n) => String(n).padStart(2, '0');
  return {
    id: 'night', label: 'The longest night', title: D.lines.night,
    summary: `${D.nightHeader.replace('→', 'to')}. ${D.night.start} to ${D.night.end}.${more ? ' ' + more.join(' ') : ''}`,
    held: [more ? more.join(' ') : `${D.lines.night} ${D.nightHeader}`, D.night.end],
    settle: (st) => (more ? sOf(st).more + 0.3 : sOf(st).shutter + 0.5),
    cues: (st) => [{ name: 'shutter', at: sOf(st).shutter }],
    frame(τ, L, M, st) {
      const s = sOf(st);
      const { P, W, H } = L, tq = q2(τ, M), uP = uOf(L);
      const { items, add } = bag();
      const K = nightKnots(D, s);
      const cordX = W * (P ? 0.93 : 0.95);
      if (τ < s.lights) {
        // the cord drops in; FORK pulls it on the hit
        const pull = M.reduced ? 1 : seg(τ, -B(0.4), 0, E.inCubic);
        const len = (H - 266 * 0.9 * uP - 40) * clamp((τ + 0.3) / (3 * F)) + 80 * pull;
        add('cord', `<rect x="${(cordX - 3).toFixed(1)}" y="-10" width="6" height="${(len + 10).toFixed(1)}" fill="${PAPER}"/><circle cx="${cordX}" cy="${(len + 14).toFixed(1)}" r="16" fill="${PAPER}"/>`);
        add('fork-cord', agent('fork', { x: cordX - 30 * uP, y: len + 20 + 266 * 0.9 * uP, s: 0.9 * uP, expr: pull > 0 ? 'determined' : 'smug', armL: 175, armR: 10, flip: true, sy: 1 - 0.12 * pull, sx: 1 + 0.08 * pull }));
        return frameOut(items, mixHex(BLUE, NIGHT, 0.5), PAPER);
      }
      if (τ < s.stage) {
        // lights down: BASH sits as one flat navy silhouette (carried over from "So close."), the cord swings
        const k = (H * (P ? 0.3 : 0.42)) / 190;
        add('bash', noFrontArm(agent('bash', { x: W * (P ? 0.3 : 0.2), y: H * 1.02, s: P ? (W * 0.56) / 206 : k, ...pose('soClose2'), droop: 6, point: 0, armL: 0, armR: 0, turn: 0.2, silhouette: '#15183F' })));
        const sw = M.reduced ? 0 : 10 * Math.sin((τ - s.lights) * 18) * Math.exp(-(τ - s.lights) * 4);
        add('cord', `<rect x="${(cordX - 3).toFixed(1)}" y="-10" width="6" height="${(H - 266 * 0.9 * uP + 60).toFixed(1)}" fill="${PAPER}" opacity="0.5"/>`, `rotate(${sw.toFixed(2)} ${cordX} 0)`);
        return frameOut(items, DARK, YEL);
      }
      const settleT = more ? s.more : s.shutter;
      const truck = M.reduced ? 0 : τ < settleT + 0.5 ? lerp(P ? 24 : 50, P ? -24 : -50, seg(τ, s.stage, settleT + 0.5, E.inOutCubic)) : (P ? -24 : -50) + (P ? 10 : 18) * Math.sin((τ - settleT - 0.5) * 0.5);
      const par = (f) => Tr(truck * f, 0);
      const G = clockGeom(L);
      const Lk = { x: G.cx, y: G.base - G.size * 0.36 };
      const el = nightElapsed(τ, K);
      const hitsDone = K.hits.filter((a) => tq >= a).length;
      const snap = τ >= s.shutter;
      // the riso-yellow halftone pool; it tightens with each hour and breathes in the hold
      {
        const br = M.reduced || !snap ? 1 : 1 + 0.015 * Math.sin(τ * 2);
        const rx = (P ? W * 0.5 : W * 0.42) * (1 - 0.06 * hitsDone) * br, ry = (P ? H * 0.16 : H * 0.24) * (1 - 0.06 * hitsDone) * br;
        const cxp = W / 2, cyp = P ? H * 0.74 : H * 0.82, stepD = P ? 30 : 34;
        let dots = '';
        for (let yy = cyp - ry; yy <= cyp + ry; yy += stepD * 0.6) for (let xx = cxp - rx; xx <= cxp + rx; xx += stepD) {
          const q = ((xx - cxp) / rx) ** 2 + ((yy - cyp) / ry) ** 2;
          if (q > 1) continue;
          const r = (1 - q) * stepD * 0.24;
          if (r > 0.8) dots += `M${(xx + r).toFixed(1)} ${yy.toFixed(1)}a${r.toFixed(1)} ${r.toFixed(1)} 0 1 0 ${(-2 * r).toFixed(1)} 0a${r.toFixed(1)} ${r.toFixed(1)} 0 1 0 ${(2 * r).toFixed(1)} 0`;
        }
        add('pool', `<path d="${dots}" fill="${YEL}"/>`, par(0.6), M.reduced ? 1 : clamp((τ - s.stage) / 0.12));
      }
      const SEATS = P
        ? { grep: [0.2, 0.66, 0.95], patch: [0.8, 0.66, 0.95], todo: [0.16, 0.9, 1.3], bash: [0.82, 0.92, 1.35], fork: [0.5, 0.8, 1.15] }
        : { grep: [0.3, 0.76, 0.95], patch: [0.72, 0.76, 0.95], todo: [0.1, 1.0, 1.35], bash: [0.9, 1.0, 1.4], fork: [0.5, 0.94, 1.1] };
      const snapNow = snap && τ < s.shutter + 0.5;
      const order = Object.keys(SEATS).sort((a, b) => SEATS[a][1] - SEATS[b][1]);
      for (const id of order) {
        const [fx, fy, sc0] = SEATS[id];
        const o = { x: W * fx, y: H * fy, s: sc0 * uP, cam: 'high', flip: fx > 0.5 };
        const ang = angleTo(o.x, o.y - CAST[id].height * o.s * 0.5, Lk);
        if (id === 'fork') {
          let d = { ...FORK_DARK[tq >= s.hours[5] ? 1 : 0], acc: ['baton'], armR: snapNow ? 160 : 130 - (M.reduced || snap ? 0 : 20 * beatKick(τ, s.run, s.shutter)), armL: 30, turn: 0.5, colorway: { color: INK, shade: '#2C2C36', eye: YEL } };
          if (snapNow) d = { ...d, expr: 'snap' };
          else if (snap && idleBlink(tq, M, 0.3, 2.9)) d = { ...d, expr: 'blink' };
          add('c-fork', agent('fork', { ...o, contact: CONTACT, ...d, lit: { angle: ang, k: d.litK ?? 0.8, shadow: '#0A0A12' } }), par(1));
          continue;
        }
        const idx = OFF_ORDER.indexOf(id), hourAt = K.hits[idx] ?? 99;
        let di = M.reduced ? (τ >= hourAt ? 3 : 0) : tq >= hourAt ? Math.min(3, 1 + Math.floor((tq - hourAt) * 12 + 1e-6)) : 0;
        if (snap) di = 3;
        const d = SWITCH_OFF[id][di];
        const sleepBr = snap && !snapNow ? breath(tq, M, 0.02, 8, idx) : {};
        let svg;
        if (snapNow) svg = agent(id, { ...o, ...d, expr: 'snap', mouth: '', lookY: -0.2, lit: { angle: ang, k: 0 }, eyeColor: PAPER, contact: CONTACT });
        else svg = agent(id, { ...o, ...d, ...sleepBr, t: Math.max(0, Math.floor(τ * 6)), lit: { angle: ang, k: d.litK }, eyeColor: d.litK === 0 ? OFF_EYE : undefined, contact: CONTACT });
        add('c-' + id, svg, par(id === 'bash' || id === 'todo' ? 1.5 : 1));
      }
      // ---- the clock: a real reel. Minutes blur between hits; each hour change is a shallow flip + knock on its beat; 03:58 slams
      {
        const invert = !M.reduced && τ >= s.shutter && τ < s.shutter + 2 * F;
        const fill = invert ? NIGHT : YEL;
        const startM = mins(D.night.start), mNow = startM + el;
        let hh = Math.floor(mNow / 60) % 24, mm = Math.min(59, Math.floor(mNow - Math.floor(mNow / 60) * 60 + 1e-6));
        const mRate = (nightElapsed(τ + F, K) - el) * 30;
        const hitNow = K.hits.find((a) => τ >= a && τ < a + 2 * F);
        const fast = !M.reduced && mRate > 40 && τ >= s.run && τ < s.shutter - 0.1;
        if (fast) { const t8 = Math.floor(τ / B(0.5) + 1e-6) * B(0.5); const m8 = startM + nightElapsed(t8, K); mm = Math.floor(m8 - Math.floor(m8 / 60) * 60); }
        if (snap) { hh = mins(D.night.end) / 60 | 0; mm = mins(D.night.end) % 60; }
        let parts = invert ? rect(G.cx - G.total4 * 0.62, G.base - G.capH * 1.35, G.total4 * 1.24, G.capH * 1.7, YEL) : '';
        const colonOn = true; // a blinking colon read as "03 58" in stills
        parts += clockSvg(G, `${pad(hh)}:${pad(mm)}`, fill, { hourSquash: hitNow && !M.reduced ? 0.72 : 1, minuteStretch: fast ? 1.25 : 0, colonOn });
        let knock = 0;
        for (const a of K.hits) if (τ >= a && τ < a + 0.3) knock = 0.1 * Math.exp(-(τ - a) * 12);
        if (τ >= s.shutter) knock = 0.05 * (1 - spring(τ - s.shutter, { freq: 4, zeta: 0.5 }));
        const ca = M.reduced ? 1 : clamp((τ - s.stage) / 0.12);
        add('clock', parts, J(par(0.35), S(G.cx, G.base - G.size * 0.36, 1 + (M.reduced ? 0 : knock))), ca);
      }
      // ---- the six hour-cells: the real night fills one per hour; after 03:58 they become the hatched ghost of "one more night"
      if (D.oneMoreNight) {
        const cs = P ? 96 : 76, gp = 14, w0 = gapN * cs + (gapN - 1) * gp;
        const ox = G.cx - w0 / 2, oy = G.base + G.size * 0.3;
        const ghost = τ >= (more ? s.more : s.shutter);
        const filled = snap ? gapN : Math.min(gapN, hitsDone);
        const hatch = (x0, y0, c) => { let d = ''; for (let q = 1; q <= 4; q++) { const a = (c * q) / 5; d += `M${(x0 + a).toFixed(1)} ${y0.toFixed(1)}L${x0.toFixed(1)} ${(y0 + a).toFixed(1)}M${(x0 + c).toFixed(1)} ${(y0 + a).toFixed(1)}L${(x0 + a).toFixed(1)} ${(y0 + c).toFixed(1)}`; } return `<path d="${d}" stroke="${YEL}" stroke-width="${(c * 0.07).toFixed(1)}" fill="none"/>`; };
        let e = '';
        for (let i = 0; i < gapN; i++) {
          const xx = ox + i * (cs + gp);
          const hitT = K.hits[Math.min(i, K.hits.length - 1)];
          const pop = !M.reduced && i === filled - 1 && !snap && τ - hitT < 0.4 ? 1 + 0.3 * Math.exp(-(τ - hitT) * 10) : 1;
          const inner = i < filled ? (ghost ? hatch(xx, oy, cs) : rect(xx, oy, cs, cs, YEL)) : '';
          e += `<g transform="${S(xx + cs / 2, oy + cs / 2, pop) || 'translate(0 0)'}">${inner}<rect x="${xx.toFixed(1)}" y="${oy.toFixed(1)}" width="${cs.toFixed(1)}" height="${cs.toFixed(1)}" fill="none" stroke="${i < filled ? YEL : PAPER}" stroke-width="5"${ghost ? ` stroke-dasharray="${(cs * 0.18).toFixed(1)} ${(cs * 0.1).toFixed(1)}"` : ''}/></g>`;
        }
        add('six', e, par(0.35), M.reduced ? 1 : clamp((τ - s.stage) / 0.12));
      }
      // ---- words: "Your longest night." + the date line hold through the whole reel; only after 03:58, the hypothetical
      const tx = P ? 48 : 64, ty = P ? H * 0.06 + 40 : H * 0.05 + 60;
      const s1 = P ? fitSize('Your longest night.', 'ax112', W - 96) : 76, ms = P ? 44 : 40;
      if (!more || τ < s.more) {
        const a = arrive(τ, s.header, M, 0.05);
        if (a) add('w1', T(tx, ty + s1 * 0.4, D.lines.night, { cls: 'ax112', size: s1, fill: PAPER }) + (D.nightHeader ? T(tx, ty + s1 * 1.0 + ms * 1.3, D.nightHeader, { cls: 'monob', size: ms, fill: PAPER }) : ''), S(tx, ty, a.s), a.op);
      } else {
        const s2 = P ? fitAll(more, 'ax112', W - 96) : fitSize(more[0], 'ax112', W * 0.5);
        const a = arrive(τ, s.more, M, 0.05);
        add('w2', T(tx, ty + s2 * 0.4, more[0], { cls: 'ax112', size: s2, fill: PAPER }) + T(tx, ty + s2 * 1.5, more[1], { cls: 'ax112', size: s2, fill: YEL }), S(tx, ty, a.s), a.op);
      }
      return frameOut(items, NIGHT, PAPER, camKick(τ, M, [[s.shutter, 10, 10], [s.stage, 4, 12]]));
    },
  };
}

// =========================================================================================== 8 · TALK (the cliffhanger and share frame)
function endLayout(L, D) {
  const { P, W, H } = L;
  const talk = D.lines.talk;
  const [pre, b] = talk.includes(' about ') ? [talk.split(' about ')[0] + ' about', talk.split(' about ')[1]] : [talk.replace(/\.$/, ''), null];
  if (P) {
    const lines = b ? [['We need', PAPER], ['to talk about', PAPER], [b, YEL]] : [['We need', PAPER], ['to talk.', YEL]];
    const ls = fitSize(b ? 'to talk about' : 'We need', 'ax', W * 0.86);
    const x = 48, y0 = H * 0.44;
    const L2 = lines.map(([s, f], i) => [s, x, y0 + ls * (i === 2 ? 2.2 : i * 1.05), f]);
    const last = L2[L2.length - 1];
    return { ls, lines: L2, last: [last[1], last[2], last[0]], eyes: [W * 0.5, H * 0.14 + 75 * 12 * (W / 1080), 12 * (W / 1080)], hanko: [W * 0.68, H * 0.75, W * 0.42], mark: [48, H - 70, 44] };
  }
  const ls = fitSize('We need to talk', 'ax', W * 0.66);
  const x = W * 0.06, y0 = H * 0.42;
  if (!b) return { ls, lines: [['We need', x, y0, PAPER], ['to talk.', x, y0 + ls * 1.02, YEL]], last: [x, y0 + ls * 1.02, 'to talk.'], eyes: [W * 0.84, H * 0.2 + 75 * 8 * (H / 1080), 8 * (H / 1080)], hanko: [W * 0.8, H * 0.7, H * 0.3], mark: [x, H - 54, 36] };
  const wa = measure('about ', 'ax', ls) + ls * 0.1;
  return { ls, lines: [['We need to talk', x, y0, PAPER], ['about', x, y0 + ls * 1.02, PAPER], [b, x + wa, y0 + ls * 1.02, YEL]], last: [x + wa, y0 + ls * 1.02, b], eyes: [W * 0.84, H * 0.2 + 75 * 8 * (H / 1080), 8 * (H / 1080)], hanko: [W * 0.8, H * 0.7, H * 0.3], mark: [x, H - 54, 36] };
}
function endCursor(L, D) {
  const lay = endLayout(L, D);
  const [x, y, str] = lay.last;
  const w = lay.ls * 0.42, h = lay.ls * 0.74;
  return { x: x + measure(str, 'ax', lay.ls) + lay.ls * 0.12, y, w, h };
}
function talkSlide(D) {
  // music: the shutter at 0 (03:58 slams one last time), the hanko stinger at 1 s, then a quiet A6/9 bed
  const A = { shut: 0, collapse: B(1.5), stamp: B(3), mark: B(7) };
  const mark = 'coauthored · npx coauthored';
  return {
    id: 'talk', label: 'We need to talk', title: D.lines.talk, summary: mark, held: [D.lines.talk, mark],
    settle: () => A.mark + 0.3,
    cues: () => [{ name: 'stinger', at: A.stamp }],
    frame(τ, L, M) {
      const { W, H } = L, tq = q2(τ, M);
      const { items, add } = bag();
      const lay = endLayout(L, D), cur = endCursor(L, D);
      if (τ < A.stamp) {
        // 03:58 holds on the shutter, then (match cut) its digits collapse into the user's cursor for the stinger
        if (D.night && !M.reduced) {
          const G = clockGeom(L);
          const p = E.inCubic(clamp((τ - A.collapse) / (A.stamp - A.collapse)));
          const sx = lerp(1, cur.w / G.total4, p), syy = lerp(1, cur.h / G.capH, p);
          const cxN = lerp(G.cx, cur.x + cur.w / 2, p), cyN = lerp(G.base - G.capH / 2, cur.y - cur.h / 2, p);
          const knock = τ >= 0 && τ < 0.4 ? 0.06 * Math.exp(-τ * 10) : 0;
          const invert = τ >= 0 && τ < 2 * F;
          const parts = (invert ? rect(G.cx - G.total4 * 0.62, G.base - G.capH * 1.35, G.total4 * 1.24, G.capH * 1.7, YEL) : '') +
            (p > 0.6 ? rect(G.cx - G.total4 / 2, G.base - G.capH, G.total4, G.capH, mixHex(YEL, PINK, (p - 0.6) / 0.4)) : clockSvg(G, D.night.end, invert ? DARK : YEL));
          add('clock', parts, `translate(${cxN.toFixed(1)} ${cyN.toFixed(1)}) scale(${(sx * (1 + knock)).toFixed(4)} ${(syy * (1 + knock)).toFixed(4)}) translate(${(-G.cx).toFixed(1)} ${(-(G.base - G.capH / 2)).toFixed(1)})`);
          add('fork-eyes', agent('fork', { x: lay.eyes[0], y: lay.eyes[1], s: lay.eyes[2], ...FORK_TURN[Math.min(3, Math.max(0, Math.floor(tq / B(0.75))))], sit: true, eyesOnly: true, eyeColor: YEL }), '', clamp((τ - A.collapse) / B(1.5)));
        }
        if (!(M.reduced && τ >= 0)) return frameOut(items, DARK, PAPER, camKick(τ, M, [[0, 6, 12]]));
      }
      const t2 = τ - A.stamp;
      const op = M.reduced ? clamp(τ / 0.3) : 1;
      add('talk', lay.lines.map(([str, x, y, fill]) => T(x, y, str, { cls: 'ax', size: lay.ls, fill })).join(''), '', op);
      const on = M.reduced || Math.floor(Math.max(0, t2) / B(1) + 1e-6) % 2 === 0;
      add('cursor', `<rect x="${cur.x.toFixed(1)}" y="${(cur.y - cur.h).toFixed(1)}" width="${cur.w.toFixed(1)}" height="${cur.h.toFixed(1)}" fill="${PINK}"/>`, '', on ? op : 0);
      const fblink = !M.reduced && ((t2 >= 0 && t2 < 2 * F) || (t2 >= B(4) && t2 < B(4) + 2 * F) || (t2 > 2 && (t2 % B(8)) < 2 * F) || (t2 > 2 && ((t2 + B(2)) % B(16)) < 2 * F));
      add('fork-eyes', agent('fork', { x: lay.eyes[0], y: lay.eyes[1], s: lay.eyes[2], ...FORK_TURN[3], sit: true, eyesOnly: true, eyeColor: YEL, look: M.reduced ? 0 : 0.25 * Math.sin(tq * 0.9), ...(fblink ? { expr: 'blink' } : {}) }), '', op);
      const hs = lay.hanko[2], stamp = M.reduced ? 1 : 1 + 0.5 * (1 - spring(Math.max(0, t2), { freq: 4, zeta: 0.55 }));
      const hk = `<rect x="${(-hs / 2).toFixed(1)}" y="${(-hs / 2).toFixed(1)}" width="${hs.toFixed(1)}" height="${hs.toFixed(1)}" rx="${(hs * 0.08).toFixed(1)}" fill="${RED}"/><rect x="${(-hs * 0.42).toFixed(1)}" y="${(-hs * 0.42).toFixed(1)}" width="${(hs * 0.84).toFixed(1)}" height="${(hs * 0.84).toFixed(1)}" fill="none" stroke="${DARK}" stroke-width="${(hs * 0.03).toFixed(1)}"/>` +
        [['話', -0.19, -0.04], ['が', 0.19, -0.04], ['あ', -0.19, 0.34], ['る', 0.19, 0.34]].map(([c, dx, dy]) => `<text class="dela" x="${(dx * hs).toFixed(1)}" y="${(dy * hs).toFixed(1)}" font-size="${(hs * 0.32).toFixed(1)}" fill="${DARK}" text-anchor="middle" lang="ja" data-ov="hanko">${c}</text>`).join('');
      add('hanko', hk, `translate(${lay.hanko[0].toFixed(1)} ${lay.hanko[1].toFixed(1)}) rotate(-8) scale(${stamp.toFixed(3)})`, op);
      const ma = arrive(τ, A.mark, M, 0.04);
      if (ma) add('mark', T(lay.mark[0], lay.mark[1], mark, { cls: 'monob', size: lay.mark[2], fill: PAPER, op: 0.85 }), '', ma.op);
      return frameOut(items, DARK, PAPER, camKick(τ, M, [[A.stamp, 8, 12]]));
    },
  };
}

// =========================================================================================== the story
export function buildSlides(D) {
  const out = [];
  if (D.lines.compact) out.push(compactSlide(D));
  out.push(ourTurnSlide(D));
  if (D.sessions > 0 && D.activeDays > 0) out.push(summarySlide(D));
  if (D.harness) out.push(harnessesSlide(D));
  if (D.quiz) out.push(quizSlide(D));
  if (D.hoursR > 0) out.push(revealSlide(D));
  if (D.lines.gap) out.push(soCloseSlide(D));
  if (D.crew) out.push(crewSlide(D));
  if (D.orchestra) out.push(orchestraSlide(D));
  if (D.pilot) out.push(pilotSlide(D));
  if (D.bounce) out.push(bounceSlide(D));
  // v2.1: act two, the dialogue (only with report.content and consent; skipped below 3 eligible slides)
  const act = actSlides(D, D.act);
  if (act.length && D.drawer) out.push(phrasesSlide(D));
  out.push(...act);
  if (D.mainevent) out.push(mainEventSlide(D));
  if (D.nightshift) out.push(nightShiftSlide(D));
  if (D.night) out.push(nightSlide(D));
  out.push(talkSlide(D));
  if (D.identity) out.push(identitySlide(D));
  out.push(shareSlide(D));
  return out;
}
// v2 pacing: 2.0 s + 45 ms per character after the last element lands, capped at 7 s (reduced motion × 1.5, capped at 10 s)
export const holdFor = (slide, M) => { const h = 2.0 + 0.045 * slide.held.filter(Boolean).join(' ').length; return M.reduced ? Math.min(10, h * 1.5) : Math.min(7, h); };
