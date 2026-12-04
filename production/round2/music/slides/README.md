# Shortcut Parade for slides

Stereo at 48 kHz and 180 BPM. One bar is 64,000 decoded frames. The ranges in the manifest are zero-based and exclude the end frame. Every entrance and one-shot starts at frame 0. Each slide file carries 2,048 frames of natural continuation after its loop end for the Vorbis encoder. The player loops only the marked range.

The renderer uses the instruments, chord voicings and theme from the v4.1 score. The held bars run four times through the mix. The third pass supplies the loop with the previous pass’s room and delay already present. The entrance blends into that same phase before the loop starts.

| Slide | Entrance and hold | Bars | Loop frames | LUFS-S WAV / OGG | True peak dBTP WAV / OGG | Seam jump dBFS WAV / OGG | 20 ms seam RMS Δ dB WAV / OGG |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: |
| compact | FM hook at 0, compression taps at ⅔ and 2 s. Restrained A / E/G♯ / F♯m / D opening groove. | 4 | 114,408–370,408 | -18.0 / -17.9 | -5.48 / -5.47 | -63.8 / -62.3 | 0.75 / 0.76 |
| ourturn | Muted “Our turn” fifth at 0. D / Bm / F♯m / Esus groove opens into guitars and backbeat. | 4 | 59,544–315,544 | -15.5 / -15.5 | -3.43 / -3.40 | -61.2 / -58.0 | 2.00 / 2.00 |
| summary | 820 and 295 stomp at 0 and 1 s. Cube tap at 1⅔ s, then the driving F♯m / D / Bm / E groove. | 4 | 111,648–367,648 | -13.5 / -13.5 | -2.10 / -2.03 | -58.5 / -52.1 | 0.12 / 0.13 |
| quiz | D question impact at 0. Sparse C♯m / Bm suspense bed with a soft half-time tick. | 2 | 59,856–187,856 | -25.0 / -25.0 | -5.10 / -5.05 | -62.1 / -61.7 | 0.01 / 0.02 |
| reveal | Film’s 12 s impact, crash and ensemble at 0. Full A / F♯m / D / Bm chorus with the wide reed hook. | 4 | 60,456–316,456 | -11.2 / -11.1 | -2.10 / -1.92 | -53.3 / -48.0 | 0.74 / 0.73 |
| soclose | Dry “Six short” tap at 0 and “So close” stab at 1 s. Dark Dmaj9 pad with a quiet tick on every beat. | 2 | 113,280–241,280 | -25.5 / -25.5 | -12.20 / -12.09 | -64.3 / -64.4 | 0.03 / 0.06 |
| night | Cord click at 0, turn at ⅓ s. Low hook and quiet ticks across F♯m / F♯m / D / Bm. | 4 | 60,552–316,552 | -21.0 / -21.0 | -8.81 / -8.61 | -68.0 / -66.9 | 0.14 / 0.12 |
| talk | Shutter at 0 and hanko stinger at 1 s. The double-time hook resolves to a quiet A6/9 bed. | 2 | 114,480–242,480 | -24.0 / -24.0 | -5.07 / -5.03 | -65.3 / -49.1 | 0.05 / 0.06 |

LUFS-S is the median of the 3-second BS.1770 windows over four concatenated copies of each decoded loop. The seam check measures the largest adjacent sample jump and the RMS difference between the 20 ms windows immediately before and after all three joins. It also checks the repeating head against the decoded continuation after the loop end.

| One-shot (OGG) | Duration (s) | Max LUFS-M | True peak dBTP |
| --- | ---: | ---: | ---: |
| guess-low | 0.33 | -25.0 | -12.97 |
| guess-high | 0.38 | -28.5 | -13.98 |
| higher | 0.44 | -21.3 | -9.93 |
| shutter | 0.24 | -29.1 | -11.91 |
| stinger | 1.37 | -18.9 | -8.95 |
| skip | 0.24 | -34.1 | -18.91 |

LUFS-M uses 400 ms windows, with silence appended for clips shorter than the measurement window. True peaks are measured over each entire decoded file.

Source sample and CC0 license hashes are verified against [PROVENANCE.md](../PROVENANCE.md) before rendering. This pack uses crash, ghost, hat, hat_alt, kick, kick_alt, open, rim, snare, snare_alt, tom_low. FFmpeg with libvorbis must be on PATH.

```sh
uv run -q --with numpy --with scipy --with matplotlib python production/round2/music/shortcut-parade-slides.py
```
