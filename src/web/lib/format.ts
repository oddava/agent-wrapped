/**
 * Typography for numbers. Thin-space thousands, real minus, en-dash ranges.
 * Every displayed number in the report flows through here.
 */
const THIN = ' ';
const MINUS = '−';

const MONTHS = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
const MONTHS_TITLE = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

/**
 * Counts: exact with comma grouping below a million ("1,640", "412,903");
 * three significant figures with a unit above ("50.4M", "1.2B").
 * One formatter for every count, so a headline never contradicts the sentence under it.
 */
export function fmtCount(n: number): string {
  if (!Number.isFinite(n)) return '—';
  const sign = n < 0 ? MINUS : '';
  const a = Math.abs(n);
  if (a < 1e6) return sign + groupDigits(Math.round(a));
  if (a < 1e9) return sign + sig3(a / 1e6) + 'M';
  return sign + sig3(a / 1e9) + 'B';
}

/** "1 session", "2 sessions", "1,640 files". */
export function fmtN(n: number, singular: string, plural = `${singular}s`): string {
  return `${fmtCount(n)} ${Math.round(n) === 1 ? singular : plural}`;
}

/** Always exact, grouped with commas. Used by the Data Receipt. */
export function fmtExact(n: number): string {
  if (!Number.isFinite(n)) return '—';
  return (n < 0 ? MINUS : '') + groupDigits(Math.round(Math.abs(n)));
}

function groupDigits(n: number): string {
  return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}

function sig3(v: number): string {
  if (v >= 100) return String(Math.round(v));
  if (v >= 10) return v.toFixed(1).replace(/\.0$/, '');
  return v.toFixed(2).replace(/0$/, '').replace(/\.$/, '');
}

/** Estimated values: ≤ 2 significant figures, always prefixed with ≈. */
export function fmtApprox(n: number, unit = ''): string {
  if (!Number.isFinite(n)) return '—';
  const a = Math.abs(n);
  let s: string;
  if (a === 0) s = '0';
  else if (a < 10) s = (Math.round(a * 10) / 10).toString();
  else {
    const mag = Math.pow(10, Math.floor(Math.log10(a)) - 1);
    const r = Math.round(a / mag) * mag;
    s = r >= 10_000 ? fmtCount(r) : groupDigits(r);
  }
  return `≈${THIN}${n < 0 ? MINUS : ''}${s}${unit}`;
}

export function fmtPct(share: number, digits = 0): string {
  if (!Number.isFinite(share)) return '—';
  return `${(share * 100).toFixed(digits)}%`;
}

export function fmtRatio(r: number | null, digits = 1): string {
  if (r === null || !Number.isFinite(r)) return '—';
  return `${r.toFixed(digits)}${THIN}:${THIN}1`;
}

export function fmtMinutes(min: number): string {
  if (!Number.isFinite(min) || min <= 0) return '0m';
  const h = Math.floor(min / 60);
  const m = Math.round(min % 60);
  if (h === 0) return `${m}m`;
  if (m === 0) return `${h}h`;
  return `${h}h${THIN}${m}m`;
}

export function fmtHours(h: number): string {
  if (!Number.isFinite(h)) return '—';
  return h >= 100 ? `${fmtCount(Math.round(h))}${THIN}h` : `${h.toFixed(1).replace(/\.0$/, '')}${THIN}h`;
}

export function fmtUsd(v: number | null): string {
  if (v === null || !Number.isFinite(v)) return '—';
  const sign = v < 0 ? MINUS : '';
  const a = Math.abs(v);
  const body = a >= 100 ? groupDigits(Math.round(a)) : a.toFixed(2);
  return `${sign}$${body}`;
}

/**
 * The rounding unit for a family of related dollar estimates: cents under $100,
 * whole dollars under $10,000, three significant figures above. Pass the largest
 * figure of the family so every figure (and their differences) round alike.
 */
export function usdUnit(largest: number): number {
  const a = Math.abs(largest);
  if (!Number.isFinite(a) || a < 100) return 0.01;
  if (a < 10_000) return 1;
  return Math.pow(10, Math.floor(Math.log10(a)) - 2);
}

export function roundUsd(v: number, unit: number): number {
  return Math.round(v / unit) * unit;
}

