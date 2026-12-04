import { Suspense, lazy, useCallback, useEffect, useRef, useState } from 'react';
import type { WrappedReport } from '../report/types.js';
import { explainError } from './api.js';
import { CheckIn, Scanning } from './components/CheckIn.js';
import { Receipt } from './components/Receipt.js';
import { DemoSwitch, Notice } from './components/ui.js';
import { MotionContext, useReducedMotion } from './lib/hooks.js';
import type { ContentChoice, DemoSwitcher, ExperienceSource, ScanProgress } from './types.js';

export type { ExperienceSource } from './types.js';

type Phase =
  | { k: 'checkin'; error: string | null }
  | { k: 'scanning'; done: boolean }
  | { k: 'story'; report: WrappedReport }
  | { k: 'closed' };

// The film (its code, copy bank and art) loads while the scan runs, so the check-in stays light.
const Film = lazy(() => import('./Film.js').then((m) => ({ default: m.Film })));
const preloadFilm = () => void import('./Film.js').catch(() => undefined);

const EMPTY: ScanProgress = { currentHarness: null, channelLabel: null, filesDone: 0, filesTotal: 0, eventsProcessed: 0 };

/**
 * Check-in (sources + the start: "Start with word stats" / "Start without", one click) → scan → the film, which
 * starts itself (the start click was the gesture).
 * The film (src/web/film) replaces the old story slides; the data receipt stays one key (R) away.
 */
export function App(props: {
  source: ExperienceSource;
  demo?: DemoSwitcher | undefined;
  onPreviewDemo?: (() => void) | undefined;
}) {
  const { source } = props;
  const reduced = useReducedMotion();
  const [phase, setPhase] = useState<Phase>({ k: 'checkin', error: null });
  const [progress, setProgress] = useState<ScanProgress>(EMPTY);
  const [receipt, setReceipt] = useState(false);
  const [presentation, setPresentation] = useState(false);
  const [playing, setPlaying] = useState(false);
  const pending = useRef<WrappedReport | null>(null);

  useEffect(() => {
    if (!receipt) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setReceipt(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [receipt]);

  const openStory = useCallback((r: WrappedReport) => setPhase({ k: 'story', report: r }), []);

  const start = async (ids: string[], handle: string, choice: ContentChoice) => {
    preloadFilm();
    setPresentation(choice.count && choice.presentation);
    setProgress(EMPTY);
    setPhase({ k: 'scanning', done: false });
    try {
      const r = await source.run(ids, handle, setProgress, choice);
      pending.current = r;
      setPhase({ k: 'scanning', done: true });
      window.setTimeout(
        () => {
          if (pending.current === r) openStory(r);
        },
        reduced ? 350 : 900,
      );
    } catch (err) {
      const cancelled = err instanceof Error && err.message === 'CANCELLED';
      const msg = cancelled ? 'Cancelled. Nothing was kept. Pick your sources and try again whenever.' : explainError(err);
      setPhase({ k: 'checkin', error: msg });
    }
  };

  const shutdown = source.close
    ? async () => {
        try {
          await source.close!();
        } finally {
          setReceipt(false);
          setPhase({ k: 'closed' });
        }
      }
    : null;

  if (phase.k === 'checkin') {
    return (
      <MotionContext.Provider value={{ reduced }}>
        <CheckIn
          plan={source.plan}
          isDemo={source.mode === 'demo'}
          error={phase.error}
          contentUi={!!source.contentUi}
          sample={source.sample}
          onStart={(ids, h, choice) => void start(ids, h, choice)}
          onDemo={props.onPreviewDemo}
        />
        {props.demo ? <DemoSwitch demo={props.demo} /> : null}
      </MotionContext.Provider>
    );
  }
  if (phase.k === 'scanning') {
    return (
      <MotionContext.Provider value={{ reduced }}>
        <Scanning
          plan={source.plan}
          isDemo={source.mode === 'demo'}
          progress={progress}
          done={phase.done}
          canSkip={phase.done || source.skippable}
          onSkip={() => {
            if (phase.done && pending.current) openStory(pending.current);
            else if (source.skippable) source.skip?.();
          }}
          onCancel={source.cancel && !phase.done ? () => void source.cancel!() : undefined}
        />
      </MotionContext.Provider>
    );
  }
  if (phase.k === 'closed') {
    return <Notice title="That’s a wrap." detail="The local server shut down and the in-memory report is gone. You can close this tab. Anything you downloaded is yours to keep." />;
  }

  const report = phase.report;
  return (
    <MotionContext.Provider value={{ reduced }}>
      <Suspense fallback={<Notice title="Got it. Here we go." busy />}>
        <Film
          report={report}
          mode={source.mode === 'local' ? 'live' : 'demo'}
          presentation={presentation}
          content={source.content}
          overlay={receipt}
          onReceipt={() => setReceipt(true)}
          onStateChange={(st) => setPlaying(st.started && !st.last)}
        />
      </Suspense>
      {/* CLI --demo: the profile picker sits on the start screen and the share card, never over a playing slide */}
      {props.demo && !playing ? <DemoSwitch demo={props.demo} /> : null}
      <Receipt report={report} plan={source.plan} open={receipt} onClose={() => setReceipt(false)} onShutdown={shutdown} />
    </MotionContext.Provider>
  );
}
