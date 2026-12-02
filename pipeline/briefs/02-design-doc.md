# Brief 02: the design doc

Stage 2 of the prototype pipeline (`pipeline/README.md`). Who: the builder.

Write `DESIGN.md` in the game's folder: short, concrete, with **exact numbers**. Andy reacts to it before anything is
built. References: `games-src/end-of-track/DESIGN.md` and `games-src/last-fleet/DESIGN.md` (a plan, then a *Build spec*
section with every number), `games-src/outlaw-trail/DESIGN.md`.

## What it must have

1. **Andy's words** from stage 1, quoted with dates.
2. **The board:** size, spaces, terrain, and what each kind of terrain changes (terrain must matter, LESSONS.md).
3. **Pieces and resources** with every number: costs, moves, strength, limits.
4. **A turn,** step by step, and every action a player can take, with what it costs and does.
5. **Fights or luck:** dice, cards, the exact odds.
6. **Winning, losing, game length** (and length options if Andy wants them).
7. **Real choices:** for each turn, the 2 or 3 good options a player weighs. If there is one obvious move, redesign
   (End of Track v1 felt "very linear").
8. **Hidden information:** a list of everything someone can't see (hands, positions, personalities, the deck order,
   dice to come). Bots will see only what a person in that seat sees.
9. **Bots:** 4 to 10 personalities with their style, hidden and random (Andy doesn't want to know them).
10. **Balance targets** for stage 4: side and seat win rates (40 to 60%), game length, what must not dominate.
11. **How it explains itself** (stage 6): the 5 to 10 things a first-timer must learn, in order. These become the tour.
12. **Unity notes:** which parts are data tables (units, cards, terrain, map) so they export as JSON (UNITY.md).
13. **Names:** our own. A short "Names" section saying where each comes from (End of Track: "Names (no trademarks)").

## Gate

Every rule has its number; the hidden-information list exists; balance targets are written; Andy says go.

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
