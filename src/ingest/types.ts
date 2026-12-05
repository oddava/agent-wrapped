import type {
  CapabilityMatrix,
  ContentRole,
  HarnessId,
  SnapshotMethod,
  ToolFamily,
} from '../report/types.js';

export interface NormalizedSession {
  sessionId: string;
  harness: HarnessId;
  projectHmac: string;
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
  modelId: string;
  modelFamily: string;
  provider: string;
  inputUncached: number;
  cacheRead: number;
  cacheWrite5m: number;
  cacheWrite1h: number;
  output: number;
  reasoning: number;
  contextFillTokens?: number;
  dedupeKey: string;
  isSubagent: boolean;
}

export interface NormalizedToolCall {
  tsMs: number;
  sessionId: string;
  harness: HarnessId;
  toolFamily: ToolFamily;
  isError: boolean | null;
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
  displayName: string;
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

export interface NormalizedDataset {
  year: number;
  timezone: string;
  sessions: NormalizedSession[];
  humanPrompts: NormalizedHumanPrompt[];
  agentRequests: NormalizedAgentRequest[];
  toolCalls: NormalizedToolCall[];
  compactions: NormalizedCompaction[];
  interrupts: NormalizedInterrupt[];
  summaries: HarnessParseSummary[];
}

export interface CandidateLocation {
  candidateId: string;
  harness: HarnessId;
  displayName: string;
  tier: 1 | 2;
  channelLabel: string;
  canonicalPath: string;
  fileCount: number;
  totalBytes: number;
  earliestMtimeMs: number | null;
  latestMtimeMs: number | null;
  snapshotMethod: SnapshotMethod;
  notes: string[];
  hasCredentialRiskWarning: boolean;
}

export interface ContentSink {
  add(role: ContentRole, session: string, tsMs: number, eventKey: string, text: string): void;
  skip(): void;
  /** Feeds the open-vocabulary veto only (R2). The text is never counted and never stored. */
  identifiers(text: string, kind: 'path' | 'text'): void;
}

export interface AdapterParseContext {
  content?: ContentSink;
  candidate: CandidateLocation;
  hmacSecret: Uint8Array;
  stagingDir: string;
  crossCandidateEvents?: boolean;
  onProgress?: (filesDone: number, filesTotal: number, eventsProcessed: number, bytesProcessed: number) => void;
  signal?: AbortSignal;
  /** Parses JSONL files ahead on worker threads, for the adapters it handles. */
  parsePool?: ParsePool;
}

/** Parses JSONL files ahead on worker threads (implemented by JsonlParsePool in parse-pool.ts). */
export interface ParsePool {
  readonly threads: number;
  handles(harness: string): boolean;
  prefetch(path: string, root: string, harness: string, content: boolean): void;
  consume(path: string, root: string, harness: string, content: boolean, visit: (record: unknown, ordinal: number) => void,
    onBytesProcessed?: (bytes: number) => void, signal?: AbortSignal): Promise<{ bytesRead: number; linesSeen: number; linesSkipped: number }>;
}

export interface AdapterParseResult {
  sessions: NormalizedSession[];
  humanPrompts: NormalizedHumanPrompt[];
  agentRequests: NormalizedAgentRequest[];
  toolCalls: NormalizedToolCall[];
  compactions: NormalizedCompaction[];
  interrupts: NormalizedInterrupt[];
  summary: HarnessParseSummary;
}

export interface HarnessAdapter {
  readonly id: HarnessId;
  readonly displayName: string;
  readonly tier: 1 | 2;
  readonly version: string;
  readonly defaultRetentionDays: number | null;
  discover(options: { customInputDir?: string; homeDir: string; env: Record<string, string | undefined>; platform: string }): Promise<CandidateLocation[]>;
  parse(ctx: AdapterParseContext): Promise<AdapterParseResult>;
}
