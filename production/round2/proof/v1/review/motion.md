# Motion and A/V choreography review: round-2 proof v1

Reviewer: motion design / music-video edit. Material: `capture-1440x900.mp4` (780 frames, 30 fps, AAC), `capture-390x844.mp4`, `shortcut-parade.cues.json`, `TIMING.md`, `MATRIX.md`. I formed every judgement below before opening `NOTES.md`. I read it only afterwards, to check where the builder's intent and the screen disagree (§4, last column).

**I cannot hear audio.** All sync claims come from measurements:

- **Picture:** mean absolute luma change per frame, from a 192×120 grey downscale of every frame.
- **Audio:** RMS of the capture's own audio track in 10 ms windows. Cross-correlating it with `shortcut-parade.wav` gives **0 ms lag** at 10 ms resolution, so the cue sheet times apply directly to the video.
- **Beat grid:** 180 BPM gives a beat of exactly 10 frames, so beats fall on frame boundaries and ±1 frame (±33 ms) is the tolerance used throughout.

Scripts and intermediate frames are in the session scratchpad. The plot is [`motion-sync.png`](motion-sync.png).

---

## 1. Gut reaction

The edit is frame-accurate. Every anchor lands on its exact frame and the 7.79 s stop is a real freeze, which is better discipline than most motion graphics I review. But the macro choreography fights the music. The picture goes still for 4.5 s at the loudest part of the cue, then makes its busiest second of the film during the hush, so the film feels like a well-timed slideshow rather than a music video. The characters do the acting the brief depends on, but they never get bigger than about 7 % of frame height. On a phone they read as confetti, not a cast.

## 2. Scores

| Axis (weight) | Score | Evidence |
| --- | --- | --- |
| **Motion & A/V choreography (20 %)** | **4 / 10** | *Micro sync is excellent.* 15 of 16 major visual events land within ±1 frame of a beat. All five anchors (8, 12, 17, 18, 23 s) land at 0 ms. The 7.79 stop is frozen for 5 frames (7.833–7.967 s, Δ ≤ 0.01).<br>*Macro sync is inverted.* Per-second picture energy vs audio RMS correlates at **r = −0.25** over 0–24 s (log picture **−0.42**).<br>- **12.5–16.95 s:** audio at its highest (mean RMS 0.305), picture at one of its lowest (mean Δ **0.28**). That is quieter than the 0–2 s "quiet, precise" opening (0.56).<br>- **19.0–20.4 s (the hush):** picture mean Δ **20.2**, which is 72× the celebration, over audio of 0.116.<br>*Hierarchy is flat.* Measured over 4 frames, the "one maximum" at 12.0 is 223, the "medium" hit at 8.0 is 196 and the "not explosive" shutter at 23.0 is 167. The max beats the medium by 14 %.<br>*Anticipation is inverted.* The wind-up before 12.0 (11.6–11.92 s, mean 1.11) is 39 % of the wind-up before 8.0 (7.27–7.8 s, mean 2.88). |
| **Entertainment (25 %)** | **4 / 10** | *What works:*<br>- The block-swell → stop → ink cut at 8.0 is genuinely satisfying.<br>- The pink/blue impact pair at 12.0 slaps.<br>- "Higher. Higher." with the struck-out guesses is a real game beat.<br>- The 994 → clock reuse is clever.<br><br>*What doesn't:*<br>- From 12.5 to 18.0 there are 5.5 s in which nothing on screen acts at readable scale. That is 23 % of the runtime, right after the payoff, when the band is at full tilt.<br>- No character ever gets a close-up, so there is nobody to love. The "cute but cool" promise rests on 60 px figures with 2–3 px eyes. At 390 px wide they are about 35 px with 1–2 px eyes.<br>- The opening's first 2 s read as a loading screen (mean Δ 0.56). |
| **Technical execution (10 %)** | **7 / 10** | *Good:*<br>- 780 frames at a constant 30 fps. During continuous moves (the 7.27–7.8 ramp and the 19–20.4 roll) every frame differs, so I found no stutter outside the intended on-2s cadence and holds.<br>- A/V lag 0 ms.<br>- Stops honoured at 7.79 (5 frames) and 17.975 (the picture is still from 17.03).<br>- The shutter's white frame is at exactly 23.000.<br><br>*Lost points:*<br>- The 11.92 stop holds only **1 frame** (11.967). The misregistration drift is still moving at 11.933, so the biggest hit gets the shortest inhale.<br>- At 22.942 the stop also holds only 1 frame.<br>- The red character's first landing is at 2.767, **+100 ms** after the 2.667 downbeat.<br>- Squash contacts at 3.4 s and 5.6 s land 2–3 frames after their beats.<br>- "Six short of a thousand." is overprinted by the pink 9 (landscape, 16–17 s).<br>- Portrait at 8.0: the crew sits on top of the "How many hours with your agents?" subtitle. |

