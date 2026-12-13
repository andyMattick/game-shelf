# Midnight Manor: design plan

**Subject:** a board-game mansion at night that builds itself room by room, explored by four pet adventurers.
**Audience:** a kid and her family, on phones first. **Primary job:** show where you can go and what you can search,
and make every discovery feel like opening a door in a real old house.

## Color (from the subject: candlelight, gilt, velvet, moonlight)
| Name | Hex | Role |
|---|---|---|
| Midnight ink | `#0b0a1c` | The dark around the house |
| Velvet | `#231845` | Panels and buttons |
| Candle gold | `#e3b95b` | Your turn, glowing things you can use |
| Parchment | `#f4ead3` | Text and search cards |
| Moonlight | `#8fe3ff` | Front door, stairs up, focus rings |
| Spell violet | `#9b7bff` | Secret passages and special cards |

## Type
- **Cinzel Decorative** for the name only, like an engraved door plate.
- **Cinzel** for room plaques, card names and headings.
- **Nunito** for everything you read while playing: soft and round for a young reader.

## Layout
The house fills the screen. Floor buttons sit like a lift panel in the map rail (Dec 12, 2026: a strip above the house, or a column at its left on a phone held sideways, so they never cover a room; see README, "Taps, zoom and the map rail"). The hand of cards and the actions dock at the
bottom, under the thumb. On wide screens the chests and the story of the game sit on the right.

## Principles
1. **Light is the bold thing.** The house is dark, and light comes from candles, fireplaces and the lantern each pet
   carries. Things you can use right now glow gold.
2. **Nothing teleports.** Pets walk through doorways, climb or descend stairs out of sight and appear on the next floor,
   and swirl away through secret passages. New rooms fade up out of the dark. Moves from other screens replay the same
   walk.
3. Cards look like cards (parchment, gilt edge) because they are cards.

## Review against the brief
- The first build had a tracked all-caps tagline joined with middle dots, all-caps section labels and a vertical
  all-caps hand label. All of these are listed tells. They are now sentence case, plain sentences, no tracking.
- Midnight blue with gold could drift into the generic "dark with one accent" look. It stays because the subject is a
  candlelit house at night, but the accent is spread across three meaningful lights (candle, moon, spell), never
  decoration.

## How it explains itself (stage 6, Dec 2, 2026)
Pipeline brief 06: "a game that is right but silent is broken". AUDIT.md asked this game to cover keys and chests (only
2 of 7 hold treasure), Search cards, and getting the gold out the front door. Everything lives in `help.js`, pure
functions over one explorer's view (`MMHelp.view`): your own cards, and only what everyone can see of the others. It
never reads the decks, the seed, the rooms still to come, the chests' key numbers or which chests hold gold.

The guided tour follows a first turn, in this order (coach cards on the real house, `TOUR`):
1. **Find the gold:** the goal, lit on the Foyer and its front door; only 2 of the 7 chests hold gold.
2. **3 actions a turn:** the action dots.
3. **Open a door (try it now):** the door die, 4 in 6 open; the tour waits for your real action.
4. **Search cards:** furniture cards search matching furniture; the Magnifying Glass searches anything.
5. **Clue cards:** a chest, a key (#1 to #10) or a surprise; keys and tricks stay face down.
6. **Chests and keys:** each chest opens with 2 of the 10 keys; wrong keys are marked for everyone; one chest at a time.
7. **Out the front door:** carry it to the Foyer and out; cobwebs give the key back; the Foyer is safe.
8. **The other explorers:** their counters, their cards with what they will likely do next, tricks only in the same room.
9. **Help as you play:** the 💡 line, ✕ and the ☰ menu.

Around the tour:
- **The 💡 line** under the house: the most useful next move and why, with numbers ("Try Key #7 on Chest 1 here: each
  chest opens with 2 of the 10 keys"; "Carry Chest 3 to the Foyer: 2 rooms away, 3 actions left, so out the door this
  turn"). Tap it to fly there and open the card. ⚖ lists every move you can make side by side, with what each gives and
  costs. ✕ turns it off; the ☰ menu turns it back on.
- **Cards:** hover (mouse) or long-press (touch) any room, door, furniture, stairs, chest or explorer. A bot's card says
  what it will likely do next turn: a bot carrying a chest runs the engine's own bot on what you can see (its route to
  the door); otherwise it says what it can do, since its cards are face down. A tap that can't act opens the card with a
  checklist; tapping empty space closes it.
- **Checklists:** a blocked tap or a grey button says why, ✓ and ✗ with the numbers ("✗ no Bookcase card (or 🔍
  Magnifying Glass) in your hand", "✗ Key #4 was already tried on it", "✗ the Library is 3 rooms away: walk one room at a
  time"). They agree with `MM.isLegal` over real games (`tests/explain.js`).
- **Resource beats:** each card, key and chest you gain or lose is a note with the numbers ("🔑 +1 Key #7 (1 key in
  hand)"), a label that rises from your explorer to your counter, and the counter ticks only when the note shows.
- **While you were away:** at the start of your turn, the others' turns in up to 5 lines (chests found or opened, keys
  that didn't fit, what was taken from you, new rooms). A secret find stays secret ("pocketed a clue card").

