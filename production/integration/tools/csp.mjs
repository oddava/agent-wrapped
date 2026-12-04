// Ported from prototypes/round2-stories/tools/csp.mjs for the built demo (src/web film) served by serve.mjs with the CLI's CSP.
// node csp.mjs --url http://127.0.0.1:5370 [--profile night-owl] [--content]
// Production build served with the CLI's exact CSP header (src/cli/server.ts), played for real: start, step through every
// slide by keyboard and taps, guess in the quiz. Reports CSP violations, page errors, external requests, failed assets.
// OUTDIR=<tmp> npx vite build --config prototypes/round2-stories/tools/vite.stories.config.mjs; node serve-csp.mjs <tmp> 5362; node tools/csp.mjs
import { chromium } from 'playwright';
const BASE = (process.argv.includes('--url') ? process.argv[process.argv.indexOf('--url') + 1] : process.env.FILM_URL || 'http://127.0.0.1:5370').replace(/\/$/, '');
const PROFILE = process.argv.includes('--profile') ? process.argv[process.argv.indexOf('--profile') + 1] : 'night-owl';
const port = new URL(BASE).port;
const b = await chromium.launch({ channel: 'chromium', headless: true });
const p = await b.newPage({ viewport: { width: 1440, height: 900 }, acceptDownloads: true });
const errors = [], ext = [], bad = [], seen = new Set();
p.on('pageerror', (e) => errors.push(e.message));
p.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
p.on('response', (r) => { if (r.status() >= 400) bad.push(r.status() + ' ' + r.url()); });
p.on('request', (r) => { seen.add(new URL(r.url()).pathname); if (!r.url().startsWith(BASE) && !r.url().startsWith('data:') && !r.url().startsWith('blob:')) ext.push(r.url()); });
await p.addInitScript(() => { window.__csp = []; document.addEventListener('securitypolicyviolation', (e) => window.__csp.push(`${e.effectiveDirective} ${e.blockedURI} ${e.sample || ''}`)); });
await p.goto(`${BASE}/demo.html?profile=${PROFILE}&hooks`);
await p.waitForFunction(() => document.activeElement?.dataset?.act === 'start', null, { timeout: 30000 });
// v2.1: tick the second seal (never pre-checked) so the content act, the drawer and the word stats run under the CSP too
const withContent = process.argv.includes('--content');
if (withContent) { await p.focus('#consent'); await p.keyboard.press('Space'); await p.click('#sample'); await p.focus('[data-act="start"]'); }
await p.keyboard.press('Enter');
await p.waitForTimeout(1500);
const visited = [];
for (let k = 0; k < 40; k++) {
  const id = await p.evaluate(() => window.__slide());
  visited.push(id);
  if (id === 'quiz') { await p.waitForTimeout(2600); await p.keyboard.press('1'); await p.waitForTimeout(1200); await p.keyboard.press('3'); await p.waitForTimeout(5200); continue; }
  if (id === 'phrases') {
    await p.waitForSelector('.chip__reveal', { timeout: 10000 }); await p.click('.chip__reveal'); await p.waitForSelector('.chip__keep'); await p.click('.chip__keep');
    await p.click('.chip__reveal'); await p.waitForSelector('.chip__hide'); await p.click('.chip__hide');
    await p.click('[data-done]'); await p.waitForTimeout(1500); visited.push('phrases: kept 1, hid 1, done'); continue;
  }
  if (id === 'share') {
    await p.waitForTimeout(2500);
    if (withContent) { await p.click('#words'); await p.click('#wordstats [data-id]'); await p.click('#wordstats [data-close]').catch(() => {}); visited.push('word stat picked'); await p.waitForTimeout(400); }
    const dl = p.waitForEvent('download', { timeout: 15000 }).catch(() => null);
    await p.click('#save');
    const d = await dl; visited.push(d ? `saved ${d.suggestedFilename()}` : 'no download');
    break;
  }
  await p.waitForTimeout(1500); await p.keyboard.press('ArrowRight'); await p.waitForTimeout(600); await p.keyboard.press('ArrowRight'); await p.waitForTimeout(1600);
}
const r = await p.evaluate(() => ({ csp: window.__csp, bank: window.__bank, svgNodes: document.querySelectorAll('#frame svg *').length }));
const header = await (await fetch(`${BASE}/demo.html`)).headers.get('content-security-policy');
console.log(JSON.stringify({ header, ...r, visited: [...new Set(visited)], pageErrors: errors, external: ext, failed: bad, audioFiles: [...seen].filter((x) => /\.(ogg|wav|json)$/.test(x)) }, null, 1));
await b.close();
