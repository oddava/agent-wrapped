// Lints every v2 line: the copy bank (template and rendered), SCRIPT.md cards, best-lines.md, VOICE.md "Do" column.
// Run from the repo root after `npm run build`:  node production/narrative/v2/lint.mjs
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const { lintText } = await import(new URL('../../../dist/cli/report/copy-lint.js', import.meta.url).href);
const read = (rel) => readFileSync(fileURLToPath(new URL(rel, import.meta.url)), 'utf8');

// Sample values (night-owl fixture, with other fixtures where night-owl has none) for rendering templates.
const SAMPLE = {
  year: '2026', nextYear: '2027',
  sessionsN: '820', sessionsCap: '820 recorded sessions', sessions: '820 recorded sessions',
  daysActive: '295 observed days', daysActiveCap: '295 observed days', windowDays: '335 calendar days',
  harnessesCap: 'Two harnesses', switchDays: '136 coding days', switchDaysCap: '136 coding days',
  overlapSentence: 'Four calendar days in common.',
  clockTime: '23:39', spanStart: '21:49', spanEnd: '03:58', spanDuration: '≈ 6 h 9 min', nightPromptsN: '24',
  peakDayDuration: '≈ 8 h 20 min', peakDayFactor: '10×', streakDaysCap: '14 days', gapDaysCap: '8 days', streakDayCount: '14',
  investigate: '1,560 investigate calls', investigateCap: '1,560 investigate calls', modifyCap: '197 modify calls',
  executeCap: '174 execute calls', investigateShare: '81%', executeShare: '52%',
  readEditRatio: '7.9', editReadRatio: '2.4', recoveryPct: '93%',
  nemesisFamily: 'execute', nemesisErrorPct: '12%',
  leashMedian: '9', leashMax: '64', leashP90: '20', interruptRate: '0.58', interruptsN: '19', promptsN: '3,266',
  wallHours: '≈ 994 hours', agentHours: '≈ 2,904 hours', wallDays: '≈ 41 days', parallelFactor: '≈ 2.9×', laterHours: '≈ 175 hours',
  hoursShortCap: 'Six', roundHours: 'a thousand',
  agentTurnPct: '92%', humanTurnPct: '8%',
  concurrent: '9', launches: '1,397 launches', launchesCap: '1,397 launches', launchesN: '1,397',
  compactionsCap: '260 recorded compactions', compactionsN: '260', survivedSessions: '188 sessions', sessionCompactionsN: 'three',
  topHarnessShare: '75%',
  turnDate: 'June 8', turnRatio: '≈ 2.4×', migrationDate: 'August 17', migrationGap: '10 weeks', migrationShare: '61%', targetModel: 'Gemini Flash',
  topModel: 'Claude Opus', topModelRequests: '27,218', topModelShare: '74%', secondModel: 'GPT Codex', secondModelRequests: '7,568',
  thirdModel: 'GPT Sol', thirdModelRequests: '1,924', modelsUsedN: '6',
  cacheShare: '82%', writtenTokensCap: '26,955,617 output tokens', tokensWrittenShort: '≈ 27M', bookTitle: 'War and Peace', bookMultiple: '35',
  sessionDuration: '≈ 4 h 40 min', sessionTimeShare: '32%', sessionTools: '118 tool calls', sessionRequests: '115 recorded requests',
  investigateMinutesCap: '30 recorded minute buckets',
  firstPromptDate: 'January 2', firstPromptTime: '00:17', archetypeName: 'Conductor',
  currentHarness: 'Claude Code', filesDone: '12', filesTotal: '40', eventsProcessed: '18,204',
};
// Tokens whose values are estimates: the rendered value must carry the tilde, or the template must supply it.
const ESTIMATE_TOKENS = ['wallHours', 'agentHours', 'wallDays', 'parallelFactor', 'laterHours', 'spanDuration', 'peakDayDuration',
  'turnRatio', 'sessionDuration', 'tokensWrittenShort', 'bookMultiple', 'peakDayFactor'];

