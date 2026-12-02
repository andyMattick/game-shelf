# Adding Strata Strike to Pet World's 🎲 Game Room

Like Midnight Manor, this drops in the way 🦋 Fly, Fly Butterfly did (docs/GAME-ROOM.md in the Pet World repo). Nothing
in Pet World has been changed. Pet World's "Less, not more" rule means it needs the owner's yes. It would fold into the
Game Room as one more game on the list.

1. Copy `index.html`, `engine.js`, `help.js`, `render.js`, `render3d.js`, `net.js`, `save.js`, `sound.js`, `ui.js`, `lobby.js` and
   a `config.js` with empty Supabase settings into `public/arcade/strata-strike/`.
2. In `src/shared/gameRoom.js`, add next to `BUTTERFLY`:
   ```js
   const STRATA = {id:'strata', name:'Strata Strike', emoji:'🚁', frame:'/arcade/strata-strike/index.html',
     init:() => ({kv:{}}), move:() => null};
   ```
   and add it to `GR_GAMES`. The page finds `window.parent.__petWorldStorage` itself and uses the room code `HOME`,
   so she and her grown-up meet with no code to type.
3. **Size:** a game document is a few KB (7 units per fleet, a 7×11 or 9×11 map, the last 8 events), well under the
   60,000-byte `game_rooms.state` limit.
4. **Results:** at the end, the page posts the arcade result
   (`{type:'arcade:result', v:1, game:'strata-strike', …}`). Record it the way `chessResult` records Chess Chaos:
   check the sender, then save it once into `S.gameRoom.results`.
5. The Game Room's time rules apply as for every game. Run `npm run verify`, `typecheck` and `build` before the PR.
