# Stories v2: brief (orchestrator synthesis)

## Owner feedback on v1 (2026-12-04)
> "this is a great WIP!!! i noticed it doesn't show all harnesses' stats, also the audio feels off, it lacks other fun stats"

Clarified with the owner:
- **Audio:** it is choppy between slides (every tap restarts the song with a new hit); the volume jumps between slides; the short loops get repetitive. The owner did not flag sync or mood, so keep the identity of Shortcut Parade.
- **Harnesses:** add a per-harness breakdown slide comparing every harness used.

v1 (`prototypes/round2-stories/`) stays the base. Its interaction model, art, characters and pacing rules from `BRIEF.md` all carry over, with one change below.

## 1. Slides for v2 (night-owl order; every slide is gated by data eligibility)
New slides are marked **NEW**. Use copy from `production/narrative/v2/copybank-v2.json` and `best-lines.md` where it fits, in the voice of `VOICE.md`. Lint every new line with `production/narrative/v2/lint.mjs` and the rules in `src/report/copy-lint.ts`. Estimates carry ≈. Write nothing the data doesn't support.

| # | id | Content (night-owl values; always read from the fixture) | Cast and staging idea |
|---|----|------|------|
| 1 | compact | as v1 | |
| 2 | ourturn | as v1 | |
| 3 | summary | as v1 | |
| 4 | **harnesses** NEW | **Your harnesses.** Every harness in `capturedWindow.perHarness` and `evolution.harnessPolyglot.shares`: prompt share, sessions and active days for each (Claude Code 75% · 613 sessions · 282 days; Codex CLI 25% · 207 sessions · 179 days). Then "You switched harnesses mid-day on 136 days." (`switchDays`). With 1 harness: "Loyal. 100% Claude Code." With 4 (polyglot fixture): all four, readable on the phone. | Harnesses are shown as typographic "stages" or team banners the crew moves between. **Names in type only: no vendor logos, brand colours or marks.** |
| 5 | quiz | as v1 | |
| 6 | reveal | as v1 | |
| 7 | soclose | as v1 | |
| 8 | **crew** NEW | **Who did the work.** `craft.toolMix` as the cast: BASH executed 30%, PATCH modified 27%, GREP investigated 27%, TODO planned 13%, FORK delegated 4%. A family with 0 calls is shown as an empty spot only when its capability is present (CURL: research 0). | Characters as a podium or bar chart, sized by share. The leader gets a crown beat. |
| 9 | **orchestra** NEW | **1,397 subagents. 9 at once.** (`delegation.orchestra`, peak 2026-01-04) | FORK conducts a row of 9 mini-agents (pass-4 character API). |
| 10 | **pilot** NEW | **Agents took 92% of the turns. You took 8%.** (`craft.pilotSplit`), with the leash as the second line: "Median: 9 tool calls before you stepped back in." (`craft.leashLength`) | The cursor ▮ (the user) versus the crew. |
| 11 | **bounce** NEW | **1,521 tool errors. 93% shaken off within 3 steps.** Toughest tool: execute (12% error rate). (`craft.bounceBack`) | BASH faceplants and gets back up on the beat. |
| 12 | **mainevent** NEW | **Aug 21. ≈ 280 minutes. One session.** "What happened? We genuinely don't know. We didn't look." (`mainEvent`; the privacy joke is the point) | A closed door / redacted bar; the crew peeks. |
| 13 | **nightshift** NEW | **≈ 170 hours of agent work ran 30+ min after your last prompt.** "Somebody pulled the night shift and it wasn't you." (`delegation.unattended`) | The crew working while the cursor sleeps. Leads into the night. |
| 14 | night | as v1 | |
| 15 | talk | as v1, but no longer the end: it leads into the identity reveal | |
| 16 | **identity** NEW | **The reveal:** the archetype cycles, nearly lands on the runner-up (Nomad, near-miss), then converges on **Nocturnal Conductor** (9 letters, 9 agents). Tagline "Less typing, more orchestrating." On-screen evidence: 1,397 subagents · ≈ 2.9× parallelism. | FORK with baton and bow tie (the collectible: archetype pose + chronotype colourway). |
| 17 | **share** NEW | **The share card** (9:16): archetype + 4–5 top stats + "coauthored · npx coauthored", and a "Save image" button that exports a PNG locally (canvas → blob → download; no network). Exclude dates and times by default, per the share policy in `src/report/share.ts`. Must stay consistent with the film's ≈ 994. Replay button. | |

