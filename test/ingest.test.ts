import assert from 'node:assert/strict';
import { promises as fs } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { test } from 'node:test';
import type { TestContext } from 'node:test';
import { discoverRecorders } from '../src/ingest/discovery.js';
import { ingestApprovedCandidates } from '../src/ingest/pipeline.js';
import { hmacProjectId, MAX_LINE_BYTES, safePath, streamJsonlRecords } from '../src/ingest/safe-fs.js';
import { openHardenedSqlite, stageSqliteReadOnly } from '../src/ingest/sqlite-stage.js';
import { mapToolName } from '../src/ingest/tool-map.js';
import { timestamp } from '../src/ingest/adapters/shared.js';

const year = 2026;
const timezone = 'UTC';
const t = '2026-03-01T00:00:00.000Z';
const ts = Date.parse(t);
const secret = 'SUPER_SECRET_PROMPT_SENTINEL_999';

async function fixture(ctx: TestContext) {
  const root = await fs.mkdtemp(join(await fs.realpath(tmpdir()), 'coauthored-test-'));
  ctx.after(() => fs.rm(root, { recursive: true, force: true, maxRetries: 3 }));
  return root;
}

async function write(root: string, path: string, contents: string | Buffer) {
  const target = join(root, path);
  await fs.mkdir(dirname(target), { recursive: true });
  await fs.writeFile(target, contents);
  return target;
}

const jsonl = (rows: unknown[]) => rows.map(row => JSON.stringify(row)).join('\n') + '\n';

async function ingest(root: string, extra: { timezone?: string; analyticsLog?: string } = {}) {
  const options = { year, timezone, customInputDir: root, homeDir: root, env: {}, ...extra };
  const { plan, locations } = await discoverRecorders(options);
  assert.ok(!JSON.stringify(plan).includes(root));
  const result = await ingestApprovedCandidates({
    ...options, locations, approvedCandidateIds: plan.candidates.map(candidate => candidate.candidateId),
  });
  assert.ok(!JSON.stringify(result.dataset).includes(secret));
  assert.ok(!JSON.stringify(result.dataset).includes('SECRET_TOKEN_XYZ'));
  return { plan, ...result };
}

test('Claude keeps one streamed request, child lineage, real prompts and compaction', async ctx => {
  const root = await fixture(ctx);
  const common = { sessionId: 'session-a', timestamp: t, cwd: 'C:\\Projects\\private-repo' };
  const assistant = (id: string, output: number, extra = {}) => ({
    ...common, ...extra, type: 'assistant', requestId: `request-${id}`,
    message: {
      id, model: 'claude-opus-4-6',
      usage: { input_tokens: 10, output_tokens: output, cache_read_input_tokens: 8, cache_creation_input_tokens: 9,
        cache_creation: { ephemeral_5m_input_tokens: 4, ephemeral_1h_input_tokens: 5 } },
      content: [{ id: `tool-${id}`, type: 'tool_use', name: id === 'main' ? 'Agent' : secret, input: { command: secret } }],
      stop_reason: output > 1 ? 'tool_use' : null,
    },
  });
  await write(root, '.claude/projects/project/session-a.jsonl', jsonl([
    { ...common, type: 'user', uuid: 'human', message: { content: secret } },
    { ...common, type: 'user', uuid: 'result', message: { content: [{ type: 'tool_result', tool_use_id: 'tool-main', is_error: true }] } },
    { ...common, type: 'user', isMeta: true, message: { content: secret } },
    { ...common, type: 'user', isCompactSummary: true, message: { content: secret } },
    assistant('main', 1), assistant('main', 20),
    assistant('child', 30, { isSidechain: true, agentId: 'child' }),
    { ...common, type: 'system', subtype: 'compact_boundary', compactMetadata: { trigger: 'auto' } },
  ]));
  await write(root, '.claude/projects/project/session-a/subagents/agent-child.jsonl', jsonl([
    { ...common, type: 'user', message: { content: secret } },
    assistant('child', 30),
  ]));
  const { dataset, plan } = await ingest(root);
  assert.deepEqual(plan.candidates.map(c => c.harness), ['claude-code']);
  assert.equal(dataset.humanPrompts.length, 1);
  assert.deepEqual(dataset.agentRequests.map(request => request.output), [20, 30]);
  assert.deepEqual(dataset.agentRequests.map(request => request.isSubagent), [false, true]);
  assert.deepEqual(dataset.agentRequests.map(request => request.contextFillTokens), [27, 27]);
  assert.deepEqual(dataset.agentRequests.map(request => [request.cacheWrite5m, request.cacheWrite1h]), [[4, 5], [4, 5]]);
  const parent = dataset.sessions.find(session => !session.isSubagent);
  const child = dataset.sessions.find(session => session.isSubagent);
  assert.ok(parent && child);
  assert.equal(child.parentSessionId, parent.sessionId);
  assert.equal(parent.projectHmac, child.projectHmac);
  assert.equal(dataset.compactions[0]?.trigger, 'auto');
  assert.equal(dataset.toolCalls.filter(call => call.isSubagentSpawn && call.isError === true).length, 1);
  assert.equal(dataset.toolCalls.filter(call => call.toolFamily === 'other').length, 1);
  assert.ok(!JSON.stringify(dataset).includes('private-repo'));
});

