import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { NormalizedAgentRequest, NormalizedDataset } from '../src/ingest/types.js';
import { pickWrittenAnchor, WRITTEN_ANCHORS } from '../src/analytics/anchors.js';
import { DEMO_PROFILES, getDemoDataset, getDemoDiscoveryPlan, getDemoReport } from '../src/analytics/demo-fixtures.js';
import { estimate } from '../src/analytics/dataset.js';
import { contextFill, normalizeModelId } from '../src/analytics/models.js';
import { computePricing, milliMicrosToUsd, priceRequest } from '../src/analytics/pricing.js';
import { buildWrappedReport } from '../src/analytics/report-builder.js';
import { mannWhitneyU, normalizedEntropy, permutationTurningPoint } from '../src/analytics/statistics.js';
import { calendarWindow, circularMean, codingDate, computeActiveTime, localParts, localTimestamp, MINUTE_MS } from '../src/analytics/time.js';
import { lintReportCopy, lintShareCard, lintText } from '../src/report/copy-lint.js';
import { buildShareCardData, defaultShareOptions } from '../src/report/share.js';
import { validateDiscoveryPlan, validateWrappedReport } from '../src/report/validators.js';
import type { WrappedReport } from '../src/report/types.js';

const generatedAtIso = '2026-12-03T23:59:00.000Z';

function emptyDataset(timezone = 'UTC'): NormalizedDataset {
  return { year: 2026, timezone, sessions: [], agentRequests: [], humanPrompts: [], toolCalls: [], compactions: [], interrupts: [], summaries: [] };
}

function verifyReport(report: WrappedReport) {
  assert.equal(validateWrappedReport(report), report);
  assert.deepEqual(lintReportCopy(report), []);
  const card = buildShareCardData(report, defaultShareOptions(report));
  assert.deepEqual(lintShareCard(card), []);
  assert.match(report.registration, /^N-[A-Z0-9]{4}$/);
  assert.match(report.docketNumber, /^CR-2026-[A-Z0-9]{4}$/);
  assert.match(report.statsSeedHex, /^[a-f0-9]{16}$/);
  assert.equal(report.receipt.externalBytesSent, 0);
  assert(report.helicorder.days.every((d) => d.buckets.length === 48 && d.buckets.every((n) => n >= 0 && n <= 1)));
  assert.equal(report.helicorder.days.length, report.capturedWindow.daysSpanned);
  const inspect = (value: unknown) => {
    if (typeof value === 'string') {
      assert(!value.includes('!'), value);
      assert.deepEqual(lintText(value, 'report'), []);
    } else if (value !== null && typeof value === 'object') {
      for (const child of Object.values(value)) inspect(child);
    }
  };
  const { content: _, ...metadata } = report;
  inspect(metadata);
  inspect(card);
}

const expected = {
  'night-owl': ['conductor', 'final-with-appendices'],
  polyglot: ['nomad', 'factual'],
  starter: ['rookie', 'preliminary'],
  specialist: ['archaeologist', 'factual'],
  partial: ['sprinter', 'factual'],
} as const;

