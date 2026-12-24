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

## The game explains itself

Stage 6 of the shelf pipeline (Dec 2, 2026). Everything below comes from `help.js`, pure functions over one seat's view
(`IV.fog(state, pid)`), so it never says anything a rank you haven't seen would give away. Odds come from the engine's
own `IV.guess` and `IV.battle`, the same reckoning the bots use.

- **Guided tour** (`TOUR`): 9 coach cards on the real field while you hide your first army: the goal, your home rows,
  higher beats lower (Spy and Miner tricks), "Try it now" (Fill the rest or a preset; it moves on when you place), swap
  and Lock it in, the piece key, cards and the field report, moving and the two-square rule, and the 💡 line. A tenth
  card explains the options that are on (crawling bombs, powers, short memory, 2 vs 2, quick). After the tour, an
  option you turn on for the first time gets that one card. Skip ends it for good (`iv:tour`); replay it from ☰ or
  How to play.
- **💡 line** under the field: setting up (place the flag, bombs beside it, what's left, lock it in), then in play a known
  flag in reach, your Spy on a known Marshal, an enemy next to your flag, a sure capture, a threat to a good piece, a
  rank you're about to forget, a Miner next to a likely bomb, a good gamble, a Scout probe, the two-square rule, and the
  plan. Tap it to look at the square (the camera eases there, the card opens, the piece it names is picked). ✕ turns it
  off (`iv:coach`); ☰ turns it back on.
- **Cards**: hover or tap any piece. An unknown enemy shows what it could be (top ranks with chances), whether it has
  moved, and its intent: "Next Gen. Hale turn: it can attack your Captain (6): it would win 27%". Your own pieces show
  whether the enemy knows them and what threatens them. A long press looks without picking; empty ground closes it.
- **Checklists**: Lock it in with pieces left, a bomb or the flag, a boxed-in piece, the two-square rule, or a square out
  of reach say why with ✓ and ✗ ("✗ 30 of 40 placed", "✗ no diagonals"). They agree with `IV.check`.
- **Choices**: a picked piece lists every attack (win, lose, bomb chances) and move (its risk) side by side.
- **Fights are beats**: a note with the numbers ("⚔ +1: your Captain (6) beat their Lieutenant (5). They have 37 of 40
  left."), a mark rising from the square, the piece counter in the top strip ticks and pulses (with 👁 how many of
  their ranks you know), and the dispatches keep it. A Scout that runs gives itself away. **While you were away** sums
  up the others' moves when there was a fight or more than one rival moved.

Tests: `node tests/explain.js [games]` (no browser: staged advice, no-peek shuffles, checklists against `IV.check` over
real games, flows with their counts, the tour) and `NODE_PATH=$(npm root -g) node tests/ux.js [desktop|phone|both]`
(the browser, serving the folder itself; screenshots `tests/shots/ux-*.jpg`).

## Files

- `engine.js` holds the rules, fog of war, setups and bots. It is pure, and the server state is the whole game.
- `help.js` is the game explaining itself (see above): advice, status lines, checklists, intents, cards, choices,
  flows and the tour. Pure, over one seat's view.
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

**Watching.** Anyone with a room's code can watch, before or after it starts: Watch, beside Join on the online setup, or
`?room=CODE&watch=1`. They see one player's screen, with every secret taken out until the game is over, and can switch player. The watcher's screen can change nothing in the room (only their name is added to it, so the
players are told), saves nothing and reports no result. `watch.js` is the same file in every game that has it;
`ui.js` calls `Watch.mount` and starts `onDoc` with `Watch.look`. Test: `../watch-tests/regress-watch.js iron-veil`.