test('Codex resolves the pre-year baseline, repeats, null info, sentinels, native responses and fork replay', async ctx => {
  const root = await fixture(ctx);
  const stats = (input: number, cache: number, output: number) => ({
    input_tokens: input, cached_input_tokens: cache, output_tokens: output, total_tokens: input + output,
  });
  const meta = (id: string, extra = {}) => ({
    type: 'session_meta', timestamp: '2025-12-31T23:00:00Z',
    payload: { id, model_provider: 'openai', cwd: '/synthetic/path', ...extra },
  });
  const legacy = (timestamp: string, info: unknown, ordinal?: number) => ({
    timestamp, ordinal, type: 'event_msg', payload: { type: 'token_count', info },
  });
  const first = stats(250, 155, 30);
  const second = stats(350, 235, 50);
  const native = {
    type: 'token_usage_record', timestamp: '2026-03-01T00:00:02Z',
    payload: { thread_id: 'parent', response_id: 'response-1', turn_id: 'modern-turn', model: 'gpt-6.1-sol',
      usage: { ...stats(100, 70, 20), reasoning_output_tokens: 5, cache_write_input_tokens: 10 } },
  };
  await write(root, '.codex/sessions/2026/03/01/rollout-parent.jsonl', jsonl([
    meta('parent'),
    legacy('2025-12-31T23:59:00Z', { total_token_usage: first }),
    legacy(t, { total_token_usage: second, last_token_usage: stats(100, 80, 20) }),
    legacy(t, { total_token_usage: second }),
    legacy(t, null),
    legacy(t, { total_token_usage: { total_tokens: 9000 }, last_token_usage: { total_tokens: 9000 } }),
    native, native,
    { ...legacy(native.timestamp, { response_id: 'response-1', total_token_usage: stats(450, 305, 70) }),
      payload: { ...legacy(t, {}).payload, info: { response_id: 'response-1', total_token_usage: stats(450, 305, 70) } } },
  ]));
  await write(root, '.codex/archived_sessions/rollout-fork.jsonl', jsonl([
    meta('fork', { forked_from_id: 'parent', forked_from_ordinal_exclusive: 3 }),
    legacy(t, { total_token_usage: second }, 1),
    { ...native, ordinal: 2 },
    legacy('2026-03-01T00:05:00Z', { total_token_usage: stats(370, 240, 56) }, 3),
  ]));
  const { dataset } = await ingest(root);
  assert.deepEqual(dataset.agentRequests.map(request => [request.inputUncached, request.cacheRead, request.output]),
    [[20, 80, 20], [20, 70, 20], [15, 5, 6]]);
  assert.equal(dataset.agentRequests[1]?.reasoning, 5);
  assert.equal(dataset.agentRequests[1]?.cacheWrite5m, 10);
  assert.equal(dataset.sessions.length, 2);
});

