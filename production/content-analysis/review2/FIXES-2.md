# Content mode: privacy fixes, round 2

This answers [RE-REVIEW.md](RE-REVIEW.md) as decided in [FIX-BRIEF-2.md](FIX-BRIEF-2.md): R1 to R9, I1, I2, and the partial closes of H3, M2 and M3. Every input was synthetic. No real agent logs were read. No runtime dependencies were added, and nothing was committed.

**Status**
- All 18 reproductions were re-run on the final code ([runs-after/](runs-after/)), one at a time; [runs-before/](runs-before/) has the same scripts on the reviewed snapshot. The review1 experiments show no leak and no slow scan.
- p2 is down from 36 leak lines to 4, all documented misses outside the brief; p4 from 6 authorship errors to 0; p5 from 3 review failures (held K kept 5 of 5, a hang on end of input, terms left in the scrollback) to 0.
- `npm run typecheck` passes. `npm test` (run once, at the end): see "What was run".
- Metadata-mode reports are byte-identical to the perf goldens. The redaction floors hold.
- What remains is the owner's manual terminal check: [MANUAL-CHECK.md](MANUAL-CHECK.md).

The code was byte-identical to [snapshot-hashes.txt](snapshot-hashes.txt) when this round started, verified by hash.

## Findings

All line numbers refer to the final code.

### R1 · The review gate (Medium)

**Change** ([terminal.ts:125](../../../src/cli/terminal.ts))
- **Screen.** The count prints first, on the main screen. The review then runs on the alternate screen buffer (`ESC[?1049h` / `ESC[?1049l`, [terminal.ts:200](../../../src/cli/terminal.ts)), so a revealed term never reaches the scrollback. A final `Kept N of M …` line on the main screen says how many candidates a hide removed through shared words, including ones already kept.
- **Keys.** Space or Enter reveals; any other key at a hidden prompt hides. On a revealed term, K keeps; H, Enter or any other key hides. Hide is the default.
- **Held keys never keep** ([terminal.ts:108](../../../src/cli/terminal.ts), `REVIEW_GUARD_MS = 300`), through three rules:
  1. Every prompt, hidden or revealed, ignores keys for 300 ms after it appears. Each ignored key restarts the window ([terminal.ts:154](../../../src/cli/terminal.ts)), so an auto-repeating key never gets through and never carries over to the next prompt.
  2. Keys pressed while no prompt is waiting are dropped.
  3. A key counts only if it arrived alone in its tick. A burst is dropped whole and restarts the guard ([terminal.ts:158](../../../src/cli/terminal.ts)): a paste, or repeats buffered while the worker was stalled.
- **Rule 3 came from a real failure.** On this loaded host, a K held after a reveal once kept a term: repeats buffered during a stall arrived together, and the first one landed after the window had expired.
- **Exit paths.** The terminal is restored (raw mode off, main screen) on every exit: done, Ctrl+C or Ctrl+D, end of input, input close ([terminal.ts:194](../../../src/cli/terminal.ts)), and an aborted signal.
  - The worker aborts the review on `disconnect` (parent death, IPC close) and on SIGTERM, SIGINT and SIGHUP ([worker.ts:42](../../../src/ingest/worker.ts), [worker.ts:47](../../../src/ingest/worker.ts)).
  - It then exits within 1 s even if a handle lingers.

**Evidence (p5).** The probe was adapted to the new prompts and to answer like a person; the edits are marked `FIXES-2.md` in [p5-review-tty.mjs](p5-review-tty.mjs).

| Case | Before | After |
| --- | --- | --- |
| Held K | `kept: 5 of 5` | `kept: 0 of 5` |
| K held after a reveal (new) | n/a | `kept: 0 of 5` |
| Held Enter (new) | n/a | nothing revealed while the key is held |
| Input ends mid-review | `{"hang":true} \| raw mode still on: true` | `SCAN_CANCELLED \| raw mode still on: false \| main screen restored: true` |
| Abort signal | `"The operation was aborted"` | `SCAN_CANCELLED`, main screen restored |
| Reveal then hide all | `hidden terms still printed in output: 5` | `terms written only on the alternate screen: true \| terms after leaving it: 0` |
| Arrow-up then K | `kept: ["cobalt boundary"]` | `kept: []` |
| Pasted `kkkkkkkkkk` | — | answers nothing, keeps nothing |
| Control: reveal, read, K | — | keeps exactly that term |

