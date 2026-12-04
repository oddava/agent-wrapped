// Separates natural language from pasted code, logs, stack traces, diffs and harness-injected wrappers.
// Line-level heuristics, no model. Anything that is not confidently prose is dropped: a lost word is cheap,
// a counted line of someone's source code is not.
// Harness wrappers carry text the human did not type (reminders, command echoes, IDE selections).
const WRAPPER = /<(\/?)(instructions|task|context|selection|image|file|[a-z][a-z0-9]{0,31}(?:[-_][a-z0-9]{1,32}){1,8})(?:\s[^<>]{0,512})?\/?>/gi;
const MAX_LINE_CHARS = 8 * 1024;
const STACK = /^\s*(?:at\s+[\w$.<>[\]]+\s*\(|at\s+\S+:\d+:\d+|Traceback \(most recent call last\)|File ".+", line \d+|\w+(?:Error|Exception|Panic)\b:|panic:|Caused by:|\.\.\. \d+ more$|#\d+\s+0x[0-9a-f]+)/;
const DIFF = /^(?:\+\+\+ |--- |@@ .* @@|diff --git |index [0-9a-f]+\.\.|[+-](?![+-])\S)/;
const LOG = /^\s*(?:\[?\d{4}-\d\d-\d\d[ T]\d\d:\d\d|\[?\d\d:\d\d:\d\d(?:\.\d+)?\]?\s|\[?(?:TRACE|DEBUG|INFO|WARN|WARNING|ERROR|FATAL)\]?[\s:])/;
const SHELL = /^\s*(?:[$#>%]|PS [A-Z]:\\[^>]*>|❯|➜)\s+\S/;
const MARKUP = /^\s*(?:<\/?[A-Za-z][\w:-]*(?:\s[^>]*)?\/?>|[{}[\]],?\s*$|"[\w-]+"\s*:|[\w-]+:\s*[|>]?$)/;
const SYMBOLS = /[{}()[\];=<>&|$#@\\*`^~]/g;
const CODEY_END = /[;{}]\s*$|=>\s*$|^\s*(?:import|export|const|let|var|function|def|class|return|if|for|while|public|private|fn|func|package|#include|SELECT|INSERT|UPDATE|CREATE)\b/;
function kindOf(line) {
    if (line.length > MAX_LINE_CHARS || (line.length >= 60 && /\S{60,}/.test(line)))
        return 'symbol';
    if (!line.trim())
        return 'blank';
    if (/^(?: {4,}|\t)/.test(line))
        return 'indent';
    if (STACK.test(line))
        return 'stack';
    if (DIFF.test(line))
        return 'diff';
    if (LOG.test(line))
        return 'log';
    if (SHELL.test(line))
        return 'shell';
    if (MARKUP.test(line))
        return 'markup';
    if (CODEY_END.test(line))
        return 'symbol';
    const symbols = line.match(SYMBOLS)?.length ?? 0;
    if (symbols) {
        const visible = line.replace(/\s+/g, '').length;
        if (visible >= 8 && symbols / visible > 0.15)
            return 'symbol';
    }
    return 'prose';
}
export function splitProse(text) {
    const kinds = {};
    let wrapperBlocks = 0;
    let otherChars = 0;
    let unwrapped = '';
    let offset = 0;
    let start = 0;
    const tags = [];
    for (const match of text.includes('<') ? text.matchAll(WRAPPER) : []) {
        const [tag, closing, rawName] = match;
        const name = rawName.toLowerCase();
        const selfClosing = tag.endsWith('/>');
        const index = match.index;
        if (closing && tags.at(-1) !== name) {
            return { prose: [], kinds, proseChars: 0, otherChars: text.length, wrapperBlocks };
        }
        if (!closing && !tags.length) {
            unwrapped += text.slice(offset, index) + '\n';
            wrapperBlocks++;
            start = index;
        }
        if (selfClosing && !tags.length) {
            offset = index + tag.length;
            otherChars += offset - start;
        }
        else if (!closing && !selfClosing) {
            tags.push(name);
        }
        else if (closing && tags.at(-1) === name) {
            tags.pop();
            if (!tags.length) {
                offset = index + tag.length;
                otherChars += offset - start;
            }
        }
    }
    if (tags.length)
        otherChars += text.length - start;
    else
        unwrapped += text.slice(offset);
    const prose = [];
    let proseChars = 0;
    let fence;
    const lines = unwrapped.split(/\r?\n/);
    // Diff markers only count when several lines agree; a single "- item" is a bullet.
    let diffish = 0;
    if (lines.length >= 3) {
        for (const line of lines)
            if (DIFF.test(line) && ++diffish === 3)
                break;
    }
    for (const line of lines) {
        const marker = /^\s*(`{3,}|~{3,})(.*)$/.exec(line);
        if (marker && (!fence || marker[1].startsWith(fence) && marker[2].trim() === '')) {
            fence = fence ? undefined : marker[1];
            kinds.fence = (kinds.fence ?? 0) + 1;
            otherChars += line.length;
            continue;
        }
        let kind = fence ? 'fence' : kindOf(line);
        if (kind === 'diff' && diffish < 3)
            kind = 'prose';
        kinds[kind] = (kinds[kind] ?? 0) + 1;
        if (kind === 'prose') {
            // Inline code spans are identifiers or snippets, never words of the prompt.
            const cleaned = line.replace(/`[^`]*`/g, '\uE000');
            prose.push(cleaned);
            proseChars += cleaned.length;
        }
        else if (kind !== 'blank') {
            otherChars += line.length;
        }
    }
    return { prose, kinds, proseChars, otherChars, wrapperBlocks };
}