test('OpenCode recovered a committed WAL row with SQLite hardened against credentials and writes', async ctx => {
  const root = await fixture(ctx);
  const sqliteDir = join(root, 'opencode');
  await fs.mkdir(sqliteDir);
  const path = join(sqliteDir, 'opencode.db');
  const live = new DatabaseSync(path);
  try {
    live.exec(`
      PRAGMA journal_mode = WAL;
      PRAGMA wal_autocheckpoint = 0;
      CREATE TABLE session (id TEXT, directory TEXT, time_created INTEGER);
      CREATE TABLE message (id TEXT, session_id TEXT, time_created INTEGER, data TEXT, secret TEXT DEFAULT 'SECRET_TOKEN_XYZ');
      CREATE TABLE part (id TEXT, message_id TEXT, session_id TEXT, data TEXT);
      CREATE TABLE account_auth (secret TEXT);
      INSERT INTO account_auth VALUES ('SECRET_TOKEN_XYZ');
      PRAGMA wal_checkpoint(TRUNCATE);
    `);
    live.prepare('INSERT INTO session VALUES (?, ?, ?)').run('s1', '/fixture/open', ts);
    const assistant = { role: 'assistant', providerID: 'anthropic', modelID: 'claude-sonnet-4-6',
      tokens: { input: 20, output: 9, reasoning: 3, cache: { read: 15, write: 4 } } };
    live.prepare('INSERT INTO message (id, session_id, time_created, data) VALUES (?, ?, ?, ?)').run('m1', 's1', ts, JSON.stringify(assistant));
    live.prepare('INSERT INTO part VALUES (?, ?, ?, ?)').run('p1', 'm1', 's1',
      JSON.stringify({ type: 'step-finish', tokens: assistant.tokens }));
    await write(root, 'opencode/storage/message/s1/m1.json', JSON.stringify({ ...assistant, id: 'm1', sessionID: 's1', time: { created: ts } }));
    const privateDir = await fixture(ctx);
    const mainOnly = join(privateDir, 'main-only.db');
    await fs.copyFile(path, mainOnly);
    const main = new DatabaseSync(mainOnly, { readOnly: true });
    try { assert.equal(main.prepare('SELECT id FROM message').all().length, 0); } finally { main.close(); }
    const stage = await stageSqliteReadOnly(path, privateDir);
    try {
      assert.equal(stage.bytesRead, (await fs.stat(path)).size + (await fs.stat(path + '-wal')).size);
      assert.ok(stage.hasWal);
      assert.equal(await fs.stat(stage.stagedPath + '-shm').then(() => true, () => false), false);
      assert.throws(() => openHardenedSqlite(path, ['session']), { code: 'SQLITE_UNSTAGED' });
      const db = openHardenedSqlite(stage.stagedPath, ['message', 'account_auth']);
      try {
        assert.equal(db.prepare('SELECT id FROM message').get()?.id, 'm1');
        assert.throws(() => db.prepare('SELECT secret FROM account_auth'), /authoriz|prohibited/i);
        assert.throws(() => db.prepare('SELECT secret FROM message'), /authoriz|prohibited/i);
        assert.throws(() => db.exec('DELETE FROM message'), /authoriz|prohibited/i);
        assert.throws(() => db.prepare('SELECT name FROM sqlite_schema'), /authoriz|prohibited/i);
      } finally { db.close(); }
    } finally { await stage.cleanup(); }
    await assert.rejects(fs.stat(stage.stagedPath), { code: 'ENOENT' });
    const { dataset, plan, terminalLedger } = await ingest(root);
    assert.equal(plan.candidates[0]?.hasCredentialRiskWarning, true);
    assert.equal(terminalLedger[0]?.snapshotMethod, 'sqlite-wal-pair-copy');
    assert.equal(dataset.agentRequests.length, 1);
    assert.equal(dataset.agentRequests[0]?.output, 12);
    assert.equal(dataset.agentRequests[0]?.reasoning, 3);
    assert.equal(dataset.agentRequests[0]?.inputUncached, 20);
    assert.equal(live.prepare('SELECT secret FROM account_auth').get()?.secret, 'SECRET_TOKEN_XYZ');
  } finally {
    live.close();
  }
});

test('OpenCode v2 projects only allowed conversation tables and rejects rollback journals', async ctx => {
  const root = await fixture(ctx);
  const path = join(root, 'opencode.db');
  const db = new DatabaseSync(path);
  try {
    db.exec(`
      CREATE TABLE session_v2 (id TEXT, time_created INTEGER, data TEXT);
      CREATE TABLE session_message (id TEXT, session_id TEXT, type TEXT, data TEXT);
      CREATE TABLE session_part (message_id TEXT, ordinal INTEGER, type TEXT, data TEXT);
    `);
    db.prepare('INSERT INTO session_v2 VALUES (?, ?, ?)').run('v2', ts, '{}');
    db.prepare('INSERT INTO session_message VALUES (?, ?, ?, ?)').run('m', 'v2', 'assistant',
      JSON.stringify({ time: { created: ts }, model: { id: 'gpt-5.2', providerID: 'openai' } }));
    db.prepare('INSERT INTO session_part VALUES (?, ?, ?, ?)').run('m', 1, 'step-finish',
      JSON.stringify({ tokens: { input: 20, output: 7, reasoning: 3 } }));
  } finally { db.close(); }
  assert.deepEqual((await ingest(root)).dataset.agentRequests.map(request => [request.output, request.modelId]), [[10, 'gpt-5.2']]);
  await fs.writeFile(path + '-journal', Buffer.from([1]));
  const { dataset, terminalLedger } = await ingest(root);
  assert.equal(dataset.agentRequests.length, 0);
  assert.equal(terminalLedger[0]?.failureCode, 'SQLITE_HOT_JOURNAL');
});

