// Does the master safety stage pump where the raw sum goes over? Reads the renders tools/musiccompare.mjs writes
// (stage on, 16/32-bit; stage off, 32-bit float so the overs are real) and the music owner's reference sim, then:
//   1. finds every "over" event: where the unlimited sum's sample peak crosses the stage threshold (−1.5 dBFS);
//   2. around each (±2 s): gain reduction per 10 ms (stage on vs off, lookahead-aligned), its depth, how long it is
//      engaged, and how long it takes to recover; momentary (400 ms) and short-term (3 s) loudness, stage on vs off and
//      player vs reference. Pumping would show as GR > ~1 dB held for 100s of ms with a matching dip in momentary
//      loudness that the reference doesn't have.
// node prototypes/round2-stories/tools/limiter.mjs --ref starter   (after musiccompare.mjs --ref starter …)
import { readFileSync, writeFileSync } from 'node:fs';
import { execFileSync, spawnSync } from 'node:child_process';
const ai = (k, d) => { const i = process.argv.indexOf('--' + k); return i >= 0 ? process.argv[i + 1] : d; };
const refName = ai('ref', 'starter'), dir = ai('dir', 'production/round2/stories/v2.1/measure');
const mc = JSON.parse(readFileSync(`${dir}/music-vs-${refName}.json`, 'utf8'));
const lag = mc.waveform.safetyLookaheadSamples, SR = 48000, TH = 10 ** (-1.5 / 20);
const pcm = (f) => { const x = execFileSync('ffmpeg', ['-nostdin', '-loglevel', 'error', '-i', f, '-ac', '2', '-ar', '48000', '-f', 'f32le', '-'], { maxBuffer: 1 << 30 }); return new Float32Array(x.buffer, x.byteOffset, x.length / 4); };
const ON = pcm(`${dir}/player-${refName}.wav`), OFF = pcm(`${dir}/player-${refName}-nolimiter.wav`);
const refWav = `production/round2/music/adaptive/sim/${refName}.wav`;
// loudness curves (ffmpeg ebur128: momentary M and short-term S every 100 ms); the stage-on render is shifted by the lookahead
const curves = (f, shift = 0) => {
  const r = spawnSync('ffmpeg', ['-nostdin', '-hide_banner', '-nostats', '-ss', String(shift), '-i', f, '-af', 'ebur128=peak=true', '-f', 'null', '-'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], maxBuffer: 1 << 28 });
  const pts = []; for (const m of r.stderr.matchAll(/t:\s*([\d.]+)\s+TARGET.*?M:\s*(-?[\d.]+)\s+S:\s*(-?[\d.]+)/g)) pts.push({ t: +m[1], M: +m[2], S: +m[3] });
  return { pts, tp: +((r.stderr.match(/True peak:\s+Peak:\s+(-?[\d.]+)/) || [])[1]) };
};
const cOn = curves(`${dir}/player-${refName}.wav`, lag / SR), cOff = curves(`${dir}/player-${refName}-nolimiter.wav`), cRef = curves(refWav);
const at = (c, t) => c.pts.reduce((b, p) => (Math.abs(p.t - t) < Math.abs(b.t - t) ? p : b), c.pts[0]);
// 1. overs on the unlimited sum (sample peak, either channel), clustered (gap > 0.5 s starts a new event)
const overs = [];
for (let i = 0; i < OFF.length; i++) {
  const v = Math.abs(OFF[i]); if (v <= TH) continue;
  const t = i / 2 / SR, last = overs[overs.length - 1];
  if (last && t - last.to < 0.5) { last.to = t; last.peak = Math.max(last.peak, v); last.samples++; } else overs.push({ from: t, to: t, peak: v, samples: 1 });
}
// 2. GR per 10 ms, stage on vs off (aligned by the lookahead); skip the first 100 ms (the stage's lookahead start-up)
const win = 480;
const grAt = (w) => { let eo = 0, ea = 0; for (let i = 0; i < win * 2; i++) { eo += OFF[w * 2 + i] ** 2; ea += (ON[w * 2 + i + 2 * lag] ?? 0) ** 2; } return eo < 1e-6 ? 0 : 10 * Math.log10(ea / eo); };
const gr = []; for (let w = Math.round(0.1 * SR); w + win < OFF.length / 2 - lag; w += win) gr.push({ t: w / SR, g: grAt(w) });
const events = overs.map((o) => {
  const lo = o.from - 2, hi = o.to + 2;
  const g = gr.filter((x) => x.t >= lo && x.t <= hi);
  const deepest = g.reduce((b, x) => (x.g < b.g ? x : b), { g: 0, t: o.from });
  const engaged = (d) => g.filter((x) => x.g < -d).length * 10;
  const lastEngaged = [...g].reverse().find((x) => x.g < -0.1);
  const rec = lastEngaged ? Math.round((lastEngaged.t - o.to) * 1000) : 0;
  const win3 = (c, k) => c.pts.filter((p) => p.t >= lo && p.t <= hi).map((p) => p[k]);
  const dev = (a, b, k) => { let m = 0; for (const p of a.pts) if (p.t >= lo && p.t <= hi) { const q = at(b, p.t); if (q && Number.isFinite(q[k]) && Number.isFinite(p[k]) && p[k] > -60) m = Math.max(m, Math.abs(p[k] - q[k])); } return +m.toFixed(2); };
  return {
    from: +o.from.toFixed(3), to: +o.to.toFixed(3), rawSamplePeakDbfs: +(20 * Math.log10(o.peak)).toFixed(2), samplesOver: o.samples,
    maxGainReductionDb: +deepest.g.toFixed(2), at: +deepest.t.toFixed(3), msOver0_1dB: engaged(0.1), msOver0_5dB: engaged(0.5), msOver1dB: engaged(1), recoveryMsAfterLastOver: rec,
    momentaryOnVsOffMaxLu: dev(cOn, cOff, 'M'), shortTermOnVsOffMaxLu: dev(cOn, cOff, 'S'), momentaryOnVsReferenceMaxLu: dev(cOn, cRef, 'M'), shortTermOnVsReferenceMaxLu: dev(cOn, cRef, 'S'),
    momentaryRangeOn: (() => { const v = win3(cOn, 'M').filter((x) => x > -60); return [Math.min(...v), Math.max(...v)]; })(),
  };
});
const all = gr.filter((x) => x.g < -0.1);
const res = {
  ref: refName, thresholdDbfs: -1.5, lookaheadSamples: lag,
  truePeak: { unlimitedDbtp: cOff.tp, limitedDbtp: cOn.tp, referenceDbtp: cRef.tp, referenceUnlimitedDbtp: mc.safetyStage.referenceRawTruePeakDbtp },
  whole: { msWithGrOver0_1dB: all.length * 10, msWithGrOver1dB: gr.filter((x) => x.g < -1).length * 10, maxGrDb: +Math.min(0, ...gr.map((x) => x.g)).toFixed(2), events: events.length },
  events,
};
writeFileSync(`${dir}/limiter-${refName}.json`, JSON.stringify(res, null, 1));
console.log(JSON.stringify(res, null, 1));
