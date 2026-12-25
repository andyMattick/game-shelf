# The 15 steps (pipeline/STEPS.md): Rust Runners
This folder is on the shelf as `rust-runners`, version 3. It was made in November 2026, before this list existed. Each line says what the files showed on 2026-12-25. "not done" means no record was found, or only part of the step was done.

1. Questions: not done: no questions to Andy and no answers are written down for this game
2. Design: not done: DESIGN.md is the plan for the look, plus how a turn goes ("everyone drives at once", Nov 26). The rules with their numbers (dice, rig sizes, the storm, the drone) are not in it, README.md has no rules, and no "go" from Andy is written down
3. Build: done 2026-12-02, against bots, several on one device with a curtain, online, pause, save and continue (kit check PASS). tests/smoke.js plays a few turns on a computer and a phone; tests/save-test.js, pick-test.js and seq-test.js are older. On the shelf since 2026-11-25
4. Balance: done 2026-12-06, 2,000 all-bot races and a seat check, 0 rule errors: 93% reach Haven, seats with 3 players 33 / 31 / 36% (reports/2026-12-06.md). On Dec 13, over 1,500 more: 35 / 33 / 32% with 3 players, 24 / 26 / 27 / 23% with 4
5. Looks: not done: no record that somebody who didn't build it judged the pictures. DESIGN.md "Review against the brief" is the builder's own ("I changed it"). tests/shots.js makes pictures; they are not kept
6. Explains itself: done 2026-12-02, a first-race tour of 9 cards, a next-move line, rig cards with intents, checklists on grey buttons, a note for every gain and loss, Compare (DESIGN.md "How it explains itself", tests/explain.js and ux.js; 7 of 7 in reports/2026-12-06.md)
7. Less waiting: not done: README.md has no "Waiting" and nobody counted the waiting. By design every driver picks in secret at the same time (DESIGN.md, Nov 26), so there may be little to find, but that is not measured or written where the step asks
8. Why, why, why: not done: no Why? in the game, and no check that a new player can say what each choice would have done. pipeline/briefs/14-why-why-why.md (Dec 22) lists it as not needed, as a "short family game". That was the builder's call, and only Andy drops a step
9. Fresh eyes: not done: no record of a first-time player playing a whole race, and no "I got lost" list. pipeline/AUDIT.md (Dec 1) says nobody played a whole game
10. Fix: not done: there is no list from steps 5 and 9 to fix. What was fixed came from the first gate run: the bot no longer draws from the game's dice, and a no-peek test (Dec 2)
11. Every test: not done: no record of all of tests/ run on today's version. The last runs written down: reports/2026-12-06.md (node tests and the computer smoke test passed; phone, save, ux and pacing tests not run) and reports/2026-12-13.md (node tests only; seq-test.js skipped). The game changed after that (Watch, Dec 24). pipeline/checks/run-all.mjs fails today on "waiting"
12. Ship: done 2026-12-24, version 3, on the shelf since 2026-11-25 with cover and blurb; the last news line is Watch (Dec 24). The shelf copy matches this folder. No record that the live game was opened on a phone and a computer
13. Andy plays: next: no correction from Andy for this game is written down
14. Weekly report: done 2026-12-13, reports/2026-12-13.md: 2,000 races and a 1,500-race seat check, 0 rule errors (also in reports/2026-12-06.md). There is no report in reports/ since
15. Unity-ready: dropped by Andy 2026-12-25, "Ignore the unity check for all."
