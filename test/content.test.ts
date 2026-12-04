import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { ContentAnalyzer } from '../src/analytics/content/analyzer.js';
import { buildWrappedReport } from '../src/analytics/report-builder.js';
import type { NormalizedDataset } from '../src/ingest/types.js';
import { buildDemoContent, demoContentCorpus } from '../src/analytics/content/demo-corpus.js';
import { eligibleContentInsights } from '../src/report/content/insights.js';
import { EMOJI_NAMES } from '../src/report/content/emoji-names.js';
import { CATEGORIES, LEXICON_DISPLAY } from '../src/report/content/lexicons.js';
import { LEXICONS, LEXICON_HASHES, fold, validOpenTerm } from '../src/report/content/policy.js';
import { lintContentCopy, lintReportCopy } from '../src/report/copy-lint.js';
import type { DemoProfileId, WrappedReport } from '../src/report/types.js';
import { validateContentChapter, validateWrappedReport } from '../src/report/validators.js';
import { rng } from './content-corpus.js';

test('the five synthetic content fixtures match generated aggregates and their gates', () => {
  const profiles: DemoProfileId[] = ['night-owl', 'partial', 'polyglot', 'specialist', 'starter'];
  for (const id of profiles) {
    const report = validateWrappedReport(JSON.parse(readFileSync(`production/fixtures/${id}.json`, 'utf8')));
    assert.deepEqual(report.content, buildDemoContent(id, report.timezone), id);
  }
  assert.deepEqual(eligibleContentInsights(buildDemoContent('starter', 'UTC')), [25, 26]);
  const night = buildDemoContent('night-owl', 'UTC');
  assert.ok([22, 23, 0, 1, 2].includes(night.combos.swearPeakHour!), 'night owl swears late');
  assert.equal(night.combos.goOnStreak, 6);
  assert.equal(night.combos.goOnStreakTerm, 'continue');
  assert.equal(buildDemoContent('polyglot', 'UTC').emoji.user.length, 5);
  assert.equal(buildDemoContent('specialist', 'UTC').lexicon.find(c => c.id === 'please')?.total, 1);
});

test('synthetic fixtures are not templated: distinct category totals, a dominant catchphrase, heavy-tailed sessions', () => {
  for (const id of ['night-owl', 'partial', 'polyglot', 'specialist', 'starter'] as DemoProfileId[]) {
    const content = buildDemoContent(id, 'UTC');
    const totals = content.lexicon.map(row => row.total);
    assert.equal(new Set(totals).size, totals.length, `${id}: two categories share a total`);
    assert.deepEqual(buildDemoContent(id, 'UTC'), content, `${id}: deterministic`);
  }
  const agree = buildDemoContent('night-owl', 'UTC').lexicon.find(row => row.id === 'agent-agree')!.topTerms;
  assert.equal(agree[0]!.term, "you're absolutely right");
  assert.ok(agree[0]!.count >= 2 * agree[1]!.count, 'clearly the most used line');
  // Heavy tail: the busiest night-owl session holds several times the median session's prompts.
  const perSession = new Map<string, number>();
  for (const record of demoContentCorpus('night-owl', 'UTC')) {
    if (record.role === 'user') perSession.set(record.session, (perSession.get(record.session) ?? 0) + 1);
  }
  const sizes = [...perSession.values()].sort((a, b) => a - b);
  assert.ok(sizes.at(-1)! >= 3 * sizes[Math.floor(sizes.length / 2)]!, JSON.stringify(sizes));
});

test('lexicon phrases tokenize, censor round-trips, and version hashes identify the configured entries', () => {
  const segmenter = new Intl.Segmenter('und', { granularity: 'word' });
  const seen = new Set<string>();
  for (const category of CATEGORIES) {
    const preview = LEXICONS['lex-2026.1-preview'].get(category.id)!;
    for (const phrase of category.phrases) {
      const normalized = [...segmenter.segment(fold(phrase))].filter(s => s.isWordLike).map(s => s.segment).join(' ');
      assert.ok(normalized.length);
      const key = `${category.role}:${normalized}`;
      assert.ok(!seen.has(key), key);
      seen.add(key);
    }
    assert.equal(preview.shown.size > 0, true);
    if (category.censor) {
      for (const shown of preview.shown) assert.ok(!/\p{L}/u.test(shown.slice(1)));
    } else assert.deepEqual([...preview.shown], category.phrases);
  }
  for (const [version, lexicon] of Object.entries(LEXICONS)) {
    const list = [...lexicon.values()].map(({ shown: _, ...category }) => category);
    const hash = createHash('sha256').update(JSON.stringify(list)).digest('hex');
    assert.equal(hash, LEXICON_HASHES[version as keyof typeof LEXICONS]);
  }
  assert.equal(validOpenTerm('a damn thing', false), false);
  assert.equal(validOpenTerm('all of the', false), false);
  assert.equal(validOpenTerm('safe synthetic boundary', false), true);
  assert.equal(LEXICON_DISPLAY["you're absolutely right"], 'You’re absolutely right');
  assert.equal(LEXICON_DISPLAY['check the'], 'Check the…');
  assert.equal(EMOJI_NAMES['✅'], 'green check');
  assert.equal(EMOJI_NAMES['👩🏽‍💻'], 'woman technologist: medium skin tone');
});

