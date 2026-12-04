// Coauthored 2026 · stories v2 · adaptive music (production/round2/stories/BRIEF-v2.md §2).
// ONE continuous Shortcut Parade transport from Play to the share card. A slide change changes the arrangement:
//   · same section  → the stem layers ramp over one beat, starting on the next beat; the picture starts on that beat;
//   · new section   → it enters on the next bar line (bar-synced; chorus enters at its bar 1), preceded by the
//                     section's fill when the bar line is ≥ 1 beat away; the slide's key hit lands on that downbeat;
//   · accents       → one-shots only on the slides that earn one (the manifest's `accent`, plus a few in-slide cues).
// Manifest: production/round2/music/adaptive/adaptive.json. Until it lands, a stand-in serves the same interface from
// the v1 per-slide loops (production/round2/music/slides): one loop per section, one "mix" stem, loudness-trimmed.
// Works on any BaseAudioContext (the capture renders the identical schedule offline).

export const ADAPTIVE_URL = '/production/round2/music/adaptive/adaptive.json';
const STANDIN_URL = '/production/round2/music/slides/slides.json';
export const BEAT = 1 / 3, BAR = 4 / 3;

/** section per slide (the brief's table); used when the manifest has no entry for a slide */
export const SECTION_OF = {
  compact: 'intro', ourturn: 'intro', summary: 'intro',
  harnesses: 'groove', crew: 'groove', orchestra: 'groove', pilot: 'groove', bounce: 'groove',
  quiz: 'tension', soclose: 'tension', mainevent: 'tension',
  reveal: 'chorus', identity: 'chorus', share: 'chorus',
  nightshift: 'night', night: 'night', talk: 'night',
  // v2.1 act two (the manifest maps these; this is the stand-in's fallback)
  phrases: 'groove', c0: 'groove', c1: 'groove', c1b: 'groove', c2: 'groove', c3: 'groove', c4: 'tension', c5: 'tension', c6: 'tension',
};
const ACCENT_SLIDES = new Set(['ourturn', 'summary', 'quiz', 'reveal', 'soclose', 'night', 'talk', 'identity']);

async function decode(ctx, url) {
  const get = async (u) => { const r = await fetch(u); if (!r.ok) throw new Error(`${r.status} ${u}`); return ctx.decodeAudioData(await r.arrayBuffer()); };
  try { return await get(url); } catch (e) { if (url.endsWith('.ogg')) return get(url.replace(/\.ogg$/, '.wav')); throw e; }
}
function slice(ctx, buf, from, to, fade = 0.004) {
  const sr = buf.sampleRate, a = Math.round(from * sr), b = Math.min(buf.length, Math.round(to * sr));
  const out = ctx.createBuffer(buf.numberOfChannels, b - a, sr);
  const nf = Math.round(fade * sr), nt = Math.round(0.06 * sr);
  for (let c = 0; c < buf.numberOfChannels; c++) {
    const d = buf.getChannelData(c).slice(a, b);
    for (let i = 0; i < nf && i < d.length; i++) d[i] *= i / nf;
    for (let i = 0; i < nt && i < d.length; i++) d[d.length - 1 - i] *= i / nt;
    out.copyToChannel(d, c);
  }
  return out;
}

/** bank = { source, sections: { id: { stems: {name: AudioBuffer}, loopStart, loopEnd, bars, gainDb } },
 *           slides: { id: { section, layers, accent } }, fills: { section: AudioBuffer }, oneshots: { name: { buffer, hit } } } */
