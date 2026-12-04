// Runs the content pass over a synthetic corpus and checks the privacy invariants on the aggregate.
// Usage: node production/content-analysis/prototype/run-demo.ts [sessions]
import { writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ContentAnalyzer } from './analyzer.ts';
import { generate } from './corpus.ts';
import { CATEGORIES } from './lexicons.ts';
import { RULE_CLASS, redact } from './redact.ts';

const here = dirname(fileURLToPath(import.meta.url));
const sessions = Number(process.argv[2] ?? 1500);
const analyzer = new ContentAnalyzer({ tzOffsetMinutes: 0 });
let records = 0;
const t0 = performance.now();
for (const record of generate({ seed: 7, sessions, secretRate: 0.02 })) { analyzer.add(record); records++; }
const aggregate = analyzer.finish();
const ms = performance.now() - t0;

// ---- Privacy invariants ----------------------------------------------------------------------------------------
const failures: string[] = [];
const json = JSON.stringify(aggregate);

// 1. No string anywhere in the aggregate trips a secret or PII rule.
const strings: Array<{ path: string; value: string }> = [];
const walk = (value: unknown, path: string) => {
  if (typeof value === 'string') strings.push({ path, value });
  else if (Array.isArray(value)) value.forEach((v, i) => walk(v, `${path}[${i}]`));
  else if (value && typeof value === 'object') for (const [k, v] of Object.entries(value)) { strings.push({ path: `${path}.<key>`, value: k }); walk(v, `${path}.${k}`); }
};
walk(aggregate, '$');
for (const { path, value } of strings) {
  if (path.endsWith('.<key>')) continue; // keys are schema identifiers, checked below
  const { hits } = redact(value);
  for (const rule of Object.keys(hits ?? {})) {
    if (RULE_CLASS[rule] !== 'identifier') failures.push(`secret/pii rule ${rule} fired on output string at ${path}`);
  }
}

// 2. Outside openVocabulary, every string must be authored by us: lexicon terms, ids, schema words, emoji.
const lexicon = new Set<string>();
for (const c of CATEGORIES) {
  lexicon.add(c.id);
  for (const p of c.phrases) { lexicon.add(p); lexicon.add([...p].map((ch, i) => i === 0 || !/\p{L}/u.test(ch) ? ch : '*').join('')); }
}
const authored = (value: string) => lexicon.has(value) || /^[\p{RGI_Emoji}]+$/v.test(value) || /^[\w./:'\- ;,()+<>|=\\^¯_ツ*\[\]-]{0,140}$/u.test(value) && !/[A-Z][a-z]+[A-Z]/.test(value);
const SCHEMA_KEY = /^(?:[a-z][A-Za-z0-9]{0,40}|[a-z0-9]+(?:-[a-z0-9]+){0,3}|[A-Z][a-z]+)$/;
for (const { path, value } of strings) {
  if (path.endsWith('.<key>')) { if (!SCHEMA_KEY.test(value)) failures.push(`unexpected key at ${path}: ${value}`); continue; }
  if (path.startsWith('$.openVocabulary')) continue;
  if (!authored(value)) failures.push(`unauthored string outside openVocabulary at ${path}: ${JSON.stringify(value.slice(0, 40))}`);
}

// 3. Planted private phrases.
const planted = {
  'Zephyrine (capitalized codename, many sessions)': { present: /zephyrine/i.test(json), expected: false },
  'moonquill (rare private phrase, few sessions)': { present: /moonquill/i.test(json), expected: false },
  'acme-billing (inside paths)': { present: /acme/i.test(json), expected: false },
  'quokkadb (lowercase codename, many sessions)': {
    present: /quokkadb/i.test(json),
    passesGates: (() => { const e = analyzer.userWords.table.get('quokkadb'); return Boolean(e && analyzer.passes('quokkadb', e)); })(),
    expected: 'known limit: passes every automatic gate, so only the per-phrase review step can stop it',
  },
};
for (const [name, row] of Object.entries(planted)) if (row.expected === false && row.present) failures.push(`planted phrase leaked: ${name}`);

// 4. Open-vocabulary block is flagged local-only.
if (!aggregate.openVocabulary.localOnly || aggregate.openVocabulary.shareEligible) failures.push('openVocabulary not flagged local-only');

const out = {
  corpus: { seed: 7, sessions, records, charsSeen: aggregate.receipt.charsSeen, ms: Math.round(ms) },
  invariants: { passed: failures.length === 0, failures, planted },
  aggregate,
};
mkdirSync(join(here, 'results'), { recursive: true });
writeFileSync(join(here, 'results', 'aggregate-demo.json'), JSON.stringify(out, null, 2) + '\n');
console.log(`records ${records}, ${Math.round(ms)} ms, invariants ${failures.length ? 'FAILED' : 'passed'}`);
for (const f of failures.slice(0, 20)) console.log('  ' + f);
console.log('planted:', planted);
