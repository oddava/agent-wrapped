import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { generate, rng } from '../prototype/corpus.ts';

const [baseline, candidate] = process.argv.slice(2);
const load = (build, module) => import(pathToFileURL(resolve(build, `${module}.js`)));
const oldFiles = await load(baseline, 'ingest/safe-fs');
const newFiles = await load(candidate, 'ingest/safe-fs');
const root = await mkdtemp(join(tmpdir(), 'coauthored-perf-check-'));
const projects = join(root, 'projects');
const input = join(projects, 'chunks.jsonl');
try {
  const data = Buffer.concat([
    Buffer.from('\uFEFF{"start":true}\r\n\n'),
    Buffer.alloc(65_536 - 23, 32), Buffer.from('{"text":"猫"}\r\n'),
    Buffer.from([0xff, 0x0a]), Buffer.alloc(128 * 1024, 97), Buffer.from('\n{"end":false}'),
  ]);
  await mkdir(projects);
  await writeFile(input, data);
  const read = async ({ streamJsonlRecords }, maxLineBytes) => {
    const rows = [];
    const stats = await streamJsonlRecords(input, { root, maxLineBytes, onRecord: (r, i) => rows.push([r, i]) });
    assert.equal(stats.bytesRead, data.length);
    return { rows, stats };
  };
  for (const cap of [1, 16, 65_536, 128 * 1024, 8 * 1024 * 1024]) {
    assert.deepEqual(await read(newFiles, cap), await read(oldFiles, cap));
  }
  const { discoverRecorders } = await load(candidate, 'ingest/discovery');
  const { ingestApprovedCandidates } = await load(candidate, 'ingest/pipeline');
  const options = { year: 2026, timezone: 'UTC', customInputDir: root, homeDir: root, env: {} };
  const { locations } = await discoverRecorders(options);
  assert.equal(locations.length, 1);
  const ticks = [];
  await ingestApprovedCandidates({ ...options, locations, approvedCandidateIds: [locations[0].candidateId],
    onProgress: tick => ticks.push(tick) });
  assert.ok(ticks.some(tick => tick.filesDone === 0 && tick.bytesProcessed > 0 && tick.bytesProcessed < data.length));
  assert.ok(ticks.every((tick, i) => tick.bytesTotal === data.length && tick.bytesProcessed >= (ticks[i - 1]?.bytesProcessed ?? 0)));
  assert.equal(ticks.at(-1).bytesProcessed, data.length);
} finally { await rm(root, { recursive: true, force: true }); }

const { MessageDigests } = await load(candidate, 'ingest/message-digests');
const digests = new MessageDigests();
const expected = new Set();
const checkDigest = digest => {
  const key = digest.subarray(0, 16).toString('hex');
  assert.equal(digests.add(digest), !expected.has(key));
  expected.add(key);
};
checkDigest(Buffer.alloc(32));
checkDigest(Buffer.alloc(32));
for (let i = 0; i < 100_000; i++) {
  const digest = createHash('sha256').update(`synthetic-digest-${i}`).digest();
  if (i < 1000) digest.writeUInt32LE(1); // identical bucket and starting slot, distinct full digests
  checkDigest(digest);
  checkDigest(digest);
}

const oldTime = await load(baseline, 'analytics/time');
const newTime = await load(candidate, 'analytics/time');
const random = rng(47);
for (const zone of ['UTC', 'America/New_York', 'Asia/Tashkent', 'Pacific/Apia']) {
  for (const stamp of [Date.UTC(100, 0, 1) - 1, Date.UTC(100, 0, 1), Date.UTC(10_000, 0, 1) - 1,
    Date.UTC(10_000, 0, 1), ...Array.from({ length: 300 }, () => Date.UTC(2026, 0, 1) + random() * 366 * 86_400_000)]) {
    assert.deepEqual(newTime.localParts(stamp, zone), oldTime.localParts(stamp, zone));
  }
}

const { ContentAnalyzer: Before } = await load(baseline, 'analytics/content/analyzer');
const { ContentAnalyzer: After } = await load(candidate, 'analytics/content/analyzer');
const records = [...generate({ seed: 12, sessions: 150, secretRate: 0.1, pasteRate: 0.2, longTail: 0.4 })]
  .map(record => ({ record, order: random() })).sort((a, b) => a.order - b.order);
for (const previewLexicons of [false, true]) {
  const opts = { previewLexicons, timezone: 'America/New_York' };
  const before = new Before(opts);
  const after = new After(opts);
  for (const { record } of records) { before.add(record); after.add(record); }
  assert.equal(JSON.stringify(after.finish()), JSON.stringify(before.finish()));
}
console.log('Chunk framing, byte progress, digest membership, civil times, and shuffled content pass.');
