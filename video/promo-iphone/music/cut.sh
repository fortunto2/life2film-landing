#!/bin/sh
# The promo's 30 s of «Выше и дальше» without voice, cut on bar lines.
# Source: REAPER v11 rendered with the 7 voice tracks muted (Голос ×3, SUNO Lead/Backing, кубыз-вокодер,
# кубыз «договаривает»); bar times from `soundtrack rpp import` of v11 (OpenSoundtrack arrangement):
#   intro 0–10.77 (3 bars, the 2015 guitar) | pre 1, last bar 75.07–78.63 (the riser) | chorus 1 78.63–92.75 (4 bars)
# Usage: cut.sh <instrumental.mp3|wav> <out.wav>
set -eu
in=$1; out=$2
ffmpeg -v error -y -i "$in" -filter_complex "
 [0:a]atrim=0:10.77,asetpts=PTS-STARTPTS[a];
 [0:a]atrim=75.07:78.63,asetpts=PTS-STARTPTS[b];
 [0:a]atrim=78.63:94.6,asetpts=PTS-STARTPTS,afade=t=out:st=13.3:d=2.6[c];
 [a][b]acrossfade=d=0.04:c1=tri:c2=tri[ab];[ab][c]acrossfade=d=0.02:c1=tri:c2=tri,atrim=0:30[o]" -map "[o]" -ar 48000 "$out"
ffprobe -v error -show_entries format=duration -of csv=p=0 "$out"
