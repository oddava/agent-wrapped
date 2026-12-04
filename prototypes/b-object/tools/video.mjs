// Records a full auto-advancing playback at normal speed.
// Usage: node video.mjs <outDir> [profile] [w] [h]
import { chromium } from 'playwright';
import { mkdirSync, renameSync, readdirSync } from 'node:fs';

const [outDir, profile = 'night-owl', w = '1440', h = '900'] = process.argv.slice(2);
const BASE = process.env.LOOM_BASE || 'http://localhost:5312/prototypes/b-object/index.html';
mkdirSync(outDir, { recursive: true });
const browser = await chromium.launch({ executablePath: chromium.executablePath() });
const ctx = await browser.newContext({
  viewport: { width: Number(w), height: Number(h) },
  recordVideo: { dir: outDir, size: { width: Number(w), height: Number(h) } },
});
const page = await ctx.newPage();
await page.goto(`${BASE}?profile=${profile}&auto`);
await page.waitForFunction(() => window.__loom && window.__loom.ready, null, { timeout: 20000 });
const t0 = Date.now();
await page.waitForFunction(() => window.__loom.current() === 'end', null, { timeout: 180000, polling: 250 });
await page.waitForTimeout(6500);
console.log('playback seconds', ((Date.now() - t0) / 1000).toFixed(1));
const v = page.video();
await ctx.close();
const p = await v.path();
renameSync(p, `${outDir}/playback-${profile}-${w}x${h}.webm`);
await browser.close();
console.log(readdirSync(outDir));
