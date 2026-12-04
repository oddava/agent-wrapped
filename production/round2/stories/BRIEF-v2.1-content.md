# Stories v2.1: the dialogue act

Starts after v2 lands. Do not steer v2 with this. The owner approved optional word stats on 2026-12-04 (LOG D18). The words come from the user's prompts and the agents' replies, counted locally against our own lists. It only plays when `report.content` exists.

## Inputs

- Data: `report.content` and its contract in `production/content-analysis/SCHEMA-READY.md`. All five fixtures carry a synthetic block.
- Copy: `production/narrative/content/copybank-content.json`. Selection conditions are in `_meta`. `NOTES.md` gives the slide set and order. Run `lint-content.mjs --fixtures` to see what each profile gets. Write no new lines. Ask the copywriter's bank, not yourself.
- Voice: `production/narrative/v2/VOICE.md`.

## Slides (after `bounce`, before `mainevent`)

| # | Slide | Data | Fallback |
| --- | --- | --- | --- |
| C0 | **opener**: "Act two: the dialogue." | Any eligible content insight | Skip the act if fewer than 3 slides below are eligible |
| C1 | **catchphrase**: "You're absolutely right" ×N | Insight 1 | Grade inflation (9), then openers (10) |
| C2 | **apology ledger**: agents vs you, two columns | 2 | Skip |
| C3 | **please & thanks** | 3, 18 | Skip |
| C4 | **swear jar**, always censored | 5 | One-word prompt (4), then undo (12). Use the fallback in presentation mode. Never place it right after "still failing". |
| C5 | **mixed reviews**: "Production ready" vs "Still failing" | 7 | Instruction (8) |
| C6 | **why o'clock**: peak "why" hour, hands off to `mainevent` | 6 | Questions vs orders (15) |

When content is on, the `mainevent` punchline becomes "We only counted." (bank beat `main-event-content`).

## Visual direction

- **The crew speaks.** This act is dialogue, so give it the grammar of a script page or subtitles: speaker labels (AGENT / YOU), quoted lines set as type, counters ticking beside them. Our quoted words are the hero typography. Every displayed term goes through the engine's display map (curly apostrophes, capitals). Never show raw lexicon keys.
- **The apology ledger** is a literal two-column ledger that fills line by line. Its tally marks are the data.
- **The swear jar** is a jar that fills with coins (or `f***` glyph tokens), with density from `total`. The censoring is part of the joke and is never uncensored on hover, focus or in alt text.
- **Mixed reviews** is a review-card or pull-quote split: their confidence vs your reality, with the two counts at different scales so the size gap is the punchline.
- **The "why" clock** reuses the night slide's clock as a visual rhyme and hands off on the hour hand to `mainevent`.
- Sparse data (starter) must still look intentional. If the act is skipped, nothing in the film should reference it.

## Phase 2: "Your phrases" drawer

- **Placement:** before the act, never auto-advanced. It shows only when `content.private` exists.
- **Behaviour:** chips start blurred with "at least N" counts. Tap reveals one chip, then Keep or Hide; "Hide all" is one tap. Copy comes from the bank's `review-*` beats.
- **Wiring:** Hide calls the engine's keep/hide endpoint (see SCHEMA-READY / engine report). The demo build simulates it locally.
- **Kept phrases** may feed the phrase-of-the-year beat (insight 25) inside the act, after C1. They are never shown on the share card.

## Consent seal (browser)

A second seal after the metadata seal: "Also count what you typed (optional)", using the bank's consent copy and including "Try it on sample text". It is never pre-checked. In the demo it's a preview only.

## Share card

- **Opt-in toggles** per word stat. The default is off.
- **Swear stat** needs a second toggle and shows the censored form only.
- **Captions** come from the bank's share captions.
- **Never on the card:** `content.private` and `content.safety`.

## Music

Hand the slide list to the music owner. The act sits in the groove or tension sections with thinned layers, under the same loudness rules as v2 (≤ 6 LU spread, no unaccented jump > 4 LU).

Accent candidates, each earned by a reveal:
- a dry ledger tick per apology row
- a coin drop on the swear-jar total, never a TV bleep
- a two-chord "split" on mixed reviews

## Done means

- All five fixtures play, plus content-absent (the act is skipped and the punchline stays "We didn't look.").
- No overlap or clipping at 390×844 and 1440×900.
- Copy lint passes.
- Reduced motion works.
- The drawer is keyboard-reachable.
- A recorded walkthrough of night-owl.
