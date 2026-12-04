# Engineering review: Coauthored 2026 proof v1 (performance, accessibility, privacy, factual integrity)

Reviewed 2026-12-04 (`prototypes/round2-proof/`, `cast.js`, `kit.js`, `motion.js`). I did not build it. Nothing outside this `review/` folder was changed.

**Verdict:** do not use this proof as the production base as it stands. Keep the time-pure `frameAt(t)` and the audio clock. Rewrite the runtime and renderer around them, and fix the factual and accessibility failures in the script and layout first.

**Gates: privacy PASS (with a condition) · accessibility FAIL · factual integrity FAIL.** Technical execution: **4/10**.

## How it was measured

- Vite dev server on port 5352 (stopped afterwards). Playwright Chromium on Windows 11, i7-11800H, Intel UHD via ANGLE/D3D11, 165 Hz panel.
- Playback was headed and in real time. CPU throttling used CDP `Emulation.setCPUThrottlingRate`. The 390×844 runs used DPR 3, mobile and touch flags. This is not a phone.
- **The machine was busy.** Other processes held the host CPU at 62–86 % during the runs. Absolute timings are pessimistic and run-to-run spread is large. Repeat them on a quiet runner and a real phone. The failures below are large enough that I do not expect that to reverse them.
- A first pass was discarded: Windows occlusion throttled rAF to 1 Hz. It was rerun with occlusion throttling disabled.
- The CSP test used a Vite production build of the proof, served (a) by the real `src/cli/server.ts`, compiled into a temp folder, and (b) by a static server sending the same header with a wider MIME list.
- Raw data and scripts: [engineering-evidence/](engineering-evidence/). Scripts run from the repo root; they are review harnesses, not maintained tests.

**Not tested:** Safari, Firefox, a real phone, real speakers or headphones (audible latency), NVDA/VoiceOver, PEAT/Harding. A true hidden tab could not be emulated: a minimised Playwright window kept `visibilityState = "visible"`.

## 1. Performance

### Real-time playback, all 26 s

The film is 26 s (`DURATION = 26`), not 24. rAF gaps quantise to 6.06 ms on this panel. Each cell lists the three runs (untraced 1 / untraced 2 / traced).

| Config | rAF gap p50 ms | p95 ms | p99 ms | rAF callback p95 ms | fps | Long tasks ≥50 ms (max) |
| --- | --- | --- | --- | --- | --- | --- |
| 1440×900, 1× | 24.2 / 18.3 / 18.1 | 36.5 / 30.4 / 24.3 | 48.5 / 42.5 / 30.5 | 11.2 / 8.6 / 6.7 | 40 / 48 / 61 | 5 (147) / 3 (73) / 1 (61) |
| 1440×900, 4× | 54.5 / 54.6 / 66.6 | 139.4 / 121.2 / 169.8 | 175.8 / 145.4 / 206.1 | 47.2 / 37.8 / 52.3 | 15 / 16 / 13 | 204 (253) / 228 (210) / 232 (234) |
| 390×844, 1× | 6.3 / 6.3 / 12.1 | 24.2 / 24.2 / 24.5 | 30.4 / 30.4 / 36.4 | 7.4 / 6.8 / 8.6 | 93 / 94 / 80 | 1 (90) / 1 (77) / 1 (119) |
| 390×844, 4× | 42.4 / 48.4 / 60.6 | 115.3 / 145.3 / 224.1 | 175.8 / 175.8 / 515.1 | 39.8 / 44.4 / 53.1 | 19 / 17 / 12 | 149 (218) / 169 (212) / 185 (1088) |
| 1440×900, reduced motion, 1× | 18.2 | 30.4 | 42.4 | 9.0 | 50 | 2 (87) |

- **Main-thread work per animation frame** (traced, 1440×900, 1×): p50 9.7, **p95 21.1**, p99 26.8 ms. Thread CPU time, which is less sensitive to contention, gives p95 20.8 ms. At 390×844: p95 24.0. The budget is 8 ms (4 ms at 120 Hz).
- **Worst section is 8–12 s** (the 994-cell counter): 7–11 fps at 4× on desktop untraced (6 traced), 27–49 fps unthrottled.
- **Heap:** V8 peak 5.6–9.8 MB, 3.0–3.35 MB after GC. After 10 restarts, 2.78 → 2.94 MB. Passes. The decoded 28 s stereo buffer adds about 10.8 MB outside the V8 heap (calculated, not measured).
- **DOM elements:** 33 at start, 65–370 in most scenes, **~1,190** during 8–12 s and 16–17 s.