Weighted on these three axes: (4×20 + 4×25 + 7×10) / 55 = **4.5 / 10**.

## 3. Sync analysis

![sync plot](motion-sync.png)

### 3a. Anchors and cue-sheet stabs (≤ 24 s, downbeats excluded)

"Visual onset" means the largest frame-difference within ±1 frame of the cue. *Salience* is that peak divided by the median frame-difference in the surrounding ±0.5 s.

| Cue | Time (s) | Visual peak | Offset | Salience | Verdict |
| --- | --- | --- | --- | --- | --- |
| B chibi tap | 0.667 | 1.9 | 0 ms | ×5.4 | Weak: the same amplitude as a typed letter |
| C chibi breath | 1.500 | 1.3 | 0 ms | ×3.6 | Weak |
| A stab, 260 card / 2026 rises | 2.000 | 23.6 | +33 ms | ×21 | **Hit** (onset frame 60 at 0 ms) |
| (red char lands, no cue) | 2.767 | 23.6 | **+100 ms** vs downbeat 2.667 | – | **Off grid** |
| A "Our turn." | 4.000 | 11.3 | 0 | ×14 | **Hit** |
| B "820 sessions." | 5.000 | 13.7 | 0 | ×15 | **Hit** |
| C "295 days." | 5.500 | 8.2 | 0 | ×4.0 | Hit; the squash contact lands at 5.6 (+100 ms) |
| A "One summary." | 6.000 | 15.4 | 0 | ×9.4 | **Hit**; flatten follow-through 6.067–6.133 |
| Pre-impact rise | 7.240 | ramp starts 7.267 | +27 ms | ramp | **Hit**: an ease-in ramp from Δ 0.6 to 6.7 |
| B pickup | 7.500 | 2.7 | 0 | ×2.9 | Weak, buried in the ramp |
| Pre-impact stop | 7.790 | last move 7.800, frozen 7.833–7.967 | +10 ms | – | **Clean freeze, 5 frames** |
| **Bar-5 hit, "How many hours?"** | **8.000** | **161** | **0** | ×62 | **Hit** (the biggest single-frame change in the film) |
| B tap while counter waits | 9.500 | 0.4 | – | ×0.8 | **Miss** |
| "Go on. Guess." | 10.000 | 20.1 | 0 | ×27 | **Hit** |
| Higher-card rise | 10.870 | 0.6 | – | ×0.6 | **Miss** |
| Higher 1 | 11.000 | 18.9 | 0 | ×23 | **Hit** |
| Higher 2 | 11.500 | 16.6 | 0 | ×15 | **Hit** |
| Pre-reveal stop | 11.920 | drift moving until 11.933, still at 11.967 only | – | – | **1-frame freeze** (needs 2–3) |
| **Reveal ≈ 994** | **12.000** | **89** (then 62 and 66 on the impact frames) | **0** | ×40 | **Hit**, but only 14 % above 8.0 over 4 frames |
| A "≈ 41 days" | 14.000 | 1.3 | 0 | ×2.5 | Weak: the 41 cells are caption-sized |
| B "Six short" | 16.000 | 2.2 | 0 | ×4.0 | Weak |
| Punchline breath | 16.965 | – | – | – | No contrast: the picture was already still |
| **"So close."** | **17.000** | **24.6** | **0** | ×55 | **Hit** (punch-in) |
| Night pickup | 17.610 | 0.1 | – | ×0.4 | **Miss** |
| Switch breath | 17.975 | still since 17.03 | – | – | No contrast |
| **Night switch** | **18.000** | **79** | **0** | ×211 | **Hit** |
| B, first clock digits | 21.000 | 17.4 | 0 | ×9 | **Hit** |
| Clock tick | 22.000 | 0.2 | – | ×0.6 | **Miss**: the clock *holds* frames 658→663, straddling the tick |
| Clock tick | 22.500 | 0.3 | – | ×0.8 | **Miss**: hold over frames 673→678 |
| Clock tick | 22.833 | 19.6 | 0 | ×32 | **Hit** |
| Clock catch (stop) | 22.942 | last move 22.933, still 22.967 | −9 ms | – | **1-frame freeze** |
| **Shutter 03:58** | **23.000** | **76** (white frame at 23.000), 81 on return | **0** | ×165 | **Hit** |
| Handoff | 24.000 | 0.5 | – | – | Nothing marks it. Acceptable, since the capture holds to 26 s |

