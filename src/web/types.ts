import type { DemoProfileId, DiscoveryPlan, WrappedReport } from '../report/types.js';

export interface ScanProgress {
  currentHarness: string | null;
  channelLabel: string | null;
  filesDone: number;
  filesTotal: number;
  eventsProcessed: number;
  /** set while words are being counted (the second seal was ticked) */
  label?: 'Counting words…';
}

/** The start click's word-count choice (live): count words or not, and whether presentation mode hides the private beats. */
export interface ContentChoice {
  count: boolean;
  presentation: boolean;
}

/** Live only: authenticated hooks the film uses for the phrase review (production/content-analysis/API.md). */
export interface FilmContentHooks {
  fetchJson: (path: string, init: { method: 'POST'; headers: Record<string, string>; body: string }) => Promise<unknown>;
  fetchReport: () => Promise<WrappedReport>;
}

/** Where a report comes from: the local server, or the built-in fictional profiles. */
export interface ExperienceSource {
  mode: 'local' | 'demo';
  plan: DiscoveryPlan;
  run: (
    candidateIds: string[],
    handle: string,
    onProgress: (p: ScanProgress) => void,
    /** the button the user pressed: "Start with word stats" (count) or "Start without" / "Start" */
    choice?: ContentChoice,
  ) => Promise<WrappedReport>;
  /** live: the server offers word counting in the browser (session.contentUi); the check-in shows two start buttons */
  contentUi?: boolean;
  /** live with contentUi: fictional sample counts for "Try it on sample text" (reads nothing on this machine) */
  sample?: () => Promise<unknown>;
  /** live: the phrase review and validated refetch for the film */
  content?: FilmContentHooks;
  cancel?: () => Promise<void>;
  close?: () => Promise<void>;
  /** In demo mode the scan is theatre and may be skipped at any time. */
  skippable: boolean;
  skip?: () => void;
}

export interface DemoSwitcher {
  profiles: ReadonlyArray<{ id: DemoProfileId; label: string; description?: string }>;
  current: DemoProfileId;
  onSelect: (id: DemoProfileId) => void;
}

export const DEMO_SHORT: Record<DemoProfileId, string> = {
  'night-owl': 'Night-Owl',
  polyglot: 'Polyglot',
  starter: 'Starter',
  specialist: 'Specialist',
  partial: 'Partial',
};

export const DEMO_PROFILE_MENU: DemoSwitcher['profiles'] = [
  { id: 'night-owl', label: 'Night-Owl Power User' },
  { id: 'polyglot', label: 'Polyglot Switcher' },
  { id: 'starter', label: 'Starter' },
  { id: 'specialist', label: 'Quiet Specialist' },
  { id: 'partial', label: 'Partial Metadata' },
];
