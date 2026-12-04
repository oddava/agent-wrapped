// Transport/audio-sync/keyboard behaviour in real time.
import { createRequire } from 'node:module';
import { writeFileSync } from 'node:fs';
const require = createRequire(process.cwd() + '/package.json');
const { chromium } = require('playwright');
const OUT = process.argv[2];
const URL_ = 'http://localhost:5352/prototypes/round2-proof/index.html';
const HEADED = !!process.env.HEADED;
const browser = await chromium.launch({ channel: 'chromium', headless: !HEADED, args: ['--autoplay-policy=no-user-gesture-required', '--disable-features=CalculateNativeWinOcclusion', '--disable-backgrounding-occluded-windows', '--disable-renderer-backgrounding'] });
const results = {};
async function open(query = '') {
  const context = await browser.newContext({ viewport: { width: 1200, height: 700 } });
  const page = await context.newPage();
  await page.addInitScript(() => {
    const S = (window.__s = { sources: [], loops: 0, perFrame: new Map(), draws: 0 });
    const AC = window.AudioContext;
    window.AudioContext = class extends AC {
      constructor(o) { super(o); window.__ac = this; }
      createGain() { const g = super.createGain(); window.__gain = g; return g; }
      createBufferSource() {
        const src = super.createBufferSource();
        const rec = { started: null, offset: null, stopped: null, ended: null };
        S.sources.push(rec);
        const st = src.start.bind(src), sp = src.stop.bind(src);
        src.start = (w, o) => { rec.started = w; rec.offset = o; rec.dur = src.buffer?.duration; st(w, o); };
        src.stop = (...a) => { rec.stopped = this.currentTime; sp(...a); };
        src.addEventListener('ended', () => (rec.ended = this.currentTime));
        return src;
      }
    };
    const raf = window.requestAnimationFrame.bind(window);
    window.requestAnimationFrame = (cb) => raf((ts) => {
      if (cb.name === 'loop') S.perFrame.set(ts, (S.perFrame.get(ts) || 0) + 1);
      cb(ts);
    });
  });
  await page.goto(URL_ + query);
  await page.waitForSelector('.start');
  await page.waitForFunction(() => document.querySelector('#frame svg')?.getAttribute('viewBox'));
  return { context, page };
}
const snap = (page) => page.evaluate(() => {
  const S = window.__s, ac = window.__ac;
  const m = document.querySelector('.hud').textContent.match(/· ([\d.]+) s ·/);
  const live = S.sources.filter((s) => s.started != null && s.stopped == null && s.ended == null);
  let audio = null;
  if (ac && live.length === 1) {
    const ts = ac.getOutputTimestamp();
    audio = ts.contextTime + (performance.now() - ts.performanceTime) / 1000 - live[0].started + live[0].offset;
  }
  const last = [...S.perFrame.values()].slice(-30);
  return { t: m ? +m[1] : null, audio: audio == null ? null : +audio.toFixed(3), state: ac?.state, liveSources: live.length, totalSources: S.sources.length, loopsPerFrame: last.length ? Math.max(...last) : 0, gain: window.__gain?.gain.value, vis: document.visibilityState, focus: document.activeElement?.tagName + '.' + document.activeElement?.className, live: document.getElementById('live').textContent };
});
const wait = (p, ms) => p.waitForTimeout(ms);

