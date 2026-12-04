# Server requests from the film integration

**Update (one-click round):** #1 is done. #2 is done differently, as the one-click flow: the flag is on, the scan request
carries a required `countWords`, and the deferred seal and `/api/content/consent` are removed. See NOTES.md, "Update:
one click". Sections 2 and 3 below describe the earlier deferred-seal design and are kept for history only.

**Owner:** the src/cli hardening agent. **Schedule:** after the hardening lands.
The web side (src/web) is built and waiting. Until each request lands, the web side degrades as described.

## 1. Serve the film's score (`.ogg`): one line, needed for music in `npx coauthored`

**Status: done** (orchestrator, `src/cli/server.ts` `MEDIA_TYPES`). Verified in the packed CLI run (NOTES.md).

**Why.** The film's adaptive score is bundled into `dist/web/assets/*.ogg`: 40 files, 5.3 MB. `loadStaticFiles()` in `src/cli/server.ts` only registers the extensions in `MEDIA_TYPES`. `.ogg` isn't one of them, so the files are never loaded into the map and every request for one returns 404.

**Change** (`src/cli/server.ts`, `MEDIA_TYPES`):

```ts
['.ogg', 'audio/ogg'],
```

**CSP.** No change. The film fetches the files with `fetch()` (covered by `connect-src 'self'`) and decodes them with Web Audio's `decodeAudioData`. It never uses an `<audio>` element, so `media-src 'none'` stays.

**Until then.** The film plays silently on its performance clock, and every slide and interaction still works. The score loader requests one file first, so the browser logs exactly one 404 (`Failed to load resource`) plus a `console.warn` ("music unavailable; the film plays silently").

**Verify.** `test/e2e-packed.test.ts` reads `MEDIA_TYPES` from `src/cli/server.ts`:
- **Once `.ogg` is served:** it requires zero console errors and checks that the score decoded (`window.__bank` isn't exposed in live mode, so it asserts the `.ogg` responses are 200).
- **Until then:** it accepts only `.ogg` 404s.

## 2. Re-enable the browser content routes: `BROWSER_CONTENT_UI = true`

**Status: deferred.** The flag stays `false` until a focused privacy review: browser mode keeps unkept phrases in the
parent process and serves reveals over HTTP. **Done instead:** an explicit capability, so the web client never probes.
- `ApiSessionResponse.contentUi: boolean` (`src/report/types.ts`), set from `BROWSER_CONTENT_UI` by the `/api/session`
  handler (`src/cli/server.ts`).
- `src/web/api.ts` reads it (only an explicit `true` counts). With `contentUi: false` the web client makes **no**
  `/api/content/*` request: no seal, no sample, no phrase review (the film gets no `fetchJson`, so it never builds a live
  review). The previous `/api/content/sample` probe is gone.
- Turning the flag on is then the whole server change; the client flow below is unchanged except that step 1 is no
  longer a probe but a plain fetch of the sample when `contentUi` is true.

**Why.** The UI the 404s were waiting for now exists in `src/web`:

| Piece | Where |
| --- | --- |
| The second seal, asked after source selection and before any file is opened; never pre-checked | `src/web/components/ContentSeal.tsx` |
| The deferred-scan flow | `src/web/main.tsx`, `buildSource().run` |
| The hidden-first "Your phrases" drawer, in the film | `src/web/film/content-ui.js` `mountDrawer`, through the single adapter `src/web/film/content-api.js` |
| Opt-in word-stat toggles on the share card | `mountWordStats`, reading `shareableContentStats()` from `src/report/share.ts` |

**Change** (`src/cli/server.ts`):

```ts
const BROWSER_CONTENT_UI = true;
```

Also update the "Status: disabled" paragraph in `production/content-analysis/API.md`.

### The exact calls the web client makes

All are same-origin authenticated JSON POSTs through `LocalApi` in `src/web/api.ts`.

1. **Only when `session.contentUi` is true, before the scan:** `POST /api/content/sample {}`. The second seal is
   offered; the sample feeds its "Try it on sample text" chips (`content.lexicon[].{id,total,topTerms}`), and a failed
   sample only disables that button.
2. **Scan:** `POST /api/scan { planId, candidateIds, investigatorInitials?, deferForContentConsent: true }`. The client expects `state: "awaiting-content-consent"`. `src/web/api.ts` now accepts that state and `progress.label`.
3. **Consent:** `POST /api/content/consent { planId, count }`, where `count` is the seal's checkbox (false by default). Polling then continues as today. While `progress.label === "Counting words…"`, the scanning screen shows the bank's `content-scan-wait` line and doesn't claim prompts stay unread.
4. **After `ready`:** `POST /api/report {}`, validated by `validateWrappedReport`. If `report.content` is present, the film asks for phrase candidates:
   `POST /api/content/phrases { action: "list" }`. The film's drawer opens only if at least one `kind: "phrases"` candidate comes back.
5. **In the drawer:**
   - `{ action: "reveal", id }`, then `{ action: "keep", id }` or `{ action: "hide", id }`. After each hide, the client calls `list` again and drops every candidate that is gone.
   - `{ action: "hide-all" }`.
   - **On leaving the drawer** (Done, →, a tap or an edge click), the client finalizes: it calls `list` again, sends `{ action: "hide", id }` for every candidate that isn't `kept`, then refetches `POST /api/report {}`. It takes `content.private` from the validated report as the kept set. That set is the only private data the film reads, and only the act's phrase-of-the-year slide uses it.
6. **Failure handling.** Any 404, or a network error, turns the review off for the rest of the run: no retry, and nothing kept. Other HTTP errors fail the single action without throwing into the film.

Presentation mode is chosen on the seal and stays in the browser. The server doesn't need to know about it.

### Points for the server side

- **Finalize cost.** It is one `hide` request per unkept candidate. The drawer lists at most 8 phrases, but `list` returns every kind. If that gets large, a server-side `{ action: "finalize" }` that hides everything not kept would make it one call. The client change would be confined to `liveBackend.finalize()` in `content-api.js`.
- **Hide semantics.** API.md says a hide also removes every candidate sharing a non-stopword word. The client handles that by calling `list` again; no client change needed.
- **`/api/content/forget`.** The client exposes `LocalApi.contentForget()`, but the film has no "Forget the word counts" button yet (bank beat `content-forget`). That's a known gap, not needed for v1.

## 3. CLI `--demo` and the phrase drawer (optional)

In `--demo` mode the server keeps the fictional `content.private` in review memory. The film runs in demo mode there, so its local simulator never sees `content.private`: the act plays, but the drawer is absent. The public demo build (`dist/demo`) does show the drawer, because it reads the fixtures directly.

To show the drawer in `--demo` too, either:
- let `/api/content/phrases` answer in demo mode, and have the web side treat `session.mode === 'demo'` like live for the review (one line in `src/web/App.tsx`: `mode` passed to `<Film>`); or
- include the fictional `content.private` in the demo report.

Low priority.

## 4. Nothing else

The film needs no other server change:
- **CSP:** no inline scripts or styles. Runtime styles go through CSSOM; images are `data:`/`blob:` (grain, share card).
- **Fonts:** `.woff2` is already served.
- **Copy:** the bundled JSON copy banks are inlined into JS at build time.
- **Licenses:** the font license texts ship under `dist/web/licenses/*.txt`. They don't need to be served, only shipped, so `.txt` needs no MIME entry.
