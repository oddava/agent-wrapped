// Ported from prototypes/round2-stories/tools for the built app (src/web film): --url <served dist/demo> --profile <fixture>.
// Walkthrough capture: the real story controller on a virtual clock with simulated taps at a reading pace, every frame
// screenshotted, and the audio rendered offline (OfflineAudioContext) from the exact schedule the controller produced.
// node tools/record.mjs --out <dir> [--portrait] [--dpr 1] [--fps 30] [--query x]
import { chromium } from 'playwright';
const BASE = (process.argv.includes('--url') ? process.argv[process.argv.indexOf('--url') + 1] : process.env.FILM_URL || 'http://127.0.0.1:5370').replace(/\/$/, '');
const PROFILE = process.argv.includes('--profile') ? process.argv[process.argv.indexOf('--profile') + 1] : 'night-owl';

import { spawn } from 'node:child_process';
import { mkdirSync, writeFileSync, unlinkSync } from 'node:fs';
import { resolve } from 'node:path';
const ai = (k, d) => { const i = process.argv.indexOf('--' + k); return i >= 0 ? process.argv[i + 1] : d; };
const portrait = process.argv.includes('--portrait');
const [W, H] = portrait ? [390, 844] : [1440, 900];
const fps = +ai('fps', 30), dpr = +ai('dpr', 1);
const outDir = resolve(ai('out', 'production/integration/walkthrough'));
mkdirSync(outDir, { recursive: true });
const startId = ai('start', null), only = process.argv.includes('--only');
const name = ai('name', `walkthrough-${W}x${H}`);
// a natural reading pace: mostly auto-advance; a reader who's done taps on; one or two quiz guesses
const script = [
  { slide: 'ourturn', after: 'settle', plus: 2.2, type: 'tap', x: 0.78, y: 0.55 },
  { slide: 'harnesses', after: 'settle', plus: 4.2, type: 'tap', x: 0.8, y: 0.6 },
  ...(portrait
    ? [{ slide: 'quiz', after: 'settle', plus: 3.4, type: 'pick', i: 2 }]
    : [{ slide: 'quiz', after: 'settle', plus: 3.4, type: 'pick', i: 0 }, { slide: 'quiz', after: 'reaction', plus: 2.2, type: 'pick', i: 2 }]),
  { slide: 'soclose', after: 'settle', plus: 2.8, type: 'tap', x: 0.82, y: 0.45 },
  { slide: 'pilot', after: 'settle', plus: 3.4, type: 'tap', x: 0.85, y: 0.5 },
  // v2.1: the drawer never auto-advances; the reader (who kept one phrase) taps on after reading it
  { slide: 'phrases', after: 'settle', plus: 5.5, type: 'tap', x: 0.86, y: 0.5 },
  { slide: 'mainevent', after: 'settle', plus: 3.6, type: 'tap', x: 0.8, y: 0.4 },
];
const b = await chromium.launch({ channel: 'chromium', headless: true });
const p = await b.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: dpr });
p.setDefaultTimeout(300000);
p.on('pageerror', (e) => console.error('pageerror', e.message));
const url = `${BASE}/demo.html?profile=${PROFILE}&capture=1${ai('query', '') ? '&' + ai('query', '') : ''}`;
// pass 1: find where the story ends (talk held + 4 s) without audio
await p.goto(url); await p.waitForFunction(() => window.__sim); await p.evaluate(() => window.__stories.fontsReady);
const endT = await p.evaluate(async ({ script, fps, startId, only }) => {
  const start = startId ? window.__stories.ids().indexOf(startId) : 0;
  await window.__sim.begin({ script, audio: false, start });
  for (let i = 0; i < fps * 400; i++) { const r = window.__sim.step(i / fps); if (only && r.slide !== startId && i > 0) return i / fps + 0.5; if (r.slide === 'share' && r.τ >= window.__stories.info('share').settle + 4) return i / fps; }
  return 400;
}, { script, fps, startId, only });
// pass 2: the real run
await p.goto(url); await p.waitForFunction(() => window.__sim); await p.evaluate(() => window.__stories.fontsReady);
const bank = await p.evaluate(({ script, dur, startId }) => window.__sim.begin({ script, duration: dur + 1, audio: true, start: startId ? window.__stories.ids().indexOf(startId) : 0 }), { script, dur: endT, startId });
console.log('bank', JSON.stringify(bank), 'duration', endT.toFixed(2));
const silent = `${outDir}/${name}.silent.mp4`;
const ff = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', String(fps), '-i', '-', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '18', '-preset', 'fast', silent], { stdio: ['pipe', 'inherit', 'inherit'] });
const n = Math.round(endT * fps), track = [];
for (let i = 0; i < n; i++) {
  const r = await p.evaluate((t) => window.__sim.step(t), i / fps);
  track.push([+(i / fps).toFixed(4), r.slide, r.τ]);
  const buf = await p.screenshot({ type: 'jpeg', quality: 92 });
  if (!ff.stdin.write(buf)) await new Promise((r) => ff.stdin.once('drain', r));
  if (i % 150 === 0) process.stdout.write(`\r${i}/${n}`);
}
ff.stdin.end(); await new Promise((r) => ff.on('close', r));
const wav = await p.evaluate(() => window.__sim.audio());
const log = await p.evaluate(() => window.__sim.log());
await b.close();
const wavPath = `${outDir}/${name}.wav`;
writeFileSync(wavPath, Buffer.from(wav, 'base64'));
writeFileSync(`${outDir}/${name}.timeline.json`, JSON.stringify({ fps, duration: endT, bank: bank.bank, latency: bank.latency, script, schedule: log.engine, taps: log.taps, frames: track }, null, 0));
// the safety stage's lookahead delays the rendered sound by bank.latency: trim it so picture and sound line up as they do live
await new Promise((r) => spawn('ffmpeg', ['-y', '-loglevel', 'error', '-i', silent, '-ss', String(bank.latency || 0), '-i', wavPath, '-map', '0:v', '-map', '1:a', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '192k', '-t', String(endT), `${outDir}/${name}.mp4`], { stdio: 'inherit' }).on('close', r));
try { unlinkSync(silent); } catch {}
console.log('\nwrote', `${outDir}/${name}.mp4`);
