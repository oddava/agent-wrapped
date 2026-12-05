import { obj } from './shared.js';

import { MAX_MESSAGE_BYTES } from '../../report/content/policy.js';
export { MAX_MESSAGE_BYTES };
const DEFERRED_BYTES = 16 * 1024 * 1024;

// Null denotes a text field omitted at the byte cap. Undefined denotes no prose field.
export type SourceText = string | null | undefined;
export function textParts(value: unknown, type?: 'text' | 'input_text' | 'output_text'): SourceText {
  if (typeof value === 'string') return value;
  if (!Array.isArray(value)) value = [value];
  const lines: string[] = [];
  let bytes = 0;
  for (const item of value as unknown[]) {
    const part = obj(item);
    if (part.thought || part.isMeta || part.synthetic || part.ignored ||
        (type ? part.type !== type :
          (Array.isArray(item) || (part.type !== undefined && part.type !== 'text')))) continue;
    const text = typeof item === 'string' && !type ? item : part.text;
    if (typeof text !== 'string' || !text) continue;
    bytes += Buffer.byteLength(text) + Number(lines.length > 0);
    if (bytes > MAX_MESSAGE_BYTES) return null;
    lines.push(text);
  }
  return lines.length ? lines.join('\n') : undefined;
}

/** Flags that keep a row's prose out of word stats. Parse threads keep these keys when they slim a record. */
export const CONTENT_EXCLUDED_FLAGS = ['isMeta', 'is_meta', 'isSynthetic', 'isCompactSummary', 'isVisibleInTranscriptOnly',
  'isSummary', 'summary', 'isReplay', 'is_replay', 'is_automated', 'isSubagent', 'isSubtask'] as const;

export function contentExcluded(...rows: Record<string, unknown>[]): boolean {
  return rows.some(row => CONTENT_EXCLUDED_FLAGS.some(flag => row[flag] === true));
}

// R2: tool arguments are read only to feed the open-vocabulary veto with path, file, host and address words. Fields
// whose name says they hold a path are taken whole (spaces included); other strings are scanned for path-shaped parts.
// Bodies (file contents, patches, prompts) are skipped, and every call is bounded.
const PATH_KEY = /path|file|dir|cwd|folder|root|target|dest|source|url|uri|host|cd$/i;
const BODY_KEY = /^(?:content|contents|new_?str(?:ing)?|old_?str(?:ing)?|text|body|data|code|prompt|description|message|edits?)$/i;
const TOOL_ARGUMENT_BUDGET = 64 * 1024;
export function toolArgumentText(value: unknown, visit: (text: string, kind: 'path' | 'text') => void): void {
  let budget = TOOL_ARGUMENT_BUDGET;
  const walk = (node: unknown, key: string, depth: number): void => {
    if (budget <= 0 || depth > 6 || node === null || node === undefined) return;
    if (typeof node === 'string') {
      if (!node || BODY_KEY.test(key)) return;
      const trimmed = node.trimStart();
      if ((trimmed.startsWith('{') || trimmed.startsWith('[')) && node.length <= TOOL_ARGUMENT_BUDGET) {
        try { walk(JSON.parse(node), key, depth + 1); return; } catch { /* not JSON: scan it as text */ }
      }
      const text = node.length > budget ? node.slice(0, budget) : node;
      budget -= text.length;
      visit(text, PATH_KEY.test(key) ? 'path' : 'text');
    } else if (Array.isArray(node)) {
      for (const item of node) walk(item, key, depth + 1);
    } else if (typeof node === 'object') {
      for (const [name, item] of Object.entries(node)) walk(item, name, depth + 1);
    }
  };
  walk(value, '', 0);
}

// Some formats reconcile patches, message roles or snapshots after reading. Hold only selected text
// under a fixed byte and entry cap until that adapter resolves the final message. Never spill.
export class DeferredContent {
  private readonly pending = new Map<string, { text: SourceText; bytes: number }>();
  private bytes = 0;
  constructor(private readonly onSkip: () => void) {}

  set(key: string, text: SourceText) {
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

  take(key: string): SourceText {
    const value = this.pending.get(key);
    this.set(key, undefined);
    return value?.text;
  }
}