**Tests** ([content-privacy-review.test.ts](../../../test/content-privacy-review.test.ts))

| Line | What it checks |
| --- | --- |
| :70 | Count first; terms only on the alternate screen; K keeps; Enter hides; spread; the summary line |
| :101 | A held K, a K held after a reveal, a held Enter, and a pasted `k\nk\nk` all keep 0 |
| :137 | Ctrl+C, end of input, close and abort restore raw mode and the main screen |
| :158 | A piped `k\nk\nk` to the CLI is refused (exit 1, empty stdout) |
| :169 | An orphaned worker exits when its parent dies |

### R2 and H3 · The neighbour veto (Medium)

**Change.** The veto now learns every word of every identifier in the run.
- **Prose** ([analyzer.ts:295](../../../src/analytics/content/analyzer.ts)):
  - every letter-run inside any whitespace-free token holding `\`, `/`, `@` or the redaction marker, split on `-`, `_`, `.` and camelCase ([analyzer.ts:115](../../../src/analytics/content/analyzer.ts));
  - spaced folder names between two separators;
  - words touching a separator, `@` or marker, with an optional `,;:`;
  - words glued to an emoji or keycap.
- **Redacted matches.** `redact()` takes a listener and reports the text of every match ([redact.ts:133](../../../src/report/content/redact.ts)). The analyzer learns the words of paths, file names, hosts, emails and URLs from it. A rooted path is cut at its last separator plus one token, so the rest of the sentence is not vetoed.
- **Known folders.** Session and project folder names the metadata already knows: every new `cwd` ([shared.ts:252](../../../src/ingest/adapters/shared.ts)), and each source file's folder relative to the recorder root ([shared.ts:390](../../../src/ingest/adapters/shared.ts)).
- **Tool arguments** ([content.ts:41](../../../src/ingest/adapters/content.ts), [shared.ts:382](../../../src/ingest/adapters/shared.ts)), hooked per adapter:

  | Adapter | Hook |
  | --- | --- |
  | Claude | [claude-code.ts:106](../../../src/ingest/adapters/claude-code.ts) |
  | Codex | [codex-cli.ts:130](../../../src/ingest/adapters/codex-cli.ts) |
  | Gemini | [gemini-cli.ts:48](../../../src/ingest/adapters/gemini-cli.ts) |
  | OpenCode | [opencode.ts:70](../../../src/ingest/adapters/opencode.ts) |
  | Pi | [pi-agent.ts:69](../../../src/ingest/adapters/pi-agent.ts) |
  | Cursor | [cursor-ide.ts:48](../../../src/ingest/adapters/cursor-ide.ts) |
  | Cline and Roo | [cline-roo.ts:56](../../../src/ingest/adapters/cline-roo.ts) |
  | Aider `>` lines | [aider.ts:67](../../../src/ingest/adapters/aider.ts) |

  - Fields named like a path are taken whole, spaces included. Other strings are scanned for path, file, host and address shapes. Bodies (file contents, patches, prompts) are skipped. Each call is capped at 64 KiB.
  - Tool arguments are read only in content mode, only into the veto, and never counted.
- **Storage.** Words are kept only as the first 64 bits of a per-run HMAC-SHA256, in an open-addressing table that never evicts ([analyzer.ts:66](../../../src/analytics/content/analyzer.ts)). The bound is 1,048,576 words ([analyzer.ts:42](../../../src/analytics/content/analyzer.ts)), about 16 MiB at most; it was 32,768. If it fills, no phrase candidates are produced for the run (fail closed). Each word is hashed once per message; that transient set is cleared when the message ends.
- **Receipt honesty.** The content receipt now lists `vetoOnlyFields` ([policy.ts:24](../../../src/report/content/policy.ts)), and the consent prompt prints a "Read only to hide phrases, never counted" line.

**Evidence**

| Probe | Before | After |
| --- | --- | --- |
| p3: hyphen, underscore, dot, spaced, `C:\Clients\Quokka Freight Ltd\`, relative `..\`, the `John Q. Public` path, git remote | 8 cases `NOT VETOED` | all `vetoed` |
| p3: an agent reply listing 33,000 path words | user candidates 11 → 0 | 11 → 11 |
| p3c: bare file name, hostname, email local part | `NOT VETOED` | `vetoed` |
| p3: email, comma, word | — | `vetoed` |

**Tests**
- [content-privacy-review.test.ts:230](../../../test/content-privacy-review.test.ts): 14 identifier shapes, each with a control showing the word is a candidate first. Also `learnIdentifiers` in 'path' and 'text' mode.
- [content-ingest.test.ts:317](../../../test/content-ingest.test.ts): through the real pipeline, a Claude `cwd` and a `tool_use` `file_path` veto "zephyr", "quokka" and "invoice". The control run without them keeps both.

### R3 · Invisible characters outside `\p{Cf}` (Low)

**Change**
- `FORMAT` is now `[\p{Cf}\p{Default_Ignorable_Code_Point}\u2800]` ([redact.ts:15](../../../src/report/content/redact.ts)), still sparing complete RGI emoji sequences.
- That covers U+034F, the Hangul fillers, U+17B4/5 and the Mongolian selectors. U+2800 BRAILLE PATTERN BLANK is added explicitly: it renders blank but is not default-ignorable.

**Evidence (p2 A).** Before: the CGJ, all four Hangul fillers, KHMER_VOWEL_INHERENT_AQ and BRAILLE_BLANK splits leaked (8 lines). After: all `ok`.

**Test.** [content-redaction.test.ts:153](../../../test/content-redaction.test.ts): the format-split corpus now has 20 characters × 37 secrets × 8 contexts. 120 of 5,920 cases survive redaction, exactly the clean corpus's held-out misses × 20. Zero reach the aggregate.

### R4 · Quotes and keywords (Low)

**Change**
- Quoted values are taken whole in every common pair: `"…"`, `'…'`, `“…”`, `‘…’`, `«…»`, `»…«`, `„…“`, `‚…‘`, `‹…›`, `「…」`, `『…』` ([redact.ts:63](../../../src/report/content/redact.ts)). A single quote may contain an apostrophe (`'otter's lantern'`).
- New keywords: `pw`, `pin`, `api key` with a space, `access key`, `private key` ([redact.ts:55](../../../src/report/content/redact.ts)). `pwd`, `passcode` and `passphrase` were already there. "is", "was", "are" and "were" now count as connectors.
- "password/pin for X is …" is matched with up to three words between.
- New rule `seed-phrase` ([redact.ts:90](../../../src/report/content/redact.ts)): recovery codes and seed phrases take the rest of the sentence.
- New rule `password-word` ([redact.ts:93](../../../src/report/content/redact.ts)): the word for "password" in each lexicon language (fr, de, es, it, pt, ru, zh, ja, ko, tr, pl, nl; [redact.ts:58](../../../src/report/content/redact.ts)), with that language's "is" or a colon.

