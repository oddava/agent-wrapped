import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { mkdir, readFile, readdir, writeFile } from 'node:fs/promises';
import { createWriteStream } from 'node:fs';
import { pipeline } from 'node:stream/promises';
import { Readable } from 'node:stream';
import { gzipSync, createGzip } from 'node:zlib';
import { chromium } from 'playwright';

const out = 'production/baseline';
const source = await readFile('src/cli/server.ts', 'utf8');
const csp = source.match(/'Content-Security-Policy': "([^"]+)"/)[1];
const files = new Map();
const mime = { html: 'text/html', css: 'text/css', js: 'text/javascript', woff2: 'font/woff2', svg: 'image/svg+xml', ico: 'image/x-icon', png: 'image/png' };
for (const file of await readdir('dist/demo', { recursive: true, withFileTypes: true })) {
  if (!file.isFile()) continue;
  const path = `${file.parentPath}/${file.name}`.replaceAll('\\', '/');
  files.set('/' + path.split('dist/demo/').at(-1), [mime[file.name.split('.').at(-1)] ?? 'application/octet-stream', await readFile(path)]);
}
const server = createServer((req, res) => {
  const key = new URL(req.url, 'http://localhost').pathname;
  const value = files.get(key === '/favicon.ico' && !files.has(key) ? '/favicon.svg' : key);
  res.writeHead(value ? 200 : 404, { 'Content-Type': value?.[0] ?? 'text/plain', 'Content-Security-Policy': csp, 'Cache-Control': 'no-store' });
  res.end(value?.[1]);
});
await mkdir(out, { recursive: true });
await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
const origin = `http://127.0.0.1:${server.address().port}`;
const url = `${origin}/demo.html?profile=night-owl`;
let browser;

function summary(values) {
  const sorted = [...values].sort((a, b) => a - b);
  const percentile = p => +(sorted[Math.max(0, Math.ceil(sorted.length * p) - 1)] ?? 0).toFixed(2);
  return { count: values.length, p50: percentile(.5), p95: percentile(.95), p99: percentile(.99), max: percentile(1) };
}

async function saveTrace(cdp, file, onReady) {
  const complete = new Promise(resolve => cdp.once('Tracing.tracingComplete', resolve));
  await cdp.send('Tracing.end');
  const { stream } = await complete;
  await onReady();
  async function* chunks() {
    try {
      while (true) {
        const part = await cdp.send('IO.read', { handle: stream });
        yield part.base64Encoded ? Buffer.from(part.data, 'base64') : part.data;
        if (part.eof) break;
      }
    } finally {
      await cdp.send('IO.close', { handle: stream });
    }
  }
  await pipeline(Readable.from(chunks()), createGzip(), createWriteStream(file));
}

async function begin(page, handle) {
  await page.goto(url);
  if (handle) await page.getByRole('textbox', { name: /name or handle/i }).fill(handle);
  await page.getByRole('button', { name: /Unwrap my|Unwrap anyway/ }).click();
  await page.locator('[data-slide="hook"]').waitFor();
}

