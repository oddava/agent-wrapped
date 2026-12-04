# Content mode: adversarial privacy re-review

This is an independent second review of opt-in content mode. I read the code and both privacy docs first and formed my own view. Only then did I open the first review ([PRIVACY-REVIEW.md](../review/PRIVACY-REVIEW.md)), the decisions ([FIX-BRIEF.md](../review/FIX-BRIEF.md)) and the claimed fixes ([FIXES.md](../review/FIXES.md)). I treated FIXES.md as claims to check.

**Ground rules followed.**
- Report only: nothing under `src/`, `test/`, `docs/` or `PRIVACY.md` was changed, and nothing was committed.
- Every input was synthetic. No real agent logs were read. Discovery ran with `homeDir` set to a scratch directory and `env = {}`.
- I did not run `npm test` or `npm run typecheck`. The throwaway build (`tsc -p tsconfig.test.json`) compiled without errors and was deleted afterwards.
- Jobs ran one at a time. Timings are only relative comparisons within one process on a loaded host.
- **Snapshot:** [snapshot-hashes.txt](snapshot-hashes.txt).
- **Raw output:** [runs/](runs/).

## Bottom line

**Is Phase 2 export safe to unblock? No, not yet.** It is one small patch and one manual check away. Nothing architectural needs to change.

**What holds.** Only phrases the person keeps leave the worker.
- The worker deletes `content.private` before every result.
- The parent rejects any result that still carries candidates.
- The flag refuses a non-TTY before any scan.
- I found no path that prints, logs, exports or puts into an error message a candidate the person has not revealed.
- The browser content routes are unreachable.
- A content failure degrades cleanly to the metadata report.

**What does not hold yet.** The automatic filters still let codenames, names and some secret shapes reach the review list (R2 to R5). That is acceptable only if the review itself is solid, and the review has one weak spot: a single key both reveals and keeps (R1). It has also never run on a real terminal.

**Must change before unblocking:**
1. **R1 (a), (b) and (d).**
   - Make reveal and keep different keys, and ignore keys that arrive within about 300 ms of a reveal, so that holding or mashing K hides instead of keeping everything.
   - Abort the review when the IPC channel disconnects or the input ends.
   - Add fake-TTY tests for "held K keeps nothing" and "disconnect aborts".
2. **Run the review once on a real Windows console and once on a POSIX terminal**, using the exp2 synthetic corpus. Record that:
   - the count prints first and no term appears before a key;
   - K, H, Enter and Ctrl+C behave as documented;
   - raw mode is restored;
   - the export holds only kept phrases.

   FIXES.md flagged this as not done ("A human should run it once"). It is still not done, and this review is the only exit.
3. **Docs.**
   - Correct the two statements that are now wrong: Aider headings (R6) and what a budget skip does (R8).
   - Describe what the default export contains (R7).
   - Add the new miss classes (R2 to R5) and the signal caveat (R9).

**Should fix next, not blocking** (each of these ends in front of the human review): R2 first (it is the old H3 leak class), then R4, R3, R5, R6, R7, R8, R9, I1 and I2.

**Browser export stays blocked.** The 404 gate held against every variant I tried (p1). Turning on `BROWSER_CONTENT_UI` will need its own review: in that mode `PhraseReview` holds unkept candidates in the parent process and serves reveals over HTTP.

---

## Verdicts on the original findings

| # | Verdict | Evidence (this run) |
|---|---|---|
| H1 unreviewed export | **Closed** | See H1 below. Residual weaknesses of the new review are R1 |
| H2 format characters | **Closed** (as specified) | See H2 below. A new, adjacent class is R3 |
| H3 paths with spaces | **Partially closed** | See H3 below |
| M1 letters-only secrets | **Closed** | exp1b: the 24- and 32-letter tokens and `sig=` all redact to `▮`. exp6: the validator rejects the 32-letter token. Residuals are R3 (16 to 19 letters glued by an invisible joiner) and R4 |
| M2 non-user text counted as the user | **Partially closed** | See M2 below |
| M3 docs | **Partially closed** | See M3 below |
| L1 super-linear regexes | **Closed** | See L1 below |
| L2 interrupt markers | **Closed** | exp6: no interrupt candidates. exp3: a Claude interrupt row gives 1 user record and 0 wrappers |
| L3 veto scope and memory | **Closed** | See L3 below |
| L4 `rawBytesPersisted` | **Closed** (by inspection) | The receipt reads "declared and tested" ([terminal.ts:202](../../../src/cli/terminal.ts)). The fs write-hook test exists at [content-ingest.test.ts:262-279](../../../test/content-ingest.test.ts) and hooks 11 fs write APIs. I did not re-run it, because `npm test` was out of bounds |
| Earlier unreproduced observations | **Closed** | p4: OpenCode and Cursor user text without lineage is dropped, Gemini "Content from referenced files" is dropped, and every subagent brief is excluded. The session-token note is in PRIVACY.md §3 |

