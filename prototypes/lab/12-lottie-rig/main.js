// 12 Lottie rig — an illustrated character (Bodymovin JSON authored by tools/make-lottie.mjs) played by
// lottie-web's light SVG player, frame-locked to the transport with goToAndStop(frame, true).
// The type behind it is DOM; both are driven by the same clock, so the owl conducts the kick.
import lottie from 'lottie-web/build/player/lottie_light';
import owl from './owl.json';
import { lab, el } from '../shared/lab.js';
import { groove } from '../shared/synth.js';
import { spring } from '../shared/motion.js';

const events = [
  ...groove(4),
  ...[0, 4, 8, 12].map(b => ({ beat: b, type: 'stab', notes: [65, 68, 72, 75], gain: 0.7 })),
  { beat: 14, type: 'riser', beats: 2, gain: 0.5 },
];

lab({
  id: '12', title: 'Lottie rig', tool: 'lottie-web 5.13 light (SVG) · hand-authored Bodymovin JSON · goToAndStop from transport', bars: 4, events,
  holds: [0.1, 2.1, 4.1, 6.1],
  mount(stage) {
    stage.classList.add('lr');
    const type = stage.appendChild(el('div', 'lr-type'));
    const words = ['Nocturnal', 'Conductor'].map(w => type.appendChild(el('span', '', w)));
    const box = stage.appendChild(el('div', 'lr-owl'));
    const anim = lottie.loadAnimation({ container: box, renderer: 'svg', loop: false, autoplay: false, animationData: owl, rendererSettings: { preserveAspectRatio: 'xMidYMax meet' } });
    const fps = owl.fr;
    return {
      update(t) {
        anim.goToAndStop(Math.min(owl.op - 0.001, t * fps), true);
        // type pulses with the downbeats (the owl's ictus), alternating lines
        words.forEach((w, i) => {
          const bar = Math.floor(t / 2);
          const local = t - bar * 2;
          const k = spring(local, { freq: 2.2, zeta: 0.4 });
          const on = bar % 2 === i;
          w.style.transform = `translateX(${on ? (1 - k) * -40 : 0}px) scale(${on ? 0.92 + 0.08 * k : 1})`;
          // axis changes only on the downbeat (one layout per bar); continuous wdth on giant DOM type cost 18 ms p95
          w.style.fontVariationSettings = `'wdth' ${on ? 50 : 62}, 'wght' 900`;
        });
      },
    };
  },
});
