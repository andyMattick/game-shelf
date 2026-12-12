#!/bin/sh
# Rebuild ui.js (React + the screens, one file, no CDN) and ui.css (Tailwind v4) from src/.
# Needs esbuild and the Tailwind v4 standalone CLI; React comes from the global node_modules.
set -e
cd "$(dirname "$0")"
ESBUILD=${ESBUILD:-/opt/npm-tools/node_modules/esbuild/bin/esbuild}
TAILWIND=${TAILWIND:-/home/claude/tools-bin/tailwindcss}
NODE_PATH=$(npm root -g) "$ESBUILD" src/main.tsx --bundle --minify --format=iife --target=es2019 --jsx=automatic \
  --define:process.env.NODE_ENV='"production"' --legal-comments=eof --outfile=ui.js \
  --alias:react=$(npm root -g)/react --alias:react-dom=$(npm root -g)/react-dom
"$TAILWIND" -i src/style.css -o ui.css --minify
echo "built ui.js ($(wc -c < ui.js) bytes) and ui.css ($(wc -c < ui.css) bytes)"
