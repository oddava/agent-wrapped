# Coauthored 2026 · proof · v3

**Play:** run `npx vite --config vite.config.ts --port 5331 --strictPort` from the repo root, then open `http://localhost:5331/prototypes/round2-proof/index.html`.
- **Controls:** "Play with sound" or "Play muted"; on-screen Back / Play-Pause / Next / Sound / Restart; tap the picture to pause.
- **Keys:** Space or K · ← → one beat · Shift+← → card · M · R.
- **Query flags:**
  - `?precision=coarse` forces the precision fallback (≈ 990, no arithmetic).
  - `?fixture=<name>` loads another fixture.
  - `?cue=double-take` (or another cue name) switches the music.
  - `?reduced` forces reduced motion.
  - `?layout=portrait` forces the phone composition.
- **Frozen versions:** `prototypes/round2-proof/v2/` and `.../v1/` stay playable.

**Deliverables:**
- `capture-1440x900.mp4` and `capture-390x844.mp4` (DPR 2): 28 s, ending when the cue's tail resolves.
- `keyframes/`: 17 desktop and 6 phone.
- `side-by-side.png`: against Wrapped.
- `motion-sync.png`, plus raw data in `measure/`.
- `work/`: process stills, including `coarse.png` (the precision fallback branch).

The brief is `../V3-BRIEF.md`. The reviews are in `../v2/review/`.

## What changed, in the brief's order

1. **The ≈ 994 hold is restaged (12.5–16.9), with no caption bar.**
   - **12.0** The impact pair and the 116 % hit are unchanged.
   - **12.667** "hours" lands.
   - **12.917** The camera pushes in 2.3× on **PATCH trapped in the 9's counter**: the designer's `pushUp` pose, close-up detail, wiggling on 2s.
   - **14.0** Hard cut to **"That's ≈ 41 days."** set on the blue in Archivo, with a big **7-wide grid of 41 day-cells** filling one per frame. TODO and GREP hop on the beat.
   - **15.333** Wide: a **1,000-cell field** floods pink on 16ths ("≈ 994 of 1,000 hours."), and the 6 remaining cells stay empty.
   - **16.0** **"Six short of a thousand."** lands; the 6 cells blink on 8ths and BASH dashes at them.
   - **16.667** Cut to BASH's **"So close."** close-up, held **16.667 → 18.333 (1.67 s)**: the designer's `soClose` → `soClose2` drawings, then the eyes close on the 17.61 pickup.
   - Text never shares space with cells: every line has its own clear area.
2. **The six-hour bridge.**
   - The 6 empty cells sit as one big row under "So close.", carry across the 18.0 cut, and glide under the night's clock.
   - The longest night fills them one per hour, each on a beat (20.333 · 21.0 · 21.667 · 22.0 · 22.5 · 22.833), with a running "≈ 995 … ≈ 999" beside them. The last cell fills on the 23.0 slam: "≈ 1,000."
   - "**One more night like this / would have done it.**" is up from 21.0 while the cells fill, so it pays off on the slam.
   - All of this is gated by the precision rule (item 9).
3. **The night is relit.**
   - One warm key from the clock: a flat yellow pool on the floor.
   - Characters keep their **full drum colour** on the lit side and take a **flat navy shadow shape** on the far side (clip, no tinting), so TODO stays yellow and PATCH stays pink.
   - Raised camera: the crew stands, feet read as feet, and FORK is upright.
   - The lights go down on BASH's close-up at 18.0 before the cut to the stage.
