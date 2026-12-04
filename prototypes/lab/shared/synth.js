// Pure-JS drum/bass synth. The SAME function renders the browser AudioBuffer and the
// WAV that tools/lab.mjs muxes into the recordings, so audio/visual sync in the videos
// is the sync of the page. No Web Audio graph, no samples, no network.
//
// Events are in beats (120 BPM => 0.5 s per beat). Types:
//   kick, hat, clap, bass{note}, stab{notes}, impact, riser{len}, tick{accent}, snap, sub{len}

export const SR = 48000;
export const BPM = 120;
export const SPB = 60 / BPM; // seconds per beat

const TAU = Math.PI * 2;

function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// RBJ biquad, coefficients recomputed on demand.
function biquad() {
  let b0 = 1, b1 = 0, b2 = 0, a1 = 0, a2 = 0, x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  return {
    set(type, f, q) {
      const w = TAU * Math.min(f, SR * 0.45) / SR, c = Math.cos(w), s = Math.sin(w), al = s / (2 * q);
      let n0, n1, n2;
      if (type === 'lp') { n0 = (1 - c) / 2; n1 = 1 - c; n2 = (1 - c) / 2; }
      else if (type === 'hp') { n0 = (1 + c) / 2; n1 = -(1 + c); n2 = (1 + c) / 2; }
      else { n0 = al; n1 = 0; n2 = -al; } // bp (constant 0 dB peak)
      const d0 = 1 + al;
      b0 = n0 / d0; b1 = n1 / d0; b2 = n2 / d0; a1 = (-2 * c) / d0; a2 = (1 - al) / d0;
    },
    run(x) {
      const y = b0 * x + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2;
      x2 = x1; x1 = x; y2 = y1; y1 = y;
      return y;
    },
  };
}

const midi = n => 440 * Math.pow(2, (n - 69) / 12);

function voice(buf, start, len, fn) {
  const i0 = Math.max(0, Math.round(start * SR));
  const n = Math.min(buf.length - i0, Math.round(len * SR));
  for (let i = 0; i < n; i++) buf[i0 + i] += fn(i / SR, i);
}

const V = {
  kick(buf, t0, g = 1) {
    let ph = 0;
    const r = rng(7);
    voice(buf, t0, 0.5, (t) => {
      const f = 46 + 120 * Math.exp(-t * 32) + 40 * Math.exp(-t * 300);
      ph += TAU * f / SR;
      const body = Math.sin(ph) * Math.exp(-t * 6.5) * (t < 0.002 ? t / 0.002 : 1);
      const click = (r() * 2 - 1) * Math.exp(-t * 900) * 0.35;
      return g * 0.9 * Math.tanh((body + click) * 1.6);
    });
  },
  hat(buf, t0, g = 1, open = false) {
    const r = rng(Math.round(t0 * 1000)); const hp = biquad(); hp.set('hp', 7500, 0.8);
    const k = open ? 14 : 70;
    voice(buf, t0, open ? 0.3 : 0.08, (t) => g * 0.16 * hp.run(r() * 2 - 1) * Math.exp(-t * k));
  },
  clap(buf, t0, g = 1) {
    const r = rng(11 + Math.round(t0 * 100)); const bp = biquad(); bp.set('bp', 1400, 1.1);
    voice(buf, t0, 0.35, (t) => {
      const bursts = [0, 0.011, 0.023].reduce((a, o) => a + (t >= o ? Math.exp(-(t - o) * 180) : 0), 0);
      const tail = t > 0.023 ? Math.exp(-(t - 0.023) * 14) * 0.5 : 0;
      return g * 0.55 * bp.run(r() * 2 - 1) * (bursts * 0.6 + tail) * 2.2;
    });
  },
  snap(buf, t0, g = 1) {
    const r = rng(3 + Math.round(t0 * 100)); const bp = biquad(); bp.set('bp', 2600, 2);
    voice(buf, t0, 0.12, (t) => g * 0.5 * bp.run(r() * 2 - 1) * Math.exp(-t * 45) * 2);
  },
  bass(buf, t0, g = 1, note = 41, len = 0.22) {
    const lp = biquad(); let ph = 0, ph2 = 0; const f = midi(note);
    voice(buf, t0, len + 0.05, (t, i) => {
      if (i % 16 === 0) lp.set('lp', 180 + 1600 * Math.exp(-t * 18), 0.9);
      ph += f / SR; ph2 += f * 1.006 / SR;
      const saw = (ph % 1) * 2 - 1 + ((ph2 % 1) * 2 - 1) * 0.6;
      const env = Math.min(1, t / 0.004) * (t < len ? 1 : Math.exp(-(t - len) * 80));
      return g * 0.32 * lp.run(saw) * env + g * 0.25 * Math.sin(TAU * f * 0.5 * t) * env;
    });
  },
  stab(buf, t0, g = 1, notes = [65, 68, 72, 75]) {
    const lp = biquad(); const ph = notes.map(() => 0);
    voice(buf, t0, 0.7, (t, i) => {
      if (i % 16 === 0) lp.set('lp', 500 + 5200 * Math.exp(-t * 9), 1.4);
      let s = 0;
      notes.forEach((n, k) => { ph[k] += midi(n) * (1 + (k - 1.5) * 0.003) / SR; s += (ph[k] % 1) * 2 - 1; });
      const env = Math.min(1, t / 0.003) * Math.exp(-t * 5.5);
      return g * 0.12 * lp.run(s) * env;
    });
  },
  impact(buf, t0, g = 1) {
    const r = rng(99 + Math.round(t0 * 10)); const lp = biquad(); let ph = 0;
    voice(buf, t0, 2.2, (t, i) => {
      if (i % 32 === 0) lp.set('lp', 300 + 7000 * Math.exp(-t * 3), 0.7);
      ph += TAU * (34 + 90 * Math.exp(-t * 20)) / SR;
      const boom = Math.sin(ph) * Math.exp(-t * 2.4);
      const crash = lp.run(r() * 2 - 1) * Math.exp(-t * 2.2) * 0.42;
      return g * 0.85 * Math.tanh(boom * 1.4 + crash);
    });
  },
  riser(buf, t0, g = 1, len = 2) {
    const r = rng(5); const bp = biquad(); let ph = 0;
    voice(buf, t0, len, (t, i) => {
      const p = t / len;
      if (i % 32 === 0) bp.set('bp', 300 * Math.pow(30, p), 2.5);
      ph += TAU * (220 * Math.pow(2, p * 2)) / SR;
      const env = p * p * (p < 0.985 ? 1 : (1 - p) / 0.015);
      return g * (bp.run(r() * 2 - 1) * 0.5 + Math.sin(ph) * 0.06 * p) * env;
    });
  },
  sub(buf, t0, g = 1, len = 1.5) {
    voice(buf, t0, len, (t) => g * 0.6 * Math.sin(TAU * (40 + 30 * Math.exp(-t * 6)) * t) * Math.exp(-t * 1.6) * Math.min(1, t / 0.01));
  },
  tick(buf, t0, g = 1, accent = false) {
    const f = accent ? 2000 : 1500;
    voice(buf, t0, 0.04, (t) => g * 0.2 * Math.sin(TAU * f * t) * Math.exp(-t * 120));
  },
};

