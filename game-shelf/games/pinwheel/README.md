# Pinwheel Fun Center (working title)

A proof-of-concept management sim: start with a couple of bowling lanes, grow into a full family fun center with arcade cabinets, bumper cars and laser tag. Guests have needs (fun, hunger, bladder), attractions wear out and break, litter piles up, and five goal stars unlock 25+ attractions, shops and staff, and random chaos (birthday parties, food fights, pigeons, blackouts, inspectors) keeps you busy. Lanes play real ten-pin games with live scoreboards.

Built to be prepped for Steam now and ported to Unity later.

## Run it

**Fastest (no install):** serve the folder and open `index.html` in Chrome or Edge (`python3 -m http.server` in the parent folder, then `http://localhost:8000/pinwheel/`). It also runs on Andy's Game Shelf (see SHELF-ENTRY.md).

**Desktop wrapper (what Steam would ship):**
```
npm install
npm start
```

**Tests (no install needed, plain Node 18+):**
```
npm test               # rules, sims, campaign, explain-itself, content, all-bot soak of every map (about 2 minutes)
npm run test:browser   # real Chrome (Playwright): smoke, ux (tour, advice, hover, checklists, phone), save/continue
npm run campaign       # every campaign map played to the end by the scripted player, 3 seeds (slow: run in the background)
npm run check:assets   # validates Steam art in steam/assets/
```

## What's in it
- 27 attractions, amenities and decor across 5 stars (the Escape Room and Roller Rink join VR at 4 stars); land expansion in 5 steps (48x32 floor)
- Guests: kids, teens, league bowlers, VIPs, plus families/couples/friend groups that move together
- Staff as people: pick from 3 candidates per role, skills 1-5, quirks, morale, training, raises; they quit if unpaid
- Tournaments you host (D > League), seasons every 7 days, 40+ random chaos events (bears, ghost lanes, wizard-mode lanes, disco fever, raccoons, staff feuds and romances...)
- Gear and stock: ball weights/racks/returns, shoe sizes, snack menu, with a Data screen (demand vs stock, trends, heatmap) and automation rules
- Arcade tickets and a Prize Counter you stock from Data > Prizes; 12 named regulars with their own quirks, guest personality traits, and a live guest review feed
- Coach Spare, a short tutorial; 3 save slots + autosave; rebindable keys; colour-blind palette, larger text and reduce-motion options
- Campaign: 18 maps in 5 chapters (about 780 in-game days at the day limits; the scripted player finishes it in about 530, roughly 10-15 hours at normal speed): Grand Opening, Family Business, Open for Business, MegaBowl Rising, Franchise Fever. Each map has its own start layout, rules (rival, wage/price squeezes, inspector rating floor, failed-contract limit), 3 medal thresholds and story beats (intro, mid-map days, epilogue) with Coach Spare, Big Lou, Pia, Inspector Crumb and the rival CEO Chet Megabuck. Maps unlock in order, chapters need medal points (gold 3, silver 2, bronze 1) and the finale "The MegaBowl Showdown" needs 26. "Open all maps" in the Campaign screen skips the gating. Progress is stored via `Platform.loadCampaign/saveCampaign`. Plus Sandbox.
- Campaign objectives teach the whole feature set: menu variety (Pizza Panic), prizes (Ticket Town), staff skill (Staff Meeting), regulars (Cheers & Gutters), tournaments, contracts and five-star events, and beating Big Lou

## How to play
Pick an item on the left, click the floor to build. Guests pay per play; keep them fed, relieved and entertained to raise your rating and earn stars. Click anything to inspect it (lanes show a live scoreboard; sliders set prices). Keys: `M` move, `Space` pause, `1/2/3` speed, `Esc` menu, `Delete` sell, `R` repair.

