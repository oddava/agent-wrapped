#!/usr/bin/env bash
# v4: side-by-side sheet (Wrapped reference | ours 390x844 | ours 1440x900) and named key frames.
# Both captures must be recorded with --sheet "$SHEET" (below) so the frame indexes line up.
# SHEET="0.0,2.2,4.2,5.3,6.6,9.7,10.5,11.2,11.7,12.0,12.8,13.4,14.9,15.2,15.8,16.6,17.85,18.1,20.1,23.05,24.6,25.1,25.4,27.5"
set -euo pipefail
V=production/round2/proof/${VER:-v4}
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
row 1-opening    wrapped2025_00-00.40.jpg wrapped2022_00-09.00.jpg 01 01
row 2-reveal     wrapped2025_00-07.40.jpg wrapped2025_00-08.60.jpg 10 10
row 3-transition wrapped2025_02-47.30.jpg wrapped2021_00-20.00.jpg 22 16
ffmpeg -y -loglevel error -i "$OUT/row-1-opening.png" -i "$OUT/row-2-reveal.png" -i "$OUT/row-3-transition.png" \
  -filter_complex "[0]pad=2100:ih+16:0:0:0x222222[a];[1]pad=2100:ih+16:0:0:0x222222[b];[2]pad=2100:ih:0:0:0x222222[c];[a][b][c]vstack=3" "$V/side-by-side.png"
names=(00-0.0s-first-frame 01-2.2s-compact-260 02-4.2s-our-turn 03-5.3s-295-window 04-6.6s-cube 05-9.7s-bash-200 06-10.5s-todo-600-crush 07-11.2s-struck-fork-refuses 08-11.7s-higher-flood 09-12.0s-impact 10-12.8s-994-hours 11-13.4s-patch-in-the-9 12-14.9s-41-days-complete 13-15.2s-day-to-hour-split 14-15.8s-six-short 15-16.6s-so-close 16-17.85s-fork-cord 17-18.1s-lights-down 18-20.1s-hour-hit 19-23.05s-03-58 20-24.6s-fork-eyes 21-25.1s-collapse-to-cursor 22-25.4s-hanko-stamp 23-27.5s-end-card)
for name in "${names[@]}"; do idx=${name%%-*}; cp "$LF/$idx.png" "$V/keyframes/$name.png"; done
for name in 00-0.0s-first-frame 01-2.2s-compact-260 03-5.3s-295-window 08-11.7s-higher-flood 10-12.8s-994-hours 15-16.6s-so-close 18-20.1s-hour-hit 23-27.5s-end-card; do
  idx=${name%%-*}; cp "$PF/$idx.png" "$V/keyframes/portrait-$name.png"
done
echo done
