# Brief 03: build the prototype

Stage 3 of the prototype pipeline (`pipeline/README.md`). Who: the builder.

Build the game from its `DESIGN.md` as a Game Shelf game: plain JS, no build step, no libraries. Read first:
`game-shelf/GAME-CONTRACT.md` (rules 1 to 10), `game-shelf/DESIGN.md`, `pipeline/LESSONS.md`, then the kit briefs
`briefs/BRIEF-save-and-graphics.md` (Part A now; Part B is stage 5 but build toward it) and `briefs/BRIEF-bot-pacing.md`.

## The engine standard (so the game is Unity plug-in easy from day one: UNITY.md)

- `engine.js` is **pure**: no `window`, `document`, `localStorage`, timers, `fetch`, `require` at load (support both
  `module.exports` and a global, like every shelf engine). Data files (map, units, cards) are separate pure scripts.
- **State is plain JSON:** objects, arrays, strings, finite numbers, booleans, null. No `Map`, `Set`, `Date`, class
  instances, `undefined` in arrays, `NaN` or `Infinity`.
- **Actions are plain JSON** with a type field `t` (`{ t: 'move', from: 12, to: 13 }`).
- **Deterministic:** all randomness comes from a seeded generator kept in the state (`st.rng`). `newGame({ seed })`
  makes the same game for the same seed. No `Math.random` or `Date.now` in the rules, and no `toLocaleString` in text
  the state keeps.
- **Bots only read the state.** A bot that draws random numbers uses its own generator (for example seeded from a hash
  of `st.v` and its seat), never the game's (Rust Runners' bot advances the game's generator, so its replays break).
- **Bots never peek:** they decide from what that seat can see (`view(st, pid)`), and a no-peek test shuffles the
  hidden parts and checks the bot's move doesn't change (`games-src/end-of-track/tests/nopeek.js`).
- **`api.js`** in the game folder from the start (format in UNITY.md and `pipeline/adapters/*.api.js`):
  `newGame(seed)`, `actor(st)`, `botAction(st, pid)`, `apply(st, pid, action)`, `isOver(st)`, `result(st)`.

## The kit (every game)

Online rooms (`net.js`, `lobby.js`), pause, save and continue (`save.js`, `GameSave.whoMoves`), the ⏸ button and
menu items, watchable bots (pick, target, move; Skip; Fast bots), a 3D board you can rotate with a camera rail that
never covers it and a 🎯 reset, How to play, the result post, the back link. Copy `save.js`, `net.js` and `lobby.js`
from `arcade-kit/` and `game-shelf/` (latest copies).

## Tests to write (the tests gate checks they exist)

`tests/sim.js` (all-bot games: every action passes `check`, invariants after every action, every game ends; prints the
balance numbers), `tests/nopeek.js` (or a peek check in the sim) for any hidden information, `tests/smoke.js` (browser:
start, play, finish, no page errors), a save test, a two-tab online test, `tests/pacing-test.js`.

## Gate

`node /home/claude/shelf-repo/pipeline/checks/run-all.mjs <game folder>`: no FAIL in unity, kit and tests. 1,000
all-bot games with no rule errors. The no-peek test passes. A two-tab online game finishes. No page errors.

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
- **The first-attempt bar:** before you report anything, follow `pipeline/briefs/12-first-attempt-bar.md` (phone playtest as a stranger, look at every screenshot, the screen checklist, art direction for showpiece screens).
- **The gates:** `node /home/claude/shelf-repo/pipeline/checks/run-all.mjs <game folder>`. Lessons from every game so
  far: `/home/claude/shelf-repo/pipeline/LESSONS.md`. Read it before you start.
