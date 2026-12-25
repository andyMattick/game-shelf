# The 15 steps (pipeline/STEPS.md): Midnight Manor
On the shelf as `midnight-manor`, version 4. The game went on the shelf on 2026-11-25, before this list and before the repo's history starts (2026-11-30). Each line says what the game's files, the weekly reports and the git history show for that step, read on 2026-12-25. "not done" means no record was found or only part was done. Only Andy drops a step.

1. Questions: not done: no questions to Andy and no answers are on record for this game
2. Design: not done: DESIGN.md is the plan for the look (colour, type, layout) and for how the game explains itself. The rules and their numbers are only in engine.js and How to play, and no "go" from Andy is on record
3. Build: done 2026-11-25, on the shelf that day (the date in game-shelf/games.js; the repo starts five days later): 2 to 4 explorers, bots, pass and play, online by room code, pause and save; tests/smoke.js
4. Balance: done 2026-12-13, reports/2026-12-13.md: 2,000 and 1,500 all-bot games, 0 rule errors; seats win 34, 34 and 31% with 3 players and 29, 23, 26 and 22% with 4; 11.5 rounds a game. No number was tuned on record. Found and not changed: games run from 40 to 168 actions
5. Looks: not done: no record of somebody who did not build it judging the pictures. DESIGN.md "Review against the brief" is the builder's own. What there is instead: Andy said on Dec 12 that the rooms were too small to tap, and that was measured and fixed
6. Explains itself: done 2026-12-02, commit 87a4b67: a nine-step tour on the real house, the 💡 line with the numbers, ⚖ every move side by side, cards with what a bot will likely do, ✓ and ✗ checklists, "While you were away" (help.js; tests/explain.js and ux.js). run-all "explain": everything but Why? (see 8)
7. Less waiting: not done: the README has no "Waiting" part. Explorers take their 3 actions one after another, and nobody has counted the watching or asked whether they could choose at the same time
8. Why, why, why: not done: the step came on 2026-12-22 and nothing was done for it here. The game has no Why? (run-all says so)
9. Fresh eyes: not done: no record of somebody new playing a whole game from the screen alone, and no "I got lost" list
10. Fix: not done: there is no "I got lost" list to work from (see 9). What was fixed instead: Andy's report of Dec 12, measured first and kept fixed by tests/taps.js
11. Every test: not done: no record of all the tests run on today's version (Watch changed it on 2026-12-24), and it was not in the old-tests work of 2026-12-24 and 25. The last weekly run (2026-12-20, on its branch) had sim.js 2,000, nopeek.js, explain.js and smoke.js passing; save-test.js, pick-test.js, taps.js, ux.js and pacing-test.js were not run. run-all today: FAIL on Waiting and on this list
12. Ship: done 2026-12-24, version 4 on the shelf as `midnight-manor` (first there 2026-11-25; last change Watch). The shelf copy is the source plus the score pad line (compared 2026-12-25)
13. Andy plays: not done: he played and wrote on Dec 12 ("The rooms are often too small and difficult to click on what I want"); it was fixed (README "Taps, zoom and the map rail") with a check (tests/taps.js), but LESSONS.md has no lesson from it
14. Weekly report: done 2026-12-13, reports/2026-12-13.md (and 2026-12-06): 2,000 and 1,500 bot games, 0 rule errors, seats even, 11.5 rounds. A report for 2026-12-20 is written but sits on branch report/2026-12-20, not in reports/
15. Unity-ready: dropped by Andy 2026-12-25, "Ignore the unity check for all."
