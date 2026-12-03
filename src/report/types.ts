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
  | 'investigate'
  | 'modify'
  | 'execute'
  | 'delegate'
  | 'research'
  | 'plan'
  | 'integrate'
  | 'other';

export interface CapabilityMatrix {
  humanPromptTimestamps: CapabilityStatus;
  agentRequestTimestamps: CapabilityStatus;
  tokenBreakdown: CapabilityStatus;
  cacheTokens: CapabilityStatus;
  reasoningTokens: CapabilityStatus;
  modelIds: CapabilityStatus;
  toolNames: CapabilityStatus;
  toolErrors: CapabilityStatus;
  subagentSpawns: CapabilityStatus;
  compactions: CapabilityStatus;
  interrupts: CapabilityStatus;
}

export type SnapshotMethod =
  | 'stream-readonly'
  | 'sqlite-quiescent-copy'
  | 'sqlite-wal-pair-copy';

export interface DiscoveryCandidate {
  candidateId: string;
  harness: HarnessId;
  displayName: string;
  tier: 1 | 2;
  channelLabel: string;
  fileCount: number;
  totalBytes: number;
  earliestMtimeMs: number | null;
  latestMtimeMs: number | null;
  snapshotMethod: SnapshotMethod;
  notes: string[];
  hasCredentialRiskWarning: boolean;
}

export interface DiscoveryPlan {
  planId: string;
  generatedAtIso: string;
  year: number;
  timezone: string;
  candidates: DiscoveryCandidate[];
  neverReadManifest: string[];
}

export interface TerminalSourceEntry {
  candidateId: string;
  harness: HarnessId;
  displayName: string;
  canonicalPath: string;
  fileCount: number;
  bytesRead: number;
  snapshotMethod: SnapshotMethod;
  status: 'ok' | 'partial' | 'skipped' | 'error';
  failureCode?: string;
}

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

export type DemoProfileId =
  | 'night-owl'
  | 'polyglot'
  | 'starter'
  | 'specialist'
  | 'partial';

export interface PerHarnessWindow {
  harness: HarnessId;
  displayName: string;
  startDate: string | null;
  endDate: string | null;
  activeDays: number;
  sessions: number;
  likelyTruncated: boolean;
  retentionNote?: string;
}

export interface HelicorderDay {
  date: string;
  buckets: number[]; // 48 half-hour buckets normalized 0..1
  totalEvents: number;
  activeMinutes: number;
}

export interface HelicorderEvent {
  code: string;
  date: string;
  minuteOfDay: number;
  label: string;
}

export interface FdrWeekPoint {
  weekStart: string;
  sessions: number;
  tokensWritten: number;
  toolCalls: number;
  interrupts: number;
  peakContextFillPct: number | null;
  compactions: number;
  hasToolCoverage: boolean;
  hasTokenCoverage: boolean;
}

export interface MainEventEkgBucket {
  minuteOffset: number;
  intensity: number;
  dominantFamily: ToolFamily | 'request';
  hasCompaction: boolean;
  subagentDelta: number;
}

export interface CvrTranscriptLine {
  met: string;
  speaker: 'CREW' | 'AGENT' | 'SYS' | 'NOTE';
  entry: string;
  degradationLevel: 0 | 1 | 2 | 3;
}

export interface WrappedFinding {
  id: string;
  epistemic: EpistemicClass;
  statement: string;
  datum: string;
  methodNote?: string;
}

export interface ShareableStat {
  id: string;
  label: string;
  value: string;
  epistemic: EpistemicClass;
  defaultSelected: boolean;
  sensitiveByDefault: boolean;
}

export interface ReceiptSourceRow {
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
}

export interface WrappedReport {
  schemaVersion: '1.0.0';
  generatorVersion: string;
  isDemo: boolean;
  demoProfileId?: DemoProfileId;
  generatedAtIso: string;
  year: number;
  timezone: string;
  investigatorLabel: string;

  registration: string;
  docketNumber: string;
  statsSeedHex: string;
  deadWaxInscription: string;
  exitCodeNote: {
    displayCode: 0 | 130;
    reason: string;
  };

  format: ReportFormat;
  densityTier: DensityTier;

  capturedWindow: {
    startDate: string | null;
    endDate: string | null;
    daysSpanned: number;
    activeDays: number;
    isFullYear: boolean;
    titleLabel: string;
    disclosure: string;
    perHarness: PerHarnessWindow[];
  };

