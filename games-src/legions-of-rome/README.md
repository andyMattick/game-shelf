# Legions of Rome

A game of Roman civil war, grown from an old board-game idea, for 2 to 6 players: online, on one device, or against bots.
Each player is a Caesar with five generals and a fortified home. March legions, build cities, roads and walls, launch
galleys, sign (and break) treaties, and capture every rival Caesar.

## Files
- `map.js`: the coastlines from Hibernia to Parthia and Aethiopia, 78 provinces and 23 seas, grown from their centres
  over a grid; adjacency and straits. Every war gets its own map (`generate`): about 12 provinces a player, merged from
  the seed, with fair starts (DESIGN.md "Every war its own map"). The old 47-province classic board is gone (Andy,
  Dec 7, 2026): a save or room from before every war had its own map says "This save is from an older version and
  can't be continued" (`LR.isOldSave`, `LR.OLD_SAVE`); tests that need fixed ground use `tests/fixed-map.js` (`mapSpec`).
- `engine.js`: the rules and the bots (pure JS, runs in node). `tests/sim.js` plays all-bot games.
- `help.js`: the game explains itself (pure functions over one seat's view, shared by the UI and the tests): the 💡
  advice line, the bots' intents, status lines, checklists for blocked actions, march choices
  and the guided tour's steps.
- `tell.js`: what each choice does to you before you pick (points, place, talents, odds), the recap since your last turn,
  and every "Why?" (pure functions over one seat's view; see "Every choice says what it does to you").
- `render3d.js`: the board in real 3D and all animation (the replay of the fx queue, the camera, taps, labels and
  plates); drag to turn and tilt it. It draws the map itself with WebGL 1 (the classic 3D board), or hands each frame's
  scene to `view3d.js`.
- `view3d.js` + `babylon.js`: the 3D map on Babylon.js 9.38.1 (Apache License 2.0, unmodified): real lights and shadow
  maps. The default map; loaded only when a war starts with it chosen (Menu > Map). See "The Babylon map" below.
- `arena3d.js`: the battle arena: land battles fought out on a 3D battlefield (drawn on the same canvas with
  render3d.js's model kit).
  `render.js` + `art.js`: the painted 2.5D board, kept as the fallback when a device has no WebGL (`art.js` also
  paints the HUD icons).
- `save.js` (shared kit): pause, save and come back. Games against bots and on one device save after every move;
  online rooms go on the Continue list, and a pause stops everyone in the room until someone resumes.
- `ui.js`, `index.html`: setup, online rooms (`net.js`, `lobby.js`), the move / battle / buy tablet, diplomacy.
- `olympics.js`: the four Olympic events (javelin, chariot race, target shoot, archery) on a 2D canvas colosseum, all
  art in code; touch, mouse and keyboard. The rules of the Games are in `engine.js`.

## Rules (the classic game)
- **The map:** every war draws its own map from its seed: about 12 provinces a player (24 for two, 72 for six), made
  by merging neighbouring provinces into bigger ones ("Gallia (Narbonensis + Aquitania)", "Gallia" on the board), so no
  two wars look alike and a replay from the seed is exact. Starting homes come from the seed too, checked for fairness
  (DESIGN.md "Every war its own map").
- **Setup:** each Caesar starts with 5 generals, 3 infantry, 1 cavalry, 12 talents and a walled city at home. Turn
  order follows the seats; each seat keeps its colour.
- **Turn:** march, battles, conquest, tribute, buy. Units only move with a leader. Infantry and catapults go 1
  province, cavalry-only legions and lone leaders 2, any distance along your own roads, and up to two seas with a
  galley. Galleys are needed for Baetica–Tingitana, Sardinia–Corsica, Thracia–Asia/Bithynia and the islands off Asia
  (Lesbos, Rhodus); Sicilia–Neapolis and Euboea–Attica are crossed on foot.
- **Muster:** each leader keeps his own army (up to 7) between turns. Tap a camp or its 🪧 signpost to open the muster
  screen, move troops between the unattached pool and each leader with + and −, then March. Drag a camp to march it.
  While someone else is on turn you can muster too, plan your marches and send envoys (see Waiting).
- **Legions:** each leader leads one legion of up to 7 units. Troops may be left behind without a leader: they
  can't march and fight at -1 (an own walled city counts as a leader). **Regiment bonus:** infantry, cavalry and catapults
  fighting together are +1.
- **Battle:** each round the attacker, then the defender, rolls one die at the best enemy target: 4+ infantry,
  5+ cavalry, 6+ catapult, 3+ galley. Each catapult, and a defender's walls, is +1 (the sides cancel). The attacker may
  retreat after a round. A wiped-out side's leaders are captured; a captured Caesar's whole empire goes to the captor.
- **Tribute:** province values (3, 6 or 9; a merged province pays the sum) plus 6 a city, collected only while you
  hold your home. Inflation doubles prices once anyone's tribute reaches 110, triples them at 210. Prices: infantry 9,
  cavalry 24, catapult 36, galley 22, city 32, walls 24, roads free.
- **Buying at any city** (Andy, Dec 7, 2026; every game): infantry, cavalry and catapults muster at home or in any city
  of yours you pick in the shop ("Muster in"), not one under siege or with enemy troops in it, and can join a general
  standing there at once; galleys launch next to any city of yours. Bots pick the city by personality (home when it is
  threatened; the cautious their most threatened city; the bold the city with a general nearest an enemy; the others
  where a general stands). DESIGN.md "Bought troops go to any city".

## Updates (optional, chosen on the title screen)
- **How the war ends**: *Last Caesar* (the fight to the end, won only by capture; the 60-round safety net scored on
  points is a backstop the bots are tuned to stay well clear of: DESIGN.md "How the war ends, Dec 7"), or a
  **war of 3, 5 or 8 years** (5 by default; 4 rounds a year) won on victory points. This replaces the old 20-round
  "short war" switch: an old saved choice or saved game with it becomes a 5-year war.
- **Weather** (on): each round is a season. Storms close seas to sailing; snow, mud and sandstorms end a march on
  entering and limit a march that starts in them to 1 province; attackers in snow roll at -1.
- **Arena battles** (on): land battles move to a battlefield (below). Each player can switch back to the map battle
  view in the menu (☰ > Battle view), remembered on the device.
- **Big battles** (every unit rolls), **rich start** (90 talents, 5 infantry and 2 cavalry), **no inflation**.
- **Olympics** (on): every 4 years from year 4 the war stops for the Games, with a truce around them (below).

## A war of N years: victory points
Andy (Nov 29): "an X-years and the game ends option with victory points, cities, walls, generals, territories, etc."
When the last round of the last year ends, the most points wins; capturing every rival Caesar still wins at once.
Points are public and counted live: a 🏆 chip in the top bar (your points and place; tap it for the scoreboard
sheet), a standings list above the chronicle on wide screens, and at the end a table per category with who won and
on what. They're explained in How to play and the ❓ Key.

| Category | Points |
|---|---|
| Provinces | 1 for every 3 talents of tribute a province pays (1, 2 or 3 a base province; a merged one pays the sum) |
| Cities | 2 each |
| Walls | 2 for each walled city |
| Roads | 1 each (both ends still yours) |
| Generals alive | 2 each |
| Home held | 10 |
| Rival Caesars captured | 16 each |
| Triumphs (battles won, attacking or defending) | 4 each |
| Galleys | 2 each |
| Treasury | 1 per 25 talents |
| Oathbreaker at the end | -6 |

Ties go to more land (by tribute), then the treasury, then generals, then the Caesar later in the turn order. The
engine's `LR.points(st, pid)` and `LR.standings(st)` compute them; `st.final` keeps the end table.
**Bots in the last year** play for points by personality (`LATE` in engine.js: how much slimmer the odds they'll attack
at, and how keen they are to buy points): targets are scored by the points they carry, and they buy cities, walls and
galleys instead of troops; on their very last turn they buy only points. They only use what every player can see.
Tuned with `tests/sim.js` (triumphs were added because without them the Builder ran away with it).

## The battle arena
Andy (Nov 29): "give the option to move the battles to the arena. it should feel big and personal. just rolling and
people disappearing is missing the point."
When a land battle starts, the map shows "Battle!" over the province, then the view moves to a battlefield that looks
like it: grass (autumn-brown, frosted in winter), snow when it's snowing, desert sand and palms, mud in the rain, hills
in the high provinces, and the town with its walls and flags when the province has a city. The sky follows the season
and weather. The two armies stand in ranks: each unit is a block (six legionaries with shields in the Caesar's colour,
three horsemen, a catapult and its crew) with its own signum standard; leaders on horseback with their standards
behind the lines. Plates name each side ("Marcus' legion · attacks", what it has, who leads it) with plaques for
catapults +N, regiment +1, walls +1, snow −1, leaderless, oathbreaker and the net bonus to every roll.
Each round reads as a moment, about a second a beat: the roller's die lands big in the caption with what it needs and
what it's aimed at (the target glows red, the striker gold); then the strike (a cavalry charge, a volley of pila or a
catapult stone); then a hit breaks the unit (men fall, its signum drops, the rest run, the ranks close up and reserves
march forward, the camera leans in) or a miss bounces off ("Miss: the shields hold"). The win (standards raised, the
army cheers), a retreat (the legion turns and leaves the field), a captured general and a captured Caesar (gold rays)
each get their own beat; then it fades back to the map. Sounds: hooves, volley, catapult thump, clash, falling men,
cheering (sound.js).
Your orders (Fight a round, Fight to the end, Retreat, and where to fall back) are big buttons under the arena. Drag
to turn it, 🎯 on the rail resets the view; the camera fits both armies inside the space left by the caption, the plates
and the rail. Tap to finish a beat, Skip for the rest; with Fast bots on, battles between two other Caesars stay on the
map. Everything is replayed from the game's fx queue, so every screen in a room sees the same battle. Sea battles keep
the map view. The 2D board (no WebGL) keeps the map battle view. One merged mesh per unit block (a battle is a few
dozen draw calls); only a broken unit's men are drawn one by one.

## Treaties
Offer a rival peace for 1 or 2 years. Partners may not march into each other's land or armies or sail into each
other's galleys. Breaking a treaty is allowed but harsh: the breaker's whole treasury goes to the victim, and for two
years the breaker is an oathbreaker (tribute halved, every enemy fights them at +1, no treaties).

## Waiting (less waiting, Dec 4, 2026)
Andy: "speeding up gameplay, not by fast forwarding through events, but consolidating the amount of time when 1 person
is moving and everyone else is watching." (Pipeline brief 11, the Tempo reviewer.)

**Measured** with `node tests/waiting.js 30`: 30 all-bot wars at each size (a war of 5 years), every seat, every action
logged with whose it is and its step; for each waiting seat `LR.check` is asked about every action type it could send.
Seconds are at the default pacing (Fast bots off, arena battles on), from the beat lengths in render3d.js and
arena3d.js plus the bots' 0.22 s pause. "Before" is the engine as it was this morning (`node tests/waiting.js 30 <old copy>`),
which already let you muster while someone else bought.

| Players | Others act (per seat, a war) | No legal action: share of their time (of their actions) | Longest wait, median seat (worst) | Where the waits fell | Own decisions you can now make while waiting |
|---|---|---|---|---|---|
| 2 | 5.3 min | before **75%** (47%) → after **0%** (0%) | before 7 actions, **33 s** (91 s) → after **0 s** | marches 87%, battles 13% | before 0% → after **42%** |
| 4 | 16.4 min | before **80%** (46%) → after **0%** (0%) | before 6 actions, **87 s** (166 s) → after **0 s** | marches 64%, battles 36% | before 0% → after **41%** |
| 6 | 25.5 min | before **81%** (45%) → after **0%** (0%) | before 6 actions, **106 s** (192 s) → after **0 s** | marches 56%, battles 44% | before 0% → after **39%** |

Read it honestly: the others' turns take exactly as long as before (nothing is skipped or sped up; the bots' pick → aim
→ march beats and the arena are untouched, and the 300-game sim gives the same results to the last digit). What changed
is that a waiting player always has something real to do, and the biggest part of their own turn, every march (about
40% of their decisions; buying stays in turn), can be decided while the others move. Online that makes each person's
own turn, which is what everyone else waits through, that much shorter.

**What you can do while you wait** (the dock says "While you wait:" with three buttons, during the bots' beats too, and
the 💡 line says it):
- **🗺️ Plan marches.** Tap a camp, then where it goes; each plan shows as a numbered dashed arrow in your colour and in a
  list (✕ drops one). When your turn starts, the banner and the dock say "▶ March them": one tap sends them one after
  another, each checked again by `LR.check` and played out as a normal march; a plan that's no longer possible is
  skipped with the reason. *Fair:* plans are kept on your device only (`lr:plans`), never in the shared state, so nobody,
  and no bot, can see them; they reach the engine only as ordinary `move` actions on your own turn. `LR.planReach` reads
  a projection of the board and changes nothing.
- **⚙️ Muster** your camps at any point of someone else's turn (engine: the named rule `early` in `check`; it used to be
  only while they bought). *Fair:* which of your leaders leads which of your troops only matters when you march, and
  battles count every soldier in the province, so the player on turn has exactly the same choices; not in a province
  where a battle is being fought.
