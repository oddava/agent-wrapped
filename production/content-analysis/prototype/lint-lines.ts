// Lints every example line in ../INSIGHTS.md with the shipped copy linter plus the content-mode rules proposed in PLAN.md.
// Usage (repo root): node production/content-analysis/prototype/lint-lines.ts
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { lintText } from '../../../src/report/copy-lint.ts';

const here = dirname(fileURLToPath(import.meta.url));
const md = readFileSync(join(here, '..', 'INSIGHTS.md'), 'utf8');
const lines: string[] = [];
for (const row of md.split('\n')) {
  const bullet = /^- "(.+?)"(?:\s|$)/.exec(row);
  if (bullet) lines.push(bullet[1]!);
  const cell = /\| "([^|]+?)"(?: \*\(.*\)\*)? \|$/.exec(row);
  if (cell) lines.push(cell[1]!);
}

const CONTENT_RULES: Array<{ rule: string; re: RegExp }> = [
  { rule: 'content-mental-state', re: /\b(frustrat\w*|angry|anger|rage|upset|annoyed|stressed|mad at|losing it|meltdown|you snapped)\b/i },
  { rule: 'content-didnt-look', re: /we didn['’]t look/i },
  { rule: 'exclamation', re: /!/ },
  { rule: 'emoji', re: /\p{Extended_Pictographic}/u },
];

const violations: Array<{ line: string; rule: string }> = [];
for (const line of lines) {
  for (const v of lintText(line, 'insight')) violations.push({ line, rule: v.rule });
  for (const { rule, re } of CONTENT_RULES) if (re.test(line)) violations.push({ line, rule });
}
const result = { linesChecked: lines.length, violations };
writeFileSync(join(here, 'results', 'lint-lines.json'), JSON.stringify(result, null, 2) + '\n');
console.log(`${lines.length} lines checked, ${violations.length} violations`);
for (const v of violations) console.log(`  ${v.rule}: ${v.line}`);
