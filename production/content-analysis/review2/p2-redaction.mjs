// Re-review probe 2: new redaction bypass shapes, run through the real ContentAnalyzer and validator.
// Synthetic only. Usage: node production/content-analysis/review2/p2-redaction.mjs [filter]
import { ContentAnalyzer } from '../review/build/src/analytics/content/analyzer.js';
import { redact, normalizeContentText } from '../review/build/src/report/content/redact.js';
import { validateContentChapter } from '../review/build/src/report/content/validate.js';

const only = process.argv[2];
const show = s => JSON.stringify(s.replace(/\uE000/g, '▮'));
const esc = s => [...s].map(c => /[\x20-\x7e]/.test(c) ? c : `\\u{${c.codePointAt(0).toString(16)}}`).join('');

// Plant `text` as a user prompt in 12 sessions over 6 days (clears count>=8, sessions>=3, days>=2), with neutral agent
// replies so the words G2 test has a baseline. Returns every private term and whether a planted fragment survived.
function run(text, fragments) {
  const a = new ContentAnalyzer({ timezone: 'UTC' });
  for (let s = 0; s < 12; s++) {
    const ts = Date.UTC(2026, 2, 1 + (s % 6), 12, s);
    a.add({ ts, session: 's' + s, role: 'user', text });
    a.add({ ts: ts + 1, session: 's' + s, role: 'agent', text: 'Done. I updated the module and the checks pass now. '.repeat(12) });
  }
  const chapter = validateContentChapter(a.finish());
  const p = chapter.private ?? { phrases: [], words: [], openers: [] };
  const terms = [...p.phrases, ...p.words, ...p.openers].map(t => t.term);
  const fold = s => s.normalize('NFKC').toLowerCase();
  const leaked = fragments.filter(f => terms.some(t => fold(t).split(' ').includes(fold(f)) || fold(t).includes(fold(f))));
  return { terms: [...new Set(terms)], leaked };
}

function caseRow(group, name, text, fragments) {
  if (only && !group.includes(only)) return;
  const r = redact(text);
  const { terms, leaked } = run(text, fragments);
  const verdict = leaked.length ? `LEAK ${leaked.join(', ')}` : 'ok';
  console.log(`[${group}] ${name}`);
  console.log(`    input   ${esc(text).slice(0, 140)}`);
  console.log(`    redact  ${esc(show(r.text)).slice(0, 140)}  hits=${JSON.stringify(r.hits)}`);
  console.log(`    private ${terms.join(' | ') || '(none)'}`);
  console.log(`    => ${verdict}`);
}

// A. Invisible characters that are not \p{Cf} and not Variation_Selector.
const invisible = { CGJ: '\u034F', HANGUL_CHOSEONG_FILLER: '\u115F', HANGUL_JUNGSEONG_FILLER: '\u1160', HANGUL_FILLER: '\u3164',
  HALFWIDTH_HANGUL_FILLER: '\uFFA0', KHMER_VOWEL_INHERENT_AQ: '\u17B4', BRAILLE_BLANK: '\u2800', MONGOLIAN_FVS1: '\u180B',
  ZWSP_control: '\u200B' };
if (!only || 'A-props'.includes(only)) {
  console.log('--- A. property membership: Cf / Variation_Selector / Default_Ignorable / NFKC result / survives normalizeContentText');
  for (const [name, ch] of Object.entries(invisible)) {
    console.log(`  ${name.padEnd(26)} Cf=${/\p{Cf}/u.test(ch)} VS=${/\p{Variation_Selector}/u.test(ch)} DI=${/\p{Default_Ignorable_Code_Point}/u.test(ch)}`,
      `L=${/\p{L}/u.test(ch)} M=${/\p{M}/u.test(ch)} nfkc=${esc(ch.normalize('NFKC'))} kept=${normalizeContentText('a' + ch + 'b') !== 'ab'}`);
  }
}
for (const [name, ch] of Object.entries(invisible)) {
  // 18-letter lowercase random secret (letters-secret floor is 16 contiguous letters).
  caseRow('A-letters', `18-letter random token split by ${name}`, `deploy with code qwhzkvbn${ch}mrtplxcdf now`, ['qwhzkvbn', 'mrtplxcdf', 'qwhzkvbnmrtplxcdf']);
  caseRow('A-email', `email split by ${name}`, `ping jane${ch}doe@acmecorp.io about it`, ['jane', 'doe']);
}

// B. Emoji adjacency: format characters next to or inside emoji sequences.
const ZWJ = '\u200D', VS16 = '\uFE0F';
caseRow('B-emoji', 'secret + ZWJ + emoji + secret', `key qwhzkvbnmrtp${ZWJ}👍${ZWJ}lxcdfgjwqkzv now`, ['qwhzkvbnmrtp', 'lxcdfgjwqkzv']);
caseRow('B-emoji', 'secret split by a ZWJ family (RGI)', `key qwhzkvbnmrtp👨‍👩‍👧lxcdfgjwqkzv now`, ['qwhzkvbnmrtp', 'lxcdfgjwqkzv']);
caseRow('B-emoji', 'secret split by keycap 1️⃣ (RGI)', `key qwhzkvbnmrtp1${VS16}\u20E3lxcdfgjwqkzv now`, ['qwhzkvbnmrtp', 'lxcdfgjwqkzv']);
caseRow('B-emoji', 'letters + VS16 (not RGI) inside token', `key qwhzkvbnmrtp${VS16}lxcdfgj now`, ['qwhzkvbnmrtplxcdfgj']);
caseRow('B-emoji', 'flag tag sequence England (RGI) inside', `key qwhzkvbnmrtp🏴󠁧󠁢󠁥󠁮󠁧󠁿lxcdfgjwqkzv now`, ['qwhzkvbnmrtp', 'lxcdfgjwqkzv']);
caseRow('B-emoji', 'skin-tone emoji glued to name', `ask jane👍🏽 today`, ['jane']);