export async function loadAdaptive(ctx, { forceStandIn = false } = {}) {
  if (!forceStandIn) {
    try {
      const res = await fetch(ADAPTIVE_URL, { cache: 'no-cache' });
      if (!res.ok) throw new Error('no adaptive manifest');
      const m = await res.json();
      const base = ADAPTIVE_URL.replace(/[^/]+$/, ''), sr = m.sampleRate || 48000;
      const sections = {}, fills = {}, oneshots = {};
      await Promise.all([
        ...Object.entries(m.sections).map(async ([id, s]) => {
          const stems = {};
          await Promise.all(Object.entries(s.stems).map(async ([nm, f]) => { stems[nm] = await decode(ctx, base + f); }));
          sections[id] = { stems, loopStart: s.loopStartSample / sr, loopEnd: s.loopEndSample / sr, bars: s.bars || 16, gainDb: s.gainDb || 0 };
        }),
        ...Object.entries(m.fills || {}).map(async ([id, f]) => { fills[id] = await decode(ctx, base + f); }),
        ...Object.entries(m.oneshots || {}).map(async ([nm, o]) => { oneshots[nm] = { buffer: await decode(ctx, base + o.file), hit: (o.hitSample || 0) / sr }; }),
      ]);
      return { source: 'adaptive', sections, slides: m.slides || {}, fills, oneshots, safety: await calibrateSafety(ctx.sampleRate) };
    } catch (e) { console.warn('adaptive.json unavailable, using the stand-in:', e.message); }
  }
  // ---- stand-in: the v1 slide files' seamless loop regions as five sections, levels trimmed toward the brief's window
  const m = await (await fetch(STANDIN_URL)).json();
  const base = STANDIN_URL.replace(/[^/]+$/, ''), sr = m.sampleRate || 48000;
  const files = {};
  await Promise.all(Object.entries(m.slides).map(async ([id, s]) => { files[id] = { buf: await decode(ctx, base + s.file), ls: s.loopStartSample / sr, le: s.loopEndSample / sr }; }));
  // README levels (LUFS-S): compact −18.0, summary −13.5, soclose −25.5, reveal −11.2, night −21.0 → ≈ −15 / −14 / −17.5 / −11.7 / −16
  const MAP = { intro: ['compact', 3], groove: ['summary', -0.5], tension: ['soclose', 8], chorus: ['reveal', -0.5], night: ['night', 5] };
  const sections = {};
  for (const [sec, [id, gainDb]] of Object.entries(MAP)) {
    const f = files[id];
    sections[sec] = { stems: { mix: f.buf }, loopStart: f.ls, loopEnd: f.le, bars: Math.round((f.le - f.ls) / BAR), gainDb };
  }
  const oneshots = {};
  await Promise.all(Object.entries(m.oneshots || {}).map(async ([nm, o]) => { oneshots[nm] = { buffer: await decode(ctx, base + o.file), hit: 0 }; }));
  // accents cut from the slide files' own entry hits (the music agent's renders), trimmed to the hit and its ring
  oneshots['hit-ourturn'] = { buffer: slice(ctx, files.ourturn.buf, 0, 0.7), hit: 0, gainDb: 0 };
  oneshots['hit-summary'] = { buffer: slice(ctx, files.summary.buf, 0, 0.45), hit: 0, gainDb: -2 };
  oneshots['stomp'] = { buffer: slice(ctx, files.summary.buf, 1.0, 1.42), hit: 0, gainDb: -2 };
  oneshots['hit-reveal'] = { buffer: slice(ctx, files.reveal.buf, 0, 1.2), hit: 0, gainDb: -3 };
  oneshots['soclose'] = { buffer: slice(ctx, files.soclose.buf, 1.0, 1.65), hit: 0, gainDb: 6 };
  oneshots['identity'] = oneshots['hit-reveal'];
  oneshots['hit-night'] = { buffer: slice(ctx, files.night.buf, 0, 0.5), hit: 0, gainDb: 4 };
  const slides = {
    ourturn: { accent: 'hit-ourturn' }, summary: { accent: 'hit-summary' }, reveal: { accent: 'hit-reveal' }, identity: { accent: null },
  };
  return { source: 'stand-in', sections, slides, fills: {}, oneshots, safety: await calibrateSafety(ctx.sampleRate) };
}

