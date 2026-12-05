import { createHmac } from 'node:crypto';
import { constants, promises as fs } from 'node:fs';
import type { BigIntStats } from 'node:fs';
import { dirname, isAbsolute, relative, resolve, sep } from 'node:path';

export const MAX_LINE_BYTES = 8 * 1024 * 1024;
// Large reads, one always in flight while the previous chunk is split into lines (see streamLines).
const CHUNK_BYTES = 1024 * 1024;

export class IngestError extends Error {
  constructor(readonly code: string, readonly bytesRead = 0) {
    super(code);
  }
}

export function within(root: string, path: string): boolean {
  const rel = relative(root, path);
  return !isAbsolute(rel) && rel !== '..' && !rel.startsWith(`..${sep}`);
}

async function verifyBelowRoot(target: string, canonicalRoot: string) {
  for (let current = target; current !== canonicalRoot; ) {
    if ((await fs.lstat(current)).isSymbolicLink()) throw new IngestError('UNSAFE_PATH');
    const parent = dirname(current);
    if (parent === current) throw new IngestError('UNSAFE_PATH');
    current = parent;
  }
  const canonical = await fs.realpath(target);
  if (relative(target, canonical) || !within(canonicalRoot, canonical)) {
    throw new IngestError('UNSAFE_PATH');
  }
  const stat = await fs.lstat(canonical, { bigint: true });
  if (!stat.isFile() && !stat.isDirectory()) throw new IngestError('UNSAFE_PATH');
  return { path: canonical, stat };
}

export async function safePath(path: string, root?: string) {
  const absolute = resolve(path);
  if (root !== undefined) {
    const resolvedRoot = resolve(root);
    const canonicalRoot = await fs.realpath(resolvedRoot);
    let rel: string;
    if (within(canonicalRoot, absolute)) {
      rel = relative(canonicalRoot, absolute);
    } else if (within(resolvedRoot, absolute)) {
      rel = relative(resolvedRoot, absolute);
    } else {
      throw new IngestError('UNSAFE_PATH');
    }
    const target = rel ? resolve(canonicalRoot, rel) : canonicalRoot;
    return verifyBelowRoot(target, canonicalRoot);
  }
  if ((await fs.lstat(absolute)).isSymbolicLink()) throw new IngestError('UNSAFE_PATH');
  const canonical = await fs.realpath(absolute);
  const stat = await fs.lstat(canonical, { bigint: true });
  if (!stat.isFile() && !stat.isDirectory()) throw new IngestError('UNSAFE_PATH');
  return { path: canonical, stat };
}

export function sameFile(a: BigIntStats, b: BigIntStats): boolean {
  return a.isFile() && b.isFile() && a.dev === b.dev && a.ino === b.ino;
}

export async function openRegularFile(path: string, root?: string) {
  const before = await safePath(path, root);
  if (!before.stat.isFile()) throw new IngestError('UNSAFE_PATH');
  const flags = constants.O_RDONLY | (constants.O_NOFOLLOW ?? 0) | (constants.O_NONBLOCK ?? 0);
  const handle = await fs.open(before.path, flags);
  try {
    const after = await safePath(path, root);
    const stat = await handle.stat({ bigint: true });
    if (!sameFile(before.stat, stat) || !sameFile(after.stat, stat)) throw new IngestError('UNSAFE_PATH');
    return { handle, stat };
  } catch (error) {
    await handle.close();
    throw error;
  }
}

