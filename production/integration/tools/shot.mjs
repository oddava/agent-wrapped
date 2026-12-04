// Stills of one slide in its held state from the built demo (capture mode): node shot.mjs --url <base> --profile <id>
//   --slide <id> --out <png> [--portrait] [--at <seconds after settle>] [--query x]
import { chromium } from 'playwright';
const ai = (k, d) => { const i = process.argv.indexOf('--' + k); return i >= 0 ? process.argv[i + 1] : d; };
const portrait = process.argv.includes('--portrait');
const [W, H] = portrait ? [390, 844] : [1440, 900];
const base = ai('url', 'http://127.0.0.1:5370');
const b = await chromium.launch({ channel: 'chromium', headless: true });
const p = await b.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: portrait ? 2 : 1 });
await p.goto(`${base}/demo.html?profile=${ai('profile', 'night-owl')}&capture=1${ai('query', '') ? '&' + ai('query', '') : ''}`);
await p.waitForFunction(() => window.__stories); await p.evaluate(() => window.__stories.fontsReady);
const id = ai('slide', 'crew');
await p.evaluate(({ id, at }) => { const i = window.__stories.info(id); window.__stories.render(id, i.settle + at); }, { id, at: +ai('at', 1) });
await p.waitForTimeout(150);
await p.screenshot({ path: ai('out', `${id}.png`) });
await b.close();
