import { createHmac } from 'node:crypto';
import { readdirSync, realpathSync } from 'node:fs';
import { basename, dirname, join, relative } from 'node:path';
import { toolArgumentText } from './content.js';
import { INJECTED_USER_TEXT } from '../../report/content/policy.js';
import { normalizeContentText } from '../../report/content/redact.js';
import type { SourceText } from './content.js';
import type { CapabilityMatrix, ContentRole } from '../../report/types.js';
import type {
  AdapterParseContext, AdapterParseResult, CandidateLocation, HarnessAdapter, NormalizedAgentRequest,
  NormalizedSession,
} from '../types.js';
import {
  hmacProjectId, IngestError, readBoundedJson, safePath, streamJsonlRecords, streamTextLines, walkFiles, within,
} from '../safe-fs.js';
import type { ReadStats } from '../safe-fs.js';
import { stageSqliteReadOnly } from '../sqlite-stage.js';
import { parseWindows } from '../time-window.js';
import { mapToolName } from '../tool-map.js';

export type Row = Record<string, unknown>;
export const obj = (value: unknown): Row => value !== null && typeof value === 'object' && !Array.isArray(value) ? value as Row : {};
export const str = (...values: unknown[]) => values.find((value): value is string => typeof value === 'string' && value.length > 0);
export const arr = (value: unknown): unknown[] => Array.isArray(value) ? value : [];
export const count = (value: unknown): number => typeof value === 'number' && Number.isSafeInteger(value) && value > 0 ? value : 0;
export const hasCounts = (value: Row, fields: string[]) => fields.some(field => typeof value[field] === 'number' && Number.isSafeInteger(value[field]) && value[field] >= 0);
export const segments = (path: string) => path.toLowerCase().split(/[\\/]/);
/** Copies the listed own keys of a parsed record (used to slim records in parse threads). */
export function pick(source: Row, keys: readonly string[], into: Row = {}): Row {
  for (const key of keys) if (Object.hasOwn(source, key)) into[key] = source[key];
  return into;
}

export function parseJson(value: unknown): unknown {
  if (value instanceof Uint8Array) {
    try { value = new TextDecoder('utf-8', { fatal: true }).decode(value); } catch { return undefined; }
  }
  if (typeof value !== 'string') return value;
  try { return JSON.parse(value) as unknown; } catch { return undefined; }
}

export function timestamp(...values: unknown[]): number | undefined {
  for (const value of values) {
    let ts = NaN;
    if (typeof value === 'number') {
      if (Number.isFinite(value)) {
        ts = Math.abs(value) < 1e11 ? value * 1000 : value;
      }
    } else if (typeof value === 'string') {
      const trimmed = value.trim();
      if (/^\d{4}-\d\d-\d\d[T ]/.test(trimmed)) {
        const normalized = trimmed[10] === 'T' ? trimmed : trimmed.replace(
          /^(\d{4}-\d\d-\d\d) (\d\d:\d\d:\d\d(?:\.\d+)?)\s*([+-]\d\d:?\d\d|Z)?$/i,
          '$1T$2$3',
        );
        ts = Date.parse(normalized);
      }
    }
    if (Number.isFinite(ts) && Math.abs(ts) <= 8.64e15) return ts;
  }
  return undefined;
}

type DiscoverOptions = Parameters<HarnessAdapter['discover']>[0];

/**
 * Profile folders of one harness in the home directory: the one an env var names, the default (`.claude`), and
 * sibling profiles such as `.claude_second` or `.claude-work` that wrappers create with CLAUDE_CONFIG_DIR or
 * CODEX_HOME. Only directory names in the home folder are listed here; nothing inside them is read.
 * The same folder reached twice (through the env var or a link) is kept once, by its real path.
 */
