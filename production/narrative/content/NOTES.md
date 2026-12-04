# Content chapters: copy notes

`copybank-content.json`: 65 beats, 202 variants, v2 schema. `lint-content.mjs` lints every line and derives each condition from the five fixtures' real `content` blocks (`--fixtures`), plus edge cases (`--scenarios`). Lines below use sample values.

## Film slides: after `bounce`, before `mainevent`

The act moves from the agents to you, gets loud, then ends on a question the main event answers with "We only counted."

| # | Slide | Why here |
| --- | --- | --- |
| 1 | Act two: the dialogue. Your lines and theirs, counted. | The show bit. It plants `counted`. |
| 2 | “You're absolutely right.” 1,312 times, about 4.4 per coding day. A daily affirmation. | The safest laugh, and it lands on the agents. |
| 3 | Apologies this year. Agents: 4,344. You: 1,008. They're ahead, and sorry about it. | Two columns. The mic moves to you. |
| 4 | You typed please 1,018 times. Manners don't compile. You kept them anyway. | Warm, and about you. |
| 5 | The swear jar: 911. Busiest at 22:00. The jar keeps office hours. | "Polite and salty." Off in presentation mode, where the one-word prompt plays. Never after "still failing", because that pairing hints at a feeling. |
| 6 | Your agents: “Production ready”, 4,469 times. You: “Still failing”, 486 times. Mixed reviews. | The comic peak. |
| 7 | Peak “why” hour: 15:00. The afternoon has questions. | A question and a clock, handing off to `mainevent` and the night. |

Fallbacks: 2 → grade inflation or openers. 5 → one-word or undo. 6 → instruction. 7 → questions. The safety card plays after the film, never inside it.

## Best 10 lines

| # | Line | Beat |
| --- | --- | --- |
| 1 | Your agents said “Perfect” 4,409 times. You said it 479 times. One of you grades on a curve. | grade-inflation |
| 2 | Your agents: “Production ready”, 4,469 times. You: “Still failing”, 486 times. Mixed reviews. | confidence |
| 3 | “Ultrathink”: 64 times. Regular thinking was also available. | instruction |
| 4 | The swear jar: 911. Busiest at 22:00. The jar keeps office hours. | swear-jar |
| 5 | Your agents put an exclamation mark in 13,399 replies. This film used none. You're welcome. | exclaim |
| 6 | Your most-used instruction: “make sure”. 1,691 times. Trust, but make sure. | instruction |
| 7 | Apologies this year. Agents: 4,344. You: 1,008. They're ahead, and sorry about it. | apology |
| 8 | Out of every 100 prompts, 2 ended in a question mark. The rest were tickets. | questions |
| 9 | The swear jar: empty. 2,410 prompts, not one coin in it. | swear-jar |
| 10 | Every session over two hours: your last prompt said thanks. | thanks-long |

## Rejected

- **Claims we can't make:**
  - "They meant it every time" (agent intent).
  - "Unbothered", "stay calm", "grateful", "Familiarity" (mental states).
  - "When the machines take over, they'll remember" (gives the user a motive).
  - "The test suite was there, technically" (implies why the user swore).
- **Not literally true:**
  - "never touched the shift key" ("?" needs Shift).
  - "pasted" (the classifier can't tell pasted from typed).
  - "Neither does this film" on the emoji card (the card shows glyphs).
  - Consent "Never read" (adapters parse rows with tool output), now "Left out".
- **Found by the fixture renders:**
  - Capped session counts ("in 5 sessions").
  - A clear-text mild swear (both lists arrive censored).
  - Bare Phase 2 lower bounds (now "at least" or "N+").
  - A please trend from one please (the gate is now ≥ 20).
  - A safety title over an empty card.
- **Voice:**
  - "You don't ask. You assign." (the banned not-X shape).
  - "Customer service would be proud" (brand cliché).
  - A toddler joke on "why" (mocks the user).

## Still needed from engineering

- A display map for lexicon terms (case, curly apostrophes, “Check the…”).
- Emoji names (CLDR).
- The go-on streak's term (the kinetic “Continue.” ×3 variant never selects until it ships).
- Exact counters for "you're absolutely right" and "perfect", which can fall outside the top five.
