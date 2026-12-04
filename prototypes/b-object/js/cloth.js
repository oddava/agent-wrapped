// The cloth: a deterministic jacquard woven from a WrappedReport.
//
// Structure (one data column = 4 warp ends, one day = ppd weft picks):
//   warp  (vertical)   48 half-hour buckets, 00:00 left -> 24:00 right.
//                      dyed with iron-gall ink by the human prompt clock (rhythm.solarNoon.hourlyDistribution)
//   weft  (horizontal) one pick per calendar day in helicorder.days, top -> bottom.
//                      pick colour = model family, sampled from that week's modelRiver shares.
//                      where helicorder bucket > 0 the pick floats over the warp (pattern).
//   heading            stripes sized by craft.toolMix shares (walnut ramp).
//   hem                mainEvent.ekgBuckets as a mirrored brocade motif.
//   selvedge           month "points" (left) and the longest streak (right).
//   label              archetype + registration, woven in a 5x7 bitmap.

import { seedFromHex, mulberry32, hash2, hexToRgb, mix, clamp } from './util.js';
import { layoutLabel } from './label-font.js';

export const COLORS = {
  paper: '#ebe4d6',
  paperDeep: '#e2d9c8',
  ink: '#231d18',
  muted: '#7b6f61',
  rule: '#cfc5b3',
};

const ECRU = hexToRgb('#e4d9c2');
const GROUND_WEFT = hexToRgb('#efe8d8');
const IRON_GALL = hexToRgb('#262a3b');
const SELVEDGE_DARK = hexToRgb('#3a2d23');
const POINT = hexToRgb('#2a211b');
const MADDER = hexToRgb('#a2372a');
const WELD = hexToRgb('#c9981f');

// Natural-dye lots. Vendor -> hue family, model tier -> shade, so a family keeps its
// colour from year to year (Opus is always madder).
const DYE_TABLE = [
  [/^claude-opus/, 'madder', '#9c3527'],
  [/^claude-sonnet/, 'rose madder', '#bd5a42'],
  [/^claude-haiku/, 'coral madder', '#d07e62'],
  [/^claude/, 'madder', '#a8432f'],
  [/^gpt-codex|^codex/, 'indigo', '#2b4677'],
  [/^gpt-sol/, 'woad', '#5d80b2'],
  [/^gpt|^o\d/, 'blue vat', '#3c5c94'],
  [/^gemini-flash/, 'weld', '#c39320'],
  [/^gemini-pro/, 'verdigris', '#3b7563'],
  [/^gemini/, 'weld', '#b98a1d'],
];
const DYE_EXTRA = [
  ['logwood', '#5a3a62'],
  ['cochineal', '#a3304e'],
  ['walnut hull', '#6a4a2e'],
  ['madder root', '#8a3d34'],
];

export const TOOL_TONES = {
  investigate: '#cdb895',
  modify: '#9e7a55',
  execute: '#5f4330',
  delegate: '#2e221a',
  research: '#ddcfae',
  plan: '#80613f',
  integrate: '#4a372a',
  other: '#b59f7d',
  request: '#a89277',
};

function dyeFor(family, used) {
  for (const [re, name, hex] of DYE_TABLE) if (re.test(family)) return { name, hex };
  const e = DYE_EXTRA[used % DYE_EXTRA.length];
  return { name: e[0], hex: e[1] };
}

const CW = 5; // buffer px per warp end
const CH = 4; // buffer px per weft pick
// Thread cross-section shading (light from upper left, rounded yarn).
const WARP_X = [0.8, 0.99, 1.08, 1.02, 0.85];
const WARP_Y = [0.95, 1.02, 1.0, 0.93];
const WEFT_Y = [0.84, 1.05, 1.07, 0.87];
const WEFT_X = [0.96, 1.02, 1.03, 1.01, 0.95];