### H1 · Closed

- **exp2:**
  - `--include-private-phrases` without a TTY exits 1 with 0 stdout bytes.
  - The default export leaks nothing.
  - The candidates a TTY review would offer are `as deploy | login as deploy | the failing | fix the failing`.
- **Code:**
  - The worker deletes `private` before every result ([worker.ts:88](../../../src/ingest/worker.ts)).
  - The parent throws `UNEXPECTED_PHRASE_CANDIDATES` ([main.ts:247](../../../src/cli/main.ts)).
  - A non-TTY stdin or stderr is refused before the scan ([main.ts:340](../../../src/cli/main.ts)).
- **p5:**
  - Ctrl+C → `SCAN_CANCELLED` with raw mode restored.
  - A paste of `kkkkkkkkkk` keeps nothing.
  - A parent abort restores raw mode.

### H2 · Closed, as specified

- **exp1:** the ZWSP, ZWJ and SHY probes are each caught whole (`anthropic-key`, `github-token`, `email`).
- **p2 A:** the ZWSP and Mongolian FVS controls do not leak.
- **Emoji exception:**
  - A stray ZWJ or VS16 next to letters is deleted (p2 B, "letters + VS16 (not RGI)": no leak).
  - Only complete RGI sequences survive: ZWJ family, keycap `1️⃣`, the England tag flag. Each renders as a visible pictograph and splits a secret like any visible character, which is a documented miss.
  - The exception opens no invisible split.

### H3 · Partially closed

**Redaction.** Path redaction is closed for the reported shapes, and also for:
- WSL `/mnt/c/...`;
- `/Users/First Last/...`;
- `file:///...%20...`;
- backticked paths (p2 E).

exp1, exp1b and exp1c produce no path-derived candidates.

**What remains of the redaction:**
- Redaction stops inside folder names at `. `, `'` and `!`. For example, `open C:\Users\John Q. Public\Quokka Freight Ltd\plan` redacts to `open ▮. Public\Quokka Freight Ltd\plan please`.
- These paths are not redacted at all: `.\`, `..\`, `~\`, `%USERPROFILE%\` and relative backslash paths.

**What remains of the veto.** In all of those cases the neighbour veto must catch the words. It only learns the first and last word of each segment → **R2**.

### M2 · Partially closed

- **exp3:**
  - Aider: user records 1, `why` 0.
  - Codex `<INSTRUCTIONS>`: `why` 0, `please` 0, wrappers 2.
  - Claude early-closed `</bash-stdout>`: 0 user records.
- **p4:** 59 planted markers across all 9 adapter locations.
  - Typed text is attributed to the user in all 8 formats, and agent text to the agent.
  - Child and subagent briefs are excluded for Claude (both the subagent file and the sidechain), Codex, Gemini, OpenCode, Cursor, Cline, Roo and Pi.
  - Also excluded:
    - OpenCode synthetic, ignored and summary parts;
    - Cursor simulated bubbles;
    - Gemini `@file` expansions, `info` rows and `functionResponse` parts;
    - Cline and Roo task rows without lineage, follow-ups and subtask results.
- **Still open:** an Aider reply whose first line is a `#### ` heading is counted as the user's → **R6**.
- **Flag-dependent backstops** → **I1**.

### M3 · Partially closed

- The browser seal and review UI are no longer described.
- "Vetted" is gone: 0 hits in PRIVACY.md, PRIVACY_MODEL.md, README and `src`.
- The list of misses is longer.
- New inaccuracies are listed under "Docs accuracy" below.

### L1 · Closed

