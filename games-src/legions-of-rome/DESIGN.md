# Legions of Rome: design notes

The README holds the rules of the classic game and every update. This file keeps the dated design decisions that
need more room than a README line.

## Every war its own map (Dec 7, 2026; every game)

Andy's decisions, built as asked; our defaults are marked **(default, flagged)**.

### More land (`map.js`: `PROV`, `SEAS`)
- The board now runs from lon −13 to 56 and lat 21 to 59.5 (was −11 to 43 and 25.5 to 56.5), on the same grid, with real
  coastlines added for Caledonia, the Norwegian coast, the Caspian, the Persian Gulf, the Red Sea down to Nubia and the
  Saharan coast. 78 base provinces (Roman-era names) and 23 seas:
  - **Britannia** (8, replacing the one Britannia): Cantium, Flavia, Britannia Prima, Dumnonia, Brigantia, Valentia,
    Caledonia, Hibernia.
  - **The east** (10): Colchis, Iberia, Albania, Atropatene, Adiabene, Babylonia, Characene, Media, Parthia, Hyrcania.
  - **Greece and the islands** (7): Thessalia, Aetolia, Attica, Laconia, Euboea, Rhodus, Lesbos.
  - **Africa** (7): Gaetulia, Sitifensis, Byzacena, Phazania, Ammonium, Thebais, Aethiopia (Egyptus is now spelt
    Aegyptus).
  - **New seas**: Mare Hibernicum, Oceanus Caledonius, Mare Thracium, Mare Caspium, Sinus Persicus, Sinus Arabicus (the
    last three are closed waters: a galley launched there stays there). Euboea–Attica is crossed on foot (like
    Sicilia–Neapolis); Lesbos and Rhodus need a galley from Asia.
  - Each province carries its own terrain (desert for sandstorms, high ground for winter snow) and a region (Hispania,
    Gallia, Illyricum, Graecia, Asia Minor, Caucasus, Oriens, Parthia, Mauretania, Africa, Libya, Aegyptus, Britannia...).
- The land's edge at the wilderness wanders (a smooth noise over the grid) instead of running in straight lines, so the
  big desert provinces (Phazania, Aethiopia, Gaetulia) no longer look like octagons; the borders between provinces are
  grown as before. The classic board is untouched.
- These are not the expansion campaigns; they are more land on the main map.

### Sized to the players: no two maps the same (`generate`, `mergeGroups`, `mergedMap`)
- **About 12 provinces a player (default, flagged)**: 24 for 2, 36 for 3, 48 for 4, 60 for 5, 72 for 6 (of the 78).
- Neighbouring provinces merge from the seed: the lightest first (by tribute, size and parts), a little at random, so the
  board looks the same but its borders differ every war. Islands merge only across their straits (Sardinia with Corsica,
  Lesbos and Rhodus with Asia, Sicilia with Neapolis); Hibernia, Creta and Cyprus stay alone.
- **The merged name**: "Gallia (Narbonensis + Aquitania)" when the parts share a region, "Hispania + Baetica" when one
  part has the region's own name or the regions differ; **on the board the short form (default, flagged)**: the region
  ("Gallia") when no other province on that map uses it, else the biggest part's name. The card shows the whole name.
- **Tribute is summed**, in the game's steps of 3. **Cities: the largest is kept (default, flagged)**; at the start no
  province has a city but the homes, so this only names the rule.
- The map is stored in the state (`st.map`: the seed, the player count, the variant and the merged groups) and rebuilt
  from it on every screen (`LRMap.use`), so an online room, a saved war and a replay all see the same map.
- **The board is built for one map**: a war on another map (a new war, another room) reloads the page into that war,
  the way a lost graphics context or a new map look does (local wars are saved first).

### Random starts (`pickStarts`)
- Starts come from the seed each war, **at least 5 steps from every other start, a sea crossing counting as 1**. Seats
  keep their colours (seat 1 purple...). **Which seat takes which start is dealt from the seed** (`homeDeal`, Dec 7): the
  search picks the starts one after another, each far from those before, so the later picks lie farther from the
  rivals (300 maps: at 4 players the 4th start 24 land steps from its nearest rival, the others 13 to 18; at 6, 32
  rising to 41), and taken in seat order that favoured the last seats. A replayed map (`mapSpec`) keeps its homes.
  Turn order goes round the seats from the first player, drawn from the seed (`firstSeat`, below).
- **Not possible for 5 or 6 players** on this map: even unmerged, at most 4 provinces are 5 steps apart, because one sea
  zone puts its whole coast 1 step apart. **5 steps for 2 to 4 players, 4 for 5 and 6 (Andy, Dec 7: approved).**

### The fairness check (`fairness`), on every map
- every start at least the gap above from every other;
- **tribute within 2 steps of each start within 20% of the average (default, flagged); for 6 players 25% (Andy, Dec 7:
  approved)**: six starts 4 apart leave about 75 possible sets on the whole map, none within 20%;
- wood and stone land 3 to 5 land steps from each start (the resources rule: at least 2 such provinces per start);
- every province reachable.
- A seed whose map fails tries the next variant (merges and starts again from the seed and variant + 1), so the same seed
  always gives the same map. Merges that would bring two starts too close are never made, and merges are steered toward
  fair tribute near the starts.
- **1,000 seeds per player count** (`tests/map-gen.js`): every map passes. The worst maps:
  | Players | Provinces | Starts apart (fewest steps) | Tribute near the starts (worst map) | Spread | Wood/stone ring (fewest) | Variants tried (most) |
  |---|---|---|---|---|---|---|
  | 2 | 24 | 5 | 225, 150 | 20% | 4 | 3 |
  | 3 | 36 | 5 | 114, 87, 84 | 20% | 3 | 10 |
  | 4 | 48 | 5 | 84, 96, 66, 84 | 20% | 3 | 7 |
  | 5 | 60 | 4 | 78, 81, 60, 84, 72 | 20% | 7 | 13 |
  | 6 | 72 | 4 | 57, 66, 81, 60, 78, 90 | 25% | 2 | 47 |
  Every province reachable on every map. A map takes about 20 to 80 ms to make.

### Saves and replays
- ~~**Kept: the `classic` map (default, flagged)**: the 47 provinces and 17 seas of before; a state without `st.map` loads
  on it; `options.map = 'classic'` makes a classic war.~~ **Replaced by Andy, Dec 7, 2026: the classic map and old-save
  support are dropped.** The classic board is gone from `map.js`; before any war is loaded the whole unmerged map (78
  provinces) is in use (`LRMap.use(null)`, kind `base`). A state without a generated `st.map` (a save or room from
  before) is refused: every rules call throws `LR.OLD_SAVE`, "This save is from an older version and can't be
  continued" (`LR.isOldSave`); Continue clears such a save and shows the message, and an online room with one is left
  with the same message. `options.map` is ignored. The rules tests that need fixed ground use `tests/fixed-map.js`:
  every base province on its own, with the old classic homes (Egyptus is Aegyptus now), passed as `options.mapSpec`.

