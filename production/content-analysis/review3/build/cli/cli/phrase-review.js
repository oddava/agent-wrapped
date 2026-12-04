import { randomBytes } from 'node:crypto';
import { isStopword } from '../report/content/policy.js';
const kinds = ['phrases', 'words', 'openers'];
export class PhraseReview {
    items = new Map();
    take(report) {
        this.items.clear();
        if (!report.content?.private)
            return report;
        const candidates = report.content.private;
        delete report.content.private;
        for (const kind of kinds) {
            for (const value of candidates[kind]) {
                const id = randomBytes(16).toString('base64url');
                this.items.set(id, { value, chip: {
                        id, kind, count: value.count, sessions: value.sessions, days: value.days, state: 'hidden',
                    } });
            }
        }
        return report;
    }
    list() { return [...this.items.values()].map(candidate => candidate.chip); }
    has(id) { return this.items.has(id); }
    clear() { this.items.clear(); }
    reveal(id) {
        const entry = this.items.get(id);
        if (!entry)
            return null;
        if (entry.chip.state === 'hidden')
            entry.chip.state = 'revealed';
        return { ...entry.chip, term: entry.value.term };
    }
    keep(id) {
        const entry = this.items.get(id);
        if (!entry || entry.chip.state === 'hidden')
            return false;
        entry.chip.state = 'kept';
        return true;
    }
    // Hiding a phrase hides its component words wherever they appear as candidates: the words themselves and every
    // phrase or opener that contains one (L3). Stopwords do not spread the veto, so hiding "the vault" removes "vault"
    // and "vault passphrase" but not "fix the failing". The hidden values are deleted at once, not kept as a list.
    hide(id) {
        const entry = this.items.get(id);
        if (!entry)
            return false;
        this.items.delete(id);
        const words = new Set(entry.value.term.split(' ').filter(word => !isStopword(word, false)));
        for (const [key, item] of this.items) {
            if (item.value.term.split(' ').some(word => words.has(word)))
                this.items.delete(key);
        }
        return true;
    }
    withKept(report) {
        if (!report.content)
            return report;
        const kept = { localOnly: true, reviewRequired: true, phrases: [], words: [], openers: [] };
        for (const { chip, value } of this.items.values()) {
            if (chip.state !== 'kept')
                continue;
            if (chip.kind === 'words' && 'g2' in value)
                kept.words.push(value);
            else if (chip.kind !== 'words')
                kept[chip.kind].push(value);
        }
        return kept.phrases.length || kept.words.length || kept.openers.length
            ? { ...report, content: { ...report.content, private: kept } } : report;
    }
}
