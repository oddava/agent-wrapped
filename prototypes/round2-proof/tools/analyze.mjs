// Picture/music sync and energy analysis, re-implementing the v1 motion critic's documented method
// (production/round2/proof/v1/review/motion.md): picture energy = mean |Δluma| per frame on a 192×120 grey
// downscale; audio = RMS of the capture's own track in 10 ms windows; beat = 10 frames at 180 BPM / 30 fps.
// node prototypes/round2-proof/tools/analyze.mjs <capture.mp4> <cues.json> <out.json> [plot.png]
import { spawn } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';

const [video, cuesPath, outPath, plotPath] = process.argv.slice(2);
const run = (args) => new Promise((res, rej) => {
  const p = spawn('ffmpeg', args, { stdio: ['ignore', 'pipe', 'ignore'] });
  const chunks = []; p.stdout.on('data', (c) => chunks.push(c)); p.on('close', () => res(Buffer.concat(chunks))); p.on('error', rej);
});
const GW = 192, GH = 120, FPS = 30;
const vid = await run(['-i', video, '-vf', `scale=${GW}:${GH},format=gray`, '-r', String(FPS), '-f', 'rawvideo', '-']);
const n = Math.floor(vid.length / (GW * GH));
const d = new Float64Array(n); // d[i] = mean |frame i − frame i−1|
for (let i = 1; i < n; i++) { let s = 0; const a = (i - 1) * GW * GH, b = i * GW * GH; for (let k = 0; k < GW * GH; k++) s += Math.abs(vid[b + k] - vid[a + k]); d[i] = s / (GW * GH); }
const aud = await run(['-i', video, '-ac', '1', '-ar', '48000', '-f', 's16le', '-']);
const samples = new Int16Array(aud.buffer, aud.byteOffset, Math.floor(aud.length / 2));
const W10 = 480, rms = [];
for (let i = 0; i + W10 <= samples.length; i += W10) { let s = 0; for (let k = 0; k < W10; k++) { const v = samples[i + k] / 32768; s += v * v; } rms.push(Math.sqrt(s / W10)); }

