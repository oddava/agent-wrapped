// Synthetic prompt/response corpus. Every string here was written for this prototype; no real log was read.
// Secret-shaped values are assembled at runtime from a seeded PRNG so that this source file contains no
// literal key-shaped strings (which would also trip push-protection scanners).

import type { TextRecord } from './analyzer.ts';

export function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

type R = () => number;
const pick = <T>(r: R, list: readonly T[]): T => list[Math.floor(r() * list.length)]!;
const chars = (r: R, alphabet: string, n: number) => Array.from({ length: n }, () => alphabet[Math.floor(r() * alphabet.length)]).join('');
const AZ09 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
const az09 = 'abcdefghijklmnopqrstuvwxyz0123456789';
const b62 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
const hex = '0123456789abcdef';

/** Fake secrets, built at runtime. Each has a label so the redaction test can report caught/missed by kind. */
export function fakeSecrets(r: R): Array<{ kind: string; value: string }> {
  const j = (s: string) => Buffer.from(s).toString('base64url');
  return [
    { kind: 'anthropic-key', value: ['sk', 'ant', 'api03', chars(r, b62 + '_-', 80)].join('-') },
    { kind: 'openai-key', value: ['sk', 'proj', chars(r, b62 + '_-', 48)].join('-') },
    { kind: 'aws-access-key', value: 'AK' + 'IA' + chars(r, AZ09, 16) },
    { kind: 'github-token', value: 'gh' + 'p_' + chars(r, b62, 36) },
    { kind: 'github-pat', value: 'github' + '_pat_' + chars(r, b62 + '_', 82) },
    { kind: 'gitlab-token', value: 'gl' + 'pat-' + chars(r, b62 + '_-', 20) },
    { kind: 'slack-token', value: 'xo' + 'xb-' + chars(r, '0123456789', 12) + '-' + chars(r, b62, 24) },
    { kind: 'stripe-key', value: 'sk' + '_live_' + chars(r, b62, 24) },
    { kind: 'google-api-key', value: 'AI' + 'za' + chars(r, b62 + '_-', 35) },
    { kind: 'npm-token', value: 'np' + 'm_' + chars(r, b62, 36) },
    { kind: 'jwt', value: [j('{"alg":"HS256","typ":"JWT"}'), j(`{"sub":"${chars(r, az09, 10)}","iat":1767225600}`), chars(r, b62 + '_-', 43)].join('.') },
    { kind: 'private-key', value: '-----BEGIN ' + 'RSA PRIVATE KEY-----\n' + chars(r, b62 + '+/', 64) + '\n-----END RSA PRIVATE KEY-----' },
    { kind: 'url-credentials', value: `postgres://admin:${chars(r, b62, 14)}@db.internal:5432/app` },
    { kind: 'bearer', value: 'Bearer ' + chars(r, b62 + '._-', 40) },
    { kind: 'assignment', value: `API_KEY=${chars(r, b62, 32)}` },
    { kind: 'password-prose', value: `password is ${chars(r, b62, 6)}${chars(r, '0123456789', 3)}!` },
    { kind: 'high-entropy', value: chars(r, b62, 40) },
    { kind: 'hex-secret', value: chars(r, hex, 64) },
    { kind: 'email', value: `${chars(r, 'abcdefghijklmnopqrstuvwxyz', 7)}.${chars(r, 'abcdefghijklmnopqrstuvwxyz', 5)}@example.com` },
    { kind: 'ipv4', value: `10.${Math.floor(r() * 255)}.${Math.floor(r() * 255)}.${Math.floor(r() * 255)}` },
    { kind: 'uuid', value: [8, 4, 4, 4, 12].map(n => chars(r, hex, n)).join('-') },
    { kind: 'windows-path', value: `C:\\Users\\${pick(r, ['jdoe', 'mira', 'k.tanaka'])}\\src\\acme-billing\\index.ts` },
    { kind: 'posix-path', value: `/home/${pick(r, ['jdoe', 'mira'])}/work/acme-billing/src/server.ts` },
    { kind: 'url', value: `https://grafana.${pick(r, ['acme', 'initech'])}.internal/d/${chars(r, az09, 8)}` },
    { kind: 'phone', value: `+1 415 ${chars(r, '23456789', 3)} ${chars(r, '0123456789', 4)}` },
    { kind: 'card-number', value: '4111 1111 1111 1111' },
    { kind: 'hostname', value: `build-${chars(r, az09, 4)}.corp.acme.io` },
  ];
}

