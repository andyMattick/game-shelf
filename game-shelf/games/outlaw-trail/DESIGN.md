# Outlaw Trail: design (prototype)

Working title. A single-player, FTL-style run: an outlaw gang rides south across the territory, robbing as it goes,
while a bot **Marshal** closes in. It is a **real-time-with-pause squad action game** (Desperados III / Commandos / FTL's combat), not a board game:
the heists and getaways run continuously and you can freeze time (Space) at any moment to look and give orders. The
between-jobs parts (the territory map, the hideout, the town) are menu-like the way FTL's are, but alive. Keyboard and
mouse first (it's for Steam); touch works for testing on a tablet. This web prototype exists to answer one question:
**is the loop fun?** Andy reacts to
this doc; numbers marked *(tuned)* come from the bot sims (see the end).

## The goal and how a run ends
- **Win:** reach the **Mexico border** (the far right of the territory map) with **$12,000 stashed** (after the fence's
  cut). You retire. The run summary lists who made it, the take, the jobs and the dead.
- **Lose:** the whole gang is dead or in jail, or you reach the border with less than the goal ("broke in Mexico" counts
  as a loss, but the summary shows how close you came).
- One run is about 20 to 40 minutes: 10 to 13 jumps across the territory and usually 6 to 8 jobs.

## The loop
**Travel (map) → Plan (scout) → Job (heist) → Getaway (chase level) → Hideout → Town → Travel ...**
with **heat** and **notoriety** rising over the run (next section). Heat is how hard the law is hunting you right now
(bigger posses, a faster Marshal on the map; laying low cools it). Notoriety is your name in the papers: it never cools,
and it decides how many men the Marshal can hire and what kind.

1. **Travel: the territory map (FTL's sector map).** About 30 nodes in 13 columns from Missouri (left) to the border
   (right): towns and rail junctions (where jobs are), stage stops, canyons, water holes, ranches, river crossings,
   ghost towns, rail lines. Each jump moves you one column right along a trail. Unknown nodes show "?" until you're
   next to them (a Scout sees two columns ahead). **The Marshal's front** (a line of dust and riders) sweeps in from the
   left, one step per jump (faster with high heat; laying low costs map time too). If the front reaches your node, his
   posse ambushes you (a getaway level with no loot to lose but your lives). Most nodes have an **event card**.
2. **Plan, at a job node.** Three robbery opportunities appear, **one of each size** where the place has them
   (Andy, Nov 29: "jobs of varying sizes"):

   | Size | Jobs | Riders | Law, heat and notoriety | Catches |
   |---|---|---|---|---|
   | **Small** | general store, card game at the saloon, a lone stagecoach | 2 to 3 | little law (×0.4), half the heat, a short getaway with a small posse | rarely (×0.4) |
   | **Medium** | payroll office, small-town bank | 3 to 4 | normal | normal |
   | **Big** | city bank with a two-safe vault, the express train, the riverboat | 4 to 5 | more guards and law (×1.5), heat ×1.3, a longer getaway | more often (×1.4) |

   A run starts with 3 riders, so a big job needs recruits first, and losing riders can lock you out of big jobs until you
   hire. Small jobs are where you blood new recruits and keep money coming when the gang is hurt.
   The Marshal has **already** spread his men across the three, secretly. You spend **scouting actions** (2, +1 per
   Scout, +1 with Brains, +1 per Hawk eye): each one sends a gang member to look at one target. **You can never scout all
   three** (Andy: "you can never scout ALL 3 locations"): at most two targets can be looked at in one plan, however many
   looks you have; the rest go into **deeper looks** at those two. A first look gives a range for loot and law and finds
   the target's **catch** half the time; a second look, or any look by a Scout (or a Sniper with Spotter), gives exact
   numbers, the kinds of lawmen and always finds the catch; a third look marks a **back trail** out (the posse starts 3 s
   later). The Plan screen says "scouted 1 of 2 targets", greys out the third card's look button once you've picked two,
   and shows what each look found. Each look can get the scout **spotted** (about 20%, a Scout 7%, a Smooth Talker or Sniper 10%,
   halved by a Spotter or a dark lantern; more with heat): heat +6, and the Marshal wires one more man to that target.
   Then pick a job and a crew inside its size (or ride on without robbing).
   - **Catches** (Andy: "certain jobs REQUIRE the dynamite, but you only learn that through scouting"). About 40% of
     targets have one early, up to 65% later in the run. Going in without what a catch needs is allowed but much worse:

     | Catch | Jobs | Needs | Without it |
     |---|---|---|---|
     | ⏲️ Time-lock safe | banks, payroll, riverboat | dynamite (a Demolitions man cleanly; anyone else burns half of the safe) | the safe can't be cracked: only the strongbox and tills |
     | 🚃 Iron express car | train | dynamite (blast an iron door or the wall) | the express car's safe is out of reach |
     | 🔑 Strongbox with a key | banks, payroll, riverboat, store | a Smooth Talker (or Silver tongue) sweet-talks the clerk, or dynamite | the strongbox stays shut |
     | 🎯 Rifleman on the road | any | a Sniper or a long rifle in the crew takes him off the ridge before you ride | he shoots at you from the rocks all along the getaway |
     | 🩸 A long ride out | any | a Doc or a medical kit | every wounded rider loses another wound on the ride, and can bleed to death |

     The Plan card shows "Catch: ?" until it's found, then what it is, what beats it and whether the crew you've picked
     has it ("✓ Rose H. in this crew can deal with it" / "✗ Nobody in the gang can"), and the Ride in panel warns you.
3. **Job: the heist, real time with pause.** A small top-down level: bank floor, three train cars, a stagecoach at
   a water stop, a payroll office, a riverboat. The world runs on its own: guards walk their routes with their **vision
   cones** drawn on the floor, townsfolk mill about, clerks work the counter, and the **suspicion** meter builds.
   - **Controls.** Click an outlaw (or 1 to 5, or drag a box) to select; right-click the floor to move, right-click a
     thing to use it (a safe: crack it; a locked door: pick or force it; a clerk: talk or knock out; a lawman: shoot; a
     horse: ride out). The action bar shows each outlaw's abilities. **Space** pauses: look around, queue orders, go.
     Mouse wheel zooms, drag with the right or middle button (or WASD) pans, the camera can follow the selected outlaw.
     Touch: tap to select, tap to move or use, two fingers to pan and zoom, the ⏸ button to pause.
   - **Actions take time** and you watch them happen: cracking a safe (10 s, Fast Hands 4 s), grabbing a bag (1.2 s),
     picking a lock (Fast Hands, silent), forcing a door (loud), talking a clerk round, a knockout, lighting dynamite.
   - **Stealth vs loud.** Being seen is fine in public (you're customers). Being seen **behind the counter, in the vault,
     carrying loot or doing something wrong** fills the suspicion meter fast (closer is worse; guards fill it faster than
     townsfolk); it also creeps up on its own. A guard who sees something odd turns and walks over. **Noise** spreads:
     a forced door is heard across the room and guards come to look; a guard who finds a knocked-out body raises
     suspicion by 30 and searches. A gunshot or dynamite is the alarm at once. A quiet run is slow; a loud run is fast
     and costly (notoriety, below).
   - **The alarm.** Guards draw and fight from cover, townsfolk run screaming for the doors, and the Marshal's men ride
     in **in waves** (the first 12 s after the alarm, then every 10 s; Brains buys 5 s). The game auto-pauses on the
     alarm. **Hands up!**: a lawman caught up close (4 squares) by two or more outlaws may give up on the spot (30%, +30%
     with a Bulk there, +10% for a hired guard, −20% for Pinkertons and hunters). Take more or run: ride out from the
     horses with what you carry. A quick smash-and-grab pays: the gang that's out within 14 s of the alarm gets a head
     start on the posse (0.6 s for every second to spare).
   - **Shootouts.** Everyone armed fires on their own once the shooting starts (or on your order: right-click a target;
     **Hold fire** keeps an outlaw quiet). Each shot rolls aim − 4% per square − cover (half cover such as a counter,
     crate, rock or wagon −25%; a wall corner or safe −40%), −15% if the shooter is moving, +15% against someone who
     hasn't noticed you. Cover only counts on the side facing the shooter, so flanking matters. Guns reload (revolvers
     1.3 s, the Sniper's rifle 2.2 s). Tracers, muzzle flashes, hit flashes, screen shake on dynamite. A hit is one
     wound. At 0 an outlaw is **down** (auto-pause): a friend can help them up (Doc does it better); shot again while
     down, they **die** (permadeath). Anyone left down when the gang rides off is **jailed**.
4. **Getaway: an action level.** The gang rides right along a long canyon, rail line, open desert or river ford with the
   camera following the pack; the posse rides in from the left, faster than a loaded horse. Same squad rules, mounted:
   - Riders gallop forward on their own; you **steer** each one (click where to go: the high trail or the low one, round
     the gully, into the rocks), **halt** to fight from cover, and everyone shoots back on their own.
   - Loot weighs: every bag past 2 (Bulk 4) slows a horse. **Drop a bag** to speed up: a lawman who rides over it often
     takes it and turns back. A dropped bag can be **picked up again** by an outlaw you steer back over it (galloping riders don't stop for it).
   - A hit can strike the **horse**: a wounded horse is slower, a dead one leaves the rider on foot behind a dead-horse
     barricade.
   - A clean job (no alarm) means a late, small posse. An alarm means a bigger one on your heels: half of the waves
     that never rode in, plus a few more as heat rises. Small jobs have short getaways and small posses; big ones long
     getaways. A rifleman on the road (a catch) lies on the ridge and fires all the way past unless a Sniper or a long
     rifle took him off it.
   - Ride off the right edge to escape. Downed riders are taken (jailed) and their loot goes with them.
5. **Hideout.** Fence-free time: heal (1 wound each, Doc heals all; riders who sat the job out rest up fully),
   **level-up choices** (below), **lay low** for days (each day heat −12 but the Marshal's front gains ground), and a
   hideout event (a fight over shares, a wounded stranger, a newspaper with your faces on it, or a rider who wants out).
5b. **The spoils** (after every job that took money): pick 1 of 3 cards for the deck, a rider or your poker hand (see
   "The cards" below).
6. **Town** (the job node's town or trading post). **Fence the loot** (the fence keeps 30%, 27% with a Smooth Talker,
   18% with Fence's friend; Nov 30, was 25% and 15%) and **pay the gang's wages**, **recruit** from two or three drifters (the gang can grow to 7),
   and visit the **trading counter**: cash in your poker hand for credits and trade them for gear, charms, card upgrades
   and removals, the doctor or a bribe for the sheriff (Andy, Nov 30: money no longer buys gear). Then back to the map.

## The crew
Every outlaw has a name, a drawn portrait, a role, one **trait** (good or bad, FTL-style), 3 wounds (Bulk 5), a level
(1 to 4: +5 aim a level, +1 wound at 3), **skill upgrades**, up to 2 pieces of **gear** (Bulk 3) and a **share**.
XP comes from jobs survived (+1) and lawmen dropped (+1): level 2 at 2 XP, 3 at 5, 4 at 9.

**The gang (Andy, Nov 29: "always start with a gang of 3").** Every run starts with exactly 3 riders. The roster can grow
to 7 by hiring in town and through events, but only as many as a job's size allows ride on it (small 2-3, medium 3-4,
big 4-5); the rest wait at the hideout and rest up. You level them up, replace them when they die, and they can leave
when their payout gets big enough.

**Shares and quitting.** Each rider earns a personal share, 10% of the take of every job they ride on, shown on their
gang card against their **quit number** (a random $900 to $1,800; Greedy riders ×0.7; Loyal riders never quit). When a
share passes the quit number, at the hideout that rider says they want out (an FTL-style card): **let them go** with
their stake (since Nov 30, 35% of every share is paid as wages at the fence and the other 65% is the stake they leave
with; it comes out of the loot and the stash; their gear stays), **pay a bonus** to stay (35% of the share;
their quit number goes up by $1,400), or **talk them round** with a Smooth Talker (70%; fail and they go).

**Skill upgrades (Andy: "levelling out could be in skill upgrades each rider can get").** Each level a rider gains
offers an FTL-style choice of up to three: two from their role's small tree (advanced ones need a base one first) and
one **general skill** anyone else can learn. Picked in the hideout or in town; shown on the gang cards.

| Tree | Base | Advanced |
|---|---|---|
| Demolitions | **Shaped charge** (his blasts are a soft thump: +12 suspicion, not +35) · **Own powder** (two free sticks every job, not one) | **Big bang** (thrown blasts 5×5) · **Rockslide** (dynamite thrown in a getaway drops boulders on the trail behind) |
| Sniper | **Overwatch** (his free shots at lawmen riding in hit for 2 wounds) · **Spotter** (scouts from rooftops: half as often spotted, exact numbers, always finds the catch) | **Takedown** (three quiet shots a job, quieter) · **Pinning fire** (each shot at a posse rider halves his speed for 2 s) |
| Doc | **Field surgeon** (patches in half the time; a downed friend gets up with 3) · **Laudanum** (a patched friend shrugs off the next hit) | **Second wind** (gets a downed friend straight back up twice a scene, from 6 squares) · **Steady hands** (friends within 3 squares +10 aim) |
| Scout | **Hawk eye** (+1 look) · **Ghost** (witnesses notice them half as much) | **Cold trail** (the posse rides in 4 s later) |
| Brains | **Plan B** ("Stick to the plan" twice) · **Cut the wire** (law 5 s later still) | **Inside man** (learns the catch at one target of every job, free) |
| Bulk | **Strong back** (+2 bags) · **Shoulder** (forcing doors half as loud) | **Grit** (the first time he goes down in a scene, he stays up) |
| Smooth Talker | **Charm** (talked-round witnesses look away 18 s) · **Fence's friend** (fence keeps 18%) | **Crowd pleaser** (talking to one calms everyone within 3 squares) |
| Fast Hands | **Soft touch** (silent cracking) · **Light fingers** (grabs in half the time) | **Master cracker** (cracks 40% faster still) |
| Wrangler | **Fast mounts** (every horse faster again) · **Sure-footed** (gullies and fords don't slow the gang) | **Lose them** (once a getaway the gang slips the posse: close riders slow right down for 5 s) |
| General (anyone but the named role) | **Safecracker** (cracks at 1.15/s: faster than base 0.9, slower than Fast Hands 1.25; picks locks slowly and silently; not Fast Hands) · **Marksman** (+10 aim; not Sniper) · **Field medic** (helps a downed friend up with 2; not Doc) · **Pack mule** (+1 bag, +1 gear slot) · **Silver tongue** (talk works 85%, and opens a keyed strongbox; not Talker) · **Horseman** (faster in getaways; not Wrangler) · **Thick skin** (+1 wound) | |

**Gear (Andy: "or gear they can bring?").** Since Nov 30 gear is not bought with money: it comes as cards in the spoils
and from the trading counter (the Cost column is now only a sense of worth; the tier decides what credit trades for it:
bandages basic; rope, lantern, disguise common; dynamite, medical kit, fast horse uncommon; long rifle, lockpicks rare;
the four legendary pieces in "The cards"). Carried by one rider into jobs, used up (dynamite, kits)
or lost if the rider is killed or jailed. Gear lets anyone do a role's job, worse than the specialist, so no role is
mandatory:

| Gear | Cost | Does | Versus the specialist |
|---|---|---|---|
| 🧨 Dynamite (2 sticks) | $140 | blast a safe, door or wall; throw a stick | anyone else takes 3 s to set it (Demo 1.5 s), a 4 s fuse (2.5 s), throws 4 squares (6), sets off the alarm (Demo's blast is muffled) and burns half of a safe's money |
| 🔩 Lockpicks & drill | $160 | pick locks silently (3 s); crack ×1.5 | Fast Hands picks in 1.5 s and cracks quietly; the drill is noisy |
| 🔭 Long rifle | $200 | +10 aim, range 9, slower reload | beats a rifleman on the road, like a Sniper |
| 🧰 Medical kit (3 uses) | $150 | patch, or help a downed friend up with 2 | stops bleeding on a long ride, one use per wounded rider (a Doc needs none) |
| 🩹 Bandages (2 uses) | $60 | patch +1 wound | |
| 🐎 Fast horse | $150 | this rider gallops faster; the horse takes an extra wound | |
| 🥸 Disguise (1 job) | $90 | witnesses notice this rider 40% less | |
| 🪢 Rope | $50 | anyone this rider knocks out is tied and gagged: nobody finds the body | |
| 🏮 Dark lantern | $70 | this rider is spotted half as often when scouting | |

Starting kits: the Quiet Ones (bandages and a lantern, rope), the Hard Cases (two fast horses, a medical kit, 4 sticks of dynamite),
the Charmers (a disguise, two fast horses); a random gang gets bandages (dynamite for a Demolitions man). Gear moves
between riders and the stash in town and at the hideout.

| Role | On the plan | In the heist | In the getaway | In town / events |
|---|---|---|---|---|
| **Scout** | exact numbers in one look, rarely spotted, +1 look | moves 5; sees guard routes | sees 2 columns ahead on the map | "scout ahead" event options |
| **Brains** | +1 look | suspicion builds at half speed; law waves a turn later | | "plan it out" options |
| **Bulk** | | carries 4 bags; kicks doors (loud); knocks guards out cold | 4 bags at full speed; 5 wounds | "intimidate" options |
| **Sniper** | spotted 10%; beats a rifleman on the road | aim 72, range 9; one quiet shot a job before the alarm (wings a man out of the fight without killing him; heard as noise, not the alarm); a free shot at every lawman who rides in | picks riders off from far back; takes a rifleman off the ridge | "cover us" options |
| **Smooth Talker** | spotted less; beats a keyed strongbox | talks a teller or guard into looking away for 10 s; suspicion −10; sweet-talks a clerk into opening a keyed strongbox | | fence cut 27%; recruits 20% cheaper; talks a quitting rider round; "talk" options |
| **Fast Hands** | | cracks safes fastest (1.25 a second against 0.9; a safe needs 6, a strongbox 2); picks locks fast and silently | | "lift it" options |
| **Wrangler** | | after the alarm everyone moves 1 farther | every rider +1 speed; horses don't die | ranch options |
| **Doc** | beats a long ride | patch up: +1 wound, or a downed friend back up with 2; once a scene a friend who goes down within 3 squares is back up at once | | heals the gang at the hideout |
| **Demolitions** | beats a time lock or an iron car cleanly | brings a free stick of his own to every job; sets dynamite in 1.5 s; his blast on a safe, lock or wall is muffled (+35 suspicion, not the alarm) and burns no money; thrown, it hits a 3x3 blast | thrown dynamite | |

Traits: Quick Draw (+15 aim), Tough (+1 wound), Light Feet (+1 move), Cool Head (witnesses notice them less), Lucky
(the first hit each job misses), Loyal; flaws: Greedy (takes $100 of every haul, carries 1 more), Jumpy (witnesses
notice them more), Drinker (−10 aim, cheap to hire), Famous Face (+4 heat whenever they ride on a job).

## Notoriety and the Marshal (Andy, Nov 29)
The Marshal grows from **how** you rob, not just how often. After each job the engine scores the job:

| What you did | Notoriety | Heat |
|---|---|---|
| Loot taken (big scores make headlines) | +2 per $1,000 | +2 per $1,000 |
| Alarm went off (× job size: small 0.5, medium 1, big 1.3) | +2 | +8 |
| No alarm (× job size) | | +3 |
| Loud methods: each stick of dynamite / blown safe, each forced door | +2 / +1 | +2 / +1 |
| Killing a guard | +4 | +5 |
| Killing a lawman (deputy, Pinkerton, trooper, hunter) | +6 | +6 |
| Killing a townsperson (the worst) | +12 | +10 |
| A gang member jailed (they talk) | +3 | +8 |
| **Clean job** (unnoticed, no shots, nobody hurt) | loot only | +3 |
| **Gentleman robber** (alarm, but nobody killed; sparing choices in events) | −2 and +1 goodwill | |
| Laying low at the hideout, per day | | −12 |

- **Who he hires** (announced in the newspaper as new hires): his pool is 3 + notoriety ÷ 8 + heat ÷ 20 men.
  Loud jobs and killing guards bring **Pinkerton agents**; killing lawmen brings **bounty hunters**, and the first
  lawman you kill puts a **named bounty hunter** on your trail who joins every posse until you put him down; killing
  townsfolk or a big notoriety (40+) brings the **cavalry**.
- **Goodwill:** gentleman-robber points mean townsfolk won't inform: every 2 goodwill takes one man off each target
  (to a minimum of the local guards) and makes your scouts harder to spot.
- **Shown to the player:** the **wanted poster** (the reward grows with notoriety: $100 per point), a **newspaper
  front page** after every job whose headline says what the law thinks of you ("GENTLEMEN BANDITS EMPTY BANK, NO ONE
  HURT" vs "BLOODBATH AT THE DEPOT"), with the Marshal's new hires listed underneath.

## The Marshal
- **What he has:** the pool above: deputies, and as your notoriety grows Pinkertons (better shots, see farther),
  bounty hunters (tough, deadly) and cavalry (fast riders in getaways).
- **How he learns:** notoriety and heat, your **habits** (he counts which kinds of
  jobs you pull and guards those harder), **rumours** (a spotted scout wires a man to that target), and his own guess
  of which target is richest.
- **How he sends men:** each round he splits his pool across the three targets by weight
  (1 + value/2000 + habit × 0.6 + rumour × 1.5). Some are posted inside as guards; the rest wait to ride in as waves
  after the alarm and then join the posse in the getaway.
- **"He's getting closer":** his front on the map, his portrait and a line about what he's doing each round ("Marshal
  Hale has wired three counties about the bank job"), and a **notebook** panel showing what he knows about you.
- A later 1-v-1 mode hands exactly this to a human: split the men, read the gang's habits, send the front.

## 1-v-1: the gang against a human Marshal (Andy, Nov 29: "a 1-v-1 squad based game")
The title has **Solo run** (as before; that *is* 1-v-1 against a Marshal bot) and **1-v-1 online**: create a room, send
the code, the other player joins, the host starts. One player rides the gang (the whole single-player game, unchanged
apart from the waits and the pause rule below); the other **is the Marshal**.

**What the Marshal knows.** The territory (all of it), and where the gang has been **seen**: riding into a town with jobs
(he has to know the town to place his men), a robbery, a spotted scout, an ambush, an informer. Between sightings his
map rings the places they could be by now (every place reachable in the rides since). He reads the papers (takes,
alarms, kills, headlines, the wanted poster's faces), their habits, notoriety, heat and the reward. He never sees their
cash, gear, crew sheet, route or which jobs their scouts looked at.

**His turn, each town they ride into.**
- **Money and cards.** He gets $250 + 6 × notoriety + 2 × heat and a hand of 3 cards; he may play 2 a round. His purse
  stays on his device (spending it would otherwise give away a sealed card).
- **Hire men** for good: deputy $150, Pinkerton $300 (notoriety 8+), bounty hunter/tracker $400 (16+), cavalry $300
  (30+), and one **sharpshooter** $450 for getaways. The pool cap is the bot's (3 + notoriety/8 + heat/20). Men killed on
  a job leave his force (the papers count them).
- **Place his men** across the three jobs before the gang scouts: each man **inside** (a posted guard) or **riding in**
  (a wave after the alarm). Whoever he keeps back rides with the posse in the getaway (with half the waves that never
  came). He may seal one **target card** onto a job, found only by scouting like any catch: *An iron safe* (time lock, or
  an iron express car), *Keep the key* (the clerk's strongbox), *A rifle on the road*; and *Deputize townsfolk* (+2
  deputies this round). "Let my deputy decide" fills it in with the bot's spread. Then **Seal my orders**.
- **Public cards**, played at once and shown on both screens: *Wire ahead* (front +0.6), *Reward posters* (their scouts
  are spotted 12 points more often this round), *Plant an informer* (where they are now and which trail they take next),
  *Telegraph the posse* (the next posse rides 3 s sooner).
- **The front.** He picks which trail it pushes hardest along, north, middle or south (+0.8 a ride there, −0.4 on the
  other two), or evenly. It is sealed before each ride and opened after it: the gang only finds out when it catches them.
- A spotted scout still wires one more man to that job, as in Solo.

**Heists and getaways.** The gang's screen runs the simulation (20 ticks a second) as always. The room document is too
slow for real-time sync, so the Marshal plays at a lower rate:
- He watches a **live law's-eye view**, twice a second: his own men and their vision cones, the townsfolk, and only the
  outlaws one of his men can see right now (a guard's cone before the alarm, line of sight after; in a getaway the dust of
  riders within 16 squares). He sees how uneasy his men are (the suspicion meter), safes only where his men can see them,
  and hears shots and blasts. Not their orders, routes or bags.
- He gives **orders**, one token every 6 s of play (3 at most): which door the next wave comes in by and what it goes for
  (the gang, their horses, the money); a guard to **hold**, **move in**, or **go and look** at a spot (before the alarm);
  in a getaway a **roadblock** (wagons across the trail at least 10 squares ahead of their lead rider; it never closes the
  trail) or his **sharpshooter** on the ridge ahead (once a getaway); and how the posse rides (hard, split and flank,
  steady: free). An order reaches the gang's screen within a second and is applied between two ticks and written into the
  scene's order log, like the gang's own orders.
- **Pauses (fairness).** The gang gets **30 s of pause per job** (heist and getaway together; menus and auto-pauses count),
  and every pause gives the Marshal a free order token. While the gang is paused the Marshal's screen says so and his
  orders still go in. The menu's *Pause the match* is different: it stops both screens for real life (save and come back).
- **After each scene** the gang's screen publishes the scene's start and its full order log; the Marshal's screen re-runs it
  (the engine is deterministic) and checks it ends the same, then offers **Watch the job again**: a full replay with
  everything shown, from both sides (nothing in it is secret any more).

**Hidden information (the Jesse James approach, plus one trick).**
- The room document holds only public things. The gang's whole run lives in its own device's storage; the Marshal's
  placements, salts, his front, purse and hand live in his.
- **Seals:** every Marshal secret (each job's placement, each ride's front) is published first as a SHA-256 seal of the
  secret plus a random salt, and opened later; the gang's screen checks every opening, that the men placed are men he has,
  and that a scouted job's placement didn't change. A failed check is shown on the gang's screen.
- **Scouting without telling:** a scout must learn one job's placement without the Marshal learning which job. The two
  screens do a 1-of-3 **oblivious transfer** (Chou and Orlandi's "simplest OT" over the 2048-bit RFC 3526 group, in
  `seal.js`): the Marshal's screen locks all three placements, each under its own key, and the scout's screen can make
  only the key for the one it chose; the Marshal's screen answers automatically and can't tell which. You still can't
  scout all three (two at most), and each job's placement is opened in full when the gang rides in.
- Honest-client caveats: the gang's device runs the simulation, so a hacked gang client could cheat inside a scene, but the
  Marshal's re-run would catch it; the Marshal's purse is on his device and isn't checked. A gang tab in the background
  stops the clock (browsers stop it); that isn't counted against the pause budget.

**Save and continue.** Rooms go on the title's Continue card ("Leave for now" in the menu; rejoin from Continue or a
`?room=CODE` link). The gang's run only continues on the device that started it. "Your turn" alerts: the game waits on
the Marshal while he places his men, otherwise on the gang (`GameSave.whoMoves`).

**Files.** `seal.js` (SHA-256, seals, the oblivious transfer), `vs-core.js` (the protocol, no DOM: the gang's side, the
Marshal's side, the Marshal bot that plays from the public view), `vs.js` (lobby, room, the Marshal's screens, hooks into
`ui.js`), `net.js` and `lobby.js` (the arcade kit). Engine additions: `st.vs`, sealed placements opened into the plan,
the pushed front (`frontAt`), sightings, the Marshal's public cards and hires as actions, scene capsules; scene
additions: `mOrder` (the Marshal's orders), `lawView`, `finalKey`/`resim`.

**Tests.** `node tests/vs-rules.js [matches]` (whole matches, gang bot vs Marshal bot through vs-core.js: plays to the
end; no-peek checks on both sides' data every few steps, including that the live view holds only outlaws the law can
see; every scene re-runs to the same result; a Marshal who changes an opened placement is caught; orders and tokens).
`NODE_PATH=$(npm root -g) node tests/vs-online.js [short|phone]` (two tabs: lobby, a whole match with a bot on each side,
pause on one screen blocks both, leave for now and rejoin from Continue, re-runs all matched, the room document never
held a secret; screenshots tests/shots/vs-*.jpg). Against the Marshal bot the gang bot (smart) won 7 of 10.

## The collection (Andy, Nov 29: "get me the collectibles for outlaws and marshals")
FTL's ships for both sides. Named gangs and named lawmen, unlocked by achievements in runs, kept in localStorage beside the
save (`ot:collection`), shown on the title's **📜 The collection** sheet (locked ones as a dark silhouette with the unlock
hint; unlocked ones with portraits, bio, perks and quirk) and on the **pick your gang / pick your Marshal** cards at the start
of a run (the open one is preselected; a locked card says how to unlock it). A new unlock slides a banner down from the top.
In 1-v-1 each side picks from what it has unlocked on its own device, and the pick is shown to the other side when the match
starts. Data in `content.js` (`OUTLAWS`, `LAWMEN`), checks in `collection.js`, quirks hooked by id in `engine.js`,
`scene.js` and `bots.js`. Portraits are drawn in code (new: derby, sombrero, plumed hat, Ranger's brim, long hair, handlebar
moustache, a scar, spectacles, Black Bart's flour sack).

**Gangs** (each a starting gang of 3; the first rider is the leader; `OT.newRun({ char })`, riders keep `o.char`, all three are `o.founder`):

| Gang | Riders | Quirk | Unlock |
|---|---|---|---|
| The Nobodies (open) | the classic starts: Quiet Ones, Hard Cases, Charmers, random | none | from the start |
| The James-Younger Gang | Jesse (Brains, Quick Draw, Plan B), Frank (Sniper, Cool Head, long rifle), Cole Younger (Bulk, Tough, fast horse) | Missouri kin: the front gains half as much in the first five columns, and lying low there costs no ground; +2 notoriety a job | reach the border with all three founders still riding |
| Belle Starr's Gang | Belle (Smooth Talker, Famous Face, fast horse), Sam Starr (Wrangler, Loyal), Blue Duck (Scout, Jumpy, dark lantern) | Horse thieves: a stolen fast horse in the stash at each town (if none is waiting), heat +8 | a Smooth Talker sweet-talks a clerk into opening a keyed strongbox |
| The Wild Bunch | Butch Cassidy (Brains, Lucky, Plan B, Silver tongue, medical kit), the Sundance Kid (Sniper, Quick Draw, Overwatch), Elzy Lay (Demolitions, Shaped charge) | Hole-in-the-Wall: lying low cools 25 heat a day (not 12) and lets the front gain only 0.1 | rob a city bank without the alarm |
| The Dalton Brothers | Bob (Scout, Quick Draw), Grat (Bulk, Tough, dynamite), Emmett (Wrangler, Lucky) | Ex-lawmen: every look is as sharp as a Scout's; each lawman they kill brings +4 heat | shake off a posse ambush without losing anyone |
| Sam Bass's Gang | Sam Bass (Wrangler, Lucky), Joel Collins (Bulk, Tough, dynamite), Jim Murphy (Smooth Talker, Jumpy, disguise) | Big Spring gold: trains pay 30% more; generous Sam: shares are 15%, not 10% | rob an express train |
| Black Bart | Charles Boles "Black Bart" (Smooth Talker, Cool Head, rope) and two drifters (a Scout and a Bulk) | The Po8: a poem at every job (+4 notoriety, +4 heat), the posse rides in 2 s later, stagecoaches pay 20% more; Bart never fires a shot | rob a stagecoach without firing a shot |
| The Reno Brothers | Frank Reno (Demolitions, Tough, Shaped charge, 4 sticks), John (Brains, Cool Head, medical kit), Simeon (Fast Hands, Light Feet, lockpicks) | Train men: trains pay 35% more, and towns can offer the express as their big job | beat a time lock with a Demolitions man's dynamite |
| Joaquín Murrieta's Riders | Joaquín (Wrangler, Quick Draw), Three-Fingered Jack García (Bulk, Tough, dynamite), Reyes Feliz (Scout, Light Feet) | Robin Hood: start with 1 goodwill, +1 for every job with no alarm and no killing | win a run |

**Lawmen** (the Marshal's side, solo Marshal and 1-v-1; perks live on the Marshal's device or go into the gang's run as `st.vs.mods`):

| Lawman | Perks | Quirk | Unlock (as the Marshal) |
|---|---|---|---|
| Marshal Eli Hale (open) | 3 deputies, $500 | none | from the start |
| Allan Pinkerton | Pinkertons $220 from notoriety 0; an informer $100 | never cavalry | win a match |
| Bass Reeves | tracker: a free informer after every robbery; disguises: posters $50, their scouts spotted +6 points all match | pool 1 smaller | catch the gang with your front (an ambush) |
| Wyatt Earp | every lawman +5 aim; starts with 2 deputies and a bounty hunter | $350 to start | three outlaws dead or jailed in one match |
| Bill Tilghman | sealed cards half price; $150 for every outlaw jailed | no sharpshooter | stop a run without losing a man |
| Heck Thomas | two extra deputies ride with every posse; his front +0.1 a ride | $50 less a round | finish a gang by day 16 |
| Judge Parker's Deputies | deputies $100; pool 2 bigger | the front starts half a day farther back | a sealed card catches them (they rob it and can't beat it) |
| Capt. Leander McNelly | cavalry $250 from notoriety 12; posses ride out 2 s sooner | front +0.3 a ride in the last four columns, −0.2 in the first four | beat a gang whose notoriety passed 60 |

## Solo Marshal: you hunt a bot gang ("are we capable of playing marshals against bot outlaws?")
The title's **⭐ Play the Marshal**. It is the 1-v-1 Marshal's screens (map and notebook, hiring, cards, sealed placements,
the front, live heist and getaway orders, replays) against a bot gang running on the same device through exactly the
protocol a gang player's device uses (`vs-core.js`: `GangSide`, seals, the oblivious transfer): the bot's run lives in its
own store and learns his placements only by scouting, and the Marshal's screens read only the room document, so he sees
only what the law sees. The room document is in memory (`LocalRoom` in `vs.js`) and in the save.
- **Your day.** Each time the gang is ready to ride on, it waits until you press **⏭ End my day** (hire, play cards, pick the
  trail first). When it rides into a town you place your men and seal your orders, as in 1-v-1.
- **Heists and getaways** play at real speed (the bot gang runs 20 ticks a second); **Space** or ⏸ pauses (solo only), and
  your orders still go in while paused (one token every 6 s of play, as in 1-v-1). Your men wear number badges; 1–9 picks them.
- **Hidden personalities** (`content.js` `PERSONAS`, read by `bots.js`): **careful** (smart play, lies low early, won't walk
  into a job its scouts saw was guarded by 5+), **greedy** (biggest score, hires more), **wild** (loud heists), **ghostly**
  (zig-zags between trails, scouts deep). Picked from the seed, kept in the gang's store, published only in `pub.reveal`
  when the run ends: the **Who you hunted** sheet (their way of riding, the gang, every rider and what became of them).
- The bot gang is one of the nine gangs at random (its name is on the poster from the start).
- **Save and continue**: the game's one save slot (`arcade:save:ot`, payload `{ solom: doc }`) plus the two sides' stores.
- Marshal unlocks are checked from the room document on his device, in solo and in 1-v-1.

## The heist controls (Andy, Nov 29: "make it easier to control my people")
- **Number badges** over each outlaw (1–5) match the crew cards and the keys; the Marshal's live view numbers his men.
- **Keys:** 1–5 pick; the same number twice follows that rider with the camera (F stops); Shift+1–5 adds; \` or Ctrl+A the
  whole crew; Tab / Shift+Tab cycle; **Shift+6–9 saves a group, 6–9 recalls it** (Ctrl+number would switch browser tabs,
  and 1–5 are taken by the riders, so groups live on 6–9); C crack, Q pick/force, T talk, K knock out, X blast, Z throw,
  E shoot, V patch/help up, P plan, R ride out, G halt, B drop, H hold fire, Shift+S stop, Esc cancel, ? the cheat sheet.
- **Shift+right-click queues** an order behind the current one (move then act), drawn as a numbered dotted line
  (`u.q` in the scene, run when the current order ends; logged once, so replays and re-runs match).
- **Crew cards**: bigger, with the number, and each rider's most useful orders as mini buttons (the safecracker's Crack, the
  Doc's Help up, the talker's Talk, Ride out) that work without picking the rider first. Tap selects, double-tap follows,
  long-press opens that rider's orders (touch).
- **Quick buttons**: All, All: ride out (heist) / ride on (getaway), All: hold fire / fire at will, ⌨ Keys.
- A one-time hint on the first heist: "Press 1–5 to pick a rider (twice to follow them), Space to pause, ? for all the keys".

## Bigger banks and riding out of town (Andy, Nov 29)
- **The banks** ("pretty much 1 room and nowhere to hide") are buildings now. Small-town bank (22×14): the lobby with pillars,
  three teller cages behind the counter, the manager's office (the strongbox; the manager keeps the key), a back hall, a
  storeroom with crates, the vault behind a barred door, a back yard with the horses, an alley down the side with doors
  from the storeroom and the lobby. City bank (28×17): the same and bigger, a two-safe vault, a stairwell, four teller
  cages, three guards (one on the front door). New tiles: **d** a closed door (walk through, can't see through), **h** a
  hiding nook or closet (an outlaw in it is seen only from right up close: 1.6 squares), **P** a pillar (full cover, blocks
  sight), **z** stairs. Guards walk routes room to room through the doors. The bots play them (sims: 0 errors, no stuck runs).
- **Riding out of town** ("I like the ford crossing chase. Something like that"): every getaway from a town (not the river
  landing's own ford) starts with a set piece: **Main Street** between the storefronts (the livery, the saloon, the church),
  a freight wagon across half the street, the **rail crossing** where a freight train comes through 4 to 7 s in and closes
  the street for 7 s (get across first and it holds the posse back), then the one **bridge over the arroyo**. The Marshal's
  roadblock can go on the bridge (it never closes the road), and his sharpshooter on the ridge ahead. A set piece, not a
  new system: the fuller chase rework waits for Unity.

## Paying the gang (Andy, Nov 29: "we should lose people if they don't get paid in X amount of jobs")
Each rider counts jobs and towns in a row without pay (`o.unpaid`): a job whose share for them is under $60 (a take under
$600), a job they sat out on the bench, or a town whose jobs the gang rode past. A paid job clears it. At their patience
(3; Loyal 5, Greedy 2) they want out, with the same FTL-style card as quitting rich: **let them go** (their gear stays in
the stash), **pay a stipend** to stay ($150, +$50 a level), or **talk them round** (Smooth Talker, 70%: the count drops back).
At the hideout a **$60 retainer** takes one off a rider's count (once a stay). Gang cards show "unpaid: 2 of 3". The bot pays
retainers and stipends when it can. The Marshal's side doesn't have it yet (his men are paid once when hired); unpaid
deputies drifting off his pool would fit there next.

## The cards: tricks, gear and a poker hand (Andy, Nov 30)
Andy: "a Slay the Spire feel where you gain cards/gear with every success along with the experience", then "make it like a
poker hand: collect more powerful hands and turn them in for better gear, or use them immediately", and "in the general
store you're not buying gear anymore, you're trading in the cards... money is for paying your people or buying new outlaws".

**What Slay the Spire is (for the parts we borrow).** It's a game where your character's abilities are a deck of cards.
You start with a small, plain deck. Each fight you draw a few cards and spend a little energy each turn to play them.
After every win you're offered three new cards and pick one (or none), so the deck grows into your own strategy. Shops
let you remove weak cards (a smaller deck draws its best cards more often) and upgrade cards (+). Rare passive trinkets
("relics") bend the rules for the whole run. Outlaw Trail keeps all of that, in real time, and adds poker on top.

**Every card is two things.** A trick or a piece of gear, *and* a playing card: a rank (2 to ace) and a suit by what it
does (♠ spades guns, ♣ clubs muscle, ♥ hearts grit and healing, ♦ diamonds money and talk). Jokers are wild.

- **The deck** holds your tricks. A run starts with 8 (the classic starts by style; a named gang swaps one for its
  **signature card**). In a heist you hold 4 cards (a getaway 3), drawn only from cards that work in that kind of scene.
  You draw 1 more every 15 s, 2 when the alarm rings (quiet-only cards in hand are thrown out then), 1 when an outlaw goes
  down; at most 5. Playing a card costs **nerve** (0 to 3): you start a scene with 2, hold at most 3, get 1 back every
  12 s and 1 when the alarm rings. Played cards go to the discard pile, which is shuffled back in when the draw pile runs
  out. Nothing carries over between scenes but the deck itself.
- **Play it or hold it.** Any card in your hand can be **held** instead (free): it moves to your **poker hand**, up to 5
  cards kept from job to job, and leaves the deck. That's the decision on every card: the Smoke Bomb you need now, or the
  9♣ that makes three nines.
- **Cash the poker hand in** (only the cards that make the hand are spent; the others stay):

| Hand | At the trading counter (credits) | Cashed in during a heist or getaway |
|---|---|---|
| High card (one card) | basic | (not allowed) |
| Pair | common | +2 nerve and a card |
| Two pair | uncommon | every outlaw on their feet heals 1 |
| Three of a kind | uncommon + common | the law still coming arrives 12 s later |
| Straight | rare | everyone moves 50% faster for 15 s |
| Flush | rare + common | by suit: ♠ guns blazing (3× fire rate, +20 aim, 20 s); ♣ a brawl (every lawman within 4 squares of an outlaw knocked out, or pulled off his horse); ♥ true grit (everyone heals fully, the downed get up); ♦ bought off (suspicion to 0, or the next two waves / three posse riders turn back) |
| Full house | rare + rare | the whole crew heals fully, the downed get up, +2 nerve |
| Four of a kind | legendary | the alarm resets (the law calms down; no more waves until it rings again). Before the alarm: suspicion 0 and 20 s of siesta. In a getaway: the posse loses you 8 s and the rest come 15 s later. The papers still count the alarm. |
| Straight flush | legendary + charm | four of a kind + the flush + the straight |
| Royal flush / five of a kind | legendary + charm + rare | the same |

- **The spoils.** After every job that took money (and a shaken-off ambush, and two events) you pick 1 of 3 cards (4 with
  the Rabbit's Foot): a trick goes in the deck, gear onto a rider (or the stash), and anything (a joker too) can go in the
  poker hand instead. About a third are gear cards. Rarity: common, uncommon (blue), rare (gold, shimmering); rare odds
  4% + 6% on a big job (3% medium) + 6% for a clean one (2% gentle) + 0.4% a job done; uncommon 28% + 8% big + 6% clean.
  Jokers 1.2% a card (+1.2% big, +1.2% clean). A charm turns up 4% + 6% big + 5% clean. Skipping is allowed (a thin deck
  is strong).
- **The trading counter** (town) replaces buying. A credit buys one thing of its tier or lower; spend it a tier or more
  lower and you keep a credit of what you bought's tier (two pair = one uncommon or two commons). Credits keep from town
  to town. The stock is rolled per town, one of each, sold out when traded for: 1 basic (bandages), 3 common (rope,
  lantern, disguise), 3 uncommon (dynamite, medical kit, fast horse), 2 rare (long rifle, lockpicks), 2 legendary, 2
  charms; and always the services: the doctor (basic: heal one rider fully), burn a card (common), mark a card (uncommon:
  upgrade it), bribe the sheriff (common: heat −15). Held gear cards can be worn from the poker hand; held tricks can go
  back in the deck.
- **Legendary gear** (four of a kind or better): the Engraved Peacemaker (+15 aim, reloads 30% faster), a Steel
  breastplate (+2 wounds), a Thoroughbred (gallops much faster, two more horse wounds), Nitroglycerin (2 charges that blast
  like a Demolitions man's for anyone: muffled, no money burnt; it beats a time lock).
- **The hideout:** burn one card a stay; each day lying low earns one **practice** (upgrade a card +). Upgrades raise the
  numbers and sometimes lower the cost.
- **Money is for people now.** Gear, charms, upgrades, removals and the bribe come from cards. Money pays: **wages** (35%
  of each rider's 10% share is paid in cash when you fence the loot; the other 65% is their **stake**, which is what a
  quitting rider takes), stipends and retainers for unpaid riders, keeping a rider who wants out, and hiring (now $380, +$250 a
  level, ±$100/−$60 for the trait). And the $12,000 at the border.

**The cards** (cost in nerve; upgraded numbers after the slash; H heist, G getaway):

| Card | Suit | Rarity | Cost | Where | Effect |
|---|---|---|---|---|---|
| Smoke Bomb | ♣ | common | 1 | H/G, a spot | a cloud 5 (6) squares across for 8 (12) s: nobody sees into or through it; shots into or out of it −30 |
| Distraction | ♦ | common | 0 | H before the alarm, a spot | calm guards within 6 (8) walk over to look for 6 (9) s; townsfolk turn to look |
| Bandage | ♥ | common | 1 | H/G, an outlaw | +1 (2) wounds |
| Quick Draw | ♠ | common | 1 | H/G, an outlaw | 3× fire rate and +20 (30) aim for 6 (9) s |
| Covering Fire | ♠ | common | 1 | H/G, a spot | lawmen within 6 (7) are pinned 5 (8) s: they stay put and shoot −25 |
| Hold the Door | ♣ | common | 1 | H | the next wave 8 (12) s later (before the alarm: the first) |
| Grease the Hinges | ♣ | common | 1 (0) | H, a locked door | it opens silently (not iron) |
| Steady, Boys | ♠ | common | 1 | H/G | everyone +15 (20) aim for 8 (12) s |
| Lasso | ♣ | common | 1 (0) | G, a posse rider within 7 (9) | pulled off his horse |
| Fast Count | ♦ | uncommon | 1 | H | cracking +60% (80%) for 10 (15) s |
| Second Wind | ♥ | uncommon | 2 (1) | H/G | every downed outlaw gets up with 1 (2) |
| Bribe the Guard | ♦ | uncommon | 2 (1) | H before the alarm, a lawman | looks away 20 (30) s (Pinkertons and hunters half); suspicion −10 |
| Fake Badge | ♦ | uncommon | 1 | H, an outlaw | nothing they do looks wrong for 15 (25) s |
| Diversion Fire | ♦ | uncommon | 2 | H before the alarm, a spot | townsfolk within 9 (11) run out; calm guards look 10 (14) s; suspicion +10 (0) |
| Cut the Telegraph | ♦ | uncommon | 1 | H | waves 6 (9) s later, the getaway's posse 3 (5) s later |
| Stampede | ♣ | uncommon | 2 | G | close riders slowed to a crawl 4 (6) s; the rest 3 (5) s later |
| Hands Up! | ♣ | uncommon | 2 | H, a lawman within 5 of an outlaw who sees him | gives up 70% (90%); quiet before the alarm (+15 suspicion) |
| Siesta | ♥ | uncommon | 2 | H before the alarm | no suspicion builds for 10 (15) s |
| Fresh Horses | ♥ | uncommon | 1 | G | +1.2 (1.5) speed for 8 (12) s; wounded horses as good as new |
| Ace in the Hole | ♦ (always an ace) | rare | 0 | H/G | draw 2 (3), +1 nerve |
| Dynamite Bundle | ♠ | rare | 2 (1) | H/G, within 7 (9) of an outlaw | a 5×5 blast, 2 wounds; loud |
| Inside Job | ♦ | rare | 3 (2) | H, a safe or strongbox | opens at once, quietly, even a time lock or keyed box |
| The Back Trail | ♥ | rare | 2 | G | riders still coming 8 (10) s later; close ones lose 3 (5) s |
| Jesse's Plan (James-Younger) | ♦ | signature | 1 | H | everyone moves and cracks 50% faster for 8 (12) s |
| The Bandit Queen's Smile (Belle Starr) | ♦ | signature | 1 | H before the alarm, a spot | everyone calm within 5 (6) looks at Belle 15 (20) s; suspicion −10 |
| Hole-in-the-Wall (Wild Bunch) | ♥ | signature | 2 | G | riders within 16 crawl 5 (7) s; the rest 6 (8) s later |
| Still Wearing the Badge (Daltons) | ♦ | signature | 2 | H | nothing any outlaw does looks wrong for 10 (15) s |
| Horse Race (Sam Bass) | ♥ | signature | 1 | G | +2 speed for 5 (8) s |
| The Po8's Verse (Black Bart) | ♦ | signature | 1 | H/G | before the alarm suspicion −25 (35); after, the law still coming 6 (9) s later |
| Seymour Special (Renos) | ♣ | signature | 1 (0) | H, a safe, strongbox, door or wall | a muffled charge without a stick: opens it, no money burnt, +20 suspicion |
| El Corrido (Murrieta) | ♦ | signature | 1 | H | every townsperson looks away 15 (25) s and won't run for help; suspicion −10 |

**Charms** (passive, whole run): Lucky Horseshoe (once a scene the first hit on an outlaw misses), Whiskey Flask (riders
heal 1 more after a job), Rabbit's Foot (4 cards in the spoils), Gold Tooth (the fence keeps 5% less), all common;
Pocket Watch (nerve every 8 s), Preacher's Bible (+1 nerve to start and hold), Silver Spurs (+0.4 gallop),
Rattlesnake Rattle (suspicion builds 15% slower), uncommon; Dead Man's Hand (aces-and-eights two pair counts as a full
house, a pair of aces or eights as two pair; draw 1 more each scene), Marked Deck (flushes and straights need only 4
cards), Stolen Tin Star (waves 3 s later, posses 2 s later), rare.

**Controls.** The hand sits at the bottom right of the heist and getaway screens (above the crew cards on a phone), with
the nerve dots, the poker strip (the held cards and the hand they make) and, when you have a pair or better, the 💰
cash-in button. **F1–F5** play the card in that place (the tab on its corner); a card that needs a target waits for a
click (Esc cancels); **Shift+F1–F5** (or the 🃏 tab) holds it; **Shift+C** cashes the poker hand in; **Shift+D** the deck
viewer (deck, poker hand, charms, the payout table). F-keys were the clean free row: 1–5 are the riders, 6–9 the groups,
and most letters are orders. Touch: tap a card, then tap the target; or drag a card onto the map (or onto the poker strip
to hold it). Cards can be played while paused, like any order. The deck viewer is also on the run's top bar (🂠).

**1-v-1 and solo Marshal.** The gang's deck works the same on the gang's device; card plays are orders in the scene's
log, so the Marshal's device re-runs them exactly. The Marshal never sees the hand, nerve, deck or poker hand: his live
view shows a played card's effect (a smoke cloud, his men pinned or looking away) and the ticker names cards that show
("The gang plays a trick: Smoke Bomb"); quiet ones (a bribe, a badge, a coin) only by what his men do. After a scene the
capsule he re-runs it from is opened like the rest of the scene (so he learns that scene's draw pile then, as he learns
their gear). The bot gang in solo Marshal plays cards and poker like the sim bot. **Next:** a small reward deck for the
Marshal (a card after every outlaw he jails or kills: a wanted poster that marks one rider, a posse horse relay, a
judge's warrant), not built yet; his device already deals him a hand of 3 sealed and public cards a round.

**Files.** `deck.js` (cards, the poker evaluator, draws and nerve, every effect, scene cash-ins, the spoils, the counter,
the hideout's burn and practise); data in `content.js` (`CARDS`, `CHARMS`, `DECKS`, `SUITS`, `CARD_SUIT`, `PAY_TOWN`,
`PAY_SCENE`, `SERVICES`, `GEAR_TIER`, `NERVE`); hooks in `scene.js` (smoke, timers, alarm, down, the card orders),
`engine.js` (spoils, wages, the counter, migration v2→v3); the bot in `bots.js` (`botCards`, `botSpoils`, `botTrade`);
card art in `render.js` (`OTArt.card`: an original SVG playing card with the trick drawn in the middle); the screens in
`ui.js`. Tests: `node tests/deck-rules.js`, `NODE_PATH=$(npm root -g) node tests/deck-smoke.js` (shots `deck-*`),
`node tests/sim.js 40 cards` (each card's effect on winning).

## FTL randomness
Event cards at map nodes and hideouts, each with 2 to 4 choices. Some choices need a role or an item (a Smooth Talker
option, a Sniper option, "use a stick of dynamite"); role options have better odds. Outcomes are rolled from the run's
seed, so a run replays exactly from its seed and its list of choices.

## How it explains itself (Dec 2, 2026; pipeline brief 06)
The audit ranked Outlaw Trail first for a walkthrough: the most systems on the shelf, real time, and the Steam candidate.
The pieces, all presentation (no rule or bot changed):
1. **The guided first run** (10 coach cards on the real screens, in the order of the loop). It starts by itself on a
   first solo run and follows the player from screen to screen (`ot:tour` in localStorage keeps the step, then "done"):
   the map (the goal, heat and the Marshal's front, then **ride**: "Try it now", which moves on when you ride), the plan
   (scout two of three; pick a job and a crew), the first heist (real time with pause: the card pauses the action; the
   alarm and suspicion; trick cards, play or hold for the poker hand), the getaway, and paying the gang (hideout or
   town). Back, Next, Skip tour, Done; replay from ☰ or How to play. The card lights its target and never covers it (it
   docks at the bottom or the top, and the page gets room to scroll anything above it).
2. **The 💡 advice line** under the top bar (above the crew cards in a heist): the most useful next move with the
   numbers, from the gang's view only ("Ride to Richmond 🚉: three jobs there. You need $11,700 more and have about 12
   rides left", "Scout the payroll office first: send Silas (5% to be spotted)", "Pay Sam a $60 retainer: unpaid 2 of 3",
   "The alarm is up and you carry $1,200: ride out from the horses (R) before the next law in 3 s", "Lie low a day: heat
   50 → 38"). Tap it to light the button or fly the camera there; ✕ or ☰ turns it off.
3. **Cards and intents.** Hover (mouse) or long-press (touch) any place on the map, any lawman, townsperson or outlaw,
   a safe, a door or the horses for its card. Lawmen and townsfolk show what they will do next, read from the bots' own
   state ("Next: walks his round", "has an eye on Silas (60%): at 100% he walks over", "takes cover and shoots at
   Ada"); paused, a dashed arrow shows where every lawman is heading. A long press looks without acting; a tap on empty
   space closes the card. The map says the Marshal's next move ("Next Marshal turn: each ride moves his front +0.57").
4. **Checklists.** Greyed-out buttons still answer a tap with what is missing: Ride in ("✗ 1 of 2–3 riders picked",
   "⚠ nobody in this crew beats the time-lock safe"), a scout's look ("✗ you scouted 2 of 2 jobs"), hiring ("✗ $230 of
   $380"), a retainer ("✗ already paid this stay"). They agree with the engine (`tests/explain.js`, 60 bot runs).
5. **Money where it moves.** A grabbed bag rises as "+$445" from the safe and pops up "+$445: Silas grabs a bag (1 bag,
   $445 carried)"; dropped bags, bags the law takes back, the fence ("+$1,995 fenced at Richmond (the fence kept $855,
   30%)"), wages, hires, retainers, a spotted scout's heat and a day lying low all say their numbers, and the stash counter
   ticks to the new number. Reaching a town shows "Since your last town": the front's move, new hires, heat, notoriety.
6. **Choices side by side.** The three jobs carry trade-off tags (most money, fewest lawmen once scouted, too few riders,
   whether anyone beats the catch, not scouted).
- Not built: a scripted first job (a fixed small store) would change how runs are made; the tour teaches on the real
  first job instead.
- Files: `help.js` (pure functions over `OTHelp.view(st)`, the gang's view: advice, status lines, checklists, intents,
  cards, flows, the tour's steps), the drawing in `ui.js` ("the game explains itself" block), intent arrows and money
  floats in `render.js`. Tests: `node tests/explain.js` and `NODE_PATH=$(npm root -g) node tests/ux.js` (desktop and
  phone, shots `tests/shots/ux-*`). The older browser tests mark the tour as seen (`ot:tour`), since it pauses the first
  heist.

## Later
- **A richer chase level (Andy, Nov 29: "we need something when we ride away on horses... a richer chase level, but
  maybe we wait for Unity for this").** For the Unity build, not the web prototype: getaways with real terrain (canyons,
  river crossings, a train to jump on), the posse visibly closing in, and more to do from the saddle.
- **A collection of outlaws:** built (Nov 29); see "The collection" below.
- **1-v-1:** built (Nov 29); see "1-v-1: the gang against a human Marshal" below.
- **The big lobby mode:** 3 to 4 human outlaws against a bigger human posse: the posse wins by reaching its "retire"
  score or wiping the gang; the outlaws scout to learn where the law sends its men.
- **Unity:** heists read well top-down (Desperados camera); getaways might want a low chase camera. Decide after this
  prototype. The rules engine here is pure and deterministic (a fixed 20-ticks-a-second simulation with a seeded
  random generator, orders logged by tick), so its rules port straight across and a level replays exactly.
- **Phone:** the action scenes are built for a mouse or a tablet; on a phone they work but are cramped. The menus
  (map, plan, hideout, town) work at phone size.

## The prototype (/home/claude/outlaw-trail)
Open `index.html` from the static server (http://localhost:8800/outlaw-trail/). One full run, about 20 to 40 minutes.
- `content.js`: roles, traits, lawmen, the eight heist maps, loot, job sizes and jobs, getaway terrain, map nodes, 15
  trail events and 5 hideout events, services, gear, skill upgrades, catches, names, the newspaper headlines. All data.
- `engine.js`: the run (map, the Marshal's front, plan and scouting, notoriety, heat, hires, hideout, town, events,
  win and loss). Pure and deterministic.
- `scene.js`: the real-time heist and getaway (20 ticks a second, seeded): movement and pathfinding, vision cones,
  suspicion, noise, the alarm, actions with timers, shooting with cover, wounds and death, dynamite, horses, bags.
- `bots.js`: the Marshal (spreading men, reacting to scouts), guard/townsfolk/lawman/posse minds, and a gang
  autoplayer in three styles (smart, clean, loud) for the sims.
- `render.js`: everything drawn (portraits in SVG, the canvas scene, the territory map). Replaceable by a 3D view or
  Unity. `ui.js`: screens, input, camera, pause. `sound.js`: synthesised sound. `save.js`: the kit's save/continue.
- `deck.js`: the cards (the deck, nerve and draws, every card's effect, the poker hand and its payouts, the spoils, the
  trading counter). Pure and deterministic like the engine.
- Tests: `node tests/sim.js 200 all` (balance by play style, with roles and gear in winning crews, job sizes, catches,
  quits and where the money goes), `node tests/sim.js 60 roles` (role effect, paired seeds), `node tests/replay.js`
  (determinism), `node tests/rules.js` (gangs of 3, the scouting cap, catches, job sizes, gear use and loss, upgrade
  choices, quitting, save and v1-save migration), and with the server running `NODE_PATH=$(npm root -g) node
  tests/smoke.js` (a run through every phase, desktop and phone, with a scripted heist), `tests/save-test.js`,
  `tests/shots.js` (screenshots in tests/shots/).
  New: `node tests/sim.js 100 chars` (each named gang vs the Marshal bot), `node tests/sim-vs.js 40 all` (solo Marshal:
  the Marshal bot standing in for the human, by personality, lawman and gang), and with the server running
  `NODE_PATH=$(npm root -g) node tests/collect-smoke.js` (collection, picks, unlock toasts, continue with a named gang, the heist
  keys, solo Marshal from the title to Who you hunted, save and continue; shots col-*, keys-*, sm-*) and `tests/look-maps.js`
  (the new banks, hiding, doors, Main Street and the train; shots map-*).

## Prototype numbers *(tuned)*
Goal $12,000; 13 map columns (about 11 jumps); the front starts 1.6 columns back and moves 0.55 + heat/250 a jump,
0.6 a job and 0.35 a day lying low. Fence 30% (Smooth Talker 27%, Fence's friend 18%; 25% and 15% before the cards). Waves: first 12 s after the
alarm, then every 10 s. Cracking (work a second; a safe needs 6, a strongbox 2): base 0.9, Demolitions 1.0,
Safecracker 1.15, Fast Hands 1.25 (+0.3 a level), ×1.5 with a drill, ×1.4 Master cracker. Loot: store $700-1,100, card
game $1,000-1,500, stagecoach $1,400-2,100, payroll $2,400-3,600, small-town bank $3,000-4,600, riverboat $4,400-6,600,
express $4,800-7,200, city bank $6,000-9,000 (+6% a job done). Shares 10% of each take; quit numbers $900-1,800.
Getaways: 60 / 80 / 88 squares long by size; posse ×0.5 / ×0.85 / ×1.0.
Since the cards (Nov 30): wages 35% of each rider's 10% share at the fence; hires $380 + $250 a level (good trait +$100,
bad −$60, a Smooth Talker −20%); nerve start 2, hold 3, +1 every 12 s; hand 4 in a heist, 3 in a getaway, 5 at most;
a draw every 15 s.

Sim results after the gang-of-3, job sizes, gear, upgrades, catches and shares (Nov 29; 200 runs per style, 0
errors; the bot is a decent but not clever player). The bot buys gear, takes upgrades, scouts at most two targets,
picks a crew inside the job's size that deals with any catch it found, hires toward 4-5 riders, pays or talks round
riders who want out when it's cheap, and rates each kind of job by what it has learned it really gets out of it:

| Bot style | Win | Broke at the border | Wiped out | Jobs (small / medium / big) | Kills per job | Notoriety | Outlaws lost per run | Quits per run |
|---|---|---|---|---|---|---|---|---|
| Smart (sneaks, fights when it must) | 62% | 37% | 2% | 8.4 (11% / 44% / 45%) | 0.79 | 122 | 3.4 | 0.46 |
| Clean (never shoots first) | 34% | 66% | 0% | 8.4 (7% / 46% / 46%) | 0.22 | 65 | 0.6 | 0.38 |
| Loud (blasts, kicks doors, shoots; deals with witnesses first) | 13% | 84% | 4% | 8.3 (40% / 57% / 3%) | 1.03 | 134 | 3.3 | 0.17 |

Before these changes: smart 45%, clean 36%, loud 3% (73% wiped out). Loud is now a real, riskier option (between 13%
and 18% across the last few builds, just under the 15-25% aimed for): it is mostly short of money at the border rather
than wiped out. What softened it: "hands up!" surrenders, half the unspent waves join the posse, a head start for a
quick getaway, dynamite and forced doors cost a little less notoriety, and Demolitions blasts are muffled.

Where the money goes (smart, per run): $27,700 taken, $19,700 after the fence; hires $1,400, gear $1,600, services
$1,650, riders who quit or were paid to stay $2,400.

Starting gangs (smart / clean / loud): the Quiet Ones 76% / 44% / 12%, the Charmers 78% / 50% / 22%, the Hard Cases
44% / 14% / 4%, a random gang 50% / 28% / 14% (the Hard Cases were 2% before).

Who's in winning crews (smart): share of the 1,073 job crews in winning runs that had each role: Fast Hands 62%,
Brains 52%, Scout 44%, Doc 44%, Smooth Talker 43%, Bulk 34%, Sniper 31%, Demolitions 28%, Wrangler 27%. No role is in
more than 73% of winning crews in any style (Fast Hands, clean). Gear carried: dynamite 82%, a fast horse 84%, bandages
86%, a medical kit 53%, a long rifle 52%, lockpicks 26%, rope 27%, lantern 26%, disguise 4%.

Catches (smart): 1 job in 2 had one; the bot knew about it beforehand 76-85% of the time and beat it 90-100%.

Role effect (60 paired runs: the role plus 2 random others vs 3 random others, same seeds; smart bot; ±9 points of
noise). Before → now:

| Role | Win with / without, before (gangs of 4) | Win with / without, now (gangs of 3) | Outlaws lost with / without, now |
|---|---|---|---|
| Fast Hands | 63% / 26% | 63% / 58% | 3.3 / 3.4 |
| Smooth Talker | 45% / 33% | 60% / 43% | 3.9 / 3.4 |
| Wrangler | 41% / 31% | 60% / 48% | 2.6 / 4.6 |
| Brains | 43% / 36% | 62% / 55% | 3.5 / 3.8 |
| Bulk | 44% / 41% | 63% / 58% | 3.8 / 3.6 |
| Scout | 34% / 38% | 60% / 50% | 4.0 / 3.9 |
| Sniper | 30% / 44% | 48% / 57% | 4.3 / 3.4 |
| Doc | 23% / 43% | 48% / 47% | 3.5 / 3.1 |
| Demolitions | 29% / 59% | 30% / 53% | 4.6 / 3.0 |

Fast Hands is no longer near-mandatory, the Doc pulls his weight, and the Sniper is close. Demolitions is still the
weakest pick in smart play (his edge is time-locks, iron cars and loud jobs).

Open balance questions: Demolitions and the Sniper are still below par in a gang of 3 (gear lets anyone stand in for
them, as asked, so their edge is speed and cleanliness, not access), and the Smooth Talker is now the strongest pick
(the fence discount, keyed strongboxes and talking quitters round all pay in money, which is what decides most runs).
The Hard Cases start is the weakest. The bot still under-uses the Scout's information and the Doc's mid-fight patching.

**After the collection, the bigger banks, the Main Street getaway and unpaid riders** (Nov 29, later; 200 runs a style, 0 errors):
smart 54% (was 62%), clean 27%, loud 15%. Riders who walk out unpaid: about 0.01 a run with the bot (it pays retainers and
stipends, about $100 a run). Starting gangs (smart): Quiet Ones 58%, Hard Cases 38%, Charmers 66%, random 52%.

Named gangs (`node tests/sim.js 100 chars`, smart bot vs the Marshal bot, same seeds, ±10 points of noise):

| Gang | Win | Cash at the end | Outlaws lost |
|---|---|---|---|
| The Nobodies | 56% | $12,729 | 2.5 |
| James-Younger | 51% | $12,570 | 2.6 |
| Belle Starr | 73% | $15,007 | 1.9 |
| Wild Bunch | 41% | $11,725 | 2.8 |
| Daltons | 53% | $13,608 | 1.2 |
| Sam Bass | 65% | $14,982 | 2.2 |
| Black Bart | 72% | $15,277 | 2.4 |
| Renos | 59% | $13,233 | 4.9 |
| Murrieta | 69% | $14,198 | 1.1 |

The first pass had Murrieta at 96% (goodwill snowballed), Belle 88%, Black Bart 83%, the Wild Bunch 35% and the Renos 36%;
the gangs with a Smooth Talker still lead (the talker is the strongest role, see above). No gang is a must-pick: the range is
41% to 73% around the Nobodies' 56%.

Solo Marshal (`node tests/sim-vs.js 40 all`: the Marshal bot stands in for the human; Marshal win rate; ±15 points of noise
at 40 matches): by the gang's hidden personality careful 48%, greedy 23%, wild 55%, ghostly 73% (overall about 50%); by
lawman: county 60%, Pinkerton 63%, Reeves 70%, Earp 63% (88% when his men had +8 aim; now +5), Tilghman 48%, Heck Thomas 45%,
Parker 50%, McNelly 48%. A careful human Marshal who reads the notebook should do better than the bot.

**After the cards, the poker hand and the trading counter** (Nov 30; smart 200 runs, clean and loud 200 each, 0 errors).
Taking money out of gear first sent smart to 75% with no cards played at all (88% with them): the bot used to spend about
$2,900 a run on gear and services. Wages (35% of each share, paid at the fence; $3,900 a run), dearer hires ($1,040) and
the smaller fence discount for a Smooth Talker brought it back:

| Bot style | Before the cards | Now | Cards played a run | Held for poker a run |
|---|---|---|---|---|
| Smart | 54% | 57% | about 40 | 5.0 |
| Clean | 27% | 23% | about 30 | 4.5 |
| Loud | 15% | 30% | about 35 | 4.6 |

Loud is now properly viable (Quick Draw, Covering Fire, Bandages and Second breath keep a shootout going). Heat ends runs
higher than before (about 94, was 71) because the cash bribe is gone; the bot trades for it when it can, and ambushes
rose from 0.49 to 0.8 a run. Starting gangs (smart): Quiet Ones 56%, Hard Cases 30%, Charmers 84%, random 58%.

Poker hands cashed per 100 smart runs: at the counter pair 93, three of a kind 47, full house 7, four of a kind 5, two pair
2, flush 1; in a scene (four of a kind, to reset an alarm) 1. The bot holds pairs toward bigger hands and cashes in when
the hand is full or it's three of a kind or better; it cashes in mid-scene only to save a job (a downed rider and a full
house or a heart flush, an alarm and four of a kind). A human can do much more with the mid-scene payouts.

Cards played per smart run: Quick Draw 5.8, Bandage 5.1, Smoke Bomb 4.7, Hold the Door 4.5, Covering Fire 3.0,
Distraction 2.3, Fake Badge 1.7, Ace in the Hole 1.5, Bribe 1.1, Cut the Telegraph 1.1, then the rarer ones. Most picked
from the spoils: Inside Job 85%, The Back Trail 82%, jokers 78%, dynamite 75%, Second Wind 71%, Stampede 68%; least:
Steady, Boys, Lantern, Distraction, Bandage, Grease (the starting deck already has the commons).

Card effect (`node tests/sim.js 30 cards`: one more copy of a card in the starting deck vs none, same seeds; ±12 points of
noise at 30 pairs, so only the ends mean much): strongest Bribe the Guard, Cut the Telegraph, Siesta, Ace in the Hole (+23
each), Fast Count and The Back Trail (+20); weakest Quick Draw, Grease the Hinges, Fresh Horses (+7). Every card helped;
none is a must-have.

Named gangs (40 runs each): the Nobodies 53%, James-Younger 43%, **Belle Starr 88%**, Wild Bunch 33%, Daltons 58%, Sam
Bass 48%, **Black Bart 83%**, Renos 43%, Murrieta 53%. Open balance question: Belle's quirk (a stolen fast horse in the
stash at every town) is worth much more now that gear can't be bought, and both she and Bart lead with a Smooth Talker,
whose money edges (fence, cheaper hires, talking quitters round) matter more now that money pays the gang. Next to try:
Belle's stolen horse every other town, or heat +12.

Solo Marshal (`node tests/sim-vs.js 24 all`, the Marshal bot's win rate): by the gang's personality careful 67%, greedy
42%, **wild 13%** (was 55%: a loud bot gang with cards is now hard for the Marshal bot), ghostly 79%; by lawman 42% to 63%.
1-v-1 (`node tests/vs-rules.js`): card plays re-run identically on the Marshal's device, and no check found a hand,
nerve, draw pile or poker hand in the live view or the room.

## The Hard Cases ride with a Smooth Talker (Dec 6, 2026)

Andy, Dec 6, 2026: "strength gang" (the weekly report found the Hard Cases won 22% of smart runs against the Charmers' 76%).
The Hard Cases' Sniper is now a **Smooth Talker**: Bulk, Smooth Talker, Demolitions, with the same kit (two horses, a
medical kit, 4 sticks of dynamite). The sims showed the Talker is what wins jobs (with / without one: 68% / 39% of smart
runs), and a Sniper lowered a gang's chances (43% / 70%); extra starting money alone only lifted them to 36%.
`node tests/sim.js 200 all`, starting gangs (smart / clean / loud): the Hard Cases **64% / 26% / 46%** (were 22% / 8% /
12%), the Quiet Ones 62% / 26% / 30%, the Charmers 76% / 36% / 38%, random 60% / 20% / 34%. They are now the best start
for loud play. All smart runs: 66% (were 55%).

**Watching.** Anyone with a room's code can watch, before or after it starts: Watch, beside Join on the online setup, or
`?room=CODE&watch=1`. They see the Marshal's map, notebook and live view, without his men, purse, cards, orders or the trail he pushes the front along (the gang's own run never leaves the gang's device). The watcher's screen can change nothing in the room (only their name is added to it, so the
players are told), saves nothing and reports no result. `watch.js` is the same file in every game that has it;
`vs.js` calls `Watch.mount` and starts `onDoc` with `Watch.look`. Test: `../watch-tests/regress-watch-outlaw.js`.
