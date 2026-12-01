# Design plan: Signal and Noise

## Subject, audience, job
A family techno-thriller board game for 2–6 players (kids with grown-ups, phones and laptops). The screen's job: show the
city the two machines are fighting over, and put two case files in your hands each cycle so you can choose quickly and
secretly.

## First draft, and why it changed
The first draft was a surveillance console: near-black screen, amber vs neon red accents, monospace labels in tracked
capitals, scanlines over everything, a glitching logo. That is the default anyone would produce for "rival AIs", and it hits
the listed tells (near-black + single acid accent, mono data labels, all-caps eyebrows, middle-dot meta strings).

Revised idea: **the two machines are two kinds of streetlight.** Lantern is the old sodium-vapour lamps, warm and a little
uneven. Meridian is the new smart-city LED grid, cold, even and blue-white. The city is a municipal night map, the kind
pinned up in a transit office, lit from below by whichever lamps own each block. The people come to you as manila case files.

## Colour (6)
| Name | Hex | Role |
|---|---|---|
| Night slate | `#18283C` | Ground of everything; the city at night (a blue slate, not black) |
| Harbor dark | `#102033` | Panels, water, the folder tray |
| Street blue | `#3A5878` | Streets, borders, quiet lines |
| Sodium | `#F2A541` | Lantern: its lamps, couriers, buttons, needle |
| Glacier | `#A9D3F5` | Meridian: its LEDs, couriers, buttons, needle |
| Manila | `#DCC48E` | Case-file paper (ink on it is `#2A2418`) |

No red, no neon. Destruction is shown by motion (a core shatters, its links snap), not by an alarm colour.

## Type
- **Barlow / Barlow Condensed**: the municipal signage face. Condensed for district names, the cycle counter and headings;
  regular for body and buttons. Sentence case everywhere.
- **Newsreader italic**: Lantern's voice only (its case-file messages and its lines in reports). It sounds like a person.
- Meridian's voice is Barlow Condensed semibold, tight and formal: it sounds like a system, without shouting in capitals.
- Scale (px): 13 / 15 / 18 / 24 / 40. Body line length under 70 characters.

## Layout
Phone first, left aligned text; the map is the hero.
```
+--------------------------------------+
| Cycle 3 of 8    (o)(o)( )  <> <> <>  |  <- cores left: Lantern lamps / Meridian LEDs
|                         Dossier Menu |
+--------------------------------------+
|                                      |
|         city map (the bold part)     |
|   couriers travel the streets, needles|
|   swing, links grow and snap         |
|                                      |
+--------------------------------------+
| [manila folder, sodium tab ][folder, glacier tab]
|  photo  Name, age, job               |
|  "message in the AI's voice"         |
|  effect in plain words  [Serve ...]  |
|  Go dark instead (text button)       |
+--------------------------------------+
```
Desktop: map fills the left, the folder tray and the city log sit in a right column.

## Principles
1. **One bold thing: the living map.** Every change happens on the map first: couriers leave each machine's home (a
   lighthouse in the harbour for Lantern, a mast on the university hill for Meridian), travel the streets, and only when they
   arrive does a district's needle swing. Strikes travel the network lines and then hit. Everything else stays quiet.
2. **Two voices, one interface.** The machines differ in light colour and in how they talk, not in chrome.
3. **Case files are paper.** Folders with a coloured tab, not identical cards. They slide out of the tray each cycle.
4. **Plain words.** Buttons say what happens ("Serve Lantern", "Go dark", "Send my reads"). No eyebrow labels, no arrows,
   no dotted meta strings.
5. **Motion answers the game.** No idle decoration except the lighthouse beam (Lantern's home) and the mast blink
   (Meridian's). Everything respects reduced motion: animations shorten to a quick cross-fade.

## Critique pass (after the first screenshots)
Removed accessories: the full-screen scanline overlay, the map's sweeping scan line, the glitching logo, and the grid behind
the title. The lighthouse beam stayed because it says where Lantern lives.
