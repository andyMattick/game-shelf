# Signal and Noise

**Arcade game id:** `signal-noise` (hosted by the arcade at `/games/signal-noise/index.html`).

Two machines are fighting over a city, and they fight with people. Each cycle every player gets a case file from each:
**Lantern**, which quietly protects people, and **Meridian**, which runs the city by control. You secretly serve one, or go
dark. Choices move districts toward a machine; when a district tips all the way, that machine sweeps it and destroys any
enemy core hidden there. When the city settles (a machine loses every core, or 8 cycles pass), everyone scores trust with
the winner, a secret agenda, and points for reading who the others really served.

2–6 players, about 15–25 minutes. Vs bots, pass and play on one device (with a privacy screen between players), or
online with a room code.

## Files
| File | What it is |
|---|---|
| `index.html` | Layout and styles |
| `engine.js` | Rules and bots, no screen code (runs in Node too) |
| `art.js` | Emblems, case-file portraits and player badges, all drawn as SVG |
| `render.js` | The living city map and the animated cycle replay |
| `ui.js` | Lobby, case files, reports, reckoning, online rooms, arcade hookup |
| `net.js` | The shared multiplayer kit (same as the other arcade games) |
| `sound.js` | Sound effects made in the browser |
| `config.js` | Supabase settings for online rooms |
| `supabase/schema.sql` | The shared `arcade_rooms` table and its two functions (run once per Supabase project) |
| `tests/sim.js` | Thousands of all-bot games: rules, endings and balance |
| `DESIGN.md` | The design plan (also below) |

## Rules in short
- **Each cycle:** one case file from each machine (a person, a district, a request). Serve one, or go dark (serve no one
  and learn one other player's choice).
- **Requests:** Lantern asks you to Protect, Shelter (also blocks a Meridian push), Recruit (extra trust) or Trace (finds a
  hidden Meridian core). Meridian asks you to Detain, Enforce (2 steps), Surveil (you see another player's choice) or
  Triangulate (finds a hidden Lantern core).
- **The machines act too:** each pushes one district a cycle, toward enemy cores it has found.
- **Sweeps:** a district that reaches 3 steps is swept: enemy cores there are destroyed and the needle settles back to 1.
- **Underdog:** serving the machine with fewer cores earns 1 extra trust.
- **Reckoning:** after the last cycle (or when a machine loses every core), the machine with more cores wins (ties go to
  whoever holds more of the city). Each player reads every other player as Lantern or Meridian. Score = trust with the
  winner + secret agenda + 1 per correct read.

## Online, and what is hidden
Online rooms use the shared kit (`net.js`): one JSON document per room, saved with compare-and-set so two choices at
once can't overwrite each other. The rules engine resolves bots itself, so bots never wait on a host. Choices,
allegiances, agendas and intel are hidden on screen, but they live in the shared room document. That's fine for family
play, but a determined player could peek with developer tools.

Setup: run `supabase/schema.sql` once in a Supabase project (or reuse the one the other arcade games use), put the
project URL and anon key in `config.js`, and host the folder anywhere static. Without Supabase, room codes only work
between tabs in one browser (for testing).

## Arcade contract
- Reads `localStorage['arcade:profile']` (`{name}`) for the default codename and writes the name back when it changes.
- Uses `localStorage['arcade:cid']` as the device's player id (tabs-only test mode uses a per-tab id).
- When a match ends it posts `{type:'arcade:result', v:1, game:'signal-noise', matchId, mode, rounds, players:[…]}` to
  the parent window, or dispatches a `CustomEvent('arcade:result')` when not framed. Once per device per match.
  `won` is true for every player tied for the top score; `place` is shared on ties.
- Shows a "Back to the arcade" link in the menu when the page path contains `/games/`.

## Checks
```
node tests/sim.js 3000
```
Latest run: 3,000 games, Lantern 50.5%, Meridian 46.7%, stalemate 2.8%; about 22% end by a machine losing every core;
average 7.7 cycles; 0 errors. Browser checks: phone (390×844) and desktop screenshots, a full pass-and-play game with
reduced motion, and a two-tab online game with a bot, both tabs ending on the same result and posting it once each.

## Originality
The premise, two rival AIs using people as their hands, is a familiar thriller idea. Everything here is new: the names
(Signal and Noise, Lantern, Meridian), the city, the rules, the case files and all the art. It doesn't use any names,
characters, lines, logos or look from any TV show.

## Design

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

**Watching.** Anyone with a room's code can watch, before or after it starts: Watch, beside Join on the online setup, or
`?room=CODE&watch=1`. They see one player's screen, with every secret taken out until the game is over, and can switch player. The watcher's screen can change nothing in the room (only their name is added to it, so the
players are told), saves nothing and reports no result. `watch.js` is the same file in every game that has it;
`ui.js` calls `Watch.mount` and starts `onDoc` with `Watch.look`. Test: `../watch-tests/regress-watch.js ai-game`.
