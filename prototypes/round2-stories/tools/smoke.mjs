// node prototypes/round2-stories/tools/smoke.mjs [--portrait] [--query x] [--out dir] — renders each slide's timeline, reports errors, saves held-state stills
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';
const ai = (k, d) => { const i = process.argv.indexOf('--' + k); return i >= 0 ? process.argv[i + 1] : d; };
const portrait = process.argv.includes('--portrait');
const [W, H] = portrait ? [390, 844] : [1440, 900];
const out = ai('out', null); if (out) mkdirSync(out, { recursive: true });
const b = await chromium.launch({ channel: 'chromium', headless: true });
const p = await b.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: +ai('dpr', 1) });
const errs = [];
p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
await p.route('**/@vite/client', (r) => r.fulfill({ contentType: 'application/javascript', body: 'export const injectQuery = (u) => u; export const createHotContext = () => ({ accept() {}, dispose() {}, on() {} }); export const updateStyle = () => {}; export const removeStyle = () => {};' }));
await p.goto(`http://localhost:${process.env.PORT || 5332}/prototypes/round2-stories/index.html?capture=1${ai('query', '') ? '&' + ai('query', '') : ''}`);
await p.waitForFunction(() => window.__stories, null, { timeout: 30000 });
await p.evaluate(() => window.__stories.fontsReady);
const ids = await p.evaluate(() => window.__stories.ids());
const bad = [];
for (const id of ids) {
  const inf = await p.evaluate((id) => window.__stories.info(id), id);
  const r = await p.evaluate(({ id, inf }) => { const out = []; const end = inf.settle + (inf.wait ? 6 : inf.hold);
    const quizzes = inf.wait ? [null, { picks: [{ i: 0, at: inf.settle + 1 }], reaction: { kind: 'low1', at: inf.settle + 1 } }, { picks: [{ i: 0, at: inf.settle + 1 }, { i: 1, at: inf.settle + 2 }], reaction: { kind: 'low2', at: inf.settle + 2 } }, { picks: [{ i: 2, at: inf.settle + 1 }], reaction: { kind: 'high', at: inf.settle + 1 } }, { picks: [], reaction: { kind: 'skip', at: inf.settle + 1 } }] : [null];
    for (const qz of quizzes) for (let t = -0.2; t < end; t += 1 / 30) { try { window.__stories.render(id, t, qz); } catch (e) { out.push(`${id} ${t.toFixed(2)} ${e.message}`); if (out.length > 5) return out; } } return out; }, { id, inf });
  bad.push(...r);
  if (out) {
    await p.evaluate(({ id, t }) => window.__stories.render(id, t), { id, t: inf.settle + 1.2 });
    await p.screenshot({ path: `${out}/${id}.png` });
  }
  console.log(id, JSON.stringify(inf));
}
console.log(JSON.stringify({ bad, errs: errs.slice(0, 10) }, null, 1));
await b.close();
