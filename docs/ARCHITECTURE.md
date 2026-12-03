# `coauthored` — Technical Architecture Specification

> **Status:** Authoritative v1 Specification (2026-12-03)
> **Runtime Floor:** Node.js `>=24.15.0` (LTS, built-in `node:sqlite` with `setAuthorizer` & `enableDefensive`)

---

## 1. Core Architectural Invariants

1. **Zero npm runtime dependencies & zero lifecycle/install scripts.**
   - Published CLI (`dist/cli/`) uses exclusively Node 24 built-in modules: `node:http`, `node:fs`, `node:path`, `node:crypto`, `node:child_process`, `node:readline`, `node:util`, `node:sqlite`, `node:url`, `node:os`.
   - Frontend (`dist/web/`) is prebuilt with Vite + React 19 + bundled OFL WOFF2 fonts — zero CDN requests, zero runtime npm packages, zero `node-gyp` native builds on Windows/macOS/Linux/WSL.
2. **Two-Zone Process Isolation:**
   - **Zone 1 (`src/ingest/` + `src/analytics/` running in a dedicated child worker process):** Holds read-only filesystem access ONLY to user-approved candidates. Performs streaming JSONL parsing, private SQLite snapshot staging, deduplication, normalization, analytics computation, and narrative/archetype assembly. Raw records, file paths, and per-run HMAC keys are destroyed when Zone 1 exits.
   - **Zone 2 (`src/cli/server.ts` + `src/web/`):** Receives ONLY a schema-validated `WrappedReport` DTO (browser-safe aggregates + `PrivacyReceipt` keyed by opaque source IDs) and a separate terminal-only `TerminalSourceLedger` (never exposed over HTTP).
3. **Read-Only Non-Interference:**
   - Never writes to, locks, checkpoints, or mutates any harness directory or file.
   - SQLite stores (OpenCode, Cursor) are NEVER opened directly at their live paths. Source main + matched `-wal` files are copied as raw byte streams into a run-private temp directory (`0700`/`0600`) with before/after stat quiescence checks, opened with `new DatabaseSync(stagedPath, { readOnly: true, allowExtension: false, enableDoubleQuotedStringLiterals: false })`, `enableDefensive(true)`, `PRAGMA query_only = ON`, `PRAGMA trusted_schema = OFF`, and `setAuthorizer(...)` allowlisting strictly `SQLITE_SELECT` / `SQLITE_READ` on permitted tables/columns!

---

## 2. Package & Directory Layout

Single package, single lockfile, strict unidirectional imports:

```text
src/
  report/              # Pure shared TypeScript contracts, runtime validators, copy linter, share projection
    types.ts           # DiscoveryPlan, WrappedReport, PrivacyReceipt, ShareCardData, CapabilityMatrix
    validators.ts      # Strict allowlist schema validators (zero prototype pollution)
    copy-lint.ts       # Enforces banned vocabulary, exclamation-mark budget, epistemic rules
    share.ts           # Deterministic ShareCardData projection (strips cost/dates/projects by default)
  ingest/              # Zone 1: discovery, safe file/SQLite readers, harness adapters, normalization
    types.ts           # NormalizedEvent, NormalizedSession, AdapterCapabilities, HarnessAdapter
    safe-fs.ts         # Containment checks, symlink/reparse rejection, bounded streaming JSONL reader
    sqlite-stage.ts    # Quiescent byte-stream copy (main + matched -wal), DatabaseSync authorizer hardening
    discovery.ts       # Bounded default root discovery across macOS/Linux/Windows/WSL + --input support
    adapters/
      claude-code.ts   # Tier 1: JSONL projects + subagents, (msgId, reqId) dedupe, compact_boundary
      codex-cli.ts     # Tier 1: rollout JSONL, token_usage_record + legacy cumulative delta reducer, forks
      opencode.ts      # Tier 1: SQLite v1/v2 + legacy JSON, WAL snapshot, auth table exclusion
      gemini-cli.ts    # Tier 1: JSON + JSONL mutations ($set/$patch/$rewindTo), subagents, thoughts
      cursor-ide.ts    # Tier 2: state.vscdb cursorDiskKV/ItemTable activity + selective tokens
      cline-roo.ts     # Tier 2: VS Code globalStorage tasks, api_req_started/finished pairing
      pi-agent.ts      # Tier 2: ~/.pi/agent/sessions JSONL tree + full usage
      aider.ts         # Tier 2: explicit .aider.chat.history.md / --analytics-log JSONL
      index.ts         # Adapter registry
    worker.ts          # Isolated Zone 1 child process entry point (strict tagged IPC)
  analytics/           # Pure deterministic analytics, pricing, insights, archetypes, narrative assembly
    pricing.ts         # Versioned 2025-2026 offline API-equivalent catalog (decimal micro-dollar math)
    models.ts          # Model family/version normalization, context window table, release dates
    anchors.ts         # Verified physical/book/RFC reference token constants
    time.ts            # IANA timezone bucketing, 04:00 day boundary, 10-min active spans, parallelism
    insights.ts        # All 20 signature insights + 6 micro-winks + statistical tests (Mann-Whitney, permutation)
    archetypes.ts      # 10 deterministic archetypes + 5 chronotypes + Rookie Card + Free Radical + evidence
    helicorder.ts      # 365-day (or Captured Window) 5-min bucketed trace matrix & event markers
    fdr.ts             # 5-channel FDR weekly/daily series + Main Event EKG + metadata-only CVR transcript
    probable-cause.ts  # Deterministic deadpan Probable Cause + Safety Recommendations generator
    report-builder.ts  # Assembles validated WrappedReport + adaptive chapter collapsing
    demo-fixtures.ts   # 5 rich synthetic developer profiles (night-owl, polyglot, starter, specialist, partial)
  cli/                 # Zone 2: CLI args, terminal consent/renderer, browser launcher, hardened HTTP server
    index.ts           # Entry point (`#!/usr/bin/env node`), Node >=24.15.0 check, arg dispatch
    server.ts          # Ephemeral 127.0.0.1 HTTP server, Host/Origin/Sec-Fetch-Site/CSP/Bearer auth
    browser.ts         # Safe OS/WSL browser opener (no shell interpolation)
    terminal.ts        # --dry-run, --terminal, --inspect-report, --export-json, typeset archival CLI output
  web/                 # Prebuilt Vite + React 19 Flight Recorder UI (imports ONLY src/report/* + local assets)
    main.tsx           # Bootstrap token exchange (#token -> POST /api/session) + app mount
    demo-main.tsx      # Static public demo entry point (zero server, profile switcher)
    App.tsx            # Scene router, keyboard nav (←/→/Space/G/S/E), reduced motion, grid overlay
    audio/             # < 5 KB synthesized Web Audio engine (off by default)
    components/        # TitleBlock, EvidenceSeal, StripChartReadout, HelicorderSvg, FdrPlotSvg,
                       # MainEventEkg, ToolRadarSvg, ModelRiverSvg, ThreePilesVisual,
                       # SharePlateStudio, DataReceiptDrawer, Colophon, EpistemicBadge
    export/            # Deterministic Canvas PNG (2x high-DPI) + plot-ready Single-Stroke SVG + Hershey strokes
    styles/            # Archival paper CSS tokens, modular 1.333 scale, 12-col ISO grid, print stylesheet
    assets/fonts/      # Bundled OFL WOFF2 fonts + LICENSE files
