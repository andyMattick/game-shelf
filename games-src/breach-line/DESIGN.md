# Breach Line: design

A co-op tower-defence card game turned inside out. Giant bugs crawl **out** of a glowing rift in an ocean trench,
ring by ring, toward the sea walls and the coastal cities behind them. The defenders fight them with cards (hit a
bug by its colour and its ring) and with three giant mechs that wade through the rings, brawl the big ones, block
the walls with their own armour, gain experience and new gear, and **dive into the rift** to raid the Hive Mother in
her cavern. Kill the Mother on a raid and the rift seals. Lose every city and the coast is gone.

The rhythm (Andy, Nov 30, 2026): *"you punch, clear out the little baby hive bugs. A big monster comes. It's clear
enough to send somebody down to the hive. They take a couple shots at the Mother, and then they shoot back up, and
they do this for a couple rounds."* So a game is a run of **cycles**: hatchlings swarm out, a boss (sometimes two)
arrives with an escort, the defenders beat it, a mech dives on a raid, the Hive retaliates, and the next tide comes.
A normal game has 3 or 4 raids.

All names (Breach Line, the mechs, the bugs, the bosses, the Mother, the cities) are our own.

## Sides and modes

- **Defenders:** 1 to 4 players, co-operative, open hands (like the classic: everyone sees every defender card).
  Each takes their own turn; the Hive moves after every defender turn.
- **The Hive:** one side. A bot with a secret personality, or a person.
- **Modes:** people (1-4) defending against a Hive bot; a person as the Hive against 1-4 defender bots; online by
  room code in any mix (one Hive seat, human or bot; 1-4 defender seats, humans or bots). On one device the defenders
  can be several people (open hands, so no curtain); a human Hive plays only against defender bots there, or online.
