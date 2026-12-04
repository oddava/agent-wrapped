// Coauthored 2026 · stories v2.1 · the dialogue act's copy engine.
// A faithful port of production/narrative/content/lint-content.mjs (derive · holds · play · render): every cfact/cval and
// token is computed from report.content exactly as the copy bank's _meta defines it, and each beat plays its first
// eligible variant. No line is written here; every sentence on screen comes from copybank-content.json.
// Dependency-injected (bank, lexicon) so tools/contentcheck.mjs can prove, in Node, that it selects the same lines as
// the copywriter's lint for every fixture.

// ------------------------------------------------------------------ the report's estimate rounding (mirror)
/** Mirror of `estimate()` in src/analytics/dataset.ts (two significant figures), so the film, the report and the share
 *  card print the same estimate. tools/contentcheck.mjs asserts equality against the source over a value sweep. */
export function estimate(value) {
  if (!Number.isFinite(value) || value === 0) return '0';
  const sign = value < 0 ? '-' : '';
  const abs = Math.abs(value);
  if (abs < 0.0001) return `${sign}<0.0001`;
  const rounded = Number(abs.toPrecision(2));
  if (rounded >= 1000) return `${sign}${Math.round(rounded).toLocaleString('en-US')}`;
  const decimals = Math.max(0, 1 - Math.floor(Math.log10(rounded)));
  const formatted = rounded.toFixed(decimals);
  return `${sign}${decimals > 0 ? formatted.replace(/(\.\d*?[1-9])0+$|\.0+$/, '$1') : formatted}`;
}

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
export function holds(w, s) {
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

export function makeContent({ bank, categories }) {
  const lexicon = new Map(categories.map((c) => [c.id, new Set(c.phrases)]));
  const filmBeats = Object.keys(bank).filter((k) => k !== '_meta' && !/^content-(consent|terminal|scan|interstitial|presentation|forget|receipt|review)/.test(k));
  const render = (text, values) => { let ok = true; const out = text.replace(/\{(\w+)\}/g, (m, t) => (t in values ? values[t] : ((ok = false), m))); return ok ? out : null; };

  /** the _meta definitions, in code (lint-content.mjs derive(), with the review's kept candidates passed in) */
  function derive(r, opts = {}) {
    const c = r.content;
    const s = { 'cfact.on': Boolean(c), 'cfact.presentation': Boolean(opts.presentation), 'report.isDemo': opts.isDemo ?? false, 'ui.surface': 'film' };
    const t = {};
    if (!c) return { s, t };
    Object.assign(s, { 'fact.session': r.mainEvent?.eligible === true, 'fact.stableTime': true, 'report.capabilities.toolNames': r.capabilities?.toolNames, 'report.mainEvent.toolCalls': r.mainEvent?.toolCalls });
    const pres = s['cfact.presentation'];
    const lex = (id) => c.lexicon.find((e) => e.id === id);
    const tot = (id) => lex(id)?.total ?? 0;
    const term = (id, w) => { const e = lex(id); if (!e) return 0; const h = e.topTerms.find((x) => x.term === w); if (h) return h.count; if (e.headline && w in e.headline) return e.headline[w]; return e.topTerms.length < 5 ? 0 : undefined; };
    const top = (id, exclude = []) => strictTop((lex(id)?.topTerms ?? []).filter((x) => !exclude.includes(x.term)));
    const { style, combos, emoji, safety } = c;
    const set = (k, v) => { s[k] = v; };
    // 1
    const agree = lex('agent-agree');
    set('cfact.catchphrase', tot('agent-agree') >= 10 && (agree?.sessions ?? 0) >= 3);
    const ar1 = term('agent-agree', "you're absolutely right"); const ar2 = term('agent-agree', 'you are absolutely right');
    if (ar1 !== undefined && ar2 !== undefined) { set('cval.absRight', ar1 + ar2); set('cval.absRightPerDay', Math.round(((ar1 + ar2) / r.capturedWindow.activeDays) * 10) / 10); }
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
    if (combos.whyDuringLongestNight !== null && r.rhythm?.longestNight) { t.nightWhyN = n(combos.whyDuringLongestNight); t.nightPromptsN = n(r.rhythm.longestNight.humanPrompts); t.spanStart = r.rhythm.longestNight.startTimeLabel; t.spanEnd = r.rhythm.longestNight.endTimeLabel; }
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
      Object.assign(t, { pleaseFirstRate: n(first.v), pleaseFirstMonth: MONTHS[first.i], pleaseLastRate: n(last.v), pleaseLastMonth: MONTHS[last.i], pleaseAvgRate: n(vals.reduce((x, y) => x + y, 0) / vals.length) });
      if (pm) Object.assign(t, { politeMonth: MONTHS[pm.i], politeMonthRate: n(pm.v) });
    }
    // 19
    const L = combos.thanksLastPromptLong; const S = combos.thanksLastPromptShort;
    set('cfact.thanksSessions', L !== null && S !== null); set('content.combos.thanksLastPromptLong', L);
    if (s['cfact.thanksSessions']) { set('cfact.thanksLongWins', L >= S + 0.15); set('cfact.thanksMostLong', L >= 0.5); set('cfact.thanksShortWins', S >= L + 0.15); Object.assign(t, { thanksLongPct: pct(L), thanksShortPct: pct(S) }); }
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
    // 25-27: only what the viewer KEPT in the review drawer (the lint simulates keeping the first of each list)
    const kept = opts.kept ?? (opts.lintKeepFirst ? { phrases: c.private?.phrases.slice(0, 1) ?? [], words: c.private?.words ?? [], openers: c.private?.openers.slice(0, 1) ?? [] } : { phrases: [], words: [], openers: [] });
    const ph = kept.phrases[0]; const wd = kept.words; const oo = kept.openers[0];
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
    Object.assign(t, { year: String(r.year), sessionDuration: `≈ ${Math.floor(r.mainEvent.activeMinutes / 60)} h ${r.mainEvent.activeMinutes % 60} min`, sessionTools: `${n(r.mainEvent.toolCalls)} tool calls`, userTextsN: n(c.receipt.recordsSeen.user), agentTextsN: n(c.receipt.recordsSeen.agent) });
    set('cfact.anyChapter', Object.keys(s).some((k) => /^cfact\.(catchphrase|apologyLedger|manners|oneWord|swearJar|why|confidence|instruction|gradeInflation|openers|exclaim|undo|caps|lowercaseBase|questionsBase|length|emoji|pleaseAny|thanksSessions|streak|codeShare|stack|multiThanks|scripts|phrase|yourWords|openingMove)$/.test(k) && s[k]));
    return { s, t };
  }
  /** first eligible variant of a beat (or of a preferred subset first), rendered with real values */
  function pick(beat, s, t, prefer = []) {
    const list = bank[beat] || [];
    const order = [...prefer.map((id) => list.find((v) => v.id === id)).filter(Boolean), ...list];
    for (const v of order) {
      if (!holds(v.when, s)) continue;
      const text = render(v.text, t);
      if (text) return { beat, id: v.id, text, tone: v.tone, epistemic: v.epistemic };
    }
    return null;
  }
  /** what the lint's play() would print for a report (used by the equality check) */
  function playAll(s, t) { return filmBeats.map((b) => pick(b, s, t)).filter(Boolean).map((p) => `${p.beat.replace('content-', '')}.${p.id}: ${p.text}`); }
  return { derive, pick, playAll, render, filmBeats, bank };
}

