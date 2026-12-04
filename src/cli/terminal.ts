import { linkSync, mkdtempSync, renameSync, rmdirSync, statSync, unlinkSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { createInterface, emitKeypressEvents } from 'node:readline';
import { CONTENT_FIELDS, CONTENT_EXCLUDED, CONTENT_VETO_ONLY } from '../report/content/policy.js';
import type { DiscoveryPlan, TerminalSourceEntry, WrappedReport } from '../report/types.js';
import { validateWrappedReport } from '../report/validators.js';
import { PhraseReview } from './phrase-review.js';
import type { ReviewedPhrases } from './phrase-review.js';

type Output = Pick<typeof process.stdout, 'write'>;
export type TerminalSourceLedger = readonly TerminalSourceEntry[];

const BANNER = 'coauthored · flight recorder 2026';
const RULE = '──────────────────────────────────────────────────────────────────────────';
const number = new Intl.NumberFormat('en', { maximumFractionDigits: 1 });

export function safeLine(value: string): string {
  return value.replace(/[\u0000-\u001f\u007f-\u009f\u200e\u200f\u2028-\u202e\u2066-\u2069]/g,
    (char) => `\\u${char.charCodeAt(0).toString(16).padStart(4, '0')}`);
}

function section(title: string, lines: readonly (string | null | undefined)[]): string {
  const text = lines.filter((line): line is string => Boolean(line)).map((line) => `  ${safeLine(line)}`);
  return `\n${title.toUpperCase()}\n${(text.length ? text : ['  No evidence recovered for this section.']).join('\n')}\n`;
}

export function printBanner(output: Output = process.stdout): void {
  output.write(`${BANNER}\n${RULE}\n`);
}

export function printDryRun(plan: DiscoveryPlan, ledger: TerminalSourceLedger, output: Output = process.stdout): void {
  printBanner(output);
  output.write(section('Discovery plan', [
    `${plan.year} · ${plan.timezone} · ${plan.planId}`,
    'Directory and file metadata checked. Source content bytes read  0',
    ...(plan.candidates.length === 0 ? ['No recorders found.'] : []),
  ]));
  for (const candidate of plan.candidates) {
    const sources = ledger.filter(({ candidateId }) => candidateId === candidate.candidateId);
    output.write(section(`${candidate.channelLabel} · ${safeLine(candidate.displayName)} · ${candidate.candidateId}`, [
      `${number.format(candidate.fileCount)} files · ${number.format(candidate.totalBytes)} bytes · ${candidate.snapshotMethod}`,
      ...sources.map((source) => `${source.canonicalPath}  [${number.format(source.fileCount)} files · ${source.snapshotMethod}]`),
      ...candidate.notes,
      candidate.hasCredentialRiskWarning ? 'Private snapshot staging copies the database file. Credential fields are excluded from queries.' : null,
    ]));
  }
  output.write(section('Never read', plan.neverReadManifest));
}

export async function promptTerminalConsent(
  plan: DiscoveryPlan,
  ledger: TerminalSourceLedger,
  { confirm = false }: { confirm?: boolean } = {},
): Promise<boolean> {
  if (confirm) return true;
  if (!process.stdin.isTTY || !process.stderr.isTTY) {
    process.stderr.write('Read-out withheld. Pass --confirm to release the plan in a non-interactive run.\n');
    return false;
  }

  printDryRun(plan, ledger, process.stderr);
  const prompt = createInterface({ input: process.stdin, output: process.stderr, terminal: true });
  return new Promise<boolean>((done) => {
    prompt.once('close', () => done(false));
    prompt.once('SIGINT', () => prompt.close());
    prompt.question('\nType RELEASE to begin read-out. > ', (answer) => {
      done(answer.trim() === 'RELEASE');
      prompt.close();
    });
  });
}

export async function promptContentConsent(confirm: boolean): Promise<boolean> {
  if (confirm) return true;
  if (!process.stdin.isTTY || !process.stderr.isTTY) {
    process.stderr.write('Word counting requires --content --confirm-content in a non-interactive run.\n');
    return false;
  }
  process.stderr.write(section('Optional word counting', [
    `Read locally  ${CONTENT_FIELDS.join(', ')}`,
    `Left out  ${CONTENT_EXCLUDED.join(', ')}`,
    `Read only to hide phrases, never counted  ${CONTENT_VETO_ONLY.join(', ')}`,
    'The readout contains counts, length and emoji statistics. Phrase candidates stay local. Raw text is never written by this analysis.',
  ]));
  const prompt = createInterface({ input: process.stdin, output: process.stderr, terminal: true });
  return new Promise<boolean>(done => {
    prompt.once('close', () => done(false));
    prompt.once('SIGINT', () => prompt.close());
    prompt.question('Type COUNT to count words. > ', answer => {
      done(answer.trim() === 'COUNT');
      prompt.close();
    });
  });
}

export interface PhraseReviewTerminal {
  signal?: AbortSignal;
  input?: Pick<NodeJS.ReadStream, 'isTTY' | 'isRaw' | 'setRawMode' | 'resume' | 'pause'> & NodeJS.ReadableStream;
  output?: Pick<NodeJS.WriteStream, 'isTTY' | 'write'>;
  /** Keys that arrive this soon after a reveal are discarded, so a held or repeating key can never keep a term. */
  guardMs?: number;
}

const FLAG_EMOJI = /\p{Regional_Indicator}|[\u{E0020}-\u{E007F}]|\u{1F3F3}|\u{1F3F4}/u;
const ALT_SCREEN_ON = '\x1b[?1049h';
const ALT_SCREEN_OFF = '\x1b[?1049l';
const CLEAR_SCREEN = '\x1b[2J\x1b[H';
const REVIEW_GUARD_MS = 300;

type ReviewKey = 'reveal' | 'keep' | 'hide' | 'other';

// H1/R1: the only way a phrase candidate leaves the process. It runs inside the ingest worker, so candidates never
// cross IPC; only the phrases the person kept do.
// - The count prints first, on the main screen. The review itself runs on the alternate screen buffer, so revealed
//   terms never reach the scrollback, and the main screen is restored on every exit path.
// - Each candidate starts hidden. Space or Enter reveals it; any other key hides it.
// - After every prompt (hidden or revealed), keys that were already waiting or arrive within guardMs are discarded,
//   and each discarded key restarts the window: only a fresh press after guardMs of quiet counts. On a revealed term,
//   K keeps it, and H, Enter or any other key hides it. A held or repeating key therefore never keeps a candidate,
//   and never carries over from one decision to the next.
// - Keys pressed while no prompt is waiting are dropped, and keys that arrive together in one burst (a paste, or a
//   held key's repeats delivered at once after a stall) are all dropped, so neither can answer a prompt.
// - Ctrl+C, Ctrl+D, the end of input, a closed input, or an aborted signal (the parent died, SIGTERM) end the review
//   with SCAN_CANCELLED, and raw mode and the main screen are restored first.
export async function reviewTerminalPhrases(
  report: WrappedReport,
  { signal, input = process.stdin, output = process.stderr, guardMs = REVIEW_GUARD_MS }: PhraseReviewTerminal = {},
): Promise<ReviewedPhrases | undefined> {
  if (!input.isTTY || !output.isTTY) throw new Error('PHRASE_REVIEW_REQUIRES_TTY');
  const review = new PhraseReview();
  review.take(report);
  const pending = review.list();
  if (report.content?.receipt.phraseCandidatesSuppressed) {
    output.write('\nPhrase review unavailable for this run: a message exceeded the analysis budget, so no phrases are offered.\n');
  }
  output.write(`\n${pending.length} phrase candidates for review.\n`);
  if (!pending.length) return;
  signal?.throwIfAborted();

  let waiter: { resolve: (key: ReviewKey) => void; reject: (error: Error) => void } | undefined;
  let failure: Error | undefined;
  let ignoreUntil = 0;
  let burst: { count: number; key: ReviewKey } | undefined;
  const fail = () => {
    failure ??= new Error('SCAN_CANCELLED');
    const pendingWaiter = waiter;
    waiter = undefined;
    pendingWaiter?.reject(failure);
  };
  const onKey = (char: string | undefined, details: { ctrl?: boolean; name?: string } = {}) => {
    if (details.ctrl && (details.name === 'c' || details.name === 'd')) return fail();
    const now = performance.now();
    // Any key inside the guard window restarts it, so an auto-repeating (held) key can never get through.
    if (now < ignoreUntil) { ignoreUntil = now + guardMs; return; }
    if (!waiter) return;
    // A key counts only if it arrived alone. Keys that arrive together (a paste, or repeats of a held key buffered
    // while the process was stalled) are all dropped and restart the guard. The decision waits for the end of the tick.
    if (burst) { burst.count++; ignoreUntil = now + guardMs; return; }
    const name = details.name ?? '';
    const lower = char?.toLowerCase();
    burst = { count: 1, key: name === 'space' || name === 'return' || name === 'enter' || char === ' ' || char === '\r' || char === '\n'
      ? 'reveal' : lower === 'k' ? 'keep' : lower === 'h' ? 'hide' : 'other' };
    setImmediate(() => {
      const settled = burst;
      burst = undefined;
      if (!settled || !waiter) return;
      if (settled.count > 1) { ignoreUntil = performance.now() + guardMs; return; }
      const pendingWaiter = waiter;
      waiter = undefined;
      pendingWaiter.resolve(settled.key);
    });
  };
  const nextKey = () => new Promise<ReviewKey>((resolve, reject) => {
    if (failure) reject(failure);
    else waiter = { resolve, reject };
  });

  const wasRaw = input.isRaw;
  let onAltScreen = false;
  const restore = () => {
    input.removeListener('keypress', onKey);
    input.removeListener('end', fail);
    input.removeListener('close', fail);
    signal?.removeEventListener('abort', fail);
    try { input.setRawMode(wasRaw); } catch { /* the input may already be closed */ }
    input.pause();
    if (onAltScreen) {
      onAltScreen = false;
      output.write(ALT_SCREEN_OFF);
    }
  };
  emitKeypressEvents(input);
  input.on('keypress', onKey);
  input.once('end', fail);
  input.once('close', fail);
  signal?.addEventListener('abort', fail, { once: true });
  try {
    input.setRawMode(true);
    input.resume();
    output.write(ALT_SCREEN_ON);
    onAltScreen = true;
    let shown = 0;
    let kept = 0;
    let alsoHidden = 0;
    for (const chip of pending) {
      if (!review.has(chip.id)) continue;
      shown++;
      output.write(`${CLEAR_SCREEN}Candidate ${shown} (${chip.kind}, ${chip.count} uses, ${chip.sessions} sessions). Hidden.\n` +
        'Space or Enter reveals it. Any other key hides it.\n');
      // The same guard before every prompt: a key still held from the previous decision cannot act on this one.
      ignoreUntil = performance.now() + guardMs;
      let decision: ReviewKey = await nextKey();
      if (decision === 'reveal') {
        const revealed = review.reveal(chip.id)!;
        output.write(`\n    ${safeLine(revealed.term)}\n\nK keeps it. H, Enter or any other key hides it.\n`);
        ignoreUntil = performance.now() + guardMs;
        decision = await nextKey();
      } else decision = 'hide';
      if (decision === 'keep') {
        review.keep(chip.id);
        kept++;
        continue;
      }
      const keptBefore = review.list().filter(item => item.state === 'kept').length;
      const before = review.list().length;
      review.hide(chip.id);
      const keptAfter = review.list().filter(item => item.state === 'kept').length;
      alsoHidden += before - 1 - review.list().length;
      kept -= keptBefore - keptAfter;
    }
    restore();
    output.write(`Kept ${kept} of ${pending.length} phrase candidates.` +
      (alsoHidden ? ` Hiding also removed ${alsoHidden} related candidates that shared a word, including any you had kept.` : '') + '\n');
    return review.withKept(report).content?.private;
  } finally {
    review.clear();
    restore();
  }
}

export function serializeExport(report: WrappedReport, reviewed?: ReviewedPhrases): string {
  const validated = validateWrappedReport(reviewed && typeof reviewed === 'object' && report.content
    ? { ...report, content: { ...report.content, private: reviewed } } : report);
  if (!validated.content) return JSON.stringify(validated);
  const { private: candidates, safety: _safety, receipt: contentReceipt, ...counted } = validated.content;
  const { redactions: _redactions, ...exportedReceipt } = contentReceipt;
  // R7: flags (country, subdivision, rainbow and other flag sequences), the per-script token mix and the languages of
  // thank-yous are proxies for nationality, language or identity. Like `safety`, they stay local: out of every
  // export. Skin tones are already folded to the base emoji by the analyzer.
  const notFlag = (row: { emoji: string }) => !FLAG_EMOJI.test(row.emoji);
  const chapter = {
    ...counted,
    emoji: { ...counted.emoji, user: counted.emoji.user.filter(notFlag), agent: counted.emoji.agent.filter(notFlag) },
    style: { ...counted.style, scripts: {} },
    // The language mix of thank-yous is the same kind of proxy as the script mix.
    combos: { ...counted.combos, thanksByLanguage: {} },
  };
  const { content: _contentReceipt, ...receipt } = validated.receipt;
  return JSON.stringify({
    ...validated, receipt: { ...receipt, content: exportedReceipt },
    content: { ...chapter, receipt: exportedReceipt, ...(reviewed && typeof reviewed === 'object' && candidates ? { private: candidates } : {}) },
  });
}

export function printContentExportNotice(report: WrappedReport, reviewed?: ReviewedPhrases): void {
  if (!report.content) return;
  process.stderr.write(reviewed
    ? 'JSON includes word and emoji counts with hour and month series, and the phrases you kept. Flags, script and language mix, and safety counts stay out.\n'
    : 'JSON includes word and emoji counts with hour and month series. Flags, script and language mix, safety counts and phrase candidates stay out.\n');
}

export function printTerminalReport(
  report: WrappedReport,
  ledger: TerminalSourceLedger,
  { privacyReceipt = false }: { privacyReceipt?: boolean } = {},
): void {
  const { capturedWindow, totals, rhythm, craft, delegation, evolution, scale, probableCause, archetype } = report;
  printBanner();
  process.stdout.write([
    section('Docket', [
      `${report.docketNumber} · REG ${report.registration} · ${report.format}`,
      `${report.year} · ${report.timezone} · Investigator ${report.investigatorLabel}`,
      report.isDemo ? 'Synthetic recorder · fictional evidence' : null,
    ]),
    section('Captured Window', [
      capturedWindow.titleLabel,
      capturedWindow.disclosure,
      `${number.format(totals.sessions)} sessions · ${number.format(capturedWindow.activeDays)} active days`,
      ...capturedWindow.perHarness.map(({ displayName, retentionNote, likelyTruncated }) =>
        retentionNote || likelyTruncated ? `${displayName} · ${retentionNote ?? 'Captured history may be truncated.'}` : null),
    ]),
    section('Rhythm', [rhythm.solarNoon.copy, rhythm.witchingHour.copy, rhythm.longestNight.copy, rhythm.streaks.copy, rhythm.weekendContrast.copy]),
    section('Craft', [craft.coverageNote, craft.readEditCopy, craft.bounceBack.copy, craft.leashLength.copy, craft.pilotSplit.copy]),
    section('Delegation', [delegation.orchestra.copy, delegation.cliffDiving.copy, delegation.parallelism.copy, delegation.unattended.copy]),
    section('Evolution', [evolution.modelRiver.migration.copy, evolution.harnessPolyglot.copy, evolution.turningPoint.copy]),
    section('Honest Scale', [
      `≈ ${number.format(totals.wallClockActiveMinutes / 60)} wall-clock active hours`,
      totals.tokens ? `${number.format(totals.tokens.totalProcessed)} tokens processed in the captured data` : 'Token totals unavailable.',
      scale.writtenAnchor?.metaphorCopy,
      scale.writtenAnchor?.methodNote,
      scale.cacheMastery.copy,
      scale.apiEquivalent.eligible ? scale.apiEquivalent.disclaimer : null,
    ]),
    ...(report.content ? [section('We only counted', report.content.lexicon.map(c =>
      `${c.id} · ${number.format(c.total)}`))] : []),
    section('Findings', report.findings.map(({ id, epistemic, statement, datum }) => `${id}  [${epistemic}]  ${statement}  ${datum}`)),
    section('Probable Cause', [`[interpretation]  ${probableCause.headline}`, probableCause.evidence]),
    section('Archetype', [archetype.title, archetype.tagline, archetype.body]),
    section('Safety Recommendations', report.safetyRecommendations.map(({ id, text }) => `${id}  ${text}`)),
    ...(privacyReceipt ? [section('Privacy Receipt', [
      `External bytes sent  ${report.receipt.externalBytesSent}`,
      ...(report.content ? [`Content-pass raw bytes persisted (declared and tested)  ${report.content.receipt.rawBytesPersisted}`] : []),
      ...(report.receipt.contentNote ? ['Word counting unavailable. Metadata readout completed.'] : []),
      `Extracted fields  ${report.receipt.extractedFieldCategories.join(', ')}`,
      `Discarded fields  ${report.receipt.discardedFieldCategories.join(', ')}`,
      ...ledger.map((source) => `${source.candidateId}  ${source.canonicalPath}  [${source.status} · ${number.format(source.bytesRead)} bytes read${source.failureCode ? ` · ${source.failureCode}` : ''}]`),
    ])] : []),
    `\n${RULE}\nExit ${report.exitCodeNote.displayCode}  ${safeLine(report.exitCodeNote.reason)}\n`,
  ].join(''));
}

export function writeExportJson(filePath: string, report: WrappedReport,
    { force = false, reviewed }: { force?: boolean; reviewed?: ReviewedPhrases } = {}): void {
  const json = serializeExport(report, reviewed);
  const destination = resolve(filePath);
  const parentDir = dirname(destination);
  let parentIsDir = false;
  try {
    parentIsDir = statSync(parentDir).isDirectory();
  } catch {
    parentIsDir = false;
  }
  if (!parentIsDir) {
    throw new Error(`Export directory does not exist: ${safeLine(parentDir)}`);
  }
  const stagingDir = mkdtempSync(join(parentDir, '.coauthored-'));
  const staged = join(stagingDir, 'report.json');
  try {
    writeFileSync(staged, json, { flag: 'wx', mode: 0o600 });
    if (force) {
      renameSync(staged, destination);
    } else {
      try {
        linkSync(staged, destination);
      } catch (error) {
        const code = (error as NodeJS.ErrnoException).code;
        if (code === 'EPERM' || code === 'ENOTSUP' || code === 'EXDEV') {
          writeFileSync(destination, json, { flag: 'wx', mode: 0o600 });
        } else {
          throw error;
        }
      }
    }
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'EEXIST') {
      throw new Error('The export already exists. Pass --force to replace it.', { cause: error });
    }
    throw error;
  } finally {
    try {
      unlinkSync(staged);
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
    }
    try {
      rmdirSync(stagingDir);
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
    }
  }
}
