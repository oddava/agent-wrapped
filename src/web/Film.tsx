import { useEffect, useRef } from 'react';
import type { WrappedReport } from '../report/types.js';
import { mountFilm, type FilmHandle } from './film/film.js';
import type { FilmContentHooks } from './types.js';

/**
 * The v2.1 film (src/web/film), mounted on a real report. The film owns its DOM, clocks, music and input; React only
 * mounts it, tells it when an overlay (the data receipt) is open, and tears it down.
 */
export function Film(props: {
  report: WrappedReport;
  mode: 'live' | 'demo';
  presentation?: boolean;
  content?: FilmContentHooks | undefined;
  flags?: URLSearchParams;
  capture?: boolean;
  hooks?: boolean;
  overlay?: boolean;
  onReceipt?: (() => void) | undefined;
  onStateChange?: ((s: { started: boolean; slide: string; last: boolean }) => void) | undefined;
}) {
  const host = useRef<HTMLDivElement>(null);
  const handle = useRef<FilmHandle | null>(null);
  const onReceipt = useRef(props.onReceipt);
  onReceipt.current = props.onReceipt;
  const onState = useRef(props.onStateChange);
  onState.current = props.onStateChange;
  const { report, mode, presentation, content, flags, capture, hooks } = props;
  const hasReceipt = !!props.onReceipt;

  useEffect(() => {
    const el = host.current;
    if (!el) return;
    const h = mountFilm(el, {
      report,
      mode,
      presentation: !!presentation,
      ...(flags ? { flags } : {}),
      ...(capture ? { capture } : {}),
      ...(hooks ? { hooks } : {}),
      ...(content ? { fetchJson: content.fetchJson, fetchReport: content.fetchReport } : {}),
      ...(hasReceipt ? { onReceipt: () => onReceipt.current?.() } : {}),
      onStateChange: (s) => onState.current?.(s),
    });
    handle.current = h;
    return () => {
      h.destroy();
      handle.current = null;
    };
  }, [report, mode, presentation, content, flags, capture, hooks, hasReceipt]);

  useEffect(() => {
    handle.current?.setOverlay(!!props.overlay);
  }, [props.overlay]);

  return <div ref={host} />;
}
