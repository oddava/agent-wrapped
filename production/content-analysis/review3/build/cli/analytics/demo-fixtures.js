import { buildDemoContent } from './content/demo-corpus.js';
import { ABSENT, groupBy, HARNESS_NAMES, mulberry32, NEVER_READ } from './dataset.js';
import { normalizeModelId } from './models.js';
import { buildWrappedReport } from './report-builder.js';
import { addDays, localTimestamp, MINUTE_MS } from './time.js';
const DEMO_GENERATED_AT = '2026-12-03T23:59:00.000Z';
export const DEMO_PROFILES = [
    { id: 'night-owl', label: 'Night-Owl Power User', description: 'Late prompts, overlapping agents, and a busy compaction channel.' },
    { id: 'polyglot', label: 'Polyglot Switcher', description: 'Four harnesses and a sustained midyear fleet change.' },
    { id: 'starter', label: 'Starter', description: 'Seven early sessions and a preliminary flight recorder.' },
    { id: 'specialist', label: 'Quiet Specialist', description: 'Long work sessions, a read-heavy tool mix, and extensive cache reuse.' },
    { id: 'partial', label: 'Partial Metadata', description: 'A retention cliff, incomplete token coverage, and visible receipt diagnostics.' },
];
const FULL = Object.fromEntries(Object.keys(ABSENT).map((key) => [key, 'present']));
const YEAR_START = '2026-01-01';
const plannedHarnesses = {
    'night-owl': ['claude-code', 'codex-cli'],
    polyglot: ['claude-code', 'codex-cli', 'opencode', 'gemini-cli'],
    starter: ['claude-code'],
    specialist: ['claude-code'],
    partial: ['claude-code', 'cursor-ide'],
};
export function getDemoDataset(profileId) {
    const timezone = ({ 'night-owl': 'Asia/Tashkent', polyglot: 'America/New_York', starter: 'America/Los_Angeles',
        specialist: 'Europe/London', partial: 'America/Chicago' })[profileId];
    const random = mulberry32(20261203 + DEMO_PROFILES.findIndex((p) => p.id === profileId) * 997);
    const gauss = () => (random() + random() + random() - 1.5) * 1.15;
    const d = {
        year: 2026, timezone, sessions: [], humanPrompts: [], agentRequests: [], toolCalls: [],
        compactions: [], interrupts: [], summaries: [],
    };
    const harnesses = plannedHarnesses[profileId];
    const candidateId = (harness) => `rec_demo_${harnesses.indexOf(harness) + 1}`;
    const session = (s) => {
        let date = s.date;
        let startMin = Math.round(s.start);
        while (startMin >= 1440) {
            startMin -= 1440;
            date = addDays(date, 1);
        }
        while (startMin < 0) {
            startMin += 1440;
            date = addDays(date, -1);
        }
        if (date < YEAR_START || date > '2026-12-03')
            return;
        const start = localTimestamp(date, startMin, timezone);
        const addSession = (begin, duration, parentSessionId) => {
            const entry = {
                sessionId: `synthetic-${d.sessions.length + 1}`, harness: s.harness, projectHmac: `synthetic-project-${s.project}`,
                sourceCandidateId: candidateId(s.harness), startTsMs: begin, endTsMs: begin + duration * MINUTE_MS,
                isSubagent: parentSessionId !== undefined, ...(parentSessionId ? { parentSessionId } : {}),
            };
            d.sessions.push(entry);
            return entry;
        };
        const parent = addSession(start, s.duration);
        const at = (entry, minute) => ({
            sessionId: entry.sessionId, harness: entry.harness, tsMs: entry.startTsMs + minute * MINUTE_MS,
        });
        const meta = normalizeModelId(s.model);
        const windowSize = meta.contextWindowTokens ?? 200_000;
        const compactionMinutes = [];
        for (let i = 0; i < (s.compactions ?? 0); i++) {
            compactionMinutes.push(Math.floor(s.duration * (0.34 + i * 0.22)));
        }
        const instrument = (entry, duration, compactionsForEntry) => {
            const interval = s.cache === 'high' ? 7 : 5;
            const steps = Math.max(1, Math.floor(duration / interval));
            const noTokens = s.harness === 'cursor-ide';
            const noCache = noTokens || s.cache === 'none';
            const highCache = s.cache === 'high';
            const baseErrorRate = s.errorRate ?? 0.11;
            const unrecoveredShare = s.unrecoveredShare ?? 0.055;
            let pendingRecoveryFamily = null;
            let blockRecoveryCount = 0;
            for (let minute = 0, index = 0; minute <= duration; minute += interval, index++) {
                // Compute phase progress within the current context window (ramping up toward compaction or session end).
                let phaseStart = 0;
                let phaseEnd = Math.max(1, duration);
                for (const cm of compactionsForEntry) {
                    if (minute <= cm) {
                        phaseEnd = cm;
                        break;
                    }
                    phaseStart = cm;
                }
                const phaseFrac = Math.min(1, Math.max(0, (minute - phaseStart) / Math.max(1, phaseEnd - phaseStart)));
                const hitsCompaction = compactionsForEntry.some((cm) => cm === phaseEnd);
                const peakFillFrac = hitsCompaction
                    ? 0.84 + random() * 0.10
                    : Math.min(0.76, 0.12 + (duration / 260) * 0.52 + random() * 0.08);
                const fillFrac = (phaseStart > 0 ? 0.18 : 0.05) + phaseFrac * (peakFillFrac - (phaseStart > 0 ? 0.18 : 0.05));
                const totalInput = noTokens ? 0 : Math.max(800, Math.round(windowSize * fillFrac * (0.85 + random() * 0.25)));
                const baseOut = s.output ?? 280;
                const output = noTokens ? 0 : Math.max(60, Math.round(baseOut * (0.65 + random() * 0.85)));
                let uncached = 0;
                let cacheRead = 0;
                let cacheWrite5m = 0;
                if (!noTokens) {
                    if (noCache) {
                        uncached = totalInput;
                    }
                    else if (highCache) {
                        // Varied 88-95% cache hit rate on specialist sessions (lower on initial prompt turn).
                        const hitRatio = index === 0 ? 0.72 + random() * 0.10 : 0.88 + random() * 0.075;
                        cacheRead = Math.round(totalInput * hitRatio);
                        uncached = Math.max(200, totalInput - cacheRead);
                    }
                    else {
                        const hitRatio = index === 0 ? 0.35 + random() * 0.25 : 0.74 + random() * 0.17;
                        cacheRead = Math.round(totalInput * hitRatio);
                        const remainder = Math.max(250, totalInput - cacheRead);
                        if (meta.provider === 'anthropic' && index % 5 === 0) {
                            cacheWrite5m = Math.round(remainder * 0.25);
                            uncached = remainder - cacheWrite5m;
                        }
                        else {
                            uncached = remainder;
                        }
                    }
                }
                d.agentRequests.push({
                    ...at(entry, minute), dedupeKey: `synthetic-request-${d.agentRequests.length + 1}`,
                    modelId: s.model, modelFamily: meta.family, provider: meta.provider, isSubagent: entry.isSubagent,
                    output, reasoning: noTokens ? 0 : Math.floor(output * (0.12 + random() * 0.48)),
                    inputUncached: uncached, cacheRead, cacheWrite5m, cacheWrite1h: 0,
                    ...(noTokens ? {} : { contextFillTokens: uncached + cacheRead + cacheWrite5m }),
                });
                if (!s.silent && s.tools.length && minute + 1 <= duration) {
                    let family;
                    let isError = false;
                    if (pendingRecoveryFamily) {
                        family = pendingRecoveryFamily;
                        pendingRecoveryFamily = null;
                        isError = false;
                    }
                    else if (blockRecoveryCount > 0) {
                        // Emit non-matching tool family after an unrecovered error so bounce-back stays realistic (~93-96%).
                        const alt = s.tools.find((f) => f !== 'execute') ?? 'plan';
                        family = alt;
                        blockRecoveryCount--;
                        isError = false;
                    }
                    else {
                        family = s.tools[(index + Math.floor(random() * 2)) % s.tools.length];
                        const hasRoomToRecover = minute + interval + 1 <= duration;
                        if (family === 'execute' && random() < baseErrorRate) {
                            isError = true;
                            if (hasRoomToRecover && random() >= unrecoveredShare) {
                                pendingRecoveryFamily = 'execute';
                            }
                            else {
                                blockRecoveryCount = 3;
                            }
                        }
                        else if (family === 'modify' && hasRoomToRecover && random() < baseErrorRate * 0.16) {
                            isError = true;
                            if (random() >= unrecoveredShare) {
                                pendingRecoveryFamily = 'modify';
                            }
                        }
                    }
                    d.toolCalls.push({ ...at(entry, minute + 1), toolFamily: family, isError, isSubagentSpawn: false });
                }
            }
        };
        instrument(parent, s.duration, compactionMinutes);
        for (const minute of s.prompts) {
            if (minute <= s.duration)
                d.humanPrompts.push(at(parent, minute));
        }
        for (const cm of compactionMinutes) {
            d.compactions.push({ ...at(parent, cm), trigger: 'auto' });
        }
        if (!s.silent && Number(parent.sessionId.split('-')[1]) % 29 === 0 && s.duration >= 15) {
            d.interrupts.push(at(parent, Math.min(s.duration - 2, 9 + Math.floor(random() * 10))));
        }
        for (let i = 0; i < (s.children ?? 0); i++) {
            const launch = Math.min(Math.max(8, s.duration - 12), 14 + i * 4 + Math.floor(random() * 6));
            const childDuration = Math.max(12, Math.min(s.duration - launch, 52 + Math.floor(random() * 34)));
            if (childDuration < 10)
                continue;
            const child = addSession(start + launch * MINUTE_MS, childDuration, parent.sessionId);
            d.toolCalls.push({ ...at(parent, launch), toolFamily: 'delegate', isError: false, isSubagentSpawn: true });
            instrument(child, childDuration, []);
        }
    };
    switch (profileId) {
        case 'night-owl': {
            // Build an organic 337-day calendar (Jan 1 - Dec 3) with ~235 active days,
            // a 14-day crunch streak in October, and a 7-day breather in August.
            const totalDays = 336;
            const activeDayIndices = [];
            let streak = 0;
            let offRun = 0;
            for (let day = 0; day < totalDays; day++) {
                // Explicit 7-day summer breather (Aug 13-19, days 224..230)
                if (day >= 224 && day <= 230) {
                    streak = 0;
                    offRun++;
                    continue;
                }
                // Explicit 5-day spring breather (Apr 16-20, days 105..109)
                if (day >= 105 && day <= 109) {
                    streak = 0;
                    offRun++;
                    continue;
                }
                // Explicit 14-day October crunch streak (Oct 10-23, days 282..295)
                if (day >= 282 && day <= 295) {
                    activeDayIndices.push(day);
                    streak++;
                    offRun = 0;
                    continue;
                }
                // Keep streaks naturally bounded (<= 10 outside the Oct crunch) and rests <= 3 days.
                if (day === 281 || day === 296) {
                    streak = 0;
                    offRun++;
                    continue;
                }
                let work = false;
                if (streak >= 9)
                    work = false;
                else if (offRun >= 3)
                    work = true;
                else {
                    const dow = (day + 3) % 7; // 2026-01-01 is Thursday (3)
                    const prob = dow === 5 || dow === 6 ? 0.62 : 0.78;
                    work = random() < prob;
                }
                if (work) {
                    activeDayIndices.push(day);
                    streak++;
                    offRun = 0;
                }
                else {
                    streak = 0;
                    offRun++;
                }
            }
            // Assign 820 sessions with natural weekly volume waves (quiet weeks vs crunch weeks).
            const counts = activeDayIndices.map((day) => {
                const wave = 1 + 0.35 * Math.sin(day / 19) + 0.2 * Math.cos(day / 7);
                return Math.max(1, Math.round((2.6 + random() * 1.8) * wave));
            });
            let sum = counts.reduce((a, b) => a + b, 0);
            let cursor = 0;
            while (sum < 820) {
                counts[cursor % counts.length]++;
                sum++;
                cursor += 7;
            }
            while (sum > 820) {
                const idx = cursor % counts.length;
                if (counts[idx] > 1) {
                    counts[idx]--;
                    sum--;
                }
                cursor += 5;
            }
            let emitted = 0;
            const marathonIndex = 546;
            for (let dIdx = 0; dIdx < activeDayIndices.length; dIdx++) {
                const day = activeDayIndices[dIdx];
                const date = addDays(YEAR_START, day);
                const sessionsToday = counts[dIdx];
                for (let k = 0; k < sessionsToday; k++) {
                    const i = emitted++;
                    const isMarathon = i === marathonIndex;
                    const codexProb = day < 90 ? 0.22 : day < 210 ? 0.28 : 0.24;
                    const harness = !isMarathon && random() < codexProb ? 'codex-cli' : 'claude-code';
                    // Realistic late-night circadian spread around 23:35 (resultantR ~ 0.65-0.75).
                    const isDaytimeOneOff = !isMarathon && random() < 0.14;
                    const start = isMarathon ? 1385
                        : isDaytimeOneOff ? 790 + gauss() * 140
                            : 1382 + gauss() * 145 + k * 14;
                    const duration = isMarathon ? 280 : Math.round(68 + random() * 72);
                    const model = harness === 'codex-cli'
                        ? (day < 65 ? 'gpt-5.2-codex' : day < 275 ? 'gpt-5.3-codex' : 'gpt-6.1-sol')
                        : (day < 55 ? 'claude-opus-4-5' : day < 265 ? 'claude-opus-4-6' : 'claude-opus-5-5');
                    const promptCount = isMarathon ? 7 : 3 + Math.floor(random() * 3);
                    const prompts = [];
                    for (let p = 0; p < promptCount; p++) {
                        prompts.push(Math.max(1, Math.round(((p + 0.5) / promptCount) * Math.min(duration - 5, 72) + random() * 6)));
                    }
                    const children = isMarathon ? 4 : random() < 0.42 ? 3 : random() < 0.78 ? 1 : 0;
                    const compactions = isMarathon ? 3 : duration >= 112 && random() < 0.55 ? (duration >= 130 ? 2 : 1) : 0;
                    session({
                        date, start, duration, harness, model, project: Math.floor(Math.pow(random(), 1.6) * 42),
                        prompts: [...new Set(prompts)].sort((a, b) => a - b),
                        tools: ['investigate', 'modify', 'execute', 'investigate', 'plan', 'execute', 'modify'],
                        children, compactions, output: isMarathon ? 1650 : 680,
                        errorRate: 0.13, unrecoveredShare: 0.012,
                    });
                }
            }
            break;
        }
        case 'polyglot': {
            // Realistic 46-week cadence (Jan 5 - Nov 22) with a 9-day August vacation,
            // a 19-day October streak, genuine Q2->Q3 migration + turning point, and some subagents.
            const vacationStart = '2026-08-03';
            const vacationEnd = '2026-08-11'; // 9-day break
            const streakStart = '2026-10-05';
            const streakEnd = '2026-10-23'; // 19-day streak
            for (let w = 0; w < 46; w++) {
                const weekMonday = addDays('2026-01-05', w * 7);
                const later = w >= 22;
                // Organic weekly volume: 3-5 pre-turning-point, 8-13 post-turning-point (except vacation week).
                const baseVol = later ? 9 + Math.floor(random() * 4) : 3 + Math.floor(random() * 3);
                // Pick active days for this week with realistic rest days (no 169-day unbroken streak!).
                const weekDays = [];
                for (let dow = 0; dow < 7; dow++) {
                    const date = addDays(weekMonday, dow);
                    if (date >= vacationStart && date <= vacationEnd)
                        continue;
                    if (date >= streakStart && date <= streakEnd) {
                        weekDays.push(dow);
                        continue;
                    }
                    if (date === addDays(streakStart, -1) || date === addDays(streakEnd, 1))
                        continue;
                    // Normally work 3-5 days/week (skipping Sunday or Saturday regularly)
                    const workProb = later ? (dow === 6 ? 0.35 : dow === 5 ? 0.55 : 0.85) : (dow >= 5 ? 0.25 : 0.62);
                    if (random() < workProb)
                        weekDays.push(dow);
                }
                if (!weekDays.length)
                    continue;
                // Ensure every week outside vacation has a realistic session count.
                const volume = weekMonday >= vacationStart && weekMonday <= vacationEnd ? Math.min(2, weekDays.length) : baseVol;
                for (let i = 0; i < volume; i++) {
                    const dow = weekDays[i % weekDays.length];
                    const date = addDays(weekMonday, dow);
                    const secondToday = i >= weekDays.length;
                    // Gradual Q2->Q3 migration around week 22: Claude/Codex -> OpenCode/Gemini CLI.
                    let harness;
                    if (!later) {
                        harness = random() < 0.28 ? 'codex-cli' : 'claude-code';
                    }
                    else if (w < 24) {
                        const r = random();
                        harness = r < 0.56 ? 'gemini-cli' : r < 0.80 ? 'opencode' : r < 0.92 ? 'claude-code' : 'codex-cli';
                    }
                    else {
                        const r = random();
                        harness = r < 0.62 ? 'gemini-cli' : r < 0.88 ? 'opencode' : r < 0.95 ? 'claude-code' : 'codex-cli';
                    }
                    // Twilight clock centered around 18:15 (minute 1095) with natural spread.
                    const start = 1065 + (secondToday ? 95 : 0) + gauss() * 85;
                    const duration = dow >= 5 ? Math.round(62 + random() * 44) : Math.round(28 + random() * 32);
                    const model = harness === 'claude-code'
                        ? (w < 8 ? 'claude-sonnet-4-5' : 'claude-sonnet-4-6')
                        : harness === 'codex-cli'
                            ? (w < 12 ? 'gpt-5.2-codex' : 'gpt-5.3-codex')
                            : harness === 'opencode'
                                ? 'gemini-3.1-pro-preview'
                                : 'gemini-3-flash-preview';
                    session({
                        date, start, duration, harness, model,
                        project: Math.floor(Math.pow(random(), 1.4) * 18),
                        prompts: [2, Math.min(duration - 4, 12 + Math.floor(random() * 6)), Math.min(duration - 1, 24 + Math.floor(random() * 8))],
                        tools: ['modify', 'investigate', 'execute', 'plan', 'execute', 'research'],
                        children: later && random() < 0.08 ? 1 : 0,
                        output: 510, errorRate: 0.1, unrecoveredShare: 0.06,
                    });
                }
            }
            break;
        }
        case 'starter': {
            // 7 realistic daytime/early-evening sessions (all ending before 21:30 -> never mislabeled "late-night")
            // with ~24k-32k output tokens (realistic for 7 starter sessions).
            const plan = [
                { date: '2026-11-18', start: 635, duration: 34, project: 0, prompts: [1, 11, 22] },
                { date: '2026-11-18', start: 940, duration: 23, project: 0, prompts: [2, 12] },
                { date: '2026-11-20', start: 850, duration: 76, project: 1, prompts: [2, 18, 36, 54] },
                { date: '2026-11-24', start: 1090, duration: 29, project: 1, prompts: [1, 10, 21] },
                { date: '2026-11-24', start: 1175, duration: 36, project: 0, prompts: [2, 14, 27] },
                { date: '2026-11-29', start: 710, duration: 25, project: 1, prompts: [1, 13] },
                { date: '2026-11-29', start: 1050, duration: 21, project: 0, prompts: [2, 11] },
            ];
            for (const item of plan) {
                session({
                    ...item, harness: 'claude-code', model: 'claude-haiku-4-5',
                    tools: ['investigate', 'modify', 'execute'], output: 540,
                });
            }
            break;
        }
        case 'specialist': {
            // Natural 4-6 day workweeks + 12-day July breather across Jan-Nov, 95 long read-heavy sessions,
            // varied 88-95% cache hit rate, and actual occasional execute tool errors.
            const activeDays = [];
            for (let w = 0; w < 46; w++) {
                // Explicit 12-day July breather (Jul 10 - Jul 21: skip Fri of w26, all of w27, Mon-Tue of w28)
                if (w === 27)
                    continue;
                const weekMon = addDays('2026-01-05', w * 7);
                let daysThisWeek;
                if (w === 26)
                    daysThisWeek = [0, 1, 2, 3]; // ends Thu Jul 9
                else if (w === 28)
                    daysThisWeek = [2, 3]; // resumes Wed Jul 22 -> 12 full offline days (Jul 10..21)
                else if (w === 12)
                    daysThisWeek = [0, 1, 2, 3, 4]; // 5-day focused week
                else if (w === 36)
                    daysThisWeek = [0, 1, 2, 3, 4, 5]; // 6-day focused week
                else if (w % 3 === 0)
                    daysThisWeek = [0, 2];
                else if (w % 3 === 1)
                    daysThisWeek = [1, 3];
                else
                    daysThisWeek = [1];
                for (const dow of daysThisWeek) {
                    const date = addDays(weekMon, dow);
                    if (date <= '2026-11-26')
                        activeDays.push(date);
                }
            }
            // Distribute 95 sessions across all active days from Jan through Nov.
            let emitted = 0;
            const extraDays = Math.max(0, 95 - activeDays.length);
            for (let idx = 0; idx < activeDays.length && emitted < 95; idx++) {
                const date = activeDays[idx];
                const countToday = idx < extraDays ? 2 : 1;
                for (let k = 0; k < countToday && emitted < 95; k++) {
                    const i = emitted++;
                    const isMarathon = i === 70;
                    const start = k === 0 ? 595 + gauss() * 48 : 835 + gauss() * 35;
                    const duration = isMarathon ? 245 : Math.round(98 + random() * 82);
                    session({
                        date, start, duration, harness: 'claude-code',
                        model: i < 32 ? 'claude-sonnet-4-5' : 'claude-sonnet-4-6',
                        project: i % 4,
                        prompts: [2, 26, 48, 72],
                        tools: ['investigate', 'investigate', 'investigate', 'investigate', 'investigate', 'investigate', 'investigate', 'modify', 'execute'],
                        compactions: isMarathon ? 2 : i % 15 === 0 ? 1 : 0,
                        cache: 'high', output: 470, errorRate: 0.22, unrecoveredShare: 0.05,
                    });
                }
            }
            break;
        }
        case 'partial': {
            // Cursor IDE (Sept 6 - Nov 7, absent tokens/prompts/tools/cache) +
            // Claude Code (Nov 4 - Dec 3, 30-day retention cliff, absent tools/cache/compactions/subagents).
            // Bursty schedule so Sprinter wins cleanly on timing signals without fake zeros,
            // and Claude-only weeks show real FDR token bars while Cursor weeks stay honestly unmarked.
            const cursorOffsets = [0, 5, 11, 17, 22, 27, 32, 37, 42, 47, 52, 57, 62];
            for (const [i, offset] of cursorOffsets.entries()) {
                session({
                    date: addDays('2026-09-06', offset),
                    start: 620 + Math.round(gauss() * 90),
                    duration: 16 + (i % 3) * 5,
                    harness: 'cursor-ide', model: 'gpt-5.4', project: i % 5,
                    prompts: [], tools: [], silent: true, cache: 'none', output: 0,
                });
            }
            // 34 Claude Code sessions inside the surviving 30-day retention window (Nov 4 - Dec 3),
            // clustered into a few intense sprint days + lighter days.
            const claudePlan = [
                { offset: 0, count: 2 }, { offset: 1, count: 1 }, { offset: 4, count: 2 },
                { offset: 6, count: 1 }, { offset: 8, count: 3 }, { offset: 11, count: 2 },
                { offset: 14, count: 1 }, { offset: 16, count: 4, sprint: true },
                { offset: 19, count: 2 }, { offset: 21, count: 2 }, { offset: 23, count: 3 },
                { offset: 25, count: 4 }, { offset: 27, count: 3 }, { offset: 28, count: 2 }, { offset: 29, count: 2 },
            ];
            let cIndex = 0;
            for (const dayPlan of claudePlan) {
                const date = addDays('2026-11-04', dayPlan.offset);
                for (let k = 0; k < dayPlan.count; k++) {
                    const isSprintPeak = Boolean(dayPlan.sprint && k === 1);
                    session({
                        date,
                        start: isSprintPeak ? 580 : 610 + k * 75 + Math.round(gauss() * 55),
                        duration: isSprintPeak ? 310 : 20 + (cIndex % 6) * 4,
                        harness: 'claude-code', model: 'claude-sonnet-4-6', project: cIndex % 5,
                        prompts: isSprintPeak ? [2, 18, 45, 92, 140, 210] : [2, 8, 16],
                        tools: [], silent: true, cache: 'none', output: 330,
                    });
                    cIndex++;
                }
            }
            break;
        }
    }
    d.summaries = [...groupBy(d.sessions, (s) => s.harness)].map(([harness, sessions]) => {
        const partial = profileId === 'partial';
        const claude = harness === 'claude-code';
        const linesSeen = sessions.length * 150;
        const linesSkipped = partial ? Math.floor(linesSeen * 0.06) : 0;
        const cursor = harness === 'cursor-ide';
        const capabilities = partial ? {
            ...ABSENT, agentRequestTimestamps: 'present', modelIds: 'present',
            ...(claude ? { humanPromptTimestamps: 'present', tokenBreakdown: 'present' } : {}),
        } : { ...FULL };
        return {
            candidateId: candidateId(harness), harness, displayName: HARNESS_NAMES[harness], adapterVersion: 'synthetic-1.0.0',
            snapshotMethod: cursor || harness === 'opencode' ? 'sqlite-quiescent-copy' : 'stream-readonly',
            filesSeen: cursor ? 1 : sessions.length, filesOk: cursor ? 1 : sessions.length, filesQuarantined: 0, linesSeen, linesSkipped,
            bytesRead: linesSeen * 681, earliestEventTsMs: Math.min(...sessions.map((s) => s.startTsMs)),
            latestEventTsMs: Math.max(...sessions.map((s) => s.endTsMs)), likelyRetentionTruncated: partial && claude,
            ...(partial && claude ? { retentionNote: '30-day local retention inferred from the synthetic window.' } : {}),
            capabilities, failureCodes: linesSkipped ? ['MALFORMED_JSON_LINE'] : [],
        };
    });
    return d;
}
export function getDemoReport(profileId = 'night-owl') {
    const dataset = getDemoDataset(profileId);
    return buildWrappedReport(dataset, {
        demoProfileId: profileId, generatedAtIso: DEMO_GENERATED_AT, content: buildDemoContent(profileId, dataset.timezone),
    });
}
export function getDemoDiscoveryPlan(profileId = 'night-owl') {
    const dataset = getDemoDataset(profileId);
    return {
        planId: `plan_demo_${profileId}`, year: dataset.year, timezone: dataset.timezone, generatedAtIso: DEMO_GENERATED_AT,
        neverReadManifest: [...NEVER_READ],
        candidates: dataset.summaries.map((s, i) => ({
            candidateId: s.candidateId, harness: s.harness, displayName: s.displayName,
            tier: s.harness === 'cursor-ide' ? 2 : 1, channelLabel: `CH${i + 1}`,
            fileCount: s.filesSeen, totalBytes: s.bytesRead, earliestMtimeMs: s.earliestEventTsMs, latestMtimeMs: s.latestEventTsMs,
            snapshotMethod: s.snapshotMethod, notes: s.retentionNote ? [s.retentionNote] : ['Synthetic recorder for the local demo.'],
            hasCredentialRiskWarning: s.harness === 'cursor-ide' || s.harness === 'opencode',
        })),
    };
}
