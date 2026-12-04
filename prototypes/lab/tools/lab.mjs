// Coauthored technique lab harness. Run from the repo root.
//   node prototypes/lab/tools/lab.mjs build                 vite production build of every lab page
//   node prototypes/lab/tools/lab.mjs measure [ids...]      CSP-served real-time run: frame p95, JS p95, violations, requests
//   node prototypes/lab/tools/lab.mjs probe [ids...]        library CSP probes under prototypes/lab/probes
//   node prototypes/lab/tools/lab.mjs capture [ids...] [--fps=60] [--dev=http://localhost:5321]
//   node prototypes/lab/tools/lab.mjs sheet                 contact sheet from the captured videos
//   node prototypes/lab/tools/lab.mjs sizes                 gzip sizes per page from the build manifest
import { createServer } from 'node:http';
import { readFile, readdir, writeFile, mkdir, rm, stat } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { resolve, join } from 'node:path';
import { gzipSync } from 'node:zlib';
import { spawn } from 'node:child_process';
import { pathToFileURL } from 'node:url';
import { chromium } from 'playwright';

const LAB = 'prototypes/lab';
const DIST = `${LAB}/${process.argv.find(a => a.startsWith('--dist='))?.slice(7) ?? 'dist'}`;
const OUT = 'production/round2/lab';
const VIDEOS = `${OUT}/videos`;
const RESULTS = `${OUT}/results.json`;
const [cmd = 'help', ...rest] = process.argv.slice(2);
const flags = Object.fromEntries(rest.filter(a => a.startsWith('--')).map(a => { const [k, v = true] = a.slice(2).split('='); return [k, v]; }));
const only = rest.filter(a => !a.startsWith('--'));

const csp = (await readFile('src/cli/server.ts', 'utf8')).match(/'Content-Security-Policy': "([^"]+)"/)[1];

async function experiments() {
  const dirs = (await readdir(LAB, { withFileTypes: true })).filter(d => d.isDirectory() && /^\d\d-/.test(d.name)).map(d => d.name).sort();
  return only.length ? dirs.filter(d => only.some(o => d.startsWith(o) || d === o)) : dirs;
}
async function probes() {
  if (!existsSync(`${LAB}/probes`)) return [];
  const dirs = (await readdir(`${LAB}/probes`, { withFileTypes: true })).filter(d => d.isDirectory()).map(d => d.name).sort();
  return only.length ? dirs.filter(d => only.includes(d)) : dirs;
}

async function loadResults() { try { return JSON.parse(await readFile(RESULTS, 'utf8')); } catch { return { csp, experiments: {}, probes: {} }; } }
async function saveResults(r) { await mkdir(OUT, { recursive: true }); await writeFile(RESULTS, JSON.stringify(r, null, 2)); }

// ---------------------------------------------------------------- build
async function build() {
  const { build } = await import('vite');
  const input = flags.isolate ? { [flags.isolate]: resolve(`${LAB}/probes/${flags.isolate}/index.html`) } : { index: resolve(`${LAB}/index.html`) };
  if (!flags.isolate) {
    for (const d of await experiments()) input[d] = resolve(`${LAB}/${d}/index.html`);
    for (const p of await probes()) input[`probe-${p}`] = resolve(`${LAB}/probes/${p}/index.html`);
  }
  await rm(DIST, { recursive: true, force: true });
  await build({
    configFile: resolve('vite.config.ts'),
    logLevel: 'warn',
    build: {
      outDir: resolve(DIST), emptyOutDir: true, manifest: true, chunkSizeWarningLimit: 4000,
      rollupOptions: {
        input,
        output: {
          chunkFileNames: 'assets/[name]-[hash].js',
          manualChunks: flags.isolate ? undefined : function (id) {
            if (/unsafe-eval/.test(id)) return 'lib-pixi-unsafe-eval-shim';
            const m = id.replaceAll('\\', '/').match(/node_modules\/((?:@[^/]+\/)?[^/]+)/);
            if (m) return `lib-${m[1].replace('@', '').replace('/', '-')}`;
            if (id.replaceAll('\\', '/').includes('/prototypes/lab/shared/')) return 'lab-shared';
          },
        },
      },
    },
  });
  console.log('built', Object.keys(input).length, 'entries');
}

