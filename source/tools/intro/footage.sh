#!/bin/bash
# Cuts the film clips and writes src/intro/footage.js.
# Usage: footage.sh <nazis-strike.webm> <war-ends-in-europe.webm> <out folder>   (needs ffmpeg and node; sources are in src/intro/README.md)
set -e
A=$1; B=$2; OUT=$3; mkdir -p "$OUT"
LIST=(
  # file start seconds top (where the 1440 x 720 window sits in the 1440 x 1080 picture)
  "$A 1741.70 3.0 150"
  "$A 1822.30 3.5 170"
  "$A 1834.00 4.2 200"
  "$A 1882.25 1.6 260"
  "$A 2084.70 2.9 180"
  "$A 1891.10 2.9 330"
  "$A 1728.90 2.0 120"
  "$A 2122.05 4.4 300"
  "$B 226.05 5.4 150"
  "$B 24.00 3.9 250"
  "$A 2264.95 6.0 180"
)
n=0; : > "$OUT/list.txt"
for clip in "${LIST[@]}"; do
  set -- $clip; f=$(printf '%s/%02d.mp4' "$OUT" $n)
  ffmpeg -v error -y -ss "$2" -i "$1" -t "$3" -an -vf "crop=1440:720:240:$4,scale=1120:560:flags=lanczos,hqdn3d=2:2:5:5,fps=24,format=yuv420p" -c:v libx264 -crf 12 -preset veryfast "$f"
  echo "file '$(realpath "$f")'" >> "$OUT/list.txt"; n=$((n + 1))
done
ffmpeg -v error -y -f concat -safe 0 -i "$OUT/list.txt" -c:v libx264 -profile:v main -crf 29 -preset slow -g 24 -pix_fmt yuv420p -movflags +faststart "$OUT/reel.mp4"
node -e 'const fs=require("fs");fs.writeFileSync(process.argv[2],`// The film clips as one silent video. Built by tools/intro/footage.sh; sources are in README.md.\nexport const FOOTAGE = "${fs.readFileSync(process.argv[1]).toString("base64")}";\n`)' "$OUT/reel.mp4" "$OUT/footage.js"
