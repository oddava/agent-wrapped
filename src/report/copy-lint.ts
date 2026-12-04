import type { ShareCardData, WrappedReport } from './types.js';

export interface CopyLintViolation {
  path: string;
  rule: string;
  snippet: string;
}

// Banned generic AI-slop, population claims, outcome claims, mental-state claims
const BANNED_PATTERNS: Array<{ rule: string; regex: RegExp }> = [
  { rule: 'slop-vocab', regex: /\b(journey|unlock|unleash|supercharge|elevate|seamless|delve|tapestry|testament|game[- ]changer|dive in|ai[- ]powered)\b/i },
  { rule: 'population-claim', regex: /\b(?:top\s+\d+%|(?:percentile|more than most|average developer|unlike others|faster than most)\b)/i },
  { rule: 'outcome-claim', regex: /\b(lines of code|bugs fixed|time saved|productivity score|shipped\s+\d+)\b/i },
  { rule: 'mental-state-claim', regex: /\b(you were frustrated|you were exhausted|you were stuck|while you slept|you were asleep)\b/i },
  { rule: 'emoji-in-copy', regex: /[\u{1F300}-\u{1FAFF}\u{2600}-\u{26FF}]/u },
];

export function lintText(text: string, path: string): CopyLintViolation[] {
  const violations: CopyLintViolation[] = [];
  for (const { rule, regex } of BANNED_PATTERNS) {
    const match = regex.exec(text);
    if (match) {
      violations.push({
        path,
        rule,
        snippet: text.slice(Math.max(0, match.index - 20), Math.min(text.length, match.index + 40)),
      });
    }
  }
  return violations;
}

const CONTENT_COPY_RULES = [
  { rule: 'content-mental-state', regex: /\b(?:frustrat\w*|angry|anger|rage|upset|annoyed|stressed|mad at|losing it|meltdown|you snapped)\b/i },
  { rule: 'content-counted', regex: /\bwe didn['’]t look\b/i },
] as const;

export function lintContentCopy(text: string, path: string): CopyLintViolation[] {
  return [...lintText(text, path), ...CONTENT_COPY_RULES.flatMap(({ rule, regex }) =>
    regex.test(text) ? [{ path, rule, snippet: text.slice(0, 80) }] : [])];
}

export function lintReportCopy(report: WrappedReport): CopyLintViolation[] {
  const violations: CopyLintViolation[] = [];
  const check = (value: string | null | undefined, path: string) => {
    if (typeof value === 'string' && value.length > 0) {
      violations.push(...(report.content ? lintContentCopy(value, path) : lintText(value, path)));
    }
  };

  check(report.capturedWindow.titleLabel, 'capturedWindow.titleLabel');
  check(report.capturedWindow.disclosure, 'capturedWindow.disclosure');
  check(report.rhythm.solarNoon.copy, 'rhythm.solarNoon.copy');
  check(report.rhythm.witchingHour.copy, 'rhythm.witchingHour.copy');
  check(report.rhythm.longestNight.copy, 'rhythm.longestNight.copy');
  check(report.rhythm.streaks.copy, 'rhythm.streaks.copy');
  check(report.rhythm.weekendContrast.copy, 'rhythm.weekendContrast.copy');
  check(report.craft.readEditCopy, 'craft.readEditCopy');
  check(report.craft.bounceBack.copy, 'craft.bounceBack.copy');
  check(report.craft.leashLength.copy, 'craft.leashLength.copy');
  check(report.craft.pilotSplit.copy, 'craft.pilotSplit.copy');
  check(report.delegation.orchestra.copy, 'delegation.orchestra.copy');
  check(report.delegation.cliffDiving.copy, 'delegation.cliffDiving.copy');
  check(report.delegation.parallelism.copy, 'delegation.parallelism.copy');
  check(report.delegation.unattended.copy, 'delegation.unattended.copy');
  check(report.mainEvent.punchline, 'mainEvent.punchline');
  if (report.content) {
    for (const [i, row] of report.mainEvent.cvrTranscript.entries()) check(row.entry, `mainEvent.cvrTranscript.${i}.entry`);
  }
  check(report.evolution.modelRiver.migration.copy, 'evolution.modelRiver.migration.copy');
  check(report.evolution.harnessPolyglot.copy, 'evolution.harnessPolyglot.copy');
  check(report.evolution.turningPoint.copy, 'evolution.turningPoint.copy');
  check(report.scale.writtenAnchor?.metaphorCopy, 'scale.writtenAnchor.metaphorCopy');
  check(report.scale.cacheMastery.copy, 'scale.cacheMastery.copy');
  check(report.scale.apiEquivalent.disclaimer, 'scale.apiEquivalent.disclaimer');
  check(report.probableCause.headline, 'probableCause.headline');
  check(report.probableCause.evidence, 'probableCause.evidence');
  check(report.archetype.tagline, 'archetype.tagline');
  check(report.archetype.body, 'archetype.body');
  check(report.archetype.whatWouldChangeIt, 'archetype.whatWouldChangeIt');

  for (const f of report.findings) {
    check(f.statement, `findings.${f.id}.statement`);
  }
  for (const r of report.safetyRecommendations) {
    check(r.text, `safetyRecommendations.${r.id}.text`);
  }
  for (const w of report.winks) {
    check(w.text, `winks.${w.id}.text`);
  }

  for (const stat of report.shareableStats) {
    check(stat.label, `shareableStats.${stat.id}.label`);
    if (stat.epistemic === 'estimated' && !stat.value.includes('≈')) {
      violations.push({
        path: `shareableStats.${stat.id}.value`,
        rule: 'estimated-missing-tilde',
        snippet: stat.value,
      });
    }
  }

  return violations;
}

export function lintShareCard(card: ShareCardData): CopyLintViolation[] {
  const violations: CopyLintViolation[] = [];
  violations.push(...lintText(card.probableCause, 'shareCard.probableCause'));
  violations.push(...lintText(card.archetypeTagline, 'shareCard.archetypeTagline'));
  violations.push(...lintText(card.suggestedCaption, 'shareCard.suggestedCaption'));
  violations.push(...lintText(card.altText, 'shareCard.altText'));
  for (const s of card.stats) {
    if (s.epistemic === 'estimated' && !s.value.includes('≈')) {
      violations.push({
        path: `shareCard.stats.${s.label}`,
        rule: 'estimated-missing-tilde',
        snippet: s.value,
      });
    }
  }
  return violations;
}
