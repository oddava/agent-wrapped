// Deterministic frame analysis via the capture hook: flashes (WCAG 2.3.1), text durations, contrast, stills.
import { createRequire } from 'node:module';
import { writeFileSync, mkdirSync } from 'node:fs';
const require = createRequire(process.cwd() + '/package.json');
const { chromium } = require('playwright');
const OUT = process.argv[2];
const MODE = process.argv[3]; // flash | text
const URL_ = 'http://localhost:5352/prototypes/round2-proof/index.html';
const browser = await chromium.launch({ channel: 'chromium', headless: true });
async function open(w, h, reduced = false) {
  const context = await browser.newContext({ viewport: { width: w, height: h } });
  const page = await context.newPage();
  await page.goto(URL_ + '?capture=1' + (reduced ? '&reduced' : ''));
  await page.waitForFunction(() => window.__study);
  await page.evaluate(() => window.__study.fontsReady);
  await page.waitForTimeout(300);
  return { context, page };
}

if (MODE === 'flash') {
  const out = {};
  for (const [name, w, h, reduced] of [['desktop', 480, 300, false], ['portrait', 260, 563, false], ['reduced', 480, 300, true]]) {
    const { context, page } = await open(w, h, reduced);
    const analyser = await context.newPage();
    await analyser.setContent('<canvas></canvas>');
    const GW = 96, GH = Math.round((GW * h) / w);
    await analyser.evaluate(([GW, GH]) => {
      const cv = document.querySelector('canvas'); cv.width = GW; cv.height = GH;
      const cx = cv.getContext('2d', { willReadFrequently: true });
      const lin = Float32Array.from({ length: 256 }, (_, i) => { const c = i / 255; return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); });
      const n = GW * GH;
      const W = (window.__w = { ext: new Float32Array(n), dir: new Int8Array(n), tr: Array.from({ length: n }, () => []), red: Array.from({ length: n }, () => []), redPrev: new Int8Array(n), mean: [], first: true });
      window.__push = async (b64, t) => {
        const img = await createImageBitmap(await (await fetch('data:image/png;base64,' + b64)).blob());
        cx.drawImage(img, 0, 0, GW, GH);
        const d = cx.getImageData(0, 0, GW, GH).data;
        let sum = 0;
        for (let i = 0; i < n; i++) {
          const R = lin[d[i * 4]], G = lin[d[i * 4 + 1]], B = lin[d[i * 4 + 2]];
          const L = 0.2126 * R + 0.7152 * G + 0.0722 * B; sum += L;
          // red flash: saturated red state changes
          const isRed = R / (R + G + B + 1e-9) >= 0.8 && (R - G - B) * 320 > 20 ? 1 : 0;
          if (!W.first && isRed !== W.redPrev[i]) W.red[i].push(t);
          W.redPrev[i] = isRed;
          if (W.first) { W.ext[i] = L; continue; }
          const e = W.ext[i], dir = W.dir[i];
          if (dir >= 0 && L > e && dir === 1) W.ext[i] = L;
          else if (dir === -1 && L < e) W.ext[i] = L;
          else {
            const diff = L - W.ext[i];
            if (Math.abs(diff) >= 0.1 && Math.min(L, W.ext[i]) < 0.8) { W.dir[i] = diff > 0 ? 1 : -1; W.ext[i] = L; W.tr[i].push(t); }
            else if (dir === 0 && Math.abs(diff) >= 0.1) W.ext[i] = L;
          }
        }
        W.mean.push([+t.toFixed(4), +(sum / n).toFixed(4)]);
        W.first = false;
      };
    }, [GW, GH]);
    const FPS = 60;
    for (let i = 0; i <= 26 * FPS; i++) {
      const t = i / FPS;
      await page.evaluate((t) => new Promise((r) => { window.__study.render(t); requestAnimationFrame(() => r()); }), t);
      const b64 = (await page.screenshot()).toString('base64');
      await analyser.evaluate(([b, t]) => window.__push(b, t), [b64, t]);
    }
    const res = await analyser.evaluate(() => {
      const W = window.__w, n = W.tr.length;
      // a flash = a pair of opposing transitions; count them in every 1 s window, per cell
      const maxIn1s = (arr) => { let best = 0, at = 0, j = 0; for (let i = 0; i < arr.length; i++) { while (arr[i] - arr[j] >= 1) j++; if (i - j + 1 > best) { best = i - j + 1; at = arr[j]; } } return [best, at]; };
      let maxFlashes = 0, at = 0, over3 = 0; const hist = {};
      for (let i = 0; i < n; i++) {
        const [tr, a] = maxIn1s(W.tr[i]); const fl = Math.floor(tr / 2);
        hist[fl] = (hist[fl] || 0) + 1;
        if (fl > maxFlashes) { maxFlashes = fl; at = a; }
        if (fl > 3) over3++;
      }
      // per window: fraction of the frame with >3 flashes
      let worstArea = 0, worstAreaAt = 0;
      for (let s = 0; s <= 25.5; s += 1 / 30) {
        let c = 0; for (let i = 0; i < n; i++) { let k = 0; for (const x of W.tr[i]) if (x >= s && x < s + 1) k++; if (Math.floor(k / 2) > 3) c++; }
        if (c / n > worstArea) { worstArea = c / n; worstAreaAt = s; }
      }
      let redMax = 0; for (let i = 0; i < n; i++) redMax = Math.max(redMax, Math.floor(maxIn1s(W.red[i])[0] / 2));
      const big = []; for (let i = 1; i < W.mean.length; i++) { const d = W.mean[i][1] - W.mean[i - 1][1]; if (Math.abs(d) >= 0.05) big.push([W.mean[i][0], W.mean[i - 1][1], W.mean[i][1]]); }
      return { cells: n, maxFlashesPerSecondAnyCell: maxFlashes, atSec: +at.toFixed(3), cellsOver3Fraction: over3 / n, worstConcurrentAreaOver3: worstArea, worstAreaAt: +worstAreaAt.toFixed(2), histogramMaxFlashesPerCell: hist, redFlashesMax: redMax, meanLumaJumps: big, mean: W.mean };
    });
    out[name] = res;
    const { mean, ...brief } = res;
    console.log(name, JSON.stringify(brief));
    await context.close();
  }
  writeFileSync(`${OUT}/flash.json`, JSON.stringify(out));
}

