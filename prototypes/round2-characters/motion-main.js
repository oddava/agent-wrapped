window.__csp = []; document.addEventListener('securitypolicyviolation', (e) => window.__csp.push(e.violatedDirective + ' ' + (e.sample || '')));
import { TESTS } from './motion.js';
await document.fonts.load('100px Dela'); await document.fonts.load('900 100px Archivo'); await document.fonts.load('100px Martian'); await document.fonts.load('100px DotGothic');
await document.fonts.ready;
const stage = document.getElementById('stage');
stage.style.width = '1920px'; stage.style.height = '1080px';
window.renderAt = (name, t) => { stage.innerHTML = TESTS[name].render(t); };
const p = new URLSearchParams(location.search);
if (p.get('play')) { const name = p.get('play'); const t0 = performance.now(); const loop = () => { window.renderAt(name, ((performance.now() - t0) / 1000) % TESTS[name].dur); requestAnimationFrame(loop); }; loop(); }
window.__ready = true;
