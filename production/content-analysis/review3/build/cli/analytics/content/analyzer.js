import { EMOJI_NAMES } from '../../report/content/emoji-names.js';
import { displayLexiconTerm, HEADLINE_TERMS } from '../../report/content/lexicons.js';
import { INJECTED_USER_TEXT, MAX_MESSAGE_BYTES, MAX_OPEN_WORD_CHARS, CONTENT_EXCLUDED, CONTENT_FIELDS, CONTENT_VETO_ONLY, CONTENT_GATES, LEXICON_HASHES, SCRIPTS, THANKS_LANGUAGES, categoriesFor, censor, fold, isCapsWord, isStopword, validEmoji, validOpenTerm } from '../../report/content/policy.js';
import { codingDate, localParts } from '../time.js';
import { groupBy, lowerBound } from '../dataset.js';
import { MARK, RULE_CLASS, normalizeContentText, redact, redactBlocks } from '../../report/content/redact.js';
import { splitProse } from './classify.js';
import { SpaceSaving } from './sketch.js';
const segmenter = new Intl.Segmenter('und', { granularity: 'word' });
// UTS #51-shaped sequence pattern. Measured ~25x faster in V8 than /\p{RGI_Emoji}/v on the same input, and equal on
// ZWJ families, skin tones, flags, keycaps and tag sequences. Text-default symbols (©, ™) are rejected by isEmoji
// unless followed by VS16, which matches RGI_Emoji behaviour.
const EMOJI = /\p{Extended_Pictographic}(?:\p{EMod}|️⃣?|[\u{E0020}-\u{E007E}]+\u{E007F})?(?:‍\p{Extended_Pictographic}(?:\p{EMod}|️⃣?)?)*|\p{Regional_Indicator}{2}|[#*0-9]️⃣/gu;
const isEmoji = (glyph) => glyph.length <= 32 && Object.hasOwn(EMOJI_NAMES, glyph);
const SKIN_TONE = /[\u{1F3FB}-\u{1F3FF}]/u;
const SKIN_TONES = /[\u{1F3FB}-\u{1F3FF}]/gu;
const EMOTICON = /(?<![\w/:])(?:[:;=8][-^o']?[)(\]\[dDpP/\\|*3oO0]|<3|¯\\_\(ツ\)_\/¯|\^_\^|-_-|o_O|O_o|T_T|xD|XD)(?![\w])/g;
const CLAUSE = /([.!?;:,()[\]"“”«»…。！？、，；：\n]+)/;
const SENTENCE_END = /[.!?…。！？]/;
const CJK = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}\p{Script=Thai}]/u;
const IDENTIFIER = /[_\p{N}.]|\p{Ll}\p{Lu}/u; // snake_case, digits, camelCase, dotted, PascalCase-ish
const LENGTH_BUCKETS = [1, 3, 10, 30, 100, 300, Infinity];
const ASCII = /^[\x00-\x7F]*$/;
const ASCII_WORD = /[A-Za-z0-9_]+(?:['.][A-Za-z0-9_]+)*/g;
const ASCII_LETTER = /[A-Za-z]/;
const DOTTED = /[\p{L}\p{M}\p{N}_]+(?:\.[\p{L}\p{M}\p{N}_]+)+/gu;
const EMOTICON_HINT = /[:;=<^_TxXoO8]/;
const EMOJI_HINT = /[\p{Extended_Pictographic}\p{Regional_Indicator}\u20e3]/u;
// Harness interrupt markers written into the user role (L2). Claude Code writes these as plain user text blocks.
// A Codex <turn_aborted> user block is a harness tag that WRAPPER drops; Codex turn_aborted events and Pi aborted
// stops are metadata, never content. Marker lines are removed even when other prose shares the message.
const INTERRUPT_LINE = /^[^\S\r\n]*\[Request interrupted by user(?: for tool use)?(?:…|\.\.\.)?\][^\S\r\n]*$/gim;
const NEIGHBOUR_LIMIT = 1 << 20;
const IDENTIFIER_TEXT_LIMIT = 16 * 1024;
const NEIGHBOUR_HINT = new RegExp(`[\\\\/@${MARK}]`);
// A word glued to an emoji with no space ("jane👍🏽", "qwhzkvbn😀mrtplxcd") is treated like an identifier.
const EMOJI_GLUE = /\p{Extended_Pictographic}|\p{Regional_Indicator}|⃣/u;
const HAS_LETTER = /\p{L}/u;
const MESSAGE_TOKEN_LIMIT = 4096;
const SKIP_MESSAGE = Symbol('content message budget');
const SKIP_TOKENS = Symbol('content message token limit');
// Phase 2 candidate quality. These rules only remove candidates, never add one.
const ARTICLES = new Set(['the', 'a', 'an']);
/** A shorter phrase inside a longer surviving one is dropped when its count is at most this multiple of the longer's. */
const SUBGRAM_RATIO = 1.2;
/** A phrase is a mid-clause fragment when one extra word on either side accounts for at least this share of it. */
const FRAGMENT_SHARE = 0.8;
function makeNeighbourHasher() {
    // The synthetic demo also runs in the browser. Real ingestion always has Node's HMAC.
    const runtime = globalThis.process;
    const crypto = runtime?.getBuiltinModule?.('node:crypto');
    if (!crypto)
        return undefined;
    const key = crypto.randomBytes(32);
    return (term) => crypto.createHmac('sha256', key).update(fold(term)).digest();
}
// Veto words are kept only as the first 64 bits of a keyed HMAC, in an open-addressing table that never evicts.
// A collision can only veto an extra word. Past NEIGHBOUR_LIMIT entries the analyzer stops producing candidates.
class DigestSet64 {
    slots = new Uint32Array(2 * 4096);
    size = 0;
    find(hi, lo) {
        const mask = this.slots.length - 2;
        for (let i = ((hi ^ lo) << 1) & mask;; i = (i + 2) & mask) {
            const a = this.slots[i], b = this.slots[i + 1];
            if ((a === 0 && b === 0) || (a === hi && b === lo))
                return i;
        }
    }
    static key(digest) {
        const hi = (digest[0] | digest[1] << 8 | digest[2] << 16 | digest[3] << 24) >>> 0;
        const lo = (digest[4] | digest[5] << 8 | digest[6] << 16 | digest[7] << 24) >>> 0;
        return hi === 0 && lo === 0 ? [0, 1] : [hi, lo];
    }
    add(digest) {
        const [hi, lo] = DigestSet64.key(digest);
        const i = this.find(hi, lo);
        if (this.slots[i] === hi && this.slots[i + 1] === lo)
            return;
        this.slots[i] = hi;
        this.slots[i + 1] = lo;
        if (++this.size * 4 >= this.slots.length) {
            const old = this.slots;
            this.slots = new Uint32Array(old.length * 2);
            for (let j = 0; j < old.length; j += 2) {
                if (old[j] === 0 && old[j + 1] === 0)
                    continue;
                const k = this.find(old[j], old[j + 1]);
                this.slots[k] = old[j];
                this.slots[k + 1] = old[j + 1];
            }
        }
    }
    has(digest) {
        const [hi, lo] = DigestSet64.key(digest);
        const i = this.find(hi, lo);
        return this.slots[i] === hi && this.slots[i + 1] === lo;
    }
    clear() { this.slots = new Uint32Array(2 * 4096); this.size = 0; }
}
// Splits identifier-shaped text into the lowercase words an open-vocabulary candidate could contain: letter runs,
// split again on camelCase (acmeZephyrPortal → acme, zephyr, portal, acmezephyrportal).
const LETTER_RUN = /\p{L}[\p{L}\p{M}'’ʼ＇]*/gu;
const CAMEL = /(?<=\p{Ll})(?=\p{Lu})|(?<=\p{Lu})(?=\p{Lu}\p{Ll})/u;
export function* identifierWords(text) {
    for (const [run] of text.matchAll(LETTER_RUN)) {
        if (run.length > 64)
            continue;
        yield run;
        if (/\p{Lu}/u.test(run.slice(1)))
            for (const part of run.split(CAMEL))
                if (part !== run)
                    yield part;
    }
}
// Spaced folder names between two separators (C:\Clients\Quokka Freight Ltd\plan).
const SPACED_SEGMENT = /(?<=[\\/])[^\\/\r\n"'<>|*?]{1,64}(?=[\\/])/gu;
const MARK_NEIGHBOUR_AFTER = new RegExp(`[\\\\/@${MARK}][,;:]?[^\\S\\r\\n]*(\\p{L}[\\p{L}\\p{M}'’ʼ＇]*)`, 'gu');
const MARK_NEIGHBOUR_BEFORE = new RegExp(`(?<![\\p{L}\\p{M}'’ʼ＇])(\\p{L}[\\p{L}\\p{M}'’ʼ＇]*)(?=[,;:]?[^\\S\\r\\n]*[\\\\/@${MARK}])`, 'gu');
function segmentWords(text) {
    const out = [];
    for (const s of segmenter.segment(text))
        if (s.isWordLike)
            out.push(s.segment);
    return out;
}
function buildMatcher(role, categories) {
    const index = new Map();
    for (const category of categories) {
        if (category.role !== role)
            continue;
        for (const raw of category.phrases) {
            const tokens = segmentWords(fold(raw));
            if (!tokens.length)
                continue;
            const list = index.get(tokens[0]) ?? [];
            list.push({ tokens, category: category.id, key: raw });
            index.set(tokens[0], list);
        }
    }
    for (const list of index.values())
        list.sort((a, b) => b.tokens.length - a.tokens.length); // longest match wins
    return index;
}
const USER_TURN = 1;
const WHY_TURN = 2;
const SORRY_TURN = 4;
const ONE_WORD_TURN = 8;
const GO_ON_SHIFT = 4;
const scripts = Object.entries(SCRIPTS);
const addSession = (sessions, session) => {
    if (sessions.size < 5)
        sessions.add(session);
};
export class ContentAnalyzer {
    preview;
    timezone;
    vocabulary;
    userMatcher;
    agentMatcher;
    goOnWords;
    oneWordLexicon;
    categories = new Map();
    sessionIndex = new Map();
    sessionInfo = [];
    swearSessions = new Set();
    oneWords = new Map();
    calendar;
    agentOpeners = new Map();
    catchphrasesByHarness = {};
    thanksByLanguage = {};
    userEmojiTotal = 0;
    agentEmojiTotal = 0;
    userProse = 0;
    userOther = 0;
    stackLines = 0;
    letterPrompts = 0;
    oversizedMessagesSkipped = 0;
    timeBudgetMessagesSkipped = 0;
    tokenLimitMessagesSkipped = 0;
    injectedMessagesSkipped = 0;
    analysisMs = 0;
    messageBudgetMs;
    totalBudgetMs;
    failed = false;
    neighbourDigest = makeNeighbourHasher();
    neighbours = new DigestSet64();
    learnedInMessage = new Set();
    suppressCandidates = false;
    /** Every Phase 1 lexicon phrase, tokenized like open vocabulary. Already counted and shown, so never a candidate. */
    lexiconTerms;
    identifierSourcesRead = false;
    duplicateMessagesSkipped = 0;
    deferredMessagesSkipped = 0;
    userWords = new SpaceSaving(4096);
    agentWords = new SpaceSaving(4096);
    userPhrases = new SpaceSaving(8192);
    openers = new SpaceSaving(512);
    userEmoji = new SpaceSaving(512);
    agentEmoji = new SpaceSaving(512);
    userTokens = 0;
    agentTokens = 0;
    recordsSeen = { user: 0, agent: 0 };
    charsSeen = 0;
    proseChars = 0;
    otherChars = 0;
    wrapperBlocks = 0;
    lineKinds = {};
    redactions = {};
    agentRedactions = {};
    scripts = {};
    prompt = {
        count: 0, words: 0, oneWord: 0, questions: 0, lowercaseOnly: 0, shouting: 0, exclaims: 0, longestWords: 0, longestMonth: -1, lengthBuckets: LENGTH_BUCKETS.map(() => 0),
        byMonth: Array(12).fill(0),
    };
    agent = { exclaims: 0 };
    constructor(options = {}) {
        this.timezone = options.timezone ?? 'UTC';
        this.preview = options.previewLexicons === true;
        this.messageBudgetMs = options.messageBudgetMs ?? 250;
        this.totalBudgetMs = options.totalBudgetMs ?? 120_000;
        this.vocabulary = categoriesFor(this.preview);
        this.userMatcher = buildMatcher('user', this.vocabulary);
        this.agentMatcher = buildMatcher('agent', this.vocabulary);
        this.goOnWords = this.vocabulary.find(c => c.id === 'go-on').phrases.filter(w => !w.includes(' '));
        this.oneWordLexicon = new Set(this.vocabulary.filter(c => c.role === 'user' && !c.censor).flatMap(c => c.phrases));
        this.lexiconTerms = new Set(this.vocabulary.flatMap(c => c.phrases.map(raw => segmentWords(fold(raw)).join(' ').replace(/[‘’ʼ＇]/g, "'"))));
        for (const c of this.vocabulary) {
            this.categories.set(c.id, { total: 0, messages: 0, byHour: Array(24).fill(0), byMonth: Array(12).fill(0),
                sessions: new Set(), terms: new Map() });
        }
    }
    add(record) {
        if (this.failed || !record.text || !Number.isFinite(record.ts))
            return;
        const start = performance.now();
        try {
            this.addRecord(record, start + this.messageBudgetMs);
        }
        catch (error) {
            this.learnedInMessage.clear();
            if (error === SKIP_MESSAGE || error === SKIP_TOKENS) {
                // Fails closed (R8): a skipped message could have held veto words, so no phrase candidates this run.
                if (error === SKIP_TOKENS)
                    this.tokenLimitMessagesSkipped++;
                else
                    this.timeBudgetMessagesSkipped++;
                this.suppressCandidates = true;
            }
            else
                this.failed = true;
        }
        finally {
            this.learnedInMessage.clear();
            this.analysisMs += performance.now() - start;
            if (this.analysisMs >= this.totalBudgetMs)
                this.failed = true;
        }
    }
    disable() { this.failed = true; }
    // R2/H3: every word that sits inside an identifier anywhere in the run vetoes open vocabulary. That covers every
    // token of every path segment (split on - _ . and camelCase), spaced folder names between separators, the words of
    // every redacted path, file name, host, email or URL, words touching a separator, @ or redaction marker, and,
    // through learnIdentifiers, session folders and tool-argument paths the adapters pass in.
    learnWord(word) {
        if (this.suppressCandidates || word.length > MAX_OPEN_WORD_CHARS)
            return;
        if (!this.neighbourDigest) {
            this.suppressCandidates = true;
            return;
        }
        // Within one message the same word is hashed once. The set lives only while that message is processed.
        if (this.learnedInMessage.has(word))
            return;
        this.learnedInMessage.add(word);
        this.neighbours.add(this.neighbourDigest(word));
        if (this.neighbours.size >= NEIGHBOUR_LIMIT) {
            // Never evict: a word dropped from the set could be re-admitted. Stop producing candidates instead.
            this.suppressCandidates = true;
            this.neighbours.clear();
        }
    }
    learnWords(text) {
        for (const word of identifierWords(text))
            this.learnWord(word);
    }
    learnRedaction = (_rule, match) => this.learnWords(match);
    rememberNeighbours(text) {
        if (this.suppressCandidates)
            return;
        const glued = EMOJI_GLUE.test(text);
        if (!glued && !NEIGHBOUR_HINT.test(text))
            return;
        for (const token of text.split(/\s+/)) {
            if (NEIGHBOUR_HINT.test(token) || (glued && EMOJI_GLUE.test(token) && HAS_LETTER.test(token)))
                this.learnWords(token);
        }
        if (!NEIGHBOUR_HINT.test(text))
            return;
        if (/[\\/]/.test(text))
            for (const [segment] of text.matchAll(SPACED_SEGMENT))
                this.learnWords(segment);
        for (const pattern of [MARK_NEIGHBOUR_AFTER, MARK_NEIGHBOUR_BEFORE]) {
            for (const match of text.matchAll(pattern))
                this.learnWord(match[1]);
        }
    }
    // Identifier text from outside analyzed prose: session and project folders ('path', every word) and tool
    // arguments ('text', only path-, file-, host- and address-shaped parts). Never counted, never stored as text.
    learnIdentifiers(text, kind) {
        if (this.failed || !text)
            return;
        this.identifierSourcesRead = true;
        if (this.suppressCandidates)
            return;
        try {
            const bounded = text.length > IDENTIFIER_TEXT_LIMIT ? text.slice(0, IDENTIFIER_TEXT_LIMIT) : text;
            if (kind === 'path') {
                this.learnWords(normalizeContentText(bounded));
                return;
            }
            for (const line of normalizeContentText(bounded).split(/\r?\n/)) {
                if (!line.trim())
                    continue;
                this.rememberNeighbours(line);
                redact(line, this.learnRedaction);
            }
        }
        catch {
            this.suppressCandidates = true;
        }
        finally {
            this.learnedInMessage.clear();
        }
    }
    addRecord(record, deadline) {
        if (record.text.length > MAX_MESSAGE_BYTES ||
            (record.text.length > MAX_MESSAGE_BYTES / 3 && encoder.encode(record.text).byteLength > MAX_MESSAGE_BYTES)) {
            this.oversizedMessagesSkipped++;
            return;
        }
        const checkTime = () => { if (performance.now() >= deadline)
            throw SKIP_MESSAGE; };
        const blocks = redactBlocks(record.text);
        const text = record.role === 'user' && blocks.text.includes('[Request ') ? blocks.text.replace(INTERRUPT_LINE, '') : blocks.text;
        if (record.role === 'user' && INJECTED_USER_TEXT.test(text)) {
            this.injectedMessagesSkipped++;
            return;
        }
        this.rememberNeighbours(text);
        const split = splitProse(text);
        checkTime();
        const pendingRedactions = { ...blocks.hits };
        const emoji = [];
        const clauses = [];
        let plannedTokens = 0;
        let exclaim = false;
        for (const rawLine of split.prose) {
            const { text: scrubbed, hits } = redact(rawLine, this.learnRedaction);
            if (hits)
                for (const [rule, n] of Object.entries(hits))
                    pendingRedactions[rule] = (pendingRedactions[rule] ?? 0) + n;
            this.rememberNeighbours(scrubbed);
            const ascii = ASCII.test(scrubbed);
            let line = scrubbed;
            if (!ascii && EMOJI_HINT.test(line))
                line = line.replace(EMOJI, glyph => {
                    // R7: skin-tone modifiers are folded to the base emoji before anything is counted.
                    const base = SKIN_TONE.test(glyph) ? glyph.replace(SKIN_TONES, '') : glyph;
                    if (isEmoji(base))
                        emoji.push(base);
                    return MARK;
                });
            if (EMOTICON_HINT.test(line))
                line = line.replace(EMOTICON, MARK);
            exclaim ||= line.includes('!');
            if (!ascii)
                line = line.replace(/[‘’ʼ＇]/g, "'");
            const dot = line.indexOf('.');
            if (dot >= 0 && dot < line.length - 1)
                line = line.replace(DOTTED, MARK);
            let startsSentence = true;
            for (const [part, clause] of line.split(CLAUSE).entries()) {
                checkTime();
                if (part % 2 === 1) {
                    if (SENTENCE_END.test(clause))
                        startsSentence = true;
                    continue;
                }
                if (!clause.trim())
                    continue;
                const ownAscii = ascii || ASCII.test(clause);
                const words = ownAscii ? (clause.match(ASCII_WORD) ?? []) : segmentWords(clause);
                plannedTokens += words.length;
                if (plannedTokens > MESSAGE_TOKEN_LIMIT)
                    throw SKIP_TOKENS;
                if (!words.length)
                    continue;
                clauses.push({ words, ascii: ownAscii, startsSentence });
                startsSentence = false;
            }
        }
        checkTime();
        // Commit only after the bounded text pass succeeds. A skipped message never partly updates the report.
        const isUser = record.role === 'user';
        const sink = isUser ? this.redactions : this.agentRedactions;
        for (const [rule, n] of Object.entries(pendingRedactions))
            sink[rule] = (sink[rule] ?? 0) + n;
        this.proseChars += split.proseChars;
        this.otherChars += split.otherChars;
        this.wrapperBlocks += split.wrapperBlocks;
        if (isUser) {
            this.userProse += split.proseChars;
            this.userOther += split.otherChars;
            this.stackLines += split.kinds.stack ?? 0;
        }
        for (const [kind, n] of Object.entries(split.kinds))
            this.lineKinds[kind] = (this.lineKinds[kind] ?? 0) + n;
        if (!plannedTokens && !emoji.length)
            return;
        const local = localParts(record.ts, this.timezone);
        const { hour } = local;
        const beforeBoundary = local.minuteOfDay < 240;
        if (this.calendar?.date !== local.date || this.calendar.beforeBoundary !== beforeBoundary) {
            this.calendar = { date: local.date, beforeBoundary, month: Number(local.date.slice(5, 7)) - 1,
                day: Date.parse(codingDate(local)) / 86_400_000 };
        }
        const { month, day } = this.calendar;
        let session = this.sessionIndex.get(record.session);
        if (session === undefined) {
            session = this.sessionInfo.length;
            this.sessionIndex.set(record.session, session);
            this.sessionInfo.push({ start: record.ts, end: record.ts, lastPromptTs: -Infinity, lastPromptThanks: false,
                turnTimes: [], turnFlags: [], turnsOutOfOrder: false });
        }
        const info = this.sessionInfo[session];
        info.start = Math.min(info.start, record.ts);
        info.end = Math.max(info.end, record.ts);
        this.charsSeen += record.text.length;
        this.recordsSeen[record.role]++;
        const emojiSketch = isUser ? this.userEmoji : this.agentEmoji;
        for (const glyph of emoji)
            emojiSketch.add(glyph, session, day);
        if (isUser)
            this.userEmojiTotal += emoji.length;
        else
            this.agentEmojiTotal += emoji.length;
        const matcher = isUser ? this.userMatcher : this.agentMatcher;
        const hitCategories = new Set();
        let messageTokens = 0;
        let opener;
        let openerCapitalized = false;
        let agentOpener;
        const marks = { why: 0, catchphrases: 0 };
        let letterCount = 0;
        let capsWords = 0;
        let letterWords = 0;
        let hasUpper = false;
        let onlyToken;
        for (const { words, ascii: ownAscii, startsSentence } of clauses) {
            let afterWords = !startsSentence;
            const tokens = [];
            const safe = [];
            const capital = [];
            for (const raw of words) {
                const lower = raw.toLowerCase();
                if (isUser) {
                    const hasLetter = ownAscii ? ASCII_LETTER.test(raw) : /\p{L}/u.test(raw);
                    if (hasLetter) {
                        letterWords++;
                        if (letterCount < 3)
                            letterCount += raw.match(/\p{L}/gu)?.length ?? 0;
                        if (raw !== lower) {
                            hasUpper = true;
                            if (isCapsWord(raw))
                                capsWords++;
                        }
                    }
                    if (!ownAscii)
                        this.countScript(raw);
                    else if (hasLetter)
                        this.scripts.Latin = (this.scripts.Latin ?? 0) + 1;
                }
                tokens.push(lower);
                safe.push(lower.length > MAX_OPEN_WORD_CHARS || IDENTIFIER.test(raw) ? MARK : lower);
                capital.push(afterWords && raw[0] !== lower[0]);
                afterWords = true;
            }
            messageTokens += tokens.length;
            if (isUser && opener === undefined) {
                opener = safe.slice(0, 2);
                openerCapitalized = capital.slice(0, 2).some(Boolean);
            }
            if (!isUser && agentOpener === undefined)
                agentOpener = tokens.slice(0, 4);
            if (isUser && messageTokens === 1)
                onlyToken = safe[0];
            this.matchPhrases(tokens, matcher, hitCategories, hour, month, session, marks);
            this.countOpenVocabulary(safe, capital, isUser, session, day);
        }
        for (const id of hitCategories)
            this.categories.get(id).messages++;
        const thanks = hitCategories.has('thanks');
        const goOn = onlyToken && messageTokens === 1 ? this.goOnWords.indexOf(onlyToken) + 1 : 0;
        info.turnsOutOfOrder ||= record.ts < (info.turnTimes[info.turnTimes.length - 1] ?? -Infinity);
        info.turnTimes.push(record.ts);
        info.turnFlags.push((goOn << GO_ON_SHIFT) | (isUser ? USER_TURN : 0) | (marks.why ? WHY_TURN : 0) |
            (hitCategories.has('agent-sorry') ? SORRY_TURN : 0) | (messageTokens === 1 ? ONE_WORD_TURN : 0));
        if (isUser) {
            this.userTokens += messageTokens;
            if (hitCategories.has('swear-mild') || hitCategories.has('swear-strong'))
                addSession(this.swearSessions, session);
            if (record.ts >= info.lastPromptTs) {
                info.lastPromptThanks = thanks;
                info.lastPromptTs = record.ts;
            }
            const p = this.prompt;
            p.count++;
            p.byMonth[month]++;
            p.words += messageTokens;
            p.lengthBuckets[LENGTH_BUCKETS.findIndex(limit => messageTokens <= limit)]++;
            if (messageTokens > p.longestWords) {
                p.longestWords = messageTokens;
                p.longestMonth = month;
            }
            if (messageTokens === 1) {
                p.oneWord++;
                if (onlyToken && this.oneWordLexicon.has(onlyToken))
                    this.oneWords.set(onlyToken, (this.oneWords.get(onlyToken) ?? 0) + 1);
            }
            const opening = opener?.join(' ');
            if (opening && this.safeSketchTerm(opening))
                this.openers.add(opening, session, day, openerCapitalized);
            if (/\?\s*$/.test(split.prose.at(-1) ?? ''))
                p.questions++;
            if (letterCount >= 3) {
                this.letterPrompts++;
                if (!hasUpper)
                    p.lowercaseOnly++;
            }
            if (capsWords >= 3 && capsWords / letterWords >= 0.5)
                p.shouting++;
            if (exclaim)
                p.exclaims++;
        }
        else {
            this.agentTokens += messageTokens;
            if (exclaim)
                this.agent.exclaims++;
            if (record.harness && marks.catchphrases) {
                this.catchphrasesByHarness[record.harness] = (this.catchphrasesByHarness[record.harness] ?? 0) + marks.catchphrases;
            }
            const first = agentOpener?.[0];
            const opening = first && this.agentMatcher.get(first)?.find(p => p.tokens.length >= 2 &&
                p.tokens.length <= agentOpener.length && p.tokens.every((token, i) => token === agentOpener[i]));
            if (opening) {
                const state = this.agentOpeners.get(opening.key) ?? { count: 0, sessions: new Set() };
                state.count++;
                addSession(state.sessions, session);
                this.agentOpeners.set(opening.key, state);
            }
        }
    }
    countScript(token) {
        for (const [name, re] of scripts) {
            if (re.test(token)) {
                this.scripts[name] = (this.scripts[name] ?? 0) + 1;
                return;
            }
        }
    }
    matchPhrases(tokens, matcher, hits, hour, month, session, marks) {
        let nextPosition;
        for (let i = 0; i < tokens.length; i++) {
            const phrases = matcher.get(tokens[i]);
            if (!phrases)
                continue;
            for (const phrase of phrases) {
                if (i < (nextPosition?.get(phrase.category) ?? 0) || i + phrase.tokens.length > tokens.length ||
                    !phrase.tokens.every((token, offset) => token === tokens[i + offset]))
                    continue;
                const state = this.categories.get(phrase.category);
                state.total++;
                state.byHour[hour]++;
                state.byMonth[month]++;
                addSession(state.sessions, session);
                const term = state.terms.get(phrase.key) ?? { count: 0, sessions: new Set() };
                term.count++;
                addSession(term.sessions, session);
                state.terms.set(phrase.key, term);
                hits.add(phrase.category);
                (nextPosition ??= new Map()).set(phrase.category, i + phrase.tokens.length);
                if (phrase.category === 'why')
                    marks.why++;
                if (phrase.category === 'agent-agree' &&
                    (phrase.key === "you're absolutely right" || phrase.key === 'you are absolutely right'))
                    marks.catchphrases++;
                if (phrase.category === 'thanks') {
                    const lang = THANKS_LANGUAGES[phrase.key] ?? 'en';
                    this.thanksByLanguage[lang] = (this.thanksByLanguage[lang] ?? 0) + 1;
                }
            }
        }
    }
    safeSketchTerm(term) {
        return term.length <= CONTENT_GATES.maxChars && !term.includes(MARK);
    }
    countOpenVocabulary(tokens, capital, isUser, session, day) {
        const words = isUser ? this.userWords : this.agentWords;
        // Identifier-like and numeric tokens act as hard phrase boundaries.
        const canEnd = [];
        for (let start = 0; start < tokens.length;) {
            let end = start;
            for (; end < tokens.length; end++) {
                const token = tokens[end];
                if (!this.safeSketchTerm(token))
                    break;
                const keep = !isStopword(token, this.preview);
                canEnd[end] = keep;
                if (keep && (token.length >= 2 || CJK.test(token)))
                    words.add(token, session, day, capital[end]);
            }
            if (isUser) {
                // Keep the sketch's update order: changing it can change which keys are evicted.
                for (let n = 2; n <= 4; n++) {
                    for (let i = start; i + n <= end; i++) {
                        if (!canEnd[i + n - 1])
                            continue;
                        let term = tokens[i];
                        let capitalized = capital[i];
                        for (let j = i + 1; j < i + n; j++) {
                            term += ' ' + tokens[j];
                            capitalized ||= capital[j];
                        }
                        if (term.length <= CONTENT_GATES.maxChars)
                            this.userPhrases.add(term, session, day, capitalized);
                    }
                }
            }
            start = end + 1;
        }
    }
    passes(key, entry) {
        const g = CONTENT_GATES;
        const lower = entry.count - entry.error;
        return lower >= g.minCount && entry.sessions.length >= g.minSessions && entry.days.length >= g.minDays &&
            entry.capitalized / lower <= g.maxCapitalizedShare && validOpenTerm(key, this.preview) && !this.lexiconTerms.has(key) &&
            (!this.neighbours.size || !key.split(' ').some(word => this.neighbours.has(this.neighbourDigest(word))));
    }
    // Phase 2 phrase quality (stricter only). Phase 1 lexicon phrases ("still failing") are already excluded in passes().
    // 0. A phrase that starts or ends with a lexicon phrase is dropped too: that part is already counted and shown, and
    //    the rest is its own candidate ("check the amber build", "revert the interrupted build").
    // 1. A leading article plus one word ("the amber") is not a phrase.
    // 2. A phrase may not start mid-clause:
    //    - on a function word other than an article ("is still failing", "at midnight");
    //    - on a word that some other word (not an article) precedes in at least FRAGMENT_SHARE of its uses
    //      ("sure the amber": "make sure"; "error on the replay": "same error").
    // 3. A phrase may not end mid-clause: on a word that one word follows in at least FRAGMENT_SHARE of its uses
    //    ("make sure the amber": "amber build").
    // 4. An article-led phrase is dropped when the same phrase without the article survives ("the amber build").
    // 5. Overlapping n-grams collapse to the maximal phrase when the shorter one's count is within SUBGRAM_RATIO of it.
    phraseCandidates(limit) {
        if (this.suppressCandidates)
            return [];
        const pool = this.userPhrases.top(limit * 4, (term, e) => this.passes(term, e)).map(([term, e]) => ({
            term, count: e.count - e.error, sessions: e.sessions.length, days: e.days.length,
        }));
        // The strongest single left and right neighbour of every word, from the counted bigrams.
        const leftOf = new Map();
        const rightOf = new Map();
        for (const [key, entry] of this.userPhrases.table) {
            const space = key.indexOf(' ');
            if (space < 0 || key.indexOf(' ', space + 1) >= 0)
                continue;
            const first = key.slice(0, space);
            const second = key.slice(space + 1);
            const n = entry.count - entry.error;
            if (!ARTICLES.has(first))
                leftOf.set(second, Math.max(leftOf.get(second) ?? 0, n));
            rightOf.set(first, Math.max(rightOf.get(first) ?? 0, n));
        }
        const uses = (word) => this.userWords.lower(word);
        const boundTo = (neighbour, word) => {
            const total = uses(word);
            return neighbour !== undefined && total > 0 && neighbour >= total * FRAGMENT_SHARE;
        };
        const shaped = pool.filter(({ term }) => {
            const words = term.split(' ');
            const first = words[0];
            const last = words.at(-1);
            if (words.length === 2 && ARTICLES.has(first))
                return false;
            for (let k = 1; k < words.length && k <= 3; k++) {
                if (this.lexiconTerms.has(words.slice(0, k).join(' ')) || this.lexiconTerms.has(words.slice(-k).join(' ')))
                    return false;
            }
            if (!ARTICLES.has(first) && isStopword(first, this.preview))
                return false;
            if (!ARTICLES.has(first) && boundTo(leftOf.get(first), first))
                return false;
            if (boundTo(rightOf.get(last), last))
                return false;
            return true;
        });
        const present = new Set(shaped.map(c => c.term));
        const unarticled = shaped.filter(({ term }) => {
            const [first, ...rest] = term.split(' ');
            return !(ARTICLES.has(first) && present.has(rest.join(' ')));
        });
        const inside = (outer, inner) => outer !== inner && ` ${outer} `.includes(` ${inner} `);
        return unarticled
            .filter(c => !unarticled.some(o => inside(o.term, c.term) && c.count <= o.count * SUBGRAM_RATIO))
            .slice(0, limit);
    }
    candidates(sketch, limit) {
        if (this.suppressCandidates)
            return [];
        return sketch.top(limit, (term, e) => this.passes(term, e)).map(([term, e]) => ({
            term, count: e.count - e.error, sessions: e.sessions.length, days: e.days.length,
        }));
    }
    finish(join) {
        if (this.failed)
            throw new Error('CONTENT_ANALYSIS_UNAVAILABLE');
        const start = performance.now();
        const chapter = this.finishChapter(join);
        if (this.analysisMs + performance.now() - start >= this.totalBudgetMs)
            throw new Error('CONTENT_ANALYSIS_UNAVAILABLE');
        return chapter;
    }
    finishChapter(join) {
        const lexiconVersion = this.preview ? 'lex-2026.1-preview' : 'lex-2026.1-en';
        const words = this.agentTokens ? this.candidates(this.userWords, 400).flatMap(word => {
            const a = word.count;
            const b = Math.min(this.agentTokens, this.agentWords.upper(word.term));
            if (a / this.userTokens <= b / this.agentTokens)
                return [];
            const rate = (a + b) / (this.userTokens + this.agentTokens);
            const pairs = [[a, this.userTokens * rate], [b, this.agentTokens * rate],
                [this.userTokens - a, this.userTokens * (1 - rate)], [this.agentTokens - b, this.agentTokens * (1 - rate)]];
            const g2 = 2 * pairs.reduce((sum, [n, expected]) => n ? sum + n * Math.log(n / expected) : sum, 0);
            return g2 >= 10.83 ? [{ ...word, agentCountAtMost: b, g2: Math.round(g2 * 100) / 100 }] : [];
        }).sort((a, b) => b.g2 - a.g2).slice(0, 15) : [];
        const topLexicon = (terms, censored = false) => [...terms].sort((a, b) => b[1].count - a[1].count).slice(0, 5)
            .map(([canonical, state]) => {
            const term = censored ? censor(canonical) : canonical;
            return { term, display: displayLexiconTerm(term), count: state.count, sessions: state.sessions.size };
        });
        const lexicon = this.vocabulary.flatMap(c => {
            const state = this.categories.get(c.id);
            return state.total ? [{
                    id: c.id, role: c.role, shareEligible: c.shareEligible, total: state.total, messages: state.messages,
                    sessions: state.sessions.size, byHour: state.byHour, byMonth: state.byMonth,
                    topTerms: topLexicon(state.terms, c.censor),
                    ...(HEADLINE_TERMS[c.id] ? { headline: Object.fromEntries(HEADLINE_TERMS[c.id].map(term => [term, state.terms.get(term)?.count ?? 0])) } : {}),
                }] : [];
        });
        const cat = (id) => this.categories.get(id);
        const withPrompts = this.sessionInfo.filter(s => Number.isFinite(s.lastPromptTs));
        if (join) {
            for (const [id, index] of this.sessionIndex) {
                const metadata = join.data.sessionMap.get(id);
                const session = this.sessionInfo[index];
                if (!metadata)
                    continue;
                session.start = Math.min(session.start, metadata.startTsMs);
                session.end = Math.max(session.end, metadata.endTsMs);
            }
        }
        const long = withPrompts.filter(s => s.end - s.start >= 2 * 3_600_000);
        const short = withPrompts.filter(s => s.end - s.start < 30 * 60_000);
        const rate = (sessions) => sessions.length >= 10 ? round(sessions.filter(s => s.lastPromptThanks).length / sessions.length) : null;
        const peak = (hours) => hours.reduce((best, n, h) => n > hours[best] ? h : best, 0);
        const swearHours = cat('swear-strong').byHour.map((n, h) => n + cat('swear-mild').byHour[h]);
        const swearTotal = swearHours.reduce((a, b) => a + b, 0);
        const swearPeak = peak(swearHours);
        const whyPeak = peak(cat('why').byHour);
        const redactions = (hits) => {
            const counts = { secret: 0, pii: 0, identifier: 0 };
            for (const [rule, n] of Object.entries(hits))
                counts[RULE_CLASS[rule]] += n;
            return counts;
        };
        const safety = redactions(this.redactions);
        const sketch = (s) => ({ capacity: s.capacity * 2, evictions: s.evictions, errorFloor: s.floor });
        const [winner] = [...this.oneWords].sort((a, b) => b[1] - a[1]);
        const phrases = this.phraseCandidates(20);
        // Openers are a prompt's first two words, so only the article-plus-one-word rule applies ("the quiet").
        const openers = this.prompt.count >= 50 ? this.candidates(this.openers, 10)
            .filter(({ term }) => { const words = term.split(' '); return !(words.length === 2 && ARTICLES.has(words[0])); }) : [];
        const emoji = (s) => s.top(10, (term, e) => e.count - e.error >= 3 && validEmoji(term))
            .map(([emoji, e]) => ({ emoji, name: EMOJI_NAMES[emoji], count: e.count - e.error }));
        let goOnStreak = 0;
        let goOnStreakTerm = null;
        for (const session of this.sessionInfo) {
            let streak = 0;
            let sameTerm = null;
            if (session.turnsOutOfOrder) {
                const order = session.turnTimes.map((_, i) => i).sort((a, b) => session.turnTimes[a] - session.turnTimes[b]);
                session.turnTimes = order.map(i => session.turnTimes[i]);
                session.turnFlags = order.map(i => session.turnFlags[i]);
                session.turnsOutOfOrder = false;
            }
            for (const flags of session.turnFlags) {
                if (!(flags & USER_TURN))
                    continue;
                const goOn = this.goOnWords[(flags >> GO_ON_SHIFT) - 1];
                if (!goOn) {
                    streak = 0;
                    sameTerm = null;
                    continue;
                }
                if (!streak)
                    sameTerm = goOn;
                else if (sameTerm !== goOn)
                    sameTerm = null;
                streak++;
                if (streak > goOnStreak || (streak === goOnStreak && sameTerm && !goOnStreakTerm)) {
                    goOnStreak = streak;
                    goOnStreakTerm = sameTerm;
                }
            }
        }
        return {
            lexiconVersion, lexicon,
            style: {
                prompts: this.prompt.count, words: this.prompt.words, oneWord: this.prompt.oneWord,
                oneWordTop: winner ? { term: winner[0], display: displayLexiconTerm(winner[0]), count: winner[1] } : null,
                promptsWithLetters: this.letterPrompts, lengthBuckets: this.prompt.lengthBuckets,
                longestWords: this.prompt.longestWords, longestMonth: this.prompt.longestMonth < 0 ? null : this.prompt.longestMonth + 1,
                lowercaseShare: round(this.prompt.lowercaseOnly / Math.max(this.letterPrompts, 1)),
                questionShare: round(this.prompt.questions / Math.max(this.prompt.count, 1)),
                capsPrompts: this.prompt.shouting, userExclaimPrompts: this.prompt.exclaims, agentExclaimReplies: this.agent.exclaims,
                codeShareEstimate: round(this.userOther / Math.max(this.userOther + this.userProse, 1)),
                stackLines: this.stackLines, scripts: this.scripts,
            },
            emoji: { user: emoji(this.userEmoji), agent: emoji(this.agentEmoji), total: this.userEmojiTotal + this.agentEmojiTotal },
            combos: {
                swearPeakHour: swearHours[swearPeak] >= 10 && this.swearSessions.size >= 3 ? swearPeak : null,
                swearSessions: this.swearSessions.size,
                whyPeakHour: cat('why').total >= 25 && cat('why').byHour[whyPeak] >= 10 ? whyPeak : null,
                pleasePer100ByMonth: cat('please').byMonth.map((n, m) => this.prompt.byMonth[m] >= 20 ? round(n / this.prompt.byMonth[m] * 100) : null),
                thanksLastPromptLong: long.length >= 10 && short.length >= 10 ? rate(long) : null,
                thanksLastPromptShort: long.length >= 10 && short.length >= 10 ? rate(short) : null,
                apologies: { agent: cat('agent-sorry').total, user: cat('sorry-user').total },
                agentOpener: topLexicon(new Map([...this.agentOpeners].filter(([, row]) => row.count >= 20 && row.sessions.size >= 5)))[0] ?? null,
                goOnStreak, goOnStreakTerm, thanksByLanguage: this.thanksByLanguage, catchphrasesByHarness: this.catchphrasesByHarness,
                swearAtRhythmPeak: join?.rhythmHour != null && swearTotal >= 10 && this.swearSessions.size >= 3
                    ? swearHours[join.rhythmHour] : null,
                ...this.metadataCombos(join),
            },
            safety,
            ...((phrases.length || words.length || openers.length) ? { private: { localOnly: true, reviewRequired: true, phrases, words, openers } } : {}),
            receipt: {
                mode: 'content-opt-in', fieldsRead: CONTENT_FIELDS, fieldsNeverRead: CONTENT_EXCLUDED,
                ...(this.identifierSourcesRead ? { vetoOnlyFields: CONTENT_VETO_ONLY } : {}),
                categoriesDerived: lexicon.map(c => c.id), lexiconHash: LEXICON_HASHES[lexiconVersion], rawBytesPersisted: 0,
                recordsSeen: this.recordsSeen, charsSeen: this.charsSeen, oversizedMessagesSkipped: this.oversizedMessagesSkipped + this.deferredMessagesSkipped,
                duplicateMessagesSkipped: this.duplicateMessagesSkipped,
                ...(this.timeBudgetMessagesSkipped ? { timeBudgetMessagesSkipped: this.timeBudgetMessagesSkipped } : {}),
                ...(this.tokenLimitMessagesSkipped ? { tokenLimitMessagesSkipped: this.tokenLimitMessagesSkipped } : {}),
                ...(this.injectedMessagesSkipped ? { injectedMessagesSkipped: this.injectedMessagesSkipped } : {}),
                ...(this.suppressCandidates ? { phraseCandidatesSuppressed: true } : {}),
                proseShare: round(this.proseChars / Math.max(this.proseChars + this.otherChars, 1)),
                droppedLinesByKind: Object.fromEntries(Object.entries(this.lineKinds).filter(([k]) => k !== 'prose' && k !== 'blank')),
                harnessWrapperBlocksDropped: this.wrapperBlocks, redactions: { user: safety, agent: redactions(this.agentRedactions) },
                sketches: { userWords: sketch(this.userWords), agentWords: sketch(this.agentWords), phrases: sketch(this.userPhrases),
                    openers: sketch(this.openers), userEmoji: sketch(this.userEmoji), agentEmoji: sketch(this.agentEmoji) },
                gates: CONTENT_GATES,
            },
        };
    }
    metadataCombos(join) {
        let whyDuringLongestNight = null;
        let mainEventLastPromptThanks = null;
        let oneWordLeashMaxToolCalls = null;
        let apologiesAfterError = null;
        if (join) {
            const { data, night, mainSession } = join;
            const sessionFor = (id) => {
                const index = this.sessionIndex.get(id);
                return index === undefined ? undefined : this.sessionInfo[index];
            };
            const prompts = groupBy(data.humanPrompts, p => p.sessionId);
            const tools = groupBy(data.toolCalls.filter(t => data.capability(t.sessionId, 'toolNames') !== 'absent'), t => data.rootId(t.sessionId));
            let errorsWithReply = 0, apologies = 0;
            for (const t of data.toolCalls) {
                if (t.isError !== true || data.capability(t.sessionId, 'toolErrors') === 'absent')
                    continue;
                const session = sessionFor(t.sessionId);
                if (!session)
                    continue;
                const i = lowerBound(session.turnTimes, t.tsMs + 1, ts => ts);
                const reply = session.turnFlags.slice(i, i + 2).find(flags => !(flags & USER_TURN));
                if (reply === undefined)
                    continue;
                errorsWithReply++;
                if (reply & SORRY_TURN)
                    apologies++;
            }
            if (errorsWithReply)
                apologiesAfterError = { errorsWithReply, apologies };
            if (mainSession) {
                const session = sessionFor(mainSession);
                const last = prompts.get(mainSession)?.at(-1);
                if (last && last.tsMs === session?.lastPromptTs)
                    mainEventLastPromptThanks = session.lastPromptThanks;
            }
            if (night && night.start <= night.end) {
                for (const { turnTimes, turnFlags } of this.sessionInfo) {
                    const first = lowerBound(turnTimes, night.start, ts => ts);
                    for (let i = first; i < turnTimes.length && turnTimes[i] <= night.end; i++) {
                        if (turnFlags[i] & USER_TURN) {
                            whyDuringLongestNight = (whyDuringLongestNight ?? 0) + Number(Boolean(turnFlags[i] & WHY_TURN));
                        }
                    }
                }
            }
            for (const [id, rows] of prompts) {
                const calls = tools.get(id);
                const session = sessionFor(id);
                if (!calls || !session)
                    continue;
                const { turnTimes, turnFlags } = session;
                for (const [i, prompt] of rows.entries()) {
                    const match = lowerBound(turnTimes, prompt.tsMs, ts => ts);
                    const flags = turnFlags[match] ?? 0;
                    if (turnTimes[match] !== prompt.tsMs || !(flags & USER_TURN) || !(flags & ONE_WORD_TURN) || turnTimes[match + 1] === prompt.tsMs ||
                        rows[i + 1]?.tsMs === prompt.tsMs || rows[i - 1]?.tsMs === prompt.tsMs)
                        continue;
                    const until = rows[i + 1]?.tsMs ?? Infinity;
                    const from = lowerBound(calls, prompt.tsMs, t => t.tsMs);
                    const to = lowerBound(calls, until, t => t.tsMs);
                    oneWordLeashMaxToolCalls = Math.max(oneWordLeashMaxToolCalls ?? 0, to - from);
                }
            }
        }
        return { whyDuringLongestNight, mainEventLastPromptThanks, oneWordLeashMaxToolCalls, apologiesAfterError };
    }
}
const encoder = new TextEncoder();
function round(n) { return Math.round(n * 1000) / 1000; }
export function buildContentChapter(analyzer, join) {
    return analyzer.finish(join);
}
