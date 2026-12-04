# cast.js / kit.js changes (for the motion director)

The API is additive. Nothing was renamed or removed. Old calls still work, but the redesigned characters (TODO, GREP, CURL, FORK) look different and keep their existing anchors (origin = ground point between the feet).

## v4 · pass 4 (2026-12-04): night relight, high camera, switching off, PATCH in the 9, perching

### Lighting
| Option | What it does |
| --- | --- |
| `lit: { angle, k, shadow }` | One key light, drawn as two flat tones per part. The agent keeps its FULL drum colour on the lit side; the far side is ONE flat navy shape (`NIGHT_SHADOW` `#272B66` by default). There is no multiply and no tint, so TODO stays yellow and PATCH stays pink. |

- `angle` is the screen-space direction from the agent toward the light, in degrees (0 = right, −90 = up). Compute it from the clock's position for each agent. Flip and lean are accounted for internally.
- `k` is the lit fraction: 1 = all lit, 0 = fully in shadow (switched off).
- Body: the lit body is scaled from the edge facing the light, inside the navy silhouette, so the silhouette never changes.
- Arms: an arm facing away from the light goes navy.
- Crest: the crest goes navy when it sits on the far side.
- Eyes keep their colour; override them with `eyeColor`.
- FORK: pass `lit.shadow: '#0A0A12'` (a near-black deeper than ink) and a black colourway with yellow eyes, so its lit side isn't darker than its shadow.

### Other new options
| Option | What it does |
| --- | --- |
| `contact: colour` | A flat contact-shadow ellipse under the feet, offset away from the light. **Use this instead of mirrored cast shadows**: the mirrored FORK silhouette read as an upside-down FORK in v2. |
| `cam: 'high'` | A high-camera drawing (about 30° down). Seated feet become boots splayed in a V and pointing at the viewer, with no inner detail, so they never read as wheels or hubcaps. |
| `perch: true` | Sitting on an edge, such as a grid row. The origin is the ledge line, the body sits on it, and the legs hang in front of the ledge. `legL` / `legR` swing the legs (deg). |
| `eyesOnly: true` | Draws only the eyes, for FORK in the dark. `eyeColor` sets their colour. It works with `turn`, `look` and `sit`. |
| `eyeColor` | Overrides any eye colour. |

### New expressions
- `indignant`: angled bars with a `pout` mouth, for PATCH trapped in the 9 (cramped, not distressed).
- `pout`: the new mouth.

### New exports
- `SWITCH_OFF[id]`: 4 drawings per agent of falling asleep as the hours pass.
  - Eyes go spinner → half → lines → lines; the body settles; each agent's signature droops (antenna, plaster, nose, slabs, curl).
  - Each drawing carries `litK` (.8 → .6 → .32 → 0); pass it as `lit.k`.
  - Order used in the boards: TODO, PATCH, GREP, BASH (one per hour). FORK never switches off.
- `FORK_DARK`: lit → glance (`side` eyes) → eyes only (yellow) → blink.
- `FORK_TURN` combined with `eyesOnly: true` gives the turn to camera in the dark; only the eyes move.
- `CAST[id].box`: the body's extents (the lighting uses it).
- `NIGHT_SHADOW`.

### Reference
The Dela 9's counter, measured from the outline in font units: centre (421.5, 467), rx 140.5, ry 81, i.e. x 281..562, y 386..548. Use it to clip PATCH into the counter: screen centre = glyphX + 421.5·k, base − 467·k, with k = size / 1000.

### New views (`pass4.js`, rendered to `production/round2/characters/pass4/`)
| View | Files |
| --- | --- |
| Relit night, high camera | `night-relit-21.49-all-awake`, `night-relit-00.41-two-off`, `night-relit-03.58-only-fork`, `night-relit-9x16-00.41` |
| Lights out and the end | `night-24.0-lights-out`, `night-24.5-fork-turns-in-the-dark`, `night-26.0-final-frame` (cursor + line + mark) |
| Sheets | `switch-off-sheet`, `seated-high-camera-set` |
| PATCH in the 9 | `patch-trapped-in-9-a / -b-push / -c-glare` |
| "Our turn." in depth | `our-turn-depth-4.0`, `our-turn-depth-4.5-blink` (GREP huge in the foreground; FORK, TODO, BASH and PATCH stepping back with contact shadows) |
| The quiz | `quiz-crew-perched-on-rows` (200 cells lit) |

