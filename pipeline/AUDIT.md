# Audit: the gates and the walkthroughs (Dec 1, 2026)

The first run of the pipeline's scripted gates on all 17 games in `games-src/`, and the walkthrough audit Andy asked for:
"Can we do a check on the other games to see if a walkthrough would be beneficial, and make that part of future
developments?" (Yes: it is now stage 6 of the pipeline, `briefs/06-explain-itself.md`.)

How this was made:
- **The gates:** `node pipeline/checks/run-all.mjs --all games-src` (rerun it any time; about a minute, no tokens).
- **The walkthrough audit:** each game's How to play, start screen and rules (README, DESIGN), the explain check, and a
  short browser probe. For every game, the probe started a game against bots on desktop 1280x800 and took screenshots at
  start, after about 10 s and after about 25 s. It recorded how many buttons were on screen and whether a line told you
  what to do. For two games (Breach Line, Rebels & Redcoats) the probe opened How to play instead of a game, so for them
  the earlier review screenshots were used. Nobody played a whole game here: that is stage 7, the fresh-eyes playtest.

## 1. The gates

| Game | unity | kit | explain (of 7) | pacing | tests |
|---|---|---|---|---|---|
| ai-game (Signal and Noise, coming soon) | WARN | **FAIL** | WARN 1 | WARN | **FAIL** |
| breach-line | WARN | PASS | WARN 3 | PASS | PASS |
| chopper-game (Strata Strike) | WARN | PASS | WARN 1 | PASS | WARN |
| end-of-track | WARN | PASS | WARN 5 | PASS | PASS |
| iron-fronts | WARN | PASS | WARN 2 | WARN | WARN |
| iron-veil | WARN | PASS | WARN 1 | PASS | WARN |
| jesse-james | WARN | PASS | WARN 1 | PASS | PASS |
| last-fleet | WARN | PASS | WARN 6 | PASS | PASS |
| last-stand | WARN | PASS | WARN 2 | PASS | WARN |
| legions-of-rome | WARN | PASS | WARN 2 | PASS | **FAIL** |
| midnight-manor | WARN | PASS | WARN 1 | PASS | WARN |
| outlaw-trail | WARN | PASS | WARN 2 | WARN | PASS |
| rebels-redcoats | WARN | PASS | WARN 2 | PASS | **FAIL** |
| rust-runners | **FAIL** | PASS | WARN 1 | PASS | **FAIL** |
| silent-deep | WARN | PASS | WARN 1 | PASS | PASS |
| sky-aces | WARN | PASS | WARN 1 | PASS | **FAIL** |
| spirit-76 | WARN | PASS | WARN 2 | PASS | **FAIL** |

