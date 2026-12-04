/**
 * Build-time copy for the film (src/web/film/copy.js). The film's dialogue act and the second seal read the whole
 * content copy bank (production/narrative/content/copybank-content.json, imported directly). The few chrome lines the
 * film and the check-in take from the v2 bank are picked here at build time, so the bundle carries those beats only,
 * not the 150 kB bank. Add a beat id below to use it.
 */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import type { Plugin } from 'vite';

const V2_BANK = resolve(import.meta.dirname, 'production/narrative/v2/copybank-v2.json');
const V2_BEATS = ['crew', 'receipt-open', 'receipt-close', 'error', 'consent-start', 'share-title', 'playback-replay'];
const ID = 'virtual:film-copy';

export function filmCopy(): Plugin {
  return {
    name: 'coauthored-film-copy',
    resolveId(source) {
      return source === ID ? `\0${ID}` : null;
    },
    load(id) {
      if (id !== `\0${ID}`) return null;
      this.addWatchFile(V2_BANK);
      const bank = JSON.parse(readFileSync(V2_BANK, 'utf8')) as Record<string, unknown>;
      const missing = V2_BEATS.filter((b) => !Array.isArray(bank[b]));
      if (missing.length) this.error(`copybank-v2.json is missing beats: ${missing.join(', ')}`);
      const v2 = Object.fromEntries(V2_BEATS.map((b) => [b, bank[b]]));
      return `export const v2 = ${JSON.stringify(v2)};\n`;
    },
  };
}
