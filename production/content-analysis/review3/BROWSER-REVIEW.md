# Browser-mode word counting: privacy review 3

**Bottom line: YES. It is safe to set `BROWSER_CONTENT_UI = true` (src/cli/server.ts:56). In the same commit, update the two docs under L1.** One-click consent is coming. Before it lands, it must meet the requirements in the "New one-click consent" section below.

The brief assumed the server process holds unkept candidates. It does not, and that is why the answer is yes. In local mode the worker deletes `content.private` before it sends its result (src/ingest/worker.ts:101). The parent also rejects any result that still has one, with `UNEXPECTED_PHRASE_CANDIDATES` (src/cli/main.ts:290). So `PhraseReview` in the server never gets a candidate, `/api/content/phrases` always lists `[]`, and the "your phrases" drawer never opens. Turning the flag on gives the browser **word stats only** (the lexicon aggregates). Phase 2 phrase review stays terminal-only in practice. The drawer bugs below are real, but nothing reaches them today. They must be fixed before anything feeds candidates to the parent.

## How I tested it

- Build: `build/` here, compiled from the current src with tsc and vite. The flag is patched to `true` in `build/cli/cli/server.js` only. src/ is untouched.
- Data: the synthetic input from review2/manual-input.mjs, which includes the planted key, path, passphrase, email, sentinel and "harbour". `HOME`, `USERPROFILE` and `APPDATA` point at that input. No real logs were read.
- Probes and outputs (all in this folder):

| Probe | Output | What it drives |
| --- | --- | --- |
| `p1-server.mjs` | `p1-count-true.txt`, `p1-count-false.txt` | The real CLI and worker over raw HTTP |
| `p2-strings.mjs` | `p2-strings.txt` | Every string in `report.content` |
| `p3-latent-finalize.mjs` | `p3-latent-finalize.txt` | The real `content-api.js` against the real server, with a mocked scan that returns the night-owl fixture's synthetic `content.private` |
| `p4-browser.mjs` | `p4-browser.txt`, `p4-*-film.png` | The real web app in one headless Chromium, run once with "no" and once with "yes" |

Each probe closed its own servers and browser. No `npm test`.

## Findings

No critical or high findings for turning the flag on.

### M1 (medium, latent): `finalize()` stops at the first cascaded 404, leaving unkept candidates in server memory and destroying the kept phrase

**Where:** src/web/film/content-api.js:62 and :73

**What happens:** `finalize()` hides each unkept candidate from a list it fetched once. Hiding one candidate also deletes every candidate that shares a word with it, including kept ones (phrase-review.ts:53). When a later id has already gone, the server answers 404 `PHRASE_NOT_FOUND`. `post()` treats any 404 as "routes disabled" and sets `off = true`. `finalize()` swallows the error and stops.

**Reproduction:** `node production/content-analysis/review3/p3-latent-finalize.mjs`
- Keep "amber build", then Done.
- `finalize()` returns nothing kept.
- **14 of 34 candidates are still in server memory**, all in state `revealed`.
- The review is disabled for the rest of the run.

**Impact:** Today, none, because the parent holds no candidates. If candidates ever reach the parent, leaving the drawer fails the question-4 requirement (drop candidates from server memory), and Keep never survives Done.

**Minimal fix:** add a server action `{ action: 'finalize' }` that deletes every non-kept item with no cascade, and have the client call it once. As a stopgap, only switch the review off on a 404 whose code is `NOT_FOUND`, not `PHRASE_NOT_FOUND`.

### M2 (medium, latent): revealed terms stay in the hidden drawer's DOM and closure after it closes

**Where:** content-ui.js:189 and film.js:197

**What happens:**
- **Done:** clears the `revealed` Map but never re-renders. The hidden `#drawer` element keeps its last `innerHTML`, with every revealed term, kept or undecided.
- **Tapping or pressing → past the drawer** (`finishDrawer` with no argument): touches neither the Map nor the DOM. Only `drawerEl.hidden` changes.

**Impact:** a term the user revealed and did not keep stays readable from the page (devtools, extensions, accessibility tools) until the tab closes. This fails question 5. Nothing reaches it today, for the same reason as M1.

**Minimal fix:** add `reset()` to `mountDrawer`, which clears `revealed` and `decided` and sets `el.innerHTML = ''`. Call it from `finishDrawer` on both exits.

### L1 (low): the docs are wrong once the flag flips

**Where:** production/content-analysis/API.md and PRIVACY.md

- API.md opens with "Status: disabled… 404".
- PRIVACY.md:15 says "After a separate terminal consent step".
- PRIVACY.md:23 says "Word counting is terminal-only… The browser content routes return 404 today".
- API.md also reads as if the browser can list and keep real candidates. In local mode the list is always empty, because candidates are reviewed only in the terminal, inside the worker. Say so.
- API.md says hiding deletes candidates sharing a word, but not that this includes kept ones. PRIVACY.md:38 says it.

**Fix:** update both files in the flip commit.

### L2 (low): forget is unreachable from the UI

