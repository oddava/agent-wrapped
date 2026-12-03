# 04 — Insight Catalog, Narrative Arc & Honesty Contract

> **Status:** Research spec v1 (2026-12-03)
> **Owner role:** Narrative Design & Data Science Strategy
> **Scope:** What we compute, how we compute it, how we tell it, and how we stay honest, for every kind of developer from 3 sessions to 3,000.
> **Out of scope:** Log parsers (adapters), UI implementation, visual identity. This doc defines the *contracts* those layers consume.

---

## 0. Design principles (the five laws)

1. **Specific beats big.** "Thursdays at 1:14 AM" lands harder than "2.1B tokens". Every hero number needs a *where, when, or compared to what*.
2. **Compare only to yourself or to the physical world.** No global percentiles, no "top 3% of developers", no "most people". We have no population. Comparisons are either **self-relative** (your March vs your October, your median vs your peak) or anchored to **verified public constants** (book lengths, reading speed).
3. **Never confuse the agent with the human.** Agent events (tool calls, autonomous runs) and human touchpoints (your prompts) are separate streams. An overnight autonomous run doesn't make you a night owl. It makes your *agents* night owls, and that's its own, better joke.
4. **Absence is not zero.** If a harness doesn't log something, we say nothing (or say so in the receipt). We never render `0` for a field we never observed.
5. **The joke lands on the situation, never on the person.** Wit comes from precision and self-recognition, not from judging skill, productivity, or worth.

---

## 1. Data substrate & normalization rules (what insights may assume)

The insight layer consumes a **normalized event model** produced by harness adapters. The insights below are specified against these fields. Adapters must state a **capability flag** for each field (`present | absent | partial`).

### 1.1 Normalized entities

| Entity | Key fields | Notes |
|---|---|---|
| `Session` | `session_id`, `harness`, `project_hmac`, `start_ts`, `end_ts`, `is_subagent`, `parent_session_id?`, `source_file_id` | `project_hmac` = HMAC-SHA256(path, *local random salt*). Never a bare hash of the path (see §1.3). |
| `HumanPrompt` | `ts`, `session_id`, `char_len_bucket?` | Only *human-typed* turns. Tool results that harnesses store as "user" messages are **not** human prompts. |
| `AgentRequest` | `ts`, `session_id`, `model_id`, `input_uncached`, `cache_read`, `cache_write_5m?`, `cache_write_1h?`, `output`, `reasoning?`, `dedupe_key` | One row per billable model request after dedupe. |
| `ToolCall` | `ts`, `session_id`, `tool_name`, `tool_family`, `is_error?`, `is_subagent_spawn` | Tool *names* only. Arguments and results are never read. |
| `Compaction` | `ts`, `session_id`, `trigger (auto/manual/unknown)` | From harness-native markers only. |
| `Interrupt` | `ts`, `session_id` | Optional; only from structured flags or exact-match harness sentinels evaluated in memory, never stored as text. |
| `ParseHealth` | `files_seen`, `files_ok`, `lines_seen`, `lines_skipped`, `by_harness` | Feeds the Data Receipt. |

### 1.2 Token normalization (hard rules — get these wrong and every number lies)

| Rule | Why |
|---|---|
| **Dedupe requests** by a stable `(message_id, request_id)` key (or the harness equivalent). | Some harnesses write one JSONL line per content block, repeating the same `usage` object. Summing lines naively inflates tokens 2–5×. |
| **Dedupe across resumed/forked sessions** by event UUID. | Resume/fork can copy prior history into a new file. |
| **Convert cumulative counters to deltas.** | Some harnesses log running totals per session (e.g., a `total_token_usage` field). Summing totals counts the same tokens many times over. |
| **Normalize cache semantics to an additive model:** `total_input = input_uncached + cache_read + cache_write`. | Anthropic-style usage reports `input_tokens` *excluding* cache tokens; OpenAI-style usage reports cached tokens as a *subset* of input tokens. The adapter must subtract, not add, for subset-style providers. |
| **Reasoning tokens are a subset of output** unless the adapter proves otherwise. | Prevents double-counting "thinking" in totals and cost. |
| **Subagent sidechains count toward agent work, never toward human prompts.** | Otherwise orchestration-heavy users look 10× chattier than they are. |

### 1.3 Privacy rules the insight layer inherits

- **Never read:** prompt text, response text, tool arguments, tool results, file contents, file paths (other than for local HMAC), diffs, commit messages.
- **Project identity:** HMAC with a per-install random salt stored locally. A plain SHA of `/home/me/work/acme-billing` is dictionary-attackable; a salted HMAC is not. Project HMACs **never** appear on share cards. Users may assign local nicknames ("the side project") that stay on device.
- **Optional, opt-in:** human-prompt *length buckets* (`<20`, `20–80`, `80–300`, `300–1k`, `1k+` chars). Computed in memory, only the bucket is kept.
- **Interrupt sentinels:** if a harness records interruptions only as a fixed sentinel string, the adapter may exact-match it in memory and emit an `Interrupt` event. No other message text is inspected.

---

## 2. The Honesty Contract

### 2.1 Three classes of claim, three badges

Every rendered number or sentence carries exactly one class. The UI shows a small, consistent glyph. Hover/tap explains the method.

| Class | Glyph | Definition | Examples | Copy rules |
|---|---|---|---|---|
| **Observed** | `●` | Directly counted from logs after normalization. Reproducible bit-for-bit from the same files. | Sessions, human prompts, tool calls by name, tokens by type, compaction events, first/last timestamps, model IDs. | Exact integers OK. Past tense, declarative. |
| **Estimated** | `◐` | Derived via a stated model or external constant with assumptions. | Active minutes, API-equivalent cost, cache savings, "words" from tokens, typing/reading time, parallelism factor. | Always `≈` or a range; ≤ 2 significant figures; method on tap; never on a share card without the `≈`. |
| **Interpretation** | `✦` | Playful framing of observed/estimated data: archetypes, chronotypes, metaphors, nicknames. | "The Conductor", "Nocturnal", "That's 3 Moby-Dicks". | Must cite the evidence it rests on ("because…"). Never phrased as a fact about the person's character, skill, or productivity. |

### 2.2 Banned claims & language lint

The copy system runs a lint pass over every rendered template. Hard-fail on:

- **Population claims:** "top X%", "more than most", "average developer", "rare", "unlike others", "faster than", "percentile". (Exception: if a future opt-in benchmark ships, it gets its own class and glyph. Not v1.)
- **Outcome claims we can't observe:** "shipped", "built", "fixed", "bugs", "features", "lines of code", "time saved", "productivity", "efficient/inefficient developer".
- **Causal claims:** "because you switched to X, you…". Allowed instead: "the same week you switched to X…" (temporal co-occurrence).
- **Mental-state claims:** "you were frustrated / stuck / exhausted / asleep". Allowed instead: "no prompts from you for 6 hours".
- **Unscoped superlatives:** "your biggest day ever". Always scope it: "your biggest day *in the captured window*".

### 2.3 The Captured Window (partial-year honesty)

The story is about **the window we can actually see**, and it says so up front.

**Computation**

1. Per harness, `observed_start = min(event_ts)` and `observed_end = max(event_ts)`, clipped to `[2026-01-01, run_date]` local time.
2. **Retention-cliff detection** per harness: flag `likely_truncated = true` if
   - `observed_start` is within 45 days of `run_date`, **and**
   - the first 7 observed days hold ≥ 50% of the user's median weekly activity (activity starts at full volume rather than ramping up — a cliff, not an onboarding), **or**
   - the harness has a known default retention policy (e.g., a 30-day transcript cleanup setting) and `observed_start ≈ run_date − policy_days ± 3`.