for (const { id } of DEMO_PROFILES) {
  test(`${id} demo passes report and share lint and retains its classification`, () => {
    const dataset = getDemoDataset(id);
    const report = buildWrappedReport(dataset, { generatedAtIso, demoProfileId: id });
    verifyReport(report);
    validateDiscoveryPlan(getDemoDiscoveryPlan(id));
    const demo = getDemoReport(id);
    verifyReport(demo);
    assert.ok(demo.content);
    assert.match(demo.mainEvent.punchline, /We only counted/);
    assert.deepEqual(demo.totals, report.totals);
    assert.equal(JSON.stringify(buildWrappedReport(dataset, { generatedAtIso, demoProfileId: id })), JSON.stringify(report));
    assert.deepEqual([report.archetype.id, report.format], expected[id]);
    assert.equal(report.isDemo, true);
    assert(!JSON.stringify(report).includes('synthetic-project'));
    assert(!JSON.stringify(report).includes('synthetic-request'));
    if (id === 'night-owl') {
      assert.equal(report.totals.sessions, 820);
      assert.equal(report.rhythm.solarNoon.chronotype, 'Nocturnal');
      assert(report.rhythm.solarNoon.resultantR! >= 0.5 && report.rhythm.solarNoon.resultantR! <= 0.85);
      assert(report.rhythm.streaks.longestStreakDays >= 12 && report.rhythm.streaks.longestStreakDays <= 20);
      assert(report.rhythm.streaks.longestExhaleDays! >= 5);
      assert(report.craft.bounceBack.recoveryRate! >= 0.90 && report.craft.bounceBack.recoveryRate! <= 0.98);
      assert(report.delegation.orchestra.maxConcurrent >= 3);
      assert(report.delegation.parallelism.factor > 1);
      assert(report.delegation.cliffDiving.survivedSessions > 0);
      assert(report.mainEvent.ekgBuckets.some((b) => b.hasCompaction));
      assert.deepEqual(report.mainEvent.cvrTranscript.filter((e) => e.entry.includes('compaction')).map((e) => e.degradationLevel), [1, 2, 3]);
      assert.equal(report.mainEvent.cvrTranscript.at(-1)?.entry, "What happened? We genuinely don't know. We didn't look.");
    } else if (id === 'polyglot') {
      assert(report.totals.sessions >= 280 && report.totals.sessions <= 380);
      assert.equal(report.archetype.title, 'Twilight Nomad');
      assert.equal(report.evolution.harnessPolyglot.harnessCount, 4);
      assert.equal(report.evolution.modelRiver.migration.detected, true);
      assert.equal(report.evolution.turningPoint.detected, true);
      assert(report.evolution.turningPoint.pValue! < 0.05);
      assert(report.rhythm.streaks.longestStreakDays <= 30);
      assert(report.rhythm.streaks.longestExhaleDays! >= 7);
    } else if (id === 'starter') {
      assert.equal(report.totals.sessions, 7);
      assert.equal(report.capturedWindow.activeDays, 4);
      assert.equal(report.archetype.isProvisional, true);
      assert.equal(report.evolution.turningPoint.eligible, false);
      assert.equal(report.rhythm.solarNoon.chronotype, null);
      assert.equal(report.rhythm.longestNight.isDayFallback, true);
      assert(report.totals.tokens!.written >= 18_000 && report.totals.tokens!.written <= 40_000);
    } else if (id === 'specialist') {
      assert.equal(report.totals.sessions, 95);
      assert(report.scale.cacheMastery.hitRate >= 0.88 && report.scale.cacheMastery.hitRate <= 0.95);
      assert(report.craft.readEditRatio! >= 6);
      assert.equal(report.craft.bounceBack.eligible, true);
      assert.equal(report.rhythm.solarNoon.chronotype, 'Daylight');
      assert(report.rhythm.streaks.longestStreakDays >= 4);
      assert(report.rhythm.streaks.longestExhaleDays! >= 10);
      assert(!report.delegation.unattended.copy.includes('night shift'));
    } else {
      assert.equal(report.capabilities.tokenBreakdown, 'partial');
      assert.equal(report.capabilities.toolNames, 'absent');
      assert.equal(report.craft.fallbackMode, 'conversation-shape');
      assert.equal(report.scale.mode, 'two-piles');
      assert.equal(report.scale.cacheMastery.eligible, false);
      assert.equal(report.evolution.turningPoint.eligible, false);
      assert(report.evolution.modelRiver.families.length >= 2);
      assert(report.fdrChannels.weeks.some((w) => w.hasTokenCoverage));
      assert(report.evolution.harnessPolyglot.shares.length >= 1);
      assert(report.capturedWindow.perHarness.some((h) => h.likelyTruncated));
      assert.equal(report.receipt.sources.reduce((n, s) => n + s.linesSkipped, 0)
        / report.receipt.sources.reduce((n, s) => n + s.linesSeen, 0), 0.06);
    }
  });
}

test('empty report carries a receipt and omits unavailable metrics', () => {
  const dataset = emptyDataset();
  const report = buildWrappedReport(dataset, { generatedAtIso });
  verifyReport(report);
  assert.equal(report.format, 'empty');
  assert.equal(report.densityTier, 'zero');
  assert.equal(report.totals.tokens, null);
  assert.equal(report.rhythm.solarNoon.eligible, false);
  assert.equal(report.rhythm.witchingHour.eligible, false);
  assert.equal(report.craft.eligible, false);
  assert.equal(report.delegation.eligible, false);
  assert.equal(report.evolution.eligible, false);
  assert.equal(report.mainEvent.eligible, false);
  assert.equal(report.scale.apiEquivalent.eligible, false);
  assert.deepEqual(report.shareableStats, []);
  assert.equal(JSON.stringify(buildWrappedReport(dataset, { generatedAtIso })), JSON.stringify(report));
});

