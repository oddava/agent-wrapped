// Bounded heavy-hitter counter: Space-Saving (Metwally, Agrawal, El Abbadi, ICDT 2005) with batched eviction.
// The table may grow to 2·capacity; then it is pruned to the top `capacity` entries in one sort, and the largest
// evicted count becomes the floor that new entries inherit as both count and error.
// Guarantees for every reported key: trueCount <= count and trueCount >= count - error.
// Privacy gates always use the lower bound (count - error), so approximation can only hide a phrase, never surface one.
//
// Each entry also tracks how many distinct sessions and local days it appeared in. Records arrive grouped by
// session, so "different from the last one seen" is an exact distinct count inside one entry's lifetime; an entry that
// is evicted and re-admitted restarts at 1, which again errs on the side of hiding.

export interface Entry {
  count: number;
  error: number;
  sessions: number;
  days: number;
  lastSession: number;
  lastDay: number;
  /** Times this key appeared with an initial capital in mid-sentence position (proper-noun signal). */
  capitalized: number;
}

export class SpaceSaving {
  readonly table = new Map<string, Entry>();
  floor = 0;
  evictions = 0;
  readonly capacity: number;
  constructor(capacity: number) { this.capacity = capacity; }

  add(key: string, session: number, day: number, capitalized = false): void {
    let entry = this.table.get(key);
    if (!entry) {
      entry = { count: this.floor, error: this.floor, sessions: 0, days: 0, lastSession: -1, lastDay: -1, capitalized: 0 };
      this.table.set(key, entry);
      if (this.table.size >= this.capacity * 2) this.prune();
    }
    entry.count++;
    if (capitalized) entry.capitalized++;
    if (entry.lastSession !== session) { entry.sessions++; entry.lastSession = session; }
    if (entry.lastDay !== day) { entry.days++; entry.lastDay = day; }
  }

  private prune(): void {
    const sorted = [...this.table.entries()].sort((a, b) => b[1].count - a[1].count);
    for (let i = this.capacity; i < sorted.length; i++) {
      this.floor = Math.max(this.floor, sorted[i]![1].count);
      this.table.delete(sorted[i]![0]);
      this.evictions++;
    }
  }

  /** Lower bound of the true count when the key is absent: zero; present: count - error. */
  lower(key: string): number {
    const entry = this.table.get(key);
    return entry ? entry.count - entry.error : 0;
  }

  /** Upper bound of the true count: present → count; absent → floor (it may have been evicted). */
  upper(key: string): number {
    return this.table.get(key)?.count ?? this.floor;
  }

  top(limit: number, filter: (key: string, entry: Entry) => boolean = () => true): Array<[string, Entry]> {
    return [...this.table.entries()]
      .filter(([key, entry]) => filter(key, entry))
      .sort((a, b) => (b[1].count - b[1].error) - (a[1].count - a[1].error))
      .slice(0, limit);
  }
}
