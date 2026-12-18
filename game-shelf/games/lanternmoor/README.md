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
| `lm-quests.js` | Stage 1: the main quest's givers, the Done → next card, the next goal between quests, the chapter tab, ☰ → Quest log |
| `lm-goals.js` | Dec 18: the goal you choose at a new game (Lantern, Free the Realms, Dragon Slayer), winning it, and ☰ → Side quests |
| `lm-jail.js` | Stage 2: the cells and the ways out, the impound yard, secret hideouts, towing, calling mounts, crew |
| `lm-map.js` | Stage 2: the full-screen kingdom map |
| `lm-mapart.js` | The kingdom map's illustrated art (painted once, cached) |
| `lm-roads.js` | Stage 3: the King's Road and its gates, the island ferry and barges, travel between realms, road events |
| `lm-town.js` | Stage 1: the bakery and chandler, shop menus and shop jobs, the wagon painter's card, passers-by and cart drivers with quick jobs |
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

## Stage 1 (Dec 10, 2026): clear missions and the main quest

From Andy and Justin's suggestion box, (a) and (e). Andy: "The missions should be more clear. Once I do something, I
should see where the next things are."

- **The main quest, *The Great Lantern*** (data.js `MAIN`): one chapter per realm, five objectives each, 25 in all.
  An objective is one of the existing story quests or the realm's dragon; each chapter uses the first quests of its
  clans' chains in order, so nothing new was written and chains never jam. Each objective's notice is posted in its own
  district, so a chapter takes you round the whole realm. Progress is read from the save (`NAP.main`, from `S.mis` and
  `S.heists`): old saves show the right chapter with no migration. The other story quests stay on the gold bells.
- **Many places hand out the main objective**: its notice board (in its district), the town crier (in the tavern
  square), the tavern keeper (inside), the clan's gold bell, and a passer-by who waves you over when the others are far
  (gold ★ bubble). The card says "★ MAIN QUEST · SALTMERE 3 OF 5 · Realm 2 of 5".
- **Done → next** (lm-quests.js): finishing a step or a quest shows one short Done card at once ("✓ STEP 1 OF 2 DONE",
  "★ MAIN QUEST 1 OF 5 DONE"), whose second line is the next step or goal with its live distance. The arrow, the
  minimap marker and the quest line point at it in the same frame. Stale step banners are dropped instead of queued.
  Story text cards wait until the Done card has had its moment. When everything in front of the rider is covered, the
  arrow sits just behind the rider, still pointing the way.
- **Never no target**: between quests the quest line, the arrow, the minimap (with its road line) and the big map point
  at the next main objective's nearest giver; when a chapter is done, at the King's Road to the next realm; when that
  realm is locked, at the nearest paid work. The minimap also shows the nearest one or two job givers, smaller, in
  their own colours. A small tab under the quest line reads "★ Realm 2 of 5 · Saltmere · 3 of 5".
- **☰ → Quest log** (first tile; Pause → Quest log too): the quest you are on with every step (✓ done, ▶ now, ○ later),
  the main chapter, jobs by group, side jobs, the realm's other story bells and what you did. Every entry has Show me,
  which pins the arrow there until you arrive.
- **Halls and taverns** (lm-factions.js, data.js `HALLS`): each group gives its jobs at its banner post and at two halls
  or taverns inside its own part of the realm (monster kinds: their quarters of the map; the Watch: the castle and the
  gate; townsfolk: the tavern square and the farms; thieves: by the wagon painter and the horse market). Only the posts
  are on the minimap; all of them are on the big map.
