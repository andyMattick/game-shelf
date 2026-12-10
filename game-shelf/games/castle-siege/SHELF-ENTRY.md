# Shelf entry for Castle Siege

**Castle Siege is Justin Mattick's game** (Andy's brother). Credit him wherever the game is listed: the `by` field below
puts his name on the shelf card and the game sheet, the game's menu says "A game by Justin Mattick", and so does the cover.

Folder: copy this folder to `games/castle-siege/` (`sh tools/add-game.sh <this folder> castle-siege cs`) and
`cover.jpg` to `covers/castle-siege.jpg`.

## games.js entry

```js
  {
    id: 'castle-siege', prefix: 'cs', name: 'Castle Siege', by: 'Justin Mattick', players: '1 player vs the computer, or 2 on one device', time: 'about 15 to 30 minutes a battle', band: '#9e2b25',
    blurb: 'Storm a castle or hold it. Send peasants for food, wood, stone and gold, raise an army, and break the walls with rams, ladders and trebuchets. Twelve castles to take, twelve to hold, and a designer to build your own.',
    added: '2026-12-10'
  },
```

## README table row

```
| Castle Siege | `games/castle-siege` | Justin Mattick's real-time siege in 3D (Babylon.js): attack or defend 12 campaign castles against the computer, or two players on one device (Turns or Live); peasants gather four resources, three ages, heroes with abilities, siege engines, four ways to win, a Castle Designer, a Sandbox and two guided tutorials. No online play. |
```

## What's new

`updates.js` is made from git history, so the note comes from the commit's first line. Suggested:
`Add Castle Siege: Justin Mattick's castle battle game, with save and continue, phone fixes and the shelf's tests`
(whats-new.mjs shows it as "Added to the shelf: Justin Mattick's castle battle game, ..."). Then run
`node game-shelf/tools/whats-new.mjs` and commit `updates.js`.

## Notes

Room prefix: `cs`. There is no online play, so no rooms are made; the prefix only names the saved-game marker
(`arcade:save:cs`). `config.js` sets `prefix: 'cs'`; on the shelf it is replaced as usual.
The game reports `arcade:result` with `game: 'castle-siege'` after campaign battles (`mode: 'bots'`) and 2-player
battles (`mode: 'pass'`; both sides are people on this device). Sandbox and tutorial battles are not reported.
The game keeps its own save in `localStorage['castleSiege.save']` (coins, upgrades, campaign progress, designs and the
battle in progress); the shelf's Continue card only labels that battle.
