// Every number on screen comes from the report (here: the synthetic night-owl fixture).
// Arithmetic lines are computed and gated; when a gate fails the line is simply not shown.
//
// Precision gate (V3-BRIEF "Decisions"): the exact figure ("≈ 994") and the arithmetic jokes are shown
// ONLY when the 5- and 15-minute sensitivity bounds round to the same 3-significant-figure value as the
// main estimate. Otherwise: "≈ 990", "Just shy of a thousand.", and no six-hour arithmetic.
// Force the fallback with ?precision=coarse.

const WORDS = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'];
const cap = (s) => s[0].toUpperCase() + s.slice(1);
const fmtInt = (n) => n.toLocaleString('en-US');
const sig3 = (v) => Number(Number(v).toPrecision(3));

export function factsFrom(r, { forceCoarse = false } = {}) {
  const year = Number((r.capturedWindow?.startDate || '2026').slice(0, 4));
  const hours = r.delegation?.parallelism?.wallClockHours ?? r.totals.wallClockActiveMinutes / 60;
  const b5 = (r.totals.wallClockSensitivity5m ?? NaN) / 60, b15 = (r.totals.wallClockSensitivity15m ?? NaN) / 60;
  const precise = !forceCoarse && [b5, b15].every((b) => Number.isFinite(b) && sig3(b) === sig3(hours));
  const hoursR = precise ? Math.round(hours) : Math.round(hours / 10) * 10;
  const days = Math.round(hours / 24);
  const ln = r.rhythm?.longestNight;
  const night = ln?.eligible && !ln.isDayFallback ? { start: ln.startTimeLabel, end: ln.endTimeLabel, hours: ln.activeMinutes / 60, minutes: ln.activeMinutes } : null;
  // "Six short of a thousand.": only for a precise figure and a small, honest gap below a round thousand
  const gapR = 1000 - hoursR;
  const sixShort = precise && hoursR < 1000 && gapR >= 1 && gapR <= 12 ? `${cap(WORDS[gapR])} short of a thousand.` : null;
  const shy = !precise && hours < 1000 && hours >= 900 ? 'Just shy of a thousand.' : null;
  // "One more night like this would have done it.": only if the longest night really closes the gap
  const oneMoreNight = !!(sixShort && night && hours + night.hours >= 1000);
  // the self-playing quiz: two deliberately low guesses, derived from the real number (a bit, not a claim)
  const g1 = Math.max(100, Math.round((hours * 0.2) / 100) * 100), g2 = Math.max(g1 + 100, Math.round((hours * 0.6) / 100) * 100);
  const nightDur = night ? `≈ ${Math.floor(night.minutes / 60)} h ${Math.round(night.minutes % 60)} min` : null;
  return {
    year, yearStr: String(year), precise,
    compactions: r.totals.compactions, sessions: r.totals.sessions, activeDays: r.capturedWindow.activeDays,
    hours, hoursR, hoursStr: fmtInt(hoursR), days, gapR, sixShort, shy, night, oneMoreNight, nightDur,
    guesses: [g1, g2],
    lines: {
      did: r.totals.compactions > 0 ? `Your agents did this ${fmtInt(r.totals.compactions)} times.` : null,
      sessions: `${fmtInt(r.totals.sessions)} sessions`,
      days: `days with an agent open.`,
      daysLine: `That’s ≈ ${days} days.`,
      gap: sixShort || shy,
      night: night ? 'Your longest night.' : null,
      more: oneMoreNight ? ['One more night like this', 'would have done it.'] : null,
      talk: night ? `We need to talk about ${night.end}.` : null,
    },
  };
}

export async function loadFacts(url, opts) {
  const r = await (await fetch(url)).json();
  return factsFrom(r, opts);
}
