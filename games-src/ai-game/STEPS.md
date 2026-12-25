# The 15 steps (pipeline/STEPS.md): Signal and Noise. Never shipped: the shelf shows it as "Coming soon" under the id signal-noise. Made before this list existed; written 2026-12-25 from what the files and git show.

1. Questions: not done: no questions to Andy and no answers are written down in the folder or in git
2. Design: not done: DESIGN.md is the plan for the look (colours, type, layout). The rules are only "Rules in short" in README.md, and not every rule has its number there
3. Build: done 2026-12-12, bots, several people on one device and online rooms were in the first commit (2026-11-30); save, Continue and pause came on 2026-12-12. README says a whole game was played at phone and computer size, but no browser test is kept in tests/
4. Balance: done 2026-11-30, 3,000 bot games (tests/sim.js): Lantern wins 50.5%, Meridian 46.7%, stalemate 2.8%, no errors. The weekly report of 2026-12-13 measured the same. Not measured: whether one choice is always best
5. Looks: not done: nobody who didn't build it judged the pictures. DESIGN.md has only the builder's own critique after the first screenshots
6. Explains itself: not done: How to play only (1 of 8 in the explain check). No tour, no "what to do next" line, no cards, no test
7. Less waiting: not done: no "Waiting" in README.md and nothing counted. By the rules everybody chooses in secret in the same cycle, but nobody measured it
8. Why, why, why: not done: no Why? on any choice. pipeline/AUDIT.md says the case files tell what each choice does, not why you would pick it
9. Fresh eyes: not done: no record of a first-time player
10. Fix: not done: there is no list from a player. The weekly reports of 2026-12-06 and 2026-12-13 ask for three things that are still open: bots off the game's dice, a no-peek test, a browser test
11. Every test: not done: tests/ holds only sim.js. pipeline/checks/run-all.mjs fails today (2026-12-25) on unity, waiting and tests
12. Ship: next, the card on the shelf says "Coming soon" (game-shelf/games.js, soon: true, added 2026-11-25) and the game has no version number
13. Andy plays: next
14. Weekly report: done 2026-12-13, in reports/2026-12-06.md and reports/2026-12-13.md (kit went from fail to pass, fun 14 of 25). A report of 2026-12-20 also has it, on the branch report/2026-12-20, which is not merged
15. Unity-ready: not done: the unity check fails. The bot's choice changes when only the dice still to come change (seeds 11 and 2027). The game has no api.js of its own (the check uses pipeline/adapters/ai-game.api.js)
