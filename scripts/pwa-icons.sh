#!/bin/sh
# Renders the PWA icons from the brand mark on #000023. `any` fills 72% of the square, `maskable`
# 56% (inside the 80% safe circle, so a round or squircle mask never cuts the rings).
set -e
SRC="${1:-$HOME/startups/active/life2film/brand/mark/mark-rings.svg}"
OUT="$(dirname "$0")/../public/pwa"
mkdir -p "$OUT"
icon() { # size fill name
  m=$(( $1 * $2 / 100 ))
  rsvg-convert -w "$m" -h "$m" -a "$SRC" -o /tmp/pwa-mark.png
  magick -size "$1x$1" xc:'#000023' /tmp/pwa-mark.png -gravity center -composite -strip "$OUT/$3"
}
icon 192 72 icon-192.png
icon 512 72 icon-512.png
icon 512 56 icon-maskable-512.png
icon 180 72 apple-touch-icon.png
