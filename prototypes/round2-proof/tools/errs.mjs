// Render every frame at 30 fps through window.__study and report page errors (node errs.mjs [--portrait] [--query x])
import { chromium } from 'playwright';
const portrait = process.argv.includes('--portrait');
const ai = (k, d) => { const i = process.argv.indexOf('--' + k); return i >= 0 ? process.argv[i + 1] : d; };
const browser = await chromium.launch({ channel: 'chromium', headless: true });
const page = await browser.newPage({ viewport: portrait ? { width: 390, height: 844 } : { width: 1440, height: 900 } });
const errs = [];
page.on('pageerror', (e) => errs.push(e.message));
page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
await page.route('**/@vite/client', (r) => r.fulfill({ contentType: 'application/javascript', body: '' }));
await page.goto(`http://localhost:5331/prototypes/round2-proof/index.html?capture=1${ai('query', '') ? '&' + ai('query', '') : ''}`);
await page.waitForFunction(() => window.__study, null, { timeout: 30000 });
await page.evaluate(() => window.__study.fontsReady);
const bad = await page.evaluate(async () => {
  const out = [];
  for (let f = 0; f < 28 * 30; f++) { try { window.__study.render(f / 30); } catch (e) { out.push(`${(f / 30).toFixed(3)}: ${e.message}`); if (out.length > 12) break; } }
  return out;
});
console.log(JSON.stringify({ bad, errs: errs.slice(0, 10) }, null, 1));
await browser.close();
