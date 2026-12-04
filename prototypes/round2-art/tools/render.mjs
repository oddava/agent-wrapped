// usage: node tools/render.mjs <html-relative-to-prototypes/round2-art> <out.png> <w> <h> [query]
import { chromium } from 'playwright';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
const [, , rel, out, w, h, q = ''] = process.argv;
const file = path.resolve(process.cwd(), rel);
const browser = await chromium.launch({ channel: 'chromium', args: ['--allow-file-access-from-files', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: +w, height: +h }, deviceScaleFactor: 1 });
page.on('console', m => console.log('[page]', m.text()));
page.on('pageerror', e => console.log('[err]', e.message));
await page.goto(pathToFileURL(file).href + (q ? '?' + q : ''));
await page.evaluate(() => document.fonts.ready);
await page.waitForFunction(() => window.__ready === true, null, { timeout: 60000 }).catch(() => console.log('no __ready flag'));
await page.screenshot({ path: out, type: 'png' });
await browser.close();
console.log('rendered', out);
