import { useState } from 'react';
import type { DiscoveryPlan } from '../../report/types.js';
import { fmtExact } from '../lib/format.js';
import { contentLine } from '../film/copy.js';
import type { ContentChoice, ScanProgress } from '../types.js';
import { Brand, Grain } from './ui.js';

interface SampleLexiconRow {
  id: string;
  total: number;
  topTerms: Array<{ term: string; display?: string; count: number }>;
}

/** Sample chips from the server's fictional sample (`/api/content/sample`): nothing on this machine is read for it. */
function sampleChips(sample: unknown): string[] {
  const lex = (sample as { lexicon?: unknown } | null)?.lexicon;
  if (!Array.isArray(lex)) return [];
  const rows = lex as SampleLexiconRow[];
  return ['please', 'thanks', 'why', 'agent-agree']
    .map((id) => rows.find((r) => r && r.id === id))
    .filter((r): r is SampleLexiconRow => !!r && typeof r.total === 'number' && r.total > 0 && Array.isArray(r.topTerms))
    .map((r) => {
      const t = [...r.topTerms].sort((a, b) => b.count - a.count)[0];
      return `“${String(t?.display || t?.term || r.id).replace(/'/g, '’')}” ×${r.total.toLocaleString('en-US')}`;
    });
}

// the word-count lines are the content copy bank's (content-consent-*); this screen is where the seal is shown
const SEAL = { 'ui.contentSealShown': true, 'ui.isDemo': false, 'ui.phase2Enabled': true, 'cfact.on': true };
const seal = (beat: string) => contentLine(beat, SEAL) ?? '';

/**
 * Source approval and the start, in one click. With browser word counting on offer (session.contentUi), two equal
 * buttons, neither pre-selected: "Start with word stats" and "Start without"; each names what it does, and the click
 * starts the scan with that choice. Otherwise one start button. Sample text and presentation mode are small links.
 */
