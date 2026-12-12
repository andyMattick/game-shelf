# The Great Treasure Chase

**A game by Andy Mattick.** A globe-trotting detective game: a thief from the Shadow Antiquarian League has stolen a
treasure. Question witnesses, solve their geography and history clues to follow the thief city by city, make out a
warrant for the right suspect, and raid the hideout before the case clock runs out. Prepared for the Game Shelf on
Dec 12, 2026 from Andy's Google AI Studio build (once part of Pet World's arcade). The design plan is `DESIGN.md`.

## Modes

- **Just me:** a solo case against the clock (Rookie 4 cities, Detective 5, Scholar 6).
- **Race a rival:** a computer detective chases the same thief on the same trail. Whoever has used the fewest hours
  moves next; the first arrest wins. Its moves are shown step by step (what it picked, where it goes, then the move),
  about a second a beat; tap the line under the map to skip one, or turn on Fast bots in the menu.
- **Race on one device:** 2 to 4 people, the same rules; a "Pass to ..." curtain keeps each detective's notes secret.
- No online play: the game is about reading the clues on your own screen, and the race already works on one device.
  (The race rules are turn-based and pure, so an online room could be added later; see "Left for next week".)

## How to build

The game is static files. `src/` is the source (TypeScript, React, Tailwind v4); `sh build.sh` makes:
- `engine.js`: the rules (src/engine), a plain script with no browser calls, shared by the game, the shelf's checks
  (`api.js`) and a Unity port;
- `app.js`: React 19 and the screens in one file (esbuild; no CDN, nothing fetched at run time);
- `app.css`: the compiled Tailwind styles. Fonts are in `fonts/`.

`tools/make-geo.mjs` made `src/data/geo.ts` (the map) from Natural Earth; `tools/make-icons.mjs` made
`src/ui/icons.tsx` from Lucide. Neither needs running again unless the map or the icon list changes.

## Files

| File | What it is |
|---|---|
| `index.html` | Loads the kit (`config.js`, `net.js`, `save.js`), `engine.js`, `app.js`, `lobby.js` |
| `engine.js`, `app.js`, `app.css` | Built by `build.sh` from `src/` |
| `src/engine/` | The rules (pure, deterministic, JSON state) and the data: 35 cities with 140 clues, 16 suspects, 33 treasures |
| `src/App.tsx`, `src/components/` | The screens: title, case file, map, Witnesses, Fly, Warrant, Notes (notebook and Atlas), flight film, result, service record, How to play, tour |
| `src/art/` | Art drawn in code: title scene, plane, arrest, city skylines, suspect sketches, treasures |
| `src/ui/` | The kit bridge (`shelf.ts`), words and advice (`text.ts`), service record (`career.ts`), icons, confetti |
| `api.js` | The engine API for the pipeline checks and Unity (`newGame`, `actor`, `botAction`, `apply`, `isOver`, `result`, `view`) |
| `config.js`, `net.js`, `save.js`, `lobby.js` | The shelf kit, copied unchanged from `arcade-kit/` |
| `fonts/`, `licenses/` | Outfit, DM Serif Display, Special Elite; licences for fonts, icons and map data |
| `cover.jpg` | The shelf cover (480 x 640), made by `tests/make-cover.js` from `tests/cover.tsx` |
| `tests/` | Engine and browser tests (not copied to the shelf) |

## What changed for the shelf, and why

1. **The rules became a pure engine** (`src/engine/index.ts`): the AI Studio build kept the case in React state and
   drew it with `Math.random` and `Date.now`, so it could not be saved, replayed or checked. Now the state is plain
   JSON, actions are JSON (`interview`, `fly`, `warrant`, `raid`), and all randomness comes from a seeded generator
   in the state. The case rules are the original ones (witnesses, 2 per city, 2 hours each, four flights, warrant,
   raid, the score) with these changes, each tested in `tests/sim.js`:
   - a **wrong city now costs the trip there and back** (before, one flight), and the case clock is the trail's own
     flights + 4 hours a city + spare hours, so the clock matters: before, even pure guessing won 100% of all-bot
     cases (see DESIGN.md, Balance);
   - the order the thief's traits come out in guarantees that any 2-of-3 choice of witnesses names the thief (before,
     a player could reach the hideout unable to tell two suspects apart);
   - wrong flight options are never cities later on the trail; the hideout has no flights; a city already found
     wrong is crossed off;
   - a new case avoids the treasures, thieves and starting cities of the last few cases (brief 12: no repeats).
