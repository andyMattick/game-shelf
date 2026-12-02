# Brief: bots are always watchable (pacing check and fix)

Andy's rule (Nov 29, 2026): "make sure the movement of bots is ALWAYS slow enough for the human to see...not just results".
It's now part of every graphics review (BRIEF-save-and-graphics.md, Part B, "Bots are always watchable"). Read that
bullet, then check and fix the games you are given. Work only in those games' folders under /home/claude; don't touch
/home/claude/game-shelf or other games. Edit files in place with the smallest changes that do the job; never rewrite or
simplify a game; don't change the rules.

The standard, for every bot action (and every other player's move as seen online and in pass-and-play hand-overs):
1. Show what it picked: the unit/piece/card/dice selected and highlighted (and for buying/mustering phases, a short
   readable summary of what it bought).
2. Show where it's going: the path or target marked for a moment.
3. Then the move animation; battles/fights play out visibly (dice, reveals), not jump to the result.
One action after another, never several at once or only the end state. Roughly 0.8-1.2 s per step (faster for the
player's own already-known moves), the camera brings the action into view (if the game has a camera), a tap or a Skip
button speeds it up, and an optional "Fast bots" toggle in the menu (off by default, remembered on the device).
Online, every screen must see the same sequence: drive it from the game state / fx queue, not local timers that differ.
Pausing (⏸️, save.js) must stop the sequence cleanly and resume it.

The reference is Rust Runners (/home/claude/rust-runners: ui.js reveal sequence, tests/seq-test.js). Many games already
replay animations from an fx queue; the usual gaps are: bots acting with no "selection" beat before the move, several
bot moves arriving together and playing at once, buy/muster phases with no visible summary, and the camera not following.

How to check: play vs-bot games in Playwright on desktop (1280x800) and phone (390x844); record the sequence of what's
shown (e.g. log fx events with timestamps and screenshots at each beat) and verify each bot action has the
select → target → move beats with sane gaps. Software WebGL here is slow (a few fps), so judge timing from the code and
the event log, not wall-clock smoothness. Playwright: `chromium.launch({ executablePath: '/usr/bin/google-chrome',
args: ['--no-sandbox'] })`, NODE_PATH=$(npm root -g); static server at http://localhost:8800/ serving /home/claude
(restart with `(cd /home/claude && setsid python3 -m http.server 8800 >/dev/null 2>&1 &)`); background tabs pause
requestAnimationFrame, so bringToFront in two-tab tests. Long commands: run with setsid nohup in the background and
poll (the shell times out at ~2 minutes).

After fixing: add a tests/pacing-test.js (or extend the existing tests) that proves the beats; rerun the game's sim,
save/pause tests, pick tests, and a two-tab online check of the same sequence; no page errors. Update How to play if
controls change. Report back per game, briefly: what was too fast before, what you changed, test results, one or two
screenshots of the new beats.
