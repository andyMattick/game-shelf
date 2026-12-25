# Brief 08: ship to the shelf

Stage 8 of the prototype pipeline (`pipeline/README.md`). Who: the lead.

## Steps

1. **Gates first.** `node pipeline/checks/run-all.mjs games-src/<folder>`: no FAIL. Run the game's sim (1,000 games,
   background), smoke, save, pacing, no-peek and online tests. Fix or stop; never ship a rule error or a page error.
2. **Copy the working source** into the repo: `games-src/<folder>/` (everything but `tests/shots/` and zips).
3. **Shelf entry:** write `SHELF-ENTRY.md` in the game folder (reference: `games-src/last-fleet/SHELF-ENTRY.md`): the
   `games.js` entry (id, room prefix, name, players, time, band colour, a blurb in plain words, `added` date) and the
   README table row. Then add the entry to `game-shelf/games.js` (replacing a "soon" entry if there is one).
4. **Cover:** `cover.jpg`, 480x640, from a real in-game screenshot (the graphics review made it); copy it to
   `game-shelf/covers/<id>.jpg`.
5. **Put it on the shelf:** `cd game-shelf && sh tools/add-game.sh ../games-src/<folder> <id> <prefix>`. It copies the
   game without its tests, points its `config.js` at the shelf's settings, and adds the score-pad script.
6. **Check the shelf copy locally:** open `http://localhost:8800/shelf-repo/game-shelf/` on desktop and phone sizes,
   open the game from its box, start a vs-bot game, pause, Save and quit, Continue from the shelf's front page.
7. **The weekly report's table:** add the game to "Games on the shelf" in `REPORT.md`.
8. **Secrets:** `grep -rn "sb_secret_\|service_role" game-shelf games-src` finds nothing. `game-shelf/config.js` has
   only the publishable key.
9. **Commit** on a branch with a clear message ("Add <Name> to the shelf") and open a pull request that lists every
   check removed or changed. The lead merges it when the tests pass; the repo README lists what only Andy merges.
   **One merge per batch:** every merge to main redeploys.
10. **Deploy check** after the merge: Cloudflare deploys `main` in a minute or two. Compare the live files with the
    tested ones, byte for byte. Poll
    `curl -s -o /dev/null -w "%{http_code}" https://game-shelf.mattick-family3.workers.dev/games/<id>/index.html`
    until it says 200, then open the live shelf in Playwright (desktop and phone): the box is there, the game starts,
    no page errors. (If the network is off in your environment, say so and ask Andy to open it.)
11. **Tell Andy** in a few lines: what's new, how to start it, what to try first, and what is "Left for next week".
    His corrections go to `pipeline/LESSONS.md`.

## Gate

The game opens from the live shelf on desktop and phone, starts a vs-bot game, and saves and continues.

## Environment

Where things are, how to run a browser, what you may stop and delete: `briefs/00-environment.md`. How the lead
briefs you and checks your report: `pipeline/AGENTS.md`.
