#!/bin/sh
# bundle the engine (three.js WebGPU build included) into public/app.js
cd "$(dirname "$0")" && node tools/build-data.js >/dev/null && npx esbuild src/main.js --bundle --format=esm --minify --target=es2022 --outfile=public/app.js --log-level=warning && ls -la public | awk '{print $5, $9}' && gzip -c public/app.js | wc -c
