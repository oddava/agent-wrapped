# Coauthored 2026 · proof · v4 (finishing pass)

**Play:** run `npx vite --config vite.config.ts --port 5331 --strictPort`, then open `http://localhost:5331/prototypes/round2-proof/index.html`.
- Flags are unchanged: `?precision=coarse`, `?reduced`, `?layout=portrait`, `?cue=…`.
- The default cue is now the producer's edit, `production/round2/music/shortcut-parade-v4.{ogg,wav}`. `?cue=shortcut-parade` plays the old mix.
- The interim stem approximation stays at `prototypes/round2-proof/audio/shortcut-parade-v4-approx.*`. It is not used.
- v3.1 is frozen at `prototypes/round2-proof/v3.1/`.

**Deliverables (this folder):**
- `capture-1440x900.mp4` and `capture-390x844.mp4`: DPR 2, the v4 mix muxed, 28 s.
- `keyframes/`: 24 desktop and 8 phone.
- `side-by-side.png` and `motion-sync.png`.
- `measure/`: sync, holds, flash, perf, overlap and CSP.
- `work/`: process sheets.

The brief is `../V4-BRIEF.md`. The reviews are in `../v3.1/review/`.

## What changed, in the brief's order

### 1. No dead stretches
- **Frame 0 is an action.** GREP and FORK are already pushing on 2026, which squashes on every stomp (0.67, 1.0, 1.5 …).
- **8–12 s** is now a performed bit (see 2).
- **24.0–25.333:** a slow dolly on 03:58, FORK's eyes-only turn, then the collapse.
- **The end hold (25.333–28.0)** is the stinger and stamp, then FORK blinks on 26.667 and 27.333, with the cursor on every beat.
- A beat-pulsed cell pattern sits under every hold, quieter in the near-silence.

### 2. The quiz (8–12) is a character bit at headline size
- The crew is about 27 % of the frame height and stands on a 1,000-cell floor strip. The words are on the left; the signs are on the right.
- **9.5:** BASH slams up "200 h?" and 200 cells light.
- **10.0:** TODO's yellow "600 h?" drops onto it, BASH's sign is crushed flat and BASH squashes to `error`.
- **10.333:** FORK turns its back and shakes its head.
- **11.0:** a red strike crosses "600 h?". TODO deflates and the guessed cells confirm white.
- **11.5:** "Higher." is fitted to 90 % of the width, both signs spin away, and the floor floods to the real number into the 12.0 stop.
- All agents get paper keylines on the dark ground; FORK was ink on ink before.
- There is no corner text, and "Higher." stays in frame on the phone (0 clipped frames).

### 3. 12–18 s, re-cut
- **12.0:** ≈ 994 slam (unchanged).
- **12.667:** "hours".
- **12.917:** PATCH in the 9 with a slow 16 % push.
- **14.0:** "That's ≈ 41 days." All 41 cells fill row by row on 8ths and are complete by 14.67. The full grid holds to the 15.0 band hit.
- **15.0 (match cut 2):** on the band hit the day cells turn pink and split into 4×6 hour-cells, which pour into the 1,000 field.
- **15.5:** the field with six empty cells.
- **15.667:** "Six short of a thousand." lands in the silence.
- **16.0:** BASH's close-up; **16.333** "So close."
- Removed:
  - the small "≈ 994 hours" repeats;
  - the 994 that returned at 18 s;
  - the small line above "So close." that it collided with.
- The celebration sits on 12.0–15.3, which is the loud part of the new edit.

### 4. The night has one job
- **Header:** "Your longest night." / "**Thu 17 → Fri 18 Sep · 24 prompts**". It is computed from `rhythm.longestNight.dateRangeLabel` and `humanPrompts`. 2026-09-17 is a **Thursday**, so the brief's "Wed 17 → Thu 18" was wrong. The weekday is derived from the date, never typed by hand.
- **The reel:** 21:49 from 18.333; the minutes start running at 19.0.
  - Minute digits blur as **one glyph each**, stretched vertically and stepping on 8ths, so nothing is overprinted.
  - The **six hour changes (22, 23, 00, 01, 02, 03) land exactly on the producer's six clock ticks**: 20.0, 20.667, 21.333, 22.0, 22.333, 22.667.
  - Each tick does four things: a shallow 2-frame hour flip, a clock knock, a cell fill with a pop, and the next agent's switch-off drawings.
