// Parses upcoming JSONL files on worker threads while the adapter reads the current one. Decoding and JSON.parse of
// multi-megabyte tool output is most of a large scan; spreading it over a few threads and slimming each record to
// what its adapter reads leaves the main thread with only the adapter's own work.
import { availableParallelism } from 'node:os';
import { Worker } from 'node:worker_threads';
import { SLIMMERS } from './parse-thread.js';
import type { ParseJob, ParseReply } from './parse-thread.js';
import { IngestError } from './safe-fs.js';
import type { ReadStats } from './safe-fs.js';
import type { ParsePool } from './types.js';

/** Below this many bytes of poolable logs, starting threads costs more than it saves. */
const MIN_POOLED_BYTES = 32 * 1024 * 1024;
const MAX_THREADS = 8;

interface Job extends ParseJob {
  replies: ParseReply[];
  wake?: () => void;
  /** The adapter stopped reading this file (it threw): later rows are dropped instead of buffered. */
  dropped?: boolean;
}

export class JsonlParsePool implements ParsePool {
  private readonly workers = new Set<Worker>();
  private readonly idle: Worker[] = [];
  private readonly running = new Map<Worker, Job>();
  private readonly waiting: Job[] = [];
  private readonly jobs = new Map<string, Job>();
  private nextId = 1;
  private closed = false;

  constructor(readonly threads: number) {}

  /** Threads for a scan of this many poolable bytes (0: parse on the main thread). */
  static threadsFor(pooledBytes: number): number {
    return pooledBytes < MIN_POOLED_BYTES ? 0 : Math.max(1, Math.min(MAX_THREADS, availableParallelism() - 1));
  }

  static handles(harness: string): boolean {
    return Object.hasOwn(SLIMMERS, harness);
  }

  handles(harness: string): boolean {
    return JsonlParsePool.handles(harness);
  }

  /** Queues a file to be parsed ahead of time. Files start in the order they were queued. */
  prefetch(path: string, root: string, harness: string, content: boolean): void {
    if (this.closed || this.jobs.has(path)) return;
    const job: Job = { id: this.nextId++, path, root, harness, content, replies: [] };
    this.jobs.set(path, job);
    this.waiting.push(job);
    this.pump();
  }

  /** Visits a file's slimmed records in line order, as streamJsonlRecords would, and returns its read stats. */
  async consume(path: string, root: string, harness: string, content: boolean, visit: (record: unknown, ordinal: number) => void,
    onBytesProcessed?: (bytes: number) => void, signal?: AbortSignal): Promise<ReadStats> {
    this.prefetch(path, root, harness, content);
    const job = this.jobs.get(path);
    if (!job) throw new IngestError('READ_FAILED');
    this.jobs.delete(path);
    const onAbort = () => job.wake?.();
    signal?.addEventListener('abort', onAbort);
    try {
      for (;;) {
        signal?.throwIfAborted();
        const reply = job.replies.shift();
        if (!reply) {
          await new Promise<void>(resolve => { job.wake = resolve; });
          job.wake = undefined;
          continue;
        }
        if (reply.kind === 'rows') {
          for (let i = 0; i < reply.rows.length; i++) visit(reply.rows[i], reply.ordinals[i]!);
          onBytesProcessed?.(reply.bytes);
        } else if (reply.kind === 'done') {
          return reply.stats;
        } else {
          throw reply.ingest ? new IngestError(reply.code, reply.bytesRead) : new Error(reply.code);
        }
      }
    } finally {
      signal?.removeEventListener('abort', onAbort);
      job.dropped = true;
      job.replies.length = 0;
    }
  }

  async close(): Promise<void> {
    this.closed = true;
    this.waiting.length = 0;
    await Promise.all([...this.workers].map(worker => worker.terminate()));
  }

  private pump() {
    while (!this.closed && this.waiting.length) {
      const worker = this.idle.pop() ?? (this.workers.size < this.threads ? this.spawn() : undefined);
      if (!worker) return;
      const job = this.waiting.shift()!;
      this.running.set(worker, job);
      const { id, path, root, harness, content } = job;
      worker.postMessage({ id, path, root, harness, content } satisfies ParseJob);
    }
  }

  private spawn(): Worker {
    const worker = new Worker(new URL('./parse-thread.js', import.meta.url));
    this.workers.add(worker);
    worker.on('message', (reply: ParseReply) => {
      const job = this.running.get(worker);
      if (!job || job.id !== reply.id) return;
      if (!job.dropped) job.replies.push(reply);
      if (reply.kind !== 'rows') {
        this.running.delete(worker);
        this.idle.push(worker);
        this.pump();
      }
      job.wake?.();
    });
    const lost = () => {
      if (!this.workers.delete(worker)) return;
      const index = this.idle.indexOf(worker);
      if (index >= 0) this.idle.splice(index, 1);
      const job = this.running.get(worker);
      this.running.delete(worker);
      if (job) {
        job.replies.push({ id: job.id, kind: 'error', ingest: false, code: 'PARSE_FAILED', bytesRead: 0 });
        job.wake?.();
      }
      this.pump();
    };
    worker.on('error', lost);
    worker.on('exit', lost);
    return worker;
  }
}
