# Dialogue act music

The drawer and act card stay in groove after bounce. Catchphrase takes the next bar into tension. The remaining dialogue keeps that section running, with less lead and percussion under the words. The Why clock hands the same bar clock to mainevent. The drawer and phrase-of-the-year use the same opt-in gates as the picture.

| State | Section | Median LUFS-S | Lowest 3 s window |
| --- | --- | ---: | ---: |
| phrases | groove | -15.8 | -16.1 |
| c0 | groove | -15.5 | -15.9 |
| c1 | tension | -15.9 | -16.3 |
| c1b | tension | -15.9 | -16.3 |
| c2 | tension | -15.9 | -16.3 |
| c3 | tension | -15.9 | -16.3 |
| c4 | tension | -15.9 | -16.3 |
| c5 | tension | -15.9 | -16.3 |
| c6 | tension | -15.9 | -16.3 |

| Picture cue | Slot and timing | Decoded peak dBTP |
| --- | --- | ---: |
| dialogue-card | C0 at zero | -16.40 |
| ledger-tick | C2 per visible row, from ⅔ s every eighth note | -21.94 |
| jar-coin | C4 on the real jar total at 1⅓ s, with a coin to drop | -16.97 |
| review-split | C5 at zero, second chord one beat later | -16.45 |
| why-clock | C6 at 1⅓ s on the clock landing | -18.97 |

All dialogue accents are picture-owned. The instruction and question fallbacks hold their layer states. The one-word and undo variants leave the jar cue unplayed.

All eight reused groove and tension files passed four-copy seam checks. Maximum added step -46.6 dBFS and maximum 20 ms RMS drift 0.09 dB.

| Walkthrough | Time | LUFS-S range | Span (LU) | Worst unaccented move (LU) | Peak dBTP |
| --- | ---: | ---: | ---: | ---: | ---: |
| [night-owl-dialogue](sim/night-owl-dialogue.wav) | 125.95 s | -16.3 to -10.9 | 5.4 | 2.0 (crew) | -1.50 |
| [starter](sim/starter.wav) | 58.09 s | -16.1 to -10.8 | 5.3 | 1.9 (crew) | -1.50 |

The night-owl pass keeps one phrase at the drawer and plays eleven ledger ticks. The starter pass follows the 11-slide v2 order, including its shorter identity lead-in. The reports include the raw sum’s true peak. Walkthroughs over −1.5 dBTP use an offline safety limiter with the player’s threshold, attack and release settings. The offline limiter keeps the schedule and models peak protection. The browser uses its own compressor.

The five cues are synthesized. The renderer checks the inherited CC0 sample and license hashes. [Provenance](../PROVENANCE.md)

Run the adaptive renderer with `--dialogue` to extend an existing pack, or `--simulate` to rerun the walkthroughs.