test('circular mean handles midnight and opposite directions', () => {
  const result = circularMean([23 * 60 + 30, 30]);
  assert.equal(result.minute, 0);
  assert(Math.abs(result.resultantR - Math.cos(Math.PI / 24)) < 1e-12);
  assert.equal(circularMean([360, 1080]).minute, null);
});

test('civil times, repeated hours, and the 04:00 boundary follow the IANA timezone', () => {
  const zone = 'America/New_York';
  const before = Date.parse('2026-03-08T06:55:00Z');
  const after = Date.parse('2026-03-08T07:05:00Z');
  assert.equal(localParts(before, zone).minuteOfDay, 115);
  assert.equal(localParts(after, zone).minuteOfDay, 185);
  assert.equal(localTimestamp('2026-03-08', 150, zone), Date.parse('2026-03-08T07:00:00Z'));
  assert.equal(localTimestamp('2026-11-01', 90, zone), Date.parse('2026-11-01T05:30:00Z'));
  assert.equal(localParts(Date.parse('2026-11-01T06:30:00Z'), zone).minuteOfDay, 90);
  assert.equal(codingDate(localParts(after, zone)), '2026-03-07');
  assert.equal(codingDate(localParts(Date.parse('2026-03-08T08:00:00Z'), zone)), '2026-03-08');
  assert.equal(computeActiveTime([{ sessionId: 'a', tsMs: before }, { sessionId: 'a', tsMs: after }]).wallClockActiveMinutes, 10);
});

test('active time merges spans across sessions and counts isolated events', () => {
  const data = [['a', 0], ['a', 6], ['a', 12], ['a', 30], ['b', 4], ['b', 9]] as const;
  const result = computeActiveTime(data.map(([sessionId, minute]) => ({ sessionId, tsMs: minute * MINUTE_MS })));
  assert.equal(result.wallClockActiveMinutes, 13);
  assert.equal(result.agentActiveMinutes, 18);
  assert.equal(result.wallClockSensitivity5m, 8);
  assert.equal(result.wallClockSensitivity15m, 13);
  assert.equal(result.parallelismFactor, 18 / 13);
});

test('Mann–Whitney U uses midranks, continuity correction, and two tails', () => {
  const result = mannWhitneyU([1, 2, 2, 3, 4], [4, 5, 6, 7, 8])!;
  assert.equal(result.u, 0.5);
  assert.equal(result.uA, 0.5);
  assert(Math.abs(result.pValue - 0.01565054) < 0.000001);
  assert.equal(mannWhitneyU([2, 2], [2, 2, 2])?.pValue, 1);
  assert.equal(mannWhitneyU([], [1]), null);
});

test('Turning Point repeats the maximum-split search on 1,000 deterministic shuffles', () => {
  const values = [...Array<number>(12).fill(3), ...Array<number>(12).fill(12)];
  const result = permutationTurningPoint(values, 0xc0a07)!;
  assert.deepEqual(permutationTurningPoint(values, 0xc0a07), result);
  assert.equal(result.split, 12);
  assert.equal(result.ratio, 4);
  assert(result.pValue < 0.05);
  assert.equal(result.pValue * 1001, Math.round(result.pValue * 1001));
  assert.equal(permutationTurningPoint(values.slice(0, 11), 0xc0a07), null);
  assert.equal(permutationTurningPoint(Array<number>(12).fill(5), 1)?.pValue, 1);
  assert.equal(normalizedEntropy([5, 5, 5, 5]), 1);
});

test('pricing matches worked examples and preserves fractions of one micro-dollar', () => {
  const sonnet = { modelId: 'claude-sonnet-4-6', provider: 'anthropic', inputUncached: 90,
    cacheRead: 100, cacheWrite5m: 20, cacheWrite1h: 0, output: 30 };
  const codex = { ...sonnet, modelId: 'gpt-5.3-codex', provider: 'openai', inputUncached: 20, cacheRead: 80, cacheWrite5m: 0, output: 20 };
  assert.equal(priceRequest(sonnet)?.actualMilliMicros, 825_000n);
  assert.equal(priceRequest(codex)?.actualMilliMicros, 329_000n);
  assert.equal(milliMicrosToUsd(priceRequest(sonnet)!.actualMilliMicros), 0.000825);
  assert.equal(milliMicrosToUsd(priceRequest(codex)!.actualMilliMicros), 0.000329);
  const fractional = { ...codex, inputUncached: 0, output: 0, cacheRead: 1 };
  const unknown = { ...codex, provider: 'openrouter' };
  const tally = computePricing([sonnet, codex, fractional, unknown]);
  assert.equal(tally.actualMilliMicros, 1_154_175n);
  assert.equal(tally.pricedCoverageShare, 0.75);
  assert.equal(tally.unpricedRequestCount, 1);
  const costly = computePricing([{ ...sonnet, inputUncached: 0, output: 0, cacheRead: 0, cacheWrite5m: 0, cacheWrite1h: 200 }]);
  assert.equal(costly.netSavingsMilliMicros, -600_000n);
  assert.equal(costly.netSavingsUsd, -0.0006);
  assert.equal(costly.noCacheCounterfactualUsd, 0.0006);
  assert.equal(priceRequest({ ...codex, modelId: 'gpt-6.2-sol', cacheWrite5m: 1 }), null);
  assert.equal(priceRequest({ ...codex, modelId: 'gpt-6.2-sol', cacheWrite30m: 1, cacheWrite12h: 1 })?.actualMilliMicros, 255_500n);
});

