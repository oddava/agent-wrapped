// Replays the music owner's reference walkthrough (same tap times) through the player's own engine, offline, and compares:
// event timing (every slide zero and cue), waveform (correlation, null residual after the safety stage's lookahead),
// short-term loudness, and the safety stage's gain reduction (renders with the stage on and off).
// node prototypes/round2-stories/tools/musiccompare.mjs --ref night-owl-dialogue --query "fixture=night-owl&keep=1" [--out dir]
import { chromium } from 'playwright';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { execFileSync, spawnSync } from 'node:child_process';
const ai = (k, d) => { const i = process.argv.indexOf('--' + k); return i >= 0 ? process.argv[i + 1] : d; };
const refName = ai('ref', 'night-owl'), query = ai('query', 'fixture=night-owl'), outDir = ai('out', 'production/round2/stories/v2.1/measure');
mkdirSync(outDir, { recursive: true });
const refDir = 'production/round2/music/adaptive/sim';
const ref = JSON.parse(readFileSync(`${refDir}/${refName}-events.json`, 'utf8'));
const sr = ref.sampleRate, dur = ref.durationSamples / sr;
const script = ref.transitions.slice(1).map((t) => ({ at: t.tap / sr, type: 'advance' }));
const gh = ref.cues.find((c) => c.name === 'guess-high' || c.name === 'guess-low');
if (gh) script.push({ at: gh.sample / sr - 0.05, type: 'pick', i: gh.name === 'guess-high' ? 2 : 0 });
script.sort((a, b) => a.at - b.at);
const b = await chromium.launch({ channel: 'chromium', headless: true });
const p = await b.newPage({ viewport: { width: 640, height: 400 } });
await p.route('**/@vite/client', (r) => r.fulfill({ contentType: 'application/javascript', body: 'export const injectQuery = (u) => u; export const createHotContext = () => ({ accept() {}, dispose() {}, on() {} }); export const updateStyle = () => {}; export const removeStyle = () => {};' }));
async function render(limiter) {
  await p.goto(`http://localhost:${process.env.PORT || 5332}/prototypes/round2-stories/index.html?capture=1&${query}`);
  await p.waitForFunction(() => window.__sim); await p.evaluate(() => window.__stories.fontsReady);
  const info = await p.evaluate(async ({ script, dur, limiter }) => {
    const r = await window.__sim.begin({ script, duration: dur, audio: true, noAuto: true, limiter });
    for (let i = 0; i <= Math.ceil(dur * 30); i++) window.__sim.step(i / 30);
    return { ...r, ids: window.__stories.ids() };
  }, { script, dur, limiter });
  const wav = await p.evaluate((float) => window.__sim.audio({ float }), true); // float: the unlimited sum keeps its real overs
  const log = await p.evaluate(() => window.__sim.log());
  const f = `${outDir}/player-${refName}${limiter ? '' : '-nolimiter'}.wav`;
  writeFileSync(f, Buffer.from(wav, 'base64'));
  return { info, log, f };
}
const on = await render(true), off = await render(false);
await b.close();
// ---- event timing
const mine = on.log.engine;
const slides = ref.transitions.map((t) => { const z = mine.find((e) => e.slide === t.slide); return { slide: t.slide, refApply: +(t.apply / sr).toFixed(4), player: z ? +z.zero.toFixed(4) : null, diffMs: z ? Math.round((z.zero - t.apply / sr) * 1000) : null }; });
const used = new Set();
const cues = ref.cues.map((c) => {
  const nm = c.name.startsWith('fill') ? 'fill' : c.name;
  const cand = mine.map((e, i) => [e, i]).filter(([e, i]) => !used.has(i) && (nm === 'fill' ? e.fill : e.cue === nm || e.oneshot === nm));
  cand.sort((x, y) => Math.abs(x[0].at - c.sample / sr) - Math.abs(y[0].at - c.sample / sr));
  const best = cand[0]; if (best) used.add(best[1]);
  return { cue: nm === 'fill' ? `fill→${c.name.split(/\s/).pop()}` : nm, ref: +(c.sample / sr).toFixed(4), diffMs: best ? Math.round((best[0].at - c.sample / sr) * 1000) : null };
});
// ---- waveform
const pcm = (f) => { const x = execFileSync('ffmpeg', ['-nostdin', '-loglevel', 'error', '-i', f, '-ac', '2', '-ar', '48000', '-f', 'f32le', '-'], { maxBuffer: 1 << 30 }); return new Float32Array(x.buffer, x.byteOffset, x.length / 4); };
const R = pcm(`${refDir}/${refName}.wav`), A = pcm(on.f), O = pcm(off.f);
let lag = 0, best = -2;
for (let l = 0; l <= 1200; l += 1) { let ab = 0, aa = 0, bb = 0; const s0 = 48000 * 2 * 3; for (let i = 0; i < 96000; i += 8) { const x = R[s0 + i], y = A[s0 + i + 2 * l] || 0; ab += x * y; aa += x * x; bb += y * y; } const c = ab / Math.sqrt(aa * bb + 1e-12); if (c > best) { best = c; lag = l; } }
const nul = (X, Y, shift) => { let e = 0, d = 0; const n = Math.min(X.length, Y.length - 2 * shift); for (let i = 0; i < n; i++) { e += X[i] * X[i]; const q = X[i] - Y[i + 2 * shift]; d += q * q; } return +(10 * Math.log10(d / e)).toFixed(1); };
// ---- the safety stage: gain reduction per 10 ms (stage on vs off, aligned), and where it engages
const win = 480 * 2; let maxGr = 0, maxAt = 0, grMs = 0, peakOff = 0, peakOn = 0;
for (let i = 0; i < O.length; i++) peakOff = Math.max(peakOff, Math.abs(O[i]));
for (let i = 0; i < A.length; i++) peakOn = Math.max(peakOn, Math.abs(A[i]));
for (let w = 0; w + win < O.length - 2 * lag; w += win) {
  let eo = 0, ea = 0; for (let i = 0; i < win; i++) { eo += O[w + i] ** 2; ea += A[w + i + 2 * lag] ** 2; }
  if (eo < 1e-6) continue;
  const gr = 10 * Math.log10(ea / eo);
  if (gr < -0.1) grMs += 10;
  if (gr < maxGr) { maxGr = gr; maxAt = w / 96000; }
}
const curve = (f, shift = 0) => { const r = spawnSync('ffmpeg', ['-nostdin', '-hide_banner', '-nostats', '-ss', String(shift), '-i', f, '-af', 'ebur128=peak=true', '-f', 'null', '-'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], maxBuffer: 1 << 28 }); const pts = []; for (const m of r.stderr.matchAll(/t:\s*([\d.]+)\s+TARGET.*?S:\s*(-?[\d.]+)/g)) pts.push([+m[1], +m[2]]); return { pts: pts.filter((q) => q[0] >= 3 && q[1] > -70), tp: +((r.stderr.match(/True peak:\s+Peak:\s+(-?[\d.]+)/) || [])[1]) }; };
const cr = curve(`${refDir}/${refName}.wav`), cp = curve(on.f, lag / 48000), co = curve(off.f);
let dev = 0, devAt = 0; for (let i = 0; i < Math.min(cr.pts.length, cp.pts.length); i++) { const d = Math.abs(cr.pts[i][1] - cp.pts[i][1]); if (d > dev) { dev = d; devAt = cr.pts[i][0]; } }
let devOff = 0; for (let i = 0; i < Math.min(co.pts.length, cp.pts.length); i++) devOff = Math.max(devOff, Math.abs(co.pts[i][1] - cp.pts[i][1]));
const span = (c) => [Math.min(...c.pts.map((q) => q[1])), Math.max(...c.pts.map((q) => q[1]))];
const res = {
  ref: refName, query, bank: on.info.bank, durationS: +dur.toFixed(2), slides: on.info.ids,
  timing: { slideZeros: slides.length, maxSlideDiffMs: Math.max(...slides.map((x) => Math.abs(x.diffMs ?? 1e9))), cues: cues.length, maxCueDiffMs: Math.max(...cues.map((x) => Math.abs(x.diffMs ?? 1e9))), missing: [...slides.filter((x) => x.diffMs == null).map((x) => x.slide), ...cues.filter((x) => x.diffMs == null).map((x) => x.cue)] },
  waveform: { safetyLookaheadSamples: lag, correlation: +best.toFixed(4), nullResidualDb: nul(R, A, lag), nullResidualStageOffDb: nul(R, O, 0) },
  loudness: { referenceSpan: span(cr), playerSpan: span(cp), maxShortTermDeviationVsReferenceLu: +dev.toFixed(2), at: devAt, stageOnVsOffMaxLu: +devOff.toFixed(2) },
  safetyStage: { rawPeakDbfs: +(20 * Math.log10(peakOff)).toFixed(2), limitedPeakDbfs: +(20 * Math.log10(peakOn)).toFixed(2), rawTruePeakDbtp: co.tp, limitedTruePeakDbtp: cp.tp, referenceTruePeakDbtp: ref.truePeakDbtp, referenceRawTruePeakDbtp: ref.truePeakBeforeSafetyDbtp, maxGainReductionDb: +maxGr.toFixed(2), maxAtS: +maxAt.toFixed(2), msWithReductionOver0_1dB: grMs },
  slidesDetail: slides, cuesDetail: cues,
};
writeFileSync(`${outDir}/music-vs-${refName}.json`, JSON.stringify(res, null, 1));
const { slidesDetail, cuesDetail, ...short } = res;
console.log(JSON.stringify(short, null, 1));
