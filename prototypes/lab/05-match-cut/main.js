// 05 Typographic match cut — the "0" of 2026 becomes the moon; a clock draws on with text on a path;
// the hand snaps 21:49 → 03:58 on the beat; the clock collapses back into the "0" at the loop.
// Motion 14 (hybrid `animate` sequence) is paused and scrubbed by the transport via `controls.time`.
import { animate, stagger } from 'motion';
import { lab, C } from '../shared/lab.js';
import { groove } from '../shared/synth.js';
import { hit } from '../shared/grammar.js';
import { E, clamp, seg, spring, lerp } from '../shared/motion.js';

const NS = 'http://www.w3.org/2000/svg';
const s = (tag, attrs = {}, parent, text) => { const n = document.createElementNS(NS, tag); for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v); if (text != null) n.textContent = text; parent?.appendChild(n); return n; };

const CX = 560, CY = 520, R = 330;
const MOON = { x: 1270, y: 210, r: 78 };
const ang = min => ((min / 60) % 12) * 30; // clock degrees from 12 o'clock
const START = 21 * 60 + 49, SPAN = 6 * 60 + 9; // 21:49 → 03:58
const polar = (a, r) => [CX + Math.sin(a * Math.PI / 180) * r, CY - Math.cos(a * Math.PI / 180) * r];
const hhmm = m => { m = Math.round(m) % 1440; return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`; };

const events = [
  ...groove(4, { drop: [3, 15] }),
  { beat: 2, type: 'snap' }, { beat: 3, type: 'riser', beats: 1, gain: 0.6 },
  { beat: 4, type: 'impact', gain: 0.8 }, { beat: 4, type: 'sub', len: 1.6 },
  { beat: 6, type: 'stab', notes: [68, 72, 75, 79], gain: 0.7 },
  ...[8, 9, 10, 11].map((b, i) => ({ beat: b, type: 'stab', notes: [65 + i * 2, 68 + i * 2, 72 + i * 2], gain: 0.8 })),
  { beat: 12, type: 'impact', gain: 0.8 }, { beat: 13, type: 'stab', notes: [65, 68, 72, 77] },
  { beat: 14.5, type: 'riser', beats: 1.5, gain: 0.6 }, { beat: 0, type: 'impact', gain: 0.5 },
];

lab({
  id: '05', title: 'Typographic match cut', tool: 'Motion 14 animate() sequence, paused + controls.time · SVG textPath', bars: 4, events,
  holds: [0.9, 3.6, 5.8, 7.2],
  mount(stage) {
    const svg = s('svg', { class: 'mc-svg', viewBox: '0 0 1600 1000', preserveAspectRatio: 'xMidYMid slice', 'aria-hidden': 'true' }, stage);
    const bg = s('rect', { x: -2000, y: -2000, width: 6000, height: 5000, fill: C.paper }, svg);

    // --- 2026, one <text> per glyph so the 0 can leave its word
    const FS = 560, BASE = 700;
    const digits = [...'2026'].map(c => s('text', { 'font-size': FS, fill: C.ink, 'text-anchor': 'middle', y: BASE }, svg, c));
    const widths = digits.map(d => d.getComputedTextLength());
    const track = -FS * 0.04, total = widths.reduce((a, b) => a + b, 0) + track * 3;
    let x = 800 - total / 2;
    digits.forEach((d, i) => { d.setAttribute('x', x + widths[i] / 2); x += widths[i] + track; });
    const zero = digits[1];
    const ZB = zero.getBBox();
    const Z = { x: ZB.x + ZB.width / 2, y: BASE - FS * 0.36, rx: ZB.width * 0.36, ry: FS * 0.33, sw: ZB.width * 0.27 };
    const others = [digits[0], digits[2], digits[3]];

    // --- the ring that the 0 becomes (ellipse → circle → disc → moon)
    const ring = s('ellipse', { fill: 'none', stroke: C.ink }, svg);
    const bite = s('circle', { r: MOON.r * 0.92, fill: C.night }, svg);

    // --- the clock
    const clock = s('g', {}, svg);
    const sector = s('path', { fill: C.pink }, clock);
    const rim = s('circle', { cx: CX, cy: CY, r: R, fill: 'none', stroke: C.paper, 'stroke-width': 14, transform: `rotate(-90 ${CX} ${CY})` }, clock);
    const ticks = Array.from({ length: 12 }, (_, i) => { const [x1, y1] = polar(i * 30, R - 26); const [x2, y2] = polar(i * 30, R - (i % 3 ? 52 : 82)); return s('line', { x1, y1, x2, y2, stroke: C.paper, 'stroke-width': i % 3 ? 8 : 16, 'stroke-linecap': 'round' }, clock); });
    s('path', { id: 'mc-rim', d: `M ${CX} ${CY - R - 30} a ${R + 30} ${R + 30} 0 1 1 -0.01 0` }, s('defs', {}, svg));
    const ringText = s('text', { class: 'mc-ring-text', fill: C.paper }, clock);
    const tp = s('textPath', { href: '#mc-rim' }, ringText, '21:49 → 03:58 ✶ YOUR LONGEST NIGHT ✶ 21:49 → 03:58 ✶ YOUR LONGEST NIGHT ✶ ');
    const hand = s('line', { x1: CX, y1: CY, x2: CX, y2: CY - R * 0.78, stroke: C.lemon, 'stroke-width': 18, 'stroke-linecap': 'round' }, clock);
    const hub = s('circle', { cx: CX, cy: CY, r: 22, fill: C.lemon }, clock);
    const dur = s('g', {}, clock);
    s('circle', { cx: CX, cy: CY, r: 205, fill: C.lemon, stroke: C.ink, 'stroke-width': 10 }, dur);
    s('text', { x: CX, y: CY + 48, 'text-anchor': 'middle', 'font-size': 108, fill: C.ink, 'letter-spacing': -4 }, dur, '6H 9M');
    s('text', { x: CX, y: CY - 62, 'text-anchor': 'middle', 'font-size': 70, fill: C.ink }, dur, '≈');
    s('text', { x: CX, y: CY + 112, 'text-anchor': 'middle', 'font-size': 30, fill: C.ink, 'font-stretch': '130%' }, dur, 'IN ONE STRETCH');

    // --- right-hand labels
    const lab1 = s('text', { x: 960, y: 470, 'font-size': 160, fill: C.pink }, svg, '21:49');
    const arrow = s('text', { x: 960, y: 580, 'font-size': 90, fill: C.paper }, svg, '↓');
    const lab2 = s('text', { x: 960, y: 760, 'font-size': 160, fill: C.lemon }, svg, '21:49');
    const lab3 = s('text', { x: 962, y: 830, 'font-size': 36, fill: C.paper, 'font-stretch': '130%' }, svg, 'YOUR LONGEST NIGHT');

    // ---- Motion sequence: entrances and draw-ons, absolute `at` times in seconds
    const seq = animate([
      [others, { opacity: [0, 1], y: [260, 0] }, { duration: 0.5, ease: [0.16, 1, 0.3, 1], delay: stagger(0.08), at: 0 }],
      [digits[0], { x: [0, -520], rotate: [0, -24], opacity: [1, 0] }, { duration: 0.42, ease: [0.6, -0.4, 0.8, 0.4], at: 1.0 }],
      [[digits[2], digits[3]], { x: [0, 620], rotate: [0, 22], opacity: [1, 0] }, { duration: 0.42, ease: [0.6, -0.4, 0.8, 0.4], delay: stagger(0.05), at: 1.0 }],
      [rim, { pathLength: [0, 1] }, { duration: 0.7, ease: [0.65, 0, 0.35, 1], at: 2.2 }],
      [ticks, { opacity: [0, 1], scale: [0, 1] }, { duration: 0.35, delay: stagger(0.03), ease: [0.34, 1.56, 0.64, 1], at: 2.5 }],
      [ringText, { opacity: [0, 1] }, { duration: 0.4, at: 2.9 }],
      [[hand, hub], { opacity: [0, 1], scale: [0.3, 1] }, { type: 'spring', bounce: 0.5, visualDuration: 0.3, at: 3.0 }],
      [lab1, { opacity: [0, 1], x: [-60, 0] }, { duration: 0.35, ease: [0.16, 1, 0.3, 1], at: 3.0 }],
      [arrow, { opacity: [0, 1], y: [-40, 0] }, { duration: 0.3, ease: [0.16, 1, 0.3, 1], at: 3.5 }],
      [lab2, { opacity: [0, 1] }, { duration: 0.01, at: 3.75 }],
      [dur, { opacity: [0, 1], scale: [0.2, 1] }, { type: 'spring', bounce: 0.55, visualDuration: 0.35, at: 6.0 }],
      [lab3, { opacity: [0, 1], x: [80, 0] }, { duration: 0.4, ease: [0.16, 1, 0.3, 1], at: 6.5 }],
      [[lab1, arrow, lab2, lab3], { opacity: [1, 0] }, { duration: 0.25, at: 7.5 }],
    ]);
    seq.pause();

    return {
      update(t) {
        seq.time = t;
        const night = t >= 2.0;
        // hit grammar for the downbeat cut to night
        const h = hit(t, 2.0, { antic: 0, punch: 0, shake: 14, stop: 0.03, flash: 0.05 });
        bg.setAttribute('fill', h.flash ? C.lemon : night ? C.night : C.paper);
        svg.style.transform = `translate(${h.x.toFixed(1)}px, ${h.y.toFixed(1)}px)`;

        // 0 → ring → disc → moon (math, because it's geometry not a tween)
        const zeroOn = t < 1.5;
        zero.setAttribute('visibility', zeroOn ? 'visible' : 'hidden');
        const zs = 1 + 0.15 * E.outCubic(seg(t, 1.0, 1.4)) - 0.08 * E.inCubic(seg(t, 1.3, 1.5));
        zero.setAttribute('transform', `translate(${Z.x} ${Z.y}) scale(${zs}) translate(${-Z.x} ${-Z.y})`);
        ring.setAttribute('visibility', !zeroOn && t < 7.5 ? 'visible' : 'hidden');
        if (t >= 1.5 && t < 7.5) {
          // Stroke grows inward while the outer radius stays put: ring -> solid disc, then fly to the moon.
          const toCircle = E.inOutCubic(seg(t, 1.5, 1.8));
          const solid = E.inCubic(seg(t, 1.6, 2.0));
          const fly = spring(t - 2.0, { freq: 1.6, zeta: 0.62 });
          const r0 = ((Z.rx + Z.ry) / 2) * zs;
          const rx = lerp(Z.rx * zs, r0, toCircle), ry = lerp(Z.ry * zs, r0, toCircle);
          const sw0 = Z.sw * zs, outer = r0 + sw0 / 2;
          const sw = lerp(sw0, outer, solid);
          const shrink = (outer - sw / 2) / r0; // centreline radius factor
          const k = lerp(1, MOON.r / outer, fly);
          ring.setAttribute('cx', lerp(Z.x, MOON.x, fly)); ring.setAttribute('cy', lerp(Z.y, MOON.y, fly));
          ring.setAttribute('rx', rx * lerp(1, shrink, toCircle) * k); ring.setAttribute('ry', ry * lerp(1, shrink, toCircle) * k);
          ring.setAttribute('stroke-width', sw * k);
          ring.setAttribute('stroke', night ? C.lemon : C.ink);
        }
        // crescent bite slides across the moon after it lands
        const bp = E.outCubic(seg(t, 2.35, 2.9));
        bite.setAttribute('visibility', t >= 2.35 && t < 7.5 ? 'visible' : 'hidden');
        bite.setAttribute('cx', lerp(MOON.x + 260, MOON.x + MOON.r * 0.45, bp));
        bite.setAttribute('cy', lerp(MOON.y - 160, MOON.y - MOON.r * 0.3, bp));

        // the hand: snaps one quarter of the night per beat, with a mechanical overshoot
        let prog = 0;
        for (let b = 0; b < 4; b++) prog += 0.25 * spring(t - (4 + b * 0.5), { freq: 3.4, zeta: 0.35 });
        const a0 = ang(START), a1 = a0 + ang(SPAN) + (SPAN >= 720 ? 360 : 0);
        const a = lerp(a0, a0 + SPAN / 2, prog); // 0.5° per minute
        const [hx, hy] = polar(a, R * 0.78);
        hand.setAttribute('x2', hx); hand.setAttribute('y2', hy);
        void a1;
        const sweep = a - a0;
        if (sweep > 0.2) {
          const [sx, sy] = polar(a0, R - 7), [ex, ey] = polar(a, R - 7);
          sector.setAttribute('d', `M ${CX} ${CY} L ${sx} ${sy} A ${R - 7} ${R - 7} 0 ${sweep > 180 ? 1 : 0} 1 ${ex} ${ey} Z`);
        } else sector.setAttribute('d', '');
        lab2.textContent = hhmm(START + SPAN * clamp(prog, 0, 1));
        tp.setAttribute('startOffset', `${(-t * 2.2) % 50}%`);

        // the clock: visible in the night; at the loop it collapses into the shape of the 0
        const collapse = E.inExpo(seg(t, 7.45, 8.0));
        clock.setAttribute('visibility', t >= 2.0 ? 'visible' : 'hidden');
        const sc = lerp(1, (Z.ry * 1.0) / R, collapse);
        const sx2 = lerp(1, Z.rx / Z.ry, collapse);
        clock.setAttribute('transform', `translate(${lerp(0, Z.x - CX, collapse)} ${lerp(0, Z.y - CY, collapse)}) translate(${CX} ${CY}) scale(${sc * sx2} ${sc}) translate(${-CX} ${-CY})`);
        rim.setAttribute('stroke-width', lerp(14, Z.sw / sc, collapse));
        if (t >= 7.45) {
          bg.setAttribute('fill', collapse > 0.85 ? C.paper : C.night);
          rim.setAttribute('stroke', collapse > 0.85 ? C.ink : C.paper);
          [sector, hand, hub, dur, ringText, ...ticks].forEach(n => n.setAttribute('opacity', 1 - clamp(collapse * 3)));
        } else { rim.setAttribute('stroke', C.paper); [sector, hand, hub].forEach(n => n.setAttribute('opacity', 1)); }
      },
    };
  },
});