// the share caption (bank: content-share-caption). Picked word stats set the bank's ui.shareContent* flags. The bank
// makes every caption ineligible in the demo (report.isDemo), so the public fixtures never show one.
const CAPTION_FLAG = { 'content-please': 'Manners', 'content-thanks': 'Manners', 'content-why': 'Why', 'content-swear-mild': 'Swear', 'content-swear-strong': 'Swear', 'content-agent-agree': 'Catchphrase', 'content-agent-sorry': 'Apology', 'content-sorry-user': 'Apology', 'content-agent-confident': 'Confidence', 'content-not-working': 'Confidence', 'content-agent-praise': 'Perfect', 'content-instruction': 'Instruction', 'content-undo': 'Undo' };
export function shareCaption(CE, act, pickedIds, includeSwears) {
  if (!act?.on || !pickedIds.length) return null;
  const s = { ...act.s, 'ui.shareSwear': !!includeSwears };
  for (const id of pickedIds) if (CAPTION_FLAG[id]) s[`ui.shareContent${CAPTION_FLAG[id]}`] = true;
  return CE.pick('content-share-caption', s, act.t)?.text || null;
}

/** the act: which slides play, with which bank line, in the brief's order and fallbacks (BRIEF-v2.1-content.md) */
export function planAct(CE, report, { presentation = false, kept = null, isDemo = false } = {}) {
  const c = report.content;
  if (!c) return { on: false, slides: [], mainEvent: null };
  const { s, t } = CE.derive(report, { presentation, kept: kept || { phrases: [], words: [], openers: [] }, isDemo });
  const lex = (id) => c.lexicon.find((e) => e.id === id);
  const shown = (row) => row?.display || row?.term;
  const slot = (id, options) => { for (const [beat, extra, prefer] of options) { const p = CE.pick(beat, s, t, prefer || []); if (p) return { ...p, variant: p.id, ...extra(p), id }; } return null; };
  const topOf = (id) => [...(lex(id)?.topTerms ?? [])].sort((a, b) => b.count - a.count)[0];
  const C1 = slot('c1', [
    ['content-catchphrase', (p) => (p.id === 'top-line' ? { hero: { who: 'AGENTS', term: s['cval.agreeTop'] ? cap(s['cval.agreeTop']) : null, n: t.agreeTopN } } : p.id === 'plain' ? { hero: { who: 'AGENTS', term: null, n: t.agreeN } } : { hero: { who: 'AGENTS', term: 'You’re absolutely right', n: t.absRightN } })],
    ['content-grade-inflation', () => ({ hero: { who: 'AGENTS', term: t.gradeTermCap, n: t.agentGradeN } })],
    ['content-openers', () => ({ hero: { who: 'AGENTS', term: t.openerTop, n: t.openerTopN } })],
  ]);
  const C1b = slot('c1b', [['content-phrase', () => ({ hero: { who: 'YOU', term: t.phrase, n: `${t.phraseSessionsN}+`, unit: 'sessions' } })]]);
  const C2 = slot('c2', [['content-apology', () => ({ ledger: { agent: s['cval.agentSorry'], user: s['cval.userSorry'] } })]]);
  const C3 = slot('c3', [['content-manners', () => ({ manners: { please: s['cval.please'], thanks: s['cval.thanks'], pleaseLabel: shown(topOf('please')) || 'Please', thanksLabel: shown(topOf('thanks')) || 'Thanks' } })]]);
  // never right after "still failing": the jar plays before the reviews, so that holds by order
  const jar = presentation ? null : slot('c4', [['content-swear-jar', (p) => (p.id === 'empty-jar' ? null : { jar: { n: s['cval.swear'], terms: [...(lex('swear-strong')?.topTerms ?? []), ...(lex('swear-mild')?.topTerms ?? [])].map((x) => x.term) } })]]);
  const C4 = (jar && jar.jar ? jar : null) || slot('c4', [
    ['content-one-word', () => ({ hero: { who: 'YOU', term: t.oneWordTop ? cap(t.oneWordTop.replace(/…$/, '')) : null, n: t.oneWordTopN } })],
    ['content-undo', () => ({ hero: { who: 'YOU', term: t.undoTop ? cap(t.undoTop) : null, n: t.undoTopN || t.undoN } })],
  ]);
  const C5 = slot('c5', [
    ['content-confidence', () => ({ reviews: { agentTerm: t.confTop, agentN: s['cval.confTopN'], userTerm: t.brokenTop, userN: s['cval.brokenTopN'] } })],
    ['content-instruction', () => ({ hero: { who: 'YOU', term: t.instrTop ? cap(t.instrTop) : null, n: t.instrTopN } })],
  ]);
  const C6 = slot('c6', [
    ['content-why', (p) => ({ clock: ['late-hours', 'daypart'].includes(p.id) && t.whyPeakHour ? { hour: t.whyPeakHour } : null, hero: { who: 'YOU', term: 'Why', n: t.whyN } }), ['late-hours', 'daypart']],
    ['content-questions', () => ({ hero: { who: 'YOU', term: null, n: t.questionPct } })],
  ]);
  const core = [C1, C2, C3, C4, C5, C6].filter(Boolean);
  const playable = core.length >= 3;
  const C0 = playable ? slot('c0', [['content-bridge', () => ({})]]) : null;
  const slides = playable ? [C0, C1, C1b, C2, C3, C4, C5, C6].filter(Boolean) : [];
  const mainEvent = CE.pick('content-main-event', s, t);
  // the punchline (orchestrator decision 4): with content on, "We didn't look." is no longer true, so the main event
  // answers "We only counted." even when the beat's fact half is ineligible (partial: no tool names). The words are the
  // bank's own (content-main-event / only-counted), cut after the question; the facts stay the film's v2 line.
  const QQ = 'What were you building? ';
  const bankText = (mainEvent?.text || CE.bank?.['content-main-event']?.find((v) => v.id === 'only-counted')?.text || '');
  const punchline = bankText.includes(QQ) ? bankText.split(QQ)[1] : null;
  return { on: true, playable, slides, mainEvent, punchline, s, t };
}
