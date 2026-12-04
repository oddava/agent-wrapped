// Bounded heavy-hitter counter: Space-Saving (Metwally, Agrawal, El Abbadi, ICDT 2005) with batched eviction.
// The table may grow to 2·capacity; then it is pruned to the top `capacity` entries in one sort, and the largest
// evicted count becomes the floor that new entries inherit as both count and error.
// Guarantees for every reported key: trueCount <= count and trueCount >= count - error.
// Privacy gates always use the lower bound (count - error), so approximation can only hide a phrase, never surface one.
//
// Distinct counts are lower bounds capped at 32. Adapters may interleave sessions or replay days.
const DISTINCT_CAP = 32;
export class SpaceSaving {
    table = new Map();
    floor = 0;
    evictions = 0;
    capacity;
    constructor(capacity) { this.capacity = capacity; }
    add(key, session, day, capitalized = false) {
        let entry = this.table.get(key);
        if (!entry) {
            entry = { count: this.floor, error: this.floor, sessions: [], days: [], capitalized: 0 };
            this.table.set(key, entry);
        }
        entry.count++;
        if (capitalized)
            entry.capitalized++;
        if (entry.sessions.length < DISTINCT_CAP && !entry.sessions.includes(session))
            entry.sessions.push(session);
        if (entry.days.length < DISTINCT_CAP && !entry.days.includes(day))
            entry.days.push(day);
        if (this.table.size >= this.capacity * 2)
            this.prune();
    }
    prune() {
        const sorted = [...this.table.entries()].sort((a, b) => b[1].count - a[1].count);
        for (let i = this.capacity; i < sorted.length; i++) {
            this.floor = Math.max(this.floor, sorted[i][1].count);
            this.table.delete(sorted[i][0]);
            this.evictions++;
        }
    }
    /** Lower bound of the true count when the key is absent: zero; present: count - error. */
    lower(key) {
        const entry = this.table.get(key);
        return entry ? entry.count - entry.error : 0;
    }
    /** Upper bound of the true count: present → count; absent → floor (it may have been evicted). */
    upper(key) {
        return this.table.get(key)?.count ?? this.floor;
    }
    top(limit, filter = () => true) {
        return [...this.table.entries()]
            .filter(([key, entry]) => filter(key, entry))
            .sort((a, b) => (b[1].count - b[1].error) - (a[1].count - a[1].error))
            .slice(0, limit);
    }
}
