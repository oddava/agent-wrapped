import type { WrappedReport } from '../report/types.js';
import { estimate, groupBy, median } from './dataset.js';
import type { AnalysisData } from './dataset.js';
import { contextFill } from './models.js';
import { TOOL_LABELS } from './insights.js';
import { addDays, MINUTE_MS, monday, spanMinutes, unionSpans } from './time.js';

export const CONTENT_CVR_PUNCHLINE = "What happened? We genuinely don't know. We only counted.";
export const CVR_PUNCHLINE = "What happened? We genuinely don't know. We didn't look.";
// I2: content consent was given but the content pass failed. It did read prose, so "We didn't look" would be false,
// and "We only counted" would point at chapters that are not there. The existing line, without its last sentence.
export const ATTEMPTED_CVR_PUNCHLINE = "What happened? We genuinely don't know.";

export function buildFdr(d: AnalysisData, evolution: WrappedReport['evolution']): WrappedReport['fdrChannels'] {
  const bySession = d.weeks.map(() => new Set<string>());
  for (const e of d.events) bySession[d.weekIndex(e.tsMs)]?.add(e.sessionId);
  const sessionsByHarness = groupBy(d.sessions, (s) => s.harness);
  const harnessHasCoverage = (key: 'toolNames' | 'tokenBreakdown') => new Set(
    d.capturedWindow.perHarness
      .filter((h) => {
        const list = sessionsByHarness.get(h.harness) ?? [];
        return list.length > 0 && list.every((s) => d.trendCovered(s.sessionId, key));
      })
      .map((h) => h.harness),
  );
  const toolHarnesses = harnessHasCoverage('toolNames');
  const tokenHarnesses = harnessHasCoverage('tokenBreakdown');
  const globalToolCoverage = d.sessions.length > 0 && d.sessions.every((s) => d.trendCovered(s.sessionId, 'toolNames'));
  const globalTokenCoverage = d.sessions.length > 0 && d.sessions.every((s) => d.trendCovered(s.sessionId, 'tokenBreakdown'));
  const quietWeekCoverage = (weekStart: string, coveredSet: Set<string>, globalFallback: boolean) => {
    const weekEnd = addDays(weekStart, 6);
    const active = d.capturedWindow.perHarness.filter(
      (h) => h.startDate !== null && h.endDate !== null && h.startDate <= weekEnd && h.endDate >= weekStart,
    );
    return active.length > 0 ? active.every((h) => coveredSet.has(h.harness)) : globalFallback;
  };
  const weeks = d.weeks.map((weekStart, i) => {
    const covered = bySession[i]!;
    return {
      weekStart, sessions: 0, tokensWritten: 0, toolCalls: 0, interrupts: 0,
      peakContextFillPct: null as number | null, compactions: 0,
      hasToolCoverage: covered.size > 0
        ? [...covered].every((id) => d.trendCovered(id, 'toolNames'))
        : quietWeekCoverage(weekStart, toolHarnesses, globalToolCoverage),
      hasTokenCoverage: covered.size > 0
        ? [...covered].every((id) => d.trendCovered(id, 'tokenBreakdown'))
        : quietWeekCoverage(weekStart, tokenHarnesses, globalTokenCoverage),
    };
  });
  for (const s of d.parentSessions) {
    const w = weeks[d.weekIndex(s.startTsMs)];
    if (w) w.sessions++;
  }
  for (const r of d.agentRequests) {
    const w = weeks[d.weekIndex(r.tsMs)];
    if (!w || !d.trendCovered(r.sessionId, 'tokenBreakdown')) continue;
    w.tokensWritten += r.output;
    const fill = contextFill(r);
    if (fill !== null) w.peakContextFillPct = Math.max(w.peakContextFillPct ?? 0, fill);
  }
  for (const call of d.toolCalls) {
    const w = weeks[d.weekIndex(call.tsMs)];
    if (w && d.trendCovered(call.sessionId, 'toolNames')) w.toolCalls++;
  }
  for (const event of d.compactions) {
    const w = weeks[d.weekIndex(event.tsMs)];
    if (w && d.trendCovered(event.sessionId, 'compactions')) w.compactions++;
  }
  for (const event of d.interrupts) {
    const w = weeks[d.weekIndex(event.tsMs)];
    if (w && d.trendCovered(event.sessionId, 'interrupts')) w.interrupts++;
  }
  const annotations: WrappedReport['fdrChannels']['annotations'] = [];
  const add = (code: string, weekStart: string | null, label: string) => {
    if (weekStart) annotations.push({ code, weekStart, label });
  };
  add('TURN', evolution.turningPoint.weekStart, 'Turning point');
  add('MODEL', evolution.modelRiver.migration.weekStart, 'Model migration');
  add('HARNESS', evolution.harnessPolyglot.defectionWeek, 'Harness switch');
  const first = d.compactions.find((c) => d.trendCovered(c.sessionId, 'compactions'));
  add('CTX', first ? monday(d.local(first.tsMs).date) : null, 'First recorded compaction');
  return { weeks, annotations: annotations.sort((a, b) => a.weekStart.localeCompare(b.weekStart) || a.code.localeCompare(b.code)) };
}