test('Gemini folds mirrored JSON, patches, checkpoints, inclusive rewind, and a truncated tail', async ctx => {
  const root = await fixture(ctx);
  const base = '.gemini/tmp/project/chats/session-example';
  const meta = { sessionId: 'gem', startTime: t, projectHash: 'private' };
  const prompt = { id: 'u1', timestamp: t, type: 'user', content: secret };
  const assistant = (id: string, output: number) => ({
    id, timestamp: t, type: 'gemini', model: 'gemini-3.1-pro',
    tokens: { input: 100, output, cached: 70, thoughts: 5 },
  });
  const old = assistant('a3', 300);
  await write(root, base + '.json', JSON.stringify({ ...meta, messages: [prompt, assistant('a1', 9), old] }));
  await write(root, base + '.jsonl', jsonl([
    meta, prompt, assistant('a1', 13), old, assistant('a2', 200),
    { $set: { messages: [prompt, assistant('a1', 20), old, assistant('a2', 200)] } },
    { $patch: { removeIds: ['a3'] } },
    { $rewindTo: 'a2' },
  ]) + '{"id":"truncated"');
  await write(root, '.gemini/tmp/project/chats/gem/child.jsonl', jsonl([
    { sessionId: 'child', startTime: t, kind: 'subagent' }, prompt, assistant('child-answer', 2),
  ]));
  const { dataset, terminalLedger } = await ingest(root);
  assert.equal(dataset.humanPrompts.length, 1);
  assert.deepEqual(dataset.agentRequests.map(request => [request.inputUncached, request.output, request.reasoning]).sort((a, b) => a[1]! - b[1]!),
    [[30, 7, 5], [30, 25, 5]]);
  assert.equal(dataset.sessions.find(s => s.isSubagent)?.parentSessionId, dataset.sessions.find(s => !s.isSubagent)?.sessionId);
  assert.equal(dataset.summaries[0]?.linesSkipped, 1);
  assert.equal(terminalLedger[0]?.status, 'partial');
});

test('Cursor excludes simulated bubbles and reports absent tokens with observed activity', async ctx => {
  const root = await fixture(ctx);
  const folder = join(root, 'Cursor', 'User', 'globalStorage');
  await fs.mkdir(folder, { recursive: true });
  const db = new DatabaseSync(join(folder, 'state.vscdb'));
  try {
    db.exec('CREATE TABLE cursorDiskKV (key TEXT PRIMARY KEY, value BLOB); CREATE TABLE ItemTable (key TEXT, value TEXT)');
    const put = db.prepare('INSERT INTO cursorDiskKV VALUES (?, ?)');
    put.run('composerData:c1', Buffer.from(JSON.stringify({ composerId: 'c1', createdAt: ts,
      fullConversationHeadersOnly: [{ bubbleId: 'b1', type: 1 }, { bubbleId: 'b2', type: 1 }] })));
    put.run('bubbleId:c1:b1', JSON.stringify({ type: 1, createdAt: t, text: secret }));
    put.run('bubbleId:c1:b2', JSON.stringify({ type: 1, createdAt: t, isSimulatedMsg: true }));
    put.run('bubbleId:c1:b3', JSON.stringify({ type: 2, createdAt: ts + 100 }));
    db.prepare('INSERT INTO ItemTable VALUES (?, ?)').run('account.accessToken', 'SECRET_TOKEN_XYZ');
  } finally { db.close(); }
  const { dataset, plan } = await ingest(root);
  assert.equal(plan.candidates[0]?.hasCredentialRiskWarning, true);
  assert.equal(dataset.humanPrompts.length, 1);
  assert.equal(dataset.agentRequests.length, 0);
  assert.equal(dataset.sessions[0]?.endTsMs, ts + 100);
  assert.equal(dataset.summaries[0]?.capabilities.tokenBreakdown, 'absent');
  assert.equal(dataset.summaries[0]?.capabilities.agentRequestTimestamps, 'absent');
});

test('Cline, Roo, Pi, and explicit Aider analytics/history expose only normalized metadata', async ctx => {
  const root = await fixture(ctx);
  const request = (say: string, text: string, offset: number) => ({ type: 'say', say, ts: ts + offset, text });
  await write(root, 'Code/User/globalStorage/saoudrizwan.claude-dev/tasks/task-1/ui_messages.json', JSON.stringify([
    request('task', secret, 0), request('api_req_started', '{}', 1),
    request('api_req_finished', '{"tokensIn":8,"tokensOut":4,"cacheReads":6}', 2),
  ]));
  await write(root, 'Code/User/globalStorage/rooveterinaryinc.roo-cline/tasks/task-2/ui_messages.json', JSON.stringify([
    request('task', secret, 0), request('api_req_started', '{"tokensIn":3,"tokensOut":2,"cacheWrites":5}', 1),
    request('api_req_finished', '{}', 2),
  ]));
  await write(root, '.pi/agent/sessions/root/tree.jsonl', jsonl([
    { type: 'session', id: 'pi-s', timestamp: t, cwd: '/fixture/pi', version: 3 },
    { type: 'message', id: 'n1', timestamp: t, message: { role: 'user', content: secret } },
    { type: 'message', id: 'n2', parentId: 'n1', timestamp: t,
      message: { role: 'assistant', provider: 'anthropic', model: 'claude-sonnet-4-6',
        usage: { input: 15, output: 5, cacheRead: 6, cacheWrite: 3 },
        content: [{ type: 'toolCall', id: 'tool', name: 'read', arguments: { content: secret } }] } },
    { type: 'message', id: 'n3', parentId: 'n2', timestamp: t,
      message: { role: 'toolResult', toolCallId: 'tool', isError: false } },
    { type: 'compaction', id: 'n4', parentId: 'n1', timestamp: t, summary: secret },
  ]));
  await write(root, 'repo/.aider.chat.history.md', '# aider chat started at 2026-01-01 00:00:00\n' + secret);
  const analyticsLog = await write(root, 'analytics-import.log', jsonl([
    { event: 'startup', user_id: secret, time: ts / 1000 },
    { event: 'message_send', time: ts / 1000, properties: { main_model: 'gpt-5.2', prompt_tokens: 80, completion_tokens: 9 } },
  ]));
  const { dataset, plan } = await ingest(root, { analyticsLog, timezone: 'Asia/Tashkent' });
  assert.deepEqual([...new Set(plan.candidates.map(candidate => candidate.harness))], ['cline', 'roo-code', 'pi-agent', 'aider']);
  assert.equal(dataset.humanPrompts.length, 3);
  const usage = Object.fromEntries(dataset.agentRequests.map(request => [request.harness, [
    request.inputUncached, request.output, request.cacheRead, request.cacheWrite5m,
  ]]));
  assert.deepEqual(usage, { cline: [8, 4, 6, 0], 'roo-code': [3, 2, 0, 5], 'pi-agent': [15, 5, 6, 3], aider: [80, 9, 0, 0] });
  assert.equal(dataset.toolCalls[0]?.isError, false);
  assert.equal(dataset.compactions.length, 1);
  assert.ok(dataset.sessions.some(session => session.harness === 'aider' && session.startTsMs === Date.parse('2025-12-31T19:00:00Z')));
});