- **exp4:** the WRAPPER bomb takes 3 ms against a 1 ms letters baseline. The first review measured 0.14 to 0.23 s. A 256 KiB bomb message takes 9 ms against 4 ms of plain prose.
- **exp4b:** the worst 256 KiB phone payload took about 133 ms in-process; the first review measured 0.7 to 1.2 s. That is now over the 100 ms per-message budget, so the message is skipped rather than slowing the scan.
- **p6:** a content failure (exhausted total budget, or a disabled analyzer) leaves a report identical to metadata-only except for `receipt.contentNote`. The side effect of the skip is **R8**.

### L3 · Closed

- **exp5:**
  - "component words of the vetoed phrase still kept: none".
  - A replayed keep returns `false` and a replayed reveal returns `null`.
  - `private` is no longer on the report after `take()`.
- Candidates never reach the parent on the terminal path.
- One unannounced behaviour: a hide also removes candidates the person already kept ([phrase-review.ts:53-60](../../../src/cli/phrase-review.ts)). That is conservative, but the person is not told.

---

## New findings, ranked

| # | Severity | Finding |
|---|---|---|
| R1 | Medium | One key both reveals and keeps; hidden candidates stay on screen; the worker ignores the parent's death |
| R2 | Medium | The neighbour veto misses middle words of folder names, file-name stems, hostnames, email local parts and non-prose paths |
| R3 | Low | Invisible characters outside `\p{Cf}` and the variation selectors survive and glue a secret into one candidate |
| R4 | Low | Quoted values are taken whole only between ASCII quotes; keyword coverage has gaps |
| R5 | Low | Unicode and IDN email addresses are not redacted; the local part (a name) becomes a candidate |
| R6 | Low | An Aider reply that starts with a `#### ` heading is counted as the user |
| R7 | Low | The default export (no review) carries skin-tone emoji, country flags and per-script counts |
| R8 | Low | One agent reply can empty or reshape "your phrases". This fails closed and is undocumented |
| R9 | Low | Ctrl+C during a terminal scan skips staging cleanup (pre-existing); the docs claim an exit fallback |
| I1 | Info | Authorship relies on harness flags; there are no text-signature backstops for four known injected texts |
| I2 | Info | The fallback copy says "We didn't look" after a content pass that did look |

### R1 · Medium · The review gate: one key reveals and keeps, and revealed terms persist

This is the only exit for Phase 2, so its weak spots matter more than their size.

**Evidence** ([terminal.ts:115-133](../../../src/cli/terminal.ts)):
- At the hidden prompt, any key except H reveals: `if (await key() !== 'h')`.
- At the reveal prompt, `k` keeps.
- There is no minimum time between showing a term and accepting K.
- Nothing erases the revealed line.
- The worker has no `disconnect` listener ([worker.ts](../../../src/ingest/worker.ts); `grep SIGINT|disconnect` finds only `process.disconnect()` in `finally`).
- `once(input, 'keypress')` never settles if the input ends.
- The 180 s hard timeout is cleared at `review-ready` ([main.ts:241-242](../../../src/cli/main.ts)).

**Reproduction:** [p5-review-tty.mjs](p5-review-tty.mjs), with fake TTY streams as in the shipped test.

```
3 held K (auto-repeat)       -> kept: 5 of 5 | any pause between reveal and keep: none required
5 input ends mid-review      -> {"hang":true} | raw mode still on: true
6 reveal then hide all       -> kept: 0 | hidden terms still printed in output: 5 | any erase-line escape written: false
```

**Consequences:**
- Holding or mashing K, the most likely way to "get through" a long list, keeps every candidate without reading it.
- Every revealed-then-hidden candidate stays in the scrollback and in any terminal session log.
- If the parent dies mid-review (for example `kill` from another terminal, or a crash), the orphaned worker keeps the TTY in raw mode. Keystrokes meant for the shell then reveal candidates on screen.

Ctrl+C, a parent abort and a fast paste all fail safe (p5 cases 1, 2 and 4).

