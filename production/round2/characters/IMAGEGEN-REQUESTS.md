# Image-generation requests: the COAUTHORS cast (character exploration)

Art director: characters sub-agent. Status: **READY TO ROUTE.** Batch K = concept exploration (sketch input only). The final characters are hand-built vector designs; nothing generated ships as-is unless it is listed in `PROVENANCE.md` as key art.

## What this is
An original family of six small AI-agent characters ("the Coauthors"). Each embodies one tool family that the product measures. Reference category: **contemporary designer vinyl toys and Japanese mascot systems**, not anime illustration, not comic cartoons. Cute but cool. Attitude comes from pose, tilt and design economy.

## Shared shape grammar (applies to EVERY request)
1. **One primitive body each.** The body is a single, clean geometric solid with large rounded corners. The head and body are the same shape: no separate neck or head.
2. **Species eyes.** Two small, vertical, rounded bars, like a blinking text cursor (▮▮). Placed in the upper third, set slightly wide. No pupils, no highlights, no sparkles, no eyelashes, no eyebrows, no big shiny anime eyes. The default has no mouth. A mouth, when it appears, is a tiny line or dot.
3. **Limbs are small and solid.** Short stubby capsule arms and short legs, about 15% of body height. No rubber hose, no noodle arms, no gloves, no visible fingers.
4. **Flat colour.** One solid body colour per character, from this ink set only: riso blue `#0078BF`, fluorescent pink `#FF48B0`, bright red `#F15060`, black `#16161A`, yellow `#FFE800`, green `#00A95C`. Features in black or off-white `#F4F1EA`. A single darker tone of the body colour is allowed for limbs.
5. **Banned:** black comic outlines, starbursts, speed lines, halftone pop-art, gradients, glow, gloss highlights, 3D sheen (except in the K5 toy-photo request), blush stickers, hearts, sparkles, pastel, chibi proportions with tiny bodies and huge heads, robot parts (bolts, antennas with balls, screens for faces), text, watermark, signature, background scenery.
6. **Output:** 2048 × 2048 PNG on a flat background (stated per request), 3 variants per request. Generated fresh. No style-of named living artists. Record model, date and exact prompt next to the files.

## The cast (designer briefs)
| Name | Tool family | Body primitive | Signature break in the silhouette | Attitude |
| --- | --- | --- | --- | --- |
| **GREP** | investigate / read | tall narrow capsule, about 1 : 2, leaning forward | one thin antenna stalk ending in a small open ring (a lens), bent forward | quiet, nosy, deadpan, reads everything twice |
| **PATCH** | modify / edit | wide squircle, about 1.15 : 1 | a small cross-shaped plaster (two crossed off-white strips) stuck on one top corner | fussy perfectionist, "one tiny change" |
| **BASH** | execute / shell | a rounded wedge pointing forward like a ❯ prompt chevron | the pointed front is the silhouette; tiny legs mid-stride | hothead, runs first, crashes, gets back up |
| **FORK** | delegate / subagents | a squat body that splits at the top into two tall rounded prongs (Y shape, tuning-fork) | the two prongs; black body with off-white eyes | smooth operator, the boss's favourite, never does the task itself |
| **TODO** | plan | three stacked rounded slabs, each slightly offset | the stepped stack; eyes on the top slab | anxious organiser, plans the plan |
| **CURL** | research / web | a near-perfect circle | one single spiral curl on top | eager retriever, comes back with forty tabs |

---

## K1 · Silhouette thumbnails (the most useful request)
- **Prompt core:** "A sheet of 30 small solid black silhouettes on a pure white background, arranged in a 6 × 5 grid with generous spacing. Each silhouette is a different exploration of a small mascot character whose body is a single rounded geometric shape (capsule, squircle, wedge, Y-shaped two-pronged body, stacked slabs, circle) with very short stubby legs and short stubby arms. Variations explore proportion (tall, wide, squat), posture (lean, tilt, mid-step, arms up), and ONE distinctive silhouette break per figure (a bent antenna with a ring, a cross plaster on one corner, a pointed front, two tall prongs, a stepped stack, a single spiral curl). Pure flat black, no interior detail, no outlines, no text. Clean vector-like edges, designer toy proportions."
- 3 variants. White background.