test('headline counts stay exact beyond top five and mixed streaks omit the term', () => {
  const analyzer = new ContentAnalyzer();
  const ts = Date.UTC(2026, 1, 1, 12);
  const manyAgreements = 'Good catch. Great question. Great idea. Good point. Great point. Absolutely.';
  const manyGrades = 'Great job. Nice work. Awesome. Amazing. Love it. Well done.';
  for (let i = 0; i < 2; i++) {
    analyzer.add({ ts, session: 'agent', role: 'agent', text: manyAgreements });
    analyzer.add({ ts, session: 'user', role: 'user', text: manyGrades });
  }
  analyzer.add({ ts, session: 'agent', role: 'agent', text: "You're absolutely right. Perfect." });
  analyzer.add({ ts, session: 'user', role: 'user', text: 'Perfect.' });
  for (const [i, text] of ['continue', 'ok', 'ok', 'continue', 'next'].entries()) {
    analyzer.add({ ts: ts + i, session: 'streak', role: 'user', text });
  }
  const content = validateContentChapter(analyzer.finish());
  const agreement = content.lexicon.find(row => row.id === 'agent-agree')!;
  const userPraise = content.lexicon.find(row => row.id === 'praise')!;
  assert.ok(!agreement.topTerms.some(t => t.term.includes('absolutely right')));
  assert.equal(agreement.headline?.["you're absolutely right"], 1);
  assert.ok(!userPraise.topTerms.some(t => t.term === 'perfect'));
  assert.equal(userPraise.headline?.perfect, 1);
  assert.equal(content.lexicon.find(row => row.id === 'agent-confident')?.headline?.perfect, 1);
  assert.equal(content.combos.goOnStreak, 5);
  assert.equal(content.combos.goOnStreakTerm, null);
});

test('the internal lexicon preview enables translations while the English default still counts scripts', () => {
  const english = new ContentAnalyzer();
  const preview = new ContentAnalyzer({ previewLexicons: true });
  for (const analyzer of [english, preview]) {
    analyzer.add({ ts: Date.UTC(2026, 1, 1), session: 's', role: 'user', text: 'thanks merci спасибо' });
  }
  assert.deepEqual(validateContentChapter(english.finish()).combos.thanksByLanguage, { en: 1 });
  assert.equal(english.finish().style.scripts.Cyrillic, 1);
  assert.deepEqual(validateContentChapter(preview.finish()).combos.thanksByLanguage, { en: 1, fr: 1, ru: 1 });
});

test('strict content validation rejects untrusted keys, phrases, emoji, and altered receipts', () => {
  const original = buildDemoContent('polyglot', 'UTC');
  const cases: Array<(c: typeof original) => void> = [
    c => { Object.assign(c.style, { arbitrary: 'text' }); },
    c => { c.lexicon[0]!.topTerms[0]!.term = 'custom text'; },
    c => { c.emoji.user[0]!.emoji += 'hi'; },
    c => { c.emoji.user[0]!.name = 'arbitrary phrase'; },
    c => { c.lexicon[0]!.topTerms[0]!.display = 'arbitrary phrase'; },
    c => { c.combos.goOnStreakTerm = 'arbitrary term'; },
    c => { c.lexicon.find(row => row.id === 'agent-confident')!.headline!.excellent = 1; },
    c => { c.private!.phrases[0]!.term = 'unsafe_token'; },
    c => { c.private!.words[0]!.term = 'damn'; },
    c => { c.private!.phrases[0]!.term = 'a photo of the'; },
    c => { c.private!.openers[0]!.days = 1; },
    c => { c.lexicon[0]!.byHour.push(0); },
    c => { Object.assign(c.receipt, { rawBytesPersisted: 5 }); },
  ];
  for (const mutate of cases) {
    const copy = structuredClone(original);
    mutate(copy);
    assert.throws(() => validateContentChapter(copy), /INVALID_CONTENT_CHAPTER/);
  }
});

