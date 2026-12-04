// Coauthored 2026 · proof v2 runtime: one transport on the cue's audio clock, one rAF loop, a retained stage.
// ?cue=shortcut-parade (default) | double-take | pocket-change | fast-hands · ?t=12 · ?reduced · ?layout=portrait|landscape
// ?fixture=night-owl (any production/fixtures/<name>.json) · ?capture (frame-exact hook for the recorder)
// Keys (no modifiers): Space/K play-pause · ←/→ one beat · Shift+←/→ previous/next card · M mute · R restart

import { frameAt, measure, DURATION, captions, DEFS, STAB } from './scene.js';
import { createStage } from './render.js';
import { loadFacts } from './data.js';

const q = new URLSearchParams(location.search);
const CAPTURE = q.has('capture');
const CUE = (q.get('cue') || 'shortcut-parade-v4').replace(/[^a-z0-9-]/g, '');
const FIXTURE = (q.get('fixture') || 'night-owl').replace(/[^a-z-]/g, '');
const rmQuery = matchMedia('(prefers-reduced-motion: reduce)');
const M = { reduced: q.has('reduced') || rmQuery.matches };
if (CAPTURE) document.body.classList.add('capture');

// ---------------------------------------------------------------- stage (aria-hidden; the transcript carries the words)
const NS = 'http://www.w3.org/2000/svg';
const frameEl = document.getElementById('frame');
frameEl.setAttribute('aria-hidden', 'true');
const svg = document.createElementNS(NS, 'svg');
const bg = document.createElementNS(NS, 'rect');
const defs = document.createElementNS(NS, 'g');
const world = document.createElementNS(NS, 'g');
const top = document.createElementNS(NS, 'g');
svg.append(bg, defs, world, top);
frameEl.appendChild(svg);
const grainEl = document.createElement('div');
grainEl.className = 'grain';
frameEl.appendChild(grainEl);
const stageWorld = createStage(world), stageTop = createStage(top);

// generated grain (replaces a 1.5 MB PNG): 256 px of noise, applied through CSSOM
{
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const x = c.getContext('2d'), img = x.createImageData(256, 256);
  let s = 7; const r = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
  for (let i = 0; i < img.data.length; i += 4) { const v = r() * 255; img.data[i] = img.data[i + 1] = img.data[i + 2] = v; img.data[i + 3] = 40; }
  x.putImageData(img, 0, 0);
  grainEl.style.backgroundImage = `url(${c.toDataURL()})`;
}

let L = null, D = null, ready = false;
function layout() {
  const vw = innerWidth, vh = innerHeight;
  const forced = q.get('layout');
  const P = forced ? forced === 'portrait' : vw / vh < 0.8;
  const W = P ? 1080 : 1920;
  const H = Math.round((W * vh) / vw); // fill edge to edge: the composition adapts, no letterbox
  L = { W, H, P };
  svg.setAttribute('viewBox', `0 0 ${W} ${H}`); svg.setAttribute('width', W); svg.setAttribute('height', H);
  bg.setAttribute('width', W + 40); bg.setAttribute('height', H + 40); bg.setAttribute('x', -20); bg.setAttribute('y', -20);
  frameEl.style.width = W + 'px'; frameEl.style.height = H + 'px';
  frameEl.style.transform = `scale(${vw / W})`;
  stageWorld.commit([]); stageTop.commit([]); // positions depend on the layout: rebuild
  draw(clock.now());
}

