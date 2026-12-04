// Picture ↔ music sync on the accents and key hits, measured on the muxed walkthrough itself (v2: one adaptive transport).
// Audio onset = steepest 5 ms RMS rise near each scheduled hit; picture onset = the frame with the largest change near it.
// Offset = picture − audio (+ = picture late). 30 fps ⇒ ±17 ms quantisation. node tools/sync.mjs <walkthrough.mp4> <timeline.json>
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
const [mp4, tlPath] = process.argv.slice(2);
const tl = JSON.parse(readFileSync(tlPath, 'utf8'));
const fps = tl.fps, GW = 64, GH = 40, lat = tl.latency || 0;
const raw = execFileSync('ffmpeg', ['-loglevel', 'error', '-i', mp4, '-vf', `scale=${GW}:${GH},format=gray`, '-f', 'rawvideo', '-'], { maxBuffer: 1 << 30 });
const nF = Math.floor(raw.length / (GW * GH)), diff = new Float32Array(nF);
for (let f = 1; f < nF; f++) { let s = 0; for (let i = 0; i < GW * GH; i++) s += Math.abs(raw[f * GW * GH + i] - raw[(f - 1) * GW * GH + i]); diff[f] = s / (GW * GH); }
const pcm = execFileSync('ffmpeg', ['-loglevel', 'error', '-i', mp4, '-ac', '1', '-ar', '48000', '-f', 'f32le', '-'], { maxBuffer: 1 << 30 });
const a = new Float32Array(pcm.buffer, pcm.byteOffset, pcm.length / 4);
const win = 240, env = new Float32Array(Math.floor(a.length / win));
for (let k = 0; k < env.length; k++) { let s = 0; for (let i = 0; i < win; i++) { const v = a[k * win + i]; s += v * v; } env[k] = Math.sqrt(s / win); }
const db = (x) => 20 * Math.log10(x + 1e-6);
const audioOnset = (t) => { let best = -1e9, at = t; for (let k = Math.round((t - 0.06) * 200); k <= Math.round((t + 0.1) * 200); k++) { if (k < 1 || k >= env.length) continue; const r = db(env[k]) - db(env[k - 1]); if (r > best) { best = r; at = k / 200; } } return { at, rise: best }; };
const picOnset = (t) => { let best = -1, at = t; for (let f = Math.round(t * fps) - 3; f <= Math.round(t * fps) + 3; f++) { if (f < 1 || f >= nF) continue; if (diff[f] > best) { best = diff[f]; at = f / fps; } } return { at, change: best }; };
// the audible accents (cues/oneshots) and the section downbeats where a slide's key hit lands
const hits = [];
for (const e of tl.schedule) {
  if (e.cue) hits.push([e.at, `accent ${e.cue}`]);
  if (e.oneshot && e.oneshot !== 'higher') hits.push([e.at, `quiz ${e.oneshot}`]);
  if (e.slide && e.sectionChange) hits.push([e.zero, `${e.slide} downbeat (new section)`]);
}
const seen = new Set();
const rows = hits.sort((x, y) => x[0] - y[0]).filter(([t]) => { const k = Math.round(t * 100); if (seen.has(k)) return false; seen.add(k); return t > 0.2; }).map(([t, name]) => {
  const au = audioOnset(t), pi = picOnset(t);
  return { name, scheduled: +t.toFixed(3), audio: +au.at.toFixed(3), picture: +pi.at.toFixed(3), offsetMs: Math.round((pi.at - au.at) * 1000), audioRiseDb: +au.rise.toFixed(1), pictureChange: +pi.change.toFixed(1) };
});
const offs = rows.map((r) => Math.abs(r.offsetMs)).sort((x, y) => x - y);
const acc = rows.filter((r) => r.name.startsWith('accent') || r.name.startsWith('quiz'));
console.log(JSON.stringify({ file: mp4, audioTrimmedForLookaheadS: lat, hits: rows.length, within1frame: rows.filter((r) => Math.abs(r.offsetMs) <= 34).length, within2frames: rows.filter((r) => Math.abs(r.offsetMs) <= 67).length,
  accents: { n: acc.length, within1frame: acc.filter((r) => Math.abs(r.offsetMs) <= 34).length, within2frames: acc.filter((r) => Math.abs(r.offsetMs) <= 67).length },
  medianAbsMs: offs[Math.floor(offs.length / 2)], maxAbsMs: offs[offs.length - 1], rows }, null, 1));
