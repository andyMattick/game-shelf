# Adding Midnight Manor to Pet World's 🎲 Game Room

Midnight Manor is built to drop in the same way **🦋 Fly, Fly Butterfly** did (docs/GAME-ROOM.md in the Pet World repo).
Nothing in Pet World has been changed yet. Pet World's "Less, not more" rule (AGENTS.md, Nov 24) says a new student-facing
game needs the owner's yes and a place it folds into. **Here it folds into the Game Room**, as one more game on its list.

## Steps (for a Pet World build session)

1. Copy these files into `public/arcade/midnight-manor/`: `index.html`, `engine.js`, `help.js`, `art.js`, `render.js`, `render3d.js`,
   `net.js`, `save.js`, `sound.js`, `ui.js`, `lobby.js`, and a `config.js` with empty Supabase settings.
   (`save.js` gives pause, save and come back; inside Pet World the room itself is the save, and a paused room
   waits in the Game Room's `kv` like any other move.)
2. In `src/shared/gameRoom.js`, add an entry next to `BUTTERFLY`:
   ```js
   const MANOR = {id:'manor', name:'Midnight Manor', emoji:'🏚️', frame:'/arcade/midnight-manor/index.html',
     init:() => ({kv:{}}), move:() => null};
   ```
   and add it to `GR_GAMES`. The page finds `window.parent.__petWorldStorage` by itself and stores its room under the
   key `mm-room-HOME` inside the Game Room's `kv`, so she and her grown-up meet in the same room with no code.
3. **Size check:** a full game document stays under 9 KB (measured over 300 four-player bot games), well under the `game_rooms.state` limit of 60,000 bytes.
4. **Results:** when a game ends, the page posts
   `{type:'midnight-manor:result', v:1, winner, youWon, vs:'bot'|'pass'|'live', rounds}` to the parent. Record it the
   way `chessResult` records Chess Chaos (check the sender, then save once into `S.gameRoom.results`).
5. The Game Room's time rules (15 minutes per finished subject in school time) apply as for every game.
6. Run `npm run verify`, `typecheck` and `build`, then open a PR. It touches no protected or sensitive paths.

## Robo-Pup

Midnight Manor has its own bots (in `engine.js`, `botAction`), so it doesn't need Robo-Pup. In Pet World they could be
named "Robo-Pup" by passing the name in the lobby's bot seat.
