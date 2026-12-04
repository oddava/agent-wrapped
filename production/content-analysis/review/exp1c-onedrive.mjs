// Review experiment 1c: OneDrive-for-Business path (employer name + space), path at line start and mid-sentence.
import { ContentAnalyzer } from './build/src/analytics/content/analyzer.js';
import { redact } from './build/src/report/content/redact.js';

const prompts = [
  String.raw`C:\Users\jane\OneDrive - Acme Corp\Projects\quokka\src\app.ts has a type error`,
  String.raw`the test in C:\Users\jane\OneDrive - Acme Corp\Projects\quokka\test\app.test.ts fails`,
];
for (const p of prompts) console.log('redact:', JSON.stringify(redact(p).text.replace(/\uE000/g, '▮')));
const a = new ContentAnalyzer({ timezone: 'UTC' });
for (let s = 0; s < 10; s++) {
  const ts = Date.UTC(2026, 2, 1 + (s % 5), 12, s);
  for (const text of prompts) a.add({ ts, session: 's' + s, role: 'user', text });
  a.add({ ts: ts + 1, session: 's' + s, role: 'agent', text: 'Fixed. I changed the type and reran the suite. '.repeat(10) });
}
// FIXES.md: `private` is omitted when no candidate passes the gates, so default to empty lists.
const p = a.finish().private ?? { phrases: [], words: [], openers: [] };
console.log('path-derived private candidates:',
  [...p.phrases, ...p.words, ...p.openers].map(t => t.term).filter(t => /acme|corp|quokka|onedrive|projects/.test(t)).join(' | ') || 'none');
