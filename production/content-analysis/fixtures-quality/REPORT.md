# Synthetic fixtures and Phase 2 candidate quality

Follow-up to the content privacy fixes. Synthetic data only. Only the additive `content` block of each file in `production/fixtures/` changed; `generate-fixtures.mjs` refuses any other change. Metadata output is byte-identical to the perf goldens: 32 MiB `a59fc581…`, 320 MiB `5b386f46…`.

## 1. Fixtures that no longer look templated

**Before.**
- Night-owl had agent-agree, agent-sorry and agent-praise all at exactly 452, with agent-confident at 904. Sorry-user, both swear jars and undo were all at 26.
- Polyglot had three categories at exactly 168; specialist had several at 15 and 151.
- The film showed "Great question ×452", then "Apologies: 452", then "Production ready ×452".

The old corpus repeated one fixed prompt list and one fixed reply in every session ([lint-before.txt](lint-before.txt)).

**Change.** `src/analytics/content/demo-corpus.ts` is now a seeded generator, one mulberry32 seed per profile:

| Property | How |
| --- | --- |
| Category totals | Drawn from a lognormal around each profile's character level. Levels of 1 or 2 stay exact: specialist barely says please (1), and starter stays sparse. |
| Phrase frequencies | Zipf-like weights within a category, so one phrasing dominates. Night-owl's agreement lines are 74% "You're absolutely right". |
| Sessions | Pareto (heavy-tailed) weights per session. Night-owl's busiest session holds at least three times the median session's prompts. |
| Distinct totals | Guaranteed by construction. The generator measures the totals with the real lexicon matcher, which counts some phrases in two categories by design ("make sure" is also the go-on "sure"; "still failing" is also "still"). It breaks any tie by adding one occurrence of a template that hits only that category. |
| Character | Night-owl sessions start around 22:00, so its swears peak late (23:00). It also keeps its run of exactly 6 go-aheads. Polyglot keeps 5 user emoji glyphs and three scripts. |
| Determinism | The demo analyzer runs without time budgets, so the fixtures can't depend on machine load. |

`generate-fixtures.mjs` now refuses templated totals and prints each profile's totals and phrases ([generate-fixtures.txt](generate-fixtures.txt)).

**What each profile now shows** (`node production/narrative/content/lint-content.mjs --fixtures`: 0 violations; full output in [lint-after.txt](lint-after.txt)):

| Profile | Highlights |
| --- | --- |
| Night owl | "You're absolutely right" 200 times, against 38 "Great question" and 24 "Good catch". Apologies: agents 72, you 19. 66 please, 17 thanks. 153 one-word "continue". Swear jar 52, busiest at 23:00. 63 why. "Production ready" 74 against "Still failing" 33. 156 replies open with "You're absolutely right". Phrase of the year: "amber build". Opening move: "please rebuild". |
| Polyglot | "Great question" 89. 27 please, 9 thanks. 61 "Excellent". 72 user emoji against 0 from agents. Latin, Cyrillic and Han. Phrase of the year: "rainbow parser". |
| Specialist | "You're absolutely right" 115 times, about 1.4 per coding day. "make sure" 38. 17 undo. Please 1. Phrase of the year: "dependency boundary". |
| Partial | "Good catch" 59. 13 please, 8 thanks. Phrase of the year: "quiet branch". No opening move any more; it was "the quiet". |
| Starter | 19 prompts. Phrase of the year: "tiny preview". Eligible insights: 25 and 26 only. |

Each profile's category totals are pairwise distinct (test). SCHEMA-READY.md's fixture table is updated.

## 2. Phase 2 candidate quality (stricter only)

These rules are in `src/analytics/content/analyzer.ts`: `passes()` and `phraseCandidates()`, plus the opener filter.

| Rule | Example |
| --- | --- |
| A Phase 1 lexicon phrase is never a candidate (phrase, word or opener) | "still failing" is already shown on the Mixed reviews slide |
| A phrase that starts or ends with a lexicon phrase is dropped; the rest is its own candidate | "check the amber build", "revert the interrupted build" |
| A leading article plus one word is not a phrase (openers too) | "the amber", "the quiet" |
| Mid-clause start: a function word other than an article | "is still failing", "at midnight" |
| Mid-clause start: a word that another word (not an article) precedes in at least 80% of its uses | "sure the amber" (always "make sure"); "error on the replay" (always "same error") |
| Mid-clause end: a word that one word follows in at least 80% of its uses | "make sure the amber" (always "amber build") |
| An article-led phrase is dropped when the phrase without the article survives | "the amber build" → "amber build" |
| Overlapping n-grams collapse to the maximal phrase when the shorter count is within 20% of it | "replay hangs" (always in "replay hangs at midnight") → the longer phrase |

Mid-clause starts and ends are judged from word-level context. The phrase sketch never stores n-grams that end on a stopword, so a count of "same error on the replay" is not available.

**Before and after**

| Profile | Before | After |
| --- | --- | --- |
| Night-owl | still failing, the amber, amber build, sure the amber | amber build, replay hangs, amber build logs, parser failing, amber image, … |
| Polyglot | rainbow parser, the rainbow, the rainbow parser, … | rainbow parser, rainbow parser output, rainbow parser keeps spaces, проверь этот пример, rainbow parser drop accents |

**Tests** ([test/content-candidates.test.ts](../../../test/content-candidates.test.ts)): one test for each rule, plus a test that every survivor passes the same gates (stricter only). [test/content.test.ts](../../../test/content.test.ts) checks the fixtures: distinct totals, determinism, the dominant catchphrase, the heavy-tailed sessions, and each profile's character.

**Privacy probes re-checked.** All 18 review1 and review2 scripts were re-run ([privacy-probes/](privacy-probes/)):
- no leak;
- p2 still at the 4 documented misses;
- no identifier left un-vetoed;
- 0 authorship errors;
- the review keeps nothing it should not.

The candidate lists are only shorter. For example, the exp2 review offers "login as deploy" instead of four candidates.
