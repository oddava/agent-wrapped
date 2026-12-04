// 02 Number staging — Canvas2D slot reels with true multi-sample motion smear (180° shutter),
// velocity-matched spring locks on the beat, a hard cut to the payoff, and an odometer count-up
// with real carry mechanics. Zero dependencies.
import { lab, canvas, C } from '../shared/lab.js';
import { groove } from '../shared/synth.js';
import { hit } from '../shared/grammar.js';
import { E, clamp, seg, spring, lerp } from '../shared/motion.js';

const TARGET = [9, 9, 4];
const LOCKS = [2.0, 2.5, 3.0];
const SHUTTER = 1 / 120; // 180° at 60 fps

// Spin speed in digits/s: twitch, accelerate into a blur, then each reel brakes before its lock
// (suspense, and it keeps the lock overshoot to a believable fraction of a digit).
const LOCK_V = 9;
const baseSpeed = t => 1.2 + 38 * E.inOutCubic(clamp((t - 0.25) / 1.6));
const speedK = L => t => lerp(baseSpeed(t), LOCK_V, E.inOutCubic(clamp((t - (L - 0.55)) / 0.4)));
const table = sp => { const tab = new Float64Array(8001); for (let i = 1; i <= 8000; i++) tab[i] = tab[i - 1] + sp(i / 1000) / 1000; return t => tab[Math.max(0, Math.min(8000, Math.round(t * 1000)))]; };

// Damped oscillator that starts g digits short of the target with the spin's velocity v0.
const W = Math.PI * 2 * 3.1, Z = 0.42, WD = W * Math.sqrt(1 - Z * Z);
const settle = (x, g, v0) => Math.exp(-Z * W * x) * (-g * Math.cos(WD * x) + ((v0 - Z * W * g) / WD) * Math.sin(WD * x));
const reels = TARGET.map((d, k) => {
  const L = LOCKS[k], sp = speedK(L), F = table(sp), v0 = LOCK_V;
  // Pick the gap that gives ~0.22 digit overshoot, and when it first crosses the target.
  let best = null;
  for (let g = 0.2; g < 4; g += 0.01) {
    let max = -1, cross = null;
    for (let x = 0; x < 1.2; x += 0.001) { const y = settle(x, g, v0); if (cross === null && y >= 0) cross = x; max = Math.max(max, y); }
    if (cross !== null && (!best || Math.abs(max - 0.22) < Math.abs(best.max - 0.22))) best = { g, max, cross };
  }
  const { g, cross } = best;
  const A = L - cross;
  const ph = (((d - g - F(A)) % 10) + 10) % 10;
  const N = ph + F(A) + g;
  return t => (t < A ? ph + F(t) : N + settle(t - A, g, v0));
});

// Odometer for "41": continuous value, tens wheel carries during the last tenth of each ones turn.
const count = t => 41 * E.outQuart(seg(t, 6.25, 7.05));
const ones = t => count(t);
const tens = t => { const v = count(t); return Math.floor(v / 10) + clamp(v % 10 - 9); };

const events = [
  ...groove(4, { drop: [3, 14, 15], bass: true }),
  { beat: 0, type: 'stab', gain: 0.6 }, { beat: 1, type: 'stab', gain: 0.6 }, { beat: 2, type: 'stab', gain: 0.6 },
  { beat: 1, type: 'riser', beats: 3, gain: 0.7 },
  { beat: 4, type: 'stab', notes: [65, 68, 72, 77], gain: 0.9 }, { beat: 5, type: 'stab', notes: [65, 68, 72, 77], gain: 0.9 }, { beat: 6, type: 'stab', notes: [68, 72, 75, 80], gain: 1 },
  { beat: 7, type: 'snap' }, { beat: 7.5, type: 'snap' },
  { beat: 8, type: 'impact', gain: 1 }, { beat: 8, type: 'sub', len: 1.8 },
  { beat: 9, type: 'stab', notes: [72, 77, 80, 84], gain: 0.7 },
  { beat: 12, type: 'impact', gain: 0.5 }, { beat: 12.5, type: 'riser', beats: 1.5, gain: 0.5 },
  { beat: 14, type: 'stab', notes: [65, 69, 72, 77], gain: 0.9 },
];

