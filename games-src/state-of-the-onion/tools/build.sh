#!/bin/sh
# Builds ui.js from the JSX sources (no JSX in the browser) and, with --react, vendor/react.js.
# esbuild ships in the sandbox at /opt/npm-tools; elsewhere `npx esbuild` works the same.
set -e
cd "$(dirname "$0")/.."
ESB=${ESBUILD:-/opt/npm-tools/node_modules/esbuild/bin/esbuild}
if [ "$1" = "--react" ]; then
  NODE_PATH=$(npm root -g) "$ESB" tools/react-entry.js --bundle --minify --format=iife --define:process.env.NODE_ENV='"production"' --outfile=vendor/react.js --log-level=warning
fi
cat src/head.jsx src/why.jsx src/original.jsx src/shelf.jsx > /tmp/soo-ui-all.jsx
"$ESB" /tmp/soo-ui-all.jsx --loader:.jsx=jsx --jsx-factory=React.createElement --jsx-fragment=React.Fragment --target=es2019 --charset=utf8 --format=iife --outfile=ui.js --log-level=warning \
  --banner:js="/* State of the Onion, a game by Andy Mattick. Built from src/*.jsx by tools/build.sh: edit those, not this file. */"
echo "built ui.js ($(wc -c < ui.js) bytes)"
