# Shelf entry for End of Track

Folder: copy this folder to `games/end-of-track/` and `cover.jpg` to `covers/end-of-track.jpg`.

## games.js entry

```js
  {
    id: 'end-of-track', prefix: 'et', name: 'End of Track', players: '2 or 4 players', time: 'about 60 to 90 minutes', band: '#7a2a14',
    blurb: 'Race to build the first railroad across the 1860s West, hex by hex over rivers, the Rockies and the Sierra, always one payday from bankruptcy.',
    added: '2026-11-30'
  },
```

## README table row

```
| End of Track | `games/end-of-track` | Our 1860s transcontinental railroad race on a 2,574-hex 3D map of the real West (Missouri to the Pacific): 2 lines race west to the coast, or 2 east and 2 west race for the golden spike; supplies, haul, a shared labour pool with morale, payday and bankruptcy auctions, government bonds, secret land speculation against public surveys, 2 to 4 real route choices per stretch (scout ahead, compare, commit), terrain with grade, ground, water, regions and features (coal seams, springs, forts, mines, hidden quicksand and gold strikes), freight, mail and passenger contracts, a money panel with a payday forecast, a guided tour and a 💡 advice line, a town deck, towns that boom and die, ten Native nations (not played) to deal with, winter and blizzards, fog-honest bots with secret personalities |
```

Room prefix: `et` (rooms look like `et-room-ABCDE`). `config.js` sets `prefix: 'et'`; on the shelf it is replaced as usual.

The game reports `arcade:result` with `game: 'end-of-track'` once per game: `place` is the wealth ranking, the richest
player gets `won: true`, `score` is final wealth in $k (it can be negative; a bankrupt player scores 0). `mode` is
`bots` or `online`.

`GameSave.whoMoves` returns the `cid` of the human who has to move now (`ET.actor`: their town card, their turn, or
their sealed bid in a bankruptcy auction); bots never count. Pause, save and Continue use `save.js`
as in the other games (local saves under `et:`, online rooms resume from the room document).

Hidden information never leaves the owner's seat in the view (`ET.view`): land holdings, secret deposit finds, the deck
order, the dice, rival bots' personalities, unopened auction bids, each line's committed route, where its scouts
looked, and the land's hidden features (quicksand, washouts, easy grades, gold strikes) that seat has not found.

v2 (Dec 1, 2026) adds `help.js` (the advice line and the tour); copy it with the rest of the folder. The room document holds the whole state, as in
the other shelf games; every screen draws only its own seat's view.
