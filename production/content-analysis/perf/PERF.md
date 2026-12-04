# Local ingestion performance

Measured with Node 24.15.0 on Windows on a 16-logical-processor Intel Core i7-11800H. Inputs were deterministic synthetic Claude JSONL files from the same generator and stopping rule as `bench-content.mjs`. The small input exactly matches its 107,027-row, 34,785,654-byte corpus. Larger inputs extend the sequence with unique sessions and event IDs. Each trial uses a fresh process. This was a shared development machine, and the large runs overlapped with build, test, and other benchmark work. The host reached 100% CPU utilization during the large runs. The 1 GiB candidate content process and the 2 GiB reruns were raised to AboveNormal priority during execution to make progress on the loaded host.

The throughput and ingestion RSS columns cover the scan and, in content mode, the standalone word-count chapter, matching the existing benchmark. Discovery runs before the timer. Peak RSS is the process high-water mark at that point (`process.resourceUsage().maxRSS / 1024`). The harness then builds and validates the full report in the same process for the hash. Its wall time and RSS include the earlier work and a second content finish with the metadata joins.

## Baseline profiles

Captured separate CPU and heap profiles per mode with `node --cpu-prof --heap-prof` on the small corpus before editing ingestion. Percentages are exclusive sample time from the whole process, including startup, I/O wait, and full report construction. Heap profiles are sampled allocations live at exit. The throughput table uses separate runs without profiling flags.

| Mode | Top CPU samples |
| --- | --- |
| Metadata | Civil-time ICU lookup 7.79%, adding calendar days 7.29%, JSONL record decoding and parsing callback 7.04%, report timestamp lookup 5.06%, report capability lookup 5.01%, Claude row handling 4.07%, timestamp parsing 3.40%, GC 3.14%, HMAC initialization 2.79%. |
| Content | Content analyzer `add` 12.67%, HMAC initialization 5.68%, prose classification 4.72%, JSONL parsing callback 3.75%, civil-time ICU lookup 3.66%, digest finalization 3.11%, phrase matching 2.90%, sketch updates 2.71%, content sink 2.58%, stopword lookup 2.42%, Claude row handling 2.21%, GC 1.94%. |

The largest application frames in the exit heap profile were normalized prompt creation and opaque identifiers. They accounted for 23.42% each in metadata mode and 25.70% and 28.55% respectively in content mode. Retained structures visible in code included the Claude request-owner index, cross-candidate event keys, content deduplication, and per-session turns. Exit sampling misses structures released when parsing finishes. The RSS figures capture peaks during both parse and report construction.

The candidate profiles put metadata JSONL callbacks at 8.35%, calendar-day arithmetic at 6.43%, capability lookups at 4.96%, and HMAC initialization at 4.31%. Content samples were led by analyzer `add` at 17.50%, HMAC finalization and initialization at 5.91% and 5.43%, the adapter's content dispatch at 4.29%, and sketch updates at 4.27%. Prose classification fell to 1.63% of candidate content samples. These percentages use each run's own denominator.

## Changes and intermediate measurements

| Cumulative build, 33.17 MiB | Metadata MiB/s / MiB RSS | Content MiB/s / MiB RSS |
| --- | ---: | ---: |
| Baseline | 18.94 / 139.5 | 1.75 / 216.2 |
| Stream framing, timestamp parsing and one HMAC update | 29.12 / 135.6 | 2.58 / 225.8 |
| Prose and token processing | — | 3.13 / 241.4 |
| Compact digest and turn storage, single-candidate event deduplication | 28.58 / 132.7 | 3.07 / 186.8 |
| Claude owner storage and calendar work | 27.17 / 131.8 | 4.31 / 203.2 |

