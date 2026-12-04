import type { WrappedReport } from '../../report/types.js';
import { sanitizeShortLabel } from '../../report/validators.js';

/**
 * The investigator-in-charge signs the report. Used when the report already exists
 * before the seal is broken (CLI `--demo`, and the in-tab demo profiles).
 */
export function signReport(r: WrappedReport, initials: string): WrappedReport {
  const label = initials.trim() ? sanitizeShortLabel(initials, '', 24) : '';
  return label ? { ...r, investigatorLabel: label } : r;
}
