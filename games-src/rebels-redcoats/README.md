# Patriots’ Road

Renamed from *Rebels & Redcoats* on Dec 6, 2026 (Andy: "Patriots Road"): that name is already a game on Steam (HexWar, 2019).
The game's id, `rebels-redcoats`, and its room prefix, `rc`, stay the same, so saves, rooms and links keep working.

The whole War of Independence on one 3D map, in the spirit of the 1975 strategy game *Skirmish*. You march stacked
armies along the roads of the colonies, sail the Royal Navy between ports, and draw skirmish cards whenever armies
meet. Two players, or play against a bot. Play on one device or online.

## Rules in short

- **Seasons.** The war lasts 30 seasons, starting in 1775. On each turn a side makes two moves: an army (a general's
  stack, up to 12 units) marches a road, or the British sail an army between ports up to two sea zones apart.
- **Battles.** An army that marches into an enemy town starts a dice battle.
  - Regulars, Continentals, Hessians, French and dragoons hit on 5–6. Drilled regulars sometimes hit on 4–6 in the
    opening volley.
  - Militia and loyalists hit on 6. Cannon hit on 4–6 in the first round. Generals roll too, and Washington rolls two
    dice.
  - Forts help defenders.
  - After up to three rounds, the side with fewer troops falls back. A general whose army is wiped out is captured.
- **Skirmishes.** An army that ends a move next to the enemy draws a skirmish card. The deck has picket clashes,
  ambushes, surprise attacks, being outflanked, being driven off, a major battle, desertion, or a quiet front.
- **Muster.** Move troops between a town's garrison and the generals' armies there.
- **Reinforcements.**
  - British regiments land at a port they hold, loyalists rise in the south, and Cornwallis lands in 1776.
  - Continentals join Washington, and militia rise in American towns.
  - France enters after a British general is captured, or in 1778 at the latest. Lafayette lands, and the French
    fleet closes the Chesapeake to the Royal Navy.
- **Winning.** The British win by capturing Washington, or by holding 4 of the 6 key cities at the end. The Patriots
  win by capturing all four British generals, or by holding out. After 10 turns without a fight, the weaker side gives
  up.

## The game explains itself

- **Guided tour.** Your first war starts with 9 coach cards on the real map: how to win, your armies, two moves a turn
  (a "Try it now" step that waits for your first march), battles, skirmish cards, muster, the Royal Navy, recruits and
  France, and help as you play. Back, Next, Skip tour and Done; replay it from ☰ or How to play. It is remembered as
  `rc:tour` on this device.
