// Review experiment 4b: worst-case for the phone rule inside prose lines.
import { ContentAnalyzer } from './build/src/analytics/content/analyzer.js';
import { redact } from './build/src/report/content/redact.js';
const LIMIT = 256 * 1024;
const variants = {
  'digits30+a': '+' + '1'.repeat(30) + 'a',
  'digits58+a': '+' + '1'.repeat(57) + 'a',
  'spaced (1) groups': '+1 (1) (1) (1) (1) (1) (1) (1) (1) (1) (1) (1)a',
  'dotted groups': '+1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1.1a',
};
for (const [name, unit] of Object.entries(variants)) {
  let line = 'call ';
  while (line.length + unit.length + 1 < 8000) line += unit + ' ';
  let t = performance.now(); redact(line); const perLine = performance.now() - t;
  const msg = (line + '\n').repeat(Math.floor(LIMIT / (line.length + 1)));
  t = performance.now();
  new ContentAnalyzer().add({ ts: Date.UTC(2026, 2, 1), session: 's', role: 'agent', text: msg });
  const perMsg = performance.now() - t;
  console.log(`${name.padEnd(20)} per 8KB line ${perLine.toFixed(0).padStart(5)} ms | per 256KB message ${perMsg.toFixed(0).padStart(6)} ms | messages to hit 180 s ≈ ${Math.round(180000 / perMsg)}`);
}
