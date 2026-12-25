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

## Environment

Where things are, how to run a browser, what you may stop and delete: `briefs/00-environment.md`. How the lead
briefs you and checks your report: `pipeline/AGENTS.md`.