const mean = (a) => a.reduce((x, y) => x + y, 0) / Math.max(1, a.length);
const pearson = (x, y) => { const mx = mean(x), my = mean(y); let a = 0, b = 0, c = 0; for (let i = 0; i < x.length; i++) { a += (x[i] - mx) * (y[i] - my); b += (x[i] - mx) ** 2; c += (y[i] - my) ** 2; } return a / Math.sqrt(b * c); };
const fr = (t) => Math.round(t * FPS);
const dRange = (a, b) => Array.from(d.slice(fr(a) + 1, fr(b) + 1));
// per-second energy, 0–24 s
const picSec = [], audSec = [];
for (let s = 0; s < 24; s++) { picSec.push(mean(dRange(s, s + 1))); audSec.push(mean(rms.slice(s * 100, (s + 1) * 100))); }
const r = pearson(picSec, audSec), rLog = pearson(picSec.map((v) => Math.log(v + 0.01)), audSec);
// hit hierarchy: 4-frame sums from the hit frame
const hit4 = (t) => { const f = fr(t); return d[f] + d[f + 1] + d[f + 2] + d[f + 3]; };
const H = { h8: hit4(8), h12: hit4(12), h23: hit4(23) };
// stabs (≤ 24 s, downbeats excluded): salient visual onset within ±1 frame; stops: frozen frames inside
const cues = JSON.parse(readFileSync(cuesPath, 'utf8')).events.filter((e) => e.name !== 'downbeat' && !/silence|tail/.test(e.name) && e.seconds <= 24 && e.seconds > 0);
// v4: a stop is a short full-arrangement pause (has an end, < 0.5 s); "chorus stop accent" etc. are stabs
const median = (a) => { const s = [...a].sort((x, y) => x - y); return s[Math.floor(s.length / 2)] || 0; };
const rows = cues.map((e) => {
  const f = fr(e.seconds);
  const isStop = /stop|breath|catch/.test(e.name) && (e.endSeconds == null || e.endSeconds - e.seconds < 0.5) && !/accent/.test(e.name);
  if (isStop) {
    // the hold leading into the next entry: consecutive frames identical to their predecessor, ending at the last frame before the entry
    const f1 = Math.ceil((e.endSeconds ?? e.seconds + 0.1) * FPS - 1e-6);
    let frozen = 0; for (let i = f1 - 1; i > 0 && d[i] < 0.1; i--) frozen++; // 0.1: above the H.264 noise floor of a static frame (≈ 0.06–0.08), far below motion
    const before = mean(dRange(e.seconds - 0.5, e.seconds - 0.03));
    return { t: e.seconds, name: e.name, kind: 'stop', frozenFrames: frozen, motionBefore: +before.toFixed(2), ok: frozen >= 2 && before > 0.1 };
  }
  const peak = Math.max(d[f - 1] || 0, d[f] || 0, d[f + 1] || 0);
  const ctx = median(dRange(e.seconds - 0.5, e.seconds + 0.5));
  const sal = peak / Math.max(ctx, 0.05);
  const ramp = /rise|riser|pickup/.test(e.name) && mean(dRange(e.seconds, e.seconds + 0.3)) > 2 * mean(dRange(e.seconds - 0.3, e.seconds)) && mean(dRange(e.seconds, e.seconds + 0.3)) > 0.5;
  return { t: e.seconds, name: e.name, kind: 'stab', peak: +peak.toFixed(1), salience: +sal.toFixed(1), ok: ramp || (peak >= 3 && sal >= 4), weak: !ramp && peak >= 1 && sal >= 2 && !(peak >= 3 && sal >= 4) };
});
const respond = rows.filter((x) => x.ok).length;
// v4: dead holds. The longest run of consecutive frames without visible action, over the whole film, at two thresholds:
// frozen (|Δluma| < 0.1, the H.264 noise floor) and near-still (< 0.5: nothing a viewer would read as motion).
const holdRun = (arr, thr) => { let best = 0, cur = 0, at = 0, bestAt = 0; for (let i = 1; i < arr.length; i++) { if (arr[i] < thr) { if (!cur) at = i; cur++; if (cur > best) { best = cur; bestAt = at; } } else cur = 0; } return { seconds: +(best / FPS).toFixed(2), from: +(bestAt / FPS).toFixed(2), to: +((bestAt + best) / FPS).toFixed(2) }; };
const listHolds = (arr, thr, min) => { const o = []; let cur = 0, at = 0; for (let i = 1; i <= arr.length; i++) { if (i < arr.length && arr[i] < thr) { if (!cur) at = i; cur++; } else { if (cur / FPS > min) o.push([+(at / FPS).toFixed(2), +((at + cur) / FPS).toFixed(2)]); cur = 0; } } return o; };
// Grain-proof "visible action": the film grain changes every frame and keeps raw Δluma above 0.1–0.5 even on a still card.
// Decode at 48×30 with area averaging (grain averages out), then count the fraction of cells whose luma changes by > 4/255.
// A frame "acts" when ≥ 0.25 % of the cells change (about 4 cells: a blinking cursor at 1440 px counts, grain does not).
const AW = 48, AH = 30;
const small = await run(['-i', video, '-vf', `scale=${AW}:${AH}:flags=area,format=gray`, '-r', String(FPS), '-f', 'rawvideo', '-']);
const ns = Math.floor(small.length / (AW * AH));
const act = new Float64Array(ns);
for (let i = 1; i < ns; i++) { let c = 0; const a = (i - 1) * AW * AH, b = i * AW * AH; for (let k = 0; k < AW * AH; k++) if (Math.abs(small[b + k] - small[a + k]) > 4) c++; act[i] = c / (AW * AH); }
const holds = {
  method: 'dead = longest run of frames in which < 1 % of a 48×30 area-averaged frame changes by > 4/255 luma (grain-proof; a blinking cursor or a twitch is below 1 %, a hop, a land, a word arriving is above). micro = 0.25 %, strong = 2 %.',
  micro_0_25pct: holdRun(act, 0.0025), dead: holdRun(act, 0.01), deadOver1s: listHolds(act, 0.01, 1.0), strong_2pct: holdRun(act, 0.02), strongOver1_5s: listHolds(act, 0.02, 1.5),
  rawFrozen_dLuma_lt_0_1: holdRun(d, 0.1),
};
const out = {
  video, frames: n, holds,
  correlation: { perSecondPearson: +r.toFixed(2), logPicture: +rLog.toFixed(2) },
  sections: {
    celebration_12_5_to_16_95: +mean(dRange(12.5, 16.95)).toFixed(2),
    second12: +picSec[12].toFixed(2), second19: +picSec[19].toFixed(2),
    night_roll_19_0_to_20_4: +mean(dRange(19.0, 20.4)).toFixed(2),
    opening_0_to_2: +mean(dRange(0, 2)).toFixed(2), tease_8_25_to_9_95: +mean(dRange(8.25, 9.95)).toFixed(2),
    windup_before_12: +mean(dRange(11.6, 11.9)).toFixed(2), windup_before_8: +mean(dRange(7.27, 7.8)).toFixed(2),
  },
  hits: { ...Object.fromEntries(Object.entries(H).map(([k, v]) => [k, +v.toFixed(1)])), ratio12to8: +(H.h12 / H.h8).toFixed(2) },
  stabs: { total: rows.length, responded: respond, pct: Math.round((100 * respond) / rows.length), weak: rows.filter((x) => x.weak).length, rows },
  perSecond: { picture: picSec.map((v) => +v.toFixed(2)), audio: audSec.map((v) => +v.toFixed(3)) },
};
writeFileSync(outPath, JSON.stringify(out, null, 1));
console.log(JSON.stringify({ holds, correlation: out.correlation, sections: out.sections, hits: out.hits, stabs: { total: out.stabs.total, responded: respond, pct: out.stabs.pct } }));