// ---------------------------------------------------------------- transport (one source of truth, one loop)
const clock = (() => {
  let ctx = null, gain = null, buffer = null, src = null, startAt = 0, perfStart = 0;
  let state = 'idle', pausedAt = Math.max(0, parseFloat(q.get('t') || '0') || 0), gen = 0, raf = 0, muted = q.has('muted'), loadP = null;
  const listeners = new Set();
  const emit = () => listeners.forEach((f) => f(state));
  async function ensureAudio() {
    if (!ctx) {
      ctx = new AudioContext({ latencyHint: 'interactive' });
      gain = ctx.createGain(); gain.connect(ctx.destination);
      ctx.addEventListener('statechange', () => { if (ctx.state !== 'running' && state === 'playing') pause('audio-interrupted'); });
    }
    if (ctx.state === 'suspended') await ctx.resume().catch(() => {});
    if (!buffer) {
      loadP ??= (async () => {
        for (const ext of ['ogg', 'wav']) {
          try { return await ctx.decodeAudioData(await (await fetch(`/production/round2/music/${CUE}.${ext}`)).arrayBuffer()); } catch { /* next */ }
        }
        return null;
      })();
      buffer = await loadP;
    }
  }
  function now() {
    if (state !== 'playing') return pausedAt;
    if (src && ctx) {
      const ts = ctx.getOutputTimestamp?.();
      const ct = ts && ts.contextTime > 0 ? ts.contextTime + (performance.now() - ts.performanceTime) / 1000 : ctx.currentTime - (ctx.outputLatency || 0);
      return Math.max(0, ct - startAt);
    }
    return (performance.now() - perfStart) / 1000;
  }
  function stopSrc() { if (src) { src.onended = null; try { src.stop(); } catch {} src = null; } }
  function startSrc(from) {
    stopSrc();
    perfStart = performance.now() - from * 1000;
    if (ctx && buffer && from < buffer.duration) {
      src = ctx.createBufferSource(); src.buffer = buffer; src.connect(gain);
      const when = ctx.currentTime + 0.04;
      src.start(when, from); startAt = when - from;
      gain.gain.value = muted ? 0 : 1;
      src.onended = () => { if (state === 'playing') { pausedAt = Math.min(now(), DURATION); state = 'ended'; emit(); draw(DURATION); } };
    }
  }
  function loop() {
    raf = 0;
    if (state !== 'playing') return;
    const t = now();
    if (t >= DURATION && !src) { pausedAt = DURATION; state = 'ended'; emit(); draw(DURATION); return; }
    draw(Math.min(t, DURATION));
    raf = requestAnimationFrame(loop);
  }
  const kick = () => { if (!raf) raf = requestAnimationFrame(loop); };
  async function play(from = pausedAt) {
    if (state === 'playing' || state === 'loading') return;
    if (from >= DURATION - 0.01) from = 0;
    const my = ++gen;
    state = 'loading'; emit();
    try { await ensureAudio(); } catch { /* silent fallback */ }
    if (my !== gen) return; // paused or restarted while loading
    state = 'playing'; emit();
    startSrc(from);
    kick();
  }
  function pause(reason = 'user') {
    if (state === 'loading') { gen++; state = 'paused'; emit(); return; }
    if (state !== 'playing') return;
    pausedAt = Math.min(now(), DURATION);
    gen++; state = 'paused'; stopSrc(); emit();
    if (raf) { cancelAnimationFrame(raf); raf = 0; }
    draw(pausedAt);
    clock.reason = reason;
  }
  function seek(t) {
    t = Math.min(DURATION, Math.max(0, t));
    // never park on an impact or shutter frame while paused: step to the settled frame
    if (state !== 'playing' && t >= STAB.reveal && t < STAB.reveal + 0.08) t = STAB.reveal + 0.1;
    if (state === 'playing') { if (t >= DURATION) { pause(); pausedAt = DURATION; draw(t); return; } startSrc(t); kick(); }
    else { pausedAt = t; draw(t); }
  }
  return {
    now, play, pause, seek, kick, on: (f) => listeners.add(f), get state() { return state; },
    toggle: () => (state === 'playing' || state === 'loading' ? pause() : play()),
    restart: () => { if (state === 'playing') seek(0); else { pausedAt = 0; play(0); } },
    mute: () => { muted = !muted; if (gain) gain.gain.value = muted ? 0 : 1; emit(); return muted; },
    get muted() { return muted; },
  };
})();

// ---------------------------------------------------------------- draw
let lastCap = -1, CAPS = [];
const live = document.getElementById('live');
window.__perf = { draws: [], html: [] };
function draw(t) {
  if (!ready || !L) return;
  const t0 = performance.now();
  window.__t = Math.min(t, DURATION);
  const f = frameAt(Math.min(t, DURATION), L, D, M);
  bg.setAttribute('fill', f.ground);
  document.body.style.background = f.ground;
  world.setAttribute('transform', f.cam || '');
  stageWorld.commit(f.items);
  stageTop.commit(f.chrome);
  grainEl.style.backgroundPosition = `${(f.grainSeed * 173) % 256}px ${(f.grainSeed * 97) % 256}px`;
  const cap = CAPS.filter(([a]) => a <= t + 1e-6).pop();
  if (cap && cap[0] !== lastCap && !CAPTURE) { lastCap = cap[0]; live.textContent = cap[1]; }
  const dt = performance.now() - t0;
  if (clock.state === 'playing') { window.__perf.draws.push(dt); window.__perf.html.push(stageWorld.stats().html); if (window.__perf.draws.length > 8000) window.__perf.draws.shift(); }
}

