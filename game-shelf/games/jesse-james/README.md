# Chasing Jesse James

Our Old West hidden-movement chase (the idea of the classic London manhunt game, with our own names, map, art and
rules text). Jesse James hides somewhere on 200 numbered stops of the Missouri-Kansas border country of the 1870s; a
posse of 2 to 5 lawmen rides out to catch him by horse, stagecoach and train. He robs banks along the way, and every
time he's seen he has to change clothes and steal a horse. Vs bots, on one device, or online. Room prefix `jj`.

## Design plan

- **Voice**: a dime novel read by the fire. Short, warm, a little dramatic ("Telegraph! The bank at Liberty was
  robbed"). Never mean to the player.
- **Idea**: a hand-made relief model of the border country on a walnut frame, lit by a low sunset, with pewter-and-
  paint miniatures on it.
- **Picture**: the map is the hero. Prairie gold in Kansas, farm fields around the Missouri towns, wooded river
  bottoms, the Ozark hills in the south-east and the Flint Hills in the west, the muddy Missouri with a riverboat,
  rail lines with ties and running trains, stage roads, dashed horse trails, towns as little clusters of buildings.
- **Colour** (from a dusty sunset): sky `#f2a25e` to `#8a4a5c` to `#2a1f2e`; parchment `#f3e6c8` panels with ink
  `#2b1d12`; wanted-poster red `#a8382c` for go buttons; brass `#c9a24a`. Travel colours are fixed everywhere (map
  rings, lit stops, buttons, the travel log): on foot pale `#efe3c4`, horse tan `#d9b35c`, stagecoach green `#3f9a58`,
  train red `#d43c30`, back trail black, riverboat blue.
- **Type**: Rye (wood-type western display) for titles and town names; Alegreya Sans for everything you read.
- **Layout**: the board fills the screen; Jesse's travel log runs across the top (gold-ringed show-yourself rounds); a
  slim camera rail sits beside the board (above it on phones) so it never covers a stop; the caption bar under the
  board says what's happening, with Skip; the riders strip and the dock sit at the side (below on phones).
- **Graphics review (Nov 29)**: the relief is now a real model-maker's relief (Kansas rising west, the Flint Hills'
  north-south grass ridges, the Osage Cuestas' east-facing steps, rolling glaciated plains north of the Missouri, the
  Ozarks as a plateau cut by wooded hollows, every river in a valley with bluffs), with baked low-sun shadows and
  ambient occlusion; woods follow the river bottoms, bluffs and hollows; towns are bigger with false fronts, churches,
  banks and depot water towers; trains run with three cars and stagecoaches run the stage roads; the model stands on
  an oak table, so the camera never shows empty sky. The camera frames the whole board to fill the stage (turned on
  its side on a phone, with a compass rose), frames your stop and its lit stops on your turn (after the others' moves
  have played), and frames each bot's ride from pick to arrival without sliding off the model. Riders are sized on
  screen (about 54 px desktop, 42 px phone). Numbers: lit stops get badges in the travel colour that step aside with a
  leader line when crowded; other numbers shrink with the zoom and hide below a readable size; taps use 44 px hit
  areas, nearest wins, lit stops preferred. At the end his sealed trail is drawn ride by ride with round numbers.
- **Review against the brief**: an earlier idea was a flat printed board with all 200 numbers. It read like a
  spreadsheet; numbers now step aside for what matters (lit stops, the posse's cloud, towns) and the full set appears
  as you zoom in. Riders started out life-size on the map and vanished; they're now miniatures on coloured pedestals,
  scaled to stay readable at every zoom.

## Rules (as built)

- **Board**: 200 stops (`map.js`, made by `tools/genmap.js` from real lon/lat: Kansas City, Independence, Liberty,
  St. Joseph, Lawrence, Topeka, Gallatin, Richmond, Lexington, Sedalia, Jefferson City and 75 more real towns, plus
  farms, fords, ranches, camps, churches and mills). 326 horse trails, 102 stage roads between 68 stage stations,
  22 rail links between 20 train stations following the 1870s lines, 7 riverboat legs between 8 Missouri landings.
- **Round**: Jesse rides first, in secret; then each lawman once. The posse sees only how he travelled.
- **Travel** (Andy, Nov 29): on foot (free, one trail, for everyone: nobody is ever stranded without tickets), horse (a
  ticket, up to two trails), stagecoach (a ticket, one stage road), train (a ticket, one rail link). Two lawmen can't
  share a stop and Jesse can't ride onto a lawman. Spent lawman tickets go to Jesse.
- **Jesse's extras**: back trails (hide the kind of travel; the only way onto the riverboat) and fresh horses (two legs,
  two rounds of his log).