**Evidence (p2 C, D).** Before: every curly, guillemet, German and CJK quote case leaked, plus 10 keyword cases. After: all `ok` except three keyword shapes outside the brief ("Not fixed").

**Test.** [content-redaction.test.ts:227](../../../test/content-redaction.test.ts): 8 quote pairs, the apostrophe case, 18 keyword and language probes.

### R5 · Unicode email (Low)

**Change.** The `email` rule is Unicode-aware ([redact.ts:97](../../../src/report/content/redact.ts)). A lookbehind starts matches only at run starts, so it stays linear. `@` is also a veto trigger (R2).

**Evidence (p2 F).** Before: all 5 Unicode or IDN email cases leaked. After: all `ok`. The caseless-name case is still open (see "Not fixed").

**Test.** [content-redaction.test.ts:227](../../../test/content-redaction.test.ts): IDN, Cyrillic, Cyrillic-confusable and fullwidth addresses.

### R6 and M2 · Aider reply opening with `#### ` (Low)

**Change** ([aider.ts:56](../../../src/ingest/adapters/aider.ts)). A `#### ` line counts as typed only if it ends with Aider's two-space line break (`"####   "` for a blank input line), or directly follows another typed line.

**Evidence**
- p4 `mkaiderreplyh4first`: before `expected agent got user`; after `ok`. The multi-line typed prompt stays `user`.
- exp3's own Aider fixture has no two-space break, so its typed line is no longer counted (user records 3 → 0; `why` 2 → 0). That fails closed. Real Aider writes the break (see RE-REVIEW R6).