test('metadata discovery, consent and streaming reject links and preserve exact byte and line totals', async ctx => {
  const root = await fixture(ctx);
  const outside = await fixture(ctx);
  const data = Buffer.concat([
    Buffer.from('\uFEFF{"first":true}\r\n'),
    Buffer.from([0xff, 0x0a]),
    Buffer.from('!\n'),
    Buffer.alloc(1536 * 1024, 0x61),
    Buffer.from('\n{"last":true}\n{"truncated":'),
  ]);
  const file = await write(root, '.claude/projects/p/valid.jsonl', data);
  const outsideFile = await write(outside, 'secret.jsonl', jsonl([{ secret }]));
  // Windows directory junctions require no developer-mode symlink privilege.
  const escape = join(root, '.claude', 'projects', 'escape');
  await fs.symlink(outside, escape, 'junction');
  const records: unknown[] = [];
  assert.deepEqual(await streamJsonlRecords(file, { root, onRecord: row => records.push(row) }),
    { bytesRead: data.length, linesSeen: 6, linesSkipped: 4 });
  assert.deepEqual(records, [{ first: true }, { last: true }]);
  await assert.rejects(streamJsonlRecords(join(escape, 'secret.jsonl'), { root, onRecord: () => assert.fail() }), { code: 'UNSAFE_PATH' });
  await assert.rejects(streamJsonlRecords(outsideFile, { root, onRecord: () => assert.fail() }), { code: 'UNSAFE_PATH' });
  const { plan, locations } = await discoverRecorders({ customInputDir: root, homeDir: root, env: {}, year, timezone });
  assert.equal(plan.candidates[0]?.fileCount, 1);
  assert.equal(plan.candidates[0]?.totalBytes, data.length);
  assert.ok(!JSON.stringify(plan).includes('sourceFiles'));
  await write(root, '.claude/projects/p/added-after-consent.jsonl', jsonl([{ type: 'user', timestamp: t, message: { content: secret } }]));
  const skipped = await ingestApprovedCandidates({ locations, approvedCandidateIds: [], year, timezone });
  assert.equal(skipped.terminalLedger[0]?.bytesRead, 0);
  assert.equal(skipped.dataset.summaries.length, 0);
  const approved = await ingestApprovedCandidates({ locations, approvedCandidateIds: locations.map(l => l.candidateId), year, timezone });
  assert.equal(approved.terminalLedger[0]?.bytesRead, data.length);
  assert.equal(approved.dataset.humanPrompts.length, 0);
  assert.equal(hmacProjectId('C:\\fixture\\repo\\', Buffer.alloc(32)), hmacProjectId('c:/fixture/repo', Buffer.alloc(32)));
  assert.notEqual(hmacProjectId('c:/fixture/repo', Buffer.alloc(32)), hmacProjectId('c:/fixture/repo', Buffer.alloc(32, 1)));
});

test('the selected local calendar includes the opening instant and excludes the closing instant', async ctx => {
  const root = await fixture(ctx);
  const dates = ['2025-12-31T18:59:59.999Z', '2025-12-31T19:00:00.000Z',
    '2026-12-31T18:59:59.999Z', '2026-12-31T19:00:00.000Z'];
  await write(root, '.claude/projects/project/year.jsonl', jsonl(dates.map((timestamp, index) => ({
    timestamp, type: 'user', uuid: String(index), message: { content: secret },
  }))));
  const { dataset } = await ingest(root, { timezone: 'Asia/Tashkent' });
  assert.deepEqual(dataset.humanPrompts.map(prompt => prompt.tsMs), dates.slice(1, 3).map(Date.parse));
  assert.equal(dataset.sessions[0]?.startTsMs, Date.parse(dates[1]!));
  assert.equal(dataset.sessions[0]?.endTsMs, Date.parse(dates[2]!));
});

