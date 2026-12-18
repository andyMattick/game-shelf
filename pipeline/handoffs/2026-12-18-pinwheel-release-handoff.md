# Pinwheel: handoff for the release builder (itch.io / Steam), Dec 18, 2026

From the arcade suggestion export (IDs 9, 21, 22) plus one owner requirement. **Nothing here is built yet**; this is
where each item lives in the code today and how I would approach it. Written by the Lanternmoor / Frame Job builder,
who did not change any Pinwheel file.

Where the code is: `game-shelf/games/pinwheel/` (there is no `games-src/pinwheel`; the pipeline uses
`pipeline/adapters/pinwheel.api.js`). Rules and simulation: `src/sim.js` (pure, seeded; `Sim.*` exports at the end,
about line 6234). Screens: `src/game.js`. Advice and checklists: `src/clarity.js`. Scripted player for tuning:
`src/autoplay.js`. Optional modes: `src/modes.js`. Steam: `steam/`, `main.js`, `preload.js`, `docs/STEAM_CHECKLIST.md`.
Line numbers below are from `origin/main` on Dec 18.

Before you start: read `pipeline/briefs/12-first-attempt-bar.md` and `pipeline/LESSONS.md`. Every rule change goes
through `Sim` (so the autoplayer, the goldens and a Unity port see it), and needs the campaign tuning run that the README
describes ("Campaign tuning after the Dec 7 rules") and re-exported goldens.

## 1. Marge's shop: visit it and steal the item back (#9)

**Today.** Marge steals balls (`theftBy` / `steal`, `src/sim.js` ~3555 and ~3952; her own visits in `margeS` and the
code after it, ~3568-3605; her crew ~3662-3694). Her stolen count drives her **empire** (`EMPIRE`, ~3618; `margeGrow`
~3644): stage 1 car trunk, 2 food truck, 3 a surplus bowling store next door. Each stage takes a cut of your shop, food
and rental takings (`margeCut` / `margeTake`, ~3640). The only counterplay is **Report her** (`reportMarge`, ~3701: $150,
shuts her for 3 days, delays her growth) and your own **Pro Shop**. Her stand is drawn outside the building at
`EMPIRE.spot[stage]` (`drawMargeStand`, `src/game.js` ~2768) and listed in Data > Balls ("Marge's empire" panel,
`margePanel`, ~2744). Stolen balls leave `s.inv.balls[w]` for good; `s.stolen.w[w]` counts them by weight.

**Approach.**
- Make her stand a place: a tap target on the floor map at `EMPIRE.spot[stage]` (the floor already has tap targets for
  objects; `src/game.js` ~3237 already pushes a `{ t: 'marge', ... }` hover entry for the stand, so start there). Tap ->
  a card: what she has of yours (her stolen balls by weight, kept as a new `M.stash = { w: count }` that `theftBy` and
  the crew fill), and two choices.
- **Steal it back** (new `Sim.raidMarge(s)`): pick a time when she is not watching (stage 1: she leaves the car between
  customers; stage 2-3: a short window shown on the card, e.g. "she is restocking for 40 s"). Success moves up to N balls
  from `M.stash` back to `s.inv.balls`, cuts `M.stolen` (so her empire can shrink a stage: add the reverse of
  `margeGrow`) and costs time on the floor (the player is away from the desk; use the same "away" idea as the booked
  party's `g.away`). Failure: she spots you, a small buzz/rating hit and she bans you for a few days (mirror of her
  `M.banned`). Keep it seeded: use `mhash` like her other rolls so the game's dice don't shift.
- **Buy it back** as the safe option (cheaper than new balls).
- Make sure Report her and the raid don't stack into a free win: one raid a day, none while she is shut.
- Autoplayer: add a `raid` choice next to `margeAction` (`src/autoplay.js` ~215) and re-run the campaign tuning; Marge
  must stay a real nuisance (README tuning table).
- Screenshots at 390x664 and 844x390: the stand with its tap target, the card, a success and a failure.

## 2. Goals frame: clicking "what is missing" does nothing (#21)

**Cause (found).** The goals panel is rebuilt with `innerHTML` in `refreshGoals` (`src/game.js` ~1503-1519;
`$('goals').innerHTML = ... sitGoalsHTML() ...`). `sitGoalsHTML` (~1103) writes the League HQ "📋 Get ready" rows with
`getLinkHTML(...)` buttons (`<button class="mini getmiss" data-getmiss="...">Get what's missing</button>`, ~594), but
nothing binds a click to `[data-getmiss]` inside `#goals`. Those handlers exist only in the Data modal (~814) and the
Get ready card (~1134). So in the goals frame the button looks live and does nothing.