- **Difficulty:** Easy, Normal, Hard (the Hive's hand, quota and evolution pace).

## The board

A round ocean rift seen in 3D. **Six sectors**, coloured in pairs like the classic: sectors 1-2 **Red**, 3-4
**Green**, 5-6 **Blue**. Five rings from the centre out:

| ring | name | what's there |
|---|---|---|
| 0 | **Deep** | the rift's edge. New bugs come up here. Cards can't reach it (except Orbital Lance); mechs can wade in. |
| 1 | **Trench** | |
| 2 | **Shelf** | |
| 3 | **Shallows** | right under the sea wall. |
| 4 | **Coast** | past the wall: the six cities and their docks. |

Each sector has one **sea wall** (between Shallows and Coast) and one **city** on the Coast.
Cities: Port Halden, Saltmere (red); Greywick, Corran Bay (green); Velis, Northmouth (blue).

## Winning and losing

- **Win:** destroy the Hive Mother's core on a raid. The rift seals.
- **Lose:** all six cities fall.
- If the Hive deck runs out, an **Endless Tide** is shuffled in (more and bigger bugs every tide, quota +1), so the
  coast can't hold forever: the defenders have to raid.

## Setup

- Walls and cities all standing. A city takes two hits to fall (the first puts half its lights out). Mechs: **Anvil** in the Shallows of sector 1, **Kestrel** sector 3, **Lantern**
  sector 5.
- Six crawlers: in the Trench of sectors 2, 4, 6 and the Deep of sectors 1, 3, 5.
- Defender deck shuffled; each defender draws a full hand (1 player: 7 cards, 2: 6, 3 or 4: 5).
- Hive deck built from four **tides** (below), each tide shuffled on its own, tide 1 on top.

## A defender's turn

1. **Draw** up to your hand size. Any **level-up** waiting is picked now (choose 1 of 3 new pieces of gear).
   **Dock crews:** each working mech on the Coast in front of a standing city repairs 1 armour.
2. **Discard and draw** once (optional).
3. **Trade** once with another defender (optional): swap one card each. A bot always says yes; a person can say no.
4. **Play cards**, as many as you like and can.
5. **Mech orders:** each working mech gets one order a turn: step 1 space (Kestrel 2), or brawl a bug in its space,
   or (with gear) fire missiles, or **dive** into the rift (below). Mech cards are extra moves on top.
6. **End turn.** Then the Hive takes a turn.

### Defender cards (61)

| card | copies | what it does |
|---|---|---|
| **Depth Charge** (red/green/blue) | 3 each | 1 damage to a bug of that colour in the **Trench** |
| **Railgun** (red/green/blue) | 3 each | 1 damage, **Shelf** |
| **Shore Battery** (red/green/blue) | 3 each | 1 damage, **Shallows** |
| | | (any of these three also hits a bug of its colour on the **Coast**) |
| **Strike Wing** (two per colour) | 6 | 2 damage to a bug of its colour in any ring from Trench to Coast |
| **Flak Burst** | 2 | 1 damage to every flyer (Dartwings, Hollowwing) in one colour |
| **Seawall Crew** | 3 | rebuild a wall |
| **Barrier Foam** | 1 | fortify a standing wall: the next hit on it is absorbed (the bug still takes 1) |
| **Orbital Lance** | 1 | kill any small bug in any ring, even the Deep; a boss takes 3 |
| **Flash Freeze** | 1 | a bug skips its next move |
| **Repel** | 1 | push a small bug back to the Deep |
| **Sonar Lock** | 1 | your next hit card this turn kills its bug outright (a boss takes 2) |
| **Resupply** | 2 | draw 2 cards |
| **Charge** | 4 | a mech moves up to 2 spaces and brawls a bug there with +1 |
| **Grapple** | 3 | a mech brawls a bug in its space; the bug is held (no move next Hive turn) and can't hit back. Flips a curled Tumbler. |
| **Plasma Blast** | 3 | a mech blasts a bug up to 1 space away (Lantern 2) for 2 |
| **Jump Jets** | 2 | a mech jumps up to 3 spaces (Kestrel 4) |
| **Tow Wall** | 2 | a mech in the Shallows or on the Coast drags a wall section into place in its sector or a neighbour |
| **Dock Repair** | 2 | a mech on the Coast at a city's dock repairs fully; anywhere else +2. Brings a disabled mech back. |

**Hits on bosses with escorts:** while small bugs share a boss's space they shield it: hit cards, Plasma Blast and
Orbital Lance can't target that boss. A mech in the boss's space can still brawl or grapple it.

The deck is reshuffled from the discards when it runs out.

## The mechs

| mech | armour | special |
|---|---|---|
| **Anvil** (orange) | 6 | heavy fists: brawls deal 2 |
| **Kestrel** (white) | 4 | fast: its step order moves 2; Charge and Jump Jets reach 1 further |
| **Lantern** (violet) | 5 | arc lamp: Plasma Blast deals 3 and reaches 2 spaces |

- A mech stands in a space (sector, ring); it can go anywhere from the Deep to the Coast, stepping one ring or one
  sector at a time, over walls.
- **Brawl:** damage = its punch (Anvil 2, others 1) + gear. A bug that survives and is big (3+ health, or a boss)
  hits back for its claw. Grapple never gets hit back.
- **Blocking:** a bug that starts the Hive move in a working mech's space doesn't advance: it claws the mech instead
  (claw 1, bosses 2 or more). Flyers aren't blocked. So a mech in the Shallows is a living wall.
- **Disabled:** at 0 armour a mech is disabled and towed to the nearest standing city's dock. It's back in action at
  2 armour (dock crews, or Dock Repair).
- **Experience:** +1 for every point of damage it deals, +1 per kill (+4 for a boss), +1 per boss claw it soaks, and
  big raid XP: +1 per point of damage to the Mother and +3 for coming home. Levels at 6, 16 and 32 XP; each level
  offers 3 random pieces of gear, pick 1 (no repeats on a mech). The 3D model wears what it has.

### Gear

| gear | effect |
|---|---|
| **Chain Sword** | brawls and raid strikes +1 |
| **Missile Pods** | a new order: missiles, 1 damage to up to 2 bugs within 2 spaces (+1 to flyers) |
| **Energy Shield** | ignores the first point of damage each Hive turn and each raid round |
| **Grapple Cable** | brawls and grapples reach 1 space |
| **Cryo Cannon** | bugs it damages and doesn't kill are frozen (skip their next move) |
| **Repair Drones** | repairs 1 at the start of every defender turn, wherever it is |
| **Overcharge Core** | Plasma Blast +2 |
| **Thrusters** | step orders +1, Jump Jets +1 |
| **Reinforced Plating** | max armour +2 (and +2 now) |

## The Hive's turn

1. **Evolve** if an evolution is waiting (pick 1 of 3).
2. **The bugs move** (automatic, below).
3. **Draw** up to the hand size (5; Easy 4, Hard 6).
4. **Play** exactly the **quota** of cards. New bugs come up in the Deep of a sector you choose, at most 2 new bugs a
   sector a turn. A boss revealed last turn must come up first (it counts toward the quota).
5. **Retaliate** (optional, any time in the turn): spend a retaliation token (one is earned per raid) to spawn three
   crawlers in the Deep of a sector.

**Category** starts at 1 and goes up by 1 with every boss that comes up and every Endless Tide. **Quota by category**
(Normal): 1-3: 2 cards; 4-6: 3; 7+: 4. Easy: 2 up to category 5, then 3. Hard: 2, 2, then 3 from category 3, 4 from 6.
Hive hand: Easy 4, Normal 5, Hard 6 (+1 with Hive Mind).

### How bugs move (one step each Hive turn, in order from the coast inward)

- **Normal:** one ring outward (speed 2 bugs: two). From the Shallows a bug hits the wall: the wall falls and the bug
  takes 1 (a fortified wall loses its foam instead). With no wall it goes onto the Coast and smashes the city there
  (the bug takes 1). On the Coast bugs rampage one sector clockwise each turn, smashing cities.
- **Escort (while a boss is up):** small bugs stop going for the cities and protect the boss: each steps toward the
  nearest boss, or toward a mech that has come within a space of it (intercepting), and stays at the boss's side.
  The Swarm Queen is the exception: under her the swarm rampages at double pace toward the cities.
- **Blocked:** a bug that starts in a working mech's space claws it instead of moving (not flyers).
- **Frozen/held** bugs skip one move.

### Small bugs

| bug | health | look | what it does | counter |
|---|---|---|---|---|
| **Crawler** | 1 | low six-legged swarm bug, three to a token | the basic swarm | anything |
| **Dartwing** | 1 | winged dart | **flies:** moves 2 rings, flies **over** walls without breaking them (straight at the city), never blocked | Flak Burst, Missile Pods (+1 to flyers), any hit card in its ring |
| **Spitter** | 2 | tall, a glowing acid sac | **shoots:** from the Shelf it spits down its sector's wall; if a mech is within 1 space it spits the mech (1) instead of moving | kill it in the Shelf, or keep mechs away |
| **Blister** | 1 | bloated, pulsing sacs | **bomber:** next to or with a mech it explodes for 2 on every mech in its space; at a wall it blows the wall and itself up; killed by a brawl it bursts on the brawler (1) | kill it with cards or plasma from range |
| **Tumbler** | 2 | armoured roly-poly that rolls into a ball | **rolls** 2 rings in a straight line; **curled**, the first card hit each turn only flips it open (no damage) | Grapple flips it, mechs crack it (they ignore the curl), or two cards |
| **Razorback** | 2 | spiked quadruped | the brute | |
| **Ironshell** | 3 | domed armoured beetle | big: hits back when brawled | mechs |

### Bosses (giant bugs)

One boss comes in each tide (in the back half of it, so the hatchlings come first); tide 3 brings **Twin Brood** (two
at once). When the Hive draws a boss the rift flares and everyone sees it: **"Boss coming"**. It comes up first thing
on the Hive's next turn, in a sector the Hive picks (a twin's partner comes up opposite), with an **escort** of 2
crawlers in the neighbouring Deeps.

