# Brief 06: the game explains itself (tour, advice line, intents, checklists, resource flows)

Stage 6 of the prototype pipeline (`pipeline/README.md`). Who: a builder (a new agent is fine). Standard for every
game from Dec 1, 2026.

## Why

Andy got lost in two games whose rules were working perfectly:
- **Last Fleet:** "when I go back for ore, there is nothing to pick up and I can't seem to build bases"; "where am I
  supposed to get new ships?" The engine lifted the ore every time; the game never showed it.
- **End of Track:** "They are telling me which tile to survey, I do, and they all look the same ... I am also not sure
  how to make more money. I think we need a walkthrough on this too."
So: a game that is right but silent is broken. The fixes that worked are the reference, read them first:
`games-src/last-fleet/help.js`, `tests/explain.js`, `tests/ux.js` and the README section "The game explains itself";
`games-src/end-of-track/help.js`, `tests/v2shots.js` and DESIGN.md "v2". For each game, `pipeline/AUDIT.md` lists what
its walkthrough should cover; start there.

## Build these, in this order

1. **`help.js`: pure functions over one seat's view,** shared by the UI and the tests, that never change the state and
   read only what that seat may see (`view(st, pid)`; the same no-peek rule as the bots):
   - `advice(v, pid)` → `[{ pri, k, text, tab?, hex?/target? }]`, most useful first;
   - a status line for each thing the player owns ("⛏ +4/round · stockpile 6", "⚠ miners in danger: bugs and no troopers");
   - a checklist for every action that can be blocked: `[{ ok, key, text }]` with ✓/✗ and the numbers
     ("✗ 1 of 2 miners", "✓ a base site");
   - `TOUR`: the guided steps `{ id, title, target: '<css selector>', text, tab?, fly?, wait? }`.
2. **The guided first-game tour,** coach cards on the real board, not a slideshow. 6 to 10 steps in the order of
   DESIGN.md's "how it explains itself" list. It starts by itself in the player's first game (remember `<prefix>:tour`
   in localStorage), highlights each step's target, has Back, Next, Skip tour and Done, and one step that says
   "Try it now" waits for the real action (`wait: 'act'`). Replay it from ☰ and from How to play. On a phone the card
   never covers its own target.
3. **The 💡 advice line:** one line under the board saying the most useful next move and why, with numbers
   ("Payday is $12k short: sell 2 town lots, +$14k"). Tap it to open the right tab or fly the camera there. A toggle
   turns it off. It never tells a player something their seat can't see.
4. **Cards and intents:** hover (mouse) or tap (touch) any piece, space or building for its card: what it is, its
   numbers, what it can do. Enemy or bot pieces that act on their own show their **intent**: what they will do next
   turn (Breach Line's arrows and "Next Hive turn:" line), computed from the engine's own bot on what the player can see.
   A long press looks without acting; tapping empty space closes the card.
5. **Checklists on blocked actions:** a greyed-out button explains itself (the checklist from step 1) instead of doing
   nothing. The checklist must agree with the engine's `check()` (test it over real games).
6. **Visible resource flows:** every gain and loss is a beat where it happens: something moves on the board (ore crates
   rise, coins fly), a toast says it with numbers ("+5 ore lifted from Ashfall I (cargo 7)"), the counter ticks up,
   and the log keeps it. After the others' turns, a "while you were away" summary.
7. **Real choices on screen:** where the player has options, show them side by side with their trade-offs (End of
   Track's routes A, B, C and the compare sheet), never one lit "suggested path".

Words: short sentences, plain words, a one-line explanation for any game term, never negative about the player (the
shelf's audience includes children). Update How to play to match.

## Tests (the explain check looks for them)

- `tests/explain.js` (Node, no browser): the advice line in several staged states; it reads only the seat's view (shuffle
  hidden things, the advice must not change); every checklist agrees with `check()` over 50+ real bot games; the
  resource-flow events fire with the right numbers; the tour has its steps and each has text and a target.
- `tests/ux.js` (browser, desktop and phone): the tour starts by itself in a first game and highlights each target;
  Skip ends it for good; it replays from the menu; the advice line shows and toggles; a blocked action shows its
  checklist; a resource beat shows its toast and the counter changes; tap targets at least 44 px; no page errors;
  screenshots in `tests/shots/ux-*.jpg`.

## Gate

`run-all.mjs` explain check PASS; `tests/explain.js` and `tests/ux.js` pass on desktop and phone; the sims, no-peek,
save and pacing tests still pass. Then stage 7 (a fresh agent plays it).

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
