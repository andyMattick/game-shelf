# Stick Pilot

One player, or two to six pilots online, people or bots. Pass a pilot's license test, then run a one-plane air taxi between five runways. Side view, stick figures,
hand-drawn look. Death and calamity are part of the joke: the company goes on with the next pilot, and there is a graveyard.

Open `index.html` (no build step). On a computer: A and D move the nose up and down (the up and down arrows work
too), W and S change the power. Flying from right to left, A and D trade places and so do the nose and power buttons. Space turns round, P pauses. On a phone: the buttons under the picture.

## What it should feel like
Andy, Dec 22, 2026: "let's not make landing easy, and let's not make flying easy either", with wind, weather, fighting
the controls and a tower that diverts you. After playing it: "really tough to finish, but I like the slow build up", and
"i should feel like its going to take some time to get used to everything." **Keep it hard.** Don't ease the difficulty
unless Andy asks. (Dec 23, 2026, Andy asked for: a test passed once is never repeated, money for each skill passed,
and a replacement plane that needs no repairs.)

## The Front: biplanes
Andy, 2026-12-24, asked for biplanes that shoot at each other, some bots and some people, while they take photos and drop bombs, with a view from
above and AA guns. Rules, numbers and reasons are in `BIPLANES.md`. `aces-rules.js` has the rules and the bots and no screens (node, Unity),
`aces.js` the screen and the eight days alone, `aces-net.js` the rooms (`front: true`). Tests: `tests/aces-rules.js`, `tests/aces.js`, `tests/aces-net.js`.

### Waiting
Nobody waits for anybody: all six fly at once. Of six minutes, 85% is spent in the air or rolling, 5% standing on your own field (choosing a load,
being mended) and 10% burning, hanging from a parachute or waiting for the next plane (24 battles, measured 2026-12-24). Cars on the road
keep the way there and back busy: 8% of the flying has nothing in reach, down from 31%.

### For Unity
`aces-rules.js` is plain JavaScript with no page, clock or network in it: `battle(seed, seats)` makes a battle, `step(B, inputs)` moves it on by one
sixtieth of a second, and the battle is plain data that can be saved as JSON and carried on. The same seed gives the same battle.

## They Came for the Cows
Andy, 2026-12-26, asked for aliens that come down, blow up buildings and take people and cows, with everybody on the same side against them. Mother
ships hang over cities. Each has a clock; at zero its belly opens for five seconds, and a plane flown in takes one of its three hearts. Four maps, one to
six people, bots in the empty seats. Rules, numbers, balance and reasons are in `COWS.md`. `cows-rules.js` has the rules, the bots and the one line that
says what to do next, with no screens (node, Unity); `cows-art.js` the drawings; `cows.js` the four maps and everything on the screen. It runs inside The
Front's screen (`aces.js`, `start({ play })`) and rooms (`aces-net.js`, `cows: true`). The first person's device keeps the ships, saucers, cities and pool;
the others run the same rules in between and take its word. Kept on the device in `sp:cows`; nothing else is touched. Start: front page, "They Came for the Cows".

### Waiting for the next plane
Everybody flies at once, so nobody waits for a turn. For one person with bots, 84% of a battle is in the air, 9% rolling or standing on the street (taking
off, being mended), 7% burning, hanging from a parachute or waiting five seconds for the next plane, and under 1% at a ground gun because the pool is
empty (4,000 battles between bots, 2026-12-26). With six people the ground gun is 2%. **Nobody is without a plane for more than 40 seconds**, in 4,800
battles: people get a plane before bots do, and the city whose gun you fire builds you one 40 seconds after you lost yours, 5 seconds sooner for each
saucer the gun brings down. The board counts down to it. Before that the longest wait was over three minutes in some battles.

## Watching
Anybody with the room code can press Watch, even in the middle: an air taxi day, a race or a biplane battle. The camera goes along with one
plane and a button goes to the next. A watcher writes nothing to the room (`tests/watch.js`).

## How it plays
- **License:** three tests (take off, hold it steady, land) that pay $100, $150 and $250. Each skill passed is kept for good
  (`sp:license` in storage): a new company skips the tests already passed and starts with $600 plus their pay. Storm and night ratings cost money to try, are kept for good (`sp:ratings`), and open better jobs,
  but those customers also want a reputation: 3.0 for night, 3.5 for storm (`TRUST` in `ui.js`).
