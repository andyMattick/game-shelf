# Legions of Rome

A remake of the 1984 Gamemaster game of Roman civil war, for 2 to 6 players: online, on one device, or against bots.
Each player is a Caesar with six generals and a fortified home. March legions, build cities, roads and walls, launch
galleys, sign (and break) treaties, and capture every rival Caesar.

## Files
- `map.js`: the coastlines, 47 provinces and 17 seas, grown from their centres over a grid; adjacency and straits.
- `engine.js`: the rules and the bots (pure JS, runs in node). `tests/sim.js` plays all-bot games.
- `render3d.js`: the board in real 3D (WebGL 1, no libraries) and all animation; drag to turn and tilt it.
- `arena3d.js`: the battle arena: land battles fought out on a 3D battlefield (drawn on the same canvas with
  render3d.js's model kit).
  `render.js` + `art.js`: the painted 2.5D board, kept as the fallback when a device has no WebGL (`art.js` also
  paints the HUD icons).
- `save.js` (shared kit): pause, save and come back. Games against bots and on one device save after every move;
  online rooms go on the Continue list, and a pause stops everyone in the room until someone resumes.
- `ui.js`, `index.html`: setup, online rooms (`net.js`, `lobby.js`), the move / battle / buy tablet, diplomacy.

## Rules (the 1984 classic)
- **Setup:** homes by player count from the 1984 rulebook (2: Egyptus, Hispania; 6: all six). Each Caesar starts
  with 6 generals, 4 infantry and a fortified city at home. Turn order runs clockwise round the sea.
- **Turn:** march, battles, conquest, tribute, buy. Units only move with a leader. Infantry and catapults go 1
  province, cavalry-only legions and lone leaders 2, any distance along your own roads, and up to two seas with a
  galley. Galleys are needed for Baetica–Tingitana, Sardinia–Corsica and Thracia–Asia/Bithynia.
- **Muster:** each leader keeps his own army (up to 7) between turns. Tap a camp or its 🪧 signpost to open the muster
  screen, move troops between the unattached pool and each leader with + and −, then March. Drag a camp to march it.
- **Legions:** each leader leads one legion of up to 7 units. Troops may be left behind without a leader: they
  can't march and fight at -1 (an own walled city counts as a leader). **Regiment bonus:** infantry, cavalry and catapults
  fighting together are +1.
- **Battle:** each round the attacker, then the defender, rolls one die at the best enemy target: 4+ infantry,
  5+ cavalry, 6+ catapult, 3+ galley. Each catapult, and a defender's walls, is +1 (the sides cancel). The attacker may
  retreat after a round. A wiped-out side's leaders are captured; a captured Caesar's whole empire goes to the captor.
- **Tribute:** province values plus 5 a city, collected only while you hold your home. Inflation doubles prices once
  anyone's tribute passes 100, triples them past 200. Prices: infantry 10, cavalry 25, catapult 40, galley 25,
  city 30, walls 25, roads free.

## Updates (optional, chosen on the title screen)
- **How the war ends**: *Last Caesar* (the classic fight to the end, with a 60-round safety net scored on points), or a
  **war of 3, 5 or 8 years** (5 by default; 4 rounds a year) won on victory points. This replaces the old 20-round
  "short war" switch: an old saved choice or saved game with it becomes a 5-year war.
- **Weather** (on): each round is a season. Storms close seas to sailing; snow, mud and sandstorms end a march on
  entering and limit a march that starts in them to 1 province; attackers in snow roll at -1.
- **Arena battles** (on): land battles move to a battlefield (below). Each player can switch back to the map battle
  view in the menu (☰ > Battle view), remembered on the device.
- **Big battles** (every unit rolls), **rich start** (100 talents and a bigger army), **no inflation**.

## A war of N years: victory points
Andy (Nov 29): "an X-years and the game ends option with victory points, cities, walls, generals, territories, etc."
When the last round of the last year ends, the most points wins; capturing every rival Caesar still wins at once.
Points are public and counted live: a 🏆 chip in the top bar (your points and place; tap it for the scoreboard
sheet), a standings list above the chronicle on wide screens, and at the end a table per category with who won and
on what. They're explained in How to play and the ❓ Key.

| Category | Points |
|---|---|
| Provinces | 2 for every 5 talents of tribute a province pays (2 or 4 each) |
| Cities | 2 each |
| Walls | 2 for each walled city |
| Roads | 1 each (both ends still yours) |
| Generals alive | 2 each |
| Home held | 10 |
| Rival Caesars captured | 16 each |
| Triumphs (battles won, attacking or defending) | 4 each |
| Galleys | 2 each |
| Treasury | 1 per 25 talents |
| Oathbreaker at the end | -6 |

Ties go to more land (by tribute), then the treasury, then generals, then the Caesar later in the turn order. The
engine's `LR.points(st, pid)` and `LR.standings(st)` compute them; `st.final` keeps the end table.
**Bots in the last year** play for points by personality (`LATE` in engine.js: how much slimmer the odds they'll attack
at, and how keen they are to buy points): targets are scored by the points they carry, and they buy cities, walls and
galleys instead of troops; on their very last turn they buy only points. They only use what every player can see.
Tuned with `tests/sim.js` (triumphs were added because without them the Builder ran away with it).

## The battle arena
Andy (Nov 29): "give the option to move the battles to the arena. it should feel big and personal. just rolling and
people disappearing is missing the point."
When a land battle starts, the map shows "Battle!" over the province, then the view moves to a battlefield that looks
like it: grass (autumn-brown, frosted in winter), snow when it's snowing, desert sand and palms, mud in the rain, hills
in the high provinces, and the town with its walls and flags when the province has a city. The sky follows the season
and weather. The two armies stand in ranks: each unit is a block (six legionaries with shields in the Caesar's colour,
three horsemen, a catapult and its crew) with its own signum standard; leaders on horseback with their standards
behind the lines. Plates name each side ("Marcus' legion · attacks", what it has, who leads it) with plaques for
catapults +N, regiment +1, walls +1, snow −1, leaderless, oathbreaker and the net bonus to every roll.
Each round reads as a moment, about a second a beat: the roller's die lands big in the caption with what it needs and
what it's aimed at (the target glows red, the striker gold); then the strike (a cavalry charge, a volley of pila or a
catapult stone); then a hit breaks the unit (men fall, its signum drops, the rest run, the ranks close up and reserves
march forward, the camera leans in) or a miss bounces off ("Miss: the shields hold"). The win (standards raised, the
army cheers), a retreat (the legion turns and leaves the field), a captured general and a captured Caesar (gold rays)
each get their own beat; then it fades back to the map. Sounds: hooves, volley, catapult thump, clash, falling men,
cheering (sound.js).
Your orders (Fight a round, Fight to the end, Retreat, and where to fall back) are big buttons under the arena. Drag
to turn it, 🎯 on the rail resets the view; the camera fits both armies inside the space left by the caption, the plates
and the rail. Tap to finish a beat, Skip for the rest; with Fast bots on, battles between two other Caesars stay on the
map. Everything is replayed from the game's fx queue, so every screen in a room sees the same battle. Sea battles keep
the map view. The 2D board (no WebGL) keeps the map battle view. One merged mesh per unit block (a battle is a few
dozen draw calls); only a broken unit's men are drawn one by one.

