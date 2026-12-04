// Load the proof with the CLI server's exact CSP header on the document, render key frames,
// and report CSP violations, page errors and cross-origin requests.
// node prototypes/round2-proof/tools/csp-check.mjs [port]
import { chromium } from 'playwright';
import { readFileSync } from 'node:fs';

const port = process.argv[2] || '5331';
const src = readFileSync('src/cli/server.ts', 'utf8');
const CSP = src.match(/'Content-Security-Policy': "([^"]+)"/)[1];
const browser = await chromium.launch({ channel: 'chromium', headless: true });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
const errors = [], external = [];
await page.route('**/*', async (route) => {
  const url = new URL(route.request().url());
  if (url.hostname !== 'localhost') { external.push(url.href); return route.abort(); }
  if (url.pathname.endsWith('/@vite/client')) return route.fulfill({ contentType: 'application/javascript', body: '' });
  const res = await route.fetch();
  const headers = { ...res.headers() };
  if (route.request().resourceType() === 'document') headers['content-security-policy'] = CSP;
  return route.fulfill({ response: res, headers });
});
page.on('pageerror', (e) => errors.push(e.message));
await page.addInitScript(() => { window.__csp = []; document.addEventListener('securitypolicyviolation', (e) => window.__csp.push(`${e.effectiveDirective} ${e.blockedURI} ${e.sample || ''}`)); });
await page.goto(`http://localhost:${port}/prototypes/round2-proof/index.html?capture=1`);
await page.waitForFunction(() => window.__study);
await page.evaluate(() => window.__study.fontsReady);
for (const t of [0.5, 3, 8.1, 10.5, 12.0, 12.05, 14.5, 16.3, 17.2, 19.5, 22.5, 23.6]) await page.evaluate((t) => window.__study.render(t), t);
const csp = await page.evaluate(() => window.__csp);
console.log(JSON.stringify({ csp: CSP.slice(0, 60) + '…', violations: csp, pageErrors: errors, externalRequests: external }, null, 2));
await browser.close();
