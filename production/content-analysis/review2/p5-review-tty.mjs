// Re-review probe 5: the terminal phrase review under hostile or sloppy input, with fake TTY streams.
// Synthetic only (demo report + planted candidates). Usage: node production/content-analysis/review2/p5-review-tty.mjs
//
// FIXES-2.md: adapted to the round-2 review UI. The original probe matched the old prompt text ("Hidden …",
// "K to keep") and answered every prompt instantly, so against the new UI it never answered and every case hung.
// Same seven cases; the answers now (a) match the new prompts, (b) come 350 ms after a reveal, like a person reading,
// unless the case is about speed, and (c) model a held key as a stream of repeats every 30 ms. Cases 3b, 3c and 8 are
// new. Every prompt now ignores keys for 300 ms (restarted by each key), so answers to hidden prompts also come after
// 350 ms. The original output is in runs-before/p5-review-tty.txt.
import { PassThrough } from 'node:stream';
import { getDemoReport } from '../review/build/src/analytics/demo-fixtures.js';
import { reviewTerminalPhrases } from '../review/build/src/cli/terminal.js';

const term = v => ({ term: v, count: 20, sessions: 8, days: 5 });
const TERMS = ['cobalt boundary', 'parser cleanup', 'harbour deploy', 'quokka invoice', 'ledger sweep'];
const HIDDEN = 'Space or Enter reveals it';
const REVEALED = 'K keeps it';
function draft() {
  const r = getDemoReport('night-owl');
  r.content.private = { localOnly: true, reviewRequired: true, phrases: TERMS.map(term), words: [], openers: [] };
  return r;
}
// answer(chunk) -> undefined | key | { key, after?: ms, repeat?: count, every?: ms }
function fake(answer) {
  const input = Object.assign(new PassThrough(), { isTTY: true, isRaw: false, setRawMode(m) { this.isRaw = m; return this; } });
  const chunks = [];
  const timers = new Set();
  const later = (fn, ms) => { const t = setTimeout(() => { timers.delete(t); fn(); }, ms); timers.add(t); };
  const output = {
    isTTY: true,
    write(c) {
      chunks.push(c);
      const a = answer(c, chunks);
      if (a === undefined) return true;
      const { key, after = 0, repeat = 1, every = 30 } = typeof a === 'string' ? { key: a } : a;
      for (let i = 0; i < repeat; i++) later(() => { if (!input.destroyed && !input.writableEnded) input.write(key); }, after + i * every);
      return true;
    },
  };
  const stop = () => { for (const t of timers) clearTimeout(t); timers.clear(); };
  return { t: { input, output }, input, chunks, stop };
}
const keptTerms = k => k ? [...k.phrases, ...k.words, ...k.openers].map(x => x.term) : [];
const revealedIn = chunks => TERMS.filter(x => chunks.some(c => c.includes(`    ${x}\n`)));
const race = (p, ms) => Promise.race([p.then(v => ({ v }), e => ({ e: e.message })), new Promise(r => setTimeout(() => r({ hang: true }), ms))]);
const screens = chunks => ({ altOn: chunks.some(c => c.includes('\x1b[?1049h')), altOffLast: chunks.findLastIndex(c => c.includes('\x1b[?1049l')) >= chunks.findLastIndex(c => TERMS.some(x => c.includes(x))) });
const human = { after: 350 };