test('metadata joins use measured local spans, tool errors, root sessions and per-prompt tool calls', () => {
  const analyzer = new ContentAnalyzer();
  const hour = Date.UTC(2026, 1, 1, 22);
  const m = 60_000;
  const sessionId = 's';
  const harness = 'claude-code' as const;
  const base = { sessionId, harness };
  const session = { ...base, startTsMs: hour, endTsMs: hour + 65 * m, sourceCandidateId: 'rec_content',
    projectHmac: '', isSubagent: false };
  const data: NormalizedDataset = {
    year: 2026, timezone: 'UTC', sessions: [session],
    humanPrompts: [0, 15, 31, 65].map(offset => ({ ...base, tsMs: hour + offset * m })),
    agentRequests: [], compactions: [], interrupts: [],
    toolCalls: Array.from({ length: 13 }, (_, i) => ({ ...base, tsMs: hour + (i * 5 + 1) * m,
      toolFamily: 'execute', isError: i === 0, isSubagentSpawn: false })),
    summaries: [{
      candidateId: 'rec_content', harness, displayName: 'Claude Code', adapterVersion: '1.0.0',
      snapshotMethod: 'stream-readonly', filesSeen: 1, filesOk: 1, filesQuarantined: 0, linesSeen: 4, linesSkipped: 0,
      bytesRead: 900, earliestEventTsMs: hour, latestEventTsMs: hour + 65 * m, likelyRetentionTruncated: false,
      capabilities: {
        humanPromptTimestamps: 'present', agentRequestTimestamps: 'absent', tokenBreakdown: 'absent',
        cacheTokens: 'absent', reasoningTokens: 'absent', modelIds: 'absent', toolNames: 'present',
        toolErrors: 'present', subagentSpawns: 'absent', compactions: 'absent', interrupts: 'absent',
      },
      failureCodes: [],
    }],
  };
  for (const [offset, text] of [[0, 'continue'], [15, 'why did that fail and why did it repeat'], [31, 'why is the branch failing'], [65, 'thanks']] as const) {
    analyzer.add({ ts: hour + offset * m, session: sessionId, role: 'user', text, harness });
  }
  analyzer.add({ ts: hour + 3 * m, session: sessionId, role: 'agent', text: "I apologize. You're absolutely right.", harness });
  const report = validateWrappedReport(buildWrappedReport(data, { content: analyzer, generatedAtIso: '2026-12-01T00:00:00Z' }));
  const combos = report.content!.combos;
  assert.equal(combos.whyDuringLongestNight, 2);
  assert.deepEqual(combos.apologiesAfterError, { errorsWithReply: 1, apologies: 1 });
  assert.equal(combos.mainEventLastPromptThanks, true);
  assert.equal(combos.oneWordLeashMaxToolCalls, 3);
  assert.deepEqual(combos.catchphrasesByHarness, { 'claude-code': 1 });
  assert.deepEqual(report.receipt.content, report.content!.receipt);
  assert.match(report.mainEvent.punchline, /We only counted/);
});

test('content gates use unique sessions and coding days with interleaved records', () => {
  const analyzer = new ContentAnalyzer();
  for (let i = 0; i < 16; i++) {
    analyzer.add({ ts: Date.UTC(2026, 2, 1 + i % 2, 12), session: `s${i % 2}`, role: 'user', text: 'a cobalt boundary' });
  }
  assert.equal(analyzer.finish().private, undefined);
  for (let i = 0; i < 3; i++) {
    analyzer.add({ ts: Date.UTC(2026, 2, 2 + i, 12), session: `s${2 + i}`, role: 'user', text: 'a cobalt boundary' });
  }
  assert.ok(analyzer.finish().private?.phrases.some(p => p.term === 'cobalt boundary'));
});

