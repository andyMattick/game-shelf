# Lanternmoor

**Original game *Neon Asphalt* by Justin Mattick.** Reskinned as a medieval fantasy for Andy's Game Shelf on
Dec 10, 2026. Andy asked for it "not straight up GTA": the same game, with monsters instead of gangs, horses and carts
instead of cars, and quests like rescuing a princess. The rules, physics, camera, numbers and screens are Justin's;
what changed is the theme (names, words, art, sounds), plus the few new pieces a medieval world needed (below).

## The game

Top-down open world, the same camera as the original. Five walled realms, each with its own map, monster clans and a
dragon: Thornwick (river town and castle), Saltmere (harbour), Emberforge (forges and an orc stronghold), Sandreach
(desert) and Frosthollow (snow). The dragon Nightglass stole the Great Lantern; each realm's dragon guards a Lantern Shard.
Earn gold to free a realm, then ride the King's Road to the next.

- Borrow any mount or cart (press E / tap ✋), ride, fight with medieval arms, take quests from quest bells
  (gold = story, teal = side jobs), mount jobs (coach, healer, bucket brigade, bounty), odd jobs, shops.
- Notoriety (shields 0 to 6) brings the Town Watch: watchmen, watch riders, barricades, knights, a watch griffin,
  the royal cavalry, a siege engine. At 6 shields a dragon may fly over.
- 1 player, or 2 on one screen (split screen). Touch controls on phones (stick, attack, mount/use, action, job).

### Standing: jobs from every group

Built on Justin's own gang-respect system (`S.respect`), now kept per group instead of per gang. Ten groups each have a
banner post in their colour in every realm where they live (map, minimap, big map): the Crown and the Watch, Townsfolk
and Guilds, the Lantern Thieves' Guild (in every realm), and the goblin, kobold, skeleton, wolf-folk, troll, orc and
vampire kinds. Each gives 4 jobs (the 4th opens at Trusted); 40 jobs in all. A job raises the giver (+15), lowers its
rivals (-8 each) and the group it is against (-12); story quests raise the person who asked (+10) and lower the clan they
fight (-10). The card shows the changes before you accept. Ranks: Hated, Hostile, Wary, Neutral, Friendly, Trusted,
Champion. The story and the dragons stay open at any standing. ☰ → Standing shows every group, its rank and what it
gives you right now.

Rivals: the Crown vs vampires, orcs and thieves; townsfolk vs trolls, goblins and skeletons; goblins vs kobolds;
wolf-folk vs vampires; trolls vs orcs; skeletons vs vampires; kobolds vs thieves.

### Monster clans, weakest to strongest

| Rank | Kind | Clans |
|---|---|---|
| 1 | Goblins, kobolds | Red Cap Goblins, Dune Goblins, Saltscale Kobolds, Cinder Kobolds |
| 2 | Skeletons | Rattlebone Skeletons, The Drowned Crew |
| 3 | Wolf-folk, trolls | Dustfang Pack, Frostfang Pack, Underbridge Trolls, Ash Trolls |
| 4 | Orcs, vampires | Ironjaw Orc Warband, Sandtusk Orcs, Grimhold Orcs; Court of Countess Morvane, Night Court of Count Silvane (mostly out at night: thralls, vampire knights, bat swarms) |
| Top | Dragons | Ashgrin the Ember Dragon, Brinescale the Sea Wyrm, Cinderjaw the Cave-Drake, Sunscorch the Golden, Nightglass the Lantern-Eater |

## Files

| File | What it is |
|---|---|
| `index.html` | Justin's game with the theme changes (all words, colours, fonts, sounds) and the hooks below |
| `data.js` | Realms, clans, dragons, the 45 story quests and 5 dragon Grand Quests, bards, districts (pure data) |
| `progress.js` | Gold, multiplier, realm freeing and penalties, moved out unchanged so the engine checks can use them |
| `lm-art.js` | All the art, drawn in code: mounts with walking legs, carts with turning wheels, villagers, monsters, dragons, buildings, ground |
| `lm-factions.js` | Standing: group posts, their jobs and cards, perks and penalties by rank, the Standing page |
| `lm-world.js` | New medieval pieces: landmarks, camp objects, quiet grabs, hunts, dragons, monster melee, vampires at night, touch controls |
| `shelf.js` | Shelf bridge: Continue card, pause sheet, back link, score pad result |
| `config.js`, `net.js`, `save.js`, `lobby.js` | The shelf kit, unchanged |
| `api.js` | Engine API for the pipeline checks and golden replays (the browser never loads it) |
| `unity/golden/` | Golden replays |
| `cover.jpg` | Shelf cover (made by `tests/make-cover.js` from a real scene) |
| `tests/` | Tests (below); not copied to the shelf |

## What changed besides words and art

- Gang hideout objects you wreck became camp objects (barricades, altars, tents, catapults, obelisks).
- New quest kinds built from the old steps: quiet grabs (night, guards with sight cones; being seen fails the
  quest), hunts (a big beast), defends, and dragon boss fights with two angry phases.
- Monsters fight up close with clubs and claws; vampires mostly come out at night.
- Mugging people became pickpocketing; mounts that are worn out kick up dust instead of exploding in fire.
- Two bugs from the original fixed: "wait" and "bomb" quest steps always failed "Out of time", and on a slow frame one
  E press could mount and dismount at once.
- Phone layout: touch controls, top bar that fits 390 px, messages and banners that fit the screen.

## Tests

`NODE_PATH=$(npm root -g) node tests/<file>`: `smoke.js` (phone, landscape, desktop: start, ride, fight, rescue quest,
notoriety, save, reload, continue), `save.js`, `quests.js` (all 45 story quests, 5 Grand Quests and 40 group jobs play to the end; group jobs in every realm where the group lives, and standing moves the way the card says),
`terms.js` (no city-crime words left in anything a player can read), `sim.js` and `pacing-test.js` (1,000 campaigns, split between a story-first player and players who side with each group; every kind must finish),
`engine.js`, `video.js` (phone video), `make-cover.js`. Plus `node shelf-repo/pipeline/checks/run-all.mjs <folder>`.