**Fixtures:**
- All five must produce honest stories: night-owl, polyglot (4 harnesses), specialist (1 harness), partial, starter.
- Test every one. Report each fixture's slide list and confirm 0 overlaps on all slides at both sizes.

**Pacing change (v1 holds were too long; compact 10 s, night 13.8 s):**
- Auto-advance hold = 2.0 s + 45 ms per character after the last element lands, capped at 7 s (reduced motion × 1.5, capped at 10 s).
- The quiz still waits for a tap.

**Quiz affordance:** add a visible "Tap a sign" hint (keyboard: "Press 1–3") that appears ~1.5 s after the question if there's no input.

**Phone:** fix GREP being half off the frame on the reveal.

## 2. Adaptive music v2 (replaces the per-slide clips)
**The song never restarts between slides.** One continuous Shortcut Parade transport at 180 BPM runs from Play to the share card. A slide change changes the arrangement on the beat; it is not a new file starting with a hit.

**Sections:** five sections, each rendered as four synchronized stems (drums, bass, harmony, lead) of **16 bars** (21.33 s). Each section has internal variation (A / A′ halves, a fill every 4 bars), so nothing repeats exactly within 21 s. All loops are seamless, with tails pre-rolled as in v1.

| section | used by | character |
|---|---|---|
| intro | compact, ourturn, summary | the opening groove building up |
| groove | harnesses, crew, orchestra, pilot, bounce | a driving mid-energy groove (data slides) |
| tension | quiz, soclose, mainevent | thinned and filtered, ticking pulse; **quiet by arrangement, not by volume** |
| chorus | reveal, identity, share | the full hook (A / F♯m / D / Bm) |
| night | nightshift, night, talk | F♯m / D / Bm night bed with the clock feel |

**Manifest:** `production/round2/music/adaptive/adaptive.json`
```json
{"bpm":180,"sampleRate":48000,"barSamples":64000,
 "sections":{"<id>":{"bars":16,"stems":{"drums":"<id>-drums.ogg","bass":"…","harmony":"…","lead":"…"},
                     "loopStartSample":N,"loopEndSample":N+16*64000}},
 "slides":{"<slideId>":{"section":"<id>","layers":{"drums":1,"bass":1,"harmony":1,"lead":0.6},"accent":"<oneshot>|null"}},
 "fills":{"<toSection>":"fills/<toSection>.ogg"},
 "oneshots":{"<name>":{"file":"oneshots/<name>.ogg","hitSample":0}}}
```

**Player rules:**
- **Layer changes** within a section ramp over one beat, starting on the next beat.
- **Section changes** land on the next bar line. If that is ≥ 1 beat away, the fill one-shot for the new section plays so that it ends on the bar line. The new section enters at the same bar position (bar-synced), or at bar 1 of the section for chorus entries.
- **Accents** (a hit) only on slides that earn one: ourturn, summary stomps, quiz verdicts, reveal, soclose, night 03:58, talk stinger, identity. Every other slide changes only the arrangement.
- **Timing:** the picture's entrance starts on the next beat (≤ 333 ms). For a section change, the slide's key hit lands on the downbeat where the new section enters.
- **Pause and replay:** pause suspends the transport, and resume continues in place. Replay restarts the song.

**Loudness:**
- A typical walkthrough stays within a **6 LU range** of short-term loudness: chorus ≈ −11 to −12 LUFS-S, the quietest slide state ≥ −18 LUFS-S.
- Level differences come from arrangement and filtering, never from a 12 dB drop.
- Verify by simulating a walkthrough mix offline from the manifest and checking that the short-term loudness curve has no jumps > 4 LU at slide changes, except the designed accents.

**Provenance:** keep the CC0 hash chain; true peak ≤ −1 dBTP on every file.

## 3. Deliverables
- `prototypes/round2-stories/` updated in place (v1 tagged/frozen at `prototypes/round2-stories/v1/` first).
- `production/round2/stories/v2/`:
  - walkthrough captures at both sizes for night-owl, plus a short polyglot harness-slide capture;
  - keyframes and contact sheets;
  - NOTES.md with the verification table (overlaps, minsize, flashes, CSP, keyboard, fixtures, music sync and loudness curve).
