# The 15 steps (pipeline/STEPS.md): Strata Strike. On the shelf as strata-strike, version 3 (the folder is called chopper-game). Made before this list existed; written 2026-12-25 from what the files and git show.

1. Questions: not done: no questions to Andy and no answers are written down in the folder or in git
2. Design: done 2026-11-30, the rules with their numbers are at the top of README.md (4 layers, who hunts whom, 3 orders a turn, how far each unit moves, 3 shields, a unit back every 4th round, points after round 20). There is no DESIGN.md, and no "go" from Andy is written down
3. Build: done 2026-11-30, bots, several people on one device, online rooms, pause and save. tests/save-pause.js covers pause and Continue, tests/smoke.js was added on 2026-12-02, and tests/ux.js runs at computer and phone size
4. Balance: done 2026-11-30, 2,000 bot games with no rule errors, and 400 for each number of fleets (README, "Balance"): 2 fleets 187 and 204 wins; 3 fleets 130, 95, 168; 4 fleets 106, 87, 108, 89. The board for 3 and 4 fleets was widened for this. Still open: with 3 fleets the third seat wins 42% (weekly report 2026-12-13, 1,500 games)
5. Looks: not done: nobody who didn't build it judged the pictures. README has only the builder's own review and critique
6. Explains itself: done 2026-12-02, a tour of 9 cards, a "what to do next" line, cards on every unit with what a rival will do next, checklists on blocked moves, "While you were away". tests/explain.js and tests/ux.js. The explain check finds 7 of 8 (no Why?)
7. Less waiting: not done: no "Waiting" in README.md and nothing counted. Fleets take turns, 3 orders each
8. Why, why, why: not done: no Why? on choices. pipeline/briefs/14-why-why-why.md (2026-12-22) says this short game does not need one, but that is the lead's note, and only Andy drops a step
9. Fresh eyes: not done: no record of a first-time player
10. Fix: not done: there is no list from a player. The weekly report's one item, the third seat with 3 fleets (2026-12-06 and 2026-12-13), was not fixed and no decision on it is written down
11. Every test: not done: pipeline/checks/run-all.mjs fails today (2026-12-25) on waiting. The last full run on record is the weekly report of 2026-12-13 (sim, smoke and the gates passed); the Watch button was added after it, on 2026-12-24
12. Ship: done 2026-11-25, on the shelf since then (game-shelf/games.js; this is before the repo's history starts on 2026-11-30), version 3 now. The shelf copy was last made on 2026-12-24 and has the same files as this folder
13. Andy plays: not done: nothing written down says Andy played it or corrected anything, and pipeline/LESSONS.md has no line from this game. If he has not played it yet, this line is "next"
14. Weekly report: done 2026-12-13, in reports/2026-12-06.md and reports/2026-12-13.md (fun 17 of 25). A report of 2026-12-20 also has it, on the branch report/2026-12-20, which is not merged
15. Unity-ready: not done: the unity check gives a warning, not a pass: the game has no api.js of its own (the check uses pipeline/adapters/chopper-game.api.js). Everything else in the check is right, and recorded games are in pipeline/golden/chopper-game
