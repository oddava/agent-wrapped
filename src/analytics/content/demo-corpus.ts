import type { DemoProfileId } from '../../report/types.js';
import type { CategoryId } from '../../report/content/lexicons.js';
import { localTimestamp } from '../time.js';
import { ContentAnalyzer } from './analyzer.js';
import type { TextRecord } from './analyzer.js';

// Synthetic, fictional prompt and reply text for the five demo profiles. Each profile draws from its own seeded
// generator, so the corpus is deterministic but not templated:
// - every lexicon category's total is drawn from a lognormal around the profile's typical level, then made distinct
//   from every other category in that profile (no two categories can share a total);
// - within a category, phrases follow Zipf-like weights, so one phrasing dominates and the rest tail off;
// - prompts are spread over sessions with Pareto (heavy-tailed) weights: a few long sessions, many short ones;
// - every template triggers exactly one lexicon category, so the planned totals are the analyzed totals
//   (test/content.test.ts checks this).

type Templates = { category: CategoryId | null; level: number; templates: readonly string[]; weights?: readonly number[] };
interface Profile {
  seed: number;
  sessions: number;
  months: readonly number[];
  startHours: Readonly<Record<number, number>>;
  gapMinutes: number;
  /** Pareto shape for per-session usage; smaller means heavier-tailed. */
  sessionShape: number;
  user: readonly Templates[];
  agent: readonly Templates[];
  /** Neutral reply sentences that match no category. */
  agentFill: readonly string[];
  /** Prompts inserted verbatim, once each, into the given session. */
  once?: ReadonlyArray<{ session: number; text: string }>;
  /** A run of consecutive go-on prompts planted in the heaviest session. */
  goOnRun?: number;
}

const STACK = '\n' + 'at replay (src.ts:18:4)\n'.repeat(12);