### 3b. Summary numbers

- **Anchors (8, 12, 17, 18, 23):** 5 of 5 at **0 ms**.
- **Major visual events** (onset Δ ≥ 10, excluding frames inside continuous rolls): 16. Of these, **15 of 16 (94 %)** are within ±40 ms of a beat. Chance level for a ±1-frame window is 30 %. The one miss is the red character landing at 2.767 (+100 ms).
- **All onsets ≥ 3**, including drawings on 2s and clock updates: 39, of which **38 %** are on a beat (chance 30 %). The clock and odometer run on a 12 fps (1/12 s = sixteenth-note) cadence quantized to 30 fps. That cadence is on the 16th grid within ±17 ms, but its accents are not on beats.
- **Cue-sheet stabs and breaths ≤ 24 s:** 32. **17 (53 %)** get a salient visual onset within ±1 frame, 7 are weak, and 8 are missed or uncontrasted. Of the 16 named character-hit times, 9 are strong, 4 weak and 3 missed (0.667, 1.5 and 9.5 are effectively invisible).
- **Musical stops:** 2 of 5 get a clean multi-frame freeze (7.79, 17.975). Two get only 1 frame (11.92, 22.942). One has nothing to contrast with (16.965).
- **Intensity correlation, picture vs music:** r = −0.25 per second (−0.42 with log picture). The arrangement and the picture are **anti-correlated**.
- **Portrait capture:** 10 of 14 major onsets (71 %) are on a beat. Its night odometer is gentler (mean Δ 6.3 vs 20.2) but still 27× its celebration (0.23).

## 4. Per-beat motion critique

