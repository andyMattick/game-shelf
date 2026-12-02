# Last Stand: 1999

A remake of the 1986 area-map game of an America invaded on three fronts, for 2 to 4 players: online, on one device,
or against bots. One side defends the United States with its army, laser towers and partisans; the other leads three
invading powers that land from the Pacific, cross the Mexican border and come ashore from the Atlantic. The invaders
need 18 of the 30 cities; America needs to hold out for ten rounds.

All names, card wording, art and rules text are original. The invading powers are the **Pacific Dominion** (west),
the **Sierra Madre Union** (south) and the **Atlantic Concord** (east).

## Files
- `map.js`: the continental US (coasts, the Great Lakes, the borders), 64 territories (30 cities, 13 mountain
  territories, 21 open ones) and 18 invasion zones (6 Pacific, 6 across the Mexican border, 6 Atlantic), grown from
  seeds over a lon/lat grid. Adjacency comes from shared edges.
- `engine.js`: the rules, the fog of war and the bots (pure JS, runs in node). `tests/sim.js` plays all-bot wars.
- `render3d.js`: the board in real 3D (WebGL 1, no libraries) and all animation, replayed from the engine's event list
  (`fxq`). See "Visual style" below.
- `art.js`: the painted 2D sprites still used by the title screen and the small unit pictures in the HUD.
- `ui.js`, `index.html`: title and setup, online rooms (`net.js`, `lobby.js`), the orders dock, the curtain, results.
- `help.js`: the game explains itself (see below): pure functions over one seat's view, shared by the UI and
  `tests/explain.js`.
- `sound.js`: synthesized sounds (`LSSound`, stored under `ls:sound`). `config.js`: online settings, prefix `ls`.
- `tests/cover.html` draws `cover.jpg` (a laser tower firing, taken mid-beam); `tests/shots/` holds the before and
  after screenshots of the 3D rebuild.
- For browser tests, `window.LS_TEST_SPEED = 0.08` speeds every animation up; `window.__ls` exposes the UI state.
- **Watching the others** (Andy's rule, Nov 29, 2026): every bot or other player's action replays from `fxq` as
  "what it picked" (the stack lights up, or the attackers ring the target), "where it's going" (a dashed route and a
  pin), then the move or the battle's dice, about 0.8-1 s a beat, with a caption under the map and the camera bringing
  it into view. Your own moves skip the extra beats. A tap on the map skips a step, **Skip** the rest of the turn,
  **Fast bots** (menu, `ls:fast`) drops the beats; ⏸️ freezes the sequence. `tests/pacing-test.js` checks all of it
  (desktop, phone, two tabs online) and takes the `tests/shots/pacing-*` pictures.

## The game explains itself
Stage 6 of the shelf pipeline (Dec 2, 2026). The audit found a long first watch: three invaders move before
America's first turn, and laser towers, partisan cards and supply are new to most players. `help.js` holds pure
functions over one seat's view (`LSHelp.view(st, seat)` is the engine's own `fog`, the same no-peek rule as the bots),
and the UI shows them:
- **Guided first-war tour** (`LSHelp.TOUR`, 8 coach cards a side on the real board, remembered under `ls:tour`). It
  starts by itself in your first war, so the defender learns the goal and the turn order while the invaders move.
  Defender: hold out (the cities counter), they move first (the power chips), while you were away (and the cards),
  laser towers (**Try it now**: the step moves on once you build one), partisan cards, move and fight, advance and
  supply, the 💡 line. Invader: take 18 cities, three fronts, land your wave (**Try it now**: land a unit), first
  movement, battles, advance, supply lines, the 💡 line. Back, Next, Skip tour and Done; replay it from ☰ or How to
  play. The card never covers the thing it points at (it drops to the bottom of the map if they meet).
