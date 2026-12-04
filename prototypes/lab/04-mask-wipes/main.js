// 04 Mask wipes — four art-directed transitions, each landing on a downbeat:
//   A→B broadcast stripe wipe · B→C zoom-through-letter window (SVG clipPath text)
//   C→D moon iris match cut · D→A torn-paper reveal. All CSSOM clip-path: CSP-safe, 0 kB.
import { lab, el, C } from '../shared/lab.js';
import { groove } from '../shared/synth.js';
import { hit } from '../shared/grammar.js';
import { E, seg, spring, rng, lerp } from '../shared/motion.js';

const NS = 'http://www.w3.org/2000/svg';
const events = [
  ...groove(4, { drop: [7, 15] }),
  { beat: 3, type: 'riser', beats: 1, gain: 0.6 }, { beat: 4, type: 'impact', gain: 0.8 },
  { beat: 7, type: 'snap' }, { beat: 7.5, type: 'snap' }, { beat: 8, type: 'impact', gain: 0.9 }, { beat: 8, type: 'sub', len: 1.2 },
  { beat: 11, type: 'riser', beats: 1, gain: 0.5 }, { beat: 12, type: 'stab', notes: [65, 68, 72, 77], gain: 1 },
  { beat: 14.9, type: 'riser', beats: 1.1, gain: 0.7 }, { beat: 0, type: 'impact', gain: 0.6 },
];

function scene(cls, big, sub, extra) {
  const n = el('section', `mw-scene ${cls}`);
  const inner = n.appendChild(el('div', 'mw-in'));
  inner.append(el('span', 'mw-big', big), el('span', 'mw-sub', sub));
  if (extra) n.prepend(extra);
  return n;
}

