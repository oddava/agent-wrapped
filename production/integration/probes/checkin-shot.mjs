// Settled screenshots of the one-click check-in (dist/ CLI on synthetic input), desktop and phone.
// Usage: node production/integration/probes/checkin-shot.mjs <synthetic-input-dir> <out-dir>
import { spawn } from 'node:child_process';
import { join, resolve } from 'node:path';
import { chromium } from 'playwright';

const M = resolve(process.argv[2]); const OUT = resolve(process.argv[3]);
const cli = resolve(import.meta.dirname, '../../../dist/cli/cli/index.js');
const env = { ...process.env, USERPROFILE: M, HOME: M, APPDATA: join(M, 'AppData/Roaming'), LOCALAPPDATA: join(M, 'AppData/Local') };
const browser = await chromium.launch({ channel: 'chromium', headless: true });
try {
  for (const [w, h] of [[1440, 900], [390, 844]]) {
    const child = spawn(process.execPath, [cli, '--input', M, '--no-open'], { env, stdio: ['ignore', 'pipe', 'pipe'] });
    let err = ''; child.stderr.on('data', (d) => { err += d; }); child.stdout.on('data', (d) => { err += d; });
    const url = await new Promise((res, rej) => { const t = setInterval(() => { const m = /http:\/\/127\.0\.0\.1:\d+\/#token=[A-Za-z0-9_-]{43}/.exec(err); if (m) { clearInterval(t); res(m[0]); } }, 50); setTimeout(() => rej(new Error(err)), 20000); });
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: w < 500 ? 2 : 1 });
    const page = await ctx.newPage();
    try {
      await page.goto(url);
      await page.waitForSelector('button:has-text("Start with word stats")');
      await page.waitForTimeout(2200);
      await page.screenshot({ path: join(OUT, `checkin-${w}x${h}.png`), fullPage: true });
    } finally { await ctx.close(); child.kill(); }
  }
} finally { await browser.close(); }
