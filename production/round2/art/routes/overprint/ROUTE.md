# Route A — OVERPRINT

**Concept.** Your year, printed in an edition of one. Coauthored is a riso print shop that runs your 2026 through the drum: hand-cut numerals, brush-ink drawings, stickers, tape and torn receipts. The developer vernacular arrives as printed matter. The `/compact` status line becomes a thermal receipt. The ellipsis becomes three sticker dots, and the same dots return as the colon of 03:58. Nothing glows; it is all ink on paper.

**Palette logic.** Four real riso drums (Fluorescent Pink, Yellow, Blue, Black) on bright stock. Colours are never picked, only overprinted: pink and yellow make orange-red, blue and yellow make green, pink plus a blue screen makes violet. A chapter change is a drum change:

- Opening: pink flood.
- Reveal: blue flood, with the number knocked out and printed pink. A yellow screen turns its foot orange.
- Night: violet, with yellow digits and the yellow clock.

Misregistration of 2–6 px per plate is the signature.

**Type.** Bricolage Grotesque (OFL), ExtraBold at width 75, set enormous and cropped. Contours are roughened into cut-paper edges. Space Mono Bold for receipts only. The ≈ is drawn as two brush waves, never the font glyph.

**Image-making.** A Python riso compositor (`tools/riso.py`) builds every frame from per-ink coverage plates: halftone, drum texture, dropouts, paper. Plates are exported to `plates/` so motion can move them independently. The brush-ink drawings come from image generation in one consistent hand (A1 squeezing hands, A3 jumping alarm clock, A4 moon over a laptop), printed through the same process.

**Motifs.** The three dots (ellipsis, colon, bullet). Stickers with contact shadows. Tape carrying the label word. A torn note for the punchline. The accordion fold as compaction.

**How it moves.** Plates slide in and out of register on the beat. The number lands as four separate ink hits across the bar-7 subdivisions, then snaps into register. The hands squeeze on bars 1–4 and the year folds; on bar 5 the sheet unfolds. Paper never fades; it is torn, flipped or overprinted.

**How it sounds.** Double Take or Pocket Change. Drum hits are drum changes.

**Scale to the full film.**

- Late night: the violet drum.
- Orchestra: nine stickers slapped in rhythm, then 1,397 as a sticker sheet.
- Craft: stacked overprint bars.
- Model loyalty: three inks, one per model.
- Scale: a halftoned stack of 35 *War and Peace*.
- Longest session: a receipt that keeps printing.
- Identity card: a printable riso poster seeded by `statsSeedHex`.

Sources: `prototypes/round2-art/`. Provenance: `../../PROVENANCE.md`.