test('default discovery respects isolated overrides and detects both 30-day retention cliffs', async ctx => {
  const root = await fixture(ctx);
  const now = Date.now();
  const recent = new Date(now).toISOString();
  const cutoff = new Date(now - 30 * 86_400_000).toISOString();
  const claude = join(root, 'custom-claude');
  const gemini = join(root, 'custom-gemini');
  const pi = join(root, 'custom-pi');
  await write(claude, 'projects/project/main.jsonl', jsonl([
    { timestamp: cutoff, type: 'user', message: { content: secret } },
    { timestamp: recent, type: 'user', message: { content: secret } },
  ]));
  await write(gemini, '.gemini/tmp/project/chats/session-main.jsonl', jsonl([
    { sessionId: 'gemini', startTime: cutoff, lastUpdated: recent },
  ]));
  await write(pi, 'project/pi.jsonl', jsonl([
    { type: 'session', id: 'pi', timestamp: recent },
  ]));
  const options = { year: new Date(now).getUTCFullYear(), timezone, homeDir: root,
    env: { CLAUDE_CONFIG_DIR: claude, GEMINI_CLI_HOME: gemini, PI_CODING_AGENT_SESSION_DIR: pi } };
  const { locations } = await discoverRecorders(options);
  assert.deepEqual(locations.map(location => location.harness), ['claude-code', 'gemini-cli', 'pi-agent']);
  const { dataset } = await ingestApprovedCandidates({ ...options, locations, approvedCandidateIds: locations.map(l => l.candidateId) });
  assert.deepEqual(dataset.summaries.filter(summary => summary.likelyRetentionTruncated).map(summary => summary.harness),
    ['claude-code', 'gemini-cli']);
  assert.equal(dataset.sessions.filter(session => session.harness === 'pi-agent').length, 1);
});

