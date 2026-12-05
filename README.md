# `coauthored`

**Your 2026 Coding Wrapped — 100% local, privacy-first, and zero-config.**

![Three Coauthored share cards: a blue Twilight Nomad, a pink Nocturnal Conductor and a yellow Daylight Archaeologist, each with its character on a 2026 podium and stat tiles](docs/images/coauthored-cards.png)

<sub>Share cards from the built-in demo profiles (fictional data).</sub>

Run one command. Tap through your year with AI coding agents as a minimal, kinetic, full-screen story with bold color worlds, interactive reveals, honest receipts, and share-ready posters — **offline-capable, zero accounts, zero API keys, zero uploads.**

```bash
npx coauthored
```

Want to try it right now on realistic fictional telemetry without touching any local files?

```bash
npx coauthored --demo
```

---

## Why `coauthored`?

Most "AI Wrapped" tools either upload your history to a server for a share link or dump token totals into a generic analytics dashboard.

`coauthored` takes a different path:

- **One command, zero config:** Discovers supported coding harnesses across macOS, Linux, Windows, and WSL using read-only metadata `stat` checks, asks for explicit consent, and launches a hardened local Story UI on `127.0.0.1`.
- **Privacy is architectural, not a promise:** Raw prompts, assistant code, diffs, tool arguments, credentials, and raw file paths never cross the ingestion boundary. SQLite stores are never locked or opened at live paths — only read-only private snapshots (including matched `-wal` files) with `node:sqlite` hardening.
- **Zero npm runtime dependencies, zero install scripts:** Runs on Node.js `>=24.15.0` using built-in `node:sqlite`, `node:http`, `node:crypto`, and prebuilt bundled OFL fonts (`Bricolage Grotesque`, `Syne`, `Plus Jakarta Sans`, `JetBrains Mono`). Zero `node-gyp`, zero CDN calls, zero telemetry.
- **Honest statistics, never fake hype:** Separates `● Observed` facts, `◐ Estimated` figures (`≈`), and `✦ Interpretation` framing. Detects 30-day log cleanup cliffs honestly (*Captured Window*), never renders absent capabilities as `0`, splits tokens into *Written*, *Read Fresh*, and *Re-read from Cache*, and skips population percentiles we cannot observe.
- **Minimal, kinetic, share-worthy craft:** Full-viewport story slides with distinct color worlds, living SVG motion layers, an interactive "guess your coding clock" quiz, a 3D flip Persona Card, and a 4-colorway Share Card Studio (`9:16` Story, `4:5` Feed, `1:1` Square, `16:9` X) exporting 2× PNG and crisp SVG with privacy-safe defaults.

---

## Supported Coding Harnesses

| Tier | Harness | What is read (metadata only) | Notes |
| --- | --- | --- | --- |
| **Tier 1** | **Claude Code** | `~/.claude/projects/.../*.jsonl` + `subagents/` (`CLAUDE_CONFIG_DIR`) | `(message.id, requestId)` streaming dedupe, `compact_boundary`, 5m/1h cache splits, 30-day retention cliff detection |
| **Tier 1** | **OpenAI Codex CLI** | `~/.codex/sessions/` & `archived_sessions/` (`CODEX_HOME`) | Native `token_usage_record` + legacy cumulative-to-delta baseline reducer, fork replay exclusion |
| **Tier 1** | **OpenCode** | `opencode.db` (`OPENCODE_DB` / XDG) + legacy JSON | Matched main + `-wal` private snapshot, v1/v2 dedupe, auth/credential tables authorizer-blocked |
| **Tier 1** | **Gemini CLI** | `~/.gemini/tmp/*/chats/session-*.{json,jsonl}` (`GEMINI_CLI_HOME`) | Revision folding (`$set`/`$patch`/`$rewindTo`), separate `thoughts` tokens, 30-day cleanup detection |
| **Tier 2** | **Cursor IDE** | `globalStorage/state.vscdb` (`cursorDiskKV` / `ItemTable`) | Private SQLite snapshot, `isSimulatedMsg` exclusion, honest activity-first reporting |
| **Tier 2** | **Cline & Roo Code** | VS Code `globalStorage/.../tasks/*/ui_messages.json` | Paired `api_req_started`/`api_req_finished` and in-place metadata |
| **Tier 2** | **Pi Agent** | `~/.pi/agent/sessions/*.jsonl` (`PI_CODING_AGENT_SESSION_DIR`) | Session tree + full input/output/cache usage |
| **Tier 2** | **Aider** | Explicit `--input` `.aider.chat.history.md` / `--analytics-log` | Activity timestamps + explicit analytics JSONL |