### Is the per-frame SVG rebuild the bottleneck? Yes

Traced 1440×900, 1×, ~1,680 draws: layout 4.16 s, style recalc 2.81 s, paint 2.54 s, HTML parse 2.20 s, layerize 1.37 s, pre-paint 0.95 s, commit 0.48 s. Main-thread task time was 19.7 s of ~28 s. Raster (3.3 s) runs off the main thread.

Microbenchmark (headless, 1920×1080 composition, host 74 % busy):

| Section | Max elements | Max markup | String build p95 | `innerHTML` p95 | Forced style + layout p95 | Total p95 | Frames identical to the previous one |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 0–8 opening | 177 | 11 KB | 0.6 | 1.3 | 2.2 | 3.8 ms | 16 % |
| 8–12 guess | 1,173 | 85 KB | 1.5 | 8.3 | 12.7 | **23.6 ms** | 1 % |
| 12–18 reveal | 1,169 | 73 KB | 0.9 | 6.1 | 5.3 | **11.9 ms** | 13 % |
| 18–26 night | 355 | 26 KB | 1.3 | 4.0 | 5.3 | **9.9 ms** | 23 % |

The JS maths is cheap. Destroying and re-parsing the tree is not: poses change at 12 fps but everything is rebuilt at display rate, including 1,000 static `<rect>`s and the giant numerals. Hiding the grain overlay (`mix-blend-mode`) made no difference at 4×; the 1× result was too noisy to call.

### Weight (production build of the proof)

| Asset | Raw | gzip |
| --- | --- | --- |
| JS (one chunk) | 43.5 kB | 18.6 kB |
| CSS | 2.5 kB | 1.0 kB |
| Dela Gothic TTF | 2,508.8 kB | 1,584.5 kB |
| Archivo TTF | 658.6 kB | 257.0 kB |
| Martian Mono TTF | 148.5 kB | 78.4 kB |
| DotGothic16 TTF (**bundled, never loaded**) | 2,069.2 kB | 813.6 kB |
| `fine-grain.png` | 1,521.7 kB | 1,522.2 kB |
| `shortcut-parade.ogg` | 452.1 kB | 440.0 kB |

About 5.35 MB raw is fetched before and during the first play. The server sends raw bytes. The WAV fallback is 8.1 MB. Adding 18.6 kB of JS to today's 96.4 kB initial bundle lands at about 115.0 kB, exactly the limit (arithmetic, not a combined build).

## 2. Gate table

| Gate (source: ENGINEERING.md, BRIEF.md) | Result | Evidence |
| --- | --- | --- |
| Frame work p95 ≤ 8 ms at 60 Hz | **FAIL** | 21 ms per animation-frame task at 1× |
| Frame work p95 ≤ 4 ms at 120 Hz | **FAIL** | same |
| rAF gap p95 ≤ 17.5 ms | **FAIL** | 24–37 ms at 1×, 115–224 ms at 4× |
| No ≥50 ms task during playback | **FAIL** | 1–5 at 1×, 149–232 at 4× |
| Initial JS ≤ 115 kB gz | PASS alone, **at the limit merged** | 18.6 kB; ~115.0 kB merged |
| Timeline + renderer glue ≤ 12 kB | **FAIL** (estimate) | the 18.6 kB chunk is all glue, cast and glyphs |
| CSS ≤ 15 kB gz | PASS | 1.0 kB |
| First-scene fonts ≤ 100 kB WOFF2 | **FAIL** | 3.3 MB of TTF |
| Heap ≤ 30 MB, ≤5 MB growth over 10 replays | PASS | ≤9.8 MB, +0.16 MB |
| CSP: 0 violations, 0 eval, 0 workers, 0 `style=` markup | PASS | full playback, normal and reduced. `body`, `#frame`, `.grain` get CSSOM styles, which are allowed |
| 0 external requests | PASS | none |
| Works when served by the real CLI server | **FAIL** | blank (bug E1) |
| Score sync | PASS in software, unverified on hardware | −22 to −2 ms, using the same `getOutputTimestamp` mapping the app uses |
| Pause stops picture and sound | PASS | 0.000 s movement, 0 live sources |
| Hidden tab / audio interruption | **FAIL** | bug E4 |
| Font licences | PASS for licence, **FAIL for notices** | OFL texts present, no Reserved Font Names; none of Archivo, Dela, Martian, DotGothic or the CC0 drum samples is in `THIRD_PARTY_LICENSES.md`, and no OFL text ships in the build |
| **Privacy gate** | **PASS, conditional** | section 5 |
| **Accessibility gate** | **FAIL** | section 4 |
| **Factual-integrity gate** | **FAIL** | section 6 |

