import { basename, dirname, join, resolve } from 'node:path';
import { contentExcluded } from './content.js';
import { arr, count, defineAdapter, hasCounts, ideUserRoot, obj, parseJson, segments, str, timestamp, tokens } from './shared.js';
const fields = ['tokensIn', 'tokensOut', 'cacheWrites', 'cacheReads'];
function extensionAdapter(id, displayName, extensionId, directory) {
    return defineAdapter({
        id, displayName, tier: 2, defaultRetentionDays: null,
        roots(options) {
            const { homeDir, env } = options;
            const custom = id === 'roo-code' ? env.ROO_CODE_STORAGE_PATH : undefined;
            return [
                ...(custom ? [join(custom, 'tasks')] : []),
                ...['Code', 'Code - Insiders', 'VSCodium'].map(product => join(ideUserRoot(product, options), 'globalStorage', extensionId, 'tasks')),
                ...['.vscode-server', '.vscode-server-insiders'].map(product => join(homeDir, product, 'data', 'User', 'globalStorage', extensionId, 'tasks')),
            ];
        },
        matches(path) {
            const parts = segments(path);
            return basename(path) === 'ui_messages.json' && parts.at(-3) === 'tasks' &&
                (parts.includes(extensionId) || parts.includes(directory) || (id === 'roo-code' && parts.includes('roo')));
        },
        configuredMatch: (path, root, { env }) => id === 'roo-code' && Boolean(env.ROO_CODE_STORAGE_PATH) &&
            resolve(root) === resolve(env.ROO_CODE_STORAGE_PATH, 'tasks') &&
            basename(path) === 'ui_messages.json' && segments(path).at(-3) === 'tasks',
        async parse(state, files) {
            for (const path of files) {
                const session = basename(dirname(path));
                await state.json(path, value => {
                    let pending;
                    const emit = (request) => {
                        const { ts, id: requestId, usage } = request;
                        if (!hasCounts(usage, fields))
                            return;
                        state.request(session, ts, JSON.stringify([session, requestId]), tokens(count(usage.tokensIn), count(usage.tokensOut), count(usage.cacheReads), count(usage.cacheWrites)), { model: str(usage.modelId, usage.model), provider: usage.provider, cache: hasCounts(usage, ['cacheWrites', 'cacheReads']) });
                    };
                    const entries = arr(value);
                    const child = state.ctx.content && entries.some(raw => {
                        const row = obj(raw);
                        return Boolean(row.parentTaskId || row.rootTaskId && row.rootTaskId !== session || row.isSubtask || row.isSubagent);
                    });
                    for (const [index, raw] of entries.entries()) {
                        const row = obj(raw);
                        const ts = timestamp(row.ts, row.timestamp);
                        if (ts === undefined)
                            continue;
                        state.session(session, ts);
                        const action = str(row.say, row.ask);
                        const event = str(row.id) ?? JSON.stringify([ts, index]);
                        if (action === 'task' || action === 'user_feedback' || action === 'user_message' ||
                            (index === 0 && row.type === 'say' && action === 'text'))
                            state.prompt(session, ts, event);
                        if (state.ctx.content && (action === 'tool' || action === 'command') && typeof row.text === 'string') {
                            state.identifiers(row.text);
                        }
                        if (state.ctx.content && !contentExcluded(row) && typeof row.text === 'string') {
                            // A task header can be a delegation. Some logs carry no lineage on the UI rows.
                            const rootTask = row.rootTaskId === session || row.parentTaskId === null || row.isSubtask === false;
                            if (!child && (action === 'task' && rootTask || action === 'user_feedback' || action === 'user_message')) {
                                state.content('user', session, ts, event, row.text);
                            }
                            else if (index > 0 && row.type === 'say' && row.say === 'text' && row.partial !== true) {
                                state.content('agent', session, ts, event, row.text);
                            }
                        }
                        if (action === 'api_req_started') {
                            if (pending)
                                emit(pending);
                            pending = { ts, id: event, usage: obj(parseJson(row.text ?? row.usage)) };
                        }
                        else if (action === 'api_req_finished') {
                            const usage = obj(parseJson(row.text ?? row.usage));
                            if (pending) {
                                emit({ ...pending, usage: { ...pending.usage, ...usage } });
                                pending = undefined;
                            }
                            else {
                                emit({ ts, id: event, usage });
                            }
                        }
                    }
                    if (pending)
                        emit(pending);
                });
            }
        },
    });
}
export const clineAdapter = extensionAdapter('cline', 'Cline', 'saoudrizwan.claude-dev', 'cline');
export const rooCodeAdapter = extensionAdapter('roo-code', 'Roo Code', 'rooveterinaryinc.roo-cline', 'roo-code');
