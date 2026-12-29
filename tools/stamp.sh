#!/bin/sh
# Puts a fingerprint of metronome.js in index.html, so browsers fetch it again whenever it changes.
# --check only reports whether it is up to date.
cd "$(dirname "$0")/.." || exit 1
v=$( (sha1sum metronome.js 2>/dev/null || shasum metronome.js) | cut -c1-8)
if grep -q "metronome.js?v=$v\"" index.html; then echo "up to date: $v"; exit 0; fi
[ "$1" = --check ] && { echo "out of date: run tools/stamp.sh"; exit 1; }
sed "s/metronome\.js?v=[0-9a-f]*\"/metronome.js?v=$v\"/" index.html > index.html.tmp && cat index.html.tmp > index.html && rm index.html.tmp && echo "stamped: $v"
