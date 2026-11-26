#!/bin/sh
# Assembles what is published in dist/: the first version of the game at the root, this one under /v2/,
# and version.json, which says which commit of the repository is on line.
cd "$(dirname "$0")/.." || exit 1
rm -rf dist && mkdir -p dist/v2 && cp -r v1/. dist/ && cp -r public/. dist/v2/ && rm -f dist/v2/audio-test.js dist/v2/audio-test.html || exit 1
commit="${COMMIT_REF:-$(git rev-parse HEAD 2>/dev/null || echo unknown)}"
printf '{"commit":"%s","built":"%s"}\n' "$commit" "$(date -u +%Y-%m-%dT%H:%M:%SZ)" > dist/version.json
echo "dist ready: commit $commit, $(du -sh dist | cut -f1)"
