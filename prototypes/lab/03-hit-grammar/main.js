// 03 Hit grammar — anticipation, punch, hitstop, camera shake, flash-cut and impact frames,
// applied to flat SVG graphic assets (sticker, ticket, speech bubble, rubber stamp).
// The grammar lives in shared/grammar.js and is a pure function of transport time.
import { lab, el, C } from '../shared/lab.js';
import { groove } from '../shared/synth.js';
import { hit } from '../shared/grammar.js';
import { E, clamp, seg, spring, wobble, rng } from '../shared/motion.js';

const NS = 'http://www.w3.org/2000/svg';
const s = (tag, attrs = {}, parent, text) => { const n = document.createElementNS(NS, tag); for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v); if (text != null) n.textContent = text; parent?.appendChild(n); return n; };

function burst(cx, cy, R, r, n, seed) {
  const rnd = rng(seed); const pts = [];
  for (let i = 0; i < n * 2; i++) { const a = (i / (n * 2)) * Math.PI * 2 - Math.PI / 2; const rad = (i % 2 ? r : R) * (0.94 + rnd() * 0.12); pts.push(`${(cx + Math.cos(a) * rad).toFixed(1)},${(cy + Math.sin(a) * rad).toFixed(1)}`); }
  return pts.join(' ');
}
const ticketPath = (w, h, n) => `M ${-w / 2} ${-h / 2} H ${w / 2} V ${-n} A ${n} ${n} 0 0 0 ${w / 2} ${n} V ${h / 2} H ${-w / 2} V ${n} A ${n} ${n} 0 0 0 ${-w / 2} ${-n} Z`;
const bubblePath = (w, h, r, tx, ty) => `M ${-w / 2 + r} ${-h / 2} H ${w / 2 - r} Q ${w / 2} ${-h / 2} ${w / 2} ${-h / 2 + r} V ${h / 2 - r} Q ${w / 2} ${h / 2} ${w / 2 - r} ${h / 2} H ${tx + 60} L ${tx} ${ty} L ${tx + 10} ${h / 2} H ${-w / 2 + r} Q ${-w / 2} ${h / 2} ${-w / 2} ${h / 2 - r} V ${-h / 2 + r} Q ${-w / 2} ${-h / 2} ${-w / 2 + r} ${-h / 2} Z`;

const LOOKS = [
  { bg: C.cobalt, fg: C.paper, flash: C.lemon },
  { bg: C.tomato, fg: C.ink, flash: C.paper },
  { bg: C.lemon, fg: C.ink, flash: C.cobalt },
  { bg: C.ink, fg: C.paper, flash: C.tomato },
];

const events = [
  ...groove(4, { drop: [3, 7, 10, 11, 15] }),
  { beat: 0, type: 'impact', gain: 0.8 },
  { beat: 4, type: 'impact', gain: 1 }, { beat: 4, type: 'sub', len: 1.4 },
  { beat: 8, type: 'impact', gain: 0.7 }, { beat: 8, type: 'stab', notes: [65, 68, 72, 77] },
  { beat: 10, type: 'riser', beats: 1, gain: 0.6 },
  { beat: 11, type: 'tick', accent: true, gain: 1.2 },
  { beat: 12, type: 'stab', notes: [60, 63, 67, 72], gain: 0.9 }, { beat: 12.25, type: 'stab', notes: [63, 67, 70, 75], gain: 0.9 },
  { beat: 12.5, type: 'stab', notes: [65, 68, 72, 77], gain: 0.9 }, { beat: 12.75, type: 'impact', gain: 0.9 },
  { beat: 14, type: 'riser', beats: 2, gain: 0.6 },
];