const PROFILES: Record<DemoProfileId, Profile> = {
  'night-owl': {
    seed: 0x0b1, sessions: 26, months: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12], startHours: { 21: 2, 22: 7, 23: 2 },
    gapMinutes: 3, sessionShape: 1.3, goOnRun: 6,
    once: [{ session: 0, text: 'the status is in https://fixture.example.invalid/demo' }],
    user: [
      { category: 'please', level: 58, templates: ['please rebuild the amber image', 'rerun the replay please', 'please look over these frames' + STACK] },
      { category: 'thanks', level: 17, templates: ['thanks for the second pass', 'thank you, that fixed the amber build', 'cheers'] },
      { category: 'sorry-user', level: 22, templates: ['sorry, I pasted the old log', 'my bad, that was the staging log', 'oops, ignore that trace'] },
      { category: 'swear-mild', level: 39, templates: ['damn, the replay hangs', 'the amber build crashed, damn', 'heck, the parser broke'] },
      { category: 'swear-strong', level: 31, templates: ['fuck, the amber build is red', 'wtf is this trace', 'this flaky replay is shit'] },
      { category: 'why', level: 54, templates: ['why is the parser failing?', 'why did that run fail?', 'why does the replay hang at midnight?'] },
      { category: 'not-working', level: 46, templates: ['the test suite is still failing', 'the parser is still failing', 'the replay still fails at step four', 'the replay is broken'] },
      { category: 'again-still', level: 35, templates: ['same error on the replay', 'run that once again', 'the replay hangs again'] },
      { category: 'instruction', level: 68, templates: ['check the amber build logs', 'make sure the amber build loads', 'make sure the amber build is reproducible', 'CHECK THE LAST BUILD', 'read the replay log first'] },
      { category: 'go-on', level: 148, templates: ['continue', 'keep going'], weights: [0.92, 0.08] },
      { category: 'undo', level: 25, templates: ['revert the interrupted build', 'roll back the replay patch', 'undo the last edit'] },
      { category: 'exasperation', level: 11, templates: ['ugh, the replay hangs', 'come on, one more run'] },
      { category: 'praise', level: 8, templates: ['nice work on the replay', 'lgtm'] },
      { category: null, level: 42, templates: ['the replay hangs at midnight', 'rerun the amber build with logs', 'the amber build loads in a minute'] },
    ],
    agent: [
      { category: 'agent-agree', level: 290, templates: ["You're absolutely right.", 'Great question.', 'Good catch.'], weights: [0.74, 0.17, 0.09] },
      { category: 'agent-sorry', level: 63, templates: ['I apologize for the noise.', 'Sorry about that.', 'My mistake.'] },
      { category: 'agent-confident', level: 121, templates: ['The second pass is production ready!', 'All tests pass.', 'Perfect!'] },
      { category: 'agent-praise', level: 44, templates: ['Great work on the replay!', 'Happy to help.'] },
      { category: 'agent-narration', level: 205, templates: ['Let me rerun the build.', 'I see the issue.'] },
    ],
    agentFill: ['The patch now loads.', 'The replay is green.', 'Here is the diff summary.', 'The frames point at the parser.'],
  },
  polyglot: {
    seed: 0x9a1, sessions: 14, months: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11], startHours: { 13: 2, 14: 4, 15: 2, 16: 1 },
    gapMinutes: 4, sessionShape: 1.6,
    user: [
      { category: 'please', level: 40, templates: ['please trace the output 🧪', 'проверь этот пример пожалуйста 🔍', 'please run the rainbow parser on the sample 🚀'] },
      { category: 'thanks', level: 15, templates: ['thank you, the rainbow parser works ✨', 'merci pour les correctifs ✨', 'thanks for the fixture 🙌', 'danke für die hilfe 🙌', '谢谢 🙌'] },
      { category: 'why', level: 12, templates: ['why does the rainbow parser drop accents?', '看看这个测试为什么失败 🔍'] },
      { category: 'instruction', level: 30, templates: ['check the rainbow parser output 🚀', 'make sure the rainbow parser keeps spaces'] },
      { category: 'go-on', level: 27, templates: ['continue'] },
      { category: null, level: 46, templates: ['rainbow parser handles mixed scripts', 'rainbow parser should accept spaces', 'the rainbow parser needs new tests', 'этот парсер теряет пробелы', '这个解析器很快'] },
    ],
    agent: [
      { category: 'agent-agree', level: 168, templates: ['Great question.', "You're right."], weights: [0.8, 0.2] },
      { category: 'agent-confident', level: 118, templates: ['Excellent work!', 'All tests pass.'] },
      { category: 'agent-praise', level: 37, templates: ['Great work!', 'Glad it helps.'] },
      { category: 'agent-narration', level: 52, templates: ['Let me add a fixture.'] },
    ],
    agentFill: ['The batch passed ✅ ✅ 🚀', 'The parser keeps the accents ✅', 'Here is the output.'],
  },
  specialist: {
    seed: 0x5e1, sessions: 15, months: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11], startHours: { 8: 2, 9: 6, 10: 2 },
    gapMinutes: 5, sessionShape: 1.4,
    user: [
      { category: 'please', level: 1, templates: ['please review the boundary once more'] },
      { category: 'instruction', level: 38, templates: ['make sure the dependency boundary holds', 'make sure the dependency boundary is explicit'] },
      { category: 'why', level: 9, templates: ['why did the dependency boundary move?'] },
      { category: 'not-working', level: 12, templates: ['the dependency boundary is still failing', 'the dependency boundary is broken'] },
      { category: 'again-still', level: 4, templates: ['same error on the boundary'] },
      { category: 'undo', level: 15, templates: ['undo the previous rewrite', 'revert the boundary rework'] },
      { category: 'go-on', level: 31, templates: ['continue'] },
      { category: null, level: 40, templates: ['dependency boundary needs independent checks', 'dependency boundary stays deterministic', 'grep the replay'] },
    ],
    agent: [
      { category: 'agent-agree', level: 152, templates: ["You're absolutely right.", 'Good point.'], weights: [0.86, 0.14] },
      { category: 'agent-confident', level: 139, templates: ['All tests pass.', 'The harness is robust.'] },
      { category: 'agent-narration', level: 48, templates: ['Let me trace the imports.'] },
    ],
    agentFill: ['The harness stays deterministic.', 'The boundary holds.', 'Here is the import graph.'],
  },
  partial: {
    seed: 0x7a1, sessions: 7, months: [2, 3, 4, 5, 6, 7, 8], startHours: { 13: 1, 14: 3, 15: 1 },
    gapMinutes: 4, sessionShape: 1.8,
    user: [
      { category: 'please', level: 13, templates: ['please keep the quiet branch small', 'please review the quiet branch'] },
      { category: 'thanks', level: 6, templates: ['thank you for the patch'] },
      { category: 'why', level: 5, templates: ['why does the preview repeat?'] },
      { category: 'not-working', level: 4, templates: ['the quiet branch is still failing', 'the quiet branch is broken'] },
      { category: 'again-still', level: 2, templates: ['same error on the quiet branch'] },
      { category: 'go-on', level: 9, templates: ['continue'] },
      { category: 'undo', level: 3, templates: ['undo the previous edit'] },
      { category: null, level: 16, templates: ['quiet branch needs a clean build', 'the quiet branch keeps failing', 'rebuild the quiet branch'] },
    ],
    agent: [
      { category: 'agent-agree', level: 61, templates: ['Good catch.', 'Great question.'], weights: [0.85, 0.15] },
      { category: 'agent-narration', level: 30, templates: ['I see the issue.'] },
    ],
    agentFill: ['The patch now loads.', 'The branch builds.'],
  },
  starter: {
    seed: 0x5a1, sessions: 3, months: [11], startHours: { 14: 1 },
    gapMinutes: 6, sessionShape: 50,
    user: [
      { category: 'please', level: 2, templates: ['please open the sample'] },
      { category: 'thanks', level: 1, templates: ['thanks'] },
      { category: null, level: 11, templates: ['tiny preview', 'open the tiny preview', 'tiny preview works'] },
    ],
    agent: [],
    agentFill: ['The preview is ready.'],
  },
};