## v3 · pass 3 (2026-12-04): close-ups, impact, squash depth, night

### New agent() options
| Option | What it does |
| --- | --- |
| `cu: true` | Close-up detail for shots where a character is at least 45% of frame height. Adds a cel side-shade (a shade crescent on the left; the silhouette is unchanged), a small vinyl-toy tampo mark and a sole tint on seated feet. Use it only when large. |
| `droop` (px) | BASH: the nose sags (deflated). |
| `stretch` (px) | BASH: a clean tapered stretch backward along the motion. The notch is kept and the point leads. It replaces the pass-2 smear, which read as a blob. |

### Changed: `sit` is now a true seated silhouette
The body rests on the ground line and the feet stick forward, soles to camera (two ink ovals drawn in front of the body). Calls are unchanged.

### New expressions and mouths
- `blinkHalf`: the in-between of a 2-drawing blink (`blinkHalf` → `blink`).
- `crushed`: flattened, tilted bars, for the "So close." face.
- `snap`: 44-unit bars, the snap-awake eyes.
- `side`: eyes slid to one side.
- Mouths: `pinch` and `tremble` (`crushed` uses `tremble` by default).

### New poses: `POSES` / `pose(name)`
| Group | Poses | Notes |
| --- | --- | --- |
| Blink | `blinkHalf`, `blinkShut` | |
| "So close." | `soClose` (17.0), `soClose2` (17.083 → hold) | droop 10 → 22, crushed eyes, 2 drawings |
| Squash depth | `climbL`, `climbR` | upright against a vertical face, reaching up; L = the wall is on its right |
| | `hang`, `pushUp` | `pushUp` = arms overhead, eyes up; for pushing from inside a digit's counter |
| Night | `doze1` → `doze2` → `doze3` | head drop over 3 drawings, antenna droops via `crestRot` |
| | `snap` | seated, sy 1.12, 44-unit eyes, crest springs up, FORK's tines open |
| Launch | `launch` | BASH's designed stretch drawing |

### New exports
- `IMPACT[id]`: a designed silhouette pose per agent for the 12.0 impact frames. The signature feature is thrown clear of the body (antenna, plaster, tines, slabs, curl, the chevron). Use with `silhouette: colour`.
- `FORK_TURN`: 4 drawings of FORK turning to camera. The eyes lead: they reach camera one drawing before the head.

### New module: `objects.js`
`yearCube(cx, cy, size, { id, k, plate, face })` draws the compacted year as a dense black cube.
- Faces: flat cel front, top and side faces.
- The face: 2026 crushed into seven strata, plus one ghost layer that is still legible.
- Plate: the pink misregistered plate sits behind.
- It is pure vector and scales to fill the frame (the 7.267 → 7.800 grow); its black face can be the 8.0 quiz ground.
- `id` must be unique per instance (clipPath).

### New views (`pass3.js`, rendered to `production/round2/characters/pass3/`)
| View | File |
| --- | --- |
| "Our turn." close-ups | `cu-our-turn-4.0.png`, `cu-our-turn-4.5-blink.png` |
| "So close." | `cu-so-close-17.0.png`, `cu-so-close-3-drawings.png` |
| Impact frames | `impact-12.000-ink-on-yellow.png`, `impact-12.042-yellow-on-ink.png` (mostly dark), `impact-silhouettes.png` |
| Squash depth | `squash-depth-climb.png`, `squash-depth-low-angle.png`, `squash-depth-cube-7.267.png` |
| The cube | `cube-states.png`, `cube-7.800-fills-frame.png` |
| Night | `night-drawings.png` |
| Rig | `rig-closeup.png` |

