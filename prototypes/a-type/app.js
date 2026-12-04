// Coauthored 2026 — Direction A "Main Title". Vanilla JS, no dependencies, no network beyond same-origin fixture + fonts.
// Type is the only image. Every data value is expressed through Archivo's two axes (wght = presence, wdth = duration),
// through scale (ratios set as point-size ratios), or through redaction (what was never read).

const Q = new URLSearchParams(location.search);
const PROFILE = (Q.get('profile') || 'night-owl').replace(/[^a-z-]/g, '');
const RM = Q.has('rm') ? Q.get('rm') === '1' : matchMedia('(prefers-reduced-motion: reduce)').matches;
let AUTO = Q.get('auto') !== '0';
if (Q.has('capture')) document.body.classList.add('capture');

const E = {
  out: 'cubic-bezier(.16,1,.3,1)',      // "set": fast arrival, long settle
  inout: 'cubic-bezier(.65,0,.35,1)',   // "carry": persistent objects travelling between cards
  in: 'cubic-bezier(.7,0,.84,0)',       // "plunge": counter-cut acceleration
  ink: 'cubic-bezier(.33,0,.12,1)',     // "ink": axis settling
  lin: 'linear',
};

const NS = 'http://www.w3.org/2000/svg';
const stage = document.getElementById('stage');
const $ = (id) => document.getElementById(id);
let R = null;
let W = 0, H = 0, G = 0, MOBILE = false;

function dims() {
  W = innerWidth; H = innerHeight;
  G = Math.max(16, Math.min(52, W * 0.034));
  MOBILE = W < 700;
}

/* ---------------- clock, scheduler, pause-safe animation ---------------- */
const clock = { t: 0, seq: 0, playing: true, tasks: [], anims: new Set(), last: performance.now(), raf: new Set() };
function at(ms, fn) { clock.tasks.push({ t: clock.t + ms, fn }); }
function onFrame(fn) { clock.raf.add(fn); return () => clock.raf.delete(fn); }
function tick(now) {
  const dt = Math.min(100, now - clock.last); clock.last = now;
  if (clock.playing) {
    clock.t += dt; clock.seq += dt;
    const due = clock.tasks.filter((k) => clock.t >= k.t);
    if (due.length) { clock.tasks = clock.tasks.filter((k) => clock.t < k.t); due.sort((a, b) => a.t - b.t).forEach((k) => k.fn()); }
  }
  clock.raf.forEach((f) => f());
  const f = Math.floor(clock.seq / (1000 / 24)), s = Math.floor(f / 24);
  $('hud-tc').textContent = [Math.floor(s / 3600), Math.floor(s / 60) % 60, s % 60, f % 24].map((n) => String(n).padStart(2, '0')).join(':');
  requestAnimationFrame(tick);
}
function anim(el, kf, o = {}) {
  const dur = RM ? 0 : (o.duration ?? 600);
  const a = el.animate(kf, { fill: 'both', easing: E.out, ...o, duration: dur, delay: RM ? 0 : (o.delay || 0) });
  clock.anims.add(a);
  a.addEventListener('finish', () => clock.anims.delete(a));
  if (!clock.playing) a.pause();
  return a;
}
function setPlaying(p) {
  clock.playing = p;
  clock.anims.forEach((a) => (p ? a.play() : a.pause()));
  $('b-pause').textContent = p ? 'Pause' : 'Play';
}

/* ---------------- small DOM + type helpers ---------------- */
function el(tag, cls, parent, text) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text != null) e.textContent = text;
  if (parent) parent.appendChild(e);
  return e;
}
function place(e, x, y, extra = {}) {
  e.style.left = x + 'px'; e.style.top = y + 'px';
  Object.assign(e.style, extra);
  return e;
}
const vs = (w, d = 100) => `'wght' ${Math.round(w)}, 'wdth' ${Math.round(d)}`;
const sum = (a) => a.reduce((s, v) => s + (v || 0), 0);
const fmt = (n) => Math.round(n).toLocaleString('en-US');
const WORDS = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine'];
const spell = (n) => (n >= 0 && n < 10 ? WORDS[n] : fmt(n));
function compact(n) {
  if (n >= 1e9) return (n / 1e9).toFixed(n >= 1e10 ? 0 : 1).replace(/\.0$/, '') + 'B';
  if (n >= 1e6) return (n / 1e6).toFixed(n >= 1e7 ? 0 : 1).replace(/\.0$/, '') + 'M';
  if (n >= 1e3) return (n / 1e3).toFixed(n >= 1e4 ? 0 : 1).replace(/\.0$/, '') + 'K';
  return String(Math.round(n));
}
function bytes(n) { return n >= 1e9 ? (n / 1e9).toFixed(1) + ' GB' : n >= 1e6 ? Math.round(n / 1e6) + ' MB' : Math.round(n / 1e3) + ' KB'; }
function approx(n) { return n >= 100 ? Math.round(n / 10) * 10 : Math.round(n); }

// slot line: text rises through a hard mask
function slot(parent, text, cls = '') {
  const s = el('span', 's ' + cls, parent);
  el('span', '', s, text);
  return s;
}
function slotIn(s, delay = 0, duration = 850) {
  return anim(s.firstChild, [{ transform: 'translateY(112%)' }, { transform: 'translateY(0)' }], { duration, delay, easing: E.out });
}
function slotOut(s, delay = 0, duration = 480) {
  return anim(s.firstChild, [{ transform: 'translateY(0)' }, { transform: 'translateY(-112%)' }], { duration, delay, easing: E.in });
}

// offscreen measurer
const meas = el('div', '', document.body);
meas.setAttribute('aria-hidden', 'true');
meas.style.cssText = 'position:absolute;left:-99999px;top:0;visibility:hidden;white-space:nowrap;font-size:100px;line-height:1';
function widthAt100(text, settings, cls = 'disp') {
  meas.innerHTML = '';
  const line = el('div', cls, meas);
  line.style.fontSize = '100px';
  [...text].forEach((c, i) => {
    const s = el('span', 'ch', line, c);
    s.style.fontVariationSettings = Array.isArray(settings) ? settings[i] : settings;
  });
  const w = line.getBoundingClientRect().width;
  meas.innerHTML = '';
  return w;
}
function fitSize(text, settings, targetW, cls) { return (targetW / widthAt100(text, settings, cls)) * 100; }

/* ---------------- the type signature: your day in weight, your year in width ---------------- */
function sampleLin(arr, x) {
  const i = Math.max(0, Math.min(arr.length - 1, x));
  const a = Math.floor(i), b = Math.min(arr.length - 1, a + 1), f = i - a;
  return arr[a] * (1 - f) + arr[b] * f;
}
function fingerprint(n) {
  const hrs = R.rhythm.solarNoon.hourlyDistribution || new Array(24).fill(0);
  const sm = hrs.map((v, i) => 0.25 * hrs[(i + 23) % 24] + 0.5 * v + 0.25 * hrs[(i + 1) % 24]);
  const mx = Math.max(...sm);
  const wk = (R.fdrChannels.weeks || []).map((w) => w.sessions);
  const wmx = Math.max(1, ...wk);
  return Array.from({ length: n }, (_, i) => {
    const t = n < 2 ? 0 : i / (n - 1);
    const hv = mx > 0 ? sampleLin(sm, t * 23) / mx : 0;
    const wv = wk.length >= 4 ? sampleLin(wk, t * (wk.length - 1)) / wmx : 0.55;
    return { hour: Math.round(t * 23), wght: 130 + 770 * Math.pow(hv, 0.6), wdth: 64 + 58 * wv };
  });
}
function signatureSettings(text) {
  const letters = [...text].filter((c) => c !== ' ').length;
  const fp = fingerprint(letters);
  let k = 0;
  return [...text].map((c) => (c === ' ' ? { space: true, ...fp[Math.max(0, k - 1)] } : fp[k++]));
}

