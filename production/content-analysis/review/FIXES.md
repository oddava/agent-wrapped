# Content mode: privacy fixes

This answers every finding in [PRIVACY-REVIEW.md](PRIVACY-REVIEW.md), as decided in [FIX-BRIEF.md](FIX-BRIEF.md). Every input was synthetic. No real agent logs were read. No runtime dependencies were added, and nothing was committed.

**Status.** Every `exp*.mjs` reproduction now shows no leak and no slow scan. `npm run typecheck` passes. `npm test` passes 79 of 79 tests. The redaction floors hold: 864/864 known, 296/320 held-out, 1/40 false positives, 0/37 end-to-end leaks. Metadata reports are byte-identical to the perf goldens. Phase 2 stays blocked from export until a fresh reviewer re-runs the experiments against this code, as the brief requires.

## Who did what

Two agents worked on this pass. The source tree is untracked in git, so the split comes from file timestamps, a diff of compiled builds and the saved run outputs.

- **First agent (GPT 6.2 Sol, 15:33–15:47 local, stopped by a usage limit).**
  - Took the baseline runs (`runs/before-*.txt`, which match the reviewer's `results.txt`).
  - Made most of the fixes: H1 to H3, M1, M2, L1, L4, most of L2 and L3, and the first doc rewrite.
  - Wrote most of the new tests.
  - Ran the experiments once. exp1c, exp2 and exp5 crashed against the new API shapes, and exp1 still leaked the quoted passphrase.
- **Takeover agent (Claude Opus 5.5).**
  - Checked the first agent's work against the brief and fixed the gaps listed below.
  - Added the regression probes the brief asks for.
  - Adapted the three crashing scripts, re-ran every experiment on the final code and checked the metadata hashes.
  - Wrote this file.

Gaps the takeover agent found and fixed:

1. **Emoji regression from H2.** Deleting every ZWJ and VS16 split 👨‍💻 into 👨 and 💻, and stopped ❤️, ✔️ and subdivision flags from counting. Complete RGI emoji sequences are now kept intact. Every other format character is still deleted. See "Deviations".
2. **exp1 still leaked a quoted passphrase.** `the wifi password is "correct horse battery staple"` reached the phrase candidates. Redact's cheap pre-filter skipped any line without punctuation or a digit, so the assignment rule's `is` form never ran. The fix adds a keyword trigger to the pre-filter, takes a quoted value whole, and adds `passphrase` as a keyword.
3. **L3 over-hiding.** Hiding "the vault" also hid every candidate that contained "the". Stopwords no longer spread a hide.
4. **L2: interrupt markers inside mixed messages.** A marker was dropped only when it was the whole message. It is now removed line by line.
5. **H1: the review was untested.** The terminal review now takes its input and output streams as parameters, and fake-TTY tests drive it.
6. **H2: corpus coverage.** The brief asks for the zero-width probes in the corpus. They covered 3 secrets; they now cover all 37 planted secrets with 11 format characters.
7. **Docs.** The list of what redaction still misses now names the review's classes. API.md and SCHEMA-READY.md describe shipped behaviour, and PLAN.md's three false claims are corrected.

## Findings

All line numbers refer to the final code.

### H1 · `--include-private-phrases` exported unreviewed candidates

**Change**
- The flag now starts an interactive review: [terminal.ts:105](../../../src/cli/terminal.ts).
  - It prints the candidate count, then shows one candidate at a time, hidden until a key press.
  - K keeps the phrase. H, Enter or any other key hides it, so hide is the default.
  - Ctrl-C or Ctrl-D cancels the review.
- The review runs inside the worker: [worker.ts:86](../../../src/ingest/worker.ts).
  - The worker's stdin and stderr are inherited only for this run: [main.ts:176](../../../src/cli/main.ts).
  - Unreviewed candidates never cross IPC. The worker deletes `content.private` before every result message: [worker.ts:88](../../../src/ingest/worker.ts).
  - The parent rejects any result that still carries `private`, or a reviewed list it did not ask for, with `UNEXPECTED_PHRASE_CANDIDATES`: [main.ts:247](../../../src/cli/main.ts).
  - The 180 s hard timeout is cleared once the review starts: [main.ts:241](../../../src/cli/main.ts).
- Without a TTY the flag is refused before any scan, with exit 1 and nothing on stdout: [main.ts:341](../../../src/cli/main.ts).
- In the browser, the keep and hide API exists but returns 404 until `src/web` ships the drawer (see M3). `/api/report` only ever includes kept phrases (`review.withKept`).
- "Vetted" is gone from the help text ([args.ts:51](../../../src/cli/args.ts)), both privacy docs, PLAN.md and the prototype.

**Evidence (exp2)**
- Before: the export included `bnmrtyui for staging`, `quokka billing`, `billing src` and others, with only a one-line stderr notice.
- After:
  - The non-TTY run fails with status 1, 0 stdout bytes and the error `--include-private-phrases requires an interactive terminal review.`
  - The default export leaks nothing.
  - The candidates a TTY review would offer are `as deploy | login as deploy | the failing | fix the failing`, with no leak.

**Tests**
- [content-privacy-review.test.ts:47](../../../test/content-privacy-review.test.ts), using fake TTY streams, checks that:
  - the count prints first;
  - the hidden prompts never contain a term;
  - K keeps, Enter hides, and a hide removes component words;
  - only kept phrases are exported;
  - raw mode is restored afterwards.
- [content-privacy-review.test.ts:73](../../../test/content-privacy-review.test.ts) checks that a non-TTY is refused and that H without a reveal hides the candidate.
- [content-ingest.test.ts:154](../../../test/content-ingest.test.ts) runs the real CLI and checks the non-TTY refusal and that nothing reaches stdout.

### H2 · Format characters split secrets past redaction

**Change**
- [redact.ts:16](../../../src/report/content/redact.ts) `normalizeContentText` runs NFKC, then deletes every `\p{Cf}` character and every variation selector, except inside a complete RGI emoji sequence.
- It runs at the start of `redactBlocks` ([redact.ts:130](../../../src/report/content/redact.ts)) and of `redact` ([redact.ts:104](../../../src/report/content/redact.ts)), so every rule and every later classification sees normalized text.
- The Claude and Gemini adapter checks normalize the same way.

**Evidence (exp1)**

| Probe | Before | After |
| --- | --- | --- |
| `zwspKey` | `high-entropy` caught the first 20 characters only. `mrtplxcd`, `fgjwqkzv`, `bnmrtyui` and `opasdfgh for staging` reached the candidates | `anthropic-key` catches the whole key |
| `zwjToken` | No hit at all. `plmoknijbu`, `hvygctfxrd` and `zeswaq expires` reached the candidates | `github-token` catches the whole token |
| `shyEmail` | `ping jane` reached the candidates | `email` catches the whole address |

After the fix, the planted fragments are absent from both the private output and the in-memory sketch.

**Tests**
- [content-redaction.test.ts:150](../../../test/content-redaction.test.ts) inserts one of ZWSP, ZWNJ, ZWJ, WJ, SHY, BOM, RLO, LRI, TAG-a, VS16 or VS1 every 4 characters into each of the 37 planted secrets.
  - Each split secret is run through all 8 contexts.
  - The format splits miss 66 of 3,256 cases. That is exactly the clean corpus's misses (held-out formats) times the 11 format characters, so a split never does worse than the unsplit secret.
  - Twelve sessions of the split secrets produce 0 leaks in the aggregate, with the private terms also checked in lowercase.
- [content-redaction.test.ts:108](../../../test/content-redaction.test.ts) is the first agent's probe test.
- [content-redaction.test.ts:178](../../../test/content-redaction.test.ts) checks that complete RGI emoji keep their joiners, while a stray ZWJ, VS or tag is deleted.

### H3 · Paths with spaces leaked user, employer and project names

**Change**
- Rule `rooted-path` ([redact.ts:54](../../../src/report/content/redact.ts)) runs before every other rule. It covers drive paths, UNC paths, `~/`, `./` and `../`, `/`-rooted paths, `file://` URLs, and `OneDrive - …` or `SharePoint - …` folder names, spaces included. It stops at the next quote, newline, `!`, `?` or sentence-ending `.`.
  - It is linear: one character-class loop with a single-character lookahead.
  - Over-redacting the rest of a sentence is the accepted failure.
- Neighbour veto ([analyzer.ts:192](../../../src/analytics/content/analyzer.ts)):
  - Words that touch a path separator or the redaction marker MARK (U+E000), before or after redaction, are added to a per-run HMAC-SHA256 set with a fresh random key.
  - `passes` rejects any candidate that contains one of those words: [analyzer.ts:480](../../../src/analytics/content/analyzer.ts).
  - The set is bounded at 32,768 entries ([analyzer.ts:40](../../../src/analytics/content/analyzer.ts)). Past the bound, or without HMAC (the browser demo), every candidate is dropped.

**Evidence**

| Experiment | Before | After |
| --- | --- | --- |
| exp1 | `quokka billing`, `billing src`, `quokka billing src`, `zephyr ledger` | none |
| exp1b | `quokka` (POSIX path with spaces); `zephyr` and `com apple` (iCloud path) | `(none)` |
| exp1c (OneDrive) | `quokka src`, `quokka test app`, `acme`, `quokka` | `none`. The paths redact to `▮` and `the test in ▮` |
| exp6 | n/a | The path-derived candidates line is gone; see "Not fixed" for the validator |

**Tests**
- [content-redaction.test.ts:208](../../../test/content-redaction.test.ts) covers all of the reviewer's path probes, plus a UNC path with a spaced folder, a `file://` URL and a bare OneDrive mention.
- [content-redaction.test.ts:108](../../../test/content-redaction.test.ts) covers paths with spaces.
- [content.test.ts:219](../../../test/content.test.ts) checks that a path neighbour vetoes candidates from earlier messages.
- [content-privacy-review.test.ts:113](../../../test/content-privacy-review.test.ts) checks that a word next to a redaction marker is vetoed.

### M1 · Letters-only secrets were never redacted

**Change**
- New rules in redact.ts:
  - `letters-secret` ([redact.ts:90](../../../src/report/content/redact.ts)): a letters-only run of 16 or more characters with a lower-to-upper case change or Shannon entropy of at least 3.4.
  - `sensitive-value` ([redact.ts:68](../../../src/report/content/redact.ts)): the value of any `sig=`, `token=`, `key=`, `secret=`, `password=` or `auth=`, quoted or bare.
- The `assignment` rule ([redact.ts:69](../../../src/report/content/redact.ts)) now takes a quoted value whole and adds `passphrase` as a keyword.
- A keyword pre-filter ([redact.ts:101](../../../src/report/content/redact.ts)) lets that rule run on lines with no punctuation.
- Open-vocabulary words longer than 20 characters are dropped in the analyzer ([analyzer.ts:335](../../../src/analytics/content/analyzer.ts)) and in `validOpenTerm` ([policy.ts:62](../../../src/report/content/policy.ts)).

**Evidence**

| Experiment | Before | After |
| --- | --- | --- |
| exp1b | Words `qwhzkvbnmrtplxcdfgjwqkzv` and `qwhzkvbnmrtplxcdfgjwqkzvbnmrtyui`; phrase `sig zxqvbnmlkjhgfdsapoiu` | All three redacted to `▮` |
| exp1, `quoted` | No hit. `correct horse battery staple` reached the candidates after the other leaks were fixed | `the wifi ▮ remember it` |
| exp6 | The 32-letter random token was ACCEPTED by the validator | Rejected |

**Tests**
- [content-redaction.test.ts:190](../../../test/content-redaction.test.ts):
  - the reviewer's 24- and 32-letter probes, `sig=`, `token=`, a quoted `key =` value and two quoted passphrases;
  - five common words of 14 or 15 letters must not be redacted;
  - a diagnostic over 16 long English words (5 of 16 are over-redacted; see "Not fixed").

### M2 · Text the user did not type was counted as the user's

**Change**

| Case | Change |
| --- | --- |
| Aider | A `#### ` line counts as the user only after the session header, a `>` line or another `#### ` line ([aider.ts:52](../../../src/ingest/adapters/aider.ts)) |
| Codex legacy | `WRAPPER` is case-insensitive, has the allowlist `instructions`, `task`, `context`, `selection`, `image` and `file`, and no longer has the redundant `\s*` ([classify.ts:16](../../../src/analytics/content/classify.ts)) |
| Claude Code | User rows starting with `<bash-…>`, `<local-command-stdout>` or `<command-name>` are dropped ([claude-code.ts:58](../../../src/ingest/adapters/claude-code.ts)). A wrapper closed early or left unbalanced drops the whole message ([classify.ts:57](../../../src/analytics/content/classify.ts)) |
| OpenCode (unreproduced risk) | User text without its session row is excluded ([opencode.ts:165](../../../src/ingest/adapters/opencode.ts)) |
| Cursor (unreproduced risk) | User text without its composer metadata is excluded ([cursor-ide.ts:118](../../../src/ingest/adapters/cursor-ide.ts)) |
| Gemini (unreproduced risk) | A message containing "Content from referenced files" is dropped whole ([gemini-cli.ts:39](../../../src/ingest/adapters/gemini-cli.ts)) |

**Evidence (exp3)**

| Case | Before | After |
| --- | --- | --- |
| Aider | user records 3, `why` 2 | user records 1, `why` 0 |
| Codex `<INSTRUCTIONS>` | `why` 1, `please` 2 | 0 and 0, wrappers 2 |
| Claude early-closed `</bash-stdout>` | `why` 3, `please` 2 | user records 0 |

**Tests**
- [content-ingest.test.ts:51](../../../test/content-ingest.test.ts) holds synthetic fixtures for every case above:
  - Aider H4 headings inside a reply;
  - Codex `<INSTRUCTIONS>…</instructions>` in mixed case;
  - Claude `<bash-stdout>` closed early;
  - an OpenCode message whose session row is missing;
  - a Cursor bubble whose composer is missing;
  - a Gemini "Content from referenced files" expansion.
- In every case the excluded text must contribute nothing.

### M3 · The docs described controls that do not exist

**Change**
- Browser content routes, and `/api/scan` with `deferForContentConsent`, return 404 behind `BROWSER_CONTENT_UI = false` ([server.ts:56](../../../src/cli/server.ts), [server.ts:345](../../../src/cli/server.ts), [server.ts:401](../../../src/cli/server.ts)). `src/web` was not edited.
- [PRIVACY.md](../../../PRIVACY.md) and [PRIVACY_MODEL.md](../../../docs/PRIVACY_MODEL.md):
  - say content mode is terminal-only and describe the TTY review;
  - list what redaction does and what it still misses, including the review's classes;
  - narrow the exclusion claim to recognized markers and available lineage;
  - keep the session-token threat-model note (PRIVACY.md §3, PRIVACY_MODEL.md §1.5).
- [PLAN.md](../PLAN.md) corrects the three false claims (paths stopped automatically, linear-shaped regexes, "removed from server memory") and the human-gate and export rows.
- [API.md](../API.md) is marked disabled, and its hide semantics are corrected.
- [SCHEMA-READY.md](../SCHEMA-READY.md) documents `timeBudgetMessagesSkipped` and `contentNote`.

**Evidence (exp5)**
- Before: the server walked consent to the ready state and listed 38 candidates.
- After:
  - `deferForContentConsent` returns 404 `NOT_FOUND`, and so do `/api/content/consent` and `/api/content/phrases`.
  - The authentication probes against `/api/report` still return 403, 403, 401 and 403.

**Tests**
- [security-http.test.ts:469](../../../test/security-http.test.ts) checks that all four content routes and the deferred scan return 404.
- [content-ingest.test.ts:154](../../../test/content-ingest.test.ts) checks the same through a real worker.

### L1 · Super-linear regexes, and a content failure that failed the metadata report

**Change**
- `phone` requires a separator between groups and ends on `(?!\d)` ([redact.ts:77](../../../src/report/content/redact.ts)). `WRAPPER` lost its redundant `\s*` (M2).
- Per-message budget ([analyzer.ts:174](../../../src/analytics/content/analyzer.ts)):
  - 100 ms per message and 4,096 tokens per message.
  - A message over budget is skipped with nothing committed and counted as `receipt.timeBudgetMessagesSkipped` ([analyzer.ts:619](../../../src/analytics/content/analyzer.ts)).
  - Its phrase candidates are suppressed, because a skipped message could have held path neighbours.
- Total budget: 120 s of analysis, or any thrown error, makes `finish()` throw `CONTENT_ANALYSIS_UNAVAILABLE` ([analyzer.ts:491](../../../src/analytics/content/analyzer.ts)). The sink disables the analyzer on any throw ([content-sink.ts:22](../../../src/ingest/content-sink.ts)).
- Fallback: the worker builds the metadata report without content and sets `receipt.contentNote` ([worker.ts:81](../../../src/ingest/worker.ts)). If the content-mode worker fails, for example with `SCAN_TIMEOUT`, `runIngestWorker` reruns in metadata mode ([main.ts:132](../../../src/cli/main.ts)).
- The validator accepts `contentNote` only without `content` ([validators.ts:323](../../../src/report/validators.ts)). The terminal prints "Word counting unavailable. Metadata readout completed." ([terminal.ts:203](../../../src/cli/terminal.ts)).

**Evidence**

| Payload | Before | After |
| --- | --- | --- |
| exp4, WRAPPER bomb in `splitProse` | 228 ms | 2 ms |
| exp4, WRAPPER bomb, 256 KiB agent message | 221 ms | 6 ms |
| exp4b, `digits30+a` per 256 KiB message | 1,228 ms (147 messages to reach 180 s) | 104 ms (about 1,723) |
| exp4b, `digits58+a` per 256 KiB message | 733 ms | 86 ms |

The 104 ms message is now caught by the 100 ms message budget, and the total budget stops content long before the 180 s worker limit.

**Tests**
- [content.test.ts:181](../../../test/content.test.ts): the fuzz test includes both payloads and bounds each case under 1 s.
- [content.test.ts:206](../../../test/content.test.ts): a skipped message commits nothing, and an expired total budget throws.
- [content-ingest.test.ts:287](../../../test/content-ingest.test.ts): a real worker whose analyzer throws still returns the metadata report with `contentNote`.

### L2 · Harness interrupt markers counted as the user

**Change**
- Lines that consist of `[Request interrupted by user]` or `[Request interrupted by user for tool use]` are removed from user text before any counting, even when other prose shares the message ([analyzer.ts:39](../../../src/analytics/content/analyzer.ts), [analyzer.ts:218](../../../src/analytics/content/analyzer.ts)).
- A Codex `<turn_aborted>` user block is a harness tag that WRAPPER drops. Codex `turn_aborted` events and Pi aborted stops are metadata only.
- A user record whose prose is empty after wrapper removal no longer counts toward `style.prompts` or the length buckets.

**Evidence**
- exp6: harness-interrupt phrase candidates went from `request interrupted | by user | for tool | …` to `none`.
- exp3, Claude interrupt rows: user records went from 4 to 1, and wrappers from 3 to 0.

**Tests**
- [content-privacy-review.test.ts:99](../../../test/content-privacy-review.test.ts): both markers, a marker after real prose, and `<turn_aborted>`. Only the real prompt counts.
- [content-ingest.test.ts:51](../../../test/content-ingest.test.ts): a Claude interrupt row.

### L3 · Veto scope and parent memory

**Change**
- `PhraseReview.hide` ([phrase-review.ts:53](../../../src/cli/phrase-review.ts)) deletes the hidden candidate. It also deletes every candidate that shares one of its words, skipping stopwords, so the parts of a phrase are hidden too.
- Hidden values are deleted at once; no veto list is kept.
- `take()` deletes `content.private` from the report object it receives ([phrase-review.ts:20](../../../src/cli/phrase-review.ts)).
- The terminal review runs in the worker, so candidates never exist in the parent process.

**Evidence (exp5)**
- Before: after hiding `still failing`, `words:failing (kept)` remained in `/api/report`.
- After, run in-process because the routes now return 404 and it is the same `PhraseReview` class the server uses:
  - "component words of the vetoed phrase still kept: none";
  - a replayed keep returns false, and a replayed reveal returns null;
  - `private` is no longer on the report after `take()`.

**Tests**
- [content-privacy-review.test.ts:82](../../../test/content-privacy-review.test.ts).
- [content-privacy-review.test.ts:47](../../../test/content-privacy-review.test.ts): a stopword does not spread a hide.
- [security-http.test.ts:491](../../../test/security-http.test.ts).

### L4 · `rawBytesPersisted` was an untested literal

**Change**
- The schema keeps the literal `0` ([analyzer.ts:616](../../../src/analytics/content/analyzer.ts)).
- A test hooks every `fs` write API during a full synthetic content ingest and asserts that none is called.
- The receipt line now reads "Content-pass raw bytes persisted (declared and tested)" ([terminal.ts:202](../../../src/cli/terminal.ts)). The docs scope the field to the content pass and say that explicit exports write kept phrases.

**Evidence (exp2)**
- Before: `rawBytesPersisted: 0` sat inside an export containing unreviewed phrases.
- After: no such export can be written without a TTY review.

**Test**
- [content-ingest.test.ts:262](../../../test/content-ingest.test.ts) hooks `write`, `writeSync`, `writev`, `writevSync`, `writeFile`, `writeFileSync`, `appendFile`, `appendFileSync`, `copyFile`, `copyFileSync`, `createWriteStream` and the `fs.promises` equivalents.

## Constraints

**Metadata mode is byte-identical.** `bench.mjs measure <build>/src <corpus> off` on regenerated corpora gives the same report hashes as the perf pass's baseline and candidate:

| Corpus | Report hash |
| --- | --- |
| 32 MiB | `a59fc5815bc50d555ee29842784837f5756b5fbe1b372003a5028af204622634` |
| 320 MiB | `5b386f46330ef0d838a6d7ce7d5f019338ff7050a92ddad61b5b4415063484a4` |

exp2 also shows that content on and off differ only in `generatedAtIso` and the "We only counted" copy.

**Redaction floors**

| Measure | Result | Floor |
| --- | --- | --- |
| Known secrets caught | 864/864 | 864/864 |
| Held-out secrets caught | 296/320 | at least 296/320 |
| False positives | 1/40 | at most 1/40 |
| End-to-end leaks | 0/37 secrets after 240 repetitions each | 0 |
| Format-split secrets leaked to the aggregate | 0/37 | (new) |

**Content-pass failures never fail the metadata report.** See L1.

**Timing caveat.** Every timing in this file was taken while the host was under heavy load from other agents, so only relative comparisons within one run mean anything: crafted payload against baseline prose in the same process, or the pre-fix build against the final build back to back. No timing is a target or a guarantee.

**Throughput.** Content mode on the 32 MiB corpus, alternating builds under load:

| Build | CPU per run |
| --- | --- |
| Pre-fix | 12.8 s and 13.2 s |
| Final | 12.9 s and 13.5 s |

Parity is within noise. An earlier draft of the keyword pre-filter matched substrings such as "keyboard" and "author" and cost about 20%; requiring whole words removed that cost.

**`check.mjs`.** `perf/check.mjs <pre-fix build> <final build>` passes chunk framing, byte progress, digest membership and civil times. It fails only at its last assertion ([check.mjs:82](../perf/check.mjs)), which requires identical content-analyzer output before and after. These fixes change content output on purpose.

## Deviations from the brief

- **H2 keeps format characters only inside complete RGI emoji sequences.** The brief says to delete every `\p{Cf}` and variation selector. Doing that literally broke emoji counting: ❤️, ✔️ and 👨‍💻 stopped matching the glyph map (checked against the pre-fix build).
  - RGI sequences are a fixed Unicode list, and a pictograph is already a token boundary, so no secret can hide inside one.
  - Any ZWJ, VS or tag outside a complete sequence is deleted, including one next to an emoji. Smuggled tag text disappears with it.
- **L3: stopwords do not spread a hide.** The brief says hiding a phrase hides its component words. Spreading through "the" or "to" would empty most of the list. Stopwords are never word candidates and are never the last word of a phrase, so this excludes no private word.

## Not fixed, and why

- **exp6 "private Windows-path project phrase" is still ACCEPTED by the validator.** `quokka billing` is a valid-looking phrase, and the validator cannot know where it came from. The fix is upstream: the analyzer no longer produces it (exp1, exp1b and exp1c).
- **The TTY review has not run on a real Windows console.** It was driven through fake TTY streams in the test, and through the real worker and CLI for the non-TTY refusal. Raw-mode keypresses in a forked child with an inherited console are expected to work, but no pseudo-terminal tool exists on this machine. A human should run it once:

  ```sh
  coauthored --input <synthetic dir> --confirm --content --confirm-content --include-private-phrases --inspect-report
  ```
- **Remaining redaction blind spots**, listed in both privacy docs:
  - names and codenames typed as ordinary words;
  - folder names without separators;
  - addresses;
  - short, low-entropy or dictionary-word secrets without a keyword (the corpus's `bananas forever`);
  - secrets split by visible characters;
  - look-alike letters from another script;
  - relative paths without a leading separator;
  - sync-folder layouts other than OneDrive and SharePoint.

  The human keep is the gate for these.
- **Over-redaction.** 5 of 16 long English words of 16 or more letters trip `letters-secret`: incomprehensible, straightforwardly, disproportionately, uncharacteristically and acknowledgements. Each costs only a count; the brief accepts over-redaction.
- **The message time budget depends on host load.** A pause over 100 ms on a heavily loaded host skips that message and suppresses phrase candidates for the run. This fails safe, but content output, and therefore content-mode golden hashes, can vary under extreme load.
- **Gemini messages with an `@file` expansion are dropped whole,** including the part the user typed. That is the "safe way" the brief chose.
- **Browser phrase review** is coded in the server and `PhraseReview`, but disabled until `src/web` has the drawer. When it is enabled, the routes need the same review re-run.

## What was run

```sh
# Takeover state check (inherited code)
npm run typecheck && npm test   # pass, 70/70

# Final
npm run typecheck && npm test   # pass, 79/79

npx tsc -p tsconfig.test.json --outDir production/content-analysis/review/build
node production/content-analysis/review/exp1-redaction.mjs
node production/content-analysis/review/exp1b-letters-paths.mjs
node production/content-analysis/review/exp1c-onedrive.mjs
node production/content-analysis/review/exp2-e2e-cli.mjs <scratch>
node production/content-analysis/review/exp3-authorship.mjs <scratch>
node production/content-analysis/review/exp4-redos.mjs
node production/content-analysis/review/exp4b-phone.mjs
node production/content-analysis/review/exp5-veto-api.mjs <scratch>
node production/content-analysis/review/exp6-validator-interrupt.mjs

node production/content-analysis/perf/bench.mjs generate <scratch>/32 32
node production/content-analysis/perf/bench.mjs generate <scratch>/320 320
node production/content-analysis/perf/bench.mjs measure production/content-analysis/review/build/src <scratch>/32 off   # a59fc581…
node production/content-analysis/perf/bench.mjs measure production/content-analysis/review/build/src <scratch>/320 off  # 5b386f46…
node production/content-analysis/perf/bench.mjs measure <pre-fix build> <scratch>/32 on     # alternated with the final build
node production/content-analysis/perf/check.mjs <pre-fix build> production/content-analysis/review/build/src
```

The baseline outputs are [runs/before-*.txt](runs/), taken by the first agent on the pre-fix build. They match the reviewer's [results.txt](results.txt). The final outputs are [runs/after-*.txt](runs/).

Three scripts were edited so they run against the new API shapes. Each edit is marked `FIXES.md` in the script:

- `exp1c` treats an absent `private` as empty.
- `exp2` records the non-TTY refusal instead of parsing empty stdout, and adds an in-process list of what a TTY review would offer.
- `exp5` records the 404s, keeps four authentication probes against `/api/report`, and exercises the hide semantics in-process through the same `PhraseReview` class.

The other six scripts are unchanged. `build/` was deleted afterwards, as the review's Reproducing section asks.
