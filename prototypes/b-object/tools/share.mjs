// Exports the finished artifact for each profile and checks determinism:
// two renders in one page + one render after a full reload must be byte-identical.
// Usage: node share.mjs <outDir>
import { chromium } from 'playwright';
import { mkdirSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';

const [outDir] = process.argv.slice(2);
const BASE = process.env.LOOM_BASE || 'http://localhost:5312/prototypes/b-object/index.html';
mkdirSync(outDir, { recursive: true });
const browser = await chromium.launch({ executablePath: chromium.executablePath() });
const page = await browser.newPage({ viewport: { width: 1200, height: 900 } });
page.on('pageerror', (e) => console.log('pageerror:', e.message));
const sha = (s) => createHash('sha256').update(s).digest('hex').slice(0, 16);
const report = [];
for (const p of ['night-owl', 'polyglot', 'starter', 'specialist', 'partial']) {
  const grab = async () => {
    await page.goto(`${BASE}?profile=${p}&scene=end&reduced`);
    await page.waitForFunction(() => window.__loom && window.__loom.ready, null, { timeout: 20000 });
    return page.evaluate(() => [window.__loom.shareDataUrl(), window.__loom.shareDataUrl()]);
  };
  const [a, b] = await grab();
  const [c] = await grab();
  const ok = a === b && a === c;
  writeFileSync(`${outDir}/artifact-${p}.png`, Buffer.from(a.split(',')[1], 'base64'));
  report.push(`${p}\t${sha(a)}\t${ok ? 'deterministic' : 'MISMATCH'}`);
  console.log(p, sha(a), ok ? 'deterministic' : 'MISMATCH');
}
writeFileSync(`${outDir}/determinism.txt`, report.join('\n') + '\n');
await browser.close();