- **Show-yourself rounds**: a wanted poster goes up where he is.
- **Banks** (Andy's addition): 14 banks (1 bag, or 2 in Kansas City, St. Joseph and Jefferson City). Ending a ride in a
  bank town he may rob it, once per bank. The telegraph tells the posse which bank (not where he went after, on a
  fresh-horses turn). A robbery also posts a **reward** (Andy, Nov 29: "make robbing banks a bigger bonus to the posse"):
  every lawman gets a free horse, stagecoach and train ticket, and his next two rides show their compass direction
  (a hot trail; a back trail still hides it).
- **Recognized** (Andy, Nov 29): every sighting (a show-yourself round or a robbery) makes him recognized. Two errands
  clear it, each done by ending a ride at the right stop (37 general stores, 27 stables; no stop has both; every stop
  has each within three trails, so it's two to four moves of work): new clothes at a store (until then no train or
  stagecoach, back trails included) and a stolen horse at stables (until then each horse ride shows a rough compass
  direction in the log). The posse is never told when he does them; their screen shows "Recognized in round N".
- **Winning**: the posse lands on his stop, or boxes him in. Jesse stays free to the end, or rides into one of the
  3 hideouts (Samuel Farm in Clay County, Ozark Hollow, Indian Territory Trail) with 3 bags of loot.
- **Settings by posse size** (tuned with the sim; `TUNED` in `engine.js`):

| Lawmen | Rounds | Show-yourself rounds | Back trails | Fresh horses | Lawman tickets (horse/stage/train) |
|---|---|---|---|---|---|
| 2 | 24 | 3, 6, 9, 12, 15, 18, 21, 24 | 2 | 1 | 15 / 10 / 6 |
| 3 | 24 | 3, 7, 11, 15, 19, 24 | 3 | 2 | 15 / 10 / 6 |
| 4 | 24 | 3, 8, 13, 18, 24 | 5 | 2 | 13 / 9 / 5 |
| 5 | 22 | 3, 9, 15, 22 | 6 | 2 | 10 / 8 / 4 |
| short, 2 | 17 | every 2nd round (9) | 1 | 1 | 16 / 11 / 7 |
| short, 3 | 15 | 2, 4, 6, 8, 10, 12, 14, 15 | 1 | 2 | 12 / 8 / 5 |
| short, 4 | 15 | 2, 5, 8, 11, 13, 15 | 4 | 2 | 10 / 8 / 5 |
| short, 5 | 15 | 3, 6, 10, 13, 15 | 5 | 2 | 10 / 7 / 4 |

Jesse starts with 4 horse, 3 stage and 3 train tickets. Loot to escape: 3 bags.

## Balance (tests/sim.js 1200 9000: 1,200 all-bot games, 0 rule errors, 0 peeks in 9,668 checks)

| Lawmen | Full chase: Jesse wins | Short chase: Jesse wins (60 games each) |
|---|---|---|
| 2 | 55% | 65% |
| 3 | 58% | 58% |
| 4 | 52% | 60% |
| 5 | 61% | 53% |

Both styles win: games where Jesse robbed at least one bank he won 73-78% (full chase); games where he never robbed,
39-56%. (Robbing bots only rob when it's safe, so robbing games are partly the easy ones.) Jesse's three bot
personalities all win between 44% and 69%. Run-to-run noise is about ±4 points on 240 games.

## Hidden information

- The state has a public part and `st.secret` (`pos`, the sealed path, `needClothes`, `needHorse`, his own animation
  details). `JJ.strip`/`JJ.fog` remove it. Lawman bots only ever get `fog(state)` (`botAction` does it for them) and
  reason from the public travel log: `JJ.possibleStates` folds the start stops, every lawman move and every log entry
  (kind of travel, compass direction, robbery, sighting) into the set of (stop, needs clothes, needs horse) he could be
  in; the faint red cloud on the posse's map is that set.
- **Online, the secret never enters the room.** The host creates the game without it (`secretless`); Jesse's device
  hides him (`JJ.hide`) and keeps the secret in `localStorage['jj:sec:<code>']` (for a bot Jesse, the host's device does,
  and never draws it unless the host is Jesse). Jesse's device is the referee for everything that needs his stop: a
  capture, being boxed in, the end of the last round (`JJ.referee`). Every leg is sealed in the room as
  `sha256(stop:salt)`; at the end the path and salts are opened and every screen checks them against the seals and the
  rules (`JJ.verify`, shown on the end sheet). The renderer also drops `secret` from anything handed to a posse view.
  Trade-off: the game waits for Jesse's device when it has to referee, and Jesse's trail lives on that one device.
- One device with people on both sides: a curtain between Jesse's turn and the posse's; nothing of Jesse is drawn
  behind it, and whoever comes next replays what they missed.

## Bots

Jesse's bot (Bold Bandit, Ghost Rider, Sly Fox) looks at every ride, robbery and fresh-horses pair: never into a
lawman's reach, as far from the posse as it can, keeping the posse's reckoning wide (the log entry each choice would
write), planning errands, robbing when it's safe and heading for a hideout once it has the loot. Lawman bots (Tracker,
Cutter, Steady Hand) cover the stops he could be on, squeeze his getaways (how many of his rides from each possible
stop land out of the posse's reach), hold hubs before a sighting, guard the hideouts when he's near the loot, and
spend tickets carefully. Personalities are random and secret, revealed at the end ("Who you rode with and against").

## The game explains itself (Dec 2, 2026, pipeline brief 06)

Both sides, Jesse and the posse. `help.js` holds pure functions over one side's view (`JJHelp.view(st, side)`: the
posse's view is `JJ.strip`, so it never holds his stop; neither side sees the bots' personalities until the end). The
UI and `tests/explain.js` share them; nothing in it changes the state.
- **Guided first-game tour**: coach cards on the real board, one set per side (`TOUR`, `tourFor(side)`), starting by
  itself on that side's first move (`jj:tour` remembers each side). Jesse (9 steps): the goal, his secret stop (a ring
  on the board), the travel log, four ways to ride, banks, recognized, back trails and fresh horses, "Try it now" (waits
  for a real ride), the 💡 line. The posse (7 steps): the goal, his travel log, where he could be (a ring on the red
  stops), your lawmen and tickets, "Try it now", banks and sightings, the 💡 line. Back, Next, Skip tour (ends it for
  both sides) and Done; replay from ☰ and How to play. On a phone the card drops to the bottom when it would cover its
  target or the ring.
