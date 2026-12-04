# Coauthored 2026 · stories v2.1: the dialogue act

**How to play:**
- Run Vite on the repo root: `npx vite --config vite.config.ts --port 5332 --strictPort --bypass-lock`. Then open `http://localhost:5332/prototypes/round2-stories/index.html`.
- Flags:
  - `?fixture=polyglot|specialist|partial|starter` (night-owl is the default)
  - `?precision=coarse`, `?reduced`, `?layout=portrait`, `?slide=<id>`, `?muted`, `?standin`
  - `?nocontent` removes `report.content`: no seal, no act, no drawer, "We didn't look."
  - `?presentation`: no drawer, no swear jar (the one-word fallback plays)
  - `?consent=1` (test only) pre-ticks the second seal. In real use it is never pre-checked.
- In the browser demo, tick **"Also count what you typed (optional)"** on the start screen to get the act. With the seal off, the film is v2 (17 slides on night-owl).
- v1 and v2 are frozen at `prototypes/round2-stories/v1/` and `v2/`.

## Takeover

The previous agent hit the account's weekly limit mid-run. On disk and in its thread:

**Done:**
- the content engine (`content.js`), which matches the copywriter's lint line for line on all five fixtures;
- the estimate formatter, mirrored from the report: nightshift now says "≈ 170";
- the adapter (`content-api.js`);
- the act's slides (`slides3.js`);
- the seal, drawer and word-stat UI (`content-ui.js`);
- the `main.js` wiring;
- the switch to the music owner's dialogue states;
- both reference-sim comparisons at 0 ms;
- legibility runs;
- a drawer keyboard test at 23/23.

**Not done:**
- the privacy-review decision (endpoints return 404; only kept phrases leave; Hide is the default);
- share captions;
- the limiter analysis (the unlimited render was 16-bit, so the starter's +1.33 dBTP over was clipped to 0 dBFS and couldn't be measured);
- flash, CSP and the copy lint of the new lines;
- recordings, contact sheets and NOTES.

Its in-progress files were consistent; nothing needed reverting.

## What changed in this pass

### Privacy rule (orchestrator decision 2, `FIX-BRIEF.md` H1/M3/L3)
All of it lives in the one adapter, `prototypes/round2-stories/content-api.js`, with the drawer mirroring it:

- **Hidden-first.**
  - Every candidate starts `hidden`, and list descriptors carry no text.
  - A term exists in the page only between Reveal and a decision.
  - Keep requires a reveal first.
- **Hide is the default.**
  - After a reveal, focus lands on **Hide**: Enter hides. Hide comes first and carries the yellow emphasis; Keep is outlined.
  - `finalize()` hides every candidate that wasn't explicitly kept. It runs when the user presses "Play with N kept", and also when they leave the drawer any other way (→, a tap, an edge click).
  - After that, review memory holds only kept candidates. Revealed-but-undecided terms are dropped.
- **L3.** Hiding a phrase also drops every candidate containing it **and its component words or sub-phrases**, even ones kept earlier: hide wins. For example, hiding "still failing" removes 6 candidates, including the word "failing". The dropped records lose their string (`term = null`).
- **Nothing unkept leaves.**
  - `kept()` is the only way out, and only the act's phrase-of-the-year slide reads it.
  - The share card reads only `shareableContentStats` (curated lexicon counts, opt-in, default off). It never reads `content.private` or `content.safety`.
  - Save image exports only the card.
- **The 404 rule.**
  - Live mode treats a 404 (or any failure) from `/api/content/phrases` as "no review": nothing kept, no throw.
  - It stops asking after the first 404, and `finalize()` returns empty.
  - The demo never calls the network: the fixtures run the local simulator with identical semantics.
- **The drawer can't be skipped by accident.**
  - A → carried over from the previous slide's double tap (under 1 s in) is ignored.
  - The edge arrows are hidden while the drawer is open, so a stray click can't skip the review.
  - The drawer still never auto-advances.

### Main event (decision 4)
"We only counted." now plays whenever content is on. Before, partial fell back to "We don't know." because the bank beat's fact half (tool names) was ineligible.
- The words are still the bank's own: the `content-main-event / only-counted` text, cut after the question.
- Without content it stays "We didn't look."

### Share captions
Captions come from `content-share-caption`: picked stats set the bank's `ui.shareContent*` flags.
- The bank makes every caption ineligible when `report.isDemo`, so the public fixtures never show one. That is the bank's rule, and it is tested both ways.
- Night-owl's two swear terms tie (26 and 26). With no unique "most-typed", the bank falls back to the generic caption, and the censored swear caption never names a term.

### Ledger
Each apology row is now stamped on its tick, filling over 2 frames instead of an eighth note. The picture hit is as dry as the tick under it (see Sync).

