# Content schema ready

`WrappedReport.schemaVersion` is `1.1.0`. The optional `WrappedReport.content` is the validated [ContentChapter](../../src/report/types.ts). The five [production fixtures](../fixtures/) contain analyzer output from distinct synthetic corpora. The generator verifies that every original field except `schemaVersion` retains its value.

## Fields

| Field | Meaning |
| --- | --- |
| `lexiconVersion` | English or internal multilingual preview vocabulary. `receipt.lexiconHash` identifies the selected list. |
| `lexicon[]` | Category ID, role, hits, messages, session evidence, exact 24-hour and 12-month histograms, up to five curated terms and their counts. Session evidence is capped at five. Each top term carries its validated display form. The selected agreement, confidence and praise categories also carry a fixed `headline` map of exact counts, even for terms outside the top five. Both swear categories are censored. `shareEligible` permits a separate opt-in. |
| `style` | Prompt and token counts, one-word evidence and allowlisted winner, seven length buckets (0–1, 2–3, 4–10, 11–30, 31–100, 101–300, 301+), longest length and one-based month, lowercase and question shares, caps and exclamation counts, classifier estimates and token counts by script. |
| `emoji` | Up to ten validated glyphs per role with at least three occurrences, plus total occurrences for the chapter gate. Each glyph carries its English name from the shipped glyph map. |
| `combos` | Peak local hours (0–23), swear session evidence, monthly please rates (per 100 prompts), two session-ending thanks rates, apology totals, an allowlisted agent opener, go-on streak and its optional uniform allowlisted term, thanks by language, and metadata joins. The longest-night join counts prompts containing a why term once per prompt. A null join means evidence is unavailable. |
| `safety` | Prompt redaction counts for secrets, PII and identifiers. Local readout only. |
| `private` | Optional `localOnly: true` and `reviewRequired: true` with `phrases`, `words`, `openers`. Counts and distinct sessions/days are lower bounds. Word candidates add conservative agent-count bounds and G². The synthetic fixture text previews the contract. Live report delivery requires review. |
| `receipt` | Fixed field lists, categories counted, records and characters examined, oversize and duplicate skips, prose fraction, dropped-line and wrapper counts, redaction counts by role, sketch capacities/evictions/error floors, gate values, `timeBudgetMessagesSkipped` and `tokenLimitMessagesSkipped` when a message exceeded its time or token budget, `phraseCandidatesSuppressed: true` when a skip or a full veto set switched phrase candidates off for the run, `injectedMessagesSkipped` for known injected harness texts, `vetoOnlyFields` (read only to feed the phrase veto), and literal `rawBytesPersisted: 0` (declared, and tested by a filesystem write hook during the content pass). If the content pass fails or exceeds its total budget, `report.content` is absent and `receipt.contentNote` is `CONTENT_ANALYSIS_UNAVAILABLE`. The live report also exposes this under `receipt.content`. |

## Gates by insight

`eligibleContentInsights` in [insights.ts](../../src/report/content/insights.ts) evaluates the evidence. For insights 25–27, the browser must evaluate with the kept candidates after review.

