// Held-state keyframes of every slide (+ the quiz's reactions) and a contact sheet. node tools/keyframes.mjs --out <dir> [--portrait] [--dpr 2]
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
const ai = (k, d) => { const i = process.argv.indexOf('--' + k); return i >= 0 ? process.argv[i + 1] : d; };
const portrait = process.argv.includes('--portrait');
const [W, H] = portrait ? [390, 844] : [1440, 900];
const out = resolve(ai('out', 'production/round2/stories/v2')), tag = (ai('tag', '') ? ai('tag', '') + '-' : '') + `${W}x${H}`;
const dir = `${out}/keyframes-${tag}`; mkdirSync(dir, { recursive: true });
const b = await chromium.launch({ channel: 'chromium', headless: true });
const p = await b.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: +ai('dpr', 2) });
await p.route('**/@vite/client', (r) => r.fulfill({ contentType: 'application/javascript', body: 'export const injectQuery = (u) => u; export const createHotContext = () => ({ accept() {}, dispose() {}, on() {} }); export const updateStyle = () => {}; export const removeStyle = () => {};' }));
await p.goto(`http://localhost:${process.env.PORT || 5332}/prototypes/round2-stories/index.html?capture=1${ai('query', '') ? '&' + ai('query', '') : ''}`);
await p.waitForFunction(() => window.__stories); await p.evaluate(() => window.__stories.fontsReady);
const ids = await p.evaluate(() => window.__stories.ids());
const shots = [];
let k = 0;
for (const id of ids) {
  const inf = await p.evaluate((id) => window.__stories.info(id), id);
  const list = [[id, inf.settle + 1.2, null]];
  if (id === 'quiz') {
    const a = inf.settle + 1;
    list.push(['quiz-higher', a + 2.2, { picks: [{ i: 0, at: a }], reaction: { kind: 'low1', at: a } }]);
    list.push(['quiz-lower-barely', a + 2.2, { picks: [{ i: 2, at: a }], reaction: { kind: 'high', at: a } }]);
    list.push(['quiz-skip', a + 2.2, { picks: [], reaction: { kind: 'skip', at: a } }]);
  }
  for (const [nm, t, qz] of list) {
    await p.evaluate(({ id, t, qz }) => window.__stories.render(id, t, qz), { id, t, qz });
    const f = `${String(k++).padStart(2, '0')}-${nm}.png`;
    await p.screenshot({ path: `${dir}/${f}` });
    shots.push(`${f}  τ=${t.toFixed(2)} s (settle ${inf.settle.toFixed(2)} s, hold ${inf.hold.toFixed(2)} s)`);
  }
}
await b.close();
writeFileSync(`${dir}/index.txt`, shots.join('\n'));
const cols = portrait ? 6 : 4, rows = Math.ceil(shots.length / cols);
writeFileSync(`${dir}/list.txt`, shots.map((x) => `file '${x.split('  ')[0]}'`).join('\n'));
await new Promise((r) => spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'concat', '-safe', '0', '-i', `${dir}/list.txt`, '-vf', `scale=${portrait ? 300 : 560}:-1,tile=${cols}x${rows}:padding=8:color=0x222222`, '-frames:v', '1', `${out}/contact-${tag}.png`], { stdio: 'inherit' }).on('close', r));
console.log('wrote', dir, shots.length);