lab({
  id: '04', title: 'Mask wipes', tool: 'CSSOM clip-path (polygon / circle / SVG clipPath text) · 0 kB', bars: 4, events,
  holds: [1.2, 3.2, 5.2, 7.2],
  mount(stage, { size, onResize }) {
    const A = scene('mw-a', '295', 'ACTIVE DAYS');
    const B = scene('mw-b', '820', 'SESSIONS');
    const moon = el('div', 'mw-moon');
    const Cn = scene('mw-c', '21:49→03:58', 'YOUR LONGEST NIGHT', moon);
    const D = scene('mw-d', '9', 'AGENTS AT ONCE');
    const scenes = [A, B, Cn, D];
    stage.append(...scenes);
    const bands = [C.lemon, C.pink, C.ink].map(c => { const b = stage.appendChild(el('div', 'mw-band')); b.style.background = c; return b; });
    const rip = stage.appendChild(el('div', 'mw-rip'));

    // SVG clipPath whose content is type: the next scene shows through the letters.
    const defs = document.createElementNS(NS, 'svg'); defs.setAttribute('class', 'mw-defs'); defs.setAttribute('aria-hidden', 'true');
    const cp = document.createElementNS(NS, 'clipPath'); cp.id = 'mw-night'; cp.setAttribute('clipPathUnits', 'userSpaceOnUse');
    const word = document.createElementNS(NS, 'text'); word.textContent = 'NIGHT'; word.setAttribute('text-anchor', 'middle');
    cp.append(word); defs.append(cp); stage.append(defs);
    let iPt = { x: 0, y: 0 };
    const layoutWord = () => {
      const fs = Math.min(size.w * 0.25, size.h * 0.5);
      word.setAttribute('font-size', fs); word.setAttribute('x', size.w / 2); word.setAttribute('y', size.h / 2 + fs * 0.36);
      const ex = word.getExtentOfChar(1); // the I: we zoom through its stem
      iPt = { x: ex.x + ex.width / 2, y: ex.y + ex.height * 0.55 };
    };
    layoutWord();
    onResize(layoutWord);

    // Torn edge: deterministic jagged polyline, two layers (sheet edge + paper fibre band).
    const rnd = rng(42); const tear = []; for (let y = 0; y <= 1.0001; y += 1 / 60) tear.push([y, (rnd() - 0.5) * 26 + Math.sin(y * 9) * 10]);

    const show = (n, on) => { n.hidden = !on; if (on) n.style.zIndex = 1; };
    const clearClip = n => { n.style.clipPath = 'none'; };

    return {
      update(t) {
        const { w: W, h: H } = size;
        scenes.forEach(n => { n.hidden = true; clearClip(n); n.style.zIndex = 0; });
        bands.forEach(b => (b.hidden = true)); rip.hidden = true;
        const cur = Math.floor(t / 2), local = t - cur * 2;
        const curEl = scenes[cur]; show(curEl, true);
        // every scene gets a slow push-in plus an entrance hit on its downbeat
        scenes.forEach((n, i) => {
          const lt = ((t - i * 2 - (i === 2 ? 0.42 : 0)) % 8 + 8) % 8;
          const h = hit(lt, 0, { antic: 0, punch: 0.08, shake: 0, stop: 0.03 });
          n.querySelector('.mw-in').style.transform = `scale(${(h.scale * (1 + 0.025 * lt)).toFixed(4)})`;
        });

        // C's content waits behind the letter window and punches in when the fly-through clears
        const cHidden = (cur === 1 && local >= 1.5) || (cur === 2 && local < 0.42);
        Cn.querySelector('.mw-in').style.visibility = cHidden ? 'hidden' : 'visible';
        moon.style.visibility = cHidden ? 'hidden' : 'visible';
        // B's own type drops out as the window pops, so the letters own the frame
        const bOut = cur === 1 ? E.inCubic(seg(local, 1.5, 1.62)) : cur === 2 ? 1 : 0;
        B.querySelector('.mw-in').style.opacity = String(1 - bOut);
        if (cur === 0 && local >= 1.45) {
          // STRIPE WIPE: three bands then the next scene, slanted, staggered 1/32 notes, landing on the downbeat.
          const slant = H * 0.35; const edge = i => lerp(-slant, W + slant, E.inOutCubic(seg(local, 1.45 + i * 0.07, 2.0 + i * 0.07 - 0.21)));
          const edges = [0, 1, 2, 3].map(edge);
          bands.forEach((b, i) => { b.hidden = false; b.style.clipPath = `polygon(${edges[i + 1]}px 0, ${edges[i]}px 0, ${edges[i] - slant}px 100%, ${edges[i + 1] - slant}px 100%)`; });
          show(B, true); B.style.zIndex = 2; B.style.clipPath = `polygon(${-slant}px 0, ${edges[3]}px 0, ${edges[3] - slant}px 100%, ${-slant * 2}px 100%)`;
        }
        if (cur === 1 && local >= 1.5) {
          // LETTER WINDOW: NIGHT pops in on beat 4 (C seen through the letters), then we fly through the I on the downbeat.
          const pop = spring(local - 1.5, { freq: 2.4, zeta: 0.5 });
          show(Cn, true); Cn.style.zIndex = 2; Cn.style.clipPath = 'url(#mw-night)';
          const s0 = 0.4 + 0.6 * pop;
          word.setAttribute('transform', `translate(${W / 2} ${H / 2}) scale(${s0}) translate(${-W / 2} ${-H / 2})`);
        }
        if (cur === 2 && local < 0.45) {
          const z = Math.pow(80, E.inCubic(seg(local, 0, 0.42)));
          if (z < 79) {
            show(B, true); show(Cn, true); Cn.style.zIndex = 2; Cn.style.clipPath = 'url(#mw-night)';
            word.setAttribute('transform', `translate(${iPt.x} ${iPt.y}) scale(${z}) translate(${-iPt.x} ${-iPt.y})`);
          }
        }
        if (cur === 2 && local >= 1.55) {
          // MOON IRIS MATCH CUT: the moon grows into the next world (same yellow), landing on the downbeat.
          const p = E.inExpo(seg(local, 1.55, 2.0));
          const mx = W * 0.78, my = H * 0.22, r0 = Math.min(W, H) * 0.06;
          const r = lerp(r0, Math.hypot(Math.max(mx, W - mx), Math.max(my, H - my)) * 1.02, p);
          show(D, true); D.style.zIndex = 2; D.style.clipPath = `circle(${r}px at ${mx}px ${my}px)`;
          D.querySelector('.mw-in').style.transform = 'scale(1.3)';
        }
        if (cur === 3 && local >= 1.45) {
          // TORN PAPER: the yellow sheet is ripped away right-to-left, exposing A; a paper fibre band trails the edge.
          const p = E.inOutQuart(seg(local, 1.45, 2.0));
          const x = lerp(-80, W + 120, p);
          const poly = (off, w) => tear.map(([y, j]) => `${x + j + off + (y - 0.5) * 140}px ${y * H}px`).concat([`${W + 400}px ${H}px`, `${W + 400}px 0px`]).join(',');
          show(A, true); A.style.zIndex = 0;
          rip.hidden = false; rip.style.zIndex = 1; rip.style.clipPath = `polygon(${poly(-14)})`;
          D.style.zIndex = 2; D.style.clipPath = `polygon(${poly(0)})`;
          D.style.transform = `rotate(${(p * 1.2).toFixed(2)}deg)`;
        } else D.style.transform = '';
      },
    };
  },
});
