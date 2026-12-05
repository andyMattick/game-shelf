# Last Fleet: design plan

Shelf status: built Dec 1, 2026 (id `last-fleet`, prefix `lf`). The Build spec at the end is the reference.

## The feel (Andy, Nov 30, 2026)

"More like a Solar Quest trip, but a Galaxy / Battlestar Galactica thing where you're flying around with a crew of
ships and you can send them out to land on different planets, where you're going down to establish bases, but also to
fight bugs. You can either leave those ships in that orbit, or pick them back up and take them to another area. Once
those ships are gone, that's how you lose the game. You can also buy more ships."

## Core: your fleet is your life

- **The fleet:** each player commands a flotilla: a flagship plus a crew of ships (troop carriers, freighters,
  miners, gunships, a medical frigate, scouts).
  - Ships are your workers, your army and your hit points.
  - **When your last ship is gone, you're out.** If the flagship is lost, you're out unless you have a successor ship.
- **Travelling (the Solar Quest trip):** the fleet moves around a solar system, or a cluster of systems, with planets
  on orbits, so routes open and close as the planets turn.
  - Every jump costs fuel.
  - The fleet travels together, Battlestar-style.
  - Ships you leave behind stay in that orbit.
- **Detaching and landing:** at a planet you can detach ships and land them.
  - **Establish a base:** a mine, a fuel refinery, a colony, a shipyard or a defence post. Bases earn income and fuel,
    or let you build and repair ships.
  - **Fight bugs:** clear an infestation, hold a landing zone, or destroy a hive. Troop carriers drop armoured
    troopers.
- **Leave them or take them:** ships left in orbit guard and supply the base, but they're exposed: bugs and rivals can
  pick them off. Ships you pick back up are safe with the fleet but leave the base undefended. That is the constant
  choice.
- **Buying ships:** buy new ships at shipyards (yours or neutral) with income from bases, trade and Solar Quest-style
  fees. Rivals pay to refuel at your stations, and you pay at theirs.

## Bugs

- **Spread:** bug worlds spread infestations to nearby planets over time. Swarms launch at fleets and bases in orbit.
- **The infestation map:** shows how bad each world is. Leaving a world alone lets it get worse.
- **Surface battles:** a short battle on a planet grid with tunnels, hive towers and a big bug at the core. Whether
  these are real-time like Outlaw Trail's heists or turn-based is still open.
