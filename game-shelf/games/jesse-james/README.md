# Chasing Jesse James

Our Old West hidden-movement chase (the idea of the classic London manhunt game, with our own names, map, art and
rules text). Jesse James hides somewhere on 200 numbered stops of the Missouri-Kansas border country of the 1870s; a
posse of 2 to 5 lawmen rides out to catch him by horse, stagecoach and train. He robs banks along the way, and every
time he's seen he has to change clothes and steal a horse. Vs bots, on one device, or online. Room prefix `jj`.

Two games in one (Andy, Dec 12, 2026): **Classic chase** (the default: Jesse alone) and **Gang v Gang** (a choice in
setup: Jesse and five riders against five lawmen; see "Gang v Gang" below).

## Design plan

- **Voice**: a dime novel read by the fire. Short, warm, a little dramatic ("Telegraph! The bank at Liberty was
  robbed"). Never mean to the player.
- **Idea**: a hand-made relief model of the border country on a walnut frame, lit by a low sunset, with pewter-and-
  paint miniatures on it.
- **Picture**: the map is the hero. Prairie gold in Kansas, farm fields around the Missouri towns, wooded river
  bottoms, the Ozark hills in the south-east and the Flint Hills in the west, the muddy Missouri with a riverboat,
  rail lines with ties and running trains, stage roads, dashed horse trails, towns as little clusters of buildings.
- **Colour** (from a dusty sunset): sky `#f2a25e` to `#8a4a5c` to `#2a1f2e`; parchment `#f3e6c8` panels with ink
  `#2b1d12`; wanted-poster red `#a8382c` for go buttons; brass `#c9a24a`. Travel colours are fixed everywhere (map
  rings, lit stops, buttons, the travel log): on foot pale `#efe3c4`, horse tan `#d9b35c`, stagecoach green `#3f9a58`,
  train red `#d43c30`, back trail black, riverboat blue.
- **Type**: Rye (wood-type western display) for titles and town names; Alegreya Sans for everything you read.
- **Layout**: the board fills the screen; Jesse's travel log runs across the top (gold-ringed show-yourself rounds); a
  slim camera rail sits beside the board (above it on phones) so it never covers a stop; the caption bar under the
  board says what's happening, with Skip; the riders strip and the dock sit at the side (below on phones).
- **Graphics review (Nov 29)**: the relief is now a real model-maker's relief (Kansas rising west, the Flint Hills'
  north-south grass ridges, the Osage Cuestas' east-facing steps, rolling glaciated plains north of the Missouri, the
  Ozarks as a plateau cut by wooded hollows, every river in a valley with bluffs), with baked low-sun shadows and
  ambient occlusion; woods follow the river bottoms, bluffs and hollows; towns are bigger with false fronts, churches,
  banks and depot water towers; trains run with three cars and stagecoaches run the stage roads; the model stands on
  an oak table, so the camera never shows empty sky. The camera frames the whole board to fill the stage (turned on
  its side on a phone, with a compass rose), frames your stop and its lit stops on your turn (after the others' moves
  have played), and frames each bot's ride from pick to arrival without sliding off the model. Riders are sized on
  screen (about 54 px desktop, 42 px phone). Numbers: lit stops get badges in the travel colour that step aside with a
  leader line when crowded; other numbers shrink with the zoom and hide below a readable size; taps use 44 px hit
  areas, nearest wins, lit stops preferred. At the end his sealed trail is drawn ride by ride with round numbers.
- **Review against the brief**: an earlier idea was a flat printed board with all 200 numbers. It read like a
  spreadsheet; numbers now step aside for what matters (lit stops, the posse's cloud, towns) and the full set appears
  as you zoom in. Riders started out life-size on the map and vanished; they're now miniatures on coloured pedestals,
  scaled to stay readable at every zoom.

## Rules (as built)

- **Board**: 200 stops (`map.js`, made by `tools/genmap.js` from real lon/lat: Kansas City, Independence, Liberty,
  St. Joseph, Lawrence, Topeka, Gallatin, Richmond, Lexington, Sedalia, Jefferson City and 75 more real towns, plus
  farms, fords, ranches, camps, churches and mills). 326 horse trails, 102 stage roads between 68 stage stations,
  22 rail links between 20 train stations following the 1870s lines, 7 riverboat legs between 8 Missouri landings.
- **Round**: Jesse rides first, in secret; then each lawman once. The posse sees only how he travelled.
- **Travel** (Andy, Nov 29): on foot (free, one trail, for everyone: nobody is ever stranded without tickets), horse (a
  ticket, up to two trails), stagecoach (a ticket, one stage road), train (a ticket, one rail link). Two lawmen can't
  share a stop and Jesse can't ride onto a lawman. Spent lawman tickets go to Jesse.
- **Jesse's extras**: back trails (hide the kind of travel; the only way onto the riverboat) and fresh horses (two legs,
  two rounds of his log).
- **Show-yourself rounds**: a wanted poster goes up where he is.
- **Banks** (Andy's addition): 14 banks (2 bags, or 3 in Kansas City, St. Joseph and Jefferson City; Dec 19, before 1
  and 2). Ending a ride in a bank town he may rob it, once per bank. The telegraph tells the posse which bank (not where
  he went after, on a fresh-horses turn). A robbery also posts a **reward** (Andy, Nov 29: "make robbing banks a bigger
  bonus to the posse"): every lawman gets a free horse ticket, and his next ride shows its compass direction (a hot
  trail; a back trail still hides it). (Dec 19 retune, so that robbing is common: before, a horse, stagecoach and train
  ticket each and two rides.)
- **Recognized** (Andy, Nov 29): every sighting (a show-yourself round or a robbery) makes him recognized. Two errands
  clear it, each done by ending a ride at the right stop (37 general stores, 27 stables; no stop has both; every stop
  has each within three trails, so it's two to four moves of work): new clothes at a store (until then no train or
  stagecoach, back trails included) and a stolen horse at stables (until then each horse ride shows a rough compass
  direction in the log). The posse is never told when he does them; their screen shows "Recognized in round N".
- **Winning**: the posse lands on his stop, or boxes him in. Jesse stays free to the end, or rides into one of the
  3 hideouts (Samuel Farm in Clay County, Ozark Hollow, Indian Territory Trail) with 3 bags of loot.
- **Who rides the posse** (Andy, Dec 12): the player commands the whole posse. Vs bots, "The posse" means every lawman;
  on one device a second posse player can take half of them (2 and 3 of 5); online the people in the posse share all
  the lawmen between them (bots ride the posse only when nobody does).
- **Map marks are a handicap** (Andy, Dec 12): the red marks on every stop he could be on are an option that starts
  off ("Show where he could be (easier)" in setup, "Map marks" in ☰). The count stays in the riders strip ("could be
  on 12 stops") for everyone.
- **Settings by posse size** (tuned with the sim; `TUNED` in `engine.js`):

| Lawmen | Rounds | Show-yourself rounds | Back trails | Double rides | Lawman tickets (horse/stage/train) |
|---|---|---|---|---|---|
| 2 | 24 | 3, 6, 9, 12, 15, 18, 21, 24 | 2 | 3 | 9 / 6 / 4 |
| 3 | 24 | 3, 9, 15, 21, 24 | 2 | 4 | 9 / 6 / 4 |
| 4 | 24 | 4, 10, 16, 22, 24 | 2 | 5 | 7 / 5 / 2 |
| 5 | 22 | 4, 11, 18, 22 | 2 | 5 | 6 / 5 / 2 |
| short, 2 | 17 | 3, 6, 9, 12, 15, 17 | 2 | 2 | 11 / 7 / 4 |
| short, 3 | 15 | 3, 8, 12, 15 | 2 | 4 | 9 / 6 / 3 |
| short, 4 | 15 | 3, 7, 11, 15 | 2 | 4 | 7 / 5 / 2 |
| short, 5 | 15 | 4, 8, 12, 15 | 2 | 5 | 6 / 4 / 2 |

Jesse starts with 1 train and 2 stagecoach tickets, 2 back trails, and a horse (Dec 18; before: 4 horse, 3 stage and 3
train tickets). Loot to escape: 3 bags.

**Andy's Dec 18 rules** (both games; they replace the cancelled "ticket pool" and "lawmen's tickets go to outlaws"):
- **A. Starting tickets**: every outlaw starts with 1 train and 2 stagecoach tickets. Lawmen never pass tickets on.
- **B. Horses**: an outlaw starts on a horse and rides it free (up to two trails a turn) as long as he keeps it. On foot,
  by stagecoach, train or riverboat he leaves it behind and is 🚶 on foot (one trail a turn) until he gets another at
  stables, at the start of a turn: **steal** one (free; witnesses report "a horse was stolen near <town>", the bank town
  nearest the stables: `entry.stole`) or **buy** one (1 bag; nobody reports it: the bribe `horse`, now `silent`). There
  is no free horse → foot → horse. A new horse also clears a horse the posse knows (Recognized). A back trail keeps the
  horse. Jesse's status chip says 🐎 on a horse / known horse / 🚶 on foot; at stables the dock offers Steal and Buy.
  *Choice*: walking leaves the horse (otherwise horse → foot → horse would stay free).
- **C. Sharing gold** (Gang v Gang): a rider gives bags to another rider of the same player on the same stop (💰 Share
  gold in the dock; `{t:'give'}`; it doesn't use a ride). The gang bot hands bags to the rider leaving by an exit
  when the safehouses are closed, and splits a big carry before a job.
- **D. Hidden officers** (as changed on Dec 19, below): every robbery (classic bank; Gang v Gang bank, train or
  stagecoach job) rolls a die. The posse may hide officers (`{t:'cop', at}`); where they wait a robbery springs the
  trap, caught on 1 officer 5–6, 2 officers 4–6, 3 officers 3–6. (Dec 18 it was "a 6 means caught" everywhere.) *Choice*: any open
  bank or job, on a lawman's move (it doesn't use his ride), costs that lawman a stagecoach ticket, 3 a game, 3 in one
  place, one a round. The outlaws see the count (🕵 2/3) and which lawman paid, never where; the posse's screen tags
  its officers. The die is `sha256(law salt : round : stop)`, so neither side steers it. The old "shots fired" and
  "trap" luck are gone (the die replaces them).
- **E. No numbers**: every place goes by its name on the map, the telegraph, the log, reports, cards, tips and help;
  ids stay internal. Map art direction: a lit stop gets a name badge in its travel colour (pin under it, leader line
  when it steps aside; at most 7 on a phone, 14 on a computer, the rest are glowing coloured pins); every other stop is
  a small pin (red where he could be); town names in the wood-type face come in with the zoom, then farms and crossings
  close up, each only where it has room.
- **F. Rival gangs never see each other**: see Gang v Gang. `tests/rival-noleak.js` checks it in the browser, vs bots
  and on one device.
- **G. Back trails**: 2 for each outlaw. A back trail is a secret trail from his stop to one of the 3 towns nearest it
  (straight-line, `JJ.BACK`). Only outlaws see them: dotted ink lines on their own map (bold when Back trail is on);
  never drawn on a posse screen, and lawmen can't ride them. The log shows a black square, no direction. (They are no
  longer a hidden kind of travel, and no longer the way onto the riverboat: the riverboat is free, blocked while
  recognized.)