| Time | What I see | Principle check | Matches NOTES.md intent? |
| --- | --- | --- | --- |
| 0.0–2.0 | Cream paper and a pink cursor. "Compacting" types on 2s. 2026 is cropped at the bottom edge, and characters peek and plop in. | **Staging:** the characters are about 5 % of frame height on a 70 % empty frame. Restraint is right, but the restraint here has no *tension*. Nothing is withheld that we know to want. The 0.667 and 1.5 arrivals are no bigger than the typing. | The intent says GREP peeks on 0.667 and PATCH plops on 1.5. Both are present but unreadable (Δ 1.9 / 1.3). |
| 2.0 | 2026 rises with the crew aboard. The biggest event so far (Δ 23.6). | Good **cut on the stab**. BASH's airborne arrival is a nice silhouette, but the **landing at 2.767 is 3 frames late** for the downbeat. A late contact reads as sloppiness, not swing. | Intends stomps at 2.667 / 3.333. The first contact is +100 ms, the second lands at 3.4 (+67 ms). |
| 4.0 | "Our turn." swaps in on the frame. | The "everyone turns to camera" is the right idea, but a 60 px character turning its head is a 3 px change. **The joke is staged too wide to land.** | Present in code, invisible on screen. |
| 5.0 / 5.5 / 6.0 | Headline swaps with stomps. 2026 flattens to a line. | The best **meaningful** motion in the film: the crew literally compacts the year. **Squash and follow-through** are correct, with the flatten finishing 2–4 frames after the contact. The 5.5 squash contact is +100 ms late. | Yes. |
| 6.3–7.8 | The line contracts into an ink block, which swells on the riser while the plate drifts, then freezes 7.833–7.967. | **Anticipation done right:** an ease-in ramp (Δ 0.6 → 6.7) starting 27 ms after the riser, then a true hold. The block only reaches about 25 % of frame height, though, so 8.0 is a jump cut, not a **cut on action**. | Intent: "the block became the world". The screen doesn't sell it, because the block never approaches frame size. |
| 8.0 | Cut to ink with "How many hours?". The crew shrinks to a tight clump mid-right. | A strong **contrast hit**: luma 196 → 54, the biggest tonal event in the film. **Problem:** it's so strong that it out-punches the reveal. **Continuity break:** the characters were standing on a ground line and are now a 45 px huddle with no landing visible at readable scale. | 8 px kick present (frames 241–245 settle). |
| 8.25–9.95 | Near-static for 1.7 s (mean Δ 0.41). Cells fill a row. | **Violates TIMING's own rule** ("never hold static > 1 bar unless payoff"; 1.7 s > 1.33 s). The music is nearly silent here too, so it isn't *fighting* the audio. But a tease needs a visible live element: spinner eyes at 2 px aren't one. | Spinner eyes and BASH's foot-tap are present, below perception. |
| 10.0–11.5 | "Go on. Guess." The cursor types 200 h. "Higher." strikes on 11.0, the bigger "Higher." on 11.5 with misregistration. | The best **game moment**. Every hit lands on its frame and the escalating scale of the second "Higher." is good **timing and spacing**. The 10.87 riser gets nothing. | Yes. |
| 11.6–11.92 | Gentle plate drift (mean Δ 1.11), frozen for only 1 frame. | **Under-anticipated.** The biggest hit of the film gets 39 % of the wind-up that 8.0 got, and a 33 ms inhale. | Intent: crouch, wide eyes, frozen. The crouch is invisible at this scale, and the freeze is 1 frame, not the stop's 80 ms. |
| 12.0–12.1 | Frames 360–361: blue 994 on pink (impact). Frame 362: ink silhouettes on yellow. Frame 363: settled pink-on-blue with the yellow plate. | **Impact frames are well chosen** and the bleed-off composition is right. **Issue 1:** they are all mid-tones (luma 122 / 181 / 120) coming off an ink frame (78), so the luma punch is lower than 8.0's. **Issue 2:** most of the 116 % → 100 % settle happens *behind* the flash frames. By 12.1 the scale is nearly settled, so the **spring is never seen**. | The impact pair and smear exist. The 30 px shake and 6 % punch settle by about 12.45 s (Δ < 1). |
| 12.5–16.95 | A still poster for 4.5 s (mean Δ **0.28**). "hours" fades in around 12.7–12.8, "≈ 41 days" + cells at 14.0, "Six short…" at 16.0 (overprinted by the 9). | **The worst sag in the film, under the loudest music.** The 41-cell count-up (the Peggle/VS "count during celebration" device) is caption-sized and reads as texture. The characters' hops are too small to register in frame-difference at 192×120, which means a phone viewer won't see them either. | Intent: BASH hops on 8ths, FORK nods, 3.5 % push, PATCH climbs. **None of it is visible.** Measured motion is lower than the opening's. |
| 17.0 | Hard punch-in on "94" with "So close.", then 1 s of total stillness (mean Δ 0.08). | **Stillness only reads as a choice when it follows motion.** Here it follows 4.5 s of near-stillness, so the "laugh by stillness" is just more stillness. The 10 % deflate is invisible. The punch-in frames a number, not a face. | The deflate exists, but at an unreadable scale. |
| 17.61 | Night pickup riser. | **Missed.** Nothing anticipates the colour change. | – |
| 18.0 | Cut to the navy night: yellow 994, crew in a line, cursor typing. | A clean **colour-world cut** on the switch. The 994 as the persistent object is good continuity, but it changes scale and position across the cut with nothing carrying it. A 2-frame scale bridge (push from 116 % to its new size) would make it a match cut. | Yes. |
| 19.0–20.4 | The odometer: 994 rolls through blur into 21:49. The busiest stretch of the film (mean Δ 20.2; peak 38.8 at 19.067). | **The right idea at the wrong energy.** It is a 1.4 s undifferentiated smear in the hushed section, decaying monotonically (38 → 5) with **no beat-locked accents** until the small locks at 20.5–21.0. That is decorative velocity, and it out-energizes the celebration by 72×. | Intent: "lock left to right on 20.5 / 20.667 / 20.833 / 21.0". The locks exist but come after 1.5 s of uniform roll, and they are small (Δ 5–7). |
| 21.0–22.93 | The clock runs at 12 fps, catching with 5-frame holds around 22.0 and 22.5, and changing at 22.833. | Running on sixteenths is musically right. **But the "catches" are holds straddling the tick**, so the visual *disappears* on 2 of 3 dry ticks. Percussive audio wants a percussive visual: land on the tick, then hold. | Intent: "heads nodding on each tick". Not visible. |
| 23.0 | A 50 % white shutter frame at exactly 23.000, then 03:58 locked. | **Precise, well-executed.** At 167 (4-frame sum) it is as big as the max hit. Fine for a cliffhanger, but it confirms the flat hierarchy. | Yes. |
| 23.1–26 | Hold. The cursor types "We need to talk about 03:58." The colon blinks around 24.5. | A good **hold**. The FORK late look to camera (24.667) cannot be seen at either capture size. | The wink is invisible. |

