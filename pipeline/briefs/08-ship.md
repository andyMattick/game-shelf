# Brief 08: ship to the shelf

Stage 8 of the prototype pipeline (`pipeline/README.md`). Who: the lead. Andy pushes (or tells the lead to).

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
9. **Commit** in one commit with a clear message ("Add <Name> to the shelf"), on a branch if the lead was told to; Andy
   reviews and pushes. **One push per batch:** every push to main redeploys (Netlify's free credits ran out from
   frequent deploys).
10. **Deploy check** after the push: Cloudflare deploys `main` in a minute or two. Poll
    `curl -s -o /dev/null -w "%{http_code}" https://game-shelf.mattick-family3.workers.dev/games/<id>/index.html`
    until it says 200, then open the live shelf in Playwright (desktop and phone): the box is there, the game starts,
    no page errors. (If the network is off in your environment, say so and ask Andy to open it.)
11. **Tell Andy** in a few lines: what's new, how to start it, what to try first, and what is "Left for next week".
    His corrections go to `pipeline/LESSONS.md`.

## Gate

The game opens from the live shelf on desktop and phone, starts a vs-bot game, and saves and continues.

## Environment (the notes we keep repeating)

- **Folders.** A game's working source is `/home/claude/<folder>`; the repo `/home/claude/shelf-repo` (GitHub
  andyMattick/game-shelf) holds a copy in `games-src/<folder>`, the shelf site in `game-shelf/`, the kit in `arcade-kit/`
  and this pipeline in `pipeline/`. Work only in the folders your brief names. Don't touch other games.
- **Static server:** http://localhost:8800/ serves `/home/claude`. Check it with
  `curl -s -o /dev/null -w "%{http_code}" http://localhost:8800/`; if it's down, start it with
  `cd /home/claude && setsid python3 -m http.server 8800 >/dev/null 2>&1 &` (plain `setsid` survives; a `( … & )`
  subshell may not).
- **Playwright:** run scripts with `NODE_PATH=$(npm root -g) node x.js` and launch with
  `chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })`.
  Software WebGL is slow (a few frames a second): judge animation timing from the code and event logs, not from
  smoothness. Background tabs pause `requestAnimationFrame`, so `page.bringToFront()` before acting in a tab of a
  two-tab test.
- **Shell commands time out at about 2 minutes.** Run anything longer in the background and poll:
  `setsid nohup node tests/sim.js 1000 > /tmp/<game>-sim.txt 2>&1 &`, then `tail /tmp/<game>-sim.txt` until it's done.
- **Close every browser you launch** (`try { … } finally { await browser.close(); }`), also when a test fails.
- **Only kill your own processes**, by the PID you started (`echo $!` after launching). Never `pkill chrome`,
  `pkill node` or `killall`: other agents may be running tests at the same time.
- **The network is usually off:** font and Supabase errors in the console are expected; online rooms then run between
  tabs of one browser context (localStorage), which is how to test online play.
- **Deploy** is Cloudflare, from the repo's `main` branch: every push to main redeploys
  https://game-shelf.mattick-family3.workers.dev/. Agents don't commit or push unless the brief says so; the lead or
  Andy does. Batch changes into few pushes (Netlify's free deploy credits ran out from frequent deploys, Dec 1, 2026).
- **Secrets:** `config.js` holds the Supabase URL and the **publishable** key only, which is public by design. Never
  put the `sb_secret` key (or a service_role key) in `config.js` or any file. The kit gate fails if one appears.
- **Edit in place** with the smallest change that does the job; never regenerate, simplify or rewrite a game.
- **The gates:** `node /home/claude/shelf-repo/pipeline/checks/run-all.mjs <game folder>`. Lessons from every game so
  far: `/home/claude/shelf-repo/pipeline/LESSONS.md`. Read it before you start.
