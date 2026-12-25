# The 15 steps (pipeline/STEPS.md): Spirit of '76
This folder is on the shelf as `spirit-76`, version 3. It was made in November 2026, before this list existed. Each line says what the files showed on 2026-12-25. "not done" means no record was found, or only part of the step was done.

1. Questions: not done: no questions to Andy and no answers are written down for this game
2. Design: not done: there is no DESIGN.md. The rules are in README.md under "Rules in short", without every number, and no "go" from Andy is written down
3. Build: done 2026-12-02, ten battles and a campaign against a bot, two on one device, online, pause, save and continue (kit check PASS). tests/smoke.js plays a few turns on a computer and a phone, and tests/save-test.js came the same day. On the shelf since 2026-11-28
4. Balance: done 2026-12-06, 200 all-bot battles and 5 campaigns: Patriots 107, British 93, 0 rule errors (reports/2026-12-06.md, the same on Dec 13). That is 200 battles, not 1,000. Each of the 10 battles was played 20 times and came out between 35 and 65% (Trenton 8 to 12, Monmouth 13 to 7); 20% end on time
5. Looks: not done: no record of who judged the pictures or what they said. pipeline/briefs/BRIEF-save-and-graphics.md calls this one of "the three games already reviewed", and README.md has the "Visual style" that came of it; no pictures are kept
6. Explains itself: done 2026-12-02, a first-battle tour, a next-move line, cards, intents and checklists with numbers (README.md "The game explains itself", tests/explain.js and ux.js; 7 of 7 in reports/2026-12-06.md)
7. Less waiting: not done: README.md has no "Waiting". Each side takes its turn alone, and nobody counted how much of a battle is spent watching
8. Why, why, why: not done: no Why? in the game. pipeline/briefs/14-why-why-why.md (Dec 22) says this game was not played far enough to judge
9. Fresh eyes: not done: no record of a first-time player playing a whole battle, and no "I got lost" list. pipeline/AUDIT.md (Dec 1) says nobody played a whole game
10. Fix: not done: there is no list from steps 5 and 9 to fix. What was fixed came from the first gate run (a no-peek test, a save test, the bots' own dice, Dec 2)
11. Every test: not done: no record of all of tests/ run on today's version. The last runs written down: reports/2026-12-06.md (node tests and the computer smoke test passed; phone, save, ux and pacing tests not run) and reports/2026-12-13.md (node tests only). The game changed after that (Watch, Dec 24). pipeline/checks/run-all.mjs fails today on "waiting"
12. Ship: done 2026-12-24, version 3, on the shelf since 2026-11-28 with cover and blurb; the last news line is Watch (Dec 24). The shelf copy matches this folder. No record that the live game was opened on a phone and a computer
13. Andy plays: next: no correction from Andy for this game is written down
14. Weekly report: done 2026-12-13, reports/2026-12-13.md: 200 battles and 5 campaigns, Patriots 107, British 93, 0 rule errors (also in reports/2026-12-06.md). There is no report in reports/ since
15. Unity-ready: not done: the unity check says WARN, not PASS. The engine loads bare, replays exactly and carries on from a save, but through the pipeline's stand-in (pipeline/adapters/spirit-76.api.js). No api.js of its own, no unity/ folder. 3 recorded games are in pipeline/golden/spirit-76
