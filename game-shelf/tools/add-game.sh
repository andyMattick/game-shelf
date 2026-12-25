#!/bin/sh
# Copy a game folder onto the shelf and wire it to the shared settings and score pad.
# Usage: sh tools/add-game.sh <path-to-game-folder> <game-id> <room-prefix>
# Then add a cover (covers/<game-id>.jpg) and an entry in games.js.
set -e
SRC="$1"; ID="$2"; PREFIX="$3"
[ -n "$SRC" ] && [ -n "$ID" ] && [ -n "$PREFIX" ] || { echo "usage: sh tools/add-game.sh <folder> <id> <prefix>"; exit 1; }
DEST="games/$ID"
# The steps of making a game are checked here, on the way in, so none can be skipped quietly. A new game with a failed
# check stays out. A game that is on the shelf already still updates, and the failed checks are printed.
CHECKS="$(dirname "$0")/../../pipeline/checks/run-all.mjs"
if ! OUT=$(node "$CHECKS" "$SRC" --quick 2>&1); then
  echo "$OUT" | grep -E '^  FAIL|✗' || echo "$OUT"
  if [ -d "$DEST" ]; then echo "warning: $ID misses the steps above"; else echo "not added: finish the steps above first (pipeline/README.md)"; exit 1; fi
fi
rm -rf "$DEST"; mkdir -p "$DEST"
( cd "$SRC" && tar cf - --exclude=tests --exclude=supabase --exclude='*.zip' . ) | ( cd "$DEST" && tar xf - )
cat > "$DEST/config.js" <<CFG
/* On the shelf this game uses the shelf's settings (../../config.js). */
window.GAME_PREFIX = '$PREFIX';
document.write('<script src="../../config.js"><\/script>');
CFG
# save results to the score pad when the game is opened on its own (invite links); ui.js may carry a ?v= cache-bust
grep -q 'arcade-report.js' "$DEST/index.html" || sed -i -E 's#(<script src="([^"]*/)?ui\.js(\?[^"]*)?"></script>)#\1\n<script src="../../arcade-report.js"></script>#' "$DEST/index.html"
[ -f "$DEST/save.js" ] || echo "warning: $ID has no save.js (pause, save and come back)"
echo "added $ID"