**The swarm feeds it:** a boss's power is the number of small bugs on the board when it comes up, divided by 4
(at most 3): +1 health per power; power 2+ also +1 claw; power 3 also plated (hit cards deal at most 1). The HUD
warns "Boss coming: 9 bugs up = +2 power" so clearing the hatchlings first matters.

| boss | health | claw | power |
|---|---|---|---|
| **Skarn the Broodbearer** | 5 | 2 | lays a crawler in its space every Hive turn |
| **Vorrak the Tidecaller** | 5 | 2 | when it comes up, every bug moves a ring; it shrugs off Flash Freeze |
| **Old Ironjaw** | 6 | 2 | plated (hit cards deal at most 1); walls and cities don't hurt it |
| **Mirevenom** | 5 | 2 | spits walls down from the Shelf; heals every bug 1 each Hive turn |
| **Hollowwing** | 4 | 2 | flies: 2 rings a turn, over walls, never blocked |
| **Queen Ssareth** (Swarm Queen) | 5 | 2 | her swarm rampages: small bugs move double toward the cities instead of escorting |

## Raids: diving into the rift

- **When:** every boss killed **opens the rift** for one raid (they stack). A working mech with 2+ armour standing in
  the Deep or the Trench, with no bug in its space, can use its order to **dive**.
