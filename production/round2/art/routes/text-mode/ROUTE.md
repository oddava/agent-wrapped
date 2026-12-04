# Route C — TEXT MODE

**Concept.** Everything you see is made of characters, the medium you and your agents actually work in. Pictures, numerals, the moon: all built from monospace cells,, like ANSI art at poster scale. The data is literally the texture: the opening's background field is the night-owl's real helicorder (335 days × 48 half-hours) rendered as glyph density. The ≈ 994 is built from (almost) exactly 994 `h` cells. The night's clock is drawn in the braille dots that agent spinners use. A Swiss poster made in a terminal, not UI cosplay: no window chrome.

**Palette logic.** An invented syntax theme where each chapter floods the screen in one token colour: string tangerine (opening), keyword magenta (reveal), night indigo (late night), with number-yellow, ink and paper as constants. Inverse video (ink block, coloured glyph) is the emphasis device, like a selection.

**Type.** Martian Mono (OFL), variable width 75–112.5: the width axis *is* the compaction (cells near the squeeze narrow to 75). Custom block and braille glyphs are drawn procedurally (Martian Mono lacks them), so the system owns its pixel alphabet.

**Image-making.** `prototypes/round2-art/tools/route_c.py`: luminance → glyph ramp (` .·:;=+x*#%@`), masks rasterised at cell resolution, cell-count tuning, glyph extrusions (figlet "3D" shadows as darker blocks), braille 2×4 sub-cell rendering for higher-res numerals. No image generation needed.

**Motifs.** The block cursor. The three-dot ellipsis as cells. Inverse-video selection. Extruded figlet numerals. Status bar as a full-bleed band. `//` comments as the voice of the follow-up line.

**How it moves.** Everything is cells changing state, so motion is typing, scrolling, decoding and re-sorting: the year field scrolls and compresses column by column (bars 1–4); bar 5 hit = whole grid inverts; "Higher." = cells re-sort upward like a rising level meter; bar 7 = 994 h-cells flip on in a diagonal wipe and the extrusion drops a beat later. Transition: digits decode through random glyphs into 21:49, then spin like a spinner to 03:58.

**How it sounds.** Double Take: the FM-keys hook is the sound of typing; each cell flip can tick on the 16ths.

**Scale.** Late night: helicorder field lights up only after 21:00. Orchestra: nine terminal columns scrolling in parallel, 1,397 as a scrolling log. Craft: tool mix as a glyph bar chart. Scale: 35 *War and Peace* as one page of text set in glyph density. Longest session: a single 6 h line. Identity card: a seeded ASCII portrait made from the user's own 7×24 grid.

Files: four frames here; sources `prototypes/round2-art/`; provenance `../../PROVENANCE.md`.
