// Real-time playback measurement. node perf.mjs <outdir> <runId...>
import { createRequire } from 'node:module';
import { writeFileSync } from 'node:fs';
const require = createRequire(process.cwd() + '/package.json');
const { chromium } = require('playwright');
const OUT = process.argv[2];
const URL_ = process.env.BASE || 'http://localhost:5331/prototypes/round2-proof/index.html';
const RUNS = {
  d1: { w: 1440, h: 900, dpr: 1, cpu: 1 },
  d4: { w: 1440, h: 900, dpr: 1, cpu: 4 },
  m1: { w: 390, h: 844, dpr: 3, cpu: 1, mobile: true },
  m4: { w: 390, h: 844, dpr: 3, cpu: 4, mobile: true },
  r1: { w: 1440, h: 900, dpr: 1, cpu: 1, reduced: true },
};
const pct = (a, p) => { if (!a.length) return null; const s = [...a].sort((x, y) => x - y); return +s[Math.min(s.length - 1, Math.ceil(p * s.length) - 1)].toFixed(2); };
const st = (a) => ({ n: a.length, p50: pct(a, .5), p95: pct(a, .95), p99: pct(a, .99), max: pct(a, 1) });
const SEG = [['A opening', 0, 8], ['B guess', 8, 12], ['C reveal', 12, 18], ['D night', 18, 26]];

