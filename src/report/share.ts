import type {
  ShareCardData,
  ShareCardOptions,
  SharePlateFormat,
  WrappedReport,
} from './types.js';
import { sanitizeShortLabel } from './validators.js';

export const SHARE_DIMENSIONS: Record<SharePlateFormat, { width: number; height: number }> = {
  '4:5': { width: 1080, height: 1350 },
  '16:9': { width: 1200, height: 630 },
  '1:1': { width: 1080, height: 1080 },
  '9:16': { width: 1080, height: 1920 },
};

export function defaultShareOptions(report: WrappedReport): ShareCardOptions {
  const defaultSelected = report.shareableStats
    .filter((s) => s.defaultSelected && !s.sensitiveByDefault)
    .slice(0, 3)
    .map((s) => s.id);

  return {
    format: '4:5',
    selectedStatIds: defaultSelected,
    includeWindowLabel: !report.capturedWindow.isFullYear,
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
  report: WrappedReport,
  options: ShareCardOptions,
): ShareCardData {
  const dims = SHARE_DIMENSIONS[options.format] ?? SHARE_DIMENSIONS['4:5'];
  const statLookup = new Map(report.shareableStats.map((s) => [s.id, s]));

  const chosenStats: ShareCardData['stats'] = [];
  for (const id of options.selectedStatIds.slice(0, 3)) {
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
    : report.capturedWindow.isFullYear
      ? `1 JAN – 31 DEC ${report.year}`
      : report.capturedWindow.titleLabel.toUpperCase();

  const handleLabel =
    options.includeHandle && options.handleText.trim().length > 0
      ? sanitizeShortLabel(options.handleText, '', 24)
      : null;

  const reportTitle =
    report.format === 'preliminary'
      ? `PRELIMINARY REPORT · ${report.year}`
      : `FLIGHT RECORDER · ${report.year}`;

  const legendSentence =
    'Legend: one row per day, 00:00 to 24:00 local time. Amplitude marks observed activity per 30-minute bucket. Orange marks recorded events.';

  const statsSummary = chosenStats.map((s) => `${s.label}: ${s.value}`).join(', ');
  const altText =
    `${reportTitle}, registration ${report.registration}. ` +
    `${report.helicorder.textEquivalent} ` +
    `Classification: ${report.archetype.title}. ` +
    `${report.probableCause.headline} ` +
    (statsSummary ? `Recorded metrics: ${statsSummary}.` : '');

  const attributionSuffix = options.includeToolAttribution
    ? ' (generated locally with npx coauthored)'
    : '';
  const suggestedCaption =
    `My ${report.year} flight recorder (${report.registration}). ` +
    `${report.probableCause.headline}${attributionSuffix}`;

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
