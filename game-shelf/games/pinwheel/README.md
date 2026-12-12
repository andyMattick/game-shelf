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
- Coach Spare, a short tutorial; 3 save slots + an autosave with 3 rolling backups (see Autosave below); rebindable keys; colour-blind palette, larger text and reduce-motion options
- Campaign: 18 maps in 5 chapters (Dec 9 2026 retune for the 24-minute day: gold on days 4-9 of a map, about 18 hours at 2x at gold pace (less with the fastest button), 174 in-game days at the day limits; see docs/GAMEPLAY-PLAN.md section 15): Grand Opening, Family Business, Open for Business, MegaBowl Rising, Franchise Fever. Each map has its own start layout, rules (rival, wage/price squeezes, inspector rating floor, failed-contract limit), 3 medal thresholds and story beats (intro, mid-map days, epilogue) with Coach Spare, Big Lou, Pia, Inspector Crumb and the rival CEO Chet Megabuck. Maps unlock in order, chapters need medal points (gold 3, silver 2, bronze 1) and the finale "The MegaBowl Showdown" needs 26. "Open all maps" in the Campaign screen skips the gating. Progress is stored via `Platform.loadCampaign/saveCampaign`. Plus Sandbox.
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

- **Shoes live at the Front Desk** (Andy: "you should have to have a counter"). Shoes are always needed: the desk is the
  shoe counter, hands them out at check-in, holds 16 pairs (`SHOES_AT_DESK`, FLAG) and sprays returned pairs clean, slowly
  (`DESK.spray`, 1 pair every 5 s, FLAG; a Sanitizer or a Shoe Cleaner keeps up with a crowd). The old Shoe Rental is now
  **Shoe Racks** (same id `shoes`, $300, no star needed): 16 more pairs, by the desk. Coach Spare explains shoes on the
  first days, and the first time a clerk can be hired says "Tired of checking every party in? Hire a Desk Clerk".
- **Marge** (Andy's brother's ball thief) and **her empire**, **her crew** and the player's **Pro Shop**: see
  docs/GAMEPLAY-PLAN.md section 1b. Data > Balls has the "Marge's empire" panel (timeline, crew with catch counts, Report
  her, Pro Shop stock). Screenshots `pw-marge-car`, `pw-marge-truck`, `pw-marge-shop`, `pw-proshop`.
- **Rule fixes found while tuning**: repairs (manual and Auto Repair, $75 each) now count in the day report (a map showed
  +$700 a day while Auto Repair spent it all); booked parties go to the front of the desk line (they missed their slot
  waiting behind walk-ins).

### Campaign tuning after the Dec 7 rules (scripted player, 3 seeds a map)

**The scripted player** (`src/autoplay.js`) now plays like an attentive person with the new rules:
- runs the desk itself (`s.humanDesk`, as in the real game), Coach Spare's lane, and hires a Desk Clerk once there is a cushion or a walkout;
- prices by what it sees: a line or a full building near 1.25x, an idle game back to the usual price, food 1.25x (kid-heavy maps lower);
- hires only when yesterday's takings carry the wage; handymen instead of Auto Repair once the floor is busy (Auto Repair off with a handyman: $75 call-outs on old equipment were eating ~$500 a day);
- keeps buzz up with Flyers and Theme Nights, books coupon days when the floor has room;
- shoe deposit at the first theft, then lockers, cameras and a guard; replaces worn-out equipment when repairs can no longer get it near new;
- keeps about $250 back for repairs, saves for the next goal build (a war chest on star maps) and, on cash goals, stops spending once only saving will make it;
- staff where the trouble is (handymen for breakdowns, janitors for mess), one booking at a time on maps that end on failed bookings, a shoe cleaner before shoe-heavy bookings;
- reports Marge from the food truck on, opens and stocks a Pro Shop priced just under the usual;
- chases the next star's goals only on maps that ask for stars.

| Map | Before (start of today's tuning): won of 3, medals, median day (what was missing) | After |
|---|---|---|
| Pinwheel Lanes | 0/3 (miss: stars 1/2) | 2/3, S2, day 29 (miss: stars 1/2) |
| Rust Belt Rescue | 0/3 (miss: rating 50/58) | 1/3, S1, day 25 (miss: cash 233/2000) |
| Pizza Panic | 3/3, S1 B2, day 33 | 3/3, G1 S1 B1, day 31 |
| Birthday Capital | 3/3, S2 B1, day 22 | 3/3, G2 S1, day 16 |
| Lakeview Resort | 0/3 (miss: cash 8859/16000) | 3/3, G1 B2, day 40 |
| Ticket Town | 2/3, G1 S1, day 25 (miss: rating 55/66) | 3/3, G3, day 19 |
| Championship Town | 0/3 (miss: cash 2752/12000) | 3/3, G1 B2, day 42 |
| Booked Solid | 0/3 (miss: cdone 1/7) | 2/3, G2, day 18 (miss: cdone 3/6) |
| Brought To You By | 2/3, G1 B1, day 40 (miss: adpeak 3/4) | 2/3, G2, day 17 (miss: adpeak 2/4) |
| Staff Meeting | 0/3 (miss: rating 47/68) | 1/3, S1, day 32 (miss: rating 60/68) |
| Cheers & Gutters | 0/3 (miss: loyal 2/3) | 3/3, S1 B2, day 37 |
| Across the Street | 1/3, G1, day 18 (miss: rating 55/76) | 3/3, G3, day 19 |
| Inspection Day | 0/3 (miss: rating 47/78) | 3/3, G1 S1 B1, day 30 |
| Roller Revival | 3/3, G3, day 29 | 3/3, G3, day 9 |
| Penny Pinchers | 0/3 (miss: cash 11842/13000) | 2/3, S2, day 43 (miss: cash 3046/8000) |
| Franchise: Location One | 1/3, B1, day 49 (miss: cash 21315/22000) | 3/3, G3, day 28 |
| Franchise: Location Two | 1/3, G1, day 14 (miss: stars 4/5) | 2/3, G2, day 13 (miss: stars 4/5) |
| The MegaBowl Showdown | 0/3 (miss: stars 4/5) | 1/3, G1, day 36 (miss: stars 4/5) |

Wins: 16 of 54 runs before (5 maps won on 2 or 3 seeds), 43 of 54 after (15 maps on 2 or 3 seeds, every map won at least once). Hardest now: Rust Belt Rescue, Staff Meeting and the MegaBowl Showdown (1 of 3). Seeds 1000, 1077, 1154; `npm run campaign`. Results swing a lot between seeds and small changes, so treat one map's 2/3 vs 3/3 as noise.

**Targets changed** (each because the attentive player fell short on the new rules, or an idle owner could win):
| Map | Change | Why |
|---|---|---|
| Free play star 2 | cash on hand $3,000 -> $2,000 | Parties fill a lane each, so a small alley nets $100-300 a day; star 2 also needs a $1,500 bumper arena. |
| Pinwheel Lanes | start cash $3,000 -> $6,000 | The first map: the starting square needs 3-4 lanes to earn enough for star 2 (bumper + cash) inside 40 days. |
| Rust Belt Rescue | start $1,500 -> $2,500; days 32 -> 38 (medals 22/30/38); rating 58 -> 56; cash $4,000 -> $2,000 | Three worn lanes net about $0-200 a day; the map is about fixing the rating without going broke. |
| Pizza Panic | rating 64 -> 62; cash $7,000 -> $5,000 | Cash short on every seed. |
| Lakeview Resort | start $8,000 -> $10,000; cash $16,000 -> $9,000 | Ended $4-9k with three stars. |
| Championship Town | cash $12,000 -> $5,000 | Best seeds ended $2.7-7k. |
| Booked Solid | contracts 7 -> 6; rating 62 -> 60 | Shoe stock and slots sank bookings; one at a time now. |
| Staff Meeting | cash $9,000 -> $8,000 | Wages x1.25. |
| Across the Street | rating 76 -> 72 | Rating peaked 55-64 with the rival. |
| Inspection Day | rating 78 -> 72; cash $9,000 -> $6,000 | Rating peaked 47-74; the rating floor is unchanged. |
| Roller Revival | rating 74 -> 72 | One seed short on rating. |
| Penny Pinchers | start $9,000 -> $6,500; cash $13,000 -> $8,000; profit $800 -> $450; rating 74 -> 70 | The target now sits above the starting cash (an owner who spends nothing does not win), and a day's profit counts repairs now. |
| Franchise: Location One | cash $22,000 -> $16,000 | Cash short. |
| Franchise: Location Two | failed contracts allowed 2 -> 3 | Lost to two shoe-short bookings by day 6-9. |
| The MegaBowl Showdown | rating 82 -> 78; cash $40,000 -> $26,000; failed contracts 2 -> 3 | As above; star 5 still needs rating 82 at some point. |

**Idle vs attentive.** Free play, seed 1, 20 days (the scripted player vs an owner who makes the same day-1 build and then
touches nothing, with the desk checking parties in by itself, which is kinder to him than the real game):

| Day | Attentive: income / buzz / rating / closed / attractions | Idle: income / buzz / rating / closed |
|---|---|---|
| 3 | $257 / 60 / 48 / 0 / 2 | $539 / 75 / 47 / 0 |
| 5 | $402 / 59 / 55 / 0 / 4 | $0 / 66 / 28 / 2 |
| 10 | $565 / 71 / 61 / 0 / 8 | $0 / 29 / 23 / 2 |
| 15 | $232 / 37 / 64 / 0 / 8 | $0 / 5 / 22 / 4 |
| 20 | $309 / 39 / 71 / 0 / 9 | $0 / 5 / 21 / 4 |

Income on days 11 to 20: attentive $5,054, idle $640; guests served by day 20: 443 against 274. In the campaign an owner
who never runs the desk loses all 18 maps. One gap to know about: an owner who plays a good first day (the scripted
player's), hires a Desk Clerk on day 3 and then walks away still wins five pre-built, pre-staffed maps (Ticket Town,
Staff Meeting, Penny Pinchers, Inspection Day, Roller Revival): their goals come before the decline bites. Possible fix
for Andy to choose: goals that must hold for a few days ("rating 70 three days running"), or goals that need a
response to trouble.

Tests: `tests/fixes.test.js` (29 tests, in `npm test`). Screenshots: `node tests/shots-dec7.js` writes
`tests/shots/pw-*.jpg` (desktop and phone, 2D and 3D for the first four). Golden replays re-exported.

## Dec 7, 2026: staff shifts, breaks, stress and quitting (GAMEPLAY-PLAN item 4, first step)

Andy: "Theoretically you could hire enough to cover shifts, but let stress levels build so they quit periodically, and
unless we hire somebody, the holes will get to be too much, which adds stress on others." Defaults marked
**(default, flagged)** are constants at the top of `src/sim.js` (`SHIFTS`, `STAFF_LIFE`).

- **Shifts.** Each worker has a shift: **Morning** 10 AM-4:30 PM or **Evening** 3:30-10 PM (about half the opening day, an
  hour of overlap), or a **Double** (all day; stress builds fast) (default, flagged). Everyone gets **2 days off a week**, two
  in a row, picked on the days the same job is best covered by others (default, flagged). Off-shift staff go home through
  the door. The hire screen asks which shift (Morning / Evening / Double buttons above the candidates); a hire with no
  shift (old code paths, bots) works mornings (default, flagged). Office jobs (Lawyer, Booking Assistant) keep office
  hours: no shifts, breaks or stress (default, flagged).
- **Pay by the shift.** Each half-day worked pays 55% of the day wage; days off are unpaid (Andy, Dec 7: approved; the
  55% is `STAFF_LIFE.perShift`). A morning-and-evening pair costs a little more than one all-day worker used to. The Staff tab
  shows "$X/shift".
- **Breaks.** On shift, every 35-50 s each worker takes a meal (9 s), rest (6 s) or restroom (4 s) break (default,
  flagged). They walk to the Staff Room, or out the door. The post is empty meanwhile: the desk line waits for the player,
  security stops watching (theft up), repairs, sweeping, shoe cleaning and table orders wait. A "☕ on break 6" bubble with
  a countdown sits over the worker, "☕ CLERK ON BREAK 6s" under the desk, and a loud trouble toast with "Show me" names the
  empty post. The player can send someone on a break at a calm moment (☕ Break in the Staff tab).
- **Holes.** The staff list shows **On now** (who is on the floor, who is on a break and for how long) and the holes:
  "No desk clerk this evening", "No security today (day off)", "No desk clerk: the post is empty" (after a quit), each
  with a Hire button that picks that shift. At the start of each half of the day the holes are announced as trouble.
- **Stress** (0-100, a meter on each staff card). It builds every second on duty; faster past 7 hours in a day, with a
  busy post (desk line, broken things, litter, mischief, orders, dirty shoes), with angry guests, for every co-worker of
  the same job who is missing (on a break, or an empty post) and for every other post nobody covers. A walkout at the
  desk lands on the clerk. It falls on breaks (twice as fast in a **Staff Room**, a new $650 amenity that also slows the
  build-up for everyone), overnight, on days off and with a raise. **Wear** builds with every day worked and rest cannot
  take it away; only raises can, and each raise helps less than the last (default, flagged), so even a well-run crew
  loses someone now and then. Some mornings a worker turns up having had a rough night (7%, +14) (default, flagged).
- **Slower, warned, gone.** Past 55 stress staff work slower (up to 40% slower). At 65: "Dana the Desk Clerk is stressed
  and may quit" (trouble toast, Coach Spare). Still at 85 or more at closing time, or at 100 mid-shift, they quit and the
  post stays a hole (more stress on everyone else) until you hire someone or Close the post. Below 50 they feel better.
- **Coach Spare** says when the clerk's break leaves the desk to you, who quit (Hire button), who is stressed (Raise
  button), the next hole, and suggests a Staff Room once a crew is stressed.
