import { basename, join } from 'node:path';
import { CONTENT_EXCLUDED_FLAGS, contentExcluded, DeferredContent, textParts } from './content.js';
import { count, defineAdapter, fileSession, hasCounts, obj, parseJson, pick, profileDirs, str, timestamp, tokens } from './shared.js';
import type { Row } from './shared.js';

const axes = ['input_tokens', 'cached_input_tokens', 'cache_write_input_tokens', 'output_tokens', 'reasoning_output_tokens'] as const;
const isUsage = (value: Row) => hasCounts(value, ['input_tokens', 'output_tokens']);
const values = (row: Row) => axes.map(axis => count(row[axis]));
const equals = (a: number[], b: number[]) => a.every((value, i) => value === b[i]);

/** Whether a tool call failed, read from its output: a success flag, an exit code, or an exit line. Undefined if unknown. */
export function codexToolFailed(output: unknown): boolean | undefined {
  const parsed = obj(parseJson(output));
  const meta = obj(parsed.metadata);
  const exitCode = typeof parsed.exit_code === 'number' ? parsed.exit_code
    : typeof meta.exit_code === 'number' ? meta.exit_code : undefined;
  if (typeof parsed.success === 'boolean') return !parsed.success;
  if (exitCode !== undefined && Number.isFinite(exitCode)) return exitCode !== 0;
  if (typeof output !== 'string') return undefined;
  const match = /(?:^|[\r\n])(?:Process exited with code|Exit code:?)\s*(-?\d+)\b/i.exec(output);
  return match ? Number(match[1]) !== 0 : undefined;
}

// Parse threads hand parse() a slimmed copy of each row: only the fields it reads below. Tool output is replaced by
// the outcome codexToolFailed() reads from it, and prose and tool arguments are kept only for word stats. Keep these
// lists in sync with parse(); test/ingest-parallel.test.ts checks that both paths produce the same dataset.
const ROW_KEYS = ['type', 'timestamp', 'payload', 'ordinal', 'id', 'origin_thread_id', ...CONTENT_EXCLUDED_FLAGS];
const PAYLOAD_KEYS = ['id', 'session_id', 'thread_id', 'cwd', 'model_provider', 'model', 'source', 'parent_thread_id',
  'parent_session_id', 'forked_from_id', 'forked_from', 'forked_from_ordinal_exclusive', 'ordinal', 'origin_thread_id',
  'source_thread_id', 'turn_id', 'timestamp', 'type', 'usage', 'response_id', 'info', 'fill_to_context_window', 'role',
  'trigger', 'name', 'call_id', ...CONTENT_EXCLUDED_FLAGS];
const CONTENT_PAYLOAD_KEYS = ['message', 'content', 'arguments', 'input', 'action'];

export function slimCodexRecord(record: unknown, content: boolean): unknown {
  if (record === null || typeof record !== 'object' || Array.isArray(record)) return record;
  const slim = pick(record as Row, ROW_KEYS);
  const payload = slim.payload;
  if (payload !== null && typeof payload === 'object' && !Array.isArray(payload)) {
    const source = payload as Row;
    const kept = pick(source, PAYLOAD_KEYS);
    if (content) pick(source, CONTENT_PAYLOAD_KEYS, kept);
    if (Object.hasOwn(source, 'output')) {
      const failed = codexToolFailed(source.output);
      if (failed !== undefined) kept.output = JSON.stringify({ success: !failed });
    }
    slim.payload = kept;
  }
  return slim;
}

interface UsageRow {
  ts: number; id?: string; turn?: string; model?: unknown; provider?: unknown; data: Row; scope?: string;
  cache?: boolean; reasoning?: boolean;
}

