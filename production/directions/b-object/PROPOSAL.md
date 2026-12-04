# Direction B · The Loom

**The year as a made object.** Your year of agent metadata is woven on a Jacquard loom while you watch. Every scene adds a real layer to one cloth. The share artifact is the finished cloth: cut, knotted, labelled, laid flat on paper.

Prototype: `prototypes/b-object/index.html` · Captures: `captures/` (video, desktop and 390 px frames, five artifacts side by side, determinism log).

---

## 1. Concept and atmosphere

In 1843 Ada Lovelace wrote that the Analytical Engine "weaves algebraical patterns just as the Jacquard-loom weaves flowers and leaves". The punched card that drove the loom is where programming starts. Coauthored is about the newest programs working on your behalf, so it shows the year on that first machine: **the agents are the shuttles; you are the clock the cloth is woven against.**

Atmosphere: a quiet studio in daylight. Unbleached paper, wood, natural dyes, the dry clack of a beater. Warm, unhurried, exact. It doesn't try to impress with numbers; it hands you something you would hang on a wall. The light stage is part of the idea, and a deliberate break from the current acid-on-black UI.

Against the other lanes: A makes type the protagonist, C makes a two-character drama. Here the **object** is the protagonist; type is quiet captioning, and human and agent are structure (warp and weft), not characters.

## 2. Graphic language and motifs

- **Warp** (vertical): 48 columns, one per half hour, 00:00 left to 24:00 right; 4 ends each.
- **Weft** (horizontal): one pick per day, top to bottom. Active buckets float coloured weft over the warp, at one of four twill densities.
- **Heading**: stripes sized by tool-family share (blanket grammar: stripes and woven "points").
- **Selvedge**: month points on the left edge, a madder run for the longest streak on the right.
- **Hem brocade**: the biggest session as a mirrored motif, one column per minute.
- **Knot and stitch**: a gold knot marks the main event; a red running stitch marks the longest night, wrapping across midnight.
- **Woven label**: a 5×7 bitmap alphabet (a jacquard label is a pixel font by nature): archetype, registration, year.
- **Fringe**: warp ends tied off after cutting. They keep the warp's dye, so a night owl's fringe is dark at both edges.

## 3. Typography

- **Newsreader** (Production Type, OFL; Verified, licence bundled): narration and share title. A screen-reading text serif with optical sizes; at display size it has the calm of a catalogue entry for an object. Italic is reserved for the tagline and the single interpretive line, so italic means "our reading of it".
- **IBM Plex Mono** (OFL, RFN "Plex"; Verified): labels, counters, method notes. Its IBM lineage ties back to punched-card tabulating (Assumed; not re-verified), so it is the machine's voice. Kickers in uppercase at +0.16em; counters in tabular figures.
- **Bitmap label face**, drawn in code: the label's letters are woven, not typeset.
- **Numbers on the card**: value in Newsreader 50 px over a 13 px Plex Mono uppercase label, separated by hairlines. Estimates carry "≈" and "EST.". No giant hero numbers; the cloth is the hero.

## 4. Colour philosophy