## 3. Bugs, each with a repro

### Runtime

- **E1. Blank experience under the real CLI server (blocker).** Build the proof and serve it with `startLocalServer`. `MEDIA_TYPES` has no `.ttf`, `.ogg`, `.wav` or `.json`, so all three used fonts return 404. `document.fonts.load` rejects, `M.ready` is never set, and `draw()` returns forever: 3 SVG nodes, no sound, empty HUD. The audio files 404 too. `cues.json` would also 404. The CSP is not the cause. The existing `csp-check.mjs` missed this because it only added the header to the Vite dev server in capture mode.
- **E2. Every seek or restart during playback adds another rAF loop (blocker).** Press Enter, then → six times: **7 draws per frame**. Press R: 9. Press → twenty more times: **29 draws per frame**. `seek()` and `R` start a new loop before the old callback sees `running = false`. Cost grows until pause.
- **E3. `R` starts playback twice.** `seek(0)` calls `play()`, then `if (!running) play(0)` also fires because `play()` is still awaiting.
- **E4. No `visibilitychange`, `pagehide` or `statechange` handling.** With the window minimised, audio ran on and the film finished unseen. With the AudioContext suspended externally (`__ac.suspend()`), the picture advanced **2.04 s in 2 s of silence**, then jumped back on resume (the timestamp is extrapolated with `performance.now()`).
- **E5. Space twice while audio is loading does not pause.** Delay the `.ogg` by 1.5 s and press Space twice: it plays, with two sources created and two rAF loops.
- **E6. → near the end restarts the film.** While playing past ~25.7 s, → gives `seek(26)` → `play(26)` → `from = 0`.
- **E7. The music tail is cut.** The source is stopped at 26.0 s of a 28.0 s file whose cue sheet says `tailMode: resolve`.
- **E8. Seeking while paused freezes an impact frame.** Pause before 12 s and step → to 12.00: a full-screen blue-on-pink inverted frame with no brand or rail, which looks broken ([image](engineering-evidence/paused-seek-12.png)). 23.0 does the same with the 50 % white shutter.
- **E9. Browser shortcuts are hijacked.** Alt+← and Cmd+← are `preventDefault`ed (Back stops working) and also seek.
- **E10. Arrows act behind the start screen**, moving the start time invisibly.
- **E11. Ctrl+R and Ctrl+M reach the single-letter handlers** (by code: no modifier check; Ctrl+M mutes, Ctrl+H toggles the HUD).
- **E12. Nothing is bound to data.** Every number and line is a literal in `scene.js`; the fixture is never loaded. `starter`, `partial` or any real report would show night-owl's year.

Working correctly: pause and resume position, mute and unmute, replay from the end, single-source audio after each seek, drift after seeks (−9 to −2 ms), resize between landscape and portrait.

## 4. Accessibility: FAIL

### Controls and screen readers

