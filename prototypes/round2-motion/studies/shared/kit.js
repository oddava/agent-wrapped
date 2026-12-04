// Motion kit for the studies: layers, the odometer "rack", word cards, and the
// beat-grid grammar (cut-in with settle, whip arrival, anticipation pull, hit shake).
// Everything is a pure function of t so the recorder can render any frame.

import { clamp, E, spring, noise, inv } from './motion.js';
export { clamp, E, spring, noise, inv };
export const BEAT = 0.5, BAR = 2;
export const at = (bar, beat = 1) => (bar - 1) * BAR + (beat - 1) * BEAT;
export const F = 1 / 30; // one frame at the 30 fps the recordings use

export function layer(parent, html = '', cls = '', style = {}) {
  const d = document.createElement('div');
  d.className = 'layer ' + cls;
  d.innerHTML = html;
  Object.assign(d.style, style);
  parent.appendChild(d);
  return d;
}

/** Transform a layer. x,y = centre position in stage px. */
export function put(el, { x = 0, y = 0, s = 1, sx = 1, sy = 1, r = 0, o = 1, vis = true } = {}) {
  if (!vis || o <= 0.001) { el.style.visibility = 'hidden'; return; }
  el.style.visibility = 'visible';
  el.style.opacity = o >= 0.999 ? '' : String(o);
  el.style.transform = `translate(${x}px, ${y}px) translate(-50%, -50%) rotate(${r}deg) scale(${s * sx}, ${s * sy})`;
}
export const live = (t, a, b) => t >= a && t < b;

// ---- grammar ----------------------------------------------------------------
// CUT-IN: element appears ON the beat already oversized and settles (no fade).
export function cutIn(t, a, { over = 0.14, freq = 3.2, zeta = 0.42 } = {}) {
  if (t < a) return 0;
  return 1 + over * (1 - spring(t - a, { freq, zeta }));
}
// WHIP: element travels in and ARRIVES on beat a; dur seconds of travel before it.
export function whip(t, a, dur = 4 * F, ease = E.inCubic) {
  return ease(clamp((t - (a - dur)) / dur));
}
// SETTLE-OUT: travel after a.
export const after = (t, a, dur, ease = E.outCubic) => ease(clamp((t - a) / dur));
// Anticipation pull before a hit, released on the hit with overshoot.
export function antic(t, a, { len = 0.25, pull = 0.06, over = 0.12 } = {}) {
  if (t < a - len) return 1;
  if (t < a) return 1 - pull * E.inCubic((t - (a - len)) / len);
  return 1 + over * (1 - spring(t - a, { freq: 2.6, zeta: 0.35 }));
}
// Hit shake (px) decaying after a.
export function shake(t, a, amp = 14, decay = 9) {
  if (t < a || t > a + 0.8) return [0, 0];
  const env = Math.exp(-(t - a) * decay) * amp;
  return [noise(a * 13 + (t - a) * 40) * env, noise(a * 7 + 50 + (t - a) * 43) * env];
}
/** Which of the ordered keys [[t0,v0],[t1,v1]...] is current (hard cuts). */
export function step(t, ks) {
  let v = ks[0][1];
  for (const [kt, kv] of ks) if (t >= kt) v = kv;
  return v;
}

