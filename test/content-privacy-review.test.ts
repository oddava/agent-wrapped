// Regression tests for production/content-analysis/review/PRIVACY-REVIEW.md (H1, H3, L2, L3) and
// review2/RE-REVIEW.md (R1, R7, R8, R9, I1, I2). Synthetic data only.
import assert from 'node:assert/strict';
import { fork, spawnSync } from 'node:child_process';
import { promises as fs } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { PassThrough } from 'node:stream';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { getDemoReport } from '../src/analytics/demo-fixtures.js';
import { ContentAnalyzer } from '../src/analytics/content/analyzer.js';
import { splitProse } from '../src/analytics/content/classify.js';
import { PhraseReview } from '../src/cli/phrase-review.js';
import { reviewTerminalPhrases, serializeExport } from '../src/cli/terminal.js';
import type { PhraseReviewTerminal } from '../src/cli/terminal.js';
import type { WrappedReport } from '../src/report/types.js';
import { validateContentChapter } from '../src/report/validators.js';

const term = (value: string) => ({ term: value, count: 20, sessions: 8, days: 5 });
const word = (value: string) => ({ ...term(value), agentCountAtMost: 0, g2: 20 });
const HIDDEN = 'Space or Enter reveals it';
const REVEALED = 'K keeps it';
const GUARD = 60;
const wait = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

function draft(): WrappedReport {
  const report = getDemoReport('night-owl');
  report.content!.private = {
    localOnly: true, reviewRequired: true,
    phrases: [term('cobalt boundary'), term('cobalt boundary check'), term('parser cleanup'), term('the vault'), term('fix the parser')],
    words: [word('boundary'), word('vault'), word('parser')],
    openers: [term('cobalt')],
  };
  return report;
}
const ALL_TERMS = ['cobalt boundary', 'cobalt boundary check', 'parser cleanup', 'the vault', 'fix the parser', 'boundary', 'vault', 'parser', 'cobalt'];

// A fake TTY: answers each prompt the review writes, so the test sees exactly what a person would see. An answer is
// a key, or { key, after, repeat, every } to model a person reading (after) or a held key (repeat every N ms).
type Answer = string | { key: string; after?: number; repeat?: number; every?: number } | undefined;
function fakeTerminal(answer: (chunk: string) => Answer, guardMs = GUARD) {
  const input = Object.assign(new PassThrough(), {
    isTTY: true, isRaw: false,
    setRawMode(this: { isRaw: boolean }, mode: boolean) { this.isRaw = mode; return this; },
  });
  const chunks: string[] = [];
  const timers = new Set<NodeJS.Timeout>();
  const output = {
    isTTY: true,
    write(chunk: string) {
      chunks.push(chunk);
      const a = answer(chunk);
      if (a === undefined) return true;
      const { key, after = 0, repeat = 1, every = 10 } = typeof a === 'string' ? { key: a } : a;
      for (let i = 0; i < repeat; i++) {
        const timer = setTimeout(() => { timers.delete(timer); if (!input.writableEnded) input.write(key); }, after + i * every);
        timers.add(timer);
      }
      return true;
    },
  };
  const stop = () => { for (const timer of timers) clearTimeout(timer); };
  return { terminal: { input, output, guardMs } as unknown as PhraseReviewTerminal, chunks, input, stop };
}
const read = { after: GUARD * 3 };
const keptTerms = (kept: Awaited<ReturnType<typeof reviewTerminalPhrases>>) =>
  kept ? [...kept.phrases, ...kept.words, ...kept.openers].map(row => row.term) : [];

