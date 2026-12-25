# CryoNation (grid)

A game by **Jeremy Mattick**.

You wake from cryo on an ice planet with four other colonists. HALCYON, the ship's mind, says good morning and
promises to keep you safe. Four colony leaders each build a colony on their own 6×6 grid, staff it with
the colonists the AI wakes for you, and climb a tech tree from survival buildings to Tier 3. Every colonist is secretly
on the side of one of four factions (see Beliefs), and that side changes what they do in each building. The more dirty air
(Aether) everybody makes, the harder the Volcano bites. And the AI wants something.

Play alone against three bot leaders, or online: 2 to 4 people in a room, each on their own phone or computer, with
bots in the empty seats. One person creates a room (Play online, then Create a room) and the others join with its
5-letter code or the invite link (`?room=CODE&join=1`); the host starts. Every person gets the same choices a lone
player gets (their own wake line-up, placement, cards, crews, supplies, trades, Volcano choices, secret goal side and votes). The host's screen moves
the bots; if the host goes quiet, the next person's screen takes over. A refresh, or Continue on the start screen,
puts you back in your seat. Leave for good from the menu and a bot takes your seat; if someone goes quiet for a
minute on their move, the others can hand their seat to a bot. The room document holds the full game state, so hiding
is on-screen only, same as the other shelf games: your hand, line-up and plans are never drawn on another screen.
Without the shelf's online settings, rooms work between the tabs of one browser.

This is a prototype built beside the other CryoNation versions. It is not on the shelf.

## Play

Serve `games-src/` and open the game:

```
cd games-src && python3 -m http.server 8822
# then open http://localhost:8822/cryonation-grid/index.html   (options: ?seed=N, ?resume=1)
```

Plays at 1280×800 and on a phone (390×844). The game explains itself as it goes: every move opens with what is
happening, every choice says in a sentence what it does to you and to them, and anything it says has a Why?. Each answer
is one small step, and the button under it is the next question a person would ask, 5 steps at most, down to how you
win. Plain facts have no Why?. There is no pop-up tutorial (a tour is in the menu). Saves after every move.

Each leader starts with 10 people and can have 25: a farmer, one HALCYON adds for its first mission, three the leader picks
from a line-up of six (job and strength on each card; whose side they are on shows when they wake) and five Civilians.
Each track's standing starts at 1, +1 for each of them loyal to it, so the picks sway the round-1 vote without you knowing
how yet. Names are shuffled from a pool of 227 each game.

## The jobs

Miner ⛏, Engineer ⚙, Farmer ❀, Soldier ⛨, Scientist ⚛, and Civilian ☺. A Civilian runs buildings but cannot go on a trip.
They get a job in one of two ways: woken with it (2 metal), or taught by a building, which takes them the round. A building
teaches the jobs it uses, one pupil a round (two with Training manuals); teaching somebody the job they have raises their level,
3 at most.

**Scientists** bring research home from trips that work, 1 each and 2 from level 2: planet research from the Hole, old colony
research from the Wreck, AI research from HALCYON's own trip (◉). Research buys the tech tree in the Build step, three
steps a branch at 1, 2 and 3 (1 less with a staffed Research Lab). The AI branch does for you what HALCYON does: open your own
pods, take more food, lock it out. `X.techs` in data.js.

## A round

1. **Wake.** The pods open: each leader picks who wakes from a line-up two longer than the count (the AI wakes more
   for leaders it likes, and adds its own pick when its mission went out short-handed; those passed over go back to
   sleep and may turn up later). How far the seesaw leans says whether HALCYON will help or bite this round. In rounds 1, 3, 5, 7 and 9 there
   is an election (see Elections). The AI sends the Systems Admin a private order: obey, change it, defy it, or expose it.
2. **Vote.** Each leader is dealt 4 of 48 cards: 24 of one colour and 24 mixed (two places of different colours; whoever
   plays it picks an end, which sets the place and the cube). A card is a vote for a place. Play one face down; when all have
   played, the cards are shown, each pushes the seesaw and drops a cube of its colour in the Volcano, and each hand passes to
   the next leader. Three plays; the last card is thrown out: 12 cubes a round. Nobody is sent yet.
