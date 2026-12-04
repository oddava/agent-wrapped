// Time-pure motion helpers. Every function maps transport time -> value, so any shot built
// with them can seek, pause, reverse and be frame-captured deterministically.

export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const lerp = (a, b, t) => a + (b - a) * t;
export const inv = (a, b, x) => clamp((x - a) / (b - a));
export const remap = (x, a, b, c, d, ease = E.linear) => lerp(c, d, ease(inv(a, b, x)));
export const mix = (a, b, t) => a.map((v, i) => lerp(v, b[i], t));

export const E = {
  linear: t => t,
  inQuad: t => t * t,
  outQuad: t => 1 - (1 - t) * (1 - t),
  inCubic: t => t * t * t,
  outCubic: t => 1 - Math.pow(1 - t, 3),
  inOutCubic: t => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2),
  outQuart: t => 1 - Math.pow(1 - t, 4),
  inQuart: t => t * t * t * t,
  inOutQuart: t => (t < 0.5 ? 8 * t ** 4 : 1 - Math.pow(-2 * t + 2, 4) / 2),
  outQuint: t => 1 - Math.pow(1 - t, 5),
  outExpo: t => (t >= 1 ? 1 : 1 - Math.pow(2, -10 * t)),
  inExpo: t => (t <= 0 ? 0 : Math.pow(2, 10 * t - 10)),
  inOutExpo: t => (t <= 0 ? 0 : t >= 1 ? 1 : t < 0.5 ? Math.pow(2, 20 * t - 10) / 2 : (2 - Math.pow(2, -20 * t + 10)) / 2),
  outBack: (t, s = 1.70158) => 1 + (s + 1) * Math.pow(t - 1, 3) + s * Math.pow(t - 1, 2),
  inBack: (t, s = 1.70158) => (s + 1) * t * t * t - s * t * t,
  // Snappy "motion designer" curve: fast in, long settle (like AE easy-ease 90% influence).
  snap: t => 1 - Math.pow(1 - t, 6),
};

// Closed-form damped spring step response 0 -> 1. zeta < 1 overshoots.
export function spring(t, { freq = 2.2, zeta = 0.45 } = {}) {
  if (t <= 0) return 0;
  const w = Math.PI * 2 * freq;
  if (zeta >= 1) return 1 - (1 + w * t) * Math.exp(-w * t);
  const wd = w * Math.sqrt(1 - zeta * zeta);
  return 1 - Math.exp(-zeta * w * t) * (Math.cos(wd * t) + (zeta * w / wd) * Math.sin(wd * t));
}
// Decaying oscillation 0 -> 0 (impulse response), for wobble after a hit.
export function wobble(t, { freq = 3, decay = 5 } = {}) {
  if (t <= 0) return 0;
  return Math.sin(t * Math.PI * 2 * freq) * Math.exp(-t * decay);
}

// Progress of a segment [start, end] in seconds.
export const seg = (t, start, end, ease = E.linear) => ease(inv(start, end, t));

// Piecewise keyframes: keys = [[time, value, easeIntoThisKey?], ...]. Values may be arrays.
export function keys(t, ks) {
  if (t <= ks[0][0]) return ks[0][1];
  for (let i = 1; i < ks.length; i++) {
    const [t1, v1, ease = E.inOutCubic] = ks[i];
    const [t0, v0] = ks[i - 1];
    if (t <= t1) {
      const p = ease(inv(t0, t1, t));
      return Array.isArray(v0) ? mix(v0, v1, p) : lerp(v0, v1, p);
    }
  }
  return ks[ks.length - 1][1];
}

// Deterministic randomness.
export function rng(seed = 1) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export function hash(n) {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
}
// Smooth 1D value noise in [-1, 1].
export function noise(x) {
  const i = Math.floor(x), f = x - i, u = f * f * (3 - 2 * f);
  return lerp(hash(i), hash(i + 1), u) * 2 - 1;
}

// Seconds <-> beats at 120 BPM.
export const BEAT = 0.5;
export const BAR = 2;
export const beat = n => n * BEAT;

// Fixed-step simulation that can seek: steps forward to t, re-simulates from 0 when t goes back.
export function stepper({ reset, step, h = 1 / 120 }) {
  let now = 0;
  reset();
  return function to(t) {
    if (t < now - 1e-9) { reset(); now = 0; }
    let n = 0;
    while (now + h <= t + 1e-9 && n < 20000) { step(h, now); now += h; n++; }
    return now;
  };
}
