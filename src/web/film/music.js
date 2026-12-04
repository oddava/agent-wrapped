// The adaptive score, bundled. The manifest is inlined at build time; every stem, fill and one-shot it names becomes a
// hashed local asset (no external requests). Source: production/round2/music/adaptive (provenance in
// THIRD_PARTY_LICENSES.md). Only the files the manifest references are emitted.
import manifest from '../../../production/round2/music/adaptive/adaptive.json';

const FILES = import.meta.glob(
  ['../../../production/round2/music/adaptive/*.ogg', '../../../production/round2/music/adaptive/fills/*.ogg', '../../../production/round2/music/adaptive/oneshots/*.ogg'],
  { eager: true, query: '?url', import: 'default' },
);
const BASE = '../../../production/round2/music/adaptive/';

/** the manifest's relative path → the built asset URL (null when the file is missing from the bundle) */
export const musicUrl = (rel) => FILES[BASE + rel] ?? null;
export { manifest };
