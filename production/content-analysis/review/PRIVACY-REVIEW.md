# Content mode: adversarial privacy and security review

Independent review of the opt-in content mode (lexicon counts plus open-vocabulary phrases). Report only: nothing under `src/`, `test/` or the docs was changed. Every input was synthetic. No real agent logs were read.

**Snapshot.** The implementation changed twice while I reviewed it. All findings were re-run against the snapshot whose SHA-256 prefixes are in [snapshot-hashes.txt](snapshot-hashes.txt) (2026-12-04, about 14:45 local time). Raw output from every experiment is in [results.txt](results.txt).

**Verdict.** Content-off is clean. `--confirm` alone never enables content. The default exports, `/api/report` before a keep, and the share card contained none of the planted strings. The veto API is well protected. The weak point is open vocabulary. Three input shapes get secret fragments, employer names and project codenames through every automatic gate and into `content.private`:

- zero-width characters inside a secret;
- random secrets made only of letters;
- paths containing spaces.

Those candidates cross IPC and enter the review list. In the terminal, `--include-private-phrases` writes them to disk or stdout with no human review at all.

## Findings, ranked

| # | Severity | Finding | Guarantee |
| --- | --- | --- | --- |
| H1 | High | `--include-private-phrases` exports every gate-passing candidate unreviewed, although the docs call them "vetted" | 4, 9 |
| H2 | High | Zero-width and other format characters split secrets past the whole redaction layer | 2, 4 |
| H3 | High | Paths containing spaces leak user names, employer names and project codenames as phrase candidates | 2, 4 |
| M1 | Medium | Letters-only random secrets are never redacted, at any length | 2, 4 |
| M2 | Medium | Agent prose, tool output and AGENTS.md text are counted as the user's (Aider, Codex legacy, Claude bash output) | 5, 9 |
| M3 | Medium | PRIVACY.md describes browser controls that do not exist, and understates what redaction misses | 9 |
| L1 | Low | Two super-linear regexes (phone, WRAPPER) let crafted text time out the whole scan, metadata included | 8 |
| L2 | Low | Harness interrupt markers count as the user's words and become "your phrases" | 5 |
| L3 | Low | Vetoing a phrase leaves its component words, and vetoed strings remain in parent memory until GC | 6 |
| L4 | Low | `rawBytesPersisted: 0` is a hard-coded literal, and it is emitted inside exports that do persist user phrases | 9 |

---

### H1 · High · `--include-private-phrases` bypasses the human gate

**Evidence.**
- [terminal.ts:93-101](../../../src/cli/terminal.ts): `serializeExport` copies `report.content.private`, which holds every candidate that passed the automatic gates.
- [main.ts:392-424](../../../src/cli/main.ts): the terminal path has no review step.
- The help text ([args.ts:51](../../../src/cli/args.ts)), [PRIVACY.md:25](../../../PRIVACY.md) and [PRIVACY_MODEL.md:21-22](../../../docs/PRIVACY_MODEL.md) all call these candidates "vetted".
- [PLAN.md](../PLAN.md) §2 says the human gate "is not optional" because codenames pass every automatic gate.

**Reproduction.** Run [exp2-e2e-cli.mjs](exp2-e2e-cli.mjs). It builds 10 synthetic Claude Code sessions, then runs the real CLI and worker with `--input <dir> --inspect-report --confirm --content --confirm-content --include-private-phrases`. Observed stdout `content.private`:

```
this key | use this key | for staging | bnmrtyui for staging | … | quokka billing | billing src | quokka billing src
```

- `bnmrtyui` is a fragment of a zero-width-split API key (H2).
- `quokka billing` is a project directory taken from a Windows path (H3).
- The same JSON carries `receipt.content.rawBytesPersisted: 0` (L4).
- The only warning is one stderr line: "JSON includes word counts and local phrase candidates."

**Minimal fix.** Choose one:
- Export only candidates the user kept in an interactive TTY review: reveal one at a time, then K or H.
- Or rename the flag to `--include-unreviewed-phrases`, require a typed confirmation word, and print the candidate count first.

Either way, remove "vetted" from the help text and both privacy docs.

### H2 · High · Format characters defeat every redaction rule