/* ---------------- shared transitions ---------------- */
// Counter-cut: plunge through the counter of a glyph; the counter's interior becomes the next card.
function counterCut(prev, L, cx, cy, rx, ry, { scale = 46, duration = 1150 } = {}) {
  L.style.background = 'var(--bg)';
  prev.style.transformOrigin = `${cx}px ${cy}px`;
  anim(prev, [{ transform: 'scale(1)' }, { transform: `scale(${scale})` }], { duration, easing: E.in });
  anim(L, [
    { clipPath: `ellipse(${rx}px ${ry}px at ${cx}px ${cy}px)` },
    { clipPath: `ellipse(${rx * scale}px ${ry * scale}px at ${cx}px ${cy}px)` },
  ], { duration, easing: E.in });
  return RM ? 0 : duration * 0.62;
}
// Slot-exit: every line of the previous card leaves upward through its own mask.
function leave(prev) {
  [...prev.querySelectorAll('.s')].forEach((s, i) => slotOut(s, i * 22));
  anim(prev, [{ opacity: 1 }, { opacity: 0 }], { duration: 380, delay: 240, easing: E.lin });
  return RM ? 0 : 360;
}

/* ---------------- scenes ---------------- */
const scenes = [];

// 00 LEADER — the countdown is the receipt; it ends on zero, and zero is the aperture.
scenes.push({
  id: 'leader', title: 'Leader · what was read, what was not', hold: 8600,
  sr: () => `Local readout. ${fmt(sum(R.receipt.sources.map((s) => s.filesOk)))} files opened read-only. Never read: ${R.receipt.discardedFieldCategories.join(', ')}. Zero bytes sent.`,
  play(L) {
    const src = R.receipt.sources || [];
    const files = sum(src.map((s) => s.filesOk)), lines = sum(src.map((s) => s.linesSeen)), b = sum(src.map((s) => s.bytesRead));
    const head = place(el('div', 'abs credit dim', L), G, H * 0.15);
    head.textContent = `Recorders found: ${src.map((s) => s.displayName).join(' · ')}`;
    const frames = [[fmt(files), 'files opened, read-only'], [fmt(lines), 'lines scanned for timestamps and counters'], [bytes(b), 'read on this machine, nowhere else']];
    const big = place(el('div', 'abs disp tnum', L), G - 4, H * 0.22);
    big.style.fontVariationSettings = vs(160, 62);
    const fsBig = Math.min(H * 0.46, fitSize('332,550', vs(160, 62), W - 2 * G));
    big.style.fontSize = fsBig + 'px';
    const lab = place(el('div', 'abs voice big', L), G, H * 0.22 + fsBig * 0.86);
    frames.forEach(([n, t], i) => at(250 + i * 720, () => { big.textContent = n; lab.textContent = t; }));
    at(250 + frames.length * 720, () => { big.textContent = ''; lab.textContent = ''; head.textContent = ''; });

    // never read: each category set, then struck by a redaction bar
    const cats = (R.receipt.discardedFieldCategories || []).slice(0, MOBILE ? 7 : 9);
    const box = place(el('div', 'abs', L), G, H * 0.2);
    const lh = Math.min((H * 0.58) / cats.length, MOBILE ? 44 : 64);
    const ttl = slot(box, 'Never read', 'credit cue');
    ttl.style.marginBottom = '14px';
    const rows = cats.map((c) => {
      const s = slot(box, '', 'disp');
      s.style.fontSize = lh * 0.78 + 'px';
      s.style.lineHeight = lh + 'px';
      s.style.fontVariationSettings = vs(520, 78);
      const inner = s.firstChild; inner.style.position = 'relative';
      inner.textContent = c;
      const bar = el('span', 'bar', inner);
      return { s, bar };
    });
    const t0 = 250 + frames.length * 720 + 120;
    at(t0, () => {
      slotIn(ttl, 0);
      rows.forEach((r, i) => slotIn(r.s, 60 + i * 70));
      rows.forEach((r, i) => anim(r.bar, [{ transform: 'scaleX(0)' }, { transform: 'scaleX(1)' }], { duration: 320, delay: 900 + i * 110, easing: E.inout }));
    });
    const t1 = t0 + 900 + rows.length * 110 + 900;
    at(t1, () => { [ttl, ...rows.map((r) => r.s)].forEach((s, i) => slotOut(s, i * 35)); });

    // the zero
    const F = Math.min(H * 1.02, W * (MOBILE ? 1.15 : 0.62));
    const svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('class', 'abs'); svg.setAttribute('width', W); svg.setAttribute('height', H);
    svg.style.left = '0'; svg.style.top = '0'; svg.style.overflow = 'visible';
    L.appendChild(svg);
    const z = document.createElementNS(NS, 'text');
    z.setAttribute('class', 'zero');
    z.textContent = '0';
    z.style.fontFamily = '"Archivo VF"'; z.style.fontSize = F + 'px'; z.style.fill = 'var(--fg)';
    z.style.fontVariationSettings = vs(150, 100);
    svg.appendChild(z);
    const capH = 0.686 * F;
    const zx = MOBILE ? W * 0.5 : W * 0.66;
    const zy = MOBILE ? H * 0.42 + capH / 2 : H * 0.5 + capH / 2;
    z.setAttribute('x', zx); z.setAttribute('y', zy); z.setAttribute('text-anchor', 'middle');
    z.style.opacity = '0';
    L._zero = { x: zx, y: zy - capH / 2, F, capH, el: z };
    const zl = place(el('div', 'abs', L), G, MOBILE ? H * 0.74 : H * 0.44);
    zl.style.maxWidth = (MOBILE ? W - 2 * G : W * 0.3) + 'px';
    const zv = slot(zl, 'bytes sent anywhere.', 'voice big');
    const zc = slot(zl, 'Metadata only. Counted, never read.', 'credit dim');
    zc.style.marginTop = '10px';
    at(t1 + 450, () => {
      z.style.opacity = '1';
      anim(z, [{ fontVariationSettings: vs(900, 100) }, { fontVariationSettings: vs(150, 100) }], { duration: 1500, easing: E.ink });
      slotIn(zv, 500); slotIn(zc, 650);
    });
  },
});

