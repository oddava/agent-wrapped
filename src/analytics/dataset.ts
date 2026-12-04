import type { HarnessParseSummary, NormalizedDataset, NormalizedSession } from '../ingest/types.js';
import type { CapabilityMatrix, CapabilityStatus, HarnessId, WrappedReport } from '../report/types.js';
import { lintText } from '../report/copy-lint.js';
import { sanitizeShortLabel } from '../report/validators.js';
import { addDays, calendarWindow, codingDate, computeActiveTime, dailyActiveMinutes, datesBetween, dayDistance, localParts, monday } from './time.js';

export const HARNESS_NAMES: Record<HarnessId, string> = {
  'claude-code': 'Claude Code', 'codex-cli': 'Codex CLI', opencode: 'OpenCode', 'gemini-cli': 'Gemini CLI',
  'cursor-ide': 'Cursor', cline: 'Cline', 'roo-code': 'Roo Code', 'pi-agent': 'Pi Agent', aider: 'Aider',
};

export const ABSENT: CapabilityMatrix = {
  humanPromptTimestamps: 'absent', agentRequestTimestamps: 'absent', tokenBreakdown: 'absent', cacheTokens: 'absent',
  reasoningTokens: 'absent', modelIds: 'absent', toolNames: 'absent', toolErrors: 'absent',
  subagentSpawns: 'absent', compactions: 'absent', interrupts: 'absent',
};

export const NEVER_READ = ['Prompt text', 'Response text', 'Source code and diffs', 'Tool arguments and results', 'Commit messages', 'Credentials'];

export function safeLabel(raw: string | undefined, fallback: string, maxLen = 24): string {
  const label = sanitizeShortLabel(raw, fallback, maxLen);
  return /[!]|\b(?:level up|vibe coder|beast mode|10x|shipped|frustrated)\b/i.test(label) || lintText(label, '').length ? fallback : label;
}

export function groupBy<T, K>(items: readonly T[], key: (item: T) => K): Map<K, T[]> {
  const groups = new Map<K, T[]>();
  for (const item of items) {
    const id = key(item);
    const bucket = groups.get(id) ?? [];
    bucket.push(item);
    groups.set(id, bucket);
  }
  return groups;
}

export function lowerBound<T>(items: readonly T[], value: number, key: (item: T) => number): number {
  let lo = 0, hi = items.length;
  while (lo < hi) {
    const mid = (lo + hi) >>> 1;
    if (key(items[mid]!) < value) lo = mid + 1;
    else hi = mid;
  }
  return lo;
}

export function fnv1a(text: string, seed = 0x811c9dc5): number {
  for (let i = 0; i < text.length; i++) seed = Math.imul(seed ^ text.charCodeAt(i), 0x01000193);
  return seed >>> 0;
}

export function mulberry32(seed: number): () => number {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let x = Math.imul(seed ^ (seed >>> 15), seed | 1);
    x ^= x + Math.imul(x ^ (x >>> 7), x | 61);
    return ((x ^ (x >>> 14)) >>> 0) / 0x1_0000_0000;
  };
}

export const pct = (fraction: number) => `${fraction === 1 ? 100 : Math.min(99, Number((fraction * 100).toFixed(fraction < 0.01 ? 1 : 0)))}%`;

export function estimate(value: number): string {
  if (!Number.isFinite(value) || value === 0) return '0';
  const sign = value < 0 ? '-' : '';
  const abs = Math.abs(value);
  if (abs < 0.0001) return `${sign}<0.0001`;
  const rounded = Number(abs.toPrecision(2));
  if (rounded >= 1000) return `${sign}${Math.round(rounded).toLocaleString('en-US')}`;
  const decimals = Math.max(0, 1 - Math.floor(Math.log10(rounded)));
  const formatted = rounded.toFixed(decimals);
  return `${sign}${decimals > 0 ? formatted.replace(/(\.\d*?[1-9])0+$|\.0+$/, '$1') : formatted}`;
}

export function formatCompactTokens(value: number): string {
  if (!Number.isFinite(value) || value <= 0) return '0';
  if (value >= 1_000_000_000) return `${(value / 1_000_000_000).toFixed(1).replace(/\.0$/, '')}B`;
  if (value >= 1_000_000) return `${(value / 1_000_000).toFixed(1).replace(/\.0$/, '')}M`;
  if (value >= 1_000) return `${(value / 1_000).toFixed(1).replace(/\.0$/, '')}K`;
  return Math.round(value).toLocaleString('en-US');
}

export function formatDuration(minutes: number): string {
  if (!Number.isFinite(minutes) || minutes <= 0) return '0m';
  const total = Math.round(minutes);
  if (total < 60) return `${total}m`;
  const h = Math.floor(total / 60);
  const m = total % 60;
  return m ? `${h}h ${m}m` : `${h}h`;
}

