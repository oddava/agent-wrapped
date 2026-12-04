import assert from 'node:assert/strict';
import crypto, { createHash } from 'node:crypto';
import { closeSync, mkdirSync, openSync, statSync, writeSync } from 'node:fs';
import { syncBuiltinESMExports } from 'node:module';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { generate } from '../prototype/corpus.ts';

const MiB = 2 ** 20;
const [action, ...args] = process.argv.slice(2);
const hash = value => createHash('sha256').update(JSON.stringify(value)).digest('hex');
const cli = (build, module) => import(pathToFileURL(resolve(build, `${module}.js`)));

if (action === 'generate') {
  const [root, size] = args;
  assert.ok(Number(size) > 0);
  // Match bench-content.mjs, including its whole-seed stopping point.
  const dir = join(root, '.claude', 'projects', 'synthetic');
  mkdirSync(dir, { recursive: true });
  const file = join(dir, 'synthetic.jsonl');
  const fd = openSync(file, 'wx', 0o600);
  let bytes = 0;
  let rows = 0;
  try {
    for (let seed = 1; bytes < Number(size) * MiB; seed++) {
      const batch = [];
      for (const rec of generate({ seed, sessionPrefix: `g${seed}-`, sessions: 100, secretRate: 0.01, pasteRate: 0.08, longTail: 0.3 })) {
        const user = rec.role === 'user';
        batch.push(JSON.stringify({
          type: user ? 'user' : 'assistant', timestamp: new Date(rec.ts).toISOString(), sessionId: rec.session,
          uuid: String(++rows), message: { content: user ? rec.text : [{ type: 'text', text: rec.text }] },
        }));
      }
      bytes += writeSync(fd, batch.join('\n') + '\n');
    }
  } finally { closeSync(fd); }
  assert.equal(bytes, statSync(file).size);
  console.log(JSON.stringify({ rows, bytes }));
} else if (action === 'measure') {
  const [build, root, mode, timezone = 'UTC'] = args;
  assert.ok(mode === 'on' || mode === 'off');
  // Fixed inputs for report comparison. Production continues to use fresh random keys.
  crypto.randomBytes = size => Buffer.alloc(size, 7);
  syncBuiltinESMExports();
  Date.now = () => Date.UTC(2027, 0, 1);
  const { discoverRecorders } = await cli(build, 'ingest/discovery');
  const { ingestApprovedCandidates } = await cli(build, 'ingest/pipeline');
  const { ContentAnalyzer, buildContentChapter } = await cli(build, 'analytics/content/analyzer');
  const { buildWrappedReport } = await cli(build, 'analytics/report-builder');
  const { validateWrappedReport } = await cli(build, 'report/validators');
  const options = { year: 2026, timezone, homeDir: root, customInputDir: root, env: {} };
  const { locations } = await discoverRecorders(options);
  assert.ok(locations.length);
  const content = mode === 'on' ? new ContentAnalyzer({ timezone }) : undefined;
  const start = performance.now();
  const cpuStart = process.cpuUsage();
  const { dataset } = await ingestApprovedCandidates({
    ...options, locations, approvedCandidateIds: locations.map(c => c.candidateId), content,
  });
  if (content) buildContentChapter(content);
  const ms = performance.now() - start;
  const cpu = process.cpuUsage(cpuStart);
  const peakRssMiB = process.resourceUsage().maxRSS / 1024;
  const bytes = dataset.summaries.reduce((sum, s) => sum + s.bytesRead, 0);
  const rows = dataset.summaries.reduce((sum, s) => sum + s.linesSeen, 0);
  const report = validateWrappedReport(buildWrappedReport(dataset, { content }));
  console.log(JSON.stringify({ mode, bytes, rows, ms, mibPerSec: bytes / MiB / ms * 1000, cpuMs: (cpu.user + cpu.system) / 1000,
    peakRssMiB, fullReportMs: performance.now() - start, fullReportPeakRssMiB: process.resourceUsage().maxRSS / 1024,
    reportHash: hash(report) }));
} else {
  throw new Error('Use generate <synthetic-root> <MiB> or measure <build-dir> <synthetic-root> <on|off> [timezone]');
}
