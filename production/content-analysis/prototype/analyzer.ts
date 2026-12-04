// The content pass. Runs inside the Zone 1 worker in the real design; here it runs standalone on synthetic text.
// Input: one text record at a time. State: bounded counters only. Output: an aggregate with no raw text except
// (a) terms from our own curated lexicons and (b) open-vocabulary items that passed every gate and are marked
// localOnly + reviewRequired. Raw strings are dropped as soon as add() returns.

import { CATEGORIES, STOPWORDS, ACRONYMS } from './lexicons.ts';
import type { CategoryId } from './lexicons.ts';
import { MARK, RULE_CLASS, redact, redactBlocks } from './redact.ts';
import { splitProse } from './classify.ts';
import { SpaceSaving } from './sketch.ts';
import type { Entry } from './sketch.ts';

export interface TextRecord { ts: number; session: string; role: 'user' | 'agent'; text: string }

export interface Gates {
  minCount: number;      // lower-bound occurrences
  minSessions: number;   // distinct sessions
  minDays: number;       // distinct local days
  maxChars: number;      // display length cap
  maxCapitalizedShare: number; // proper-noun filter
}

export const DEFAULT_GATES: Gates = { minCount: 8, minSessions: 3, minDays: 2, maxChars: 32, maxCapitalizedShare: 0.5 };

