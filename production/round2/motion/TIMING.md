# Timing grammar for the 24 s proof

Lead motion director, round 2. The rules I will animate the final proof by. Sources: `production/round2/research/MATRIX.md` (row numbers in brackets, measured values marked **V**), the two cue sheets (`double-take.cues.json` at 120 BPM, `shortcut-parade.cues.json` at 180 BPM), and the owner's intensity-curve note. Studies that test these rules are in `prototypes/round2-motion/studies/` with recordings in `production/round2/motion/studies/`.

## 1. The clock

- **Anchors are fixed in seconds, not in bars:** 8.000 hit · 12.000 reveal · 17.000 punchline · 18.000 night · 23.000 clock stop · 24.000 handoff. Both cues honour them, so every animation is keyed to an anchor plus an offset in beats. Retiming to another cue changes only `BEAT` (0.500 s at 120, 0.333 s at 180).
- **Beat-lock everything.** Wrapped is user-paced, so its card cuts land on the beat only by chance (2 of 11, chance ≈ 2.1, [rule 5] **V**). Its set pieces are locked (14 of 24 events, [#7] **V**). Ours plays itself, so every cut, slam, caption and acting stab sits on the grid or on a cue-sheet stab time. This is the cheapest structural advantage we have.
- **Musical stops freeze the picture.** Both cues have full-arrangement stops before 8.0 (Double Take 7.75, Parade 7.79), before 12.0 (11.875 / 11.92), before 17.0 and 18.0 (Parade), and before 23.0 (22.94). During a stop, every drawing holds its frame. That includes grain boil and misregistration drift. Silence plus stillness is the inhale. The hit is the first moving frame.

## 2. Intensity curve (the owner's note, made measurable)

```
intensity
 10 |                                   ■ 12.0 ≈994 (the only max)
  8 |                         ▲▲▲       ■■■■■
  6 |               ● 8.0   ▲▲          ■■■■■■■■■         ◆ 23.0 shutter
  4 |      ··  ··  ●●●●●●▲▲▲             ■■■■■■■■■■ ◇17    ◆◆
  2 | ·········          (guess)                   ○○○○○○○○○◆◆◆◆◆◆
  0 +----+----+----+----+----+----+----+----+----+----+----+----+--
    0    2    4    6    8   10   12   14   16   18   20   22   24 s
    quiet, precise | stomps | hit |  tease rising | MAX | plateau | deadpan | hush → precise stop
```

| Span | Level | What creates it | Allowed devices |
| --- | --- | --- | --- |
| 0–4 | 2 | Typing, one arrival per stab, a held "Our turn." | No shake, no overshoot above 6 %, no colour change |
| 4–7.2 | 3–4 | Stomps on stabs, headline swaps | Landing squash, sprung steps |
| 7.2–8.0 | 5 | Riser: misregistration drift, crouch, then frozen stop | Ease-in drift, a held frame |
| 8.0 | 6 | Ground cut to ink, cast lands from a cut on action | 8 px shake, no flash |
| 8–11.9 | 5→8 | Tease with a live element (spinner eyes, cursor blink), two lifts on "Higher." | Rising misregistration, ≤ 10 % punch |
| **12.0** | **10** | **The one max hit** | 2 impact frames, 3-frame smear, 30 px shake, 6 % camera punch, plates snap into register, number 114 % → 100 % |
| 12–16.9 | 8→6 | Celebration, counting keeps going (41 cells) | Micro-events on beats, no new shakes |
| 17.0 | 4 | Laugh by stillness: everyone deflates and holds | A punch-in cut only |
| 18–21 | 2–3 | Hush: night colour, slot-machine digits on 2s | No shake, no overshoot above 4 % |
| 21–22.9 | 4–6 | Clock runs and catches on the three ticks | Nods on ticks, cells filling |
| 23.0 | 7 | Precise, not explosive: digits lock, one-frame shutter, eyes snap open | 4 % slam, 1 frame at 85 % white |
| 23–24+ | 3 | Hold on the cliffhanger, typed line, one late look to camera | Nothing else moves |

Rule: **one maximum per film.** If anything else earns a shake larger than 8 px or a flash pair, 12.0 is weaker.

## 3. Timing table (seconds; frames at 30 fps in brackets)

| Element | Value | Basis |
| --- | --- | --- |
| Payoff entry (number on screen) | ≤ 0.067 s cut-in, settled by 0.4 s | Wrapped 2025 number in 0.4 s [#3] **V** |
| Caption after the number | +0.667 s at 180 BPM, +0.5–1.0 s at 120 (one or two beats) | +0.6–1.0 s [#3, #4] **V**; number first, never together |
| Hero number scale | ≥ 100 % of the safe width; enters at 114 % and settles | 2025 bleeds both edges, 2024 inline was "underwhelming" [#3, #14] **V** |
| Overshoot | max hit 14 %; normal cut-ins 6–10 %; restrained moments 0–4 % | easeOutBack ≈ 10 % (technique table) **V** |
| Settle spring | freq 2.2–2.6 Hz, damping 0.38–0.45 (≈ 0.35 s to settle) | Lab hit grammar |
| Hitstop | 2 frames (≈ 67 ms) on the peak pose, at 12.0 and on the shutter | Fighting-game 9–13 frames at 60 fps (≈ 150–220 ms) **V**; halved because the music stop already holds the breath |
| Physical wind-up before a hit | 0.5–0.6 s drift and crouch, then the stop | Peggle slow-mo ≈ 0.6 s [#39] **V**; RL lock ≈ 1 s [#45] **V** |
| Verbal tease | ≤ 2 bars with something moving underneath | Wrapped teases 3.6–5.6 s with a live background [rule 1] **V** |
| Shake | 30 px with exp(−7t) decay at 12.0; 8 px at 8.0; none elsewhere | Eiserloh trauma² × noise (technique table) |
| Composition change | Every 1–2 bars in the tease; per stab in the opening (≈ 0.5–1 s); 4 worlds + 2 punch-ins in 24 s | Anime OP ≈ 0.8 s/event [#50] **V**, P5 ≈ 0.5 s [#44] **V**, Wrapped 2022 one layer/beat [#24] **V** |
| Static holds | Never > 1 bar unless it is the payoff or the joke (12–14, 17.0, 23–24) | [#50] |
| Pushes / wipes | 0.3–0.4 s; signature transitions 0.9–1.2 s (the 994 → clock roll is 2.0 s: it is the transition *and* the content) | [rule 11] **V** |
| Counting during celebration | Counters and cells keep ticking after the hit (41 cells over 0.7 s from 14.0; night cells lit to the running clock) | Peggle / Balatro / VS [#41, #42, #46] **V** |

## 4. Character acting (performance studies)

- **Poses on 2s** (12 drawings per second, `floor(t·12)/12`). Type, numerals and camera move on 1s. The contrast keeps the characters hand-made and the graphics machine-precise. Anime TV timing; [technique table, "stickers on twos"].
- **Overlap.** Ensemble actions are staggered by one drawing (1/12 s) per character, never in perfect unison, except where unison is the joke (the "Our turn." look, the "So close." deflate).
- **Anticipation 4 frames, landing squash 2 drawings.** Crouch sx 1.12 / sy 0.86, air stretch sx 0.94 / sy 1.08, land sx 1.16 / sy 0.82 recovering over 2 drawings. That is the whole squash budget outside 12.0.
- **Acting from holds.** Blinks are 2 frames. Reactions are a pose change on a stab followed by a true hold, with no idle breathing. Stillness is a choice: the funniest beat (17.0) is five characters deflating 10 % and not moving.
- **Smear and impact frames only at 12.0.** Frame 1: ink silhouettes on yellow. Frame 2: yellow silhouettes on ink. Then colour. BASH's launch uses one stretched smear drawing plus two decaying ghost drawings.
- **Eyes carry the story.** Spinner/braille "thinking" eyes while the counter waits (the agent spinner as a face), "wide" on every frozen stop, "sleepy" for the night, "wide" again on the shutter. One late turn to camera (FORK, 24.667) is the cliffhanger wink.

## 5. Signature techniques carried forward

- **Registration as motion (from OVERPRINT).** Every hero glyph has a second ink plate. During risers it drifts out of register, ease-in quad, from rest to 30–40 px. It freezes in the stop and snaps into register on the downbeat with a spring (freq 3, damping 0.5), resting at 12–16 px. Misregistration *is* the tension meter, and it costs no particles or glows. In the riso study, hits additionally land as a print pass, one ink per frame over 4 frames.
- **Cells and glyphs (from TEXT MODE).** Counters are cells that light up: 41 cells for "≈ 41 days", the night rail of 10-minute cells lit up to the running clock, the ellipsis as three cursor blocks cycling on the beat, the clock's colon as two cursor blocks.
- **The persistent rack.** The digits never leave: 2026 is squashed into one line, the counter becomes 994, and 994 flickers on 2s into 21:49, then runs to 03:58. One object, three meanings.

## 6. What I cut from the opening (for the orchestrator)

`SCRIPT.md` packs about seven cards into 8 s. In motion, the cards that survive are one headline slot swapped on the cue's stabs: **Compacting…** (0–4, with "Your agents did this 260 times." typed under it from 2.0) → **Our turn.** (4.0) → **820 sessions.** (5.0) → **295 days.** (5.5) → **One summary.** (6.0). Each swap is carried by a stomp that flattens 2026 further, until the year is a single line at 6.0, which is the visual for "one summary". **Cut: "We kept the good parts."** It would land on the 7.0–7.8 riser and stop, where the frame needs to hold its breath. **Demoted:** in the overprint study, "820 sessions" and "295 days" become tape labels instead of full cards. In the character study, they are headline swaps, readable because each one is the only change on its stab.

## 7. Technical notes from the studies

- A WebGL riso compositor crashed the headless renderer on this machine. The fragment shader compiles and links in isolation, so this is a page-level issue I did not isolate. The study uses a Canvas2D compositor instead (`studies/shared/riso.js`: alpha plates, dot screen subtracted, an SVG threshold filter, multiply). The lab's OGL riso pages (06/07) are the production candidates; test them in the recording harness before committing.
- The recorder (`prototypes/round2-motion/tools/record.mjs`) steps `window.__study.render(t)` frame by frame and muxes the cue WAV, so A/V sync in every recording is exact by construction.
