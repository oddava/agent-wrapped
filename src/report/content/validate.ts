import { EMOJI_NAMES } from './emoji-names.js';
import { displayLexiconTerm, HEADLINE_TERMS } from './lexicons.js';
import { CONTENT_EXCLUDED, CONTENT_FIELDS, CONTENT_GATES, CONTENT_VETO_ONLY, LEXICONS, LEXICON_HASHES, SCRIPTS,
  validEmoji, validOpenTerm } from './policy.js';
import type { ContentChapter, ContentReceipt } from '../types.js';

function requireContent(ok: unknown): asserts ok {
  if (!ok) throw new Error('INVALID_CONTENT_CHAPTER');
}

type Check = (value: unknown) => void;
const count: Check = v => requireContent(typeof v === 'number' && Number.isSafeInteger(v) && v >= 0);
const amount: Check = v => requireContent(typeof v === 'number' && Number.isFinite(v) && v >= 0);
const fraction: Check = v => requireContent(typeof v === 'number' && v >= 0 && v <= 1);
const literal = (value: unknown): Check => v => requireContent(v === value);
const oneOf = (values: readonly unknown[]): Check => v => requireContent(values.includes(v));
const nullable = (check: Check): Check => v => { if (v !== null) check(v); };
const object: Check = v => requireContent(v && typeof v === 'object' &&
  [Object.prototype, null].includes(Object.getPrototypeOf(v)));
const empty: Check = () => {};
const integer = (min: number, max: number): Check => v => {
  count(v);
  requireContent((v as number) >= min && (v as number) <= max);
};
const array = (check: Check, max: number, min = 0): Check => v => {
  requireContent(Array.isArray(v) && v.length >= min && v.length <= max && Object.keys(v).length === v.length);
  for (const item of v) check(item);
};
const fixed = (check: Check, length: number) => array(check, length, length);
const record = (keys: string[], check: Check): Check =>
  shape({}, Object.fromEntries(keys.map(key => [key, check])));
function shape(required: Record<string, Check>, optional: Record<string, Check> = {}): Check {
  return value => {
    object(value);
    const v = value as Record<string, unknown>;
    for (const key of Object.keys(v)) requireContent(Object.hasOwn(required, key) || Object.hasOwn(optional, key));
    for (const [key, check] of Object.entries(required)) {
      requireContent(Object.hasOwn(v, key));
      check(v[key]);
    }
    for (const [key, check] of Object.entries(optional)) if (Object.hasOwn(v, key)) check(v[key]);
  };
}

const redactions = shape({ secret: count, pii: count, identifier: count });
const byRole = (check: Check) => shape({ user: check, agent: check });
const sketch = shape({ capacity: count, evictions: count, errorFloor: count });
const equalArray = (expected: readonly unknown[]): Check => v => requireContent(Array.isArray(v) &&
  v.length === expected.length && expected.every((value, index) => value === v[index]));

export function validateContentReceipt(raw: unknown, chapter: Pick<ContentChapter, 'lexiconVersion' | 'lexicon'>): ContentReceipt {
  shape({
    mode: literal('content-opt-in'), fieldsRead: equalArray(CONTENT_FIELDS), fieldsNeverRead: equalArray(CONTENT_EXCLUDED),
    categoriesDerived: equalArray(chapter.lexicon.map(c => c.id)), lexiconHash: literal(LEXICON_HASHES[chapter.lexiconVersion]),
    rawBytesPersisted: literal(0), recordsSeen: byRole(count), charsSeen: count, oversizedMessagesSkipped: count,
    duplicateMessagesSkipped: count, proseShare: fraction,
    droppedLinesByKind: record(['fence', 'indent', 'stack', 'diff', 'log', 'shell', 'symbol', 'markup'], count),
    harnessWrapperBlocksDropped: count, redactions: byRole(redactions),
    sketches: shape({ userWords: sketch, agentWords: sketch, phrases: sketch, openers: sketch, userEmoji: sketch, agentEmoji: sketch }),
    gates: shape(Object.fromEntries(Object.entries(CONTENT_GATES).map(([key, value]) => [key, literal(value)]))),
  }, { timeBudgetMessagesSkipped: count, tokenLimitMessagesSkipped: count, injectedMessagesSkipped: count,
    phraseCandidatesSuppressed: literal(true), vetoOnlyFields: equalArray(CONTENT_VETO_ONLY) })(raw);
  return raw as ContentReceipt;
}

const checkVersion = oneOf(Object.keys(LEXICONS));
const emoji: Check = v => {
  object(v);
  const row = v as ContentChapter['emoji']['user'][number];
  requireContent(typeof row.emoji === 'string' && validEmoji(row.emoji));
  shape({ emoji: literal(row.emoji), count: integer(3, Number.MAX_SAFE_INTEGER) }, { name: literal(EMOJI_NAMES[row.emoji]) })(v);
};
const harnesses = ['claude-code', 'codex-cli', 'gemini-cli', 'opencode', 'cursor-ide', 'cline', 'roo-code', 'pi-agent', 'aider'];