### Not copied from the old board game (Andy: change what matches)
Compared with what we know of the original 1984 game (from memory: its rulebook isn't here). Changed, old → new:
| What | Old | New |
|---|---|---|
| Province tribute | 5 or 10 | 3, 6 or 9 (steps of 3; merged provinces pay the sum) |
| A city's tribute | +5 | +6 |
| Infantry | 10 | 9 |
| Cavalry | 25 | 24 |
| Catapult | 40 | 36 |
| Galley | 25 | 22 |
| City | 30 | 32 |
| Walls (fortification) | 25 | 24 |
| Inflation track | ×2 past 100, ×3 past 200 | ×2 at 110, ×3 at 210 |
| Generals at the start | 6 | 5 |
| Troops at the start | 4 infantry | 3 infantry and 1 cavalry |
| Gold at the start | 0 | 12 talents |
| Rich start (an update) | 100 talents, 6 infantry, 1 cavalry | 90 talents, 5 infantry, 2 cavalry |
| Homes | fixed by player count (2: Egyptus, Hispania...) | drawn from the seed every war |
| Province list | 47 (close to the old board's) | 78 base provinces, merged differently every war |
- Kept: a walled city at home (the recruiting rules need one), Caesar, roads free, the dice to hit (4+, 5+, 6+, 3+).
- Prices with Resources on (palisade 20, rampart 30, stone wall 40, worker 5, mine 20), heroes (120), hired generals (60)
  and every prize are ours already and stay. Victory points: a province scores 1 per 3 talents of tribute (was 2 per 5).
- The original's name appears nowhere in the game or its files.
- Old saves keep their own gold and armies and continue at the new prices.

### Balance (300-game sims)
- 300 games each (`node tests/sim.js 100 '{...}' 0|100|200`), all with 0 errors:
  | Options | Rounds (median) | Wars ended by capture | Battles a game | Win rates by personality |
  |---|---|---|---|---|
  | all off | 61 (the 60-round safety net) | 14 of 300 | 14.4 | builder 21, conqueror 35, horselord 20, just 28, navigator 21, serpent 31, vulture 33, wall 9 |
  | Resources + Sieges | 61 | 26 of 300 | 16.8 | builder 21, conqueror 34, horselord 24, just 33, navigator 18, serpent 19, vulture 25, wall 24 |
  | Olympics + Resources + Sieges, simultaneous | 61 | 22 of 300 | 15.6 | builder 19, conqueror 32, horselord 29, just 26, navigator 19, serpent 22, vulture 33, wall 20 |
- The Conqueror was at 41% with all options off before this change; on the new maps he is at 35%. Battles a game fell
  from about 18 to about 14.5, and captured Caesars ending a war from about 17% to about 5% (60 old games for the
  baseline): the maps are bigger in steps, so wars more often go to the points ending. Seat wins at each count look
  even (the random starts; DESIGN's seat-balance lesson).
- Bots now hoard more gold (bigger maps pay more): with a crowd at home and no general there, a bot now hires a general
  rather than ending its buying (a bot choice only).
- Olympics (Dec 7, later rules), per Games: 1.33 infantry, 0.86 cavalry, 0.45 catapults and 0.17 generals sent (all
  lost), 115 talents in fees, 152 medal talents won (874 Games in 300 wars).

## How the war ends, Dec 7 (Andy's decisions, Dec 7, 2026)

- **A points ending is fine** in a war of N years. **A "last Caesar standing" war must end by capture** (the setup's "How
  the war ends" choice). The 60-round safety net stays as a backstop only (default, flagged); the bots are tuned so
  most last-Caesar wars end by capture well before it. **Target (default, flagged): 80% or more by capture, median under
  45 rounds.**
- **Why they didn't**: on the generated maps the bots attacked far less (about 2.5 land attacks a war against 6 on the
  classic map) and about 5% of last-Caesar wars ended by capture. Three causes, found by playing the stalled wars out:
  1. each legion (at most 7) judged an attack alone, so armies that could win together never moved;
  2. the last two empires very often stand on different landmasses (Europe against Asia and Africa: the Bosporus and
     the straits need a galley), and the bots had no plan to carry the war across the sea;
  3. big bands of troops sat with no general to lead them (they can't march alone), and treasuries piled up.
- **What changed (bot choices only: never the dice, the rules or what a bot can see):**
  - **Joint attacks** (`joinIn`, every war): a legion counts the friendly legions next to the target that can still march
    this turn (55% of their strength), so armies gather and strike together; the next legions see the first one there
    and follow.
  - **War fever** (`fever`, `FEVER_FROM`, `FEVER_SPAN`, `FEVER_MAX`; last-Caesar wars only): from round 8 (year 3) it
    rises to 1 by round 28 (year 7) and on to 2 by round 48 (year 12). With it: slimmer odds for an attack (down to 0.82 of the
    enemy's strength, and a little slimmer again on an army with a Caesar in it), a smaller home guard, the joint attack
    counting more of its neighbours, big armies (from 3 units at full fever) marching on the rival Caesars wherever they
    stand (an isolated Caesar away from home is a target too), **the weak hunted** (a bonus to attack a rival with far
    less under arms, `powerOf`), **no peace for a weaker rival** (bots refuse more and more of their envoys, and offer
    fewer), new troops mustered in a city with a general near the front instead of piling up at home, a smaller
    garrison kept in a threatened city, **empty-handed generals fetching leaderless bands** of 8 or more, sieges stormed
    sooner, and with Sieges on up to 3 more catapults kept (walls stand between them and the last Caesars). In
    simultaneous orders a rich bot buys troops in threes, so one Caesar's revealed buys stay within the 60 effects the
    queue keeps (the sims caught a reveal of 64).
  - **Bridges across the sea** (`landmass`, `bridgeSea`, `bridgePull`; fever only): when a bot's legions are stranded on a
    landmass with no rival Caesar, it keeps 3 to 8 galleys (by fever), launches them where the crossing is, and sails
    them to the sea that joins its nearest stranded legions to the rival Caesar's coast; a blockade there is attacked by
    the whole fleet nearby instead of one galley at a time.
- **Tried and not kept: the squeeze.** A rising-inflation squeeze in last-Caesar wars (one more price step each year from
  year 10, up to ×6) changed nothing measurable (72% by capture with it, 74% without, the same 100 wars): new troops
  are not what keeps the last Caesars alive; the sea and the leaderless bands are. So no squeeze ships; the bots do it.
- Numbers before and after: the README, "Andy's decisions of Dec 7, 2026 (after the new map)".

## Simultaneous orders (Dec 5, 2026)

Andy: a setup option, **"Simultaneous orders"**, off by default. With it off the game plays exactly as before (one
Caesar at a time; `tests/sim.js` gives the same numbers to the last digit). With it on, every Caesar acts at once and
the marches are revealed together. Andy wrote the battle and collision rules himself and revised swaps and long
marches the same day, then added the token, the timer, a diplomacy round and sealed bids; the versions below are his
latest. Where he hasn't ruled, the default is marked **(default)**, and readings of his words that he should confirm
are marked **(flagged)**.

Each sentence names its rule in `engine.js` (the "Simultaneous orders" section; `LR.SIM_RULES` lists them).

### The round
Andy, Dec 5, 2026 (later the same day): "with it simultaneous, we added the negotiation phase before mercenary please?"
**(flagged)** Read as: the diplomacy round moves to right before the secret buy, in every round including the first.
The order is now tribute, diplomacy, buy (with the sealed bids), orders, reveal and moves, battles, pass the token.
The old order was tribute, buy, orders, reveal and moves, battles, diplomacy, pass the token. So a deal struck in the
round (talents, wood, stone, peace, a general) is in force before anyone bids or buys, and a peace signed there limits
that round's orders.

1. **Tribute** (`simTribute`): at the start of each round every Caesar who holds his home collects tribute at once
   (halved for an oathbreaker), as in the normal game.
2. **Diplomacy** (`simDiplomacy`): every Caesar writes offers in secret (to whom and what: peace with or without
   prisoners, a ransom, or talents for a general). They are revealed and delivered all at once. Each receiver answers
   each offer agree or disagree, in secret and at the same time (no counter-offers). Accepted deals take effect in
   token order; a deal an earlier one made impossible fails, with the reason. Envoys travel only in this round
   (open offers to the table, below, can be posted at any time).
3. **Buy** (`simBuy`): everyone buys and places at the same time, in secret. Purchases wait in that Caesar's private
   orders and are paid for and placed only when everyone is done (`simBuyReveal`, in token order); until then the
   others see only who is done. Prices, limits and places are the normal ones.
4. **Sealed bids for mercenaries** (`sealedBid`): during the buy, each Caesar may bid talents, in secret, on any band in
   the market. The lowest bid allowed is that Caesar's own price for the band (so holding its homeland still makes it
   cheaper). Talents bid are held back while you buy, so you can't overspend. When the buys are placed, the best bid
   takes each band (ties by token order) and pays its bid; the others pay nothing. The guerrilla rules (no peace with
   the province's owner, nobody else's troops there) are checked after the bids are settled; a winner who fails them
   loses the band to the next best bid.
5. **Orders** (`simOrder`): everyone plans marches at the same time, in secret, with the march-planning screen. A
   leader gets one order; galleys may sail on their own. Mustering is allowed in the buy and orders phases.
6. **Reveal and moves** (`simReveal`): all orders show as arrows, then swaps and ambushes are settled, then every march
   moves at once.
7. **Battles** (`simBattle`): every province or sea with enemies in it after the moves has a battle; battles are fought
   one after another, in token order, each shown in full in the arena or on the map. The winner of a land battle may
   promote a soldier (`promote`, below).
8. **Pass the token** (`token`): the next Caesar in turn order takes the first-player token, and the next round starts.

### The first-player token (`token`)
One Caesar holds the token (🦅 by the name). Anything that needs an order goes in turn order starting from the token
holder: the order buys are placed and bids are tied, the order of swaps, ambushes, parting shots and battles, ties
for the biggest army, and the order accepted deals take effect. It passes to the next Caesar each round.
- **Who holds it first** (`firstSeat`, Andy, Dec 7): drawn from the war's seed (a hash of the game id, so the dice are
  untouched and a replay is exact), not always seat 1. The same draw picks who moves first in normal turns; the turn
  order then goes round the table from there (`st.order` starts at that seat). Why: the sims with the token always
  starting at seat 1 gave the last seat 20 of 60 wins at 6 players (fair: 10) and seats 1 and 4 at 4 players 20 and 23
  of 60 (seats 2 and 3: 9 and 8; fair: 15). A second seat bias turned up with it: the starts went to the seats in the order the
  map picked them (`homeDeal`, "Random starts"), now dealt from the seed too. A points tie at the end of a simultaneous
  war goes to the Caesar later in token order (not by seat). The same sims after both (300 games, 0 errors): seat wins
  at 6 players 16, 11, 12, 10, 6, 5 of 60; at 4 players 17, 12, 15, 16 of 60; with only the token rotated the last seat
  still won 16 of 60 at 6 players (the starts).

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
  can't break a treaty). Treaties are signed only in the diplomacy round (a peace taken from the table waits for it),
  so no order is ever cut off mid-phase.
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
- ~~**A treaty runs out with both armies in one province** (default): treaty partners may share a province (both
  marched into it); if the peace then runs out, they fight in the next battles step, both counting as stayed put.~~
  **Replaced by Andy, Dec 7, 2026** (`peaceOut`): they separate, the side that doesn't own the province leaving.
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

### On screen (Andy's phone report, Dec 12, 2026; nothing here changes a rule)
- A decision nobody can see makes no beat: a secret "done", delivered offers and secret choices are not replayed at all,
  so the board and the dock stay still while the other Caesars decide; the dock says "⏳ Waiting for other Caesars…".
- The buy reveal places the others' purchases without moving the camera. The marches and battles of the reveal play as
  before and the camera follows them; when they are over it returns to your empire (unless you are moving the map).
- What the others did is told in words after the beats, one line at a time (`simNews` in ui.js reads the same fx queue
  every screen in a room plays, so it shows nothing a seat couldn't already see).

## Promotions come from won battles (Dec 5, 2026, both modes, every game)

**Replaced on Dec 6, 2026 by "Promotion by experience" (below).** The paid offer after a won battle is gone; this
section is kept as the record of what it was.

Andy: "for promotions, that would only be for soldiers in battles they won. Otherwise you have to buy / recruit your
own." ⭐ Promote is gone from the buy step in both modes. Buying a general at home, hiring one and ransoming one stay
as they were.

- **Promote** (`promote`): when a Caesar wins a land battle, he may pay a general's price (60, times inflation) to make
  one of his surviving infantry in that province a named general. The price, the names, the limit of generals
  (`GEN_CAP`) and the use of one infantry are as before.
- **Once per won battle (default, flagged)**: the offer is made right after the battle and lapses if not taken. In
  normal turns it stays open until the end of the turn in progress (`promoOffer`; the defender who wins may take it
  while he waits, since moving is over by then). In simultaneous orders it is a choice right after that battle
  (`promoChoice`; when the timer runs out the answer is no).
- **Dropped (default, flagged)**: the old condition "only where there is no leader". The winner may promote even with
  a general standing there. The old "you must hold your home" condition went with the buy step.
- **Not for** sea battles (no infantry), the clash of two armies swapping places (it is fought between provinces), or a
  craftsman fighting as infantry (he is not a soldier).
- **Bots** (default): decide at once from what everyone can see: always when the winners there have no leader and the
  treasury covers it with 10 to spare; otherwise only with fewer than 4 generals, 40 talents to spare and by
  personality (the warlike ones more often).
- **This changes the plain game.** Bots used to promote leaderless camps while buying, so the all-bots numbers with
  every option off moved; the new baseline is in the README.

## Open offers to the table (Dec 5, 2026, both modes)

Andy: "Or players can always shoot a negotiation out to the table." **(flagged)** Read as an addition to the diplomacy
round and to envoys, not a replacement.

- **Post** (`tableOffer`): any Caesar still in the war may post one open offer to the whole table at any time, in any
  phase, on his turn or not: what he gives and what he wants. The kinds are the existing deals: a trade of talents,
  wood and stone (wood and stone only with Resources on), peace for one or two years, a ransom he will pay for one of
  his generals (only the Caesar who holds him can take it), or one of his generals for sale. It is public: it goes in
  the chronicle and on the "Table offers" list.
- **Limits (default)**: one open offer per Caesar at a time; he can withdraw it (`tableWithdraw`); it lapses at the end
  of the round (`tableLapse`). No counter-offers.
- **Accept** (`tableAccept`): any other Caesar may accept. The first to accept gets it. What is offered is checked when
  it is accepted: if the poster (or the taker) can no longer pay, the deal fails with the reason and the offer is gone.
- **Ties** (`tableTie`): in simultaneous orders, acceptances sent in the same secret phase are settled together when
  the phase ends, in first-player-token order (who asked stays secret until then; a Caesar may ask for several
  offers in one phase). Outside the secret phases (while the reveal plays) the first acceptance takes it at once. In normal turns actions arrive one at a time, so the first one the
  game receives wins; online that is the room's compare-and-set, and the one who lost the race is told who took it.
  **(flagged)** "Turn order" can only break a tie the game can see, and in normal turns it never sees two at once.
- **When it takes effect** (`tableDefer`, default): trades of talents, wood and stone apply at once. A peace treaty or a
  general changing hands could change what the Caesar on turn can do, so in normal turns it takes effect at the end
  of the turn in progress, and in simultaneous orders with the accepted deals of the next diplomacy round. It is
  checked again then (still at war, still not oathbreakers, the general still there, the talents still there).
  **(flagged)** For simplicity every table peace and general waits like this, not only the ones that touch the Caesar
  on turn.
- **Bots** (default): on their own buy step (normal turns) or in the diplomacy round (simultaneous), from public
  information: a diplomat with no treaty sometimes posts peace to the table; with Resources on, a bot with a full
  store posts wood or stone for talents; they accept a table offer by the same judgement they use for an envoy's.

## Sieges (Dec 5, 2026: now in normal turns too)

Andy: "Do we still have attacking a walled city? I thought the sieges would replace that." The Sieges option used to
work only with simultaneous orders. Now, with **Sieges on**, a siege is the only way a city its owner defends is
attacked, in both modes. With Sieges off both modes are exactly as before.

In simultaneous orders the siege rules are unchanged (`siege`, `digIn`, `breakout`, `leaveSiege`, `siegeSupport`,
`siegeRelief`): the defenders fire first, then the surviving attackers; after each exchange every attacker chooses in
secret to storm, dig in or leave.

**In normal turns (default, flagged: Andy asked for sieges to be the rule; the adaptation to turns is ours):**
- **Siege** (`siegeTurn`): when the Caesar on turn has troops in a city whose owner defends it, the battle is a siege.
  Each round is one exchange: the defenders fire first, then the attackers who are left. "Fight" is one exchange;
  "Storm" fights exchanges to the end.
- **Dig in** (`digInTurn`): after at least one exchange the attacker may dig in. The battle stops, his troops stay in
  the province, and the defenders are trapped. The siege goes on in his next turn's battles (one exchange at least,
  then storm, dig in again or leave). No exchange is fought on the defender's turn.
- **Leave** (`leaveSiege`): retreating from a siege (the Retreat button, or marching the besiegers out on a later
  turn, only into your own or unowned land) draws one parting roll from the defenders.
- **Break-out** (`breakout`): trapped defenders who march out take one roll from the besiegers as they go.
- **Relief** (`siegeRelief`): replaced on Dec 6, 2026 by the relief attack (see "Sealed cities and relief attacks").
- **Support** (`siegeSupport`): troops the besieger marches in to help a dug-in siege don't shoot the turn they arrive.
- **One besieger (default)**: while a siege is on, only the owner and the besieger may march into the province.
  **Replaced on Dec 7, 2026** (`reliefAny`): anyone may march in, but only to attack the besiegers (see "Dec 7, 2026").
- **No peace during a siege (default)**: the besieger and the besieged can't sign peace until the siege is lifted.
- **Ends**: when either side has no troops left there, or when an Olympic truce begins (`olyLift`, Dec 7, 2026: see "The
  Olympics", "Around the Games"). A besieged province pays tribute but its mine yields nothing
  and nothing can be unloaded there (`siegeStops`).
- **Walls** (Dec 6, 2026): with Sieges on, walls are layers the catapults must break, not a dice bonus; see "Deeper
  sieges" below. (On Dec 5 the old "+1 for walls" was kept inside a siege; that is gone.)
- **Siege skills** (`siegeBonus`): the sapper's and the engineer's +1 applies in every siege, in both modes.
- **Bots**: storm when clearly stronger, leave when clearly weaker (if there is somewhere to go), otherwise dig in.

## Deeper sieges (Dec 6, 2026; part of the Sieges option, both modes)

Andy: "A city can have up to 3 walls... Attackers must break the walls with catapults first... The defenders shoot at
the attackers... No repair." Then, later on Dec 6: "one die per siege exchange", and "It shouldn't take more than 3
turns to break a siege if successful." Each sentence names its rule in `engine.js` (the "deeper sieges" part of the
Sieges section; `LR.DEC6_RULES` lists them). With Sieges off, walls are exactly as before (one wall, +1, or +2 for
stone). Defaults Andy hasn't set are marked **(default, flagged)**.

- **Layers** (`wallLayers`): a city has up to 3 walls, in any mix of the three kinds, kept innermost first
  (`st.walls`; `st.fort` still says whether any stands, and whether one is stone).
- **Up to 3** (`wallMax`): each wall purchase builds one more layer, outside the others, up to 3.
- **Three kinds** (`wallTypes`, Andy, Dec 6, later; the function `wallM` and the tables `BATTER`, `WALL_BASE`,
  `RES_ITEMS`): a **palisade** (2 wood, hit on 4–6), a **rampart** (1 wood + 1 stone, hit on 5–6; the name is a
  suggestion) and a **stone wall** (2 stone, hit on 6). Prices follow the resource scheme (`unitPrice`): bases 20, 30
  and 40 talents **(default, flagged)**, twice the base with none of the recipe, half the base with all of it, in
  between with part (palisade 40 / 25 / 10, rampart 60 / 38 / 15, stone wall 80 / 50 / 20, times inflation).
  With Resources off there is one kind, the wall, 25 talents, hit on 5–6 **(default, flagged)**. The rampart exists
  only with Sieges on; with Sieges off there are no layers and walls keep their old +1 / +2 **(default, flagged)**.
- **One die an exchange** (`catapultDie`, the function `batter`): while any wall stands, the besiegers' catapults
  together roll **one die** each exchange at the outermost wall, however many catapults there are (in simultaneous
  orders, one die for all the besiegers together). Catapults go first; the defenders shoot every exchange.
- **More catapults, a lower number** (`catapultCrew`, the function `batterNeed`) **(default, flagged)**: the number
  needed drops by 1 for each catapult beyond the first, and by 1 more with a sapper or an engineer among the
  besiegers (`siegeBonus`), never below 2. So a palisade needs 4+ with 1 catapult, 3+ with 2, 2+ with 3 or more; a
  rampart 5+, 4+, 3+, 2+; a stone wall 6, 5+, 4+, 3+, 2+. Only catapults that already stood at the siege count
  (`siegeSupport`).
- **One hit breaks a wall** (`wallHits`): a hit breaks the outermost wall, whatever its kind (`WALL_HP` is 1 for all).
  With luck, three walls fall in three exchanges. Expected exchanges a wall (1 / chance of a hit) with 1, 2 and 3
  catapults: palisade 2, 1.5, 1.2; rampart 3, 2, 1.5; stone wall 6, 3, 2. So Andy's "no more than 3 turns" holds on
  average for every wall with 2 catapults or more, and for a palisade or rampart with 1; a stone wall against a single
  catapult takes 6 on average. The measured numbers (with the defenders shooting the catapults) are in the README.
- **The defenders shoot** (`defendersShoot`): every exchange the defenders fire first at the attackers, walls or not
  (so the defenders pick off catapults, the costliest target to lose, when they can).
- **Storming after the walls fall** (`stormAfterWalls`): with every wall down, the siege is fought as before
  (defenders first, then all the attackers who are left).
- **Without catapults** (`starveOnly`) **(default, flagged)**: the besieger can't storm while a wall stands. He still
  fights his exchange (the defenders fire; nothing touches the walls), then digs in to starve the city, or leaves. A
  storm also stops when the last catapult falls with a wall still up.
- **No repair** (`noRepair`): a broken wall is gone and can only be bought again (a new layer, at the full price).
- **No rebuilding under siege** (`noRebuild`): no wall can be bought for a city under siege (normal turns: a dug-in
  siege; simultaneous orders: also checked again when the secret buys are placed).
- **No dice bonus** (`wallNoBonus`): with Sieges on, walls give no +1 / +2 anywhere (sieges, parting shots). With Sieges
  off they keep their old +1 / +2 in normal battles. Troops inside their own walls still need no leader, and a walled
  city still scores its 2 points (one per city, not per layer, **(default, flagged)**).
- **Bots** (default): a legion without catapults never marches on a defended walled city; in a siege they storm only
  with catapults and clearly stronger, leave when clearly weaker or when they have no catapults (if they can), else dig
  in. When they buy, a Caesar with walled enemies keeps a few catapults (1 plus one for every 2 generals, at most 5);
  with spare wood or stone they add wall layers to their most threatened, least walled city (the wall their store
  makes: a palisade from wood, a stone wall from stone, a rampart from one of each). The Wall has his own section below.

**A worked example.** Caesar Blue marches 5 infantry and 2 catapults into Red's city of Macedonia, which has 4
infantry behind a stone wall with a rampart outside it. Exchange 1: Red's defenders fire first and miss. Blue's 2
catapults roll one die at the rampart: 4+ needed (5, less 1 for the second catapult); a 3, a miss. Blue digs in.
On Red's turn Red may not build a new wall, and no troops of Red's may march in except as a relief attack (below).
Exchange 2 (Blue's next turn): the defenders fire again; the catapults roll a 4: the rampart falls. Exchange 3:
against the stone wall they need a 5+ (6, less 1); a 6: the stone wall falls too. Now Blue can storm.

## Sealed cities and relief attacks (Dec 6, 2026; part of the Sieges option, both modes)

Andy, on dig in: it cuts off the city's mines, nobody may send troops into the besieged city, and to relieve it a
player has to attack the besiegers, who then get the defender's first roll. This **replaces** the old `siegeRelief`
(reinforcements entered after taking one roll); the rule keeps that name in the lists, with the new meaning.

- **The city is sealed** (`sealedCity`): while a siege is dug in, the city's mine yields nothing and nothing unloads
  there (`siegeStops`, as before), and no troops join the defenders inside: troops of the owner that march into the
  province don't enter the city, they attack the besiegers (below). A banner says "⛏️ The city is sealed".
- **A relief attack** (`reliefAttack`): the owner's troops that march into his besieged province fight a battle
  against the besiegers there, and **the besiegers fire first** in every exchange (the defender's first roll). Only
  the relief column fights; the trapped garrison does not join in. Walls play no part (the besiegers are outside
  them). A banner says "🛡️ Relief attack: the besiegers fire first".
  - **Normal turns**: the relief battle is fought in the owner's battle step: "Fight a round" or "Fight to the end",
    or retreat after a round (to his own land next door; no parting roll). If the relief wins, the siege is lifted and
    the column joins the city. If it is destroyed, its leaders are captured (a lost battle) **(default, flagged)** and
    the siege goes on.
  - **Simultaneous orders**: the relief battle is fought to the end at the start of that siege's battle, besiegers
    first each exchange **(default, flagged: battles there have no retreat)**. If the besiegers are destroyed the siege
    is over and the owner wins it; if the relief is destroyed (its leaders captured), the siege exchange goes on.
- **Who may relieve (default, flagged)**: only the city's owner, as before (`siegeOne`: in normal turns only the owner
  and the besieger march into a besieged province). **Replaced on Dec 7, 2026 by Andy** (`reliefAny`): anyone may attack
  the besiegers; a third Caesar is no longer refused. See "Dec 7, 2026". The besieger may still bring support to his camp
  (`siegeSupport`): those troops don't enter the city.
- **Recruits (default, flagged)**: troops bought at a besieged home still appear there; they are raised inside, not
  sent in.
- **Bots**: a relief column is judged by its own strength against the besiegers (the garrison doesn't help).

## Promotion by experience (Dec 6, 2026; corrected the same day; all modes, bots and people)

Andy: "Generals can always be bought, as now." Corrected: "Not an army: when I win my 5th battle (with any armies), I
get to promote one of the soldiers who won that turn." Rules in `engine.js` (with the sieges section;
`LR.DEC6_RULES`). The per-army count of the first version (and its merge, split and waiting rules) is gone.

- **The count** (`vetWin`, function `victory`): each Caesar counts his won land battles, with any of his armies,
  attacker or defender (`st.players[pid].vw`). **(default)** Not sea battles, nor the clash of two armies swapping
  places on the road in simultaneous orders.
- **The offer** (`vetOffer`): when his count reaches **5**, he is offered a promotion: one infantry from any of his
  armies that won a battle this turn (normal turns: the turn in progress; simultaneous orders: this round's battles)
  becomes a named general there, free; he counts toward the most generals (`GEN_CAP`, 9). He may also decline.
  **Either way the count restarts at 0** (`vetRestart`).
- **No offer** (`vetNoOffer`) **(default, flagged)**: with 9 generals already, or no infantry in any army of his that
  won this turn (cavalry alone, or a craftsman fighting as infantry), no offer is made, and the count restarts at 0.
- **Normal turns** (`vetChoice`): the offer stands until the end of the turn in progress (the defender who won may
  answer while he waits). Unanswered when the turn ends, it promotes in the province of his last win **(default,
  flagged, like the timer below)**. Armies that win later in the same turn join the choice.
- **Simultaneous orders** (`vetSecret`): a secret choice right after the round's battles; when the timer runs out it
  promotes in the province of the last win (Andy).
- **Bots** (`vetBot`): decide at once, by personality, from what everyone can see: they usually promote, in the
  winning army with the most infantry; they sometimes decline when every winning army is thin (2 infantry or fewer),
  more often the cautious ones, and when they already have 6 generals or more.
- **Shown**: "⭐ 3/5" by the Caesar's name in the players' bar and "Victories ⭐ 3/5" in the top bar (tap it for the
  rule), a banner and the choice (⭐ Promote in ... / Decline) when the offer comes, the 💡 line, and How to play. The
  army card's per-army count, its badge and the per-army rules (`vetMerge`, `vetSplit`, `vetWait`, the army's `w`) are gone.

## The Wall, stronger (Dec 6, 2026, later; bot choices only)

Andy: make the Wall (Fabius) stronger "both ways": he values walls and catapults, builds layered walls early, besieges
walled enemy cities when he has catapults, and relieves his own besieged cities. Only the bot's choices changed, never
the dice or the rules, and only with Sieges on (`persona`: the Wall's settings `WALL_SIEGE`; with Sieges off he plays as
before). Target: a win rate of about 14% or more with Sieges on (it was 8 to 9%), no personality above about 40%.
- **Walls in layers, where they matter** (`wallSpots`): he builds a city's 2nd and 3rd walls early, but only at his home
  and in cities an enemy army stands next to; elsewhere one wall (extra layers score no points).
- **Catapults** (`botBuy`): with walled enemies about he keeps a siege train of 2 plus one for every general (at most 7);
  his ordinary troop buys lean on infantry (`WALL_SIEGE.buy`), since the siege train is bought on its own.
- **Besieges walled cities** (`moveScore`): with catapults in the column he marches on a walled enemy city at closer odds
  (1.05 against the defenders) and storms once clearly stronger (1.15).
- **Relieves his own cities** (`moveScore`, `reliefAttack`): a column of his next to his besieged city attacks the
  besiegers at close odds; his home guard is a little smaller and his attack odds a little bolder than with Sieges off
  (`ratio` 1.35, `guard` 1.7).
- **Measured** (300 all-bot games each, `tests/sim.js`): see the README's table of Dec 6 (later).

## Wood and stone balance (Dec 6, 2026)

Andy: bots dig about twice what they spend. Target: across 300 normal and 300 simultaneous games with Resources and
Sieges on, bots spend 70 to 90% of what they dig and end with well under 50 unspent each; lower the yield rather than
raise prices.

- **The change** (`yieldEveryOther`): **mines dig every other round**, in the even rounds (2, 4, 6...), the same
  amount as before when they do (1 a worker, up to 3). Prices are unchanged. Chosen over the other simple cut (2
  workers a mine instead of 3) because that one left about 44 wood and stone a Caesar (51 for those still in the war)
  in normal turns: not "well under 50". The bots needed no change to spend more: the deeper sieges gave them the new
  uses (walls in layers, rebuilt walls, catapults), and they already wall and buy catapults with spare wood and stone.
- **Measured** with `node tests/sim.js 100 '{"resources":true,"sieges":true}' 0|100|200` (and with `"simul":true`),
  300 all-bot games each, 2 to 6 players. "Dug" is everything the mines produced; "spent" is wood and stone paid into
  purchases; "left" is the store at the end divided by the seats (in brackets: only the Caesars still in the war).

| Resources + Sieges | Dug a game | Spent a game | Spent | Wood dug / spent | Stone dug / spent | Left a Caesar |
|---|---|---|---|---|---|---|
| Normal turns, before Dec 6 | 1181 | 592 | 50% | 583 / 147 | 598 / 444 | 114 (139) |
| Normal turns, deeper sieges, mines every round | 1207 | 741 | 61% | 589 / 266 | 619 / 475 | 82 (100) |
| Normal turns, a 2-worker mine instead (100 games, not chosen) | 859 | 645 | 75% | 424 / 264 | 436 / 382 | 44 (51) |
| **Normal turns, mines every other round (now)** | **617** | **482** | **78%** | 305 / 213 | 312 / 268 | **23 (28)** |
| Simultaneous, before Dec 6 | 950 | 471 | 50% | 470 / 139 | 480 / 333 | 74 (93) |
| Simultaneous, deeper sieges, mines every round | 980 | 588 | 60% | 481 / 233 | 499 / 355 | 51 (62) |
| **Simultaneous, mines every other round (now)** | **520** | **396** | **76%** | 254 / 174 | 265 / 222 | **20 (24)** |

### Answered by Andy, Dec 6, 2026
- Walls: one catapult die an exchange, one hit breaks a wall; three kinds: palisade 4–6, rampart 5–6, stone wall 6
  (see "Deeper sieges").
- Dig in seals the city; relief only by attacking the besiegers, who fire first (see "Sealed cities").
- Promotion: count a Caesar's wins anywhere, 5 for an offer, promote or decline, the count restarts either way.
- The Wall (Fabius): retuned, bot choices only (see "The Wall, stronger").
- Wood: what spends it. **Wood**: a galley (10), a palisade (2), a rampart (1) and a city (10, with 10 stone).
  **Stone**: a catapult (15), a rampart (1), a stone wall (2) and a city (10). Nothing else uses either (workers, mines,
  recruits and craftsmen cost talents only). This is the table `RES_ITEMS` in `engine.js`.

### Open questions for Andy (Dec 6, later)
- The catapult numbers: −1 for each catapult beyond the first and −1 with a sapper or an engineer, never below 2?
- A destroyed relief column's leaders are captured; in simultaneous orders a relief attack is fought to the end. OK?
- Only the owner may relieve his city (a third Caesar can't attack the besiegers there). OK? **Answered Dec 7: no, anyone
  may (`reliefAny`).**
- Promotion offer with the cap full or no winning infantry: no offer and the count restarts. An unanswered offer in
  normal turns promotes at the last win when the turn ends. OK?
- A siege without catapults only stops the city's mine and unloading. Should a long siege also starve the defenders?
- A walled city still scores 2 points however many layers.
- Wall prices: bases 20 (palisade), 30 (rampart), 40 (stone wall); one plain wall at 25, hit on 5+, with Resources off;
  the rampart only with Sieges on. OK?
- "No more than 3 turns": on average true with 2 catapults or more against any wall, and with 1 catapult against a
  palisade (2) or a rampart (3); a stone wall against a single catapult takes 6 on average. Keep it that way (a stone
  wall is the one that needs a siege train), or let a lone catapult hit stone on 5+?
- Wood and stone: with walls taking only their recipe (2), bots now spend 71% (normal) and 70% (simultaneous) of what
  they dig and keep 37 and 26 a Caesar: inside the 70-90% target, at its lower edge. Leave it, or dig a little less?

## Dec 7, 2026: short rations, siege terms, relief by anyone, desertion, generals' levels

Andy decided these on Dec 7, 2026. Each sentence names its rule in `engine.js` (the "Dec 7, 2026" section;
`LR.DEC7_RULES` lists them; `tests/rules-dec7.js` checks every one). Defaults Andy hasn't set are marked
**(default, flagged)**. Dice are the game's seeded dice only. Rations and terms need the Sieges option (there are no
dug-in sieges without it); desertion and the generals' levels are part of every game, in both modes.

### Short rations (Sieges on)
- **Short rations** (`rations`): in a dug-in siege, from its **4th siege turn** the trapped defenders roll 1 die, and 1
  more die each siege turn after (2 on the 5th, 3 on the 6th). The round it was dug in is siege turn 1 (the siege's
  `since`); normal turns roll at the start of the besieger's battles, simultaneous orders at the start of that siege's
  battle, once a round either way.
- **Each 6 loses a unit, infantry first** (`rationsDice`), then cavalry, then catapults. Only the sealed garrison rolls
  (a relief column outside does not). A banner reads "🍞 Short rations"; the map shows 🍞 and the dice on the city.

### Siege terms (Sieges on)
- **Terms** (`terms`): the besieged Caesar may offer the besieger talents, wood, stone, prisoners (the besieger's
  generals he holds) and one of his own generals (with his level) to lift the siege. It is an ordinary offer: envoys on
  his own turn in normal turns (the 🤝 Deals sheet), the secret diplomacy round in simultaneous orders, answered like any
  other offer, and checked again when it is answered.
- **Accepted** (`termsCease`): the goods change hands, the besiegers march out to their own or unowned land next door with
  no enemy in it, with **no parting shot** (default), and the two keep a **ceasefire for 2 rounds** (Andy, Dec 6:
  the rest of this round and the next 2). With nowhere to go, the besiegers camp where they are, at peace (default,
  flagged). In simultaneous orders the marching out doesn't use up the round's order (default).
- **Bots** (`termsBot`): a besieged bot offers terms when the besiegers look stronger than its garrison or short rations
  are near, more often the peaceful ones, about what lifting the siege is worth (`termsWorth`: from the province's value,
  a city, a home); a besieging bot accepts terms worth that, asking more when it is winning and less when it is losing,
  the warlike ones more. Public information only.

### Relief by anyone (changes the Dec 6 seal rule)
- **Anyone may relieve** (`reliefAny`): any Caesar, not only the city's owner, may march into a besieged province to
  attack the besiegers; a third Caesar is no longer refused. It is a relief attack: the besiegers fire first, only the
  column fights, and nobody's troops enter the sealed city while the siege stands. A relief never takes the city.
  Marching on the besiegers doesn't break a treaty with the city's owner (the column never touches him).
- **Ceasefire after a broken siege** (`reliefCease`): when a relief destroys the besiegers (the siege is broken), a
  ceasefire binds every side in that siege, the besiegers, the city's owner and the relievers **(default,
  flagged)**, for 2 rounds (the length: Andy, Dec 6). "Drives them out" can't happen yet: besiegers in a relief battle have no retreat (both modes).
  The owner's own relief that breaks the siege brings the same ceasefire **(default, flagged)**.
- **Bots** (`reliefAny`): a third Caesar relieves when it suits his personality: only with a column clearly stronger than
  the besiegers, more for the just and the peaceful, more against a besieger richer than the city's owner.

### Ceasefire (siege terms and relief attacks)
- **Ceasefire** (`ceasefire`, the function `makeCease`): for its rounds it works like peace (`atPeace`): no battle between
  the sides, and they may share a province. Unlike a treaty it can't be broken: a march or a sail into a ceasefire
  partner is refused, and in simultaneous orders no order may go into his land or armies. It doesn't count as a treaty
  (they may still sign peace).
- **When it ends** (`ceaseOut`, Andy, Dec 6): armies of the two still sharing a province part: the side that doesn't
  own it marches to its own or unowned land next door with no enemy in it (where neither owns it, the later in turn
  order); with nowhere to go its troops disband and its leaders ride home.

### Desertion (every game)
- **The count** (`desertCount`, the function `desertion`): at the end of each of its Caesar's turns (simultaneous orders:
  each round), every army more than **2 provinces** from every city of its owner counts one more turn away. Distance is by
  land, a sea crossing counting as one step (Andy, Dec 6).
- **The dice** (`desertDice`): after 3 such turns it rolls 1 die, and 1 more die each further turn away (the 4th turn 1,
  the 5th 2). Each 6 loses one unit, infantry first (default). A banner reads "🚶 Desertion"; the map shows 🚶 and the turns.
- **Reset** (`desertReset`): back in range the count is 0 at once.
- **Range** (`desertRange`): +1 province for each level of the army's best general above 1 (a level 3 general: 4).
- **Garrisons** (`desertGarrison`, default): troops in a city of their owner never count or roll.
- **Leaderless troops** (`desertLeaderless`, default): troops with no leader keep the count on their stack. Leaders carry
  the count with them; armies that join keep the higher count (default, flagged).

### Generals level up (every game)
- **Wins** (`genWins`): each general is an individual and counts the land battles won by the army he is in (in the
  province when the battle is won; sea battles and the road clash of a swap don't count, as for the Caesar's count).
- **All of them** (`genAllWin`, default): every general in the winning army gets the win.
- **Levels** (`genLevels`): 1 win to reach level 2, 2 more to level 3, 3 more to level 4, 4 more to level 5 (10 in all).
  Shown as stars (★☆☆☆☆ to ★★★★★) on the army card and on the map (★n by the army's plate or figures).
- **Level 3** (`lvFirst`): +1 to the army's first roll in a battle (its first die; with Big battles, its first die only).
- **Level 4** (`lvReroll`): one reroll of a missed die per battle, for that side. Both use the army's best general. Not on
  a parting shot, an ambush, a swap's clash or a relief battle in simultaneous orders, which are single rolls (Andy,
  Dec 6); not on the catapults' die at the walls (Andy, Dec 6).
- **Merging** (`genMerge`, the function `genMerge`): when a general marches his legion into a camp where another general of
  the same Caesar leads troops, they are one army. Only marches count (not mustering or retreats), and only generals who
  lead troops.
  - ~~All of them drop to the lowest level there, and their wins toward the next level go back to 0 (default). Heroes
    never drop (default, flagged).~~ **Replaced by Andy, Dec 7, 2026:**
  - ~~**Average** (`genMerge`, the helper `mergeLv`): every general in the merged army gets the average of their levels,
    rounded down (default, flagged): 1 and 3 make 2 and 2; 2 and 3 make 2 and 2; 1, 1 and 5 make 2, 2 and 2.~~
  - ~~**Wins** toward the next level go back to 0 for all of them (default, flagged).~~
  - ~~**Heroes are in it (default, flagged)**: a hero merged with a lower general takes the average too and, below level 5,
    is no longer a hero.~~ **Replaced by Andy, Dec 7, 2026 (later the same day):**
  - **Each keeps his own** (`genKeep`): generals who end up in one army each keep their own level and their wins toward the
    next: 1 and 3 stay 1 and 3, and a hero stays a hero. Nothing changes but a toast ("Two generals joined one army in
    Moesia: each keeps his own level"; the engine's `genMerge` now only sends that `fx`).
- **Heroes** (`hero`): level 5 is a hero; a "🦸 Hero!" banner says so.
- **Buying a hero** (`heroBuy`): at home, for twice a general's price (120 talents, times inflation), counting toward the
  cap of 9 generals (default).
- **Award** (`heroAward`): `LR.awardHero(state, pid, why)` gives a hero at home (the Olympics' hero bundle uses it); none
  with the cap full.
- ~~**Never captured** (`heroNoCapture`): a hero is never taken prisoner. When his army is beaten he rides back to his home
  (or another city of his) (default, flagged); he can only be killed, fighting alone.~~ **Replaced by Andy, Dec 7, 2026:**
- **Captured like a general** (`heroCapture`, the function `capture`; `heroSaved` and the `heroFalls`/`heroEscape` events are
  gone): a hero beaten with his army, or beaten alone, is taken prisoner exactly like a general, and the existing
  machinery applies: ransom (🤝 Deals, `answer`), the open table (`tableOffer`), peace with prisoners (`free`/`back`), siege
  terms (`terms`, `termsDone`), and freed when his captor falls (`freePrisoner`). A banner reads "🦸 A hero is taken".
  - **He keeps his level and his wins while held** (default, flagged): ransomed or freed, he comes home a hero.
  - **His worth is his level** (`genWorth`, default, flagged): a general's worth (`genValue`) times 1 + 0.25 a level above
    1, so level 1 ×1, level 3 ×1.5, a hero ×2: about twice a general. The Deals sheet starts a ransom at that figure.
  - **The bots value him by level** (`genWorth` in `botAnswers`, `botTakes`, `botBuy`, `botOffer` and `termsVal`; default,
    flagged): they ask and offer about twice as much for a hero. (The same figure now prices a level 2 to 4 general too,
    and the 🪙 "win over one of their generals" answer, since `botAnswers` reads it for both.)
- **Alone** (`heroAlone`): a hero may march and fight with no troops; he fights as 2 infantry (default), so he may march
  where a legion may, take empty land and fight a battle. When the battles are over the 2 infantry go (they were him).
  ~~Beaten alone, he is killed.~~ Beaten alone, he is captured (`heroCapture`, Andy, Dec 7, 2026).
- **The Caesar's count stays** (`vetStays`): every 5 victories of a Caesar still offer a new general, as before.
- **Bots** (`lvBot`): they weigh levels in their battle sums on both sides (public), ~~avoid marching a seasoned general
  into a camp where he would drop~~ (removed with `genKeep`: joining armies costs nothing now), avoid marching armies already 2 turns away farther from their cities, and the warlike buy a
  hero now and then when rich (at most 2), the builders and the Wall hardly ever. Public information only.

### Found by the 300-game sims (Dec 7)
- **A third army after a battle** (default): two sides may now share a province under a ceasefire; a Caesar who attacks
  there and wins his first battle fights the other army next, in the same battles step (normal turns).
- **No recruits among enemy troops** (default, flagged): when a besieged home's garrison is gone (it broke out while a
  relief column fell back), the siege ends but the besiegers are still there; no troops can be bought there until they
  are gone (they would share the province with no battle). Simultaneous orders fight it out anyway.
- **Measured** (300 all-bot games each): see the README's table of Dec 7.

### Answered by Andy, Dec 7, 2026
- Merging generals averages their levels; heroes are captured like generals and negotiated for (above, marked
  "Replaced by Andy, Dec 7, 2026"). **Later the same day, Andy:** merging leaves every general's level and wins alone
  (`genKeep`, above); heroes captured like generals and their worth by level (`genWorth`) confirmed.
- **A peace that runs out with both armies in one province** (`peaceOut`, Andy, Dec 7, 2026; both modes): they separate
  like at the end of a ceasefire: the side that doesn't own the province leaves for its own or unowned land next door
  with no enemy in it, or, with nowhere to go, its troops disband and its leaders ride home (where neither owns it, the
  later in turn order leaves). Not while a new peace or a ceasefire still holds between them. It replaces "they fight in
  the next battles step" (Simultaneous orders, Gaps) and fixes the sims' "two armies share a province" check.
- Confirmed as built (Andy, Dec 6): level bonuses only in battles, not single rolls nor the catapult die; a sea crossing
  counts as 1 province for desertion; when a ceasefire ends, the side that doesn't own the province leaves (or
  disbands); a ceasefire lasts the rest of its round and 2 more.
- Relief: anyone may attack the besiegers (above). A single catapult needs about 6 rounds against a stone wall: keep.
  Wall prices: keep. The mines' yield (every other round): keep.

### Open questions for Andy (Dec 7)
- The relief ceasefire binds every side, the owner's own relief included. OK?
- Merging counts only marches into a camp where another general leads troops. Should mustering or a retreat count too?
- ~~Merging by the average~~: answered, each keeps his own (`genKeep`).
- Captured heroes (Dec 7): he keeps his level while held; his worth is ×(1 + 0.25 a level), so a hero ×2. OK?
- No recruits at a home where enemy troops stand without a siege (found by the sims). OK?

## Bought troops go to any city (Dec 7, 2026; every game, both modes)

Andy: "When buying infantry, cavalry or catapults, the buyer picks any of his provinces with a city, not only home. The
troops can join any of his generals in that city." It changes every game, options on or off (the sims' baseline moved:
see the README).
- **Any city** (`buyAnyCity`, the functions `recruitCheck` and `recruitCities`; `a.at` on a troop buy): home is the
  default; any province of the buyer's with a city may be named instead. `LR.check` refuses a province without a city or
  someone else's ("New troops muster in one of your cities").
- **Not under siege or among enemies** (default, flagged): a city under siege, or one where enemy troops stand (not at
  peace), can't receive new troops ("Monaco is under siege: no new troops can reach it"). Home keeps its old rules (troops
  bought at a besieged home still appear inside it, `Recruits` in "Sealed cities").
