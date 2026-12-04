// The packed CLI, end to end, on a synthetic log directory (never the machine's real logs): npm pack → clean-room offline
// install → `coauthored --no-open --input <synthetic>` → Chromium plays the film to the share card, saves the PNG, opens
// the receipt and shuts the server down. Mirrors test/e2e-packed.test.ts (which runs under `npm test`).
// node production/integration/tools/packed.mjs [--out production/integration/measure] [--portrait]
import { execFileSync, spawn } from 'node:child_process';
import { promises as fs, readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { chromium } from 'playwright';

const ai = (k, d) => { const i = process.argv.indexOf('--' + k); return i >= 0 ? process.argv[i + 1] : d; };
const REPO = resolve(import.meta.dirname, '../../..');
const OUT = resolve(ai('out', join(REPO, 'production/integration/measure')));
mkdirSync(OUT, { recursive: true });
const portrait = process.argv.includes('--portrait');
const [W, H] = portrait ? [390, 844] : [1440, 900];
const OGG_SERVED = /\['\.ogg',/.test(readFileSync(join(REPO, 'src/cli/server.ts'), 'utf8'));

async function seed(root) {
  const dir = join(root, '.claude', 'projects', 'synth-app');
  await fs.mkdir(dir, { recursive: true });
  const ev = [];
  // three synthetic sessions over a few days, with tool calls, an error and a compaction (no real data)
  const day = (d, h, m) => `2026-03-${String(d).padStart(2, '0')}T${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:00.000Z`;
  let n = 0;
  for (const [d, h, sid] of [[14, 22, 's1'], [15, 1, 's1'], [18, 10, 's2'], [21, 23, 's3']]) {
    ev.push({ type: 'user', timestamp: day(d, h, 0), sessionId: sid, uuid: `u${n}`, cwd: '/home/dev/SECRET_CLIENT_ACME_BILLING', message: { role: 'user', content: 'SUPER_SECRET_PROMPT_SENTINEL_4242 please refactor' } });
    ev.push({ type: 'assistant', timestamp: day(d, h, 4), sessionId: sid, uuid: `a${n}`, requestId: `req_${n}`, message: { id: `msg_${n}`, model: 'claude-sonnet-4-6', content: [
      { type: 'tool_use', id: `t${n}a`, name: 'Read', input: { file_path: '/secret/env.key' } },
      { type: 'tool_use', id: `t${n}b`, name: 'Edit', input: { file_path: '/secret/app.ts' } },
      { type: 'tool_use', id: `t${n}c`, name: 'Bash', input: { command: 'npm test' } }],
      usage: { input_tokens: 1200, output_tokens: 450, cache_creation_input_tokens: 2000, cache_read_input_tokens: 18000 } } });
    ev.push({ type: 'system', subtype: 'compact_boundary', timestamp: day(d, h, 30), sessionId: sid });
    n++;
  }
  const by = new Map();
  for (const e of ev) by.set(e.sessionId, [...(by.get(e.sessionId) || []), JSON.stringify(e)]);
  for (const [sid, lines] of by) await fs.writeFile(join(dir, `${sid}.jsonl`), lines.join('\n') + '\n', 'utf8');
}

const result = { layout: `${W}x${H}`, oggServedByCli: OGG_SERVED, steps: [] };
const step = (s) => { result.steps.push(s); console.log('·', s); };
const work = await fs.mkdtemp(join(tmpdir(), 'coauthored-film-packed-'));
const fixture = join(work, 'fixture'), install = join(work, 'installed');
await fs.mkdir(fixture, { recursive: true }); await fs.mkdir(install, { recursive: true });
let cli = null, browser = null;
try {
  await seed(fixture);
  const npm = process.platform === 'win32' ? 'npm.cmd' : 'npm';
  const pack = JSON.parse(execFileSync(npm, ['pack', '--pack-destination', work, '--json'], { cwd: REPO, encoding: 'utf8', shell: process.platform === 'win32' }))[0];
  result.tarball = { file: pack.filename, size: pack.size, unpackedSize: pack.unpackedSize, entries: pack.entryCount };
  step(`packed ${pack.filename}: ${pack.size} B compressed, ${pack.unpackedSize} B unpacked`);
  writeFileSync(join(install, 'package.json'), JSON.stringify({ name: 'clean-consumer', private: true }));
  execFileSync(npm, ['install', '--ignore-scripts', '--offline', '--no-audit', '--no-fund', join(work, pack.filename)], { cwd: install, encoding: 'utf8', shell: process.platform === 'win32' });
  step('installed offline with --ignore-scripts');
  const env = { ...process.env, HOME: fixture, USERPROFILE: fixture, APPDATA: fixture, LOCALAPPDATA: fixture, TEMP: work, TMP: work, TMPDIR: work };
  const bin = join(install, 'node_modules', 'coauthored', 'dist', 'cli', 'cli', 'index.js');
  cli = spawn(process.execPath, [bin, '--no-open', '--input', fixture, '--year', '2026', '--tz', 'UTC'], { stdio: ['ignore', 'pipe', 'pipe'], env });
  const url = await new Promise((ok, no) => {
    let buf = '';
    const t = setTimeout(() => no(new Error('CLI startup timed out: ' + buf)), 20000);
    cli.stderr.on('data', (c) => { buf += c; const m = /(http:\/\/127\.0\.0\.1:\d+\/#token=[A-Za-z0-9_-]+)/.exec(buf); if (m) { clearTimeout(t); ok(m[1]); } });
    cli.once('exit', (code) => { clearTimeout(t); no(new Error(`CLI exited ${code}: ${buf}`)); });
  });
  step('CLI serving on loopback');
  browser = await chromium.launch({ channel: 'chromium', headless: true });
  const ctx = await browser.newContext({ viewport: { width: W, height: H }, acceptDownloads: true, hasTouch: portrait });
  const p = await ctx.newPage();
  const origin = new URL(url).origin;
  const ext = [], cons = [], perr = [], failed = [], ogg = [];
  p.on('request', (r) => { const u = r.url(); if (!u.startsWith(origin) && !u.startsWith('data:') && !u.startsWith('blob:')) ext.push(u); });
  p.on('response', (r) => { if (r.status() >= 400) failed.push(`${r.status()} ${r.url().replace(origin, '')}`); else if (r.url().endsWith('.ogg')) ogg.push(r.url()); });
  p.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') cons.push(`${m.type()}: ${m.text()} ${(m.location()?.url || '').replace(origin, '')}`); });
  p.on('pageerror', (e) => perr.push(e.message));
  await p.addInitScript(() => { window.__csp = []; document.addEventListener('securitypolicyviolation', (e) => window.__csp.push(`${e.effectiveDirective} ${e.blockedURI}`)); });
  const res = await p.goto(url, { waitUntil: 'networkidle' });
  result.csp = res.headers()['content-security-policy'];
  await p.waitForSelector('button:has-text("Unwrap my")', { timeout: 15000 });
  result.tokenScrubbed = new URL(p.url()).hash === '';
  await p.screenshot({ path: join(OUT, `packed-${W}x${H}-00-checkin.png`) });
  await p.click('button:has-text("Unwrap my")');
  step('consented to the metadata scan');
  const play = p.locator('.film #start [data-act="start"]');
  await play.waitFor({ state: 'visible', timeout: 30000 });
  await p.waitForTimeout(800);
  await p.screenshot({ path: join(OUT, `packed-${W}x${H}-01-start.png`) });
  result.sealOnStartScreen = await p.locator('.film #seal:not([hidden])').count();
  await play.click();
  await p.waitForFunction(() => document.querySelector('.film #start')?.hasAttribute('hidden'), null, { timeout: 20000 });
  await p.waitForTimeout(2500);
  await p.screenshot({ path: join(OUT, `packed-${W}x${H}-02-slide1.png`) });
  const titles = [];
  for (let i = 0; i < 90; i++) {
    const t = (await p.locator('.film #slide-title').textContent())?.trim();
    if (t && titles[titles.length - 1] !== t) titles.push(t);
    if (await p.locator('.film #save:not([hidden])').count()) break;
    if (await p.locator('.film #guesses:not([hidden])').count()) { await p.keyboard.press('3'); await p.waitForTimeout(900); continue; }
    await p.keyboard.press('ArrowRight');
    await p.waitForTimeout(500);
  }
  result.slidesSeen = titles;
  await p.locator('.film #save:not([hidden])').waitFor({ state: 'visible', timeout: 20000 });
  await p.waitForTimeout(1500);
  await p.screenshot({ path: join(OUT, `packed-${W}x${H}-03-share.png`) });
  step(`played ${titles.length} slides to the share card`);
  const dl = p.waitForEvent('download', { timeout: 15000 });
  await p.click('.film #save');
  const d = await dl;
  const png = join(OUT, `packed-${W}x${H}-share-card.png`);
  await d.saveAs(png);
  result.saved = { name: d.suggestedFilename(), bytes: (await fs.stat(png)).size };
  step(`Save image → ${d.suggestedFilename()} (${result.saved.bytes} B, local download)`);
  const body = await p.locator('body').innerText();
  result.sentinelsInDom = ['SUPER_SECRET_PROMPT_SENTINEL_4242', 'SECRET_CLIENT_ACME_BILLING', 'SECRET_TOKEN_ALPHA'].filter((s) => body.includes(s));
  await p.click('.film #btn-receipt');
  await p.waitForTimeout(600);
  await p.screenshot({ path: join(OUT, `packed-${W}x${H}-04-receipt.png`) });
  result.cspViolations = await p.evaluate(() => window.__csp);
  const close = p.locator('button:has-text("Shut down local server")');
  if (await close.count()) { await close.first().click(); await p.waitForSelector('text=That’s a wrap.', { timeout: 10000 }); result.shutdown = 'That’s a wrap.'; step('receipt → shut down'); }
  result.externalRequests = ext;
  result.pageErrors = perr;
  result.console = cons;
  result.failedResponses = failed;
  result.oggLoaded = ogg.length;
} catch (e) {
  result.error = String(e?.stack || e);
  console.error(e);
} finally {
  await browser?.close().catch(() => {});
  if (cli && cli.exitCode == null) cli.kill('SIGTERM');
  await fs.rm(work, { recursive: true, force: true, maxRetries: 3 }).catch(() => {});
}
writeFileSync(join(OUT, `packed-${W}x${H}.json`), JSON.stringify(result, null, 1));
console.log(JSON.stringify({ ...result, slidesSeen: result.slidesSeen?.length }, null, 1));
