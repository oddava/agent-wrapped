import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
const require = createRequire(process.cwd() + '/package.json');
const { chromium } = require('playwright');
const browser = await chromium.launch({ channel: 'chromium', headless: true });
const cap = async (page, t) => { await page.evaluate((t) => new Promise((r) => { window.__study.render(t); requestAnimationFrame(() => r()); }), t); return (await page.screenshot()).toString('base64'); };
const open = async (w, h, q = '') => { const p = await browser.newPage({ viewport: { width: w, height: h } }); await p.goto('http://localhost:5352/prototypes/round2-proof/index.html?capture=1' + q); await p.waitForFunction(() => window.__study); await p.evaluate(() => window.__study.fontsReady); await p.waitForTimeout(300); return p; };
const sheet = async (file, shots, cols, w) => {
  const p = await browser.newPage({ viewport: { width: cols * w, height: 100 } });
  await p.setContent('<body style="margin:0;background:#888;display:flex;flex-wrap:wrap;font:14px monospace">' + shots.map(([l, b]) => `<div style="width:${w}px;box-sizing:border-box;border:2px solid #888"><img style="width:100%;display:block" src="data:image/png;base64,${b}"><div style="background:#fff">${l}</div></div>`).join('') + '</body>');
  await p.screenshot({ path: file, fullPage: true }); await p.close();
};
mkdirSync('out', { recursive: true });
const d = await open(480, 300);
const reel = []; for (let i = 0; i < 8; i++) { const t = 19.1 + i / 60; reel.push([t.toFixed(3), await cap(d, t)]); }
await sheet('out/reel-frames.png', reel, 4, 360);
const flash = []; for (const t of [11.983, 12.0, 12.034, 12.067, 22.983, 23.0, 23.034, 23.05]) flash.push([t.toFixed(3), await cap(d, t)]);
await sheet('out/impact-frames.png', flash, 4, 360);
const big = await open(1440, 900);
const e = []; for (const t of [15.0, 16.5, 17.5, 18.5, 22.9, 25.9]) e.push([t.toFixed(2), await cap(big, t)]);
await sheet('out/estimate-frames.png', e, 2, 720);
const m = await open(390, 844);
const mm = []; for (const t of [9.0, 15.0, 17.5, 18.5, 22.9, 25.9]) mm.push([t.toFixed(2), await cap(m, t)]);
await sheet('out/mobile-frames.png', mm, 6, 390);
const r = await open(480, 300, '&reduced');
const rm = []; for (const t of [0.0, 1.0, 2.1, 2.7, 3.5, 12.5, 14.2, 16.1, 16.5, 19.2, 20.5, 23.2]) rm.push([t.toFixed(1), await cap(r, t)]);
await sheet('out/reduced-frames.png', rm, 4, 360);
await browser.close();
