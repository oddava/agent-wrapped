// The share card (trophy layout) and its "Customize card" panel: for every demo profile, saves the default card and a
// customized one (a colour, a handle, two word stats when counted), plus on-screen shots of the panel.
// node production/integration/probes/p6-card.mjs [--url http://127.0.0.1:5370]   (serve:demo first)
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';
const BASE = (process.argv.includes('--url') ? process.argv[process.argv.indexOf('--url') + 1] : 'http://127.0.0.1:5370').replace(/\/$/, '');
const out = new URL('./card/', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1');
mkdirSync(out, { recursive: true });
const b = await chromium.launch({ channel: 'chromium', headless: true });
const errors = [];
const themes = { 'night-owl': 'night', polyglot: 'blue', specialist: 'yellow', partial: 'pink', starter: 'night' };
for (const profile of Object.keys(themes)) {
  for (const custom of [false, true]) {
    const p = await b.newPage({ viewport: { width: 1440, height: 900 }, acceptDownloads: true });
    p.on('pageerror', (e) => errors.push(`${profile}: ${e.message}`));
    p.on('console', (m) => { if (m.type() === 'error') errors.push(`${profile}: ${m.text()}`); });
    await p.goto(`${BASE}/demo.html?profile=${profile}&consent=1&slide=share&muted&reduced`);
    await p.waitForFunction(() => document.activeElement?.dataset?.act === 'start', null, { timeout: 30000 });
    await p.keyboard.press('Enter');
    await p.waitForSelector('#save:not([hidden])', { timeout: 30000 });
    if (custom) {
      await p.click('#words');
      await p.click(`#wordstats [data-theme="${themes[profile]}"]`);
      await p.fill('#cz-handle', '@sample_dev');
      // the panel re-renders on every change, so pick each box fresh
      for (let k = 0; k < 2; k++) {
        const box = p.locator('#wordstats [data-id^="w:"]:not(:checked):not(:disabled)').first();
        if (await box.count()) await box.click();
      }
      await p.waitForTimeout(400);
      if (profile === 'night-owl') await p.screenshot({ path: `${out}panel-${profile}.png` });
      await p.click('#wordstats [data-close]');
    }
    await p.waitForTimeout(800);
    const dl = p.waitForEvent('download', { timeout: 15000 });
    await p.click('#save');
    await (await dl).saveAs(`${out}card-${profile}-${custom ? 'custom' : 'default'}.png`);
    console.log('saved', profile, custom ? 'custom' : 'default');
    await p.close();
  }
}
await b.close();
if (errors.length) { console.log('ERRORS', errors); process.exit(1); }
