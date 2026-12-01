# Shelf entry for Breach Line

Folder: copy this folder to `games/breach-line/` and `cover.jpg` to `covers/breach-line.jpg`.

## games.js entry

```js
  {
    id: 'breach-line', prefix: 'bl', name: 'Breach Line', players: '1 to 4 players, co-op or as the Hive', time: 'about 40 to 60 minutes', band: '#ff8a2a',
    blurb: 'Giant bugs crawl out of an ocean rift toward the sea wall. Hold the line with cards and three giant mechs, beat the bosses, then dive into the rift to kill the Hive Mother. Or play the Hive.',
    added: '2026-11-30'
  },
```

## README table row

```
| Breach Line | `games/breach-line` | Our reverse Castle Panic with giant mechs: bugs crawl out of an ocean rift ring by ring; colour-and-ring hit cards, three mechs that move, brawl, block, level up and gear up; bosses that grow with the swarm; raids into the hive cavern against a three-phase Hive Mother; co-op 1-4 vs the Hive bot (Easy/Normal/Hard), or play the Hive vs defender bots, or online with a human Hive |
```

Room prefix: `bl` (rooms look like `bl-room-ABCDE`). `config.js` sets `prefix: 'bl'`; on the shelf it is replaced as usual.
The game reports `arcade:result` with `game: 'breach-line'`; when the rift is sealed every defender gets `won: true`;
when the coast falls the Hive player does. Turn alerts: `GameSave.whoMoves` returns the person the game is waiting on
(a defender on their turn or answering a trade, or the Hive player on its turn and during raids).
