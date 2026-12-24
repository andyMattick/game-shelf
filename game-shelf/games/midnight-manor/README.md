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
NODE_PATH=$(npm root -g) node tests/taps.js both   # every usable thing hits over 44 x 44 px, overlaps open the chooser, pinch/slide/double-tap
```

## The game explains itself

A first game starts a short guided tour on the real house (9 steps; replay it from ☰ or How to play). Under the house,
the 💡 line says a good next move and why, with the numbers; ⚖ puts every move side by side. Hover or long-press anything
for its card (a bot's card says what it will likely do next turn). A tap that can't act shows a ✓/✗ checklist of what's
missing. Every card, key and chest you gain or lose shows as a note while your counter ticks, and "While you were away"
sums up the others' turns. All of it comes from `help.js`, which reads only what your explorer may see. See DESIGN.md,
"How it explains itself".

## Taps, zoom and the map rail (Dec 12, 2026)

Andy: "The rooms are often too small and difficult to click on what I want." Measured first (390x664 and 844x390 with
touch, 1280x800; 3D and 2D): a room was 117 px across on a phone held upright and the house got a 106 px strip on a phone
held sideways; a door was a 39x42 px target; tapping a room you could walk to hit the chest or furniture drawn in it
instead and showed "can't" (up to 1.3% of the house); where two usable things met (a door and the clock, the stairs and
the mirror) the tap guessed silently (2 to 2.6% of the house); the floor and camera buttons sat on the house.

Now:
- **Every target has a core and a zone.** The core is where it is drawn; the zone grows it to at least 44 x 44 px plus a
  little slack. Keys on doors, stair signs, room plaques and 👣 are on top and hit over 44 x 44 px.
- **The step decides** (`resolveTap` in ui.js): only things the current step can use count. Things drawn in a room you can
  walk to (its furniture, chest, a pet, its stairs) walk you there. On exactly one usable thing: that one. On two: a small
  chooser ("Which one did you mean?"), never a silent guess; more than four: it zooms in there. Nothing usable: the card of
  what is there, with its ✓/✗ reason.
- **Lit and dim:** on your turn, rooms you can walk to show 👣 and a blue frame; rooms you can't use sit back a little.
  Stair signs name the room they lead to.
- **Camera:** a room starts at about half the house's shorter side (~190 px on a phone), and each of your turns frames
  your room and the rooms you can go to (zooming out at most to 72%). 🎯 does it again. On touch: one finger slides the
  house, a pinch zooms around your fingers and never turns it, a double-tap on empty floor zooms in; a pinch, a slide and
  the finger left after a pinch are never taps. Mouse: drag turns, right-drag slides, the wheel zooms at the pointer.
  You can't zoom out past a room 64 px across.
- **The map rail:** the floor buttons and ＋ － ⟲ ⟳ 📐 🎯 sit in a strip above the house (a column at the left on a
  phone held sideways, where the hand and advice move to a side column), never on it. The last-move line fades after 3.5 s.
- `tests/taps.js` taps every point of the house in every view and fails if a usable thing has no 44 x 44 px spot, a
  room you can walk to shows less than 44 x 44 px of floor, or an overlap resolves without the chooser.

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

**Watching.** Anyone with a room's code can watch, before or after it starts: Watch, beside Join on the online setup, or
`?room=CODE&watch=1`. They see one player's screen, with every secret taken out until the game is over, and can switch player. The watcher's screen can change nothing in the room (only their name is added to it, so the
players are told), saves nothing and reports no result. `watch.js` is the same file in every game that has it;
`ui.js` calls `Watch.mount` and starts `onDoc` with `Watch.look`. Test: `../watch-tests/regress-watch.js midnight-manor`.
