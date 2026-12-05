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
