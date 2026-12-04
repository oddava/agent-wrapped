import { chromium } from 'playwright';
import { readFileSync } from 'node:fs';
const src = readFileSync('prototypes/round2-motion/studies/shared/riso.js', 'utf8');
const FS = src.match(/const FS = `([\s\S]*?)`;/)[1];
const VS = src.match(/const VS = `([\s\S]*?)`;/)[1];
const b = await chromium.launch({ channel: 'chromium', headless: true });
const p = await b.newPage();
p.on('crash', () => console.log('CRASH'));
const variants = { full: FS, noCov: FS.replace(/float dc = texture2D\(COV[^;]*;/, 'float dc = 0.5;') };
for (const [k, fs] of Object.entries(variants)) {
  try {
    const r = await p.evaluate(([vs, fs]) => { const c = document.createElement('canvas'); const gl = c.getContext('webgl'); const mk = (t, s) => { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); return x; }; const a = mk(gl.VERTEX_SHADER, vs), f = mk(gl.FRAGMENT_SHADER, fs); const ok = gl.getShaderParameter(f, gl.COMPILE_STATUS); const pr = gl.createProgram(); gl.attachShader(pr, a); gl.attachShader(pr, f); gl.linkProgram(pr); return [ok, gl.getShaderInfoLog(f), gl.getProgramParameter(pr, gl.LINK_STATUS)]; }, [VS, fs]);
    console.log(k, r);
  } catch (e) { console.log(k, 'ERR', e.message.slice(0, 60)); }
}
await b.close();
