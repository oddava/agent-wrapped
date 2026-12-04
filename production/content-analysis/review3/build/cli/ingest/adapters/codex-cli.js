import { basename, join } from 'node:path';
import { contentExcluded, DeferredContent, textParts } from './content.js';
import { count, defineAdapter, fileSession, hasCounts, obj, parseJson, str, timestamp, tokens } from './shared.js';
const axes = ['input_tokens', 'cached_input_tokens', 'cache_write_input_tokens', 'output_tokens', 'reasoning_output_tokens'];
const isUsage = (value) => hasCounts(value, ['input_tokens', 'output_tokens']);
const values = (row) => axes.map(axis => count(row[axis]));
const equals = (a, b) => a.every((value, i) => value === b[i]);
export const codexCliAdapter = defineAdapter({
    id: 'codex-cli', displayName: 'Codex CLI', tier: 1, defaultRetentionDays: null,
    roots: ({ env, homeDir }) => {
        const home = env.CODEX_HOME || join(homeDir, '.codex');
        return [join(home, 'sessions'), join(home, 'archived_sessions')];
    },
    matches(path) {
        return /^rollout[-_].*\.jsonl$/i.test(basename(path));
    },
    async parse(state, files) {
        for (const path of files) {
            let session = fileSession(path);
            let model;
            let provider;
            let cwd;
            let parent;
            let fork;
            let child = false;
            let cutoff;
            let turn;
            let baseline;
            const native = [];
            const legacy = [];
            const prompts = new Map();
            const text = state.ctx.content && new DeferredContent(() => state.ctx.content?.skip());
            const outcomes = new Map();
            const calls = new Map();
            await state.jsonl(path, (row, ordinal) => {
                const p = obj(row.payload);
                const ts = timestamp(row.timestamp, p.timestamp);
                if (row.type === 'session_meta') {
                    session = str(p.id, p.session_id, p.thread_id, session);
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
                    if (typeof boundary === 'number' && Number.isSafeInteger(boundary))
                        cutoff = boundary;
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
                if (ts === undefined)
                    return;
                if (!replay)
                    state.session(session, ts, cwd, child, parent);
                const eventId = str(p.id, row.id) ?? JSON.stringify([ts, at]);
                if (row.type === 'token_usage_record' || (row.type === 'event_msg' && p.type === 'token_usage_record')) {
                    const data = obj(p.usage);
                    if (!replay && isUsage(data))
                        native.push({
                            ts, data, id: str(p.response_id), turn: str(p.turn_id, turn), model: p.model ?? model, provider: p.model_provider ?? provider,
                            scope: str(p.origin_thread_id, p.thread_id, session),
                        });
                    return;
                }
                if (row.type === 'event_msg' && p.type === 'token_count') {
                    const info = obj(p.info);
                    const total = obj(info.total_token_usage);
                    const last = obj(info.last_token_usage);
                    if (!isUsage(total) || p.fill_to_context_window || info.fill_to_context_window)
                        return;
                    const current = values(total);
                    const previous = baseline;
                    baseline = current;
                    if (replay)
                        return;
                    if (previous && equals(previous, current))
                        return;
                    const monotone = previous && current.every((value, i) => value >= previous[i]);
                    let delta;
                    if (monotone)
                        delta = current.map((value, i) => value - previous[i]);
                    else if (isUsage(last))
                        delta = values(last);
                    else if (!previous && current.some(Boolean))
                        delta = current;
                    else
                        return;
                    if (delta.some(Boolean))
                        legacy.push({
                            ts, id: str(p.response_id, info.response_id), turn: str(p.turn_id, turn), model,
                            data: Object.fromEntries(axes.map((axis, i) => [axis, delta[i]])),
                            cache: hasCounts(total, ['cached_input_tokens', 'cache_write_input_tokens']),
                            reasoning: hasCounts(total, ['reasoning_output_tokens']),
                        });
                    return;
                }
                if (replay)
                    return;
                if (!child && !p.is_automated && !p.is_meta &&
                    ((row.type === 'event_msg' && p.type === 'user_message') ||
                        (row.type === 'response_item' && p.type === 'message' && p.role === 'user'))) {
                    const explicit = row.type === 'event_msg';
                    // Legacy logs often emit both the response item and the user event for a single turn.
                    const key = str(p.turn_id, turn) ?? eventId;
                    if (!prompts.has(key) || explicit) {
                        prompts.set(key, { ts, explicit, turn: str(p.turn_id, turn) });
                        if (text)
                            text.set(key, !contentExcluded(row, p) && (!fork || origin === session || owner === session || cutoff !== undefined)
                                ? explicit ? (typeof p.message === 'string' ? p.message : undefined)
                                    : Array.isArray(p.content) ? textParts(p.content, 'input_text') : undefined
                                : undefined);
                    }
                }
                if (row.type === 'compacted' || (row.type === 'event_msg' && p.type === 'context_compacted')) {
                    state.compact(session, ts, eventId, p.trigger);
                }
                if (row.type === 'event_msg' && (p.type === 'turn_aborted' || p.type === 'turn_interrupted'))
                    state.interrupt(session, ts, eventId);
                if (row.type === 'response_item') {
                    if (state.ctx.content && p.type === 'message' && p.role === 'assistant' && Array.isArray(p.content) &&
                        !contentExcluded(row, p) && (!fork || origin === session || owner === session || cutoff !== undefined)) {
                        state.content('agent', session, ts, eventId, textParts(p.content, 'output_text'));
                    }
                    if (['function_call', 'custom_tool_call', 'local_shell_call', 'web_search_call'].includes(String(p.type))) {
                        if (state.ctx.content)
                            state.identifiers([p.arguments, p.input, p.action]);
                        const name = str(p.name, p.type === 'local_shell_call' ? 'shell_command' : p.type === 'web_search_call' ? 'web_search' : undefined);
                        if (name)
                            calls.set(str(p.call_id) ?? eventId, { ts, name });
                    }
                    else if (['function_call_output', 'custom_tool_call_output'].includes(String(p.type))) {
                        const callId = str(p.call_id);
                        if (callId) {
                            const parsed = obj(parseJson(p.output));
                            const meta = obj(parsed.metadata);
                            const exitCode = typeof parsed.exit_code === 'number' ? parsed.exit_code
                                : typeof meta.exit_code === 'number' ? meta.exit_code : undefined;
                            if (typeof parsed.success === 'boolean') {
                                outcomes.set(callId, !parsed.success);
                            }
                            else if (exitCode !== undefined && Number.isFinite(exitCode)) {
                                outcomes.set(callId, exitCode !== 0);
                            }
                            else if (typeof p.output === 'string') {
                                const match = /(?:^|[\r\n])(?:Process exited with code|Exit code:?)\s*(-?\d+)\b/i.exec(p.output);
                                if (match)
                                    outcomes.set(callId, Number(match[1]) !== 0);
                            }
                        }
                    }
                }
            });
            const hasSubmissionEvents = [...prompts.values()].some(prompt => prompt.explicit);
            for (const [key, prompt] of prompts) {
                if (prompt.explicit || !hasSubmissionEvents) {
                    state.prompt(session, prompt.ts, key);
                    if (text)
                        state.content('user', session, prompt.ts, key, text.take(key));
                }
            }
            for (const [id, call] of calls)
                state.tool(session, call.ts, id, call.name, outcomes.get(id) ?? null);
            const nativeByTurn = new Map();
            const uniqueNative = new Map();
            for (const usage of native) {
                const key = JSON.stringify([usage.provider ?? null, usage.scope, usage.id ?? [usage.turn, usage.ts, values(usage.data)]]);
                const prior = uniqueNative.get(key);
                if (!prior || count(usage.data.output_tokens) > count(prior.data.output_tokens))
                    uniqueNative.set(key, usage);
            }
            const emit = (usage, key, quality) => {
                const [input = 0, cached = 0, written = 0, output = 0, reasoning = 0] = values(usage.data);
                const cacheRead = Math.min(input, cached);
                const cacheWrite = Math.min(input - cacheRead, written);
                state.request(session, usage.ts, key, tokens(input - cacheRead - cacheWrite, output, cacheRead, cacheWrite, 0, Math.min(reasoning, output)), {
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
            const matchingLegacy = new Map();
            for (const usage of legacy) {
                if (!usage.turn || (usage.id && nativeIds.has(usage.id)))
                    continue;
                const group = matchingLegacy.get(usage.turn) ?? [];
                group.push(usage);
                matchingLegacy.set(usage.turn, group);
            }
            const coveredIds = new Set(legacy.map(usage => usage.id).filter(Boolean));
            const remaining = new Map(legacy.map(usage => [usage, values(usage.data)]));
            for (const [key, group] of nativeByTurn) {
                const matches = matchingLegacy.get(key) ?? [];
                for (const nativeUsage of group) {
                    if (nativeUsage.id && coveredIds.has(nativeUsage.id))
                        continue;
                    const amount = values(nativeUsage.data);
                    const cover = matches.find(usage => equals(remaining.get(usage), amount)) ??
                        (matches.length === 1 && remaining.get(matches[0]).every((value, i) => value >= amount[i]) ? matches[0] : undefined);
                    if (cover)
                        remaining.set(cover, remaining.get(cover).map((value, i) => value - amount[i]));
                }
            }
            const nativeSignatures = new Set();
            for (const usage of uniqueNative.values()) {
                nativeSignatures.add(JSON.stringify([usage.ts, values(usage.data)]));
            }
            for (const usage of legacy) {
                if (usage.id && nativeIds.has(usage.id))
                    continue;
                const delta = remaining.get(usage);
                if (!delta.some(Boolean))
                    continue;
                if (!usage.turn && nativeSignatures.has(JSON.stringify([usage.ts, delta])))
                    continue;
                emit({ ...usage, data: Object.fromEntries(axes.map((axis, i) => [axis, delta[i]])) }, JSON.stringify([provider ?? null, session, usage.id ?? [usage.ts, delta]]), 1);
            }
        }
    },
});