export function validateContentChapter(raw: unknown): ContentChapter {
  object(raw);
  const chapter = raw as ContentChapter;
  checkVersion(chapter.lexiconVersion);
  const lexicon = LEXICONS[chapter.lexiconVersion];
  const seen = new Set<string>();
  const termFrom = (terms: Set<string>): Check => v => requireContent(typeof v === 'string' && terms.has(v));
  const oneWord = new Set([...lexicon.values()].filter(c => c.role === 'user' && !c.censor)
    .flatMap(c => c.phrases.filter(term => !term.includes(' '))));
  const termWithLabel = (allowed: Set<string>, numeric: Record<string, Check>): Check => v => {
    object(v);
    const row = v as { term: string };
    termFrom(allowed)(row.term);
    shape({ term: literal(row.term), ...numeric }, { display: literal(displayLexiconTerm(row.term)) })(v);
  };
  const goOnTerms = new Set(lexicon.get('go-on')!.phrases.filter(term => !term.includes(' ')));
  const agentTerms = new Set([...lexicon.values()].filter(c => c.role === 'agent').flatMap(c => c.phrases));
  const openTerm = (min: number, max: number): Check => v => {
    requireContent(typeof v === 'string' && validOpenTerm(v, chapter.lexiconVersion.endsWith('preview')));
    integer(min, max)(v.split(' ').length);
  };
  const open = (term: Check) => ({
    term, count: integer(8, Number.MAX_SAFE_INTEGER), sessions: integer(3, 32), days: integer(2, 32),
  });
  const category: Check = v => {
    object(v);
    const row = v as ContentChapter['lexicon'][number];
    const allowed = lexicon.get(row.id);
    requireContent(allowed && !seen.has(row.id));
    seen.add(row.id);
    shape({
      id: literal(allowed.id), role: literal(allowed.role), shareEligible: literal(allowed.shareEligible),
      total: count, messages: count, sessions: integer(1, 5), byHour: fixed(count, 24), byMonth: fixed(count, 12),
      topTerms: array(termWithLabel(allowed.shown, { count, sessions: integer(1, 5) }), 5),
    }, HEADLINE_TERMS[row.id] ? { headline: shape(Object.fromEntries(HEADLINE_TERMS[row.id]!.map(term => [term, count]))) } : {})(row);
    if (row.headline) {
      requireContent(Object.values(row.headline).reduce((sum, n) => sum + n, 0) <= row.total);
      for (const entry of row.topTerms) {
        if (Object.hasOwn(row.headline, entry.term)) requireContent(row.headline[entry.term] === entry.count);
      }
    }
    requireContent(row.total > 0 && row.messages > 0 && row.messages <= row.total &&
      row.byHour.reduce((a, b) => a + b, 0) === row.total && row.byMonth.reduce((a, b) => a + b, 0) === row.total);
  };
  shape({
    lexiconVersion: checkVersion, lexicon: array(category, lexicon.size),
    style: shape({
      prompts: count, words: count, promptsWithLetters: count, oneWord: count,
      oneWordTop: nullable(termWithLabel(oneWord, { count })), lengthBuckets: fixed(count, 7),
      longestWords: count, longestMonth: nullable(integer(1, 12)), lowercaseShare: fraction, questionShare: fraction,
      capsPrompts: count, userExclaimPrompts: count, agentExclaimReplies: count, codeShareEstimate: fraction,
      stackLines: count, scripts: record(Object.keys(SCRIPTS), count),
    }),
    emoji: shape({ user: array(emoji, 10), agent: array(emoji, 10), total: count }),
    combos: shape({
      swearPeakHour: nullable(integer(0, 23)), swearSessions: integer(0, 5), whyPeakHour: nullable(integer(0, 23)),
      pleasePer100ByMonth: fixed(nullable(amount), 12), thanksLastPromptLong: nullable(fraction),
      thanksLastPromptShort: nullable(fraction), apologies: byRole(count),
      agentOpener: nullable(termWithLabel(agentTerms, { count: integer(20, Number.MAX_SAFE_INTEGER), sessions: literal(5) })),
      goOnStreak: count, thanksByLanguage: record(chapter.lexiconVersion.endsWith('preview') ?
        ['en', 'de', 'fr', 'es', 'it', 'pt', 'ru', 'zh', 'ja', 'ko', 'tr', 'pl', 'nl'] : ['en'], count),
      swearAtRhythmPeak: nullable(count), whyDuringLongestNight: nullable(count),
      apologiesAfterError: nullable(shape({ errorsWithReply: count, apologies: count })),
      mainEventLastPromptThanks: nullable(oneOf([true, false])), oneWordLeashMaxToolCalls: nullable(count),
      catchphrasesByHarness: record(harnesses, count),
    }, { goOnStreakTerm: nullable(termFrom(goOnTerms)) }),
    safety: redactions, receipt: empty,
  }, {
    private: shape({
      localOnly: literal(true), reviewRequired: literal(true),
      phrases: array(shape(open(openTerm(2, 4))), 20),
      words: array(shape({ ...open(openTerm(1, 1)), agentCountAtMost: count,
        g2: v => { amount(v); requireContent((v as number) >= 10.83); } }), 15),
      openers: array(shape(open(openTerm(1, 2))), 10),
    }),
  })(raw);
  validateContentReceipt(chapter.receipt, chapter);
  requireContent(!chapter.combos.goOnStreakTerm || chapter.combos.goOnStreak > 0);
  requireContent(!chapter.private?.openers.length || chapter.style.prompts >= 50);
  return chapter;
}
