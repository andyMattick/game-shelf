# Silent Deep: design

Andy's idea (Nov 30, 2026): an ocean hunt that crosses the alien-fleet-and-grid feel of a big naval-invasion film with a
cat-and-mouse submarine chase, told like *Twenty Thousand Leagues Under the Sea*. Nothing here uses a film's names,
characters or branding. Captain Nemo's *Nautilus* (Verne, 1870) is public domain; every other name is ours.

**Below, 1870s:** the *Nautilus*, a brass-and-rivets electric submarine: round viewport, arc lamps, a ram spur, a crew of
eccentrics. **Above, alien:** a fleet of sleek hunter ships around a Spire mothership, shield domes, plasma salvos,
and a grid of listening buoys seeded across the sea. Neither side really understands the other.

## 1. The board

- Open water, 90 by 90 *fathom-units*. The aliens' buoy grid names 9 by 9 **squares**, columns **A to I** (west to
  east) and rows **1 to 9** (north to south). A square is 10 by 10. Positions are whole numbers (continuous enough to
  feel like open water; whole numbers keep every device's arithmetic identical).
- **Depth**: *shallow* (above the thermal layer) or *deep* (below it). Ships are on the surface.
- **Sea floor** (one feature per square, a random layout each game, known to both sides):
  - **Rocks** (3 to 4 squares): spires and islets. Nothing passes through them.
  - **Trench** (a line of 3): a contact deep in the trench makes one ripple level less.
  - **Kelp forest** (3): readings from inside give no heading and only the square; probes can't follow into kelp;
    pings there give only the square.
  - **Wreck** (2): a sub that ends a turn stopped deep in a wreck makes no ripples and pings miss it.
  - **Volcanic vents** (2): they rumble every turn (a moderate ripple at the vent) and hide any other ripple in their
    square.
  - **The sunken city** (1, near the middle): ruins of a drowned city (an objective).
- **Harbours**: three secret harbours, one square each on the map's edges: **Lincoln Island**, **Basalt Cove** and
  **Coral Gate**. Ships can't enter a harbour square (the cliffs).
- **Weather** (public, both sides see it and the next turn's forecast): *clear*, *fog* (no sightings) or *storm*.
  A storm is a band 3 columns wide that crosses the sea two columns a turn for 5 to 6 turns: buoys inside it hear
  nothing, and salvos aimed into it land in a neighbouring square half the time.
- **Current**: a band 2 rows high flows east or west; everything under water that ends a turn in it drifts 4.

## 2. Sides and pieces

**The Nautilus** (1 or 2 subs): hull 3 (2 each in Two Subs), battery charge 6 (max 6), 2 clockwork decoys. It starts deep somewhere on the
south edge (secret).

**The fleet**: the **Spire** (mothership, hull 4, moves 8) and three **hunters** (hull 2, move 20): *Vexa*, *Skarn*,
*Ixil*. Two-sub games add a fourth hunter, *Orrh*. The fleet starts in the north half. 16 buoys stand at the centres of
squares B2, D2, F2, H2, B4 ... H8 (a 4 by 4 lattice), plus 4 spares, 6 probes.
With 2 or 3 alien commanders the ships are dealt out (the Spire and a hunter to the first, and so on).

## 3. A turn: everyone orders in secret, then it all happens at once

Every player gives orders in secret and presses **Orders ready**. The turn resolves in this order:
1. **Weather** moves on (storm band, fog).
2. **Movement**, all at once: ships, the sub(s), monsters, probes, decoys. Then the current.
3. **Rams and cuts** (the sub), then **monster attacks**.
4. **Alien weapons**: pings, salvos, deep charges, probe drops, buoy laying and towing.
5. **Listening**: the buoys and probes record the ripples of everything that moved under water this turn.
6. **Objectives and the end.**

### Sub orders
- **Drive**: *stop* (0, recharges 1), *silent* (up to 8, costs 1 charge, almost no ripples), *cruise* (up to 15; recharges 1
  if shallow: the dynamos), *flank* (up to 22, shallow only; a ram may start deep). Changing depth costs 4 of the
  distance and adds a ripple level.
- **Course**: one or two legs (tap a point, then optionally a second). A second leg that turns back by more than 120
  degrees is a **surprise turn**: the buoys read the wake of the first leg (wrong heading), and any probe or monster
  shadowing within 18 is caught in the lamps: you see it exactly, and a probe ending within 8 is snagged and destroyed.
- **Depth**: shallow or deep.
- **One action**:
  - **Ram** a ship, a monster, a probe (or the other sub in a duel) that you can see: the Nautilus charges at flank
    speed straight at where the target *ends* its move (rising to shallow for a ship) and hits if it gets within 6.
    A ship takes 1 hull; a monster 2. Ramming the Spire under its shield dome hurts the Nautilus instead (1).
  - **Cut a buoy cable**: end shallow within 6 of a buoy: it's destroyed.
  - **Lamp flare** (1 charge): monsters within 15 flee and won't attack this turn; probes within 15 are blinded (no
    report); shallow, it dazzles every ship within 12 (its salvo lands in a neighbouring square). The aliens see a glow.
  - **Electrify the hull** (2 charge): any attack on the Nautilus this turn by a monster or a probe fails; the monster
    takes 1 wound and flees.
  - **Decoy**: a clockwork decoy swims a compass direction, 15 a turn for 3 turns, rippling like a cruising sub.

### Alien orders (every ship: a move and one action)
- **Move**: hunters up to 20, the Spire up to 8, straight line, never through rocks or harbours.
- **Salvo** (any ship): name a square, "B7!". Everything shallow in it takes 1 hit.
- **Deep charge** (hunter): a square whose centre is within 25 of the ship: everything deep in it takes 1 hit.
  (Own probes in the square are lost too.)
- **Ping** (hunter, then 3 turns to recharge): every contact under water within 25 (shallow) or 15 (deep) shows exactly,
  with its depth, as an unknown blip. **The one-ping rule:** every sub hears every ping and learns exactly where the
  pinger is and whether it was caught. Pings draw monsters.
- **Drop a probe** (any ship, 6 in the fleet): a seeker that lives 4 turns, swims 12 a turn after the nearest ripple it
  can hear (within 20), and reports that contact each turn. Dropping one draws monsters to the ship.
- **Tow a buoy** (hunter): a buoy within 10 of the ship's start moves to where the ship ends.
- **Lay a buoy** (Spire, 4 spares) where it ends. **Raise the shield** (Spire): no salvo, but rams bounce.

## 4. Ripples (what the buoys hear)

A ripple has a level: 1 faint, 2 moderate, 3 strong. Buoys hear level 1 within 7, level 2 within 13, level 3 within 19.

| What moved | Level |
|---|---|
| Sub: stop / silent / cruise / flank | 0 / 1 / 2 / 3 |
| ... changed depth | +1 |
| ... deep (under the thermal layer) | -1 (another -1 in a trench) |
| ... rammed or cut a cable | 3 |
| Squid: drifting / hunting / attacking | 1 / 2 / 3 |
| Sea serpent: cruising / charging | 2 / 3 |
| Jellyfish swarm (drifting) | 1 |
| Decoy | 2 |
| Vent rumble | 2 (every turn, at the vent) |

A reading is one per contact: the detecting buoys (the nearest two named), an estimated point and how sure it is, the
level, and a rough heading (wrong by 45 degrees one time in five). Monster ripples use **exactly the same reading**:
nothing in the data the aliens get says what made a ripple. The reading's point is the middle of the contact's path,
so it lags behind it.

## 5. The monsters (bots of the sea, driven by the engine's seeded dice)

- **Giant squid** (1, hp 3): drifts 8 a turn; hunts 15 toward prey within 12 (it feels it), or else the loudest thing it noticed last turn (pings, probe drops,
  salvo splashes, strong ripples, decoys, the sub); attacks whatever is within 7 at the end of its move: the sub (1 hit),
  a probe (eaten), a decoy, or a ship that pinged or dropped a probe near it (it rises: 1 hull). Sometimes it pulls down
  a buoy. Hurt by a salvo or charge, it goes for the nearest ship.
- **Sea serpent** (1, hp 4): cruises 12, charges 25 at strong noises, same attacks.
- **Jellyfish swarm** (1): drifts with the current or 4 a turn; luminous (the aliens sometimes see its glow, which looks
  like a lamp flare); a sub ending a turn inside it is stung (loses 1 charge).
- Monsters flee from lamp flares and from an electrified hull. Wounded monsters flee for 2 turns. They can be killed.
- **The mutual mystery:** the aliens can't tell a squid's ripple from the Nautilus's, and see ships "struck from
  below" by either. The sub hears explosions and pings but never sees why the aliens fire where they do.

## 6. Objectives

Every sub has one secret **objective card**, chosen at the start (the aliens see only the list it was chosen from):
- **Harbour** (three cards): end two turns in a row shallow in that harbour's square (docking). Salvos into a harbour
  square burst on the cliffs half the time.
- **The sunken city**: end 2 turns (any two) deep in the city square, stopped or silent (exploring the ruins). Deep
  charges into the city square burst on the ruins about a third of the time.
- **Raid**: score 8 points: a hull point off a ship 1, a hunter sunk +2, the Spire sunk +3, a buoy cut 1, a probe destroyed 1.
  Sinking the Spire (the relay) also blurs the buoys: no headings for the rest of the game.

Setup choices: *Secret card* (any of the 5, the default), *Secret harbour* (one of the 3 harbours), *Raid* (public).

**Winning:** a sub that completes its objective wins for its side. The fleet wins by sinking every sub or when the last
turn (16) ends. Two Subs co-op: either sub completing wins for both. Two Subs duel: the first to complete wins alone
(both in the same turn: both); the fleet wins if neither does.

## 7. What each side sees (the information model)

The engine keeps one full world. Each side only ever gets its **view** (`SD.alienView(st)`, `SD.subView(st, pid)`);
bots get the same view a person would, and the screen draws only from the view.

**Aliens see every turn:** their ships (exact), their buoys and probes, the weather; the turn's **readings** (buoys
named, point, sureness, level, heading); probe reports (point within 2, level, heading); ping results (exact blips with
depth, no identity); each salvo's square and HIT or MISS (a hit on a monster or decoy is also just HIT); ships *struck
from below*; buoys and probes *lost* (no cause); *a dark shape sighted* (shallow contact within 8 of a ship, not in
fog); *a glow under the water* (a lamp flare, or the jellyfish). They see the candidate objective list but never the card.

