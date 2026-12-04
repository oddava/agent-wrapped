#!/usr/bin/env bash
# Build the side-by-side sheet (Wrapped reference | ours 390x844 | ours 1440x900) and the key frames.
# Run from the repo root after both captures exist.
set -euo pipefail
V=production/round2/proof/${VER:-v3}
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
row 2-reveal    wrapped2025_00-07.40.jpg wrapped2025_00-08.60.jpg 11 21
row 3-transition wrapped2025_02-47.30.jpg wrapped2021_00-20.00.jpg 19 33
ffmpeg -y -loglevel error -i "$OUT/row-1-opening.png" -i "$OUT/row-2-reveal.png" -i "$OUT/row-3-transition.png" \
  -filter_complex "[0]pad=2100:ih+16:0:0:0x222222[a];[1]pad=2100:ih+16:0:0:0x222222[b];[2]pad=2100:ih:0:0:0x222222[c];[a][b][c]vstack=3" "$V/side-by-side.png"
# key frames (landscape) with readable names
i=0
for name in 00-0.1s-first-frame 02-2.1s-260 03-3.0s-stomp 04-4.1s-our-turn 07-5.6s-820-295 09-7.5s-cube-swell 11-8.2s-crew-lands 15-11.6s-higher 17-12.0s-impact-1 18-12.034s-impact-2 21-12.9s-reveal 22-14.6s-41-days 23-16.3s-six-short 24-17.2s-so-close 28-20.1s-reels-lock 31-23.05s-03-58 33-25.5s-cliffhanger; do
  idx=${name%%-*}; cp "$LF/$idx.png" "$V/keyframes/$name.png"
done
for name in 00-0.1s-first-frame 02-4.3s-our-turn 11-12.6s-reveal 14-17.2s-so-close 19-25.5s-cliffhanger; do
  idx=${name%%-*}; cp "$PF/$idx.png" "$V/keyframes/portrait-$name.png"
done
echo done
