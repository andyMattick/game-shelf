# CryoNation (grid)

A game by **Jeremy Mattick**.

You wake from cryo on an ice planet with four other colonists. HALCYON, the ship's mind, says good morning and
promises to keep you safe. You and three rival colony leaders each build a colony on your own 6×6 grid, staff it with
the colonists the AI wakes for you, and climb a tech tree from survival buildings to Tier 3. Every colonist is secretly
loyal to one of four factions, and that loyalty changes what they do in each building. The planet strikes the
dirtiest corners. And the AI wants something.

This is a prototype built beside the other CryoNation versions. It is not on the shelf.

## Play

Serve `games-src/` and open the game:

```
cd games-src && python3 -m http.server 8822
# then open http://localhost:8822/cryonation-grid/index.html   (options: ?seed=N, ?resume=1)
```

Plays at 1280×800 and on a phone (390×844). The first game explains each step once. Saves after every move.

Each leader wakes with five colonists drawn for that game (always a farmer, an engineer and a miner, then two more).
Their loyalties are known, and each track's standing starts at 2, +1 for each of them loyal to it, so every colony
starts with a lean and the round-1 vote differs from game to game. The opening sheet says who woke and why your
standing is what it is. Names are shuffled from a pool of 150 each game.

## A round

1. **Wake.** The AI wakes colonists: more for leaders it likes. A fear card is drawn from the band the colony's
   Trust–Doubt marker sits in. In rounds 1, 5 and 9 there is an election. The AI sends the Systems Admin a private
   order: obey, change it, defy it, or expose it. A tied vote goes to a runoff on how many leaders lean each way,
   then the AI's vote for Zenith, then lots; the election sheet says which decided.
2. **Work.** Send each colonist to a building on your grid (it runs only when staffed) or to a mission on the planet.
   Each worker fires their faction's line on the building's chart and earns you +1 on that faction's track.
3. **Results.** Missions roll on the planet map; staffed buildings pay out on their tiles into the shared pot.
4. **Build.** Spend metal on the next building in your tech lines, open new land, ask the pot for metal, or scrap
   or replace an old building (half its cost back; a replacement goes over the old one's spot). Then the
   colony breathes, eats and burns power; shortages are blamed on someone; the planet's threats move closer.

Score: the sum of your four tracks (Zenith, Dusk, Verdant, Forge), changed by how the story ends. The end screen
lists each part of your score.

Everything that happens to you is told on screen as it happens, with its reason: standing gained or lost, metal and
goods in or out of your stash (shown in the top bar beside the shared pot), Czar seats won or lost, colonists woken
(or why none woke). The latest lines stay in the "Latest, with why" list (the You tab on a phone).

## Files

- `data.js` every number and line of text; `engine.js` the rules (pure, seeded); `bots.js` the three rival leaders.
- `ui.js` the screen; `map.js` the planet map; `sound.js` synthesised sound; `save.js`, `net.js`, `config.js` the
  shelf's shared pieces; `api.js` the shelf hook.
- `PROPOSAL.md` and `CHARTS.md` the design; `DECISIONS.md` the calls made on the gaps.
- `lobby.js` the shelf's online lobby, carried for the kit check and not loaded (this game is single-player).
- `tests/rules.js` engine checks; `tests/sim.js` bot-only games (`node tests/sim.js --strict`); `tests/nopeek.js` bots
  never read what they cannot see. Browser tests (need Playwright and the server above on port 8731, or `CG_URL`):
  `tests/smoke.js` whole games by clicking at 1280×800 and 390×844; `tests/save-test.js` pause, save and quit,
  Continue and `?resume=1`; `tests/explain.js` the tour, advice line, cards and checklists; `tests/pacing-test.js`
  rivals shown one beat at a time, Skip ahead, Fast bots; `tests/regress-varied-start.js` the drawn starting crew, standing, names and the round-1 vote over 200 games, and
  the opening's explanation in the browser (`--engine` for the engine part only); `tests/regress-tell-why.js` a whole game checking that every
  change to your standing, stash and Czar seats, and every wake-up, is shown with its reason, plus Scrap, Replace and
  the placement preview.
