# `coauthored` — Shared Data Contracts

> **Status:** Authoritative v1 Contract (2026-12-03)
> All boundaries (`ingest -> analytics -> report -> web -> share`) MUST conform to these exact structures.

---

## 1. Epistemic & Capability Primitives

```ts
export type EpistemicClass = 'observed' | 'estimated' | 'interpretation';

export type CapabilityStatus = 'present' | 'partial' | 'absent';

export type HarnessId =
  | 'claude-code'
  | 'codex-cli'
  | 'opencode'
  | 'gemini-cli'
  | 'cursor-ide'
  | 'cline'
  | 'roo-code'
  | 'pi-agent'
  | 'aider';

export type ToolFamily =
  | 'investigate' // read, grep, glob, list, lsp
  | 'modify'      // edit, write, multi-edit, apply-patch
  | 'execute'     // bash, shell, terminal, run-command
  | 'delegate'    // subagent, task, agent spawn
  | 'research'    // web search, web fetch, docs
  | 'plan'        // todo, plan, checklist
  | 'integrate'   // well-known public MCP tools
  | 'other';      // unknown or custom tools (raw name never displayed)

export interface CapabilityMatrix {
  humanPromptTimestamps: CapabilityStatus;
  agentRequestTimestamps: CapabilityStatus;
  tokenBreakdown: CapabilityStatus;      // input + output
  cacheTokens: CapabilityStatus;         // cache_read / cache_write
  reasoningTokens: CapabilityStatus;     // separate or subset reasoning counts
  modelIds: CapabilityStatus;
  toolNames: CapabilityStatus;
  toolErrors: CapabilityStatus;
  subagentSpawns: CapabilityStatus;
  compactions: CapabilityStatus;
  interrupts: CapabilityStatus;
}
```

---

## 2. Discovery & Consent Plan (Zone 1 Metadata Only -> Zone 2)

```ts
export type SnapshotMethod = 'stream-readonly' | 'sqlite-quiescent-copy' | 'sqlite-wal-pair-copy';

export interface DiscoveryCandidate {
  candidateId: string;           // opaque per-run ID, e.g. "rec_01"
  harness: HarnessId;
  displayName: string;           // e.g. "Claude Code"
  tier: 1 | 2;
  channelLabel: string;          // e.g. "CH1"
  fileCount: number;
  totalBytes: number;
  earliestMtimeMs: number | null;
  latestMtimeMs: number | null;
  snapshotMethod: SnapshotMethod;
  notes: string[];               // e.g. ["30-day default retention detected", "SQLite WAL sidecar present"]
  hasCredentialRiskWarning: boolean; // true for OpenCode SQLite full-file staging disclosure
}

export interface DiscoveryPlan {
  planId: string;
  generatedAtIso: string;
  year: number;
  timezone: string;
  candidates: DiscoveryCandidate[];
  neverReadManifest: string[];   // explicit list of fields never read
}

// Terminal-only ledger: NEVER serialized over HTTP or exported to share cards
export interface TerminalSourceEntry {
  candidateId: string;
  harness: HarnessId;
  canonicalPath: string;
  fileCount: number;
  bytesRead: number;
  status: 'ok' | 'partial' | 'skipped' | 'error';
  failureCode?: string;
}
```

---

## 3. Zone 1 Internal Normalized Entities (Destroyed After Analytics)

```ts
export interface NormalizedSession {
  sessionId: string;            // run-scoped opaque ID
  harness: HarnessId;
  projectHmac: string;          // HMAC-SHA256(normalizedCwd, perRunSecret)
  startTsMs: number;
  endTsMs: number;
  isSubagent: boolean;
  parentSessionId?: string;
  sourceCandidateId: string;
}

export interface NormalizedHumanPrompt {
  tsMs: number;
  sessionId: string;
  harness: HarnessId;
}

export interface NormalizedAgentRequest {
  tsMs: number;
  sessionId: string;
  harness: HarnessId;
  modelId: string;              // normalized or raw public model ID
  modelFamily: string;          // e.g. "claude-opus", "gpt-codex", "gemini-pro"
  provider: string;             // e.g. "anthropic", "openai", "google", "deepseek", "unknown"
  // Additive normalized token buckets (adapters MUST normalize inclusive vs disjoint!):
  inputUncached: number;
  cacheRead: number;
  cacheWrite5m: number;
  cacheWrite1h: number;
  output: number;               // includes reasoning if billed at output rate
  reasoning: number;            // subset of output (or Gemini thoughts counted once in output)
  contextFillTokens?: number;   // inputUncached + cacheRead + cacheWrite
  dedupeKey: string;
  isSubagent: boolean;
}

export interface NormalizedToolCall {
  tsMs: number;
  sessionId: string;
  harness: HarnessId;
  toolFamily: ToolFamily;
  isError: boolean | null;      // null when harness does not log error status
  isSubagentSpawn: boolean;
}

export interface NormalizedCompaction {
  tsMs: number;
  sessionId: string;
  harness: HarnessId;
  trigger: 'auto' | 'manual' | 'unknown';
}

export interface NormalizedInterrupt {
  tsMs: number;
  sessionId: string;
  harness: HarnessId;
}

export interface HarnessParseSummary {
  candidateId: string;
  harness: HarnessId;
  adapterVersion: string;
  snapshotMethod: SnapshotMethod;
  filesSeen: number;
  filesOk: number;
  filesQuarantined: number;
  linesSeen: number;
  linesSkipped: number;
  bytesRead: number;
  earliestEventTsMs: number | null;
  latestEventTsMs: number | null;
  likelyRetentionTruncated: boolean;
  retentionNote?: string;
  capabilities: CapabilityMatrix;
  failureCodes: string[];
}
```

