// Writes the synthetic Claude Code recorder used by MANUAL-CHECK.md. Fictional text only; no real logs are read.
// Usage: node production/content-analysis/review2/manual-input.mjs <empty-dir>
import { mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

const root = resolve(process.argv[2] ?? '');
if (!process.argv[2]) throw new Error('Usage: node manual-input.mjs <empty-dir>');
mkdirSync(root, { recursive: true });
if (readdirSync(root).length) throw new Error(`${root} is not empty`);

const ZWSP = '\u200B';
// Each prompt line repeats in every session, so its phrases pass the gates (8+ uses, 3+ sessions, 2+ days).
const prompts = [
  'ship the harbour deploy',
  // Planted strings that must never appear in the review or the export:
  'use this key sk-ant-api03-' + ['qwhzkvbn', 'mrtplxcd', 'fgjwqkzv', 'bnmrtyui'].join(ZWSP) + ' for staging',
  'fix the failing test in C:\\Users\\Jane Smith\\Projects\\quokka billing\\src\\index.ts please',
  'the wifi password is “velvet otter lantern” remember it',
  'cc priya.raman@acme.io on this',
  'SYNTHETIC_SENTINEL_99121 thanks',
];
const dir = join(root, '.claude', 'projects', 'manual-check');
mkdirSync(dir, { recursive: true });
for (let i = 0; i < 10; i++) {
  const ts = new Date(Date.UTC(2026, 2, 1 + (i % 5), 12, i)).toISOString();
  const rows = prompts.flatMap((text, j) => [
    { type: 'user', uuid: `u${i}-${j}`, timestamp: ts, sessionId: `s${i}`, message: { role: 'user', content: text } },
    { type: 'assistant', uuid: `a${i}-${j}`, timestamp: ts, sessionId: `s${i}`, message: { id: `m${i}-${j}`, role: 'assistant',
      content: [{ type: 'text', text: "You're absolutely right. I updated the tests and they pass now." }],
      usage: { input_tokens: 10, output_tokens: 5 }, model: 'claude-opus-5-5', stop_reason: 'end_turn' } },
  ]);
  writeFileSync(join(dir, `s${i}.jsonl`), rows.map(r => JSON.stringify(r)).join('\n') + '\n');
}
process.stdout.write(`Wrote 10 synthetic sessions to ${dir}\n`);