- **Rings on every flight** (Andy, 2026-12-24: "the rings should be on every mission to show the ideal flight. and if you fly through them, you
  calm the nerves of the passenger (missing would make them more nervous)"). They mark the flight a good pilot would make: up from the end of the
  runway, no steeper than the hills ask, along at the height this customer likes (`COURSE`, `RIDE` in `ui.js`), then down the same slope the clue on
  the goal line uses (`way` in `guide.js`). `lane` works the line out, `reroute` lays new ones when a runway closes or your level changes. Crate runs,
  rescues, busy skies, tests and skill missions have them too; on a test they only show the way. The two refuelling tests have the basket instead.
  - **Nerves:** through a ring, +7 to +12. Past one, 12 to 18 off, and three seconds before steady flying helps again. Those who mind a rough
    ride most mind this most. Missed rings alone stop at 26 (`SCARED`): it takes a rough ride as well to make anybody jump. The meter over the plane is always on.
  - A ring you pass with a dead engine, an open door, a saucer or a tanker on your nose counts for nothing.
  - **Money:** 5% of the fare each for up to six, the same total shared out when there are more, double for the whole set. Up-and-down lines add stomach
    drops, low ones take time off the clock (3 seconds each for up to six, shared out after that).
- **Ghosts:** your fastest paid flight on each route and direction is kept for good (`sp:ghosts`) and flies beside you next time.
  Beating it, wheels up to a full stop, pays 10% of the fare and makes you the new ghost.
- **Tanker:** pass Refuel in the air (level 2) and a tanker meets you on fares over three miles, except in ice and storms.
  Hold your nose in the basket to fill up at half the hangar price. Hitting the tanker is a crash.
- **Skill missions:** takeoff and landing, each in a headwind, in a tailwind, on a short runway and on a mountaintop.
  Each pays once per company ($75 to $300) and lifts reputation by 0.1. Levels 1 to 3 open them. A ninth, refuelling in the air, opens the tanker (below). The two extra runways
  are only in the world during a mission (`SK` in `ui.js`).
- **Eternal flight** (`eternal.js`; Andy, 2026-12-24: "an eternal flight mode where you have to hook up with tankers to get gas and pick up
  passengers by a giant hook and we just track the farthest that anyone has flown"). You start in the air in The Beater, like everybody else, over a country
  with no runways. Land or crash and you start over. Nothing here touches the company.
  - **Fuel** only comes from tankers: the first at 3 miles, then every 4 to 5, or 1.7 after one you missed. A tank lasts about 7 miles.
  - **The hook:** the engine and wings wear out, and only passengers mend them. Fly low past a pole, the hook 9 metres under you level with the loop
    (5 metres either way). The sign says what they do: ENGINE +35, WINGS +35, BROS (three of them) +18 both, LUCK takes the next hit. They ride a few miles and jump. Hit the pole and it costs 18 wings.
  - **Trouble** comes closer together the farther you are: geese, oncoming planes (columns of two or three with a gap from mile 8; a near miss takes 25 wings), squalls,
    engine failures, faults, a saucer from mile 9. Rings mend 4 wings each, and all four are lucky. Weather changes every 2 to 3 miles, and 5.5 miles in every 11 are night.
  - **The record** (`far.js`) is one name and one distance in a room document, `sp-room-FARTHEST`, so it uses the shelf's online rooms and needs no setup. No connection: your
    best waits on the device (`sp:far`) and is sent next time. If old rooms are ever cleared by hand, the next device that has seen the record puts it back.
  - A steady test pilot gets 15 to 18 miles in the middle flight, about 10 minutes.
- **Flying:** power makes you climb or sink, the nose sets your speed. Too slow or too steep and the wing stalls. Six
  weathers. Something goes wrong on most trips: birds, traffic, a truck on the runway, a closed strip, a failing engine.
- **Braking:** on the runway, power at zero brakes: 60 knots to stopped in about 5½ seconds (was 9; Andy, 2026-12-24).
- **Fares:** each passenger wants something different (speed, a smooth ride, a wild one). Reputation moves the pay.
- **Parachutes:** a rough ride drains the passenger's nerve (`NERVE`: nervous ones fastest), steady flying brings it back. At nothing
  they jump: no fare, less reputation, less trust from a contact, but nobody is hurt. Thrill seekers and film crews stay.
- **Saucer:** on some flights after the first few, more at night. It follows you with a beam. About two seconds in the beam and it
  keeps the plane; the pilot turns up in a field three days later. Dive for speed, turn round or climb over it.
- **Worlds** (`worlds.js`): Home country, The Coconuts (islands and a volcano that throws hot air, level 2), The Big Water (four aircraft
  carriers, level 3) and Cloud Country (five ships in the sky, level 4). Harder places pay 15%, 30% and 50% more. Ships rise and fall 6 to 10 metres on the swell (`bob`, `heave`), and the hint line says which way the deck is going. Full power fires
  the catapult; touch down in the first two thirds of a deck and a wire stops you, past that you go round.
- **World tests:** three in each other world (`SK` entries with `w`): island landing, over the volcano, air drop; ship landing, ship takeoff,
  crowded sky; sky landing, refill in the sky, balloon drop. The landing one opens the fares there. Kept for good in `sp:ratings`, like a rating.
  All three passed: fares there pay 10% more.
- **The net:** miss the wires with the power off and a net at the end of the deck catches you: $150, reputation down 0.1. Over about 52 knots you go
  through it: $400, down 0.2, bent wings, and usually the sea. Full power drops the net so you can go round. It fails a landing test.
- **Hits:** no plane flies through another, online or not (`meet` in `ui.js`). Run into the one in front or meet one head on and you crash. One that
  comes up behind you goes over or under. Nobody is hit on takeoff: it counts from 700 metres after
  a plane has left the ground, and once the two of you have been apart.
- **Clues:** the goal line says what to do now (`guide.js`): when to start down, the power and the speed to hold, too high or too low, when to go round,
  high ground ahead, and a countdown to each crate. A green mark on the airspeed is the speed you want, and a dotted line shows the way down. No line in
  fog, no hill clue in fog, and no clues at all while lightning has killed the gauges. The numbers are worked out from the plane you fly.
- **Busy sky:** some fares share the sky with 2 to 4 bot planes. Mission command gives everybody a level (`mission`, `command`). Holding yours for
  70% of the way pays 15% of the fare, 90% pays 25%. Bots keep to theirs, so only leaving yours puts you in front of one. They never hit you from behind.
- **Crates:** drop them on the circles. A marker shows where one would land; gusts move it more the higher you are. Middle pays all, near misses less.
- **Helicopter:** The Whirligig hovers, needs no runway and is the only one that gets rescue calls: hold still over them for 3.5 seconds.
- **Trick plane and air races:** The Corkscrew (level 3, $3,200) loops in about six seconds: full power, hold Nose up. It is tame on short taps and only
  pulls hard while the stick is held (`pull`). Any plane can loop, the others slowly. The skill mission "Loop the loop" lends you one.
  Owning it brings air races: you and three bots (ace, pilot, learner) take off together over the same checkpoints, with a loop after each ring that
  says LOOP. The clock stops at the last checkpoint; a missed one adds 5 seconds, a skipped loop 8. Prizes by place, only if you land. Your best time
  between every two checkpoints is kept in `sp:splits`. Rules in `ui.js` (`markLoops`, `checkpoint`, `place`), the bots' race in `bots.js` (`racer`, `marks`).
  Fly into the one in front and you crash, but not while you loop or for 1.5 seconds after. Right behind somebody you get a slipstream.
- **Planes:** The Beater, Sky Dart, Old Faithful, The Duchess, Stick Jet, The Stork (five crates), The Whirligig, The Corkscrew. Cabin fittings bring better customers.
- **Inspections:** four parts, a set of tools, limited minutes. Call each part good, repair or replace, then sign. A
  fault you miss flies with you and can break in the air; the debrief names the clue and the test you skipped.
- **Crashes:** insurance sends a plane in full working order: no worn parts, no hidden faults, five flights to the next
  inspection.
- **Career:** six levels from Nobody to Legend, 31 milestones, five contacts with a lasting favour each at trust 3.
- **Your planes are yours:** the hangar (`HG`, `sp:hangar`) belongs to the player, not the company. Buying adds a plane, each keeps its own wear, and you
  choose which one to fly. Crash one you bought and it is a wreck: three paid fares in another plane, or a fifth of its price, and it flies again. The Beater is still replaced by insurance.
- **What you lose:** a dead pilot takes their flights and their run of safe landings with them. Their life insurance ($50, and $100 a delivered fare, up to $500; nothing without a fare) goes in the plane jar.
  A crash counts from the moment you hit the ground (`S.pend`), so closing the game does not undo it.
  More than $1,000 in debt and the bank strips one plane that flies to a wreck, once, and the debt is gone; the next time the company goes, with level, reputation, contacts, fittings and mechanic, and the screen names every one of them.
  Only the planes (all wrecks), the jar, and which planes the dealers will sell you are left.
- **The plane jar:** after a paid landing you may put half the fare in. Only a plane can have that money, new or to rebuild, and the bank can't.
- **How long to a first plane** (`tests/career.js`, careers on paper): landing 1 in 2, 19 flights before this change and about 12 now; some never got one, now all do. Flying is as hard as it was.

## Online
Each day has the same steps and everybody does each one at the same time: choose (fares, repairs, inspection, shop), fly, read
the results. The next step starts when everybody is ready, or after a minute when somebody presses "Go on without them".
- Same field, weather and fares for all. Two pilots on one customer: the first to land keeps the fare, the other keeps a quarter.
- Every third day (or every day in a race room) is an air race, everybody in the trick plane: $500, $300, $150, $75, $40 for the fastest over the line
  who then land it, never for the last one. Everybody's clock at each checkpoint travels with their track, so the goal line knows who is ahead.
- Planes do collide (see Hits). The company worth the most (cash plus half the plane) after the last day wins.
- Everybody starts at level 3 with $1,500. Solo companies are not touched.
- **Bots:** the host adds them in the lobby (Learner, Pilot, Ace), or "Just me against bots" plays the same game on this device with no server.
  A bot's flight is decided at takeoff (`make.botFly`), so every screen draws it in the same place (`bots.js`). Nobody ever waits for one.
- The host picks the world, or a new one every day. With three or more pilots each gets a level; crate planes stay low instead.
- `net-rules.js` has the rules (no screens), `online.js` the rooms and the sky. The room holds the choices and results. In the air each
  pilot writes their own track beside the room about once a second (`<room key><A to F>`), so writes never collide; the others
  are drawn a moment smoothed.

## Files
- `ui.js`: flight, weather, drawing, hangar, career. `bench.js`: the workshop's parts, faults, tools and drawings.
- `style.css`, `fonts/` (Gochi Hand and Patrick Hand, both under the SIL Open Font License, included).
- `save.js`: the shelf's save kit. Saves after every flight and every choice in the hangar or workshop. **A flight itself
  is not saved:** close the page in the air and Continue puts you back in the hangar before takeoff.
- `net.js`, `lobby.js`: the shared room kit.
- Score pad: one line per company, when the bank closes it (a loss) or when it reaches Legend (a win).

## Tests (need Playwright)
```bash
node tests/sim.js 1000          # bot flights: every plane, weather and fault; page errors, bad numbers, landing rate
node tests/airrace.js 64        # a test pilot races the bots: can they be beaten, is it a challenge, does anybody crash unfairly
node tests/smoke.js /tmp/shots  # phone upright, phone sideways, desktop: taps through, with screenshots
node tests/regress-hangar.js    # planes stay yours as wrecks, everything else goes, the jar, the bank
node tests/career.js            # flights to a first bought plane, at two levels of skill
node tests/regress-license.js   # keys, the license kept, pay for each skill, the replacement plane
node tests/regress-ratings.js   # ratings kept, their jobs tied to reputation, skill missions
node tests/regress-rings-everywhere.js # rings on every kind of flight, and what they do to nerves
node tests/regress-activities.js # rings and tanker: what they pay and do
node tests/regress-chutes-aliens.js # parachutes and the saucer
node tests/net-rules.js 2000     # whole online games by random pilots, rules only
node tests/bots.js               # whole games against bots in every world, with no server; a broke company still gets its bill
node tests/world-tests.js        # a test pilot flies the tests in the other worlds; the net; locked fares
node tests/bump.js               # you cannot fly through another plane
node tests/clues.js              # a pilot who only follows the clues lands and hits circles
node tests/worlds.js             # ships, wires, crates, levels, helicopter
node tests/online.js both        # three browsers play online through a pretend server on this machine
node tests/eternal.js           # eternal flight: 36 flights, the hook, both ways to end it, the shared record through a pretend server
node tests/regress-brakes.js     # 60 knots to stopped on the runway in 5 to 7 seconds, every plane
node tests/regress-ghosts.js     # racing your own past flights
node tests/activities.js        # a test pilot flies the rings and catches the tanker
node tests/skills.js            # a test pilot flies every skill mission: possible, but not a giveaway
node tests/cows-rules.js          # They Came for the Cows: every rule in COWS.md, same seed same battle, saved in the middle, bots
node tests/cows.js                # its screens at eight sizes: nothing cut off or covered, no small letters, a heart, a catch, the ground gun, winning, losing
node tests/cows-net.js            # its rooms, on a pretend server: join in the middle, the leader leaves, a sleeping tab, watching, the end
node tests/save-test.js         # kills the page and comes back, damaged save, leaving a flight, score pad
```
There is no `api.js` (the pipeline's standard engine API): this is a real-time flying game with live gusts, not a game of
turns that can be replayed action by action, so the pipeline's **unity** check reports FAIL.