**Minimal fix:**
- (a) Reveal only on Space. At the hidden prompt, H or Enter hides and any other key re-prompts. Mashing K then does nothing, and Enter hides.
- (b) Flush pending input and ignore keys for about 300 ms after printing a term.
- (c) After each decision, erase the term line (`\x1b[1A\x1b[2K`; VT mode is on in Windows Terminal and conhost) and print `Kept N of M` at the end.
- (d) In the worker, add `process.on('disconnect', () => controller.abort(new Error('SCAN_CANCELLED')))`, and make `key()` also reject on the input's `end` and `close` events.

### R2 · Medium · The neighbour veto misses the words most likely to be codenames

**Evidence.** `rememberNeighbours` ([analyzer.ts:192-208](../../../src/analytics/content/analyzer.ts)) adds only the letter-run directly before or after a `\`, `/` or U+E000 (the regex classes hold an invisible U+E000). Whitespace is the only thing allowed in between. As a result:
- A middle word of a hyphenated, underscored, dotted or spaced segment never "touches" a separator.
- Words inside a redacted file name, hostname or email were replaced by one MARK and are never seen.
- Paths that never appear in prose are never seen: session `cwd`, tool-call file paths and paths in other harnesses' tool arguments. Only analyzed prose feeds the set.

Exactly the H3 leak class (project codenames, employer names, people) therefore reaches the review list.

**Reproduction:** [p3-neighbours.mjs](p3-neighbours.mjs) and [p3c-identifiers.mjs](p3c-identifiers.mjs). The path appears once; the word is then typed in 12 prompts ("can you check the zephyr deploy again").

```
control: own segment /srv/zephyr/main                            vetoed
hyphen middle /srv/acme-zephyr-portal/                           NOT VETOED: the zephyr | zephyr deploy | … | zephyr
underscore middle /srv/acme_zephyr_portal/                       NOT VETOED: …
dot middle /srv/acme.zephyr.portal/                              NOT VETOED: …
spaced middle /srv/Acme Zephyr Portal/                           NOT VETOED: …
spaced middle C:\Clients\Quokka Freight Ltd\                     NOT VETOED: the freight | freight deploy | … | freight
relative ..\acme-zephyr-api\                                     NOT VETOED: …
initial stops redaction C:\Users\John Q. Public\Quokka Freight Ltd\ NOT VETOED: …
git remote style org/acme-zephyr-api                             NOT VETOED: …
bare file name     "please open zephyr_billing.py now"     -> "zephyr" NOT vetoed
hostname           "deploy to zephyr.acme.io now"           -> "zephyr" NOT vetoed
email local part   "cc priya.raman@acme.io on this"        -> "priya" NOT vetoed: ask priya | priya about the deploy | priya
```

**Docs.** The literal brief ("next to a path separator") is met. The docs sentence "any word that touched a path separator or redaction marker anywhere in the run is never a phrase candidate" ([PRIVACY.md:26](../../../PRIVACY.md), [PRIVACY_MODEL.md:23](../../../docs/PRIVACY_MODEL.md)) reads as much stronger than the code. Also note that a comma breaks "touching": `jane.doe@example.com, cobalt` does not veto `cobalt` (p3).

**Minimal fix:**
1. In `rememberNeighbours`, add every letter-run inside any whitespace-free run that contains `\`, `/`, `@` or U+E000. This covers hyphenated, underscored and dotted middles, git remotes and emails.
2. Have `redact()` optionally return the matched text of `identifier` and `pii` rules (`rooted-path`, `file-name`, `hostname`, `email`, `url`, `posix-path`), and add every word in them, with one limit. For `rooted-path`, take only the words up to the last separator plus the first token after it, so the rest of the sentence is not vetoed.
3. Seed the set with the path segments of every session `cwd` the adapters already pass to `state.session(…, cwd)`.
4. Reword the docs to "every word inside a path, file name, host or address".

### R3 · Low · Invisible joiners outside `\p{Cf}` and the variation selectors survive normalization

**Evidence.** `FORMAT` is `[\p{Cf}\p{Variation_Selector}]` ([redact.ts:14-15](../../../src/report/content/redact.ts)). Several characters are Default_Ignorable_Code_Point and invisible, but not Cf:
- U+034F COMBINING GRAPHEME JOINER (Mn);
- the Hangul fillers U+115F, U+1160, U+3164 and U+FFA0 (Lo; U+3164 is widely used to make "invisible" text);
- U+17B4 and U+17B5 (Mn).

Each one:
- keeps a token whole for `Intl.Segmenter`;
- breaks `letters-secret` (`[A-Za-z]{16,}`);
- passes `SAFE_TOKEN`, which allows `\p{M}` and `\p{L}` ([policy.ts:58](../../../src/report/content/policy.ts)).

So a random letters-only secret of 16 to 19 letters plus one joiner (20 characters or fewer) becomes a validated candidate.

**Reproduction:** [p2-redaction.mjs](p2-redaction.mjs) `A-letters`: `deploy with code qwhzkvbn<X>mrtplxcdf now`, 12 sessions over 6 days.

```
CGJ                      -> … | code qwhzkvbn͏mrtplxcdf | … | qwhzkvbn͏mrtplxcdf
HANGUL_FILLER            -> … | qwhzkvbnᅠmrtplxcdf
KHMER_VOWEL_INHERENT_AQ  -> … | qwhzkvbn឴mrtplxcdf
ZWSP_control             -> deploy          (redacted, as fixed in H2)
```

The review shows it as a random 17-letter string, so a careful reviewer will hide it.

**Minimal fix:**
- Use `[\p{Cf}\p{Default_Ignorable_Code_Point}]` in both `FORMAT` and `FORMAT_OUTSIDE_EMOJI`. Default_Ignorable_Code_Point already includes the variation selectors and tags, and it does not touch characters inside RGI emoji.
- Add these characters to the format-split corpus test.

### R4 · Low · Quoted passphrases in typographic quotes, and keyword gaps

**Evidence.**
- The `assignment` rule's "quoted value is taken whole" handles only `"` and `'` ([redact.ts:69-71](../../../src/report/content/redact.ts)). With `“…”`, `‘…’`, `«…»`, `„…“` or `「…」`, only the first word is consumed (`["']?[^\s"',;]{6,}`), and the rest of the passphrase becomes candidates. macOS, Office, Slack and most chat apps insert curly quotes by default.
- The keyword must sit directly before `:`, `=`, `=>` or `is`. `pw`, `pass` and `pin` are not keywords, nor are non-English ones.

**Reproduction:** p2 `C-quotes` and `D-keywords`.

```
password is curly-quoted:  redact "the wifi ▮ otter lantern” remember it"   -> private: lantern | remember
password is straight-quoted                                                   -> ok
pw: velvetotter / the password for prod is velvetotter / Passwort ist velvetotter / пароль: velvetotter -> velvetotter
```

The keyword misses fall within the documented "short or ordinary-word secrets"; the curly-quote miss contradicts the code comment and FIXES.md.

**Minimal fix:**
- Add `“”‘’«»„‟「」『』` pairs to the quoted alternatives.
- Better, and also covering the keyword gaps: treat any prose line that matches a secret keyword (`password|passphrase|passcode|pass|pw|pwd|pin|secret|token|api key|seed|recovery (code|phrase)`, plus a few non-English ones) as a sensitive line. Its words still count for lexicons but never enter open vocabulary.

### R5 · Low · Unicode and IDN email addresses are not redacted

**Evidence.** The `email` rule is ASCII-only ([redact.ts:72](../../../src/report/content/redact.ts)). An ASCII address is removed whole. An address with a non-ASCII local part or domain is not, and its local part, usually a person's name, becomes an ordinary word. `@` is not a neighbour trigger.

**Reproduction:** p2 `F-scripts`.

```
"mail jane@acmé.com today please"        redact: unchanged          -> mail jane | jane
"mail иван@example.com today please"     redact: "иван@▮"           -> mail иван | иван
"написать иван@почта.рф сегодня please"  redact: unchanged          -> написать иван | иван
"mail jane@acmecоrp.io" (Cyrillic о)     redact: "jane@acmecо▮"     -> jane
```

A related point inside an already documented class: names in caseless scripts (`ask 田中` → candidate `田中`) bypass the capitalization gate, which only ever fires for cased scripts.

**Minimal fix:**
- Make the rule Unicode-aware: `/[\p{L}\p{N}._%+-]+@[\p{L}\p{N}-]+(?:\.[\p{L}\p{N}-]+)+/gu`, placed before `hostname`.
- Add `@` to the neighbour separator class.

### R6 · Low · An Aider reply that starts with an H4 heading is counted as the user

**Evidence.**
- `promptBoundary` stays `true` across the blank line that Aider writes between the user's last `#### ` line and the reply ([aider.ts:52](../../../src/ingest/adapters/aider.ts)).
- So a reply whose first line is `#### Heading` is attributed to the user.
- The original M2.1 fix covers headings after reply prose only.
- [PRIVACY_MODEL.md:25](../../../docs/PRIVACY_MODEL.md) says Aider "`#### ` headings inside replies" are dropped.