- **Data ready for the calendar.** `st.rota` is a 14-bit week mask (bit dayOfWeek x 2 + half), with `st.shift`,
  `st.daysOff`; `Sim.setShift`, `Sim.setDaysOff`, `Sim.sendBreak`, `Sim.closePost`, `Sim.staffHoles`. Old saves: staff
  without a rota work every shift with stress 40. The weekly calendar and the Scheduler hire are the next step.
- **Goals that must hold (default, flagged), Rust Belt Rescue only.** Staff churn closed every other map; on Rust Belt
  the walk-away owner still won once, because an alley with no guests keeps its rating. Its rating goal is now "Busy days
  in a row (20+ served) closing at rating 54+: 3".

**The scripted player** (`src/autoplay.js`) now hires the first handyman, janitor, guard or clerk on a Double and a
second on the other half of the day (then splits the Double), counts half-shift workers when staffing up, replaces
whoever quits, gives a raise to anyone warned, sends stressed staff on a break when the post is quiet, builds a Staff
Room once there is a crew of three, fixes worn attractions by hand while no handyman is on, and still checks parties in
itself whenever no clerk is at the desk. New actions: `break`, `shift`, `closepost`.

### The autopilot gap (`node tools/walkaway-report.js 3`)

An owner who lets the scripted player run days 1-2 (a more generous start than one good day), hires a Desk Clerk on day 3
and then touches nothing, 18 maps x 3 seeds:

| | Runs won | Maps won at least once |
|---|---|---|
| Before | 16 of 54 | 8 (Rust Belt 2, Lakeview 1, Ticket Town 3, Staff Meeting 2, Cheers & Gutters 1, Inspection Day 3, Roller Revival 1, Penny Pinchers 3) |
| After | 0 of 54 | 0 |

His clerk works mornings and goes home; evenings and days off the line waits, parties walk out, the rating falls, the
alley stalls; whoever is left covers, stresses and quits (2-13 quits a run).

### Campaign (scripted player, 3 seeds a map, `npm run campaign`)

| Map | Before (README Dec 7) | After |
|---|---|---|
| Pinwheel Lanes | 2/3, S2, day 29 | 2/3, S1 B1, day 34 |
| Rust Belt Rescue | 1/3, S1, day 25 | 2/3, G1 B1, day 36 |
| Pizza Panic | 3/3, G1 S1 B1, day 31 | 3/3, G3, day 18 |
| Birthday Capital | 3/3, G2 S1, day 16 | 3/3, G2 B1, day 17 |
| Lakeview Resort | 3/3, G1 B2, day 40 | 2/3, B2, day 48 |
| Ticket Town | 3/3, G3, day 19 | 3/3, G3, day 22 |
| Championship Town | 3/3, G1 B2, day 42 | 1/3, G1, day 20 |
| Booked Solid | 2/3, G2, day 18 | 2/3, G1 S1, day 25 |
| Brought To You By | 2/3, G2, day 17 | 1/3, G1, day 21 |
| Staff Meeting | 1/3, S1, day 32 | 3/3, G3, day 14 |
| Cheers & Gutters | 3/3, S1 B2, day 37 | 2/3, S1 B1, day 35 |
| Across the Street | 3/3, G3, day 19 | 2/3, S2, day 31 |
| Inspection Day | 3/3, G1 S1 B1, day 30 | 3/3, G3, day 14 |
| Roller Revival | 3/3, G3, day 9 | 3/3, G2 B1, day 21 |
| Penny Pinchers | 2/3, S2, day 43 | 3/3, G1 B2, day 47 |
| Franchise: Location One | 3/3, G3, day 28 | 2/3, G1 S1, day 37 |
| Franchise: Location Two | 2/3, G2, day 13 | 2/3, G1 S1, day 32 |
| The MegaBowl Showdown | 1/3, G1, day 36 | 2/3, G1 S1, day 45 |

Wins: 43 of 54 before (15 maps on 2 or 3 seeds), 41 of 54 after (16 maps on 2 or 3 seeds). Short now: Championship
Town (one seed collapses when cash goes negative and staff quit in a cascade), Brought To You By (sponsor deals break
early; it was 2/3 before), both 1/3. Some maps are now easy golds after the cuts below (Pizza Panic, Staff Meeting,
Inspection Day): Andy may want to raise those back a little. Seed-to-seed swings are large, as before.