2. **Race mode** (new): a computer rival or 2 to 4 people on one device, on the same trail (DESIGN.md).
3. **Dependencies replaced** (npm is not reachable here, and the shelf ships static files):
   - `motion`: listed in package.json but never imported; dropped. The fade and pop animations it might have
     served are small CSS keyframes in `src/index.css`.
   - `lucide-react`: replaced by `src/ui/icons.tsx`, 63 Lucide icons as inline SVG, taken from the Lucide repository
     on GitHub (ISC licence, `licenses/lucide-ISC.txt`).
   - `canvas-confetti`: replaced by `src/ui/confetti.ts`, a 40-line canvas burst in the game's colours.
   - Vite and `@tailwindcss/vite`: replaced by `build.sh` (esbuild and the Tailwind v4 standalone CLI).
   - Google Fonts (Chakra Petch, Fira Code, Outfit, Special Elite): replaced by bundled Outfit, DM Serif Display
     and Special Elite (`fonts/`), so nothing is fetched.
4. **No outside URLs.** The investigation cards had a "Search Google" link (an outside link from a family screen);
   it is replaced by the in-game **Atlas** (Notes tab): a page for every city and a topic page for every name in the
   clues, searchable, and every clue has three teaching **hints** (see "Teaching hints"). The five pictures in `src/assets/images/`
   (detective desk, travel, vault, "master thief", world panorama) were AI-generated in AI Studio with no clear
   licence; one showed a brand-name typewriter, a cigar and a glass of whiskey. They are not used: every picture is
   now drawn in code (see "Pictures").
5. **No AI calls.** `metadata.json` listed `MAJOR_CAPABILITY_SERVER_SIDE_GEMINI_API`, but no file ever called it
   (no Gemini or Google AI package, no `fetch`, no API key). It is not part of the shelf build.
6. **The look**, redone to the shelf's design guide and brief 12: the near-black-and-neon terminal style (monospace
   everywhere, tracked capitals, glow) became a detective's desk at night (ink blue, case-file paper, brass, red
   wax), with a real map, title art, skylines, suspect sketches and treasure plates (DESIGN.md, Art direction).
   The screens were rebuilt for phones first: map on top, one tab at a time, tabs at the bottom; side by side in
   landscape and on desktop. Every tap target is 44 px or more and no text is smaller than 13 px.
7. **The game explains itself:** the 💡 line, a 7-step tour, How to play, Hint and Atlas on every clue, a flight
   confirm sheet with your clues, a raid checklist, plain words throughout.
8. **Shelf kit:** save after every move (`GameSave.saveLocal`) and `GameSave.autosave`, Continue card and
   `?resume=1`, ⏸ Pause with Resume / Save and quit, Save and quit and End this case in the menu, a question before
   a new case replaces a saved one, the result posted once per case (`arcade:result`), the back link on the shelf.
   The game shows its own small "Saved" mark on the Pause button (`GameSave.tick = false`), so the kit's pill never
   covers the city name.

## Names (trademark clean-up)

The AI Studio build used a few names from the Carmen Sandiego franchise and real organisations. Renamed:

