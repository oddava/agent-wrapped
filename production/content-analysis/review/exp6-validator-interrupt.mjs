// Review experiment 6: validator allowlist probes, and harness interrupt text surfacing as a "user phrase".
import { ContentAnalyzer } from './build/src/analytics/content/analyzer.js';
import { getDemoReport } from './build/src/analytics/demo-fixtures.js';
import { validateContentChapter } from './build/src/report/content/validate.js';
import { validateWrappedReport } from './build/src/report/validators.js';

const base = getDemoReport('night-owl').content;
const mutate = (label, fn) => {
  const c = structuredClone(base);
  fn(c);
  let verdict;
  try { validateContentChapter(c); verdict = 'ACCEPTED'; } catch (e) { verdict = 'rejected ' + e.message; }
  console.log(label.padEnd(58), verdict);
};
const cat = c => c.lexicon.find(r => r.topTerms.length);
mutate('topTerms term not in shipped lexicon', c => { cat(c).topTerms[0].term = 'quokka billing'; });
mutate('swear term uncensored', c => { const r = c.lexicon.find(r => r.id.startsWith('swear')); if (r) r.topTerms[0].term = r.topTerms[0].term.replace(/\*+/, 'uck'); });
mutate('private term with digit', c => { c.private.words[0].term = 'abc1'; });
mutate('private term with email', c => { c.private.phrases[0].term = 'jane@acme.io'; });
mutate('private localOnly=false', c => { c.private.localOnly = false; });
mutate('private sessions below gate (2)', c => { c.private.phrases[0].sessions = 2; });
mutate('extra key on chapter', c => { c.raw = 'x'; });
mutate('emoji not in glyph map (tag smuggle)', c => { c.emoji.user.push({ emoji: '\u{1F3F4}\u{E0073}\u{E0065}\u{E0063}\u{E007F}', count: 9 }); });
mutate('receipt rawBytesPersisted=1', c => { c.receipt.rawBytesPersisted = 1; });
mutate('private letters-only random token (32)', c => { c.private.words[0].term = 'qwhzkvbnmrtplxcdfgjwqkzvbnmrtyui'; });
mutate('private Windows-path project phrase', c => { c.private.phrases[0].term = 'quokka billing src'; });

// Harness-authored interrupt text counted as the user's own phrase.
const a = new ContentAnalyzer({ timezone: 'UTC' });
for (let s = 0; s < 6; s++) {
  for (let k = 0; k < 3; k++) {
    const ts = Date.UTC(2026, 2, 1 + s, 12, k);
    a.add({ ts, session: 's' + s, role: 'user', text: '[Request interrupted by user for tool use]' });
    a.add({ ts: ts + 1, session: 's' + s, role: 'agent', text: 'Understood. I stopped and will wait for your next instruction. '.repeat(4) });
  }
}
const p = a.finish().private;
console.log('\nharness interrupt text as user phrase candidates:', p ? [...p.phrases, ...p.openers, ...p.words].map(t => t.term).join(' | ') : 'none');