// 01 MAIN TITLE — your wordmark is already set in your own signature (explained later, at the reveal).
scenes.push({
  id: 'title', title: 'Main title', hold: 6800,
  sr: () => `Coauthored ${R.year}. Starring you, ${billing()}`,
  play(L, prev) {
    let d0 = 0;
    if (prev && prev.dataset.scene === 'leader' && prev._zero) {
      const z = prev._zero;
      d0 = counterCut(prev, L, z.x, z.y, z.F * 0.15, z.capH * 0.36);
      prev._zero.el.style.opacity = '1';
    } else if (prev) d0 = leave(prev);

    const text = 'COAUTHORED';
    const sig = signatureSettings(text);
    const finals = sig.map((s) => vs(s.wght, s.wdth));
    const fs = fitSize(text, finals, W - 2 * G);
    const top = MOBILE ? H * 0.2 : H * 0.17;
    const yearLine = place(el('div', 'abs credit dim', L), G, top - 30);
    const ys = slot(yearLine, `A local readout · ${R.year}`);
    const wm = place(el('div', 'abs disp', L), G, top);
    wm.style.fontSize = fs + 'px';
    const letters = [...text].map((c, i) => {
      const s = el('span', 's', wm); s.style.display = 'inline-block';
      const ch = el('span', 'ch', s, c);
      ch.style.fontVariationSettings = finals[i];
      return { s, ch, i };
    });
    letters.forEach(({ s, ch, i }) => {
      anim(ch, [{ transform: 'translateY(112%)' }, { transform: 'translateY(0)' }], { duration: 900, delay: d0 + 120 + i * 45, easing: E.out });
      anim(ch, [{ fontVariationSettings: vs(100, sig[i].wdth) }, { fontVariationSettings: finals[i] }], { duration: 1700, delay: d0 + 700 + i * 60, easing: E.ink });
    });
    slotIn(ys, d0 + 200);
    const yr = place(el('div', 'abs disp tnum', L), 0, top + fs * 0.86);
    yr.style.right = G + 'px'; yr.style.left = 'auto';
    yr.style.fontSize = fs * 0.62 + 'px';
    yr.style.fontVariationSettings = vs(110, 62);
    const yrs = slot(yr, String(R.year));
    slotIn(yrs, d0 + 900, 1000);

    const bil = place(el('div', 'abs', L), G, MOBILE ? H * 0.52 : H * 0.6);
    const st = slot(bil, 'Starring', 'credit dim');
    const you = slot(bil, 'YOU', 'disp cue-t');
    const youFs = MOBILE ? Math.min(W * 0.42, H * 0.2) : Math.min(H * 0.24, W * 0.2);
    you.style.fontSize = youFs + 'px';
    you.style.fontVariationSettings = vs(880, 64);
    you.style.marginTop = '8px';
    const withL = place(el('div', 'abs', L), MOBILE ? G : G + widthAt100('YOU', vs(880, 64)) * youFs / 100 + 28, MOBILE ? H * 0.52 + youFs * 0.8 + 48 : H * 0.6 + 26 + youFs * 0.8 - 70);
    withL.style.maxWidth = (MOBILE ? W - 2 * G : W * 0.36) + 'px';
    const wv = slot(withL, billing(), 'voice big');
    wv.style.whiteSpace = 'normal';
    at(d0 + 1500, () => { slotIn(st, 0); slotIn(you, 120, 1000); slotIn(wv, 650); });
  },
});
function billing() {
  const t = R.totals;
  const parts = [];
  if (t.subagentSessions > 0) parts.push(`${fmt(t.subagentSessions)} subagents`);
  else parts.push('one agent at a time');
  parts.push(`${spell(t.harnessesUsed)} ${t.harnessesUsed === 1 ? 'harness' : 'harnesses'}`);
  parts.push(`${spell(t.modelsUsed)} ${t.modelsUsed === 1 ? 'model' : 'models'}`);
  return `with ${parts[0]}, ${parts[1]} and ${parts[2]}.`;
}

// 02 THE DAY — 24 hours typeset; each hour's weight is the share of prompts you sent in it.
scenes.push({
  id: 'clock', title: 'Card · the day', hold: 7600,
  available: () => sum(R.rhythm.solarNoon.hourlyDistribution || []) > 0,
  sr: () => {
    const sn = R.rhythm.solarNoon;
    return sn.eligible ? `Your hours of the day set in type, heavier where you were present. Peak ${sn.peakTimeFormatted}.` : `Too few prompts to call a daily rhythm yet.`;
  },
  play(L, prev) {
    const d0 = prev ? leave(prev) : 0;
    const sn = R.rhythm.solarNoon;
    const hrs = sn.hourlyDistribution;
    const mx = Math.max(...hrs);
    const cols = MOBILE ? 6 : 8;
    const cellW = (W - 2 * G) / cols;
    const fs = Math.min((cellW * 0.86) / (widthAt100('00', vs(900, 100)) / 100), MOBILE ? H * 0.09 : H * 0.15);
    const grid = place(el('div', 'abs', L), G, MOBILE ? H * 0.17 : H * 0.15);
    grid.style.fontSize = fs + 'px';
    const peakH = sn.eligible && sn.peakMinuteOfDay != null ? Math.floor(sn.peakMinuteOfDay / 60) : -1;
    const cells = hrs.map((v, h) => {
      const c = el('div', 'hr disp tnum abs', grid, String(h).padStart(2, '0'));
      const w = 100 + 800 * Math.sqrt(mx ? v / mx : 0);
      c.dataset.h = h; c.dataset.w = w;
      c.style.left = (h % cols) * (cellW / fs) + 'em';
      c.style.top = Math.floor(h / cols) * 0.92 + 'em';
      c.style.width = cellW / fs + 'em';
      c.style.fontVariationSettings = vs(w, 100);
      anim(c, [{ opacity: 0 }, { opacity: 1 }], { duration: 300, delay: d0 + h * 12, easing: E.lin });
      anim(c, [{ fontVariationSettings: vs(100, 100) }, { fontVariationSettings: vs(w, 100) }], { duration: 760, delay: d0 + 500 + h * 70, easing: E.ink });
      return c;
    });
    const rows = Math.ceil(24 / cols);
    const gridBottom = (MOBILE ? H * 0.17 : H * 0.15) + rows * 0.92 * fs;

    const cap = place(el('div', 'abs', L), G, gridBottom + (MOBILE ? 28 : 40));
    cap.style.maxWidth = (MOBILE ? W - 2 * G : W * 0.46) + 'px';
    const total = sum(hrs);
    const v1 = slot(cap, sn.eligible ? 'Every hour of your day, set in the weight you gave it.' : `${fmt(total)} prompts so far. Too few to call a rhythm. These are the hours they landed in.`, 'voice big');
    v1.style.whiteSpace = 'normal';
    const c1 = slot(cap, sn.eligible ? `${fmt(total)} prompts on the local clock · hairline = no prompts` : 'hairline = no prompts', 'credit dim');
    c1.style.marginTop = '12px';
    const t2 = d0 + 500 + 24 * 70 + 300;
    at(t2, () => { slotIn(v1); slotIn(c1, 200); });

    if (peakH >= 0) {
      const pk = place(el('div', 'abs', L), 0, gridBottom + (MOBILE ? H * 0.2 : 34));
      pk.style.right = G + 'px'; pk.style.left = 'auto'; pk.style.textAlign = 'right';
      const pc = slot(pk, `Peak · ${sn.chronotype || ''}`.trim(), 'credit cue');
      const pn = slot(pk, sn.peakTimeFormatted, 'disp tnum cue-t');
      pn.style.fontSize = Math.min(fs * 1.05, H * 0.15) + 'px';
      pn.style.fontVariationSettings = vs(760, 72);
      pn.style.marginTop = '6px';
      at(t2 + 900, () => {
        const c = cells[peakH];
        anim(c, [{ color: 'var(--fg)' }, { color: 'var(--cue)' }], { duration: 500, easing: E.lin });
        slotIn(pc); slotIn(pn, 120, 1000);
      });
    }
  },
});

function nightHours() {
  const ln = R.rhythm.longestNight;
  const a = parseInt(ln.startTimeLabel, 10), b = parseInt(ln.endTimeLabel, 10);
  const out = [];
  for (let h = a; ; h = (h + 1) % 24) { out.push(h); if (h === b || out.length > 24) break; }
  return out;
}

