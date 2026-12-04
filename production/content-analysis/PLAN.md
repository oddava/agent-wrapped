# Content chapters: plan

Optional, local-only analysis of prompt and reply text, for extra Wrapped chapters. Metadata-only stays the default. Read with `INSIGHTS.md` (what we would show), `RESEARCH.md` (sources, licenses, measured tradeoffs) and `prototype/` (runnable, no installs).

## Decision summary

1. **Build it, in two layers.**
   - **Lexicon chapters** (Phase 1): counts of words and phrases from lists *we* wrote, plus numeric style stats. Every string on screen is ours, so share risk is near zero. This is where most of the fun is: "You're absolutely right" ×1,312, the apology ledger, please and thanks, the swear jar, "why" by hour.
   - **Open-vocabulary chapters** (Phase 2): the user's own top phrases. They stay local, gated and reviewed per phrase, and are never on a share card.
2. **Run it inside the existing Zone 1 worker, in the same streaming pass.** Adapters already `JSON.parse` the rows that hold the text. A content sink receives each text synchronously and keeps only bounded counters. No new process, no temp files, no text in `NormalizedDataset`, no text over IPC.
3. **Zero new runtime dependencies.** `Intl.Segmenter`, Unicode regex and Node built-ins cover it. The only vendored data are stopwords-iso (MIT) and, as a slur suppression list only, LDNOOBW (CC BY 4.0). No sentiment lexicons; all candidates fail on license or on our no-mental-state rule.
4. **Separate, explicit consent.** Metadata consent never implies content consent. Terminal mode uses a typed word, the browser a second seal, and automation a dedicated flag.
5. **Measured, not hoped.**
   - 0 of 37 planted secrets reached the aggregate, even after 240 repetitions each.
   - Held-out secret formats: 92.5% caught at the redaction layer.
   - Content pass: about 5.8 MB/s of log file on a loaded machine, +7 MB peak RSS.

## 1. Architecture

```
            Zone 1 worker (existing child process, empty execArgv)                      Zone 2 (server + browser)
 approved files ─► adapter.parse ─► ParseState ─► metadata events ─► analytics ─┐
                         │                                                       ├─► WrappedReport ─► validateWrappedReport ─► HTTP
                         └─ state.content(role, session, ts, key, text) ─► ContentAnalyzer (bounded) ─► buildContentChapter ─┘
                             (only if run-ingest.content === true)          text dropped on return        validated aggregate only
```

**Hook.** `AdapterParseContext` gains an optional `content?: ContentSink`. `ParseState` gets one method:
`content(role: 'user' | 'agent', session: string, tsMs: number, eventKey: string, text: string): void`.
It returns immediately when no sink is attached, so metadata mode is byte-for-byte unchanged. Each adapter calls it at the point where it already recognizes a human prompt (the same predicate as `state.prompt`) and an assistant text block. `RESEARCH.md` §10 has the per-harness field map and which fields still need fixture verification.

**Rules the sink enforces.** These belong in the sink, not in the adapters.
- **Window.** Count only `tsMs` inside the report year.
- **Dedupe.** Keep a `Set` of keyed-HMAC digests (16 bytes) of `harness + eventKey`, using the run's HMAC secret. The metadata path dedupes after parsing; content cannot wait, because it holds no text to dedupe later. This covers Codex's double `user_message`/`response_item`, Gemini JSON and JSONL twins, and Claude sidechains. Memory is about 40 bytes per prompt.
- **Authorship.** Subagent "prompts" are written by an agent. They never count as the user's words. Text from `isMeta`, compact summaries, replays, `thinking` or `reasoning` blocks, tool results and tool arguments is never passed in.
- **Pipeline per text.** PEM-block pre-pass → prose/code split → per-line secret, PII and identifier redaction → emoji and emoticons → NFKC and quote fold → clause split → tokens (ASCII fast path, else ICU) → lexicon phrase matcher and bounded sketches. The text is out of scope when `content()` returns.

**What leaves the worker.** `buildContentChapter()` turns the aggregate into an optional `report.content`:
- `content.lexicon` holds category totals, hour and month histograms, and top terms. Terms are validated as **members of the shipped lexicon**.
- `content.style` holds numbers only: prompt lengths, caps, lowercase, questions, exclamations, scripts, code share.
- `content.combos` holds rates joined with metadata (swearing by hour, thanks after long sessions).
- `content.safety` holds redaction counts by class, and is never shared or exported.
- `content.private` holds open-vocabulary candidates. It is Phase 2 only, `localOnly: true`, and review is required.