3. **Supplies.** One Supply Czar looks after food and water. They say which places with votes get packs, and how many: a
   pack is 1 food and 1 water and feeds 6 people (5 under Rationing). They lose the seat if the colony ends a round short of
   either one.
4. **The trips.** The Mission Czar sees the votes and the packs and announces up to 3 trips (HALCYON may send one of its
   own). They cannot move packs. A trip to a place that got none may still be announced, and if it fails it is the Mission
   Czar's fault, not the Supply Czar's. If no place got packs, they may send no trips. If more than half of the announced trips fail, the Mission Czar
   loses the seat. A leader who gets none of their votes likes that Czar less.
5. **Who goes where.** In one step, and all leaders at once, everybody places their people: on a trip, in a building, or
   learning a job. Then all is shown together. Each hungry person rolls 4 lower; some hungry is 1 more danger, all hungry is
   2 more and one more hurt. Trips need 2 more on the dice each round after the first.
6. **Results.** Missions roll on the planet map; staffed buildings pay out. A leader's group is as strong as its people:
   1 for a Civilian, 2 for somebody with a job, 3 for the trip's own job. It brings home 1 of each thing for every 4 strength,
   into their stash; the pot gets the rest. The cards' extras, a full success's bonus
   and any find make up to 3 prizes. The strongest group picks first, then the second, and the third takes what is left; the
   fourth gets none. If two went, the first gets two of three; one alone takes all. In a tie the President says who picks first.
7. **Trade.** Each leader may make 2 offers to the others (metal, goods, rare metal, artifacts, blueprints, food, water,
   energy) and take one private deal, with HALCYON or with a rebel. 1 private deal in 3 is found out, and the colony minds.
8. **Build.** Spend metal on the next building in your tech lines and research on the tech tree, open new land, ask the pot
   for metal, or scrap or replace an old building. Then everybody eats and drinks (1 food for every 10 people, 1 water for every 5); shortages are blamed on
   someone.
9. **The Volcano.** The seesaw locks. 2 cubes come out (the rest stay: 100 left after round 10) and name one of 10 events.
   First the Aether bites: mild, hard from 30 Aether on the four grids (×1.5), very hard from 55 (×2). The President picks who
   takes it. Then HALCYON answers the same two cubes, harder the further the seesaw leans to our own way, and the President
   picks who takes that too; if the colony leans on HALCYON by 3 or more it gives a reward instead, 3 metal, to whoever the
   President picks. The next Czars and President are chosen at the start of the next round.

10 rounds. After round 3 each leader picks a side for their secret goal.

