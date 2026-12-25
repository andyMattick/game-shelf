# Shelf entry for Last Stand

Folder: copy this folder to `games/last-stand/` and `cover.jpg` to `covers/last-stand.jpg`.

## games.js entry

```js
  {
    id: 'last-stand', prefix: 'ls', name: 'Last Stand', players: '1 to 4 players', time: 'about 45-60 minutes', band: '#e0913a',
    blurb: 'Good news: you discovered alien life three times. Bad news: they all want you dead. Lead the resistance in three of five cities against three of six unknown alien races, or play a race. Simultaneous secret rounds and a Field Guide to work out who you are fighting.',
    added: '2026-12-09'
  },
```

## README table row

```
| Last Stand | `games/last-stand` | The resistance against three of six hidden alien races in three of five cities (Atlanta, Chicago, San Francisco, Washington D.C., San Antonio): simultaneous sealed rounds, cities that change for good, a Field Guide to deduce each race, two networks between the cities, the invisible Unseen, a Spire raised from salvage, nests that breed, a machine mind that hijacks your gear, 15 combined alien attacks, bots that never peek |
```

Room prefix: `ls` (rooms look like `ls-room-ABCDE`). `config.js` sets `prefix: 'ls'`; on the shelf it is replaced as usual.
The online room uses the shelf's existing `arcade_rooms` table and functions unchanged (no database change).