/** "≈ $4.80", "≈ $1,240", "≈ $48,300" — estimates carry ≈, and two decimals under $100. */
export function fmtUsdApprox(v: number | null, unit?: number): string {
  if (v === null || !Number.isFinite(v)) return '—';
  const u = unit ?? usdUnit(v);
  const r = roundUsd(v, u);
  const a = Math.abs(r);
  const body = u < 1 ? a.toFixed(2) : groupDigits(Math.round(a));
  return `≈${THIN}${r < 0 ? MINUS : ''}$${body}`;
}

/**
 * Work time in human units. Input is working hours (8 h days, 40 h weeks,
 * 160 h months, 2,000 h years); output is never "≈ 0 years" or "≈ 0.1 months".
 */
export function fmtWorkDuration(hours: number): string {
  if (!Number.isFinite(hours) || hours <= 0) return '—';
  const pick = (v: number, one: string, many: string) => {
    const r = v >= 2 ? Math.round(v) : Math.round(v * 10) / 10;
    const n = r >= 2 ? fmtCount(r) : String(r);
    return `≈${THIN}${n} ${r === 1 ? one : many}`;
  };
  if (hours < 1) return pick(Math.max(1, Math.round(hours * 60)), 'minute', 'minutes');
  if (hours < 16) return pick(hours, 'hour', 'hours');
  if (hours < 80) return pick(hours / 8, 'workday', 'workdays');
  if (hours < 320) return pick(hours / 40, 'week', 'weeks');
  if (hours < 2000) return pick(hours / 160, 'month', 'months');
  return pick(hours / 2000, 'year', 'years');
}

export function fmtBytes(b: number): string {
  if (!Number.isFinite(b)) return '—';
  if (b < 1024) return `${b}${THIN}B`;
  if (b < 1024 ** 2) return `${(b / 1024).toFixed(1)}${THIN}KiB`;
  if (b < 1024 ** 3) return `${(b / 1024 ** 2).toFixed(1)}${THIN}MiB`;
  return `${(b / 1024 ** 3).toFixed(2)}${THIN}GiB`;
}

function parseIsoDate(date: string): { y: number; m: number; d: number } | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(date);
  if (!m) return null;
  return { y: Number(m[1]), m: Number(m[2]) - 1, d: Number(m[3]) };
}

/** "14 OCT" */
export function fmtDayCaps(date: string): string {
  const p = parseIsoDate(date);
  if (!p) return date;
  return `${p.d} ${MONTHS[p.m] ?? ''}`;
}

/** "14 Oct 2026" */
export function fmtDayLong(date: string): string {
  const p = parseIsoDate(date);
  if (!p) return date;
  return `${p.d} ${MONTHS_TITLE[p.m] ?? ''} ${p.y}`;
}

export function fmtRange(a: string | null, b: string | null): string {
  if (!a || !b) return '—';
  return `${fmtDayCaps(a)} – ${fmtDayCaps(b)}`;
}

export function weekdayOf(date: string): number {
  const p = parseIsoDate(date);
  if (!p) return 0;
  const js = new Date(Date.UTC(p.y, p.m, p.d)).getUTCDay();
  return (js + 6) % 7; // 0 = Mon
}

export function monthOf(date: string): number {
  return parseIsoDate(date)?.m ?? 0;
}

export function monthCaps(m: number): string {
  return MONTHS[m] ?? '';
}

export function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

export function hhmm(minuteOfDay: number): string {
  const m = ((Math.round(minuteOfDay) % 1440) + 1440) % 1440;
  return `${pad2(Math.floor(m / 60))}:${pad2(m % 60)}`;
}

/** REV stamp for title blocks, e.g. "2026.12" */
export function revStamp(iso: string): string {
  const p = parseIsoDate(iso);
  return p ? `${p.y}.${pad2(p.m + 1)}` : '—';
}

/** Round to a fixed number of decimals for SVG attributes (determinism + small payload). */
export function r1(n: number): number {
  return Math.round(n * 10) / 10;
}
export function r2(n: number): number {
  return Math.round(n * 100) / 100;
}

export function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

/**
 * Method notes come from the receipt, never from the UI's imagination.
 * Finds the first receipt method whose metric name contains any keyword.
 */
export function methodFor(
  methods: ReadonlyArray<{ metric: string; formula: string }>,
  ...keywords: string[]
): string {
  const hit = methods.find((m) => keywords.some((k) => m.metric.toLowerCase().includes(k.toLowerCase())));
  return hit ? `${hit.metric}: ${hit.formula}` : 'The exact formula is printed in the Data Receipt (press R).';
}