export const codexCliAdapter = defineAdapter({
  id: 'codex-cli', displayName: 'Codex CLI', tier: 1, defaultRetentionDays: null,
  roots: ({ env, homeDir }) => profileDirs(homeDir, '.codex', env.CODEX_HOME)
    .flatMap((home) => [join(home, 'sessions'), join(home, 'archived_sessions')]),
  matches(path) {
    return /^rollout[-_].*\.jsonl$/i.test(basename(path));
  },
  async parse(state, files) {
    for (const path of files) {
      let session = fileSession(path);
      let model: unknown;
      let provider: unknown;
      let cwd: string | undefined;
      let parent: string | undefined;
      let fork: string | undefined;
      let child = false;
      let cutoff: number | undefined;
      let turn: string | undefined;
      let baseline: number[] | undefined;
      const native: UsageRow[] = [];
      const legacy: UsageRow[] = [];
      const prompts = new Map<string, { ts: number; explicit: boolean; turn?: string }>();
      const text = state.ctx.content && new DeferredContent(() => state.ctx.content?.skip());
      const outcomes = new Map<string, boolean>();
      const calls = new Map<string, { ts: number; name: string }>();
      await state.jsonl(path, (row, ordinal) => {
        const p = obj(row.payload);
        const ts = timestamp(row.timestamp, p.timestamp);
        if (row.type === 'session_meta') {
          session = str(p.id, p.session_id, p.thread_id, session)!;
          cwd = str(p.cwd);
          provider = p.model_provider;
          model = p.model;
          const source = obj(p.source);
          const subagent = obj(source.subagent);
          const spawn = obj(subagent.thread_spawn);
          parent = str(spawn.parent_thread_id, p.parent_thread_id, p.parent_session_id);
          child = Boolean(source.subagent || parent);
          fork = str(p.forked_from_id, obj(p.forked_from).id);
          const boundary = p.forked_from_ordinal_exclusive ?? obj(p.forked_from).ordinal_exclusive;
          if (typeof boundary === 'number' && Number.isSafeInteger(boundary)) cutoff = boundary;
          state.session(session, ts, cwd, child, parent);
          return;
        }
        const at = typeof row.ordinal === 'number' ? row.ordinal : typeof p.ordinal === 'number' ? p.ordinal : ordinal - 1;
        const origin = str(p.origin_thread_id, p.source_thread_id, row.origin_thread_id);
        const owner = str(p.thread_id, p.session_id);
        const replay = Boolean(fork && ((cutoff !== undefined && at < cutoff) || origin === fork || owner === fork));
        if (row.type === 'turn_context') {
          model = p.model ?? model;
          turn = str(p.turn_id, p.id);
        }
        if (ts === undefined) return;
        if (!replay) state.session(session, ts, cwd, child, parent);
        const eventId = str(p.id, row.id) ?? JSON.stringify([ts, at]);
        if (row.type === 'token_usage_record' || (row.type === 'event_msg' && p.type === 'token_usage_record')) {
          const data = obj(p.usage);
          if (!replay && isUsage(data)) native.push({
            ts, data, id: str(p.response_id), turn: str(p.turn_id, turn), model: p.model ?? model, provider: p.model_provider ?? provider,
            scope: str(p.origin_thread_id, p.thread_id, session),
          });
          return;
        }
        if (row.type === 'event_msg' && p.type === 'token_count') {
          const info = obj(p.info);
          const total = obj(info.total_token_usage);
          const last = obj(info.last_token_usage);
          if (!isUsage(total) || p.fill_to_context_window || info.fill_to_context_window) return;
          const current = values(total);
          const previous = baseline;
          baseline = current;
          if (replay) return;
          if (previous && equals(previous, current)) return;
          const monotone = previous && current.every((value, i) => value >= previous[i]!);
          let delta: number[];
          if (monotone) delta = current.map((value, i) => value - previous[i]!);
          else if (isUsage(last)) delta = values(last);
          else if (!previous && current.some(Boolean)) delta = current;
          else return;
          if (delta.some(Boolean)) legacy.push({
            ts, id: str(p.response_id, info.response_id), turn: str(p.turn_id, turn), model,
            data: Object.fromEntries(axes.map((axis, i) => [axis, delta[i]])),
            cache: hasCounts(total, ['cached_input_tokens', 'cache_write_input_tokens']),
            reasoning: hasCounts(total, ['reasoning_output_tokens']),
          });
          return;
        }
        if (replay) return;
        if (!child && !p.is_automated && !p.is_meta &&
            ((row.type === 'event_msg' && p.type === 'user_message') ||
             (row.type === 'response_item' && p.type === 'message' && p.role === 'user'))) {
          const explicit = row.type === 'event_msg';
          // Legacy logs often emit both the response item and the user event for a single turn.
          const key = str(p.turn_id, turn) ?? eventId;
          if (!prompts.has(key) || explicit) {
            prompts.set(key, { ts, explicit, turn: str(p.turn_id, turn) });
            if (text) text.set(key, !contentExcluded(row, p) && (!fork || origin === session || owner === session || cutoff !== undefined)
              ? explicit ? (typeof p.message === 'string' ? p.message : undefined)
                : Array.isArray(p.content) ? textParts(p.content, 'input_text') : undefined
              : undefined);
          }
        }
        if (row.type === 'compacted' || (row.type === 'event_msg' && p.type === 'context_compacted')) {
          state.compact(session, ts, eventId, p.trigger);
        }
        if (row.type === 'event_msg' && (p.type === 'turn_aborted' || p.type === 'turn_interrupted')) state.interrupt(session, ts, eventId);
        if (row.type === 'response_item') {
          if (state.ctx.content && p.type === 'message' && p.role === 'assistant' && Array.isArray(p.content) &&
              !contentExcluded(row, p) && (!fork || origin === session || owner === session || cutoff !== undefined)) {
            state.content('agent', session, ts, eventId, textParts(p.content, 'output_text'));
          }
          if (['function_call', 'custom_tool_call', 'local_shell_call', 'web_search_call'].includes(String(p.type))) {
            if (state.ctx.content) state.identifiers([p.arguments, p.input, p.action]);
            const name = str(p.name, p.type === 'local_shell_call' ? 'shell_command' : p.type === 'web_search_call' ? 'web_search' : undefined);
            if (name) calls.set(str(p.call_id) ?? eventId, { ts, name });
          } else if (['function_call_output', 'custom_tool_call_output'].includes(String(p.type))) {
            const callId = str(p.call_id);
            if (callId) {
              const failed = codexToolFailed(p.output);
              if (failed !== undefined) outcomes.set(callId, failed);
            }
          }
        }
      });
      const hasSubmissionEvents = [...prompts.values()].some(prompt => prompt.explicit);
      for (const [key, prompt] of prompts) {
        if (prompt.explicit || !hasSubmissionEvents) {
          state.prompt(session, prompt.ts, key);
          if (text) state.content('user', session, prompt.ts, key, text.take(key));
        }
      }
      for (const [id, call] of calls) state.tool(session, call.ts, id, call.name, outcomes.get(id) ?? null);
      const nativeByTurn = new Map<string, UsageRow[]>();
      const uniqueNative = new Map<string, UsageRow>();
      for (const usage of native) {
        const key = JSON.stringify([usage.provider ?? null, usage.scope, usage.id ?? [usage.turn, usage.ts, values(usage.data)]]);
        const prior = uniqueNative.get(key);
        if (!prior || count(usage.data.output_tokens) > count(prior.data.output_tokens)) uniqueNative.set(key, usage);
      }
      const emit = (usage: UsageRow, key: string, quality: number) => {
        const [input = 0, cached = 0, written = 0, output = 0, reasoning = 0] = values(usage.data);
        const cacheRead = Math.min(input, cached);
        const cacheWrite = Math.min(input - cacheRead, written);
        state.request(session, usage.ts, key, tokens(input - cacheRead - cacheWrite, output, cacheRead, cacheWrite, 0,
          Math.min(reasoning, output)), {
          model: usage.model, provider: usage.provider ?? provider, quality, contextFill: quality === 2,
          cache: usage.cache ?? hasCounts(usage.data, ['cached_input_tokens', 'cache_write_input_tokens']),
          reasoning: usage.reasoning ?? hasCounts(usage.data, ['reasoning_output_tokens']),
        });
      };
      for (const [key, usage] of uniqueNative) {
        if (usage.turn) {
          const group = nativeByTurn.get(usage.turn) ?? [];
          group.push(usage);
          nativeByTurn.set(usage.turn, group);
        }
        emit(usage, key, 2);
      }
      const nativeIds = new Set([...uniqueNative.values()].map(usage => usage.id).filter(Boolean));
      const matchingLegacy = new Map<string, UsageRow[]>();
      for (const usage of legacy) {
        if (!usage.turn || (usage.id && nativeIds.has(usage.id))) continue;
        const group = matchingLegacy.get(usage.turn) ?? [];
        group.push(usage);
        matchingLegacy.set(usage.turn, group);
      }
      const coveredIds = new Set(legacy.map(usage => usage.id).filter(Boolean));
      const remaining = new Map(legacy.map(usage => [usage, values(usage.data)]));
      for (const [key, group] of nativeByTurn) {
        const matches = matchingLegacy.get(key) ?? [];
        for (const nativeUsage of group) {
          if (nativeUsage.id && coveredIds.has(nativeUsage.id)) continue;
          const amount = values(nativeUsage.data);
          const cover = matches.find(usage => equals(remaining.get(usage)!, amount)) ??
            (matches.length === 1 && remaining.get(matches[0]!)!.every((value, i) => value >= amount[i]!) ? matches[0] : undefined);
          if (cover) remaining.set(cover, remaining.get(cover)!.map((value, i) => value - amount[i]!));
        }
      }
      const nativeSignatures = new Set<string>();
      for (const usage of uniqueNative.values()) {
        nativeSignatures.add(JSON.stringify([usage.ts, values(usage.data)]));
      }
      for (const usage of legacy) {
        if (usage.id && nativeIds.has(usage.id)) continue;
        const delta = remaining.get(usage)!;
        if (!delta.some(Boolean)) continue;
        if (!usage.turn && nativeSignatures.has(JSON.stringify([usage.ts, delta]))) continue;
        emit({ ...usage, data: Object.fromEntries(axes.map((axis, i) => [axis, delta[i]])) },
          JSON.stringify([provider ?? null, session, usage.id ?? [usage.ts, delta]]), 1);
      }
    }
  },
});