### Scene fixes (`scenes.js`, per V2-BRIEF §12)
- The night now opens with "Your longest night." instead of "A night like this:".
- The "23:39 · peak" label is removed (it is the year-wide peak, not that night's).
- Boards and `motion/03-night-0358-lit.mp4` are regenerated with this copy.

## v2 · pass 2 (2026-12-03)

### New agent() options
| Option | Range | What it does |
| --- | --- | --- |
| `lookY` | -1..1 | Moves eyes and mouth vertically (up is negative). Use it for "Higher." (eyes up), heads dropping at night, and snapping back up at 23.0. CURL defaults to -0.5 (it always looks up). |
| `crestRot` | deg | Rotates the antenna, curl, plaster or ribbon around its root (`CAST[id].crestPivot`). Drive it one drawing behind the body for follow-through. |
| `tines` | deg | FORK only. Splays the two tines from their roots. Use it for triumph or surprise. |
| `point` | px | BASH only. Flexes the chevron nose forward (+) or back (−). Use it for smears and charges. |
| `turn` | 0..1 | Continuous front → 3/4 turn. `0.5` is the in-between drawing. `view: '3q'` still equals `turn: 1`. |
| `sit` | bool | Seated drawing: feet forward, body lowered onto the ground line. |
| `shatter` | 0..1 | BASH only. Three clean pieces, with the eyes riding the front shard. Error recipe: `1 → .55 → .2 → 0` over 3 frames. |
| `keyline` | px | Paper keyline around the whole silhouette, for coloured grounds (GREP on the blue reveal). Needs `keylineDefs()` inside `<defs>`; kit's `defs()` already includes it. Use `keylineColor` for another colour. |

### New expressions and mouths
- Expressions: `shut`, `half` (half-lidded, for the 24.667 look), `tiny` (shock), `squint`.
- Mouths: `yawn`, `grin`, `dot`.

### Pose presets: `pose(name, extra)` and `POSES`
The dedicated extreme drawings, following the TIMING.md §4 squash budget: `crouch`, `air`, `land`, `stomp`, `push`, `deflate`, `sitAsleep`, `sitAwake`, `snapAwake`, `smear`, `bow`, `pointAt`, `yawn`.

Example: `agent('bash', pose('smear', { x, y, s }))`.

### Drawing changes
- **Arms end in mitts** (end cap of about 1.3× the arm width), so they read at 7 px.
- **TODO is a creature:** a big head slab with eyes, a tapering two-slab body (slab-1/2/3 still wobble), and a red planner-ribbon tail on `crestRot`.
- **GREP:** an angler antenna arcs forward so the lens hangs in front of its face, plus a permanent asymmetric squint (`face.eyeH`).
- **CURL:** an egg tilted forward with a double-loop spring and eyes looking up and to the right. It reads as eager.
- **FORK:** a U shape. The tines are as wide as half the body, flat-topped and continuous with it, so it no longer reads as a rabbit at 32 px.

### CSP
- `kit.text()` emits no `style` attribute. Font axes use the presentation attributes `font-weight` (wght) and `font-stretch` (wdth). These map through the `@font-face` ranges in `fonts.css`. Letter-spacing is now in user units.
- Blend modes use classes (`mb-multiply`, `mb-screen`, `mb-overlay`) defined in `fonts.css`.
- `view.html` and `motion.html` now run under the served product's CSP (`style-src-attr 'none'`, `script-src 'self'`, no inline scripts). Scripts moved to `view-main.js` and `motion-main.js`. `render.mjs` logs any CSP violation; none were reported.

### New modules
- `scenes.js`: the staged set pieces as time-pure functions of cue time: `squash(t)` (0–8 s), `reveal(t)` (11.5–16 s), `night(t)` (20–26 s). Each comes in 16:9 and 9:16 versions.
  - Lighting helpers: `litAgent` gives a two-tone cel light from one source (a clip circle), and `shadowOf` gives cast shadows away from the light.
- `boards.js`: staging boards built from those functions.

## v1 · pass 1
Initial cast, kit, frames, sheets and motion tests.