| Was | Now | Why |
|---|---|---|
| Suspect "Carmen Vega" | **Marisol Vega** | Carmen Sandiego |
| "Crime Computer" (the warrant screen) | **Warrant tab / Suspect finder** | the franchise's own term |
| "Rookie Gumshoe" and "Master Sleuth of Antiquity" (ranks) | **Rookie Tracker**, **Master Tracker of Antiquity** | the franchise's rank names (Gumshoe, Super Sleuth) |
| "Chief Inspector Sterling" (the boss who sends the case) | **Director Imogen Hale** | the franchise's "Chief"; also clashed with suspect Lady Genevieve Sterling |
| G.L.O.B.E. (the agency) | **The Compass Bureau** | close to a real education programme's name |
| "Interpol" warrants, "Interpol database" | **Bureau warrant** | a real organisation |
| "The Desert Fox" (alias) | **The Dune Wanderer** | a real WWII general's nickname |
| Witness titles on the wrong jobs ("Inspector" as an antiques dealer) | plain names | it read oddly |
| Bios naming real institutions and products (Vatican Secret Archives, Peking University, La Scala, Vienna State Opera, Toyota 2000GT, Catalina flying boat, "Olympic sabre medalist") | generic words ("a great Roman library", "a 1960s sports coupe", "a vintage flying boat", "a national sabre champion"...) | no real institutions or trademarks tied to thieves |
| "Royal Geographical Society" (a witness site) | **Map Society** | a real society |
| Keyword "55 Days at Peking" | "Siege of the Legations 1900" | a film title |

`tests/facts.js` fails if any of these comes back in the source or the built files.

## Fact check (Dec 12, 2026)

Every clue, hint, city, treasure and reference entry was read against the record. Corrected:

- **Cairo:** the Mosque of Ibn Tulun has one (spiral) minaret, not "great minarets"; the Ain Jalut clue now points to
  the Mamluk capital (the battle was in Palestine, near Jerusalem, a possible wrong option).
- **Athens:** the caryatids were credited to Mnesicles and Callicrates (unknown, and the Erechtheion's architect is
  uncertain): now "the Porch of the Caryatids on the Erechtheion"; the Long Walls date to the 400s BCE (not "built by
  Themistocles").
- **Rome:** Constantine "is said to have seen" the Chi-Rho; the Pantheon clue now says what is certain (largest
  unreinforced concrete dome, open oculus), not "9 meters".
- **Istanbul:** not "the only city" on two continents; the hyperpyron's "twin crowns" were invented (first struck
  under Alexios I Komnenos in 1092).
- **Cusco:** the 1536 siege was of Cusco, fought at Sacsayhuamán; "airfield 3,400 m up" became "a city".
- **Samarkand:** Ulugh Beg's sextant dates to the 1420s; his year was off by about a minute, not "25 seconds"; the
  Zeravshan does not flow to Tashkent; the Gur-e-Amir curse is now told as a legend.
- **Mexico City:** sinks several centimetres a year, not "millimetres".
- **Baghdad:** the "river ran black with ink" is a legend; a riverboat can't sail "through" a street.
- **London:** sovereigns did not exist in Newton's time (guineas); no "Newton mintmark"; the White Tower was begun
  about 1078.
- **Paris:** Louis XIV's gold coin is the louis d'or (the écu was silver); the bells story is "the story goes".
- **Vienna:** the Kaisergruft holds 145 Habsburg family members, not "145 monarchs"; the Ringstraße decree was 1857.
- **Timbuktu:** Mansa Musa is "often called" the richest person in history.
- **Edinburgh:** the Stone of Scone left Edinburgh Castle for Perth in 2024: the clue is now the Honours of Scotland.
- **Marrakech:** El Badi was paid for "partly" with Songhai gold; the clue no longer names Seville (a likely wrong
  option).
- **Angkor:** "more than 200" Bayon faces (counts differ); the Tonlé Sap's river reverses, not the lake.
- **St. Petersburg:** the Winter Palace is green and white.
- **Havana:** the pieces-of-eight clue fitted Seville and Cartagena too: replaced with El Templete (1519).
- **Addis Ababa:** the Aksum obelisk clue was about a city 600 km away: replaced with Addis Ababa's founding (1886,
  Menelik II and Taytu); the city is no longer called "Addis Ababa (Aksum)"; "Amman / Petra" is now Petra.