export function buildCloth(report) {
  const seed = seedFromHex(report.statsSeedHex);
  const rng = mulberry32(seed);
  const days = report.helicorder.days || [];
  const nDays = Math.max(days.length, 1);
  const kind = days.length < 60 ? 'sampler' : 'runner';
  const E = 4;
  const S = 6;
  const C = 48 * E + 2 * S;
  const ppd = kind === 'sampler'
    ? clamp(Math.round(200 / nDays), 4, 40)
    : nDays >= 150 ? 1 : Math.max(1, Math.round(300 / nDays));

  // ---------- warp ----------
  const hourly = report.rhythm.solarNoon.hourlyDistribution || new Array(24).fill(0);
  const hMax = Math.max(...hourly, 0);
  const dyeEligible = !!report.rhythm.solarNoon.eligible;
  const dyeStrength = dyeEligible ? 0.92 : 0.24;
  const hourDye = hourly.map((v) => (hMax > 0 ? Math.pow(v / hMax, 0.55) * dyeStrength : 0));
  const warpUndyed = [];
  const warpDyed = [];
  const endBucket = [];
  for (let i = 0; i < C; i++) {
    const jit = 1 + (rng() - 0.5) * 0.06;
    let base;
    let b = -1;
    if (i < S || i >= C - S) {
      const k = i < S ? i : C - 1 - i;
      base = k < 2 ? SELVEDGE_DARK : ECRU;
      warpUndyed.push(base.map((c) => c * jit));
      warpDyed.push(base.map((c) => c * jit));
    } else {
      b = Math.floor((i - S) / E);
      const d = hourDye[Math.floor(b / 2)];
      warpUndyed.push(ECRU.map((c) => c * jit));
      warpDyed.push(mix(ECRU, IRON_GALL, d).map((c) => c * jit));
    }
    endBucket.push(b);
  }

  // ---------- dye lots (models) ----------
  const river = report.evolution.modelRiver || { weeks: [], families: [] };
  const fams = (river.families || []).slice();
  let extra = 0;
  const dyes = {};
  fams.forEach((f) => {
    const d = dyeFor(f.family, extra);
    if (!DYE_TABLE.some(([re]) => re.test(f.family))) extra++;
    dyes[f.family] = { ...d, rgb: hexToRgb(d.hex), displayName: f.displayName, total: f.totalRequests, firstSeen: f.firstSeenDate };
  });
  const dominant = fams.slice().sort((a, b) => b.totalRequests - a.totalRequests)[0];
  const fallbackDye = dominant ? dyes[dominant.family].rgb : hexToRgb('#8a5a3c');
  const weeks = river.weeks || [];
  function weekIndex(date) {
    let k = -1;
    for (let w = 0; w < weeks.length; w++) if (weeks[w] <= date) k = w;
    return k;
  }
  let lastShares = null;
  function pickDye(date, r) {
    const k = weekIndex(date);
    let shares = k >= 0 ? fams.map((f) => f.weeklyShares[k] || 0) : null;
    const sum = shares ? shares.reduce((a, b) => a + b, 0) : 0;
    if (!shares || sum <= 0) shares = lastShares;
    else lastShares = shares;
    if (!shares) return { rgb: fallbackDye, fam: dominant ? dominant.family : null };
    const tot = shares.reduce((a, b) => a + b, 0);
    let x = r * tot;
    for (let f = 0; f < fams.length; f++) {
      x -= shares[f];
      if (x <= 0) return { rgb: dyes[fams[f].family].rgb, fam: fams[f].family };
    }
    return { rgb: dyes[fams[fams.length - 1].family].rgb, fam: fams[fams.length - 1].family };
  }

  // ---------- rows ----------
  const rows = []; // {k:'plain'|'head'|'sep'|'day'|'broc'|'label', ...}
  const add = (n, o) => { for (let t = 0; t < n; t++) rows.push({ ...o, sub: t }); };
  const sections = {};
  add(kind === 'sampler' ? 4 : 6, { k: 'plain' });

  // heading
  const H = kind === 'sampler' ? 20 : 30;
  sections.headStart = rows.length;
  const tools = (report.craft.toolMix || []).filter((t) => t.share > 0).sort((a, b) => b.share - a.share);
  if (tools.length) {
    const seps = tools.length + 1;
    const avail = H - seps;
    const raw = tools.map((t) => Math.max(2, t.share * avail));
    const sc = avail / raw.reduce((a, b) => a + b, 0);
    let alloc = raw.map((v) => Math.max(2, Math.floor(v * sc)));
    let left = avail - alloc.reduce((a, b) => a + b, 0);
    const order = raw.map((v, i) => [v * sc - Math.floor(v * sc), i]).sort((a, b) => b[0] - a[0]);
    for (let o = 0; left > 0; o = (o + 1) % order.length, left--) alloc[order[o][1]]++;
    add(1, { k: 'sep' });
    tools.forEach((t, i) => {
      add(alloc[i], { k: 'head', fam: t.family, rgb: hexToRgb(TOOL_TONES[t.family] || TOOL_TONES.other) });
      add(1, { k: 'sep' });
    });
    while (rows.length - sections.headStart < H) add(1, { k: 'sep' });
  } else {
    add(H, { k: 'plain' });
  }
  sections.headEnd = rows.length;
  sections.headTools = tools;
  add(4, { k: 'plain' });

  // body: one band per day
  sections.bodyStart = rows.length;
  const monthMarks = [];
  let prevMonth = null;
  const streak = report.rhythm.streaks;
  let streakFrom = null, streakTo = null;
  if (streak.longestStreakRange) [streakFrom, streakTo] = streak.longestStreakRange.split(' – ');
  const dayRow = {};
  const streakRows = { from: null, to: null, days: streak.longestStreakDays };
  days.forEach((d, di) => {
    const month = d.date.slice(0, 7);
    const isMonthStart = month !== prevMonth;
    if (isMonthStart) monthMarks.push({ row: rows.length, month: Number(d.date.slice(5, 7)) - 1, first: prevMonth === null });
    prevMonth = month;
    const inStreak = streakFrom && d.date >= streakFrom && d.date <= streakTo;
    dayRow[d.date] = rows.length;
    if (inStreak) { if (streakRows.from == null) streakRows.from = rows.length; streakRows.to = rows.length + ppd; }
    for (let p = 0; p < ppd; p++) {
      const pd = pickDye(d.date, rng());
      rows.push({ k: 'day', di, sub: p, rgb: pd.rgb, fam: pd.fam, point: isMonthStart && p < Math.max(2, Math.ceil(ppd / 3)) && di > 0, streak: inStreak });
    }
  });
  sections.bodyEnd = rows.length;
  add(4, { k: 'plain' });

  // hem: main event brocade
  const me = report.mainEvent;
  const Hb = kind === 'sampler' ? 26 : 36;
  sections.brocStart = rows.length;
  const ekg = me.eligible ? me.ekgBuckets || [] : [];
  add(Hb, ekg.length ? { k: 'broc' } : { k: 'plain' });
  sections.brocEnd = rows.length;
  add(3, { k: 'plain' });
  sections.labelStart = rows.length;
  add(kind === 'sampler' ? 30 : 34, { k: 'plain' });
  sections.labelEnd = rows.length;
  add(kind === 'sampler' ? 4 : 6, { k: 'plain' });
  const R = rows.length;

  // ---------- render buffer ----------
  const W = C * CW;
  const Hpx = R * CH;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = Hpx;
  const ctx = canvas.getContext('2d');
  const img = ctx.createImageData(W, Hpx);
  const px = img.data;
  const pickJit = rows.map(() => 1 + (rng() - 0.5) * 0.08);
  const ekgMax = Math.max(0.0001, ...ekg.map((b) => b.intensity));
  const bodyEnds = 48 * E;
  const mid = (Hb - 1) / 2;
  const half = mid - 2;

  for (let j = 0; j < R; j++) {
    const row = rows[j];
    for (let i = 0; i < C; i++) {
      const sel = i < S || i >= C - S;
      const tw = (((i + j) % 4) + 4) % 4; // twill phase
      let up = 0; // 0 = warp shows, 1 = weft shows
      let wc = GROUND_WEFT;
      if (sel) {
        up = (i + j) % 2;
        wc = row.rgb || GROUND_WEFT;
        if (row.k === 'day') {
          if (row.point && i >= 1 && i <= 4) { up = 1; wc = POINT; }
          if (row.streak && i >= C - 3) { up = 1; wc = MADDER; }
        }
      } else if (row.k === 'head') {
        up = tw === 0 ? 0 : 1; wc = row.rgb;
      } else if (row.k === 'sep') {
        up = tw === 0 ? 0 : 1; wc = GROUND_WEFT;
      } else if (row.k === 'day') {
        const b = endBucket[i];
        const v = days[row.di].buckets[b] || 0;
        if (v > 0) {
          // perceptual mapping: even a light half hour reads; busy ones float solid
          const m = Math.sqrt(clamp(v));
          const L = m < 0.2 ? 2 : m < 0.42 ? 3 : 4;
          up = tw < L ? 1 : 0;
          wc = row.rgb;
        } else {
          up = tw === 0 ? 1 : 0;
        }
      } else if (row.k === 'broc') {
        const c = i - S;
        const kb = Math.min(ekg.length - 1, Math.floor((c / bodyEnds) * ekg.length));
        const bk = ekg[kb];
        const r = j - sections.brocStart;
        const v = bk.intensity / ekgMax;
        const reach = v * half + 0.6;
        const dist = Math.abs(r - mid);
        if (bk.hasCompaction && dist <= half + 1) { up = tw === 3 ? 0 : 1; wc = MADDER; }
        else if (dist <= reach) { up = tw === 3 ? 0 : 1; wc = hexToRgb(TOOL_TONES[bk.dominantFamily] || TOOL_TONES.other); }
        else if (bk.subagentDelta > 0 && dist > reach + 1 && dist <= reach + 2.5) { up = 1; wc = WELD; }
        else up = tw === 0 ? 1 : 0;
      } else {
        up = tw === 0 ? 1 : 0;
      }
      const base = up ? wc : warpDyed[i];
      const tj = up ? pickJit[j] : 1;
      for (let y = 0; y < CH; y++) {
        const yy = j * CH + y;
        for (let x = 0; x < CW; x++) {
          const xx = i * CW + x;
          const sh = up ? WEFT_Y[y] * WEFT_X[x] : WARP_X[x] * WARP_Y[y];
          const g = 1 + (hash2(xx, yy, seed) - 0.5) * 0.05;
          const f = sh * tj * g;
          const o = (yy * W + xx) * 4;
          px[o] = clamp(base[0] * f, 0, 255);
          px[o + 1] = clamp(base[1] * f, 0, 255);
          px[o + 2] = clamp(base[2] * f, 0, 255);
          px[o + 3] = 255;
        }
      }
    }
  }
  ctx.putImageData(img, 0, 0);

  // ---------- label ----------
  const a = report.archetype;
  const line1 = (a.title || a.archetypeName || '').toUpperCase();
  const line2 = `${report.registration} · ${report.year}${a.isProvisional ? ' · SAMPLE' : ''}`;
  const lab = layoutLabel([line1, line2], 5, 4);
  const LC = 3; // label px per cell
  const label = document.createElement('canvas');
  label.width = lab.cols * LC;
  label.height = lab.rows * LC;
  const lctx = label.getContext('2d');
  const limg = lctx.createImageData(label.width, label.height);
  const LGROUND = hexToRgb('#f4efe4');
  const LTEXT = hexToRgb('#2a211b');
  for (let r = 0; r < lab.rows; r++) for (let c = 0; c < lab.cols; c++) {
    const on = lab.grid[r][c];
    const edge = r === 0 || c === 0 || r === lab.rows - 1 || c === lab.cols - 1;
    const base = edge ? hexToRgb('#cfc4ae') : on ? LTEXT : LGROUND;
    const up = (r + c) % 2;
    for (let y = 0; y < LC; y++) for (let x = 0; x < LC; x++) {
      const sh = up ? [0.88, 1.05, 0.92][y] : [0.88, 1.05, 0.92][x];
      const g = 1 + (hash2(c * LC + x, r * LC + y, seed + 7) - 0.5) * 0.05;
      const o = ((r * LC + y) * label.width + c * LC + x) * 4;
      limg.data[o] = clamp(base[0] * sh * g, 0, 255);
      limg.data[o + 1] = clamp(base[1] * sh * g, 0, 255);
      limg.data[o + 2] = clamp(base[2] * sh * g, 0, 255);
      limg.data[o + 3] = 255;
    }
  }
  lctx.putImageData(limg, 0, 0);
  // label placement in buffer px: right-aligned in the label zone
  const lzH = (sections.labelEnd - sections.labelStart) * CH;
  const maxLW = W * 0.62;
  const lscale = Math.min(1, maxLW / label.width, (lzH * 0.86) / label.height);
  const lw = label.width * lscale;
  const lh = label.height * lscale;
  const labelRect = {
    x: W - S * CW - lw - CW * 6,
    y: sections.labelStart * CH + (lzH - lh) / 2,
    w: lw,
    h: lh,
  };

  // ---------- marks & knots ----------
  const ev = report.helicorder.events || [];
  const knots = [];
  const mainEv = ev.find((e) => e.code === 'E2');
  if (mainEv && dayRow[mainEv.date] != null) {
    const b = Math.floor(mainEv.minuteOfDay / 30);
    knots.push({ x: (S + b * E + E / 2) * CW, y: (dayRow[mainEv.date] + ppd / 2) * CH, kind: 'main' });
  }
  const stitches = [];
  const ln = report.rhythm.longestNight;
  if (ln.eligible && ln.dateRangeLabel && ln.startTimeLabel && ln.endTimeLabel) {
    const [d0, d1] = ln.dateRangeLabel.split(' – ');
    const toB = (t) => { const [h, m] = t.split(':').map(Number); return Math.floor((h * 60 + m) / 30); };
    const b0 = toB(ln.startTimeLabel), b1 = toB(ln.endTimeLabel);
    const rowY = (date) => (dayRow[date] + ppd / 2) * CH;
    const xOf = (b) => (S + b * E + E / 2) * CW;
    if (d1 && dayRow[d0] != null && dayRow[d1] != null && b1 < b0) {
      stitches.push({ x0: xOf(b0), x1: xOf(47) + E * CW / 2, y: rowY(d0) });
      stitches.push({ x0: xOf(0) - E * CW / 2, x1: xOf(b1), y: rowY(d1) });
    } else if (dayRow[d0] != null) {
      stitches.push({ x0: xOf(b0), x1: xOf(Math.max(b1, b0)), y: rowY(d0) });
    }
  }

  // dye lot marks: families arriving late in the window, and migration week
  const startDate = days[0] ? days[0].date : null;
  const lotMarks = [];
  const rowForDate = (date) => {
    let best = null;
    for (const d of days) if (d.date >= date) { best = dayRow[d.date]; break; }
    return best;
  };
  if (startDate) {
    const late = (date) => (Date.parse(date) - Date.parse(startDate)) / 864e5 > 21;
    fams.forEach((f) => {
      if (late(f.firstSeenDate)) {
        const r = rowForDate(f.firstSeenDate);
        if (r != null) lotMarks.push({ row: r, family: f.family, kind: 'arrive' });
      }
    });
    const mig = river.migration;
    if (mig && mig.detected && mig.weekStart) {
      const r = rowForDate(mig.weekStart);
      if (r != null) lotMarks.push({ row: r, family: mig.toFamily, kind: 'migrate' });
    }
  }

  // fringe: one tassel per bucket pair, seeded lengths
  const tassels = [];
  for (let g = 0; g < 24; g++) {
    tassels.push({ top: 0.8 + rng() * 0.35, bottom: 0.8 + rng() * 0.35, twist: rng() });
  }

  return {
    report, seed, kind, E, S, C, R, ppd, CW, CH, W, H: Hpx,
    rows, sections, canvas, warpUndyed, warpDyed, endBucket, hourDye, dyeEligible,
    dyes, fams, dominant, monthMarks, knots, stitches, lotMarks, tassels,
    label, labelRect, dayRow, streakRows,
    rowsToPx: (r) => r * CH,
  };
}