## Layout
```
index.html, styles.css     UI shell
src/scoring.js             pure bowling rules              (tested)
src/sim.js                 all game logic, no DOM          (tested)
src/clay.js                claymation drawing kit (lanes, pins, balls, people, stop-motion jitter)
src/game.js                canvas renderer, input, HUD
src/audio.js               procedural sound + generative music (Web Audio, no files)  (tested)
src/platform.js            browser vs Steam services
src/modes.js               replay value: sandbox, daily/weekly, random towns, mutators, franchise, VIP/chain contracts (tested)
main.js, preload.js        Electron + Steamworks (untested: see docs/STEAM_CHECKLIST.md)
steam/                     SteamPipe template, achievements, store page draft, asset drop folder
tools/check-steam-assets.js
docs/STEAM_CHECKLIST.md    requirements, status, honest gaps, timeline
docs/UNITY_PORT.md         how each piece maps to Unity
tests/
```

## Status
See `docs/STEAM_CHECKLIST.md` for what's done, what you must do, and known gaps (notably: the Electron/Steam layer hasn't been run). The Dec 2026 pass (pipeline gates, graphics review, explain-itself, fresh-eyes playtest, shelf version, campaign tuning and new content) is described at the end of this file.

## Sound & music (src/audio.js)
There are no audio files: every effect and every note is synthesized at runtime with Web Audio (oscillators, filtered noise, envelopes, and delay-based reverb instead of convolution). `sfx(name, opts)` is the one call the game uses; `opts.x/y` (tiles) pan and attenuate the sound relative to the camera. Effects cover pin crashes (multi-hit wood scatter, scaled by pins knocked), ball roll, ball return, gutter, strike/spare stingers with a crowd cheer, arcade/pinball/claw/bumper/laser/air-hockey/photo-booth/mini-golf/ball-pit/soda/sizzle one-shots, coin, ticket printer, prize bell, cash register, phone, confetti pop, UI, build/sell and alerts. Each play is lightly randomized; polyphony and repeats are capped.

Music is generated, not looped: a small sequencer (bass, chords, melody, drums, swing, seeded variation per day and per 8-bar cycle) plays seven moods: title, day (bouncy retro-surf/lounge), rush (busy, faster), evening, tournament, disco, and calm (pause menu / day report). The mood follows game state (time of day, guest count, tournament, disco event, menus) with dwell time and hysteresis so it never flaps; the season changes key, tempo and flavour (winter adds sparkle bells). Moods crossfade at bar lines and music ducks under big stingers.

Settings: Master, Music, Sound effects and Mute are saved with the other settings (`volume`, `musicVolume`, `sfxVolume`, `muted`). Audio starts on the first click/keypress (browser autoplay rules) and pauses while the window is hidden. Without `AudioContext` (headless tests) everything is a silent no-op.

`tests/audio.test.js` covers the pure logic (score generation, mood mapping, spatial mixing, polyphony, scheduler) and drives the engine against a strict fake context that rejects NaN or illegal ramps.

## Contracts & bookings

From 1 star the phone rings with bookings: Playdates, Birthday Parties, League Nights, Corporate Outings, Field Trips, Weddings and Lane Reservations. Open **Contracts**, pick a request, and click a free Afternoon/Evening slot on the calendar. Each one lists exact requirements (lanes, party room, arcades, ball weights, shoe sizes, menu items). Attractions are blocked off ("RESERVED") before the event so walk-ins can't use them. Miss a requirement and the booking fails: deposit and a penalty are lost, plus reputation. A Booking Assistant (staff) fills the calendar automatically. The **Booked Solid** campaign map fails if you fail three events.

Extra variety (src/modes.js): **VIP clients** (from 2 stars; pay 1.5x+) add demands such as a specific lane (counted left to right) in good repair, a requested snack on the menu, or "quiet please" (noisy attractions are blocked off for the event). **Contract chains** show as "(1/3)": finish one without a poor grade and a bigger follow-up from the same client arrives; finishing the series pays a loyalty bonus. **Seasonal specials** (Spring Fling, Summer Camp, Harvest Night, Holiday Party) are limited-time, pay more and want a seasonal menu item. Your **reputation tier** (Unknown Venue up to Legendary Venue; good events raise it, failures cut it) improves pay, the number of requests and VIP frequency; it is shown at the top of the Contracts tab.