Score, after round 10: the 3 colours with the most cubes left in the Volcano pay; the smallest pays nothing (tied
for last: the one with more cubes drawn out is last; still tied, none of them pays). Each paying colour's cubes go
to the 3 leaders who control it most, split 1/2, 1/3, 1/6 (ties: higher standing on that colour's bar, then share).
Control = your people of that faction awake at the end + the buildings one of them runs. Add your secret goal (6
goals, each with HALCYON's side and our own side, 3/6/10 points at its steps). The four standing bars (Zenith, Dusk,
Verdant, Forge) pick the Czars and the President and break ties; they are never points. The tally (cubes in, out and
left per colour, control per leader, which colour is last) is always on screen; the end screen sums each leader line
by line. A save from before this update is retired with a message.

**Beliefs.** Everyone holds four beliefs, 0 to 10, drawn as a shape on a compass (Zenith opposite Verdant, Dusk opposite
Forge). The shape's centroid is where they fall. The nearest arm is their side, and it counts for that colour; the arm on
the other axis is where they lean next. A good trip pulls each of the crew 1 toward the side of who they went with;
after 2 good trips together they are friends, and a friend pulls 2. A pull also takes 1 from the opposite belief. When a
side is hurt, or its leader is cut, blamed or bitten, one person on each grid who leans that way feels sorry and is
pulled 1, once a round. After an accident that is somebody who was on the trip, if one of them leans that way. The accident screen lists
the top 3 reactions to each choice.

**Zealots.** At 5 in a direction a mind is made up for good: that belief never falls and the opposite one stays at 0. A
person can be set in none, one or two directions, and some wake that way (about 70%, 24% and 7%). The screen warns when
someone is one push away. Zealots taint every choice: on a trip each adds 1 at their own side's place and takes 1 off at
the opposite side's; two from opposite sides on one trip always cost 3; they never vote for a leader across the middle;
and whenever their leader helps their side or hurts its opposite they cheer (+1 standing), or the other way round boo (-1).

**Greed.** Each time a Czar or the President uses the seat to help themselves, everybody they put up at the next
vote counts as half a step farther from every voter.

**Advisors.** Tap 💬 for three advisors: how close you are to each seat, why people like or dislike you and what would help, and
what to trade. One of them says a line at the big choices. Tap a number, a standing bar or a Czar's seat for its full sum.

**Distance.** Two people (or leaders) are as many steps apart as the distance between their places on the compass. A
trip's roll changes with the average over every pair who goes, friends counting half: under 2 steps +1, under 4 nothing,
under 6 -1, under 8 -2, then -3. A leader stands at the average of their people. Every choice of who gets hurt shows how
far each leader stands from you, and bots lean toward the far ones.

**Elections**, in rounds 1, 3, 5, 7 and 9. Leaders do not run; their people do. First every leader, all at the same time and unseen, picks
one of their own people for each side they have somebody on: up to 16 in all. The screen shows how strong each one's beliefs are, how many
voters stand near them, and how they did last time. Then everyone awake gives 2 votes to the person running who stands closest to them and 1
to the next closest, by steps to a tenth. The lower half goes out and everyone votes again: 16, 8, 4, 2, 1. A zealot never votes across the
middle. No luck in it: HALCYON breaks every tie (closer to Zenith, then the leader it likes more, then the seat order), and "Check every
vote" lists every count. The winner is President: their side rules, and the leader of the colony they live in passes a law of that side and
does the President's jobs. If the President dies, whoever came next in the vote takes over. Then the country shifts: if the side is new to
power, those who voted for the winner in the final are pulled 1 toward it and its opposite digs in by 1; if it won the last vote too,
everyone who voted against it is pulled 2 away. Checks: `tests/regress-election.js`.

**Where a leader stands** (the average of their people) decides two things. Whoever hands out harm (the Volcano, HALCYON, an accident),
blame or a dark building may only pick from the two leaders farthest from them; the closest is safe. When only one pick is possible it
just happens. A leader is also on a side, the one their average falls in. If they pick somebody of their own side to be hurt, that person
turns to the opposite side, zealot or not; the Volcano and HALCYON hurt that side only when nobody else is left. And a tied Czar seat goes to the leader whose colony stands closest to the President.
Why? on a person tells what moved them and when. Numbers: `X.beliefs` in data.js; checks: `tests/regress-beliefs.js`.

Everything that happens to you is told on screen as it happens, with its reason: standing gained or lost, metal and
goods in or out of your stash (shown in the top bar beside the shared pot), Czar seats won or lost, colonists woken
(or why none woke). The latest lines stay in the short "Latest" list (the You tab on a phone); tap one for the detail.

Every choice carries chips worked out from the rules (standing, metal, the AI, seesaw pushes, grudges, odds, seats).
The Seats box (a tab on a phone) shows next round's Czar seats and the next vote, and moves as you plan. The mood
line shows how the colony feels about HALCYON and what HALCYON will do about it. The Volcano box shows its
cubes by colour, the likeliest pairs at the next draw, and the control tally. Building tiles show output
and upkeep; tap one for its chart.

## Waiting

`tests/waiting.js` counts it (`pipeline/briefs/11-less-waiting.md`). About 77% of the choices in a round are made with every
leader choosing at once: waking, the votes, who goes where, trading, building, blueprints and the secret side. About 14 a round
are made by one leader while the rest watch: picking prizes (4, strongest first), the two Czars' calls, HALCYON's order and its
answer, who gets hurt, and gifts. The test fails if less than 3 in 4 are made at once.

## Files

- `data.js` every number and line of text; `engine.js` the rules (pure, seeded); `bots.js` the bot leaders (in every seat without a person).
- `tell.js` the game explaining itself (pure): what is happening, each chip as a sentence, what a bite or a blame really
  costs, a card's worth to you, the round's recap, and the Why? ladders.
- `ui.js` the screen; `map.js` the planet map; `sound.js` synthesised sound; `save.js`, `net.js`, `config.js` the
  shelf's shared pieces; `api.js` the shelf hook.
- `PROPOSAL.md` and `CHARTS.md` the design; `DECISIONS.md` the calls made on the gaps.
- `lobby.js` the shelf's open-games list on the online setup (rooms waiting for people, and `?room=CODE&join=1`).
- `tests/rules.js` engine checks; `tests/sim.js` bot-only games (`node tests/sim.js --strict`); `tests/nopeek.js` bots
  never read what they cannot see. `tests/regress-scientists.js` jobs, waking and
  learning, needs and supplies, sending without them, the tech tree. Browser tests (need Playwright and the server above on port 8731, or `CG_URL`):
  `tests/smoke.js` whole games by clicking at 1280×800 and 390×844; `tests/save-test.js` pause, save and quit,
  Continue and `?resume=1`; `tests/explain.js` the tour, advice line, cards and checklists; `tests/pacing-test.js`
  rivals shown one beat at a time, Skip ahead, Fast bots; `tests/regress-varied-start.js` the drawn starting crew, standing, names and the round-1 vote over 200 games, and
  the opening's explanation in the browser (`--engine` for the engine part only); `tests/regress-tell-why.js` a whole game checking that every
  change to your standing, stash and Czar seats, and every wake-up, is shown with its reason, plus Scrap, Replace and
  the placement preview; `tests/regress-looks.js` checks what a judge of the pictures found on 2026-12-25 (your own colony always on screen on a phone, the build step, one message at a time, nothing given away before the count, tiles you can read), on a phone and a computer; `tests/regress-people.js` checks that sleepers give nothing away, that everyone you can send is on screen, and drag and drop by finger and mouse; `tests/regress-volcano-look.js` checks the Volcano is drawn, named and filled on every screen; `tests/regress-clarity.js` gives, regard, the seat forecast, wake line-ups, chips (each
  checked against what applying the choice does) and mood cards; `tests/regress-tell-me.js` every Why? ends at how you win, what is told is what happens, nothing hidden leaks,
  and the screens say it (`--engine` for the first part);
  `tests/regress-clarity-ui.js` the same on screen at
  both sizes, and the words on screen per step against `tests/words-baseline.json` (at most 60%; 110% on the steps that say each choice in sentences); `tests/regress-draft.js` the deal,
  passes, crews, shared missions, bots' colours and old saves being retired (`tests/fixtures/`);
  `tests/regress-tower-bag.js` the tower's bag, draws, events, the Aether's bite, HALCYON's answer, choosers and the event card;
  `tests/regress-mine-first.js` the crew's guaranteed share, gives that never take a share, and the chip order; `tests/regress-draft-ui.js` the cards, the tower and the seat marks on screen at both sizes;
  `tests/regress-online.js` 2, 3 and 4 people in online rooms as separate tabs on the local adapter (whole games, no
  peeking, who the game waits on, a refresh, a leaver, an open modal not holding anyone up, the setup and lobby on
  phones, and no screen showing another's secret goal or side) and that one person's game is unchanged (`--engine` for
  the engine part only). The Volcano update: `tests/regress-volcano-round.js` (10 rounds, 12 cubes, the lock, the bite,
  HALCYON's answer), `tests/regress-mixed-cards.js` (the 24 mixed cards, and what a card looks like), `tests/regress-volcano-cards.js` (the 24 of one colour, pools, the prize, base share), `tests/regress-volcano-win.js`
  (control, payout, last colour, goals, scoring, retired saves), `tests/regress-volcano-standing.js` (where standing
  comes from, never points), `tests/regress-volcano-balance.js` (300 games against the balance targets) and
  `tests/regress-volcano-ui.js` (the screen at both sizes, screenshots). `tests/regress-seats.js` (the seat tables, what you need, who leads a side). `tests/regress-supply-czar.js` (one Supply Czar, packs,
  trips with no packs and whose fault), `tests/regress-blame.js` (HALCYON's own trips blame nobody, the seat line gives its reason, packs set out follow the adviser) and `tests/regress-v20.js` (shares, metal, trades, private deals, greed, choosing at once).

**Watching.** Anyone with a room's code can watch, before or after it starts: Watch on the Online page, or the link in the game's menu
(`?room=CODE&watch=1`). A watcher takes no seat, makes no moves and picks whose colony to look at; secrets show at the end.
