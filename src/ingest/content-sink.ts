import { createHmac } from 'node:crypto';
import type { HarnessId } from '../report/types.js';
import type { ContentAnalyzer } from '../analytics/content/analyzer.js';
import { MessageDigests } from './message-digests.js';
import type { ContentSink } from './types.js';

export function contentSink(
  analyzer: ContentAnalyzer, hmacSecret: Uint8Array, window: { start: number; end: number },
): (harness: HarnessId) => ContentSink {
  const seen = new MessageDigests();
  return harness => ({
    add(role, session, ts, eventKey, text) {
      if (!(ts >= window.start && ts < window.end)) return;
      try {
        const digest = createHmac('sha256', hmacSecret).update(`${harness}\0${eventKey}`).digest();
        if (!seen.add(digest)) {
          analyzer.duplicateMessagesSkipped++;
          return;
        }
        analyzer.add({ role, session, ts, text, harness });
      } catch {
        analyzer.disable();
      }
    },
    skip() { analyzer.deferredMessagesSkipped++; },
    identifiers(text, kind) {
      try { analyzer.learnIdentifiers(text, kind); } catch { analyzer.disable(); }
    },
  });
}
