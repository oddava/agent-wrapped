# Proof v2: brief (orchestrator synthesis of four independent reviews)

Sources: `v1/review/creative-director.md` (4.6/10), `v1/review/motion.md` (4.5/10 on its axes, with sync measurements), `v1/review/first-viewer.md` (6/5/5), `v1/review/engineering.md` (gates). Read all four. Character pass 2 (`production/round2/characters/boards/`, `prototypes/round2-characters/CHANGES.md`) has landed and should be used.

**The diagnosis everyone agrees on:** v1 is "a clever script and a strong product designer's layout, not a motion studio's film". The hits land on the frame, but the energy curve is inverted. The picture is stillest under the loudest music (12.5–17 s; correlation of picture energy to audio energy −0.25) and busiest in the hushed night (the digit roll). The characters are never big enough to act; their eyes are 1–2 px on the phone. 0–12 s is eight cards swapped into the same top-left headline slot.

**Keep:** the 12.0 hit idea (plate-invert impact → ≈ 994 at 116% bleeding off both edges); "So close."; the compacting gag; the 994 → clock idea; the beat clock with deterministic frames; the copy chain.

## Ranked changes (do them in this order)

### A. Energy shape (the #1 problem)
1. **12.5–16.9 s becomes the busiest stretch of the film.** One visible accent per beat: the second ink plate kicks about 6 px on each kick (2-frame attack, 6-frame decay), the 41 day-cells run full width one per frame from 14.0, characters hop ≥ 40 px staggered 1/12 s, and "hours" lands at 12.667 with 8% overshoot.
2. **12.0 is unmistakably the maximum.** One-beat wind-up from 11.583 (plate drift, ease-in), then a ≥ 2-frame freeze. One impact frame is mostly dark ink, so the luminance swing beats 8.0. Hold 116% through the impact frames, then let the spring settle by about 12.4 where it can be seen. Measured target: the 12.0 frame-change energy is ≥ 1.5× the 8.0 hit.
3. **The night is calm and locked to the bar.** After two beats of free roll, one digit locks per beat (19.667 / 20.0 / colon 20.333 / 20.667), each a 4% overshoot and hard stop with ease-out-cubic. No fast high-contrast spinning (this also fixes the flash failures at 19–20 s and 22–23 s; keep every region ≤ 3 flashes/s, and re-run the engineer's flash script to prove it).
4. **Respond visibly to ≥ 80% of the cue's character stabs** (v1: 53%). Give the clock ticks at 22.0 and 22.5 real landings: digit change, 3% knock, crew nod. Every musical stop holds ≥ 2 frozen frames (11.92 and 22.942 were 1).

### B. Composition (break the headline slot; characters perform)
5. **0–8 s: the numbers are physical, not cards.** Frame 1 is already a full graphic composition: a giant 2026 with the crew on it, quiet in motion, NOT a blank page with a cursor. (The owner asked for restraint; restraint means stillness and anticipation, not emptiness.) "260" appears at the same scale as 2026. 820 and 295 stomp down and visibly crush 2026, and each holds long enough to read (≥ 0.8 s). "Our turn." floods the frame (pink, ~90% width) as the unison beat. Restore "We kept the good parts." only if it reads; otherwise cut it and say so.
6. **One continuous object through 8.0.** The squashed year becomes a dense black cube with the crushed digits still visible (not a plain square). It grows from 7.267 until it fills the frame by 7.800, the camera is inside its black face at 8.0, that darkness IS the quiz background, and ≈ 994 bursts out of it at 12.0.
7. **The tease escalates.** "Higher." at 1.6× the previous card, then 2.6×, cropped by the frame. Never still for more than a bar: light one cell row per beat; the crew drops in with a landing squash at 8.133.
8. **Two character close-ups at ≥ 45% of frame height:** "Our turn." at 4.0 (the crew turns to camera together, then blinks together at 4.5) and "So close." at 17.0 (push in on BASH's face rather than on a "94" crop). On the phone, eyes must be ≥ 8 px everywhere they matter.
9. **The 994 frame, stripped back.** "≈" attached to the number in the same pink, present EVERY frame the number is shown (factual). Two characters act it out (GREP knocked flat, PATCH in the 9's hole); the rest stay out of the way. Captions go on a solid bar, never over the numerals (contrast ≥ 4.5:1). Never crop 994 so it reads "94".
10. **The night is a scene.** Flat midnight colour (no radial gradient); solid yellow digits (no olive ghost digits). Use the designer's campfire staging (clock as the only light, light pools, shadows toward camera, one slow parallax truck, BASH large in the foreground). Compose "21:49 →" running into the big clock. The crew dozes through midnight; every eye snaps open on the 03:58 slam (23.0 shutter); FORK turns to camera on "We need to talk about 03:58." on the 24.0 downbeat. Make 話がある large as hook type, and drop the typewriter effect here.
11. **Ink offset moves.** It snaps into register on each hit (4.0, 8.0, 12.0, 23.0) and drifts out again. Not a static drop shadow. Add a quiet beat-driven background pattern built from cursor cells. Keep the typewriter effect only on "Compacting".

### C. Story and facts
12. **Say why the night matters.** Replace "A night like this:" with "Your longest night." (fact: the longest late-night stretch was 21:49 → 03:58, ≈ 6 h 9 min). Remove "23:39 peak" from the night timeline: it is the year-wide prompt peak, not that night's, so placing it there is false. 23:39 is also sensitive by default.
13. **Read every number from the fixture** (`production/fixtures/night-owl.json`), not hard-coded. The arithmetic lines ("Six short of a thousand", "one more night") must be computed and gated (keep the ≈ semantics; this is a fixture-specific line).
14. **The final frame is poster-grade.** This sequence ends on a cliffhanger, not a share card (the full film has its own). But the last held frame (03:58 + the line + FORK's look) must be the one people screenshot.

### D. Phone, accessibility, engineering
15. **Phone:** stack "20 / 26" in portrait so a crop never reads "2020"; colour fills edge to edge (no letterbox bands, on desktop either); no text below 14 px at 390 wide; no collisions at 8.0 or 16.0.
16. **Reading time:** each card is on screen for at least 200 ms + 60 ms per character (reduced motion: at least 1.5×). Reduced motion shows "Six short of a thousand." for ≥ 2 s.
17. **Renderer:** stop rebuilding the whole SVG every frame. Keep persistent nodes and update transforms and attributes, or put dense cells on one Canvas2D layer. Target: frame work p95 ≤ 8 ms unthrottled at 1440×900, and a usable ≥ 30 fps at 4× throttle. Measure it in real-time playback, not only in the frame-by-frame capture.
18. **Transport:** a single rAF loop guard (fixes the stacking draw loops on seek); pause on `visibilitychange`; picture pauses if the AudioContext is suspended; touch controls (tap pause, mute, restart); double Space during audio load works.
19. **Assets:** use WOFF2 fonts. Note in NOTES.md which MIME types the CLI server must add (`.woff2`, `.ogg`, `.json`) for production integration; don't change `src/` now.

## Deliverables
`production/round2/proof/v2/` with the same set as v1 (desktop and phone captures with muxed audio, keyframes, side-by-side vs Wrapped frames, NOTES.md), plus re-runs of the motion critic's sync and energy analysis (`motion-sync.png`: target a positive correlation of picture to audio energy, 12.0 ≥ 1.5× the 8.0 energy, ≥ 80% stab response) and the engineer's flash and frame-time checks. Report the numbers before and after.
