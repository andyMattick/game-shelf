# End of Track

It is 1864 and Congress pays railroads by the mile to cross the West. You run one railroad and lay track hex by hex
over the Iowa and Kansas plains, the Platte and the Green, the Rockies, the Great Basin and the Sierra Nevada, racing
the other lines to the Pacific or to the golden spike. You are always short of something: cash, men, rails, morale or
time. For 2 or 4 players (people or bots) on one device or online by room code. It is our own design. The railroads
are invented 1860s companies; real places, rivers, passes, nations and historical people are used. There are no TV
names or characters. The full design, with every number, is in **DESIGN.md** (its *Build spec* section is the
reference).

## Design plan and voice

- **A razor's edge.** Cash is the oxygen. Every income comes late (bonds after inspection, traffic and towns at
  payday), every cost comes now (wages, supplies, interest), and every way to raise money fast costs you later: loans
  (interest, a lower share price), selling shares (you give away the golden-spike payout), selling land, grant land
  or surplus, skimming (scandal). Most games have a payday that nearly breaks someone; some lines do break, and their
  towns, mills and land are auctioned to the others in sealed bids.
- **The land matters.** The map is the real West from about the Missouri to the coast. The terrain sets what each hex
  takes (grading, bridges, trestles, cuts, tunnels), how far supplies are hauled, where the timber, coal and iron are,
  and where towns can grow. The Sierra and the Wasatch are walls, the Great Basin is cheap but dry, and winter shuts
  the high country down to half pace.
- **The nations are not obstacles to shoot.** The Lakota, Cheyenne, Arapaho, Kiowa, Pawnee, Shoshone, Ute, Goshute,
  Paiute and Washoe each have their homeland, their influence, their own goals and a mood toward each railroad. You
  deal with them by treaty, payment, trade or a reroute, or you force your way through and live with what follows.
  Nobody plays them, and they are written with respect: their own names and leaders (Red Cloud, Spotted Tail,
  Washakie, Black Kettle, Little Raven, Ouray, Numaga, Winnemucca), and what they want in their own terms.
- **Speculation and bluff.** Land is bought in secret and survey stakes are public, so rivals guess your route from
  your stakes and buy ahead of you, and you can stake a decoy valley.
- **Watchable bots, honest information.** Bots have hidden personalities, revealed at the end. They see only what
  their seat may see, and every move they make plays out on the map step by step.

## Rules (as built)

- **Who and where.** 2 players: both lines build west from the Missouri (Omaha, Kansas City), and the first to reach a
  Pacific hex (Sacramento, Stockton or the bay) wins the race. 4 players: two lines build west from Omaha and Kansas
  City, two build east from Sacramento and Stockton, and the first east and west lines to meet drive the golden spike.
  If a whole side goes bankrupt, the first surviving line to reach its abandoned track takes the route.
- **Winning.** The richest player wins: cash, land, towns, mills, grant land and every share you hold, less $10k a
  loan. The finishing lines get $30k each from the government, and their shares pay their price plus $8k; the other
  lines' shares are worth nothing. If nobody finishes by the deadline, Congress names the line or pair closest to it.
- **A turn.** Deliveries arrive (supply trains burn coal and water), you answer a **town card** (28 cards: gamblers,
  preachers, gunfights, whiskey trains, cholera, strikes, gold fever, pay-car robberies and more), then you act in any
  order: survey, order or rush supplies, sell surplus, hire and lay off gangs, set the pay level, build, found towns
  and invest in them, buy land in secret, build or buy mills and mines, deal with the nations, and raise money.
- **Building.** A hex is a job: grading, bridge work and blasting first, then laying, with the track kit (2 rails,
  2 ties, 1 spikes) plus what the terrain needs (timber for bridges and trestles, powder for cuts and tunnels, water
  in the desert). Each gang does 2 work points a round, times the morale rate. Prices rise with haul distance from your
  terminal or nearest depot.
- **Workers** (graders, layers, bridge gangs, blasters, cooks, surveyors, guards) come from one shared hiring hall.
  Pay, food, the doctor and town life keep morale up. Unhappy crews desert, and a happy line draws men from a miserable
  rival.
- **Payday.** Traffic, town income, California aid (west lines, first half) and inspected bonds come in; interest,
  wages, upkeep, treaty annuities and cavalry go out. Two missed paydays in a row is bankruptcy. A line stuck at its
  credit limit, broke, that lays no track for 6 paydays is foreclosed.
