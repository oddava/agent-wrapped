import { aiderAdapter } from './aider.js';
import { claudeCodeAdapter } from './claude-code.js';
import { clineAdapter, rooCodeAdapter } from './cline-roo.js';
import { codexCliAdapter } from './codex-cli.js';
import { cursorIdeAdapter } from './cursor-ide.js';
import { geminiCliAdapter } from './gemini-cli.js';
import { openCodeAdapter } from './opencode.js';
import { piAgentAdapter } from './pi-agent.js';
export const ALL_ADAPTERS = [
    claudeCodeAdapter, codexCliAdapter, openCodeAdapter, geminiCliAdapter, cursorIdeAdapter,
    clineAdapter, rooCodeAdapter, piAgentAdapter, aiderAdapter,
];
export function getAdapter(id) {
    const adapter = ALL_ADAPTERS.find(adapter => adapter.id === id);
    if (!adapter)
        throw new RangeError('UNKNOWN_HARNESS');
    return adapter;
}
