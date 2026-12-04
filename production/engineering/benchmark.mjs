import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile, readdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { gzipSync } from 'node:zlib';
import { chromium } from 'playwright';
import { build } from 'vite';

const root = 'prototypes/engineering';
const out = `${root}/dist`;
const entry = `${root}/index.html`;
const csp = (await readFile('src/cli/server.ts', 'utf8')).match(/'Content-Security-Policy': "([^"]+)"/)[1];
await build({ configFile: resolve('vite.config.ts'), build: { outDir: resolve(out), manifest: true, rollupOptions: { input: resolve(entry) } } });

const mime = { html: 'text/html', js: 'text/javascript', css: 'text/css', woff2: 'font/woff2', json: 'application/json', svg: 'image/svg+xml', ico: 'image/x-icon' };
const files = new Map();
const sizes = {};
for (const file of await readdir(out, { recursive: true, withFileTypes: true })) {
  if (!file.isFile()) continue;
  const path = `${file.parentPath}/${file.name}`.replaceAll('\\', '/');
  const key = path.split(`${out}/`).at(-1);
  const bytes = await readFile(path);
  files.set(`/${key}`, bytes);
  sizes[key] = { raw: bytes.length, gzip: gzipSync(bytes).length };
}
for (const key of ['production/fixtures/night-owl.json', `${root}/worker.js`]) files.set(`/${key}`, await readFile(key));
const server = createServer((req, res) => {
  const key = new URL(req.url, 'http://localhost').pathname;
  const bytes = files.get(key);
  res.writeHead(bytes ? 200 : 404, { 'Content-Type': mime[key.split('.').at(-1)] ?? 'text/plain', 'Content-Security-Policy': csp, 'Cache-Control': 'no-store' });
  res.end(bytes);
});

const suite = [
  ['idle'], ['waapi'], ['react-waapi'], ['motion-mini'], ['motion-hybrid'], ['motion-react'], ['gsap'], ['view-single'], ['view-transition'],
  ...['canvas', 'offscreen', 'svg', 'webgl', 'ogl'].flatMap(id => [[id, 512], [id, 4096, 60], [id, 4096, 120]]),
  ['regl', 512], ['font-transform'], ['font-axis'], ['font-axis', 512, 120], ['audio'], ['controls'],
];
const requested = process.argv.slice(2);
const selected = requested.length ? suite.filter(([id]) => requested.includes(id)) : suite;
assert(selected.length > 0, 'No benchmark case selected');

await new Promise(resolveListen => server.listen(0, '127.0.0.1', resolveListen));
const origin = `http://127.0.0.1:${server.address().port}`;
let browser;
try {
  browser = await chromium.launch({ channel: 'chromium', headless: true, args: ['--enable-unsafe-swiftshader'] });
  const probes = [];
  for (const [id, count = 512, rate = 0] of selected) {
    const context = await browser.newContext({ viewport: { width: 1000, height: 820 }, serviceWorkers: 'block' });
    try {
      const page = await context.newPage();
      const cdp = await context.newCDPSession(page);
      const external = [];
      const requests = [];
      const errors = [];
      page.on('pageerror', error => errors.push(error.message));
      page.on('request', request => requests.push(new URL(request.url()).pathname));
      await context.route('**/*', route => {
        if (new URL(route.request().url()).origin === origin) return route.continue();
        external.push(route.request().url());
        return route.abort();
      });
      await page.addInitScript(() => {
        window.measureWait = new Promise(resolve => { window.measureStart = resolve; });
      });
      const response = await page.goto(`${origin}/${entry}?case=${id}&count=${count}&hz=${rate}`);
      assert.equal((await response.allHeaders())['content-security-policy'], csp);
      await cdp.send('Performance.enable');
      await page.getByRole('button', { name: 'Run benchmark' }).click();
      await page.waitForFunction(() => window.measureReady || window.benchmark, null, { timeout: 12_000 });
      const readMetrics = async () => Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map(m => [m.name, m.value]));
      const before = await readMetrics();
      await page.evaluate(() => window.measureStart());
      await page.waitForFunction(() => window.benchmark, null, { timeout: 20_000 });
      const after = await readMetrics();
      const result = await page.evaluate(() => window.benchmark);
      const durationPerFrameMs = {};
      if (result.frames?.n) {
        for (const metric of ['TaskDuration', 'ScriptDuration', 'LayoutDuration', 'RecalcStyleDuration']) durationPerFrameMs[metric] = +((after[metric] - before[metric]) * 1000 / result.frames.n).toFixed(3);
      }
      probes.push({ ...result, durationPerFrameMs, external, requests, errors });
      console.log(id, count, rate, result.error ?? { jsP95: result.js?.p95, frameP95: result.frames?.p95, taskMean: durationPerFrameMs.TaskDuration, blocked: result.violations.length });
    } finally {
      await context.close();
    }
  }
  const data = { chromium: browser.version(), csp, sizes, manifest: JSON.parse(files.get('/.vite/manifest.json')), probes };
  await writeFile(`production/engineering/${requested.length ? 'benchmark-recheck' : 'benchmark-results'}.json`, JSON.stringify(data, null, 2));
  if (requested.length === 0) {
    assert(probes.every(probe => probe.external.length === 0 && probe.errors.length === 0));
    const controls = probes.find(probe => probe.id === 'controls');
    assert.deepEqual([controls.attr, controls.property, controls.evalBlocked, controls.workerBlocked, controls.mediaBlocked], ['1', '0.4', true, true, true]);
    assert.deepEqual(controls.violations.map(v => v.directive).sort(), ['media-src', 'script-src', 'style-src-attr', 'worker-src']);
    const audio = probes.find(probe => probe.id === 'audio');
    assert(audio.ended && audio.pausedAdvance === 0 && audio.resumedAdvance > 0);
    assert(probes.find(probe => probe.id === 'regl')?.violations.some(v => v.url === 'eval'));
    for (const probe of probes.filter(probe => !['controls', 'regl'].includes(probe.id))) {
      assert(!probe.error && probe.violations.length === 0, `${probe.id}: ${probe.error ?? 'unexpected CSP violation'}`);
      if (probe.initialTransform) assert.notEqual(probe.initialTransform, probe.finalTransform, `${probe.id}: transform did not move`);
    }
  }
} finally {
  await browser?.close();
  await new Promise(resolveClose => server.close(resolveClose));
}
