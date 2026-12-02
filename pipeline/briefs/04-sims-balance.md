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
