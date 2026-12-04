# 25 lines worth keeping

Rendered with the fictional fixture values. Each line is paired with the evidence it needs. Some are alternates for the same scene.

| # | Line | Data it depends on |
| --- | --- | --- |
| 1 | “The prompt clock said 23:39. One stretch had an epilogue at 03:58.” | Night Owl. Human prompt center and the end of the longest qualifying night span. Play after the opening clock and overnight scene. `closing.night-payoff` |
| 2 | “≈ 6 h 9 min. Midnight is in the middle somewhere.” | Night Owl. Estimated 369 active minutes in a qualifying span that crosses local midnight. `night-span.crosses-midnight` |
| 3 | “One clock counted ≈ 994 hours. Add the sessions together and the same record holds ≈ 2,904 hours.” | Night Owl. Estimated union of wall-clock activity and summed estimated session activity, with stable window-level sensitivity. `delegation.two-clocks` |
| 4 | “The median was 9 calls. The footnote had 64.” | Night Owl. Measured tool calls after covered prompts, median 9 and max 64. `leash.tool-wide-deadpan` |
| 5 | “Up to 9 subagents active at once. 1,397 launches on record.” | Night Owl. Peak measured concurrency and total deduplicated recorded launches. `delegation.concurrency` |
| 6 | “260 recorded compactions. In 188 sessions, at least five model requests followed a compaction.” | Night Owl. Event count and distinct continuing sessions from cliffDiving. `compaction.continuation` |
| 7 | “Weekly activity shifted first. The four-week model lead began 10 weeks later.” | Polyglot. June 8 activity split and August 17 qualifying majority-run start. Display both Mondays and the target model family alongside it. `migration.after-turn` |
| 8 | “Two harnesses entered the record the same week.” | Polyglot. First recorded Gemini CLI and OpenCode dates share the week of June 8. `harness-mix.new-two` |
| 9 | “62 coding days with more than one harness in the log.” | Polyglot. The switch-day count, with events from at least two sources in each qualifying coding day. `closing.mixed-payoff` |
| 10 | “A compaction. Another compaction. More tool calls.” | Specialist. Two compactions and a later non-request dominant minute in the selected session. `session.compaction-three` |
| 11 | “The search function gets top billing.” | Specialist. A qualifying read-heavy ratio, with 1,560 investigate calls on the frame. `opening.read-deadpan` |
| 12 | “Search had the numbers. Execute had the incident log.” | Specialist. 81% investigate share and execute’s ≈21% highest eligible error rate on the same frame. `craft-errors.search-and-shell-deadpan` |
| 13 | “The receipt has a very long input column.” | Specialist. About 358 input tokens per output token, and 92% measured input from cache. Show both alongside it. `cache.receipt-reads` |
| 14 | “Roll credits on the investigate calls.” | Specialist. The opening investigate count returned to after seeing the tool mix or an investigate-led session trace. `closing.read-payoff` |
| 15 | “7 recorded sessions on 4 observed days.” | Starter. Exact parent-session count and observed active-day count. `opening.small-many` |
| 16 | “Look. Change. Run. The counts are almost a tie.” | Starter. 17 investigate, 17 modify, and 18 execute calls out of 52 covered calls. `craft-mix.balanced-three` |
| 17 | “≈ 1 h 16 min. One session accounts for 32% of the measured active time.” | Starter. The selected longest session and total observed-window wall-clock activity, 76/236 minutes. `session.small-share` |
| 18 | “This is where the record starts.” | Starter. Sparse or provisional report with a count in the opening. Refers to the selected record. `closing.small-return` |
| 19 | “Two source windows. Four calendar days in common.” | Partial. The inclusive intersection of the two per-harness date ranges. `opening.sources-overlap` |
| 20 | “In the covered records, the median was 2 requests after a prompt. The maximum was 21.” | Partial. The report’s request-based prompt interval aggregate on overlapping prompt/request coverage. `leash.request-wide-covered` |
| 21 | “One of the recovered sessions accounts for 22% of the measured active time in this report.” | Partial. Estimated 310/1,415 minutes within the report’s bounds. `session.limited-share` |
| 22 | “One day in the recovered record reached about 10× the median active day.” | Partial. Calendar-day peak/median over positive days, with a scoped Sprinter label. `identity.sprinter.limited-peak` |
| 23 | “Leave the missing pages blank.” | Partial. At least one likely retention truncation, disclosed at the opening and grounded before the callback. `closing.coverage-payoff` |
| 24 | “One prompt. A long second line.” | Any eligible Architect with a strong measured actions-per-prompt signal. The neutral identity variant when a clock qualifier is unavailable or already used. `identity.architect.base` |
| 25 | “The labels had a threshold. The record stayed below it.” | A Free Radical with an eligible measured classification score and no winning role. The receipt carries the rule. `identity.free-radical.threshold` |
