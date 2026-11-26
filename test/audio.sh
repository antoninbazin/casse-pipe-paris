#!/bin/sh
# renders the sound engine off-line in headless Chrome and measures it
cd "$(dirname "$0")/.." && npx esbuild test/audio-entry.js --bundle --format=esm --outfile=public/audio-test.js --log-level=warning && echo '<!doctype html><meta charset="utf-8"><script type="module" src="audio-test.js"></script>' > public/audio-test.html && node test/audio.mjs; rm -f public/audio-test.js public/audio-test.html