test('P0 fixes: parent stagingDir, OpenCode zero-init parent, Cursor tokenCount/workspaceStorage, Codex errors & first token_count', async ctx => {
  const root = await fixture(ctx);
  // 1. OpenCode zero-initialized parent message must not discard positive step-finish parts
  const ocDir = join(root, 'opencode');
  await fs.mkdir(ocDir, { recursive: true });
  const ocDb = new DatabaseSync(join(ocDir, 'opencode.db'));
  try {
    ocDb.exec(`
      CREATE TABLE session (id TEXT, directory TEXT, time_created INTEGER);
      CREATE TABLE message (id TEXT, session_id TEXT, time_created INTEGER, data TEXT);
      CREATE TABLE part (id TEXT, message_id TEXT, session_id TEXT, data TEXT);
    `);
    ocDb.prepare('INSERT INTO session VALUES (?, ?, ?)').run('s-zero', '/repo/a', ts);
    ocDb.prepare('INSERT INTO message VALUES (?, ?, ?, ?)').run('m-zero', 's-zero', ts, JSON.stringify({
      role: 'assistant', providerID: 'Anthropic', modelID: 'claude-opus-4-6[1m]',
      tokens: { input: 0, output: 0, reasoning: 0, cache: { read: 0, write: 0 } },
    }));
    ocDb.prepare('INSERT INTO part VALUES (?, ?, ?, ?)').run('p-1', 'm-zero', 's-zero', JSON.stringify({
      type: 'step-finish', tokens: { input: 120, output: 45, reasoning: 5, cache: { read: 80, write: 10 } },
    }));
  } finally { ocDb.close(); }

  // 2. Cursor tokenCount, timingInfo fallback, composer createdAt fallback, and workspaceStorage exclusion
  const cursorGlobal = join(root, 'Cursor', 'User', 'globalStorage');
  const cursorWorkspace = join(root, 'Cursor', 'User', 'workspaceStorage', 'abc123hash');
  await fs.mkdir(cursorGlobal, { recursive: true });
  await fs.mkdir(cursorWorkspace, { recursive: true });
  const cDb = new DatabaseSync(join(cursorGlobal, 'state.vscdb'));
  try {
    cDb.exec('CREATE TABLE cursorDiskKV (key TEXT PRIMARY KEY, value BLOB);');
    const put = cDb.prepare('INSERT INTO cursorDiskKV VALUES (?, ?)');
    put.run('composerData:c2', JSON.stringify({ composerId: 'c2', createdAt: ts, modelConfig: { modelName: 'openrouter/anthropic/claude-sonnet-4-6' } }));
    put.run('bubbleId:c2:u1', JSON.stringify({ type: 1, timingInfo: { clientRpcSendTime: ts + 500 } }));
    put.run('bubbleId:c2:a1', JSON.stringify({ type: 2, tokenCount: { inputTokens: 60, outputTokens: 15 } }));
  } finally { cDb.close(); }
  const wsDb = new DatabaseSync(join(cursorWorkspace, 'state.vscdb'));
  try {
    wsDb.exec('CREATE TABLE cursorDiskKV (key TEXT PRIMARY KEY, value BLOB);');
    wsDb.prepare('INSERT INTO cursorDiskKV VALUES (?, ?)').run('composerData:ws', JSON.stringify({ composerId: 'ws', createdAt: ts }));
  } finally { wsDb.close(); }

  // 3. Codex first token_count without last_token_usage + stringified JSON/text tool errors
  await write(root, '.codex/sessions/2026/03/01/rollout-first.jsonl', jsonl([
    { type: 'session_meta', timestamp: '2026-03-01 00:00:00Z', payload: { id: 'cx1', model_provider: 'OpenAI', model: 'gpt-5.3-codex-spark' } },
    { type: 'event_msg', timestamp: ts / 1000, payload: { type: 'token_count', info: { total_token_usage: { input_tokens: 90, cached_input_tokens: 30, output_tokens: 12 } } } },
    { type: 'response_item', timestamp: t, payload: { type: 'function_call', call_id: 'call-1', name: 'shell_command' } },
    { type: 'response_item', timestamp: t, payload: { type: 'function_call_output', call_id: 'call-1', output: JSON.stringify({ output: secret, metadata: { exit_code: 1 } }) } },
    { type: 'response_item', timestamp: t, payload: { type: 'function_call', call_id: 'call-2', name: 'shell_command' } },
    { type: 'response_item', timestamp: t, payload: { type: 'function_call_output', call_id: 'call-2', output: 'Exit code: 1\nfailed' } },
    { type: 'response_item', timestamp: t, payload: { type: 'function_call', call_id: 'call-3', name: 'shell_command' } },
    { type: 'response_item', timestamp: t, payload: { type: 'function_call_output', call_id: 'call-3', output: JSON.stringify({ exit_code: 0 }) } },
  ]));

  // 4. Parent-owned stagingDir stays alive while inner sqlite staging dirs are cleaned up
  const parentStaging = await fixture(ctx);
  const { plan, locations } = await discoverRecorders({ year, timezone, customInputDir: root, homeDir: root, env: {} });
  const cursorCandidate = plan.candidates.find(c => c.harness === 'cursor-ide');
  assert.equal(cursorCandidate?.fileCount, 1); // workspaceStorage DB was skipped
  assert.equal(cursorCandidate?.hasCredentialRiskWarning, true);
  const { dataset } = await ingestApprovedCandidates({
    locations, approvedCandidateIds: plan.candidates.map(c => c.candidateId),
    year, timezone, stagingDir: parentStaging,
  });
  assert.equal((await fs.readdir(parentStaging)).length, 0);
  const ocReq = dataset.agentRequests.find(r => r.harness === 'opencode');
  assert.equal(ocReq?.inputUncached, 120);
  assert.equal(ocReq?.output, 50);
  assert.equal(ocReq?.modelId, 'claude-opus-4-6-1m');
  assert.equal(ocReq?.provider, 'anthropic');
  const cursorReq = dataset.agentRequests.find(r => r.harness === 'cursor-ide');
  assert.equal(cursorReq?.inputUncached, 60);
  assert.equal(cursorReq?.output, 15);
  assert.equal(cursorReq?.tsMs, ts);
  assert.equal(cursorReq?.modelId, 'claude-sonnet-4-6');
  const codexReq = dataset.agentRequests.find(r => r.harness === 'codex-cli');
  assert.equal(codexReq?.inputUncached, 60);
  assert.equal(codexReq?.cacheRead, 30);
  assert.equal(codexReq?.output, 12);
  assert.equal(codexReq?.modelId, 'gpt-5.3-codex-spark');
  assert.equal(codexReq?.provider, 'openai');
  const codexTools = dataset.toolCalls.filter(call => call.harness === 'codex-cli');
  assert.deepEqual(codexTools.map(call => call.isError), [true, true, false]);
});