- **Below:** the hive cavern (its own 3D scene). Each raid round:
  1. **The Hive picks a defence**, in secret: **Claw** (2 damage after the shot), **Brood** (minions: in phase 1
     they nip for 1, in phase 2 two more guards), **Harden** (the plate regrows before the shot lands), or **Seal**
     (the way out closes faster).
  2. **The diver shoots:** a point-blank **strike** (its punch + 1, + gear) at a target, and it may add one card to
     the shot: Plasma Blast (+2, Lantern +3, Overcharge Core +2 more), Charge (+1), Grapple (rips all plates off a
     claw; +1 against guards or the heart), a hit card (+1; against a claw only one of its colour), Strike Wing (2
     more straight through the plates), Dock Repair (+2 armour), Jump Jets (the Claw misses this round).
     Damage past a broken part carries on to the next part of the same phase.
  3. The defence lands. The **way out** closes by 1 a round (Seal: 3).
  4. **Greed or go:** another round (at most 4) or **shoot back up**. Coming up with the way out at 4 or more costs
     2 armour per point over 3. A diver disabled below is hauled up by its tether to a dock, and the Mother heals a
     plate.
- After a raid: the diver is back in the Deep where it dived (+3 XP), and the Hive earns a **retaliation** token.
- **The Mother, Nhal-Varu** (damage stays between raids):
  - **Phase 1, the claws:** three claws, red, green and blue, each with 1 plate and 1 health. Plates come off first.
  - **Phase 2, the brood heart:** heart 4, guarded by 2 guards; guards must die before the heart can be hit.
  - **Phase 3, the core:** core 3. She's furious: every defence +1.
  - Each phase change the Hive evolves (a free evolution) and the rift spits out 2 crawlers.
  - In phase 3, every Hive turn she screams: the Hive must play 1 extra card.

## Hive deck: the tides

| tide | cards |
|---|---|
| 1 | Crawler ×4, Dartwing, Spitter, Razorback, Blister, 2 events, 1 boss |
| 2 | Crawler ×3, Dartwing, Spitter, Razorback, Blister, Tumbler, Ironshell, 3 events, 1 boss |
| 3 | Crawler ×3, Dartwing, Spitter, Razorback, Blister, Tumbler, Ironshell, 3 events, **Twin Brood** |
| 4 | Crawler ×3, Dartwing ×2, Spitter, Razorback, Blister, Tumbler ×2, Ironshell, 3 events, 1 boss |
| 5+ (Endless) | Crawler ×4, Dartwing ×2, Razorback ×2, Blister ×2, Tumbler ×2, Ironshell ×2, 2 events, 1 boss |

