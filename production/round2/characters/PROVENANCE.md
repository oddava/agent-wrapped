# Provenance: Coauthors characters

## Generated concept sketches, batch K (sketch input only; nothing ships as-is)

Generated 2026-12-03 by the Codex built-in image generation tool (operator: GPT 6.2 Sol), under the characters art director's spec in IMAGEGEN-REQUESTS.md. The run hit the Codex usage limit before writing provenance; this entry was added by the orchestrator. Usage terms: same as documented in production/round2/art/PROVENANCE.md (OpenAI terms on output ownership).

| Request | Files | Prompt |
| --- | --- | --- |
| K1 | imagegen/K1/v1.png, v2.png, v3.png | imagegen/K1/prompt.txt |
| K2-BASH | imagegen/K2-BASH/v1.png, v2.png, v3.png | imagegen/K2-BASH/prompt.txt |
| K2-CURL | imagegen/K2-CURL/v1.png, v2.png, v3.png | imagegen/K2-CURL/prompt.txt |
| K2-FORK | imagegen/K2-FORK/v1.png, v2.png, v3.png | imagegen/K2-FORK/prompt.txt |
| K2-GREP | imagegen/K2-GREP/v1.png, v2.png, v3.png | imagegen/K2-GREP/prompt.txt |
| K2-PATCH | imagegen/K2-PATCH/v1.png, v2.png, v3.png | imagegen/K2-PATCH/prompt.txt |
| K2-TODO | imagegen/K2-TODO/v1.png, v2.png, v3.png | imagegen/K2-TODO/prompt.txt |
| K3-BASH | imagegen/K3-BASH/v1.png, v2.png, v3.png | imagegen/K3-BASH/prompt.txt |
| K5-FORK | imagegen/K5-FORK/v1.png, v2.png, v3.png | imagegen/K5-FORK/prompt.txt |

Not generated (run stopped at usage limit): K3-FORK, K4 ensemble. Codex resets 2026-12-04 02:09.

## Vector characters, frames, sheets, motion (original work)
All character designs, SVG files (`svg/`), frames (`frames/`), model sheets (`sheets/`) and motion tests (`motion/`) are original vector work, built in code (`prototypes/round2-characters/cast.js`, `kit.js`, `frames.js`, `sheets.js`, `motion.js`) by the characters art director on 2026-12-03. No generated pixels are used in them. The batch K images were looked at as sketch input only. What came from them: the toy-photo test (K5-FORK) confirmed FORK holds up as a physical object, and it prompted rounder "nub" arms and slightly larger eyes in the revision pass.

## Fonts (bundled in prototypes/round2-characters/fonts/, licence files alongside)
| Font | Licence | Source |
| --- | --- | --- |
| Dela Gothic One | SIL OFL 1.1 (`OFL-DelaGothic.txt`) | copied from production/round2/art/fonts (originally google/fonts `ofl/delagothicone`) |
| Archivo (variable, wdth 62–125, wght 100–900) | SIL OFL 1.1 (`OFL-Archivo.txt`), © 2020 The Archivo Project Authors | https://github.com/google/fonts/tree/main/ofl/archivo (downloaded 2026-12-03) |
| Martian Mono (variable) | SIL OFL 1.1 (`OFL-MartianMono.txt`) | copied from production/round2/art/fonts |
| DotGothic16 | SIL OFL 1.1 (`OFL-DotGothic16.txt`) | https://github.com/google/fonts/tree/main/ofl/dotgothic16 (downloaded 2026-12-03; bundled for future pixel-kana captions, not used in the current frames) |

`glyphs-dela.js` holds Dela Gothic One numeral outlines extracted with fontTools. It is a derivative of an OFL font, so it ships under OFL alongside the font. The Reserved Font Name is not used for it.

## Audio in motion tests
`motion/*.mp4` use `production/round2/music/double-take.wav` (original cue by the round-2 music producer; see production/round2/music/PROVENANCE.md). Idle loop: 0.0–8.0 s. Reaction: 10.0–18.0 s, so the ≈ 994 hit lands on the cue's 12.0 s reveal.

## Third-party reference images (comparison sheet only, not shipped)
`contact/comparison-sheet.png` places research frames from `production/round2/research/frames/` (Duolingo YIR 2023, Oshi no Ko OP, Spotify Wrapped 2022) next to our frames for internal critique. Those frames belong to their owners. They are used here only for internal comparison and must not ship or be published.

## Pass 2 (2026-12-03)
The staging boards (`boards/`), the rig sheet (`sheets/rig-extremes.png`), the redesigned characters (`svg/`, regenerated) and motion tests 03–05 are original vector work built in code (`scenes.js`, `boards.js`, `cast.js` v2). They use no generated or third-party imagery. The motion tests use the same Double Take cue (03: 20.0–26.0 s, 04: 0.0–8.0 s, 05: 11.5–16.0 s). `contact/contact-sheet-pass2.png` shows pass-1 renders next to pass-2 renders.

## Pass 3 (2026-12-04)
`pass3/` (close-ups, impact frames, squash depth, cube, night drawings, close-up rig), `contact/contact-sheet-pass3.png`, the regenerated `svg/`, the boards and `motion/03-night-0358-lit.mp4` are original vector work built in code (`cast.js` v3, `objects.js`, `pass3.js`). They use no generated or third-party imagery. The contact sheet places frames from `production/round2/proof/v1/keyframes/` (our own proof) next to the new drawings.

## Pass 4 (2026-12-04)
`pass4/`, `contact/contact-sheet-pass4.png` and the regenerated `svg/` are original vector work built in code (`cast.js` v4, `pass4.js`). They use no generated or third-party imagery. The contact sheet compares them against our own proof v2 keyframes (`production/round2/proof/v2/keyframes/`).