test('long-context tiers use total input including cached tokens', () => {
  const base = { modelId: 'gemini-3.1-pro-preview', provider: 'google', inputUncached: 1,
    output: 2, cacheRead: 199999, cacheWrite5m: 0, cacheWrite1h: 0 };
  assert.equal(priceRequest(base)?.actualMilliMicros, 40_025_800n);
  assert.equal(priceRequest({ ...base, cacheRead: 200000 })?.actualMilliMicros, 80_040_000n);
});

test('year clipping is half-open in local time and follows request deduplication', () => {
  const dataset = emptyDataset('Asia/Tashkent');
  const { start, end } = calendarWindow(2026, dataset.timezone);
  assert.equal(start, Date.parse('2025-12-31T19:00:00Z'));
  dataset.sessions = [{
    sessionId: 'opaque', harness: 'claude-code', sourceCandidateId: 'rec_a', projectHmac: 'private-marker',
    startTsMs: start - MINUTE_MS, endTsMs: end + MINUTE_MS, isSubagent: false,
  }];
  const base: NormalizedAgentRequest = {
    tsMs: start, sessionId: 'opaque', harness: 'claude-code', modelId: 'claude-sonnet-4-5', modelFamily: 'claude-sonnet',
    provider: 'anthropic', inputUncached: 1, output: 2, cacheRead: 0, cacheWrite5m: 0, cacheWrite1h: 0,
    reasoning: 0, dedupeKey: 'at-start', isSubagent: false,
  };
  dataset.agentRequests = [
    base, { ...base, tsMs: start - 1, output: 20, dedupeKey: 'mirror' }, { ...base, dedupeKey: 'mirror' },
    { ...base, tsMs: end - 1, dedupeKey: 'before-end' }, { ...base, tsMs: end, output: 99, dedupeKey: 'after-year' },
  ];
  const report = buildWrappedReport(dataset, { generatedAtIso });
  assert.equal(report.totals.agentRequests, 2);
  assert.equal(report.totals.tokens?.written, 4);
  assert.equal(report.helicorder.days.length, 365);
  assert(report.totals.wallClockActiveMinutes < 2);
  assert(!JSON.stringify(report).includes('private-marker'));
});

test('anchors use written tokens and choose only multiples within the display range', () => {
  assert.equal(pickWrittenAnchor(0), null);
  assert.equal(pickWrittenAnchor(10), null);
  assert.equal(pickWrittenAnchor(1_000_000_000), null);
  const anchor = pickWrittenAnchor(WRITTEN_ANCHORS[1].tokens * 8)!;
  assert.equal(anchor.anchorTitle, 'RFC 9110');
  assert.equal(anchor.multiple, 8);
  assert(anchor.metaphorCopy.includes('≈'));
  assert.equal(normalizeModelId('anthropic/claude-sonnet-4-5-20250929').family, 'claude-sonnet');
  assert.equal(normalizeModelId('opaque/private-model').displayName, 'Unlisted model');
});

