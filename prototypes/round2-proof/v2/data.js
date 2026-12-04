// Every number on screen comes from the report (here: the synthetic night-owl fixture).
// Arithmetic lines are computed and gated; when a gate fails the line is simply not shown.

const WORDS = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'];
const cap = (s) => s[0].toUpperCase() + s.slice(1);
const fmtInt = (n) => n.toLocaleString('en-US');

export function factsFrom(r) {
  const year = Number((r.capturedWindow?.startDate || '2026').slice(0, 4));
  const hours = r.delegation?.parallelism?.wallClockHours ?? r.totals.wallClockActiveMinutes / 60;
  const hoursR = Math.round(hours);
  const days = Math.round(hours / 24);
  const ln = r.rhythm?.longestNight;
  const night = ln?.eligible && !ln.isDayFallback ? { start: ln.startTimeLabel, end: ln.endTimeLabel, hours: ln.activeMinutes / 60 } : null;
  // "Six short of a thousand.": only for a small, honest gap below a round thousand
  const gap = 1000 - hours;
  const gapR = Math.round(gap);
  const sixShort = hours < 1000 && gapR >= 1 && gapR <= 12 ? `${cap(WORDS[gapR])} short of a thousand.` : null;
  // "One more night would have done it.": only if the longest night really closes the gap
  const oneMoreNight = !!(sixShort && night && hours + night.hours >= 1000);
  // the self-playing quiz: two deliberately low guesses, derived from the real number (a bit, not a claim)
  const g1 = Math.max(100, Math.round((hours * 0.2) / 100) * 100), g2 = Math.max(g1 + 100, Math.round((hours * 0.6) / 100) * 100);
  return {
    year,
    yearStr: String(year),
    compactions: r.totals.compactions,
    sessions: r.totals.sessions,
    activeDays: r.capturedWindow.activeDays,
    hours, hoursR, hoursStr: fmtInt(hoursR), days, gapR, sixShort, night, oneMoreNight,
    guesses: [g1, g2],
    lines: {
      did: r.totals.compactions > 0 ? `Your agents did this ${fmtInt(r.totals.compactions)} times.` : null,
      sessions: `${fmtInt(r.totals.sessions)} sessions.`,
      days: `${fmtInt(r.capturedWindow.activeDays)} days.`,
      daysLine: `That’s ≈ ${days} days.`,
      night: night ? 'Your longest night.' : null,
      talk: night ? `We need to talk about ${night.end}.` : null,
    },
  };
}

export async function loadFacts(url) {
  const r = await (await fetch(url)).json();
  return factsFrom(r);
}
