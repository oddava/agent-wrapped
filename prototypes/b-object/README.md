# Prototype B · The Loom

Vanilla ES modules + Canvas2D. No libraries, no network beyond the local fixture fetch.
External `style.css` and module script only (no inline script/style), so it is compatible with the served-page CSP.

Run from the repo root:

```
npx vite --config vite.config.ts --port 5312 --strictPort
# if another lane's Vite holds the project lock: add --bypass-lock
open http://localhost:5312/prototypes/b-object/index.html?profile=night-owl
```

Query params: `profile=night-owl|polyglot|starter|specialist|partial`, `auto` (auto-advance, used for the video),
`scene=<id>` (jump), `speed=<n>`, `reduced` (force reduced motion).

Keys: → / Space / Enter next · ← back · R replay scene · S save the PNG · M sound (synthesised, off by default).
Click/tap: right three quarters = next, left quarter = back.

## Files
- `js/cloth.js` — WrappedReport → woven cloth (deterministic pixel buffer, label, marks). The data→structure mapping lives here.
- `js/draw.js` — loom, warp, shuttles, fringe, label sewing, pre-loom scenes (spools, punched cards).
- `js/share.js` — the finished 1080×1350 artifact. Seeded from `statsSeedHex`; `tools/share.mjs` checks byte-identical output across renders and reloads.
- `js/copy.js` — narrative lines (every number from the report; absent data hides its line).
- `js/main.js` — scene list, state-as-a-function-of-(scene, progress), camera, captions, input.
- `js/label-font.js` — 5×7 bitmap alphabet for the woven label (drawn, not a font file).
- `js/audio.js` — Web Audio synthesis (beater clack, reveal chime). No samples.
- `tools/` — Playwright capture scripts (shots, video, share artifacts + determinism, reduced-motion check).

## Fonts (bundled in `fonts/`, fetched once at dev time from github.com/google/fonts)
| Face | File | License | Source |
|---|---|---|---|
| Newsreader (Production Type) | `Newsreader-VF.ttf`, `Newsreader-Italic-VF.ttf` | SIL OFL 1.1 (`OFL-Newsreader.txt`) | google/fonts `ofl/newsreader` |
| IBM Plex Mono | `IBMPlexMono-Regular.ttf`, `IBMPlexMono-Medium.ttf` | SIL OFL 1.1, Reserved Font Name "Plex" (`OFL-IBMPlexMono.txt`) | google/fonts `ofl/ibmplexmono` |

OFL permits bundling in an MIT npm package; the Reserved Font Name only matters if we modify/subset and rename — a production subset would need a different family name.
