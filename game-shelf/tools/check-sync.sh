#!/bin/sh
# Check that a shelf copy is exactly what add-game.sh would make from its source folder (config.js aside), so a fix
# made in one copy can't silently miss the other.
# Usage (from game-shelf/): sh tools/check-sync.sh <path-to-game-folder> <game-id>     exit 1 when they differ
set -e
SRC="$1"; ID="$2"
[ -n "$SRC" ] && [ -n "$ID" ] || { echo "usage: sh tools/check-sync.sh <folder> <id>"; exit 2; }
SHELF=$(pwd); SRC=$(cd "$SRC" && pwd)
TMP=$(mktemp -d); trap 'rm -rf "$TMP"' EXIT
( cd "$TMP" && mkdir games && sh "$SHELF/tools/add-game.sh" "$SRC" "$ID" x >/dev/null )
if diff -rq -x config.js "$TMP/games/$ID" "games/$ID" > "$TMP/diff.txt"; then echo "in sync: games/$ID matches $1"; exit 0; fi
echo "FAIL: games/$ID differs from $1 ($(wc -l < "$TMP/diff.txt") files):"; sed 's#'"$TMP"'/games/#source→#' "$TMP/diff.txt" | head -40
exit 1