**Reproduction:** [p4-authorship.mjs](p4-authorship.mjs). The fixture follows Aider's format: user lines end in two spaces, a blank input line is `####   `, and the reply follows one blank line.

```
!!  mkaiderreplyh4first   expected agent got user
ok  mkaidermultia / mkaidermultib   (multi-line user prompt stays user)
```

**Minimal fix:**
- Aider's `user_input()` joins lines with `"  \n#### "`, and `append_chat_history(linebreak=True)` appends two spaces. The repo's own fixture also ends user lines in two spaces.
- So accept a `#### ` line as the user's only if it ends in two spaces, or if no blank line separates it from the previous `#### ` line.
- Add the fixture.

### R7 · Low · The default export carries sensitive-attribute proxies without review

**Evidence.**
- With content consent, `serializeExport` keeps `emoji.user` and `emoji.agent` (top 10 of 3,953 glyphs, including 2,035 skin-tone sequences and 262 flags), `style.scripts` (per-script token counts) and per-hour and per-month series.
- None of this passes through the phrase review.
- [PRIVACY.md:24](../../../PRIVACY.md) describes the export as "aggregate word counts".

**Reproduction:** [p7-default-export.mjs](p7-default-export.mjs).

```
default export emoji.user: [{"emoji":"👍🏿","name":"thumbs up: dark skin tone","count":8},{"emoji":"🇮🇱","name":"flag: Israel","count":8}]
default export style.scripts: {"Latin":32,"Cyrillic":40}
share card (default options) mentions emoji or scripts: false
```

