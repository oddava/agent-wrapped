// Re-review probe 6: when the content pass fails, does the metadata fallback (receipt, copy, error text) carry content?
// Mirrors worker.ts lines 79-82 in-process. Synthetic only. Usage: node p6-fallback.mjs <scratch-dir>
import { promises as fs } from 'node:fs';
import { dirname, join } from 'node:path';
import { ContentAnalyzer } from '../review/build/src/analytics/content/analyzer.js';
import { buildWrappedReport } from '../review/build/src/analytics/report-builder.js';
import { discoverRecorders } from '../review/build/src/ingest/discovery.js';
import { ingestApprovedCandidates } from '../review/build/src/ingest/pipeline.js';
import { validateWrappedReport } from '../review/build/src/report/validators.js';
import { serializeExport } from '../review/build/src/cli/terminal.js';

const root = await fs.mkdtemp(join(process.argv[2], 'p6-'));
const input = join(root, 'input');
const plant = 'SYNTHETICPLANTQUOKKA';
const dir = join(input, '.claude', 'projects', 'proj');
await fs.mkdir(dir, { recursive: true });
for (let i = 0; i < 6; i++) {
  const timestamp = new Date(Date.UTC(2026, 2, 1 + i, 12)).toISOString();
  await fs.writeFile(join(dir, `s${i}.jsonl`), [
    { type: 'user', uuid: 'u' + i, timestamp, sessionId: 's' + i, cwd: '/w/p', message: { role: 'user', content: `please fix the ${plant} parser why` } },
    { type: 'assistant', uuid: 'a' + i, timestamp, sessionId: 's' + i, message: { id: 'm' + i, role: 'assistant', content: [{ type: 'text', text: `Fixed the ${plant} parser.` }],
      usage: { input_tokens: 10, output_tokens: 5 }, model: 'claude-opus-5-5', stop_reason: 'end_turn' } },
  ].map(r => JSON.stringify(r)).join('\n') + '\n');
}
const { locations } = await discoverRecorders({ year: 2026, timezone: 'UTC', customInputDir: input, homeDir: root, env: {} });
const base = { year: 2026, timezone: 'UTC', locations, approvedCandidateIds: locations.map(l => l.candidateId) };

const strip = r => { const c = structuredClone(r); delete c.generatedAtIso; return c; };
const metadataOnly = validateWrappedReport(buildWrappedReport((await ingestApprovedCandidates(base)).dataset, {}));

for (const [name, opts] of [['total budget exhausted', { totalBudgetMs: 0 }], ['analyzer disabled mid-run (sink throw)', { disable: true }]]) {
  const analyzer = new ContentAnalyzer({ timezone: 'UTC', ...('totalBudgetMs' in opts ? { totalBudgetMs: opts.totalBudgetMs } : {}) });
  if (opts.disable) analyzer.disable();
  const { dataset } = await ingestApprovedCandidates({ ...base, content: analyzer });
  let report, error;
  try { report = validateWrappedReport(buildWrappedReport(dataset, { content: analyzer })); } catch (e) { error = e.message; }
  if (!report) { report = validateWrappedReport(buildWrappedReport(dataset, {})); report.receipt.contentNote = 'CONTENT_ANALYSIS_UNAVAILABLE'; }
  const json = serializeExport(report);
  const diff = [];
  const walk = (a, b, path) => {
    if (JSON.stringify(a) === JSON.stringify(b)) return;
    if (a && b && typeof a === 'object' && typeof b === 'object') { for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) walk(a[k], b[k], `${path}.${k}`); return; }
    diff.push(`${path}: ${JSON.stringify(a)?.slice(0, 70)} -> ${JSON.stringify(b)?.slice(0, 70)}`);
  };
  walk(strip(metadataOnly), strip(JSON.parse(json)), 'report');
  console.log(`[${name}] thrown: ${error} | plant in export: ${json.includes(plant) || json.toLowerCase().includes(plant.toLowerCase())}`);
  for (const d of diff) console.log('    differs from metadata-only:', d);
}
await fs.rm(root, { recursive: true, force: true, maxRetries: 3 });