// ---- odometer rack ------------------------------------------------------------
// A row of slots. Each slot has a forward-rolling reel driven by a list of
// [time, char] changes; width w (0..1) lets slots collapse and appear (compaction).
const REEL = '01234567890';
export function rack(parent, { n = 5, unit = 200, font = 'Dela', cls = '', colonAt = 2 } = {}) {
  const root = layer(parent, '', 'rack ' + cls);
  Object.assign(root.style, { width: '0px', height: '0px' });
  const inner = document.createElement('div');
  inner.style.position = 'absolute';
  root.appendChild(inner);
  const lh = unit * 1.0;
  const slots = [];
  for (let i = 0; i < n; i++) {
    const s = document.createElement('div');
    const colon = i === colonAt;
    Object.assign(s.style, { position: 'absolute', top: '0', height: lh + 'px', overflow: 'hidden', fontFamily: font, fontSize: unit + 'px', lineHeight: lh + 'px', textAlign: 'center' });
    const reel = document.createElement('div');
    reel.innerHTML = colon ? ':' : [...REEL].map((c) => `<div>${c}</div>`).join('');
    reel.style.willChange = 'transform';
    s.appendChild(reel);
    const box = document.createElement('div');
    box.className = 'rack-empty';
    Object.assign(box.style, { position: 'absolute', inset: `${lh * 0.1}px ${unit * 0.06}px`, border: `${unit * 0.04}px dashed currentColor`, borderRadius: unit * 0.04 + 'px', display: 'none' });
    s.appendChild(box);
    inner.appendChild(s);
    slots.push({ s, reel, box, colon, cw: colon ? unit * 0.34 : unit * 0.7 });
  }
  return {
    root, unit, lh,
    /** spec: [{pos, w, empty, blur}] per slot */
    draw(spec) {
      let total = 0;
      spec.forEach((p, i) => (total += slots[i].cw * (p.w ?? 1)));
      let x = -total / 2;
      spec.forEach((p, i) => {
        const sl = slots[i];
        const w = p.w ?? 1;
        const cw = sl.cw * w;
        sl.s.style.left = x + 'px';
        sl.s.style.width = sl.cw + 'px';
        sl.s.style.transform = `translateX(${-(sl.cw - cw) / 2}px) scaleX(${Math.max(w, 0.0001)})`;
        sl.s.style.visibility = w < 0.01 ? 'hidden' : 'visible';
        if (!sl.colon) {
          const pos = ((p.pos % 10) + 10) % 10;
          sl.reel.style.transform = `translateY(${-pos * lh}px)`;
          sl.reel.style.filter = p.blur ? `blur(${p.blur}px)` : '';
          sl.reel.style.visibility = p.empty ? 'hidden' : 'visible';
        }
        sl.box.style.display = p.empty ? 'block' : 'none';
        x += cw;
      });
      inner.style.top = -lh / 2 + 'px';
      return total;
    },
  };
}

/** Reel position for a slot from a change list [[t, digit], ...]; forward rolls only. */
export function reelPos(t, changes, roll = 0.16, ease = E.outBack) {
  let base = changes[0][1], cur = base, pos = base;
  for (let i = 1; i < changes.length; i++) {
    const [ct, d] = changes[i];
    if (t < ct) break;
    const dist = (((d - cur) % 10) + 10) % 10;
    const next = changes[i + 1];
    const dur = Math.min(roll, next ? next[0] - ct : roll);
    const p = dur <= 0 ? 1 : ease(clamp((t - ct) / dur));
    pos = base + dist * p;
    base += dist;
    cur = d;
  }
  return pos;
}

/** Sample a numeric value function into per-digit change lists (for counters/clocks). */
export function sampleDigits(fn, t0, t1, digitsOf, hz = 240) {
  const lists = [];
  let prev = null;
  for (let i = 0; i <= (t1 - t0) * hz; i++) {
    const t = t0 + i / hz;
    const ds = digitsOf(fn(t));
    ds.forEach((d, k) => {
      lists[k] ??= [[-1, d]];
      if (!prev || prev[k] !== d) { if (prev) lists[k].push([t, d]); else lists[k][0] = [-1, d]; }
    });
    prev = ds;
  }
  return lists;
}

// ---- word cards -------------------------------------------------------------
export function words(parent, text, cls = '', style = {}) {
  const el = layer(parent, text.split(' ').map((w) => `<span class="w">${w}</span>`).join(' '), 'card ' + cls, style);
  el.ws = [...el.querySelectorAll('.w')];
  return el;
}
