# Chasing Jesse James: judgement calls

Places where Andy's notes left a choice, or where a rule needed a number, and what the game does. Older calls are in
the README under each dated section (marked *choice*); this file starts with the Dec 21 balance fix.

## Gang v Gang, Dec 21, 2026 (weekly report of Dec 20: the one-gang game fell to gang 17%)

| Call | Why |
|---|---|
| Jobs keep Andy's Dec 20 crews: banks and trains 3, stagecoaches 2, store tills, saloons and ranch payrolls 1. `tests/traps.js` was changed to check these, not the jobs. | Andy, Dec 20: "Banks and trains should take 3, stagecoaches should take 2", plus the one-rider quick-cash jobs ("easier and more common to find single robbery locations"). The test still checked the Dec 19 rule ("most robberies are 1-2 people"), which Dec 20 replaced on purpose. It now checks each job's crew against its kind (`JOBS`), and that one-rider jobs are still the most common. |
| The getaway fund stays, at $300 a rider for rival gangs (`MONEY.fund`, unchanged), and **$100 a rider for one gang of six** (`MONEY.fundOne`), scaled to the chase's length: $600 for the full chase, $420 ($70 a rider) for the short chase (`fundPer`). | $300 a rider was tuned on rival gangs (two gangs of three, $900 each; the law wins 45-48%). The one gang has six riders, so it needed $1,800 before anyone could leave: the stash averaged about $1,500, so most games ended with nobody able to buy a fare (gang 17%, short chase 6.5%). Andy's rule (a gang-wide target first, then fares biggest stakes first) is kept; only the number changes for that mode. Between $50 and $150 a rider the one-gang result barely moves (36-40% with the old bot), so the lowest round number that still makes the gang save first was picked. |
| The one-gang bot pays witnesses only with a lawman one trail away, 30% of the time (was: two trails, 60%). Rival gangs keep the Dec 20 habit. | The bot spent about $250 a game silencing witnesses, which the posse bots never read, so the sims charged the gang for nothing and starved its fund. A human posse does read witnesses; this only stops the bot wasting money. Rival gangs were tuned with the old habit (both gangs pay alike), so they keep it. |
| The one-gang Jesse heads for the border once his stash is $200 (`GANG_STASH` 2, was 7, i.e. $700). | The Dec 19 number was bags (7) carried into dollars. Since Dec 20 Jesse only has a fare once the fund is full, so waiting for $700 on top kept him on the map with a ticket in his pocket. Rival gangs use their own `RIVAL_STASH`, unchanged. |
| `orderFlow` (gang-help.js) gives a bribe, a hand-over of money and a horse their own line instead of reading `legs`. | Dec 20 added bribe records to the gang's beats; anything reading every record as a ride crashed (`tests/gang-explain.js`). The game's own screens already skipped them, so a player could not hit it today, but the help function no longer depends on its callers being careful. |

**Not reached: the short chase for one gang.** It is 21-27% for the gang (400-game runs on several seeds), up from
6.5% but under the 30% aimed for. It was already 19% before the getaway fund, and no fund amount (even none) lifts it
past about 27%. Fewer posse horse tickets in the short chase (4 instead of 7) reached 29%, but that is a rule change
for that mode, not a fund tuning, so it was left for Andy.

- **One-gang mode stays hidden** (Andy, Dec 21, 2026: "Leave it hidden"). Setup offers rival gangs only. The one-gang mode is kept for old saves and the tests, so the weekly report should read its numbers as background, not as a problem players see.
