import { basename, dirname, relative } from 'node:path';
import { parseTimezones, zonedTimestamp } from '../time-window.js';
import { MAX_MESSAGE_BYTES } from './content.js';
import { count, defineAdapter, hasCounts, obj, str, timestamp, tokens } from './shared.js';
export const aiderAdapter = defineAdapter({
    id: 'aider', displayName: 'Aider', tier: 2, defaultRetentionDays: null,
    roots: ({ env }) => env.COAUTHORED_AIDER_ANALYTICS_LOG ? [env.COAUTHORED_AIDER_ANALYTICS_LOG] : [],
    configuredMatch: (path, root, { env }) => root === env.COAUTHORED_AIDER_ANALYTICS_LOG && !relative(root, path),
    matches: path => basename(path) === '.aider.chat.history.md' || /^(?:\.?(?:aider[-_.])?analytics(?:[-_.]log)?)\.jsonl$/i.test(basename(path)),
    async parse(state, files) {
        const zone = parseTimezones.get(state.ctx) ?? Intl.DateTimeFormat().resolvedOptions().timeZone;
        for (const path of files) {
            if (basename(path) === '.aider.chat.history.md') {
                let ordinal = 0;
                let session;
                let sessionTs = 0;
                let role;
                let lines = [];
                let chars = 0;
                let block = 0;
                let fence;
                let hasPrompt = false;
                let promptBoundary = true;
                let previousUserLine = false;
                const flush = () => {
                    if (session && role && (lines.length || chars > MAX_MESSAGE_BYTES)) {
                        state.content(role, session, sessionTs, String(block++), chars > MAX_MESSAGE_BYTES ? null : lines.join('\n'));
                    }
                    role = undefined;
                    lines = [];
                    chars = 0;
                };
                await state.text(path, line => {
                    const match = /^# aider chat started at (\d{4}-\d\d-\d\d)[ T](\d\d:\d\d:\d\d)\b/i.exec(line);
                    if (match) {
                        const ts = zonedTimestamp(`${match[1]}T${match[2]}`, zone);
                        if (!Number.isFinite(ts))
                            return;
                        const key = JSON.stringify([path, ts, ++ordinal]);
                        state.session(key, ts, dirname(path));
                        if (!state.ctx.content)
                            return;
                        flush();
                        session = key;
                        sessionTs = ts;
                        hasPrompt = false;
                        promptBoundary = true;
                        fence = undefined;
                        return;
                    }
                    if (!state.ctx.content || !session || !state.observed(sessionTs))
                        return;
                    // Aider writes each typed line as "#### text" plus two trailing spaces (a blank input line is "####   ").
                    // A reply can open with its own "#### Heading" one blank line later, so a heading counts as the user's only
                    // when it carries the two-space line break or directly follows another typed line (R6).
                    const typed = !fence && line.startsWith('#### ') && promptBoundary && (/ {2}$/.test(line) || previousUserLine);
                    previousUserLine = typed;
                    if (typed) {
                        if (role !== 'user')
                            flush();
                        role = 'user';
                        hasPrompt = true;
                        line = line.slice(5).trimEnd();
                    }
                    else if (!fence && (!line.trim() || /^\s*>/.test(line))) {
                        if (/^\s*>/.test(line)) {
                            promptBoundary = true;
                            // Aider's tool lines ("> Added src/app.py to the chat") feed only the open-vocabulary veto (R2).
                            state.identifiers(line.replace(/^\s*>\s?/, ''));
                        }
                        if (role === 'user' || /^\s*>/.test(line))
                            flush();
                        if (role !== 'agent')
                            return;
                    }
                    else if (hasPrompt) {
                        if (line.trim())
                            promptBoundary = false;
                        if (role !== 'agent')
                            flush();
                        role = 'agent';
                        const delimiter = /^\s*(```|~~~)/.exec(line)?.[1];
                        if (delimiter)
                            fence = fence === delimiter ? undefined : fence ?? delimiter;
                    }
                    else
                        return;
                    chars += line.length + 1;
                    if (chars <= MAX_MESSAGE_BYTES)
                        lines.push(line);
                    else
                        lines = [];
                });
                if (state.ctx.content)
                    flush();
            }
            else {
                await state.jsonl(path, (row, ordinal) => {
                    if (row.event !== 'message_send')
                        return;
                    const p = obj(row.properties);
                    const time = typeof row.time === 'number' && Math.abs(row.time) < 100_000_000_000 ? row.time * 1000 : row.time;
                    const ts = timestamp(time, row.timestamp);
                    if (ts === undefined)
                        return;
                    const session = str(row.session_id, p.session_id) ?? path;
                    const id = str(row.event_id, row.id) ?? JSON.stringify([session, ts, ordinal]);
                    state.session(session, ts, str(p.cwd));
                    if (hasCounts(p, ['prompt_tokens', 'completion_tokens'])) {
                        state.request(session, ts, id, tokens(count(p.prompt_tokens), count(p.completion_tokens)), { model: p.main_model, contextFill: false });
                    }
                });
            }
        }
    },
});