- **Varanasi:** the year of the Buddha's first sermon is not known ("528 BCE" removed).
- **Berlin:** no "plane every 90 seconds"; the hint no longer names Pariser Platz (it contained "Paris").
- **Seoul:** Admiral Yi's clue now ties to Seoul (his statue in Gwanghwamun Plaza).
- **Bangkok:** Wat Arun's height varies by source (66.8 to 86 m): the number is gone.
- **Treasures:** the Rosetta Stone was found near Rashid, not Alexandria; the Great Bell is not "twelve times the
  Liberty Bell" (it would be over 300 times); the Codex Gigas weighs 75 kilograms, not pounds; the Peacock Throne
  is lost (not in Tehran); the Kusanagi entry described a mirror; the Toledo astrolabe's "24 star pointers" and
  latitudes were unsupported; Olmec jade is not "exclusively" from the Motagua; the Sun Stone was found while the
  Zócalo was being repaved; the Borgia map is on one metal plate; the Amber Room was made 1701 to 1709.
- **Reference entries:** Mansa Musa's caravan numbers, the Inca stones ("green diorite"), Hagia Sophia's
  "pioneering" pendentives, pieces of eight, the Tonlé Sap figure and the Cartagena numbers were softened to what
  sources agree on.
- **Footer claims** ("50+ artifacts", "40+ destinations") were wrong (33 and 35) and are gone.

`tests/facts.js` also checks that no clue names another game city or its landmarks, so a wrong flight option can
never fit the clue.

## Teaching hints (Dec 12, 2026)

