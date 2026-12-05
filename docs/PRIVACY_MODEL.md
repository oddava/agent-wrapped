# `coauthored` — Privacy & Security Model

> *"Recorders are read in place. Contents are not copied off this machine. No network requests are made. The resulting report is a file you own and may destroy."*

---

## 1. Non-Negotiable Privacy Guarantees

1. **100% Local Processing, Zero External Network Traffic at Runtime:**
   - Once installed (or running from cache via `npx --offline`), `coauthored` initiates **zero** outbound network requests: no telemetry, no analytics, no crash reporting, no font CDN fetches, no external pricing fetches, and no cloud sharing links.
   - Enforced structurally by zero network client code in Zone 1 and a deny-by-default HTTP Content Security Policy (`default-src 'self'; connect-src 'self'; font-src 'self'; img-src 'self' data: blob:; form-action 'none'; frame-ancestors 'none'`) in Zone 2.
2. **Metadata-Only Ingestion by Default:**
   - Source records may contain prompt and reply text when the worker parses them. In metadata mode, it never extracts, stores or transmits that text. Tool results can supply status flags. Credentials, tool arguments and source files are excluded from analysis.
   - Only structured telemetry metadata crosses into the local analytics engine: timestamps, token counters, model IDs, coarse tool families (`investigate`, `modify`, `execute`, `delegate`, `research`, `plan`, `integrate`, `other`), error booleans, compaction markers, and subagent linkage.
   - Project directories are grouped internally via per-run salted `HMAC-SHA256` (so unkeyed dictionary guessing is impossible) and converted strictly into counts before the HMAC key is discarded.
