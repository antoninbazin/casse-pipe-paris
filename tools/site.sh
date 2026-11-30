#!/bin/sh
# Assembles what is published in dist/: the first version of the game at the root, this one under /v2/,
# and version.json, which says which commit of the repository is on line.
cd "$(dirname "$0")/.." || exit 1
rm -rf dist && mkdir -p dist/v2 && cp -r v1/. dist/ && cp -r public/. dist/v2/ && rm -f dist/v2/audio-test.js dist/v2/audio-test.html || exit 1
commit="${COMMIT_REF:-${VERCEL_GIT_COMMIT_SHA:-$(git rev-parse HEAD 2>/dev/null || echo unknown)}}"
# The pages carry the address of the site (link previews). The sources have the Netlify one; on another host the
# address is the host's own: SITE_URL, or on Vercel the production domain of the project.
url="${SITE_URL:-${VERCEL_PROJECT_PRODUCTION_URL:+https://$VERCEL_PROJECT_PRODUCTION_URL}}"
if [ -n "$url" ]; then sed "s#https://casse-pipe-paris\.netlify\.app#${url%/}#g" dist/v2/index.html > dist/v2/index.tmp && mv dist/v2/index.tmp dist/v2/index.html || exit 1; fi
printf '{"commit":"%s","built":"%s"}\n' "$commit" "$(date -u +%Y-%m-%dT%H:%M:%SZ)" > dist/version.json
echo "dist ready: commit $commit, $(du -sh dist | cut -f1)"
