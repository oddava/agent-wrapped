import { basename, join, resolve } from 'node:path';
import { contentExcluded, textParts } from './content.js';
import { arr, count, defineAdapter, fileSession, hasCounts, obj, segments, str, timestamp, tokens } from './shared.js';
export const piAgentAdapter = defineAdapter({
    id: 'pi-agent', displayName: 'Pi', tier: 2, defaultRetentionDays: null,
    roots: ({ env, homeDir }) => [env.PI_CODING_AGENT_SESSION_DIR || join(homeDir, '.pi', 'agent', 'sessions')],
    matches(path) {
        const parts = segments(path);
        const sessions = parts.lastIndexOf('sessions');
        const layout = sessions >= 0 && (parts[sessions - 1] === 'agent' ||
            parts.slice(0, sessions).some(part => ['.pi', 'pi', 'pi-agent'].includes(part)));
        return layout && /\.jsonl$/i.test(path) && !/^rollout[-_]/i.test(basename(path));
    },
    configuredMatch: (path, root, { env }) => Boolean(env.PI_CODING_AGENT_SESSION_DIR) &&
        resolve(root) === resolve(env.PI_CODING_AGENT_SESSION_DIR) && /\.jsonl$/i.test(path),
    async parse(state, files) {
        const usedEntries = new Set();
        for (const path of files) {
            let session = fileSession(path);
            let cwd;
            let recognized = false;
            let child = false;
            const calls = new Map();
            const outcomes = new Map();
            await state.jsonl(path, (row, ordinal) => {
                if (row.type === 'session') {
                    session = str(row.id, row.sessionId, session);
                    cwd = str(row.cwd);
                    recognized = true;
                    if (state.ctx.content)
                        child = Boolean(row.parentSessionId || row.isSubagent || segments(path).includes('subagents'));
                    state.session(session, timestamp(row.timestamp), cwd);
                    return;
                }
                if (!recognized)
                    return;
                const message = obj(row.message);
                const ts = timestamp(message.timestamp, row.timestamp);
                if (ts === undefined)
                    return;
                const identity = typeof row.id === 'string' ? JSON.stringify([row.id, str(row.parentId) ?? null, ts]) : JSON.stringify([session, ordinal]);
                if (usedEntries.has(identity))
                    return;
                usedEntries.add(identity);
                state.session(session, ts, cwd);
                if (row.type === 'compaction')
                    state.compact(session, ts, identity, 'unknown');
                if (row.type !== 'message')
                    return;
                if (message.role === 'user' && !message.isSynthetic) {
                    state.prompt(session, ts, identity);
                    if (state.ctx.content && !child && !contentExcluded(row, message)) {
                        state.content('user', session, ts, identity, textParts(message.content, 'text'));
                    }
                }
                if (message.role === 'toolResult') {
                    const id = str(message.toolCallId);
                    if (id && typeof message.isError === 'boolean')
                        outcomes.set(id, message.isError);
                }
                if (message.role !== 'assistant')
                    return;
                if (state.ctx.content && !contentExcluded(row, message) && Array.isArray(message.content)) {
                    state.content('agent', session, ts, identity, textParts(message.content, 'text'));
                }
                if (message.stopReason === 'aborted')
                    state.interrupt(session, ts, identity);
                const usage = obj(message.usage);
                if (hasCounts(usage, ['input', 'output'])) {
                    state.request(session, ts, identity, tokens(count(usage.input), count(usage.output), count(usage.cacheRead), count(usage.cacheWrite)), { model: message.model, provider: message.provider, cache: hasCounts(usage, ['cacheRead', 'cacheWrite']) });
                }
                for (const [index, raw] of arr(message.content).entries()) {
                    const block = obj(raw);
                    const name = str(block.name);
                    if (block.type === 'toolCall' && state.ctx.content)
                        state.identifiers(block.arguments);
                    if (block.type === 'toolCall' && name)
                        calls.set(str(block.id) ?? JSON.stringify([identity, index]), { ts, name });
                }
            });
            for (const [id, call] of calls)
                state.tool(session, call.ts, id, call.name, outcomes.get(id) ?? null);
        }
    },
});
