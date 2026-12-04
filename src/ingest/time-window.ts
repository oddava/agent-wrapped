import type { AdapterParseContext } from './types.js';

export const parseTimezones = new WeakMap<AdapterParseContext, string>();
export const parseWindows = new WeakMap<AdapterParseContext, { start: number; end: number }>();
const formatters = new Map<string, Intl.DateTimeFormat>();

export function zonedTimestamp(localDateTime: string, timezone: string): number {
  let formatter = formatters.get(timezone);
  if (!formatter) {
    formatter = new Intl.DateTimeFormat('en-GB', {
      timeZone: timezone, calendar: 'iso8601', numberingSystem: 'latn', hourCycle: 'h23',
      year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit',
    });
    formatters.set(timezone, formatter);
  }
  const target = Date.parse(localDateTime + 'Z');
  if (!Number.isFinite(target)) return NaN;
  const represented = (instant: number) => {
    const parts = Object.fromEntries(formatter.formatToParts(instant).map(part => [part.type, part.value]));
    return Date.parse(`${parts.year!.padStart(4, '0')}-${parts.month}-${parts.day}T${parts.hour}:${parts.minute}:${parts.second}Z`);
  };
  // Sampling both sides also covers midnight offset changes and ambiguous local times.
  const day = 86_400_000;
  const candidates = [-day, 0, day].map(delta => target - (represented(target + delta) - (target + delta)));
  const matches = candidates.filter(instant => represented(instant) === target);
  if (matches.length) return Math.min(...matches);
  // When a clock jumps over the requested wall time, use the later compatible instant.
  return Math.max(...candidates);
}

export function yearWindow(year: number, timezone: string) {
  if (!Number.isInteger(year) || year < 1 || year > 9998) throw new RangeError('INVALID_YEAR');
  const boundary = (value: number) => zonedTimestamp(`${String(value).padStart(4, '0')}-01-01T00:00:00`, timezone);
  return { start: boundary(year), end: boundary(year + 1) };
}
