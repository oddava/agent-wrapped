import { contentSink } from './content-sink.js';
import type { ContentAnalyzer } from '../analytics/content/analyzer.js';
import { randomBytes } from 'node:crypto';
import { promises as fs } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { ApiStatusResponse, TerminalSourceEntry } from '../report/types.js';
import { getAdapter } from './adapters/index.js';
import { emptyResult, eventKeys, requestGroups, requestQualities, sessionWindows } from './adapters/shared.js';
import { JsonlParsePool } from './parse-pool.js';
import { IngestError } from './safe-fs.js';
import { parseTimezones, parseWindows, yearWindow } from './time-window.js';
import type { AdapterParseContext, CandidateLocation, NormalizedAgentRequest, NormalizedDataset, NormalizedSession } from './types.js';

export type IngestProgress = ApiStatusResponse['progress'] & { bytesProcessed: number; bytesTotal: number };

export interface IngestOptions {
  content?: ContentAnalyzer;
  locations: readonly CandidateLocation[];
  approvedCandidateIds: Iterable<string>;
  year: number;
  timezone: string;
  stagingDir?: string;
  onProgress?: (progress: IngestProgress) => void;
  signal?: AbortSignal;
  /** Parse threads for Claude Code and Codex logs. Defaults to a few for large scans; 0 parses on this thread. */
  parseThreads?: number;
}

