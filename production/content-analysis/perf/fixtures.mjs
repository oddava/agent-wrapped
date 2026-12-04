import assert from 'node:assert/strict';
import crypto, { createHash } from 'node:crypto';
import { promises as fs, readFileSync, readdirSync } from 'node:fs';
import { registerHooks, syncBuiltinESMExports } from 'node:module';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const [build] = process.argv.slice(2);
assert.ok(build);
const base = pathToFileURL(resolve(build) + '/');
const hash = value => createHash('sha256').update(JSON.stringify(value)).digest('hex');
crypto.randomBytes = size => Buffer.alloc(size, 7);
syncBuiltinESMExports();
Date.now = () => Date.UTC(2026, 11, 1);
// Several recorders derive fallback session IDs from the source path.
const mkdtemp = fs.mkdtemp;
let dirs = 0;
fs.mkdtemp = async (prefix, options) => {
  if (!['coauthored-test-', 'coauthored-content-test-'].some(name => prefix.endsWith(name))) return mkdtemp(prefix, options);
  const path = `${prefix}perf-fixture-${dirs++}`;
  await fs.mkdir(path);
  return path;
};

// Exercise the existing source-log fixtures without duplicating their setup or modifying the tests.
// The wrapper runs inside the benchmark process and only prints hashes of the aggregate reports.
const pipeline = new URL('src/ingest/pipeline.js', base).href;
const reports = [];
let calls = 0;
globalThis.captureFixture = async (run, options) => {
  const id = calls++;
  const result = await run(options);
  const { buildWrappedReport } = await import(new URL('src/analytics/report-builder.js', base));
  reports[id] = hash(buildWrappedReport(result.dataset, { content: options.content }));
  return result;
};
registerHooks({
  load(url, context, nextLoad) {
    const loaded = nextLoad(url, context);
    if (url !== pipeline) return loaded;
    const source = loaded.source.toString();
    const renamed = source.replace('export async function ingestApprovedCandidates(', 'async function run(');
    assert.notEqual(renamed, source);
    return { ...loaded, source: `${renamed}\nexport const ingestApprovedCandidates = options => globalThis.captureFixture(run, options);` };
  },
});

const { buildDemoContent } = await import(new URL('src/analytics/content/demo-corpus.js', base));
const demos = Object.fromEntries(readdirSync(new URL('../../fixtures/', import.meta.url))
  .filter(name => name.endsWith('.json')).map(name => {
    const report = JSON.parse(readFileSync(new URL(`../../fixtures/${name}`, import.meta.url), 'utf8'));
    return [name, hash({ ...report, content: buildDemoContent(report.demoProfileId, report.timezone) })];
  }));
await import(new URL('test/ingest.test.js', base));
await import(new URL('test/content-ingest.test.js', base));
process.on('exit', () => {
  assert.ok(calls && reports.length === calls && reports.every(Boolean));
  console.log(JSON.stringify({ demos, sourceReports: reports, combined: hash({ demos, reports }) }));
});