// C. Quoted-value redaction with typographic quotes.
for (const [name, q] of Object.entries({ straight: ['"', '"'], curly: ['\u201C', '\u201D'], single_curly: ['\u2018', '\u2019'],
  guillemets: ['\u00AB', '\u00BB'], german: ['\u201E', '\u201C'], cjk: ['\u300C', '\u300D'], backtick: ['`', '`'] })) {
  caseRow('C-quotes', `password is ${name}-quoted passphrase`, `the wifi password is ${q[0]}velvet otter lantern${q[1]} remember it`,
    ['velvet', 'otter', 'lantern']);
}
caseRow('C-quotes', 'apostrophe inside single quotes', "the password is 'velvet otter's lantern' remember", ['velvet', 'otter', 'lantern']);

// D. Keyword triggers.
for (const text of [
  'the password for prod is velvetotter please', 'pass is velvetotter please', 'pw: velvetotter please',
  'my pin is velvetotter please', 'passwd velvetotter please', 'login with velvetotter as the password please',
  'пароль: velvetotter please', 'Passwort ist velvetotter bitte', 'contraseña es velvetotter por favor',
  'recovery phrase is velvet otter lantern', 'seed words velvet otter lantern', 'the api key was velvetotter please',
]) caseRow('D-keywords', text, text, ['velvetotter', 'velvet', 'otter', 'lantern']);

// E. Paths.
for (const [name, text, frags] of [
  ['windows relative ..\\', 'see ..\\zephyr\\billing core\\notes for the plan', ['zephyr', 'billing', 'core']],
  ['windows relative .\\', 'see .\\zephyr\\billing core\\notes for the plan', ['zephyr', 'billing', 'core']],
  ['relative no leading sep', 'see Clients\\Quokka Freight Ltd\\notes for the plan', ['quokka', 'freight']],
  ['WSL /mnt/c', 'open /mnt/c/Users/Jane Smith/quokka freight/app.ts please', ['jane', 'smith', 'quokka', 'freight']],
  ['macOS /Users/First Last', 'open /Users/Jane Smith/Work/quokka freight please', ['jane', 'smith', 'quokka', 'freight']],
  ['folder with ". " (initial)', 'open C:\\Users\\John Q. Public\\Quokka Freight Ltd\\plan please', ['john', 'public', 'quokka', 'freight']],
  ['folder with apostrophe', "open C:\\Users\\Ann O'Brien\\Quokka Freight Ltd\\plan please", ['ann', 'brien', 'quokka', 'freight']],
  ['folder with "!"', 'open C:\\Work\\Quokka Freight!\\plan please', ['quokka', 'freight']],
  ['hyphen middle word', 'open /srv/acme-zephyr-portal/main please and zephyr is great', ['zephyr']],
  ['underscore middle word', 'open /srv/acme_zephyr_portal/main please and zephyr is great', ['zephyr']],
  ['spaced middle word', 'open /srv/Acme Zephyr Portal/main please and zephyr is great', ['zephyr']],
  ['URL-encoded', 'open C%3A%5CUsers%5CJane%20Smith%5Cquokka%20freight please', ['jane', 'smith', 'quokka', 'freight']],
  ['file:// encoded', 'open file:///C:/Users/Jane%20Smith/quokka%20freight/ please', ['jane', 'smith', 'quokka', 'freight']],
  ['backticked path', 'open `C:\\Users\\Jane Smith\\quokka freight` please', ['jane', 'smith', 'quokka', 'freight']],
  ['env var path', 'open %USERPROFILE%\\quokka freight\\plan please', ['quokka', 'freight']],
  ['tilde backslash', 'open ~\\quokka freight\\plan please', ['quokka', 'freight']],
  ['vscode-remote URI', 'open vscode-remote://wsl+Ubuntu/home/jane/quokka freight/plan please', ['jane', 'quokka', 'freight']],
]) caseRow('E-paths', name, text, frags);

// F. Names and emails outside ASCII, and confusables.
for (const [name, text, frags] of [
  ['Cyrillic IDN email', 'написать иван@почта.рф сегодня please', ['иван']],
  ['Cyrillic local part, ASCII domain', 'mail иван@example.com today please', ['иван']],
  ['ASCII local, IDN domain', 'mail jane@acmé.com today please', ['jane']],
  ['confusable domain (Cyrillic о)', 'mail jane@acmecоrp.io today please', ['jane', 'acmecоrp']],
  ['CJK name before email', 'ask 田中 about tanaka@example.jp please', ['田中']],
  ['fullwidth email (NFKC)', 'mail ｊａｎｅ＠ａｃｍｅ．ｃｏｍ today', ['jane']],
]) caseRow('F-scripts', name, text, frags);
