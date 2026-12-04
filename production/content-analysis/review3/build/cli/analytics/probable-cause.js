import { estimate, fnv1a, pct } from './dataset.js';
export function recorderIdentity(seed, year, cancelled = false) {
    const code = (seed >>> 0).toString(36).toUpperCase().padStart(4, '0').slice(-4);
    const registration = `N-${code}`;
    const docketNumber = `CR-${year}-${code}`;
    const statsSeedHex = (seed >>> 0).toString(16).padStart(8, '0') + fnv1a(docketNumber, seed).toString(16).padStart(8, '0');
    return {
        registration, docketNumber, statsSeedHex,
        deadWaxInscription: `${registration} · ${docketNumber} · RECORDER RETURNED TO CREW`,
        exitCodeNote: cancelled
            ? { displayCode: 130, reason: 'Readout stopped at the crew’s request.' }
            : { displayCode: 0, reason: 'Local readout complete.' },
    };
}
export function writeDetermination(evidence) {
    const { year, format, craft, delegation, evolution, scale, totals, capturedWindow } = evidence;
    const orchestra = delegation.orchestra;
    const turning = evolution.turningPoint;
    const readEdit = craft.readEditRatio;
    const truncated = capturedWindow.perHarness.some((h) => h.likelyTruncated);
    let headline, basis;
    if (format === 'empty') {
        headline = 'No logs found. Radio silence is still a stat.';
        basis = 'Nothing in the selected calendar window matched a supported session log.';
    }
    else if (format === 'preliminary') {
        headline = 'Just getting started. Early sessions are on the tape.';
        basis = `${totals.sessions} sessions across ${capturedWindow.activeDays} active days so far.`;
    }
    else if (orchestra.eligible && orchestra.maxConcurrent >= 2) {
        headline = `Running up to ${orchestra.maxConcurrent} agents at once like it’s a normal Tuesday.`;
        basis = `${orchestra.totalSpawns.toLocaleString('en-US')} subagent launches logged, peaking at ${orchestra.maxConcurrent} active in parallel.`;
    }
    else if (turning.detected && evolution.modelRiver.migration.detected) {
        headline = 'Swapped stacks mid-year and shifted into a higher gear.';
        basis = `Model switch started the week of ${evolution.modelRiver.migration.weekStart}; weekly volume shifted the week of ${turning.weekStart} (p ≈ ${estimate(turning.pValue)}).`;
    }
    else if (readEdit !== null && readEdit >= 3) {
        headline = `You read ${estimate(readEdit)}× more than you edit. Actually reading the codebase before touching it.`;
        basis = `${estimate(readEdit)} investigate calls for every modify call across the tool stream.`;
    }
    else if (scale.cacheMastery.eligible && scale.cacheMastery.hitRate >= 0.8) {
        headline = `Built one deep context and lived in it (${pct(scale.cacheMastery.hitRate)} cache hits).`;
        basis = `Prompt cache reads covered ${pct(scale.cacheMastery.hitRate)} of measured input tokens.`;
    }
    else if (evidence.rhythm.solarNoon.chronotype === 'Nocturnal' && evidence.rhythm.solarNoon.peakTimeFormatted) {
        headline = `Starting fresh sessions around ${evidence.rhythm.solarNoon.peakTimeFormatted} like tomorrow can wait.`;
        basis = `Human prompt clock centered on ${evidence.rhythm.solarNoon.peakTimeFormatted} local time.`;
    }
    else if (truncated) {
        headline = 'Half-missing tape from 30-day log cleanup — here’s the stretch that survived.';
        basis = `Captured window spans ${capturedWindow.daysSpanned} days; at least one tool rotated older logs out.`;
    }
    else {
        headline = 'Steady, predictable tape — no sudden spikes or surprises.';
        basis = totals.humanPrompts
            ? `${totals.sessions.toLocaleString('en-US')} sessions and ${totals.humanPrompts.toLocaleString('en-US')} prompts made it onto the tape.`
            : `${totals.sessions.toLocaleString('en-US')} sessions made it onto the tape.`;
    }
    const next = year + 1;
    let safetyRecommendations;
    if (format === 'empty') {
        safetyRecommendations = [
            { id: 'R-1', text: 'Point --input at your tool log directory or check whether local retention cleared older transcripts.' },
            { id: 'R-2', text: 'Verify that your target year and timezone match the dates of your recorded coding sessions.' },
        ];
    }
    else if (format === 'preliminary') {
        safetyRecommendations = [
            { id: 'R-1', text: 'Check back after a few more weeks of coding — full archetype scoring kicks in past 10 sessions.' },
            { id: 'R-2', text: `Review your tool’s retention settings now if you want all of ${next} preserved locally.` },
        ];
    }
    else if (truncated) {
        safetyRecommendations = [
            { id: 'R-1', text: `Raise your local transcript retention limit for ${next} so 30-day rotation does not clip half the year.` },
            { id: 'R-2', text: 'Enable full token and tool telemetry where supported if you want cache and tool-mix breakdowns.' },
        ];
    }
    else if (orchestra.eligible && orchestra.maxConcurrent >= 2) {
        safetyRecommendations = [
            { id: 'R-1', text: `With up to ${orchestra.maxConcurrent} agents active together, keep clear branch or worktree boundaries so edits do not collide.` },
            { id: 'R-2', text: evidence.rhythm.solarNoon.chronotype === 'Nocturnal'
                    ? 'Late-night marathons stack up fast — set a hard stop before compaction loops stretch into dawn.'
                    : 'Check in on long parallel runs before context compaction resets their working assumptions.' },
        ];
    }
    else if (evolution.harnessPolyglot.harnessCount >= 2 && (turning.detected || evolution.modelRiver.migration.detected)) {
        safetyRecommendations = [
            { id: 'R-1', text: `You split work across ${evolution.harnessPolyglot.harnessCount} harnesses — keep shared instructions in repo-level files so every tool gets the same context.` },
            { id: 'R-2', text: 'Review model-routing defaults after stack switches so lighter tasks do not stay pinned to heavyweight models.' },
        ];
    }
    else if (readEdit !== null && readEdit >= 3) {
        safetyRecommendations = [
            { id: 'R-1', text: 'Keep leading with read-heavy recon — your agents clearly mirror thorough codebase investigation.' },
            { id: 'R-2', text: scale.cacheMastery.eligible && scale.cacheMastery.hitRate >= 0.85
                    ? 'Your long threads earn high cache reuse; keep related follow-ups in the same session until context fills.'
                    : 'Watch context fill on multi-hour sessions so compaction does not drop earlier findings.' },
        ];
    }
    else {
        safetyRecommendations = [
            { id: 'R-1', text: `Check local retention settings across your coding tools if you want a complete ${next} record.` },
            { id: 'R-2', text: 'Keep long-running tasks scoped to clean checkpoints so sessions stay easy to steer.' },
        ];
    }
    if (scale.cacheMastery.netSavingsUsd !== null && scale.cacheMastery.netSavingsUsd < 0) {
        safetyRecommendations.push({ id: 'R-3', text: 'Batch quick one-off questions into a running thread so prompt cache writes pay for themselves.' });
    }
    return {
        probableCause: { epistemic: 'interpretation', headline, evidence: basis },
        safetyRecommendations,
    };
}