// mulberry32: small, fast, deterministic.
function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const normal = (random: () => number) => Math.sqrt(-2 * Math.log(1 - random())) * Math.cos(2 * Math.PI * random());
const pick = <T>(random: () => number, items: readonly T[], weights: readonly number[]) => {
  let r = random() * weights.reduce((a, b) => a + b, 0);
  for (let i = 0; i < items.length; i++) if ((r -= weights[i]!) < 0) return items[i]!;
  return items.at(-1)!;
};
const zipf = (n: number) => Array.from({ length: n }, (_, i) => 1 / (i + 1) ** 1.3);
function shuffle<T>(random: () => number, items: T[]): T[] {
  for (let i = items.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [items[i], items[j]] = [items[j]!, items[i]!];
  }
  return items;
}

interface Planned { prompts: string[][]; replies: string[][][] }

const GO_ON_ONLY = /^(continue|keep going)$/;

function draft(profile: DemoProfileId): Planned {
  const p = PROFILES[profile];
  const random = rng(p.seed);
  // Each group's size: lognormal around the profile's level (levels of 1 or 2 stay exact: "barely says please").
  const size = (group: Templates) => group.level <= 2 ? group.level
    : Math.max(1, Math.round(group.level * Math.exp(0.18 * normal(random))));
  const draw = (group: Templates, count: number) => {
    const weights = group.weights ?? zipf(group.templates.length).map(w => w * Math.exp(0.25 * normal(random)));
    return Array.from({ length: count }, () => pick(random, group.templates, weights));
  };
  const goOn: string[] = [];
  const thanks: string[] = [];
  const rest: string[] = [];
  for (const group of p.user) {
    const texts = draw(group, size(group));
    if (group.category === 'go-on') goOn.push(...texts);
    else if (group.category === 'thanks') thanks.push(...texts);
    else rest.push(...texts);
  }
  // Heavy-tailed session weights (Pareto). Starter's large shape keeps it even.
  const weights = Array.from({ length: p.sessions }, () => (1 - random()) ** (-1 / p.sessionShape));
  const order = weights.map((w, i) => [w, i] as const).sort((a, b) => b[0] - a[0]).map(([, i]) => i);
  const bySession = () => pick(random, order, order.map(s => weights[s]!));
  const prompts: string[][] = Array.from({ length: p.sessions }, () => []);
  // Every session gets at least one ordinary prompt; the rest follow the weights.
  shuffle(random, rest);
  rest.forEach((text, i) => prompts[i < p.sessions ? i : bySession()]!.push(text));
  for (const session of prompts) shuffle(random, session);
  for (const { session, text } of p.once ?? []) prompts[session]!.splice(Math.floor(random() * (prompts[session]!.length + 1)), 0, text);
  // Thank-yous close sessions: longer sessions are likelier to end on one.
  const isThanks = (text?: string) => text !== undefined && thanks.includes(text);
  for (const text of thanks) {
    const list = prompts[pick(random, order, order.map(s => weights[s]! * (prompts[s]!.length + 1)))]!;
    list.splice(isThanks(list.at(-1)) ? Math.floor(random() * list.length) : list.length, 0, text);
  }
  // Go-ahead prompts never sit next to each other, except one planted run in the heaviest session.
  // The planted run is one-word go-aheads only ("keep going" is not one word, so it would end the streak).
  const planted: string[] = [];
  for (let i = goOn.length - 1; i >= 0 && planted.length < (p.goOnRun ?? 0); i--) {
    if (goOn[i] === 'continue') planted.push(...goOn.splice(i, 1));
  }
  const safeGaps = (list: string[]) => list.map((_, i) => i)
    .filter(i => i > 0 && i < list.length && !GO_ON_ONLY.test(list[i - 1]!) && !GO_ON_ONLY.test(list[i]!));
  for (const text of goOn) {
    const list = prompts[bySession()]!;
    const gaps = safeGaps(list);
    list.splice(gaps.length ? gaps[Math.floor(random() * gaps.length)]! : 0, 0, text);
  }
  if (planted.length) {
    const list = prompts[order[0]!]!;
    const gaps = safeGaps(list);
    list.splice(gaps[Math.floor(gaps.length / 2)] ?? 0, 0, ...planted);
  }
  // Agent replies: one per prompt, 1 to 3 sentences, from the drawn category sentences plus neutral fill.
  const total = prompts.reduce((n, list) => n + list.length, 0);
  const sentences = p.agent.flatMap(group => draw(group, size(group)));
  const lengths = Array.from({ length: total }, () => 1 + Math.floor(random() * 3));
  while (lengths.reduce((a, b) => a + b, 0) < sentences.length) lengths[Math.floor(random() * total)]!++;
  shuffle(random, sentences);
  const agree = new Set(p.agent.find(group => group.category === 'agent-agree')?.templates ?? []);
  let next = 0;
  const flat = lengths.map(length => {
    const reply = Array.from({ length }, () => next < sentences.length ? sentences[next++]! : pick(random, p.agentFill, p.agentFill.map(() => 1)));
    // Agreement reads as an opener: when a reply has one, it comes first.
    return reply.sort((a, b) => Number(agree.has(b)) - Number(agree.has(a)));
  });
  return { prompts, replies: prompts.map(list => list.map(() => flat.shift()!)) };
}