lab({
  id: '03', title: 'Hit grammar', tool: 'SVG assets + shared/grammar.js (0 kB) · anticipation · hitstop · shake · flash · impact frame', bars: 4, events,
  holds: [1.2, 3.2, 5.8, 7.2],
  mount(stage) {
    const svg = s('svg', { class: 'hg-svg', viewBox: '0 0 1600 1000', preserveAspectRatio: 'xMidYMid slice', 'aria-hidden': 'true' }, stage);
    const bg = s('rect', { x: -2000, y: -2000, width: 5600, height: 5000 }, svg);
    const cam = s('g', {}, svg);
    const cap = stage.appendChild(el('div', 'hg-cap'));
    const chips = Object.fromEntries(['ANTICIPATION', 'PUNCH', 'HITSTOP', 'SHAKE', 'FLASH CUT', 'IMPACT FRAME', 'BEAT PULSE'].map(k => [k, cap.appendChild(el('span', '', k))]));

    // A: starburst sticker "9 at once"
    const A = s('g', {}, cam);
    s('polygon', { class: 'hg-shadow', points: burst(16, 18, 380, 300, 20, 3), fill: C.ink }, A);
    s('polygon', { class: 'hg-fill', points: burst(0, 0, 380, 300, 20, 3), fill: C.lemon, stroke: C.ink, 'stroke-width': 10, 'stroke-linejoin': 'round' }, A);
    s('text', { class: 'hg-text', x: 0, y: 95, 'text-anchor': 'middle', 'font-size': 380, fill: C.ink }, A, '9');
    s('text', { class: 'hg-text', x: 0, y: 165, 'text-anchor': 'middle', 'font-size': 40, fill: C.ink, 'font-stretch': '115%' }, A, 'AGENTS AT ONCE');

    // B: ticket "1,397 subagents"
    const B = s('g', {}, cam);
    s('path', { class: 'hg-shadow', d: ticketPath(1060, 470, 54), transform: 'translate(18 20)', fill: C.ink }, B);
    s('path', { class: 'hg-fill', d: ticketPath(1060, 470, 54), fill: C.paper, stroke: C.ink, 'stroke-width': 10 }, B);
    s('line', { x1: -370, y1: -200, x2: -370, y2: 200, stroke: C.ink, 'stroke-width': 6, 'stroke-dasharray': '18 16' }, B);
    s('text', { class: 'hg-text', x: -455, y: 40, 'text-anchor': 'middle', 'font-size': 120, fill: C.tomato, transform: 'rotate(-90 -455 0)' }, B, 'ADMIT');
    s('text', { class: 'hg-text', x: 75, y: 75, 'text-anchor': 'middle', 'font-size': 225, fill: C.ink, 'letter-spacing': -12 }, B, '1,397');
    s('text', { class: 'hg-text', x: 75, y: 160, 'text-anchor': 'middle', 'font-size': 46, fill: C.ink, 'font-stretch': '120%' }, B, 'SUBAGENTS LAUNCHED');
    s('text', { class: 'hg-text', x: 75, y: -130, 'text-anchor': 'middle', 'font-size': 40, fill: C.tomato, 'font-stretch': '130%' }, B, 'ALL ACCESS · 2026');

    // C: two speech bubbles: the agents' (huge) and yours (tiny). The size contrast is the joke.
    const C1 = s('g', {}, cam);
    s('path', { class: 'hg-shadow', d: bubblePath(900, 420, 70, -250, 330), transform: 'translate(16 18)', fill: C.ink }, C1);
    s('path', { class: 'hg-fill', d: bubblePath(900, 420, 70, -250, 330), fill: C.cobalt, stroke: C.ink, 'stroke-width': 10 }, C1);
    s('text', { x: 0, y: -60, 'text-anchor': 'middle', 'font-size': 64, fill: C.paper, 'font-stretch': '125%' }, C1, 'AGENTS TOOK');
    s('text', { x: 0, y: 140, 'text-anchor': 'middle', 'font-size': 230, fill: C.paper }, C1, '92%');
    const C2 = s('g', {}, cam);
    s('path', { class: 'hg-shadow', d: bubblePath(250, 120, 30, 60, 110), transform: 'translate(6 7)', fill: C.ink }, C2);
    s('path', { class: 'hg-fill', d: bubblePath(250, 120, 30, 60, 110), fill: C.paper, stroke: C.ink, 'stroke-width': 6 }, C2);
    s('text', { x: 0, y: 20, 'text-anchor': 'middle', 'font-size': 50, fill: C.ink }, C2, 'YOU: 8%');

    // D: rubber stamp "64" printed four times on 16th notes
    const D = s('g', {}, cam);
    const stampPrints = [0, 1, 2, 3].map(i => {
      const g = s('g', {}, D);
      s('circle', { r: 240, fill: 'none', stroke: i === 3 ? C.tomato : C.paper, 'stroke-width': 16 }, g);
      s('circle', { r: 205, fill: 'none', stroke: i === 3 ? C.tomato : C.paper, 'stroke-width': 5 }, g);
      s('text', { x: 0, y: 80, 'text-anchor': 'middle', 'font-size': 250, fill: i === 3 ? C.tomato : C.paper }, g, '64');
      s('text', { x: 0, y: -120, 'text-anchor': 'middle', 'font-size': 40, fill: i === 3 ? C.tomato : C.paper, 'font-stretch': '130%' }, g, 'TOOL CALLS');
      s('text', { x: 0, y: 150, 'text-anchor': 'middle', 'font-size': 38, fill: i === 3 ? C.tomato : C.paper, 'font-stretch': '130%' }, g, 'ONE PROMPT');
      return g;
    });
    const assets = [A, B, C1, D];

    const T = (g, x, y, sc, sx, sy, rot) => g.setAttribute('transform', `translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${rot.toFixed(2)}) scale(${(sc * sx).toFixed(4)} ${(sc * sy).toFixed(4)})`);
    const pulse = (t, from, n) => { // small hits on the remaining beats of a bar
      let v = 0; for (let b = 1; b < n; b++) { const x = t - (from + b * 0.5); if (x >= 0 && x < 0.5) v = Math.exp(-x * 14); } return v;
    };

    return {
      update(t) {
        const bar = Math.min(3, Math.floor(t / 2));
        const look = LOOKS[bar];
        stage.style.setProperty('--bg', look.bg); stage.style.setProperty('--fg', look.fg);
        assets.forEach((g, i) => g.setAttribute('visibility', i === bar ? 'visible' : 'hidden'));
        C2.setAttribute('visibility', bar === 2 && t >= 5.5 ? 'visible' : 'hidden');
        const on = {};
        let cx = 0, cy = 0, crot = 0, bgc = look.bg;

        // Hit on the bar downbeat, anticipation into the next bar.
        const at = bar * 2, next = at + 2;
        const big = [
          { punch: 0.3, stop: 0.05, shake: 22, flash: 0.05, antic: 0 },
          { punch: 1.6, stop: 0.083, shake: 34, flash: 0.034, antic: 0, freq: 2.2, zeta: 0.5 },
          { punch: 0.25, stop: 0.04, shake: 16, flash: 0.05, antic: 0 },
          { punch: 0, stop: 0, shake: 0, flash: 0, antic: 0 },
        ][bar];
        const h = hit(t, at, big);
        const pre = t > next - 0.5 && bar !== 3 ? hit(t, next, { antic: 0.5, pull: 0.16, squash: 0.18 }) : null;
        const g = assets[bar];
        const p = pulse(t, at, bar === 2 ? 2 : 4) * (pre ? 0 : 1);
        if (p > 0.05) on['BEAT PULSE'] = 1;
        let sc = h.scale * (1 + 0.05 * p), sx = h.sx, sy = h.sy, rot = h.rot * 2 + p * 3 * (Math.floor(t / 0.5) % 2 ? 1 : -1);
        if (pre && pre.pre > 0) { sc = pre.scale; sx = pre.sx; sy = pre.sy; rot = -8 * pre.pre; on.ANTICIPATION = 1; }
        const dt = t - at;
        if (big.punch && dt < 0.35) on.PUNCH = 1;
        if (big.stop && dt < big.stop) on.HITSTOP = 1;
        if (big.shake && dt < 0.4) on.SHAKE = 1;
        if (h.flash) { on['FLASH CUT'] = 1; bgc = look.flash; }
        cx = h.x; cy = h.y; crot = h.rot * 0.5;

        // Bar 2: two impact frames (silhouette inversion) right after the hit, anime-style.
        const impact = bar === 1 && dt >= 0.034 && dt < 0.1;
        g.classList.toggle('is-impact', impact);
        if (impact) { bgc = C.ink; on['IMPACT FRAME'] = 1; }

        if (bar === 0) T(g, 800, 500, sc, sx, sy, -6 + rot);
        if (bar === 1) T(g, 800, 500, sc * 1.25, sx, sy, 4 + rot);
        if (bar === 2) {
          // agents' bubble hits big; on beat 3 the frame tenses (anticipation)... and yours is tiny.
          const tense = t >= 5.0 && t < 5.5 ? seg(t, 5.0, 5.5, E.inCubic) : 0;
          if (tense) on.ANTICIPATION = 1;
          const quake = tense * 6 * Math.sin(t * 120);
          T(g, 700 + quake, 430, sc * (1 - 0.04 * tense), sx, sy, -3 + rot);
          if (t >= 5.5) {
            const small = hit(t, 5.5, { antic: 0, punch: 0.5, shake: 0, stop: 0.03 });
            T(C2, 1230, 790, small.scale, 1, 1, 6 + wobble(t - 5.5, { freq: 4, decay: 6 }) * 6);
            if (t < 5.6) on.PUNCH = 1;
          }
          if (pre && pre.pre > 0) T(C2, 1230, 790, pre.scale, pre.sx, pre.sy, 6);
        }
        if (bar === 3) {
          // four stamps on 16ths, each harder than the last; camera kicks each time
          const hitsAt = [6, 6.125, 6.25, 6.375];
          stampPrints.forEach((sp, i) => {
            const a = hitsAt[i];
            sp.setAttribute('visibility', t >= a ? 'visible' : 'hidden');
            const k = hit(t, a, { antic: 0, punch: 0.35 + i * 0.12, stop: 0.03, shake: 0 });
            const off = [[-210, -90, -14], [180, 80, 9], [-90, 120, -4], [40, -10, -7]][i];
            T(sp, off[0], off[1], k.scale, 1, 1, off[2]);
            sp.setAttribute('opacity', i === 3 ? 1 : 0.22);
          });
          let last = null; for (const a of hitsAt) if (t >= a) last = a;
          if (last !== null) {
            const k = hit(t, last, { antic: 0, punch: 0, shake: 10 + hitsAt.indexOf(last) * 8, stop: 0.03 });
            cx = k.x; cy = k.y; crot = k.rot;
            if (t - last < 0.06) { on.PUNCH = 1; on.SHAKE = 1; }
            if (t - last < 0.03) on.HITSTOP = 1;
          }
          const pre3 = hit(t, 8, { antic: 0.5, pull: 0.1, squash: 0.1 });
          if (pre3.pre > 0) on.ANTICIPATION = 1;
          T(D, 800, 500, pre3.scale, pre3.sx, pre3.sy, -pre3.pre * 6);
        }
        cam.setAttribute('transform', `translate(${cx.toFixed(1)} ${cy.toFixed(1)}) rotate(${crot.toFixed(2)} 800 500)`);
        bg.setAttribute('fill', bgc);
        for (const [k, n] of Object.entries(chips)) n.classList.toggle('is-on', !!on[k]);
      },
    };
  },
});
