# They Came for the Cows: aliens in Stick Pilot (the design, and what it became)

Andy, 2026-12-26: "aliens are coming down and blowing up buildings, taking people, cows, etc. and we are fighting back with
our planes. We win if we can blow up mother ships, lose if we run out of places or planes." His answers to the five
questions the same day: "Same side against aliens". "I like the beam with a timer showing when it's about to happen and a
narrow window to sacrifice a plane". "I think we have a set time that a city produces a new plane. They go into a pool for
everyone." Saving people and cows with the hook: "Yes". "Eight minutes. Different maps are harder". And "They came for the
cows is great". We took "places" to mean cities.

Andy, the same day: "build it and ship it when it's done". Built. The numbers below are the ones in `cows-rules.js`; what differs from the
design he approved, and why, is under "Changed while building".

## The idea
Mother ships hang over the country. Everybody flies the biplanes of The Front on the same side: six planes, one to six
people, bots in the empty seats. All at once, nobody takes turns.
- **Win:** every mother ship is down.
- **Lose:** every city is gone, or the pool is empty and nobody is in the air.

## Mother ships
- A shield stops everything. Under each ship a big clock counts down to its beam: 45 to 65 seconds, 55 to 80 in The Big City. Everybody sees it.
- At zero the belly opens. **For 5 seconds you can fly a plane into it.** Then the beam fires and wrecks two buildings of the city below.
- A plane flown in is gone, and takes one of the ship's **three hearts**. Do it in time and the beam doesn't fire at all.
- **Jump** before you hit and the pilot floats home. Stay in, and it is the graveyard, with a medal. Either way it costs one plane.
- **Friends help:** bullets into the open belly hold it open, half a second for every ten that hit, 3 seconds at most.
- A ship over a dead city moves slowly to the next one.

## Saucers
- They come out of the mother ships: two at first (three over The Big City), more as the minutes go by. Six hits bring one down.
- Leave one alone for 22 seconds and another comes besides it. They pile up, eighteen at most.
- Some shoot at buildings, some lift people and cows on a light beam, some chase planes. Each kind has its own colour.
- **Cows are the fuel.** Every four that get aboard make that ship's clock 5 seconds shorter, down to 25 at the least. That is why they came for the cows.

## Cities and planes
- Four cities of six buildings on the first two maps, three of eight on the others. A city is gone when its last building is.
- **Each city builds a plane at a set time:** 185 seconds on The Farm, 140 on The Coast, 90 in The Mountains, 110 in The Big City. The cities take turns. A bar over it fills up. The plane goes into the pool for everybody. No city, no planes.
- The pool starts with 4, besides the six in the air. It stands at the top of the screen, big.
- Crash, get shot down or fly into a ship: your next plane comes out of the pool, five seconds later.
- **Pool empty? You are not sitting out.** You fire a city's AA gun until the next plane is built.
- Land on any main street: mended, and the gun filled (110 bullets), in three seconds.

## Saving people and cows
- Shoot a saucer that is lifting somebody and they float down on a parachute. Catch them with the hook: fly just over them.
- Nobody caught them? They land and walk home, but a saucer can take them again.
- **Every ten you catch build one more plane at once.** Cows count double.

## Eight minutes
It starts slowly and gets worse. At eight minutes the ships stop waiting: the clock is 15 seconds from then on. That is
awful for the cities, and it is also a chance every 15 seconds. It ends soon after, one way or the other.

## Maps, each harder; win one to open the next
| Map | Ships | Cities | What is new |
|---|---|---|---|
| The Farm | 2 | 4 | Lots of cows. Flat country, clear sky |
| The Coast | 2 | 4 | Wind. Two cities on islands, long ways over water |
| The Mountains | 2, a third after 2:30 | 3 | Peaks between the cities, clouds round the ships |
| The Big City | 2, a third after 3:20 | 3 | Night. Towers to fly between, searchlights, saucers in packs |