function* records(profile: DemoProfileId, timezone: string, planned: Planned): Generator<TextRecord> {
  const p = PROFILES[profile];
  const random = rng(p.seed ^ 0x7153);
  const hours = Object.keys(p.startHours).map(Number);
  for (let i = 0; i < p.sessions; i++) {
    const month = p.months[i % p.months.length]!;
    const day = profile === 'starter' ? 18 + i * 3 : 1 + Math.floor(random() * 27);
    const date = `2026-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    const hour = pick(random, hours, hours.map(h => p.startHours[h]!));
    let t = localTimestamp(date, hour * 60 + Math.floor(random() * 20), timezone);
    const session = `synthetic-session-${i}`;
    for (const [j, text] of planned.prompts[i]!.entries()) {
      yield { ts: t, session, role: 'user', text };
      yield { ts: t + 30_000, session, role: 'agent', text: planned.replies[i]![j]!.join(' ') };
      t += Math.max(1, Math.round(p.gapMinutes * -Math.log(1 - random()))) * 60_000;
    }
  }
}

function lexiconTotals(recs: Iterable<TextRecord>): Map<string, number> {
  const analyzer = new ContentAnalyzer({ timezone: 'UTC', messageBudgetMs: Infinity, totalBudgetMs: Infinity });
  for (const record of recs) analyzer.add(record);
  return new Map(analyzer.finish().lexicon.map(row => [row.id, row.total]));
}

const finalPlans = new Map<DemoProfileId, Planned>();

// The drawn corpus, adjusted until no two lexicon categories share a total. The totals are measured with the real
// matcher (some phrases count in two categories by design, like "make sure" and "sure"). A tie is broken by adding
// one occurrence of a template that hits only that category, so the guarantee holds by construction.
export function demoPlan(profile: DemoProfileId): Planned {
  const cached = finalPlans.get(profile);
  if (cached) return cached;
  const p = PROFILES[profile];
  const planned = draft(profile);
  const pure = new Map<string, boolean>();
  const isPure = (category: CategoryId, role: 'user' | 'agent', text: string) => {
    const key = `${category}\0${role}\0${text}`;
    if (!pure.has(key)) {
      const totals = lexiconTotals([{ ts: Date.UTC(2026, 0, 5, 12), session: 'pure', role, text }]);
      pure.set(key, totals.size === 1 && totals.get(category) === 1);
    }
    return pure.get(key)!;
  };
  const heaviest = planned.prompts.reduce((best, list, i) => list.length > planned.prompts[best]!.length ? i : best, 0);
  for (let round = 0; round < 200; round++) {
    const totals = lexiconTotals(records(profile, 'UTC', planned));
    const owner = new Map<number, string>();
    let clash: string[] | undefined;
    for (const [id, n] of totals) {
      if (owner.has(n)) { clash = [id, owner.get(n)!]; break; }
      owner.set(n, id);
    }
    if (!clash) {
      finalPlans.set(profile, planned);
      return planned;
    }
    let fixed = false;
    for (const category of clash) {
      const user = p.user.find(group => group.category === category)?.templates.find(text => isPure(category as CategoryId, 'user', text));
      if (user) {
        const list = planned.prompts[heaviest]!;
        const at = list.findIndex((text, i) => i > 0 && !GO_ON_ONLY.test(text) && !GO_ON_ONLY.test(list[i - 1]!));
        list.splice(at > 0 ? at : list.length, 0, user);
        planned.replies[heaviest]!.splice(at > 0 ? at : list.length, 0, [p.agentFill[0]!]);
        fixed = true;
        break;
      }
      const agent = p.agent.find(group => group.category === category)?.templates.find(text => isPure(category as CategoryId, 'agent', text));
      if (agent) {
        const reply = planned.replies.flat().find(sentences => !sentences.includes(agent));
        if (reply) { reply.push(agent); fixed = true; break; }
      }
    }
    if (!fixed) throw new Error('DEMO_TOTALS_NOT_DISTINCT');
  }
  throw new Error('DEMO_TOTALS_NOT_DISTINCT');
}

export function* demoContentCorpus(profile: DemoProfileId, timezone: string): Generator<TextRecord> {
  yield* records(profile, timezone, demoPlan(profile));
}

export function buildDemoContent(profile: DemoProfileId, timezone: string) {
  // No time budgets: the fixtures must not depend on how loaded the machine is.
  const analyzer = new ContentAnalyzer({ timezone, messageBudgetMs: Infinity, totalBudgetMs: Infinity });
  for (const record of demoContentCorpus(profile, timezone)) analyzer.add(record);
  return analyzer.finish();
}
