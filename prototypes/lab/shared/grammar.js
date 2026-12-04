// Hit grammar: the reusable vocabulary of a motion-graphics "hit".
//   anticipation (pull back / squash) -> punch (overshoot scale) -> hitstop (freeze)
//   -> shake (decaying noise) -> settle; plus a colour flash-cut on the frame of impact.
// Everything is a pure function of transport time, so it survives seek/pause/replay.

import { clamp, E, noise, spring } from './motion.js';

/**
 * @param {number} t      transport time (s)
 * @param {number} at     hit time (s), usually a downbeat
 * @param {object} o
 *   o.antic   seconds of anticipation before the hit (0 = none)
 *   o.pull    anticipation scale dip (0.08 = shrink 8%)
 *   o.punch   overshoot amount (0.25 = +25% at peak)
 *   o.stop    hitstop length in seconds (freeze held on the punched pose)
 *   o.shake   shake amplitude in px
 *   o.flash   seconds the flash-cut lasts (frames at 60 fps = flash * 60)
 */
export function hit(t, at, o = {}) {
  const { antic = 0.25, pull = 0.08, punch = 0.22, stop = 0.05, shake = 18, flash = 0.067, freq = 2.6, zeta = 0.32, squash = 0.12 } = o;
  const out = { scale: 1, sx: 1, sy: 1, x: 0, y: 0, rot: 0, flash: 0, active: false, pre: 0, post: 0 };
  if (t < at - antic) return out;
  if (t < at) {
    // Anticipation: ease into a pulled-back, squashed pose.
    const p = E.inCubic(clamp((t - (at - antic)) / antic));
    out.pre = p;
    out.scale = 1 - pull * p;
    out.sx = 1 + squash * p * 0.6;
    out.sy = 1 - squash * p;
    out.active = true;
    return out;
  }
  const dt = t - at;
  out.active = dt < 1.2;
  out.post = dt;
  // Hitstop: hold the peak pose, then release into a spring settle.
  const s = dt < stop ? 0 : dt - stop;
  const peak = 1 + punch;
  const sp = dt < stop ? 0 : spring(s, { freq, zeta });
  out.scale = peak + (1 - peak) * sp;
  const stretch = (out.scale - 1) * 0.5;
  out.sx = 1 + stretch * 0.4;
  out.sy = 1 + stretch * 1.2;
  const env = Math.exp(-s * 7) * (dt < stop ? 1 : 1);
  out.x = noise(at * 13 + s * 38) * shake * env;
  out.y = noise(at * 7 + 50 + s * 41) * shake * env;
  out.rot = noise(at * 3 + 90 + s * 30) * 2.2 * env * (shake / 18);
  out.flash = dt < flash ? 1 : 0;
  return out;
}

// Most recent hit at or before t (and the next one for anticipation), from a sorted list.
export function nearestHit(t, hits, antic = 0.25) {
  let cur = null;
  for (const h of hits) {
    const at = typeof h === 'number' ? h : h.at;
    if (at - antic <= t) cur = h; else break;
  }
  return cur;
}
