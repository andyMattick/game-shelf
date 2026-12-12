# Pinwheel Fun Center: gameplay plan (Dec 7 2026)

Andy, after his brother played to day 17: "All it is is just money rolling in. There's no gameplay." And: "If you just
let a bowling alley go, eventually it's going to fall into disrepair... if you're not controlling it, then it should be
more of a chaotic mess."

**Direction: the player is always managing decline and chaos, not watching money roll in.** Everything below is ranked
around that, by fun per effort. Each item says what the player does and how often, what goes wrong if he doesn't, and the
size of the job (S = a day or less, M = 2 to 4 days, L = a week or more, XL = several weeks).

Items marked **BUILT** went in with this pass; the rest are proposals for Andy to choose from.

---

## 1. Left alone, the alley slides into chaos (BUILT: core; tuning and more content still to do)

Five named rules in `src/sim.js` (constants `DECLINE`, flagged for tuning), each visible on screen with a Coach Spare
warning and something the player can do:

| Rule | What happens | What the player does | Where it shows |
|---|---|---|---|
| **Novelty fades** | Buzz (0-100) drops every day nothing new happens (7 a day, faster after several stale days); each attraction's appeal drops 5 a day. Arrivals scale with buzz (0.55x to 1.15x). | New attractions (+10 for a new kind), events and bookings (+4 to +10), a Theme Night ($250, +18, every attraction feels new, 2-day cooldown) or Flyers ($120, +10). | **Buzz** meter in the top bar, appeal % on each attraction, Coach tip under 50. |
| **Wear beats maintenance** | Wear speeds up with age (up to 2.6x); repairs only reach 100 - 1.5 x age (floor 55%). | **Replace** old equipment (40% of its price): age 0, 100%, feels new. | Inspector: age, appeal, "best repair now"; Coach tip at 10+ days. |
| **Theft and mischief** | Balls and pins go missing, rental shoes don't come back. Worse with unhappy guests, a messy floor and nobody watching; staff, cameras and Security cut it. | Shoe deposit (shoes come back, guests grumble a little), Ball Lockers, Security Cameras, a Security guard (now 1 star). | Theft moment on the floor (a thief sneaks off with a ball), toast with "Show me", Trouble today list, missing stock in the ball report, Coach tip. |
| **Neglected activities close** | Broken, wrecked (under 15%), filthy or missing pins for two days: it shuts. A repair no longer works. | **Restore** it (25% of its price). | Striped CLOSED tape on the floor, toast, Coach tip (priority 93). |
| **Mess spreads** | Unhappy guests litter 2.5x; litter, broken and closed things near guests make them unhappier. | Janitors, bins, fixing things. | Litter, moods, reviews. |

Numbers (scripted competent player vs an idle owner who builds and never touches it, free play, 20 days, seed 1):
see the report table in README ("Decline and chaos: the numbers"). The idle alley's income falls to near zero by
day 5-6 and stays there, buzz bottoms out at 5, five attractions closed; it is not a game over (cash stays positive).
The attentive player holds buzz between 50 and 93 and grows income from about $300 to $2,000 a day.

Still to do (M): more theft kinds (a lost child, a fight in the arcade), per-attraction "theme refresh", and a monthly
"inspection" that grades how well the place is kept.

## 1b. Marge, her empire and her crew; the Pro Shop (BUILT, Dec 7 2026)

Andy's brother's favourite ball thief, made real. All numbers are FLAGs at the top of the Marge block in `src/sim.js`
(`MARGE`, `EMPIRE`, `CREW`, `PROSHOP`).

| Piece | What happens | What the player does |
|---|---|---|
| **Marge** | A regular from day 3, every 2 to 4 days, big handbag and sunglasses. Tries to walk off with 1 ball (more as she gets bolder: up to 3). Toast: "Marge is at it again! 🎳👜". | Security and Cameras catch her: walked out, banned 3 to 4 days, back in a new disguise. Ball Lockers keep her to one ball. |
| **Her empire** | Driven by balls stolen: the **car** at 10 (sells from her trunk in the lot), the **food truck** "Marge's Snacks & Spares" at 25, the **shop** "Marge's Bowling Surplus" next door at 50. Each takes a bite of the alley's takings: shop and shoe-rental 5% / 10% / 15%, food 5% at the truck and 8% at the shop. The shop runs its own coupon days (every 5 days, 12% fewer guests that day). Each stage gets a toast with Show me, a Coach Spare line and a step on the Data > Balls "Marge's empire" timeline. | **Report her** ($150): her stage shuts for 3 days (no bite, no coupon day) and the next stage moves 5 balls further off. Catching her moves it 3 further off. Her stage never goes backward. |
| **Her crew** | Accomplices: 1 at the food truck, 3 at the shop (Dwayne the nephew in a hoodie, Bev the "cousin" in a tracksuit, Gordo the brother-in-law with a fanny pack...). Each visits every 2 to 4 days, steals a ball for her ("Marge's nephew Dwayne grabbed a 12-pounder!") and stands at her stand. | Security and Cameras catch them: banned 3 days, and her next stage moves a ball further off. Caught twice, a helper quits and she has to hire someone new (2 days). The panel lists each helper with their catch count. |
| **Pro Shop** (new, 1 star, $1,100) | Bowlers stop on the way out and buy a ball, shoes, gloves or a bag. It needs stock (Data > Balls, $8 an item, up to 40) and a Desk Clerk or a Server on staff. Marge robs its shelves too. | Stocked, staffed and priced at or under the usual $15, it wins back up to 70% of Marge's customers (her bite shrinks to match); dear or empty, little or none. |

## 1c. Calm pass (Dec 7) (BUILT)

Andy: "pinwheel is a lot of fun, but it is also A LOT! it feels like you can never take a breath and that EVERY piece of
info needs to be read." Then: "let's go with NO pop-ups, but keep the flashing alerts and the coach's cards. also, focus
on the ability to click on a game object and fix it without opening a card." And: "let's move the log book to the end of
day report WITH suggestions on how to fix problems that weren't fixed."

**Calm play is the default** (new and old saves alike; it is a device setting). Settings > **Show me everything** brings
back every toast, card, banner and number exactly as before.

**Audit: everything shown during a normal day, and where it went.** DECIDE = needs the player now; GLANCE = useful at a
look; LOG = history nobody needs live. (Phone portrait, phone landscape and desktop show the same items; phones put the
build list and the goals/inspector in drawers.)