const SHORT_MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export function formatShortDate(isoDate: string): string {
  const parts = isoDate.split('-');
  if (parts.length !== 3) return isoDate;
  const month = SHORT_MONTHS[Number(parts[1]) - 1];
  const day = Number(parts[2]);
  return month && Number.isFinite(day) ? `${month} ${day}` : isoDate;
}

export function formatUsd(usd: number): string {
  if (!Number.isFinite(usd) || usd <= 0) return '≈ $0.00';
  if (usd < 100) return `≈ $${usd.toFixed(2)}`;
  return `≈ $${estimate(usd)}`;
}
export const mean = (values: readonly number[]) => values.length ? values.reduce((a, b) => a + b, 0) / values.length : 0;
export function quantile(values: readonly number[], p: number): number {
  if (!values.length) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const i = (sorted.length - 1) * p;
  const lo = Math.floor(i);
  return sorted[lo]! + (sorted[Math.ceil(i)]! - sorted[lo]!) * (i - lo);
}
export const median = (values: readonly number[]) => quantile(values, 0.5);

const health = (s: HarnessParseSummary) => s.linesSeen > 0 ? s.linesSkipped / s.linesSeen : 0;

export function prepareDataset(dataset: NormalizedDataset, generatedAtMs?: number) {
  const { year, timezone } = dataset;
  const bounds = calendarWindow(year, timezone);
  const inWindow = (ts: number) => ts >= bounds.start && ts < bounds.end;
  const sessions = dataset.sessions.filter((s) => s.startTsMs < bounds.end && s.endTsMs >= bounds.start)
    .map((s) => ({ ...s, startTsMs: Math.max(s.startTsMs, bounds.start), endTsMs: Math.min(s.endTsMs, bounds.end - 1) }))
    .sort((a, b) => a.startTsMs - b.startTsMs || a.sessionId.localeCompare(b.sessionId));
  const sessionMap = new Map(sessions.map((s) => [s.sessionId, s]));
  const rootIds = new Map<string, string>();
  const rootId = (sessionId: string) => {
    const visited = new Set<string>();
    let id = sessionId;
    while (!visited.has(id)) {
      const cached = rootIds.get(id);
      if (cached !== undefined) { id = cached; break; }
      visited.add(id);
      const parent = sessionMap.get(id)?.parentSessionId;
      if (!parent || !sessionMap.has(parent)) break;
      id = parent;
    }
    for (const child of visited) rootIds.set(child, id);
    return id;
  };
  const clip = <T extends { tsMs: number; sessionId: string; harness: HarnessId }>(items: readonly T[]) =>
    items.filter((e) => inWindow(e.tsMs) && sessionMap.has(e.sessionId)).sort((a, b) => a.tsMs - b.tsMs || a.sessionId.localeCompare(b.sessionId));
  const uniqueRequests = new Map<string, NormalizedDataset['agentRequests'][number]>();
  for (const request of dataset.agentRequests) {
    if (!request.dedupeKey) continue;
    const id = `${request.harness}:${request.dedupeKey}`;
    const prior = uniqueRequests.get(id);
    const rank = (r: typeof request) => r.output + r.inputUncached + r.cacheRead + r.cacheWrite5m + r.cacheWrite1h;
    if (!prior || rank(request) > rank(prior) ||
      (rank(request) === rank(prior) && (request.tsMs < prior.tsMs ||
        (request.tsMs === prior.tsMs && request.sessionId < prior.sessionId)))) uniqueRequests.set(id, request);
  }
  const agentRequests = clip([...uniqueRequests.values(), ...dataset.agentRequests.filter((r) => !r.dedupeKey)]);
  const humanPrompts = clip(dataset.humanPrompts).filter((p) => !sessionMap.get(p.sessionId)?.isSubagent);
  const toolCalls = clip(dataset.toolCalls);
  const compactions = clip(dataset.compactions);
  const interrupts = clip(dataset.interrupts);
  const activity = [...humanPrompts, ...agentRequests, ...toolCalls];
  const timed = new Set(activity.map((e) => e.sessionId));
  const sessionStarts = sessions.map((s) => ({ tsMs: s.startTsMs, sessionId: s.sessionId, harness: s.harness }));
  const active = computeActiveTime([...activity, ...sessionStarts.filter((s) => !timed.has(s.sessionId))], bounds);
  const localCache = new Map<number, ReturnType<typeof localParts>>();
  const local = (ts: number) => {
    const cached = localCache.get(ts);
    if (cached) return cached;
    const value = localParts(ts, timezone);
    if (localCache.size >= 65_536) localCache.clear();
    localCache.set(ts, value);
    return value;
  };
  const sourceMap = new Map(dataset.summaries.map((s) => [s.candidateId, [s]]));
  const summariesByHarness = groupBy(dataset.summaries, (s) => s.harness);
  const sources = (session: NormalizedSession) => sourceMap.get(session.sourceCandidateId) ?? summariesByHarness.get(session.harness) ?? [];
  const inferred = new Map<string, CapabilityMatrix>();
  if (dataset.summaries.length === 0 || sessions.some((s) => sources(s).length === 0)) {
    const infer = (events: readonly { sessionId: string }[], key: keyof CapabilityMatrix) => {
      for (const e of events) {
        const value = inferred.get(e.sessionId) ?? { ...ABSENT };
        value[key] = 'present';
        inferred.set(e.sessionId, value);
      }
    };
    infer(humanPrompts, 'humanPromptTimestamps');
    infer(agentRequests, 'agentRequestTimestamps');
    infer(agentRequests.filter((r) => r.modelId && r.modelId !== 'unknown'), 'modelIds');
    infer(agentRequests.filter((r) => r.inputUncached + r.output + r.cacheRead + r.cacheWrite5m + r.cacheWrite1h > 0), 'tokenBreakdown');
    infer(agentRequests.filter((r) => r.cacheRead + r.cacheWrite5m + r.cacheWrite1h > 0), 'cacheTokens');
    infer(agentRequests.filter((r) => r.reasoning > 0), 'reasoningTokens');
    infer(toolCalls, 'toolNames');
    infer(toolCalls.filter((t) => t.isError !== null), 'toolErrors');
    infer([...toolCalls.filter((t) => t.isSubagentSpawn), ...sessions.filter((s) => s.isSubagent)], 'subagentSpawns');
    infer(compactions, 'compactions');
    infer(interrupts, 'interrupts');
  }
  const capabilityCache = new Map<string, CapabilityStatus>();
  const trendCache = new Map<string, boolean>();
  const capability = (id: string, key: keyof CapabilityMatrix): CapabilityStatus => {
    const session = sessionMap.get(id);
    const summaries = session ? sources(session) : [];
    if (!summaries.length) return inferred.get(id)?.[key] ?? 'absent';
    const cacheKey = `${session!.sourceCandidateId || session!.harness}\0${key}`;
    const cached = capabilityCache.get(cacheKey);
    if (cached !== undefined) return cached;
    const flags = summaries.map((s) => s.capabilities[key] === 'present' && health(s) > 0.05 ? 'partial' : s.capabilities[key]);
    const status: CapabilityStatus = flags.every((f) => f === 'present') ? 'present'
      : flags.every((f) => f === 'absent') ? 'absent' : 'partial';
    capabilityCache.set(cacheKey, status);
    return status;
  };
  const trendCovered = (id: string, key: keyof CapabilityMatrix): boolean => {
    const session = sessionMap.get(id);
    if (!session) return false;
    const summaries = sources(session);
    if (!summaries.length) return (inferred.get(id)?.[key] ?? 'absent') !== 'absent';
    const cacheKey = `${session.sourceCandidateId || session.harness}\0${key}`;
    const cached = trendCache.get(cacheKey);
    if (cached !== undefined) return cached;
    const covered = summaries.every((s) => s.capabilities[key] !== 'absent' && health(s) <= 0.25);
    trendCache.set(cacheKey, covered);
    return covered;
  };
  const coverage = (key: keyof CapabilityMatrix) => {
    if (!sessions.length) return { full: 0, usable: 0 };
    const states = sessions.map((s) => capability(s.sessionId, key));
    return { full: states.filter((s) => s === 'present').length / sessions.length, usable: states.filter((s) => s !== 'absent').length / sessions.length };
  };
  const capabilities = { ...ABSENT };
  for (const key of Object.keys(capabilities) as Array<keyof CapabilityMatrix>) {
    const { full, usable } = coverage(key);
    capabilities[key] = full >= 0.9 ? 'present' : usable >= 0.1 ? 'partial' : 'absent';
  }
  const events = [...sessionStarts, ...activity, ...compactions, ...interrupts].sort((a, b) => a.tsMs - b.tsMs);
  const eventsByHarness = groupBy(events, (e) => e.harness);
  const sessionsByHarness = groupBy(sessions.filter((s) => !s.isSubagent), (s) => s.harness);
  const stamps = [...events, ...sessions.map((s) => ({ tsMs: s.endTsMs, harness: s.harness }))];
  const runDate = generatedAtMs === undefined ? null : local(generatedAtMs).date;
  const perHarness: WrappedReport['capturedWindow']['perHarness'] = [...groupBy(stamps, (e) => e.harness)]
    .sort(([a], [b]) => a.localeCompare(b)).map(([harness, items]) => {
      const dates = [...new Set(items.map((e) => local(e.tsMs).date))].sort();
      const startDate = dates[0]!, endDate = dates.at(-1)!;
      const observed = eventsByHarness.get(harness) ?? [];
      const activeDays = new Set(observed.map((e) => local(e.tsMs).date)).size;
      const reported = (summariesByHarness.get(harness) ?? []).some((s) => s.likelyRetentionTruncated);
      const age = runDate ? dayDistance(startDate, runDate) : Infinity;
      const defaultRetention = harness === 'claude-code' && Math.abs(age - 30) <= 3;
      const weeks = datesBetween(startDate, addDays(endDate, -6), 7);
      const weekActivity = weeks.map(() => 0);
      for (const e of observed) {
        const index = Math.floor(dayDistance(startDate, local(e.tsMs).date) / 7);
        if (index < weeks.length) weekActivity[index]!++;
      }
      const cliff = age <= 45 && age >= 0 && weeks.length >= 4 && activeDays >= 14
        && median(weekActivity) > 0 && weekActivity[0]! >= median(weekActivity) / 2;
      const likelyTruncated = reported || defaultRetention || cliff;
      return {
        harness, displayName: HARNESS_NAMES[harness], startDate, endDate, activeDays,
        sessions: sessionsByHarness.get(harness)?.length ?? 0, likelyTruncated,
        ...(likelyTruncated ? { retentionNote: defaultRetention || (reported && harness === 'claude-code' && age > 0 && age <= 45)
          ? 'This window starts near the default 30-day Claude Code transcript-retention limit.'
          : 'Earlier records may have been removed by local retention settings.' } : {}),
      };
    });
  const dates = [...new Set(stamps.map((e) => local(e.tsMs).date))].sort();
  const startDate = dates[0] ?? null, endDate = dates.at(-1) ?? null;
  const days = startDate && endDate ? datesBetween(startDate, endDate) : [];
  const isFullYear = startDate === `${year}-01-01` && endDate === `${year}-12-31` && !perHarness.some((h) => h.likelyTruncated);
  const truncated = perHarness.filter((h) => h.likelyTruncated).map((h) => h.displayName);
  const degraded = dataset.summaries.some((s) => health(s) > 0.05);
  const capturedWindow: WrappedReport['capturedWindow'] = {
    startDate, endDate, daysSpanned: days.length, activeDays: new Set(events.map((e) => local(e.tsMs).date)).size, isFullYear,
    titleLabel: startDate ? (isFullYear ? `1 JAN – 31 DEC ${year}` : `Captured Window · ${startDate} – ${endDate}`) : 'No recorder recovered',
    disclosure: startDate ? [
      'Counts describe the records recovered for this window.',
      truncated.length ? `Local retention may have shortened the records from ${truncated.join(', ')}.` : '',
      degraded ? 'Some recorder lines were skipped. The data receipt shows the affected sources.' : '',
    ].filter(Boolean).join(' ') : 'The absence of data is also data. Check local retention or point --input at a recorder directory.',
    perHarness,
  };
  const parentSessions = sessions.filter((s) => !s.isSubagent);
  const codingMinutes = dailyActiveMinutes(active.wallSpans, timezone, 240);
  const firstWeek = startDate ? monday(startDate) : null;
  const weeks = firstWeek && endDate ? datesBetween(firstWeek, monday(endDate), 7) : [];
  const weekIndexByDate = new Map<string, number>();
  const weekIndex = (ts: number) => {
    if (firstWeek === null) return 0;
    const date = local(ts).date;
    let idx = weekIndexByDate.get(date);
    if (idx === undefined) {
      idx = dayDistance(firstWeek, monday(date)) / 7;
      weekIndexByDate.set(date, idx);
    }
    return idx;
  };
  let seed = fnv1a(`${year}|${timezone}|${parentSessions.length}|${humanPrompts.length}|${agentRequests.length}|${toolCalls.length}`);
  for (const s of parentSessions) seed = fnv1a(`${s.startTsMs}:${s.endTsMs}:${s.harness}`, seed);
  for (const r of agentRequests) seed = fnv1a(`${r.tsMs}:${r.output}`, seed);
  for (const c of compactions) seed = fnv1a(`${c.tsMs}`, seed);
  for (const i of interrupts) seed = fnv1a(`${i.tsMs}`, seed);
  return {
    dataset, year, timezone, bounds, sessions, parentSessions, sessionMap, rootId, humanPrompts, agentRequests, toolCalls,
    compactions, interrupts, active, events, local, capability, coverage, capabilities, trendCovered, capturedWindow,
    days, codingMinutes, codingDate: (ts: number) => codingDate(local(ts)), weeks, weekIndex, seed,
  };
}

export type AnalysisData = ReturnType<typeof prepareDataset>;