**Evidence.** [analyzer.ts:175](../../../src/analytics/content/analyzer.ts) runs `redactBlocks` and [analyzer.ts:203](../../../src/analytics/content/analyzer.ts) runs `redact` before [analyzer.ts:218](../../../src/analytics/content/analyzer.ts) turns `\p{Cf}` into `MARK`.

This causes three problems:
1. A U+200B, U+200D or U+00AD inside a secret makes each piece too short for its rule. For example, `sk-ant-` needs 20 or more characters after the prefix, and `high-entropy` needs a run of 20 or more.
2. The Cf characters then become token boundaries, so ICU segmentation yields the pieces as separate words.
3. Lowercase letter-only pieces pass the identifier filter, `validOpenTerm` and every gate.

NFKC does not remove these characters.

**Reproduction.** Run [exp1-redaction.mjs](exp1-redaction.mjs). Each case is planted twice per session in 10 sessions over 5 days.

| Input | Result |
| --- | --- |
| `use this key sk-ant-api03-qwhzkvbn​mrtplxcd​fgjwqkzv​bnmrtyui​opasdfgh for staging` (U+200B joins) | `redact` catches only the first 20 characters. Validated `private.words`: `mrtplxcd`, `fgjwqkzv`, `bnmrtyui`, `opasdfgh`. Phrase: `opasdfgh for staging`. |
| `my token ghp_xkcdqwerty‍plmoknijbu‍hvygctfxrd‍zeswaq expires soon` (U+200D joins) | `redact` returns no hits at all. Words: `plmoknijbu`, `hvygctfxrd`, `zeswaq`. Phrase: `zeswaq expires`. |
| `ping jane­doe@acmecorp.io` (U+00AD) | The email rule matches only `doe@acmecorp.io`. `jane` and `ping jane` pass. |

In total, 7 of the 9 key and token fragments reached the validated aggregate. The "0 of 37 planted secrets" claim holds only because the corpus has no variants that contain format characters.

**Minimal fix.**
1. Right after NFKC and before `redactBlocks`, delete (do not `MARK`) default-ignorable and format characters that are not part of an emoji sequence. For example: `.replace(/\u200D(?!\p{Extended_Pictographic})|[\p{Cf}--[\u200D\u{E0020}-\u{E007F}]]/gv, '')`.
2. Then run redaction.
3. Add ZWSP, ZWJ, ZWNJ, WJ, SHY, BOM, bidi and tag variants of all 37 planted secrets to `test/content-redaction.test.ts`.

### H3 · High · Paths with spaces leak directory names

**Evidence.**
- `windows-path` ([redact.ts:68](../../../src/report/content/redact.ts)) stops at the first space.
- `posix-path` ([redact.ts:69](../../../src/report/content/redact.ts)) needs unbroken segments.
- `file-name` only removes the last segment.
- The analyzer's `ASCII_WORD` splits on `\` and `-`. Directory names after the first space therefore become ordinary lowercase tokens and phrases.
- A path at the start of a line also makes its first word look sentence-initial, which avoids the capitalization filter.
- [PLAN.md:56](../PLAN.md) states that names inside paths "were all stopped automatically".

**Reproduction.** Run [exp1-redaction.mjs](exp1-redaction.mjs), [exp1b-letters-paths.mjs](exp1b-letters-paths.mjs) and [exp1c-onedrive.mjs](exp1c-onedrive.mjs). Each prompt appears in 10 sessions over 5 days.

| Prompt contains | Validated candidates |
| --- | --- |
| `C:\Users\Jane Smith\Projects\quokka billing\src\index.ts` | `quokka billing`, `quokka billing src`, `billing src` |
| `C:\Users\Jane Smith\Documents\zephyr ledger\notes.md` | `zephyr ledger` |
| `C:\Users\jane\OneDrive - Acme Corp\Projects\quokka\src\app.ts` (the standard OneDrive for Business layout) | `acme` (employer), `quokka`, `quokka src`, `quokka test app` |
| `/Users/jane/My Projects/quokka billing/src/app.ts` | `quokka` |
| `~/Library/Mobile Documents/com~apple~CloudDocs/zephyr ledger/plan.md` | `zephyr`, `com apple` |

