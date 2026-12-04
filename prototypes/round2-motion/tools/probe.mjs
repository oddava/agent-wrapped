import { chromium } from 'playwright';
const b = await chromium.launch({ channel: 'chromium', headless: true, args: process.argv[3] ? ['--use-angle=swiftshader','--enable-unsafe-swiftshader'] : [] });
const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
if (process.env.STUB) await p.addInitScript(process.env.STUB);
p.on('console', m => console.log('console', m.type(), m.text()));
p.on('pageerror', e => console.log('pageerror', e.message));
p.on('crash', () => console.log('CRASH'));
await p.goto(process.argv[2]);
console.log('loaded');
for (const t of [0, 2, 12, 20]) {
  try { await p.evaluate(async (t) => { await window.__study.fontsReady; window.__study.render(t); }, t); console.log('ok', t); } catch (e) { console.log('fail', t, e.message.slice(0, 80)); break; }
}
await b.close();
