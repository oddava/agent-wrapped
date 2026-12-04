// Review experiment 2: end-to-end through the real CLI + worker, synthetic Claude Code logs only.
// Usage: node exp2-e2e-cli.mjs <scratch-dir>
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = fileURLToPath(new URL('.', import.meta.url));
const cli = resolve(here, 'build/src/cli/index.js');
const scratch = process.argv[2];
const root = mkdtempSync(join(scratch, 'e2e-'));
const input = join(root, 'input');
const tmp = join(root, 'tmp');
mkdirSync(tmp, { recursive: true });

const ZWSP = '\u200B';
const plants = {
  zwspKeyFragment: 'mrtplxcd',
  lettersOnlyPassword: 'qwhzkvbnmrtplxcdfgjwqkzv',
  windowsPathProject: 'quokka billing',
};
const prompt = [
  'use this key sk-ant-api03-' + ['qwhzkvbn', 'mrtplxcd', 'fgjwqkzv', 'bnmrtyui'].join(ZWSP) + ' for staging',
  'login as deploy with password qwhzkvbnmrtplxcdfgjwqkzv now',
  'fix the failing test in C:\\Users\\Jane Smith\\Projects\\quokka billing\\src\\index.ts please',
  'SYNTHETIC_SENTINEL_99121 thanks',
].join('\n');
for (let i = 0; i < 10; i++) {
  const dir = join(input, '.claude', 'projects', 'proj');
  mkdirSync(dir, { recursive: true });
  const ts = new Date(Date.UTC(2026, 2, 1 + (i % 5), 12, i)).toISOString();
  const rows = [
    { type: 'user', uuid: 'u' + i, timestamp: ts, sessionId: 's' + i, cwd: 'C:\\work\\quokka', message: { role: 'user', content: prompt } },
    { type: 'assistant', uuid: 'a' + i, timestamp: ts, sessionId: 's' + i, message: { id: 'm' + i, role: 'assistant',
      content: [{ type: 'text', text: "You're absolutely right. I updated the tests and they pass now." }],
      usage: { input_tokens: 10, output_tokens: 5 }, model: 'claude-opus-5-5', stop_reason: 'end_turn' } },
  ];
  writeFileSync(join(dir, `s${i}.jsonl`), rows.map(r => JSON.stringify(r)).join('\n') + '\n');
}

const env = { ...process.env, TEMP: tmp, TMP: tmp, TMPDIR: tmp, HOME: root, USERPROFILE: root, APPDATA: join(root, 'AppData'),
  LOCALAPPDATA: join(root, 'Local'), XDG_DATA_HOME: join(root, 'xdg'), XDG_CONFIG_HOME: join(root, 'xdgc') };
const run = (...args) => {
  const r = spawnSync(process.execPath, [cli, '--input', input, '--tz', 'UTC', ...args], { encoding: 'utf8', env, timeout: 60_000 });
  return { status: r.status, stdout: r.stdout, stderr: r.stderr };
};
const scan = (label, out) => {
  const found = Object.entries(plants).filter(([, v]) => out.includes(v)).map(([k]) => k);
  const sentinel = out.includes('SYNTHETIC_SENTINEL_99121');
  console.log(`${label.padEnd(44)} leaks: ${found.join(', ') || 'none'}${sentinel ? ' +SENTINEL' : ''}`);
};

const off = run('--inspect-report', '--confirm');
console.log('confirm only: status', off.status, 'content key:', 'content' in JSON.parse(off.stdout));
const confirmContentOnly = run('--inspect-report', '--confirm', '--confirm-content');
console.log('confirm + confirm-content (no --content): content key:', 'content' in JSON.parse(confirmContentOnly.stdout));
const noTty = run('--inspect-report', '--confirm', '--content');
console.log('--content without --confirm-content (non-TTY): status', noTty.status, JSON.stringify(noTty.stderr.trim()));
const on = run('--inspect-report', '--confirm', '--content', '--confirm-content');
const priv = run('--inspect-report', '--confirm', '--content', '--confirm-content', '--include-private-phrases');
scan('default export (--content)', on.stdout + on.stderr);
scan('export --include-private-phrases', priv.stdout);
console.log('stderr notice:', JSON.stringify(priv.stderr.trim()));
// FIXES.md: after the fix a non-TTY --include-private-phrases run is refused with no stdout, so guard the parse.
console.log('--include-private-phrases (non-TTY): status', priv.status, '| stdout bytes', priv.stdout.length);
const privJson = priv.stdout ? JSON.parse(priv.stdout) : undefined;
const p = privJson?.content?.private ?? { phrases: [], words: [], openers: [] };
console.log('exported private terms:', [...p.phrases, ...p.words, ...p.openers].map(t => t.term).join(' | ') || '(none)');
console.log('receipt.content.rawBytesPersisted in that same export:', privJson?.receipt.content.rawBytesPersisted ?? '(no export written)');
// FIXES.md: what an interactive review would even be offered. Same prompt, same 10 sessions over 5 days, in-process.
const { ContentAnalyzer } = await import('./build/src/analytics/content/analyzer.js');
const reviewable = new ContentAnalyzer({ timezone: 'UTC' });
for (let i = 0; i < 10; i++) {
  const ts = Date.UTC(2026, 2, 1 + (i % 5), 12, i);
  reviewable.add({ ts, session: 's' + i, role: 'user', text: prompt });
  reviewable.add({ ts: ts + 1, session: 's' + i, role: 'agent', text: "You're absolutely right. I updated the tests and they pass now." });
}
const rv = reviewable.finish().private ?? { phrases: [], words: [], openers: [] };
const offered = [...rv.phrases, ...rv.words, ...rv.openers].map(t => t.term).join(' | ');
scan('candidates a TTY review would offer', offered);
console.log('review candidates:', offered || '(none)');

// Guarantee 1: content-on vs content-off, everything except content-specific fields.
const a = JSON.parse(off.stdout), b = JSON.parse(on.stdout);
const strip = r => {
  const { content, ...rest } = r;
  const { content: _c, discardedFieldCategories: _d, ...receipt } = rest.receipt;
  return { ...rest, receipt };
};
const diff = [];
const walk = (x, y, path) => {
  if (JSON.stringify(x) === JSON.stringify(y)) return;
  if (x && y && typeof x === 'object' && typeof y === 'object') {
    for (const k of new Set([...Object.keys(x), ...Object.keys(y)])) walk(x[k], y[k], path + '.' + k);
  } else diff.push(`${path}: ${JSON.stringify(x)?.slice(0, 80)} -> ${JSON.stringify(y)?.slice(0, 80)}`);
};
walk(strip(a), strip(b), 'report');
console.log('\nnon-content fields that differ between content off and on:', diff.length);
for (const d of diff.slice(0, 20)) console.log('  ', d);
console.log('\ntemp dir after runs (should be empty):', readdirSync(tmp));
rmSync(root, { recursive: true, force: true });
