// The share slide's word-stats panel must stay inside the stage and scroll when the list is long.
// node production/integration/probes/p5-wordstats-scroll.mjs [--url http://127.0.0.1:5370]   (serve:demo first)
import { chromium } from 'playwright';
const BASE = (process.argv.includes('--url') ? process.argv[process.argv.indexOf('--url') + 1] : 'http://127.0.0.1:5370').replace(/\/$/, '');
const out = new URL('.', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1');
const b = await chromium.launch({ channel: 'chromium', headless: true });
let fail = 0;
for (const vp of [{ width: 1280, height: 640 }, { width: 390, height: 700 }]) {
  const p = await b.newPage({ viewport: vp });
  await p.goto(`${BASE}/demo.html?profile=night-owl&consent=1&slide=share&muted`);
  await p.waitForFunction(() => document.activeElement?.dataset?.act === 'start', null, { timeout: 30000 });
  await p.keyboard.press('Enter');
  await p.waitForSelector('#words:not([hidden])', { timeout: 30000 });
  await p.click('#words');
  const r = await p.evaluate(() => {
    const w = document.getElementById('wordstats'), s = document.getElementById('stage');
    const a = w.getBoundingClientRect(), z = s.getBoundingClientRect();
    const before = w.scrollTop; w.scrollTop = 1e6; const after = w.scrollTop;
    const close = w.querySelector('[data-close]').getBoundingClientRect();
    return { top: a.top, stageTop: z.top, bottom: a.bottom, stageBottom: z.bottom, scrollable: w.scrollHeight > w.clientHeight, scrolled: after > before, closeVisible: close.bottom <= a.bottom + 1 && close.top >= a.top - 1 };
  });
  const ok = r.top >= r.stageTop && r.bottom <= r.stageBottom && (!r.scrollable || (r.scrolled && r.closeVisible));
  if (!ok) fail++;
  console.log(`${vp.width}x${vp.height}`, ok ? 'OK' : 'FAIL', JSON.stringify(r));
  await p.screenshot({ path: `${out}wordstats-${vp.width}x${vp.height}.png` });
  await p.close();
}
await b.close();
process.exit(fail ? 1 : 0);