- **Group gear** (data.js `GEAR`): each group sells its own arms from Friendly (for example the Watch's Heavy Crossbow,
  the trolls' Thunder Wand) and its own mount from Trusted (a Cavalry Horse, a Great Ram...), at its post and halls. The
  job card shows it under the standing changes; the Standing page lists it for every group.
- **Shops** (lm-town.js, data.js `SHOPS`): a new bakery and chandler in every realm, and the stables and wagon painter
  can now be walked into. Walking into any shop opens its menu: what it sells, and its work. Seven shops give 14 small
  jobs paid in gold (courier rounds, fetching carts, lighting lanterns, a chase, a brawl, a rescue, a race, a smash and
  grab), run as teal side jobs.
- **The wagon painter** (the old tack shop): ride a cart or horse in, pick new colours, pay a fee that grows with your
  notoriety (150, or 300 + 250 a shield), and the Watch loses you. A tip points at it the first time a chase gets to two
  shields.
- **Quick jobs**: passers-by and cart drivers sometimes wave you over (teal "!"): a lost cat, an urgent letter, goose
  thieves, or driving someone's cart to the horse market.
- **Engine API**: the bot does the main objective first when it picks a story quest; a campaign now ends when the five
  realms are free *and* the main quest is done. `tests/sim.js` checks every kind of player finishes the main quest in at
  least 85% of runs. The goldens were regenerated.

## Stage 2 (Dec 11, 2026): jail, impound, hideouts, stable and crew, and the kingdom map

From the suggestion box, idea (b), plus Andy's "Can we also get an expandable map of the whole kingdom?"

- **Caught by the Watch** (lm-jail.js): you land in the Watch House cells instead of losing progress. No gold is taken
  any more (`NAP.caught` only drops the multiplier); your arms, armour and the mount you were on go to the impound yard.
  A "How do I get out?" card offers: pick the lock (stand still at the cell door, then sneak past two guards whose
  lantern cones you can see; seen = back in the cell, try again), pay the fine (400, rising a little each time),
  bribe a guard (200; not if the Watch hates you), wait it out (20 s), or the Thieves' Guild springs you (free from
  Friendly with them). Sneaking out costs one shield. Afterwards the arrow points at the impound yard.
- **The impound yard**: a fenced lot by a warehouse near the Watch House in every realm. Pay Keeper Dunmore (200 a
  mount, 300 for your arms), or take a mount or break your arms chest open yourself (two shields). Your own mounts
  left on a road for 45 s while you are far away get towed there too.
- **Secret hideouts** (data.js `HIDEOUTS`): one per realm behind a well, a bookcase or a hay cart. You hear the rumour
  after your first quest in a realm, or from the tavern keeper (🗝 Rumours, which also pins the arrow). Until then it is
  just a well and stays off the map. Inside: bed (save, rest, heal), your stable, and notoriety drains while you hide.
  Ride up on a mount and it is stabled on the way in.
- **Stable and crew** (☰ → Stable & crew): call any stabled mount and it trots over. Each realm has its own mounts:
  camels in Sandreach, reindeer and reindeer sleds in Frosthollow, mules in Emberforge and Saltmere (drawn in
  lm-art.js). Groups that trust you (Trusted) lend a companion at their post and halls (600 gold, at most two); they
  follow you, catch up when you ride, and fight monsters beside you. Pickpocketing skips companions and quest givers.
- **The kingdom map** (lm-map.js, 🗺 or M): full screen. All five realms on one map (Thornwick by the western sea,
  Saltmere on the south coast, Emberforge in the forge peaks, Sandreach in the dune wastes, Frosthollow in the frost
  wilds), the King's Road between them, rivers and sea. Each realm shows its walls, districts, gold or ✓ freed or 🔒
  with the gold to go, its main quest chapter and 🐉✓ when its dragon is beaten. Realms and districts you haven't been
  to are fogged with "?". Pinch or wheel to zoom, drag to pan, + − Fit 👑 Kingdom 📍 Me buttons (48 px), smooth zoom.
  Tap a realm to zoom in; your realm shows every marker, your quest line and you; tap a marker for a card with Show me,
  or empty ground for a waypoint. Filters and Legend are drawers. The map has two layouts of the same kingdom: tall for phones held upright and
  wide for landscape, so the land fills the space between the title and the buttons; the zoom controls are one compact
  bar (+ − / Fit / Kingdom / Me, 44 px each) that the map keeps clear of; zoomed into a realm, its gold and status sit
  in the title card. For Stage 3: `G.KINGDOM` (layout, `routes`, rivers),
  `G.kingdomLayers` (extra drawing) and `G.onKingdomPlace(ci)` (a realm was tapped: fast travel can start there).
