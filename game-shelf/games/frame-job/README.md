# Frame Job

**A game by Andy Mattick.** A museum heist of hidden moves: one player is an invisible art thief, the other side is
three detectives on the night shift with cameras, motion sensors, a dog and padlocks. Ported to the Game Shelf on
Dec 12, 2026 from Andy's Google AI Studio build (`/home/claude/great-museum-caper/orig/museum-caper`).

- **Play:** vs bots (as the thief or as the detectives), on one device (a curtain hides the thief between turns), or
  online with a room code (the thief's square never leaves his own device).
- **Goal:** the thief takes 3 pieces and slips out an unlocked door or window before dawn (round 24); the detectives
  step onto his square first. Bot games run 5 to 10 rounds, about 10 to 20 minutes with people.
- Full rules with every number: `DESIGN.md`. How to play is in the game (title screen and ☰).

## The name (no trademarks)
The original was named after a trademarked 1991 board game and used that game's three character names. Everything tied to that
game is gone: the title, the publisher and year on the board's nameplate, the detectives' names, the thief's name, and
the original's rulebook wording (How to play is our own words). The mechanics stay (game rules aren't protected).
- **Frame Job** (chosen): a "frame job" is a setup, and here the frames end up empty. Short, fun for families, says heist.
- Other options: **Gallery Ghost** (the invisible thief), **Velvet Rope** (the museum feel; quieter).

## What changed from the AI Studio build, and why
**Stack.** Same React 19 + TypeScript + Tailwind v4 screens, now built without npm: `build.sh` bundles `src/*.tsx` with
esbuild into one static `ui.js` (React inside, no CDN) and compiles `src/style.css` with the Tailwind v4 standalone CLI
into `ui.css`. The rules moved out of `App.tsx` into a pure, deterministic engine (`engine.js`, plain script, seeded
dice in the state) so the shelf's checks, the bots, online rooms, saves and a future Unity port all run the same rules.

**Dependencies replaced** (none could be installed, and none are needed):
- `lucide-react` → `src/icons.tsx`, about 30 small inline SVG icons drawn for this game, same 24 px stroke style.
- `canvas-confetti` → `src/confetti.ts`, a 20-line canvas burst on a win (gold, paper and gallery colours; off with
  reduced motion).
- `motion` → nothing: it was in package.json but never imported. Animations are CSS transitions and the beat player.
- The sound module (`src/sound.ts`) is the original's Web Audio synth, plus a phone unlock (first touch, and the
  "playback" audio session so it plays with the iPhone silent switch on).

**No AI at runtime.** `metadata.json` declared a server-side Gemini capability and `.env.example` a `GEMINI_API_KEY`,
but no source file imported a Gemini client or made any `fetch` (checked: `grep -ri "gemini\|genai\|fetch(" src` finds
nothing). `utils/ai.ts` was the computer opponent, not an AI service. The shelf version makes no AI calls and has no keys.

