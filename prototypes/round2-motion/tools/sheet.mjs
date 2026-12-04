// Stills-only contact sheet: node sheet.mjs <studyPath> <out.png> "t1,t2,..." [--portrait]
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';

const [studyPath, outPath, list] = process.argv.slice(2);
const portrait = process.argv.includes('--portrait');
const ai = (k, d) => { const i = process.argv.indexOf('--' + k); return i >= 0 ? process.argv[i + 1] : d; };
const W = +ai('w', portrait ? 720 : 1280), H = +ai('h', portrait ? 1280 : 720);
const out = resolve(outPath);
const dir = out.replace(/\.png$/, '-frames');
mkdirSync(dir, { recursive: true });
const browser = await chromium.launch({ channel: 'chromium', headless: true });
const page = await browser.newPage({ viewport: { width: W, height: H } });
page.setDefaultTimeout(180000);
// freeze the page: no Vite HMR reloads while other agents edit shared files
await page.route('**/@vite/client', (r) => r.fulfill({ contentType: 'application/javascript', body: '' }));
await page.goto(`http://localhost:5331/${studyPath}?capture=1${portrait ? '&ar=916' : ''}${ai('query', '') ? '&' + ai('query', '') : ''}`);
await page.waitForFunction(() => window.__study);
await page.evaluate(() => window.__study.fontsReady);
const times = list.split(',').map(Number);
for (const [k, t] of times.entries()) {
  await page.evaluate((t) => window.__study.render(t), t);
  await page.screenshot({ path: `${dir}/${String(k).padStart(2, '0')}.png` });
}
await browser.close();
writeFileSync(`${dir}/times.txt`, times.map((t, k) => `${String(k).padStart(2, '0')} ${t.toFixed(3)}s`).join('\n'));
const cols = W / H < 0.8 ? 6 : 4, rows = Math.ceil(times.length / cols);
await new Promise((r) => spawn('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', '1', '-i', `${dir}/%02d.png`, '-vf', `scale=${W / H < 0.8 ? 270 : 480}:-1,tile=${cols}x${rows}:padding=6:color=0x222222`, '-frames:v', '1', out], { stdio: 'inherit' }).on('close', r));
console.log('wrote', out);
