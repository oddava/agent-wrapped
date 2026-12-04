import { basename, dirname, join } from 'node:path';
import { normalizeContentText } from '../../report/content/redact.js';
import { contentExcluded, DeferredContent, textParts } from './content.js';
import { arr, count, defineAdapter, fileSession, hasCounts, obj, segments, str, timestamp, tokens } from './shared.js';
const contentKey = (convo, id) => JSON.stringify([convo.session, id]);
function updateMessage(convo, row, fallback) {
    const id = str(row.id, fallback);
    if (!id)
        return;
    const previous = convo.messages.get(id);
    if (convo.content) {
        const content = row.content ?? row.parts;
        if (contentExcluded(row))
            convo.content.set(contentKey(convo, id), undefined);
        else if (content !== undefined) {
            const text = textParts(content);
            const expansion = typeof text === 'string' && /\bcontent from referenced files\b/i.test(normalizeContentText(text));
            convo.content.set(contentKey(convo, id), expansion ? undefined : text);
        }
    }
    const tools = previous?.tools ?? new Map();
    for (const [index, raw] of arr(row.toolCalls).entries()) {
        const call = obj(raw);
        convo.identifiers?.(call.args);
        const callId = str(call.id, call.callId) ?? String(index);
        const old = tools.get(callId);
        tools.set(callId, {
            id: callId, name: str(call.name, old?.name), ts: timestamp(call.timestamp, old?.ts),
            error: call.status === 'error' || call.isError === true ? true :
                call.status === 'success' || call.status === 'completed' ? false : old?.error ?? null,
        });
    }
    const usage = obj(row.tokens);
    convo.messages.set(id, {
        ts: timestamp(row.timestamp, previous?.ts), kind: str(row.type, row.role, previous?.kind),
        model: str(row.model, previous?.model), generated: Boolean(row.isSynthetic ?? row.isMeta ?? previous?.generated),
        ...(convo.content ? { excludedFromContent: contentExcluded(row) || previous?.excludedFromContent } : {}),
        tokens: Object.fromEntries(['input', 'output', 'cached', 'thoughts'].flatMap(key => {
            const value = usage[key] ?? previous?.tokens[key];
            return typeof value === 'number' ? [[key, value]] : [];
        })),
        tools,
    });
}
function updateMetadata(convo, row) {
    convo.project = str(row.cwd, row.projectHash, convo.project);
    convo.parent = str(row.parentSessionId, convo.parent);
    convo.child ||= row.kind === 'subagent' || Boolean(convo.parent);
    convo.start = timestamp(row.startTime, convo.start);
    convo.end = timestamp(row.lastUpdated, convo.end);
}
function setMessages(convo, rows, replace) {
    const previous = new Set(replace ? convo.messages.keys() : []);
    for (const [i, raw] of rows.entries()) {
        const row = obj(raw);
        const id = str(row.id) ?? `index-${i}`;
        updateMessage(convo, row, id);
        previous.delete(id);
    }
    for (const id of previous) {
        convo.messages.delete(id);
        convo.content?.take(contentKey(convo, id));
    }
    if (replace)
        reorder(convo, rows.map((row, i) => str(obj(row).id) ?? `index-${i}`));
}
function reorder(convo, order) {
    const suffix = new Map();
    for (const id of order) {
        if (typeof id !== 'string')
            continue;
        const found = convo.messages.get(id);
        if (found)
            suffix.set(id, found);
    }
    for (const id of suffix.keys())
        convo.messages.delete(id);
    for (const [id, message] of suffix)
        convo.messages.set(id, message);
}
export const geminiCliAdapter = defineAdapter({
    id: 'gemini-cli', displayName: 'Gemini CLI', tier: 1, defaultRetentionDays: 30,
    roots: ({ env, homeDir, platform }) => env.GEMINI_CLI_HOME
        ? [join(env.GEMINI_CLI_HOME, '.gemini', 'tmp'), join(env.GEMINI_CLI_HOME, 'tmp')]
        : [join(homeDir, '.gemini', 'tmp'), ...(platform === 'darwin' ? [join(homeDir, '.cache', '.gemini', 'tmp')] : [])],
    matches(path) {
        const parts = segments(path);
        const chats = parts.lastIndexOf('chats');
        return chats >= 0 && ((chats === parts.length - 2 && /^session-.*\.jsonl?$/i.test(basename(path))) ||
            (chats === parts.length - 3 && /\.jsonl$/i.test(path)));
    },
    async parse(state, files) {
        const conversations = new Map();
        const twins = new Map();
        const content = state.ctx.content && new DeferredContent(() => state.ctx.content?.skip());
        const conversation = (session, path) => {
            let convo = conversations.get(session);
            if (!convo) {
                const folder = basename(dirname(path));
                const parent = folder !== 'chats' ? folder : undefined;
                convo = { session, parent, child: Boolean(parent), messages: new Map(),
                    ...(content ? { content, identifiers: (value) => state.identifiers(value) } : {}) };
                conversations.set(session, convo);
            }
            return convo;
        };
        for (const path of files.filter(path => /\.json$/i.test(path))) {
            await state.json(path, value => {
                const row = obj(value);
                const name = path.slice(0, -5);
                const session = str(row.sessionId) ?? name;
                twins.set(name, session);
                const convo = conversation(session, path);
                updateMetadata(convo, row);
                setMessages(convo, arr(row.messages), false);
            });
        }
        for (const path of files.filter(path => /\.jsonl$/i.test(path))) {
            const name = path.slice(0, -6);
            let session = twins.get(name) ?? fileSession(path);
            await state.jsonl(path, (row, ordinal) => {
                session = str(row.sessionId, obj(row.$set).sessionId, session);
                const convo = conversation(session, path);
                if (typeof row.$rewindTo === 'string') {
                    if (!convo.messages.has(row.$rewindTo)) {
                        for (const id of convo.messages.keys())
                            convo.content?.take(contentKey(convo, id));
                        convo.messages.clear();
                        return;
                    }
                    let remove = false;
                    for (const id of convo.messages.keys()) {
                        remove ||= id === row.$rewindTo;
                        if (remove) {
                            convo.messages.delete(id);
                            convo.content?.take(contentKey(convo, id));
                        }
                    }
                    return;
                }
                if (row.$patch) {
                    const patch = obj(row.$patch);
                    for (const update of [patch, ...arr(patch.updates).map(obj)]) {
                        if (typeof update.id === 'string' && convo.messages.has(update.id))
                            updateMessage(convo, update);
                    }
                    for (const id of arr(patch.removeIds))
                        if (typeof id === 'string') {
                            convo.messages.delete(id);
                            convo.content?.take(contentKey(convo, id));
                        }
                    if (Array.isArray(patch.orderIds))
                        reorder(convo, patch.orderIds);
                    return;
                }
                if (row.$set) {
                    const set = obj(row.$set);
                    updateMetadata(convo, set);
                    if (Array.isArray(set.messages))
                        setMessages(convo, set.messages, true);
                    return;
                }
                if (row.sessionId && !row.id) {
                    updateMetadata(convo, row);
                    if (Array.isArray(row.messages))
                        setMessages(convo, row.messages, false);
                    return;
                }
                if (row.id || row.type)
                    updateMessage(convo, row, `line-${ordinal}`);
            });
        }
        for (const convo of conversations.values()) {
            const { session, project, parent, child, start, end, messages, content: texts } = convo;
            state.session(session, start, project, child, parent);
            state.session(session, end, project, child, parent);
            for (const [id, message] of messages) {
                const { ts, kind, model, tokens: usage, tools } = message;
                if (ts === undefined)
                    continue;
                state.session(session, ts, project, child, parent);
                const text = texts?.take(contentKey(convo, id));
                if (kind === 'user' && !child && !message.generated) {
                    state.prompt(session, ts, id);
                    if (!message.excludedFromContent)
                        state.content('user', session, ts, id, text);
                }
                if (kind === 'gemini' || kind === 'assistant' || kind === 'model') {
                    if (!message.generated && !message.excludedFromContent)
                        state.content('agent', session, ts, id, text);
                    if (hasCounts(usage, ['input', 'output', 'thoughts'])) {
                        const cache = Math.min(count(usage.input), count(usage.cached));
                        const thoughts = count(usage.thoughts);
                        state.request(session, ts, JSON.stringify([session, id]), tokens(count(usage.input) - cache, count(usage.output) + thoughts, cache, 0, 0, thoughts), {
                            model, provider: 'google', cache: hasCounts(usage, ['cached']), reasoning: hasCounts(usage, ['thoughts']),
                        });
                    }
                    for (const tool of tools.values()) {
                        if (tool.name)
                            state.tool(session, tool.ts ?? ts, tool.id, tool.name, tool.error);
                    }
                }
                if (kind === 'compaction')
                    state.compact(session, ts, id, 'unknown');
            }
        }
    },
});