  capabilities: CapabilityMatrix;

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
    wallClockActiveMinutes: number;
    wallClockSensitivity5m: number;
    wallClockSensitivity15m: number;
    agentActiveMinutes: number;
    parallelismFactor: number | null;
    tokens: {
      written: number;
      readFresh: number;
      rereadCache: number;
      reasoning: number;
      totalProcessed: number;
    } | null;
  };

  helicorder: {
    startDate: string;
    days: HelicorderDay[];
    events: HelicorderEvent[];
    textEquivalent: string;
  };

  fdrChannels: {
    weeks: FdrWeekPoint[];
    annotations: Array<{ code: string; weekStart: string; label: string }>;
  };

  rhythm: {
    solarNoon: {
      eligible: boolean;
      peakMinuteOfDay: number | null;
      peakTimeFormatted: string | null;
      resultantR: number | null;
      chronotype: Chronotype | null;
      hourlyDistribution: number[];
      clockSource: 'human' | 'agent';
      copy: string;
    };
    witchingHour: {
      eligible: boolean;
      dayOfWeek: number | null;
      hour: number | null;
      label: string | null;
      lift: number | null;
      isRawMaxFallback: boolean;
      grid7x24: number[][];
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
      recoveryRate: number | null;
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
      agentActionsShare: number;
      humanPromptsShare: number;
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
    ekgBuckets: MainEventEkgBucket[];
    cvrTranscript: CvrTranscriptLine[];
    punchline: string;
    runnerUps: Array<{ label: string; value: string }>;
  };

  evolution: {
    eligible: boolean;
    modelRiver: {
      weeks: string[];
      families: Array<{
        family: string;
        displayName: string;
        weeklyShares: number[];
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
      loyaltyIndex: number;
      switchDays: number;
      defectionWeek: string | null;
      shares: Array<{
        harness: HarnessId;
        displayName: string;
        share: number;
        prompts: number;
      }>;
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
      hitRate: number;
      netSavingsUsd: number | null;
      copy: string;
    };
    apiEquivalent: {
      eligible: boolean;
      pricingCatalogDate: string;
      pricedCoverageShare: number;
      actualEquivalentUsd: number;
      noCacheCounterfactualUsd: number | null;
      unpricedRequestCount: number;
      disclaimer: string;
    };
  };

  findings: WrappedFinding[];

  probableCause: {
    epistemic: 'interpretation';
    headline: string;
    evidence: string;
  };

  safetyRecommendations: Array<{
    id: string;
    text: string;
  }>;

  archetype: {
    id: ArchetypeId;
    title: string;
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
    allScores: Array<{
      id: ArchetypeId;
      name: string;
      score: number;
      eligible: boolean;
    }>;
  };

  winks: Array<{
    id: string;
    chapter: 'rhythm' | 'craft' | 'delegation' | 'evolution' | 'scale';
    epistemic: EpistemicClass;
    text: string;
  }>;

  shareableStats: ShareableStat[];

  receipt: {
    algorithmVersion: string;
    pricingCatalogDate: string;
    activeTimeGapMinutes: number;
    externalBytesSent: 0;
    extractedFieldCategories: string[];
    discardedFieldCategories: string[];
    sources: ReceiptSourceRow[];
    absentCapabilities: string[];
    methods: Array<{
      metric: string;
      epistemic: EpistemicClass;
      formula: string;
    }>;
  };
}

export type SharePlateFormat = '4:5' | '16:9' | '1:1' | '9:16';

export interface ShareCardOptions {
  format: SharePlateFormat;
  selectedStatIds: string[];
  includeWindowLabel: boolean;
  includeHandle: boolean;
  handleText: string;
  includeToolAttribution: boolean;
}

export interface ShareCardData {
  format: SharePlateFormat;
  width: number;
  height: number;
  year: number;
  registration: string;
  docketNumber: string;
  statsSeedHex: string;
  reportTitle: string;
  windowLabel: string | null;
  archetypeTitle: string;
  archetypeTagline: string;
  probableCause: string;
  deadWaxInscription: string;
  handleLabel: string | null;
  toolAttribution: string | null;
  stats: Array<{
    label: string;
    value: string;
    epistemic: EpistemicClass;
  }>;
  helicorder: {
    days: Array<{ date: string; buckets: number[] }>;
    events: Array<{ date: string; minuteOfDay: number; code: string }>;
  };
  legendSentence: string;
  altText: string;
  suggestedCaption: string;
}

// Localhost API contracts (POST-only JSON)
export interface ApiSessionResponse {
  sessionToken: string;
  mode: 'local' | 'demo';
  demoProfileId?: DemoProfileId;
  plan: DiscoveryPlan;
  demoReportReady: boolean;
}

export interface ApiScanRequest {
  planId: string;
  candidateIds: string[];
  investigatorInitials?: string;
}

export type ScanLifecycleState =
  | 'awaiting-consent'
  | 'scanning'
  | 'ready'
  | 'cancelled'
  | 'error';

export interface ApiStatusResponse {
  state: ScanLifecycleState;
  progress: {
    currentHarness: string | null;
    channelLabel: string | null;
    filesDone: number;
    filesTotal: number;
    eventsProcessed: number;
  };
  errorCode?: string;
}