// 03 THE LONGEST NIGHT — the night's hours step out of the day and close ranks; the number is set to the night's measure.
scenes.push({
  id: 'night', title: 'Card · the longest stretch', hold: 8200,
  available: () => R.rhythm.longestNight.eligible && !!R.rhythm.longestNight.startTimeLabel,
  sr: () => { const ln = R.rhythm.longestNight; return `Longest ${ln.isDayFallback ? 'daytime' : 'late-night'} stretch: ${ln.startTimeLabel} to ${ln.endTimeLabel}, about ${approx(ln.activeMinutes)} active minutes.`; },
  play(L, prev) {
    const ln = R.rhythm.longestNight;
    const list = nightHours();
    const n = list.length;
    const hrs = R.rhythm.solarNoon.hourlyDistribution;
    const mx = Math.max(1, ...hrs);
    const cw = Math.min((W - 2 * G) / n, MOBILE ? 120 : 260);
    const fs2 = Math.min((cw * 0.86) / (widthAt100('00', vs(900, 100)) / 100), H * 0.2);
    const rowTop = MOBILE ? H * 0.2 : H * 0.17;
    const row = place(el('div', 'abs', L), G, rowTop);
    row.style.fontSize = fs2 + 'px';
    const cells = list.map((h, k) => {
      const c = el('div', 'hr disp tnum abs', row, String(h).padStart(2, '0'));
      c.style.left = k * (cw / fs2) + 'em'; c.style.top = '0'; c.style.width = cw / fs2 + 'em';
      const w = 100 + 800 * Math.sqrt(hrs[h] / mx);
      c.style.fontVariationSettings = vs(w, 100);
      return c;
    });
    let d0 = 0;
    if (prev && prev.dataset.scene === 'clock') {
      // carry: the night hours travel; the rest of the day drops away
      L.style.background = 'transparent';
      const src = new Map([...prev.querySelectorAll('.hr')].map((c) => [+c.dataset.h, c]));
      const keep = new Set(list);
      src.forEach((c, h) => { if (!keep.has(h)) anim(c, [{ opacity: 1, transform: 'translateY(0)' }, { opacity: 0, transform: 'translateY(.4em)' }], { duration: 520, delay: (h % 12) * 18, easing: E.in }); });
      [...prev.children].forEach((ch) => { if (!ch.contains(src.get(0))) anim(ch, [{ opacity: 1 }, { opacity: 0 }], { duration: 300, easing: E.lin }); });
      cells.forEach((c, k) => {
        const s = src.get(list[k]);
        const a = s.getBoundingClientRect(), b = c.getBoundingClientRect();
        s.style.visibility = 'hidden';
        anim(c, [{ transform: `translate(${a.left - b.left}px, ${a.top - b.top}px) scale(${a.width / b.width})` }, { transform: 'none' }], { duration: 1300, delay: 200 + k * 18, easing: E.inout });
        c.style.transformOrigin = '0 0';
      });
      d0 = RM ? 0 : 1500;
    } else {
      if (prev) leave(prev);
      cells.forEach((c, k) => anim(c, [{ opacity: 0 }, { opacity: 1 }], { duration: 400, delay: 300 + k * 50, easing: E.lin }));
      d0 = RM ? 0 : 700;
    }

    const ML = n * cw;
    const rowBottom = rowTop + fs2 * 0.8;
    const tA = place(el('div', 'abs credit', L), G, rowTop - 26);
    const tAs = slot(tA, ln.startTimeLabel);
    const tB = place(el('div', 'abs credit', L), 0, rowTop - 26);
    tB.style.left = 'auto'; tB.style.right = W - G - ML + 'px';
    const tBs = slot(tB, ln.endTimeLabel);
    const ruleY = rowBottom + (MOBILE ? 16 : 26);
    const rule = place(el('div', 'rule measure', L), G, ruleY, { width: ML + 'px', transform: 'scaleX(0)' });
    const head = place(el('div', 'abs credit tnum', L), G, ruleY + 10);
    head.style.opacity = '0';
    const [sh, sm] = ln.startTimeLabel.split(':').map(Number);
    const [eh, em] = ln.endTimeLabel.split(':').map(Number);
    const span = ((eh * 60 + em) - (sh * 60 + sm) + 1440) % 1440 || ln.activeMinutes;

    const mins = approx(ln.activeMinutes);
    const numS = `${mins}`;
    const nset = vs(820, 125);
    const nfs = Math.min(fitSize(numS, nset, ML), MOBILE ? H * 0.22 : H * 0.36);
    const num = place(el('div', 'abs disp tnum', L), G, ruleY + (MOBILE ? 40 : 52));
    num.style.fontSize = nfs + 'px';
    num.style.fontVariationSettings = nset;
    const ns = slot(num, numS);
    const nw = widthAt100(numS, nset) * nfs / 100;
    if (nw < ML - 2) { num.style.left = G + ML - nw + 'px'; }
    const unit = place(el('div', 'abs credit dim', L), G, ruleY + 12);
    const us = slot(unit, `≈ active minutes, straight`);

    const cap = place(el('div', 'abs', L), G, ruleY + (MOBILE ? 40 : 52) + nfs * 0.8 + (MOBILE ? 22 : 30));
    cap.style.maxWidth = (MOBILE ? W - 2 * G : W * 0.5) + 'px';
    const v = slot(cap, ln.isDayFallback
      ? `The longest stretch on the tape was a daytime one: ${ln.startTimeLabel} to ${ln.endTimeLabel}${ln.humanPrompts ? `, ${spell(ln.humanPrompts)} prompts along the way` : ''}.`
      : `The longest night on the tape ran ${ln.startTimeLabel} to ${ln.endTimeLabel}${ln.humanPrompts ? `, ${fmt(ln.humanPrompts)} prompts along the way` : ''}.`, 'voice big');
    v.style.whiteSpace = 'normal';
    const c = slot(cap, ln.dateRangeLabel ? `${ln.dateRangeLabel} · shown here, never on the share card` : '', 'credit dim');
    c.style.marginTop = '10px';

    at(d0, () => {
      slotIn(tAs); slotIn(tBs, 120);
      const a = anim(rule, [{ transform: 'scaleX(0)' }, { transform: 'scaleX(1)' }], { duration: 2000, delay: 250, easing: 'cubic-bezier(.45,0,.4,1)' });
      head.style.opacity = '1';
      const stop = onFrame(() => {
        const p = a.effect.getComputedTiming().progress ?? 0;
        const m = (sh * 60 + sm + Math.round(p * span)) % 1440;
        head.textContent = `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
        head.style.left = G + Math.max(0, p * ML - head.offsetWidth) + 'px';
        if (p >= 1) { stop(); anim(head, [{ opacity: 1 }, { opacity: 0 }], { duration: 300, easing: E.lin }); }
      });
      if (RM) { head.style.opacity = '0'; }
    });
    at(d0 + 2300, () => { slotIn(ns, 0, 1100); slotIn(us, 300); });
    at(d0 + 3000, () => { slotIn(v); slotIn(c, 200); });
  },
});

// 04 THE ENSEMBLE — the measure carries over; agent-hours are the same rule drawn at the parallelism factor.
scenes.push({
  id: 'ensemble', title: 'Card · the ensemble', hold: 8200,
  available: () => R.totals.wallClockActiveMinutes > 0,
  sr: () => { const p = R.delegation.parallelism; return p.eligible ? `About ${fmt(p.wallClockHours)} wall-clock hours of you, about ${fmt(p.agentHours)} agent-hours. Up to ${R.delegation.orchestra.maxConcurrent} at once.` : 'One thread at a time.'; },
  play(L, prev) {
    const p = R.delegation.parallelism, orc = R.delegation.orchestra;
    const pf = p.eligible ? p.factor : 1;
    const wall = p.wallClockHours || R.totals.wallClockActiveMinutes / 60;
    const agentH = p.agentHours || wall;
    const Wm = W - 2 * G;
    const WA = (Wm * 0.97) / Math.max(pf, 1.7);
    const WB = WA * pf;
    const lfs = MOBILE ? Math.min(W * 0.2, H * 0.085) : Math.min(H * 0.115, W * 0.1);
    const yA = MOBILE ? H * 0.27 : H * 0.26;
    const tower = orc.eligible && orc.maxConcurrent > 1;
    const yB = tower ? (MOBILE ? H * 0.6 : H * 0.7) : (MOBILE ? H * 0.5 : H * 0.56);

    const rA = place(el('div', 'rule', L), G, yA, { width: WA + 'px', background: 'var(--cue)' });
    const rB = place(el('div', 'rule', L), G, yB, { width: WB + 'px', transform: 'scaleX(0)' });
    let d0 = 0;
    const m = prev && prev.querySelector('.measure');
    if (prev && prev.dataset.scene === 'night' && m) {
      L.style.background = 'transparent';
      const a = m.getBoundingClientRect();
      m.style.visibility = 'hidden';
      leave(prev);
      anim(rA, [{ transform: `translate(${a.left - G}px, ${a.top - yA}px) scaleX(${a.width / WA})`, background: 'var(--fg)' }, { transform: 'none', background: 'var(--cue)' }], { duration: 1300, delay: 150, easing: E.inout });
      d0 = RM ? 0 : 1300;
    } else {
      if (prev) leave(prev);
      anim(rA, [{ transform: 'scaleX(0)' }, { transform: 'scaleX(1)' }], { duration: 900, delay: 300, easing: E.inout });
      d0 = RM ? 0 : 1000;
    }

    const label = (y, text, cls, set) => {
      const d = place(el('div', 'abs disp ' + cls, L), G, y - lfs * 0.8 - 10);
      d.style.fontSize = lfs + 'px';
      d.style.fontVariationSettings = set;
      return slot(d, text);
    };
    const you = label(yA, 'YOU', 'cue-t', vs(880, 64));
    const ag = label(yB, pf > 1.05 || R.totals.subagentSessions > 0 ? 'AGENTS' : 'AGENT', '', vs(880, 64));
    const num = (y, x, text) => {
      const d = place(el('div', 'abs disp tnum', L), 0, MOBILE ? y + 34 : y - lfs * 0.42 - 10);
      if (MOBILE) d.style.left = G + 'px';
      else { d.style.left = 'auto'; d.style.right = W - x + 'px'; }
      d.style.fontSize = lfs * 0.42 + 'px'; d.style.fontVariationSettings = vs(520, 90);
      return slot(d, text);
    };
    const nA = num(yA, G + WA, `≈ ${fmt(wall)} h`);
    const nB = num(yB, G + WB, `≈ ${fmt(agentH)} h`);
    const sub = (y, text) => { const d = place(el('div', 'abs credit dim', L), G, y + 12); return slot(d, text); };
    const sA = sub(yA, 'wall-clock hours, yours');
    const sB = sub(yB, pf > 1.05 ? `agent-hours · the same rule at ${pf.toFixed(1)}×` : 'agent-hours · the same length');

    at(d0, () => { slotIn(you, 0, 900); slotIn(nA, 250); slotIn(sA, 350); });
    at(d0 + 900, () => {
      anim(rB, [{ transform: 'scaleX(0)' }, { transform: 'scaleX(1)' }], { duration: 1500, easing: 'cubic-bezier(.45,0,.3,1)' });
      slotIn(ag, 0, 900); slotIn(sB, 300);
    });
    at(d0 + 2300, () => slotIn(nB));

    // the tower: one copy of the word for each agent that ran at the same moment
    const k = orc.eligible ? Math.min(orc.maxConcurrent, 12) : 1;
    const agEl = ag.parentElement;
    if (k > 1) {
      const room = (yB - lfs * 0.8 - 10) - (yA + 40) - lfs * 0.8;
      const step = Math.max(lfs * 0.12, Math.min(lfs * 0.45, room / (k - 1)));
      for (let i = 1; i < k; i++) {
        const c = agEl.cloneNode(true);
        c.classList.add('outline');
        c.style.top = parseFloat(agEl.style.top) - i * step + 'px';
        c.style.opacity = String(1 - (i / k) * 0.75);
        L.insertBefore(c, agEl);
        const inner = c.querySelector('.s > span');
        inner.style.transform = 'translateY(112%)';
        at(d0 + 2800 + i * 150, () => anim(inner, [{ transform: 'translateY(112%)' }, { transform: 'translateY(0)' }], { duration: 520, easing: E.out }));
      }
    }
    const cap = place(el('div', 'abs', L), G, yB + (MOBILE ? 84 : 48));
    cap.style.maxWidth = (MOBILE ? W - 2 * G : W * 0.5) + 'px';
    const capText = k > 1
      ? `Up to ${spell(orc.maxConcurrent)} at once. ${fmt(orc.totalSpawns)} launches across the year.`
      : pf > 1.05 ? `Agent-hours ran about ${pf.toFixed(1)}× your own.` : 'One thread at a time. Your hours and its hours, the same length.';
    const v = slot(cap, capText, 'voice big');
    v.style.whiteSpace = 'normal';
    at(d0 + 2800 + k * 150 + 300, () => slotIn(v));
  },
});

// 05 READ : WRITTEN — the ratio is a point-size ratio. Same face, same weight; READ is set N times larger.
scenes.push({
  id: 'scale', title: 'Card · read : written', hold: 8400,
  available: () => R.scale.eligible && R.scale.readToWriteRatio > 1 && !!R.totals.tokens,
  sr: () => `For every token your agents wrote, they read about ${Math.round(R.scale.readToWriteRatio)}.`,
  play(L, prev) {
    const d0 = prev ? leave(prev) : 0;
    const rr = R.scale.readToWriteRatio;
    // WRITTEN and READ share face and weight; their point sizes carry the ratio exactly.
    const fw = Math.max(2.5, Math.min(24, Math.min(1.3 * H, 1.25 * W) / rr));
    const FR = rr * fw;
    const capH = 0.686 * FR;
    const svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('class', 'abs'); svg.setAttribute('width', W); svg.setAttribute('height', H);
    svg.style.left = '0'; svg.style.top = '0'; svg.style.overflow = 'visible';
    L.appendChild(svg);
    const g = document.createElementNS(NS, 'g'); svg.appendChild(g);
    const t = document.createElementNS(NS, 'text');
    t.textContent = 'READ';
    Object.assign(t.style, { fontFamily: '"Archivo VF"', fontSize: FR + 'px', fill: 'var(--ghost)', fontVariationSettings: vs(800, 100) });
    g.appendChild(t);
    t.setAttribute('x', G);
    t.setAttribute('y', 0);
    const Rw = t.getSubStringLength(0, 1);
    const cy = MOBILE ? H * 0.34 : H * 0.4;
    const yb = cy + capH * 0.675;
    t.setAttribute('y', yb);
    const cx = G + Rw * 0.545;
    L._counter = { cx, cy, rx: Rw * 0.1, ry: capH * 0.09 };
    g.style.transformOrigin = `${cx}px ${cy}px`;
    anim(g, [{ transform: 'scale(7)', opacity: 0 }, { transform: 'scale(7)', opacity: 1, offset: 0.05 }, { transform: 'scale(1)', opacity: 1 }], { duration: 2600, delay: d0, easing: E.out });

    const tok = R.totals.tokens;
    const read = tok.readFresh + tok.rereadCache;
    const box = place(el('div', 'abs', L), G, MOBILE ? H * 0.6 : H * 0.66);
    box.style.maxWidth = (MOBILE ? W - 2 * G : W * 0.5) + 'px';
    const wrRow = el('div', '', box);
    wrRow.style.display = 'flex'; wrRow.style.alignItems = 'baseline'; wrRow.style.gap = '14px';
    const wr = slot(wrRow, 'WRITTEN', 'disp');
    wr.style.fontSize = fw + 'px'; wr.style.fontVariationSettings = vs(800, 100); wr.style.lineHeight = '1';
    const wrl = slot(wrRow, `← written, set at ${fw.toFixed(1)} px`, 'credit');
    const ratio = slot(box, `READ, behind everything, set at ${fmt(FR)} px · ${fmt(rr)} : 1`, 'credit dim');
    ratio.style.marginTop = '8px';
    const v = slot(box, `For every token your agents wrote, they read ${fmt(rr)}. Same face, same weight, ${fmt(rr)} times the size.`, 'voice big');
    v.style.whiteSpace = 'normal'; v.style.marginTop = '10px';
    const c = slot(box, `${compact(tok.written)} written · ${compact(read)} read${R.scale.cacheMastery.eligible ? ` · ${Math.round(R.scale.cacheMastery.hitRate * 100)}% of reads from cache` : ''}`, 'credit dim');
    c.style.marginTop = '12px';
    at(d0 + 2300, () => { slotIn(wr, 0, 600); slotIn(wrl, 100); slotIn(ratio, 200); slotIn(v, 450); slotIn(c, 650); });

    const wa = R.scale.writtenAnchor;
    if (wa) {
      const an = place(el('div', 'abs', L), 0, MOBILE ? H * 0.09 : H * 0.12);
      an.style.right = G + 'px'; an.style.left = 'auto'; an.style.textAlign = 'right';
      an.style.maxWidth = (MOBILE ? W - 2 * G : W * 0.32) + 'px';
      const a1 = slot(an, `≈ ${Math.round(wa.multiple)}`, 'disp tnum');
      a1.style.fontSize = (MOBILE ? 44 : 72) + 'px'; a1.style.fontVariationSettings = vs(300, 62);
      const a2 = slot(an, `copies of ${wa.anchorTitle}, written`, 'voice');
      const a3 = slot(an, 'estimate · tokenizer and edition affect it', 'credit dim');
      a3.style.marginTop = '6px';
      at(d0 + 3400, () => { slotIn(a1, 0, 900); slotIn(a2, 150); slotIn(a3, 300); });
    }
  },
});

// 06 IDENTITY — flashes of single letters, then the title assembles in your signature; the hours are labelled under it.
scenes.push({
  id: 'identity', title: 'Reveal', hold: 10200,
  sr: () => `${R.archetype.title}. ${R.archetype.tagline}${R.archetype.isProvisional ? ' Provisional.' : ''}`,
  play(L, prev) {
    let d0 = 0;
    if (prev && prev.dataset.scene === 'scale' && prev._counter) {
      const k = prev._counter;
      d0 = counterCut(prev, L, k.cx, k.cy, k.rx, k.ry, { scale: 60, duration: 1250 });
    } else if (prev) d0 = leave(prev);
    const A = R.archetype;
    const title = A.title.toUpperCase();
    const words = title.split(' ');
    const sig = signatureSettings(words.join(' '));
    // assign signature per word
    let k = 0;
    const perWord = words.map((w) => { const s = sig.slice(k, k + w.length); k += w.length + 1; return s; });
    const sizes = words.map((w, i) => fitSize(w, perWord[i].map((s) => vs(s.wght, s.wdth)), W - 2 * G));
    const maxH = MOBILE ? H * 0.34 : H * 0.5;
    const fs = Math.min(...sizes, maxH / (words.length * 0.84));
    const top = MOBILE ? H * 0.16 : H * 0.15;
    const block = place(el('div', 'abs disp idt', L), G, top);
    block.style.fontSize = fs + 'px';
    if (A.isProvisional) block.classList.add('outline');
    const chs = [];
    words.forEach((w, wi) => {
      const line = el('div', '', block);
      line.style.height = '0.84em';
      [...w].forEach((c, ci) => {
        const s = el('span', 's', line); s.style.display = 'inline-block';
        const ch = el('span', 'ch', s, c);
        const set = perWord[wi][ci];
        ch.style.fontVariationSettings = vs(set.wght, set.wdth);
        chs.push({ ch, set });
      });
    });
    L._title = block;

    // flash frames (Cooper / Ferro): single letters in extreme close-up, hard cuts, 5 frames per letter at 24fps
    let t = d0;
    if (!RM) {
      const flash = el('div', 'abs', L); flash.style.inset = '0';
      const order = chs.map((_, i) => i).sort((a, b) => ((a * 7 + 3) % chs.length) - ((b * 7 + 3) % chs.length)).slice(0, 7);
      const seed = parseInt(R.statsSeedHex.slice(0, 8), 16) || 1;
      block.style.visibility = 'hidden';
      order.forEach((ci, j) => {
        at(t + j * 125, () => {
          flash.innerHTML = '';
          const f = el('div', 'abs disp', flash, chs[ci].ch.textContent);
          const r = ((seed >> (j * 3)) & 7) / 7;
          f.style.fontSize = H * (1.5 + r * 0.9) + 'px';
          f.style.fontVariationSettings = vs(chs[ci].set.wght, chs[ci].set.wdth);
          f.style.left = (-0.15 - r * 0.35) * H + (j % 2 ? W * 0.3 : 0) + 'px';
          f.style.top = (-0.3 - ((j * 37) % 10) / 20) * H + 'px';
          if (A.isProvisional) f.classList.add('outline');
        });
      });
      t += order.length * 125;
      at(t, () => { flash.remove(); block.style.visibility = 'visible'; });
    }
    chs.forEach(({ ch, set }, i) => {
      anim(ch, [{ transform: 'translateY(112%)' }, { transform: 'translateY(0)' }], { duration: 950, delay: t + 80 + i * 32, easing: E.out });
      anim(ch, [{ fontVariationSettings: vs(100, set.wdth) }, { fontVariationSettings: vs(set.wght, set.wdth) }], { duration: 1600, delay: t + 600 + i * 40, easing: E.ink });
    });
    const settle = t + 600 + chs.length * 40 + 1600;

    // hour labels under each letter: the title doubles as the chart of your day
    const labels = el('div', 'abs', L); labels.style.inset = '0'; labels.style.pointerEvents = 'none';
    at(settle, () => {
      chs.forEach(({ ch, set }, i) => {
        const r = ch.getBoundingClientRect();
        const lb = place(el('div', 'abs credit dim tnum', labels, String(set.hour).padStart(2, '0')), r.left + r.width / 2 - 8, r.top + fs * 0.74);
        lb.style.fontSize = MOBILE ? '8px' : '10px';
        anim(lb, [{ opacity: 0 }, { opacity: 1 }], { duration: 300, delay: i * 25, easing: E.lin });
      });
    });

    const below = place(el('div', 'abs', L), G, top + words.length * 0.84 * fs + (MOBILE ? 36 : 44));
    below.style.maxWidth = (MOBILE ? W - 2 * G : W * 0.56) + 'px';
    const tag = slot(below, A.tagline, 'voice big'); tag.style.whiteSpace = 'normal';
    const legend = slot(below, 'Each letter carries an hour of your day in its weight, and a week of your year in its width. Your title is set in your own year.', 'voice');
    legend.style.whiteSpace = 'normal'; legend.style.marginTop = '14px'; legend.style.color = 'var(--dim)';
    const evid = A.isProvisional ? A.whatWouldChangeIt : [A.body, A.runnerUp ? `Runner-up: ${A.runnerUp.name}` : ''].filter(Boolean).join(' · ');
    const ev = slot(below, evid, A.isProvisional ? 'credit cue' : 'credit dim');
    ev.style.whiteSpace = 'normal'; ev.style.marginTop = '16px';
    if (A.isProvisional) {
      const pv = place(el('div', 'abs credit cue', L), 0, top - 28);
      pv.style.right = G + 'px'; pv.style.left = 'auto';
      const ps = slot(pv, 'Provisional · set in outline until the evidence is in');
      at(settle - 600, () => slotIn(ps));
    }
    at(settle - 300, () => { slotIn(tag); slotIn(legend, 900); slotIn(ev, 1400); });
  },
});

// 07 TITLE CARD + CLOSURE — the identity block travels into the share card; then the end slate.
scenes.push({
  id: 'share', title: 'Title card · end', hold: 12000,
  sr: () => `Share card: ${R.archetype.title}. ${shareStats().map((s) => `${s.label} ${s.value}`).join(', ')}. Recorder returned to crew.`,
  play(L, prev) {
    const cardH = MOBILE ? (W - 2 * G) * 1.25 : H * 0.8;
    const cardW = cardH * 0.8;
    const cx = MOBILE ? G : W - G - cardW;
    const cy = MOBILE ? H * 0.08 : H * 0.1;
    const wrap = place(el('div', 'abs cardwrap', L), cx, cy, { width: cardW + 'px', height: cardH + 'px' });
    const svg = buildCard();
    wrap.appendChild(svg);
    const k = cardW / 1080;
    const tr = svg._titleRect; // in card coords
    let d0 = 0;
    const pt = prev && prev._title;
    if (pt) {
      L.style.background = 'transparent';
      const a = pt.getBoundingClientRect();
      [...prev.children].forEach((c) => { if (c !== pt) anim(c, [{ opacity: 1 }, { opacity: 0 }], { duration: 400, easing: E.lin }); });
      const tx = cx + tr.x * k, ty = cy + tr.y * k, s = (tr.w * k) / a.width;
      pt.style.transformOrigin = '0 0';
      anim(pt, [{ transform: 'none' }, { transform: `translate(${tx - a.left}px, ${ty - a.top}px) scale(${s})` }], { duration: 1300, delay: 200, easing: E.inout });
      anim(wrap, [{ opacity: 0 }, { opacity: 1 }], { duration: 500, delay: 1150, easing: E.lin });
      d0 = RM ? 0 : 1500;
    } else {
      if (prev) leave(prev);
      anim(wrap, [{ transform: 'translateY(30px)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 900, delay: 300 });
      d0 = RM ? 0 : 900;
    }
    const col = place(el('div', 'abs', L), G, MOBILE ? cy + cardH + 22 : H * 0.12);
    col.style.width = (MOBILE ? W - 2 * G : cx - 2 * G - 24) + 'px';
    const items = [];
    items.push(slot(col, 'Title card · 4:5 · 1080 × 1350', 'credit dim'));
    const v = slot(col, 'Your title, your hours by weight, and three numbers you chose.', 'voice big');
    v.style.whiteSpace = 'normal'; v.style.marginTop = '10px';
    items.push(v);
    if (!MOBILE) {
      const nl = slot(col, 'Left off by default: dates, costs, project names, paths, time zone, the peak minute.', 'credit dim');
      nl.style.whiteSpace = 'normal'; nl.style.marginTop = '14px'; nl.style.maxWidth = '30em';
      items.push(nl);
      const sv = slot(col, 'S — save PNG', 'credit'); sv.style.marginTop = '14px'; items.push(sv);
    }
    at(d0, () => items.forEach((s, i) => slotIn(s, i * 120)));

    // end slate
    const end = place(el('div', 'abs', L), G, MOBILE ? H - 150 : H * 0.62);
    end.style.width = (MOBILE ? W - 2 * G : cx - 2 * G - 24) + 'px';
    const e1 = slot(end, 'Recorder returned to crew.', 'disp');
    e1.style.fontSize = (MOBILE ? 26 : Math.min(54, (cx - 2 * G) / 9)) + 'px';
    e1.style.fontVariationSettings = vs(800, 70);
    e1.style.lineHeight = '1';
    const e2 = slot(end, `0 bytes sent · readout complete · ${R.year + 1} reel opens next December`, 'credit dim');
    e2.style.marginTop = '12px'; e2.style.whiteSpace = 'normal';
    at(d0 + 2600, () => { slotIn(e1, 0, 1000); slotIn(e2, 300); });
  },
});

/* ---------------- share card (SVG; rasterised with embedded fonts for PNG) ---------------- */
function shareStats() {
  return (R.shareableStats || []).filter((s) => s.defaultSelected && !s.sensitiveByDefault).slice(0, 3);
}
function buildCard() {
  const night = document.body.classList.contains('night');
  const bg = night ? '#0f0e0c' : '#ebe6db', fg = night ? '#ebe6db' : '#0f0e0c';
  const dim = night ? 'rgba(235,230,219,.5)' : 'rgba(15,14,12,.5)';
  const hair = night ? 'rgba(235,230,219,.25)' : 'rgba(15,14,12,.22)';
  const cue = '#e3452f';
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('xmlns', NS);
  svg.setAttribute('viewBox', '0 0 1080 1350');
  svg.setAttribute('width', '1080'); svg.setAttribute('height', '1350');
  svg.setAttribute('role', 'img');
  const rect = document.createElementNS(NS, 'rect');
  Object.entries({ width: 1080, height: 1350, fill: bg }).forEach(([a, b]) => rect.setAttribute(a, b));
  svg.appendChild(rect);
  const P = 72, CW = 1080 - 2 * P;
  const txt = (x, y, s, o = {}) => {
    const t = document.createElementNS(NS, 'text');
    t.setAttribute('x', x); t.setAttribute('y', y);
    if (o.anchor) t.setAttribute('text-anchor', o.anchor);
    t.setAttribute('style', [
      `font-family:${o.serif ? '"Instrument Serif"' : '"Archivo VF"'}`,
      `font-size:${o.size || 24}px`,
      o.serif ? 'font-style:italic' : `font-variation-settings:${o.set || vs(560, 72)}`,
      `fill:${o.fill || fg}`,
      o.ls ? `letter-spacing:${o.ls}px` : '',
      o.stroke ? `fill:none;stroke:${fg};stroke-width:${o.stroke}px` : '',
      o.tnum ? 'font-feature-settings:"tnum" 1' : '',
    ].filter(Boolean).join(';'));
    if (s != null) t.textContent = s;
    svg.appendChild(t);
    return t;
  };
  const line = (x1, y1, x2, y2, c = hair, w = 2) => {
    const l = document.createElementNS(NS, 'line');
    Object.entries({ x1, y1, x2, y2, stroke: c, 'stroke-width': w }).forEach(([a, b]) => l.setAttribute(a, b));
    svg.appendChild(l);
  };
  // attach for measurement
  meas.appendChild(svg);

  txt(P, 104, 'COAUTHORED', { size: 24, ls: 4.5, set: vs(600, 72) });
  txt(1080 - P, 104, String(R.year), { size: 24, ls: 4.5, set: vs(600, 72), anchor: 'end', tnum: true });
  line(P, 128, 1080 - P, 128);

  // title in signature
  const A = R.archetype;
  const words = A.title.toUpperCase().split(' ');
  const sig = signatureSettings(words.join(' '));
  let k = 0;
  const lines = words.map((w) => { const s = sig.slice(k, k + w.length); k += w.length + 1; return { w, s }; });
  const tEls = lines.map(({ w, s }) => {
    const t = txt(P, 0, null, { size: 100, stroke: A.isProvisional ? 1.2 : 0 });
    [...w].forEach((c, i) => {
      const sp = document.createElementNS(NS, 'tspan');
      sp.textContent = c;
      sp.setAttribute('style', `font-variation-settings:${vs(s[i].wght, s[i].wdth)}`);
      t.appendChild(sp);
    });
    return t;
  });
  const fs = Math.min(...tEls.map((t) => (CW / t.getComputedTextLength()) * 100), 470 / (words.length * 0.84));
  const capH = 0.686 * fs;
  let y = 128 + 56 + capH;
  const titleTop = y - capH - fs * 0.05;
  tEls.forEach((t) => {
    t.style.fontSize = fs + 'px';
    if (A.isProvisional) t.style.strokeWidth = String(Math.max(1.2, fs / 90));
    t.setAttribute('y', y);
    y += fs * 0.84;
  });
  svg._titleRect = { x: P, y: titleTop, w: Math.max(...tEls.map((t) => t.getComputedTextLength())) };
  y = y - fs * 0.84 + 58;
  txt(P, y, A.tagline, { serif: true, size: 40 });
  if (A.isProvisional) txt(1080 - P, y, 'PROVISIONAL', { size: 20, ls: 3.5, set: vs(600, 72), anchor: 'end', fill: cue });

  // the day by weight — the same 8 × 3 composition as the film's day card
  const hrs = R.rhythm.solarNoon.hourlyDistribution || [];
  const mx = Math.max(1, ...hrs);
  const st = shareStats();
  const statsTop = 1350 - 96 - st.length * 96;
  const cols = 8, cell = CW / cols;
  const probe = txt(0, -100, '00', { size: 100, set: vs(900, 72), tnum: true });
  let dfs = (cell * 0.84) / (probe.getComputedTextLength() / 100);
  probe.remove();
  const room = statsTop - 60 - (y + 92);
  dfs = Math.min(dfs, (room - 30) / 2.5);
  const dayY = y + 92;
  txt(P, dayY, 'THE DAY, BY WEIGHT · 00–23 · HAIRLINE = NO PROMPTS', { size: 18, ls: 3.5, set: vs(600, 72), fill: dim });
  hrs.forEach((v, h) => {
    txt(P + (h % cols) * cell, dayY + 30 + 0.7 * dfs + Math.floor(h / cols) * 0.9 * dfs, String(h).padStart(2, '0'), { size: dfs, set: vs(100 + 800 * Math.sqrt(v / mx), 72), tnum: true });
  });

  // three credits
  let sy = statsTop + 20;
  st.forEach((s) => {
    txt(P, sy, s.label.toUpperCase(), { size: 19, ls: 3.2, set: vs(600, 72), fill: dim });
    txt(1080 - P, sy + 8, s.value, { size: 66, set: vs(820, 84), anchor: 'end', tnum: true });
    line(P, sy + 30, 1080 - P, sy + 30);
    sy += 96;
  });
  txt(P, 1350 - 56, 'MADE LOCALLY · 0 BYTES SENT', { size: 17, ls: 3.2, set: vs(600, 72), fill: dim });
  txt(1080 - P, 1350 - 56, `SEED ${R.statsSeedHex.slice(0, 8).toUpperCase()}`, { size: 17, ls: 3.2, set: vs(600, 72), fill: dim, anchor: 'end', tnum: true });
  svg.setAttribute('aria-label', `${A.title}. ${A.tagline} ${st.map((s) => `${s.label}: ${s.value}`).join('. ')}.`);
  meas.removeChild(svg);
  svg.style.width = '100%'; svg.style.height = '100%';
  return svg;
}
let fontCSSCache = null;
async function fontCSS() {
  if (fontCSSCache) return fontCSSCache;
  const b64 = async (u) => { const buf = await (await fetch(u)).arrayBuffer(); let s = ''; const a = new Uint8Array(buf); for (let i = 0; i < a.length; i += 0x8000) s += String.fromCharCode(...a.subarray(i, i + 0x8000)); return btoa(s); };
  const [ar, it] = await Promise.all([b64('./fonts/Archivo-VF.ttf'), b64('./fonts/InstrumentSerif-Italic.ttf')]);
  fontCSSCache = `@font-face{font-family:"Archivo VF";src:url(data:font/ttf;base64,${ar}) format("truetype");font-weight:100 900;font-stretch:62% 125%}@font-face{font-family:"Instrument Serif";font-style:italic;src:url(data:font/ttf;base64,${it}) format("truetype")}`;
  return fontCSSCache;
}
async function cardPNG() {
  const svg = buildCard();
  svg.removeAttribute('style');
  const st = document.createElementNS(NS, 'style');
  st.textContent = await fontCSS();
  svg.insertBefore(st, svg.firstChild);
  const xml = new XMLSerializer().serializeToString(svg);
  const url = URL.createObjectURL(new Blob([xml], { type: 'image/svg+xml' }));
  const img = new Image();
  img.src = url;
  await img.decode();
  await new Promise((r) => setTimeout(r, 120));
  const c = document.createElement('canvas'); c.width = 1080; c.height = 1350;
  const ctx = c.getContext('2d');
  ctx.drawImage(img, 0, 0);
  await new Promise((r) => setTimeout(r, 60));
  ctx.drawImage(img, 0, 0);
  URL.revokeObjectURL(url);
  return c.toDataURL('image/png');
}

/* ---------------- engine ---------------- */
let cur = null;
const avail = () => scenes.map((s, i) => (!s.available || s.available() ? i : -1)).filter((i) => i >= 0);
function go(i, dir) {
  const list = avail();
  if (!list.includes(i)) return;
  clock.tasks = [];
  clock.raf.clear();
  clock.anims.forEach((a) => { try { a.finish(); } catch (e) { /* infinite or detached */ } });
  const prev = cur;
  [...stage.children].forEach((c) => { if (!prev || c !== prev.layer) c.remove(); });
  const pi = list.indexOf(i);
  const adjacent = dir === 1 && prev && list[pi - 1] === prev.i;
  if (prev && !adjacent) { prev.layer.remove(); }
  const L = el('div', 'layer', stage);
  L.dataset.scene = scenes[i].id;
  clock.t = 0;
  cur = { i, layer: L };
  if (adjacent) L.style.background = 'transparent';
  scenes[i].play(L, adjacent ? prev.layer : null);
  if (adjacent) at(RM ? 0 : 1700, () => { prev.layer.remove(); L.style.background = ''; L.style.clipPath = ''; });
  $('hud-card').textContent = `${String(pi + 1).padStart(2, '0')} / ${String(list.length).padStart(2, '0')}`;
  $('hud-title').textContent = scenes[i].title;
  $('sr-text').textContent = scenes[i].sr ? scenes[i].sr() : scenes[i].title;
  if (AUTO && pi < list.length - 1) at(scenes[i].hold, () => next());
}
function next() { const list = avail(); const pi = list.indexOf(cur.i); if (pi < list.length - 1) go(list[pi + 1], 1); }
function back() { const list = avail(); const pi = list.indexOf(cur.i); if (pi > 0) go(list[pi - 1], -1); }

addEventListener('keydown', (e) => {
  if (e.key === 'ArrowRight' || e.key === ' ') { e.preventDefault(); if (!clock.playing) setPlaying(true); next(); }
  else if (e.key === 'ArrowLeft') { e.preventDefault(); back(); }
  else if (e.key === 'k' || e.key === 'K' || e.key === 'p') setPlaying(!clock.playing);
  else if (e.key === 's' || e.key === 'S') savePNG();
  else if (e.key === 'Home') go(avail()[0], 0);
});
$('b-next').addEventListener('click', () => next());
$('b-prev').addEventListener('click', () => back());
$('b-pause').addEventListener('click', () => setPlaying(!clock.playing));
stage.addEventListener('click', (e) => { if (e.clientX < W * 0.28) back(); else next(); });
let rz;
addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(() => { dims(); const keep = RM; go(cur.i, 0); return keep; }, 250); });
async function savePNG() {
  const url = await cardPNG();
  const a = document.createElement('a'); a.href = url; a.download = `coauthored-${R.year}-title-card.png`; a.click();
}

async function boot() {
  dims();
  const res = await fetch(`/production/fixtures/${PROFILE}.json`);
  R = await res.json();
  const chrono = R.rhythm.solarNoon.chronotype || R.archetype.chronotype;
  document.body.className = (['Nocturnal', 'Twilight', 'Round-the-Clock'].includes(chrono) ? 'night' : 'day') + (Q.has('capture') ? ' capture' : '');
  await Promise.all([
    document.fonts.load('500 100px "Archivo VF"'),
    document.fonts.load('italic 30px "Instrument Serif"'),
  ]);
  $('hud-mark').textContent = `Coauthored ${R.year} · main title`;
  requestAnimationFrame(tick);
  const start = Q.has('scene') ? avail()[Math.min(avail().length - 1, +Q.get('scene'))] : avail()[0];
  go(start, 0);
  window.__ca = { go, next, back, cardPNG, avail, scenes, setPlaying, get cur() { return cur; }, ready: true };
}
boot();
