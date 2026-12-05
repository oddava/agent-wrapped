import { ContentAnalyzer } from '../analytics/content/analyzer.js';
import type {
  TerminalSourceEntry,
  WrappedReport,
} from '../report/types.js';
import { validateWrappedReport } from '../report/validators.js';
import { buildWrappedReport } from '../analytics/report-builder.js';
import { ingestApprovedCandidates } from './pipeline.js';
import type { IngestProgress } from './pipeline.js';
import type { CandidateLocation } from './types.js';
import { reviewTerminalPhrases } from '../cli/terminal.js';
import type { ReviewedPhrases } from '../cli/phrase-review.js';

export type WorkerInboundMessage =
  | {
      tag: 'run-ingest';
      locations: CandidateLocation[];
      approvedCandidateIds: string[];
      year: number;
      timezone: string;
      stagingDir?: string;
      investigatorInitials?: string;
      content?: true;
      previewContentLexicons?: true;
      reviewPrivatePhrases?: true;
      /** Content consent was given but an earlier content pass failed; this run is the metadata fallback. */
      contentAttempted?: true;
    }
  | { tag: 'cancel' };

export type WorkerOutboundMessage =
  | { tag: 'progress'; progress: IngestProgress }
  | { tag: 'review-ready' }
  | { tag: 'result'; report: WrappedReport; terminalLedger: TerminalSourceEntry[]; reviewed?: ReviewedPhrases }
  | { tag: 'error'; code: string };

const controller = new AbortController();
let finished = false;

// R1/R9: the parent died, the IPC channel closed, or a signal arrived. Abort the scan or the phrase review (which
// restores raw mode and the main screen buffer on abort), then make sure an orphaned worker cannot linger.
function abandon(code: number): void {
  if (finished) return;
  controller.abort(new Error('SCAN_CANCELLED'));
  setTimeout(() => process.exit(code), 1_000).unref();
}
process.on('disconnect', () => abandon(1));
for (const name of ['SIGTERM', 'SIGINT', 'SIGHUP'] as const) process.on(name, () => abandon(130));

// process.send only queues the write. Await it before disconnecting: a large result still in the pipe buffer is
// dropped by process.disconnect(), and the parent sees a clean exit with no result (WORKER_NO_RESULT, issue #2).
function send(message: WorkerOutboundMessage): Promise<void> {
  return new Promise((resolve) => {
    if (typeof process.send === 'function' && process.connected) {
      process.send(message, () => resolve());
    } else {
      resolve();
    }
  });
}

process.on('message', (raw: unknown) => {
  if (typeof raw !== 'object' || raw === null || !('tag' in raw)) return;
  const msg = raw as WorkerInboundMessage;
  if (msg.tag === 'cancel') {
    controller.abort(new Error('SCAN_CANCELLED'));
    return;
  }
  if (msg.tag !== 'run-ingest') return;

  void (async () => {
    try {
      let content: ContentAnalyzer | undefined;
      try {
        if (msg.content) content = new ContentAnalyzer({ timezone: msg.timezone, previewLexicons: msg.previewContentLexicons === true });
      } catch {
        // Metadata can be built even when the optional analyzer cannot start.
      }
      const { dataset, terminalLedger } = await ingestApprovedCandidates({
        locations: msg.locations,
        approvedCandidateIds: msg.approvedCandidateIds,
        year: msg.year,
        timezone: msg.timezone,
        stagingDir: msg.stagingDir,
        content,
        signal: controller.signal,
        onProgress: (progress) => {
          void send({ tag: 'progress', progress });
        },
      });
      controller.signal.throwIfAborted();
      const options = { investigatorInitials: msg.investigatorInitials };
      let report: WrappedReport | undefined;
      if (content) {
        try { report = validateWrappedReport(buildWrappedReport(dataset, { ...options, content })); }
        catch { /* Fall back to the metadata already recovered by this scan. */ }
      }
      if (!report) {
        const attempted = msg.content === true || msg.contentAttempted === true;
        report = validateWrappedReport(buildWrappedReport(dataset, { ...options, ...(attempted ? { contentAttempted: true } : {}) }));
        if (attempted) report.receipt.contentNote = 'CONTENT_ANALYSIS_UNAVAILABLE';
      }
      let reviewed: ReviewedPhrases | undefined;
      if (msg.reviewPrivatePhrases && report.content) {
        void send({ tag: 'review-ready' });
        reviewed = await reviewTerminalPhrases(report, { signal: controller.signal });
      }
      if (report.content) delete report.content.private;
      await send({ tag: 'result', report, terminalLedger, ...(reviewed ? { reviewed } : {}) });
      process.exitCode = 0;
    } catch (error) {
      const code =
        controller.signal.aborted
          ? 'SCAN_CANCELLED'
          : error instanceof Error && /^[A-Z0-9_]{3,64}$/.test(error.message)
            ? error.message
            : 'INGEST_FAILED';
      await send({ tag: 'error', code });
      process.exitCode = 1;
    } finally {
      finished = true;
      if (process.connected) {
        process.disconnect();
      }
    }
  })();
});