**Targets changed** (each because the attentive player fell short with shifts, breaks and stress; none lets the
walk-away owner win):
| Map | Change | Why |
|---|---|---|
| Rust Belt Rescue | rating 56 -> rule "3 busy days in a row closing at 54+"; cash $2,000 -> $1,000 | Ended rating 48-55 and $400-500; the hold rule closes the walk-away win (an empty alley keeps its rating) |
| Pizza Panic | rating 62 -> 58; cash $5,000 -> $2,000 | Ended $400-1,700 with rating 54-58: half-shift staff and second hires cost |
| Championship Town | cash $5,000 -> $2,500 | Ended $1,000-3,100 |
| Brought To You By | rating 56 -> 46 | Ended 40-48 |
| Staff Meeting | rating 68 -> 56; cash $8,000 -> $6,000 | Ended 49-51 rating: seven staff means many breaks and holes |
| Inspection Day | rating 72 -> 66; cash $6,000 -> $3,500 | Ended 47-64 and $200-2,800; the rating floor (45) is unchanged |
| Penny Pinchers | rating 70 -> 66; cash $8,000 -> $7,000 | Ended 53-69 and $6,100-7,100; still above the $6,500 start |
| The MegaBowl Showdown | cash $26,000 -> $24,000 | A seed ended at $24,681 with everything else met |

**Free play, idle vs attentive** (seed 1, 20 days, `node tools/walkaway-report.js --free 20`; idle makes the same day-1
build, then touches nothing, with the desk checking parties in by itself):

| Day | Attentive: income / buzz / rating / closed / attractions / staff | Idle: income / buzz / rating / closed |
|---|---|---|
| 3 | $231 / 69 / 49 / 0 / 2 / 2 | $231 / 77 / 52 / 0 |
| 5 | $325 / 50 / 54 / 0 / 2 / 3 | $175 / 73 / 28 / 0 |
| 10 | $280 / 19 / 53 / 0 / 2 / 5 | $270 / 40 / 20 / 2 |
| 15 | $310 / 28 / 51 / 0 / 4 / 6 | $0 / 5 / 21 / 3 |
| 20 | $193 / 31 / 55 / 0 / 5 / 6 | $0 / 5 / 19 / 4 |

Income on days 11 to 20: attentive $4,129 (was $5,054), idle $640; guests served by day 20: 353 against 274.

Tests: `tests/staff.test.js` (10 tests, in `npm test`): breaks empty a post (and theft goes up with security away), shift
end and days off with the holes listed, stress builds/warns/quits and leaves a hole, stressed staff work slower,
covering adds stress, a raise/break/day off/Staff Room lowers it, old saves, the walk-away owner fails, the scripted
player's shift handling. Screenshots: `node tests/shots-staff.js` writes `tests/shots/pw-staff-break`, `pw-staff-shifts`,
`pw-staff-quit` (desktop and phone). Golden replays re-exported (`unity/golden`).

### Andy's follow-up (Dec 7, 2026): Send home, and harder goals on three easy maps