**Minimal fix.**
1. Before tokenizing, replace every whitespace-free run that contains `\` or `/` with `MARK`. This removes `Projects\quokka` and `billing\src\index.ts`.
2. Let the Windows and POSIX path rules span single spaces inside segments that end in a separator. For example: `/\b[A-Za-z]:[\\/](?:[^\\/\r\n"<>|*?]{1,255}[\\/])*[^\s\\/"'<>|*?]*/g`. It is linear because each repetition ends on a separator character the class excludes.

Over-redacting "and/or" is the accepted failure mode.

### M1 · Medium · Letters-only random secrets are never redacted

**Evidence.**
- `high-entropy` ([redact.ts:75-76](../../../src/report/content/redact.ts)) requires `mixed()` ([redact.ts:37](../../../src/report/content/redact.ts)), which means at least one digit.
- `IDENTIFIER` ([analyzer.ts:28](../../../src/analytics/content/analyzer.ts)) only blocks digits, `_`, `.` and lowercase-to-uppercase transitions.
- `assignment` needs `:`, `=`, `=>` or `is`, so `password qwhz…` is not caught.
- An all-lowercase or all-uppercase token of 2 to 32 letters passes everything.

**Reproduction.** Run [exp1b-letters-paths.mjs](exp1b-letters-paths.mjs) with 10 sessions over 5 days.

| Input | Result |
| --- | --- |
| `login as deploy with password qwhzkvbnmrtplxcdfgjwqkzv now` | Word `qwhzkvbnmrtplxcdfgjwqkzv` |
| `the recovery code\nQWHZKVBNMRTPLXCDFGJWQKZVBNMRTYUI` | Word `qwhzkvbnmrtplxcdfgjwqkzvbnmrtyui` |
| `fetch auth.acmecorp.io/reset?sig=zxqvbnmlkjhgfdsapoiu` | Phrase `sig zxqvbnmlkjhgfdsapoiu` |
| Control: the same password with one digit | Caught |

The validator accepts these strings ([exp6](exp6-validator-interrupt.mjs)). [PRIVACY.md:27](../../../PRIVACY.md) frames the misses as "ordinary words used as secrets". These are not ordinary words.

**Minimal fix.**
- In `redact`, add a letters-only rule: `\b[A-Za-z]{16,}\b` with Shannon entropy ≥ 3.4. Regression-test it against a list of long English words.
- In `validOpenTerm`, reject tokens longer than 16 letters, and reject tokens with 5 or more consecutive consonants. That second check would also have caught 5 of the 7 fragments from H2.

### M2 · Medium · Text the user did not type is counted as the user's

This violates [PRIVACY.md:15](../../../PRIVACY.md): "Tool arguments and output, file contents supplied by tools … are left out". Reproduce with [exp3-authorship.mjs](exp3-authorship.mjs).

1. **Aider: assistant headings become user prompts.** [aider.ts:50](../../../src/ingest/adapters/aider.ts) treats every `#### ` line outside a fence as user input, and models often write H4 headings. One typed prompt plus a reply containing `#### Why this happens` and `#### Why the fix works` produced 3 user records. The user `why` count was 2, both from the assistant.
   - **Fix:** treat `#### ` as user input only when the previous non-blank line is the session header, a `> ` tool line (Aider writes `> Tokens: …` after each reply) or another `#### ` line. Verify with a synthetic fixture.
2. **Codex legacy: AGENTS.md counts as the user.** `WRAPPER` ([classify.ts:16](../../../src/analytics/content/classify.ts)) is case-sensitive and requires a `-` or `_` in the tag name. A legacy `response_item` user turn of the form `# AGENTS.md instructions for /repo` followed by `<INSTRUCTIONS>…</INSTRUCTIONS>` is therefore counted. This path is reached when a file has no `user_message` events ([codex-cli.ts:116](../../../src/ingest/adapters/codex-cli.ts), [codex-cli.ts:151-153](../../../src/ingest/adapters/codex-cli.ts)). Result: user `please` = 2 and `why` = 1, taken from AGENTS.md. The lowercase `<user_instructions>` control is stripped correctly.
   - **Fix:** make `WRAPPER` case-insensitive, and add a small allowlist of single-word harness tags (`instructions`, `task`, `context`, `selection`, `image`, `file`).
3. **Claude Code: one literal tag re-attributes tool output.** `<bash-stdout>cat notes.txt prints </bash-stdout> then: why why why please please</bash-stdout>` closes the wrapper at the first closing tag ([classify.ts:65](../../../src/analytics/content/classify.ts)). The rest of the command output then counts as the user's prose (`why` = 3, `please` = 2).
   - **Fix:** in the Claude adapter, drop whole user rows that start with `<bash-input>`, `<bash-stdout>`, `<local-command-stdout>` or `<command-name>`. In `splitProse`, treat an early-closed or unbalanced wrapper as dropping the rest of the message.

### M3 · Medium · PRIVACY.md describes controls that do not exist and understates misses

1. **No content UI in the browser.** There is no content UI in `src/web` or the shipped `dist/web`. A grep for `content/consent`, `awaiting-content-consent`, `content/phrases` and `Counting words` returns nothing. The docs still describe it:
   - [PRIVACY.md:23-24](../../../PRIVACY.md) describes a browser seal, a review list, and the browser discarding revealed copies.
   - [PRIVACY_MODEL.md:21](../../../docs/PRIVACY_MODEL.md) says "The browser releases its own revealed strings".

   Today browser users cannot enable content at all. That is safer than the docs say, but the controls a reader is told to rely on do not exist. The API does exist: any holder of the session token can enable content and reveal phrases (see Observations).
2. **"Vetted" is wrong for terminal exports** (H1).
3. **The exclusion claim at line 15 is overstated** (M2).
4. **The list of misses at [PRIVACY.md:27](../../../PRIVACY.md) is incomplete.** It omits zero-width-split secrets (H2), path segments containing spaces (H3) and letters-only random secrets (M1).
5. **Three PLAN.md claims are false:**
   - [PLAN.md:56](../PLAN.md): paths are stopped automatically (H3).
   - [PLAN.md:93](../PLAN.md): all regexes are "linear-shaped" (L1).
   - [PLAN.md:62](../PLAN.md): hidden phrases are "removed from server memory" (L3).

**Fix.** Edit the documents to match the shipped behaviour, or ship the browser seal and review drawer before the docs describe them.

### L1 · Low · Super-linear regexes

**Evidence.**
- `phone` ([redact.ts:63](../../../src/report/content/redact.ts)): `(?:\(?\d{1,4}\)?[ .-]?){2,5}\d{2,4}\b` can split a long digit run in many ways. It backtracks fully when the `\b` at the end fails.
- `WRAPPER` ([classify.ts:16](../../../src/analytics/content/classify.ts)): `(?:\s[^<>]{0,512})?\s*(\/?)>` puts two quantifiers that both match whitespace next to each other.

**Reproduction.** Run [exp4-redos.mjs](exp4-redos.mjs) and [exp4b-phone.mjs](exp4b-phone.mjs). Timings vary with load on this shared machine. Prose lines are prefixed with `call ` so that they are not classified as diffs.

| Input (one 256 KiB message) | Time | Baseline |
| --- | --- | --- |
| Lines of `+` + 30 digits + `a` | 0.7–1.2 s | 3–7 ms of plain prose |
| `<a-b` followed by 600 spaces, repeated | 0.14–0.23 s | 1 ms with letters instead of spaces |

About 150–260 such messages pass the 180 s worker limit ([main.ts:216](../../../src/cli/main.ts)). The scan then fails with `SCAN_TIMEOUT`, and the metadata report fails with it. This only happens in content mode. Agent replies are analyzed too, so text an agent echoes after a prompt injection can carry the payload.

1 MB lines are safe: anything over 8 KiB is classified as `symbol` before redaction. ZWJ storms are also bounded.

**Fix.**
- `WRAPPER`: delete the redundant `\s*`, since `[^<>]` already covers whitespace.
- `phone`: require a separator between groups, for example `\+\d{1,3}(?:[ .-]\(?\d{1,4}\)?){2,5}(?!\d)`.
- Add both inputs to the fuzz test, and add a per-message time budget that skips and counts.

### L2 · Low · Harness interrupt text counts as the user

Claude Code writes `[Request interrupted by user]` and `[Request interrupted by user for tool use]` as user text blocks. [claude-code.ts:51-56](../../../src/ingest/adapters/claude-code.ts) counts them. In [exp6](exp6-validator-interrupt.mjs), 18 such rows over 6 sessions produced these "your phrases" candidates: `request interrupted`, `interrupted by user`, `by user`, `for tool`, `request interrupted by user`, and others.

[exp3](exp3-authorship.mjs) shows a related effect: bash-mode rows that contain only wrappers still count toward `style.prompts` and the 0–1 word length bucket.

**Fix.** Skip the exact interrupt markers. Do not count a user record whose prose is empty after wrapper removal.

### L3 · Low · Veto scope and memory

1. **Hiding a phrase leaves its parts.** [phrase-review.ts:46-51](../../../src/cli/phrase-review.ts) removes the phrase and any longer candidate that contains it, but not its component words. In [exp5](exp5-veto-api.mjs), hiding `still failing` left a kept `failing` in `/api/report`. This matches API.md, but a user who hides `quokka billing` will expect `quokka` to go too.
2. **Vetoed strings stay in parent memory.** The parent receives the full candidate set in the IPC message. `pendingOutcome.value.report` keeps it in the `runIngestWorker` closure ([main.ts:225-228](../../../src/cli/main.ts)) until GC. PRIVACY.md's wording ("review state") is accurate; PLAN.md:62 ("removed from server memory") is not.

**Fix.** When a phrase is hidden, also offer to hide its component words. After `review.take()`, delete `content.private` from the received report object.

### L4 · Low · `rawBytesPersisted` cannot be false

[analyzer.ts](../../../src/analytics/content/analyzer.ts) hard-codes `rawBytesPersisted: 0`, and the validator requires the literal 0. [exp2](exp2-e2e-cli.mjs) shows the value 0 inside an export that contains user-authored phrases.

**Fix.** Either rename the field to `contentPassBytesWritten` and document its scope, or report the bytes of exported candidate terms when the flag is used.

---

## Guarantees: what holds and how I checked

| # | Status | How it was checked |
| --- | --- | --- |
| 1 Content off | **Holds** | Every adapter guards on `ctx.content`. `ParseState.content` returns when no sink is attached. `DeferredContent` exists only with a sink. The pipeline attaches the sink only when `options.content` is set. The worker builds an analyzer only when `msg.content === true`. Through the real CLI: `--confirm` alone and `--confirm --confirm-content` give no `content` key; `--content` without `--confirm-content` in a non-TTY run exits 1. Content on against content off differs only in `generatedAtIso`, the "We only counted" copy and the content receipt fields (exp2). Not checkable: byte identity with the pre-feature build, because the adapters are untracked in git and `schemaVersion` moved to 1.1.0 for all reports. |
| 2 Worker boundary | **Holds as specified, defeated in spirit** | IPC carries only the validated report, the terminal ledger, numeric progress and error codes. All 9 mutation probes against the validator were rejected (exp6): a non-lexicon term, an uncensored swear, a digit, an email, `localOnly: false`, fewer than 3 sessions, an extra key, an emoji outside the glyph map (including tag smuggling) and `rawBytesPersisted` set to 1. Phase 1 strings are always lexicon members. Open-vocabulary checks run, but they admit secret fragments and path names (H2, H3, M1). |
| 3 No persistence | **Holds for the content pass** | Grep found no fs writes or `console.*` in content code. The worker has `stdio` ignored, empty `execArgv`, and an environment allowlist without `NODE_OPTIONS`. Errors are reduced to `^[A-Z0-9_]{3,64}$`, and the parent prints only the code ([index.ts:22](../../../src/cli/index.ts)). The temp directory was empty after every run (exp2). Residual risks: the documented SQLite staging copies and paging; OS crash dumps of the worker, which are not mentioned; H1 exports; and a `.coauthored-*` staging folder left in the export directory if the process is killed mid-write. |
| 4 No secrets in outputs | **Holds for defaults, broken with the flag** | The default export, `/api/report` before any keep, the share SVG, alt text and caption contained no planted string or sentinel (exp2 plus the existing test). Exports strip `private`, `safety` and `receipt.content.redactions` (exp5). Broken through H1, and through review-then-keep of H2, H3 and M1 strings. |
| 5 Authorship | **Mostly holds** | Thinking and reasoning (all 8 formats), tool arguments and results, `isMeta`, compaction summaries, replays and Codex forks, and subagent prompts with lineage present are all excluded (code plus `test/content-ingest.test.ts`). Broken by M2 and L2. |
| 6 Veto and API | **Holds** | Hide removes the candidate and any containing candidate. A replayed keep returns 409 and a replayed reveal 404. List responses carry no text. Probes: `Host: localhost` → 403; rebinding host → 403; another loopback port as `Origin` → 403; `Origin: null` → 403; `Sec-Fetch-Site: same-site` → 403; `text/plain` → 415; no bearer → 401; `X-Forwarded-Host` → 403 (exp5). Handlers are synchronous after the body is parsed, so there is no interleaving. Forget during a content scan cancels it. See L3 for scope. |
| 7 Share card | **Holds** | `share.ts` reads only `lexicon` and `lexiconVersion`. The `ShareSource` type makes `private` and `safety` unreferenceable without a cast. Content stats need `selectedContentStatIds`, which no web code sets. Swears need `includeCensoredSwears`, at least 10 hits and at least 3 sessions, and use the censored `shown` forms. |
| 8 DoS | **Bounded, not linear** | Lines over 8 KiB are dropped before redaction. ZWJ storms are capped by `isEmoji`'s 32-character limit. See L1. |
| 9 PRIVACY.md | **Partly accurate** | Accurate: default off, the consent flags, no network, the share opt-ins, default-export stripping, the review-state wording, and the staging and paging caveats. Inaccurate: browser controls, "vetted", the exclusion claim and the list of misses (M3). |

## Observations I did not reproduce

- **Subagent exclusion fails open when lineage is missing.** OpenCode counts `kind === 'user' && !meta?.parent` as the user, so a subagent's task prompt counts if its session row is absent. Cursor relies on `parentComposerId` or a `task-toolu_` prefix. I suggest excluding user-role text when no session metadata exists.
- **Gemini CLI `@file` expansion.** The adapter takes `content ?? parts` verbatim. If a recorded user turn includes the "Content from referenced files" expansion, file contents would count as the user's text. No fixture covers this; it should be checked against a synthetic recording.
- **The session token is the only consent boundary.** `/api/content/consent` cannot tell the user's tab from another holder of the session token, and the bootstrap token passes through the OS opener's argv (already documented). A same-user attacker could read the logs directly, so this is not an escalation, but the threat model should say so.

## Reproducing

```sh
npx tsc -p tsconfig.test.json --outDir production/content-analysis/review/build
node production/content-analysis/review/exp1-redaction.mjs
node production/content-analysis/review/exp1b-letters-paths.mjs
node production/content-analysis/review/exp1c-onedrive.mjs
node production/content-analysis/review/exp2-e2e-cli.mjs <scratch-dir>
node production/content-analysis/review/exp3-authorship.mjs <scratch-dir>
node production/content-analysis/review/exp4-redos.mjs
node production/content-analysis/review/exp4b-phone.mjs
node production/content-analysis/review/exp5-veto-api.mjs <scratch-dir>
node production/content-analysis/review/exp6-validator-interrupt.mjs
```

`exp2` runs the real CLI with `--input` and points `HOME`, `USERPROFILE`, `APPDATA` and `TEMP` at the scratch directory, so discovery cannot reach real logs. Delete `build/` afterwards.

## Ranked list, in brief

1. **H1 (High):** `--include-private-phrases` exports unreviewed candidates labelled "vetted".
2. **H2 (High):** zero-width and soft-hyphen splits bypass all redaction; 7 of 9 key fragments reached the aggregate.
3. **H3 (High):** paths with spaces leak user names, employer names (OneDrive) and project codenames.
4. **M1 (Medium):** letters-only random secrets are never redacted.
5. **M2 (Medium):** Aider headings, Codex `<INSTRUCTIONS>` and early-closed bash output are counted as the user.
6. **M3 (Medium):** PRIVACY.md describes a browser seal and review UI that do not exist, and understates misses.
7. **L1 (Low):** the phone and WRAPPER regexes are super-linear; crafted text can time out the whole scan.
8. **L2 (Low):** interrupt markers become "your phrases".
9. **L3 (Low):** a veto leaves component words, and vetoed strings stay in parent memory until GC.
10. **L4 (Low):** the `rawBytesPersisted: 0` literal appears inside exports that persist phrases.