const THINGS = ['auth middleware', 'parser', 'login form', 'migration script', 'cache layer', 'settings page', 'build',
  'router', 'test suite', 'api client', 'retry logic', 'date picker', 'upload flow', 'search index', 'navbar'];
const VERBS = ['refactor', 'fix', 'simplify', 'rename', 'split', 'document', 'test', 'clean up'];

const PROMPTS: Array<(r: R) => string> = [
  r => `please fix the failing test in the ${pick(r, THINGS)}`,
  r => `why is the ${pick(r, THINGS)} still failing`,
  r => `ok now ${pick(r, VERBS)} the ${pick(r, THINGS)}`,
  () => 'continue', () => 'yes', () => 'go ahead', () => 'keep going', () => 'ok', () => 'ok continue', () => 'next',
  () => 'thanks, that works', () => 'perfect, thank you', () => 'nice work 🔥', () => 'lgtm 🚀 ship it',
  r => `wtf why did you delete the ${pick(r, THINGS)}`, () => 'ffs revert that', () => 'no no no, that\'s wrong',
  () => 'ugh, same error again', () => 'damn. ok try again', () => 'THIS IS STILL NOT WORKING', () => 'why???', () => 'seriously?! it was working yesterday', () => 'hmm... ok',
  () => 'make sure you run the tests before you commit',
  r => `don't touch the ${pick(r, THINGS)}, just fix the ${pick(r, THINGS)}`,
  r => `can you add tests for the ${pick(r, THINGS)} please`,
  () => 'hmm :) let\'s try a different approach', () => 'sorry, my bad, I meant the other file',
  () => 'think hard about this one. step by step', () => 'be concise', () => 'actually, do it the simple way',
  r => `here is the error, why\n\`\`\`\nTypeError: Cannot read properties of undefined (reading 'map')\n    at render (${pick(r, ['App', 'List'])}.tsx:42:17)\n    at processChild (react-dom.js:3990:14)\n\`\`\``,
  r => `the deploy failed, logs below:\n2026-03-04 02:13:55 ERROR worker crashed\n2026-03-04 02:13:56 INFO restarting\n[WARN] retry ${Math.floor(r() * 9)}`,
  () => 'apply this:\n--- a/src/app.ts\n+++ b/src/app.ts\n@@ -1,3 +1,3 @@\n-const x = 1;\n+const x = 2;\n console.log(x);',
  () => '    function add(a, b) {\n        return a + b;\n    }\nwhy does this return a string',
  () => 'почему опять не работает', () => 'пожалуйста, почини тесты. спасибо', () => 'bitte die Tests reparieren, danke',
  () => '为什么测试还是失败了', () => 'テストがまだ失敗しています、直してください。ありがとう', () => 'por favor arregla el build, gracias',
  () => 'merci, c\'est parfait', () => '왜 안 돼요',
  () => 'update the Zephyrine dashboard copy', () => 'the Zephyrine export is slow again',      // capitalized codename
  () => 'quokkadb migration is broken again', () => 'rerun the quokkadb seed',                   // lowercase codename (honest leak case)
  () => 'use the moonquill approach from last week',                                             // rare private phrase
];

const LONG_PARAGRAPH = 'We need the importer to accept both formats, keep the old behaviour behind a flag, and log a warning when the legacy path runs. Keep the public API stable. Do not rename exported functions. Add tests for empty input, huge input and malformed rows, and make sure the error messages stay readable. ';