test/                  # node:test suites (parsers, dedupe, SQLite WAL, security HTTP, analytics, copy-lint, packed CLI)
```

---

## 3. Hardened Localhost HTTP Contract

- **Bind:** `127.0.0.1`, port `0` (ephemeral, `exclusive: true`) unless `--port <n>` given.
- **Authority Check:** Inspect raw `req.headersDistinct['host']`. Must contain **exactly one** header matching `127.0.0.1:<boundPort>`. Reject everything else with `403` before routing. Reject absolute-form URLs and forwarded headers.
- **Bootstrap Handshake:**
  1. Server mints a 32-byte CSPRNG `bootstrapToken` (single-use, 120s TTL) and opens `http://127.0.0.1:<port>/#token=<base64url>`.
  2. Static shell (`GET /`) contains no private data. External same-origin JS reads `location.hash`, immediately strips it via `history.replaceState(null, '', '/')`, and calls `POST /api/session` with `Authorization: Bearer <bootstrapToken>`.
  3. Server compares via `crypto.timingSafeEqual`, atomically consumes the bootstrap token, and returns a fresh 32-byte `sessionToken` (`Cache-Control: no-store`) kept strictly in JS memory.
- **API Endpoints (ALL `POST`, `Content-Type: application/json`, max 8 KiB body, `Authorization: Bearer <sessionToken>`, exact `Origin: http://127.0.0.1:<port>`, `Sec-Fetch-Site: same-origin`, zero CORS headers):**
  - `POST /api/session` — bootstrap token exchange -> `{ sessionToken, mode, initialPlan }`
  - `POST /api/scan` — user confirms selected opaque `candidateIds[]` + `investigatorInitials?` + `year` + `timezone` -> starts Zone 1 worker (idempotent if active)
  - `POST /api/status` — returns finite `{ state, progress: { harness, filesDone, filesTotal, eventsProcessed } }`
  - `POST /api/report` — returns validated `WrappedReport` JSON (409 before scan completes)
  - `POST /api/cancel` — aborts active Zone 1 worker & cleans staging temp dir
  - `POST /api/close` — clears in-memory state, revokes session, shuts down server cleanly
- **Security Headers on ALL Responses:**
  ```http
  Content-Security-Policy: default-src 'self'; script-src 'self'; script-src-attr 'none'; style-src 'self'; style-src-attr 'none'; connect-src 'self'; img-src 'self' data: blob:; font-src 'self'; object-src 'none'; frame-ancestors 'none'; frame-src 'none'; worker-src 'none'; media-src 'none'; manifest-src 'none'; base-uri 'none'; form-action 'none'
  Referrer-Policy: no-referrer
  Cross-Origin-Opener-Policy: same-origin
  Cross-Origin-Resource-Policy: same-origin
  X-Content-Type-Options: nosniff
  X-Frame-Options: DENY
  X-DNS-Prefetch-Control: off
  Permissions-Policy: camera=(), microphone=(), geolocation=(), payment=(), usb=()
  Cache-Control: no-store
  ```
- **Lifecycle Expiry:** Unclaimed bootstrap expires in 120s; idle session expires in 15 min; hard absolute cap 60 min; `SIGINT`/`SIGTERM` cleans up staged SQLite temp dirs immediately.

---

## 4. Packaging & Distribution Hygiene

- `package.json` `files`: `["dist/cli", "dist/web", "README.md", "LICENSE", "PRIVACY.md", "THIRD_PARTY_LICENSES.md"]`.
- `dependencies`: `{}` (empty!).
- `bin`: `{ "coauthored": "./dist/cli/index.js" }`.
- `engines`: `{ "node": ">=24.15.0" }`.
- Verified via `npm pack` + clean-room install (`npm install --ignore-scripts --offline`) in a fresh temporary directory outside the repo!
