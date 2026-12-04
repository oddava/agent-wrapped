// Lints the content-chapter copy bank and NOTES.md, then plays the bank against data.
// Run from the repo root:  node production/narrative/content/lint-content.mjs [--fixtures] [--scenarios]
//
// 1. Every template and its rendered form: src/report/copy-lint.ts rules + the v2 house rules (../v2/lint.mjs)
//    + the content-mode rules (PLAN.md §8, prototype/lint-lines.ts) + bank checks (tokens, estimates, lexicon
//    membership, share-caption safety, presentation mode, variant counts).
// 2. The five production fixtures (their synthetic `content` blocks): derives every cfact/cval and token from
//    the definitions in copybank-content.json _meta, picks the first eligible variant per film beat, renders it
//    with real values and lints the result. This is the "true for any data that selects it" check.
// 3. Hand-built scenarios for branches the fixtures do not reach (huge counts, reversed ledgers, empty jar).
// Imports TypeScript sources directly (Node >= 23 strips types), so it never needs a build.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const { lintText } = await import(new URL('../../../src/report/copy-lint.ts', import.meta.url).href);
const { CATEGORIES } = await import(new URL('../../../src/report/content/lexicons.ts', import.meta.url).href);
const read = (rel) => readFileSync(fileURLToPath(new URL(rel, import.meta.url)), 'utf8');