test('P0 fixes: safePath allows ancestor junction above root, 8 MiB lines, callback errors, timestamps, models and tools', async ctx => {
  const realBase = await fixture(ctx);
  const targetDir = join(realBase, 'real-root');
  await fs.mkdir(targetDir, { recursive: true });
  const bigLine = JSON.stringify({ pad: 'x'.repeat(2 * 1024 * 1024) });
  const file = await write(targetDir, 'sub/large.jsonl', bigLine + '\n');
  // Create a junction ABOVE root (simulating /tmp -> /private/tmp or /home -> /var/home)
  const linkBase = await fixture(ctx);
  const ancestorLink = join(linkBase, 'alias-root');
  await fs.symlink(targetDir, ancestorLink, 'junction');
  const resolved = await safePath(join(ancestorLink, 'sub', 'large.jsonl'), ancestorLink);
  assert.equal(resolved.path, file);

  // Valid > 1 MiB line succeeds under 8 MiB MAX_LINE_BYTES
  assert.equal(MAX_LINE_BYTES, 8 * 1024 * 1024);
  const seen: unknown[] = [];
  const stats = await streamJsonlRecords(file, { root: targetDir, onRecord: r => seen.push(r) });
  assert.equal(stats.linesSkipped, 0);
  assert.equal(seen.length, 1);

  // Callback exceptions are NOT swallowed as READ_FAILED
  await assert.rejects(
    streamJsonlRecords(file, { root: targetDir, onRecord: () => { throw new TypeError('CALLBACK_BOOM'); } }),
    (err: unknown) => err instanceof TypeError && err.message === 'CALLBACK_BOOM',
  );

  // Timestamp Unix seconds & space-separated ISO
  assert.equal(timestamp(1772323200), Date.parse('2026-03-01T00:00:00Z'));
  assert.equal(timestamp('2026-03-15 10:00:00Z'), Date.parse('2026-03-15T10:00:00Z'));

  // Expanded tool-map families
  assert.equal(mapToolName('NotebookEdit').toolFamily, 'modify');
  assert.equal(mapToolName('patch').toolFamily, 'modify');
  assert.equal(mapToolName('LS').toolFamily, 'investigate');
  assert.equal(mapToolName('ls').toolFamily, 'investigate');
  assert.equal(mapToolName('find').toolFamily, 'investigate');
  assert.equal(mapToolName('search_file_content').toolFamily, 'investigate');
  assert.equal(mapToolName('EnterPlanMode').toolFamily, 'plan');
  assert.equal(mapToolName('ExitPlanMode').toolFamily, 'plan');

  // Expanded public model recognition & gpt-oss-120b -> together
  const modelsRoot = await fixture(ctx);
  const modelList = [
    'claude-3-5-sonnet-20241022', 'claude-3-7-sonnet-20250219', 'claude-opus-4-6-1m',
    'us.anthropic.claude-sonnet-4-5-20250929-v1:0', 'claude-sonnet-4-5@20250929',
    'gpt-5.1-codex-max', 'o3-mini-high', 'deepseek-v3.2-speciale', 'gpt-oss-120b',
  ];
  await write(modelsRoot, '.claude/projects/p/models.jsonl', jsonl(modelList.map((model, idx) => ({
    sessionId: 'm-sess', timestamp: t, type: 'assistant', requestId: `r-${idx}`,
    message: { id: `m-${idx}`, model, usage: { input_tokens: 10, output_tokens: 5 } },
  }))));
  const { dataset } = await ingest(modelsRoot);
  assert.equal(dataset.agentRequests.length, modelList.length);
  assert.ok(dataset.agentRequests.every(r => r.modelId !== 'unknown'));
  assert.equal(dataset.agentRequests.find(r => r.modelId === 'gpt-oss-120b')?.provider, 'together');
});

test('default discovery finds sibling Claude Code and Codex profiles (CLAUDE_CONFIG_DIR / CODEX_HOME wrappers)', async ctx => {
  const root = await fixture(ctx);
  const row = (session: string) => jsonl([
    { timestamp: t, type: 'user', sessionId: session, uuid: `${session}-u`, message: { content: secret } },
    { timestamp: t, type: 'assistant', sessionId: session, uuid: `${session}-a`,
      message: { id: `${session}-m`, model: 'claude-opus-4-6', stop_reason: 'end_turn', content: [], usage: { input_tokens: 10, output_tokens: 700 } } },
  ]);
  await write(root, '.claude/projects/project/default.jsonl', row('default'));
  await write(root, '.claude_second/projects/project/second.jsonl', row('second'));
  await write(root, '.claude-work/projects/project/work.jsonl', row('work'));
  await write(root, 'custom/projects/project/env.jsonl', row('env'));
  await write(root, '.claude.json', '{}');
  await write(root, '.claude.bak/projects/project/stale.jsonl', row('stale'));
  await write(root, '.claudette/projects/project/other.jsonl', row('other'));
  await write(root, '.codex-work/sessions/2026/03/01/rollout-2026-03-01T00-00-00-x.jsonl', '\n');
  const options = { year, timezone, homeDir: root, env: { CLAUDE_CONFIG_DIR: join(root, 'custom'), CODEX_HOME: join(root, '.codex-work') } };
  const { locations } = await discoverRecorders(options);
  const claude = locations.filter(location => location.harness === 'claude-code');
  assert.equal(claude.length, 4, 'env dir, .claude, .claude_second and .claude-work; not .claude.bak or .claudette');
  assert.equal(locations.filter(location => location.harness === 'codex-cli').length, 1, 'CODEX_HOME and the sibling scan reach .codex-work once');
  const { dataset } = await ingestApprovedCandidates({ ...options, locations: claude, approvedCandidateIds: claude.map(l => l.candidateId) });
  assert.equal(dataset.sessions.length, 4);
  assert.ok(!JSON.stringify(dataset).includes(secret));
});
