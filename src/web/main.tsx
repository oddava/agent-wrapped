import { StrictMode, Suspense, lazy, useEffect, useMemo, useState } from 'react';
import { createRoot } from 'react-dom/client';
import './styles/index.js';
import type { ApiSessionResponse, ApiStatusResponse, DemoProfileId } from '../report/types.js';
import { ApiError, LocalApi, explainError, takeBootstrapToken } from './api.js';
import { App } from './App.js';
import { Notice } from './components/ui.js';
import { DEMO_PROFILE_MENU, type ExperienceSource } from './types.js';
import { signReport } from './lib/sign.js';

// Demo profiles are only needed if someone asks to preview them, so they load on demand.
const DemoExperience = lazy(() => import('./DemoExperience.js').then((m) => ({ default: m.DemoExperience })));

// Scrub the one-time token from the address bar before React even mounts.
const BOOT_TOKEN = takeBootstrapToken();
// One exchange per page load, even under StrictMode's double effects.
let sessionPromise: Promise<{ api: LocalApi; session: ApiSessionResponse }> | null = null;

const POLL_MS = 350;
const sleep = (ms: number) => new Promise<void>((r) => window.setTimeout(r, ms));

type Boot =
  | { k: 'connecting' }
  | { k: 'ready'; api: LocalApi; session: ApiSessionResponse }
  | { k: 'error'; message: string; detail: string }
  | { k: 'demo'; profile?: DemoProfileId; fromLocal?: boolean };

function buildSource(api: LocalApi, session: ApiSessionResponse): ExperienceSource {
  let cancelled = false;
  const plan = session.plan;
  return {
    mode: session.mode,
    plan,
    skippable: false,
    // the film's phrase review (live), only when the session advertises the browser content UI
    ...(session.contentUi
      ? {
          content: {
            fetchJson: (path: string, init: { body: string }) => api.contentJson(path as '/api/content/phrases', JSON.parse(init.body) as unknown),
            fetchReport: () => api.report(),
          },
        }
      : {}),
    ...(session.contentUi ? { contentUi: true, sample: () => api.contentSample() } : {}),
    async run(candidateIds, handle, onProgress, choice) {
      cancelled = false;
      if (session.mode === 'demo' && session.demoReportReady) {
        // CLI --demo: the report already exists server-side. A short, clearly labeled beat over the fictional recorders.
        const total = plan.candidates.reduce((a, c) => a + c.fileCount, 0);
        for (let i = 0; i <= 20 && !cancelled; i++) {
          const ch = plan.candidates[Math.min(plan.candidates.length - 1, Math.floor((i / 21) * plan.candidates.length))];
          onProgress({ currentHarness: ch?.harness ?? null, channelLabel: ch?.channelLabel ?? null, filesDone: Math.round((total * i) / 20), filesTotal: total, eventsProcessed: i * 211 });
          await sleep(60);
        }
        return signReport(await api.report(), handle);
      }
      // One click: the word-count choice travels with the scan request ("Start with word stats" → count: true). It is
      // only ever sent when the session advertises the browser content UI; otherwise this is the metadata-only scan.
      const count = session.mode === 'local' && session.contentUi && choice?.count === true;
      const req = { planId: plan.planId, candidateIds, countWords: count, ...(handle.trim() ? { investigatorInitials: handle.trim() } : {}) };
      let st: ApiStatusResponse = await api.scan(req);
      while (!cancelled) {
        onProgress(st.progress);
        if (st.state === 'ready') return api.report();
        if (st.state === 'error') throw new ApiError(st.errorCode ?? 'SCAN_FAILED', 200);
        if (st.state === 'cancelled') throw new Error('CANCELLED');
        await sleep(POLL_MS);
        st = await api.status();
      }
      throw new Error('CANCELLED');
    },
    async cancel() {
      cancelled = true;
      await api.cancel().catch(() => undefined);
    },
    async close() {
      await api.close().catch(() => undefined);
    },
  };
}

function Root() {
  const [boot, setBoot] = useState<Boot>({ k: 'connecting' });

  useEffect(() => {
    const token = BOOT_TOKEN;
    if (!token) {
      setBoot({
        k: 'error',
        message: 'This page needs the one-time link from your terminal.',
        detail: 'For safety, coauthored only answers to the exact link it printed, and each link works once. Run npx coauthored again to get a fresh one.',
      });
      return;
    }
    sessionPromise ??= LocalApi.open(token);
    sessionPromise
      .then(({ api, session }) => setBoot({ k: 'ready', api, session }))
      .catch((e: unknown) => setBoot({ k: 'error', message: 'Couldn’t start a session.', detail: explainError(e) }));
  }, []);

  const source = useMemo(() => (boot.k === 'ready' ? buildSource(boot.api, boot.session) : null), [boot]);

  if (boot.k === 'connecting') {
    return <Notice title="Warming up…" detail="Saying hi to the local process. Nothing is being read yet." busy />;
  }
  if (boot.k === 'error') {
    return <Notice title={boot.message} detail={boot.detail} onDemo={() => setBoot({ k: 'demo' })} />;
  }
  if (boot.k === 'demo') {
    return (
      <Suspense fallback={<Notice title="Loading the demo…" detail="Five fictional developers. Zero real data." busy />}>
        <DemoExperience initialProfile={boot.profile} fromLocal={boot.fromLocal === true} />
      </Suspense>
    );
  }
  const session = boot.session;
  // CLI --demo: the same five-profile switcher as the public demo. Switching swaps to the in-tab fixtures.
  const demo =
    session.mode === 'demo'
      ? {
          profiles: DEMO_PROFILE_MENU,
          current: session.demoProfileId ?? 'night-owl',
          onSelect: (id: DemoProfileId) => setBoot({ k: 'demo', profile: id, fromLocal: true }),
        }
      : undefined;
  return <App source={source!} demo={demo} onPreviewDemo={() => setBoot({ k: 'demo' })} />;
}

const el = document.getElementById('root');
if (el) {
  createRoot(el).render(
    <StrictMode>
      <Root />
    </StrictMode>,
  );
}
