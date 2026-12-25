# The 15 steps (pipeline/STEPS.md): Chicken Math. On the shelf as chicken-math, version 14. Made before this list existed (2026-12-20 to 2026-12-22); written 2026-12-25 from what the files and git show.

1. Questions: not done: no questions to Andy and no answers are written down. The game was built from the family's board game notes (first commit, 2026-12-20). DECISIONS.md lists the calls the builder made, and 5 open questions that have no answer yet
2. Design: done 2026-12-22, every design call with its reason and its numbers is in DECISIONS.md (652 lines, up to the last change), and the numbers stand at the top of engine.js. There is no DESIGN.md
3. Build: done 2026-12-20, one player against 2 or 3 bot farms, pause, save and Continue (tests/save-test.js), played by tapping in tests/smoke.js, and the phone screen in tests/regress-phone-fit.js. There is no online play: the game is for one player
4. Balance: done 2026-12-22, 300 bot games of 3 years on the last version (the step asks for 1,000; 1,000 were run once, on 2026-12-21). A farm is worth $381 on average, 15 of 900 careful farms went broke, no errors. Wins by style of play: grower 44%, guard 29%, showman 28%
5. Looks: not done: nobody who didn't build it is recorded as judging the pictures, and there are no before and after pictures
6. Explains itself: done 2026-12-21, a tour, a "what to do next" line, cards on birds, reasons on blocked buttons, and a first game that brings things in over two seasons (tests/explain.js, tests/regress-first-game.js). The explain check finds 7 of 8 (no Why?)
7. Less waiting: not done: no "Waiting" in README.md and nothing counted. One player; the bot farms' turns are shown one after the other
8. Why, why, why: not done: no Why? on choices. pipeline/briefs/14-why-why-why.md names this game as one that wants it next: "say what a bird is worth now, later, and why nobody wants it"
9. Fresh eyes: not done: no first-time player is recorded. tests/new-player.js is a script that follows the advice line, not a person; "found in play" in the commit of 2026-12-20 was the builder
10. Fix: done 2026-12-22, everything Andy reported on 2026-12-21 and 2026-12-22 was fixed with a failing check first: 41 tests/regress-*.js, most of them committed red before their fix. DECISIONS.md, "Open questions", lists what is left. There was no fresh-eyes list
11. Every test: not done: pipeline/checks/run-all.mjs fails today (2026-12-25) on waiting, and nothing written down says all of tests/ ran on version 14
12. Ship: done 2026-12-22, version 14 (first on the shelf 2026-12-20). The shelf copy has the same files as this folder
13. Andy plays: not done: Andy played it, also on a phone (his words of 2026-12-21 and 2026-12-22 are in DECISIONS.md), and each correction was built with a check. But none became a line in pipeline/LESSONS.md, which is what this step asks for
14. Weekly report: done 2026-12-20, in the weekly report of that day (1,450 bot games, no errors, fun 15 of 25, unity and kit passed). That report is on the branch report/2026-12-20, which is not merged, so reports/ in this checkout does not have it
15. Unity-ready: not done: the unity check gives a warning, not a pass: fields set to undefined in the game's event records ($.ev[].score). The rest is right (its own api.js, exact replay, saves, bots off the dice). No recorded games have been exported
