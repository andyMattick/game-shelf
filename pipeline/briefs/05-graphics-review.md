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

## Environment

Where things are, how to run a browser, what you may stop and delete: `briefs/00-environment.md`. How the lead
briefs you and checks your report: `pipeline/AGENTS.md`.