| Item | Tag | Calm play now |
|---|---|---|
| Waiting guest problems (lost child, manager, dispute, spill, cake, suspicious guest, stuck kid / jammed dispenser, VIP): toast + "Handle it" card | DECIDE | The marker on the floor flashes; **one tap on it** does the sensible fix; long-press (right-click) offers the other answers and "Always do this" right at the spot. No card, no toast. |
| Front Desk check-in card | DECIDE | Hidden. The desk flashes 🛎; **tap the desk** to check the next party in on Coach's lane; long-press for another lane, no lane, or turn away. |
| Event requests (order the cake, oil the lanes...) | DECIDE | The lane flashes 🎂; tap the lane to do it. |
| Broken, worn or closed attractions; missing pins | DECIDE | Flashing 🔧 / 🚧 badge (and a dashed red outline when broken); **tap it**: sends a free handyman, or repairs for $75, or restores. Long-press picks. ⏳ while the handyman is on his way. |
| Staff requests (day off, swap, double) | DECIDE | The worker flashes 📅; tap them to say yes; long-press for no. Logged. |
| Stressed worker who may quit | DECIDE | The worker flashes 😵; tap to send them on a break (long-press: send home). |
| Upset guest | GLANCE | A small flashing 😠 over their head; tap for a free soda ($3). |
| Litter, spills | GLANCE | On the floor as before; tap litter to send the janitor (or a $10 clean-up). |
| Sick calls, holes in the rota, hire suggestions | DECIDE | Coach Spare's card (kept exactly as it was) and the closing-time report. |
| Coach Spare advice card, "on fire" chip, tutorial card | GLANCE | **Kept as they are** (the coach's cards). Their "Do it" for the desk or a problem does the tap fix. The tutorial's check-in step says "tap the desk". |
| Top bar: cash, day + time bar, rating | GLANCE | Kept: the slim strip. |
| Top bar: guests, buzz, value, stars | GLANCE | Behind ⋯ (tap it to show every number). |
| Mood | GLANCE | One face in the strip (😄 🙂 😐 😟). |
| "Things to fix" | GLANCE | A flashing ⚠ N in the strip; tap it to pan to the most urgent one. |
| Hint bar under the top bar | GLANCE | Hidden (Coach Spare's card says the same thing). |
| PA ticker at the bottom | LOG | Hidden. |
| Toasts: check-ins, staff news, reviews, buzz, decorations, achievements, rival and coupon alerts, contract and sponsor news | LOG | No toast; written to the day's log. |
| Trouble moments: theft, Marge, her crew | LOG (funny) | The little scene on the floor plus a speech bubble at the spot ("Marge is at it again!"); logged. |
| Trouble moments: breakdowns, spills, food fights, vandals | LOG | The scene on the floor (no toast); logged. |
| Walkouts, quits, holes, sick calls, closures | LOG | Logged; listed in "Didn't get fixed today" with a fix. |
| Star earned, tournament champion, contract graded or failed, sponsor fine print / voided / ended | LOG | Confetti and a sound; logged (no card). |
| Mid-map story beats | LOG | Logged (the map's opening lines still play first). |
| Floating "+$8" over every play | GLANCE | Only amounts of $20 and up. Tap results float as a small label: "Bea is on the way", "Repaired · $75". |
| Lane scoreboard card over the floor | GLANCE | Hidden; the scoreboard is in the Selected panel. |
| Goals panel: "Waiting for you", "Trouble today" | DECIDE / LOG | Removed (the floor flashes; the report keeps the log). Star goals, scenario goals and the goal of the day stay. |
| End-of-day report | LOG | **Closing time**, between days (not during play): money made, rating change, **"Didn't get fixed today"** (worst first, top 3, "Show all"), each with a plain suggestion that names the fix and, where it is quick, a one-tap button (hire for that shift, set the standing order, restore, give the raise, fill the calendar holes); then the day's log by Guest problems / Thefts / Marge / Staff news / Events, and the books. |
| Scenario won or failed, bankrupt, Beat the Owner, menus | DECIDE | Unchanged (the end of a map, or opened by the player). |

**Standing orders.** Set once: long-press "Always do this" at the problem, the report's one-tap fix, or Settings (Ask me
/ a choice / "up to $X"). A problem with an order is handled the moment it starts and never flashes; if the order cannot
act (no guard on the floor, over its $ limit) the problem waits and flashes as usual. Saved with the game. The scripted
player sets none: it answers every problem itself the moment it can, and with orders for lost children and spills it won
fewer campaign runs (39-46 of 54 against 50), so they are left to the player.

**Tap to fix is one rule** (`Sim.tap`, `Sim.tapOptions` in sim.js): the game and the scripted player (`AutoPlay` action
`{ t: 'tap' }`) both go through it, so what a tap can do is what the bots test.

**Turning furniture (Job 2).** Everything you build turns in quarter turns: R, right-click while placing, or the ⟳ button
on the placement bar; a placed item turns where it stands with ⟳ Turn in the Selected panel, R, or long-press > Turn.
The footprint swaps, and the side guests and staff use turns with it (`o.rot`, `Sim.accessOf`). Saves keep it; old saves
face down. Repair moved from R to F (old key settings are moved over).

**Floor covered by interface** (HTML panels, cards, chips and toasts over the play area while the mid-size test alley
plays a normal day; `tests/calm-measure.js`): see README "Calm play".

## 2. More storeys (fix 7; plan only)

Andy: "When do we get a second floor we can build on? Third floor... a bowling empire, harder to control without paying
for people to do it."

- **What the player does:** once the ground floor is mostly bought (land 4 of 5), a 2nd floor unlocks; a 3rd (or a
  basement) after that. He places **stairs** (cheap, slow), an **escalator** (mid) or an **elevator** (dear, fast, can
  break) as placeable items on both floors. Each floor has its own layout and its own theme: an upper floor for the
  arcade, food, party rooms or VIP lanes; a basement for laser tag or storage. A floor picker (tabs: B, 1, 2, 3) switches
  the view.
- **How often:** a big decision every few in-game days (what goes up, what goes down), then a constant small one: which
  floor needs staff now.
- **What goes wrong:** mess, theft and breakdowns happen per floor. A floor with no janitor, guard or handyman decays on
  its own; guests on a floor with no restroom or food walk the stairs and get grumpy; a broken elevator strands the top
  floor. A bigger empire is harder to control without hiring.
- **What it changes:**
  - *Sim:* `s.floors = [{ plot, objects, litter }]`, each object and person gets `floor`; the grid and BFS become one
    grid per floor joined by portal tiles (the stairs/escalator/elevator access tiles); guest `choose` scores add the
    trip cost between floors; staff get a home floor (or roam with a travel cost). GUEST_CAP per floor.
  - *Saves:* SAVE_VERSION 5; old saves load as floor 0 (a `floors` array of one).
  - *Pathing:* BFS over a 3D grid (floor, x, y) with portal edges; elevators are queues with capacity.
  - *Rendering:* 2D draws one floor at a time (floor picker in the top bar; people on other floors hidden; a small
    "people on other floors" badge per floor tab). 3D stacks floors with the upper ones cut away (dollhouse), or shows
    one floor at a time with a camera lift animation.
  - *Campaign:* new chapter maps that start with two floors (a mall alley, a high-rise "MegaBowl" for the finale);
    new goals (`floors`, `elevators`); existing maps unchanged.
- **Job size:** XL (2 to 3 weeks): pathing and the floor-aware sim are the big part; rendering M; UI M; tests M.
- **Later, more sites** (a second alley in another town, switch between them, shared cash, a manager per site): XL+
  (3 to 4 weeks), best after storeys because it reuses the per-floor "place" model.

## 3. Walls and side rooms (plan only)

Andy: "be able to build walls and little side rooms too, so everything's not happening just out in the main floor. Like
we could have a party room, we could have an arcade room."

- **What the player does:** draws walls and doors on owned floor (drag to draw a wall run, tap to add a door), then
  gives the enclosed room a type: party room, arcade room, VIP lanes, cafe, staff room, storage. Rooms have needs and
  bonuses: a party room needs a table and a door, and birthday bookings and the birthday decorations from fix 3 go there;
  an arcade room needs 4+ cabinets and doubles ticket payouts; VIP lanes need 2 lanes, a lane table and a server; a staff
  room makes staff rest (morale); storage holds more balls and shoes.
- **How often:** layout decisions when expanding (every few days), then upkeep of each room.
- **What goes wrong:** a room missing its needs gives no bonus (Coach Spare says what is missing); mess and theft happen
  per room, and a closed door with no staff inside is where theft happens; guests path through doors, so a bad layout
  makes long walks.
- **What it changes:** *Sim:* wall segments on tile edges (`s.walls`, edge bitmask per tile) and doors; room detection
  by flood fill from each tile (recomputed when walls change); room type and its rule check; `envScore` and theft use
  the room. *Pathing:* BFS already works on a tile grid; walls become blocked edges (one extra check per step), doors are
  open edges. *Rendering:* 2D draws walls as clay strips on tile edges with doors; 3D extrudes them (low walls so the
  camera still sees in). *Saves:* new `walls` array (old saves: no walls). *Campaign:* goals like "a party room with
  cake for 3 birthdays".
- **Does the current grid make it easy?** Mostly yes: the floor is already a 48x32 tile grid with BFS pathing and the
  placement code already checks reachability of every attraction's door. Edge walls need the BFS neighbour check to look
  at an edge mask (a small change); the placement "would block another attraction" check works as is.
- **Job size:** L (about a week): sim and pathing M, drawing walls (2D and 3D) M, the room-type rules and UI M.

## 4. Staff shifts and the weekly rota (shifts and the calendar BUILT, Dec 7 2026)

**Built (Dec 7 2026, see README "Staff shifts, breaks, stress and quitting"):** two shifts a day (Morning, Evening, or a
Double), 2 days off a week, pay by the shift, breaks that empty a post, stress, a warning, quitting, holes and empty posts,
a Staff Room, Coach Spare and trouble toasts. The data is ready for the calendar: `st.rota` is a 14-bit week mask
(bit dayOfWeek x 2 + half), `st.daysOff`, `st.shift`; `Sim.setShift` and `Sim.setDaysOff` set it. **Still to do:** the
7 x 2 (or 7 x 4) calendar screen, requests and sick calls, event staffing, and the Scheduler hire.

**Built (Dec 7 2026, second step, see README "The weekly staff calendar"):** the 7 x 2 calendar (Staff tab > Weekly
calendar): tap a cell, holes per day, half and post, Fill holes, Copy a week, Swap two, today's half highlighted;
requests (a day off, a swap, a double) with Yes / No; sick calls with call-ins at 1.5x pay; a steady week calms, a week
with no day off stresses; the Scheduler (day 8). **Still to do:** event staffing (a birthday needs a party host), and a
7 x 4 split if two halves feel too coarse.


Andy: "Having a security guard work every day every night doesn't seem right (and would probably make him quit). When you
hire someone, you add his shift to the calendar and see holes (or hire a scheduler)."

- **What the player does:** the day splits into four shifts (default: morning, afternoon, evening, late/cosmic). When he
  hires someone he places their shifts on a weekly calendar (7 days x 4 shifts). The calendar shows **holes**: a shift
  with no security, no desk clerk or no handyman (red cells). Staff have an hours limit (about 5 shifts a week); past it
  they get tired (slower, grumpy) and quit after a warning. Requests and sick days arrive as small decisions ("Can I have
  Friday off?" Yes / No, a sick call in the morning: cover it or run short). Events need extra staff on their shift: a
  birthday needs a party host, league night needs a mechanic (handyman on the lanes). Later he hires a **Scheduler** who
  fills the calendar automatically; he still sees it and can override any cell.
- **How often:** a few minutes at the start of each in-game week, plus a request or a sick call every day or two.
- **What goes wrong:** holes have consequences: an unwatched shift means theft goes up (fix 6), no clerk means the desk
  queue is the player's job (fix 5), no handyman means breakdowns pile up into closures. Overwork means quitting.
- **What it changes:** *Staff model:* `st.shifts` (a 28-bit mask), `st.hours`, `st.fatigue`; wages per shift instead of
  per day (so cover costs money and holes save it). *Sim:* staff only act during their shifts (they walk in and out of
  the door); fatigue changes speed; requests and sick days as events. *UI:* a Rota screen: a 7 x 4 grid, staff as
  coloured chips you drag into cells (desktop) or tap a cell then tap a person (phone), holes in red, a "needs" row for
  events; Coach Spare points at holes. *Saves:* the new staff fields (old staff default to "every shift" with a fatigue
  warning on day one). *Bots:* the scripted player gets a simple rota filler (the Scheduler's rule).
- **Job size:** L (about a week): sim M, the calendar UI on phone and desktop M, bots and tests S.

## 5. The Front Desk (BUILT)

Every party checks in at the Front Desk first: party size, shoe sizes against clean stock, a lane, payment.
Early on the player does it himself: a check-in card pops up (party colour dots, shoe chips with ✓/✗, lane buttons
with Coach Spare's ★ pick, Check in / Turn away / Later). About 3 seconds per party, no typing, 40 px+ buttons, works on
phone (bottom centre) and desktop (bottom right). Out of a size: Check in gives the nearest size (a bit unhappy), or
turn them away. Parties queue visibly in front of the desk (velvet rope, a badge with the count); patience is 60 s
(`DESK.patience`, FLAG), then they walk out (rating -1, a "walkout" trouble moment). From day 3 or 30 check-ins
(`DESK.clerkDay/clerkCheckins`, FLAG) he can hire a **Desk Clerk** (6 s a party, faster with skill; FLAG `DESK.clerk`)
who picks sensible lanes; tapping the desk takes over. Bookings (reservations, birthdays, leagues) check in quicker and
get their reserved lanes. Two desks or two clerks speed up rush hours. With no human (bots, tests, the title demo) the
desk checks parties in by itself, so the sims, campaign and golden replays run. Coach Spare explains the desk, and the
tour's second step is the first check-in.

**Shoes live at the desk (BUILT, Dec 7 2026).** Andy: "do they not need shoes before you open the shoe counter? You
should have to have a counter." Shoes are always needed: the Front Desk is the shoe counter. It hands shoes out at
check-in, holds 16 pairs (`SHOES_AT_DESK`, FLAG) with the starting sizes on it from day 1, and sprays returned pairs clean
slowly (`DESK.spray`, a pair every 5 s, FLAG); a Sanitizer or a Shoe Cleaner keeps up with a crowd. The old Shoe Rental
counter is **Shoe Racks** (same id `shoes` for saves; $300, no star needed): 16 more pairs, by the desk. Coach Spare
explains shoes on the first days and, the first time a clerk can be hired, says "Tired of checking every party in? Hire a
Desk Clerk" (you can still tap the desk to take a check-in over).

## 6. Events you prepare for, graded (partly BUILT)

- **Built:** events change the place (birthday balloons, banners, bumpers, cake table, bright kids in party hats, party
  music, confetti on strikes; league team banners, team shirts, standings on the lane monitors, a trophy, a crowd for
  the last frames; tournament, corporate, school, wedding and theme-night looks), in 2D and 3D, cleared afterwards.
  Each event asks one thing of the player with a 40-second deadline (order the cake $40, oil the league lanes $25 a
  lane, book the caterer, snack packs, flowers): do it and the guests are happier, miss it and they notice.
- **Next (M):** a prep checklist for booked events the day before (lanes blocked, bumpers set, cake ordered, staff on
  the shift from item 4), and a grade after (A to F) shown with what went right and wrong, that feeds the booking's pay.
- **What goes wrong:** a bad grade costs the bonus and reputation; three Fs and the phone rings less.

## 7. Guest problems that need you (BUILT: loud trouble and problems that wait)

- **Built:** loud trouble (fix 10): theft, breakdowns, closures, desk walkouts, spills, food fights and vandals each get
  a scene on the spot, a sound, a toast with "Show me", and a running **Trouble today** list in the goals panel.
- **Built (Dec 7 2026, see README "Guest problems that wait for you"):** eight problems that wait with a timer, get worse
  at half time, cost something visible when ignored, and give a good review when handled quickly: a lost child, a guest
  (or Barb) demanding a manager, a lane dispute, a spill on an approach, a party with no cake, a suspicious guest by the
  ball racks (Marge when she is about), a kid stuck in the claw machine (or a jammed shoe dispenser), a VIP walk-in.
  Staff on the right post with skill 3+ handle them late, with no bonus. Not yet: a jammed pinsetter on league night.
- **Was next (M):** problems that wait for the player instead of resolving themselves: a lost child at the desk (find the
  parent within 60 s), a slippery floor (tap to send the janitor first, or someone falls and complains), a jammed
  pinsetter on league night, a complaint at the desk (refund, free game, or stand firm). Ignored, each costs rating or a
  bad review.

## 8. Money pressure and trade-offs (partly BUILT)

- **Built:** prices matter (fix 8): each kind of guest has a fair-price sense (`FAIR_PRICE`, FLAG: kids 1.05x, teens
  1.15x, adults 1.3x, league 1.5x the usual price); past it they skip things, leave sooner, give "Too expensive" reviews;
  the whole price level changes arrivals (a "Value" chip in the top bar: Bargain / Fair / Pricey / Rip-off). Coupon days
  (fix 11): schedule a day at 25% off (FLAG): more guests, budget ones, less each; warnings the day before and on the day;
  MegaBowl runs its own coupon days that cut your crowd (warned the day before).
- **Next (M):** weekly rent and a loan with interest, cheap vs good balls (cheap ones break and annoy league bowlers),
  a market that shifts (a craze for laser tag this week).

## 9. A daily goal and a rival (partly BUILT)

- **Built:** free play gets a rotating goal every couple of days (`ROTATING_GOALS`, FLAG): host a birthday and order the
  cake, keep buzz over 60 three days running, a day with nothing broken, check in 20 parties, 25 strikes, a day with
  nothing stolen. Pays cash and buzz. The rival (Chet Megabuck of MegaBowl, already in the campaign) taunts when he runs a
  coupon day, steals customers or you miss a goal.
- **Next (M):** a visible rival alley with its own rating you can beat week by week.

## 10. Rush hour, cosmic bowling and unlocks that change how you play

- **Built (fix 12):** the last part of every day is cosmic bowling: lights down, coloured beams sweep the lanes, pins
  glow, a disco ball and disco music; a small night-crowd bonus (FLAG: +35% arrivals, +$1 a game); it does not stretch
  the day and respects the speed buttons.
- **Next (S-M):** a Friday-night rush every 7th day that tests the layout (double arrivals for 30 s, long queues show
  bottlenecks); unlocks that change play (a second desk lane, an automatic pinsetter that never jams, a PA system that
  calms queues).

---

### What Andy's brother saw by day 17, and why it felt like money rolling in

- **Free play:** goals panel showed only "Next star" goals (star 1: 20 guests, 2 lanes; star 2: rating 60, $3,000, a
  bumper arena, a restroom). Contracts open at 1 star, sponsors at 2. Random events from day 2. Nothing ever got worse
  on its own except wear, a handyman fixed that, and guests merged into any free lane, so the lanes always looked busy.
  The first extra land cost $5,000 against about $200-400 net a day (scripted player measured ~$400 gross on the old
  rules), with no nudge unless a star goal named land: day 17 on the starting square was the expected result.
- **Campaign:** each map shows its own goals and day limit at the top of the goals panel, plus story beats; contracts and
  sponsors drive the maps that need them. These were showing; the problem was the free-play loop, not the campaign UI.
- **Now:** buzz, a goal of the day, the desk queue, trouble moments, event asks, coupon days and cosmic bowling all show
  from day 1 in both modes; the first plot is $1,500 with a sign on the locked floor and a Coach tip when the floor fills.

## 11. A 24-minute day, the bowling rhythm and closing time (BUILT, Dec 8 2026)

Andy, Dec 8: "I played a campaign, got a party of 2, it looks like they were trying to change places, but the same person
played both. I want to see more of a bowl, pause, get the ball, bowl, celebrate/complain, then switch places, but not
instantly ... it took all day to bowl 1 game. day 2 came and it didn't reset." Then: "Let's shoot for 10-15 games in our
video game day."

**The clock.** The economy keeps its clock: a day is still `DAY_LENGTH` = 120 sim seconds, so every per-day number is
untouched (income, wages, upkeep, rent, goals, day limits and medals, Marge's progression, the staff calendar and its
shifts, events, parties, contracts and their slots, coupons, cosmic bowling). What changed is how long a sim second lasts
on screen: `Sim.REAL` = 12 real seconds at 1x. A day is 1,440 s = **24 minutes at 1x** (12 at 2x, 6 at the fastest
button), and an in-game hour is 2 minutes. game.js turns real time into sim time (`Sim.step(sim, realDt / Sim.REAL)`);
tests, the scripted player and the golden replays still step in sim seconds. Choices, one by one:

| Thing | Choice | Why |
|---|---|---|
| Arrivals, patience, wear and breakdowns per hour, litter per hour, stress, guest problems and their timers, decay, Marge, contracts, shifts, events | unchanged (sim seconds) | they are per in-game hour already, so they scale with the longer day by themselves |
| Walking (guests, staff), the pigeon | `walk()` speeds are tiles per **real** second (x `REAL`) | people must walk at a normal pace on screen; the pigeon glides at about 0.8 tiles/s |
| Staff jobs | the time a trip no longer takes is added to the job (`st.travT`) | a handyman, janitor or server gets through the same work in an in-game hour |
| Security and mascot patrols | stroll at a quarter of the new pace | about 3x the ground an hour, not 12x |
| Litter dropped while walking | chance x `REAL` while walking | the same litter per trip |
| Thought bubbles | last real seconds | they are for reading |
| Countdowns shown to the player (problems, breaks, the desk) | shown in real time at 1x (`Sim.realSecs`: "40 s", "6 min") | a problem with 40 sim s left has 8 real minutes at 1x |
| Lane wear and breakdown chance | per game x (game length / old game length)^0.5 (`laneWear`, `LANE_WEAR_POW`) | games are about a quarter as long but a lane hosts about 2.5x as many a day; at ^1 (wear per hour of play) an untended alley stayed healthy for days, at ^0.5 it falls apart about as fast as it did |
| Fun from a game | x (that ratio)^0.25 (`LANE_FUN_POW`) | a short game is a little less of a day out, so some parties bowl again; at ^0.5 too few left happy enough to stop at the shop |
| Hunger and restroom need | x2 (`NEED_RATE`) | guests used to stay overnight (the reset bug) and ate the next morning; with everyone home at closing, snack takings fell to a quarter. x2 (hungry after about 6 in-game hours) brings them back to about where they were |
| Rust Belt Rescue's held-rating day | needs 40 guests served (was 20) (`HOLD_SERVED`) | a day serves about twice as many; a hands-off owner won it on day 4 |
| Free-play daily goals | check in 30 parties (was 20), roll 60 strikes (was 25) | about 2.5x the games a day |
| Rental shoes handed back at closing | sprayed overnight | they all come back at once now; a morning tournament found every pair dirty |
| Rating pull per guest leaving | 0.07 (was 0.1) (`RATING_W`) | more guests a day now that lanes do not hold parties up; keeps the day's swing where it was and a hands-off owner from winning on a lucky swing |
| Arrivals (`PARTY_SPAWN_SCALE`) | unchanged, 1.3 | tried 1.6 and 1.9: fewer guests starved the big maps (Franchise 1 lost its cash goal) |
| quickSave interval, the 15 s autosave | real time, unchanged | they protect the player's real time |

**The bowling rhythm** (`BOWL`, `bowlPlan`, `animLane`). Every turn (one bowler, one frame) plays out in real seconds at
1x: up 0.5 (stands up from the seat and walks to the ball return), pick 0.25 (picks up the ball; +0.6 waiting when no
Ball Return or Runner covers the lane), aim 0.4 (steps onto the approach, pauses, lines up), ball 1.0 (release, roll, pins,
sweep), fetch 0.55 before a second ball, react 0.55 (strike or spare: a jump with both arms or a fist pump, the mates
bounce on their stools and a high five on the way back; a gutter or a poor frame: a slump or a rain cloud and a grumble;
otherwise a shrug), back 0.5 (walks back and sits) and a beat of 1.0 before the next bowler stands. About 5.7 s a turn on
average. A game for 2 is about 114 s at 1x = **57 in-game minutes**; 3: 85 minutes; 4: 114 minutes; solo: 28. A lane
busy all day hosts about 10-13 games of typical parties. The game lasts exactly as long as its turns (no other timer),
and no new game starts in the last `LAST_GAME` = 10 sim seconds (about 9:10 PM). Settings > Bowling pace: Watchable
(default) or Quick (every phase halved).

**Turn-taking.** Each bowler's own frames, in party order, frame by frame; the scoreboard (lane card, Selected panel,
Data > Lanes) has one row per bowler counting only their own balls, and the last game keeps every bowler. Party members
now wear their own shirts in the party's colour family (matching shirts made two bowlers look like one person), and after
a game the free members of a party go to their next lane together (before, the one who picked the lane went alone and
bowled a solo game while the other stood in line).

**Closing time** (`closeUp`). From about 9:10 PM guests start heading home (shopping on the way out); no new lane game
starts after last lane call. At the end of the day every guest still inside goes home: a lane game still going is wrapped up (the
party is credited the game it paid for), queues and table orders are cleared, Marge and her crew try their luck on the
way out, and every lane starts the next day empty. Parties turned away at the desk at closing leave without a review.

**Results** (3 seeds x 18 maps, tools/campaign-report.js and tools/walkaway-report.js). Campaign: 50/54 won (was 50/54).
Walk-away owner: 0/54 (unchanged). By map: Rust Belt Rescue and Booked Solid went to 3/3 (were 2/3); Brought To You By (sponsors) dropped
to 0/3 (was 1/3) and The MegaBowl Showdown to 2/3 (was 3/3). Days to win moved:
quicker on most maps (Pinwheel Lanes 26 -> 11, Rust Belt 30 -> 11, Championship Town 20 -> 9, Penny Pinchers 38 -> 19,
Franchise 2 29 -> 13, Franchise 1 33 -> 28), slower on The MegaBowl Showdown (17 -> 30). Lanes no longer hold a small alley
back, so it meets its goals sooner. Medal day limits were not changed: FLAG for Andy (shorten them, or keep the early
maps gentle).

## 12. Lane bookings, clear cards, celebrations and the camera (BUILT, Dec 9 2026)

Andy, Dec 8: "having more guests come in and instead of just saying later because we're full, developing a scheduling
system for the lanes too ... The scheduler often said there were holes, but it wasn't always clear on the schedule when
they were ... a lot of the fix it, grab it show it buttons ... don't do anything ... a successful playdate or birthday party
should be a big deal ... organize the plans into do now, do tomorrow, or assign to one of the staff ... sometimes the
controls go a little crazy ... leave ON FIRE for things that are costing me money now."

**Lane bookings** (`LB` in sim.js, `s.lbook`). A party at the desk asks for a lane for a length (`bookLen`: about one
game per person, "4 people, 2 hours"). Free lane now: they get it. No lane free: the desk finds the next free time on any
lane (`findLaneSlot`, never across a contract's or tournament's hours, never past the last start, `lbLast` = 8:48 PM) and
offers it. They take it by how long the wait is (`LB.accept`: 97% under half an hour ... 25% past 3.5 hours); a party
that takes it waits in the lobby when the wait is short, or goes home and comes back (`LB.stay` = 15 sim s, 1.5 hours).
A party that says no leaves without a review (it never bowled). A booked party that does not show up within `LB.grace`
(8 sim s, about 50 minutes) after its time loses the booking. A few parties phone ahead in the afternoon (`LB.phone`) and
come in at their time. When a lane breaks or a game runs long, the keeper (desk clerk, a Scheduler, or you when no one is
on the desk) moves the booking to the next free slot; if nothing fits it is cancelled and that party leaves unhappy.
Day 1 has a bit more arrivals than before, but kept calm: walk-ins x0.8 of the normal day (`PACE.day1`), so 2 lanes stay
busy without a crowd (tested: day 1 has at most 10 walk-ins and 4 phone bookings).
**Lane schedule** (desk inspector, Staff calendar's Lanes tab, Staff tab, radial menu): rows are lanes, columns hours,
blocks coloured by party (walk-in, phoned, birthday, playdate, league, tournament), a red line for now. Tap a booking
then tap a lane/time, or drag it; "Next free time" moves it to the first gap. The scripted player moves stuck bookings
the same way (`movebook`).

**Calendar holes** are drawn on the grid (red dashed cells) with a chip per hole; each chip has Fill (a staff member who
is free), Hire, or Ask Scheduler. The Coach's "N holes" count is `Sim.calHoles(s).length`, the same list the grid draws.

**Cards** (clarity.js). Every card has an action: Do (one tap), Plan it (goes on "Your list"), or Hand to staff. A note with
no action is a one-line ticker. "On fire: costing money" is defined once, `Clarity.onFire`: a broken lane with a party
waiting or booked, a desk party about to give up, a guest about to leave over a problem, a fire, a thief at work, a staff
walk-out. Everything else is "Next on your list". When something is on fire, the next card shows small under it.

**Closing report**: money and rating on top, Today's wins, a lane line ("7 parties booked a lane, 3 went home with no lane
free"), then Do now / Do tomorrow / Assign to staff (about 6, then Show more), and the whole day's log folded under "See
the whole day's log". Items with no action are gone except wins.

**Celebrations** (`Clarity.celebrationFor`, game.js `celebrate`): first contract, first tournament run and first won,
every birthday or playdate that goes well, first turkey, first 5-star guest, stars and milestones. Confetti and fireworks
over the lane or desk, guests cheering, a banner ("Birthday party: smash hit! +$620, rating +4"), a cheer, disco lights;
under 3 s at 1x, tap to skip, play goes on underneath. They are listed under Today's wins.

**Buttons**: what was broken and why. `toast()` is silent in calm play, so many buttons' answers ("not enough money",
"done") went nowhere: they now show a short note (`say`). Data-screen Do buttons opened their tool or panel behind the
Data screen; now they close it first. An alert's Fix only changed tab; now "Fix it" does the job (buy, stock, repair,
hire) or says "Open <tab>". On a phone, Show me / staff tips did nothing visible (the drawer stayed shut). A locked tool
ignored the tap; now it says why. Renamed or removed: the Coach's "Later" (now Plan it), alerts' "Snooze" (now Later),
alerts' "On fire" level (now "Next up"), the Fit button (now Center). tests/buttons.js clicks every button (about 500)
and checks something happened.

**Camera** causes: a pinch measured the pan from the first finger's start, so lifting one finger jumped; pinch zoom had
its own limits (0.35-3) unlike the camera's, so the anchor drifted at the ends; a right or middle drag whose button came
up outside the window kept panning ("momentum"); jumping to an alert reset the zoom to 1.1x; a trackpad zoomed 15% per
tiny wheel event. Center (the button, the 0 key, a double-tap on empty floor) now glides to fit the floor you own; again
fits the whole lot. In 3D the fit allows for the wider near edge. tests/camera.js checks it on phone, landscape and
desktop, 2D and 3D. Edge panning (on by default on Steam) is unchanged.

**Results** (3 seeds x 18 maps). Campaign: 50/54 won (was 50/54). Walk-away owner: 0/54 (unchanged). Brought To You By
(sponsors) 1/3 (was 0/3 after Dec 8; 1/3 before): bookings bring more ad money (about 3,500 of 5,000 by day 31 on a
failed seed) but the rating floor still sinks it. Revival 2/3, Franchise 2 2/3, every other map 3/3. Golden replays
re-exported (regulars gold d21, was d24; crew bronze d39, was gold d11, a seed swing; sponsors failed d21, was d19).

## 13. Jobs you give a worker, the 📝 button and "fly there first" (BUILT, Dec 9 2026)

Andy, Dec 9 (06:45): "Yes to both. Also, make the things I assign go to that worker and that changes their priorities.
For instance, we end the night with 2 broken things, we give the handyman his order for the next time he's in."

**The 📝 button** (game.js `ensureTodoBtn`, `openTodo`). In the top bar on phone and desktop: "📝 3", the count of Your list
(`Clarity.todo`). Hidden while the list is empty; it flashes red when a job you gave is waiting for a new worker. Tapping it
opens Your list: on a phone the Goals drawer opens with the list at the top; on a desktop the list at the top right flashes.
At least 44 px. On a 390 px phone it sits at the start of the top bar's second row, beside the speed buttons.

**Fly there first** (game.js `flyThen`, `actPlace`, `buildSpot`; `Clarity.placeOf`). Tapping a list item that belongs to a
spot on the floor (a broken lane or machine, the shoe counter, the ball rack, the desk, a problem, a worker, a job's spot)
closes the drawer, glides the camera there (the Center glide) and pulses the thing for a moment, then does it: a one-tap
job is done, a build opens its tool with the ghost on the nearest free spot (near where the card meant, or near the others
of its kind). Items with no place (a hire, a standing order, the calendar) just happen. The same for Coach Spare's "Do" when
his card points at something, and the closing report's build buttons. Reduce motion: no glide, it is done at once.

**Jobs you give a worker** (sim.js "Assigned jobs": `st.jobs`, `assignJob`, `startJob`, `finishJob`, `jobCands`,
`nextShift`, `s.orphans`).
- Kinds: a repair (handyman), a patch of mess (janitor), a guest problem (the worker on that post: the desk clerk for a lost
  child or a guest who wants a manager, the janitor for a spill, security for a suspicious guest, the server for a late
  cake). The desk clerk deals with his from the desk.
- Who: the best fit by job: someone on now, else the soonest next shift, then the fewest jobs, then skill. "Someone else"
  lists the others on that job with when they are next in. A guest problem only goes to someone on now (it will not wait).
- Where: Coach Spare's "Hand to Bob (handyman)" (and "▾ Someone else"), the closing report's "Assign to Bob (first thing
  this morning)" (and "▾ Someone else"), and a long-press on the thing ("📋 Hand to Gus (tomorrow morning)").
- Priorities: each worker has a list (at most 8). Jobs come before his own rounds, in the order given. A worker on the floor
  puts down his own rounds and starts at once (a job already in his hands is finished first). One who is not in does them
  first thing his next shift. Reorder (↑ ↓) or take off (✕) in his panel (tap him on the floor), the Staff tab and the
  staff calendar.
- Closing time: the report's Assign to staff lists every thing still broken ("Lane 1 was broken for an hour and still
  is", or "Lane 3 is broken" if it only just broke) with "Assign to Bob", and the worst patch of litter for the janitor.
  Assigned, it says "✓ Bob will do it first thing this morning" and a box at the top says "Handyman Bob: 2 jobs for the
  next shift (first thing this morning): Repair Lane 1, Repair Lane 3". These items always show (they are never behind
  "Show more").
- Not needed any more (someone else fixed it, it was sold, it closed and needs restoring, the mess is gone, the problem
  was dealt with): it drops off with a note over the spot and in his panel ("Repair Lane 1: dropped, it was already fixed").
- Cannot do it (quit, let go, or no shift in the next 7 days, checked every morning): the jobs wait in `s.orphans`. A
  flashing alert, never a pop-up: the trouble line in the log, Coach's card "Bob quit: 2 jobs you gave need a new handyman:
  hand them to Gus", the item on Your list (it puts itself there), the 📝 button flashing red, and a red "📋 needs someone"
  over each spot. One tap hands them over; with nobody else on that job, the card offers a hire.
- On the floor: a worker with jobs shows "📋2"; each job's spot shows who is coming ("📋 Bob", with 🚶 while he is on the
  way). The staff calendar shows "📋2" on the worker's next shift cell and a "Jobs you gave" box with ↑ ↓ ✕.
- Saves: the lists are plain JSON on each worker; old saves load with empty lists; a damaged list is cleaned on load.
  Nothing in the sim changes (no dice, no state) until a job is given, so the golden replays without jobs are exact.

**The scripted player** gives what breaks in the last part of the day (after about 8:10 PM) to the handyman for his next
shift when no handyman is on the floor, instead of a $75 call-out, and never pays $75 for something already on a list.

**Rules I decided** (FLAG for Andy): a worker on the floor drops his own rounds at once for a new job, but not the job in
his hands; a problem job only goes to someone on now; at most 8 jobs a worker; a job nobody can walk to is tried again
every few seconds and dropped after 20 tries; "no shift this week" counts as cannot do it; Coach stops nagging about a
broken thing once it is on someone's list (On fire still lights up if a party is waiting for that lane).

**Results** (3 seeds x 18 maps). Campaign: 52/54 won (was 50/54): Revival 3/3 (was 2/3), Franchise 2 3/3 (was 2/3),
Brought To You By 1/3 (unchanged, now silver d30 instead of gold d17), every other map 3/3. Walk-away owner: 0/54
(unchanged). Golden replays re-exported: regulars gold d21 (identical, no jobs given), crew gold d16 (was bronze d39: the
bot gave an evening breakage to the handyman at action 158 instead of paying $75, and the run swung), sponsors failed d25
(was d21; the first difference is an end-of-day assignment at action 514).

## 14. Staff hours, overtime and the worker panel (BUILT, Dec 9 2026)

Andy (Dec 9, 08:48): "if I continue a game, will I see the changes? I didn't see the list of my activities and I don't
see the ability to click on a worker to figure out what is on their list of things to do (specifically the handyman)?
... I'd like to add how many hours each worker wants and how many hours they are scheduled AS well as when we are asking
them to work overtime."

**Always visible.** The 📝 button is always in the top bar ("📝 0", dimmed, when nothing is planned). Tapping it with an
empty list opens Your list with one line on how to add to it. A worker's panel is a card over the floor on every screen
size (tap a worker in 2D or 3D, or a name in the Staff tab's "Your crew" strip, which also flies the camera there):
**Now** (what he is doing this moment), **Next** (your jobs first, then his own rounds as far as the sim knows them, his
next shift when he is off, when he goes home), his hours this week, **Jobs you gave** with ↑ ↓ ✕ (or "None yet. Long-press
something broken and pick Hand to Bob, or tap Add a job"), and **Add a job**: a picker of what he can do now (a handyman:
everything broken or worn; a janitor: every mess, nearby bits as one; anyone: the waiting guest problems that are his
post). Taps reach further on a phone (30 px) than with a mouse (18 px), staff win over guests, a tap right on a worker
opens his panel even beside something broken (tap to fix still works everywhere else), and in 3D a tap is matched to
where the figure is drawn.

**Hours** (`Sim.HOURS`, every number FLAG). A morning or an evening is 6.5 h, both on one day 12 h; a worker's week is the
7 days the calendar shows. Every hire wants hours: 20% part-time (12-20 h), 65% full-time (30-40 h), 15% want more
(42-48 h, overtime welcome), shown on the hire card ("⏱ Wants 36 h a week"). The calendar shows "32.5/40 h" by each name:
green within 4 h of what they want, amber under ("wants more"), red over. Someone 4+ h short of what he wants loses 3 mood
a night (a normal night gives +2), and his panel says he wants more hours.

**Overtime: hours past 40 in the week** (one rule for everyone; the wanted hours only colour the calendar and set the
mood). OT cells carry an "OT" badge and the totals say "60 h · 20 h OT". OT hours are paid 1.5x (each day worked carries
its share of the week's overtime, so a steady week pays exactly the OT hours at 1.5x; called-in shifts, already 1.5x, are
left out) and add 1.2 stress per OT hour a week, spread over the days worked. Fill holes, the Scheduler and Copy a week /
Swap two never plan overtime: when only overtime would cover a hole, the calendar asks "Ask Dot to work overtime? to cover
today evening (44.5 h this week) ... +$22, and more stress. Dot may say no." The answer is shown in his words. Whether he
says yes depends on stress, mood, whether he already has the hours he wants, whether it is his day off and whether he
wants more than 40 (no dice: the same ask on the same day gets the same answer); anyone warned or at 65+ stress says no;
a refusal is not asked again that day, and the next person is offered. A yes is a one-off shift on that date (+3 stress).
The Scheduler never says yes to a requested double that runs into overtime. A Double hire is 60 h a week (20 h OT): the
hire screen says so.

**Old saves.** Every worker in a save from before today gets wanted hours equal to what he works now (12-40), so his
calendar starts green; old candidates get hours too. The first Continue after the update shows one line in Coach Spare's
ticker: "New: 📝 Your list, tap a worker to see their jobs, hours on the staff calendar." (no pop-up). Script and CSS tags
carry `?v=20261209` so browsers load the new files (the shelf's add-game.sh copies the folder as is and adds no version).

**The scripted player** says yes to a double that runs into overtime only for someone who wants more than 40 h, asks a calm
worker (stress under 40, no overtime yet) to cover a hole today or tomorrow when only overtime would, and otherwise plays as
before.

## 15. Campaign length for the 24-minute day (BUILT, Dec 9 2026)

Andy (Dec 9, 09:15): shorten the medal day limits; "shoot for the desired time for a full campaign and adjust accordingly."

**Target.** The README's old aim was a 10-15 hour campaign. A day is now 24 real minutes at 1x, 12 at 2x. Aim: 12-18 hours
at 2x for all 18 maps at gold pace (it comes to 18.0), each map's gold in 40-100 minutes (gold by day 4-9), silver a day or two later and the
day limit (bronze) a little past that; the finale is the longest. (The coordinator's other estimate, 5-8 days early and
10-14 late, adds up to about 35 hours at 2x, past the 12-18 hour total, so the total won.) `tests/campaign.test.js` checks
12-18 hours at gold pace and 30-110 minutes per gold.

**How.** Goals were set from each map's progress day by day (the scripted player, 3 seeds) so a good player gets gold near
the target. Most maps now ask for guests served at the pace an attentive owner keeps up (about 45-90 a day) and that an
owner who walks away after day 2 (15-25 a day, rating crashing by day 5) cannot reach before the limit: that is what keeps
the walk-away owner at 0/54 on short maps. Goals that cannot move in a week went: two stars on the first map (it took 13
days), stars 3 in Lakeview, stars 5 and $24,000 in the finale, loyal regulars, Escape Room records. Story beats moved to
the same share of the shorter maps.

**Sponsors ("Brought To You By").** The offer board filled with deals the scripted player would not take and, with
10-day expiry on a 10-day map, never turned over. On this map offers now expire after 3 days (`mods.adExpire`), and the
scripted player turns down an offer it will not take when the board is full (as a player would), puts up neon or plants a
catch asks for, accepts closed days, and reads the "rating" fine print more carefully. 2/3 (was 1/3, then 0/3).

## 16. More to do on each map, and a smooth climb (BUILT, Dec 9 2026)

Andy (Dec 9, 10:05): "yes. stretch would be good. don't just make it longer, give them more to do."

**Gold days.** The 12-18 hour total at 2x (section 15) holds: 18 maps at an average gold day of 5.5 is all the room
there is (90 day-lengths of 12 minutes = 18.0 h). So the climb is: chapters 1-3 gold on day 5, chapter 4 on 5, 5, 6, 6,
chapter 5 on 6, 7 and the finale 9. No map is quicker than one before it (`tests/campaign.test.js` checks the order).
FLAG for Andy: the coordinator's targets (chapter 2 on 6-7, later chapters 7-9) add up to about 24-26 hours at 2x;
raising the total is one number per map if he wants it.

**Map bookings** (sim.js `mapOffers`, `mapResult`; `CTYPES` with `mapOnly`). A map can list its own kinds of request:
- `chain`: bookings in order. Championship Town's Perfect City Open: Qualifiers (3 lanes, heavy balls, big shoes, soda),
  Semi-final (4 lanes, Security for the crowd, pretzels), The Final (5 lanes, a scoreboard, two handymen, Security, and a
  Channel 6 ask for TV lights and fresh oil that lifts the buzz). The next round goes on the board when the one before is
  delivered; a round that goes badly comes back to be played again. They stay on the board and never take a usual slot.
- `special`: a one-off request on a set morning with a booking window and a last day (Birthday Capital's Superhero Party
  on day 3: book by day 4, for day 5 at the latest; missed, they call back the next morning with less time).
  Pizza Panic: Fern's Tasting Table (day 3: five dishes, two Lane Tables, a Server). Lakeview Resort: a tour bus (day 3:
  hot dogs brought to a Lane Table by a Server). Roller Revival: the Class of '87 Skate Night (day 3, evenings, neon).
  Franchise One: the town council's Grand Opening (day 4: six lanes, laser tag, party room, scoreboard, Sir Strikealot).
  Every special arrives on day 3 or later, so an owner who walks away after day 2 never sees it.
- `pool`: the only usual requests on that map (Cakewood: playdates, Teen Nights, birthdays, lane reservations), each a
  kind not already on the board.
- Teen Night (evenings only: air hockey, pinball, nachos and soda) is new.

**New goals.** `bracket` (rounds of the Open played), `pkinds` (Playdate, Teen Night and Birthday each delivered),
`pstreak` (booked parties graded great in a row; an ok or a failed party breaks it, the best run counts), `special`,
`ckinds` (different kinds of booking delivered). Map by map:
- Championship Town (gold 4 -> 5): the Open's three rounds, own 6 lanes, 3 crew trained to skill 3 (was: 2 tournaments, 6 lanes, $500).
- Birthday Capital (gold 4 -> 5, cash 5,000 -> 6,500): three kinds of party, the superhero party, 2 perfect parties in a row, rating 58 (was: 3 parties, rating 58).
- Pizza Panic (gold 6 -> 5): $900 cash became Fern's Tasting Table; guests 245 -> 215.
- Lakeview Resort: guests served (waiting) became 4 attraction types and the tour bus; cash 1,500 -> 1,000.
- Roller Revival (gold 5 -> 6): adds the Skate Night.
- Franchise One: 3 contracts of any kind became 3 different kinds, plus the Grand Opening.
- Booked Solid and Cheers & Gutters (gold 6 -> 5): Cheers' guests 380 -> 330.

**Engine fix.** A booking whose slot has ended lets go of its attractions at once (it used to hold them while its guests
walked out, so an evening booking on the same day failed with "Party Room (have 0)").

**Contracts card** says "book by day N, for day M at the latest", "evenings only", or "stays on the board until you play
it", and the map's own request is at the top.

**The scripted player** books a map's requests and the kinds its goals still miss first, builds and hires what they ask
before booking, books tomorrow when a request is ready, uses both slots of a day on a booking map, only books what it can
afford to get ready, and on a map of bookings with no cash goal leaves the next star's goals alone (it used to buy land
and save for the next star's $12,000 there). A request ready now is booked before any build for another one (Booked
Solid's player used to sit on a build it would not pay for).

## 17. The Fun zone: laser tag you design, pool, the rink, mini golf, long drive, the movie theater (BUILT, Dec 9 2026)

Andy, Dec 9 (12:43): "can we add other fun things like laser tag course (that you design in a big space, but shows up in a
small room on the side; also a pool table (that you can play on); a skating rink; and lastly a mini golf or long-drive
course?" And (13:22): "add movie theater with made up sounding movies, snacks, employees".

Code: sim rules in `src/sim.js` ("Fun zone" and "the movie theater" sections), the mini-games and the laser match in
`src/funzone.js` (pure, seeded), the screens in `src/funzone-ui.js`, art in `src/clay.js`, tests in `tests/funzone.test.js`.
The old ids (`laser`, `minigolf`, `rink`) are kept; what is new lives on the object (`o.course`, `o.lv`, `o.music`,
theater `o.screens`, `o.snk`) or in `s.cinema`, `s.drives`, `s.fz`, `s.rinkEv`. An untouched attraction plays exactly as
before (every multiplier is 1), new chance comes from a hash (`fzHash`), never the game's dice, and new staff draw their
candidates from their own seed, so old saves, campaign maps and the golden replays are unchanged.

- **Laser tag.** The room on the floor stays 6x5 (a side room with a door, a vest rack and a LASER TAG sign). Tap it, then
  Design course: a full-screen grid (16x10, 20x12 after one upgrade, 24x14 after two) where you paint walls, ramps,
  barrels, glow pillars, fog machines, black lights and the two bases, and pick a theme. Pieces cost money ($15-$180, a
  theme $300); taking one out gives half back. The score (0-100) is cover, flow (dead ends, a twisty path), sightlines,
  two ways between the bases, the middle not too open, both bases as easy to reach, atmosphere. Words, not numbers:
  "Great cover · Too open in the middle · Blue base hard to reach". Dead ends show as red crosses. A better course is
  more fun (+1% a point over the starter's 58), lasts a little longer, is fairly worth more, gets repeat visits and
  good reviews; a bad one gets "we got stuck in a dead end". Watch shows a live match on your course (players run,
  duck behind barrels, tag, capture; 90-second matches with a scoreboard). Laser Tag Party is a booking.
- **Pool.** A 3x2 table (1 star). Guests play it. Tap, then Play a rack: real top-down physics (fixed steps, seeded
  rack), drag to aim from the cue ball (a ghost ball and the cut line show), a power slider, Shoot. Simple 8-ball:
  open table after the break, the first legal pot sets the groups, pot yours to shoot again, fouls (scratch, no ball, the
  wrong group first) pass the turn and respot the cue, the 8 last wins, the 8 early loses, the 8 on the break comes back.
  Play a guest (a small prize once a day: $15 tip and rating +1) or the house (sharper; buzz +2). On a tall phone the table
  turns to fill the screen. Upgrades: club felt, tournament table. Pool League Night is a booking (evenings, two tables).
- **The rink.** Skaters loop it as before; a DJ Booth nearby (pick disco, 80s or pop: each draws its crowd) makes it more
  fun and calls Couples Skate (pairs and hearts) and Limbo (needs a Rink Guard on shift), once a day each. Skate Rental
  by the rink: $2 a skater. Skaters fall now and then (more on a worn floor and at limbo); a Rink Guard helps them up, else
  they grumble and may review it. The rink's wear is its floor: the handyman "resurfaces" it. Skate Night is a booking
  (the Class of '87 pieces: neon, a DJ booth, soda and pretzels).
- **Mini golf.** Its own designer: 3 holes (6 and 9 with upgrades) on 12x7 greens with rock walls, water, sand, ramps,
  windmills and bridges. Each hole gets a par and a difficulty; the course is scored on variety, fun obstacles, the spread
  of pars, balance and holes. Play a round: pull back from the ball like a slingshot; water costs a stroke, windmill sails
  open and close, a scorecard against par.
- **Long-drive bays.** A 6x3 row of three bays facing a net (3 stars). Guests hit drives; the day's longest is on the board
  and on the bays' screen. Hit a drive: tap to swing, lock the power near the top (past 0.95 is an overswing), lock the
  accuracy in the middle; wind helps or hurts. Your drive can top the board. Long-Drive Contest is a weekend booking.
- **The movie theater.** A 5x4 screening room with a marquee (3 stars): 1 screen, 2, then a Mega Screen. 34 invented films
  (genre, who they appeal to, hype, run, licence); the distributor offers three every 3 days; hype fades 18% a day; a
  flop is found out after its first day. Showtimes run all day from the film's length (Auto picks the most hyped, or
  you pick per screen). Guests buy a seat for the next show, vanish inside and come out with an opinion. Popcorn is the
  real money (most buy some; an empty machine means complaints; a butter machine sells more). Staff: Projectionist (films
  stop without one: a "The film stopped!" problem you tap), Usher (sweeps between shows, deals with talkers, phone glow,
  spilled popcorn, a lost kid in the dark), Concession Clerk (restocks). Events: midnight premiere, kids' matinee,
  date-night double feature, Bad Movie Night (for a flop). Bookings: Theater Party, Birthday Screening. A sold-out show is
  celebrated, and Coach says "Sold out the 6:42 PM 'Space Llamas II': add a second screen?".

**Rules I decided (FLAG for Andy).** Every number above. New booking kinds are offered only once you own the attraction,
and only in free play and sandbox, not on campaign maps (Laser Tag Parties on the finale cost it a seed). The scripted
player tidies up a starter laser course (about $400) once it can spare it, and leaves pool, drive bays, the theater and
mini golf alone (the golf preset cost Franchise Two a seed). The pool prize is once a day. Limbo needs a Rink Guard. A
premiere needs a hyped film licensed today or yesterday. The Rink Guard and the theater crew can only be hired once the
rink or theater exists.

### 17b. Andy's follow-ups (Dec 9, 14:05 and 14:08): a free game for beating you at pool, party add-ons, Fun zone contracts

- **"If they beat me, they get a free game of bowling."** Play a rack now names the guest you play ("Bea Oilworth, party
  of 3") and the stakes ("Win: $15 tip · Lose: they bowl a free game"). Lose to a guest and their party gets one comped lane
  game: a lane booking at the next free time (now if a lane is free), marked free, that they bowl without paying (the alley
  loses one game's takings). They cheer, stay longer, the rating ticks up (+0.5), word spreads (buzz +1) and their reviews
  can mention it. One free game per party a day; losing to them again is a "Rematch!". Losing to the house costs nothing.
  The closing report says "Comped: 2 pool games lost". Winning still pays the $15 tip and +1 rating once a day.
- **No room bookings.** Laser Tag Party, Pool League Night, Skate Night, Long-Drive Contest, Theater Party and Birthday
  Screening are gone (an old save that had one booked drops it on load). Instead a party's request (birthday, playdate,
  teen night, corporate, wedding, field trip, reservation...) can come with up to two add-ons for what you own: the laser
  arena, a pool table, rink time, a mini golf round, the drive bays, a screening (kids' parties never get laser tag, pool or
  the bays). Add-ons are held for the party's slot, raise the price ($60-$180 each, scaled by stars), and show on the
  booking card ("Playdate for 8 · Lanes x2 · + Mini golf round 11:12 AM-4:12 PM · + Screening of 'Ducks of the Deep'").
  Delivered well they lift the party's mood (course score, a clean theater with a projectionist, a rink guard); broken or
  missing at party time is a problem you tap (Fix it now $75, or Drop it and refund), and left alone it costs the grade.
  The Class of '87 Skate Night on Roller Revival is unchanged.
- **Contracts that use the new activities:** Team-Building Day (laser tag, a course score of 60-75+), Pool League Week,
  Skate-Night Fundraiser (rink, DJ booth, neon), Mini Golf Tournament (a course of par 9-15+), Long-Drive Charity Contest
  (weekends), Film Premiere Sponsorship (a named film licensed; a sold-out premiere lifts the grade), School Day Out
  (bowling, mini golf and a kids' film). Pay scales with stars like the rest. In free play and sandbox they are offered
  when you own or can build what they need; on a campaign map only for what the map builds itself. Coach Spare suggests
  building the attraction when a big one is on the board.

## 18. More ways to earn, and booking requests that feel different (BUILT, Dec 10 2026)

Five new earners, each with a catch, and income by source in the closing report and Data > Money; booking requests that
do not repeat, can be turned down, carry twists and confirm clearly. See README "Dec 10, 2026: more ways to earn".
Next, if Andy wants: gift cards (cash now, redeemed later), a recurring league ("3 Thursdays in a row" booked at once),
and cosmic surge pricing as a player choice (BUILT Dec 12 2026: the cosmic price, see README "A clock, and a price for cosmic bowling").

## 19. Starting situations (BUILT, Dec 11 2026)

Andy: "every time we start a campaign it's the same thing: get 4 lanes, enough workers and wait for money to come in."
Every campaign map and free play now starts in one of eight situations, chosen on a three-card screen drawn from the run's
seed (🎲 Surprise me; the one you just played is never first): Fixer-upper, Inherited in debt, Rival across the street,
Empty lot, Storm damage, The town's favourite, League headquarters (a full calendar from the last owner, quiet prep days,
a Get ready list, and a cancel-or-short-handed choice for a booking that is not ready), Night owl. Each changes the venue,
crew (with quirks: lazy, star, clumsy, chatty), money and the first goals; the map's goals stay. Details, the fairness table
and the tests are in the README ("Dec 11, 2026: starting situations"). FLAG for Andy: every number in `SIT_TUNE`, which maps
skip which situations (`SIT_SKIP`, `SIT_LOT`), and the labels.

Left for next time: Daily, Random Town and Franchise runs do not draw situations yet; free play has no win condition, so its
fairness is only checked by the scripted player's first eight days; the back-wall windows are on the building's outer wall,
so in 2D they are only seen zoomed out (3D shows them on the wall).
