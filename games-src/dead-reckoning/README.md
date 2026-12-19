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
- `src/ui.js`, `ui.css`: the parchment map screen.

## Tests (Node; the phone test needs Playwright and a static server on port 8800)

```bash
node tests/sim.js 170 standard   # about 1,000 bot runs, six styles: errors, stuck runs, win rates, endings
node tests/replay.js 300         # save mid-run, load in a fresh sandbox, the run must match
node tests/phone.js /tmp/shots   # plays on a phone screen upright and sideways, screenshots, page errors
```
