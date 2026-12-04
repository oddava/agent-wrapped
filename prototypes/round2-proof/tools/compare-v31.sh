#!/usr/bin/env bash
# Build the side-by-side sheet (Wrapped reference | ours 390x844 | ours 1440x900) and the key frames.
# Run from the repo root after both captures exist.
set -euo pipefail
V=production/round2/proof/${VER:-v3.1}
R=production/round2/research/frames
LF=$V/capture-1440x900-frames
PF=$V/capture-390x844-frames
OUT=$V/compare
mkdir -p "$OUT" "$V/keyframes"
row() { # name ref1 ref2 portraitIdx landscapeIdx
  ffmpeg -y -loglevel error -i "$R/$2" -i "$R/$3" -i "$PF/$4.png" -i "$LF/$5.png" -filter_complex \
    "[0]scale=-2:640,pad=iw+12:640:0:0:0x222222[a];[1]scale=-2:640,pad=iw+40:640:0:0:0x222222[b];[2]scale=-2:640,pad=iw+12:640:0:0:0x222222[c];[3]scale=-2:640[d];[a][b][c][d]hstack=4" \
    "$OUT/row-$1.png"
}
row 1-opening   wrapped2025_00-00.40.jpg wrapped2022_00-09.00.jpg 00 00
row 2-reveal    wrapped2025_00-07.40.jpg wrapped2025_00-08.60.jpg 12 19
row 3-transition wrapped2025_02-47.30.jpg wrapped2021_00-20.00.jpg 19 36
ffmpeg -y -loglevel error -i "$OUT/row-1-opening.png" -i "$OUT/row-2-reveal.png" -i "$OUT/row-3-transition.png" \
  -filter_complex "[0]pad=2100:ih+16:0:0:0x222222[a];[1]pad=2100:ih+16:0:0:0x222222[b];[2]pad=2100:ih:0:0:0x222222[c];[a][b][c]vstack=3" "$V/side-by-side.png"
# key frames (landscape) with readable names
i=0
for name in 00-0.0s-first-frame 02-2.2s-260 03-4.2s-our-turn 05-5.3s-295 07-6.6s-cube 09-8.5s-quiz-grid 13-11.3s-guesses-struck 15-12.0s-impact 18-13.0s-patch-push-in 20-14.6s-41-days 22-16.2s-six-short 24-17.3s-so-close 25-18.1s-lights-down 28-20.4s-clock-and-cells 32-23.05s-03-58-invert 35-24.8s-fork-eyes 37-27.5s-final-frame; do
  idx=${name%%-*}; cp "$LF/$idx.png" "$V/keyframes/$name.png"
done
for name in 00-0.0s-first-frame 01-2.2s-260 09-12.6s-reveal 14-17.3s-so-close 16-20.4s-night 19-25.6s-final-frame; do
  idx=${name%%-*}; cp "$PF/$idx.png" "$V/keyframes/portrait-$name.png"
done
echo done