test('terminal review: count first, terms only on the alternate screen, K keeps, Enter hides, hides spread', async () => {
  const report = draft();
  const decisions: Record<string, string> = { 'cobalt boundary': 'h', 'parser cleanup': 'k', 'the vault': '\r', 'fix the parser': 'k', parser: 'K' };
  const { terminal, chunks, input } = fakeTerminal(chunk => {
    if (chunk.includes(HIDDEN)) return { key: ' ', ...read };
    if (!chunk.includes(REVEALED)) return undefined;
    const revealed = chunk.trim().split('\n')[0]!.trim();
    return { key: decisions[revealed] ?? '\r', ...read };
  });
  const kept = await reviewTerminalPhrases(report, terminal);
  assert.equal(input.isRaw, false);
  assert.equal(report.content?.private, undefined);
  assert.match(chunks[0]!, /^\n9 phrase candidates for review\.\n$/);
  const on = chunks.findIndex(chunk => chunk.includes('\x1b[?1049h'));
  const off = chunks.findIndex(chunk => chunk.includes('\x1b[?1049l'));
  assert.ok(on > 0 && off > on);
  chunks.forEach((chunk, index) => {
    if (index <= on || index >= off) for (const value of ALL_TERMS) assert.ok(!chunk.includes(value), `${value} outside the alternate screen`);
  });
  const hidden = chunks.filter(chunk => chunk.includes(HIDDEN));
  for (const chunk of hidden) for (const value of ALL_TERMS) assert.ok(!chunk.includes(value));
  assert.equal(hidden.length, 5);
  assert.match(chunks.at(-1)!, /^Kept 3 of 9 phrase candidates\. Hiding also removed 4 related candidates/);
  assert.deepEqual(kept, {
    localOnly: true, reviewRequired: true, phrases: [term('parser cleanup'), term('fix the parser')], words: [word('parser')], openers: [],
  });
  const exported = JSON.parse(serializeExport(report, kept)).content.private;
  assert.deepEqual(exported.phrases.map((row: { term: string }) => row.term), ['parser cleanup', 'fix the parser']);
  assert.deepEqual(JSON.parse(serializeExport(report)).content.private, undefined);
});

test('terminal review: a held K, a held Enter, a K held after a reveal and a pasted "k\\nk\\nk" keep nothing', async () => {
  // K held at every prompt (30 repeats, 10 ms apart): repeats inside the guard are dropped and restart it, so nothing
  // happens while the key is held. A fresh H after a quiet gap then hides the candidate.
  const heldK = fakeTerminal(chunk => (chunk.includes(HIDDEN) ? { key: 'k', repeat: 30, every: 10 } : undefined));
  const heldKRun = reviewTerminalPhrases(draft(), heldK.terminal);
  const nudgeK = setInterval(() => heldK.input.write('h'), 30 * 10 + GUARD * 3);
  assert.deepEqual(keptTerms(await heldKRun), []);
  clearInterval(nudgeK);
  heldK.stop();
  // Space reveals, then K auto-repeats from 5 ms after the reveal for 30 repeats, then H after a quiet gap.
  const heldAfter = fakeTerminal(chunk => chunk.includes(HIDDEN) ? { key: ' ', ...read }
    : chunk.includes(REVEALED) ? { key: 'k', after: 5, repeat: 30, every: 10 } : undefined);
  const pending = reviewTerminalPhrases(draft(), heldAfter.terminal);
  const nudge = setInterval(() => heldAfter.input.write('h'), 30 * 10 + GUARD * 3);
  const kept = await pending;
  clearInterval(nudge);
  heldAfter.stop();
  assert.deepEqual(keptTerms(kept), []);
  // Enter held from the first prompt: every repeat lands inside the guard and restarts it, so nothing is revealed.
  const heldEnter = fakeTerminal(chunk => (chunk.includes('Candidate 1 ') ? { key: '\r', repeat: 40, every: 10 } : undefined));
  const enterRun = reviewTerminalPhrases(draft(), heldEnter.terminal);
  await wait(40 * 10 + GUARD);
  heldEnter.input.emit('keypress', '\x03', { ctrl: true, name: 'c' });
  await assert.rejects(enterRun, /SCAN_CANCELLED/);
  heldEnter.stop();
  // A paste of "k\nk\nk" arrives as one burst: every key in it is dropped, so it answers nothing. A fresh H later does.
  let first = true;
  const paste = fakeTerminal(chunk => chunk.includes(HIDDEN) ? (first ? (first = false, { key: 'k\nk\nk', ...read }) : { key: 'h', ...read }) : undefined);
  const pasteRun = reviewTerminalPhrases(draft(), paste.terminal);
  await wait(GUARD * 6);
  assert.equal(paste.chunks.filter(chunk => chunk.includes(HIDDEN)).length, 1, 'the paste answered nothing');
  paste.input.write('h');
  assert.deepEqual(keptTerms(await pasteRun), []);
  assert.ok(!paste.chunks.some(chunk => chunk.includes(REVEALED)));
});