export async function walkFiles(root: string, matches: (path: string) => boolean, signal?: AbortSignal) {
  const files: Array<Awaited<ReturnType<typeof safePath>>> = [];
  let boundaryEntry: Awaited<ReturnType<typeof safePath>>;
  try {
    boundaryEntry = await safePath(root);
  } catch (error) {
    if (signal?.aborted) throw error;
    const code = (error as NodeJS.ErrnoException).code;
    if (['ENOENT', 'ENOTDIR', 'EACCES', 'EPERM', 'UNSAFE_PATH'].includes(code ?? '')) {
      return { files, limited: false };
    }
    throw error;
  }
  const boundary = boundaryEntry.path;
  const queue = [{ path: boundary, depth: 0 }];
  let visited = 0;
  let hitEntryLimit = false;
  let hitDepthLimit = false;
  while (queue.length) {
    signal?.throwIfAborted();
    const next = queue.pop()!;
    try {
      const entry = next.depth === 0 ? boundaryEntry : await verifyBelowRoot(next.path, boundary);
      if (entry.stat.isFile()) {
        if (matches(entry.path)) files.push(entry);
      } else if (!hitEntryLimit && next.depth < 16) {
        const dir = await fs.opendir(entry.path);
        for await (const child of dir) {
          signal?.throwIfAborted();
          if (++visited > 100_000) {
            hitEntryLimit = true;
            break;
          }
          const path = resolve(entry.path, child.name);
          if (child.isDirectory() || (child.isFile() && matches(path))) {
            queue.push({ path, depth: next.depth + 1 });
          }
        }
      } else if (next.depth >= 16) {
        hitDepthLimit = true;
      }
    } catch (error) {
      if (signal?.aborted) throw error;
      const code = (error as NodeJS.ErrnoException).code;
      if (!['ENOENT', 'ENOTDIR', 'EACCES', 'EPERM', 'UNSAFE_PATH'].includes(code ?? '')) throw error;
    }
  }
  files.sort((a, b) => a.path < b.path ? -1 : a.path === b.path ? 0 : 1);
  return { files, limited: hitEntryLimit || hitDepthLimit };
}

export interface ReadStats {
  bytesRead: number;
  linesSeen: number;
  linesSkipped: number;
}

interface LineOptions {
  root?: string;
  signal?: AbortSignal;
  maxLineBytes?: number;
  onBytesProcessed?: (bytes: number) => void;
}

async function streamLines(path: string, opts: LineOptions, visit: (line: string, ordinal: number) => void): Promise<ReadStats> {
  const stats = { bytesRead: 0, linesSeen: 0, linesSkipped: 0 };
  opts.signal?.throwIfAborted();
  const limit = opts.maxLineBytes ?? MAX_LINE_BYTES;
  if (!Number.isSafeInteger(limit) || limit < 1) throw new RangeError('INVALID_LINE_LIMIT');
  const cap = Math.min(MAX_LINE_BYTES, limit);
  const chunks = [Buffer.allocUnsafe(CHUNK_BYTES), Buffer.allocUnsafe(CHUNK_BYTES)];
  const { handle, stat } = await openRegularFile(path, opts.root);
  const decoder = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true });
  let pending: Buffer | undefined;
  let used = 0;
  let oversized = false;
  const finish = (line: Buffer | undefined) => {
    const ordinal = ++stats.linesSeen;
    if (!line) {
      stats.linesSkipped++;
    } else {
      let decoded: string | undefined;
      try {
        decoded = decoder.decode(line);
      } catch {
        stats.linesSkipped++;
      }
      if (decoded !== undefined) {
        if (ordinal === 1 && decoded.startsWith('\uFEFF')) decoded = decoded.slice(1);
        visit(decoded.endsWith('\r') ? decoded.slice(0, -1) : decoded, ordinal);
      }
    }
    used = 0;
    oversized = false;
  };
  const size = Number(stat.size);
  let turn = 0;
  // Starts the read of the next chunk into the buffer that is not being split. The no-op catch marks the promise as
  // handled, so a read abandoned by an abort or a visitor error cannot surface as an unhandled rejection.
  const readAt = (position: number) => {
    const buffer = chunks[turn++ % 2]!;
    const read = handle.read(buffer, 0, Math.min(buffer.length, size - position), position).then(result => result.bytesRead);
    read.catch(() => {});
    return { buffer, read };
  };
  let next = size > 0 ? readAt(0) : undefined;
  try {
    while (next && stats.bytesRead < size) {
      opts.signal?.throwIfAborted();
      const { buffer, read } = next;
      next = undefined;
      let bytesRead: number;
      try {
        bytesRead = await read;
      } catch (error) {
        if (opts.signal?.aborted) throw error;
        throw new IngestError('READ_FAILED', stats.bytesRead);
      }
      if (!bytesRead) break;
      stats.bytesRead += bytesRead;
      if (stats.bytesRead < size) next = readAt(stats.bytesRead);
      const data = buffer.subarray(0, bytesRead);
      for (let start = 0; start < bytesRead; ) {
        const newline = data.indexOf(10, start);
        const end = newline < 0 ? bytesRead : newline;
        const length = used + end - start;
        oversized ||= length > cap;
        if (newline >= 0 && !used) {
          finish(oversized ? undefined : data.subarray(start, end));
        } else {
          if (!oversized) {
            if (!pending || length > pending.length) {
              const grown = Buffer.allocUnsafe(Math.min(cap, Math.max(length, (pending?.length ?? 256) * 2)));
              pending?.copy(grown, 0, 0, used);
              pending = grown;
            }
            data.copy(pending, used, start, end);
            used = length;
          }
          if (newline >= 0) finish(oversized ? undefined : pending!.subarray(0, used));
        }
        start = end + 1;
      }
      opts.onBytesProcessed?.(stats.bytesRead - used);
    }
    if (used || oversized) finish(oversized ? undefined : pending!.subarray(0, used));
    return stats;
  } finally {
    if (next) await next.read.catch(() => {});
    await handle.close();
  }
}