- **🕊️ Envoys:** offer peace (1 or 2 years) to a rival who is also waiting (engine: the named rule `envoyOut`). *Fair:*
  never to the player on turn (a treaty would change what they may attack), no ransoms or buying generals and no
  prisoners in the terms out of turn (a freed or bought general would appear on the board mid-turn); one envoy a rival a
  round as before. Offers to you can be answered while you wait; on one device with one person they now pop up when
  they arrive instead of waiting for your turn.
- Every out-of-turn action is counted apart (`st.ov`): `LR.turnV(st)` = `st.v - st.ov` is the turn's own version, which
  they never change. The bots' per-action whim reads it, so a waiting player's muster can't nudge what a bot buys.

**Online:** two people can now act at once. Writes stay compare-and-set on the room (net.js); `commit` in ui.js builds on
a newer room only when that's safe: when only waiting players acted since (same `LR.turnV`), or when the action is a
waiting player's own (it goes in if `LR.check` still allows it on the newest state). Anything else lost the race and
says so: "Someone else moved first. Look at the board and try again."

**Weighed and left out:**
- *Everyone buys at once at the end of a round.* Rejected: buying right after your own tribute and battles is how you
  answer what just happened (troops where you were hit, walls where you're threatened), inflation is triggered turn by
  turn, and new troops at home change the next attacker's odds, so one player's buys are not independent of another's.
  It would change the war's feel and the turn order Andy wants kept.
- *Buying out of turn, or answering a deal for generals mid-turn.* Rejected: troops, gold and leaders appearing during
  someone else's turn change what they can attack and what they win.
- *Faster bots or shorter beats.* Not this role's tool (the brief); Fast bots stays the player's own switch, off by default.
- *A queued shopping list for your buy step.* Left for next week: ×1/×3/×5/Max and "new troops join" already fold the
  buy into a few taps, and what to buy depends on what your own marches and battles just did.

**Left for next week:** the 2D fallback board (no WebGL) highlights where a planned legion can go but doesn't draw the
plan arrows (the dock's list shows them); an open Diplomacy sheet isn't redrawn when the turn passes (an offer to the
new player on turn is refused with the reason); plans are per device, so online they don't follow you to another screen.

## Simultaneous orders (setup option, Dec 5, 2026)
Off by default. With it on, every Caesar acts at once each round: tribute, a diplomacy round of secret offers answered
agree or disagree (first since Dec 5, 2026: "we added the negotiation phase before mercenary"; it used to come after
the battles), a secret buy (with sealed bids for mercenaries), secret orders, then every march is revealed and moves
together, then the battles (in first-player-token order; the winner may ⭐ promote a soldier). Andy's own collision
rules: the parting shot, swaps (fight one round, then fight or retreat in secret), ambush on the road for two-step
marches, holding firm, reinforcements, and fight to the death when there is nowhere to run. Optional **Sieges** (cities:
defenders fire first, attackers may dig in; in normal turns too, see below) and a **timer** on the last one deciding (Off, 30, 60, 90 s). The full rule
list, each sentence naming its rule in `engine.js`, is in DESIGN.md, "Simultaneous orders". Tests: `tests/simul.js`,
`tests/browser-simul.js`, and `node tests/sim.js 300 '{"simul":true}'`.

## Andy's rule changes of Dec 5, 2026 (later the same day)
The words, the defaults and what is flagged for Andy are in DESIGN.md; each rule names its function in `engine.js`.
- **Promotions come only from battles you win** (replaced on Dec 6 by promotion by experience, below). ⭐
  Promote left the shop. The winner of a land battle may pay a general's price to make one surviving infantry there a
  general: a ⭐ button in the dock until the turn in progress ends (the defender who wins gets it too), or a choice
  right after the battle in simultaneous orders. Bots decide at once.
- **Simultaneous orders: diplomacy comes before the buy** (`simDiplomacy`), in every round including the first.
- **📣 Offer to the table** (`tableOffer`, `tableAccept`, `tableTie`, `tableDefer`, `tableLapse`; both modes): anyone
  may post one open offer at any time (a trade, peace, a ransom, a general for sale); the first to accept gets it. In
  a secret phase of simultaneous orders acceptances are settled when the phase ends, by the token. Trades apply at
  once; peace and generals at the end of the turn in progress (or with the next diplomacy round). Offers lapse with the
  round. Online it goes through the room's compare-and-set like every action, with its own retry message.
- **Sieges work in normal turns** (`LR.SIEGE_TURN_RULES`): with Sieges on, a city its owner defends is attacked only by
  siege in both modes. In normal turns: Fight an exchange (defenders first), ⚔ Storm it, ⛏️ Dig in or Retreat; a dug-in
  siege goes on in the attacker's next turn. With Sieges off both modes are as before.
- **Resources:** mines with no workers give nothing; wooden and stone walls; a city's share of the store goes to its
  captor; loot is carried by workers, 10 each; the surveyor's survey is a roll that gets likelier after each miss.
- **The plain game changed** (every option off): bots used to promote leaderless camps while buying, and now promote
  only after a win; they also post and take table offers. `node tests/sim.js 300` now prints "battles/game 19.7 caesars captured 240 inflations 474" (errors 0). Check of the rest of the engine: the old engine with only the bots' buy-step Promote taken out, and the new engine with bots that never promote and never use the table, print the same output to the byte ("battles/game 19.8 caesars captured 236 inflations 469").
  The old line was "battles/game 22.7 caesars captured 235 inflations 477".
- Tests: `tests/rules-dec5.js` (sieges in normal turns, table offers), `tests/simul.js` (promotions, the round order),
  `tests/resources.js` (walls, the city share, miner loot, the surveyor), `tests/browser-dec5.js` (the screens, with
  shots `res-walls`, `res-survey`, `res-loot`, `siege-normal`, `promote-after-battle`, `table-offer`).

## Andy's rule changes of Dec 6, 2026
The words, the defaults and what is flagged for Andy are in DESIGN.md ("Deeper sieges", "Promotion by experience",
"Wood and stone balance"); each rule names its function in `engine.js` (`LR.DEC6_RULES`).
- **Deeper sieges** (part of the Sieges option, both modes; Andy's later rulings the same day): a city has up to
  **3 walls**, each bought as one more layer, in any mix of **three kinds**: a **palisade** (2 wood; catapults hit it on
  4+), a **rampart** (1 wood + 1 stone; 5+) and a **stone wall** (2 stone; 6). Prices follow the resource scheme: bases
  20, 30 and 40 talents, twice that without the wood or stone, half with all of it. With Resources off there is one
  kind, the wall, 24 talents, hit on 5+. **Catapults go first**: while a wall stands, all the besiegers' catapults
  together roll **one die** each exchange at the outermost wall; each catapult beyond the first takes 1 off the number
  needed, and so does a sapper or an engineer, never below 2. **One hit breaks a wall.** The defenders shoot every
  exchange. No repair, no walls bought for a city under siege; with every wall down the city is stormed as before.
  Without catapults there is no storming while a wall stands. With Sieges on, walls are no longer a +1 / +2 in the dice.
  On screen: the walls as 🧱 chips in the siege panel (kind, number needed, outermost marked) with the catapults' one
  die, the city card, a greyed ⚔ Storm without catapults, banners when a wall falls, the 💡 line, the shop and the ❓ Key.
- **Dig in seals the city** (both modes): its mine stops, nothing unloads, and nobody sends troops into it. To relieve
  it, its owner attacks the besiegers, who fire first (the defender's roll); only the relief column fights. This
  replaces the old "one roll and in". Banners: "⛏️ The city is sealed" and "🛡️ Relief attack: the besiegers fire first".
- **Promotion, counted per Caesar** (every game, bots and people): each Caesar counts the land battles he wins with
  any army (not sea battles, nor the road clash of armies swapping places). At his **5th**, he may promote one infantry
  from any army of his that won this turn (simultaneous orders: this round, a secret choice; the timer promotes at the
  last win) to a free named general there, or decline; either way the count restarts at 0. With 9 generals, or no
  infantry among the winners, there is no offer and the count restarts. Shown as "⭐ 3/5" by each name and "Victories
  ⭐ 3/5" in the top bar. The per-army count of the morning (its merge and split rules, the army card's badge) is gone.
- **The Wall (Fabius)** with Sieges on: layered walls early at home and in threatened cities, a siege train of
  catapults, sieges of walled cities when he has catapults, relief for his own besieged cities (bot choices only).
- **Wood and stone balance:** mines dig **every other round** (the even rounds), so bots spend most of what they dig
  instead of piling it up. The numbers are below.
- Tests: `tests/rules-dec6.js` (every rule of the day on boards laid out by hand, both modes), `tests/simul.js` and
  `tests/rules-dec5.js` (updated), `tests/browser-dec6.js` (the screens; shots `walls-three-types`, `siege-oneroll`,
  `siege-nocats-phone`, `siege-sealed`, `siege-relief`, `promote-choice`, `promote-veteran`).

**Sims after Andy's rule changes of Dec 6, 2026** (300 all-bot games each, 2 to 6 players, to the last Caesar with
the 60-round safety net; `node tests/sim.js 100 '<options>' 0|100|200`; every run 0 errors). "Before" is the Dec 5
row above (or, for Resources + Sieges, the same three chunks on the engine as it was this morning). `tests/sim.js` now
also prints sieges, catapult volleys at walls, walls broken and built, victories and promotions a game, and wood and
stone dug against spent.

| Run | Ended by capture | Actions a game | Battles a game | Caesars captured | Sieges a game | Walls broken a game | Promotions a game | Win rate by personality | Spent of what was dug; left a Caesar |
|---|---|---|---|---|---|---|---|---|---|
| Every option off, before | 18 | 1326 | 19.7 | 240 | | | about 0 (paid) | builder 33, conqueror 34, horselord 11, just 31, navigator 23, serpent 25, vulture 26, wall 15 | |
| Every option off, **now** | 18 | 1336 | 19.8 | 225 | | | 0.74 (free) | builder 32, conqueror 35, horselord 13, just 35, navigator 22, serpent 23, vulture 26, wall 12 | |
| Resources, before | 28 | 1883 | 19.4 | 196 | | | | builder 26, conqueror 36, horselord 16, just 26, navigator 29, serpent 21, vulture 29, wall 16 | left 116 |
| Resources, **now** | 23 | 1830 | 20.2 | 231 | | | 0.67 | builder 26, conqueror 33, horselord 17, just 25, navigator 31, serpent 26, vulture 31, wall 11 | 66%; 43 |
| Sieges, before | 16 | 1347 | 22.3 | 201 | about 5 | | | builder 31, conqueror 34, horselord 13, just 31, navigator 28, serpent 19, vulture 28, wall 14 | |
| Sieges, **now** | 19 | 1306 | 21.8 | 252 | 3.9 | 1.57 | 0.75 | builder 27, conqueror 33, horselord 22, just 31, navigator 25, serpent 18, vulture 35, wall 8 | |
| Resources + Sieges, before | 30 | 1902 | 22.6 | 192 | 3.7 | | about 0 | builder 25, conqueror 35, horselord 19, just 28, navigator 29, serpent 23, vulture 31, wall 10 | 50%; 114 |
| Resources + Sieges, **now** | 23 | 1832 | 21.9 | 201 | 3.3 | 1.50 | 0.74 | builder 24, conqueror 39, horselord 22, just 30, navigator 25, serpent 26, vulture 26, wall 9 | **78%; 23** |
| Simultaneous + Resources + Sieges, before | 29 | 2492 | 25.5 | 219 | 4.7 | | about 0 | builder 23, conqueror 29, horselord 19, just 23, navigator 31, serpent 26, vulture 26, wall 24 | 50%; 74 |
| Simultaneous + Resources + Sieges, **now** | 23 | 2454 | 25.8 | 218 | 4.0 | 1.54 | 0.37 | builder 22, conqueror 30, horselord 25, just 24, navigator 24, serpent 29, vulture 33, wall 16 | **76%; 20** |

What moved, and why:
- **Every option off**: the only rule that changed is promotion. Bots almost never paid for the Dec 5 offer; now an
  army's 5th victory makes a general for free, about 0.74 a game. Each free general changes which camps can march, so
  from the first one on it is a different war with a different dice stream; the totals barely move (battles 19.7 to
  19.8, inflations 474 to 461, Caesars captured 240 to 225, a small drop).
- **Sieges**: fewer sieges (about 5 to 3.9 a game, 3.3 with Resources) because bots no longer march a legion without
  catapults at a defended walled city; about 1.5 walls are broken a game. Bots build 59 walls a game with Resources and
  Sieges on (82 before the mines slowed down) and about 9.5 without Resources. The Wall (Fabius) wins less with
  Sieges on (8 to 9%): his walls are no longer a +2 in the dice.
- **Promotions**: 0.74 a game in normal turns, 0.37 in simultaneous orders.
  Five wins by one army is rare; see DESIGN.md for the question to Andy.
- **Wood and stone**: mines now dig every other round; bots spend 78% (normal) and 76% (simultaneous) of what they dig
  and end with about 23 and 20 a Caesar (it was 50% and 114 or 74). The full before and after are in DESIGN.md, "Wood
  and stone balance". Resources without Sieges spends 66% and leaves 43 (fewer walls to build without layers).

**Sims after Andy's later rulings of Dec 6, 2026** (three wall types, sealed cities and relief attacks, promotion
counted per Caesar, the Wall retuned; 300 all-bot games each, `node tests/sim.js 100 '<options>' 0|100|200`, 0 errors
in every run). "Exchanges a wall" is catapult volleys at walls divided by walls broken (the defenders shoot the
catapults too, so it runs a little above 1 / chance of a hit).

| Run | Battles a game | Sieges a game | Digs-in a game | Relief attacks | Walls broken a game | Exchanges a wall | Promotions a game | Win rate by personality | Wood and stone |
|---|---|---|---|---|---|---|---|---|---|
| Every option off | 20.4 | | | | | | 1.57 (0.40 declined, 0.62 no offer) | builder 32, conqueror 38, horselord 11, just 27, navigator 29, serpent 25, vulture 23, wall 12 | |
| Sieges | 22.7 | 4.65 | 2.61 | 0.15 | 2.37 | 2.16 (1 catapult 3.35, 2: 1.97, 3+: 1.47) | 1.36 | builder 27, conqueror 24, horselord 24, just 29, navigator 25, serpent 26, vulture 30, **wall 14** | |
| Resources + Sieges | 25.6 | 4.00 | 2.59 | 0.15 | 4.79 | 1.80 (1: 2.74, 2: 1.85, 3+: 1.28) | 1.91 | builder 25, conqueror 28, horselord 24, just 32, navigator 25, serpent 20, vulture 27, **wall 19** | dug 633 (wood 310, stone 323), spent 448 (wood 179, stone 269): 71%; 37 left a Caesar |
| Simultaneous + Resources + Sieges | 26.1 | 4.71 | 2.83 | 0.76 | 4.39 | 1.79 (1: 2.71, 2: 1.71, 3+: 1.22) | 1.62 | builder 22, conqueror 34, horselord 22, just 27, navigator 19, serpent 26, vulture 30, **wall 18** | dug 504 (wood 248, stone 256), spent 354 (wood 149, stone 205): 70%; 26 left a Caesar |

By wall kind (Resources + Sieges, normal turns; 1 / 2 / 3+ catapults): palisade 1.96 / 1.52 / 1.23, stone wall 5.32 /
3.00 / 1.47 (bots build few ramparts: 0.7 a game, against 62 palisades and 19 stone walls). Bots build more walls than
this morning (81 a game against 59), but a wall now takes only its recipe (2 wood or 2 stone; a wooden wall used to
take up to 4 wood), so they spend 71% of what they dig (70% in simultaneous orders) and keep about 37 a Caesar (26),
against 78% and 23 this morning: still inside Andy's 70 to 90% and under 50, but near the edge (a question for Andy).

## Andy's rule changes of Dec 7, 2026
The words, the defaults and what is flagged for Andy are in DESIGN.md ("Dec 7, 2026"); each rule names its function in
`engine.js` (`LR.DEC7_RULES`).
- **🍞 Short rations** (Sieges on): from the 4th turn of a dug-in siege the trapped defenders roll 1 die, 1 more each
  turn after; each 6 loses a unit, infantry first. Banner "🍞 Short rations", the city's card, 🍞 on the map.
- **🏳️ Siege terms** (Sieges on): the besieged Caesar offers talents, wood, stone, prisoners and a general (🤝 Deals; in
  simultaneous orders the diplomacy round). Accepted: the besiegers march out with no parting shot and the two keep a
  **🤝 ceasefire** for 2 rounds (a peace nobody can break). Bots offer and answer terms by what the siege is worth.
- **Relief by anyone** (changes Dec 6): any Caesar may attack the besiegers of a sealed city (they fire first); a relief
  that breaks the siege brings a ceasefire on every side in it for 2 rounds; nobody's troops join the sealed city.
- **🚶 Desertion** (every game): an army more than 2 provinces from every city of its owner counts its turns away; after 3
  it rolls 1 die, 1 more each turn after, each 6 a deserter (infantry first); back in range the count is 0; each level of
  its best general above 1 adds a province; garrisons in cities never roll. Banner, army card, 🚶 on the map.
- **⭐ Generals level up** (every game): each general counts the battles won by his army: 1, 2, 3, 4 wins a step, 10 to a
  **🦸 hero** (level 5). Level 3: +1 on the army's first roll; level 4: one reroll a battle. Generals who join one army each
  keep their own level and wins, heroes too (`genKeep`, Andy, Dec 7, later; was the average, and before that "the
  lower level"). **A peace that runs out** with both armies in one province separates them like the end of a
  ceasefire (`peaceOut`, Andy, Dec 7, both modes).
  Heroes are captured like generals, with their army or alone (Andy, Dec 7; were "never captured"), keep their level
  while held and are ransomed or traded at about twice a general (`LR.genWorth`); they fight alone as 2 infantry and can
  be bought (🦸 Hero in the shop, twice a general). `LR.awardHero` gives the Olympics' hero. The
  Caesar's "every 5 victories, a new general" stays. Stars on the army card and the map (★n by the army), "🦸 Hero!".
- Tests: `tests/rules-dec7.js` (every rule, both modes), `tests/rules-dec5.js` and `tests/rules-dec6.js` (the third
  Caesar's march into a besieged province is now allowed, as a relief), `tests/browser-dec7.js` (desktop and phone,
  Babylon; shots `dec7-rations`, `dec7-siege-terms`, `dec7-siege-terms-accepted`, `dec7-desertion`, `dec7-general-stars`,
  `dec7-hero`, `dec7-phone`).

**Sims after Andy's rule changes of Dec 7, 2026** (300 all-bot games each, `node tests/sim.js 100 '<options>' 0|100|200`,
2 to 6 players, **0 errors in every run**; the games run to the last Caesar or the 60-round safety net, median 61 rounds
in every run, as before). Per game; win rate is wins / games played (none above 40% or below 8%).

| Run | Battles | Sieges (digs-in) | Rations: rolls / units lost | Desertion: rolls / units lost | Terms answered (accepted) | Ceasefires | Reliefs (by a third Caesar) | Level-ups / merges | Heroes (bought / earned) | Generals at the end, level 1 / 2 / 3 / 4 / 5 | Win rate by personality |
|---|---|---|---|---|---|---|---|---|---|---|---|
| Every option off | 22.5 | | | 13.9 / 9.5 | | | | 21.2 / 9.3 | 0.97 (0.96 / 0.01) | 10.0 / 11.8 / 1.4 / 0.08 / 0.96 | builder 34, conqueror 30, horselord 20, just 27, navigator 28, serpent 17, vulture 27, wall 15 |
| Sieges | 26.2 | 5.24 (3.22) | 1.33 / 1.05 | 14.0 / 9.1 | 0.83 (0.26) | 0.38 | 0.13 (0.01) | 21.4 / 9.0 | 0.81 (0.80 / 0.01) | 9.3 / 12.2 / 1.3 / 0.07 / 0.80 | builder 34, conqueror 29, horselord 20, just 23, navigator 21, serpent 19, vulture 32, wall 22 |
| Resources + Sieges | 27.3 | 4.55 (2.12) | 0.44 / 0.22 | 15.6 / 9.3 | 0.70 (0.53) | 0.64 | 0.12 (0.03) | 23.5 / 10.0 | 0.68 (0.67 / 0.01) | 8.8 / 12.7 / 1.3 / 0.07 / 0.68 | builder 22, conqueror 34, horselord 22, just 27, navigator 30, serpent 18, vulture 27, wall 19 |
| Simultaneous + Resources + Sieges | 27.3 | 5.21 (2.60) | 0.34 / 0.18 | 17.2 / 9.8 | 0.85 (0.61) | 0.98 | 0.56 (0.02) | 22.9 / 7.7 | 0.63 (0.63 / 0.00) | 8.6 / 12.4 / 1.2 / 0.04 / 0.63 | builder 23, conqueror 33, horselord 14, just 30, navigator 29, serpent 28, vulture 23, wall 21 |

Generals rarely climb past level 3 by fighting: about 9 merges a game send them back to the lower level, so the heroes
on the board are nearly all bought (a question for Andy).

**After merging by the average and captured heroes (Andy, Dec 7)** (300 games each, per game): every option off, generals at
the end 9.8 / 11.8 / 1.3 / 0.11 / 0.86 (levels 1-5), heroes 0.96 (bought 0.95, earned 0.01), heroes captured 0.08 and
ransomed 0.07, merges 9.0 (a hero merged below 5: 0.09), 0 errors; win rates builder 33, conqueror 29, horselord 18,
just 32, navigator 23, serpent 17, vulture 28, wall 18. Resources + Sieges: 9.2 / 12.0 / 1.3 / 0.06 / 0.61, heroes 0.70
(all bought), captured 0.02, ransomed 0.02, merges 10.2; builder 21, conqueror 31, horselord 23, just 29, navigator 23,
serpent 16, vulture 35, wall 19; 1 error in 300, the known "two armies share a province after a peace runs out" check
(game 143; seen in earlier runs before this change). Rounding down keeps most merges (a level 1 and a level 2) at 1. Bots relieve someone else's siege rarely (a column clearly
stronger than the besiegers next door is uncommon). Found by the sims and fixed: a third army sharing a province under a
ceasefire is fought next by the Caesar on turn; and no recruits muster at a home where enemy troops stand with no siege
(the garrison broke out while a relief column fell back).

## Andy's decisions of Dec 7, 2026 (after the new map)
- Map fairness approved: starts 4 apart at 5 and 6 players, 25% tribute fairness at 6 (Andy, Dec 7).
- **A last-Caesar war must end by capture**; a war of N years still ends on points. The bots were tuned for it (bot
  choices only: joint attacks, "war fever" in last-Caesar wars, galleys carrying stranded legions across the sea,
  generals fetching leaderless troops). A rising-inflation squeeze was tried and changed nothing, so none ships.
  DESIGN.md "How the war ends, Dec 7".
- The classic map and old saves are gone (see Files); Olympics are one throw per event (see the Olympics); the victory
  points text says 1 per 3 talents.

**Sims after these changes** (300 all-bot games each, 2 to 6 players, `node tests/sim.js 100 '<options>' 0|100|200`,
0 errors in every run; before: the 300-game runs on the same seeds just before the changes):
| Options | Ended by capture | Rounds (median) | Battles a war | Win rates by personality |
|---|---|---|---|---|
| all off, a war of 5 years | 26 of 300 (was 3) | 21 | 12.4 (was 9.4) | builder 37, conqueror 27, horselord 20, just 32, navigator 21, serpent 18, vulture 25, wall 20 |
| all off, last Caesar | 239 of 300, **80%** (was 14, 5%) | **35** (was 61) | 33.7 (was 14.4) | builder 26, conqueror 25, horselord 14, just 38, navigator 22, serpent 22, vulture 23, wall 29 |
| Olympics + Resources + Sieges, simultaneous, last Caesar | 213 of 300, 71% (was 22, 7%) | 47 (was 61) | 33.3 (was 15.6) | builder 20, conqueror 21, horselord 30, just 29, navigator 23, serpent 26, vulture 29, wall 23 |

## The Olympics (setup option, Dec 7, 2026)
Andy's design; the rules, his defaults and ours (all flagged) are in DESIGN.md ("The Olympics"), each naming its function
in `engine.js` (`LR.OLY_RULES`).
- **When**: at the start of year 4, 8, 12... (rounds 13, 29, 45), before anything else in the round, in both modes. On
  by default in setup; a war without the option (old saves, the sims) is unchanged to the last digit.
- **Around them** (Andy, Dec 7, later): a countdown from 3 rounds before ("🏟️ The Olympics in 3 rounds", 2, 1) with the
  prize bundles drawn and shown then (the same draw the Games offer); an **Olympic truce** (a ceasefire between every
  pair of Caesars) from the round before the Games to the round after, which **lifts every siege** when it begins; no
  negotiations of any kind during the Games; a results banner, sheet and chronicle summary at the end.
- **Steps** (`olyEnter`, `olyScore`, `olyReveal`, `olyMedals`, `olyPick`, each a named step and action in
  `LR.check`/`LR.apply`): everyone sends troops and generals in secret from anywhere on the map, or skips, paying an **entry fee** of 20 talents (times inflation) for each event entered, when the entries are revealed;
  **everyone sent is gone for good, generals too**; the troops a sent general leaves behind join another general there
  if together they make 7 or fewer, else go back to the nearest city; a general's level adds 5% a level to his province's
  events and his archery; every score counts to the hundredth (Andy, Dec 7, later); everyone plays their events at once on their own screen (a "Pass to <name>" cover on one
  device); the scores are revealed together; event medals pay at once; the medal table's top 3 pick prize bundles.
- **Events** (`olympics.js`): infantry the javelin, cavalry the chariot race, catapults the target shoot, generals
  archery. **One throw per event** (Andy, Dec 7, 2026): each extra unit of the same type sent adds +10% to that throw,
  at most +30% (`olyExtra`, default, flagged; "3 catapults: one shot, +20%"), on top of a general's level bonus. A
  3-second how-to, a free practice try, the one scored throw and a result screen. Touch (tap, hold, swipe, drag; buttons at least 44 px) and mouse and keyboard (click,
  Space, arrows); every bar moves by the clock and the race runs in fixed steps, so a slow phone isn't unfair.
- **Medals**: 1 athlete gold; 2 gold and silver; more, all three. **Ties share the medal** and its prize (two golds, then
  bronze); on the table equal points share a place, tied Caesars pick in turn order (a tie at 3rd lets 4 pick).
  🥇 30 talents and 2 more of that troop, 🥈 15 and 1, 🥉 10 (times inflation; archery's gold is a general).
  Overall: 🥇 3, 🥈 2, 🥉 1 points; 1st, 2nd and 3rd pick, in that order, from one more bundle than winners, drawn from
  the dice: a 🦸 hero, a general and 2 cavalry, 4 workers (Resources), 100 talents, an empty or new city with 3
  infantry, 5 infantry and a catapult. New units appear at the winner's home.
- **Bots** enter by personality from public information and score from the seeded dice when the scores are revealed
  (never seeing anyone's). The chronicle notes entries, scores, medals, prizes; ☰ > "The last Olympic Games".

**Sims** (300 all-bot games each, `node tests/sim.js 100 '<options>' 0|100|200`; win rate is wins / games played):

Run after Andy's two later changes of Dec 7 (`genKeep`: merging keeps levels; `peaceOut`: a peace that runs out
separates the armies), so the "before" rows are the new baselines:

| Run | Errors | Games held a war | Caesars entering a Games | Units sent a Games: infantry / cavalry / catapults / generals | Medals 🥇/🥈/🥉 (all) | Medal talents a Games | Bundles picked (hero / general / city / troops / talents / workers / 50 T) | Generals at the end, level 1 / 2 / 3 / 4 / 5 | Win rate by personality |
|---|---|---|---|---|---|---|---|---|---|
| Every option off | 0 | | | | | | | 9.16 / 8.62 / 3.73 / 0.91 / 1.36 | builder 28, conqueror 34, horselord 20, just 33, navigator 24, serpent 22, vulture 28, wall 9 |
| Olympics | 0 | 2.85 | 2.17 | 2.41 / 1.87 / 1.09 / 0.41 | 673 / 106 / 11 | 55 | 261 / 168 / 120 / 132 / 17 / – / 6 | 8.86 / 8.30 / 3.70 / 1.05 / 1.86 | builder 35, conqueror 28, horselord 18, just 30, navigator 29, serpent 19, vulture 27, wall 13 |
| Resources + Sieges | 0 | | | | | | | 8.57 / 8.82 / 4.03 / 0.97 / 0.92 | builder 23, conqueror 29, horselord 24, just 30, navigator 27, serpent 23, vulture 27, wall 17 |
| Olympics + Resources + Sieges | 0 | 2.88 | 2.08 | 2.35 / 1.65 / 1.01 / 0.47 | 638 / 107 / 10 | 54 | 206 / 151 / 117 / 114 / 67 / 9 / 3 | 7.86 / 8.59 / 4.17 / 1.05 / 1.53 | builder 24, conqueror 28, horselord 27, just 26, navigator 25, serpent 16, vulture 29, wall 23 |

**After Andy's changes of Dec 7 (later)**: medals by athletes, shared medals, generals coming home with their troops, the
truce that lifts sieges, the countdown, and bought troops at any city (which also moves the every-option-off baseline).
300 all-bot games each, 0 errors in every run:

| Run | Errors | Games a war | Caesars entering a Games | Units sent a Games i / c / k / generals | Units back a Games i / c / k / generals | Lost a Games i / c / k / generals | Medals 🥇/🥈/🥉 (shared) | Medal talents a Games | Sieges lifted by the truce (out / camped) | Troop buys away from home | Win rate by personality |
|---|---|---|---|---|---|---|---|---|---|---|---|
| Every option off (new baseline) | 0 | | | | | | | | | 21% | builder 14, conqueror 41, horselord 15, just 33, navigator 25, serpent 27, vulture 31, wall 12 |
| Olympics | 0 | 2.82 | 2.79 | 6.75 / 4.03 / 2.54 / 2.22 | 5.75 / 2.96 / 1.92 / 2.22 | 1.00 / 1.07 / 0.62 / 0 | 3049 / 2024 / 916 (70) | 356 | – | 23% | builder 17, conqueror 35, horselord 18, just 29, navigator 24, serpent 31, vulture 37, wall 8 |
| Olympics + Resources + Sieges | 0 | 2.83 | 2.93 | 7.20 / 3.81 / 2.78 / 2.42 | 6.12 / 2.76 / 2.20 / 2.42 | 1.08 / 1.06 / 0.59 / 0 | 3026 / 2118 / 1064 (74) | 353 | 33 in 300 wars (17 / 16) | 23% | builder 19, conqueror 27, horselord 23, just 31, navigator 26, serpent 30, vulture 27, wall 17 |

Every Games had its countdown (3 announcements), its truce and its results summary (847 and 850 Games). Bundles picked
(Olympics): hero 518, troops 550, city 483, general 453, talents 94, 50 T 28. With generals coming home, bots now send
about 2 to 3 times as many units, and about 85% of them come back (the general's own group); medals are far more common
(a lone athlete wins gold, and most events have 3 or more), so the medal talents a Games rose from about 55 to about 355.
The every-option-off baseline moved with buying at any city: the Conqueror up to 41% (was 34), the Builder down to 14%
(was 28), the Wall 12% (was 9); questions for Andy below the table in DESIGN.md.

The wars run 60 rounds (median 61), so most see three Games (years 4, 8 and 12). About 2 of the 2 to 6 Caesars enter
each Games and send about 6 units (worth about 140 talents before inflation); medals and bundles pay back about as
much on average, but most events have only 2 athletes and the loser gets nothing, so it is a gamble. Win rates by
personality move by up to 7 points and stay between 13% and 35% with the Olympics on. With every option off the
Olympics change nothing: before Andy's later changes, `node tests/sim.js 300 '{}'` printed the same numbers as
before the Olympics, to the last digit. With generals keeping their levels, more of them climb (level 3 and up at the
end about 6 a game, was about 2), and the Wall's win rate with every option off fell to 9% (the floor is 8%; a
question for Andy). The game 143 error with Resources + Sieges ("two armies share Hispania after battles") is gone
(`node tests/sim.js 1 '{"resources":true,"sieges":true}' 143`: 0 errors), and no error in any of the 1,200 games.
Found by the sims and fixed: a new-city bundle could put its 3 infantry in a province where a neighbour's army stood
(now only a province with nobody else's troops).

## Resources (setup option, Dec 5, 2026)
Off by default; works with normal turns and with simultaneous orders. Wood and stone (talents stay the money): each
home has a wood province and a stone province 3 to 5 steps away (a log or a stone block on the map), placed from the
game's seed. **Mines** (20 talents) on resource land dig 1 per worker (up to 3) every other round (since Dec 6), and nothing with no workers;
the output piles up at the mine. **Workers** (5 talents, no general, never fight) mine or **haul**: a hauler carries 10 to one of
your cities, and only then can you spend it. Without resources a galley costs 50, a catapult 80 and a city 60; each
wood, stone or either takes 10, 15 or 10 off, down to half the base price (a city needs 1 of each to go below 30).
**Walls** come in wood (50 with no wood, 13 with 4; defenders +1) or stone (80 with no stone, 20 with 4; defenders +2;
it can go over a wooden wall). Take a province with enemy workers and you **recruit** (5 talents each) or kill them;
**loot** is carried by workers set to haul on that tile, 10 each (the army takes nothing). Take a **city** and you take
its share of the loser's store (the store divided by his cities). A **surveyor** rolls to find wood or stone (2 in 6,
one more in 6 after each miss). **Craftsmen** (a Roman name and one skill each; 10 wood and 10 stone trades and a rare Jack of all trades)
are hired from a small pool each round (sealed bids in simultaneous orders). Wood, stone and talents can be traded in
🤝 Deals. The full rule list, each sentence naming its rule in `engine.js`, is in DESIGN.md, "Resources"; Andy's notes
in `../legions-resources-notes.md`. On screen: Wood · Stone in the top bar (tap it for **⛏ Mines and workers**: who
works, who hauls, the piles, Move ▸), the shop's Worker, Mine and 🛠️ Craftsmen cards with live prices ("50 → 13 with 4
wood"), the kill-or-recruit sheet, the map key and How to play. Tests: `tests/resources.js` (every named rule),
`tests/browser-resources.js`, `node tests/sim.js 300 '{"resources":true}'` (with `"simul":true` and `"sieges":true` too).

**Sims after Andy's rule changes of Dec 5, 2026** (300 all-bot games each, 2 to 6 players, to the last Caesar with the
60-round safety net; `node tests/sim.js 100 '<options>' 0|100|200`, three chunks). "Before" is the same run on the engine
as it was that morning. Every run: 0 errors.

| Run | Ended by capture | Actions a game | Battles a game | Caesars captured | Win rate by personality | Wood and stone left in a Caesar's store |
|---|---|---|---|---|---|---|
| Normal, every option off, before | 28 | 1408 | 22.7 | 235 | builder 29, conqueror 36, horselord 20, just 33, navigator 19, serpent 23, vulture 28, wall 12 | |
| Normal, every option off, **now** | 18 | 1326 | 19.7 | 240 | builder 33, conqueror 34, horselord 11, just 31, navigator 23, serpent 25, vulture 26, wall 15 | |
| Normal + resources, before | 30 | 1806 | 21.9 | 182 | builder 29, conqueror 35, horselord 17, just 26, navigator 29, serpent 20, vulture 23, wall 20 | 168 |
| Normal + resources, **now** | 28 | 1883 | 19.4 | 196 | builder 26, conqueror 36, horselord 16, just 26, navigator 29, serpent 21, vulture 29, wall 16 | 116 |
| Normal + sieges, **now** (new) | 16 | 1347 | 22.3 | 201 | builder 31, conqueror 34, horselord 13, just 31, navigator 28, serpent 19, vulture 28, wall 14 | |
| Normal + sieges + resources, **now** (new) | 30 | 1902 | 22.6 | 192 | builder 25, conqueror 35, horselord 19, just 28, navigator 29, serpent 23, vulture 31, wall 10 | 114 |
| Simultaneous, before | 38 | 1688 | 20.6 | 318 | builder 26, conqueror 40, horselord 13, just 23, navigator 21, serpent 29, vulture 27, wall 21 | |
| Simultaneous, **now** | 20 | 1767 | 20.4 | 253 | builder 32, conqueror 30, horselord 15, just 31, navigator 22, serpent 25, vulture 26, wall 16 | |
| Simultaneous + resources, before | 33 | 2262 | 19.9 | 270 | builder 26, conqueror 37, horselord 14, just 24, navigator 23, serpent 26, vulture 32, wall 17 | 123 (first 100 games) |
| Simultaneous + resources, **now** | 32 | 2454 | 20.2 | 243 | builder 20, conqueror 26, horselord 18, just 27, navigator 33, serpent 27, vulture 28, wall 20 | 74 |
| Simultaneous + sieges, before | 41 | 1710 | 23.7 | 324 | builder 30, conqueror 32, horselord 14, just 24, navigator 21, serpent 31, vulture 28, wall 20 | |
| Simultaneous + sieges, **now** | 25 | 1796 | 25.1 | 261 | builder 28, conqueror 33, horselord 17, just 28, navigator 22, serpent 21, vulture 29, wall 19 | |
| Simultaneous + sieges + resources, before | 37 | 2287 | 25.4 | 274 | builder 24, conqueror 34, horselord 14, just 30, navigator 24, serpent 25, vulture 28, wall 21 | 116 (first 100 games) |
| Simultaneous + sieges + resources, **now** | 29 | 2492 | 25.5 | 219 | builder 23, conqueror 29, horselord 19, just 23, navigator 31, serpent 26, vulture 26, wall 24 | 74 |

What moved, and why:
- **The plain game** (22.7 to 19.7 battles): bots lost ⭐ Promote in the buy step, so camps left with no leader stay
  stuck; that alone gives 19.8 battles, 236 Caesars, 469 inflations, and the old engine with only that one bot line
  removed prints the same output to the byte as the new engine with bots that never promote or use the table. The
  bots' table offers (about 2.5 posted and 1.6 taken a game, mostly peace) are the rest.
- **Bots almost never promote** (0 in 20 plain wars; 1 in 100 simultaneous wars): they spend their treasury when they
  buy, and battles come before the next tribute, so a winner rarely has 60 talents to hand. A question for Andy.
- **Wood and stone**: a game digs about 1,190 (normal) or 950 (simultaneous) and spends about 600 or 470 (it was about
  415 in normal turns), on walls above all. The store at the end fell from about 168 to about 115 in normal turns and
  to about 74 in simultaneous orders (from about 120). Bots still dig more than they spend.
- **Sieges in normal turns**: about 5 sieges a game, 2 of them dug in; battles rise from 19.7 to 22.3 a game because a
  dug-in siege is fought again each turn.
- **Simultaneous orders** end by capture less often (38 to 20 of 300): diplomacy now comes before the buy, bots have
  their whole tribute in hand when they write offers; the likely cause is more ransoms and peace (not measured).

## Bot personalities (secret)
Every bot gets one at random, with a neutral Roman name; the results screen reveals who was who.
Severus the Conqueror (attacks at slim odds), Hadrian the Builder (cities, roads, walls, signs peace), Agrippa the
Navigator (galleys, islands, landings), Cato the Just (keeps every oath, hunts oathbreakers), Brutus the Serpent
(signs treaties to break them), Fabius the Wall (walls, catapults, big home guard), Sulla the Vulture (preys on the
weakest, hunts lone generals) and Vercingetorix the Horselord (cavalry raids). Each personality sets the attack odds it
wants, its garrison, its unit mix, its taste for building and sailing, and how it treats treaties. Bots never touch
the game's dice when deciding.

## Every choice says what it does to you
`tell.js` (Dec 22, 2026) reads only `LRHelp.view(st, seat)` and plays the choice on a copy of the game, so its numbers are
the engine's: "+9 talents a turn · 26 → 29 points · 4th → 3rd". It covers marches (what he leaves empty too), battles, the
shop, mercenaries, peace, every deal, table offers, breaking a treaty, promotions, the Games and the choices of simultaneous
orders. Odds ("you win about 7 in 10") come from 100 fights with made-up dice, never the game's own; simultaneous orders
give none, because rivals move too. A choice or a surprise has a **Why?** (44 px); a plain fact has none. Each answer is one
small step, the button under it is the next question a person would ask, 5 steps at most, always ending at how you win. Marches planned while
you wait say the same, as if your turn began now and on top of the plans before them (`Tell.ahead`). Your place is always in the top bar (by points, or by what your land pays in a war to the last Caesar). **Since your
last turn** says how your points and place changed. A cause is named only when the engine's events add up to the whole
change; otherwise it says what changed and stops. The words never change a rule, a price or a bot.

## The game explains itself
Pipeline stage 6 (Dec 1, 2026): every game gets a guided first-game tour and a 💡 "what to do next" line (Andy, on End
of Track: "I think we need a walkthrough on this too"). Built on the ❓ Key and the points scoreboard, not instead of
them. Everything comes from `help.js`, which reads only `LRHelp.view(st, seat)`: the board is public, but the bots'
secret personalities, the dice seed and other Caesars' envoys are taken out (the bots' own no-peek rule).

