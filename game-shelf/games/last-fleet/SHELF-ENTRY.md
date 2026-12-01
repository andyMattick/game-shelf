# Shelf entry for Last Fleet

Folder: copy this folder to `games/last-fleet/` and `cover.jpg` to `covers/last-fleet.jpg`.

## games.js entry

Replaces the existing "soon" entry (it drops `soon: true`):

```js
  {
    id: 'last-fleet', prefix: 'lf', name: 'Last Fleet', players: '2 to 5 players', time: 'about 30, 60 or 90+ minutes', band: '#3a4f8a',
    blurb: 'Run a relay of four battle stations round a galaxy of star systems: drop troopers on bug worlds, land miners, build bases your rivals pay to refuel at, and fight them ship to ship, while hive mothers spread and outbreaks chain across the Reach. Someone may be working for the bugs.',
    added: '2026-12-01'
  }
```

## README table row

```
| Last Fleet | `games/last-fleet` | Our space game: a Solar Quest-style track of star systems round a neutral shipyard, each player running a relay of 4 battle stations (10-20 ships each); troopers clear the bugs in automated surface battles (watch or skip), miners dig, the next station through lifts the ore; bases charge rivals for fuel, with guns, shields, silos, minefields and platforms; automated space battles from stances and targets; a Pandemic-style infestation deck (levels, hive mothers, outbreak chains, surges, an outbreak meter); optional hidden traitor; fog-honest bots with six secret personalities; 2-5 fleets, short/standard/long maps |
```

Room prefix: `lf` (rooms look like `lf-room-ABCDE`). `config.js` sets `prefix: 'lf'`; on the shelf it is replaced as usual.

The game reports `arcade:result` with `game: 'last-fleet'` once per game: `place` is the wealth ranking (a winning
traitor is placed first), the winner gets `won: true`, `score` is final wealth in credits. `mode` is `bots` or
`online`.

`GameSave.whoMoves` returns the `cid` of the human whose turn it is (`LF.actor`); bots never count. Pause, save and
Continue use `save.js` as in the other games (local saves under `lf:`, online rooms resume from the room document).

Hidden information never leaves its owner's seat in the view (`LF.view`): the deck order and the surge schedule, the
dice, rivals' cargo, bots' personalities, who the traitor is, and the bugs and richness of worlds you haven't scouted.
The room document holds the whole state, as in the other shelf games; every screen draws only its own seat's view.
