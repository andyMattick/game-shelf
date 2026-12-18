# Frame Job: design

A hidden-movement heist for 2 sides: one invisible **thief** against three **detectives** on the night shift.
Ported from Andy's Google AI Studio game (Dec 12, 2026). The mechanics are his; names, rules text and art are our own.

## Andy's words
- Dec 12, 2026: bring the museum heist game onto the shelf, renamed (the shelf's rule for remakes: an original name, no
  trademarks), with bots for both sides, pass-and-play and online rooms where the thief's square stays private.
- Dec 12, 2026: "We can still have all the information about the paintings, but remove the need to guess the artist,
  etc. That was meant only for school." So there is no art quiz: stealing a piece just takes it. Every piece can still
  be read about at any time (the collection button, or tap a piece).

## The board (data.js)
- A 12 x 12 grid. The outer ring is wall except for **8 ways out**: 4 doors and 4 windows (one a skylight). A window opens into
  the gallery behind it; a door at the north and south opens into the hallway, the east and west doors into a gallery.
- **6 galleries** of 3 x 3 (Red, Blue, Gold, Plum, Green, Amber), each with one doorway to the hallways; the **Power
  Room** (2 x 2) in the middle with one hatch; every other inside square is hallway.
- **9 pieces** hang in fixed squares (2 in Red, Gold and Green; 1 in Blue, Plum and Amber), drawn from a collection of
  63 real artworks (title, artist, year, medium, where it really hangs, a fun fact).
- **6 cameras** stand in the hallway outside each gallery doorway. The **fuse box** is just inside the Power Room hatch.
- Detectives start at fixed squares in the hallways; the thief starts outside.

## Seeing (line of sight)
Someone on square A sees square B when both are in the same gallery (or the Power Room), or B is in a straight line
along a row or column with no wall in between (doorways and the ways out let the line through). A square with smoke
blocks sight into, out of and through it. A camera sees the same way, up to **5** squares.