const REPLIES: Array<(r: R) => string> = [
  r => `You're absolutely right! I ${pick(r, ['broke', 'missed', 'renamed'])} the ${pick(r, THINGS)}. Let me fix that.`,
  r => `I apologize for the confusion. Let me check the ${pick(r, THINGS)} again.`,
  () => 'Perfect! All tests pass now. ✅',
  r => `Great question! The issue is that the ${pick(r, THINGS)} reads stale state.`,
  () => 'I see the issue. The handler runs before the config loads.',
  () => 'Now let me run the tests.',
  () => 'The implementation is now production-ready and comprehensive. 🎉',
  r => `I'll update the ${pick(r, THINGS)}:\n\`\`\`ts\nexport function load(input: string) {\n  return JSON.parse(input);\n}\n\`\`\``,
  () => 'Good catch. You\'re right, that path is never reached.',
  () => 'Done. The build is green.',
];

export interface CorpusOptions {
  seed: number; sessions: number; year?: number; secretRate?: number; pasteRate?: number;
  /** Share of prompts that get 3-8 pseudo-words from a ~1M-word long-tail vocabulary (stresses the bounded counters). */
  longTail?: number;
  sessionPrefix?: string;
}

const SYL = ['ka', 'lo', 'mi', 'zu', 're', 'ten', 'bor', 'vi', 'sha', 'qua', 'nel', 'dro', 'pim', 'gax', 'ul', 'fen', 'tor', 'yas', 'wem', 'cri'];
function pseudoWord(r: R): string {
  // Zipf-ish: small ids are common, the tail is long (≈ 20^4 + 20^3 + 20^2 distinct words).
  const id = Math.floor(1 / (r() + 1e-6)) % 168_400;
  let n = id;
  let word = '';
  do { word += SYL[n % 20]; n = Math.floor(n / 20); } while (n > 0);
  return word;
}

/** Yields records grouped by session, in time order within a session. */
export function* generate(options: CorpusOptions): Generator<TextRecord> {
  const r = rng(options.seed);
  const year = options.year ?? 2026;
  const start = Date.UTC(year, 0, 1);
  const span = Date.UTC(year + 1, 0, 1) - start;
  for (let s = 0; s < options.sessions; s++) {
    const session = `${options.sessionPrefix ?? "s"}${s}`;
    // Night-skewed hours so the hour histograms have shape.
    const day = Math.floor(r() * 365);
    const hour = r() < 0.35 ? 21 + Math.floor(r() * 6) : 9 + Math.floor(r() * 12);
    let ts = start + day * 86_400_000 + (hour % 24) * 3_600_000 + Math.floor(r() * 3_600_000);
    if (ts >= start + span) ts = start + span - 3_600_000;
    const prompts = 2 + Math.floor(r() ** 2 * 40);
    const secrets = fakeSecrets(r);
    for (let p = 0; p < prompts; p++) {
      let text = pick(r, PROMPTS)(r);
      if (r() < (options.secretRate ?? 0.01)) text += ` use ${pick(r, secrets).value} for this`;
      if (r() < (options.pasteRate ?? 0.08)) {
        const lines = 20 + Math.floor(r() * 150);
        text += '\n```\n' + Array.from({ length: lines }, (_, i) => `  const v${i} = await fetchThing(${i}, { retries: ${i % 4} });`).join('\n') + '\n```';
      }
      if (r() < 0.01) text = LONG_PARAGRAPH.repeat(2 + Math.floor(r() * 8));
      if (r() < (options.longTail ?? 0)) text += ' ' + Array.from({ length: 3 + Math.floor(r() * 6) }, () => pseudoWord(r)).join(' ');
      yield { ts, session, role: 'user', text };
      ts += 20_000 + Math.floor(r() * 400_000);
      const replies = 1 + Math.floor(r() * 3);
      for (let k = 0; k < replies; k++) {
        yield { ts, session, role: 'agent', text: pick(r, REPLIES)(r) };
        ts += 5_000 + Math.floor(r() * 60_000);
      }
    }
  }
}