### Tools (new or extended, in `prototypes/round2-stories/tools/`)
| Tool | What it does |
| --- | --- |
| `contentapi.mjs` | Adapter rules, offline: hidden-first, finalize, L3, live 404 and live finalize. |
| `drawer.mjs` | Now 27 checks, including Hide-by-default, Done or skip leaving only kept phrases, the card checked against **every** private term in the fixture, no demo caption, and fixtures without swear stats. |
| `lintcopy.mjs` | Now lints every content line: the act in both modes with hero type, the punchline, the seal and drawer copy (all states), word-stat labels, captions, and our three chrome labels. It also flags unfilled `{tokens}`. |
| `csp.mjs --content` | Ticks the seal; keeps one phrase and hides one; plays the act; picks a word stat. |
| `limiter.mjs` | The pumping analysis. |
| `musiccompare.mjs` | Now renders the unlimited mix as 32-bit float. |
| `slidelists.mjs`, `drawershot.mjs` | Slide lists per fixture and mode; drawer stills. |

## Each fixture's story
The act sits after `bounce` and before `mainevent`. `phrases` is the drawer. All lines are from the bank; variant ids are shown after the dot.

| Fixture | Mode | Slides |
| --- | --- | --- |
| **night-owl** (26) | content, 1 kept | compact · ourturn · summary · harnesses · quiz · reveal · soclose · crew · orchestra · pilot · bounce · **phrases · c0 · c1 · c1b · c2 · c3 · c4 · c5 · c6** · mainevent · nightshift · night · talk · identity · share |
| | act | c0 bridge.act-two · c1 catchphrase.top-line ("Great question" ×452) · c1b phrase.mug ("still failing", 26+ sessions) · c2 apology.ahead-and-sorry (452 / 26) · c3 manners.on-file · c4 swear-jar.office-hours (52, censored) · c5 confidence.mixed-reviews · c6 why.late-hours (22:00) |
| | nothing kept (25) | same without c1b |
| | presentation (24) | no drawer; c4 → one-word.continue |
| | no content (17) | the v2 film; "We didn't look." |
| **polyglot** (20) | content, 1 kept | ourturn · summary · harnesses · quiz · reveal · crew · pilot · bounce · **phrases · c0 · c1 · c1b · c3 · c4 · c5** · mainevent · nightshift · talk · identity · share |
| | act | catchphrase.top-line · phrase.mug ("rainbow parser") · manners.on-file · one-word.continue · instruction.plain. No apology or why: not eligible. |
| | nothing kept / presentation / no content | 19 / 18 / 13 |
| **specialist** (20) | content, 1 kept | compact · ourturn · summary · harnesses · quiz · reveal · crew · pilot · bounce · **phrases · c0 · c1 · c1b · c4 · c5** · mainevent · nightshift · talk · identity · share |
| | act | catchphrase.daily-affirmation · phrase.mug ("dependency boundary") · one-word.continue · confidence.tests-declined. That's 3 core slides: the minimum to play. |
| | nothing kept / presentation / no content | 19 / 18 / 14 |
| **partial** (11) | all modes | ourturn · summary · harnesses · quiz · reveal · pilot · mainevent · nightshift · talk · identity · share. The act is **skipped** (fewer than 3 eligible), so there is no drawer. |
| **starter** (11) | all modes | ourturn · summary · harnesses · quiz · reveal · crew · pilot · mainevent · talk · identity · share. The act is **skipped**, so there is no drawer. |

Main event: "We don't know. We only counted." in every content mode on all five; "We don't know. We didn't look." with no content. Source: `measure/slide-lists.json`.