## A round
1. **The thief's turn** (secret). He walks up to **4** squares in total (any number of hops). He can't walk into a
   detective. Actions, in any order:
   - **Cut it out** (standing on a piece on display): quiet. It ends his walking for the turn. Nobody learns anything
     unless they see him there; anyone who does (spotted at the end of his turn, Eyes or a camera) sees the rope down,
     and then the detectives may stop on that square. (Dec 18, 2026, suggestion #26: "the alarm should sound only after
     the thief has had a chance to leave".)
   - **Take it** (standing on a piece he cut on an earlier turn): the piece is his. Lifting it out costs **1** step; he
     can then walk the rest. The display alarm rings when his turn ends: everyone learns which frame is empty, and the
     red haze starts there (every square he could have reached from it). Walking off a half-cut piece puts it back on
     display.
   - **Sleep dart** (2 to start): a detective within **4** squares (straight distance, walls ignored) falls asleep for
     **2** detective turns: they can't see, and miss their own turn if it comes. Everyone learns he was within 4.
   - **Smoke bomb** (2): smoke on his square for **3** detective turns. Everyone learns the square.
   - **Sprint** (1): +**2** squares this turn. Everyone hears it (not where).
   - **Lockpick** (1): opens a locked way out he is standing on.
   - **Snip a camera** (standing on it): the camera shows nothing from then on, but the detectives only find out when
     they check it.
   - **Pull the fuse** (standing on the fuse box, power on): cameras and motion sensors are off for **3** detective
     turns. Everyone learns the square.
   - **Escape** (standing on an unlocked, unpadlocked way out, with **3** pieces): he wins.
   - **End turn.** If an awake detective can see his square now, he is **spotted**: a grey "last seen" marker goes there.
2. **One detective's turn** (Hale, then Brass, then Fenn, and round again):
   - Asleep: skip. Otherwise **roll** a movement die (1 to 6) and an action die (Eyes, Eyes, Camera, Camera, Motion, Motion).
   - **Walk** up to the roll. Detectives may pass a piece on display but can't stop on it; they **can** stop on a piece
     being cut. **Landing on the thief's square catches him.**
   - **Action die**, once: **Eyes** (does any awake detective see him?), **Camera** (pick one: does it see him? A snipped
     camera shows static), **Motion** (which room is he in; off while the power is off).
   - **One tool**: **Biscuit the dog** (is he within **3** squares?) or the **UV lamp** (his footprints from the last
     **3** rounds within **2** squares, with round numbers).
   - **Padlock**, once a turn, **3** per game: a way out next to you (or under you) is sealed for good; its lock shows.
   - Using the action die, a tool or a padlock ends your walk. Then end turn: sleep, smoke and blackout tick down.
3. **Dawn:** after the detective turn of round **24**, the detectives win.

## Winning
- Thief: escape with 3 pieces. Detectives: land on him, or reach dawn.

## The locks
3 of the 8 ways out are locked, chosen in secret when the thief enters (from a salt his device picks, so the room's
public dice can't give it away). He learns a lock by standing on it. Padlocking shows it to everyone.

## Doorway blocking (suggestion #19, Dec 18, 2026)
Andy's question: playing the detectives against the bot thief, one detective camps the doorway of the thief's known
room while the other two arrive. Is that a cheat?
- **The exploit was the alarm, not the blocking.** Every gallery has one doorway and the thief can't walk through a
  detective. Before Dec 18 the alarm named his square the moment he started cutting, and the cut ended his walk, so he
  had to sit on that frame for a whole detective turn in a room everyone now knew. One detective in the doorway made the
  catch certain, with no answer (a sleeping detective still blocks). That is a lock, not a tactic: unfair to the thief.
- **Fixed by the quiet cut (#26):** the alarm now rings only after he has taken the piece and walked off, so it never
  names a room he is stuck in. In 1,000 bot games, catches on the frame he was cutting fell from 55 to 2.
- **Blocking a doorway on real clues stays.** A detective who guards a gallery because the motion sensor named it or
  someone saw him is playing well, and it is the detectives' main way to corner him (about 4 in 10 catches). The thief
  has answers: stay out of galleries the haze is closing on, watch the red reach, smoke, darts, windows.
- Tried and dropped: letting the thief slip past a sleeping detective. With bots that use it, the thief won 82%.

## Hidden information
| What | Who sees it |
|---|---|
| A piece he is cutting quietly, or took this turn | the thief only, until someone sees him on it or his turn ends |
| The thief's square and his trail | the thief only (detectives get the red haze, the grey "last seen" marker, footprints the UV lamp finds) |
| Which cameras he snipped | the thief, until a detective checks that camera |
| Which ways out are locked | nobody, until the thief stands on one (then him) or a padlock goes on (then everyone) |
| His walking steps left this turn | the thief |
| Bot personalities | nobody until the end |
| Public: pieces cut, taken; smoke; sleep; blackout; gadget counts; dice; every detective result | everyone |

The detectives' **red haze** (`st.cloud`) is every square he could be on, worked out by the engine from public facts
only: where his last pinned square was, how far he can walk (4, or 6 after a sprint), minus squares any detective could
see when no one spotted him, minus squares cleared by cameras, the dog, the lamp and empty landings, kept to the room the
sensors name. Detective bots and the 💡 line read only this.

## Bots (bots.js)
- Thief (one of 4, secret): **Cat Burglar** (cuts only when the next detective can't reach him), **Smash and Grab**
  (bold), **Saboteur** (snips cameras, pulls the fuse), **Phantom** (darts and smoke). They avoid ending in sight,
  weigh the next detective's reach (chance it rolls enough) and the cameras, head for pieces the next detective can't
  reach, and when they have 3 they try ways out they know are open, then unknown ones (a lockpick for a locked one).
- Detectives (one of 4 styles for the team, secret): **Bloodhounds** (chase the haze), **Curators** (guard pieces on
  display), **Gatekeepers** (padlock early), **Watchers** (cameras and eyes). They race to a piece being cut, step on
  the haze when it is small, pick the camera that covers the most haze, and padlock exits near the haze late in the game.
- They never peek (`tests/nopeek.js`) and never read the game's dice (`st.rng`; their own stream is `st.bs`).

## Balance targets
Each side wins 40 to 60%; every personality within that band; games end before dawn mostly (about 6 to 10 rounds,
15 to 25 minutes with people); no stalls. Results: README, "Balance".

## How it explains itself
1. Who you are and how to win. 2. Pick a way in (glowing). 3. Walk: bright squares. 4. Red means danger (the next
detective's reach). 5. Staying out of sight. 6. Two turns to steal. 7. Gadgets. 8. The 💡 line.
Detectives: goal; one detective a turn; roll, walk, act; the red haze; dog or lamp; alarms.

## Unity notes
`api.js` exposes the standard API; `content()` returns the board, detectives, the collection, every number in `FJ.R` and
the bot names as JSON. State and actions are plain JSON; one list of actions replays a game.

## Names (no trademarks)
- **Frame Job** is our title (a "frame job" is a setup; here the frames get emptied). The original was named after a
  trademarked board game; that name, its publisher and its characters are gone.
- Detectives: Inspector Ada Hale, Sergeant Otto Brass, Constable Iris Fenn; the dog is Biscuit. The thief has no name
  (the original gave him a name; now he is just "the thief", so a player can be anyone).
- The galleries are named for their colours. The artworks are real works shown with their real titles and artists as
  facts, drawn by us.
