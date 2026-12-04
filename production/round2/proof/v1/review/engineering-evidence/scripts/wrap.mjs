import { createRequire } from 'node:module';
const require = createRequire(process.cwd() + '/package.json');
const { chromium } = require('playwright');
const browser = await chromium.launch({ channel: 'chromium', headless: true, args: ['--autoplay-policy=no-user-gesture-required'] });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
const t = () => page.evaluate(() => +document.querySelector('.hud').textContent.match(/· ([\d.]+) s/)[1]);
await page.goto('http://localhost:5352/prototypes/round2-proof/index.html?t=23');
await page.waitForSelector('.start'); await page.waitForTimeout(1000);
await page.keyboard.press('Enter'); 
for (let i = 0; i < 4; i++) { await page.waitForTimeout(250); console.log('playing', await t()); }
// press → repeatedly while playing, near the end
for (let i = 0; i < 8; i++) { await page.keyboard.press('ArrowRight'); await page.waitForTimeout(120); console.log('after →', await t()); }
await browser.close();
