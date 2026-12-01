# The weekly games report

A scheduled run reads this file and follows it. Andy asked (Nov 30, 2026): "Run bot tests, determine fairness and fun
factors as well as make suggestions. Also run a marketability test to determine how the games compare to Steam and the
Google Play store, to see which ones we bring to market."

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
   - Search the web for comparable games on Steam and Google Play: the source board game's digital versions and
     similar indies. Note prices, review counts and ratings, follower and wishlist signals where public, and release
     dates.
   - Judge each shelf game's appeal, how crowded its space is, its hook, licensing or IP risk (themes borrowed from
     films and board games: what's safe as an original game), and the work needed to ship (Unity port, art, online
     backend, mobile).
   - Give a verdict per game (bring to market / promising, needs X / keep as a shelf game) and a ranked "bring to
     market" shortlist with a suggested platform and price.
   - Cite sources.
7. **Report:**
   - Write `reports/YYYY-MM-DD.md` and commit it to a branch `report/YYYY-MM-DD`, with a pull request against main.
     Don't change game code in the report run.
   - Also give Andy a short summary: the 3 biggest balance problems, the 3 best fun scores, and the top 3 market picks.
   - Compare with the last report in `reports/` where there is one (what got better or worse).

## Games on the shelf

| Folder | Shelf id | Notes |
|---|---|---|
| end-of-track | end-of-track | 2 or 4 players; short/standard/long |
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

The plan for the game not yet built (`plans/last-fleet.md`) gets a marketability verdict only.