// A pleasant default groove: four-on-the-floor kick, offbeat hats, clap on 2 & 4,
// offbeat house bass on an F-minor loop. `drop` lists beats where the kick/bass
// sit out (anticipation gaps) so hits land harder.
const PROG = [41, 41, 37, 39]; // F, F, Db, Eb (one per bar)
export function groove(bars, { kick = true, hats = true, clap = true, bass = true, drop = [], bassProg = PROG } = {}) {
  const ev = [];
  const out = new Set(drop);
  for (let b = 0; b < bars * 4; b++) {
    if (out.has(b)) continue;
    if (kick) ev.push({ beat: b, type: 'kick' });
    if (hats) ev.push({ beat: b + 0.5, type: 'hat', gain: b % 2 ? 1 : 0.8 });
    if (clap && b % 4 % 2 === 1) ev.push({ beat: b, type: 'clap', gain: 0.8 });
    if (bass) ev.push({ beat: b + 0.5, type: 'bass', note: bassProg[Math.floor(b / 4) % bassProg.length] });
  }
  return ev;
}

export function render(events, seconds) {
  const buf = new Float32Array(Math.ceil(seconds * SR));
  for (const e of events) {
    const t0 = e.beat * SPB;
    const g = e.gain ?? 1;
    switch (e.type) {
      case 'hat': V.hat(buf, t0, g, e.open); break;
      case 'bass': V.bass(buf, t0, g, e.note, e.len); break;
      case 'stab': V.stab(buf, t0, g, e.notes); break;
      case 'riser': V.riser(buf, t0, g, (e.beats ?? 4) * SPB); break;
      case 'sub': V.sub(buf, t0, g, e.len); break;
      case 'tick': V.tick(buf, t0, g, e.accent); break;
      default: V[e.type]?.(buf, t0, g);
    }
  }
  let peak = 0;
  for (let i = 0; i < buf.length; i++) { buf[i] = Math.tanh(buf[i] * 0.95); peak = Math.max(peak, Math.abs(buf[i])); }
  const norm = peak > 0 ? 0.89 / peak : 1;
  for (let i = 0; i < buf.length; i++) buf[i] *= norm;
  return buf;
}

export function wav(samples) {
  const out = new DataView(new ArrayBuffer(44 + samples.length * 2));
  const str = (o, s) => [...s].forEach((c, i) => out.setUint8(o + i, c.charCodeAt(0)));
  str(0, 'RIFF'); out.setUint32(4, 36 + samples.length * 2, true); str(8, 'WAVE'); str(12, 'fmt ');
  out.setUint32(16, 16, true); out.setUint16(20, 1, true); out.setUint16(22, 1, true);
  out.setUint32(24, SR, true); out.setUint32(28, SR * 2, true); out.setUint16(32, 2, true); out.setUint16(34, 16, true);
  str(36, 'data'); out.setUint32(40, samples.length * 2, true);
  for (let i = 0; i < samples.length; i++) out.setInt16(44 + i * 2, Math.max(-1, Math.min(1, samples[i])) * 32767, true);
  return new Uint8Array(out.buffer);
}
