# Coauthored 2026 · stories v2: more of the year, one continuous song

**How to play:**
- Run any Vite server on the repo root, e.g. `npx vite --config vite.config.ts --port 5332 --strictPort` (add `--bypass-lock` if another Vite already runs for this repo). Then open `http://localhost:5332/prototypes/round2-stories/index.html`.
- Flags:
  - `?fixture=polyglot|specialist|partial|starter` (night-owl is the default)
  - `?precision=coarse`
  - `?reduced`
  - `?layout=portrait|landscape`
  - `?slide=<id>`
  - `?muted`
  - `?standin`, which forces the stand-in music.
- v1 is frozen and still plays at `prototypes/round2-stories/v1/index.html`.

**Music:** the real adaptive manifest, `production/round2/music/adaptive/adaptive.json`, is in use everywhere, in both captures and the CSP run. The stand-in, built from the v1 slide loops behind the same interface, survives only as a fallback.

## Owner feedback → what changed
> "this is a great WIP!!! i noticed it doesn't show all harnesses' stats, also the audio feels off, it lacks other fun stats"

### Audio
The song no longer restarts on every tap. `prototypes/round2-stories/adaptive.js` runs **one Shortcut Parade transport** from Play to the share card. Its rules match the music agent's README and simulator:
- **Same section:** the stem layers ramp over one beat, starting on the next beat. The picture starts on that beat.
- **New section:** it lands on the next global bar line, keeping the global bar index (chorus enters at its own bar 1).
  - The section's one-beat fill plays in the final beat when there is time.
  - The old section fades out over 220 ms across the incoming downbeat.
  - The slide's key hit lands on that downbeat.
  - While it waits (up to a bar), the new slide counts in on its own ground: four squares that fill on the beats.
- **Accents** only where the brief allows: the manifest's accents (ourturn, summary, reveal) plus timed cues.

  | Slide | Cue | Time |
  | --- | --- | --- |
  | summary | second stomp | +1 s |
  | soclose | "So close." | +1 s |
  | night | 03:58 shutter | +6.67 s |
  | talk | stinger | +1 s |
  | identity | landing | +2.33 s |
  | quiz | verdicts | on the beat |

- **Pause** suspends the AudioContext, so everything stops in place. **Replay** restarts the song.
- **Safety stage:** a DynamicsCompressorNode (threshold −1.5 dB, ratio 20, 1 ms attack) sits on the master.
  - Chrome adds its own makeup gain (+0.85 dB) and a 6 ms lookahead. Both are measured once, offline, at load: the makeup is trimmed out and the lookahead is subtracted from the picture clock.
  - Result: the stage changes nothing below its threshold and doesn't pump (below).

### Harnesses
**harnesses** is a new slide with every harness in the captured window:
- name, a bar sized by share, the share, and sessions and active days;
- the crew spread across them by share;
- names in type only: no logos, brand colours or marks.

Variants:
- **1 harness:** "Loyal. 100% Claude Code."
- **Prompt shares that don't cover every harness** (partial: Cursor has sessions but no prompt shares): the slide shows each harness's **share of sessions** and says so. It never shows a 0% or a 100% the data doesn't support.

### Fun stats: eight more new slides, all gated by data
| Slide | What it shows |
| --- | --- |
| **crew** | Who did the work: the tool mix as a podium (phone: rows) with a crown for the leader. CURL's empty dashed spot appears only when tool names were captured. |
| **orchestra** | "1,397 subagents. 9 at once." FORK conducts, baton and bow tie, while 9 agents pop in on 8ths. |
| **pilot** | Agents' turns vs yours as a 100-cell strip, with your cursor, and the leash as the second line. |
| **bounce** | Every tool error is a cell. BASH faceplants on the hit and gets back up on the beat as 93% flip from red to paper. |
| **mainevent** | "Aug 21. One session. ≈ 4 h 40 min. 118 tool calls." / "What were you building? We don't know. We didn't look." A closed door with a redaction bar, a sliver of light on the beat, the crew listening. |
| **nightshift** | "≈ 175 hours of agent work ran 30+ min after your last prompt." / "Somebody pulled the night shift and it wasn't you." The cursor sleeps (Zs on the beat) while the crew works under the lamp. |
| **identity** | The archetype cycles on 8ths, slows, holds two beats on the runner-up (Nomad, near-miss), then lands on Nocturnal Conductor. Tagline + evidence. The lead in its chronotype colourway with a bow tie; FORK also has its baton. Rookie gets the beginner's mark. |
| **share** | A 9:16 card using the default share policy from `src/report/share.ts`: non-sensitive default stats only; no dates, times or costs. "Hours with agents" uses the film's ≈ 994, not the receipt's ≈ 990. **Save image** builds a 1080×1920 PNG locally (shapes as an SVG blob drawn to a canvas, type with `fillText` in the real fonts, then `toBlob`, then a download). Replay. |

