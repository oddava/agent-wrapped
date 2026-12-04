import type { NormalizedDataset } from '../ingest/types.js';
import type { ContentChapter, DensityTier, DemoProfileId, ReportFormat, WrappedReport } from '../report/types.js';
import { classifyOperator } from './archetypes.js';
import { estimate, formatCompactTokens, formatDuration, formatShortDate, formatUsd, HARNESS_NAMES, NEVER_READ, pct, prepareDataset, safeLabel } from './dataset.js';
import { buildFdr, buildMainEvent } from './fdr.js';
import { buildHelicorder, peakAndQuiet } from './helicorder.js';
import { buildCraft, buildDelegation, buildEvolution, buildRhythm, buildScale, buildWinks } from './insights.js';
import { modelKey } from './models.js';
import { PRICING_CATALOG_DATE } from './pricing.js';
import { recorderIdentity, writeDetermination } from './probable-cause.js';
import type { ContentAnalyzer } from './content/analyzer.js';
import { buildContentChapter } from './content/analyzer.js';
import type { Span } from './time.js';
import { ACTIVE_GAP_MINUTES } from './time.js';

export interface BuildWrappedReportOptions {
  content?: ContentAnalyzer | ContentChapter;
  /** Content consent was given but the content pass failed: the main-event line must not say "We didn't look". */
  contentAttempted?: boolean;
  generatedAtIso?: string;
  generatorVersion?: string;
  investigatorInitials?: string;
  investigatorLabel?: string;
  isDemo?: boolean;
  demoProfileId?: DemoProfileId;
  cancelled?: boolean;
}

const FORMATS: Record<DensityTier, ReportFormat> = {
  zero: 'empty', micro: 'preliminary', small: 'factual', medium: 'factual',
  large: 'final-with-appendices', massive: 'final-with-appendices',
};

function density(count: number, days: number): DensityTier {
  if (!count) return 'zero';
  if (count <= 10 || days <= 5) return 'micro';
  if (count <= 60) return 'small';
  if (count <= 400) return 'medium';
  return count < 1500 ? 'large' : 'massive';
}

