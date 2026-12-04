import assert from 'node:assert/strict';
import { test } from 'node:test';
import { fakeSecrets, rng } from './content-corpus.js';
import { splitProse } from '../src/analytics/content/classify.js';
import { normalizeContentText, redact, redactBlocks } from '../src/report/content/redact.js';
import { ContentAnalyzer } from '../src/analytics/content/analyzer.js';
import { validateContentChapter } from '../src/report/validators.js';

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

test('ported redaction corpus meets its regression floors', t => {
  const caught = positives.filter(p => p.caught).length;
  const held = heldOutRows.filter(p => p.caught).length;
  const falsePositives = negatives.filter(n => n.falsePositive).length;
  t.diagnostic(`positives ${caught}/${positives.length}, held-out ${held}/${heldOutRows.length}, false positives ${falsePositives}/${negatives.length}, known limits ${limits.filter(l => l.missedByRegex).length}/${limits.length} missed`);
  assert.equal(caught, positives.length);
  assert.ok(held >= 296);
  assert.ok(falsePositives <= 1);
});

test('review probes redact format splits, letter-only credentials, assignments, and rooted paths with spaces', () => {
  const parts = ['qwhzkvbn', 'mrtplxcd', 'fgjwqkzv', 'bnmrtyui'];
  for (const format of ['\u200b', '\u200c', '\u200d', '\u2060', '\u00ad', '\ufeff', '\u202e', '\u{e0061}', '\ufe0f']) {
    const anth = ['sk', 'ant', 'api03', parts.join(format)].join('-');
    const github = 'gh' + 'p_' + parts.join(format);
    for (const secret of [anth, github, `jane${format}doe@example.com`]) {
      assert.ok(!leaked(secret.replaceAll(format, ''), survivors(`please use ${secret} to test`)));
    }
  }
  for (const secret of [parts.slice(0, 3).join(''), parts.join('').toUpperCase(), 'sig=abc', 'token=!x',
    'key="two words"', 'secret=short', 'password=abc', 'auth=abc']) {
    assert.ok(!survivors(`please use ${secret} to test`).includes(secret));
  }
  for (const input of ['C:\\Users\\Jane Smith\\OneDrive - Acme Corp\\quokka billing\\src.ts',
    '\\\\server\\SharePoint - Acme Corp\\quokka billing\\src.ts', 'file:///home/jane/My Folder/quokka billing/src.ts',
    '~/My Folder/quokka billing/src.ts', '/home/jane/My Folder/quokka billing/src.ts']) {
    const after = survivors(`please use ${input}. Check the parser.`);
    assert.ok(!/quokka|billing|acme|jane/i.test(after));
  }
});

// End-to-end: repeat every positive and held-out secret across 30 sessions and 30 days (far past every gate)
// and check that no 8-character window of any secret reaches the aggregate JSON, open vocabulary included.
test('37 planted secrets stay out of the aggregate after 240 repetitions each', t => {
  const e2e = new ContentAnalyzer();
  const planted = [...fakeSecrets(rng(99)), ...heldOut()].map(row => row.value);
  for (let s = 0; s < 30; s++) {
    for (const value of planted) {
      for (const [, wrap] of CONTEXTS) e2e.add({ ts: Date.UTC(2026, 0, 1 + s, 12), session: `e${s}`, role: 'user', text: wrap(value) });
    }
  }
  const json = JSON.stringify(validateContentChapter(e2e.finish()));
  const leaks = planted.filter(value => leaked(value, json));
  t.diagnostic(`${leaks.length}/${planted.length} secrets leaked after ${30 * CONTEXTS.length} repetitions each`);
  assert.equal(leaks.length, 0);
});

// PRIVACY-REVIEW H2: format characters (ZWSP, ZWNJ, ZWJ, WJ, SHY, BOM, bidi, tag, variation selectors) inserted every
// four characters into every planted secret. They are deleted before redaction, so each secret is caught whole.
// RE-REVIEW R3 adds default-ignorable characters outside \p{Cf}: CGJ, the Hangul fillers, the Khmer inherent vowels,
// a Mongolian selector, plus U+2800 BRAILLE PATTERN BLANK.
const FORMAT_CHARS = ['\u200b', '\u200c', '\u200d', '\u2060', '\u00ad', '\ufeff', '\u202e', '\u2066', '\u{e0061}', '\ufe0f', '\ufe00',
  '\u034f', '\u115f', '\u1160', '\u3164', '\uffa0', '\u17b4', '\u17b5', '\u180b', '\u2800'];