**What the table says:**
- **unity:** all 17 engines load in a bare JavaScript context (no browser), finish all-bot games, keep plain-JSON
  state, and replay **exactly** from their action logs; a JSON save taken mid-game carries on exactly. That is the core
  of "Unity plug-in easy", and it already holds. Every game is WARN only because none ships its own `api.js` yet (the
  pipeline's shims in `adapters/` stand in). The one FAIL:
  - **Rust Runners:** the bot (`RR.botOrders`) draws from the game's own dice generator (`st.seed`), and the UI calls
    it on the live state, so a log of the moves alone doesn't replay the game. The fix is about one line: give the bot
    a copy, or its own generator.
  - Smaller warnings: **Breach Line**'s `newGame` puts the clock in the game id (`Date.now`), so it isn't the same twice
    for one seed; **Outlaw Trail** writes `toLocaleString()` money into its log text (9 places; it differs by machine), and
    its heist orders skip `OT.apply` (they call `OTScene.order` directly; the shim records them, see UNITY.md);
    Breach Line, Jesse James, Last Fleet, Legions of Rome and Outlaw Trail leave `undefined` fields in effect records
    (harmless, tidy for a C# port).
- **kit:** every game but Signal and Noise has save.js, the Continue card, the pause sheet, turn alerts and no secret
  keys. Signal and Noise (set aside, "coming soon") has none of the save kit yet.
- **tests:** the no-peek FAILs are **Legions of Rome, Rebels & Redcoats, Spirit of '76, Rust Runners and Sky Aces**: all
  have hidden information (secret bot personalities, hidden targets, secret picks) and no test that the bots don't peek.
  Signal and Noise also has no browser test. WARNs: no `tests/smoke.js` (8 games have other browser tests), no save test
  (Iron Veil, Last Stand, Rebels & Redcoats, Spirit of '76).
- **explain** is a warning only for games built before stage 6 existed. Only Last Fleet (6 of 7) and End of Track (5 of
  7) have a tour and an advice line.
- **pacing:** Outlaw Trail has no Fast bots setting or pacing test (it runs in real time, so the bot-pacing rule fits
  it differently: its Marshal acts on the map, not in turns). Signal and Noise has none of it.

## 2. The walkthrough audit

What each game has now (from the explain check and the screens):

| Game | Tour | 💡 advice | Cards on hover/tap | Intents | Checklists | How to play | First screen says what to do? | Buttons on the first turn |
|---|---|---|---|---|---|---|---|---|
| Outlaw Trail | no | no | no | no | yes (cards say why they can't be played) | yes (help panel) | gang pick: yes; heist: a hint line per rider | 19 at gang pick, ~15 in a heist |
| Iron Fronts | no | no | yes | no | no | yes (~670 words) | the buy panel explains A/D/M; nothing says what to buy | 26 |
| Breach Line | no | no | yes | **yes** | no | yes (~740 words) | yes: "Play cards, then give each mech an order" | ~15 |
| Legions of Rome | no | no | yes | no | no | yes (~750 words) | yes: "March. Tap a province…" | 14 |
| Last Stand: 1999 | no | no | yes | no | no | yes (~700 words) | the invaders go first: a long watch before your first turn | 10 |
| Silent Deep | no | no | no | no | no | yes (~490 words) | yes: "plot the Nautilus's course, depth and one action" | 26 |
| Chasing Jesse James | no | no | no | no | no | yes (~510 words) | yes: "Tap a lit stop." | 15 |
| Sky Aces | no | no | no | no | no | yes (~460 words) | yes: "Take off (as many as you like), then roll" | 6 |
| Strata Strike | no | no | no | no | no | yes (~490 words) | yes: "Your turn: 3 orders." | 14 |
| Rebels & Redcoats | no | no | yes | no | no | yes (~510 words) | yes (from its code): "Your turn … Tap one of your armies" | 8 on the start screen |
| Spirit of '76 | no | no | yes | no | no | yes (~470 words) | a battle briefing ("To arms!"), then "Tap one of your units. You have N orders" | 9 |
| Iron Veil | no | no | no | no | no | yes (~590 words) | yes: "Pick a piece below and tap a square, or place the ones you care about…" | 23 (setup) |
| Rust Runners | no | no | no | no | no | yes (~870 words) | yes: "Pick where your Big Rig goes with the 5…" | 13 |
| Midnight Manor | no | no | no | no | no | yes (~820 words) | yes: "Tap a glowing door to explore…" | 13 |
| End of Track | **yes** | **yes** | yes | no | no | yes | yes (and the route choices A/B/C) | 33 |
| Last Fleet | **yes** | **yes** | yes | no | **yes** | yes | yes, the tour starts by itself | 31 |
| Signal and Noise | no | no | no | no | no | a short one | case files say what each choice does; not why you'd pick one | 5 |

### Each game: how confusing it is for a first-timer, and the verdict

**Outlaw Trail: walkthrough needed, HIGH benefit.** The most systems on the shelf: the run map, scouting, the Marshal's
spread, a real-time heist with suspicion and an alarm, the chase, the hideout and town, gear and trick cards with a poker
hand, paying the gang, the collection, and a 1-v-1 mode. It is also the Steam candidate, where the first 10 minutes
decide reviews. A walkthrough should cover:
- a short scripted first job (a small store): move, pause (Space), pick a lock, talk someone down, grab a bag, ride out;
- the run loop on the map (plan → job → escape → hideout/town) and what heat and notoriety do to the Marshal's men;
- trick cards: play one now, or hold it for the poker hand (what a pair or a flush gives);
- the alarm: what raises suspicion, what happens when it goes off, and when to run;
- paying the gang (riders leave when unpaid) and what money is for now that it no longer buys gear.

**Iron Fronts: walkthrough needed, HIGH benefit.** The heaviest rules: 12 unit types, a five-step turn (buy, combat
move, battles, non-combat move and landing planes, placing), victory cities, and the options (Signals codebreaking with
orders, decoys and reactions; event cards; weather). The first thing a new player sees is a shop of 12 units with
attack, defence and move numbers and a "Buy nothing" button. Cover:
- the turn's five steps, each as a tour step on the real map, and which step you are in;
- what to buy first and why (an advice line: "Kiev is outnumbered 3 to 1: infantry holds it cheapest");
- a battle forecast before you attack (the odds and likely losses as a card);
- the plane landing rule as a checklist ("✗ no friendly land within 2 moves: this fighter would be lost");
- Signals, when that option is on: orders, decoys and reactions explained the first time they appear.

**Breach Line: walkthrough needed, HIGH benefit.** Already strong on intents (arrows and "Next Hive turn:" cards), so
you can see the threat. What a new player can't see is what to do about it: cards hit by **colour and ring**, mechs take
orders and gain XP, walls and cities, bosses in phases, and the dive into the rift. Cover:
- matching a card to a bug (colour + ring), with the reachable bugs lit when you pick a card;
- the three mechs: orders, armour, docks and repair, XP and gear;
- the 💡 line: "The red bug in the Shelf smashes Port Halden's wall next turn: your Red Railgun reaches it";
- bosses and when to dive: the raid, the Mother's phases, getting the diver back;
- a checklist on the Dive button ("✗ a boss is still up").

**Legions of Rome: walkthrough needed, HIGH benefit.** Leaders who lead legions (and troops left behind), mustering,
roads, cavalry moves, galleys, buying cities, roads and walls, tribute and rising prices, weather, treaties with the
oathbreaker penalty, the arena, and two ways to win (capture every Caesar, or points in an X-year war). Cover:
- muster: a leader leads one legion of up to 7; troops without a leader can't march;
- the buying phase: what a city, a road, walls and a galley each give, and why prices double;
- treaties and the penalty for breaking one;
- the two ways to win, with a points tracker in the X-year war;
- an advice line ("Your Caesar is in Hispania with only 2 units: Caesar Livia's legion is two provinces away").

**Last Stand: 1999: walkthrough needed, MEDIUM-HIGH benefit.** Three invaders take their turns before America's first
one, so a new US player watches a long bot sequence without knowing what matters. Laser towers, partisan cards and the
invaders' supply rule are new to most players. Cover:
- the goal on both sides (18 of 30 cities in 10 rounds) and a city counter that says who is ahead;
- a short "while you were away" summary after the invaders' turns (cities lost, where they landed);
- laser towers: where to build and what they reach (a range ring);
- partisan cards and the supply rule (units cut off from their own territory);
- as an invader: landing zones, reinforcements and the advance.

**Silent Deep: walkthrough needed, MEDIUM-HIGH benefit.** The order panel has 26 buttons on the first turn. Speed,
depth, battery and wake all change what the fleet can hear, and the fleet's side reads buoys and ripples. The fun
(was that ripple the Nautilus or the squid?) depends on understanding noise. Cover:
- your wake: each speed, how loud it is, what Deep hides, and the battery cost;
- the secret objective and how to finish it;
- (fleet) buoys, readings and ripples: what a reading tells you, and that monsters make ripples too;
- salvos and charges: where they land and when the Nautilus is out of reach;
- a forecast line ("At Cruise in Shallow water, buoys within 7 hear you: 3 are in range").

**Chasing Jesse James: MEDIUM benefit.** Scotland Yard is familiar, and the first prompt is clear ("Tap a lit stop"),
but our own rules aren't: recognized → new clothes and a stolen horse, the direction a horse ride shows, robbing banks
(reward and a hot trail), walking for free. Cover:
- as Jesse: the four ways to travel and tickets; the show-yourself rounds; robbing a bank and what it costs you;
  being recognized and the two errands;
- as a lawman: reading the travel log, where he can be (the possible stops lit), and closing the net;
- an advice line for the posse ("He took a train last: 9 stops are possible").

**Sky Aces: MEDIUM benefit.** The start is clear (take off, then roll) and only 6 buttons, but the flight rules aren't
obvious: dice per plane in the air, cards spent on turns and bursts, hidden targets, flak guns that may be duds,
landing when you run out of cards. Cover: what a roll and a card do in a flight; finding and bombing targets (keep a
Burst card); flak and duds; landing to refuel cards; an advice line ("Kestrel 2 has 1 card left: land at your airfield").

**Strata Strike: LOW-MEDIUM benefit.** Simple turns (3 orders), but the hunt cycle (satellites hit choppers, choppers
hit hovercraft, hovercraft hit subs, subs hit satellites) and four stacked layers are the one big thing to learn.
Cover: the hunt cycle on a card for every unit ("hunts: choppers · hunted by: subs"), the targets lit when you pick a
unit, how to hit an HQ, and the wrap-around for satellites.

**Rebels & Redcoats: LOW-MEDIUM benefit.** Two moves a turn on one map; the win conditions differ by side. Cover: each
side's way to win (with a tracker), sailing for the British, skirmish cards, and when a side gives up after quiet turns.

**Spirit of '76: LOW-MEDIUM benefit.** Each battle has its own goals and a briefing. Cover: orders and officers
commanding the units next to them, move then fire or charge, terrain that ends a move, and the campaign rewards that
carry to the next battle.

**Iron Veil: LOW benefit.** Stratego is well known. Cover only: the setup (presets, Fill the rest), the rank list on a
card, the two-square rule, and the options (crawling bombs, powers, fading memory) the first time they're on.

**Rust Runners: LOW benefit.** One clear decision a turn and a good prompt. Cover: the storm, the drone, wrecks, and
that picks are secret until everyone is Ready (the reveal already teaches it).

**Midnight Manor: LOW benefit.** A family game with a clear prompt ("Tap a glowing door to explore…") and 3 actions.
Cover: keys and chests (only 2 of 7 hold treasure), Search cards, and getting the gold out the front door.

**End of Track: LOW benefit (done).** It has the tour, the 💡 line, route choices and cards. Small gaps: a checklist on
blocked actions ("Build: ✗ 2 more timber"), and a Node `tests/explain.js` like Last Fleet's.

**Last Fleet: LOW benefit (done).** The reference. Small gap: intents for the Swarm (which worlds the next infestation
can hit), the one thing the explain check doesn't find.

**Signal and Noise (coming soon): MEDIUM benefit, later.** The case files say what each choice does, but not why you
would serve one machine over the other, or what your hidden agenda wants. It also lacks the save kit and tests.
Walkthrough when it comes off the "coming soon" shelf.

## 3. Which games get walkthroughs first

Ranked by benefit, then by how close each game is to Andy's plans (Steam, new games, the games he plays):

1. **Outlaw Trail**: most to learn, real time, and the Steam candidate.
2. **Iron Fronts**: the heaviest rules; its first screen is a 12-unit shop.
3. **Breach Line**: the newest co-op game; card colour-and-ring matching and the dive.
4. **Legions of Rome**: many systems and two ways to win.
5. **Last Stand: 1999**: the long first watch; lasers, partisans, supply.
6. **Silent Deep**: noise and wake are the game; 26 buttons on the first turn.
7. **Chasing Jesse James**: our own rules on top of a familiar game.
8. **Sky Aces**.
9. **Strata Strike**.
10. **Rebels & Redcoats**.
11. **Spirit of '76**.
12. **Iron Veil**.
13. **Rust Runners**.
14. **Midnight Manor**.
15. **End of Track** (small gaps only).
16. **Last Fleet** (small gaps only).
- **Signal and Noise**: when it leaves "coming soon".

Each walkthrough follows `briefs/06-explain-itself.md`, then a fresh-eyes playtest (`briefs/07-fresh-eyes-playtest.md`).
None were built in this pass: Andy picks the order.

## 4. Fixes the gates asked for (not made here: no game code was changed)

1. **Rust Runners:** the bot must not draw from the game's dice (one line); add a no-peek test (secret picks).
2. **No-peek tests** for Legions of Rome, Rebels & Redcoats and Spirit of '76 (hidden bot personalities) and Sky Aces
   (hidden targets and flak): shuffle the hidden parts in the sim and check the bot's move doesn't change, as Iron
   Fronts' and Last Stand's sims already do.
3. **Breach Line:** the game id without `Date.now` (use the seed and a counter), so `newGame(seed)` is the same twice.
4. **Outlaw Trail:** fixed-format money text instead of `toLocaleString()`; route heist orders through `OT.apply` (or
   ship an `api.js` that does, like the shim).
5. **Signal and Noise:** the save kit, a smoke test and a no-peek test before it leaves "coming soon".
6. A `tests/smoke.js` for the 8 games that have only other browser tests, and save tests for Iron Veil, Last Stand,
   Rebels & Redcoats and Spirit of '76.

Also seen while setting this up: the repo's `.github/workflows/deploy.yml` still deploys to **Netlify** on every push to
main, though the shelf moved to Cloudflare because Netlify's credits ran out. It will fail (or use credits) on each push.
Andy may want it removed or switched off; it's a sensitive path, so it was left alone.
