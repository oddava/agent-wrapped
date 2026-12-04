// Lab transport: 120 BPM loop, synthesized score, visual metronome, perf + CSP instrumentation,
// deterministic capture hook, and a reduced-motion rendition that holds settled poses.
//
// A scene is { update(t, dt, info) } where t is loop time in seconds. Scenes must be
// pure functions of t (or use motion.js `stepper` for simulations), which is what makes
// seek, pause, replay, frame capture and reduced motion all work for free.

import { render, SPB } from './synth.js';

const params = new URLSearchParams(location.search);
const CAPTURE = params.has('capture');

export async function lab(def) {
  const { id, title, tool, bars = 4, events = [], mount } = def;
  const dur = bars * 4 * SPB;
  const reducedQuery = matchMedia('(prefers-reduced-motion: reduce)');
  let reduced = reducedQuery.matches || params.has('reduced');
  const holds = def.holds ?? Array.from({ length: bars }, (_, b) => b * 2 + 1.6);

  document.title = `${id} ${title} — Coauthored lab`;
  const stage = document.getElementById('stage') ?? document.body.appendChild(Object.assign(document.createElement('main'), { id: 'stage' }));
  stage.classList.add('lab-stage');

  // ---- instrumentation -------------------------------------------------------------
  const violations = [];
  document.addEventListener('securitypolicyviolation', e => violations.push({ directive: e.effectiveDirective, blocked: e.blockedURI, sample: e.sample }));
  window.__labViolations = violations;
  const frames = [];
  window.__labStatsReset = () => { frames.length = 0; };
  window.__labStats = () => {
    const pct = (arr, p) => { const s = [...arr].sort((a, b) => a - b); return s.length ? +s[Math.min(s.length - 1, Math.floor(p * s.length))].toFixed(2) : null; };
    const raf = frames.map(f => f.raf).filter(x => x > 0), js = frames.map(f => f.js);
    return { n: frames.length, rafP50: pct(raf, 0.5), rafP95: pct(raf, 0.95), rafP99: pct(raf, 0.99), jsP50: pct(js, 0.5), jsP95: pct(js, 0.95), jsMax: pct(js, 1) };
  };

  // ---- HUD + metronome ---------------------------------------------------------------
  const hud = el('div', 'lab-hud');
  const label = el('div', 'lab-hud__label');
  label.append(el('b', '', id), el('span', '', ` ${title}`), el('i', '', tool));
  const metro = el('div', 'lab-metro');
  const dots = [0, 1, 2, 3].map(i => metro.appendChild(el('span', i === 0 ? 'is-down' : '')));
  const barNum = metro.appendChild(el('em', '', '1.1'));
  const keysHint = el('div', 'lab-hud__keys', 'space pause · R restart · M mute · B metronome · P reduced motion · H hide');
  hud.append(label, keysHint, metro);
  document.body.append(hud);
  const flash = document.body.appendChild(el('div', 'lab-metro-flash'));
  let showMetro = !params.has('nometro');
  const setMetro = v => { showMetro = v; metro.classList.toggle('is-off', !v); };
  setMetro(showMetro);
  if (params.has('nohud')) hud.classList.add('is-hidden');

  // ---- mount scene ---------------------------------------------------------------------
  const size = { w: innerWidth, h: innerHeight, dpr: Math.min(2, devicePixelRatio || 1) };
  const resizers = [];
  addEventListener('resize', () => { size.w = innerWidth; size.h = innerHeight; size.dpr = Math.min(2, devicePixelRatio || 1); resizers.forEach(f => f(size)); });
  await document.fonts.load('900 100px Anybody').catch(() => {});
  await document.fonts.ready;
  const scene = await mount(stage, { size, onResize: f => resizers.push(f), dur, reduced: () => reduced });

  // ---- clock + audio -------------------------------------------------------------------
  let audio = null;
  let running = false, pausedAt = 0, perfStart = 0, muted = false;
  const samples = CAPTURE ? null : render(events, dur);

  function elapsed() {
    if (!running) return pausedAt;
    if (audio) {
      const ctx = audio.ctx;
      const ts = ctx.getOutputTimestamp?.();
      const ct = ts && ts.contextTime > 0 ? ts.contextTime + (performance.now() - ts.performanceTime) / 1000 : ctx.currentTime - (ctx.outputLatency || 0);
      return Math.max(0, ct - audio.startAt);
    }
    return (performance.now() - perfStart) / 1000;
  }
  function startAudio(offset) {
    try {
      if (!audio) {
        const ctx = new AudioContext({ latencyHint: 'interactive' });
        const gain = ctx.createGain();
        gain.connect(ctx.destination);
        const buffer = ctx.createBuffer(1, samples.length, 48000);
        buffer.copyToChannel(samples, 0);
        audio = { ctx, gain, buffer, src: null, startAt: 0 };
      }
      const { ctx } = audio;
      audio.src?.stop();
      const src = ctx.createBufferSource();
      src.buffer = audio.buffer; src.loop = true; src.connect(audio.gain);
      const when = ctx.currentTime + 0.06;
      src.start(when, offset % dur);
      audio.src = src;
      audio.startAt = when - offset;
      audio.gain.gain.value = muted ? 0 : 1;
      return ctx.resume();
    } catch (err) {
      console.warn('audio unavailable, running silent', err);
      audio = null;
    }
  }
  function play(from = pausedAt) {
    running = true;
    perfStart = performance.now() - from * 1000;
    startAudio(from);
    document.body.classList.remove('is-paused');
  }
  function pause() {
    pausedAt = elapsed();
    running = false;
    audio?.src?.stop(); if (audio) audio.src = null;
    document.body.classList.add('is-paused');
  }

  // ---- frame ---------------------------------------------------------------------------
  let lastT = 0, lastRaf = 0, lastBeat = -1;
  function info(t) {
    const beats = t / SPB;
    return { beats, bar: Math.floor(beats / 4), beatInBar: Math.floor(beats) % 4, dur, size, reduced };
  }
  function draw(rawT) {
    let t = ((rawT % dur) + dur) % dur;
    if (reduced) { let h = holds[0]; for (const x of holds) if (x <= t) h = x; t = h; }
    const dt = Math.max(0, t - lastT);
    const j0 = performance.now();
    scene.update(t, dt, info(t));
    const js = performance.now() - j0;
    lastT = t;
    // metronome uses true time even in reduced mode
    const bt = (((rawT % dur) + dur) % dur) / SPB;
    const b = Math.floor(bt);
    dots.forEach((d, i) => d.classList.toggle('is-on', i === b % 4));
    barNum.textContent = `${Math.floor(b / 4) + 1}.${(b % 4) + 1}`;
    if (b !== lastBeat && showMetro && !CAPTURE) { flash.classList.remove('is-hit'); void flash.offsetWidth; flash.classList.add('is-hit'); }
    lastBeat = b;
    return js;
  }

  if (CAPTURE) {
    window.__lab = { id, dur, events, frame: t => draw(t) };
    draw(0);
    window.__labReady = true;
    return;
  }

  const startBtn = el('button', 'lab-start');
  startBtn.append(el('b', '', title), el('span', '', 'Start · 120 BPM · sound on'));
  document.body.append(startBtn);
  startBtn.focus();
  const startT = parseFloat(params.get('t') ?? '0');
  draw(startT); pausedAt = startT;
  document.body.classList.add('is-paused');
  startBtn.addEventListener('click', () => { startBtn.remove(); play(pausedAt); });

  addEventListener('keydown', e => {
    if (e.target.closest?.('.lab-start')) { if (e.key === ' ') return; }
    const k = e.key.toLowerCase();
    if (k === ' ') { e.preventDefault(); startBtn.remove(); running ? pause() : play(); }
    else if (k === 'r') { startBtn.remove(); pausedAt = 0; play(0); }
    else if (k === 'm') { muted = !muted; if (audio) audio.gain.gain.value = muted ? 0 : 1; }
    else if (k === 'b') setMetro(!showMetro);
    else if (k === 'p') { reduced = !reduced; document.body.classList.toggle('is-reduced', reduced); }
    else if (k === 'h') hud.classList.toggle('is-hidden');
    else if (k === 'arrowright' || k === 'arrowleft') {
      const cur = elapsed(); const nb = (Math.floor(cur / 2) + (k === 'arrowright' ? 1 : -1)) * 2;
      running ? play(Math.max(0, nb)) : (pausedAt = Math.max(0, nb), draw(pausedAt));
    }
  });
  reducedQuery.addEventListener?.('change', e => { reduced = e.matches; });

  function loop(now) {
    requestAnimationFrame(loop);
    const raf = lastRaf ? now - lastRaf : 0; lastRaf = now;
    if (!running) return;
    const js = draw(elapsed());
    frames.push({ raf, js });
    if (frames.length > 6000) frames.shift();
  }
  requestAnimationFrame(loop);
  window.__lab = { id, dur, play, pause };
  window.__labReady = true;
}

export function el(tag, cls = '', text) {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text != null) n.textContent = text;
  return n;
}

// Canvas helper: full-stage canvas with DPR handling.
export function canvas(stage, { dpr = true, context = '2d', className = 'lab-canvas', attrs } = {}) {
  const c = stage.appendChild(el('canvas', className));
  const ctx = context ? c.getContext(context, attrs) : null;
  const fit = () => {
    const r = Math.min(2, dpr ? devicePixelRatio || 1 : 1);
    c.width = Math.round(innerWidth * r); c.height = Math.round(innerHeight * r);
    if (context === '2d') ctx.setTransform(r, 0, 0, r, 0, 0);
  };
  fit();
  addEventListener('resize', fit);
  return { canvas: c, ctx };
}

// Palette shared by the lab pages. Flat, saturated, print-like: not a brand decision.
export const C = {
  ink: '#141217', paper: '#F3EEE3', cobalt: '#2335FF', tomato: '#FF4A1C', lemon: '#FFE03D',
  pink: '#FF9BD2', mint: '#27D79B', night: '#0E1240', violet: '#7B4DFF', sky: '#8FD3FF',
};