- **Raising cash.** Loans, selling shares, land, grant land and surplus stock, skimming (scandal risk), and government
  bonds per hex after inspection (the 1864 amendment pays two thirds in advance for a graded mountain hex).
- **Towns** boom while your railhead is near, then empty out unless you invest (church, doctor, water tower, fort,
  depot, newspaper). A level 4 town with 3 investments becomes a hub. Fire, disease, drought and raids knock towns
  down.
- **Land.** Bought in secret ahead of the track: x2 when track runs beside it, x3 with track on it, x6 with a town,
  half if nobody builds near it. Somebody else's? The land office only says "already sold".
- **Seasons.** Every 4th round is winter: the high country works at half pace and blizzards can snow a railhead in.
  Desert water needs double in summer.

**Length presets** (rounds are seasons from Spring 1864):

| preset | 2 players | 4 players | start cash (east / west) |
|---|---|---|---|
| short | 24 rounds | 16 rounds | $84k / $109k, with 5 graders and 5 layers |
| standard | 36 rounds | 24 rounds | $72k / $94k |
| long | 44 rounds | 30 rounds | $72k / $94k |

In a 2-player game the Omaha line starts with $10k more (its road to the coast is longer) and bonds are $1k a hex
richer.

## Balance

All-bot games with `node tests/sim.js` (every action checked, invariants after every action): **1,800 games, 0 rule
errors.** Bots play all seats with random hidden personalities. "Near-bankruptcy" is a missed payday survived, or a
payday that leaves under 15% of the dues in cash with no more than one loan of credit left. "Close race" means the
nearest losing line was within 6 hexes of its goal (the Pacific, or the line it had to meet) when the race ended.

| | 4 players, standard (500) | 4 players, short (200) | 4 players, long (200) | 2 players, standard (500) | 2 players, short (200) | 2 players, long (200) |
|---|---|---|---|---|---|---|
| rounds played (deadline) | 18.1 (24) | 15.5 (16) | 18.3 (30) | 25.9 (36) | 23.2 (24) | 25.9 (44) |
| how it ended | spike 89%, derelict road 5%, deadline 5% | spike 50%, deadline 50% | spike 91%, derelict road 7%, deadline 3% | Pacific 64%, bankruptcy 32%, deadline 4% | deadline 58%, Pacific 26%, bankruptcy 17% | Pacific 63%, bankruptcy 36%, deadline 1% |
| games with a bankruptcy | 33% | 7% | 28% | 33% | 17% | 37% |
| games with a near-bankruptcy | 77% | 68% | 76% | 54% | 46% | 53% |
| missed payrolls a game | 0.50 | 0.17 | 0.43 | 0.30 | 0.14 | 0.35 |
| lead changes a game | 5.3 | 5.3 | 5.3 | 4.0 | 4.0 | 4.0 |
| close race | 43% | 40% | 48% | 18% | 10% | 22% |
| close finish (top two within 15%) | 14% | 12% | 12% | 4% | 5% | 3% |
| hexes built a line | 36.9 | 36.5 | 37.1 | 65.2 | 63.2 | 64.5 |
| raids a game | 6.2 | 5.6 | 6.4 | 7.8 | 8.0 | 8.0 |
| richest player on a winning line | 85% | 83% | 86% | 80% | 84% | 81% |

- **The four lines are even** (4 players, standard, races won): Omaha 279, Kansas City 220, Sacramento 263, Stockton
  193 of 500 (two winners a game). 2 players: Omaha 226, Kansas City 272.
- **Personalities** (how often each was the richest when it played, 4 players, standard): Banker 38%, Town Builder
  31%, Diplomat 27%, Engineer 23%, Plunger 17%, Hardcase 13% (an even share is 25%).
- **What set these numbers:** wages (graders and layers $1k, specialists $2k), bonds $17k to $39k a hex, haul +$1k a
  load per 16 hexes from a depot, interest $1k per 2 loans, credit 2 + 1 per 5 hexes, receivership after 6 stuck
  paydays, California aid $4k a payday for the first half (the west lines otherwise stalled in the Sierra), Omaha's
  traffic 3, and in 2-player games $1k more bond a hex and $10k more start cash for Omaha (Kansas City otherwise won
  64% of 2-player races).