**How it explains itself, in the tour's order** (`LRHelp.TOUR`, 9 coach cards on the real board; it never starts by
itself: start it from ☰ or How to play; Back, Next, Skip tour, Done;
on a phone the card moves to the bottom of the board when it would cover its own target):
1. **Your empire:** the treasury (talents) and the tribute your land pays; the turn: march, fight, tribute, spend.
2. **Leaders lead legions** (the camera flies to your home camp and rings it): Caesar and 5 generals; one legion of up
   to 7; troops left with no leader can't march and fight at −1.
3. **Muster:** tap the camp or its 🪧 signpost; + and −, Fill up, March ▸; the regiment bonus.
4. **March: "Try it now"** waits for your real march: 1 province, cavalry alone 2, roads any distance; red means war;
   a legion alone in a province takes it.
5. **Battles:** 4+ infantry, 5+ cavalry, 6+ catapult; catapults, walls, regiment +1; lose your Caesar and you're out.
6. **Tribute:** province values plus 5 a city; coins fly home and the treasury ticks up; lose your home, no tribute.
7. **Spend it:** the prices, what a city, walls, a galley and a road give, and why prices double and triple.
8. **Treaties:** peace for 1 or 2 years; breaking one costs your treasury and 2 years as an oathbreaker.
9. **Two ways to win:** capture every rival Caesar, or the most victory points in a war of years (🏆).

