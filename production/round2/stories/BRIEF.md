# Stories v1: the proof as tap-through slides (orchestrator brief)

## Owner feedback (2026-12-04), verbatim
> "is that just a video? i wanted some kind of slide one like previous ver but it's cool! but the video feels so rushed and i don't get anything"

Earlier, after the v4.1 music fix: "it's peak!!"

**What this means:**
- **Keep:** the art, the characters, the hits and the music identity. The owner likes them.
- **Change the format:**
  - Not a 24 s film. Make it a Wrapped-style story: one idea per slide, the viewer controls the pace, and each slide stays up long enough to read and enjoy.
  - It should work like the existing app (`src/web/App.tsx`): progress segments at the top; tap the right two-thirds for next and the left third for back; press and hold to pause; ← / → / Space / P / M on the keyboard; auto-advance once a slide has been read.
- **Fix the pace:** the owner "didn't get anything". Nothing may arrive faster than it can be read.

## Slides (fixed ids, night-owl fixture; every number comes from the data, as in the proof)
| # | id | What it is | Entrance (≤ 2.5 s) | Held state |
|---|----|------------|--------------------|------------|
| 1 | `compact` | The premise | "Compacting…" types, then 2026 is crushed into **260** | "/compact ×260" + "Your agents compacted their context 260 times this year." |
| 2 | `ourturn` | The turn | Pink flood; the crew turns to camera (the 4.0 s close-up) | "Our turn." then, one beat later, "Now we compact your year." |
| 3 | `summary` | The scale | **820** sessions stomps; **295** days stomps; the year compacts into the cube | "820 sessions · 295 days with an agent open · Jan 2 – Dec 2" (captured window disclosed) |
| 4 | `quiz` | A game moment, **interactive** | "How many hours with your agents?" The agents hold signs as guess buttons | Waits for a tap (no auto-advance; the progress bar pauses). Reactions below. Skipping is allowed (tap outside the buttons: "Fine. We'll tell you."). |
| 5 | `reveal` | The hero | The 12.0 hit: **≈ 994** slams in, colour floods, push into PATCH trapped in the 9 | "hours", then after ~1.5 s "That's ≈ 41 days." with the 41-cell grid completing |
| 6 | `soclose` | The joke | The 1,000-cell field with 6 empty cells | "Six short of a thousand." then BASH "So close." (the joke-bed music and its tick live here) |
| 7 | `night` | The longest night | FORK pulls the cord, the lights go down | "Your longest night. Thu 17 → Fri 18 Sep · 24 prompts". The clock rolls 21:49 → 03:58 over ~6 s (hours land on beats, the crew falls asleep), then 03:58 slams, then "One more night like this would have done it." with the hatched ghost row |
| 8 | `talk` | The cliffhanger and share frame | 03:58 collapses into the cursor; FORK's eyes in the dark; the 話がある hanko stamps on the stinger | "We need to talk about 03:58." + "coauthored · npx coauthored". The end of the proof; offer Replay. |

**Quiz options:** generated from the data, never equal to the answer. Use nice round numbers near 0.2×, 0.6× and ≥ 1.0× of the estimate, shown as "200 h?" (BASH), "600 h?" (TODO), "1,000 h+?" (FORK). The reaction to each tap is data-driven and honest:
- **Too low:** "Higher." BASH gets crushed (or TODO's sign is struck out). A second wrong-low tap gives a bigger "Higher." Then advance to `reveal`.
- **Too high:** "Lower. Barely." FORK looks smug, which sets up "Six short". Then advance.

The precision gate still applies (`?precision=coarse` gives ≈ 990 and "Just shy of a thousand." with no six-hour arithmetic). `?fixture=starter` must still produce an honest, shorter story; slides whose data is missing are dropped, as `buildStory` does in the app.

## Pacing rules (the owner's main complaint)
- One idea per slide. At most two text elements arrive per slide, and the second only after the first has been readable for ≥ 1 s.
- After the last element lands, a slide holds for ≥ 2.5 s + 60 ms per character before it auto-advances (reduced motion: × 1.5).
- Entrance choreography ≤ 2.5 s. Then a **living hold**, not a freeze: the characters idle on the beat (blinks, breathing, small hops), the ink plates drift, and the music loops. Nothing is dead and nothing is rushed.
- Revisiting a slide replays its entrance. Skipping mid-entrance jumps straight to that slide's held state first (one tap), and the next tap advances.

## Music contract (built in parallel; the player must use this manifest)
- `production/round2/music/slides/slides.json` (180 BPM, 48 kHz):
  ```json
  {"bpm":180,"sampleRate":48000,
   "slides":{"<id>":{"file":"<id>.ogg","entryHitSample":0,"loopStartSample":N,"loopEndSample":M}},
   "oneshots":{"<name>":{"file":"oneshots/<name>.ogg","hitSample":0}}}
  ```
- **Per slide:** one file = entrance (the slide's hit, optionally after a short pickup) + a seamless loop region (2 or 4 bars).
- **Player:**
  - Plays the file with `AudioBufferSourceNode.loop = true`, `loopStart` / `loopEnd` from the manifest.
  - On a slide change, starts the next slide's file on the next eighth-note boundary of the running clock (≤ 167 ms latency) and fades the old one out over ~80 ms.
  - The picture's entrance hits are timed from the moment that file actually starts, so the picture stays locked to the audio.
- **One-shots:** `guess-low`, `guess-high`, `higher`, `shutter` (03:58), `stinger` (hanko), `skip`. The player fires them on events.
- **Until the manifest lands:** the player uses temporary slices of `production/round2/music/shortcut-parade-v4.ogg` (e.g. the chorus 12.0–14.667 as the `reveal` loop) behind the same interface, so swapping is a data change.

## Constraints (unchanged)
- **Security and size:** the CSP from `src/cli/server.ts` with no violations (the `prototypes/round2-proof/tools/serve-csp.mjs` approach); no external requests; WOFF2 fonts; no new runtime dependencies unless trivially justified.
- **Safety and legibility:** flashes ≤ 3/s on every layout; text ≥ 22 px at 1440 and ≥ 14 px at 390; 0 text overlaps (`tools/overlap.mjs`, `tools/minsize.mjs`).
- **Phone portrait is first-class:** tap zones; the safe area; hold-to-pause must not trigger on a quick tap.
- **Accessibility:**
  - Each slide has a heading and a plain-text summary for screen readers (`aria-live` on change).
  - Reduced motion: entrances become fades and cuts, and the hold timers are longer.
  - Focus is visible.
  - The quiz is operable by keyboard: 1 / 2 / 3 and Enter.
- **Factual integrity:** the epistemic markers stay (≈ for estimates); no claim is false (see `production/round2/proof/v4/NOTES.md` and the LOG's factual fixes).
