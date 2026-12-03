# 02 — Creative Direction & Identity Dossier

> **Project:** privacy-first, open-source "2026 Wrapped for agentic developers," run locally with a single command.
> **Author role:** Creative Director & Experience Strategist (research sub-agent)
> **Date:** 2026-12-03
> **Status:** Recommendation ready for decision. Open questions are in §10.

---

## 0. Decision summary (read this first)

| Decision | Recommendation |
|---|---|
| **Product name** | **`coauthored`** (`npx coauthored`). Runner-up: **`blameless`**, which fits the concept even better but needs a trademark check first (§4). |
| **Creative concept** | **"Flight Recorder: a blameless review of your year."** The year is a recovered flight recorder, and the experience is the investigation report that follows. It borrows the visual grammar of the NTSB/AAIB factual report, the Apollo Flight Journal transcript, and the seismograph helicorder drum. |
| **Hybrid elements** | From Concept C: every drawing is single-stroke, plotter-honest linework, and the share plate exports as plot-ready SVG. From Concept B: each plate carries a hidden **dead-wax inscription** that shows up under a "raking light" interaction. |
| **Brand mark** | One flat square of International Orange (`#FF4F00`) on report paper. A flight recorder is orange, not black, and that one fact is our whole identity. |
| **Boldest bet** | The opening consent step is an **evidence seal you tear by hand**. It's a chain-of-custody form that says "nothing leaves this machine." The privacy promise becomes the first scene of the story, so there's no consent modal to click through. |
| **The line people will screenshot** | *Probable Cause*: one deadpan sentence built from real data. Example: *"Probable cause: continued confidence in the phrase 'should be a quick fix' (recorded 37 times)."* |

---

## 1. The brief, restated as constraints

What we're building has a few hard edges, and these edges drive the creative choices:

1. **Local-first, one command.** `npx <name>` reads agent logs on the user's machine. The CLI can locate sources without reading their contents. Before any parsing starts, the user explicitly says which sources to include.
2. **No server.** That rules out "you're in the top 0.5% of users." We **cannot** compare people with each other honestly, so uniqueness has to come from the artwork. We get there through a **generative fingerprint**, not percentiles.
3. **The output is an object the user owns.** It's a folder (`./coauthored-2026/`) containing one self-contained HTML report, PNG share plates, an SVG plot file, and an optional PDF. Nothing is uploaded and there are no share links. This sets us apart from what's already out there (see §2.2).
4. **Everything is bundled.** Fonts are OFL-licensed and shipped as subset `woff2`. There's no CDN, no analytics, and no remote images. It must work fully offline.
5. **Deterministic.** The same data produces the same artwork. The seed is a hash of *aggregate statistics*, never of identity, so a re-run gives the same plate. That's what makes the plate feel like *yours*.

---

## 2. Diagnosis: what we're up against

### 2.1 The fingerprints of AI slop (late-2026 edition)

If a reviewer can spot three of these in the first ten seconds, we've failed:

- **Dark canvas with a neon purple-to-blue gradient**, glowing blurred blobs behind glassmorphic cards.
- **Bento grid** of rounded 16–24px cards with a big number, a tiny label, and a Lucide icon in each.
- **Inter / Geist / Space Grotesk / Satoshi / Clash Display / Poppins**, plus the *Instrument Serif italic for one word in the headline* trope.
- **Number tickers** counting up for no reason. **Confetti.** Floating particles. Parallax.
- **Copy fingerprints:** "journey," "unlock," "supercharge," "elevate," "seamless," "delve," "tapestry," "testament," "level up," "🚀," "Let's dive in," "Your year in code." Exclamation marks everywhere. Flattery ("You're a 10x legend!").
- **Personality-quiz archetypes** handed out by vague rules ("You're The Architect"). That's the Barnum effect: horoscopes for engineers.
- **AI-generated illustrations** (glossy 3D isometric robots, abstract "neural" swirls).
- **Generative-art clichés:** Perlin flow fields, noise blobs, Fidenza-style curves, and the Joy Division *Unknown Pleasures* ridgeline used as a stock visual.
- **Fake drama in sparse data:** an axis stretched so that three sessions look like a mountain range.
- **The swap test:** if you replace the logo with another product's and the page still works, it's slop.

### 2.2 The competitive landscape (observed)

- **Spotify Wrapped** is the genre-defining reference. Its loud color, kinetic type, and Stories format are now a template that everyone copies. Copying it signals that we copied it.
- **`agentwrapped` (npm, v0.1.4)** describes itself as "Spotify Wrapped for your coding agents — reads local usage via ccusage, builds an anonymized recap, and **uploads it for a shareable link**." That upload is exactly the opening a privacy-first tool can take.
- **Cursor Wrapped (cursorwrapped.com), `year-in-code`, GitHub Unwrapped, `gh-wrapped`-style CLIs** cover the same metrics: totals, streaks, peak hours, favorite model. They read as dashboards, not objects.

**Implication:** the metrics themselves are a commodity. What we can own is the **form** (an artifact with a real-world format), the **voice** (dry, specific, bureaucratically deadpan), and the **ritual** (consent as theater, report as keepsake).

---

## 3. Cross-disciplinary inspiration atlas

For each source: **what it is**, **the principle we steal**, and **the trap to avoid**.

### 3.1 Data journalism & data humanism

| Source | Principle we steal | Trap |
|---|---|---|
| **The Pudding** (pudding.cool): visual essays on culture, music, and language | **One question per piece, answered with a point of view.** Humor comes from the data itself. They aren't afraid of long scrolls when every step earns its place. | Scrollytelling sprawl. Our arc has to be tighter (about 3–4 minutes). |
| **NYT Graphics / The Upshot** ("You Draw It," 2015) | The **annotation layer**: short, human sentences pinned directly to the data ("This is when you switched to Opus"). *Predict-then-reveal* makes the reader own the insight. | Template news-graphic styling. |
| **Nadieh Bremer** (Visual Cinnamon, *Data Sketches*) | Bespoke, often radial encodings with a **legend that teaches the eye**. The legend is part of the artwork. | Overly ornate radial everything. |
| **Shirley Wu** (*Film Flowers*, *Data Sketches*) | **One glyph per item**: each datum gets a small generated form whose petals, sizes, and colors encode its attributes. That's ideal for "one mark per session." | Floral and organic forms that drift toward decoration. |
| **Nicholas Felton: Feltron Annual Reports** (2005–2014) | The direct ancestor. **A personal year treated with the gravity of a corporate annual report**: two-color discipline, dense typographic tables, deadpan categories. The gap between the formal register and the mundane content *is* the humor. | Imitating his specific style. We take the gravity, not the look. |
| **Giorgia Lupi & Stefanie Posavec: *Dear Data*** (2014–15, acquired by MoMA); Lupi's *Data Humanism* | **Data as a proxy for life, not optimization.** Small, specific, imperfect truths ("how often I said thank you") beat large impersonal totals. The **hand-written legend** on the back of the card is something people want to decode. | Faux hand-drawn wobble added as decoration. Imperfection must come from a process, never be faked. |

### 3.2 Physical artifacts & analog instrumentation