Aim for a careful beginner with bots: The Farm won 6 times in 10, then 4, 3 and 2.

## What the screen always shows
The pool, the clock and hearts of each ship, a small map with cities, ships and friends, and one line that says the next
thing to do ("The belly opens in 9! Fly at the light"). When you lose, it says what was lost and when.

## Why each choice matters
- **Fly in now, or save the plane?** A heart brings you closer to winning. The pool brings you closer to losing.
- **Guard a city, or hunt?** A city is a plane every so often for the rest of the battle, and saucers left alone pile up.
- **Save the cow?** Four cows aboard and the ship fires sooner. Five caught and you get a plane.

## Not in it
Points between pilots: it is one team. Bombs and cameras: the guns, the hook and your own plane are enough to learn.
Nothing here touches the taxi company or The Front. The aliens, ships, maps and names are our own.

## Changed while building
Each with the reason. Andy's words hold for all of them.
- **The last heart of a ship is left to people.** Bots fly into bellies, but never for the last heart while a person is in the battle. Without
  this they won while the player watched. With nobody flying in the player's seat no battle is won.
- **How long a city takes to build a plane differs by map** (it was 75 seconds everywhere). At 75 the pool held six or more planes three quarters
  of the time, and then flying one into a belly costs nothing. The cities also take turns: when they all built at the same moment, an empty pool
  could mean two minutes at the ground gun.
- **Clocks differ by ship and map** (it was 45 seconds everywhere), so two bellies seldom open together. The Big City has the longest clocks and slow
  building: with short clocks and fast building there, six people who only rammed won as often as six who played sensibly.
- **What is drawn counts.** A plane between the open doors is in the belly. At first it had to reach the hull itself, and hung in the light with
  nothing happening. That made every map far easier (The Farm went from 66 to 89 in a hundred), so saucers now come faster and wreck more.
- **Three cities have eight buildings each**, so every map has 24. With six the hard maps were over in four minutes.
- **The third ship comes later.** Three from the start could not be fought, and "it gets worse" is better than "it is bad".
- **Saucers left alone pile up.** Before this the best way to play was one trick: everybody rams every time and nobody guards anything.
- **A plane standing in the beam burns.** The beam looks like it would, and it makes "in, or out of the way" a real question.
- **Jump works only when it means something:** when your plane burns, or when it is on its way into the light. The empty plane flies straight on.
- **Everybody flies the same plane, with the gun and the hook.** No load to choose: there is nothing here to bomb.
- **You start under the first ship**, so you see it come down.

## Balance
A careful beginner (the bot that thinks slowest and aims worst) in the player's seat, five bots beside it. 1,000 battles a map, 2026-12-26:
Battles won in a hundred:

| Who flies | The Farm | The Coast | The Mountains | The Big City |
|---|---|---|---|---|
| **One careful beginner and five bots** (1,000 battles a map) | 61 | 41 | 36 | 24 |
| Six careful beginners (200) | 53 | 45 | 8 | 15 |
| Six who only ram (100) | 14 | 2 | 0 | 0 |
| Six who never ram (100) | 0 | 0 | 0 | 0 |
| Six who only catch (100) | 0 | 0 | 0 | 0 |
| One who only rams, and five bots (100; The Big City 400) | 56 | 33 | 35 | 30 |
| One who never rams, and five bots (100) | 0 | 0 | 0 | 0 |
| One who only catches, and five bots (100) | 0 | 0 | 0 | 0 |

The aim was 60, 40, 30, 20. A whole team with one trick loses nearly always, and nobody wins without
ramming. One person who only goes for bellies while five bots guard does about as well as one who does everything (at The Big City a little
better: 30 in a hundred against 24): somebody has to guard, and there the bots do. A win takes a bit over five minutes on the first
two maps and six and a half to seven on the last two. In the six-people runs two at most go for the same belly, as people do who read "Biscuit is going in!".
These are bots flying: how it goes for people is for people to find out.
