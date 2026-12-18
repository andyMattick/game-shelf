# Shelf entry for Lanternmoor

**Lanternmoor is Justin Mattick's game** (Andy's brother): it is his *Neon Asphalt*, reskinned as a medieval fantasy
at Andy's request (Dec 10, 2026). Credit him wherever the game is listed: the `by` field below puts his name on the
shelf card and the game sheet, the title screen says "Original game *Neon Asphalt* by Justin Mattick", and so does the
cover.

Folder: copy this folder to `games/lanternmoor/` (`sh tools/add-game.sh <this folder> lanternmoor lm`) and
`cover.jpg` to `covers/lanternmoor.jpg`. (The folder is still called `neon-asphalt` on disk; the game id is `lanternmoor`.)

## games.js entry

```js
  {
    id: 'lanternmoor', prefix: 'lm', name: 'Lanternmoor', by: 'Justin Mattick', players: '1 player, or 2 on one screen', time: 'about 20 to 40 minutes a realm', band: '#c98a2b',
    blurb: 'A dragon stole the Great Lantern. Follow the main quest through five walled realms on a borrowed horse, cart or rowboat, rescue a princess from the trolls, sneak past vampire guards, and beat goblins, skeletons, wolf-folk, orcs and five dragons. Every group, monsters and people, has jobs and gear for you in its halls: help one and its rivals remember.',
    how: 'Play alone, or two players on one screen (split screen).',
    added: '2026-12-10'
  },
```

## README table row

```
| Lanternmoor | `games/lanternmoor` | Justin Mattick's top-down open-world game (originally *Neon Asphalt*), reskinned as a medieval fantasy: five walled realms, mounts and carts, monster clans (goblins, kobolds, skeletons, wolf-folk, trolls, orcs, vampires), 45 story quests, five dragon Grand Quests and 40 jobs from ten groups whose standing rises and falls with your choices (ten kinds of quest), the Town Watch and its notoriety shields, side jobs, shops and a 2-player split screen. Touch controls on phones. No online play. |
```

## What's new

`updates.js` is made from git history, so the note comes from the commit's first line. Suggested:
`Add Lanternmoor: Justin Mattick's Neon Asphalt as a medieval adventure with monsters, dragons and quests, with save and continue, phone controls and the shelf's tests`
Then run `node game-shelf/tools/whats-new.mjs` and commit `updates.js`.

Stage 1 (Dec 10, 2026), suggested line: `Lanternmoor: a main quest through all five realms, a Done card that always shows
what is next, a Quest log, group halls and gear, town shops with jobs and the wagon painter`

Stage 2 (Dec 11, 2026), suggested line: `Lanternmoor: escape the Watch House cells, the impound yard, a secret hideout in
every realm, camels, reindeer and mules, hired companions, and a zoomable map of the whole kingdom`

Stage 3 (Dec 11, 2026), suggested line: `Lanternmoor: the King's Road round every realm, an island ferry, travel between
realms by road, mail coach, ferry or griffin with road events on the way, and an illustrated map of the kingdom`

Suggestion box (Dec 18, 2026), suggested line: `Lanternmoor: row the river out to sea through two drawbridges, one person
gives each main quest step, choose your goal at a new game, a Side quests page, standing rewards, new jail escapes, a drawn map
legend, and quests spread across town`

## Notes

Room prefix: `lm`. There is no online play, so no rooms are made; the prefix only names the saved-game marker
(`arcade:save:lm`). `config.js` sets `prefix: 'lm'`; on the shelf it is replaced as usual.
The game reports `arcade:result` with `game: 'lanternmoor'` and `mode: 'bots'` when the last Grand Quest
(Nightglass) is won and on game over.
The game keeps its own saves in `localStorage['lanternmoor.save2']` (three slots; `lanternmoor.save1` is the old
one-slot save, read once and upgraded) and settings in `['lanternmoor.settings']`. Standing with each group is part of the save (`respect`, `fnext`, `fdone`); the shelf's Continue card only
labels the slot. Stage 1 adds only `shopNext` (which shop job is next); the main quest's progress is read from the
quest counters already in the save, so older saves load unchanged. Stage 2 adds `impound`, `hideFound`, `rumour`,
`crew`, `jailed`, `visited` and `seenZ`, all optional. Stage 3 adds no save fields (it uses `tod` and `visited`). Dec 18 adds `goal`, `won` and `jailScn`, all optional (an old save keeps the Lantern goal).
`index.html` adds `../../arcade-report.js` itself when it runs under `/games/`, so add-game.sh's insert is skipped.
Fonts: Cinzel and Inter from Google Fonts, with Georgia / system fallbacks, like the other games; nothing else is
fetched, and the game plays with no network.