- **Joining a general there** (the existing `to` choice, extended): the troops join a leader standing in that city, as
  many as his legion has room for.
- **Galleys** (default, flagged): launched into a sea next to home or to any city of the buyer's that could take troops.
  Generals and heroes still appear at home.
- **Simultaneous orders**: the secret buy names the city; at the reveal it is checked again, and if the city can no longer
  take troops (a siege, enemy troops) they muster at home instead **(default, flagged)**.
- **The shop**: a "Muster in" row of city buttons (🏠 home first, 🏛️ the others; 44 px, wrapping on a phone), then "New
  troops join" lists the leaders in that city. The checklist (`buyChecklist` with the city) agrees with `LR.check`.
- **Bots** (`botRecruitAt`), from public information: home when it is threatened; the cautious (the Builder, the Wall)
  their most threatened city; the bold (the Conqueror, the Vulture, the Serpent, the Horselord) the city with a general
  nearest an enemy; the rest the city where a general stands with the most troops; else home. New troops join that city's
  general when his legion has room.

## The Olympics (Dec 7, 2026; a setup option)

Andy's design, built as he wrote it. Each rule names its function or constant in `engine.js` (the "Olympics" section;
`LR.OLY_RULES` lists them). Where Andy set a default himself it is marked **(default, flagged)** as he asked; where we
chose, **(ours, flagged)**.