### Other changes
- **Copy:** from the v2 copy bank and VOICE.md where it fits. All lines pass the product copy lint and the house rules.
- **Pacing:** holds are now 2.0 s + 45 ms per character after the last element, capped at 7 s (reduced motion × 1.5, capped at 10 s). The quiz still waits.
- **Quiz hint:** "Tap a sign" appears 1.5 s after the signs land, or "Press 1–3" after keyboard input. It bobs on the beat and goes away on the first guess.
- **Phone reveal:** GREP is fully in frame.
- **talk** now leads into identity, and share is the last slide.

## Each fixture's story (all honest; absent data is dropped, never shown as 0)
| Fixture | Slides |
| --- | --- |
| **night-owl** (17) | compact · ourturn · summary · harnesses · quiz · reveal · soclose · crew · orchestra · pilot · bounce · mainevent · nightshift · night · talk · identity · share |
| **polyglot** (13) | ourturn · summary · harnesses (4, "of prompts") · quiz · reveal · crew (CURL 12%) · pilot · bounce · mainevent · nightshift · talk ("We need to talk.") · identity (Twilight Nomad) · share |
| **specialist** (14) | compact (9) · ourturn · summary · harnesses ("Loyal.") · quiz · reveal · crew (GREP 81%, empty CURL) · pilot · bounce · mainevent · nightshift · talk · identity (Daylight Archaeologist, near-miss Deep Diver) · share |
| **partial** (11) | ourturn · summary · harnesses (2, "of sessions") · quiz · reveal · pilot (requests) · mainevent · nightshift · talk · identity (Daylight Sprinter) · share |
| **starter** (11) | ourturn · summary · harnesses ("Loyal.") · quiz (1 h / 2 h / 5 h+) · reveal (≈ 4) · crew · pilot · mainevent · talk · identity (Rookie Card, "It's too early to typecast you.") · share |

Why slides drop out:

| Fixture | Dropped | Reason |
| --- | --- | --- |
| polyglot | compact | 0 compactions |
| polyglot | soclose | not near a round thousand |
| polyglot | orchestra | peak concurrency 1 |
| polyglot | night | the longest night is a day fallback |
| specialist | orchestra | no spawns |
| specialist | night | day fallback |
| partial | crew, bounce | no tool names or errors captured |
| starter | bounce | too few errors |
| starter | orchestra | no spawns |
| starter | nightshift | 0 h |
| starter | night | day fallback |

