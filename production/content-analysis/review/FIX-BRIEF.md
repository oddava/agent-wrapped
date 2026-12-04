# Content mode: privacy fixes (from PRIVACY-REVIEW.md)

Fix every finding in `PRIVACY-REVIEW.md`. Its minimal fixes are the starting point. The decisions below override it where they differ. Phase 2 (open vocabulary) stays blocked from any export until these land and a fresh reviewer re-runs the `exp*.mjs` experiments against the fixed code.

## Decisions

- **H1, export:** only phrases the user **kept** in a review can leave the process.
  - Terminal: `--include-private-phrases` starts an interactive TTY review. It prints the candidate count, then shows one phrase at a time, hidden until the user presses a key. K keeps the phrase, H hides it, and H is the default.
  - Without a TTY the flag is refused with a clear error. There is no unreviewed path.
  - Browser: export includes only phrases kept through the keep/hide API.
  - Remove "vetted" everywhere.
- **H2, format characters:** run NFKC and delete every `\p{Cf}` and variation selector **before** any redaction or classification. Run redaction again on the normalized text. Add the reviewer's zero-width probes to the redaction corpus as regression cases.
- **H3, paths:** before tokenizing, replace any path-like run with the redaction marker. That covers Windows drive paths, UNC paths, `~/` and `/`-rooted POSIX paths, `file://` URLs, and OneDrive or SharePoint folder names, **including segments with spaces**, up to the next quote, newline or sentence end.
  - Separately, open-vocabulary candidates must never include a word that appeared next to a path separator or redaction marker anywhere in the run. Keep a bounded HMAC set of such neighbour words and use it as a veto list.
- **M1, letters-only secrets:** add a rule for letters-only tokens of 16 or more characters with high character entropy or unusual case, and for any `sig=`, `token=`, `key=`, `secret=`, `password=` or `auth=` query or assignment value of any shape.
  - Open-vocabulary words longer than 20 characters are dropped outright.
  - Add the reviewer's 24- and 32-letter probes to the corpus.
- **M2, authorship:** apply the reviewer's three per-adapter fixes (Aider `#### `, case-insensitive WRAPPER plus the tag allowlist, Claude `<bash-*>` and `<local-command-stdout>` rows) with synthetic fixtures.
  - Also close the two unreproduced risks the safe way. Exclude user-role text whenever session lineage is missing (OpenCode, Cursor). Drop Gemini "Content from referenced files" expansions. Add fixtures for both.
- **M3, docs:** PRIVACY.md and PRIVACY_MODEL.md describe only what exists today.
  - The browser seal and phrase review are not in `src/web` yet, so the docs say content mode is terminal-only until the browser UI ships. Expose the browser consent endpoints only once `src/web` has the UI; until then, return 404.
  - List what redaction cannot catch, including the classes in this review.
  - Add the session-token note to the threat model.
- **L1, regex cost:** use the reviewer's regex fixes and add both payloads to the fuzz test.
  - Add a per-message time budget: skip the message and count it in the receipt.
  - **A failure in the content pass must never fail the metadata report.** If content analysis throws or exceeds its total budget, drop `report.content`, add a receipt note, and ship the metadata report.
- **L2:** exclude harness interrupt markers ("[Request interrupted by user…]" and the same marker in other harnesses).
- **L3:** hiding a phrase also hides its component words wherever they appear as candidates. Drop references to vetoed strings immediately, and don't keep them in parent-process structures.
- **L4:** keep `rawBytesPersisted` in the schema, but back it with a test that hooks `fs` write APIs during the content pass and asserts zero bytes. Rename its receipt description to "declared and tested", not "measured".

## Done means

- Every `exp*.mjs` reproduction in this folder now fails to leak or to slow the scan; record the before and after for each.
- `npm run typecheck` and `npm test` pass.
- The redaction floors hold or improve, and the new regression probes are included.
- The metadata-mode output stays byte-identical, checked against the golden hashes from the perf pass.
- `FIXES.md` maps each finding to its change and its evidence.
