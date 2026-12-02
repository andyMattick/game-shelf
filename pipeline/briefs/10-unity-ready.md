# Brief 10: Unity-ready export

Stage 10 of the prototype pipeline (`pipeline/README.md`). Who: the builder. Read `pipeline/UNITY.md` first: it says
why, and what the Unity side does with what you make here.

Goal: the game drops into a Unity project with minimal rework. Unity runs (or ports) the **same rules**, and the golden
replays prove it plays move for move the same as the web prototype.

## Steps

1. **Start from the check.** `node /home/claude/shelf-repo/pipeline/checks/run-all.mjs <game folder>` and read the
   unity section. Fix every ✗ in the engine (smallest change; never change what the rules do). The usual ones:
   a bot that changes the state (give it a copy or its own generator), `Math.random`/`Date.now` in the rules,
   `toLocaleString` in text the state keeps, `undefined` in arrays, `Map`/`Set` in the state, actions that bypass
   `apply`. After each fix rerun the game's sim, no-peek and save tests: they must still pass.
2. **Ship `api.js`** in the game folder. Start from the pipeline's shim, `pipeline/adapters/<folder>.api.js`, and
   make it the game's own:
   - the `/* @load … */` line lists the pure files in load order (no UI, render, sound, net, save files);
   - `newGame(seed, options)`: options optional, with the defaults a first game uses;
   - `actor`, `botAction`, `apply`, `isOver`, `result` as in UNITY.md; `view(state, seat)` if the game has hidden
     information (Unity draws a seat's screen from it); `content()` returning the data tables (step 4);
   - if the UI has inputs that skip the engine's `apply` (Outlaw Trail's heist orders), `apply` must take them as
     actions too, so a list of actions replays a whole game.
   Load it in nothing in the browser: it is for the checks and for Unity.
3. **Pass the unity check with PASS** (not WARN): the API comes from the game's own `api.js`, newGame is the same
   twice for a seed, no portability warnings, no `undefined` fields.
4. **Content as data.** `content()` returns the game's tables as plain JSON: units and their numbers, cards, terrain,
   the map (spaces, links, coordinates), scenarios, bot personalities (names and styles only). Move numbers out of code
   into these tables where they're scattered, without changing any value (the sim's balance numbers must not move).
5. **Export the goldens** into the game: `node pipeline/checks/export-golden.mjs <game folder> 10 --out <game folder>/unity/golden`.
   It also writes draft `state.schema.json` and `action.schema.json`, `content.json` and a manifest with the effect
   kinds the renderer must show. Then **edit the schemas by hand**: a one-line description per field, tighten types,
   mark what is hidden from whom. Put them in `<game folder>/unity/`.
6. **Write `unity/ASSETS.md`,** the list an artist or Unity developer prices from:
   - **models:** the board or map (and its size), every piece or unit type, buildings, terrain features, props;
   - **animations and effects:** one row per effect kind in the manifest (move, battle, explosion, reveal…), what it
     shows and how long it lasts now;
   - **sounds:** every sound in `sound.js` and when it plays;
   - **UI screens:** start screen, lobby, in-game HUD, each panel and tab, cards, the pause sheet, How to play, the tour
     steps, game over;
   - **text:** where the words live (How to play, tour, advice, cards) so they can be localised.
7. **Keep the shelf copy lean:** the shelf's `add-game.sh` copies the game without `tests/`; ask the lead to exclude
   `unity/` too (a one-line change to `game-shelf/tools/add-game.sh`).

## Gate

`run-all.mjs` unity check PASS with the game's own `api.js`; `unity/` has the goldens (10 games, at least one per player
count and main option), reviewed schemas, `content.json`, `ASSETS.md`. The sim, no-peek, save and smoke tests still pass.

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
