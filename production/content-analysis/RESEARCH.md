# Content analysis: research and license verdicts

Scope: what we can do locally in Node 24 with no runtime npm dependencies, and which data files we may legally vendor into an MIT package.
**Verified** means I saw it in a cited source or ran it on this machine (Node v24.15.0, ICU 78.2, Unicode 17.0). **Assumed** means it is reasoning or recall that I did not check.
No real agent log was opened. Harness formats come from `src/ingest/adapters/*.ts` and `test/ingest.test.ts` only.

## 1. License verdicts at a glance

| Resource | What it gives us | License | Verdict | Status |
| --- | --- | --- | --- | --- |
| `Intl.Segmenter` (ICU in Node) | Word segmentation for all scripts, dictionary-based for CJK and Thai | Built in | **Use** | Verified |
| [stopwords-iso](https://github.com/stopwords-iso/stopwords-iso) | Stopwords for ~50 languages | MIT ([ecosyste.ms](https://awesome.ecosyste.ms/projects/github.com%2Fstopwords-iso%2Fstopwords-iso), [npm README](https://app.unpkg.com/stopwords-iso@1.1.0/files/README.md)) | **Vendor** the languages we need, with notice | Verified |
| [wordfreq](https://pypi.org/project/wordfreq) data | General word frequencies, 40+ languages | Code Apache-2.0, **data CC BY-SA 4.0**, plus SUBTLEX and OpenSubtitles attribution conditions ([NOTICE](https://cdn.jsdelivr.net/npm/nodewordfreq@0.2.1/NOTICE.md)) | **Do not vendor.** Share-alike data, a chain of attribution terms, and a frozen 2021 snapshot | Verified |
| SUBTLEX-US | English frequency norms | Conflicting: CC BY-NC-ND 3.0 per [LexOPS](https://rdrr.io/github/JackEdTaylor/LexOPS/f/inst/extdata/data-licenses/SUBTLEX-US-LICENSE.md); "any purpose with credit" only second-hand via wordfreq | **Do not use** | Verified (the conflict) |
| Google Books Ngram | Large frequency corpus | CC BY 3.0 per [AWS registry](https://registry.opendata.aws/google-ngrams/) (secondary; Google's own pages do not say) | Possible but **unnecessary**. Literary, not dev chat | Verified (secondary) |
| [VADER](https://github.com/cjhutto/vaderSentiment) | English sentiment valence lexicon | MIT (repo, [PyPI](https://pypi.org/project/vaderSentiment/)) | Allowed, **not needed**. We do not score sentiment (see §6) | Verified (lexicon file has no separate license: Assumed) |
| AFINN-165 | English valence list | **ODbL 1.0** ([R corpus docs](https://rdrr.io/cran/corpus/man/sentiment_afinn.html), [DTU](https://www2.imm.dtu.dk/pubdb/pubs/6010-bibtex.txt)). The npm wrapper is MIT but the list is not | **Do not vendor** | Verified |
| [LDNOOBW](https://github.com/LDNOOBW/List-of-Dirty-Naughty-Obscene-and-Otherwise-Bad-Words) | Obscene words, ~25+ languages | CC BY 4.0, © Shutterstock ([npm naughty-words](https://www.npmjs.com/package/naughty-words)) | **Vendor only as a suppression list** (block slurs from open-vocabulary output), with attribution. Our counted swear lexicon stays hand-written | Verified (language count Assumed) |
| [HurtLex](https://github.meowingcats01.workers.dev/valeriobasile/hurtlex) | Offensive words, 50+ languages | CC BY-NC-SA 4.0 | **Do not use** (non-commercial) | Verified (snippet) |
| [NRC EmoLex](https://saifmohammad.com/WebPages/NRC-Emotion-Lexicon.htm) | Emotion lexicon | Research only, no redistribution; commercial licence for a fee ([NRC](https://nrc.canada.ca/en/research-development/products-services/technical-advisory-services/sentiment-emotion-lexicons)) | **Do not use** | Verified |
| [franc](https://github.com/wooorm/franc) | Language ID, trigram based | MIT, relicensed with permission from LGPL/GPL ancestors ([readme](https://raw.githubusercontent.com/wooorm/franc/main/readme.md)) | Vendorable, but **weak on short text** by its own docs. Defer; use script detection plus lexicon hits | Verified (bundle size: not found) |
| [gitleaks](https://github.com/gitleaks/gitleaks) rules | Secret regex families, entropy thresholds | MIT ([GitLab mirror LICENSE](https://gitlab.com/gitlab-org/security-products/dependencies/gitleaks/-/blob/master/LICENSE), [The New Stack](https://thenewstack.io/betterleaks-open-source-secret-scanner/)) | **Port rule families** with a notice if any regex is copied verbatim | Verified |
| [secretlint](https://github.com/secretlint/secretlint) preset | Secret rules in JS | MIT ([npm](https://npmjs.com/package/@secretlint/secretlint-rule-preset-recommend)) | Same as gitleaks | Verified |
| TruffleHog detectors | Secret detectors with live verification | **AGPL-3.0** ([pkg.go.dev](https://beta.pkg.go.dev/github.com/trufflesecurity/trufflehog/v3@v3.82.2)) | **Do not copy** code or regexes | Verified |
| [detect-secrets](https://github.com/Yelp/detect-secrets) | Entropy plugins and audit workflow | Apache-2.0 ([CERN mirror of PyPI](https://simple-repository.app.cern.ch/project/detect-secrets)) | Ideas only | Verified |
| [Presidio](https://microsoft.github.io/presidio/faq/) | PII recognizers: regex plus checksum plus context | MIT ([README](https://raw.githubusercontent.com/microsoft/presidio/main/README.MD)) | Ideas only (Python, NER models) | Verified |
| [gemoji](https://github.com/github/gemoji) | `:shortcode:` → emoji | MIT per registry metadata | Optional. A 30-entry hand list covers `:fire:`-style shortcodes | Verified (secondary) |

## 2. Segmentation and normalization

- **`Intl.Segmenter('und', { granularity: 'word' })`** with `isWordLike` filtering. Verified on this machine:
  `为什么|测试|还是|失败|了` · `テスト|が|まだ|失敗|し|てい|ます` · `ทำไม|มัน|ไม่|ทำงาน` · `왜|안|돼요` · `don't|do|that|it's|v2.0|foo_bar|fooBar`.
  ICU uses dictionaries for Chinese, Japanese, Thai and Lao word breaks ([ICU break rules](https://unicode-org.github.io/icu/userguide/boundaryanalysis/break-rules), [UAX #29](https://www.unicode.org/reports/tr29/tr29-16.html)). Japanese output includes particles and inflection pieces (`が`, `し`, `てい`), so it needs a Japanese stopword list before anything is shown. Korean splits on spaces, so `돼요` keeps its ending. V8 marks numeric segments as word-like ([WebKit bug 312596](https://bugs.webkit.org/show_bug.cgi?id=312596)). We filter digits ourselves.
- **Speed (Verified, measured):** ICU segmentation dominated the first profile. An ASCII fast path (`/[A-Za-z0-9_]+(?:['.][A-Za-z0-9_]+)*/g`, which matches ICU on ASCII for the cases above) runs ICU only on lines with non-ASCII text.
- **Normalization (Verified):** NFKC folds full-width forms and ligatures (`ｆｕｌｌ` → `full`, `ﬁx` → `fix`). It does **not** fold U+2019 to `'`, so `you’re` needs an explicit quote fold, which the prototype has. `'İ'.toLowerCase()` gives 2 code units, and Turkish dotless i needs locale-aware handling (Assumed to be rare in prompts). Diacritic folding (NFD, strip `\p{M}`) turns `naïve résumé` into `naive resume`. Use it only to match lexicons, never on Hangul or Vietnamese display strings (Assumed risk: NFD splits Hangul syllables into jamo).
- **Emoji (Verified, measured):** `/\p{RGI_Emoji}/v` is correct but costs **842 ms per 10k replaces** in V8. A UTS #51-shaped pattern built on `\p{Extended_Pictographic}`, `\p{EMod}`, VS16, ZWJ, regional-indicator pairs, keycaps and tag sequences costs **34 ms per 10k**, about 25× less. It matched RGI on families, skin tones, flags, keycaps and the Scotland tag flag. Text-default symbols (`©`, `™`) need a presentation check, which the prototype has. Background: [v8.dev on the v flag](https://v8.dev/features/regexp-v-flag). Emoticons (`:)`, `¯\_(ツ)_/¯`) use a small hand regex.
- **Copy rule interaction:** `src/report/copy-lint.ts` bans emoji in report copy. Emoji therefore render as graphic data, and the copy names them ("the green check").

## 3. Counting with bounded memory

- **Space-Saving** ([Metwally, Agrawal, El Abbadi, ICDT 2005](https://cse.hkust.edu.hk/~raywong/comp5331/References/EfficientComputationOfFrequentAndTop-kElementsInDataStreams.pdf)) returns top-k with a per-item error bound. The prototype uses a batched-eviction variant: the table grows to 2k, is pruned to k in one sort, and new entries inherit the largest evicted count as both count and error. Every reported item satisfies `count - error ≤ true ≤ count`. **Privacy gates use the lower bound**, so approximation can only hide a phrase, never surface one.
- **Count-Min** ([Cormode and Muthukrishnan, J. Algorithms 2005](https://www.cs.ox.ac.uk/people/graham.cormode/pubs/html/CormodeMuthukrishnan04CMJalg.html)) answers frequency queries for keys we did not keep. It is not needed: our curated categories are counted exactly, and open-vocabulary output only needs heavy hitters.
- **Distinct sessions and days per phrase** are tracked inside each sketch entry ("differs from last seen"). This is exact while an entry lives, because records arrive grouped by session, and it restarts after an eviction. That errs toward hiding.

## 4. Collocations and distinctiveness

- **Log-likelihood G²** ([Dunning 1993](https://aclanthology.org/J93-1003)) is reliable for rare events where chi-square and z-scores are not. PMI over-rewards rare pairs (Church and Hanks 1990: Assumed, not fetched). The prototype uses G² for distinctiveness and a plain frequency floor for phrases.
- **Baseline: the user's own agents' prose.** "Words you use that your agents rarely do" needs no third-party frequency list, has no license exposure, and fits the product (you against your cast). It is the reason we can skip wordfreq and SUBTLEX entirely. The cutoff is G² ≥ 10.83 (p < 0.001, df = 1).

## 5. Separating prose from pasted material

There is no off-the-shelf library for this, so it is heuristic. Prototype rules are listed in order (all Verified on the synthetic corpus):
1. Strip harness wrapper blocks: any `<kebab-or_snake-tag>…</tag>` pair. Claude Code injects reminders and command echoes this way (Assumed from public behavior, not from logs).
2. Drop fenced blocks (``` and ~~~) and inline `code spans`.
3. Drop lines that are indented 4+ or tabbed, stack frames (JS `at …(file:line:col)`, Python `Traceback`/`File "…", line N`, `XxxError:`), diffs (only when 3+ lines agree, so `- item` bullets survive), log lines (ISO timestamps, `[LEVEL]`), shell prompts (`$ `, `PS C:\>`), markup or JSON or YAML lines, code-ish starts and ends (`import`, `const`, `;`, `{`), symbol density > 15%, and any 60+ character run without spaces.
4. False-positive cost is small: in the 40-sentence negative corpus, one line (`is it O(n log n) or O(n^2)`) was dropped as code.

## 6. Sentiment, profanity, frustration: why lexicon categories, not scores

The project's honesty rule forbids mental-state claims, so a sentiment score that ends up as "you were frustrated" is worse than useless. We count **observable linguistic markers** in named categories (`why`, `again-still`, `not-working`, `exasperation`, `swear-mild`, `swear-strong`, `please`, `thanks`, `praise`, `undo`) and phrase every line as "you typed X N times". This also removes the need for VADER, AFINN or EmoLex. The licensed swear list (LDNOOBW) is used only to **suppress** slurs from open-vocabulary output. It is never a source of words to celebrate.

## 7. Language identification

franc works best on large documents by its own README (Verified). Prompts are short. The plan:
- Per-token **script** detection (Latin, Cyrillic, Han, Kana, Hangul, Thai, Arabic, Hebrew, Devanagari, Greek), which is exact and cheap.
- Per-category lexicon hits already tell us which languages say "please" or "thanks".
- If a language name is ever shown, run franc on the **aggregate** of a user's prose per script. Defer to Phase 3.

## 8. Secret and PII detection

Rule families (all hand-written, following gitleaks and secretlint categories): PEM private-key blocks (pre-pass on the whole message), provider keys (Anthropic, OpenAI, AWS, GitHub, GitLab, Slack, Stripe, Google, npm), JWT, URL credentials, `Bearer`, key-like assignments, email, URL, Luhn-checked card numbers, IBAN, SSN-like, phone, UUID, MAC, IPv4/6, Windows/UNC/POSIX paths, file names, hostnames, @handles, hex IDs ≥ 12, long numbers, and a generic high-entropy token (≥ 20 chars, letters plus digits, Shannon ≥ 3.4, or ≥ 3.7 at 32+). gitleaks' generic rule uses 3.5 in its 8.26 test config ([Debian sources](https://sources.debian.org/src/gitleaks/8.26.0-1/testdata/config/generic.toml)).

**Tradeoffs (measured, see `prototype/results/redaction.json`):**

| Set | Result | Reading |
| --- | --- | --- |
| 27 secret and PII kinds × 8 contexts × 4 seeds (864 cases) | **864/864 caught** | Circular: the same author wrote rules and data. Treat it as a regression floor, not a recall estimate |
| Held-out formats with no dedicated rule (Twilio-, SendGrid-, Azure-, Hugging Face-, Datadog-, Shopify-, DigitalOcean-, Discord-like, 16-char keys, base32 seeds; 320 cases) | **296/320 = 92.5%** | Misses: 16-char keys in bare contexts (below the 20-char entropy floor) and Discord-like dot-segmented tokens |
| 40 benign developer sentences, multilingual | **1 false positive** (dropped as code, not redacted) | Over-redaction stays rare on prose |
| Known limits: person names, lowercase codenames, street addresses, low-entropy passphrases, spaced-out keys, customer names, health details | **7/7 missed by design** | No regex can know these are private. Mitigation: gates plus per-phrase review, and never on share cards |
| **End to end:** 37 secrets × 240 repetitions over 30 sessions and 30 days through the full analyzer | **0 leaked into the aggregate** | Defense in depth: any token with a digit or `_` is never counted as open vocabulary, and the gates need ≥ 8 occurrences in ≥ 3 sessions on ≥ 2 days |

Entropy rules trade recall for false positives on camelCase identifiers with digits (seen in the prototype: `pleasePer100PromptsByMonth` fired the entropy rule). Yelp notes that entropy misses low-randomness passwords ([Yelp engineering](https://engineeringblog.yelp.com/2018/06/yelps-secret-detector.html)). In our setting a false positive costs one lost word, while a false negative only matters if the string also passes every open-vocabulary gate and the user's review.

## 9. Agent culture references (for copy, not for detection)

"You're absolutely right" is a documented Claude Code habit: [claude-code issue #3382 (mirror)](https://claudeissues.com/issue/3382-bug-claude-says-youre-absolutely-right-about-everything) and [The Register, Aug 2025](https://www.theregister.com/2025/08/13/claude_codes_copious_coddling_confounds/). It makes a fair lexicon entry, but a count is only shown when the user's own logs contain it.

## 10. Where the text lives, per harness

From adapter source and tests. Field names the adapters do not touch today are marked Assumed.

| Harness | Human prompt text | Agent reply prose | Must skip | Evidence |
| --- | --- | --- | --- | --- |
| Claude Code | `type:'user'` rows: `message.content` string or `text` blocks | `type:'assistant'` `message.content[]` blocks with `type:'text'` (`.text` field: Assumed) | `isMeta`, `isCompactSummary`, `isReplay`, `tool_result` blocks, sidechain/subagent rows (agent-written prompts), `thinking` blocks | `claude-code.ts` L36-50, test L57-71 |
| Codex CLI | `event_msg` `user_message` (field name Assumed: `message`), or `response_item` message role user (`input_text` parts: Assumed) | `response_item` message role assistant (`output_text`: Assumed) | `is_automated`, `is_meta`, fork replay rows, subagent threads, tool outputs | `codex-cli.ts` L104-111 |
| Gemini CLI | message `type/role:'user'` (content or parts: Assumed) | `gemini`/`assistant`/`model` messages | `isSynthetic`/`isMeta`, subagent folders, `$rewindTo`-removed messages | `gemini-cli.ts` L24-50, L164-168 |
| OpenCode | `part` rows of type `text` under user messages (field: Assumed) | Same under assistant messages | Subagent sessions, `tool` parts, `reasoning` parts | `opencode.ts` L44-75 |
| Cursor | Bubble `type: 1` with `text` | Bubble `type: 2` (`text`: Assumed) | `isSimulatedMsg`, `task-toolu_` child composers | test L256 (`{type:1, text}`) |
| Cline / Roo | `say/ask: 'task'`, `'user_feedback'` with `text` | `say: 'text'` (Assumed) | `api_req_*` rows (JSON usage), tool asks | test L272-278 |
| Pi | `message.role:'user'` with `content` (string Verified, blocks Assumed) | `role:'assistant'` content blocks of type `text` (Assumed) | `isSynthetic`, `toolResult` | test L283-287 |
| Aider | `.aider.chat.history.md` lines starting `#### ` (Assumed from Aider's format) | Other lines | The analytics JSONL has no text | `aider.ts` |

**Honest observation for the owner:** in metadata mode the adapters already `JSON.parse` whole rows, and those rows contain prompt text (Claude JSONL rows, Cursor bubble values, OpenCode `data` columns). The text passes through worker memory today and is dropped unextracted. PRIVACY.md says the tool "never reads … prompt text". That is accurate about extraction and retention, but a careful reader could object to "reads". A clearer wording would be "never extracts, stores or transmits", and the content mode changes only the first of those three.


### Production fixture verification

The content integration test builds a temporary tree from synthetic records and runs each real adapter with and without the sink. It verifies the expected lexicon hit per role and uses extra hits as negative controls. This verifies Coauthored's parsing of the tested shapes. It does not establish that every version of a logger writes those shapes.

| Adapter | Verified synthetic text shapes and exclusion cases |
| --- | --- |
| Claude Code | User string and text blocks, assistant `message.content[].text`, exact repeated UUID, thinking, tool args/results, meta, compaction, replay, sidechain prompt and prior-year controls. |
| Codex CLI | `event_msg.payload.message`, response-item `input_text` and `output_text`, authoritative user event preferred over its duplicate, legacy response-item fallback, meta and fork replay. [User event](https://github.com/openai/codex/blob/main/codex-rs/protocol/src/protocol.rs), [response text blocks](https://github.com/openai/codex/blob/main/codex-rs/external-agent-migration/src/sessions/export.rs). |
| Gemini CLI | String `content`, top-level `parts`, `content` parts and patch replacement, twin dedupe, rewind, meta and thought controls. [Recording schema](https://github.com/google-gemini/gemini-cli/blob/main/packages/core/src/services/chatRecordingTypes.ts). |
| OpenCode | SQLite `part.data.text` under user and assistant message roles, synthetic and reasoning controls. [Session schema](https://github.com/anomalyco/opencode/blob/dev/packages/schema/src/v1/session.ts). |
| Cursor | SQLite text on both type 1 and type 2 against synthetic composer and bubble keys, simulated and child controls. |
| Cline and Roo | Explicit `user_feedback.text`, final `say: "text"`, incomplete replies and tool asks. Initial task headers without root evidence are skipped because their text can be authored by a parent agent. Roo saves lineage in separate history metadata. [Task history metadata](https://github.com/RooCodeInc/Roo-Code/blob/main/src/core/task-persistence/taskMetadata.ts). |
| Pi | User string and text blocks, assistant text blocks, tool result, thinking and compaction controls. |
| Aider | `#### ` user headings, assistant Markdown after a prompt and `> ` tool lines. Uses the session header time because the messages have no individual timestamps. The analytics stream contributes metadata only. [History writer](https://github.com/Aider-AI/aider/blob/main/aider/io.py). |

English is the default for production. `previewContentLexicons: true` is an internal worker option, applied only with independent content consent. It is not exposed to CLI users or the browser. Native-speaker review remains pending.