- **The 💡 line** under the board: the most useful next move and why, with numbers. Jesse: escape with the loot, a
  lawman can reach your stop, every ride in reach (use fresh horses), a show-yourself round, a safe bank, new clothes and
  a stolen horse, the safest ride. The posse: "He took a train last: 9 stops are possible. Ride by horse to 45 Sedalia:
  4 of them are within one ride", a catch ("he could be there (1 in 2)"), a show-yourself round next (get to a station),
  guard the hideout when he's near the loot, out of tickets. Tap it to fly there and open that ride; ✕ or ☰ turns it off
  (`jj:coach`). The posse's line comes only from the public log and the lawmen's moves (the same reckoning the bots use).
- **Cards and intents**: hover (mouse) or tap (when it isn't your move) a stop or a rider. A stop's card: what is
  there, what leaves from it, the bank, store, stables or hideout, and for the posse whether he could be there (for
  Jesse, which lawmen can reach it). A bot lawman's card has his status line and his **intent**, "Next move (likely):
  rides by train to 25 Chillicothe", from the engine's own lawman bot on the public view, with a dashed arrow on the map.
  A long press looks without riding (it reads what was under the finger when the press began); empty ground closes it.
- **Rides side by side**: on your move the best few rides are listed under the hint with their trade-offs (Jesse: safe
  or which lawman can reach it, a bank, new clothes, a stolen horse, the hideout; a lawman: how many of the stops he
  could be on are within one ride, and the ticket). Tap one to ride, or tap a lit stop as before.
- **Checklists**: tapping an unlit stop, a greyed Back trail or Fresh horses, or a robbed bank lists why, with ✓/✗ and
  the numbers ("✗ recognized: no train or stagecoach until new clothes at a general store", "✗ not one ride from 34:
  3 moves away"). They agree with `JJ.check` (tested over 54 bot games, 360,000 checks).
- **Resource flows**: every ticket and bag is a beat when its ride plays (the renderer's `seq` hook): a toast with the
  numbers ("Cole rode by train: train tickets 5 → 4. Spent tickets go to Jesse (train 3 → 4)", "+2 bags of loot from St.
  Joseph (loot 0 → 2 of 3)…", the reward), and the counters in the riders strip hold their old value until that beat,
  then tick. On his own screen Jesse also hears about his errands ("🧥 New clothes at Linneus: trains and stagecoaches
  are open again"). At the start of your move, **While you were away** sums up the others' rides (for Jesse: the
  tickets the posse spent are now his, and the nearest lawman; for the posse: how he rode and how many stops are
  possible now).

## What every button does (Dec 12, 2026)

Andy: "The Chase for Jesse James needs to explain what all the tabs do (on hover is fine). I couldn't tell what the fresh
horses or back trails do." Every button, tab, log square and counter chip carries its name, what it does, what it costs
and what the posse sees (`data-tip-t`, `data-tip`), and a greyed one says why (`data-why`).
- **On a computer** a styled tip shows on hover (no bare `title`). **On a phone** press and hold any button (the tap that
  ends a hold is eaten; a short tap still works), or tap **?** in the top bar for a sheet listing every button on the
  screen, Jesse's tricks first. It's also in ☰ ("What each button does").
- **Back trail and Fresh horses say it on the button**: "Hide how you ride" and "Ride twice this turn"; greyed, the line
  becomes the reason ("None left", "Not on your last round", "Only before your first ride"). Their tips:
  `Help.trickTip`. Each way to travel to a stop says its cost and what the posse sees (`Help.modeTip`); a robbed bank's
  greyed button says when it was robbed.
- **New trick notes**: the first time each of Jesse's tricks is in reach in a chase (back trail, fresh horses, the
  riverboat, a bank, a hideout with the loot), a one-time note points at it (`Help.trickNotes`, `jj:tricks`). One at a
  time, taps go through it, a tap or 9 s closes it; the tour's tricks step counts for back trail and fresh horses.
- **A phone held sideways** (up to 900 x 520) gets the side-column layout, so the board keeps the screen.
- Tests: `tests/tips.js` (desktop, 390x664, 844x390, both sides: every control explained, every greyed one gives a
  reason, hover, hold, the ? sheet, the notes) and the trick-tip checks in `tests/explain.js`.

## Files

- `map.js` (generated) and `tools/genmap.js`; `tools/mapsvg.js out.png` draws a flat check picture.
- `engine.js`: rules, secret and seals, the posse's reckoning, bots. Pure JS, runs in node.
- `help.js`: the game explains itself (advice, checklists, intents, cards, flows, the tour). Pure JS, runs in node.
- `render3d.js`: the board in real 3D (WebGL 1, no libraries) and a flat fallback (no WebGL, or `?flat=1`). Relief from
  the real geography, moving water, trains running their lines, a riverboat, towns with bank, station, store and
  stables models, miniatures (lawmen on pedestals in their colours; Jesse as a dark rider, on his own screen only),
  rides animated along the real trail/road/track/river (gallop, stagecoach, train with smoke, riverboat), robbery smoke
  and a rising loot bag, wanted posters. Drag to orbit, pinch/wheel to zoom, two fingers or right-drag to pan; 🎯 ⟲ ⟳
  ◢ + − in the rail. Taps are matched against the projected stops and riders, with a ray onto the relief as fallback.
- **Watching the others** (Andy's rule, Nov 29): every other rider's move plays as pick (the rider rises, caption),
  route (dashed path in the travel colour, target ring), then the ride, about 0.95 s a beat, the camera bringing it
  into view; Jesse's ride shows on the posse's screens as a travel-log beat (the cell flashes, plus robbery and poster
  scenes). Your own moves skip the beats. A tap skips a step, **Skip ▸▸** the rest, **Fast bots** (menu, `jj:fast`)
  shortens the beats, ⏸ freezes everything. Online every screen sees the same sequence.
- `ui.js`, `index.html`: title and setup, turns and taps, curtain, online rooms, pause/save/continue (save.js), "your
  turn" alerts (`GameSave.whoMoves`), results (`arcade:result`), How to play. `sound.js`: synthesized sounds.
- `net.js`, `lobby.js`, `save.js`: the shared Game Shelf kit. `config.js`: prefix `jj`.
- For browser tests: `window.JJ_TEST_SPEED` scales every beat; `window.__jj` exposes the UI state.

## Tests

- `node tests/sim.js 1200` all-bot games: rules checked on every action, the posse's reckoning always contains the
  truth, peek check (move his secret elsewhere; a lawman bot's move must not change), the online split (public state
  plus a separate secret, referee on his side) in a third of the games, Andy's rules (recognized limits, directions,
  errands, walking), the sealed log verified at the end; prints the balance.
- Browser (`NODE_PATH=$(npm root -g) node tests/<name>.js`): `play-test.js` (full games as Jesse and as a lawman; the
  posse's screen never holds his stop), `save-test.js` (pause holds bots, save and quit, Continue, `?resume=1`, finish;
  one-device curtain and resume), `online-test.js` (two tabs: the room never holds the secret, pause, refused move,
  leave for now, rejoin from Continue, resume, play to the end, both screens verify the seals), `pick-test.js` (real
  taps from five camera angles on desktop and phone), `pacing-test.js` (beats, own moves, Skip, tap, pause, Fast
  bots, the posse's log beat), `smoke.js` and `shots.js` (screenshots), `ux.js` (the explain-itself pass on desktop and phone, as Jesse and as the posse: the tour, the 💡 line, a ticket's beat and counter, "While you were away", checklists, intents and cards, long press, replaying and skipping the tour; it serves the folder itself on a free port). `node tests/explain.js`: the same help without a browser (staged advice for both sides, no peeking, checklists against `JJ.check` over 54 bot games, flows replayed against the state). `tests/cover.js` makes `cover.jpg`. Pictures in `tests/shots/`.
