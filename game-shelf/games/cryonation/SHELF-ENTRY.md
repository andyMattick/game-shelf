# Shelf entry for CryoNation

Folder: `sh game-shelf/tools/add-game.sh games-src/cryonation cryonation cn` (from the repo root, run inside
`game-shelf/`: `cd game-shelf && sh tools/add-game.sh ../games-src/cryonation cryonation cn`), and `cover.jpg` to
`covers/cryonation.jpg`.

## games.js entry

```js
  {
    id: 'cryonation', prefix: 'cn', name: 'CryoNation', players: '1 player', time: 'about 20, 45 or 90 minutes', band: '#6fb3a8',
    blurb: 'Humanity froze itself into a cryo-stack, and belief is installed at thaw. Lead the merchant Midsole, read four layers whose creeds harden, strain and split, trade, squeeze or rewrite them with engineered worms, and live with ANGEL, the AI that decides who wakes and what they are told. The terraformers above are coming. Nobody can stop them.',
    how: 'Play alone against the simulation. Pause any time.',
    added: '2026-12-18'
  },
```

## README table row

```
| CryoNation (prototype) | `games/cryonation` | Doctrine-and-schism strategy slice headed for Steam: four layer civilizations whose installed creeds age, strain and split into new ones; worm operations; ANGEL's six rules, Escalation Ladder and Truth Suppression Protocol; one unpreventable Overbuild. Pure, seeded engine with JSON data and goldens for a Unity/Godot port. |
```

## What's new

Suggested commit line: `Add CryoNation: a doctrine-and-schism strategy slice in a frozen cryo-stack, with ANGEL, worm operations and the Overbuild`

## Notes

Prefix `cn`; no online rooms. Saves: `arcade:save:cn` (the whole state, about 60–80 KB) through `GameSave.autosave`
every 10 s and after every decision. Settings: `cn:sound`, `cn:tour`. The game posts `arcade:result` with
`game: 'cryonation'`, `mode: 'bots'` when a session ends. No fonts or files are fetched.
