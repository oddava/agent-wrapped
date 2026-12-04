// Coauthored 2026 · proof runtime: one transport on the cue's audio clock.
// ?cue=shortcut-parade (default) | double-take | pocket-change | fast-hands · ?t=12 start time
// ?capture (frame-exact hook for the recorder) · ?reduced (force reduced motion) · ?layout=portrait|landscape
// Keys: Space play/pause · ← → one beat · M mute · R restart · H hide HUD

import { frameAt, measure, DURATION, CAPTIONS } from './scene.js';
import { INK } from '/prototypes/round2-characters/kit.js';

const q = new URLSearchParams(location.search);
const CAPTURE = q.has('capture');
const CUE = (q.get('cue') || 'shortcut-parade').replace(/[^a-z-]/g, '');
const rmQuery = matchMedia('(prefers-reduced-motion: reduce)');
const M = { reduced: q.has('reduced') || rmQuery.matches, yearSize: null };
if (CAPTURE) document.body.classList.add('capture');

// ---------------------------------------------------------------- stage
const frameEl = document.getElementById('frame');
const NS = 'http://www.w3.org/2000/svg';
const svg = document.createElementNS(NS, 'svg');
const bgRect = document.createElementNS(NS, 'rect');
const cam = document.createElementNS(NS, 'g');
const flashRect = document.createElementNS(NS, 'rect');
svg.append(bgRect, cam, flashRect);
flashRect.setAttribute('fill', '#ffffff');
frameEl.appendChild(svg);
const grainEl = document.createElement('div');
grainEl.className = 'grain';
frameEl.appendChild(grainEl);
const live = document.getElementById('live');
let L = null;
function layout() {
  const vw = innerWidth, vh = innerHeight;
  const forced = q.get('layout');
  const P = forced ? forced === 'portrait' : vw / vh < 0.8;
  const W = P ? 1080 : 1920, H = P ? 1920 : 1080;
  L = { W, H, P };
  for (const el of [svg]) { el.setAttribute('viewBox', `0 0 ${W} ${H}`); el.setAttribute('width', W); el.setAttribute('height', H); }
  bgRect.setAttribute('width', W); bgRect.setAttribute('height', H);
  flashRect.setAttribute('width', W); flashRect.setAttribute('height', H);
  const s = Math.min(vw / W, vh / H);
  frameEl.style.width = W + 'px'; frameEl.style.height = H + 'px';
  frameEl.style.transform = `translate(${(vw - W * s) / 2}px, ${(vh - H * s) / 2}px) scale(${s})`;
  draw(now());
}
M.yearSize = (L) => ((L.P ? L.W + 40 : L.W - 80) / measure('2026', 'ax', 100, -0.04)) * 100;

// ---------------------------------------------------------------- transport (audio clock)
let cue = null, ctx = null, buffer = null, src = null, gain = null;
let running = false, pausedAt = Math.max(0, parseFloat(q.get('t') || '0') || 0), startAt = 0, perfStart = 0, muted = false;
const BEAT = () => 60 / (cue?.bpm || 180);
async function loadCue() {
  cue = await (await fetch(`/production/round2/music/${CUE}.cues.json`)).json();
}
async function ensureAudio() {
  if (!ctx) { ctx = new AudioContext({ latencyHint: 'interactive' }); gain = ctx.createGain(); gain.connect(ctx.destination); }
  if (ctx.state === 'suspended') await ctx.resume();
  if (!buffer) {
    for (const ext of ['ogg', 'wav']) {
      try { buffer = await ctx.decodeAudioData(await (await fetch(`/production/round2/music/${CUE}.${ext}`)).arrayBuffer()); break; } catch { /* try next */ }
    }
  }
}
function now() {
  if (!running) return pausedAt;
  if (src && ctx) {
    const ts = ctx.getOutputTimestamp?.();
    const ct = ts && ts.contextTime > 0 ? ts.contextTime + (performance.now() - ts.performanceTime) / 1000 : ctx.currentTime - (ctx.outputLatency || 0);
    return Math.max(0, ct - startAt);
  }
  return (performance.now() - perfStart) / 1000;
}
async function play(from = pausedAt) {
  if (from >= DURATION) from = 0;
  await ensureAudio().catch(() => {});
  stopSrc();
  running = true;
  perfStart = performance.now() - from * 1000;
  if (ctx && buffer) {
    src = ctx.createBufferSource(); src.buffer = buffer; src.connect(gain);
    const when = ctx.currentTime + 0.05;
    src.start(when, from); startAt = when - from;
    gain.gain.value = muted ? 0 : 1;
  }
  requestAnimationFrame(loop);
}
function stopSrc() { if (src) { try { src.stop(); } catch {} src = null; } }
function pause() { pausedAt = now(); running = false; stopSrc(); draw(pausedAt); }
function seek(t) { const was = running; if (was) { running = false; stopSrc(); } pausedAt = Math.min(DURATION, Math.max(0, t)); if (was) play(pausedAt); else draw(pausedAt); }

