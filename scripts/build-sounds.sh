#!/bin/sh
# Builds the alert sounds in assets/sounds from openly licensed recordings on Wikimedia Commons
# (sources and licences in docs/CREDITS.md). iOS plays notification sounds only if under 30 s,
# so each is the opening takbir, loudness-matched, with short fades, as 22 kHz mono PCM WAV.
#   sh scripts/build-sounds.sh   (expects the source files in scripts/.cache/adhan)
set -e
SRC=scripts/.cache/adhan
OUT=assets/sounds
clip() { # name source start duration
  ffmpeg -hide_banner -loglevel error -y -ss "$3" -t "$4" -i "$SRC/$2" -vn \
    -af "highpass=f=80,loudnorm=I=-16:TP=-1.5:LRA=11,afade=t=in:d=0.3,afade=t=out:st=$(echo "$4 - 1.2" | bc):d=1.2" \
    -ar 22050 -ac 1 -c:a pcm_s16le "$OUT/$1.wav"
  echo "$1: $(ffprobe -v error -show_entries format=duration -of csv=p=0 "$OUT/$1.wav")s"
}
clip adhan_makkah makkah.webm 7.0 27.2
clip adhan_aleppo fakhry.mp3 2.2 26.8
clip adhan_aaqib aaqib.mp3 0.0 27.4
clip takbir makkah.webm 7.9 8.6