- **The headline:** "Your longest night." stays up until 03:58 lands on 23.0. Only then does it swap to "One more night like this / would have done it.", and the six cells become the **hatched ghost row**.
- The formula labels are gone, and so is the small Japanese.
- **Light:** the pool is a flat riso-yellow halftone (dots) that tightens each hour. The khaki is gone.
- **BASH:**
  - At 18.0 he is a single flat navy silhouette. The red/navy double image is gone.
  - His hanging front arm read as a tongue on the chin. It is removed in the close-up and the silhouette, and the nose droop is reduced (6 vs 22).

### 5. The ending has a button
- **25.333**, on the stinger:
  - a red 話がある hanko stamps in (a spring from 150 %);
  - FORK's big yellow eyes blink;
  - a camera kick;
  - the cursor starts blinking on the beat.
- The stinger's tail ends at 26.733, and the rest is a silent 1.27 s hold.
- The portrait end card fills 9:16:
  - FORK's eyes at the top (12× scale);
  - the line in three lines at 88 % width;
  - the hanko at 44 % width lower right;
  - the mark at the foot.

### 6. Match cuts
1. **3.667 → 4.0:** GREP's lure drags a pink flood across the frame into "Our turn.".
2. **15.0:** the day cells split into hour-cells and pour into the field.
3. **17.667 → 18.0:** a cord drops in, FORK reaches up and pulls it on 17.8–17.9, the lights go down, and the cord swings in the dark.
4. **24.833 → 25.333:** the 03:58 digits collapse into the pink cursor of the end card. They scale and travel to its box and turn yellow → pink as they arrive.

### 7. The premise
- **2.0:** "260" as a hero number, with "**/compact ×260**" set big beside it (above it on the phone).
- **4.0:** "Our turn." held a full beat, then **4.667** "Now we compact your year." at 78 % width.
- **5.0:** "295 / days with / an agent open. / **Jan 2 – Dec 2**". The captured window comes from `capturedWindow.startDate`/`endDate`; a full-year capture would read "2026, the full year".
- 820 sessions is gone.

### 8. The phone as a first-class layout
- The ≈ sits as its own glyph left of the first 9's mid-height, never above a digit.
- 2026 stacks as 20 / 26 only while it is whole and alone. Under 295 it is one crushed line.
- 260 is one line.
- No Japanese over eyes; the only Japanese is the hanko.
- TODO no longer clips. "So close." has no line above it.
- Captions: measured by `tools/minsize.mjs` (rendered font size × screen scale, median time on screen). The smallest text is the brand header at **22.5 px at 1440** and the mark at **14.4 px at 390**. Results are in `measure/minsize-*.txt`.
- **The automated overlap check is new:** `prototypes/round2-proof/tools/overlap.mjs`. It renders every frame (840 at 30 fps) and collects the boxes of every visible SVG `<text>`. It merges misregistration plates with their key text and treats the hanko as one mark. It reports **intersecting text boxes** and **text outside the frame**.

## Numbers: v3.1 → v4

Same tools on the same machine. v3.1 was re-measured with the updated analyzer against its own cue file; v4 was measured against `shortcut-parade-v4.cues.json`.

| Measure | v3.1 desktop | **v4 desktop** | v3.1 phone | **v4 phone** | Target |
| --- | --- | --- | --- | --- | --- |
| Max dead hold (s) | 2.57 (25.43–28.0) | **1.03** (25.63–26.67) | 2.57 | **1.03** | ≤ 1.5 ✓ |
| Holds > 1 s | 24.23–25.33, 25.43–28.0 | **25.63–26.67** | same | **same** | |
| Picture vs audio, per-second r | +0.41 | **+0.41** | +0.45 | **+0.47** | ≥ +0.4 ✓ |
| Cue stabs and stops answered | 97 % (34/35) | **94 % (33/35)** | 97 % | **91 % (32/35)** | ≥ 90 % ✓ |
| 12.0 hit ÷ 8.0 hit | 6.2 | **7.4** | 8.7 | **7.4** | 12.0 the maximum ✓ |
| 23.0 slam (4 frames) | 107 | **110** | 71 | **69** | |
| Max flashes in 1 s (desktop / phone / reduced) | 2 / 2 / 1 | **2 / 1 / 1** | | | ≤ 3 ✓ |
| Text-box overlaps (frames) | 0 | **0** | 0 | **0** | 0 ✓ |
| Text clipped by the frame (frames) | 0 | **0** | 119 | **0** | |
| Frame task p95, 1440×900 1× (ms) | 10.04 / 10.32 | **7.66 / 9.36** | | | ≤ 8 (see below) |
| Frame task p95, 390×844 DPR 3 1× (ms) | | | 7.08 | **6.03 / 6.17** | ≤ 8 ✓ |
| Peak SVG nodes | 374 | **350** | | | |
| CSP (production build, CLI header) | clean | **clean** | | | ✓ |

