# The 15 steps (pipeline/STEPS.md): Silent Deep
This folder is on the shelf as `silent-deep`, version 3. It was made on 2026-11-30, before this list existed. Each line says what the files showed on 2026-12-25. "not done" means no record was found, or only part of the step was done.

1. Questions: not done: Andy's idea is the first line of DESIGN.md (Nov 30), but no questions to him and no answers are written down
2. Design: done 2026-11-30, DESIGN.md sections 1 to 10: the board, the pieces, a turn, ripples, monsters, objectives, what each side sees, online and secrets, bots, the numbers. A "go" from Andy is not written down
3. Build: done 2026-11-30, the sub or the fleet against bots, one device with a curtain, online with a referee device, pause, save and continue (kit check PASS). tests/smoke.js runs on a computer and on a phone upright and sideways, both sides (57 checks passed on Dec 6)
4. Balance: done 2026-11-30, 1,400 all-bot games, 0 rule errors: the sub's side wins 50 to 55% in every line-up (README.md "Balance"). The weekly reports played 600 more each: 45 to 60% in every line-up
5. Looks: not done: README.md has "Review against the brief (Nov 30)" and "Graphics review (Nov 30, second pass)" with what was changed, but not who judged, and no marks. The pictures (tests/shots.js) are not kept
6. Explains itself: done 2026-12-02, a tour of 9 steps for the sub and 7 for the fleet, a next-move line, cards with intents, checklists on grey buttons, Compare (README.md, DESIGN.md section 11, tests/explain.js with about 35,000 checks, ux.js)
7. Less waiting: not done: README.md has no "Waiting" and nobody counted the waiting. By design everyone gives orders in secret at the same time (README.md "How a turn goes"), so there may be little to find, but that is not measured or written where the step asks
8. Why, why, why: not done: no Why? in the game. pipeline/briefs/14-why-why-why.md (Dec 22) says this game was not played far enough to judge
9. Fresh eyes: not done: no record of a first-time player playing a whole game, and no "I got lost" list. pipeline/AUDIT.md (Dec 1) says nobody played a whole game
10. Fix: not done: there is no list from steps 5 and 9 to fix. The two reviews of Nov 30 in README.md say what was changed after them
11. Every test: not done: no record of all of tests/ run on today's version. The last runs written down: reports/2026-12-06.md (rules 299, no-peek 10,742, explain and the computer smoke test passed; phone, save, ux, online and pacing tests not run) and reports/2026-12-13.md (node tests only). The game changed after that (Watch, Dec 24). pipeline/checks/run-all.mjs fails today on "waiting"
12. Ship: done 2026-12-24, version 3, on the shelf since 2026-11-30 with cover and blurb (SHELF-ENTRY.md); the last news line is Watch (Dec 24). The shelf copy matches this folder. No record that the live game was opened on a phone and a computer
13. Andy plays: next: no correction from Andy for this game is written down
14. Weekly report: done 2026-12-13, reports/2026-12-13.md: 600 games, 0 rule errors, the sub's side 45 to 60% in every line-up, 8.1 turns (also in reports/2026-12-06.md). There is no report in reports/ since
15. Unity-ready: not done: the unity check says WARN, not PASS. The engine loads bare, replays exactly and carries on from a save, but through the pipeline's stand-in (pipeline/adapters/silent-deep.api.js). No api.js of its own, no unity/ folder. 3 recorded games are in pipeline/golden/silent-deep
