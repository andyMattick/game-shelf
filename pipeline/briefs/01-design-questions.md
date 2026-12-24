# Brief 01: pitch and design questions

Stage 1 of the prototype pipeline (`pipeline/README.md`). Who: the lead, talking with Andy.

Andy is a teacher and game designer, not a programmer. He brings an idea ("a reverse Castle Panic crossed with giant
mechs", "Scotland Yard in the Old West"). Your job is to turn it into a pitch and ask him only the few decisions that
change the game. Everything else you decide, write down, and he can change later.

## Steps

1. **Read** `pipeline/LESSONS.md` (his standing rules) and the closest games already on the shelf (`games-src/`), so
   you don't ask what he has already decided for every game (online, save and continue, 3D board, watchable bots,
   hidden personalities, original names).
2. **Write the pitch:** one paragraph: who you are, what you do on a turn, how you win, how long a game takes, the one
   feeling it must have. Give it an **original name**: no film, show or board-game names, characters, logos or rule
   text. Mechanics are fine; describe them in our own words. Public-domain sources (Verne's Nautilus, real history)
   are fine.
3. **Ask 3 to 5 questions, never more,** each with 2 or 3 concrete options and your recommendation. Good questions
   decide:
   - who plays whom (co-op, one versus many, free-for-all, teams) and how many players;
   - how you win and how a game ends (and whether length is a player option);
   - could everybody choose at the same time? That is the default. Turns one by one need a reason, written down
     (`11-less-waiting.md`);
   - the core loop in one line, if there are two very different readings of his idea;
   - the feeling (Andy's words are gold: "a razor's edge", "big and personal", "more of a video game than a board game");
   - the target: a shelf game, or a Steam/Unity game prototyped on the web first.
   Bad questions: anything about code, hosting, file names, or what the kit already does.
4. **Write his answers down in his words** with the date, at the top of the game's `DESIGN.md` (stage 2 builds on it).

## Gate

Andy has answered; the pitch has an original name; the target is clear. Then hand stage 2 to a builder with
`02-design-doc.md`.

## What went well before

- End of Track and Last Fleet: short plans, Andy's decisions quoted with dates, then "Andy said go". Do the same.
- Outlaw Trail: Andy's ideas came in many messages; quoting each in DESIGN.md kept the rules honest.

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
