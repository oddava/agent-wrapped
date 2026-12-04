// Serve the production build (a) with the real src/cli/server.ts (compiled into the scratchpad)
// and (b) with a static server that sends the exact CSP but also serves ttf/ogg/json.
import { createRequire } from 'node:module';
import { createServer } from 'node:http';
import { readFileSync, existsSync, statSync, writeFileSync } from 'node:fs';
import { extname } from 'node:path';
import { pathToFileURL } from 'node:url';
const ROOT = process.cwd().replaceAll('\\', '/');
const require = createRequire(ROOT + '/package.json');
const { chromium } = require('playwright');
const [, , DIST, SERVER_JS, OUT] = process.argv;
const CSP = readFileSync(ROOT + '/src/cli/server.ts', 'utf8').match(/'Content-Security-Policy': "([^"]+)"/)[1];
const PAGE = '/prototypes/round2-proof/index.html';
const browser = await chromium.launch({ channel: 'chromium', headless: true, args: ['--autoplay-policy=no-user-gesture-required'] });
const result = { csp: CSP };

async function run(origin, query, label, { play }) {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await context.newPage();
  const r = (result[label] = { csp: [], errors: [], bad: [], external: [], headers: null });
  await context.route('**/*', (route) => { const u = new URL(route.request().url()); if (u.hostname !== '127.0.0.1' && u.protocol.startsWith('http')) { r.external.push(u.href); return route.abort(); } return route.continue(); });
  page.on('pageerror', (e) => r.errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') r.errors.push(m.text()); });
  page.on('response', (res) => { if (res.status() >= 400) r.bad.push(res.status() + ' ' + res.url().replace(origin, '')); });
  page.on('worker', (w) => r.errors.push('worker ' + w.url()));
  await page.addInitScript(() => {
    window.__csp = []; document.addEventListener('securitypolicyviolation', (e) => window.__csp.push(`${e.effectiveDirective} ${e.blockedURI} ${e.sample || ''}`));
    window.__evals = 0;
    const AC = window.AudioContext; window.__src = 0; window.AudioContext = class extends AC { createBufferSource() { window.__src++; return super.createBufferSource(); } };
  });
  const res = await page.goto(origin + PAGE + query);
  r.headers = res.headers()['content-security-policy'] === CSP;
  await page.waitForTimeout(1500);
  if (play) {
    const has = await page.$('.start');
    if (has) {
      await page.keyboard.press('Enter');
      await page.waitForTimeout(27500);
      for (const k of ['r', 'ArrowRight', 'ArrowRight', 'm', 'h', 'Space']) { await page.keyboard.press(k); await page.waitForTimeout(150); }
    }
  }
  r.state = await page.evaluate(() => ({
    svgNodes: document.querySelectorAll('#frame svg *').length,
    fonts: [...document.fonts].map((f) => `${f.family}:${f.status}`),
    svgStyleAttrs: document.querySelectorAll('#frame svg [style]:not(text)').length,
    styleAttrEls: [...document.querySelectorAll('[style]')].map((e) => e.tagName + (e.id ? '#' + e.id : '') + '.' + (e.getAttribute('class') || '')).slice(0, 12),
    sources: window.__src,
    hud: document.querySelector('.hud')?.textContent,
    grain: getComputedStyle(document.querySelector('.grain') || document.body).backgroundImage,
  }));
  r.csp = await page.evaluate(() => window.__csp);
  await context.close();
}

// (a) the real CLI server
const { startLocalServer } = await import(pathToFileURL(SERVER_JS).href);
const server = await startLocalServer({ staticDir: DIST, mode: 'local', plan: { planId: 'plan_reviewreview', generatedAtIso: new Date().toISOString(), year: 2026, timezone: 'UTC', candidates: [], neverReadManifest: [] }, onExecuteScan: async () => { throw new Error('no'); } });
await run(`http://127.0.0.1:${server.port}`, '', 'realServer', { play: true });
await server.close();

// (b) same CSP, wider MIME list
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.ttf': 'font/ttf', '.ogg': 'audio/ogg', '.json': 'application/json', '.png': 'image/png', '.woff2': 'font/woff2' };
const s = createServer((q, a) => {
  const p = DIST + decodeURIComponent(new URL(q.url, 'http://x').pathname);
  a.setHeader('Content-Security-Policy', CSP); a.setHeader('X-Content-Type-Options', 'nosniff');
  if (!existsSync(p) || !statSync(p).isFile()) { a.writeHead(404); return a.end(); }
  a.writeHead(200, { 'Content-Type': MIME[extname(p)] || 'application/octet-stream' }); a.end(readFileSync(p));
});
await new Promise((res) => s.listen(0, '127.0.0.1', res));
const o = `http://127.0.0.1:${s.address().port}`;
await run(o, '', 'staticFullPlayback', { play: true });
await run(o, '?reduced', 'staticReduced', { play: true });
s.close();
writeFileSync(`${OUT}/csp.json`, JSON.stringify(result, null, 1));
console.log(JSON.stringify(result, null, 1));
await browser.close();
process.exit(0);
