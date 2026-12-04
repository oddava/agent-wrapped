// Copy of prototypes/round2-proof/tools/flash.mjs (unchanged method) pointed at the stories page: the auto timeline
// (every slide played through, quiz answered) via window.__study; the duration comes from the page.
// WCAG 2.3.1 with the area condition: a screen-level transition = >=25% of some (1/3 w x 1/3 h) window
// changing in the SAME direction on the SAME frame (60 fps). Flash = pair of opposing transitions. Limit 3 per 1 s.
import { createRequire } from 'node:module';
import { writeFileSync } from 'node:fs';
const require = createRequire(process.cwd() + '/package.json');
const { chromium } = require('playwright');
const browser = await chromium.launch({ channel: 'chromium', headless: true });
const out = {};
// v4: optional ONLY=desktop|portrait|reduced and FROM/TO (s) for quick local checks; defaults unchanged (all layouts, 0–26 s)
for (const [name, w, h, reduced] of [['desktop', 480, 300, false], ['portrait', 260, 563, false], ['reduced', 480, 300, true]].filter(([n]) => !process.env.ONLY || process.env.ONLY.split(',').includes(n))) {
  const page = await browser.newPage({ viewport: { width: w, height: h } });
  await page.route('**/@vite/client', (r) => r.fulfill({ contentType: 'application/javascript', body: 'export const injectQuery = (u) => u; export const createHotContext = () => ({ accept() {}, dispose() {}, on() {} }); export const updateStyle = () => {}; export const removeStyle = () => {};' }));
  await page.goto('' + (process.env.BASE || `http://localhost:${process.env.PORT || 5332}/prototypes/round2-stories/index.html`) + '?capture=1' + (reduced ? '&reduced' : '') + (process.env.EXTRA || ''));
  await page.waitForFunction(() => window.__study); await page.evaluate(() => window.__study.fontsReady); await page.waitForTimeout(300);
  const an = await browser.newPage();
  const GW = 96, GH = Math.round((GW * h) / w);
  await an.setContent('<canvas></canvas>');
  await an.evaluate(([GW, GH]) => {
    const cv = document.querySelector('canvas'); cv.width = GW; cv.height = GH;
    const cx = cv.getContext('2d', { willReadFrequently: true });
    const lin = Float32Array.from({ length: 256 }, (_, i) => { const c = i / 255; return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); });
    const n = GW * GH;
    const S = (window.__w = { ext: new Float32Array(n), dir: new Int8Array(n), events: [], red: [], prevRed: null, first: true });
    const WW = Math.round(GW / 3), WH = Math.round(GH / 3);
    const worst = (mask) => { // max fraction of any window
      const I = new Int32Array((GW + 1) * (GH + 1));
      for (let y = 0; y < GH; y++) { let row = 0; for (let x = 0; x < GW; x++) { row += mask[y * GW + x]; I[(y + 1) * (GW + 1) + x + 1] = I[y * (GW + 1) + x + 1] + row; } }
      let m = 0;
      for (let y = 0; y + WH <= GH; y += 2) for (let x = 0; x + WW <= GW; x += 2) { const v = I[(y + WH) * (GW + 1) + x + WW] - I[y * (GW + 1) + x + WW] - I[(y + WH) * (GW + 1) + x] + I[y * (GW + 1) + x]; if (v > m) m = v; }
      return m / (WW * WH);
    };
    window.__push = async (b64, t) => {
      const img = await createImageBitmap(await (await fetch('data:image/png;base64,' + b64)).blob());
      cx.drawImage(img, 0, 0, GW, GH);
      const d = cx.getImageData(0, 0, GW, GH).data;
      const up = new Uint8Array(n), down = new Uint8Array(n), rOn = new Uint8Array(n), rOff = new Uint8Array(n), red = new Uint8Array(n);
      for (let i = 0; i < n; i++) {
        const R = lin[d[i * 4]], G = lin[d[i * 4 + 1]], B = lin[d[i * 4 + 2]];
        const L = 0.2126 * R + 0.7152 * G + 0.0722 * B;
        red[i] = R / (R + G + B + 1e-9) >= 0.8 && (R - G - B) * 320 > 20 ? 1 : 0;
        if (S.prevRed) { if (red[i] && !S.prevRed[i]) rOn[i] = 1; if (!red[i] && S.prevRed[i]) rOff[i] = 1; }
        if (S.first) { S.ext[i] = L; continue; }
        // hysteresis: follow the running extreme, register a transition when it reverses by >= 0.1 with darker < 0.8
        if (S.dir[i] === 1 && L > S.ext[i]) { S.ext[i] = L; continue; }
        if (S.dir[i] === -1 && L < S.ext[i]) { S.ext[i] = L; continue; }
        const diff = L - S.ext[i];
        if (Math.abs(diff) >= 0.1 && Math.min(L, S.ext[i]) < 0.8) { const nd = diff > 0 ? 1 : -1; (nd > 0 ? up : down)[i] = 1; S.dir[i] = nd; S.ext[i] = L; }
      }
      S.prevRed = red; S.first = false;
      const u = worst(up), dn = worst(down);
      if (u >= 0.25 || dn >= 0.25) S.events.push([t, u >= 0.25 && u >= dn ? 1 : -1, +u.toFixed(2), +dn.toFixed(2), u >= 0.25 && dn >= 0.25]);
      const a = worst(rOn), b = worst(rOff);
      if (a >= 0.25 || b >= 0.25) S.red.push([t, a >= b ? 1 : -1]);
    };
  }, [GW, GH]);
  for (let i = Math.round(+(process.env.FROM || 0) * 60); i <= Math.round(+(process.env.TO || await page.evaluate(() => window.__study.duration)) * 60); i++) {
    const t = i / 60;
    await page.evaluate((t) => new Promise((r) => { window.__study.render(t); requestAnimationFrame(() => r()); }), t);
    await an.evaluate(([b, t]) => window.__push(b, t), [(await page.screenshot()).toString('base64'), t]);
  }
  const res = await an.evaluate(() => {
    const S = window.__w;
    // a frame where >=25% of a window goes up AND another >=25% goes down counts as both
    const count = (events) => {
      let best = 0, at = 0;
      for (let k = 0; k < events.length; k++) {
        const s = events[k][0]; let last = 0, tr = 0;
        for (const e of events) { if (e[0] < s || e[0] >= s + 1) continue; if (e[4]) { tr += 1; last = -last || 1; continue; } if (e[1] !== last) { tr++; last = e[1]; } }
        if (Math.floor(tr / 2) > best) { best = Math.floor(tr / 2); at = s; }
      }
      return { maxFlashesIn1s: best, at: +at.toFixed(3) };
    };
    const perSec = {};
    for (const e of S.events) (perSec[Math.floor(e[0])] ||= []).push(e);
    return { general: count(S.events), red: count(S.red), eventsPerSecond: Object.fromEntries(Object.entries(perSec).map(([k, v]) => [k, v.length])), events: S.events.map((e) => [+e[0].toFixed(3), e[1], e[2], e[3]]) };
  });
  out[name] = res;
  console.log(name, JSON.stringify({ general: res.general, red: res.red, eventsPerSecond: res.eventsPerSecond }));
  await page.close(); await an.close();
}
writeFileSync(process.env.OUT || 'flash.json', JSON.stringify(out));
await browser.close();
