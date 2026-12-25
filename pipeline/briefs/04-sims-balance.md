# Brief 04: sims and balance

Stage 4 of the prototype pipeline (`pipeline/README.md`). Who: the builder.

## Steps

1. Run `tests/sim.js` with at least 1,000 games across every player count, side, option and length (in the
   background; poll). Record: rule errors (must be 0), wins by side, seat, player count, personality and difficulty,
   game length, and the game's own numbers (raids, bankruptcies, lead changes, close finishes).
2. Compare with the targets in DESIGN.md. Defaults if it has none: every side, seat and personality wins 40 to 60%;
   first player within 5 points of the others; game length within the shelf blurb; no option picked in more than 70%
   of wins (a must-pick); no game shorter than a quarter of the median or stuck at the action cap.
3. Change **numbers**, not the design, one at a time, and rerun. Write each change and its evidence in DESIGN.md
   (numbers marked *(tuned)* like Outlaw Trail's).
4. Fun from the logs: lead changes, how close the endings are, comebacks, how often the bot's best move was obvious.
   One obvious move every turn means stage 2 failed: tell the lead.
5. Write a **Balance** section in the README with the table (Last Fleet's is the reference).

## One pass, one fix

Tune in one pass; if a target is still out after a reasonable fix, list it under "Left for next week" with the numbers
and move on. The weekly report rechecks it.

## Gate

The targets are met or listed with numbers; the README has the Balance section; `run-all.mjs` still has no FAIL.

## Environment

Where things are, how to run a browser, what you may stop and delete: `briefs/00-environment.md`. How the lead
briefs you and checks your report: `pipeline/AGENTS.md`.
