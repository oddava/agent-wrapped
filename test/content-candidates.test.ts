// Phase 2 candidate quality: each rule only removes candidates. Synthetic prompts only.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ContentAnalyzer } from '../src/analytics/content/analyzer.js';

// Every prompt repeats across 12 sessions over 6 days, far past the gates.
function candidates(prompts: string[], agent = 'Here is the summary.') {
  const analyzer = new ContentAnalyzer({ messageBudgetMs: Infinity, totalBudgetMs: Infinity });
  for (let s = 0; s < 12; s++) {
    for (const [i, text] of prompts.entries()) {
      const ts = Date.UTC(2026, 2, 1 + s % 6, 12, i);
      analyzer.add({ ts, session: `s${s}`, role: 'user', text });
      analyzer.add({ ts: ts + 1, session: `s${s}`, role: 'agent', text: agent });
    }
  }
  const p = analyzer.finish().private ?? { phrases: [], words: [], openers: [] };
  return { phrases: p.phrases.map(row => row.term), words: p.words.map(row => row.term), openers: p.openers.map(row => row.term) };
}

test('overlapping n-grams collapse to the maximal phrase when the sub-grams are within 20% of it', () => {
  // "cobalt boundary drift" is the only context for its sub-grams: only the maximal phrase survives.
  const only = candidates(['the cobalt boundary drift is back', 'we saw cobalt boundary drift today']);
  assert.ok(only.phrases.includes('cobalt boundary drift'), JSON.stringify(only.phrases));
  assert.ok(!only.phrases.includes('cobalt boundary') && !only.phrases.includes('boundary drift'), JSON.stringify(only.phrases));
  // When "cobalt boundary" is far more common on its own, it is a phrase in its own right and stays.
  const both = candidates(['the cobalt boundary drift is back', 'cobalt boundary holds', 'cobalt boundary moved', 'cobalt boundary failed']);
  assert.ok(both.phrases.includes('cobalt boundary') && both.phrases.includes('cobalt boundary drift'), JSON.stringify(both.phrases));
});

test('fragments that start or end mid-clause, and an article plus one word, are rejected', () => {
  const { phrases } = candidates(['make sure the amber build loads', 'make sure the amber build is reproducible',
    'the amber build crashed', 'fix the amber build logs', 'same error on the replay', 'the replay hangs at midnight']);
  for (const fragment of ['sure the amber', 'make sure the amber', 'sure the amber build', 'the amber', 'the replay',
    'error on the replay', 'at midnight', 'is reproducible', 'the amber build']) {
    assert.ok(!phrases.includes(fragment), `${fragment} in ${JSON.stringify(phrases)}`);
  }
  assert.ok(phrases.includes('amber build'), JSON.stringify(phrases));
  // Reviewed openers (needs 50+ prompts) drop an article plus one word too.
  const many = candidates(Array.from({ length: 5 }, () => 'the quiet branch keeps failing'));
  assert.ok(!many.openers.includes('the quiet'), JSON.stringify(many.openers));
  assert.ok(phrases.includes('replay hangs at midnight'), JSON.stringify(phrases)); // its only context: collapsed to the maximal phrase
});

test('Phase 1 lexicon phrases are never Phase 2 candidates, nor phrases that start or end with one', () => {
  const { phrases, words, openers } = candidates(['the parser is still failing', 'still failing on the harbour deploy',
    'check the harbour deploy', 'revert the harbour deploy', 'continue']);
  for (const kind of [phrases, words, openers]) {
    assert.ok(!kind.includes('still failing') && !kind.includes('continue'), JSON.stringify(kind));
  }
  assert.ok(!phrases.some(term => term.startsWith('check the') || term.startsWith('revert') || term.endsWith('still failing')), JSON.stringify(phrases));
  assert.ok(phrases.includes('harbour deploy'), JSON.stringify(phrases));
});

test('the quality rules only remove candidates: every survivor passes the same gates', () => {
  const prompts = ['make sure the amber build loads', 'the rainbow parser needs tests', 'rainbow parser handles spaces', 'continue'];
  const analyzer = new ContentAnalyzer({ messageBudgetMs: Infinity, totalBudgetMs: Infinity });
  for (let s = 0; s < 12; s++) {
    for (const [i, text] of prompts.entries()) analyzer.add({ ts: Date.UTC(2026, 2, 1 + s % 6, 12, i), session: `s${s}`, role: 'user', text });
  }
  const gated = new Set(analyzer.userPhrases.top(10_000, (term, entry) => analyzer.passes(term, entry)).map(([term]) => term));
  const phrases = analyzer.finish().private?.phrases.map(row => row.term) ?? [];
  assert.ok(phrases.length > 0);
  for (const term of phrases) assert.ok(gated.has(term), term);
});
