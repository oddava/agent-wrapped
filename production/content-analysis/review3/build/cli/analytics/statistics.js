import { mulberry32 } from './dataset.js';
/** Two-sided normal approximation with midranks, ties and continuity correction. */
export function mannWhitneyU(a, b) {
    if (!a.length || !b.length)
        return null;
    const combined = [...a.map((value) => ({ value, first: true })), ...b.map((value) => ({ value, first: false }))]
        .sort((x, y) => x.value - y.value);
    let rankSum = 0, ties = 0;
    for (let i = 0; i < combined.length;) {
        let j = i + 1;
        while (j < combined.length && combined[j].value === combined[i].value)
            j++;
        const rank = (i + 1 + j) / 2;
        for (let k = i; k < j; k++)
            if (combined[k].first)
                rankSum += rank;
        const t = j - i;
        ties += t ** 3 - t;
        i = j;
    }
    const product = a.length * b.length;
    const uA = rankSum - a.length * (a.length + 1) / 2;
    const u = Math.min(uA, product - uA);
    const n = combined.length;
    const variance = product / 12 * (n + 1 - ties / (n * (n - 1)));
    if (variance <= 0)
        return { u, uA, pValue: 1 };
    const z = Math.max(0, product / 2 - u - 0.5) / Math.sqrt(variance);
    if (z === 0)
        return { u, uA, pValue: 1 };
    // A&S 7.1.26 approximation to the complementary error function.
    const x = z / Math.SQRT2;
    const t = 1 / (1 + 0.3275911 * x);
    const rawP = (((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t) * Math.exp(-x * x);
    const pValue = Math.min(1, Math.max(0, rawP));
    return { u, uA, pValue };
}
function strongestSplit(values) {
    const total = values.reduce((a, b) => a + b, 0);
    let prefix = 0;
    let best = { split: 4, ratio: 1, score: 0, before: 0, after: 0 };
    for (let i = 1; i <= values.length - 4; i++) {
        prefix += values[i - 1];
        if (i < 4)
            continue;
        const before = prefix / i;
        const after = Math.max(0, total - prefix) / (values.length - i);
        if (before <= 0 || after <= 0)
            continue;
        const ratio = after / before;
        const score = Math.abs(Math.log(ratio));
        if (score > best.score)
            best = { split: i, ratio, score, before, after };
    }
    return best;
}
/** Each shuffle repeats the complete split search to account for selecting its maximum. */
export function permutationTurningPoint(values, seed) {
    if (values.length < 12)
        return null;
    const result = strongestSplit(values);
    const random = mulberry32(seed);
    const shuffled = [...values];
    let atLeastAsStrong = 0;
    for (let trial = 0; trial < 1000; trial++) {
        for (let i = shuffled.length - 1; i > 0; i--) {
            const j = Math.floor(random() * (i + 1));
            [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
        }
        if (strongestSplit(shuffled).score >= result.score - 1e-12)
            atLeastAsStrong++;
    }
    return { ...result, pValue: (atLeastAsStrong + 1) / 1001 };
}
export function normalizedEntropy(counts) {
    const observed = counts.filter((value) => value > 0);
    if (observed.length < 2)
        return 0;
    const total = observed.reduce((a, b) => a + b, 0);
    return Math.min(1, -observed.reduce((sum, count) => {
        const p = count / total;
        return sum + p * Math.log(p);
    }, 0) / Math.log(observed.length));
}
export function gini(values) {
    const sorted = [...values].sort((a, b) => a - b);
    const sum = sorted.reduce((a, b) => a + b, 0);
    if (!sum)
        return 0;
    return sorted.reduce((acc, value, i) => acc + (2 * (i + 1) - sorted.length - 1) * value, 0) / (sorted.length * sum);
}