const splitWith = (value: string, format: string) => (value.match(/[\s\S]{1,4}/g) ?? []).join(format);

test('format-character splits of all 37 planted secrets are redacted and never reach the aggregate', t => {
  const planted = [...fakeSecrets(rng(99)), ...heldOut()].map(row => row.value);
  assert.equal(planted.length, 37);
  let misses = 0;
  for (const format of FORMAT_CHARS) {
    for (const value of planted) {
      for (const [, wrap] of CONTEXTS) if (leaked(value, survivors(wrap(splitWith(value, format))))) misses++;
    }
  }
  t.diagnostic(`${misses}/${FORMAT_CHARS.length * planted.length * CONTEXTS.length} format-split cases survived redaction`);
  const e2e = new ContentAnalyzer();
  for (let s = 0; s < 12; s++) {
    for (const format of FORMAT_CHARS) {
      for (const value of planted) {
        e2e.add({ ts: Date.UTC(2026, 0, 1 + s, 12), session: `f${s}`, role: 'user', text: `here is the key ${splitWith(value, format)} so use it` });
      }
    }
  }
  const chapter = validateContentChapter(e2e.finish());
  const json = JSON.stringify(chapter);
  const open = JSON.stringify(chapter.private ?? {});
  const leaks = planted.filter(value => leaked(value, json) || leaked(value.toLowerCase(), open));
  assert.deepEqual(leaks, []);
  // Measured against the redaction-only recall: the format split must not do worse than the clean secret.
  const clean = planted.flatMap(value => CONTEXTS.map(([, wrap]) => leaked(value, survivors(wrap(value))))).filter(Boolean).length;
  assert.ok(misses <= clean * FORMAT_CHARS.length, `${misses} format-split misses against ${clean} clean misses`);
});

test('complete RGI emoji sequences keep their joiners while stray format characters are deleted', () => {
  assert.equal(normalizeContentText('a\u200bb\u00adc\ufe0fd'), 'abcd');
  assert.equal(normalizeContentText('❤️ 👨‍💻 🏴󠁧󠁢󠁳󠁣󠁴󠁿'), '❤️ 👨‍💻 🏴󠁧󠁢󠁳󠁣󠁴󠁿');
  assert.equal(normalizeContentText('ab\u200d😀cd'), 'ab😀cd');
  assert.equal(normalizeContentText('🏴\u{e0071}\u{e0075}\u{e006f}\u{e006b}\u{e006b}\u{e0061}\u{e007f}'), '🏴');
  const analyzer = new ContentAnalyzer();
  for (let s = 0; s < 4; s++) analyzer.add({ ts: Date.UTC(2026, 2, 1 + s, 12), session: `e${s}`, role: 'user', text: 'thanks ❤️ 👨‍💻 ✔️' });
  const emoji = validateContentChapter(analyzer.finish()).emoji.user.map(row => row.emoji);
  assert.deepEqual(emoji.sort(), ['✔️', '❤️', '👨‍💻'].sort());
});