**The sub sees every turn:** itself; the sea floor; the buoys it knows (all at the start; new or moved ones once
within 25 shallow or 12 deep; lost ones it cut or passed); alien ships within 35 exactly, farther ones as a bearing
("hum to the north-east"); probes within 15; monsters within 25 as a bearing and *near/far*, and exactly (with what
they are) within 10 (the viewport; 6 in fog); every ping (exactly where the pinger is, whether it caught you); every
splash (the square, never the shooter); what hit it. In co-op it also knows the other sub's position.

## 8. Online and secrets

The room never holds the sub's position. The **referee** device (the first person playing a sub, or the host when the
subs are bots) keeps the full world in its own storage and resolves the turns. The room holds the public part: the
aliens' view, the line-up and the orders' status. Each turn every sub's orders are **sealed** first (`sha256(orders +
salt)`); alien orders are posted only once every sub has sealed, so nobody can react to anyone. A second sub on
another device sends its orders encrypted to the referee and gets its view back encrypted (ECDH + AES-GCM). At the end
the referee opens the seed and every sealed order; every screen replays the whole game from them and checks that it
gives exactly the readings the aliens were shown ("every turn checked").

## 9. Bots

Hidden random personalities, revealed at the end ("Who you fought"). **Subs:** the *Ghost* (deep and silent, harbours),
the *Raider* (rams, raids), the *Trickster* (decoys, surprise turns, lures monsters onto the hunters). **Fleet:** the
*Bombardier* (salvo-heavy), the *Listener* (pings and probes, patient), the *Warden* (guards harbours and the city).
Fleet bots build a heat map from the readings they were shown and nothing else; sub bots plan from the sub's view.

## 10. Numbers to tune with the sim

Tuned: speeds 8/15/22 with no flank below the thermal layer, docking makes a moderate ripple (mooring chains) and a hit
tears the moorings, harbour cliffs 50%, city ruins 35%, two-sub boats hull 2 with a fourth hunter. Target met: the sub
wins 45 to 55% in The Hunt with 1 and with 2 to 3 commanders (README for the numbers).

## 11. How it explains itself (stage 6, Dec 2, 2026)

Andy's rule for every shelf game (Dec 1, 2026): a game that is right but silent is broken. The audit for Silent Deep:
"noise and wake are the game; 26 buttons on the first turn." What a first-timer is taught, in this order (the tour's
steps follow it):

**The Nautilus** (`TOUR`, 9 steps): 1. the secret errand and how to win; 2. your wake is your noise (each speed, how loud,
who hears it); 3. deep or shallow (what deep hides, what only a deep charge reaches); 4. the battery (what costs, what
recharges); 5. *try it now*: plot a course (the tour waits for the tap); 6. what you hear (the scope, pings, explosions);
7. salvos, charges and pings (where they land, when you are out of reach); 8. one action a turn (ram, cut, flare, shock,
decoy; a grey button says why); 9. the 💡 line.

**The fleet** (`TOUR_FLEET`, 7 steps): 1. find the Nautilus (you see only what the buoys hear); 2. the buoys and their
readings (monsters ripple the same); 3. each ship: a move and one action; 4. *try it now*: move a ship; 5. salvos,
charges, pings and probes; 6. the reckoning (where the sub could be); 7. the 💡 line.

Everything else is in `help.js`, pure functions over one seat's view (the no-peek rule):
- **The 💡 line** under the board: the most useful next move with its numbers. For the sub: found by a ping, a charge or
  salvo in or next to your square (the one that can hurt you first), a beast hunting you (and Flare or Shock), a probe
  shadowing you (double back to snag it), one turn from docking or exploring, the way to the objective in turns, a raid
  ram or cable that scores (or wins), a low battery, a ship close while you plan to stay shallow, and the wake forecast
  ("At Cruise shallow your wake is moderate: buoys within 13 hear it. 2 known buoys in range (D6, F6)"). For the fleet:
  a ship struck from below, a sighting, a ping's blips, a salvo with no square, the reckoning ("The buoys point to E6
  (31%) and E7 (18%), probably deep: a deep charge from Skarn"), a ready ping that covers much of it, an idle ship, and
  the objectives late in the game. The reckoning is the fleet bot's own particle filter, run on the fleet's view.
- **Cards and intents:** hover or tap any ship, beast, probe, decoy or buoy (a long press looks without acting, and on
  open water shows the square: terrain, harbour, current, storm, and for the fleet the reckoning's share). Beasts in the
  lamps say what they do next turn ("Hunts you: it swims up to 15 toward where you are now; bites if it ends within 7")
  and a red ring shows the bite reach; probes say whom they follow, with a ring for their hearing. An alien ship's orders
  are sealed, so its card says what it *can* do next turn, with its ping recharge worked out from the pings you heard.
- **Checklists:** a grey button stays tappable and lists ✓ and ✗ with the numbers (Silent, Flank, Flare, Shock, Decoy,
  Ram, Cut cable, Orders ready; Ping, Probe, Tow, Lay). They agree with `SD.checkOrders` (tests/explain.js). The cut aim
  and the course clamp share `Help.reachPt`, so a rounded point never lands past the reach.
- **Resource flows:** every gain and loss of the turn plays as a beat after the replay: a float on the board where it
  happened, a toast with the numbers ("+1⚡ from the dynamos at Cruise (battery 5 of 6)", "−1 probe: Vexa dropped one
  (5 probes left)"), the gauge ticks from the old number, and the log keeps it. Then a "while you planned" box sums up
  the turn.
- **Real choices:** ⚖ Compare puts the four speeds side by side at your depth (reach, wake, how many known buoys hear it,
  battery) with shallow against deep, and for the fleet a ship's actions with what each would do now and what it costs.
