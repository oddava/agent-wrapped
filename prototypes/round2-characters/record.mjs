// node record.mjs <test> <outMp4> [fps]   — deterministic frame capture + Double Take audio (expects vite on 5341)
import { chromium } from 'playwright';
import { execFileSync } from 'node:child_process';
import { mkdirSync, rmSync } from 'node:fs';
import { TESTS } from './motion.js';
const [name, out, fpsArg] = process.argv.slice(2);
const fps = Number(fpsArg || 24);
const test = TESTS[name];
const dir = `${process.env.TMPDIR || '.'}/frames-${name}`;
rmSync(dir, { recursive: true, force: true }); mkdirSync(dir, { recursive: true });
const browser = await chromium.launch({ channel: 'chromium' });
const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
await page.goto('http://localhost:5341/prototypes/round2-characters/motion.html');
await page.waitForFunction(() => window.__ready === true);
const n = Math.round(test.dur * fps);
for (let i = 0; i < n; i++) {
  await page.evaluate(([nm, t]) => window.renderAt(nm, t), [name, i / fps]);
  await page.screenshot({ path: `${dir}/f${String(i).padStart(4, '0')}.png` });
}
await browser.close();
const audio = process.env.AUDIO;
const args = ['-y', '-framerate', String(fps), '-i', `${dir}/f%04d.png`];
if (audio) args.push('-ss', String(test.audioStart), '-t', String(test.dur), '-i', audio, '-c:a', 'aac', '-b:a', '192k', '-shortest');
args.push('-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '17', '-preset', 'medium', out);
execFileSync('ffmpeg', args, { stdio: 'inherit' });
console.log('wrote', out, n, 'frames');
