// The crew slide's words, from the v2 copy bank's `crew` beat (production/narrative/v2/copybank-v2.json; owner-approved):
// the title, the line that says what is measured, one plain verb per tool family, and the zero-count label.
import { v2 } from 'virtual:film-copy';
import { bankLine } from './content-ui.js';

const L = (ui) => bankLine(v2, 'crew', ui) ?? '';
export const CREW = {
  title: L({ 'ui.crewPart': 'title' }),
  line: L({ 'ui.crewPart': 'line' }),
  never: L({ 'ui.crewPart': 'never' }),
  /** "ran commands", "searched and read", … for a tool family id (execute, investigate, …) */
  verb: (family) => L({ 'ui.crewFamily': family }),
};
