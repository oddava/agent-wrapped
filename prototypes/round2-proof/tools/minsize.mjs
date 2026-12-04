// Smallest rendered text size (CSS px) per layout over the whole film: font-size × the element's screen scale.
// node minsize.mjs [--portrait] [--base prototypes/round2-proof/]
import { chromium } from 'playwright';
const ai = (k, d) => { const i = process.argv.indexOf('--' + k); return i >= 0 ? process.argv[i + 1] : d; };
const portrait = process.argv.includes('--portrait');
const [W, H] = portrait ? [390, 844] : [1440, 900];
const b = await chromium.launch({ channel: 'chromium', headless: true });
const p = await b.newPage({ viewport: { width: W, height: H } });
await p.route('**/@vite/client', (r) => r.fulfill({ contentType: 'application/javascript', body: '' }));
await p.goto(`http://localhost:5331/${ai('base', 'prototypes/round2-proof/')}index.html?capture=1`);
await p.waitForFunction(() => window.__study);
await p.evaluate(() => window.__study.fontsReady);
const r = await p.evaluate(() => {
  const m = new Map();
  for (let t = 0; t < 28; t += 1 / 15) {
    window.__study.render(t);
    for (const el of document.querySelectorAll('#frame svg text')) {
      if (el.closest('svg.measure') || !el.textContent.trim()) continue;
      let o = 1; for (let n = el; n && n.tagName !== 'svg'; n = n.parentElement) { const a = n.getAttribute('opacity'); if (a != null) o *= +a; }
      if (o < 0.3) continue;
      const ctm = el.getScreenCTM(); const k = Math.sqrt(Math.abs(ctm.a * ctm.d - ctm.b * ctm.c));
      const px = +el.getAttribute('font-size') * k;
      const key = el.textContent.trim().slice(0, 40);
      if (!m.has(key)) m.set(key, []); m.get(key).push(px);
    }
  }
  // the size a text sits at for most of its time on screen (median), so entrances, exits and squeezes don't count
  return [...m.entries()].map(([k, a]) => { a.sort((x, y) => x - y); return [k, +a[Math.floor(a.length / 2)].toFixed(1)]; }).sort((a, b) => a[1] - b[1]).slice(0, 8);
});
console.log(`${W}x${H}`, JSON.stringify(r));
await b.close();
