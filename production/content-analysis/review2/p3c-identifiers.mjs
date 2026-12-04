// Re-review probe 3c: words that only ever appear INSIDE a redacted identifier (file name, hostname, email local part)
// are never learned by the neighbour veto. Also: agent inline code vetoes ordinary user words. Synthetic only.
import { ContentAnalyzer } from '../review/build/src/analytics/content/analyzer.js';
import { validateContentChapter } from '../review/build/src/report/content/validate.js';
const day = d => Date.UTC(2026, 2, 1 + d, 12);
const terms = a => { const p = validateContentChapter(a.finish()).private ?? { phrases: [], words: [], openers: [] };
  return [...new Set([...p.phrases, ...p.words, ...p.openers].map(t => t.term))]; };
for (const [name, once, typed, word] of [
  ['bare file name', 'please open zephyr_billing.py now', 'can you check the zephyr deploy again', 'zephyr'],
  ['hostname', 'deploy to zephyr.acme.io now', 'can you check the zephyr deploy again', 'zephyr'],
  ['email local part', 'cc priya.raman@acme.io on this', 'ask priya about the deploy again', 'priya'],
  ['git remote', 'push to git@github.com:acme/zephyr-api.git now', 'can you check the zephyr deploy again', 'zephyr'],
]) {
  const a = new ContentAnalyzer({ timezone: 'UTC' });
  a.add({ ts: day(0), session: 'once', role: 'user', text: once });
  for (let s = 0; s < 12; s++) {
    a.add({ ts: day(s % 6) + s, session: 'c' + s, role: 'user', text: typed });
    a.add({ ts: day(s % 6) + s + 1, session: 'c' + s, role: 'agent', text: 'Done. I updated the module and the checks pass now. '.repeat(12) });
  }
  const hit = terms(a).filter(t => t.split(' ').includes(word));
  console.log(`${name.padEnd(18)} once: ${JSON.stringify(once).padEnd(52)} -> "${word}" ${hit.length ? 'NOT vetoed: ' + hit.slice(0, 3).join(' | ') : 'vetoed'}`);
}
{
  const a = new ContentAnalyzer({ timezone: 'UTC' });
  for (let s = 0; s < 12; s++) {
    a.add({ ts: day(s % 6) + s, session: 'c' + s, role: 'user', text: 'please rerun the flaky suite again' });
    a.add({ ts: day(s % 6) + s + 1, session: 'c' + s, role: 'agent', text: 'Done. I updated the module and the checks pass now. '.repeat(12) });
  }
  const before = terms(a);
  a.add({ ts: day(3), session: 'x', role: 'agent', text: 'Then rerun `npm test` and check the flaky `suite` again.' });
  console.log('agent inline code over-veto: user candidates before', before.length, '-> after one agent line with inline code', terms(a).length,
    '| lost:', before.filter(t => !terms(a).includes(t)).slice(0, 6).join(' | '));
}
