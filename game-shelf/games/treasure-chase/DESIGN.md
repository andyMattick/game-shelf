# The Great Treasure Chase: design plan

**A game by Andy Mattick.** A globe-trotting detective game for the Game Shelf: a thief from the Shadow Antiquarian
League has stolen a treasure, and you follow the trail city by city by solving geography and history clues, make out
a warrant for the right suspect and raid the hideout. It came from Andy's Google AI Studio build (Vite, React 19,
TypeScript, Tailwind v4), which was once in Pet World's arcade; this plan describes the shelf version (Dec 12, 2026).

## The feeling

A detective's desk at night: case files, a travel map, telegrams, a ticking case clock. Reading the clue and *knowing*
the city ("the Tiber... Rome!") is the reward; the clock makes a guess cost something. Families play it together, so
words are plain, the clues teach something true, and nothing is negative about the player.

## Rules (all numbers are in `src/engine/index.ts`)

- **The trail:** Rookie 4 cities, Detective 5, Scholar 6. It starts in the city nearest the treasure's home, and each
  next city is one of the 6 nearest not yet on the trail, so a case stays in one part of the world.
- **Witnesses:** 3 in each city (3 of: museum curator, customs inspector, antiques dealer, map keeper); you may
  question **2**, **2 hours** each. Each gives a clue about the next city. Clues are chosen by difficulty (Rookie
  prefers the easy ones, Scholar the hard ones). Witnesses 2 and 3 in each city also describe the thief (one trait
  each), and all three at the hideout do. The order the traits come out in is rerolled until **any** 2-of-3 choice in
  every city is enough to name the thief.
- **Flights:** four cities: the right one and three wrong ones from the 7 nearest to it (so the clue decides, not
  the distance). Hours = distance / 850 km + 1, at least 3 and at most 14. The right city costs the flight; **a wrong
  one costs the trip there and back** (2 x) and is crossed off.
- **The clock:** the trail's own flights + 4 hours a city + spare hours (Rookie 32, Detective 30, Scholar 30). At 0
  hours the thief escapes. The clock reads as days and times from Tuesday 9 AM.
- **Warrant:** free, any time; match the traits in the Warrant tab (16 suspects, 6 traits each).
- **Raid:** only at the hideout; with a warrant for the thief you win; no warrant or the wrong one, the thief escapes.
- **Score:** hours left x 100 + clues x 50 + 1,000 / 2,000 / 3,000 by difficulty.
- **Race mode** (2 to 4 detectives, the same thief and trail): whoever has **used the fewest hours** moves next (ties:
  the next in seat order); who starts is drawn by lot. The first arrest wins; a failed raid or 0 hours puts a
  detective out. Positions are public, notes are private (the pass-the-device curtain hides them).

## Balance (tests/sim.js and the bots' reading skill; Dec 12, 2026)

All-bot cases, a bot that questions 2 witnesses and reads each clue right with chance *s* (else guesses):

Hints cost hours (Andy, Dec 12, 2026: 1 hour for the first of the case, then 2, 3...). Re-measured, 2,000 solo
cases a cell; old numbers (free hints) in brackets:

| difficulty | guessing, no hints | careful, no hints | careful, at most 2 hints | expert, no hints | relies on hints, pays |
|---|---|---|---|---|---|
| Rookie | 61% (61%) | 91% (95%) | 94% | 98% (99%) | 100% (100%): 6 hints, 21 h |
| Detective | 38% (39%) | 85% (91%) | 89% | 96% (99%) | 0% (100%): 8 hints, 36 h |
| Scholar | 21% (21%) | 79% (87%) | 84% | 95% (99%) | 0% (100%): 9 hints, 45 h |

"Relies on hints" reads no clue and opens Hint 1 and Hint 2 (the country) in every city. "At most 2 hints" is the
computer detective: when it can read none of its clues it buys Hint 1 and the country once a case (about 1 hint and
1.5 hours a case on average). The "no hints" columns moved down a few points because a bot's reading roll is now fixed
per clue (before, it re-rolled after every move, so a misread clue was often read right on the next try); that makes
paying for a hint a real choice. Relying on hints is safe only at Rookie (21 of its 32 spare hours); at Detective and
Scholar it always runs the clock out.

Targets: a careful reader almost always wins Rookie and usually wins Scholar; pure guessing mostly loses above Rookie.
In 1,000 all-bot games, races of 2: seats win 43% / 53% (fair share 50%); races of 3: 35 / 34 / 30%; the detective
drawn to go first wins 53% of 2-player races and 39% of 3-player races.
The rival computer detective reads clues right 40% (Rookie), 60% (Detective) or 80% (Scholar) of the time.

## Hidden information

Who the thief is; the trail beyond your city; what an unquestioned witness would say; in a race, the other
detectives' notes and warrants. `view(st, pid)` removes all of these; the bots and the 💡 line read only the view
(`tests/nopeek.js`, `tests/explain.js`).

## How it explains itself

The case file (what was stolen and why it matters), a 7-step tour on the real screen the first time (the map,
question a witness: try it now, solve the clue with Hint and the Atlas, the clock, Fly, the warrant, the 💡 line),
the 💡 line under the map (always the best next step; tap it to go there), a checklist before the raid, the flight
confirm sheet with your clues, and How to play.

## Art direction (brief 12)

- **World map:** the hand-tinted travel map in a 1930s explorer's atlas, on the detective's desk: engraved sea with
  ripple lines along every coast, parchment land with inked coastlines (Natural Earth 1:50m), rivers, dashed borders,
  italic sea names, a compass rose, a double-ruled frame, red wax-seal pins and a brass star for "you are here".
  Cheap would be: flat green blobs, neon glow, labels on top of each other.
- **Title and cover:** a vintage travel poster crossed with a 1950s mystery-novel cover: a moonlit rooftop chase over
  domes and towers, searchlights, the thief mid-leap with the loot, and the desk with the route map, compass and
  magnifying glass in front. Cheap would be: a stock silhouette on a flat gradient.
- **Cities:** each of the 35 cities has its own skyline of landmark silhouettes under a sky that follows the case
  clock (dawn, day, dusk, night with stars). **Suspects:** police-gazette sketches drawn from their traits.
  **Treasures:** museum-catalogue plates by kind. Palette: ink blue, case-file paper, brass and red sealing wax.

## Names (no trademarks)

The Compass Bureau (the agency), Director Imogen Hale, the Shadow Antiquarian League, the 16 suspects and all the
witnesses are made up for this game. Real places, people and events in the clues are history and geography.
