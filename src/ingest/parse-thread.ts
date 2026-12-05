// A parse thread: reads one JSONL file at a time with the same safe reader as the main thread, parses each line and
// slims it to the fields its adapter reads, then posts the records back in batches. The adapter itself still runs on
// the ingest worker's main thread, in file order, so parsing in parallel never changes what it sees.
import { parentPort } from 'node:worker_threads';
import { slimClaudeRecord } from './adapters/claude-code.js';
import { slimCodexRecord } from './adapters/codex-cli.js';
import { IngestError, streamJsonlRecords } from './safe-fs.js';
import type { ReadStats } from './safe-fs.js';

export const SLIMMERS: Partial<Record<string, (record: unknown, content: boolean) => unknown>> = {
  'claude-code': slimClaudeRecord,
  'codex-cli': slimCodexRecord,
};

export interface ParseJob { id: number; path: string; root: string; harness: string; content: boolean }
export type ParseReply =
  | { id: number; kind: 'rows'; rows: unknown[]; ordinals: number[]; bytes: number }
  | { id: number; kind: 'done'; stats: ReadStats }
  | { id: number; kind: 'error'; code: string; bytesRead: number; ingest: boolean };

const BATCH_ROWS = 4096;
const BATCH_BYTES = 4 * 1024 * 1024;

parentPort?.on('message', (job: ParseJob) => {
  void (async () => {
    const slim = SLIMMERS[job.harness] ?? ((record: unknown) => record);
    let rows: unknown[] = [];
    let ordinals: number[] = [];
    let flushedAt = 0;
    const flush = (bytes: number) => {
      parentPort!.postMessage({ id: job.id, kind: 'rows', rows, ordinals, bytes } satisfies ParseReply);
      rows = [];
      ordinals = [];
      flushedAt = bytes;
    };
    try {
      const stats = await streamJsonlRecords(job.path, {
        root: job.root,
        onRecord: (record, ordinal) => {
          rows.push(slim(record, job.content));
          ordinals.push(ordinal);
        },
        onBytesProcessed: bytes => {
          if (rows.length >= BATCH_ROWS || bytes - flushedAt >= BATCH_BYTES) flush(bytes);
        },
      });
      flush(stats.bytesRead);
      parentPort!.postMessage({ id: job.id, kind: 'done', stats } satisfies ParseReply);
    } catch (error) {
      // Rows read before the failure are still delivered, as the single-threaded reader visits them before throwing.
      if (rows.length) flush(flushedAt);
      const ingest = error instanceof IngestError;
      parentPort!.postMessage({
        id: job.id, kind: 'error', ingest, code: ingest ? error.code : 'PARSE_FAILED', bytesRead: ingest ? error.bytesRead : 0,
      } satisfies ParseReply);
    }
  })();
});