test('terminal review restores raw mode and the main screen on Ctrl+C, end of input, close and abort', async () => {
  const restored = (chunks: string[], input: { isRaw: boolean }) =>
    input.isRaw === false && chunks.findLastIndex(chunk => chunk.includes('\x1b[?1049l')) > chunks.findIndex(chunk => chunk.includes('\x1b[?1049h'));
  const ctrlC = fakeTerminal(chunk => chunk.includes(HIDDEN) ? { key: ' ', ...read } : chunk.includes(REVEALED) ? '\x03' : undefined);
  await assert.rejects(reviewTerminalPhrases(draft(), ctrlC.terminal), /SCAN_CANCELLED/);
  assert.ok(restored(ctrlC.chunks, ctrlC.input));
  const ended = fakeTerminal(chunk => { if (chunk.includes(REVEALED)) setImmediate(() => ended.input.end()); return chunk.includes(HIDDEN) ? { key: ' ', ...read } : undefined; });
  await assert.rejects(reviewTerminalPhrases(draft(), ended.terminal), /SCAN_CANCELLED/);
  assert.ok(restored(ended.chunks, ended.input));
  const closed = fakeTerminal(chunk => { if (chunk.includes(HIDDEN)) setImmediate(() => closed.input.destroy()); return undefined; });
  await assert.rejects(reviewTerminalPhrases(draft(), closed.terminal), /SCAN_CANCELLED/);
  assert.ok(restored(closed.chunks, closed.input));
  const controller = new AbortController();
  const aborted = fakeTerminal(chunk => { if (chunk.includes(REVEALED)) setImmediate(() => controller.abort()); return chunk.includes(HIDDEN) ? { key: ' ', ...read } : undefined; });
  await assert.rejects(reviewTerminalPhrases(draft(), { ...aborted.terminal, signal: controller.signal }), /SCAN_CANCELLED/);
  assert.ok(restored(aborted.chunks, aborted.input));
  const notTty = { input: Object.assign(new PassThrough(), { isTTY: false, isRaw: false, setRawMode() { return this; } }),
    output: { isTTY: true, write: () => true } } as unknown as PhraseReviewTerminal;
  await assert.rejects(reviewTerminalPhrases(draft(), notTty), /PHRASE_REVIEW_REQUIRES_TTY/);
});

test('a piped "k\\nk\\nk" to --include-private-phrases is refused before any scan', async t => {
  const root = await fs.mkdtemp(join(tmpdir(), 'coauthored-content-test-'));
  t.after(() => fs.rm(root, { recursive: true, force: true }));
  const cli = fileURLToPath(new URL('../src/cli/index.js', import.meta.url));
  const run = spawnSync(process.execPath, [cli, '--demo', 'night-owl', '--inspect-report', '--include-private-phrases'],
    { input: 'k\nk\nk\n', encoding: 'utf8', timeout: 30_000, env: { ...process.env, HOME: root, USERPROFILE: root, TEMP: root, TMP: root } });
  assert.equal(run.status, 1);
  assert.equal(run.stdout, '');
  assert.match(run.stderr, /requires an interactive terminal review/);
});

test('an orphaned ingest worker exits when its parent goes away', async t => {
  const root = await fs.mkdtemp(join(tmpdir(), 'coauthored-content-test-'));
  t.after(() => fs.rm(root, { recursive: true, force: true }));
  // A middle process forks the real worker, reports its pid, then dies without cleanup.
  const middle = join(root, 'middle.mjs');
  const worker = fileURLToPath(new URL('../src/ingest/worker.js', import.meta.url));
  await fs.writeFile(middle, `import { fork } from 'node:child_process';\n` +
    `const child = fork(${JSON.stringify(worker)}, [], { stdio: ['ignore', 'ignore', 'ignore', 'ipc'] });\n` +
    `child.once('spawn', () => { process.send(child.pid); setTimeout(() => process.exit(0), 200); });\n`);
  const parent = fork(middle, [], { stdio: ['ignore', 'ignore', 'ignore', 'ipc'] });
  const pid = await new Promise<number>(resolve => parent.once('message', value => resolve(value as number)));
  await new Promise(resolve => parent.once('exit', resolve));
  const alive = () => { try { process.kill(pid, 0); return true; } catch { return false; } };
  for (let i = 0; i < 50 && alive(); i++) await wait(100);
  if (alive()) process.kill(pid, 'SIGKILL');
  assert.equal(alive(), false);
});