### When
- **Year 4, then every 4 years** (`olyWhen`, `OLY_FIRST`, `OLY_EVERY`) **(default, flagged)**: at the start of years 4,
  8, 12... (rounds 13, 29, 45...), before anything else happens in that round. Normal turns: right after the round
  turns over, before the first Caesar marches. Simultaneous orders: before the round's tribute and diplomacy. A war of
  3 years never reaches them; a war of 5 has one; the 60-round safety net has three.
- **A setup option, "Olympics", on by default** (`olyOption`) **(default, flagged)**. The setup screen turns it on for new
  wars. A war started without the option (old saves, the sims, `LR.newGame` with no `olympics` key) has it off, so with it
  off the game is exactly as before: `node tests/sim.js 300 '{}'` prints the same numbers to the last digit.
- **Everything else waits** (ours, flagged): while the Games are on, only their own actions are allowed, open offers to
  the table included (they wait until the Games are over).
- **No negotiations during the Games** (`olyNoDeals`, `OLY_DEALS`; Andy, Dec 7, 2026): offers to the table (`table`,
  `untable`, `take`), envoys (`propose` peace), ransoms, deals for generals, trades, siege terms, answers to offers, and in
  simultaneous orders the secret `offer`, `unoffer` and `reply`, are all refused while the Games are on, with a message
  naming the kind ("🏟️ No negotiations during the Olympics: siege terms wait until the Games are over"). Diplomacy is
  allowed in the truce rounds around them (below).

