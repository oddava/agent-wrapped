import { obj } from './shared.js';
import { MAX_MESSAGE_BYTES } from '../../report/content/policy.js';
export { MAX_MESSAGE_BYTES };
const DEFERRED_BYTES = 16 * 1024 * 1024;
export function textParts(value, type) {
    if (typeof value === 'string')
        return value;
    if (!Array.isArray(value))
        value = [value];
    const lines = [];
    let bytes = 0;
    for (const item of value) {
        const part = obj(item);
        if (part.thought || part.isMeta || part.synthetic || part.ignored ||
            (type ? part.type !== type :
                (Array.isArray(item) || (part.type !== undefined && part.type !== 'text'))))
            continue;
        const text = typeof item === 'string' && !type ? item : part.text;
        if (typeof text !== 'string' || !text)
            continue;
        bytes += Buffer.byteLength(text) + Number(lines.length > 0);
        if (bytes > MAX_MESSAGE_BYTES)
            return null;
        lines.push(text);
    }
    return lines.length ? lines.join('\n') : undefined;
}
export function contentExcluded(...rows) {
    return rows.some(row => row.isMeta === true || row.is_meta === true || row.isSynthetic === true ||
        row.isCompactSummary === true || row.isVisibleInTranscriptOnly === true || row.isSummary === true ||
        row.summary === true || row.isReplay === true ||
        row.is_replay === true || row.is_automated === true || row.isSubagent === true || row.isSubtask === true);
}
// R2: tool arguments are read only to feed the open-vocabulary veto with path, file, host and address words. Fields
// whose name says they hold a path are taken whole (spaces included); other strings are scanned for path-shaped parts.
// Bodies (file contents, patches, prompts) are skipped, and every call is bounded.
const PATH_KEY = /path|file|dir|cwd|folder|root|target|dest|source|url|uri|host|cd$/i;
const BODY_KEY = /^(?:content|contents|new_?str(?:ing)?|old_?str(?:ing)?|text|body|data|code|prompt|description|message|edits?)$/i;
const TOOL_ARGUMENT_BUDGET = 64 * 1024;
export function toolArgumentText(value, visit) {
    let budget = TOOL_ARGUMENT_BUDGET;
    const walk = (node, key, depth) => {
        if (budget <= 0 || depth > 6 || node === null || node === undefined)
            return;
        if (typeof node === 'string') {
            if (!node || BODY_KEY.test(key))
                return;
            const trimmed = node.trimStart();
            if ((trimmed.startsWith('{') || trimmed.startsWith('[')) && node.length <= TOOL_ARGUMENT_BUDGET) {
                try {
                    walk(JSON.parse(node), key, depth + 1);
                    return;
                }
                catch { /* not JSON: scan it as text */ }
            }
            const text = node.length > budget ? node.slice(0, budget) : node;
            budget -= text.length;
            visit(text, PATH_KEY.test(key) ? 'path' : 'text');
        }
        else if (Array.isArray(node)) {
            for (const item of node)
                walk(item, key, depth + 1);
        }
        else if (typeof node === 'object') {
            for (const [name, item] of Object.entries(node))
                walk(item, name, depth + 1);
        }
    };
    walk(value, '', 0);
}
// Some formats reconcile patches, message roles or snapshots after reading. Hold only selected text
// under a fixed byte and entry cap until that adapter resolves the final message. Never spill.
export class DeferredContent {
    onSkip;
    pending = new Map();
    bytes = 0;
    constructor(onSkip) {
        this.onSkip = onSkip;
    }
    set(key, text) {
        const old = this.pending.get(key);
        this.bytes -= old?.bytes ?? 0;
        this.pending.delete(key);
        const bytes = typeof text === 'string' ? Buffer.byteLength(text) : 0;
        if (text === null || bytes > MAX_MESSAGE_BYTES || this.bytes + bytes > DEFERRED_BYTES || this.pending.size >= 32_768) {
            this.onSkip();
            return;
        }
        if (text) {
            this.pending.set(key, { text, bytes });
            this.bytes += bytes;
        }
    }
    take(key) {
        const value = this.pending.get(key);
        this.set(key, undefined);
        return value?.text;
    }
}
