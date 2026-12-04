# Direction C — "co:authored" (Duet) prototype

Run from the repo root:

    npx vite --config vite.config.ts --port 5313 --strictPort
    open http://localhost:5313/prototypes/c-duet/index.html?profile=night-owl

Profiles: `night-owl` (default), `starter`, `specialist`, `polyglot`, `partial`.
Keys: → / Space next scene · ← previous · P pause · M sound · S save plate · R replay. Clicking the stage advances.
Debug params: `&scene=<id>&t=<s>` holds a scene; `&paused=1`; `&rm=1` forces reduced motion. `window.duet` exposes `go/seek/pause/play/plateDataUrl` for capture scripts.

Stack: vanilla JS + Canvas 2D + DOM text, with no libraries. Sound is synthesised with Web Audio (no audio files). The page has no inline script or style in the HTML; styles set through the CSSOM only, which is compatible with the served CSP.

## Fonts (bundled, OFL 1.1)
| File | Family | Source | License |
|---|---|---|---|
| fonts/Newsreader.ttf, fonts/Newsreader-Italic.ttf | Newsreader (variable opsz, wght), Production Type | github.com/google/fonts/tree/main/ofl/newsreader (fetched 2026-12-03) | SIL OFL 1.1, fonts/Newsreader-OFL.txt |
| fonts/IBMPlexMono-Regular.ttf, fonts/IBMPlexMono-Medium.ttf | IBM Plex Mono, IBM Corp. | github.com/google/fonts/tree/main/ofl/ibmplexmono (fetched 2026-12-03) | SIL OFL 1.1, fonts/IBMPlexMono-OFL.txt (Reserved Font Name "Plex": rename if modified) |

The fonts are fetched at dev time only; at runtime they load from this folder.
