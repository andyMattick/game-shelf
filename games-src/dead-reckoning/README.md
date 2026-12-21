# Dead Reckoning

One player. Walk a band of survivors across an inked map to one far place, with the dead behind you. Every place
on the map is a choice; every person is someone you can lose. Grim: death, loss and hard choices, for older players.

- Open `index.html` (any static server). The game saves after every choice; `?resume=1` reopens the saved run.
- Design, layers and measured balance: `DESIGN.md`.

## Files

- `src/data.js` … `src/settle.js`: the first version's engine, split into files, writing kept word for word.
- `src/map.js`: the map, places, crossings, side quests, the Tide.
- `src/layers.js`: who goes, memory and bonds, the pack, factions, fatigue, legacy.
- `src/api.js`: plain-data API (`DRAPI.newGame`, `scene`, `apply`, `isOver`, `result`, `save`, `load`) and ending grades.
- `api.js` (top of the folder): the pipeline's standard engine API (`GAME_API`), a thin wrapper over `DRAPI`. The page
  doesn't load it.
- `src/bots.js`: the six test players (Careful, Greedy, Loyal, Hard, Explorer, Rusher). The page doesn't load it.
- `net.js`, `lobby.js`: the shared arcade kit, loaded but unused (one player, no online rooms).
- `DECISIONS.md`: balance calls and why.
- `src/ui.js`, `ui.css`: the parchment map screen.

## Tests (Node; the phone test needs Playwright and a static server on port 8800)

```bash
node tests/sim.js 170 standard   # about 1,000 bot runs, six styles: errors, stuck runs, win rates, endings
node tests/replay.js 300         # save mid-run, load in a fresh sandbox, the run must match
node tests/nopeek.js 30          # scrambles what the player can't see; the test players' choices must not change
node tests/smoke.js /tmp/shots   # plays on a phone upright and sideways, takes a shortcut, screenshots, page errors
node tests/phone.js /tmp/shots   # the older phone playtest
```

Balance (Dec 20, 2026, `node tests/sim.js 300`, Standard): reaches a good ending Careful 35%, Loyal 32%, **Rusher 30%**
(was 39%), Greedy 22%, Explorer 20%, Hard 17%; 0 errors, 0 stuck, 85 endings. With 1,000 runs a style: Careful 37%,
Loyal 31%, Rusher 31% (was 38%), Greedy 25%, Hard 22%, Explorer 21%; 94 endings. Details in `DESIGN.md`.
