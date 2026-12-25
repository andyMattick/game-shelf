# Brief 00: the machine

Every other brief points here. It says where things are and what an agent may do on the machine. It was one block
copied into ten briefs until Dec 25, 2026; the copies had gone stale.

## Where things are

- **The repo** is GitHub `andyMattick/game-shelf`. The lead tells you the folder of your checkout (a git worktree) and
  its branch. Work only in the folders your brief names.
- **A game's source** is `games-src/<folder>`. The copy the site serves is `game-shelf/games/<id>`, made from the
  source by `game-shelf/tools/add-game.sh`. Edit the source; the lead makes the copy. A few folders have another name
  than their id on the shelf: the lead says so in the brief.
- **This pipeline** is `pipeline/`. The gates: `node pipeline/checks/run-all.mjs games-src/<folder>`. Lessons from
  every game so far: `pipeline/LESSONS.md`. Read it before you start.

## Running things

- **Browser tests:** `NODE_PATH=$(npm root -g) node tests/<name>.js`. Playwright and its Chromium are installed:
  `chromium.launch()` needs no options. Do not install Playwright or a browser.
- **A test serves the game itself** on a free port (most games have `tests/serve.js`). Do not count on a server
  somebody else started, and do not use a fixed port another agent may be using.
- **The machine is shared and small** (4 processors). Run one browser test at a time unless the lead says otherwise.
  Software 3D is slow: judge the timing of an animation from the code and its events, not from how smooth it looks.
  Background tabs pause `requestAnimationFrame`, so `page.bringToFront()` before acting in a tab of a two-tab test.
- **A command should end in about a minute.** Run anything longer in the background, with its output in a file, and
  read the file when it has ended.
- **Wait for the thing itself,** not for time: a selector, a state, an event. A longer sleep or a retry hides the
  fault. A test that passes only sometimes is not fixed: find out what it clicks or reads too early.
- **Close every browser you open** (`try { … } finally { await browser.close(); }`), also when a test fails.
- **The live online service is never used in a test.** Online rooms run between tabs of one browser.
- **Pictures:** a test writes pictures only when asked (`SHOTS=<dir>`), never over files the repo tracks.

## What is yours

- **Stop only what you started,** by the process id you got when you started it. Never by name (`pkill`, `killall`):
  another agent may be running the same test.
- **Delete only what you made in this task,** by its full path. Never by a pattern in a folder you share with others.
  On Dec 24, 2026 a helper cleaning up "its" scratch files removed another agent's work and a checkout.
- **Never `git stash`.** The stash is shared by every checkout. Agents don't commit or push unless the brief says so.
- **Secrets:** `config.js` holds the public address and the publishable key of the online service only. No secret key
  goes into any file. The kit gate fails if one appears.

## How to change a game

- **Edit in place** with the smallest change that does the job. Do not regenerate or rewrite a game.
- **Red first** (`13-red-first.md`): a check that fails on the code as it is, then the fix.
- **The first-attempt bar** (`12-first-attempt-bar.md`) before you report anything.
- **Deploy** is from the repo's `main` branch: every merge redeploys the site within a minute or two. The lead merges.
