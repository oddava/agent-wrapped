# Coauthored 2026 — Production Brief (shared by every specialist)

Read this first. It is short on purpose. The orchestrator (creative director) owns synthesis; you own your discipline.

## NORTH STAR (revised after round 1 — this overrides anything below that conflicts)
Coauthored is **the developer equivalent of Spotify Wrapped**: an energetic, entertaining, story-driven annual celebration of someone's year with coding agents. It is **not** a museum exhibition, an annual report, a design-agency portfolio piece, abstract data art, or a philosophical essay about human–AI collaboration.

Round 1 failed in a specific, instructive way. All three directions became sophisticated and tasteful and wrong: dark or beige grounds, elegant serifs, tiny monospaced labels, hairlines, delicate generative marks, numbers shrunk to annotations, poetic or forensic copy. **That is also a predictable AI default.** Removing "AI slop" does NOT mean removing vibrant color, going minimal, using serif typography, choosing elegance over excitement, writing poetry, or filling screens with negative space.

The target reaction is: **"Holy shit, this is my year?"** Within seconds the viewer should feel something special is starting. They should keep watching even before the next stat. Several moments should make them want to screenshot or screen-record. At the end, something should feel made specifically for them.

How to get there:
- Emotions to produce: excitement, anticipation, curiosity, recognition, laughter, surprise, pride, occasional disbelief.
- Tease before you reveal. Build anticipation, then pay it off big. Numbers are the stars: huge, kinetic, theatrical, but not always centered text; and never shrunk into an annotation of an abstract visualization.
- Every strong moment gets its own visual concept and composition. Late-night coding should feel completely different from orchestrating nine agents, yet both clearly belong to one universe. The viewer should regularly wonder what happens next. No ten variations of one layout.
- Think motion graphics, music video, game celebration, title sequence and creative coding, not components with CSS entrance animations. Expressive typography, dramatic scale shifts, transformations, rhythmic compositions, playful graphic elements, illustration, layered collage, data-driven spectacle.
- Music drives energy. Visual hits land on musical accents. Reveals are musically earned. The music must be something people would willingly listen to.
- Voice: witty, specific, playful, occasionally absurd, sometimes sincere. The user is the protagonist; we celebrate their year, we don't explain their data. Not forced Gen-Z slang, not sterile reporting, not poetry.
- Sophistication comes from execution: timing, craft, choreography, polish.

**Constraints are requirements, not creative objectives.** Privacy, accessibility and factual honesty are non-negotiable. But small bundles, zero dependencies and from-scratch engines are not achievements in themselves. Use high-quality libraries, tools and properly licensed assets whenever they meaningfully improve the experience: e.g. three.js, PixiJS, OGL, Motion, anime.js, Lottie/Rive runtimes, Tone.js, CC0 samples. Verify license and CSP compatibility (see `production/engineering/ENGINEERING.md`; GSAP's license and regl's runtime codegen were the only verified blockers so far). Don't rule out a whole category of tools prematurely.

## The product
`coauthored` (`npx coauthored`) is a privacy-first, local-only, Spotify-Wrapped-style annual retrospective for developers who code with AI agents (Claude Code, Codex CLI, OpenCode, Gemini CLI, Cursor, Cline/Roo, Pi, Aider). A Node CLI reads **metadata only** from local agent logs, builds a sanitized `WrappedReport` JSON, and serves a React 19 + Vite story UI on `127.0.0.1`. A static demo build shows five fictional profiles.

The ingestion, analytics, privacy and server layers are solid and tested (48 passing tests). **The creative layer is the problem.** The current UI (`src/web/`) is a competent but generic Wrapped imitation: acid-lime on cobalt/pink color worlds, giant centered numbers, decorative pills, glowing EKG, a flower persona card, Joy-Division-ridge share card, and forced Gen-Z copy ("Bestie, what bug had you in a chokehold?", "In this economy?", "Be so for real right now"). The original spec (`docs/PRODUCT_SPEC.md`, "Flight Recorder") proposed a very different identity that was never built. Neither is sacred.

Mission: turn this into an interactive audiovisual production people look forward to, share voluntarily, and return to next year. Quality bar: the best Spotify Wrapped years, Apple product films, award-winning interactive storytelling, title-sequence and motion studios — met through craftsmanship, not imitation.

## Where things are
- Data contract: `src/report/types.ts` (`WrappedReport`). **Read it.** Highlights that are genuine creative material:
  - `helicorder.days[]`: every active day × 48 half-hour buckets (0..1) + events — the shape of the year, minute by minute.
  - `mainEvent.ekgBuckets[]`: per-minute intensity + dominant tool family + compactions + subagent deltas of their biggest session; `cvrTranscript` (metadata-only timeline lines).
  - `rhythm`: 24h distribution, peak minute, chronotype, 7×24 grid, longest night, streaks/exhales, weekend contrast.
  - `craft`: tool-family mix, read:edit ratio, bounce-back/nemesis tool, "leash length" (autonomous run length), pilot split.
  - `delegation`: subagent orchestra (max concurrent), compaction "cliff diving", parallelism factor, unattended hours.
  - `evolution`: weekly model-family shares (model river), migration week, harness loyalty, turning point.
  - `scale`: tokens written/read/cache, book anchors, cache mastery, API-equivalent (estimated, sensitive).
  - `archetype` (12 ids × chronotype), `findings`, `probableCause`, `winks`, `shareableStats`, `statsSeedHex` (deterministic seed), `deadWaxInscription`.