- **Touch users have no controls.** After Start there are 0 buttons and a tap does nothing. No pause, mute, replay or skip on a phone (WCAG 2.2.2).
- **Mute is undiscoverable** and has no state indicator. The only hint is a 12 px HUD at 65 % opacity with `mix-blend-mode: difference`, which wraps over the art at 390 px and mentions Space to pause even on touch.
- Single-letter shortcuts M, R, H cannot be turned off or remapped (2.1.4).
- The start button autofocuses with a visible ring and Enter works. After it is removed, focus falls to `body` and there is nothing else to focus.
- Seeking is one beat (0.33 s): about 78 presses to cross the film. There is no previous/next card.
- **Screen reader exposure:** the live region announced 16 cards in order. But the guesses "200 h" and "600 h" are never announced, so "Higher." means nothing. "23:39 peak" is never announced. "Higher." repeats as identical text.
- The accessibility tree also exposes the raw SVG text, rebuilt every frame: overprint plates read twice ("How many, How many, hours?, hours?"), per-glyph kana with no `lang="ja"`, and the HUD changing continuously. Hide the stage and HUD (`aria-hidden`) and provide one DOM transcript.
- Without sound the film is readable; the music carries no information. But Start always turns sound on; there is no silent start.
- Browser zoom does not enlarge text: the stage is rescaled to the viewport (a caption is 30.6 device px at both 100 % and a simulated 200 %) (1.4.4).

### Reduced motion: not dignified yet

Good: no shake, camera, impact frames, flash, smears, reel roll or hops; the media query and `?reduced` both work; at most 1 flash per second.

Problems:
- `RM_KEYS` is out of step with the cue times, so cards are late or nearly skipped. **"Six short of a thousand." shows for 0.6 s** (16.4–17.0; needs 1.64 s). "Your agents did this 260 times." is complete for 0.6 s. "41 days" arrives 0.8 s late.
- 0–1.2 s is a blank page with a cursor.
- It autoplays with sound on the same timer. ENGINEERING.md asks for manual advance, composed stills and an explicit Play.
- It still rebuilds the whole SVG every frame to show still images.

([stills](engineering-evidence/reduced-frames.png))

### Flash analysis (WCAG 2.3.1)

Method: all 1,561 frames at 60 fps from the capture hook, relative luminance, transition = reversal ≥0.1 with the darker side <0.8. A screen-level transition needs ≥25 % of some ⅓×⅓ window to change on the same frame. A flash is a pair of opposing transitions; the limit is 3 in any 1 s. This approximates the area rule. It is stricter than a pure in-phase flash test for moving patterns, and it is not a PEAT result.

| Event | Max flashes in 1 s | Result |
| --- | --- | --- |
| 8.0 cut to black | 1 transition | pass |
| **12.0 impact frames** (ink → pink → yellow → blue; mean luminance 0.25 → 0.58 → 0.28) | **1** | **pass** |
| 23.0 shutter (0.16 → 0.38 → 0.16) | 1 | pass |
| Saturated red (BASH) | 0 above the area threshold | pass |
| **19.0–19.9 odometer reels** ([frames](engineering-evidence/reel-frames.png)) | **23** desktop, 1 portrait | **fail on this test** |
| **22–23 running clock** with the shutter | **4** desktop | **fail on this test** |
| Reduced motion, whole film | 1 | pass |

Per sampled cell, reels reach 21 opposing flashes per second on 42 % of the desktop frame and 23 on up to 9 % of the portrait frame. Mean frame luminance stays smooth (0.14–0.23): this is huge, high-contrast yellow-on-navy shapes scrolling fast, not a global strobe. Treat it as a real photosensitivity risk. Slow the reels (at most 3 digit changes per second per window), lower their contrast while rolling, or crossfade, then verify with PEAT. The impact frames are within limits. Holding or alternating the arrows across 12.0 can replay them faster; fixing E8 also covers that.

### Caption contrast and size

Measured against the real pixels behind each string ([desktop](engineering-evidence/estimate-frames.png), [portrait](engineering-evidence/mobile-frames.png)). "Worst 5 %" is the 5th percentile of those pixels.

