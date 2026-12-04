# Coauthored 2026 · stories v1: the proof as a tap-through story

**Play:**
- With the repo's Vite server on 5331, open `http://localhost:5331/prototypes/round2-stories/index.html`.
- Flags:
  - `?fixture=starter`
  - `?precision=coarse`
  - `?reduced`
  - `?layout=portrait|landscape`
  - `?slide=<id>` (compact, ourturn, summary, quiz, reveal, soclose, night, talk)
  - `?muted`
  - `?fallback` forces the stand-in audio.
- `prototypes/round2-proof/` is untouched and still plays.

**Music:** the real per-slide manifest, `production/round2/music/slides/slides.json`, is in use everywhere, including both captures. The v4.1 stand-in slices stay behind the same interface as a fallback only.

## Deliverables (this folder)
- **`walkthrough-1440x900.mp4`** (67.5 s, 30 fps, AAC): simulated taps at a reading pace. One reader-done tap on ourturn, then two quiz guesses: 200 h → "Higher.", then 1,000 h+ → "Lower. Barely.". One tap on soclose; everything else auto-advances. A ring marks each tap.
- **`walkthrough-390x844.mp4`** (64.8 s, DPR 2 → 780×1688): the same pace, with one quiz guess (1,000 h+ → "Lower. Barely.").
- **Audio for both:** the real slide files and one-shots, rendered offline (OfflineAudioContext) from the exact schedule the story controller produced, then muxed.
  - `*.wav` is the raw render.
  - `*.timeline.json` holds the schedule, the taps and the slide/τ of every frame.
- **`keyframes-1440x900/`** and **`keyframes-390x844/`** (DPR 2): each slide's held state, plus the quiz's three verdicts. **`contact-*.png`** are the sheets.
- **`measure/`:** legibility (8 variants), flash (3 layouts), sync (2 captures), CSP (production build) and draw cost.
- **`work/`:** smoke stills and variant sheets.

## What was built
`prototypes/round2-stories/`:

