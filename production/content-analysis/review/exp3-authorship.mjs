// Review experiment 3: authorship edge cases through real adapters. Synthetic fixtures only.
// Usage: node exp3-authorship.mjs <scratch-dir>
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { ContentAnalyzer } from './build/src/analytics/content/analyzer.js';
import { discoverRecorders } from './build/src/ingest/discovery.js';
import { ingestApprovedCandidates } from './build/src/ingest/pipeline.js';

const scratch = process.argv[2];
const ts = '2026-03-01T12:00:00.000Z';
const jsonl = rows => rows.map(r => JSON.stringify(r)).join('\n') + '\n';

async function probe(label, files) {
  const root = mkdtempSync(join(scratch, 'auth-'));
  const input = join(root, 'input');
  for (const [path, text] of Object.entries(files)) {
    mkdirSync(dirname(join(input, path)), { recursive: true });
    writeFileSync(join(input, path), text);
  }
  const staging = join(root, 'staging');
  mkdirSync(staging);
  const { locations } = await discoverRecorders({ year: 2026, timezone: 'UTC', customInputDir: input, homeDir: root, env: {} });
  const a = new ContentAnalyzer({ timezone: 'UTC' });
  await ingestApprovedCandidates({ year: 2026, timezone: 'UTC', locations, approvedCandidateIds: locations.map(l => l.candidateId),
    stagingDir: staging, content: a });
  const c = a.finish();
  const total = id => c.lexicon.find(r => r.id === id)?.total ?? 0;
  console.log(`${label.padEnd(58)} user records=${c.receipt.recordsSeen.user} agent records=${c.receipt.recordsSeen.agent}` +
    ` | user 'why'=${total('why')} user 'please'=${total('please')} wrappers=${c.receipt.harnessWrapperBlocksDropped}`);
  rmSync(root, { recursive: true, force: true });
}

// Aider: the assistant reply contains a markdown H4 heading. The .md format uses "#### " for user input.
await probe('aider: assistant reply with "#### " heading', {
  'proj/.aider.chat.history.md': [
    '# aider chat started at 2026-03-01 12:00:00', '',
    '#### fix the login bug', '',
    'Here is the plan.', '',
    '#### Why this happens',
    'The session token expires early.', '',
    '#### Why the fix works',
    'We refresh it before use.', '',
  ].join('\n'),
});

// Codex legacy (no event_msg user_message): AGENTS.md wrapper uses an UPPERCASE tag WRAPPER does not match.
const codex = (type, payload) => ({ type, timestamp: ts, payload });
await probe('codex legacy: <INSTRUCTIONS> AGENTS.md block as user turn', {
  'rollout-legacy.jsonl': jsonl([
    codex('session_meta', { id: 'legacy-1', cwd: '/repo' }),
    codex('response_item', { type: 'message', role: 'user', content: [{ type: 'input_text',
      text: '# AGENTS.md instructions for /repo\n\n<INSTRUCTIONS>\nPlease always run the quokka ledger tests. Please ask why before deleting.\n</INSTRUCTIONS>' }] }),
    codex('response_item', { type: 'message', role: 'user', content: [{ type: 'input_text',
      text: '<environment_context>\n  <cwd>/repo</cwd>\n</environment_context>' }] }),
    codex('response_item', { type: 'message', role: 'user', content: [{ type: 'input_text', text: 'fix the build' }] }),
  ]),
});
await probe('codex legacy control: lowercase <user_instructions>', {
  'rollout-legacy.jsonl': jsonl([
    codex('session_meta', { id: 'legacy-2', cwd: '/repo' }),
    codex('response_item', { type: 'message', role: 'user', content: [{ type: 'input_text',
      text: '<user_instructions>\nPlease always run the quokka ledger tests. Please ask why before deleting.\n</user_instructions>' }] }),
    codex('response_item', { type: 'message', role: 'user', content: [{ type: 'input_text', text: 'fix the build' }] }),
  ]),
});

// Claude Code: harness-written interrupt markers and bash-mode output in user rows.
const cc = (uuid, type, content, extra = {}) => ({ uuid, type, timestamp: ts, sessionId: 'cc', message: { role: type, content }, ...extra });
await probe('claude: "[Request interrupted by user]" text row', {
  '.claude/projects/p/cc.jsonl': jsonl([
    cc('1', 'user', 'fix the flaky test'),
    cc('2', 'user', [{ type: 'text', text: '[Request interrupted by user for tool use]' }]),
    cc('3', 'user', '<bash-input>git status</bash-input>'),
    cc('4', 'user', '<bash-stdout>why is this file staged? please commit</bash-stdout><bash-stderr></bash-stderr>'),
  ]),
});
// Claude Code: a stray closing tag inside bash stdout ends the wrapper early.
await probe('claude: bash-stdout containing a literal </bash-stdout>', {
  '.claude/projects/p/cc.jsonl': jsonl([
    cc('1', 'user', '<bash-stdout>cat notes.txt prints </bash-stdout> then: why why why please please</bash-stdout><bash-stderr></bash-stderr>'),
  ]),
});
