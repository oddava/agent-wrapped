// JS cost of building + committing one frame (slide function + retained-stage diff), per slide, at 1× and the phone at DPR 3.
// Not a full frame-task trace (style/layout/paint excluded). node tools/drawcost.mjs [--portrait]
import { chromium } from 'playwright';
const portrait = process.argv.includes('--portrait');
const b = await chromium.launch({ channel: 'chromium', headless: true });
const p = await b.newPage({ viewport: portrait ? { width: 390, height: 844 } : { width: 1440, height: 900 }, deviceScaleFactor: portrait ? 3 : 1 });
await p.route('**/@vite/client', (r) => r.fulfill({ contentType: 'application/javascript', body: 'export const injectQuery = (u) => u; export const createHotContext = () => ({ accept() {}, dispose() {}, on() {} }); export const updateStyle = () => {}; export const removeStyle = () => {};' }));
await p.goto(`http://localhost:${process.env.PORT || 5332}/prototypes/round2-stories/index.html?capture=1${process.env.EXTRA || ''}`);
await p.waitForFunction(() => window.__study); await p.evaluate(() => window.__study.fontsReady);
const r = await p.evaluate(async () => {
  const S = window.__stories, out = {};
  for (const id of S.ids()) { const inf = S.info(id); const d = []; for (let t = 0; t < inf.settle + 3; t += 1 / 60) { const t0 = performance.now(); S.render(id, t); d.push(performance.now() - t0); await new Promise((r) => requestAnimationFrame(r)); } d.sort((a, b) => a - b); out[id] = { p50: +d[Math.floor(d.length * 0.5)].toFixed(2), p95: +d[Math.floor(d.length * 0.95)].toFixed(2) }; }
  return out;
});
console.log(JSON.stringify({ layout: portrait ? '390x844@3' : '1440x900@1', ...r }));
await b.close();
