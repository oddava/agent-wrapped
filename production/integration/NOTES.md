# Integration: the v2.1 film in `npx coauthored` and the demo

`npx coauthored` and the demo build now play the v2.1 stories film on a real report:
- **What plays:** the tap-through film, its adaptive score, the cast and the opt-in dialogue act.
- **What it replaces:** the old React story slides and the synth audio, both retired.
- **How it fits in:** the film mounts after the existing check-in and scan, on the validated report from `/api/report`. The demo build plays it over the five synthetic fixtures, with a fixture picker.

Nothing is committed.

## Update: one click, word stats included (owner: "one click and out of the box")

The owner gets their Wrapped, word stats included, from one click in the browser, with no flags and no checkbox screens.
- **One command.** `npm start` builds when `dist/` is missing or older than its sources, then runs the CLI, which opens the browser.
- **One click.** The source screen ends in two equal primary buttons, side by side (stacked on a phone), neither pre-selected: **"Start with word stats"** and **"Start without"**.
  - Under them are the content bank's three plain lines: "Read: …", "Left out: …", "Stored: nothing. 0 bytes of text written anywhere."
  - "Try it on sample text" and "Presentation mode" are small links, not steps.
  - A click starts the scan with that choice. The film then starts by itself: the start click counts as the gesture for sound, and if a browser still blocks audio it starts muted and M or the sound button turns sound on.
  - The separate second-seal screen, its checkboxes and the film's own start screen are gone in the live app. The demo build keeps its start screen and picker.
- **Flag on.** `BROWSER_CONTENT_UI = true` (the browser privacy review passed: `production/content-analysis/review3/BROWSER-REVIEW.md`). The session advertises `contentUi: true`. With it false, the web sends no `/api/content/*` request and shows one "Unwrap my 2026" button.

**The review's nine requirements, as built:**
1. **Strict field.** `countWords` is required in `ApiScanRequest` and parsed in `validateApiScanRequest`. Missing or non-boolean returns 400 (`INVALID_COUNT_WORDS`). `/api/scan` also refuses unknown keys (allowed: `planId`, `candidateIds`, `investigatorInitials`, `countWords`).
2. **Only `=== true` counts.** Only `countWords === true` passes `content: true` to `onExecuteScan`. The `forgetContent()` safeguard on the false path is kept.
3. **Flag off means 404.** With `BROWSER_CONTENT_UI` false, `countWords: true` returns 404.
4. **Old path removed.** `deferForContentConsent`, the `awaiting-content-consent` state, `/api/content/consent`, `ApiContentConsentRequest` and `pendingConsent` are gone. A request carrying `deferForContentConsent` is now a 400 (unknown key).
5. **Enter never consents.** Both choice buttons are `type="button"`. Enter in the name field submits a form that, with two choices on screen, picks neither. Nothing is focused by default.
6. **No sticky choice.** The choice is per scan and never stored. `/api/scan` after `ready` returns 409, counted or not.
7. **Demo ignores it.** In demo mode `countWords: true` never passes `content`.
8. **Probes re-run:** p1 and p4, adapted (below).
9. **Invariant pinned.** `test/content-ingest.test.ts`, "real worker IPC…", runs a counted local scan through the real worker and the real server. `/api/content/phrases` lists `{"candidates":[]}`, and the report has `content` but no `content.private`.