**Character acting overall.** The poses are on 2s, the silhouettes are distinct (blob, rock, slab, rabbit-U, antenna) and the staggered overlap is in the code. None of that survives the framing. No shot puts a character above about 8 % of frame height, and eyes, the story-carrier per TIMING §4, are 2–3 px at 1440 and 1–2 px on the phone capture. On screen, the acting is invisible.

## 5. The seven highest-impact motion changes (ranked)

1. **Make 12.5–16.9 the busiest picture in the film, on the band's pulse.** Target: per-second picture energy across 12–17 s at ≥ 50 % of the 12-s second, with one visible accent on every beat.
   - The 994's offset plate kicks 6 px on every kick (beats 36–50): a 2-frame attack, then an exp(−6t) decay over 6 frames.
   - The 41 cells at 14.0 run **full frame width beneath the number**, one per frame (41 frames ≈ 1.37 s = one bar plus a beat), ending on 15.333.
   - Characters climb the digits in staggered 2-drawing hops, one character per beat, offset 1/12 s. Each hop must move ≥ 40 px.
   - "hours" *lands* at 12.667 with 8 % overshoot instead of fading.
   - At 16.0, the 6 empty slots blink on 8ths at ≥ 24 px cell size, in clear space rather than under the 9.
   - Keep "no new shakes". Energy should come from rhythm, not trauma.
2. **Quiet the 19.0–20.4 odometer and make it play the bar.**
   - Spend only 2 beats on free roll (19.0–19.667).
   - Lock one digit per beat: 19.667 → 20.0 → colon grows in 20.333 → 20.667. Each lock is a 2-frame 4 % overshoot and a hard stop, with roll ghosts only on the still-spinning reels.
   - Use an ease-out-cubic speed curve so the roll *decelerates into* the hush instead of shouting over it.
   - Target: the 19-s second ≤ 40 % of the 12-s second, with four on-beat accents.
3. **Re-establish 12.0 as the unambiguous maximum.**
   - **Wind-up 11.583–11.917** (1 beat): plate drift 0 → 40 px ease-in quad, "Higher." stack pulled apart 24 px, crew crouch at sy 0.86 at a readable scale.
   - **Freeze 11.917–11.967** (2 full frames, not 1).
   - Make **one** impact frame ink-dominant (ink silhouettes on yellow at frame 360, yellow on ink at 361), so the luma swing beats 8.0's.
   - **Hold 116 % through both impact frames**, then let the spring settle (freq 2.4, damping 0.4) from 12.067 to about 12.4 on clean colour, where it can be seen.
   - Meanwhile **soften 8.0** (see 5) so it measures about 60 % of 12.0 rather than 88 %.
