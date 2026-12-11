# Brief 05: independent graphics review ("no more crap")

Stage 5 of the prototype pipeline (`pipeline/README.md`). Who: a **fresh reviewer**, never the builder.

The full brief is `BRIEF-save-and-graphics.md`, **Part B**, plus `BRIEF-bot-pacing.md` (both copied here unchanged from
`arcade-kit/`). Follow them. This page adds what we have learned since they were written (`pipeline/LESSONS.md`):

- **The board gets the screen.** Measure the share of the window the board takes on desktop 1280x800, laptop
  1366x768, tablet both ways and phone both ways, before and after (`games-src/breach-line/tests/sizes.js`; Breach
  Line went from 21% to 55% on desktop after Andy said "the board is way too small"). Panels go to the side on wide
  screens and to a compact dock on tall ones.
- **The camera rail never covers the board,** and 🎯 eases back to the home view (Iron Veil, Legions of Rome arena).
- **Pieces read from every angle;** labels never sit over a piece (nudge them clear, leader lines).
- **Hover a piece to see what it will do next** (intents) where enemies or bots act on their own (Breach Line).
- **Bots are always watchable:** pick, target, move, about 0.8 to 1.2 s a beat, Skip, Fast bots. The pacing check
  in `run-all.mjs` must be PASS.
- **Original art only;** no film or board-game look-alikes in names, logos or box art.
- **Showpiece screens** (title, cover, world or kingdom maps, bosses, victory screens) get the art-direction pass in
  `briefs/12-first-attempt-bar.md`; flat boxes and plain fills fail the review (Lanternmoor kingdom map, Dec 11, 2026).
- A **new cover** (cover.jpg, 480x640) from a real in-game screenshot.
- Old wording in the kit brief: restart the server with plain `setsid` (below), not a `( … & )` subshell; launch
  Chrome with the full argument list below.

## Gate

Before/after screenshots on desktop and phone in `tests/shots/`; board share measured; pacing test passes; no page
errors; the game's sims and save tests still pass; `run-all.mjs` pacing check PASS.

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