- **The map's art** (lm-mapart.js, Dec 11, Andy: "5 squares on an island is bad... I expect more"): an illustrated
  ink-and-watercolour sheet, painted once per layout into a cached canvas while the game is quiet (about 0.2 to 0.3 s
  on the test machine, so the map then opens in ~20 ms; a map frame is 10 to 20 ms): aged paper with grain, worn edges
  and folds; a noise coastline with capes, bays, islands and lakes, inked, with ripple lines; washed greens, ochre and
  grey-blue; tapering rivers; forests of inked trees (pines in the north), the Forge Peaks with smoking vents, the snowy
  Frost Wilds, stippled dunes, an oasis and mesas, hills, patchwork farms, Reedmere marsh; the King's Road as a double
  line with milestones and bridges; spaced italic region names; compass rose, cartouche, scale bar, sea serpent, ships,
  border. The realms are walled-city vignettes drawn live from their state (freed: banners and lantern glow; current: a
  pulse; locked: grey with a wax seal; not visited: pencil and "?"; dragon beaten: a crossed-out dragon; Nightglass
  circles Frosthollow until beaten). Zooming in crossfades to the realm's own street map in a paper frame on the same
  sheet. Buttons, title and cards are parchment and ink. Grey states are cached small images (a canvas filter was ~0.5 s
  a frame without a GPU).
- **Map art, round 2** (Dec 11, after a fresh review said "not yet"): the sheet is worked out once per layout and then
  drawn at any scale, so once a zoom settles the view is redrawn sharp at that zoom (no blown-up blur); the paper folds
  (read as seams) are gone and the watercolour washes no longer go muddy. Region and sea names and the cartouche are drawn
  live at a fixed screen size and fade out as you zoom into a realm. A mini key (King's Road, sea route, griffin, scale)
  sits in the corner. Realm tags are small inked banners beside the city (dark ink, a coin for gold), placed where
  nothing else is. A zoomed realm is a town plan (`planDraw` in lm-mapart.js): the realm's real streets, blocks,
  buildings, water, trees, the King's Road ring with a town wall and gate towers, district names; districts not visited
  get a light wash and a small "?" (never over a marker), and the edge fades into the sheet. Markers are inked pins,
  grouped with a red number where they overlap (tap to spread them out), kept inside the realm and clear of the buttons;
  bells say "quest" or "job". Locked realms show the grey city with its wax seal, and the unlock line wraps instead of
  being cut. In landscape the buttons share the top row, so the map fills the screen.
- **Map art, round 3** (Dec 11, second review): the zoomed realm is drawn as a town plan from a novel. Each city
  block is one hand-inked mass (wobbly outline, roof tone, pattern hatching, roof ridges, courtyards when there is room),
  streets are the cream gaps, the river is a watercolour band with an inked bank and stone bridges, and the town wall
  with towers and gatehouses is the edge. Landmarks are small ink pictures from the game's own map (castle, cathedral,
  market with stalls and fountain, wharf with boats, mill, Watch House, tavern). The plan's paths are built once per
  realm, a few rows at a time while the game is quiet. Markers are parchment medallions with ink-drawn glyphs
  (`inkGlyph`) and a thin colour ring; close ones become one token with a small ink number. By default only the target,
  main-quest steps and bells show; the rest appear when zoomed in or turned on in Filters. One placer keeps the player,
  tokens, landmarks and district names apart and on screen. On the kingdom view, banners sit under their towns, and the
  names, dragon, compass and key give way to each other (a name with no clear place is left out). Mesas became ruins;
  the desert has an oasis, ruins and caravan tracks. Fields stay in farmland. Zoomed in, the sheet's symbols are drawn
  smaller with thinner lines and extra fine detail near the towns. Locked realms carry a red wax seal with a stamped
  lantern, smoke is inked wisps, roads end at milestones. The zoom rail has Kingdom and Me captions.
