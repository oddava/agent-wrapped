// Review experiment 4: super-linear regex behaviour on single messages under the 256 KiB cap.
import { ContentAnalyzer } from './build/src/analytics/content/analyzer.js';
import { splitProse } from './build/src/analytics/content/classify.js';
import { redact } from './build/src/report/content/redact.js';

const time = (label, fn) => {
  const t = performance.now();
  fn();
  const ms = performance.now() - t;
  console.log(`${label.padEnd(62)} ${ms.toFixed(0).padStart(7)} ms`);
  return ms;
};
const LIMIT = 256 * 1024;
const fill = unit => unit.repeat(Math.floor((LIMIT - 64) / unit.length));

// 1. WRAPPER: `(?:\s[^<>]{0,512})?\s*(\/?)>` has two adjacent quantifiers over whitespace.
const wrapperBomb = fill('<a-b' + ' '.repeat(600));
const wrapperBenign = fill('<a-b' + 'x'.repeat(600));
time('splitProse WRAPPER bomb (<a-b + 600 spaces, no >)', () => splitProse(wrapperBomb));
time('splitProse same size, letters instead of spaces', () => splitProse(wrapperBenign));

// 2. phone: `\+\d{1,3}[ .-]?(?:\(?\d{1,4}\)?[ .-]?){2,5}\d{2,4}\b` on '+' + long digit runs ending in a word char.
const phoneLine = ('+' + '1'.repeat(30) + 'a ').repeat(250); // < 8 KiB, every run < 60 chars
time('redact one 8 KiB line of "+111…1a" runs', () => redact(phoneLine));
const phoneMsg = (phoneLine + '\n').repeat(Math.floor(LIMIT / (phoneLine.length + 1)));
time('analyzer.add one 256 KiB message of such lines', () =>
  new ContentAnalyzer().add({ ts: Date.UTC(2026, 2, 1), session: 's', role: 'agent', text: phoneMsg }));

// 3. Baseline: ordinary prose of the same size.
const prose = fill('please fix the failing test and explain why it broke. ');
time('analyzer.add 256 KiB of ordinary prose (baseline)', () =>
  new ContentAnalyzer().add({ ts: Date.UTC(2026, 2, 1), session: 's', role: 'user', text: prose }));

// 4. Full analyzer on the WRAPPER bomb, as agent text (agent replies are attacker-influenced via prompt injection).
time('analyzer.add 256 KiB WRAPPER bomb (agent role)', () =>
  new ContentAnalyzer().add({ ts: Date.UTC(2026, 2, 1), session: 's', role: 'agent', text: wrapperBomb }));
