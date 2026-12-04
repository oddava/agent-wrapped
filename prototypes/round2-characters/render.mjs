// node render.mjs <outDir> view1 view2 ...   (expects vite on 5341)
import { chromium } from 'playwright';
import { VIEWS } from './views.js';
const [outDir, ...names] = process.argv.slice(2);
const browser = await chromium.launch({ channel: 'chromium' });
const page = await browser.newPage({ deviceScaleFactor: 1 });
for (const n of names) {
  const v = VIEWS[n];
  await page.setViewportSize({ width: v.w, height: v.h });
  await page.goto(`http://localhost:5341/prototypes/round2-characters/view.html?v=${n}`);
  await page.waitForFunction(() => window.__ready === true);
  await page.waitForTimeout(150);
  const csp = await page.evaluate(() => window.__csp || []);
  if (csp.length) console.log('CSP violations in', n, csp.length, csp.slice(0, 3));
  await page.screenshot({ path: `${outDir}/${v.file || n}.png`, clip: { x: 0, y: 0, width: v.w, height: v.h } });
  console.log('rendered', n);
}
await browser.close();
