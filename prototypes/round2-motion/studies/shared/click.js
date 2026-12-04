// Click-track renderer shared by the browser preview and tools/record.mjs, so the muxed
// recordings carry exactly the audio the page plays. 120 BPM, 4/4. Pure JS, no samples.
//   - beat: short tick (downbeats higher)
//   - hits: low thump + noise burst at the structural hits of the sequence
//   - risers: filtered noise swell ending on a hit

export const SR = 48000;
export const BPM = 120;
export const BEAT = 60 / BPM; // 0.5 s
export const BAR = BEAT * 4; // 2.0 s
/** bar.beat (1-based, beat may be fractional) -> seconds */
export const at = (bar, beat = 1) => (bar - 1) * BAR + (beat - 1) * BEAT;

// Default structure from production/round2/SEQUENCE.md + SCRIPT.md (O1 + R1 + T1).
export const DEFAULT_HITS = [
  { t: at(3, 1), g: 0.6 }, // "Our turn."
  { t: at(5, 1), g: 1.0 }, // bar-5 downbeat: the hit
  { t: at(6, 3), g: 0.5 },
  { t: at(6, 4), g: 0.6 },
  { t: at(7, 1), g: 1.0 }, // ≈ 994
  { t: at(9, 3), g: 0.5 }, // "So close."
  { t: at(12, 3), g: 0.9 }, // 03:58 slam
];
export const DEFAULT_RISERS = [
  { from: at(4, 1), to: at(5, 1) },
  { from: at(6, 1), to: at(7, 1) },
  { from: at(12, 1), to: at(12, 3) },
];

function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function renderClick({ dur = 26, hits = DEFAULT_HITS, risers = DEFAULT_RISERS, sr = SR } = {}) {
  const buf = new Float32Array(Math.ceil(dur * sr));
  const add = (t0, len, fn) => {
    const i0 = Math.round(t0 * sr);
    const n = Math.min(buf.length - i0, Math.round(len * sr));
    for (let i = 0; i < n; i++) buf[i0 + i] += fn(i / sr);
  };
  // Beat ticks
  for (let b = 0; b * BEAT < 24.01; b++) {
    const down = b % 4 === 0;
    const f = down ? 1760 : 1175;
    const g = down ? 0.32 : 0.16;
    add(b * BEAT, 0.05, (t) => Math.sin(2 * Math.PI * f * t) * Math.exp(-t * 90) * g);
  }
  // Hits
  const r = rng(3);
  for (const h of hits) {
    let ph = 0;
    add(h.t, 0.7, (t) => {
      const f = 42 + 110 * Math.exp(-t * 28);
      ph += (2 * Math.PI * f) / sr;
      return (Math.sin(ph) * Math.exp(-t * 5) * 0.85 + (r() * 2 - 1) * Math.exp(-t * 30) * 0.35) * h.g;
    });
  }
  // Risers (noise, rising one-pole lowpass)
  for (const rs of risers) {
    let y = 0;
    const len = rs.to - rs.from;
    add(rs.from, len, (t) => {
      const p = t / len;
      const a = 0.02 + 0.5 * p * p;
      y += a * ((r() * 2 - 1) - y);
      return y * p * p * 0.5;
    });
  }
  // Soft clip
  for (let i = 0; i < buf.length; i++) buf[i] = Math.tanh(buf[i] * 1.2) * 0.9;
  return buf;
}

export function toWav(samples, sr = SR) {
  const n = samples.length;
  const out = new DataView(new ArrayBuffer(44 + n * 2));
  const w = (o, s) => [...s].forEach((c, i) => out.setUint8(o + i, c.charCodeAt(0)));
  w(0, 'RIFF'); out.setUint32(4, 36 + n * 2, true); w(8, 'WAVE'); w(12, 'fmt ');
  out.setUint32(16, 16, true); out.setUint16(20, 1, true); out.setUint16(22, 1, true);
  out.setUint32(24, sr, true); out.setUint32(28, sr * 2, true); out.setUint16(32, 2, true);
  out.setUint16(34, 16, true); w(36, 'data'); out.setUint32(40, n * 2, true);
  for (let i = 0; i < n; i++) out.setInt16(44 + i * 2, Math.max(-1, Math.min(1, samples[i])) * 32767, true);
  return out.buffer;
}