// ---------------------------------------------------------------- serve (exact CSP)
const MIME = { html: 'text/html', js: 'text/javascript', css: 'text/css', woff2: 'font/woff2', ttf: 'font/ttf', json: 'application/json', svg: 'image/svg+xml', png: 'image/png', jpg: 'image/jpeg', wasm: 'application/wasm', riv: 'application/octet-stream', ico: 'image/x-icon' };
async function serve() {
  const root = resolve(DIST);
  const server = createServer(async (req, res) => {
    let p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    if (p.endsWith('/')) p += 'index.html';
    const file = join(root, p);
    try {
      if (!file.startsWith(root)) throw new Error('escape');
      const bytes = await readFile(file);
      res.writeHead(200, { 'Content-Type': MIME[p.split('.').at(-1)] ?? 'application/octet-stream', 'Content-Security-Policy': csp, 'Cache-Control': 'no-store' });
      res.end(bytes);
    } catch {
      res.writeHead(404, { 'Content-Security-Policy': csp }); res.end();
    }
  });
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  return { origin: `http://127.0.0.1:${server.address().port}`, close: () => new Promise(r => server.close(r)) };
}

async function launch() {
  return chromium.launch({ channel: 'chromium', headless: true, args: ['--autoplay-policy=no-user-gesture-required', '--enable-gpu', '--ignore-gpu-blocklist'] });
}

