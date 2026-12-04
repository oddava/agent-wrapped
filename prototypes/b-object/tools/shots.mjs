// Usage: node shots.mjs <outDir> <profile> <w> <h> [prefix] [sceneIds,comma] [atFraction]
// Captures the end state of each scene (or a fraction through it) for review.
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';

const [outDir, profile = 'night-owl', w = '1440', h = '900', prefix = '', only = '', at = '1'] = process.argv.slice(2);
const BASE = process.env.LOOM_BASE || 'http://localhost:5312/prototypes/b-object/index.html';
mkdirSync(outDir, { recursive: true });
const browser = await chromium.launch({ executablePath: chromium.executablePath() });
const page = await browser.newPage({ viewport: { width: Number(w), height: Number(h) }, deviceScaleFactor: Number(w) < 500 ? 2 : 1 });
page.on('console', (m) => { if (m.type() === 'error') console.log('console:', m.text()); });
page.on('pageerror', (e) => console.log('pageerror:', e.message));
await page.goto(`${BASE}?profile=${profile}`);
await page.waitForFunction(() => window.__loom && window.__loom.ready, null, { timeout: 20000 });
const scenes = only ? only.split(',') : await page.evaluate(() => window.__loom.scenes);
const DUR = { discover: 3.4, scan: 4.2, open: 4.6, dye: 4.8, head: 4.6, weave: 12, lots: 5.2, hem: 7.5, cut: 5.6, label: 5.2, share: 4.6, end: 6 };
const SPEED = 4;
for (const id of scenes) {
  await page.goto(`${BASE}?profile=${profile}&scene=${id}&speed=${SPEED}`);
  await page.waitForFunction(() => window.__loom && window.__loom.ready, null, { timeout: 20000 });
  await page.waitForTimeout((DUR[id] * Number(at) / SPEED) * 1000 + 700);
  const k = scenes.indexOf(id);
  await page.screenshot({ path: `${outDir}/${prefix}${String(k).padStart(2, '0')}-${id}.png` });
  console.log('shot', id);
}
await browser.close();