**Events** (dealt into the tides at random): **Tremor** (every bug moves a ring), **Red / Green / Blue Surge** (bugs
of that colour move a ring), **Molt** (every bug heals 1), **Hardened Shell** (a bug +1 health and max), **Frenzy** (a
bug moves a ring now), **Seaquake** (a wall of your choice crumbles), **Brood Burst** (2 crawlers up in a sector).

## The Hive evolves

Biomass: +1 for every bug that dies (+3 for a boss). At 8, 18 and 30 biomass (Easy 10/22/36, Hard 6/14/24), and at
each of the Mother's phase changes, the Hive picks 1 of 3 evolutions:

| evolution | effect |
|---|---|
| **Chitin Plates** | new Razorbacks, Ironshells and Tumblers +1 health |
| **Swift Legs** | crawlers move 2 |
| **Acid Blood** | a bug killed by a brawl burns the mech for 1 |
| **Regrowth** | bugs in the Deep and Trench heal 1 each Hive turn |
| **Hive Mind** | hand +1 |
| **Burrowers** | new bugs may come up in the Trench |
| **Wall Gnawers** | bugs that hit a wall take no damage |
| **Venom** | claws on mechs +1 |

## Bots

- Bots only ever see what their side can see (`BL.view`): the Hive bot never sees the defenders' hands or either
  deck's order; defender bots never see the Hive's hand, its secret raid defence or its evolution offers.
- **Hive personalities** (secret, revealed at the end under "Who you fought"): **The Swarm** (floods cheap bugs wide),
  **The Siege** (hammers the weakest wall and the city behind it), **The Hunter** (goes after the mechs), **The Tide**
  (saves movement cards for big surges), **The Brood** (evolves fast, holds its big bugs for later).
- **Defender personalities** (revealed as "Who fought beside you" / "Who you fought"): **The Marksman** (cards
  first), **The Brawler** (mechs forward, dives greedy), **The Engineer** (walls and repairs), **The Captain**
  (balanced).

## Watching other players