Andy, Dec 12: "When I click a clue, it tells me the city ... make it give clues about the city, but never say its
name." Every clue now has three hints, opened one at a time (Hint, then More): **1, where to look** (the continent or
region and a geography feature: a river, coast, sea, mountains, latitude), **2, narrower** (the country and a fact
that sets the city apart, including from another game city in the same country: Rome's Tiber and Venice's lagoon,
Delhi's Yamuna and Varanasi's Ganges, Xi'an's Shaanxi and "Beijing is the capital today", England and Scotland),
**3, why it fits** (the fact behind the clue). No hint names the city: the player makes the last match with the map and
the flight list. A witness's name chips now open an Atlas **topic page** (153 of them: the battle, the river, the
ruler), never a city page, and no topic page names a game city. 16 clue texts that gave the city away by name or a
near-name were rewritten ("Siege of Cusco", "Battle of Vienna", "Battle of Havana", "Bahia de la
Habana", "Defenestration of Prague", "Anglo-Zanzibar War", "Zanzibar Channel", "Battle of Cartagena de Indias",
"Jerusalem the Holy", "Arabia Petraea", "Kingdom of Kashi", "Heian-kyō", "Hanyang", "Venetian" twice, "Owl of Athena").
Each city lists its other names (`altNames`: Constantinople, Leningrad, Tenochtitlan, Chang'an, Peking...), and
`tests/facts.js` fails if a clue, a hint or a topic its chips open uses the city's name or any of them, if hint 1
names the country or misses the region, if hint 2 misses the country or the same-country word, or if a chip opens
anything but its own topic page. `tests/hints-play.js` plays a Rookie case on both phone sizes using only the hints
and the Atlas.

**Hints cost hours** (Andy, Dec 12, 2026, 09:57: "take an hour away for every hint they use in the game ...
cumulative ... so 1 hour, then 2, then 3"). Every hint step a detective opens (Hint 1 and each More) costs case-clock
hours: the first of the case 1 hour, the next 2, then 3, across every clue and city. A step paid for is free to read
again (hide and show, or after a reload). It is an engine action (`{t:'hint', clue, tier}`; `hintCost`, `hintPaid`,
`player.hints`, `player.hintHours`), so it saves, replays, counts in the race order ("whoever has used the fewest
hours moves next") and can run the clock out (then the case is lost, and the result says how many hours hints cost).
In a race each detective has their own count. The buttons show the price before the tap ("Hint (costs 1 hour)",
"More: the country (costs 2 hours)"), the clock shows "−2 h" after paying, and the result lists "Hints used: 3 (6
hours)". A computer detective opens hints only when it can read none of its clues, at most 2 a case (one rescue:
Hint 1, then the country), and only with 12 hours to spare. `tests/hint-cost.js` checks the prices, no double charge,
the order, the saved count, running out of time on a hint, per-seat counts and that a rival's view hides which clues
were hinted.

## Pictures and other assets

| What | Source | Licence |
|---|---|---|
| Coastlines, lakes, rivers, borders (`src/data/geo.ts`) | Natural Earth 1:50m, via github.com/nvkelso/natural-earth-vector | public domain (`licenses/NaturalEarth-public-domain.md`) |
| Icons (`src/ui/icons.tsx`) | Lucide, github.com/lucide-icons/lucide | ISC (`licenses/lucide-ISC.txt`) |
| Outfit, DM Serif Display (`fonts/`) | Google Fonts repository on GitHub | SIL Open Font License 1.1 (`licenses/`) |
| Special Elite (`fonts/`) | Google Fonts repository on GitHub | Apache 2.0 (`licenses/SpecialElite-Apache-2.0.txt`) |
| React 19 (inside `app.js`) | react, react-dom | MIT (notice kept at the end of `app.js`) |
| Every picture: title scene, cover, map styling, 35 skylines, 16 suspect sketches, treasures, plane, arrest | drawn in code for this game | Andy Mattick's |

No pictures are fetched from anywhere. Wikimedia Commons (for public-domain photos) could not be reached from this machine, so every picture is drawn in code, which also keeps one look across the game.

## Tests

```
sh build.sh                                        # build first
node tests/sim.js 1000                             # 1,000 all-bot cases (solo and races): 0 rule errors, balance numbers
node tests/nopeek.js                               # bots decide from their own view only
node tests/facts.js                                # the content checks (above), hints and Atlas chips included
node tests/hint-cost.js                            # hint prices 1, 2, 3..., no double charge, saved count, races
node tests/variety.js                              # 50 cases in a row: no repeats back to back
node tests/explain.js                              # 💡 advice, checklist, tour (no browser)
sh tests/run-browser.sh                            # all browser tests below, one after another (about 15 min)
NODE_PATH=$(npm root -g) node tests/full-case.js   # a whole case on a phone, title to arrest
NODE_PATH=$(npm root -g) node tests/smoke.js       # 390x664, 844x390, 1280x800: every screen, tap targets, text size
NODE_PATH=$(npm root -g) node tests/save-test.js   # reload + Continue, ?resume=1, killed page, pause, End this case
NODE_PATH=$(npm root -g) node tests/pacing-test.js # bot beats, Skip, Fast bots, pause stops the bot
NODE_PATH=$(npm root -g) node tests/race-test.js   # pass and play and vs computer, to the end; result posted once
NODE_PATH=$(npm root -g) node tests/ux.js          # tour, 💡 line, clock beat, raid checklist
NODE_PATH=$(npm root -g) node tests/hints-play.js  # a Rookie case on 390x664 and 844x390 using only the (paid) hints and the Atlas
NODE_PATH=$(npm root -g) node tests/make-cover.js  # remakes cover.jpg
node /home/claude/shelf-repo/pipeline/checks/run-all.mjs .
```

Results (Dec 12, 2026) are in `SHELF-ENTRY.md`. Screenshots go to `tests/shots/`.

## Left for next week

- Online race rooms (net.js): the engine is ready (pure, turn-based); needs the room code, a two-tab test, and
  hidden notes kept per device.
- The race gives the detective drawn to go first a small edge (53% in 2-player bot races): a fairer tie-break
  could be tried.
- Some trails cross oceans (the Americas have 4 of the 35 cities), so a few flights are long; more cities in the
  Americas, Africa and Oceania would make cases there feel as tight as Europe's.
- A fresh-eyes playtest by a new agent (pipeline stage 7) and a fresh graphics reviewer (stage 5) have not been run.
