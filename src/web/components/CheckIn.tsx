import { useState } from 'react';
import type { DiscoveryPlan } from '../../report/types.js';
import { fmtExact } from '../lib/format.js';
import { contentLine } from '../film/copy.js';
import type { ContentChoice, ScanProgress } from '../types.js';
import { Brand, Grain } from './ui.js';

/**
 * Source approval and the start, in one click. Word stats are counted by default when the server offers them
 * (session.contentUi): one "Unwrap" button, and a quiet "Skip word stats" link for a metadata-only film.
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
  const words = !!props.contentUi && !props.isDemo;
  const go = (count: boolean) => {
    if (picked.size === 0) return;
    props.onStart([...picked], '', { count, presentation: false });
  };
  const none = plan.candidates.length === 0;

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

        {!none ? (
          <form
            className="go rise rise--5"
            onSubmit={(e) => {
              e.preventDefault();
              go(words);
            }}
          >
            <button type="submit" className="cta cta--xl" disabled={picked.size === 0}>
              Unwrap my {plan.year} <span aria-hidden="true">→</span>
            </button>
            {words ? (
              <button type="button" className="link go__skip" disabled={picked.size === 0} onClick={() => go(false)}>
                Skip word stats
              </button>
            ) : null}
          </form>
        ) : null}
        {none && props.onDemo ? (
          <button type="button" className="cta cta--xl rise rise--5" onClick={props.onDemo}>
            Try the demo <span aria-hidden="true">→</span>
          </button>
        ) : null}
        {none && !props.onDemo ? (
          <button type="button" className="cta cta--xl rise rise--5" onClick={() => props.onStart([], '', { count: false, presentation: false })}>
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
