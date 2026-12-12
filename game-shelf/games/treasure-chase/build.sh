#!/bin/sh
# Builds the static game from src/: engine.js (the pure rules, a plain script), app.js (React and the screens, one
# file, no CDN) and app.css (Tailwind, compiled). Needs esbuild (ESBUILD), the Tailwind v4 standalone CLI (TAILWIND)
# and react / react-dom in NODE_ROOT (npm root -g). Run from this folder: sh build.sh
set -e
cd "$(dirname "$0")"
ESBUILD=${ESBUILD:-/opt/npm-tools/node_modules/esbuild/bin/esbuild}
TAILWIND=${TAILWIND:-/home/claude/tools-bin/tailwindcss}
NODE_ROOT=${NODE_ROOT:-$(npm root -g)}
"$ESBUILD" src/engine/index.ts --bundle --format=iife --global-name=TreasureChase --target=es2017 --charset=utf8 \
  --legal-comments=none --log-level=warning --outfile=engine.js
"$ESBUILD" src/main.tsx --bundle --format=iife --target=es2019 --charset=utf8 --minify-whitespace --minify-syntax --jsx=automatic \
  --define:process.env.NODE_ENV='"production"' --legal-comments=eof --log-level=warning \
  --alias:react="$NODE_ROOT/react" --alias:react-dom="$NODE_ROOT/react-dom" --outfile=app.js
"$TAILWIND" -i src/index.css -o app.css --minify 2>/dev/null
echo "built: engine.js $(wc -c < engine.js) bytes, app.js $(wc -c < app.js) bytes, app.css $(wc -c < app.css) bytes"
