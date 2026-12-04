export const MINUTE_MS = 60_000;
export const DAY_MS = 86_400_000;
export const ACTIVE_GAP_MINUTES = 10;
const formatters = new Map();
const QUARTER_HOUR_MS = 900_000;
const UTC_FAST_START = Date.UTC(100, 0, 1);
const UTC_FAST_END = Date.UTC(10_000, 0, 1);
const dateLabels = new Map();
// Cache verified constant UTC offset (in ms) per 15-minute UTC bucket; null marks a bucket straddling a DST transition.
const offsetCaches = new Map();
function formatPartsSlow(tsMs, timezone) {
    let formatter = formatters.get(timezone);
    if (!formatter) {
        formatter = new Intl.DateTimeFormat('en-GB', {
            timeZone: timezone, calendar: 'iso8601', numberingSystem: 'latn',
            year: 'numeric', month: '2-digit', day: '2-digit',
            hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23',
        });
        formatters.set(timezone, formatter);
    }
    const parts = formatter.formatToParts(tsMs);
    let y = '', m = '', d = '', h = '', min = '', s = '';
    for (let i = 0; i < parts.length; i++) {
        const p = parts[i];
        if (p.type === 'year')
            y = p.value;
        else if (p.type === 'month')
            m = p.value;
        else if (p.type === 'day')
            d = p.value;
        else if (p.type === 'hour')
            h = p.value;
        else if (p.type === 'minute')
            min = p.value;
        else if (p.type === 'second')
            s = p.value;
    }
    const yearNum = Number(y);
    const monthNum = Number(m);
    const dayNum = Number(d);
    const hourNum = Number(h);
    const minuteNum = Number(min);
    const secondNum = Number(s);
    const date = `${y.padStart(4, '0')}-${m}-${d}`;
    const civilMs = Date.UTC(yearNum, monthNum - 1, dayNum, hourNum, minuteNum, secondNum);
    return {
        date,
        hour: hourNum,
        minuteOfDay: hourNum * 60 + minuteNum,
        second: secondNum,
        dayOfWeek: new Date(Date.UTC(yearNum, monthNum - 1, dayNum)).getUTCDay(),
        offsetMs: civilMs - Math.floor(tsMs / 1000) * 1000,
    };
}
export function localParts(tsMs, timezone) {
    if (timezone === 'UTC' && tsMs >= UTC_FAST_START && tsMs < UTC_FAST_END)
        return shiftedParts(tsMs);
    let cache = offsetCaches.get(timezone);
    if (!cache) {
        cache = new Map();
        offsetCaches.set(timezone, cache);
    }
    const bucket = Math.floor(tsMs / QUARTER_HOUR_MS);
    let offsetMs = cache.get(bucket);
    if (offsetMs === undefined) {
        const startMs = bucket * QUARTER_HOUR_MS;
        const endMs = startMs + QUARTER_HOUR_MS - 1000;
        const a = formatPartsSlow(startMs, timezone).offsetMs;
        const b = formatPartsSlow(endMs, timezone).offsetMs;
        offsetMs = a === b ? a : null;
        if (cache.size > 40_000)
            cache.clear();
        cache.set(bucket, offsetMs);
    }
    if (offsetMs === null) {
        const slow = formatPartsSlow(tsMs, timezone);
        return {
            date: slow.date,
            hour: slow.hour,
            minuteOfDay: slow.minuteOfDay,
            second: slow.second,
            dayOfWeek: slow.dayOfWeek,
        };
    }
    return shiftedParts(tsMs + offsetMs);
}
function shiftedParts(shiftedMs) {
    const shifted = new Date(shiftedMs);
    const civilDay = Math.floor(shifted.getTime() / DAY_MS);
    let date = dateLabels.get(civilDay);
    if (date === undefined) {
        const year = String(shifted.getUTCFullYear()).padStart(4, '0');
        const month = String(shifted.getUTCMonth() + 1).padStart(2, '0');
        const day = String(shifted.getUTCDate()).padStart(2, '0');
        date = `${year}-${month}-${day}`;
        if (dateLabels.size >= 1024)
            dateLabels.clear();
        dateLabels.set(civilDay, date);
    }
    const hour = shifted.getUTCHours();
    const minute = shifted.getUTCMinutes();
    const second = shifted.getUTCSeconds();
    return {
        date,
        hour,
        minuteOfDay: hour * 60 + minute,
        second,
        dayOfWeek: shifted.getUTCDay(),
    };
}
const dateMs = (date) => Date.parse(date + 'T00:00:00Z');
export const addDays = (date, days) => new Date(dateMs(date) + days * DAY_MS).toISOString().slice(0, 10);
export const dayDistance = (start, end) => (dateMs(end) - dateMs(start)) / DAY_MS;
export const monday = (date) => addDays(date, -((new Date(dateMs(date)).getUTCDay() + 6) % 7));
export function datesBetween(start, end, step = 1) {
    return Array.from({ length: Math.max(0, Math.floor(dayDistance(start, end) / step) + 1) }, (_, i) => addDays(start, i * step));
}
export function codingDate(parts) {
    return parts.minuteOfDay < 240 ? addDays(parts.date, -1) : parts.date;
}
/** Resolve a civil boundary against the offsets on both sides of a zone transition. */
export function localTimestamp(date, minute, timezone) {
    const target = dateMs(date) + minute * MINUTE_MS;
    const asCivil = (instant) => {
        const local = localParts(instant, timezone);
        return dateMs(local.date) + local.minuteOfDay * MINUTE_MS + local.second * 1000;
    };
    const candidates = [-DAY_MS * 2, 0, DAY_MS * 2].map((delta) => {
        const sample = target + delta;
        return target - (asCivil(sample) - sample);
    }).sort((a, b) => a - b);
    const exact = candidates.find((instant) => asCivil(instant) === target);
    if (exact !== undefined)
        return exact;
    // A skipped civil time starts at the transition, including a skipped calendar day.
    let lo = candidates[0], hi = candidates.at(-1);
    while (hi - lo > 1) {
        const mid = Math.floor((lo + hi) / 2);
        if (asCivil(mid) >= target)
            hi = mid;
        else
            lo = mid;
    }
    return hi;
}
export function calendarWindow(year, timezone) {
    return {
        start: localTimestamp(`${year}-01-01`, 0, timezone),
        end: localTimestamp(`${year + 1}-01-01`, 0, timezone),
    };
}
export function formatClock(minute) {
    return `${String(Math.floor(minute / 60)).padStart(2, '0')}:${String(minute % 60).padStart(2, '0')}`;
}
export function makeActiveSpans(timestamps, gapMinutes = ACTIVE_GAP_MINUTES, bounds) {
    const sorted = [...new Set(timestamps)].sort((a, b) => a - b);
    const spans = [];
    let first = sorted[0];
    let last = first;
    for (const ts of [...sorted.slice(1), Infinity]) {
        if (first === undefined || last === undefined)
            break;
        if (ts - last <= gapMinutes * MINUTE_MS) {
            last = ts;
            continue;
        }
        const start = Math.max(first, bounds?.start ?? -Infinity);
        const end = Math.min(first === last ? last + MINUTE_MS : last, bounds?.end ?? Infinity);
        if (start < end)
            spans.push({ start, end });
        first = last = ts;
    }
    return spans;
}
export function unionSpans(spans) {
    const merged = [];
    for (const span of [...spans].sort((a, b) => a.start - b.start || a.end - b.end)) {
        const last = merged.at(-1);
        if (last && span.start <= last.end)
            last.end = Math.max(last.end, span.end);
        else
            merged.push({ ...span });
    }
    return merged;
}
export const spanMinutes = (spans) => spans.reduce((sum, { start, end }) => sum + (end - start) / MINUTE_MS, 0);
export function computeActiveTime(events, bounds) {
    const times = new Map();
    for (const { sessionId, tsMs } of events) {
        const list = times.get(sessionId) ?? [];
        list.push(tsMs);
        times.set(sessionId, list);
    }
    const perSession = new Map([...times].map(([id, stamps]) => [id, makeActiveSpans(stamps, ACTIVE_GAP_MINUTES, bounds)]));
    const wallSpans = unionSpans([...perSession.values()].flat());
    const wallClockActiveMinutes = spanMinutes(wallSpans);
    const agentActiveMinutes = [...perSession.values()].reduce((sum, spans) => sum + spanMinutes(spans), 0);
    const sensitivity = (gap) => spanMinutes(unionSpans([...times.values()].flatMap((stamps) => makeActiveSpans(stamps, gap, bounds))));
    return {
        perSession, wallSpans, wallClockActiveMinutes, agentActiveMinutes,
        wallClockSensitivity5m: sensitivity(5),
        wallClockSensitivity15m: sensitivity(15),
        parallelismFactor: wallClockActiveMinutes ? agentActiveMinutes / wallClockActiveMinutes : null,
    };
}
export function dailyActiveMinutes(spans, timezone, boundary = 0) {
    const totals = new Map();
    const boundaries = new Map();
    for (const span of spans) {
        const local = localParts(span.start, timezone);
        let date = local.minuteOfDay < boundary ? addDays(local.date, -1) : local.date;
        let start = span.start;
        while (start < span.end) {
            const next = addDays(date, 1);
            let cut = boundaries.get(next);
            if (cut === undefined) {
                cut = localTimestamp(next, boundary, timezone);
                boundaries.set(next, cut);
            }
            const end = Math.min(cut, span.end);
            if (end > start)
                totals.set(date, (totals.get(date) ?? 0) + (end - start) / MINUTE_MS);
            start = Math.max(start, end);
            date = next;
        }
    }
    return totals;
}
export function circularMean(minutes) {
    if (!minutes.length)
        return { minute: null, resultantR: 0 };
    const angle = Math.PI / 720;
    let x = 0, y = 0;
    for (const minute of minutes) {
        x += Math.cos(minute * angle);
        y += Math.sin(minute * angle);
    }
    const resultantR = Math.min(1, Math.hypot(x, y) / minutes.length);
    const minute = resultantR < 1e-12 ? null : (Math.round(Math.atan2(y, x) / angle) + 1440) % 1440;
    return { minute, resultantR };
}
export function chronotypeFor(minute, resultantR) {
    if (minute === null || resultantR < 0.25)
        return 'Round-the-Clock';
    if (minute < 300 || minute >= 1320)
        return 'Nocturnal';
    if (minute < 600)
        return 'Dawn';
    if (minute < 1020)
        return 'Daylight';
    return 'Twilight';
}