- **Pay by the shift** with days off unpaid: approved (Andy, Dec 7).
- **Quits stay low in a well-run alley** (Andy: "good managers can figure out how to destress (send people home, pay
  raises, etc)"). The player's tools: a raise, a break, a Staff Room, shifts and days off, and now **🏠 Send home** on
  each staff card (`Sim.sendHome`): the shift ends now, they are paid for the half-day they started (a Double sent home
  in the morning gets one shift's pay), stress drops 25 at once (a break takes off 2-5, or 5-11 in a Staff Room),
  and the post is empty for the rest of the shift (a Double: the rest of the day). They are back on their next shift.
  The card says "Sent home". Defaults flagged: `STAFF_LIFE.home` 25, `STAFF_LIFE.homeHint` 55.
- **Coach Spare** suggests it ("It is quiet: send Dana the Janitor home early") for the most stressed worker at 55+ on
  the floor while the alley is quiet: no line at the desk and none at any attraction (`Sim.sendHomeHint`).
- **The scripted player** sends that worker home when someone else covers the post, the shift has under 30 s left, or
  they are already warned (after a raise). New action: `sendhome`.

**Targets raised** (they were easy golds after the shift cuts):
| Map | Old | New | Scripted player, 3 seeds: before -> after |
|---|---|---|---|
| Pizza Panic | serve 220, rating 58, cash $2,000 (menu 5) | serve 700, rating 60, cash $2,500 | 3/3 G3, days 14-19 -> 3/3 G2 B1, days 23/25/35 (gold by 26) |
| Staff Meeting | 3 staff at skill 3+, cash $6,000 (7 staff, rating 56) | 5 at skill 3+, cash $7,500 | 3/3 G3, days 11-26 -> 3/3 G1 S1 B1, days 14/31/42 |
| Inspection Day | 3 restrooms, cash $3,500 (rating 66) | 4 restrooms, cash $4,000 | 3/3 G3, days 11-17 -> 3/3 G3, days 17/21/22 (gold by 24) |

Tried and dropped: a higher rating alone (68-72) still gave golds by day 11-17, because the rating swings day to day and
the goal counts any moment it is met; cash past $8,000 (Staff Meeting) or $5,000 (Inspection Day) lost seeds, because
the alley's takings peak mid-run and then decline.

**Campaign** (`npm run campaign`, 3 seeds): 40 of 54 runs won, 16 of 18 maps on 2 or more seeds (was 41 of 54, 16 of 18).
On 1 of 3: Brought To You By (as before) and Across the Street (was 2/3); Championship Town is up to 2/3 (was 1/3).
Seed-to-seed swings are large, as before. **Walk-away owner** (`node tools/walkaway-report.js 3`): 0 of 54, 0 maps.

Tests: `tests/staff.test.js` has an 11th test for Send home (stress drops more than a break, the post stays empty for the
rest of a Double's day, one shift's pay, back the next day, office staff cannot be sent home, Coach Spare's tip and its
button, the scripted player's choice). Golden replays re-exported (`unity/golden`).

## Dec 7, 2026: the weekly staff calendar, and guest problems that wait for you

Andy: "more to do than watch people bowl". Every new number is a constant at the top of `src/sim.js` (`CAL`, `PROB`,
`PROBLEMS`, `PACE`) and is **(default, flagged)** for Andy to tune.

### The weekly staff calendar (GAMEPLAY-PLAN item 4, second step)

- **Staff tab > 📅 Weekly calendar** (the button also shows open requests and holes). A grid for the next 7 days,
  starting today: one row per worker, grouped by post, each day split into a ☀ morning and a 🌙 evening cell. Tap a cell
  to switch that shift on or off; it repeats every week (the calendar is built on the existing 14-bit `st.rota`). Today
  and its current half are highlighted, past halves are dimmed. Under each post a **holes** row shows how many work each
  half, with a red ✗ for a hole (desk, handyman, janitor, security, server and so on). 44 px cells; on a phone the 7 days
  fit portrait (days are columns, the two halves stack), with a sideways scroll as a fallback.
- **Fill holes**: each hole goes to the least busy person on that job, never past 8 shifts a week (`CAL.fillMax`), always
  leaving a day off, a double only if nobody else can, and never into a cell you switched off yourself.
  **Copy a week** (tap a person, then who gets the same week) and **Swap two** (tap two people).
- **One-off changes** to a single date (`st.ex`): a day off granted, a double asked for, a sick day, a call-in. They show
  dashed (or 🤒 / 📞) and drop off when the day has passed.
- **Pay follows the calendar**: each half worked is paid (55% of the day wage, as before); a half already worked is still
  paid if you switch it off afterwards; a sick day is unpaid.
- **Requests** (default, flagged: each worker every 3-5 days, `CAL.reqEvery`): "Can I have Friday off?", "Can I swap to
  evenings?", "I need a double on Tuesday (money). Can I work the evening too?". A toast with **Answer**, Yes / No on the
  calendar, and a Coach Spare line that says whether a yes leaves a hole (with **Say yes** when it does not). Yes changes
  the calendar and takes 4 stress off; no adds 8; no answer in 2 days counts as a no.
- **Sick days** (default, flagged: 3% a worker a morning, up to 8% when stressed, at most one a day, `CAL.sick`): a
  surprise hole with a loud trouble toast. Coach Spare offers to **call someone in** from the same job: 1.5x the shift's
  pay and +12 stress (`CAL.callPay`, `CAL.callStress`). The calendar shows the call-in buttons too.
- **Fair schedules**: too many doubles and long days still build stress as before; now a week with no day off adds 4 a
  night, and a calendar left unchanged for 7 days (6 shifts or fewer) takes 2 off a night. A granted request calms a little.
- **The Scheduler** (a new office hire, $42 a day, from day 8: `CAL.schedDay`). Every morning it plans each cell you have
  not set yourself: every post covered with the fewest doubles, at most 6 shifts a week each and 1 double, a day off
  always (`CAL.schedMax`, `CAL.schedDoubles`). Short of staff, it **leaves holes rather than overwork anyone** (its
  "mistake"). The same crew always gets the same plan, so a steady crew keeps a steady week. It says yes to requests that
  leave no hole and leaves the rest for you. Cells you tap stay as you set them (a gold dot); **Plan the week** re-plans
  now. Coach Spare suggests it once there are 5 floor staff.
- **The scripted player** calls someone in after a sick call (and calls a handyman in when things keep breaking with
  none on: cheaper than $75 hand repairs), says yes to requests that leave no hole or come from someone at 40+ stress, no
  otherwise, and fills the week's holes up to 6 shifts each with no doubles (5 while saving for a cash goal). It does not
  hire a Scheduler. New actions: `cell`, `fillholes`, `copyrota`, `swaprota`, `plan`, `answer`, `callin`.

### Guest problems that wait for you (GAMEPLAY-PLAN item 7)

Some trouble now **waits for the player**: a toast with **Show me** and **Handle it**, a marker on the spot (the problem's
icon on a post, with a ring that runs down and turns red when it gets worse; tap it), a **⏳ Waiting for you** list at the
top of the goals panel, and a Coach Spare line (the most urgent first). The card pauses the game while you choose. Each
has a timer (30-45 s), gets worse at half time (no bonus after that), and costs something visible if ignored. Handled
before it gets worse, the good choices earn a 5-star review and a little rating.

| Problem (default, flagged) | Choices | Ignored |
|---|---|---|
| 🧒 Lost child at the desk (45 s) | Announce on the PA (free, a little noise; +1) · Send staff to search (a worker leaves the post 12 s; +2) | rating -4, guests nearby upset, 1-star review |
| 📢 Wants a manager (Barb Demands-A-Manager when she is in) (40 s) | Refund $25 (+1) · Free game $12 (+2, Barb says "Adequate.") · Stand firm (free; Barb always, others half the time: -1 to -3 and a bad review) | rating -5, bad review |
| 🥊 Lane dispute (35 s) | Give it to one party (free; the other goes home grumpy, -1) · Lane to one, a free game for the other $16 (+1) | rating -4, both parties leave |
| 🥤 Spill on an approach (35 s) | Call a janitor (free with one on the floor, else a $40 crew; +1) · Close the lane until it dries (~$24 in lost games) | someone slips: a $150 claim, rating -5, 1-star review |
| 🎂 Party running late, no cake (40 s) | Extend their lane time ($16, +1) · Rush a cake ($45, +2, review) | rating -3, sad review |
| 🕶 Suspicious guest by the ball racks (Marge when she is about) (35 s) | Keep an eye on them (free; a guilty one may still try) · Ask what is in the bag (free; catches Marge, awkward if innocent: -2) · Call security (needs a guard on the floor; safe) | a guilty one steals a ball (Marge's empire grows) |
| 🧸 Kid stuck in the claw machine, or the shoe dispenser jammed (40 s) | Get him out / fix it (free with a handyman on the floor, else $40 / $30) · A photo for the wall (buzz +6, rating -2) / an Out of order sign (-1) | rating -3 (claw: a $100 claim) |
| 🌟 VIP walk-in (30 s) | Clear a lane, bumping a party ($80, buzz +6, review, but -1) · Ask them to wait (free; half walk out) | rating -3, buzz -4, bad review |

- **How often** (`PROB`): from day 2 with 4+ guests in, about one or two a day at middling buzz and a modest crowd,
  more with buzz and guests; at most 2 waiting at once (3 with 40+ guests in); at least 12 s apart.
- **Staff can step in**: someone on the right post (desk clerk, janitor, server, security, handyman) with skill 3+
  handles it once 60% of the time has gone, with the plain choice and no bonus: you are still better at it.
- **The scripted player** handles each one at once with the choice that keeps guests happy when the till allows it
  (search, a free game, a comp, the janitor, rush the cake, security, fix it, clear a lane), the cheaper one when short
  or saving for a cash goal, and never accuses a stranger without a guard. New action: `handle`.
- **The walk-away owner** suffers from them: ignored problems pile up (rating, claims, thefts).

### Andy's live-play fixes (same day)

- **Closing time clears the desk line.** Walk-ins still waiting at closing go home with a "Too late tonight" bubble and one
  quiet toast: no walkout, no rating hit (booked groups and tournament bowlers keep their place). No new walk-ins in the last 4% of the night
  (`PACE.lastCall`, about 5 s before closing; an earlier last call cut the cosmic crowd and cost small maps their goals).
- **A calm first two days.** Walk-in parties are paced to the venue (`partyGap`): at most one party per lane every 50 s
  on day 1 (`PACE.perLane`), about half that on day 2, then close to the old pace (`PACE.ramp`, `PACE.floor`); faster with
  other attractions, buzz and each Desk Clerk on duty. Turned-away and walked-out parties cost no rating on days 1-2 and
  half on day 3 (`PACE.calmDays`). A new 2-lane alley sees 6 parties on day 1 (was 8) and 8 on day 2 (was 15). A
  slower ramp (days 1-5) cost the small maps their goals, so it stops after day 2.
- **Cards leave the floor visible.** The Front Desk check-in card is compact on phones (one row each for shoes and lanes,
  sideways scroll, no notes) and has a **▾** button that folds it to one line ("Party of 4, 43 s, Lane 2, free, [Later]
  [Check in]"). On a phone the tour card moves to the top edge and shortens while the check-in card is up; in landscape
  it is narrower. Measured by `tests/cards.js` (the first game, tour on, a party at the desk):

| Size | Before | After |
|---|---|---|
| Desktop 1280x800 | tour 9%, check-in 20%, together 32% | tour 9%, check-in 21%, together 33% |
| Phone portrait 390x844 | tour 19%, check-in 42%, together 64% | tour 12%, check-in 21%, together 36% |
| Phone landscape 844x390 | tour 30%, check-in 40%, together 72% | tour 13%, check-in 24%, together 39% |

  Screenshots: `tests/shots/pw-cards-before-*.jpg` and `pw-cards-after-*.jpg`.
- **A contract bug found while tuning**: a booked group still bowling when its slot ended was graded on an empty list
  (average 0) and failed as "poor". Guests still in the building now count by their mood. This had been costing the
  MegaBowl Showdown a failed booking or two a run.

### The numbers

**Campaign** (`node tools/campaign-report.js 3`, the scripted player, seeds 1000, 1077, 1154; deterministic: two runs gave
identical results):

| Map | Before (README's last tables, per map) | After |
|---|---|---|
| Pinwheel Lanes | 2/3 | 3/3, S3, day 26 |
| Rust Belt Rescue | 2/3 | 2/3, G1 S1, day 30 |
| Pizza Panic | 3/3 | 3/3, G3, day 20 |
| Birthday Capital | 3/3 | 3/3, G3, day 14 |
| Lakeview Resort | 2/3 | 3/3, B3, day 45 |
| Ticket Town | 3/3 | 3/3, G3, day 22 |
| Championship Town | 2/3 | 3/3, G3, day 20 |
| Booked Solid | 2/3 | 2/3, G2, day 21 |
| Brought To You By | 1/3 | 1/3, B1, day 41 |
| Staff Meeting | 3/3 | 3/3, G3, day 16 |
| Cheers & Gutters | 2/3 | 3/3, S2 B1, day 31 |
| Across the Street | 1/3 | 3/3, G3, day 24 |
| Inspection Day | 3/3 | 3/3, G3, day 15 |
| Roller Revival | 3/3 | 3/3, G2 S1, day 15 |
| Penny Pinchers | 3/3 | 3/3, G1 S1 B1, day 38 |
| Franchise: Location One | 2/3 | 3/3, G3, day 33 |
| Franchise: Location Two | 2/3 | 3/3, G1 S1 B1, day 29 |
| The MegaBowl Showdown | 2/3 | 3/3, G2 S1, day 17 |

Wins: 40 of 54 before (16 maps on 2 or 3 seeds), 51 of 54 after (17 maps; only Brought To You By is on 1/3, as before).
The "before" column is read from the README's last tables (the follow-up only listed three maps), not a rerun. Along the way the numbers swung from 30 to 51 of 54 with
small changes; the two causes found were (1) the scripted player paying $75 hand repairs (up to 245 a run) whenever sick
days and days off left no handyman on, fixed by calling a handyman in and hand-fixing only near-broken things, and (2) an
early last call (93% of the night) that cut the cosmic crowd. Seed-to-seed swings are still large.

**Targets changed:**
| Map | Change | Why |
|---|---|---|
| Pinwheel Lanes | start cash $6,000 -> $7,500 | The calm first two days earn less; the scripted player was 0/3 with $6,000 (never afforded the bumper arena), 3/3 with $7,500 |

**Walk-away owner** (`node tools/walkaway-report.js 3`): 0 of 54 runs, 0 maps (as before). Ignored problems pile up on
him: 2 or more a run in the test maps, with their claims, reviews and thefts.

**Free play, idle vs attentive** (`node tools/walkaway-report.js --free 20`, seed 1):

| Day | Attentive: income / buzz / rating / closed / attractions / staff / quits | Idle: income / buzz / rating / closed |
|---|---|---|
| 3 | $475 / 82 / 57 / 0 / 2 / 1 / 0 | $477 / 74 / 46 / 0 |
| 5 | $1,014 / 100 / 56 / 0 / 4 / 4 / 0 | $0 / 58 / 30 / 1 |
| 10 | $376 / 75 / 59 / 0 / 7 / 4 / 0 | $175 / 6 / 20 / 3 |
| 15 | $399 / 64 / 60 / 0 / 7 / 4 / 0 | $750 / 6 / 24 / 3 |
| 20 | $1,475 / 69 / 82 / 0 / 8 / 4 / 0 | $0 / 5 / 24 / 3 |

Income on days 11 to 20: attentive $7,491 (was $4,129), idle $1,500 (was $640); guests served by day 20: 464 against 212.

**Tests**: `tests/calendar.test.js` (15 tests, in `npm test`): cell edits and holes, copy/swap/Fill holes, pay and fair
schedules, requests yes/no/unanswered, sick calls and call-ins, the Scheduler (fill, limits, holes when short, override,
a stable plan, safe answers), each problem (appears, worse, ignored costs), every choice's effect, staff auto-handling,
the cap and Coach Spare, the scripted player, the closing-time desk clear and last call, pacing and early rating, the
walk-away owner, saves. `tests/sim.test.js`'s tournament test now starts its tournament in the morning with free lanes
(tournament lanes are not held for the bowlers, so it used to hang on the walk-ins' dice). `tests/cards.js` measures the
cards over the floor (browser). Screenshots: `NODE_PATH=$(npm root -g) node tests/shots-calendar.js` writes
`tests/shots/pw-calendar`, `pw-request`, `pw-sick`, `pw-problem-lost-child`, `pw-problem-manager`, `pw-problems-list`
(desktop and phone) and fails on a calendar or choice button under 44 px. Golden replays re-exported (`unity/golden`).

## Dec 7, 2026: calm play, tap to fix, closing time, and turning furniture

Andy: "pinwheel is a lot of fun, but it is also A LOT! ... How can we hide some of the data so we can just enjoy what's
going on and only making decisions when they have to happen. Also, can we rotate the furniture?" Then: "NO pop-ups, but
keep the flashing alerts and the coach's cards ... click on a game object and fix it without opening a card", and "move
the log book to the end of day report WITH suggestions on how to fix problems that weren't fixed". The full audit
(every item tagged DECIDE / GLANCE / LOG and where it went) is in docs/GAMEPLAY-PLAN.md, "Calm pass (Dec 7)".

- **Calm play is the default.** Nothing pops up while you play: no toasts, no check-in card, no problem cards, no
  result cards, no hint bar or ticker. Settings > **Show me everything** brings all of it back.
- **Flashing alerts are how the game asks.** Whatever a tap would fix flashes on the floor (a broken or worn machine
  🔧, a closed one 🚧, the desk with a line 🛎, a lane with an event request 🎂, a worker with a
  request 📅 or about to quit 😵, an upset guest 😠, and the problem markers), and a flashing
  **⚠ N** in the top strip pans to the most urgent one.
- **Tap to fix.** One tap on the thing does the obvious fix with a small floating note ("Bea is on the way",
  "Repaired · $75", "Checked in: lane 2"). Long-press (right-click on a desktop) shows the other answers as a short stack
  of buttons right there, plus "Always do this" for guest problems, plus Turn and Move. `Sim.tap` / `Sim.tapOptions`
  hold the rules; the scripted player uses the same action (`{ t: 'tap' }`), and its results are unchanged (identical
  runs).
- **Standing orders** (Settings, the long-press, or the report): a routine problem is answered the moment it starts and
  never flashes.
- **Closing time** (the end-of-day report, between days): money made, rating change, **Didn't get fixed today** (worst
  first, top 3 with Show all; each with a plain suggestion and, where quick, a one-tap fix: hire for that shift, set the
  standing order, restore, a raise, fill the calendar holes), then the day's log (guest problems and how each was
  handled, thefts, Marge, staff news, events) and the books.
- **The slim top strip:** cash, day and time, rating, one mood face, the ⚠ count; ⋯ shows guests, buzz, value
  and stars. The Coach Spare cards and the tutorial are unchanged.
- **Turning furniture:** R, right-click while placing, or ⟳ on the placement bar; for a placed item ⟳ Turn in
  the Selected panel, R, or long-press > Turn. Footprints swap, the side guests and staff use turns with it, the 3D view
  follows, saves keep it and old saves face down. Repair moved from R to F.

**Floor covered by interface** (HTML over the play area while the test alley plays a normal day, sampled every second;
`NODE_PATH=$(npm root -g) node tests/calm-measure.js before|after [gameDir]`):

| Screen | Before | After (calm) |
|---|---|---|
| Phone portrait 390x844 | 29.9% (23.2% when nothing waits) | 8.9% |
| Phone landscape 844x390 | 34.0% (22.1%) | 9.1% |
| Desktop 1440x900 | 23.5% (11.4%) | 5.4% |

Tests: `tests/calm.test.js` (in `npm test`): every guest problem fixed by one tap, broken things / desk / staff /
guests / litter / event requests, standing orders, the report's suggestions and one-tap fixes, turning (footprint,
service point, saves, old saves, a guest using a turned machine), and the real game scripts playing a whole day in calm
play with no toast, card or modal except closing time. Browser: `tests/calm-measure.js` (calm-*.jpg) and
`tests/rotate-shots.js` (rotate-*.jpg, 2D and 3D, phone and desktop).

## Dec 10, 2026: more ways to earn, and booking requests that feel different

Someone put "more money" in the suggestion box; Andy chose **"More ways to earn": new money makers, not bigger numbers.**
Then: "Check the bowling contracts as well... I had like 5-6 in a row for the same thing." Every number below is FLAG
for Andy (`EARN`, `OFFER_MIX`, `TWISTS` in `src/sim.js`). Tests: `tests/earn.test.js`, `tests/offers.test.js` (both in
`npm test`); screenshots and a phone playtest that taps the real buttons: `NODE_PATH=$(npm root -g) node tests/shots-earn.js`
(`tests/shots/earn-*.jpg`).

**Income by source.** Every dollar is tallied where it came from (`Sim.tally`, `s.inc`, the report's `r.inc`, each day in
`s.hist`): the closing report shows **💵 Income** (one bar, the top three, tap for all), and **Data > Money** shows today,
yesterday and the last 7 days, plus the five earners below with how each earns, its catch and a button.

| Earner | Where | Unlocks | How it earns | The catch |
|---|---|---|---|---|
| 🍸 Lounge (+ Bartender) | Build > Amenities, Staff | 2 stars | $6 a drink from grown-ups, 5-10 PM | $1,800, 4x2 floor, a Bartender ($36) on the evening shift or it stays shut; $1.50 stock a drink; some mess; kids near it are less happy; not another "kind of attraction" for goals |
| 🧑‍🏫 Bowling Coach | Staff | 1 star (needs a lane) | $10 a lesson for a beginner party as its game starts; they bowl better (+0.15 skill) and have more fun | a wage ($22 a shift), one lesson at a time, good bowlers say no |
| 💳 Memberships | Front Desk | 2 stars | happy guests sign up on the way out; $3.50 a member every morning, busy or not | members bowl free when they come (about every 4 days); they drift away 3% a day, 12% under rating 50; 10 a lane at most |
| 🌙 Party Room after hours | Party Room | 3 stars | $150 a night (+$40 a star past 3) | no evening bookings can use the Party Room; 12 pieces of mess next morning; 1 night in 5 a $150 breakage bill |
| 📺 Scoreboard ads | Scoreboard | 1 star (needs a Scoreboard) | 75¢ a bowler a game | every bowler likes the game a little less (league bowlers a lot less): the rating dips |

All are off until chosen (no state until then). Coach Spare suggests one (the cheapest to try first) when the last few
days netted under $250 and cash is under $1,500. The scripted player takes memberships once the rating is steady,
after hours with a janitor (never on a map of bookings), ads with rating to spare, a Coach with beginners about, and a
Lounge only with a cushion (new action `earn`).

**Income share, scripted player** (the scripted player on all 18 maps x 3 seeds, plus free play 20 days x 3; before =
the same rules with only the tally added):

| Source | Campaign before | Campaign after | Free play before | Free play after |
|---|---|---|---|---|
| Lane games | 32.3% | 31.0% | 31.8% | 32.0% |
| Bookings and events | 17.0% | 18.2% | 6.1% | 5.1% |
| Food and drink | 10.1% | 9.7% | 13.1% | 15.4% |
| Shoe and skate rental | 9.7% | 9.6% | 8.5% | 8.7% |
| Rides and rooms | 9.5% | 8.8% | 2.1% | 2.3% |
| Fun zone | 8.1% | 8.5% | 0 | 0 |
| Arcade and games | 5.4% | 5.2% | 8.8% | 7.7% |
| Tournaments | 4.9% | 4.7% | 0.4% | 1.4% |
| Tips, goals and prizes | 2.5% | 2.5% | 29.1% | 27.0% |
| Sponsors | 0.5% | 0.4% | 0 | 0 |
| New: after hours / members / lessons / ads / Lounge | - | 0.7 / 0.4 / 0.3 / 0.2 / 0.0% | - | 0 / 0.0 / 0.4 / 0 / 0% |
| Total money in | $504,563 | $502,659 | $63,645 | $62,144 |

What barely matters today: sponsors (0.5%), the shops (0%: the scripted player never opens a Gift Shop, and the Pro
Shop only against Marge), tournaments in free play. Where a player is stuck for cash: free play at 1 star, where the
scripted player sits on two lanes with $100-2,000 for about 20 days (star 2 wants $2,000 and a $1,500 bumper arena); the
1-star earners (lessons, scoreboard ads) are the ones that help there. Total money in did not jump.

**Campaign** (`npm run campaign`, 3 seeds): 54 of 54 won (53 of 54 before: Brought To You By is now 3/3); median gold
days within a day of before on every map. Walk-away owner unchanged in kind (no earner runs itself).

**The booking requests.** What caused "5-6 in a row for the same thing": each request was drawn at random from the
kinds open at your stars (only three at 1 star: Playdate, Lane Reservation, League Night), nothing checked what was
already showing or had just come, and the board refilled the instant a booking took a card off, so the replacement was
often the same kind right where the old one was. A booking also gave only a short note (and in calm play no card),
"Book" sat behind "tap twice to spend" (it earns a deposit, it does not spend), and a "(1/3)" series from the same
client looked like a repeat. Now:
- no two requests on the board are the same kind or client; a kind does not come straight back (nor one you booked
  today); **Not now** turns one down and keeps that client away 6 days and that kind 2 days; town requests stay;
- more clients with small stories (Mrs. Ochoa's retirement roll-off, MegaBowl's broken-lane overflow, the robotics club
  fundraiser, the nurses from the night shift...), and 40% of requests carry a twist: a special guest (buzz +6 if it
  goes well), an 80s theme (neon), a surprise party, a Coach for the beginners, Pro Shop fittings, the Lounge
  afterwards, the cousins (a bigger group), afternoon-only or evening-only;
- booking says "📅 Booked: The summer reading club · School Field Trip, day 6 (Sat) afternoon. Deposit $320 in." in a
  green bar on the Contracts card and a note, the card leaves the requests and lights up under Booked; a refusal says
  "Not booked: ..." with the reason; the calendar shows weekdays and greys out slots the selected request cannot take;
- every card says "One booking, one day", or for a series "Part 1 of 3 of a series: each part is its own booking on its
  own day"; "Pool League Week" (one evening) is now "Pool League Night".

Golden replays re-exported (`unity/golden`): the tally, the earners and the request draws change the state.

## Dec 11, 2026: starting situations

Andy: "Right now every time we start a campaign it's the same thing: get 4 lanes, enough workers and wait for money to come
in. How can we give a different experience every time? Maybe come in to a broken-down establishment with a couple of crew?"

**The pick screen.** New Game (free play), a campaign map, Try again and Next map open "How does your story start?": three
situation cards drawn from the run's seed (the first card, outlined, is the seed's own draw; the situation you just played
on that map is never the first card), a 🎲 Surprise me button and Back. Each card has a round badge, the name, an Easy /
Normal / Hard tag in its colour, a one-line story and two chips saying what is different. Tap a card and the game starts.
The map keeps its own goals, medals and day limit. Old saves (and every game started without a situation: Daily, Random
Town, Franchise, Sandbox, the pipeline's API games, the golden replays) load and play exactly as before (`s.sit` absent).

**The situations** (`SITUATIONS` in `src/sim.js`; numbers are FLAG in `SIT_TUNE`). Each has 2-3 opening goals in the
goals panel ("🔨 Fixer-upper, opening", with its story), a celebration when one is met, and Coach Spare cards for the step
that needs you. Where the map starts on an empty floor (free play, Pinwheel Lanes), situations that need a building put up
a small old alley first (3 lanes, a snack bar, a restroom).

| Situation | Label | How it plays | Opening goals |
|---|---|---|---|
| 🔨 Fixer-upper | Normal | Most lanes and half the other machines are **boarded up** (planks, cobwebs, a NEEDS REPAIR sign, 2D and 3D): they earn nothing until repaired. A repair is $150 (or the handyman, a long job: 6x). The floor is grimy with old litter, the back-wall windows are boarded. 2 crew (a clumsy handyman, a chatty janitor), 75% of the map's cash, rating 42. The grime fades, boards come off and windows clear as you fix it. | Repair 3 boarded-up lanes · Sweep up the old mess · **Grand reopening** (everything fixed: buzz +25, a crowd, rating +4) |
| 🏦 Inherited, in debt | Normal | A working alley and Great-aunt Dot's loan: 3 payments (7% of the start cash each) taken at closing every other night from day 2. Short of cash: one more day; miss twice and the bank calls the loan in (the map is lost). Rosa, a skill-5 star desk clerk, wants a raise by the end of day 3 or leaves. | First loan payment · Keep Rosa (a raise) · Pay off the loan |
| 🏢 Rival across the street | Normal | MegaBowl's $2 games: fewer arrivals (rival +0.3) and every guest's fair price is 18% lower. Each opening goal wins some of the town back (rival -0.1, prices feel fairer). | Answer with a Theme Night · 4 menu items · Beat MegaBowl's Tuesday crowd (30-60 guests in one day) |
| 🏗 Empty lot | Easy | Nothing built and nobody hired; the map's build value in cash plus 10% (free play: a bigger plot and $7,000+). Buzz 85. Only on the smaller maps. | Build 3 lanes · Hire 2 crew · **Opening night**: 3 kinds of fun (buzz, a crowd) |
| 🌧 Storm damage | Normal | The right half of the floor is under water (drawn in 2D and 3D; you cannot build there) and its machines are flooded shut. Each reopening drains part of the water and the insurer pays a share of a claim worth 1.6x the restore costs. Puddles to mop. 75% cash, a lazy janitor. | Reopen the first machine · Mop the puddles · Dry out the building |
| ❤ The town's favourite | Hard | Packed from day one (buzz 95, 1.2x arrivals for 3 days), rating 62, but every machine is old (age 5, 45-60% shape), wears 25% faster, and guests expect more (mood -3 until the last goal). 3 crew (a lazy handyman, a chatty janitor, a clerk). | Replace 2 worn machines · Close a day with nothing broken · Close 2 days at rating 58+ |
| 📅 League headquarters | Normal | Andy's shape (see below): a full calendar from the last owner, nothing ready, quiet prep days. | Deliver the first booking · 3 league nights done well · Grow to a second league night (own N lanes) |
| 🌙 Night owl | Hard | Doors open at 4 PM (no walk-ins before; phone bookings are for 4 PM on; the closed afternoon skips ahead at 6x while nobody is in, with an "OPENS 4 PM" sign at the door and a chip). The late crowd: 2x arrivals, wallets x1.3. More land costs 60% extra. An evening clerk (chatty). | 20 guests in at once · A Theme Night · A $600 night |

**League headquarters** (Andy: "walking into a full calendar and you have a certain amount of time to get ready"): the last
owner booked League Night (day 3 evening), a playdate (day 4), the Tri-County Club Championship (day 5), a lane
reservation (day 6) and League Night again (day 7), as real contracts on the calendar, each with lanes, ball weights,
shoe sizes, a menu, a soda machine or arcades. He kept the deposits. Days 1-2 are quiet (0.35x and 0.6x arrivals). A
**⏳ First booking in 2 days · not ready yet** chip sits over the floor; tap it for the **📋 Get ready** card, one row per
booking with what is missing and the existing "Get what's missing" buttons (rows tick ✓ as you buy and build; the same
list is in the goals panel). A booking ready on its day pays in full and +6 buzz. One that is not ready never fails
silently: the game pauses on **"The Tuesday Tri-County League are here"** with what is missing and two choices, **Run it
short-handed** (60% of the pay, a grumpy group, not a failed booking) or **Cancel and refund the deposit** (buzz -10,
rating -2); no answer in 30 s runs it short-handed. After the opening rush the league regulars keep one league night on
the calendar (two once the second league signs, when you own the lanes for it).

**Crew quirks** (`QUIRKS`): Lazy (25% slower), Star (skill 5, 20% faster), Clumsy (drops a little litter, repairs only to
80%), Chatty (guests nearby cheer up; 10% slower). The starting crews carry them; they show as a chip on the staff list,
the worker card and the Selected panel.

**Fairness** (`node tools/situation-report.js 5 all all --json --part=k/2`, the scripted player, seeds 1000-1308, every
campaign map a situation can be drawn for; `src/autoplay.js` now pays the loan, gives Rosa her raise, gets League HQ's
bookings ready and runs a not-ready one short-handed). Without a situation: 90 of 90 won, 25 golds, median winning day 6,
median gold day 5.

| Situation | Label | Maps | Runs won | Win rate | Gold | Median winning day | Median gold day | Maps under 5/5 |
|---|---|---|---|---|---|---|---|---|
| Fixer-upper | Normal | 15 | 74/75 | 99% | 25 | 6 | 5 | Franchise: Location Two 4/5 |
| Inherited, in debt | Normal | 17 | 79/85 | 93% | 26 | 6 | 5 | Pizza Panic, Lakeview Resort, Championship Town, Booked Solid, Cheers & Gutters, Inspection Day: 4/5 each |
| Rival across the street | Normal | 15 | 72/75 | 96% | 20 | 6 | 5 | Championship Town, Booked Solid, Inspection Day: 4/5 |
| Empty lot | Easy | 9 | 43/45 | 96% | 18 | 6 | 5 | Championship Town, Cheers & Gutters: 4/5 |
| Storm damage | Normal | 17 | 84/85 | 99% | 22 | 6 | 5 | Brought To You By 4/5 |
| The town's favourite | Hard | 14 | 67/70 | 96% | 20 | 6 | 5 | Booked Solid, Franchise: Location Two, The MegaBowl Showdown: 4/5 |
| League headquarters | Normal | 17 | 84/85 | 99% | 22 | 7 | 5 | The MegaBowl Showdown 4/5 |
| Night owl | Hard | 10 | 46/50 | 92% | 12 | 7 | 5 | Birthday Capital, Lakeview Resort, Brought To You By, Franchise: Location Two: 4/5 |

549 of 570 runs won. Free play (no win condition; the scripted player's first 8 days, 2 seeds each): every situation reaches 1 star with no bankruptcy, as the classic start does. League HQ: the scripted player had 304 of 319 of the last owner's bookings ready on their day (95%);
the other 15 ran short-handed. Harder in practice: Night owl (fewest golds, 24% of runs) and The town's favourite. The
first run (before tuning) was 79% / 78% / 65% / 79% / 61% for fixer, debt, lot, favourite and night owl; what changed: the
fixer keeps 75% of the cash (was 60%), loan payments 7% of the start cash (were 12%), the favourite wears 1.25x (was 1.4x)
with expectations -3 (was -5), the night owl's late crowd 2x (was 1.7x), and some maps never draw some situations
(`SIT_SKIP`, `SIT_LOT`): Roller Revival (it needs every dollar for a rink and an Escape Room) draws only Rival and League
HQ; Birthday Capital never draws Fixer-upper or League HQ (its party kinds need the calendar); the Empty lot is only on the
nine smaller maps. Free play draws every situation.

**Tests**: `tests/situations.test.js` (16 tests, in `npm test`): every situation on free play and every map it fits (a
day played, a save round trip), each start differs in kind, the fixer's boarded lanes (no games, $150, a long handyman job,
the grand reopening), the loan (paid, missed, called in), Rosa, the rival's prices and goals, the flood (blocked tiles,
the water receding, insurance in parts), the favourite, League HQ (quiet days, the countdown, the choice, cancel and
short-handed, the regulars), the night owl (closed before 4 PM, land cost), quirks, the seeded draw (3 fitting cards,
the last one never first, 50 draws with no back-to-back repeat and 6+ kinds), old saves, determinism, and the scripted
player winning Pinwheel Lanes in every situation. Browser: `NODE_PATH=$(npm root -g) node tests/situations.js [--3d]`
(in `npm run test:browser`) taps New Game on a phone (390x664 and 844x390, touch), checks the cards (3, 44 px+, none cut
off, story text 13 px+), starts the first card, then shoots every opening, the fixer before and after, League HQ's chip,
Get ready card, a row ticking off and the not-ready choice, a rival celebration, the loan note and a campaign map's pick
screen (`tests/shots/sit-*.jpg`, `sit-*-3d-*.jpg`). The smoke test now picks a situation (Surprise me) on New Game and on a
campaign map. Golden replays unchanged (no situation in them).

## Autosave (Dec 11 2026)

Andy: "We need a better auto save feature for bowling. We forget to save or it closes and we lose the whole campaign."
- **What was losing campaigns:** there was one autosave (`pinwheel_save_v1`), written at the end of each day and once a
  minute (shelf.js). Starting a New Game, a campaign map or a Play Mode overwrote it within a minute with no warning, so
  the campaign in progress was gone unless it had been saved to a slot by hand. A save that could not be read had no
  fallback, a full or blocked store failed quietly (only the day-end save said so, and calm play hides toasts), and
  the shelf's Continue marker was written on a timer that a closing page never ran.
- **Now:** the whole game (`Sim.serialize`: the map, day, goals and medal progress, the situation and its state,
  contracts, staff and quirks) is autosaved at every day's end, every in-game hour, every 10 s of play, soon after any
  build, purchase, hire, fire, booking or goal (the `Sim` calls the player makes are wrapped in game.js), and
  synchronously on `pagehide` and `visibilitychange` to hidden (an iPhone often skips `beforeunload`). Writes are at
  least 2.5 s apart and skipped when nothing changed, so play never stutters.
- **Backups:** `Platform.autosave` writes a ring of 3 backups (`pinwheel_save_bak_0..2`, a new key every 30 s) before the
  autosave itself; `Platform.loadAuto` picks the newest save that parses and loads, so a damaged or half-written save
  falls back to the one before (and says so).
- **Continue** is the first big button on the title whenever there is an autosave: "Continue: <map> · Day N · saved 2
  min ago". The shelf's Continue card gets the same label, written at once.
- **Never overwritten silently:** New Game, a campaign map, a Play Mode or Load Game over a campaign in progress asks
  once ("Start over? Your current campaign is autosaved in slot 1 ...") and copies it to the first empty slot (else the
  Kept campaign slot, shown in Load Game) before anything replaces it.
- A small **"✓ Saved"** tick shows in the top bar after an autosave (at most every 8 s; Settings > Gameplay can hide it).
- If the browser cannot save (Safari private mode, blocked or full storage): one warning, "Saving is off in this
  browser: use a normal tab", on the title and once over the floor.
- Tests: `tests/autosave.test.js` (in `npm test`: backups, fallback, full and blocked storage, saving never changes the
  game) and `tests/autosave.js` (Chrome, phone: the page killed with no unload event, Continue, a damaged save, New Game
  keeping the old campaign, the warning).

## Lanes turned sideways (Dec 11 2026)

Andy: "Putting lanes sideways makes the bowlers look weird." A turned lane's art is drawn in its unturned frame and
turned as a whole, so on a lane turned 90 or 270 degrees the bowler lay on his side, at 180 he stood on his head, and
STRIKE!, the score plate and the monitor's names were written sideways or upside down (the pins lay down too). Now
`drawTurned` (game.js) collects the people and words of the art (`upright`) and draws them upright at the turned spot,
in 2D and in the 3D view's lane textures: the bowler is seen from behind, the side (facing the pins) or the front, as the
lane faces (`Sim.bowlerSpot`, `Clay.bowler` views 'side' and 'front'), steps and swings along the lane, and stands behind
the foul line; the ball leaves 25 px ahead of him; pins, the sweep bar and confetti stand or fall the screen's way; the
monitor stands past the head of the lane; a turned Lane Table's stools turn with it. Tests: `tests/laneturn.js` (Chrome,
2D and 3D, desktop and phone); screenshots: `tests/shots-lane-turn.js`.


## A clock, and a price for cosmic bowling (Dec 12 2026)

Andy: "Can we put a clock in the bowling alley to know what time of day it is" and "I want to be able to charge more
for cosmic bowling too."

**The clock.** The top bar reads "Day 3 · 2:40 PM" (5-minute steps, tabular numbers in a fixed width, written only when
the text changes). The end of the day bar is cosmic purple with a little moon where cosmic starts (8:20 PM). At cosmic
time the chip turns purple and the sun becomes a moon. Tap the chip: the time, when cosmic starts and its price. On
upright phones the chip drops its sun icon and shows a smaller AM/PM, so the top bar keeps the same height as before
(measured at 360, 390, 844x390, 1024 and 1280 wide, with and without an alert chip).
On the back wall, beside the Top Scores board, hangs a **wall clock** (`Clay.wallClock`). Art direction: a 1960s
"atomic starburst" clock over the lanes of a retro alley, in the game's clay: gold rays tipped with bowling balls, a plum
rim with an inked edge, a cream face with bold 12 / 3 / 6 / 9, a bowling-pin hour hand, a minute hand that ends in a
bowling ball, an AM/PM window, and a purple arc on the dial from 8:20 to 10 for cosmic bowling. When the lights go down
it turns black-light: a dark face, a neon rim, glowing hands. It is drawn only (taps go through to the land and the
board), the first-time view on desktop and sideways phones keeps it in frame, and the 3D view hangs the same clock on
its back wall. When the floor reaches the back wall (the last plot), a smaller clock without rays hangs on the strip of
wall above it.

**The cosmic price** (`Sim.cosmicPrice`, `setCosmicPrice`, `COSMIC` in sim.js; FLAG: every number). The player sets the
extra a lane game costs from 8:20 PM: no extra to +$6 in 50-cent steps, on every lane's card under its price and in
Data > Money (with one line on how it works). Saves keep it (`s.cosmicPrice`); a save without it plays at the old +$1.
- The night crowd's fair extra is $2 (stale, poorly rated place) to $3.50 (high buzz and rating). Up to it nobody
  minds; under +$1 a few more come at night. Past it they grumble ("Glow pins are not worth $5 extra.", five lines,
  never the same twice in a row), get grumpier, leave sooner and may write "Too expensive" reviews, fewer pick a lane,
  and fewer come at night (14% a dollar past fair). Past fair + $2.25 they skip the lanes ("We will bowl another night.").
- **Where it is charged:** a walk-up game at the lane, and now also a night game sold at the **Front Desk** (before, a
  party checked in at the desk never paid the +$1: about 90% of night games went through the desk, so a price only at the
  lane would have done almost nothing). **Contract guests and members never pay it** (the deal or the membership
  covers the game), and VIPs never mind it.
- The closing report has a cosmic line ("🌙 Cosmic bowling: 9 games, $81 (+$2 a game brought $18)") with a button to
  the price; Coach Spare suggests raising it after a big, happy cosmic night and lowering it after grumbles.
- The scripted player sets it once a day before the lights go down, 40 cents under fair (rounded down to 50 cents),
  50 cents lower after a night of grumbles: in the campaign it charged +$3 or +$2.50 most nights.

**The numbers** (scripted player, every campaign map x 3 seeds, the price fixed for the whole run;
`node tools/campaign-report.js 3 all --cosmic=3`):

| | Maps won | Golds | Days played | Income a day | Guests a day | Cosmic takings a night | Cosmic games a night | "Too pricey" a night |
|---|---|---|---|---|---|---|---|---|
| Before (old code) | 54/54 | 16 | 293 | $1,461 | 73.9 | (not counted) | | |
| +$1 (default) | 53/54 | 17 | 294 | $1,476 | 74.7 | $39 | 4.3 | 0 |
| +$3 | 53/54 | 15 | 297 | $1,448 | 72.9 | $49 | 4.2 | 0.4 |
| +$6 | 53/54 | 13 | 313 | $1,423 | 73.5 | $26 | 3.9 | 7.2 |
| The scripted player's choice | 54/54 | 15 | 298 | $1,442 | 73.0 | $49 | 4.2 | 0.3 |

Early free play, 16 seeds x 11 days: old $826 a day, +$1 $835, +$3 $818, +$6 $761 (cosmic takings $24, $25, $12 a night).
The default plays as before (one map's lost seed at +$1/+$3/+$6 is the same seed-to-seed noise). +$3 brings about 27%
more from cosmic bowling, with a few grumbles. +$6 cuts cosmic takings by a third, seven "too pricey" a night, and the
maps take longer (more days, fewer golds). **Cosmic bowling is small money:** new lane games start only from 8:20 to
last call (about 9:30), about one game a lane a night, so the price moves a day by about $10 to $25. If Andy wants it to
matter more, the lever is a longer cosmic night (`COSMIC.from`), which changes every map's balance.

Tests: `tests/cosmic.test.js` (in `npm test`: price, old saves, fair price and crowd, where it is charged and where not,
grumbles and walk-aways, 50 grumbles with no repeat, the report, clarity's advice, the scripted player). Screenshots and
the phone playtest: `tests/shots-dec12.js` (390x664 and 844x390 with touch, and 1280x800). Goldens re-exported
(`unity/golden`, the scripted player now sets the price).

## When cosmic starts, and late nights (Dec 12 2026, second round)

Andy: "let users decide when they want it to start with customers complaining its too late or not long enough? and we
could have events like midnight bowl or bowl all night to make more? if we have staff to cover it"

### The cosmic start time (`Sim.setCosmicStart`, `START` in sim.js; FLAG: every number)
The player picks when the lights go down, 6 PM to 9:30 PM in 10-minute steps (10, not 15, so 8:20 PM stays a step), on
every lane's card under the cosmic price and in Data > Money. Saves keep it (`s.cosmicFrom`); a save without it keeps
the old 8:20 PM. The day bar's purple stretch and its moon, the top bar and the wall clock's purple arc follow it.
- **Two crowds pull against each other.** Families find it too dark before their limit (`darkOK`: 7 PM for a grown-up
  crowd, later with more kids and in summer, earlier in winter, never after 8:20 PM). Night owls find it too late past
  theirs (`owlLate`: 8:20 to 9 PM, earlier with more teens and more buzz and rating, later in summer). Within 15 minutes
  of either limit nobody minds.
- **Too early:** kids and families grumble ("Too dark for the kids at 6:05 PM.", "The little one is scared of the dark."),
  leave sooner and fewer kids come while it is dark too early; grown-ups grumble mildly before 6:30 PM.
- **Too late:** night owls grumble from their limit ("Cosmic starts way too late.", "Still waiting for the glow
  pins..."), fewer come from 6 PM on, and a night under 75 minutes is "Barely got one glow game in."
- 8:20 PM is never wrong for either crowd, so **the default plays exactly as before** (free play, the scripted player, 2
  seeds x 12 days: byte-for-byte the same results as main). The sweet spot is the earliest start the families accept:
  more cosmic hours at the cosmic price without the grumbles.
- The closing report's cosmic line counts the grumbles; Coach Spare suggests a later or earlier start after 3 of them,
  one tap to apply. The scripted player starts cosmic at the families' limit (never before 6:30 PM), later after a night
  of "too dark", never past the owls' limit.

Start times on the same saved venue (free play, scripted player, 8 seeds x 4 days each, `/tmp` tool `startpair.js`):

| Start | Fall (few kids: families OK from 7:05 PM) profit a day | cosmic takings | grumbles a day | Summer (more kids: OK from 8:00 PM) profit a day | cosmic takings | grumbles a day |
|---|---|---|---|---|---|---|
| 6:00 PM | $549 | $114 | 22 too dark | $585 | $98 | 24 too dark |
| 7:00 PM | **$779** | $80 | 0 | $664 | $66 | 11 too dark |
| 7:30 PM | $737 | $59 | 0 | $538 | $49 | 9 too dark |
| 8:00 PM | $740 | $34 | 0 | $559 | $31 | 0 |
| 8:20 PM (default) | $701 | $24 | 0 | $577 | $23 | 0 |
| 9:00 PM | $711 | $0 | 20 too late | $578 | $1 | 0 |
| 9:30 PM | $620 | $0 | 21 too late | $493 | $0 | 17 too late |

In the fall the sweet spot (7 PM, at the families' limit) earns about 11% more than the default; too early and too late
both earn less. The summer run is noisier: the grumbles move as they should, but 7 PM still came out ahead on money
despite them, so the families' cost may be a little soft (FLAG: `START.darkMood`, `darkStay`, `darkCrowd`).
From 9 PM almost no cosmic games happen at all: the last lane call is an hour before closing.

### Late nights: Midnight Bowl and Bowl All Night (`LATE` in sim.js; FLAG: every number)
Booked like a coupon day, tomorrow or later, at the Front Desk or in Data > Money; the posters are paid at once ($50 /
$160) and half comes back on a cancel. The day before, the town hears about it (an alert and some buzz); on the day,
more buzz. **Midnight Bowl** stays open to 12 AM, **Bowl All Night** to 2 AM (needs a star). 2 AM, not dawn: that is one
extra shift's worth of hours, the late crowd thins after midnight, and the crew still has to work the next day.
- **The clock:** the day is longer on a late night and runs at the same pace (an hour is still 10 sim seconds, 2 real
  minutes at 1x), so every per-hour rule (wear, needs, stress, arrivals) stays true and only the closing moves. The top
  bar reads 12:45 AM, the day bar is as long as tonight (the late hours a deeper purple), the wall clock turns to AM and its
  cosmic arc runs on past 12. The lane schedule, last call and the evening wind-down follow tonight's closing time.
- **The late hours** are cosmic hours at the cosmic price, with a late crowd (no kids; more of them, fewer after
  midnight) that pays $6 at the door, and a later last call (36 minutes before closing) so the event's hours are used.
- **The late crew:** after 10 PM only the crew works: one for each post the night needs (Desk Clerk when there is a desk,
  Janitor, Security when Marge is about, a Server if you have servers). Ask them ahead (`askLate`, or `fillLate` for the
  least stressed on each post); a worker over 70 stress says no. They are paid 1.75x their hourly rate (at least $20
  each), in that day's wages, and come in tired the next morning (+4 stress a late hour). The Front Desk card, Data >
  Money and the staff calendar show who stays and who is missing, with one tap ("Ask them to stay late") or Hire.
- **Short-handed:** each missing post makes every guest grumpier by the minute ("Where is everybody?"), word gets round
  and fewer come, unhappy guests want $10 back on the way out, and the floor is left messier for the morning (twice as
  messy with no janitor).
- The closing report has a line: "🌌 Bowl All Night (until 2 AM): $228 after 10 PM (door $78) · late crew $42 · posters
  $160 = +$26 ..." with who was missing and the mess. The scripted player books a Midnight Bowl for Fridays and Saturdays
  (Bowl All Night on Saturdays from 2 stars) once it has a rested worker for every post, hires the post it lacks when the
  place is doing well, asks the crew, and never sends tonight's crew home.

The numbers: the same saved venue played with and without a late night (free play, scripted player; venues from day 16
and day 22, 3 seeds x 2 start days each; "per night" = takings after 10 PM minus late wages, posters and refunds;
"two days" = the event day plus the morning after, against no event):

| | Per night (day 16 / day 22 venue) | Two days vs no event | Refunds | Mess left |
|---|---|---|---|---|
| Midnight Bowl, crew set | +$128 / +$66 | +$209 / +$225 | $0-2 | 13-14 |
| Midnight Bowl, nobody asked | -$221 / -$236 | -$850 / -$532 | $351-379 | 27-29 |
| Bowl All Night, crew set | +$335 / +$495 | -$77 / +$290 | $0 | 15-17 |
| Bowl All Night, nobody asked | -$78 / -$146 | -$778 / -$597 | $428-477 | 28-32 |

A staffed night earns clearly more than a normal one; a short-handed one loses money. Bowl All Night pays most on the
night, but the tired crew and the mess take some of it back the next day. On a small, new venue (3 lanes) a night
roughly breaks even (playtest: -$9 to +$50): late nights are for a place with the lanes and the crew for a crowd.

Tests: `tests/late.test.js` (in `npm test`: the start's steps, saves and neutral default, both crowds' grumbles with no
line twice in a row, the coach's one-tap move, booking rules, a night past midnight to 2 AM, the crew and who works after
10 PM, pay, a staffed and a short-handed night, the morning warnings, save and Continue at 11 PM, the scripted player).
Screenshots and the phone playtest: `tests/shots-dec12b.js`. Also fixed: Data > Money's cosmic price slider from the
first round showed but was not wired up.
