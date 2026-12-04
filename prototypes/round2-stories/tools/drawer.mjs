// The content chapter's surfaces, operated by keyboard on the live page: the second seal (never pre-checked), the
// "Your phrases" drawer (reachable, never auto-advanced, Keep / Hide all), presentation mode, no content, and the share
// card's opt-in word stats. Also measures the drawer's HTML text (size, in-viewport, no overlaps).
// node tools/drawer.mjs [--portrait] [--query fixture=night-owl]
import { chromium } from 'playwright';
import { readFileSync } from 'node:fs';
const ai = (k, d) => { const i = process.argv.indexOf('--' + k); return i >= 0 ? process.argv[i + 1] : d; };
const portrait = process.argv.includes('--portrait');
const [W, H] = portrait ? [390, 844] : [1440, 900];
const base = `http://localhost:${process.env.PORT || 5332}/prototypes/round2-stories/index.html?${ai('query', 'fixture=night-owl')}`;
const fx = (new URLSearchParams(ai('query', 'fixture=night-owl')).get('fixture')) || 'night-owl';
const PRIV = Object.values(JSON.parse(readFileSync(new URL(`../../../production/fixtures/${fx}.json`, import.meta.url), 'utf8')).content?.private || {}).filter(Array.isArray).flat().map((x) => x.term.toLowerCase());
process.on('uncaughtException', (e) => { console.log(JSON.stringify({ crashed: String(e.message).split('\n')[0], checks: log.map((x) => `${x.ok ? 'PASS' : 'FAIL'} ${x.name}`), failed: log.filter((x) => !x.ok), errs }, null, 1)); process.exit(1); });
const b = await chromium.launch({ channel: 'chromium', headless: true });
const log = [], errs = [];
const check = (name, ok, detail) => log.push({ name, ok: !!ok, detail });
async function open(extra = '') {
  const p = await b.newPage({ viewport: { width: W, height: H }, hasTouch: portrait });
  p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => { if (m.type() === 'error' && !/favicon/.test(m.text())) errs.push(m.text()); });
  await p.route('**/@vite/client', (r) => r.fulfill({ contentType: 'application/javascript', body: 'export const injectQuery = (u) => u; export const createHotContext = () => ({ accept() {}, dispose() {}, on() {} }); export const updateStyle = () => {}; export const removeStyle = () => {};' }));
  await p.goto(base + extra);
  await p.waitForFunction(() => document.activeElement?.dataset?.act === 'start', null, { timeout: 30000 });
  return p;
}
async function play(p) { await p.focus('[data-act="start"]'); await p.keyboard.press('Enter'); await p.waitForFunction(() => window.__state.started && window.__tau() > 0.3, null, { timeout: 30000 }); }
async function goTo(p, id) {
  for (let k = 0; k < 40; k++) { if ((await p.evaluate(() => window.__slide())) === id) return true; await p.keyboard.press('ArrowRight'); await p.waitForTimeout(250); await p.keyboard.press('ArrowRight'); await p.waitForTimeout(700); }
  return false;
}
// ---- 1. the seal: never pre-checked; keyboard toggles it; the sample previews
let p = await open();
const seal = await p.evaluate(() => ({ checked: document.getElementById('consent')?.checked, status: document.getElementById('seal-status')?.textContent }));
check('second seal is never pre-checked', seal.checked === false && /off/.test(seal.status), seal);
await p.focus('#consent'); await p.keyboard.press('Space');
const on = await p.evaluate(() => ({ checked: document.getElementById('consent').checked, status: document.getElementById('seal-status').textContent, act: window.__act() }));
check('Space on the seal turns counting on (and plans the act)', on.checked && /on/.test(on.status) && on.act.playable, on);
await p.focus('#sample'); await p.keyboard.press('Enter');
const sample = await p.evaluate(() => [...document.querySelectorAll('#sample-out .seal__chip')].map((x) => x.textContent));
check('"Try it on sample text" previews counts', sample.length >= 2, sample);
await play(p);
check('the drawer comes before the act', (await p.evaluate(() => window.__ids())).join(' ').includes('bounce phrases c0'), await p.evaluate(() => window.__ids().join(' ')));
// ---- 2. the drawer by keyboard
check('→ reaches the drawer', await goTo(p, 'phrases'));
await p.waitForTimeout(900);
const d0 = await p.evaluate(() => ({ open: !document.getElementById('drawer').hidden, focus: document.activeElement?.className, chips: document.querySelectorAll('.chip__reveal').length, text: document.getElementById('drawer').innerText.slice(0, 200) }));
check('drawer open, first hidden chip focused for keyboard users', d0.open && /chip__reveal/.test(d0.focus) && d0.chips > 0, d0);
const terms0 = await p.evaluate(() => document.querySelectorAll('.chip__term').length);
check('no phrase text before a reveal', terms0 === 0, terms0);
await p.waitForTimeout(7000);
check('the drawer never auto-advances', (await p.evaluate(() => window.__slide())) === 'phrases');
await p.keyboard.press('Enter'); await p.waitForTimeout(200);
const r1 = await p.evaluate(() => ({ terms: [...document.querySelectorAll('.chip__term')].map((x) => x.textContent), focus: document.activeElement?.className }));
check('Enter reveals exactly one phrase and focuses Hide (the default)', r1.terms.length === 1 && /chip__hide/.test(r1.focus), r1);
await p.keyboard.press('Tab'); await p.keyboard.press('Enter'); await p.waitForTimeout(200);
const r2 = await p.evaluate(() => ({ kept: document.querySelectorAll('.chip--kept').length, live: document.getElementById('live').textContent, done: document.querySelector('[data-done]')?.textContent }));
check('Tab → Keep keeps it (announced; the button counts it)', r2.kept === 1 && /Kept/.test(r2.live) && /1 kept/.test(r2.done), r2);
// a second: reveal, then Hide (it and every candidate containing it vanish)
await p.waitForSelector('.chip__reveal'); await p.focus('.chip__reveal'); await p.keyboard.press('Enter'); await p.waitForSelector('.chip__hide');
const hidTerm = await p.evaluate(() => document.querySelector('.chip--open:not(.chip--kept) .chip__term')?.textContent);
const n0 = (await p.evaluate(() => window.__review())).length;
await p.keyboard.press('Enter'); await p.waitForTimeout(200); // focus is already on Hide: plain Enter hides
const n1 = (await p.evaluate(() => window.__review())).length;
check(`Hide also drops containing phrases and component words from review memory (${n0} → ${n1})`, n1 < n0 - 1, { n0, n1 });
const r3 = await p.evaluate(() => ({ live: document.getElementById('live').textContent, terms: [...document.querySelectorAll('.chip__term')].map((x) => x.textContent) }));
check(`Enter after a reveal hides it: the default (${hidTerm})`, /Hidden/.test(r3.live) && !r3.terms.includes(hidTerm), r3);
// the drawer's HTML text: size, inside the viewport, no overlaps between its text boxes
const html = await p.evaluate(() => {
  const els = [...document.querySelectorAll('#drawer *')].filter((e) => e.childNodes.length && [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim()));
  const boxes = els.map((e) => { const r = e.getBoundingClientRect(); return { t: e.textContent.trim().slice(0, 30), fs: parseFloat(getComputedStyle(e).fontSize), l: r.left, r: r.right, top: r.top, b: r.bottom }; }).filter((x) => x.r - x.l > 1);
  const dr = document.getElementById('drawer').getBoundingClientRect(), ch = document.getElementById('chrome').getBoundingClientRect();
  let ov = 0; for (let i = 0; i < boxes.length; i++) for (let j = i + 1; j < boxes.length; j++) { const a = boxes[i], c = boxes[j]; if (Math.min(a.r, c.r) - Math.max(a.l, c.l) > 2 && Math.min(a.b, c.b) - Math.max(a.top, c.top) > 2 && !a.t.includes(c.t) && !c.t.includes(a.t)) ov++; }
  return { minFont: Math.min(...boxes.map((x) => x.fs)), overlaps: ov, inViewport: dr.left >= 0 && dr.right <= innerWidth && dr.top >= ch.bottom - 1 && dr.bottom <= innerHeight, n: boxes.length };
});
check(`drawer text ≥ 14 px, inside the viewport, no overlaps (min ${html.minFont}px)`, html.minFont >= 14 && html.overlaps === 0 && html.inViewport, html);
await p.focus('[data-done]'); await p.keyboard.press('Enter'); await p.waitForTimeout(900);
const after = await p.evaluate(() => ({ slide: window.__slide(), act: window.__act() }));
check('Done plays the act, with the kept phrase as phrase of the year (c1b)', ['c0', 'c1'].includes(after.slide) && after.act.slides.some((x) => x.startsWith('c1b')), after);
check('main event says "We only counted."', /We only counted/.test(after.act.mainEvent || ''), after.act.mainEvent);
const left = await p.evaluate(() => window.__review());
check(`Done hides every phrase not kept: review memory holds only the kept one (${left.join(',')})`, left.length === 1 && left[0] === 'kept', left);
// ---- 3. the share card's word stats: opt-in, default off, swears need a second toggle and stay censored
await p.keyboard.press('End'); await p.waitForTimeout(3500);
const w0 = await p.evaluate(() => ({ btn: !document.getElementById('words').hidden, extra: window.__act().shareExtra.length }));
check('share: word stats are offered and off by default', w0.btn && w0.extra === 0, w0);
await p.focus('#words'); await p.keyboard.press('Enter'); await p.waitForTimeout(200);
const opts = await p.evaluate(() => [...document.querySelectorAll('#wordstats [data-id]')].map((x) => x.dataset.id));
check('no swear stat until the second toggle', !opts.some((x) => /swear/.test(x)), opts);
await p.focus('#wordstats [data-id]'); await p.keyboard.press('Space'); await p.waitForTimeout(200);
const hasSwear = await p.evaluate(() => !!document.querySelector('#wordstats [data-swear]'));
if (hasSwear) {
  await p.focus('#wordstats [data-swear]'); await p.keyboard.press('Space'); await p.waitForTimeout(200);
  const sw = await p.evaluate(() => [...document.querySelectorAll('#wordstats [data-id]')].map((x) => x.parentElement.textContent));
  const swLabels = sw.filter((x) => /swear/i.test(x));
  check(`with the second toggle, swear stats appear censored only (${swLabels.join(' | ')})`, swLabels.length > 0 && swLabels.every((x) => /\*\*\*/.test(x) || !/\(/.test(x)) && !/fuck|shit|damn/i.test(sw.join(' ')), sw);
} else check('no swear stats in this profile: no second toggle offered', !opts.some((x) => /swear/.test(x)));
check('no share caption in the demo (the bank’s own rule)', !(await p.evaluate(() => document.querySelector('#wordstats [data-caption]'))));
const w1 = await p.evaluate(() => window.__act().shareExtra);
await p.waitForTimeout(300);
const cardText = await p.evaluate(() => [...document.querySelectorAll('#frame text')].map((t) => t.textContent).join(' | '));
check(`a picked word stat lands on the card (${w1.map((x) => x.label).join(', ')})`, w1.length === 1 && cardText.includes(w1[0].label.split(' (')[0].slice(0, 6)), { w1, cardText: cardText.slice(0, 300) });
const pub = w1.map((x) => x.label.toLowerCase()).join(' | ');
const leaked = PRIV.filter((t) => cardText.toLowerCase().includes(t) && !pub.includes(t)); // a public lexicon label may share words ("Still failing")
check(`no private phrase on the card (${PRIV.length} fixture terms checked)`, PRIV.length > 0 && leaked.length === 0, { leaked, cardText: cardText.slice(0, 200) });
await p.close();
// ---- 4. hide all → the act plays without a phrase of the year
p = await open('&consent=1'); await play(p); await goTo(p, 'phrases'); await p.waitForSelector('[data-hideall]', { timeout: 15000 });
await p.focus('[data-hideall]'); await p.keyboard.press('Enter'); await p.waitForTimeout(200);
const ha = await p.evaluate(() => ({ text: document.getElementById('drawer').innerText, done: document.querySelector('[data-done]')?.textContent }));
check('Hide all: one tap, everything gone', /All hidden/.test(ha.text) && /Play the film/.test(ha.done), ha);
await p.waitForFunction(() => /All hidden/.test(document.getElementById('drawer').innerText));
await p.focus('[data-done]'); await p.keyboard.press('Enter'); await p.waitForTimeout(600);
check('…and no phrase-of-the-year slide', !(await p.evaluate(() => window.__ids())).includes('c1b'));
await p.close();
// ---- 4b. skip past the drawer (→ twice, one phrase revealed, nothing decided): everything is hidden
p = await open('&consent=1'); await play(p); await goTo(p, 'phrases'); await p.waitForSelector('.chip__reveal', { timeout: 15000 });
await p.focus('.chip__reveal'); await p.keyboard.press('Enter'); await p.waitForSelector('.chip__hide');
await p.keyboard.press('Escape'); await p.evaluate(() => document.activeElement?.blur());
for (let k = 0; k < 3 && (await p.evaluate(() => window.__slide())) === 'phrases'; k++) { await p.keyboard.press('ArrowRight'); await p.waitForTimeout(400); }
const sk = await p.evaluate(async () => ({ slide: window.__slide(), left: await window.__review(), ids: window.__ids(), drawerText: document.getElementById('drawer').hidden ? '' : document.getElementById('drawer').innerText }));
check('→ past the drawer: Hide is the default (nothing left in review, no phrase slide, drawer closed)', sk.slide !== 'phrases' && sk.left.length === 0 && !sk.ids.includes('c1b') && !sk.drawerText, sk);
await p.close();
// ---- 5. presentation mode: no drawer, no swear jar (the word fallback plays)
p = await open('&consent=1&presentation');
const pres = await p.evaluate(() => ({ ids: window.__ids(), act: window.__act() }));
check('presentation mode: no drawer, no jar (fallback plays)', !pres.ids.includes('phrases') && !pres.act.slides.some((x) => /swear/.test(x)) && pres.act.slides.some((x) => /^c4:/.test(x)), pres.act.slides);
await p.close();
// ---- 6. no content: the act is skipped, "We didn't look." stays
p = await open('&nocontent');
const nc = await p.evaluate(() => ({ ids: window.__ids(), act: window.__act(), seal: document.getElementById('seal').hidden }));
check('nocontent: no seal, no act, no drawer', nc.seal && !nc.ids.some((x) => /^c\d|phrases/.test(x)) && !nc.act.on, nc);
await p.close();
await b.close();
console.log(JSON.stringify({ layout: `${W}x${H}`, query: ai('query', 'fixture=night-owl'), passed: log.filter((x) => x.ok).length, of: log.length, failed: log.filter((x) => !x.ok), checks: log.map((x) => `${x.ok ? 'PASS' : 'FAIL'} ${x.name}`), errs: errs.slice(0, 8) }, null, 1));
