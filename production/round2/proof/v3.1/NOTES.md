# Coauthored 2026 · proof · v3.1

**Play:** run `npx vite --config vite.config.ts --port 5331 --strictPort`, then open `http://localhost:5331/prototypes/round2-proof/index.html`. The flags are the same as v3 (`?precision=coarse`, `?reduced`, `?layout=portrait`, `?cue=…`). v3 is frozen at `prototypes/round2-proof/v3/`.

**Deliverables:**
- `capture-1440x900.mp4` and `capture-390x844.mp4` (DPR 2, audio muxed, 28 s).
- `keyframes/`: 17 desktop, 6 phone.
- `side-by-side.png`, `motion-sync.png`.
- `measure/`: sync, flash, perf.
- `work/`: process stills.

## What changed (orchestrator's v3.1 list)

1. **Character pass 4 integrated** (`prototypes/round2-characters/CHANGES.md`).
   - **Night:** `lit: {angle, k}` computed per agent toward the clock; FORK uses `shadow: '#0A0A12'` and a black colourway with yellow eyes; `contact` shadows instead of mirrored casts; `cam: 'high'` seated boots; the designer's seat arc.
   - **Switching off:** each agent steps through its 4 `SWITCH_OFF` drawings on 2s at its hour (TODO → PATCH → GREP → BASH; `litK` .8 → 0). Falling asleep now reads as eyes closing and bodies settling, not as the lights going out.
   - **FORK:** `FORK_DARK` (lit, then a glance at 22.833), then after the light cut `eyesOnly` + `FORK_TURN` on 2s, and a blink on the 25.0 beat.
   - **PATCH in the 9** (12.917–14.0): a cut-in on the beat to the designer's close-up: the 9's counter clipped from the measured outline (centre 421.5, 467; rx 140.5; ry 81), PATCH `indignant`/`pout` cycling the three drawings on the beat, with beat pumps and plate kicks.
   - **"Our turn."**: the designer's depth group: GREP huge in the foreground; FORK, TODO, BASH and PATCH stepping back with contact shadows. They turn to camera and blink in unison on 4.5.
   - **Quiz:** the crew `perch`es on grid rows, legs swinging on the beat (alternating, on 2s).
2. **Factual framing of the six cells.** They are now explicitly hypothetical:
   - a **hatched ghost row** (dashed outlines that fill with yellow hatching, never solid);
   - labelled "**≈ 994 +** [six cells] **one more night**", then "+1 h … +6 h", then on the 23.0 slam "**→ would be ≈ 1,000**", next to the line "One more night like this / would have done it.";
   - the conditional is in the copy, the label and the drawing, and 1,000 is never shown as reached.
3. **The share frame** (25.333–28.0):
   - "**We need to talk / about 03:58.**" spans about 80 % of the width on desktop (two lines), and 86 % on the phone (three lines). 03:58 is in yellow.
   - FORK's yellow eyes are large in the frame and blink every two bars.
   - The pink cursor blinks on every beat until the music ends.
   - The "coauthored · npx coauthored" mark is legible (34 px desktop, 42 stage px phone).
4. **Craft.**
   - **Fast minute reels:** a drawn motion-blur digit strip (three digits stacked and vertically compressed, solid yellow, no olive), stepped on 8ths so it ticks with the music instead of shimmering.
   - **The "19 94" changeover is gone:** ≈ 994 holds to the 19.0 beat, then a 2-frame split-flap to a whole 21:49.
   - **The ≈ sliver is gone**, because the push-in is now a cut to the PATCH close-up.
   - **41 days:** rows light on 8ths. GREP stands at the current row and reads along it (eyes sweeping left to right), TODO ticks each row off with a hop, and both hop on the beat when the grid is full.

## Numbers: v3 → v3.1 (same tools; v3 re-measured in v3's own session)

| Measure | v3 desktop | **v3.1 desktop** | v3 phone | **v3.1 phone** | Target |
| --- | --- | --- | --- | --- | --- |
| Picture vs audio energy r | +0.53 | **+0.41** | +0.51 | **+0.45** | ≥ +0.4 ✓ (lower than v3) |
| Hold 12.5–16.95, % of the hit second | 48 % | **38 %** | 44 % | **38 %** | ≥ 50 % ✗ |
| Cue stabs and stops answered (36) | 94 % | **97 %** | 97 % | **97 %** | ≥ 90 % ✓ |
| 12.0 hit ÷ 8.0 hit | 6.2 | **6.2** | 8.7 | **8.7** | ✓ |
| Max flashes in 1 s (desktop / phone / reduced) | 2 / 2 / 1 | **2 / 2 / 1** | | | ≤ 3 ✓ |

Why the hold percentage went down: the hit second is busier in v3.1 (13.6 vs 12.3), and the PATCH close-up second (13.0–14.0) is a held close-up with beat pumps rather than v3's camera push. The hold's absolute energy is about the same (5.16 vs 5.85). The 41-day grid now has GREP reading and TODO ticking, but the measured gain there is small. Correlation dropped from +0.53 because the hold and the hit diverged; it still clears the +0.4 target.

**Real-time frame time** (engineer's `perf.mjs`, 1440×900):
- v3.1 measured **126.7 fps, frame task p95 8.2 ms (CPU 8.1)** at 1× and **64.8 fps** at 4×, with the host 34–44 % busy. Phone 390×844 at 1×: 132.9 fps, 7.1 ms.
- v3 measured 130 fps / 7.4 ms in its own session (host 26 %).
- An interleaved v3 / v3.1 re-run during this pass hit a host at 90–99 % busy from other work, and both versions fell to 42–52 fps. Those runs are in `measure/perf/` but don't separate the versions.
- Read v3.1 as roughly level with v3, slightly heavier from the lit-agent clip paths, and just over the 8 ms target.
- Peak SVG nodes: 493 → 374.

**CSP:** a production build served with the CLI's exact header played the full 28 s with **0 violations, 0 page errors, 0 external requests, 0 failed assets**. JS is 70.8 kB raw / 28.7 kB gzip.

## What is still weak (honest)

- **The hold is further from 50 %** (38 %). The PATCH close-up is the funniest frame in the section but a static one. Adding its push (a 1.5 s slow zoom while the drawings cycle) and a second actor knocking on the 9 from outside would restore the v3 energy.
- **The night left side:** TODO's seat sits in front of GREP's, so the two overlap. The designer's seat arc was drawn for a 1920×1080 frame with the clock higher; I moved the clock and the ghost row and only partly re-spaced the seats.
- **Portrait share frame:** the line spans about 86 % of the width but the frame is tall, so it sits in the upper half with empty space below. FORK's eyes are small there. It holds as a 9:16 screenshot, but it isn't yet a poster.
- **The blur strip** reads as motion at speed. In a paused frame it shows as stacked squashed digits, which is intended but busy.
- **Frame time** can't be cleanly compared this round because of host contention. v3.1 is at or just over 8 ms.
- **Unchanged from v3:** no PEAT run, real phone, Safari or screen-reader pass; licence notices; `.ogg` support in the CLI server; the share card's ≈ 990 vs ≈ 994.