const LIMIT = { threshold: -1.5, knee: 0, ratio: 20, attack: 0.001, release: 0.08 };
function safetyStage(ctx) { const c = ctx.createDynamicsCompressor(); for (const [k, v] of Object.entries(LIMIT)) c[k].value = v; return c; }
/** The browser's compressor adds its own makeup gain (Chrome: ≈ +0.85 dB at these settings) and a fixed lookahead
 *  (Chrome: 6 ms). Measure both once, offline, so the safety stage changes nothing below its threshold. */
export async function calibrateSafety(sampleRate = 48000) {
  try {
    const n = Math.round(sampleRate * 0.25), oc = new OfflineAudioContext(1, n, sampleRate);
    const buf = oc.createBuffer(1, n, sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = i === Math.round(sampleRate * 0.1) ? 0.03 : 0.03 * Math.sin((2 * Math.PI * 1000 * i) / sampleRate) * (i > sampleRate * 0.12 ? 1 : 0);
    const src = oc.createBufferSource(); src.buffer = buf; const c = safetyStage(oc); src.connect(c); c.connect(oc.destination); src.start();
    const o = (await oc.startRendering()).getChannelData(0);
    let ei = 0, eo = 0; for (let i = Math.round(sampleRate * 0.17); i < n - 400; i++) { ei += d[i] * d[i]; eo += o[i] * o[i]; }
    let lag = 0, best = 0; for (let i = Math.round(sampleRate * 0.1); i < Math.round(sampleRate * 0.1) + 1200; i++) if (Math.abs(o[i]) > best) { best = Math.abs(o[i]); lag = i - Math.round(sampleRate * 0.1); }
    return { trim: Math.sqrt(ei / eo), latency: lag / sampleRate };
  } catch { return { trim: 1, latency: 0 }; }
}

export function createAdaptive(ctx, bank, { muted = false, limiter: useLimiter = true } = {}) {
  // the safety stage: the summed score peaks ≈ −1.2 dBTP; a high-threshold, fast compressor only catches overs (it must not pump).
  // Its makeup gain is trimmed back out, and its lookahead is reported as `latency` so the picture clock can follow the sound.
  const limiter = safetyStage(ctx);
  const trim = ctx.createGain();
  const cal = useLimiter ? bank.safety || { trim: 1, latency: 0 } : { trim: 1, latency: 0 };
  trim.gain.value = cal.trim;
  const master = ctx.createGain();
  master.gain.value = muted ? 0 : 1;
  if (useLimiter) { master.connect(limiter); limiter.connect(trim); trim.connect(ctx.destination); } else master.connect(ctx.destination);
  const dB = (x) => Math.pow(10, (x || 0) / 20);
  let T0 = 0, voice = null, slideCues = [];
  const log = [];
  const nextGrid = (t, step) => T0 + Math.ceil((t - T0) / step - 1e-9) * step;
  const confOf = (id) => {
    const c = bank.slides[id] || {};
    const section = c.section || SECTION_OF[id] || 'groove';
    return { section, layers: c.layers || { drums: 1, bass: 1, harmony: 1, lead: 1 }, accent: ACCENT_SLIDES.has(id) ? c.accent ?? null : null };
  };
  function layerGain(name, layers) { return name === 'mix' ? 1 : layers[name] ?? 0; }
  function startSection(sec, at, layers) {
    const s = bank.sections[sec];
    if (!s) return null;
    const len = s.loopEnd - s.loopStart;
    const bar = Math.round((at - T0) / BAR);
    const off = sec === 'chorus' ? s.loopStart : s.loopStart + (((bar % s.bars) + s.bars) % s.bars) * BAR;
    const out = ctx.createGain();
    out.gain.setValueAtTime(dB(s.gainDb), Math.max(at, ctx.currentTime));
    out.connect(master);
    const stems = {};
    for (const [nm, buf] of Object.entries(s.stems)) {
      const g = ctx.createGain();
      g.gain.setValueAtTime(layerGain(nm, layers), Math.max(at, ctx.currentTime));
      g.connect(out);
      const src = ctx.createBufferSource();
      src.buffer = buf; src.loop = true; src.loopStart = s.loopStart; src.loopEnd = s.loopEnd;
      src.connect(g);
      src.start(Math.max(at, ctx.currentTime), Math.min(off, s.loopStart + len - 1e-3));
      stems[nm] = { src, g };
    }
    log.push({ section: sec, at: +at.toFixed(4), bar, off: +off.toFixed(4) });
    return { sec, out, stems, gainDb: s.gainDb };
  }
  function stopVoice(v, at, fade = 0.22) {
    if (!v) return;
    const t = Math.max(at, ctx.currentTime);
    v.out.gain.cancelScheduledValues(t); v.out.gain.setValueAtTime(dB(v.gainDb), t); v.out.gain.linearRampToValueAtTime(0, t + fade);
    for (const { src } of Object.values(v.stems)) try { src.stop(t + fade + 0.05); } catch {}
  }
  function play(buffer, when, gainDb = 0, offset = 0) {
    const src = ctx.createBufferSource(), g = ctx.createGain();
    g.gain.value = dB(gainDb);
    src.buffer = buffer; src.connect(g); g.connect(master);
    const t = Math.max(when, ctx.currentTime);
    src.start(t, Math.max(0, offset + (t - when)));
    return src;
  }
  return {
    bank,
    latency: cal.latency,
    get T0() { return T0; },
    get section() { return voice?.sec || null; },
    nextBeat: (t) => nextGrid(t + 0.02, BEAT),
    nextSixteenth: (t) => nextGrid(t + 0.02, BEAT / 4),
    nextBar: (t) => nextGrid(t + 0.02, BAR),
    /** start (or restart) the song: bar 0 at `when` */
    start(when) { stopVoice(voice, when, 0.06); voice = null; for (const c of slideCues) try { c.stop(); } catch {} slideCues = []; T0 = when; log.push({ start: +when.toFixed(4) }); },
    /** a slide change; returns { zero, sectionChange } — zero is when the slide's key hit lands (τ = 0) */
    goto(id, now) {
      for (const c of slideCues) try { c.stop(); } catch {}
      slideCues = [];
      const c = confOf(id);
      let zero, sectionChange = false;
      if (!voice || voice.sec !== c.section) {
        sectionChange = true;
        zero = voice ? nextGrid(now + 0.02, BAR) : Math.max(T0, now);
        const fill = bank.fills[c.section];
        // the one-beat fill sits in the last beat before the bar line, when there is time for it
        if (voice && fill && zero - now >= BEAT - 1e-3) { const st = zero - BEAT; play(fill, st, 0, 0); log.push({ fill: c.section, at: +st.toFixed(4) }); }
        stopVoice(voice, zero);
        voice = startSection(c.section, zero, c.layers);
      } else {
        zero = nextGrid(now + 0.02, BEAT);
        for (const [nm, { g }] of Object.entries(voice.stems)) {
          const to = layerGain(nm, c.layers);
          g.gain.cancelScheduledValues(zero); g.gain.setValueAtTime(g.gain.value, zero); g.gain.linearRampToValueAtTime(to, zero + BEAT);
        }
        log.push({ layers: id, at: +zero.toFixed(4) });
      }
      if (c.accent) this.cue(c.accent, zero);
      log.push({ slide: id, zero: +zero.toFixed(4), sectionChange });
      return { zero, sectionChange };
    },
    /** a one-shot tied to the current slide (cancelled if the slide changes before it plays) */
    cue(name, when) {
      const o = bank.oneshots[name];
      if (!o) return;
      slideCues.push(play(o.buffer, when - o.hit, o.gainDb || 0));
      log.push({ cue: name, at: +when.toFixed(4) });
    },
    /** a one-shot on an interaction (plays through slide changes) */
    oneshot(name, when) {
      const o = bank.oneshots[name];
      if (!o) return;
      play(o.buffer, when - o.hit, o.gainDb || 0);
      log.push({ oneshot: name, at: +when.toFixed(4) });
    },
    setMuted(m) { master.gain.setValueAtTime(m ? 0 : 1, ctx.currentTime); },
    log,
  };
}