4. **Mechanical clock roll, 19.4–23.0.**
   - The night's elapsed time runs on a keyed curve: each full hour lands on a beat, accelerating.
   - Hour digits tick; minute digits roll. Above ~7 digits/s a reel is drawn as fixed drum lines, a deliberate flash-safe smear.
   - It catches on 22.9 (03:57) and slams **03:58 on 23.0** (the cue's cliffhanger accent) with a 2-frame yellow invert echoing 12.0, a minute-reel overshoot, and a 10 px kick.
   - **One character switches off per hour**: GREP, TODO, PATCH, BASH, in that order. Each drops to a flat navy silhouette with closed eyes, and the light pool tightens 7 % per hour.
   - At 23.0 every switched-off silhouette snaps its eyes open.
5. **The designed last 5 s.**
   - **23.0** 話がある is large.
   - **24.0** The light cuts: only 03:58 and FORK's yellow eyes remain.
   - **24.5** FORK's 4-drawing turn (`FORK_TURN`), eyes only.
   - **25.0** A blink on the beat.
   - **25.333** The frame collapses to near-black: **"We need to talk about 03:58."** with the user's pink **cursor ▮ blinking on every beat until the music ends at 28.0**, plus a small, legible **"coauthored · npx coauthored"** mark. This is the screenshot and share frame.
6. **The quiz grid is the data.**
   - 1,000 hour-cells. Typing "200 h?" lights exactly 200 pink cells; "Higher." confirms them and strikes the guess; "600 h?" lights more.
   - The second "Higher." floods to the real 994 on 16ths into 12.0, and the dark remainder is the same 6 empty cells.
   - GREP scans one row per beat. The crew stands on the grid rows. The whole grid kicks on the 9.5 tap.
   - "Higher." sits inside the frame (it's cropped at the right, never at the top or into the header). The struck guesses also show on the phone.
7. **Opening.**
   - Frame 1 is composed: "Compacting" set in full, with the ellipsis cycling on the beat.
   - 2026 is complete, with FORK beside the 6, not on it.
   - **260 holds 2.0–4.0** at year scale while two stomps crush it (stacked 2 / 6 / 0 on the phone).
   - **"Our turn."** has depth: GREP small in the back (still reading), TODO and PATCH mid-ground, BASH mid-hop, FORK huge and cropped in the foreground, with the type over them.
   - **295 holds 1.33 s** (5.0 → 6.333) as "295 days with an agent open." 820 sessions is demoted to system text on its own stab.
8. **Subtraction and craft.**
   - No side rail or chapter index anywhere. The brand line appears only on non-hero frames.
   - The small vertical Japanese is dropped; 話がある is the only Japanese, at hook scale.
   - ≈ fits inside the frame at rest; it bleeds only during the 116 % hit.
   - Fixed:
     - the 03:58 tangencies;
     - the phone's ≈ 994 clipping;
     - the missing phone guesses;
     - "Higher." colliding with the header;
     - a measurement bug (canvas `measureText` ignored `font-stretch`; text is now measured with real SVG metrics) that had misplaced cursors and labels.
9. **The precision gate** (`data.js`).
   - The exact "≈ 994" and every arithmetic line show only when `totals.wallClockSensitivity5m` and `…15m` round to the same 3 significant figures as the estimate.
   - Night-owl passes: all three are 994.3, which the brief notes is a fixture artifact.
   - Otherwise the film shows "≈ 990" and "Just shy of a thousand.", with no six-cell bridge and no "one more night".
   - Both branches were checked (`?precision=coarse`, `work/coarse.png`).

## Measurements: before (v2) → after (v3)

All numbers were taken with the same tools on the same machine; v2 was re-run alongside v3.

| Measure | v2 desktop | **v3 desktop** | v2 phone | **v3 phone** | Target |
| --- | --- | --- | --- | --- | --- |
| Picture vs audio energy, per-second r | +0.35 | **+0.53** | +0.39 | **+0.51** | ≥ +0.4 ✓ |
| Hold energy, 12.5–16.95, as % of the hit second | 35 % | **48 %** | 28 % | **44 %** | ≥ 50 % ✗ (close) |
| Cue stabs and stops answered (36) | 94 % | **94 %** | 94 % | **97 %** | ≥ 90 % ✓ |
| 12.0 hit ÷ 8.0 hit | 5.5 | **6.2** | 6.7 | **8.7** | 12.0 the maximum ✓ |
| 23.0 slam energy (4 frames) | 16.7 | **107** | 13.7 | **73** | the night lands |
| Max flashes in 1 s (desktop / phone / reduced) | 2 / **3** / 1 | **2 / 2 / 1** | | | ≤ 3, with margin on the phone ✓ |

Real-time frame time, measured with the engineer's `perf.mjs` (headed real time, Intel UHD, host 18–31 % busy):

| Config | v2 fps | **v3 fps** | v2 frame task p95 (CPU) | **v3 frame task p95 (CPU)** |
| --- | --- | --- | --- | --- |
| 1440×900, 1× | 123 | **130** | 6.4 ms (6.4) | **7.4 ms (7.3)** ✓ ≤ 8 |
| 1440×900, 4× throttle | 66 | **69** | 35.5 ms (8.2) | **33.9 ms (7.8)** |
| 390×844 DPR 3, 1× | 152 | **156** | 4.5 ms | **5.4 ms** |
| 390×844, 4× | 81 | **79** | 29.2 ms (6.8) | **31.2 ms (7.3)** |
| Reduced motion, 1× | – | 163 | – | 1.3 ms |

- **Peak SVG nodes:** 749 → 493.
- **Production build** (`tools/vite.proof.config.mjs`), served with the CLI's exact CSP header (`tools/serve-csp.mjs` + `tools/csp-prod.mjs`): a full 28 s playback through the start button gave **0 violations, 0 page errors, 0 external requests, 0 failed assets**.
- **Bundle:** JS 68.2 kB raw / 27.7 kB gzip; CSS 1.1 kB gzip; fonts 88 KB WOFF2.

## What is still weak (honest)

- **The hold misses its energy target narrowly** (48 % desktop, 44 % phone, against 50 %). The weakest seconds are 14.0–15.3, the 41-day grid, which is the right composition but only fills cells. A character acting across it (TODO ticking each row) would close the gap.
- **The minute reels' drum-line smear** reads as a designed blur in motion but as "≡ ≡" in stills. It holds the flash test with margin, but it isn't beautiful. A pre-drawn, motion-blurred digit strip would be better.
- **The push-in on PATCH** pushes the ≈ off the left edge for about a second: a sliver of it shows at the frame edge (13.2–13.9). It's a camera move, not a layout bug, but it looks like a clip.
- **The night characters are still small at 1440 px** (about 8–12 % of frame height) except BASH in the foreground. The "switching off" acting reads as a colour change more than a performance; the designer's dedicated switch-off drawings and seated high-camera set are not in CHANGES.md yet, so I used the existing rig.
- **Brief items not done:**
  - The 994 → 21:49 changeover (18.667–19.333) passes through a beat where half-rolled reels overlap.
  - The six cells briefly overlap the crew while they glide (18.4–18.8).
  - Reduced motion follows the music clock rather than manual advance, so its cards meet the reading-time rule only where the score allows.
- **Not done:**
  - No PEAT run, real phone, Safari, or screen-reader pass.
  - `THIRD_PARTY_LICENSES.md` is outside my write scope.
  - The CLI server needs `.ogg` (or a synthesised score) and to serve the report.
