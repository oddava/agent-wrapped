// Coauthored 2026 · stories v1 · audio. One file per slide (entrance + a seamless loop) and a few one-shots, from
// production/round2/music/slides/slides.json (the music contract in production/round2/stories/BRIEF.md).
// Until/unless that manifest loads, the same interface is served by temporary slices of the v4.1 film mix.
//
// The engine works on any BaseAudioContext, so the walkthrough capture renders the exact same schedule offline.
// Picture ↔ audio: a slide's picture clock τ is 0 on the file's entry hit; when a file starts at context time `when`
// with the picture at τs, then τ(now) = now − (when − τs). Loop regions are whole bars, so the beat grid is continuous.

export const MANIFEST_URL = '/production/round2/music/slides/slides.json';
const BEAT = 1 / 3, E8 = BEAT / 2, E16 = BEAT / 4;

const FALLBACK = {
  src: '/production/round2/music/shortcut-parade-v4.ogg',
  // [from, to, entryHit, loopStart, loopEnd] in seconds of the v4.1 mix, loop points relative to `from`
  slides: {
    compact: [0.0, 4.0, 0, 1.3333, 4.0],
    ourturn: [4.0, 6.6667, 0, 1.3333, 2.6667],
    summary: [5.0, 6.6667, 0, 0.3333, 1.6667],
    quiz: [8.0, 10.6667, 0, 1.3333, 2.6667],
    reveal: [12.0, 14.6667, 0, 1.3333, 2.6667],
    soclose: [15.0, 17.3333, 0, 1.6667, 2.3333],
    night: [17.6667, 24.0, 0, 5.6667, 6.3333],
    talk: [24.3333, 28.0, 0, 2.4, 3.6667],
  },
  // the film's own clock ticks, so the night stays in sync with the stand-in audio
  nightSched: { lights: 0.3333, stage: 0.6667, header: 0.6667, run: 1.6667, hours: [2.3333, 3.0, 3.6667, 4.3333, 4.6667, 5.0], shutter: 5.3333, more: 6.6667 },
  oneshots: { 'guess-low': [9.5, 0.33], 'guess-high': [10.0, 0.4], higher: [11.0, 0.44], shutter: [23.0, 0.3], stinger: [25.3333, 1.37], skip: [15.6667, 0.3] },
};

