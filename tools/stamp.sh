#!/bin/sh
# Puts a fingerprint of metronome.js and assets/sounds.js in index.html, so browsers fetch them again whenever they change.
# --check only reports whether both are up to date.
cd "$(dirname "$0")/.." || exit 1
old=0
for f in metronome.js assets/sounds.js; do
 v=$( (sha1sum "$f" 2>/dev/null || shasum "$f") | cut -c1-8)
 if grep -q "\"$f?v=$v\"" index.html; then echo "up to date: $f $v"; continue; fi
 if [ "$1" = --check ]; then echo "out of date: $f, run tools/stamp.sh"; old=1; continue; fi
 sed "s#\"$f?v=[0-9a-f]*\"#\"$f?v=$v\"#" index.html > index.html.tmp && cat index.html.tmp > index.html && rm index.html.tmp && echo "stamped: $f $v"
done
exit $old