if (MODE === 'text') {
  mkdirSync(`${OUT}/stills`, { recursive: true });
  const out = {};
  for (const [name, w, h, reduced] of [['desktop', 1440, 900, false], ['mobile', 390, 844, false], ['desktop-reduced', 1440, 900, true], ['landscape-phone', 844, 390, false]]) {
    const { context, page } = await open(w, h, reduced);
    // 1. on-screen duration of every string
    const seen = {};
    for (let i = 0; i <= 26 * 60; i++) {
      const t = i / 60;
      const texts = await page.evaluate((t) => { window.__study.render(t); return [...new Set([...document.querySelectorAll('#frame svg text')].filter((e) => !e.closest('[opacity="0"]')).map((e) => e.textContent))]; }, t);
      for (const s of texts) (seen[s] ||= []).push(t);
    }
    const dur = {};
    for (const [s, ts] of Object.entries(seen)) dur[s] = { from: +ts[0].toFixed(2), to: +(ts.at(-1) + 1 / 60).toFixed(2), sec: +(ts.length / 60).toFixed(2) };
    // 2. size, contrast and clipping of text at sample times
    const times = [1.5, 3.2, 4.5, 5.2, 5.7, 7.0, 9.0, 10.6, 11.7, 13.0, 15.0, 16.5, 17.5, 18.5, 19.5, 20.5, 22.2, 22.9, 25.5];
    const contrast = [];
    for (const t of times) {
      const items = await page.evaluate((t) => {
        window.__study.render(t);
        return [...document.querySelectorAll('#frame svg text')].map((e, i) => {
          e.dataset.i = i;
          const r = e.getBoundingClientRect();
          const m = e.getScreenCTM();
          let op = 1; for (let n = e; n && n.tagName !== 'svg'; n = n.parentElement) op *= parseFloat(n.getAttribute('opacity') ?? '1');
          return { i, s: e.textContent, px: parseFloat(e.getAttribute('font-size')) * Math.hypot(m.a, m.b), fill: e.getAttribute('fill'), op, weight: parseInt(getComputedStyle(e).fontWeight), r: [r.left, r.top, r.right, r.bottom] };
        });
      }, t);
      if ([1.5, 3.2, 7.0, 9.0, 11.7, 13.0, 15.0, 16.5, 17.5, 18.5, 22.2, 25.5].includes(t)) await page.screenshot({ path: `${OUT}/stills/${name}-${t}.png` });
      // for each text: render with it and without it, compare pixels it actually paints
      const full = (await page.screenshot()).toString('base64');
      await page.evaluate(() => document.querySelectorAll('#frame svg text').forEach((e) => (e.style.visibility = 'hidden')));
      const bare = (await page.screenshot()).toString('base64');
      const res = await page.evaluate(async ([full, bare, items]) => {
        const load = async (b) => { const img = new Image(); img.src = 'data:image/png;base64,' + b; await img.decode(); const c = document.createElement('canvas'); c.width = img.width; c.height = img.height; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(img, 0, 0); return x; };
        const A = await load(full), B = await load(bare);
        const lin = (v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
        const L = (d, k) => 0.2126 * lin(d[k]) + 0.7152 * lin(d[k + 1]) + 0.0722 * lin(d[k + 2]);
        const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
        return items.map((it) => {
          const x0 = Math.max(0, Math.floor(it.r[0])), y0 = Math.max(0, Math.floor(it.r[1])), x1 = Math.min(innerWidth, Math.ceil(it.r[2])), y1 = Math.min(innerHeight, Math.ceil(it.r[3]));
          const clipped = it.r[0] < -1 || it.r[2] > innerWidth + 1;
          if (x1 <= x0 || y1 <= y0) return { ...it, offscreen: true };
          const b = B.getImageData(x0, y0, x1 - x0, y1 - y0).data;
          // declared colour composited over the real backdrop pixels
          const f = it.fill.startsWith('#') ? hex(it.fill) : [255, 255, 255];
          const ratios = [];
          for (let k = 0; k < b.length; k += 4) {
            const m = [0, 1, 2].map((c) => f[c] * it.op + b[k + c] * (1 - it.op));
            const l1 = 0.2126 * lin(m[0]) + 0.7152 * lin(m[1]) + 0.0722 * lin(m[2]), l2 = L(b, k);
            ratios.push((Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05));
          }
          ratios.sort((p, q) => p - q);
          return { ...it, clipped, p5: +ratios[Math.floor(ratios.length * 0.05)].toFixed(2), median: +ratios[Math.floor(ratios.length / 2)].toFixed(2) };
        });
      }, [full, bare, items]);
      for (const r of res) contrast.push({ t, s: r.s, px: +r.px.toFixed(1), fill: r.fill, op: +r.op.toFixed(2), weight: r.weight, median: r.median, p5: r.p5, clipped: r.clipped, offscreen: r.offscreen, r: r.r.map(Math.round) });
    }
    out[name] = { dur, contrast };
    await context.close();
    console.log(name, 'done');
  }
  writeFileSync(`${OUT}/text.json`, JSON.stringify(out));
}
await browser.close();
