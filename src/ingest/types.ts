import type {
  CapabilityMatrix,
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

export interface AdapterParseContext {
  candidate: CandidateLocation;
  hmacSecret: Buffer;
  stagingDir: string;
  onProgress?: (filesDone: number, filesTotal: number, eventsProcessed: number) => void;
  signal?: AbortSignal;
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
  discover(options: { customInputDir?: string; homeDir: string; env: NodeJS.ProcessEnv; platform: NodeJS.Platform }): Promise<CandidateLocation[]>;
  parse(ctx: AdapterParseContext): Promise<AdapterParseResult>;
}