**Approach.**
- One delegated listener, set once: `$('goals').addEventListener('click', e => { const b = e.target.closest('[data-getmiss]'); if (b) { e.stopPropagation(); getMissing(b.dataset.getmiss, false); } })`.
  Delegation matters because `refreshGoals` replaces the HTML every tick, which would drop per-button handlers.
- `Sim.needKey` (`src/sim.js` ~4632) returns '' for needs you can't buy on a screen (staff, a course, a film), so those
  rows show no button at all. Give them a plain "How to get it" line instead (Clarity already has the words for most).
- Tap feedback (brief 12: every tap does something visible): `getMissing` already says "Tap X (outlined in gold)" for
  build items; make sure the Data screens it opens scroll to and flash the row (`needFlash`).
- Add a browser test: tap every "Get what's missing" in the goals frame and check a screen opens.

## 3. Air hockey: entrances on the left and right (#22)

**Today.** Air Hockey is `DEFS.airhockey` (`src/sim.js` ~135): 2 x 1 tiles, `cap: 2`. Guests walk to `accessOf(o)`
(~1028), the middle of the front edge, so both players queue and play from the same spot below the table. The art is
`ST.airhockey` / `DY.airhockey` in `src/clay.js` (~630): the mallets are drawn at the left and right ends, so the people
don't match the game.

**Approach.**
- Give a definition optional access points: `DEFS.airhockey.ends = true` and a `Sim.accessPoints(o)` that returns the
  tiles beside the two short ends (left and right in the table's own frame; use `localCell` so a turned table turns its
  ends with it). Player 1 walks to one, player 2 to the other; `accessOf` stays the default for everything else.
- Placement check: both end tiles must be walkable floor (the build preview should show them like it shows the front
  access tile today, and refuse a spot with a wall at either end).
- Drawing: while `using`, put each player on their end facing the table (the same way `seatAtTable` in `src/game.js`
  ~2483 places bowlers), and let the clay mallets follow them.
- Pathing: queueing guests wait at the nearer end; check that two tables side by side still leave the ends reachable.
- Screenshot two players mid-game at phone size, and a turned table.

## 4. Owner requirement: configurable tournaments and leagues, with defaults

**Today.**
- **Tournaments** are one fixed size: `TOURNEY = { size: 8, games: 3, entry: 35, prize: 200, cooldown: 3 }`
  (`src/sim.js` ~4521), started by `tourneyStatus` / the start function right after it (~4522-4541) and shown in Data >
  League (`src/game.js` ~770: "Host a 8-player tournament ..." and one Host button). `tourneyWindow` (~3331) reserves
  the lanes.
- **Leagues** are contracts: `CTYPES.league` (`src/sim.js` ~4566: League Night, 8-10 bowlers, pay 760) booked through
  `makeOffer` / `bookContract` (~4716 / ~4781), plus the League HQ map's scripted calendar (`s.sit.hq`, ~759-812) and the
  Championship Town map's Open rounds (`bqual`, `bsemi`, `bfinal`). There is no "season" a player sets up.

**Approach.**
- One settings object per event, with defaults, saved in the game: `Sim.TOURNEY_DEFAULT` (today's numbers) and
  `Sim.LEAGUE_DEFAULT` (for example weeks 6, night Tuesday, lanes 4, teams 8, games 3, entry, prize split). A player who
  never opens the setup gets exactly today's behaviour; the goldens should not change for that path.
- **Tournament setup** card in Data > League: lanes (2 to what you own), bowlers (4 / 8 / 12 / 16, as lanes allow),
  games each (1 to 5), entry fee, prize pool and how it splits (winner takes all, top 3), cooldown fixed. Validate in
  `Sim` (a `tourneyCheck(s, cfg)` beside `tourneyStatus`, with checklist lines for Clarity) and carry `cfg` into
  `s.tourney` so standings, the lane reservation and payouts read it, not the constant.
- **League setup**: weeks (4 to 12), which day(s) of the week, lanes per night, teams and bowlers per team, games a
  night, fees, a season prize and standings. Build it on the existing contract system: a league is a recurring booking
  that `bookContract` places on the calendar for every week of the season (so readiness checks, Get ready rows and
  short-handed runs all work unchanged), plus a season table (`s.leagues[]`) updated after each night.
- UI: a 2-step card (choose, then confirm with the calendar preview), 44 px controls, steppers not free text, and a
  "Use the usual" button that fills the defaults. Show it on the calendar (the existing timeline colours, `TL_COL.league`).
- Autoplayer: keep using the defaults so the campaign tuning stays comparable; add a separate run with a few configs
  to check nothing breaks (no league bigger than the lanes, no prize bigger than the till).
- This is a feature a player sees: under the shelf's "less, not more" spirit it folds into the existing Data > League
  tab, not a new screen.

## Not checked
I read the code, did not run Pinwheel's tests or play it. Line numbers move: search for the names given.
