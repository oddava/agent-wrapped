import { basename, dirname, join, relative } from 'node:path';
import { openHardenedSqlite } from '../sqlite-stage.js';
import { contentExcluded, DeferredContent } from './content.js';
import { arr, count, defineAdapter, hasCounts, ideUserRoot, obj, parseJson, segments, str, timestamp, tokens } from './shared.js';
const tables = ['cursorDiskKV', 'ItemTable'];
function* query(db, table, predicate, ...args) {
    let rows;
    try {
        rows = db.prepare(`SELECT key, value FROM ${table} WHERE ${predicate}`);
    }
    catch (error) {
        if (error.message.includes('no such table:'))
            return;
        throw error;
    }
    yield* rows.iterate(...args);
}
export const cursorIdeAdapter = defineAdapter({
    id: 'cursor-ide', displayName: 'Cursor IDE', tier: 2, defaultRetentionDays: null,
    roots: options => [join(ideUserRoot('Cursor', options), 'globalStorage', 'state.vscdb')],
    matches: (path, root) => {
        const parts = segments(path);
        if (basename(path).toLowerCase() !== 'state.vscdb')
            return false;
        if (!relative(root, path))
            return true;
        if (parts.includes('workspacestorage'))
            return false;
        return parts.includes('cursor') ||
            (basename(dirname(path)).toLowerCase() === 'globalstorage' && !parts.some(part => part === 'code' || part === 'vscodium'));
    },
    async parse(state, files) {
        const text = state.ctx.content && new DeferredContent(() => state.ctx.content?.skip());
        const composers = new Map();
        const bubbles = new Map();
        const usageFields = ['inputTokens', 'outputTokens', 'input_tokens', 'output_tokens'];
        const bubble = (session, id, row) => {
            const group = bubbles.get(session) ?? new Map();
            const previous = group.get(id);
            const role = row.type ?? row.role;
            const timing = obj(row.timingInfo);
            if (text && (typeof row.text === 'string' || contentExcluded(row) || row.isSimulatedMsg === true)) {
                text.set(JSON.stringify([session, id]), contentExcluded(row) || row.isSimulatedMsg === true || typeof row.text !== 'string'
                    ? undefined : row.text);
            }
            if (text && row.toolFormerData !== undefined)
                state.identifiers(row.toolFormerData);
            const usage = [row.tokenUsage, row.tokenCount, row.usage].map(obj).find(u => hasCounts(u, usageFields)) ?? previous?.usage ?? {};
            group.set(id, {
                ts: timestamp(row.createdAt, row.timestamp, timing.clientRpcSendTime, timing.clientStartTime, previous?.ts),
                user: role === 1 || role === 'user' || (role === undefined && Boolean(previous?.user)),
                assistant: role === 2 || role === 'assistant' || (role === undefined && Boolean(previous?.assistant)),
                simulated: row.isSimulatedMsg === true || previous?.simulated === true,
                model: str(row.model, row.modelName, obj(row.modelConfig).modelName, previous?.model),
                usage,
            });
            bubbles.set(session, group);
        };
        const composer = (row, fallback) => {
            const id = str(row.composerId, row.id, fallback);
            if (!id)
                return;
            const old = composers.get(id);
            composers.set(id, {
                start: timestamp(row.createdAt, old?.start), end: timestamp(row.lastUpdatedAt, row.lastUpdated, old?.end),
                cwd: str(row.cwd, row.workspacePath, old?.cwd), parent: str(row.parentComposerId, old?.parent),
                model: str(obj(row.modelConfig).modelName, row.modelName, old?.model),
            });
            for (const header of arr(row.fullConversationHeadersOnly).map(obj)) {
                const key = str(header.bubbleId, header.id);
                if (key)
                    bubble(id, key, header);
            }
            for (const [key, raw] of Object.entries(obj(row.conversationMap)))
                bubble(id, key, obj(raw));
            for (const [index, raw] of arr(row.conversation).entries()) {
                const message = obj(raw);
                bubble(id, str(message.bubbleId, message.id) ?? String(index), message);
            }
        };
        for (const path of files) {
            await state.sqlite(path, staged => {
                const db = openHardenedSqlite(staged, tables);
                try {
                    for (const table of tables) {
                        for (const row of query(db, table, 'key >= ? AND key < ?', 'composerData:', 'composerData;')) {
                            state.ctx.signal?.throwIfAborted();
                            if (typeof row.key === 'string')
                                composer(obj(parseJson(row.value)), row.key.slice('composerData:'.length));
                        }
                        for (const row of query(db, table, 'key >= ? AND key < ?', 'bubbleId:', 'bubbleId;')) {
                            state.ctx.signal?.throwIfAborted();
                            if (typeof row.key !== 'string')
                                continue;
                            const [session, ...rest] = row.key.slice('bubbleId:'.length).split(':');
                            if (session && rest.length)
                                bubble(session, rest.join(':'), obj(parseJson(row.value)));
                        }
                    }
                    for (const row of query(db, 'ItemTable', 'key IN (?, ?)', 'composer.composerData', 'composer.composerHeaders')) {
                        const value = parseJson(row.value);
                        for (const entry of arr(obj(value).allComposers ?? obj(value).headers ?? value))
                            composer(obj(entry));
                    }
                }
                finally {
                    db.close();
                }
            });
        }
        for (const [session, meta] of composers) {
            const child = Boolean(meta.parent) || session.startsWith('task-toolu_');
            state.session(session, meta.start, meta.cwd, child, meta.parent);
            state.session(session, meta.end, meta.cwd, child, meta.parent);
        }
        let unmetered = false;
        for (const [session, group] of bubbles) {
            const meta = composers.get(session);
            const child = Boolean(meta?.parent) || session.startsWith('task-toolu_');
            for (const [id, row] of group) {
                const ts = row.ts ?? meta?.start;
                if (row.simulated || ts === undefined || (!row.user && !row.assistant))
                    continue;
                state.session(session, ts, meta?.cwd, child, meta?.parent);
                if (row.user && !child)
                    state.prompt(session, ts, id);
                const prose = text ? text.take(JSON.stringify([session, id])) : undefined;
                if (row.user && meta && !child)
                    state.content('user', session, ts, id, prose);
                if (row.assistant)
                    state.content('agent', session, ts, id, prose);
                if (row.assistant) {
                    const usage = row.usage;
                    if (!hasCounts(usage, usageFields)) {
                        unmetered ||= state.observed(ts);
                        continue;
                    }
                    state.request(session, ts, JSON.stringify([session, id]), tokens(count(usage.inputTokens ?? usage.input_tokens), count(usage.outputTokens ?? usage.output_tokens)), { model: row.model ?? meta?.model });
                }
            }
        }
        if (unmetered) {
            if (state.capabilities.agentRequestTimestamps === 'present')
                state.capabilities.agentRequestTimestamps = 'partial';
            if (state.capabilities.tokenBreakdown === 'present')
                state.capabilities.tokenBreakdown = 'partial';
        }
    },
});