| Text | Median | Worst 5 % | On-screen size 1440 / 390 | Result |
| --- | --- | --- | --- | --- |
| "That's ≈ 41 days." | 4.09 | **1.11** desktop | 30.6 / 14.7 px | **FAIL**: sits on the pink 9 and yellow plate on desktop; below 4.5 on phones |
| "Six short of a thousand." | 4.09 | **1.11** desktop | 34 / 14.9 px | **FAIL**, same |
| "So close." | 2.72 desktop | **1.11** | 142 / 61 px | **FAIL** (<3:1) |
| Paper on blue generally (brand, rail) | 4.09 | 3.99 | 16.6 / ≤10 px | **FAIL** for small text |
| "200 h" / "600 h" pink on ink | 5.68 | 2.74 (strike bar) | 43 / 23 px | pass |
| Night ruler labels (55 % opacity) | 4.6–5.0 | 4.46 | 11.3 / **5.4 px** | **FAIL** legibility |
| "23:39 peak" | 10–12 | 9.9 | 11.3 / **5.4 px** | **FAIL** legibility |
| Brand, rail index, "/compact 2026" | ≥15 on paper/ink | – | – / **7.9–10 px** | too small on phones |
| Main headlines and night lines | pass | | ≥20 px | pass |

A landscape phone (844×390) has the same problem.

### Reading time (rule: 200 ms + 60 ms per character)

| Card | On screen | Needed | Note |
| --- | --- | --- | --- |
| "Your agents did this 260 times." | 1.17 s complete (2.0 s including word-by-word build) | 2.06 | fail; borderline if the build counts |
| "820 sessions." | 0.50 | 0.98 | **fail** |
| "295 days." | 0.50 | 0.74 | **fail** |
| "Six short of a thousand." | 1.00 | 1.64 | **fail** |
| "would have done it." | 1.00 | 1.34 | **fail** (the first half stays up, so the sentence gets 2 s) |
| "We need to talk about 03:58." | 1.35 | 1.88 | pass in practice: the last frame holds |
| Everything else | ≥ requirement | | "Higher." 1.0 / 0.5 s is short but repeated |

## 5. Privacy: PASS, with a condition

- 0 external requests, 0 workers, no telemetry, audio and fonts are same-origin. No eval in the built chunk.
- Nothing on screen contains dates, project names, paths, models or costs. The proof has **no export**, so share-output privacy is **untested**.
- **Condition:** `23:39` is `shareableStats["solar-noon"]`, marked `sensitiveByDefault: true` and `defaultSelected: false`. The film puts it, plus the 21:49 → 03:58 bedtime window, on its most screenshot-ready frame. That is acceptable for the user's own private playback. No default share card, clip or caption may include any of them, and the UI should treat a night-clock screenshot as sensitive.
- The `.mp4` captures use the synthetic fixture only.

## 6. Factual integrity against `night-owl.json`: FAIL

| On screen | Fixture | Verdict |
| --- | --- | --- |
| "260 times" | `totals.compactions` 260 | ✓ |
| "820 sessions." | `totals.sessions` 820 | ✓ |
| "295 days." | `capturedWindow.activeDays` 295 | ✓. The partial window (2 Jan–2 Dec, `isFullYear: false`) is never disclosed |
| "≈ 994 hours", 994 cells | `delegation.parallelism.wallClockHours` 994.3 | value ✓, but the product's own rounding gives **"≈ 990 h"** (`shareableStats.active-time`). The film and the share card would disagree |
| "≈ 41 days", 41 cells | 994.3 / 24 = 41.4 | ✓ |
| "Six short of a thousand", 1,000 slots, 6 empty | 1,000 − 994.3 = 5.7 | exact-looking arithmetic on an estimate; at the product's precision it would be "ten short" |
| "One more night would have done it." | 994.3 + 6.15 = 1,000.45 | true **only for the longest night**, which the film never says is the longest. An average active day is 3.4 h |
| "21:49" → "03:58", ruler | `rhythm.longestNight` 369 active min | ✓ |
| **"23:39 peak" drawn on that night's ruler** | `rhythm.solarNoon`: year-wide peak of **human prompt times** | **✗ False.** On 17–18 Sep the 23:30 bucket is 0.154; the night's actual peak is **0.611 at 03:00–03:30**, four times higher |
| "200 h", "600 h" | none (scripted) | typed by "the user's cursor", so presented as the viewer's guesses. Make it clearly a bit, or make it a real input |
| "≈" | | **Dropped from 17.0 to 19.0**: "So close." shows a cropped "94", then a clean "994", with no ≈ and no "hours". SCRIPT.md says it is never dropped. Those are screenshot frames |
| Rail kana, 18:00–03:00 axis | | ✓ (約 keeps the approximation) |

`copy-lint` on the 17 captions: 0 violations.