// ---------------------------------------------------------------- boot
const fontsReady = (async () => {
  await Promise.allSettled(['900 100px Archivo', '800 40px Archivo', '700 40px Archivo', '40px Dela', '500 20px Martian', '700 20px Martian'].map((f) => document.fonts.load(f)));
  try { D = await loadFacts(`/production/fixtures/${FIXTURE}.json`, { forceCoarse: q.get('precision') === 'coarse' }); } catch (e) { document.getElementById('error').hidden = false; throw e; }
  CAPS = captions(D);
  const ol = document.getElementById('transcript');
  ol.replaceChildren(...CAPS.map(([, s]) => Object.assign(document.createElement('li'), { textContent: s })));
  defs.innerHTML = DEFS();
  ready = true;
  layout();
})();
addEventListener('resize', layout);
rmQuery.addEventListener?.('change', (e) => { M.reduced = e.matches || q.has('reduced'); draw(clock.now()); });
document.addEventListener('visibilitychange', () => { if (document.hidden) clock.pause('hidden'); });
addEventListener('pagehide', () => clock.pause('hidden'));

// recorder hook (prototypes/round2-motion/tools/record.mjs drives window.__study.render(t))
window.__study = { duration: DURATION, render: (t) => draw(t), fontsReady };

// ---------------------------------------------------------------- controls (visible, touch-sized; keyboard without modifiers)
if (!CAPTURE) {
  const cards = () => CAPS.map(([a]) => a);
  const prevCard = () => { const t = clock.now(); const c = cards().filter((a) => a < t - 0.25).pop() ?? 0; clock.seek(c); };
  const nextCard = () => { const t = clock.now(); const c = cards().find((a) => a > t + 0.05); clock.seek(c ?? DURATION); };
  const ui = document.getElementById('controls');
  const btn = (id) => ui.querySelector(`[data-act="${id}"]`);
  const sync = () => {
    const playing = clock.state === 'playing' || clock.state === 'loading';
    btn('play').textContent = playing ? 'Pause' : clock.state === 'ended' ? 'Replay' : 'Play';
    btn('play').setAttribute('aria-pressed', String(playing));
    btn('mute').textContent = clock.muted ? 'Sound off' : 'Sound on';
    btn('mute').setAttribute('aria-pressed', String(clock.muted));
  };
  clock.on(sync);
  ui.addEventListener('click', (e) => {
    const a = e.target.closest('[data-act]')?.dataset.act;
    if (a === 'play') clock.state === 'ended' ? clock.restart() : clock.toggle();
    else if (a === 'prev') prevCard();
    else if (a === 'next') nextCard();
    else if (a === 'mute') clock.mute();
    else if (a === 'restart') clock.restart();
  });
  frameEl.addEventListener('click', () => clock.toggle()); // tap the picture to pause / play
  const start = document.getElementById('start');
  const begin = (muted) => { if (muted && !clock.muted) clock.mute(); start.hidden = true; ui.hidden = false; sync(); clock.play(); btn('play').focus(); };
  start.querySelector('[data-act="start"]').addEventListener('click', () => begin(false));
  start.querySelector('[data-act="start-muted"]').addEventListener('click', () => begin(true));
  fontsReady.then(() => start.querySelector('[data-act="start"]').focus());
  addEventListener('keydown', (e) => {
    if (!start.hidden || e.ctrlKey || e.metaKey || e.altKey) return; // nothing acts behind the start screen; leave browser shortcuts alone
    if (e.target.closest?.('button') && (e.key === ' ' || e.key === 'Enter')) return; // the focused button handles it
    const k = e.key.toLowerCase();
    if (k === ' ' || k === 'k') { e.preventDefault(); clock.toggle(); }
    else if (k === 'arrowright' || k === 'arrowleft') {
      e.preventDefault();
      if (e.shiftKey) (k === 'arrowright' ? nextCard : prevCard)();
      else { const b = 1 / 3, cur = clock.now(); clock.seek((Math.floor(cur / b + 1e-6) + (k === 'arrowright' ? 1 : -1)) * b); }
    } else if (k === 'm') clock.mute();
    else if (k === 'r') clock.restart();
  });
}
