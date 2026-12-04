// Stills of the drawer (closed chips, one revealed, kept) at both sizes, and whether its buttons sit inside the viewport.
// node tools/drawershot.mjs --out <dir>
import { chromium } from 'playwright';
const ai = (k, d) => { const i = process.argv.indexOf('--' + k); return i >= 0 ? process.argv[i + 1] : d; };
const out = ai('out', '.');
const b = await chromium.launch({ channel: 'chromium', headless: true });
const res = {};
for (const [W, H, dpr] of [[1440, 900, 1], [390, 844, 2]]) {
  const p = await b.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: dpr });
  await p.route('**/@vite/client', (r) => r.fulfill({ contentType: 'application/javascript', body: 'export const injectQuery = (u) => u; export const createHotContext = () => ({ accept() {}, dispose() {}, on() {} }); export const updateStyle = () => {}; export const removeStyle = () => {};' }));
  await p.goto(`http://localhost:${process.env.PORT || 5332}/prototypes/round2-stories/index.html?capture=1&fixture=${ai('fixture', 'night-owl')}`);
  await p.waitForFunction(() => window.__stories); await p.evaluate(() => window.__stories.fontsReady);
  await p.evaluate(() => window.__stories.render('phrases', 2)); await p.waitForSelector('.chip__reveal'); await p.waitForTimeout(300);
  const vis = () => p.evaluate(() => [...document.querySelectorAll('#drawer button')].map((x) => { const r = x.getBoundingClientRect(); return { t: x.textContent.trim().slice(0, 24), inView: r.top >= 0 && r.bottom <= innerHeight && r.left >= 0 && r.right <= innerWidth }; }));
  await p.screenshot({ path: `${out}/drawer-closed-${W}x${H}.png` });
  const closed = await vis();
  await p.click('.chip__reveal'); await p.waitForSelector('.chip__hide'); await p.waitForTimeout(150);
  await p.screenshot({ path: `${out}/drawer-revealed-${W}x${H}.png` });
  await p.click('.chip__keep'); await p.waitForTimeout(150);
  await p.screenshot({ path: `${out}/drawer-kept-${W}x${H}.png` });
  const actions = await p.evaluate(() => [...document.querySelectorAll('.drawer__actions button')].map((x) => { const r = x.getBoundingClientRect(); return { t: x.textContent.trim(), inView: r.top >= 0 && r.bottom <= innerHeight }; }));
  res[`${W}x${H}`] = { closedButtonsOutOfView: closed.filter((x) => !x.inView).length, closedButtons: closed.length, actions, scrollable: await p.evaluate(() => { const d = document.getElementById('drawer'); return { scrollH: d.scrollHeight, clientH: d.clientHeight, overflowY: getComputedStyle(d).overflowY }; }) };
  await p.close();
}
await b.close();
console.log(JSON.stringify(res, null, 1));
