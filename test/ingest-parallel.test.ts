import assert from 'node:assert/strict';
import { promises as fs } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { test } from 'node:test';
import type { TestContext } from 'node:test';
import { ContentAnalyzer } from '../src/analytics/content/analyzer.js';
import { discoverRecorders } from '../src/ingest/discovery.js';
import { ingestApprovedCandidates } from '../src/ingest/pipeline.js';

// Parse threads slim each Claude Code and Codex record to the fields its adapter reads. These tests feed both paths
// the record shapes that slimming touches and require the same dataset and word stats from each.

const year = 2026;
const timezone = 'UTC';
const jsonl = (rows: unknown[]) => rows.map(row => JSON.stringify(row)).join('\n') + '\n';
const at = (i: number) => new Date(Date.UTC(2026, i % 12, 1 + (i % 27), (i * 5) % 24, i % 60)).toISOString();
const bulk = (i: number) => `output line ${i} "quoted" \\ ${'x'.repeat(2000)}`;

async function corpus(t: TestContext) {
  const root = await fs.mkdtemp(join(await fs.realpath(tmpdir()), 'coauthored-parallel-'));
  t.after(() => fs.rm(root, { recursive: true, force: true, maxRetries: 3 }));
  const write = async (path: string, text: string) => {
    await fs.mkdir(dirname(join(root, path)), { recursive: true });
    await fs.writeFile(join(root, path), text);
  };
  for (let i = 0; i < 6; i++) {
    const sessionId = `claude-${i}`;
    const base = { sessionId, cwd: `/work/project-${i % 3}`, version: '2.0' };
    const rows: unknown[] = [
      { type: 'queue-operation', timestamp: at(i), sessionId, operation: 'enqueue', content: bulk(i) },
      { ...base, type: 'user', uuid: `u${i}`, timestamp: at(i), message: { role: 'user', content: 'please refactor the zephyr parser' } },
      { ...base, type: 'user', uuid: `ui${i}`, timestamp: at(i + 1), message: { role: 'user', content: [
        { type: 'text', text: 'here is the screenshot of the quokka build' },
        { type: 'image', source: { type: 'base64', data: 'iVBOR' + 'A'.repeat(4000) } }] } },
      { ...base, type: 'assistant', uuid: `a${i}`, requestId: `req${i}`, timestamp: at(i + 2), message: {
        id: `msg${i}`, model: i % 2 ? 'claude-opus-4-5-20251101' : 'claude-sonnet-4-5', stop_reason: 'tool_use',
        usage: { input_tokens: 10 + i, output_tokens: 200, cache_read_input_tokens: 5000, cache_creation_input_tokens: 300,
          cache_creation: { ephemeral_5m_input_tokens: 100, ephemeral_1h_input_tokens: 200 } },
        content: [
          { type: 'thinking', thinking: `private reasoning ${bulk(i)}`, signature: 'sig' },
          { type: 'redacted_thinking', data: 'opaque' },
          { type: 'text', text: 'Great question. I will read the cobalt config first.' },
          { type: 'tool_use', id: `tool${i}`, name: i % 2 ? 'Bash' : 'Read',
            input: { file_path: `/srv/My Projects/lantern-${i}/app.ts`, command: 'npm test', content: bulk(i) } },
          { type: 'tool_use', id: `task${i}`, name: 'Task', input: { prompt: 'look around', description: 'scan' } },
        ] } },
      { ...base, type: 'user', uuid: `r${i}`, timestamp: at(i + 3), toolUseResult: { stdout: bulk(i), stderr: '' },
        message: { role: 'user', content: [
          { type: 'tool_result', tool_use_id: `tool${i}`, is_error: i % 3 === 0, content: bulk(i) },
          { type: 'tool_result', tool_use_id: `task${i}`, content: [{ type: 'text', text: bulk(i) }] }] } },
      { ...base, type: 'attachment', timestamp: at(i + 4), attachment: { type: 'file', content: bulk(i) } },
      { type: 'api-request-blob', timestamp: at(i + 5), sessionId, blob: bulk(i) },
      { ...base, type: 'system', subtype: 'compact_boundary', uuid: `c${i}`, timestamp: at(i + 6),
        compactMetadata: { trigger: i % 2 ? 'auto' : 'manual', preTokens: 1000 }, content: bulk(i) },
      { ...base, type: 'user', uuid: `m${i}`, timestamp: at(i + 7), isMeta: true, message: { content: 'Caveat: meta text' } },
      { ...base, type: 'assistant', uuid: `s${i}`, timestamp: at(i + 8), isSidechain: true, agentId: `side${i}`,
        message: { id: `side-msg${i}`, model: 'claude-haiku-4-5', usage: { input_tokens: 3, output_tokens: 4 },
          content: [{ type: 'text', text: 'Sidechain answer about the meadow.' }] } },
      { ...base, type: 'file-history-snapshot', messageId: `fh${i}`, snapshot: { files: bulk(i) } },
    ];
    await write(`.claude/projects/project-${i % 3}/${sessionId}.jsonl`, jsonl(rows) + '{"type": not json}\n');
  }
  await write('.claude/projects/project-0/claude-0/subagents/agent-child.jsonl', jsonl([
    { type: 'user', sessionId: 'claude-0', uuid: 'cu', timestamp: at(30), isSidechain: true, message: { content: 'child task' } },
    { type: 'assistant', sessionId: 'claude-0', uuid: 'ca', timestamp: at(30), isSidechain: true, message: {
      id: 'child-msg', model: 'claude-sonnet-4-5', usage: { input_tokens: 7, output_tokens: 8 },
      content: [{ type: 'tool_use', id: 'child-tool', name: 'Grep', input: { pattern: 'zephyr', path: '/srv/child' } }] } },
  ]));
  for (let i = 0; i < 4; i++) {
    const meta = (payload: object) => ({ timestamp: at(i), type: 'session_meta', payload });
    const item = (type: string, payload: object, n: number) => ({ timestamp: at(i + n), type, payload });
    await write(`.codex/sessions/2026/rollout-${i}.jsonl`, jsonl([
      meta({ id: `codex-${i}`, cwd: `/code/p${i}`, model_provider: 'openai', instructions: bulk(i),
        ...(i === 3 ? { source: { subagent: { thread_spawn: { parent_thread_id: 'codex-0' } } } } : {}) }),
      item('turn_context', { model: 'gpt-5.5', turn_id: `t${i}` }, 1),
      item('event_msg', { type: 'user_message', turn_id: `t${i}`, message: 'please fix the harbor deploy' }, 1),
      item('response_item', { type: 'message', role: 'user', content: [{ type: 'input_text', text: 'please fix the harbor deploy' }] }, 1),
      item('response_item', { type: 'reasoning', summary: [{ type: 'summary_text', text: bulk(i) }], encrypted_content: bulk(i) }, 2),
      item('response_item', { type: 'function_call', name: 'shell', call_id: `ok${i}`, arguments: JSON.stringify({ command: ['ls', '/srv/falcon'] }) }, 2),
      item('response_item', { type: 'function_call_output', call_id: `ok${i}`, output: JSON.stringify({ output: bulk(i), metadata: { exit_code: i % 2 } }) }, 3),
      item('response_item', { type: 'custom_tool_call', name: 'apply_patch', call_id: `patch${i}`, input: `*** Begin Patch ${bulk(i)}` }, 3),
      item('response_item', { type: 'custom_tool_call_output', call_id: `patch${i}`, output: `${bulk(i)}\nProcess exited with code ${i}` }, 4),
      item('response_item', { type: 'function_call', name: 'read', call_id: `flag${i}`, arguments: '{}' }, 4),
      item('response_item', { type: 'function_call_output', call_id: `flag${i}`, output: { success: i !== 1, content: bulk(i) } }, 4),
      item('response_item', { type: 'function_call', name: 'read', call_id: `unknown${i}`, arguments: '{}' }, 4),
      item('response_item', { type: 'function_call_output', call_id: `unknown${i}`, output: bulk(i) }, 4),
      item('event_msg', { type: 'item_completed', item: { type: 'agent_message', text: bulk(i) } }, 5),
      item('response_item', { type: 'message', role: 'assistant', content: [{ type: 'output_text', text: 'Fixed the willow build.' }] }, 5),
      item('event_msg', { type: 'token_count', info: { total_token_usage: { input_tokens: 900 + i, cached_input_tokens: 100,
        output_tokens: 50, reasoning_output_tokens: 10 }, last_token_usage: { input_tokens: 900, output_tokens: 50 } } }, 6),
      item('event_msg', { type: 'context_compacted', trigger: 'auto' }, 6),
      item('event_msg', { type: 'turn_aborted', reason: 'interrupted' }, 7),
    ]));
  }
  return root;
}

