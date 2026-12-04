import { createHmac } from 'node:crypto';
import { MessageDigests } from './message-digests.js';
export function contentSink(analyzer, hmacSecret, window) {
    const seen = new MessageDigests();
    return harness => ({
        add(role, session, ts, eventKey, text) {
            if (!(ts >= window.start && ts < window.end))
                return;
            try {
                const digest = createHmac('sha256', hmacSecret).update(`${harness}\0${eventKey}`).digest();
                if (!seen.add(digest)) {
                    analyzer.duplicateMessagesSkipped++;
                    return;
                }
                analyzer.add({ role, session, ts, text, harness });
            }
            catch {
                analyzer.disable();
            }
        },
        skip() { analyzer.deferredMessagesSkipped++; },
        identifiers(text, kind) {
            try {
                analyzer.learnIdentifiers(text, kind);
            }
            catch {
                analyzer.disable();
            }
        },
    });
}