## 2. Allowlist vs open vocabulary

| | Lexicon output (Phase 1) | Open-vocabulary output (Phase 2) |
| --- | --- | --- |
| Strings shown | Ours (curated phrases, censored where marked) | The user's |
| Validator check | `term ∈ SHIPPED_LEXICON` (exact) | Length ≤ 32, `redact(term)` has zero hits, no digits or `_` or `.`, not in the slur suppression list, `localOnly === true` literal |
| Automatic gates | Per insight (see INSIGHTS.md) | Lower-bound count ≥ 8, ≥ 3 sessions, ≥ 2 local days, capitalized-in-mid-sentence share ≤ 50% (proper-noun filter), not all stopwords, does not end on a stopword |
| Human gate | None needed | Per-phrase review: each candidate starts hidden. The user reveals one, then keeps or hides it (terminal today: any key reveals, K keeps, H or Enter hides). Vetoes are remembered for the run only |
| Share card | Opt-in per stat, never default; swear stats additionally off | Type-excluded. `buildShareCardData` cannot reach `content.private` |
| `--export-json` / `--inspect-report` | Included when content consent was given | Stripped. `--include-private-phrases` adds only the phrases kept in an interactive TTY review and is refused without a TTY |

The prototype shows why the human gate is not optional. A lowercase project codename (`quokkadb`, planted in many sessions) **passes every automatic gate**. A capitalized codename (`Zephyrine`), a rare private phrase (`moonquill`) and a hyphenated name inside an unspaced path (`acme-billing`) were stopped automatically. The privacy review (review/PRIVACY-REVIEW.md, H3) showed that path segments containing spaces were not. Since the fix, a rooted path is redacted up to the next quote, newline or sentence end, and any word that touched a path separator or redaction marker anywhere in the run is vetoed from open vocabulary.

## 3. Review and veto UI (Phase 2)

- **Placement.** A "Your phrases" drawer opens before the content chapters play. It is never auto-advanced inside the film.
- **Hidden first.** Candidates appear as blurred chips with counts (`▒▒▒▒ ▒▒▒ · 31 sessions`). A tap reveals one; then **Keep** or **Hide**. "Hide all" is one tap. Shoulder-surfing protection: nothing is legible until the user acts.
- **Kept only.** Kept phrases feed insights 25 to 27. Hiding a phrase deletes it and every candidate that shares one of its non-stopword words from the review state at once. In the terminal the review runs inside the worker, so candidates never reach the parent process. The browser drawer is not built yet and its routes return 404. JavaScript strings cannot be zeroed, so a hidden string stays in heap memory until garbage collection.
- **Reset.** No persistence. A rerun starts fresh. (This is an owner decision: see Q5.)

## 4. Consent UX

- **Order.** Ask after the metadata consent, as its own step. It is never pre-checked and never bundled.
- **Browser.** A second seal titled "Also count what you typed (optional)". Its plain-language preview reads:
  - *Read:* the text of your prompts and your agents' replies.
  - *Never read:* tool outputs, file contents, command arguments, the agent's private reasoning.
  - *Comes out:* counts of words from our lists (please, thanks, why, swear words, agent catchphrases), prompt-length stats and emoji. Optionally, later, your top phrases, shown only to you after you review them.
  - *Stored:* nothing. 0 bytes of text written anywhere.
  - A **"Try it on sample text"** button runs the analyzer on the synthetic corpus, using demo mode's `content` fixture, before the user's own logs are touched.
- **Terminal.** `--content` plus typing `COUNT` (distinct from `RELEASE`). In automation, `--confirm` alone never enables content; it needs `--content --confirm-content`.
- **Revocation.** "Forget content chapters" in the film drops `report.content` from server memory and re-renders. Nothing persisted means nothing to delete on disk. The demo build gets a synthetic `content` block per profile.

## 5. Receipt additions