- **Presets:** the race ends most games well before the deadline, so *long* plays much like *standard* (it mostly
  removes deadline endings), and *short* is a sprint that Congress's deadline often ends.
- **Close finishes** in wealth are rarer than close races: the losing lines' shares are worth nothing, so the
  winners usually pull clear at the very end. In 2-player games only one line wins, and the top two are within 15% in
  about 1 game in 20.
- A 4-player game takes about 950 actions and 2.5 s to simulate; a 2-player game about 780 actions and 1.1 s.


## Hidden information

- The engine (`engine.js`) holds the whole state; `ET.view(state, seat)` hides what that seat may not see: the other
  players' land holdings and secret deposit finds, the deck order, the dice (`rng`, `seed`), other bots' personalities,
  other players' scandal level, and unopened auction bids (and private telegraph lines and effects).
- **Bots only ever get `ET.view`** (`Bots.botAction` makes the view itself). They guess rivals' routes from public
  survey stakes and track. A bot's "dice" are a hash of what it can see, so the same view gives the same move on every
  screen. `tests/nopeek.js` checks this: at thousands of bot decisions in 24 all-bot games it scrambles everything the bot may
  not see (other players' land, their finds, the deck order, the dice, others' personalities and skimming, sealed
  bids) and the bot's move must not change.
- Online, the room document holds the whole state, as in the other shelf games; every screen draws only its own
  seat's view, and the renderer and the info cards read only that view.

## Bots