## K2 · Per-character concept sheets (one request per cast member: K2-GREP, K2-PATCH, K2-BASH, K2-FORK, K2-TODO, K2-CURL)
- **Prompt core (fill in from the cast table):** "A concept sheet of 6 variations of ONE original mascot character named {NAME}, in a row on a flat warm off-white `#F4F1EA` background. Flat vector style, solid {COLOUR} body with no outline, like a contemporary Japanese designer vinyl toy or a minimalist mascot system. Body: {PRIMITIVE}. Signature: {SIGNATURE}. Eyes: two small vertical rounded black bars like a blinking text cursor, no pupils, no highlights; no mouth. Very short stubby solid limbs. Each of the 6 variations changes proportion, eye spacing, and the size and angle of the signature element. Attitude: {ATTITUDE}, conveyed by pose and tilt only. No outlines, no gradients, no shading, no text."
- 3 variants each.

## K3 · Reaction poses, BASH and FORK (pose language test)
- **Prompt core:** "Eight poses of the same flat-colour mascot ({BASH or FORK} as described), on off-white, in a 4 × 2 grid: smug (head tilted back, eyes as two short horizontal bars), panic (body stretched tall, eyes as tiny dots), sleepy but still working (eyes as two flat lines, slumped), triumphant (arms up, body squashed then stretched), bowing politely in agreement (a deep Japanese bow, body folding forward), error (body cracked into three clean geometric pieces floating apart), suspicious side-eye (eyes shifted to one side), fast asleep upright. Expression comes from pose and the tiny eye shapes only. No speed lines, no sweat drops, no starbursts, no outlines."
- 3 variants each.

## K4 · Ensemble composition sketches (key-art input, flat)
- **K4a "Compacting 2026":** "Five small flat-colour mascots (blue capsule, pink squircle, red wedge, black two-pronged, yellow stacked slabs) sitting and standing on top of a gigantic bold black numeral '2026' that is being squashed flat, like closing an overpacked suitcase. Restrained, poster-like, Swiss-Japanese editorial composition, lots of flat colour, off-white ground, the numeral cropped by the frame edges." 3072 × 1728.
- **K4b "The conductor":** "A single small black mascot with a two-pronged Y-shaped head and tiny off-white cursor-bar eyes, wearing a minimal black tailcoat, raising a thin white baton, seen from behind at three-quarter view, facing a vast field of nine rows of tiny identical copies of itself in different flat colours. Night: deep indigo `#1C1E4A` flood, one yellow `#FFE800` accent. Contemporary music-campaign poster composition." 3072 × 1728.
- 3 variants each. No text in the image; we set the type.

## K5 · Toy photography (rendered key-art test, the only non-flat request)
- **Prompt core:** "Studio product photograph of a small matte soft-vinyl designer toy, about 8 cm tall, of {NAME} as described (flat {COLOUR} matte vinyl, printed black cursor-bar eyes, no outline), standing on a seamless {COLOUR-CONTRAST} paper sweep, soft single key light, crisp contact shadow, shallow depth of field, like a limited-edition figure product shot. No packaging, no text, no logo."
- Run for FORK (black on yellow sweep) and BASH (red on blue sweep). 2048 × 2048, 3 variants each.
- Purpose: test whether the designs hold up as a collectible object. Toy-photo finish is never mixed with flat frames inside one shot.

## Routing
Deliver into `production/round2/characters/imagegen/<request-id>/` with `prompt.txt` (exact prompt) and `notes.txt` (model, date, operator pick). Do not post-process. Contact sheet per batch welcome.