async function guardedPage(browser, origin, viewport = { width: 1440, height: 900 }) {
  const context = await browser.newContext({ viewport, deviceScaleFactor: 1, serviceWorkers: 'block' });
  const page = await context.newPage();
  const log = { external: [], requests: [], errors: [], console: [] };
  page.on('pageerror', e => log.errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error' || m.type() === 'warning') log.console.push(`${m.type()}: ${m.text()}`.slice(0, 300)); });
  page.on('request', r => log.requests.push(new URL(r.url()).pathname));
  await context.route('**/*', route => {
    const u = route.request().url();
    if (u.startsWith(origin) || u.startsWith('data:') || u.startsWith('blob:')) return route.continue();
    log.external.push(u); return route.abort();
  });
  return { context, page, log };
}

// ---------------------------------------------------------------- sizes
async function sizes() {
  const manifest = JSON.parse(await readFile(`${DIST}/.vite/manifest.json`, 'utf8'));
  const gz = async f => { const b = await readFile(`${DIST}/${f}`); return { raw: b.length, gz: gzipSync(b).length }; };
  const out = {};
  for (const [key, entry] of Object.entries(manifest)) {
    if (!entry.isEntry) continue;
    const seen = new Set(); const files = [];
    const walk = k => { const e = manifest[k]; if (!e || seen.has(k)) return; seen.add(k); files.push(e.file); (e.css ?? []).forEach(c => files.push(c)); (e.imports ?? []).forEach(walk); };
    walk(key);
    const list = [];
    for (const f of new Set(files)) list.push({ file: f, ...(await gz(f)) });
    const assets = (entry.assets ?? []);
    const js = list.filter(f => f.file.endsWith('.js'));
    const lib = js.filter(f => /lib-/.test(f.file));
    const name = key.replace(/^prototypes\/lab\//, '').replace(/\/index\.html$/, '');
    out[name] = {
      jsGz: js.reduce((a, f) => a + f.gz, 0), libGz: lib.reduce((a, f) => a + f.gz, 0),
      sharedGz: js.filter(f => /lab-shared/.test(f.file)).reduce((a, f) => a + f.gz, 0),
      cssGz: list.filter(f => f.file.endsWith('.css')).reduce((a, f) => a + f.gz, 0),
      libs: lib.map(f => `${f.file.match(/lib-(.+?)-[\w-]{8}\.js$/)?.[1] ?? f.file} ${(f.gz / 1000).toFixed(1)}kB`),
      assets,
    };
  }
  const r = await loadResults(); r.sizes = out; await saveResults(r);
  console.table(Object.fromEntries(Object.entries(out).map(([k, v]) => [k, { jsGzKB: (v.jsGz / 1000).toFixed(1), libGzKB: (v.libGz / 1000).toFixed(1), libs: v.libs.join(', ') }])));
}

// ---------------------------------------------------------------- measure
async function measure() {
  const srv = await serve();
  const browser = await launch();
  const results = await loadResults();
  try {
    for (const id of await experiments()) {
      const { context, page, log } = await guardedPage(browser, srv.origin);
      try {
        const resp = await page.goto(`${srv.origin}/${LAB}/${id}/index.html`);
        const header = (await resp.allHeaders())['content-security-policy'];
        await page.waitForFunction(() => window.__labReady, null, { timeout: 20000 });
        const gpu = await page.evaluate(() => { const gl = document.createElement('canvas').getContext('webgl2'); const e = gl?.getExtension('WEBGL_debug_renderer_info'); return e ? gl.getParameter(e.UNMASKED_RENDERER_WEBGL) : null; });
        await page.click('.lab-start');
        await page.waitForTimeout(1500);
        await page.evaluate(() => window.__labStatsReset());
        const dur = await page.evaluate(() => window.__lab.dur);
        await page.waitForTimeout(Math.max(8000, dur * 1000));
        const stats = await page.evaluate(() => window.__labStats());
        const violations = await page.evaluate(() => window.__labViolations);
        const hz = await page.evaluate(async () => { const ts = []; let l = performance.now(); for (let i = 0; i < 30; i++) { await new Promise(r => requestAnimationFrame(r)); const n = performance.now(); ts.push(n - l); l = n; } ts.sort((a, b) => a - b); return +(1000 / ts[15]).toFixed(0); });
        results.experiments[id] = { cspHeaderExact: header === csp, gpu, displayHz: hz, ...stats, violations, external: log.external, errors: log.errors, console: log.console.slice(0, 8), requests: [...new Set(log.requests)].length, measuredAt: new Date().toISOString() };
        console.log(id, { rafP95: stats.rafP95, jsP95: stats.jsP95, n: stats.n, violations: violations.length, errors: log.errors.length, external: log.external.length });
      } catch (e) {
        results.experiments[id] = { error: String(e), errors: log.errors, console: log.console };
        console.log(id, 'FAILED', String(e).slice(0, 200), log.errors);
      } finally { await context.close(); }
    }
  } finally { await browser.close(); await srv.close(); await saveResults(results); }
}

// ---------------------------------------------------------------- probes
async function probe() {
  const srv = await serve();
  const browser = await launch();
  const results = await loadResults();
  try {
    for (const id of await probes()) {
      const { context, page, log } = await guardedPage(browser, srv.origin, { width: 900, height: 600 });
      try {
        await page.goto(`${srv.origin}/${LAB}/probes/${id}/index.html`);
        await page.click('#run');
        await page.waitForFunction(() => window.__probe, null, { timeout: 20000 }).catch(() => {});
        await page.waitForTimeout(800);
        const res = await page.evaluate(() => ({ probe: window.__probe ?? { ok: false, note: 'timeout: no result' }, violations: window.__violations ?? [] }));
        results.probes[id] = { ...res.probe, violations: res.violations, errors: log.errors, external: log.external, console: log.console.slice(0, 6) };
        console.log(id, res.probe.ok ? 'OK' : 'FAIL', res.probe.note ?? '', res.violations.map(v => v.directive).join(','));
      } finally { await context.close(); }
    }
  } finally { await browser.close(); await srv.close(); await saveResults(results); }
}

// ---------------------------------------------------------------- capture
async function capture() {
  const fps = +(flags.fps ?? 60);
  const { render, wav } = await import(pathToFileURL(resolve(`${LAB}/shared/synth.js`)).href);
  await mkdir(VIDEOS, { recursive: true });
  const srv = flags.dev ? { origin: flags.dev, close: async () => {} } : await serve();
  const browser = await launch();
  const vp = flags.mobile ? { width: 390, height: 844 } : { width: 1440, height: 900 };
  try {
    for (const id of await experiments()) {
      const { context, page, log } = await guardedPage(browser, srv.origin, vp);
      const t0 = Date.now();
      try {
        await page.goto(`${srv.origin}/${LAB}/${id}/index.html?capture${flags.reduced ? '&reduced' : ''}`);
        await page.waitForFunction(() => window.__labReady, null, { timeout: 30000 });
        const { dur, events } = await page.evaluate(() => ({ dur: window.__lab.dur, events: window.__lab.events }));
        const loops = +(flags.loops ?? 1);
        const total = dur * loops;
        const wavPath = resolve(`${VIDEOS}/${id}.wav`);
        const one = render(events, dur);
        const all = new Float32Array(one.length * loops); for (let i = 0; i < loops; i++) all.set(one, i * one.length);
        await writeFile(wavPath, wav(all));
        const suffix = flags.mobile ? '-390' : flags.reduced ? '-reduced' : '';
        const mp4 = resolve(`${VIDEOS}/${id}${suffix}.mp4`);
        const ff = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', String(fps), '-c:v', 'mjpeg', '-i', '-', '-i', wavPath,
          '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '17', '-preset', 'medium', '-r', String(fps), '-c:a', 'aac', '-b:a', '192k', '-shortest', '-movflags', '+faststart', mp4], { stdio: ['pipe', 'inherit', 'inherit'] });
        const done = new Promise((res, rej) => ff.on('close', c => (c === 0 ? res() : rej(new Error(`ffmpeg ${c}`)))));
        const cdp = await context.newCDPSession(page);
        const frames = Math.round(total * fps);
        for (let i = 0; i < frames; i++) {
          const t = i / fps;
          await page.evaluate(t => new Promise(r => { window.__lab.frame(t % window.__lab.dur); requestAnimationFrame(() => requestAnimationFrame(r)); }), t);
          const { data } = await cdp.send('Page.captureScreenshot', { format: 'jpeg', quality: 92 });
          if (!ff.stdin.write(Buffer.from(data, 'base64'))) await new Promise(r => ff.stdin.once('drain', r));
        }
        ff.stdin.end();
        await done;
        await rm(wavPath);
        console.log(id, `${frames} frames`, `${((Date.now() - t0) / 1000).toFixed(0)}s`, log.errors.length ? log.errors : '');
      } catch (e) {
        console.log(id, 'CAPTURE FAILED', String(e).slice(0, 300), log.errors, log.console);
      } finally { await context.close(); }
    }
  } finally { await browser.close(); await srv.close(); }
}

// ---------------------------------------------------------------- contact sheet
async function sheet() {
  const ids = await experiments();
  const tmp = resolve(`${OUT}/.sheet`);
  await rm(tmp, { recursive: true, force: true }); await mkdir(tmp, { recursive: true });
  const rows = [];
  for (const id of ids) {
    const mp4 = `${VIDEOS}/${id}.mp4`;
    if (!existsSync(mp4)) continue;
    const dur = await probeDuration(mp4);
    const picks = (flags.at ? [] : [0.2, 0.45, 0.7, 0.93]).map(p => +(dur * p).toFixed(2));
    const imgs = [];
    for (const [i, t] of picks.entries()) {
      const f = `${tmp}/${id}-${i}.jpg`;
      await run('ffmpeg', ['-y', '-loglevel', 'error', '-ss', String(t), '-i', mp4, '-frames:v', '1', '-vf', 'scale=480:-1', '-q:v', '3', f]);
      imgs.push(pathToFileURL(f).href);
    }
    rows.push({ id, imgs });
  }
  const html = `<!doctype html><meta charset=utf-8><style>body{margin:0;background:#141217;color:#F3EEE3;font:600 15px system-ui;padding:24px}h1{font:900 34px system-ui;margin:0 0 16px}.r{display:grid;grid-template-columns:150px repeat(4,480px);gap:8px;margin-bottom:8px;align-items:center}.r b{font-size:14px}img{width:480px;display:block}</style><h1>Coauthored technique lab — contact sheet</h1>${rows.map(r => `<div class=r><b>${r.id}</b>${r.imgs.map(s => `<img src="${s}">`).join('')}</div>`).join('')}`;
  await writeFile(`${tmp}/sheet.html`, html);
  const browser = await launch();
  const page = await browser.newPage({ viewport: { width: 2150, height: 800 } });
  await page.goto(pathToFileURL(`${tmp}/sheet.html`).href);
  await page.screenshot({ path: `${OUT}/contact-sheet.png`, fullPage: true });
  await browser.close();
  // per-experiment posters for the lab index
  await mkdir(`${LAB}/posters`, { recursive: true });
  for (const id of ids) {
    const mp4 = `${VIDEOS}/${id}.mp4`;
    if (!existsSync(mp4)) continue;
    const dur = await probeDuration(mp4);
    await run('ffmpeg', ['-y', '-loglevel', 'error', '-ss', String(+(dur * (flags.poster ?? 0.93)).toFixed(2)), '-i', mp4, '-frames:v', '1', '-vf', 'scale=640:-1', '-q:v', '4', `${LAB}/posters/${id}.jpg`]);
  }
  await rm(tmp, { recursive: true, force: true });
  console.log('sheet written', rows.length);
}
function run(bin, args) { return new Promise((res, rej) => spawn(bin, args, { stdio: 'inherit' }).on('close', c => (c ? rej(new Error(`${bin} ${c}`)) : res()))); }
function probeDuration(f) {
  return new Promise(res => { let s = ''; const p = spawn('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', f]); p.stdout.on('data', d => (s += d)); p.on('close', () => res(parseFloat(s))); });
}

// ---------------------------------------------------------------- stills (fast visual check)
async function stills() {
  const times = String(flags.t ?? '1,3,5,7').split(',').map(Number);
  const srv = flags.dev ? { origin: flags.dev, close: async () => {} } : await serve();
  const browser = await launch();
  const dir = resolve(flags.out ?? `${OUT}/.stills`);
  await mkdir(dir, { recursive: true });
  try {
    for (const id of await experiments()) {
      const { context, page, log } = await guardedPage(browser, srv.origin, flags.mobile ? { width: 390, height: 844 } : { width: 1440, height: 900 });
      try {
        await page.goto(`${srv.origin}/${LAB}/${id}/index.html?capture`);
        await page.waitForFunction(() => window.__labReady, null, { timeout: 30000 });
        // step through time up to each still so simulations are valid
        let cur = 0;
        for (const t of times) {
          while (cur < t) { cur = Math.min(t, cur + 1 / 60); await page.evaluate(x => window.__lab.frame(x), cur); }
          await page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));
          await page.screenshot({ path: `${dir}/${id}-${String(t).replace('.', '_')}${flags.mobile ? '-m' : ''}.jpg`, type: 'jpeg', quality: 85 });
        }
        if (log.errors.length || log.console.length) console.log(id, log.errors, log.console.slice(0, 5));
      } finally { await context.close(); }
    }
  } finally { await browser.close(); await srv.close(); }
  console.log('stills in', dir);
}

const cmds = { build, measure, probe, capture, sheet, sizes, stills };
if (!cmds[cmd]) { console.log('commands:', Object.keys(cmds).join(', ')); process.exit(1); }
await cmds[cmd]();