**The art quiz is gone** (Andy, Dec 12, 2026: "We can still have all the information about the paintings, but remove
the need to guess the artist, etc. That was meant only for school."). Before, taking a piece opened a quiz: name the
artist (wrong guesses removed choices; a wrong guess with two left "destroyed" the piece) and a bonus question on where
it hangs gave a free gadget. Now **Take it** simply takes the piece. So: no piece is ever ruined (the "too few pieces
left" loss went with it) and there are no bonus gadgets (the thief starts with 2 darts, 2 smoke bombs, a sprint and a
lockpick, and that's it). Everything about the pieces stays: tap any piece, or the picture button, for the code-drawn
picture, title, artist, year, medium, where it really hangs and a fun fact. No school or classroom wording is left.

**Rules fixed or tightened** (the original's code had a few holes; each fix keeps the mechanic):
1. Six of the eight ways out could never be reached (a window's square only touched a gallery wall). Now each window
   opens into the gallery behind it.
2. The thief's pawn stayed on everyone's screen forever once spotted. Now a grey "last seen" marker stays where he was
   seen, and he is hidden again when he moves, as in a hidden-movement game.
3. The UV lamp showed his whole trail on the whole board. Now: footprints from the last 3 rounds within 2 squares of the
   detective. The dog and the lamp are one tool a turn (both were free and unlimited).
4. Detectives move first and then use the action die or a tool (the original's own bot did this; information before
   moving made catches almost certain).
5. A detective may stop on a piece that is being cut (its rope is down), so cutting is a real risk; pieces still on
   display stay off-limits, as before.
6. Lockpicks were counted but did nothing; now one opens a locked way out. Padlocks are limited to 3 a game.
7. The locks were the same every game; now 3 of the 8 are locked at random, chosen in secret when the thief enters.
8. There was no end; now dawn comes after round 24.
9. Thief moves 4 squares a turn (was 3), tuned so each side wins about half the time (see Balance).

**Saving.** Local games (vs bots, one device) save after every move (`GameSave.saveLocal`) and also use the kit's
`GameSave.autosave` (every 10 s and when the page is hidden) as a safety net; Continue on the title, `?resume=1`, the ⏸
sheet with Resume or Save and quit, and ☰ End this game. Online rooms show under Continue (`rememberRoom`).

## How online play keeps the thief hidden
The shelf's room kit (`net.js`) keeps one shared room document that every player's device can read, so it **cannot**
keep a secret by itself. The game does it the way Chasing Jesse James does: the thief's square, trail, snipped cameras
and the true locks are in `st.secret`, which **never enters the room**. The thief's device keeps it in its own
localStorage (`fj:sec:<room>`), applies the thief's moves there and writes back only `FJ.strip(state)`. Every question
the detectives ask (did my move land on him? Eyes, a camera, the sensors, the dog, the lamp, a padlock) waits as
`state.ask` in the room until the thief's device answers it (`{ t: 'answer' }`, automatic, under a second). If the
thief is a bot, the host's device holds the secret and never draws it unless the host is the thief.
Trade-offs: the game waits for the thief's device to answer; the thief's trail lives on that one device; and the
thief's device is trusted (there is no sealed, checkable trail like Jesse James's yet: "Left for next week").
`tests/online.js` checks the room document never contains the secret during a whole two-tab game.

## Bots
- Fog-honest: detective bots get `FJ.strip(state)` and reason from the public red haze; the thief bot knows only the
  locks he has stood on. `tests/nopeek.js` shuffles what a seat can't see and checks the bot's choice doesn't change
  (28,468 probes, 0 peeks). Their randomness is their own stream, never the game's dice (the unity check probes this).
- Thief personalities: Cat Burglar, Smash and Grab, Saboteur, Phantom. Detective styles: Bloodhounds, Curators,
  Gatekeepers, Watchers. Random and secret, named on the game-over sheet.
- Watchable: every bot turn plays as beats on everyone's screen: the roll (dice shown), where the detective heads (the
  path lit), the walk square by square, then the result; about a second a beat. Skip button; Fast bots in ☰.

## The 3D board
The board is real 3D through CSS 3D transforms (not WebGL): walls stand up, pieces, cameras and pawns stand upright and
face you from any angle, and you can turn, tilt and zoom (drag, pinch, wheel, or the camera buttons; 🎯 resets). The
browser hit-tests taps through the 3D transform, so taps land on the right square at any angle. The camera buttons sit
beside the board, never over it (a column on the right, or on the left in landscape).

## Art
Everything is drawn in code: the 63 artworks (each has a composition and palette in `data.js`, drawn by
`src/artpics.tsx`: portraits, starry skies, waves, gold mosaics, sculptures lit on plinths, masks, eggs, tapestries),
the museum hall on the title screen and the cover. The original hot-linked Wikimedia images; Wikimedia can't be reached
from here, several of those works (Nighthawks, Broadway Boogie Woogie, Bird in Space, Christ the Redeemer) aren't
public domain, and photos of sculptures belong to their photographers, so no images were vendored. The original's
Wikipedia excerpts (CC BY-SA) were dropped. One piece was dropped from the collection for a family audience (a
beheading scene). Every art card says the picture is our drawing, not a photograph.

**Showpiece art direction** (title and cover, brief 12): a grand gallery at night like a heist poster; one spotlight on
a gilded frame that is **empty** (cut canvas edges left in it), marble floor in perspective, columns, an arched window
with moonlight, a velvet rope on brass posts, footprints leaving the light. Cheap would be flat gradients and an emoji;
everything has form, light and shadow. Fresh-reviewer check still to do (see Left for next week).

## Files
| File | What it is |
|---|---|
| `index.html` | Loads config, the kit, the rules, then `ui.js` and `lobby.js` |
| `data.js` | The building (rooms, doors, ways out, cameras, art slots), the detectives and the 63-piece collection |
| `engine.js` | The rules (FJ): pure, deterministic, plain JSON state; `strip` drops the thief's secret |
| `bots.js` | Thief and detective bots (FJBots) |
| `help.js` | 💡 advice, checklists, intents (the next detective's reach) and the tour (FJHelp) |
| `api.js` | The engine API for the pipeline checks and Unity |
| `ui.js`, `ui.css` | The built screens (from `src/`, by `build.sh`) |
| `src/` | React + TypeScript source: `main.tsx` (screens, beats, online, save), `board.tsx` (3D board), `artpics.tsx`, `hall.tsx`, `icons.tsx`, `sound.ts`, `confetti.ts`, `style.css` |
| `config.js`, `net.js`, `save.js`, `lobby.js` | The shelf kit |
| `cover.jpg` | Shelf cover, 480 x 640 (`tests/make-cover.js`) |
| `licenses/` | React (MIT), Tailwind (MIT), and the credits |

## Tests
| Test | What it checks | Result (Dec 12, 2026) |
|---|---|---|
| `node tests/sim.js 1000` | 1,000 all-bot games, every action checked, invariants (the haze always contains the thief) | 0 rule errors |
| `node tests/nopeek.js 300` | bots never peek | 28,468 probes, 0 peeks |
| `node tests/explain.js` | 💡 advice reads only one side's view; checklists agree with the engine; tour steps | pass |
| `tests/smoke.js` | a whole game through the real UI at 390x664, 844x390 and 1280x800, as thief and as detectives | 6 of 6 pass |
| `tests/online.js` | two-tab online game: secret never in the room, pause on one tab blocks the other, leave and rejoin, same result | pass |
| `tests/save-test.js` | vs bots and one device: pause (no bot moves), save and quit, reload, Continue, `?resume=1`, finish, save cleared | pass |
| `tests/pacing-test.js` | bot turns shown as roll, target (path lit), walk, result; Skip; Fast bots shorter | pass |
| `tests/hover.js` | tap card (phone) and hover card (desktop) | pass |
| `node shelf-repo/pipeline/checks/run-all.mjs .` | unity, kit, explain, pacing, tests | all PASS |
Browser tests: `NODE_PATH=$(npm root -g) node tests/<file>` with a static server on `/home/claude` (set `FJ_URL`).

## Balance (1,000 bot games)
| | Thief wins | Detectives win |
|---|---|---|
| All games | 51% | 49% |
| Thief bots: Cat Burglar / Smash and Grab / Saboteur / Phantom | 48% / 55% / 51% / 52% | |
| Detective styles: Bloodhounds / Curators / Gatekeepers / Watchers | | 52% / 45% / 49% / 48% |
Endings: 512 escapes, 488 catches, no dawns. Rounds: median 7, max 20. Pieces taken: 1 (10%), 2 (32%), 3 (57%).
0 rule errors, the haze always held the thief, and a quiet cut never showed in the detectives' view.
Tuning: with the original 3 steps a turn the thief won 25%; 4 steps gives 41%. Dec 18, the quiet cut (#26) alone took
the thief to 57% (Smash and Grab 66%, Curators 34%); lifting a piece out now costs 1 step, and the Curators chase a
little more and hover a little less (chase 1.1, guard 1), which brings every personality inside 45 to 55%.

## Suggestion box fixes (Dec 18, 2026)
- **The alarm rings after the thief has had a chance to leave (#26).** Cutting is quiet; the display alarm rings when
  he has taken the piece and his turn ends, and the haze starts from the empty frame. If someone sees him on the frame
  while he cuts, the rope is down for everyone (and they may stop there). Online the quiet cut and the piece taken this
  turn stay out of the room document (`FJ.strip`), so the detectives' devices never see them early.
- **Camping the doorway (#19):** the decision and the numbers are in `DESIGN.md`, "Doorway blocking". Short version:
  camping the room the alarm had just named was a guaranteed catch with no answer (a lock), and the quiet cut ends it;
  blocking a doorway on real clues is fair play and stays.

## Waiting
Turns alternate: the thief, then one detective. Against bots you act every round; the other side's turn plays as beats
in between (about 4 to 8 seconds for a detective at normal speed, 2 to 4 with Fast bots; the thief bot's turn is
mostly invisible: a second or two plus any alarms). Nothing to overlap yet (see Left for next week).

## Left for next week
- **A fresh reviewer** has not played it yet (graphics review and first-time playtest by a new agent; I built it).
- **Short games:** about 6% of bot games end by round 2 (a bot thief cuts the piece just inside the east or west door).
- **WebGL:** the shelf's other boards are WebGL; this one is CSS 3D (walls, upright pieces, rotate/tilt/zoom, true
  taps). A WebGL renderer would add lighting and shadows.
- **Online:** two seats (thief, detectives); 3 to 4 people sharing the detectives (one per detective) would be a lobby
  change. The thief's trail is trusted, not sealed (Jesse James's sha256 seals are the model).
- **Unity export:** `api.js` passes the unity check; golden replays and `unity/ASSETS.md` aren't exported yet.
- **Waiting:** detectives could plan their next walk while the thief moves.

## Design plan (the shelf design guide)
Night museum: warm dark stone and brass, gallery colours on the floors, serif headings (system Georgia), plain sans
text, no neon or all-caps labels. The board gets most of the screen; on phones the controls sit in one compact dock
under it (news line, 💡 line, the action panel with gadgets and End turn in one row), on wide screens in a side column.
