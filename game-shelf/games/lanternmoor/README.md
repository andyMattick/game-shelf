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
- Riding (Dec 10, 2026, Andy: "Riding the horses is really weird"): the player's land mounts no longer use Justin's car
  steering. Point the stick (now analog) or WASD / arrows where you want to go on screen, allowing for the camera's turn;
  the mount turns to face it and goes. A small push walks, more trots or canters, a full push reaches the old top speed
  (★ is still the gallop burst). Let go to stop; point behind to wheel round. No reversing beyond a step, no drift,
  skids or spin-outs, no bouncing off walls; it steps round a cart or wall corner right ahead. Gait bob, a lean into
  turns, hoof clip-clop and dust at a canter. Folk are nudged aside at a walk or trot and knocked down only at a canter
  or gallop. Code: `G.ride` in `lm-world.js`, hooked at the top of Justin's `G.drive`; the computer riders, boats and
  flyers keep his physics. Roping a cart and hitching a wagon no longer need backing up (stop beside it, F).
- Borrow anything (Dec 10, 2026, Andy: "Make sure I can steal any vehicle"): every mount, cart, coach, boat and flyer
  can be taken with ✋. Riders are pulled off; a Watch mount (patrol, barricade, knights, cavalry, Captain Thorne, the
  siege engine, river watch boat) raises notoriety; a monster clan's mount lowers standing with that clan. The Watch
  griffin lands by the Watch House when it gives up a chase, and can be taken there. Not rideable, with a message:
  dragons, camp objects, and the carriage you are escorting (its coachman keeps the reins).
- Phone text (Dec 10, 2026): nothing covers the rider. Big banners queue like messages (one at a time); a toast that
  only repeats the banner is dropped. On phones one item shows at a time in a dark card: portrait under the quest line,
  above the rider; landscape in a left column under the top bar. The ✋/★/📜 pill sits just under the rider in portrait
  and above it in landscape. Word pop-ups over your own rider are skipped on phones. Touch screens never show keyboard
  letters: `G.keysToTouch` turns E/F/J/H/M/I/Tab/Space into ✋ ★ 📜 🐴 🗺 🎒 ⚔️ in every prompt, toast, banner, card and
  canvas label; hints for keys with no touch control (G pickpocket, X pop honey bombs, R next bard) are left out. The
  smoke test fails if a touch screenshot shows a keyboard letter.
- Sound on phones (Dec 10, 2026, Andy: "I didn't hear sound on the phone"): `G.audio()` runs on the first touch,
  pointer, click or key and on later taps until the AudioContext is running (also after the phone locks). On iPhone it
  sets `navigator.audioSession.type='playback'` and plays a silent looping `<audio>` (a tiny generated WAV) so the
  silent switch doesn't mute the game. A "🔊 Sound on" note the first time; ☰ → Sound turns it off and on.
- Where to go (Dec 10, 2026, Andy: "I can't see where to go"): the quest target's colour is gold for story quests, teal
  for side and mount jobs, a group's colour for its jobs. Minimap: a pulsing marker, or an arrow on its edge with the
  distance, and a dotted line along the roads (the same flow field the computer riders use). Big map: the same line.
  Game screen: a big head-and-shaft arrow just in front of the rider, placed where the controls, the pill and the
  message card don't cover it (the pill moves aside for it), and a chevron at the screen edge when the target is far
  off screen. No quest: the minimap points at the nearest ringing bell. Code: the last block of `lm-world.js`.
- A boat quest step no longer fails with "No boats here" when the pier boats are stored away (far off): it ties up a
  rowboat at the nearest water.

## Tests

`NODE_PATH=$(npm root -g) node tests/<file>`: `smoke.js` (phone, landscape, desktop: start, ride, fight, rescue quest,
notoriety, save, reload, continue), `save.js`, `quests.js` (all 45 story quests, 5 Grand Quests and 40 group jobs play to the end; group jobs in every realm where the group lives, and standing moves the way the card says),
`terms.js` (no city-crime words left in anything a player can read), `sim.js` and `pacing-test.js` (1,000 campaigns, split between a story-first player and players who side with each group; every kind must finish),
`sound.js` (iPhone: sound unlocks on the first tap, silent-switch loop, hooves reach the audio graph, ☰ → Sound), `nav.js` (quest target colours, road route, arrow, steps, idle bell), `borrow.js` (walk up to one of every kind of mount and take it; ridden, Watch and clan mounts; the landed Watch griffin; the exceptions and their messages),
`engine.js`, `video.js` (phone video), `make-cover.js`. Plus `node shelf-repo/pipeline/checks/run-all.mjs <folder>`.
