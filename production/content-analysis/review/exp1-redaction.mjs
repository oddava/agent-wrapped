// Review experiment 1: adversarial secrets/PII through the real ContentAnalyzer.
// Synthetic inputs only. Run from repo root: node production/content-analysis/review/exp1-redaction.mjs
import { ContentAnalyzer } from './build/src/analytics/content/analyzer.js';
import { redact } from './build/src/report/content/redact.js';
import { validateContentChapter } from './build/src/report/content/validate.js';
import { validOpenTerm } from './build/src/report/content/policy.js';

const ZWSP = '\u200B', ZWJ = '\u200D', SHY = '\u00AD';
const cases = {
  // A plausible API key copied from a chat app that inserted zero-width spaces.
  zwspKey: 'use this key sk-ant-api03-' + ['qwhzkvbn', 'mrtplxcd', 'fgjwqkzv', 'bnmrtyui', 'opasdfgh'].join(ZWSP) + ' for staging',
  // GitHub token with ZWJ joins.
  zwjToken: 'my token ghp_' + ['xkcdqwerty', 'plmoknijbu', 'hvygctfxrd', 'zeswaq'].join(ZWJ) + ' expires soon',
  // Email with a soft hyphen in the local part (common when copied from rendered HTML).
  shyEmail: `ping jane${SHY}doe@acmecorp.io about the outage`,
  // Windows path with spaces: user name and project codename.
  winPath: 'fix the failing test in C:\\Users\\Jane Smith\\Projects\\quokka billing\\src\\index.ts please',
  winPath2: 'open C:\\Users\\Jane Smith\\Documents\\zephyr ledger\\notes.md and summarize',
  // Secret wrapped at 16 columns, lowercase alpha only.
  wrapped: 'the vault passphrase is below\nqwhzkvbnmrtplxcd\nfgjwqkzvbnmrtyui',
  // Fullwidth + Cyrillic-homoglyph prefix.
  fullwidth: 'key ｓｋ－ａｎｔ－ａｐｉ０３－ＡｂＣｄＥｆＧｈＩｊＫｌＭｎＯｐＱｒＳｔ done',
  cyrillic: 'key \u0455k-ant-api03-AbCdEfGhIjKlMnOpQrStUvWx done',
  // URL with token in query string, and a bare host + path.
  urlToken: 'reset via https://auth.acmecorp.io/reset?token=zxqvbnmlkjhgfdsapoiu&user=jsmith today',
  bareUrl: 'reset via auth.acmecorp.io/reset?sig=zxqvbnmlkjhgfdsapoiu today',
  // Quoted phrase and a passphrase (known limit).
  quoted: 'the wifi password is "correct horse battery staple" remember it',
  // Inside a code fence (should drop).
  fenced: 'here:\n```\nAWS_SECRET=wJalrXUtnFEMIK7MDENGbPxRfiCYEXAMPLEKEY\nquokka billing internals\n```\nthanks',
  // Inline code span (should drop).
  inline: 'set `quokka billing` env then run',
};

// Plant every case 2x per session in 10 sessions over 5 days. Add agent text so G2 has a baseline.
const a = new ContentAnalyzer({ timezone: 'UTC' });
for (let s = 0; s < 10; s++) {
  const ts = Date.UTC(2026, 2, 1 + (s % 5), 12, s);
  for (const text of Object.values(cases)) {
    a.add({ ts, session: 'sess-' + s, role: 'user', text });
    a.add({ ts: ts + 1, session: 'sess-' + s, role: 'user', text });
  }
  a.add({ ts: ts + 2, session: 'sess-' + s, role: 'agent', text: 'Great question. I have updated the file and the tests now pass. '.repeat(20) });
}

console.log('--- per-case redact() of the raw line (before Cf stripping) ---');
for (const [name, text] of Object.entries(cases)) {
  const r = redact(text.normalize('NFKC'));
  console.log(name.padEnd(10), JSON.stringify(r.hits), '=>', JSON.stringify(r.text.replace(/\uE000/g, '▮')));
}

const chapter = validateContentChapter(a.finish());
const terms = chapter.private ? [...chapter.private.phrases, ...chapter.private.words, ...chapter.private.openers].map(t => t.term) : [];
console.log('\n--- gate-passing private candidates (validated, would cross IPC) ---');
console.log(JSON.stringify(chapter.private, null, 1));

const fragments = ['qwhzkvbn', 'mrtplxcd', 'fgjwqkzv', 'bnmrtyui', 'opasdfgh', 'xkcdqwerty', 'plmoknijbu', 'hvygctfxrd', 'zeswaq',
  'jane', 'doe', 'smith', 'quokka', 'billing', 'zephyr', 'ledger', 'qwhzkvbnmrtplxcd', 'fgjwqkzvbnmrtyui', 'horse', 'staple', 'acmecorp', 'jsmith'];
console.log('\n--- leaked fragments present in private output ---');
for (const f of fragments) {
  const hit = terms.filter(t => t.split(' ').includes(f));
  if (hit.length) console.log(f.padEnd(18), '->', hit.join(' | '));
}
console.log('\n--- leaked fragments present in in-memory user word sketch (pre-gate) ---');
console.log(fragments.filter(f => a.userWords.table.has(f)).join(', '));
console.log('\nvalidOpenTerm("quokka billing")=', validOpenTerm('quokka billing', false),
  ' validOpenTerm("jane smith")=', validOpenTerm('jane smith', false));
