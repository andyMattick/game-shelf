# Brief: pause, save and come back, plus the graphics review

You are working on ONE game from Andy's Game Shelf (online multiplayer remakes of classic board games, plain JS, no
build step, no libraries). Work only in your game's source folder under /home/claude/<folder>. Do NOT touch
/home/claude/game-shelf (the lead adds your game to the shelf afterwards) or any other game's folder.

Rules for every change: edit files in place with the smallest change that does the job; don't regenerate or simplify a
game; keep every existing feature, mode and option. Keep the engine's rules unchanged unless a test proves a bug.

Testing: a static server runs at http://localhost:8800/ serving /home/claude (restart it if it's down with
`(cd /home/claude && python3 -m http.server 8800 >/dev/null 2>&1 &)`). Playwright: `NODE_PATH=$(npm root -g) node x.js`,
`chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] })`. Background tabs pause
requestAnimationFrame, so call `page.bringToFront()` before acting in a tab during two-tab tests. The network is off:
font and Supabase load errors in the console are expected. Without Supabase, online rooms run between tabs of one
browser context (localStorage), which is how to test online play. Use the game's own bot sim in tests/ if it has one
and make sure it still passes.

## Part A: pause, save and come back (every game in this brief)

Andy's words: "can we make it where online games OR games against bots can be paused, saved and come back to?"

The shared kit is /home/claude/arcade-kit/save.js (read its header). Copy it into your game folder and load it in
index.html right after net.js. The reference integration is Iron Veil: read /home/claude/iron-veil/ui.js and search for
`Saves`, `saveLocal`, `resumeLocal`, `pause(`, `onlinePause`, `S.paused`, `mPause`, `mEnd`. Do the same in your game:

1. Start screen: `Saves.mountContinue(<the card/panel that holds the name field and tabs>, { local: s => resumeLocal(s.payload), room: code => { switch to the Online tab; joinRoom(code); } })`.
   Remove or hide the old single "Rejoin room" button (the Continue card replaces it). Keep `?room=` links working.
   If `Saves.wantsResume()` and a save exists, resume straight away (the shelf links to `?resume=1`).
2. Local games (vs bots and pass-and-play): after every applied move (and after bots' moves), save
   `{ v: 1, game: <state>, ...whatever else the game needs to rebuild: player list for rematch, campaign progress, mode, options } `
   with an `info` of `{ label: 'Battle vs 2 bots' / 'One-device game' (game-appropriate words), detail: short progress like 'round 4 of 10' }`.
   Clear it when the game ends (game-over screen) or when ended on purpose. Starting a new local game when a save exists
   asks first ("You have a saved game on this device. A new one replaces it.").
   `resumeLocal(payload)` rebuilds the game exactly: same turn, same phase, bots carry on, pass-and-play shows its
   hand-over curtain if it has one, animations don't replay old moves wrongly. Campaigns (Spirit of '76) save the whole
   campaign, not just the current battle.
3. Online games: `Saves.rememberRoom(code, info)` whenever a game in a playing room updates (and it isn't over),
   `forgetRoom` when it ends or you leave for good. Rejoining a room you're seated in must put you straight back in.
4. A ⏸ Pause button in the in-game toolbar, next to the menu, sized and styled like the game's other toolbar buttons,
   and a Pause item in the menu.
   - Local: stop the bot timers, save and flush, show `Saves.pauseSheet` with Resume and Save and quit.
   - Online: `room.edit(d => { ...; d.paused = { by: myName, cid: ME, at: Date.now() } })`. Every screen in the room
     shows the pause sheet (title 'Paused by <name>' or 'You paused the game'); Resume clears `d.paused`; Leave for now
     stops the room and goes to the start screen, leaving it on the Continue list. While paused, no move is accepted:
     check `d.paused` inside EVERY room.edit that changes the game, and in commit/act paths and bot schedulers
     (the host runs bots; bots must not move while paused). When the pause is cleared, close the sheet and restart bots.
   - Timers of any kind (turn clocks, simultaneous-move countdowns, auto-advance) must stop while paused.
5. Menu: 'Save and quit' (online: 'Leave for now') keeps the game; 'End this game' (online: 'Leave for good', with a
   confirm) throws the save away / forgets the room.
6. Tests to run and report: (a) vs-bot game: play a few moves, pause, check no bot moves during the pause, Save and
   quit, reload, Continue, and check the state is identical (turn, round, units) and play goes on to a normal finish
   (use the bot to finish quickly if needed); (b) pass-and-play resume; (c) two tabs online: A pauses, B sees the
   sheet, B's move is refused, B leaves for now and rejoins from Continue, B resumes, A's sheet closes, play goes on;
   (d) the game's bot sim still passes; (e) no page errors.

## Part B: graphics review (only if your task says so)

Andy's words: "we really should have a graphics expert look at our games before you finalize them...no more crap" and
"make sure I can rotate the board, and make sure its more like a 3D game...those graphics are terrible".

You are the graphics expert. Look at the game first (desktop 1280x800 and iPhone 390x844 screenshots of the title,
start of play, mid-game, a fight or key moment, the game-over screen), write down what looks cheap, then fix it.
The bar is the three games already reviewed; study their renderers and screenshots before you start:
/home/claude/spirit-76/render3d.js, /home/claude/rebels-redcoats/render3d.js, /home/claude/last-stand/render3d.js
(hand-written WebGL 1: a small mat4 kit, a mesh Builder, Lambert + hemisphere light, fog, planar stencil shadows, a 2D
overlay canvas for labels and badges, an orbit camera: drag to rotate, pinch/wheel zoom, two-finger or right-drag pan,
rotate/tilt buttons). Shader gotcha: uniforms shared by both shaders need the same precision, so use
`#ifdef GL_FRAGMENT_PRECISION_HIGH precision highp float` in the fragment shader.

- The board must be real 3D you can rotate, tilt and zoom, with pieces that read clearly from every angle, and with
  sensible default camera views on desktop and phone. Keep a 2D fallback if WebGL isn't available.
- Every existing visual feature keeps working: move animations (nothing jumps), highlights for legal moves, selection,
  hidden-information rendering (never show a hidden piece's identity to the wrong player), fights/explosions/effects,
  labels, hover, drag if it exists, the hand-over curtain.
- Taps and clicks must land on the right space from every camera angle (ray-pick against the board).
- Keep the renderer's public API that ui.js uses, or update ui.js to match.
- **Bots are always watchable (Andy's rule, Nov 29, 2026):** every bot or other-player action is shown step by step,
  slow enough for a person to follow: what it picked (dice/cards/units selected, highlighted), where it is going (path or
  target shown for a moment), then the move animation, one action after another, never only the result. Roughly
  0.8-1.2 s per step, the camera brings the action into view, a tap or Skip button speeds it up, and an optional "Fast
  bots" menu setting (off by default). Online, every screen sees the same sequence. Check it in vs-bot games on desktop
  and phone as part of the review (Rust Runners' reveal sequence, tests/seq-test.js, is the reference).
- Check phone size carefully: nothing cut off, toolbar fits, text readable, tap targets at least 40px.
- Make a new cover (cover.jpg, 480x640, from a good in-game screenshot; `sharp` is available in node) and put
  before/after screenshots in tests/shots/.

## When you finish

Report back briefly: what you changed (files), what you tested and the results, anything you couldn't do or test, and
which after-screenshots best show the result (paths).
