# Brief: the Jesse James run-based outlaw game: design doc + playable web prototype

Andy is planning a Steam game in Unity: an FTL-style run where an outlaw gang goes job to job against a bot Marshal.
Before Unity, we prototype the loop on the web to find out if it's fun. Working title: **Outlaw Trail** (Andy may rename).
Folder: /home/claude/outlaw-trail. This is a prototype: one player vs bots, no online play needed.

## Andy's words
"steam game... you join a lobby with 3-4 outlaws versus a larger posse. you have robbery options (trains, banks, etc).
posse trying to get to a number and retire, posse trying to eliminate the outlaws. In planning stages, you figure out
where the cops are sending their resources by sending your team out to scout, in robbery stages, you are trying to take
as much as you can before cops come and you have to run. shootouts happen (that's how outlaws die)..."
Then he chose the FTL-style single-player run first, and: "let's prototype planning: the marshal sending his resources
out (choose 3 robbery types), outlaws scout out to determine the money and law enforcement presence; job: actually
robbing the bank without getting noticed before the alarms go off and you have to run; hideouts (running through a
desert landscape and trying to make it to a hideout without losing the money / people... then you go buy more resources
and do it again... with FTL randomness ensuing... i figure the people types will be scouts, brains, bulk, snipers,
smooth talker, fast hands, etc? bringing in certain people allows different experiences."

## Step 1: DESIGN.md (write this first, short and concrete; Andy will react to it)
- The goal of a run (e.g. reach $X and retire to Mexico / bury the loot) and how it ends (gang wiped out, or caught).
- The loop: **Plan → Job → Escape → Hideout/Town → repeat**, with heat rising over the run.
- **Plan:** each round three robbery opportunities appear (bank, train, stagecoach, payroll office, mine office,
  riverboat...). The **Marshal** (bot) secretly spreads his men (deputies, Pinkertons, cavalry, bounty hunters) across
  them based on heat, rumours and the gang's habits. The gang spends scouting actions (scouts are best at it) to reveal
  each target's loot and law presence, at a risk (a scout can be spotted, raising heat). Then the gang picks a job and
  who goes on it (2-4 crew).
- **Job (the heist):** a short tactical scene on a small map (bank floor, train cars, stagecoach on a road): stay
  unnoticed and grab as much as possible before the alarm; suspicion/alarm meter, timer, guards and townsfolk,
  safes, tellers, doors. When the alarm goes off, the law arrives in waves; take more or run. Shootouts happen here and
  on the run: that's how outlaws die (wounds, then death; permadeath).
- **Escape:** an FTL-style map of the desert between the job and the hideouts (nodes and trails: canyons, water holes,
  ranches, river crossings, rail lines), with the posse chasing (a pursuit front like FTL's rebel fleet), random events
  (sandstorm, lame horse, ambush, a kindly widow, a double-cross), choices that risk money or people. Reach a hideout.
- **Hideout and town:** fence the loot (lose a cut), heal, buy horses, guns, dynamite, disguises, bribes; recruit new
  outlaws; lay low to cool heat. Random events here too.
- **The crew:** roles with clear, different powers that change how jobs play: Scout (reveals targets, sees patrols),
  Brains (plans: extra intel, slower alarm, knows the layout), Bulk (carries more loot, breaks doors, takes hits),
  Sniper (covers exits, long shots, picks off pursuers), Smooth Talker (distracts tellers and guards, talks past
  checkpoints, bribes), Fast Hands (cracks safes and locks quickly, pickpockets keys), plus a couple more if they earn
  their place (Wrangler: horses, faster escapes; Doc: heals; Demolitions: dynamite, loud but fast). Each with a name,
  a portrait, a trait or flaw (FTL-style), and simple levels.
- **The Marshal's side:** what he has, how he learns (heat, witnesses, telegraph, the gang's patterns), and how he
  sends men; the "he's getting closer" feeling. This is also what a later 1-v-1 mode would hand to a human.
- **FTL randomness:** event cards with choices whose outcomes depend on who's in the gang (a Smooth Talker option,
  a Sniper option).
- A short "Later" section: the 1-v-1 mode (gang vs Marshal player) and the big lobby mode, and what the Unity version
  needs (third-person or top-down? we'll decide after the prototype).

## Step 2: the playable prototype (web, single page, same kit as the shelf games)
- One full run, about 20-40 minutes: start with a gang of 3-4, then at least 6-8 jobs, the plan screen, at least three
  job types with real small heist maps (bank, train, stagecoach), the escape map with the posse chase and events, the
  hideout/town shop, recruiting, permadeath, win/lose screens, a run summary.
- Heist scene: turn-based on a small grid is fine for the prototype (each turn the gang acts; noise and suspicion build;
  the alarm clock; guards move; the law arrives in waves after the alarm). Role powers must matter on the map.
- Shootouts: quick and readable (cover, hit chances, wounds), turn-based.
- Seeded randomness so a run can be replayed; balance with a bot that plays the gang (simulate many runs: report how
  often runs are won, average jobs survived, how each role affects results), and tune so a good player wins sometimes.
- Look: clean, characterful and warm (dusty Old West, good type, portraits drawn in code, readable at phone size), with
  animated moves and the "bots are always watchable" pacing for the law's and guards' moves (pick → target → move,
  Skip, Fast mode). A full 3D board and the formal graphics review come after Andy decides the loop is fun; keep the
  rendering code separate so a 3D view or Unity can replace it.
- Save and continue (save.js: copy /home/claude/arcade-kit/save.js) so a run survives closing the page.
- Folder layout like the shelf games: index.html, engine.js (pure, deterministic, testable), bots.js (Marshal AI,
  guard AI, a gang autoplayer for sims), content.js (roles, jobs, events, items as data), ui.js, render.js, tests/.
- Tests: node sims (many runs, 0 errors), a Playwright smoke test that plays a run through each phase on desktop
  (1280x800) and phone (390x844), no page errors. Playwright: chromium.launch({ executablePath: '/usr/bin/google-chrome',
  args: ['--no-sandbox'] }), NODE_PATH=$(npm root -g); static server http://localhost:8800/ serves /home/claude
  (restart with `(cd /home/claude && setsid python3 -m http.server 8800 >/dev/null 2>&1 &)`). The machine is shared with
  other agents: run long commands in the background with setsid nohup and poll (the shell times out at ~2 minutes);
  never kill other agents' processes.
- Do not touch /home/claude/game-shelf or other games.

## When you finish
Report briefly: the design choices Andy should react to, what's playable, sim results (win rate, role effects), what's
rough, and the best screenshots (tests/shots/).
