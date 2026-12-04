// Every fixture's slide list in each content mode (capture build: content on unless ?nocontent; keep=1 keeps the strongest
// phrase through the review), plus the act's bank variants and the main-event punchline. node tools/slidelists.mjs
import { chromium } from 'playwright';
const b = await chromium.launch({ channel: 'chromium', headless: true });
const p = await b.newPage({ viewport: { width: 640, height: 400 } });
await p.route('**/@vite/client', (r) => r.fulfill({ contentType: 'application/javascript', body: 'export const injectQuery = (u) => u; export const createHotContext = () => ({ accept() {}, dispose() {}, on() {} }); export const updateStyle = () => {}; export const removeStyle = () => {};' }));
const out = {};
for (const fx of ['night-owl', 'polyglot', 'specialist', 'partial', 'starter']) for (const [mode, qs] of [['content+kept', 'keep=1'], ['content, nothing kept', ''], ['presentation', 'presentation'], ['nocontent', 'nocontent']]) {
  await p.goto(`http://localhost:${process.env.PORT || 5332}/prototypes/round2-stories/index.html?capture=1&fixture=${fx}&${qs}`);
  await p.waitForFunction(() => window.__stories && window.__ids().length > 3); await p.evaluate(() => window.__stories.fontsReady); await p.waitForTimeout(150);
  const r = await p.evaluate(() => ({ ids: window.__ids(), act: window.__act(), me: window.__stories.info?.('mainevent')?.summary || null }));
  (out[fx] ||= {})[mode] = { n: r.ids.length, ids: r.ids.join(' · '), act: r.act.slides.join(' '), mainevent: r.me };
}
await b.close();
console.log(JSON.stringify(out, null, 1));
