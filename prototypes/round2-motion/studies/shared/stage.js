// Study harness: a fixed-size stage scaled to the window, a seekable transport driven by
// the AudioContext clock when sound is on, a click track (or a music file), a bar.beat HUD,
// and a capture hook (window.__study) used by tools/record.mjs for frame-exact recordings.
//
// URL params: ?t=12.0 start time · ?capture=1 no HUD · ?ar=916 portrait stage
//             ?audio=<url> music file instead of the click · ?grid=1 safe-area overlay

import { renderClick, SR, BEAT, BAR, DEFAULT_HITS, DEFAULT_RISERS } from './click.js';

const q = new URLSearchParams(location.search);
export const CAPTURE = q.has('capture');
export const PORTRAIT = q.get('ar') === '916';

export function createStudy({ title = 'study', duration = 24, setup, hits = DEFAULT_HITS, risers = DEFAULT_RISERS, markers = [], portrait = PORTRAIT }) {
  const W = portrait ? 1080 : 1920;
  const H = portrait ? 1920 : 1080;
  document.title = title;
  const root = document.createElement('div');
  root.className = 'study-root';
  const stage = document.createElement('div');
  stage.className = 'stage';
  stage.style.width = W + 'px';
  stage.style.height = H + 'px';
  root.appendChild(stage);
  document.body.appendChild(root);

  const fit = () => {
    const hudH = CAPTURE ? 0 : 64;
    const s = Math.min(innerWidth / W, (innerHeight - hudH) / H);
    stage.style.transform = `translate(${(innerWidth - W * s) / 2}px, ${(innerHeight - hudH - H * s) / 2}px) scale(${s})`;
  };
  addEventListener('resize', fit);
  fit();

  const render = setup(stage, { W, H, portrait });
  const ready = render.ready;

  // ---------- transport ----------
  let t = Math.max(0, parseFloat(q.get('t') || '0') || 0);
  let playing = false;
  let ctx = null, buffer = null, src = null, ctxStart = 0, tStart = 0, perfStart = 0;
  const audioUrl = q.get('audio');

  async function ensureAudio() {
    if (!ctx) ctx = new AudioContext({ sampleRate: SR });
    if (ctx.state === 'suspended') await ctx.resume();
    if (!buffer) {
      if (audioUrl) {
        const ab = await (await fetch(audioUrl)).arrayBuffer();
        buffer = await ctx.decodeAudioData(ab);
      } else {
        const data = renderClick({ dur: duration + 2, hits, risers });
        buffer = ctx.createBuffer(1, data.length, SR);
        buffer.copyToChannel(data, 0);
      }
    }
  }
  function now() {
    if (!playing) return t;
    if (src && ctx) return tStart + (ctx.currentTime - ctxStart);
    return tStart + (performance.now() - perfStart) / 1000;
  }
  async function play() {
    if (playing) return;
    if (t >= duration) t = 0;
    try { await ensureAudio(); } catch (e) { console.warn('audio unavailable', e); }
    playing = true;
    tStart = t;
    perfStart = performance.now();
    if (ctx && buffer) {
      src = ctx.createBufferSource();
      src.buffer = buffer;
      src.connect(ctx.destination);
      ctxStart = ctx.currentTime + 0.03;
      src.start(ctxStart, t);
    }
    loop();
  }
  function pause() {
    t = now();
    playing = false;
    if (src) { try { src.stop(); } catch {} src = null; }
  }
  function seek(nt) {
    const was = playing;
    if (was) pause();
    t = Math.min(duration, Math.max(0, nt));
    draw();
    if (was) play();
  }
  function loop() {
    if (!playing) return;
    t = now();
    if (t >= duration) { t = duration; pause(); }
    draw();
    requestAnimationFrame(loop);
  }

  // ---------- HUD ----------
  let hud, clock, scrub, head, pulse;
  if (!CAPTURE) {
    hud = document.createElement('div');
    hud.className = 'hud';
    hud.innerHTML = `<button class="pp">▶</button><span class="clock"></span><span class="pulse"></span><div class="scrub"><div class="head"></div></div><span class="keys">space play · ←/→ beat · shift bar · G safe areas · H hide</span>`;
    document.body.appendChild(hud);
    clock = hud.querySelector('.clock');
    scrub = hud.querySelector('.scrub');
    head = hud.querySelector('.head');
    pulse = hud.querySelector('.pulse');
    for (let b = 0; b <= duration / BAR; b++) {
      const m = document.createElement('i');
      m.className = 'bar';
      m.style.left = (b * BAR / duration) * 100 + '%';
      if (b < duration / BAR) m.dataset.n = b + 1;
      scrub.appendChild(m);
    }
    for (const mk of markers) {
      const m = document.createElement('i');
      m.className = 'mk';
      m.style.left = (mk.t / duration) * 100 + '%';
      m.title = mk.label;
      scrub.appendChild(m);
    }
    hud.querySelector('.pp').onclick = () => (playing ? pause() : play());
    const scrubTo = (e) => {
      const r = scrub.getBoundingClientRect();
      seek(((e.clientX - r.left) / r.width) * duration);
    };
    scrub.addEventListener('pointerdown', (e) => { scrubTo(e); scrub.setPointerCapture(e.pointerId); scrub.onpointermove = scrubTo; });
    scrub.addEventListener('pointerup', () => { scrub.onpointermove = null; });
    addEventListener('keydown', (e) => {
      if (e.code === 'Space') { e.preventDefault(); playing ? pause() : play(); }
      else if (e.code === 'ArrowRight') seek(Math.floor(now() / (e.shiftKey ? BAR : BEAT) + 1.0001) * (e.shiftKey ? BAR : BEAT));
      else if (e.code === 'ArrowLeft') seek(Math.ceil(now() / (e.shiftKey ? BAR : BEAT) - 1.0001) * (e.shiftKey ? BAR : BEAT));
      else if (e.key === 'g') document.body.classList.toggle('grid');
      else if (e.key === 'h') document.body.classList.toggle('nohud');
      else if (e.key === 'r') seek(0);
    });
  }
  if (q.has('grid')) document.body.classList.add('grid');
  // 9:16 centre-crop guide for landscape stages, 16:9 guide for portrait
  const guide = document.createElement('div');
  guide.className = 'guide';
  if (!portrait) { guide.style.width = (H * 9) / 16 + 'px'; guide.style.height = H + 'px'; guide.style.left = (W - (H * 9) / 16) / 2 + 'px'; guide.style.top = '0'; }
  else { guide.style.width = W + 'px'; guide.style.height = (W * 9) / 16 + 'px'; guide.style.top = (H - (W * 9) / 16) / 2 + 'px'; guide.style.left = '0'; }
  stage.appendChild(guide);

  function draw() {
    render(t);
    if (clock) {
      const bar = Math.floor(t / BAR) + 1;
      const beat = Math.floor((t % BAR) / BEAT) + 1;
      const frac = (t % BEAT) / BEAT;
      clock.textContent = `${t.toFixed(2)}s  ${bar}.${beat}`;
      pulse.style.opacity = String(Math.max(0, 1 - frac * 3) * (beat === 1 ? 1 : 0.5));
      head.style.left = (t / duration) * 100 + '%';
      hud.querySelector('.pp').textContent = playing ? '❚❚' : '▶';
    }
  }

  window.__study = {
    duration,
    W, H,
    render: (nt) => { t = nt; draw(); },
    fontsReady: Promise.all([document.fonts.ready, ...(ready ? [ready] : [])]),
  };
  window.__study.fontsReady.then(draw);
  draw();
  return { stage, seek, play, pause };
}