type MainEvent = WrappedReport['mainEvent'];
type Event = {
  ts: number;
  kind: 'prompt' | 'request' | 'tool' | 'compaction' | 'spawn' | 'interrupt';
  family?: MainEvent['ekgBuckets'][number]['dominantFamily'];
};

function met(milliseconds: number): string {
  const seconds = Math.max(0, Math.floor(milliseconds / 1000));
  return [Math.floor(seconds / 3600), Math.floor(seconds / 60) % 60, seconds % 60].map((n) => String(n).padStart(2, '0')).join(':');
}

export function buildMainEvent(d: AnalysisData, content: boolean | 'attempted' = false): MainEvent & { startTsMs: number | null; sessionId: string | null } {
  const punchline = content === 'attempted' ? ATTEMPTED_CVR_PUNCHLINE : content ? CONTENT_CVR_PUNCHLINE : CVR_PUNCHLINE;
  const empty: ReturnType<typeof buildMainEvent> = {
    sessionId: null,
    startTsMs: null,
    eligible: false, metricType: 'longest', dateLabel: '', activeMinutes: 0, toolCalls: 0,
    agentRequests: 0, compactions: 0, subagents: 0, ekgBuckets: [], cvrTranscript: [], punchline, runnerUps: [],
  };
  if (!d.parentSessions.length) return empty;
  const byRoot = <T extends { sessionId: string }>(events: readonly T[]) => groupBy(events, (e) => d.rootId(e.sessionId));
  const requestsByRoot = byRoot(d.agentRequests);
  const toolsByRoot = byRoot(d.toolCalls.filter((e) => d.capability(e.sessionId, 'toolNames') !== 'absent'));
  const promptsByRoot = byRoot(d.humanPrompts);
  const compactionsByRoot = byRoot(d.compactions.filter((e) => d.capability(e.sessionId, 'compactions') !== 'absent'));
  const interruptsByRoot = byRoot(d.interrupts.filter((e) => d.capability(e.sessionId, 'interrupts') !== 'absent'));
  const childrenByRoot = byRoot(d.sessions.filter((s) => s.isSubagent));
  const rows = d.parentSessions.map((session) => {
    const id = session.sessionId;
    const requests = requestsByRoot.get(id) ?? [];
    const tools = toolsByRoot.get(id) ?? [];
    const children = childrenByRoot.get(id) ?? [];
    const spans = unionSpans([session, ...children].flatMap((s) => d.active.perSession.get(s.sessionId) ?? []));
    const input = requests.reduce((n, r) => d.capability(r.sessionId, 'tokenBreakdown') !== 'absent'
      ? n + r.inputUncached + r.cacheRead + r.cacheWrite5m + r.cacheWrite1h : n, 0);
    return { session, requests, tools, children, input, minutes: spanMinutes(spans) };
  });
  const useTools = d.capabilities.toolNames === 'present' && d.toolCalls.length > 0;
  const candidates: Array<{ type: MainEvent['metricType']; value: (row: typeof rows[number]) => number; label: string }> = [
    { type: 'longest', value: (r) => r.minutes, label: 'Longest recorded session' },
    { type: 'busiest', value: (r) => useTools ? r.tools.length : r.requests.length, label: 'Busiest recorded session' },
  ];
  if (d.capabilities.tokenBreakdown === 'present') candidates.push({ type: 'heaviest', value: (r) => r.input, label: 'Most recorded input' });
  const ranked = candidates.map((c) => {
    const peak = rows.reduce((a, b) => c.value(b) > c.value(a) ? b : a);
    const value = c.value(peak);
    const middle = median(rows.map(c.value));
    return { ...c, peak, value, extremity: value > 0 && middle > 0 ? value / middle : 0 };
  }).filter((c) => c.value > 0);
  if (!ranked.length) return empty;
  if (rows.length > 10 && d.capturedWindow.activeDays > 5) ranked.sort((a, b) => b.extremity - a.extremity);
  const [primary, ...others] = ranked;
  const { session, tools, children, requests, minutes } = primary!.peak;
  const start = session.startTsMs;
  const compactions = compactionsByRoot.get(session.sessionId) ?? [];
  const interrupts = interruptsByRoot.get(session.sessionId) ?? [];
  const spawnTools = tools.filter((t) => t.isSubagentSpawn);
  const spawnTimestamps = children.length > spawnTools.length ? children.map((s) => s.startTsMs) : spawnTools.map((t) => t.tsMs);
  const events: Event[] = [
    ...(promptsByRoot.get(session.sessionId) ?? []).map((p): Event => ({ ts: p.tsMs, kind: 'prompt' })),
    ...requests.map((r): Event => ({ ts: r.tsMs, kind: 'request' })),
    ...tools.map((t): Event => ({ ts: t.tsMs, kind: 'tool', family: t.toolFamily })),
    ...compactions.map((c): Event => ({ ts: c.tsMs, kind: 'compaction' })),
    ...interrupts.map((c): Event => ({ ts: c.tsMs, kind: 'interrupt' })),
    ...spawnTimestamps.map((ts): Event => ({ ts, kind: 'spawn' })),
  ].filter((e) => e.ts >= start).sort((a, b) => a.ts - b.ts);
  const buckets = [...groupBy(events, (e) => Math.floor((e.ts - start) / MINUTE_MS))];
  const high = buckets.reduce((max, [, batch]) => Math.max(max, batch.length), 1);
  const ekgBuckets = buckets.map(([minuteOffset, batch]) => ({
    minuteOffset, intensity: batch.length / high,
    dominantFamily: [...groupBy(batch.filter((e) => e.family), (e) => e.family!)].sort(([a, x], [b, y]) => y.length - x.length || a.localeCompare(b))[0]?.[0] ?? 'request' as const,
    hasCompaction: batch.some((e) => e.kind === 'compaction'),
    subagentDelta: batch.filter((e) => e.kind === 'spawn').length,
  }));
  const labels: Record<Event['kind'], [MainEvent['cvrTranscript'][number]['speaker'], string]> = {
    prompt: ['CREW', 'Human prompt recorded.'], request: ['AGENT', 'Model request recorded.'],
    tool: ['AGENT', 'Tool call recorded.'], compaction: ['SYS', 'Context compaction recorded.'],
    spawn: ['SYS', 'Subagent launch recorded.'], interrupt: ['CREW', 'Interrupt marker recorded.'],
  };
  let degradation = 0;
  const transcript = events.map((e, index) => {
    if (e.kind === 'compaction') degradation = Math.min(3, degradation + 1);
    if (index % Math.max(1, Math.ceil(events.length / 25)) !== 0 && e.kind !== 'compaction' && index !== events.length - 1) return null;
    const [speaker, label] = labels[e.kind];
    return { met: met(e.ts - start), speaker, entry: e.family && e.family !== 'request' ? `${TOOL_LABELS[e.family]} call recorded.` : label,
      degradationLevel: degradation as 0 | 1 | 2 | 3 };
  }).filter((e) => e !== null);
  const finalTs = Math.max(session.endTsMs, events.at(-1)?.ts ?? start);
  return {
    startTsMs: start, sessionId: session.sessionId, eligible: true, metricType: primary!.type, dateLabel: d.local(start).date, activeMinutes: minutes,
    toolCalls: tools.length, agentRequests: requests.length, compactions: compactions.length, subagents: spawnTimestamps.length,
    ekgBuckets,
    cvrTranscript: [
      { met: '00:00:00', speaker: 'SYS', entry: 'Session clock starts. Metadata excerpt follows.', degradationLevel: 0 },
      ...transcript,
      { met: met(finalTs - start), speaker: 'NOTE', entry: punchline, degradationLevel: degradation as 0 | 1 | 2 | 3 },
    ],
    punchline,
    runnerUps: others.map(({ type, label, value }) => ({ label, value: type === 'longest' ? `≈ ${estimate(value)} min` : `${value.toLocaleString('en-US')}` })),
  };
}