- **💡 advice line** in the dock (`LSHelp.advice`): the most useful next move and why, with numbers ("Build a laser
  tower in Atlanta (12 of 12 left): 1 territory from the invaders, 2 guards", "Attack Washington with 10 units against
  4: about 78% to clear it", "⚠ 6 units in Sierra Nevada are cut off from your zones: they surrender at the end of your
  turn"). It asks the engine's own bot on your view, then says why. Tap it to fly there, open the card and set up the
  order (you still confirm). ✕ or the ☰ menu turns it off (`ls:coach`). While another side's moves are still playing
  on the map it says only that, so it never gives a result away early.
- **Cards and intents:** hover, tap or long-press (look without acting) any territory: who holds it, its units, a
  status line ("🏙 5 units · ⚠ 14 invader units next door", "cut off from its zones: surrenders at the end of its
  turn"), what it can do, and what the other side will likely do there next turn ("Next Pacific turn: likely attacks
  Las Vegas from Salt Lake City and Mojave (8 against 5, about 15% to clear it)"), with dashed arrows on the map.
  Intents come from the engine's battle bot run on what your seat can see (the rivals' personalities are hidden, so the
  default one stands in).
- **Checklists:** a tap that tries an order the rules won't take says why ("Can't attack Maine Woods: no fresh units
  of yours next to it"), and the card lists every requirement with ✓ and ✗ and the numbers. Attack! with no attackers
  picked explains itself. `LSHelp.checklist` agrees with `LS.check` on every order (tested over 60 wars).
- **Resource flows:** every gain and loss is a beat where it happens: the flag goes up and a toast says "🗽 Denver is
  free! +1 card next turn (invaders hold 8 of 18)" or "🏙 Seattle falls to the Pacific: invaders hold 9 of 18", the
  cities counter ticks with a pulse; "📻 +3 cards: 2 a turn + 1 for 1 city retaken (hand 5)" ticks the 📻 counter;
  towers rise ("1 of 12 built"), reinforcements land ("+20 Pacific units ... (40 still in reserve)"), cut-off units
  surrender, laser shots hit or miss. The counters follow the map on screen, so they change when the beat plays.
- **While you were away:** when your turn starts, a box sums up the others' turns: cities lost or retaken, towers lost,
  surrenders, battle losses, landings, laser fire, cards played.
- **Real choices:** the battle step lists every target side by side (chance to clear, the odds, hits on 5+ or 6+);
  the tower step lists the best sites with distance to the front, guards and invaders next door.
- Tests: `node tests/explain.js` (no browser) and `NODE_PATH=$(npm root -g) node tests/ux.js [desktop|phone|both]`
  (screenshots `tests/shots/ux-*.jpg`). For browser tests, `window.LS_TOAST_MS` / `window.LS_CARD_MS` hold toasts and
  tapped cards longer for slow screenshots.

## Players and seats
Seat 1 commands the United States. The rest share the invaders: with 2 players one person runs all three invaders,
with 3 players one runs the Pacific and Atlantic powers and the other the Sierra Madre Union, and with 4 each invader
has its own commander. The invaders win or lose together.
- **Vs bots:** pick "Defend America" or "Lead the invasion", and 1 to 3 invading commanders.
- **One device:** any mix of people and bots. When the US is a person, has a secret hand and shares the device with
  another person, a curtain goes up between turns.
- **Online:** the shared room kit. The first seat defends; the host's "Swap sides" rotates the seats. The host's
  device runs the bots (another player's takes over if the host goes quiet). The whole game, the US hand and the bots'
  personalities included, lives in the shared room document: the game never shows them, but a determined player with
  developer tools could read them (the usual trade-off for a serverless game).

## Rules (the 1986 classic)
- **Setup:** the US has 60 units (24 infantry, 12 hovertanks, 9 mobile units, 9 helicopters, 6 bombers), two in each
  city, dealt at random (never two bombers together). Each invader has 60 units in reserve.
- **Round:** West, South, East, then the US. Each power finishes its whole turn before the next.
- **Invader turn:** (1) land reinforcements in your zones, at most 5 a zone: 20 units in round 1 (8 infantry, 4
  hovertanks, 3 mobile units, 3 helicopters, 2 bombers), then 8 a turn until the reserve is empty; (2) first movement;
  (3) battles; (4) advance (second movement); (5) supply check.
- **US turn:** (1) build one laser tower in a US city and play partisan cards; (2) first movement; (3) fire lasers;
  (4) battles; (5) advance.
- **Units:** infantry and partisans (foot, d6, move 0 then 1), mobile units (mechanized, d6, 1 and 1, each carries one
  foot unit in the first movement), hovertanks (mechanized, d8, 1 and 1), helicopters (air, d8, 2 and 2), bombers (air,
  d10, 4 and 4). Partisans roll a d8 when they are the only units on their side of a battle.
- **Stacking:** 5 units in a territory or zone at the end of every move.
- **Movement:** first movement only through your own land. In the advance, any group except bombers alone may end
  its move in an empty enemy territory, which takes it (and smashes any laser tower there).
- **Battles:** attack an enemy territory with fresh units in your neighbouring territories and zones (they stay put;
  they move in during the advance). Each territory is attacked at most once a turn and each unit attacks once a turn.
  The defender fires first, then the surviving attackers. 5 or more hits; attacking a city or mountain territory
  without combined arms (foot, mechanized and air units together) needs 6. A defender's 1 makes one attacker disengage
  (it stops firing and can't advance); an attacker's 1 makes one defender fall back to a neighbouring friendly
  territory with room, or be destroyed if there is none.
- **Lasers:** one new tower a US turn (12 in all), never two in a city. Each fires once a turn at any invader unit on
  the map, one tower per target territory: 5+ on a d10 destroys it. A tower falls with its city.
- **Cards:** 32 original partisan cards. The US draws 2 a turn plus one for each city it retook the turn before. A card
  places its units in a named city, next to a city, in a sector (Pacific, Rockies, Plains, South, East), in any
  mountains, or anywhere: in US territory with room, or in an empty enemy territory that isn't a city (the two airlift
  cards may also drop into an empty occupied city), which is retaken. Partisans come from a pool of 24; regular units
  only come back from the ones America has lost. A card asking for a unit that isn't available gives a partisan instead.
- **Supply:** at the end of an invader's turn its units that can't trace a chain of its own territories to one of its
  zones surrender.
- **Victory:** the invaders win if they hold 18 cities at the end of a US turn. America wins at the end of round 10, or
  at once if every invader unit is gone.

### What I had to decide (guesses and simplifications)
- **The ten-round limit.** The 1986 rulebook I could read gives no turn limit (the invaders simply run out of
  reinforcements after round 6); the brief asked for the classic 10 turns, so it is on by default ("Ten-round war").
  Off, the war runs until one side wins, with a 25-round safety net that counts as an American win.
- **Invaders are allies.** In the classic the three invaders may fight each other. Here they never attack each other
  and can't enter each other's land, because they win or lose together; it keeps the bots and the shared win simple.
- **Casualties are picked by the rules, not the firer:** foot fire kills foot first, mechanized fire mechanized first,
  air fire aircraft first, always the cheapest unit of that class. The unit that disengages or falls back is the
  side's strongest one. Lasers hit the strongest unit in the target territory.
- **Battles are one exchange of fire per attack**, as in the classic; there are no further rounds in the same turn.
- **Helicopter landings** in the first movement are left out; helicopters take empty land in the advance instead.
  Bombers can't hover over an enemy territory: they attack from next door like everyone else.
- **US setup** is dealt automatically (the classic lets the US arrange its 60 units two per city).
- **Resource territories and individual invader scoring** are left out. The results screen shows each power's cities.
- **The cards** are my own: their mix (mostly partisans, some returning regulars, two airlifts) follows the spirit of
  the classic deck, not its contents.
- **Laser range** "anywhere on the board" excludes the invasion zones out at sea and across the border.

## Updates (optional, chosen on the title screen)
- **Secret hand** (on): the US keeps up to 4 cards hidden and plays them in any later reinforce step. Off: classic,
  every card is played at once or lost.
- **Supply lines** (on, classic).
- **Ten-round war** (on).
- **Short-range lasers** (off): towers only reach targets up to 3 territories away.

## Bots
Every bot gets a secret personality at random and a neutral name ("Gen. Kessler", "Adm. Sato"). The results screen
reveals "Who you fought". Invaders: **the Blitz** (attacks everywhere at slim odds), **the Anvil** (huge stacks, only
crushing odds), **the Raider** (helicopters and armour grab empty land deep behind the lines), **the Tower Hunter**
(laser towers and big cities first). Defenders: **the Fortress** (packs threatened cities), **the Hammer** (counterattacks
and retakes), **the Guerrilla** (partisans behind the lines to cut supply).
- **Fair bots:** `botAction` hands a bot `fog(state, power)`: the deck order is blanked for everyone, the US hand is
  blanked for the invaders, the dice seed is zeroed and other bots' personalities are hidden. Bots never touch the
  game's dice: their "what if" battles use a private seeded sequence. `tests/sim.js` checks this: every 23rd move it
  shuffles the deck, the hidden hand, the future dice and the rivals' personalities and fails if the bot's move changes.
- **How they think:** battles are scored by a quick simulation (chance to clear, expected losses, the prize). The US
  models each city's chance to fall next turn from the invader units that can reach it, and moves units, places cards
  and aims lasers where that chance drops the most. Invaders land and move next to the best prizes for their force.

## Design plan
**Subject:** a bunker situation table at night. **Audience:** family and friends, on phones and laptops.
**Primary job:** make the continent feel like a real place under attack, show at a glance who holds what, and make the
next order obvious.

| Name | Hex | Role |
|---|---|---|
| Bunker navy | `#0B111B` | The dock, sheets, title |
| Steel | `#C9D3DF` | The status strip, text on dark |
| Signal amber | `#F2B33D` | Edges, the primary action, highlights |
| Union blue | `#2F6FD6` | The United States |
| Pacific red | `#C8323A` | The Pacific Dominion, attacks |
| Sierra amber | `#E0921C` | The Sierra Madre Union |
| Atlantic violet | `#8A4FC8` | The Atlantic Concord |
| Laser cyan | `#78E6FF` | Towers, tower targets |

- **Type:** Saira Stencil One (the title and headings, like stencilled crates), Barlow Condensed (plates, orders,
  numbers), Barlow (sentences). System fallbacks are set.
- **3D:** a relief model of the continent on a steel situation table (see "Visual style").
- **Whose is it:** invader land is tinted in its colour, every frontline is drawn in both sides' colours, invasion
  zones are striped, a captured city flies its occupier's flag, darkens and smoulders, every stack stands on a base in
  its owner's colour, and your own stacks have a gold ring and a ★ on their badge.
- **Nothing teleports:** landing craft come in from offshore, units drive and fly along their path, battles trade
  volleys (tracers from the defenders first, then the attackers, with explosions), defenders fall back, laser beams
  flash from tower to target, cards drop partisans by parachute, flags drop on captured land, towers rise. Moves from
  other screens replay the same way.
- **Taps:** tap a stack, then a gold territory. Red territories are attack targets, cyan ones tower targets. Hover (or
  tap) any territory for a card with its contents. Drag to rotate and tilt, pinch or scroll to zoom, two fingers or
  right-drag (or shift-drag) to pan, ⤢ for the whole map.
- **Plain words:** "Done moving", "Attack!", "Land the rest for me", "Fire them all for me".

## Visual style
The bar is a polished indie strategy game: a model of America you want to lean over, with every piece readable at a
glance. `render3d.js` follows the house style of the sister games (Rebels & Redcoats, Spirit of '76): hand-written
WebGL 1, no libraries, a 2D layer on top for words and effects.
- **The board:** one height field built from the game's own coastline raster (so coasts, the Great Lakes and every
  territory line up exactly with the rules), with purely visual relief added in the renderer: the Rockies (with the
  Canadian Rockies, the San Juans, the Wasatch, Wind River, Bighorns), the Sierra Nevada, the Cascades with their
  volcanoes, the Coast Ranges, the Basin and Range, the Colorado Plateau, the Great Plains climbing west, the folded
  Appalachians, the Ozarks, the Adirondacks, the Sierra Madres. Rivers (the Mississippi, Missouri, Ohio, Colorado,
  Columbia, Snake, Rio Grande, Arkansas, Tennessee, Red, Hudson, Sacramento, St. Lawrence) carve their valleys and run
  as water. Chesapeake, Delaware and San Francisco bays are cut in. Interstates link the cities.
- **Land cover:** colour comes from moisture and height: short grass on the high plains, sage in the Great Basin, red
  rock on the plateau, sand in the deserts, prairie and a township grid of fields in the corn belt and the Central
  Valley, centre pivots on the high plains, deciduous woods in the East, pines in the South, conifers in the
  Northwest and up the mountains, wetlands in the Everglades and the delta, rock and snow on the peaks. About 7,500
  low-poly trees (3,600 on a phone). Canada and Mexico are muted: they are out of play.
- **Light:** a key sun from the north-west (classic hillshade), a cool sky fill, exaggerated relief normals, baked
  cavity shading, fine rock detail in the shader on mountains, a rim light on pieces, planar stencil shadows under
  every unit, tower and aircraft, and a faint haze with distance. The sea has depth colour, small waves, sun glints
  and surf on every coast; the board's edges are cut away to show earth strata on a steel table with an amber trim.
- **Territories:** smooth border lines traced from the raster (thin and dark between US territories, dashed and light
  between invasion zones, white along the Mexican border); owner tint; each frontline in both sides' colours; zones
  striped in their power's colour. Highlights (destinations, targets, tower spots, the selection, the battle) are fills
  plus glowing outlines drawn over everything, with pins (➜ ⚑ ⚔ ✸ ▲ ✚) above the territory.
- **Cities:** 3D skylines with glass and lit windows, sized by the city (New York tallest), on a patch of streets, with
  a flag on a pole: stripes for the US, the occupier's emblem otherwise. Landmarks: the Capitol and the Monument, the
  Space Needle, the Gateway Arch, the Golden Gate.
- **Units:** low-poly miniatures (each unit is one model, up to 5 on a base in the owner's colour): infantry squads in
  helmets, partisans in caps and berets, eight-wheeled mobile units, hovertanks floating on glowing pads, helicopters
  with spinning main and tail rotors, flying-wing bombers with glowing engines. Zone stacks at sea stand on the flight
  deck of an assault ship; fleets of destroyers wait offshore and staging camps sit across the border. Laser towers
  are tall emitters with a pulsing cyan crystal; they rise when built.
- **Animation:** landing craft cross the sea with a wake (trucks come up from Mexico), units drive along the terrain or
  fly arcs, battles open with a red outline and trade tracer volleys (defenders first), hits explode with a fireball,
  shockwave, smoke and debris and shake the camera, defenders fall back, laser beams lance from the crystal, cards
  drop partisans by parachute, flags are planted on taken land.
- **Words:** labels and badges are drawn flat on top and never overlap: stack badges first (owner colour, count, ★ for
  yours, a dashed gold halo for stacks that can act), then city names, then territory and zone names when you zoom in,
  then the seas. Floating words ("Battle!", "Denver falls") rise from the spot.
- **Camera:** the default framing fits the whole board; on a tall screen it turns the continent on its side (east at
  the top), which doubles its size on a phone. Each turn starts from that overview; invasion waves pan to their zones,
  battles come close, and the camera leaves you alone for a few seconds after you touch it.
- **Phones:** the canvas is capped at 2× pixels, the terrain grid is coarser and there are half the trees; desktops with
  32-bit indices get a finer grid. The scene builds in about half a second.

## Tests
- `node tests/sim.js 500 0` and `node tests/sim.js 500 500`: 1,000 all-bot wars with mixed seats (2, 3 and 4 players)
  and mixed options. Rules are checked after every action (stacks of 5, no negative counts, zones never change hands,
  towers only in US cities, partisans only with the US, every invader's 60 units accounted for), every war ends, and
  the peek check runs every 23rd move. Options can be forced as JSON: `node tests/sim.js 100 0 '{"hand":false}'`.
- Latest run (1,000 wars, offsets 0 and 500): **no rule errors**, every war ended, **38,497 peek checks with no peeks**.
  America won 420 (42%), the invaders 580 (58%); by seats 2p 141/193, 3p 142/191, 4p 137/196 (US/invaders). Most wars
  end around round 6 when the invaders reach 18 cities, or at round 10 when America holds. By personality: Hammer
  49%, Guerrilla 42%, Fortress 35% for the US; the four invader personalities 56 to 60% each. A person playing the US
  well should do better than the US bots, which can't plan a defence several turns ahead.
- 3D renderer (Nov 2026): tapping through the 3D picking finds all 82 territories and zones from their stand points,
  and 29 of the 30 city stacks from their bases (the 30th overlaps a neighbour in the Northeast, where the badge
  still works); a whole war at small size with a real tap and the US on autopilot runs with no console errors.
  `tests/shots/` has the before (2.5D) and after (3D) pictures at 1280×800 and 390×844: overview, a landing, a
  battle, lasers firing and a selection. The 1,000 sim wars above were rerun after the rebuild: no rule errors.
- Browser: a full war vs bots at desktop size with real taps for a whole US turn (tower, card, move, laser, attack)
  and the rest on autopilot; the result report fires once. The phone layout was checked at 375×667.
- The game explains itself (Dec 2, 2026): `node tests/explain.js` stages the advice line in every step for both
  sides, shuffles what a seat can't see and checks advice, intents and statuses don't change, checks every checklist
  against `LS.check` over 60 bot wars, checks the supply warning against the engine's surrenders and the flow toasts'
  numbers. `tests/ux.js` runs the tour, the advice line, a blocked attack, a retaken city, the draw, "while you were
  away", intents and the invader tour at 1280×800 and 390×844.
- Online: two tabs in one browser (the local room adapter), Alice (USA) and Bob (invaders) plus a bot, played to the end:
  both tabs stay in sync, each posts one result, and Bob's tab never shows the US hand.