**Test.** [content-ingest.test.ts:51](../../../test/content-ingest.test.ts): an Aider reply that opens with `#### Why this reply opens with a heading` must not add a user `why`.

### R7 · Sensitive proxies in the default export (Low)

**Change**
- Skin-tone modifiers are folded to the base emoji before counting ([analyzer.ts:357](../../../src/analytics/content/analyzer.ts)), in every output.
- `serializeExport` keeps flag emoji (RI pairs, tag sequences, 🏳/🏴 sequences), `style.scripts` and `combos.thanksByLanguage` out of every export ([terminal.ts:104](../../../src/cli/terminal.ts), [terminal.ts:256](../../../src/cli/terminal.ts)). They stay in the local report, like `safety`.
- `share.ts` already reads only `lexicon` and `lexiconVersion`. The export notice now says what the JSON contains and what stays out.

**Evidence (p7)**
- Before: `emoji.user: [👍🏿 "thumbs up: dark skin tone", 🇮🇱 "flag: Israel"]`, `scripts: {"Latin":32,"Cyrillic":40}`, `thanksByLanguage: {"en":8}`.
- After: `[👍 "thumbs up"]`, `{}`, `{}`. The share card mentions neither, before or after.

**Test.** [content-privacy-review.test.ts:267](../../../test/content-privacy-review.test.ts).

### R8 · One agent reply can empty "your phrases" (Low, fail closed, kept)

**Change.** Behaviour is kept, as decided, and made visible:
- The receipt has separate `timeBudgetMessagesSkipped` and `tokenLimitMessagesSkipped` counts, and `phraseCandidatesSuppressed: true` ([analyzer.ts:256](../../../src/analytics/content/analyzer.ts), [analyzer.ts:747](../../../src/analytics/content/analyzer.ts)).
- The terminal review prints "Phrase review unavailable for this run …" ([terminal.ts:134](../../../src/cli/terminal.ts)).
- PRIVACY.md says an injected agent message can only hide phrases, never reveal one.

Two side effects:
- The per-message time budget is now 250 ms; it was 100 ms ([analyzer.ts:236](../../../src/analytics/content/analyzer.ts)). The new identifier learning made path-heavy agent listings slow enough under load to trip 100 ms and switch candidates off spuriously. The 120 s total budget still bounds a crafted input.
- The larger veto bound removes the 33,000-word reset (R2).

**Evidence (p3).** A 4,800-word reply still gives 0 candidates (token limit, by design), and the receipt now says why.

**Test.** [content-privacy-review.test.ts:285](../../../test/content-privacy-review.test.ts).

### R9 · Ctrl+C during a terminal scan (Low)

**Change**
- The terminal modes install SIGINT, SIGTERM and SIGHUP handlers around the scan ([main.ts:479](../../../src/cli/main.ts), [main.ts:85](../../../src/cli/main.ts)).
- `terminateActiveScans` ([main.ts:59](../../../src/cli/main.ts)) asks each worker to cancel (IPC, plus SIGTERM on POSIX) so an open review restores the terminal, and waits up to 1.5 s. It then kills what is left, deletes every staging directory with retries, and exits 130.

**Test.** [content-ingest.test.ts:343](../../../test/content-ingest.test.ts):
- A harness runs the real `runIngestWorker` with a hanging worker that writes a staged `opencode.db`. After the signal: exit code 130, no `coauthored-*` directory left, worker dead.
- On POSIX the test sends a real SIGINT. Windows cannot deliver a catchable SIGINT to another process, so there the harness raises the same `SIGINT` event itself.