| Insight | Gate |
| --- | --- |
| 1 | Agreement category at least 10 hits in at least 3 sessions |
| 2 | At least 5 apologies per side, or 20 agent apologies and 0 user apologies |
| 3 | At least 20 combined pleases and thanks |
| 4 | At least 25 one-word prompts and 10 hits for an allowlisted winner |
| 5 | At least 10 combined swear hits across at least 3 sessions |
| 6 | At least 25 why hits |
| 7 | At least 10 confidence hits and 10 combined not-working and again-still hits |
| 8 | At least 20 hits for one instruction across at least 5 sessions |
| 9 | At least 20 agent hits for perfect or excellent |
| 10 | At least 20 matches for one lexicon opener across at least 5 sessions |
| 11 | At least 50 agent replies with exclamation marks |
| 12 | At least 10 undo hits |
| 13 | At least 5 caps-lock prompts |
| 14 | At least 200 prompts with at least 3 letters |
| 15 | At least 200 prompts |
| 16 | At least 50 prompts |
| 17 | At least 20 emoji occurrences and at least 3 hits for a displayed glyph |
| 18 | At least 20 prompts in each shown month |
| 19 | At least 10 long (≥ 2 h) and 10 short (< 30 min) sessions with a measured last prompt |
| 20 | At least 5 consecutive one-word go-on prompts in a session |
| 21 | At least 50 prompts |
| 22 | At least 100 stack lines |
| 23 | At least 5 thanks hits in each of at least 2 languages. Internal preview only. |
| 24 | At least 2 scripts with at least 2% of measured tokens each |
| 25 | Reviewed 2–4-gram. At least 8 observed occurrences, 3 sessions, 2 coding days, at most 32 UTF-16 code units and 50% mid-sentence capitalization. Stopword, suppression and redaction checks apply. |
| 26 | Reviewed word. Same evidence as 25 plus G² ≥ 10.83 against the agents' text. |
| 27 | Reviewed opening words. Same evidence as 25 plus at least 50 prompts. |
| 28 | At least 1 prompt redaction |

## Fixture evidence

Regenerated by `production/content-analysis/generate-fixtures.mjs` from the seeded corpus in `src/analytics/content/demo-corpus.ts`. Every category total in a profile is distinct, and phrase candidates pass the Phase 2 quality rules. The full rendered copy per profile is in `fixtures-quality/lint-after.txt`.

Numbers in parentheses are catalog IDs. Open-vocabulary entries qualify for review.

| Fixture | Eligible insights and headline values |
| --- | --- |
| Night owl | Seeded corpus, 26 sessions, heavy-tailed. Eligible: 1–8, 10–16, 18, 20–22, 25–28. (1) "You're absolutely right" 200 of 262 agreement hits, (2) 72 agent / 19 user apologies, (3) 66 please / 17 thanks, (4) 153 one-word continue, (5) 52 swears, busiest at 23:00, (6) 63 why, (7) "Production ready" 74 / "Still failing" 33, (8) "check the…" 54, (10) 156 replies open with "You're absolutely right", (12) 14 reverts, (13) 11 caps prompts, (20) 6 in a row, (25) amber build, (27) please rebuild, (28) 1 PII redaction |
| Partial | 7 sessions. Eligible: 1, 3, 16, 18, 21, 25, 26. (1) "Good catch" 59 of 66 agreement hits, (3) 13 please / 8 thanks, (25) quiet branch |
| Polyglot | 14 sessions. Eligible: 1, 3, 4, 8–11, 16–18, 21, 24–27. (1) "Great question" 89 of 110 agreement hits, (3) 27 please / 9 thanks, (4) 27 continue, (9) 61 "Excellent", (17) 72 user emoji in 5 glyphs, (24) Latin, Cyrillic and Han, (25) rainbow parser, (27) rainbow parser |
| Specialist | 15 sessions. Eligible: 1, 4, 7, 8, 10, 12, 16, 18, 21, 25–27. (1) "You're absolutely right" 115 of 126 agreement hits, (4) 32 continue, (8) "make sure" 38, (10) 86 openers, (12) 17 undo, please 1, (25) dependency boundary |
| Starter | 19 prompts in 3 sessions. Eligible: 25, 26. (25) tiny preview, (26) tiny |

For capitalization and punctuation, use `display` or [LEXICON_DISPLAY](../../src/report/content/lexicons.ts). Swear displays derive only from the censored term. `headline` includes exact counts for `you're absolutely right`, `you are absolutely right`, `you're wrong`, `perfect`, `excellent`, `production ready` and `all tests pass` in their respective categories. An absent category has zero hits. `combos.goOnStreakTerm` is null for mixed longest streaks. Accessible emoji names are also available in [EMOJI_NAMES](../../src/report/content/emoji-names.ts).

Regenerate with `npm run build:cli` followed by `node production/content-analysis/generate-fixtures.mjs`.