const METHODS: WrappedReport['receipt']['methods'] = [
  { metric: 'Captured window', epistemic: 'observed', formula: 'Local calendar dates from recovered events and clipped session bounds inside January 1 through the instant before the following January 1. No annualization.' },
  { metric: 'Active time and parallelism', epistemic: 'estimated', formula: 'Merge per-session human prompts, model requests, and tool calls at gaps of at most 10 minutes, with one minute for isolated events. A session start is used when event timestamps are missing. The union is wall time. Summed session spans divided by the union gives parallelism. Sensitivity repeats the method at 5 and 15 minutes.' },
  { metric: 'Solar Noon', epistemic: 'observed', formula: 'Circular mean and resultant length in the selected IANA zone. Evenly spaced samples cap each 04:00-based coding day at 30 timestamps. A human chronotype requires 40 prompts on at least five days. An agent clock can stand in when the human clock is unavailable.' },
  { metric: 'Witching Hour', epistemic: 'observed', formula: 'Observed cell divided by the expected count from weekday and hour marginals. Use the highest lift above the cell minimum or the raw maximum when no cell qualifies.' },
  { metric: 'Night, streak, and exhale', epistemic: 'estimated', formula: 'Night spans overlap local 22:00–05:00 and include at least three prompts. Streak and exhale use 04:00-based coding days with at least one human prompt and five active minutes.' },
  { metric: 'Weekday and weekend', epistemic: 'observed', formula: 'Two-sided Mann–Whitney U with normal approximation, tie and continuity correction on active-day minutes. Effect is the ratio of means. Requires p < 0.05 and a ratio of at least 1.4 or at most 0.7.' },
  { metric: 'Tool shape and leash', epistemic: 'observed', formula: 'Investigation calls divided by modify calls. Recovery checks the next three calls in the session for a measured success of the same family. Leash counts actions until the next prompt or end of the session tree, with the 90th quantile interpolated.' },
  { metric: 'Compaction and delegation', epistemic: 'estimated', formula: 'Survival requires at least five later requests in the same session. Context fill divides measured input by the published model window. A sweep of half-open child active spans gives peak concurrency. Unattended activity is the wall-clock union at least 30 minutes after the most recent prompt in its session tree.' },
  { metric: 'Turning point and migration', epistemic: 'observed', formula: 'Search each split with four complete weeks on either side using absolute log ratio of means. Repeat the full search on 1,000 deterministic shuffles. A turning point needs p < 0.05 and a ratio of at least 1.5 or at most 0.67. Migration requires the new family to hold at least half for four consecutive weeks.' },
  { metric: 'Harness loyalty', epistemic: 'observed', formula: 'One minus Shannon entropy normalized by the log of the number of harnesses with measured human prompts.' },
  { metric: 'Written scale', epistemic: 'estimated', formula: 'Only output tokens enter the text comparison. Reading and typing assume 0.75 English words per token, 40 typing words per minute, 238 silent reading words per minute, 2,000 working hours per year and 160 per month.' },
  { metric: 'API list-price equivalent', epistemic: 'estimated', formula: 'Apply dated Standard text rates to disjoint request token buckets in integer thousandths of a micro-dollar. Unresolved provider routes, models, rates or cache durations are excluded. Counterfactual prices the same priced input as uncached and holds output fixed. Report coverage is measured in requests.' },
  { metric: 'Classification', epistemic: 'interpretation', formula: 'Ten versioned formulas use editorial calibration anchors and capability gates. A score of at least 0.50 qualifies. A fixed order resolves scores within 0.03 of the maximum.' },
  { metric: 'Flight recorder traces', epistemic: 'observed', formula: 'Helicorder amplitude divides each local half-hour count by the largest bucket. FDR points aggregate metadata by local Monday week. CVR entries use fixed labels and elapsed time only.' },
];

