#!/bin/sh
# Is what is on line the commit we are on, byte for byte?
#   sh tools/check-live.sh [seconds to wait for the deploy, default 600]
#   ANY=1 sh tools/check-live.sh      compare the files whatever commit the site says it is
#   SITE=https://… sh tools/check-live.sh   another host than Netlify (Vercel: the production address of the project)
cd "$(dirname "$0")/.." || exit 1
SITE="${SITE:-https://casse-pipe-paris.netlify.app}"; want=$(git rev-parse HEAD); wait=${1:-600}; t=0
while :; do
  live=$(curl -s --compressed "$SITE/version.json?t=$(date +%s)" | sed -n 's/.*"commit":"\([0-9a-z]*\)".*/\1/p')
  [ "$live" = "$want" ] && { echo "on line: commit $live (the one we are on)"; break; }
  [ -n "$ANY" ] && { echo "on line: commit ${live:-not readable}; here: $want"; break; }
  [ "$t" -ge "$wait" ] && { echo "NOT DEPLOYED after ${wait}s. On line: ${live:-not readable}; expected: $want"; exit 1; }
  sleep 15; t=$((t + 15))
done
sh build.sh >/dev/null && SITE_URL="$SITE" sh tools/site.sh >/dev/null || { echo "local build failed"; exit 1; }
tmp=$(mktemp -d); bad=0
for f in v2/app.js v2/worker.js v2/paris.bin v2/people/people.bin v2/people/r1.webp v2/people/f3.webp v2/props.glb v2/manifest.json v2/share.jpg v2/icon-192.png v2/icon-512.png v2/tex/asphalt_d.webp v2/tex/leaves.webp game.js config.js three.min.js peerjs.min.js; do
  curl -s --compressed -o "$tmp/x" "$SITE/$f?t=$(date +%s)"
  if cmp -s "$tmp/x" "dist/$f"; then echo "same  $f"; else echo "DIFF  $f"; bad=1; fi
done
# the host adds a comment and a badge to the pages: those lines are left out on both sides
for f in index.html v2/index.html; do
  curl -s --compressed "$SITE/$f?t=$(date +%s)" | grep -v 'hosted on Netlify\|like this one for free\|Netlify hosting facts\|/.netlify/scripts/hud' > "$tmp/a"
  grep -v 'hosted on Netlify\|like this one for free\|Netlify hosting facts\|/.netlify/scripts/hud' "dist/$f" > "$tmp/b"
  if cmp -s "$tmp/a" "$tmp/b"; then echo "same  $f"; else echo "DIFF  $f"; bad=1; fi
done
rm -rf "$tmp"; [ $bad = 0 ] && echo "the site is this commit, byte for byte" || { echo "THE SITE DIFFERS FROM THIS COMMIT"; exit 1; }
