# The weekly games report

A scheduled run reads this file and follows it. Andy asked (Nov 30, 2026): "Run bot tests, determine fairness and fun
factors as well as make suggestions. Also run a marketability test to determine how the games compare to Steam and the
Google Play store, to see which ones we bring to market." Dec 6, 2026: "we're switching to the itch.io path", so the
market study now compares with itch.io instead of Steam and Google Play.

## What the run does

1. **Set up:** clone this repo. Install nothing (network installs may be off). Use node and the Playwright already on
   the machine; if Playwright or Chrome is missing, skip the browser tests and say so.
2. **Bot tests, per game in `games-src/`:**
   - Run its sim (`node tests/sim.js` with a game count that finishes in a few minutes; read each sim's header for its
     arguments).
   - Run its rules tests where they exist.
   - Run long jobs in the background and poll, since shell commands time out at about 2 minutes. Close every browser a
     test starts.
   - Record: rule errors, games played, win rates by side, seat, player count, bot personality and difficulty, game
     length.
3. **Fairness:** for each game, flag:
   - any side, seat or personality outside about 40 to 60%
   - first-player advantage
   - dominant strategies or must-pick options (roles, gangs, gear, cards)
   - runaway leaders
   - degenerate games (very short, very long, stalls)
4. **Fun factors:** estimate from the sim logs where possible:
   - **Tension:** lead changes, how close the endings are, comebacks.
   - **Choice:** meaningful options per turn, how often the bot's best move is obvious.
   - **Pacing:** game length versus the shelf blurb, dead turns.
   - **Variety:** distinct openings and endings across seeds.
   - **Player interaction.**

   Give each game a 1 to 5 score per factor with one line of evidence.
5. **Suggestions:** the top 3 changes per game, ranked by impact and effort. Rules and balance tweaks come with the
   number to change and the sim evidence.
6. **Marketability:**
   - Search the web for comparable games on **itch.io** (Andy, Dec 6, 2026: "we're switching to the itch.io path"):
     the source board game's digital versions and similar indie board, strategy and browser games. Note price (paid,
     pay-what-you-want or free), ratings and rating counts, comments, collections and "popular" rank where public, the
     tags they use, and release dates. Steam or Google Play figures only as background, when no itch.io comparable
     exists.
   - Judge each shelf game's appeal, how crowded its space is, its hook, licensing or IP risk (themes borrowed from
     films and board games: what's safe as an original game), and the work needed to ship (Unity port, art, online
     backend, mobile). On itch.io the games can ship as they are (HTML5 in the browser), so judge the work to make an
     itch page: cover art, screenshots, a short trailer or GIF, a solo mode against bots, and the price model.
   - Give a verdict per game (bring to market / promising, needs X / keep as a shelf game) and a ranked "bring to
     market" shortlist for itch.io with a suggested price model (free, pay-what-you-want with a minimum, or a fixed
     price) and the itch tags to use.
   - Cite sources.
6b. **The pipeline gates** (added Dec 2, 2026; see `pipeline/README.md`). They cost nothing to run.
   1. **Check the checks first:** run `node pipeline/checks/selftest/run.mjs`. If a self-test fails, say so at the top
      of the report and don't trust that check's results this week.
   2. **Run every gate on every game:** `node pipeline/checks/run-all.mjs --all games-src` (about a minute; run it in
      the background and poll). It prints PASS, WARN or FAIL for five checks per game (unity, kit, explain, pacing,
      tests) with reasons.
   3. **Compare with last week:** put the summary table in the report with an arrow for each change since the last
      report (↑ better, ↓ worse). A check that got worse is news even when it's only a WARN.
   4. **Failing gates:** list each failing game, the check, the reason in one line, and the smallest fix. FAILs in
      **kit** (save, turn alerts, a secret key) or **unity** (a replay that doesn't match) come first. A secret key in
      the source also goes at the top of the short summary to Andy.
   5. **Golden replays:** for every game with goldens (`pipeline/golden/<game>/`), replay each one with the current
      engine. Say which no longer end on the recorded state, and whether that was an intended rules change that week
      (then re-export with `pipeline/checks/export-golden.mjs`) or a bug.
   6. **This week's lessons:** read the week's merged pull requests, README and DESIGN changes, and any notes from
      Andy (corrections, praise, "I got lost"). Write one line per new rule for `pipeline/LESSONS.md` in its format
      (the rule, then why: game, date, his words if short). Add them to `LESSONS.md` in the report's pull request,
      under the right heading, never rewording old lines.
   7. **Get smarter:** for each new lesson a script could check, say so ("could be a check: a panel over the board at
      phone size"). Don't write checks in the report run; the next build session adds the check and its self-test.
   8. **Walkthrough progress:** from the explain check, list which games now have a tour, advice line, cards,
      intents and checklists, against the ranked list in `pipeline/AUDIT.md`.
7. **Report:**
   - Write `reports/YYYY-MM-DD.md` and commit it to a branch `report/YYYY-MM-DD`, with a pull request against main.
     Don't change game code in the report run.
   - The report includes a **Gates** section (table, changes since last week, failing gates, golden replays) and a
     **Lessons this week** section (the new `LESSONS.md` lines).
   - Also give Andy a short summary: the 3 biggest balance problems, the 3 best fun scores, the top 3 itch.io picks,
     and one line on gates: "N games pass everything; failing: <game: check>…".
   - Compare with the last report in `reports/` where there is one (what got better or worse).

## Games on the shelf

| Folder | Shelf id | Notes |
|---|---|---|
| end-of-track | end-of-track | 2 or 4 players; short/standard/long |
| last-fleet | last-fleet | 2–5 players; short/standard/long; traitor option |
| breach-line | breach-line | co-op vs Hive; Easy, Normal, Hard |
| silent-deep | silent-deep | Nautilus vs alien fleet |
| outlaw-trail | outlaw-trail | solo run, solo Marshal, 1-v-1; deck and poker hands |
| jesse-james | jesse-james | hidden movement |
| legions-of-rome | legions-of-rome | |
| iron-fronts | iron-fronts | Eastern and Pacific theaters |
| iron-veil | iron-veil | |
| chopper-game | strata-strike | |
| midnight-manor | midnight-manor | |
| rust-runners | rust-runners | |
| last-stand | last-stand | |
| rebels-redcoats | rebels-redcoats | |
| sky-aces | sky-aces | |
| spirit-76 | spirit-76 | |
| ai-game | signal-noise | coming soon |


