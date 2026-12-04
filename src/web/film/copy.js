// Copy-bank lookups for the film's chrome and the check-in's second seal. Every string comes from a bank:
// the content bank (bundled whole) and the v2 beats vite.film.ts picks at build time.
import { v2 } from 'virtual:film-copy';
import contentBank from '../../../production/narrative/content/copybank-content.json';
import { bankLine } from './content-ui.js';

/** the first eligible variant of a v2 beat, with {tokens} filled */
export const v2Line = (beat, ui = {}, values = {}) => bankLine(v2, beat, ui, values);
/** the first eligible variant of a content-bank beat */
export const contentLine = (beat, ui = {}, values = {}) => bankLine(contentBank, beat, ui, values);
