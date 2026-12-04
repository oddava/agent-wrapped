import { spawnSync } from 'node:child_process';
import { closeSync, mkdirSync, mkdtempSync, openSync, rmSync, statSync, writeSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { generate } from './prototype/corpus.ts';
import { ContentAnalyzer, buildContentChapter } from '../../dist/cli/analytics/content/analyzer.js';
import { discoverRecorders } from '../../dist/cli/ingest/discovery.js';
import { ingestApprovedCandidates } from '../../dist/cli/ingest/pipeline.js';

// Run npm run build:cli and then node production/content-analysis/bench-content.mjs [MiB].
if (process.argv[2] === '--measure') {
  const root = process.argv[3];
  const content = process.argv[4] === 'on' ? new ContentAnalyzer() : undefined;
  const options = { year: 2026, timezone: 'UTC', customInputDir: root, homeDir: root, env: {} };
  const { locations } = await discoverRecorders(options);
  let peakHeap = 0;
  const sample = () => { peakHeap = Math.max(peakHeap, process.memoryUsage().heapUsed); };
  const timer = setInterval(sample, 25);
  const start = performance.now();
  const { dataset } = await ingestApprovedCandidates({
    ...options, locations, approvedCandidateIds: locations.map(c => c.candidateId), content,
  });
  const chapter = content && buildContentChapter(content);
  const ms = performance.now() - start;
  sample();
  clearInterval(timer);
  const bytes = dataset.summaries.reduce((n, summary) => n + summary.bytesRead, 0);
  process.stdout.write(JSON.stringify({
    ms: Math.round(ms), bytes, mibPerSec: Math.round(bytes / 1048576 / ms * 10000) / 10,
    records: dataset.summaries.reduce((n, summary) => n + summary.linesSeen, 0), peakHeapMiB: Math.round(peakHeap / 1048576),
    peakRssMiB: Math.round(process.resourceUsage().maxRSS / 1024), sketches: chapter?.receipt.sketches,
  }) + '\n');
} else {
  const targetMiB = Number(process.argv[2] ?? 32);
  const root = mkdtempSync(join(tmpdir(), 'coauthored-content-bench-'));
  try {
    const dir = join(root, '.claude', 'projects', 'synthetic');
    mkdirSync(dir, { recursive: true });
    const file = join(dir, 'synthetic.jsonl');
    const fd = openSync(file, 'wx', 0o600);
    try {
      let bytes = 0, index = 0, seed = 1;
      while (bytes < targetMiB * 1048576) {
        const rows = [];
        for (const rec of generate({ seed, sessionPrefix: `g${seed}-`, sessions: 100, secretRate: 0.01, pasteRate: 0.08, longTail: 0.3 })) {
          const user = rec.role === 'user';
          rows.push(JSON.stringify({
            type: user ? 'user' : 'assistant', timestamp: new Date(rec.ts).toISOString(), sessionId: rec.session,
            uuid: String(++index), message: { content: user ? rec.text : [{ type: 'text', text: rec.text }] },
          }));
        }
        bytes += writeSync(fd, rows.join('\n') + '\n');
        seed++;
      }
    } finally { closeSync(fd); }
    const measure = mode => {
      const child = spawnSync(process.execPath, [fileURLToPath(import.meta.url), '--measure', root, mode], { encoding: 'utf8' });
      if (child.status !== 0) throw new Error(child.stderr || 'BENCHMARK_CHILD_FAILED');
      return JSON.parse(child.stdout);
    };
    const metadataOnly = measure('off');
    const counting = measure('on');
    const deltaMs = counting.ms - metadataOnly.ms;
    process.stdout.write(JSON.stringify({
      node: process.version, corpusBytes: statSync(file).size, metadataOnly, counting,
      incrementalMiBPerSec: deltaMs > 0 ? Math.round(counting.bytes / 1048576 / deltaMs * 10000) / 10 : null,
      incrementalPeakRssMiB: counting.peakRssMiB - metadataOnly.peakRssMiB,
    }, null, 2) + '\n');
  } finally { rmSync(root, { recursive: true, force: true, maxRetries: 3 }); }
}