## Treaties
Offer a rival peace for 1 or 2 years. Partners may not march into each other's land or armies or sail into each
other's galleys. Breaking a treaty is allowed but harsh: the breaker's whole treasury goes to the victim, and for two
years the breaker is an oathbreaker (tribute halved, every enemy fights them at +1, no treaties).

## Bot personalities (secret)
Every bot gets one at random, with a neutral Roman name; the results screen reveals who was who.
Severus the Conqueror (attacks at slim odds), Hadrian the Builder (cities, roads, walls, signs peace), Agrippa the
Navigator (galleys, islands, landings), Cato the Just (keeps every oath, hunts oathbreakers), Brutus the Serpent
(signs treaties to break them), Fabius the Wall (walls, catapults, big home guard), Sulla the Vulture (preys on the
weakest, hunts lone generals) and Vercingetorix the Horselord (cavalry raids). Each personality sets the attack odds it
wants, its garrison, its unit mix, its taste for building and sailing, and how it treats treaties. Bots never touch
the game's dice when deciding.

## Design plan
**Subject:** a general's campaign table at dusk. **Audience:** a family and friends, on phones and laptops.
**Primary job:** make the empire feel like a real place you are fighting over, and make the next order obvious.

| Name | Hex | Role |
|---|---|---|
| Porphyry | `#2A1A12` | Dark plates, the orders tablet |
| Marble | `#F3EAD8` | The status strip, text on dark |
| Bronze gold | `#D8B04A` | Edges, the primary action, numbers |
| Imperial purple | `#6B2A8A` | Caesar's cloak, the first Caesar's colour |
| Legion red | `#B8262E` | Attacks, war, home provinces |
| Aegean | `#1C5676` | The sea |

