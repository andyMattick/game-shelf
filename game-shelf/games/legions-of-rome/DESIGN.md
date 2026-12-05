# Legions of Rome: design notes

The README holds the rules of the classic game and every update. This file keeps the dated design decisions that
need more room than a README line.

## Simultaneous orders (Dec 5, 2026)

Andy: a setup option, **"Simultaneous orders"**, off by default. With it off the game plays exactly as before (one
Caesar at a time; `tests/sim.js` gives the same numbers to the last digit). With it on, every Caesar acts at once and
the marches are revealed together. Andy wrote the battle and collision rules himself and revised swaps and long
marches the same day, then added the token, the timer, a diplomacy round and sealed bids; the versions below are his
latest. Where he hasn't ruled, the default is marked **(default)**, and readings of his words that he should confirm
are marked **(flagged)**.

Each sentence names its rule in `engine.js` (the "Simultaneous orders" section; `LR.SIM_RULES` lists them).

### The round
1. **Tribute** (`simTribute`): at the start of each round every Caesar who holds his home collects tribute at once
   (halved for an oathbreaker), as in the normal game.
2. **Buy** (`simBuy`): everyone buys and places at the same time, in secret. Purchases wait in that Caesar's private
   orders and are paid for and placed only when everyone is done (`simBuyReveal`, in token order); until then the
   others see only who is done. Prices, limits and places are the normal ones.
3. **Sealed bids for mercenaries** (`sealedBid`): during the buy, each Caesar may bid talents, in secret, on any band in
   the market. The lowest bid allowed is that Caesar's own price for the band (so holding its homeland still makes it
   cheaper). Talents bid are held back while you buy, so you can't overspend. When the buys are placed, the best bid
   takes each band (ties by token order) and pays its bid; the others pay nothing. The guerrilla rules (no peace with
   the province's owner, nobody else's troops there) are checked after the bids are settled; a winner who fails them
   loses the band to the next best bid.
4. **Orders** (`simOrder`): everyone plans marches at the same time, in secret, with the march-planning screen. A
   leader gets one order; galleys may sail on their own. Mustering is allowed in the buy and orders phases.
5. **Reveal and moves** (`simReveal`): all orders show as arrows, then swaps and ambushes are settled, then every march
   moves at once.
6. **Battles** (`simBattle`): every province or sea with enemies in it after the moves has a battle; battles are fought
   one after another, in token order, each shown in full in the arena or on the map.
7. **Diplomacy** (`simDiplomacy`): every Caesar writes offers in secret (to whom and what: peace with or without
   prisoners, a ransom, or talents for a general). They are revealed and delivered all at once. Each receiver answers
   each offer agree or disagree, in secret and at the same time (no counter-offers). Accepted deals take effect in
   token order; a deal an earlier one made impossible fails, with the reason. Envoys travel only in this round.
8. **Pass the token** (`token`): the next Caesar in turn order takes the first-player token, and the next round starts.

### The first-player token (`token`)
One Caesar holds the token (🦅 by the name). Anything that needs an order goes in turn order starting from the token
holder: the order buys are placed and bids are tied, the order of swaps, ambushes, parting shots and battles, ties
for the biggest army, and the order accepted deals take effect. It passes to the next Caesar each round.

### Battle and collision rules (Andy's)
- **Parting shot** (`parting`): if your army leaves a province an enemy is marching into, the attacker gets one free
  roll at your army as it leaves; then the attacker takes the province if it is empty.
- **Swap** (`swap`): if two armies swap places (A goes to B while B goes to A), they fight one round of battle, all
  rolling at once. Then both decide at the same time, in secret, to **fight** or **retreat** (`swapChoice`).
  - Both retreat: they just switch places. Each army goes on to the province it was marching to, with no more rolls.
  - Both fight: normal battle rules, to a finish (rounds all at once); the winner goes on to the province it was
    marching to.
  - One fights, one retreats: the fighter gets a parting shot at the retreater, a run-away attack (`runaway`). Then the
    fighter chooses where to go, either of the two provinces (`swapGo`). The retreater falls back to a province next to
    the one it started from (`swapFallback`).
  - **(flagged)** "Next to" means a neighbouring province the retreater owns, or one with no enemy troops in it (not
    the fighter's starting province); the retreater picks it with its secret choice. If there is none, it falls back
    to its own starting province if the fighter didn't choose that; otherwise the army is lost (its troops are gone and
    its leaders are captured by the fighter).
- **Passing through** (`passThrough`): marches of two or more steps still move all the way. When a march passes
  through contested land on the way, the army is attacked there once, a one-time roll ("Ambush on the road!").
  Contested land is a province held by an enemy, or one enemy troops are marching into or will fight in this round,
  judged from the orders as revealed. The roll comes from the enemy troops in that province (the biggest enemy army
  there, staying or arriving; ties by token order); with no enemy troops there, there is no roll. After the roll the
  marcher chooses (`passChoice`): **stay and fight there** (a normal battle; nobody gets a first roll, since the marcher
  moved) or **pass through** to its destination, where the next contested province on the way, if any, attacks it
  again. Road marches pass through every city on the road. A legion wiped out by the roll stops where it started.
