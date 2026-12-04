# Content chapter browser API

**Status: enabled** (`BROWSER_CONTENT_UI` in `src/cli/server.ts`).

The browser asks for word counting in the same click that starts the scan. The source screen has two equal buttons, "Start with word stats" and "Start without", and neither is pre-selected. Pressing Enter in the form never picks the first one. There is no separate consent step and no deferred scan. The session response carries `contentUi: true`. When that is `false`, the web client sends no `/api/content/*` request at all and shows a single start button.

**Phrase review stays in the terminal.** In local mode the worker removes `content.private` before it sends its result. The parent also rejects any result that still has it (`UNEXPECTED_PHRASE_CANDIDATES`). The server therefore never holds a phrase candidate: `/api/content/phrases` lists `[]` after a counted local scan, and the browser's phrase drawer never opens. A test pins this invariant. Phrases can be reviewed and kept only in the terminal, with `--include-private-phrases`. The drawer rows below describe the route's contract and the client code that follows it. They are not reached in local mode today.

All paths are same-origin authenticated JSON POSTs on the local server. The existing bearer and security requirements apply. Responses have `Cache-Control: no-store`. The session bearer is the only consent boundary: any holder of it can act as the session (see PRIVACY.md).

| Path | Request | Response and behavior |
| --- | --- | --- |
| `/api/scan` | `{ planId, candidateIds, investigatorInitials?, countWords: boolean }` | HTTP 202 and scanning status. `countWords` is **required** and must be a boolean. A missing value, a non-boolean value or any unknown key returns HTTP 400. Nothing ever falls back to either choice. Only `countWords === true` attaches the Zone 1 analyzer and sets `progress.label` to `"Counting words…"`. `false` runs the metadata scan, and the server also drops any content from its result as a second safeguard. With the browser content UI disabled, `true` returns 404 and nothing is scanned. Demo mode reads no files and ignores the choice. The choice applies to one scan and is never remembered. After `ready`, `/api/scan` returns 409, so a finished scan cannot be turned into a counted one. |
| `/api/content/sample` | `{}` | `{ content }` from the fictional profile. It can be requested before the scan and does not open source files. |
| `/api/content/phrases` | `{ action: "list" }` | `{ candidates: [{ id, kind, count, sessions, days, state }] }`. **Always `[]` after a local scan** (see above). `id` is opaque and scoped to this run. `kind` is `phrases`, `words` or `openers`. Every candidate begins in `hidden` state. Descriptors contain no text. |
| `/api/content/phrases` | `{ action: "reveal", id }` | `{ candidate: { …descriptor, term } }`. Show the term only in the review drawer. Revealing alone leaves it out of `/api/report`. |
| `/api/content/phrases` | `{ action: "keep", id }` | `{ ok: true }`. Requires an explicit reveal first. The next report request includes the kept candidate in its corresponding private array. |
| `/api/content/phrases` | `{ action: "hide", id }` or `{ action: "hide-all" }` | `{ ok: true }`. `hide` deletes the phrase from server review memory at once, together with every candidate that shares one of its non-stopword words, **including candidates already kept**. `hide-all` deletes all candidates. A later request for a deleted id returns 404 `PHRASE_NOT_FOUND`. Clients treat that as already hidden, not as "routes disabled". Discard corresponding revealed terms and cached report data in the browser and refetch. |
| `/api/report` | `{}` | A validated report with content aggregates. `content.private` is absent until a candidate is kept, so it is always absent after a local browser scan. |
| `/api/content/forget` | `{}` | `{ ok: true }`. Removes the chapter, content receipt and all candidates. An in-flight content scan is cancelled. Drop browser-held content and refetch. |

**Leaving the drawer hides everything not kept.** The client re-lists before every hide and stops when only kept candidates remain. It then clears the drawer's DOM and memory. The public demo's candidates are synthetic and reviewed by an in-page simulator. Hide state lasts for the current run.

Share selection uses `selectedContentStatIds` on `ShareCardOptions`. The picker can call `shareableContentStats(content, includeCensoredSwears)`. The swear toggle applies on top of selecting a swear stat. Only curated, allowlisted lexicon counts feed this projection.
