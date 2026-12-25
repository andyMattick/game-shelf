# Dead Reckoning: balance calls

Calls made on Sam Mattick's game outside the story text. None of them change any written scene, ending or person.

## Shortcuts are a hard push (Dec 20, 2026)

| Call | Why |
|---|---|
| A shortcut on foot is a **hard push**. If the band gets across, it eats and drinks a second day's share (with the usual hunger and thirst hurt if there isn't enough), everyone ends sore (−8 to −12 health, +3 for elders and children), and the push counts as two days on your feet toward fatigue. Turning back costs nothing extra. Driving across a shortcut is not a push. | The weekly report (Dec 20) found rushing was the best way to play: the Rusher test player reached a good ending 40% of the time (38 to 39% in larger runs), above the 15 to 35% the design aims for and level with or above careful play. The cause: a shortcut saved a whole day of food and water and a leg's worth of risky scenes, and cost only a crossing check. Most runs end in thirst or hunger (Careful: 66 of 195 losses in 300 runs), so a free day of supplies was worth more than anything else on the map. Covering two legs in a day on foot should cost what two days cost, and it should hurt. |
| The cost is shown before and after. The place card says "Hard push: if you get across, everyone eats and drinks 2 days' share, ends sore … and has 2 days on their feet", the morning list says "shortcut · a hard push: 2 days of food & water, sore legs", How to play mentions it, and on arrival a short scene, "A Hard Push", shows the −food, −water and −health chips. | The owner's rule for these games: a player must see why a choice costs what it does. A hidden penalty would only move the numbers. |
| The test players were not changed. | The Rusher still takes every shortcut. The rule changes what that is worth, so a person who rushes meets the same cost. |
| Result: Rusher 39% → 30% (300 runs a style), 38% → 31% (1,000 runs), 38% → 31% (2,500 runs); Careful unchanged at 35 / 37 / 38%. One to three shortcuts in a run still pays about as well as careful play; four or more falls under 20%. Endings reached: 84 → 85 (300 runs), 94 → 94 (1,000). | Rushing is now a gamble: a shortcut or two when the Tide is close is a good call, chaining them starves and wears out the band. |
| Tried and dropped: no water refill on the way after a shortcut (it changed the run's dice order, so its effect was lost in the noise), and fatigue counting the push as three days (stronger, but not honest: it is two legs, so two days). | |
| Explorer (about 20%) and Hard (17 to 22%) were left alone. | Hard is meant to be harsh. The Explorer takes every side quest, which the design calls "where most of the rare endings and the best companions are. They are also how people die." Careful and Loyal play stay in their 30 to 45% band. |

## Pipeline gates (Dec 20, 2026)

| Call | Why |
|---|---|
| A top-level `api.js` wraps the game's own `src/api.js` as the pipeline's `GAME_API`. The state is the game's own save (setup and the choices made); an action is the index of a choice on screen. The bots moved to `src/bots.js` (`tests/bots.js` re-exports them) so the shelf copy, which has no tests folder, can load them. | The unity check only looks at the top folder. Wrapping the save keeps one engine and makes replays and saves exact by construction. |
| `net.js` and `lobby.js` from the arcade kit are loaded but do nothing; `GameSave.whoMoves` returns nobody. | The kit contract. One player on one device: nobody to alert, no rooms. |
| `tests/nopeek.js` scrambles what the player can't see (the dice to come, what is in places still in the fog, rumour truth, unrevealed secrets, hidden bites), redraws the morning and checks every test player picks the same; `tests/smoke.js` plays on a phone upright and sideways and takes a shortcut to check the hard-push card and scene. | The tests gate, and to check the new cost is on screen. |
