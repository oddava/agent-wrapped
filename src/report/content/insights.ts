import type { CategoryId } from './lexicons.js';
import type { ContentChapter } from '../types.js';

export function eligibleContentInsights(c: ContentChapter): number[] {
  const { style, combos, emoji, safety } = c;
  const cat = (id: CategoryId) => c.lexicon.find(row => row.id === id);
  const total = (id: CategoryId) => cat(id)?.total ?? 0;
  const agreement = cat('agent-agree');
  const confidence = cat('agent-confident');
  const grade = (term: string) => confidence?.headline?.[term] ?? confidence?.topTerms.find(row => row.term === term)?.count ?? 0;
  const scriptCounts = Object.values(style.scripts);
  const scriptTotal = scriptCounts.reduce((a, b) => a + b, 0);
  const gates = [
    (agreement?.total ?? 0) >= 10 && agreement!.sessions >= 3,
    (combos.apologies.agent >= 5 && combos.apologies.user >= 5) || (combos.apologies.agent >= 20 && combos.apologies.user === 0),
    total('please') + total('thanks') >= 20,
    style.oneWord >= 25 && (style.oneWordTop?.count ?? 0) >= 10,
    total('swear-mild') + total('swear-strong') >= 10 && combos.swearSessions >= 3,
    total('why') >= 25,
    total('agent-confident') >= 10 && total('not-working') + total('again-still') >= 10,
    cat('instruction')?.topTerms.some(row => row.count >= 20 && row.sessions >= 5),
    grade('perfect') + grade('excellent') >= 20,
    combos.agentOpener !== null,
    style.agentExclaimReplies >= 50,
    total('undo') >= 10,
    style.capsPrompts >= 5,
    style.promptsWithLetters >= 200,
    style.prompts >= 200,
    style.prompts >= 50,
    emoji.total >= 20 && (emoji.user.length > 0 || emoji.agent.length > 0),
    combos.pleasePer100ByMonth.some(n => n !== null),
    combos.thanksLastPromptLong !== null && combos.thanksLastPromptShort !== null,
    combos.goOnStreak >= 5,
    style.prompts >= 50,
    style.stackLines >= 100,
    Object.values(combos.thanksByLanguage).filter(n => n >= 5).length >= 2,
    scriptTotal > 0 && scriptCounts.filter(n => n / scriptTotal >= .02).length >= 2,
    c.private?.phrases.length,
    c.private?.words.length,
    style.prompts >= 50 && c.private?.openers.length,
    safety.secret + safety.pii + safety.identifier > 0,
  ];
  return gates.flatMap((eligible, index) => eligible ? [index + 1] : []);
}