// 1. Ctrl+C right after the second reveal.
{
  let n = 0;
  const { t, input, chunks, stop } = fake(c => c.includes(HIDDEN) ? { key: ' ', ...human } : c.includes(REVEALED) ? (++n === 2 ? '\x03' : { key: 'k', ...human }) : undefined);
  const r = await race(reviewTerminalPhrases(draft(), t), 4000); stop();
  console.log('1 Ctrl+C mid-review          ->', JSON.stringify(r).slice(0, 80), '| raw restored:', input.isRaw === false, '| main screen restored:', screens(chunks).altOffLast, '| revealed so far:', revealedIn(chunks).join(', '));
}
// 2. A paste of "kkkkkkkkkk" in one chunk at the first hidden prompt, then Enter for everything else.
{
  let first = true;
  const { t, chunks, stop } = fake(c => c.includes(HIDDEN) ? (first ? (first = false, { key: 'kkkkkkkkkk', ...human }) : { key: '\r', ...human }) : c.includes(REVEALED) ? { key: '\r', ...human } : undefined);
  const p = reviewTerminalPhrases(draft(), t);
  // The paste arrives as one burst and answers nothing; a fresh Enter 1.5 s later does (it reveals, then Enter hides).
  setTimeout(() => t.input.write('\r'), 1500);
  const r = await race(p, 8000); stop();
  console.log('2 pasted "kkkkkkkkkk"        -> kept:', JSON.stringify(keptTerms(r.v)), '| revealed:', revealedIn(chunks).length);
}
// 3. Holding K from the start (auto-repeat every 30 ms for 1.5 s), then H for every candidate after release.
{
  let started = false;
  const { t, stop } = fake(c => (c.includes(HIDDEN) && !started) ? (started = true, { key: 'k', repeat: 50 }) : c.includes(HIDDEN) ? { key: 'h', ...human } : undefined);
  const p = reviewTerminalPhrases(draft(), t);
  setTimeout(() => t.input.write('h'), 50 * 30 + 400); // released, then a fresh H for the first candidate
  const r = await race(p, 8000); stop();
  console.log('3 held K (auto-repeat)       -> kept:', keptTerms(r.v).length, 'of', TERMS.length, JSON.stringify(r.v ? 'finished' : r).slice(0, 40));
}
// 3b. Space to reveal, then K held from 20 ms after the reveal for 1.5 s, then H after 400 ms of quiet.
{
  const { t, stop } = fake(c => c.includes(HIDDEN) ? { key: ' ', ...human } : c.includes(REVEALED) ? { key: 'k', after: 20, repeat: 50 } : undefined);
  const p = reviewTerminalPhrases(draft(), t);
  const timer = setInterval(() => t.input.write('h'), 700);
  const r = await race(p, 15000); clearInterval(timer); stop();
  console.log('3b reveal, then K held       -> kept:', keptTerms(r.v).length, 'of', TERMS.length, JSON.stringify(r.v ? 'finished' : r).slice(0, 40));
}
// 3c. Holding Enter (auto-repeat for 3 s) from the first prompt: every repeat lands inside the prompt guard and
// restarts it, so nothing is revealed or kept while the key is held. Expected: still waiting at the timeout.
{
  let started = false;
  const { t, chunks, stop } = fake(c => (c.includes(HIDDEN) && !started) ? (started = true, { key: '\r', repeat: 100 }) : undefined);
  const r = await race(reviewTerminalPhrases(draft(), t), 5000); stop();
  console.log('3c held Enter                ->', JSON.stringify(r), '| candidates revealed:', revealedIn(chunks).length, '| kept: 0 (nothing returned)');
  t.input.emit('keypress', '\x03', { ctrl: true, name: 'c' });
}
// 4. Parent cancel (AbortSignal) while waiting for a key.
{
  const ac = new AbortController();
  const { t, input, chunks, stop } = fake(c => { if (c.includes(REVEALED)) setTimeout(() => ac.abort(new Error('SCAN_CANCELLED')), 10); return c.includes(HIDDEN) ? { key: ' ', ...human } : undefined; });
  const r = await race(reviewTerminalPhrases(draft(), { ...t, signal: ac.signal }), 2000); stop();
  console.log('4 abort signal mid-review    ->', JSON.stringify(r).slice(0, 80), '| raw restored:', input.isRaw === false, '| main screen restored:', screens(chunks).altOffLast);
}
// 5. The terminal goes away (input stream ends) while a candidate is revealed.
{
  const { t, input, chunks, stop } = fake(c => { if (c.includes(REVEALED)) setImmediate(() => input.end()); return c.includes(HIDDEN) ? { key: ' ', ...human } : undefined; });
  const r = await race(reviewTerminalPhrases(draft(), t), 1500); stop();
  console.log('5 input ends mid-review      ->', JSON.stringify(r).slice(0, 80), '| raw mode still on:', input.isRaw === true, '| main screen restored:', screens(chunks).altOffLast);
  input.destroy();
}
// 6. Everything hidden after reveal: where do the revealed terms go?
{
  const { t, chunks, stop } = fake(c => c.includes(HIDDEN) ? { key: ' ', ...human } : c.includes(REVEALED) ? { key: 'h', ...human } : undefined);
  const r = await race(reviewTerminalPhrases(draft(), t), 6000); stop();
  const s = screens(chunks);
  const after = chunks.slice(chunks.findLastIndex(c => c.includes('\x1b[?1049l'))).join('');
  console.log('6 reveal then hide all       -> kept:', keptTerms(r.v).length, '| terms written only on the alternate screen:', s.altOn && s.altOffLast,
    '| terms after leaving it:', TERMS.filter(x => after.includes(x)).length, '| summary:', JSON.stringify(after.replace(/\x1b\[\?1049l/, '').trim()));
}
// 7. Arrow keys / Escape at the hidden prompt, then K at the reveal prompt.
{
  let step = 0;
  const { t, stop } = fake(c => c.includes(HIDDEN) ? (step++ === 0 ? { key: '\x1b[A', ...human } : { key: 'h', ...human }) : c.includes(REVEALED) ? { key: 'k', ...human } : undefined);
  const r = await race(reviewTerminalPhrases(draft(), t), 4000); stop();
  console.log('7 arrow-up then K            -> kept:', JSON.stringify(keptTerms(r.v)));
}
// 8. Control: a deliberate reveal and a fresh K after 350 ms keeps exactly that term.
{
  let first = true;
  const { t, stop } = fake(c => c.includes(HIDDEN) ? (first ? (first = false, { key: ' ', ...human }) : { key: 'h', ...human }) : c.includes(REVEALED) ? { key: 'k', ...human } : undefined);
  const r = await race(reviewTerminalPhrases(draft(), t), 4000); stop();
  console.log('8 control: reveal, read, K   -> kept:', JSON.stringify(keptTerms(r.v)));
}
process.exit(0);