---

## 4. Zone 2 Browser-Safe `WrappedReport` DTO

`WrappedReport` contains **zero** raw paths, **zero** prompts, **zero** code/diffs, **zero** tool arguments, and **zero** project HMACs.

```ts
export type ReportFormat = 'empty' | 'preliminary' | 'factual' | 'final-with-appendices';
export type DensityTier = 'zero' | 'micro' | 'small' | 'medium' | 'large' | 'massive';
export type Chronotype = 'Dawn' | 'Daylight' | 'Twilight' | 'Nocturnal' | 'Round-the-Clock';
export type ArchetypeId =
  | 'conductor'
  | 'architect'
  | 'pair-programmer'
  | 'archaeologist'
  | 'surgeon'
  | 'shell-whisperer'
  | 'deep-diver'
  | 'nomad'
  | 'metronome'
  | 'sprinter'
  | 'free-radical'
  | 'rookie';

export interface WrappedReport {
  schemaVersion: '1.0.0';
  generatorVersion: string;
  isDemo: boolean;
  demoProfileId?: string;
  generatedAtIso: string;
  year: number;
  timezone: string;
  investigatorLabel: string;     // sanitized user initials or "the crew"

  // Deterministic identity derived from aggregate stats hash (never username/path)
  registration: string;          // e.g. "N-7KQ2"
  docketNumber: string;          // e.g. "CR-2026-7KQ2"
  statsSeedHex: string;          // 16-hex deterministic seed for plotter geometry
  deadWaxInscription: string;    // e.g. "A-1 · REG N-7KQ2 · 412 SESSIONS · 47 COMPACTIONS"
  exitCodeNote: {
    displayCode: 0 | 130;
    reason: string;
  };

  format: ReportFormat;
  densityTier: DensityTier;

  // Honest coverage & captured window
  capturedWindow: {
    startDate: string | null;    // YYYY-MM-DD local
    endDate: string | null;
    daysSpanned: number;
    activeDays: number;
    isFullYear: boolean;
    titleLabel: string;          // "Your 2026" | "Your 2026 (Apr–Dec)" | "Captured Window: Nov 4 – Dec 3"
    disclosure: string;
    perHarness: Array<{
      harness: HarnessId;
      displayName: string;
      startDate: string | null;
      endDate: string | null;
      activeDays: number;
      sessions: number;
      likelyTruncated: boolean;
      retentionNote?: string;
    }>;
  };

  capabilities: CapabilityMatrix;

  // Core observed/estimated summary metrics
  totals: {
    sessions: number;
    subagentSessions: number;
    humanPrompts: number;
    agentRequests: number;
    toolCalls: number;
    compactions: number;
    interrupts: number;
    distinctProjects: number;
    harnessesUsed: number;
    modelsUsed: number;
    wallClockActiveMinutes: number;       // ◐ estimated (union across sessions, 10m gap)
    wallClockSensitivity5m: number;
    wallClockSensitivity15m: number;
    agentActiveMinutes: number;           // ◐ estimated (sum across sessions)
    parallelismFactor: number | null;     // agentActiveMinutes / wallClockActiveMinutes
    tokens: {
      written: number;                    // output tokens
      readFresh: number;                  // inputUncached + cacheWrite5m + cacheWrite1h
      rereadCache: number;                // cacheRead
      reasoning: number;
      totalProcessed: number;
    } | null;
  };

  // Generative visual datasets (strictly aggregated & anonymized)
  helicorder: {
    startDate: string;                    // YYYY-MM-DD
    days: Array<{
      date: string;                       // YYYY-MM-DD
      // 48 half-hour buckets (or 96 15-min buckets) normalized 0..1 for compact payload & plotter crispness
      buckets: number[];
      totalEvents: number;
      activeMinutes: number;
    }>;
    events: Array<{
      code: string;                       // "E1", "E2"...
      date: string;
      minuteOfDay: number;
      label: string;                      // e.g. "Endurance record (6h 12m)"
    }>;
    textEquivalent: string;               // Specific accessibility alt-text
  };

  fdrChannels: {
    weeks: Array<{
      weekStart: string;                  // YYYY-MM-DD (Monday)
      sessions: number;
      tokensWritten: number;
      toolCalls: number;
      interrupts: number;
      peakContextFillPct: number | null;
      compactions: number;
      hasToolCoverage: boolean;
      hasTokenCoverage: boolean;
    }>;
    annotations: Array<{
      code: string;
      weekStart: string;
      label: string;
    }>;
  };

  rhythm: {
    solarNoon: {
      eligible: boolean;
      peakMinuteOfDay: number | null;     // 0..1439
      peakTimeFormatted: string | null;   // e.g. "23:47"
      resultantR: number | null;          // 0..1
      chronotype: Chronotype | null;
      hourlyDistribution: number[];       // 24 bins (human prompts, or agent fallback labeled)
      clockSource: 'human' | 'agent';
      copy: string;
    };
    witchingHour: {
      eligible: boolean;
      dayOfWeek: number | null;           // 0=Mon..6=Sun
      hour: number | null;                // 0..23
      label: string | null;               // e.g. "Thursday, 01:00"
      lift: number | null;
      isRawMaxFallback: boolean;
      grid7x24: number[][];               // 7 rows x 24 cols
      copy: string;
    };
    longestNight: {
      eligible: boolean;
      isDayFallback: boolean;
      dateRangeLabel: string | null;
      startTimeLabel: string | null;
      endTimeLabel: string | null;
      activeMinutes: number;
      humanPrompts: number;
      copy: string;
    };
    streaks: {
      longestStreakDays: number;
      longestStreakRange: string | null;
      longestExhaleDays: number | null;
      longestExhaleRange: string | null;
      activeDayRatio: number;
      copy: string;
    };
    weekendContrast: {
      eligible: boolean;
      significant: boolean;
      ratioActiveMinutes: number | null;
      pValue: number | null;
      weekendOnlyProjects: number | null;
      copy: string;
    };
  };

  craft: {
    eligible: boolean;
    fallbackMode: 'tools' | 'conversation-shape' | 'minimal';
    toolMix: Array<{
      family: ToolFamily;
      label: string;
      count: number;
      share: number;
    }>;
    readEditRatio: number | null;
    readEditCopy: string | null;
    bounceBack: {
      eligible: boolean;
      totalErrors: number;
      recoveryRate: number | null;        // 0..1
      nemesisFamily: ToolFamily | null;
      nemesisErrorRate: number | null;
      copy: string;
    };
    leashLength: {
      eligible: boolean;
      unit: 'tool-calls' | 'agent-requests';
      median: number;
      p90: number;
      maxCount: number;
      maxActiveMinutes: number;
      copy: string;
    };
    pilotSplit: {
      eligible: boolean;
      agentActionsShare: number;          // Pilot Flying %
      humanPromptsShare: number;          // Pilot Monitoring %
      copy: string;
    };
    coverageNote?: string;
  };

  delegation: {
    eligible: boolean;
    orchestra: {
      eligible: boolean;
      totalSpawns: number;
      maxConcurrent: number;
      peakDateLabel: string | null;
      copy: string;
    };
    cliffDiving: {
      eligible: boolean;
      totalCompactions: number;
      survivedSessions: number;
      medianTurnsAfter: number | null;
      closestCallPct: number | null;
      copy: string;
    };
    parallelism: {
      eligible: boolean;
      factor: number;
      agentHours: number;
      wallClockHours: number;
      copy: string;
    };
    unattended: {
      eligible: boolean;
      totalHours: number;
      longestRunMinutes: number;
      copy: string;
    };
  };

  mainEvent: {
    eligible: boolean;
    metricType: 'longest' | 'busiest' | 'heaviest';
    dateLabel: string;
    activeMinutes: number;
    toolCalls: number;
    agentRequests: number;
    compactions: number;
    subagents: number;
    ekgBuckets: Array<{
      minuteOffset: number;
      intensity: number;                  // events in bucket
      dominantFamily: ToolFamily | 'request';
      hasCompaction: boolean;
      subagentDelta: number;
    }>;
    cvrTranscript: Array<{
      met: string;                        // "0412:13:07"
      speaker: 'CREW' | 'AGENT' | 'SYS' | 'NOTE';
      entry: string;                      // strictly structured metadata template, NEVER user text
      degradationLevel: 0 | 1 | 2 | 3;    // drives Redaction font cut after compactions
    }>;
    punchline: string;                    // "What happened? We genuinely don't know. We didn't look."
    runnerUps: Array<{ label: string; value: string }>;
  };

  evolution: {
    eligible: boolean;
    modelRiver: {
      weeks: string[];
      families: Array<{
        family: string;
        displayName: string;
        weeklyShares: number[];           // 0..1
        totalRequests: number;
        estimatedHours: number;
        firstSeenDate: string;
      }>;
      migration: {
        detected: boolean;
        weekStart: string | null;
        fromFamily: string | null;
        toFamily: string | null;
        shareAfter: number | null;
        copy: string;
      };
    };
    harnessPolyglot: {
      harnessCount: number;
      loyaltyIndex: number;               // 0..1 (1 = monogamous)
      switchDays: number;
      defectionWeek: string | null;
      shares: Array<{ harness: HarnessId; displayName: string; share: number; prompts: number }>;
      copy: string;
    };
    turningPoint: {
      eligible: boolean;
      detected: boolean;
      weekStart: string | null;
      ratio: number | null;
      pValue: number | null;
      coOccurringFirst: string | null;
      copy: string;
    };
  };

  scale: {
    eligible: boolean;
    mode: 'three-piles' | 'two-piles' | 'volume-only';
    writtenAnchor: {
      anchorTitle: string;
      multiple: number;
      metaphorCopy: string;
      methodNote: string;
    } | null;
    readToWriteRatio: number | null;
    typingYearsEstimate: number | null;
    readingMonthsEstimate: number | null;
    cacheMastery: {
      eligible: boolean;
      hitRate: number;                    // 0..1
      netSavingsUsd: number | null;       // can be negative!
      copy: string;
    };
    apiEquivalent: {
      eligible: boolean;
      pricingCatalogDate: string;
      pricedCoverageShare: number;        // 0..1
      actualEquivalentUsd: number;
      noCacheCounterfactualUsd: number | null;
      unpricedRequestCount: number;
      disclaimer: string;
    };
  };

  findings: Array<{
    id: string;                           // "F-1" .. "F-8"
    epistemic: EpistemicClass;
    statement: string;
    datum: string;
    methodNote?: string;
  }>;

  probableCause: {
    epistemic: 'interpretation';
    headline: string;
    evidence: string;
  };

  safetyRecommendations: Array<{
    id: string;                           // "R-1", "R-2", "R-3"
    text: string;
  }>;

  archetype: {
    id: ArchetypeId;
    title: string;                        // e.g. "Nocturnal Conductor" or "Preliminary Operator"
    chronotype: Chronotype | null;
    archetypeName: string;
    tagline: string;
    body: string;
    isProvisional: boolean;
    runnerUp: { name: string; score: number } | null;
    evidence: Array<{
      feature: string;
      rawValue: string;
      contribution: number;
    }>;
    whatWouldChangeIt: string;
    allScores: Array<{ id: ArchetypeId; name: string; score: number; eligible: boolean }>;
  };

  winks: Array<{
    id: string;
    chapter: 'rhythm' | 'craft' | 'delegation' | 'evolution' | 'scale';
    epistemic: EpistemicClass;
    text: string;
  }>;

  // Selectable privacy-safe stats for Share Plate Studio
  shareableStats: Array<{
    id: string;
    label: string;
    value: string;                        // Estimated values ALWAYS include "≈"
    epistemic: EpistemicClass;
    defaultSelected: boolean;
    sensitiveByDefault: boolean;          // true for cost, exact dates, project counts
  }>;

  // Transparent Privacy & Data Receipt (no raw local paths!)
  receipt: {
    algorithmVersion: string;
    pricingCatalogDate: string;
    activeTimeGapMinutes: number;
    externalBytesSent: 0;
    extractedFieldCategories: string[];
    discardedFieldCategories: string[];
    sources: Array<{
      candidateId: string;
      harness: HarnessId;
      displayName: string;
      adapterVersion: string;
      snapshotMethod: SnapshotMethod;
      filesSeen: number;
      filesOk: number;
      filesQuarantined: number;
      linesSeen: number;
      linesSkipped: number;
      bytesRead: number;
      failureCodes: string[];
    }>;
    absentCapabilities: string[];
    methods: Array<{ metric: string; epistemic: EpistemicClass; formula: string }>;
  };
}
```
