# Iron Veil

A hidden-rank battle for 2 or 4 commanders, in the spirit of the classic flag-capture game. Hide your army, bluff,
probe with scouts, and capture the enemy flag. Play against bots, pass one device around, or play online.

## Modes and options

- **2 armies**: the classic 10×10 field with two lakes, 40 pieces each.
- **4 armies**: a plus-shaped field (15×15 without the corners) with five lakes, 28 pieces each. Free-for-all, or
  **2 vs 2**, where partners sit opposite, see each other's ranks and can't attack each other.
- **Quick battle**: 8 pieces each (flag, bomb, spy, 2 scouts, miner, general, marshal).
- **Crawling bombs**: bombs move one square. A bomb that walks into an enemy blows up both, unless it's a Miner, who
  defuses it.
- **Powers**: the winner of a fight absorbs the beaten piece's power for one use. A piece holds one power at a time,
  and a new one replaces the old. 🏃 Dash (from a Scout), ⛏️ Defuse (Miner), 🗡️ Assassin (Spy), 💥 Blast (Bomb), and
  ⭐ Veteran, +1 rank in its next fight (from any ranked soldier).
- **Short memory**: a revealed rank shows for 3 turns (⏳ counts down), then it's veiled again, for bots too.

## Setting up

Place the pieces you care about, then **Fill the rest** to place everything else in a sensible random layout. There
are also presets (Fortress, Blitz, Trickster, Balanced) and **My last setup**. To swap two pieces, tap them, or drag one.

## Fair bots

Bots never read the real game. `botAction` passes them `fog(state, pid)`, a copy with every rank they haven't seen
erased. They reason from public facts only: which pieces have moved (so they aren't bombs or flags), the ranks
revealed in fights, and how many of each rank are still unaccounted for. `tests/sim.js` checks this: it shuffles
the hidden enemy ranks and fails if the bot's move changes. There are four personalities: Hunter, Turtle, Gambler and
Trickster.

## Files

- `engine.js` holds the rules, fog of war, setups and bots. It is pure, and the server state is the whole game.
- `render3d.js` is the 3D field (WebGL 1, no libraries): a walnut tray with brass inlay on a planked campaign table,
  raised turf tiles, sunken lakes with rippling water, and enamel-and-steel blocks on steel plinths, lit with soft
  shadows. Each block faces its owner; its faces and top show a rank only when `IV.knows` says this viewer may see it,
  otherwise the veil. Drag to orbit, pinch or wheel to zoom, two fingers or right-drag to pan, and 🎯 ⟲ ⟳ 🎥 + − in a
  slim rail beside the field (above it on phones), never over the squares. 🎯 eases back to your home view; so does
  your turn when the camera has wandered far (not while you're dragging), and the pass-and-play curtain. Taps are ray-picked (move markers first, then blocks, then squares), so they land right from any angle; drag
  a block to place or move it. Moves, fights, bombs, powers and knock-outs replay from `fxq`. **Bots are always watchable** (Nov 29, 2026): every rival
  move (bot, online player, or the moves you missed on one device, replayed after the curtain) first shows the piece
  picked (it rises, with a name tag), then its path and target (red ⚔ for an attack), then the move and the fight, about
  0.9 s and 0.8 s for the two beats; your own moves skip them. A tap skips one move, **Skip ▸▸** the rest, and **Fast
  bots** in the menu (`iv:fastBots`) shortens them; a pause holds them. `tests/pacing-test.js` checks it.
- `render.js` is the flat 2.5D fallback, used when WebGL isn't available (or with `?flat=1`). It also draws the block
  faces used everywhere (tray, key, field report, and the 3D blocks' textures).
- `ui.js` covers the title, setup tray, turns, the curtain for one device, online rooms, the score pad and the rules.
- `net.js` and `lobby.js` are the shared Game Shelf online kit.
- `tests/sim.js` runs all-bot battles in every mode, checks the rules and runs the peek check:
  `node tests/sim.js 1000`. `tests/cover.html` renders the cover scene (`cover.jpg`); `tests/shots/` holds
  before/after screenshots of the graphics review.

## Design plan

- **Voice**: a war council in a field tent. Short, confident orders, a little sly about bluffing.
- **Idea**: a general's campaign table: a painted battlefield on a heavy walnut frame, with enamel-and-steel rank
  blocks.
- **Picture**: the field is the hero, seen low and close so the blocks stand tall. Your ranks face you, and theirs
  show the veil crest.
- **Colour and type**: gunmetal, walnut and brass, with enamel crimson, cobalt, jade and amber. Cinzel for the
  engraved plates and Barlow Semi Condensed for orders.
- **Layout**: the field fills the screen, with the armies strip on top, the orders dock below, and the field report
  and dispatches at the side on wide screens (📋 on phones).

## Online

The game uses the Game Shelf's Supabase room kit (see the shelf's `SETUP-ONLINE.md`). On its own, fill in `config.js`.
Hidden ranks live in the shared room document. The game never shows them, but a determined player with developer
tools could read them; that's the usual trade-off for a serverless game.
