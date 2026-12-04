import type { WrappedReport } from '../report/types.js';
import { estimate, groupBy } from './dataset.js';
import type { AnalysisData } from './dataset.js';
import { addDays, dailyActiveMinutes, formatClock, monday } from './time.js';

export function peakAndQuiet(d: AnalysisData) {
  const peak = [...d.codingMinutes].sort(([a, x], [b, y]) => y - x || a.localeCompare(b))[0];
  const byWeek = groupBy(d.humanPrompts, (p) => monday(d.codingDate(p.tsMs)));
  const quiet = [...byWeek].filter(([date]) => d.capturedWindow.startDate && d.capturedWindow.endDate &&
      date >= d.capturedWindow.startDate && addDays(date, 6) <= d.capturedWindow.endDate)
    .sort(([a, x], [b, y]) => x.length - y.length || a.localeCompare(b))[0];
  return {
    peak: peak ? { date: peak[0], minutes: peak[1] } : null,
    quiet: quiet ? { date: quiet[0], prompts: quiet[1].length } : null,
  };
}

export function buildHelicorder(
  d: AnalysisData, rhythm: WrappedReport['rhythm'], mainEventStart: number | null, evolution: WrappedReport['evolution'],
): WrappedReport['helicorder'] {
  const rows = new Map(d.days.map((date) => [date, Array<number>(48).fill(0)]));
  const minutes = dailyActiveMinutes(d.active.wallSpans, d.timezone);
  let peakBucket = 0;
  for (const e of d.events) {
    const { date, minuteOfDay } = d.local(e.tsMs);
    const row = rows.get(date);
    if (!row) continue;
    const index = Math.floor(minuteOfDay / 30);
    row[index]!++;
    peakBucket = Math.max(peakBucket, row[index]!);
  }
  const days = [...rows].map(([date, counts]) => ({
    date, buckets: counts.map((count) => peakBucket ? count / peakBucket : 0),
    activeMinutes: minutes.get(date) ?? 0, totalEvents: counts.reduce((a, b) => a + b, 0),
  }));
  const events: WrappedReport['helicorder']['events'] = [];
  const pin = (code: string, date: string | null, minuteOfDay: number, label: string) => {
    if (date && rows.has(date)) events.push({ code, date, minuteOfDay, label });
  };
  const { peak, quiet } = peakAndQuiet(d);
  const peakEvent = peak ? d.events.find((e) => d.codingDate(e.tsMs) === peak.date) : undefined;
  if (peakEvent) {
    const lead = d.local(peakEvent.tsMs);
    pin('E1', lead.date, lead.minuteOfDay, 'Peak coding day start');
  }
  if (mainEventStart !== null) {
    const mainStart = d.local(mainEventStart);
    pin('E2', mainStart.date, mainStart.minuteOfDay, 'Main event');
  }
  const compaction = d.compactions.find((c) => d.capability(c.sessionId, 'compactions') !== 'absent');
  if (compaction) {
    const local = d.local(compaction.tsMs);
    pin('E3', local.date, local.minuteOfDay, 'First recorded compaction');
  }
  const turning = evolution.turningPoint.weekStart ?? evolution.modelRiver.migration.weekStart;
  pin('E4', turning, 0, evolution.turningPoint.detected ? 'Turning-point week start' : 'Model migration week start');
  if (rhythm.longestNight.eligible && rhythm.longestNight.startTimeLabel) {
    const [hours, mins] = rhythm.longestNight.startTimeLabel.split(':').map(Number);
    pin('E5', rhythm.longestNight.dateRangeLabel?.slice(0, 10) ?? null, hours! * 60 + mins!, rhythm.longestNight.isDayFallback ? 'Longest day stretch' : 'Longest night stretch');
  }
  const busiest = days.reduce<typeof days[number] | undefined>((best, row) => !best || row.totalEvents > best.totalEvents ? row : best, undefined);
  const pinNames = events.map((e) => e.label.toLowerCase());
  const pinSummary = pinNames.length === 0 ? 'No notable event pins appear.'
    : pinNames.length === 1 ? `An event pin marks the ${pinNames[0]}.`
    : `Event pins mark the ${pinNames.slice(0, -1).join(', ')}, and ${pinNames.at(-1)}.`;
  const textEquivalent = busiest
    ? `The helicorder spans ${days.length} local calendar days. The densest row was ${busiest.date} with ${busiest.totalEvents.toLocaleString('en-US')} recorded markers, peaking in the half-hour starting at ${formatClock(30 * busiest.buckets.indexOf(Math.max(...busiest.buckets)))} local time. ${peak ? `The peak coding day logged ≈ ${estimate(peak.minutes)} active minutes. ` : ''}${quiet && d.capabilities.humanPromptTimestamps === 'present' ? `The quietest complete week with activity logged ${quiet.prompts.toLocaleString('en-US')} human prompts. ` : ''}${pinSummary}`
    : 'No recorder activity is available for the helicorder.';
  return { startDate: d.capturedWindow.startDate ?? `${d.year}-01-01`, days, events, textEquivalent };
}
