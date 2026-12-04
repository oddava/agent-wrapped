import type { EpistemicClass } from '../../report/types.js';

/** How sure a number is, as a glyph and a plain sentence (the data receipt's legend). */
export const GLYPH: Record<EpistemicClass, string> = { observed: '●', estimated: '◐', interpretation: '✦' };
export const GLYPH_LABEL: Record<EpistemicClass, string> = {
  observed: 'Observed: counted straight from your logs',
  estimated: 'Estimated: derived with a stated method',
  interpretation: 'Interpretation: our read of the numbers',
};
