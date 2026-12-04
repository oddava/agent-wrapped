// Synthesised loom sounds (no samples, no network). Off by default; M toggles.
let ac = null;
let enabled = false;
let noise = null;
let last = 0;

function ensure() {
  if (ac) return;
  ac = new (window.AudioContext || window.webkitAudioContext)();
  noise = ac.createBuffer(1, ac.sampleRate * 0.08, ac.sampleRate);
  const d = noise.getChannelData(0);
  let s = 12345;
  for (let i = 0; i < d.length; i++) {
    s = (s * 1103515245 + 12345) & 0x7fffffff;
    d[i] = (s / 0x7fffffff) * 2 - 1;
  }
}

export function toggleSound() {
  enabled = !enabled;
  if (enabled) { ensure(); ac.resume(); }
  return enabled;
}
export const soundOn = () => enabled;

// The beater: a dry wooden clack. intensity 0..1 shifts it brighter.
export function clack(intensity = 0.5) {
  if (!enabled || !ac) return;
  const now = ac.currentTime;
  if (now - last < 0.045) return;
  last = now;
  const src = ac.createBufferSource();
  src.buffer = noise;
  const bp = ac.createBiquadFilter();
  bp.type = 'bandpass';
  bp.frequency.value = 1300 + intensity * 1600;
  bp.Q.value = 3;
  const g = ac.createGain();
  g.gain.setValueAtTime(0.0001, now);
  g.gain.exponentialRampToValueAtTime(0.22 + intensity * 0.2, now + 0.003);
  g.gain.exponentialRampToValueAtTime(0.0001, now + 0.06);
  src.connect(bp).connect(g).connect(ac.destination);
  src.start(now);
  const o = ac.createOscillator();
  o.frequency.setValueAtTime(110, now);
  o.frequency.exponentialRampToValueAtTime(60, now + 0.08);
  const og = ac.createGain();
  og.gain.setValueAtTime(0.18, now);
  og.gain.exponentialRampToValueAtTime(0.0001, now + 0.09);
  o.connect(og).connect(ac.destination);
  o.start(now);
  o.stop(now + 0.1);
}

// A soft bell for reveals (label, finished piece).
export function chime(freq = 392) {
  if (!enabled || !ac) return;
  const now = ac.currentTime;
  [1, 2.01, 3.03].forEach((m, i) => {
    const o = ac.createOscillator();
    o.frequency.value = freq * m;
    const g = ac.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.exponentialRampToValueAtTime(0.08 / (i + 1), now + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 1.8 / (i + 1));
    o.connect(g).connect(ac.destination);
    o.start(now);
    o.stop(now + 2);
  });
}