async function decodeUrl(ctx, url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${res.status} ${url}`);
  return await ctx.decodeAudioData(await res.arrayBuffer());
}
async function decodeAny(ctx, url) {
  try { return await decodeUrl(ctx, url); } catch (e) { if (url.endsWith('.ogg')) return await decodeUrl(ctx, url.replace(/\.ogg$/, '.wav')); throw e; }
}
function slice(ctx, buf, from, to) {
  const a = Math.round(from * buf.sampleRate), b = Math.min(buf.length, Math.round(to * buf.sampleRate));
  const out = ctx.createBuffer(buf.numberOfChannels, b - a, buf.sampleRate);
  for (let c = 0; c < buf.numberOfChannels; c++) out.copyToChannel(buf.getChannelData(c).subarray(a, b), c);
  return out;
}
// the stand-in slices are cut from continuous music: blend the 10 ms before the loop start into the loop end (no click)
function smoothSeam(buf, ls, le) {
  const n = Math.round(0.01 * buf.sampleRate), a = Math.round(ls * buf.sampleRate), b = Math.round(le * buf.sampleRate);
  if (a - n < 0 || b > buf.length) return;
  for (let c = 0; c < buf.numberOfChannels; c++) {
    const d = buf.getChannelData(c);
    for (let i = 0; i < n; i++) { const k = (i + 1) / n; d[b - n + i] = d[b - n + i] * Math.cos((k * Math.PI) / 2) + d[a - n + i] * Math.sin((k * Math.PI) / 2); }
  }
}

/** bank = { source: 'manifest' | 'fallback', slides: { id: { buffer, hit, loopStart, loopEnd, sched? } }, oneshots: { name: { buffer, hit } } } */
export async function loadBank(ctx, { manifestUrl = MANIFEST_URL, forceFallback = false } = {}) {
  if (!forceFallback) {
    try {
      const res = await fetch(manifestUrl, { cache: 'no-cache' });
      if (!res.ok) throw new Error('no manifest');
      const m = await res.json();
      const base = manifestUrl.replace(/[^/]+$/, '');
      const sr = m.sampleRate || 48000;
      const slides = {}, oneshots = {};
      await Promise.all([
        ...Object.entries(m.slides).map(async ([id, s]) => {
          const buffer = await decodeAny(ctx, base + s.file);
          slides[id] = { buffer, hit: (s.entryHitSample || 0) / sr, loopStart: s.loopStartSample / sr, loopEnd: s.loopEndSample / sr };
          if (s.events) slides[id].events = s.events;
        }),
        ...Object.entries(m.oneshots || {}).map(async ([name, o]) => { oneshots[name] = { buffer: await decodeAny(ctx, base + o.file), hit: (o.hitSample || 0) / sr }; }),
      ]);
      return { source: 'manifest', bpm: m.bpm, slides, oneshots };
    } catch (e) {
      console.warn('slides.json unavailable, using the v4.1 stand-in slices:', e.message);
    }
  }
  const film = await decodeAny(ctx, FALLBACK.src);
  const slides = {}, oneshots = {};
  for (const [id, [from, to, hit, ls, le]] of Object.entries(FALLBACK.slides)) {
    const buffer = slice(ctx, film, from, to);
    smoothSeam(buffer, ls, le);
    slides[id] = { buffer, hit, loopStart: ls, loopEnd: le };
  }
  slides.night.sched = FALLBACK.nightSched;
  for (const [name, [at, len]] of Object.entries(FALLBACK.oneshots)) oneshots[name] = { buffer: slice(ctx, film, at, at + len), hit: 0 };
  return { source: 'fallback', bpm: 180, slides, oneshots };
}

export function createEngine(ctx, bank, { muted = false } = {}) {
  const master = ctx.createGain();
  master.gain.value = muted ? 0 : 1;
  master.connect(ctx.destination);
  let voice = null; // { src, gain, gridRef, cues: [] }
  const log = [];
  function stopVoice(v, when) {
    if (!v) return;
    const t = Math.max(when, ctx.currentTime);
    try { v.gain.gain.cancelScheduledValues(t); v.gain.gain.setValueAtTime(1, t); v.gain.gain.linearRampToValueAtTime(0, t + 0.08); v.src.stop(t + 0.1); } catch {}
    for (const c of v.cues) { try { if (c.when > t) c.src.stop(); } catch {} }
  }
  function play(buffer, when, offset = 0, gainNode = master) {
    const src = ctx.createBufferSource();
    src.buffer = buffer; src.connect(gainNode);
    src.start(Math.max(when, ctx.currentTime), Math.max(0, offset));
    return src;
  }
  return {
    bank,
    /** quantise to the running music's next eighth (or sixteenth) note */
    next(now, step = E8) {
      if (!voice) return now + 0.02;
      return voice.gridRef + Math.ceil((now + 0.02 - voice.gridRef) / step - 1e-9) * step;
    },
    nextEighth(now) { return this.next(now, E8); },
    nextSixteenth(now) { return this.next(now, E16); },
    /** start slide `id` at context time `when` with its picture at τs; returns the slide's zero (τ = now − zero) */
    start(id, τs, when) {
      stopVoice(voice, when);
      voice = null;
      const s = bank.slides[id];
      const zero = when - τs;
      if (!s) return zero;
      const f = τs + s.hit; // file time for picture τs (unrolled)
      const len = s.loopEnd - s.loopStart;
      const loops = len > 0.05 && s.loopEnd <= s.buffer.duration + 1e-3;
      let off = f;
      if (loops && f >= s.loopEnd) off = s.loopStart + ((f - s.loopStart) % len);
      const gain = ctx.createGain();
      gain.connect(master);
      const v = { src: null, gain, gridRef: zero - s.hit, cues: [], id };
      if (off < s.buffer.duration) {
        const src = ctx.createBufferSource();
        src.buffer = s.buffer;
        if (loops) { src.loop = true; src.loopStart = s.loopStart; src.loopEnd = s.loopEnd; }
        src.connect(gain);
        src.start(Math.max(when, ctx.currentTime), off);
        v.src = src;
      } else v.src = { stop() {} };
      voice = v;
      log.push({ id, when, off: +off.toFixed(4), τs: +τs.toFixed(4) });
      return zero;
    },
    /** a one-shot tied to the current slide (stopped if the slide changes first) */
    cue(name, when) {
      const o = bank.oneshots[name];
      if (!o || !voice) return;
      const src = play(o.buffer, when - o.hit, 0, voice.gain);
      voice.cues.push({ src, when });
      log.push({ cue: name, when });
    },
    /** a one-shot on an interaction (plays through the slide change) */
    oneshot(name, when) {
      const o = bank.oneshots[name];
      if (!o) return;
      play(o.buffer, when - o.hit, 0, master);
      log.push({ oneshot: name, when });
    },
    stop(when = ctx.currentTime) { stopVoice(voice, when); voice = null; },
    setMuted(m) { master.gain.setValueAtTime(m ? 0 : 1, ctx.currentTime); },
    log,
  };
}

/** the picture's clock: what is being HEARD now (context time corrected for output latency); frozen while suspended */
export function outputTime(ctx) {
  if (ctx.state !== 'running') return ctx.currentTime - (ctx.outputLatency || 0);
  const ts = ctx.getOutputTimestamp?.();
  if (ts && ts.contextTime > 0) return ts.contextTime + Math.min(0.1, (performance.now() - ts.performanceTime) / 1000);
  return ctx.currentTime - (ctx.outputLatency || 0) - (ctx.baseLatency || 0);
}

/** encode an AudioBuffer as 16-bit PCM WAV (for the capture's mux) */
export function toWav(buf, { float = false } = {}) {
  // 16-bit PCM by default; float = 32-bit IEEE (no clipping, for measuring the unlimited sum's real peaks)
  const ch = buf.numberOfChannels, n = buf.length, sr = buf.sampleRate, bps = float ? 4 : 2;
  const out = new DataView(new ArrayBuffer(44 + n * ch * bps));
  const w = (o, s) => [...s].forEach((c, i) => out.setUint8(o + i, c.charCodeAt(0)));
  w(0, 'RIFF'); out.setUint32(4, 36 + n * ch * bps, true); w(8, 'WAVE'); w(12, 'fmt '); out.setUint32(16, 16, true); out.setUint16(20, float ? 3 : 1, true);
  out.setUint16(22, ch, true); out.setUint32(24, sr, true); out.setUint32(28, sr * ch * bps, true); out.setUint16(32, ch * bps, true); out.setUint16(34, bps * 8, true);
  w(36, 'data'); out.setUint32(40, n * ch * bps, true);
  const data = [...Array(ch)].map((_, c) => buf.getChannelData(c));
  let o = 44;
  if (float) for (let i = 0; i < n; i++) for (let c = 0; c < ch; c++) { out.setFloat32(o, data[c][i], true); o += 4; }
  else for (let i = 0; i < n; i++) for (let c = 0; c < ch; c++) { const v = Math.max(-1, Math.min(1, data[c][i])); out.setInt16(o, v < 0 ? v * 0x8000 : v * 0x7fff, true); o += 2; }
  return new Uint8Array(out.buffer);
}
