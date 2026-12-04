// Throughput and memory benchmark on a generated synthetic JSONL corpus (Claude-Code-like row shape).
// Usage: node bench.ts [targetMB=200] [workDir=os.tmpdir()]
// Writes a synthetic file to a private temp dir, measures (1) JSON parse only, (2) parse + content pass, each in a
// fresh child process so peak RSS is attributable, then deletes the file and writes results/bench.json.
import { createReadStream, mkdtempSync, openSync, writeSync, closeSync, rmSync, statSync, writeFileSync, mkdirSync } from 'node:fs';
import { createInterface } from 'node:readline';
import { spawnSync } from 'node:child_process';
import { tmpdir, cpus } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { generate } from './corpus.ts';
import { ContentAnalyzer } from './analyzer.ts';
import type { TextRecord } from './analyzer.ts';

const here = dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
const mode = args[0] === 'measure' ? 'measure' : 'orchestrate';
const rest = mode === 'measure' ? args.slice(1) : args;

function toRow(rec: TextRecord): string {
  const timestamp = new Date(rec.ts).toISOString();
  return JSON.stringify(rec.role === 'user'
    ? { type: 'user', timestamp, sessionId: rec.session, message: { role: 'user', content: rec.text } }
    : { type: 'assistant', timestamp, sessionId: rec.session, message: { role: 'assistant', content: [{ type: 'text', text: rec.text }] } });
}

function fromRow(row: any): TextRecord | undefined {
  const ts = Date.parse(row.timestamp);
  const content = row.message?.content;
  if (row.type === 'user' && typeof content === 'string') return { ts, session: row.sessionId, role: 'user', text: content };
  if (row.type === 'assistant' && Array.isArray(content)) {
    const text = content.filter((b: any) => b?.type === 'text' && typeof b.text === 'string').map((b: any) => b.text).join('\n');
    return text ? { ts, session: row.sessionId, role: 'agent', text } : undefined;
  }
  return undefined;
}

async function measure(path: string, analyze: boolean) {
  let peakHeap = 0;
  const sample = () => { peakHeap = Math.max(peakHeap, process.memoryUsage().heapUsed); };
  const timer = setInterval(sample, 50);
  const analyzer = analyze ? new ContentAnalyzer() : undefined;
  const t0 = performance.now();
  let rows = 0;
  let textChars = 0;
  const lines = createInterface({ input: createReadStream(path, { highWaterMark: 1 << 20 }), crlfDelay: Infinity });
  for await (const line of lines) {
    if (!line) continue;
    const rec = fromRow(JSON.parse(line));
    rows++;
    if (!rec) continue;
    textChars += rec.text.length;
    analyzer?.add(rec);
  }
  const aggregate = analyzer?.finish();
  const ms = performance.now() - t0;
  clearInterval(timer);
  sample();
  const bytes = statSync(path).size;
  return {
    mode: analyze ? 'parse+content-pass' : 'parse-only', rows, textChars, bytes, ms: Math.round(ms),
    mbPerSec: Math.round(bytes / 1048576 / (ms / 1000) * 10) / 10,
    peakHeapMB: Math.round(peakHeap / 1048576), maxRssMB: Math.round(process.resourceUsage().maxRSS / 1024),
    sketchEvictions: aggregate ? aggregate.receipt.sketches.evictions : undefined,
  };
}

if (mode === 'measure') {
  console.log(JSON.stringify(await measure(rest[0]!, rest[1] === 'analyze')));
} else {
  const targetMB = Number(rest[0] ?? 200);
  const work = mkdtempSync(join(rest[1] ?? tmpdir(), 'coauthored-bench-'));
  const file = join(work, 'synthetic.jsonl');
  try {
    const t0 = performance.now();
    const fd = openSync(file, 'w', 0o600);
    let written = 0;
    let seed = 1;
    let chunk: string[] = [];
    let chunkLen = 0;
    while (written < targetMB * 1048576) {
      for (const rec of generate({ seed, sessionPrefix: `g${seed++}-`, sessions: 200, secretRate: 0.01, pasteRate: 0.08, longTail: 0.3 })) {
        const row = toRow(rec) + '\n';
        chunk.push(row);
        chunkLen += row.length;
        if (chunkLen > 1 << 20) { written += writeSync(fd, chunk.join('')); chunk = []; chunkLen = 0; }
      }
    }
    if (chunk.length) written += writeSync(fd, chunk.join(''));
    closeSync(fd);
    const genMs = Math.round(performance.now() - t0);
    const run = (arg: string) => {
      const child = spawnSync(process.execPath, [fileURLToPath(import.meta.url), 'measure', file, arg], { encoding: 'utf8', maxBuffer: 1 << 20 });
      if (child.status !== 0) throw new Error(child.stderr);
      return JSON.parse(child.stdout.trim().split('\n').at(-1)!);
    };
    const parseOnly = run('parse');
    const full = run('analyze');
    const contentMs = full.ms - parseOnly.ms;
    const result = {
      machine: { node: process.version, platform: process.platform, cpu: cpus()[0]?.model, cores: cpus().length },
      corpus: { bytes: full.bytes, rows: full.rows, textChars: full.textChars, generationMs: genMs, rowShape: 'claude-code-like JSONL, user string content + assistant text blocks' },
      parseOnly, full,
      contentPassOnly: {
        ms: contentMs,
        mbPerSecOfFile: Math.round(full.bytes / 1048576 / (contentMs / 1000) * 10) / 10,
        mbPerSecOfText: Math.round(full.textChars / 1048576 / (contentMs / 1000) * 10) / 10,
      },
      note: 'Each mode runs in a fresh child process. maxRssMB is the process high-water mark including the Node runtime (~40-50 MB baseline).',
    };
    mkdirSync(join(here, 'results'), { recursive: true });
    writeFileSync(join(here, 'results', 'bench.json'), JSON.stringify(result, null, 2) + '\n');
    console.log(JSON.stringify(result, null, 2));
  } finally {
    rmSync(work, { recursive: true, force: true });
  }
}
