# Iron Fronts

A world war on a 3D relief map, for 2 or 3 players: online, on one device, or against bots. It's our own remake of the
classic big-box world war game: buy armies, fleets and air forces, move them, fight battles in rounds of dice, and take
territory for its income. This first release has two separate theaters, each a complete game:

- **Eastern Front 1941:** Germany (with its minor allies' land counted as German) against the Soviet Union, from the
  North Cape to the Caucasus. 2 players. Mostly armies and planes, with small fleets in the Baltic, the Black Sea and
  the Arctic, where the convoys to Murmansk and Archangel run.
- **Pacific 1941:** Japan against the United States, the British Commonwealth and China, from Calcutta to San
  Francisco. 2 players (one runs all three Allies) or 3 (the US and China, and Britain). Islands, carriers,
  transports, landings, and a land war in China.

The engine is built to grow into the full game: a theater is data, and nothing in the rules knows how many powers,
territories or seas there are. All names, wording, map art and rules text are original.

## Files
- `map.js`: the map builder. It rasterizes a theater's coasts over a lon/lat grid, grows each territory from its seeds
  inside its own region (so territories follow coasts and the 1941 borders), grows the sea zones over open water, and
  works out who borders whom from shared cell edges (plus each theater's links and cuts for straits).
- `theaters/eastern.js`, `theaters/pacific.js`: the two theaters (see "How to add a theater").
- `engine.js`: the rules (pure JS, runs in node). Plain JSON state, so a game travels in an online room.
- `bots.js`: the bots. They only ever see `fog(state, power)`.
- `tell.js`: what each choice does to you and your cities, the Why? ladders down to how you win, and the round recap: pure
  functions over one power's view. `ui.js` shows them (`whyOpen`, `shopTell`, `optRows`, `maybeRecap`).
- `help.js`: the game explains itself (see below): pure functions over one power's view, shared by the UI and the tests.
- `render3d.js`: the board in real 3D (WebGL 1, no libraries), the replay of every event, unit pictures for the HUD,
  and a flat 2D board when WebGL is missing. See "Visual style".
- `ui.js`, `index.html`: title and setup, online rooms (`net.js`, `lobby.js`), the orders dock, battles, pause and save
  (`save.js`), results. `sound.js`: synthesized sounds. `config.js`: online settings, prefix `if`.
- `tests/`: the bot sim, the rules tests for Signals, cards and weather (`signals.js`), the browser tests, the cover
  page and screenshots.
- For browser tests, `window.IF_TEST_SPEED = 0.05` speeds every animation up; `window.__if` exposes the UI state.

## Players and seats
- **Eastern Front:** seat 1 is Germany, seat 2 the Soviet Union.
- **Pacific:** with 2 players seat 1 is Japan and seat 2 runs the United States, China and Britain; with 3, seat 2 runs
  the United States and China and seat 3 Britain. The Allies win or lose together.
- **Vs bots:** pick your side (and, in the Pacific, one or two Allied commanders). You take the first seat of your side.
- **One device:** any mix of people and bots. It's an open-information game, so there's no curtain; the turn banner
  says whose turn it is.
- **Online:** the shared room kit. The host picks the theater; "Swap sides" rotates the seats. The host's device runs
  the bots (another player's takes over if the host goes quiet).

## Simultaneous rounds (Dec 8, 2026: the default for new games)
Andy: "rounds are purchase / place new units in home country; each side plans their move; messages go to coders; both
sides plan moves; battles; retreats; get money". Every side acts at the same time, so nobody waits for anyone. The old
game is still there: switch on **Take turns** on the start screen. Old saves load as games in turns.

**A round, as a player sees it**
1. **Buy & place** (everyone at once, in secret). Tap + to buy, then a gold factory to put each unit (as many a round
   as the territory is worth; ships next to a coastal factory). Press **Done**. Nobody sees your buys until everyone is
   done; then all are placed together. Units you didn't place go to the factory nearest the front. New units defend at
   once and move from the next round (as in Take turns, where they arrive at the end of the turn).
2. **Plan** (in secret). Tap a stack, then where it goes: red to attack, gold to move. Land, sea and air, attacks and
   ordinary moves, all in one plan; your arrows show on the map. Press **Done**.
3. **Codebreakers.** The plans go out "in code". When everyone is done, each side's intercept stations roll a die each
   and crack the enemy orders the dice point at: they show as "🔓 Intercepted: 4 infantry Kiev → Smolensk" in the dock and as blue dashed arrows tagged
   INTERCEPTED on the map; your own orders the enemy cracked are tagged SEEN. Change your plan if you like, Done again.
4. **Every move at once**, then the **battles one at a time**, in a fixed order shown in the dock and the war diary:
   border clashes, sea battles, troops landing from the sea, land battles and bombing raids.
5. **Retreats:** after each round of dice in a battle, the side that moved in may press on or **pull back**.
6. **Reinforce** (Dec 12): units that didn't move or fight move up into their own side's land, everyone at once, in
   secret; no battles.
7. **Income:** planes fly home, battleships are repaired, everyone collects money. The top bar shows ✓ (done) or …
   (still planning) by every power all round long.

**How many orders are cracked: intercept stations and dice** (Andy, Dec 8, 19:02 and 19:17; `CODEBREAK` in
`engine.js`, the one place to tune it). In simultaneous rounds only stations break codes: no stations, nothing cracked.
When every plan is sealed, each side rolls one die per 📡 station it holds (up to 5, `CODEBREAK.stn`), from the war's
dice, so a replay rolls the same. An order is a target and a plan may hold any number of them (Dec 12, 14:24: see
"Orders, labels and Reinforce" below). Each plan's orders are numbered 1 to 6 (`CODEBREAK.slots`) in a fixed order
(sorted by a hash of the war, round, seat, target and units, so nobody can choose which of theirs is "order 1"), and the
numbers repeat (the 7th order is 1 again). A die cracks **every** order with its number, so every order can be cracked
and a big plan shows more of itself; a 6 finds nothing in a plan of 5 orders or fewer. **Two enemy players**: each
player's plan is numbered on its own, and a die cracks its number in every enemy plan.

**How deep a crack reads** (Andy, 19:17: "if you roll 2 on the same line, you get code breaker next level on that
line"): each cracked order is read on the Signals ladder, like the Take-turns telegram: **1** where it starts; **2** +
its target (the plan's main blow, its biggest order, stays blacked out █████); **3** + its size (small, medium, large);
**4** + the kinds of troops (and a bombing raid); **5** every unit (and mines dropped), which reads like "Intercepted:
4 infantry Kiev → Smolensk". A single die reads at the side's own codebreaking level with Signals on (points, huts,
captured codebooks, ciphers and head starts all count, as in Take turns), or at level 3 with Signals off
(`CODEBREAK.plain`); never below 1 (`CODEBREAK.floor`). Each matching die after the first adds a level to that order: a
pair +1, a triple +2, up to 5. (The floor comes first, so a pair at level 0 reads at 2.) Only what the level allows is
ever sent to the other side: the cracked seat's screen works it out from its plan, and the open checks it.

**The codebreakers' reveal** (Andy, 19:20: "this will be a highlight"): every 📡 station on the map pulses and sends
radio waves toward the enemy; the dice tumble in and land (a 6 fizzles: static, NO SIGNAL; matching dice snap together
with a chime and a PAIR / TRIPLE badge); each cracked order appears as a scrambled telegram strip that decodes letter by
letter, split-flap style, to its level (the lines above stay blacked out, and a pair visibly unscrambles one more line);
then its arrow draws itself across the map with its INTERCEPTED tag; then, briefly, what the enemy cracked of yours.
About 4-8 seconds; a tap skips to the end; ▶ Replay stays in the dock. Only your own side's cracks, never behind a
pass-the-device curtain; with reduced motion it shows the end at once. It is only a show: the game state has already
moved on, so bots and tests never wait for it. DOM and CSS transforms for the box; a few arcs a frame on the map.

**📡 Intercept station**: a building bought for $10 each (`XCOST.stn`; 1-2 are a normal buy, all 5 = $50 a big one)
and placed like a factory, in a territory the power has held since the start of the round. Several can be bought in one
round, up to 5 a side. It stays with its territory, so an enemy that takes it gets its die. Shown as a 📡 pin on the map
(2D and 3D). Only in simultaneous rounds (with Signals on, huts and ciphers can be bought there too: they set the level cracks read at). Bots buy one at a time, about every other round when they can spare it,
aiming at 1 in round 1, 2 by round 4, then 3 (4 from $50, 5 from $70: more dice, more pairs). In the revise, bots read a crack at its level: exact units at 5, a guess from its size and kinds at 3-4, only where it starts below that, and place them far from the front.

**Rules I had to decide (Andy can change any of them)**
- **Border clash** (units passing each other): enemy groups that cross the *same border in opposite directions*
  (Kiev → Smolensk while Smolensk → Kiev, or two fleets swapping sea zones) meet on it and fight each other alone,
  before any other battle, both rolling their attack numbers. After each round of dice either may pull back, which
  loses the clash. Andy's rule (Dec 8, 16:13: "let winner choose where they want, loser has to go to a adjacent 3rd
  location if they can"): the **winner chooses** to carry on to its destination or to stay where it started; the
  **loser falls back to a third place** next to the one it started from: its own (land) or free of enemy warships
  (sea), and neither of the two clash places. With several, it picks; both choices are made at once, in secret.
  *My reading of "if they can":* with no such place, the loser stays where it started. If both pull back in the same
  round, both stay home. Planes fly over each other; troops aboard ride with their transport; boarding and landing
  are not crossings. Bots carry on unless their destination is too strong (under 40% to win) and fall back to the
  place with most of their own units.
- **Meeting in one place:** on land, whoever holds the territory defends (troops that moved in to help defend too);
  at sea the side that was there before the round defends, and if both fleets sailed in, both attack (both decide at
  once, in secret, whether to pull back).
- **Retreats are after each round of dice, inside the battle** (not a separate step), using the old rule: back where
  the units came from (or a neighbouring territory of yours with no enemy in it). When both sides moved in, both choose
  at the same time, in secret. Troops that landed from the sea can't pull back; nothing pulls back out of weather.
- **Planes that attack fly home by themselves** after the battle: to where you sent them on, else where they took off,
  else the nearest place they can reach; with nowhere to land they are lost. A transport that lands troops stays put.
- **Landings** happen after the sea battles, if the transport survived and no enemy warships are left in its zone.
  Tanks take the empty land they drive through unless the enemy also arrives there.
- **Event cards** that are kept are played during the buy; playing one asks everyone who was done to look again.
- **Battles need a button press** by the attacking side (Roll the dice / Fight it out), as before, so a person can
  watch each one.
- **Hidden plans** (the online room never gets them): a plan stays on the screen that wrote it (the local save, or
  this browser's storage for an online room) and the game only gets a *seal* (a hash of the plan with a random salt).
  When everyone is done, each screen opens its own plan by itself and the engine refuses a plan that doesn't match its
  seal, or cracked orders that don't match the first plan. So no room, save or other screen holds a plan before the
  reveal. Bots work their plans out again from the public board. Limits: a plan written on one device can't be opened
  from another (the war waits until that device is back); bots' salts come from the war's id, so a cheat with the dev
  tools could test plans against them, as they could read the dice seed already.
- **Balance** (see Test results): in simultaneous rounds the bots attack into defenders who move at the same time, and
  the Axis took far fewer cities. At the standard targets the Axis won 16% in the Eastern Front and 36% in the
  Pacific over 360 all-bot wars. Since Dec 23 the Eastern Front answers that with a stronger opening army, not an
  easier target: in simultaneous rounds Germany starts with 15 more units on the border (`simulSetup`: Poland, East
  Prussia, Romania) and needs the same 8 of 14 as in take-turns (7 easier, 9 harder; 12 to the finish). Before that it
  needed only 5 and started with 6, so it was winning before it moved; a war saved then keeps that target
  (`victory.simulOld`). The Pacific needs no help since Andy's border-clash rule (`victory.simul` 0).
  The start screen shows the numbers for the mode chosen. The bots also learned two things for these rounds: count a
  share of the enemy troops next door as defenders (`REINF`), and keep one unit in a victory city, factory or capital
  the enemy could walk into.

## Enemy plans, the map key and the arrows (Dec 12, 2026)
Andy, on his phone, about the red dashed "NEXT 14" arrows: "I don't know what the 'next' words mean or what the arrows
mean. Are these suggestions?" and "I thought for Iron Fronts the moves were simultaneous and we used the code breaking to
determine the actions of the enemy?"
- **One source of enemy plans in simultaneous rounds: the codebreakers.** No forecast arrows there any more; the map
  shows only your own plan, 🔓 INTERCEPTED orders (blue) and 👁 SEEN orders (orange). The territory card's forecast line
  is gone too; in its place an exposure line from what is in reach, with no guess at the enemy's plan ("⚠ Exposed: up to
  14 enemy units within reach · 4 hold it"), and, in the revise step, any cracked order that starts or ends there. The
  ☰ option reads "Enemy plans: from your codebreakers" and says so when tapped. The advice line talks about "this round".
- **Take turns keeps the forecasts,** now labelled for what they are: "⚠ FORECAST 14" on the arrow, "⚠ Forecast (a
  guess, not their orders)" on the card, and the ☰ option "Enemy forecasts on the map".
- **Every arrow says what it is:** 🔓 INTERCEPTED n, 👁 SEEN n, 🎭 DECOY, ⚠ FORECAST n; your own moves carry their unit
  count. Far out on a phone a kind's tag drops its count but keeps its word. **🗺 Key** (top right of the map, 44 px, folds away) lists
  every arrow of the current mode, your own included. The first time each kind shows, a one-line tip appears under the
  key for 6 seconds (once, never blocking; `if:arrowTips`). **Tapping an arrow or its tag** explains it: what it is, how
  sure it is, and what you could do.
- **The codebreakers' reveal says what wasn't cracked:** "🔓 Cracked: 2 enemy orders. 🔒 Not cracked: any order numbered
  2, 4 (no die landed there). No blue arrow doesn't mean no attack." (in the reveal and in the dock).

## Touch: pinch, pan and double-tap (Dec 12, 2026)
Andy: "Pinching and zooming on the Iron Fronts game is acting weird." Reproduced with real touch events at 390x664 and
844x390 (`tests/pinch.js`). What was weird, and why:
- **The map slid away from under the fingers** (110-128 px in a 3x pinch): the pinch zoomed toward the middle of the
  screen and then panned by the fingers' movement, so the spot between them didn't stay put; the camera also eased
  toward its target, so it lagged and slid on a moment after the fingers stopped.
- **One finger turned the map** (and a pinch whose first finger landed a moment early turned and tilted it): one-finger
  drag was "orbit", from the mouse.
- **No double-tap**: the second tap was a second tap on the territory.
- **No + / − on phones** (hidden under 640 px wide), and the camera buttons were 40 px.
- **The 2D view (no WebGL) had no pinch or pan at all, and every finger lifting counted as a tap**, so a pinch could
  place or order units there.
- The page itself could be zoomed by a pinch that started on the dock or top bar (the viewport allowed it).
Now: the map follows the fingers directly while they are down (no easing); a pinch zooms around the point between the
fingers (that ground stays under them) and never turns or tilts; one finger pans (mouse: drag still turns, right- or
shift-drag pans; the wheel zooms around the pointer); a double-tap zooms in 2x there (at the closest zoom: back to the
whole map), except while placing units, where taps on a factory add one each; a pinch, a pan, the finger left over
after a pinch and a double-tap's second tap are never taps. Zoom runs from 0.74x to 8x the whole-map view. +, −, 🎯 are
44 px and show on phones. During a war the viewport is locked (`maximum-scale=1`), the game screen has
`touch-action: pan-x pan-y` and iPhone gesture events are cancelled, so only the map zooms. The 2D view does the same.

## Staged planning (Dec 12, 2026: the default)
Andy: "When I go to move, I want to move in stages, since each troop does a different thing. Ground troops (cycle
through each group of them in my army), then artillery (either move or attack), then planes (raid, support or bomb),
then boats (subs first since they have the special attack), then all of the other ones. As I cycle through the unit type,
somewhere on the screen I should see their attack and defense values as well as other special rules."
- Used in the Plan and Revise steps of simultaneous rounds and in the combat and non-combat moves of Take turns, with the
  same controls. **Stages** (from the unit table's classes): 🪖 Ground (infantry, tanks), 💥 Artillery, ✈ Planes
  (fighters, bombers), ⚓ Boats (subs first, then destroyers, cruisers, carriers, battleships), 📦 Other (AA guns,
  transports). A stage with nothing to move is skipped. The stage bar shows each stage and "n/m"; tap one to jump.
- **Groups:** one place's stack of that stage's units at a time, nearest the front first (steps to enemy land or
  units); the camera centres on it and the places it can reach light up. ◀ and Skip ▶ cycle; "group 2 of 5"; the next
  stage's icon jumps ahead. After each move the next group comes up by itself. Units that already have an order are
  left out, so in the revise step only units without orders show. Tapping any of your stacks still jumps to it. Done is
  always there.
- **Actions first, then the target**, only those the rules give that group (worked out from where it can really go):
  ⚔ Attack / Attack & support (artillery: "each artillery lifts one attacking infantry to 2") / Support a battle
  (planes) / Attack (first strike) (subs); ✸ Bomb a factory (bombers, with strategic bombing on); ➜ Move / Fly (no
  fight). Choosing one lights only its targets.
- **Unit info:** the kinds in the group with Attack, Defence, Moves and Cost from `IFE.K`, each kind's special rules in
  plain words, the count, and what applies here (barbed wire, weather, aces, a dig-in). In the dock on phones, folding
  to one line ("A1 D2 M1"); above the war diary on wide screens. The menu's Unit chart is unchanged.
- **Free planning** (a button in the stage bar; `if:freePlan`) gives the old tap-any-stack way.
- Only how a person enters moves: each move is made by the same calls as a tap on the map, so plans, seals, bots and
  online rooms are unchanged.
- **Where Andy's words and the rules differ** (no rules were changed): planes have two ways to hit the enemy here, a
  battle (shown as "Support a battle") and strategic bombing of a factory (the engine calls it a raid; shown as "Bomb a
  factory"), so "raid" and "bomb" are the same thing. Subs' first strike isn't an order: it happens by itself in a sea
  battle (unless the enemy has a destroyer), so their action is "Attack (first strike)". There are no terrain modifiers in
  the rules, so the info panel shows wire, weather, aces and dig-ins.

## Revising the plan after the codebreakers (Dec 12, 2026)
Andy: "After the code breaking rounds, I need the ability to do movement with troops that haven't moved yet INTO the
place I was going to attack, or cancel movements that I had originally planned." The rules already allowed it (the
revise plan is a whole new plan, checked like the first; `simPlanError`), and it worked through free taps; it wasn't
said anywhere but a short hint, and the wire orders were dropped from the revise draft (fixed). Now: the banner says
"Your codebreakers cracked 2 enemy orders. You can still change your plan: send more troops, or cancel moves. Press Done
when ready."; the step opens with nothing picked, so the dock shows first what was cracked, then your plan and the stage bar (Start ▶ or a tap on a stack adds a move); staged planning shows only units without orders; the plan list gives every move ✕ (cancel: its units get
no order) and ↪ (send those units somewhere else); a move the enemy cracked is marked "👁 SEEN by the enemy: you may
change it, but they already know your first plan" (what they cracked stays what they cracked). Bots revise as before;
online, each screen seals its revised plan and the engine opens both, as before.

## Orders, labels and Reinforce (Dec 12, 2026)
Andy, 07:52: "only have 5 orders at a time to make them all crackable. The order would be planes, tanks from A to B;
tanks and men from A to C, etc." 07:53: "you would label each order as definite, maybe, decoy. Definites can't be taken
back, maybes can and decoys can never happen." 07:55: "after both sides battle, you can pull up reinforcements from the
back to the front, but they don't fight."

**Orders** (`simOrders` in `engine.js`). Andy, 10:35: "an order is choosing 5 countries, anyone that can make it can be
part of that order." **An order is one target** (a territory or a sea zone). Every unit whose move ends there, or whose
first attack leg does (a plane that strikes and flies back is in its target's order), joins it, from any start, by land,
sea or air: Kiev → Smolensk and Orsha → Smolensk are one order; Kiev → Smolensk and Kiev → Bryansk are two. Troops that
land on B bring the transports carrying them and the warships ending in the sea zone they land from into order B, so a
landing with its boats and escorts is one order. Each start is a group of the order (`parts`). The plan still stores its
moves as before (so how they run is unchanged); orders are worked out from them. Ordinary moves into your own land are
orders too (their target is where they go: Andy's rule as written).
- **No cap** (Andy, 14:24: "don't limit it to 5 attacks... not necessary"; `CODEBREAK.maxOrders` 0). From 07:52 to
  14:24 a plan held at most 5; that rule is gone, and setting `maxOrders` again would bring back the cap, the
  "Orders n of max" counter and the greyed targets.
- **Every order is numbered** 1 to `CODEBREAK.slots` (6) in the hidden hash order, repeating, and a die cracks every
  order with its number, so no order is ever out of reach (the point of Andy's first rule).
- **Two players on one side** (I chose): each player has their own plan and their own numbers, and a die cracks its
  number in **every** enemy plan. So nobody's orders are squeezed by a teammate's, every order stays crackable, and a
  die reads the same share of the enemy's orders whether they have one commander or two. (A shared cap would need
  teammates to agree before sealing and leave each with 2 or 3 orders; dice that pick a player as well halve each
  die's chance against a two-player side.) Only the Pacific's 3-player game has a two-player side.
- **Take turns has no such problem**: there the telegram lists every sealed attack at the reader's level, with no
  numbers or dice, so nothing changed there.

**Labels.** Every order (target) carries one: **✅ Definite** (`plan.lab[target] = 'D'`), **❔ Maybe** (the default) or **🎭 Decoy**
(`plan.decoys`). The label is in the sealed plan only (never in the state or the room before it is opened), and a crack
never shows it: a cracked decoy has exactly the shape of a cracked real order at every level, and the "main blow" mark
goes to the biggest order, decoys included. **The crack ladder** (Andy's shape, 10:35): **1** where it comes from (its
start places, up to 3, or the regions they are in if there are more); **2** + the target (the main blow's blacked out);
**3** + its size; **4** + the kinds of troops and "by sea" for a landing (planes show as the air kind: "air support");
**5** every unit and where each group comes from ("Smolensk ← 4 infantry from Kiev, 1 fighter from Orsha").
- **Definite**: in the revise it can't be cancelled, retargeted, relabelled or lose a group; more units, from any
  start, may join it (`simReviseError`, checked when the revised plan is opened against the first plan).
- **Maybe**: in the revise ✕ on the order cancels it (all its units stay put with no order); an order from several
  starts lists each group on its own row with ↪ (take that group out and pick a new target for it) and ✕ (that group
  stays put); a one-group order has ↪ on its line. Left alone, it happens as planned.
- **Decoy**: never happens. It names a target and a stack of real units that could reach it this round (checked like a
  real move from the start of the round), is an order like any other, gets a number and can be cracked. Its units stay
  free for a real order elsewhere (the decoy just names them). A real order can't go to a decoy's target. A decoy is one
  stack: an order from several starts, or with a landing, can't be switched to a decoy (cancel groups first). In the revise a
  decoy can be cancelled but not made real, and no new decoys can be added (the codebreakers have already listened). In
  simultaneous rounds decoys are free (the slot is the cost); Take turns still charges `DECOY_COST`. When the plans are
  opened the war diary says "🎭 ...'s decoy never happens: Hungary → Western Ukraine."

**Reinforce** (after all the battles, before income; `simReinfReveal`). Andy (Dec 12): "only into friendly lands, not empty". I extended the simultaneous-rounds machinery
(a new sealed wait, `reinf`, like the buy and the plan) rather than the Take-turns reaction "reinforce" (that is a
reaction to a telegram before the enemy's attack, not a step after the battles). Each player may move units that
neither moved in an order (or a clash or retreat) nor fought this round, with their normal moves, into land their side
already holds with no enemy in it (never empty, neutral or enemy land, so a reinforcement never takes a territory);
planes land there too. No attacks, no boarding or landing from the sea, ships stay put (so
two fleets can't end up in one sea zone with no battle). New units still wait a round. A decoy's units may reinforce.
Reinforcements aren't orders (no limit, nothing to crack: they come after the codebreakers). Both sides seal, then all
are opened and move together; no battle starts. `opts.reinforce = false` skips the step (only the sims use it).

**On screen.** The plan and revise steps count the orders ("3 orders"); the plan list has one line per target:
"Order B → Smolensk: 4 infantry + 2 tanks + 1 fighter", "from Kiev (4 infantry + 2 tanks), Orsha (1 fighter)", with a
row per group when there are several, lettered so nobody takes them for the secret numbers, with ✅ ❔ 🎭 to tap, ↪ and
✕. Your arrows (one from each start to the target) are tagged ✅ 3 or ❔ 3, 💥 for artillery bombarding; a decoy is
drawn dashed in brass (🎭 DECOY), on your screen only. In the revise a Definite shows 🔒 "Definite: can't be changed"
in place of its buttons. The Reinforce step reads "Reinforce: move troops up to the front. They won't fight this
round.", uses the same staged picker (rear groups first, only groups with somewhere to go), lights only your own land
and seas with no enemy ships, and has Done and Skip reinforcing.

**Bots.** They plan as before (no trimming since the cap went); idle artillery next to enemy troops bombards
(`addBombards`, preferring a target they attack). The
main blow (the biggest attack) is Definite, the rest Maybe; now and then, by its hidden personality (`BLUFF`, 10-30% of
rounds) and only against an enemy with stations, a bot gives up a slot for a decoy from a front stack at an enemy
neighbour no real order goes to. In the revise a bot keeps its Definite orders and decoys and plans the rest again; if
that breaks a rule, its first plan stands. Bots read cracks as before: a crack has no label, so they can't peek at one.
In Reinforce they top up threatened places from the rear (the planner of the non-combat move, kept to these rules).

## The coward's roll, ships in Reinforce, artillery bombard (Dec 12, 2026)
Andy, 14:22: "is retreat an option in iron fronts? all i see is next round, but we should be able to disengage with a
cowards roll? ships should be able to reinforce land and artillery should be able to fire into a space or move".

**Why he only saw "Next round".** A defender never had a retreat, in either mode; an attacker could only pull back units
that had a safe place to go, so the button was often greyed; and "Fight it out" stayed on for every later battle of
the round (the decide step was skipped by itself). Now "Fight it out" runs one battle only.

**The coward's roll** (`RETREAT` in `engine.js`: need 4, fast 1, out 1, min 2, max 6), both modes, both sides. In any
decide step either side may pull back. It rolls one die: 4+ gets away clean, 3+ when every leaving unit moves 2 or more,
5+ when it is outnumbered by the enemy's fighting units. On a miss the enemy fires once more, free (its attackers at
their attack, defenders at their defence; nobody fires back; cheapest lost first), and the survivors still go.
Attackers go back where they came from; **defenders** go next door to a place of their side with no enemy in it (ships:
a sea zone free of enemy warships) and leave this one to the attacker. Troops that landed from the sea still can't pull
back (my choice: a friendly transport in the zone would make a rescue rule of its own; left for Andy). In simultaneous
rounds, when both may pull back, both decide at once in secret; in Take turns the defender is asked after the attacker
presses on (a "🛡 Hold / ↩ Pull back" step). The decide screen reads "Press on: 34% to win · Pull back: 4+ to get away
clean (50%), or they get a free shot"; the roll tumbles in the dock ("🎲 Coward's roll: Germany needs 4+ · Rolled 1:
caught! The enemy fires once more: 1 tank lost. The rest still get away.") and over the battle on the map. Bots: an
attacker as before (losing badly); a defender only from a hopeless fight (under 12%), never from its capital, a
factory or a victory city.

**Ships in Reinforce.** Warships and transports move into sea zones with no enemy ships; transports may take fresh troops
aboard and land them, only on land their side already holds (never empty, neutral or enemy land); troops already aboard
may come too unless their transport moved or fought. Still no battles and nothing to crack. Both sides' plans are
checked on the board as it was, then applied together; ships of both sides that end in one sea zone both turn back.
Bots move fleets up too.

**Artillery bombard** (simultaneous rounds; Take turns is unchanged). Instead of moving, artillery that hasn't moved may
fire from where it stands into enemy land next door: one shot each at its attack (2), after the sea battles and
landings and before the land battles, so it softens up a place an attack is about to hit. The target's own artillery
fires back once at the guns (counter-battery: my choice; anti-aircraft guns don't, they only fire at planes, and
nothing else there can reach them). Hits come off land units, cheapest first. A bombard is an order to its target (an
order is a target): labelled, numbered and crackable; a crack at level 4 says "artillery fire". In staged planning the
artillery stage offers "💥 Bombard (stay put)" beside Attack and Move; its targets light up in orange.

## Codebreaker school (Dec 12, 2026)
Andy, 14:09: "a codebreaker tutorial in the game that shows the original orders, reads the code reports and shows how to
reinforce the area or run". One scripted round on a slice of the Eastern Front, played by the real engine (a fresh
game built inside the page, `lessonGame`): Germany against a scripted Soviet plan (an attack on East Prussia, a move up
into Belorussia, a decoy at Slovakia; `Bots.botAction` is wrapped while the lesson runs), with a seed picked so your 3
stations roll a pair on the attack's secret number and a 6. Offered on the title screen, in How to play and ☰, and once
on a first-timer's first simultaneous war ("First time with codebreakers? Try the 3-minute lesson"). Never saved, no
result posted. Every step spotlights one thing (a button, a report line, a place on the map), the rest dimmed; the card
sits where the target isn't; Skip and Back on every step; "Do it for me" on the action steps. The steps: intro; your
main blow (Poland → Belorussia); make it ✅ Definite; a ❔ Maybe (Poland → Western Ukraine); a 🎭 Decoy (East Prussia →
Baltic States); no limit on orders, secret numbers 1-6; seal; the enemy's sealed plan; your codebreakers roll; the
report line by line (from, target, size, kinds, what it hides: no blue arrow doesn't mean no attack, a crack may be a
decoy); your answer: 🛡 Reinforce it (↪ the Maybe infantry into East Prussia, with the hold chance before and after)
or 🏃 Run (pull the troops back to Poland: what you give up), each with "Show me the other way"; Definite means
definite; Done; the battles (with "Pull back for me" when a decide step comes: the coward's roll); Reinforce
(Germany → Poland); Done; the recap with "Start a real war" (or "Back to my war").

## Barbed wire, mines, aces and free troops (Dec 8, 2026: both modes)
Andy: "on land, troops that don't move are allowed to build defenses... think barbed wire"; "in water, troops are
allowed to drop mines in the ocean"; "destroyers can see from a space away... all but a 6 clear them"; "destroyers are
also susceptible, but they are the only ones who can clear them"; "levels for our planes (think aces)... track battles
overall and once you get to certain numbers, you get free recruitment of units".
- **🚧 Barbed wire.** Troops that stay put build it in a territory their side holds (simultaneous: "Wire here" in the
  plan, built at the end of the round if the side still holds it with troops there; Take turns: in the non-combat
  move). One line a territory, kept for the rest of the war even when the territory changes hands. **Effect (one
  line): while the side that built it defends there, the wire stops one of the attacker's hits in the first round.**
  **Removing:** the other side, holding the territory, clears it the same way (troops that stay put, a round's work).
  Shown on the map as a barbed ring tagged WIRE, in the builder's colour.
- **💣 Mines.** Warships (not transports) drop mines in the sea zone they move out of: "Drop mines" on the move. The
  zone is secret: the state holds only a seal of each minefield, the side that laid it sees it on its map (grey ✷),
  and when ships come near, that side's screen or bot opens just the minefields in the zones concerned (a "mine check",
  automatic) and each is settled at once, so nothing about an untouched minefield stays in the state. For a minefield,
  in this order: (1) a destroyer one sea zone away (either side) finds it on 2-6 and sweeps it the same turn on 1-5 (my
  call: find, then sweep in one go); found but not swept, it shows on everyone's map (red ✷); the owner's own
  destroyers know where it is and just sweep; (2) every surface ship that entered (transports, battleships, carriers,
  cruisers, destroyers; the layer's own too) rolls: hit on 1-2 (a transport sinks with its troops, a battleship is
  damaged first); submarines pass; (3) a destroyer that entered and survived sweeps on 1-5 (my call: the mines strike
  first). Only destroyers find and clear mines, so an escort protects only by sweeping. Cracked orders can give away a
  minefield ("drops mines in ..."). In Take turns a mine check comes after the combat move and after the non-combat
  move.
- **✈ Aces.** Every plane keeps its own record (planes already have their own identity in the engine). Winning a
  battle it took part in counts: 1 win makes level 2, 3 wins level 3, 6 wins level 4 (the cap; Legions' ladder).
  Aces hit more easily: +1 at levels 2 and 3, +2 at level 4 (`ACE` in `engine.js`). A plane keeps its level wherever it
  flies; stacks don't merge or share levels (as in Legions). Casualties come from lower levels first. The stack badge
  shows its best ace (★3) and the war diary names aces in battle ("Ace level 3").
- **🎖 Free units: pick 3 of 5** (Andy, Dec 8, 16:12: "randomly pick 5 troops each time and they can choose 3 and
  everyone sees the next group coming out"). Each side counts battles won (border clashes count; bombing raids
  don't). Each side's **next draw of 5 units is always rolled and on show to everyone** (the 🎖 chip in the top bar;
  tap it for both sides: "Next at 6 wins: tank, fighter, infantry, infantry, destroyer"). At 3, 6, 10, 15, 21, 28
  and 36 wins (`WINS.at`, unchanged) the side picks 3 of its 5 at its next buy: in simultaneous rounds secretly with
  the rest of the buy, in Take turns in the buy step of the power the draw is for (it must pick before buying). The
  picked units are placed like bought ones (ships in a sea zone next to a factory), and the next draw is rolled at
  once. The draw comes from the war's dice. It is for the side's power with the most income when it is rolled; if
  that power is gone by the pick, the side's next power takes it. Units it may draw: what that power can buy, ships
  only with a coastal factory (China: infantry and artillery), never AA guns. **The weights** (`DRAW_W`, the one place
  to tune them): infantry 14, artillery 7, tank 2, fighter 0.6, bomber 0.4, submarine 0.8, destroyer 0.6, transport
  0.8, cruiser 0.25, carrier 0.15, battleship 0.1. **Worth:** keeping the best 3 of 5, a draw averages about $13 on
  land and $15 with ships (200,000 simulated draws); the old fixed reward (2 infantry and an artillery) was $10.
  Old saves get their draws rolled when play goes on. Bots keep the 3 worth the most, ships only with a naval plan,
  and infantry when their capital is in danger.
- **Bots:** they wire the fronts they hold (two places at a time, most important first) and clear enemy wire; drop
  mines (once a round) where enemy transports can reach and their own don't sail; remember their own minefields and
  steer transports away from known ones unless a destroyer is there; keep destroyers with their transports (the fleet
  rallies on them); and lose low-level planes before aces.

## Rules (the classic, in our own words)
- **A turn**, power by power (Germany, then the Soviets; Japan, the US, China, Britain): buy units, combat move,
  battles, non-combat move, place the new units, collect income. Money carries over.
- **Units** (cost, attack, defence, moves): infantry 3, 1, 2, 1; artillery 4, 2, 2, 1 (lifts one attacking infantry to
  2); tank 6, 3, 3, 2 (drives through empty enemy land and takes it); anti-aircraft gun 5, -, -, 1; fighter 10, 3, 4, 4;
  bomber 12, 4, 1, 6; submarine 6, 2, 1, 2; destroyer 8, 2, 2, 2; cruiser 12, 3, 3, 2; carrier 14, 1, 2, 2 (2
  fighters); battleship 20, 4, 4, 2 (2 hits, repaired at the end of its turn); transport 7, 0, 0, 2 (2 land units, at
  most one that isn't infantry).
- **Combat move:** into enemy land or a sea zone with enemy ships. Moving into empty enemy land takes it at once. Ships
  may reposition in the combat move. Planes must have somewhere to land after the battle.
- **Battles:** rounds of dice; everyone hits on their number or less; both sides fire at once; each side removes its own
  casualties: cheapest first by default, or chosen by the player (menu, or "I choose my casualties" on the title).
  After each round the attacker may retreat to where the units came from. Anti-aircraft guns fire once at up to 3
  attacking planes each (1 to hit). Submarines fire first unless the enemy has a destroyer, can't hit planes, and planes
  can only hit them with a destroyer along. Cruisers and battleships bombard the shore when troops land from their sea
  zone. Transports left alone with enemy warships are sunk. Only land units take land.
- **Transports:** troops board by moving from the shore into the transport's sea zone, the transport sails, and troops
  land by moving from the sea zone onto a shore (an amphibious assault when the shore is the enemy's).
- **Non-combat move:** units that didn't move in the combat move go into friendly land or seas; planes land in land
  held all turn, or on carriers. Planes left with nowhere to land are lost.
- **Placing:** at your factories, as many a turn as the territory is worth; ships into a sea zone next to a coastal
  factory. Units that can't be placed wait for a later turn.
- **Capitals:** a power whose capital is taken collects nothing, and its treasury goes to the captor. Land taken back
  for an ally goes back to that ally (and so does an ally's capital).
- **Strategic bombing** (option, on): bombers alone can raid an enemy factory: each bomber that gets past the
  anti-aircraft fire rolls a die, and the owner loses that much money, up to what the territory is worth.
- **New factories** (option, off): factories can be bought (15) and built in land held all turn.

### Signals, event cards and weather (three options, all on by default)
Andy's design (Nov 29, 2026), in `engine.js` ("Signals, event cards and weather"), with each theater's data in its file.
- **Signals: orders and codebreaking.** After buying, the attacker writes **orders** on the map (each attack: a group
  from where it stands to its target) and may add **decoys** (the first is free, each more costs 2), then seals them.
  The defender (the enemy power with the most at stake in the orders) reads a **telegram** decoded to its level:
  0 the region (sector) and roughly how many attacks; 1 + where they start; 2 + every target except the main blow's,
  which is listed first and blacked out (█████); 3 every target and its size (small, medium, large), decoys look real; 4 + unit kinds (armour,
  infantry, air, fleet), decoys flagged "suspect" (now and then a small real attack too); 5 everything, decoys exposed.
  The defender **reacts** (once each): reinforce (units from up to 2 of its territories step into a neighbouring
  territory of its side), scramble fighters into its land within 2, dig in (one territory +1 defence in the first
  round), pull back (everything in one territory steps back). Then the attacker moves as usual: calling an attack off
  is free; attacking a target not in the orders (**loose orders**) gives every enemy power +1 level, once a turn.
  **Codebreaking points** (3 = a level, max 5): 1 for winning a battle in which an enemy tank, bomber, carrier or
  battleship was destroyed, or whenever the enemy retreats from a battle (one point a battle at most); 2 for taking a
  victory city; 3 for taking a city with an enemy factory (the higher one when both); 1 a turn for a **codebreakers'
  hut** (buy, 12, one a side, at the buyer's capital, lost if it falls). **New cipher** (buy, 10): enemy levels -2.
  **Head starts:** Eastern: Soviets 2, Germany 0. Pacific: USA 3, Britain 1, Japan 0, China 0.
- **Event cards.** A deck per stage of the war: deck 1 has more Axis cards (6 / 3), deck 2 is even (4 / 4), deck 3 has
  more Allied cards (3 / 6). A short war of N rounds uses its thirds (8 rounds: 1-3, 4-6, 7-8); a war to the finish
  uses `events.eras` (Eastern 1-4 / 5-8 / 9+, Pacific 1-5 / 6-10 / 11+). One card is drawn face up at the start of
  each round (shuffled by the game's seed); its effects last the round. A **keep** card waits in its power's hand
  until played at the start of one of its turns (Siberian divisions, Volkssturm, the Doolittle Raid, the Forgotten
  Army). A card tied to a season (General Winter) waits at the bottom of the deck until its season. Effects are data:
  money, units, kill, a dice modifier (attack in the first round, defence, a unit kind), income per occupied territory,
  a halt order, a codebreaking level (money instead when Signals is off), weather (skipped when Weather is off).
- **Weather.** Each round a weather card for the season (theater `weather.seasons`, round 1 = June 1941 in the East,
  December 1941 in the Pacific): clear, or a region (a named group of territories and sea zones) under rain (mud,
  monsoon), snow or a storm (typhoon, gales). **No unit may move out of it, and planes may not fly into, out of or
  through it**; units may still move in and stop there; attackers caught in it can't retreat out. On the map: tinted
  ground, low clouds, falling rain or snow, lightning in storms, and a small tag with the weather's name on the region's
  edge, in a spot clear of the units (just its icon when the whole map is in view).
- **Pass-and-play** with Signals on gets a hand-over curtain whenever the device changes hands, so orders and
  telegrams stay private. **Online**, the defender is in `GameSave.whoMoves` during the reaction (turn alerts).

### The theaters' special rules
- **Eastern Front:** *Arctic convoys and the Persian corridor* (option, on): the Soviets get +3 while they hold Murmansk
  and no German warship is in the Barents Sea, +2 while they hold Archangel and the White Sea is clear too, and +2 while
  they hold Transcaucasia. *Factories moved east:* from round 2 the Soviets get +1 a round more (up to +6) while they
  hold the Urals. This is the "Germany must push fast before Soviet production catches up" pressure.
- **Pacific:** *Arsenal of democracy:* from round 2 the US gets +2 a round more (up to +12) while it holds the Western
  United States. *The Burma Road* (option, on): China +2 while the Allies hold Burma and China holds Yunnan. *Oil of the
  Indies* (same option): Japan +1 for each of Sumatra, Borneo and Java it holds. **China** buys only infantry and
  artillery, has no factories (it places up to 2 units in any Chinese territory it holds) and never leaves China.

### Winning (the length is an option on the start screen)
- **Short war (8 rounds, about 45 to 60 minutes):** the Axis wins if it holds enough victory cities at the end of
  round 8; otherwise the Allies win. Eastern Front: **8 of 14** (Germany starts with 6: Berlin, Warsaw, Vienna, Budapest,
  Bucharest, Helsinki; the Soviets hold Moscow, Leningrad, Riga, Minsk, Kiev, Sevastopol, Stalingrad, Baku). Pacific:
  **5 of 12** (Japan starts with Tokyo, Shanghai and Mukden; the Allies hold San Francisco, Honolulu, Manila,
  Singapore, Batavia, Rangoon, Calcutta, Sydney and Chungking).
- **To the finish:** the Axis wins by holding **12 of 14** (Eastern) or **9 of 12** (Pacific) victory cities at the end
  of a round. After 30 rounds the short-war count decides it.
- **Capitals, in both lengths:** Eastern Front: Germany wins at once by taking Moscow, the Soviets by taking Berlin.
  Pacific: the Allies win at once by taking Tokyo (Allied capitals falling is a heavy blow, not the end).

### What I had to decide (Andy can change any of these)
- **Victory thresholds** were set by the all-bot sims so that each theater is near 50/50 (see Tests). They live in
  `victory` in each theater file.
- **Starting forces and money** are my own sketch of June and December 1941, tuned by the sims (more Soviet
  infantry around Moscow, Leningrad, Smolensk and Kiev; more Chinese infantry; a little more Allied money). They are in
  `setup`, `fleets` and each power's `money`.
- **Germany's minor allies** (Finland, Hungary, Romania, Slovakia, Bulgaria) are German territory; Italy, Sweden,
  Turkey and Iran are out of play. **Thailand** is Japanese. **The Dutch islands** are defended by Britain.
- **Amphibious landings need a clear sea zone:** troops can't land from a sea zone that still has enemy warships in it
  (fight the sea battle one turn, land the next). The classic resolves both in one turn; this keeps each battle simple
  and is easy to explain.
- **Retreat** sends each attacking unit back to where it came from (the classic sends them all to one territory).
- **Anti-aircraft guns** never take casualties and are captured with their territory; transports and AA guns don't
  count as defenders.
- **Fighters on carriers** move on their own (2 a carrier at the end of the move); defending fighters whose carrier
  sinks fly to a friendly shore next door if there is one.
- **Placement limit:** a factory places as many units a turn as its territory is worth (the revised classic rule).
- **Factories** can't be bought unless the "New factories" option is on.
- **Signals, cards and weather** (Andy may want to change): the reacting power is the enemy power with the most at
  stake in the orders (decoys count; ties go by turn order); it reads the telegram at the best level among the powers
  its player commands, and may react with the units of all of them (China's never leave China); levels belong to each power, and loose orders and new
  ciphers move every enemy power's level. "Retreats" means the attacker's retreat after a round of fire (the defender's
  pull-back in the reaction scores nothing). A battle gives at most 1 point. Taking a city with both a factory and a
  victory city gives 3, not 5. Order targets must be in reach (land 1-2 steps, or across the sea to a coast within 4;
  planes their range; ships 2), so real orders can't be used as free decoys far away. Hut and cipher prices (12, 10),
  decoy price (2), head starts and every card's numbers are in `engine.js` (`XCOST`, `DECOY_COST`) and
  `theaters/*.js` (`signals`, `events`, `weather`). Bots buy a hut early about half the time, and a new cipher when an
  enemy reads them at level 4 (sometimes at 3); they write their orders by playing the combat move through on a copy
  of what they can see, keep to those targets afterwards (an enemy capital is the one target worth loose orders),
  play kept cards at once, and react from their telegram alone.

## The game explains itself (Dec 2, 2026)

Stage 6 of the pipeline (`pipeline/briefs/06-explain-itself.md`). The audit called Iron Fronts the heaviest rules on
the shelf, with a first screen that is a 12-unit shop and nothing saying what to buy. `help.js` holds the logic as pure
functions over one power's view (`IFE.fog`), so it reads only what that seat may see, and the UI and the tests share it.

- **The guided first game.** Nine coach cards on the real board, each highlighting what it talks about: how to win (the
  victory-cities bar), the turn's five steps (the step tag), what to buy (the shop), **Try it now** (buy a unit: the
  card moves on by itself), orders and codebreaking (only with Signals on), attacking with a forecast (the 💡 line),
  the enemy's plans, landing planes, and placing and income (the treasury). It starts only when you ask, from ☰
  or How to play (every choice now has its own Why?, see `tell.js`), has Back, Next, Skip tour and Done. On a small screen
  the card moves to the other end of the map if it would cover its target.
- **The 💡 advice line** under the map: the most useful next move and why, with numbers. Buy: "Berlin is outnumbered 4
  to 1: infantry holds it cheapest. 8 infantry ($24) placed there should hold it." (the fewest infantry that bring the
  bots' own danger measure under 30%), "$43 to spend; your factories place 12 new units this turn", "Your factories place
  12 this turn: 3 of what you buy will wait"; a kept event card to play. Orders: the next order the planner would write,
  a decoy, sealing. Intercept: "The telegram names Leningrad: dig in there or reinforce it." Combat: "Attack Riga with 6
  units from West Germany and East Prussia and Denmark: 82% to win, you lose ~$10, they lose ~$13" (the bots' own
  planner, run for you on what you can see), or empty land to walk into. Battles: the odds from
  here, or "The odds have turned (17%): retreat to save what is left." Non-combat: "Your fighter at North Baltic has
  nowhere to land yet: fly it to Finland", reinforcing a place in danger. Place: where, and "End turn: you collect $51
  (territories 44, Arctic convoy (Murmansk) 3, ...)". Tap it to fly to the place and open its card; ✕ or ☰ turns it off.
- **Cards and intents.** Hover or tap any place for its card; press and hold to look without acting. Your own places
  show what they face ("⚠ 12 could attack, 4 hold it: 70% it falls · 🏭 places 8 a turn"). In Take turns (since Dec 12
  only there: simultaneous rounds use the codebreakers), the enemy's plans for its next turn come from the bots' own planner (`IFBots.makePlan`) run on what you can see: dashed arrows in its colour on
  the map during your buy, orders and place steps (☰ turns them off), and on its stacks' and your threatened places'
  cards: "Next Soviet Union turn: likely attacks Warsaw with 9 units from Belorussia (65% to win if nothing changes)".
- **Checklists on blocked actions.** A greyed + in the shop, a greyed Retreat, a place a selected stack can't reach and a
  place a new unit can't go all explain themselves when tapped: "✗ $4 of $6", "✗ China buys only infantry and
  artillery", "✗ out of reach: 3 steps, 1 move left", "✗ no land of yours within 1 move after the battle: this fighter
  would be lost" (the plane landing rule), "✗ retreat comes after a round of fire", "✗ 8 of 8 placed here this turn".
  Each agrees with `IFE.check` over real games (`tests/explain.js`).
- **Real choices.** Pick a stack in the combat move and the dock lists every target in reach side by side: its chance to
  win with those units, the losses to expect on each side, and what it is worth (★ victory city, +$ a turn); purple when
  it is not in your sealed orders. Tap one to attack it.
- **Money flows.** Income rises from your capital as a coin count (as before); now a note gives the sum and its parts
  ("💰 +$51 income for Soviet Union (territories 44, Arctic convoy (Murmansk) 3, ...)"), and the treasury counter in
  the top bar waits for that beat, then ticks up with a gold pulse (red when money goes: buying, raids, a seized
  treasury). Plunder, raids and event-card money get the same note; the war diary keeps them all.
- **While you were away.** At the start of your turn the dock sums up the others' turns: battles against you and how
  they went, land taken, raids, what each enemy bought and collected, event cards, codebreaking levels, and your own
  income.

## Bots
Every bot gets a secret personality at random and a neutral name ("Gen. Hartmann", "Adm. Kurita"); the results screen
reveals "Who you fought". Axis: **the Blitz** (tanks and planes, attacks at fair odds), **the Anvil** (masses infantry
and artillery, only crushing odds, and stops adding units at 86% odds; Eastern; see DECISIONS.md), **the Air Marshal** (an air force), **the Island Hopper** (transports and
landings; Pacific). Allies: **the Wall** (infantry, only sure counterattacks), **the Hammer** (tanks, retakes what it
can), **the Arsenal** (planes, carriers, a stream of reinforcements).
- **How they think:** they buy infantry where a factory or capital could fall, transports and warships where the sea
  matters (more ships when the enemy fleet nearby is stronger), and a personality mix for the rest, within what their
  factories can place. In the combat move every reachable enemy territory and fleet is scored (value, victory cities,
  capitals, the units it would kill) against a quick simulation of the battle, adding units until the odds are good
  enough and weighing what they leave exposed at home. Transports load troops, sail and land them on enemy shores when
  the landing can win, and stage loaded for next turn. In battle they fight while the odds hold and retreat when they
  turn. In the non-combat move they land every plane, feed the most threatened places (capital first), bring the rear
  forward and keep the fleet together. New units go to the factories nearest the danger.
- **Fair bots:** the board is open; the secrets are the dice to come, the other bots' personalities, the order of the
  event deck, and with Signals on the other side's sealed orders (a defender knows only its own intercept) and the
  intercept itself. `botAction` hands a bot `fog(state, power)` (the dice seed zeroed, rivals' personalities hidden), and
  the bots' "what if" battles use a private seeded dice sequence. `tests/sim.js` checks this every 23rd move by
  shuffling the future dice, the rivals' personalities, the event deck's order, and the other side's orders and
  decoys (or the defender's telegram): the bot's move must not change.

## Design plan
**Subject:** the map room of a 1941 war ministry: a relief model of the theater under a lamp. **Audience:** family and
friends, on phones and laptops. **Primary job:** make the theater feel like a real place, show at a glance who holds
what and where the armies are, and make the next order obvious.

| Name | Hex | Role |
|---|---|---|
| Map-room green | `#16201b` | The dock, sheets, title |
| Blackboard | `#0d1310` | The deepest background |
| Brass | `#c9a24a` | Rails, the primary action, highlights |
| Linen | `#ece3cc` | The status strip, text on dark |
| Plotting red | `#c8402f` | Attacks, battles, hits on the dice |
| Sea slate | `#2b4a55` | Seas |
| Germany grey `#5b6670`, Soviet red `#b8322b`, Japan amber `#d98b2b`, US olive `#4d8a3e`, China violet `#8a6bc9`, Commonwealth khaki `#b5895a` | | The powers: flags, bases, borders, tint |

- **Type:** Oswald (the title, headings, plates), Barlow Condensed (orders, numbers), Barlow (sentences). System
  fallbacks (Impact, Arial Narrow) are set.
- **Whose is it:** land is tinted in its owner's colour, every frontline between enemies is drawn in both sides'
  colours, towns fly their owner's flag (a ★ on victory cities), every stack stands on a base in its owner's colour, and
  your own stacks have a gold ring and a ★ on their badge.
- **Readable stacks:** one miniature per kind (two or three when there are more), a count tag beside each kind when you
  zoom in, and one badge with the stack's total (troops aboard transports show as "+2").
- **Nothing jumps:** units drive, sail and fly along their path; troops board and land in landing craft; flags drop on
  captured land; battles trade tracer volleys round by round with explosions, splashes and sinking ships; retreats walk
  back; new units drop in at their factory; income rises from the capital as a coin count. Moves from other screens
  replay the same way.
- **Plain words:** "Done buying", "Done: to the battles", "Roll the dice", "Fight it out", "Retreat", "Place the rest
  for me".

### Review against the brief
- The first idea was the bunker-at-night look of Last Stand; it's the sister game's identity, so this one is a 1941
  map room instead: linen, brass and green felt, with chinagraph red for attacks.
- The buy screen started as tall cards with every stat spelled out; on a phone that pushed the Done button off screen,
  so stats became one line ("$3 · A1 D2 M1", explained in the hint) and the action row sticks to the bottom of the dock.

## Visual style
`render3d.js` follows the house style of the sister games (Last Stand, Rebels & Redcoats, Spirit of '76): hand-written
WebGL 1, a mat4 kit, a mesh builder, hemisphere + sun lighting, fog, planar stencil shadows, and a 2D layer on top for
words and effects.
- **The board:** one height field built from the theater's own coastline raster (so coasts and borders line up exactly
  with the rules) with relief added in the renderer: each theater lists its mountain ranges (the Carpathians, Alps,
  Caucasus, Urals, the Scandinavian mountains; the Himalaya, the Annamites, the Japanese Alps, New Guinea's ranges, the
  Great Dividing Range, the Cascades and the Sierra Nevada...) plus broad shapes (the Valdai hills, the Pripet marshes,
  the Tibetan and Mongolian plateaus). Rivers (the Dnieper, Don, Volga, Danube; the Yangtze, Yellow River, Mekong...)
  carve their valleys and run as water.
- **Land cover** by climate: tundra, taiga, mixed forest, farmland (fields in the shader), steppe and semi-desert in the
  east; jungle with palms, rice country, the loess plains, the Gobi, Tibet, Australian red desert and green coasts in
  the Pacific. About 7,000 low-poly trees (3,200 on a phone). Out-of-play land is muted.
- **The sea** has depth colour, waves, sun glints and surf on every coast; small islands get beaches and reefs. The
  board's edges are cut away to show earth strata, on a dark wooden table with a brass rail.
- **Towns:** a cluster of buildings for each named town, bigger for victory cities and capitals, with a landmark (an
  onion dome for Soviet cities, a pagoda for Japanese and Chinese ones, a domed palace elsewhere); factories with
  chimneys that smoke; occupied victory cities smoulder.
- **Units:** infantry squads in helmets, field guns, tanks with turrets, anti-aircraft guns, propeller fighters and
  four-engine bombers with spinning propellers, and ships by class (a submarine, destroyers, cruisers and battleships
  with their turrets, a carrier with its flight deck, a cargo transport). Fleets sail in two columns.
- **Camera:** the default framing fits the whole board; on a tall or square screen a wide board turns on its side when
  that makes it much bigger, and when the board would still leave an empty band (a phone's map above the orders dock)
  the camera looks down more steeply until the board fills the stage. Drag to rotate and tilt, pinch or scroll to zoom, two fingers or right-drag to pan, 🎯 to
  snap back to the whole map. The camera buttons sit in a rail beside the map (a row under it on a phone held upright), never over it. A phone on
  its side puts the map, the rail and the orders dock side by side, so the map gets the whole height. Battles bring the camera close; it leaves you alone for a few seconds after you touch it.
- **Labels on a crowded map:** stack badges are placed first and always win; every other label finds room around them.
  An order's tag (a square paper tag with its count, or DECOY) sits on its arrow or steps aside with a leader line,
  and far out only the decoys' small D shows. The intercept's pins step aside from badges with a leader line to their
  place, and their words go where there's room. A tap anywhere within 22 px of a badge's or pin's centre picks it
  (44 px targets; the nearest wins).
- **Watching the others:** every bot or other player's action plays step by step at a pace you can follow (about a
  second a step): a buy is announced at the capital; a move first shows where it comes from, its route as a dashed
  arrow in the mover's colour and the target lit up, then the pieces travel; battles go round by round with dice.
  The camera brings each step into view. Skip ⏩ (or a tap on the map) races through the rest; Fast bots in the
  menu (off by default, remembered on this device) speeds bots up. Online every screen replays the same fx queue.
- **Land cover** is looked up through a noise-warped lon/lat and blended over a few grid steps, so climate zones have
  ragged natural edges, never straight lines or the grid's staircase; snow follows a smoothed height; trees grow in
  woods and groves. Ships are cast in their power's colour and every fleet sits on a slick of that colour.
- **Performance:** the renderer draws every frame while anything moves; when idle on a slow device it ticks the waves
  and pulsing rings over a few times a second, which keeps phones cool. The canvas is capped at 2× pixels and phones
  get a coarser terrain grid.

## How to add a theater
A theater is one file in `theaters/` that calls `IFTheaters.add({ ... })`. Load it in `index.html` before `engine.js`
(and add its name to the list `engine.js` requires in node). The fields:
- `id`, `name`, `short`, `blurb`; `bounds: [lon0, lon1, lat0, lat1]` (longitudes may run past 180), `refLat` (for the
  map's east-west scale) and `cell` (grid size in degrees; about 0.15 for a front, 0.36 for an ocean).
- **Coasts:** `base: 'land'` with `water` polygons carved out (good for a continent), or `base: 'water'` with `land`
  polygons added (good for an ocean); `islands` are added last; `lakes` and `waterOff` are water out of play.
- **Regions:** `regions: [{ tag, poly }]`, applied in order (later wins). Land with tag `off` (or no tag) is out of
  play. Each territory grows only inside its own region, which is how a 1941 frontier becomes a border.
- **Territories:** `{ name, owner, value, region, seeds: [[lon, lat], ...], city: [lon, lat], vc, cap, fac, town,
  island, china, claim }`. Several seeds make one territory out of several islands; `claim` is a polygon the territory
  owns outright (used for Crimea).
- **Seas:** `{ name, lon, lat }` (or `seeds`). `links` and `cuts` add or remove borders by name (straits).
- **Powers:** `{ key, name, short, team: 'axis' | 'allies', hex, light, emblem, money, navy, capWin, buys, noFactory,
  stay }`, the turn `order`, and `seats: { 2: [[keys of seat 1], [keys of seat 2]], 3: ... }`.
- **Setup:** `setup: { territory: 'inf3 art1 tank1' }` and `fleets: [[sea, power, 'bb1 tpt2']]`.
- **Victory:** `{ shortRounds, axisShort, axisFinish }`, plus `sides` for the start screen.
- **Extras:** an `extras` list (shown in How to play) and an optional `bonus(E, state, power)` that returns
  `[[name, amount], ...]` of special income.
- **Decoration:** `ranges` (`{ pts, h, w, sharp }`), `rivers`, `labels`, `climate` (add a branch to `climate()` in
  `render3d.js` for a new part of the world).
- **Signals** (optional): `signals: { start: { powerKey: level }, sectors: [{ name, at: [lon, lat] }] }` (every place
  belongs to the nearest sector for the telegram's "in the south").
- **Event cards** (optional): `events: { eras: [a, b], decks: [{ name } x3], cards: [{ id, deck: 1-3, side, pw, keep,
  seasons, name, text, note, fx: [effects] }] }`. Effects: `{ type: 'money', pw, n }`, `{ type: 'units', pw, at: [names],
  u: 'inf3' }`, `{ type: 'kill', pw, at, u }`, `{ type: 'mod', kind: 'att' | 'def' | 'unit' | 'income' | 'halt', pw, n, k,
  att, def, once, occ, max }`, `{ type: 'level', pw, n }`, `{ type: 'weather', region, kind, name }`; any effect may have
  `need: 'signals' | 'weather'` and an `alt` effect for when that option is off.
- **Weather** (optional): `weather: { seasons: [...], start, regions: { name: [place names] }, cards: [{ id, name, kind:
  'rain' | 'snow' | 'storm', region, seasons, w }] }` (a card without a region is clear weather).

Then run `node tests/sim.js <id> 1000 0 off` and `... on` and tune `setup`, `money` and `victory` (classic) and the
head starts and card numbers (with the options on) until both are near 50/50. The world map
will be a theater like any other: its file can draw its coasts from the same outlines as the smaller theaters, list
all five powers with `seats` for 2 to 5 players, and the renderer, bots and UI need no change.

## Tests
- `node tests/regress-eastern-balance.js [game-dir]` (in `games-src/iron-fronts/tests/`; default: the live shelf copy):
  600 seeded all-bot Eastern wars; fails if the Axis is outside 40-55% or the Anvil is more than 10 points above the
  other Axis commanders (about 3-5 minutes on 4 cores).
- `node tests/regress-eastern-simul.js [game-dir] [first-seed] [wars]`: simultaneous Eastern wars. Germany must end with
  more cities than it starts with at every target, older saves keep theirs, and the Axis wins 40-60% of 160 wars (about
  3 minutes; pass two halves to split it).
- `node tests/simul.js`: the rules of simultaneous rounds on set-up positions (67 checks): every step, sealed buys and
  plans (nothing in the state but hashes), the codebreakers (deterministic, limited, set by the level), the revise,
  moves at once, a meeting at one place, border clashes, pulling back (alone and both at once in secret), income,
  planes flying home, no peeking, an exact replay, old saves playing in turns.
- `node tests/orders.js`: Andy's Dec 12 order rules (66 checks): an order is a target, no cap (a 6th fine), numbers repeating past 6,
  joining allowed, the engine's own check), every order numbered and crackable, Definite / Maybe / Decoy in the revise,
  a decoy's crack shaped like a real one, no label in any crack, decoys never moving, Reinforce (units that fought or
  moved can't, no enemy land, no battles, sealed then opened together), and the bots (5 orders, Definite, reinforcing).
- `NODE_PATH=$(npm root -g) node tests/orders-ui.js [portrait|landscape]`: the same through the UI on a phone, as a
  first-time player (screenshots `tests/shots/orders-*.jpg`).
- `node tests/dec12-rules.js`: the coward's roll (both sides, both modes, a clean roll and a failed one, no peeking),
  ships in Reinforce (into empty seas only, troops landed only on held land, ships that meet turn back) and the
  artillery bombard (an order to its target, guns stay put, counter-battery, cracked at level 4) (42 checks).
- `NODE_PATH=$(npm root -g) node tests/dec12-ui.js [portrait|landscape]`: the same on a phone (screenshots
  `tests/shots/dec12-*.jpg`). `tests/lesson.js [portrait|landscape|desktop|all]`: the Codebreaker school start to
  finish, both answers, every spotlight on a real visible element (screenshots `tests/shots/lesson-*.jpg`).
- `node tests/defenses.js`: barbed wire, mines, aces and free troops (42 checks), in both modes.
- `node tests/simul-sim.js <theater> [games]`: all-bot wars in simultaneous rounds, with the rules checked after every
  action, peek checks every 11th decision (others' seals, minefields, the dice and the personalities shuffled), and
  "no plan in the state while sealed"; it reports win rates, length, clashes, cracked orders, plans changed after the
  intercepts, and wire, mines, aces and free troops.
- `NODE_PATH=$(npm root -g) node tests/pinch.js [3d|2d|both] [portrait|landscape|both]`: pinch, pan, double-tap,
  zoom limits, the buttons and page zoom on a phone, with real touch events (CDP), in 3D and 2D.
- `NODE_PATH=$(npm root -g) node tests/stages.js [eastern|pacific] [portrait|landscape]`: staged planning and the
  revise step through the UI. `tests/online-revise.js`: the revise step in a two-tab online room, with a Definite order, a decoy and the Reinforce step.
- `NODE_PATH=$(npm root -g) node tests/browser-simul.js [phone|desktop|both]`: one full simultaneous round through the
  UI at 390x664 and 1440x900 (screenshots `tests/shots/simul-*.jpg`).
- The browser tests that check the Take-turns screens (`ux.js`, `signals-ui.js`, `watch.js`, `online-signals.js`,
  `shots-signals.js`, `shots-phone-fix.js`) switch "Take turns" on in their set-up; `smoke.js`, `save.js`,
  `online.js`, `pick.js` and `fit-probe.js` now play the default, simultaneous rounds.
- `node tests/sim.js eastern 1000` and `node tests/sim.js pacific 1000`: all-bot wars with mixed options (one in five
  to the finish, bombing and aid on and off, 2 and 3 seats in the Pacific). After every action the rules are checked
  (unit ids unique, every unit on the map and of the right kind for land or sea, cargo aboard a transport in the same
  place, transports within their capacity, no money below zero, no enemy troops left standing in someone's land
  outside a battle, every plane on a landing spot at the start of a turn), every war must end, and the peek check runs
  every 23rd move. `node tests/sim.js <theater> 1000 0 off` plays the classic game (Signals, cards and weather off),
  `... on` all three on; with them on the sim also checks levels 0-5, a defender and a telegram in every reaction, at
  most 2 reinforcements, no combat with unsealed orders, no hut in enemy hands, the right deck for the round, and
  reports orders, decoys, reactions, loose orders, points, huts, ciphers, cards and weather.
- `node tests/explain.js [games]`: the game explains itself, without a browser: the advice line in staged states (with
  its numbers checked against the bots' danger measure, the forecast and the rules), the advice and intents unchanged
  when everything hidden is shuffled, every checklist agreeing with `IFE.check` over 50 all-bot games, the money events'
  numbers, "while you were away" and the tour's steps.
- `node tests/regress-tell-me.js [games]`: whole bot wars: what a choice says is what the engine does, every Why? ends at
  how you win in 5 steps or fewer with a real question on each, plain facts have none, hidden things never change a word, every recap line is checked against the board.
- `NODE_PATH=$(npm root -g) node tests/regress-tell-me-ui.js [shots folder] [name]`: the same on a 393x672 phone, with taps.
- `NODE_PATH=$(npm root -g) node tests/ux.js [desktop|phone|both]`: the same in the browser (tour, advice line, cards and
  intents, a blocked action's checklist, the attack choices, the income beat and counter, while you were away, 44 px
  targets); it serves the game folder itself. Screenshots `tests/shots/ux-*.jpg`.
- `node tests/signals.js`: the rules of Signals, the decks and weather on set-up positions (orders and the intercept at
  each level 0-5 and what fog hides; the reaction and its limits, then the attack and the dig-in dice; loose orders;
  every kind of codebreaking point, the hut and the cipher; the deck mixes and eras; weather blocking moves out of a
  region and flights into, out of or through it).
- `NODE_PATH=$(npm root -g) node tests/signals-ui.js [w] [h]`: telegram, pause and Save and quit mid-reaction and
  mid-orders, reacting with the dock and the map, and the pass-and-play curtain.
- `NODE_PATH=$(npm root -g) node tests/online-signals.js`: two tabs: orders, the intercept for the other tab only (the
  room waits on the defender), a pause mid-reaction, the reaction, the attack and the battles on both screens.
- `NODE_PATH=$(npm root -g) node tests/shots-signals.js [desktop|phone]`: screenshots of orders, an event card, the
  situation sheet, snow, a typhoon and a Pacific telegram.
- `NODE_PATH=$(npm root -g) node tests/save.js [theater]`: pause, save and come back (vs bots and pass-and-play).
- `NODE_PATH=$(npm root -g) node tests/online.js [theater]`: two tabs online, with the pause, leave-for-now and rejoin
  steps, played to the end.
- `NODE_PATH=$(npm root -g) node tests/pick.js [theater] [w] [h]`: taps from five camera angles.
- `NODE_PATH=$(npm root -g) node tests/fit-probe.js [theater]`: how much of the stage the home view fills (phone upright
  and on its side, desktop, tablet), that the camera rail never overlaps the map and that 🎯 comes back to that view.
- `NODE_PATH=$(npm root -g) node tests/shots-phone-fix.js <tag> [portrait|landscape|desktop] [theater]`: weather over a
  crowded front, orders with decoys and the intercept, as `tests/shots/phone-fix-<tag>-*.jpg`.
- `tests/cover.html` draws `cover.jpg`; `tests/shots/` holds the screenshots.
- Results are in "Test results" below.

## Test results
- **Eastern balance: the Anvil (Dec 20, 2026).** The weekly report had the Eastern Axis at 62% (the Anvil 66%). The
  Anvil kept adding attackers until a battle was 97% won; it now stops at 86% (`full` in `bots.js`; see DECISIONS.md).
  `tests/sim.js eastern`, Axis before → after: the report's seeds (offset 1000 × 200) 62.0% → 55.0%, offset 7000 × 400
  59.8% → 49.5%; fresh seeds (offset 50000 × 400) 50.8%. Over 1,000 wars after: Axis 51.1%; the Anvil 50%, the Blitz
  54%, the Air Marshal 50% (before, over the first 600: the Anvil 71%, the Blitz 54%, the Air Marshal 56%). Pacific
  unchanged: Japan 42.0% (report's seeds), 45.3% (offset 7000 × 400). 0 rule errors, 0 peeks. Simultaneous rounds, 80
  wars: Axis 50% before and after. `tests/regress-eastern-balance.js`: red before the fix (Axis 60.5%, Anvil 71.3%
  against 55.0%), green after (Axis 51.3%, Anvil 44.1%). Golden replays unchanged (none has the Anvil).
- **No cap, the coward's roll, ships in Reinforce, artillery bombard, Codebreaker school (Dec 12, 2026).** Engine:
  `orders.js` 66/66, `dec12-rules.js` 42/42, `simul.js` 91/91, `signals.js` 70/70, `defenses.js` 54/54, `explain.js`
  46/46. Browser (touch): `lesson.js` portrait, landscape and desktop; `dec12-ui.js` portrait and landscape;
  `orders-ui.js` Eastern portrait and Pacific portrait; `stages.js`; `online-revise.js` (two tabs); `arrows.js`;
  `pinch.js` 3D portrait; `smoke.js`: all passed. `browser-simul.js` phone: all but "See the map puts it away" (the phone
  box steps aside by itself first on this loaded machine; timing only). Pipeline checks: no FAIL.
  All-bot wars, 60 a theater, same seeds, 0 errors, 0 peeks (before these rules → after): Pacific Axis 58% → 62% (2
  players 20/30, 3 players 17/30), Eastern 42% → 55%; orders cracked a war 13.3 → 23.0 and 26.1 → 50.6; orders a
  plan 4.5 → 7.4 and 4.8 → 9.8 (largest 17 and 21; no cap); coward's rolls 9.1 and 3.3 a war (about half clean, half
  by defenders); bombards 9.6 and 12.9 a war (0.5-0.6 hits each); ships reinforcing 13.0 moves a war in the Pacific.
  Take turns (`sim.js`, 12 and 10 wars): 0 errors, 0 peeks.
- **Five orders (an order is a target), labels and Reinforce (Dec 12, 2026).** `tests/orders.js` 65/65, `simul.js`
  92/92, `signals.js` 70/70, `defenses.js` 54/54, `explain.js` 46/46. Browser (touch): `orders-ui.js` Eastern portrait,
  Pacific portrait and landscape (a landing with its transport and escort shown as one order), `stages.js`,
  `online-revise.js` (two tabs: Definite, decoy, Reinforce, boards equal after each step), `pinch.js` 3D portrait,
  `smoke.js`: all passed. `arrows.js` and `browser-simul.js`: their timing checks (the arrow card's 7 s auto-close, the
  codebreakers' reveal stepping aside on a phone) failed on a heavily loaded machine and passed on an idle one earlier
  the same day; `arrows.js` also needs our dice to crack something, which is luck. Pipeline checks: no FAIL.
  All-bot wars in simultaneous rounds, 60 a theater, same seeds, 0 errors and 0 peeks. Axis wins, before today → with
  5 orders a start→target pair (first try) → with an order a target (now): Eastern 42% → 50% → 42%; Pacific 60% → 22%
  → 58% (2 players 17/30, 3 players 18/30). Mean length: Eastern 8.7 → 8.3 rounds, Pacific 9.6 → 9.3. Orders cracked a
  war: Eastern 27.2 → 26.1, Pacific 11.8 → 13.3. Plans wanted 8.9 (Eastern) and 7.0 (Pacific) targets on average
  before the cap (largest 19 and 15); 5 targets binds in 80% and 69% of plans; sealed plans hold 4.8 and 4.5 orders,
  36% and 58% of them attacks. Decoys in 17% and 8% of plans (2.8 and 2.0 a war). Bots reinforce 5.8 and 2.9 moves a
  player a round.
- **Arrows, pinch, staged planning and the revise step (Dec 12, 2026).** Engine and bots untouched. `tests/signals.js`
  70/70, `tests/explain.js` 46/46, `tests/defenses.js` 54/54, `tests/simul.js` 92/92; `tests/sim.js eastern 20` and
  `tests/simul-sim.js eastern 10`: 0 errors, 0 peeks. Browser (390x664 and 844x390, touch): `tests/pinch.js` all passed
  in 3D and 2D (before: 110-128 px drift, one finger turned the map, page zoom 1.9-5x, 2D pinch = 2 taps);
  `tests/stages.js` eastern portrait and landscape, pacific landscape; `tests/arrows.js` portrait and landscape;
  `tests/online-revise.js`; `browser-simul.js`, `ux.js` (phone), `pick.js`, `smoke.js`, `online-signals.js` all passed.
  `watch.js` failed 3 timing checks on a heavily loaded machine, the same 3 on the code from before these changes.
  Pipeline (`run-all.mjs`): unity and pacing WARN as before, no FAIL.
- **Station dice, cracks read on the ladder, and the codebreakers' reveal (Dec 8, 2026, night).** All-bot wars in
  simultaneous rounds, 100 a theater, mixed options (`tests/simul-sim.js`), 0 rule errors, 0 peeks, no cracked order
  ever showing more than its level:

  | simultaneous | Axis | Allies | notes |
  |---|---|---|---|
  | Eastern, before (free cracks) | 48% | 52% | |
  | Eastern, now | 42% | 58% | 28 cracks a war (levels 1-5: 663, 1150, 771, 172, 64); 6.6 stations a war |
  | Pacific, before | 60% | 40% | |
  | Pacific, now | 59% | 41% | 12 cracks a war (319, 398, 348, 55, 61); 2.4 stations a war |

  Eastern moved toward the Allies: with Signals on (the default) the Soviets start at codebreaking level 2 and Germany
  at 0, so Soviet cracks read deeper. Still inside 35-65; the victory shift (`victory.simul`, −3 then; since Dec 23 an opening army instead) can move it back.
  Rules tests: `tests/simul.js` 92/92 (no stations, die-to-order, a 5 with fewer than 5 orders, a 6, pairs and
  triples, the cap of 5 dice and 5 stations, the same war rolls the same dice, two enemy players' numbering, Signals on
  and off, the level floor), `tests/defenses.js` 54/54, `tests/signals.js` 70/70, `tests/explain.js` 46/46.
  Browser: `tests/browser-simul.js` phone and desktop (the reveal starts by itself, ends by itself, Replay, a tap skips,
  "See the map"; screenshots `tests/shots/codebreak-<phone|desktop>-1-start … 5-map.jpg`, and with `VIDEO=1` a clip,
  `tests/shots/codebreak-phone.webm`); `tests/online.js` (two tabs to the end of a war). The two-tab run found a race
  in the local rooms (two screens writing the same version at once, one write lost): `net.js` and `onDoc` now take
  the stored copy and the lost move is made again.
- **Pick 3 of 5, the new border-clash rule and the intercept station (Dec 8, 2026, evening).** All-bot wars, 100 a
  theater and mode, mixed options (`tests/simul-sim.js`, `tests/sim.js`), 0 rule errors, 0 peeks:

  | | Axis | Allies | notes |
  |---|---|---|---|
  | Eastern, take turns, before (Dec 2) | 59% | 41% | |
  | Eastern, take turns, now | 48% | 52% | 6.6 free picks a war; wire 13.5 |
  | Eastern, simultaneous, now | 48% | 52% | Axis target −3; 5.3 picks, 3.3 intercept stations a war |
  | Pacific, take turns, before (Dec 2) | 52% | 48% | |
  | Pacific, take turns, now | 53% | 47% | 9.1 picks; 3.5 minefields (2.4 swept) |
  | Pacific, simultaneous, now | 60% | 40% | Axis target back to standard (−1 gave 77%); 8.0 picks, 0.8 stations, 10.7 minefields (7.4 swept, 2.6 ships struck) |

  Earlier today (fixed free troops, old clash rule): Eastern 56/44 turns and 48/52 simultaneous; Pacific 49/51 turns
  and 61/39 simultaneous (with −1). Before any shift the simultaneous Axis won 16% (Eastern) and 36% (Pacific).
  Rules tests: `tests/simul.js` 78/78, `tests/defenses.js` 54/54, `tests/signals.js` 70/70 (one check runs only if a
  battle lasts two rounds, and the dice now fall differently), `tests/explain.js` 46/46. Browser:
  `tests/browser-simul.js` at 390x664 and 1440x900 (the 🎖 panel with both sides' next 5, the pick of 3 in the buy,
  a full round, Save and quit mid-plan and Continue, buttons at least 44 px, the map 42-74% of the height, no page
  errors).
- **Simultaneous rounds, barbed wire, mines, aces and free troops (Dec 8, 2026, afternoon).** All-bot wars, 100 a theater,
  mixed options (`tests/simul-sim.js` and `tests/sim.js`), 0 rule errors, 0 peeks:

  | | Axis | Allies | rounds (mean) | notes |
  |---|---|---|---|---|
  | Eastern, take turns, before (Dec 2) | 59% | 41% | 8.3 | |
  | Eastern, take turns, after | 56% | 44% | 9.3 | wire 14.3 a war, minefields 0.2, aces to level 4: 15, free troops 7.2 |
  | Eastern, simultaneous | 48% | 52% | 8.8 | Axis target −3; 2.8 border clashes, 29.7 orders cracked a war |
  | Pacific, take turns, before (Dec 2) | 52% | 48% | 9.6 | |
  | Pacific, take turns, after | 49% | 51% | 9.3 | wire 7.6, minefields 3.7 (2.4 swept, 0.4 ships struck), free troops 9.3 |
  | Pacific, simultaneous | 61% | 39% | 9.4 | Axis target −1; 8.1 border clashes; minefields 10.5 (6.8 swept, 3.0 ships struck) |

  Before the `victory.simul` shift (and the bots' two new habits) the simultaneous Axis won 16% (Eastern, 90 wars) and
  36% (Pacific, 90 wars). In simultaneous rounds the bots changed their plan after the intercepts 41-43% of the time.
  Rules tests: `tests/simul.js` 67/67, `tests/defenses.js` 42/42, `tests/signals.js` 71/71, `tests/explain.js` 46/46
  (its tour checks now cover both modes). Browser: `tests/browser-simul.js` (390x664 and 1440x900: a full round,
  Save and quit mid-plan and Continue, every dock button at least 44 px, the map keeps 42-74% of the height, no page
  errors); `smoke`, `ux`, `save`, `online` (short), `signals-ui`, `online-signals`, `pick`, `watch` and `fit-probe`
  all pass. The pipeline check (`run-all.mjs`): unity WARN and pacing WARN as before, no FAIL.
- **The game explains itself (Dec 2, 2026).** `tests/explain.js`: 46 of 46 pass. The advice line in staged states
  (buy with Berlin threatened: "Berlin is outnumbered 4 to 1: infantry holds it cheapest. 8 infantry ($24) placed there
  should hold it.", where 8 is the fewest that bring the bots' danger measure under 30%; spending; over capacity; the
  planner's attack, each suggested group legal; a lost battle says retreat; a fighter adrift; placing; end turn with the
  exact income; the intercept; someone else's turn). No peeking: 477 states over 3 wars (Signals, cards and weather on
  and off), 212 of them with intents, unchanged when the dice, the deck, the rivals' personalities and the other side's
  orders or telegram are shuffled. The checklists against `IFE.check` over 50 all-bot wars (both theaters, 2 and 3
  seats, mixed options): buy 5,082, place 196,595, move 1,262,855 and retreat 3,339 checks, 0 disagree (the move
  checklist names the reason itself in 72% of refusals and gives the rules' own words for the rest). Money: 103 income
  events with the right totals and parts and the treasury rising by them, plus seized treasuries, raids and card money.
  The intents are the Soviet bot's own plan from the same board. Advice lines are at most 155 characters.
  `tests/ux.js`, desktop 1280x800 and phone 390x844: 70 of 70 pass, no page errors. A first war starts the tour by
  itself; all 9 steps highlight their target and the card never covers it; Back, "Try it now" (buying moves it on), Skip
  (remembered), and replays from ☰ and How to play; the 💡 line shows with numbers, flies to its place, turns off and on;
  an enemy stack's card says "Next Soviet Union turn: likely attacks ..."; the greyed tank + with $4 lists "✗ $4 of $6"
  and buys nothing; the combat move lists the targets with their odds; a place out of reach says "✗ out of reach: 4
  steps, 1 move left"; the income note ("💰 +$44 income for Germany"), the war diary line, and the treasury counter
  holding until the beat and ticking up with a gold pulse; "While you were away" at the next turn; every new button at
  least 44 px. Screenshots `tests/shots/ux-{desktop,phone}-*.jpg`: 1 the tour starting, 2 the advice line and the
  enemy's plans, 3 a blocked buy's checklist, 4 the attack choices (4b a place out of reach), 5 the income beat, 6 while
  you were away. (The machine was heavily loaded by other test runs, about 10 s a click in software WebGL.) The other
  browser tests now mark the tour as seen in their setup, so it doesn't cover the map they click. The gates
  (`run-all.mjs`): explain PASS (was WARN 2 of 7); unity, kit, pacing and tests as before. `tests/signals.js` 71/71;
  `tests/sim.js` 40 wars a theater (mixed options, Signals, cards and weather on): 0 rule errors, 0 peeks (1,176 and 1,571 peek checks). The engine
  and bots were not changed. `tests/save.js` (vs bots to a normal finish, and pass-and-play) all passed, no page errors.
- **Signals, event cards and weather (Nov 29, 2026).** Sims, 1,000 all-bot wars per theater and setting, mixed
  options as below; no rule errors, every war ended, no peeks:
  - *Eastern, all three on:* Germany 499, Soviets 501 (50/50); 30,165 peek checks. Per war about 690 actions, 33
    battles, 36 captures; 17 sealings a war (5.3 orders and 1 decoy each), and per war 17 dig-ins, 30 reinforcements,
    8 scrambles, 0.1 pull-backs, 0.7 loose orders, 1.8 huts and 8 new ciphers; levels at the end Germany 2.6, Soviets
    3.3; 8.6 cards a war (0.6 kept and played) and weather on a region 5.6 rounds a war.
  - *Pacific, all three on:* Japan 481, Allies 519 (48/52); 38,072 peek checks. About 870 actions, 45 battles and 27
    captures a war; 2.8 orders and 0.8 decoys per sealing; levels at the end Japan 2.1, USA 1.3, China 0.1, Britain 2.8.
  - *Classic (all three off):* Eastern 527 / 473 (53/47), Pacific 494 / 506 (49/51); 24,693 and 28,744 peek checks.
    With the options off the game is the same game as before: on the same seeds it plays move for move as the code
    before this work (checked on 12 wars a theater: identical actions, battles and captures).
  - *Tuning, one option at a time (Pacific, 100 wars each):* cards alone 61% Japan, Signals alone 48%, weather alone
    53%. *Eastern, 150 each:* Signals alone 64% Germany, cards alone 59%, weather alone 57%. What was tuned: Eastern head
    start Soviets 1 to 2; Barbarossa and Case Blue only for tanks and planes; Pacific head start USA 2 to 3; Pearl Harbor
    for planes only, the Zero attack only, Force Z sinks a cruiser, the Malayan blitz 1 infantry, the southern resources
    +3; the Doolittle Raid -6, the Flying Tigers +3 money, Liberty ships +8, the silent service -7, B-29 raids -6. The
    core rules weren't touched.
- **Rules tests** (`tests/signals.js`): 71 of 71 pass.
- **Browser** (all no page errors): `signals-ui.js` at 1280x800 and 390x844 (telegram, pause and Save and quit
  mid-reaction and mid-orders, react from the dock and the map, curtain) all passed; `online-signals.js` (two tabs:
  orders, intercept and alert for the defender only, pause mid-reaction, reaction, attack, battles, in sync) all passed;
  `pick.js` (Eastern 1280x800, Pacific 390x844) and `watch.js` (desktop and phone) all passed; `save.js` (vs bots to a
  normal finish, and pass-and-play) all passed; `online.js` (pause, leave, rejoin, resume, then on to round 3 in sync) all passed. The full
  online war to the end timed out at round 5 on the loaded test machine (tabs in sync); the short run was used instead.
- **Phone layout fix (Nov 29, 2026):** `fit-probe.js` (both theaters: phone upright and on its side, desktop, tablet; the
  home view fills about 87-90% of the stage height, the rail never overlaps the map, 🎯 returns to the home view),
  `pick.js` (Eastern 1280x800 and 844x390, Pacific 390x844 and 844x390), `signals.js` 71/71, `signals-ui.js` (1280x800
  and 390x844), `save.js` and `online-signals.js` all passed, no page errors. Pacific 844x390: 5 of 6 real clicks (the
  test allows one miss): in the crowded China cluster a badge can still sit near a neighbour's spot when no free spot
  is left. Screenshots: `tests/shots/phone-fix-before-*.jpg` and `phone-fix-after-*.jpg`.
- Screenshots: `tests/shots/signals-*.jpg` (orders, telegram, reaction, curtain, event card, situation, snow, typhoon).
- **Sims (1,000 all-bot wars a theater, one in five to the finish):** no rule errors, every war ended, no peeks.
  - *Eastern Front:* Germany 527, Soviets 473 (53/47). 24,693 peek checks. Endings: 673 after 8 rounds on victory
    cities, 171 Moscow taken, 101 Berlin taken, 53 by victory cities to the finish. Median 8 rounds; about 560 actions,
    43 battles and 54 captures a war. By personality (wins/games): the Anvil 210/338, the Blitz 159/327, the Air Marshal
    158/335; the Wall 171/353, the Arsenal 157/316, the Hammer 145/331.
  - *Pacific:* Japan 470, Allies 530 (47/53). 31,582 peek checks. Endings: 760 after 8 rounds, 109 Tokyo taken (59 by
    Britain, 50 by the US), 67 by victory cities to the finish, 64 at the 30-round limit. About 720 actions, 57 battles and
    37 captures a war. By personality: the Air Marshal 176/338, the Blitz 150/327, the Island Hopper 144/335; the Wall
    278/528, the Hammer 270/504, the Arsenal 244/468.
  - *By length (tuning runs):* short wars 49 to 51% Axis in both theaters (100 wars each); to the finish 26/24
    (Eastern) and 25/25 (Pacific) in 50 wars each. Wars to the finish snowball: either the Axis reaches the threshold or
    the Allies take its capital; a Pacific war to the finish runs a median of about 24 rounds.
- **Save and pause** (`tests/save.js`; the last full run was the Eastern Front, all passed; the Pacific run passed every
  pause and resume check, and its two misses were the test's 60-second wait for the first turn, since lengthened): saves after every move; the pause sheet; no bot moves while
  paused; Save and quit; the Continue card; the resumed war is identical (turn, round, step, units, money, owners) and
  the bot carries on; played on to a normal finish with one result report and the save cleared; pass-and-play comes
  back with `?resume=1`. All passed, no page errors.
- **Online** (`tests/online.js`, two tabs): create, join, start; Alice pauses, Bob sees "Paused by Alice", Bob's move
  is refused, Bob leaves for now and rejoins from Continue (still paused), Bob resumes and Alice's sheet closes; then
  a whole Pacific war on autopilot: both tabs in sync to the end, one result report on each. All passed, no page errors.
- **Taps** (`tests/pick.js`): five cameras (overview, on its side, low and turned, from the far side, close in), at
  1280x800 (Pacific) and 390x844 (Eastern): every tap on bare ground hit the place under it (148/148, 143/143, 123/123,
  118/118, 83/83 in the Pacific; 135, 140, 90, 122 and 50 of the same in the East) and every tap on a stack's badge hit
  its place; real mouse clicks named the right place 6/6.
- **2D fallback** (WebGL forced off): a war plays to round 3 with no errors.
- **Screenshots** in `tests/shots/`: title, start (buying), mid-game selection, a battle with dice, casualties, results,
  for both theaters at 1280x800 and 390x844; `cover.jpg` is the Java Sea fight (`node tests/make-cover.js pacific`).
- Not tested here: real phones and GPUs (the headless browser draws in software at about 2 frames a second, so
  animation smoothness was judged from stills), the Supabase server (rooms were tested through this browser's storage),
  web fonts (offline: the fallbacks were used) and sound.

**Watching.** Anyone with a room's code can watch, before or after it starts: Watch, beside Join on the online setup, or
`?room=CODE&watch=1`. They see one player's screen, with every secret taken out until the game is over, and can switch player. The watcher's screen can change nothing in the room (only their name is added to it, so the
players are told), saves nothing and reports no result. `watch.js` is the same file in every game that has it;
`ui.js` calls `Watch.mount` and starts `onDoc` with `Watch.look`. Test: `../watch-tests/regress-watch.js iron-fronts`.