// PRIVACY-REVIEW M1: the reviewer's letters-only probes, plus long English words as an over-redaction diagnostic.
test('letters-only secrets and sensitive query values are redacted; ordinary words under 16 letters are not', t => {
  for (const probe of ['login as deploy with password qwhzkvbnmrtplxcdfgjwqkzv now', 'the recovery code\nQWHZKVBNMRTPLXCDFGJWQKZVBNMRTYUI',
    'fetch auth.acmecorp.io/reset?sig=zxqvbnmlkjhgfdsapoiu again', 'retry with token=Hello world', 'the key = "two words" here',
    'the wifi password is "correct horse battery staple" remember it', "the vault passphrase is 'moss lantern'"]) {
    const after = survivors(probe);
    assert.doesNotMatch(after, /qwhzkvbn|QWHZKVBN|zxqvbnml|Hello|two words|horse|staple|moss|lantern/, probe);
  }
  const words = ['internationalization', 'responsibilities', 'characterization', 'incomprehensible', 'misunderstanding',
    'unconstitutional', 'straightforwardly', 'counterproductive', 'disproportionately', 'uncharacteristically',
    'telecommunications', 'acknowledgements', 'representational', 'indistinguishable', 'interoperability', 'containerization'];
  const redacted = words.filter(word => redact(`we discussed ${word} today`).hits);
  t.diagnostic(`${redacted.length}/${words.length} long English words over-redacted: ${redacted.join(', ')}`);
  for (const word of ['troubleshooting', 'implementation', 'authentication', 'recommendations', 'parallelization']) {
    assert.equal(redact(`we discussed ${word} today`).hits, null, word);
  }
});

// PRIVACY-REVIEW H3: the reviewer's path probes, including the OneDrive for Business layout and line-start paths.
test('the reviewer path probes leave no directory, user or employer name in redaction survivors', () => {
  for (const input of [
    String.raw`fix the failing test in C:\Users\Jane Smith\Projects\quokka billing\src\index.ts please`,
    String.raw`open C:\Users\Jane Smith\Documents\zephyr ledger\notes.md and summarize`,
    String.raw`C:\Users\jane\OneDrive - Acme Corp\Projects\quokka\src\app.ts has a type error`,
    String.raw`the test in C:\Users\jane\OneDrive - Acme Corp\Projects\quokka\test\app.test.ts fails`,
    String.raw`copy it to \\fileserver\Shared Docs\quokka billing\q3.xlsx tonight`,
    'open file:///C:/Users/Jane%20Smith/quokka%20billing/notes.md now',
    'check /Users/jane/My Projects/quokka billing/src/app.ts again',
    'see ~/Library/Mobile Documents/com~apple~CloudDocs/zephyr ledger/plan.md today',
    'my OneDrive - Acme Corp folder is full',
  ]) assert.doesNotMatch(survivors(input), /quokka|billing|zephyr|ledger|jane|smith|acme|apple/i, input);
});

// RE-REVIEW R4 and R5: every quote pair, the new keywords, "password for X is", the lexicon languages' words for
// "password", recovery phrases, and Unicode email addresses.
test('quoted passphrases in any quote pair, new keywords, foreign password words and Unicode emails are redacted', () => {
  const quotes = ['"…"', "'…'", '“…”', '‘…’', '«…»', '„…“', '「…」', '『…』'];
  for (const pair of quotes) {
    const [open, close] = [pair[0], pair.at(-1)];
    const after = survivors(`the wifi password is ${open}otter lantern velvet${close} remember it`);
    assert.doesNotMatch(after, /otter|lantern|velvet/, pair);
  }
  for (const probe of [
    "the wifi password is 'otter's lantern' remember", 'pw: velvetotter please', 'my pin is velvetotter please',
    'the password for prod is velvetotter please', 'the api key was velvetotter please', 'passcode = velvetotter',
    'recovery phrase is velvet otter lantern', 'seed words velvet otter lantern', 'пароль: velvetotter please',
    'Passwort ist velvetotter bitte', 'contraseña es velvetotter por favor', 'mot de passe : velvetotter merci',
    'senha é velvetotter obrigado', 'hasło to velvetotter dzięki', 'wachtwoord: velvetotter bedankt', 'şifre: velvetotter',
    'パスワードはvelvetotterです', '密码是velvetotter', '비밀번호는 velvetotter 입니다',
  ]) assert.doesNotMatch(survivors(probe), /velvet|otter|lantern/, probe);
  for (const probe of ['mail jane@acmé.com today please', 'mail иван@example.com today', 'написать иван@почта.рф сегодня',
    'mail jane@acmecоrp.io', 'mail ｊａｎｅ＠ａｃｍｅ．ｉｏ today']) {
    assert.doesNotMatch(survivors(probe), /jane|иван|acm/i, probe);
  }
});
