import { createRequire } from 'node:module';
const require = createRequire(process.cwd() + '/package.json');
const { chromium } = require('playwright');
const browser = await chromium.launch({ channel: 'chromium', headless: true, args: ['--autoplay-policy=no-user-gesture-required'] });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
const t = () => page.evaluate(() => +document.querySelector('.hud').textContent.match(/· ([\d.]+) s/)[1]);
await page.goto('http://localhost:5352/prototypes/round2-proof/index.html?t=24.8');
await page.waitForSelector('.start'); await page.waitForTimeout(800);
await page.screenshot({ path: 'out/start.png' });
console.log('start focus-visible', await page.evaluate(() => document.activeElement.matches('.start:focus-visible')));
await page.keyboard.press('Enter'); await page.waitForTimeout(900);
console.log('t before →', await t()); await page.keyboard.press('ArrowRight'); await page.keyboard.press('ArrowRight'); await page.waitForTimeout(150); await page.keyboard.press('ArrowRight');await page.waitForTimeout(400);
console.log('t after → near end', await t());
// heap across replays
const cdp = await page.context().newCDPSession(page);
const heap = async () => { await cdp.send('HeapProfiler.collectGarbage'); return +((await cdp.send('Runtime.getHeapUsage')).usedSize / 1e6).toFixed(2); };
const nodes = async () => (await cdp.send('Memory.getDOMCounters'));
console.log('heap before', await heap(), JSON.stringify(await nodes()));
for (let i = 0; i < 10; i++) { await page.keyboard.press('r'); await page.waitForTimeout(1200); }
await page.keyboard.press('Space'); await page.waitForTimeout(300);
console.log('heap after 10 restarts', await heap(), JSON.stringify(await nodes()));
// resize mid-play switches composition
await page.setViewportSize({ width: 390, height: 844 }); await page.waitForTimeout(300);
console.log('viewBox after resize', await page.evaluate(() => document.querySelector('#frame svg').getAttribute('viewBox')));
// zoom 200%: on-screen px of a caption in device pixels
for (const [w, h, dpr] of [[1440, 900, 1], [720, 450, 2]]) {
  const p = await browser.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: dpr });
  await p.goto('http://localhost:5352/prototypes/round2-proof/index.html?capture=1'); await p.waitForFunction(() => window.__study); await p.evaluate(() => window.__study.fontsReady);
  console.log(`zoom sim ${w}x${h}@${dpr}: caption device px`, await p.evaluate(() => { window.__study.render(15); const e = [...document.querySelectorAll('#frame svg text')].find((x) => x.textContent.startsWith('That')); const m = e.getScreenCTM(); return +(40 * m.a * devicePixelRatio).toFixed(1); }));
}
await browser.close();