test('P0 analytics fixes: contextFill opt-out/clamping, estimate formatting, zero-week turning point, night overlap, absent cache', () => {
  // contextFill honors undefined opt-out and clamps to [0, 100]
  assert.equal(contextFill({ modelId: 'claude-sonnet-4-5', provider: 'anthropic', contextFillTokens: undefined }), null);
  assert.equal(contextFill({ modelId: 'claude-sonnet-4-5', provider: 'anthropic', contextFillTokens: 500_000 }), 100);
  assert.equal(contextFill({ modelId: 'claude-sonnet-4-5', provider: 'anthropic', contextFillTokens: 100_000 }), 50);

  // estimate never emits scientific notation, NaN, or Infinity
  assert.ok(!estimate(1e-7).includes('e'));
  assert.equal(estimate(NaN), '0');
  assert.equal(estimate(Infinity), '0');

  // permutationTurningPoint never produces Infinity score when 4+ leading weeks are zero
  const zeroLeading = [0, 0, 0, 0, 0, 0, 0, 0, 10, 12, 11, 13];
  const tp = permutationTurningPoint(zeroLeading, 42)!;
  assert.ok(Number.isFinite(tp.score));
  assert.ok(Number.isFinite(tp.ratio));
  assert.equal(tp.pValue, 1);

  // mannWhitneyU clamps pValue cleanly to [0, 1]
  const mw = mannWhitneyU([1, 2, 3, 4, 5], [100, 101, 102, 103, 104])!;
  assert.ok(mw.pValue >= 0 && mw.pValue <= 1);

  // longestNight requires >= 30 min overlap with 22:00-05:00 (20:50-22:11 is daytime fallback)
  const d = emptyDataset('UTC');
  const start = localTimestamp('2026-06-10', 20 * 60 + 50, 'UTC');
  const end = localTimestamp('2026-06-10', 22 * 60 + 11, 'UTC');
  d.sessions.push({
    sessionId: 's1', harness: 'claude-code', sourceCandidateId: 'rec_1',
    projectHmac: 'p1', startTsMs: start, endTsMs: end, isSubagent: false,
  });
  for (let m = 0; m <= 80; m += 10) {
    d.humanPrompts.push({ sessionId: 's1', harness: 'claude-code', tsMs: start + m * MINUTE_MS });
  }
  const report = buildWrappedReport(d, { generatedAtIso });
  assert.equal(report.rhythm.longestNight.eligible, true);
  assert.equal(report.rhythm.longestNight.isDayFallback, true);

  // solarNoon says "requests" when clockSource === 'agent'
  const agentOnly = emptyDataset('UTC');
  for (let day = 1; day <= 10; day++) {
    const base = localTimestamp(`2026-05-${String(day).padStart(2, '0')}`, 600, 'UTC');
    agentOnly.sessions.push({
      sessionId: `as-${day}`, harness: 'cursor-ide', sourceCandidateId: 'rec_1',
      projectHmac: 'p1', startTsMs: base, endTsMs: base + 30 * MINUTE_MS, isSubagent: false,
    });
    for (let k = 0; k < 5; k++) {
      agentOnly.agentRequests.push({
        sessionId: `as-${day}`, harness: 'cursor-ide', tsMs: base + k * 5 * MINUTE_MS,
        modelId: 'gpt-5.4', modelFamily: 'gpt-5', provider: 'openai',
        inputUncached: 100, output: 20, cacheRead: 50, cacheWrite5m: 0, cacheWrite1h: 0, reasoning: 0,
        dedupeKey: `k-${day}-${k}`, isSubagent: false,
      });
    }
  }
  agentOnly.summaries.push({
    candidateId: 'rec_1', harness: 'cursor-ide', displayName: 'Cursor', adapterVersion: '1.0.0',
    snapshotMethod: 'sqlite-quiescent-copy', filesSeen: 1, filesOk: 1, filesQuarantined: 0,
    linesSeen: 100, linesSkipped: 0, bytesRead: 1000, earliestEventTsMs: null, latestEventTsMs: null,
    likelyRetentionTruncated: false, failureCodes: [],
    capabilities: {
      humanPromptTimestamps: 'absent', agentRequestTimestamps: 'present', tokenBreakdown: 'present',
      cacheTokens: 'absent', reasoningTokens: 'absent', modelIds: 'present', toolNames: 'absent',
      toolErrors: 'absent', subagentSpawns: 'absent', compactions: 'absent', interrupts: 'absent',
    },
  });
  const agentReport = buildWrappedReport(agentOnly, { generatedAtIso });
  assert.equal(agentReport.rhythm.solarNoon.clockSource, 'agent');
  assert.ok(agentReport.rhythm.solarNoon.copy.includes('requests'));
  assert.ok(!agentReport.rhythm.solarNoon.copy.includes('prompts'));
  // When cacheTokens === 'absent', rereadCache is 0 and excluded from readToWriteRatio
  assert.equal(agentReport.totals.tokens?.rereadCache, 0);
  assert.equal(agentReport.scale.readToWriteRatio, 5);
});
