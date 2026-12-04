// Frame-exact recorder for motion studies.
// node prototypes/round2-motion/tools/record.mjs <studyPath> <out.mp4> [--portrait] [--fps 30]
//   [--audio <file>] [--from 0 --to 24] [--sheet "t1,t2,..."] [--port 5331]
// The page exposes window.__study.render(t); we step it, screenshot each frame into
// ffmpeg, then mux the same click track the page plays (or a music file).

import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import { writeFileSync, mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { renderClick, toWav } from '../studies/shared/click.js';

const args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf('--' + k); return i >= 0 ? args[i + 1] : d; };
const flag = (k) => args.includes('--' + k);
const [studyPath, outPath] = args;
const portrait = flag('portrait');
const fps = +opt('fps', 30);
const port = opt('port', '5331');
const W = +opt('w', portrait ? 720 : 1280), H = +opt('h', portrait ? 1280 : 720);
const extra = opt('query', '');
const audio = opt('audio');
const from = +opt('from', 0);
const sheet = opt('sheet');

const out = resolve(outPath);
mkdirSync(dirname(out), { recursive: true });
const url = `http://localhost:${port}/${studyPath}?capture=1${portrait ? '&ar=916' : ''}${extra ? '&' + extra : ''}`;

const browser = await chromium.launch({ channel: 'chromium', headless: true, args: process.env.REC_GPU ? ['--enable-gpu', '--ignore-gpu-blocklist'] : ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: +opt('dpr', 1) });
page.setDefaultTimeout(180000);
// freeze the page: no Vite HMR reloads while other agents edit shared files
await page.route('**/@vite/client', (r) => r.fulfill({ contentType: 'application/javascript', body: '' }));
page.on('pageerror', (e) => console.error('pageerror', e.message));
page.on('console', (m) => { if (m.type() === 'error') console.error('console', m.text()); });
await page.goto(url);
await page.waitForFunction(() => window.__study);
await page.evaluate(() => window.__study.fontsReady);
const duration = await page.evaluate(() => window.__study.duration);
const to = +opt('to', duration);
await page.waitForTimeout(300);

const tmpVideo = out.replace(/\.mp4$/, '.silent.mp4');
const ff = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', String(fps), '-i', '-', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '18', '-preset', 'fast', tmpVideo], { stdio: ['pipe', 'inherit', 'inherit'] });
const n = Math.round((to - from) * fps);
const t0 = Date.now();
for (let i = 0; i < n; i++) {
  const t = from + i / fps;
  await page.evaluate((t) => window.__study.render(t), t);
  const buf = await page.screenshot({ type: 'jpeg', quality: 92 });
  if (!ff.stdin.write(buf)) await new Promise((r) => ff.stdin.once('drain', r));
  if (i % 60 === 0) process.stdout.write(`\r${i}/${n}`);
}
ff.stdin.end();
await new Promise((r) => ff.on('close', r));
console.log(`\rframes ${n} in ${((Date.now() - t0) / 1000).toFixed(1)}s`);

// Contact sheet: screenshots at the given times, tiled.
if (sheet) {
  const times = sheet.split(',').map(Number);
  const dir = out.replace(/\.mp4$/, '-frames');
  mkdirSync(dir, { recursive: true });
  for (const [k, t] of times.entries()) {
    await page.evaluate((t) => window.__study.render(t), t);
    await page.screenshot({ path: `${dir}/${String(k).padStart(2, '0')}.png` });
  }
  const cols = W / H < 0.8 ? 6 : 4;
  const rows = Math.ceil(times.length / cols);
  writeFileSync(`${dir}/times.txt`, times.map((t, k) => `${String(k).padStart(2, '0')} ${t.toFixed(2)}s`).join('\n'));
  await new Promise((r) => spawn('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', '1', '-i', `${dir}/%02d.png`, '-vf', `scale=${W / H < 0.8 ? 270 : 480}:-1,tile=${cols}x${rows}:padding=6:color=0x222222`, '-frames:v', '1', out.replace(/\.mp4$/, '-sheet.png')], { stdio: 'inherit' }).on('close', r));
}
await browser.close();

// Audio
let audioFile = audio;
if (!audioFile) {
  audioFile = out.replace(/\.mp4$/, '.click.wav');
  writeFileSync(audioFile, Buffer.from(toWav(renderClick({ dur: duration + 2 }))));
}
await new Promise((r) => spawn('ffmpeg', ['-y', '-loglevel', 'error', '-i', tmpVideo, '-ss', String(from), '-i', audioFile, '-map', '0:v', '-map', '1:a', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '192k', '-shortest', out], { stdio: 'inherit' }).on('close', r));
const { unlinkSync } = await import('node:fs');
try { unlinkSync(tmpVideo); } catch {}
if (!audio) try { unlinkSync(audioFile); } catch {}
console.log('wrote', out);
