import { basename, dirname, join, relative } from 'node:path';
import { openCodeColumns as schemas, openHardenedSqlite } from '../sqlite-stage.js';
import { contentExcluded, DeferredContent, textParts } from './content.js';
import { arr, count, defineAdapter, fileSession, hasCounts, obj, parseJson, segments, str, timestamp, tokens } from './shared.js';
function* rows(db, table) {
    const present = [];
    for (const column of schemas[table]) {
        try {
            db.prepare(`SELECT "${column}" FROM "${table}" LIMIT 0`);
            present.push(column);
        }
        catch (error) {
            const message = error.message ?? '';
            if (message.includes('no such table:'))
                return;
            if (!message.includes('no such column:'))
                throw error;
        }
    }
    if (present.length)
        yield* db.prepare(`SELECT ${present.map(column => `"${column}"`).join(', ')} FROM "${table}"`).iterate();
}
function usageOf(value) {
    const usage = obj(value);
    if (!hasCounts(usage, ['input', 'output', 'reasoning']))
        return;
    const cache = obj(usage.cache);
    return {
        input: count(usage.input), output: count(usage.output), read: count(cache.read),
        write: count(cache.write), reasoning: count(usage.reasoning),
        hasCache: hasCounts(cache, ['read', 'write']), hasReasoning: hasCounts(usage, ['reasoning']),
    };
}
export const openCodeAdapter = defineAdapter({
    id: 'opencode', displayName: 'OpenCode', tier: 1, defaultRetentionDays: null,
    roots: ({ env, homeDir }) => {
        const data = join(env.XDG_DATA_HOME || join(homeDir, '.local', 'share'), 'opencode');
        return env.OPENCODE_DB ? [env.OPENCODE_DB, join(data, 'storage')] : [data];
    },
    configuredMatch: (path, root, { env }) => Boolean(env.OPENCODE_DB && root === env.OPENCODE_DB && !relative(root, path)),
    matches(path, root) {
        const parts = segments(path);
        return /^opencode(?:-[\w.-]+)?\.db$/i.test(basename(path)) ||
            (!relative(root, path) && /\.(?:db|sqlite|sqlite3)$/i.test(path)) ||
            (/\.json$/i.test(path) && ['session', 'message', 'part', 'project'].includes(parts.at(-3) ?? '') &&
                parts.includes('storage')) || (/\.json$/i.test(path) && parts.at(-2) === 'project' && parts.at(-3) === 'storage');
    },
    async parse(state, files) {
        const sessions = new Map();
        const projects = new Map();
        const messages = new Map();
        const text = state.ctx.content && new DeferredContent(() => state.ctx.content?.skip());
        const parts = new Map();
        const addPart = (value, row, rank, messageHint, index) => {
            const message = str(row.message_id, value.messageID, value.messageId, messageHint);
            const kind = str(value.type, row.type);
            const id = (kind === 'tool' ? str(row.call_id, value.callID, value.callId, row.id, value.id) : str(row.id, value.id)) ??
                (typeof row.ordinal === 'number' ? String(row.ordinal) : index === undefined ? undefined : String(index));
            if (!message || !id)
                return;
            const key = JSON.stringify([message, id]);
            if ((parts.get(key)?.rank ?? -1) > rank)
                return;
            if (text)
                text.set(key, kind === 'text' && !contentExcluded(value, row) && !value.synthetic &&
                    !value.ignored && typeof value.text === 'string' ? value.text : undefined);
            const status = obj(value.state);
            if (text && kind === 'tool')
                state.identifiers(status.input);
            parts.set(key, {
                message, id, rank, kind, name: str(value.tool, value.name),
                error: status.status === 'error' ? true : status.status === 'completed' ? false : null,
                ts: timestamp(obj(status.time).start, row.time_created, obj(value.time).created, value.timestamp),
                usage: usageOf(value.tokens ?? value.usage),
            });
        };
        const add = (kind, value, row, rank) => {
            const id = str(row.id, value.id);
            const time = obj(value.time);
            if (kind === 'part' || kind === 'session_part') {
                addPart(value, row, rank);
            }
            else if (kind === 'project' && id) {
                const cwd = str(row.worktree, value.worktree);
                if (cwd)
                    projects.set(id, cwd);
            }
            else if ((kind === 'session' || kind === 'session_v2') && id) {
                const prior = sessions.get(id);
                sessions.set(id, {
                    cwd: str(row.directory, value.directory, value.cwd, prior?.cwd),
                    parent: str(row.parent_id, value.parentID, value.parentId, prior?.parent),
                    project: str(row.project_id, value.projectID, value.projectId, prior?.project),
                    start: timestamp(row.time_created, time.created, value.createdAt, prior?.start),
                    end: timestamp(row.time_updated, time.updated, value.updatedAt, prior?.end),
                });
            }
            else if ((kind === 'message' || kind === 'session_message') && id) {
                const session = str(row.session_id, value.sessionID, value.sessionId);
                if (!session)
                    return;
                const model = obj(value.model);
                const prior = messages.get(id);
                if (!prior || rank >= prior.rank)
                    messages.set(id, {
                        session, rank, ts: timestamp(time.created, row.time_created, value.timestamp, prior?.ts),
                        end: timestamp(time.completed, row.time_updated, prior?.end), kind: str(value.role, value.type, row.type, row.role, prior?.kind),
                        model: str(value.modelID, value.modelId, model.id, model.modelID, value.model, prior?.model),
                        provider: str(value.providerID, model.providerID, model.providerId, prior?.provider),
                        ...(text ? { excludedFromContent: contentExcluded(value, row) || prior?.excludedFromContent } : {}),
                        usage: usageOf(value.tokens ?? value.usage) ?? prior?.usage,
                    });
                for (const [index, part] of arr(value.parts ?? (Array.isArray(value.content) ? value.content : undefined)).entries()) {
                    addPart(obj(part), {}, rank, id, index);
                }
            }
        };
        for (const path of files.filter(path => /\.json$/i.test(path))) {
            await state.json(path, raw => {
                const value = obj(raw);
                const folder = basename(dirname(path));
                const kind = folder === 'project' ? folder : basename(dirname(dirname(path)));
                add(kind, value, {
                    id: str(value.id) ?? fileSession(path),
                    session_id: kind === 'message' ? str(value.sessionID, value.sessionId, folder) : undefined,
                    message_id: kind === 'part' ? str(value.messageID, value.messageId, folder) : undefined,
                }, 0);
            });
        }
        for (const path of files.filter(path => !/\.json$/i.test(path))) {
            await state.sqlite(path, snapshot => {
                const tables = Object.keys(schemas);
                const db = openHardenedSqlite(snapshot, tables);
                try {
                    for (const table of tables) {
                        state.ctx.signal?.throwIfAborted();
                        if (table.endsWith('_v2') || table.includes('_')) {
                            for (const row of rows(db, table))
                                add(table, obj(parseJson(row.data)), row, 2);
                        }
                        else {
                            for (const row of rows(db, table))
                                add(table, obj(parseJson(row.data)), row, 1);
                        }
                    }
                }
                finally {
                    db.close();
                }
            });
        }
        for (const [id, session] of sessions) {
            const cwd = session.cwd ?? projects.get(session.project ?? '');
            state.session(id, session.start, cwd, Boolean(session.parent), session.parent);
            state.session(id, session.end, cwd, Boolean(session.parent), session.parent);
        }
        const byMessage = new Map();
        for (const part of parts.values()) {
            const group = byMessage.get(part.message) ?? [];
            group.push(part);
            byMessage.set(part.message, group);
        }
        for (const [id, message] of messages) {
            const { session, ts, end, kind, model, provider, usage } = message;
            if (ts === undefined)
                continue;
            const meta = sessions.get(session);
            state.session(session, ts, meta?.cwd, Boolean(meta?.parent), meta?.parent);
            state.session(session, end);
            if (kind === 'user' && !meta?.parent)
                state.prompt(session, ts, id);
            if (kind === 'compaction')
                state.compact(session, ts, id, 'unknown');
            const emit = (key, at, data) => state.request(session, at, key, tokens(data.input, data.output + data.reasoning, data.read, data.write, 0, data.reasoning), { model, provider, cache: data.hasCache, reasoning: data.hasReasoning, quality: message.rank, coverageGroup: id });
            const related = byMessage.get(id) ?? [];
            if (text && !message.excludedFromContent && (kind === 'assistant' || kind === 'user' && meta && !meta.parent)) {
                const prose = related.filter(part => part.kind === 'text').map(part => text.take(JSON.stringify([id, part.id])));
                state.content(kind === 'user' ? 'user' : 'agent', session, ts, id, textParts(prose));
            }
            const usageParts = related.filter(part => part.kind === 'step-finish' && part.usage);
            const latestPartRank = usageParts.reduce((rank, part) => Math.max(rank, part.rank), -1);
            const steps = usageParts.filter(part => part.rank === latestPartRank);
            const axes = ['input', 'output', 'read', 'write', 'reasoning'];
            const hasPositiveUsage = (data) => Boolean(data && axes.some(axis => data[axis] > 0));
            if (kind === 'assistant' || kind === 'compaction') {
                if (steps.length && (steps.some(part => hasPositiveUsage(part.usage)) || !hasPositiveUsage(usage))) {
                    for (const part of steps)
                        emit(JSON.stringify([id, part.id]), part.ts ?? ts, part.usage);
                }
                else if (usage) {
                    emit(id, ts, usage);
                }
            }
            const seenTools = new Set();
            for (const part of related.sort((a, b) => b.rank - a.rank)) {
                if (part.kind === 'tool' && part.name && !seenTools.has(part.id)) {
                    seenTools.add(part.id);
                    state.tool(session, part.ts ?? ts, JSON.stringify([id, part.id]), part.name, part.error);
                }
            }
        }
    },
});
