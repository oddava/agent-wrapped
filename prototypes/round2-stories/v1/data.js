// Coauthored 2026 · stories v1 · facts. Every number on screen comes from the report (here a synthetic fixture).
// Extends the proof's factsFrom (prototypes/round2-proof/data.js, frozen) with what the tap-through story needs:
// the quiz options, the summary slide and the talk line. Arithmetic lines are computed and gated; when a gate fails
// the line (or the whole slide) is simply not shown.
//
// Precision gate (V3-BRIEF "Decisions"): the exact figure ("≈ 994") and the arithmetic jokes appear only when the 5- and
// 15-minute sensitivity bounds round to the same 3-significant-figure value as the main estimate. Otherwise "≈ 990",
// "Just shy of a thousand." and no six-hour arithmetic. ?precision=coarse forces the fallback.

const WORDS = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'];
const cap = (s) => s[0].toUpperCase() + s.slice(1);
export const fmtInt = (n) => n.toLocaleString('en-US');
const sig3 = (v) => Number(Number(v).toPrecision(3));
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const WD = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const plural = (n, one, many) => `${fmtInt(n)} ${n === 1 ? one : many}`;

// "Nice" round numbers for the quiz: one significant figure.
const mag = (x) => 10 ** Math.floor(Math.log10(Math.max(1e-9, x)));
const niceRound = (x) => Math.max(1, Math.round(x / mag(x)) * mag(x));
const niceCeil = (x) => Math.ceil(x / mag(x)) * mag(x);

export function quizOptions(hours, hoursR) {
  // ≈ 0.2×, ≈ 0.6× (both too low) and ≥ 1.0× (too high); never equal to the shown answer.
  let a = niceRound(hours * 0.2), b = niceRound(hours * 0.6), c = niceCeil(hours);
  if (b <= a) b = a + mag(a);
  if (c <= hours || c === hoursR) c += mag(c);
  const lows = [a, b].filter((v) => v < hours && v !== hoursR);
  if (lows.length < 2) return null; // too small a number to make an honest game of it
  const near = (c - hours) / hours <= 0.1;
  return {
    opts: [
      { v: a, who: 'bash', label: `${fmtInt(a)} h?`, aria: `${fmtInt(a)} hours`, low: true },
      { v: b, who: 'todo', label: `${fmtInt(b)} h?`, aria: `${fmtInt(b)} hours`, low: true },
      { v: c, who: 'fork', label: `${fmtInt(c)} h+?`, aria: `${fmtInt(c)} hours or more`, low: false },
    ],
    highLine: near ? 'Lower. Barely.' : 'Lower.',
  };
}

export function factsFrom(r, { forceCoarse = false } = {}) {
  const year = Number((r.capturedWindow?.startDate || '2026').slice(0, 4));
  const hours = r.delegation?.parallelism?.wallClockHours ?? r.totals.wallClockActiveMinutes / 60;
  const b5 = (r.totals.wallClockSensitivity5m ?? NaN) / 60, b15 = (r.totals.wallClockSensitivity15m ?? NaN) / 60;
  const precise = !forceCoarse && [b5, b15].every((b) => Number.isFinite(b) && sig3(b) === sig3(hours));
  const hoursR = precise || hours < 100 ? Math.round(hours) : Math.round(hours / 10) * 10;
  const days = Math.round(hours / 24);
  const ln = r.rhythm?.longestNight;
  const night = ln?.eligible && !ln.isDayFallback ? { start: ln.startTimeLabel, end: ln.endTimeLabel, hours: ln.activeMinutes / 60, minutes: ln.activeMinutes } : null;
  const gapR = 1000 - hoursR;
  const sixShort = precise && hoursR < 1000 && gapR >= 1 && gapR <= 12 ? `${cap(WORDS[gapR])} short of a thousand.` : null;
  const shy = !precise && hours < 1000 && hours >= 900 ? 'Just shy of a thousand.' : null;
  const oneMoreNight = !!(sixShort && night && hours + night.hours >= 1000);
  const dOf = (iso) => new Date(iso + 'T00:00:00Z');
  const md = (iso) => { const d = dOf(iso); return `${MON[d.getUTCMonth()]} ${d.getUTCDate()}`; };
  const cw = r.capturedWindow || {};
  const window = cw.startDate && cw.endDate ? (cw.isFullYear ? `${year}, the full year` : `${md(cw.startDate)} – ${md(cw.endDate)}`) : '';
  let nightHeader = null;
  if (night && ln.dateRangeLabel) {
    const [a, b] = ln.dateRangeLabel.split(/\s+[–-]\s+/).map(dOf);
    const day = (d) => `${WD[d.getUTCDay()]} ${d.getUTCDate()}`;
    const mon = MON[(b || a).getUTCMonth()];
    nightHeader = (b && +b !== +a ? `${day(a)} → ${day(b)} ${mon}` : `${day(a)} ${mon}`) + (ln.humanPrompts ? ` · ${ln.humanPrompts} prompts` : '');
  }
  const quiz = quizOptions(hours, hoursR);
  const compactions = r.totals.compactions || 0;
  return {
    year, yearStr: String(year), precise,
    compactions, sessions: r.totals.sessions, activeDays: cw.activeDays,
    hours, hoursR, hoursStr: fmtInt(hoursR), days, window, nightHeader, gapR, sixShort, shy, night, oneMoreNight, quiz,
    lines: {
      compact: compactions > 0 ? [`/compact ×${fmtInt(compactions)}`, `Your agents compacted their context ${plural(compactions, 'time', 'times')} this year.`] : null,
      sessions: plural(r.totals.sessions, 'session', 'sessions'),
      daysLabel: cw.activeDays === 1 ? ['day with', 'an agent open.'] : ['days with', 'an agent open.'],
      daysLine: hours >= 48 ? `That’s ≈ ${days} days.` : null,
      gap: sixShort || shy,
      night: night ? 'Your longest night.' : null,
      more: oneMoreNight ? ['One more night like this', 'would have done it.'] : null,
      talk: night ? `We need to talk about ${night.end}.` : 'We need to talk.',
    },
  };
}

export async function loadFacts(url, opts) {
  const res = await fetch(url);
  if (!res.ok) throw new Error('fixture ' + res.status);
  return factsFrom(await res.json(), opts);
}