- **Map art, round 4** (Dec 11, third review: "draw the town the kingdom map promises"): the zoomed realm is no longer
  the tile grid. `townGeo`/`planDraw` in lm-mapart.js draw one illustrated town: a rounded, wobbling town wall (bulging
  round Castle Hill) with towers and gatehouses where the main streets leave; fields, copses and country roads running
  up to it; a few bold main streets and the King's Road ring; the blocks as hatched building masses cut by winding,
  broken lanes; an open cobbled market square; Castle Hill with contour lines and hachures; the river as one
  watercolour band with banks, ripples and stone bridges. It is broadly true to the game's layout (districts, river,
  wharf, parks, main roads), not tile-exact. Landmarks are larger. At the town level only three things show: the gold
  star "next" token with the next step written under it, quests (gold ring) and jobs (teal ring) with a one-word
  scroll, and "You" (a little red-cloaked figure). Everything else (grey ring) needs Filters or a deeper zoom, and
  never more than 12 tokens show. A small key strip explains the rings. A moved token's line ends on a dot at its real
  spot and never crosses a label. Unvisited districts are named in faint pencil. Route lines (ferry, griffin) fade out
  of the town view. A locked realm, zoomed in, is an "Unexplored" parchment patch with the wax seal and a
  "Go to <your realm>" button. Kingdom view: no on-map key on phones, sea names only on open water, banners prefer the
  spot under their town and avoid roads and sea names, Saltmere's "?" is gone.
- **Map art, round 5** (Dec 11, last round before Andy judges): every block is filled with drawn rooftops (`buildRoofs`:
  small inked roofs with a sunlit and a shadow side and a ridge, in varied muted tile colours, laid out per block as
  terraces, pairs or fours, with courtyards, gardens and wells), over a light district wash; two tiers (town level and
  close up, close up with chimneys), built once and cached. Market Square has striped stalls; Castle Hill has a walled
  bailey round the keep. Markers: "next" is a filled, glowing gold star token tagged "next" (the step itself is in the
  header line, so no tooltip covers anything); quests and jobs are bells; grey tokens get a one-word name when zoomed
  in (Shop, Hall, Leap, Page, Shoe, Boat...); groups say "N here" and a tap lists them with names. "You" is never hidden:
  it is pinned inside the view with an arrow ("You →") when it would be under the rail, buttons or off screen.
  Landmarks never sit half off screen. The key strip is gone (the Legend explains the rings). One gold format:
  "0 / 200k gold". Kingdom region names get a soft parchment halo. A locked realm shows a faint sketch of the town under
  inked clouds, with the seal, and "Go to <your realm>" sits on that parchment, off the roads.
- The shop menu now hides the room's name sign behind it; lamp oil is not sold to someone with no fire staff.
- **Rules**: `NAP.caught` no longer takes gold; `NAP.jailFine`, `NAP.bribe`, `NAP.thievesFree`, `NAP.impoundFee` added.
  Sim and pacing still pass; goldens regenerated.

## Stage 3 (Dec 11, 2026): roads, ferries and flying

Andy and Justin's idea (c). All in `lm-roads.js`, plus the ferry and barge art in `lm-art.js` and the travel table in
`data.js` (`TRAVEL`). No rule in `progress.js` changed, so the goldens are the same (checked by exporting them again).

- **The King's Road**: a ring road round every realm (a wider cobbled band with a gold dashed centre line and
  milestones, also on the minimap and on the zoomed kingdom map). Mounts are about a third faster on it (the gait line
  says "· King's Road"); a tip says so the first time. Every district has a **road gate** on the ring. Stop at a gate
  and its card offers the other realms by the road.
- **Islands**: an island ferry runs from the harbour pier to Gull Rock and back (10 s at each dock); walk on, ride
  along, step off, or tap "get off the ferry". Two sea barges go up and down the coast. Both are on the minimap.