## Verification
| Check | 1440×900 | 390×844 | Target |
| --- | --- | --- | --- |
| Text overlaps (every frame at 15 fps; entrances, holds, quiz states). Five fixtures with 1 kept, plus night-owl no content, presentation and reduced. | **0** in all 8 runs (1,717–5,041 frames each) | **0** in all 8 runs | 0 ✓ |
| Text out of frame | **0** | **0** | 0 ✓ |
| Smallest text (median on screen) | **22.5 px** | **14.4 px** | ≥ 22 / ≥ 14 ✓ |
| Drawer HTML text (size, in viewport, no overlaps) | ≥ 14 px, 0 overlaps; buttons in view | ≥ 14 px, 0 overlaps; Hide all and Done in view (the panel scrolls 63 px) | ✓ |
| Flashes, max in any 1 s (60 fps, the whole 26-slide night-owl timeline, 1 kept) | **1** (red 1) | **1** (red 0) | ≤ 3 ✓ |
| … reduced motion | **1** (red 0) | | ≤ 3 ✓ |
| Keyboard + pointer (`keys.mjs`; live page, real AudioContext) | **26/26** on all 5 fixtures, content on and off; night-owl reduced 26/26 | **26/26** on all 5, content on and off | ✓ |
| Drawer, seal, share toggles by keyboard (`drawer.mjs`) | **27/27** night-owl, **27/27** polyglot | **27/27** night-owl, **27/27** night-owl reduced, **27/27** specialist | ✓ |
| Adapter privacy rules (`contentapi.mjs`, no browser) | **20/20** (all 5 fixtures, L3, live 404, live finalize) | | ✓ |
| Copy lint (product lint + house rules) on every rendered line | **689 lines, 0 problems** with content; **270, 0** without; bank lint `lint-content.mjs --fixtures`: **0 violations** | | ✓ |
| Engine ↔ copywriter's lint | identical beats on all 5 (30/19/15/10/5); estimate mirror vs `src/analytics/dataset.ts`: **107 values, 0 mismatches** | | ✓ |
| CSP: production build with the CLI's exact header | With content (seal, keep 1, hide 1, all 8 act slides, a word stat, Save image): **0 violations, 0 page errors, 0 external requests, 0 failed assets**, PNG saved. Without content: same. | | ✓ |
| Music vs the reference sims (same taps, the player's own engine, offline) | **night-owl-dialogue:** 26 slide zeros and 29 cues (11 ledger ticks, the jar coin, the split, the why clock), all **0 ms**; correlation **1.000**; null residual **−26.5 dB**; short-term loudness within **0.2 LU**. **starter:** 11 + 11, all **0 ms**; **1.000**; **−25.6 dB**; **0.2 LU**. | | |
| Walkthrough loudness (LUFS-S, 3 s) | **5.6 LU** span (−16.4 to −10.8); largest unaccented slide-change move **2.1 LU** (crew; act slides ≤ 1.3 LU); true peak −1.3 dBTP | **5.5 LU** (−16.4 to −10.9); **2.2 LU**; −1.4 dBTP | ≤ 6 LU, ≤ 4 LU unaccented |
| Picture vs scheduled audio on the muxed walkthrough | **32/32 within one frame** of the schedule, median 0 ms; the 11 ledger ticks land at +33 ms (one frame: the row's stamp shows on the next frame) | **31/31 within one frame**, median 0 ms | |
| Slide draw cost p95 (JS frame build + retained-stage diff), run alone | 0.8–4.7 ms; act slides 1.0–2.5 ms | 0.6–5.4 ms (DPR 3); act 0.9–3.7 ms | |
| Bundle (production build) | JS **324.5 kB raw / 123.7 kB gzip** (v2: 123.8 / 48.7) | | |

**How these were run.** Partway through, the machine was overloaded and the orchestrator asked for one browser job at a time.
- **Re-run alone, after that rule:** flash, draw cost, the phone recording and its sync.
- **Desktop walkthrough:** recorded while my flash runs were still going. Recordings use a virtual clock and an OfflineAudioContext, so frames and audio come out the same under any load. Its sync was measured on the file itself (32/32 within one frame).
- **Run in parallel earlier (also virtual-clock):** legibility and the music comparisons. Their results don't depend on load.
- **Keyboard tests:** the earlier parallel runs passed under load. Their real-time checks only get easier on an idle machine.
- **GPU:** Chrome now runs on the NVIDIA RTX 3060 instead of the Intel iGPU, so draw-cost numbers aren't directly comparable with v2's.

### The limiter (decision 3)
The orchestrator asked: before limiting, starter peaks at +1.33 dBTP and night-owl at −0.59 dBTP. Does the master safety stage pump there?

Method: `tools/limiter.mjs` on the player's own offline renders of the reference taps.
- Stage off is rendered as 32-bit float, so the overs are real; the earlier 16-bit render clipped them to 0 dBFS.
- GR is measured per 10 ms, stage on vs off, aligned for the 6 ms lookahead; the first 100 ms (lookahead start-up) are skipped.
- Loudness: momentary (400 ms) and short-term (3 s), stage on vs off and on vs the reference, ±2 s around every over.

| Walkthrough | Over (where) | Raw peak | Max GR | GR > 1 dB | Recovered after last over | Momentary on vs off | Momentary / short-term vs reference |
| --- | --- | --- | --- | --- | --- | --- | --- |
| starter | 10.68 s, harnesses downbeat | −0.48 dBFS | 0.62 dB | 0 ms | 18 ms | 0.2 LU | 0.2 / 0.1 LU |
| starter | 22.67 s, reveal downbeat + accent | −0.85 dBFS | 0.37 dB | 0 ms | 1 ms | 0.1 LU | 0.2 / 0.1 LU |
| starter | **28.00 s, groove → crew downbeat** | **+1.33 dBFS** | **2.16 dB** | **40 ms** | **14 ms** | 0.9 LU | **0.3 / 0.1 LU** |
| night-owl-dialogue | 116.00 s, identity chorus downbeat | −0.59 dBFS | 0.48 dB | 0 ms | 13 ms | 0.2 LU | 0.1 / 0.2 LU |

Over the whole walkthrough, GR exceeds 0.1 dB for 180 ms (starter) and 60 ms (night-owl), and exceeds 1 dB for 40 ms (starter only). Every over sits on a section downbeat, where the 220 ms fade of the old section overlaps the incoming bar and its key hit.

**Verdict: no pumping.** The stage catches each transient for tens of milliseconds and lets go within 20 ms. Short-term loudness moves ≤ 0.2 LU, matching the reference's own offline limiter (≤ 0.3 LU momentary). The one 0.9 LU momentary dip against the unlimited mix is the over itself being caught: the reference dips the same way (0.3 LU apart).

**But the ceiling isn't the reference's.**
- Limited true peak: **−0.9 dBTP** on starter and **−1.2 dBTP** on night-owl. The reference's offline limiter holds **−1.5 dBTP**.
- The browser stage is a DynamicsCompressorNode (threshold −1.5 dB, ratio 20, 1 ms attack). It is not a brickwall: a +1.33 dB over leaks ~0.6 dB and inter-sample peaks.
- Under a −1 dBTP delivery rule, starter fails by 0.1 dB.
- Fix options: a true-peak AudioWorklet limiter (self-hosted, so CSP-safe), or having the music owner trim the crew downbeat's overlap at the source. I left the stage unchanged because changing it would break the 0 ms / −25 dB parity with the reference.

## Deliverables (this folder)
- `walkthrough-1440x900.mp4` and `walkthrough-390x844.mp4` (DPR 2):
  - night-owl with the act;
  - simulated taps at a reading pace; the reader keeps one phrase and taps on from the drawer after 5.5 s;
  - the real adaptive score rendered offline from the controller's own schedule and muxed.
- `.timeline.json` and `.wav` beside each walkthrough.
- `keyframes-<fixture>-<size>/` and `contact-<fixture>-<size>.png`: all five fixtures with 1 kept, plus `night-owl-nocontent`, at both sizes.
- `measure/`:
  - `legibility-*`, `keys-*`, `drawer-*`, `contentapi.json`, `contentcheck.json`, `copy-lint.json`, `lint-content-fixtures.txt`;
  - `csp-prod.json` and `csp-prod-content.json`;
  - `flash-night-owl-*`;
  - `music-vs-*.json` and `limiter-*.json` (with the four renders);
  - `loudness-*` and `sync-*`;
  - `slide-lists.json`.
- `work/`: in-progress sheets, drawer stills (`work/drawer/`), logs.

## Known weaknesses (honest)
- **Limited true peak −0.9 dBTP on starter** (above).
- **Three chrome labels aren't from the bank:** "Word stats on your card", "Include the swear jar (censored)", "Done" (the word-stat picker). The bank has no beats for them. They pass the lint, but the copywriter should own them.
- **Bundle.** It's 2.5× v2, mostly the full copy bank, the lexicon table and `share.ts`. Splitting the terminal-only beats out of the bank and lazy-loading the content chapter would win most of it back.
- **The live path is untested against a server.** The live adapter is exercised only with a mocked `fetchJson` (404, and a present API). There is no `src/web` UI to run it against, which is the point of the 404 rule.
- **The why clock** is the night slide's big digital hour, not its dial: a rhyme in type more than in drawing.
- **partial and starter.** The act is skipped (fewer than 3 eligible), but content is on. The main event says "We only counted." and the share card still offers opt-in word stats (starter: Please 3, Thanks 3). Neither references the act. Both follow decision 4 and the brief's share rules, but a starter user sees word counts without an act.
- **Drawer on the phone.** The panel scrolls (711 px of content in 648 px) once a chip is revealed. Hide all and Done stay in view, but the last chip row needs a scroll.
- **Presentation mode** is a checkbox on the seal (bank copy). The bank's interstitial ("Presentation mode is on…") isn't shown.
- **Inherited from v2:**
  - the count-in wait;
  - partial's session-share harness slide;
  - the 7 s hold cap;
  - Chromium-only verification (no Safari, Firefox, real phone, screen reader or PEAT pass);
  - the Safari compressor calibration.
- **Captions.** Tested only in Node: the demo can't show them, by the bank's rule.
- **The walkthrough's drawer** opens with the phrase already kept (`?keep=1` keeps it through the review at load). The recording shows the kept chip and the reader tapping on, not the reveal → Keep gesture. The keyboard test and `work/drawer/` stills cover the gesture.
- **The phone drawer in headless Chromium** reports `hover: hover`, so the stills were taken with the edge arrows present. They're now hidden while the drawer is open.
