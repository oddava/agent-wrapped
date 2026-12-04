// 01 Kinetic type system — anime.js 5 splitText + a paused timeline that the transport seeks,
// plus per-frame variable-font axis hits (wdth/wght) computed from transport time.
import { createTimeline, splitText, stagger } from 'animejs';
import { lab, C } from '../shared/lab.js';
import { groove } from '../shared/synth.js';
import { hit } from '../shared/grammar.js';
import { E, clamp, spring } from '../shared/motion.js';

const stage = document.getElementById('stage');
const scenes = [...document.querySelectorAll('.kt-scene')];
const flash = document.querySelector('.kt-flash');
const ringSvg = document.querySelector('.kt-ring');
const ringPath = document.getElementById('kt-ring-path');

const LOOK = [
  { bg: C.cobalt, fg: C.paper, flash: C.lemon },
  { bg: C.tomato, fg: C.ink, flash: C.paper },
  { bg: C.lemon, fg: C.ink, flash: C.cobalt },
  { bg: C.ink, fg: C.pink, flash: C.tomato },
];

const events = [
  ...groove(4, { drop: [7, 15] }),
  { beat: 0, type: 'impact', gain: 0.55 },
  { beat: 1, type: 'stab', gain: 0.7 },
  { beat: 2, type: 'stab', notes: [70, 74, 77, 81], gain: 0.9 },
  { beat: 4, type: 'impact', gain: 0.8 },
  { beat: 7, type: 'snap' }, { beat: 7.25, type: 'snap' }, { beat: 7.5, type: 'snap' }, { beat: 7.75, type: 'snap' },
  { beat: 8, type: 'impact', gain: 0.7 }, { beat: 8, type: 'stab', notes: [65, 68, 72, 77] },
  { beat: 12, type: 'stab', notes: [61, 65, 68, 72], gain: 0.8 },
  { beat: 13, type: 'stab', notes: [63, 67, 70, 74], gain: 0.8 },
  { beat: 14, type: 'riser', beats: 2, gain: 0.8 },
];

lab({
  id: '01', title: 'Kinetic type', tool: 'anime.js 5 splitText + timeline.seek · Anybody variable', bars: 4, events,
  holds: [1.7, 3.8, 5.7, 7.2],
  mount() {
    // accessible:true keeps a visually-hidden copy for screen readers (set via CSSOM, CSP-safe).
    // NOTE: splitText's `wrap` and `clone` options inject style="" attributes via innerHTML,
    // which `style-src-attr 'none'` blocks. Masks are therefore plain CSS (.kt-mask).
    const splits = [...document.querySelectorAll('[data-split]')].map(el => splitText(el, { chars: true, accessible: true }));
    const ch = i => splits[i].chars;
    const back = t => E.outBack(t, 2.2);

    const tl = createTimeline({ autoplay: false });
    tl.add(ch(0), { y: ['108%', '0%'], rotate: [14, 0], duration: 560, ease: 'outExpo', delay: stagger(45) }, 0)
      .add(ch(1), { y: ['108%', '0%'], duration: 520, ease: 'outExpo', delay: stagger(45) }, 500)
      .add(ch(2), { y: ['-108%', '0%'], duration: 420, ease: 'outExpo', delay: stagger(32) }, 2000)
      .add(ch(3), { y: ['108%', '0%'], duration: 420, ease: 'outExpo', delay: stagger(32) }, 2500)
      .add(ch(4), { y: ['-108%', '0%'], duration: 480, ease: 'outExpo', delay: stagger(28, { from: 'center' }) }, 3000)
      .add(ch(5), { y: ['70%', '0%'], scale: [0.3, 1], duration: 650, ease: back, delay: stagger(70) }, 4000)
      .add(ch(6), { y: ['108%', '0%'], duration: 420, ease: 'outExpo', delay: stagger(30, { from: 'last' }) }, 6000)
      .add(ch(7), { y: ['108%', '0%'], duration: 420, ease: 'outExpo', delay: stagger(30, { from: 'last' }) }, 6250)
      .add(ch(8), { y: ['108%', '0%'], duration: 420, ease: 'outExpo', delay: stagger(30, { from: 'last' }) }, 6500);

    const axis = (el, wdth, wght) => { el.style.fontVariationSettings = `'wdth' ${wdth.toFixed(1)}, 'wght' ${wght.toFixed(0)}`; };

    return {
      update(t) {
        const s = Math.min(3, Math.floor(t / 2));
        scenes.forEach((n, i) => { n.hidden = i !== s; });
        const look = LOOK[s];
        stage.style.setProperty('--bg', look.bg);
        stage.style.setProperty('--fg', look.fg);
        tl.seek(t * 1000);

        // Scene 1: "2026" slams from condensed to extended on beat 3, with a weight hit.
        if (s === 0) {
          const p = spring(t - 1.0, { freq: 3.2, zeta: 0.42 });
          ch(1).forEach((c, k) => axis(c, 50 + 72 * clamp(spring(t - 1.0 - k * 0.025, { freq: 3.2, zeta: 0.42 }), 0, 1.3), 520 + 380 * clamp(p, 0, 1)));
          ch(0).forEach(c => axis(c, 100, 900));
        }
        // Scene 2: a width wave rolls through AGENTS on the last beat, 1/32 note apart.
        if (s === 1) {
          ch(4).forEach((c, k) => {
            const x = (t - 3.5 - k * 0.06) / 0.2;
            const bump = x > 0 && x < 1 ? Math.sin(Math.PI * x) : 0;
            axis(c, 50 + 38 * bump, 900);
          });
          [2, 3].forEach(i => ch(i).forEach(c => axis(c, 50, 900)));
        }
        // Scene 3: weight hits on every beat, ring spins in on a spring.
        if (s === 2) {
          const bt = (t - 4) % 0.5;
          const w = 260 + 640 * Math.exp(-bt * 9);
          const wd = Math.floor((t - 4) / 0.5) % 2 ? 70 : 100;
          ch(5).forEach(c => axis(c, wd + 25 * Math.exp(-bt * 9), w));
          const k = spring(t - 4, { freq: 1.6, zeta: 0.55 });
          ringSvg.style.transform = `rotate(${-60 + 60 * k - (t - 4) * 22}deg) scale(${0.6 + 0.4 * k})`;
          ringPath.setAttribute('startOffset', `${((t - 4) * 3) % 100}%`);
        }
        // Scene 4: travelling width wave on the 8th-note grid.
        if (s === 3) {
          [7, 8].forEach((i, line) => ch(i).forEach((c, k) => {
            const env = clamp((t - 6.6) / 0.3);
            axis(c, 100 + 45 * env * Math.sin((t - 6.6) * Math.PI * 4 - k * 0.75 - line * 1.4), 900);
          }));
          ch(6).forEach(c => axis(c, 100, 900));
        }

        // Hit grammar on each scene downbeat: anticipation before, punch/shake/flash after.
        const at = s * 2;
        const next = (s + 1) * 2;
        const h = t > next - 0.25 ? hit(t, next, { antic: 0.25, pull: 0.06, squash: 0.05 }) : hit(t, at, { punch: 0.06, shake: 14, stop: 0.034, flash: 0.05, squash: 0 });
        scenes[s].style.transform = `translate(${h.x.toFixed(1)}px, ${h.y.toFixed(1)}px) rotate(${h.rot.toFixed(2)}deg) scale(${(h.scale * h.sx).toFixed(4)}, ${(h.scale * h.sy).toFixed(4)})`;
        flash.hidden = !h.flash;
        flash.style.background = look.flash;
      },
    };
  },
});
