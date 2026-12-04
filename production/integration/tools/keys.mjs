// Ported from prototypes/round2-stories/tools for the built app (src/web film): --url <served dist/demo> --profile <fixture>.
// Keyboard + pointer operation on the live page (real AudioContext). node tools/keys.mjs [--portrait] [--query x]
import { chromium } from 'playwright';
const BASE = (process.argv.includes('--url') ? process.argv[process.argv.indexOf('--url') + 1] : process.env.FILM_URL || 'http://127.0.0.1:5370').replace(/\/$/, '');
const PROFILE = process.argv.includes('--profile') ? process.argv[process.argv.indexOf('--profile') + 1] : 'night-owl';

const ai = (k, d) => { const i = process.argv.indexOf('--' + k); return i >= 0 ? process.argv[i + 1] : d; };
const portrait = process.argv.includes('--portrait');
const [W, H] = portrait ? [390, 844] : [1440, 900];
const b = await chromium.launch({ channel: 'chromium', headless: true });
const p = await b.newPage({ viewport: { width: W, height: H }, hasTouch: portrait });
const errs = [];
p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
await p.goto(`${BASE}/demo.html?profile=${PROFILE}&hooks${ai('query', '') ? '&' + ai('query', '') : ''}`);
await p.waitForFunction(() => document.activeElement?.dataset?.act === 'start', null, { timeout: 30000 });
const S = () => p.evaluate(() => ({ slide: window.__slide(), idx: window.__state.idx, tau: +window.__tau().toFixed(3), paused: window.__state.paused, muted: window.__state.muted, holding: window.__state.holding, quiz: JSON.stringify(window.__state.quiz.reaction), bank: window.__bank || null, focus: document.activeElement?.className || document.activeElement?.id || document.activeElement?.tagName, live: document.getElementById('live').textContent }));
const log = [];
const check = (name, ok, detail) => { log.push({ name, ok: !!ok, detail }); };
await p.keyboard.press('Enter'); // "Play with sound" (focused)
await p.waitForFunction(() => window.__state.started && window.__tau() > 0.5, null, { timeout: 30000 });
let s = await S(); check('starts on slide 1 with audio clock', s.idx === 0 && s.tau > 0.5, s);
const st0 = await p.evaluate(() => window.__settle());
await p.keyboard.press('ArrowRight'); await p.waitForTimeout(500);
s = await S(); check('→ mid-entrance jumps to held state (same slide)', s.idx === 0 && s.tau >= st0 - 0.05, { ...s, settle: st0 });
await p.keyboard.press('ArrowRight'); await p.waitForTimeout(600);
s = await S(); check('→ again advances', s.idx === 1, s);
await p.keyboard.press('p'); await p.waitForTimeout(150); const a = await S(); await p.waitForTimeout(1000); const a2 = await S();
check('P pauses (clock frozen)', a.paused && Math.abs(a2.tau - a.tau) < 0.03, [a.tau, a2.tau]);
await p.keyboard.press('p'); await p.waitForTimeout(1000); const a3 = await S();
check('P resumes', !a3.paused && a3.tau > a2.tau + 0.3, a3.tau);
await p.keyboard.press('m'); s = await S(); check('M mutes', s.muted, s.muted); await p.keyboard.press('m');
await p.keyboard.press('ArrowLeft'); await p.waitForTimeout(300); s = await S(); check('← goes back', s.idx === 0, s.idx);
await p.keyboard.press('Shift+Space'); await p.waitForTimeout(300); s = await S(); check('Shift+Space at the first slide replays it', s.idx === 0 && s.tau < 1.0, s.tau);
await p.keyboard.press('Space'); await p.keyboard.press('Space'); await p.waitForTimeout(300); s = await S(); check('Space advances (held, then next)', s.idx === 1, s.idx);