Skin tone is a proxy for race, and flags and scripts are proxies for nationality or language. The share card does not use them today. The JSON is what people post.

**Minimal fix:**
- Fold U+1F3FB to U+1F3FF modifiers to the base emoji before counting.
- Keep flag sequences local, like `safety`.
- Say in PRIVACY.md that the export includes emoji, script mix and hour and month series.

### R8 · Low · One agent reply can empty or reshape "your phrases" (fails closed)

This is not a leak: every path below hides candidates and none can surface one. It does answer the brief's question: text an agent echoes after a prompt injection can force the outcome.

**Evidence.** All four paths are in [analyzer.ts](../../../src/analytics/content/analyzer.ts).
- **Token limit.** A message of more than 4,096 prose tokens throws `SKIP_MESSAGE` deterministically ([analyzer.ts:253](../../../src/analytics/content/analyzer.ts)). That sets `suppressCandidates` for the whole run ([analyzer.ts:182](../../../src/analytics/content/analyzer.ts)), for agent messages too, although agent text never feeds a user candidate.
- **Time budget.** The 100 ms budget does the same, and depends on host load. In two runs of the same 4,000-word reply, the first gave 0 candidates and the second gave 11. The token limit cannot fire at 4,000 words, and nothing in that text feeds the veto, so the 100 ms budget is the only explanation. The first run did not print the skip counter.
- **Neighbour bound.** More than 32,768 neighbour words also empties the list.
- **Inline code.** Agent inline code vetoes the ordinary user words around it, because classify turns code spans into U+E000.

**Reproduction:** p3 and p3c.

```
user candidates before: 11; after one 4,800-word agent reply: 0; timeBudgetMessagesSkipped=1
user candidates without the listing: 11; with an agent reply listing 33,000 path words: 0
agent inline code over-veto: user candidates before 10 -> after one agent line "Then rerun `npm test` and check the flaky `suite` again." 1
```

An attacker can also drop a reply's own lexicon counts by making it long or slow. [PRIVACY.md:34](../../../PRIVACY.md) says only that such a message "is skipped and counted".

**Minimal fix:**
- Collect neighbours in a cheap pre-pass that always finishes. Then an agent-role skip drops only that message and does not suppress user candidates.
- For inline code, add the words inside the span to the veto, not the words around it.
- Document that a user-role skip empties the phrase list, and tell the person in the terminal ("Phrase review unavailable for this run: a message exceeded the analysis budget").