- **Type:** Cinzel (carved inscriptions: names, headings, numbers), Cinzel Decorative for the title,
  Alegreya Sans for orders.
- **3D (render3d.js):** a carved relief of the empire on a porphyry and bronze campaign table at dusk. The Alps,
  Pyrenees, Atlas, Taurus and Carpathians rise from the land, with snow on the peaks (lower in winter); rivers cut their
  valleys; farmland is cut into fields round the old provinces; forests in the north, olive groves and cypresses round
  the Mediterranean; the sea has depth, glints and surf. Barbarian lands beyond the frontier are grey. Provinces are
  tinted and edged in their Caesar's colour; weather tints the ground (snow, mud, sand) and storm clouds rain on closed
  seas. Cities are little Roman towns (a temple, red roofs, walls and towers when walled) under their owner's flag.
  Legions are painted miniatures on a base in their Caesar's colour: a waving standard, Caesar on a white horse with a
  golden laurel, generals on bays, legionaries with big shields, cavalry with lances, a catapult; galleys row with
  their sails up. A plate over each camp gives its counts (icons close up, a total far out). Planar shadows, warm key
  light, cool sky fill, fog and a vignette.
- **Camera:** drag to orbit (turn and tilt), pinch or wheel to zoom, two fingers or right-drag (or shift-drag) to pan;
  the ⟲ ⟳ ◪ + − ⌂ buttons on the board do the same. Drag one of your own camps to march it. Taps ray-pick the
  ground, so they land on the right province from any angle.
- **Nothing teleports:** legions march (and sail), galleys row, battles clash round by round, banners drop on
  conquered land, cities rise, roads pave themselves, coins fly with tribute. Moves from other screens replay the same.
- **Plain words:** "Done marching", "Fight to the end", "Betray them".

## Tests
- `node tests/sim.js 250 '{}' 0` (and offsets 250, 500, 750): 1,000 all-bot games, no rule errors. Options can be
  passed as JSON, for example `'{"bigBattles":true,"years":5}'`. A war of N years also checks that it ends on time,
  the points add up and match the end table, the winner tops it, and prints wins by personality.
- `tests/arena-shots.js`: the arena on desktop and phone (opens, big buttons, the rail covers no unit, 🎯, ⏸️ holds it,
  each beat 0.8-1.3 s, die/strike/hit/win), then the points chip, scoreboard and final table; shots in
  `tests/shots/arena-*.jpg`. `tests/arena-online.js`: two tabs in a room see the same arena beats.
- Browser: full turns vs bots at desktop and iPhone sizes; a two-tab online game with a bot (both tabs in sync).
- Pause and save: vs bots (no bot moves while paused, identical state after Save and quit, reload and Continue),
  one device, and a two-tab online pause (the other tab is stopped, leaves for now, rejoins from Continue, resumes).
- 3D: ray-picking hits the right province from five camera angles; a click and a camp drag from a turned, low view
  march a legion; the 2D board takes over when WebGL is missing. Screenshots in `tests/shots/` (before/after).
  Scripts (Playwright, against the static server on :8800): `tests/browser-save.js`, `browser-pick.js`,
  `browser-fallback.js`, `browser-context-lost.js`, `browser-leave.js`, and `tests/shots.js` for the screenshots.