const ids = await p.evaluate(() => window.__ids()); const qi = ids.indexOf('quiz');
await p.keyboard.press('Home'); await p.waitForTimeout(400); for (let k = 0; k < qi; k++) { await p.keyboard.press('ArrowRight'); await p.keyboard.press('ArrowRight'); await p.waitForTimeout(450); }
await p.waitForTimeout(1400); s = await S(); check(`→ reaches the quiz (slide ${qi + 1} of ${ids.length})`, s.slide === 'quiz', s);
await p.waitForTimeout(2200); s = await S();
check('quiz waits (no auto-advance), first guess focused for keyboard users', s.slide === 'quiz' && /guess/.test(s.focus), s);
await p.waitForTimeout(6000); s = await S(); check('still waiting after 8 s', s.slide === 'quiz', s.tau);
const hintTxt = await p.evaluate(() => [...document.querySelectorAll('#frame text')].map((t) => t.textContent).find((x) => /Press 1|Tap a sign/.test(x)) || null); check(`the quiz hint shows for keyboard users ("${hintTxt}")`, hintTxt === 'Press 1–3', hintTxt);
const barState = await p.evaluate((qi) => document.querySelectorAll('.bar')[qi].dataset.state, qi); check('progress bar shows waiting', barState === 'wait', barState);
await p.keyboard.press('2'); await p.waitForTimeout(700); s = await S(); check('2 = TODO 600 h → low1 "Higher."', s.quiz.includes('low1') && s.slide === 'quiz', s);
await p.waitForTimeout(4500); s = await S(); check('after one low guess it waits for another', s.slide === 'quiz', s.tau);
const fb = await p.evaluate(() => document.activeElement?.dataset?.i); 
await p.keyboard.press('Tab'); const fb2 = await p.evaluate(() => document.activeElement?.className + ':' + document.activeElement?.dataset?.i);
await p.keyboard.press('Shift+Tab');
const focusedI = await p.evaluate(() => document.activeElement?.dataset?.i);
await p.keyboard.press('Enter'); await p.waitForTimeout(500); s = await S(); check(`Enter on a focused sign guesses (focused ${focusedI}; tab went to ${fb2})`, /low2|high/.test(s.quiz), s.quiz);
const t0 = Date.now(); await p.waitForFunction(() => window.__slide() === 'reveal', null, { timeout: 15000 }).catch(() => {});
s = await S(); check(`advances to reveal by itself after the verdict (${((Date.now() - t0) / 1000).toFixed(1)} s)`, s.slide === 'reveal', s.slide);
// pointer: hold to pause, quick tap = next, left third = back
const box = await p.evaluate(() => { const r = document.getElementById('stage').getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height }; });
await p.mouse.move(box.x + box.w * 0.7, box.y + box.h * 0.6); await p.mouse.down(); await p.waitForTimeout(300); const h1 = await S(); await p.waitForTimeout(700); const h2 = await S(); await p.mouse.up(); await p.waitForTimeout(150); const h3 = await S();
check('press and hold pauses, release resumes, no advance', h1.holding && Math.abs(h2.tau - h1.tau) < 0.03 && !h3.holding && h3.slide === 'reveal', [h1.tau, h2.tau, h3.slide]);
await p.mouse.click(box.x + box.w * 0.7, box.y + box.h * 0.6); await p.waitForTimeout(250); await p.mouse.click(box.x + box.w * 0.7, box.y + box.h * 0.6); await p.waitForTimeout(300);
s = await S(); check('quick taps right: held, then next', s.slide !== 'reveal' && ids.indexOf(s.slide) === ids.indexOf('reveal') + 1, s.slide);
await p.mouse.click(box.x + box.w * 0.15, box.y + box.h * 0.6); await p.waitForTimeout(300); s = await S(); check('tap left third goes back', s.slide === 'reveal', s.slide);
const hint = await p.evaluate(() => [...document.querySelectorAll('#frame text')].map((t) => t.textContent).filter((x) => /Press 1|Tap a sign/.test(x)));
await p.keyboard.press('End'); await p.waitForTimeout(3500); s = await S();
const replay = await p.evaluate(() => !document.getElementById('replay').hidden && !document.getElementById('save').hidden);
check('End → the share card holds and offers Save image + Replay', s.slide === 'share' && replay, s);
const saved = await p.evaluate(async () => { const b = await window.__saveCard(); const u8 = new Uint8Array(await b.arrayBuffer()); let str = ''; for (let i = 0; i < u8.length; i += 0x8000) str += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000)); return { size: b.size, b64: btoa(str), ...window.__saved }; });
if (ai('png', null)) (await import('node:fs')).writeFileSync(ai('png', null), Buffer.from(saved.b64, 'base64')); delete saved.b64;
check(`Save image makes a local ${saved.w}×${saved.h} PNG (${(saved.size / 1024).toFixed(0)} kB, no network)`, saved.size > 20000 && saved.w === 1080 && saved.h === 1920, saved);
await p.waitForTimeout(4000); s = await S(); check('the last slide never auto-advances', s.slide === 'share', s.tau);
const live = await p.evaluate(() => document.getElementById('live').textContent); check('aria-live announces the slide / the save', /Slide \d+ of \d+|Image saved/.test(live), live);
await p.click('#replay'); await p.waitForTimeout(300); s = await S(); check('Replay restarts', s.idx === 0, s.idx);
console.log(JSON.stringify({ layout: `${W}x${H}`, bank: s.bank, passed: log.filter((x) => x.ok).length, of: log.length, failed: log.filter((x) => !x.ok), checks: log.map((x) => `${x.ok ? 'PASS' : 'FAIL'} ${x.name}`), errs }, null, 1));
await b.close();