`receipt.content` (new, validated). It names the fields read, the fields never read, the categories derived, `rawBytesPersisted: 0` as a literal, the share of prose versus other characters, dropped-line counts by kind, wrapper blocks dropped, redaction counts by class (in prompts and in agent text), sketch capacities, evictions and error floors, the gate values, and the lexicon version and hash. The prototype emits all of these (`prototype/results/aggregate-demo.json` → `aggregate.receipt`).

## 6. Threat model

| Threat | Mitigation | Residual |
| --- | --- | --- |
| Raw text crosses IPC or HTTP | Sink lives in the worker. `report.content` validator: lexicon-membership check, and for `private` the redaction re-check. Invariant tests scan the IPC payload | Phase 2 candidates are user strings by design. They cross to loopback only after gates |
| Share-card leakage | `ShareCardData` gains only allowlisted lexicon stats. `content.private` and `content.safety` are type-excluded. Existing share lint plus content rules | User can screenshot the local film (below) |
| Shoulder-surfing or screen-recording during playback | Content chapters behind an interstitial with Skip. Swear terms censored by default. Open-vocabulary chips hidden until tapped. A "presentation mode" toggle hides private, multilingual and safety cards | A user who reveals then records owns that choice |
| Logs, crash output | No `console.*` in content modules (lint test). Worker errors are already reduced to `^[A-Z0-9_]{3,64}$` codes. Regex and segmenter errors never echo input | — |
| Crash dumps, heap snapshots, swap | Worker spawned with empty `execArgv` (no `--inspect`, `--heapsnapshot-*`, `--report-*`). Process exits after the run | JS strings cannot be zeroed. Text sits in worker heap until GC or exit and may reach the OS pagefile. Say so in PRIVACY.md |
| Temp files | Content pass writes nothing. SQLite staging already copies OpenCode/Cursor DBs (which contain text) into a 0700 temp dir, which is existing behavior | Same as today |
| `--inspect-report`, `--export-json` | Include `content` only with consent. Strip `private` and `safety` unless `--include-private-phrases`. Add a banner line naming what is included | User-controlled file |
| Secrets the regexes miss | Identifier filter (any token with digits, `_`, `.` or camelCase is never counted), lower-bound gates, human review | Low-entropy private words: names, codenames, addresses. That is exactly why review exists |
| Adversarial prompt content (huge lines, regex bombs) | Existing 8 MiB line cap. The phone and WRAPPER regexes were super-linear (review L1) and were rewritten. A per-message time budget skips and counts a slow message, and a total budget drops `report.content` and ships the metadata report with a receipt note. Per-message text cap of 256 KiB for the content pass (rest skipped and counted) | Fuzz in CI (§9) |

## 7. Multilingual behaviour and honest failure modes

- **Works.** Segmentation in every script ICU knows: CJK and Thai via dictionaries, Korean by spaces. Lexicon categories ship for EN, DE, FR, ES, IT, PT, RU, ZH, JA, KO, TR and PL. Per-token script counts.
- **Degrades.**
  - Japanese tokens include particles (`が`, `てい`), so open vocabulary needs a JA stopword list from stopwords-iso.
  - Korean endings stay attached (`돼요`).
  - Swear and frustration lexicons are thinner outside English.
  - Mixed-language prompts count fine, but the lexicon only fires in the languages we wrote.
- **Fails, and says so.**
  - Sarcasm ("great, perfect" after a failure counts as praise).
  - Quoted text: a user pasting someone else's angry email inflates the swear jar. The code and log filter does not catch prose quotes.
  - Agent text quoted back by the user.
  - Names and codenames in lowercase.
  - Very short or sparse histories: gates hide the chapter, and the absent chapter is hidden rather than shown as 0.
  - Copy hedges with "typed", never "felt".

## 8. Schema and validator changes

