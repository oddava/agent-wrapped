// Review experiment 1b: letters-only secrets and POSIX paths with spaces, each in isolation.
import { ContentAnalyzer } from './build/src/analytics/content/analyzer.js';
import { redact } from './build/src/report/content/redact.js';
import { validateContentChapter } from './build/src/report/content/validate.js';

function run(label, text) {
  const a = new ContentAnalyzer({ timezone: 'UTC' });
  for (let s = 0; s < 10; s++) {
    const ts = Date.UTC(2026, 2, 1 + (s % 5), 12, s);
    a.add({ ts, session: 's' + s, role: 'user', text });
    a.add({ ts: ts + 1, session: 's' + s, role: 'agent', text: 'Done. The build is green and I updated the docs. '.repeat(10) });
  }
  const c = validateContentChapter(a.finish());
  const terms = c.private ? Object.entries(c.private).filter(([k]) => Array.isArray(c.private[k]))
    .flatMap(([k, rows]) => rows.map(r => `${k}:${r.term}`)) : [];
  console.log(`\n[${label}] redact=`, JSON.stringify(redact(text).text.replace(//g, '▮')));
  console.log('  private:', terms.join(' | ') || '(none)');
}

// 24 random lowercase letters (letters-only password generator output). high-entropy needs a digit.
run('letters-only lowercase 24', 'login as deploy with password qwhzkvbnmrtplxcdfgjwqkzv now');
// 32 uppercase letters on their own line.
run('letters-only uppercase 32 line', 'the recovery code\nQWHZKVBNMRTPLXCDFGJWQKZVBNMRTYUI');
// Same length WITH a digit is caught, for contrast.
run('alnum 24 (control)', 'login as deploy with password qwhzkvbnmrtplxcdfgjwqk7v now');
// POSIX and macOS paths with spaces.
run('posix path spaces', 'check /Users/jane/My Projects/quokka billing/src/app.ts again');
run('icloud path', 'see ~/Library/Mobile Documents/com~apple~CloudDocs/zephyr ledger/plan.md today');
// Signed URL without scheme, signature letters-only.
run('bare signed url', 'fetch auth.acmecorp.io/reset?sig=zxqvbnmlkjhgfdsapoiu again');
