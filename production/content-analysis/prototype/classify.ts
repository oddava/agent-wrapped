// Separates natural language from pasted code, logs, stack traces, diffs and harness-injected wrappers.
// Line-level heuristics, no model. Anything that is not confidently prose is dropped: a lost word is cheap,
// a counted line of someone's source code is not.

export type LineKind = 'prose' | 'fence' | 'indent' | 'stack' | 'diff' | 'log' | 'shell' | 'symbol' | 'markup' | 'blank';

export interface Split {
  prose: string[];
  kinds: Partial<Record<LineKind, number>>;
  proseChars: number;
  otherChars: number;
  wrapperBlocks: number;
}

// Harness wrappers carry text the human did not type (reminders, command echoes, IDE selections).
const WRAPPER = /<([a-z][a-z0-9]*(?:[-_][a-z0-9]+)+)(?:\s[^>]*)?>[\s\S]*?<\/\1>/g;
const STACK = /^\s*(?:at\s+[\w$.<>[\]]+\s*\(|at\s+\S+:\d+:\d+|Traceback \(most recent call last\)|File ".+", line \d+|\w+(?:Error|Exception|Panic)\b:|panic:|Caused by:|\.\.\. \d+ more$|#\d+\s+0x[0-9a-f]+)/;
const DIFF = /^(?:\+\+\+ |--- |@@ .* @@|diff --git |index [0-9a-f]+\.\.|[+-](?![+-])\S)/;
const LOG = /^\s*(?:\[?\d{4}-\d\d-\d\d[ T]\d\d:\d\d|\[?\d\d:\d\d:\d\d(?:\.\d+)?\]?\s|\[?(?:TRACE|DEBUG|INFO|WARN|WARNING|ERROR|FATAL)\]?[\s:])/;
const SHELL = /^\s*(?:[$#>%]|PS [A-Z]:\\[^>]*>|❯|➜)\s+\S/;
const MARKUP = /^\s*(?:<\/?[A-Za-z][\w:-]*(?:\s[^>]*)?\/?>|[{}[\]],?\s*$|"[\w-]+"\s*:|[\w-]+:\s*[|>]?$)/;
const SYMBOLS = /[{}()[\];=<>&|$#@\\*`^~]/g;
const CODEY_END = /[;{}]\s*$|=>\s*$|^\s*(?:import|export|const|let|var|function|def|class|return|if|for|while|public|private|fn|func|package|#include|SELECT|INSERT|UPDATE|CREATE)\b/;

function kindOf(line: string): LineKind {
  if (!line.trim()) return 'blank';
  if (/^(?: {4,}|\t)/.test(line)) return 'indent';
  if (STACK.test(line)) return 'stack';
  if (DIFF.test(line)) return 'diff';
  if (LOG.test(line)) return 'log';
  if (SHELL.test(line)) return 'shell';
  if (MARKUP.test(line)) return 'markup';
  if (CODEY_END.test(line)) return 'symbol';
  const visible = line.replace(/\s+/g, '');
  const symbols = visible.match(SYMBOLS)?.length ?? 0;
  if (visible.length >= 8 && symbols / visible.length > 0.15) return 'symbol';
  // A long run with no spaces is a blob (minified code, base64, a hash) rather than a sentence.
  if (/\S{60,}/.test(line)) return 'symbol';
  return 'prose';
}

export function splitProse(text: string): Split {
  const kinds: Split['kinds'] = {};
  let wrapperBlocks = 0;
  let otherChars = 0;
  const unwrapped = text.replace(WRAPPER, match => {
    wrapperBlocks++;
    otherChars += match.length;
    return '\n';
  });
  const prose: string[] = [];
  let proseChars = 0;
  let inFence = false;
  const lines = unwrapped.split(/\r?\n/);
  // Diff markers only count when several lines agree; a single "- item" is a bullet.
  let diffish = 0;
  for (const line of lines) if (DIFF.test(line)) diffish++;
  for (const line of lines) {
    if (/^\s*(?:```|~~~)/.test(line)) {
      inFence = !inFence;
      kinds.fence = (kinds.fence ?? 0) + 1;
      otherChars += line.length;
      continue;
    }
    let kind: LineKind = inFence ? 'fence' : kindOf(line);
    if (kind === 'diff' && diffish < 3) kind = 'prose';
    kinds[kind] = (kinds[kind] ?? 0) + 1;
    if (kind === 'prose') {
      // Inline code spans are identifiers or snippets, never words of the prompt.
      const cleaned = line.replace(/`[^`]*`/g, '\uE000');
      prose.push(cleaned);
      proseChars += cleaned.length;
    } else if (kind !== 'blank') {
      otherChars += line.length;
    }
  }
  return { prose, kinds, proseChars, otherChars, wrapperBlocks };
}
