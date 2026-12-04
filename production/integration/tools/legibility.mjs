// Ported from prototypes/round2-stories/tools for the built app (src/web film): --url <served dist/demo> --profile <fixture>.
// Overlap + clipping + minimum text size for every slide (entrance and held state) and every quiz state.
// Same rules as prototypes/round2-proof/tools/overlap.mjs + minsize.mjs (plates merged with their key text, the
// hanko is one mark, glyph boxes trimmed to the cap band, sizes = font-size × screen scale, median over time on screen).
// node tools/legibility.mjs [--portrait] [--query x] [--out file.json]
import { chromium } from 'playwright';
const BASE = (process.argv.includes('--url') ? process.argv[process.argv.indexOf('--url') + 1] : process.env.FILM_URL || 'http://127.0.0.1:5370').replace(/\/$/, '');
const PROFILE = process.argv.includes('--profile') ? process.argv[process.argv.indexOf('--profile') + 1] : 'night-owl';

import { writeFileSync } from 'node:fs';
const ai = (k, d) => { const i = process.argv.indexOf('--' + k); return i >= 0 ? process.argv[i + 1] : d; };
const portrait = process.argv.includes('--portrait');
const [W, H] = portrait ? [390, 844] : [1440, 900];
const b = await chromium.launch({ channel: 'chromium', headless: true });
const p = await b.newPage({ viewport: { width: W, height: H } });
await p.goto(`${BASE}/demo.html?profile=${PROFILE}&capture=1${ai('query', '') ? '&' + ai('query', '') : ''}`);
await p.waitForFunction(() => window.__stories, null, { timeout: 30000 });
await p.evaluate(() => window.__stories.fontsReady);
const res = await p.evaluate(async () => {
  const S = window.__stories;
  const frame = document.getElementById('frame').getBoundingClientRect();
  const stageR = document.getElementById('stage').getBoundingClientRect();
  const fr = { l: Math.max(0, frame.left), t: Math.max(stageR.top, frame.top), r: Math.min(innerWidth, frame.right), b: Math.min(innerHeight, frame.bottom) };
  const vis = (el) => { let o = 1; for (let n = el; n && n.tagName !== 'svg'; n = n.parentElement) { const a = n.getAttribute('opacity'); if (a != null) o *= +a; } return o; };
  const out = { overlaps: [], clipped: [], sizes: {}, heldSizes: {}, frames: 0, heldFrames: 0 };
  for (const id of S.ids()) {
    const inf = S.info(id);
    const st0 = inf.settle;
    const states = inf.wait ? [['wait', null, st0 + 5],
      ['low1', { picks: [{ i: 0, at: st0 + 1 }], reaction: { kind: 'low1', at: st0 + 1 } }, st0 + 6],
      ['low1b', { picks: [{ i: 1, at: st0 + 1 }], reaction: { kind: 'low1', at: st0 + 1 } }, st0 + 6],
      ['low2', { picks: [{ i: 0, at: st0 + 1 }, { i: 1, at: st0 + 2 }], reaction: { kind: 'low2', at: st0 + 2 } }, st0 + 7],
      ['high', { picks: [{ i: 2, at: st0 + 1 }], reaction: { kind: 'high', at: st0 + 1 } }, st0 + 6],
      ['skip', { picks: [], reaction: { kind: 'skip', at: st0 + 1 } }, st0 + 6]] : [['', null, st0 + inf.hold]];
    for (const [nm, qz, end] of states) {
      for (let t = -0.15; t < end; t += 1 / 15) {
        S.render(id, t, qz); out.frames++;
        const held = t >= st0 && (!qz || t >= qz.reaction.at + 0.33 + 0.3);
        if (held) out.heldFrames++;
        const raw = [...document.querySelectorAll('#frame svg text')].filter((el) => !el.closest('svg.measure') && !el.closest('[clip-path]') && el.textContent.trim() && vis(el) > 0.05);
        const items = raw.map((el) => { const r = el.getBoundingClientRect(); const ctm = el.getScreenCTM(); const px = +el.getAttribute('font-size') * Math.sqrt(Math.abs(ctm.a * ctm.d - ctm.b * ctm.c));
          return { s: el.getAttribute('data-ov') || el.textContent.trim(), grp: el.getAttribute('data-ov'), l: r.left, r: r.right, t: r.top + r.height * 0.18, b: r.bottom - r.height * 0.2, fs: r.height, px, o: vis(el) }; })
          .filter((x) => x.r - x.l > 1 && x.b - x.t > 1);
        for (const it of items) { if (it.o < 0.3) continue; const k = `${id}: ${it.s.slice(0, 40)}`; (out.sizes[k] ||= []).push(it.px); if (held) (out.heldSizes[k] ||= []).push(it.px); }
        const keep = [];
        for (const x of items) { const twin = keep.find((k) => k.s === x.s && (x.grp || (Math.abs(k.l - x.l) < 0.3 * k.fs + 2 && Math.abs(k.t - x.t) < 0.3 * k.fs + 2))); if (twin) { twin.l = Math.min(twin.l, x.l); twin.r = Math.max(twin.r, x.r); twin.t = Math.min(twin.t, x.t); twin.b = Math.max(twin.b, x.b); } else keep.push({ ...x }); }
        for (let i = 0; i < keep.length; i++) {
          const a = keep[i];
          if (a.l < fr.l - 1 || a.r > fr.r + 1 || a.t < fr.t - 1 || a.b > fr.b + 1) out.clipped.push({ id, st: nm, t: +t.toFixed(2), held, s: a.s, box: [a.l, a.t, a.r, a.b].map(Math.round) });
          for (let j = i + 1; j < keep.length; j++) { const c = keep[j]; const ix = Math.min(a.r, c.r) - Math.max(a.l, c.l), iy = Math.min(a.b, c.b) - Math.max(a.t, c.t); if (ix > 1 && iy > 1) out.overlaps.push({ id, st: nm, t: +t.toFixed(2), held, a: a.s, b: c.s }); }
        }
      }
    }
  }
  const med = (o) => Object.entries(o).map(([k, a]) => { a.sort((x, y) => x - y); return [k, +a[Math.floor(a.length / 2)].toFixed(1)]; }).sort((a, b) => a[1] - b[1]);
  return { frames: out.frames, heldFrames: out.heldFrames, overlaps: out.overlaps, clipped: out.clipped, minSizes: med(out.sizes).slice(0, 6), minHeldSizes: med(out.heldSizes).slice(0, 6) };
});
await b.close();
const group = (list, key) => { const m = new Map(); for (const o of list) { const k = key(o); const g = m.get(k) || { ...o, from: o.t, to: o.t, n: 0 }; g.to = o.t; g.n++; m.set(k, g); } return [...m.values()]; };
const summary = {
  layout: `${W}x${H}`, query: ai('query', ''), frames: res.frames, heldFrames: res.heldFrames,
  overlapFrames: res.overlaps.length, heldOverlapFrames: res.overlaps.filter((o) => o.held).length,
  clippedFrames: res.clipped.length, heldClippedFrames: res.clipped.filter((o) => o.held).length,
  overlaps: group(res.overlaps, (o) => `${o.id}/${o.st}: ${o.a} × ${o.b}`).map((g) => ({ pair: `${g.id}/${g.st}: ${g.a} × ${g.b}`, from: g.from, to: g.to, frames: g.n, held: g.held })),
  clipped: group(res.clipped, (o) => `${o.id}/${o.st}: ${o.s}`).map((g) => ({ text: `${g.id}/${g.st}: ${g.s}`, from: g.from, to: g.to, frames: g.n, held: g.held, box: g.box })),
  smallestText: res.minSizes, smallestHeldText: res.minHeldSizes,
};
if (ai('out', null)) writeFileSync(ai('out', null), JSON.stringify(summary, null, 1));
console.log(JSON.stringify(summary, null, 1));