**The 💡 line** (under the map; tap it to go there, Why? to ask, ☰ to turn it off; hidden while a legion is picked), most useful first: answer an envoy; a bot
will likely attack your Caesar, your home or a province next turn (from its intent: "⚠ Caesar Livia will likely attack
Thracia next turn: 7 against your 1"); your Caesar in danger; home lost; a battle (the odds and the bonuses); troops
with no leader; a good attack ("Attack Dalmatia: a general in Macedonia leads 7 against Caesar Livia's 2"); land to take
(+tribute); troops waiting to be mustered; in the buy step: troops when home is threatened, walls for a threatened city,
a free road, the last year's points, a city (+5 a turn, paid back in 6), inflation near 100; then Done.

**Cards and intents:** hover a province or camp (tap it, or press and hold to look without acting; a tap closes it) for
its card. Your provinces and camps add a status line ("🪙 +15 tribute · walled city (+1 defending) · your home",
"🪖 2 legions (7+3) · 2 unattached · regiment +1", "⚠ 3 troops, no leader"). A bot's camp says what it will **likely do
next turn** ("Next turn (likely): ⚔ attacks you in Thracia: 7 against 1"), with dashed arrows on the map: the engine's
own bot run on what you can see (so the balanced Caesar, not its secret personality).

**Checklists on blocked actions:** a greyed shop button says what's missing ("needs 32 T") and taps to a
checklist ("✗ 18 of 30 talents", "✓ buying time"); likewise Retreat ("✗ fight at least one round first"), a march that
can't get there ("✗ Hispania is out of reach: …"), and envoys in Diplomacy ("✗ your envoys already went there this
round"). Each agrees with `LR.check` over 50+ bot games (`tests/explain.js`).

**Resource flows:** your tribute lands as a beat at your home (coins, "+25 talents"), then a toast with the numbers ("+25
talents tribute from 2 provinces and 1 city (treasury 25)") and the Treasury counter ticks up; a province you take or
lose ticks the Tribute counter ("🏴 Achaea is yours: tribute +10 a turn"); buying says what it cost; treachery and a
captured Caesar say what moved. Tap Tribute for what each part of your land pays. At the start of your turn, **While
you were away** sums up what the others did to you (land taken, battles, captured generals, treaties, inflation).

**Real choices:** pick a legion and its choices are listed side by side under the map: each province it can reach, what
it pays or which battle it starts, with the odds ("⚔ Dalmatia: 7 against Caesar Livia's 2, good odds",
"🏴 Achaea: unclaimed, +10 tribute", "🗡 Epirus: breaks your treaty with …"). Tap one to march.

## Design plan
**Subject:** a general's campaign table at dusk. **Audience:** a family and friends, on phones and laptops.
**Primary job:** make the empire feel like a real place you are fighting over, and make the next order obvious.

| Name | Hex | Role |
|---|---|---|
| Porphyry | `#2A1A12` | Dark plates, the orders tablet |
| Marble | `#F3EAD8` | The status strip, text on dark |
| Bronze gold | `#D8B04A` | Edges, the primary action, numbers |
| Imperial purple | `#6B2A8A` | Caesar's cloak, the first Caesar's colour |
| Legion red | `#B8262E` | Attacks, war, home provinces |
| Aegean | `#1C5676` | The sea |

- **Type:** Cinzel (carved inscriptions: names, headings, numbers), Cinzel Decorative for the title,
  Alegreya Sans for orders.
- **3D (render3d.js):** a carved relief of the empire on a porphyry and bronze campaign table at dusk. The Alps,
  Pyrenees, Atlas, Taurus and Carpathians rise from the land, with snow on the peaks (lower in winter); rivers cut their
  valleys; farmland is cut into fields round the old provinces; forests in the north, olive groves and cypresses round
  the Mediterranean; the sea has depth, glints and surf. Barbarian lands beyond the frontier are grey. Provinces are
  tinted and edged in their Caesar's colour; weather tints the ground (snow, mud, sand) and storm clouds rain on closed
  seas. Cities are little Roman towns (a temple, red roofs, walls and towers when walled) under their owner's flag.
  Legions are painted miniatures on a base in their Caesar's colour: a waving standard, Caesar on a white horse with a
  golden laurel, generals on bays, legionaries with big shields, cavalry with lances, a catapult; galleys row with
  their sails up. A plate over each camp gives its counts (icons close up, a total far out). Planar shadows, warm key
  light, cool sky fill, fog and a vignette.
- **Camera:** drag to orbit (turn and tilt), pinch or wheel to zoom, two fingers or right-drag (or shift-drag) to pan;
  the ⟲ ⟳ ◪ + − ⌂ buttons on the board do the same. Drag one of your own camps to march it. Taps ray-pick the
  ground, so they land on the right province from any angle.
- **Nothing teleports:** legions march (and sail), galleys row, battles clash round by round, banners drop on
  conquered land, cities rise, roads pave themselves, coins fly with tribute. Moves from other screens replay the same.
- **Plain words:** "Done marching", "Fight to the end", "Betray them".

## Andy's phone report of Dec 12, 2026 (no rule changed)
Andy played simultaneous orders on his phone. Each fix went to the cause; the engine and the balance are untouched.
1. **"The whole screen shakes ... I always end up with the camera on another civ."** Andy, later: "I don't mind seeing
   the troops march. The shaking comes with internal orders that aren't actually showing me anything." Causes: every
   secret "done" (a bot finishing its buy or orders) was a beat on the board, so for a moment the board was busy and the
   dock swapped your shop or orders out for the waiting list and back, once per bot, and the rebuilt dock jumped back to
   the top of its scroll; and the buy reveal flew the camera to every rival's capital in turn (watched like a normal-turn
   buy) and left it on the last one, at the start of your orders step. Fixes (render3d.js `playSim`, the `buy` beat; ui.js
   `simPanel`): a secret "done", delivered offers and secret choices are no beat at all; a lone phase banner holds
   nothing up; the others' purchases are placed without moving the camera (on screen a short label, off screen no time);
   the dock keeps its scroll; a blast shakes the screen only when it is on the screen. The dock says "⏳ Waiting for
   other Caesars… 2 of 4 done", "✓ All in → placing what was bought…" and "✓ All orders in → resolving". The marches and
   battles still play and the camera still follows them; when they are over it comes back to your empire (`R.goHome`,
   unless you are moving the map), and the dock tells **what the others did**, one line at a time ("Caesar Varus marches
   on Raetia", "Caesar Galba bought 3 infantry", "… wins the battle for …", "… takes …"), with Next ▸ and ✕ (`simNews`).
   Online rooms are unchanged: the news is read from the same fx queue every screen plays.
2. **"When I click a general, the default should be to move."** A tap on your army now picks its leader (his reachable
   provinces lit, the march choices listed), so the next tap marches, in normal turns and in the orders step; **⚙ Army**
   on his card opens the muster. A camp with nobody left to march still opens its sheet; the "N free" signpost still musters.
3. **"I don't know how to give [workers] orders to go to a mine."** Your workers have a chip on the map (👷 2, gold
   "idle" when one has nothing to do: not in a mine, not carrying, no order); tap it, or your own land where they stand,
   for their orders: **⛏ Go to the wood mine in … (2 turns)**, 🧺 fetch a pile or carry a load to a city, as well as
   Mine / Haul and Move ▸. One tap sets his job and sends this turn's step (the same `job`, `wmove` and `order` actions
   as before; a worker still walks one province a turn), and a dashed 👷 path shows the rest of the walk. The dock says
   "👷 2 idle workers: assign", and **Next idle unit** goes through leaders who can go somewhere with troops (or a hero), then idle workers. A general
   with no troops isn't idle (`idleLegions` in ui.js).
4. **"The troops and generals are really small ... all the pieces are swallowed up by the board."** Causes: the bigger
   maps of Dec 7 (about 12 provinces a player) with pieces sized for the old board, a camp that got smaller in the world
   as you zoomed in (18 px on a phone's start view, 26 px fully zoomed in), cities at a fixed 0.25 (7 px), and a start
   view of the whole map on a phone held sideways. Now (render3d.js `UK`, `cityScale`, `empireView`): a camp is never
   under 44 px across until far out and keeps growing as you zoom in; cities are 48 px or more, the capital 30% bigger
   and a walled city 12%, with the name on a banner in the owner's colour and a bigger flag; zoomed out every army is a
   bold banner in its owner's colour (the leader's portrait and the strength, at least 44x32 px); the start view is close
   on your empire (it takes in the nearest rival capital too when that fits; otherwise a chip at the edge, "⚔ Galba ➜",
   points to it and a tap flies there), and ⌂ goes to the whole map and back. On a phone held sideways the dock is a column on the right, so
   the map gets the whole height (it was a 120 px strip, with the arrow pad over the menu). Measured on the start view
   (390x664 / 844x390): camps 18 / 12 px → 65 / 67 px, the capital 7 / 4 px → 51 / 64 px. Tests: `tests/browser-dec12.js`.

## The Babylon map (Dec 6, 2026)

Andy's "Babylon maneuver", the move Pinwheel made: the 3D map is drawn with Babylon.js; nothing else changes.
- **What stays in render3d.js:** the replay of the fx queue (every march, battle, conquest and buy beat, same timing),
  the camera and its controls (turn, tilt, zoom, pan, 🎯/⌂), taps and drags (ray-picked on the relief, as before), and
  the 2D layer (names, unit plates, signposts, pins, plan and intent arrows, the revealed orders, siege rings, resource
  badges, weather, effects, floating words). Each frame it builds one plain list of what stands on the board (`sceneNow`:
  every model with its 4x4 matrix, the rings, the highlighted provinces) and either draws it with WebGL 1 or gives it to
  `view3d.js`. That list is also the scene description a Unity port can read.
- **What view3d.js draws:** the relief (render3d.js's own grid and colours, with a material plugin for the fields,
  rock, snow line, owners' tint, weather and highlights), the sea and rivers (render3d.js's water shader), the trees and
  the campaign table in chunks, province borders and owners' frontiers (pixel-wide ribbons), the highlight outlines, roads,
  and every model (cities and walls, flags, camps, galleys) as instances. A warm sun casts real shadows (a 2048 map that
  follows the camera; redrawn only when something moves), a cool sky fills, fog toward the far side.
- **The arena** (arena3d.js) still draws with render3d.js's WebGL programs, on Babylon's own canvas.
- **Deeper sieges and veterans on the 3D map** (both 3D boards, from `sceneNow`): one wall ring per layer
  (`LR.wallLayers`, innermost first; wood or stone), more broken as it takes hits (gaps, fallen crenels, broken towers);
  a bought wall rises as a new ring; the `batter` beat lobs a stone from the besiegers' camp per catapult roll (dust and
  a burst on a hit) and the broken outer ring sinks away (damage looks read from `LR.WALL_HP`, never hard-coded); a free
  promotion says "Veterans: a new general!" and the new general joins the camp.