- **Holding firm** (`holdFirm`): if you are attacked and your troops did not move, they roll first, a free volley. After
  that everyone rolls at the same time, including the troops that just rolled. If nobody in the battle stayed put,
  everyone rolls at the same time from the start (`clash`).
- **Reinforcing** (`reinforce`): if you march into your own province while it is under attack, only the troops that
  were already there get the free first roll; the arriving troops join from the simultaneous rolls on.
- **Bought troops stay put** (`boughtStay`): troops bought this round count as "stayed put" (and, as in the normal
  game, can't march the round they are bought).

### The timer (`timer`)
In every secret phase the screen shows who is done (✓) and who is still deciding. When only one Caesar is still
deciding, a countdown starts on him: a setup option, Off, 30, 60 (default) or 90 seconds. When it runs out, what he has
is sent: the buys placed so far, the orders planned, no offers, and "disagree" to offers not answered; a swap choice
becomes "retreat", a pass-through choice "pass through", and "where to go" becomes "stay in my own province".
- **(flagged)** Bots are never timed, and a person playing only against bots isn't timed either: the timer runs only
  when two or more people are in the war.
- Online, no two clocks are compared. The room stores the deadline as a length and the room revision that started it;
  each screen counts down from when it received that revision, and the expiry is written as an ordinary engine action
  (`timeout`), which `LR.check` accepts only for the last Caesar still deciding, so a late or early clock can't push
  anyone else along. The round advances only through that check.

### Gaps, with the defaults chosen
- **Meeting in an empty province** (`meet`, default): two or more Caesars marching into the same empty province all
  roll at the same time; the last side standing takes it.
- **Three or more sides** (`melee`, default): each round every side rolls its dice at once. A side's dice aim at the
  province's owner while the owner has troops there; the owner, and everyone once the owner is gone (or where nobody
  owns it), aims at the biggest enemy army there (ties: token order). Treaty partners never aim at each other. Hits
  are taken after everyone has rolled, and no unit is hit twice in one round.
