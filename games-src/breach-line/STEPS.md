# The 15 steps (pipeline/STEPS.md): Breach Line. On the shelf as breach-line, version 3. Made before this list existed; written 2026-12-25 from what the files and git show.

1. Questions: not done: no list of questions and answers is kept. What there is: one answer from Andy on the feeling, 2026-11-30, in DESIGN.md ("you punch, clear out the little baby hive bugs. A big monster comes..."). Nobody asked whether everybody can choose at the same time
2. Design: done 2026-11-30, every rule with its number in DESIGN.md (316 lines: cards, bugs, bosses, mechs, raids, the Hive's quota). No "go" from Andy is written down
3. Build: done 2026-11-30, defender bots and a Hive bot, several people on one device, online rooms, pause and save. tests/smoke.js plays it by tapping at computer and phone size; tests/online.js and tests/save.js cover rooms and Continue
4. Balance: done 2026-12-06, 800 bot games at Normal (README, "Balance"): defenders win 50.5%. The Hive wins by personality: Brood 58%, Siege 55%, Swarm 54%, Hunter 50%, Tide 32%. Easy 77% and Hard 23% for the defenders, 300 games each. The Tide is under 40% and still open
5. Looks: not done: no judge who didn't build it is recorded, and no before and after pictures. What there is: Andy said on 2026-11-30 "the board is way too small", and the board's share of the screen was measured before and after at 7 screen sizes (README, tests/sizes.js: 21% to 55% at 1280x800)
6. Explains itself: done 2026-12-02, a tour of 9 cards, a "what to do next" line, cards on every piece with "Next Hive turn:", checklists on blocked actions, "While you were away". tests/explain.js and tests/ux.js. The explain check finds 7 of 8 (no Why?)
7. Less waiting: not done: no "Waiting" in README.md and nothing counted. Each defender takes a turn alone and the Hive moves after every one
8. Why, why, why: not done: no Why? on choices (the step is from 2026-12-22, after this game)
9. Fresh eyes: not done: no record of a first-time player playing a whole game
10. Fix: done 2026-12-06, what Andy reported was fixed: the board too small (measured by tests/sizes.js), what the bugs will do next (cards and arrows, tests/hover.js), Hunter too strong and Swarm too weak (71% and 24% to 50% and 54%). Left for next time in the weekly reports: the Tide at 32 to 33%. There was no fresh-eyes list, and the fixes are older than the red-first rule
11. Every test: not done: pipeline/checks/run-all.mjs fails today (2026-12-25) on waiting. The last full run on record is the weekly report of 2026-12-13 (rules 142 checks, no-peek, smoke all passed); the Watch button was added after it, on 2026-12-24
12. Ship: done 2026-11-30, on the shelf since then (game-shelf/games.js), version 3 now. The shelf copy was last made on 2026-12-24 and has the same files as this folder
13. Andy plays: done 2026-12-06, his corrections of 2026-11-30 (board size, what the bugs will do, the rhythm of raids) and 2026-12-06 (Hunter and Swarm) are in pipeline/LESSONS.md and in README.md
14. Weekly report: done 2026-12-13, in reports/2026-12-06.md and reports/2026-12-13.md (fun 21 of 25, second on the shelf). A report of 2026-12-20 also has it, on the branch report/2026-12-20, which is not merged
15. Unity-ready: dropped by Andy 2026-12-25, "Ignore the unity check for all."