const HOUSE = [
  { rule: 'exclamation-mark', regex: /!/ },
  { rule: 'forced-slang', regex: /\b(bestie|slay|feral|vibes?|in this economy|no cap|rizz|chokehold|lowkey|highkey|main character)\b/i },
  { rule: 'mental-state', regex: /\b(while you slept|you slept|you were tired|exhausted|burn(ed|t)? ?out|frustrated|stressed|procrastinat\w*)\b/i },
  { rule: 'report-voice', regex: /\b(covered records|qualifying days?|the record holds|in the record)\b/i },
  { rule: 'any-emoji', regex: /\p{Extended_Pictographic}/u },
  { rule: 'content-mental-state', regex: /\b(frustrat\w*|angry|anger|rage|upset|annoyed|stressed|mad at|losing it|meltdown|you snapped|felt|feeling|confused|grateful|happy|sad)\b/i },
  { rule: 'content-didnt-look', regex: /we didn['’]t look/i },
  { rule: 'it-is-not-x-it-is-y', regex: /\b(it['’]s|this is|that['’]s) not [^.]+, it['’]s\b/i },
  { rule: 'vendor-name', regex: /\b(claude|anthropic|openai|gpt|codex|gemini|google|cursor|copilot|opencode)\b/i },
  { rule: 'uncensored-swear', regex: /\b(fuck\w*|shit\w*|bullshit|asshole|goddamn|damn\w*|crap|wtf|ffs)\b/i },
];

const SAMPLE = {
  year: '2026', sessionDuration: '≈ 4 h 40 min', sessionTools: '118 tool calls', promptsN: '3,266',
  spanStart: '21:49', spanEnd: '03:58', nightPromptsN: '24', nightWhyN: '9',
  absRightN: '1,312', absRightPerDay: '4.4', agreeN: '2,140', agreeTop: 'Good catch', agreeTopN: '402',
  agentSorryN: '4,344', userSorryN: '1,008', userSorryTimes: '1,008 times',
  pleaseN: '1,018', thanksN: '472', pleaseTimes: '1,018 times', thanksTimes: '472 times',
  oneWordN: '2,369', oneWordTop: 'continue', oneWordTopN: '1,204',
  swearN: '911', swearPeakHour: '22:00', swearTopCensored: 'f***', swearTopN: '446',
  whyN: '2,356', whyPeakHour: '15:00', whyDaypart: 'afternoon', whyEvery: '9',
  confTop: 'Production ready', confTopN: '4,469', brokenTop: 'Still failing', brokenTopN: '486', confN: '9,880', notWorkingN: '1,212',
  instrTop: 'make sure', instrTopN: '1,691',
  gradeTermCap: 'Perfect', agentGradeN: '4,409', userGradeN: '479', userGradeTimes: '479 times', praiseN: '2,210', praiseTop: 'nice',
  openerTop: 'Great question', openerTopN: '4,505',
  agentExclaimN: '13,399', userExclaimN: '12',
  undoTop: 'revert', undoTopN: '446', undoN: '1,190',
  capsN: '468', lowercasePct: '58%', capitalPct: '42%', questionPct: '2%', questionPer100: '2',
  longestWords: '1,468', longestPages: '3', longestMonth: 'April', medianRange: '4 to 10',
  agentEmojiName: 'the green check', agentEmojiTopN: '4,409', agentEmojiN: '6,120', userEmojiName: 'the rocket', userEmojiTopN: '460', userEmojiN: '612',
  pleaseFirstRate: '12', pleaseFirstMonth: 'January', pleaseLastRate: '4', pleaseLastMonth: 'December', pleaseAvgRate: '7',
  politeMonth: 'February', politeMonthRate: '15',
  thanksLongPct: '41%', thanksShortPct: '9%',
  streakTermCap: 'Continue', streakN: '14',
  codePct: '75%', prosePct: '25%', codeFraction: '3 in 4', stackN: '1,401',
  thanksLangN: '5', thanksLang1: 'French', thanksLang2: 'German',
  scriptsN: '4', scriptList: 'Latin, Cyrillic, Han and Hangul', topScript: 'Latin', otherScriptList: 'Cyrillic, Han and Hangul',
  phrase: 'same error again', phraseSessionsN: '31', phraseMinN: '44', phraseDaysN: '27',
  yourWordsList: 'nah, lol, tbh', yourWord1: 'nah', yourWord1N: '212',
  openingTop: 'ok', openingTopN: '535', openingEvery: '6',
  secretCountCap: '≈ 23 strings', piiCount: '≈ 19 things', identifierCount: '69',
  userTextsN: '22,340', agentTextsN: '44,446', keptN: '2',
};
const ESTIMATE_TOKENS = ['sessionDuration', 'codePct', 'prosePct', 'codeFraction', 'stackN', 'longestPages', 'secretCountCap', 'piiCount', 'identifierCount'];
const LOCAL_ONLY_TOKENS = ['phrase', 'yourWordsList', 'yourWord1', 'yourWord1N', 'thanksLang1', 'thanksLang2', 'thanksLangN', 'scriptList',
  'scriptsN', 'topScript', 'otherScriptList', 'secretCountCap', 'piiCount', 'identifierCount', 'swearPeakHour', 'whyPeakHour',
  'spanStart', 'spanEnd', 'longestMonth', 'pleaseFirstMonth', 'pleaseLastMonth', 'politeMonth', 'sessionDuration', 'openingTop', 'openingTopN'];
const ALL_LEX = CATEGORIES.map((c) => c.id);
const TERM_SOURCES = {
  'cval.oneWordTop': ['go-on', 'why', 'undo', 'please', 'thanks'], 'cval.instrTop': ['instruction'], 'cval.undoTop': ['undo'],
  'cval.confTop': ['agent-confident'], 'cval.openerTop': ['agent-agree', 'agent-confident', 'agent-narration'],
  'cval.openingTop': ALL_LEX, 'cval.agreeTop': ['agent-agree'], 'cval.praiseTop': ['praise'], 'cval.brokenTop': ['not-working', 'again-still'],
  'cval.gradeTerm': ['agent-confident'],
};
const PRIVATE_BEATS = /^content-(safety|phrase|your-words|multithanks|scripts|swear-jar|opening-move)$/;
const INSIGHT_BEATS = /^content-(catchphrase|apology|manners|one-word|swear-jar|why|confidence|instruction|grade-inflation|openers|exclaim|undo|caps|lowercase|questions|length|emoji|please-year|thanks-long|streak|code|stack|multithanks|scripts|phrase|your-words|opening-move|safety)$/;
const lexicon = new Map(CATEGORIES.map((c) => [c.id, new Set(c.phrases)]));

const problems = [];
const warnings = [];
let checked = 0;
function check(text, path) {
  if (!text) return;
  checked += 1;
  for (const v of lintText(text, path)) problems.push(`${path} [${v.rule}] …${v.snippet}…`);
  for (const { rule, regex } of HOUSE) if (regex.test(text)) problems.push(`${path} [house:${rule}] ${text}`);
}
const render = (text, values, path, strict = false) => text.replace(/\{(\w+)\}/g, (m, t) => {
  if (t in values) return values[t];
  if (!strict && t in SAMPLE) return SAMPLE[t];
  problems.push(`${path} [${strict ? 'token-not-derivable' : 'unknown-token'}] ${m}`);
  return m;
});

// ------------------------------------------------------------------ bank checks
const bank = JSON.parse(read('./copybank-content.json'));
const meta = bank._meta;
const defined = new Set();
for (const group of [meta.newFacts, meta.newValues]) for (const key of Object.keys(group)) for (const k of key.split(' / ')) defined.add(k.trim());
function hiddenInPresentation(when, seen = new Set()) {
  const s = typeof when === 'string' ? when : JSON.stringify(when);
  if (/"cfact\.presentation"/.test(s)) return true;
  for (const [f] of s.matchAll(/cfact\.\w+/g)) {
    if (seen.has(f)) continue;
    seen.add(f);
    const def = meta.newFacts[f] || '';
    if (/not cfact\.presentation/.test(def) || hiddenInPresentation(def, seen)) return true;
  }
  return false;
}
function walkWhen(w, visit) {
  if (!w || typeof w !== 'object') return;
  for (const [op, arg] of Object.entries(w)) {
    if (op === 'all' || op === 'any') arg.forEach((c) => walkWhen(c, visit));
    else if (op === 'exists') visit(op, arg, undefined);
    else visit(op, arg[0], arg[1]);
  }
}
let variants = 0;
const perBeat = {};
const ids = new Set();
for (const [beat, list] of Object.entries(bank)) {
  if (beat === '_meta') continue;
  perBeat[beat] = list.length;
  for (const v of list) {
    variants += 1;
    const path = `${beat}.${v.id}`;
    if (ids.has(path)) problems.push(`${path} [duplicate-id]`);
    ids.add(path);
    if (!v.when || typeof v.text !== 'string' || !v.tone) problems.push(`${path} [schema] missing when, tone or text`);
    walkWhen(v.when, (op, p, value) => {
      if (!/^(cfact|cval|content|fact|report|ui)\./.test(p)) problems.push(`${path} [unknown-path] ${p}`);
      if (/^(cfact|cval)\./.test(p) && !defined.has(p)) problems.push(`${path} [undefined-${p.split('.')[0]}] ${p}`);
      if (op === 'eq' && typeof value === 'string' && TERM_SOURCES[p] && !TERM_SOURCES[p].some((c) => lexicon.get(c)?.has(value))) {
        problems.push(`${path} [term-not-in-lexicon] ${p} = "${value}"`);
      }
    });
    for (const t of ESTIMATE_TOKENS) {
      if (!v.text.includes(`{${t}}`)) continue;
      const ok = SAMPLE[t].startsWith('≈') || new RegExp(`(≈ |[Aa]bout )\\{${t}\\}`).test(v.text);
      if (!ok) problems.push(`${path} [estimate-missing-tilde] {${t}}`);
      if (v.epistemic !== 'estimated') problems.push(`${path} [estimate-token-in-${v.epistemic}-line] {${t}}`);
    }
    for (const t of ['phraseMinN', 'phraseSessionsN', 'phraseDaysN', 'yourWord1N', 'openingTopN', 'openingEvery']) {
      if (v.text.includes(`{${t}}`) && !new RegExp(`([Aa]t least[^.]*\\{${t}\\}|\\{${t}\\}\\+)`).test(v.text)) problems.push(`${path} [lower-bound-needs-at-least] {${t}}`);
    }
    if (beat === 'content-share-caption') {
      for (const t of LOCAL_ONLY_TOKENS) if (v.text.includes(`{${t}}`)) problems.push(`${path} [share-local-token] {${t}}`);
      if (/\{swear(?!TopCensored\}|N\})\w*\}/.test(v.text)) problems.push(`${path} [share-uncensored-swear]`);
      if (!/coding agent|coding-agent/.test(v.text)) problems.push(`${path} [share-no-context] caption must name coding agents`);
      if (!JSON.stringify(v.when).includes('report.isDemo')) problems.push(`${path} [share-demo-gate] missing report.isDemo gate`);
    }
    if (PRIVATE_BEATS.test(beat) && !hiddenInPresentation(v.when)) problems.push(`${path} [presentation-gate] private beat not hidden in presentation mode`);
    check(v.text, `bank:${path}:template`);
    check(render(v.text, {}, path), `bank:${path}:rendered`);
  }
}
for (const [beat, n] of Object.entries(perBeat)) {
  if (INSIGHT_BEATS.test(beat) && (n < 3 || n > 6)) problems.push(`${beat} [variant-count] ${n} variants, want 3 to 6`);
}

// ------------------------------------------------------------------ NOTES.md (rows "| n | line | … |")
let notesLines = 0;
try {
  for (const row of read('./NOTES.md').split('\n')) {
    const m = /^\|\s*\d+\s*\|\s*(.+?)\s*\|/.exec(row);
    if (!m) continue;
    notesLines += 1;
    check(m[1].replace(/\s*\(`[^`]*`\)\s*$/, ''), `NOTES.md:"${m[1].slice(0, 40)}"`);
  }
} catch { warnings.push('NOTES.md not found'); }

// ------------------------------------------------------------------ evaluator
function holds(w, s) {
  if (!w) return false;
  return Object.entries(w).every(([op, arg]) => {
    if (op === 'all') return arg.every((c) => holds(c, s));
    if (op === 'any') return arg.some((c) => holds(c, s));
    if (op === 'exists') return s[arg] !== undefined && s[arg] !== null;
    const [p, val] = arg; const x = s[p];
    if (x === undefined || x === null) return false;
    if (op === 'eq') return x === val;
    if (op === 'gt') return x > val;
    if (op === 'gte') return x >= val;
    if (op === 'lte') return x <= val;
    throw new Error(`unknown op ${op}`);
  });
}
const filmBeats = Object.keys(bank).filter((k) => k !== '_meta' && !/^content-(consent|terminal|scan|interstitial|presentation|forget|receipt|review)/.test(k));
function play(name, s, tokens, strict) {
  const picks = [];
  for (const beat of filmBeats) {
    const v = bank[beat].find((x) => holds(x.when, s));
    if (!v) continue;
    const text = render(v.text, tokens, `${name}:${beat}.${v.id}`, strict);
    check(text, `${name}:${beat}.${v.id}`);
    picks.push(`${beat.replace('content-', '')}.${v.id}: ${text}`);
  }
  if (s['cfact.presentation'] && picks.some((p) => PRIVATE_BEATS.test(`content-${p.split('.')[0]}`))) problems.push(`${name}: presentation mode shows a private beat`);
  if (s['cfact.on'] === false && picks.length) problems.push(`${name}: content off but beats still play`);
  return picks;
}

// ------------------------------------------------------------------ derivation from a real report (the _meta definitions, in code)
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const LANG = { en: 'English', de: 'German', fr: 'French', es: 'Spanish', it: 'Italian', pt: 'Portuguese', ru: 'Russian', zh: 'Chinese', ja: 'Japanese', ko: 'Korean', tr: 'Turkish', pl: 'Polish', nl: 'Dutch' };
const EMOJI_NAME = { '✅': 'the green check', '🚀': 'the rocket', '🔍': 'the magnifying glass', '✨': 'the sparkles', '🙌': 'the raised hands', '🧪': 'the test tube' };
const BUCKETS = ['one word', '2 to 3', '4 to 10', '11 to 30', '31 to 100', '101 to 300', 'over 300'];
const n = (x) => Math.round(x).toLocaleString('en-US');
const pct = (x) => `${Math.round(x * 100)}%`;
const times = (x) => (x === 0 ? 'zero times' : x === 1 ? 'once' : x === 2 ? 'twice' : `${n(x)} times`);
const hh = (h) => `${String(h).padStart(2, '0')}:00`;
const cap = (t) => { const d = t.replace(/'/g, '’').replace(/’/g, "'"); return d.charAt(0).toUpperCase() + d.slice(1) + (/(^| )(the|at|you)$/.test(d) ? '…' : ''); };
const display = (t) => t + (/(^| )(the|at|you)$/.test(t) ? '…' : '');
function strictTop(rows, key = 'count') {
  const s = [...rows].sort((a, b) => b[key] - a[key]);
  if (!s.length || (s[1] && s[1][key] === s[0][key])) return null;
  return s[0];
}
function derive(r, opts = {}) {
  const c = r.content;
  const s = { 'cfact.on': Boolean(c), 'cfact.presentation': Boolean(opts.presentation), 'report.isDemo': false, 'ui.surface': 'film' };
  const t = {};
  if (!c) return { s, t };
  Object.assign(s, { 'fact.session': r.mainEvent?.eligible === true, 'fact.stableTime': true, 'report.capabilities.toolNames': r.capabilities?.toolNames,
    'report.mainEvent.toolCalls': r.mainEvent?.toolCalls });
  const pres = s['cfact.presentation'];
  const lex = (id) => c.lexicon.find((e) => e.id === id);
  const tot = (id) => lex(id)?.total ?? 0;
  const term = (id, w) => { const e = lex(id); if (!e) return 0; const h = e.topTerms.find((x) => x.term === w); return h ? h.count : e.topTerms.length < 5 ? 0 : undefined; };
  const top = (id, exclude = []) => strictTop((lex(id)?.topTerms ?? []).filter((x) => !exclude.includes(x.term)));
  const { style, combos, emoji, safety } = c;
  const eligible = new Set();
  const set = (k, v) => { s[k] = v; };
  // 1
  const agree = lex('agent-agree');
  set('cfact.catchphrase', tot('agent-agree') >= 10 && (agree?.sessions ?? 0) >= 3);
  const ar1 = term('agent-agree', "you're absolutely right"); const ar2 = term('agent-agree', 'you are absolutely right');
  if (ar1 !== undefined && ar2 !== undefined) { set('cval.absRight', ar1 + ar2); set('cval.absRightPerDay', Math.round((ar1 + ar2) / r.capturedWindow.activeDays * 10) / 10); }
  const at = top('agent-agree'); if (at) { set('cval.agreeTop', at.term); set('cval.agreeTopN', at.count); t.agreeTop = cap(at.term); t.agreeTopN = n(at.count); }
  t.absRightN = n(s['cval.absRight'] ?? 0); t.absRightPerDay = String(s['cval.absRightPerDay'] ?? 0); t.agreeN = n(tot('agent-agree'));
  // 2
  const a = combos.apologies.agent; const u = combos.apologies.user;
  set('cval.agentSorry', a); set('cval.userSorry', u);
  set('cfact.apologyLedger', (a >= 5 && u >= 5) || (a >= 20 && u === 0));
  set('cfact.agentsSorrier', s['cfact.apologyLedger'] && a > u * 1.1);
  set('cfact.youSorrier', s['cfact.apologyLedger'] && u > a * 1.1);
  set('cfact.sorryEven', s['cfact.apologyLedger'] && a >= 5 && u >= 5 && Math.max(a, u) <= Math.min(a, u) * 1.1);
  Object.assign(t, { agentSorryN: n(a), userSorryN: n(u), userSorryTimes: times(u) });
  // 3
  const pl = tot('please'); const th = tot('thanks');
  set('cval.please', pl); set('cval.thanks', th); set('cfact.manners', pl + th >= 20); set('cfact.thanksOverPlease', s['cfact.manners'] && th > pl && pl >= 2);
  Object.assign(t, { pleaseN: n(pl), thanksN: n(th), pleaseTimes: times(pl), thanksTimes: times(th) });
  // 4
  set('cfact.oneWord', style.oneWord >= 25 && (style.oneWordTop?.count ?? 0) >= 10);
  if (style.oneWordTop) { set('cval.oneWordTop', style.oneWordTop.term); set('cval.oneWordTopShare', style.oneWordTop.count / style.oneWord); t.oneWordTop = display(style.oneWordTop.term); t.oneWordTopN = n(style.oneWordTop.count); }
  t.oneWordN = n(style.oneWord);
  // 5
  const sw = tot('swear-mild') + tot('swear-strong');
  set('cval.swear', sw);
  set('cfact.swearJar', !pres && sw >= 10 && combos.swearSessions >= 3);
  const h5 = combos.swearPeakHour;
  set('cfact.swearPeak', s['cfact.swearJar'] && h5 !== null && ((lex('swear-mild')?.byHour[h5] ?? 0) + (lex('swear-strong')?.byHour[h5] ?? 0)) >= 10);
  const tm = top('swear-mild'); const ts = top('swear-strong');
  set('cfact.swearTopStrong', s['cfact.swearJar'] && ts && (!lex('swear-mild') || (tm && ts.count > tm.count)));
  set('cfact.swearMildOnly', s['cfact.swearJar'] && tot('swear-strong') === 0);
  set('cfact.swearPeakIsPromptHour', s['cfact.swearPeak'] && r.rhythm?.solarNoon?.eligible && h5 === Math.floor(r.rhythm.solarNoon.peakMinuteOfDay / 60));
  set('cfact.swearJarEmpty', !pres && sw === 0 && style.prompts >= 500);
  const swTop = strictTop([...(lex('swear-mild')?.topTerms ?? []), ...(lex('swear-strong')?.topTerms ?? [])]);
  if (swTop) { t.swearTopCensored = swTop.term; t.swearTopN = n(swTop.count); }
  if (ts && s['cfact.swearTopStrong']) { t.swearTopCensored = ts.term; t.swearTopN = n(ts.count); }
  Object.assign(t, { swearN: n(sw), promptsN: n(style.prompts) });
  if (h5 !== null) t.swearPeakHour = hh(h5);
  // 6
  const why = lex('why');
  set('cfact.why', tot('why') >= 25);
  const h6 = combos.whyPeakHour;
  set('cfact.whyPeak', s['cfact.why'] && h6 !== null && (why?.byHour[h6] ?? 0) >= 10);
  set('cfact.whyLate', s['cfact.whyPeak'] && [22, 23, 0, 1, 2, 3, 4].includes(h6));
  set('cfact.nightWhy', s['cfact.why'] && r.rhythm?.longestNight?.eligible && (combos.whyDuringLongestNight ?? 0) >= 3);
  if (why) { set('cval.whyEvery', Math.round(style.prompts / why.messages)); t.whyEvery = String(s['cval.whyEvery']); }
  t.whyN = n(tot('why'));
  if (h6 !== null) { t.whyPeakHour = hh(h6); t.whyDaypart = h6 >= 5 && h6 <= 11 ? 'morning' : h6 <= 16 && h6 >= 12 ? 'afternoon' : h6 >= 17 && h6 <= 21 ? 'evening' : 'night'; }
  if (combos.whyDuringLongestNight !== null) { t.nightWhyN = n(combos.whyDuringLongestNight); t.nightPromptsN = n(r.rhythm.longestNight.humanPrompts); t.spanStart = r.rhythm.longestNight.startTimeLabel; t.spanEnd = r.rhythm.longestNight.endTimeLabel; }
  // 7
  const ct = top('agent-confident', ['perfect', 'excellent']);
  const bt = top('not-working') ?? strictTop((lex('again-still')?.topTerms ?? []).filter((x) => ['same error', 'same issue', 'same problem', 'once again'].includes(x.term)));
  if (ct) { set('cval.confTop', ct.term); set('cval.confTopN', ct.count); t.confTop = cap(ct.term); t.confTopN = n(ct.count); }
  if (bt) { set('cval.brokenTop', bt.term); set('cval.brokenTopN', bt.count); t.brokenTop = cap(bt.term); t.brokenTopN = n(bt.count); }
  set('cfact.confidence', tot('agent-confident') >= 10 && tot('not-working') + tot('again-still') >= 10 && Boolean(ct) && (bt?.count ?? 0) >= 10);
  set('cfact.confidenceLoud', s['cfact.confidence'] && ct.count >= 10 * bt.count);
  set('cfact.youOutvoted', s['cfact.confidence'] && bt.count > ct.count);
  Object.assign(t, { confN: n(tot('agent-confident')), notWorkingN: n(tot('not-working')) });
  // 8
  const it = top('instruction');
  set('cfact.instruction', Boolean(it) && it.count >= 20 && it.sessions >= 5);
  if (it) { set('cval.instrTop', it.term); t.instrTop = display(it.term); t.instrTopN = n(it.count); }
  // 9
  const pf = term('agent-confident', 'perfect'); const ex = term('agent-confident', 'excellent');
  const gradeTerm = (ex ?? 0) > (pf ?? 0) ? 'excellent' : 'perfect';
  const ag = gradeTerm === 'perfect' ? pf : ex; const ug = term('praise', gradeTerm);
  set('cval.gradeTerm', gradeTerm); set('cval.agentGrade', ag); set('cval.userGrade', ug);
  set('cfact.gradeInflation', (pf ?? 0) + (ex ?? 0) >= 20 && (ag ?? 0) >= 20);
  set('cfact.agentsGradeOnCurve', s['cfact.gradeInflation'] && ug !== undefined && ug >= 1 && ag >= 5 * ug);
  set('cfact.youGradeEasy', s['cfact.gradeInflation'] && ug !== undefined && ug > ag);
  const pt = top('praise'); set('cfact.praise', tot('praise') >= 50 && Boolean(pt));
  if (pt) { t.praiseTop = display(pt.term); t.praiseN = n(tot('praise')); }
  Object.assign(t, { gradeTermCap: cap(gradeTerm), agentGradeN: n(ag ?? 0), userGradeN: n(ug ?? 0), userGradeTimes: times(ug ?? 0) });
  // 10
  const op = combos.agentOpener;
  set('cfact.openers', Boolean(op) && op.count >= 20 && op.sessions >= 5);
  set('cfact.openerShareable', s['cfact.openers'] && !lexicon.get('agent-narration').has(op.term));
  if (op) { set('cval.openerTop', op.term); t.openerTop = cap(op.term); t.openerTopN = n(op.count); }
  // 11
  const ue = style.userExclaimPrompts; const ae = style.agentExclaimReplies;
  set('cval.userExclaim', ue); set('cfact.exclaim', ae >= 50);
  set('cfact.agentsExclaimMore', s['cfact.exclaim'] && ue >= 1 && ae >= 10 * ue); set('cfact.youExclaimMore', s['cfact.exclaim'] && ue > ae);
  Object.assign(t, { agentExclaimN: n(ae), userExclaimN: n(ue) });
  // 12
  const ut = top('undo'); set('cfact.undo', tot('undo') >= 10);
  if (ut) { set('cval.undoTop', ut.term); set('cval.undoTopN', ut.count); t.undoTop = ut.term; t.undoTopN = n(ut.count); }
  t.undoN = n(tot('undo'));
  // 13-16
  set('cfact.caps', style.capsPrompts >= 5); set('content.style.capsPrompts', style.capsPrompts); t.capsN = n(style.capsPrompts);
  set('cfact.lowercaseBase', style.promptsWithLetters >= 200); set('content.style.lowercaseShare', style.lowercaseShare);
  Object.assign(t, { lowercasePct: pct(style.lowercaseShare), capitalPct: pct(1 - style.lowercaseShare) });
  set('cfact.questionsBase', style.prompts >= 200); set('content.style.questionShare', style.questionShare);
  Object.assign(t, { questionPct: pct(style.questionShare), questionPer100: String(Math.round(style.questionShare * 100)) });
  set('cfact.length', style.prompts >= 50);
  let cum = 0; let median = 0; for (let i = 0; i < style.lengthBuckets.length; i++) { cum += style.lengthBuckets[i]; if (cum >= style.prompts / 2) { median = i; break; } }
  set('cfact.medianMultiWord', s['cfact.length'] && median > 0);
  for (const k of ['oneWord', 'longestWords', 'longestMonth', 'codeShareEstimate']) set(`content.style.${k}`, style[k]);
  Object.assign(t, { medianRange: BUCKETS[median], longestWords: n(style.longestWords), longestPages: n(style.longestWords / 500) });
  if (style.longestMonth) t.longestMonth = MONTHS[style.longestMonth - 1];
  // 17
  const sum = (rows) => rows.reduce((x, y) => x + y.count, 0);
  const uT = sum(emoji.user); const aT = sum(emoji.agent);
  set('cval.userEmojiTotal', uT); set('cval.agentEmojiTotal', aT);
  set('cfact.emoji', emoji.total >= 20 && (emoji.user.length > 0 || emoji.agent.length > 0));
  const ua = strictTop(emoji.user); const aa = strictTop(emoji.agent);
  set('cfact.agentEmoji', s['cfact.emoji'] && Boolean(aa)); set('cfact.userEmoji', s['cfact.emoji'] && Boolean(ua));
  set('cfact.userEmojiMore', s['cfact.emoji'] && uT > aT); set('cfact.sameFavEmoji', Boolean(ua && aa && ua.emoji === aa.emoji));
  if (aa) { t.agentEmojiName = EMOJI_NAME[aa.emoji]; t.agentEmojiTopN = n(aa.count); }
  if (ua) { t.userEmojiName = EMOJI_NAME[ua.emoji]; t.userEmojiTopN = n(ua.count); }
  Object.assign(t, { agentEmojiN: n(aT), userEmojiN: n(uT) });
  // 18
  const months = combos.pleasePer100ByMonth.map((v, i) => ({ v, i })).filter((x) => x.v !== null);
  set('cfact.pleaseAny', months.length > 0 && pl >= 20);
  if (s['cfact.pleaseAny']) {
    const first = months[0]; const last = months[months.length - 1]; const vals = months.map((x) => x.v);
    set('cfact.pleaseYear', months.length >= 2 && last.i - first.i >= 3);
    set('cfact.pleaseDown', s['cfact.pleaseYear'] && first.v >= 3 && last.v <= 0.7 * first.v);
    set('cfact.pleaseUp', s['cfact.pleaseYear'] && last.v >= 1.3 * first.v && last.v >= 3);
    set('cfact.pleaseFlat', months.length >= 3 && Math.max(...vals) - Math.min(...vals) <= 3);
    const pm = strictTop(months, 'v');
    set('cfact.pleasePolitest', months.length >= 2 && Boolean(pm));
    Object.assign(t, { pleaseFirstRate: n(first.v), pleaseFirstMonth: MONTHS[first.i], pleaseLastRate: n(last.v), pleaseLastMonth: MONTHS[last.i],
      pleaseAvgRate: n(vals.reduce((x, y) => x + y, 0) / vals.length) });
    if (pm) Object.assign(t, { politeMonth: MONTHS[pm.i], politeMonthRate: n(pm.v) });
  }
  // 19
  const L = combos.thanksLastPromptLong; const S = combos.thanksLastPromptShort;
  set('cfact.thanksSessions', L !== null && S !== null); set('content.combos.thanksLastPromptLong', L);
  if (s['cfact.thanksSessions']) {
    set('cfact.thanksLongWins', L >= S + 0.15); set('cfact.thanksMostLong', L >= 0.5); set('cfact.thanksShortWins', S >= L + 0.15);
    Object.assign(t, { thanksLongPct: pct(L), thanksShortPct: pct(S) });
  }
  // 20-22
  set('cfact.streak', combos.goOnStreak >= 5); t.streakN = n(combos.goOnStreak);
  set('cfact.codeShare', style.prompts >= 50);
  const fr = [[3 / 5, '3 in 5'], [2 / 3, '2 in 3'], [3 / 4, '3 in 4'], [4 / 5, '4 in 5'], [9 / 10, '9 in 10']].find(([f]) => Math.abs(f - style.codeShareEstimate) <= 0.03);
  if (fr) { set('cval.codeFraction', fr[1]); t.codeFraction = fr[1]; }
  Object.assign(t, { codePct: pct(style.codeShareEstimate), prosePct: pct(1 - style.codeShareEstimate) });
  set('cfact.stack', style.stackLines >= 100); set('cval.stackLines', style.stackLines); t.stackN = n(style.stackLines);
  // 23-24
  const langs = Object.entries(combos.thanksByLanguage).filter(([, v]) => v >= 5).sort((x, y) => y[1] - x[1]);
  set('cfact.multiThanks', !pres && langs.length >= 2);
  if (langs.length >= 2) Object.assign(t, { thanksLangN: n(langs.length), thanksLang1: LANG[langs[0][0]], thanksLang2: LANG[langs[1][0]] });
  const sc = Object.entries(style.scripts); const scT = sc.reduce((x, [, v]) => x + v, 0);
  const big = sc.filter(([, v]) => v / scT >= 0.02).sort((x, y) => y[1] - x[1]).map(([k]) => k);
  set('cfact.scripts', !pres && big.length >= 2);
  const list = (xs) => (xs.length < 2 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}`);
  if (big.length >= 2) Object.assign(t, { scriptsN: n(big.length), scriptList: list(big), topScript: big[0], otherScriptList: list(big.slice(1)) });
  // 25-27: simulate a review that keeps the first candidate of each list
  const kept = opts.kept !== false && c.private;
  const ph = kept && c.private.phrases[0]; const wd = kept ? c.private.words : []; const oo = kept && c.private.openers[0];
  set('cfact.phrase', !pres && Boolean(ph));
  if (ph) { set('cval.phraseDays', ph.days); Object.assign(t, { phrase: ph.term, phraseMinN: n(ph.count), phraseSessionsN: n(ph.sessions), phraseDaysN: n(ph.days) }); }
  set('cfact.yourWords', !pres && wd.length >= 2);
  set('cfact.yourWordRare', s['cfact.yourWords'] && wd[0].agentCountAtMost * 10 <= wd[0].count);
  if (wd.length >= 2) Object.assign(t, { yourWordsList: list(wd.slice(0, 3).map((w) => w.term)), yourWord1: wd[0].term, yourWord1N: n(wd[0].count) });
  set('cfact.openingMove', !pres && style.prompts >= 50 && Boolean(oo) && oo.count >= 10);
  if (oo) { set('cval.openingTop', oo.term); set('cval.openingEvery', Math.round(style.prompts / oo.count)); Object.assign(t, { openingTop: oo.term, openingTopN: n(oo.count), openingEvery: n(style.prompts / oo.count) }); }
  // 28
  for (const k of ['secret', 'pii', 'identifier']) set(`content.safety.${k}`, safety[k]);
  set('cfact.safety', !pres && safety.secret + safety.pii + safety.identifier > 0);
  Object.assign(t, { secretCountCap: safety.secret === 1 ? 'One string' : `≈ ${n(safety.secret)} strings`, piiCount: safety.pii === 1 ? 'one thing' : `≈ ${n(safety.pii)} things`, identifierCount: n(safety.identifier) });
  // metadata tokens
  Object.assign(t, { year: String(r.year), sessionDuration: `≈ ${Math.floor(r.mainEvent.activeMinutes / 60)} h ${r.mainEvent.activeMinutes % 60} min`, sessionTools: `${n(r.mainEvent.toolCalls)} tool calls`,
    userTextsN: n(c.receipt.recordsSeen.user), agentTextsN: n(c.receipt.recordsSeen.agent) });
  set('cfact.anyChapter', Object.keys(s).some((k) => /^cfact\.(catchphrase|apologyLedger|manners|oneWord|swearJar|why|confidence|instruction|gradeInflation|openers|exclaim|undo|caps|lowercaseBase|questionsBase|length|emoji|pleaseAny|thanksSessions|streak|codeShare|stack|multiThanks|scripts|phrase|yourWords|openingMove)$/.test(k) && s[k]));
  return { s, t };
}

const fixtureReport = [];
for (const name of ['night-owl', 'polyglot', 'specialist', 'partial', 'starter']) {
  let r;
  try { r = JSON.parse(read(`../../fixtures/${name}.json`)); } catch { warnings.push(`fixture ${name} unreadable`); continue; }
  if (!r.content) { warnings.push(`fixture ${name} has no content block`); continue; }
  const { s, t } = derive(r);
  const picks = play(`fixture:${name}`, s, t, true);
  fixtureReport.push(`\n[fixture ${name}] ${picks.length} beats\n  ${picks.join('\n  ')}`);
  const pres = derive(r, { presentation: true });
  play(`fixture:${name}:presentation`, pres.s, pres.t, true);
}

// ------------------------------------------------------------------ hand-built scenarios for branches the fixtures do not reach
const base = { 'cfact.on': true, 'report.isDemo': false, 'fact.session': true, 'fact.stableTime': true, 'report.capabilities.toolNames': 'present', 'report.mainEvent.toolCalls': 118, 'cfact.presentation': false, 'ui.surface': 'film', 'cfact.anyChapter': true, 'cfact.safety': true };
const SCENARIOS = {
  heavy: [{ ...base, 'cfact.catchphrase': true, 'cval.absRight': 1312, 'cval.absRightPerDay': 4.4, 'cfact.apologyLedger': true, 'cfact.agentsSorrier': true, 'cval.agentSorry': 4344, 'cval.userSorry': 1008,
    'cfact.manners': true, 'cval.please': 1018, 'cval.thanks': 472, 'cfact.swearJar': true, 'cfact.swearPeak': true, 'cfact.swearTopStrong': true, 'cfact.why': true, 'cfact.whyPeak': true,
    'cfact.confidence': true, 'cfact.confidenceLoud': true, 'cval.confTop': 'production ready', 'cfact.instruction': true, 'cval.instrTop': 'make sure',
    'cfact.gradeInflation': true, 'cfact.agentsGradeOnCurve': true, 'cval.agentGrade': 4409, 'cval.userGrade': 479, 'cfact.exclaim': true, 'cfact.agentsExclaimMore': true, 'cval.userExclaim': 12,
    'cfact.caps': true, 'content.style.capsPrompts': 468, 'cfact.length': true, 'content.style.longestWords': 1468, 'content.style.oneWord': 2369,
    'cfact.emoji': true, 'cfact.userEmoji': true, 'cfact.userEmojiMore': true, 'cval.userEmojiTotal': 900, 'cfact.codeShare': true, 'content.style.codeShareEstimate': 0.75, 'cval.codeFraction': '3 in 4',
    'cfact.stack': true, 'cval.stackLines': 1401, 'cfact.pleaseYear': true, 'cfact.pleaseDown': true, 'cfact.thanksSessions': true, 'cfact.thanksLongWins': true,
    'content.safety.secret': 23, 'content.safety.pii': 19, 'content.safety.identifier': 69, 'ui.shareContentSwear': true, 'ui.shareSwear': true }, { userEmojiN: '900', agentEmojiN: '640' }],
  reversed: [{ ...base, 'cfact.apologyLedger': true, 'cfact.youSorrier': true, 'cval.agentSorry': 12, 'cval.userSorry': 60, 'cfact.manners': true, 'cval.please': 0, 'cval.thanks': 140,
    'cfact.swearJar': true, 'cfact.swearMildOnly': true, 'cfact.why': true, 'cfact.whyPeak': true, 'cfact.whyLate': true, 'cfact.gradeInflation': true, 'cfact.youGradeEasy': true, 'cval.agentGrade': 31, 'cval.userGrade': 88,
    'cfact.exclaim': true, 'cfact.youExclaimMore': true, 'cval.userExclaim': 140, 'cfact.caps': true, 'content.style.capsPrompts': 8, 'cfact.lowercaseBase': true, 'content.style.lowercaseShare': 0.05,
    'cfact.questionsBase': true, 'content.style.questionShare': 0.41, 'cfact.confidence': true, 'cfact.youOutvoted': true, 'cval.confTop': 'all tests pass', 'cfact.oneWord': true, 'cval.oneWordTop': 'k',
    'cfact.instruction': true, 'cval.instrTop': 'ultrathink', 'cfact.undo': true, 'cval.undoTop': 'try again', 'cval.undoTopN': 40, 'cfact.openingMove': true, 'cval.openingTop': 'can you',
    'content.safety.secret': 1, 'content.safety.pii': 0, 'content.safety.identifier': 3 },
  { userSorryN: '60', agentSorryN: '12', thanksN: '140', swearN: '37', swearTopCensored: 'h***', whyPeakHour: '01:00', gradeTermCap: 'Perfect', userGradeN: '88', agentGradeN: '31', userExclaimN: '140',
    agentExclaimN: '61', capsN: '8', capitalPct: '95%', questionPct: '41%', confTopN: '19', brokenTop: 'Not working', brokenTopN: '77', oneWordTopN: '96', instrTopN: '64', undoTopN: '40', openingTopN: '88',
    secretCountCap: 'One string', identifierCount: '3' }],
  'quiet-jar': [{ ...base, 'cfact.catchphrase': true, 'cval.absRight': 22, 'cfact.apologyLedger': true, 'cfact.agentsSorrier': true, 'cval.agentSorry': 140, 'cval.userSorry': 0,
    'cfact.manners': true, 'cval.please': 300, 'cval.thanks': 0, 'cfact.swearJarEmpty': true, 'cfact.gradeInflation': true, 'cval.agentGrade': 210, 'cval.userGrade': 0,
    'cfact.exclaim': true, 'cval.userExclaim': 0, 'cfact.emoji': true, 'cfact.agentEmoji': true, 'cval.agentEmojiTotal': 88, 'cval.userEmojiTotal': 0, 'cfact.pleaseAny': true, 'cfact.pleaseFlat': true,
    'cfact.lowercaseBase': true, 'content.style.lowercaseShare': 0.97, 'cfact.questionsBase': true, 'content.style.questionShare': 0.02, 'content.safety.secret': 0, 'content.safety.pii': 0, 'content.safety.identifier': 0, 'cfact.safety': false },
  { absRightN: '22', agentSorryN: '140', userSorryN: '0', userSorryTimes: 'zero times', pleaseN: '300', thanksTimes: 'zero times', promptsN: '2,410', agentGradeN: '210', userGradeN: '0', userGradeTimes: 'zero times',
    agentExclaimN: '402', agentEmojiN: '88', pleaseAvgRate: '9', lowercasePct: '97%' }],
  forgotten: [{ ...base, 'cfact.on': false, 'cfact.anyChapter': false }, {}],
};
const scenarioReport = [];
for (const [name, [s, t]] of Object.entries(SCENARIOS)) {
  const picks = play(`scenario:${name}`, s, t, false);
  scenarioReport.push(`\n[scenario ${name}] ${picks.length} beats\n  ${picks.join('\n  ')}`);
}

console.log(`bank variants: ${variants} across ${Object.keys(perBeat).length} beats · NOTES.md lines: ${notesLines} · fixtures: ${fixtureReport.length} (+ presentation mode) · scenarios: ${Object.keys(SCENARIOS).length}`);
console.log(`strings checked: ${checked}`);
if (process.argv.includes('--fixtures')) console.log(fixtureReport.join('\n'));
if (process.argv.includes('--scenarios')) console.log(scenarioReport.join('\n'));
for (const w of warnings) console.log(`warning: ${w}`);
if (problems.length) {
  console.log(`\n${problems.length} problem(s):`);
  for (const p of problems) console.log(' - ' + p);
  process.exitCode = 1;
} else {
  console.log('0 violations (copy-lint rules + house rules + content rules + bank checks + fixture renders).');
}