- **Menu > Map:** Babylon 3D (default), Classic 3D (render3d.js alone), Flat (render.js). Switching reopens the same war.
  If Babylon can't start (no WebGL 2, the file didn't load), the classic board takes over, then the flat one.
- **Phones (screens under 700 px):** at most 1.5 device pixels per CSS pixel, a 1024 shadow map, trees cast no shadows.
- **Wall kinds** (Dec 6, later): each ring is styled by its kind: a palisade of pointed stakes with timber towers, a
  rampart (an earth bank on a stone footing with a timber breastwork, no towers), a stone wall with crenels and round
  towers. The battered look reads `LR.WALL_HP` and `LR.wallLeft` (with one hit breaking a wall, a standing ring is whole).
  The flat board colours its wall bars the same way (brown, earth, grey).
- **Speed** (`tests/perf-3d.js`, software WebGL, SwiftShader, on shared CPUs, so compare the two, not the numbers;
  first frame is from tapping Start, including Babylon's 9 MB load; fps over 6 s with nothing moving):

| Device | Renderer | First frame | fps, opening view | fps, close turned view | Drawn at |
|---|---|---|---|---|---|
| Desktop 1280x800 | Classic 3D (render3d.js) | 2286 ms | 2.8 | 5.6 | 970x547 |
| Desktop 1280x800 | Babylon 3D (view3d.js) | 2652 ms | 2.0 | 3.7 | 970x547 |
| Phone 390x844 @2x | Classic 3D | 1758 ms | 3.3 | 4.6 | 780x976 |
| Phone 390x844 @2x | Babylon 3D | 1816 ms | 3.5 | 5.0 | 585x756 (1.5x cap) |

  On the phone test Babylon is as fast as the classic board (it draws at 1.5 device pixels, the classic one at 2), so
  **Babylon stays the default**; on the desktop it is about a third slower under software WebGL (real shadow maps).
  Menu > Map switches to Classic 3D or Flat at any time.

## Tests
- `tests/browser-dec12.js [orders|general|workers|sizes]` (phone, 390x664 and 844x390, touch): Andy's report of Dec 12,
  2026: no camera move and no shake while the Caesars decide, "Waiting for other Caesars…", shakes only in the
  resolution, the camera back home and the news lines after it; a tap on a general picks him with his moves listed and
  ⚙ Army musters; idle workers' chip, "2 idle workers: assign", Go to the mine with its path; minimum sizes (camp 40 px,
  capital 48 px, banners 44x32 px) and bigger when zoomed in; an enemy city on the start view or the edge chip to the
  nearest one (nothing covers it; a tap flies there); the capital well inside the map. Shots `tests/shots/dec12-*.jpg`.