**Also from the review:**
- **The drawer is cleanly absent in the browser.** With the flag on, the server never holds phrase candidates (the worker strips them), so the film's list returns `[]`. There is then no drawer at all (no empty drawer) and no phrase-of-the-year slide. Phrase review stays terminal-only for v1.
- **M1 fixed.** The server has a new `{ action: "finalize" }` (`PhraseReview.finalize()` in `src/cli/phrase-review.ts`), which deletes every non-kept candidate in one call without the hide cascade, so a kept phrase survives Done. The client calls it once. Its fallback for a server without it re-lists before every hide, and treats a 404 `PHRASE_NOT_FOUND` as already hidden, not as "routes off". Re-running the review's p3 against the real server: **kept "amber build" survives; 1 of 34 left in memory, the kept one; the review stays usable.** Before: 14 of 34 left, nothing kept, the review switched off.
- **M2 fixed.** `mountDrawer().reset()` clears the revealed terms, decisions and `innerHTML`. `finishDrawer` calls it on both exits (Done, and tapping or pressing → past the drawer).
- **L1 fixed.** `production/content-analysis/API.md` is rewritten for the one-click shape and the invariant. PRIVACY.md lines 15 and 23 describe the browser consent accurately.
- **Copy.** Two new content-bank beats, `content-consent-start-with` ("Start with word stats") and `content-consent-start-without` ("Start without"). `lint-content.mjs`: 204 variants, **0 violations**.
- **A film guard found on the way.** The act planner crashed (`safety.secret` of undefined) on a report without `content.safety`. The terminal's JSON export drops safety; the browser report always has it, so the live film wasn't affected. It now treats missing safety as zeros.

**Files changed for this round, outside src/web:**
- `src/cli/server.ts`: flag, strict scan keys, `countWords`, consent route removed, `finalize` action;
- `src/cli/phrase-review.ts`: `finalize()`;
- `src/report/types.ts`: `countWords` required; defer, the awaiting state and the consent request type removed;
- `src/report/validators.ts`: `countWords` parsing; the defer flag removed;
- `PRIVACY.md`, `production/content-analysis/API.md`;
- `production/narrative/content/copybank-content.json`: two beats;
- `scripts/start.mjs` and `package.json` (`start`).

**Tests** (scan requests now need `countWords`, and the flag is on):
- `test/security-http.test.ts`: every scan body gets `countWords: false`. The 400 list gains missing, non-boolean and retired-key cases. "browser content routes are unavailable…" is replaced by "one-click consent: only countWords === true counts…".
- `test/content-ingest.test.ts`: the server part now pins the invariant and the 400 and 409 cases.
- `test/story-copy.test.ts`: M1 and M2 unit tests.
- `test/e2e-packed.test.ts`: checks that Enter starts nothing, then one click on "Start with word stats", then no film start screen.

**Results (literal):**

