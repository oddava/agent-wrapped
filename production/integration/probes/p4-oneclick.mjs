// review3 probe 4, adapted to the one-click start (production/integration): the real web app and CLI from the repo's dist/
// (BROWSER_CONTENT_UI on in source), one headless Chromium, synthetic input only (review2/manual-input.mjs).
// Run once with "Start without" and once with "Start with word stats":
//   · two equal buttons, neither focused; Enter in the name field starts nothing;
//   · one click → scan → the film starts by itself (no second screen); slide titles are collected to the share card;
//   · the phrase drawer stays absent (closed, empty); word-stat toggles; planted strings nowhere; API calls logged.
// Usage: node production/integration/probes/p4-oneclick.mjs <synthetic-input-dir> <out-dir>
import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { chromium } from 'playwright';

const M = resolve(process.argv[2]); const OUT = resolve(process.argv[3]);
mkdirSync(OUT, { recursive: true });
const cli = resolve(import.meta.dirname, '../../../dist/cli/cli/index.js');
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
    const tag = yes ? 'with' : 'without';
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
      const withB = page.locator('button:has-text("Start with word stats")'), withoutB = page.locator('button:has-text("Start without")');
      await withB.waitFor({ timeout: 15000 });
      console.log(`[${tag}] address bar after boot:`, page.url());
      console.log(`[${tag}] buttons:`, JSON.stringify(await page.$$eval('.go button', (els) => els.map((e) => ({ text: e.textContent.trim(), type: e.type, cls: e.className })))));
      console.log(`[${tag}] focused element:`, await page.evaluate(() => document.activeElement?.textContent?.trim() || document.activeElement?.tagName));
      console.log(`[${tag}] explanation:`, JSON.stringify(await page.$$eval('.go__lines li', (e) => e.map((x) => x.textContent))));
      for (const b of await page.$$('.source[aria-pressed=false]')) await b.click();
      // Enter in the name field must not consent (or start anything) while the choice is pending
      await page.fill('input.field', 'probe');
      await page.focus('input.field');
      await page.keyboard.press('Enter');
      await page.waitForTimeout(800);
      console.log(`[${tag}] after Enter: scan calls =`, calls.filter((c) => c.startsWith('/api/scan')).length, '| still on the source screen:', await withB.isVisible());
      await page.click('.go__links button:first-child');
      await page.waitForTimeout(400);
      console.log(`[${tag}] sample chips:`, JSON.stringify(await page.$$eval('.go__sample li', (e) => e.map((x) => x.textContent))));
      await (yes ? withB : withoutB).click();
      // one click: no further screen; the film starts itself
      await page.locator('.film #slide-title').filter({ hasText: /\S/ }).waitFor({ state: 'attached', timeout: 60000 });
      console.log(`[${tag}] film start screen hidden:`, await page.$eval('.film #start', (e) => e.hidden));
      await page.waitForTimeout(2500);
      await page.screenshot({ path: join(OUT, `p4-${tag}-film.png`) });
      const titles = [];
      for (let i = 0; i < 90; i++) {
        const t = (await page.textContent('.film #slide-title'))?.trim();
        if (t && titles[titles.length - 1] !== t) titles.push(t);
        const drawerOpen = await page.$eval('#drawer', (e) => !e.hidden);
        if (drawerOpen) { console.log(`[${tag}] DRAWER OPENED (unexpected)`); break; }
        if (await page.locator('.film #save:not([hidden])').count()) break;
        if (await page.locator('.film #guesses:not([hidden])').count()) { await page.keyboard.press('3'); await page.waitForTimeout(900); continue; }
        await page.keyboard.press('ArrowRight'); await page.waitForTimeout(450);
      }
      await page.waitForTimeout(1200);
      await page.screenshot({ path: join(OUT, `p4-${tag}-share.png`) });
      console.log(`[${tag}] slides seen (${titles.length}):`, JSON.stringify(titles));
      const act = titles.filter((t) => /Act two|Your agents said|pleases|please|swear jar|Apologies|“why”|Mixed reviews|phrase of the year/i.test(t));
      console.log(`[${tag}] dialogue-act slides:`, JSON.stringify(act));
      const drawer = await page.$eval('#drawer', (e) => ({ hidden: e.hidden, htmlLength: e.innerHTML.length }));
      const wordsBtn = await page.$eval('#words', (e) => !e.hidden);
      if (wordsBtn) await page.click('#words');
      const ws = await page.$eval('#wordstats', (e) => [...e.querySelectorAll('li')].map((l) => l.textContent).concat(e.querySelector('[data-swear]') ? ['[swear toggle present]'] : []));
      console.log(`[${tag}] api calls:`, JSON.stringify(calls));
      console.log(`[${tag}] drawer:`, JSON.stringify(drawer), '| word-stat toggles:', JSON.stringify(ws));
      const html = await page.content();
      const winKeys = await page.evaluate(() => Object.keys(window).filter((k) => k.startsWith('__')));
      console.log(`[${tag}] planted in DOM:`, planted(html), '| in API bodies:', planted(bodies.join(' | ')), '| window.__* keys:', JSON.stringify(winKeys));
      const i = calls.findIndex((c) => c.startsWith('/api/report'));
      const rj = JSON.parse(i >= 0 ? bodies[i] : '{}');
      console.log(`[${tag}] report.content?`, !!rj.content, 'private?', !!rj.content?.private, 'receipt.content?', !!rj.receipt?.content);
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