- `tests/browser-babylon.js` (desktop and phone): Babylon loads only when the war starts; taps pick an army, a
  province and a destination; a bot march and a battle play on the Babylon map; the arena still works on its canvas;
  Menu > Map switches classic, flat and back into the same war; no WebGL 2 means the classic board; deeper sieges on
  the Babylon map (three kinds of wall as rings, the catapults' beat throws stones and the outer ring sinks, a new
  rampart rises as a ring, a promotion's general joins the camp). `tests/perf-3d.js
  [babylon|classic]`: fps and first-frame time. `tests/shots-babylon.js`: the same game in both renderers
  (`tests/shots/bab-*.jpg`, `old-*.jpg`).
- `node tests/sim.js 250 '{}' 0` (and offsets 250, 500, 750): 1,000 all-bot games, no rule errors. Options can be
  passed as JSON, for example `'{"bigBattles":true,"years":5}'`. A war of N years also checks that it ends on time,
  the points add up and match the end table, the winner tops it, and prints wins by personality.
- `node tests/explain.js` (no browser): the tour's steps, the advice line in staged states, intents (and that they
  change nothing), every checklist against `LR.check` over 54 bot games (over a million checks), tribute and buy events
  with the right numbers, march choices, status lines, "while you were away"; the advice reads only the seat's view.
- `node tests/tempo.js` (less waiting): early muster at every step and envoys while you wait are allowed and refused
  as they should be and never move the turn; over 24 bot games, about 29,000 of them leave the player on turn with the
  same choices and their bot with the same move; `LR.planReach` changes nothing and every one of about 21,000 plans made
  just before your turn is a legal march when it starts. `node tests/waiting.js 30 [engine folder]`: the Waiting numbers.
  `tests/browser-tempo.js` (Playwright): plan, muster and envoys while a bot marches, ▶ March them on your turn, the
  phone row (44 px buttons), and online: a waiting player's muster goes in during another's march, and the
  compare-and-set cases (shots `tests/shots/tempo-*.jpg`).
- `node tests/rules-dec7.js` (no browser): short rations, siege terms and the ceasefire (both modes), relief by anyone,
  desertion, generals' levels, merges keeping levels (genKeep), a peace running out (peaceOut), heroes (captured, ransomed and traded in terms; alone as 2 infantry; bought, awarded) and the bots;
  every rule in `LR.DEC7_RULES`. `tests/browser-dec7.js [desktop|phone]`: the banners, cards, deals sheet and shop.
- `node tests/rules-dec6.js` (no browser): deeper sieges (3 walls, wood 2 hits and stone 4, catapults only, no repair,
  no rebuilding under siege, the defenders' fire, storming once the walls fall, starving without catapults; both modes),
  mines every other round, and promotion by experience (merge, split, a full cap, the reset); every rule in
  `LR.DEC6_RULES`. `tests/browser-dec6.js`: the siege panel, Storm greyed without catapults, the veteran banner.
- `node tests/resources.js` (no browser): the Resources option, every named rule (`LR.RES_RULES`) on a board laid out
  by hand, placement over 200 seeds, prices and floors, yields, hauling, capture, loot, craftsmen and their bids, one
  test per skill, trades in both modes, determinism and replay, and the game unchanged with the option off.
- `node tests/rules-olympics.js` (no browser): the Olympics: years 4 and 8, entries and their checks, skip, one throw
  per event and the extra units' lift, scores checked, medals with 1, 2, 3 and 4 athletes, a two-way tie for gold (shared, both paid), a tie at the
  overall top-3 cut (both pick, in turn order), the pick order, the hero bundle, a full cap, every kind of negotiation
  refused during the Games, the countdown (rounds 10, 11, 12) and its prizes (the same draw the Games offer), the truce
  (attacks refused, rounds 12 to 14, both modes), sieges lifted at the truce (besiegers out or camped, walls kept), a
  general and his troops home to the nearest city (level kept; ties to home), troops without a general lost, no city to
  return to, the results summary, bots never peek, simultaneous orders, replay, and the option off changing nothing.
  `tests/browser-olympics.js [desktop|phone|landscape|pass|online|extra]`: the entry sheet and its warnings (each line
  says whether its troops come home), all four events
  played with mouse and keyboard (desktop) and with touch (phone), each fitting the screen with 44 px buttons (phone on
  its side too), the reveal, the medal table and the prize pick; one device with two people (the cover); two tabs
  online (secret entries and scores, the same reveal on both, the retry message, the results sheet on both); extra: the
  countdown toast, the truce banner, "Olympic truce: the sieges are lifted", a shared medal in the medal table; the
  results sheet. Shots `tests/shots/oly-*.jpg` (oly-countdown, oly-truce-round, oly-truce, oly-shared-medal, oly-results).
- `node tests/nopeek.js`: bots never peek: their moves don't change when other bots' personalities, the dice seed or
  others' envoys are shuffled; `LRHelp.view` hides the same things.
- `node tests/regress-tell-me.js [games]` (no browser): over whole bot games in seven set-ups, every Why? ends at how you
  win, repeats nothing and keeps to 15 words a sentence; what a march, battle, purchase, deal or prize says is what
  happens when it is played; odds agree with other dice; nothing hidden changes a word; recaps add up to the real change.
- `tests/regress-plan-idle.js` (phone): Next idle unit skips generals with no troops; marches planned while you wait say what they do.
- `tests/tell-phone.js` (phone, 393x672): each kind of choice shows its effect and a Why?, on screen, uncut and tappable.
- `tests/ux.js` (desktop and phone): the tour starts from ☰ (never by itself) and highlights each target, never covered on a phone;
  "Try it now" waits for a real march; the 💡 line shows, taps through and toggles; a tribute beat (toast, counter);
  a blocked purchase and a blocked Retreat show their checklists; a bot camp's intent card and arrows; long press;
  "Since your last turn"; the tour replays from ☰ and How to play; Skip ends it; 44 px targets; shots `tests/shots/ux-*.jpg`.
- `tests/arena-shots.js`: the arena on desktop and phone (opens, big buttons, the rail covers no unit, 🎯, ⏸️ holds it,
  each beat 0.8-1.3 s, die/strike/hit/win), then the points chip, scoreboard and final table; shots in
  `tests/shots/arena-*.jpg`. `tests/arena-online.js`: two tabs in a room see the same arena beats.
- Browser: full turns vs bots at desktop and iPhone sizes; a two-tab online game with a bot (both tabs in sync).
- Pause and save: vs bots (no bot moves while paused, identical state after Save and quit, reload and Continue),
  one device, and a two-tab online pause (the other tab is stopped, leaves for now, rejoins from Continue, resumes).
- 3D: ray-picking hits the right province from five camera angles; a click and a camp drag from a turned, low view
  march a legion; the 2D board takes over when WebGL is missing. Screenshots in `tests/shots/` (before/after).
  Scripts (Playwright, against the static server on :8800): `tests/browser-save.js`, `browser-pick.js`,
  `browser-fallback.js`, `browser-context-lost.js`, `browser-leave.js`, and `tests/shots.js` for the screenshots.

**Watching.** Anyone with a room's code can watch, before or after it starts: Watch, beside Join on the online setup, or
`?room=CODE&watch=1`. They see one player's screen, with every secret taken out until the game is over, and can switch player. The watcher's screen can change nothing in the room (only their name is added to it, so the
players are told), saves nothing and reports no result. `watch.js` is the same file in every game that has it;
`ui.js` calls `Watch.mount` and starts `onDoc` with `Watch.look`. Test: `../watch-tests/regress-watch.js legions-of-rome`.