- Synthetic fixtures (real report shapes, fictional people): `production/fixtures/{night-owl,polyglot,starter,specialist,partial}.json`. `starter` and `partial` are sparse; use them to stress your ideas.
- Narrative/analytics logic: `src/analytics/*.ts` (insights, archetypes, helicorder, fdr), story copy: `src/web/story/model.ts`.
- Existing screenshots of the current UI: `.playwright-artifacts/wrapped-preview/*.png`.
- Prior research (useful, not binding): `docs/research/01..04*.md`.

## Hard constraints (non-negotiable)
1. **Privacy.** Metadata only. Never read prompt/code content. No runtime network requests of any kind: no CDNs, no external fonts, no telemetry, no remote audio. Every asset ships bundled. Share outputs must not leak dates/costs/paths/project names by default. If a creative idea conflicts with privacy, redesign the idea.
2. **Served-page CSP** (see `src/cli/server.ts`): `default-src 'self'; script-src 'self'; style-src 'self'; style-src-attr 'none'; connect-src 'self'; img-src 'self' data: blob:; font-src 'self'; worker-src 'none'; media-src 'none'; object-src 'none'`. Implications: no inline `<script>`/`<style>` in served HTML, no `eval`, no `<audio>`/`<video>` elements with src (Web Audio via `fetch` + `decodeAudioData` or synthesis is fine), no Web Workers. Setting styles via JS/CSSOM is fine. Changing the CSP is possible only with a strong, privacy-neutral justification.
3. **Licensing.** Every font, sample, library must be permissively licensed for redistribution in an MIT npm package (OFL, MIT, Apache-2.0, CC0, BSD). Record provenance. Publicly accessible ≠ reusable.
4. **Honesty.** Never fabricate insights or imply unsupported causation. Estimates stay marked as estimates. Absent data is hidden, never shown as 0. Humor is playful interpretation, never psychological assessment. Existing copy lint: `src/report/copy-lint.ts` (bans slop vocabulary like journey/unlock/elevate/delve, population claims like "top X%", outcome claims like "bugs fixed", mental-state claims).
5. **Accessibility & resilience.** Works without sound. Respects `prefers-reduced-motion` with dignity (not a broken version). Keyboard navigable. Mobile (390px) and desktop. Pause, back, skip, replay must never break audio/visual sync.
6. **Web libraries** are bundled into the prebuilt UI as devDependencies (the CLI keeps zero runtime npm deps). Small, well-maintained, permissively licensed libraries are allowed when they earn their place.

## Taste rules
Reject default aesthetics in both directions. The generic-AI-UI default: purposeless gradients, glows, pills, card grids, glassmorphism, predictable centered layouts, the same entrance animation everywhere, fonts chosen without reason, "vibe"/"flex"/"bestie" copy. The generic-"tasteful"-AI default: dark ground, elegant serif, tiny mono labels, hairlines, delicate generative marks, vast negative space, poetic captions. None of these are banned as techniques; all are banned as defaults. Every element must earn its existence. Motion and composition are designed together. Scenes should transform into one another, not fade to blank. Randomness is not a substitute for design: generative output must stay art-directed on sparse and extreme data. (The copy lint bans exclamation marks and emoji in report copy; energy must come from craft, not punctuation.)

## Working agreements
- **Stay in your lane's directories.** Do not edit `src/`, `test/`, `package.json` or lockfiles unless your brief explicitly says so. Write only under the paths your brief assigns.
- Prototypes: run a dev server from the repo root with `npx vite --config vite.config.ts --port <your port> --strictPort` and open `http://localhost:<port>/prototypes/<your-dir>/index.html`. Fixtures are then at `/production/fixtures/<profile>.json`. Do not leave servers running when you finish.
- Playwright (`playwright` package with a local Chromium and ffmpeg) is installed. Use it to screenshot, capture frame sequences, and record videos (`recordVideo`). Evaluate motion in actual playback, not only in code.
- Fonts or other assets for prototypes: download them into your own prototype folder (fetching at dev time is fine) and record license and source in your notes.
- Research: use web search and fetch. Cite real URLs. **Mark each claim as Verified (you saw it in a source or ran it) or Assumed.** No performative link-dumps. Each reference should answer: what makes it exceptional, which principle, how it handles attention/emotion/rhythm, and what we can adapt originally.
- Be honest in your final report: what works, what doesn't, what you didn't get to.
