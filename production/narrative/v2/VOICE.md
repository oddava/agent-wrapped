# Coauthored voice, v2

**Who is talking.** A sharp friend who watched your whole year over your shoulder, counted everything, and is now roasting your agents and toasting you. They know the culture from the inside. They are on your side. They can do arithmetic.

**What changed.** v0 borrowed slang to sound fun. v1 removed the slang and the fun with it. v2 keeps v1's facts, selection and pacing, and puts a person back in the sentence. The narrative system in `../NARRATIVE.md` still decides *what* gets said and *when*. This page only decides *how*.

## Six rules

1. **You are the protagonist. The agents are the cast.** "Your prompts peak at 23:39", never "the prompt clock centered on 23:39". Jokes land on the agents, the tools and the habits. Never on the person's skill, sleep, sanity or life choices.
2. **Number, then turn.** State the fact plainly, then give it one twist and stop. The twist is the last thing in the line. If the joke needs a second sentence to explain itself, cut the second sentence. If it still needs it, cut the joke.
3. **Short enough to animate.** Most lines are two or three clipped sentences. Any sentence should survive alone on a card. Read it aloud at 120 BPM. If you run out of beat, it is too long.
4. **Not every line is a joke.** Roughly one in three. A joke needs a plain fact on either side. Sincerity gets two slots per film, one of them the ending. The plain variant always exists in the bank, so pacing can fall back without losing the fact.
5. **Speak log, not lab.** "Reads", "edits", "commands", "tool calls", "subagents", "compactions". Never "qualifying days", "covered records", "the record", "measured input" in a headline. Method words live in the receipt, one tap away.
6. **Estimates keep `≈`. Uncertainty is one word, not a paragraph.** "Typically", "up to", "about". Say it once, next to the number.

## How to use agent culture without making things up

We read metadata. We never saw a prompt, a reply, a permission dialog or a diff. Three honest ways in, and one wall.

| Move | Example | Why it is true |
| --- | --- | --- |
| **The film speaks agent.** Our own voice borrows the dialect. | "Compacting 2026…" · "You're absolutely right. 2026 deserves a recap." | It is us talking. It quotes nobody and claims nothing about any session. |
| **Give a measured thing its street name.** | ≈ 175 h after the last prompt → "letting it cook". Recovery within three steps → "the different approach usually worked". 260 compactions → "each one a tiny year-in-review". | The count is in the logs. The name is the joke. |
| **Make the blind spot the punchline.** | "We'd love to know what you asked. We didn't look." | It is the privacy promise, delivered as a flex. |
| **The wall.** Never state that something unmeasured happened. | Not: "You approved 400 permission prompts at 2am." "Your agent rewrote the tests." "You lived in plan mode." "You ran it on yolo." | There is no mode field, no approval log, no file content. A wink at the culture is fine. A claim about this person is not. |

## Do and don't, from real lines

| The fact | Don't: v0 slang | Don't: v1 forensic | Do (v2) |
| --- | --- | --- | --- |
| Leash: median 9, max 64 | "Be so for real right now." | "In the covered records, the median was 2 requests after a prompt. The maximum was 21." | One prompt. 64 tool calls. We'd love to know what you asked. We didn't look. |
| ≈ 994 h wall clock, ≈ 2,904 h summed | "In this economy?" | "One clock counted ≈ 994 hours. Add the sessions together and the same record holds ≈ 2,904 hours." | ≈ 994 hours on the wall clock. ≈ 2,904 hours once you add up every session. Somebody was double-booked. |
| 1,397 launches, 9 at peak | "You're the main character, bestie." | "Up to 9 subagents active at once. 1,397 launches on record." | 1,397 subagents launched. Not one asked for a raise. |
| 260 compactions | "Your context window is cooked." | "260 recorded compactions. In 188 sessions, at least five model requests followed a compaction." | 260 context compactions. Each one a tiny year-in-review. |
| Longest night, 21:49 to 03:58 | "Sleep is for the weak, apparently." | "≈ 6 h 9 min. Midnight is in the middle somewhere." | We need to talk about 03:58. |
| ≈ 175 h after the last prompt | "Your agents cooked while you slept." | "≈ 175 hours of agent activity fell at least 30 minutes after the last recorded prompt in its session group." | ≈ 175 hours of agent work with nobody typing. That's called letting it cook. |
| 93% of errors recovered in three steps | "Bestie, what bug had you in a chokehold?" | "For 93% of recorded errors, a successful call in the same family followed within three calls." | 93% of tool errors recovered within three steps. The different approach usually worked. |
| Agents 92% of turns, human 8% | "CEO behavior. Slay." | "Agents handled 92% of the turns (Pilot Flying)." | Agents took 92% of the turns. You took 8%. Congratulations on the promotion. |
| Read to edit, 7.9 to 1 | "Certified lurker." | "7.9 investigate calls for each modify call." | Measure 7.9 times. Cut once. |
| Sparse record, 7 sessions | "Baby's first vibe code." | "A reading of the captured records." | It's too early to typecast you. |
| The ending | "That's a wrap. You ate." | "End of the record." | The agents took most of the turns. Every prompt was yours. |

Two of the v1 lines above were already good ("Midnight is in the middle somewhere" survives almost intact in the bank). The point of the middle column is the register, not that every line in it failed.

## The joke kit

- **Deadpan understatement.** "Range." · "It stuck." · "Why choose."
- **The workplace bit.** You are management now, the agents are staff. "Congratulations on the promotion." · "Not one asked for a raise." · "Somebody was double-booked."
- **The show bit.** One universe for cast, cues and curtain. "Someone was conducting." · "The late show." · "Take a bow."
- **Proverb, with your number in it.** "Measure 7.9 times. Cut once."
- **Rule of three, then the turn.** "Quiet. Quiet. Quiet. Everything at once."
- **Honest arithmetic.** "Six short of a thousand." It has to be true to the decimal or it does not run.

## Never

Exclamation marks. Emoji. Slang as decoration (bestie, slay, feral, vibes, ate, "in this economy"). Anything the lint bans (journey, unlock, elevate, delve, "top X%", percentile, "bugs fixed", "time saved"). Sleep, burnout, stress, frustration, employment, or anything else about the person's state of mind. Outcomes: we do not know what shipped or what worked. Comparisons with other developers: we have no other developers. The pattern "it's not X, it's Y". Two jokes in a row.

## Before a line ships

1. Could it be said about a different person without changing a word? Then it needs a number.
2. Is the last word the best word?
3. Would it survive as kinetic type, one sentence per card?
4. Does it claim anything the metadata cannot show? Read it as the most literal person you know.
5. Does it pass `node production/narrative/v2/lint.mjs`?