const HOUSE = [
  { rule: 'exclamation-mark', regex: /!/ },
  { rule: 'forced-slang', regex: /\b(bestie|slay|feral|vibes?|in this economy|no cap|rizz|chokehold|lowkey|highkey|main character)\b/i },
  { rule: 'mental-state', regex: /\b(while you slept|you slept|you were tired|exhausted|burn(ed|t)? ?out|frustrated|stressed|procrastinat\w*)\b/i },
  { rule: 'report-voice', regex: /\b(covered records|qualifying days?|the record holds|in the record)\b/i },
  { rule: 'any-emoji', regex: /\p{Extended_Pictographic}/u },
];

const problems = [];
let checked = 0;
function check(text, path) {
  if (!text) return;
  checked += 1;
  for (const v of lintText(text, path)) problems.push(`${path} [${v.rule}] …${v.snippet}…`);
  for (const { rule, regex } of HOUSE) if (regex.test(text)) problems.push(`${path} [house:${rule}] ${text}`);
}

// ---- copy bank
const bank = JSON.parse(read('./copybank-v2.json'));
let variants = 0;
const ids = new Set();
for (const [beat, list] of Object.entries(bank)) {
  if (beat === '_meta') continue;
  for (const v of list) {
    variants += 1;
    const path = `${beat}.${v.id}`;
    if (ids.has(path)) problems.push(`${path} [duplicate-id]`);
    ids.add(path);
    if (!v.when || typeof v.text !== 'string') problems.push(`${path} [schema] missing when or text`);
    const rendered = v.text.replace(/\{(\w+)\}/g, (m, t) => {
      if (!(t in SAMPLE)) { problems.push(`${path} [unknown-token] ${m}`); return m; }
      return SAMPLE[t];
    });
    for (const t of ESTIMATE_TOKENS) {
      if (!v.text.includes(`{${t}}`)) continue;
      const ok = SAMPLE[t].startsWith('≈') || new RegExp(`(≈ |[Aa]bout )\\{${t}\\}`).test(v.text);
      if (!ok) problems.push(`${path} [estimate-missing-tilde] {${t}}`);
      if (v.epistemic !== 'estimated') problems.push(`${path} [estimate-token-in-${v.epistemic}-line] {${t}}`);
    }
    check(v.text, `bank:${path}:template`);
    check(rendered, `bank:${path}:rendered`);
  }
}

// ---- markdown sources
const script = read('../../round2/SCRIPT.md');
let cards = 0;
for (const m of script.matchAll(/\*\*([^*]+)\*\*/g)) { cards += 1; check(m[1], `SCRIPT.md:"${m[1].slice(0, 40)}"`); }
for (const m of script.matchAll(/≈?\s?994(?! \.3| h plus|\.3)/g)) {
  const at = script.slice(Math.max(0, m.index - 2), m.index + m[0].length);
  if (!at.includes('≈') && !/`994`|digits of|`\s*$/.test(script.slice(Math.max(0, m.index - 12), m.index + 8))) {
    problems.push(`SCRIPT.md [994-without-tilde] …${script.slice(Math.max(0, m.index - 25), m.index + 12).replace(/\n/g, ' ')}…`);
  }
}

const best = read('./best-lines.md');
let bestLines = 0;
for (const m of best.matchAll(/“([^”]+)”/g)) { bestLines += 1; check(m[1], `best-lines.md:"${m[1].slice(0, 40)}"`); }

const voice = read('./VOICE.md');
let doLines = 0;
let inDoTable = false;
for (const line of voice.split('\n')) {
  if (line.includes('Do (v2)')) { inDoTable = true; continue; }
  if (inDoTable && !line.startsWith('|')) inDoTable = false;
  if (!inDoTable || /^\|\s*-/.test(line)) continue;
  const cells = line.split('|').map((c) => c.trim()).filter(Boolean);
  doLines += 1;
  check(cells[cells.length - 1], `VOICE.md:do:"${cells[cells.length - 1].slice(0, 40)}"`);
}

console.log(`bank variants: ${variants} (template + rendered) · SCRIPT.md cards: ${cards} · best-lines: ${bestLines} · VOICE do-lines: ${doLines}`);
console.log(`strings checked: ${checked}`);
if (problems.length) {
  console.log(`\n${problems.length} problem(s):`);
  for (const p of problems) console.log(' - ' + p);
  process.exitCode = 1;
} else {
  console.log('0 violations (copy-lint rules + house rules).');
}
