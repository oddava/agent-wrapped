// Coauthored · film audio helpers (from prototypes/round2-stories/audio.js; the v1 per-slide engine and its stand-in
// are not shipped: the film plays the adaptive score in adaptive.js).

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
