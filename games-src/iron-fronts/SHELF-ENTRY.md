# Shelf entry for Iron Fronts

Folder: copy this folder to `games/iron-fronts/` and `cover.jpg` to `covers/iron-fronts.jpg`.

## games.js entry

```js
  {
    id: 'iron-fronts', prefix: 'if', name: 'Iron Fronts', players: '2 or 3 players', time: 'about 45 to 60 minutes', band: '#c9a24a',
    blurb: 'World war on a 3D relief map: the Eastern Front 1941 or the Pacific 1941. Buy armies, fleets and air forces, land troops from the sea, fight battles in rounds of dice.',
    added: '2026-11-28'
  },
```

## README table row

```
| Iron Fronts | `games/iron-fronts` | Our Axis & Allies-style world war, first two theaters (Eastern Front 1941, Pacific 1941): buy, move, battle dice with casualty choice, transports and landings, carriers, strategic bombing, short or to-the-finish wars, fog-honest bots with secret personalities |
```

Room prefix: `if` (rooms look like `if-room-ABCDE`). `config.js` sets `prefix: 'if'`; on the shelf it is replaced as usual.
The game reports `arcade:result` with `game: 'iron-fronts'`; everyone on the winning side (Axis or Allies) gets `won: true`.