Every colour is a material, and every material means one thing. **Paper and ecru** are the ground. **Iron-gall ink** (#262a3b), the writing ink of centuries, dyes the warp by how often *you* prompted in each hour. **Model dyes** go by vendor family so a family keeps its colour year after year: Claude in madders (Opus #9c3527, Sonnet #bd5a42, Haiku #d07e62), GPT in indigo and woad (Codex #2b4677, Sol #5d80b2), Gemini in weld and verdigris (Flash #c39320, Pro #3b7563), unknowns in logwood, cochineal, walnut hull. A **walnut ramp** carries tool families (heading and hem) so structure stays monochrome against dyed weft. **Madder** is reserved for marks (streak, compactions, stitches); **weld gold** for the main-event knot and subagent pips. No gradients, glows or brand colours; the only shadow is cast by the lifted cloth and the card.

## 5. Motion vocabulary

| Move | What moves | Timing / easing |
|---|---|---|
| **Strike** | Warp ends strung top to bottom, staggered left to right | 4.6 s scene; each end 0.45 of span, stagger 0.55; `draw` (cubic in-out) |
| **Dip** | Dye rises up the threads from a meniscus line | ≈3.5 s; `draw` |
| **Pick** | One row per day at the fell line | Linear time (≈30 rows/s for a full year) so the year has an honest tempo; exhales read as fast plain runs |
| **Shuttle** | Shuttles cross the shed; count = peak concurrent subagents (1–9) | Cosine reversal, ≈1.25 passes/s, each offset by phase |
| **Beat** | Heading stripes, marks, label | `beat` = cubic-out, fast in and soft settle |
| **Weft reveal** | Caption headline drawn left to right like a pick | 760 ms clip-path, `cubic-bezier(.22,.7,.2,1)`; sub follows at +260 ms |
| **Lift** | Cloth cut, fringe drops, shadow grows | `settle` (overshoot 1.2) over 0.45 of scene |
| **Sew** | Label slides 30 px and lands; four corner cross-stitches | 120 ms apart |
| **Travel** | Finished cloth moves to its exact place on the share card while the paper and type arrive around it | 0.78 of 4.6 s, `draw`, then a hand-off to the rendered card |

The camera is one continuous frame on one object. It pushes in for heading, hem and label (×1.55–2.1, ×0.7 of that on mobile) and pulls back for the cut. Scenes never fade to blank.

## 6. Sonic identity (proposed; the prototype has a synthesised sketch)

Wood, not synths: one beater clack per woven day, brighter on busier days, so streaks are audible as unbroken runs and exhales as soft plain picks. A low bowed drone thickens with each dye lot; one bell-like chime marks the label and the finished piece. Synthesised or bundled CC0 foley only. Nothing depends on sound.

## 7. Data → art mapping

| Layer | Field(s) | Why it means something | Sparse / extreme handling |
|---|---|---|---|
| Warp columns | 48 half-hour buckets | Time of day is the fixed frame every day is woven against | Fixed for everyone |
| Warp dye | `rhythm.solarNoon.hourlyDistribution`, `eligible` | Your own prompting clock dyes the threads (human, not agent) | Ineligible: dye at 24 % strength and copy says "the dye barely took" |
| Weft rows | `helicorder.days[]` | One pick per day: the cloth is literally the calendar | <60 days becomes a **sampler** (squarish, broad day bands); 60–149 days get 2–3 picks/day; ≥150 days give a **runner** |
| Floats | `helicorder.days[].buckets` | Where work happened, colour covers the ground; idle time shows plain cloth | √-mapped into 4 twill levels so light half hours still read and busy ones go solid |
| Weft colour | `evolution.modelRiver` weekly shares | Each week's picks are dyed in proportion to that week's models; migrations show as a change of dye lot | One family gives one yarn. Missing weeks carry the last known shares |
| Heading stripes | `craft.toolMix` shares | What the agents reached for, shown before the year starts | Empty toolMix (partial) gives a plain heading and the copy says so |
| Selvedge | month starts, `streaks.longestStreakRange` | Calendar points like blanket points; the streak as one red run | Streak ≤1 is omitted |
| Shuttles | `delegation.orchestra.maxConcurrent` | Parallel agents become parallel shuttles in the shed | Clamped 1–9 |
| Hem | `mainEvent.ekgBuckets` (intensity, family, compaction, subagentDelta) | The heaviest session becomes a single motif, mirrored like a kilim border | Ineligible gives a plain hem; 35 buckets (starter) still fill the width |
| Knot / stitch | `helicorder.events` E2, `rhythm.longestNight` | Places the two biggest moments in the year | Absent means not drawn |
| Label | `archetype.title`, `registration`, `isProvisional` | The maker's label: identity as a sewn-on fact | Provisional label adds "SAMPLE" |
| Fringe lengths, tilt, grain | `statsSeedHex` | Hand variation (Molnár's "1 % disorder") that never changes the data | Deterministic |

Art direction on extreme data comes from what is fixed: the frame (48 columns, heading, hem, label zone), the palette and four twill levels. Randomness only picks each pick's dye within known weekly shares and adds yarn jitter. An empty year still yields a well-made plain cloth with heading and label. The night-owl cloth gets borders at both edges, and polyglot gets a single evening stripe whose red and indigo turn gold and green over the summer. Specialist (81 % investigate) gets a near-solid pale heading and a central daylight column. Starter is a sampler with a handful of bright blocks on a pale warp.

## 8. Narrative voice

A weaver's notebook: second person, calm, exact, dry when earned. No exclamation marks. Every line is built from the report. From the fixtures:

1. "The dye took deepest at 23:39." (night-owl)
2. "Up to nine shuttles in the shed at once. That is your peak of parallel agents: 1,397 subagent launches in all." (night-owl)
3. "Woad entered the weft in October: GPT Sol." (night-owl)
4. "Aug 21: your heaviest session, woven into the hem. 280 minutes, 118 tool calls, three compactions in red, four subagents in gold." (night-owl)
5. "The week of Aug 17, the yarn changed: Claude Sonnet to Gemini Flash." (polyglot)
6. "The colour gathers in a single band, early evening." (polyglot, Twilight)
7. "Twelve days on the loom, four with you in them. … This is a sampler: the square a weaver makes before committing to the length." (starter)
8. "The dye barely took. 19 prompts are too few to call a daily rhythm, so the warp stays pale. For now." (starter)
9. "The heading stays plain. These logs do not name their tools … Absence is woven as absence." (partial)
10. "What happened? We genuinely don't know. We didn't look." (all, the product's privacy punchline)
11. "Woven on this machine. Nothing left it." (closure)

## 9. Scene arc (≈85 s at normal speed)

1. **Discovery and consent**: yarn cones per harness, wound by session count; toggle spools, "Weave 2026 →".
2. **Scanning wait**: a chain of punched cards, one per day, holes punched as files are read, live file counter. (Production: holes fill from streamed per-day aggregates or on report-ready; Assumed pipeline change.)
3. **Opening**: forty-eight threads strung, hour scale fades in.
4. **The warp is your clock**: dip-dye rises.
5. **Heading**: tool stripes woven under a push-in.
6. **The year**: pick by pick; months tick down the edge; streak bracket; shuttle count.
7. **Dye lots**: arrival and migration marks, legend.
8. **Hem**: push in as the session motif is woven; punchline.
9. **Climax, off the loom**: last rows beaten in, loom fades, fringe drops, cloth lifts; scale line ("27M tokens, about 35 copies of War and Peace").
10. **Identity**: the label is sewn on in close-up; title set large.
11. **Share**: the cloth travels onto the card. "Ready to hang." S saves.
12. **Closure**: registration, then "Next year's warp is already on the loom."

## 10. Share artifact

1080×1350 on paper. **Runner layout**: cloth on the left with an hour axis; on the right, title, tagline, three default non-sensitive stats, the one italic interpretive line, "How to read it", dye legend, registration. **Sampler layout**: cloth on top, text below. No dates, costs or paths (month labels and dye-lot marks are film-only). The image is byte-identical across renders and reloads for all five profiles (Verified, `captures/artifacts/determinism.txt`). 9:16 and 1:1 would re-lay-out the same cloth (not built).

## 11. Recognisability without a logo

At thumbnail size: a tall 48-column cloth, striped heading, fringe, a sewn bitmap label, paper ground. No two years match because the pattern *is* the year; stable dyes make year-over-year comparison possible.

## 12. Risks, accessibility, performance

- **Legibility**: a cloth is an indirect chart. The hour axis, a reading sentence on the card and captions that name each layer mitigate it; the cloth never carries a number the text doesn't also state.
- **Textile cliché**: "tapestry" is on the copy-lint ban list for good reason. Weaving words describe *mechanics*, never meaning.
- **Aliasing**: one pick per day at ~1.4 px makes horizontal dashes. Honest, but production needs a 2× export and a texture LOD.
- **Cultural reference**: Hudson's Bay stripes carry colonial history; we borrow only stripe-and-point grammar, never the colourway.
- **Reduced motion**: each scene lands on its finished state with a 450 ms in-place dissolve (no camera moves, no shuttles); captions keep their beats.
- **390 px**: the vertical object suits phones better than desktop. Cloth in the top 56 %, caption below, shortened margin labels ("14D", "+ Sol").
- **Performance**: one ImageData pass (~2 M px) at load; frames are a sub-rect drawImage plus ≤204 warp strokes. No WebGL, no workers, CSP-safe.

## Reference table

| Reference | What makes it exceptional | What we took | Status |
|---|---|---|---|
| Lovelace, notes on Menabrea (1843): "weaves algebraical patterns…" ([York U. lecture text](https://www.yorku.ca/lbianchi/sts3700b/lecture13a.html), [Columbia](https://columbia.edu/cu/computinghistory/jacquard.html)) | Links computing to weaving at the source | The founding metaphor; agents as shuttles | Verified quote |
| Jacquard portrait, woven 1839, ~24,000 cards ([The Henry Ford](https://www.thehenryford.org/collections/explore/artifact/219008), [Science Museum](https://collection.sciencemuseumgroup.org.uk/documents/aa110065138/woven-portrait-of-j-m-jacquard)) | An image made purely of binary picks; Babbage hung one to explain his engine | One card per pick is our scanning scene; the cloth as a portrait | Verified (sources differ on the date) |
| Weaving drafts (threading, tie-up, treadling, drawdown) ([U. Arizona](https://www2.cs.arizona.edu/patterns/weaving/webdocs/mo/D/FabricAnalysis.pdf), [Handwoven](https://handwovenmagazine.com/learn-to-read-a-simple-multi-shaft-draft/)) | Fabric = treadling ∘ tie-up⁻¹ ∘ threading: cloth is computed | Twill levels as the intensity encoding; each row is one pick | Verified |
| Anni Albers, pictorial weaving ([Tate guide](https://www.tate.org.uk/whats-on/tate-modern/exhibition/anni-albers/exhibition-guide)) | "Let threads be articulate again"; the grid as the medium | Restraint: no illustration, only structure and dye | Verified (Tate paraphrase) |
| Vera Molnár, *1 % of Disorder* (1976), *Interruptions* (1968–69) ([V&A](https://collections.vam.ac.uk/item/O1193775/interruptions-drawing-molnar-vera), [Toledo](https://infiniteimages.toledomuseum.org/?p=811)) | Tiny, deliberate disorder inside strict order | Seeded yarn jitter and fringe; never on data | Verified |
| Tyler Hobbs, Fidenza ([Art Blocks interview](https://www.artblocks.io/article/in-conversation-with-tyler-hobbs-on-fidenza)) | Hand-curated probabilistic palettes keep generative output art-directed | Fixed dye table per vendor, not random hues | Verified |
| MIT Media Lab identity 2011 vs Pentagram 2014 ([TNW](https://thenextweb.com/news/mit-media-labs-new-logo-has-40000-variations), [Gizmodo](https://gizmodo.com/why-mit-media-lab-scrapped-its-old-logo-after-just-thre-1651927638)) | 40,000 variants that "all looked pretty much the same" | Variation must come from meaning (your year), not from a seed | Verified |
| Giorgia Lupi, Data Humanism / Dear Data ([Pentagram](https://www.pentagram.com/work/dear-data), [MoMA](https://www.moma.org/audio/4020)) | Personal data as a handmade, legible, imperfect object | A legend on the object; warmth over dashboards | Verified |
| Feltron Annual Reports 2005–14 ([IIB](https://informationisbeautifulawards.com/showcase/715-2014-annual-report)) | A yearly ritual you collect and compare | Stable dyes and layout so 2026 and 2027 hang side by side | Verified (summary) |
| Data textiles (Laura Splan's EMG jacquards, Isabel Anguera's *Woven Data*) ([Splan](https://www.laurasplan.com/embodied-objects-weavings), [Parsons](https://parsons.edu/dt-2021/woven-data/)) | Shows people already treat woven data as a portrait | Confidence that the object reads as personal | Verified |
| Hudson's Bay point blanket ([Canadian Encyclopedia](https://thecanadianencyclopedia.ca/en/article/hudson-s-bay-point-blanket)) | Stripes and woven "points" encode size on the object | Heading stripes and month points (grammar only) | Verified (points = size; pelt value disputed) |
| USGS drum recorder / helicorder ([USGS](https://earthquake.usgs.gov/monitoring/seismograms/about.php)) | 24 h read left to right, top to bottom | Same reading order for the cloth, on purpose | Verified |
| Spotify Wrapped 2024 vs 2025 ([Spotify](https://newsroom.spotify.com/2025-wrapped-user-experience/), [TechCrunch](https://techcrunch.com/2025/12/03/spotifys-2025-wrapped-becomes-a-multiplayer-experience)) | 2024's glossy look was panned; 2025 turned "analog", "more human" | Confirms the appetite for made, analogue textures over glow | Verified (press framing) |