- **Travel between realms**, from a gate, the Mail coach (Coaching Inn), the ferry pier, the griffin roost, or the map:
  | Way | Cost | Time | Notes |
  |---|---|---|---|
  | King's Road | free | 3 h a leg | keep your own mount; one road event on the way |
  | Mail coach | 60 + 90 a leg | 2 h a leg | shows its stops |
  | Coastal ferry | 300 | 3 h | harbour realms only |
  | Griffin flight | 800 | 1 h | fastest and dearest |
  Locked realms stay locked (the card says how much gold is still to go). Legs follow the realm routes on the map.
- **Notoriety is reset**: it is left at the border, and the arrival card says so ("🛡🛡🛡 left at the border").
  Chosen because the old fast travel already reset it and a chase across realms would be confusing on a phone.
- **Arrival card**: realm, hours on the way (and the mount you kept), notoriety, main quest in that realm, gold there,
  and the next step. Then, on the road only, one road event: **bandits** (three to fight, 600 gold when they are
  beaten), a **stranded traveller** (help for 400 gold and folk standing), or a **merchant** (smoke, grenades and nets
  at a discount).
- **The kingdom map**: ferry routes are dashed lines that keep to the sea (pushed off the drawn coast) with anchors at
  the harbours; griffin flights are dotted arcs from where you are; a realm's card has "✈ Travel here", which lists
  the ways that work and their cost, then Go (if you are at a departure place) or Show me (pins the nearest one).
- The chapter goal "go to the next realm" now points at the nearest road gate.
- The empty band in rooms (hideouts, tavern) on an upright phone is gone: the room sits right under its title.

## Suggestion box fixes (Dec 18, 2026): boats, one giver per main quest, goals, side quests, standing, balance

From the arcade suggestion export (IDs 10 to 16).

