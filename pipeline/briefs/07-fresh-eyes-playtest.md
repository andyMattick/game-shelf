# Brief 07: fresh-eyes playtest

Stage 7 of the prototype pipeline (`pipeline/README.md`). Who: a **fresh reviewer**: a new agent that has never seen
this game's code, docs or build conversation. If you helped build it, stop and tell the lead.

You are a first-time player. Andy's test is simple: he opens the game and plays. Where he gets lost, the game is
broken, even when the rules are right (Last Fleet's ore, End of Track's money). Find those places before he does.

## Rules of the playtest

- **Use only what the screen gives you:** the start screen, the tour, How to play, the 💡 line, cards, buttons. Do not
  read the game's code, README or DESIGN.md before or during the game. (You may read `pipeline/LESSONS.md`.)
- **Play through the real UI** with Playwright: screenshot, look at it (open the image), decide like a new player,
  then click or tap where a person would. No debug hooks (`window.__xx`) to make moves or read hidden state. You may
  use hooks only after the game, to explain a finding.
- **Play one whole game** against bots, start to finish, on desktop 1280x800. Pick the shortest length the start screen
  offers. Leave "Fast bots" off for the first 3 rounds (to judge whether you can follow the bots), then turn it on if
  the game is long. Then spend 5 minutes on the phone size (390x844) on the first turns.
- **Think aloud in a log:** for every turn, one line: what you wanted to do, what you did, what happened, and whether
  the screen told you why.

## What to record

For every place you got lost, one entry:
```
### L3: I couldn't tell how to get more money (severity: confused)
- When: round 4, my turn, after payday took $18k
- What I expected: ...
- What the screen said: ... (or nothing)
- Screenshot: tests/shots/fresh-<n>.jpg
- Suggested fix: a 💡 line / a card / a checklist / a tour step / a toast (be specific, one line)
```
Severity: **blocked** (couldn't go on without guessing), **confused** (went on, but didn't understand why),
**slowed** (worked it out, it took too long). Also list:
- **The first 60 seconds:** did the first screen say what to do? Did the tour start? How many buttons did you face?
- **Bots:** could you follow every bot move (what it picked, where it went, what happened)?
- **Choices:** on how many turns did you have a real decision, versus one obvious move?
- **Fun:** the best moment and the dullest stretch, one line each.
- **What a check could have caught:** any finding a script could detect (a missing card, a button with no reason, an
  overlay over the board). The lead adds those to `pipeline/checks/run-all.mjs` with a self-test.

Write it all to `tests/shots/fresh-eyes-<date>.md` in the game folder with the screenshots, and report the top 5 back.

## One pass, one fix

You play once. The builder fixes in one round (blocked first, then confused). The scripts rerun; you don't. What is
left goes in the README's "Left for next week".

## Gate

A whole game played; the report written; every "blocked" fixed; the lessons added to `pipeline/LESSONS.md`.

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