## 7. Maintainability: bringing it into `src/web/`

Reusable: `frameAt(t, layout, model)` is deterministic; the cast, numeral outlines and motion helpers are pure; the capture hook makes visual regression easy.

Required, mapped to ENGINEERING.md:

1. **Data.** Compile cues from `buildStory(report)`; remove every literal. Add eligibility rules (no longest night → no night scene; 1,000 − hours only when it is a small, honest gap), long-number layout, `estimate()` rounding, and all five fixtures plus empty.
2. **Transport.** Replace module globals with one `StoryTransport`: single rAF handle, generation counter, pause reasons (user, hidden, receipt, interruption), `{storyMs, contextSec}` anchor, gain ramps, cancellable async load, `dispose()`. Scene-level next/back, not only beats.
3. **Stage.** Mount once outside React's render cycle. Do not `innerHTML` per frame. Create each element once and update attributes/transforms only when values change (poses at 12 Hz); put the 994/1,000/41 cell grids and counter on one Canvas2D layer; cache numerals and characters as `<symbol>`/`<use>` or bitmaps; draw reduced motion once per card. Re-measure after this before considering anything heavier.
4. **Strings to DOM.** SVG strings built by concatenation are only safe while all input is literal. Once report text (handle, titles) flows in, `esc()` must cover attributes, or use DOM APIs. `esc()` does not escape quotes.
5. **Types and modules.** Move to TypeScript; absolute `/prototypes/...` imports and runtime fetches of `/production/...` must become bundled imports. `measure()` creates a canvas at import time; make it injectable for tests.
6. **Assets.** Subset to WOFF2 (Latin + digits + the exact kana used); drop DotGothic; shrink or generate the grain (a 1.5 MB noise PNG). Either synthesise the score as ENGINEERING.md proposes, or add a single audio MIME type to the allowlist, use a content-hashed asset and check Safari decoding (assumed risk for Ogg).
7. **Semantics.** A React layer owns the transcript, visible controls, focus and announcements; the stage is `aria-hidden`. Use the existing `useReducedMotion`, `isTypingTarget` and preference helpers.
8. **Notices and tests.** Update `THIRD_PARTY_LICENSES.md` and ship OFL texts. Add fake-clock transport tests (seek spam, pause during load, hidden/restore, loop count = 1) and a packed-server test that asserts every asset returns 200.

## 8. Ranked fixes

### Must fix before production

1. Remove or correct "23:39 peak"; keep ≈ on every appearance of 994; align rounding with the report (or change the analytics rule deliberately); say it is the longest night. (§6)
2. Make it render from the real server: bundled WOFF2, audio strategy, and a failure path so a font or audio error can never leave a blank screen. (E1)
3. One transport, one rAF loop; fix restart, load race and end wrap. (E2, E3, E5, E6)
4. Replace per-frame `innerHTML`; hit 8 ms at 4× on the guess and reveal scenes. (§1)
5. Visible, touch-sized play/pause, mute, restart and previous/next; pause on hidden and on audio interruption. (E4, §4)
6. Captions: give text a clear area off the numerals, ≥4.5:1, ≥14–16 px on phones, longer holds. (§4)
7. Tame the reels and running clock; verify with PEAT. (§4)
8. Re-author reduced motion: its own timings, manual advance, no blank start. (§4)
9. Data binding with eligibility and all fixtures. (E12)
10. DOM transcript, `aria-hidden` stage, announce the guesses. (§4)
11. Licence notices. (§2)

### Can wait

Paused-impact-frame polish (E8, easy), modifier-key handling (E9, E11), arrows behind Start (E10), music tail (E7), gain ramps, asset weight beyond the font subset, Canvas/WebGL options, small-character legibility.

## 9. Score

**Technical execution: 4/10** (10 % of the overall rubric).

- For: deterministic frame function; audio-clock sync within about 22 ms and clean pause/resume; clean under the CSP with no external requests; small JS and heap.
- Against: blank on the real server; draw loops multiply on seek; roughly 2.5× over the frame budget before throttling and 12–19 fps at 4×; no hidden or interruption handling; no touch controls; no data binding.

Gates: **privacy PASS (conditional) · accessibility FAIL · factual integrity FAIL.**
