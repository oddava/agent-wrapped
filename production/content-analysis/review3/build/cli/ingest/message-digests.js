// Exact membership for the first 128 bits of a uniformly distributed HMAC.
// Sharding keeps table growth from copying the entire scan's index at once.
export class MessageDigests {
    shards = Array(256);
    hasZero = false;
    add(digest) {
        const a = digest.readUInt32LE(0);
        const b = digest.readUInt32LE(4);
        const c = digest.readUInt32LE(8);
        const d = digest.readUInt32LE(12);
        if (!(a | b | c | d)) {
            if (this.hasZero)
                return false;
            this.hasZero = true;
            return true;
        }
        const shard = a & 255;
        return (this.shards[shard] ??= new DigestShard()).add(a, b, c, d);
    }
}
class DigestShard {
    words = new Uint32Array(32 * 4);
    size = 0;
    add(a, b, c, d) {
        const slot = findSlot(this.words, a, b, c, d);
        if (this.words[slot] | this.words[slot + 1] | this.words[slot + 2] | this.words[slot + 3])
            return false;
        this.words[slot] = a;
        this.words[slot + 1] = b;
        this.words[slot + 2] = c;
        this.words[slot + 3] = d;
        // Grow at seven-eighths occupancy, with four words per slot.
        if (++this.size * 32 >= this.words.length * 7)
            this.grow();
        return true;
    }
    grow() {
        const old = this.words;
        const words = new Uint32Array(old.length * 2);
        for (let i = 0; i < old.length; i += 4) {
            const a = old[i], b = old[i + 1], c = old[i + 2], d = old[i + 3];
            if (!(a | b | c | d))
                continue;
            const slot = findSlot(words, a, b, c, d);
            words[slot] = a;
            words[slot + 1] = b;
            words[slot + 2] = c;
            words[slot + 3] = d;
        }
        this.words = words;
    }
}
function findSlot(words, a, b, c, d) {
    const mask = words.length - 4;
    // Skip the shard byte and place the slot on a four-word boundary.
    for (let i = (a >>> 6) & mask;; i = (i + 4) & mask) {
        const w = words[i], x = words[i + 1], y = words[i + 2], z = words[i + 3];
        if (!(w | x | y | z) || (a === w && b === x && c === y && d === z))
            return i;
    }
}