| Source | Principle we steal | Trap |
|---|---|---|
| **Flight data & cockpit voice recorders.** Painted *International Orange* so they can be found in wreckage. The "black box" name comes from early light-tight photographic recorders and WWII electronics slang. An underwater locator beacon pings **37.5 kHz, once per second**. | **The insider truth is the brand:** the black box is orange. Recorders hold **channels** (parameters on a shared time axis), and investigators *recover* them and *read them out*. | Morbidity. We're **recovering** the recorder after a long flight, not after a crash (§6.A risks). |
| **ICAO Annex 13**, §3.1: *"The sole objective of the investigation… shall be the prevention of accidents and incidents. It is not the purpose of this activity to apportion blame or liability."* | **Blameless review.** The same doctrine is the heart of SRE postmortem culture. Devs already love it. It gives our humor a kind floor: we never mock the user. | Legalese. Quote it once, beautifully. |
| **NTSB/AAIB report structure**: Preliminary Report, then Factual Report: *History of the Flight, Crew Information, Meteorological Information, Flight Recorders, Findings, Probable Cause, Safety Recommendations.* | A ready-made **narrative skeleton** that devs half-recognize. **The Preliminary Report** (issued before the final) is the perfect frame for *sparse data*. | Overusing the bureaucratic joke. Ration it. |
| **Apollo Flight Journal** (apollojournals.org): Mission Elapsed Time `HHH:MM:SS`, speakers by name or role (`CAPCOM`), editorial brackets `[Pause.]`, `[Long pause.]`, `[Garble]`, `[Laughter]` | **Transcript as storytelling.** `[Long pause.]` next to a 47-minute unattended agent run is funnier than any meme, and it's true. **T+0 = your first session of the year.** | Space-nerd kitsch (rockets, stars, "Houston, we have a problem"). |
| **Seismograph helicorder drums** (and USGS "webicorder" plots, which cycle line colors row by row) | **The year as one continuous trace wrapped into rows, like text.** Each row is a day, x is the hour, and amplitude is activity. A full year becomes one dense, personal, beautiful sheet. Night-owl habits show up as diagonal bands. | Making it look like a "heartbeat line" icon. |
| **Strip-chart recorders & oscilloscopes** | **Paper feed moves linearly at constant speed.** That's authentic motion, not decorative easing. Phosphor persistence gives an honest motion trail. | Green-on-black CRT cosplay. |
| **Observatory field logs** (date, time, *seeing*, *transparency*, notes) | **Conditions as context:** the log records the weather of observation, not just the results. For us: *conditions* = hour, day, the model in use, and context fill. | Starfield wallpaper. |
| **Library checkout cards** ("DATE DUE" stamps in purple ink) | **A stamped column of dates** is a streak visualization older than computers, and the slight rotation of each stamp comes from a real process. | Stamps as a sticker gimmick. |
| **Architectural blueprints & title blocks** (sheet number, scale, drawn-by, **revision table**) | The **title block** as a metadata system, and the **revision table** as a changelog. Every plate gets a sheet number: `SHEET 4 OF 11`. | Cyanotype-blue backgrounds everywhere. |
| **Vinyl: liner notes, credits, the dead wax** (matrix numbers and hand-etched messages, e.g. George "Porky" Peckham's *"A Porky Prime Cut"*, Elvis Costello's *This Year's Model* runout) | **The hidden inscription that rewards close looking**: it's only legible under a raking light. **Credits** ("Personnel") as a way to describe collaboration. **Variable-pitch cutting**: loud passages take more groove space, so you can *see* the tracks. | The whole vinyl metaphor points at music, which points at Spotify (§6.B). |
| **Teenage Engineering** (OP-1, TP-7, Pocket Operators, their field guides) | **Industrial honesty:** small numbered modules, one accent color doing one job, tiny confident type, playful but exact. **Every element has a label and a number.** | Copying their exact grey-and-orange palette. Note that we're near it with orange, so we stay paper-first and serif-and-DIN, never TE's look. |
| **International Typographic Style** (Müller-Brockmann's *Musica Viva* posters, *Grid Systems in Graphic Design*) | **Objective grids, asymmetric composition, flush-left/ragged-right type, geometry that expresses rhythm without illustrating it.** | Helvetica-poster pastiche. |
| **Japanese risograph zines** | **Spot inks, overprint, real misregistration.** Two inks used with conviction beat twelve used timidly. | Random "grain" filters. If we do misregistration, its offset must be *data-driven*. |

### 3.3 Creative coding & generative identity

| Source | Principle we steal |
|---|---|
| **Vera Molnár: *Interruptions*** (1968–69) | A field of short lines at varied angles, **with gaps**. This maps almost eerily well to agentic work: **every time you hit Esc and interrupted your agent, a gap.** |
| **Vera Molnár: *(Des)Ordres*** (1974) | Concentric squares, slightly disordered. The pun of *désordres / des ordres* ("disorders / some orders") is literally what directing agents feels like. **Disorder amplitude = retry and error rate.** |
| **Georg Nees: *Schotter*** (c. 1968) | Order that degrades down the page. Good for **context fill → compaction**. |
| **Sol LeWitt: wall drawings as instructions** | **The rule is the art.** Print the instruction on the plate as the legend: *"A line for every session. Its length, the session's duration. Lines drawn after midnight are orange."* That one move answers "how is this made?" and shows the work is data-true. |
| **Casey Reas: *Process Compendium*** | Plain-language processes rendered as behavior. The generative system can be stated in a sentence. |
| **Allen V. Hershey's vector fonts** (1967, U.S. Naval Weapons Laboratory) | **Single-stroke lettering** that a pen plotter can draw and a lathe can etch. Use it *inside* the artwork (annotations, inscriptions) so that text and drawing are one physical medium. |

**Generative ground rules** (enforced, see §8):
1. Every mark has a **data reason**. Randomness is only allowed as a **seeded tie-breaker**, and the seed comes from aggregate stats.
2. **No noise fields, no blobs, no flow fields.**
3. The **legend is printed on the artwork** (LeWitt / *Dear Data*).
4. Linework is **single-stroke** and **plottable** (Molnár, Hershey).

### 3.4 Motion, sound & tactile feedback

- **Motion comes from mechanisms, not from easing libraries.** Paper feed is linear at constant speed. Counters are mechanical drums that roll and **detent**. A relay snaps. A stylus is hydraulically damped (a turntable cue lever takes about 1.5s to descend). A plotter pen moves at constant speed when drawing and fast when traveling with the pen up. Each concept gets **its own motion physics** and nothing else.
- **Sound is synthesized with Web Audio, never sampled. It's off by default** (toggle `S`) and adds less than 5 KB of code. Examples: a sine-burst *ping* (the 37.5 kHz locator, transposed into the audible range: a 10 ms pulse once per second); a relay click (a 4 ms filtered noise burst); paper feed (low-passed brown noise); a pen-down tick. The audio budget is "you'd miss it if it were gone, never notice it if it were there."
- **Tactile in the browser** means *detents*: a scrub control snaps to days, and a tear has resistance (a drag threshold, then a release). Vibration API only on mobile, only when sound is on, and only for the seal tear.

### 3.5 Shareability psychology: why people actually post

1. **Identity signaling and narrative identity.** People share what tells a story about *who they are* (Goffman's impression management; McAdams' narrative identity). The share plate must say something *about the person*, not just about usage.
2. **Optimal distinctiveness** (Brewer): you need *belonging* and *uniqueness* at once. Without a server, **belonging** comes from the shared ritual and format ("everyone's posting their flight recorder plates"). **Uniqueness** comes from the generative fingerprint that no one else's data can produce.
3. **Specificity beats superlatives.** "You said *wait* 212 times, 61 of them before 9 a.m." feels uncanny and true. "You're a night owl!" feels like a horoscope. **Specific + slightly embarrassing = shareable.**
4. **Self-deprecation beats bragging for developers.** "Interrupted my agent 1,208 times" gets replies. "10M tokens" gets scrolled past. Devs signal competence through **wry self-awareness**.
5. **The legend invites decoding.** An image you can *read* (a legend, a rule) earns longer looks and replies ("wait, what are the orange ticks?").
6. **Peak-end rule** (Kahneman): people remember the peak and the ending. We place the **peak at Probable Cause** and end on a **quiet, kind** final plate, never on a hard sell.
7. **Object over screenshot.** Physical-feeling formats (a sleeve, a sheet, a plate with a number) get treated like keepsakes. A plotter-ready SVG means some people will **physically plot it and post a photo**, which is the most credible share there is.

---

## 4. Product naming & brand identity

### 4.1 Candidates (npm registry checked 2026-12-03)

| Name | `npx` | npm | Why it's developer-native | Risk |
|---|---|---|---|---|
| **`coauthored`** | `npx coauthored` | ✅ available (`co-authored`, `coauthored-by` also free) | The **`Co-authored-by:`** git trailer. Agents add it to commits by default. It names the human–agent partnership without saying "AI." Warm and concept-agnostic. | Low. Slightly soft as a brand. Needs a sharp visual identity, which the orange square gives it. |
| **`blameless`** | `npx blameless` | ✅ available | **Blameless postmortem** (SRE culture) *and* ICAO Annex 13 (aviation). It fits the recommended concept perfectly and is kind by definition. | **Trademark:** there's an incident-management SaaS company called *Blameless* in the same category. Needs a legal check. Fallback: use as the subtitle "a blameless review." |
| **`deadwax`** | `npx deadwax` | ✅ available | The runout groove where engineers hid messages: "the part of the record after the music." Poetic, mysterious. | Not dev-native, and it ties the brand to the vinyl concept. |
| **`exit0`** | `npx exit0` | ✅ available | "Your year exited 0." Pure terminal humor. | Presumes success. Better used as the **final gag** (the year's computed exit code) than as the name. |
| **`orange-box`** | `npx orange-box` | ✅ (but `orangebox` is taken) | The truth about the black box. | The hyphen weakens it, and it echoes Valve's *The Orange Box*. |
| **`capcom`** | `npx capcom` | ✅ available | Apollo's capsule communicator, the one voice the crew hears. That's you, talking to agents. | **Serious trademark conflict** with Capcom Co., Ltd. Don't. |

Also checked: `yearlog`, `yeardiff`, `agentyear`, `annum`, `linernotes`, `groundtruth` (all available but flat). Taken: `shiplog`, `colophon`, `logbook`, `fieldlog`, `flightlog`, `debrief`, `postflight`, `postmortem`, `lgtm`, `logrotate`, `almanac`, `handoff`, `houston`, `wrapped`, `agentwrapped`. *(GitHub-org and trademark searches weren't exhaustive. Do them before announcing.)*

### 4.2 Top two

1. **`coauthored`: recommended.** It's the most honest name for what happened in 2026: your code has two authors now. It's lowercase, eleven letters, easy to type, impossible to misspell twice, and it carries no "AI" buzzword while being instantly legible to anyone who has run an agent. It also scales beyond any single visual concept, so if the concept changes in 2027, the name survives.
2. **`blameless`: the sharper one.** If legal clears it, it's the wittier name and locks onto the Flight Recorder concept. If it doesn't clear, **keep the phrase anyway**: *"coauthored — a blameless review of your 2026."*

### 4.3 Identity system (for `coauthored` + Flight Recorder)

- **Mark:** a flat **International Orange square** (`#FF4F00`) next to the lowercase wordmark set in D-DIN. No gradient, no rounding, no icon. The square *is* the recorder.
- **Terminal signature** (first line printed):
  `coauthored · flight recorder 2026 · read-only · nothing leaves this machine`
- **Voice in one line:** *An air-safety investigator who has read every one of your session logs, likes you, and will not raise their voice.*
- **Last line printed** (the exit-code gag, computed):
  `coauthored exited with code 130 — interrupted by user 1,208 times this year.`
  (Use `0` if interruptions are rare, and `130` (SIGINT) if Esc was your love language.)

---

## 5. The raw material: data signals → expressive channels

The parsing spec belongs in the data-source research. This section covers only the signals the **creative** needs and how they may surface. Every concept below uses the same signal set, so the parsing work is concept-agnostic.

| Signal (aggregate, local) | Expressive use | On share plate? |
|---|---|---|
| Session start/end timestamps | Helicorder rows, night operations, T+0, endurance record | ✅ as shape only |
| Tokens in/out, cache reads | Trace amplitude, groove modulation | ✅ one total, max |
| Models & agents used | Crew roster ("hours on type"), channel count, Mono/Stereo | ✅ names of public models only |
| Tool calls by type (edit/read/bash/search) | FDR channels, "control inputs" | ❌ (report only) |
| User interruptions (Esc / cancel) | Molnár gaps, exit code 130, "Captain's interventions" | ✅ count |
| Context compaction events | Sawtooth in the context channel, Redaction-font degradation (§6.A) | ❌ |
| Unattended agent runtime | `[Long pause.]` lines | ✅ longest one |
| Edits made by agent vs. by human | **Pilot Flying / Pilot Monitoring split** | ✅ the split |
| Phrase counts (*local only, counted, never quoted*): "wait," "actually," "please," "thanks," "quick fix," "You're absolutely right" | CVR excerpt, Probable Cause | ✅ count + phrase (the phrase comes from a **fixed allowlist**, never free text) |
| Project directories | Call-signs (`KESTREL`, `HALYARD`), anonymized by default with a local-only reveal | ❌ unless renamed by the user |
| Git commits with `Co-authored-by:` agent trailers *(opt-in)* | The name, made literal | ✅ count |

**Privacy layering rule:** the **report** (local HTML) may show more than the **plate** (exported PNG). The plate never contains paths, project names, prompt text, or agent output, only counts, shapes, public model names, and allowlisted phrases.

---

## 6. Three creative concepts

Each concept is a full direction. They are **not** color swaps; they differ in metaphor, emotional register, physics, typography, and share format.

---

### Concept A: **FLIGHT RECORDER** *(a blameless review)*

> *"The recorder was recovered intact. 412 sessions. 1,906 hours. The crew was you and whoever was on shift."*

#### Core metaphor & emotional register
Your year was a long flight, and on 31 December the recorder is recovered and read out. The experience is the **investigation report**: rigorous, deadpan, exhaustively specific, and fundamentally *kind*, because the investigation exists to learn, not to blame. **Register: dry wit over deep respect.** It's funny the way a perfectly formal sentence about something absurd is funny.

#### Visual language
- **Color discipline (three inks + paper):**
  - Report paper `#F2EFE6` (warm, never pure white)
  - Carbon `#161614` (all text and traces)
  - Graphite `#77756E` (secondary traces, rules, grid)
  - **International Orange `#FF4F00`**: *signal only*. Events, the evidence tag, the brand square. **Hard cap: under 5% of any plate's area.**
- **Typography (all OFL, bundled):**
  - **D-DIN** (Regular, Bold, Condensed): headings, labels, readouts. DIN is the typeface of German industrial standards, signage, and instrument panels. Caps get +8% tracking.
  - **Courier Prime**: transcript scenes only (the typewritten-transcript register of the Apollo journals).
  - **Redaction** (OFL; MoMA PS1 / Kaphar, Betts, Young, Mickel), used **only** for the context window. Redaction ships in progressively degraded cuts (10 → 100). In the CVR scene, transcript lines from heavily compacted sessions are set in more degraded cuts. **The type literally loses fidelity the way your agent's memory did.** No one will consciously notice, and everyone will feel it.
- **Grid:** report pages use a 12-column grid on an ISO 1:√2 proportion, with a ruled **title block** at the foot of every plate (`SHEET 04/11 · REPORT CR-2026-7KQ2 · REV 2026.12`). Margins are 1/12 of the width. Flush-left everything. Numbers use tabular lining figures. Real minus signs. Thin spaces as thousands separators (`1 906`).
- **Generative system (driven by real stats):**
  1. **The Helicorder Drum** (the hero artifact). 365 rows, one per day, each running 00:00 → 24:00 local time. The trace amplitude is activity per 5-minute bucket, drawn as a single plotter-honest polyline. Days without sessions are a flat hairline. Orange ticks mark recorded *events* (first session with a new model, endurance record, the day of most interruptions). The sheet's texture *is* your chronotype. Night owls get diagonal storms past midnight, and weekenders get regular quiet bands every seven rows.
  2. **The FDR Parameter Plot.** Five stacked channels on a shared time axis, like a real readout: `SESS` sessions/day · `TOK` tokens · `CTL` tool calls · `INT` interruptions · `CTX` context fill. The **CTX channel draws as a sawtooth**: it fills, compacts, and fills again. Event markers `E1…En` use annotation leaders in the NYT style.
  3. **Registration & docket number.** The aircraft registration (`N-7KQ2`) and report number come from the stats hash. They're stable and pseudonymous, and they become a light identity people quote ("what's your reg?").
  4. **Molnár interruptions inset.** On the CVR plate, a small field of lines, one per session, with angles from the start hour and gaps for interruptions. It's an homage, and the caption credits Molnár.

#### Signature scenes & pacing arc (about 3–4 minutes, keyboard ←/→, scroll, or click)

```mermaid
flowchart LR
  T["Terminal: Locating recorders"] --> C["Chain of custody: tear the seal"]
  C --> R["Readout: real parsing progress"]
  R --> P["Report cover"]
  P --> H["History of the flight: Helicorder"]
  H --> CR["Crew: Pilot Flying / Pilot Monitoring"]
  CR --> F["Flight recorders: parameter plot"]
  F --> V["CVR excerpt: transcript"]
  V --> W["Conditions: night operations"]
  W --> O["Notable occurrences"]
  O --> FI["Findings"]
  FI --> PC["PROBABLE CAUSE (peak)"]
  PC --> SR["Safety recommendations (kind end)"]
  SR --> X["Plates & exit code"]
```

**Opening act: discovery & consent as theater**

1. **Terminal: "Locating recorders."** (about 10s). The CLI only `stat`s known paths and reads no content. Each hit gets a line, revealed with a short delay like a sonar return:
   ```
   coauthored · flight recorder 2026 · read-only · nothing leaves this machine

   locating recorders…
     ·  ~/.claude/projects        412 session files     CH1
     ·  ~/.codex/sessions          88 session files     CH2
     ·  Cursor                    no recorder found
     ·  Gemini CLI                 31 session files     CH3

   3 recorders located. Opening chain-of-custody form in your browser.
   (Prefer the terminal? Run with --no-browser.)
   ```
   With sound on, the browser plays a soft **1 Hz ping** while the custody form loads: the locator beacon, transposed down from 37.5 kHz into the audible range.
2. **Browser: "Chain of Custody."** A real-looking evidence form on paper. Each located recorder is a line item with its path, file count, and date range, plus a checkbox: *"Release for read-out."* The terms are printed in plain language as **custody conditions**:
   > *Recorders are read in place. Contents are not copied off this machine. No network requests are made. The resulting report is a file you own and may destroy.*
   > *— ICAO Annex 13, §3.1: "It is not the purpose of this activity to apportion blame or liability."*

   An optional field, *Investigator-in-charge*, takes initials or a handle and signs the report. Leaving it blank signs as "the crew."
3. **The seal.** An orange tamper strip, `EVIDENCE · DO NOT OPEN UNTIL 31 DEC`, crosses the form. **You tear it** with a drag that has resistance and a release threshold, plus a crisp synthesized rip and a haptic tick on mobile. `Enter` also works, and so does a plain button for assistive tech. **Tearing the seal is the consent.** It's the only orange gesture in the opening act.
4. **Readout.** The download *is* the parsing. A strip-chart paper feed scrolls at constant speed, drawing raw traces as sessions are processed (`READING CH1 · 212/412 · 23 PARAMETERS`). The progress bar is real progress, and the motion is motivated. It skips immediately if you're impatient.

**The report**

5. **Cover:** `FACTUAL REPORT · Occurrence: the year 2026 · Registration N-7KQ2 · Duration of recorded flight: 314 days · Crew: 2 (variable)`.
6. **History of the Flight.** `T+0`: your first session of 2026, with its MET. Then the **Helicorder** unrolls. You can scrub it, and it detents per day. Annotations pin to real days ("14 Oct: endurance record, 9 h 14 m").
7. **Crew Information.** **Pilot Flying / Pilot Monitoring** split. These are real aviation terms and avoid any "copilot" trademark. Example: *"Pilot Flying: the agent, 81% of edits. Pilot Monitoring: you, 1,208 interventions."* Then the **type ratings**: a pilot-logbook table of models with "hours on type."
8. **Flight Recorders.** The five-channel FDR plot, with the CTX sawtooth and event markers.
9. **CVR Excerpt.** Courier Prime transcript, built from counted and templated events, never quotes:
   ```
   0412:13:07  CREW     [Esc]
   0412:13:09  AGENT    [Acknowledges. Reconsiders.]
   0412:13:52  CREW     [Esc]
   0590:02:41  AGENT    [Long pause.] (47 min unattended. Tests passed.)
               —        Phrase "You're absolutely right" recorded 1,204 times.
               —        Phrase "wait" recorded 212 times; 61 before 09:00.
   ```
   Lines from sessions that crossed many compactions are set in more degraded **Redaction** cuts.
10. **Meteorological Information → "Conditions."** Night operations (% of flight time after 22:00), weekend operations, the quietest month. One honest bar or calendar strip. No donut charts.
11. **Notable Occurrences.** Endurance record, heaviest turbulence (the most tool calls in an hour), the longest unattended run, first flight on a new type.
12. **Findings.** Eight to twelve numbered, flat statements, each with its datum. *"F-7. The crew issued 'please' 341 times and 'thanks' 77 times. Courtesy declined in Q3, coinciding with the migration."*
13. **PROBABLE CAUSE (the peak).** One sentence, full-plate, set in D-DIN Bold, orange rule above it. It's picked by rules from the most distinctive real signal:
    - *"Probable cause: continued confidence in the phrase 'should be a quick fix' (recorded 37 times)."*
    - *"Probable cause: the crew's repeated decision to begin new work after 01:00 (63 occurrences)."*
    - *"Probable cause: none determined. The flight was, by all available evidence, fine."* (the fallback, which is also funny).
14. **Safety Recommendations (the kind ending).** Two or three recommendations *to yourself, for 2027*, warm and dry: *"R-1. Sleep between 02:00 and 06:00. The agent does not need you awake to run the tests." "R-2. Read the diff. You usually do. Keep doing that."* Then a quiet sign-off: *"The investigation is closed. The recorder is returned to the crew."*
15. **Plates & exit code.** Export panel (§6.A share card). In the terminal: the computed exit code.

#### The share card: "Plate 1, Helicorder Record"
A standalone print, not a dashboard. Formats: **1080×1350 (4:5)** primary, 1200×630 for OG/X, a **plot-ready SVG**, and a PDF.

```
┌──────────────────────────────────────────────┐
│ FLIGHT RECORDER · 2026          ■ (orange)   │  ← D-DIN caps, tiny
│ HELICORDER RECORD · 1 JAN – 31 DEC           │
│                                              │
│ ∿∿─────∿∿∿∿────────────────∿∿∿∿∿∿──────∿∿─  │
│ ──∿∿∿─────────∿∿∿∿∿∿∿──────────∿∿∿∿∿∿∿∿∿──   │  365 rows, one per day,
│ ─────∿∿∿∿∿──────'────────∿∿∿∿∿∿∿∿──────∿∿   │  00:00 → 24:00, single
│   … (the year, dense, unmistakably theirs) … │  carbon line; orange ticks
│ ∿──────────∿∿∿∿∿∿∿∿──────────'∿∿∿∿∿∿∿∿∿∿∿─  │  = recorded events
│ 00    04    08    12    16    20    24       │
│──────────────────────────────────────────────│
│ PROBABLE CAUSE  Continued confidence in the  │  ← the one-liner
│ phrase "should be a quick fix" (37×).        │
│──────────────────────────────────────────────│
│ REG N-7KQ2 │ 412 SESSIONS │ 1 906 H │ PF/PM  │  ← title block
│ 81/19 │ SHEET 1/1 │ coauthored               │
│ Legend: one row per day. Amplitude = agent   │  ← LeWitt-style legend
│ activity per 5 min. Orange = events.         │
└──────────────────────────────────────────────┘
   (dead-wax inscription etched along the inner
    margin in Hershey single-stroke, visible only
    under the "raking light" hover/tilt in the report)
```

At thumbnail size it reads as a **striking texture with one orange accent**. At full size it reads as a document you can study. Different from every Wrapped card on a timeline.

#### Why it avoids slop, and what makes it risky
- **Anti-slop:** paper, not dark mode. Three inks. Bureaucratic deadpan instead of hype. The legend is printed. Motion is mechanical and motivated. The type degradation is meaningful. Every joke carries its datum. The metaphor is specific enough that the swap test fails instantly.
- **Bold:** a "Wrapped" with **no big colorful numbers on the cover**, an investigation framing, and a consent screen you tear open.
- **Risks:** (1) **Crash connotations.** Mitigate by using "recovered," never "crash," "wreckage," or "accident," and by the kind ending. (2) **Density.** Could feel like homework. Mitigate with one idea per plate and a ruthless edit (§8). (3) **Aviation-insider jargon.** Every term gets a one-line gloss on first use.

---

### Concept B: **DEAD WAX** *(your year, pressed)*

> *"Recorded at ~/dev, mostly between 23:00 and 02:00."*

#### Core metaphor & emotional register
The year was a recording session, and now it's being **pressed to vinyl**. You get the sleeve, the liner notes, the credits, and a hidden message in the runout groove. **Register: warm, nostalgic, quietly proud.** It's the feeling of holding an album you made with other people. The visual model is **ECM Records** (Manfred Eicher, 1969–): extreme restraint, vast white space, tiny type in a corner. *"The most beautiful sound next to silence."* That's the opposite of Spotify's maximalism.

#### Visual language
- **Color:** sleeve board `#ECE7DD`, vinyl black `#121212`, ink `#1E1D1B`. **One label color**, chosen *by data* from a curated set of eight lacquer-label inks (oxblood, ochre, slate, moss, ultramarine, rust, plum, bone), keyed to your chronotype. Generative, but always inside a curated palette.
- **Typography:** **Newsreader** (OFL, Production Type, with optical sizes) for liner-note prose and italic display; **Archivo** (OFL, width axis 62–125) for track listings, the catalog number, and label copy. Use the condensed widths for credits. **Hershey Simplex** single-stroke for the etched runout inscription.
- **Grid:** square (12″ sleeve = 1:1). ECM rule: the image owns about 80% of the field, and type lives in a 1/9 margin band, top-left, at small sizes. The back sleeve runs on a classic two-column track listing.
- **Generative system:**
  1. **The groove spiral.** 365 days wind from the outer edge (Jan) inward (Dec). The groove's **modulation amplitude = daily activity**, and its **pitch is variable**, as on a real lathe: busy days take more groove space, quiet ones pack tight. So under the rotating light highlight you literally **see "tracks"**, bands of distinct texture separated by silent gaps. **Those tracks are your eras/projects.**
  2. **The cover** (ECM-style): mostly empty board with **one horizon line** whose contour is your year's activity curve, like a misty ECM landscape reduced to a single line.
  3. **Format scales with data:** fewer than 30 sessions gets a **7″ single**, a normal year a **12″ LP**, heavy use a **Double LP** (sides A–D by quarter). *Sparse data becomes a format, not a failure.*
  4. **Channel format from agent count:** 1 agent = `MONO`, 2 = `STEREO`, 4+ = `QUADRAPHONIC`.

#### Signature scenes & pacing
1. **Terminal: "Crate dig."** Sources listed like records flipped in a crate.
2. **Consent: pulling records.** In the browser, each source is a sleeve spine standing in a crate. You **pull out** the ones to include (drag up, with a cardboard-slide sound). The tagline: *"Nothing leaves the room. We're only listening."*
3. **Cutting the lacquer.** A lathe cuts the spiral in real time as parsing progresses: the stylus moves inward month by month, at real progress. Optional sound: soft lathe hiss and crackle.
4. **Front sleeve.** The horizon line and the catalog number (`CA-2026-7KQ2`).
5. **Side A (Jan–Jun).** Tracklist: projects as tracks (call-signs by default), durations = hours. The **tonearm drops** with a hydraulically damped 1.5s descent, and the record spins at a true 33⅓ rpm only while "playing."
6. **Personnel.** *"Claude Sonnet: arrangement, keys, apologies. Codex: rhythm section. You: production, direction, Esc."*
7. **Recorded at…** Location and hours. *"Recorded at ~/dev, mostly between 23:00 and 02:00. Mixed on Sundays."*
8. **Side B (Jul–Dec).**
9. **Liner notes.** A 150-word essay in the voice of a jazz critic, rule-generated from real data: *"By autumn the sessions grew longer and quieter; the interruptions, once constant, all but vanished…"*
10. **The runout (peak).** Drag a **raking light** across the dead wax to reveal the hand-etched inscription: the matrix number plus one data-true line, à la Porky Peckham: *`A-1 · 1,208 ESCAPES · "A QUICK FIX" PRIME CUT`*.
11. **Share.** Sleeve front + back.

#### Share card
A **1080×1080 sleeve front** (the horizon line, tiny catalog type, label-color dot). Alternate: **the record itself** seen from above, groove bands catching light, center label with `STEREO · 33⅓ · 412 SESSIONS`. Back-sleeve tracklist as a second image. Instagram-native square.

#### Why it avoids slop / risks
- **Anti-slop:** ECM restraint is the polar opposite of the neon dashboard. The variable-pitch groove is a real physical encoding, and the credits format is genuinely funny and generous to the agents.
- **Bold:** almost no numbers on the main artifact. It trusts emptiness.
- **Risks:** (1) **Music = Spotify.** This is the big one: the metaphor sits right next to the thing we must not resemble, and people will say "Spotify Wrapped but vinyl." (2) **Vinyl nostalgia** is itself a widely used aesthetic. (3) The groove is **hard to read** at thumbnail scale (fine texture becomes grey mush). (4) Less dev-native: no terminal-born humor.

---

### Concept C: **RETROSPECTIVE** *(works on paper, 2026)*

> *"Interruptions (after Molnár), 2026. Pigment ink on cotton rag. 412 sessions. Collection of the artist; on loan from ~/.claude."*

#### Core metaphor & emotional register
Your year is a **solo exhibition of pen-plotter drawings**, each one a different rule applied to your data, each with a museum wall label. **Register: contemplative, generous, a little arch.** The museum-label voice is a deadpan gift: art-world formality applied to `git push`.

#### Visual language
- **Color:** cotton-rag paper `#F5F2EA`, pigment black `#1B1B1B`, plus **one pen color per show**, chosen by data from a real-pen palette (vermilion `#E34234`, ultramarine `#2A3EB1`, viridian `#3F7F6A`). Never more than two inks on a drawing.
- **Typography:** **Schibsted Grotesk** (OFL) for wall text and the poster, in Akzidenz-adjacent Swiss style. **Fragment Mono** (OFL, Helvetica-derived mono) for catalog data and tombstone lines. **Hershey Simplex** inside the drawings.
- **Grid:** Müller-Brockmann modular grid (6×8 fields on 4:5). Asymmetric. Flush-left, ragged-right. Wall labels always sit on the same baseline at the same position, as in a real gallery.
- **Generative system: the works.** Each "work" is a LeWitt-style rule printed in its label:
  1. ***Interruptions (after Molnár)***: one line per session, angle = start hour, **gaps = your interruptions**.
  2. ***(Des)Ordres (after Molnár)***: twelve concentric-square stacks (months). **Disorder = retry/error rate.** Calm months are crisp, and the month of the migration vibrates.
  3. ***Schotter for Context (after Nees)***: a column of squares per long session that **tumbles as context fills**, resetting at each compaction.
  4. ***Wall Drawing #2026 (after LeWitt)***: *"A line for every hour you and your agents worked. Lines drawn while you would normally be asleep are drawn in the second pen."*
  5. ***Two Hands***: two interleaved single-stroke paths, one per author (you / agent), whose relative lengths = the edit split. This is the *coauthored* piece.

#### Signature scenes & pacing
1. **Terminal:** *"Preparing the gallery."*
2. **Consent: the Loan Agreement.** Real museums sign loan agreements and condition reports before borrowing works. You're the **Lender**, and each source is a **work on loan**: *"Works will be examined on the premises and will not leave the building."* You sign, and the doors open.
3. **Installation.** A pen plotter draws registration marks and calibration lines, then plots each session as parsing progresses: constant pen speed, fast pen-up travel. Optional servo whine and pen-down ticks.
4. **Rooms 1–5.** One work per room, each with a full-bleed drawing, and the **wall label** slides in after the drawing finishes:
   > **Interruptions (after Molnár)**, 2026
   > Claude Sonnet, Codex, and stubbornness on legacy TypeScript
   > 412 sessions × 1,906 hours
   > *Gaps indicate the artist intervened. There are 1,208.*
   > Collection of the artist; on loan from ~/.claude
5. **The catalog essay**, written as wall text in the voice of a curator.
6. **Gift shop (share).** The exhibition poster, a print, and the **plot-ready SVG**: *"If you own a pen plotter, this file will draw your year."*

#### Share card
A **Swiss exhibition poster** (4:5): the strongest work on a modular grid, plus `INTERRUPTIONS · WORKS 2026 · 1 JAN – 31 DEC · [handle, optional]`. Alternate: a framed drawing with its wall label beneath. A plotted physical copy, photographed, is the ultimate post.

#### Why it avoids slop / risks
- **Anti-slop:** credited lineage (Molnár, Nees, LeWitt), not vague "generative vibes." Rules are stated, the drawings are physically plottable, and the label humor is precise.
- **Bold:** treats a usage log as fine art and dares the user to hang it.
- **Risks:** (1) **Pretension.** The art-world in-joke may leave some devs cold. (2) **The generative art "NFT" association.** (3) Weaker on **plain-language stats**: people do want *some* numbers. (4) Five abstract works risk sameness if they aren't aggressively distinct.

---

### 6.4 Comparison

| | A · Flight Recorder | B · Dead Wax | C · Retrospective |
|---|---|---|---|
| Dev-native humor | ★★★ (postmortems, exit codes, transcripts) | ★ | ★★ |
| Distance from Spotify Wrapped | ★★★ | ★ (music) | ★★★ |
| Personal generative fingerprint | ★★★ (helicorder) | ★★ (groove, unreadable small) | ★★★ |
| Thumbnail legibility | ★★★ (texture + orange) | ★★ | ★★ |
| Emotional warmth | ★★ (kind ending) | ★★★ | ★★ |
| Sparse-data grace | ★★★ (Preliminary Report) | ★★★ (7″ single) | ★★ (project-space show) |
| Privacy story told by the metaphor | ★★★ (chain of custody, sealed evidence) | ★★ | ★★ (loan agreement) |
| Ownable brand asset | ★★★ (the orange square) | ★ | ★★ |
| Execution risk | Medium (density) | Medium (groove render) | High (art direction) |

---

## 7. Recommendation: **Flight Recorder, with plotter discipline and a dead-wax secret**

**Go with Concept A as the spine.** It's the only direction where **the metaphor, the humor, the privacy promise, and the generative artifact all come from the same source:**

- The **metaphor** (recovering and reading out a recorder) *is* local log parsing, honestly described.
- The **privacy promise** becomes a scene: a chain-of-custody form and a seal you tear. No other Wrapped has made consent the best moment.
- The **humor** comes from a culture devs already love: blameless postmortems, exit codes, transcripts with `[Long pause.]`, *Probable Cause*. The voice is a formal investigator delivering absurd, true findings. That's dry wit built on recognition, not memes.
- The **artifact** (the helicorder drum) is **unmistakably personal**, beautiful at a glance, and readable up close. No percentiles needed.
- The **brand** gets an ownable asset in one fact: *the black box is orange.*

**Graft from C:** every drawing is **single-stroke and plottable**, there's a **plot-ready SVG export**, LeWitt-style **legends printed on plates**, and the **Molnár *Interruptions* inset** on the CVR plate (credited). This keeps the generative layer art-grade rather than chart-grade.

**Graft from B:** a **dead-wax inscription** etched in Hershey single-stroke along the plate's inner margin, with a matrix number and one data-true line, revealed by a **raking-light** hover or device tilt. It's an easter egg that rewards close looking and sparks "did you find yours?" replies. Also take B's principle that **format scales with data:** sparse years get a **Preliminary Report** ("Investigation ongoing"), and heavy years get a **Final Report with Appendices**.

**Name it `coauthored`**, subtitle it *"a blameless review of your 2026,"* and make the orange square the mark.

**The single boldest move:** *the cover of our Wrapped has no big number on it.* It shows a docket number, an orange seal, and a sheet of your year's seismograph. We bet that recognition beats spectacle.

---

## 8. Anti-slop craft manifesto (enforceable)

Each rule is phrased so it can be checked in review, and where possible, linted.

### 8.1 Typography
1. **At most two families plus one utility face per concept.** (A: D-DIN + Courier Prime, with Redaction used only for the context motif.)
2. **Banned faces:** Inter, Geist, Space Grotesk, Satoshi, Clash Display, Poppins, Manrope, and Instrument Serif *as a one-word italic accent*. The CI font check fails on these `@font-face` names.
3. **Fixed modular scale** (perfect fourth, 1.333) with named steps (`caption`, `body`, `label`, `h3`, `h2`, `display`). No off-scale sizes.
4. **Numbers are typography:** tabular lining figures in tables, proportional in prose. Thin-space thousands separators. Real minus `−`, en dash for ranges `Jan–Jun`, multiplication `×`, real quotes `" "`, apostrophes `'`. A linter flags straight quotes and hyphen-minus in rendered copy.
5. **Caps get tracking** (+6–10%). There are no all-caps sentences longer than eight words. Body measure is 45–75 characters.
6. **Hierarchy through size and position, not color.** Color is reserved for meaning.

### 8.2 Color & surface
7. **Three inks + paper** per concept, each with a declared job. A fourth color requires a written justification in the PR.
8. **No gradients, glows, blurs, glassmorphism, blobs, drop shadows, or rounded cards.** Corners are square, and rules are 1px or 0.5px hairlines.
9. **Paper-first.** A dark theme, if any, is *designed* (e.g., a "night readout" plate), never auto-inverted.
10. **Orange budget:** under 5% of any plate's area. Scarcity is what makes it a signal.

### 8.3 Composition & imagery
11. **Declared grid,** visible in dev mode (`G` key). Every element snaps to it.
12. **One idea per plate.** If a plate needs two headlines, it's two plates, or one of them gets cut.
13. **No icon libraries, no emoji as UI, no stock illustration, no AI-generated imagery anywhere.** Glyphs are drawn from the system's own vocabulary (ticks, leaders, stamps).
14. **Legend on every visualization**, written as a rule in a sentence.
15. **The colophon is the final page.** It lists the fonts and their licenses, tools, and data sources read, plus this line: *"No images were generated by AI. Every mark was computed from your logs by deterministic code you can read."* A colophon is a craft signal and a trust signal at once.

### 8.4 Motion choreography
16. **Motion must reveal data or show causation.** Otherwise it doesn't move. No parallax, confetti, floating particles, hover-lift cards, or decorative number tickers.
17. **One thing moves at a time,** or in a declared stagger (60 ms steps, at most five items).
18. **Physics tokens per concept, nothing else.** For A: `feed` (linear, constant velocity); `detent` (`cubic-bezier(.2,.9,.1,1)`, snap); `relay` (0 ms, then 40 ms settle); `damp` (critically damped spring). **Durations:** 120 / 240 / 480 / 960 ms only.
19. **Typewriter effect is allowed only in the CVR transcript** (it's motivated), at 30–40 chars/s, and skippable by any key.
20. **Every scene is fully skippable** and works without motion.

### 8.5 Reduced-motion dignity
21. `prefers-reduced-motion` gets a **designed alternative, not a downgrade:** plates render as finished printed sheets, scene changes are 120 ms crossfades, and the readout shows a static stamped "READ COMPLETE" with the counts. The story, humor, and pacing are identical.
22. **Sound is off by default,** persists the user's choice, and never autoplays on load.
23. **Every visualization has a generated text equivalent** that is specific, not generic: *"Helicorder: activity concentrated 22:00–02:00 from March onward; densest week 6–12 October; 41 silent days, mostly in August."*
24. **Full keyboard path** (←/→, Space, Esc, `S` sound, `G` grid, `E` export), visible focus styles, and WCAG AA contrast on paper. Graphite on paper is checked at every text size.

### 8.6 Sparse-data grace
25. **Thresholds per insight.** Each finding declares a minimum N, and below it the finding is **dropped, not shown empty.** There's never a "0" hero stat and never an empty chart.
26. **Format scales with data:**
    - **No recorders found** gets a beautiful plate: *"No recorder recovered. The absence of data is also data."* It explains which tools we look for, where, and how to add a path.
    - **Sparse** (under ~30 sessions or under 2 weeks) gets a **Preliminary Report**: a single sheet, *"Investigation ongoing. A final report will be issued when more flight data is available."*
    - **Partial year** gets `T+0` set to your first session, so the year starts when *you* did. Months before then aren't shown as zeros.
    - **Heavy** gets a **Final Report with Appendices**. Log scales are labeled as such, in words.
27. **Honest axes.** Never stretch tiny ranges for drama. When a number is small, say so warmly: *"A short flight. Every one counts."*

### 8.7 Copy & humor tone guide
28. **Voice:** a calm investigator who has read everything, likes you, and will not raise their voice.
29. **No joke without a datum.** Every funny line must be traceable to a computed value. Comparisons ("about six times the length of *In Search of Lost Time*") come from a **vetted `comparisons.json`** with sourced constants. No invented numbers.
30. **The humor lives in the register gap,** formal language about mundane truth, *never* in meme formats, slang ("touch grass," "beast mode," "vibe coder"), or emoji.
31. **Punch at the situation, never at the person.** You can tease the agent ("apologies: 1,204"). You can tease the *habit* ("began new work after 01:00, 63 occurrences"). You never tease skill, output quality, or employment.
32. **Banned vocabulary:** journey, unlock, unleash, supercharge, elevate, seamless, delve, tapestry, testament, game-changer, level up, dive in, "let's," "your coding story," "AI-powered," and superlatives without data ("incredible," "legendary"). Copy lint fails the build on these.
33. **Exclamation-mark budget: zero.** (One is allowed if it appears inside a counted quote.)
34. **No archetypes from vague rules.** If we label someone, the label states its evidence: *"Night operator (61% of flight time after 22:00)."*

| ❌ Slop | ✅ Ours |
|---|---|
| "🚀 Wow! You're a coding machine! 10M tokens!" | "10.2 million tokens recorded. Roughly six readings of *In Search of Lost Time*. Fewer madeleines." |
| "You're The Night Owl Architect 🦉" | "61% of flight time after 22:00. Conditions: dark, mostly clear." |
| "Your agent loved working with you!" | "Phrase 'You're absolutely right' recorded 1,204 times. The investigation takes no position." |
| "What a journey this year has been!" | "The investigation is closed. The recorder is returned to the crew." |

### 8.8 Determinism, privacy & performance as craft
35. **Same data, same plate.** The seed is `hash(aggregate stats)`, not the username, machine ID, or paths.
36. **Plate privacy contract:** no paths, project names, prompt text, or agent output on any exported image. Phrases come from an allowlist only. Project names appear as call-signs unless the user renames them locally.
37. **Zero network requests** after `npx` finishes installing, and that's verified in CI by running the report with networking disabled.
38. **First meaningful frame under 1s.** Total report weight under 1.5 MB, with fonts subset to used glyphs.

### 8.9 Release gates: the "slop audit"
Before shipping, every plate passes:
- **Swap test:** put another product's logo on it. If it still works, redesign.
- **Thumbnail test:** at 25% scale (about 270px wide), is the plate still recognizable and the one-liner still the focal point?
- **Grayscale test:** does meaning survive without orange?
- **Three-fingerprint test:** a reviewer scans for §2.1 fingerprints. Three or more fail the plate.
- **"Who made this?" test:** show the plate to five developers without context. Success is someone asking *"who designed this?"*

---

## 9. Shareability principles (applied)

1. **The plate is an object with a format:** a title block, sheet number, registration, date, and legend. Objects get kept, and kept things get posted.
2. **Each plate has three layers:** **texture** (the generative artifact, readable at a glance), **one-liner** (Probable Cause, readable in a second), **detail** (title block + legend + hidden inscription, readable on zoom). Each layer rewards a longer look.
3. **Specific and slightly self-deprecating** beats impressive. We choose the shared line by *distinctiveness × gentle embarrassment*, not by magnitude.
4. **Uniqueness without comparison:** the helicorder sheet, registration, and inscription are personal by construction. Belonging comes from the shared format.
5. **Pre-written caption, editable, in voice:** *"My 2026 flight recorder. Probable cause: optimism. (made locally with npx coauthored)"*. The tool mention is opt-out.
6. **Formats:** 4:5 (1080×1350) primary; 1200×630 OG; 9:16 story variant; **plot-ready SVG**; PDF report. Each comes with copyable, generated alt text.
7. **The easter egg drives replies:** "found my dead-wax line: `1,208 ESCAPES — A QUICK FIX PRIME CUT`."
8. **Later (not v1):** "formation flight" overlays, where two people locally combine their exported plate files into one comparative sheet. Still no server.

---

## 10. Open questions for the orchestrator / user

1. **Name:** go with `coauthored` now, or run a trademark check on `blameless` first?
2. **Phrase counting:** are we comfortable counting allowlisted phrases (e.g., "You're absolutely right," "quick fix," "please") in local logs? It's aggregate-only and never quoted, but it does read message text locally. It needs an explicit line on the custody form.
3. **Git opt-in:** should we scan local repos for `Co-authored-by:` agent trailers? It's the most on-brand stat, but it's a second data domain with its own consent line.
4. **Terminal-only mode:** how much of the experience must work with `--no-browser`? (Proposed: a typeset text report plus PNG/SVG export, with the seal replaced by a typed confirmation: `type RELEASE to begin read-out`.)
5. **Sound:** ship synthesized sound in v1 (off by default), or defer?

---

## 11. References

**Data journalism & data humanism**
- The Pudding: https://pudding.cool
- NYT Upshot, "You Draw It" (2015): https://www.nytimes.com/interactive/2015/05/28/upshot/you-draw-it-how-family-income-affects-childrens-college-chances.html
- Nadieh Bremer / Visual Cinnamon: https://www.visualcinnamon.com · *Data Sketches* (with Shirley Wu): https://www.datasketch.es
- Shirley Wu, *Film Flowers*: https://shirleywu.studio
- Nicholas Felton, Feltron Annual Reports: http://feltron.com
- Giorgia Lupi & Stefanie Posavec, *Dear Data*: http://www.dear-data.com · Lupi, *Data Humanism*: https://giorgialupi.com

**Aviation, spaceflight & instrumentation**
- ICAO Annex 13, Aircraft Accident and Incident Investigation, §3.1 (objective of the investigation)
- Flight recorder (International Orange, ULB 37.5 kHz): https://en.wikipedia.org/wiki/Flight_recorder
- Apollo Flight Journal: https://apollojournals.org (MET, speaker, and bracket conventions)
- USGS helicorder/webicorder displays: https://www.usgs.gov/programs/earthquake-hazards

**Print, music & design movements**
- ECM Records: https://www.ecmrecords.com
- Josef Müller-Brockmann, *Grid Systems in Graphic Design* (1981); *Musica Viva* posters
- Vinyl dead wax / runout etchings (George "Porky" Peckham; Elvis Costello, *This Year's Model*)
- Teenage Engineering: https://teenage.engineering

**Creative coding**
- Vera Molnár, *Interruptions* (1968–69), *(Des)Ordres* (1974): https://dam.org/museum/artists_ui/artists/molnar-vera/
- Georg Nees, *Schotter* (c. 1968)
- Sol LeWitt, Wall Drawings (instructions as artwork)
- Casey Reas, *Process Compendium* (2004–2010): https://reas.com
- Hershey vector fonts (A. V. Hershey, 1967)

**Fonts (all SIL OFL 1.1 unless noted)**
- D-DIN (Datto) · Courier Prime (Quote-Unquote Apps) · Redaction (Kaphar/Betts/Young/Mickel; https://www.redaction.us) · Newsreader (Production Type) · Archivo (Omnibus-Type) · Schibsted Grotesk · Fragment Mono · Departure Mono (Helena Zhang; https://departuremono.com, held in reserve) · Hershey fonts (freely redistributable with attribution; confirm notice before bundling)

**Shareability**
- Brewer, *Optimal Distinctiveness Theory* (1991) · Goffman, *The Presentation of Self in Everyday Life* (1959) · McAdams, narrative identity · Kahneman, peak–end rule
- Irrational Labs on Spotify Wrapped: https://irrationallabs.com

**Competitive landscape (observed 2026-12-03)**
- `agentwrapped` on npm (uploads an anonymized recap for a shareable link) · cursorwrapped.com · GitHub Unwrapped · `year-in-code`
