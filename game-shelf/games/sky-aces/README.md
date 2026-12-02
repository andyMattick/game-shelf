# Sky Aces

A modern remake of the 1962 biplane dogfight board game: two sides, four squadrons, three planes each, flying over
the trenches. 2 to 4 players, about 20 minutes. Play against bots, pass one device around, or online.

## Rules in brief
- **Turn:** take off (as many planes as you like, each with 4 cards), then roll one die per plane in the air (at
  least two). Each flying plane uses one die and flies exactly that many squares: no diagonals, no doubling straight
  back, never through another plane. It ends facing the way it was flying, or it stops short and turns on the spot: 1 move a quarter turn, 2 for a U-turn. Pick the facing with the big arrows round the square (or the buttons in the dock).
- **Targets:** each side hides two factories and a bridge in its half. Enemy ones show once a plane flies next to
  them (diagonals count); unexplored enemy ground is hazy. End a flight right over a spotted target with a Burst card
  to bomb it.
- **Dogfight:** end next to an enemy plane and facing it. Side shot: any Burst hits unless they play Roll Out. Tail:
  any Burst hits unless they play Loop, which swaps you round so they're on your tail. Head-on: you fire your
  highest Burst; they match it (both miss) or beat it (you go down).
- **Flak:** each airfield has four guns, two real and two duds, known only to their owners until one fires.
- **Strafing:** end beside a parked enemy plane and spend a Burst to destroy it.
- **Landing:** out of cards? Land on your own airfield (you may stop short of the roll) after fighting or crossing No
  Man's Land.
- **Aces:** 1 victory = Ace (6 cards), 2 = Double Ace (8 cards).
- **Winning:** bomb all three enemy targets (two factories and a bridge, hidden in the enemy half until one of your planes flies next to them). After 30 rounds, most bombed targets and victories wins. A random side flies first
  (moving second is a small edge, as in the box game: 300 bot games came out 149 to 150).

## Seats
2 players: one side each, two squadrons each. 3: two partners against one pilot with both squadrons. 4: one
squadron each. Seat order decides sides; **Swap sides** in an online room moves people across.

## Files
| File | What it does |
|---|---|
| `engine.js` | Rules and bots, no DOM. `newGame`, `legal`, `isLegal`, `apply`, `botAction`, `destinations` |
| `render3d.js` | The 3D battlefield (WebGL): the map as a diorama on the mess table, biplanes that bank, loop and roll, shadows, mist over unexplored ground. Drag to orbit, pinch or wheel to zoom, two fingers or right-drag to pan; taps are ray-picked. Falls back to `render.js` without WebGL (or with `?flat=1`) |
| `render.js` | The flat painted map (the fallback) and every animation, replayed from the event queue (`fxq`); also the HUD plane icons |
| `key.js` | The 🗝️ map key (the key button on the map's control rail, or Menu > Map key): a small picture and a few words for every plane, ground feature and move highlight, matching the 3D or flat map and the viewer's side |
| `save.js` | Pause, save and come back (the shared Game Shelf kit): the Continue card, saved games against bots and on one device, remembered online rooms, the pause sheet |
| `ui.js` | Setup, online rooms, turn controls, dogfight card choices, bots, score-pad report |
| `net.js`, `lobby.js` | The shared online kit and the open games list |
| `tests/sim.js` | `node tests/sim.js 300`: bot games, checking legality, no shared squares, and balance |
| `tests/save-test.js` | Browser test of pause, save and come back: vs bots, one device, two tabs online |
| `tests/pacing-test.js` | Browser test that bots are always watchable (Andy's rule, Nov 29, 2026): every other pilot's flight shows the plane picked, then its route and ghost plane, then the flight (0.42 s a square), one at a time; tap skips a step, Skip the turn, Fast bots (`sa:fastBots`) drops the beats, ⏸️ freezes it; desktop, phone, flat map, two tabs online. `window.SA_TEST_SPEED` scales the animations |
| `tests/shots.js`, `tests/cover.html` | Screenshots for the graphics review (`tests/shots/`) and the cover |

## Online
Same as the other games: fill in `config.js` (or use the Game Shelf's), and run `supabase/schema.sql` once. See the
shelf's `SETUP-ONLINE.md`.