test('hiding a word removes every phrase that contains it, and nothing is kept unless revealed first', () => {
  const report = draft();
  const review = new PhraseReview();
  review.take(report);
  const chips = review.list();
  assert.equal(review.keep(chips[0]!.id), false);
  const ids = new Map(chips.map(chip => [review.reveal(chip.id)!.term, chip.id]));
  for (const id of ids.values()) review.keep(id);
  assert.ok(review.hide(ids.get('parser')!));
  assert.ok(review.hide(ids.get('cobalt')!));
  const kept = review.withKept(report).content?.private;
  assert.deepEqual(kept?.phrases.map(row => row.term), ['the vault']);
  assert.deepEqual(kept?.words.map(row => row.term), ['boundary', 'vault']);
  review.clear();
  assert.deepEqual(review.list(), []);
});

test('interrupt markers never count as the user, even inside a message with other prose', () => {
  const analyzer = new ContentAnalyzer();
  for (let s = 0; s < 6; s++) {
    for (const text of ['[Request interrupted by user]', '[Request interrupted by user for tool use]',
      'please stop\n[Request interrupted by user for tool use]', '<turn_aborted>\nThe user interrupted the previous turn.\n</turn_aborted>']) {
      analyzer.add({ ts: Date.UTC(2026, 2, 1 + s, 12), session: `i${s}`, role: 'user', text });
    }
  }
  const chapter = validateContentChapter(analyzer.finish());
  assert.equal(chapter.style.prompts, 6);
  assert.doesNotMatch(JSON.stringify(chapter), /interrupted/i);
  assert.deepEqual(splitProse('<turn_aborted>The user interrupted.</turn_aborted>').prose, []);
});

test('a word next to a redaction marker is vetoed from open vocabulary for the whole run', () => {
  const analyzer = new ContentAnalyzer();
  for (let i = 0; i < 12; i++) {
    analyzer.add({ ts: Date.UTC(2026, 2, i + 1, 12), session: `m-${i}`, role: 'user', text: 'please check the cobalt boundary again' });
  }
  assert.ok(analyzer.finish().private?.phrases.some(phrase => phrase.term === 'cobalt boundary'));
  analyzer.add({ ts: Date.UTC(2026, 2, 20, 12), session: 'mark', role: 'user', text: 'mail jane.doe@example.com cobalt now' });
  assert.doesNotMatch(JSON.stringify(analyzer.finish().private ?? {}), /\bcobalt\b/);
});

// R2/H3: the reviewer's identifier shapes (p3, p3c). The path or identifier appears once; the codename is then typed
// in 12 ordinary prompts over 6 days. None of it may become a candidate.
test('the neighbour veto learns every word of paths, file names, hosts, emails and tool or session identifiers', () => {
  const plant = (analyzer: ContentAnalyzer, codename: string) => {
    for (let s = 0; s < 12; s++) {
      analyzer.add({ ts: Date.UTC(2026, 2, 1 + s % 6, 12, s), session: `c${s}`, role: 'user', text: `can you check the ${codename} deploy again` });
    }
  };
  const probes: Array<[string, string, string]> = [
    ['zephyr', 'user', 'look at /srv/acme-zephyr-portal/ now'],
    ['zephyr', 'user', 'look at /srv/acme_zephyr_portal/ now'],
    ['zephyr', 'user', 'look at /srv/acme.zephyr.portal/ now'],
    ['zephyr', 'user', 'look at /srv/Acme Zephyr Portal/main now'],
    ['freight', 'user', 'see C:\\Clients\\Quokka Freight Ltd\\plan please'],
    ['zephyr', 'user', 'see ..\\acme-zephyr-api\\src please'],
    ['freight', 'user', 'open C:\\Users\\John Q. Public\\Quokka Freight Ltd\\plan please'],
    ['zephyr', 'user', 'push org/acme-zephyr-api now'],
    ['zephyr', 'user', 'please open zephyr_billing.py now'],
    ['zephyr', 'user', 'deploy to zephyr.acme.io now'],
    ['priya', 'user', 'cc priya.raman@acme.io on this'],
    ['priya', 'user', 'cc priya@acmé.com on this'],
    ['zephyr', 'agent', 'I updated `src/acmeZephyrPortal/index.ts` for you.'],
    ['zephyr', 'user', 'ship it zephyr👍🏽 thanks'],
  ];
  for (const [codename, role, text] of probes) {
    const analyzer = new ContentAnalyzer();
    plant(analyzer, codename);
    assert.ok(JSON.stringify(analyzer.finish().private ?? {}).includes(codename), `control: ${codename} is a candidate`);
    analyzer.add({ ts: Date.UTC(2026, 2, 20, 12), session: 'path', role: role as 'user' | 'agent', text });
    assert.doesNotMatch(JSON.stringify(analyzer.finish().private ?? {}), new RegExp(`\\b${codename}\\b`), text);
  }
  for (const [kind, text] of [['path', '/home/dev/Acme Zephyr Portal'], ['text', 'cat "/srv/acme-zephyr/app.ts" | grep x']] as const) {
    const analyzer = new ContentAnalyzer();
    plant(analyzer, 'zephyr');
    analyzer.learnIdentifiers(text, kind);
    assert.doesNotMatch(JSON.stringify(analyzer.finish().private ?? {}), /\bzephyr\b/, text);
  }
});