const stripIds = (value: unknown) => JSON.parse(JSON.stringify(value,
  (key, v) => /^(sessionId|parentSessionId|projectHmac|dedupeKey)$/.test(key) ? undefined : v));
const sortedRows = (rows: unknown[]) => rows.map(row => JSON.stringify(stripIds(row))).sort();

async function scan(root: string, parseThreads: number, content: boolean) {
  const { locations } = await discoverRecorders({ year, timezone, customInputDir: root, homeDir: root, env: {} });
  const analyzer = content ? new ContentAnalyzer({ timezone }) : undefined;
  const { dataset, terminalLedger } = await ingestApprovedCandidates({
    locations, approvedCandidateIds: locations.map(location => location.candidateId), year, timezone, parseThreads,
    ...(analyzer ? { content: analyzer } : {}),
  });
  return {
    sessions: sortedRows(dataset.sessions), humanPrompts: sortedRows(dataset.humanPrompts),
    agentRequests: sortedRows(dataset.agentRequests), toolCalls: sortedRows(dataset.toolCalls),
    compactions: sortedRows(dataset.compactions), interrupts: sortedRows(dataset.interrupts),
    lineage: dataset.sessions.map(session => [session.isSubagent, Boolean(session.parentSessionId), Boolean(session.projectHmac)]).sort(),
    summaries: stripIds(dataset.summaries), terminalLedger,
    ...(analyzer ? { content: stripIds(analyzer.finish()) } : {}),
  };
}

for (const content of [false, true]) {
  test(`parse threads give the same Claude Code and Codex dataset${content ? ' and word stats' : ''}`, async t => {
    const root = await corpus(t);
    const single = await scan(root, 0, content);
    const pooled = await scan(root, 2, content);
    assert.deepEqual(pooled, single);
    // The corpus exercises what the slimmers keep: tool errors from both adapters, compactions, interrupts and lineage.
    assert.ok(single.toolCalls.some(row => row.includes('"isError":true')));
    assert.ok(single.toolCalls.some(row => row.includes('"isError":false')));
    assert.equal(single.compactions.length, 10);
    assert.ok(single.lineage.some(([subagent, parent]) => subagent && parent));
    assert.ok(single.summaries.every((summary: { harness: string; linesSkipped: number }) => summary.harness !== 'claude-code' || summary.linesSkipped > 0));
  });
}
