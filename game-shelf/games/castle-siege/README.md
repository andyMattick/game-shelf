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
| `rules.js` | The rules engine (CS2.Sim), moved out of `index.html` so the shelf's checks and a Unity port can load it on its own (changed only by items 6 and 7 below) |
| `shelf.js` | The Game Shelf bridge (Continue card, pause sheet, score pad, back link, credit). It wraps the game's methods; no game code is edited |
| `config.js`, `net.js`, `save.js`, `lobby.js` | The shelf kit (copied unchanged from `arcade-kit/`) |
| `api.js`, `headless.js` | The engine API for the pipeline checks, golden replays and a Unity port. The browser never loads them |
| `unity/golden/` | Golden replays: whole all-AI battles a port must reproduce exactly |
| `cover.jpg` | The shelf cover (made by `tests/make-cover.js` from a real battle) |
| `fonts/` | Cardo Bold and Italic (SIL OFL 1.1), the cover's lettering, used by `tests/make-cover.js` |
| `licenses/` | The licences of the two bundled 3D libraries and the Cardo font |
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
   in phone portrait the header now fits one row; on touch screens every button is at least 44 px, Menu and Full
   screen over a battle in phone landscape too (second round, below).

### Second round (Dec 10, 2026: Andy's notes from the first build, "fix them as you see fit")

5. **Phone held upright:** a friendly "Tip: turn your phone sideways for the best view of the battle" bar with a
   "Got it" button (`shelf.js`). It sits above the page, so it never covers a button; it shows only on a phone in
   portrait, and "Got it" hides it for good (`localStorage castleSiege.rotateHint`). Portrait still plays as before.
6. **Conquest balance** (`rules.js`, Conquest only): attackers won about 11% of all-computer Conquest battles. Now
   every load of food, wood, stone or gold the attackers' peasants bring to camp, and every farm's food, counts
   1.4 times (`CONQ_SUPPLY`, "supply lines"); fields and mines don't run out faster. The other three ways to win
   multiply by exactly 1, so they play exactly as before (the relic and wonder golden replays are unchanged).
   This applies to a person attacking in Conquest too. Measured: see "Conquest win rates" below.
7. **Every battle ends** (`rules.js` checkOver): healers can't fight, so an attacker down to heroes and healers with no
   money now loses ("The attacking army is broken"), where before the battle sat still; and a computer attacker that
   hasn't taken the keep after 40 minutes (`SIEGE_MAX`) gives up the siege, after a one-minute warning card for a
   person defending ("The attackers ran out of supplies and gave up the siege"). A person attacking is never timed
   out, nor is the sandbox with free resources. Before, about 1 all-computer Conquest battle in 7 never ended.
   `tests/stall-test.js` covers both.
8. **2x speed** in campaign battles and both 2-player modes (Turns and Live), a ⏩ 2x button in the command bar
   (`index.html`, `spdBtn`). It only runs the same rules faster (the same 0.05 s steps), and in Turns the 20 seconds
   of battle are game seconds, so they pass twice as fast at 2x too. Not in the tutorials (they teach step by step);
   the sandbox keeps its own 0.5x to 3x row. Castle Siege has no online play, so there is nothing to keep in sync.
9. **Full screen** is feature-detected: where the browser has no Fullscreen API (iPhone Safari), the button is hidden;
   full screen is never faked. Safari on iPad uses its `webkit` version.
10. **44 px in phone landscape:** Menu and Full screen over a battle are 44 px tall; the row above the board that holds
    them and the coin pills grows to 44 px and the pills move right. On phones the board is limited by its width, so it
    keeps its size and nothing sits on the battlefield.
11. **Cover:** remade with Cardo (SIL Open Font License 1.1), bundled in `fonts/` (no font service), with "by Justin
    Mattick" under the title. The picture is still a real battle in the game's own camera.


#### Conquest win rates (all-computer battles, Dec 10, 2026)

Conquest battles from the engine API (the seed picks the castle, so all 12 campaign castles), the same seeds before and after:

| | battles | attackers win | defenders win | never ended |
|---|---|---|---|---|
| before | 100 | 11 (11%) | 75 | 14 |
| after (`CONQ_SUPPLY` 1.4, and every battle ends) | 120 | 51 (42.5%) | 69 (22 of them at the 40-minute limit) | 0 |

On the 100 seeds both runs share: 11 attacker wins before, 40 after. Battles are chaotic, so the rate jumps a lot near
this setting: on the same 34 seeds 1.40, 1.43 and 1.45 gave 24%, 56% and 41% (over 72 to 75 battles, 1.43 gave 56% and
1.45 gave 49%). 1.4 over 120 battles is in the 35 to 45% target. The other modes play the same battles step for step
(checked on 12 Regicide, Relic and Wonder seeds), except two that used to run past 40 minutes: one never ended, and
one Regicide battle the attackers won at 45:09 now ends at 40:00 with the defenders' win.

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
| Cardo (cover lettering) | SIL Open Font License 1.1 | `fonts/Cardo-Bold.ttf`, `fonts/Cardo-Italic.ttf`; `licenses/Cardo-OFL-1.1.txt` |
| Everything else (rules, AI, toy kit, screens, art drawn in code, sound) | Justin Mattick's own | |

## Tests

```
node tests/sim.js                     # all-AI battles on all 12 campaign castles, invariants, replay + save checks (about 4 min)
node tests/sim.js full 1000           # the 1,000-battle soak (hours; run in the background)
node tests/pacing-test.js             # the AI's troops walk, they never jump across the field
node tests/stall-test.js              # every battle ends: heroes and healers alone lose; a computer attacker gives up at 40:00 (about 1.5 min)
NODE_PATH=$(npm root -g) node tests/smoke.js       # phone portrait, phone landscape, desktop: play, save, reload, continue, win
NODE_PATH=$(npm root -g) node tests/save-test.js   # pause sheet, ?resume=1, the replace question, the ✕ (waits for 3 s of game time, not wall time)
NODE_PATH=$(npm root -g) node tests/explain.js     # How to play cards, tutorial, Help
NODE_PATH=$(npm root -g) node tests/make-cover.js  # remakes cover.jpg
node ../../pipeline/checks/run-all.mjs .           # from shelf-repo: the shelf's checks
```

The browser tests start their own local server and use Chrome (`/usr/bin/google-chrome`, software WebGL is fine).
Screenshots go to `tests/shots/`.
