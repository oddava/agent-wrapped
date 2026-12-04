import { createRequire } from 'node:module';
import { writeFileSync } from 'node:fs';
const require = createRequire(process.cwd() + '/package.json');
const { chromium } = require('playwright');
const os = require('node:os'); const cpu = () => os.cpus().reduce((a, c) => { const t = c.times; a.i += t.idle; a.t += t.idle + t.user + t.sys + t.irq; return a; }, { i: 0, t: 0 });
const browser = await chromium.launch({ channel: 'chromium', headless: true });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
await page.goto('http://localhost:5352/prototypes/round2-proof/index.html?capture=1');
await page.waitForFunction(() => window.__study); await page.evaluate(() => window.__study.fontsReady); await page.waitForTimeout(500);
const c0 = cpu();
const out = await page.evaluate(async () => {
  const { frameAt, measure } = await import('/prototypes/round2-proof/scene.js');
  const L = { W: 1920, H: 1080, P: false };
  const M = { reduced: false, ready: true, yearSize: (L) => ((L.W - 80) / measure('2026', 'ax', 100, -0.04)) * 100 };
  const cam = document.querySelector('#frame svg > g');
  const med = (a, p) => { const s = [...a].sort((x, y) => x - y); return +s[Math.ceil(p * s.length) - 1].toFixed(2); };
  const rows = [];
  for (const [name, a, b] of [['A opening', 0, 8], ['B guess', 8, 12], ['C reveal', 12, 18], ['D night', 18, 26]]) {
    const gen = [], parse = [], lay = [], total = []; let identical = 0, n = 0, prev = '', nodes = 0, bytes = 0;
    for (let t = a; t < b; t += 1 / 60) {
      const t0 = performance.now(); const f = frameAt(t, L, M); const t1 = performance.now();
      const key = f.s + f.ground + JSON.stringify(f.cam) + f.flash + f.grainSeed;
      if (key === prev) identical++; prev = key;
      const t2 = performance.now(); cam.innerHTML = f.s; const t3 = performance.now();
      cam.getBBox(); const t4 = performance.now();
      gen.push(t1 - t0); parse.push(t3 - t2); lay.push(t4 - t3); total.push(t1 - t0 + t4 - t2); n++;
      nodes = Math.max(nodes, cam.getElementsByTagName('*').length); bytes = Math.max(bytes, f.s.length);
    }
    rows.push({ name, frames: n, identicalToPrevious: identical, identicalPct: Math.round(100 * identical / n), maxNodes: nodes, maxKB: Math.round(bytes / 1024), genP50: med(gen, .5), genP95: med(gen, .95), innerHTMLp50: med(parse, .5), innerHTMLp95: med(parse, .95), styleLayoutP50: med(lay, .5), styleLayoutP95: med(lay, .95), totalP95: med(total, .95) });
  }
  return rows;
});
const c1 = cpu();
console.log('hostCpuBusy', Math.round(100 * (1 - (c1.i - c0.i) / (c1.t - c0.t))));
console.table(out);
writeFileSync('out/bench.json', JSON.stringify(out));
await browser.close();
