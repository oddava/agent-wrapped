import { chromium } from 'playwright';
const b = await chromium.launch({ channel: 'chromium', headless: true });
const p = await b.newPage();
p.on('crash', () => console.log('CRASH'));
const srcs = {
  trivial: 'precision highp float; void main(){ gl_FragColor=vec4(1.); }',
  hash: 'precision highp float; float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5453); } void main(){ gl_FragColor=vec4(hash(gl_FragCoord.xy)); }',
  tex: 'precision highp float; uniform sampler2D P0; uniform vec2 res; void main(){ gl_FragColor=texture2D(P0, gl_FragCoord.xy/res); }',
  ht: 'precision highp float; uniform float cell; float ht(float tone, vec2 f, float a){ float c = cos(a), s = sin(a); vec2 q = vec2(c*f.x + s*f.y, -s*f.x + c*f.y) / cell; vec2 g = fract(q) - 0.5; float d = length(g) / 0.7071; float r = sqrt(clamp(tone, 0., 1.)); return clamp((r - d) * cell * 0.5 + 0.5, 0., 1.) * step(0.02, tone);} void main(){ gl_FragColor=vec4(ht(0.5, gl_FragCoord.xy, 0.3)); }',
};
for (const [k, src] of Object.entries(srcs)) {
  try {
    const r = await p.evaluate((src) => { const c = document.createElement('canvas'); const gl = c.getContext('webgl'); const s = gl.createShader(gl.FRAGMENT_SHADER); gl.shaderSource(s, src); gl.compileShader(s); return [gl.getShaderParameter(s, gl.COMPILE_STATUS), gl.getParameter(gl.RENDERER)]; }, src);
    console.log(k, r);
  } catch (e) { console.log(k, 'ERR', e.message.slice(0, 60)); break; }
}
await b.close();
