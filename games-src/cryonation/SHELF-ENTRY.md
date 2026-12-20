# Shelf entry for CryoNation

Folder: `sh game-shelf/tools/add-game.sh games-src/cryonation cryonation cn` (from the repo root, run inside
`game-shelf/`: `cd game-shelf && sh tools/add-game.sh ../games-src/cryonation cryonation cn`), and `cover.jpg` to
`covers/cryonation.jpg`. **Then add the score pad line by hand** (add-game.sh looks for `ui.js`; the Colony's
script is `colony-ui.js`): `sed -i 's#<script src="colony-ui.js?v=3"></script>#&\n<script src="../../arcade-report.js?v=2"></script>#' games/cryonation/index.html`.

## games.js entry

```js
  {
    id: 'cryonation', prefix: 'cn', name: 'CryoNation', players: '1 player vs 3 bots', time: 'about 20 to 40 minutes', band: '#6fb3a8',
    blurb: 'Four layers of a frozen cryo-stack wake onto an ice planet. Lead one of them: wake colonists, deal missions, build, and send your people out to the wreck, the vents, the ice caves and down the Hole, while the planet fights you or helps you. Nine Czars rule the colony and lose their seats when they fail; the Aether climbs toward disaster; ANGEL forecasts, and sometimes holds the truth back. Most influence when the last sleeper wakes wins.',
    how: 'Play against three bots. A guided first round shows each step. Saves after every move.',
    added: '2026-12-18'
  },
```

## README table row

```
| CryoNation (prototype) | `games/cryonation` | Jeremy Mattick's game. The Colony: Andy's board game of sending people across a frozen planet (nine Czars with automatic removals, soldier dice against threat, the Hole and the laser, Aether disasters, planet cards), played against three bots on top of the doctrine-and-schism stack simulation (ANGEL, schisms, the Overbuild). Pure, seeded engine with JSON data and goldens for a Unity/Godot port. |
```

## What's new

Suggested commit line (Dec 19): `CryoNation: the Colony, Andy's board game on top of the stack: send people out across a frozen planet, nine Czars, dice, the Hole and the laser`

## Notes

Prefix `cn`; no online rooms. Saves: `arcade:save:cn` (the Colony's whole state, 60 to 130 KB) after every decision and
every 10 s; the stack slice (`stack.html`) saves apart as `arcade:save:cnstack`. Settings: `cn:sound`, `cn:guide`, `cn:speed` (1, 2 or 4; the old `cn:fast` still reads as 2×) (and the slice's `cn:tour`). The game posts `arcade:result` with
`game: 'cryonation'`, `mode: 'bots'` when a session ends. No fonts or files are fetched.
