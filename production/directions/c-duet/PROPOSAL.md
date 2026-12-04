# Direction C — "co:authored" (Duet)

*A year written in two hands. The record kept when each of you spoke, never the words.*

Prototype: `prototypes/c-duet/index.html?profile=night-owl|starter|specialist|polyglot|partial`
Captures: `production/directions/c-duet/captures/`

## 1. Concept and atmosphere

The product is called **coauthored**, so this direction makes it literal. The film is a **duet score with the lyrics removed**. Privacy means we never know what either author said. We only know when each one spoke, for how long, and who handed off to whom. In theatre terms we have no dialogue, only the stage directions. So the narrator speaks entirely in stage directions: *(You prompt. Then, typically, nine tool calls before you step back in.)* The privacy constraint becomes the form, and it turns the product's core promise ("we didn't look") into its voice.

There are two characters and no mascots. The **human** is one vermilion stroke: rare, heavy, warm, on the upper staff. **The agents** are fine verdigris ticks: many, even, light, on the lower staff. Character comes only from timing and relative motion, which is the Heider–Simmel principle (§3). The two voices begin as the two dots of a colon (**co:authored**). They part to draw the two staves, play the year, divide into many parts, and return to the colon for the cast list, the share plate and the final exit.

The atmosphere is a small theatre before and after a performance: house lights, a score on a stand, a programme. It should feel quiet, precise and warm. It is not cyberpunk, and it is not a chat UI.

## 2. The grammar of two authors

| Element | Human ("you") | Agents ("the agents") |
|---|---|---|
| Mark | vertical stroke, 3.6 × 34 px | hairline tick, 1.5 × 15 px |
| Register | upper staff | lower staff; splits into *divisi* parts |
| Ink | vermilion (`#ff5a2a` dark / `#d23a12` paper) | verdigris graphite (`#9fc2c6` / `#2e4b52`) |
| Type | Newsreader italic: proportional, a "hand" | IBM Plex Mono: equal set-width, a metronome |
| Sound | one low felt note (D3), 1.6 s decay | short glass ticks on a pentatonic set, 90 ms |
| Motion | attack with overshoot (a downbeat) | even cascade (a pulse) |

**The colon is the brand.** It has two dots: the top one vermilion, the bottom one agent ink. It appears in the title (`co:authored`), in every ratio (`8:92`, `1:9`), on the share plate and in the final frame. It can be recognised without a logo.

**Hand-off threads.** A hairline Bézier curve runs from each human stroke down to the first answer, and from the last answer back up to the next stroke. This is the point of contact (contact improvisation), not an arrow.

## 3. References: what I took and what I rejected