Want to add another harness? Every adapter implements the clean `HarnessAdapter` interface in [src/ingest/types.ts](src/ingest/types.ts).

---

## CLI Usage

```bash
# Default: locate local recorders -> tear the orange seal in browser
npx coauthored

# Interactive demo on 5 fictional 2026 developer profiles (zero local reads)
npx coauthored --demo
npx coauthored --demo polyglot   # night-owl | polyglot | starter | specialist | partial

# Inspect exact paths and field policy with zero content reads
npx coauthored --dry-run

# Terminal-only mode (no HTTP server, explicit RELEASE consent)
npx coauthored --terminal
npx coauthored --terminal --privacy-receipt

# Inspect or export the exact browser-safe sanitized JSON payload (add --confirm for non-interactive piping)
npx coauthored --inspect-report --confirm | jq .
npx coauthored --export-json ./my-2026-wrapped.json

# Scan a custom directory or backup (great for WSL or archived logs)
npx coauthored --input ./archived-logs --year 2026 --tz America/New_York
npx coauthored --analytics-log ~/.aider.analytics.jsonl

# Headless / SSH port forwarding (keeps exact loopback Origin checks)
npx coauthored --no-open --port 32147
```

---

## Verify Privacy in 30 Seconds

Read the full inspectable threat model in [PRIVACY.md](PRIVACY.md):

1. Run `npx coauthored --dry-run` — confirms discovery reads zero file contents and lists every exact source root.
2. Run `npx coauthored --inspect-report --confirm` (or `npx coauthored --demo --inspect-report` for synthetic data; add `--confirm` whenever piping non-interactively) — prints the exact sanitized `WrappedReport` JSON that ever reaches the UI.
3. Run `npx coauthored --no-open`, open DevTools → **Network** in a blank tab before pasting the printed `http://127.0.0.1:<port>/#token=...` URL — confirm every request hits `http://127.0.0.1:<port>` only, inspect the deny-by-default `Content-Security-Policy` header, and click **RECEIPT** in the top bar to inspect the raw JSON payload and `externalBytesSent: 0`.
4. Disconnect from the internet and run `npx --offline coauthored --demo` — every font, visualization, Web Audio synth, PNG export, and plot-ready SVG works completely offline.

---

## Known Limitations & Honest Notes

- **Node.js `>=24.15.0` required:** Uses Node 24's built-in `node:sqlite` authorizer & defensive hardening so there are zero runtime npm dependencies and zero native `node-gyp` builds.
- **30-day default retention:** Both Claude Code (`cleanupPeriodDays`) and current Gemini CLI (`maxAge: "30d"`) prune older local transcripts by default. When a retention cliff is detected, `coauthored` labels your report honestly as a **Captured Window** instead of extrapolating.
- **Live cross-platform verification:** Automated test suites and synthetic fixtures cover Windows, POSIX path normalization, SQLite WAL snapshots, and HTTP security; live native macOS, Linux desktop, and WSL2 browser opener behavior should be checked on target hosts.
- **API-equivalent cost:** Always labeled `◐ Estimated` against our bundled offline catalog dated `2026-12-03` — never presented as your actual subscription or provider invoice, and hidden by default on exported share plates.

---

## Development

```bash
npm install
npm run typecheck
npm run build
npm run build:demo   # builds self-contained static public showcase in dist/demo/
npm test
```

## License

MIT — see [LICENSE](LICENSE) and [THIRD_PARTY_LICENSES.md](THIRD_PARTY_LICENSES.md).
