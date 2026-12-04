# Coauthors: character prototypes

- `cast.js`: the character library. `agent(id, opts)` returns layered SVG. Every part is a `<g data-part>`: squash, lean, legs, arm-back, body (Todo: slab-1..3), crest, face (eyes, mouth), arm-front, acc. Options: x, y, s, flip, expr, mouth, lean, sx/sy (squash), armL/armR (raise in degrees), legL/legR (lift), hop, look, view ('front'|'3q'), colorway, acc[], silhouette, wobble, t.
- `kit.js`: graphic system (type helpers, riso grain filter, sticker filter, rail, exact-count cells, Dela numerals as real outlines).
- `frames.js`, `sheets.js`: campaign frames and model sheets. `motion.js`: time-pure motion tests (renderAt(test, t)).
- Serve: `npx vite --config vite.config.ts --port 5341 --strictPort --bypass-lock` from the repo root.
  - View a frame: `/prototypes/round2-characters/view.html?v=b-reveal`
  - Live motion: `/prototypes/round2-characters/motion.html?play=reaction` (or `idle`)
- Render stills: `node prototypes/round2-characters/render.mjs <outDir> <view...>`
- Record MP4: `AUDIO=production/round2/music/double-take.wav node record.mjs <idle|reaction> <out.mp4> 24`
- Export SVGs: `node export-svg.mjs <outDir>`

CSP note: frames use inline SVG `style` attributes for font variations. In the served product, set them through CSSOM or use classes (style-src-attr is 'none').

## Pass 2
- `scenes.js`: staged set pieces as time-pure functions of cue time: `squash` (0–8 s), `reveal` (11.5–16 s), `night` (20–26 s, one light source). Each renders at 16:9 or 9:16 from W/H.
- `boards.js`: staging boards (`board-<name>`, `board-<name>-v`). Render them with `render.mjs`.
- Live scene playback: `motion.html?play=night` (also `squash`, `reveal2`). Record with `record.mjs night|squash|reveal2`.
- `CHANGES.md`: the cast.js changelog for the motion director.
- Pages now run under the product CSP; `render.mjs` prints any violations.
- Don't edit modules while `record.mjs` is running: a Vite hot reload aborts the capture.