| Reference | Claim | Status | What it gives us |
|---|---|---|---|
| Steve Reich, *Piano Phase* (1967) — [Wikipedia](https://en.wikipedia.org/wiki/Piano_Phase), [Puget Sound theory text](https://musictheory.pugetsound.edu/mt21c/PhaseShifting.html) | Two pianists repeat one 12-note figure; one speeds up slightly, so the parts drift and realign | Verified | **Divisi/Phase** move: parallel subagents start together on the human downbeat, then drift at their own tempi until the next downbeat realigns them. Parallelism becomes something you hear and see. |
| Reich, *Clapping Music* (1972) — [Wikipedia](https://en.wikipedia.org/wiki/Clapping_Music) | Two performers, clapping only; one shifts by an eighth note through a 12-note pattern | Verified | Rhythm without pitch is enough material for a whole piece. Metadata-only is a strength, not a lack. The user's identity can be a **rhythmic cell** (`1:9`). |
| Call and response (work songs, gospel) — [Carnegie Hall timeline](https://timeline.carnegiehall.org/genres/work-songs-field-street-calls-satirical-protest-songs), [Wikipedia](https://en.wikipedia.org/wiki/Call_and_response) | The leader improvises; the group's answer holds steady; call and answer can overlap | Verified | The asymmetry of our voices: a free human leader and a steady agent response. Unattended runs are the response continuing past the call. |
| Bach, Two-Part Inventions — [unimelb encoding notes](https://unimelbmdap.github.io/encoding-music-mcp/resources/bach), [Wikipedia: Counterpoint](https://en.wikipedia.org/wiki/Counterpoint) | Two independent voices of equal weight that exchange material | Verified (secondary sources) | Two staves of equal dignity: neither voice is "the UI" for the other. |
| Strindberg, *The Stronger* (1889) — [Wikipedia](https://en.wikipedia.org/wiki/The_Stronger) | A two-hander in which one character never speaks and acts only through gesture | Verified | A whole drama built from what is not said. Our script is stage directions only. |
| Heider & Simmel (1944) — [paper PDF](https://www.cs.uky.edu/~sgware/reading/papers/heider1944experimental.pdf), [OpenLearn](https://www.open.edu/openlearn/society-politics-law/social-psychology-sense-making-crises/content-section-5.2) | Viewers attribute personalities to moving triangles; the shapes' movement relative to each other drives the reading | Verified | How to personify the machine without cringe: no face, only relative timing. The agents' dot lingers a beat longer at the exit, and people will read that. |
| *Pillow Talk* split-screen calls — [Hollywood Reporter review](https://www.hollywoodreporter.com/review/pillow-talk-review-movie-1959-1234701), [AFI](https://catalog.afi.com/Film/52988-PILLOW-TALK) | Split screen shows two people apart and connected at once | Verified | The two staves are a split screen. I rejected literal panels as too chat-like. |
| Figgis, *Timecode* (2000) — [Wikipedia](https://en.wikipedia.org/wiki/Timecode_(2000_film)) | Four simultaneous takes in quadrants; the viewer does the editing | Verified | Simultaneous parts. The lesson I took from it: parallel streams need a conductor, so the human downbeat cues the parts. |
| Chris Ware, *Building Stories* — [Smithsonian](https://www.smithsonianmag.com/arts-culture/designing-lives-and-building-stories-chris-wares-comic-book-epic-81172688/), [TCJ](https://www.tcj.com/the-diagram-of-a-life/) | Panels as units of time; diagrammatic "symbolic typography" | Verified | **The Fold**: the phrase folds into a 10×10 page where each cell is one turn. Diagram as narrative. |
| Wattenberg, *The Shape of Song* — [bewitched.com](https://www.bewitched.com/song.html) | Arcs connect repeated passages | Verified | The hand-off threads. I rejected full arc diagrams: at this density they turn into a cliché hairball. |
| *Her* (2013), K.K. Barrett — [MPA interview](https://www.motionpictures.org/2013/12/production-designer-k-k-barrett-on-creating-hers-beautiful-future/), [Marketplace](https://www.marketplace.org/2023/07/17/de-teching-the-future) | Blue removed from the palette; tech kept invisible; Samantha never visualised | Palette verified; "never visualised" partly verified | The machine has no body and no tech-blue. The agent ink is verdigris, not UI blue. |
| Spotify Wrapped stories (2019 →) — [Wikipedia](https://en.wikipedia.org/wiki/Spotify_Wrapped), [Spotify newsroom](https://newsroom.spotify.com/tag/design/) | The 2019 move to a stories format; 9:16 built for social | Verified. "User as main character" is commentary only, so Assumed | Here the user is a **co-protagonist**. The cast list names you first, then them. |
| Tango lead/follow as invitation — [Tango-L](https://mailman.mit.edu/pipermail/tango-l/2008-October/009191.html) | The lead is an invitation; the follow is active interpretation | Community sources only, so Assumed | The human stroke is an invitation, not a command, and the agents' answer has its own timing. |
| Apple films that personify the machine | I found no source for a specific film | **Assumed / unverified** | I relied on Heider–Simmel instead of an unverified Apple precedent. |

## 4. Typography

- **Newsreader** (Production Type, OFL 1.1). It has a real optical-size axis (6–72) and an excellent italic. Stage directions are set in italic at about 40 px. Display numerals and the archetype name use `opsz 72` at light weights (300–330), where the high contrast feels like engraving. A proportional book face stands for the human hand: variable widths, rubato.
- **IBM Plex Mono** (IBM, OFL 1.1). It handles cues (`YOU`, `THE AGENTS`, `DRAMATIS PERSONAE`), captions, data and model names. Every glyph has the same advance, so it reads as metronomic, an even pulse. Uppercase and +0.06–0.16em tracking are used only at small sizes.
- **Numeric compositions** are always ratios that use the two-ink colon: `8:92`, `27:73`, `1:9`. The human number takes vermilion and the agent number takes agent ink. Counts use lining tabular figures. Estimates keep their `≈` sign at display size (`≈ 24 h`).
- Layout follows a playscript: left-aligned, wide gutters, a cue above each block. Nothing is centred except the colon itself.

## 5. Colour

**Colour goes to the scarce voice.** Two inks and a ground, with no gradients or glows. The human is about 8% of the turns but holds the only saturated hue: a vermilion like an editor's red pencil or a conductor's downbeat. The agents fill the area, so their ink is low-chroma and stays calm at high density. The **house lights** set the ground. If the human prompt clock peaks between 20:00 and 05:59, the stage is dark (`#0f0e0d`). Otherwise the ground is paper (`#f0ebe1`). Night-owl therefore plays in the dark, and starter and specialist play under work light. This is data, not taste. Contrast on paper for vermilion text is about 4.3:1 (Assumed, not measured), so vermilion is used only for marks and large type.

## 6. Motion vocabulary

| Move | What happens | Timing / easing |
|---|---|---|
| **Call** | The human stroke attacks with overshoot | 220 ms, back(1.9); opacity in 70 ms |
| **Answer** | Agent ticks land at equal intervals | 65 ms apart (110 ms in "first words"); 220 ms each |
| **Hand-off** | A hairline thread from call to answer | Drawn when both ends exist |
| **Hand** (text) | The stage direction wipes in like a pen stroke | clip-path, 760 ms `cubic-bezier(.2,.7,.15,1)` |
| **Cascade** (text) | Mono glyphs appear one per beat | 16 ms per glyph, stepped |
| **Part** | The colon's dots separate and draw the staves | 1.5 s in-out cubic, then staves over 1.7 s |
| **Fold** | The phrase zooms out, then folds into a 10×10 page | zoom 2.0 s; per-mark stagger 14 ms, 1.1 s |
| **Carry-on** | Ticks march on while the human staff rests, shown as a dotted silence line | 45 ms stagger, 750 ms each |
| **Divisi / Phase** | The agent staff splits into N parts; each pulses at +5.5% tempo per part; the human downbeat realigns them | split 1.5 s, 70 ms per part; downbeat every 3.4 s; Gaussian front σ = 46 px |
| **Return** | Every mark flies home to its dot; each dot grows with √(fraction arrived) | 1.0 s, index-seeded delay 0.1–0.7 s |
| **Curtain call** | The two dots fly into the share plate's colon | 1.3 s; the plate fades in over 700 ms |
| **Exeunt** | The human dot leaves first; the agents' dot lingers, then leaves | 1.0 s, then +1.4 s and 1.6 s |

When playback is skipped, a 350 ms canvas crossfade covers the jump. Natural transitions are continuous: the same 100 marks persist from the call scene to the cast list.

## 7. Sonic identity

All sound is synthesised in Web Audio. There are no files, no licensing and no CSP problems. Sound is off until the user asks for it.
- **The hand**: a sine at D3 plus a quiet triangle an octave up, through a closing low-pass, with 1.6 s decay. The pitch moves up a whole tone on every third phrase, so the call has melody.
- **The agents**: short sine "glass" ticks on D-pentatonic (1.17–2.35 kHz). They always resolve consonantly over the hand.
- **Divisi**: each part has its own pitch and tempo, so phasing is audible. The downbeat is the hand an octave lower.
- **Planned, not built**: sidechain ducking so the call is always heard over the answer. Compaction as a low-pass "breath": the room muffles for 400 ms, then reopens. Interrupts as a choke: the hand cuts an agent tick mid-decay.

## 8. Data to form

| Data | Form | Why |
|---|---|---|
| `craft.pilotSplit` | H vermilion strokes per 100 turns (Fold page, `8:92`) | The literal share of turns, shown as a countable page |
| `craft.leashLength` median / p90 / max | Gaps between strokes, drawn from a log-normal fitted to median and p90, clamped to max. The first measure equals the median exactly. | The phrase sounds like your leash. It is captioned *"phrase drawn from your leash distribution · not a literal session"* |
| `winks.first-words` | "(January 2, 00:17. You write first.)" | The first stroke of the year |
| `totals.humanPrompts / agentRequests / toolCalls` | Staff labels | Observed counts |
| `delegation.unattended` | Carry-on: dotted human silence, bracket, `182 minutes` | "Nobody is typing" claims absence of input, not a mental state |
| `delegation.orchestra.maxConcurrent / totalSpawns` | Number of divisi parts; `1,397` | Polyphony equals concurrency |
| `delegation.parallelism.factor` | Phase drift, labelled `≈ 2.9× (estimated)` | The estimate keeps its marker |
| `archetype`, `rhythm.solarNoon.peakTimeFormatted`, model families, harnesses | Cast list (*dramatis personae*) | The identity reveal is casting, not a horoscope |
| `rhythm.solarNoon` peak hour | House lights (dark / paper) | Atmosphere comes from data |
| `format: preliminary` | "a rehearsal" | Sparse data is framed honestly |
| `helicorder.days` (planned) | "The room": the year page in **neutral** ink | It is not split by author, so it must not be drawn as either voice |
| `mainEvent.ekgBuckets / cvrTranscript` (planned) | "The long duet": per-minute agent density at true offsets; compactions as folds; CREW lines labelled *excerpt* | The transcript is sampled, so we cannot claim the human spoke only once |

Rejected: inferring agent hourly clocks (not in the data), and "while you slept" (a mental-state claim).

## 9. Narrative voice

The narrator is a stage manager who reads the directions aloud. It is dry, exact, a little tender, with no exclamation marks and never "you crushed it". The lines below use real fixture values:

1. *(January 2, 00:17. You write first.)* (night-owl, `first-words`)
2. *(You prompt. Then, typically, nine tool calls before you step back in.)* (night-owl, leash median 9)
3. *(Of every hundred turns, eight were yours.)* (night-owl, pilot split 8%) / *…sixteen were yours.* (specialist)
4. *(Nobody is typing. The agents keep going.)* `182 minutes` (night-owl) / `143 minutes` (specialist)
5. *(Divisi. The agents split into parts.)* `1,397 · never more than 9 at once` (night-owl)
6. *(One voice answers at a time. A short leash: two tool calls, then you again.)* (starter)
7. *(Nineteen times, you cut in.)* (night-owl, 19 interrupts, planned Cut-in scene)
8. *(The context folds three times. The duet keeps going.)* (night-owl main event, 3 compactions)
9. *(The record starts mid-scene. Twenty-eight active days survived the cleanup.)* (partial)
10. `YOU — the Nocturnal Conductor. Less typing, more orchestrating.` / `YOU — Rookie Card. Provisional: casting completes after 11 sessions over 6 days.`
11. *(Exeunt.)* `nothing left this machine · 0 bytes sent`

## 10. Full arc

1. **Discovery — "Casting call."** The harnesses found are listed as possible players, each with its file count and window. The never-read manifest is titled *Not in the script*: prompts, code, file contents.
2. **Consent — the first stroke.** Ticking a source draws a vermilion stroke. Nothing starts until the human writes first.
3. **Scanning wait — "Tuning."** The agent staff fills with ticks driven by real `eventsProcessed`, the human staff holds a single sustained note, and mono counters show files x/y. Cancel is always visible.
4. **Opening.** `co authored` is set with a gap. The dots drop in (note, tick) to make `co:authored`, then part into staves. *(Built.)*
5. **Story.** First words, then Call and response, then the Fold. *(Built.)* Next, "Two clocks": the human 24 h histogram on the upper staff and "the room" year page in neutral ink. Then Carry-on *(built)*, Cut-in, and Divisi *(built)*.
6. **Climax — "The long duet."** The main event is time-lapsed over 14 s at true minute offsets. Compactions fold the agent line. It ends on the punchline: *(What happened? We genuinely don't know. We didn't look.)*
7. **Identity — Dramatis personae.** Every mark returns to its dot, and the colon stretches into a cast list. *(Built.)*
8. **Share — Curtain call.** The dots fly into the plate's colon. *(Built.)*
9. **Closure — Exeunt.** The title returns. The human dot leaves first, the agents' dot lingers, and `co authored` is left with an open gap until next year. *(Built.)* "Programme notes" holds the methods and receipt.

## 11. Share artifact — "the plate" (4:5, 1080×1350)

The plate shows a large `1:9`: one prompt, then N steps (median leash), with the colon in two inks. Under it: *"One prompt, then nine tool calls."* and `MEDIAN LEASH · LONGEST 64`. The cast line: *the Nocturnal Conductor* and the tagline. The 100-turn page is the personal signature: deterministic, and different for every user. A stats row lists only default-selected, non-sensitive stats. There are **no dates, costs, paths or project names**. Rendered PNGs: `captures/share-{night-owl,starter,specialist,partial}-4x5.png`. A 9:16 variant (ratio above, page below) is planned but not built.

## 12. Sparse data, accessibility, mobile, risks

- **Sparse data.** Each scene is gated on eligibility. Starter gets a paper house, "a rehearsal", `27:73`, a *Unison* scene instead of Carry-on and Divisi, and provisional casting. Partial falls back to `requests` as the unit (`1:2 · one prompt, then two requests`). Scenes whose capabilities are absent are skipped, never shown as zero.
- **Reduced motion.** Every scene renders its settled composition: the printed score instead of the performance. Text appears without wipes and fades last 120 ms. The opening still is `co:authored` with its colon in place. Captures are in `captures/reduced-motion/`.
- **390 px.** One column. The grid sits under the text, and captions wrap by word. Captures are in `captures/mobile-390/`.
- **Risks.**
  1. Two metaphor systems (theatre and music) could feel like a stack. They share the idea of performance notation, but the final film should pick one as dominant (I'd keep the theatre for the words and the score for the picture).
  2. The phrase in the call scene is synthesised, even though it is captioned. Users may still read it as a real session.
  3. Divisi ghost ticks are texture, not counts.
  4. Vermilion small-text contrast on paper.
  5. The middle of the film, from Call through Carry-on, uses one visual register: two staves. It risks monotony without the planned "Two clocks", "Cut-in" and "Long duet" scenes for contrast.
