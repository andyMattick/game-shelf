# How we make a game, start to finish

Andy, Dec 24, 2026: "You don't get to choose which steps we use." So:

- **Every step is done, in this order.** The builder doesn't pick. A step that seems not to fit is still done, and what it
  found is written down ("one player, nobody waits").
- **Only Andy drops a step,** for one game at a time, in his own words with the date.
- **Every game keeps a list,** `STEPS.md` in its folder, with one line a step. `checks/run-all.mjs` fails when a line is
  missing, not done or empty, and a new game can't be put on the shelf until it passes.

| # | Step | What happens | Done when |
|---|---|---|---|
| 1 | **Questions** | The idea in one paragraph. 3 to 5 questions for Andy: who plays whom, how you win, how long, the feeling. Always: can everybody choose at the same time? | Andy has answered |
| 2 | **Design** | Every rule with its number, in `DESIGN.md`. At the same time is the default; turns one by one need a reason | Andy says go |
| 3 | **Build** | The game, its computer players, playing online, pause and save | It plays start to finish on a phone and a computer |
| 4 | **Balance** | 1,000 games played by the computer, numbers tuned | Every side wins 40 to 60% (with 4 players, about 1 in 4 each), and no choice is always best |
| 5 | **Looks** | Somebody who didn't build it judges the pictures, the board, the movement and the phone screen | Before and after pictures, and nothing cut off or covered |
| 6 | **Explains itself** | What to do next, why a button is off, where everything came from | A new player always knows the next thing to do |
| 7 | **Less waiting** | Count how much of the game is spent watching others, then let people choose at the same time | The numbers are in the README under "Waiting" |
| 8 | **Why, why, why** | Every choice says what it does to you, and keeps answering why until it reaches how you win | A new player can say what each choice would have done |
| 9 | **Fresh eyes** | Somebody who has never seen the game plays all of it from the screen alone. Where were they lost? Was it fun? | A whole game played, and every "I got lost" written down |
| 10 | **Fix** | Worst first. For each problem, first a check that fails, then the fix | Every item is fixed, or listed for next time with the reason |
| 11 | **Every test** | All the game's tests and `checks/run-all.mjs`, on the finished version | Nothing fails |
| 12 | **Ship** | Cover, blurb, news line, on the shelf. Open the live game on a phone and a computer | The live game is the tested one |
| 13 | **Andy plays** | His corrections go back to step 2, 3 or 6. Each becomes a lesson, and a check where a script can see it | `LESSONS.md` has them |
| 14 | **Weekly report** | The bots play it again every week | The report is in |
| 15 | **Unity-ready** | The rules, the data and recorded games in a form Unity can use | The unity check passes |

**Step 15, Unity-ready, is dropped for every game** (Andy, Dec 25, 2026: "Ignore the unity check for all."). A game's list says so on its line 15, and nobody works on the unity check unless he asks for it again.

**Changing a game that is already out:** steps 4 to 13 again, for what changed. Step 1 if the change can be read two ways.
**Justin's games, and anybody else's:** the same list. Whoever reviews runs what the maker couldn't.

The details of each step are in `README.md` and `briefs/`.

## The list a game keeps

`games-src/<game>/STEPS.md`, one line a step, saying what was found, not only "done":

```
1. Questions: done 2026-12-24, 4 answers in DESIGN.md
7. Less waiting: done 2026-12-24, 77% of choices made at once (was 41%)
15. Unity-ready: dropped by Andy 2026-12-24, "his words"
```

Steps 12 to 14 can say `next`: they come after the game is on the shelf.