Every bot (or other player's) action plays step by step: the card or bug it picked (a banner and a highlight), the
target or path marked, then the hit, move or spawn, about a second a beat. A mech's brawl, missiles or dive gets its
own order beat (the mech ringed, its target marked); a mech move gets a pick beat and a path beat before the walk. Bug moves after a turn advance together,
then each wall, city and mech hit gets its own beat with the camera on it. Boss arrivals flare the rift and pull the
camera in. Raids cut to the cavern. Tap to skip a beat, Skip for the rest, or Fast bots in the menu.

## How it explains itself

Pipeline stage 6 (Dec 2, 2026), after Andy got lost in two games whose rules worked ("I think we need a walkthrough on
this too", End of Track, Dec 1) and asked for a walkthrough in every game. Breach Line already showed the threat (the
intents); this adds what to do about it. Everything a player is told comes from `help.js`: pure functions over the
seat's own view (`BL.view`), so the help never knows more than the player, the same no-peek rule as the bots.

The guided first game follows this list, one coach card per item on the real board (it starts by itself in your first
game; Back, Next, Skip tour, Done; replay it from ☰ or How to play):
1. **Hold the line** (the cities): bugs crawl out ring by ring, smash the wall, then the city; a city takes two hits.
2. **See what they will do** (👁): the arrows and the "Next Hive turn:" line on every bug's card.
3. **Cards hit by colour and ring**: a Red Railgun hits a red bug in the Shelf; Strike Wings anywhere; nothing in the Deep.
4. **Try it now**: tap a bright card, the bugs it reaches glow, tap one. The tour waits for the real play.
5. **Three mechs**: one order each a turn, step or brawl, a mech in a bug's space blocks it, towed to a dock at 0.
6. **Experience and gear**: XP for damage, kills and raids; levels at 6, 16 and 32 XP, pick 1 of 3 gear.
7. **Bosses**: the flare, +1 power per 4 small bugs up, escorts shield it from cards (send a mech in).
8. **Dive into the rift**: a boss kill opens it; Deep or Trench, 2 armour; greed or go; three phases.
9. **The 💡 line**: the most useful next move; tap it to look there; ✕ turns it off.

The other pieces:
- **The 💡 advice line** under the hint, one line with the numbers, most useful first: a city or wall about to be hit
  and what in your hand stops that bug (a card that kills it, a mech that can step in to block it, Flash Freeze or
  Repel, or what card would reach it); a mech that would be disabled; the rift open (dive now, or which mech to step
  into the Trench); a boss coming ("9 bugs up = +2 power. Kill 2 and it rises with +1"); a boss shielded by its
  escort, or open to a card; a wall to rebuild; a mech to repair; a card that kills a bug; a dead hand (discard and
  draw); an idle mech; in a raid the shot that breaks the most; greed or go with the claw and the squeeze; the Hive's
  own seat. Tap it: the camera flies to the bug and opens its card (or picks the mech). ✕ or the ☰ menu turns it off.
- **Cards and intents** (from Nov 30, unchanged; their computation moved into `help.js` so the advice line shares it):
  every card now also has a status line (a mech: ready, its armour and XP, or "takes 3 next Hive turn: it would be
  disabled"; a wall and a city: up, foamed, hit next turn, one hit from falling).
- **Checklists**: a dim card says why when tapped ("✗ no red bug in the Shelf or on the Coast", "✗ only Skarn is
  there, shielded by its escort"); the Dive button is always there for a picked mech and, while it can't dive, is grey
  with its list (✓ the rift is open, ✗ in the Shelf: 1 ring further in, ✗ 1 armour (needs 2), ✗ a bug in its space,
  ✗ its order is used); the mech's hover card carries the same list while the rift is open. Discard & draw and Trade
  say they are once a turn. The lists agree with `BL.check` in every state of 52 bot games (`tests/explain.js`).
- **Resource beats**: every XP gain is an `xp` event from the engine (presentation only: the mech, the amount, the
  running total). "+2 XP" rises over the mech, a toast says "+2 XP for Anvil (8 of 16 to level 2)", the chip's XP
  counter and gold bar hold still until that beat plays and then tick, and the 📻 radio keeps the line. Dock and drone
  repairs ("+1 armour for Kestrel at the Greywick dock (3/4)"), the rift opening ("1 dive ready") and cards drawn do
  the same.
- **While you were away**: at the start of your turn a short summary of the Hive's (and teammates') turns: walls and
  cities hit, damage to each mech, bugs that came up by colour, a boss flaring or rising, evolutions, retaliations.
- **Real choices**: greed or go shows both choices side by side with their numbers (one more shot: the damage, her
  claw, the way out and what coming up would then cost; or shoot back up now: +3 XP, her damage stays), never one lit
  path; the level-up gear and the Hive's evolutions were already three side by side.

## Numbers that were tuned (all-bot sims, tests/sim.js)

Normal, co-op against the Hive bot: about 50% defender wins with about 3 raids a game (the target was 45-60% and 3-4
raids). Easy about 75%, Hard about 27%. What moved it there, in order: the Hive plays exactly its quota (not quota+1);
bosses 4-6 health, power per 4 bugs (max 3); every mech gets its own order each turn; cities take two hits; each boss
kill opens the rift for one raid; a raid round is a strike plus an optional card and damage carries over; Mother
health 1+1 per claw, heart 4, core 3; hand sizes 7/6/5/5 by player count; defender bots learned to keep mechs out of
packs of bugs. See README.md for the latest numbers.
