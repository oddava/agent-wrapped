// Debug helper for p3: why is "cobalt" dropped after "mail jane.doe@example.com cobalt now"? Synthetic only.
import { ContentAnalyzer } from '../review/build/src/analytics/content/analyzer.js';
for (const text of ['mail jane.doe@example.com cobalt now', 'mail jane.doe@example.com, cobalt now', 'mail jane cobalt now']) {
  const a = new ContentAnalyzer({ timezone: 'UTC' });
  for (let i = 0; i < 12; i++) a.add({ ts: Date.UTC(2026, 2, 1 + (i % 6), 12) + i, session: 'm' + i, role: 'user', text: 'please check the cobalt boundary again' });
  const before = a.finish().private?.phrases.map(p => p.term);
  a.add({ ts: Date.UTC(2026, 2, 20, 12), session: 'mark', role: 'user', text });
  const ch = a.finish();
  const e = a.userPhrases.table.get('cobalt boundary');
  console.log(JSON.stringify(text), '| neighbours:', a.neighbours.size, '| suppress:', a.suppressCandidates,
    '| cobalt boundary entry:', JSON.stringify(e), '| phrases before:', before?.length, 'after:', ch.private?.phrases.map(p => p.term).join(',') ?? '(none)',
    '| prompts:', ch.style.prompts, 'words(sketch has cobalt):', a.userWords.table.has('cobalt'));
}