### R9 · Low · Ctrl+C during a terminal scan skips staging cleanup (pre-existing, outside content code)

**Evidence.**
- The terminal, inspect and export path installs no SIGINT or SIGTERM handler ([main.ts:424-458](../../../src/cli/main.ts); the handlers exist only for server modes, at lines 403-404 and 521-522).
- Node does not emit `exit` when a signal ends the process.
- So the `process.on('exit')` fallback ([main.ts:41](../../../src/cli/main.ts)) does not run. Neither does the worker's own `stage.cleanup()`.

A Ctrl+C while an OpenCode or Cursor database is staged can therefore leave `%TEMP%\coauthored-*\sqlite-*\opencode.db`, a full copy of the conversations, behind. Content mode lengthens that window.

This is inferred from the code and Node's signal semantics. I could not reproduce it: there is no pty on this machine. During the review itself Ctrl+C is a raw-mode keypress and is handled cleanly (p5 case 1).

**Docs.** [PRIVACY.md:46](../../../PRIVACY.md) ("fallback handler for abnormal termination") and [PRIVACY_MODEL.md:29](../../../docs/PRIVACY_MODEL.md) ("deleted immediately on … exit") overstate this.

**Minimal fix.** In terminal mode, add `process.once('SIGINT'|'SIGTERM', …)` that cancels the child, removes the active staging directories and exits 130.

### I1 · Info · Authorship relies on harness flags only

In p4, these texts were counted as the user's when their flag was absent:
- a Claude compact summary carrying only `isVisibleInTranscriptOnly`;
- a Claude skill body ("Base directory for this skill:") without `isMeta`;
- the Codex legacy compaction bridge ("Another language model started to solve this problem…");
- Gemini's "This is the Gemini CLI. We are setting up the context…".

In the record formats I know, the flags are set, and Codex legacy logs predate compaction, so this is hardening, not a reproduced leak. A cheap backstop: drop user rows that match these four fixed openings, and treat `isVisibleInTranscriptOnly` like `isCompactSummary`.

### I2 · Info · The fallback copy is not quite honest

After a content failure the report is byte-identical to metadata-only (p6), so it says "What happened? We genuinely don't know. We didn't look." The content pass did read prose before failing. Use a third punchline or the content one ([fdr.ts:8-9](../../../src/analytics/fdr.ts)).

---

## What I tried that held

- **Browser routes** ([p1-routes.mjs](p1-routes.mjs)):
  - 25 request targets × 7 methods (175 raw-socket requests): `/api/content/*` with a trailing slash, mixed case, `%2F`, `%63ontent`, `//`, `/./`, `/../`, `;x`, `%00`, `%20`, a tab, backslashes, absolute form, a query string, and HEAD, OPTIONS, PUT, DELETE and PATCH.
  - Result: 0 responses in the 2xx range (92 × 404, 55 × 405, 21 × 403, 7 × 400). `OPTIONS *` → 403.
  - `deferForContentConsent: true` → 404. Values `"true"` and `1`, `content: true` and `count: true` start a metadata scan with `content = undefined`.
  - `/api/report` after a scan result that carried `content` and `private` has no `content`, `private` or `safety`.
- **IPC and errors:**
  - Progress messages are numbers and allowlisted labels.
  - Error codes are forced to `^[A-Z0-9_]{3,64}$`.
  - No `throw new Error(<content>)` exists in ingest or analytics (grep).
  - Parent-side validation messages carry only fixed key names.
- **Metadata fallback** ([p6-fallback.mjs](p6-fallback.mjs)): with an exhausted total budget, or the analyzer disabled mid-run, the planted string is absent. The only difference from metadata-only is `receipt.contentNote: "CONTENT_ANALYSIS_UNAVAILABLE"`.
- **Path redaction** (p2 E): WSL, `/Users/First Last`, `file:///…%20…`, URL-encoded `C%3A%5C…` (every token carries a digit), backticked paths and `vscode-remote://` all yield no path words.
- **Emoji exception** (p2 B): no invisible split survives outside a complete RGI sequence.
- **Neighbour bound:** at 32,768 entries the set is cleared and `suppressCandidates` stays set, so eviction cannot re-admit a codename.
- **Redaction-marker veto:** the PRIVACY.md claim holds for whitespace-separated words (p3: email, secret and URL cases are vetoed). The regex classes contain an invisible U+E000, which is easy to misread as `[\\/]`.

