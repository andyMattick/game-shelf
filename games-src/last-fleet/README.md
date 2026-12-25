# Last Fleet

A competitive space game for 2 to 5 fleets (people or bots), on one device or online by room code. The Reach is a ring
of star systems laid out like a Solar Quest board, with the neutral shipyard Meridian Yards at its heart. Each player
runs a relay of four battle stations (carrier groups of 10 to 20 ships) round the ring: drop troopers to clear the
Swarm off a world, land miners to dig its ore, and let the next station through lift the ore, back them up and move
on. Build bases your rivals have to pay to refuel at, fortify them, and fight the other fleets ship to ship, while the
bugs spread like a Pandemic infection: infestation levels, hive mothers, outbreaks that chain from world to world, and
surges. The richest fleet after the last round wins; a fleet whose ships are all gone is out; an optional hidden traitor
works for the bugs. It is our own design: no names or characters from any film, show or board game. The full design,
with every number, is in **DESIGN.md** (its *Build spec* section and Andy's Pandemic rules are the reference).

## Design plan and voice

- **Your fleet is your life.** Ships are your workers, your army and your hit points. People are limited (10 trooper
  companies, 10 miners), so choosing which worlds to take is the core decision.
- **The relay.** Stations never sit in orbit Solar Quest-style: on your turn the next station in your relay must jump
  on, and does its work in the system it reaches. One drops ships; the next one through picks up the ore, drops more
  ships and backs them up. The relay runs until a station gets jumped, by a rival or by a swarm.
- **The Swarm feels like Pandemic.** A card every so often names a world; hits stack up into hive mothers, hive
  mothers break out and chain, and surges bring the worst worlds round again. The outbreak meter is a threat to
  everyone: let it fill and the Reach falls.
- **Watch or skip.** Surface battles and space battles are automated and animated in an arena; only the results come
  back to the station. Bots' moves play step by step (the pick, the target, then the move).
- **Voice:** a fleet's comms channel: short, calm, exact. "Kestrel jumps to Varn. Two troop carriers down on Varn II."
- **Look:** deep space at night: a nebula sky, a spiral of dust under the track, warm stars, cyan lanes, the house
  colours (Azure, Amber, Crimson, Verdant, Violet) on everything you own, the Swarm in sick magenta.

## Rules (as built)

- **The board.** Short: 6 systems (5 on the ring and the Core), standard: 9, long: 14. Lanes join each ring system to
  the next, and the Core to 2, 3 or 4 of them (long maps add a cross-lane). Each ring system has 2 to 4 worlds (rock,
  ice, jungle, desert, ocean, lava or a gas moon) with a richness of 1 to 3 and, mostly, a base site; one ring system in
  four has a neutral trade port. Unscouted worlds hide their bugs and their richness.
- **Stations.** Four a player, each 16 hull, 3 guns, 6 fuel, carrying gunships, destroyers, carriers (with fighters),
  troop carriers, miners, freighters, scouts and pickets. A jump costs 1 fuel (two lanes: 3); with too little fuel a
  station coasts one lane and loses 3 hull.
- **A turn.** Infestation cards (if due), then the next station in your relay jumps (scouts reveal the system; ore
  waiting on your worlds comes up; cargo sells at your base, a port or the Core), then in any order: land ships
  (troopers with orders *Clear*, *Hold* or *Raid the hive*), pick them up, build a base, build defences, buy ships,
  refuel, repair, upgrade weapons or armour, probe next door, attack a rival station or a guarded world (choosing a
  stance and targets), set the station's standing stance. Then End turn. After the last player the round ends: miners
  dig, bases pay 2 ₵, defences cost upkeep, hive mothers spread. **While the others move** you may plan your next
  station's jump, a landing and "then end my turn"; it runs right after your cards (see Waiting below).
- **Surface battles.** Troopers (power 3, plus armour and ranks) with air support from the gunships, carriers and
  destroyers in the system, against the bugs (and a hive mother, 10 + 2E hull, who hits for 3 a round and dies only
  after the last bug, unless you raid her: then the ships overhead bombard her). Killing one pays 15 ₵. Miners left with
  bugs and no troopers are wiped out.
- **Bases.** 2 miners and 8 ore on a cleared site you hold, and 6 ₵. A base pays 2 ₵ a round, sells you ships, refuels
  and repairs you free, buys your cargo, and charges rivals who refuel there 2 ₵ plus 1 a fuel (all paid to you).
  Defences: gun batteries, shields, missile silos, minefields, orbital platforms (up to 6). **Bugs on a base suppress
  it** (no pay, fuel or yard) until troopers subdue them; **a base left alone with a hive mother is destroyed**.
- **Space battles.** Up to 3 rounds; every ship and defence the defender has in the system fights; stances set the
  hit chance (55%, 45%, 35% with a block), targets set who takes the hits (warships, soft targets, the station). A
  station whose hull reaches 0 is lost with everything aboard and the winner loots half its cargo. Survivors earn
  battle stars.
- **The infestation (Pandemic).** One card per world, a public discard pile. A hit adds 3 + E bugs; levels 1 (1-4), 2
  (5-8), 3 (9+); a hit on a level-3 world raises a hive mother; a hit on a hive mother's world is an **outbreak**: bugs
  jump to every other world in the system and the cleanest world next door, hive mothers they reach break out too, and
  the hive launches a swarm at the stations there. **Surges** raise the escalation and shuffle the discard back on
  top. The outbreak meter (7, 10 or 15) fills and the Reach falls. Cards come at Pandemic's infection rate: 0.3 a player
  each round plus 0.35 per surge, spread over the turns.
- **Start.** 25 ₵ a fleet (raised from 15 on Dec 1, 2026), 8 trooper companies and 8 miners of the 10 allowed. Income
  comes only from ore and bases.
- **Winning.** Wealth: credits + ore (cargo and stockpiles) + ships at half cost (a station 12) + bases 20 + defences
  at cost. The richest fleet wins after the last round (16, 24 or 34 rounds). **The hidden traitor** (option) may stir a
  nest once a turn (3 + E bugs, unattributed) and wins alone if the Swarm index reaches his mark (4, 7.5 or 9 a world)
  or the Reach falls.

**Length presets** (set by the sims): short 16 rounds on 6 systems (about 30 minutes), standard 24 rounds on 9 systems
(about 60), long 34 rounds on 14 systems (90 or more). Games take longer with more fleets.

## The game explains itself (Dec 1, 2026)

Andy played it and got lost ("when I go back for ore, there is nothing to pick up and I can't seem to build bases";
"where am I supposed to get new ships?"). The engine was lifting the ore as designed (`tests/explain.js` lands miners,
ends rounds, comes back and checks the lift); the game just never said so. Now it does:

- **The ore flow.** Your lift is a real beat: bronze ore crates rise from each world to the station, a toast says
  "+5 ore lifted from Ashfall I (cargo 7)" and the top bar's CARGO counter pulses and ticks up; a sale says "+7 ₵ sold at
  Meridian Yards" and the credits tick. The fleet log carries both (private to you), and the station card shows its
  cargo, its last lift and its last sale. A manual pick-up that takes a world's stockpile says so too.
- **While you were away.** At the start of your turn the dock sums up what happened to you on the others' turns: ore
  your miners dug (and that your next station into each system lifts it), base pay, tolls rivals paid you, miners
  wiped, bases suppressed or lost, swarms, attacks, invasions. (Lifts happen only when your own station jumps in.)
- **What each world is doing.** Each world you mine gets a tag on the map (close up on the world's plate, from afar
  under its system's pips): "⛏ +2/round · stockpile 4", "⛏ not digging: 3 bugs" in orange, "⚠ miners in danger: bugs
  and no troopers" in red, "stockpile full". The world's card has MINING (with the reason) and STOCKPILE rows. Base
  sites carry a gold mark under their pip and "🏗site" on their plate.
- **The base checklist.** Every world with a site in your station's system has a 🏗 Base button: gold "Build base · 6 ₵"
  when everything is met, otherwise "Base · 2 missing", and tapping it lists what is missing. Worlds you hold and every
  world's card show the checklist: "✗ 3 bugs left", "✓ you hold it", "✗ 1 of 2 miners", "✓ 9 of 8 ore (stockpile 3 +
  cargo 6)", "✗ 4 of 6 ₵", and whether a station of yours is there to build it.
- **The shipyard.** A 🛒 Shipyard tab in the dock: at the Core or one of your working bases it glows gold (and the
  Worlds tab shows "🛒 Shipyard open") with every ship, its price, what it does and the caps ("Troopers 8/10, Miners
  8/10", room aboard). Elsewhere it says "Ships are sold at the Core or your bases" (trade ports: fuel only) and names
  the nearest yard; its buttons explain instead of buying. The map labels the Core "🛒 shipyard · ⛽ fuel · sells ore",
  ports "⛽ trade port · sells ore" and your own base systems "🛒 your shipyard".
- **The 💡 advice line.** One line in the dock, from public state only (`tests/explain.js` scrambles hidden information
  and the advice must not change): "Ashfall I is clear: land 2 miners", "Ashfall I has 8 ore and 2 miners: build a base
  (6 ₵)", "Your miners on Kessa II are unguarded: land troopers", "Low fuel: refuel at a base, port or the Core", "Jump
  to Varn: 6 ore waiting on your worlds", "Shipyard here: buy miners". Tap it to go to the world; ✕ or the ☰ menu turns
  it off.
- **The guided first game.** Eight coach steps on the real board, each highlighting what it talks about: the relay,
  jumping (moves on by itself when you jump), clearing bugs with troopers, landing miners, ore digging and the automatic
  lift and sale, building a base, buying at the Core or a base, and the Swarm and winning. It starts on your first game,
  can be skipped, and comes back from the ☰ menu or How to play (rewritten to follow the same loop).
- `help.js` holds the logic (world status, the checklist, the shipyard, the advice, the away summary, the tour's steps)
  as pure functions over a seat's view, shared by the UI and the tests.

## Landing miners later in the game (Dec 2, 2026)

Andy: "A player was struggling to put miners down on a planet he owned ... easy when you go the first time, more difficult
later in the game." Causes (`node tests/miners.js` measures them in real bot games): the station that reaches the world
has usually dropped its own 2 miners already (no miners aboard 28% of the time before round 8, 63% from round 8), all 10
miners are out a third of the time from round 8, and the screen said neither: the Land sheet just lost its miners row and
the advice line went quiet. Now (no rule changes): a miners row at the top of the Worlds tab ("No miners aboard Heron ·
7/10 in all", **Where ▸** lists every group, tap to fly there); ⬇ Land on every world you may land on; the Land sheet has
a +/− row for every type and a one-tap **⛏ Land 2 miners**; with none aboard it says so and offers the fixes (pick up idle
miners here, buy one here, the station that carries some and when it moves, the cap, the nearest shipyard); the 💡 line
names the fix and opens the right sheet; the shipyard's cap refusal says how to fix it. `help.js`: `minerPlan`,
`minerGroups`, `turnsUntil`.

## Waiting (the Tempo pass, Dec 4, 2026)

Andy: "speeding up gameplay, not by fast forwarding through events, but consolidating the amount of time when 1 person is
moving and everyone else is watching." Measured with `node tests/waiting.js 40 standard 2,3,4,5` (all-bot games, seat 0
stands in for you; beat lengths from `render3d.js` and `arena3d.js` at the default pacing, Fast bots off, battle scenes
on, plus the 0.26 s before each bot move). "Before" is the same script on the code as it was that morning.

**Before** (40 games a count, standard map):

| fleets | waiting share: actions / beat time with no legal action | average wait | 95% of waits under | longest wait | decisions on your own turn |
|---|---|---|---|---|---|
| 2 | 50% / 64% | 5.4 actions, 21 s | 43 s | 15 actions, 87 s | 5.3 |
| 3 | 66% / 77% | 10.3 actions, 39 s | 68 s | 23 actions, 114 s | 5.3 |
| 4 | 76% / 84% | 15.4 actions, 54 s | 92 s | 32 actions, 166 s | 4.8 |
| 5 | 80% / 86% | 19.7 actions, 67 s | 108 s | 38 actions, 177 s | 4.8 |

Where the waiting fell (share of your waiting seconds, 2 / 3 / 4 / 5 fleets): the turn start, its infestation cards and
the swarms and surface battles they set off 20 / 27 / 27 / 28%; others' landings and their surface battles 19 / 24 / 26 /
27%; others' jumps (with the scan, lift and sale) 18 / 19 / 20 / 21%; the round end 29 / 17 / 11 / 8%; the shipyard
6 / 5 / 6 / 6%; refuel, repair, upgrade and probe 5%; space battles, the traitor and building 1 to 3% each. Most of it
is other fleets' moves and battles, which stay watchable, so the gain had to come from moving your own decisions into
that time.

**After** (seat 0 planning in every wait the jump its bot would choose, plus 2 miners when one of its clear worlds is
there, `--plan`; the bots' folded buys in both):

| fleets | waiting share: actions / beat time with no legal action | average wait | 95% of waits under | longest wait | decisions on your own turn | decisions made while waiting and used |
|---|---|---|---|---|---|---|
| 2 | 0% / 0% | 4.9 actions, 20 s | 40 s | 15 actions, 80 s | 4.2 | 0.8 |
| 3 | 0% / 0% | 9.7 actions, 38 s | 68 s | 21 actions, 130 s | 4.0 | 0.9 |
| 4 | 0% / 0% | 14.2 actions, 52 s | 86 s | 26 actions, 208 s | 3.7 | 0.8 |
| 5 | 0% / 0% | 18.5 actions, 66 s | 108 s | 37 actions, 178 s | 3.7 | 0.9 |

How to read it:
- **The waiting share drops to 0% because planning is legal through every wait**, by the brief's definition (a legal
  action exists). That is true but flatters it: a plan is one or two decisions, and after that you watch again.
- **What really moved: your own turn.** Decisions on your own turn fell from 4.8 to 5.3 to 3.7 to 4.2 (1.1 to 1.3 fewer,
  about a fifth): 0.8 to 0.9 a turn now happen while others move (the jump in about 8 turns out of 10, the landing when
  you plan one), and 0.2 to 0.4 went with ×N buying. So the others watch you for about a fifth fewer decisions, and
  "Then end my turn" can make a turn need no taps at all. Plans ran 82% of the time (3,069 of 3,750); the rest waited
  for the player (a card on the route, or the jump no longer allowed).
- **The others' turns are as long as before, on purpose:** every beat and battle still plays. Folding the bots' repeated
  buys into one order (one beat, "+3 troop carriers") trimmed 0.5 to 1.1 actions (up to 2 s) from an average wait and
  the shipyard's share from 6% to 4% (`node tests/waiting.js 40` without `--plan`: average waits 4.9 / 9.7 / 14.3 / 18.6 actions,
  21 / 38 / 52 / 66 s). The longest wait is a single maximum that moves with each game's path (big battle scenes); the
  95% figure is the steadier one.

**What was built, and why it stays fair**
- **Plan while you wait** (`plan` / `unplan`, one named rule in `LF.check`: `checkWaiting`, checked before the turn
  check, never a loosening of it). While another seat is on turn you may plan your *next* station's jump, a landing on
  arrival and "then end my turn". Fair because: it touches only your own next station and writes only `st.plans[you]`,
  which `LF.view` hides from every other seat (the no-peek test scrambles other seats' plans and the bots' moves don't
  change); no fx, no public log line, `st.turn` untouched, so the player on turn can do and see exactly what he could
  before; the bots' dice hash the turn version (`v` less plan edits), so planning can't even reshuffle a bot's choice; it
  runs on your own turn, after your cards, one action at a time through `check` and `apply` like taps, and every beat
  plays for everyone; you plan with less information than your turn gives you, and a card on the route, a lost station
  or a jump that's no longer allowed hands the choice back to you; a planned landing must be on a world you have scouted
  and no rival holds (plans never invade, so all fighting with other fleets stays in turn order), and miners alone don't
  land on a world bugs have reached since.
- **One tap for one decision:** the shipyard buys ×1, ×3, ×5 or Max (up to 6, the engine's limit). The bots buy several
  of one ship in one order: they ask their own brain again as if each buy had gone through and stop when it would do
  anything else, so they buy exactly what they bought before (`tests/tempo.js` checks it), shown as one readable beat.
- **The screen says what you can do now:** a 📋 box in the dock while others move ("You can plan now, before your turn",
  then "Your next turn is planned" with Change and Cancel), the same on the 💡 line, a plan sheet with the reachable
  systems, the landings you can plan there and "Then end my turn", a toast when the plan runs, and on hold the hint says
  why and marks the planned jump. How to play has a "While the others move" section.
- **Online:** compare-and-set on the turn version. A plan goes onto whatever the room holds if it is still allowed (so it
  never fails because someone moved); the player on turn needs the turn version his move was made on, and other seats'
  plans in between don't count, so a plan never knocks out the mover's action. A lost race says so: "Someone moved at the
  same moment, so your plan wasn't saved. Tap Save plan again." (or the reason it is no longer allowed).

**Rejected**
- **Simultaneous phases:** Last Fleet has none with choices. Income, upkeep and the hive mothers' spread at the round's
  end are automatic and already one beat, and there is no drafting.
- **Answering out of turn:** there are no offers, trades or reactions in the rules, so nothing to answer.
- **Setting a station's stance while others move:** it would be a reaction to the mover (turn Guarded as his station
  arrives) and change his attack's outcome mid-turn. Even limited to stations out of his reach it saves one rare tap.
- **Buying, refuelling or building with your other three stations while waiting:** only the flying station acts today;
  this would add actions every round (a rule and balance change) and let you reinforce a station the mover is about to
  attack.
- **Letting the next fleet start early when the two don't meet:** every turn opens with infestation cards that touch the
  whole Reach (outbreaks chain, swarms hit stations), and any jump may land beside another station. Turn order matters.
- **Folding a bot's troopers-then-miners landings into one:** the bot decides the miners after seeing the fight, so
  folding would change what it does.
- **Planning buys, defences or a base on arrival:** what you can afford and need there depends on what the jump finds
  (the scan, the ore lifted and sold); a plan you can't judge in advance would surprise you.

**Left for next week**
- Draw your own plan on the map (a gold dotted path to the planned system); now it shows in the dock and the jump list.
- "Refuel on arrival" as a plan option (no surprises: the quote is public); then measure again.
- The guided tour doesn't show planning yet (How to play and the 💡 line do).

## Balance

`node tests/sim.js 50`: **600 all-bot games (50 for every preset and 2 to 5 fleets), 0 rule errors**; every action
passes `LF.check`, invariants are checked as it plays (credits, fuel, hull, ships, crews, holders, the outbreak meter),
every game ends. A third of the games have the traitor on.

| setup | rounds | how it ended | eliminations a game (games with one) | lead changes | top two within 10% (avg gap) | bases built | bases lost / suppressed | jumps / ambushes / bug swarms | outbreaks | hive mothers born / killed | wins by seat | traitor won |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| short 2p | 16.0 | last round 100% | 0.0 (0%) | 1.3 | 30% (17%) | 3.8 | 0.2 / 0.2 | 32 / 0.1 / 1.0 | 1.2 | 2.0 / 0.8 | 26 24 | 81% |
| short 3p | 16.0 | last round 100% | 0.0 (0%) | 2.2 | 32% (18%) | 4.5 | 0.4 / 0.3 | 48 / 1.0 / 2.2 | 1.6 | 2.4 / 1.1 | 14 13 23 | 56% |
| short 4p | 15.9 | last round 96%, Reach fell 4% | 0.0 (0%) | 3.2 | 42% (15%) | 5.0 | 0.5 / 0.5 | 64 / 2.1 / 4.1 | 2.1 | 2.4 / 1.5 | 17 13 9 11 | 31% |
| short 5p | 15.8 | last round 92%, Reach fell 8% | 0.0 (0%) | 3.6 | 42% (15%) | 5.3 | 0.5 / 0.7 | 79 / 1.5 / 5.6 | 2.3 | 2.5 / 1.8 | 11 11 10 9 9 | 31% |
| standard 2p | 24.0 | last round 98%, Reach fell 2% | 0.0 (0%) | 2.9 | 36% (18%) | 5.0 | 0.2 / 0.4 | 48 / 0.1 / 2.3 | 3.7 | 3.6 / 0.6 | 29 21 | 56% |
| standard 3p | 23.7 | last round 88%, Reach fell 12% | 0.0 (0%) | 2.6 | 36% (19%) | 6.9 | 0.4 / 0.6 | 71 / 0.8 / 3.5 | 4.3 | 4.6 / 1.7 | 21 15 14 | 44% |
| standard 4p | 23.6 | last round 86%, Reach fell 14% | 0.0 (0%) | 3.9 | 42% (17%) | 8.2 | 0.5 / 0.7 | 94 / 1.8 / 5.3 | 4.6 | 4.3 / 2.0 | 5 18 14 13 | 25% |
| standard 5p | 23.7 | last round 88%, Reach fell 12% | 0.0 (4%) | 3.5 | 22% (20%) | 7.8 | 0.6 / 1.2 | 118 / 3.8 / 7.2 | 4.7 | 4.7 / 2.4 | 11 11 13 7 8 | 25% |
| long 2p | 34.0 | last round 100% | 0.0 (0%) | 2.3 | 24% (28%) | 5.5 | 0.1 / 0.4 | 68 / 0.5 / 1.5 | 5.1 | 5.2 / 0.4 | 28 22 | 31% |
| long 3p | 33.8 | last round 90%, Reach fell 10% | 0.0 (0%) | 2.9 | 20% (25%) | 8.4 | 0.4 / 1.0 | 101 / 1.4 / 3.2 | 7.0 | 7.1 / 1.0 | 17 11 22 | 44% |
| long 4p | 33.4 | last round 86%, Reach fell 14% | 0.0 (4%) | 4.1 | 28% (19%) | 10.0 | 0.4 / 1.3 | 132 / 2.4 / 4.9 | 7.6 | 6.9 / 1.6 | 13 8 11 18 | 38% |
| long 5p | 33.3 | last round 84%, Reach fell 16% | 0.0 (4%) | 4.5 | 36% (17%) | 11.9 | 0.7 / 1.7 | 165 / 3.9 / 6.7 | 8.0 | 6.8 / 2.5 | 10 7 7 15 11 | 13% |

- **Personalities** (how often each was the richest, as a multiple of an even share): the Raider 1.52, the
  Prospector 1.03, the Warlord 1.00, the Warden 0.87, the Exterminator 0.85, the Tollkeeper 0.74. (End of Track's
  spread was similar: 0.5 to 1.5.)
- **Seats** are even within the noise of 50 games (the starting slots round the ring are shuffled each game); the one
  lopsided row (standard 4p, seat 1 won 5) was 16 17 12 15 in the run before.
- **The Reach falls** in 0 to 16% of games: rare with 2 fleets (fewer cards), commonest with 4 and 5 on the long map.
- **Eliminations are rare**: a fleet with four stations, ground troops and pickets is hard to wipe out; 0 to 4% of
  games see a fleet go out (bots don't hunt each other to the end).
- **What set these numbers:** the infestation rate (0.38 a player let the Reach fall in 40% of 4-fleet games; 0.30 with
  0.35 a surge brought it to about 12%), hive mothers (8 hull with 5 attack were never killed; 10 hull, attack 3 and
  bombardment by the ships overhead made the raid a real but winnable assault), the outbreak meter by map size (8 on a
  long map fell 88% of the time), defences counting at full cost with upkeep 1 for every 3 (the defensive bots were at
  0.6x), the traitor's mark per preset from the end-of-game Swarm index (5 a world let him win every time).
- A standard 4-fleet game simulates in about 0.2 s (about 470 actions).
- **After the Tempo pass (Dec 4, 2026):** `node tests/sim.js 50`, 600 games, 0 rule errors with the bots' folded buys.
  Personalities 0.72x to 1.43x an even share (the Raider first again), bases, outbreaks and how often the Reach falls
  within the run-to-run noise (standard 4p: 8.4 bases, Reach fell 8%; long 5p: 12.2 bases, 20%). A folded buy asks the
  bot again for each extra ship, so a game simulates in about 0.4 to 1 s now.
- **Starting credits 15 → 25 (Dec 1, 2026).** `node tests/sim.js 30` on the same seeds, before and after: 360 games each,
  0 rule errors both times. Bases built per game, bases lost, outbreaks, hive mothers and how often the Reach falls all
  stay within the run-to-run noise (standard 4p: 8.0 → 8.1 bases, Reach fell 13% → 7%; long 5p: 12.3 → 12.6 bases,
  17% → 23%); personalities 0.76x to 1.48x an even share before and after (the Raider first both times). Bots' first bases
  are gated by ore and miners, so they barely move (standard 4p: round 6.7 → 6.8); their first purchase comes 1 to 2
  rounds sooner (standard 4p: round 6.9 → 5.3) and they buy twice as much by round 6 (0.9 → 2.2 ships). For a person,
  the extra 10 ₵ means a refuel or a first ship no longer pushes the 6 ₵ base out of reach.

## Hidden information

- `engine.js` holds the whole state; `LF.view(state, seat)` hides what that seat may not see: the deck order and the
  surge schedule (the discard pile is public), the dice (`rng`, `seed`), rivals' cargo, bots' personalities, who the
  traitor is, other players' scouting, and the bugs, hive mothers and richness of every world the seat hasn't scouted
  (in the fx too: a rival's battle on a world you haven't scouted shows no bug counts).
- **Bots only ever get `LF.view`.** Their dice are a hash of what they can see. `tests/nopeek.js` checks it: at
  13,452 checks over 24 games it scrambles everything the bot may not see and the move must not change.
- Online, the room document holds the whole state, as in the other shelf games; every screen draws only its own view.

## Bots

Six hidden personalities, revealed on the end sheet ("Who you fought"): **the Prospector** (miners and bases), **the
Warlord** (destroyers; jumps weaker stations), **the Exterminator** (hive raids and bounties), **the Tollkeeper**
(fuel bases, mining), **the Raider** (soft targets, laden stations, rival worlds) and **the Warden** (guarded stance,
defences, upgrades). They score the systems they can reach (ore waiting, base chances, worlds to clear, the outbreak
risk of hive mothers and level-3 worlds, fuel, rivals), size each landing with an expected-value run of the surface
battle, lift idle troopers to move them on, buy at the yards, refuel before they run dry, and the traitor stirs nests on
rivals' worlds.

## Files

- `engine.js`: every rule, pure and deterministic (seeded mulberry32 in the state). `LF.newGame`, `legal`, `check`,
  `apply`, `actor`, `view`, `wealth`, the tables.
- `bots.js`: the six personalities; they use only `LF.view`.
- `help.js`: the game explaining itself (see above): pure functions over a seat's view, used by the UI and `tests/explain.js`.
- `render3d.js`: the Reach in real 3D (hand-written WebGL 1). A nebula sky sphere and 2,000 stars, the galactic
  dust spiral under the track, lanes as ribbons with light flowing along them, stars with boiling surfaces and glow,
  planets painted by a shader per kind (continents and oceans with clouds, ice cracks, dune bands, lava cracks, gas
  bands) lit by their own star with an atmosphere at the rim, the Swarm's creep spreading by infestation level with
  glowing veins, hive mothers (pulsing pustules, a spire and the mother herself on her world), swarms circling infested
  worlds, bases (dome, towers, beacon, pad) that dim and flash red when suppressed, orbital platforms, gun pods,
  silos, minefields and shield bubbles, pickets and scouts circling, mining rigs and trooper camps, Meridian Yards (a
  spire with dock rings and a hull in the slip), trade ports, and the battle stations (flight deck with runway lights,
  hangar mouths, island bridge, turrets, engines, house colour) with up to 8 escorts each. A 2D layer carries the
  labels (they avoid each other and the buttons), the planet badges (bugs and level pips, holders, troops, miners,
  bases), the relay (numbered tags and a dotted line through your stations) and the beats' rings. Every event plays
  from the fx queue: the pick, the path, the jump through hyperspace; dropships with trails; outbreak arcs jumping from
  world to world; hive mothers' spread; the card; scans, probes, refuelling streams, cargo pods.
- **Graphics review (Dec 1, 2026):** worlds are drawn big and each orbit clears its neighbours (gas giants with rings,
  an atmosphere halo, the creep with glowing nests and a sick magenta haze, a hive spire with the mother on it); the
  stations are 40% bigger with running lights, glowing house-colour flanks and fighters launching and docking; bases
  glow, and a suppressed base goes dark with the brood crawling over it; the galaxy map has nebula clouds, a near
  starfield that drifts as you turn, and a pip row under each system (one a world: its holder's colour, a square for a
  base, ringed magenta by bug level, dashed if unscouted, a dot for a hive mother); outbreak chains flash the screen's
  edges red with shockwaves on every world hit. The dock shows whose turn it is, this round's log and the Swarm (meter,
  deck, discard, the last cards) while the others move.
- `arena3d.js`: the battle arena (watch or skip). Since the review: surface battles have a sky dome, hazy mountains and
  fog per world, cratered ground with the creep's glowing pustules, hive spires, tunnel mouths, drop pods that fall and
  open, armoured troopers (twice the size, muzzle flashes), crawlers, warriors, acid spitters and winged darts, a hive
  mother three times her old size, gunship strafing runs every round and a results banner; space battles have capital
  ships at nearly twice the size, fighters dogfighting between the lines, missiles with smoke trails, flak, shields that
  flare where hits land, burning hull breaches, wreckage that drifts, the stances under each side's box and target
  brackets in the shooter's colour. The sides' boxes lift above the camera button. Space: both groups in rows before the system's star and the world
  they fight over; every volley replays the engine's own targets; fighters, missiles, minefields, shields, explosions
  and debris; bug swarms on beating wings. Surface: smooth-shaded ground in the world's colours, hive towers, trooper
  companies in their house colour, crawlers and warriors with animated legs and jaws, the hive mother, gunships making
  strafing runs, the base's dome and turrets; each round's kills and losses.
- `render2d.js`: the flat fallback (no WebGL, or `?flat=1`).
- `ui.js`, `index.html`: the title (a carrier group crossing a nebula), setup (fleets, house, length, traitor), online
  rooms with house picks, the HUD (credits, cargo, round, the outbreak meter), the dock (your relay, the jump choices,
  the Worlds / Station / Rivals tabs, End turn), info cards on hover and tap for every planet, station, system and
  fleet, the landing, pick-up, attack and defence sheets, the infestation card, the Swarm sheet (meter, deck, discard
  pile, hive mothers), pause/save/continue, the end sheet (wealth, the traitor, "Who you fought", the record),
  `arcade:result`, How to play.
- `sound.js`: synthesised sound (jump drives, scanner pings, dropships, cargo, lasers, rifles, explosions, the card's
  sting, alarms, fanfares). `save.js`, `net.js`, `lobby.js`: the shelf kit. `config.js`: prefix `lf`.
- For browser tests: `window.LF_TEST_SPEED` scales every beat; `window.__lf` exposes the UI state.

## Controls

Drag to turn the view, pinch or scroll to zoom, two fingers or right-drag to pan. The camera rail sits along the
bottom of the map on phones and down its right edge on wide screens: ⟲ ⟳ turn, ◢ tilt, + − zoom, ⭐ your station,
🎯 reset to the whole galaxy (in a battle: reset the battle view). Hover (mouse) or tap (touch) anything for its card;
a long press shows it without acting; tap elsewhere to close. Tap a gold-ringed system to jump there. **Skip ▸▸** runs
out the other players' beats, **Skip battle ▸** ends a battle scene, ⏸ pauses (and saves), ☰ has Fast bots, Battle
scenes, How to play; 📜 is the fleet log; the outbreak meter opens the Swarm sheet.

## Tests

- `node tests/rules.js`: 179 rules checks (setup for every preset and fleet count, the relay, fuel and coasting,
  landing, wiping, lifting, the relay's pickup, bases, tolls, defences, suppression, infestation levels, hive mothers,
  outbreaks and chains, the outbreak meter, surges and intensify, the hive mothers' spread, hive raids and the bounty,
  space battles and loot, guarded worlds, invasions, elimination, the end, the traitor, the view, `legal()` against
  `check()`).
- `node tests/sim.js [games] [lens] [counts]`: the all-bot games and the balance report above.
- `node tests/nopeek.js`: bots never use hidden information (other seats' plans included: they are scrambled too).
- `node tests/tempo.js`: the waiting-time actions (58 checks): `plan` and `unplan` allowed while another seat is on turn
  and refused with each reason (your own turn, not the next station, too far, fuel, coasting, unscouted or rival world,
  too many ships, pickets, no ships, bad order or option, out, game over, no such seat); a plan never changes whose turn
  it is, what the player on turn may do, the bot's move, the turn version, the fx or the public log; it is hidden from
  other seats; it runs after the cards with its beats marked; a card on the route, a lost station or bugs on the
  landing world make it wait; "then end my turn" ends it; a whole 4-fleet game planning every wait has no rule errors;
  the 💡 line offers and shows the plan from the seat's own view; the bots' folded buys equal their single buys.
- `node tests/waiting.js [games] [len] [counts] [--plan]`: the Waiting numbers below.
- `tests/tempo-browser.js desktop|phone|online|all` (browser): the waiting panel and the 💡 line say what you can do
  now, the plan sheet, saving changes nothing about the bot's turn, Cancel, "then end my turn", the plan running (or
  waiting, marked on the jump list) on your turn, the shipyard's ×3; online, Bob plans while Alice moves and both
  writes go through, Alice's screen never holds Bob's plan, a stale move gets the retry message. Shots
  `tests/shots/tempo-*.jpg`.
- `node tests/miners.js [desktop|phone|both]`: landing miners late in the game. Without a browser: the evidence from 8
  real 4-fleet games, every "no miners aboard" case gets a fix that `LF.check` accepts, and each reason staged (miners
  aboard, idle miners here, digging miners here last, a yard here, all 10 out, another station carries them, bugs, a
  rival's world, public information only). In the browser (fast-forwarded to round 8+): Land found and on screen, the
  one-tap "Land 2 miners", pick up here then land, buy then land, 10/10 and "Where are my miners?", the next station
  named, the advice line opening the sheet, 44 px buttons; screenshots `tests/shots/miners-*.jpg`.
- `node tests/explain.js`: 56 checks: the lift (land miners on a clear world, end rounds, come back: dug, lifted, logged,
  sold), the base checklist's reasons and its agreement with `LF.check` over real games, the shipyard's availability
  (Core, your base, ports, rival and suppressed bases, credits, caps) and its agreement with `LF.check`, the advice in
  several states and from public information only, "while you were away", rivals' ore hidden, the tour's 8 steps.
- Browser tests (`NODE_PATH=$(npm root -g) node tests/<name>.js`, the page at `http://localhost:8800/last-fleet/`):
  `smoke.js desktop|phone` (jump from a tapped system's card, land from the landing sheet, the tabs, a world's card,
  the bots' turns, the log, the Swarm sheet, How to play, autopilot rounds, the end sheet with "Who you fought", one
  result, the save cleared), `pacing-test.js` (pick beats of at least 0.8 s before bots' jumps and landings, your own
  moves without them, pause holds, Skip, Fast bots remembered and quick), `save.js` (pause, Save and quit, Continue,
  the exact state, play goes on, `?resume=1`, the save cleared at the end), `online.js` (two tabs: room, join and house
  pick, a bot seat, waitOn, the view hides rivals' cargo and scouting, pause and resume, leave and rejoin, the same
  state on both screens, the end, one result each, the room forgotten), `hover.js` (cards on hover from three camera
  angles, tap, long press, tap off), `sizes.js` (seven screen sizes), `shots.js` (the screenshots below),
  `make-cover.js` (`cover.jpg`). `ux.js desktop|phone|land|both|all`: the game explaining itself, staged from a real game and played through
  the UI: a station jumps in and lifts (toast "+5 ore lifted from …", CARGO ticks to 5, the log, the station card), the
  world's card checklist and the Base button's reasons, building the base from the dock, its shipyard (8 ships, caps)
  and buying a miner, "While you were away", a sale at the Core ("+7 ₵ sold at Meridian Yards", credits tick), the
  shipyard elsewhere ("Ships are sold at the Core or your bases"), the advice line and its toggle, the mining status in
  the dock, the tour through all 8 steps and again from How to play, Skip, 44 px tap targets; screenshots
  `tests/shots/ux-*.jpg`.

After "the game explains itself" (Dec 1, 2026): rules 179/179; explain 56/56; no-peek 13,916/13,916; sim 360 games at 15 ₵
and 360 at 25 ₵, 0 rule errors; ux desktop, phone and phone landscape 46/46 each; smoke desktop and phone, pacing desktop
and phone, save, online, hover and sizes all passed (the stage's share of the window unchanged at every size), no page
errors. Screenshots `tests/shots/ux-{desktop,phone,land}-*.jpg`: 1 ore lifted (crates, toast, CARGO ticking), 2 the base
checklist on a world's card, 3 the advice line ("build a base"), 4 the shipyard, 5 the advice line and the mining tags
("not digging: 3 bugs"), 6 tour steps 1 and 5.

After the graphics review (Dec 1, 2026): rules 179/179; sim 36 games, 0 rule errors; no-peek 13,452/13,452; smoke desktop
and phone, pacing desktop and phone, save, online, hover (its camera distances widened for the bigger systems, and the
"tap empty space" check now finds a spot with nothing on it) and sizes all passed, no page errors. Before and after
pictures at six sizes: `tests/shots/review-before-*` and `review-after-*` (`LF_SHOT=review-after node tests/shots.js
desk1280,desk1920,lap1366,tab1024,phone390,phone844`).

Results on Dec 1, 2026, before the review (software WebGL, Chrome): rules 179/179; sim 600 games, 0 rule errors; no-peek 13,452/13,452
over 24 games; smoke desktop and phone, pacing desktop and phone (pick beats 0.95 s of game time, 4.5 to 4.9 s of wall
time on software WebGL; Skip ran a bot's turn out in 1.1 to 2.2 s), save, online (two tabs), hover and sizes all passed,
no page errors. The flat fallback (`?flat=1`) plays with no page errors (`tests/shots/flat-fallback.jpg`).

## Screen sizes

`tests/sizes.js` (pictures in `tests/shots/size-now-*.jpg`): the same mid-game moment, home view.

| size | stage % of window | systems on screen | End turn on screen | camera rail inside the stage and off the galaxy |
|---|---|---|---|---|
| desktop 1280 x 800 | 69 | 9 of 9 | yes | yes |
| desktop 1920 x 1080 | 75 | 9 of 9 | yes | yes |
| laptop 1366 x 768 | 69 | 9 of 9 | yes | yes |
| tablet 1024 x 768 | 65 | 9 of 9 | yes | yes |
| tablet 768 x 1024 | 49 (the dock no longer squeezes its rows on top of each other; it fills its 46% cap) | 9 of 9 | yes | yes |
| phone 390 x 844 | 48 | 9 of 9 | yes | yes |
| phone 844 x 390 | 53 | 9 of 9 | yes | yes |

## Screenshots

`tests/shots/` (desktop 1280 x 800 and phone 390 x 844), each staged from a real game:

| moment | desktop | phone |
|---|---|---|
| the galaxy map | `shot-desktop-01-galaxy-map.jpg` | `shot-phone-01-galaxy-map.jpg` |
| a system with orbiting planets | `shot-desktop-02-system-orbiting-planets.jpg` | `shot-phone-02-system-orbiting-planets.jpg` |
| a station dropping ships | `shot-desktop-03-station-dropping-ships.jpg` | `shot-phone-03-station-dropping-ships.jpg` |
| a surface battle | `shot-desktop-04-surface-battle.jpg` | `shot-phone-04-surface-battle.jpg` |
| a space battle | `shot-desktop-05-space-battle.jpg` | `shot-phone-05-space-battle.jpg` |
| a base with defences | `shot-desktop-06-base-with-defences.jpg` | `shot-phone-06-base-with-defences.jpg` |
| an infestation card | `shot-desktop-07-infestation-card.jpg` | `shot-phone-07-infestation-card.jpg` |
| the relay of 4 groups | `shot-desktop-08-relay-of-4.jpg` | `shot-phone-08-relay-of-4.jpg` |
| game over with "Who you fought" | `shot-desktop-09-game-over-who-you-fought.jpg` | `shot-phone-09-game-over-who-you-fought.jpg` |
| a hive mother's world | `shot-desktop-10-hive-mother-world.jpg` | `shot-phone-10-hive-mother-world.jpg` |
| an outbreak chain | `shot-desktop-11-outbreak-chain.jpg` | `shot-phone-11-outbreak-chain.jpg` |
| a suppressed base | `shot-desktop-12-suppressed-base.jpg` | `shot-phone-12-suppressed-base.jpg` |
| info cards | `hover-desk-planet.jpg` | `hover-phone-tap.jpg` |

`cover.jpg` (480 x 640) is a real render made by `tests/make-cover.js`: troopers landing on a hive mother's world.

**Watching.** Anyone with a room's code can watch, before or after it starts: Watch, beside Join on the online setup, or
`?room=CODE&watch=1`. They see one player's screen, with every secret taken out until the game is over, and can switch player. The watcher's screen can change nothing in the room (only their name is added to it, so the
players are told), saves nothing and reports no result. `watch.js` is the same file in every game that has it;
`ui.js` calls `Watch.mount` and starts `onDoc` with `Watch.look`. Test: `../watch-tests/regress-watch.js last-fleet`.
