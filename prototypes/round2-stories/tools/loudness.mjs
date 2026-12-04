// Short-term loudness curve of a walkthrough mix (ffmpeg ebur128, 3 s windows every 0.1 s) with the brief's checks:
// span ≤ 6 LU; at each slide change, the largest departure in the next 3 s from the last pre-change reading (the music
// agent's metric), flagged when > 4 LU on a slide without an accent. node tools/loudness.mjs <mix.wav> <timeline.json>
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
const [wav, tlPath] = process.argv.slice(2);
const tl = JSON.parse(readFileSync(tlPath, 'utf8'));
const lat = tl.latency || 0;
const r = spawnSync('ffmpeg', ['-hide_banner', '-nostats', '-i', wav, '-af', 'ebur128=peak=true', '-f', 'null', '-'], { encoding: 'utf8', maxBuffer: 1 << 28 });
const pts = []; for (const m of r.stderr.matchAll(/t:\s*([\d.]+)\s+TARGET.*?S:\s*(-?[\d.]+)/g)) pts.push([+m[1] - lat, +m[2]]);
const tp = (r.stderr.match(/True peak:\s+Peak:\s+(-?[\d.]+)/) || [])[1];
const S = pts.filter((p) => p[0] >= 3 && p[1] > -70);
const ACCENTED = new Set(['ourturn', 'summary', 'quiz', 'reveal', 'soclose', 'night', 'talk', 'identity']);
const changes = tl.schedule.filter((e) => e.slide).map((e) => ({ slide: e.slide, t: e.zero }));
const deltas = changes.slice(1).map((c, i) => {
  const next = changes[i + 2]?.t ?? Infinity;
  const pre = [...S].reverse().find((p) => p[0] <= c.t);
  const post = S.filter((p) => p[0] > c.t && p[0] <= Math.min(c.t + 3, next));
  if (!pre || !post.length) return { slide: c.slide, deltaLu: null };
  const d = post.reduce((m, p) => (Math.abs(p[1] - pre[1]) > Math.abs(m) ? p[1] - pre[1] : m), 0);
  return { slide: c.slide, atS: +c.t.toFixed(2), deltaLu: +d.toFixed(1), accent: ACCENTED.has(c.slide) };
});
const lo = Math.min(...S.map((p) => p[1])), hi = Math.max(...S.map((p) => p[1]));
const bad = deltas.filter((d) => d.deltaLu != null && !d.accent && Math.abs(d.deltaLu) > 4);
console.log(JSON.stringify({ file: wav, spanLufsS: [lo, hi], spanLu: +(hi - lo).toFixed(1), truePeakDbtp: tp ? +tp : null, maxUnaccentedDeltaLu: Math.max(...deltas.filter((d) => !d.accent && d.deltaLu != null).map((d) => Math.abs(d.deltaLu))), unaccentedOver4: bad, deltas, curve: S.filter((_, i) => i % 5 === 0).map((p) => [+p[0].toFixed(1), p[1]]) }));
