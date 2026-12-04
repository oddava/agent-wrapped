# Shortcut Parade adaptive score

One transport at 180 BPM and 48 kHz. Twenty stereo Vorbis stems share five 16-bar loops. Every loop starts on a downbeat and lasts 1,024,000 frames. The 2,048 frames on either side give the encoder context. Use the manifest’s loop start as local bar 1.

Intro grows from FM keys and rim into guitars. Groove moves the hook into syncopated bass and backbeat. Tension keeps the pulse in a filtered pad and restrained tick. Chorus carries the full A / F♯m / D / Bm hook. Night keeps the F♯m / D / Bm voicings, low theme and soft clock. All five develop their second eight bars, with a different turnaround every fourth bar.

| Section | Median LUFS-S, all stems | 3 s range | Max stem dBTP | Max seam step dBFS | Max added step dBFS | Max seam RMS drift dB |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| intro | -15.3 | -15.8 to -14.8 | -8.65 | -43.1 | -48.7 | 0.08 |
| groove | -14.1 | -14.5 to -13.5 | -7.49 | -40.0 | -46.6 | 0.09 |
| tension | -15.8 | -16.2 to -15.4 | -6.27 | -41.4 | -93.8 | 0.01 |
| chorus | -11.6 | -12.2 to -10.9 | -5.56 | -41.5 | -55.7 | 0.08 |
| night | -15.8 | -16.0 to -15.3 | -7.04 | -50.6 | -102.1 | 0.01 |

The short-term windows include the wrap. Each stem is decoded, tiled four times and checked at every join. Added step and RMS drift compare the join with the uninterrupted render because a musical downbeat can naturally change the signal. It uses 20 ms windows with a −45 dBFS floor and also checks absolute RMS error. Room reflections and delay are printed to their source stems with a full pre-roll pass.

| Slide state | Median LUFS-S | Lowest 3 s window |
| --- | ---: | ---: |
| compact | -15.8 | -16.2 |
| ourturn | -15.5 | -15.9 |
| summary | -15.6 | -16.1 |
| harnesses | -14.8 | -15.1 |
| quiz | -15.8 | -16.3 |
| reveal | -11.6 | -12.2 |
| soclose | -15.9 | -16.3 |
| crew | -14.5 | -14.9 |
| orchestra | -14.2 | -14.6 |
| pilot | -14.7 | -15.1 |
| bounce | -14.7 | -15.1 |
| mainevent | -15.9 | -16.3 |
| nightshift | -15.9 | -16.2 |
| night | -15.9 | -16.2 |
| talk | -16.1 | -16.4 |
| identity | -11.6 | -12.2 |
| share | -12.3 | -12.9 |

The ten accents and five one-beat, target-specific fills peak at or below -14.83 dBTP. Play the summary stomp at 0 and 1 s. The quiz verdict, “So close”, night shutter, talk stinger, and identity landing are event cues. All manifest accents fire once, with the section downbeat taking precedence when the section changes.

The seeded night-owl walkthrough runs 85.48 s. Its 3 s curve spans -16.4 to -10.9 LUFS-S (5.5 LU) and peaks at -1.16 dBTP. The largest unaccented slide-change delta is 2.0 LU at crew. Each delta compares the last pre-change short-term reading with the largest departure in the next three seconds, stopping at the next slide change.

The simulator starts the picture on the next beat. In-section changes ramp over one beat. A new section lands on the next global bar and keeps the global bar index, with chorus entries starting at local bar 1. A fill fits in the final beat when there is time for it. The previous section fades out for 220 ms over the incoming downbeat. The simulation uses the player’s 20 ms scheduling lookahead and checks the resulting sum before its safety compressor. The quiz waits six seconds before its first verdict. The event log records requests, picture beat targets, audio boundaries, and cue onsets.

Source samples and the CC0 license are hash-verified against [PROVENANCE.md](../PROVENANCE.md). This score uses crash, ghost, hat, hat_alt, kick, kick_alt, open, rim, snare, snare_alt, tom_hi, tom_low.

```sh
uv run -q --with numpy --with scipy --with matplotlib python -B production/round2/music/shortcut-parade-adaptive.py
```

Use `--simulate` to rerun just the walkthrough from the delivered files.

The optional dialogue act shares the groove and tension stems. Its cue timing, state levels, and two fixture walkthroughs are documented separately. [Dialogue act music](DIALOGUE.md)