3. **Separate Consent for Source Access and Word Counting:**
   - Discovery enumerates only bounded default harness roots using directory/file `stat` metadata.
   - No session file or SQLite database is opened for content reading until the user explicitly confirms the approved candidate list (tearing the Chain-of-Custody seal in the browser, typing `RELEASE` in `--terminal`, or passing `--confirm` in non-interactive automation).
   - In the browser, word counting is on by default (the "Unwrap" button); "Skip word stats" starts a metadata-only scan. Counting happens in memory in the worker; only counts reach the page. In the terminal it defaults off. An independent `COUNT` prompt or the pair `--content --confirm-content` enables it after metadata consent. Browser content endpoints return 404.
   - Zone 1 analyzes recovered prompt and assistant prose locally. It sends a validated aggregate of allowlisted lexicon terms, emoji and numbers. Only individually kept phrases cross IPC for export. Short-lived text buffers support formats that reconcile patches, snapshots or authorship before analysis.
   - `--include-private-phrases` requires a TTY. The review runs inside the worker, so unreviewed candidates never cross IPC.
     - The count prints first; the review runs on the alternate screen buffer, so revealed terms do not stay in the scrollback.
     - Space or Enter reveals a candidate; any other key hides it. After a reveal, keys already waiting or pressed within 300 ms are ignored, and each ignored key restarts that window; then K keeps the term and any other key hides it. A held or repeating key never keeps anything.
     - A hide also removes every candidate sharing one of its non-stopword words, including ones already kept; the summary line says how many.
     - Ctrl+C, end of input, a closed terminal, SIGTERM or the parent's death end the review and restore the terminal.
   - **Default JSON after content consent** holds the lexicon counts (totals, prompts, sessions, hour-of-day and month series, top list terms), prompt-style numbers, the top 10 emoji per role (skin tones folded, flags removed), combinations of those counts, and a receipt. It strips phrase candidates, safety and redaction counts, flag emoji, the per-script word mix and the languages of thank-yous. Those stay in the local report. Share data is limited to selected curated lexicon counts, with an extra opt-in for censored swears.
   - The content pass receipt declares zero raw bytes written, and a filesystem write-hook test checks that declaration. Explicit exports can write kept phrases. Existing SQLite staging copies approved database files. Worker strings are released for collection, and the OS may page them or capture them in a crash dump.
   - Before redaction, text is NFKC-normalized and format and default-ignorable characters (including U+034F, the Hangul fillers and U+2800) are deleted, complete standard emoji sequences excepted. The following are redacted:
     - rooted paths (including `.\`, `..\`, `~\` and `%VAR%\`) through spaces to the next quote, newline or sentence end;
     - letters-only secrets of 16 or more characters, and `sig=`, `token=`, `key=`, `secret=`, `password=` and `auth=` values;
     - values after secret keywords (including pw, pin, passcode, passphrase, and "password for X is"), quoted values in any quote pair taken whole;
     - recovery and seed phrases;
     - the word for "password" in the twelve lexicon languages, with its value;
     - Unicode email addresses.
   - Words over 20 characters never become phrase candidates. Neither does any word that appeared anywhere in the run inside an identifier: every token of a path segment, spaced folder names between separators, the words of redacted paths, file names, hosts, emails and URLs, words glued to an emoji, words next to a separator, `@` or redaction marker, session and project folder names, and path words in tool arguments. Tool arguments are read for this purpose only, as keyed HMACs, never counted. The set never evicts; if it fills, no candidates are offered that run.
   - Redaction still misses: names, codenames and employer names typed as ordinary words outside any identifier; folder names written without separators; names in caseless scripts; addresses; short, low-entropy or dictionary-word secrets without a keyword next to them; secrets split by visible characters or written with look-alike letters from another script; and sync-folder layouts other than OneDrive and SharePoint. That is why phrases need a human keep.
   - Authorship depends on recognizable harness markers and available lineage. User-role text is dropped when session lineage is missing (OpenCode, Cursor), as are Gemini "Content from referenced files" expansions, Aider `#### ` lines that lack Aider's two-space line break (headings in replies), Claude bash and local-command rows, harness interrupt markers, harness tags in any letter case, and five known injected harness texts recognized by their opening words (compaction and skill bodies, the local-command caveat, the Codex compaction bridge, the Gemini setup context).
   - Budgets fail closed. A message over 250 ms or 4,096 prose tokens is skipped and counted in the receipt, and phrase candidates are switched off for the run (`phraseCandidatesSuppressed`), because the skipped text could have held veto words. An agent message, including one shaped by prompt injection, can therefore only hide phrases, never reveal one. A content failure or expired total budget leaves a metadata report with a receipt note and a main-event line that does not claim nothing was read.
4. **Zero Live Source Mutation or Locking:**
   - JSONL/JSON files are opened read-only with symlink/junction rejection and byte-bounded streaming parsers.
   - SQLite databases (OpenCode, Cursor) are **never** attached to directly at their live paths. Approved files (and matched `-wal` sidecars) are byte-copied into a run-private temporary directory (`0700`/`0600`) after quiescence checks, opened with `readOnly: true`, `allowExtension: false`, `enableDefensive(true)`, `query_only = ON`, `trusted_schema = OFF`, and a `setAuthorizer` allowlist that explicitly excludes credential/auth tables. Staging directories are deleted on completion, cancellation and normal exit, and the terminal modes also delete them on Ctrl+C, SIGTERM and SIGHUP before exiting 130. A hard kill (SIGKILL, End task, a crash) can leave a staged copy in the temp folder.
5. **Hardened Loopback Server:**
   - Binds strictly to `127.0.0.1` on an ephemeral OS-chosen port (`exclusive: true`).
   - Enforces exact raw `Host` header validation (`headersDistinct`) to defeat DNS rebinding.
   - All API endpoints are `POST`-only JSON requiring exact `Origin`, `Sec-Fetch-Site: same-origin`, zero CORS, and a memory-held session bearer exchanged from a single-use 32-byte `#token=...` URL fragment immediately removed via `history.replaceState`.
   - The bearer authorizes the session. Its holder can act as that session if the other request checks pass. It does not prove a specific tab or a human consent action. The OS opener may briefly expose the bootstrap URL in same-user process arguments, and same-user processes may already be able to read the source logs.
   - Raw local file paths are **never** sent to the browser; the browser sees only opaque `candidateId`s (`rec_01`). Exact paths can be inspected locally in the terminal via `--dry-run` or `--privacy-receipt`.
6. **Privacy-Safe Share Plates by Default:**
   - Exported PNG/SVG Share Plates contain only the generative Helicorder trace, deterministic registration/docket, Probable Cause, Archetype, and up to 3 user-chosen stats.
   - API-equivalent cost, exact dates, harness names, and project counts are **OFF by default** on share plates.
   - Raw paths, project names, and receipt details can never appear on share plates.

---

## 2. Verify Privacy Yourself in 30 Seconds

1. **Inspect what would be read (zero content reads):**
   ```bash
   npx coauthored --dry-run
   ```
2. **Inspect default-export JSON without starting an HTTP server:**
   ```bash
   npx coauthored --inspect-report --confirm
   ```
3. **Verify zero external network activity in your browser:**
   - Launch `npx coauthored`, open DevTools → **Network** (enable *Preserve log*), confirm every request hits `http://127.0.0.1:<port>` only, inspect the `Content-Security-Policy` response header, and open the **Data Receipt** drawer on Plate 09 to view the exact raw JSON response received by the browser.
4. **Test fully offline:**
   - Disconnect Wi-Fi / disable external egress and run `npx --offline coauthored --demo` (or your cached install against local logs). Every font, visualization, audio synth, PNG renderer, and SVG plotter export works 100% offline.
