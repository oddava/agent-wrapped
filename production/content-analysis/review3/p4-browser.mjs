// review3 probe 4: the real web app against the flag-on CLI build, headless Chromium, synthetic input only.
// Usage: node production/content-analysis/review3/p4-browser.mjs <synthetic-input-dir> <out-dir>
import { spawn } from 'node:child_process';
import { join, resolve } from 'node:path';
import { chromium } from 'playwright';

const M = resolve(process.argv[2]); const OUT = resolve(process.argv[3]);
const cli = resolve(import.meta.dirname, 'build/cli/cli/index.js');
const env = { ...process.env, USERPROFILE: M, HOME: M, APPDATA: join(M, 'AppData/Roaming'), LOCALAPPDATA: join(M, 'AppData/Local') };
const PLANTED = ['sk-ant', 'qwhzkvbn', 'Jane', 'quokka', 'velvet', 'otter', 'lantern', 'priya', 'acme.io', 'SYNTHETIC_SENTINEL', 'harbour'];
const planted = (s) => PLANTED.filter((p) => s.toLowerCase().includes(p.toLowerCase()));

async function startCli() {
  const child = spawn(process.execPath, [cli, '--input', M, '--no-open'], { env, stdio: ['ignore', 'pipe', 'pipe'] });
  let err = '';
  child.stderr.on('data', (d) => { err += d; });
  child.stdout.on('data', (d) => { err += d; });
  const url = await new Promise((res, rej) => {
    const t = setInterval(() => { const m = /http:\/\/127\.0\.0\.1:\d+\/#token=[A-Za-z0-9_-]{43}/.exec(err); if (m) { clearInterval(t); res(m[0]); } }, 50);
    setTimeout(() => rej(new Error(err)), 20000);
  });
  return { child, url, log: () => err.split(M).join('<M>') };
}

const browser = await chromium.launch({ channel: 'chromium', headless: true });
try {
  for (const yes of [false, true]) {
    const tag = yes ? 'yes' : 'no';
    const { child, url, log } = await startCli();
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 860 } });
    const page = await ctx.newPage();
    const consoleMsgs = [], calls = [], bodies = [];
    page.on('console', (m) => consoleMsgs.push(`${m.type()}: ${m.text()}`));
    page.on('pageerror', (e) => consoleMsgs.push('pageerror: ' + e.message));
    page.on('response', async (r) => {
      const u = new URL(r.url());
      if (!u.pathname.startsWith('/api/')) return;
      let b = ''; try { b = await r.text(); } catch { /* closed */ }
      calls.push(`${u.pathname} ${r.status()} ${r.request().postData() ?? ''}`); bodies.push(b);
    });
    try {
      await page.goto(url);
      await page.waitForSelector('button[type=submit]');
      console.log(`[${tag}] address bar after boot:`, page.url());
      for (const b of await page.$$('.source[aria-pressed=false]')) await b.click();
      await page.click('button[type=submit]');
      await page.waitForSelector('.seal-live input[type=checkbox]');
      const boxes = await page.$$eval('.seal-live input[type=checkbox]', (els) => els.map((e) => e.checked));
      console.log(`[${tag}] seal checkboxes initially:`, JSON.stringify(boxes));
      await page.click('.seal-live .btn');
      console.log(`[${tag}] sample chips:`, JSON.stringify(await page.$$eval('.seal-live__sample li', (e) => e.map((x) => x.textContent))));
      if (yes) await page.click('.seal-live label.seal-live__row:not(.seal-live__row--small)');
      console.log(`[${tag}] seal checked at submit:`, await page.$eval('.seal-live input[type=checkbox]', (e) => e.checked));
      await page.click('.seal-live .cta');
      await page.waitForSelector('#drawer', { state: 'attached', timeout: 60000 });
      await page.waitForTimeout(2500);
      await page.screenshot({ path: join(OUT, `p4-${tag}-film.png`) });
      const drawer = await page.$eval('#drawer', (e) => ({ hidden: e.hidden, htmlLength: e.innerHTML.length }));
      const ws = await page.$eval('#wordstats', (e) => [...e.querySelectorAll('li')].map((l) => l.textContent).concat(e.querySelector('[data-swear]') ? ['[swear toggle present]'] : []));
      console.log(`[${tag}] api calls:`, JSON.stringify(calls));
      console.log(`[${tag}] drawer:`, JSON.stringify(drawer), '| word-stat toggles:', JSON.stringify(ws));
      const html = await page.content();
      const winKeys = await page.evaluate(() => Object.keys(window).filter((k) => k.startsWith('__')));
      console.log(`[${tag}] planted in DOM:`, planted(html), '| in API bodies:', planted(bodies.join('\n')), '| window.__* keys:', JSON.stringify(winKeys));
      const i = calls.findIndex((c) => c.startsWith('/api/report'));
      const rj = JSON.parse(i >= 0 ? bodies[i] : '{}');
      console.log(`[${tag}] report.content?`, !!rj.content, 'private?', !!rj.content?.private, 'receipt.content?', !!rj.receipt?.content);
      await page.goBack().catch(() => {});
      await page.waitForTimeout(500);
      console.log(`[${tag}] after back:`, page.url(), JSON.stringify(((await page.textContent('body')) || '').slice(0, 90)));
      await page.goto(url).catch(() => {});
      await page.waitForTimeout(1200);
      console.log(`[${tag}] reuse of launch URL:`, JSON.stringify(((await page.textContent('body')) || '').slice(0, 110)));
      console.log(`[${tag}] console:`, JSON.stringify(consoleMsgs.filter((m) => !m.startsWith('debug')).slice(0, 8)));
      console.log(`[${tag}] planted in CLI output:`, planted(log()));
    } finally {
      await ctx.close();
      child.kill();
    }
  }
} finally {
  await browser.close();
}