- **Stream framing and ingestion progress.** Complete lines decode directly from the read chunk. Only lines spanning chunks need a growing scratch buffer, with the existing 8 MiB cap. Timestamp parsing avoids a space-to-`T` replacement on strings that already have `T`. Content HMAC uses one update over the same input bytes. The worker now emits `bytesProcessed` per candidate during JSONL and text streaming and `bytesTotal` from discovery. Updates during a file are throttled to 250 ms, and completion uses the observed byte counts. Bounded JSON and SQLite report bytes at file completion. The HTTP status serializer and UI are outside this change's scope and need to carry the two IPC fields through before the UI can show an ETA.
- **Prose and token processing.** The analyzer reuses the last coding day, skips redundant character checks, and avoids slicing and joining arrays for each n-gram. It computes stopword status once per token and preserves the insertion order within each sketch. Classifier guards skip regex calls only when their input cannot meet the existing pattern or threshold. Redaction patterns, ordering, and the redaction call sites stay the same.
- **Compact storage.** Content deduplication still compares all 128 bits of the existing keyed message digest. Sharded typed arrays hold the digests. Parallel numeric arrays hold per-session timestamps and turn flags, with stable sorting for out-of-order input. Single-candidate scans rely on the adapter's event deduplication and skip cross-candidate event bookkeeping. The content sink remains opt-in and worker-local.
- **Claude ownership and civil time.** Claude shares adjacent request-owner identity metadata and defers building the full request key until it observes usage or needs a tool ID fallback. Requests and calls retain the same final owner and timestamp selection. Report preparation reuses source lookup arrays and caps its per-timestamp calendar cache. Civil day labels are shared across timestamps, and modern UTC timestamps skip the ICU offset lookup.
- **Large report construction.** The baseline scanned the 2 GiB file and then raised `RangeError: Maximum call stack size exceeded` while spreading session durations into `Math.max`. The report now computes that maximum and the analogous project maxima using reductions. The 2 GiB baseline reference uses `--stack-size=4096` to let the original code produce a report.

## Before and after

| Input MiB | Rows | Mode | Baseline seconds | Baseline MiB/s | Baseline RSS MiB | Candidate seconds | Candidate MiB/s | Candidate RSS MiB |
| ---: | ---: | --- | ---: | ---: | ---: | ---: | ---: | ---: |
| 33.17 | 107,027 | Metadata | 1.75 | 18.94 | 139.5 | 1.22 | 27.17 | 131.8 |
| 33.17 | 107,027 | Content | 18.92 | 1.75 | 216.2 | 7.69 | 4.31 | 203.2 |
| 320.27 | 1,031,252 | Metadata | 20.80 | 15.40 | 505.4 | 18.00 | 17.79 | 430.2 |
| 320.27 | 1,031,252 | Content | 103.10 | 3.11 | 671.2 | 71.34 | 4.49 | 538.9 |
| 1,024.98 | 3,281,950 | Metadata | 51.31 | 19.97 | 1,250.8 | 41.99 | 24.41 | 1,091.3 |
| 1,024.98 | 3,281,950 | Content | 318.36 | 3.22 | 1,600.2 | 984.57 | 1.04 | 1,052.1 |
| 2,048.57 | 6,535,681 | Metadata | 487.05 | 4.21 | 1,857.7 | 246.24 | 8.32 | 1,607.3 |
| 2,048.57 | 6,535,681 | Content | 1,157.16 | 1.77 | 2,774.9 | 878.22 | 2.33 | 1,775.2 |

The first candidate run met both throughput targets and missed the 200 MiB content RSS target by 3.2 MiB. Three further small content runs during concurrent benchmarking and testing varied from 1.40 to 2.34 MiB/s and 191.4 to 205.4 MiB RSS. In three alternating small content pairs during heavier host load, median process CPU time fell from 20.50 to 17.30 seconds and median peak RSS fell from 231.8 to 192.1 MiB. Median wall throughput in those pairs was 0.95 MiB/s baseline and 0.70 MiB/s candidate. The throughput and RSS targets were observed individually, with run-to-run variability on this host.

Full-report high-water RSS in the first 33.17 MiB trials changed from 198.9 to 180.9 MiB in metadata mode and from 288.9 to 258.6 MiB in content mode. At 320.27 MiB, it changed from 607.3 to 638.1 MiB and from 870.7 to 753.5 MiB respectively. At 1,024.98 MiB, the metadata run went from 87.81 to 123.95 seconds through report validation and peak RSS fell from 1,750.5 to 1,270.4 MiB. Content went from 361.63 to 1,085.24 seconds and peak RSS fell from 2,359.4 to 1,258.7 MiB. Treat the 1 GiB comparison as evidence for byte equality and RSS. The concurrent CPU workload differed substantially between runs.

Raw text is streamed, and source-sized buffers and caches have fixed caps. Exact deduplication, session ownership, normalized events, and the content joins still need memory proportional to unique records. Peak RSS therefore grows with the number of records even when vocabulary sketches stay bounded.