## Play Modes & replay value (src/modes.js)
Title screen: **Play Modes** and a Daily Challenge card. Everything is local, with no network; all choices are seeded and reproducible.
- **Daily / Weekly Challenge**: the date (`YYYY-MM-DD`, ISO week) seeds the town, start layout and mutators, so everyone gets the same one. Daily is 14 days with one mutator, Weekly is 28 days with two. Score = cash + half the building value + 1,000 per star earned + 30 per rating point + 120 per contract + guests served, times a mutator bonus (harder twists score more). The best score per challenge, your recent runs and a trophy per completed challenge are kept on this machine (Leaderboard & Trophy Room).
- **Random Town**: a seed code like `K7M-3QX-H` (last letter E/N/H/B = difficulty) picks an archetype layout, a goal set, a day limit and 0-2 mutators. Free text also works ("my cool town" is turned into a code). Re-roll, preview, copy, and replay failed seeds. Wins pay franchise points and a medal trophy.
- **Sandbox**: starting cash, everything unlocked, guest rate, disasters on/off, no-fail, contracts and an optional mutator. Does not touch points or the leaderboard.
- **Mutators** (data in `MUTATORS`): Pizza Tax, Haunted Alley, Teen Takeover, Everyone Is A Cheapskate, Ball Shortage, Rent Hike, Rainy Season, Pigeon Plague, Boom Town, Gold Rush, Contractor's Cousin, VIP Season. They merge into `s.mods` (multipliers or additive) plus tiny `Sim.hooks` (guest spawn, snack sale, chaos event, daily tick). Used by Daily/Weekly/Random/Sandbox/Franchise.
- **Franchise (New Game+)**: unlocked by earning 5 stars in a normal game or finishing every campaign map. Replay a campaign map at level 1-3 (building +8%/level, wages +12%/level, guests -4%/level, up to 2 mutators). A win pays 4/6/8 franchise points and a trophy. Spend points on permanent starting perks (Seed Money, Good Reputation, Stocked Backroom, Loyal Janitor, Phone Book, Bigger Lot) that apply to Franchise and Random Town runs (not Daily/Weekly, so those stay fair). Progress is stored with `Platform.loadProgress/saveProgress` (localStorage key `pinwheel_progress_v1`; for Steam Cloud also sync that key or move it to a file in main.js).
- Sim extension points: `Sim.hooks` (`guest, snack, chaos, tick, endDay, progress, offer, offerCap, reqLabel, reqHave, reserve, contractEnd`). All are optional; the sim runs identically without src/modes.js.
Tests: `tests/modes.test.js` (sim) and the replay section of `tests/smoke.test.js` (UI).

## Sponsors

From 2 stars, advertisers offer to pay you to put their logo on your walls. Each offer shows a **signing bonus** and a **catch** that changes how you run the business: remove every arcade game, close early (or all day) on certain weekdays, serve only pizza, keep a Mascot in a foam costume, hold prices under $3, own at most N lanes, and more. Obey the catch and you are paid every day (plus a loyalty bonus for zero strikes); breach it twice and you repay the signing bonus plus a fee.

Every deal also has **fine print** that arrives the day after you sign and spells out how you *lose* the contract instantly: a pigeon spotted indoors, a 1-star review, a staff member quitting, litter or queues hitting a limit, a broken attraction at closing, rating or cash dropping too low, too few guests at 4 PM, signing a rival, or handing out a prize. Hire a **Lawyer** (Staff tab, 2 stars) and the fine print is shown on every offer *before* you sign, rated mild, fair or nasty. Two deals at once, and each active sponsor brings a few extra guests. See the Sponsors tab in the Data screen (code: the sponsors block in `src/sim.js`: `CATCHES`, `FINE`, `SPONSORS`).


### Sponsors: standing offers, renewals and the juggling map
Sponsor offers wait on the board for ~10 days. A finished deal returns as a renewal (same catch and fine print, smaller signing bonus, +10% daily if you never slipped); drop it for free or renew. The 'Brought To You By' scenario (Chapter 3) gives five sponsor slots: hold four at once, earn $5,000 in sponsor money, and don't lose more than three deals.

