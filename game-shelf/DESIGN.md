# Game Shelf: design plan

**Subject:** the family game closet: every game in one place, plus the running score of who beats whom.
**Audience:** a kid and her family (later, Pet World players). **Primary job:** pick a game in one tap, and see who's
winning.

## Color (taken from a family room at night)
| Name | Hex | Role |
|---|---|---|
| Painted wall | `#23453f` | Page background |
| Walnut | `#6b4423` | Shelf planks |
| Lamp light | `#ffd38a` | The warm pool of light over the shelf, focus |
| Score pad | `#fbf6ea` | The leaderboard paper |
| Pencil | `#3b3a36` | Writing on the pad |
| Tomato | `#d9453a` | Play buttons, tally marks for wins |

## Type
- **Lilita One** for game names on the boxes and the shelf sign: chunky like toy-box lettering.
- **Figtree** for everything you read.
- **Patrick Hand** only on the score pad, because people keep score in pencil.

## Layout
```
phone                                   desktop
+---------------------------+           +-------------------------------------+----------------+
| Game Shelf     [you: pet] |           | Game Shelf                          |  [you: pet]    |
| ( lamp light )            |           |  [box] [box] [box] [box]            |  score pad     |
| [box] [box]               |           |  ===== shelf plank =====            |  tallies       |
| ===== plank =====         |           |  [box] [more soon]                  |                |
| [box] [box]               |           |  ===== shelf plank =====            |                |
| ===== plank =====         |           +-------------------------------------+----------------+
| score pad                 |
+---------------------------+
```
Boxes stand on planks; the score pad hangs to the right (desktop) or under the shelf (phone). Text left-aligned.

## Principles
1. **The shelf is the one bold thing.** Real box covers (screenshots of each game in play) standing on walnut planks
   under a lamp. Everything else is quiet.
2. **Scores are tallies.** Wins are drawn as pencil tally marks, because that's how families count.
3. Adding a game adds a box. An empty spot on the shelf says more games are coming.
4. Plain words: "Play", "Score pad", "Count games against bots".

## Review against the brief
- The first idea was a dark "arcade cabinet" page with neon marquee lettering. That's the near-black-plus-neon tell,
  and it fits none of these games (they're board-game remakes), so it became a family game shelf.
- I dropped a "top players" stat row (a big number with a small label) for the tally sheet.
- No eyebrow labels above sections, no middle-dot meta lines: the box label reads "2 to 4 players, about 20 minutes".
