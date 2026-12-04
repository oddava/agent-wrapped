import { estimate, groupBy, HARNESS_NAMES, lowerBound, mean, median, pct, quantile } from './dataset.js';
import { contextFill, normalizeModelId } from './models.js';
import { computePricing, PRICING_CATALOG_DATE } from './pricing.js';
import { pickWrittenAnchor, WORDS_PER_TOKEN } from './anchors.js';
import { addDays, chronotypeFor, circularMean, datesBetween, dayDistance, formatClock, localTimestamp, makeActiveSpans, MINUTE_MS, monday, spanMinutes, unionSpans, } from './time.js';
import { mannWhitneyU, normalizedEntropy, permutationTurningPoint } from './statistics.js';
export const TOOL_LABELS = {
    investigate: 'Investigate', modify: 'Modify', execute: 'Execute', delegate: 'Delegate',
    research: 'Research', plan: 'Plan', integrate: 'Integrate', other: 'Other',
};
const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const countIn = (events, start, end) => lowerBound(events, end, (e) => e.tsMs) - lowerBound(events, start, (e) => e.tsMs);
export function buildRhythm(d, onNight) {
    const prompts = d.humanPrompts.filter((p) => d.capability(p.sessionId, 'humanPromptTimestamps') !== 'absent');
    const clockSource = prompts.length || d.capabilities.humanPromptTimestamps !== 'absent' ? 'human' : 'agent';
    const clockEvents = clockSource === 'human' ? prompts : d.agentRequests.filter((r) => d.capability(r.sessionId, 'agentRequestTimestamps') !== 'absent');
    const grouped = groupBy(clockEvents, (e) => d.codingDate(e.tsMs));
    const hourlyDistribution = Array(24).fill(0);
    const weighted = [];
    for (const group of grouped.values()) {
        for (const e of group) {
            const { hour } = d.local(e.tsMs);
            hourlyDistribution[hour]++;
        }
        // Evenly sample the full day so the cap does not prefer the earliest prompts.
        const n = Math.min(30, group.length);
        for (let i = 0; i < n; i++) {
            const p = group[Math.floor((i + 0.5) * group.length / n)];
            weighted.push(d.local(p.tsMs).minuteOfDay + d.local(p.tsMs).second / 60);
        }
    }
    const solarEligible = clockEvents.length >= 40 && grouped.size >= 5;
    const center = circularMean(weighted);
    const peak = solarEligible && center.resultantR >= 0.25 ? center.minute : null;
    const peakTimeFormatted = peak === null ? null : formatClock(peak);
    const solarNoon = {
        eligible: solarEligible, peakMinuteOfDay: peak, peakTimeFormatted,
        resultantR: solarEligible ? center.resultantR : null,
        chronotype: solarEligible && clockSource === 'human' ? chronotypeFor(peak, center.resultantR) : null,
        hourlyDistribution, clockSource,
        copy: solarEligible ? peakTimeFormatted
            ? `${clockSource === 'human' ? 'Your coding clock' : 'Your agent clock'} peaks around ${peakTimeFormatted} local time (${weighted.length.toLocaleString('en-US')} sampled ${clockSource === 'human' ? 'prompts' : 'requests'}).`
            : `No single peak hour — ${clockSource === 'human' ? 'you work' : 'your agents run'} evenly around the clock.`
            : 'Too few timestamps to call a daily rhythm yet.',
    };
    const grid7x24 = Array.from({ length: 7 }, () => Array(24).fill(0));
    for (const prompt of prompts) {
        const { dayOfWeek, hour } = d.local(prompt.tsMs);
        grid7x24[(dayOfWeek + 6) % 7][hour]++;
    }
    const rows = grid7x24.map((row) => row.reduce((a, b) => a + b, 0));
    const cols = Array.from({ length: 24 }, (_, h) => grid7x24.reduce((n, row) => n + row[h], 0));
    let best = null;
    let raw = null;
    for (const [day, row] of grid7x24.entries()) {
        for (const [hour, count] of row.entries()) {
            if (!count)
                continue;
            const lift = count * prompts.length / (rows[day] * cols[hour]);
            const cell = { day, hour, count, lift };
            if (!raw || count > raw.count)
                raw = cell;
            if (count >= 8 && (!best || lift > best.lift || (lift === best.lift && count > best.count)))
                best = cell;
        }
    }
    const witchEligible = prompts.length >= 150;
    const cell = witchEligible ? best ?? raw : null;
    const label = cell ? `${DAYS[cell.day]}, ${formatClock(cell.hour * 60)}` : null;
    const witchingHour = {
        eligible: !!cell, dayOfWeek: cell?.day ?? null, hour: cell?.hour ?? null, label,
        lift: witchEligible ? best?.lift ?? null : null, isRawMaxFallback: !!cell && !best, grid7x24,
        copy: cell
            ? best && best.lift >= 2.0
                ? `${label} is your signature slot — ${cell.count.toLocaleString('en-US')} prompts (${estimate(best.lift)}× your usual pace).`
                : best
                    ? `No single standout hour — your schedule stays pretty even (busiest: ${label}, ${cell.count.toLocaleString('en-US')} prompts).`
                    : `${label} was your busiest hour of the week.`
            : 'Not enough human prompts to call a signature hour yet.',
    };
    let longest = null, night = null;
    const nightWindows = new Map();
    for (const span of d.active.wallSpans) {
        if (span.end - span.start < 60 * MINUTE_MS || countIn(prompts, span.start, span.end + 1) < 3)
            continue;
        if (!longest || span.end - span.start > longest.end - longest.start)
            longest = span;
        const nightDates = datesBetween(addDays(d.local(span.start).date, -1), d.local(span.end).date);
        const nightOverlap = nightDates.reduce((sum, date) => {
            let range = nightWindows.get(date);
            if (!range) {
                range = { start: localTimestamp(date, 1320, d.timezone), end: localTimestamp(addDays(date, 1), 300, d.timezone) };
                nightWindows.set(date, range);
            }
            return sum + Math.max(0, Math.min(span.end, range.end) - Math.max(span.start, range.start));
        }, 0);
        if (nightOverlap >= 30 * MINUTE_MS && (!night || span.end - span.start > night.end - night.start))
            night = span;
    }
    onNight?.(night);
    const longestSpan = night ?? longest;
    const startLocal = longestSpan ? d.local(longestSpan.start) : null;
    const endLocal = longestSpan ? d.local(longestSpan.end) : null;
    const dateRangeLabel = startLocal && endLocal ? startLocal.date === endLocal.date ? startLocal.date : `${startLocal.date} – ${endLocal.date}` : null;
    const longestNight = {
        eligible: !!longestSpan, isDayFallback: !night && !!longest, dateRangeLabel,
        startTimeLabel: startLocal ? formatClock(startLocal.minuteOfDay) : null,
        endTimeLabel: endLocal ? formatClock(endLocal.minuteOfDay) : null,
        activeMinutes: longestSpan ? spanMinutes([longestSpan]) : 0,
        humanPrompts: longestSpan ? countIn(prompts, longestSpan.start, longestSpan.end + 1) : 0,
        copy: longestSpan ? `Longest ${night ? 'late-night' : 'daytime'} stretch: ≈ ${estimate(spanMinutes([longestSpan]))} active minutes straight.`
            : 'No single stretch hit the 60-minute threshold yet.',
    };
    const activeDays = [...groupBy(prompts, (p) => d.codingDate(p.tsMs)).keys()]
        .sort().filter((date) => (d.codingMinutes.get(date) ?? 0) >= 5);
    let topRun = 0, runStart = '', streakStart = '', streakEnd = '', restStart = '', restEnd = '', topRest = 0;
    for (const [i, date] of activeDays.entries()) {
        const previous = activeDays[i - 1];
        if (!previous || dayDistance(previous, date) > 1) {
            runStart = date;
            const rest = previous ? dayDistance(previous, date) - 1 : 0;
            if (previous && rest > topRest) {
                topRest = rest;
                restStart = addDays(previous, 1);
                restEnd = addDays(date, -1);
            }
        }
        const run = dayDistance(runStart, date) + 1;
        if (run > topRun) {
            topRun = run;
            streakStart = runStart;
            streakEnd = date;
        }
    }
    const exhale = d.capturedWindow.daysSpanned >= 30 && topRest >= 4;
    const codingWindow = d.events.length ? dayDistance(d.codingDate(d.events[0].tsMs), d.codingDate(d.events.at(-1).tsMs)) + 1 : 0;
    const streaks = {
        longestStreakDays: topRun, longestStreakRange: topRun >= 3 ? `${streakStart} – ${streakEnd}` : null,
        longestExhaleDays: exhale ? topRest : null, longestExhaleRange: exhale ? `${restStart} – ${restEnd}` : null,
        activeDayRatio: codingWindow ? activeDays.length / codingWindow : 0,
        copy: [
            topRun >= 3 ? `${topRun} days straight without missing a beat.` : topRun === 2 ? 'Two days back-to-back.' : '',
            exhale ? `Longest breather: ${topRest} days offline while your agents waited patiently.` : '',
        ].filter(Boolean).join(' '),
    };
    const weekdays = [], weekends = [];
    const isWeekend = (date) => [0, 6].includes(new Date(`${date}T00:00:00Z`).getUTCDay());
    for (const date of activeDays)
        (isWeekend(date) ? weekends : weekdays).push(d.codingMinutes.get(date));
    const eligible = weekdays.length >= 15 && weekends.length >= 6 && d.capabilities.humanPromptTimestamps === 'present';
    const test = eligible ? mannWhitneyU(weekends, weekdays) : null;
    const ratio = test ? mean(weekends) / mean(weekdays) : null;
    const significant = !!test && ratio !== null && test.pValue < 0.05 && (ratio >= 1.4 || ratio <= 0.7);
    const weekdayProjects = new Set(), weekendProjects = new Set();
    for (const p of prompts) {
        const project = d.sessionMap.get(p.sessionId)?.projectHmac;
        if (project)
            (isWeekend(d.codingDate(p.tsMs)) ? weekendProjects : weekdayProjects).add(project);
    }
    return {
        solarNoon, witchingHour, longestNight, streaks,
        weekendContrast: {
            eligible, significant, ratioActiveMinutes: ratio, pValue: test?.pValue ?? null,
            weekendOnlyProjects: significant ? [...weekendProjects].filter((project) => !weekdayProjects.has(project)).length : null,
            copy: significant ? `Qualifying weekend days averaged ≈ ${estimate(ratio)}× the active minutes of qualifying weekdays.`
                : eligible ? 'The recorded weekday and weekend contrast fell below the evidence thresholds.' : 'There are too few qualifying days for a weekday and weekend comparison.',
        },
    };
}
export function buildCraft(d) {
    const tools = d.toolCalls.filter((t) => d.capability(t.sessionId, 'toolNames') !== 'absent');
    const requests = d.agentRequests.filter((r) => d.capability(r.sessionId, 'agentRequestTimestamps') !== 'absent');
    const prompts = d.humanPrompts.filter((p) => d.capability(p.sessionId, 'humanPromptTimestamps') !== 'absent');
    const toolCoverage = d.coverage('toolNames').usable;
    const toolMode = tools.length >= 30 && toolCoverage >= 0.1;
    const groups = groupBy(tools, (t) => t.toolFamily);
    const toolMix = toolMode ? Object.entries(TOOL_LABELS).map(([family, label]) => {
        const count = groups.get(family)?.length ?? 0;
        return { family: family, label, count, share: count / tools.length };
    }) : [];
    const inv = groups.get('investigate')?.length ?? 0;
    const mod = groups.get('modify')?.length ?? 0;
    const readEditRatio = toolMode && tools.length >= 100 && mod > 0 ? inv / mod : null;
    const knownCalls = tools.filter((t) => d.capability(t.sessionId, 'toolErrors') !== 'absent');
    let totalErrors = 0, recovered = 0;
    for (const calls of groupBy(knownCalls, (t) => t.sessionId).values()) {
        for (const [i, t] of calls.entries()) {
            if (t.isError !== true)
                continue;
            totalErrors++;
            if (calls.slice(i + 1, i + 4).some((n) => n.toolFamily === t.toolFamily && n.isError === false))
                recovered++;
        }
    }
    const bounceEligible = totalErrors >= 30 && d.coverage('toolErrors').usable >= 0.1;
    const measured = knownCalls.filter((t) => t.isError !== null);
    const nemesis = bounceEligible ? [...groupBy(measured, (t) => t.toolFamily)].filter(([, calls]) => calls.length >= 50)
        .map(([family, calls]) => ({ family, rate: calls.filter((t) => t.isError).length / calls.length }))
        .sort((a, b) => b.rate - a.rate || a.family.localeCompare(b.family))[0] : undefined;
    const useLeashTools = tools.length > 0 && toolCoverage >= 0.1;
    const unit = useLeashTools ? 'tool-calls' : 'agent-requests';
    const stream = useLeashTools ? tools : requests;
    const rootedActions = groupBy(stream, (e) => d.rootId(e.sessionId));
    const promptsBySession = groupBy(prompts, (p) => p.sessionId);
    const runs = [];
    for (const [id, human] of promptsBySession) {
        if (d.capability(id, useLeashTools ? 'toolNames' : 'agentRequestTimestamps') === 'absent')
            continue;
        const entries = rootedActions.get(id) ?? [];
        for (const [i, p] of human.entries()) {
            const end = human[i + 1]?.tsMs ?? Math.max(d.sessionMap.get(id).endTsMs, entries.at(-1)?.tsMs ?? p.tsMs) + 1;
            const from = lowerBound(entries, p.tsMs, (e) => e.tsMs);
            const to = lowerBound(entries, end, (e) => e.tsMs);
            const minutes = spanMinutes(makeActiveSpans(entries.slice(from, to).map((e) => e.tsMs), undefined, d.bounds));
            runs.push({ count: to - from, minutes });
        }
    }
    const runCounts = runs.map((r) => r.count);
    const max = runs.reduce((a, b) => b.count > a.count || (b.count === a.count && b.minutes > a.minutes) ? b : a, { count: 0, minutes: 0 });
    const leashEligible = runs.length > 0 && max.count > 0;
    const actionCapability = useLeashTools ? 'toolNames' : 'agentRequestTimestamps';
    const bothCovered = (sessionId) => {
        const root = d.rootId(sessionId);
        return d.capability(root, 'humanPromptTimestamps') !== 'absent' && d.capability(sessionId, actionCapability) !== 'absent';
    };
    const humanCount = prompts.filter((p) => bothCovered(p.sessionId)).length;
    const actionCount = stream.filter((e) => bothCovered(e.sessionId)).length;
    const actionsShare = humanCount && actionCount ? actionCount / (humanCount + actionCount) : 0;
    const leashMedian = Math.round(median(runCounts));
    const leashP90 = Math.round(quantile(runCounts, 0.9));
    const unitLabel = unit === 'tool-calls' ? 'tool calls' : 'requests';
    const recoveryRate = bounceEligible ? recovered / totalErrors : null;
    const roundPct = (rate) => `${Math.round(rate * 100)}%`;
    const agentPct = Math.round(actionsShare * 100);
    const humanPct = 100 - agentPct;
    return {
        eligible: toolMode || leashEligible, fallbackMode: toolMode ? 'tools' : leashEligible ? 'conversation-shape' : 'minimal', toolMix,
        readEditRatio,
        readEditCopy: readEditRatio === null ? null : readEditRatio >= 3
            ? `${estimate(readEditRatio)} reads for every edit. Actually reading the codebase before touching it.`
            : readEditRatio < 0.8
                ? `${estimate(readEditRatio)} reads per edit — edit first, ask questions later.`
                : `${estimate(readEditRatio)} reads per edit — steady look-then-leap balance.`,
        bounceBack: {
            eligible: bounceEligible, totalErrors, recoveryRate,
            nemesisFamily: nemesis?.family ?? null, nemesisErrorRate: nemesis?.rate ?? null,
            copy: bounceEligible && recoveryRate !== null
                ? `Your agents shook off ${roundPct(recoveryRate)} of tool errors within 3 steps${nemesis ? ` — toughest tool: ${TOOL_LABELS[nemesis.family].toLowerCase()} (${roundPct(nemesis.rate)} error rate)` : ''}.`
                : 'Too few tool errors logged to measure recovery.',
        },
        leashLength: {
            eligible: leashEligible, unit, median: leashMedian, p90: leashP90, maxCount: max.count, maxActiveMinutes: max.minutes,
            copy: leashEligible
                ? leashMedian >= 12
                    ? `Median leash: ${leashMedian} ${unitLabel} per prompt. Hand over the spec and let it run.`
                    : leashMedian <= 3
                        ? `Short leash (${leashMedian} ${unitLabel} per prompt) — tight back-and-forth steering.`
                        : `Median leash: ${leashMedian} ${unitLabel} per prompt before you stepped back in.`
                : 'Not enough overlapping prompt and agent logs to measure leash length.',
        },
        pilotSplit: {
            eligible: actionsShare > 0, agentActionsShare: actionsShare, humanPromptsShare: actionsShare > 0 ? 1 - actionsShare : 0,
            copy: actionsShare > 0
                ? `Agents handled ${agentPct}% of the turns (Pilot Flying) while you steered with ${humanPct}% of the turns (Pilot Monitoring).`
                : 'Not enough overlapping logs for a control split.',
        },
        ...(toolMode && d.coverage('toolNames').full < 1
            ? { coverageNote: `Tool mixes describe the recorded calls. ${pct(toolCoverage)} of sessions supplied a tool-name stream.` } : {}),
    };
}
export function buildDelegation(d, isNocturnal = false) {
    const children = d.sessions.filter((s) => s.isSubagent && d.capability(s.sessionId, 'subagentSpawns') !== 'absent');
    const markers = d.toolCalls.filter((t) => t.isSubagentSpawn && d.capability(t.sessionId, 'subagentSpawns') !== 'absent');
    const linksByRoot = groupBy(children, (s) => d.rootId(s.sessionId));
    const spawnsByRoot = groupBy(markers, (t) => d.rootId(t.sessionId));
    const roots = new Set([...linksByRoot.keys(), ...spawnsByRoot.keys()]);
    const totalSpawns = [...roots].reduce((n, id) => n + Math.max(linksByRoot.get(id)?.length ?? 0, spawnsByRoot.get(id)?.length ?? 0), 0);
    const edges = children.flatMap((s) => (d.active.perSession.get(s.sessionId) ?? []).flatMap((span) => [
        { ts: span.start, delta: 1 }, { ts: span.end, delta: -1 },
    ])).sort((a, b) => a.ts - b.ts || a.delta - b.delta);
    let running = 0, maxConcurrent = 0, peakDateLabel = null;
    for (const { ts, delta } of edges) {
        running += delta;
        if (running > maxConcurrent) {
            maxConcurrent = running;
            peakDateLabel = d.local(ts).date;
        }
    }
    const orchestraEligible = totalSpawns >= 10 && d.capabilities.subagentSpawns === 'present';
    const compactions = d.compactions.filter((c) => d.capability(c.sessionId, 'compactions') !== 'absent');
    const requestsBySession = groupBy(d.agentRequests, (r) => r.sessionId);
    const survived = new Set();
    const turnsAfter = [];
    for (const c of compactions) {
        if (d.capability(c.sessionId, 'agentRequestTimestamps') === 'absent')
            continue;
        const requests = requestsBySession.get(c.sessionId) ?? [];
        const count = requests.length - lowerBound(requests, c.tsMs + 1, (r) => r.tsMs);
        if (count >= 5) {
            survived.add(c.sessionId);
            turnsAfter.push(count);
        }
    }
    let closest = null;
    for (const r of d.agentRequests) {
        if (d.capability(r.sessionId, 'tokenBreakdown') === 'absent')
            continue;
        const fill = contextFill(r);
        if (fill !== null && (closest === null || fill > closest))
            closest = fill;
    }
    const cliffEligible = compactions.length > 0 && d.capabilities.compactions === 'present';
    const agentEvents = [...d.agentRequests.filter((e) => d.capability(e.sessionId, 'agentRequestTimestamps') !== 'absent'),
        ...d.toolCalls.filter((e) => d.capability(e.sessionId, 'toolNames') !== 'absent')].sort((a, b) => a.tsMs - b.tsMs);
    const humanByRoot = groupBy(d.humanPrompts.filter((p) => d.capability(p.sessionId, 'humanPromptTimestamps') !== 'absent'), (p) => d.rootId(p.sessionId));
    const unattendedSpans = [];
    for (const [id, agents] of groupBy(agentEvents, (e) => e.sessionId)) {
        const prompts = humanByRoot.get(d.rootId(id));
        if (!prompts?.length)
            continue;
        for (const span of makeActiveSpans(agents.map((e) => e.tsMs), undefined, d.bounds)) {
            const before = lowerBound(prompts, span.start + 1, (p) => p.tsMs) - 1;
            for (let i = Math.max(0, before); i < prompts.length && prompts[i].tsMs < span.end; i++) {
                const start = Math.max(span.start, prompts[i].tsMs + 30 * MINUTE_MS);
                const end = Math.min(span.end, prompts[i + 1]?.tsMs ?? Infinity);
                if (start < end)
                    unattendedSpans.push({ start, end });
            }
        }
    }
    const unattended = unionSpans(unattendedSpans);
    const totalHours = spanMinutes(unattended) / 60;
    const unattendedEligible = totalHours >= 2 && d.coverage('humanPromptTimestamps').usable >= 0.1;
    const hasOvernightUnattended = unattended.some((span) => {
        const startHour = d.local(span.start).hour;
        const endHour = d.local(span.end).hour;
        return startHour >= 22 || startHour < 5 || endHour >= 22 || endHour < 5;
    });
    const factor = d.active.parallelismFactor ?? 0;
    return {
        eligible: orchestraEligible || cliffEligible || closest !== null || factor >= 1.2 || unattendedEligible,
        orchestra: {
            eligible: orchestraEligible, totalSpawns, maxConcurrent, peakDateLabel,
            copy: orchestraEligible ? `${totalSpawns.toLocaleString('en-US')} subagents spun up${maxConcurrent ? `, peaking at ${maxConcurrent} running at once` : ''}.`
                : 'Too few subagent spawns logged for an orchestra view.',
        },
        cliffDiving: {
            eligible: cliffEligible || closest !== null, totalCompactions: compactions.length, survivedSessions: survived.size,
            medianTurnsAfter: turnsAfter.length ? median(turnsAfter) : null, closestCallPct: closest,
            copy: cliffEligible ? `Hit context compaction ${compactions.length.toLocaleString('en-US')} times — and kept rolling in ${survived.size.toLocaleString('en-US')} sessions right after.`
                : closest !== null ? `Closest call: ≈ ${estimate(closest)}% of the model context window full.` : 'No compaction or context-fill logs recovered.',
        },
        parallelism: {
            eligible: factor >= 1.2, factor, agentHours: d.active.agentActiveMinutes / 60, wallClockHours: d.active.wallClockActiveMinutes / 60,
            copy: factor >= 1.2 ? `Ran at ≈ ${estimate(factor)}× parallelism — stacking agent-hours well past your own wall clock.` : factor ? 'Mostly one thread at a time — clean single-file focus.' : 'No active spans recovered.',
        },
        unattended: {
            eligible: unattendedEligible, totalHours, longestRunMinutes: unattended.reduce((max, s) => Math.max(max, spanMinutes([s])), 0),
            copy: unattendedEligible
                ? isNocturnal || hasOvernightUnattended
                    ? `≈ ${estimate(totalHours)} hours of agent work ran 30+ min after your last prompt. Somebody pulled the night shift and it wasn’t you.`
                    : `≈ ${estimate(totalHours)} hours of agent work ran 30+ min after your last prompt.`
                : 'No long unattended runs logged.',
        },
    };
}
function migration(weekly) {
    let incumbent = null;
    for (const [i, counts] of weekly.entries()) {
        const total = [...counts.values()].reduce((a, b) => a + b, 0);
        const leader = [...counts].sort(([ka, a], [kb, b]) => b - a || ka.localeCompare(kb))[0];
        if (!leader || leader[1] / total < 0.5)
            continue;
        const [family] = leader;
        if (incumbent === null)
            incumbent = family;
        if (family === incumbent || i + 4 > weekly.length)
            continue;
        const stable = weekly.slice(i, i + 4).every((week) => {
            const count = week.get(family) ?? 0;
            const volume = [...week.values()].reduce((a, b) => a + b, 0);
            return count > 0 && count / volume >= 0.5 && [...week.values()].every((n) => n <= count);
        });
        if (stable) {
            const since = weekly.slice(i);
            const volume = since.reduce((n, w) => n + [...w.values()].reduce((a, b) => a + b, 0), 0);
            return { index: i, from: incumbent, to: family, share: since.reduce((n, w) => n + (w.get(family) ?? 0), 0) / volume };
        }
    }
    return null;
}
export function buildEvolution(d) {
    const familyLabels = {
        'claude-opus': 'Claude Opus', 'claude-sonnet': 'Claude Sonnet', 'claude-haiku': 'Claude Haiku',
        'gpt-codex': 'GPT Codex', 'gpt-5': 'GPT-5', 'gpt-sol': 'GPT Sol', 'openai-o': 'OpenAI o-series',
        'gemini-pro': 'Gemini Pro', 'gemini-flash': 'Gemini Flash', 'gemini-neon': 'Gemini Neon',
        'deepseek': 'DeepSeek', 'deepseek-pro': 'DeepSeek Pro', 'deepseek-flash': 'DeepSeek Flash', 'gpt-oss': 'GPT-OSS',
    };
    const weeklyModels = d.weeks.map(() => new Map());
    const modelGroups = new Map();
    const requestBySession = groupBy(d.agentRequests, (r) => r.sessionId);
    for (const r of d.agentRequests) {
        if (!d.trendCovered(r.sessionId, 'modelIds'))
            continue;
        const { family } = normalizeModelId(r.modelId, r.provider);
        if (family === 'unknown')
            continue;
        const counts = weeklyModels[d.weekIndex(r.tsMs)];
        if (counts)
            counts.set(family, (counts.get(family) ?? 0) + 1);
        const group = modelGroups.get(family) ?? [];
        group.push(r);
        modelGroups.set(family, group);
    }
    const families = [...modelGroups].map(([family, requests]) => {
        const sessionShares = groupBy(requests, (r) => r.sessionId);
        let estimatedHours = 0;
        for (const [id, group] of sessionShares) {
            estimatedHours += spanMinutes(d.active.perSession.get(id) ?? []) * group.length / (requestBySession.get(id)?.length ?? group.length) / 60;
        }
        return {
            family, displayName: familyLabels[family] ?? normalizeModelId(requests[0].modelId).displayName,
            weeklyShares: weeklyModels.map((w) => (w.get(family) ?? 0) / ([...w.values()].reduce((a, b) => a + b, 0) || 1)),
            totalRequests: requests.length, estimatedHours, firstSeenDate: d.local(requests[0].tsMs).date,
        };
    }).sort((a, b) => b.totalRequests - a.totalRequests || a.family.localeCompare(b.family));
    const hasRetentionCliff = d.capturedWindow.perHarness.some((h) => h.likelyTruncated);
    const completeModels = !hasRetentionCliff && d.sessions.every((s) => d.trendCovered(s.sessionId, 'modelIds'));
    const modelMove = completeModels ? migration(weeklyModels) : null;
    const prompts = d.humanPrompts.filter((p) => d.trendCovered(p.sessionId, 'humanPromptTimestamps'));
    const weeklyHarnesses = d.weeks.map(() => new Map());
    for (const p of prompts) {
        const w = weeklyHarnesses[d.weekIndex(p.tsMs)];
        if (w)
            w.set(p.harness, (w.get(p.harness) ?? 0) + 1);
    }
    const completePrompts = !hasRetentionCliff && d.parentSessions.every((s) => d.trendCovered(s.sessionId, 'humanPromptTimestamps'));
    const harnessMove = completePrompts ? migration(weeklyHarnesses) : null;
    const usedHarnesses = new Set(d.sessions.map((s) => s.harness));
    const harnessShares = [...groupBy(prompts, (p) => p.harness)].map(([harness, p]) => ({
        harness, displayName: HARNESS_NAMES[harness], share: p.length / prompts.length, prompts: p.length,
    })).sort((a, b) => b.prompts - a.prompts || a.harness.localeCompare(b.harness));
    const loyaltyIndex = harnessShares.length ? 1 - normalizedEntropy(harnessShares.map((s) => s.prompts)) : 0;
    const switchDays = [...groupBy(d.events, (e) => d.codingDate(e.tsMs)).values()]
        .filter((e) => new Set(e.map((x) => x.harness)).size >= 2).length;
    const fullWeeks = d.weeks.filter((w) => d.capturedWindow.startDate !== null && d.capturedWindow.endDate !== null &&
        w >= d.capturedWindow.startDate && addDays(w, 6) <= d.capturedWindow.endDate);
    const weekActivity = new Map();
    for (const [date, minutes] of d.codingMinutes) {
        const week = monday(date);
        weekActivity.set(week, (weekActivity.get(week) ?? 0) + minutes);
    }
    const promptSeries = completePrompts && prompts.length > 0;
    const comparableTime = !hasRetentionCliff && d.sessions.every((s) => d.trendCovered(s.sessionId, 'agentRequestTimestamps'));
    const series = fullWeeks.map((w) => promptSeries
        ? [...(weeklyHarnesses[d.weeks.indexOf(w)]?.values() ?? [])].reduce((a, b) => a + b, 0)
        : weekActivity.get(w) ?? 0);
    const turn = (promptSeries || comparableTime) ? permutationTurningPoint(series, d.seed) : null;
    const detected = !!turn && turn.pValue < 0.05 && (turn.ratio >= 1.5 || turn.ratio <= 0.67);
    const week = detected ? fullWeeks[turn.split] : null;
    const spawnTime = d.toolCalls.find((t) => t.isSubagentSpawn)?.tsMs ?? d.sessions.find((s) => s.isSubagent)?.startTsMs;
    const firsts = [
        ...(modelMove ? [{ week: d.weeks[modelMove.index], label: 'model migration' }] : []),
        ...(harnessMove ? [{ week: d.weeks[harnessMove.index], label: 'harness switch' }] : []),
        ...(spawnTime === undefined ? [] : [{ week: monday(d.local(spawnTime).date), label: 'first recorded subagent' }]),
        ...[...groupBy(d.parentSessions, (s) => s.harness).values()].slice(1)
            .map((s) => ({ week: monday(d.local(s[0].startTsMs).date), label: `first use of ${HARNESS_NAMES[s[0].harness]}` })),
    ];
    const first = week ? firsts.find((f) => Math.abs(dayDistance(f.week, week)) <= 7) : undefined;
    return {
        eligible: d.capturedWindow.daysSpanned >= 14 && (families.length > 0 || usedHarnesses.size > 1 || !!turn),
        modelRiver: {
            weeks: d.weeks, families,
            migration: {
                detected: !!modelMove, weekStart: modelMove ? d.weeks[modelMove.index] : null,
                fromFamily: modelMove?.from ?? null, toFamily: modelMove?.to ?? null, shareAfter: modelMove?.share ?? null,
                copy: modelMove ? `Switched lanes from ${familyLabels[modelMove.from]} to ${familyLabels[modelMove.to]} — held 50%+ of requests for four straight weeks.`
                    : hasRetentionCliff ? 'Earlier logs were clipped by local retention, so model-migration detection is skipped.'
                        : 'Stuck with the same core model lineup — no big mid-year plot twist.',
            },
        },
        harnessPolyglot: {
            harnessCount: usedHarnesses.size, loyaltyIndex, switchDays, defectionWeek: harnessMove ? d.weeks[harnessMove.index] : null,
            shares: harnessShares,
            copy: harnessShares.length
                ? harnessShares.length > 1
                    ? `Split prompts across ${harnessShares.length} harnesses, switching mid-day on ${switchDays} coding days.`
                    : `All-in on ${harnessShares[0].displayName} across the captured window.`
                : 'Session metadata identifies your harnesses; prompt shares were not logged.',
        },
        turningPoint: {
            eligible: !!turn, detected, weekStart: week, ratio: turn && Number.isFinite(turn.ratio) ? turn.ratio : null,
            pValue: turn?.pValue ?? null, coOccurringFirst: first?.label ?? null,
            copy: detected ? `Activity shifted the week of ${week} — weekly ${promptSeries ? 'prompts' : 'active minutes'} changed noticeably${first ? `, right around your ${first.label}` : ''}.`
                : turn ? 'Steady cadence week to week — no sudden inflection point.'
                    : hasRetentionCliff ? 'Local retention clipped earlier logs, so turning-point detection is skipped.'
                        : 'Not enough full weeks in view to test for a turning point yet.',
        },
    };
}
export function buildScale(d) {
    const measured = d.agentRequests.filter((r) => d.capability(r.sessionId, 'tokenBreakdown') !== 'absent');
    const cacheAbsent = d.capabilities.cacheTokens === 'absent';
    const tokens = measured.length && d.coverage('tokenBreakdown').usable >= 0.1 ? measured.reduce((acc, r) => {
        const hasCache = !cacheAbsent && d.capability(r.sessionId, 'cacheTokens') !== 'absent';
        const reread = hasCache ? r.cacheRead : 0;
        const fresh = r.inputUncached + (hasCache ? r.cacheWrite5m + r.cacheWrite1h : 0);
        acc.written += r.output;
        acc.readFresh += fresh;
        acc.rereadCache += reread;
        if (d.capability(r.sessionId, 'reasoningTokens') !== 'absent')
            acc.reasoning += r.reasoning;
        acc.totalProcessed += r.output + fresh + reread;
        return acc;
    }, { written: 0, readFresh: 0, rereadCache: 0, reasoning: 0, totalProcessed: 0 }) : null;
    const cached = cacheAbsent ? [] : measured.filter((r) => d.capability(r.sessionId, 'cacheTokens') === 'present');
    const cacheInput = cached.reduce((n, r) => n + r.inputUncached + r.cacheWrite5m + r.cacheWrite1h + r.cacheRead, 0);
    const cacheRead = cached.reduce((n, r) => n + r.cacheRead, 0);
    const cacheEligible = cacheInput > 0 && d.capabilities.cacheTokens === 'present';
    const hitRate = cacheInput ? cacheRead / cacheInput : 0;
    const pricing = computePricing(d.agentRequests, (r) => d.capability(r.sessionId, 'tokenBreakdown') !== 'absent');
    const pricedCache = cacheEligible ? (cached.length === measured.length ? pricing : computePricing(cached)) : null;
    const net = pricedCache?.netSavingsUsd ?? null;
    const written = tokens?.written ?? 0;
    const anchor = pickWrittenAnchor(written);
    return {
        tokens,
        scale: {
            eligible: !!tokens, mode: tokens ? cacheEligible ? 'three-piles' : 'two-piles' : 'volume-only', writtenAnchor: anchor,
            readToWriteRatio: written && tokens ? (tokens.readFresh + (cacheAbsent ? 0 : tokens.rereadCache)) / written : null,
            typingYearsEstimate: written ? written * WORDS_PER_TOKEN / (40 * 60 * 2000) : null,
            readingMonthsEstimate: written ? written * WORDS_PER_TOKEN / (238 * 60 * 160) : null,
            cacheMastery: {
                eligible: cacheEligible, hitRate, netSavingsUsd: net,
                copy: cacheEligible ? `${pct(hitRate)} of what your agents read came straight from cache.${net === null ? '' : net < 0 ? ' Short threads meant cache writes cost more than reads saved.' : net > 0 ? ' Solid context reuse lowered the list-price API estimate.' : ' Priced cache and no-cache estimates came out even.'}`
                    : 'No cache-token breakdown available in these logs.',
            },
            apiEquivalent: {
                eligible: pricing.pricedRequestCount > 0, pricingCatalogDate: PRICING_CATALOG_DATE,
                actualEquivalentUsd: pricing.actualEquivalentUsd, noCacheCounterfactualUsd: cacheEligible ? pricing.noCacheCounterfactualUsd : null,
                pricedCoverageShare: pricing.pricedCoverageShare, unpricedRequestCount: pricing.unpricedRequestCount,
                disclaimer: `API list-price equivalent as of ${PRICING_CATALOG_DATE}. A token estimate separate from billing, subscriptions, negotiated terms, and separately metered tools or storage.`,
            },
        },
    };
}
export function buildWinks(d) {
    const winks = [];
    const add = (id, chapter, text) => winks.push({ id, chapter, epistemic: 'observed', text });
    const first = d.humanPrompts[0];
    const clock = (ts) => formatClock(d.local(ts).minuteOfDay);
    if (first)
        add('first-words', 'rhythm', `First recorded prompt, ${d.local(first.tsMs).date} at ${clock(first.tsMs)} local.${first.tsMs - d.bounds.start < 6 * 60 * MINUTE_MS ? ' Midnight barely cleared the runway.' : ''}`);
    const latestClock = d.humanPrompts.reduce((latest, p) => !latest || d.local(p.tsMs).minuteOfDay > d.local(latest.tsMs).minuteOfDay ? p : latest, undefined);
    if (latestClock)
        add('last-call', 'rhythm', `Latest local clock reading for a human prompt was ${clock(latestClock.tsMs)}.`);
    const reasoning = d.agentRequests.filter((r) => d.capability(r.sessionId, 'reasoningTokens') !== 'absent');
    const thought = reasoning.reduce((n, r) => n + r.reasoning, 0);
    const spoken = reasoning.reduce((n, r) => n + Math.max(0, r.output - r.reasoning), 0);
    if (reasoning.length >= 30 && thought && spoken)
        add('thinking-talking', 'scale', `Reported reasoning tokens and other output tokens had a ratio of ${estimate(thought / spoken)} to 1.`);
    const interrupts = d.interrupts.filter((i) => d.capability(i.sessionId, 'interrupts') !== 'absent');
    const interruptPrompts = d.humanPrompts.filter((p) => d.capability(p.sessionId, 'interrupts') !== 'absent');
    if (interrupts.length && interruptPrompts.length)
        add('interrupter', 'craft', `${interrupts.length} interrupts entered the record, or ${estimate(100 * interrupts.length / interruptPrompts.length)} per 100 covered prompts.`);
    const projects = groupBy(d.parentSessions.filter((s) => s.projectHmac), (s) => s.projectHmac);
    if (projects.size) {
        const groups = [...projects.values()];
        const single = groups.filter((s) => s.length === 1).length;
        const biggest = groups.reduce((max, sessions) => Math.max(max, sessions.length), -Infinity);
        const longest = groups.reduce((max, sessions) => {
            const days = dayDistance(d.local(sessions[0].startTsMs).date, d.local(sessions.at(-1).startTsMs).date) + 1;
            return Math.max(max, days);
        }, -Infinity);
        add('project-constellation', 'evolution', `${projects.size} recorded projects, ${single} with one session. The largest accounted for ${pct(biggest / d.parentSessions.length)} of sessions. The longest span between recorded starts covered ${longest} calendar days.`);
    }
    const dayOne = d.agentRequests.find((r) => {
        if (d.capability(r.sessionId, 'modelIds') === 'absent')
            return false;
        const release = normalizeModelId(r.modelId, r.provider).releaseDate;
        if (!release)
            return false;
        const days = dayDistance(release, new Date(r.tsMs).toISOString().slice(0, 10));
        return days >= 0 && days <= 3;
    });
    if (dayOne)
        add('model-day-one', 'evolution', `${normalizeModelId(dayOne.modelId).displayName} first appeared in the recorder within three UTC calendar days of its public release.`);
    return winks;
}