## Dec 2026 pass: pipeline, graphics, explain-itself, playtest, shelf, campaign

Done in one pass following the shelf pipeline (`shelf-repo/pipeline/`, stages 3 to 8 and 10).

### Pipeline gates and the engine API
- `api.js` is the standard engine API (also at `shelf-repo/pipeline/adapters/pinwheel.api.js`). One "game" is a campaign
  map (`newGame(seed)` picks it) played by the scripted competent player `src/autoplay.js`. Actions are plain JSON
  (`run`, `place`, `hire`, `price`, `ball`, `shoe`, `menu`, `prize`, `auto`, `repair`, `train`, `raise`, `tourney`,
  `owner`, `book`, `sign`, `sell`); `content()` returns the data tables for Unity.
- The sim was already pure and seeded. The unity check now proves it: replays from seed plus actions are exact, a JSON
  save half way carries on exactly, no `Math.random`/`Date.now` in the rules, bots are deterministic and never read the
  generator. Two small fixes: `Sim.playOwnerMatch` (Beat the Owner without the mini-game, from the sim's own generator)
  and a fixed money format in `clarity.js` (no `toLocaleString` in anything the engine loads).
- Golden replays: `unity/golden/` (three whole campaign runs with checkpoints); `tests/golden.js` replays them.
- `node ../shelf-repo/pipeline/checks/run-all.mjs .`: unity PASS, kit PASS, explain PASS, pacing WARN (no bots to pace:
  it is a real-time sim with pause and speed buttons), tests WARN (no two-tab online test: there is no online play).

### Graphics review (real Chrome, `tests/shots.js`)
Screens at 1280x800, 1920x1080, 390x844 and 844x390. Fixed what looked broken or cheap, keeping the clay look:
- **Phones showed no floor at all** (both panels squeezed the canvas to nothing). New compact layout for phones, small
  windows and portrait tablets: the floor gets the screen, the build list and goals/inspector slide in from a two-button
  dock, the top bar is icons and numbers, one finger drags the view and two fingers pinch, tap targets are 40 px+.
- Locked build items printed "Locked (1★)" over the item name: now a short lock badge, and the hover card lists what the
  star still needs.
- Campaign, Play Modes and staff rows were squeezed into three columns with an empty icon gap: now name and price on one
  line, the description below.
- The Top 10 board on the back wall was a big empty slate ("6. ---" ... "10. ---"): now only as tall as its scores.
- The first New Game opened a wall of rules: now a three-line welcome, and Coach Spare teaches on the floor.
- The day chip lost its number on phones; fixed. Two new clay pieces for the new attractions (Escape Room, Roller Rink).

### The game explains itself (`src/clarity.js`, `tests/explain.js`, `tests/ux.js`)
- **Tour:** Coach Spare's steps now light up the button to press (on a phone, the Build or Goals drawer first), start in
  the first campaign map too, and teach a second lane and a Ball Return instead of an early hire.
- **💡 advice line:** the Coach Spare card. It never offers "Pick it up" for something the till cannot pay for (it says
  how much is missing), only pushes a daily wage when a day's profit covers it, raises prices in one click to a sensible
  level, and in a quiet stretch suggests a new kind of attraction (more kinds of fun bring more guests).
- **Hover cards and intents:** hover anything on the floor: attractions show price, players, queue and earnings; guests
  say what they are doing and what they want next ("Next: wants food soon, has 120 tickets for the Prize Counter").
- **Checklists:** locked build items (the star's goals with ✓/✗ and numbers), locked campaign maps (medal points,
  previous map, chapter progress), Franchise mode, and the blocked Host tournament and Beat the Owner buttons.
- **Money you can see move:** a red "-$700" rises where you build or repair, green "+$8" where guests pay, and the cash
  chip pops or dips.
- **Less clutter:** the "Next goal" pill only shows when the Goals panel is folded; the advice card fades and lets clicks
  through while you place something; attractions and amenities drop the build tool after one (Shift keeps it).

### Fresh-eyes playtest
See `tests/shots/fresh-eyes-2026-12-02.md` (first two maps played through the real UI by `tests/playtest.js`).

### On the Game Shelf
See `SHELF-ENTRY.md`. Shelf id `pinwheel`, prefix `pw`, single-player, `save.js` Continue card and pause sheet,
`cover.jpg` from a real render.

### Campaign numbers (scripted competent player, 3 seeds a map)
`npm run campaign` (`tools/campaign-report.js`). The player (`src/autoplay.js`) reads only what the screen shows: it
builds toward the map's and the next star's goals, keeps amenities and staff in step with the crowd, prices busy
attractions up to about 1.5x, saves when a map wants a cash pile, books contracts it can host, signs sponsors whose catch
it can keep (fine print only once a Lawyer shows it). "Before" is the same player on the original numbers.

| Map | Before: won, medals, median day (limit) | After |
|---|---|---|
| Pinwheel Lanes | 3/3, S1 B2, day 29 (35) | 3/3, S3, day 25 (40) |
| Rust Belt Rescue | 0/3 (cash short), (30) | 3/3, G1 S1 B1, day 25 (32) |
| Pizza Panic | 2/3, S1 B1, day 33 (36) | 3/3, S1 B2, day 33 (38) |
| Birthday Capital | 1/3 (parties only came by luck), (35) | 3/3, G1 S1 B1, day 21 (35) |
| Lakeview Resort | 0/3 (cash short, no room for laser tag), (40) | 3/3, B3, day 43 (48) |
| Ticket Town | 3/3, G3, day 17 (38) | 3/3, G3, day 20 (38) |
| Championship Town | 2/3, B2, day 43 (45) | 3/3, S1 B2, day 39 (45) |
| Booked Solid | 2/3, S1 B1, day 33 (40) | 0/3 (see Left for next week) |
| Brought To You By | 3/3, G2 B1, day 21 (42) | 2/3, G1 S1, day 27 (42) |
| Staff Meeting | 0/3 (cash short), (40) | 3/3, S3, day 32 (44) |
| Cheers & Gutters | 3/3, G2 S1, day 21 (40) | 3/3, G2 S1, day 23 (40) |
| Across the Street | 3/3, G3, day 14 (42) | 3/3, G3, day 15 (42) |
| Inspection Day | 1/3, B1, day 31 (36) | 3/3, S2 B1, day 30 (36) |
| Roller Revival (new) | - | 3/3, G1 S1 B1, day 36 (48) |
| Penny Pinchers | 0/3 (cash and profit short), (55) | 3/3, S3, day 37 (55) |
| Franchise: Location One | 2/3, B2, day 48 (50) | 2/3, S1 B1, day 47 (50) |
| Franchise: Location Two | 0/3 (star 5 needed $48,000 of land), (55) | 3/3, G3, day 21 (now 50) |
| The MegaBowl Showdown | 0/3, (60) | 1/3, G1, day 17 (60) |

Wins: 25 of 51 before, 47 of 54 after. Where it spiked or stalled before: every map with a cash pile (the economy
netted about $0 a day on the first lot), Birthday Capital (parties were random events only), Lakeview Resort (no room
for laser tag), Franchise Two and the finale (star 5 needed land size 5, $30,000 more). Where it was flat: Ticket Town
and Across the Street were won by day 14-17 (targets raised; still quick for the bot).

What changed: the economy (land capacity, upkeep, star 5 land), start cash 3,000, booked Birthday Parties count as
parties and Birthday Capital favours them, and per-map targets, day limits and medals (`SCENARIOS` in `src/sim.js`,
each change commented in this README's history and in the playtest notes). After the measured run, Booked Solid allows
two failed bookings (was one) and Franchise Two's medals were tightened to 24/34/50.

### New content (each with a test in `tests/content.test.js`)
- **Escape Room** (4 stars): five players, groups love it, too scary for little kids; **Roller Rink** (4 stars): eight
  skaters, families and teens. Both drawn in clay (`src/clay.js`), with hover cards, icons, sounds and build tips.
  Four stars used to open only the VR Arena.
- **Events for big centers:** Skate party (a prepaid crowd for the rink), Escape Room record (rating up, more guests),
  Tour bus (4 stars: tourists with bigger wallets).
- **Roller Revival**, a new chapter 4 map with its own story: bring back Rollerton's rink, add an Escape Room, earn two
  Escape Room records, rating 74 and 450 guests.
- Booked Birthday Parties count toward "parties hosted"; a map can favour one kind of booking (Birthday Capital).

### Left for next week
- **Booked Solid with the scripted player:** 0 of 3 after (2 of 3 before). The player's booking logic is the weak link
  (it fails a third booking or books nothing on some seeds); a person reading the requirement list does better. Needs a
  human playtest before its numbers change again.
- **The MegaBowl Showdown:** 1 of 3 for the bot; two seeds fail on day 6-7 from early failed bookings. Same cause.
- **Ticket Town and Across the Street** are still quick (gold by day 15-20 of 38-42).
- **Price demand is soft:** about 1.5x the usual price costs almost no guests (they only grumble past 1.8x). A softer
  curve would make prices a real choice; it changes every map, so it needs a fresh tuning run.
- **A real fresh reviewer and Andy** should play map 1 by hand (the playtest here was a scripted first-timer).
- **Pacing check** stays WARN (no bots to pace) and **tests** WARN (no online play): both by design.
- `add-game.sh` does not add the score-pad script for this game (its UI script is `src/ui.js`); see SHELF-ENTRY.md.


## 3D view (try it)

Settings > "3D view (try it)", or the **3D** button under the zoom buttons, draws the same game in 3D with
[Babylon.js](https://www.babylonjs.com/) 9.38.1 (`src/babylon.js`, Apache License 2.0, free for commercial use). Only the
drawing changes: `src/view3d.js` builds the floor, walls, clay plinths with each piece's clay art on top, and the guests and
staff as clay figures; `game.js` keeps every rule, the input and the panels, and draws the ghost, badges, bubbles and floaters
over the 3D floor at the spots `View3D.project` gives it. Babylon (about 9 MB, 2 MB gzipped) loads only when 3D is switched
on. Test: `tests/view3d.js` (desktop, phone portrait and landscape).

## Lanes for groups, Ball Returns, Lane Tables and Servers (Dec 4, 2026)

- **Up to 4 bowlers per lane.** The guest who starts a game brings up to three more from the lane's queue; they take
  turns frame by frame (the overhead monitor and the Data screen show who's up), everyone pays and gets their own score.
  A game lasts about 1.6x as long for two and 2.8x for four. A booking's prep wraps up a group game already on its lanes.
- **Ball Returns matter.** Between throws the bowler walks to the ball return, picks the ball up and walks back. A covered
  lane (each Ball Return covers 2 lanes, a Ball Runner 3 to 5) has the ball waiting: games run 12% quicker and guests are
  happier. An uncovered lane's bowler stands at the hood waiting: games run 45% slower.
- **Lane Table** (Amenities, $220, 2x1): put it within 2 tiles of a lane's door. Bowlers waiting their turn sit on its
  stools (comfier games).
- **Server** (Staff, 1 star, $35/day): with a Lane Table and a food counter, hungry bowlers order at the table and the
  Server carries it from the nearest Snack Bar or Pizza Counter (paid at that counter's price, a "Table service!" review).
- Coach Spare suggests a table when groups bowl, then a Server.

Campaign after these changes (scripted player, 3 seeds per map): 47 of 54 runs won, as before. Weak spots to playtest:
Booked Solid 1/3 and The MegaBowl Showdown 2/3 (better than before), Franchise Two 1/3 (worse: its two failures came on day 8
and 9, before its goals were in reach). Busier lanes also dirty rental shoes faster, so a Shoe Cleaner matters sooner.

## Dec 7, 2026: parties, the Front Desk, decline and chaos (Andy's brother's day-17 playtest)

"All it is is just money rolling in." This pass makes the player manage decline and chaos. The plan for what comes next
(more storeys, walls and rooms, staff shifts and more) is in **docs/GAMEPLAY-PLAN.md**. Defaults marked FLAG are for
Andy to tune; they are constants at the top of `src/sim.js`.

- **Parties.** Walk-ins arrive as parties (`PARTY_MIX`, FLAG: 15% solo, 35% pairs, 25% threes, 25% fours) in matching
  shirts; hovering a guest says "Party of 4 (family), lane 2" and selecting one rings the rest. A party checks in, takes
  one lane and bowls one game together, turn by turn; waiting members stand in a row behind the approach (or sit at a Lane
  Table). Strangers never join another party's game (the Dec 6 "gather and merge" is gone). After a game a party may move
  to any lane that is completely free.
- **The floor.** Only the owned plot (and the lobby from the door) is walkable: pathing, wandering, staff patrols and
  litter all stay on it. Land is cheaper (FLAG: $1,500 / $4,000 / $7,000 / $11,000, was $5,000 / $10,000 / $18,000 /
  $30,000), the next plot is outlined on the floor with EXPAND signs you can tap, and Coach Spare says when the floor is
  filling up. Why day 17 was still the first square: ~$200-400 net a day against $5,000, and no nudge unless a star goal
  named land.
- **The Front Desk** (`desk`, placed by the door in every game): every party checks in first. The check-in card (party,
  shoe sizes against stock, lanes with Coach Spare's ★ pick, Check in / Turn away / Later) takes about 3 seconds; out of a
  size means nearest size (a bit unhappy) or turn them away; parties queue at a velvet rope and leave after 60 s (FLAG).
  A **Desk Clerk** (from day 3 or 30 check-ins, FLAG; 6 s a party, FLAG) runs it; tap the desk to take over. Bookings
  check in quicker. With no human (bots, tests) the desk checks in by itself. The tour's second step is the first check-in.
- **Events change the place** (2D and 3D): birthday balloons, banner, bumpers (kids score better), cake table, kids in
  party hats, party music, confetti on strikes; league team banners and shirts, standings on the lane monitors, a trophy,
  a crowd for the last frames, and league bowlers who mind lane condition and ball weight; tournament, corporate, school,
  wedding and theme-night looks. Each event asks one thing (order the cake, oil the lanes...) with a 40 s deadline.
- **Decline and chaos** (`DECLINE`): buzz and novelty fade, old equipment wears faster and repairs stop short of new
  (Replace it), theft (balls, pins, shoes; shoe deposit, Ball Lockers, Security Cameras, Security now at 1 star),
  attractions left broken or filthy for two days CLOSE until restored, unhappy guests make more mess. Theme Night and
  Flyers at the desk lift buzz.
- **Prices matter** (`FAIR_PRICE`): past a guest's fair price they skip, leave sooner and review "Too expensive"; the
  price level moves arrivals; a Value chip sits in the top bar.
- **One set of ball numbers** (`Sim.ballReport`, `Clarity.ballLine`): Coach Spare and the Data screen show the same
  owned / out / stolen / wanted / missed numbers; misses count today and yesterday only. The old advice read lifetime
  misses, so it kept asking for 6 lb balls the racks already held.
- **Loud trouble**: thefts, breakdowns, closures, walkouts, spills, food fights and vandals each get a scene on the spot
  (a thief sneaks off with a ball), a sound, a toast with "Show me", and a "Trouble today" list in the goals panel.
- **Coupon days** (FLAG: 25% off games and shoes): scheduled at the desk; warned the day before and on the day; more,
  budget guests. MegaBowl (Chet Megabuck) runs its own and taunts you; he also gloats when you miss a goal.
- **Cosmic bowling** for the last part of every day (FLAG: from 86% of the day, +35% arrivals, +$1 a game): lights
  down, beams, glowing pins, a disco ball, disco music.
- **Free play goals**: a rotating goal every couple of days (`ROTATING_GOALS`, FLAG).

Tests: `tests/fixes.test.js` (23 tests, in `npm test`). Screenshots: `node tests/shots-dec7.js` writes
`tests/shots/pw-*.jpg` (desktop and phone, 2D and 3D for the first four). Golden replays re-exported.
