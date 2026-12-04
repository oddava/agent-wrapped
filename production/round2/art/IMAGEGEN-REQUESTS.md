# Image-generation requests — Coauthored 2026, round 2 art (art director: design sub-agent)

Status: READY TO ROUTE. Batch 1 = Route A "OVERPRINT" plates (highest value). Batch 2 = Route B "CO-OP" key art. Route C "TEXT MODE" needs no generated imagery (all glyph-built).

## Why plates, not finished pictures
Every generated image is delivered as a **single-ink plate**: pure black artwork on pure white, no grey wash, no colour. The art department then separates, thresholds, halftones and prints each plate as a riso ink layer (fluorescent pink, yellow, blue, black) with misregistration. That is the consistency mechanism: one drawing hand + one print process = one campaign, regardless of which model drew it. Never ask the model for colour, gradients, glow, neon, or "digital art" finish.

## Consistency rules (apply to EVERY request in a batch)
1. **One hand.** Batch 1: thick brush-pen and sumi-ink drawing, confident single-pass strokes, dry-brush breaks at stroke ends, 8–40 px stroke weight at 2048 px, no hatching finer than 6 px, no sketch lines. Think 1980s–90s punk/skate gig-flyer illustrator meets Japanese manga ink, not children's book, not vector clip-art.
2. **Pure black on pure white.** #000 on #FFF, no grey, no anti-aliased haze, no paper texture, no shadows, no signature, no text, no watermark, no frame/border.
3. **Isolated subject**, generous white margin (≥ 8 % each side), so it can be die-cut as a sticker or dropped onto a flood colour.
4. **Graphic, not realistic, not cute.** Exaggerated perspective and scale; heavy blacks; swagger. No faces with eyes unless requested; no mascots; no robots; no glowing screens; no brand logos; no real keyboard brand marks.
5. **Size:** 2048 × 2048 PNG unless stated. Deliver 3 variants per request; we pick one.
6. **Legal:** must be generated fresh (no style-of named living artists), usable commercially, redistributable as part of an MIT npm package. Record the model, date and prompt in `production/round2/art/PROVENANCE.md`.

---

## Batch 1 — Route A "OVERPRINT" (riso zine / sticker-bomb)

### A1 · Squeeze (opening "Compacting 2026…")
- **Subject:** two gloved/ bare human hands seen from the front, squeezing a thick stack of paper sheets (a ream, a hundred-page printout) inward from left and right so the stack buckles into an accordion; a few sheets fly out of the top.
- **Composition:** hands enter from frame left and frame right edges, wrists cropped by the frame, the buckled stack in the middle occupying the central 40 %. Low angle, strong foreshortening, the knuckles huge.
- **Use:** opening frame plate; the hands become riso blue, the paper stack knocked out white, "2026" printed inside the squeeze.
- **Size:** 3072 × 1536 (2:1) — wide.

### A2 · Enter key (start gesture / "edition of one")
- **Subject:** one oversized mechanical keyboard keycap, the long "Enter/Return" shape with a hooked ↵ arrow legend, being struck by a single index finger from above, with 3–5 bold impact strokes radiating from the contact point.
- **Composition:** 3/4 top view, keycap fills 70 % of frame, finger enters from top-right corner.
- **Use:** halftoned sticker in opening/end card.

### A3 · Alarm clock at 3:58 (cliffhanger "We need to talk about 03:58")
- **Subject:** a classic twin-bell wind-up alarm clock, hands EXACTLY at 3:58 (hour hand just before 4, minute hand two ticks before 12), the bells mid-ring with chunky vibration strokes; one leg lifted off the ground as if it's jumping.
- **Composition:** clock tilted ~12°, centered, filling 75 % height. Dial numerals: none (only tick marks) so we can overprint our own type.
- **Use:** cliffhanger frame plate, printed in yellow over a blue/pink night flood.

### A4 · Crescent + late-night desk (night chapter, later)
- **Subject:** a big brush-ink crescent moon hooked over the top edge of an open laptop lid seen from behind; the lid is plastered with blank die-cut stickers (blank shapes: circles, stars, rounded rectangles, no text).
- **Composition:** laptop from behind, lower half of frame, moon dominating upper right.
- **Use:** night chapter opener; stickers get our own type later.

### A5 · Halftone-ready photographic plates (no drawing hand; same B/W rule)
- High-contrast black-and-white **photograph-style** images, hard flash, deep blacks, for halftone conversion: (a) a crumpled paper ball on a flat surface, (b) a stack of 9 identical ceramic coffee mugs from above, (c) a single human hand holding a conductor's baton raised mid-gesture, against white.
- Size 2048 × 2048 each; neutral, no props, no text.

---

## Batch 2 — Route B "CO-OP" (game key art / broadcast package)

Rules for batch 2 differ: **cel-shaded flat colour allowed**, but ONLY from this palette: signal red #FF2B1C, sun yellow #FFD21F, ink black #0E0E10, paper white #FFFFFF, ultraviolet #5B21FF. Hard 2-step cel shading (base + one shadow tone, shadow = base darkened, no gradients), 6–10 px black ink outline at 2048 px, no glow, no lens flare, no 3D render sheen, no text.

### B1 · The conductor (cliffhanger / orchestra chapter)
- **Subject:** a figure seen from directly behind at hip height, both arms raised, baton in right hand, hoodie silhouette, facing nine rectangular floating panels arranged in a loose 3 × 3 arc like orchestra sections; each panel is a flat colour block (no UI, no text).
- **Composition:** figure lower-left third, cropped at hip; panels fill upper two-thirds, dramatic upward perspective; ink speed lines behind the arms.
- **Use:** orchestra chapter key art (T2 / later chapter). 3072 × 1728 (16:9).

### B2 · The Y key (permission prompt as a game "press" moment)
- **Subject:** a single chunky keycap with a bold "Y" legend, mid-press, sunk 20 % into its switch, with comic impact star behind it.
- **Composition:** front 3/4, keycap 60 % of frame, isolated on white.
- **Size:** 2048 × 2048.

---

## Routing note
Deliver files into `production/round2/art/imagegen/<request-id>/` with the exact prompt used in a sibling `.txt`. Art department will separate/threshold/halftone; do not post-process.

---

## Batch 3 — Route A follow-ups (same hand, same rules as batch 1; requested after integrating A1/A3)

### A1b · Squeeze with an open gap (fixes the opening's weakest point)
- Same two hands, same pose and drawing hand as **A1 v1**, but **nothing between them**: a clean empty gap of ~45 % frame width between the knuckles, no paper stack, no flying sheets. Fingertips curl inward toward the gap as if gripping an invisible block. We place the typographic "2026" into the gap. 3072 × 1536.

### A6 · Tear-off calendar strip (night chapter, 21:49 → 03:58)
- A vertical strip of seven tear-off calendar/ticket stubs joined by perforations, the bottom stub half-torn and curling away; stubs are blank (no text). Brush-ink, same hand. 1536 × 3072.

### A7 · Sticker sheet (orchestra chapter, 1,397 subagents)
- A die-cut sticker sheet seen from above, 9 × 9 grid of identical blank round stickers, three already peeled off (empty holes), one half-peeled with a curling edge. Same hand. 2048 × 2048.
