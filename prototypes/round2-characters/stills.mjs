// node stills.mjs <test> <outPng> t1 t2 ...  → contact grid of moments (4 columns)
import { chromium } from 'playwright';
const [name, out, ...ts] = process.argv.slice(2);
const browser = await chromium.launch({ channel: 'chromium' });
const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
await page.goto('http://localhost:5341/prototypes/round2-characters/motion.html');
await page.waitForFunction(() => window.__ready === true);
const shots = [];
for (const t of ts) { await page.evaluate(([nm, tt]) => window.renderAt(nm, tt), [name, Number(t)]); shots.push((await page.screenshot({ type: 'jpeg', quality: 80 })).toString('base64')); }
const cols = 4, rows = Math.ceil(shots.length / cols);
await page.setViewportSize({ width: 1920, height: Math.ceil(rows * 1080 / cols) + rows * 24 });
await page.setContent(`<body style="margin:0;background:#111;display:grid;grid-template-columns:repeat(4,1fr);gap:0;font:14px monospace;color:#fff">${shots.map((b, i) => `<div><img style="width:100%;display:block" src="data:image/jpeg;base64,${b}"><div style="height:24px">t=${ts[i]}s</div></div>`).join('')}</body>`);
await page.screenshot({ path: out, fullPage: true });
await browser.close();
