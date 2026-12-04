import type {
  ContentChapter,
  ShareCardData,
  ShareCardOptions,
  SharePlateFormat,
  WrappedReport,
} from './types.js';
import { LEXICONS, SWEARS } from './content/policy.js';
import { sanitizeShortLabel } from './validators.js';

export const SHARE_DIMENSIONS: Record<SharePlateFormat, { width: number; height: number }> = {
  '4:5': { width: 1080, height: 1350 },
  '16:9': { width: 1200, height: 630 },
  '1:1': { width: 1080, height: 1080 },
  '9:16': { width: 1080, height: 1920 },
};

type ShareSource = Omit<WrappedReport, 'content' | 'receipt'> & {
  content?: Pick<ContentChapter, 'lexicon' | 'lexiconVersion'>;
};
const CONTENT_LABELS: Partial<Record<ContentChapter['lexicon'][number]['id'], string>> = {
  please: 'Please', thanks: 'Thanks', 'sorry-user': 'User apologies', 'swear-mild': 'Mild swear jar',
  'swear-strong': 'Strong swear jar', why: 'Why', 'again-still': 'Repeat requests', 'not-working': 'Failure phrases',
  praise: 'User praise', instruction: 'Instructions', 'go-on': 'Go-on words', undo: 'Undo',
  'agent-agree': 'Agent agreement', 'agent-sorry': 'Agent apologies', 'agent-confident': 'Agent confidence',
  'agent-praise': 'Agent praise',
};

export function shareableContentStats(
  chapter: ShareSource['content'], includeCensoredSwears = false,
): WrappedReport['shareableStats'] {
  if (!chapter) return [];
  return chapter.lexicon.flatMap(row => {
    const category = LEXICONS[chapter.lexiconVersion]?.get(row.id);
    const label = CONTENT_LABELS[row.id];
    const swear = SWEARS.has(row.id);
    if (!label || !category?.shareEligible || !row.shareEligible || !Number.isSafeInteger(row.total) || row.total <= 0 ||
        (swear && (!includeCensoredSwears || row.total < 10 || row.sessions < 3))) return [];
    const top = swear && row.topTerms.find(term => category.shown.has(term.term));
    return [{
      id: `content-${row.id}`, label: top ? `${label} (${top.term})` : label, value: row.total.toLocaleString('en-US'),
      epistemic: 'observed', defaultSelected: false, sensitiveByDefault: swear,
    }];
  });
}

export function defaultShareOptions(report: WrappedReport): ShareCardOptions {
  const defaultSelected = report.shareableStats
    .filter((s) => s.defaultSelected && !s.sensitiveByDefault)
    .slice(0, 3)
    .map((s) => s.id);

  return {
    format: '4:5',
    selectedStatIds: defaultSelected,
    includeWindowLabel: false,
    includeHandle: false,
    handleText: report.investigatorLabel !== 'the crew' ? report.investigatorLabel : '',
    includeToolAttribution: true,
  };
}

/**
 * Strictly allowlisted ShareCardData projection.
 * Raw paths, project HMACs, receipt rows, and unapproved sensitive fields can never enter here.
 */
export function buildShareCardData(
  report: ShareSource,
  options: ShareCardOptions,
): ShareCardData {
  const dims = SHARE_DIMENSIONS[options.format] ?? SHARE_DIMENSIONS['4:5'];
  const statLookup = new Map(report.shareableStats.filter(s => !s.id.startsWith('content-')).map(s => [s.id, s]));

  const contentStats = shareableContentStats(report.content, options.includeCensoredSwears);
  const contentIds = new Set(options.selectedContentStatIds?.filter(id => id.startsWith('content-')));
  for (const stat of contentStats) if (contentIds.has(stat.id)) statLookup.set(stat.id, stat);
  const ids = [...new Set([...options.selectedStatIds.filter(id => !id.startsWith('content-')), ...contentIds])];
  const chosenStats: ShareCardData['stats'] = [];
  for (const id of ids) {
    if (chosenStats.length >= 3) break;
    const stat = statLookup.get(id);
    if (!stat) continue;
    const value =
      stat.epistemic === 'estimated' && !stat.value.includes('≈')
        ? `≈ ${stat.value}`
        : stat.value;
    chosenStats.push({
      label: stat.label,
      value,
      epistemic: stat.epistemic,
    });
  }

  const windowLabel = options.includeWindowLabel
    ? report.capturedWindow.titleLabel.toUpperCase()
    : null;

  const handleLabel =
    options.includeHandle && options.handleText.trim().length > 0
      ? sanitizeShortLabel(options.handleText, '', 24)
      : null;

  const reportTitle =
    report.format === 'preliminary'
      ? `COAUTHORED · ${report.year} ROOKIE`
      : `COAUTHORED · ${report.year}`;

  const legendSentence =
    'Activity waves from your coding rhythm across the year.';

  const activitySummary = options.includeWindowLabel
    ? report.helicorder.textEquivalent
    : `Coding activity waves for ${report.year} across ${report.capturedWindow.activeDays} active day${report.capturedWindow.activeDays === 1 ? '' : 's'} (${report.totals.sessions} session${report.totals.sessions === 1 ? '' : 's'}).`;

  const statsSummary = chosenStats.map((s) => `${s.label}: ${s.value}`).join(', ');
  const altText =
    `${reportTitle}. ` +
    `${activitySummary} ` +
    `Persona: ${report.archetype.title}. ` +
    `${report.archetype.tagline}` +
    (statsSummary ? ` Stats: ${statsSummary}.` : '');

  const attributionSuffix = options.includeToolAttribution
    ? ' — made with npx coauthored'
    : '';
  const suggestedCaption =
    `My ${report.year} Coding Wrapped: ${report.archetype.title}. ` +
    `${report.archetype.tagline}${attributionSuffix}`;

  return {
    format: options.format,
    width: dims.width,
    height: dims.height,
    year: report.year,
    registration: report.registration,
    docketNumber: report.docketNumber,
    statsSeedHex: report.statsSeedHex,
    reportTitle,
    windowLabel,
    archetypeTitle: report.archetype.title,
    archetypeTagline: report.archetype.tagline,
    probableCause: report.probableCause.headline,
    deadWaxInscription: report.deadWaxInscription,
    handleLabel: handleLabel && handleLabel.length > 0 ? handleLabel : null,
    toolAttribution: options.includeToolAttribution ? 'coauthored · local-only' : null,
    stats: chosenStats,
    helicorder: {
      days: report.helicorder.days.map((d) => ({
        date: d.date,
        buckets: d.buckets.slice(),
      })),
      events: report.helicorder.events.map((e) => ({
        date: e.date,
        minuteOfDay: e.minuteOfDay,
        code: e.code,
      })),
    },
    legendSentence,
    altText,
    suggestedCaption,
  };
}