- **Escalation:** later in the game, bugs come after the fleets directly. Battlestar-style running ("jump now or
  fight?") becomes part of the game.

## Hidden traitor (from the original pitch, optional)

A player may secretly be working for the bugs, or a ship may be an infiltrator. The traitor wins if the fleets fail.
This can be switched off.

## Winning

Planned:
- **Fleets:** the most wealth (bases, ships, credits) when the fleets reach the safe world or the deck/timer ends.
- **Elimination:** a player whose ships are all gone is out (or becomes a bug-side player).
- **Co-op variant:** everyone survives together against the bugs.

## Engineering when we build

Shelf conventions as always:
- real 3D you can rotate, with the system map plus surface battle scenes
- bots with hidden personalities that never peek
- online by room code, vs bots, and save and continue
- a separate graphics review before it goes on the shelf
- sims for balance

## Decisions (Andy, Nov 30, 2026)

1. **Surface battles are automated.** You choose what to send down (troops, gear, orders like "hold", "raid the hive"
   or "grab resources and leave"). The battle plays out on its own as a short, cool animated scene that you can watch
   or skip. Only the results come back to the mothership: losses, loot, base built, infestation cleared or not. The
   fleet's decisions are where the game is.
2. **The hidden traitor is an option you turn on.**
3. **The map works like Solar Quest's board, but between star systems, not around one sun.** The galaxy map is a
   network of star systems.
   - **Jumping:** your fleet jumps into a system, then goes into orbit around individual planets there (each planet
     like a Solar Quest space: claimable, with resources, fees, hazards and bugs).
   - **Taking what you can:** strip resources, set up bases, fight the bugs.
   - **Moving on:** take your remaining fleet (minus any ships you leave in orbit to hold bases) and jump to the next
     system.
   - **Behind you:** systems you leave keep your bases, guarded or not, and those keep paying, until bugs or rivals
     take them.
4. **Competitive** (2 to 5 players, plus bots). A co-op variant isn't planned.

## More decisions (Andy, Nov 30, 2026)

- **Game length is tuned with the map size.** When we build, we prototype map sizes in sims (number of systems,
  planets per system, jumps to the end, starting fleet and credits) and offer presets:
  - Short (about 30 min): e.g. 5 to 6 systems
  - Standard (about 60 min): e.g. 8 to 10 systems
  - Long (90+ min): e.g. 14+ systems
  Final numbers come from the sims.
- **Ship-to-ship combat is a must.** Fleets that meet in a system or at a planet can fight. That makes the ship types
  matter:
  - Gunships and destroyers fight.
  - Carriers launch fighters.
  - Freighters and miners are soft targets.
  - Troop carriers can board.
  - Picket ships left in orbit guard a world.

  So what you drop off in a system matters (pickets to guard, miners to work, troopers to hold the ground), and so does
  what you keep with the fleet. Combat is automated with a cool animated space battle, like the surface battles, from
  your stances and targeting orders, with a watch/skip choice. It's one of the main ways players hurt each other
  besides claims and fees.
- **Planetary defences:** bases can build defence platforms, guns, shields, missile silos and minefields in orbit. They
  shoot rival ships that arrive or try to land, and they help against bug swarms. Defences cost money to build and
  upkeep, and can be destroyed.

## The battle station loop (Andy, Dec 1, 2026)

This is the heart of the game. Where it differs from the earlier "fleet" wording above, this section wins.

- **The battle station:** each player's main piece on the board is a battle station, also called the carrier group
  (final name to be decided). It is the thing that moves around the Solar Quest-style board, system to system. A player
  may run more than one; the working assumption is **4 carrier/battle-station groups on the board, each carrying about
  10 to 20 ships**.
- **Dropping off:** as a station passes through a system it can drop off whatever ships it wants onto planets.
- **On the planet, the small ships do the work:** invading, clearing the bugs out, and setting up bases.
  - **Soldiers** clear out the bugs (automated battles with cool animations, results reported back to the station).
  - **Miners** stay behind with the soldiers to gather resources.
  - **Resources** are sent back up to the carrier group when it flies by.
- **Coming back around:** when the station returns, it collects the ships, and the resources they've gathered, and
  moves on to the next system. So the rhythm is drop off, move, come back to collect, move on.
- **Who fights where:**
  - Battle stations take part in battles in the system they're in.
  - Flying ships (gunships, fighters) can join battles at nearby planets.
  - Soldiers fight on the ground.
- **Limited people:** soldiers and miners are limited, so you can't colonize every planet. Choosing which worlds to
  take is the core decision.
- **Scouts:** scout ships fly over planets to find the best resources and how strong the bug resistance is before you
  commit.
- **Growing bugs:** the bug problem grows stronger as the game goes on, balancing the fact that your ships and people
  also get stronger (upgrades and experience) the longer the game runs.

## Bugs on planets, bases and the carrier rotation (Andy, Dec 1, 2026)

- **Varied infestations:** each planet's bugs differ: some stronger, some weaker, and some planets have hive mothers.
- **Infestation cards every turn:** each turn, infestation cards are drawn. They rekindle the bugs on planets that were
  cleared, or add to planets that haven't been cleared yet.
  - Miners left behind with no soldiers get wiped out.
  - Soldiers have to stay to protect the miners.
- **Building a base:** once you have enough miners and have gathered enough resources on a planet, you can establish
  a base there.
  - A base gives resources to any ship that comes through and lands, like Solar Quest's fuel stations.
  - Whoever builds it gets the benefit: other players' ships landing there pay its owner.
- **Carrier groups don't sit in orbit Solar Quest-style.** They keep circulating:
  - One carrier group drops ships off.
  - The next one coming through picks up the resources, drops off more ships and adds support where it's needed.
  - The four groups go around the board in a never-ending relay until one gets jumped (ambushed by bugs or a rival).
- **Confirmed (Andy, Dec 1):** each player has his own group(s). It is not co-op: players fight each other for the
  galaxy's resources.

## Landing miners later in the game (Andy, Dec 2, 2026)

Andy: "A player was struggling to put miners down on a planet he owned. I think it's easy when you go the first time, more
difficult later in the game." The rules were fine; the screen hid why. Each station starts with 2 miners, so by round 8 the
station that reaches a world has usually dropped its own: in bot games the acting station had no miners aboard 28% of the
time before round 8 and 63% from round 8, and all 10 miners were out 33% of the time from round 8. The Land sheet then
simply had no miners row, nothing said where the miners were, and the advice line went quiet. No rule changes; the fix is
presentation:
- the Worlds tab's first row says how many miners this station carries and how many you have in all (8/10), with
  **Where ▸** ("Where are my miners?": every group, aboard or landed, tap to fly there);
- ⬇ Land shows on every world you may land on, even when the station has nothing to drop, and the Land sheet has a
  +/− row for each type (a type with none aboard shows "none aboard" instead of vanishing) and a one-tap
  **⛏ Land 2 miners** (+ 1 trooper company when the world has no guard);
- with no miners aboard the sheet says so and lists the fixes, best first: pick up idle miners from a world in this
  system, buy one here (Core or your base), which of your stations carries some and when it moves, the cap ("All 10 of
  your miners are out: pick some up from X"), the nearest shipyard; moving miners that are digging comes last;
- the 💡 line names the fix ("Heron has no miners: Tern has 3 and moves next turn"), and tapping it opens the right sheet;
- the shipyard's refusal at the cap says what to do ("You have 10 of 10 already: pick some up from a world to move them").

## Less waiting (Andy, Dec 4, 2026)

Andy: "speeding up gameplay, not by fast forwarding through events, but consolidating the amount of time when 1 person is
moving and everyone else is watching." Turn order, the cards, battles and every beat stay as they were. What changed:
- **Plan while you wait** (the engine's one waiting rule, `plan` / `unplan` in `check`): while someone else is on turn,
  you may plan your **next** station's jump, a landing when it arrives (troopers or miners, only on a world you have
  scouted and no rival holds: plans never invade) and "then end my turn". Only you see it. It runs at the start of your
  turn, right after your infestation cards, through the same checks as taps, and its beats play for everyone. It waits
  for you instead when a card hits a system on its route, the station was lost, or the jump is no longer allowed; miners
  alone don't land on a world bugs have reached since.
- **One tap for one decision:** the shipyard buys ×1, ×3, ×5 or Max (up to 6); bots buy several of one ship in one order
  (one beat: "+3 troop carriers"), exactly what they would have bought one at a time.
- Rejected, with reasons, in the README's Waiting section (out-of-turn stances, buying for parked stations, early turns).

## Still to decide

- Final numbers for the short, standard and long maps: decided by the sims (Build spec below: 6, 9 and 14 systems; 16, 24 and 34 rounds).

## Build spec (Dec 1, 2026): the exact numbers we build to

Andy said go on Dec 1, 2026. This section turns the plan above into exact rules. Where it disagrees with the earlier
sections, the order of authority is: "Bugs on planets, bases and the carrier rotation" (with the Dec 1 confirmation:
every player runs his own groups, and it is competitive), then "The battle station loop", then "More decisions", then
"Decisions", then the earlier text. Names are our own: the battle stations are **carrier groups** called *stations*
(each player names his four after his house: e.g. Vega-1 to Vega-4), the bugs are **the Swarm** (the brood, hive
mothers), the galaxy is **the Reach**. Numbers marked *(sim)* were set by the sims (see README, Balance).

### The board: the Reach

- **A Solar Quest-style track of star systems.** The systems sit on a ring (the track); lanes join each system to the
  next one round the ring, and the **Core** (Meridian Yards, the neutral shipyard) sits in the middle with lanes out to
  a few ring systems as shortcuts. Long maps add one cross-lane over the ring.

  | preset | systems (ring + Core) | Core lanes | cross-lanes | planets a ring system | rounds *(sim)* |
  |---|---|---|---|---|---|
  | short | 6 (5 + Core) | 2 | 0 | 2 to 3 | 16 |
  | standard | 9 (8 + Core) | 3 | 0 | 2 to 4 | 24 |
  | long | 14 (13 + Core) | 4 | 1 | 2 to 4 | 34 |

- **Planets** (every ring system's planets are drawn from the game's seed): a kind (rock, ice, jungle, desert, ocean,
  lava, or a gas moon), **richness** 1 to 3 (ore a miner digs a round), a **base site** (gas moons and about 1 world in 6
  have none), and a starting **infestation**: 0 bugs (20%), 2 to 4 (40%), 5 to 7 (28%) or 8 to 10 (12%). Starting infestations are set by the Pandemic rules below. One ring system in four (at least one) has a
  **trade port** world: no bugs, no site, but it sells fuel and buys cargo like the Core.
- **The Core** has the Meridian Yards: buy ships, fuel, repairs, and cargo is sold there. No bugs ever.
- **Fog.** You see a planet's richness, its bugs and its hive only after you **scout** it (a station with a scout
  arriving in the system, a scout probe, or your own troops landing there). Once scouted, you keep seeing it live.

### Players, stations and ships

- **2 to 5 players**, people or bots. Every player has **4 stations** (carrier groups), each carrying ships.
- **The relay.** On your turn, the next station in your relay (1, 2, 3, 4, 1, ...) acts: it **must jump** (one lane,
  1 fuel; or two lanes in one jump, 3 fuel), then works the system it arrives in. Stations never sit and wait for
  you: the others hold where they are until their turn comes round. A destroyed station drops out of the relay.
- **Station:** 16 hull, 3 guns (attack 3), 6 fuel, lifts 6 ore a visit plus 8 per freighter aboard.
- **Ships** (cost in credits ₵; attack and hull for space battles):

  | ship | cost | attack | hull | what it does |
  |---|---|---|---|---|
  | Gunship | 4 | 2 | 2 | fights; air support (+2) to your troops in the same system, bombards hive mothers |
  | Destroyer | 7 | 4 | 4 | the line warship; bombards hive mothers (+1) |
  | Carrier | 9 | 1 + 3 fighters | 5 | its fighters fight in space and give air support (+3) |
  | Troop carrier | 5 | 0 | 2 | lands one trooper company (ground power 3) |
  | Miner | 4 | 0 | 1 | lands and digs ore (its planet's richness a round) |
  | Freighter | 3 | 0 | 2 | +8 ore lifted a visit |
  | Scout | 2 | 0 | 1 | reveals planets (on arrival; or a probe to the next system) |
  | Picket | 3 | 2 | 3 | left in orbit to guard a world; fights for it |

- **People are limited:** at most **10 trooper companies** and **10 miners** each (aboard or landed).
- **Start:** each station has 2 gunships, 1 destroyer, 2 troop carriers, 2 miners, 1 freighter, 1 scout and 1 picket;
  stations 1 and 3 add a carrier, station 2 a destroyer, station 4 two gunships (46 ships a player). 25 ₵ (15 until
  Dec 1, 2026: raised so the first base and a few purchases come sooner; README, Balance). The four
  stations of each player start spread round the ring.
- **Upgrades** (at one of your bases, for all your ships and troops): weapons 1 / 2 (12 ₵ / 20 ₵: +5% to hit each),
  armour 1 / 2 (10 ₵ / 18 ₵: +1 trooper power each).
- **Experience:** a station that survives a space battle gains a battle star (3 stars: veteran, +5% to hit; 6: elite,
  +10%). Your troopers gain a rank for every 15 bugs they kill (up to 3 ranks: +1 power a rank).

### A turn

1. **Infestation cards** are drawn at the rate (see below) and played (everyone sees them).
2. Your next station **jumps**. If it carries a scout, every planet in the system it arrives in is scouted.
   It lifts the ore waiting on your planets there (up to its lift), and sells its cargo if it is at one of your bases,
   a trade port or the Core (1 ₵ an ore).
3. Then, in any order: **drop** ships on planets (troop carriers and miners land; pickets and scouts go into orbit),
   with an order for the troops (*Clear*, *Hold*, *Raid the hive*); **pick up** your ships; **build a base**; build
   **defences**; **buy** ships (at your base, a trade port sells only fuel, the Core sells everything); **refuel**;
   **repair**; **upgrade**; **attack** a rival station or a rival's guarded world in the system, choosing a **stance**
   and **targets**; send a **scout probe** next door (1 fuel, once a turn); set the station's standing stance.
4. **End turn.** After the last player, the round ends: miners dig, bases pay, defences cost upkeep.
- **Fuel:** a jump of one lane costs 1, two lanes 3. With too little fuel a station can still coast one lane, but its
  hull takes 3 damage. Refuel at your own base free, at the Core or a port for 1 ₵ a fuel, or at a **rival's base**:
  2 ₵ landing fee plus 1 ₵ a fuel, **all paid to the base's owner** (Solar Quest's fuel stations).
- **Repairs:** at your base, free; at the Core, 1 ₵ a hull point.

### On the planets

- **One holder at a time.** A planet's ground and orbit hold one player's ships at most. Landing troops on a rival's
  world is an invasion (a ground battle against his troopers and his base).
- **Landing troops** on a planet with bugs starts a **surface battle** at once (automated, animated, watch or skip;
  only the results come back up). Air support from your gunships and carriers in the system adds to the troopers.
  - Each round (up to 4): the troopers deal their power x 30 to 50%; the bugs deal their number x 20 to 35%, plus 3
    for a hive mother. Every 4 damage kills a trooper company (the rest is a chance). *Hold* takes 40% less and deals
    30% less; *Raid the hive* puts half the damage on the hive mother and takes 20% more.
  - The bugs are gone when none are left; a hive mother dies after the last bug (or earlier on a raid). Killing one
    pays a **15 ₵ bounty** (see the infestation rules).
- **Miners** dig only on a world with no bugs. **Miners left with bugs and no troopers are wiped out.** Troopers
  stay to protect them.
- **Mining:** at the end of each round each miner adds its world's richness in ore to the world's stockpile; the next
  of your stations to come through lifts it (the relay).
- **A base:** on a site you hold with no bugs, **2 miners** and **8 ore** waiting, for **6 ₵** (the 8 ore are used).
  A base pays its owner **2 ₵ a round**, sells you ships, repairs and refuels you free, sells your cargo, and charges
  every rival station that refuels there. Its garrison of 4 (plus its defences' ground bonus) fights beside your troopers there; when bugs reach it, it is suppressed until they are cleared.
- **Planetary defences** (at a base, up to 6; upkeep 1 ₵ a round for every 3 *(sim)*; they count at their full cost in wealth):

  | defence | cost | in space | on the ground |
  |---|---|---|---|
  | Gun battery | 5 | attack 2, hull 3 | +2 |
  | Shield | 6 | blocks 2 hits a round | troopers lose 1 company less a battle |
  | Missile silo | 6 | 4 sure hits at the start | +2 |
  | Minefield | 4 | 3 damage to a hostile station before the battle | 0 |
  | Orbital platform | 10 | attack 3, hull 6 | +3 |

  Defences fire at rival stations that attack in the system or invade the world, and they help against bugs.

### Space battles

- **Who fights:** the attacking station's group against the target station's group plus every ship and defence the
  defender has in that system (his other stations, his pickets, his base defences). Attacking a guarded world fights
  its pickets and defences. Bug swarms (cards) fight the stations and pickets in their system.
- **Up to 3 rounds.** Each side fires its attack; each shot hits at 45% (*Balanced*), 55% (*Aggressive*) or 35%
  (*Guarded*: blocks 1 hit a round and keeps the soft ships at the back), plus weapons and battle stars.
- **Targets:** *Warships first*, *Soft targets first* (miners, freighters, troop carriers, scouts: raiding) or *The
  station*. A station whose hull reaches 0 is destroyed with everything aboard; the winner loots half its cargo.
  Damage to the station's hull stays until repaired; damaged ships recover after the battle.

### The infestation (Pandemic rules, Andy, Dec 1, 2026)

Andy's addition (it overrides the earlier card wording): "Add a Pandemic feel: if they infest an already infested
planet, it gets a hive mother, who spreads without cards; and if they get a card [for a hive-mother planet], it jumps
to nearby planets. If bugs show up [on a planet with a base], the army fights back and has to subdue them again before
the base produces again. If the base is alone with a hive mother, it is destroyed."

- **The deck** has one card for every world, shuffled. Drawn cards go to a **public discard pile**; when the deck runs
  out the discard is shuffled back in. Every world's card is in it, so cleared worlds get hit again (the rekindle).
- **Infestation levels** (Pandemic's cubes): level 0 clean, 1 (1 to 4 bugs), 2 (5 to 8), 3 (9 or more). A card hit
  adds **3 + E** bugs. **A hit on a level-3 world raises a hive mother** there (and 1 + E more bugs). That is our clean
  reading of "infest an already infested planet": a world at its maximum level, like a city with three cubes.
- **A hit on a hive mother's world is an outbreak:** the bugs jump to every other world in its system and to the
  cleanest world in each system one lane away (+1 + E/2, rounded up, each). Any hive mother they reach breaks out
  too (a chain, each world once a chain). The hive also launches a swarm (its bugs / 2 + 2E + 2) at the stations and
  pickets in its system: the "jumped by bugs" ambush.
- **The outbreak meter:** short 7, standard 10, long 15. When it fills, **the Reach falls**: the game ends at once
  (the richest fleet still wins on paper; a hidden traitor wins outright).
- **Hive mothers spread without cards:** at the end of every round each one adds 1 bug to the cleanest world near it.
- **Surge cards** (the epidemics): short 3, standard 4, long 4, seeded through the draws like Pandemic's piles. A
  surge raises the escalation by 1, raises a hive mother on the bottom card's world (or an outbreak there), and
  shuffles the discard pile back **on top** of the deck (intensify: the worlds just hit come round again).
- **Escalation** E = surges + one for every 4 outbreaks (at most 4). It adds to every hit and to the hive mothers.
- **The rate** (Pandemic's infection rate): each round draws 0.30 cards per player plus 0.35 per surge so far (a
  2-player game about 0.6 a round at the start, 5 players 1.5), spread over the turns (each turn adds rate /
  players to a running total and draws the whole cards). A turn with no card shows "the sensors are quiet". *(sim)*
- **Starting worlds:** 45% clean, 35% with 2 to 4 bugs, 15% with 5 to 8, 5% with 9 or 10 (half of those with a hive).
- **Hive mothers are a real assault:** 10 + 2E hit points, they deal 3 damage a round (on top of their bugs), and
  they take damage only after the last bug, unless the troopers' order is *Raid the hive*: then half the troopers'
  damage goes to her, **and the station's gunships, carriers and destroyers overhead bombard her** (air support 2 a
  gunship, 3 a carrier, 1 a destroyer, at most 14). Killing one pays a **15 ₵ bounty**.
- **Bases and the bugs:** when bugs arrive on a world with a base, the base is **suppressed** (it pays nothing,
  charges no fuel, sells nothing and builds nothing) until troopers there subdue them (a surface battle; the base's
  garrison of 4 and its defences fight beside the troopers, never alone). Without troopers the base just waits,
  suppressed; **a base left alone with a hive mother is destroyed**.
- New bugs on miners with no troopers wipe the miners out, as before.

### The end and winning

- The game ends after the last round, when one player is left, or when the outbreak meter fills (the Reach falls).
- **A player whose ships are all gone is out** (stations, ships aboard, landed and in orbit).
- **Wealth:** credits + ore (cargo and stockpiles, 1 ₵ each) + ships at half cost (a station counts 12) + bases 20
  each + defences at their cost. The richest player wins.
- **Hidden traitor (option):** one player, chosen in secret, works for the Swarm. Once a turn he may **stir the nest**
  (+3 + E bugs on a world in his station's system; the log says only "something stirred the nest"). He wins alone if
  the **Swarm index** (all bugs on all worlds, plus 6 for each hive mother) reaches the threshold at the end
  (*sim*: 4 a world on short maps, 7.5 on standard, 9 on long; a fallen Reach also gives him the win); otherwise he is ranked by wealth like everyone else.

### Bots

Six hidden personalities, revealed at the end ("Who you fought"): **the Prospector** (miners and bases), **the
Warlord** (destroyers, attacks weaker stations), **the Exterminator** (hive raids and bounties), **the Tollkeeper**
(fuel bases and mining), **the Raider** (soft targets, laden stations, rival bases) and **the
Warden** (pickets, shields, upgrades). Bots see only their own seat's view: unscouted worlds stay unknown, rivals'
cargo and the traitor stay hidden; their dice are a hash of what they can see.

### What the sims changed (Dec 1, 2026)

600 all-bot games (50 for every preset and 2 to 5 fleets), 0 rule errors: the numbers are in README, Balance.
- The infestation rate: one card a turn let the Reach fall in 55 to 95% of games; Pandemic's rate per player per round
  (0.30, plus 0.35 a surge) brings it to 0 to 16%.
- Hive mothers: at 8 hull with 5 attack the bots never killed one; 10 + 2E hull, attack 3 and the ships overhead
  bombarding her in a raid make it a costly but winnable assault (about 1 to 2.5 killed a game).
- The outbreak meter by map size (short 7, standard 10, long 15): 8 on a long map fell 88% of the time.
- Defences at full value with upkeep 1 for every 3 (at half value and 1 for every 2 the defensive bots won 0.6x an
  even share).
- Starting slots round the ring are shuffled each game (fixed slots favoured the first and last seats with 4 fleets).
- The traitor's mark per map from the Swarm index at the end of traitor games.
