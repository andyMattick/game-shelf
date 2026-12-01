# Shelf entry for Chasing Jesse James

Folder: copy this folder to `games/jesse-james/` and `cover.jpg` to `covers/jesse-james.jpg`.

## games.js entry

```js
  {
    id: 'jesse-james', prefix: 'jj', name: 'Chasing Jesse James', players: '2 to 6 players', time: 'about 30 to 45 minutes', band: '#a8382c',
    blurb: 'An outlaw hides on 200 stops of the 1870s border country. The posse rides by horse, stagecoach and train; he robs banks, changes clothes and steals horses to stay ahead.',
    added: '2026-11-29'
  },
```

## README table row

```
| Chasing Jesse James | `games/jesse-james` | Our hidden-movement chase (the Scotland Yard idea, Old West): Jesse vs a posse of 2 to 5 lawmen on 200 stops of the Missouri-Kansas border, on foot, horse, stagecoach, train and riverboat, bank robberies, "recognized" errands, sealed travel log checked at the end, fog-honest bots with secret personalities |
```

Room prefix: `jj` (rooms look like `jj-room-ABCDE`). `config.js` sets `prefix: 'jj'`; on the shelf it is replaced as usual.
The game reports `arcade:result` with `game: 'jesse-james'`; everyone on the winning side (Jesse, or the whole posse) gets `won: true`; Jesse's score is his loot.
Online, Jesse's stop never goes into the room: it stays in `localStorage['jj:sec:<code>']` on Jesse's device (the host's for a bot Jesse).