| File | Role |
| --- | --- |
| `slides.js` | The 8 slides. Each is a pure function of its own local beat clock τ (0 = the file's entry hit, beats at n/3 s). The proof's drawing code, characters and grammar are re-timed per slide, not sliced from the film. |
| `kit.js` | The proof's shared grammar (plates, landings, hops, cell pattern, signs), plus living-hold helpers: idle hops on the beat, staggered blinks, breathing, drifting plates. |
| `audio.js` | Manifest loader and engine. The fallback serves v4.1 slices behind the same interface. |
| `main.js` | Controller, input, chrome, a11y, and tool hooks: `__stories`, `__study` and `__sim`. |
| `data.js` | Facts. It extends the proof's `factsFrom` with the quiz options, the summary and the talk line. |
| `tools/` | smoke, legibility, keys, flash (the proof's method), csp, record, keyframes, sync, drawcost. |

### The interaction (matches `src/web/App.tsx`)
- **Navigation:**
  - Progress segments at the top.
  - Tap the right two-thirds for next and the left third for back.
  - Press and hold (> 200 ms) to pause; release resumes, and a quick tap never pauses.
  - Keys: ← → / Space / Shift+Space / PageUp / PageDown / Home / End / 1–9, P or K to pause, M to mute.
  - Pause and sound buttons sit in the chrome; edge chevrons appear on hover-capable pointers only.
- **Auto-advance:** after the last element lands, a slide holds for 2.5 s + 60 ms per character of its held text (× 1.5 with reduced motion).
- **Skip:** a tap mid-entrance jumps to that slide's held state (picture and music jump together), and the next tap advances. A tap within the ≤ 167 ms eighth-note wait counts as "advance", so a quick double press doesn't skip twice.
- **Revisit:** going back to a slide replays its entrance.
- **One clock:**
  - The picture's τ is derived from the playing file: τ = output time − (when − τs).
  - Pause suspends the AudioContext, so the picture, the hold timers and the music stop together.
  - A hidden tab pauses.
- **Audio contract:**
  - The next slide's file starts on the next eighth note of the running music's grid (≤ 167 ms).
  - The old file fades out over 80 ms.
  - Loops use `loopStart`/`loopEnd` from the manifest.
  - **The picture keeps showing the outgoing slide until the new file actually starts, so every cut lands on the beat.** The progress bar answers the tap immediately.
- **One-shots:**
  - guess-low + higher (on the "Higher." verdict), guess-high, skip.
  - shutter at the night's 03:58 slam.
  - stinger: the talk file carries it at 1 s. The one-shot fires only if a skip jumps past it, so the stamp is never silent.
- **The quiz is interactive:**
  - The signs are real `<button>`s laid over the drawn signs, with the holder's body included in the hit area.
  - Keys 1 / 2 / 3. Enter works on a focused sign, and keyboard users get focus on the first sign.
  - No auto-advance while it waits; the progress segment blinks.
  - **Too low (first):** "Higher.". BASH is crushed with his sign, or TODO's sign is struck through red. It waits for another guess.
  - **Too low again:** a full-width "Higher.", the other signs spin away and the floor floods to the real number, then it advances.
  - **Too high:** "Lower. Barely." (or "Lower." when the guess is more than 10 % high). FORK is smug, the floor fills to 1,000 and the cells past ≈ 994 go hollow and blink.
  - **Tap outside the signs:** "Fine. We'll tell you.", the signs drop and FORK turns its back.
  - Options are one-significant-figure numbers near 0.2×, 0.6× and ≥ 1.0× of the estimate (200 / 600 / 1,000+). They are never equal to the shown answer. With too little data for two honest low guesses, the quiz is dropped.
- **Accessibility:**
  - Each slide has a heading and a plain-text summary (sr-only, focus moves to the heading on change when focus would otherwise be lost).
  - `aria-live` announces "Slide n of N: …" and the quiz verdicts.
  - Focus is visible: yellow ring + ink halo.
  - Reduced motion makes entrances 0.3 s fades or cuts, removes hops and camera kicks, and multiplies holds by 1.5.

### Slides and timing (night-owl; every hit on the real files' beat grid)
| # | id | Entrance → held (τ, s) | Settle | Hold |
| --- | --- | --- | ---: | ---: |
| 1 | compact | "Compacting" types over the crush; stomps at 0 and ⅔ (the music's taps); **260** slams at 2.0 with "/compact ×260"; the sentence at 3.0 | 3.3 | 6.7 |
| 2 | ourturn | Pink flood, the crew turns to camera on 0 (2 drawings), blinks at 0.5; "Now we compact your year." at 1.33 | 1.6 | 4.6 |
| 3 | summary | **820 sessions** stomps at 0; **295 days with an agent open · Jan 2 – Dec 2** at 1.0 (the file's second stomp); the stomped 2026 slab squeezes into the cube on the 1⅔ tap | 2.1 | 5.8 |
| 4 | quiz | The question at 0; the crew drops in, signs up at 1.33; then it waits | 1.6 | (waits) |
| 5 | reveal | ≈ 994 slams on 0 (2 impact frames), the cast is thrown onto the digits, BASH flies through; push into PATCH in the 9 at 0.67; cut back out to **≈ 994 / hours** at 1.67; "That's ≈ 41 days." at 3.33; all 41 cells complete on 8ths by 4.33 | 4.6 | 4.2 |
| 6 | soclose | "Six short of a thousand." and the 1,000-cell field pour on 0 (the music's dry tap); BASH rises; **"So close."** on 1.0 (the file's stab) | 1.3 | 4.5 |
| 7 | night | Cord click at 0, lights down on ⅓, the pool at ⅔ with "Your longest night. Thu 17 → Fri 18 Sep · 24 prompts"; the reel runs from 1.33; the six hour changes land on every other beat from bar 3 (2.67 … 6.0); 03:58 slams on bar 6 (6.67, shutter one-shot); "One more night like this would have done it." with the hatched ghost row at 8.0 | 8.3 | 5.5 |
| 8 | talk | The shutter on 0 holds 03:58; the digits collapse into the cursor; the line, the 話がある hanko and FORK's blink on the 1.0 stinger; the mark at 2.33; Replay | 2.6 | (end) |

**Pacing audit:**
- Every slide has at most two text elements, and the second arrives ≥ 1.0 s after the first (the shortest gap is 1.0 s, on summary, soclose and talk).
- Entrance choreography is ≤ 2.5 s on every slide.
- Three slides settle later because the brief puts a second beat in the held state: compact (sentence at 3.0), reveal (days line at 3.3) and night (the ~5 s reel). Nothing arrives faster than one element per second.

**Variants:**
- **starter:** 5 slides — ourturn → "7 sessions · 4 days … Nov 18 – Nov 29" → quiz "1 h? / 2 h? / 5 h+?" → "≈ 4 hours" (no days line under 48 h) → "We need to talk." (no 03:58: there is no eligible night).
  - compact is dropped (0 compactions); soclose and night are dropped (no gap line, day-fallback night).
- **coarse:** ≈ 990, "Just shy of a thousand." with "So close.". The field's gap is dim instead of outlined, so there is no six-hour claim. The night's "One more night…" is gated off.

## Numbers
| Check | 1440×900 | 390×844 | Target |
| --- | --- | --- | --- |
| Text-box overlaps, all frames (15 fps; every slide's entrance + hold + all 5 quiz states) | **0 / 1,638** | **0 / 1,638** | 0 ✓ |
| … in held states | 0 / 960 | 0 / 960 | 0 ✓ |
| Text outside the frame | 0 | 0 | ✓ |
| Same, starter / coarse / reduced | 0 / 0 / 0 overlaps, 0 clipped | 0 / 0 / 0, 0 clipped | ✓ |
| Smallest text (median size on screen) | **24.0 px** (quiz key badges); the mark 27 px | **15.9 px** (the mark, the night's date line); signs 16.1 px | ≥ 22 / ≥ 14 ✓ |
| Max flashes in any 1 s (WCAG 2.3.1 area method, the proof's `flash.mjs`, 60 fps over the full auto timeline) | **1** (red: 1) | **1** (red: 0) | ≤ 3 ✓ |
| … reduced motion (desktop) | **1** (red: 0) | | ≤ 3 ✓ |
| Keyboard + pointer test (`tools/keys.mjs`, live page, real AudioContext) | **24 / 24** | **24 / 24** | |
| … reduced motion | 24 / 24 | | |
| CSP (production build, CLI's exact header, played through all 8 slides by keys, taps and a quiz guess) | **0 violations, 0 page errors, 0 external requests, 0 failed assets** | | ✓ |
| Slide draw cost p95 (JS frame build + retained-stage diff; style, layout and paint excluded) | 1.2–5.3 ms (night/quiz highest) | 0.8–4.1 ms at DPR 3 | |
| Bundle | JS 89.3 kB raw / 35.7 kB gzip; WOFF2 fonts shared with the proof | | |

The CSP run's console showed two 404s. They are the browser's automatic `/favicon.ico` request (the prototype ships no favicon); the served assets list has no failures.

**Picture ↔ audio sync on the hits** (`measure/sync-*.json`):
- **Method:** measured on the muxed walkthroughs themselves. The audio onset is the steepest 5 ms RMS rise near each scheduled hit; the picture onset is the frame with the largest change, ±3 frames around it. At 30 fps every reading carries ±17 ms of quantisation.
- **Result:**
  - 1440: **14 / 18 hits within one frame, 17 / 18 within two**, median |offset| 13 ms.
  - 390: 12 / 16 within one frame, 14 / 16 within two, median 13 ms.
- **Before the fixes:** the first capture measured 11 / 18. Three real offsets were found and fixed:
  - the cut to a new slide drew up to 148 ms before its music (the outgoing slide now holds until the file starts);
  - 295's anticipation stretch showed 3 frames early;
  - the cube squeeze finished 105 ms after the cube tap.
- **Still outside one frame:**
  - compact entry (+80 ms): frame 0 has no previous frame, so this reading is an artifact.
  - reveal entry (+45 ms): the crash's rise peaks after its first transient.
  - soclose entry (−63/−82 ms) and night entry (−48/+58 ms): very quiet entries (−25 / −21 LUFS) right after loud loops, so the onset detector is unreliable there. The sign flips between captures for night.
  - The secondary hits the brief named — 295 at 1.0 s, "So close." at 1.0 s and the hanko at 1.0 s — measure +8, +12 and +10 ms.

## Known weaknesses (honest)
- **The night's hour hits are mine, not the score's.** The night file has quiet ticks on every beat and no designed per-hour accents. The six hour flips land on every other beat from bar 3, so they sit on the grid but are not individually scored as in the film. The 03:58 slam uses the shutter one-shot. Then the talk file opens on a shutter too, so 03:58 "lands" twice: on the slam, and again when the viewer moves on. It reads as an echo but was not designed together.
- **Long holds on text-heavy slides.** compact sits 10 s in total under the brief's rule (6.7 s hold for 69 characters) and night 13.8 s. The rule is the brief's, applied literally. The owner may find compact slow; the tap skips it.
- **The quiz has no "tap a sign" instruction.** Discoverability rests on the signs bobbing on the beat, the button hit areas and, on desktop only, the 1 / 2 / 3 key badges. This is untested with real people. On phones the verdict area (0.2–0.6 H) is empty while the quiz waits.
- **Phone reveal:** GREP sits half off the left edge under the grid. The small TODO/GREP pair reads as decoration, not a gag. The night's dark crew and the left seats still read weakly in stills (inherited from the proof).
- **The ≤ 167 ms tap latency is deliberate.** The cut waits for the next eighth note so it lands on the beat. The progress bar responds at once. It feels musical on desktop; a real phone may want a tiny touch acknowledgment.
- **Reduced motion keeps auto-advance** (× 1.5 holds, as the brief says). The app instead starts paused under reduced motion. Choose one before production.
- **"Six short" vs coarse.** With `?precision=coarse` the field still fills to ≈ 990 cells. The gap is drawn dim rather than outlined, so no exact gap is claimed, but a pixel-counter could still infer 10.
- **Measurement limits:**
  - The flash check ran on the auto timeline (quiz answered "too high"). The low/low and skip reactions were covered by the legibility runs, not the flash run.
  - No real phone, Safari, screen reader or PEAT pass. Safari's older Vorbis support is covered by an automatic per-file `.wav` fallback, but untested.
  - Draw cost was measured while captures were rendering, so it is pessimistic. It is also not a full frame-task trace.
- **The stand-in fallback** (`?fallback`) is only roughly in sync: the v4.1 film's hits don't sit at the slide files' 1 s / 2 s positions. It exists so that a missing manifest never silences the story.
