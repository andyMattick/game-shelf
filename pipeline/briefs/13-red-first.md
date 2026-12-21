# Brief 13: red first (every bug, balance problem or "feels wrong" report)

Who: **every builder fixing anything**, and the **lead** when writing a fix brief. Andy, Dec 21, 2026, on "write a
regression test that reproduces the reported bug, see it fail, then fix it": "do the first three and use it for Jesse
and Iron Fronts".

A green test means little if nobody has seen it fail. So, in this order:

1. **Turn the report into a number or a rule.** "The gang wins 17%" → "the gang wins 35–60% of seeded games".
   "The harvest never happens" → "a harvest in at least 10% of games". "Pot metal stays near 0" → "pot metal averages
   at least 2 in rounds 4–10". A rule bug → a fixed game state and the outcome the rules say. A screen bug → a browser
   step that checks what a player sees. **The lead sets the band** in the fix brief, from the report or Andy's words;
   the builder doesn't choose it.
2. **Write the test:** `tests/regress-<what>.js`. It exits 1 with a plain `FAIL:` line, and its header comment says what
   was reported, when, and the band. Fixed seeds; enough runs that the result doesn't wobble across the line.
3. **Run it on the code as it is and see it fail for the reported reason.** Commit the test alone first
   (`<Game>: failing test for <what>`) and paste the red output in your report.
4. **Fix the game.** Run the test again: green. Paste that output too.
5. **Never change the test, its seeds or its band to make the fix pass.** If the test itself is wrong, say why in the
   report and let the lead decide. If the band can't be reached, report the closest you got.
6. **Then refactor and rerun everything:** `checks/run-all.mjs`, the sim, rules, no-peek and smoke tests. A fix that
   moves another number (a bot lean, an ending) gets that number in the report.

The regress tests stay in the game for good, so the same problem can't come back unnoticed.

Fixes already covered (tests written after the fix, then shown red on the code from before it):
- Dead Reckoning, Rusher reaching the goal: `games-src/dead-reckoning/tests/regress-rusher.js`
- CryoNation, harvest and pot metal: `games-src/cryonation-grid/tests/regress-harvest-pot.js`
