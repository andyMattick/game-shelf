# The 15 steps (pipeline/STEPS.md): CryoNation (next), an older version: the rebuild of 2026-12-20. It was the shelf's cryonation, version 4, for one day (2026-12-20 to 2026-12-21) and was then replaced by games-src/cryonation-grid. Its README.md still says "It is not on the shelf". Made before this list existed; written 2026-12-25 from what the files and git show.

1. Questions: not done: no questions to Andy and no answers are in the folder. DECISIONS.md says "The user handed every design call to us" and names an approved proposal that is not in the folder. Its 11 open questions have no answer written down
2. Design: done 2026-12-20, 47 numbered calls with their reasons and numbers in DECISIONS.md, and the rules by build step in README.md. There is no DESIGN.md
3. Build: not done: no pause sheet and no lobby.js (the kit check fails), and no online play. What there is: one player against three bots, saving, a whole game played by tapping at phone and computer size (tests/play.js)
4. Balance: done 2026-12-20, 500 bot games (the step asks for 1,000): Zenith 22%, Dusk 28%, Verdant 26%, Forge 24% (DECISIONS.md, "Final checks"). The first sim had Zenith at 52% and Verdant at 6%. Still open there: games are often lopsided, first to last about 68 points apart
5. Looks: not done: nobody who didn't build it is recorded as judging the pictures. tests/play.js and tests/peek.js take pictures as scripts
6. Explains itself: not done: a guided first round and How to play only (1 of 8 in the explain check). No "what to do next" line, no cards, no reasons on blocked actions, no test
7. Less waiting: not done: no "Waiting" in README.md and nothing counted
8. Why, why, why: not done: no Why? on choices (the step is from 2026-12-22, after this version left the shelf)
9. Fresh eyes: not done: no first-time player is recorded. The player in tests/play.js is a script that always obeys
10. Fix: not done: the weekly report of 2026-12-20 found two failed gates in this version while it was live (bots read the game's dice; no pause sheet, no lobby.js). Neither was fixed: the game was replaced the next day
11. Every test: not done: pipeline/checks/run-all.mjs fails today (2026-12-25) on unity, kit and waiting, and there is no smoke test and no save test
12. Ship: done 2026-12-20, version 4 of cryonation on the shelf ("replace the shelf game with the rebuild"). Taken off on 2026-12-21, when the grid game replaced it
13. Andy plays: not done: nothing written down says Andy played this version or corrected anything in it. It was live for one day
14. Weekly report: done 2026-12-20, in the weekly report of that day (300 bot games, no errors, fun 18 of 25; unity and kit failed). That report is on the branch report/2026-12-20, which is not merged. No later report will have it: it is not on the shelf
15. Unity-ready: not done: the unity check fails. A faction bot's first answer to an order changes when only the dice still to come change (seeds 11 and 2027)
