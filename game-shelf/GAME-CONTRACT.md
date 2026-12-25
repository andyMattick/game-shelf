# What a game needs to join the shelf

1. **A folder** with `index.html` that loads `config.js` first. It must also work on its own, with no shelf around it.
2. **Settings:** read `window.GAME_CONFIG` (`supabaseUrl`, `supabaseAnonKey`, `prefix`). On the shelf, `config.js` is
   replaced by one that sets `window.GAME_PREFIX` and loads `../../config.js`.
3. **Online rooms:** use the shared kit (`net.js`). Room keys look like `<prefix>-room-<CODE>`, and the prefix is 1–12
   lowercase letters or digits. For the open games list, load `lobby.js` after `ui.js`: it needs `#onlineStart`
   (hidden once you're in a room), `#joinCode` and `#joinRoom`, and it handles `?room=CODE&join=1` links.
4. **Player:** start from `localStorage['arcade:profile']` (`{name, pet}`), and write it back when the player changes it.
   Use `localStorage['arcade:cid']` as the device id. Load `config.js` before any code that reads storage, and keep
   progress in `localStorage` (not IndexedDB or cookies), so profiles on one device stay apart (`profiles.js`).
5. **Result:** when a match ends, post once per device to the parent window (and fire a `window` `CustomEvent`
   named `arcade:result` with the same detail):
   ```js
   { type: 'arcade:result', v: 1, game: '<id>', matchId: '<room code or "local">-<seed>',
     mode: 'bots' | 'pass' | 'online', rounds,
     players: [{ name, cid, bot, local, place, won, score }] }
   ```
   `local` means a person who played on this device. On a team or side win, everyone on the winning side gets
   `won: true`.
6. **Back link:** when `location.pathname` contains `/games/`, show a plain link to `../../index.html`.
7. **House rules for every game:** animated moves (nothing jumps to a new space, including moves that arrive from other
   screens), the design guide (a design plan in the game's README or DESIGN.md), at least 1,000 all-bot test games with
   no rule errors, and a two-tab online test.
8. **Pause, save and come back** (`save.js`, loaded after `net.js` and before `ui.js`; see the top of that file):
   - Games against bots and pass-and-play games save after every move (`GameSave.saveLocal`), clear the save when the
     game ends or is ended on purpose (`clearLocal`), and continue with `?resume=1` or the start screen's Continue card
     (`mountContinue`). Starting a new local game asks before it replaces a saved one.
   - Online games remember every room you're playing in (`rememberRoom`, `forgetRoom` when it ends or you leave for
     good) so they show under Continue, here and on the shelf's front page.
   - A ⏸ Pause button in the game. Local: bots stop, the game is saved, and the sheet offers Resume or Save and quit.
     Online: `doc.paused = { by, cid, at }` goes into the room; every screen shows the pause sheet, no move or bot move
     is accepted (check `d.paused` inside every `room.edit` that changes the game), and anyone can resume. Leave for
     now keeps the room on the Continue list.
   - The menu has Save and quit (online: Leave for now) and End this game (online: Leave for good).
   - Real-time games (no moves to hang a save on) call `GameSave.autosave(getPayload, getInfo, ms = 10000)` once:
     it saves every 10 s while the page is on screen and again the moment it is hidden, so Continue is never more than
     about 10 s behind. `getPayload` returns `null` when there is nothing to save (title screen, game over). They still
     call `saveLocal` right after big moments (a quest done, a battle won).
   - What `save.js` does for every game: keeps the last 3 saves as backups (`arcade:savebak:<prefix>:0..2`, one rotated
     in at most every 30 s; `loadLocal` falls back through them when the save is damaged and says so on screen, and
     `clearLocal` clears them); flushes on `visibilitychange` (hidden) and `pagehide`; shows a small "✓ Saved" pill
     top-centre after a write (about 1.2 s, at most once every 30 s, never takes taps, moves down past buttons; off with
     `GameSave.tick = false` in a game that shows its own, or for every game from the shelf's You sheet, which sets
     `arcade:savetick:off`); and warns once per session when the browser won't store anything ("Saving is off in this
     browser: use a normal (not private) tab"; `GameSave.warn = false` in a game with its own warning).
   - `tools/test-autosave-all.mjs` checks every game: play a little, kill the page with no unload events, reopen,
     Continue, and the same again with the newest save damaged.
9. **Graphics review:** before a game is called finished, a separate graphics reviewer looks at it on a desktop and an
   iPhone-sized screen and fixes what looks cheap. Boards are real 3D (WebGL) that you can rotate, tilt and zoom.
   The review also checks that bots (and other players' moves) are always shown step by step, slow enough to follow:
   the pick, the path or target, then the move, never just the result; with a tap/Skip and an optional Fast bots setting.
10. **Your turn alerts:** in `ui.js`, set `GameSave.whoMoves = doc => [...]`: the player ids (`cid`) of the people
   the online game is waiting on (humans only; `[]` when nobody is). `save.js` stores it in the room as `doc.waitOn`
   on every write; the shelf's Continue board and the server's turn-alert function read it.
