// The README hero: three demo-profile share cards (fictional data) side by side on the film's night ground.
// Usage: node production/integration/tools/readme-hero.mjs <card-a.png> <card-b.png> <card-c.png> <out.png>
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { chromium } from 'playwright';

const [a, b, c, out] = process.argv.slice(2).map((p) => resolve(p));
const uri = (p) => `data:image/png;base64,${readFileSync(p).toString('base64')}`;
const html = `<!doctype html><html><head><meta charset="utf-8"><style>
  html, body { margin: 0; background: #0B0C1C; }
  .row { width: 1600px; height: 900px; display: flex; align-items: center; justify-content: center; gap: 56px; }
  img { height: 760px; border-radius: 28px; box-shadow: 0 30px 80px rgba(0,0,0,.55); }
  img:nth-child(1) { transform: rotate(-4deg) translateY(18px); }
  img:nth-child(3) { transform: rotate(4deg) translateY(18px); }
</style></head><body><div class="row"><img src="${uri(a)}"><img src="${uri(b)}"><img src="${uri(c)}"></div></body></html>`;
const browser = await chromium.launch({ channel: 'chromium', headless: true });
try {
  const page = await browser.newPage({ viewport: { width: 1600, height: 900 } });
  await page.setContent(html);
  await page.waitForFunction(() => [...document.images].every((i) => i.complete && i.naturalWidth > 0));
  await page.screenshot({ path: out });
  console.log('wrote', out);
} finally { await browser.close(); }
