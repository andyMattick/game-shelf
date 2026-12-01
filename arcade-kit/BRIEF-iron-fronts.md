# Brief: Iron Fronts (Andy's Axis & Allies remake), first two theaters

Build a new Game Shelf game in /home/claude/iron-fronts (room prefix `if`). It's an online multiplayer remake of
Axis & Allies (Hasbro/Avalon Hill) under our own name and art. Use none of their names, logos, map art or rulebook text.
Game mechanics are fine; describe everything in our own words.

Andy's words: "axis and allies ... I'm fine with one of the smaller games for now as long as we keep the 3D rules we
have developed and use it to work towards the full version." He chose **two separate theaters** to start:
**Eastern Front 1941** and **Pacific 1941**, and the game length is **an option for the players**.

## Read first
- /home/claude/game-shelf/GAME-CONTRACT.md (every numbered rule applies, 1-10) and /home/claude/game-shelf/DESIGN.md.
- /home/claude/arcade-kit/BRIEF-save-and-graphics.md (Part A = pause/save/come back, Part B = the 3D bar). Both are
  required from the start here.
- The closest existing game is Last Stand: 1999 (/home/claude/last-stand: the Fortress America remake). Study its
  engine.js, ui.js, render3d.js, map.js, art.js, tests/ and README: reuse its structure, kit and 3D approach (relief map,
  miniatures, battle dice panel, orbit camera, phone layout). Other references: Rebels & Redcoats and Legions of Rome
  (stacks on a map, muster sheets), Strata Strike (ships/air layers in 3D).
- Kit files to copy in: /home/claude/arcade-kit/save.js, /home/claude/game-shelf/net.js and lobby.js (latest copies).

## Built to grow into the full game
The engine must not be hard-wired to two powers or one map. A theater is data: powers (with team, colour, capital,
starting money, starting units), territories (land, with income value, victory city flag, factory, neighbours, owner,
polygon for the 3D map), sea zones (neighbours, polygon), and rules options. Later we add Europe-West, Africa and the
full world map as more theater files, and a "World" theater that stitches them together, with 5 powers on 2 teams.
Write the README with a short "How to add a theater" section.

## The two theaters
- **Eastern Front 1941:** Germany (with its minor allies' land as German territory) vs the Soviet Union. 2 players
  (or vs bot). Mostly land and air; Baltic Sea and Black Sea zones (plus the Arctic convoy route if it helps) so
  navy matters a little. Roughly 30-45 territories. Germany must push fast before Soviet production catches up;
  both sides must be able to win.
- **Pacific 1941:** Japan vs the Allies: United States and Britain/Commonwealth (one player can run both Allied powers,
  or two players). 2-3 players or vs bots. Islands, sea zones, carriers, transports, amphibious landings; China as
  a land front for Japan (can be Allied-held territory run by the US player, as you see fit). Roughly 25-40 land
  territories and island groups plus 30-45 sea zones.
Use real geography: territory shapes and coastlines from approximate real lat/long outlines (your own simplified
polygons), placed on a relief map in 3D.

## Rules (classic big-box war game, in our own words)
- Turn order by power. Each turn: buy units → combat moves → battles → non-combat moves → place new units at factories
  → collect income (territory values). Money carries over.
- Units (fair to keep the classic values; tune if sims say so): infantry, artillery (boosts infantry), tank, fighter,
  bomber, anti-aircraft gun, factory, submarine, destroyer, cruiser, aircraft carrier (carries 2 fighters),
  battleship (takes 2 hits), transport (carries 2 land units). Attack/defend dice rolls, movement, cost.
- Battles: rounds of dice; attacker may retreat; casualties are chosen by the player who loses them. Offer
  "Auto (cheapest first)" as the default with "Choose" for players who want it; bots choose sensibly. Amphibious
  assaults, naval battles, submarines' first strike, planes needing a place to land, AA fire, strategic bombing as
  an option.
- **Length option** (on the start screen): **Short** (a set number of rounds, about 45-60 minutes; the side holding
  more victory cities / income wins) or **To the finish** (capture the enemy capital(s) / enough victory cities).
  Pick sensible victory conditions per theater and explain them on the start screen and in How to play.
- Fog: it's an open-information game, but bots must still be honest (no peeking at the dice or the future). Bot
  personalities are random and secret, revealed only at game end ("Who you fought"), like the other games.
- 2 humans, vs bots, pass-and-play, online (2-3 seats in the Pacific). Bots must be competent: they buy sensibly,
  attack with good odds, defend capitals, use transports in the Pacific.

## Quality bar (all required before you report back)
- Animated moves (nothing jumps, including moves from other screens), battle dice panel, readable stacks.
- Real 3D WebGL board you can rotate, tilt, zoom; ray-picked taps; good default views on desktop and phone;
  2D fallback. Phone (390x844) must be fully playable: buy screen, move, battles, casualty choice.
- Part A of the save brief: ⏸️ pause (local and online), save after every move, Continue card, `?resume=1`,
  rememberRoom/forgetRoom, menu items, and `GameSave.whoMoves = doc => [cids]` for turn alerts.
- `arcade:result` post, back link, shelf config, design plan in README (or DESIGN.md).
- tests/sim.js: at least 1000 all-bot games per theater with 0 rule errors; balance near 50/50 per theater (report
  the numbers; tune starting units/money, not the core rules); a two-tab online test; the save/pause tests;
  tap-picking tests from several camera angles; no page errors.
- cover.jpg (480x640) from an in-game shot, SHELF-ENTRY.md (games.js entry + README row), screenshots in tests/shots/.
- Do NOT touch /home/claude/game-shelf or any other game's folder. The lead adds it to the shelf and then a separate
  graphics reviewer looks at it.

## When you finish
Report briefly: what you built, the rules choices you made (so Andy can change them), test results and balance
numbers per theater, what you couldn't test, and the best screenshots.