Six hidden personalities, revealed on the end sheet ("Who you fought"): **the Plunger** (land, skimming, decoy
surveys), **the Engineer** (the straightest, fastest line), **the Banker** (careful money, buys the likely winners'
shares), **the Town Builder** (towns and hubs), **the Diplomat** (treaties, trade, the doctor) and **the Hardcase**
(forces through nations' land, cavalry, guards). They plan a route on the public map (terrain cost, nations, cities),
order whole hex kits ahead, size their crews to what they can pay, call the inspector, borrow only what they can
service, sell surplus and land before they miss a payday, and bid in auctions.

## Files

- `map.js` (generated by `tools/genmap.js`; `tools/mappng.js` draws a flat check picture): 78 x 33 = 2,574 hexes from
  lon 123.2 W to 94.4 W and lat 36.5 N to 44.5 N. An elevation model from anchor heights, about 60 ranges as ridgelines,
  about 45 rivers carved in, lakes and sinks, 26 named passes, 24 cities, 43 resource sites, ten nations' homelands
  with sacred places, about 170 historical town names, and a fine height grid (315 x 116) for the relief.
- `engine.js`: every rule. Pure JS, runs in node, plain JSON state, seeded mulberry32 RNG kept in the state, so a game
  replays from its seed and actions. `ET.newGame`, `legal`, `check`, `apply`, `actor`, `view`.
- `bots.js`: the six personalities. They use only `ET.view`.
- `render3d.js`: the map in real 3D (hand-written WebGL 1, no libraries). Chunked terrain meshes with three levels of
  detail and frustum culling. The land is painted for reading at a glance: tallgrass green by the Missouri, shortgrass
  gold on the high plains, rippled sand hills, rose badlands and red canyon country, the sage-grey Great Basin, white
  alkali and salt flats, dark forested ranges with bare rock above the timberline, and green river bottoms with the
  channel drawn in, all under a hillshade from the same sun as the 3D light (kept in the texture's alpha, so it is
  strong on the whole map and light up close, where the real relief and fine ground detail take over). Snow on the
  peaks comes down with the seasons; in winter frost and drifts cover the high plains and the Basin and snow falls over
  the close views. Lakes sit in carved beds with ragged shores, beaches and salt crust. Trees are instanced by species:
  ponderosa pine and fir in the mountains, aspen groves, cottonwoods along the rivers, juniper dotting the Basin and the
  canyons. Track has ballast, ties and rails up close and is a coloured line far away; timber trestles on X-braced bents,
  an iron truss on stone abutments where a line crosses a river, rock walls where it cuts through hills and mountains,
  stone tunnel portals. Each railhead has its work train with a boarding car and its line's own camp (CB&P's rows of
  wall tents, KV&W's "Hell on Wheels" street, S&S's A-frame tents round a cookhouse, S&E's log huts and corral), and
  ahead of the rails the graded bed, the gangs with picks and the freight wagons; a cavalry post when the line pays
  for one; drifts round a snowbound railhead. Towns grow along a main street beside the track (tent camp, false-fronts,
  brick blocks, a hub's roundhouse and turntable), each investment is its own building, and dead towns are charred
  ruins. The nations' homelands are a soft wash with a dashed border, their names lettered on the land with a mood
  chip. A 2D layer carries the labels (they avoid each other and the buttons, use leader lines when moved, drop
  secondary text and minor towns to dots on the whole map, and every tappable label is at least 44 px), the far-view
  track lines, the snow and the blizzard whiteout, and the compass. Every move plays as beats (the pick, then the work,
  with the camera close enough to see the ties go down); paperwork is one ledger beat; the last spike (or the Pacific)
  brings the camera down low to circle a crowd, flags and fireworks.
- `ui.js`, `index.html`: the title (a sunset train), setup, online rooms, the HUD and the seven dock tabs (Build,
  Supplies, Crews, Money, Towns, Nations, Shares), hover or tap info cards on everything (hex, town, city, nation,
  railhead, rival), the town card sheet, the auction sheet, payday toasts, the menu (Fast bots), pause/save/continue,
  the end sheet with the wealth table, the secret land revealed and "Who you fought", `arcade:result`, How to play.
- `sound.js`: synthesised sound (rails clanging, digging, blasts, stakes, coins, wind, raids, the spike). `save.js`, `net.js`, `lobby.js`: the shelf
  kit. `config.js`: prefix `et`.
- For browser tests: `window.ET_TEST_SPEED` scales every beat; `window.__et` exposes the UI state.

## Controls

Drag to turn the map, pinch or scroll to zoom, two fingers or right-drag to pan. The camera buttons sit in a row along
the bottom of the map: ⟲ ⟳ turn, ◢ tilts, + and − zoom,
🚂 goes to your railhead, 🗺️ shows the whole map, 🏕️ shows or hides the nations' lands. Hover (mouse) or tap (touch)
anything for its card; a long press shows the card without acting; tap elsewhere to close it. Tap a lit hex on your
route to survey or build it. **Skip ▸▸** runs out the other players' beats, ⏸ pauses (and saves), ☰ has Fast bots,
How to play and the telegraph log.

## Tests

- `node tests/rules.js`: 184 rules checks (map, setup, costs, building, supplies, crews, land, towns, nations,
  finance, payday, bankruptcy and the auction, the spike, the Pacific, the derelict road, receivership, the deadline,
  the deck, determinism, hidden information, `legal()` against `check()`).
- `node tests/sim.js [games] [2|4|both] [short|standard|long]`: all-bot games; every action must pass `check()`,
  invariants are checked after every action (no negative cash, stock or crews, 10 shares a line, morale in range), and
  every game must end. Prints the balance numbers above.
- `node tests/nopeek.js`: bots never use hidden information (see above).
- Browser tests (`NODE_PATH=$(npm root -g) node tests/<name>.js`, the page served at
  `http://localhost:8800/end-of-track/`): `smoke.js desktop|phone` (start, survey, build, order, hire, inspect,
  every dock tab, the bots' turn, payday, the town card, the log, How to play, play to the end, one result, no page
  errors), `pacing-test.js` (pick beats of at least 0.8 s, then the work; ledger beats; your own moves without beats;
  pause holds the beats; Skip; Fast bots), `save.js` (pause, save and quit, Continue, the exact state, `?resume=1`,
  the save cleared at the end), `online.js` (two tabs in a room: seats, a bot seat, moves on both screens, a refused
  move, pause and resume, leave and rejoin, play to the end), `hover.js` (cards on hover and tap from three camera
  angles, long press, tap off), `sizes.js` (seven screen sizes), `review.js` (the graphics review's pictures and
  board-area numbers at six sizes), `shots.js` (the screenshots below),
  `make-cover.js` (`cover.jpg`).

Results on Dec 1, 2026 (software WebGL, Chrome): rules 184/184; sims 1,800 games, 0 errors; no-peek 12,083/12,083
checks over 24 games; smoke desktop and phone all passed, no page errors; pacing desktop and phone all passed (pick
beats 1.0 to 3.1 s of wall time, Skip runs the rest of the bots' turns out in 10 to 17 s); save all passed;
online (two tabs) all passed; hover all passed; sizes below. After the graphics review (same day): rules 184/184;
sims 120 short games, 0 errors; no-peek 12,363/12,363 over 24 games; smoke desktop and phone, pacing (pick beats 1.0 to
2.2 s), save, online, hover all passed, no page errors. The pacing check "with Fast bots the pick beats are short"
depends on the game giving the bots a track pick within three turns; it came up empty in 2 of 4 phone runs (a game
where the bots were all mid-job, or the game ended) and passed on rerun. The flat map (`?flat=1`, no WebGL) works.

## Screen sizes

`tests/sizes.js`: the same mid-game moment at seven sizes (pictures in `tests/shots/size-now-*.jpg`). "Whole map" is
the share of the window the map covers in the home view, with nothing of it cut off (the map is about 2.75 times wider
than it is tall). On wide screens it fills the width of the stage, with the camera buttons in a row in the free band
below it; on portrait screens it turns to run up the screen and is seen from a little lower, from the Missouri looking
west toward the Pacific. Before the graphics review (Dec 1, 2026) the numbers were 25.7, 33.9, 28.6, 18.4, 24.9, 17.5
and 17.3, and the desktop views cut off the Pacific edge.

| size | stage % of window | whole map % of window | End turn on screen | camera rail fits | terrain chunks drawn at the railhead |
|---|---|---|---|---|---|
| desktop 1280 x 800 | 68 | 27.9 | yes | yes | 19 of 70 |
| desktop 1920 x 1080 | 74 | 35.2 | yes | yes | 20 of 70 |
| laptop 1366 x 768 | 68 | 30.8 | yes | yes | 19 of 70 |
| tablet 1024 x 768 | 64 | 20.8 | yes | yes | 20 of 70 |
| tablet 768 x 1024 | 49 | 24.2 | yes | yes | 18 of 70 |
| phone 390 x 844 | 52 | 17.8 | yes | yes | 11 of 70 |
| phone 844 x 390 | 52 | 24.9 | yes | yes | 19 of 70 |

## Screenshots

`tests/shots/` (desktop 1280 x 800 and phone 390 x 844):

| moment | desktop | phone |
|---|---|---|
| the whole map | `shot-desktop-01-whole-map.jpg` | `shot-phone-01-whole-map.jpg` |
| a river crossing, the bridge going in | `shot-desktop-02-bridge.jpg` | `shot-phone-02-bridge.jpg` |
| the Sierra and a tunnel | `shot-desktop-03-sierra-tunnel.jpg` | `shot-phone-03-sierra-tunnel.jpg` |
| a town with its buildings | `shot-desktop-04-town.jpg` | `shot-phone-04-town.jpg` |
| a payday crisis | `shot-desktop-05-payday-crisis.jpg` | `shot-phone-05-payday-crisis.jpg` |
| a nation's land and a negotiation | `shot-desktop-06-nation-negotiation.jpg` | `shot-phone-06-nation-negotiation.jpg` |
| the shares screen | `shot-desktop-07-shares.jpg` | `shot-phone-07-shares.jpg` |
| the town card deck | `shot-desktop-08-town-card.jpg` | `shot-phone-08-town-card.jpg` |
| the supplies screen | `shot-desktop-09-supplies.jpg` | `shot-phone-09-supplies.jpg` |
| the two lines connecting | `shot-desktop-10-golden-spike.jpg` | `shot-phone-10-golden-spike.jpg` |
| game over with "Who you fought" | `shot-desktop-11-game-over.jpg` | `shot-phone-11-game-over.jpg` |
| info cards | `hover-desk-hex.jpg`, `hover-desk-rival.jpg`, `hover-desk-town.jpg` | `hover-phone-tap.jpg` |

The graphics review (`tests/review.js before|after`) pictures each size's whole map (`-home`) and railhead view
(`-railhead`), and at desktop 1280 and phone 390 the Sierra, the Rockies, the Great Basin, the plains, a far view, two
railhead camps and a town: `tests/shots/review-before-*.jpg` and `review-after-*.jpg`. Winter, a blizzard, a raid and
a cavalry post: `after-desk-*.jpg` and `after-phone-*.jpg` (`tests/scenes.js`).

`cover.jpg` (480 x 640) is a real render made by `tests/make-cover.js`: a railhead coming down Echo Canyon toward the
Great Salt Lake.