const segmenter = new Intl.Segmenter('und', { granularity: 'word' });
// UTS #51-shaped sequence pattern. Measured ~25x faster in V8 than /\p{RGI_Emoji}/v on the same input, and equal on
// ZWJ families, skin tones, flags, keycaps and tag sequences. Text-default symbols (©, ™) are rejected by isEmoji
// unless followed by VS16, which matches RGI_Emoji behaviour.
const EMOJI = /\p{Extended_Pictographic}(?:\p{EMod}|️⃣?|[\u{E0020}-\u{E007E}]+\u{E007F})?(?:‍\p{Extended_Pictographic}(?:\p{EMod}|️⃣?)?)*|\p{Regional_Indicator}{2}|[#*0-9]️⃣/gu;
const PRESENTATION = /^\p{Emoji_Presentation}/u;
const isEmoji = (m: string) => m.length > 2 || PRESENTATION.test(m) || m.includes('️');
const EMOTICON = /(?<![\w/:])(?:[:;=8][-^o']?[)(\]\[dDpP/\\|*3oO0]|<3|¯\\_\(ツ\)_\/¯|\^_\^|-_-|o_O|O_o|T_T|xD|XD)(?![\w])/g;
const CLAUSE = /[.!?;:,()[\]"“”«»…。！？、，；：\n]+/;
const CJK = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}\p{Script=Thai}]/u;
const IDENTIFIER = /[_\d]|[a-z][A-Z]|\.|^[A-Z0-9]+[a-z]+[A-Z]/; // snake_case, digits, camelCase, dotted, PascalCase-ish
const SCRIPTS: Array<[string, RegExp]> = [
  ['Latin', /\p{Script=Latin}/u], ['Cyrillic', /\p{Script=Cyrillic}/u], ['Han', /\p{Script=Han}/u],
  ['Kana', /[\p{Script=Hiragana}\p{Script=Katakana}]/u], ['Hangul', /\p{Script=Hangul}/u], ['Greek', /\p{Script=Greek}/u],
  ['Arabic', /\p{Script=Arabic}/u], ['Hebrew', /\p{Script=Hebrew}/u], ['Devanagari', /\p{Script=Devanagari}/u],
  ['Thai', /\p{Script=Thai}/u],
];
const LENGTH_BUCKETS = [1, 3, 10, 30, 100, 300, Infinity];
const ASCII = /^[\x00-\x7F]*$/;
const ASCII_WORD = /[A-Za-z0-9_]+(?:['.][A-Za-z0-9_]+)*/g;
const ASCII_LETTER = /[A-Za-z]/;
const EMOTICON_HINT = /[:;=<^_TxXoO8]/;
const EMOJI_HINT = /[\p{Extended_Pictographic}\p{Regional_Indicator}]/u;

function segmentWords(text: string): string[] {
  const out: string[] = [];
  for (const s of segmenter.segment(text)) if (s.isWordLike) out.push(s.segment);
  return out;
}

interface Phrase { tokens: string[]; category: CategoryId; key: string }
interface CategoryState {
  total: number; messages: number; byHour: number[]; byMonth: number[]; terms: Map<string, number>;
}

function buildMatcher(role: 'user' | 'agent') {
  const index = new Map<string, Phrase[]>();
  for (const category of CATEGORIES) {
    if (category.role !== role) continue;
    for (const raw of category.phrases) {
      const tokens = tokenize(raw.normalize('NFKC').toLowerCase());
      if (!tokens.length) continue;
      const list = index.get(tokens[0]!) ?? [];
      list.push({ tokens, category: category.id, key: raw });
      index.set(tokens[0]!, list);
    }
  }
  for (const list of index.values()) list.sort((a, b) => b.tokens.length - a.tokens.length); // longest match wins
  return index;
}

function tokenize(text: string): string[] {
  const out: string[] = [];
  for (const s of segmenter.segment(text)) if (s.isWordLike) out.push(s.segment);
  return out;
}

const normalizeQuotes = (s: string) => s.replace(/[‘’ʼ＇]/g, '\'');

export class ContentAnalyzer {
  readonly gates: Gates;
  private readonly offsetMs: number;
  private readonly userMatcher = buildMatcher('user');
  private readonly agentMatcher = buildMatcher('agent');
  private readonly categories = new Map<CategoryId, CategoryState>();
  private readonly sessionIndex = new Map<string, number>();
  private readonly sessionInfo: Array<{ start: number; end: number; prompts: number; lastPromptThanks: boolean }> = [];

  // Bounded open-vocabulary state.
  readonly userWords = new SpaceSaving(4096);
  readonly agentWords = new SpaceSaving(4096);
  readonly userPhrases = new SpaceSaving(8192);
  readonly oneWord = new SpaceSaving(512);
  readonly openers = new SpaceSaving(512);
  readonly agentOpeners = new SpaceSaving(1024);
  readonly userEmoji = new SpaceSaving(512);
  readonly agentEmoji = new SpaceSaving(512);
  readonly emoticons = new SpaceSaving(64);

  private userTokens = 0;
  private agentTokens = 0;
  private readonly recordsSeen = { user: 0, agent: 0 };
  private charsSeen = 0;
  private proseChars = 0;
  private otherChars = 0;
  private wrapperBlocks = 0;
  private readonly lineKinds: Record<string, number> = {};
  private readonly redactions: Record<string, number> = {};
  private readonly agentRedactions: Record<string, number> = {};
  private readonly scripts: Record<string, number> = {};
  private readonly prompt = {
    count: 0, words: 0, oneWord: 0, questions: 0, lowercaseOnly: 0, shouting: 0, exclaims: 0, ellipses: 0,
    interrobangs: 0, longestWords: 0, longestMonth: -1, lengthBuckets: LENGTH_BUCKETS.map(() => 0),
    byMonth: Array<number>(12).fill(0), byHour: Array<number>(24).fill(0), codeOnly: 0,
  };
  private readonly agent = { count: 0, exclaims: 0, words: 0 };

  constructor(options: { tzOffsetMinutes?: number; gates?: Partial<Gates> } = {}) {
    this.offsetMs = (options.tzOffsetMinutes ?? 0) * 60_000;
    this.gates = { ...DEFAULT_GATES, ...options.gates };
    for (const c of CATEGORIES) {
      this.categories.set(c.id, { total: 0, messages: 0, byHour: Array(24).fill(0), byMonth: Array(12).fill(0), terms: new Map() });
    }
  }

  add(record: TextRecord): void {
    if (typeof record.text !== 'string' || !record.text) return;
    const local = new Date(record.ts + this.offsetMs);
    const hour = local.getUTCHours();
    const month = local.getUTCMonth();
    const day = Math.floor((record.ts + this.offsetMs - 4 * 3_600_000) / 86_400_000); // 04:00 day boundary, as in time.ts
    let session = this.sessionIndex.get(record.session);
    if (session === undefined) {
      session = this.sessionInfo.length;
      this.sessionIndex.set(record.session, session);
      this.sessionInfo.push({ start: record.ts, end: record.ts, prompts: 0, lastPromptThanks: false });
    }
    const info = this.sessionInfo[session]!;
    info.start = Math.min(info.start, record.ts);
    info.end = Math.max(info.end, record.ts);
    this.charsSeen += record.text.length;
    this.recordsSeen[record.role]++;

    const isUser = record.role === 'user';
    const sink = isUser ? this.redactions : this.agentRedactions;
    const blocks = redactBlocks(record.text);
    if (blocks.hits) for (const [rule, n] of Object.entries(blocks.hits)) sink[rule] = (sink[rule] ?? 0) + n;
    const split = splitProse(blocks.text);
    this.proseChars += split.proseChars;
    this.otherChars += split.otherChars;
    this.wrapperBlocks += split.wrapperBlocks;
    for (const [kind, n] of Object.entries(split.kinds)) this.lineKinds[kind] = (this.lineKinds[kind] ?? 0) + n!;

    const matcher = isUser ? this.userMatcher : this.agentMatcher;
    const hitCategories = new Set<CategoryId>();
    let messageTokens = 0;
    let firstToken: string | undefined;
    let opener: string[] | undefined;
    let agentOpener: string[] | undefined;
    let capsWords = 0;
    let letterWords = 0;
    let hasUpper = false;
    let onlyToken: string | undefined;

    for (const rawLine of split.prose) {
      const { text: scrubbed, hits } = redact(rawLine);
      if (hits) for (const [rule, n] of Object.entries(hits)) sink[rule] = (sink[rule] ?? 0) + n;
      const ascii = ASCII.test(scrubbed);
      let line = ascii ? scrubbed : scrubbed.normalize('NFKC');
      // Emoji and emoticons are counted on scrubbed text, then removed so they never become tokens.
      // The \p{RGI_Emoji} property-of-strings regex is costly, so a one-code-point pre-filter gates it.
      const emojiSketch = isUser ? this.userEmoji : this.agentEmoji;
      if (!ascii && EMOJI_HINT.test(line)) line = line.replace(EMOJI, e => { if (!isEmoji(e)) return e; emojiSketch.add(e, session, day); return ' '; });
      if (isUser) {
        if (EMOTICON_HINT.test(line)) line = line.replace(EMOTICON, e => { this.emoticons.add(e, session, day); return ' '; });
        if (/\?!|!\?/.test(line)) this.prompt.interrobangs++;
        if (/\.\.\.|…/.test(line)) this.prompt.ellipses++;
        if (line.includes('!')) this.prompt.exclaims++;
      } else if (line.includes('!')) {
        this.agent.exclaims++;
      }
      if (!ascii) line = normalizeQuotes(line);
      for (const clause of line.split(CLAUSE)) {
        if (!clause.trim()) continue;
        const tokens: string[] = [];
        const capital: boolean[] = [];
        let position = 0;
        // ASCII fast path: a regex tokenizer that agrees with ICU's word rules on ASCII text
        // (keeps don't, v2.0, foo_bar as single tokens). ICU segmentation only runs when non-ASCII is present.
        const ownAscii = ascii || ASCII.test(clause);
        const words = ownAscii ? (clause.match(ASCII_WORD) ?? []) : segmentWords(clause);
        for (const raw of words) {
          const lower = raw.toLowerCase();
          if (isUser && (ownAscii ? ASCII_LETTER.test(raw) : /\p{L}/u.test(raw) && !CJK.test(raw))) {
            letterWords++;
            if (raw !== lower) hasUpper = true;
            if (raw.length >= 3 && raw === raw.toUpperCase() && !ACRONYMS.has(raw)) capsWords++;
          }
          tokens.push(lower);
          capital.push(position > 0 && raw[0] !== lower[0]);
          position++;
          if (isUser) {
            if (ownAscii) { if (ASCII_LETTER.test(raw)) this.scripts.Latin = (this.scripts.Latin ?? 0) + 1; } else this.countScript(raw);
          }
        }
        if (!tokens.length) continue;
        messageTokens += tokens.length;
        if (isUser && firstToken === undefined) { firstToken = tokens[0]; opener = tokens.slice(0, 2); }
        if (!isUser && agentOpener === undefined) agentOpener = tokens.slice(0, 4);
        if (isUser && messageTokens === 1) onlyToken = tokens[0];
        this.matchPhrases(tokens, matcher, hitCategories, hour, month);
        this.countOpenVocabulary(tokens, capital, isUser, session, day);
      }
    }

    for (const id of hitCategories) this.categories.get(id)!.messages++;
    if (isUser) {
      this.userTokens += messageTokens;
      this.finishPrompt(record, split.prose.length === 0, messageTokens, opener, onlyToken, capsWords, letterWords,
        hasUpper, hour, month, session, day, info, hitCategories.has('thanks'));
    } else {
      this.agentTokens += messageTokens;
      this.agent.count++;
      this.agent.words += messageTokens;
      if (agentOpener && agentOpener.length >= 2 && !agentOpener.some(t => IDENTIFIER.test(t))) {
        this.agentOpeners.add(agentOpener.join(' '), session, day);
      }
    }
  }

  private countScript(token: string) {
    for (const [name, re] of SCRIPTS) {
      if (re.test(token)) { this.scripts[name] = (this.scripts[name] ?? 0) + 1; return; }
    }
  }

  private matchPhrases(tokens: string[], matcher: Map<string, Phrase[]>, hits: Set<CategoryId>, hour: number, month: number) {
    for (let i = 0; i < tokens.length; i++) {
      const candidates = matcher.get(tokens[i]!);
      if (!candidates) continue;
      for (const phrase of candidates) {
        let ok = i + phrase.tokens.length <= tokens.length;
        for (let j = 1; ok && j < phrase.tokens.length; j++) ok = tokens[i + j] === phrase.tokens[j];
        if (!ok) continue;
        const state = this.categories.get(phrase.category)!;
        state.total++;
        state.byHour[hour]!++;
        state.byMonth[month]!++;
        state.terms.set(phrase.key, (state.terms.get(phrase.key) ?? 0) + 1);
        hits.add(phrase.category);
        i += phrase.tokens.length - 1;
        break;
      }
    }
  }

  private countOpenVocabulary(tokens: string[], capital: boolean[], isUser: boolean, session: number, day: number) {
    const words = isUser ? this.userWords : this.agentWords;
    // Identifier-like and numeric tokens act as hard phrase boundaries.
    let run: string[] = [];
    const flush = () => {
      if (isUser) {
        for (let n = 2; n <= 4; n++) {
          for (let i = 0; i + n <= run.length; i++) {
            const gram = run.slice(i, i + n);
            if (gram.every(t => STOPWORDS.has(t)) || STOPWORDS.has(gram[n - 1]!)) continue;
            this.userPhrases.add(gram.join(' '), session, day);
          }
        }
      }
      run = [];
    };
    for (let i = 0; i < tokens.length; i++) {
      const t = tokens[i]!;
      if (IDENTIFIER.test(t) || /^\p{N}+$/u.test(t)) { flush(); continue; }
      run.push(t);
      if (!STOPWORDS.has(t) && (t.length >= 2 || CJK.test(t))) words.add(t, session, day, capital[i]);
    }
    flush();
  }

  private finishPrompt(record: TextRecord, codeOnly: boolean, tokens: number, opener: string[] | undefined, only: string | undefined,
      caps: number, letters: number, hasUpper: boolean, hour: number, month: number, session: number, day: number,
      info: { prompts: number; lastPromptThanks: boolean }, thanks: boolean) {
    const p = this.prompt;
    p.count++;
    p.byHour[hour]!++;
    p.byMonth[month]!++;
    info.prompts++;
    info.lastPromptThanks = thanks;
    if (codeOnly) { p.codeOnly++; return; }
    p.words += tokens;
    p.lengthBuckets[LENGTH_BUCKETS.findIndex(limit => tokens <= limit)]!++;
    if (tokens > p.longestWords) { p.longestWords = tokens; p.longestMonth = month; }
    if (tokens === 1 && only) { p.oneWord++; this.oneWord.add(only, session, day); }
    if (opener && !opener.some(t => IDENTIFIER.test(t))) this.openers.add(opener.join(' '), session, day);
    if (/\?\s*$/.test(record.text.trim())) p.questions++;
    if (letters >= 3 && !hasUpper) p.lowercaseOnly++;
    if (caps >= 3 && caps / Math.max(letters, 1) >= 0.5) p.shouting++;
  }

  passes(key: string, entry: Entry): boolean {
    const g = this.gates;
    return entry.count - entry.error >= g.minCount && entry.sessions >= g.minSessions && entry.days >= g.minDays &&
      key.length <= g.maxChars && !key.includes(MARK) && entry.capitalized / Math.max(entry.count, 1) <= g.maxCapitalizedShare;
  }

  private gated(sketch: SpaceSaving, limit: number) {
    return sketch.top(limit, (k, e) => this.passes(k, e)).map(([term, e]) => ({
      term, count: e.count - e.error, sessions: e.sessions, days: e.days,
    }));
  }

  finish() {
    const user = this.userTokens || 1;
    const agentTotal = this.agentTokens || 1;
    // Distinctiveness: Dunning's G² of each gated user word against the user's own agents' prose.
    // The baseline is the same machine's agent text, so no third-party frequency list is needed.
    const distinctive = this.userWords.top(400, (k, e) => this.passes(k, e)).map(([term, e]) => {
      const a = e.count - e.error;
      const b = this.agentWords.upper(term);
      const c = user - a;
      const d = agentTotal - b;
      const ea = (a + b) * (a + c) / (a + b + c + d);
      const eb = (a + b) * (b + d) / (a + b + c + d);
      const g2 = 2 * ((a > 0 ? a * Math.log(a / ea) : 0) + (b > 0 ? b * Math.log(b / eb) : 0));
      return { term, userCount: a, agentCountAtMost: b, ratio: b === 0 ? null : (a / user) / (b / agentTotal), g2 };
    }).filter(row => row.userCount / user > row.agentCountAtMost / agentTotal && row.g2 >= 10.83) // p < 0.001
      .sort((x, y) => y.g2 - x.g2).slice(0, 15).map(row => ({ ...row, g2: Math.round(row.g2 * 10) / 10, ratio: row.ratio === null ? null : Math.round(row.ratio * 10) / 10 }));

    const categories = CATEGORIES.map(c => {
      const state = this.categories.get(c.id)!;
      return {
        id: c.id, role: c.role, shareEligible: c.shareEligible, total: state.total, messages: state.messages,
        byHour: state.byHour, byMonth: state.byMonth,
        topTerms: [...state.terms.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5)
          .map(([term, count]) => ({ term: c.censor ? censor(term) : term, count })),
      };
    }).filter(c => c.total > 0);

    const cat = (id: CategoryId) => this.categories.get(id)!;
    // Combination: gratitude in the last prompt of long vs short sessions.
    const long = this.sessionInfo.filter(s => s.end - s.start >= 2 * 3_600_000 && s.prompts >= 3);
    const short = this.sessionInfo.filter(s => s.end - s.start < 30 * 60_000 && s.prompts >= 1);
    const rate = (list: typeof long) => list.length >= 10 ? list.filter(s => s.lastPromptThanks).length / list.length : null;
    const peak = (hours: number[]) => hours.reduce((best, n, h) => n > hours[best]! ? h : best, 0);
    const swearHours = cat('swear-strong').byHour.map((n, h) => n + cat('swear-mild').byHour[h]!);
    const swearTotal = swearHours.reduce((a, b) => a + b, 0);
    const pleasePer100 = cat('please').byMonth.map((n, m) => this.prompt.byMonth[m]! >= 20 ? Math.round(n / this.prompt.byMonth[m]! * 1000) / 10 : null);

    const redactionTotals = { secret: 0, pii: 0, identifier: 0 };
    for (const [rule, n] of Object.entries(this.redactions)) redactionTotals[RULE_CLASS[rule]!] += n;

    return {
      schema: 'coauthored.content/0',
      receipt: {
        mode: 'content-opt-in',
        fieldsRead: ['human prompt text', 'agent reply text (prose blocks only)'],
        fieldsNeverRead: ['tool arguments', 'tool outputs', 'file contents', 'diffs applied by tools', 'thinking/reasoning blocks', 'system prompts'],
        categoriesDerived: categories.map(c => c.id),
        rawBytesPersisted: 0,
        rawTextInOutput: 'curated-lexicon terms only; open-vocabulary items are local-only and need review',
        recordsSeen: this.recordsSeen,
        charsSeen: this.charsSeen,
        proseShare: round(this.proseChars / Math.max(this.proseChars + this.otherChars, 1)),
        droppedLinesByKind: Object.fromEntries(Object.entries(this.lineKinds).filter(([k]) => k !== 'prose' && k !== 'blank')),
        harnessWrapperBlocksDropped: this.wrapperBlocks,
        redactionsInPrompts: { ...redactionTotals, byRule: this.redactions },
        redactionsInAgentText: Object.values(this.agentRedactions).reduce((a, b) => a + b, 0),
        sketches: {
          capacity: { words: 4096, phrases: 8192 },
          evictions: { userWords: this.userWords.evictions, userPhrases: this.userPhrases.evictions },
          errorFloor: { userWords: this.userWords.floor, userPhrases: this.userPhrases.floor },
        },
        gates: this.gates,
      },
      prompts: {
        ...this.prompt,
        longestWords: this.prompt.longestWords, lengthBucketLimits: ['1', '2-3', '4-10', '11-30', '31-100', '101-300', '300+'],
        medianBucket: medianBucket(this.prompt.lengthBuckets),
      },
      agent: this.agent,
      scripts: this.scripts,
      categories,
      emoji: {
        user: this.userEmoji.top(10, (_, e) => e.count - e.error >= 3).map(([emoji, e]) => ({ emoji, count: e.count - e.error })),
        agent: this.agentEmoji.top(10, (_, e) => e.count - e.error >= 3).map(([emoji, e]) => ({ emoji, count: e.count - e.error })),
        emoticons: this.emoticons.top(5, (_, e) => e.count - e.error >= 3).map(([emoticon, e]) => ({ emoticon, count: e.count - e.error })),
      },
      combos: {
        thanksInLastPromptLongSessions: rate(long), thanksInLastPromptShortSessions: rate(short),
        longSessions: long.length, shortSessions: short.length,
        swearPeakHour: swearTotal >= 10 ? peak(swearHours) : null,
        pleasePer100PromptsByMonth: pleasePer100,
        apologies: { agent: cat('agent-sorry').total, user: cat('sorry-user').total },
        agentAgreementsPer100Prompts: round(cat('agent-agree').total / Math.max(this.prompt.count, 1) * 100),
        whyPeakHour: cat('why').total >= 10 ? peak(cat('why').byHour) : null,
      },
      openVocabulary: {
        localOnly: true, reviewRequired: true, shareEligible: false,
        words: this.gated(this.userWords, 20),
        phrases: this.gated(this.userPhrases, 20),
        oneWordPrompts: this.gated(this.oneWord, 10),
        openers: this.gated(this.openers, 10),
        agentOpeners: this.gated(this.agentOpeners, 10),
        distinctiveVsYourAgents: distinctive,
      },
    };
  }
}

function round(n: number) { return Math.round(n * 1000) / 1000; }
function censor(term: string) { return [...term].map((ch, i) => i === 0 || !/\p{L}/u.test(ch) ? ch : '*').join(''); }
function medianBucket(buckets: number[]) {
  const total = buckets.reduce((a, b) => a + b, 0);
  let seen = 0;
  for (let i = 0; i < buckets.length; i++) { seen += buckets[i]!; if (seen >= total / 2) return i; }
  return -1;
}

export type ContentAggregate = ReturnType<ContentAnalyzer['finish']>;