4. **Give the cast two close-ups.**
   - **4.0 "Our turn."**: a 0.067 s cut-in to a 2-shot or 5-shot at ≥ 45 % frame height. All five turn to camera in unison on 4.0, blink together at 4.5 (2 frames), and cut back out on 5.0.
   - **17.0 "So close."**: punch in on BASH's face, not on "94". The deflate (sy 0.90, 2 drawings) and the "error" eyes need to fill a third of the frame.
   - Rule: wherever acting carries a beat, eyes must be ≥ 8 px on the 390-wide capture.
5. **Turn the 8.0 cut into a cut on action.**
   - From 7.267 to 7.79, swell the ink block with ease-in quad from 25 % to about 105 % of frame height, so its edges leave the frame on the last moving frame (7.800).
   - Hold 7.833–7.967, then 8.0 opens on the ink world as the *same object*.
   - This both earns the cut and reduces the luma "surprise" that is stealing 12.0's thunder.
   - Then drop the crew from frame top into their 8.0 positions over 4 frames with the landing squash (sx 1.16 / sy 0.82) at 8.133. That way the 8.25–9.95 tease has a visible settle, followed by one cell row per beat (5 beats) so the tease never goes below 1 bar of stillness.
6. **Earn the 17.0 stillness, and use the 17.61 pickup.** Once change 1 adds motion, the 16.965 freeze will finally contrast. Then:
   - 17.0: punch-in plus a unison deflate (2 drawings).
   - Hold 17.067–17.6.
   - At **17.61**: eyes go sleepy over 2 drawings and the light dims 10 % over 0.33 s, ease-in. This anticipates the night.
   - Freeze 17.975, cut 18.0.
   - Add a 2-frame scale bridge on the 994 across the 18.0 cut so the persistent object visibly *carries* the transition.
7. **Put every contact on the beat, and make the clock ticks hit.**
   - Red character contact moves from 2.767 to **2.667**: shorten the fall by 3 frames, keeping the 0.67 s hang. The 3.333 and 5.5 stomp contacts go to frames 100 and 165 (now 102 and 168).
   - Clock: replace the holds that straddle 22.0 and 22.5 with **landings on frames 660, 675 and 685**: a digit change, 3 % knock and crew nod (1 drawing down, 1 up) on the tick, then a 2-frame hesitation before the run resumes.
   - The 11.92 and 22.942 stops each get ≥ 2 full frozen frames.

## 6. Blunt answers

- **Expressive or decorative?** In concept it is expressive: the crew stomping 2026 flat *is* "compaction", the block becoming the world *is* "one summary", and 994 becoming a clock *is* the plot. In execution it is mostly decorative, for two reasons:
  - The meaningful acting happens at a scale nobody can see.
  - The motion that *is* visible is graphic velocity rather than performance: the odometer blur, typing, and cell textures.

  The characters function as props. A character-driven OP needs at least one shot where a face owns the frame, and this cut has none.
- **Where does the energy sag?**
  - **12.5–16.95 s**, badly: 4.5 s of poster (mean Δ 0.28) under the loudest, densest music (RMS 0.305). This is the single most damaging problem.
  - Secondarily, **8.25–9.95 s** (1.7 s near-static), which breaks the builder's own 1-bar rule.
  - The 17.0 stillness *would* be a deliberate sag, but it lands inside an existing one and so doesn't read.
- **Does any transition deserve to be remembered?** **Not yet.**
  - The best-crafted second is **7.27 → 8.0**: swell, true freeze, ink cut. It falls short of memorable because the block never fills the frame, so it isn't a cut on action.
  - The best *idea* is **994 → 21:49**: one object, three meanings. Right now it is a 1.4 s blur that shouts over the hush. Fix it with change 2 and it becomes the film's signature.
  - The 12.0 impact pair is a strong hit, but it isn't a transition, and it currently shares the podium with 8.0 and 23.0.
