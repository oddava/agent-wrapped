# Content mode: fix round 2 (from RE-REVIEW.md)

Fix everything in `RE-REVIEW.md`, R1 through R9, I1, I2, and the partial closes of H3, M2 and M3. Where the review's suggestions differ from the decisions below, the decisions win.

## Decisions

- **R1, review input:**
  - Run the review on the terminal's alternate screen buffer (`ESC[?1049h` / `ESC[?1049l`), so revealed terms never stay in scrollback.
  - Space or Enter reveals; K keeps; H hides. Hide is the default.
  - After each reveal, flush pending input and ignore keys for 300 ms. Held or auto-repeated keys must never keep a term.
  - Restore the terminal (raw mode off, main screen buffer) on every exit path: done, Ctrl+C, SIGTERM, an error, end of stdin, and parent death. The worker ends the review when the parent disconnects or the IPC closes.
  - Tests: a held K keeps 0 terms; a piped `k\nk\nk` is refused or keeps 0; an orphaned worker exits.
- **R2 and H3, neighbour veto:**
  - Learn every token of every path segment, split on `-`, `_`, `.` and camelCase.
  - Also learn file names, hostnames, email local parts, the project and session folder names that metadata already knows, and path tokens found in tool arguments. Tool arguments are read only to feed this veto set; they are kept as keyed HMACs and nothing else, never counted and never stored.
  - Size the set so eviction can't re-admit a term within one run. If it must evict, it stops accepting new phrase candidates instead. That fails closed.
- **R3:** remove every `\p{Default_Ignorable_Code_Point}`, including U+034F and the Hangul fillers, outside complete standard emoji sequences, before any redaction.
- **R4:** quoted-value redaction handles every quote pair, typographic quotes included. Add the keywords `pw`, `pwd`, `pin`, `passcode` and `passphrase`, and the pattern "password/pin for X is …". Add the word for "password" in each language the prototype lexicons cover.
- **R5:** redact email addresses that contain non-ASCII characters.
- **R6 and M2:** fix the Aider case where a reply's first line is a `#### ` heading, using a synthetic fixture.
- **R7:** fold skin-tone modifiers to the base emoji in every output. Keep flag sequences and per-script counts local only, like `safety`: they stay out of the default export, the share card and `/api/report` share projections.
- **R8:** keep the fail-closed behaviour. Document it in PRIVACY.md: an injected agent message can only hide phrases, never reveal them. Put the skip counts in the receipt.
- **R9:** a Ctrl+C during the scan cleans up the staged database copies. Add a test that sends the signal to a child process.
- **I1:** add backstops that recognise the known injected texts by their content.
- **I2:** when content consent was given but the content pass failed, the main-event line must not say "We didn't look". Use the copy bank's fallback or a neutral line, without writing new jokes. Check `production/narrative/content/copybank-content.json` for a suitable beat and say which one you picked.
- **M3 and the docs:** correct every inaccuracy the review lists. Describe exactly what the default export contains, and add the new classes of miss and the Ctrl+C caveat.

## Rules

- **Machine load:** one heavy job at a time on this shared, overloaded laptop. `npm test` includes a packed Chromium test, so run it only once, at the very end, and as the only heavy job. No timing measurements beyond relative comparisons within one process. Close everything you start.
- **Data:** synthetic data only. Never read the real agent logs.
- **Unchanged outputs:** metadata-mode output stays byte-identical (golden hashes from the perf benchmark). The redaction floors hold.
- **Experiments:** re-run the review2 probes (`p*.mjs`) and the review1 experiments before and after the fixes.

## Done means

- `FIXES-2.md` in this folder maps each finding to its change, its evidence and its tests.
- `npm run typecheck` and `npm test` pass.
- The remaining item is a manual terminal check by the owner, written as a short, exact script for them to follow in `MANUAL-CHECK.md`: what to run, what to press, and what they should and should not see. Use a synthetic input directory, never their real logs.