for (const id of process.argv.slice(3)) {
  const c = RUNS[id];
  const L = (m) => console.log(id, (performance.now() / 1000).toFixed(1), m);
  const browser = await chromium.launch({ channel: 'chromium', headless: false, args: ['--autoplay-policy=no-user-gesture-required', '--enable-precise-memory-info', '--disable-features=CalculateNativeWinOcclusion', '--disable-backgrounding-occluded-windows', '--disable-renderer-backgrounding', '--disable-background-timer-throttling'] });
  const context = await browser.newContext({ viewport: { width: c.w, height: c.h }, deviceScaleFactor: c.dpr, isMobile: !!c.mobile, hasTouch: !!c.mobile, reducedMotion: c.reduced ? 'reduce' : 'no-preference' });
  const page = await context.newPage();
  const errors = [], reqs = [];
  page.on('response', (r) => { if (r.status() >= 400) errors.push(r.status() + ' ' + r.url()); });
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') errors.push(m.text()); });
  page.on('requestfinished', async (r) => { try { const s = await r.sizes(); reqs.push({ url: r.url().replace('http://localhost:5331', ''), bytes: s.responseBodySize }); } catch {} });
  await page.addInitScript(() => {
    const P = (window.__p = { frames: [], long: [], loaf: [], mem: [], on: false, last: null });
    const raf = window.requestAnimationFrame.bind(window);
    window.requestAnimationFrame = (cb) => raf((ts) => {
      if (cb.name !== 'loop') return cb(ts);
      const a = performance.now(); cb(ts); const b = performance.now();
      const hud = document.querySelector('.hud');
      const m = hud && hud.textContent.match(/· ([\d.]+) s ·/);
      P.frames.push({ ts, js: b - a, t: m ? +m[1] : (window.__t ?? null), gap: P.last == null ? null : ts - P.last });
      P.last = ts;
    });
    new PerformanceObserver((l) => l.getEntries().forEach((e) => P.long.push({ start: e.startTime, d: e.duration }))).observe({ type: 'longtask', buffered: true });
    try { new PerformanceObserver((l) => l.getEntries().forEach((e) => P.loaf.push({ start: e.startTime, d: e.duration, blocking: e.blockingDuration }))).observe({ type: 'long-animation-frame', buffered: true }); } catch {}
    const AC = window.AudioContext;
    window.AudioContext = class extends AC { constructor(o) { super(o); window.__ac = this; } };
  });
  const cdp = await context.newCDPSession(page);
  await cdp.send('Performance.enable');
  await page.goto(URL_ + (c.reduced ? '?reduced' : ''), { waitUntil: 'load' });
  await page.waitForSelector('.start');
  await page.waitForFunction(() => document.querySelector('#frame svg')?.getAttribute('viewBox'));
  const gpu = await page.evaluate(() => { const g = document.createElement('canvas').getContext('webgl'); const e = g?.getExtension('WEBGL_debug_renderer_info'); return e ? g.getParameter(e.UNMASKED_RENDERER_WEBGL) : 'n/a'; });
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: c.cpu });
  // trace the whole playback
  const events = [];
  cdp.on('Tracing.dataCollected', (d) => { for (const v of d.value) events.push(v); });
  if (!process.env.NOTRACE) await cdp.send('Tracing.start', { transferMode: 'ReportEvents', traceConfig: { includedCategories: ['devtools.timeline', 'disabled-by-default-devtools.timeline', 'disabled-by-default-devtools.timeline.frame', 'toplevel', 'blink.user_timing'] } });
  const metric = async () => Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map((m) => [m.name, m.value]));
  await cdp.send('HeapProfiler.collectGarbage');
  const heapStart = (await cdp.send('Runtime.getHeapUsage')).usedSize;
  const before = await metric();
  if (process.env.NOGRAIN) await page.addStyleTag({ content: '.grain{display:none}' });
  const os = require('node:os'); const cpuNow = () => os.cpus().reduce((a, c) => { const t = c.times; a.i += t.idle; a.t += t.idle + t.user + t.sys + t.irq; return a; }, { i: 0, t: 0 }); const c0 = cpuNow();
  const clickAt = await page.evaluate(() => performance.now());
  L('click'); await page.click(process.env.START || '.start');
  const samples = [];
  for (let i = 0; i < 56; i++) {
    await page.waitForTimeout(500);
    const s = await page.evaluate(() => {
      const last = window.__p.frames.at(-1);
      return { t: last?.t, heap: performance.memory.usedJSHeapSize, elements: document.getElementsByTagName('*').length, svg: document.querySelectorAll('#frame svg *').length, markup: document.querySelector('#frame svg > g').innerHTML.length, ac: window.__ac ? { state: window.__ac.state, base: window.__ac.baseLatency, out: window.__ac.outputLatency } : null };
    });
    samples.push(s);
    if (s.t != null && s.t >= 25.98) break;
  }
  await page.waitForTimeout(500);
  const after = await metric();
  L('end trace'); if (!process.env.NOTRACE) { const done = new Promise((r) => cdp.once('Tracing.tracingComplete', r));
  await cdp.send('Tracing.end'); await done; }
  L('collect'); const raw = await page.evaluate(() => window.__p);
  const domc = await cdp.send('Memory.getDOMCounters');
  await cdp.send('HeapProfiler.collectGarbage');
  L('aggregate'); const heapEnd = (await cdp.send('Runtime.getHeapUsage')).usedSize;

  // trace aggregation on the renderer main thread
  const mains = events.filter((e) => e.name === 'thread_name' && e.args?.name === 'CrRendererMain');
  const counts = new Map();
  for (const e of events) if (e.name === 'FunctionCall') counts.set(`${e.pid}:${e.tid}`, (counts.get(`${e.pid}:${e.tid}`) || 0) + 1);
  const key = [...counts].sort((a, b) => b[1] - a[1])[0]?.[0];
  const main = events.filter((e) => `${e.pid}:${e.tid}` === key && e.ph === 'X');
  const names = ['FunctionCall', 'ParseHTML', 'UpdateLayoutTree', 'Layout', 'PrePaint', 'Paint', 'Layerize', 'Commit', 'RasterTask', 'ImageDecodeTask', 'MinorGC', 'MajorGC'];
  const breakdown = {};
  for (const n of names) {
    const arr = (n === 'RasterTask' || n === 'ImageDecodeTask' ? events.filter((e) => e.ph === 'X') : main).filter((e) => e.name === n).map((e) => e.dur / 1000);
    breakdown[n] = { count: arr.length, totalMs: +arr.reduce((a, b) => a + b, 0).toFixed(0), p95: pct(arr, .95), max: pct(arr, 1) };
  }
  const runTasks = main.filter((e) => e.name === "RunTask").map((e) => e.dur / 1000);
  // main-thread work per animation frame: RunTask durations that contain a rAF FireAnimationFrame
  const faf = main.filter((e) => e.name === 'FireAnimationFrame');
  const tasks = main.filter((e) => (e.name === "RunTask") && e.dur > 200).sort((a, b) => a.ts - b.ts);
  const frameCpu = tasks.filter((t) => t.tdur != null && faf.some((f) => f.ts >= t.ts && f.ts < t.ts + t.dur)).map((t) => t.tdur / 1000);
  const frameTasks = tasks.filter((t) => faf.some((f) => f.ts >= t.ts && f.ts < t.ts + t.dur)).map((t) => t.dur / 1000);
  const threadNames = new Map(events.filter((e) => e.name === 'thread_name').map((e) => [`${e.pid}:${e.tid}`, e.args.name]));
  const busy = {};
  for (const e of events) if (e.ph === 'X' && (e.name === "RunTask")) { const n = threadNames.get(`${e.pid}:${e.tid}`) || '?'; busy[n] = (busy[n] || 0) + e.dur / 1000; }
  for (const k of Object.keys(busy)) busy[k] = Math.round(busy[k]);

  const play = raw.frames.filter((f) => f.t != null && f.gap != null);
  const period = pct(play.map((f) => f.gap), .1);
  const wall = play.length ? (play.at(-1).ts - play[0].ts) / 1000 : 0;
  const longDuring = raw.long.filter((l) => l.start >= clickAt);
  const c1 = cpuNow();
  const out = {
    hostCpuBusyPct: Math.round(100 * (1 - (c1.i - c0.i) / (c1.t - c0.t))), occluded1HzFrames: play.filter((f) => f.gap > 900 && f.gap < 1100).length,
    id, config: c, gpu, period, errors,
    all: { frames: play.length, wallSec: +wall.toFixed(2), fps: +(play.length / wall).toFixed(1), gap: st(play.map((f) => f.gap)), js: st(play.map((f) => f.js)), frameTask: st(frameTasks), frameCpu: st(frameCpu), over17: play.filter((f) => f.gap > 17.5).length, over25: play.filter((f) => f.gap > 25).length, over50: play.filter((f) => f.gap > 50).length },
    segments: SEG.map(([n, a, b]) => { const g = play.filter((f) => f.t >= a && f.t < b); return { n, frames: g.length, fps: +(g.length / (b - a)).toFixed(1), gap: st(g.map((f) => f.gap)), js: st(g.map((f) => f.js)) }; }),
    worst: [...play].sort((a, b) => b.gap - a.gap).slice(0, 12).map((f) => ({ t: f.t, gap: +f.gap.toFixed(1), js: +f.js.toFixed(1) })),
    long: { count: longDuring.length, max: Math.max(0, ...longDuring.map((l) => l.d)), list: longDuring.map((l) => ({ atSec: +((l.start - clickAt) / 1000).toFixed(2), ms: Math.round(l.d) })).slice(0, 40), beforeStart: raw.long.filter((l) => l.start < clickAt).map((l) => Math.round(l.d)) },
    loaf: { count: raw.loaf.filter((l) => l.start >= clickAt).length },
    heap: { startAfterGcMB: +(heapStart / 1e6).toFixed(2), peakMB: +(Math.max(...samples.map((s) => s.heap)) / 1e6).toFixed(2), endAfterGcMB: +(heapEnd / 1e6).toFixed(2) },
    dom: { elementsMin: Math.min(...samples.map((s) => s.elements)), elementsMax: Math.max(...samples.map((s) => s.elements)), series: samples.map((s) => [s.t, s.elements, Math.round(s.markup / 1024)]), counters: domc },
    audio: samples.at(-1).ac,
    cdpDeltas: Object.fromEntries(['ScriptDuration', 'LayoutDuration', 'RecalcStyleDuration', 'TaskDuration'].map((k) => [k, +(after[k] - before[k]).toFixed(2)])),
    breakdown, threadBusyMs: busy,
    requests: reqs.filter((r) => !r.url.includes('node_modules')),
  };
  writeFileSync(`${OUT}/perf-${id}${process.env.NOTRACE ? '-notrace' : ''}${process.env.NOGRAIN ? '-nograin' : ''}${process.env.REP || ''}.json`, JSON.stringify(out, null, 1));
  const { requests, dom, ...brief } = out;
  console.log(JSON.stringify({ ...brief, dom: { min: dom.elementsMin, max: dom.elementsMax, series: dom.series.filter((_, i) => i % 4 === 0), counters: dom.counters } }));
  await browser.close();
}