lab({
  id: '02', title: 'Number staging', tool: 'Canvas2D · multi-sample smear · spring locks · odometer carry', bars: 4, events,
  holds: [1.0, 3.4, 5.6, 7.4],
  mount(stage, { size }) {
    const { ctx } = canvas(stage);
    const buf = document.createElement('canvas');
    const bctx = buf.getContext('2d');
    const font = (px, stretch = 'normal', w = 900) => { ctx.font = `${w} ${px}px Anybody`; ctx.fontStretch = stretch; };

    // Draw one reel window with motion smear: S samples between shutter open/close positions,
    // accumulated additively in an offscreen buffer, then tinted with source-in.
    function reel(x, y, w, h, pA, pB, color, fs, pitch) {
      const r = size.dpr;
      const bw = Math.ceil(w * r), bh = Math.ceil(h * r);
      if (buf.width < bw || buf.height < bh) { buf.width = Math.max(buf.width, bw); buf.height = Math.max(buf.height, bh); }
      bctx.setTransform(r, 0, 0, r, 0, 0);
      bctx.globalCompositeOperation = 'source-over';
      bctx.clearRect(0, 0, w, h);
      bctx.globalCompositeOperation = 'lighter';
      bctx.font = `900 ${fs}px Anybody`; bctx.textAlign = 'center'; bctx.textBaseline = 'middle';
      const span = Math.abs(pB - pA) * pitch;
      const S = Math.max(1, Math.min(40, Math.ceil(span / 5)));
      bctx.fillStyle = '#fff';
      bctx.globalAlpha = 1 / S;
      for (let j = 0; j < S; j++) {
        const p = S === 1 ? (pA + pB) / 2 : lerp(pA, pB, j / (S - 1));
        const i0 = Math.floor(p);
        for (let i = i0 - 1; i <= i0 + 2; i++) {
          const yy = h / 2 + (i - p) * pitch + fs * 0.035;
          if (yy < -pitch || yy > h + pitch) continue;
          bctx.fillText(String(((i % 10) + 10) % 10), w / 2, yy);
        }
      }
      bctx.globalAlpha = 1;
      bctx.globalCompositeOperation = 'source-in';
      bctx.fillStyle = color; bctx.fillRect(0, 0, w, h);
      ctx.drawImage(buf, 0, 0, bw, bh, x, y, w, h);
    }
    function drum(x, y, w, h) { // cylinder shading on a reel window: reads as a physical drum
      const g = ctx.createLinearGradient(0, y, 0, y + h);
      g.addColorStop(0, 'rgba(20,18,23,.55)'); g.addColorStop(0.22, 'rgba(20,18,23,0)');
      g.addColorStop(0.78, 'rgba(20,18,23,0)'); g.addColorStop(1, 'rgba(20,18,23,.55)');
      ctx.fillStyle = g; ctx.fillRect(x, y, w, h);
    }
    const rr = (x, y, w, h, r) => { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); };

    return {
      update(t) {
        const { w: W, h: H } = size;
        const bar = Math.floor(t / 2);
        ctx.save();
        // global hit grammar: shake/punch on each lock and on the payoff
        const hits = [...LOCKS.map(a => [a, { punch: 0.05, shake: 10, stop: 0.03, antic: 0 }]), [4, { punch: 0.18, shake: 26, stop: 0.07, antic: 0.5, pull: 0.12 }], [6, { punch: 0.08, shake: 12, antic: 0 }]];
        let hh = { x: 0, y: 0, rot: 0, scale: 1, sx: 1, sy: 1, flash: 0 };
        for (const [a, o] of hits) { const v = hit(t, a, o); if (v.active) hh = v; }
        ctx.translate(W / 2 + hh.x, H / 2 + hh.y);
        ctx.rotate(hh.rot * Math.PI / 180);

        if (bar < 2) {
          ctx.fillStyle = C.ink; ctx.fillRect(-W, -H, W * 2, H * 2);
          const fs = Math.min(H * 0.6, W * 0.3);
          const ww = fs * 0.74, wh = fs * 1.02, gap = fs * 0.08;
          const total = ww * 3 + gap * 2;
          ctx.scale(hh.scale * hh.sx, hh.scale * hh.sy);
          // label builds word by word on the beat
          font(Math.round(fs * 0.17), 'semi-condensed');
          ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic'; ctx.fillStyle = C.lemon;
          const words = ['HOURS', ' WITH', ' YOUR AGENTS'];
          let lx = -total / 2; const ly = -wh / 2 - fs * 0.12;
          words.forEach((wd, i) => { const p = E.outExpo(seg(t, i * 0.5, i * 0.5 + 0.25)); ctx.globalAlpha = p; ctx.fillText(wd, lx, ly + (1 - p) * fs * 0.1); lx += ctx.measureText(wd).width; });
          ctx.globalAlpha = 1;
          TARGET.forEach((_, k) => {
            const x = -total / 2 + k * (ww + gap), y = -wh / 2;
            const locked = t >= LOCKS[k];
            const lh = hit(t, LOCKS[k], { punch: 0.12, antic: 0, shake: 0, stop: 0.04 });
            ctx.save();
            ctx.translate(x + ww / 2, y + wh / 2); ctx.scale(lh.scale, lh.scale); ctx.translate(-(x + ww / 2), -(y + wh / 2));
            rr(x, y, ww, wh, fs * 0.07);
            ctx.fillStyle = lh.flash ? C.lemon : locked ? C.tomato : '#2a2630'; ctx.fill();
            ctx.save(); ctx.clip();
            const f = reels[k];
            reel(x, y, ww, wh, f(t - SHUTTER / 2), f(t + SHUTTER / 2), locked ? C.ink : C.paper, fs, fs * 0.98);
            drum(x, y, ww, wh);
            ctx.restore(); ctx.restore();
          });
        } else if (bar === 2) {
          // PAYOFF: hard cut to a poster. Number fills the frame; banner stamps in on beat 2.
          ctx.fillStyle = hh.flash ? C.tomato : C.lemon; ctx.fillRect(-W, -H, W * 2, H * 2);
          ctx.scale(hh.scale * hh.sx, hh.scale * hh.sy);
          const fs = Math.min(H * 0.74, W * 0.42);
          font(fs, 'normal'); ctx.textBaseline = 'alphabetic'; ctx.textAlign = 'center';
          ctx.letterSpacing = `${-fs * 0.05}px`;
          const nw = ctx.measureText('994').width;
          ctx.fillStyle = C.ink; ctx.fillText('994', fs * 0.12, fs * 0.3);
          ctx.letterSpacing = '0px';
          // the ≈ is part of the fact, staged as its own hit half a beat later
          const ap = spring(t - 4.25, { freq: 2.6, zeta: 0.5 });
          font(fs * 0.42, 'normal'); ctx.fillStyle = C.tomato;
          ctx.save(); ctx.translate(-nw / 2 + fs * 0.12 - fs * 0.24, -fs * 0.2); ctx.scale(ap, ap); ctx.rotate((1 - ap) * -0.6); ctx.fillText('≈', 0, fs * 0.14); ctx.restore();
          // HOURS banner slaps in on beat 2 with overshoot and a skew settle
          const bp = hit(t, 4.5, { antic: 0, punch: 0.25, shake: 0, stop: 0.04 });
          if (t >= 4.5) {
            ctx.save(); ctx.translate(fs * 0.25, fs * 0.42); ctx.rotate(-0.06); ctx.scale(bp.scale, bp.scale);
            font(fs * 0.25, 'expanded'); ctx.letterSpacing = `${fs * 0.01}px`;
            const bw = ctx.measureText('HOURS').width + fs * 0.16;
            ctx.fillStyle = C.cobalt; ctx.fillRect(-bw / 2, -fs * 0.17, bw, fs * 0.3);
            ctx.fillStyle = C.paper; ctx.fillText('HOURS', 0, fs * 0.075);
            ctx.letterSpacing = '0px';
            ctx.restore();
          }
          // sticker on beat 3
          if (t >= 5.0) {
            const sp = hit(t, 5.0, { antic: 0, punch: 0.3, shake: 0, stop: 0.03 });
            ctx.save(); ctx.translate(-nw * 0.42, fs * 0.46); ctx.rotate(0.09); ctx.scale(sp.scale, sp.scale);
            font(fs * 0.075, 'semi-condensed'); const tw = ctx.measureText('WITH YOUR AGENTS').width;
            ctx.fillStyle = C.ink; rr(-tw / 2 - fs * 0.04, -fs * 0.06, tw + fs * 0.08, fs * 0.11, fs * 0.055); ctx.fill();
            ctx.fillStyle = C.lemon; ctx.fillText('WITH YOUR AGENTS', 0, fs * 0.025);
            ctx.restore();
          }
        } else {
          // RECOGNITION: odometer count-up 0 -> 41, carries on the tens wheel, then DAYS stamps.
          ctx.fillStyle = hh.flash ? C.lemon : C.cobalt; ctx.fillRect(-W, -H, W * 2, H * 2);
          const fs = Math.min(H * 0.62, W * 0.34);
          const pre = hit(t, 8, { antic: 0.35, pull: 0.1, punch: 0, shake: 0 });
          ctx.scale(pre.scale * pre.sx, pre.scale * pre.sy);
          const intro = E.outExpo(seg(t, 6, 6.35));
          font(fs * 0.16, 'semi-condensed'); ctx.textAlign = 'left'; ctx.fillStyle = C.paper;
          ctx.fillText('THAT’S', -fs * 0.95, -fs * 0.52 + (1 - intro) * 40);
          const dw = fs * 0.62, dh = fs * 0.9;
          font(fs * 0.42, 'normal'); ctx.fillStyle = C.lemon; ctx.textAlign = 'right';
          ctx.fillText('≈', -fs * 0.62, fs * 0.08);
          [tens, ones].forEach((f, k) => {
            const x = -fs * 0.6 + k * dw, y = -dh / 2;
            ctx.save(); ctx.beginPath(); ctx.rect(x, y, dw, dh); ctx.clip();
            reel(x, y, dw, dh, f(t - SHUTTER / 2), f(t + SHUTTER / 2), C.lemon, fs, fs);
            ctx.restore();
          });
          if (t >= 7.0) {
            const dp = hit(t, 7.0, { antic: 0, punch: 0.3, shake: 0, stop: 0.04 });
            ctx.save(); ctx.translate(fs * 0.62, fs * 0.5); ctx.rotate(-0.07); ctx.scale(dp.scale, dp.scale);
            font(fs * 0.3, 'expanded'); ctx.textAlign = 'center';
            const dw2 = ctx.measureText('DAYS').width + fs * 0.12; ctx.fillStyle = C.tomato; ctx.fillRect(-dw2 / 2, -fs * 0.2, dw2, fs * 0.33);
            ctx.fillStyle = C.paper; ctx.fillText('DAYS', 0, fs * 0.08); ctx.restore();
          }
        }
        ctx.restore();
      },
    };
  },
});