test('seeded Unicode and adversarial lines terminate within the per-item budget and produce a valid chapter', { timeout: 10_000 }, () => {
  const analyzer = new ContentAnalyzer();
  const random = rng(2026);
  const cases = [
    'please '.repeat(150_000), '🤖\u200d'.repeat(20_000), '\u0301'.repeat(45_000),
    'before\n```\n' + 'please hidden test code\n'.repeat(4_000),
    '<system-reminder>'.repeat(8_000), '-----BEGIN OPENSSH PRIVATE KEY-----\n'.repeat(6_000),
    'g'.repeat(7_400) + '@' + 'a.b.'.repeat(30), 'hi \u202e why 😀?!',
    ('<a-b' + ' '.repeat(600)).repeat(400),
    (('call +' + '1'.repeat(30) + 'a ').repeat(200) + '\n').repeat(30),
  ];
  for (let i = 0; i < 256; i++) {
    const length = 64 + Math.floor(random() * 512);
    cases.push(Array.from({ length }, () => String.fromCodePoint(Math.floor(random() * 0x110000))).join(''));
  }
  for (const [i, text] of cases.entries()) {
    const start = performance.now();
    analyzer.add({ ts: Date.UTC(2026, 2, 1 + i % 7, 5), session: `fuzz-${i % 9}`, role: i % 2 ? 'agent' : 'user', text });
    assert.ok(performance.now() - start < 1000, `case ${i} exceeded 1 second`);
  }
  const content = validateContentChapter(analyzer.finish());
  assert.equal(content.receipt.oversizedMessagesSkipped, 1);
  assert.equal(content.receipt.rawBytesPersisted, 0);
});

test('a message budget skip publishes no partial counts and a total budget invalidates the chapter', () => {
  const record = { ts: Date.UTC(2026, 2, 1), session: 'budget', role: 'user' as const, text: 'please continue' };
  const message = new ContentAnalyzer({ messageBudgetMs: 0 });
  message.add(record);
  const chapter = validateContentChapter(message.finish());
  assert.equal(chapter.receipt.timeBudgetMessagesSkipped, 1);
  assert.equal(chapter.style.prompts, 0);
  assert.deepEqual(chapter.lexicon, []);
  const total = new ContentAnalyzer({ totalBudgetMs: 0 });
  total.add(record);
  assert.throws(() => total.finish(), /CONTENT_ANALYSIS_UNAVAILABLE/);
});

test('a later path neighbour vetoes open vocabulary from earlier messages', () => {
  const analyzer = new ContentAnalyzer();
  for (let i = 0; i < 12; i++) {
    analyzer.add({ ts: Date.UTC(2026, 2, i + 1, 12), session: `veto-${i}`, role: 'user', text: 'please check the cobalt boundary again' });
  }
  assert.ok(analyzer.finish().private?.phrases.some(phrase => phrase.term === 'cobalt boundary'));
  analyzer.add({ ts: Date.UTC(2026, 2, 19, 12), session: 'path', role: 'agent', text: 'See /scratch/cobalt/build. Then run the checks.' });
  assert.doesNotMatch(JSON.stringify(analyzer.finish().private ?? {}), /\bcobalt\b/);
});

test('lint rejects population claims and content mental-state or denial lines', () => {
  assert.ok(lintContentCopy('Top 5% of developers.', 'line').some(v => v.rule === 'population-claim'));
  assert.equal(lintContentCopy('We only counted.', 'line').length, 0);
  assert.ok(lintContentCopy('You were annoyed.', 'line').some(v => v.rule === 'content-mental-state'));
  assert.ok(lintContentCopy('We didn’t look.', 'line').some(v => v.rule === 'content-counted'));
  const fixture = JSON.parse(readFileSync('production/fixtures/starter.json', 'utf8')) as WrappedReport;
  assert.ok(lintReportCopy(fixture).some(v => v.rule === 'content-counted'));
  for (const line of readFileSync('production/content-analysis/INSIGHTS.md', 'utf8').split('\n')) {
    const text = /^- "(.+?)"(?:\s|$)/.exec(line)?.[1];
    if (text) assert.deepEqual(lintContentCopy(text, 'catalog'), [], text);
  }
  const checkConsole = (dir: string) => {
    for (const file of readdirSync(dir)) assert.doesNotMatch(readFileSync(join(dir, file), 'utf8'), /\bconsole\s*\./);
  };
  checkConsole('src/analytics/content');
  checkConsole('src/report/content');
});


test('the content copy bank passes production lint and fixture rendering', () => {
  const result = execFileSync(process.execPath, ['production/narrative/content/lint-content.mjs'], { encoding: 'utf8' });
  assert.match(result, /\b0 violations/);
});