`/api/content/forget` works: the server drops the chapter, the content receipt and the review, and `/api/report` comes back without `content`. But nothing in src/web calls `LocalApi.contentForget`. This is not a leak. Content still clears on close, after 15 minutes idle, and at the 60-minute cap. If the product promises "forget", add a control for it.

## Verified holds (flag on)

**Q1: no candidate reaches the page.**
- Every `/api/content/phrases` list was `{"candidates":[]}`.
- The only strings under `report.content` are lexicon terms ("thanks", "you're absolutely right"), lexicon ids, receipt category names and a hash (p2).
- None of the planted strings, and not "harbour", appear in any of these:
  - API response bodies
  - error bodies, which carry only `errorCode`
  - the DOM
  - `window.__*`, which is empty because HOOKS is off in live mode
  - the CLI's stdout or stderr
- The console was clean apart from the deliberate 401 when the launch URL was reused.
- The address bar holds no token after boot.

**Q2: no other origin can act on the session.** Consent was attempted while the seal was pending, with each of these:

| Attempt | Result |
| --- | --- |
| No token | 401 |
| `Sec-Fetch-Site: cross-site` or `same-site` | 403 |
| `Origin: http://evil.example` | 403 |
| `Origin: http://localhost:port` | 403 |
| No Origin | 403 |
| Rebinding Host (`evil.example:port`, `localhost:port`) | 403 |
| `text/plain` | 415 |

The state stayed `awaiting-content-consent`. Reusing the bootstrap token returns 401, both as a raw request and as a second tab opening the launch URL, so a second tab never gets a session. The CSRF, Origin, Fetch-Metadata, Host and bearer checks apply to every `/api/content/*` route, because they run before routing (server.ts:360–372).

**Q3: consent is a real, server-side property.**
- Content is counted only when an authenticated request answers `/api/content/consent` with the boolean `count: true` (server.ts:419–425). `onExecuteScan` then passes `content: true` to the worker (main.ts:545).
- "No" really is metadata-only:
  - `onExecuteScan` is called without the content flag.
  - `forgetContent()` also runs on the result as a second safeguard (server.ts:325).
  - The report has no `content` and no `receipt.content`, and the phrase routes return 409.
- No route lets anyone get around that:
  - Consent before the deferred scan, or while it is pending without a valid request, returns 409.
  - Consent replayed after ready returns 409, and so does a rescan after ready.
  - `/api/cancel` while the seal is pending throws the pending scan away.
  - Reload and back cannot reach the session: the token is scrubbed, single-use and expired, and responses are `no-store`.
- Both seal checkboxes start unchecked, and the sample is the fictional profile.

**Q4: server-side drops work.**
- `hide`, `hide-all` and `forget` delete from the server's map, and later `list`, `reveal` and `report` calls reflect that (p1, p3).
- `withKept` adds only `state === 'kept'` items.
- Only leaving the drawer is broken, in the client (M1).

**Q6: the share card carries only opt-in lexicon stats.**
- `cardLayout` reads only `D.share`, `D.identity` and `D.shareExtra`.
- `D.shareExtra` comes only from `shareableContentStats`: allowlisted lexicon rows marked `shareEligible`, all unselected by default, at most two.
- Swear stats need their own toggle, at least 10 uses and at least 3 sessions, and show only terms from the category's shown list (share.ts:30–45).
- The kept phrases are never read for the card.
- In the browser the toggles were "Thanks 10" and "Agent agreement 60", both unchecked, with no swear toggle because the input has no swearing.

## New one-click consent: what it must satisfy

1. **Strict field.** Add a single required strict boolean to the scan request, for example `countWords`, parsed explicitly in `validateApiScanRequest`. That validator ignores unknown keys today, so a missing or non-boolean value must return 400 and must never fall back to either choice.
2. **Only `=== true` counts.** Only `countWords === true` passes `content: true` to `onExecuteScan`. Keep the `forgetContent()` safeguard on the false path.
3. **Flag off means 404.** With `BROWSER_CONTENT_UI` false, `countWords: true` must return 404, as `deferForContentConsent` does now, never a silent count.
4. **Remove the old path.** Remove `deferForContentConsent`, `awaiting-content-consent` and `/api/content/consent` together. Do not leave a second way in.
5. **Enter must not consent.** The source screen is a `<form>` with a text input (CheckIn.tsx:83–102). Pressing Enter submits through the default submit button. "Start with word stats" must not be that button and must not be focused by default. Make both buttons `type="button"`, or make "Start without" the implicit submit.
6. **No sticky choice.** The choice is per scan and never remembered. A finished scan cannot be turned into a counted one: `/api/scan` must still return 409 after ready.
7. **Demo ignores it.** Demo mode never reads files.
8. **Re-run checks.** p1-server.mjs (headers and consent) and p4-browser.mjs (Enter key, both buttons) must pass against the new request shape.
9. **Pin the invariant.** Add a test that, in local mode, a counted scan's `/api/content/phrases` list is `[]`. That invariant is what makes the drawer's M1 and M2 unreachable today.
