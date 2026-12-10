# Castle Siege

**A game by Justin Mattick.** Prepared for Andy's Game Shelf on Dec 10, 2026, with as few changes as possible: the
game itself (rules, AI, 3D view, camera, screens, tutorials, art) is Justin's, unchanged.

## The game

A real-time siege on a 3D tabletop field (Babylon.js, with a three.js fallback view). The castle sits at the north end,
the attackers' camp at the south.

- **Attack:** build a war camp around your Command Tent, send peasants for food, wood, stone and gold, train troops,
  advance through three ages (Outpost, Stronghold, Fortress), then break in with rams, ladders, siege towers,
  tunnels, catapults and trebuchets. Topple the keep to win.
- **Defend:** fortify first (walls, towers, gates, boiling oil), man the walls, push ladders off, repair, then ride
  out and burn the attackers' Command Tent.
- **Four ways to win:** Conquest, Regicide (each side has a King), Crown Relic (hold it 2 minutes), Wonder (keep it
  standing 2 minutes). No battle clock; the war bell rings every 100 seconds and a new wave comes.
- **Heroes** with two abilities each (Charge, Rally, Blast Charge, Barrage, Mass Heal...), formations, counters
  (pikes beat horses, archers beat foot, cavalry beats archers and engines), random events (rain, fog, a dragon, a traitor).
- **Modes:** Campaign ATTACK and DEFEND (12 castles each, on rivers, cliffs, islands, desert, snow, forest, canyon and
  sea, plus a secret 13th), 2 Players on one device (Turns or Live), Castle Designer, Sandbox, two guided tutorials,
  and coins for permanent upgrades.

Controls: tap or click to select, double-tap for every unit of a kind, drag to pan (or box-select with Box), pinch or
wheel to zoom, right-drag or Q/E to turn; Space pauses, A selects all, H holds, F advances.

## Files

| File | What it is |
|---|---|
| `index.html` | Justin's game as uploaded (all its scripts inline), with the changes below |
| `rules.js` | The rules engine (CS2.Sim), moved out of `index.html` unchanged so the shelf's checks and a Unity port can load it on its own |
| `shelf.js` | The Game Shelf bridge (Continue card, pause sheet, score pad, back link, credit). It wraps the game's methods; no game code is edited |
| `config.js`, `net.js`, `save.js`, `lobby.js` | The shelf kit (copied unchanged from `arcade-kit/`) |
| `api.js`, `headless.js` | The engine API for the pipeline checks, golden replays and a Unity port. The browser never loads them |
| `unity/golden/` | Golden replays: whole all-AI battles a port must reproduce exactly |
| `cover.jpg` | The shelf cover (made by `tests/make-cover.js` from a real battle) |
| `licenses/` | The licences of the two bundled 3D libraries |
| `tests/` | Browser and engine tests (below); not copied to the shelf |

## What changed for the shelf, and why

1. **`rules.js` split out** of `index.html` (byte for byte), because the pipeline's engine check loads the rules on
   their own. `index.html` loads it with one `<script src>` in the same place.
2. **Shelf kit wired in** (`config.js`, `net.js`, `save.js` before the game; `shelf.js` before the boot script;
   `arcade-report.js` and `lobby.js` at the end): the Continue card on the menu (it replaces the menu's own "Resume
   battle" button, so there is one, not two; its ✕ throws the saved battle away), the saved-game marker for the shelf's
   front page, `?resume=1`, a pause sheet when you come back to the tab (leaving saves and pauses the battle), results
   on the score pad, a link back to the shelf, and a question before a new battle replaces a saved one. The game's own
   save (`castleSiege.save`) is untouched and still does the saving.
3. **Credit:** "A game by Justin Mattick" on the menu (the game's title screen), on the cover and in the shelf entry.
4. **Phone fixes** (CSS only, in one marked block at the end of the page's `<style>`; the board, camera and view are untouched):
   the two-column command cards ran off the right edge of the panel on phones (now they shorten with "…" as intended);
   in phone portrait the header now fits one row; on touch screens every button is at least 44 px. One exception:
   Menu and Full screen over a battle in phone landscape stay at the game's size, because making them taller would
   mean shrinking the board.

Nothing else changed. No claude.ai leftovers were found (no `window.storage`, `window.claude.complete` or Anthropic API
calls). The game needs no network: everything is in the folder. Google Fonts (Cinzel, Lexend, Russo One) load when
online and fall back to Georgia and the system sans-serif offline, as on the other shelf games.

## Licences

| What | Licence | Where |
|---|---|---|
| Babylon.js 7.54.3 (the 3D view) | Apache 2.0 | inline in `index.html`; `licenses/babylonjs-Apache-2.0.txt` |
| three.js r128 (the fallback view) | MIT | inline in `index.html` (its notice kept); `licenses/three.js-MIT.txt` |
| Manifold (manifold-3d) | not included | only a URL inside Babylon's optional CSG2 feature, which the game never calls: nothing is fetched (the browser tests block every off-machine request) |
| Cinzel, Lexend, Russo One | SIL Open Font License 1.1 | loaded from Google Fonts, not bundled |
| Everything else (rules, AI, toy kit, screens, art drawn in code, sound) | Justin Mattick's own | |

## Tests

```
node tests/sim.js                     # all-AI battles on all 12 campaign castles, invariants, replay + save checks (about 4 min)
node tests/sim.js full 1000           # the 1,000-battle soak (hours; run in the background)
node tests/pacing-test.js             # the AI's troops walk, they never jump across the field
NODE_PATH=$(npm root -g) node tests/smoke.js       # phone portrait, phone landscape, desktop: play, save, reload, continue, win
NODE_PATH=$(npm root -g) node tests/save-test.js   # pause sheet, ?resume=1, the replace question, the ✕
NODE_PATH=$(npm root -g) node tests/explain.js     # How to play cards, tutorial, Help
NODE_PATH=$(npm root -g) node tests/make-cover.js  # remakes cover.jpg
node ../../pipeline/checks/run-all.mjs .           # from shelf-repo: the shelf's checks
```

The browser tests start their own local server and use Chrome (`/usr/bin/google-chrome`, software WebGL is fine).
Screenshots go to `tests/shots/`.
