# 30 lines worth keeping, v2

Rendered with fixture values (all fictional people). Each line names the data it needs and where it lives in `copybank-v2.json`. Facts marked *new fact* are defined in the bank's `_meta.newFacts`.

| # | Line | Data it needs | Bank id |
| --- | --- | --- | --- |
| 1 | “Compacting 2026… Your agents did this 260 times. Our turn.” | Night Owl. 260 recorded context compactions. *New fact* `compactedALot` (≥ 20). Plants the `compact` motif. | `opening.compacting` |
| 2 | “How many hours with your agents? Go on. Guess.” | Night Owl. Wall-clock active hours ≥ 100 with stable sensitivity. Runs before the number, never after. | `hours-tease.guess` |
| 3 | “Higher.” | Same gate as line 2. Repeatable. Each repeat is a bigger card. | `hours-tease.higher` |
| 4 | “Six short of a thousand. So close.” | Night Owl. ≈ 994.3 wall-clock hours, 5.7 below 1,000. *New fact* `nearRound`. Sits directly under the `≈` number. | `hours.near-round` |
| 5 | “One more night like 21:49 → 03:58 would have done it.” | Night Owl. Longest night ≈ 6 h 9 min (369 active minutes) is longer than the 5.7 h gap. *New fact* `oneMoreNight`. A hypothetical, not a cause. | `hours.one-more-night` |
| 6 | “We need to talk about 03:58.” | Night Owl. End label of the longest qualifying night span, crossing midnight. | `night-span.need-to-talk` |
| 7 | “Agents took 92% of the turns. You took 8%. Congratulations on the promotion.” | Night Owl. Pilot split 0.92 / 0.08. *New fact* `pilotLopsided` (agent share ≥ 0.85). | `hours.promotion` |
| 8 | “The agents took most of the turns. Every prompt was yours.” | Night Owl. Same pilot split. Sincere. Best as the last authored line. | `closing.every-prompt` |
| 9 | “1,397 subagents launched. Not one asked for a raise.” | Night Owl. 1,397 recorded launches. *New fact* `subagentArmy` (≥ 100). | `delegation.no-raise` |
| 10 | “Up to 9 agents at once. 1,397 subagents launched. Someone was conducting.” | Night Owl. Peak measured concurrency 9 and total launches. Plants the Conductor reveal. | `delegation.conducting` |
| 11 | “≈ 175 hours of agent work with nobody typing. That's called letting it cook.” | Night Owl. ≈ 174.8 agent hours at least 30 minutes after the last prompt in the session group. Receipt carries the 30-minute rule. | `delegation.letting-it-cook` |
| 12 | “One prompt. 64 tool calls. We'd love to know what you asked. We didn't look.” | Night Owl. Leash max 64 tool calls. *New fact* `bigLeash` (max ≥ 40). | `leash.we-didnt-look` |
| 13 | “260 context compactions. Each one a tiny year-in-review.” | Night Owl. Compaction count. | `compaction.tiny-recap` |
| 14 | “93% of tool errors recovered within three steps. The different approach usually worked.” | Night Owl. Bounce-back rate 0.93 over 1,521 errors: a success in the same tool family within three calls. | `craft-errors.different-approach` |
| 15 | “The terminal put up a fight. 12% of commands errored.” | Night Owl. Nemesis family execute, error rate 0.117. *New fact* `nemesis`. | `craft-errors.nemesis-terminal` |
| 16 | “Your prompts peak at 23:39. Technically still today.” | Night Owl. Human prompt center 23:39, at or after 22:00. | `opening.clock-night-still-today` |
| 17 | “24 prompts between 21:49 and 03:58. Nobody called it a night.” | Night Owl. 24 human prompts inside the longest night span. *New fact* `nightPrompts`. | `night-span.nobody-called-it` |
| 18 | “≈ 994 hours on the wall clock. ≈ 2,904 hours once you add up every session. Somebody was double-booked.” | Night Owl. Wall-clock union versus summed session time. Two measures on one frame, both labelled. | `delegation.double-booked` |
| 19 | “≈ 35 copies of War and Peace, by token count. Tolstoy took six years on the one.” | Night Owl. ≈ 27M written tokens against the shipped reference edition. The six years is an outside fact to verify before shipping. | `token-scale.tolstoy` |
| 20 | “Claude Opus: 27,218 requests. GPT Codex: 7,568. GPT Sol: 1,924. You had a favorite. You also kept your options open.” | Night Owl. Request totals for the three leading model families. *New fact* `modelThree`. Local story only. | `model-loyalty.podium` |
| 21 | “82% of what your agents read came from cache. They've read this before.” | Night Owl. Cache hit rate 0.82. Gate is `fact.cache` plus hit rate ≥ 0.80. | `cache.seen-this-before` |
| 22 | “Measure 7.9 times. Cut once.” | Specialist. 1,560 investigate calls to 197 modify calls. | `craft-mix.measure-twice` |
| 23 | “≈ 4 h 40 min. 118 tool calls. What were you building? We don't know. We didn't look.” | Night Owl. Main event, 280 active minutes and 118 tool calls. Rewrites the one good line in the current report. | `session.we-didnt-look` |
| 24 | “You have a favorite. It rotates.” | Any Nomad. Harness and model mix evidence on the same card. | `identity.nomad.reveal` |
| 25 | “In. Edit. Out.” | Any Surgeon. Short median session and a high modify share. | `identity.surgeon.reveal` |
| 26 | “Quiet. Quiet. Quiet. Everything at once.” | Any Sprinter. Peak coding day far above the median day. | `identity.sprinter.reveal` |
| 27 | “It's too early to typecast you.” | Starter. Sparse or provisional record. Kind on purpose. | `identity.rookie.reveal` |
| 28 | “We had eleven labels ready. None of them held.” | Any Free Radical. Eleven other archetype ids exist and none won. | `identity.free-radical.reveal` |
| 29 | “The clock said 23:39. One night said 03:58. Same time next year.” | Night Owl. Pays the `night` motif. Needs the opening clock and the night scene to have played. | `closing.night-payoff` |
| 30 | “My year with coding agents, compacted.” | Any non-empty local report. Share caption. No dates, times, names or costs. | `share-caption.local` |

## Runners-up

- “That was your 2026. It never left this machine.” `closing.local`
- “You cue. They play. 23:39 on the prompt clock. The late show.” `identity.conductor.nocturnal`
- “19 interrupts in 3,266 prompts. You let it cook.” `leash.let-it-cook`
- “Context full. Compact. Context full. Compact. Keep going.” `session.compaction-three`
- “You and your agent finish each other's tool calls.” `identity.pair-programmer.reveal`
- “Brand loyalty: not detected.” `identity.nomad.base`
- “Nothing to recap here yet. A very short film.” `empty.none-found`
