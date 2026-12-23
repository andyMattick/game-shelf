# Iron Fronts: judgement calls

Balance and design calls that change how the game plays, newest first, with the reason and the numbers behind them.

## Germany has to take cities in simultaneous rounds (Dec 23, 2026)

| Call | Why |
|---|---|
| In simultaneous Eastern wars Germany needs 8 of 14 cities again (7 easier, 9 harder; 12 to the finish), the same as in take-turns. The −3 shift of Dec 8 is gone (`victory.simul` 0). | It needed 5 and started with 6, so it was winning from round 1 and could sit still. |
| It starts with 15 more units on the border, in simultaneous rounds only (`simulSetup`): 3 infantry and 3 tanks in Poland; 2 infantry, 1 artillery and 2 tanks in East Prussia; 2 infantry and 2 tanks in Romania. | Raising the target alone would leave it winning about one war in seven: the Soviets move while it attacks. More money instead ($10 a round) left it at 18%; twice the army gave it 92%. |
| A war saved before this keeps the target it was begun with (`victory.simulOld`; new wars carry `opts.army`). | It began without the extra army. |
| `tests/regress-eastern-simul.js` keeps it fixed. | Red before (three targets at or below the starting cities), green after. |

All-bot wars at the standard target, Axis wins before → after (48 wars each, except 8 rounds after: 160):

| Length | Before | After |
|---|---|---|
| 6 rounds | 34/48 (71%) | 19/48 (40%) |
| 8 rounds | 48% (Dec 8) | 73/160 (46%) |
| 12 rounds | 12/48 (25%) | 25/48 (52%) |
| To the finish | 12/48 (25%) | 22/48 (46%) |

## The Anvil stops stacking at 86% odds (Dec 20, 2026)

| Call | Why |
|---|---|
| The Anvil (Axis bot, Eastern Front) stops adding attackers once its quick battle sim says 86% to win (`full: 0.86` in `bots.js`). It still needs 80% before it attacks at all (`need: 0.8`, unchanged), and still buys infantry and artillery first. Every other commander is unchanged: without `full`, a bot stops at its `need` + 0.18 (at most 0.97), as before. | The weekly report (Dec 20) had the Eastern Axis winning 62% of 200 all-bot wars, the Anvil 66%. Over 600 seeded wars (the report's seeds and 400 more) the Anvil won 71%, the Blitz 54% and the Air Marshal 56%. The cause is not its buys or its caution but how far it piles on: with `need` 0.8 it kept adding units until a battle was 97% won, so its attacks cost almost nothing and it kept every city it took (it held Riga, Sevastopol, Leningrad and Helsinki at the end about twice as often as the Blitz). Tried on 100 wars with the Anvil forced (base 73%): fewer infantry 70%; `need` 0.66-0.76 61-67%; a lighter loss penalty 78%; stopping at 0.90 63%, 0.88 59%, 0.86 51-53%. Adding a Soviet infantry in Moscow or Riga moved the Blitz and the Air Marshal down 5-15 points but left the Anvil at 62%, so the theater set-up stays as it is. 0.86 is where the Air Marshal already stops (0.68 + 0.18): the Anvil still only strikes with crushing odds, it just no longer brings twice what it needs. |
| Measured the take-turns game with `tests/sim.js` (the report's method) | The report's numbers come from it. Simultaneous rounds (the lobby's default) were checked too: 80 all-bot wars, Axis 40/80 before and after, the Anvil 14/25 before and after, no errors. |
| `tests/regress-eastern-balance.js` (in `games-src/iron-fronts/tests/`) keeps it fixed | 600 seeded Eastern wars; fails if the Axis is outside 40-55% or the Anvil is more than 10 points above the other Axis commanders. Written and committed before the fix (red: Axis 60.5%, Anvil 71.3% against 55.0%); green after (Axis 51.3%, Anvil 44.1%). |

Results, `tests/sim.js eastern` (take turns, mixed options), Axis wins before → after:

| Seeds | Axis | Anvil | Blitz | Air Marshal |
|---|---|---|---|---|
| The report's, offset 1000 × 200 | 62.0% → 55.0% | 37/56 → 23/56 | 38/66 (same) | 49/78 (same) |
| New, offset 7000 × 400 | 59.8% → 49.5% | 107/146 → 66/146 | 71/135 (same) | 61/119 (same) |
| Fresh, offset 50000 × 400 (after only) | 50.8% | 81/139 (58%) | 62/118 | 60/143 |
| All 1,000 after | 51.1% | 170/341 (50%) | 171/319 (54%) | 170/340 (50%) |

The Pacific is untouched (the Anvil only plays the Eastern Front): Japan 42.0% on the report's seeds (as reported) and
45.3% on offset 7000 × 400, 44.2% over the 600. Its weak spot is the Blitz (32-38%); a Pacific nudge is left for a
separate change.
