# Shelf entry for Neoterica

Folder: copy this folder to `games/neoterica/` (`sh tools/add-game.sh <this folder> neoterica neo`) and `cover.jpg` to `covers/neoterica.jpg`. add-game.sh replaces `config.js` and adds `../../arcade-report.js` after `js/ui.js`; the `tests/` folder is left out by the script.

## games.js entry

```js
  {
    id: 'neoterica', prefix: 'neo', name: 'Neoterica', players: '1 player', time: 'about 30 to 60 minutes a tank', band: '#4fe0cf',
    blurb: 'Grow a tiny, fast-living people in a glass tank on your lab bench. Warn them of the crises your machines will send, watch them prepare, and sell what they invent, while six nosy government agencies watch your lab. Lie to them if it pays. Or switch sides and play the tiny people, building a secret Shield under the giant\'s nose.',
    how: 'Play alone. Endless tank, a seven-habitat campaign, or play the Neoterics.',
    added: '2026-12-24'
  },
```

## README table row

```
| Neoterica | `games/neoterica` | 3D god game: a reclusive inventor grows a tiny, fast-living people under glass, warns them of crises made by bench machines (63 kinds, done by hand), and sells what they invent on a living market with buyers who remember you and agencies who watch you. Ticker-tape messages (fill in the blanks or write your own), lies that can be caught, a secret Shield, 15 sicknesses and a graveyard, a lab tech tree, 101 endings with ranks and Legacy grades, and a mode where you play the tiny people. No online play. |
```

## What's new
Suggested commit line: `Add Neoterica: grow a tiny people under glass, warn them, sell what they invent, and keep the agencies from noticing`

## Notes
- Prefix `neo`. No online play, so no rooms; the prefix names the saved-game marker (`arcade:save:neo`). `config.js` sets `prefix: 'neo'`; on the shelf it is replaced as usual.
- Result: `arcade:result` with `game: 'neoterica'`, `mode: 'bots'`, `matchId: 'local-<seed>'`, one player (`local: true`, `place: 1`, `won` = a winning end, `score` = the Legacy score), posted once when a game ends (inventor and Neoteric modes).
- Saves: the game keeps its own autosave and 12 named slots per profile (`neo_auto_<profile>`, `neo_slots_<profile>`); the shelf card holds a label only. Older saves load (a migration fills new fields).
- Player: the first profile takes the name in `arcade:profile`; renaming the current profile writes it back (the pet is kept). `arcade:cid` goes into the result.
- The kit's Continue card is not mounted (its ✕ uses `confirm()`, which this game avoids); the game's own Continue and `?resume=1` are used instead. ⏸ opens the kit's pause sheet (Resume / Save and quit).
- Fonts: system fonts only. Nothing is fetched; the game plays with no network.
