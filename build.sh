#!/bin/sh
# Builds the game into public/: the map (paris.bin), the page's code (app.js, three.js WebGPU build included) and the workers' code (worker.js,
# without three.js: src/shim3.js stands in for the few classes the painters use).
cd "$(dirname "$0")" && node tools/build-data.js >/dev/null \
  && npx esbuild src/main.js --bundle --format=esm --minify --target=es2022 --outfile=public/app.js --log-level=warning \
  && npx esbuild src/worker.js --bundle --format=iife --minify --target=es2022 --alias:three/webgpu=./src/shim3.js --alias:three/addons/libs/fflate.module.js=./node_modules/three/examples/jsm/libs/fflate.module.js --outfile=public/worker.js --log-level=warning \
  && ls -la public | awk '{print $5, $9}' && gzip -c public/app.js | wc -c