**How "dead hold" is measured** (`tools/analyze.mjs`, new). Film grain changes every frame, so raw Δluma never reads as "still". Each frame is area-averaged to 48×30 so the grain cancels out. A frame "acts" when ≥ 1 % of its cells change by more than 4/255 luma: a hop, a landing or a word arriving counts; a cursor blink or a twitch does not. The metric is the longest run without such a frame.
- v3.1's 24–28 s dead stretch shows up clearly (two holds, 1.1 s and 2.57 s).
- Its 0–1.5 s and 8–12 s stretches did not register: they had small motion, but no readable action. That half of the CD's note is a judgement call, and the metric can't see it.
- The micro threshold (0.25 %) gives 0.7–0.8 s for both versions.

**Stab misses:**
- Desktop:
  - 9.5 (BASH's sign, salience 3.8 vs 4);
  - 15.0 (the split lands, but the pour that follows keeps the context busy).
- Phone:
  - 11.5;
  - 15.0;
  - 22.667, the sixth clock tick. The ticks at 22.333 and 22.667 sit in a busy stretch.
- All five are "weak" (visible but below the salience bar), not missed. Camera kicks would raise them, but kicking the high-contrast cell grids made 6 flashes/s at 11.5 and 15.0 in a trial run. I took the kicks out and kept flash safety.

**Perf:**
- The runs were interleaved v4 → v3.1 → v4 → v3.1 with the host 40–49 % busy from other work.
- In the same session v4 is faster than v3.1 every time (fewer nodes, no blur strips).
- The quietest v4 desktop run is 7.66 ms (≤ 8). The second was 9.36 ms on a busier host, so treat desktop as "at the target", not under it.
- Raw files are in `measure/perf/`.

**CSP:**
- The production build (`tools/vite.proof.config.mjs`) was served with the CLI's exact header and played 28 s through the start button. Result: **0 violations, 0 page errors, 0 external requests, 0 failed assets**.
- JS is 73.5 kB raw / 29.6 kB gzip.
- This run caught a real bug, now fixed: the cue sanitiser `[^a-z-]` stripped the "4" from `shortcut-parade-v4`, so live playback would have been silent.

## What is still weak (honest)
- **Correlation is at the floor on desktop** (+0.41). The quiet 15.3–18.0 stretch still has picture motion (BASH tiptoeing, the cord, the blink), which by design runs against the silence. I'd accept it, but it is not headroom.
- **The night's FORK** is a black U on navy. It reads in motion and at the 03:58 snap, but it is weak in stills. The left-side seats (TODO/GREP) still crowd each other at 1440.
- **The hour hits are shallow on purpose** (a 0.72 flip, no camera kick), because the deep version strobed. They read as ticks, not slams. The 23.0 shutter is the only slam.
- **The 41-day grid and the split** read as a diagram more than a gag. TODO's ticking and GREP's reading are small at 1440.
- **The overlap checker** measures intersecting text boxes and frame clipping. It does not measure "too close" or perceptual mis-grouping (v3.1's "295 20 26" had no intersecting boxes). The phone fixes for those were checked by eye in `work/phone.png` and `keyframes/portrait-*`.
- **During the 25.333 stamp** the hanko's 150 % overshoot passes over the end of "03:58." for about 4 frames before it settles.
- **Not done:**
  - no PEAT run, real phone, Safari or screen-reader pass;
  - the share card still says ≈ 990 vs the film's ≈ 994;
  - `.ogg` support in the CLI server is outside my scope.
