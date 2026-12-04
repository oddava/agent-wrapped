import type { WrappedReport } from '../../report/types.js';

export interface FilmOptions {
  report: WrappedReport;
  mode: 'live' | 'demo';
  /** demo builds only: the prototype's flags (?reduced, ?layout, ?slide, ?consent=1, ...) */
  flags?: URLSearchParams;
  /** demo builds only: expose the verification tools' window hooks and skip the start screen */
  capture?: boolean;
  /** demo builds only: expose read-only window hooks (window.__slide, __state, …) on the normal start screen */
  hooks?: boolean;
  /** live only: start playing at once (default true); the check-in's start click was the gesture */
  autoStart?: boolean;
  /** presentation mode, chosen on the second seal before the scan (live) */
  presentation?: boolean;
  /** live: an authenticated same-origin JSON POST for /api/content/phrases (rejects with { status } on HTTP errors) */
  fetchJson?: (path: string, init: { method: 'POST'; headers: Record<string, string>; body: string }) => Promise<unknown>;
  /** live: refetch the validated report after the phrase review */
  fetchReport?: () => Promise<WrappedReport>;
  /** opens the data receipt (a chrome button and the R key) */
  onReceipt?: () => void;
  /** after every slide change: whether playback started, the slide id, and whether it is the last (share) slide */
  onStateChange?: (s: { started: boolean; slide: string; last: boolean }) => void;
}

export interface FilmHandle {
  setOverlay(open: boolean): void;
  destroy(): void;
}

export declare function mountFilm(root: HTMLElement, opts: FilmOptions): FilmHandle;