## Verification
| Check | 1440×900 | 390×844 | Target |
| --- | --- | --- | --- |
| Text-box overlaps, every frame of every slide (15 fps; entrances, holds, all 5 quiz states, the hint) | **0** on all 5 fixtures (1,716–2,649 frames per run) | **0** on all 5 fixtures | 0 ✓ |
| Text outside the frame | **0** | **0** | 0 ✓ |
| Same, reduced motion (night-owl) | 0 / 0 (3,246 frames) | 0 / 0 | ✓ |
| Smallest text (median size on screen) | **22.5 px** (crew names, harness labels) | **14.4 px** (harness stats line, share-card mark) | ≥ 22 / ≥ 14 ✓ |
| Max flashes in any 1 s (the proof's `flash.mjs`, 60 fps, the whole 17-slide auto timeline) | **1** (red 1) | **1** (red 0) | ≤ 3 ✓ |
| … reduced motion | **1** (red 0) | | ≤ 3 ✓ |
| Keyboard + pointer (`tools/keys.mjs`: live page, real AudioContext, real manifest; 26 checks) | **26/26** on all 5 fixtures | **26/26** on all 5 fixtures | ✓ |
| … reduced motion (night-owl) | 26/26 | | ✓ |
| CSP (production build served with the CLI's exact header; played through all 17 slides with keys, taps, a quiz guess and **Save image**) | **0 violations, 0 page errors, 0 external requests, 0 failed assets**; the PNG download fires (`coauthored-2026.png`) | | ✓ |
| Copy lint (product lint + house rules) on every rendered line, all fixtures | **270 lines, 0 problems** | | ✓ |
| Music: player vs the music agent's reference walkthrough (`tools/musiccompare.mjs`, same tap times) | 17 slide zeros and 15 cues (fills, accents, verdict): **0 ms** difference each. Waveform correlation **1.000**; null residual **−26.7 dB** after aligning the 6 ms lookahead. Short-term loudness curves identical (**−16.4 to −10.9 LUFS-S**), max deviation **0.2 LU** | | |
| Capture loudness (LUFS-S, 3 s windows) | **5.5 LU** span (−16.4 to −10.9); largest unaccented slide-change jump **2.1 LU** (crew); true peak −1.3 dBTP | **5.4 LU**; **2.2 LU**; −1.4 dBTP | ≤ 6 LU, ≤ 4 LU ✓ |
| Picture vs the scheduled audio on every accent and section downbeat, measured on the muxed capture | **17/17 within one frame**, median 0 ms (the reveal impact is 1 frame) | **16/16**, all 0 ms | |
| Slide draw cost p95 (JS frame build + retained-stage diff) | 0.6–4.2 ms | 0.4–3.8 ms (DPR 3) | |
| Bundle (production build) | JS 123.8 kB raw / 48.7 kB gzip; WOFF2 fonts as v1 | | |

**Notes on the measurements:**
- **The two console 404s in the CSP run** are the browser's automatic `/favicon.ico` request; the served-asset list has no failures.
- **The music comparison** removes the compressor's 6 ms lookahead before nulling. With the safety stage bypassed, the player's render nulls to −27.1 dB and peaks at exactly the reference's −1.16 dBFS. With it on, the sample peak is −1.36 dBFS and the loudness curve doesn't move (no pumping on the chorus).
- **Accent sync method.** A first pass reported picture − audio-onset offsets of up to ±100 ms on some accents. That was the audio onset detector: over a loud groove, the steepest 5 ms rise near an accent is often the groove's own snare, and the "offset" equals exactly that misreading. Measured against the schedule instead (which the reference null test shows is sample-accurate), every picture hit lands on its frame. `measure/sync-*.json` keeps both readings.

## Deliverables (this folder)
- **Walkthroughs** (night-owl, simulated taps at a reading pace, the real adaptive score rendered offline from the controller's own schedule and muxed):
  - `walkthrough-1440x900.mp4`
  - `walkthrough-390x844.mp4` (DPR 2)
- **`polyglot-harnesses-390x844.mp4`:** the four-harness slide on the phone.
- **Keyframes and contact sheets** for all five fixtures at both sizes: `keyframes-<fixture>-<size>/` and `contact-<fixture>-<size>.png`. Each includes the quiz's three verdicts.
- **`measure/`:**
  - legibility (overlap, clipping, min size) for every fixture × size, plus reduced motion;
  - keyboard and pointer tests for every fixture × size, plus reduced motion;
  - flash (desktop, portrait, reduced);
  - production-build CSP run;
  - copy lint;
  - the music comparison against the music agent's reference mix;
  - capture sync and loudness curves;
  - the exported share-card PNGs (`share-card-<fixture>-<size>.png`, written by the player's own Save image).
- **`work/`:** in-progress sheets.

## Known weaknesses (honest)
- **The count-in.** A section change waits for the next bar line (up to 1.33 s). That wait is the brief's rule and the music agent's simulator. The new slide shows its ground and four beat squares filling toward the downbeat, and the progress bar responds at once. It reads as a drum-fill breath, but a fast tapper waits longer than in v1. Within a section the wait is ≤ 1 beat.
- **≈ 175, not ≈ 170.** nightshift shows "≈ 175 hours": the fixture's 174.8 h rounded to the nearest 5. The brief's table and the report's own copy say "≈ 170" (rounded down to 10s). Mine is closer to the data, but it disagrees with the report string, so pick one rule before production.
- **Partial's harness shares are session shares.** The report's prompt shares only cover Claude Code (Cursor has sessions but no prompt shares), so that slide shows each harness's share of sessions and labels it "of sessions". It's honest, but it's a different measure from the other fixtures'.
- **The 7 s hold cap.** Four-harness polyglot, the crew podium and the share card sit at the cap. Readers who want longer can pause (P / hold) or go back; there's no "read more" state.
- **The identity cycle** flashes archetype names on 8ths: a slot machine, deliberately faster than reading. Screen readers get only the result.
- **The quiz hint** picks its wording from the last input device, so a keyboard user who switches to the mouse still sees "Press 1–3".
- **The share PNG** uses canvas `fontStretch` and `letterSpacing`, which work in Chromium. Safari ignores `fontStretch`, so the expanded Archivo would draw narrower there. Tested in Chromium only.
- **The safety-stage calibration** (makeup and lookahead) is measured per browser at load, but only verified in Chromium. Safari's compressor differs.
- **The stand-in** (`?standin`) has no fills, one stem per section and no layer moves. It's only a fallback.
- **Inherited from v1:**
  - the night's dark crew still reads weakly in stills;
  - the night's hour flips are mine (every other beat from bar 3), set on the night section's quiet per-beat ticks.
- **Not done:**
  - no real phone, Safari or Firefox, screen reader or PEAT pass;
  - the copy-lint run covers my rendered lines, not the copy bank file itself;
  - the polyglot clip is the phone size only.
