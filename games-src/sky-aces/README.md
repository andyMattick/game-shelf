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

## The game explains itself
Pipeline stage 6 (Dec 2, 2026). Everything here is presentation: the rules and the bots are unchanged.
- **Guided first-game tour:** 10 coach cards on the real board, starting by themselves on your first turn (remembered as
  `sa:tour`): how to win, your squadrons, *Try it now: take off* (it waits for the real take-off), your cards, roll and
  fly, dogfights (the camera rings one of your planes), finding and bombing targets, flak and duds (the camera rings the
  nearest enemy gun), landing to rearm, and the help on screen. Back, Next, Skip tour, Done; replay it from ☰ or How to play.
- **💡 advice line** under the map: the most useful next move and why, with numbers ("With the 3, Falcons 1 can get on
  the tail of Ravens 1: any Burst hits unless they hold a Loop: 67% they don't"; "Kestrels 2 has 1 card left: land at
  your airfield soon (4 squares away) to rearm"; "Watch out. Next Ravens turn: on a roll of 3 or 5 Ravens 2 gets a tail
  shot on your Falcons 1"). Tap it to pick that plane and square (you still choose the facing) or to see the place.
  ✕ or the ☰ menu turns it off (`sa:coach`).
- **Your choices, side by side:** with a plane picked, the best move of each kind (attack with its odds, bomb, land,
  strafe, scout, head for the hazy ground, keep clear), each with its die and what it costs.
- **Cards and intents:** hover (mouse) or tap any plane or square; press and hold to look without acting; tap empty space
  to close. An enemy plane's card says what it will most likely do next turn ("Next Hornets turn: …"), from the bots'
  own move picker run on what you can see (its hidden cards count as Burst 3s); threats show as dashed arrows on the map.
- **Checklists:** a greyed Take off button and a square your plane can't reach, land on or bomb say why ("✗ no Falcons
  plane on the airfield (3 flying)", "✗ 15 squares away: your dice are 1 and 4", "✗ land only after a fight or crossing
  No Man's Land", "✗ no Burst card left to drop").
- **Resource flows:** every take-off (+cards), sighting ("2 of 3 enemy targets found"), bombing, victory, flak gun shown
  and landing gets a note when its animation plays, the counters at the top (victories, targets bombed) and the hand
  count tick on the beat, and the flight log keeps the note. At the start of your turn, **While you were away** sums up
  the others' turns.
- `help.js` holds all of it as pure functions over one seat's view (`SAHelp.view(st, pid)` blanks the enemy's unspotted
  targets, which enemy guns are real, other pilots' cards, the decks and the seed), shared by the UI and the tests.

## Seats
2 players: one side each, two squadrons each. 3: two partners against one pilot with both squadrons. 4: one
squadron each. Seat order decides sides; **Swap sides** in an online room moves people across.

## Files
| File | What it does |
|---|---|
| `engine.js` | Rules and bots, no DOM. `newGame`, `legal`, `isLegal`, `apply`, `botAction`, `destinations` |
| `render3d.js` | The 3D battlefield (WebGL): the map as a diorama on the mess table, biplanes that bank, loop and roll, shadows, mist over unexplored ground. Drag to orbit, pinch or wheel to zoom, two fingers or right-drag to pan; taps are ray-picked. Falls back to `render.js` without WebGL (or with `?flat=1`) |
| `render.js` | The flat painted map (the fallback) and every animation, replayed from the event queue (`fxq`); also the HUD plane icons |
| `art.js`, `art/` | Plane pictures (the shared kit, `arcade-kit/ART.md`). `art/manifest.json` lists the ones that have a file: `plane-falcons`, `plane-kestrels`, `plane-ravens`, `plane-hornets` (top-down biplane, nose right, transparent PNG). A listed picture replaces the drawn plane on the flat map, the HUD, the side pick and the title; the 3D view keeps its meshes. Ships as `{}`: no pictures, the drawn planes. `?noart=1` ignores them |
| `key.js` | The 🗝️ map key (the key button on the map's control rail, or Menu > Map key): a small picture and a few words for every plane, ground feature and move highlight, matching the 3D or flat map and the viewer's side |
| `save.js` | Pause, save and come back (the shared Game Shelf kit): the Continue card, saved games against bots and on one device, remembered online rooms, the pause sheet |
| `ui.js` | Setup, online rooms, turn controls, dogfight card choices, bots, score-pad report, the tour, the 💡 line, cards, checklists and flow notes |
| `help.js` | The game explains itself: the seat's view, advice, choices, intents, checklists, flow words, "while you were away", the tour's steps (pure, no DOM) |
| `net.js`, `lobby.js` | The shared online kit and the open games list |
| `tests/sim.js` | `node tests/sim.js 300`: bot games, checking legality, no shared squares, and balance |
| `tests/save-test.js` | Browser test of pause, save and come back: vs bots, one device, two tabs online |
| `tests/pacing-test.js` | Browser test that bots are always watchable (Andy's rule, Nov 29, 2026): every other pilot's flight shows the plane picked, then its route and ghost plane, then the flight (0.42 s a square), one at a time; tap skips a step, Skip the turn, Fast bots (`sa:fastBots`) drops the beats, ⏸️ freezes it; desktop, phone, flat map, two tabs online. `window.SA_TEST_SPEED` scales the animations |
| `tests/explain.js` | `node tests/explain.js [games]`: the advice in staged states; no peeking (hidden things shuffled: the same view, advice, choices, intents, and the same bot moves); every checklist agrees with the rules on every square near every plane over 60 bot games; the flows' numbers; intents are the bots' own picks; the tour |
| `tests/ux.js` | Browser test, desktop and phone (serves the folder itself): the tour starts by itself and highlights each target without covering it, Try it now, Skip; the take-off beat; the 💡 line and its toggle; blocked take-off and out-of-reach checklists; the choices; cards on hover and press-and-hold; while you were away; enemy intents; a victory's counter tick; replay from ☰ and How to play; 44 px targets; screenshots `tests/shots/ux-*.jpg` |
| `tests/art.js` | `node tests/art.js`: browser test of the plane pictures: as shipped (`{}`) the icons are the same pixels as `?noart=1`; with made-up pictures served from memory the HUD, side pick and flat map draw them; the 3D view still runs |
| `tests/shots.js`, `tests/cover.html` | Screenshots for the graphics review (`tests/shots/`) and the cover |

## Online
Same as the other games: fill in `config.js` (or use the Game Shelf's), and run `supabase/schema.sql` once. See the
shelf's `SETUP-ONLINE.md`.

**Watching.** Anyone with a room's code can watch, before or after it starts: Watch, beside Join on the online setup, or
`?room=CODE&watch=1`. They see one player's screen, with every secret taken out until the game is over, and can switch player. The watcher's screen can change nothing in the room (only their name is added to it, so the
players are told), saves nothing and reports no result. `watch.js` is the same file in every game that has it;
`ui.js` calls `Watch.mount` and starts `onDoc` with `Watch.look`. Test: `../watch-tests/regress-watch.js sky-aces`.
