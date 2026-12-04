import { createRequire } from 'node:module';
const require = createRequire(process.cwd() + '/package.json');
const { chromium } = require('playwright');
const browser = await chromium.launch({ channel: 'chromium', headless: true, args: ['--autoplay-policy=no-user-gesture-required'] });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
await page.goto('http://localhost:5352/prototypes/round2-proof/index.html?t=11.4');
await page.waitForSelector('.start'); await page.waitForTimeout(1000);
// paused seek to the reveal beat: press Space twice (start, then pause) before the reveal, then arrow forward
await page.keyboard.press('Space'); await page.waitForTimeout(150); await page.keyboard.press('Space'); await page.waitForTimeout(200);
const hud = () => page.evaluate(() => document.querySelector('.hud').textContent.match(/· ([\d.]+) s/)[1] + ' bg=' + document.body.style.background);
console.log('paused', await hud());
for (let i = 0; i < 8; i++) {
  await page.keyboard.press('ArrowRight'); await page.waitForTimeout(200);
  const h = await hud(); console.log('→', h);
  if (h.startsWith('12.00')) { await page.screenshot({ path: 'out/paused-seek-12.png' }); break; }
}
// same at the 23.0 shutter
await page.goto('http://localhost:5352/prototypes/round2-proof/index.html?t=23');
await page.waitForSelector('.start'); await page.waitForTimeout(800);
await page.screenshot({ path: 'out/before-start.png' });
await page.evaluate(() => document.querySelector('.start').remove());
await page.screenshot({ path: 'out/paused-23.png' });
// keyboard focus ring
await page.goto('http://localhost:5352/prototypes/round2-proof/index.html');
await page.waitForSelector('.start'); await page.waitForTimeout(800);
await page.screenshot({ path: 'out/start.png' });
await browser.close();
