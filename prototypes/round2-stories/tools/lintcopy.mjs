// Lints every on-screen line the story renders for each fixture, with the product's copy lint (src/report/copy-lint.ts via
// dist) and the house rules of production/narrative/v2/lint.mjs. node prototypes/round2-stories/tools/lintcopy.mjs
import { readFileSync } from 'node:fs';
const { lintText } = await import(new URL('../../../dist/cli/report/copy-lint.js', import.meta.url).href);
const { factsFrom } = await import(new URL('../data.js', import.meta.url).href);
const HOUSE = [
  { rule: 'exclamation-mark', regex: /!/ },
  { rule: 'forced-slang', regex: /\b(bestie|slay|feral|vibes?|in this economy|no cap|rizz|chokehold|lowkey|highkey|main character)\b/i },
  { rule: 'mental-state', regex: /\b(while you slept|you slept|you were tired|exhausted|burn(ed|t)? ?out|frustrated|stressed|procrastinat\w*)\b/i },
  { rule: 'report-voice', regex: /\b(covered records|qualifying days?|the record holds|in the record)\b/i },
  { rule: 'any-emoji', regex: /\p{Extended_Pictographic}/u },
];
const { makeContent, planAct, shareCaption } = await import(new URL('../content.js', import.meta.url).href);
const { bankLine } = await import(new URL('../content-ui.js', import.meta.url).href);
const { CATEGORIES } = await import(new URL('../../../src/report/content/lexicons.ts', import.meta.url).href);
const { shareableContentStats } = await import(new URL('../../../dist/cli/report/share.js', import.meta.url).href);
const bank = JSON.parse(readFileSync(new URL('../../../production/narrative/content/copybank-content.json', import.meta.url), 'utf8'));
const CE = makeContent({ bank, categories: CATEGORIES });
// v2.1: the act's lines and hero type, the main-event punchline, the seal, the drawer, the word-stat picker and its chrome
function contentLines(r) {
  const L = [];
  if (!r.content) return L;
  const kept = { phrases: r.content.private?.phrases?.slice(0, 1) ?? [], words: [], openers: [] };
  for (const [opts, tag] of [[{ kept, isDemo: true }, ''], [{ kept, isDemo: true, presentation: true }, 'presentation']]) {
    const a = planAct(CE, r, opts);
    for (const x of a.slides) {
      L.push(x.text);
      for (const v of [x.hero?.term, x.manners?.pleaseLabel, x.manners?.thanksLabel, x.reviews?.agentTerm, x.reviews?.userTerm]) if (typeof v === 'string') L.push(v);
    }
    if (a.punchline) L.push(a.punchline);
    if (!tag) for (const ids of [['content-please'], ['content-why'], ['content-swear-strong']]) { const c = shareCaption(CE, planAct(CE, r, { kept, isDemo: false }), ids, true); if (c) L.push(c); }
  }
  for (const checked of [false, true]) {
    const ui = { 'ui.contentSealShown': true, 'ui.isDemo': true, 'ui.phase2Enabled': !!r.content.private, 'ui.contentChecked': checked, 'cfact.on': true };
    for (const beat of ['content-consent-title', 'content-consent-detail', 'content-consent-read', 'content-consent-left-out', 'content-consent-comes-out', 'content-consent-stored', 'content-consent-try', 'content-presentation-toggle', 'content-presentation-detail', 'content-consent-toggle']) L.push(bankLine(bank, beat, ui));
  }
  for (const [ui, vals] of [[{ 'ui.reviewOpen': true, 'ui.candidateCount': 8, 'ui.keptCount': 1, 'ui.allDecided': false }, { phraseSessionsN: '26', keptN: '1' }], [{ 'ui.reviewOpen': true, 'ui.candidateCount': 8, 'ui.keptCount': 0, 'ui.allDecided': true }, { phraseSessionsN: '26', keptN: '0' }], [{ 'ui.reviewOpen': true, 'ui.candidateCount': 0, 'ui.keptCount': 0, 'ui.allDecided': false }, { phraseSessionsN: '3', keptN: '0' }]])
    for (const beat of ['content-review-title', 'content-review-intro', 'content-review-chip-hidden', 'content-review-chip-aria', 'content-review-keep', 'content-review-hide', 'content-review-hide-all', 'content-review-kept', 'content-review-hidden', 'content-review-empty', 'content-review-all-hidden', 'content-review-done', 'content-review-footer']) L.push(bankLine(bank, beat, ui, vals));
  for (const x of shareableContentStats(r.content, true)) L.push(`${x.label} ${x.value}`);
  L.push('Word stats on your card', 'Include the swear jar (censored)', 'Done'); // chrome labels not in the bank (see NOTES)
  return L.filter((x) => typeof x === 'string' && x.trim());
}
const q = new Set(process.argv.slice(2).map((x) => x.replace(/^--/, '')));
const out = { checked: 0, problems: [], lines: {}, contentLines: {}, unfilled: [] };
for (const f of ['night-owl', 'polyglot', 'specialist', 'partial', 'starter']) {
  const D = factsFrom(JSON.parse(readFileSync(new URL(`../../../production/fixtures/${f}.json`, import.meta.url), 'utf8')));
  const L = [];
  if (D.lines.compact) L.push(...D.lines.compact);
  L.push('Our turn.', 'Now we compact your year.', D.lines.sessions, ...D.lines.daysLabel, D.window);
  if (D.harness) L.push(D.harness.title, D.harness.line, ...D.harness.rows.map((r) => `${r.name} ${r.pctLabel} ${r.kind} · ${r.stats}`));
  if (D.quiz) L.push('How many hours with your agents?', ...D.quiz.opts.map((o) => o.label), 'Higher.', D.quiz.highLine, 'Fine. We’ll tell you.', 'Tap a sign', 'Press 1–3');
  L.push(`≈ ${D.hoursStr} hours`, D.lines.daysLine, D.lines.gap, D.lines.gap ? 'So close.' : null);
  if (D.crew) L.push('Who did the work.', ...D.crew.fams.map((x) => `${x.verb} ${x.pctLabel}`));
  if (D.orchestra) L.push(D.orchestra.line1, D.orchestra.line2);
  if (D.pilot) L.push(D.pilot.line1, D.pilot.line2, D.pilot.leash);
  if (D.bounce) L.push(D.bounce.line1, D.bounce.line2, D.bounce.nemesis);
  if (D.mainevent) L.push(D.mainevent.date, D.mainevent.facts, D.mainevent.q, D.mainevent.a);
  if (D.nightshift) L.push(D.nightshift.hours, D.nightshift.rest, D.nightshift.joke);
  if (D.night) L.push(D.lines.night, D.nightHeader, ...(D.lines.more || []));
  L.push(D.lines.talk, 'coauthored · npx coauthored');
  if (D.identity) L.push(D.identity.title, D.identity.tagline, D.identity.evidence, ...D.identity.cycle);
  L.push(...D.share.stats.map((s) => `${s.value} ${s.label}`), D.share.closing);
  const CL = q.has('nocontent') ? [] : contentLines(JSON.parse(readFileSync(new URL(`../../../production/fixtures/${f}.json`, import.meta.url), 'utf8')));
  out.contentLines[f] = CL.length;
  for (const t of CL) if (/\{\w+\}/.test(t)) out.unfilled.push(`${f}: ${t}`);
  L.push(...CL);
  const lines = L.filter(Boolean);
  out.lines[f] = lines.length;
  for (const t of lines) {
    out.checked++;
    for (const v of lintText(t, `${f}`)) out.problems.push(`${f} [${v.rule}] ${t}`);
    for (const { rule, regex } of HOUSE) if (regex.test(t)) out.problems.push(`${f} [house:${rule}] ${t}`);
    if (/\b(hours?|days?|min)\b/.test(t.replace(/\b(office|late) hours\b/g, '')) /* idioms, not durations */ &&/\d/.test(t.replace(/\b\d{1,2}:\d{2}\b/g, '')) /* a clock time isn't a duration */ &&/(wall|active|agent work|hours with|≈)/.test(t) === false && /hours/.test(t)) out.problems.push(`${f} [estimate-marker?] ${t}`);
  }
}
console.log(JSON.stringify(out, null, 1));
