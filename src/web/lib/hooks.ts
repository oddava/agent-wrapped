import { createContext, useContext, useEffect, useRef, useState } from 'react';

const RM = '(prefers-reduced-motion: reduce)';

export function useReducedMotion(): boolean {
  const [reduced, setReduced] = useState<boolean>(() =>
    typeof window !== 'undefined' && typeof window.matchMedia === 'function' ? window.matchMedia(RM).matches : false,
  );
  useEffect(() => {
    if (typeof window.matchMedia !== 'function') return;
    const mq = window.matchMedia(RM);
    const on = () => setReduced(mq.matches);
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, []);
  return reduced;
}

/** Motion context: SMIL layers read this so reduced-motion users get still frames. */
export const MotionContext = createContext<{ reduced: boolean }>({ reduced: false });
export const useMotion = () => useContext(MotionContext);

/** Per-viewer convenience only. Every access is guarded; the app works without storage. */
export function readPref(key: string): string | null {
  try {
    return window.localStorage.getItem(`coauthored:${key}`);
  } catch {
    return null;
  }
}
export function writePref(key: string, value: string): void {
  try {
    window.localStorage.setItem(`coauthored:${key}`, value);
  } catch {
    /* private window or blocked storage: we just won't remember */
  }
}

/** True when a keyboard event is aimed at something that owns its own keys. */
export function isTypingTarget(t: EventTarget | null): boolean {
  if (!(t instanceof Element)) return false;
  if (t.closest('[data-own-keys]')) return true;
  const tag = t.tagName;
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || (t as HTMLElement).isContentEditable;
}

const easeOutExpo = (t: number) => (t >= 1 ? 1 : 1 - Math.pow(2, -10 * t));

/** Counts from 0 to `target` after `delayMs`. Reduced motion lands on the final value immediately. */
export function useCountUp(target: number, delayMs = 0, durationMs = 1300): number {
  const { reduced } = useMotion();
  const [v, setV] = useState(reduced ? target : 0);
  const raf = useRef(0);
  useEffect(() => {
    if (reduced) {
      setV(target);
      return;
    }
    let t0 = 0;
    const timer = window.setTimeout(() => {
      const tick = (now: number) => {
        if (!t0) t0 = now;
        const p = Math.min(1, (now - t0) / durationMs);
        setV(target * easeOutExpo(p));
        if (p < 1) raf.current = requestAnimationFrame(tick);
      };
      raf.current = requestAnimationFrame(tick);
    }, delayMs);
    return () => {
      window.clearTimeout(timer);
      cancelAnimationFrame(raf.current);
    };
  }, [target, delayMs, durationMs, reduced]);
  return v;
}

/** Fires `fn` once after `ms` (used to sync sound with a visual beat). */
export function useAfter(ms: number, fn: () => void): void {
  const ref = useRef(fn);
  ref.current = fn;
  useEffect(() => {
    const t = window.setTimeout(() => ref.current(), ms);
    return () => window.clearTimeout(t);
  }, [ms]);
}
