# Privacy & Security Model (`coauthored`)

> *"Recorders are read in place. Contents are not copied off this machine. No network requests are made. The resulting report is a file you own and may destroy."*

`coauthored` is designed so you can **verify** its privacy guarantees directly rather than taking them on faith.

## 1. Two-Zone Architectural Privacy Boundary

- **Zone 1 (Isolated Ingestion Subprocess — `src/ingest/worker.ts`):**
  - Spawned with a minimal allowlisted environment and empty `execArgv` (no inherited preloads or inspector flags).
  - Opens ONLY user-approved source locations read-only.
  - Rejects symlinks, junctions, non-regular files, and paths outside canonical allowlisted roots.
  - Extracts strictly structured telemetry metadata (`NormalizedSession`, `NormalizedHumanPrompt`, `NormalizedAgentRequest`, `NormalizedToolCall`, `NormalizedCompaction`, `NormalizedInterrupt`).
  - **Metadata mode is the default.** The worker parses source records that may contain text. It never extracts, stores or transmits the prompt and reply text in this mode. It reads structured fields used for metadata such as timestamps, token counts and tool status.
  - **Optional word counting.** Only after an explicit choice (in the browser, the "Start with word stats" button, which is never pre-selected and never the Enter key's default; in the terminal, `--content` and typing `COUNT`), the worker counts words, phrases, style and emoji from recovered prompt and reply prose in memory. Adapters exclude recognized tool material, file expansions, private reasoning, compact summaries, replays and subagent instructions. Authorship depends on the record formats and their available lineage.
  - Groups project directories internally using `HMAC-SHA256` with a fresh random 32-byte key per run, converts groupings strictly to counts, and zeroes the key before exiting.
- **Zone 2 (Hardened Loopback Server & Static Web UI — `src/cli/server.ts`, `src/web/`):**
  - Receives a schema-validated `WrappedReport` DTO (`validateWrappedReport`) containing aggregated metrics and a `PrivacyReceipt` keyed by opaque run-scoped IDs (`rec_01`).
  - Raw local filesystem paths are kept in a terminal-only ledger (`--dry-run` / `--privacy-receipt`) and are **never** serialized over HTTP or included in browser responses or share plates.

## Optional content chapters

- Word counting is asked for once, in the same click that starts the scan. In the browser the source screen offers two equal buttons, "Start with word stats" and "Start without"; neither is pre-selected and pressing Enter never picks the first. The choice travels with that one scan request (`countWords`, required and strictly boolean) and is never remembered. In the terminal, pass `--content` and type `COUNT` after releasing the metadata plan; for automation, use `--confirm --content --confirm-content`. In the browser you get word stats only: phrase candidates are reviewed in the terminal (below), never sent to the local server or the page.
- **The default JSON export after content consent** (`--inspect-report` or `--export-json`, no review) adds a `content` chapter to the metadata report. It contains:
  - the version of the shipped word lists, and per category the totals, prompt and session counts, 24 hour-of-day and 12 month counts, and the top matched list terms;
  - prompt style numbers (prompt and word counts, one-word prompts and the most common one, length buckets, longest prompt and its month, lowercase, question, caps and exclamation shares, a code-share estimate, stack-trace lines);
  - the top 10 emoji for you and for your agents, with skin tones folded to the base emoji and flags left out;
  - combinations of those counts (peak hours, please per month, thanks before and after long prompts, apologies, streaks, the agents' most common list opener, per-harness catchphrase counts);
  - a receipt: fields read and never read, records and characters seen, skip counts, sketch sizes and the gates.
- **What stays out of every export:**
  - phrase candidates (unless you keep some, below);
  - safety and redaction counts;
  - flag emoji, the per-script word mix and the languages of thank-yous. These are proxies for nationality, language or identity. They stay in the local report, like safety counts, and never reach a share card.
- **Your phrases.** `--include-private-phrases` requires a TTY and runs a review inside the worker, so candidates never leave it unreviewed.
  - It prints the number of candidates, then switches to the terminal's alternate screen, so a revealed term never stays in the scrollback.
  - Each candidate starts hidden. Space or Enter reveals it; any other key hides it.
  - After a reveal, keys already waiting or pressed within 300 ms are ignored, and each ignored key restarts that window. Then K keeps the term; H, Enter or any other key hides it. Holding or mashing a key never keeps anything.
  - Hiding a phrase also hides every candidate that shares one of its words, except stopwords such as "the", including candidates you already kept. The summary line says how many were removed this way.
  - Ctrl+C, the end of input, a closed terminal, SIGTERM, or the parent process dying all end the review, restore the terminal, and keep nothing.
  - Only kept candidates are exported. Share cards can include selected curated counts. Censored swear counts require an additional opt-in.
- The receipt's `rawBytesPersisted: 0` is declared and tested for the content pass. An explicit export writes the fields you chose to keep. Existing private SQLite staging makes temporary copies of approved database files. JavaScript strings are released for collection. The OS may page memory to disk or capture it in a crash dump.
- **What redaction removes.** Text is NFKC-normalized. Format and default-ignorable characters (zero-width, joiners, soft hyphen, BOM, bidi, tags, variation selectors, U+034F, the Hangul fillers, U+2800) are deleted before redaction, except inside complete standard emoji sequences. The following are then redacted:
  - Rooted paths up to the next quote, newline or sentence end, spaces included: drive, UNC, `~/` or `~\`, `./` or `.\`, `../` or `..\`, `%VAR%\`, `/`, `file://`, and OneDrive or SharePoint folders.
  - Letters-only tokens of 16 or more characters with high entropy or mixed case.
  - Any `sig=`, `token=`, `key=`, `secret=`, `password=` or `auth=` value.
  - The value after a secret keyword (password, passphrase, passcode, pin, pw, pwd, token, secret, API key …), including "the password for prod is …". A value in any common quote pair, typographic and CJK included, is taken whole.
  - Recovery and seed phrases, through the end of the sentence.
  - The word for "password" in French, German, Spanish, Italian, Portuguese, Russian, Chinese, Japanese, Korean, Turkish, Polish and Dutch, with the value after it.
  - Email addresses, including non-ASCII ones.
- **The phrase veto.** A word can never become a phrase candidate if it appeared anywhere in the run inside an identifier:
  - any token of a path segment (split on `-`, `_`, `.` and camelCase), and spaced folder names between separators;
  - the words of a redacted path, file name, host, email or URL, and words glued to an emoji;
  - a word right next to a separator, `@` or redaction marker;
  - the project and session folder names the metadata already knows;
  - path, file and host words in tool arguments.

  Tool arguments are read only for this. The veto keeps only keyed HMACs of the words, for one run, and never evicts. If the set fills up, no phrase candidates are offered that run.
- **Redaction and frequency gates still miss:**
  - names, project nicknames and employer names typed as ordinary words, outside any identifier;
  - folder names written without any separator ("the quokka billing folder");
  - names in scripts without capital letters (for example a Japanese or Chinese name), which the proper-noun filter cannot see;
  - addresses, and secrets that are short (under 16 letters), low-entropy or ordinary words, with no keyword next to them ("pass is …", "passwd velvetotter", "login with velvetotter as the password");
  - secrets split by visible characters (spaces, punctuation, a keycap or other emoji) or disguised with look-alike letters from another script;
  - sync-folder layouts other than OneDrive and SharePoint.
- **Over-redaction and over-veto are the accepted failures.** Long ordinary words can be redacted (for example "acknowledgements"), and ordinary words next to agent inline code or a redacted value can be vetoed. Both only lose a count. Counts reflect recovered records and may include pasted or quoted prose, or harness material without recognizable boundaries. Review candidates before keeping them. English lexicons are enabled. Other lexicons are available through an internal preview option.
- **Budgets fail closed.** A message over the text-analysis budget (250 ms, or 4,096 prose tokens) is skipped, and the skip is counted in the receipt (`timeBudgetMessagesSkipped`, `tokenLimitMessagesSkipped`).
  - A skipped message could have held veto words, so a single skip also switches off phrase candidates for that run. The receipt then carries `phraseCandidatesSuppressed: true`, and the terminal review says so.
  - This works for agent replies too, so text an agent echoes, including after a prompt injection, can empty or shrink "your phrases". It can only hide phrases, never reveal or add one.
  - If the content pass fails or runs out of its total budget, export still returns the metadata report with a receipt note, and its main-event line does not claim that nothing was read.

## 2. Read-Only SQLite Snapshot Safety (OpenCode & Cursor)

- `coauthored` **never** connects SQLite directly to a live harness database path.
- Approved SQLite databases (plus matched `-wal` sidecars, omitting `-shm`) are copied as raw byte streams into a parent-owned run-private temporary directory after pre/post `stat` quiescence checks. On POSIX systems, the staging directory and staged files are created with `0700`/`0600` permissions; on Windows NTFS, POSIX mode bits are advisory and isolation relies on the per-user `%TEMP%` directory ACLs. Hot rollback `-journal` files are rejected with `SQLITE_HOT_JOURNAL` rather than attempting recovery.
- Staged copies are opened via Node 24's built-in `node:sqlite` (`DatabaseSync`) with:
  - `readOnly: true`, `allowExtension: false`, `enableDoubleQuotedStringLiterals: false`
  - `enableDefensive(true)`, `PRAGMA query_only = ON`, `PRAGMA trusted_schema = OFF`
  - `setAuthorizer(...)` permitting ONLY `SELECT`/`READ` on explicitly allowlisted conversation metadata tables:
    - **OpenCode:** separate authentication, account, and provider credential tables are blocked at the SQLite authorizer level.
    - **Cursor (`state.vscdb`):** `setAuthorizer(...)` restricts reads to `cursorDiskKV` and `ItemTable`, while SQL `WHERE` key-prefix filtering restricts `ItemTable` queries to AI/composer metadata keys rather than unrelated IDE state keys.
- Temporary staging directories are deleted by the parent CLI process immediately after the worker exits. A synchronous `process.on('exit')` handler covers a normal exit after an error. Node runs no exit handlers when a signal ends the process, so the terminal modes (`--terminal`, `--inspect-report`, `--export-json`, `--content`) also handle Ctrl+C, SIGTERM and SIGHUP: they stop the worker and delete the staging directories, then exit 130. A hard kill (SIGKILL, Task Manager's End task, a power loss or an OS crash) can still leave a staged copy behind in your temp folder until it is cleaned.

## 3. Hardened Localhost HTTP Threat Model

Localhost is **not** assumed safe from hostile browser tabs or local probes:

- **Loopback & DNS Rebinding Defense:** Binds `127.0.0.1` on an ephemeral port (`exclusive: true`) and validates `req.headersDistinct['host']` contains exactly one header matching `127.0.0.1:<port>`. Rejects duplicate Host headers, `localhost`, foreign hosts, absolute-form URLs, and forwarded headers with `403`.
- **Cross-Origin / CSRF Defense:** Zero CORS headers (`OPTIONS` rejected with `405`). Every `/api/*` endpoint is `POST`-only JSON (8 KiB max body) requiring exact `Origin: http://127.0.0.1:<port>` and exact `Sec-Fetch-Site: same-origin`.
- **Token Lifecycle:** A single-use 32-byte CSPRNG bootstrap token (120s TTL) is passed in the URL fragment (`#token=...`, never transmitted in HTTP requests or Referer headers), immediately stripped via `history.replaceState`, and exchanged over `POST /api/session` using `crypto.timingSafeEqual` for an independent 32-byte memory-only session bearer (15 min idle expiry, 60 min hard absolute cap). *Local process caveat:* when `coauthored` auto-launches your browser, the 120s single-use bootstrap URL is passed to the OS opener command and may be briefly visible in local process `argv` to other same-user processes until consumed or expired; pass `--no-open` (or `--terminal`) to avoid launcher `argv` exposure altogether.
- The bearer authorizes loopback requests. Another holder that can meet the request checks can act as the current session. The token cannot prove that a request came from the user's tab or that it reflects a human decision. Same-user processes may already have direct access to the recorder files.
- **Deny-by-Default CSP & Offline Guarantee:**
  ```http
  Content-Security-Policy: default-src 'self'; script-src 'self'; script-src-attr 'none'; style-src 'self'; style-src-attr 'none'; connect-src 'self'; img-src 'self' data: blob:; font-src 'self'; object-src 'none'; frame-ancestors 'none'; frame-src 'none'; worker-src 'none'; media-src 'none'; manifest-src 'none'; base-uri 'none'; form-action 'none'
  ```
  Zero external fonts, scripts, styles, analytics, or network requests occur during execution.

## 4. Privacy-Safe Share Plates

- Exported PNG and plot-ready SVG plates are generated from `ShareCardData` (`src/report/share.ts`) which excludes raw paths, project names/HMACs, receipt rows, and exact session timestamps.
- Exact calendar date ranges (`includeWindowLabel`, including exact dates and half-hour clock times in SVG `<desc>` / `altText`), API list-price equivalent cost, harness names, handle labels, and project counts are **OFF by default** and must be explicitly toggled on by the user. By default, exported share plates emit only coarse year-level phrasing without exact calendar dates.
- SVG exports escape all text and contain zero `<script>`, event handlers, `<foreignObject>`, or external references.

## 5. Independent Verification Checklist

1. `npx coauthored --dry-run` — verify candidate paths with zero content reads.
2. `npx coauthored --inspect-report --confirm` — inspect the report JSON that is safe for default export.
3. Run `npm test` — exercises symlink rejection, SQLite WAL & credential-table authorizer denial, synthetic secret sentinel non-leakage, and all HTTP security invariants (`test/ingest.test.ts`, `test/security-http.test.ts`).