### I1 · Text-signature backstops (Info)

**Change**
- Five fixed openings are dropped in the user role where adapters hand text to the sink ([shared.ts:310](../../../src/ingest/adapters/shared.ts)), and again in the analyzer ([analyzer.ts:337](../../../src/analytics/content/analyzer.ts), counted as `injectedMessagesSkipped`). The list is in [policy.ts:13](../../../src/report/content/policy.ts):
  1. Claude compaction ("This session is being continued…")
  2. The local-command caveat
  3. A skill body ("Base directory for this skill:")
  4. The Codex compaction bridge
  5. The Gemini setup context
- `isVisibleInTranscriptOnly` is treated like `isCompactSummary` ([content.ts:30](../../../src/ingest/adapters/content.ts)).

**Evidence (p4).** Before: `mkclaudecompactvisibleonly`, `mkclaudecaveatnometa`, `mkclaudeskillbody`, `mkcodexcompactbridge` and `mkgeminisetupctx` were all `got user`. After: all `ok`. With R6, all 59 markers are now `ok`.

**Tests**
- [content-privacy-review.test.ts:304](../../../test/content-privacy-review.test.ts).
- [content-ingest.test.ts:51](../../../test/content-ingest.test.ts): skill, caveat, transcript-only, Codex bridge and Gemini setup rows carrying `why` must add nothing.

### I2 · Fallback copy (Info)

**Change**
- When content consent was given but the content pass failed, the main-event line is `What happened? We genuinely don't know.` ([fdr.ts:12](../../../src/analytics/fdr.ts)). That is the existing punchline without its last sentence; no new joke was written.
- **Copy bank check.** `production/narrative/content/copybank-content.json` has no failure beat. Every `content-main-event` variant (`only-counted`, `pleases-not-plans`, `let-go`, `stays-yours`) requires `cfact.on` and asserts that counting produced chapters, which a failed pass did not. So the neutral line is used.
- Plumbing: the worker passes `contentAttempted` to the report builder ([report-builder.ts:71](../../../src/analytics/report-builder.ts)), including on the parent's metadata-only retry ([main.ts:176](../../../src/cli/main.ts), [worker.ts:94](../../../src/ingest/worker.ts)).

**Test.** [content-ingest.test.ts:293](../../../test/content-ingest.test.ts): the real worker with a throwing analyzer gives that exact punchline, and "didn't look" appears nowhere. p6 re-implements the fallback itself and so cannot show this.

### M3 · Docs

**Change**
- [PRIVACY.md](../../../PRIVACY.md) and [PRIVACY_MODEL.md](../../../docs/PRIVACY_MODEL.md) now:
  - describe exactly what the default export contains and what stays out;
  - describe the review keys, the guard, the hide spread including kept candidates, and the exit paths;
  - list what redaction removes, and the veto's full scope including tool arguments;
  - add the new miss classes: caseless-script names, keyword-less secrets, visible-character splits including keycaps;
  - state the budgets and that they fail closed (R8);
  - state the Ctrl+C, SIGTERM and SIGHUP cleanup, and what a hard kill can still leave (R9).
- [SCHEMA-READY.md](../SCHEMA-READY.md) lists the new receipt fields.

## Constraints

**Metadata mode is byte-identical.** `bench.mjs measure <build>/src <corpus> off` on regenerated corpora:

| Corpus | Report hash |
| --- | --- |
| 32 MiB | `a59fc5815bc50d555ee29842784837f5756b5fbe1b372003a5028af204622634` |
| 320 MiB | `5b386f46330ef0d838a6d7ce7d5f019338ff7050a92ddad61b5b4415063484a4` |

Both equal the perf goldens. Every new ingest hook is behind `ctx.content`.

**Redaction floors**

| Measure | Result |
| --- | --- |
| Known secrets caught | 864/864 |
| Held-out secrets caught | 296/320 |
| False positives | 1/40 |
| End-to-end leaks | 0/37 |
| Format-split secrets in the aggregate | 0/37 |

