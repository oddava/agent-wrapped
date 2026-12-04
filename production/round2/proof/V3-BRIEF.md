# Proof v3: brief (orchestrator synthesis)

Inputs: `v2/review/creative-director.md` (fresh CD, **6.48/10**, up from v1's 4.6: "the first 12.5 s are real motion design; the second half is where it falls short of world-class"), `v2/review/first-viewer.md` (fresh viewer 6/5/5: "the best joke is hidden, some frames look broken"), and the orchestrator's own review. Read both reviews in full. v2 stays frozen and playable (copy it to `prototypes/round2-proof/v2/` first).

**Keep everything that works in 0–12.5 s.** v3 is about the second half, the craft bugs, and a designed ending.

## Decisions already made
- **Precision of the hours (factual integrity).** Show the exact figure ("≈ 994") and the arithmetic jokes ONLY when the 5- and 15-minute sensitivity bounds (`totals.wallClockSensitivity5m/15m`) round to the same 3-significant-figure value as the main estimate. Otherwise show "≈ 990" with "Just shy of a thousand." and no six-hour arithmetic. Night-owl qualifies (all three are 994.3; a fixture artifact, but the rule is the rule). Implement the gate as data-driven code and test both branches (force the fallback with a URL flag).
- **The ending is designed, not a stop**, and the last frame doubles as the share frame. This sequence stays a cliffhanger; the full film has its own card.
- **The six-hour payoff is made visible** (the viewer's #1 and the CD's #4 agree).

## Changes, ranked
1. **Restage the ≈ 994 hold (12.5–16.9 s); this is the biggest drop in quality.** Remove the subtitle-style black caption bar. Push in on PATCH trapped in the 9. "≈ 41 days" becomes a big grid of 41 cells. Then a **1,000-cell field with 6 empty cells** ("Six short of a thousand."), then the BASH "So close." close-up, held ≥ 1.5 s. No cells may ever print over text.
2. **The six-hour bridge into the night.** The 6 empty cells carry across the cut. "Your longest night." → 21:49 → 03:58 (≈ 6 h 9 min) visibly fills those 6 cells, so "One more night like this would have done it." lands as a payoff rather than a caption. (Gated by the precision rule.)
3. **Relight the night (17.5–26 s).** One warm key light from the clock. Characters in FULL colour on the lit side with a flat navy shadow side; no colour-tinting into indigo (the yellow TODO must not turn khaki, nor PATCH purple). Raise the camera so feet read as feet, not wheels. Seated FORK must read upright. Eyes ≥ 8 px on the phone.
4. **A mechanical clock roll (19.4–22.3 s).** The hours tick once per beat, accelerate, overshoot, and land on 03:58 on a downbeat with a small colour-invert hit that echoes 12.0 (≤ 3 flashes/s; re-run the flash check). As each hour passes, one character switches off (falls asleep), until only FORK's eyes and 03:58 are bright.
5. **The designed last 3 s (23–26 s).** 話がある large at 23.0. The light cuts at 24.0, FORK turns to camera (eyes only in the dark), and the film ends on the user's cursor ▮ and "We need to talk about 03:58." on near-black, with a small but legible "coauthored · npx coauthored" mark. Something must keep moving until the music ends (the cursor blink on the beat counts). This frame is the screenshot.
6. **The quiz (8.2–11.9 s): make the grid the data.** Typing "200 h?" lights 200 cells, the strike-out happens visibly, "600 h?" lights more, then "Higher." floods the rest into the 12.0 hit. The crew sits on the grid rows (not a strip at the bottom). Fix "Higher." hitting the header and its desktop top crop.
7. **Opening tweaks (0–7.4 s).** Don't open on a half-typed "Co▮": the first frame is already composed. FORK must not cover the 6 of 2026. "295 days" gets ≥ 1.2 s and its own beat ("295 days with an agent open"; factual: active days in the window). Restage "Our turn." with depth and scale contrast rather than a frontal line-up. Trim the dead holds the viewer flagged (around 2.5–4 s and 8–10 s) only where they are truly dead.
8. **A subtraction and craft pass.** Remove the header and side rail on hero frames. Small vertical Japanese text at 2× or dropped. The ≈ is never clipped at the left edge. Fix the tangencies around 03:58. Portrait: stack 260 vertically like 9/9/4. Fix "≈994" clipping at 18 s on the phone, the missing struck 200/600 guesses on the phone, and "Higher." colliding with the Japanese text.

## Measure again (same tools as v2)
Picture-to-audio energy correlation (stay positive, target ≥ +0.4), the celebration/hold energy for 12.5–16.9 (target ≥ 50% of the hit second; v2 was 35%), stab response ≥ 90%, flashes ≤ 3/s with margin on the phone, frame work p95 ≤ 8 ms, CSP clean. Report before/after vs v2.

## Character drawings needed (the character designer works in parallel; it logs additions in CHANGES.md)
Night relighting (full-colour lit side + flat navy shadow; a higher-camera seated set, feet reading as feet, FORK upright); "switching off" drawings per character; FORK eyes-only in the dark and its turn; PATCH trapped in the 9 at close-up scale; a "Our turn." group with depth and scale contrast; the crew sitting on grid rows.