export function buildWrappedReport(dataset: NormalizedDataset, options: BuildWrappedReportOptions = {}): WrappedReport {
  const generatedAtIso = new Date(options.generatedAtIso ?? Date.now()).toISOString();
  const d = prepareDataset(dataset, Date.parse(generatedAtIso));
  const densityTier = density(d.parentSessions.length, d.capturedWindow.activeDays);
  const format = FORMATS[densityTier];
  let night: Span | null = null;
  const rhythm = buildRhythm(d, options.content ? span => { night = span; } : undefined);
  const craft = buildCraft(d);
  const delegation = buildDelegation(d, rhythm.solarNoon.chronotype === 'Nocturnal');
  const evolution = buildEvolution(d);
  const { scale, tokens } = buildScale(d);
  const { startTsMs: mainEventStart, sessionId: mainSession, ...mainEvent } =
    buildMainEvent(d, options.content ? true : options.contentAttempted ? 'attempted' : false);
  const peakMinute = rhythm.solarNoon.clockSource === 'human' ? rhythm.solarNoon.peakMinuteOfDay : null;
  const rhythmHour = peakMinute === null ? null : Math.floor(peakMinute / 60);
  const content = options.content && ('finish' in options.content ?
    buildContentChapter(options.content, { data: d, night, mainSession, rhythmHour }) : options.content);
  const helicorder = buildHelicorder(d, rhythm, mainEventStart, evolution);
  const archetype = classifyOperator(d, densityTier, rhythm, craft, delegation, evolution);
  const {
    wallClockActiveMinutes, wallClockSensitivity5m, wallClockSensitivity15m, agentActiveMinutes, parallelismFactor,
  } = d.active;
  const totals: WrappedReport['totals'] = {
    sessions: d.parentSessions.length, subagentSessions: d.sessions.length - d.parentSessions.length,
    humanPrompts: d.humanPrompts.length, agentRequests: d.agentRequests.length, toolCalls: d.toolCalls.length,
    compactions: d.compactions.length, interrupts: d.interrupts.length,
    distinctProjects: new Set(d.parentSessions.map((s) => s.projectHmac).filter(Boolean)).size,
    harnessesUsed: d.capturedWindow.perHarness.length,
    modelsUsed: new Set(d.agentRequests.filter((r) => d.capability(r.sessionId, 'modelIds') !== 'absent')
      .map((r) => modelKey(r.modelId)).filter((id) => id && id !== 'unknown')).size,
    wallClockActiveMinutes, wallClockSensitivity5m, wallClockSensitivity15m, agentActiveMinutes, parallelismFactor, tokens,
  };
  const findings: WrappedReport['findings'] = [];
  const finding = (epistemic: WrappedReport['findings'][number]['epistemic'], statement: string, datum: string, methodNote?: string) => {
    if (findings.length < 6) findings.push({
      id: `F-${findings.length + 1}`, epistemic, statement, datum, ...(methodNote ? { methodNote } : {}),
    });
  };
  const shareableStats: WrappedReport['shareableStats'] = [];
  const share = (
    id: string, label: string, value: string | number, epistemic: WrappedReport['shareableStats'][number]['epistemic'],
    defaultSelected = false, sensitiveByDefault = false,
  ) => shareableStats.push({ id, label, value: String(value), epistemic, defaultSelected, sensitiveByDefault });
  if (totals.sessions) {
    const formatted = totals.sessions.toLocaleString('en-US');
    finding('observed', `${formatted} sessions on the tape.`, formatted);
    share('sessions', 'Recorded sessions', formatted, 'observed', true);
  }
  if (rhythm.solarNoon.peakTimeFormatted && rhythm.solarNoon.clockSource === 'human') {
    finding('observed', rhythm.solarNoon.copy, rhythm.solarNoon.peakTimeFormatted);
    share('solar-noon', 'Human prompt clock', rhythm.solarNoon.peakTimeFormatted, 'observed', false, true);
  }
  if (delegation.orchestra.eligible) {
    const formatted = delegation.orchestra.totalSpawns.toLocaleString('en-US');
    finding('observed', delegation.orchestra.copy, formatted);
    share('launches', 'Subagent launches', formatted, 'observed', true);
  }
  if (evolution.turningPoint.detected) {
    finding('observed', evolution.turningPoint.copy, evolution.turningPoint.weekStart!);
  }
  if (scale.cacheMastery.eligible) {
    const hit = pct(scale.cacheMastery.hitRate);
    finding('observed', `${hit} of what your agents read was already cached.`, hit);
    share('cache-share', 'Cache reads', hit, 'observed');
  }
  if (tokens?.written && d.capabilities.tokenBreakdown === 'present') {
    const compact = formatCompactTokens(tokens.written);
    finding('observed', `Your agents wrote ${compact} tokens.`, compact);
    share('written', 'Written tokens', compact, 'observed', true);
  }
  if (totals.wallClockActiveMinutes > 0 && format !== 'empty') {
    share('active-time', 'Wall-clock active time', `≈ ${estimate(totals.wallClockActiveMinutes / 60)} h`, 'estimated', true);
  }
  if (delegation.parallelism.eligible) share('parallelism', 'Parallelism factor', `≈ ${estimate(delegation.parallelism.factor)}×`, 'estimated');
  if (scale.apiEquivalent.eligible) {
    share('api-equivalent', 'API list-price equivalent', formatUsd(scale.apiEquivalent.actualEquivalentUsd), 'estimated', false, true);
  }
  if (rhythm.streaks.longestStreakRange) share('streak', 'Longest coding streak', `${rhythm.streaks.longestStreakDays} days`, 'observed');
  const { peak, quiet } = peakAndQuiet(d);
  if (peak && d.capturedWindow.activeDays >= 5) {
    const dur = formatDuration(peak.minutes);
    const dayLabel = formatShortDate(peak.date);
    finding('estimated', `Biggest coding day: ≈ ${dur} on ${dayLabel}.`, `≈ ${dur} (${dayLabel})`);
  }
  if (quiet && d.capabilities.humanPromptTimestamps === 'present') {
    const weekLabel = formatShortDate(quiet.date);
    const countLabel = quiet.prompts.toLocaleString('en-US');
    finding('observed', `Quietest full week on the tape: ${countLabel} prompts, week of ${weekLabel}.`, `${countLabel} prompts`);
  }
  if (scale.writtenAnchor && d.capabilities.tokenBreakdown === 'present') {
    finding('interpretation', scale.writtenAnchor.metaphorCopy, scale.writtenAnchor.anchorTitle, scale.writtenAnchor.methodNote);
  }
  if (format === 'empty') finding('observed', 'No sessions showed up in this calendar window.', 'None recorded');
  const identity = recorderIdentity(d.seed, d.year, options.cancelled);
  const determination = writeDetermination({ year: d.year, format, rhythm, craft, delegation, evolution, scale, totals, capturedWindow: d.capturedWindow });
  const receipt: WrappedReport['receipt'] = {
    algorithmVersion: '1.0.0', pricingCatalogDate: PRICING_CATALOG_DATE, activeTimeGapMinutes: ACTIVE_GAP_MINUTES, externalBytesSent: 0,
    extractedFieldCategories: ['Session and event timestamps', 'Recorder and public model identifiers', 'Token counters', 'Tool families and status flags', 'Compaction and interrupt markers', 'Local project grouping'],
    discardedFieldCategories: [...(content ? NEVER_READ.slice(2) : NEVER_READ), 'Local file paths', 'Project grouping identifiers', 'Raw session and request identifiers'],
    ...(content ? { content: content.receipt } : {}),
    sources: [...dataset.summaries].sort((a, b) => a.candidateId.localeCompare(b.candidateId)).map((s, i) => ({
      candidateId: /^rec_[a-zA-Z0-9_-]{1,32}$/.test(s.candidateId) ? s.candidateId : `rec_source_${i + 1}`,
      harness: s.harness, displayName: HARNESS_NAMES[s.harness],
      adapterVersion: /^[a-zA-Z0-9][a-zA-Z0-9._+-]{0,31}$/.test(s.adapterVersion) ? safeLabel(s.adapterVersion, 'unknown', 32) : 'unknown',
      snapshotMethod: s.snapshotMethod, filesSeen: s.filesSeen, filesOk: s.filesOk, filesQuarantined: s.filesQuarantined,
      linesSeen: s.linesSeen, linesSkipped: s.linesSkipped, bytesRead: s.bytesRead,
      failureCodes: s.failureCodes.filter((code) => /^[A-Z][A-Z_0-9-]{1,49}$/.test(code)).sort(),
    })),
    absentCapabilities: Object.entries(d.capabilities).filter(([, status]) => status === 'absent').map(([key]) => key),
    methods: METHODS.map((method) => ({ ...method })),
  };
  return {
    schemaVersion: '1.1.0', generatorVersion: safeLabel(options.generatorVersion, '1.0.0', 32),
    generatedAtIso,
    isDemo: options.isDemo ?? !!options.demoProfileId, ...(options.demoProfileId ? { demoProfileId: options.demoProfileId } : {}),
    year: d.year, timezone: d.timezone,
    investigatorLabel: safeLabel(options.investigatorInitials ?? options.investigatorLabel, 'the crew'),
    ...identity, format, densityTier, capturedWindow: d.capturedWindow, capabilities: d.capabilities, totals, helicorder,
    fdrChannels: buildFdr(d, evolution), rhythm, craft, delegation, mainEvent, evolution, scale,
    findings, ...determination, archetype, winks: buildWinks(d), shareableStats, receipt,
    ...(content ? { content } : {}),
  };
}
