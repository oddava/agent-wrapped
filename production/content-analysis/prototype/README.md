# Content-analysis prototype

Plain TypeScript, run directly by Node 24 (type stripping). No installs, no network, synthetic text only. No real agent log was read to build or test it.

| File | Role |
| --- | --- |
| `lexicons.ts` | Hand-written category lexicons (12 languages), stopwords, acronym allowlist |
| `classify.ts` | Prose vs code, logs, stack traces, diffs, shell, markup, harness wrapper tags |
| `redact.ts` | Secret, PII and identifier rules (whole-message PEM pre-pass, then per line); entropy helper |
| `sketch.ts` | Space-Saving heavy hitters with batched eviction; per-entry distinct sessions and days |
| `analyzer.ts` | The content pass: `add(record)` then `finish()` → aggregate JSON |
| `corpus.ts` | Seeded synthetic corpus: multilingual prompts, pastes, fake secrets built at runtime, emoji, swearing, agent catchphrases, planted private phrases |
| `run-demo.ts` | Runs a 1,500-session corpus and checks privacy invariants → `results/aggregate-demo.json` |
| `redaction-test.ts` | Caught/missed by kind, held-out formats, negatives, known limits, end-to-end leak test → `results/redaction.json` |
| `bench.ts` | Generates a ~200 MB JSONL in a private temp dir, measures parse-only vs parse + content pass in fresh child processes, deletes the file → `results/bench.json` |
| `lint-lines.ts` | Lints every example line in `../INSIGHTS.md` with `src/report/copy-lint.ts` plus content rules → `results/lint-lines.json` |

```sh
# from this folder
node run-demo.ts 1500
node redaction-test.ts
node bench.ts 200            # optional second arg: work dir for the temp corpus
# from the repo root
node production/content-analysis/prototype/lint-lines.ts
```

Results as committed are summarized in `../PLAN.md` §14. Timings were taken on a shared machine at 69 to 100% CPU load and vary up to 3× between runs. The redaction and invariant results are deterministic (seeded).