export async function streamJsonlRecords(
  path: string,
  opts: LineOptions & { onRecord: (record: unknown, ordinal: number) => void },
): Promise<ReadStats> {
  let invalid = 0;
  const stats = await streamLines(path, opts, (line, ordinal) => {
    if (!line.trim()) return;
    let record: unknown;
    try {
      record = JSON.parse(line);
    } catch {
      invalid++;
      return;
    }
    opts.onRecord(record, ordinal);
  });
  stats.linesSkipped += invalid;
  return stats;
}

export function streamTextLines(path: string, opts: LineOptions, visit: (line: string) => void) {
  return streamLines(path, opts, visit);
}

export async function readBoundedJson(path: string, root?: string, signal?: AbortSignal) {
  signal?.throwIfAborted();
  const { handle, stat } = await openRegularFile(path, root);
  let bytesRead = 0;
  try {
    if (stat.size > 64n * 1024n * 1024n) throw new IngestError('JSON_SIZE_LIMIT');
    const data = Buffer.allocUnsafe(Number(stat.size));
    while (bytesRead < data.length) {
      signal?.throwIfAborted();
      const read = await handle.read(data, bytesRead, Math.min(CHUNK_BYTES, data.length - bytesRead), null);
      if (!read.bytesRead) break;
      bytesRead += read.bytesRead;
    }
    try {
      const value: unknown = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(data.subarray(0, bytesRead)));
      return { value, bytesRead };
    } catch {
      throw new IngestError('INVALID_JSON', bytesRead);
    }
  } catch (error) {
    if (error instanceof IngestError || signal?.aborted) throw error;
    throw new IngestError('READ_FAILED', bytesRead);
  } finally {
    await handle.close();
  }
}

export function hmacProjectId(rawCwd: string, secret: Uint8Array): string {
  const normalized = rawCwd.replace(/\\/g, '/').replace(/^([A-Z]):/, (_, drive: string) => `${drive.toLowerCase()}:`);
  const path = /^(?:[a-z]:)?\/$/.test(normalized) ? normalized : normalized.replace(/\/+$/, '');
  return createHmac('sha256', secret).update(path).digest('hex').slice(0, 24);
}