export async function ingestApprovedCandidates(options: IngestOptions): Promise<{
  dataset: NormalizedDataset; terminalLedger: TerminalSourceEntry[];
}> {
  const { locations, year, timezone, onProgress, signal } = options;
  signal?.throwIfAborted();
  const window = yearWindow(year, timezone);
  const approved = new Set(options.approvedCandidateIds);
  const inWindow = (ts: number) => ts >= window.start && ts < window.end;
  const dataset: NormalizedDataset = {
    year, timezone, sessions: [], humanPrompts: [], agentRequests: [], toolCalls: [],
    compactions: [], interrupts: [], summaries: [],
  };
  const terminalLedger: TerminalSourceEntry[] = [];
  const sessions = new Map<string, NormalizedSession>();
  const requests = new Map<string, NormalizedAgentRequest>();
  const groupOwners = new Map<string, { candidateId: string; quality: number }>();
  const requestOwners = new WeakMap<NormalizedAgentRequest, string>();
  const crossCandidateEvents = locations.filter(location => approved.has(location.candidateId)).length > 1;
  const seenEvents = crossCandidateEvents ? new Set<string>() : undefined;
  const ownsStaging = !options.stagingDir;
  const stagingDir = options.stagingDir
    ? await fs.realpath(options.stagingDir)
    : await fs.mkdtemp(join(await fs.realpath(tmpdir()), 'coauthored-'));
  const hmacSecret = randomBytes(32);
  const contentFor = options.content && contentSink(options.content, hmacSecret, window);
  const pooledBytes = locations.filter(location => approved.has(location.candidateId) && JsonlParsePool.handles(location.harness))
    .reduce((total, location) => total + location.totalBytes, 0);
  const threads = options.parseThreads ?? JsonlParsePool.threadsFor(pooledBytes);
  const parsePool = threads > 0 ? new JsonlParsePool(threads) : undefined;
  try {
    if (ownsStaging) await fs.chmod(stagingDir, 0o700);
    for (const location of locations) {
      signal?.throwIfAborted();
      const { candidateId, harness, displayName, canonicalPath, fileCount, snapshotMethod, channelLabel, totalBytes } = location;
      const ledger: TerminalSourceEntry = {
        candidateId, harness, displayName, canonicalPath, fileCount, snapshotMethod, bytesRead: 0, status: 'skipped',
      };
      terminalLedger.push(ledger);
      if (!approved.has(candidateId)) continue;
      const adapter = getAdapter(harness);
      const reportProgress = onProgress && ((filesDone: number, filesTotal: number, eventsProcessed: number, bytesProcessed: number) => {
        onProgress({ currentHarness: harness, channelLabel, filesDone, filesTotal, eventsProcessed,
          bytesProcessed, bytesTotal: totalBytes, ...(contentFor ? { label: 'Counting words…' as const } : {}) });
      });
      const ctx: AdapterParseContext = {
        candidate: location, hmacSecret, stagingDir, signal, crossCandidateEvents,
        ...(contentFor ? { content: contentFor(harness) } : {}),
        ...(parsePool ? { parsePool } : {}),
        onProgress: reportProgress,
      };
      parseTimezones.set(ctx, timezone);
      parseWindows.set(ctx, window);
      let result;
      try {
        reportProgress?.(0, fileCount, 0, 0);
        result = await adapter.parse(ctx);
      } catch (error) {
        signal?.throwIfAborted();
        result = emptyResult(location, adapter.version);
        result.summary.filesSeen = fileCount;
        result.summary.filesQuarantined = fileCount;
        result.summary.failureCodes.push(error instanceof IngestError ? error.code : 'SOURCE_UNAVAILABLE');
      }
      const { summary } = result;
      ledger.bytesRead = summary.bytesRead;
      ledger.snapshotMethod = summary.snapshotMethod;
      ledger.fileCount = summary.filesSeen;
      ledger.status = summary.failureCodes.length && !summary.filesOk ? 'error' :
        summary.filesQuarantined || summary.linesSkipped || summary.failureCodes.length ? 'partial' : 'ok';
      if (summary.failureCodes[0]) ledger.failureCode = summary.failureCodes[0];
      summary.earliestEventTsMs = null;
      summary.latestEventTsMs = null;
      dataset.summaries.push(summary);
      for (const session of result.sessions) {
        const range = sessionWindows.get(session);
        if (!range) continue;
        summary.earliestEventTsMs = Math.min(summary.earliestEventTsMs ?? Infinity, range.start);
        summary.latestEventTsMs = Math.max(summary.latestEventTsMs ?? -Infinity, range.end);
        const existing = sessions.get(session.sessionId);
        if (existing) {
          existing.startTsMs = Math.min(existing.startTsMs, range.start);
          existing.endTsMs = Math.max(existing.endTsMs, range.end);
          existing.isSubagent ||= session.isSubagent;
          if (!existing.projectHmac) existing.projectHmac = session.projectHmac;
          if (session.parentSessionId) existing.parentSessionId = session.parentSessionId;
        } else {
          sessions.set(session.sessionId, { ...session, startTsMs: range.start, endTsMs: range.end });
        }
      }
      for (const request of result.agentRequests) {
        const prior = requests.get(request.dedupeKey);
        const quality = requestQualities.get(request) ?? 0;
        const previousQuality = prior ? (requestQualities.get(prior) ?? 0) : -1;
        const group = requestGroups.get(request);
        if (group) {
          const owner = groupOwners.get(group);
          if (!owner || quality > owner.quality) groupOwners.set(group, { candidateId, quality });
          if (groupOwners.get(group)?.candidateId !== candidateId) continue;
        }
        if (!prior || quality > previousQuality || (quality === previousQuality && request.output > prior.output)) {
          requests.set(request.dedupeKey, request);
          requestOwners.set(request, candidateId);
        }
      }
      const appendEvents = <T extends { tsMs: number }>(target: T[], events: T[]) => {
        for (const event of events) {
          if (!inWindow(event.tsMs)) continue;
          const key = seenEvents && eventKeys.get(event);
          if (key && seenEvents!.has(key)) continue;
          if (key) seenEvents!.add(key);
          target.push(event);
        }
      };
      appendEvents(dataset.humanPrompts, result.humanPrompts);
      appendEvents(dataset.toolCalls, result.toolCalls);
      appendEvents(dataset.compactions, result.compactions);
      appendEvents(dataset.interrupts, result.interrupts);
    }
    signal?.throwIfAborted();
    dataset.sessions = [...sessions.values()].sort((a, b) => a.startTsMs - b.startTsMs);
    dataset.agentRequests = [...requests.values()].filter(request => {
      const group = requestGroups.get(request);
      return inWindow(request.tsMs) && (!group || groupOwners.get(group)?.candidateId === requestOwners.get(request));
    });
    for (const list of [dataset.humanPrompts, dataset.agentRequests, dataset.toolCalls, dataset.compactions, dataset.interrupts]) {
      list.sort((a, b) => a.tsMs - b.tsMs);
    }
    return { dataset, terminalLedger };
  } finally {
    await parsePool?.close();
    hmacSecret.fill(0);
    if (ownsStaging) {
      await fs.rm(stagingDir, { recursive: true, force: true, maxRetries: 3 });
    } else {
      const children = await fs.readdir(stagingDir).catch(() => [] as string[]);
      await Promise.all(children.map(entry => fs.rm(join(stagingDir, entry), { recursive: true, force: true, maxRetries: 3 })));
    }
  }
}