test('R7: skin tones fold to the base emoji; flags and the script mix stay out of every export', () => {
  const analyzer = new ContentAnalyzer();
  for (let s = 0; s < 4; s++) {
    analyzer.add({ ts: Date.UTC(2026, 2, 1 + s, 12), session: `e${s}`, role: 'user', text: 'thanks 👍🏿 nice 🇮🇱 ok 🏳️‍🌈 привет мир hello' });
  }
  const chapter = validateContentChapter(analyzer.finish());
  const glyphs = chapter.emoji.user.map(row => row.emoji);
  assert.ok(glyphs.includes('👍') && !glyphs.some(glyph => /[\u{1F3FB}-\u{1F3FF}]/u.test(glyph)));
  assert.ok(glyphs.includes('🇮🇱') && Object.keys(chapter.style.scripts).length > 1, 'kept locally');
  const report = getDemoReport('night-owl');
  report.content = { ...report.content!, emoji: chapter.emoji, style: { ...report.content!.style, scripts: chapter.style.scripts } };
  const exported = JSON.parse(serializeExport(report)).content;
  assert.deepEqual(exported.emoji.user.map((row: { emoji: string }) => row.emoji), ['👍']);
  assert.deepEqual(exported.style.scripts, {});
  assert.deepEqual(exported.combos.thanksByLanguage, {});
  assert.equal(exported.safety, undefined);
});

test('R8: a skipped message suppresses phrase candidates, says so in the receipt and in the terminal review', async () => {
  const analyzer = new ContentAnalyzer();
  for (let s = 0; s < 12; s++) {
    analyzer.add({ ts: Date.UTC(2026, 2, 1 + s % 6, 12, s), session: `c${s}`, role: 'user', text: 'can you check the cobalt deploy again' });
  }
  analyzer.add({ ts: Date.UTC(2026, 2, 20), session: 'long', role: 'agent', text: Array(600).fill('This is ordinary explanatory prose about the design.').join('\n') });
  const chapter = validateContentChapter(analyzer.finish());
  assert.equal(chapter.private, undefined);
  assert.equal(chapter.receipt.tokenLimitMessagesSkipped, 1);
  assert.equal(chapter.receipt.phraseCandidatesSuppressed, true);
  const report = getDemoReport('night-owl');
  report.content = chapter;
  report.receipt = { ...report.receipt, content: chapter.receipt };
  const { terminal, chunks } = fakeTerminal(() => undefined);
  assert.equal(await reviewTerminalPhrases(report, terminal), undefined);
  assert.match(chunks.join(''), /Phrase review unavailable for this run/);
  assert.equal(JSON.parse(serializeExport(report)).receipt.content.phraseCandidatesSuppressed, true);
});

test('I1: known injected harness texts never count as the user, flag or no flag', () => {
  const analyzer = new ContentAnalyzer();
  for (let s = 0; s < 6; s++) {
    for (const text of [
      'This session is being continued from a previous conversation that ran out of context. why why why please',
      'Caveat: The messages below were generated by the user while running local commands. why why please',
      'Base directory for this skill: /x\n\nwhy why please',
      'Another language model started to solve this problem and produced a summary. why please',
      'This is the Gemini CLI. We are setting up the context for our chat. why please',
    ]) analyzer.add({ ts: Date.UTC(2026, 2, 1 + s, 12), session: `i${s}`, role: 'user', text });
  }
  const chapter = validateContentChapter(analyzer.finish());
  assert.equal(chapter.style.prompts, 0);
  assert.equal(chapter.receipt.injectedMessagesSkipped, 30);
  assert.ok(!chapter.lexicon.some(row => row.id === 'why' || row.id === 'please'));
});
