# Shelf entry for Silent Deep

Folder: copy this folder to `games/silent-deep/` and `cover.jpg` to `covers/silent-deep.jpg`.
This replaces the old "coming soon" entry: drop its `soon: true`.

## games.js entry

```js
  {
    id: 'silent-deep', prefix: 'sd', name: 'Silent Deep', players: '1 to 4 players: the submarine or the alien fleet', time: 'about 20 to 30 minutes', band: '#0d4a3f',
    blurb: 'Captain Nemo\'s brass submarine against an alien fleet that hears the sea only through its buoys. Slip past on a secret errand, or call the salvos: was that ripple the Nautilus, or the giant squid?',
    added: '2026-11-30'
  },
```

## README table row

```
| Silent Deep | `games/silent-deep` | Hidden-movement hunt, 1870 below and alien above: the Nautilus moves in secret on a secret objective (a harbour, the sunken city, or a raid) while the alien fleet reads ripples off a grid of listening buoys and calls salvos on squares ("B7!"). Simultaneous sealed orders; a giant squid, a sea serpent and jellyfish make the same ripples as the sub. The Hunt (1 sub vs 1-3 commanders), Two Subs (co-op or duel); vs bots, one device with a curtain, or online by room code (the room never holds the sub) |
```

Room prefix: `sd` (rooms look like `sd-room-ABCDE`). `config.js` sets `prefix: 'sd'`; on the shelf it is replaced as usual.
The game reports `arcade:result` with `game: 'silent-deep'`; when a sub completes its objective every player on the
sub side gets `won: true` (in a duel only the sub that did it); when the fleet holds or sinks it, every commander does.
Turn alerts: `GameSave.whoMoves` returns the people whose orders the turn is still waiting on (a sub that hasn't
sealed, a commander who hasn't sent orders).
