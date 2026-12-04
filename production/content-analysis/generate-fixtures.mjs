import { readFileSync, writeFileSync } from 'node:fs';
import { buildDemoContent } from '../../dist/cli/analytics/content/demo-corpus.js';
import { validateWrappedReport } from '../../dist/cli/report/validators.js';
import { eligibleContentInsights } from '../../dist/cli/report/content/insights.js';

// Run npm run build:cli, then node production/content-analysis/generate-fixtures.mjs.
// Rewrites only the additive `content` block of each production fixture. The synthetic corpus behind it is seeded
// per profile (src/analytics/content/demo-corpus.ts): category totals are drawn from plausible, non-uniform
// distributions and never shared between two categories; per-session usage is heavy-tailed.
for (const profile of ['night-owl', 'partial', 'polyglot', 'specialist', 'starter']) {
  const uri = new URL(`../fixtures/${profile}.json`, import.meta.url);
  const source = readFileSync(uri, 'utf8').trimEnd();
  const original = JSON.parse(source);
  const content = buildDemoContent(profile, original.timezone);
  const totals = content.lexicon.map(row => row.total);
  if (new Set(totals).size !== totals.length) throw new Error(`TEMPLATED_TOTALS ${profile}`);
  const prefix = source.replace(/^\{"schemaVersion":"1\.0\.0"/, '{"schemaVersion":"1.1.0"');
  const start = original.content ? prefix.lastIndexOf(',"content":') : prefix.length - 1;
  if (start < 0) throw new Error('CONTENT_KEY_MISSING');
  const result = prefix.slice(0, start) + ',"content":' + JSON.stringify(content) + '}\n';
  const full = validateWrappedReport(JSON.parse(result));
  const { content: _, schemaVersion: __, ...after } = full;
  const { content: ___, schemaVersion: ____, ...before } = original;
  if (JSON.stringify(after) !== JSON.stringify(before)) throw new Error('UNEXPECTED_FIXTURE_CHANGE');
  writeFileSync(uri, result);
  const lexicon = content.lexicon.map(row => `${row.id} ${row.total}`).join(', ');
  const phrases = content.private?.phrases.map(row => row.term).join(' | ') ?? '(none)';
  process.stdout.write(`${profile}\n  insights ${eligibleContentInsights(content).join(', ')}\n  lexicon ${lexicon}\n  phrases ${phrases}\n`);
}
