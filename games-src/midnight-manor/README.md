# Midnight Manor

A modern, original take on the classic "build the mansion and find the treasure" board game, for 2–4 players.
Explore a mansion that builds itself one room at a time (ground floor, upper floor and cellar), search furniture for clue
cards, open locked chests with the right key, and be first to carry the **gold and jewels** out the front door.

- **Vs bots:** play right away against 1–3 bot explorers.
- **Pass and play:** 2–4 people on one device. A "pass to…" screen keeps hands private.
- **Online:** create a room and share the 5-letter code or the invite link. Mix people and bots.
- **Pause, save and come back:** ⏸ pauses any game. Games on one device save after every move and show under
  **Continue** on the start screen; online rooms you're seated in show there too, and a pause stops everyone's moves.
- **Pet World:** framed inside Pet World's 🎲 Game Room, it plays live through Pet World's own room storage. No setup needed.

Everything is drawn in code (no image files), so it stays sharp on phones, tablets and big screens.

## Files

| File | What it is |
|---|---|
| `index.html` | Page layout and styles |
| `engine.js` | The rules and the bots. No screen code, so it runs in Node too |
| `help.js` | The game explains itself: the 💡 advice line, cards and bot intents, checklists, resource notes, "while you were away", the guided tour. Reads only one explorer's view; runs in Node too |
| `art.js` | Room, furniture, pet, chest and key drawings |
| `render3d.js` | The 3D mansion (WebGL): rooms drop into place as doors open, real walls, stairs, furniture and pets, candle and lantern light, orbit camera, ray-picked taps |
| `render.js` | The 2D mansion view, used when WebGL isn't available (or with `?flat=1`) |
| `save.js` | **Shared kit**: pause, save and come back (the Continue card, the pause sheet) |
| `ui.js` | Lobby, turns, cards, dice, chest reveals, online rooms |
| `net.js` | **Shared multiplayer kit**, reused by the next games: rooms, codes, sync |
| `sound.js` | Sound effects made in the browser (no audio files) |
| `config.js` | Your Supabase settings for online rooms |
| `supabase/schema.sql` | One table plus two functions for online rooms |
| `tests/sim.js` | Plays thousands of bot games and checks that the rules never break |

## Put it online (about 10 minutes)

1. **Supabase (online rooms).** Create a free project at supabase.com. Open **SQL Editor**, paste in
   `supabase/schema.sql` and run it once. Then open **Project Settings → API** and copy the **Project URL** and the
   **anon public** key into `config.js`.
   - You can reuse Pet World's Supabase project. The names don't clash: this uses `arcade_rooms`, `arcade_room_get` and
     `arcade_room_put`.
2. **Vercel (hosting).** Put this folder in a GitHub repo and import it at vercel.com as a static site. There's no build
   step: framework preset "Other", output directory `.`. Or drag the folder into Netlify Drop.
3. Open the site, choose **Online → Create a room**, and send the invite link.

Without step 1, everything except online rooms still works. On a site without Supabase, the Online button runs in a
"this browser only" mode, where tabs on one device can join each other. That mode is for testing.

## Check it

```
node tests/sim.js 2000     # 2,000 all-bot games: no illegal moves, no lost keys, no one-way doors, every game ends
NODE_PATH=$(npm root -g) node tests/save-test.js   # pause, save, Continue, pass-and-play, two-tab online pause
NODE_PATH=$(npm root -g) node tests/pick-test.js   # taps hit the right thing from six camera angles, desktop and phone
NODE_PATH=$(npm root -g) node tests/shots.js after # screenshots into tests/shots/ (cover: tests/cover.js)
node tests/explain.js        # the advice, checklists (against MM.isLegal over 60 bot games), no-peek, resource notes, tour
NODE_PATH=$(npm root -g) node tests/ux.js both     # the tour, the 💡 line, checklists, beats, cards: desktop and phone
```

## The game explains itself

A first game starts a short guided tour on the real house (9 steps; replay it from ☰ or How to play). Under the house,
the 💡 line says a good next move and why, with the numbers; ⚖ puts every move side by side. Hover or long-press anything
for its card (a bot's card says what it will likely do next turn). A tap that can't act shows a ✓/✗ checklist of what's
missing. Every card, key and chest you gain or lose shows as a note while your counter ticks, and "While you were away"
sums up the others' turns. All of it comes from `help.js`, which reads only what your explorer may see. See DESIGN.md,
"How it explains itself".

## How online play works

A room is one JSON document: `{ code, rev, host, seats, status, game }`. The player whose turn it is runs the move
through `engine.js` and saves the whole game. The save only succeeds on top of the version that player saw
(compare-and-set on `rev`), so two moves at once can't overwrite each other. Other screens check about once a second
and animate whatever changed. The host's screen plays the bots. If the host disappears for 7 seconds, the first other
person takes over the bots.

Hands are hidden on screen, but the game document holds everything. That's fine for family play, but someone who opens
the browser's developer tools could peek. Hiding it would need a server that deals the cards.

## Into Pet World later

See `PET-WORLD.md`.

## Name and originality

The mechanics (building a mansion from room tiles, searching furniture, keys and chests) are a game idea, not
something anyone owns. The name, art, rooms, cards, pets and text here are all new. **Don't** call it "Mystery Mansion"
or use Milton Bradley/Hasbro artwork, because those are their trademarks and copyrights.