// plot (SVG → PNG via Playwright): picture energy per frame vs audio RMS, cue marks
if (plotPath) {
  const PW = 1600, PH = 520, X = (t) => 60 + (t / 26) * (PW - 90);
  const maxD = Math.max(...d) || 1, maxA = Math.max(...rms) || 1;
  let pic = '', au = '';
  for (let i = 1; i < n; i++) pic += `${i === 1 ? 'M' : 'L'}${X(i / FPS).toFixed(1)} ${(PH - 60 - (Math.log(1 + d[i]) / Math.log(1 + maxD)) * 380).toFixed(1)}`;
  for (let i = 0; i < rms.length; i += 2) au += `${i === 0 ? 'M' : 'L'}${X(i / 100).toFixed(1)} ${(PH - 60 - (rms[i] / maxA) * 380).toFixed(1)}`;
  let marks = '';
  for (const x of rows) marks += `<line x1="${X(x.t)}" x2="${X(x.t)}" y1="40" y2="${PH - 60}" stroke="${x.ok ? '#00A95C' : x.weak ? '#F2C200' : '#F15060'}" stroke-width="1.5" opacity="0.7"/>`;
  for (let s = 0; s <= 26; s += 2) marks += `<text x="${X(s)}" y="${PH - 36}" font-size="13" fill="#555" text-anchor="middle">${s}s</text>`;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${PW}" height="${PH}"><rect width="100%" height="100%" fill="#fff"/>${marks}<path d="${au}" fill="none" stroke="#0078BF" stroke-width="1.5" opacity="0.8"/><path d="${pic}" fill="none" stroke="#16161A" stroke-width="1.4"/><text x="60" y="26" font-size="15" font-family="sans-serif">${video.split(/[\\/]/).pop()} · picture energy (black, log |Δluma|) vs audio RMS (blue) · cue stabs: green = responded, yellow = weak, red = missed · r = ${out.correlation.perSecondPearson} · 12.0 / 8.0 = ${out.hits.ratio12to8} · stabs ${out.stabs.pct}%</text></svg>`;
  const { chromium } = await import('playwright');
  const b = await chromium.launch({ channel: 'chromium', headless: true });
  const p = await b.newPage({ viewport: { width: PW, height: PH } });
  await p.setContent(svg);
  await p.screenshot({ path: plotPath });
  await b.close();
}