The 2 GiB metadata scan used 198.50 seconds of process CPU in the baseline and 132.36 seconds in the candidate. Through full report validation, wall time was 649.09 and 449.52 seconds, with peak RSS of 2,372.9 and 2,045.3 MiB respectively. The content scan used 1,103.78 and 801.78 seconds of process CPU. Through full report validation, wall time was 1,300.20 and 990.39 seconds, with peak RSS of 2,818.2 and 2,660.9 MiB respectively. The candidate finished both modes on Node's default stack.

## Byte equality and tests

The harness fixes the report clock and HMAC key in benchmark processes for deterministic report comparison. Production still generates fresh HMAC keys. Golden hashes are SHA-256 of the serialized, validated report. The baseline was compiled and copied before production changes, so the larger baseline runs used the original code while implementation continued.

| Input | Mode | Matching SHA-256 |
| --- | --- | --- |
| 33.17 MiB | Metadata | `a59fc5815bc50d555ee29842784837f5756b5fbe1b372003a5028af204622634` |
| 33.17 MiB | Content | `7a7ec852e8eb1bd10b4a7e7951c36c1068adfc24ca456501d63e99e46750d489` |
| 320.27 MiB | Metadata | `5b386f46330ef0d838a6d7ce7d5f019338ff7050a92ddad61b5b4415063484a4` |
| 320.27 MiB | Content | `f45c01faebe091f10720932be8c0d70d7255753dbc4a65d661c8982d28c136ac` |
| 1,024.98 MiB | Metadata | `0c8750cd9abd28701f5590420f68b42be20ab892091a688bbae1a7bb37d5cfcd` |
| 1,024.98 MiB | Content | `b3b3e4f65965371c31756d2299d73f9aa390e6eced969dc3e7d9e463caa876fa` |
| 2,048.57 MiB | Metadata | `f0479e40350eb85bd738ceb9b2010366e3cc9837846ce4e0554f6991edf711e9` |
| 2,048.57 MiB | Content | `41b5960341f5fadd90e26cab0c1fd7d53f17e2c3978b3d45ffd326d066e23403` |

Five regenerated demo fixtures and 32 report builds from the existing synthetic source fixtures matched individually. The aggregate fixture evidence hash was `a41ec7b6f694a9da527eaf3ead59d0575ed161b0399b70d16d8965753a4765f2` in both builds. The fixture harness also fixes temporary directory suffixes, since several adapters use paths as fallback session identifiers.

The final `npm run typecheck` and `npm test` passed after the benchmarks exited. The suite passed 65/65, including redaction at 864/864 positives and 296/320 held-out, 1/40 false positives, and 0/37 planted secrets leaked across 240 repetitions each. Concurrent retries encountered headless CLI and scan-readiness timeouts and a browser HTTP 400. The final regular run passed the real-worker IPC, export, sharing, filesystem, loopback HTTP, and Chromium assertions. All recorder discovery and ingestion inputs were synthetic.

The differential checks also passed for chunk framing, monotonic within-file byte progress, exact digest membership through resizing and collisions, civil time across four zones, and shuffled content in both lexicon modes.

## Reproduce

Build with `npm run build:cli` and save the baseline `dist/cli` to a separate build directory before changes. Use `npm run build:test` and preserve `dist/test` for fixture comparison. Put profiles and generated corpora in a scratch directory. The four size arguments used were `32`, `320`, `1024`, and `2048`.

```text
node production/content-analysis/perf/bench.mjs generate <scratch-corpus-root> 32
node production/content-analysis/perf/bench.mjs measure <build-dir> <scratch-corpus-root> off
node production/content-analysis/perf/bench.mjs measure <build-dir> <scratch-corpus-root> on
node --cpu-prof --heap-prof --cpu-prof-dir=<scratch-profiles> --heap-prof-dir=<scratch-profiles> production/content-analysis/perf/bench.mjs measure <build-dir> <scratch-corpus-root> on
node production/content-analysis/perf/profile.mjs <cpu-profile> <heap-profile>
node production/content-analysis/perf/fixtures.mjs <test-build-dir>
node production/content-analysis/perf/check.mjs <baseline-build-dir> <candidate-build-dir>
```
