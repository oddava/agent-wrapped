// `npm start [-- <coauthored flags>]`: one command for the owner. Builds the CLI and the web app when dist/ is missing
// or older than anything it is built from, then runs the local CLI (which opens the browser).
import { spawn, spawnSync } from 'node:child_process';
import { existsSync, readdirSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';

const ROOT = resolve(import.meta.dirname, '..');
const OUTPUTS = ['dist/cli/cli/index.js', 'dist/web/index.html'].map((p) => join(ROOT, p));
const INPUTS = [
  'src', 'public', 'index.html', 'package.json', 'tsconfig.json', 'tsconfig.cli.json', 'tsconfig.web.json',
  'vite.config.ts', 'vite.film.ts', 'production/narrative/v2/copybank-v2.json',
  'production/narrative/content/copybank-content.json', 'production/round2/music/adaptive', 'production/fixtures',
].map((p) => join(ROOT, p));

/** newest modification time under a file or directory (0 when absent) */
function newest(path) {
  if (!existsSync(path)) return 0;
  const st = statSync(path);
  if (!st.isDirectory()) return st.mtimeMs;
  let m = st.mtimeMs;
  for (const entry of readdirSync(path)) m = Math.max(m, newest(join(path, entry)));
  return m;
}

const built = Math.min(...OUTPUTS.map((p) => (existsSync(p) ? statSync(p).mtimeMs : 0)));
const source = Math.max(...INPUTS.map(newest));
if (built === 0 || source > built) {
  console.error(built === 0 ? 'coauthored: first run, building…' : 'coauthored: sources changed, rebuilding…');
  const npm = process.platform === 'win32' ? 'npm.cmd' : 'npm';
  const r = spawnSync(npm, ['run', 'build'], { cwd: ROOT, stdio: 'inherit', shell: process.platform === 'win32' });
  if (r.status !== 0) process.exit(r.status ?? 1);
}

const child = spawn(process.execPath, [join(ROOT, 'dist/cli/cli/index.js'), ...process.argv.slice(2)], { stdio: 'inherit' });
for (const sig of ['SIGINT', 'SIGTERM']) process.on(sig, () => child.kill(sig));
child.on('exit', (code, signal) => process.exit(signal ? 1 : (code ?? 0)));