// ---------------------------------------------------------------- draw
let lastCap = -1, hud;
function draw(t) {
  if (!L || !M.ready) return;
  const f = frameAt(Math.min(t, DURATION), L, M);
  bgRect.setAttribute('fill', f.ground);
  document.body.style.background = f.ground; // letterbox matches the ground
  cam.setAttribute('transform', `translate(${L.W / 2 + f.cam.x} ${L.H / 2 + f.cam.y}) scale(${f.cam.s}) translate(${-L.W / 2} ${-L.H / 2})`);
  cam.innerHTML = f.s;
  flashRect.setAttribute('opacity', String(f.flash));
  grainEl.className = f.ground === '#F4F1EA' ? 'grain' : 'grain on-dark';
  grainEl.style.backgroundPosition = `${(f.grainSeed * 173) % 512}px ${(f.grainSeed * 97) % 512}px`;
  const cap = CAPTIONS.filter(([a]) => a <= t).pop();
  if (cap && cap[0] !== lastCap && !CAPTURE) { lastCap = cap[0]; live.textContent = cap[1]; }
  if (hud) hud.textContent = `${CUE} · ${t.toFixed(2)} s · ${M.reduced ? 'reduced motion · ' : ''}space · ←/→ beat · M mute · R restart`;
}
function loop() {
  if (!running) return;
  const t = now();
  if (t >= DURATION) { pausedAt = DURATION; running = false; stopSrc(); draw(DURATION); return; }
  draw(t);
  requestAnimationFrame(loop);
}

// ---------------------------------------------------------------- boot
const ready = (async () => {
  await Promise.all([document.fonts.load('900 100px Archivo'), document.fonts.load('40px Dela'), document.fonts.load('500 20px Martian'), document.fonts.load('700 20px Martian'), document.fonts.load('800 40px Archivo')]);
  await document.fonts.ready;
  await loadCue().catch(() => { cue = { bpm: 180 }; });
  M.ready = true;
  layout();
})();
addEventListener('resize', layout);
rmQuery.addEventListener?.('change', (e) => { M.reduced = e.matches || q.has('reduced'); draw(now()); });

// recorder hook (prototypes/round2-motion/tools/record.mjs drives window.__study.render(t))
window.__study = { duration: DURATION, render: (t) => draw(t), fontsReady: ready, get W() { return L?.W; }, get H() { return L?.H; } };

if (!CAPTURE) {
  hud = document.createElement('div'); hud.className = 'hud'; document.body.appendChild(hud);
  const start = document.createElement('button');
  start.className = 'start';
  start.innerHTML = '<span>Your 2026 is ready<span class="cur"></span></span><small>Press start · sound on · space to pause</small>';
  document.body.appendChild(start);
  ready.then(() => start.focus());
  start.addEventListener('click', () => { start.remove(); play(pausedAt); });
  addEventListener('keydown', (e) => {
    const k = e.key.toLowerCase();
    if (k === ' ') { e.preventDefault(); start.remove(); running ? pause() : play(); }
    else if (k === 'arrowright' || k === 'arrowleft') {
      e.preventDefault();
      const b = BEAT(), cur = now();
      seek((Math.floor(cur / b + 1e-6) + (k === 'arrowright' ? 1 : -1)) * b);
    } else if (k === 'm') { muted = !muted; if (gain) gain.gain.value = muted ? 0 : 1; }
    else if (k === 'r') { start.remove(); seek(0); if (!running) play(0); }
    else if (k === 'h') hud.classList.toggle('hidden');
  });
}