export function CheckIn(props: {
  plan: DiscoveryPlan;
  isDemo: boolean;
  error: string | null;
  onStart: (ids: string[], handle: string, choice: ContentChoice) => void;
  onDemo?: (() => void) | undefined;
  /** the server offers word counting in the browser */
  contentUi?: boolean;
  sample?: (() => Promise<unknown>) | undefined;
}) {
  const { plan } = props;
  const [picked, setPicked] = useState<Set<string>>(() => new Set(plan.candidates.map((c) => c.candidateId)));
  const [handle, setHandle] = useState('');
  const [presentation, setPresentation] = useState(false);
  const [chips, setChips] = useState<string[] | null>(null);
  const words = !!props.contentUi && !props.isDemo;
  const go = (count: boolean) => {
    if (picked.size === 0) return;
    props.onStart([...picked], handle, { count, presentation: count && presentation });
  };
  const none = plan.candidates.length === 0;
  const risky = plan.candidates.filter((c) => c.hasCredentialRiskWarning && picked.has(c.candidateId));

  const toggle = (id: string) =>
    setPicked((s) => {
      const n = new Set(s);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });

  return (
    <div className="world world--checkin checkin" data-world="checkin">
      <Grain />
      <header className="checkin__top">
        <Brand />
      </header>
      <main className="checkin__body">
        <h1 className="checkin__title rise rise--2">
          {none ? (
            <>No coding receipts on this machine. Yet.</>
          ) : (
            <>
              Your {plan.year} coding receipts are <em>ready.</em>
            </>
          )}
        </h1>

        {!none ? (
          <ul className="sources rise rise--3" aria-label="Sources to read">
            {plan.candidates.map((c) => {
              const on = picked.has(c.candidateId);
              return (
                <li key={c.candidateId}>
                  <button
                    type="button"
                    className="source"
                    aria-pressed={on}
                    onClick={() => toggle(c.candidateId)}
                    title={c.notes.join(' · ') || undefined}
                  >
                    <span className="source__check" aria-hidden="true" />
                    {c.displayName}
                    <span className="source__n">· {fmtExact(c.fileCount)} files</span>
                  </button>
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="line rise rise--3">We looked in the usual places for Claude Code, Codex, Gemini CLI, Cursor and friends. Nothing yet.</p>
        )}

        {risky.length ? (
          <p className="fine rise rise--4">
            Heads up: {risky.map((c) => c.displayName).join(', ')} keeps a database that may also hold credentials. We read a private copy, skip those columns entirely, and delete the copy after.
          </p>
        ) : null}

        {!none ? (
          <form
            className="go rise rise--5"
            onSubmit={(e) => {
              e.preventDefault();
              // Enter in the name field: with two choices on screen it picks neither; with one, it starts
              if (!words) go(false);
            }}
          >
            <input
              className="field"
              type="text"
              maxLength={24}
              autoComplete="off"
              spellCheck={false}
              placeholder="Your name or @handle (optional)"
              aria-label="Your name or handle, optional"
              value={handle}
              onChange={(e) => setHandle(e.target.value)}
            />
            {words ? (
              <div className="go__pair" role="group" aria-label={seal('content-consent-title')}>
                <button type="button" className="cta cta--xl" disabled={picked.size === 0} onClick={() => go(true)}>
                  {seal('content-consent-start-with')}
                </button>
                <button type="button" className="cta cta--xl" disabled={picked.size === 0} onClick={() => go(false)}>
                  {seal('content-consent-start-without')}
                </button>
              </div>
            ) : (
              <button type="submit" className="cta cta--xl" disabled={picked.size === 0}>
                Unwrap my {plan.year} <span aria-hidden="true">→</span>
              </button>
            )}
          </form>
        ) : null}
        {!none && words ? (
          <div className="go__words rise rise--5">
            <p className="go__lines">{seal('content-consent-detail')}</p>
            <p className="go__links">
              {props.sample ? (
                <button
                  type="button"
                  className="link"
                  onClick={() => void props.sample!().then((s) => setChips(sampleChips(s)), () => setChips([]))}
                >
                  {seal('content-consent-try')}
                </button>
              ) : null}
              <button type="button" className="link" aria-pressed={presentation} onClick={() => setPresentation((p) => !p)} title={seal('content-presentation-detail')}>
                {seal('content-presentation-toggle')}
                {presentation ? ': on' : ''}
              </button>
            </p>
            {chips && chips.length ? (
              <ul className="go__sample" aria-label={seal('content-consent-try')}>
                {chips.map((c) => (
                  <li key={c} className="tag">
                    {c}
                  </li>
                ))}
              </ul>
            ) : null}
          </div>
        ) : null}
        {none && props.onDemo ? (
          <button type="button" className="cta cta--xl rise rise--5" onClick={props.onDemo}>
            Try the demo <span aria-hidden="true">→</span>
          </button>
        ) : null}
        {none && !props.onDemo ? (
          <button type="button" className="cta cta--xl rise rise--5" onClick={() => props.onStart([], handle, { count: false, presentation: false })}>
            Unwrap anyway <span aria-hidden="true">→</span>
          </button>
        ) : null}
        {props.error ? (
          <p className="error rise" role="alert">
            {props.error}
          </p>
        ) : null}
      </main>
    </div>
  );
}

export function Scanning(props: {
  plan: DiscoveryPlan;
  isDemo: boolean;
  progress: ScanProgress;
  done: boolean;
  canSkip: boolean;
  onSkip: () => void;
  onCancel?: (() => void) | undefined;
}) {
  const p = props.progress;
  const name = props.plan.candidates.find((c) => c.harness === p.currentHarness)?.displayName ?? p.currentHarness;
  const pct = p.filesTotal > 0 ? Math.min(1, p.filesDone / p.filesTotal) : 0;
  return (
    <div className="world world--checkin scanning" data-world="checkin" data-done={props.done ? 'true' : 'false'}>
      <Grain />
      <header className="checkin__top">
        <span className="brand-text">coauthored</span>
        {props.isDemo ? <span className="tag tag--demo">Demo</span> : null}
      </header>
      <main className="scanning__body" aria-live="polite">
        {props.done ? (
          <h1 className="checkin__title rise">Got it. Here we go.</h1>
        ) : (
          <>
            <p className="kicker">{p.label ? contentLine('content-scan-wait', { 'cfact.on': true }) : name ? `Reading ${name}…` : 'Warming up…'}</p>
            <p className="scanning__count">
              <span className="scanning__n">{fmtExact(p.filesDone)}</span>
              <span className="scanning__of">/{fmtExact(p.filesTotal)} files</span>
            </p>
            <div className="scanning__bar" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(pct * 100)}>
              <svg viewBox="0 0 1000 8" preserveAspectRatio="none" aria-hidden="true">
                <rect x="0" y="0" width="1000" height="8" rx="4" className="scanning__track" />
                <rect x="0" y="0" width={Math.max(8, pct * 1000)} height="8" rx="4" className="scanning__fill" />
              </svg>
            </div>
          </>
        )}
        <div className="scanning__actions">
          {props.canSkip && !props.done ? (
            <button type="button" className="link" onClick={props.onSkip}>
              Skip
            </button>
          ) : null}
          {props.onCancel && !props.done ? (
            <button type="button" className="link" onClick={props.onCancel}>
              Cancel
            </button>
          ) : null}
        </div>
      </main>
    </div>
  );
}
