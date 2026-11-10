#!/bin/sh
# Renders a composition in chunks, then joins them and adds the WAV.
# Use this when one long `remotion render` runs out of memory (as on the 16 GB Intel Mac).
#   sh scripts/render-chunks.sh NikaoAd main out/nikao-ad.mp4
set -e
COMP=$1; ID=$2; OUT=$3; STEP=${STEP:-20}
TOTAL=$(node -e "console.log(require('./src/timeline.json')['$ID'].total)")
mkdir -p out/chunks; npx remotion bundle --out-dir=out/bundle --log=error; rm -f out/chunks/list.txt  # finished chunks are kept, so a re-run resumes
i=0
while [ $i -lt $TOTAL ]; do
  e=$((i + STEP - 1)); [ $e -ge $TOTAL ] && e=$((TOTAL - 1))
  # Chrome sometimes fails a screenshot when RAM is low; try each chunk up to 8 times.
  ok=0
  [ -s out/chunks/$COMP-$i.mp4 ] && ok=1
  [ $ok = 1 ] || for try in 1 2 3 4 5 6 7 8; do
    if npx remotion render out/bundle $COMP out/chunks/$COMP-$i.mp4 --frames=$i-$e --muted --concurrency=1 --log=error; then ok=1; break; fi
    rm -f out/chunks/$COMP-$i.mp4; echo "chunk $i failed (try $try), retrying"
  done
  [ $ok = 1 ] || { echo "chunk $i failed 8 times"; exit 1; }
  echo "file '$COMP-$i.mp4'" >> out/chunks/list.txt
  i=$((e + 1))
done
ffmpeg -y -loglevel error -f concat -safe 0 -i out/chunks/list.txt -i public/music-$ID.wav \
  -map 0:v -map 1:a -c:v copy -c:a aac -b:a 192k -shortest -movflags +faststart $OUT
rm -rf out/chunks out/bundle
echo "wrote $OUT"
