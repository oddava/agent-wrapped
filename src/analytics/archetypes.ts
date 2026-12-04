import type { ArchetypeId, WrappedReport } from '../report/types.js';
import { estimate, median, pct } from './dataset.js';
import type { AnalysisData } from './dataset.js';
import { gini, normalizedEntropy } from './statistics.js';
import { spanMinutes } from './time.js';

type Id = Exclude<ArchetypeId, 'free-radical' | 'rookie'>;
type Feature = 'spawns' | 'parallel' | 'leash' | 'promptRate' | 'readEdit' | 'modify' | 'session' | 'execute'
  | 'deep' | 'compact' | 'harness' | 'model' | 'active' | 'gini' | 'surge';
type Features = Record<Feature, number | null>;
type Term = readonly [feature: Feature, low: number, high: number, weight?: number];

const labels: Record<Feature, [string, (value: number) => string]> = {
  spawns: ['Subagent launches per 100 prompts', estimate], parallel: ['Parallelism factor', (n) => `≈ ${estimate(n)}×`],
  leash: ['Median agent actions per prompt', estimate], promptRate: ['Prompts per active hour', (n) => `≈ ${estimate(n)}`],
  readEdit: ['Investigate calls per modify call', estimate], modify: ['Modify share', pct],
  session: ['Median active minutes per session', (n) => `≈ ${estimate(n)}`], execute: ['Execute share', pct],
  deep: ['Active time in sessions of at least 90 minutes', pct], compact: ['Compactions per 10 sessions', estimate],
  harness: ['Harness mix entropy', estimate], model: ['Model family entropy', estimate],
  active: ['Share of qualifying coding days', pct], gini: ['Daily activity Gini', estimate],
  surge: ['Peak day divided by median active day', (n) => `≈ ${estimate(n)}×`],
};
const exact = (value: number) => String(value);

const s = (value: number, lo: number, hi: number) => Math.max(0, Math.min(1, (value - lo) / (hi - lo)));
const spec: ReadonlyArray<{ id: Id; name: string; tagline: string; terms: readonly Term[]; product?: boolean }> = [
  { id: 'conductor', name: 'Conductor', tagline: 'Less typing, more orchestrating.', terms: [['spawns', 2, 25, 0.6], ['parallel', 1.2, 3, 0.4]] },
  { id: 'deep-diver', name: 'Deep Diver', tagline: 'Living on the edge of the context window.', terms: [['deep', 0.25, 0.65, 0.5], ['compact', 0.5, 4, 0.5]] },
  { id: 'architect', name: 'Architect', tagline: 'Write the spec, let the agent build.', terms: [['leash', 6, 25]] },
  { id: 'nomad', name: 'Nomad', tagline: 'Zero brand loyalty, maximum curiosity.', terms: [['harness', 0.3, 0.8, 0.6], ['model', 0.4, 0.85, 0.4]] },
  { id: 'archaeologist', name: 'Archaeologist', tagline: 'Reads the whole repo before touching a line.', terms: [['readEdit', 2, 6]] },
  { id: 'shell-whisperer', name: 'Shell Whisperer', tagline: 'Terminal first, everything else second.', terms: [['execute', 0.30, 0.55]] },
  { id: 'surgeon', name: 'Surgeon', tagline: 'In, out, clean diff.', terms: [['modify', 0.25, 0.45, 0.6], ['session', 45, 10, 0.4]] },
  { id: 'pair-programmer', name: 'Pair Programmer', tagline: 'Tight loops, hands on the wheel.', terms: [['leash', 4, 1], ['promptRate', 4, 15]], product: true },
  { id: 'sprinter', name: 'Sprinter', tagline: 'Quiet stretch, then an all-out sprint.', terms: [['gini', 0.55, 0.85], ['surge', 3, 10]], product: true },
  { id: 'metronome', name: 'Metronome', tagline: 'Shows up every single day. No drama.', terms: [['active', 0.4, 0.85, 0.5], ['gini', 0.6, 0.3, 0.5]] },
];