- **Treaties** (`simTreaty`, default): an order can't go into a treaty partner's land or armies (in this mode a march
  can't break a treaty). Treaties are signed only in the diplomacy round, so no order is ever cut off mid-phase.
- **Battles are fought to the end** (default): orders are given before the reveal, so a battle here has no Retreat
  button; the swap and pass-through choices are the mid-reveal decisions.
- **Simultaneous rounds** (default): every round after the free volley, every side rolls at once against the armies as
  they stood at the start of the round, and the hits are taken together. If every side is wiped out in the same round
  it is a draw (`draw`): nobody wins, and the leaders there who don't own the province go home.
- **Inflation** (default): it rises at the end of a round, from the tribute counted then, so everyone buys at the same
  prices in a round.
- **Galleys** (default): galleys sail and carry legions in one step; enemy galleys that end in the same sea fight a sea
  battle with the same Holding firm rule (galleys that didn't sail are the ones that stayed put). A legion carried by
  sea lands in one step (no pass-through on the water).
- **"Gold" in deals (flagged):** Andy listed "gold" among the deal kinds; the game's deals already carry talents
  (ransoms and buying generals), so no separate gift of talents was added.
- **A treaty runs out with both armies in one province** (default): treaty partners may share a province (both
  marched into it); if the peace then runs out, they fight in the next battles step, both counting as stayed put.
- **A 6 always hits** (default): two armies that both marched into snow roll at −1, which could leave a catapult
  needing a 7; in this mode a 6 always hits, so no battle can stall.
- **Who sends the reveal along** (default): the reveal moves one beat at a time (`step`, an action anyone in the war may
  send; the host's screen sends it online, the device sends it offline), so every screen sees the same beats.

- **A captured Caesar's legions beside the captor's enemies** (`inheritStandoff`, default, both modes): his legions now
  serve the captor. Where they stand beside someone at war with the captor (they were at peace with the old owner, so
  no battle was fought there), they march to the captor's own or unowned land next door with no enemy in it; with
  nowhere to go they disband. Found by the 300-game sim (two treaty partners met in an empty province, then one of them
  was captured elsewhere).

### What is hidden, from whom
Each Caesar's purchases, bids, orders, offers, answers and secret choices (swap, where to go, pass-through) are in
`st.sim.priv[pid]`. `LRHelp.view` removes every other Caesar's, and bots decide from the same projection
(`LR.simProj`), so they never see another Caesar's secrets (`tests/nopeek.js` shuffles them). "Done" is public, so the
screen can say who we are waiting for; bids are shown once they are settled, and offers once they are delivered.

## Resources (Dec 5, 2026)

Andy: a setup option, **"Resources"**, off by default, in both normal turns and simultaneous orders. With it off the
game plays exactly as before (`node tests/sim.js 300` gives the same numbers to the last digit, and old and new engines
give byte-identical wars in both modes). Wood and stone only; talents stay the money. Where Andy hasn't ruled, the rule
is marked **(default)**; readings of his words he should confirm are marked **(flagged)**.

Each sentence names its rule in `engine.js` (the "Resources" section; `LR.RES_RULES` lists them). The numbers live in
data tables at the top of that section (`RBASE`, `RES_ITEMS`, `SKILLS`, `CRAFT_TYPES`) so they can be edited.

### The land
1. **Placement** (`resPlace`): random each game from the game's seed (its own hash, never the battle dice); each home has
   a wood province and a stone province 3 to 5 steps away by land.
2. **Extra land** (`resPlace`, default): about 1 more wood or stone province for every 5 other provinces (7 to 9).
   They show on the map as a log or a stone block, and in the map key.
3. **Start** (`resStart`, default): everyone starts with 3 wood and 3 stone in the store at home.

### Workers and mines
4. **Workers** (`haul`): a new unit, 5 talents (default), bought at home like troops (several at a time); they need no
   general and never fight.
5. **Mines** (`mineBuild`): 20 talents (default) on wood or stone land you hold; nothing comes out of the land without one.
   A mine stays with its land, so whoever takes the province gets it (default).
6. **Slots** (`mineSlots`): a mine holds up to 3 workers or craftsmen, the owner's, set to "mine", of the right trade.
7. **Yield** (`mineYield`, `minYield`): each round a mine gives 1 with 0 or 1 worker, and 1 per worker with 2 or 3.
   In the normal game it comes at its owner's tribute, on top of the tribute (default); in simultaneous orders at the
   start of the round.
8. **Piles** (`mineYield`): the output piles up at the mine with no cap and can't be spent there.
9. **Hauling** (`haul`): a worker can be set to haul instead of mine; he moves like a soldier (1 province, any distance
   on your own roads), only into your own or unclaimed land with no one else's army in it.
10. **Load** (`haulCap`, `load`): a hauler carries at most 10; standing on land you hold, he loads from the pile there.
11. **Unload** (`unload`): at a province with one of your cities he unloads into your store, and only then can it be spent.
12. **Sieges** (`siegeStops`, default): a besieged province yields nothing and can't unload (sieges are a
    simultaneous-orders option).

### Capture
13. **Taking a province with someone else's workers** (`resCapture`): they are held, and the new owner chooses (`recruit`)
    to pay 5 talents each (default, times inflation) to bring them in, or (`kill`) to kill them for free.
    In the normal game the choice is made on the captor's turn; undecided at the end of the turn means kill (default).
    In simultaneous orders it is a secret choice made by every captor at once after the battles (timer: kill).
    If the talents run out while recruiting, the rest are killed (default).
14. **Loot** (`loot`): each of the capturing army's legions takes up to 10 wood and stone as loot: the caught haulers'
    cargo first, then the pile there (default: as much as fits, automatically (flagged)).
15. **Loot goes home** (`lootUnload`): the loot rides with the legion and is unloaded at one of its Caesar's cities,
    like a haul. A legion's loot drops on the pile if its leader is captured (default).
16. **Left behind** (`abandoned`): anything not stolen sits there and belongs to nobody until someone who holds the
    province hauls it away (a pile is open to whoever holds its province).
17. **A captured Caesar** (`resInherit`, default): his store, workers and craftsmen go to the captor, like everything
    else; captives he was holding go free.
18. **Trade partners** (default): workers of a Caesar you are at peace with are never captured.

### What resources buy (never required)
19. **Prices** (`resPrice`): galleys use wood, catapults stone, cities both; without them the price is x2 (galley 50,
    catapult 80, city 60).
20. **Discounts** (`resPrice`): each wood spent on a galley is -10, each stone on a catapult -15, each wood or stone on
    a city -10.
21. **Floor** (`resFloor`): never below half the base price: galley 13, catapult 20, city 15.
22. **Cities** (`cityBoth`): a city goes below its base price only with at least 1 wood and 1 stone spent.
23. **Inflation** (`resPrice`): multiplies the base as now; the discount per resource is multiplied too (default), so
    the same 4 wood still reach a galley's floor.
24. **Spending** (`resPrice`): you say the most wood and stone you will spend; the engine spends only what lowers the
    price (the cheapest way, then the fewest resources). The buy screen offers your whole store by default, with
    "Keep my wood and stone" to pay in talents only.

### Craftsmen
25. **The pool** (`craftPool`): individuals, each with a Roman name and one skill; each round about 2 wood and 2 stone
    types are offered (1 to 3 each), plus the Jack of all trades about 1 round in 20; the same for everyone.
26. **Normal game** (`craftHire`): hired on your buy step at the minimum bid, like a mercenary band; a craftsman hired is
    gone until the next round. He joins at your home (default).
27. **Simultaneous orders** (`craftBid`): sealed bids in the secret buy, at least the minimum, held back from your
    talents; the best bid wins and pays, ties by the token, the others pay nothing.
28. **Minimum bids**: 12 to 22 by skill (`SKILLS`); 15 counts as 2, 22 doubles output, Jack 17 (default); times
    inflation (default).
29. **Trades**: a wood craftsman works only a wood mine, a stone craftsman only a stone mine, the Jack either. Any of
    them can haul.
30. **Skills** (one each): counts as 2 workers; doubles his mine's whole output (two doublers still give x2);
    muleteer (`haulCap`: carries 25, one extra step); quartermaster (`quartermaster`: his mine's output goes straight to
    the store); foreman (`foremanFlee`: fights like 1 infantry, and his Caesar's people in his province flee to the
    nearest province that Caesar holds instead of being captured; he goes with them); engineer (`engineerHalf`: fights
    like 1 infantry, a mine in his province costs half, `siegeBonus` +1 to attackers in a siege); shipwright
    (`shipwright`: one more wood counts on a galley, once at least 1 is spent (flagged)); mason (`mason`: likewise one
    more stone on a city); sapper (`siegeBonus`: +1 to attackers in a siege); raftsman (`raftsman`: moves across one
    sea to its far coast); bowyer (fights like 1 infantry); surveyor (`surveyor`, pick one: survey the province he
    stands in, yours or unclaimed with no resource, to make it stone land, or work a mine for +1; once he surveys, the
    +1 is gone).
31. **Fighters** (`fighter`): a foreman, an engineer or a bowyer joins a battle in his province as 1 infantry and steps
    out after the battles if his side still has infantry there; otherwise he fell. With no troops beside him he can't
    hold the province: when it is taken he falls fighting (default). Only non-fighters can be captured.
32. **Siege skills** (`siegeBonus`, flagged): sieges exist only with simultaneous orders and Sieges on, so the sapper's
    and engineer's +1 only works there.

### Trade
33. **Deals** (`resTrade`): wood, stone and talents can be traded in deals ("Trade goods": give some, ask some back), in
    normal diplomacy on your own turn and in the diplomacy round of simultaneous orders; both sides must still have the
    goods when it is accepted.

### Simultaneous orders
34. **Secret buy**: workers, mines and the wood and stone you spend go in the secret buy; craftsmen by sealed bid.
35. **Secret orders** (`haul`): moving a worker or craftsman is an order like a march, revealed together.
36. **Ambush** (`haulAmbush`): a hauler passing through contested land takes the pass-through roll there (4+): hit, he
    is lost and his cargo drops on the pile there (flagged: "cargo too"); missed, he goes on. Workers never fight, so
    there is no stay-or-pass choice.
37. **Kill or recruit**: a secret choice like the swap and siege choices, made by every captor at once after the
    battles.
38. **Jobs** (default): setting a worker to mine or haul is public and takes effect at once, like a muster.

### Bots and what is hidden
39. **Public** (`resPublic`): resource land, mines, piles, every store, workers, haulers and their cargo are public,
    like gold. Secret buys, bids and orders stay secret in simultaneous orders (`LRHelp.view` hides them; the no-peek
    test shuffles them).
40. **Bots** (default): buy mines on resource land they hold and 3 workers a mine (the Builder and the Wall more), walk
    miners to a mine of their trade, set haulers to carry piles to the nearest city, hire craftsmen whose trade fits a
    mine they hold (by building appetite), recruit captives when the treasury can spare it, and always spend wood and
    stone for the discount; all from what every player can see and never with the game's dice.

### Open questions for Andy (resources)
- Your example "Galley 25 → 15 with 1 wood" doesn't match your price rule (no wood: 50; 1 wood: 40). Built to the rule;
  the shop shows "50 → 40 with 1 wood". Which did you mean?
- A mine yields 1 a round even with no workers (your minimum). In the sims bots dig more than they spend and end with
  120 to 170 wood and stone in store. Lower the minimum to 0 with no workers, or add more uses?
- Taking a home: talents are seized; should the store of wood and stone be seized too (it is "stored at home")? Built:
  no.
- Loot is taken automatically, as much as fits (10 a legion). Should the captor choose?
- Should the sapper's and engineer's +1 also apply to attacking a walled city in normal turns (there are no sieges there)?
- Surveyor: built as "survey the province he stands on (it becomes stone land), or +1 working a mine". Should he also be
  able to find wood?