- **Boats (#15, #16).** The ferry stop stood on the first rowboat's own pier, so ✋ by the boat opened the Coastal ferry
  card and the boat could never be boarded. The stop now stands a few steps along the shore, and a free boat right beside
  you always wins (`G.boatCloser`). In Thornwick the beach sealed the river off from the sea; the river mouth is open
  now, and where a river meets the sea the last bridge is a **Harbour drawbridge** that lifts for any boat, like the
  Castle drawbridge upriver (`G.dbs`, both drawn and stepped the same way; the gates hold carts back). A rowboat can go
  from the town pier under every bridge, through both drawbridges, to open sea and back. The first time you board a
  boat a tip says so.
- **One giver per main quest (#10, #14, same root cause).** The same main objective used to be handed out by five
  people at once (notice board, crier, tavern keeper, a waving passer-by, the clan's gold bell), so a passer-by's
  "quest" was the main quest again, and the gold bells looked like a second main quest. Now each objective has **one
  giver**: the clan's patron (Abbess Wren, Captain Bram...) standing at its notice board in its own district, or Sir
  Orla at the Grand Quest Map for the dragon. Finish one and the Done card names the next person and place
  ("▶ 570 m: Toll Bridge Trouble: see Captain Bram in Bridgefoot"). The crier and the tavern keeper only tell you
  where to go (and pin the arrow); passers-by give only their own jobs; a gold bell whose next quest belongs to the
  main quest sends you to its giver. The dragon is the main quest's last step in each realm: the Grand Quest Map
  says so until steps 1 to 4 are done. The Quest log has a short "Which quest is which?" key.
- **Choose your goal (#11).** A new game asks once: ★ The Great Lantern (the main quest, the default and what older
  saves keep), 👑 Free the Five Realms (Justin's original goal) or 🐉 Dragon Slayer. Only one per playthrough
  (`S.goal`). The quest line, the arrow and the Quest log follow it; winning posts the shelf result.
- **Side quests page (#11).** ☰ → Side quests (and a button in the Quest log): the job you are on, the people waiting
  for you, teal bells, shops with work and each group's next job, with Show me. Passers-by and cart drivers now wait
  where they waved until you help them (they used to vanish 160 m away). Eight kinds of passer-by task, never the same
  kind twice in a row (`G.quickKinds(50)` draws 50 with no repeats).
- **Jail (#11).** Besides the five ways out, every night in the cells brings one chance of its own, never the same as
  last time: the loose drain, a cake with a file in it, a kitchen fire (the guards run off), the cellmate's tunnel, or
  the keys on a hook. It is the first option on the "How do I get out?" card and a glowing spot in the cell.
- **Standing (#10).** ☰ → Standing opens with every group at a glance (crest, rank, bar), then each group's reward
  ladder: Friendly, Trusted and Champion, with the perk, the extra pay on that group's jobs (Friendly +10%, Trusted
  +25%, Champion +50%, `NAP.payBonus`), the gear and the companion, ticked or "N to go". The job card shows the pay
  with the bonus.
- **Map legend (#13).** The Legend draws the map's own symbols (the medallions and their rings, the "next" star, the
  You figure, a landmark, the route line, the King's Road, ferry and griffin lines, the wax seal), not emoji.
- **Balance (#12).** Quests were all close by and gold came too fast.
  | | Before | After |
  |---|---|---|
  | Multiplier | +1 a quest, up to x10 | +0.5 a quest, up to x5 |
  | Average multiplier when a quest pays (3,000 sim campaigns) | 5.6 | 3.0 |
  | Gold from a quest, median / average | 55,000 / 82,000 | 30,800 / 44,000 |
  | Actions to free Thornwick, median | 8 | 12 |
  | Campaign length, median actions | 81 | 145 |
  | Main quest finished / worst player style | 92% / 89% | 91% / 89% |
  | Story quest "somewhere in town" | 85 to 160 m away | 175 to 325 m (timers x1.8) |
  | Story quest "far" | 160 to 240 m | 300 to 450 m |
  | Shop work legs | 30 to 110 m | 60 to 220 m (timers x1.7) |
  | Passer-by tasks | 40 to 125 m | 110 to 400 m |
  Goldens re-exported.

## Tests

`NODE_PATH=$(npm root -g) node tests/<file>`: `smoke.js` (phone, landscape, desktop: start, ride, fight, rescue quest,
notoriety, save, reload, continue), `save.js`, `quests.js` (all 45 story quests, 5 Grand Quests and 40 group jobs play to the end; group jobs in every realm where the group lives, and standing moves the way the card says),
`terms.js` (no city-crime words left in anything a player can read), `sim.js` and `pacing-test.js` (1,000 campaigns, split between a story-first player and players who side with each group; every kind must finish),
`sound.js` (iPhone: sound unlocks on the first tap, silent-switch loop, hooves reach the audio graph, ☰ → Sound), `nav.js` (quest target colours, road route, arrow, steps, idle bell), `borrow.js` (walk up to one of every kind of mount and take it; ridden, Watch and clan mounts; the landed Watch griffin; the exceptions and their messages),
`stage1.js` (phone and landscape as a first-time player: the next goal between quests, the Quest log and Show me, every
giver of the main objective, the Done card with the next step and distance in the same frame, chapter to the next
realm; in every realm three job places per group inside its turf, five notices in five districts, the new shops;
gear unlocking, every shop's menu, all 14 shop jobs and the quick jobs played to the end and paid, the wagon painter;
an old save without Stage 1 fields loads at the right chapter),
`stage2.js` (phone and landscape: every way out of the cells, being seen, the impound yard paid and sneaked, towing,
the hideout hidden until the rumour, stabling and hiding, calling a mount, the new mounts drawn, crew limits, following
and fighting; the kingdom map: full screen, realm and kingdom zoom, smooth, realm status, marker card and Show me,
filters, legend, 44 px buttons, wheel, pinch and pan; an old save loads),
`stage3.js` (phone and landscape: the ring and its speed, every gate, the gate card, the island ferry ride and the
barges, travel rules and costs, a road trip keeping the camel, each road event, ferry, griffin and coach arrivals,
notoriety reset, the map's Travel here → plan → departure card, rooms under their title),
`map-art.js` (phone and landscape: the zoomed realm redrawn sharp, markers inside the realm and clear of the buttons,
grouped markers and tap to spread, the whole unlock line, the landscape map filling the screen, frame time),
`engine.js`, `video.js` (phone video), `make-cover.js`. Plus `node shelf-repo/pipeline/checks/run-all.mjs <folder>`.