writeFileSync(`${OUT}/sync${HEADED ? '-headed' : ''}.json`, JSON.stringify(results, null, 1));
if (HEADED === (1 === 3)) { // 1. basic transport
  const { context, page } = await open();
  const r = (results.basic = {});
  r.beforeStart = await snap(page);
  await page.keyboard.press('Enter'); await wait(page, 2500);
  r.playing = await snap(page);
  const drift = [];
  for (let i = 0; i < 10; i++) { await wait(page, 200); const s = await snap(page); if (s.audio != null) drift.push(+((s.t - s.audio) * 1000).toFixed(1)); }
  r.driftMs_visualMinusAudio = drift;
  await page.keyboard.press('Space'); await wait(page, 200);
  const a = await snap(page); await wait(page, 800); const b = await snap(page);
  r.paused = { a, b, visualMoved: +(b.t - a.t).toFixed(3) };
  await page.keyboard.press('Space'); await wait(page, 600); r.resumed = await snap(page);
  await page.keyboard.press('m'); await wait(page, 100); r.muted = await snap(page);
  await page.keyboard.press('m'); await wait(page, 100); r.unmuted = await snap(page);
  await context.close();
}
writeFileSync(`${OUT}/sync${HEADED ? '-headed' : ''}.json`, JSON.stringify(results, null, 1));
if (HEADED === (2 === 3)) { // 2. seeking while playing: loop multiplication
  const { context, page } = await open();
  const r = (results.seek = {});
  await page.keyboard.press('Enter'); await wait(page, 1500);
  r.before = await snap(page);
  for (let i = 0; i < 6; i++) { await page.keyboard.press('ArrowRight'); await wait(page, 250); }
  await wait(page, 800);
  r.afterSixSeeks = await snap(page);
  await page.keyboard.press('r'); await wait(page, 800);
  r.afterRestart = await snap(page);
  const d = [];
  for (let i = 0; i < 5; i++) { await wait(page, 200); const s = await snap(page); if (s.audio != null) d.push(+((s.t - s.audio) * 1000).toFixed(1)); }
  r.driftMs = d;
  for (let i = 0; i < 20; i++) { await page.keyboard.press('ArrowRight'); await wait(page, 60); }
  await wait(page, 800);
  r.afterTwentyMore = await snap(page);
  r.sources = await page.evaluate(() => window.__s.sources.length);
  await context.close();
}
writeFileSync(`${OUT}/sync${HEADED ? '-headed' : ''}.json`, JSON.stringify(results, null, 1));
if (HEADED === (3 === 3)) { // 3. tab hidden (window minimised), and external audio suspension
  const { context, page } = await open();
  const r = (results.hidden = {});
  const cdp = await context.newCDPSession(page);
  await page.keyboard.press('Enter'); await wait(page, 2000);
  const { windowId } = await cdp.send('Browser.getWindowForTarget');
  r.before = await snap(page);
  await cdp.send('Browser.setWindowBounds', { windowId, bounds: { windowState: 'minimized' } });
  await wait(page, 1500); r.hidden1 = await snap(page);
  await wait(page, 3000); r.hidden2 = await snap(page);
  await cdp.send('Browser.setWindowBounds', { windowId, bounds: { windowState: 'normal' } });
  await wait(page, 600); r.visibleAgain = await snap(page);
  // real second tab on top
  const other = await context.newPage(); await other.bringToFront(); await wait(other, 2000);
  r.otherTab = await snap(page);
  await other.close(); await page.bringToFront(); await wait(page, 500);
  // interruption: the context is suspended by something other than the page's own pause
  await page.evaluate(() => window.__ac.suspend()); await wait(page, 300);
  const a = await snap(page); await wait(page, 2000); const b = await snap(page);
  r.suspended = { state: b.state, visualAdvancedSec: +(b.t - a.t).toFixed(2) };
  await page.evaluate(() => window.__ac.resume()); await wait(page, 500); r.afterResume = await snap(page);
  await context.close();
}
writeFileSync(`${OUT}/sync${HEADED ? '-headed' : ''}.json`, JSON.stringify(results, null, 1));
if (HEADED === (4 === 3)) { // 4. end of film
  const { context, page } = await open('?t=24.5');
  await page.keyboard.press('Enter'); await wait(page, 2600);
  results.end = { ...(await snap(page)), sources: await page.evaluate(() => window.__s.sources) };
  await page.keyboard.press('Space'); await wait(page, 700); results.replayFromEnd = await snap(page);
  await context.close();
}
writeFileSync(`${OUT}/sync${HEADED ? '-headed' : ''}.json`, JSON.stringify(results, null, 1));
if (HEADED === (5 === 3)) { // 5. keys: before start, modifiers, double-press during load
  const { context, page } = await open();
  const r = (results.keys = {});
  await page.keyboard.press('ArrowRight'); await wait(page, 100);
  r.arrowBeforeStart = { ...(await snap(page)), startStillShown: await page.isVisible('.start') };
  r.prevented = await page.evaluate(() => {
    const out = {};
    for (const [n, o] of [['Alt+ArrowLeft', { key: 'ArrowLeft', altKey: true }], ['Meta+ArrowLeft', { key: 'ArrowLeft', metaKey: true }], ['Ctrl+m', { key: 'm', ctrlKey: true }], ['Ctrl+h', { key: 'h', ctrlKey: true }]]) {
      const e = new KeyboardEvent('keydown', { ...o, bubbles: true, cancelable: true }); document.body.dispatchEvent(e); out[n] = e.defaultPrevented;
    }
    return out;
  });
  r.tabbables = await page.evaluate(() => [...document.querySelectorAll('a,button,input,[tabindex]')].map((e) => e.tagName + '.' + e.className));
  await context.close();
  const s2 = await open();
  await s2.page.route('**/*.ogg', async (route) => { await new Promise((res) => setTimeout(res, 1500)); await route.continue(); });
  await s2.page.keyboard.press('Space'); await wait(s2.page, 300);
  r.duringLoad = await snap(s2.page);
  await s2.page.keyboard.press('Space'); await wait(s2.page, 2500);
  r.spaceTwiceDuringLoad = await snap(s2.page);
  r.spaceTwiceSources = await s2.page.evaluate(() => window.__s.sources);
  await s2.context.close();
}
writeFileSync(`${OUT}/sync${HEADED ? '-headed' : ''}.json`, JSON.stringify(results, null, 1));
if (HEADED === (6 === 3)) { // 6. touch only: what can a phone user do after start?
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  const page = await context.newPage();
  await page.goto(URL_);
  await page.waitForSelector('.start'); await page.waitForTimeout(500);
  await page.tap('.start'); await page.waitForTimeout(1500);
  const t0 = await page.evaluate(() => document.querySelector('.hud').textContent);
  await page.touchscreen.tap(195, 400); await page.waitForTimeout(800);
  const t1 = await page.evaluate(() => document.querySelector('.hud').textContent);
  results.touch = { t0, t1, buttonsAfterStart: await page.evaluate(() => document.querySelectorAll('button').length), hud: await page.evaluate(() => { const h = document.querySelector('.hud'); const r = h.getBoundingClientRect(); return { w: r.width, h: r.height, right: r.right, fontSize: getComputedStyle(h).fontSize }; }) };
  await page.screenshot({ path: `${OUT}/touch-hud.png` });
  await context.close();
}
writeFileSync(`${OUT}/sync${HEADED ? '-headed' : ''}.json`, JSON.stringify(results, null, 1));
if (HEADED === (7 === 3)) { // 7. accessibility tree while playing
  const { context, page } = await open();
  const cdp = await context.newCDPSession(page);
  const tree = async () => (await cdp.send('Accessibility.getFullAXTree')).nodes.filter((n) => !n.ignored && n.name?.value && !['InlineTextBox'].includes(n.role?.value)).map((n) => `${n.role.value}: ${n.name.value}`);
  results.ax = { beforeStart: await tree() };
  results.ax.startAria = await page.locator('body').ariaSnapshot();
  await page.keyboard.press('Enter'); await wait(page, 9000);
  results.ax.at9s = await tree();
  // announcements over a full run
  await page.keyboard.press('r');
  await page.evaluate(() => { window.__ann = []; new MutationObserver(() => window.__ann.push([document.querySelector('.hud').textContent.match(/· ([\d.]+) s/)?.[1], document.getElementById('live').textContent])).observe(document.getElementById('live'), { childList: true, characterData: true, subtree: true }); });
  await wait(page, 27000);
  results.ax.announcements = await page.evaluate(() => window.__ann);
  await context.close();
}
writeFileSync(`${OUT}/sync${HEADED ? '-headed' : ''}.json`, JSON.stringify(results, null, 1));
console.log(JSON.stringify(results));
await browser.close();
