# Stick Pilot

One player. Pass a pilot's license test, then run a one-plane air taxi between five runways. Side view, stick figures,
hand-drawn look. Death and calamity are part of the joke: the company goes on with the next pilot, and there is a graveyard.

Open `index.html` (no build step). On a computer: A and D move the nose up and down (the up and down arrows work
too), W and S change the power, Space turns round, P pauses. On a phone: the buttons under the picture.

## What it should feel like
Andy, Dec 22, 2026: "let's not make landing easy, and let's not make flying easy either", with wind, weather, fighting
the controls and a tower that diverts you. After playing it: "really tough to finish, but I like the slow build up", and
"i should feel like its going to take some time to get used to everything." **Keep it hard.** Don't ease the difficulty
unless Andy asks. (Dec 23, 2026, Andy asked for: a test passed once is never repeated, money for each skill passed,
and a replacement plane that needs no repairs.)

## How it plays
- **License:** three tests (take off, hold it steady, land) that pay $100, $150 and $250. Each skill passed is kept for good
  (`sp:license` in storage): a new company skips the tests already passed and starts with $600 plus their pay. Storm and night ratings cost money to try, are kept for good (`sp:ratings`), and open better jobs,
  but those customers also want a reputation: 3.0 for night, 3.5 for storm (`TRUST` in `ui.js`).
- **Skill missions:** takeoff and landing, each in a headwind, in a tailwind, on a short runway and on a mountaintop.
  Each pays once per company ($75 to $300) and lifts reputation by 0.1. Levels 1 to 3 open them. The two extra runways
  are only in the world during a mission (`SK` in `ui.js`).
- **Flying:** power makes you climb or sink, the nose sets your speed. Too slow or too steep and the wing stalls. Six
  weathers. Something goes wrong on most trips: birds, traffic, a truck on the runway, a closed strip, a failing engine.
- **Fares:** each passenger wants something different (speed, a smooth ride, a wild one). Reputation moves the pay.
- **Planes:** The Beater, Sky Dart, Old Faithful, The Duchess, Stick Jet. Cabin fittings bring better customers.
- **Inspections:** four parts, a set of tools, limited minutes. Call each part good, repair or replace, then sign. A
  fault you miss flies with you and can break in the air; the debrief names the clue and the test you skipped.
- **Crashes:** insurance sends a plane in full working order: no worn parts, no hidden faults, five flights to the next
  inspection.
- **Career:** six levels from Nobody to Legend, 19 milestones, five contacts with a lasting favour each at trust 3.
- **Money:** more than $1,000 in debt and the bank sells a better plane, or closes the company if there is only The Beater.

## Files
- `ui.js`: flight, weather, drawing, hangar, career. `bench.js`: the workshop's parts, faults, tools and drawings.
- `style.css`, `fonts/` (Gochi Hand and Patrick Hand, both under the SIL Open Font License, included).
- `save.js`: the shelf's save kit. Saves after every flight and every choice in the hangar or workshop. **A flight itself
  is not saved:** close the page in the air and Continue puts you back in the hangar before takeoff.
- `net.js`, `lobby.js`: the shared kit, loaded but unused (no online play).
- Score pad: one line per company, when the bank closes it (a loss) or when it reaches Legend (a win).

## Tests (need Playwright)
```bash
node tests/sim.js 1000          # bot flights: every plane, weather and fault; page errors, bad numbers, landing rate
node tests/smoke.js /tmp/shots  # phone upright, phone sideways, desktop: taps through, with screenshots
node tests/regress-license.js   # keys, the license kept, pay for each skill, the replacement plane
node tests/regress-ratings.js   # ratings kept, their jobs tied to reputation, skill missions
node tests/skills.js            # a test pilot flies every skill mission: possible, but not a giveaway
node tests/save-test.js         # kills the page and comes back, damaged save, leaving a flight, score pad
```
There is no `api.js` (the pipeline's standard engine API): this is a real-time flying game with live gusts, not a game of
turns that can be replayed action by action, so the pipeline's **unity** check reports FAIL.
