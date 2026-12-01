# Last Fleet: design plan (not built yet)

Shelf status: "coming soon" (id `last-fleet`, prefix `lf`). This file is what we will build when Andy says go.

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

## Still to decide

- Final numbers for the short, standard and long maps (from the sims).
- Are the four carrier groups all one player's relay (so each player runs four), or four players with one group each who share the circuit? The current reading is that each player runs his own relay of groups; confirm before building.