## Docs accuracy

| Claim | Status |
|---|---|
| PRIVACY.md:23 / PRIVACY_MODEL.md:19: terminal-only; browser content routes return 404 | Accurate (p1) |
| PRIVACY.md:24: "JSON exports include aggregate word counts" | Understated: emoji with skin tones and flags, script counts, hour and month series (R7) |
| PRIVACY.md:24: review keys and hide spreading | Accurate. Add: any key except H reveals; a hide also removes candidates already kept |
| PRIVACY.md:25: `rawBytesPersisted` declared and tested | Accurate by inspection (test not re-run) |
| PRIVACY.md:26 / PRIVACY_MODEL.md:23: format characters deleted | Accurate as listed, but other invisible characters survive (R3) |
| Same lines: rooted paths | Accurate. `./` and `../` are also covered; `.\`, `..\` and `~\` are not |
| Same lines: "touched a path separator or redaction marker … never a candidate" | True only for the whitespace-adjacent first or last word of a segment, in analyzed prose (R2) |
| PRIVACY.md:27-32 / PRIVACY_MODEL.md:24: what redaction misses | Add: middle words of folder names, file-name stems, hosts and email local parts (R2); invisible non-Cf joiners (R3); curly-quoted passphrases (R4); Unicode emails (R5) |
| PRIVACY.md:34 / PRIVACY_MODEL.md:26: a skipped message is counted | Incomplete: one skip empties "your phrases" for the run (R8) |
| PRIVACY_MODEL.md:25: Aider `#### ` headings inside replies are dropped | Wrong when the reply starts with one (R6) |
| PRIVACY.md:46 / PRIVACY_MODEL.md:29: staging deleted on abnormal exit | Not on SIGINT or SIGTERM in terminal mode (R9) |
| PRIVACY.md §3: session-token caveat | Present and accurate |

## Reproducing

The original nine experiments and my probes import from `production/content-analysis/review/build`.

```sh
npx tsc -p tsconfig.test.json --outDir production/content-analysis/review/build
# original experiments (unchanged scripts), outputs in review2/runs/exp*.txt
node production/content-analysis/review/exp1-redaction.mjs
node production/content-analysis/review/exp1b-letters-paths.mjs
node production/content-analysis/review/exp1c-onedrive.mjs
node production/content-analysis/review/exp2-e2e-cli.mjs <scratch>
node production/content-analysis/review/exp3-authorship.mjs <scratch>
node production/content-analysis/review/exp4-redos.mjs
node production/content-analysis/review/exp4b-phone.mjs
node production/content-analysis/review/exp5-veto-api.mjs <scratch>
node production/content-analysis/review/exp6-validator-interrupt.mjs
# new probes, outputs in review2/runs/p*.txt
node production/content-analysis/review2/p1-routes.mjs <scratch>       # route, method and encoding tricks
node production/content-analysis/review2/p2-redaction.mjs [group]      # A invisibles, B emoji, C quotes, D keywords, E paths, F scripts
node production/content-analysis/review2/p3-neighbours.mjs             # veto coverage, bound, skip
node production/content-analysis/review2/p3b-debug-mark.mjs            # confirms the U+E000 neighbour class
node production/content-analysis/review2/p3c-identifiers.mjs           # file names, hosts, emails, inline code
node production/content-analysis/review2/p4-authorship.mjs <scratch>   # 59 markers across 8 formats / 9 locations
node production/content-analysis/review2/p5-review-tty.mjs             # fake-TTY review: Ctrl+C, paste, held K, abort, EOF, scrollback
node production/content-analysis/review2/p6-fallback.mjs <scratch>     # content failure leaves a clean metadata report
node production/content-analysis/review2/p7-default-export.mjs         # what the default export says about the person
rm -rf production/content-analysis/review/build
```

`build/` and every scratch directory were deleted after this run. In p2, a `LEAK` label in the D-keywords group matches the documented "short or ordinary-word secret" class. The new findings are R3, R4 and R5.