**Timing.** No timing targets were taken. The one cost comparison was within one process, on the loaded host: a 2,000-line path listing against 2,000 lines of plain prose. It led to the per-message word dedupe and the 250 ms budget (R8).

## Not fixed, and why

- **p2 still has 4 lines**, all outside the brief and documented in PRIVACY.md:
  - `pass is velvetotter` — "pass" is not a brief keyword, and is too common to use as one;
  - `passwd velvetotter` — a keyword with no connector;
  - `login with velvetotter as the password` — the value comes before the keyword;
  - `ask 田中` — a name in a caseless script, which the proper-noun filter cannot see.
- **Agent inline code over-vetoes** nearby ordinary user words (p3c: 10 → 1 candidates). This fails closed and the brief keeps fail-closed behaviour; it is documented as over-veto.
- **exp6 still accepts `quokka billing`** as a well-formed phrase. The validator cannot know where it came from; upstream no longer produces it.
- **The content receipt's `fieldsNeverRead` still says "tool arguments".** That list is frozen by the stored demo fixtures in `production/fixtures/`, which are outside this task. The new `vetoOnlyFields` and the consent line state the truth. Rename it together with the fixtures' owner.
- **The real-terminal check** is the owner's [MANUAL-CHECK.md](MANUAL-CHECK.md). Every expected line in it (counts, terms, order, summaries, export contents) was produced by driving the same build through fake TTY streams with the same key sequence and the real 300 ms guard. Real consoles were not available to this agent.
- **Browser export stays blocked.** `BROWSER_CONTENT_UI` is still `false`. Enabling it needs its own review, as RE-REVIEW notes.

## What was run

All jobs ran one at a time. A sequential runner script compiled the code to `review/build`, ran all 18 scripts in order, saved their outputs, and deleted the build:
- the 9 review1 experiments (`exp*.mjs`);
- the 8 review2 probes, `p1` to `p7` with `p3b` (`p*.mjs`).

| Step | Commands | Result |
| --- | --- | --- |
| Before fixes | runner → [runs-before/](runs-before/) | baseline |
| After fixes | runner → [runs-after/](runs-after/), twice; the second run is final | see above |
| Development checks | `npx tsc -p tsconfig.test.json` (to `review/build` or a scratch dir); single probes; `node --test --test-timeout=… dist/test/test/<file>.test.js` for content, content-redaction, content-privacy-review, content-ingest, security-http and ingest | all pass |
| Golden hashes | `node production/content-analysis/perf/bench.mjs generate <scratch>/32 32` and `… 320`; `bench.mjs measure production/content-analysis/review/build/src <scratch>/32 off` and `/320 off` | hashes above |
| Manual-check expectations | `production/content-analysis/review2/manual-input.mjs` plus a scratch simulator (fake TTY, real guard) for Run A and Run C | expected lines in MANUAL-CHECK.md |
| Typecheck | `npm run typecheck` | pass |
| Tests | `npm test`, once, at the end, alone | see below |

**`npm test` result.** It ran once, alone. Two orphaned Playwright Chromium renderers from Dec 3 and another agent's vite dev server were idle, so none of them was a test job. The run reported 88 of 89 passed: 0/37 secrets leaked, the floors as above, and the packed Chromium e2e test passed. The one failure was `the five synthetic content fixtures match generated aggregates`: the demo analyzer emitted the new `vetoOnlyFields` receipt field, which the stored fixture `content` blocks lack.

The field is meant only for runs where tool-argument paths or session folders were actually read, so it is now emitted only then ([analyzer.ts](../../../src/analytics/content/analyzer.ts), `identifierSourcesRead`). After that change, `content.test.js` and `content-ingest.test.js` were re-run alone: 18 of 18 pass. The full suite runs again at the end of the queued fixture follow-up.

`build/` and every scratch directory were deleted. New review2 files: [manual-input.mjs](manual-input.mjs), [MANUAL-CHECK.md](MANUAL-CHECK.md), [runs-before/](runs-before/), [runs-after/](runs-after/), and this file. [p5-review-tty.mjs](p5-review-tty.mjs) was adapted (marked `FIXES-2.md`); the other probes are unchanged.