```ts
// src/report/types.ts (sketch)
interface ContentChapter {
  lexiconVersion: string;                      // e.g. 'lex-2026.1'
  lexicon: Array<{ id: LexiconCategoryId; role: 'user' | 'agent'; total: number; messages: number;
                   byHour: number[]; byMonth: number[]; topTerms: Array<{ term: string; count: number }>; shareEligible: boolean }>;
  style: { prompts: number; words: number; oneWord: number; lengthBuckets: number[]; longestWords: number;
           longestMonth: number | null; lowercaseShare: number; questionShare: number; capsPrompts: number;
           agentExclaimReplies: number; codeShareEstimate: number; scripts: Partial<Record<ScriptId, number>> };
  emoji: { user: EmojiCount[]; agent: EmojiCount[] };   // glyphs validated against \p{Extended_Pictographic} sequences only
  combos: { swearPeakHour: number | null; whyPeakHour: number | null; pleasePer100ByMonth: Array<number | null>;
            thanksLastPromptLong: number | null; thanksLastPromptShort: number | null; apologies: { agent: number; user: number } };
  safety: { secret: number; pii: number; identifier: number };          // never shared, never exported by default
  private?: { localOnly: true; reviewRequired: true; phrases: OpenTerm[]; words: OpenTerm[]; openers: OpenTerm[] };
  receipt: ContentReceipt;
}
// WrappedReport.content?: ContentChapter   (absent unless consented; schemaVersion '1.1.0')
```

Validator rules:
- Strict key allowlists at every level.
- Every `topTerms[].term` must be a member of the shipped lexicon (or its censored form).
- Emoji strings must match the emoji sequence regex and nothing else.
- `private` strings get the open-vocabulary checks (§2).
- Arrays have hard length caps.
- `rawBytesPersisted === 0` as a literal.

Copy lint additions:
- The content mental-state list.
- "We didn't look" banned when `report.content` exists.
- A fix to the existing `population-claim` regex: `\btop\s+\d+%\b` never matches "top 5% of…", because `%\b` needs a word character after the `%`. Verified. It is a bug in today's lint.

## 9. Test plan

- **Privacy invariants**, extending `test/ingest.test.ts` sentinels:
  - With content off, no adapter calls the sink, and the report has no `content` key.
  - With content on, a sentinel prompt string and every planted secret are absent from: the IPC result message, `JSON.stringify(report)`, the HTTP `/api/report` body, `--export-json` output with default flags, and the share card SVG, PNG alt text and caption.
  - The staging dir is empty after the run.
  - No file is created by the content pass (watch the temp dir).
- **Redaction corpus**, ported from `prototype/redaction-test.ts`:
  - Positives, held-out formats, negatives and known limits, with thresholds as regression floors (positives 100%, held-out ≥ 90%, negatives ≤ 1 false positive per 40).
  - The end-to-end leak test, which must stay at 0.
- **Lexicon tests.** Every phrase tokenizes to ≥ 1 token. Every censored form round-trips. No phrase appears in two categories with the same role unless listed.
- **Fuzzing** (node:test plus a seeded generator, no deps):
  - Random Unicode including bidi controls, ZWJ storms, combining-mark floods, 1 MB lines and unbalanced fences.
  - Properties: no throw, linear-time bound (timeout per input), and the aggregate passes the validator.
- **Golden fixtures.** Each demo profile gets a synthetic text corpus, and its `content` block is snapshot-tested.
- **Copy.** `prototype/lint-lines.ts` becomes a test over the copy bank.

## 10. Rollout

| Phase | Ships | Flag | Default |
| --- | --- | --- | --- |
| 0 (done) | This research, prototype, catalog | — | — |
| 1 | Lexicon chapters (insights 1 to 24, 28), consent step, receipt, validators, demo `content` fixtures | `--content` / browser seal | Off |
| 1b | Share card: opt-in lexicon stats (never swear by default) | Same | Off per stat |
| 2 | Open vocabulary (25 to 27), review drawer, `--include-private-phrases` for exports | `--content` plus review | Off |
| 3 | More languages (stopwords-iso per script, lexicon expansion), optional franc language names, per-model catchphrase attribution | — | — |

## 11. Effort estimate

Assumes one engineer who knows the codebase. Test work is included in each line.

| Work item | Days |
| --- | --- |
| Sink plumbing, per-adapter `content()` calls with fixture verification of the Assumed fields (8 harnesses) | 3 to 4 |
| Analyzer hardening (port prototype, per-message cap, dedupe set, metadata joins) | 2 to 3 |
| Schema, validators, receipt, share projection, export flags | 2 |
| Consent UX (browser seal, terminal, flags) and demo fixtures | 2 |
| Content chapters in the film (5 to 7 scenes on the existing scene system) and copy bank entries | 4 to 6 |
| Privacy invariant tests, redaction corpus, fuzzing | 2 to 3 |
| **Phase 1 total** | **15 to 20** |
| Phase 2: open vocabulary, review drawer, export gating, extra tests | 5 to 7 |
| Phase 3: languages and attribution | 4 to 6 |