async function playback(viewport) {
  const name = `${viewport.width}x${viewport.height}`;
  const context = await browser.newContext({ viewport, recordVideo: { dir: out, size: viewport }, serviceWorkers: 'block' });
  try {
    const page = await context.newPage();
    const video = page.video();
    const cdp = await context.newCDPSession(page);
    const errors = [];
    const external = [];
    const httpErrors = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('console', message => { if (message.type() === 'error') errors.push(message.text()); });
    page.on('response', response => { if (response.status() >= 400) httpErrors.push([response.status(), new URL(response.url()).pathname]); });
    await context.route('**/*', route => {
      if (new URL(route.request().url()).origin === origin) return route.continue();
      external.push(route.request().url());
      return route.abort();
    });
    await page.addInitScript(() => {
      const data = window.measurement = { frames: [], slides: [], tasks: [], shifts: [], violations: [] };
      const watch = (type, list, serialize) => new PerformanceObserver(items => list.push(...items.getEntries().map(serialize))).observe({ type, buffered: true });
      watch('longtask', data.tasks, e => ({ at: e.startTime, duration: e.duration }));
      watch('layout-shift', data.shifts, e => ({ at: e.startTime, value: e.value, recentInput: e.hadRecentInput, sources: e.sources.map(s => s.node?.className?.baseVal ?? s.node?.className ?? '') }));
      addEventListener('securitypolicyviolation', e => data.violations.push([e.effectiveDirective, e.blockedURI]));
      let previousTime = 0;
      let previousSlide;
      let story;
      function tick(time) {
        if (!story?.isConnected) story = document.querySelector('.story');
        const slide = story?.dataset.slide;
        if (slide && slide !== previousSlide) {
          data.slides.push({ id: slide, at: time });
          performance.mark(`scene:${slide}`);
          previousSlide = slide;
        }
        if (previousTime) data.frames.push([time, time - previousTime]);
        previousTime = time;
        requestAnimationFrame(tick);
      }
      requestAnimationFrame(tick);
    });
    const traceSession = await browser.newBrowserCDPSession();
    await traceSession.send('Tracing.start', { categories: 'devtools.timeline,blink.user_timing,toplevel,cc,disabled-by-default-devtools.timeline.frame', transferMode: 'ReturnAsStream' });
    const freshHeap = (await cdp.send('Runtime.getHeapUsage')).usedSize;
    await begin(page);
    const hookHeap = (await cdp.send('Runtime.getHeapUsage')).usedSize;
    await page.getByRole('button', { name: /3 AM menace/ }).click({ timeout: 20_000 });
    await page.locator('[data-slide="studio"]').waitFor({ timeout: 85_000 });
    await page.waitForTimeout(2200);
    const studioHeap = (await cdp.send('Runtime.getHeapUsage')).usedSize;
    await cdp.send('HeapProfiler.collectGarbage');
    const studioPostGcHeap = (await cdp.send('Runtime.getHeapUsage')).usedSize;
    const data = await page.evaluate(() => window.measurement);
    const transitionFrames = data.frames.filter(([time]) => data.slides.slice(1).some(s => time >= s.at - 50 && time <= s.at + 1000));
    const storyFrames = data.frames.filter(([time]) => time >= data.slides[0].at);
    const result = { viewport, browser: browser.version(), errors, external, httpErrors, freshHeap, hookHeap, studioHeap, studioPostGcHeap,
      storyFrames: summary(storyFrames.map(([, dt]) => dt)), transitionFrames: summary(transitionFrames.map(([, dt]) => dt)),
      transitionAbove20ms: transitionFrames.filter(([, dt]) => dt > 20).length,
      layoutShiftSumWithoutInput: data.shifts.filter(s => !s.recentInput).reduce((sum, s) => sum + s.value, 0), ...data };
    await page.screenshot({ path: `${out}/${name}-studio.png` });
    await saveTrace(traceSession, `${out}/${name}-chromium-trace.json.gz`, () => page.close());
    await traceSession.detach();
    await video.saveAs(`${out}/${name}-night-owl.webm`);
    await video.delete();
    assert.deepEqual(data.slides.map(s => s.id), ['hook', 'clock', 'craft', 'squad', 'session', 'era', 'scale', 'persona', 'studio']);
    await writeFile(`${out}/${name}-metrics.json`, JSON.stringify(result));
    const { frames, shifts, ...headline } = result;
    console.log(JSON.stringify(headline, null, 2));
  } finally {
    await context.close();
  }
}