- **H. Double rides** (was "fresh horses"): a walk plus one other ride, in either order; never two trains, two
  stagecoaches or two horse rides (`JJ.doubleOK`). The dock shows the allowed pairs when it's on, and the second ride
  only lights what's allowed.
- **Online trade-off**: the posse's officers (`st.lsec`) travel in the room with the public state, so a determined
  outlaw could read them from the browser's storage; no outlaw screen, bot or text ever uses them (`JJ.jview`, checked by
  the sims' peek tests). Keeping them on the posse's device would need a second referee; left for later.


**Andy's Dec 19 rules** ("once a trap is sprung it doesn't go off again (and it's announced in the paper). Also, it
doesn't capture everyone. And, let's make it where most robberies are 1-2 people"), in `engine.js` (`dieResult`,
`trapCatch`, `springTrap`, `copsWaiting`, the rule's words in `DIE_RULE` / `dieRule`) and `gang.js`:
- **1. A trap springs once.** A robbery where officers wait springs the trap: those officers are used up (`st.lsec.at`
  loses them; `st.cops.sprung` is the public record), whether they catch anyone or not, and it never goes off again (the
  place is robbed, and no officer can be hidden in a robbed place). The newspaper tells everyone: "Officers sprang a
  trap at the bank in Liberty". Classic: the posse gets a Border Gazette card, Jesse's robbery card prints the paper's
  line, and 📜 Reports carry it on both sides. Gang v Gang: the posse's Gazette leads with it, the robbers' job card
  prints it, a rival gang reads it in the paper, and Reports carry it. Outlaws see 🕵 officers *still waiting* (and how
  many were used up), never where.
- **2. A trap doesn't capture everyone.** When the die catches, each officer waiting there catches one robber, picked at
  random; in a crew of two or more at least one robber always gets away with his share (`trapCatch`: crew 1 → 1, crew 2
  → 1, crew 3 → up to 2). A lone robber is the whole crew, so classic Jesse is caught (the posse wins). *Choice*: the
  robbers who get away keep their share of the take (the bags times free robbers over crew).
- **The plain 6, made consistent** (*choice*, so the rule reads the same everywhere): only officers catch anyone. With no
  officers there, nobody is caught, and a 6 means the town marshal drove the robbers off with nothing (no loot, no
  reward; they were still seen: recognized, hot trail). Before, a plain 6 caught the whole crew (classic: lost the game).
  The same words are in help, How to play, the rob buttons' tips, the robbery cards and the Caught screen.
- **3. Most robberies are 1–2 people.** Gang v Gang jobs need a crew of 1 or 2: a bank 1 (2 at the big three), an
  express train 2, a stagecoach 1 (`drawJobs`); posted loot `JOB_BAGS`: bank 3 (5 for two), train 5, coach 2. The
  bots rob with exactly the crew; 80% of robberies are by one rider. Classic: banks pay 2 (3), the reward is a horse
  ticket and one hot ride, and Jesse's bot robs readily (`ROB_W`), weighing where the posse likely hid its officers from
  the public reckoning at the time each officer went out (`trapRisk`; `AMBUSH_W`). Personalities aim higher (Bold 7,
  Fox 5, Ghost 3 bags; Ghost's greed 0.5).
- Robberies before and after (all-bot sims): classic **0.27 → 1.73 a game**, his wins ranked Skin 90% / Clean 9% /
  Famous 1% / Legend 0% → **30% / 32% / 27% / 12%**; Gang v Gang **3.6 → 6.0 jobs a game** (crews 1: 80%, 2: 20%),
  gang wins ranked Legend/Famous/Clean/Whisker 8/22/32/38% → 15/26/30/16% (see Balance).

**Loot rank and bribes (Andy, Dec 14, 2026; built Dec 18):**
- **The loot rank**: when Jesse wins, the bags he *carries away* rank the getaway: 0–1 "Got away with his skin", 2–3 "A
  clean getaway", 4–5 "A famous getaway", 6 or more "Legend of the border" (`JJ.RANKS`, `rankOf`). The hideout still
  needs 3 carried bags. His status chip shows the bags, the rank and how many more make the next; the end sheet shows the
  rank, the ladder, the bags robbed and spent. The arcade score is the bags carried away.
- **Bribes** (`JJ.BRIBES`), paid with a bag at the stop where he *starts* his turn, one a turn, before the ride (a card
  shows the cost, the bags before and after, the rank it leaves and the rumour, before you pay): a **train ticket** (1
  bag, at a railway station) or a **stagecoach ticket** (1 bag, at a stage station), +1 ticket and the agent looks the
  other way, so that kind rides from this station this turn even while recognized; a **fresh horse** (1 bag, at stables),
  +1 Fresh horses; **a friend to hide him** (2 bags, anywhere), no poster at his next show-yourself round (he isn't
  recognized by it either). Spent bags are gone: they count for neither the rank nor the hideout.
- **The rumour**: every bribe puts "money changed hands near <town>" on the telegraph (the bank town nearest the stop he
  paid at, `JJ.REGION`). The posse learns roughly where he started that round, never which bribe; the posse's reckoning
  (`possibleStates`) uses it, and the sealed log checks every bribe at the end (`verify`: the place, the rumour, the bags).
- Built so later rule changes stay small: bribes are data (`BRIBES`: cost, where, what it buys) and paid through one
  function (`payBribe`); the ticket pool, starting tickets and buying tickets with gold, the horse-stable rule, posse traps
  and hiding the stop numbers (all waiting on Andy) are **not** built.

## Balance

**Dec 19, with Andy's Dec 19 rules** (traps spring once and catch part of a crew, only officers catch, 1–2 rider jobs,
paying banks; same seeds as Dec 18). Classic (`node tests/sim.js 1200 9000` and `1200 20000`): Jesse wins **56% and 58%**
(before 58% and 55%), 0 rule errors, 0 peeks, 0 officer peeks, the reckoning never lost him. **Robberies 1.73 and 1.67 a
game (before 0.27 and 0.29)**; caught by a sprung trap in 5% of robberies (before 22%, mostly plain 6s). His wins rank
Legend 12% / Famous 27% / Clean 32% / Skin 30% (seeds 20000: 13 / 24 / 35 / 27; before: 0 / 1 / 9 / 90). Retuned: banks
pay 2 (3), the reward is a horse ticket and one hot ride, Jesse's bot `ROB_W`, `ROB_C`, `AMBUSH_W` and `trapRisk`,
personality aims. Gang v Gang (`node tests/gang-sim.js 100`, 400 games): the law wins **57%** (before 57%), 0 rule
errors, 0 peeks; **5.9 jobs a game (before 3.6), 79% by one rider and 21% by two**; 0.6 traps sprung a game, every one
catching part of a crew at most; gang wins rank Legend 18% / Famous 31% / Clean 36% / Whisker 14% (before 8 / 22 / 32 /
38). With the job luck on (`gang-luck-sim.js ../ 400 11`): gang 41% (before 43%), 0 errors. Rival gangs:
`gang-rivals.js 120` law 37% (before 34%), `rival-split-sim.js 200` law 33% and `rival-split-sim.js 400` law 37% (before 39%; run-to-run noise about ±3). Retuned: `JOB_BAGS`, `GANG_STASH` 7 and
`RIVAL_STASH` 8 (a leader waits for a bigger stash before heading out), the gang bot's trap guess.

**Dec 18, with Andy's Dec 18 rules** (`node tests/sim.js 1200 9000` and `1200 20000`, 2,400 all-bot games, 0 rule
errors, 0 peeks, 0 officer peeks, the reckoning never lost him): Jesse wins **58% and 55%** (before the rules, same
seeds: 56% and ~55%). Seeds 9000 by posse size: 2 lawmen 55%, 3 54%, 4 61%, 5 62% (short: 63%, 55%, 62%, 50%). A game
has 0.27 robberies (before about 0.8), 22% of them caught by the die; 2.9 officers hidden; 1.6 horses stolen (bought:
rare, he seldom has bags to spare); 1.3 back trails; 1.5 double rides (mostly back trail + walk and horse + walk).
Robbing games: Jesse wins 44–54%; quiet games 55–64%. His wins rank: Skin 90%, Clean 9%, Famous 1%. Retuned: double
rides, lawman tickets and show-yourself rounds (table above); bot weights `HORSE_W`, `STEAL_W`, `AMBUSH_W`, `COP_T`.