3. The global `CapturedWindow` is the union of per-harness windows, with per-harness bars shown on the Receipt.

**Framing rules**

| Situation | Title treatment | Copy |
|---|---|---|
| Window covers ≥ 10 months of 2026 | "Your 2026" | (no caveat needed beyond the Receipt) |
| Window 2–10 months | "Your 2026 (Apr–Dec)" | "We found logs from April 9 onward. Here's that story." |
| Window < 2 months, truncated | "Your Captured Window: Nov 4 – Dec 3" | "Your harness keeps about 30 days of history, so this is your last month in high definition. The other eleven? Lost to log rotation." + **Next-year CTA**: how to extend retention so 2027 Wrapped sees the whole year. |
| Mixed (one harness full-year, one truncated) | "Your 2026" | Per-chapter footnotes: trends that mix harnesses are computed on the consistent subset (see §2.5). |

Never extrapolate ("at this rate you'd have done X this year"). Never annualize.

### 2.4 Missing fields per harness: present / absent / partial

Each insight declares `requires: [capabilities]`. Resolution:

| Capability status | Behavior |
|---|---|
| `present` for ≥ 90% of in-window activity | Insight eligible. |
| `partial` (10–90%) | Insight eligible **only** if it's a ratio/shape metric computed on the covered subset, with a coverage note ("based on the 64% of sessions that log tool names"). Totals are never shown from partial coverage. |
| `absent` or < 10% | Insight ineligible. Chapter falls back to its next candidate (§5). The Receipt lists "Not available for your setup: …" in neutral language. |

**Never** render a hero card whose value is `0` because a field wasn't logged. A genuine observed zero (e.g., zero subagent spawns from a harness that *does* log spawns) is allowed, but only as a wink inside a card, never as a hero.

### 2.5 Coverage-shift artifacts (the polyglot trap)

If a user moves from Harness A (no tool logs) to Harness B (tool logs) in July, "tool calls" jump from 0 to 4,000/month. That is an **instrument change, not a behavior change**.

Rule: any **trend** (month-over-month, Turning Point, migration arcs) is computed only on metrics whose capability is `present` across the whole compared span. Otherwise it's computed per harness, or the chart shades the uncovered span as hatched "not measured", never as zero.

### 2.6 Time: zones, active time, human vs agent clocks

