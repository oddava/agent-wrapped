// A synthetic Claude Code recorder rich enough for the film's dialogue act (manners, apologies, catchphrases, "why",
// one-word prompts, confidence). Fictional text only; no real logs are read. Same record shape as
// production/content-analysis/review2/manual-input.mjs.
// Usage: node production/integration/tools/synth-logs.mjs <empty-dir>
import { mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

const root = resolve(process.argv[2] ?? '');
if (!process.argv[2]) throw new Error('Usage: node synth-logs.mjs <empty-dir>');
mkdirSync(root, { recursive: true });
if (readdirSync(root).length) throw new Error(`${root} is not empty`);

let s = 11;
const rnd = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
const pick = (a) => a[Math.floor(rnd() * a.length)];
const PROMPTS = [
  'please fix the failing build in the parser module',
  'thanks, that works',
  'why is the integration test still failing',
  'continue',
  'sorry, wrong file. please look at the router instead',
  'make sure the tests pass before you commit',
  'check the logs please and tell me why the job stopped',
  'why does the cache miss on the second run',
  'thanks for the quick fix',
  'continue',
  'please add a test for the empty input case',
  'can you explain why this retry loop never ends',
];
const REPLIES = [
  "You're absolutely right. I changed the parser and the build passes now.",
  'Great question. The retry loop never sees the reset signal.',
  'Sorry about that, I edited the wrong file. Fixed now.',
  'This is production ready.',
  'The test is still failing on the second case. Looking again.',
  "You're absolutely right, the router was the problem.",
  'I apologize for the confusion. The job stopped because the token expired.',
  'Done. All tests pass.',
];
const dir = join(root, '.claude', 'projects', 'synthetic-act');
mkdirSync(dir, { recursive: true });
const SESSIONS = 48;
for (let i = 0; i < SESSIONS; i++) {
  const day = 1 + Math.floor((i * 40) / SESSIONS); // ~40 days in March–April
  const hour = [10, 14, 16, 21, 22, 23, 1][i % 7];
  const base = Date.UTC(2026, 2, day, hour, Math.floor(rnd() * 50));
  const rows = [];
  const turns = 6 + Math.floor(rnd() * 6);
  for (let j = 0; j < turns; j++) {
    const ts = (k) => new Date(base + (j * 4 + k) * 60_000).toISOString();
    rows.push({ type: 'user', uuid: `u${i}-${j}`, timestamp: ts(0), sessionId: `s${i}`, message: { role: 'user', content: pick(PROMPTS) } });
    rows.push({ type: 'assistant', uuid: `a${i}-${j}`, timestamp: ts(1), sessionId: `s${i}`, message: { id: `m${i}-${j}`, role: 'assistant',
      content: [{ type: 'text', text: pick(REPLIES) }], usage: { input_tokens: 900, output_tokens: 300 }, model: 'claude-opus-5-5', stop_reason: 'end_turn' } });
  }
  writeFileSync(join(dir, `s${i}.jsonl`), rows.map((r) => JSON.stringify(r)).join('\n') + '\n');
}
process.stdout.write(`Wrote ${SESSIONS} synthetic sessions to ${dir}\n`);