## 12. Risks

1. **Trust erosion.** "Privacy-first tool now reads your prompts" is a headline risk. Mitigations: off by default, a separate seal, the sample-text preview, the receipt, and lexicon-first output. Consider shipping Phase 1 only and judging the reaction before Phase 2.
2. **PRIVACY.md wording.** It says the tool "never reads … prompt text". It must change before content ships. In metadata mode the bytes already pass through `JSON.parse` today (RESEARCH.md §10), so a careful reader could already object; "never extracts, stores or transmits" is accurate today.
3. **Format drift.** Field names marked Assumed in RESEARCH.md §10 must be verified with synthetic fixtures modelled on public docs. A wrong field yields silence (chapter hidden), not a leak.
4. **Tone.** Swear and "why" chapters can read as mockery. VOICE rules and the extra lint mitigate this, and swear is off for sharing.
5. **Performance on huge histories.** Measured about 5.8 MB/s of file on a loaded machine. The content pass costs scale with text fields, not tool output, so it is acceptable. Add a progress label "Counting words…".

## 13. Open questions for the owner

| # | Decision | Recommendation |
| --- | --- | --- |
| Q1 | Ship content at all, or keep the product metadata-only? | Ship Phase 1 behind its own consent. Most of the fun is in lexicon counts |
| Q2 | Include agent reply text, or only the user's prompts? | Include it. Catchphrases and apologies are the best chapters, and agent prose is lower risk than user prose |
| Q3 | Open vocabulary (Phase 2) at all? It crosses raw user strings to the loopback browser | Defer until Phase 1 lands. If yes, keep the review drawer mandatory |
| Q4 | May lexicon stats appear on share cards (opt-in), including a censored swear count? | Yes for opt-in. Swear stats require a second toggle |
| Q5 | Remember per-phrase vetoes across runs? That needs persisting the vetoed strings, or their HMACs with a stored key | No. Fresh each run, keeping "0 bytes persisted" literal |
| Q6 | Retire "We didn't look" when content is on, replacing it with "We only counted"? | Yes |
| Q7 | Vendor LDNOOBW (CC BY 4.0) as a slur suppression list, with attribution in THIRD_PARTY_LICENSES.md? | Yes. The alternative is hand-maintaining slurs in eight languages |
| Q8 | Which languages get Phase 1 lexicons beyond English? | The 12 in the prototype, reviewed by native speakers before ship |
| Q9 | Fix the `population-claim` lint regex now (affects existing copy)? | Yes, as a separate small PR |

## 14. Prototype results (Node 24.15.0, Windows, shared machine at 69 to 100% CPU load from other agents)

| Measure | Result |
| --- | --- |
| Corpus | 202 MB synthetic Claude-Code-shaped JSONL, 644,448 rows, 114 M text chars |
| JSON parse only | 6.1 s, **33.2 MB/s**, peak heap 127 MB, max RSS 276 MB |
| Parse plus content pass | 40.6 s, **5.0 MB/s**, peak heap 114 MB, max RSS 283 MB |
| Content pass alone | **5.8 MB/s of file, 3.3 MB/s of text**; **+7 MB RSS** over parse-only |
| Bounded memory | Phrase sketch evicted 131,072 entries and stayed at ≤ 16,384. Word sketch stayed under its bound on this corpus |
| Hotspot fixes found | `\p{RGI_Emoji}/v` is 25× slower than an Extended_Pictographic sequence regex. ICU segmentation is skipped for ASCII lines. Together these took the in-memory pass from 0.84 to 2.6 to 3.4 MB/s of text |
| Redaction, own formats | 864/864 caught (circular, a regression floor) |
| Redaction, held-out formats | 296/320 = **92.5%** |
| False positives | 1 of 40 benign sentences (dropped as code) |
| Known limits | 7/7 missed (names, codenames, addresses, passphrases): handled by gates and review |
| End-to-end leak | **0** of 37 secrets × 240 repetitions reached the aggregate |
| Demo aggregate invariants | Pass: no secret or PII rule fires on output, no unauthored string outside `openVocabulary`, three planted private phrases stopped, `quokkadb` reported as passing gates |
| Copy lint | 62 example lines, 0 violations |