**Dec 18, earlier the same day, with the loot rank and bribes** (before Andy's Dec 18 rules): Jesse won 56% and 57%.

The table below is from Dec 2 (tests/sim.js 1200 9000: 1,200 all-bot games, 0 rule errors, 0 peeks in 9,668 checks):

| Lawmen | Full chase: Jesse wins | Short chase: Jesse wins (60 games each) |
|---|---|---|
| 2 | 55% | 65% |
| 3 | 58% | 58% |
| 4 | 52% | 60% |
| 5 | 61% | 53% |

Both styles win: games where Jesse robbed at least one bank he won 73-78% (full chase); games where he never robbed,
39-56%. (Robbing bots only rob when it's safe, so robbing games are partly the easy ones.) Jesse's three bot
personalities all win between 44% and 69%. Run-to-run noise is about ±4 points on 240 games.

## Balance fix, Dec 21, 2026 (weekly report of Dec 20)

The weekly report found the one-gang Gang v Gang (Jesse and five riders against the posse, still reachable from old
saves, the hidden setup buttons and the tests, though setup now offers rival gangs) down to **gang 17%** (`gang-sim.js
100`), 21% with the job luck and **6.5% in the short chase**: the getaway fund, tuned on rival gangs at $300 a rider,
asked one gang of six for $1,800 before anyone could buy a fare, more than its stash usually held. Two node tests were
also red. Changes (the reasons are in DECISIONS.md):

- **One gang's fund**: $100 a rider (`MONEY.fundOne`, $600), scaled to the chase's length ($70 a rider, $420, in the
  short chase; `fundPer`). Rival gangs keep $300 a rider.
- **The one-gang bot** pays witnesses only with a lawman one trail away (30%; it spent about $250 a game on witnesses the
  posse bots never read), and its Jesse heads for the border once the stash is $200 (`GANG_STASH` 2, was $700).
- **`gang-help.js` `orderFlow`**: a bribe, money handed over and a horse get their own line (it read every record as a
  ride and crashed on the Dec 20 bribe records; `tests/gang-explain.js`).
- **`tests/traps.js`** checks Andy's Dec 20 crews (3 / 2 / 1) instead of the Dec 19 "one or two riders".

| Mode (all bots) | Before (Dec 20) | After (Dec 21) |
|---|---|---|
| One gang, `gang-sim.js 100` (400 games, luck off, 1 in 5 short) | gang 17% | **gang 42%** (1g1l 47%, 2g1l 41%, 1g2l 36%, 2g2l 44%); 0 rule errors, 0 peeks |
| One gang, job luck on (`gang-luck-sim.js .. 200`; 400 games seed 11) | 21% | **47%**; seed 11: 42% |
| One gang, short chase (`SHORT=1 gang-luck-sim.js .. 200`; 400 games seed 11; `JJ_SHORT=1 gang-sim.js 50`) | 6.5% | **26.5%**; seed 11: 21% (23% luck off); 25% |
| Rival gangs, `gang-rivals.js 120` | law 48% | law **48%** (unchanged code path) |
| Rival gangs online, `rival-split-sim.js 100` | law 45% | law **45%** |
| Classic chase, `sim.js 400` | Jesse 56% | Jesse **56%** (untouched) |

The short chase for one gang is still under 30%: it was 19% before the fund, and no fund amount lifts it past about 27%
(fewer posse horse tickets in the short chase would; left for Andy). Run-to-run noise is about ±3 points on 400 games.

## Andy's Dec 20 changes, part 2

Andy: "a thief should be able to pay witnesses. If he is recognized at all, an option on the square should be to
silence a witness (cheaper) or get the witness to tell a false story to the newspaper... the graphics around the game
need some work. Way too much reading and the important things are hidden. The newspaper should be a major feature and
it should include the stories (what was robbed, who was involved, where they went, estimates of how much was stolen,
etc). AND I think the graphics for the thieves should be different if they are on horse or walking... Let's make it
where the amount at the safehouse determines when they can leave (then the individual contributions to the safehouse
money)." Asked to choose, Andy: getaway "combine a and c" (a gang-wide target, then fares by stake); witnesses: "let's
eliminate the posse v Jesse and just focus on the gang v gang (if multiplayer, each person gets 1, if not 1 person
controls both gangs)... pay in dollars, use the money to bribe your way out".

- **Gang v Gang only, rival gangs**: setup no longer offers the classic chase or a single gang (their code stays, so
  old saves and the classic tests still run; `tests/gang-play.js` reaches the one-gang game through the hidden buttons).
  Vs bots you ride **both gangs** (no curtain: the screen follows whichever gang is riding), or the posse. On one device
  and online each person takes a gang.
- **The getaway fund**: each rider keeps $50 at a safehouse and stashes the rest (his **stake**). No fare is sold until
  the gang's stash reaches **$300 a rider** ($900 for a gang of three; `MONEY.fund`, a choice tuned by the sims; one
  gang of six against the posse: $100 a rider, $70 in the short chase, since Dec 21: see below). After
  that, fares ($150) come out of the stash, **biggest stakes first**: money is held back for every rider who put in more
  and has no fare yet (`fareQueue`). The bots hand the band's money to their leader on the way home.
- **Bribes** (in a town, before riding; paid at once, richest first; `BRIBES`): when someone in the band is
  recognized, 🤐 silence the witnesses ($40 a rider: lawmen asking there hear nothing of the band's last rides out) or
  📰 a false story ($100: the Gazette, and any lawman who asks there, get a wrong direction, 3 to 5 eighths of a turn
  off). Also 🚂 +1 train ride ($75 a rider), 🚌 +1 stagecoach ride ($50), 🐎 +1 double ride ($100). The posse's
  reckoning uses neither witnesses nor ticket counts, so it stays exact. Gap: online rival gangs (split secrets) treat
  a false story as silence.
- **The Border Gazette** is a front page now, for both sides (the gang reads last round's paper when its turn comes):
  a lead story with a picture of the job, an arrow for which way they went, the riders named, the take as an
  **estimate** ($950 to $1,500), other stories in columns, and a tally (robberies, money stolen, jailed, caught, rounds
  left).
- **Riders on foot** are drawn walking (no horse), and the band's map tag starts 🐎, 🚶 or 🐎🚶.
- **Less reading**: each "Good to know" note shows once on a device (not once a game); the robbery card's two
  paragraphs are four short tags.
- **Balance** (`gang-rivals.js 120`): law **48%**; when a gang wins, Jesse's 34 to the Youngers' 28; 0 rule, peek or mask
  errors. (Before the fund: law 34%. Escapes are slower on purpose.)

## Andy's Dec 20 changes

Andy: "The log at the top is still way too small. I want the current turn (or last turn) to be a bigger deal and easier
to read. Also, the reports are way too hidden. They should be a highlight. If playing 2 gangs, catching someone in the
other gang should point to his leader, not Jesse. It should be easier and more common to find single robbery locations
to pick up some quick cash. Banks and trains should take 3, stagecoaches should take 2. And the fare out of the country
should be X dollars, not just bags of gold? Like horses, clothes, etc. And each person should have X dollars to start
with?"

- **The travel log** (both games): the last round ridden is a big cell in words ("Round 6 · 🐎 Jesse rode by horse ·
  heading ↗ · seen!"; Gang v Gang: "3 rode 2×🐎 🚶 · a job robbed $"). The other squares are a little bigger.
- **Reports** (both games): the newest report is a headline over the map ("📜 New report", or "3 new reports") until
  you close it or tap "Read all", which opens the reports. The 📜 button glows while there are new ones; the Reports
  section is taller, its title bigger, and its newest line is highlighted.
- **Rival gangs**: a caught Younger gives up **Bob Younger's** stop, not Jesse's (a beat on the map, a "Bob Younger was
  here" poster, the reports and the posse's reckoning). A lawman on a stop with riders of both gangs catches both.
- **Money (Gang v Gang only; a choice: the classic chase keeps its bags)**: dollars everywhere. Each rider starts
  with **$100**. A horse costs **$100**, new clothes at a store **$25** (no money: he stays recognized), a **fare out
  of the country $150** (bought at a safehouse; the band pools its money, richest first). At a safehouse each rider
  keeps **$50** in pocket and the rest is stashed. Score: dollars stashed or carried away + **$400** a rider who got
  away (+$400 if Jesse did). Ranks at $4,400 / $3,400 / $2,400. All numbers are choices, in `MONEY` and `JOBS`.
- **Jobs**: banks and trains need a crew of **3** ($1,200; $1,500 at the big three banks), stagecoaches **2** ($600).
  New **quick-cash jobs** for one rider, drawn often: 6 store tills ($200), 4 saloons ($250), 4 ranch payrolls ($250),
  on the map as 🏪 🍺 🐄. The bots take them first when short of money.
- **Balance** (luck off unless noted; measured before part 2's getaway fund, which took it to 17%: see the Dec 21 fix): `gang-sim.js 100` (400 games): gang wins **42%** (before 40%), 0 rule errors,
  5.0 jobs a game (crews of 1: 70%, 2: 4%, 3: 26%). `gang-rivals.js 200`: law 34%; when a gang wins, Jesse's gang 76 to the Youngers' 56 ($661 v $595 a game), 0 rule, peek or mask errors; `rival-noleak.js`: 7,133 screen checks, 0 failed. `rival-split-sim.js`: law 33%.
  `gang-luck-sim.js`: gang 40%. The classic chase is unchanged.

## Gang v Gang (Andy, Dec 12, 2026)

Andy's redesign, offered as a second game in setup ("make this version an option to play... call it Gang v Gang",
13:32). Classic chase stays the default. Rules are in `gang.js` (pure JS, node and browser), the help in `gang-help.js`.

**Rules as built** (choices the builder made are marked *choice*):
- **Sides**: 5 lawmen against Jesse + 5 riders (Frank James, Jim and Bob Younger, Clell Miller, Charlie Pitts). Up to
  4 players, at most 2 a side; any seat can be a bot. One player on a side rides all of it. Two posse players: 2 and 3
  lawmen. Two gang players: Jesse + Frank + Jim, and Bob + Clell + Charlie (*choice*: Andy's posse split, extended).
- **Start**: the gang starts as two hidden bands of three, on two of the classic start stops at least 4 moves apart
  (*choice*). Lawmen start as in the classic chase.
- **Round**: the gang rides first, in secret: every free rider rides once (twice with fresh horses). Riders on one stop
  are a **band**: one order moves them together and each rider pays their own ticket; untick a rider to split off
  (they ride later in the same round). Then each lawman rides once.
- **Each rider has Jesse's limits and tricks from their own supply**: horse/stage/train tickets (Jesse 5/3/3, the
  others 5/3/2), 2 back trails, 2 fresh horses, recognized after being seen (no train or stagecoach until new clothes;
  horse rides show a direction until a stolen horse). Spent lawman tickets go to Jesse. Short game: 4/2/2 (Jesse
  4/3/2), 1 back trail (Jesse 2), 1 fresh horse.
- **What the posse sees**: one travel-log square per rider each round, shuffled together (kind of travel, and the
  direction when a rider's trail is hot or his horse is known), so they never learn who rode with whom, how many bands
  there are, or which rider is which. The gang's whole round is published at once when its last rider has ridden.
- **Jobs** (changed again on Dec 20: see "Andy's Dec 20 changes") (public, drawn each game; Dec 19, Andy: "most robberies are 1-2 people"): 6 banks (crew 1, or crew 2 at the
  big banks of St. Joseph, Kansas City and Jefferson City), 4 express trains at rail stations (crew 2) and 6
  stagecoaches at stage stations (crew 1). Loot (`JOB_BAGS`): a bank 3 bags (5 for a crew of two), a train 5, a coach 2.
  (Before: crews of 2 or 3 at banks and trains, 2 bags a crew member.) A band at least as big as the crew that ends a ride there may
  rob it, once per job. If the band is bigger, the riders carrying least do the job (*choice*); the loot is split evenly
  and each rider carries their own share. With fresh horses a band may rob on its first ride and ride on with the
  second (*choice*: the getaway, as the classic chase allows).
- **Noise**: the telegraph reports each robbery at the end of the round: which job, the crew size and the bags. The
  robbers are recognized, their next ride shows its direction (a hot trail of 1 ride, as in the classic since Dec 19), and
  every lawman gets a free horse ticket (*choice*: the classic chase gives horse, stagecoach and train; with up to 16
  jobs that flooded the posse).
- **Luck and jail** (Andy, Dec 13: "we should have a little luck in this... time in prison for 1 or all if it goes badly?
  Which gives jail breaking possibilities?"): every job rolls its luck from the gang's secret stream (`LUCK` in
  `gang.js`): payroll day 14% (the posted bags plus one per crew member), clean 58% (the posted bags), thin haul 15%
  (1 to one less than posted), empty 5% (none), shots fired 6% (one random robber jailed, the rest take their part),
  a trap 2% (the whole crew jailed). The bags go to the free robbers one at a time, each to a random one. A jailed
  rider sits in the jail on the job's stop, off the map, and loses what they carried; after 5 rounds (short: 4) they
  serve their time and walk out there, recognized (the posse sees it). Still inside at the end: caught. Any band that
  ends a ride on a jail may try a **jailbreak** (*choice*: 50% + 15% a rider, at most 90%); it works: everyone in that
  jail rides with them (recognized); it fails: they're driven off and half the time one of them is jailed too. The
  posse can sit a lawman on the jail to stop it. Jailings, jailbreaks and releases are on the telegraph at the end of
  the round. To pay for the luck (it cost the gang bots about 6 points of wins), every rider has 3 back trails, not 2
  (full chase). `opts.luck = false` turns the luck off. (Since Dec 18 the jailing is the officers' die, and since Dec 19 a sprung trap
  takes one robber an officer, never a whole crew of two, and a plain 6 only drives them off: Andy's Dec 19 rules.)
- **More for the posse to go on** (Andy, Dec 13): *witness reports*: a lawman who ends a ride (or stays) in a town
  hears of riders who rode out of it in the last 2 rounds, or rode through it in the middle of a two-trail horse ride:
  how many, which way (8 directions) and when ("3 riders rode out south-east this round"). Only the gang's side can
  work it out, so the referee does it, once per lawman a round (`witnesses` in `gang.js`); the posse sees a toast, a
  caption, and the latest report in the gang's card. *The Border Gazette*: after a round with a robbery (or jail news)
  the posse gets a newspaper card that names the robbers. *Tracking*: the robbers' squares in the travel log carry
  their names (a gold ring; the gang's card lists each tracked rider's last ride) through the next show-yourself round,
  and each show-yourself round starts tracking one of the riders it shows. A tracked rider who has new clothes and a
  stolen horse (no longer recognized) goes cold: tracking stops, and the newspaper says so (Andy: "reset the guy if he
  changes clothes/horses"). *After a robbery the whole band* is recognized and needs new clothes and a stolen horse,
  not only the crew. None of this changes the bots (they already reckon every possible stop): gang wins 49% both ways
  in 400 bot games.
- **The job on screen** (Andy, Dec 13: "I can't tell I did a job... it should also show how many bags the people
  have"): at a job you can pull, the gold "💰 Rob ...!" buttons come first, at the top of the dock (the plain rides are
  "Just ride there"); after the robbery a card shows the luck, the bags taken against the posted bags, each robber's
  bags and who was jailed. Riders' bag counts are gold tags in the riders strip, and each band's tag on the map shows
  its bags ("Jesse, Frank · 💰4").
- **Safehouses**: 3 per game, secret, one in each third of the map (quiet farms and crossings, never a job, an exit
  or a town). Ending a ride at one with loot **stashes** all of the band's loot (it counts even if those riders are
  caught later) and gives every rider in that band who has no ticket yet an **escape ticket**, drawn then: Mexico,
  Canada, San Francisco or New York (*choice*: a rider keeps their first ticket; the whole band gets it, not only the
  carriers, so a rider who rode along can escape too).
- **Exits**: each destination's escape track leaves the map from two edge stops (Canada: 8 Trenton, 10 Elk Spring;
  New York: 14 Sycamore Spring, 182 Buffalo Creek; Mexico: 191 Lamar, 184 Lacey mill; San Francisco: 67 Wamego,
  133 Emporia). A rider who ends a ride on an exit of their own ticket **gets away** with what they carry. The posse is
  told only that someone slipped off the map.
- **The end** (Andy, 13:34: "if they don't make it out, they are caught"): when the last round ends, every rider still
  on the map is caught and loses what they carry; stashed loot still counts. The board warns from 4 rounds out ("3
  rounds left: riders still on the map will be caught"), on the round counter, in the dock and in the 💡 line.
- **Show-yourself rounds** (the classic schedule with five of them: full 3, 8, 13, 18, 24 of 24; short 2, 5, 8, 11, 16
  of 16): in the n-th one, n random free riders are shown (all of them in the fifth), as unnamed outlaw figures and a
  "SEEN" poster. **Jesse is not in the draw** (our reading of Andy's rule; one switch: `JESSE_SHOWN` in `gang.js`).
- **Capture**: a lawman who lands on a band catches every rider in it, and loses them their carried loot. Every catch
  makes them talk: Jesse's stop at that moment is shown to the posse (a poster on the map, "Jesse was here, round N").
  A rider with no legal ride at the start of the gang's turn is boxed in and caught. Catching Jesse works as in the
  classic chase (land on his stop), but the game goes on, for the law's better results.
- **Result**: the law's three results, best first: every rider caught including Jesse (the clean sweep); Jesse and at
  least one of his riders; all five riders but not Jesse. Otherwise the gang wins (*choice*: Jesse caught with all five
  others away is a gang win, read literally from Andy's list), scored: loot taken away (stashed + carried out by riders
  who got away) + 4 per rider who got away + 4 more for Jesse. The score ranks the getaway: Out by a whisker (under 25),
  A clean getaway (25+), A famous getaway (31+), Legends of the border (38+), set so a careful gang lands in the middle.
  The end sheet lists each rider's fate, the score, the safehouses and the checked seals.
- **Hidden information**: the gang's secret holds every rider's stop, status, tickets, carried loot, ticket, the
  safehouses and the stash. The posse's view is `JJG.strip`; posse bots get only that; the posse's reckoning
  (`JJG.reckon`) folds the public log into where the riders could be (a mass over stop and status) and where Jesse could
  be (reset to one stop by each catch). Online, the room holds only the public state; the gang's device keeps the secret
  (the first human gang player's, or the host's for a bot gang), referees catches and the end, and seals every round.
  Two gang players on two devices share the secret end to end: each device publishes an ECDH public key in the room,
  and the secret travels as AES-GCM ciphertext (`d.gsec`) only when the turn passes between them (at most twice a
  round, so the writes say nothing about bands). Every round's stops are sealed (`sha256`) and opened and checked by
  every screen at the end (`JJG.verify`: seals, every ride against the shuffled log, sightings, crews).
  **Two gang players vs two posse players online (Dec 13).** The stall in the first three-tab test came from the test
  rooms, not the hosted store: the kit's between-tabs store read and wrote `localStorage` in two steps, and each tab
  reads its own cached copy, so two tabs could both "win" the same revision and one write was silently lost (the hosted
  store's `arcade_room_put` is a real compare-and-set: `update ... where rev = expected`). Fixed in the kit (`net.js`,
  the local adapter): the room now lives in IndexedDB and the read-check-write is one transaction, atomic across tabs,
  with a mirror in `localStorage` so listing and tests still read it there. On top of that, Gang v Gang now writes its
  room with a **single writer**: the room holds a token (`d.tok = { to, why, seq, at }`) and only its holder writes the
  game. It moves with play: the gang's device after hiding; whoever moves next; after every lawman's move, the gang's
  device ('ref') to look for catches, which hands it on; between the two gang devices together with the encrypted
  secret. Every write is compare-and-set and checked against the room's `fx.seq`, so a retried write is never applied
  twice; every game write notes its writer and the token holder (`d.wlog`, checked by the tests). If a 'ref' holder is
  silent for 45 s, the next mover takes the token. Saved secrets remember the public state they belong to (`_pub`), so a
  version saved for a write that lost a race is never mistaken for the current one.
- **Bots**: the gang's bot gives one order at a time for the band of the next rider: home to the nearest safehouse with
  loot, out through its exit with a ticket when time or temper says so, otherwise the best job it can crew (loot, crew,
  distance, how close the law is, and how far the job is from a safehouse late in the chase); bands split when a job
  needs fewer. It avoids every stop a lawman can reach, uses fresh horses to rob and ride on or to escape, and back
  trails sparingly. Each bot-ridden rider has a hidden personality (Jesse is the Boss; the others are a Train Robber,
  Coach Robber, Bank Man, Cautious Stasher or Runner), shown at the end. Posse bots (the classic Tracker, Cutter and
  Steady Hand) hunt the riders' mass, chase Jesse hard once a catch has shown him, guard open jobs and, late on, the
  exits; they never see the secret (`tests/gang-sim.js` moves every rider and flips their status and checks the posse's
  move doesn't change).

**Safehouses close (Andy, Dec 14):** a lawman who rides onto a safehouse closes it down for good: the gang can't stash
or get escape tickets there any more (loot already stashed stays theirs). Only the gang's side knows where the
safehouses are, so its referee spots it after each lawman's move (`referee`, `JG.closedAt`, `st.closedSafe`, public). The
posse sees a beat ("Byrd found a gang safehouse at ... and closed it down"), a line in 📜 Reports and a "🚫 Safehouse
closed" tag on the map; the gang hears it on its own screen. The gang bot heads for the open ones; with all three closed,
carriers can only leave by an exit with a ticket. About one closes a game; the gang's wins went from 50% to 47% on the
same 400 bot games (`node tests/gang-sim.js 100`).

**Rival gangs, Dec 18 (fair between the gangs):** each gang has a leader (Jesse; Bob Younger), both bosses and neither in
the show-yourself draw; the law wins when neither leader gets away, otherwise the gang with more money away wins.
`node tests/gang-rivals.js 200`: law 38%; gangs' wins 59 (Jesse's) to 63 (the Youngers'), money 4.1 to 4.4 a game
(before: 60% law, 30 to 17, so Jesse's gang won almost twice as often). **Gang v Gang with the Dec 18 rules**
(`node tests/gang-sim.js 100`, 400 games): the gang wins 45% (before 46%), 0 rule errors, 0 peeks, 0 officer peeks;
a game has 4.5 horses stolen, 3.0 officers hidden, 3.7 jobs (16% of crews caught by the die), 2.8 back trails, 2.3
double rides, and a little gold shared.

**Rival gangs (Andy, Dec 14, suggestion #18: "2 posse vs 2 gang ... gangs compete against each other"):** a choice in
setup under Gang v Gang ("Gangs: One gang | Rival gangs"), vs bots and on one device. Jesse's gang (Jesse, Frank, Jim)
and the Younger gang (Bob, Clell, Charlie) are two players, either a bot, against a posse of two (the player rides the
whole posse vs bots). The law's results are the same as ever (it's still one outfit to the law); when the law doesn't
win, the gang that got the most money away (stashed plus carried out) wins, riders away break a tie, still level is a
dead heat. **Each gang sees only its own riders**: its screen draws, advises and lists only its own (`JG.maskFor`: the
other gang's riders, loot, tickets, stash and beats are taken off its copy of the secret; the riders strip shows them as
"rival · whereabouts secret" with only public news), a rival bot plays on that same masked copy, and on one device a
curtain goes up between the two gangs. Show-yourself rounds take turns: the 1st shows riders of Jesse's gang, the 2nd
the Youngers', and so on (still never Jesse).

**Rival gangs online (Andy, Dec 18: "1 play the posse, 1 play gang 1, 1 play gang 2"; built Dec 18).** Rival gangs are
in the Online tab. The lobby has three seats (Jesse's gang, the Younger gang, the posse, up to 2 people); the host moves
people between them and an empty seat is a bot. **Each gang keeps its own secret** (`opts.split`, gang.js "Rival gangs
online"): the gang's device holds a secret shaped like the whole gang's with the rival's riders masked off the map
(`sec.k`, `sec.mine`), so no device ever holds both gangs' stops. The gang turn has two halves (`st.half`: Jesse's gang,
then the Youngers, the offline order). At the end of its half a gang works out its part of the round (`halfPart`: rides,
sightings, robberies, jail, tracking) and its half of the seal (`sealPart`); Jesse's gang hands its part to the Youngers'
device encrypted with the existing ECDH scheme (`d.gx`, AES-GCM with a key only those two devices can derive), and that
device publishes the whole round shuffled together (`publishRound`), so the travel log is exactly what one shared secret
would write. Witness reports travel the same way and are merged into one report. Each gang's device referees only its own
riders (catches, being boxed in, an empty half). At the end both secrets open in the room (`st.rev`) and the result is
worked out on the merged secret (`mergeHalves`, the same `finish`); every screen checks the seals (`sealSplit`: each
commit is `sealA+sealB`). The room's token (`d.tok = { to, why: hide | gang | ref | judge | law, k }`) says which device
writes next; after every lawman's move both gangs' devices referee in turn. A bot gang's secret lives on a device that
isn't the rival's: a posse player's, else the host's (never drawn there). Secrets, keys and the hand-over inbox are kept
per room and device (`jj:sec:<code>:<k>:<device>`, `jj:ek:<code>:<device>`, `jj:gx:<code>:<device>`).
*Choices and trade-offs*: each gang hides itself, so Jesse's gang starts in the west half of the start stops and the
Youngers in the east half (they can't check each other's distance), and Jesse's gang picks the three safehouses and hands
them over; a caught Younger can't tell the posse where Jesse is (only Jesse's gang knows); a jailbreak frees only your
own gang; a lawman landing on riders of both gangs makes two catches; a gang whose riders are all off the map says so
(public `st.gone`), and the chase ends when both have. Jesse's gang's robberies this round reach the Youngers' device
before they ride (as the offline mask already showed them), so the two gangs never rob the same job in one round.
Balance (`node tests/rival-split-sim.js 200`, all bots, short and full): law wins 39% (offline rival gangs: 38%), Jesse's
gang 64 to the Youngers' 54, money 4.1 v 4.3 a game, 0 rule errors; the reckoning held every free rider.
Tests: `tests/rival-split-sim.js` (the protocol without a browser: masks, hand-overs, public state, reckoning, seals) and
`tests/rival-online.js` (three devices as tabs with their own device ids on the kit's local room adapter: a full game,
a bot Younger gang held by the posse's device, and a device reloaded mid-game coming back from Continue; checks every
room write, which device can open each hand-over and what it holds, every screen's drawing, state and words, the token
holder, and the identical final state with checked seals). The tabs share one browser profile, as the kit's local rooms
need; each keeps its secrets under its own device id. `node tests/gang-rivals.js 120`: 0 rule errors; a rival bot never peeks and a gang's screen
(reports, log, advice, rides, cards) never changes when the rival's secret does; the law wins about 60%.

**The game explains itself**: a tour on each side (gang 8 steps: the goal and the end rule, bands, jobs and crews,
safehouses, exits, what the posse sees, "Try it now", the 💡 line; posse 7 steps), the 💡 line (the last-rounds warning
first, then escape, stash, danger, a safe job, errands), first-time notes (bands, a job in reach and its crew, loot to
stash, a new escape ticket, the last 6 rounds), cards for every stop (jobs with crew and loot, exits and whose ticket
fits, safehouses on the gang's side only, "a rider could be here (about 40%)" on the posse's), cards for every rider
(tickets, loot, ticket, recognized), checklists for blocked rides and robberies, every button explained (hover, press
and hold, the ? sheet), flows for every ticket, loot share, stash, ticket and getaway.

**The map**: jobs are parchment tags on the map with the job's sign (a $ for banks, a stagecoach, a locomotive), one
little outlaw figure per crew member and the bags; a robbed job is greyed and struck through. A stagecoach waits at
each coach job, an express train (blue locomotive, gold car) at each train job and a strongbox at each bank job; robbed
ones go dark and smoke. Safehouses (gang only) are log cabins in the trees with a lantern in the window and smoke from
the chimney, tagged in green. Each escape track is a dashed red trail from its exit stop to the edge of the model,
across the walnut frame to a signpost with a cairn, labelled with the destination ("🌵 Mexico"), and highlighted with
the riders' names on the gang's screen when someone holds that ticket. On a phone at the whole-map view the job tags
shrink to round badges with a crew number.

**Balance with luck and jail** (Dec 13, `node tests/gang-luck-sim.js ../ 400 11`, 1 gang bot v 1 posse bot, full
chase): gang wins 49% (47% with the luck off on the same seeds), 0 rule errors, 0 failed seals; short chase 19% (20%).
The posse's reckoning held every free rider in 54,145 checks (`tests/gang-reckon-check.js`).

**Dec 18 (night) recheck** (`node tests/gang-sim.js 300`, after the reckoning fix below): 0 rule errors, 0 peeks in 30,789
checks, the reckoning held every rider in 100,764 checks and Jesse in 15,132; the law wins 58%, the gang 42% (1x1 43%,
2x1 43%, 1x2 42%, 2x2 39%). With the job luck on (`gang-luck-sim.js`, 400 games, seed 11): gang 43%. Rival gangs:
`gang-rivals.js 120` law 34%, `rival-split-sim.js 200` law 39%. The fix: when the die jailed a whole crew, the rest of
the band at the job (seen, so recognized) fell out of the posse's reckoning; it now keeps that stop as a possibility
(2 of 1,200 games had failed the check, on main too).

**Balance** (`node tests/gang-sim.js 300`: 1,200 all-bot games, 300 in each seat setup, a fifth of them short, a third
split online; 0 rule errors, 0 peeks in 30,603 checks, the posse's reckoning held every rider in 108,441 checks and
Jesse in 16,440):

| Setup (gang players x posse players) | Law: clean sweep | Law: got Jesse | Law: broke the gang | Gang wins | Riders out | Jesse out |
|---|---|---|---|---|---|---|
| 1 x 1 | 35% | 24% | 4% | 38% | 1.7 | 41% |
| 2 x 1 | 33% | 24% | 2% | 40% | 1.8 | 42% |
| 1 x 2 | 28% | 26% | 1% | 45% | 2.1 | 46% |
| 2 x 2 | 32% | 24% | 2% | 42% | 1.9 | 44% |
| all | 32% | 25% | 2% | 41% | 1.9 | 44% |

The law wins 59%, the gang 41% (a second sample of 800 games at other seeds: 52% / 48%; noise is about ±4 points on
300 games). Gang wins rank Legends 10%, Famous 25%, Clean 39%, Whisker 28%. A game averages 3.4 jobs robbed, 10.6 bags
stashed, 2.4 riders caught in play and 1.7 more caught at the end. "Broke the gang" is rare (2%): the bot Jesse heads
for the border as soon as the stash has 4 bags, so he is either out early or caught with the rest. Tuning: the robbery
reward went from three tickets a lawman to one horse ticket, the hot trail from 2 rides to 1, and the riders got 2 back
trails and 2 fresh horses each; before that the law won 80% or more.

## Hidden information

- The state has a public part and `st.secret` (`pos`, the sealed path, `needClothes`, `needHorse`, his own animation
  details). `JJ.strip`/`JJ.fog` remove it. Lawman bots only ever get `fog(state)` (`botAction` does it for them) and
  reason from the public travel log: `JJ.possibleStates` folds the start stops, every lawman move and every log entry
  (kind of travel, compass direction, robbery, sighting) into the set of (stop, needs clothes, needs horse) he could be
  in; the faint red cloud on the posse's map is that set.
- **Online, the secret never enters the room.** The host creates the game without it (`secretless`); Jesse's device
  hides him (`JJ.hide`) and keeps the secret in `localStorage['jj:sec:<code>']` (for a bot Jesse, the host's device does,
  and never draws it unless the host is Jesse). Jesse's device is the referee for everything that needs his stop: a
  capture, being boxed in, the end of the last round (`JJ.referee`). Every leg is sealed in the room as
  `sha256(stop:salt)`; at the end the path and salts are opened and every screen checks them against the seals and the
  rules (`JJ.verify`, shown on the end sheet). The renderer also drops `secret` from anything handed to a posse view.
  Trade-off: the game waits for Jesse's device when it has to referee, and Jesse's trail lives on that one device.
- One device with people on both sides: a curtain between Jesse's turn and the posse's; nothing of Jesse is drawn
  behind it, and whoever comes next replays what they missed.

## Bots

Jesse's bot (Bold Bandit, Ghost Rider, Sly Fox) looks at every ride, robbery and fresh-horses pair: never into a
lawman's reach, as far from the posse as it can, keeping the posse's reckoning wide (the log entry each choice would
write), planning errands, robbing when it's safe and heading for a hideout once it has the loot. Lawman bots (Tracker,
Cutter, Steady Hand) cover the stops he could be on, squeeze his getaways (how many of his rides from each possible
stop land out of the posse's reach), hold hubs before a sighting, guard the hideouts when he's near the loot, and
spend tickets carefully. Personalities are random and secret, revealed at the end ("Who you rode with and against").

## The game explains itself (Dec 2, 2026, pipeline brief 06)

Both sides, Jesse and the posse. `help.js` holds pure functions over one side's view (`JJHelp.view(st, side)`: the
posse's view is `JJ.strip`, so it never holds his stop; neither side sees the bots' personalities until the end). The
UI and `tests/explain.js` share them; nothing in it changes the state.
- **Guided first-game tour**: coach cards on the real board, one set per side (`TOUR`, `tourFor(side)`), starting by
  itself on that side's first move (`jj:tour` remembers each side). Jesse (9 steps): the goal, his secret stop (a ring
  on the board), the travel log, five ways to ride, banks, recognized, back trails and double rides, "Try it now" (waits
  for a real ride), the 💡 line. The posse (7 steps): the goal, his travel log, where he could be (a ring on the red
  stops), your lawmen and tickets, "Try it now", banks and sightings, the 💡 line. Back, Next, Skip tour (ends it for
  both sides) and Done; replay from ☰ and How to play. On a phone the card drops to the bottom when it would cover its
  target or the ring.
- **The 💡 line** under the board: the most useful next move and why, with numbers. Jesse: escape with the loot, a
  lawman can reach your stop, every ride in reach (use fresh horses), a show-yourself round, a safe bank, new clothes and
  a stolen horse, the safest ride. The posse: "He took a train last: 9 stops are possible. Ride by horse to 45 Sedalia:
  4 of them are within one ride", a catch ("he could be there (1 in 2)"), a show-yourself round next (get to a station),
  guard the hideout when he's near the loot, out of tickets. Tap it to fly there and open that ride; ✕ or ☰ turns it off
  (`jj:coach`). The posse's line comes only from the public log and the lawmen's moves (the same reckoning the bots use).
- **Cards and intents**: hover (mouse) or tap (when it isn't your move) a stop or a rider. A stop's card: what is
  there, what leaves from it, the bank, store, stables or hideout, and for the posse whether he could be there (for
  Jesse, which lawmen can reach it). A bot lawman's card has his status line and his **intent**, "Next move (likely):
  rides by train to 25 Chillicothe", from the engine's own lawman bot on the public view, with a dashed arrow on the map.
  A long press looks without riding (it reads what was under the finger when the press began); empty ground closes it.
- **Best rides for X (top 4 of 11)** (renamed from "Rides side by side", Andy, Dec 14): on your move the strongest few
  rides are listed under the hint with their trade-offs (Jesse: safe or which lawman can reach it, a bank, new clothes, a
  stolen horse, the hideout; a lawman: how many of the stops he could be on are within one ride, and the ticket), with a
  note that every lit stop is also a legal ride; **Show all ▾** lists every legal ride (one per lit stop). Tested: the
  full list is exactly the lit stops (`tests/loot-bribes.js`).
- **Ring colours**: lit stops are in the colour of the way there (pale on foot, tan horse, green stagecoach, red train,
  blue riverboat); a stop reachable more than one way gets a split badge and an inner ring, and its card lists each way
  with its ticket. A key above the hint names the colours lit now (✕ folds it).
- **📜 Reports** (Andy, Dec 14): every robbery, sighting, rumour, witness report, catch, jail and tracking note, full text,
  newest first, with filters and a new-entry badge, and a **Game log** tab of every ride. Places and lawmen are links: a
  tap centres the map there with a pulse ring. Desktop: the bottom of the right column (the riders strip stays at the
  top, only the dock scrolls). A phone held sideways: the 📜 button turns the side column into the reports (◂ Back to
  the riders). Portrait: a sheet. Only public things are linked (`tests/loot-bribes.js` changes the secret and checks the
  posse's lines don't move). The witness line in the riders strip now wraps, with "More in 📜 Reports".
- **The travel log** (Andy, Dec 14: "bigger ... last round biggest ... a better key"): bigger squares on their own row on
  a portrait phone, future rounds dimmed, a pointer under the round being played, 👁 on show-yourself rounds, $ on
  robberies, 💵 on bribes, and the last round wide and red with 🏁. **Log key** opens what every mark means and "the story
  so far" in words (at the end, with where he was each round).
- **Recognized, tracked, hot trail** (Andy's suggestion #20: "too many hidden layers"): on your move a red card in the
  dock says what you still need (new clothes, a stolen horse; the nearest store or stables and how far), what happens
  until you do (no train or stagecoach; horse rides show your direction), a hot trail or tracking, and exactly what the
  posse sees. The first time in any chase it also opens as a card. The posse's hint says what the other side sees of
  them (every lawman, his stop and tickets) and what "Recognized in round N" means.
- **The end map** (Andy, Dec 14): every rider's whole path: Jesse's in dark red with round numbers, each lawman's in his
  colour from a small square where he started, and in Gang v Gang each rider's dashed in their colour, named where they
  ended (caught or away).
- **Checklists**: tapping an unlit stop, a greyed Back trail or Fresh horses, or a robbed bank lists why, with ✓/✗ and
  the numbers ("✗ recognized: no train or stagecoach until new clothes at a general store", "✗ not one ride from 34:
  3 moves away"). They agree with `JJ.check` (tested over 54 bot games, 360,000 checks).
- **Resource flows**: every ticket and bag is a beat when its ride plays (the renderer's `seq` hook): a toast with the
  numbers ("Cole rode by train: train tickets 5 → 4. Spent tickets go to Jesse (train 3 → 4)", "+2 bags of loot from St.
  Joseph (loot 0 → 2 of 3)…", the reward), and the counters in the riders strip hold their old value until that beat,
  then tick. On his own screen Jesse also hears about his errands ("🧥 New clothes at Linneus: trains and stagecoaches
  are open again"). At the start of your move, **While you were away** sums up the others' rides (for Jesse: the
  tickets the posse spent are now his, and the nearest lawman; for the posse: how he rode and how many stops are
  possible now).

## A first-time player's findings (Dec 18, 2026)

A fresh player went through Classic (Jesse and the posse, portrait) and Gang v Gang (landscape) on main and wrote 21
findings (`/home/claude/shots/jesse-fresh/FINDINGS.md`). Fixed the same day:
- **Double ride, second step** (the blocker): Best rides used the first ride's kind (`rideOptions(v, 0, { first })`);
  `tests/loot-bribes.js` checks at every step, both games, that every listed ride is legal and every legal one listed.
- **Phones**: tour cards are a fixed card over the dock whose text scrolls and whose buttons always show (on "Try it now"
  it sits at the top); a portrait phone puts the camera rail beside the map (about 40% more map); on a touch screen a ride
  takes two taps (the stop or a Best ride draws the route and opens "Ride to X?" at the top of the dock, with ✕ Not this
  one; `jj:confirm`, a mouse still rides on one click); tall cards keep their buttons in view.
- **One message at a time**: toasts queue (a reply to your own tap goes first); Jesse's own robbery opens one card with
  the die, the loot, the rank and what the posse learns.
- **Words**: How to play in folded sections (five ways to travel, current terms, no dates); the Recognized card counts
  only the errands you need, with Hot trail apart; stolen horses are reported by witnesses everywhere (bought ones aren't);
  the bank reward is +1 horse, stagecoach and train ticket everywhere; the posse tour's red-marks step follows Map marks
  and its officer step matches the button (any open bank, a stagecoach ticket, doesn't use the ride); "Round 1" on the
  posse's first turn; labelled ticket and officer chips; "you" instead of "Stranger"; no partner in a one-gang game.
- **Horses**: on foot, the chip names the nearest stables (or "tap Steal a horse at the start of your turn"); a stolen or
  bought horse shows at once; robbing by train or coach says it leaves the horse; Gang v Gang's ride buttons say horses
  are free and when they're left behind.
- **The 💡 line**: follows Back trail and Double ride; in Gang v Gang it names a ride toward the safehouse and suggests a
  double ride only when one ends out of reach. The Caught screen says why, with one tip, to you as "you".
- **Guided first game**: the dock's first line is always "👉 Now:" and the next thing to tap (pick a ride, confirm it,
  steal a horse first, the second ride of a double ride, hide an officer before riding).

## What every button does (Dec 12, 2026)

Andy: "The Chase for Jesse James needs to explain what all the tabs do (on hover is fine). I couldn't tell what the fresh
horses or back trails do." Every button, tab, log square and counter chip carries its name, what it does, what it costs
and what the posse sees (`data-tip-t`, `data-tip`), and a greyed one says why (`data-why`).
- **On a computer** a styled tip shows on hover (no bare `title`). **On a phone** press and hold any button (the tap that
  ends a hold is eaten; a short tap still works), or tap **?** in the top bar for a sheet listing every button on the
  screen, Jesse's tricks first. It's also in ☰ ("What each button does").
- **Back trail and Fresh horses say it on the button**: "Hide how you ride" and "Ride twice this turn"; greyed, the line
  becomes the reason ("None left", "Not on your last round", "Only before your first ride"). Their tips:
  `Help.trickTip`. Each way to travel to a stop says its cost and what the posse sees (`Help.modeTip`); a robbed bank's
  greyed button says when it was robbed.
- **New trick notes**: the first time each of Jesse's tricks is in reach in a chase (back trail, fresh horses, the
  riverboat, a bank, a hideout with the loot), a one-time note points at it (`Help.trickNotes`, `jj:tricks`). One at a
  time, taps go through it, a tap or 9 s closes it; the tour's tricks step counts for back trail and fresh horses.
- **A phone held sideways** (up to 900 x 520) gets the side-column layout, so the board keeps the screen.
- **Toolbars always stay in view** (Andy, Dec 14): the riders strip is pinned at the top of the side panel and only the
  dock scrolls under it; on a phone held sideways the camera rail runs the full height (all six buttons fit) and the
  riders are one scrolling row; on a portrait phone the caption bar steps aside while it's your move (the dock's hint
  says it) and the travel log has its own row.
- Tests: `tests/tips.js` (desktop, 390x664, 844x390, both sides: every control explained, every greyed one gives a
  reason, hover, hold, the ? sheet, the notes) and the trick-tip checks in `tests/explain.js`.

## Files

- `map.js` (generated) and `tools/genmap.js`; `tools/mapsvg.js out.png` draws a flat check picture.
- `engine.js`: rules, secret and seals, the posse's reckoning, bots. Pure JS, runs in node.
- `help.js`: the game explains itself (advice, checklists, intents, cards, flows, the tour). Pure JS, runs in node.
- `gang.js` and `gang-help.js`: Gang v Gang's rules, secret and seals, the posse's reckoning, bots, and its help.
- `tell.js`: Gang v Gang explains itself: how you stand, what each choice does to you, the round's recap, and every Why?.
  Pure words from one seat's view. `node tests/regress-tell-me.js` checks them against the engine and for leaks;
  `tests/tell-phone.js` checks them on a phone.
- `render3d.js`: the board in real 3D (WebGL 1, no libraries) and a flat fallback (no WebGL, or `?flat=1`). Relief from
  the real geography, moving water, trains running their lines, a riverboat, towns with bank, station, store and
  stables models, miniatures (lawmen on pedestals in their colours; Jesse as a dark rider, on his own screen only),
  rides animated along the real trail/road/track/river (gallop, stagecoach, train with smoke, riverboat), robbery smoke
  and a rising loot bag, wanted posters. Drag to orbit, pinch/wheel to zoom, two fingers or right-drag to pan; 🎯 ⟲ ⟳
  ◢ + − in the rail. Taps are matched against the projected stops and riders, with a ray onto the relief as fallback.
- **Watching the others** (Andy's rule, Nov 29): every other rider's move plays as pick (the rider rises, caption),
  route (dashed path in the travel colour, target ring), then the ride, about 0.95 s a beat, the camera bringing it
  into view; Jesse's ride shows on the posse's screens as a travel-log beat (the cell flashes, plus robbery and poster
  scenes). Your own moves skip the beats. A tap skips a step, **Skip ▸▸** the rest, **Fast bots** (menu, `jj:fast`)
  shortens the beats, ⏸ freezes everything. Online every screen sees the same sequence.
- `ui.js`, `index.html`: title and setup, turns and taps, curtain, online rooms, pause/save/continue (save.js), "your
  turn" alerts (`GameSave.whoMoves`), results (`arcade:result`), How to play. `sound.js`: synthesized sounds.
- `net.js`, `lobby.js`, `save.js`: the shared Game Shelf kit. `config.js`: prefix `jj`.
- For browser tests: `window.JJ_TEST_SPEED` scales every beat; `window.__jj` exposes the UI state.

## Waiting

How much of a chase is spent watching others (Dec 25, 2026; the short chase, 16 rounds, at the game's own pace,
measured in the browser on the flat map; my own moves made at once, so thinking time is not in these numbers).

| Seat | Decisions on my turn, a round | Watching others, a round: average | longest | With Fast bots | With Skip |
|---|---|---|---|---|---|
| Both gangs against the bot posse | 2 to 5 (one for each band; 6 riders) | 26 s (five lawmen, about 5 s each) | 29 s | 12 s | under 1 s |
| The posse against two bot gangs | 5 (one a lawman), plus hiding officers | 5 s (the gangs' travel-log beat, robberies) | 8 s | not measured | under 1 s |

- Against bots a gang player watches about 26 s for every 2 to 5 choices: about 7 minutes of a 16-round chase. It is
  nearly all the three beats a lawman (pick, route, ride: about a second each, Andy's rule of Nov 29), which are as
  they were. What changed on Dec 25 is that Skip is there from the first moment of the bots' turn. A shorter pause
  before each bot's move (450 ms to 150 ms) was tried and taken back: about a second in 27, inside the noise.
- `tests/pacing-test.js` now closes my own robbery card before it presses Skip or taps the board, as a player
  does: the card lies over both, and the test failed about one run in three on that (before these changes too).
- Two people online (one the gangs, one the posse): not measured, no second person. The gang player waits for the
  other's five lawman moves (their thinking, and at least the same beats, about 20 s); the posse player waits for
  two to five band orders and sees one travel-log beat (about 5 s).
- Not built, for Andy to decide: (1) the five lawmen could ride together when one player or the bot holds them all
  (one pick, route, ride for the posse: about 6 s a round in place of 26). It changes what a gang player can read:
  today each lawman's ride is seen before the next one starts. (2) The two gangs could give their orders at the same
  time when two people ride them: they already cannot see each other. It changes nothing a player knows, but the
  second gang no longer sees whether the first one's robbery tripped a trap before it rides. (3) The posse could
  plan while the gangs ride; it would then choose without this round's travel log, which is a rule change.

## Tests

- `NODE_PATH=$(npm root -g) node tests/fresh-test.js`: the first-time player's and the picture judge's findings of
  Dec 25 on a phone held upright (390x844): the board's height, the Now line and the first ride in view, the dock's
  order and folds, rider cards that fit; the way out named ride by ride and counted with what the band rides; the
  catch card and the round it names; one count of rounds left; no line naming a lawman the caption is not on; the
  one-line reports banner. Its second part: "Ride out" in view on the start screen; a caught rider not named or lit
  as a choice; the job a ride brings nearer; horse first; the paid-bribe line; the Double ride hint and its two rides;
  one stash figure in the list and on the card; the way-out toast; the folded button help; a note that keeps off the
  side panel; Skip through the whole of the posse's turn; the end sheet's words for a gang that lost.

- `node tests/sim.js 1200` all-bot games: rules checked on every action, the posse's reckoning always contains the
  truth, peek check (move his secret elsewhere; a lawman bot's move must not change), the online split (public state
  plus a separate secret, referee on his side) in a third of the games, Andy's rules (recognized limits, directions,
  errands, walking), the sealed log verified at the end; prints the balance.
- `node tests/loot-bribes.js`: the loot rank, every bribe (where, cost, what it buys, the rumour, secrecy, the reckoning,
  the sealed log), the reports and game log link only public places, and the full ride list equals the lit stops.
- `node tests/gang-rivals.js 120`: rival gangs (see above). `NODE_PATH=/opt/npm-tools/node_modules node tests/rival-noleak.js`:
  rule F in the browser, vs bots and on one device (no rival rider drawn, tappable, held in the shown state or named on
  screen; no hidden officer on an outlaw screen). `node tests/gang-reckon-check.js`: the posse's reckoning.
- `node tests/regress-gang-balance.js` (Dec 21, written before the fix): 240 seeded one-gang Gang v Gang games must give
  the gang 35-60% (it was 14.6% on Dec 20's code, 42.1% after the fix), and `orderFlow` must not crash on a bribe, a
  hand-over or a horse record.
- `node tests/traps.js`: Andy's Dec 19 rules: a trap springs once (its officers are used up and it is on the public
  record once), a sprung trap is in the paper (classic reports on both sides; Gang v Gang's Border Gazette and reports),
  a trap catches only part of a crew (one robber an officer, never both of a crew of two; a lone robber is caught), no
  officers means nobody is caught (a plain 6 drives them off with nothing), and every job needs its kind's crew (Andy's
  Dec 20 jobs: bank and train 3, stagecoach 2, store till, saloon and ranch payroll 1; most jobs are one-rider jobs).
  `gang-sim.js` also checks every trap in its games. `NODE_PATH=/opt/npm-tools/node_modules node tests/d19-shots.js
  [dir] [portrait|landscape]`: the Dec 19 phone screenshots.
- Dec 19 finish (polish): the robber's own trap card names who was caught and who got away (the paper and the reports
  still name nobody); rider tags, escape signposts, job tags and safehouse labels slide inside the map instead of hanging
  half off its edge, and a rider's tag steps around a signpost; the Gazette's jail line says Jesse once and ends with a
  stop. `traps.js` checks the card's words and that the paper's trap line names nobody. Second pass: a job card's footer covers its own bottom edge on a portrait phone (no text peeking under Ride on); Gang v Gang's signposts, job tags and safehouse labels are drawn over the stop pins and hold their room where they are drawn; two rider tags at the map's edge never land on each other (up, then under his feet, then beside him); job tags stay inside the map top and bottom; on a phone held sideways the end card shows the rank ladder in two columns with its buttons on one row. `rival-noleak.js` counts the wanted card's nearest store and stables as our own place (they can be 3 trails off), which a rival could stand on by chance. Third pass: after Look at the map, the caption keeps how the chase ended and the dock no longer repeats it: it says every path is drawn and offers 📜 See the result again (both games; the result is still reported once); `d19-shots.js` checks the two lines differ (`end-map-said-once`) and that the button reopens the card, and shoots Jesse's status (1 used up) right after the trap card. Lead pass (Dec 19, before deploy): the tour card no longer jumps back over its target while the board flies to a step's stop; a robber who gets away from a trap with no bags (the safe was empty) "got away empty-handed" (`traps.js`); every place and lawman link in the reports has its own tip (`tips.js` leaves inline links out of the 40 px check: they are as tall as their line); the seat buttons on the title screen are 44 px wide; and, on one device with rival gangs (rule F, live before this pass), the gang that just rode no longer shows through the hand-over: "show me" finishes its last ride behind the curtain and clears its messages first, and a hidden rider loses his tap target at once (`rival-noleak.js` device mode had failed about 1 check in 300). Browser tests brought up to date with robberies being common (none of these were game bugs): `play-test.js` reads the end sheet itself (a robbery card can still be open for the 0.7 s before it), `pacing-test.js` closes a robbery card before tapping and lets my own ride that robs show its rob beat, `ux.js` checks Jesse's ticket counters only (his loot rightly goes up) and gives a far-off 💡 stop (guard the hideout) the 0.8 s its card takes, and `rival-online.js` and `rival-noleak.js` count a caught rider's "Jesse was at …" as public (it is in the paper). `pacing-test.js` can still miss its one-step tap now and then on a slow machine (it did before this pass too). Checked: every node test and sim (numbers above unchanged; `rival-split-sim.js 400` law 37%), every browser test, `d19-shots.js` at 390x664 and 844x390. ?v=20261219g.
- `node tests/no-numbers.js`: rule E: every text the help writes, both games and both sides, over bot games (28,000
  texts), never uses a stop number as a place.
- `NODE_PATH=/opt/npm-tools/node_modules node tests/d18-shots.js [dir] [portrait|landscape]`: the Dec 18 phone
  screenshots (390x664 and 844x390, touch).
- `NODE_PATH=/opt/npm-tools/node_modules node tests/stranger.js [jesse|posse|gang] [dir] [turns]`: a first game as a
  stranger with real touch taps only (the tour, then the top Best ride and the first way to go each turn, every card
  closed with its own button), portrait for Jesse and the posse, landscape for Gang v Gang; screenshots every few turns.
- `NODE_PATH=/opt/npm-tools/node_modules node tests/learn-shots.js [dir]`: one phone screenshot per first-player finding
  (Dec 18), named by finding number. `node tests/rival-split-sim.js 200` and `NODE_PATH=/opt/npm-tools/node_modules node
  tests/rival-online.js [three|bot|reload|all]` (or `MODE=online node tests/rival-noleak.js`): rival gangs online, each
  gang with its own secret (see Gang v Gang). `SHOTS=<dir>` saves the three screens at the same moment; `VIEW=390x664`
  plays all three devices as phones with touch. `NODE_PATH=/opt/npm-tools/node_modules node tests/learn-shots2.js [dir]`:
  the rest of the finding screenshots (F13, F16/F17 when a job is in reach at the start, F20).
- `node tests/gang-sim.js 300`: Gang v Gang (the luck is off here, so the crew and loot checks are exact; the luck is
  checked by `gang-luck-sim.js`; also: safehouses close and nothing is stashed at a closed one), 300 all-bot games in each of the four seat setups (1 or 2 gang players x 1
  or 2 posse players): every action checked, the posse's reckoning always holds every rider on the map and Jesse, posse
  bots never peek, crews and loot splits, stashes and tickets, exits, nobody left free at the end, the seals verified,
  a third of the games split online; prints the outcome mix. `node tests/gang-explain.js`: its help without a browser
  (the posse's advice and cards never change with the secret; checklists against `JJG.check`).
- Gang v Gang in the browser: `gang-play.js` (a first-time player on a computer, a phone and a phone held sideways, on
  each side: setup, the tour, a real first ride, bands, safehouses, a job's card, an escape ticket, an unnamed
  sighting, the result; 44 px buttons; no errors) and `gang-online.js` (two tabs, gang and posse; three tabs, two gang
  players on two devices with the secret passed end to end encrypted; play to the end, seals checked everywhere).
- The browser tests serve the folder themselves (`tests/serve.js`, or set `JJ_URL`).
- Since the player rides the whole posse (Dec 12), `ux.js` seats its posse side (one lawman of ours with bot partners,
  so a bot's intent can be shown) through the test hook `__jj.startLocal`; `pacing-test.js` and `review-shots.js` no
  longer pick "the whole posse" (it is the only choice).
- Browser (`NODE_PATH=$(npm root -g) node tests/<name>.js`): `play-test.js` (full games as Jesse and as a lawman; the
  posse's screen never holds his stop), `save-test.js` (pause holds bots, save and quit, Continue, `?resume=1`, finish;
  one-device curtain and resume), `online-test.js` (two tabs: the room never holds the secret, pause, refused move,
  leave for now, rejoin from Continue, resume, play to the end, both screens verify the seals), `pick-test.js` (real
  taps from five camera angles on desktop and phone), `pacing-test.js` (beats, own moves, Skip, tap, pause, Fast
  bots, the posse's log beat), `smoke.js` and `shots.js` (screenshots), `ux.js` (the explain-itself pass on desktop and phone, as the outlaws and as the posse: the tour from ☰, the 💡 line, a ticket's beat and counter, the round's recap, checklists, intents and cards, long press, replaying and skipping the tour; `GL=1` runs it on the 3D board). `save-test.js`, `online-test.js`, `gang-online.js`, `rival-online.js` and `ux.js` save pictures only with `SHOTS=<dir>`, in that folder. `save-test.js`, `online-test.js` and `ux.js` play rival gangs, `gang-online.js` the hidden one-gang game. In the online tests each tab plays its own seat (`tests/online-kit.js`); keep `JJ_TEST_SPEED` at 0.04 or more, or a beat never ends and the game waits for ever. `node tests/explain.js`: the same help without a browser (staged advice for both sides, no peeking, checklists against `JJ.check` over 54 bot games, flows replayed against the state). `tests/cover.js` makes `cover.jpg`. Pictures in `tests/shots/`.

**Watching.** Anyone with a room's code can watch, before or after it starts: Watch, beside Join on the online setup, or
`?room=CODE&watch=1`. They see a lawman's screen: never the gang's hidden rides or the hidden officers until the game is over. The watcher's screen can change nothing in the room (only their name is added to it, so the
players are told), saves nothing and reports no result. `watch.js` is the same file in every game that has it;
`ui.js` calls `Watch.mount` and starts `onDoc` with `Watch.look`. Test: `../watch-tests/regress-watch-locked.js jesse-james`.
