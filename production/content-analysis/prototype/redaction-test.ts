// Redaction corpus: fake secrets in several contexts (must be caught), benign developer prose (must survive),
// and known-limit cases we expect to miss (reported honestly, not hidden).
// "Caught" means: after splitProse + redact, no 8-character window of the secret survives in any prose line.
import { writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { fakeSecrets, rng } from './corpus.ts';
import { splitProse } from './classify.ts';
import { redact, redactBlocks } from './redact.ts';

const here = dirname(fileURLToPath(import.meta.url));

function survivors(text: string): string {
  return splitProse(redactBlocks(text).text).prose.map(line => redact(line).text).join('\n');
}
function leaked(secret: string, output: string): boolean {
  const core = secret.replace(/\s+/g, ' ');
  for (let i = 0; i + 8 <= core.length; i += 4) {
    const window = core.slice(i, i + 8);
    if (/[A-Za-z0-9]{3}/.test(window) && output.includes(window)) return true;
  }
  return false;
}

const CONTEXTS: Array<[string, (s: string) => string]> = [
  ['prose-middle', s => `here is the key ${s} so use it for the test`],
  ['line-start', s => `${s} is what the dashboard shows`],
  ['quoted', s => `set it to "${s}", thanks`],
  ['trailing-punct', s => `the value was ${s}.`],
  ['env-line', s => `export SERVICE_TOKEN=${s}`],
  ['json-ish', s => `{"token": "${s}"}`],
  ['code-fence', s => `look:\n\`\`\`\nconst k = '${s}';\n\`\`\`\nwhy does it fail`],
  ['inline-code', s => `try \`${s}\` again`],
];

const r = rng(42);
const positives: Array<{ kind: string; context: string; caught: boolean }> = [];
for (let round = 0; round < 4; round++) {
  for (const { kind, value } of fakeSecrets(r)) {
    for (const [context, wrap] of CONTEXTS) {
      positives.push({ kind, context, caught: !leaked(value, survivors(wrap(value))) });
    }
  }
}

// Held-out formats: no dedicated rule exists for these, so only the generic rules (assignment, entropy, hex) can
// catch them. This is the honest recall number; the one above is partly circular (same author wrote rules and data).
const c = (alphabet: string, n: number) => Array.from({ length: n }, () => alphabet[Math.floor(r() * alphabet.length)]).join('');
const B62 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
const HEX = '0123456789abcdef';
const heldOut = () => [
  { kind: 'twilio-like', value: 'S' + 'K' + c(HEX, 32) },
  { kind: 'sendgrid-like', value: 'S' + 'G.' + c(B62 + '_-', 22) + '.' + c(B62 + '_-', 43) },
  { kind: 'azure-storage-like', value: c(B62 + '+/', 86) + '==' },
  { kind: 'huggingface-like', value: 'h' + 'f_' + c(B62, 34) },
  { kind: 'datadog-like', value: c(HEX, 32) },
  { kind: 'shopify-like', value: 'shp' + 'at_' + c(HEX, 32) },
  { kind: 'digitalocean-like', value: 'do' + 'p_v1_' + c(HEX, 64) },
  { kind: 'discord-like', value: c(B62, 24) + '.' + c(B62 + '_-', 6) + '.' + c(B62 + '_-', 27) },
  { kind: 'short-api-key-16', value: c(B62, 16) },
  { kind: 'base32-totp-seed', value: c('ABCDEFGHIJKLMNOPQRSTUVWXYZ234567', 32) },
];
const heldOutRows: Array<{ kind: string; context: string; caught: boolean }> = [];
for (let round = 0; round < 4; round++) {
  for (const { kind, value } of heldOut()) {
    for (const [context, wrap] of CONTEXTS) heldOutRows.push({ kind, context, caught: !leaked(value, survivors(wrap(value))) });
  }
}

const NEGATIVES = [
  'please fix the login form', 'use v2.0 of the api', 'and/or both work', 'the 3 tests failed again',
  'it is 10:30 here, keep going', 'I like C++ and C# equally', 'ratio is 3:1', 'bump it to version 1.2.3',
  'TODO: fix the flaky retry', 'see section 4.2 of the spec', 'e.g. this one', 'thanks, that works perfectly',
  'why is the build still failing', 'make sure the tests pass before you commit', 'no no no, revert that',
  'the button should be 44px tall', 'port it to TypeScript', 'rename getUserById to findUser',
  'it returns undefined instead of null', 'use the left/right arrow keys', 'set the timeout to 30s',
  'the 404 page looks broken on mobile', 'what does 2>&1 do', 'it costs $20/month', 'merge main into feature',
  'почему опять не работает', '为什么测试还是失败了', 'テストがまだ失敗しています', 'bitte die Tests reparieren, danke',
  'ok :) continue', 'lgtm 🚀 ship it', 'is it O(n log n) or O(n^2)', 'between 9 and 5 on weekdays',
  'the hash should be sha256 not md5', 'run npm test then npm run build', 'the HTTP 500 comes from the proxy',
  'ask the user for their email first', 'Store the API key in an env var, never in code',
  'the token expires after 15 minutes', 'my password manager handles it',
];
const negatives = NEGATIVES.map(text => {
  const out = survivors(text);
  const changed = out !== text.replace(/`[^`]*`/g, '') && out !== text;
  return { text, falsePositive: changed, cause: out.trim() === '' ? 'whole line classified as code' : 'redaction rule', survived: out };
});

// Known limits: things a regex pass cannot know are private. Reported, never claimed as covered.
const KNOWN_LIMITS = [
  { kind: 'person-name', text: 'ask Priya Raman to review the auth change', secret: 'Priya Raman' },
  { kind: 'lowercase-codename', text: 'the quokkadb seed is broken', secret: 'quokkadb' },
  { kind: 'street-address', text: 'ship it to 742 Evergreen Terrace, Springfield', secret: 'Evergreen Terrace' },
  { kind: 'low-entropy-password-prose', text: 'the wifi one is bananas forever', secret: 'bananas forever' },
  { kind: 'spaced-out-key', text: 'key is a b c 1 2 3 x y z 9 8 7 q w e', secret: 'a b c 1 2 3 x y z' },
  { kind: 'customer-name', text: 'Initech wants the export by friday', secret: 'Initech' },
  { kind: 'health-detail', text: 'I am off tomorrow for my chemo appointment', secret: 'chemo appointment' },
];
const limits = KNOWN_LIMITS.map(c => ({ kind: c.kind, missedByRegex: survivors(c.text).includes(c.secret) }));

const byKind: Record<string, { caught: number; total: number; missedContexts: string[] }> = {};
for (const p of positives) {
  const row = byKind[p.kind] ??= { caught: 0, total: 0, missedContexts: [] };
  row.total++;
  if (p.caught) row.caught++;
  else if (!row.missedContexts.includes(p.context)) row.missedContexts.push(p.context);
}
const caught = positives.filter(p => p.caught).length;
const fps = negatives.filter(n => n.falsePositive);
const result = {
  positives: { total: positives.length, caught, missed: positives.length - caught, recall: Math.round(caught / positives.length * 1000) / 1000 },
  negatives: { total: negatives.length, falsePositives: fps.length, examples: fps.map(n => ({ text: n.text, cause: n.cause, survived: n.survived.replace(//g, '⟦redacted⟧') })) },
  byKind,
  heldOut: (() => {
    const caughtH = heldOutRows.filter(p => p.caught).length;
    const kinds: Record<string, string> = {};
    for (const p of heldOutRows) { const k = kinds[p.kind] ?? '0/0'; const [a, b] = k.split('/').map(Number); kinds[p.kind] = `${a! + (p.caught ? 1 : 0)}/${b! + 1}`; }
    return { total: heldOutRows.length, caught: caughtH, recall: Math.round(caughtH / heldOutRows.length * 1000) / 1000, byKind: kinds };
  })(),
  knownLimits: limits,
};
mkdirSync(join(here, 'results'), { recursive: true });
writeFileSync(join(here, 'results', 'redaction.json'), JSON.stringify(result, null, 2) + '\n');
console.log(JSON.stringify(result.positives), JSON.stringify({ negatives: result.negatives.total, falsePositives: result.negatives.falsePositives }));
for (const [kind, row] of Object.entries(byKind)) if (row.caught < row.total) console.log('  missed', kind, row.caught + '/' + row.total, row.missedContexts.join(','));
console.log('held-out', JSON.stringify(result.heldOut));
for (const n of result.negatives.examples) console.log('  FP:', n.text, '→', n.survived);
console.log('  known limits:', limits.map(l => `${l.kind}:${l.missedByRegex ? 'missed' : 'caught'}`).join(' '));

// End-to-end: repeat every positive and held-out secret across 30 sessions and 30 days (far past every gate)
// and check that no 8-character window of any secret reaches the aggregate JSON, open vocabulary included.
import { ContentAnalyzer } from './analyzer.ts';
const e2e = new ContentAnalyzer();
const planted: string[] = [];
const r2 = rng(99);
const pool = [...fakeSecrets(r2), ...heldOut()];
for (const { value } of pool) planted.push(value);
for (let s = 0; s < 30; s++) {
  for (const value of planted) {
    for (const [, wrap] of CONTEXTS) e2e.add({ ts: Date.UTC(2026, 0, 1 + s, 12), session: `e${s}`, role: 'user', text: wrap(value) });
  }
}
const e2eJson = JSON.stringify(e2e.finish());
const e2eLeaks = planted.filter(value => leaked(value, e2eJson));
const e2eResult = { secretsPlanted: planted.length, repetitions: 30 * CONTEXTS.length, leakedIntoAggregate: e2eLeaks.length };
const saved = JSON.parse((await import('node:fs')).readFileSync(join(here, 'results', 'redaction.json'), 'utf8'));
saved.endToEnd = e2eResult;
writeFileSync(join(here, 'results', 'redaction.json'), JSON.stringify(saved, null, 2) + '\n');
console.log('end-to-end', JSON.stringify(e2eResult));