- **💡 advice line** under the map: the most useful next move and why, with the numbers ("⚠ Howe will likely attack
  Philadelphia ★ next turn: 7 against your 4", "Attack Boston ★ with Washington's army: 12 against 2, about 100% to
  win", "Muster at Worcester: Washington picks up 3 more troops"). Tap it to see where; ✕ or ☰ turns it off.
- **Trackers.** 🎯 shows your side's way to win (British ★ key cities of 4, Patriots ⛓ generals captured of 4); ⚑ is
  your troops. Tap them for the details and next season's recruits.
- **Cards and intents.** Hover or tap any army or town: its troops, dice, what it can do, whether an enemy can reach
  it. A bot's army says what it will likely do **next turn** ("Next British turn: Howe likely sails on Philadelphia ★
  and attacks: 7 against 4"), from the engine's own bot run on what you can see, with a dashed arrow on the map. A long
  press looks without acting; tap empty map to close.
- **Choices side by side.** A selected army lists every place it can go, with the odds of a battle or the skirmish a
  march would draw.
- **Checklists.** A town out of reach, a greyed-out Next army, or a greyed-out + in the muster says what's missing
  ("✗ Quebec is 8 roads away (it marches 1 road a move)", "✗ 0 of 2 moves left").
- **Gains and losses.** Recruits rise over their towns with a toast ("+4 recruits: 3 militia rise in …; 1 Continental
  joins Washington (army 9). You have 24 troops.") and the ⚑ counter ticks; key cities, captures, arrivals and battles
  ("You lost 1, they lost 1") get toasts too. "While you were away" sums up the other side's turn.
- `help.js` holds all of this as pure functions over one side's view (no dice seed, deck order or bot personalities),
  shared by the UI and `tests/explain.js` (Node: staged advice, no-peek, every checklist against `RC.check` over 60
  bot games, the resource-flow numbers). `tests/ux.js` checks it in the browser, desktop and phone, and saves
  `tests/shots/ux-*.jpg`.

## Files

- `map.js` holds the towns, roads, ports and sea zones (from real longitude and latitude), the coastline, the
  Appalachian ridge and the rivers.
- `engine.js` holds the rules and the bots. Its effects (`fxq`) also record recruits (`reinforce`), arrivals and each
  battle's losses, so the screen can show them. Each bot gets a secret personality (Bold, Steady, Fabian or Raider),
  revealed when the war ends.
- `render3d.js` is a WebGL relief map: terrain, forests, rivers, roads, towns, forts, a living sea, and 3D armies.
- `ui.js` covers the title screen, turns, the muster screen, the card and battle pop-ups, and online rooms.
- `help.js` is the game explaining itself (above).
- `tests/sim.js` runs all-bot wars: `node tests/sim.js 1000`. `tests/explain.js` and `tests/ux.js` (both sizes, or
  `desktop` / `phone`) check the help.
- `tests/pacing-test.js` checks that bots are always watchable: each enemy march or sail rings the army it picked, then
  draws its road or sea lane (red if a battle waits), then moves, with the camera brought in; a muster shows what
  joined; battles play before the armies they destroy. Tap to skip a step, **Skip** for the rest of the turn, pause
  holds it, and **Fast bots** (menu) turns the beats off.

## Design plan

The look matches Spirit of '76.

- **Voice:** a 1776 broadside.
- **Idea:** a general's campaign map come to life.
- **Picture:** the 3D relief map is the hero, and you can turn it, tilt it and zoom it.
- **Colour and type:** parchment, Continental blue and British red, in IM Fell English and Barlow Semi Condensed.
- **Layout:** the map fills the screen, with the ledger strip on top, orders below, and dispatches at the side.

## Visual style

The map is a carved relief board of the Eastern Seaboard sitting on a dark campaign table, lit by a low, warm
afternoon sun from the west. Think of a painted tabletop campaign map brought to life.

- **Land.** Smooth, shaded hills.
  - The Appalachians are a band of parallel ridges, with the Allegheny plateau behind them.
  - The Adirondacks, the White Mountains and the Maine highlands rise on their own.
  - Patchwork farmland with hedgerows surrounds the towns. Forests fill the back country, with a touch of autumn in
    New England. There are marshes in the low country and a thin line of beach on the coast.
- **Water.**
  - The sea deepens from turquoise shallows to deep blue, with surf at the shoreline, slow glints and a cut-away
    water edge on the side of the board.
  - Rivers taper from source to mouth. The Great Lakes, Lake Champlain and the Carolina sounds are real water.
- **Geography** (visual only, in `map.js`). The coastline has the St. Lawrence estuary, Cape Cod, Narragansett Bay,
  Long Island, New York harbour, and the Delaware and Chesapeake Bays. It also has the Outer Banks and the Sea
  Islands.
- **Roads, towns and forts.**
  - Roads wind and stay off the water.
  - Houses line the roads out of town. Key cities get brick rows, a church spire and a hall.
  - Forts are earthen star forts. Ports have a wharf and a moored sloop.
  - Every held town flies its side's flag.
- **Armies** are painted miniatures on based stands, with a blue or red rim showing the side.
  - Each army is led by a mounted general, and its colour (the Stars and Stripes or the Union flag) waves over it.
  - Each army shows up to ten figures, so you can see its size. Cannon stand on the flanks.
  - Garrisons stand inside a ring of gabions under a small pennant.
- **Orders.**
  - The selected army gets a turning gold ring.
  - Gold rings with an arrow mark where it can march, blue rings with an anchor where it can sail, and red rings
    with crossed swords where it would attack. These rings are drawn over everything.
  - Dashed path previews follow the roads, or the sea lanes for sailing.
- **Labels.** Town names are drawn as map lettering on a parchment halo: key cities in IM Fell with a star in the
  holder's colour. Army badges show the count in the side's colour, then the general's name.
  - Labels give way to each other, so the overview stays readable.
  - Badges shrink to count tokens when the map is zoomed out.
- **Effects.**
  - Volleys ripple with muzzle flashes. Cannon balls arc, followed by a boom and a shock ring. Powder smoke drifts on
    the wind.
  - Marching armies raise dust, and ships leave a wake.
  - A fight that would happen off screen pans into view. The battle and card pop-ups sit low, so the fight stays
    visible.
- **Camera.**
  - The opening view frames every town.
  - On a tall phone screen the map turns so the coast runs up the screen.
  - Zoom, pan and tilt are kept within the board.
- **Budget.**
  - The scene is built once, in about 0.6 s on a desktop. It has about 210,000 triangles: the terrain and sea are
    indexed grids, and the trees are low-poly.
  - It is drawn at up to 2× device pixels.
- **Screenshots.** Before and after shots are in `tests/shots/`.

**Watching.** Anyone with a room's code can watch, before or after it starts: Watch, beside Join on the online setup, or
`?room=CODE&watch=1`. They see one player's screen, with every secret taken out until the game is over, and can switch player. The watcher's screen can change nothing in the room (only their name is added to it, so the
players are told), saves nothing and reports no result. `watch.js` is the same file in every game that has it;
`ui.js` calls `Watch.mount` and starts `onDoc` with `Watch.look`. Test: `../watch-tests/regress-watch.js rebels-redcoats`.