export function profileDirs(homeDir: string, base: string, fromEnv?: string): string[] {
  const found = [fromEnv, join(homeDir, base)];
  const prefix = base.toLowerCase();
  try {
    for (const entry of readdirSync(homeDir, { withFileTypes: true })) {
      const name = entry.name.toLowerCase();
      if (!entry.isDirectory() || name.length > prefix.length + 40 || !name.startsWith(prefix)) continue;
      const rest = name.slice(prefix.length);
      if (/^[-_.][a-z0-9][a-z0-9_.-]*$/.test(rest) && !/\.(json|bak|old|tmp|lock)$/.test(rest)) found.push(join(homeDir, entry.name));
    }
  } catch {
    // An unreadable home folder leaves the env var and the default.
  }
  const seen = new Set<string>();
  return found.filter((dir): dir is string => {
    if (!dir) return false;
    let key = dir.toLowerCase();
    try { key = realpathSync.native(dir).toLowerCase(); } catch { /* missing: kept, discovery skips it */ }
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}
export type Matcher = (path: string, root: string) => boolean;
type SourceLocation = CandidateLocation & { sourceFiles?: string[]; walkLimited?: boolean };
type AdapterSpec = Omit<HarnessAdapter, 'discover' | 'parse' | 'version'> & {
  roots: (options: DiscoverOptions) => string[];
  matches: Matcher;
  configuredMatch?: (path: string, root: string, options: DiscoverOptions) => boolean;
  parse: (state: ParseState, files: string[]) => Promise<void>;
};

export function defineAdapter(spec: AdapterSpec): HarnessAdapter {
  const version = '1.0.0';
  return {
    id: spec.id, displayName: spec.displayName, tier: spec.tier, version, defaultRetentionDays: spec.defaultRetentionDays,
    async discover(options) {
      const locations: SourceLocation[] = [];
      for (const root of new Set(options.customInputDir ? [options.customInputDir] : spec.roots(options))) {
        const { files, limited } = await walkFiles(root, path => spec.matches(path, root) ||
          (!options.customInputDir && Boolean(spec.configuredMatch?.(path, root, options))));
        if (!files.length) continue;
        const canonicalPath = (await safePath(root)).path;
        let earliestMtimeMs = Infinity;
        let latestMtimeMs = -Infinity;
        let totalBytes = 0;
        let hasSqlite = false;
        let hasWal = false;
        for (const entry of files) {
          earliestMtimeMs = Math.min(earliestMtimeMs, Number(entry.stat.mtimeMs));
          latestMtimeMs = Math.max(latestMtimeMs, Number(entry.stat.mtimeMs));
          totalBytes += Number(entry.stat.size);
          if (!isSqlite(spec.id, entry.path)) continue;
          hasSqlite = true;
          try {
            const wal = await safePath(entry.path + '-wal', dirname(entry.path));
            if (wal.stat.isFile()) {
              hasWal = true;
              totalBytes += Number(wal.stat.size);
            }
          } catch {
            // A missing or unsafe sidecar is assessed again during staging.
          }
        }
        const notes: string[] = [];
        if (hasWal) notes.push('SQLite WAL sidecar present');
        if (limited) notes.push('Discovery reached its directory scan limit');
        if (spec.defaultRetentionDays) notes.push(`${spec.defaultRetentionDays}-day default retention may limit history`);
        locations.push({
          candidateId: '', channelLabel: '', harness: spec.id, displayName: spec.displayName, tier: spec.tier,
          canonicalPath, fileCount: files.length, totalBytes, earliestMtimeMs, latestMtimeMs,
          snapshotMethod: hasWal ? 'sqlite-wal-pair-copy' : hasSqlite ? 'sqlite-quiescent-copy' : 'stream-readonly',
          notes, hasCredentialRiskWarning: hasSqlite,
          sourceFiles: files.map(file => file.path), walkLimited: limited,
        });
      }
      return locations;
    },
    async parse(ctx) {
      const state = new ParseState(ctx, version, spec.defaultRetentionDays);
      const root = ctx.candidate.canonicalPath;
      await safePath(root);
      const source = ctx.candidate as SourceLocation;
      const walking = source.sourceFiles ? undefined : await walkFiles(root, path => spec.matches(path, root), ctx.signal);
      const files = source.sourceFiles ?? walking?.files.map(file => file.path) ?? [];
      if (files.some(path => !within(root, path))) throw new IngestError('UNSAFE_PATH');
      state.result.summary.filesSeen = files.length;
      if (source.walkLimited || walking?.limited) state.result.summary.failureCodes.push('WALK_LIMIT');
      if (!files.length) state.result.summary.failureCodes.push('NO_SOURCE_FILES');
      state.plannedFiles = files;
      await spec.parse(state, files);
      state.progress();
      return state.finish();
    },
  };
}

function isSqlite(harness: HarnessAdapter['id'], path: string) {
  return harness === 'cursor-ide' || (harness === 'opencode' && !/\.json$/i.test(path));
}

export function ideUserRoot(product: string, { homeDir, env, platform }: DiscoverOptions) {
  if (platform === 'win32') return join(env.APPDATA || join(homeDir, 'AppData', 'Roaming'), product, 'User');
  if (platform === 'darwin') return join(homeDir, 'Library', 'Application Support', product, 'User');
  return join(env.XDG_CONFIG_HOME || join(homeDir, '.config'), product, 'User');
}

export function emptyCapabilities(): CapabilityMatrix {
  return {
    humanPromptTimestamps: 'absent', agentRequestTimestamps: 'absent', tokenBreakdown: 'absent',
    cacheTokens: 'absent', reasoningTokens: 'absent', modelIds: 'absent', toolNames: 'absent',
    toolErrors: 'absent', subagentSpawns: 'absent', compactions: 'absent', interrupts: 'absent',
  };
}

export function emptyResult(candidate: CandidateLocation, adapterVersion: string): AdapterParseResult {
  return {
    sessions: [], humanPrompts: [], agentRequests: [], toolCalls: [], compactions: [], interrupts: [],
    summary: {
      candidateId: candidate.candidateId, harness: candidate.harness, displayName: candidate.displayName,
      adapterVersion, snapshotMethod: candidate.snapshotMethod, filesSeen: 0, filesOk: 0, filesQuarantined: 0,
      linesSeen: 0, linesSkipped: 0, bytesRead: 0, earliestEventTsMs: null, latestEventTsMs: null,
      likelyRetentionTruncated: false, capabilities: emptyCapabilities(), failureCodes: [],
    },
  };
}

const providers = new Set(['anthropic', 'openai', 'google', 'deepseek', 'openrouter', 'azure', 'amazon-bedrock',
  'bedrock', 'vertex', 'xai', 'groq', 'mistral', 'ollama', 'together', 'qwen', 'zai', 'github-copilot']);
const publicModelIds = [
  /^claude-(?:(?:opus|sonnet|haiku)-\d+(?:[.-]\d)?|\d+(?:[.-]\d)?-(?:opus|sonnet|haiku))(?:-20\d{6}|-latest|-1m)*$/,
  /^gpt-(?:\d+(?:\.\d+)?o?|oss-\d+b)(?:-(?:codex|spark|max|mini|nano|sol|astra|terra|luna|pro|chat|latest|preview|20\d{2}-\d\d-\d\d))*$/,
  /^(?:codex-mini|o[134])(?:-(?:mini|high|medium|low|preview|pro|latest|20\d{2}-\d\d-\d\d))*$/,
  /^gemini-\d(?:\.\d+)?-(?:pro|flash-lite|flash|neon)(?:-(?:preview|exp|latest|\d{2}-\d{2}|\d{3}))*$/,
  /^deepseek-(?:v\d(?:\.\d+)?|r\d|chat|reasoner|flash)(?:-(?:exp|pro|flash|speciale|\d{4}))*$/,
  /^grok-\d(?:\.\d+)?(?:-(?:mini|fast|reasoning|non-reasoning|beta|\d{4}))*$/,
  /^(?:qwen\d(?:\.\d+)?|llama-?\d(?:\.\d+)?|mistral-(?:small|medium|large))(?:-(?:coder|instruct|thinking|\d+(?:\.\d+)?b|latest|\d{4}))*$/,
];

function modelMetadata(model: unknown, provider: unknown) {
  const candidate = typeof model === 'string' && model.length <= 120 ? model.toLowerCase().trim()
    .replace(/^openrouter\//, '')
    .replace(/^(?:models\/|(?:anthropic|openai|google|deepseek|together|meta-llama|qwen|x-ai|mistralai)\/)/, '')
    .replace(/^(?:(?:us|eu|apac|global)\.)?anthropic\./, '')
    .replace(/-v\d+:\d+$/, '')
    .replace(/@(20\d{6})$/, '-$1')
    .replace(/\[1m\]$/, '-1m') : '';
  // Public model families are recognized explicitly. Local aliases can contain private names.
  const modelId = publicModelIds.some(pattern => pattern.test(candidate)) ? candidate : 'unknown';
  const family = modelId.match(/claude-(?:\d+(?:[.-]\d+)?-)?(opus|sonnet|haiku)/)?.[1]
    ?? modelId.match(/gemini-\d(?:\.\d+)?-(pro|flash|neon)/)?.[1];
  const modelFamily = family ? `${modelId.split('-')[0]}-${family}` : /codex/.test(modelId) ? 'gpt-codex' :
    /-(?:sol|astra|terra|luna)(?:-|$)/.test(modelId) ? `gpt-${modelId.match(/-(sol|astra|terra|luna)(?:-|$)/)?.[1]}` :
      /^gpt-\d/.test(modelId) ? modelId.match(/^gpt-\d+/)![0] : modelId.split('-')[0]!;
  const inferred = modelId.startsWith('claude-') ? 'anthropic' :
    modelId.startsWith('gemini-') ? 'google' :
    modelId.startsWith('gpt-oss-') ? 'together' :
    /^(gpt-|codex-|o[134])/.test(modelId) ? 'openai' :
    modelId.startsWith('deepseek-') ? 'deepseek' : 'unknown';
  const normalizedProvider = typeof provider === 'string' ? provider.trim().toLowerCase() : '';
  return { modelId, modelFamily, provider: providers.has(normalizedProvider) ? normalizedProvider : inferred };
}

type Tokens = Pick<NormalizedAgentRequest, 'inputUncached' | 'cacheRead' | 'cacheWrite5m' | 'cacheWrite1h' | 'output' | 'reasoning'>;
export const tokens = (inputUncached: number, output: number, cacheRead = 0, cacheWrite5m = 0, cacheWrite1h = 0, reasoning = 0): Tokens =>
  ({ inputUncached, output, cacheRead, cacheWrite5m, cacheWrite1h, reasoning });

export const eventKeys = new WeakMap<object, string>();
export const requestQualities = new WeakMap<NormalizedAgentRequest, number>();
export const requestGroups = new WeakMap<NormalizedAgentRequest, string>();
export const sessionWindows = new WeakMap<NormalizedSession, { start: number; end: number }>();
type EventList = 'humanPrompts' | 'agentRequests' | 'toolCalls' | 'compactions' | 'interrupts';

export class ParseState {
  readonly result: AdapterParseResult;
  readonly sessions = new Map<string, NormalizedSession>();
  readonly requests = new Map<string, { event: NormalizedAgentRequest; quality: number }>();
  readonly seen = new Set<string>();
  private readonly toolEvents = new Map<string, AdapterParseResult['toolCalls'][number]>();
  private readonly sessionIds = new Map<string, string>();
  private readonly projectHmacs = new Map<string, string>();
  private unknownModels = false;
  private unknownToolErrors = false;
  private lastProgressMs = -Infinity;
  private completedBytes = 0;
  private streamedFileBytes = 0;

  constructor(readonly ctx: AdapterParseContext, version: string, readonly retentionDays: number | null) {
    this.result = emptyResult(ctx.candidate, version);
  }

  get harness() { return this.ctx.candidate.harness; }
  get summary() { return this.result.summary; }
  get capabilities() { return this.summary.capabilities; }

  observed(ts: number) {
    const window = parseWindows.get(this.ctx);
    return !window || (ts >= window.start && ts < window.end);
  }

  opaque(...parts: string[]) {
    return createHmac('sha256', this.ctx.hmacSecret).update(JSON.stringify([this.harness, ...parts])).digest('hex').slice(0, 32);
  }

  private sessionIdFor(key: string): string {
    let id = this.sessionIds.get(key);
    if (id === undefined) {
      id = this.opaque('session', key);
      this.sessionIds.set(key, id);
    }
    return id;
  }

  private projectHmacFor(cwd: string): string {
    let hmac = this.projectHmacs.get(cwd);
    if (hmac === undefined) {
      // R2: the project folder the metadata already knows also vetoes open vocabulary (content mode only).
      this.ctx.content?.identifiers(cwd, 'path');
      hmac = hmacProjectId(cwd, this.ctx.hmacSecret);
      this.projectHmacs.set(cwd, hmac);
    }
    return hmac;
  }

  session(key: string, tsMs: number | undefined, cwd?: string, isSubagent = false, parent?: string) {
    if (tsMs === undefined) return;
    const prior = this.sessions.get(key);
    if (prior) {
      prior.startTsMs = Math.min(tsMs, prior.startTsMs);
      prior.endTsMs = Math.max(tsMs, prior.endTsMs);
      if (cwd) prior.projectHmac = this.projectHmacFor(cwd);
      if (isSubagent) prior.isSubagent = true;
      if (parent && parent !== key) prior.parentSessionId = this.sessionIdFor(parent);
      this.addToWindow(prior, tsMs);
      return;
    }
    const session: NormalizedSession = {
      sessionId: this.sessionIdFor(key), harness: this.harness,
      projectHmac: cwd ? this.projectHmacFor(cwd) : '',
      startTsMs: tsMs, endTsMs: tsMs, isSubagent, sourceCandidateId: this.ctx.candidate.candidateId,
    };
    if (parent && parent !== key) session.parentSessionId = this.sessionIdFor(parent);
    this.sessions.set(key, session);
    this.addToWindow(session, tsMs);
  }

  private addToWindow(session: NormalizedSession, ts: number) {
    if (!this.observed(ts)) return;
    const previous = sessionWindows.get(session);
    if (previous) {
      previous.start = Math.min(previous.start, ts);
      previous.end = Math.max(previous.end, ts);
    } else {
      sessionWindows.set(session, { start: ts, end: ts });
    }
  }

  private event<T extends EventList>(list: T, key: string, event: AdapterParseResult[T][number]) {
    const opaque = this.opaque(list, key);
    if (this.seen.has(opaque)) return;
    this.seen.add(opaque);
    if (this.ctx.crossCandidateEvents !== false) eventKeys.set(event, opaque);
    (this.result[list] as Array<typeof event>).push(event);
  }

  private base(session: string, tsMs: number) {
    this.session(session, tsMs);
    return { sessionId: this.sessionIdFor(session), harness: this.harness, tsMs };
  }

  content(role: ContentRole, session: string, tsMs: number, eventKey: string, text: SourceText, sharedKey = false) {
    const sink = this.ctx.content;
    if (!sink || !this.observed(tsMs) || (role === 'user' && this.sessions.get(session)?.isSubagent)) return;
    if (text === null) sink.skip();
    else if (typeof text === 'string' && text) {
      if (role === 'user' && INJECTED_USER_TEXT.test(normalizeContentText(text.slice(0, 512)))) return;
      sink.add(role, this.sessionIdFor(session), tsMs, JSON.stringify([role, sharedKey ? null : session, eventKey]), text);
    }
  }

  prompt(session: string, ts: number, id: string) {
    if (this.observed(ts)) this.capabilities.humanPromptTimestamps = 'present';
    this.event('humanPrompts', JSON.stringify([session, id]), this.base(session, ts));
  }

  request(session: string, ts: number, key: string, usage: Tokens, options: {
    model?: unknown; provider?: unknown; cache?: boolean; reasoning?: boolean; quality?: number;
    coverageGroup?: string; contextFill?: boolean;
  } = {}) {
    const metadata = modelMetadata(options.model, options.provider);
    if (this.observed(ts)) {
      this.capabilities.agentRequestTimestamps = 'present';
      this.capabilities.tokenBreakdown = 'present';
      if (options.cache) this.capabilities.cacheTokens = 'present';
      if (options.reasoning) this.capabilities.reasoningTokens = 'present';
      if (metadata.modelId !== 'unknown') this.capabilities.modelIds = 'present';
      else this.unknownModels = true;
    }
    const dedupeKey = this.opaque('request', key);
    const event: NormalizedAgentRequest = {
      ...this.base(session, ts), ...metadata, ...usage, dedupeKey,
      isSubagent: this.sessions.get(session)?.isSubagent ?? false,
    };
    if (options.contextFill !== false) {
      event.contextFillTokens = usage.inputUncached + usage.cacheRead + usage.cacheWrite5m + usage.cacheWrite1h;
    }
    const quality = options.quality ?? 0;
    requestQualities.set(event, quality);
    if (options.coverageGroup) requestGroups.set(event, this.opaque('request-group', options.coverageGroup));
    const prior = this.requests.get(dedupeKey);
    if (!prior || quality > prior.quality || (quality === prior.quality && usage.output > prior.event.output)) {
      this.requests.set(dedupeKey, { quality, event });
    }
  }

  tool(session: string, ts: number, id: string, name: unknown, isError: boolean | null = null) {
    const mapped = mapToolName(name);
    if (this.observed(ts)) {
      if (typeof name === 'string') this.capabilities.toolNames = 'present';
      if (mapped.isSubagentSpawn) this.capabilities.subagentSpawns = 'present';
      if (isError === null) this.unknownToolErrors = true;
      else this.capabilities.toolErrors = 'present';
    }
    const key = JSON.stringify([session, id]);
    const prior = this.toolEvents.get(key);
    if (prior) {
      if (isError !== null && prior.isError === null) prior.isError = isError;
      return;
    }
    const event = { ...this.base(session, ts), ...mapped, isError };
    this.toolEvents.set(key, event);
    this.event('toolCalls', key, event);
  }

  compact(session: string, ts: number, id: string, trigger: unknown) {
    if (this.observed(ts)) this.capabilities.compactions = 'present';
    this.event('compactions', JSON.stringify([session, id]), {
      ...this.base(session, ts), trigger: trigger === 'auto' || trigger === 'manual' ? trigger : 'unknown',
    });
  }

  interrupt(session: string, ts: number, id: string) {
    if (this.observed(ts)) this.capabilities.interrupts = 'present';
    this.event('interrupts', JSON.stringify([session, id]), this.base(session, ts));
  }

  /** R2: path words in tool arguments feed the open-vocabulary veto. Content mode only; never counted or stored. */
  identifiers(value: unknown) {
    const sink = this.ctx.content;
    if (sink) toolArgumentText(value, (text, kind) => sink.identifiers(text, kind));
  }

  async file(path: string, parse: (add: (stats: Partial<ReadStats>) => void) => Promise<void>) {
    this.ctx.signal?.throwIfAborted();
    // R2: session and project folder names inside the recorder root (for example Claude's encoded project folders).
    if (this.ctx.content) this.ctx.content.identifiers(relative(this.ctx.candidate.canonicalPath, dirname(path)), 'path');
    const previousBytes = this.summary.bytesRead;
    try {
      await parse(stats => {
        this.summary.bytesRead += stats.bytesRead ?? 0;
        this.summary.linesSeen += stats.linesSeen ?? 0;
        this.summary.linesSkipped += stats.linesSkipped ?? 0;
      });
      this.summary.filesOk++;
    } catch (error) {
      if (this.ctx.signal?.aborted) throw error;
      this.summary.filesQuarantined++;
      if (error instanceof IngestError) this.summary.bytesRead += error.bytesRead;
      const code = error instanceof IngestError ? error.code : 'PARSE_FAILED';
      if (!this.summary.failureCodes.includes(code)) this.summary.failureCodes.push(code);
    }
    this.completedBytes += Math.max(this.streamedFileBytes, this.summary.bytesRead - previousBytes);
    this.streamedFileBytes = 0;
    this.progress();
  }

  progress(fileBytes = 0) {
    if (!this.ctx.onProgress) return;
    this.lastProgressMs = performance.now();
    const { filesOk, filesQuarantined, filesSeen } = this.summary;
    const { humanPrompts, toolCalls, compactions, interrupts } = this.result;
    this.ctx.onProgress(filesOk + filesQuarantined, filesSeen,
      humanPrompts.length + toolCalls.length + compactions.length + interrupts.length + this.requests.size,
      this.completedBytes + fileBytes);
  }

  private lineOptions() {
    return {
      root: this.ctx.candidate.canonicalPath, signal: this.ctx.signal,
      onBytesProcessed: this.ctx.onProgress && ((bytes: number) => {
        this.streamedFileBytes = bytes;
        if (performance.now() - this.lastProgressMs >= 250) this.progress(bytes);
      }),
    };
  }

  /** The adapter's files in the order parse() reads them, so a parse pool can work ahead. */
  plannedFiles: readonly string[] = [];
  private plannedIndex?: Map<string, number>;

  jsonl(path: string, visit: (row: Row, ordinal: number) => void) {
    const pool = this.ctx.parsePool;
    if (pool?.handles(this.harness)) {
      const root = this.ctx.candidate.canonicalPath;
      const content = Boolean(this.ctx.content);
      this.plannedIndex ??= new Map(this.plannedFiles.map((file, index) => [file, index]));
      const at = this.plannedIndex.get(path);
      pool.prefetch(path, root, this.harness, content);
      if (at !== undefined) {
        for (const next of this.plannedFiles.slice(at + 1, at + 1 + pool.threads)) pool.prefetch(next, root, this.harness, content);
      }
      return this.file(path, async add => add(await pool.consume(path, root, this.harness, content,
        (value, ordinal) => visit(obj(value), ordinal), this.lineOptions().onBytesProcessed, this.ctx.signal)));
    }
    return this.file(path, async add => add(await streamJsonlRecords(path, {
      ...this.lineOptions(),
      onRecord: (value, ordinal) => visit(obj(value), ordinal),
    })));
  }

  json(path: string, visit: (value: unknown) => void) {
    return this.file(path, async add => {
      const { value, bytesRead } = await readBoundedJson(path, this.ctx.candidate.canonicalPath, this.ctx.signal);
      add({ bytesRead });
      visit(value);
    });
  }

  text(path: string, visit: (line: string) => void) {
    return this.file(path, async add => add(await streamTextLines(path, this.lineOptions(), visit)));
  }

  sqlite(path: string, visit: (path: string) => void) {
    return this.file(path, async add => {
      const stage = await stageSqliteReadOnly(path, this.ctx.stagingDir, this.ctx.signal);
      add({ bytesRead: stage.bytesRead });
      if (stage.hasWal) this.summary.snapshotMethod = 'sqlite-wal-pair-copy';
      try { visit(stage.stagedPath); } finally { await stage.cleanup(); }
    });
  }

  finish() {
    this.result.sessions = [...this.sessions.values()];
    this.result.agentRequests = [...this.requests.values()].map(row => row.event);
    const subagents = new Set(this.result.sessions.filter(session => session.isSubagent).map(session => session.sessionId));
    for (const request of this.result.agentRequests) if (subagents.has(request.sessionId)) request.isSubagent = true;
    if (this.unknownModels && this.capabilities.modelIds === 'present') this.capabilities.modelIds = 'partial';
    if (this.unknownToolErrors && this.capabilities.toolErrors === 'present') this.capabilities.toolErrors = 'partial';
    for (const session of this.result.sessions) {
      this.summary.earliestEventTsMs = Math.min(this.summary.earliestEventTsMs ?? Infinity, session.startTsMs);
      this.summary.latestEventTsMs = Math.max(this.summary.latestEventTsMs ?? -Infinity, session.endTsMs);
    }
    const { earliestEventTsMs, latestEventTsMs } = this.summary;
    if (this.retentionDays && earliestEventTsMs !== null && latestEventTsMs !== null) {
      const day = 86_400_000;
      const maxAge = this.retentionDays * day;
      if (latestEventTsMs - earliestEventTsMs <= maxAge + day && Math.abs(Date.now() - earliestEventTsMs - maxAge) <= 7 * day) {
        this.summary.likelyRetentionTruncated = true;
        this.summary.retentionNote = `Observed history starts near the ${this.retentionDays}-day default retention cutoff.`;
      }
    }
    return this.result;
  }
}

export const fileSession = (path: string) => basename(path).replace(/\.[^.]+$/, '');
