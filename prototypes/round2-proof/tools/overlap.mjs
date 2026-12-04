// Automated text-box overlap check (V4-BRIEF §8 / Measure).
// node overlap.mjs [--portrait] [--w 390 --h 844] [--base prototypes/round2-proof/] [--step 0.0333] [--out file.json]
// Renders frames through window.__study, collects every visible SVG <text> box (getBoundingClientRect, glyph extent
// approximated by the line box), merges each misregistration plate with its key text (same string, offset < 8% of size),
// and reports (a) pairs of different text items whose boxes intersect, (b) text running outside the frame.
import { chromium } from 'playwright';
import { writeFileSync } from 'node:fs';
const ai = (k, d) => { const i = process.argv.indexOf('--' + k); return i >= 0 ? process.argv[i + 1] : d; };
const portrait = process.argv.includes('--portrait');
const W = +ai('w', portrait ? 390 : 1440), H = +ai('h', portrait ? 844 : 900);
const BASE = ai('base', 'prototypes/round2-proof/');
const step = +ai('step', 1 / 30);
const browser = await chromium.launch({ channel: 'chromium', headless: true });
const page = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
await page.route('**/@vite/client', (r) => r.fulfill({ contentType: 'application/javascript', body: '' }));
await page.goto(`http://localhost:5331/${BASE}index.html?capture=1${ai('query', '') ? '&' + ai('query', '') : ''}`);
await page.waitForFunction(() => window.__study, null, { timeout: 30000 });
await page.evaluate(() => window.__study.fontsReady);
const res = await page.evaluate(async ({ step }) => {
  const frame = document.getElementById('frame').getBoundingClientRect();
  const fr = { l: Math.max(0, frame.left), t: Math.max(0, frame.top), r: Math.min(innerWidth, frame.right), b: Math.min(innerHeight, frame.bottom) };
  const vis = (el) => { let o = 1; for (let n = el; n && n.tagName !== 'svg'; n = n.parentElement) { const a = n.getAttribute('opacity'); if (a != null) o *= +a; const cs = getComputedStyle(n); if (cs.display === 'none' || cs.visibility === 'hidden') return 0; o *= +cs.opacity; } return o; };
  const overlaps = [], clipped = [];
  let frames = 0, maxTexts = 0;
  for (let t = 0; t < 28; t += step) {
    window.__study.render(t); frames++;
    const raw = [...document.querySelectorAll('#frame svg text')].filter((el) => !el.closest('svg.measure') && !el.closest('[clip-path]') && el.textContent.trim() && vis(el) > 0.05);
    const items = raw.map((el) => { const r = el.getBoundingClientRect(); const fs = r.height; // line box ~ font size × scale
      // shrink the line box to the cap/x-height band so ascender/descender air doesn't count as overlap
      return { s: el.getAttribute('data-ov') || el.textContent.trim(), grp: el.getAttribute('data-ov'), l: r.left, r: r.right, t: r.top + r.height * 0.18, b: r.bottom - r.height * 0.2, fs, fill: el.getAttribute('fill') }; })
      .filter((b) => b.r - b.l > 1 && b.b - b.t > 1);
    // merge plates: same string, nearly the same box
    const keep = [];
    for (const b of items) { const twin = keep.find((k) => k.s === b.s && (b.grp || (Math.abs(k.l - b.l) < 0.3 * k.fs + 2 && Math.abs(k.t - b.t) < 0.3 * k.fs + 2))); if (twin) { twin.l = Math.min(twin.l, b.l); twin.r = Math.max(twin.r, b.r); twin.t = Math.min(twin.t, b.t); twin.b = Math.max(twin.b, b.b); } else keep.push({ ...b }); }
    maxTexts = Math.max(maxTexts, keep.length);
    for (let i = 0; i < keep.length; i++) {
      const a = keep[i];
      if (a.l < fr.l - 1 || a.r > fr.r + 1 || a.t < fr.t - 1 || a.b > fr.b + 1) clipped.push({ t: +t.toFixed(3), s: a.s, box: [a.l, a.t, a.r, a.b].map((v) => Math.round(v)) });
      for (let j = i + 1; j < keep.length; j++) {
        const b = keep[j];
        const ix = Math.min(a.r, b.r) - Math.max(a.l, b.l), iy = Math.min(a.b, b.b) - Math.max(a.t, b.t);
        if (ix > 1 && iy > 1) overlaps.push({ t: +t.toFixed(3), a: a.s, b: b.s, px: Math.round(ix * iy) });
      }
    }
  }
  return { frames, maxTexts, overlaps, clipped, frame: fr };
}, { step });
await browser.close();
const group = (list, key) => { const m = new Map(); for (const o of list) { const k = key(o); const g = m.get(k) || { ...o, from: o.t, to: o.t, n: 0 }; g.to = o.t; g.n++; m.set(k, g); } return [...m.values()]; };
const summary = {
  layout: `${W}x${H}`, base: BASE, frames: res.frames, maxTexts: res.maxTexts,
  overlapFrames: new Set(res.overlaps.map((o) => o.t)).size, clippedFrames: new Set(res.clipped.map((o) => o.t)).size,
  overlaps: group(res.overlaps, (o) => o.a + ' × ' + o.b).map((g) => ({ pair: `${g.a} × ${g.b}`, from: g.from, to: g.to, frames: g.n })),
  clipped: group(res.clipped, (o) => o.s).map((g) => ({ text: g.s, from: g.from, to: g.to, frames: g.n, box: g.box })),
};
const out = ai('out', null);
if (out) writeFileSync(out, JSON.stringify(summary, null, 1));
console.log(JSON.stringify(summary, null, 1));
