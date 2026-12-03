# `coauthored` — Privacy & Security Model

> *"Recorders are read in place. Contents are not copied off this machine. No network requests are made. The resulting report is a file you own and may destroy."*

---

## 1. Non-Negotiable Privacy Guarantees

1. **100% Local Processing, Zero External Network Traffic at Runtime:**
   - Once installed (or running from cache via `npx --offline`), `coauthored` initiates **zero** outbound network requests: no telemetry, no analytics, no crash reporting, no font CDN fetches, no external pricing fetches, and no cloud sharing links.
   - Enforced structurally by zero network client code in Zone 1 and a deny-by-default HTTP Content Security Policy (`default-src 'self'; connect-src 'self'; font-src 'self'; img-src 'self' data: blob:; form-action 'none'; frame-ancestors 'none'`) in Zone 2.
2. **Metadata-Only Ingestion (Raw Text Never Read or Stored):**
   - `coauthored` **never** reads, indexes, searches, or retains: prompt text, assistant code/prose, tool arguments, tool output, diffs, file contents, environment variables, API keys, OAuth tokens, or git commit messages.
   - Only structured telemetry metadata crosses into the local analytics engine: timestamps, token counters, model IDs, coarse tool families (`investigate`, `modify`, `execute`, `delegate`, `research`, `plan`, `integrate`, `other`), error booleans, compaction markers, and subagent linkage.
   - Project directories are grouped internally via per-run salted `HMAC-SHA256` (so unkeyed dictionary guessing is impossible) and converted strictly into counts before the HMAC key is discarded.
3. **Consent Before Content Reads:**
   - Discovery enumerates only bounded default harness roots using directory/file `stat` metadata.
   - No session file or SQLite database is opened for content reading until the user explicitly confirms the approved candidate list (tearing the Chain-of-Custody seal in the browser, typing `RELEASE` in `--terminal`, or passing `--confirm` in non-interactive automation).
4. **Zero Live Source Mutation or Locking:**
   - JSONL/JSON files are opened read-only with symlink/junction rejection and byte-bounded streaming parsers.
   - SQLite databases (OpenCode, Cursor) are **never** attached to directly at their live paths. Approved files (and matched `-wal` sidecars) are byte-copied into a run-private temporary directory (`0700`/`0600`) after quiescence checks, opened with `readOnly: true`, `allowExtension: false`, `enableDefensive(true)`, `query_only = ON`, `trusted_schema = OFF`, and a `setAuthorizer` allowlist that explicitly excludes credential/auth tables. Staging directories are deleted immediately on completion, cancellation, or exit.
5. **Hardened Loopback Server:**
   - Binds strictly to `127.0.0.1` on an ephemeral OS-chosen port (`exclusive: true`).
   - Enforces exact raw `Host` header validation (`headersDistinct`) to defeat DNS rebinding.
   - All API endpoints are `POST`-only JSON requiring exact `Origin`, `Sec-Fetch-Site: same-origin`, zero CORS, and a memory-held session bearer exchanged from a single-use 32-byte `#token=...` URL fragment immediately removed via `history.replaceState`.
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
2. **Inspect the exact JSON payload ever handed to the UI (no HTTP server started):**
   ```bash
   npx coauthored --inspect-report
   ```
3. **Verify zero external network activity in your browser:**
   - Launch `npx coauthored`, open DevTools → **Network** (enable *Preserve log*), confirm every request hits `http://127.0.0.1:<port>` only, inspect the `Content-Security-Policy` response header, and open the **Data Receipt** drawer on Plate 09 to view the exact raw JSON response received by the browser.
4. **Test fully offline:**
   - Disconnect Wi-Fi / disable external egress and run `npx --offline coauthored --demo` (or your cached install against local logs). Every font, visualization, audio synth, PNG renderer, and SVG plotter export works 100% offline.