### Entering (`olyEnter`, secret)
- Each Caesar chooses in secret which troops to send, infantry, cavalry, catapults and generals, **from anywhere on his
  map** (one line per province with troops on the entry sheet), or **skips** (`olySkip`). Nothing leaves the map until
  everyone has entered; the others see only who is done.
- ~~**Gone for good** (`olyGone`): when everyone has entered, the troops sent are taken off the map, and the generals sent
  are gone too (not prisoners: they never come back, win or lose). Troops a sent general led stay in camp without him.
  The sheet warns before sending, and in bold before sending a general ("Send General Agrippa for good?").~~
  **Replaced by Andy, Dec 7:**
- **Off the map during the Games** (`olyEnter`): when everyone has entered, the troops sent are taken off the map and the
  generals sent are away (`L.away = 'olympics'`: not prisoners, and they still count toward the cap of 9 generals). ~~Troops
  a sent general led but who were not sent stay in camp without him.~~ **Replaced by Andy, Dec 7 (later): see "Troops a
  sent general leaves behind" below.**
- ~~**Generals come home with their troops** (`olyBack`, the functions `olyReturn` and `olyNearestCity`): when the Games end,
  every general sent returns to his owner's nearest city, together with the troops that were sent with him, win or lose.
  - **"With him"** (default, flagged): troops sent from the same province the general was sent from. He leads them again
    (up to a legion each, generals of one province in turn); he keeps his level and his wins.
  - **"Nearest city"** (default, flagged): the nearest province the owner holds with a city and no enemy army in it (truce
    partners don't count), counting steps by land, a sea crossing as one (as desertion counts them); ties go to home,
    then to the first on the map. With no such city, the general and his troops are lost (`gone = 'olympics'`).
- **Other troops are lost** (`olyGone`): troops sent from a province no general was sent from never come back.
- **The warnings**: the entry sheet says "Troops sent without a general won't come back; a general brings his troops
  home", each province line says "🏠 come home with General ..." or "⚠️ won't come back", and the confirmation names what
  is lost for good. The chronicle says who came home and where ("🏠 Home from the Games: General Agrippa with 2 infantry
  rides to Roma") and what was lost.~~ **Replaced by Andy, Dec 7 (later)** (the generals-come-home rule above and these
  warnings; a same-day "a general sent with troops comes home alone" was replaced too, before it shipped):
- **Everyone sent is gone for good, generals included** (`olyGone`, `olyBack`; Andy, Dec 7, later): troops and generals
  sent never come back, win or lose, whether or not a general went with troops (`gone = 'olympics'`). `olyReturn` keeps
  its record shape for the results summary, with nobody coming home; `olyNearestCity` now serves the troops left behind.
- **Troops a sent general leaves behind** (`olyLeft`; Andy, Dec 7, later, clarified the same day): the troops he led that
  stay in his province (his legion less what was sent from there, which comes out of his legion first) need a leader:
  - they **join another of the owner's generals in that province if the merged army is 7 troops or fewer** (3 left
    behind join a general with 4 or fewer); they never split (the earlier flagged "under 7, then all join" reading is
    replaced by Andy's clarification);
  - otherwise they **all march back to the owner's nearest city** (steps, a sea crossing counts as one, ties go to home),
    muster there, and join a general there **if all of them fit in his legion (default, flagged; else they wait in the
    city without a leader)**;
  - with **no city**, they stay where they are, without a leader.
  An `olyLeft` effect and a chronicle line say where they went.
- **The warnings** (Andy, Dec 7, later): the entry sheet says "Everyone sent is gone for good, generals too. Troops a
  general leaves behind join another general here, or go back to the nearest city."; each province line "⚠️ won't come
  back"; each general sent shows "(gone for good)"; the confirmation is bigger when a general goes ("Send them? General
  Agrippa won't come back") and repeats both sentences and the fees.
- **Entry fee** (`olyFee`; Andy, Dec 7, later): each event a Caesar enters costs **20 talents times inflation (default,
  flagged)**, paid when the entries are revealed. A Caesar who can't pay for every event in his entry can't send it (the
  sheet shows the fee per event and the total, and greys out Send). Fees show in the `olyEnter` effect and the chronicle.
- **A general's level helps** (`olyLevel`; Andy, Dec 7, later): each level above 1 of a general sent adds **+5% a level
  (default, flagged)** to the scores of every event entered by troops sent from his province, and to archery (his own
  event): level 3 +10%, a hero (level 5) +20%. Farther or more points for the javelin and archery; less time or less miss
  for the race and the target shoot; kept inside the event's range. Two generals from one province: the best level counts
  **(default, flagged)**. Bots get it the same way (on their seeded scores). The entry sheet shows it ("General Agrippa,
  level 3: +10% to javelin, chariot race, archery"); the scores sheet marks a lifted score "🎖️ +10%".
- A Caesar can't be sent; heroes can (they are generals).
- ~~**Tries** (`olyTries`) **(default, flagged)**: 1 unit gives 1 try, 2 give 2, 3 or more give 3; the best try counts.~~
  **Replaced by Andy, Dec 7, 2026: one throw per event** (`olyTries` is 1 for any entry). **Extra units add to that one
  throw** (`olyExtra`, `OLY_EXTRA`, `OLY_EXTRA_MAX`): each extra unit of the event's type sent (2+ infantry, 2+ catapults,
  2+ generals...) adds **+10%, at most +30% (default, flagged)**, added to a general's level bonus (`olyLevel`) and
  applied like it (farther or more points; less time or less miss; within the event's range). The entry sheet and the
  how-to card say it ("3 catapults: one shot, +20%"); the scores sheet's 🎖️ mark shows the total lift, and each result
  row keeps `extra` and `lv` beside `bonus`. Bots now send 1 to 3 of a type (the third less readily).
- If nobody sends anyone, the Games are called off and the round goes on.

### The events (`olympics.js`; each about 30 seconds)
Drawn on a 2D canvas in a colosseum (stands with arches and a crowd, banners in the Caesars' colours, raked sand), all
art made in code. The existing sound module cheers a new best and a near-bullseye.

| Troop | Event | How | Score |
|---|---|---|---|
| Infantry | 🎯 Javelin | stop the power bar, then the angle (gold mark 32–48°) | metres, 0–100, longest wins |
| Cavalry | 🐎 Chariot race | 260 m in three lanes: steer round the rocks, whip when the ring is green (a burst), a whip at the wrong moment stumbles | seconds, fastest wins |
| Catapults | 🪨 Target shoot | set angle and power (12 s to aim), allowing for the wind shown (−6 to +6) | metres from the bullseye, closest wins |
| Generals | 🏹 Archery | a target that slides and an aim that sways; 3 arrows a try; the target moves while the arrow flies | points, 0–30, highest wins |

- For each event: a **3-second how-to card** (it starts by itself, or tap Start), then **one free practice try that
  doesn't count** (ours, flagged: we read "a practice-free first try" as a free practice first; it can be skipped),
  then the one scored throw (Andy, Dec 7), then a **result screen** with the throw and its lift.
- **Phones and computers** (hard requirement): touch (tap, hold the aim buttons, swipe to steer, drag on the field to aim)
  and mouse and keyboard (click, Space, the arrow keys). Big on-screen buttons on phones (at least 44 px; 56 px on a
  phone held upright), keyboard hints on computers. Every screen fits phone portrait, phone landscape and desktop
  without scrolling.
- **Fair on a slow phone** (ours): every bar and target moves by the clock, a press is judged at the moment it is made,
  and the race runs in fixed 1/120 s steps of race time (a stall in the browser is not race time), so the frame rate
  never changes a score. While the events are on screen the map stops drawing under them.
- Scores are checked by the engine (`olyScore`): one throw for each event entered (Andy, Dec 7), each a number in the
  event's range, kept to ~~one decimal~~ **the hundredth (0.01; Andy, Dec 7, later: `olyPrecision`)**: javelin metres, race
  seconds, distance from the bullseye and archery points (each arrow now scores to the hundredth, the nearer the gold the
  more) are measured and shown to 0.01, so ties are rare; shared medals stay for exact ties. Bots' seeded scores use the
  same precision. The screen is trusted to have played them (a family game).

### Bots (`olyBot`, `olyBotScore`)
- **Entering**, from public information only: each personality has an appetite for the Games and a skill per event
  (`OLY_EAGER`, `OLY_SKILL`: the Conqueror throws, the Horselord races, the Wall shoots catapults, the Just shoots arrows)
  **(ours, flagged)**. ~~A bot sends 1 to 3 of a troop type from provinces with no enemy army next door, keeping 4 units
  at home and 2 elsewhere and every leader's legion; with 5 or more generals it sometimes sends an idle level-1 general.~~
  **Replaced by Andy, Dec 7 (generals bring their troops home):** a bot readily (about 1.5 times its appetite) sends a
  general who stands in one of its own cities, with up to 3 of each troop there: he is the nearest city, so they all come
  back to the same place; with 4 or more generals it sometimes sends a second one from the same camp. Troops that would
  be lost (from elsewhere, 1 to 3 of a type, keeping 4 units at home and 2 elsewhere and every leader's legion) it sends
  only for an event its general's group doesn't fill, and less readily.~~ **Replaced by Andy, Dec 7 (later):** everything
  sent is lost and each event costs a fee, so a bot means to spend 1 to about 3 fees (by appetite), keeps that much back
  from its buying in the round before the Games (`olyKeep`), sends 1 or 2 of a troop an event, and only with 5 or more
  generals now and then (about 0.6 of its appetite) sends its best-levelled general who isn't a hero, with troops from his
  own camp, for his bonus.
- **Scoring**: a bot sends `{ auto: true }`; its tries are drawn from the game's seeded dice when the scores are revealed,
  shaped by its skill, so no bot ever sees anyone's score before its own is in (and none of its choices read the dice).

### Secret scores, revealed together (`olyScore`, `olyReveal`)
- Everyone plays at the same time, each on their own device. Scores are sent as one secret action; the room's
  compare-and-set takes each seat's action on the newest room if it is still legal there, and says why when it isn't
  ("That didn't go through: … look again and retry").
- On one shared device a **"Pass to <name>"** cover screen sits before each person's secret entry and events.
- When the last score is in, every score is shown at once, each try too. Every person taps on to the medals (bots
  don't hold it up).

### Medals and prizes (`olyMedals`, `olyPrize`, `olyPoints`, `olyBundles`, `olyPick`)
- ~~**How many medals** (`olyMedalCount`) **(ours, flagged)**: one fewer than the athletes in the event, at most 3. So
  someone always goes home with nothing and sending troops is a real gamble; one athlete alone wins no medal.~~
  **Replaced by Andy, Dec 7:** **How many medals** (`olyMedalCount`, `LR.olyMedalCount`): 1 athlete wins gold; 2 win gold
  and silver; more than 2 win gold, silver and bronze. The medal prizes are as before.
- ~~**Ties** (`olyTies`) **(ours, flagged)**: equal scores go by turn order this round (the Caesar nearer the first player,
  or the 🦅 token, ranks higher). No shared medals.~~ **Replaced by Andy, Dec 7:** **Ties share the medal** (`olyTies`):
  tied athletes all get the same medal, its prize, and its overall points. The next place after a tie follows standard
  competition ranking: two golds, then bronze, no silver **(default, flagged)**. Tied athletes are listed in turn order.
  Each result row keeps its `place`, its medal `m` and `shared`; `O.medals[ev]` is a list of `{ pid, m, shared }`.
- **Event medals** (`OLY_GOLD`, `OLY_UNITS`) **(default, flagged, Andy's examples)**: gold 30 talents and 2 more of that
  troop type, silver 15 and 1, bronze 10 talents. Talents are times inflation (ours, flagged). **Archery** (ours, flagged):
  gold wins a new general (2 cavalry if he already has 9), silver 1 cavalry.
- **The medal table** (`olyPoints`): gold 3, silver 2, bronze 1. ~~ties go to more golds, then silvers, then turn order
  (ours, flagged). The top 3 with points win.~~ **Replaced by Andy, Dec 7** (`olyTableTies`; confirmed by Andy, Dec 7: shared places, a tie at 3rd lets 4 pick): Caesars with equal points
  share the place, and **tied Caesars pick in turn order (default, flagged)**. Everyone placed 3rd or better picks, so a
  tie at the cut lets 4 or more pick, from one more bundle than pickers **(default, flagged)**. Golds no longer break a
  tie on points **(default, flagged)**. The table shows each medal with its event and "shared" on a shared one, and "=1st"
  for a shared place.
- **Bundles** (`olyBundles`) **(ours, flagged)**: one more bundle than winners, drawn from the dice out of: a 🦸 hero
  (`LR.awardHero`'s rule: a level 5 general at home, within the cap of 9), a general with 2 cavalry, 4 workers (only with
  Resources on), 100 talents (times inflation), an empty city (an unowned province with a city, drawn from the dice,
  with 3 infantry; with none, a new city in the winner's richest province without one, with 3 infantry), or 5 infantry
  and a catapult. 1st picks first, then 2nd, then 3rd. A bundle he can't take (a hero with 9 generals) is greyed with
  the reason; if none fits, 50 talents.
- **Where** (`olyHome`): new units appear at the winner's home; if he doesn't hold it, or enemies stand there, at a
  city of his, else with his Caesar.
- **Shown**: an Olympics toast and fanfare, the 🏟️ dock line and "Go to the Games" button, the colosseum screen, the
  scores, the medal table, the prize pick; the chronicle notes every entry, every score line with its medals, every
  medal's prize, the table and the picks; ☰ Menu > "The last Olympic Games" shows them again. How to play and the 💡
  line explain each step.

### Around the Games (Andy, Dec 7, 2026, later)
Each rule names its function in `engine.js` (the "Olympics" section; all in `LR.OLY_RULES`); `tests/rules-olympics.js`
checks each.
- **The practice try stays**, and **archery's prizes stay** (gold a general, silver 1 cavalry): Andy, Dec 7. No retune of
  the Wall.
- **Countdown** (`olyCountdown`, `OLY_AHEAD`, the function `olyRoundStart`): at the start of each of the 3 rounds before
  the Games **(default, flagged: from 3 rounds before)**, "🏟️ The Olympics in 3 rounds", then 2, then 1: in the chronicle,
  as a toast on every screen, and in the 💡 line (`olyAhead`, with the prizes; higher in the last round).
- **Prizes announced ahead** (`olyPrizesAhead`, the functions `olyDraw` and `olyAhead`; `st.olyPlan`): when the countdown
  starts, the prize bundles are drawn from the game's seeded dice and shown, the first 4 (one more than the top 3), with
  the medal prizes. The Games offer the first ones of this same draw (one more than the winners; with a tie at the cut,
  the next ones of the same draw), so what was announced is what is offered, and the game stays deterministic.
- **Olympic truce** (Andy, Dec 7: the round before through the round after) (`olyTruce`, the function `olyTruceStart`; a ceasefire entry `{ oly: true }` between every pair of
  Caesars): from the round before the Games to the round after. Andy: "the round before, the Games, and the round after".
  The Games open at the start of their round, so we read "the round after" as the next round: the truce runs from round
  R-1 to the end of R+1 (12 to 14 for the Games of round 13) **(default, flagged)**. It is the existing ceasefire
  (`ceasefire`, `atPeace`, `ceaseHit`): no attacks, no siege begun, no march or sail into another Caesar's land or armies
  (refused: "🕊️ Olympic truce: no attacks on ... until the end of round 14"). **Defaults, flagged**: unowned land can still
  be taken; diplomacy goes on in the truce rounds (it is blocked only during the Games: `olyNoDeals`); armies already
  sharing a province stay, as at the start of any ceasefire, and part when it ends (`ceaseOut`); a ceasefire already
  running longer is kept. It ends with one chronicle line ("🕊️ The Olympic truce of year 4 is over").
- **The truce lifts every siege** (`olyLift`; Andy, Dec 7, later, replacing "when the Games open"): at the truce's start,
  every siege ends, in both modes. The besiegers march out to their own or unowned land next door with no enemy in it,
  with no parting shot, or stay camped under the truce if there's nowhere to go, like siege terms (`marchOut`)
  **(default, flagged)**. Damaged walls stay damaged (broken layers stay broken). The siege's counts go with it (its
  siege turns, `since`, for short rations and the dig-in, and the rations roll `rr`): a later siege starts again from
  turn 1. A banner says "🕊️ Olympic truce: the sieges are lifted", with where the besiegers went; the chronicle too. No
  siege can begin during the truce (it is a ceasefire).
- **Results** (`olyResults`): when the Games end, a results banner on every screen, a results sheet (one device and every
  tab online: it opens on each screen when the Games end) and a chronicle summary: medals per event (shared ones marked),
  the overall top 3, the prizes taken, and who came home where (and what was lost). It is kept in `st.olyLast.summary`, and
  ☰ Menu > "The last Olympic Games" shows "Home again" too.

### Balance (the 300-game sims, Dec 7)
See the README's Olympics section (the table "After Andy's changes of Dec 7 (later)" has the new numbers; the paragraph
below is from before them). In short: bots send about 2 Caesars' worth of entries a Games, about 6 units, and
win back about what they sent on average (talents, units and bundles), so it is a gamble, not a sure win; the win
rates by personality move by a few points at most and stay between 8% and 40%.

### Answered by Andy, Dec 7, 2026 (Olympics)
- Medals by the number of athletes (1: gold; 2: gold and silver; more: all three); ties share the medal; the practice try
  stays; archery's prizes stay; no negotiations of any kind during the Games; the truce lifts the sieges; generals come
  home with their troops, other troops sent are lost; no retune of the Wall.
- **The Olympic truce keeps lifting sieges (Andy, Dec 7)**: a siege that stands when the truce begins ends, the
  besiegers march out (or camp), and short rations don't roll in a truce. No change.
- **No Horselord retune (Andy, Dec 7)**: his win rates stay as the sims show them (bot choices unchanged).
- **No inflation squeeze (Andy, Dec 7)**: the tried squeeze ("How the war ends", "Tried and not kept") stays out.

### Open questions for Andy (Olympics)
- ~~The truce: we run it from round R-1 to R+1 (the round after the Games' own round). Or only R-1 and R?~~ **Confirmed
  (Andy, Dec 7)**: from the round before through the round after.
- Ties: standard competition ranking (two golds, then bronze). OK? ~~On the overall table, equal points share a place and
  everyone placed 3rd or better picks (4 can pick); golds no longer break a tie. OK?~~ **Confirmed (Andy, Dec 7)**: shared
  table places, a tie at 3rd lets 4 pick.
- "With a general": troops sent from the general's province. "Nearest city": by steps, a city with no enemy army, ties to
  home. OK?
- Medal talents times inflation, and the bundles (above). OK?
- ~~Generals now come home, so bots send a general from a city with up to 3 of each troop almost every Games (nothing to
  lose): about 85% of units sent come back and the medal talents a Games went from about 55 to about 355. Keep, or should
  sending carry some cost?~~ Answered (Andy, Dec 7, later): fees, and everything sent is lost.
- Buying at any city moved the every-option-off win rates (300 games): the Conqueror 41% (above the 40% line), the
  Builder 14% (was 28), the Wall 12%. With the Olympics on the Wall is at 8%, the floor (no retune, as asked). Retune the
  bots' city choice, or leave it?
- (Dec 7, later) Fees, losses and levels: see the Olympics sims in "Every war its own map" below for units sent, fees paid
  and medal talents per Games under the new rules.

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
7. **Yield** (`mineYield`, `noWorkers`): a mine gives 1 per worker, for 1, 2 or 3 workers; since Dec 6, 2026 only
   every other round, in the even rounds (`yieldEveryOther`, "Wood and stone balance"). **A mine with no
   workers gives nothing** (Andy, Dec 5: mines only produce with workers; the old minimum of 1 is gone). Skills are
   as they were (a "counts as 2" craftsman alone gives 2).
   In the normal game it comes at its owner's tribute, on top of the tribute (default); in simultaneous orders at the
   start of the round.
8. **Piles** (`mineYield`): the output piles up at the mine with no cap and can't be spent there.
9. **Hauling** (`haul`): a worker can be set to haul instead of mine; he moves like a soldier (1 province, any distance
   on your own roads), only into your own or unclaimed land with no one else's army in it.
10. **Load** (`haulCap`, `load`): a hauler carries at most 10; standing on land you hold, he loads from the pile there.
11. **Unload** (`unload`): at a province with one of your cities he unloads into your store, and only then can it be spent.
12. **Sieges** (`siegeStops`, default): a besieged province yields nothing and can't unload (with the Sieges option, in
    either mode).

### Capture
13. **Taking a province with someone else's workers** (`resCapture`): they are held, and the new owner chooses (`recruit`)
    to pay 5 talents each (default, times inflation) to bring them in, or (`kill`) to kill them for free.
    In the normal game the choice is made on the captor's turn; undecided at the end of the turn means kill (default).
    In simultaneous orders it is a secret choice made by every captor at once after the battles (timer: kill).
    If the talents run out while recruiting, the rest are killed (default).
14. **Loot is carried by miners, 10 each** (`minerLoot`). Andy, Dec 5: "They can loot with miners by the tiles (10
    things each)?" **(flagged reading)**: loot from a captured province's pile is carried by workers standing on that
    tile, 10 each (a muleteer 25): the captor's own workers there, and captured workers he recruits there, set to haul,
    each load up to 10 and carry it home as a normal haul. The captor chooses how much by how many workers he sets to
    haul (a recruited worker who was already a hauler loads his 10 at once; a miner waits to be set to haul). The army
    alone takes nothing. **The old rule, for comparison:** each capturing legion took up to 10
    automatically (caught haulers' cargo first, then the pile) and unloaded it at one of its Caesar's cities.
15. **A caught hauler's cargo** (`cargoDrops`): drops on the pile there the moment he is caught (before, a legion took
    it first).
16. **Left behind** (`abandoned`): anything not carried away stays on the pile, which belongs to whoever holds the
    province.
17. **Taking a city takes a share of the store** (`cityShare`). Andy, Dec 5: "Take whatever resources are stored there,
    but remember that bringing into a city shares resources with the empire, so maybe just a share of the resources?"
    **(default, flagged)**: the store is empire-wide, so when a Caesar loses a city the captor takes, of wood and of
    stone, the store divided by the number of cities the loser had before the capture, rounded down. Losing your only
    city loses the whole store. It goes straight into the captor's store (he holds the city now). A home is a city.
17b. **A captured Caesar** (`resInherit`, default): his whole store, workers and craftsmen go to the captor, like
    everything else; captives he was holding go free.
18. **Trade partners** (default): workers of a Caesar you are at peace with are never captured.

### What resources buy (never required)
19. **Prices** (`resPrice`): galleys use wood, catapults stone, cities both; without them the price is x2 (galley 50,
    catapult 80, city 60).
20. **Discounts** (`resPrice`): each wood spent on a galley is -10, each stone on a catapult -15, each wood or stone on
    a city -10.
21. **Floor** (`resFloor`): never below half the base price: galley 13, catapult 20, city 15.
21b. **Wooden and stone walls** (`woodWall`, `stoneWall`). Andy, Dec 5: "You can build wooden or stone walls." With
    Resources on the Walls purchase is two choices **(defaults, flagged)**:
    - a **wooden wall** spends wood and is priced like the other wood item, the galley: base 25, 50 with no wood, -10
      a wood, floor 13. It is today's wall: its defenders get +1.
    - a **stone wall** spends stone and is priced like the other stone item, the catapult: base 40, 80 with no stone,
      -15 a stone, floor 20. It is stronger: its defenders get **+2** (`wallDef`). That is the only difference; in
      every other way (troops there need no leader, points, a siege) a wall is a wall.
    - a stone wall can also be built over a wooden one, at the full stone-wall price (`wallUpgrade`). Homes start with
      a wooden wall.
    - with Resources off there is one wall, as before (+1, 25 talents).
    - **Prices replaced on Dec 6, 2026** (`wallTypes`, see "Deeper sieges"): palisade (the wooden wall) base 20, stone
      wall base 40, and with Sieges on the rampart, base 30; twice the base with none of the recipe, half with all of it.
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
    sea to its far coast); bowyer (fights like 1 infantry); surveyor (`surveyor`, pick one: survey, or work a mine for +1; once he surveys, the +1 is gone).
30b. **A survey is a roll** (`surveyRoll`). Andy, Dec 5: "Yes to surveyor. Not finding resources increases the
    likelihood of finding them next time and then resets." A surveyor may survey the province he stands in (yours or
    unclaimed, with no resource) once a round. It is a roll of the game's seeded dice **(default numbers, flagged)**:
    2 in 6 to start; each failure adds 1 in 6 (3, 4, 5, then certain); a find puts it back to 2 in 6. The count is
    kept per surveyor and shown on his button. On a find the province becomes wood or stone land, half and half, by
    a second roll of the same dice (`surveyKind`, default, flagged). **(default)** He may go on surveying round after
    round, in the same province or another.
31. **Fighters** (`fighter`): a foreman, an engineer or a bowyer joins a battle in his province as 1 infantry and steps
    out after the battles if his side still has infantry there; otherwise he fell. With no troops beside him he can't
    hold the province: when it is taken he falls fighting (default). Only non-fighters can be captured.
32. **Siege skills** (`siegeBonus`): the sapper's and engineer's +1 applies wherever there is a siege: with the Sieges
    option on, in normal turns and in simultaneous orders (see "Sieges").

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
    stone for the discount; with wood to spare they wall a city in wood, and with stone to spare they build a stone
    wall (the most threatened city first, by their taste for walls); a worker standing on a pile they hold with no
    hauler there is set to haul it; all from what every player can see and never with the game's dice.

### Answered by Andy, Dec 5, 2026
- Mines with no workers: "mines only produce with workers" (rule 7).
- More uses for wood and stone: "You can build wooden or stone walls" (rule 21b).
- The store when a city falls: "maybe just a share of the resources" (rule 17).
- Should the captor choose his loot: "They can loot with miners by the tiles (10 things each)?" (rules 14 to 16).
- Siege skills in normal turns: "I thought the sieges would replace that" (the section "Sieges"; rule 32).
- Surveyor and wood: "Yes to surveyor. Not finding resources increases the likelihood of finding them next time and
  then resets." (rule 30b).

### Open questions for Andy (resources)
- Your example "Galley 25 → 15 with 1 wood" doesn't match your price rule (no wood: 50; 1 wood: 40). Built to the rule;
  the shop shows "50 → 40 with 1 wood". Which did you mean?
- Walls: is "stone wall +2, priced like a catapult; wooden wall +1, priced like a galley; stone over wood allowed" what
  you meant?
- City share: store divided by the loser's cities, rounded down, straight into the captor's store?
- Loot: only workers carry it (10 each), the army takes nothing. Is that the reading you meant?
- Surveyor: 2 in 6 rising by 1 in 6, wood or stone half and half, and he may survey again and again (once a round).
  A surveyor can survey a home province, which puts a mine beside a city; should homes be off limits?
- Sieges in normal turns: one besieger at a time, no exchange on the defender's turn, and walls keep their +1 (stone
  +2) inside a siege. Sieges apply to every defended city, walled or not, as they did in simultaneous orders.