export function classifyOperator(
  d: AnalysisData, density: WrappedReport['densityTier'], rhythm: WrappedReport['rhythm'],
  craft: WrappedReport['craft'], delegation: WrappedReport['delegation'], evolution: WrappedReport['evolution'],
): WrappedReport['archetype'] {
  const count = d.parentSessions.length;
  const human = d.humanPrompts.length;
  const sessionMinutes = d.parentSessions.map((session) => spanMinutes(d.active.perSession.get(session.sessionId) ?? []));
  const allSessionMinutes = [...d.active.perSession.values()].map(spanMinutes);
  const daily = d.days.map((date) => d.codingMinutes.get(date) ?? 0);
  if (d.days[0]) {
    const precedingDay = d.codingDate(d.events[0]!.tsMs);
    if (precedingDay < d.days[0]) daily.unshift(d.codingMinutes.get(precedingDay) ?? 0);
  }
  const medianDay = median(daily.filter((n) => n > 0));
  const toolCount = craft.toolMix.reduce((n, t) => n + t.count, 0);
  const share = (family: string) => craft.toolMix.find((t) => t.family === family)?.share ?? 0;
  const familyCount = evolution.modelRiver.families.length;
  const harnessCount = evolution.harnessPolyglot.harnessCount;
  const minutes = d.active.wallClockActiveMinutes;
  const full = d.capabilities;
  const values: Features = {
    spawns: full.subagentSpawns === 'present' && full.humanPromptTimestamps === 'present' && human ? 100 * delegation.orchestra.totalSpawns / human : null,
    parallel: d.active.parallelismFactor,
    leash: craft.leashLength.eligible && full.humanPromptTimestamps === 'present' &&
      full[craft.leashLength.unit === 'tool-calls' ? 'toolNames' : 'agentRequestTimestamps'] === 'present' ? craft.leashLength.median : null,
    promptRate: full.humanPromptTimestamps === 'present' && minutes ? human * 60 / minutes : null,
    readEdit: full.toolNames === 'present' && toolCount ? share('investigate') / Math.max(share('modify'), 0.01) : null,
    modify: full.toolNames === 'present' && toolCount ? share('modify') : null,
    execute: full.toolNames === 'present' && toolCount ? share('execute') : null,
    session: sessionMinutes.length ? median(sessionMinutes) : null,
    deep: d.active.agentActiveMinutes ? allSessionMinutes.filter((n) => n >= 90).reduce((a, b) => a + b, 0) / d.active.agentActiveMinutes : null,
    compact: full.compactions === 'present' && count ? 10 * delegation.cliffDiving.totalCompactions / count : null,
    harness: full.humanPromptTimestamps === 'present' && evolution.harnessPolyglot.shares.length ? 1 - evolution.harnessPolyglot.loyaltyIndex : null,
    model: full.modelIds === 'present' && familyCount ? normalizedEntropy(evolution.modelRiver.families.map((m) => m.totalRequests)) : null,
    active: full.humanPromptTimestamps === 'present' && daily.length ? rhythm.streaks.activeDayRatio : null,
    gini: daily.length ? gini(daily) : null,
    surge: medianDay ? Math.max(...daily) / medianDay : null,
  };
  function gate(id: Id, v: Features): boolean {
    switch (id) {
      case 'conductor': return (v.spawns ?? 0) >= 2 || (v.parallel ?? 0) >= 1.5;
      case 'architect': case 'pair-programmer': return human >= 50;
      case 'archaeologist': case 'surgeon': case 'shell-whisperer': return toolCount >= 100;
      case 'deep-diver': return count >= 10;
      case 'nomad': return harnessCount >= 2 || familyCount >= 3;
      case 'sprinter': case 'metronome': return d.capturedWindow.daysSpanned >= 28;
    }
  }
  function scoreAll(v: Features) {
    return spec.map((profile) => {
      const terms = profile.terms.filter(([feature]) => v[feature] !== null);
      const available = terms.length === profile.terms.length ||
        ((profile.id === 'deep-diver' || profile.id === 'conductor' || profile.id === 'nomad') && terms.length > 0);
      const eligible = available && gate(profile.id, v);
      const totalWeight = profile.product ? 1 : terms.reduce((n, term) => n + (term[3] ?? 1), 0) || 1;
      const chips = terms.map(([feature, lo, hi, weight = 1]) => {
        const raw = v[feature]!;
        return {
          feature, raw, lo, hi,
          contribution: s(raw, lo, hi) * (profile.product ? 1 : weight / totalWeight),
        };
      });
      const score = !available ? 0 : profile.product ? chips.reduce((n, c) => n * c.contribution, 1) : chips.reduce((n, c) => n + c.contribution, 0);
      return { ...profile, eligible, score, chips };
    });
  }
  function pick(scores: ReturnType<typeof scoreAll>) {
    const highest = Math.max(0, ...scores.filter((a) => a.eligible).map((a) => a.score));
    return scores.find((a) => a.eligible && a.score >= 0.5 && a.score >= highest - 0.03);
  }
  const scores = scoreAll(values);
  const rookie = density === 'micro' || count < 10;
  const winner = rookie ? undefined : pick(scores);
  const bestSignal = [...scores].filter((a) => a.eligible).sort((a, b) => b.score - a.score)[0];
  const runner = [...scores].filter((a) => a.id !== winner?.id && a.eligible && a.score >= 0.4).sort((a, b) => b.score - a.score)[0];
  const id = winner?.id ?? (rookie ? 'rookie' : 'free-radical');
  const name = winner?.name ?? (rookie ? 'Rookie Card' : 'Free Radical');
  const chronotype = rhythm.solarNoon.chronotype;
  const title = winner && chronotype ? `${chronotype} ${name}` : name;
  const strongest = (winner ?? bestSignal)?.chips.toSorted((a, b) => b.contribution - a.contribution).map(({ feature, raw, lo, hi, contribution }) => ({
    feature: labels[feature][0], rawValue: `${exact(raw)} (anchors ${exact(lo)} to ${exact(hi)})`, contribution,
  })) ?? [];
  let whatWouldChangeIt = rookie
    ? 'A full classification needs at least 11 recorded parent sessions across at least six observed days. Individual archetypes also have their own evidence thresholds.'
    : 'The recorded signals determine the classification against fixed editorial anchors.';
  if (!rookie) {
    let change: { name: string; feature: Feature; value: number; distance: number } | undefined;
    const terms = spec.flatMap((a) => a.terms);
    for (const [feature, lo, hi] of terms) {
      const current = values[feature];
      if (current === null) continue;
      for (const anchor of [lo, hi]) {
        const next = pick(scoreAll({ ...values, [feature]: anchor }));
        if (!next || next.id === winner?.id) continue;
        let near = 0, far = 1;
        for (let i = 0; i < 24; i++) {
          const mid = (near + far) / 2;
          if (pick(scoreAll({ ...values, [feature]: current + mid * (anchor - current) }))?.id === next.id) far = mid;
          else near = mid;
        }
        const value = current + far * (anchor - current);
        const distance = Math.abs(value - current) / Math.abs(hi - lo);
        if (!change || distance < change.distance) change = { name: next.name, feature, value, distance };
      }
    }
    if (change) {
      const [label, format] = labels[change.feature];
      whatWouldChangeIt = `${change.name} would take the lead if ${label.toLowerCase()} reached about ${format(change.value).replace(/^≈ /, '')}, with the other recorded features held fixed.`;
    } else if (runner) {
      whatWouldChangeIt = `${runner.name} is the nearest qualifying alternative at ${runner.score.toFixed(2)}. The single-feature scenarios tested at the editorial anchors kept the current lead.`;
    }
  }
  const extra = (feature: string, rawValue: number | string) => ({ feature, rawValue: String(rawValue), contribution: 0 });
  const longestSession = sessionMinutes.reduce((longest, minutes) => Math.max(longest, minutes), 0);
  const supporting: Record<Id, WrappedReport['archetype']['evidence']> = {
    conductor: [
      ...(delegation.orchestra.totalSpawns ? [extra('Recorded subagent launches', delegation.orchestra.totalSpawns)] : []),
      ...(delegation.orchestra.maxConcurrent ? [extra('Peak concurrent subagents', delegation.orchestra.maxConcurrent)] : []),
    ],
    'deep-diver': [
      extra('Longest session active minutes', `≈ ${longestSession}`),
      ...(delegation.cliffDiving.medianTurnsAfter !== null ? [extra('Sessions continuing after compaction', delegation.cliffDiving.survivedSessions)] : []),
    ],
    architect: [extra('Longest recorded leash action count', craft.leashLength.maxCount)],
    nomad: [extra('Observed harnesses', harnessCount), ...(evolution.modelRiver.migration.weekStart ? [extra('Migration week', evolution.modelRiver.migration.weekStart)] : [])],
    archaeologist: [extra('Recorded investigate calls', craft.toolMix.find((t) => t.family === 'investigate')?.count ?? 0),
      extra('Recorded modify calls', craft.toolMix.find((t) => t.family === 'modify')?.count ?? 0)],
    'shell-whisperer': craft.bounceBack.nemesisFamily === 'execute' && craft.bounceBack.nemesisErrorRate !== null
      ? [extra('Recorded execute error share', craft.bounceBack.nemesisErrorRate)] : [],
    surgeon: [],
    'pair-programmer': [extra('Recorded human prompts', human)],
    sprinter: [extra('Peak daily active minutes', `≈ ${Math.max(0, ...daily)}`)],
    metronome: rhythm.streaks.longestStreakRange ? [extra('Longest recorded coding streak', rhythm.streaks.longestStreakDays)] : [],
  };
  const lead = winner ?? bestSignal;
  const body: Record<Id, string> = {
    conductor: `${delegation.orchestra.totalSpawns} recorded launches${delegation.orchestra.maxConcurrent ? `, up to ${delegation.orchestra.maxConcurrent} active together` : ''}.`,
    'deep-diver': `The longest measured session covered ≈ ${estimate(longestSession)} active minutes.`,
    architect: `A median of ${craft.leashLength.median} recorded actions followed each covered prompt.`,
    nomad: `${harnessCount} harnesses and ${familyCount} measured model families appear in the record.`,
    archaeologist: values.readEdit === null ? 'Investigate calls led the recorded tool mix.' : `The investigate-to-modify scoring ratio was ${estimate(values.readEdit)} to 1.`,
    'shell-whisperer': `${pct(share('execute'))} of measured tool calls went to the execute family.`,
    surgeon: `${pct(share('modify'))} modify calls, with a median of ≈ ${estimate(values.session ?? 0)} active minutes per session.`,
    'pair-programmer': `A median of ${craft.leashLength.median} agent actions separated covered human prompts.`,
    sprinter: `Peak daily activity was ≈ ${estimate(values.surge ?? 0)}× the median active day.`,
    metronome: `${pct(rhythm.streaks.activeDayRatio)} of coding days met the human prompt and active-time thresholds.`,
  };
  return {
    id, title, chronotype, archetypeName: name, isProvisional: rookie,
    tagline: winner?.tagline ?? (rookie ? 'Investigation ongoing.' : 'The record resists a single classification.'),
    body: winner ? body[winner.id] : rookie
      ? `Recorded sessions so far: ${count}.${bestSignal ? ` Early signals point toward ${bestSignal.name}.` : ''}`
      : 'The qualifying signals stayed below the classification threshold.',
    runnerUp: !rookie && runner ? { name: runner.name, score: runner.score } : null,
    evidence: [...strongest, ...(lead ? supporting[lead.id] : [])].slice(0, 3), whatWouldChangeIt,
    allScores: scores.map(({ id: typeId, name: profileName, score, eligible }) => ({ id: typeId, name: profileName, score, eligible })),
  };
}