async function checks() {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce', acceptDownloads: true });
  try {
    const page = await context.newPage();
    await page.addInitScript(() => {
      window.audioStarts = [];
      const nativeStart = OscillatorNode.prototype.start;
      OscillatorNode.prototype.start = function (when) {
        window.audioStarts.push({ at: performance.now(), paused: document.querySelector('.story')?.dataset.paused, when });
        return nativeStart.call(this, when);
      };
    });
    await begin(page, '@SyntheticName');
    await page.waitForTimeout(300);
    const reduced = await page.evaluate(() => ({ paused: document.querySelector('.story').dataset.paused, value: document.querySelector('.mega__num').textContent, svgAnimations: document.querySelectorAll('animate, animateTransform').length, beatAnimation: getComputedStyle(document.querySelector('.beat')).animationName }));
    await page.keyboard.press('ArrowRight');
    await page.locator('[data-slide="clock"]').waitFor();
    await page.waitForTimeout(100);
    const focus = await page.evaluate(() => document.activeElement.textContent.trim());
    await page.keyboard.press('ArrowLeft');
    await page.locator('[data-slide="hook"]').waitFor();
    await page.keyboard.press('5');
    await page.locator('[data-slide="session"]').waitFor();
    reduced.ekgAnimation = await page.locator('.ekg__line').evaluate(e => getComputedStyle(e).animationName);
    await page.keyboard.press('End');
    await page.locator('[data-slide="studio"]').waitFor();
    const handleKeepsSign = await page.getByRole('checkbox', { name: 'Add my name' }).isChecked();
    const png = page.waitForEvent('download');
    await page.getByRole('button', { name: 'Download PNG' }).click();
    const pngBytes = await readFile(await (await png).path());
    const pngSize = [pngBytes.readUInt32BE(16), pngBytes.readUInt32BE(20)];
    const svg = page.waitForEvent('download');
    await page.getByRole('button', { name: 'SVG', exact: true }).click();
    const svgText = await readFile(await (await svg).path(), 'utf8');
    await page.locator('.stage [data-slide-title]').focus();
    await page.keyboard.press('Home');
    const studioHomeIgnored = await page.locator('[data-slide="studio"]').count() === 1;
    await page.locator('.chrome__ctl button').first().focus();
    await page.keyboard.press('Home');
    await page.locator('[data-slide="hook"]').waitFor();
    await page.keyboard.press('r');
    await page.getByRole('dialog').waitFor();
    const tabBehindDialog = [];
    for (let i = 0; i < 8; i++) {
      await page.keyboard.press('Tab');
      if (!await page.evaluate(() => !!document.activeElement.closest('[role="dialog"]'))) tabBehindDialog.push(i + 1);
    }
    await page.keyboard.press('Escape');
    await page.getByRole('dialog').waitFor({ state: 'hidden' });
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await page.reload();
    await page.getByRole('button', { name: /Unwrap my/ }).click();
    await page.locator('[data-slide="hook"]').waitFor();
    await page.getByRole('button', { name: 'Sound off (S)' }).click();
    await page.getByRole('button', { name: 'Pause (P)' }).click();
    const before = await page.locator('.mega__num').textContent();
    const bar = () => page.locator('.bar__fill[data-state="active"]').evaluate(e => getComputedStyle(e).transform);
    const barBefore = await bar();
    await page.waitForTimeout(2500);
    const after = await page.locator('.mega__num').textContent();
    const barAfter = await bar();
    const audioWhilePaused = await page.evaluate(() => window.audioStarts.filter(e => e.paused === 'true'));
    await page.keyboard.press('p');
    await page.locator('[data-slide="clock"]').waitFor({ timeout: 12_000 });
    const quizOpacity = await page.locator('.quiz .beat').first().evaluate(e => getComputedStyle(e).opacity);
    await page.keyboard.press('ArrowRight');
    await page.locator('[data-slide="craft"]').waitFor();
    await page.getByRole('button', { name: 'Pause (P)' }).click();
    const smilStart = await page.locator('.craft svg').first().evaluate(e => e.getCurrentTime());
    await page.waitForTimeout(400);
    const smilEnd = await page.locator('.craft svg').first().evaluate(e => e.getCurrentTime());
    const cli = await checkCliCancel();
    const value = { reduced, keyboard: { nextBackHomeEnd: true, slideTitleFocus: focus, studioHomeIgnored, receiptEscape: true, tabBehindDialog },
      pause: { before, after, barBefore, barAfter, resumedAutoAdvance: true, quizOpacity, smilStart, smilEnd, audioWhilePaused },
      share: { demoNameCheckBoxSelected: handleKeepsSign, pngSize, svgWidth: svgText.match(/<svg[^>]* width="(\d+)"/)?.[1], svgFontEmbedding: /@font-face/.test(svgText) }, cli };
    await writeFile(`${out}/checks.json`, JSON.stringify(value, null, 2));
    console.log(value);
  } finally {
    await context.close();
  }
}

async function checkCliCancel() {
  const { startLocalServer } = await import('../../dist/cli/cli/server.js');
  const { getDemoDiscoveryPlan } = await import('../../dist/cli/analytics/demo-fixtures.js');
  const report = JSON.parse(await readFile('production/fixtures/starter.json', 'utf8'));
  const cli = await startLocalServer({ staticDir: 'dist/web', mode: 'demo', demoProfileId: 'starter', plan: getDemoDiscoveryPlan('starter'), initialDemoReport: report, onExecuteScan: async () => report });
  const context = await browser.newContext({ reducedMotion: 'reduce' });
  try {
    const page = await context.newPage();
    await page.goto(cli.launchUrl);
    await page.getByRole('button', { name: /Unwrap my/ }).click();
    await page.getByRole('button', { name: 'Cancel', exact: true }).click();
    await page.locator('.story, [role="alert"]').first().waitFor({ timeout: 7000 });
    const reportOpenedAfterCancel = await page.locator('.story').count() === 1;
    let closedNotice = false;
    if (reportOpenedAfterCancel) {
      await page.getByRole('button', { name: 'Receipt', exact: true }).click();
      await page.getByRole('button', { name: 'Shut down local server' }).click();
      await page.getByText('That’s a wrap.', { exact: true }).waitFor();
      closedNotice = true;
    }
    return { reportOpenedAfterCancel, closedNotice };
  } finally {
    await context.close();
    await cli.close();
  }
}

try {
  browser = await chromium.launch({ channel: 'chromium', headless: true });
  if (process.argv.includes('--checks')) await checks();
  else {
    const builds = {};
    for (const name of ['demo', 'web', 'cli']) {
      const dir = `dist/${name}`;
      builds[name] = {};
      for (const file of await readdir(dir, { recursive: true, withFileTypes: true })) {
        if (!file.isFile()) continue;
        const path = `${file.parentPath}/${file.name}`.replaceAll('\\', '/');
        const bytes = await readFile(path);
        builds[name][path] = { raw: bytes.length, gzip: gzipSync(bytes).length };
      }
    }
    await writeFile(`${out}/build-sizes.json`, JSON.stringify(builds, null, 2));
    for (const viewport of [{ width: 1440, height: 900 }, { width: 390, height: 844 }]) await playback(viewport);
    await checks();
  }
} finally {
  await browser?.close();
  await new Promise(resolve => server.close(resolve));
}
