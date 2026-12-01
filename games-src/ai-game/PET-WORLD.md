# Adding Signal and Noise to Pet World's Game Room

Nothing in Pet World has been changed. This drops in the same way Fly, Fly Butterfly and Midnight Manor do.

1. Copy the folder's `index.html`, `engine.js`, `art.js`, `render.js`, `net.js`, `sound.js`, `ui.js` and a `config.js`
   with empty Supabase settings into `public/arcade/signal-noise/`.
2. Add a Game Room entry next to the other framed games in `src/shared/gameRoom.js`:
   ```js
   const SIGNAL = {id:'signal', name:'Signal and Noise', emoji:'📡', frame:'/arcade/signal-noise/index.html',
     init:() => ({kv:{}}), move:() => null};
   ```
   The page finds `window.parent.__petWorldStorage` on its own and keeps its room under `sn-room-HOME` in the Game Room's
   `kv`, so she and her grown-up land in the same room without a code. Bots fill the other seats (it needs 2–6 players).
3. A full room document stays well under the Game Room's 60,000-byte limit (under 8 KB with 6 players, measured over 200 bot games).
4. When a match ends the page posts `{type:'arcade:result', v:1, game:'signal-noise', …}` to the parent. Record it the
   way Chess Chaos results are recorded (check the sender, save once).
5. Pet World's "Less, not more" rule applies: this needs the owner's yes, and it folds into the Game Room.
