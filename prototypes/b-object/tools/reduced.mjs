// Reduced-motion check: each scene should land on its finished state via a short crossfade.
import { chromium } from 'playwright';
const [out] = process.argv.slice(2);
const b = await chromium.launch({ executablePath: chromium.executablePath() });
const p = await b.newPage({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' });
p.on('pageerror', (e) => console.log('err', e.message));
await p.goto('http://localhost:5312/prototypes/b-object/index.html?profile=polyglot&scene=head');
await p.waitForFunction(() => window.__loom && window.__loom.ready);
await p.waitForTimeout(800);
await p.keyboard.press('ArrowRight');
await p.waitForTimeout(220);
await p.screenshot({ path: `${out}/reduced-polyglot-crossfade.png` });
await p.waitForTimeout(900);
await p.screenshot({ path: `${out}/reduced-polyglot-weave.png` });
await b.close();
