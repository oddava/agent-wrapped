# Content insights catalog

28 candidate insights for opt-in content chapters, ranked by entertainment value against privacy risk. Example lines follow `production/narrative/v2/VOICE.md`: number, then turn; jokes land on agents, tools and habits; no exclamation marks, no emoji in copy, no mental-state claims. Numbers are sample values. Every line passes `src/report/copy-lint.ts` plus the extra content rules below (`prototype/lint-lines.ts`).

**Two voice changes content mode forces:**
1. **Retire "We didn't look" in content chapters.** In content mode we did read the text. Its replacement is "We only counted." The metadata chapters keep the original line.
2. **Add a content lint rule.** Ban `frustrat|angry|anger|rage|upset|annoyed|stressed|mad at|losing it|meltdown|you snapped`. Swearing and "why" are counted as words, never as feelings.

**Columns.** *Class*: observed / estimated / interpretation (`EpistemicClass`). *Risk*: L / M / H. *Share*: **opt** = may appear on a share card only if the user picks it (never default); **no** = never on a share card; **local** = shown only in the local film, after review. *Source*: **lex** = counted from our curated lexicon (the output strings are ours), **open** = open vocabulary (the output strings are the user's), **num** = numbers only.

## Ranked summary

| Rank | Insight | Source | Class | Risk | Share | Gate (minimum evidence) |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | Agent catchphrase counter ("You're absolutely right") | lex | observed | L | opt | ≥ 10 hits, ≥ 3 sessions |
| 2 | The apology ledger: agents vs you | lex | observed | L | opt | Each side ≥ 5, or agent ≥ 20 with you at 0 |
| 3 | Please and thank-you ledger | lex | observed | L | opt | ≥ 20 combined |
| 4 | Your most-typed one-word prompt | lex (open = local) | observed | L | opt | ≥ 25 one-word prompts, top term ≥ 10 |
| 5 | The swear jar, censored, with peak hour | lex | observed | M | opt (off by default) | ≥ 10 hits, ≥ 3 sessions; peak hour needs ≥ 10 |
| 6 | "Why" counter and its peak hour | lex | observed | L | opt | ≥ 25 hits |
| 7 | Confidence vs reality: "production-ready" against "still failing" | lex | observed | L | opt | Both sides ≥ 10 |
| 8 | Your catchphrase instruction ("make sure") | lex | observed | L | opt | Top instruction ≥ 20, ≥ 5 sessions |
| 9 | Grade inflation: the agents' "Perfect" vs yours | lex | observed | L | opt | Agent ≥ 20 |
| 10 | Agent openers ("Great question") | lex + open (local) | observed | L | opt for lex | ≥ 20, ≥ 5 sessions |
| 11 | Exclamation marks: theirs vs yours | num | observed | L | opt | Agent ≥ 50 |
| 12 | Revert, undo, start over | lex | observed | L | opt | ≥ 10 |
| 13 | Caps-lock prompts | num | observed | L | opt | ≥ 5 prompts |
| 14 | Lowercase purist share | num | observed | L | opt | ≥ 200 prompts with letters |
| 15 | Questions vs orders (question-mark share) | num | observed | L | opt | ≥ 200 prompts |
| 16 | Longest prompt (word count only) and the usual length | num | observed | L | opt | ≥ 50 prompts |
| 17 | Emoji: theirs vs yours | lex-like (glyphs) | observed | L | opt | ≥ 3 per emoji, ≥ 20 total |
| 18 | "Please" across the year | lex + time | observed | L | opt | ≥ 20 prompts per shown month |
| 19 | Thanks at the end of long sessions | lex + session | observed, interpretation in the turn | L | opt | ≥ 10 long and ≥ 10 short sessions |
| 20 | Ok-then-continue streak | lex + order | observed | L | opt | Streak ≥ 5 |
| 21 | Prompt text that was code, logs, traces | num (classifier) | estimated (≈) | L | opt | ≥ 50 prompts |
| 22 | Stack-trace lines handed over | num (classifier) | estimated (≈) | L | opt | ≥ 100 lines |
| 23 | Multilingual thanks | lex | observed | M | no (local) | ≥ 2 languages, each ≥ 5 |
| 24 | Scripts you prompted in | num | observed | M | no (local) | ≥ 2 scripts, each ≥ 2% of tokens |
| 25 | Your phrase of the year | open | observed | H | local | ≥ 8 lower-bound, ≥ 3 sessions, ≥ 2 days, ≤ 32 chars, reviewed |
| 26 | Words you use that your agents don't | open | estimated (G²) | H | local | Above, plus G² ≥ 10.83 |
| 27 | Your opening move (first two words) | open (lex for share) | observed | M | opt only if lex | ≥ 50 prompts; share only if the phrase is in a lexicon |
| 28 | Secret-shaped strings in prompts (safety card) | num | estimated | L to show, never share | no | ≥ 1 |

Ranking logic: entertainment comes from the agent-culture recognition moments (1, 2, 7, 9, 10) and personal tics (3, 4, 6, 8). Those are all lexicon-sourced, so the strings on screen are ours and the share risk is near zero. Open-vocabulary items (25 to 27) are funnier when they work but carry the real risk, so they stay local and reviewed.

## The insights

Each entry: data · algorithm · gate · class · risk · share, then two lines.

**1. Agent catchphrase counter.** Agent prose · phrase matcher over category `agent-agree` (`you're absolutely right`, `you're right`, `great question`, `good catch`) · ≥ 10, ≥ 3 sessions · observed · L · opt.
- "Your agents said 'You're absolutely right' 1,312 times. That's 3.6 a day. They meant it every time."
- "'You're absolutely right': 1,312. 'You're wrong': 0. Agreeable bunch." *(needs the `you're wrong` count; drop the second sentence if it is not 0)*

**2. The apology ledger.** Agent `agent-sorry` vs user `sorry-user` · exact counts · see gate · observed · L · opt.
- "Apologies this year. Agents: 4,344. You: 1,008. Somebody has to say sorry."
- "Your agents apologized 4,344 times. You apologized 1,008 times. Customer service would be proud of both of you."

**3. Please and thank-you ledger.** `please` and `thanks` (multilingual lexicon) · exact · ≥ 20 · observed · L · opt.
- "1,018 pleases. 472 thank-yous. Manners, fully intact."
- "You said please 1,018 times. To a program. We respect it."

**4. Most-typed one-word prompt.** User prompts with exactly one prose token · `oneWord` sketch, displayed only if the word is in a lexicon (`go-on`, `why`, `undo`) · ≥ 25 one-word prompts · observed · L · opt (open-vocabulary one-word prompts are local only).
- "2,369 one-word prompts. 'Continue' did most of the talking."
- "Your most-typed prompt was one word long. 'next'. 506 times."

**5. The swear jar.** `swear-mild` and `swear-strong`, terms censored (`f***`), hour histogram · exact · ≥ 10, ≥ 3 sessions · observed · M (some people would not want it on screen during a demo) · opt, **off** by default.
- "The swear jar: 911 entries. Peak hour: 22:00. The test suite was there, technically."
- "446 f-words this year. 22:00 was the busiest hour. We only counted."

**6. "Why" counter.** Category `why` (9 languages), hour histogram · exact · ≥ 25 · observed · L · opt.
- "You typed 'why' 2,356 times. Fair question, every time."
- "Peak 'why' hour: 15:00. The afternoon has questions."

**7. Confidence vs reality.** Agent `agent-confident` (`production-ready`, `all tests pass`) against user `not-working` and `again-still` · exact · both ≥ 10 · observed · L · opt.
- "Your agents called it 'production-ready' 4,469 times. You typed 'still failing' 486 times. Both can be true."
- "'All tests pass': 4,409. 'Same error': 475. The tests have their own opinion."

**8. Your catchphrase instruction.** Category `instruction` (`make sure`, `don't`, `step by step`, `ultrathink`, `be concise`) · exact · top ≥ 20, ≥ 5 sessions · observed · L · opt.
- "Your catchphrase: 'make sure'. 1,691 times. Sure was made."
- "'Be concise': 519 times. Your agents replied at length about it."

**9. Grade inflation.** Agent `perfect`, `excellent` vs user `praise` · exact · agent ≥ 20 · observed · L · opt.
- "Your agents said 'Perfect' 4,409 times. You said it 479 times. Grade inflation."
- "4,409 'Perfect's from the agents. 479 from you. Tough room."

**10. Agent openers.** First 2 to 4 tokens of each agent reply · `agentOpeners` sketch. Share only if the opener matches an agent lexicon phrase; otherwise local · ≥ 20, ≥ 5 sessions · observed · L · opt.
- "4,505 replies opened with 'Great question'. Generous grading."
- "Your agents' favorite first words: 'I see the issue'. 4,408 times. Sometimes they did."

**11. Exclamation marks.** Count of agent messages vs user prompts containing `!` · exact · agent ≥ 50 · observed · L · opt.
- "Your agents used exclamation marks in 13,399 replies. You used them in 12 prompts. Someone had to stay calm."
- "13,399 exclamation marks from the agents. We left them out of this film. You're welcome."

**12. Revert, undo, start over.** Category `undo` · exact · ≥ 10 · observed · L · opt.
- "You said 'revert' 446 times. Ctrl+Z, but conversational."
- "'Try again': 431. 'Start over': 38. Second drafts are a lifestyle."

**13. Caps-lock prompts.** Prompts with ≥ 3 all-caps words (acronym allowlist excluded) making up ≥ 50% of words · exact · ≥ 5 · observed · L · opt.
- "468 prompts in all caps. The caps lock key had a big year."
- "Most-capitalized month: March. 61 all-caps prompts. The agents heard you the first time."

**14. Lowercase purist.** Share of prompts with ≥ 3 letters and no uppercase · exact · ≥ 200 prompts · observed · L · opt.
- "58% of your prompts never touched the shift key."
- "58% lowercase. The shift key is for commit messages."

**15. Questions vs orders.** Share of prompts ending in `?` · exact · ≥ 200 · observed · L · opt.
- "2% of your prompts end in a question mark. You don't ask. You assign."
- "98 out of 100 prompts were statements. Management material."

**16. Longest prompt and the usual length.** Word count per prompt, length buckets, longest prompt's word count and month only, never its text · exact · ≥ 50 · observed · L · opt.
- "Most prompts: 4 to 10 words. Then one day in April you wrote 468."
- "Your longest prompt: 468 words. Your shortest: 'k'."

**17. Emoji: theirs vs yours.** `\p{Extended_Pictographic}` sequences per role · sketch top 10 · ≥ 3 per emoji · observed · L · opt (glyph rendered as a graphic, the copy names it).
- "Your agents used the green check 4,409 times. You used it twice."
- "Your top emoji: the rocket, 460 times. Usually right before 'ship it'." *(only if the bigram co-occurs ≥ 10 times; otherwise drop the second sentence)*

**18. "Please" across the year.** `please` per 100 prompts by month · exact · months with ≥ 20 prompts · observed · L · opt.
- "Please per 100 prompts: 12 in January. 4 in December. Familiarity."
- "Your politest month was February. 15 pleases per 100 prompts."

**19. Thanks at the end of long sessions.** Whether the last prompt of a session contains `thanks`, split by session length (≥ 2 h vs < 30 min) · rates · ≥ 10 sessions each · observed numbers, interpretation in the turn · L · opt.
- "After sessions over two hours, your last prompt said thanks 41% of the time. After short ones, 9%. Long shifts end politely."
- "Two hours in, you say thanks. Ten minutes in, you say 'next'."

**20. Ok-then-continue streak.** Longest run of consecutive `go-on` prompts in one session · exact (not in the prototype yet) · ≥ 5 · observed · L · opt.
- "Longest streak: 14 'continue's in a row. The agent was on a roll."
- "14 times in a row, your whole prompt was 'continue'. The agent did not argue."

**21. Prompt text that was code.** Classifier share of prompt characters in fences, indented blocks, logs, traces and diffs · ratio · ≥ 50 prompts · **estimated (≈)** · L · opt.
- "≈ 75% of your prompt text was code, logs and stack traces. The other 25% said what to do with it."
- "≈ 3 out of 4 characters you sent were pasted. The agents read all of them."

**22. Stack-trace lines handed over.** Classifier stack-line count · count · ≥ 100 · estimated (≈) · L · opt.
- "≈ 1,401 stack-trace lines handed to your agents. They read every frame."
- "≈ 1,401 lines of stack trace. The bottom frame is never the problem."

**23. Multilingual thanks.** Per-language terms within `thanks` · exact · ≥ 2 languages each ≥ 5 · observed · M (reveals languages) · no (local).
- "You said thanks in 5 languages. Merci 488 times, danke 478."
- "Thanks, merci, danke, ありがとう. Your agents got thanked in four alphabets." *(the Japanese term is data, not copy, and renders as a glyph label)*

**24. Scripts you prompted in.** Per-token script counts · exact · ≥ 2 scripts each ≥ 2% · observed · M · no (local).
- "You prompted in 4 scripts: Latin, Cyrillic, Han and Hangul. Your agents kept up."
- "93% Latin, 4% Cyrillic, 3% Han. Range."

**25. Your phrase of the year.** Top open-vocabulary 2- to 4-gram after every gate and the user's review · sketch lower bound · gate in the table · observed · H · local only, review required.
- "Your phrase of the year: 'same error again'. 31 sessions. A classic."
- "Most-repeated phrase: 'run the tests'. 212 times. They ran."

**26. Words you use that your agents don't.** G² of user unigrams vs the same machine's agent prose · statistic · G² ≥ 10.83 plus open-vocabulary gates · estimated · H · local only, review required.
- "Words you use that your agents never do: 'nah', 'bruh', 'yolo'. They stuck to 'certainly'."
- "Your vocabulary, minus your agents': 'nah' 212, 'lol' 88. They have never once said 'lol'."

**27. Your opening move.** First two tokens of each prompt · sketch. Share only when the phrase is in a lexicon (`ok`, `please`, `why`, `can you`) · ≥ 50 prompts · observed · M · opt only if lex.
- "1 in 6 prompts starts with 'ok'. Ok."
- "Your favorite first words: 'can you'. 535 times. They could."

**28. Secret-shaped strings in prompts (safety card).** Redaction counts by class, never values · count · ≥ 1 · estimated · L to show, never shared, never in exports.
- "23 strings in your prompts looked like API keys. None of them are in this film. Worth rotating."
- "We spotted 23 things shaped like keys and 19 email addresses in your prompts. We counted them and dropped them."

## Combinations with existing metadata (Zone 1 already has these)

| Combo | Metadata it needs | Line |
| --- | --- | --- |
| Swearing by hour | `rhythm` hour buckets | "The swear jar peaks at 22:00, the same hour as your longest nights." |
| "Why" during the longest night | `rhythm.longestNight` span | "24 prompts between 21:49 and 03:58. 9 of them started with 'why'." |
| Apologies after tool errors | `craft.bounceBack` error events (tool error followed by agent prose within 2 turns) | "After a failed command, your agents apologized 31% of the time. Then tried again 93% of the time." |
| Thanks after the main event | `mainEvent` session | "Your biggest session: ≈ 4 h 40 min, 118 tool calls. Last prompt: 'thanks'." *(only if the lexicon matched)* |
| One-word prompts and the leash | `craft.leashLength` | "Your shortest prompts got the longest leashes: one word, 64 tool calls." *(needs a measured per-prompt join)* |
| Catchphrase per model family | `evolution.modelRiver` (model per request) | "'You're absolutely right', by model: Claude 1,190, GPT 96, Gemini 26." *(attribution needs request-to-reply linkage; per-harness only in Phase 1)* |