| Check | Result |
| --- | --- |
| `npm run typecheck`, `npm run build`, `npm run build:demo` | pass |
| `security-http` + `content-ingest` + `story-copy`, targeted run | **34/34 pass** |
| `e2e-packed`, flag on | **1/1 pass** (25.0 s) |
| `production/integration/probes/p1-oneclick.mjs` (the review's p1, adapted; real CLI + worker, synthetic input), `p1-count-true.txt` / `p1-count-false.txt` | Missing, `"true"`, `1`, `null`, retired-flag and unknown-key scans: all **400**; state stays `awaiting-consent`. Counted scans with a bad token, cross-site, same-site, evil or localhost origin, rebound or localhost host, `text/plain` or no origin: **401/403/415**. `countWords=true` → 202 "Counting words…" → ready → report `content` yes, `private` no, list `{"candidates":[]}`, forget clears it. `countWords=false` → report without `content`; phrases 409. After ready: consent route **404**, rescan with or without word stats **409**. Planted strings in the report, API bodies or CLI output: **none**. |
| `production/integration/probes/p4-oneclick.mjs` (the review's p4, adapted; real web app + CLI, one headless Chromium), `p4-browser-act.txt` on `tools/synth-logs.mjs` input | Both buttons `type="button"`, neither focused. Enter in the name field: **0 scan calls**, still on the source screen. Sample chips appear. **"Start without":** scan `countWords:false` → the film starts itself (start screen hidden) → 10 metadata slides; report without `content`; no drawer. **"Start with word stats":** scan `countWords:true` → the film starts itself → **17 slides including the dialogue act**: "Act two: the dialogue.", "“You're absolutely right.” 115 times…", "Apologies this year. Agents: 97. You: 40…", "150 pleases. 60 thank-yous…", "89 prompts that said “continue”…", "“All tests pass”: 56…", "Your “why”s peak at 04:00…". Phrases list `[]`, drawer `{"hidden":true,"htmlLength":0}`, 13 word-stat toggles. Both runs: planted strings in the DOM, API bodies or CLI output **none**; `window.__*` empty; console **empty**. (`p4-browser.txt` is the same probe on the review's own input, which is too small for the act: 7 slides, no act, otherwise identical.) |
| `probes/p3-latent-finalize-oneclick.mjs` (M1, mocked parent holding the night-owl candidates) | `finalize() returned kept: {"p":["amber build"]}`; "still in server memory after Done: 1 of 34 [kept:amber build]"; "review usable after finalize" |
| `npm start` | Fresh dist: no rebuild, the CLI comes up and prints the local link. After touching a source file: "coauthored: sources changed, rebuilding…", then the CLI. |
| Check-in screenshots | `probes/checkin-1440x900.png`, `probes/checkin-390x844.png` |
| Package | `coauthored-1.0.0.tgz` **5,532,040 B** (130 entries) |

Everything I started (CLI servers, Chromium, static servers) is closed.

## How to run

| What | Command |
| --- | --- |
| **The owner's one command** | `npm start` (builds if needed, then runs the CLI; pass flags after `--`, e.g. `npm start -- --input <dir>`) |
| Build everything | `npm run build` (CLI + `dist/web`), then `npm run build:demo` (`dist/demo`) |
| Live app | `npx coauthored` (or `node dist/cli/cli/index.js --input <synthetic dir>`) |
| Demo, dev | `npm run dev:demo`, then open `/demo.html?profile=night-owl` |
| Demo, built, with the CLI's exact CSP | `npm run serve:demo`, then open `http://127.0.0.1:5370/` |

**Demo URL flags** (demo builds only; the live app accepts none):
- `?profile=` / `?fixture=` (`night-owl`, `polyglot`, `specialist`, `partial`, `starter`)
- `?reduced`, `?layout=portrait|landscape`, `?slide=<id>`, `?muted`, `?nocontent`, `?presentation`, `?consent=1`
- `?hooks`: read-only window hooks, used by the keyboard and CSP tools
- `?capture`: no start screen, render and simulator hooks; `&keep=1` keeps one phrase

## What moved where

### From the prototype (`prototypes/round2-stories/`, untouched)

| Prototype | Now | Changes |
| --- | --- | --- |
| `main.js` | `src/web/film/film.js` | `mountFilm(root, opts)` returns `{ destroy, setOverlay }`. Its DOM is built from a template scoped to the root, and every listener, timer, rAF and the AudioContext are torn down on `destroy`. There are two modes: `live` (validated report, phrase review through the API) and `demo` (fixtures, local simulator). Test hooks exist only in the demo with `?hooks` or `?capture`, never in the live app. Other additions: a receipt button and the `R` key; `onStateChange` (drives the demo picker); `presentation` passed in from the second seal. |
| `slides.js`, `slides2.js`, `slides3.js`, `kit.js`, `render.js`, `content.js`, `content-ui.js` | `src/web/film/` | As-is, except: the crew slide (below); share-card edge cases in `data.js` (a stat that rounds to "≈ 0 hours" is dropped; "1 session", not "1 sessions"); `content.js` re-exports `estimate` from `film/estimate.js`. |
| `data.js` | `src/web/film/data.js` | `factsFrom(report)` is fed the real report; `loadFacts` and URL fetching are gone. The crew verbs come from the bank. |
| `content-api.js` | `src/web/film/content-api.js` | The live refetch uses the validated `LocalApi.report()` (injected as `fetchReport`). |
| `adaptive.js` | `src/web/film/adaptive.js` + `music.js` | The manifest is bundled, and every stem, fill and one-shot is a hashed local asset via `import.meta.glob`. It probes one file first, so a host that doesn't serve `.ogg` fails once instead of 40 times. The stand-in and the `.wav` fallback are not shipped. |
| `audio.js` | `src/web/film/audio.js` | Only `outputTime` and `toWav`. |
| `stories.css` | `src/web/film/film.css` | Every rule scoped under `.film`. Four classes renamed so they can't collide with the app's styles: `.brand`, `.error`, `.icon-btn` and `.grain` became `.f-brand`, `.f-error`, `.f-icon-btn` and `.f-grain`. The base styles' `box-sizing` and list resets are undone inside the film. |
| `prototypes/round2-characters/{cast,kit,objects,glyphs-dela}.js`, `prototypes/lab/shared/motion.js` | `src/web/film/cast/` | Relative imports. |
| `prototypes/round2-proof/fonts/*.woff2` | `src/web/film/fonts/` | OFL texts in `public/licenses/`, so they ship in `dist/*/licenses/`. |

### New in `src/web`

| File | What it is |
| --- | --- |
| `Film.tsx` | React wrapper that mounts and destroys the film. Lazy-loaded by `App.tsx`, and preloaded when the scan starts. |
| `App.tsx` | Rewritten: check-in → (the second seal, only when `session.contentUi`) → scan → film + data receipt. |
| `components/ContentSeal.tsx` | The live second seal. Never pre-checked; presentation mode is a toggle; all copy from `copybank-content.json`. |
| `DemoExperience.tsx`, `demo-main.tsx` | The film over `production/fixtures/*.json`, one lazy chunk per fixture. The picker shows on the start screen and the share card, never over a playing slide. |
| `api.ts` | Accepts `awaiting-content-consent` and `progress.label`, reads `session.contentUi`, and adds `contentSample`, `contentConsent`, `contentJson` (phrase review) and `contentForget`. |
| `main.tsx` | Deferred-scan flow, used only when `session.contentUi` is true. Otherwise the scan is unchanged and no `/api/content/*` request is made. |
| `film/copy.js`, `film/crew-copy.js`, `vite.film.ts` | Copy-bank lookups. `vite.film.ts` is a build-time plugin that picks the v2-bank beats the film uses: `crew`, `receipt-open`, `receipt-close`, `error`, `consent-start`, `share-title`, `playback-replay`. The content bank is bundled whole. |
| `film/estimate.js` | Re-exports `estimate` from `src/analytics/dataset.ts`, so the film's rounding has one source (decision 7). |
| `components/CheckIn.tsx` (Scanning) | While words are counted, it shows the bank's "Counting words…" and "Stored: nothing" lines instead of "Your prompts and code stay unread". |
| `lib/epistemic.ts`, `Grain` in `components/ui.tsx` | Kept from the retired story (the receipt and the check-in use them). |

### Retired (deleted)

- `src/web/story/` (`model.ts`, `slides.tsx`, `art.tsx`), `src/web/share/` (`Studio.tsx`, `poster.ts`) and `src/web/audio/synth.ts`.
- `styles/slides.css` and `styles/studio.css`.
- The old story's chrome, stage and edge rules in `styles/chrome.css`, and `.chip` in `base.css`.

`src/web` was untracked, so the deleted files exist only in this history. The hardening agent moved the ingest test that imported `share/poster.js` to the share-card data.

### Outside `src/web`

| File | Change |
| --- | --- |
| `vite.config.ts`, `vite.demo.config.ts` | Use `filmCopy()` |
| `package.json` | `serve:demo` script. No new dependencies. |
| `THIRD_PARTY_LICENSES.md` | New "Film score (music)" section |
| `production/narrative/v2/copybank-v2.json` | New `crew` beat only (owner-approved). `lint.mjs`: 317 variants, **0 violations**. |
| `src/report/types.ts`, `src/cli/server.ts` | Per the orchestrator: `ApiSessionResponse.contentUi`, set from `BROWSER_CONTENT_UI`. The flag itself is untouched and stays `false`. |
| `test/story-copy.test.ts`, `test/e2e-packed.test.ts` | Rewritten for the film (below) |

### The crew slide ("I kinda don't get this part")

- **Title:** stays "Who did the work."
- **New line under it:** "Every tool call your agents made, sorted by job."
- **Labels:** character, then what it did, then its share: BASH ran commands, GREP searched and read, PATCH edited files, TODO made plans, FORK sent subagents, CURL went online. The zero case reads "CURL · went online · never called".
- **Source:** all of it comes from the bank's `crew` beat; the screen-reader summary and the hold list use the same words.
- **Layout:** two-line verbs on the desktop podium, one-line rows on the phone.
- **Stills:** `measure/crew-{night-owl,specialist}-{1440x900,390x844}.png`.

## Verification (literal results)

All runs were sequential, one browser job at a time. I waited out the other agent's `npm test` and another session's Chrome job before starting. Synthetic data only.

| Check | Result |
| --- | --- |
| `npm run typecheck` (cli, web, test) | pass |
| `npm run build`, `npm run build:demo` | pass |
| `test/story-copy.test.ts`, run alone | **7/7**: every film line on 5 fixtures × 4 content modes passes `lintText`, with no leaked values or unfilled tokens; act gating; crew wording from the bank, including "never called"; `estimate` is the report's own function; phrase review (hidden-first, keep needs a reveal, finalize hides unkept, hide wins); live 404 means no review, after a single request; the share card is identical with and without `content.private` |
| `test/e2e-packed.test.ts`, run alone | **1/1 pass** (28.7 s): pack → offline install → CLI → check-in → film → played to the share card → Save image → receipt → shut down. With `BROWSER_CONTENT_UI` off: 0 console errors, 0 CSP violations, 0 external requests, 0 failed responses, ≥ 20 `.ogg` loaded. |
| Packed CLI, `--input <synthetic dir>` (`tools/packed.mjs`, 1440×900) | `coauthored-1.0.0.tgz` 5,531,440 B. Token scrubbed; no seal (contentUi false); 8 slides played to the share card; `coauthored-2026.png` saved (195,999 B, local download); receipt → "That’s a wrap."; **0** CSP violations, **0** external requests, **0** page errors, **0** console messages, **0** failed responses, **40/40** `.ogg` loaded; no sentinel strings in the DOM. Before the orchestrator's `.ogg` fix the same run showed the expected 404s, and the film played silently. JSON and stills in `measure/packed-1440x900*`. |
| Demo build, all five fixtures, served with the CLI's exact CSP header (`tools/csp.mjs`) | **0** violations, **0** page or console errors, **0** external requests, **0** failed responses, **40/40** `.ogg` on every run. Each played to the share card, picked a word stat and saved the PNG. night-owl with the seal ticked: all 26 slides, including the drawer (kept 1, hid 1, Done) and the eight act slides. night-owl with the seal off: the 17-slide v2 film. polyglot, specialist, partial, starter: to the share card. `measure/csp-demo-*.json` |
| Keyboard and pointer (`tools/keys.mjs`, live start screen, real AudioContext, score loaded) | night-owl 1440×900 **26/26**, night-owl 390×844 **26/26**, starter 1440×900 **26/26**, starter 390×844 **26/26**, 0 errors |
| Overlap, clipping, size (`tools/legibility.mjs`, every frame at 15 fps, `keep=1`) | night-owl 1440×900: 4,115 frames, **0** overlaps, **0** clipped, smallest 22.5 px. night-owl 390×844: 4,115 frames, **0**, **0**, smallest **14.4 px** (an earlier run had "never called" at 13.5 px; raised). starter 1440×900: 1,725 frames, **0**, **0**, 22.5 px. starter 390×844: 1,725 frames, **0**, **0**, 14 px. |
| Night-owl walkthrough from the built demo (`tools/record.mjs`) | `walkthrough/walkthrough-1440x900.mp4`: 190.5 s, H.264 + AAC, the adaptive score rendered offline from the controller's schedule, all 26 slides with one phrase kept. Also `.wav` and `.timeline.json`. The mp4 is 151 MB (CRF 18). |
| Bundle scan | No absolute URLs in `dist/web` besides SVG/XML namespaces and React's error-doc string |

The tools in `production/integration/tools/` are ports of the prototype's tools, pointed at the built app. `serve.mjs` reads the CSP string from `src/cli/server.ts`.

## Package size

| | Before | Now |
| --- | --- | --- |
| npm tarball | < 1,048,576 B (the old e2e cap) | **5,532,021 B** compressed, 8,105,829 B unpacked, 130 entries |
| `dist/web` | 594,084 B raw (`production/baseline/build-sizes.json`, 2026-12-03) | **7,165,765 B** |

**Delta: about +4.5 MB compressed, almost all of it the score.**

What's in `dist/web` now:

| Part | Size |
| --- | --- |
| Ogg score | 5,644,561 B |
| JS | 1,222,740 B |
| Film fonts (WOFF2) | 251,540 B |
| CSS | 32,922 B |

The JS breaks down as:
- **App chunk:** 602 kB raw / 175 kB gzip (React, check-in, receipt, validators, content bank).
- **Film chunk:** 173 kB / 65 kB gzip, lazy.
- **Five fixture chunks:** about 540 kB raw, lazy. They load only for the in-app demo preview.

The e2e cap is now 8 MiB (`TARBALL_LIMIT`).

`dist/demo` is 6,954,677 B.

## SERVER-REQUESTS.md

| # | Request | Status |
| --- | --- | --- |
| 1 | `.ogg` in `MEDIA_TYPES` | **Done** by the orchestrator; verified above |
| 2 | `BROWSER_CONTENT_UI` | **On**, after the browser privacy review passed. Implemented with the one-click scan field instead of the deferred seal (see the update at the top). |
| 3 | Phrase drawer in CLI `--demo` | Optional |

## Known gaps

- **Phrase review stays terminal-only** (by design for v1). The browser gets word stats and the act, but never "your phrases" or the phrase-of-the-year slide: the worker strips candidates in local mode. The drawer code is fixed (M1, M2) and unit-tested but unreachable live.
- **The only-on-true rule is untested with the flag off.** `BROWSER_CONTENT_UI` is a constant and now `true`, so no test covers "flag off → `countWords: true` is 404". It's one line in the server.
- **No "Forget the word counts" button** (review L2). `/api/content/forget` works and `LocalApi.contentForget()` exists, but nothing in the UI calls it. Content still clears on close, after 15 min idle, and at the 60 min cap.
- **Sound with no second click.** The live film starts itself after the start click. Chrome allows sound then (sticky activation). A browser that doesn't starts muted, and M or the sound button turns sound on mid-film by re-entering the slide on the score. Only verified in Chromium.
- **`npm start` staleness** compares file times of `src/`, `public/`, the configs, the copy banks, the score and the fixtures against `dist/cli/cli/index.js` and `dist/web/index.html`. It builds `dist/cli` + `dist/web`, not `dist/demo`.
- **The film's own lines are the prototype's, not all in the bank.**
  - **From the banks:** the act, the seal, the drawer, the crew slide, the receipt and scan buttons, and errors.
  - **Not in a bank:** the v2 scenes (compact, ourturn, summary, harnesses, quiz, soclose, orchestra, pilot, bounce, mainevent facts, nightshift, night, talk, identity, share card), the start screen and the hint line. Most are in the spirit of `copybank-v2.json` but not literally in it.
  - **Also outside the bank:** three chrome labels, "Word stats on your card", "Include the swear jar (censored)" and "Done". The bank has no beats for them.
  - **Next step:** the copywriter should add these as beats; the film can then read them the way the crew slide does.
- **The licences file's typeface section doesn't list the film's fonts** (Archivo, Martian Mono, Dela Gothic One, all OFL 1.1). The licence texts ship in `dist/*/licenses/`, but I only own the music section. Owner of that section: please add three lines.
- **Size.** The 5.6 MB score is the bulk. Options:
  - **Smaller Opus or Ogg encodes:** ask the music owner.
  - **Drop the fixture chunks from `dist/web`:** the in-app demo preview could link to the public demo instead. That saves about 540 kB raw.
  - **Trim the bank:** the app chunk still carries the whole content bank (83 kB raw) for the seal.
- **The share PNG and the limiter** are the prototype's. Inherited from v2/v2.1, unchanged:
  - the canvas `fontStretch` is Chromium-only;
  - the safety-stage true peak is −0.9 dBTP on starter.
- **Presentation mode** is a toggle on the live seal; the bank's interstitial isn't shown (inherited).
- **Verification scope:** Chromium only; no Safari, Firefox, real phone or screen reader.
  - The keyboard and legibility passes ran on the demo build. The live app shares the film code, and its own run covers the start screen, keyboard play, save, receipt and shutdown.
  - Flash, loudness and sync were not re-measured. The film code and the score are the prototype's, measured in v2.1.
- **The tools in `production/integration/tools/` are not shipped.** The `.playwright-artifacts/` screenshots come from the e2e test.