- **Time zone:** Convert UTC to the machine's current IANA zone by default. If logs carry offsets, use the per-event offset (handles travel). Settings allow overriding. The Rhythm chapter footer reads "Times shown in Asia/Tashkent" (or whatever applies).
- **Day boundary:** a "day" runs 04:00–03:59 local, so a session from 23:00 to 02:00 belongs to one night, not two days. Documented on tap.
- **Active time (◐ estimated):** Build the sorted event stream (human prompts, agent requests, tool calls). Join consecutive events with gap ≤ **10 min** into an active span. Each isolated event is credited **1 min**. A gap > 10 min is idle. Report sensitivity on tap: "with a 5-min threshold: 412 h; with 15-min: 471 h".
- **Wall-clock active time** = union of active spans across *all* sessions (parallel sessions don't stack). **Agent-hours** = sum of per-session active spans (they do). Their ratio is the **Parallelism Factor** (Insight #12).
- **Human clock** = timestamps of `HumanPrompt` only. All chronotype and circadian insights use the human clock.
- **Agent clock** = agent requests + tool calls. Used for "while you were away" insights.

### 2.7 Minimum-evidence thresholds and statistical tests

| Claim type | Minimum evidence | Test / guard |
|---|---|---|
| Any distribution shape (hour-of-day, tool mix) | ≥ 30 underlying events | Otherwise show raw counts, not shares or labels. |
| Chronotype label | ≥ 40 human prompts across ≥ 5 distinct days | Circular resultant length R ≥ 0.25 to claim a peak; else "Round-the-Clock". |
| Weekday vs weekend contrast | ≥ 6 active weekend days **and** ≥ 15 active weekdays | Mann–Whitney U on per-day metric, p < 0.05, plus effect ratio ≥ 1.4× or ≤ 0.7×. |
| Turning Point | ≥ 12 weeks in window, ≥ 4 weeks each side | Permutation test (1,000 shuffles), p < 0.05, plus ratio ≥ 1.5× or ≤ 0.67×. |
| Model migration | New dominant family holds ≥ 50% share for ≥ 4 consecutive weeks after the switch | Otherwise "you dated around" (mix chart, no migration claim). |
| Archetype | ≥ 10 sessions and ≥ 100 tool calls for tool-based archetypes | Below that: provisional "Rookie Card" (§6.1). |
| "Biggest / longest" superlatives | ≥ 5 candidates | Otherwise "your longest session so far". |
| Any streak | ≥ 3 days | Otherwise not a streak; it's "two days in a row" said plainly. |

Multiple-comparison hygiene: the selection engine evaluates many candidate insights. Insights that rely on a significance test use p < 0.01 when more than 5 such tests run for one user (Bonferroni-lite). Story selection never "shops" for significance across alternative definitions; each insight has exactly one pre-registered definition (this doc).

### 2.8 Numbers, rounding, and display

- Observed counts: exact below 10,000; above that, 3 significant figures with a compact suffix ("1.24M"). The exact value is available on tap.
- Estimates: 2 significant figures with `≈` ("≈ $1,900", "≈ 410 hours"). Ranges where uncertainty is wide ("≈ 1.1–1.4M words").
- Percentages: whole numbers unless < 1% ("0.4%"). Never "100%" unless literally exact.
- Money: always labelled **"API list-price equivalent"**, with the price-table date, and never implied to be what the user paid.

### 2.9 The Data Receipt (always shipped, final screen)

A monospace "receipt" listing: files scanned / parsed / skipped lines, per-harness capture windows with truncation flags, capabilities present/absent, every estimate's method and constants (pricing table date, active-time threshold, tokenizer ratio), algorithm version, and "What we never read". It's printable and exportable as JSON. This is our trust artifact, and it doubles as a fun ending ("Thank you for shopping at Agent Wrapped").

---

## 3. Insight Catalog (20 signature insights)

**Legend.** *Class:* ● observed · ◐ estimated · ✦ interpretation. *Requires:* capability flags. *Min:* minimum evidence. *Interest:* how the selection engine scores it (§5.3). *Share-safe:* whether it can appear on a share card by default.

Copy templates show magnitude-banded variants. `{}` are slots. Every template has a "low" variant so sparse users never get a sad card.

---

### Chapter-anchor insights: Rhythm & Time

#### #1 — Circadian Center of Gravity ("Your Solar Noon")
- **Hook:** "Your coding day peaks at **11:47 PM**. Your agents run on Honolulu time."
- **Compute:** Map each human-prompt time to an angle θ = 2π·(minute_of_day/1440). The circular mean gives the peak time; resultant length R ∈ [0,1] measures how concentrated you are. Weighting is per prompt, capped at 30 prompts per day so a single marathon day can't dominate.
- **Chronotype modifier (✦):** Dawn (peak 05:00–09:59), Daylight (10:00–16:59), Twilight (17:00–21:59), Nocturnal (22:00–04:59), Round-the-Clock (R < 0.25).
- **Class:** ● peak time · ✦ chronotype label. **Requires:** human prompt timestamps. **Min:** 40 prompts / 5 days.
- **Visual:** a 24-hour clock face with a glowing arc whose width is 1/R; the hand sweeps to your peak.
- **Copy variants:** R ≥ 0.6: "You're a metronome. Most of your prompts land within two hours of {peak}." R < 0.25: "We tried to find your peak hour. You don't have one. You code like a 24-hour diner."
- **Interest:** distance of the peak from 14:00 (the "boring" midday) + R.

#### #2 — The Witching Hour
- **Hook:** "Your single most active hour of the week: **Thursday, 1 AM**."
- **Compute:** A 7×24 grid of human prompts. Pick the cell with maximum *lift* = cell_count / (row_mean × col_mean / grand_mean), requiring ≥ 8 prompts in the cell. Reported as lift, not raw max, so it surfaces the hour that's *characteristically yours* instead of just "Tuesday 2 PM again".
- **Class:** ● · **Min:** 150 prompts. **Fallback:** the raw-max cell, worded as "your busiest hour".
- **Visual:** a heat-grid that dims everything except the witching cell, which pulses.

#### #3 — The Longest Night
- **Hook:** "**Mar 14 → Mar 15.** 5 h 41 m of continuous active time, 10:52 PM to 4:33 AM."
- **Compute:** The longest single active span (§2.6 gap ≤ 10 min) that overlaps 22:00–05:00 local, measured in active time, not wall clock. It must include ≥ 3 human prompts, so an unattended agent can't win it.
- **Class:** ◐ duration (estimated active time) · ● timestamps. **Min:** ≥ 1 qualifying span ≥ 60 min. **Fallback:** "The Longest Day" (same algorithm, any hour).
- **Visual:** a night-sky timeline: stars = prompts, comet trails = agent bursts, dawn gradient at the end.
- **Wink:** "Sunrise in Tashkent that day: 6:31 AM. You made it with two hours to spare." (Sunrise from a bundled offline solar calculation using the time zone's reference city. Optional, ● computed.)

#### #4 — Streaks & The Long Exhale
- **Hook (streak):** "**23 days in a row** (Aug 4 – Aug 26)."
- **Hook (exhale):** "Then you vanished for **11 days**. Your agents waited patiently. They're good at that."
- **Compute:** Active day = ≥ 1 human prompt **and** ≥ 5 active minutes (filters out a 30-second accidental open). Streak = longest run of consecutive active days. Exhale = longest gap between active days *inside* the window (never counting time before the window starts).
- **Class:** ● · **Min:** streak ≥ 3; exhale ≥ 4 days and window ≥ 30 days.
- **Tone rule:** The exhale is always framed warmly (rest is good). It's never "inactive".

#### #5 — Weekday You vs. Weekend You
- **Hook:** "Weekend-you has a different personality. Longer sessions (**2.3×**), a different favorite model, and **4 projects** weekday-you never touches."
- **Compute:** Compare per-day distributions: active minutes, model-family mix, distinct project HMACs, tool family mix. Report only dimensions that pass §2.7 (Mann–Whitney p < 0.05 and effect ≥ 1.4×). Projects are counted, never named.
- **Class:** ● · **Min:** 6 weekend + 15 weekday active days.
- **Fallback:** if no dimension passes, "Weekday or weekend, you're the same person. Consistency is a personality too." (only if both thresholds are met). Otherwise drop the card.

---

### Craft & Tools

#### #6 — Tool-Use Signature & the Read:Edit Ratio
- **Hook:** "Read:Edit ratio **4.2 : 1**. You measure four times and cut once."
- **Compute:** Map tool names to families with a versioned lookup table:
  - **Investigate:** read, grep/search, glob/list, LSP lookups
  - **Modify:** edit, write, multi-edit, apply-patch
  - **Execute:** bash/shell/terminal, run tests
  - **Delegate:** task/agent/subagent spawn
  - **Research:** web search/fetch, docs MCP
  - **Plan:** todo/plan tools
  - **Integrate:** other MCP tools, grouped by server name *only* when the server name is a well-known public integration. Otherwise "custom MCP".
  - Unknown names → "Other". They're never displayed raw if they look user-defined (heuristic: not in the known table).
- Signature = the family share vector. Read:Edit = Investigate / Modify.
- **Class:** ● shares · ✦ the "measure twice" framing. **Requires:** tool names. **Min:** 100 tool calls.
- **Copy bands:** ratio > 3: "measure four times, cut once". 0.8–3: "balanced. You look, then you leap". < 0.8: "edit first, ask questions later. Bold."
- **Visual:** a hexagonal radar "fingerprint" that morphs month by month when scrubbed.

#### #7 — Bounce-Back Rate (Error Recovery)
- **Hook:** "Your agents hit **3,412 tool errors**. **96%** were followed by a successful call of the same family within 3 steps."
- **Compute:** For each `ToolCall` with `is_error = true`, look ahead in the same session for the next call in the same family with `is_error = false` within 3 calls. Recovery rate = recovered / errors. Also reports the "nemesis tool": the family with the highest error rate (≥ 50 calls).
- **Class:** ● · **Requires:** `is_error` present. **Min:** 30 errors.
- **Tone rule:** errors belong to the agent and the environment, never the human. "Your agents' nemesis: the shell (8.1% error rate). Bash always wins the first round."

#### #8 — The Leash Length (Delegation Dial)
- **Hook:** "Median leash: **7 tool calls per prompt**. Longest leash: **212 tool calls, 1 h 48 m**, from a single prompt."
- **Compute:** For each human prompt, count agent tool calls (including subagent calls, attributed to the parent) until the next human prompt or session end. Report the median, the p90, and the max. The max-leash card shows the run's *shape* (tool-family timeline) without any content.
- **Class:** ● counts · ◐ the duration of the max run. **Requires:** human prompts + tool calls. **Fallback without tool names:** count agent requests per prompt ("turns per prompt").
- **Copy bands:** median ≤ 2: "Short leash. You and your agent talk like pair programmers." median ≥ 15: "Long leash. You hand over the keys and go make coffee."

#### #9 — Prompt Brevity *(opt-in only)*
- **Hook:** "Median prompt: **under 80 characters**. You speak in haiku and your agents answer in novellas."
- **Compute:** Share of human prompts in each length bucket (§1.3), paired with median output tokens per prompt to form the "haiku → novella" contrast (tokens per character of prompt, bucketed).
- **Class:** ● · **Requires:** opt-in length buckets. **Min:** 50 prompts.
- **Privacy:** buckets only; the longest prompt is reported as a bucket ("1k+ characters, 4 times").

---

### Delegation & Orchestration

#### #10 — The Orchestra (Subagent Conductor)
- **Hook:** "You spawned **1,204 subagents**. Your biggest orchestra: **9 at once**, on May 14 at 3:12 PM."
- **Compute:** Spawns = `is_subagent_spawn` calls (or subagent sessions linked by `parent_session_id`). Max concurrency = maximum overlap of subagent active intervals (sweep line). Also "the delegation month": the month with the highest spawns per human prompt.
- **Class:** ● · **Requires:** subagent spawn or subagent session linkage. **Min:** 10 spawns.
- **Visual:** a conductor's baton; each subagent becomes an instrument line on a stave that lights up in parallel.

#### #11 — Context Cliff Diving (Compaction Survival)
- **Hook:** "You pushed context to the cliff **47 times**. **44** sessions kept going (median **31 more turns**) after the fall."
- **Compute:** Count compactions. "Survived" = the session has ≥ 5 further agent requests after compaction. Also "Closest call": max per-request context fill = (input_uncached + cache_read + cache_write) / model_context_window (from a versioned model table). The fill is only shown when the model's window is known.
- **Class:** ● counts · ◐ fill % (depends on the model table). **Requires:** compaction markers (for survival) and per-request token breakdown (for fill).
- **Fallback:** without compaction markers but with token breakdown, show "Closest call: 97% full" alone.

#### #12 — Parallelism Factor
- **Hook:** "**1,930 agent-hours** in **≈ 610 wall-clock hours**. You ran at **3.2×**. You were the manager."
- **Compute:** §2.6: Σ per-session active time ÷ union active time.
- **Class:** ◐ · **Min:** factor ≥ 1.2 to be shown as a hero. Below that it's a wink inside the Rhythm chapter ("mostly one thing at a time").

#### #13 — The Unattended Hours
- **Hook:** "**41 hours** of agent work happened with no prompt from you for 30+ minutes. Somebody was working the night shift. It wasn't you."
- **Compute:** Agent-clock active time inside intervals where the last human prompt was > 30 min earlier and the session was still producing agent events. Peak unattended run reported separately.
- **Class:** ◐ · **Requires:** human + agent timestamps. **Min:** ≥ 2 h total.
- **Language guard:** "no prompt from you", never "while you slept".

---

### Peak Moment

#### #14 — The Main Event (Deepest Session)
- **Hook:** "**Sep 9.** 6 h 12 m active. 1,203 tool calls. 3 compactions. 9 subagents. What happened? We genuinely don't know. We didn't look."
- **Compute:** Three candidates: *Longest* (active time), *Busiest* (tool calls, or agent requests if tool names are absent), *Heaviest* (total input tokens processed). For each, extremity = value / user's session median. Pick the candidate with the highest extremity; the others become "runner-up" chips.
- **Visual:** the session as a **heartbeat EKG**: event density per minute, colored by tool family, with compaction markers as ⚡ and subagent spawns as branching lines. No content anywhere, and that is the joke.
- **Class:** ● counts · ◐ active time.

#### #15 — Peak Day & Quietest Week
- **Hook:** "Your loudest day: **Oct 22** (14 sessions, 4 projects). Your quietest full week: **Jul 7–13**. Just 2 prompts. Hope the beach was nice." *(the beach line is only used if the week is ≥ 85% quieter than median; still phrased as a hope, not a claim)*
- **Compute:** Day with max active minutes; week (Mon–Sun) with minimum prompts among weeks fully inside the window, excluding weeks with zero (those are part of the Exhale, #4).
- **Class:** ● / ◐.

---

### Evolution

#### #16 — Model Migration Arc
- **Hook:** "**Q1** you were a Sonnet regular. On **Mar 12** you moved to Opus and never looked back. **82%** of your requests since."
- **Compute:** Map model IDs to `vendor / family / version` via a versioned table. Weekly share by family (requests, not tokens, to avoid cache-heavy skew; a token view is available on toggle). Migration = the first week where a new family's share ≥ 50% and stays ≥ 50% for ≥ 4 weeks. Also "first sighting": the first date each model ID appears in *your* logs. If the model table contains a public release date, it adds "**2 days** after release" (● factual, with the table citing its source).
- **Class:** ● · **Fallback:** no migration → "You dated around" (mix chart), or single family → "Monogamous: 100% {family}. Loyalty this strong deserves a ring."
- **Visual:** a stacked-area "river" of model families across the window, with a flag planted at the migration week.

#### #17 — Harness Polyglot Profile
- **Hook:** "**4 harnesses.** Loyalty index **0.31** (1 = monogamous). Your defection: **June**, when {Harness B} overtook {Harness A}."
- **Compute:** Loyalty = 1 − normalized Shannon entropy of human-prompt share across harnesses. "Switch days" = days with ≥ 2 harnesses active. "Defection" = the first week where a different harness becomes dominant and stays dominant ≥ 4 weeks.
- **Class:** ● entropy/share · ✦ "loyalty" framing.
- **Coverage guard:** §2.5. Capability differences between harnesses are shown as a hatched band on the river chart.

#### #18 — The Turning Point
- **Hook:** "Something changed the week of **May 4**. Your weekly prompts jumped **2.4×** and stayed there. (Same week you started using subagents. Coincidence? Statistically, we can only say it was the same week.)"
- **Compute:** Weekly series of human prompts (primary) or active minutes (secondary). For each candidate split t with ≥ 4 weeks on each side, compute log(mean_after / mean_before). Select the max |log ratio|, then run a permutation test (1,000 shuffles of week order) at p < 0.05 with ratio ≥ 1.5× or ≤ 0.67×. Annotate with co-occurring "firsts" (first subagent, migration week, new harness) within ±1 week, using temporal language only.
- **Class:** ● the change · ✦ the annotation. **Min:** 12 weeks.
- **Fallback:** no change point → "Steady state. No turning point, just a long straight road." (only for ≥ 12 weeks; otherwise drop).

---

### Scale & Economics

#### #19 — Honest Scale (tokens → the physical world)
- **The core honesty move:** split tokens into three piles and never mix them in one metaphor:
  1. **Written:** output tokens (what agents produced for you). *This is the metaphor pile.*
  2. **Read fresh:** uncached input + cache writes.
  3. **Re-read:** cache reads (usually the overwhelming majority, and the reason naive "you used 2B tokens!" claims mislead).
- **Hooks:**
  - "Your agents **wrote ≈ 14 million tokens**. That's **≈ 18 copies of War and Peace**. (Or one very thorough README.)"
  - "For every token your agents wrote, they read **212**. Most of it they'd read before. That's what the cache is for."
  - "Typing that output yourself at 40 wpm: **≈ 2.1 working years**." (◐)
  - "Reading it at 238 wpm: **≈ 4.5 months** of 9-to-5." (◐)
- **Reference constants (build-time verified, not hand-typed):** Each anchor text is **tokenized at build time** with each provider's tokenizer (e.g., the provider token-counting endpoint, or `o200k`-family for OpenAI models). The token count is stored in `reference_anchors.json` with source edition, word count, tokenizer, and date. The metaphor uses *the tokenizer matching the majority model family* of the user's output tokens, and the method note reports the error band. Planning values (to be replaced by measured token counts):

  | Anchor | Approx. words (edition-dependent) | Use |
  |---|---|---|
  | *Moby-Dick* | ≈ 206k | small-to-mid output totals |
  | *The Lord of the Rings* (3 vols) | ≈ 455k–480k | mid |
  | *War and Peace* (English translations) | ≈ 560k–590k | mid |
  | *The Complete Works of Shakespeare* | ≈ 880k | large |
  | *Harry Potter* series (7 books) | ≈ 1.08M | large |
  | *In Search of Lost Time* | ≈ 1.2M–1.3M | very large |
  | English Wikipedia (text) | ≈ 4–5B (snapshot-dated) | massive re-read pile only, with snapshot date |
  | A specific pinned RFC (e.g., RFC 9110) | measure | technical small anchors |
  | Linux kernel source at a pinned tag | measure tokens directly; don't convert from LOC | massive, code-flavored |

  Public-domain texts are tokenized from a pinned Project Gutenberg file (hash recorded). In-copyright works use published word counts × the measured tokens-per-word ratio of a public-domain novel in the same language, and are marked `≈` with a ±15% band. Wikipedia and Linux are pinned to a dated snapshot or tag.
- **Anchor picker:** choose the anchor whose multiple lands in **[1.5, 60]** (multiples outside that range feel either trivial or meaningless). Prefer integer-ish multiples. Never stack metaphors on one card.
- **Constants:** 0.75 words/token (English prose; flagged as a poor fit for code-heavy output, so it's only used when stating *words*). 40 wpm typing (commonly cited adult average). 238 wpm silent reading (Brysbaert 2019 meta-analysis, non-fiction). 2,000 h per working year, 160 h per working month.
- **Class:** ● token piles · ◐ anything in words/time · ✦ the metaphor.

#### #20 — Cache Mastery & API-Equivalent Value
- **Hooks:**
  - "**93%** of everything your agents read came from cache."
  - "At list API prices, your year would have cost **≈ $4,800**. Without the cache: **≈ $31,000**. The cache saved **≈ $26,000**, and none of that is money you actually paid if you're on a subscription."
- **Compute:**
  - Cache hit rate = cache_read / (input_uncached + cache_read + cache_write). Shown only where cache fields are `present`.
  - API-equivalent cost = Σ over requests of `price(model, date)` × tokens by type: input, output, cache_write_5m, cache_write_1h, cache_read, including long-context tier pricing where the model has one.
  - No-cache counterfactual = treat every cache_read and cache_write token as uncached input. **Net cache savings** = counterfactual − actual. This can be negative for users with many cache writes and few reads, and if so, we say so honestly: "Your cache writes cost more than they saved. Short sessions don't stay long enough to reuse context."
  - The pricing table is versioned (`pricing_table_version`, `effective_date`, source URLs). Unknown models → excluded from the cost total and listed in the Receipt ("3% of requests used models without public pricing; excluded").
- **Labeling (mandatory):** "API list-price equivalent (◐) as of {date}. Excludes batch discounts, negotiated pricing, and subscription plans. Not what you paid."
- **Share-safe:** **No by default.** Spend can reveal employer or plan details. The user can toggle it on.

---

### Bonus micro-insights (winks, not heroes)

Small single-line cards the selection engine can sprinkle in to change pace:

| Wink | Compute | Example |
|---|---|---|
| **First words of 2026** | First human prompt timestamp in the window | "Your first prompt of 2026: **Jan 1, 00:12**. You didn't even finish the champagne." (Only if within the first 6 h of the year; otherwise neutral.) |
| **Last call** | Latest-ever prompt time-of-day | "Latest prompt: **4:58 AM**. The birds were up. So were you." |
| **Thinking vs. talking** | reasoning / (output − reasoning), where reasoning is reported | "Your agents thought **3.1×** more than they said. Relatable." |
| **The Interrupter** | Interrupt events per 100 prompts (where available) | "You hit the brakes **212 times**. Steering is a skill." |
| **Project constellation** | Distinct project HMACs, top project's share, "one-night stands" (projects seen in exactly 1 session), "longest relationship" (max first→last span) | "**31 projects.** 12 one-night stands. One true love: 61 different days." |
| **New-model day-one** | First use of a model within 3 days of its public release (needs a release table) | "You were on {model} **36 hours** after release. Early adopter energy." |

---

## 4. Narrative Arc: ten chapters

The arc follows a classic shape: **trust → hook → recognition → craft pride → climax → reflection → awe → identity → agency**. It alternates dense and light beats so a 12-minute experience never feels like a spreadsheet.

**Pacing grammar (every chapter):** at most **3 cards**. The first is a **hero card** (one big number or one big visual), the second a **texture card** (shape or distribution), the third an optional **wink** (one-liner, a palate cleanser). Chapters with nothing strong *collapse* (§5). The total card budget scales with data density (§5.2).

| # | Chapter | Emotional beat | Pacing | Hero candidates (in priority order) | Signature reveal / interaction |
|---|---|---|---|---|---|
| 0 | **Discovery & Consent** | Safety, curiosity, *"oh, it's actually local"* | Slow, calm, quiet | Harnesses found, files/sessions counted | Harness icons light up as each is detected; live counters tick. A visible "**We will never read:** prompts · code · file paths · tool output" panel with toggles for opt-ins (prompt length buckets, interrupt sentinels). Nothing is computed until you press **Begin**. |
| 1 | **The Cold Open** | Surprise, *"wait, really?"* | Sudden. Black screen, one number | Agent-hours (#12) · First Words of 2026 · Captured Window | A single number counts up out of darkness, followed by the Captured Window title card ("Your 2026" or "Your Captured Window: Nov 4 – Dec 3"). Honesty is set in the first 20 seconds. |
| 2 | **Rhythm & Time** | Recognition, *"that's so me"* | Warm, rhythmic, musical | #1 Solar Noon · #2 Witching Hour · #4 Streaks/Exhale · #5 Weekend You | A clock-face hand sweeps to your peak. The heat-grid dims to one pulsing cell. Your chronotype modifier is *revealed here but held back* for the archetype chapter (a set-up and payoff). |
| 3 | **Craft & Tools** | Pride, gentle teasing | Medium, crisp, tactile | #6 Read:Edit · #7 Bounce-Back · #9 Prompt Brevity | A hex fingerprint draws itself, then morphs month to month as you scrub. Tap a tool family to see its sparkline. |
| 4 | **Delegation & Orchestration** | Power, *"I was running a team"* | Builds. Layered, polyphonic | #10 Orchestra · #12 Parallelism · #8 Leash · #13 Unattended Hours · #11 Cliff Diving | Instrument lines stack up on a stave as concurrency climbs to your max. "9 at once" lands on a chord. |
| 5 | **The Main Event** | Climax, awe, a little absurdity | Slows to a single moment, then a big reveal | #14 Deepest Session · #3 Longest Night · #15 Peak Day | A full-screen EKG of the session plays in real-time-compressed form (30 s), with ⚡ at each compaction. It ends on "What happened? We don't know. We didn't look." (The privacy promise becomes the punchline.) |
| 6 | **Evolution** | Reflection, narrative *"you changed"* | Slow, cinematic, scrollable | #16 Model Migration · #17 Harness Polyglot · #18 Turning Point | A horizontal river of the window with flags planted at migration and defection weeks and a lightning mark at the Turning Point. Scrubbing replays your year. |
| 7 | **Scale & Economics** | Awe, then grounded honesty | Big swing, then a calm footnote | #19 Honest Scale · #20 Cache Mastery | Three piles (Written / Read Fresh / Re-read) drop in as stacks of books. The Re-read pile towers, then **compresses ×10** as the cache "kicks in" (a visual of savings). The cost card carries its ◐ label in-frame, not hidden in a footnote. |
| 8 | **Your Archetype** | Identity, delight, *"screenshot this"* | Drumroll, then reveal | §6 archetype + chronotype modifier | A card-flip reveal: "**Nocturnal Conductor**". Below it, "Why you got this" lists 3 evidence chips with raw values, a runner-up, and "what would change it". |
| 9 | **The Artifact (Share Studio + Receipt)** | Agency, closure | Interactive, unhurried | Share card builder · Data Receipt | You pick 3 stats from your eligible insights. Defaults are privacy-safe (no cost, no project info, no exact dates unless toggled). Export PNG/SVG. Then the Receipt prints with a thermal-paper animation and closes the story. |

**Transitions.** Each chapter ends on a one-line *bridge* that sets up the next ("All that rhythm needed instruments. Let's see what you played.").

**Re-entry.** Every chapter is deep-linkable, and a progress strip lets users skip ahead. Shareable moments are bookmarked automatically.

**Duration targets.** Starter ≈ 3 min · typical ≈ 7 min · massive ≈ 10–12 min (more cards are *available*, not *mandatory*; extras live behind "more about this" drawers).

---

## 5. Adaptive Storytelling System

### 5.1 Pipeline

```
Normalized events
  → Capability resolution (per harness × field: present/partial/absent)
  → Captured Window + truncation flags
  → Feature extraction (all insights computed that are eligible)
  → Evidence gating (§2.7 thresholds, tests)
  → Interest scoring (§5.3)
  → Chapter assembly (slot filling with fallbacks, collapse/merge rules)
  → Copy selection (magnitude bands, tone profile)
  → Language lint (§2.2)  → Render
```

Everything is deterministic given the same input files and settings (seeded only where a permutation test needs randomness, with the seed derived from the data hash). Rerunning Wrapped produces the same story.

### 5.2 Density tiers (card budget)

| Tier | Sessions in window | Active days | Card budget | Chapters |
|---|---|---|---|---|
| **Micro** | 1–10 | 1–5 | 5–7 | 0, 1, (2+3 merged as "Your First Sessions"), 5, 8 (Rookie Card), 9 |
| **Small** | 11–60 | 6–20 | 8–11 | All eligible; Evolution usually collapses |
| **Medium** | 61–400 | 21–90 | 12–16 | All eligible |
| **Large** | 401–1,500 | 90+ | 16–20 | All, with "more" drawers |
| **Massive** | 1,500+ | 150+ | 20 (hard cap) | All, strictest selection, with drawers |

### 5.3 Interest scoring (choosing which cards make the cut)

For each eligible insight *i*:

```
interest(i) = confidence(i) × surprise(i) × freshness(i)

confidence ∈ {1.0 observed-complete, 0.8 observed-partial-coverage, 0.7 estimated, 0.6 test-borderline (0.01<p<0.05)}
surprise   = clamp(|log(value / neutral_anchor)| / log(scale), 0, 1)   # per-insight neutral & scale (in spec registry)
             e.g. Solar Noon: neutral=14:00, scale=6h (circular distance)
                  Peak Day: neutral=user median day, scale=10×
                  Read:Edit: neutral=1.5, scale=4×
freshness  = 0.7 if the insight repeats a fact already shown in an earlier card, else 1.0
```

Chapter heroes are the top-scoring eligible insights from that chapter's candidate list. A chapter with no candidate scoring ≥ **0.25** collapses, and its best item (if ≥ 0.15) becomes a wink inside the neighboring chapter.

### 5.4 Fallback ladders (each chapter always has a plan B and C)

| Chapter | Plan A | Plan B (missing capability) | Plan C (sparse data) | Collapse rule |
|---|---|---|---|---|
| 2 Rhythm | Solar Noon + Witching Hour + Streak | Agent-clock rhythm, labelled "your agents' rhythm" (if human prompts can't be separated) | "Your sessions on a clock": raw dots, no labels | Never collapses (timestamps are universal) |
| 3 Craft | Tool Signature + Bounce-Back | Conversation shape: turns/prompt, session length distribution | Merge into Rhythm as one wink | Collapses if neither tools nor turns are present |
| 4 Delegation | Orchestra + Parallelism | Leash via agent requests/prompt; Parallelism (timestamps only) | Parallelism wink only | Collapses for single-session-at-a-time users without subagents |
| 5 Main Event | Deepest Session (EKG, tool-colored) | EKG with request density only (monochrome) | "Your longest session so far" | Never collapses (needs ≥ 1 session) |
| 6 Evolution | Migration + Polyglot + Turning Point | Model river only | "Your stack" snapshot (single card, no trend) | Collapses if window < 4 weeks → becomes a "Your Stack" wink in Scale |
| 7 Scale | Three piles + Cache Mastery + Cost | Two piles (input/output) without cache; cost from total tokens with a caveat; **no savings claim** | Output-only metaphor | Never collapses if any token counts exist; if *no* token data at all → replaced by "Volume": prompts, sessions, agent-hours |
| 8 Archetype | Full archetype + modifier | Archetypes restricted to eligible ones (e.g., timing-only set) | Rookie Card (provisional) | Never collapses |

### 5.5 Tone profiles

The copy system has three registers, chosen by tier, which users can override:

- **Rookie** (Micro): encouraging, origin-story framing, no "only". ("Every Wrapped starts somewhere. Yours starts on Nov 18 at 9:41 PM.")
- **Classic** (Small–Large): dry, warm, specific.
- **Legend** (Massive): deadpan awe, self-aware about excess. ("We had to add a hard cap to this chapter. For you.")

---

## 6. Developer Archetypes

### 6.1 Structure

Final title = **[Chronotype modifier] + [Archetype]**, e.g., *Nocturnal Conductor*, *Daylight Archaeologist*, *Round-the-Clock Nomad*. This gives 5 × 11 = 55 combinations, enough variety that two friends rarely match, without horoscope-sized ambiguity.

The archetypes come in **five opposed axes plus one composite**, so each one means something by contrast:

| Axis | Pole A | Pole B |
|---|---|---|
| Autonomy | **The Architect** (long leash) | **The Pair Programmer** (short leash) |
| Approach | **The Archaeologist** (investigate-heavy) | **The Surgeon** (modify-heavy, quick sessions) |
| Cadence | **The Metronome** (steady) | **The Sprinter** (bursty) |
| Scale-out | **The Conductor** (subagents & parallelism) | — (absence isn't an archetype) |
| Depth | **The Deep Diver** (long sessions, compactions) | — |
| Breadth | **The Nomad** (multi-harness, multi-model) | — |
| Toolbelt | **The Shell Whisperer** (execute-heavy) | — |

Plus a fallback: **The Free Radical**.

### 6.2 Features (all self-computed, no population data)

```
clamp01(x) = min(1, max(0, x))
s(F, lo, hi) = clamp01((F - lo) / (hi - lo))     # editorial anchors, versioned, NOT percentiles
```

| Feature | Definition | Requires |
|---|---|---|
| `leash_med` | median tool calls (or agent requests) per human prompt | prompts + tools/requests |
| `inv_share` | Investigate-family share of tool calls | tool names |
| `mod_share` | Modify-family share | tool names |
| `exec_share` | Execute-family share | tool names |
| `sub_rate` | subagent spawns per 100 human prompts | spawns |
| `par_factor` | Parallelism Factor (#12) | timestamps |
| `deep_share` | share of active time in sessions with ≥ 90 active min | timestamps |
| `compact_rate` | compactions per 10 sessions | compaction markers |
| `active_ratio` | active days ÷ days in window | timestamps |
| `gini_daily` | Gini coefficient of daily active minutes over active-window days (including zero days between first and last activity) | timestamps |
| `harness_H` | normalized entropy of harness share | ≥ 1 harness |
| `model_H` | normalized entropy of model-family share | model IDs |
| `sess_med` | median session active minutes | timestamps |

### 6.3 Scoring formulas (v1 anchors)

| Archetype | Score | Gate (must hold) | Evidence chips shown |
|---|---|---|---|
| **The Conductor** | 0.6·s(sub_rate, 2, 25) + 0.4·s(par_factor, 1.2, 3.0) | sub_rate ≥ 2 **or** par_factor ≥ 1.5 | spawns, max orchestra, parallelism |
| **The Architect** | s(leash_med, 6, 25) | ≥ 50 prompts | median leash, longest leash |
| **The Pair Programmer** | s(−leash_med, −4, −1) (i.e. 1 at ≤ 1, 0 at ≥ 4) × s(prompts_per_active_hour, 4, 15) | ≥ 50 prompts | median leash, prompts/hour |
| **The Archaeologist** | s(inv_share / max(mod_share, 0.01), 2, 6) | ≥ 100 tool calls | Read:Edit ratio, top investigate tool |
| **The Surgeon** | 0.6·s(mod_share, 0.25, 0.45) + 0.4·s(−sess_med, −45, −10) | ≥ 100 tool calls | edit share, median session length |
| **The Shell Whisperer** | s(exec_share, 0.30, 0.55) | ≥ 100 tool calls | execute share, bounce-back rate on shell |
| **The Deep Diver** | 0.5·s(deep_share, 0.25, 0.65) + 0.5·s(compact_rate, 0.5, 4) | ≥ 10 sessions; compaction term dropped (weights renormalized) if markers absent | longest session, compactions survived |
| **The Nomad** | 0.6·s(harness_H, 0.3, 0.8) + 0.4·s(model_H, 0.4, 0.85) | ≥ 2 harnesses **or** ≥ 3 model families | harness count, loyalty index, migration |
| **The Metronome** | 0.5·s(active_ratio, 0.4, 0.85) + 0.5·s(−gini_daily, −0.6, −0.3) | window ≥ 28 days | active-day ratio, longest streak |
| **The Sprinter** | s(gini_daily, 0.55, 0.85) × s(peak_day / median_active_day, 3, 10) | window ≥ 28 days | peak day, peak ÷ median |

**Selection.**
1. Compute scores for all archetypes whose requirements are `present` and whose gates hold.
2. Winner = highest score ≥ **0.5**. Ties (within 0.03) are broken by this fixed priority: Conductor > Deep Diver > Architect > Nomad > Archaeologist > Shell Whisperer > Surgeon > Pair Programmer > Sprinter > Metronome (rarer, more distinctive behaviors first).
3. Runner-up = second-highest ≥ 0.4 ("with a streak of Archaeologist").
4. If no score ≥ 0.5 → **The Free Radical**: "We ran ten archetype models. You scored under 0.5 on all of them. You refuse to be categorized, and frankly we respect it." Shows the user's top three partial scores as a mini radar.
5. **Rookie Card** (Micro tier or below minimums): "Archetype loading… Early signals point to **{top eligible}** (confidence: low). Come back with more sessions."

**Transparency panel ("Why you got this").** Shows the three features with the highest weighted contribution, raw values, the anchors used, and "**What would change it**", the nearest competing archetype and the feature change that would flip it ("Spawn ~40 more subagents per month and you're a Conductor."). Anchors are documented as *editorial calibration points tuned on synthetic fixtures*, not as population norms, and say so on the panel.

**Calibration plan.** Generate a synthetic fixture suite (one per §7 profile plus 20 randomized), and require that (a) every archetype is reachable, (b) no archetype wins > 30% of randomized fixtures, (c) each of the five §7 profiles gets a *different* top archetype. Re-tune anchors only via a versioned change with fixture diffs.

### 6.4 Archetype copy (non-cringe rules: specific, short, evidence-first, no zodiac adjectives)

| Archetype | Tagline | One-line body (slots filled with evidence) |
|---|---|---|
| The Conductor | "You don't code. You orchestrate." | "{spawns} subagents, up to {max} at once. The baton suits you." |
| The Architect | "Long leash, clear blueprint." | "Median {leash} tool calls per prompt. You describe the building and leave." |
| The Pair Programmer | "Two keyboards, one brain." | "A prompt every {n} tool calls. You steer like it's a rally car." |
| The Archaeologist | "Measure four times. Cut once." | "{ratio}:1 reading to editing. Nothing gets touched until it's understood." |
| The Surgeon | "In, out, closed." | "{mod}% edits, {sess} minute median sessions. Clean incisions." |
| The Shell Whisperer | "The terminal is your love language." | "{exec}% of tool calls hit the shell. It fought back {err}% of the time. You won." |
| The Deep Diver | "You go where the context runs out." | "{h} h longest session, {c} compactions survived. Breathing is optional." |
| The Nomad | "Every harness is home. None of them are." | "{k} harnesses, {m} model families, loyalty index {L}." |
| The Metronome | "Show up. Every. Day." | "Active {pct}% of days, longest streak {s}. Steady is a superpower." |
| The Sprinter | "Long silences. Huge bursts." | "Your peak day was {x}× your typical day. You don't jog." |
| The Free Radical | "Unclassifiable." | (see above) |

---

## 7. Adaptive Experience Matrix: five profiles

### 7.1 At a glance

| Chapter | Starter | Night-Owl Power User | Polyglot Switcher | Quiet Specialist | Partial-Metadata User |
|---|---|---|---|---|---|
| 0 Consent | Full | Full (+ "this may take ~20 s" progress) | Full, 4 harness icons light | Full | Full + data-health preview ("3 files had damaged lines; we'll skip them") |
| 1 Cold Open | "Your First Sessions" + window title | Agent-hours hero (Legend tone) | Window title + harness count | Captured window + "61 days" framed as selective | Window title; per-harness truncation notes |
| 2 Rhythm | Sessions-on-a-clock (raw dots) + First Words | Solar Noon (Nocturnal) + Witching Hour + Longest Night teaser | Solar Noon + Weekend You | Solar Noon + Long Exhale (warm) | Solar Noon on harnesses with human prompts; agent-clock fallback otherwise |
| 3 Craft | Merged into Rhythm as one wink, or tool mix as raw counts if ≥ 30 calls | Fingerprint + Bounce-Back | Fingerprint on the *tool-logging subset* + coverage note | Read:Edit (likely Archaeologist) | **Conversation shape** (turns/prompt, session length) |
| 4 Delegation | Collapsed | Orchestra (hero) + Parallelism + Unattended Hours | Leash + Parallelism | Leash (long) + Cliff Diving | Parallelism only (timestamps) |
| 5 Main Event | "Your longest session so far" | Deepest Session EKG (full color) | Deepest Session | **Hero chapter**: Deepest Session + Longest Night | Monochrome EKG (request density) |
| 6 Evolution | Collapsed → "Your Stack" wink | Model river + Turning Point | **Hero chapter**: harness river + migration + Turning Point | Model river (likely monogamous) | Model river (if model IDs exist); else collapsed |
| 7 Scale | Output metaphor (Moby-Dick scale, or a pinned RFC if tiny) | Three piles + cache + cost (cost hidden from share by default) | Three piles on cache-capable harnesses; others in "uncached" bucket with note | **Hero chapter**: Cache Mastery | Two piles, no savings claim; "Volume" if no tokens at all |
| 8 Archetype | Rookie Card | e.g. Nocturnal Conductor | e.g. Twilight Nomad | e.g. Daylight Deep Diver / Archaeologist | Restricted set (timing-only archetypes possible), noted in the panel |
| 9 Studio + Receipt | Rookie share card | Full studio (20 eligible stats) | Full studio | Full studio | Full studio; Receipt highlights skipped lines & absent capabilities |
| **Cards** | ~6 | 20 (cap) | ~16 | ~12 | ~10–13 |

### 7.2 Profile walkthroughs

#### A) The Starter (3–10 sessions, single harness, partial month)
- **Risk:** empty charts, sad zeros, archetype nonsense from 4 sessions.
- **Strategy: Origin Story mode.** The frame shifts from "your year" to "your beginning".
  - Cold open: "**Nov 18, 9:41 PM.** Your first session. Since then: 7 sessions, 4 h 10 m with your agents."
  - Rhythm: no Solar Noon (< 40 prompts). Instead, 7 dots on a clock face, unlabelled, plus "First Words".
  - Main Event: "Your longest session so far: 1 h 22 m, 214 tool calls."
  - Scale: output tokens anchored to the smallest anchor where the multiple is ≥ 1.5 (an RFC, a novella). If even that fails: "Your agents wrote ≈ 38,000 words. That's a NaNoWriMo novel, about 3/4 of one." (NaNoWriMo-style 50k goal as an anchor, marked ✦.)
  - Archetype: **Rookie Card** with low-confidence early signal and a "come back in 2027" hook.
  - Studio: a "Rookie Card" share template designed to look *intentional and collectible*, not lesser.
- **Never shown:** streaks < 3, distributions < 30 events, Turning Point, migration, percent changes on tiny bases.

#### B) The Night-Owl Power User (1,500+ sessions, multi-harness, heavy subagents & compactions)
- **Risk:** overload, inflated numbers from double counting, parallel sessions "exceeding 24 h/day".
- **Strategy: Legend tone, ruthless curation.**
  - Dedupe and delta rules (§1.2) are critical. Parallel sessions use union active time (wall clock) vs agent-hours, and that contrast *becomes* a hero (Parallelism Factor 3.2×).
  - Human-clock chronotype vs agent-clock: if the user is Nocturnal *and* has big Unattended Hours, contrast them: "You code at midnight. Your agents keep going till 6."
  - Delegation chapter is the hero: Orchestra (max concurrency), Cliff Diving (47 compactions, 44 survived).
  - Card cap at 20; extras go into "more" drawers. Interest scoring has the most work to do here.
  - Performance: 1,500+ sessions × large JSONL → streaming parse, incremental feature computation, progress UI in Chapter 0.
  - Cost: likely large; framed with maximal labeling and default-off on share cards.

#### C) The Polyglot Switcher (4 harnesses, clear mid-year migration)
- **Risk:** coverage-shift artifacts (fake trends), inconsistent semantics across harnesses.
- **Strategy: Evolution is the hero chapter.**
  - Harness river with the "Defection" flag in June; Turning Point annotated with "same week as the defection" (temporal language only).
  - Every trend chart shades spans where a metric wasn't measured (§2.5). Tool Signature uses only tool-logging harnesses and says so ("based on 3 of your 4 harnesses").
  - Token semantics normalized per adapter (cache-subset vs additive), and the Receipt shows per-harness normalization.
  - Archetype likely **Nomad**. The runner-up comes from behavior on the dominant harness.
  - Wink: "You've said hello to 4 harnesses and 6 model families this year. Commitment issues, or due diligence? (Due diligence.)"

#### D) The Quiet Specialist (moderate sessions, huge cache hit rates, long deep sessions, sparse weeks)
- **Risk:** streak/consistency metrics read as shaming ("inactive 300 days"); the story looks "small".
- **Strategy: depth over frequency.**
  - Reframe sparsity as selection: "You showed up on **61 days**. When you did, you stayed **3 h 20 m**." (Median active time per active day.)
  - Long Exhale is framed warmly. Metronome is never assigned. Sprinter or Deep Diver are likely winners.
  - Main Event and Scale (Cache Mastery 96%) are co-heroes: "96% of what your agents read came from cache. You build context once and live in it."
  - Leash likely long → "Architect" runner-up.
  - Card budget ~12; no padding to fill chapters (collapsed chapters are fine).

#### E) The Partial-Metadata User (no tool names/cache on some harnesses, some corrupted logs)
- **Risk:** zeros, crashes, broken charts, false trends.
- **Strategy: graceful substitution + transparent receipt.**
  - Parsing: line-level fault tolerance. Malformed lines are skipped and counted. Files that fail entirely are quarantined and listed by harness and *count* only (no paths on screen; paths available in a local debug log the user controls).
  - Health thresholds: if > 5% of lines in a harness are skipped, every metric from that harness is downgraded one confidence step (§5.3). If > 25%, that harness is excluded from trends and listed as "partially readable".
  - Capability swaps: Craft → Conversation Shape. Scale → two piles, no cache savings. Delegation → Parallelism only. Archetype restricted (with a panel note: "Tool-based archetypes need tool logs. {Harness} doesn't record them.").
  - Chapter 0 previews health *before* the story ("We found 1,842 files. 3 had damaged lines; we'll skip them"), so nothing surprises later.
  - No hero card is ever built from `partial` coverage totals.

---

## 8. Share Card Studio rules (Chapter 9)

- **Default card:** Archetype title + chronotype modifier + 3 user-chosen stats + the Captured Window label (if not full-year) + a small glyph legend (● ◐ ✦).
- **Default-off fields (toggle to include):** API-equivalent cost, exact dates/times (shown as "Thursday, 1 AM" pattern instead), harness names, project counts.
- **Never on share cards:** project HMACs or nicknames, anything from opt-in prompt-length data unless explicitly toggled, Receipt details.
- **Estimated values keep their `≈`** on the card; this is enforced by the renderer, not the template.
- **Formats:** 1080×1920 story, 1200×630 link card, 1080×1080 square; SVG/PNG export, fully offline.

---

## 9. Rejected insights (and why), to keep the catalog honest

| Idea | Why rejected |
|---|---|
| "Lines of code written / shipped" | Needs diffs or content; unobservable "shipped". |
| "Bugs fixed", "features built" | Outcome claims; we see none of it. |
| "Time saved by AI" | Unknowable counterfactual. |
| "Top X% of agentic developers" | No population; fabricated percentile. |
| "Frustration / mood detector" | Needs message content; also a mental-state claim. |
| "Languages you wrote" via file extensions in tool args | Requires reading tool arguments (paths). *Possible v2 opt-in* (extension-only histogram computed in memory), not v1. |
| "Your most-edited file" | Path leakage; dictionary-attackable even when hashed. |
| "Words per minute you type" | Prompt timing ≠ typing speed; misleading. |
| "Productivity score" | Normative and unsupported; violates law #5. |
| Sum of all tokens as the headline number | Dominated by cache re-reads; misleading. Replaced by the three-piles framing (#19). |

---

## 10. Implementation handoff: the Insight Spec registry

Every insight is a registry entry, so the selection engine, copy system, receipt, and tests share one source of truth:

```yaml
id: solar_noon
chapter: rhythm
class: { value: observed, label: interpretation }
requires: [human_prompt.ts]
min_evidence: { human_prompts: 40, distinct_days: 5 }
compute: circular_mean_minute_of_day(weights=per_prompt, per_day_cap=30)
outputs: { peak_minute: int, resultant_R: float, chronotype: enum }
interest: { neutral: "14:00", scale: "6h", metric: circular_distance }
fallbacks: [raw_clock_dots]
copy:
  - when: "R >= 0.6"   template: "You're a metronome. Most prompts land within two hours of {peak}."
  - when: "R < 0.25"   template: "You don't have a peak hour. You code like a 24-hour diner."
  - default:           template: "Your coding day peaks at {peak}."
share_safe: true
receipt_note: "Circular mean of {n} prompt times, local zone {tz}, day cap 30."
version: 1
```

**Test obligations:** each registry entry ships with (1) a golden fixture per §7 profile, (2) a "capability absent" fixture asserting the insight is ineligible (never zero), (3) a language-lint pass over all copy variants, and (4) determinism (same input → same output, byte-identical).

---

## 11. Open questions for the other workstreams

1. **Adapters (logs/schemas):** For each harness, confirm the presence of: request dedupe keys, cumulative vs per-request usage, cache semantics (additive vs subset), compaction markers, subagent linkage, `is_error` on tool results, interrupt representation, and default retention policy (needed for §2.3 cliff detection).
2. **Pricing & model tables:** owner, update cadence, and sourcing for `pricing_table` (incl. long-context tiers and cache-write durations) and `model_table` (family, context window, public release date).
3. **Reference anchors:** build script to tokenize pinned public-domain texts and record hashes; decide the in-copyright anchor policy (word count × measured ratio, ±15%).
4. **UI:** confirm the glyph system (● ◐ ✦) and that estimated values keep `≈` in all export formats.
5. **Privacy review:** sign-off on salted HMAC for projects, opt-in prompt-length buckets, and in-memory interrupt sentinel matching.
