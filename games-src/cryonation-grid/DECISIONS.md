# CryoNation (grid): calls made where the proposal and charts left a gap

The proposal (`PROPOSAL.md`) and the building charts (`CHARTS.md`) are the rules. Where they were silent, or where
play showed a number needed to move, the call is written here with the reason. Numbers live in `data.js`.

## The grid and buildings

- **Zones are the four 3×3 quarters** of the 6×6 grid (north-west, north-east, south-west, south-east). A building
  that straddles a line belongs to the zone holding most of its cells (ties: its top-left cell). Simple to see and
  every building has exactly one corner for Aether.
- **Starting land is the middle 4×4.** The outer ring opens through missions ("Prospect new ground"), the President's
  land grant, the Surveyors blueprint and the landing site after the Reckoning. New land must touch land you have.
  This is what makes the grid pinch: the big Tier 3 buildings (3×3, 3×2, 2×3) only fit once you have opened land.
- **Rotation:** non-square buildings can be turned 90°.
- **Copies:** two of each Tier 1 building, one of each Tier 2 and 3. Stops a grid of nothing but Solar Arrays.
- **Prerequisites stand on your grid:** a building's chart prerequisites must be standing (built, any state) on your own
  grid. A blueprint (from finds, the free Devoted blueprint, the Shortcut perk) skips one missing prerequisite.
- **Tier 3 needs a rare metal or an artifact** on top of its metal cost, as the proposal says; rare metal comes from
  the Hole, the wreck and finds.
- **Staffing:** a building runs only if at least one worker is in it. Each empty place makes it produce 1 less. A full
  crew of the right specialists makes 1 more. An unstaffed building is idle: it makes nothing and costs its owner Forge
  (at most 2 a round).
- **Waste Storage Vault** "stores" Aether: it takes 2 Aether a round out of its zone. It also shields the buildings
  beside it from quakes (the proposal's "adjacent Waste Vault" threat counter).
- **Power Relay Node:** buildings beside it pay 1 less energy upkeep (its Zenith line takes off another 1).
- **Command Hub** (the chart gives no ability): +1 on every one of your crew's mission dice. Chosen because the Hub is
  where missions are run from, and the colony had no other late-game mission booster.
- **Scrapping** a building returns half its metal cost. Lets a pinched grid be rebuilt.
- **Choked corners (added in play):** a zone holding 12 or more Aether is choked: its buildings make nothing (they
  still clean). Poison at 6 alone (−1) did not stop grids reaching 30–50 Aether in one corner; a choked corner is a
  pinch you can see on the tile.

## Chart lines

Each chart line is kept word for word as the text the player sees, and given one small effect:

- "+1 oxygen-based missions offered" → +1 on your crew's dice on oxygen missions (the job board is fixed at six, so
  "more missions" became "better at them").
- "Turns 1 food into a tradeable resource" → trade goods, a token you can swap for 1 oxygen, food, energy or metal
  (2 under the Black-market amnesty law). Trading gives +1 Dusk.
- "+1 settler action every N rounds" / "+1 mission action" → one extra die added to that player's first mission roll
  in that round.
- "Crew mood −1" → the building makes 1 less on even rounds.
- "Settler Aether impact +1" → +1 Aether a round from your settlers.
- "Cannot do waste missions" / "Cannot lower Aether on missions" → enforced when you send people.

## Production, the pot and upkeep

- Staffed buildings pay oxygen, food and energy into the **shared pot**; metal goes to the builder's own stash
  (metal is what you build with, so it is the private resource). The pot starts at 16 oxygen, 16 food, 14 energy,
  8 metal.
- **Consumption:** 1 oxygen and 1 food for every 4 awake (started at 1 per 3; play showed the pot empty from round 4
  every game), energy upkeep for each staffed building, and 1 energy per 10 colonists still in the pods. Waking a
  colonist costs 1 food.
- **Settlers make Aether:** 1 a round for every 6 awake (started at 1 per 4), into the zone where most of your people
  work.
- **The AI drinks Aether:** every zone holding 1 or more loses 1 a round (started at 2 or more), and the AI keeps a tally (the Aether
  ledger truth card shows it).
- **Missions cost each joining player** their cost from the pot (oxygen, food, energy) and metal from the pot, then
  from the joiner's stash. Mission rewards fill the joiners' stashes first, one of each to each, then the pot.
- **Mission targets** were raised by 3 after the sims showed 27 of 30 missions a game succeeding; now about one in
  three fails. The AI's recommended mission is 3 harder still (started at 2): its missions are where it spends people.
- **Shortages:** the Czar for that resource blames the lowest producer or the highest consumer (bots pick the leader).
  The blamed player pays from their stash; what is left hurts their people (oxygen, food) or shuts their pods and
  darkens buildings (energy). A Devoted player is always covered; a Favoured one once a game.
- **A round with no shortage moves the colony 1 toward Trust only in even rounds** ("the AI takes the credit").
  Every round made the colony end in the Next Ruin in a quarter of games, and the Zenith-leaning leader won 42%; every
  other round gives Next Ruin about 12%, every ending reachable, and each leader 19–34% of wins.
- **A round with a shortage moves the colony 1 toward Doubt** (added: the approved list has "a round with no shortage"
  toward Trust, and without the mirror the colony drifted to full Trust every game).

- **Strikes cost the AI trust:** a threat that lands for real (quake, geyser, storm, cold snap, surge) moves the
  colony 1 toward Doubt: "the planet struck, and the AI did nothing".
- **Building upkeep:** the proposal gives no energy upkeep per building, so: Tier 1 free (mines and vaults too),
  most Tier 2 cost 1 and Tier 3 cost 2 energy a round when staffed; Fusion, the Fusion Core, the Relay and the
  Incinerator cost none. Solar makes 4
  and a Relay 2 (Solar at 3 left energy short in 8 of 12 rounds).
- **Track points for workers:** each building pays +1 on a faction's track once per faction it is staffed by, not once
  per worker (per worker let one full building pay 3 points a round and swamped every other way to score).

## Wake-ups and the AI meter

- **Wake-ups by AI zone** (changed in play): Rebel none; Doubted one every third round; Neutral one every other round;
  Favoured one a round; Devoted one a round and a second every third round (two a round emptied the pods and made
  Devoted the best seat). A Rebel player's buildings are switched off by the AI only every other round. The first numbers (0/½/1/2/3) emptied the 26 pods by round 5 in every game, after
  which the AI had nothing left to give its favourites. Now the pods last to about round 9, so the AI's favour matters
  all game.
- **Pods: 26** (started at 30, then 22). With 20 colonists at the start this gives a colony of about 45.
- **Devoted cost:** the AI takes your two best workers for its mission each round, each with their own hazard roll.
  Play showed Devoted was the best place to be with only one; two makes it a real trade.
- **Collaborator at the Reckoning:** Devoted players lose their Zenith and 10 more (in the Uprising, where Zenith
  already counts for nothing, just the 10).

## The Trust–Doubt seesaw (approved numbers)

- Stored internally as Doubt 0..16 and shown as Trust +8 .. Doubt −8, starting at 0. Bands and fear cards are as
  approved; extra cards added so no band repeats every round: The Aether rises (deep trust), The AI's gift (trust),
  A thaw (uneasy), Walkout (doubt), The Admin refuses (deep doubt).
- **A Czar refuses** picks one of the Food, Energy, Resource, Pit Boss or Planet Rep seats at random.
- **Sabotage** darkens each player's biggest building (ties: the higher producer).
- **Full Trust (the harvest):** each player with 3 or more awake loses their healthiest, most skilled colonist: the
  player lowest on the AI meter loses theirs for good, the others have theirs frozen back into the pods. The marker
  returns to Trust +5.
- **The Reckoning** at full Doubt: the AI's systems go to the three players who pushed the colony furthest toward
  Doubt (AI core: +3 energy a round to the pot and +1 on every die; cryo pods: +1 wake-up a round; landing site:
  2 plots now and 1 metal a round). Play continues to round 12 so the ending's scoring has something to count.
  After the Reckoning: no orders, no AI recommendation, every loyalty and trait shown, wake-ups every other round.
- **Endings** as approved. Peace (Reckoning by round 4): +2 per clean building, −1 per 2 Aether you made, and the
  planet stops striking. Uprising (5–8): +2 per step you moved toward Doubt, Zenith counts nothing. Too Late (9+):
  +3 per living colonist, +1 per Tier 2/3 building. Next Ruin (never): only the player highest on Zenith scores.

## Laws and elections (approved)

- Elections in rounds 1, 5 and 9. Each faction's standing is summed over all players; the highest rules (a tie goes
  to a runoff on how many leaders lean each way, then the AI's vote for Zenith, then lots: see "A varied start"
  below). Its strongest player is President (ties: the seat order drawn at the start) and picks 1 of 3 of that
  faction's 4 laws.
- Laws added beside the approved examples, one more per faction so the 1-of-3 pick varies: Zenith "Automation
  mandate", "The AI's quota"; Dusk "Salvage rights", "Free trade"; Verdant "Rationing", "The planet's due"; Forge
  "Open land", "Double shifts".
- **Obedience act** moves everyone 1 toward the AI when passed, and defying costs 2 Zenith.
- **Clean quota:** heavy buildings cost +1 metal, clean ones 1 less.

## Czars

- The President fills empty seats at the start of each round, giving each to the eligible player with the fewest seats
  (then the lowest score), so seats spread out. A Czar who causes a crisis (a death on the Pit Boss's watch, a shortage
  on the food, energy or resource Czar's) is unseated for a round.
- A Czar who gets through a round without a crisis is paid 1 metal (the colony's thanks): gives the seats a reason to
  be wanted.

## The planet's threats (approved table)

- New threats come each time the colony's standing Aether (all grids, a Favoured player's counted twice) passes 16,
  then every 14 more. A cold snap comes every 4 rounds as the planet's mood (rounds 2, 6, 10).
- Aimed at the dirtiest grid's dirtiest corner; Devoted players first; the Planet Rep picks between the top two.
- **Added:** a dust storm or a quake passes over a corner holding under 3 Aether. So cleaning a corner protects it,
  which makes the threats board something you can act on.
- **Quake damage:** the biggest unshielded building in the corner goes dark a round; if the corner holds 6+ Aether it
  is wrecked.
- A Doubted player's threats board does not show threats aimed at them (the AI stops warning them); "Fudge" orders
  make the board show a threat further off than it is.

## The AI and its secret

- The AI is HALCYON, the ship's mind. Its secret is one of four, chosen by seed, so each colony's truth cards and the
  Reckoning's reveal differ: it is drinking the planet; this is the seventh colony; you are the lure; it is growing a
  body. The secret also weights which private orders it sends.
- **Its voice grows colder:** its lines come in four registers (caring, brisk, cold, bare). The register rises at
  round 4 and round 8, and with the colony's Doubt (at Doubt −3 and −6); deep Trust warms it one step.
- **Private orders** go to the AI Systems Admin only: obey (+1 Zenith, meter +1, Trust +1), change (a softer version,
  no standing change), defy (−1 Zenith, meter −1), expose (−2 Zenith, meter −2, +2 Verdant, Doubt +2 and a truth
  card). A Devout colonist reports any defiance (meter −1 more).

## Finds, survivors and truths

- Finds come from surface missions, the Hole's levels and the wreck. Keep (meter +1, Trust +1, +1 Dusk), sell (+2
  Dusk, up to 3 metal from the pot, 1 trade goods) or share (+1 Verdant, meter −1, Doubt +1, +2 for the deep finds,
  and a truth card).
- Four truth cards, each with a lasting power and a line of the AI's secret.
- Survivors: three groups; bringing them home gives known-loyalty colonists, meter −1 and Doubt +1.

## The screen

- The grid is the main screen; rivals' grids are drawn small (with their buildings, Aether and aimed threats) and open
  full size on a tap. Missions roll on the old planet map: the crews walk out, the dice land beside the site.
- **Placement preview:** pointing at a plot with a building picked shows what it will make, the Aether it adds to that
  corner and the corner's total after, its upkeep (with relay and vault effects), threats aimed at that corner, the
  track points and AI meter change for building it, and all four loyalty lines with which of your colonists would fire
  each one.
- **Payouts on the tile:** each staffed building's output floats up from its tile at the payout, and the pot's numbers
  tick up.
- **Pick 1 of 3 blueprints** at your first Tier 2, first Tier 3 and in round 7. Fifteen small permanent perks.
- **Suggested plan:** the assign step has a button that fills in a sensible plan (the same logic the bots use) and
  last round's building crews carry over, so a settled colony is not re-sent every round.
- **Guided first round:** a short note at each new kind of step, shown once.
- The proposal's menu settings, difficulty levels, controller and packaging work were dropped for this prototype.

## Bots and the checks

- Bots flip their coins from their own number (`st.botSeed`, made from the seed once at the start), never from the
  game's dice, so a bot's choice does not change when only the dice to come change.
- The rival leaders lean hard, as approved: the Baron mines and builds heavy; the Green leader builds clean, shares
  finds and defies or exposes the AI's orders (exposing less once the AI has turned on her); the Loyalist obeys,
  builds heavy, buries finds and goes on the AI's missions; the Smuggler keeps and sells finds, trades and sabotages
  the leader.
- A bot weighs staffing: a building it cannot staff counts against it (1.5 a missing worker), which stopped bot grids
  filling with idle buildings.
- **Pause:** the ⏸ button opens the shelf's standard pause sheet (the game stops while it is open). **Fast bots**
  (menu) shortens every beat to 40%. **Skip ahead** runs the rivals' moves at 4×.
- **First-game tour:** seven steps over the grid, the pot, the seesaw, your standing, the threats board, the rivals and
  the action panel; offered again from the menu. A 💡 line under the step says what to do next. Tapping a threat twice
  opens its card; a building you can't build yet shows a checklist of what is missing.

## Fix: the harvest and pot metal (2026-12-21)

Play report: full Trust (the harvest) never happened in 300 games, and pot metal sat at 0 from round 2.

**The harvest.** The seesaw only ever drifted toward Doubt: shortages, failed AI missions and doubters' questions
outweighed everything that pulls toward Trust, and the player had almost no Trust lever.
- The seesaw is shorter: Trust +6 .. Doubt −6 (stored 0..12, start 6). Bands rescaled.
- **Building heavy pleases the AI:** every heavy building (Tier 2 and 3 always; Tier 1 from round 4) moves the
  colony 1 toward Trust. Heavy industry is now the Trust lever, and clean building the counterweight.
- The AI's own mission swings 2 either way (paid off: Trust 2; failed: Doubt 2).
- A doubter showing their trait no longer moves the seesaw (they still hurt the AI's missions). Old memories still do.
- After the harvest the colony is shaken to Doubt −1 (was Trust +5), so a harvest can still lead to a Reckoning.
- Sims (300): harvest in about 15% of games; endings uprising 109, ruin 92, peace 49, too late 50 (was 162/37/47/54).
  Leans: baron 27, green 16, loyal 39, smuggler 18. Loyal is a little high: it wins most Next Ruin endings.

**Pot metal.** Every bot withdrew or traded for metal the moment it reached the pot, and nothing gave the pot a job.
- **Bracing:** when a planet strike would land and the pot holds 3 or more metal, the colony spends 3 and the strike
  comes to nothing. Shown on the threats board as a way to stop every threat, and on the pot tile.
- **Mine tithe:** a building that makes 2 or more metal puts 1 of it in the pot.
- Missions take metal from the joiner's stash first, then the pot (was the pot first).
- Bots keep 4 metal in the pot (6 when a strike is due within 2 rounds) before withdrawing, trading for it or
  approving a withdrawal; the smuggler keeps none.
- Sims: about 2 braces a game; the pot rises and falls between 0 and 16 instead of sitting at 0.

## Telling the player what happened and why (2026-12-21)

Andy: "just focus on letting people know when things happen and what they did to trigger it." The rule we kept to:
every time something happens to the player, the screen says what happened and what caused it, at that moment.
No rules changed except Replace, and the sims are the same as before (300 games, same numbers to the decimal).

- **Every change carries its reason.** The engine now attaches a plain reason to every standing change and every
  change to a stash (metal, rare, artifacts, goods, food, oxygen, energy, blueprints): "your Extractor", "paid for the
  survey mission", "half its cost back", "drawn from the shared pot", "blamed for the food shortage", and so on.
- **One message per beat.** Changes are grouped: after each payout, one message lists your gains and losses with
  their reasons (4 lines on a computer, 3 on a phone, then "and N more" pointing at the full list). Floats over the
  buildings show what each building made and what its neighbours added. Rivals' changes are summed into one line each
  and go to the list, not the screen, so their turns don't flood it.
- **"Latest, with why".** The last 12 lines stay under Your standing (the You tab on a phone); the full round's lines
  are in "This round, for you" while waiting and in What happened. They are saved with the game.
- **Your stash sits beside the shared pot** in the top bar ("Shared pot" and "Your stash" labelled), with a +/− badge
  when it changes. The numbers only move when the message explaining them plays, so the two never disagree.
- **Czar seats.** Each seat change says who, which seat, why (the rule that seated or removed them, with the numbers)
  and what the seat does. Your own changes get their own message; others go to the list. The election sheet says why
  the President won and when the next election is. The Czars panel shows how each holder got the seat.
  A crisis that bars a Czar now says which crisis. No log line was added for it: the bots' dice read the log's length,
  and one more line changed every sim.
- **Wake-ups.** Each round says how many colonists woke for you, who they are, and why that many (the AI's rule), or
  why none woke. New colonists carry a "new" badge for the round.
- **Placement.** The preview over the grid now names the corner, its Aether before and after, poison or choke, what a
  Relay or Vault next door does for it, and the threats aimed at that corner. One sentence in the tour and in How to
  play says that placement matters.
- **Scrap and Replace (the one new rule).** The build step has a "Scrap or replace" chip on each building. Scrap gives
  half its cost back (rounded down), as before. Replace scraps it and builds a different building that must overlap
  the old spot, in one step: you pay the new cost less the scrap money. A building you can afford but can't fit says
  "no room: tap to make room" and offers the buildings you could replace. Bots don't replace (left off so balance
  doesn't move).
- **End screen.** "Your score" lists each part: the four tracks, then the ending's bonus or penalty.

Found and left alone (would move balance): the fear cards "Pods open faster" and "Pods jam" never change wake-ups,
because wake-ups happen before the fear card is drawn.

## A varied start (2026-12-21)

Andy: "it's kind of stupid that we start off with 12 votes for each faction and zenith always wins... let's do a
better job of randomizing who we are waking up." Every leader woke the same five (engineer, two farmers, miner,
soldier) with 3 on every track, so the round-1 vote was a four-way tie at 12 that list order gave to Zenith in every
game. Names came from a fixed stepping through one list, so the same faces woke every game.

- **The starting crew is drawn.** Each leader wakes with a farmer, an engineer and a miner (so the starting Farm and
  Extractor can be staffed and metal comes in: nobody gets a hopeless crew), plus two drawn by the usual specialist
  weights, no more than three of one kind. Ten mixes are possible.
- **Standing comes from who woke.** Each of the five is loyal to a faction drawn at random; a leader's standing on
  each track starts at 2, +1 for each of their crew loyal to it (13 in all, as fair as before, but with a lean).
- **The founding crew's loyalties are known.** They woke together, so the opening can say why your standing is what
  it is. Colonists the AI wakes later keep their loyalty hidden as before.
- **Bots tilt toward their lean:** a rival's own faction weighs 1.6× in its crew's loyalty draw and in the specialist
  it favours (the Baron miners, the Green leader farmers, the Loyalist engineers, the Smuggler soldiers). Mild, so a
  rival sometimes starts leaning somewhere unexpected.
- **The opening says it.** The good-morning sheet lists who woke with you (name, specialist, loyalty) and each track's
  starting number with who caused it ("Dusk 4: Ada and Bram are Dusk-loyal"), and what each rival's crew leans to.
- **Ties are broken by a rule on screen.** Most combined standing wins. A tie goes to a runoff on the number of
  leaders leaning each way (a leader leans to their single highest track). Still tied with Zenith in it: HALCYON
  casts the deciding vote for its own faction (a slight, story-shaped edge). Otherwise lots are drawn from the game's
  dice. The election sheet, the President's reason and the log say which rule decided.
- **Names are shuffled per game** with the seed from a pool of 150 short names from many places; a game wakes
  about 45, so none repeats (a second lap would add "II"). A save from before this keeps the old stepping, skipping
  names already in its colony.
- Round-1 winners over 2,000 all-bot games: Zenith 27%, Verdant 25%, Dusk 24%, Forge 24% (about 1 vote in 5 is tied:
  half go to the runoff, a quarter to the AI's vote, a quarter to lots). With a player in seat 0: 26/24/24/26.
- Sims (300): wins baron 23, green 15, loyal 42, smuggler 20 (were 27/16/39/18); endings ruin 103, uprising 97,
  peace 49, too late 51 (were 92/109/49/50); harvest 17% (was 15%). Over 1,000 games the old code gives loyal 43% and
  the new 44%, so the loyal lean is unchanged within the noise; it is still too high (left for later, as asked).
  Leaving out the guaranteed miner (three drawn) cost the pot metal (1.95 average) and helped the Loyalist (46%).

## Clarity: awards, chips, seats, line-ups, mood, fewer words (2026-12-21)

Andy: "Not more words, just better info... I want to stop asking why so much." "The latest has SO many words that I
can't even see most of them." He wanted mission hauls split by one person, the pluses and minuses of each choice
shown, a forecast of the next Czars and President, more on buildings, a say in who wakes, and cards showing how the
colony feels about the AI as a whole.

- **One leader splits each haul.** When a crew of several leaders succeeds, the Czar for the mission's area (energy,
  food, resource for metal and oxygen, Pit Boss for military and the Hole, Planet Rep for waste and the surface) splits
  it; with no such Czar, the President; a leader alone on a mission just takes their share. Choices: split fair (each
  other leader +1 regard, +1 on the area's track), all to one leader (+2 regard from them, −1 from the rest, +1 Dusk),
  keep it (−1 regard from each, +1 Doubt, +1 Dusk), stiff one (their share to the pot, −2 regard, +1 Forge).
- **Regard is a grudge or a favour.** Each leader holds a number toward each other one. It is a tie-break, not a vote:
  a tied Czar seat goes to whom the President regards best, and a tied leader within the winning faction to whom the
  others back (clamped to ±3). It halves at each election, so it fades. Hurting someone's crew, cutting their rations,
  blaming them, aiming a strike at them, granting land and approving or refusing metal move it too.
- **Bots split by personality.** The Loyalist splits fair but stiffs a leader it holds a grudge against (−2 or worse);
  the Baron favours a friend (+2 or better) and keeps a metal haul one time in four; the Smuggler keeps one in three;
  the Green leader splits fair. When you are not the one splitting, one line says who split it, how and why; when it
  costs you (kept, or you were stiffed or favoured) it waits for a tap.
- **Chips come from the rules.** Each option is applied to a copy of the game and the events it makes become chips
  (standing per track, metal and goods, the AI meter, Trust/Doubt, regard, hurt, dark buildings, land, threats, seats
  gained or lost). Missions show their odds from the exact dice (traits a leader cannot see count as none), the AI's
  pressure, the cost, who splits the haul and the danger. The test applies every option and compares: 0 wrong.
- **Seats forecast.** A light copy runs the seat-filling and the vote with your plan's standing (a lot tie is shown as
  a tie, not rolled). Desktop: a box on the left; phone: a Seats tab. Pointing at a choice shows the seats if you took it.
- **Buildings at a glance.** Tiles show output and ϟ upkeep; the build list shows output, upkeep, cost, tier and four
  dots for the faction lines (bright when you have a known worker of that faction who fits); tapping a tile opens a
  compact chart with each faction's line, the corner, and the standing building it earns.
- **The opening is a pick.** A sure farmer wakes with you, HALCYON adds one for its first mission (Zenith-loyal 3 times
  in 10, otherwise another faction: at 100% Zenith won the first vote 55% of the time), and you pick 3 from 6 (always
  an engineer, a miner and a farmer in the line-up). Loyalties of the founding crew are known; standing and seats move
  as you pick. Bots pick an engineer and a miner, then their lean, then skill.
- **Later wake-ups are a pick too.** You pick n from n + 2 (loyalty a guess); HALCYON adds one only after its mission
  went out short-handed (fewer than 2 on it), to the leader highest on the AI meter. Those passed over go back to
  sleep and turn up in a later line-up: the same person, job and loyalty, so a name never comes back as someone else.
- **The mood card stays on screen**: face, band, the card in play with a short effect, what people say, and the last
  pushes toward Trust or Doubt. Each band now has 5 cards (10 new): faith and informers (deep trust), thanks and eager,
  queue and whispers (uneasy), graffiti and slowdown, meetings and barricade (deep doubt). Pods fast and pods jam now
  work (the jam was undone by the manifest truth; it now applies last).
- **Fewer words.** Latest lines are one short line each (icon, number, reason clipped), grouped by round; tap for the
  detail. Captions for small gains are grouped into one; seats you gain or lose, and hauls that cost you, are a tap.
  The fear card stays up about 5 seconds. The election sheet and the AI box lost their paragraphs. Words on screen per
  step are measured against the old screen (`tests/words-baseline.json`) and must be at most 60% of it.
- **Where the words went.** Latest keeps a line per change (track name, number, reason clipped) in a short scroll box;
  the caption groups them (all the workers on a track in one line, icons) and shows at most three. What your own
  choice did goes to Latest without a caption (you saw it on the chips). A rival's wounded, a fair split you were not
  on and a rival's blame are a line in the log, not a caption. The AI's line fades after a few seconds. Tile floats
  show a tick and the standing earned (the tile already shows what it makes). The tier on a tile is dots; idle is 💤.
  Rival cards show score, regard and their strongest track (the numbers on hover). The build list names its lines by
  icon. On a phone, tiles show their glyph (the name is on the chart), the pot shows its use only when it is close,
  and the seesaw's ends are arrows. The generic advice line ("Each choice shows what it does") is gone: the chips say it.
- **Big moments wait for a tap:** a seat you gain or lose, a split that costs you, a rival's new law. The fear card
  holds its beat about 4 seconds at normal speed, then stays on the mood card.
- **Ready for a different mission phase.** Awards take a resolved mission's crews and haul (reward → awarder →
  giveShares), so they work whatever sends the crews; the mood card only shows `st.fear`, whatever chooses it.
- Bots keep a reserve of 5 metal (was 4) and keep hauls less often, to hold the pot's metal at 2 or more.
- Sims (300): wins baron 21, green 16, loyal 45, smuggler 17 (were 23/15/42/20); endings ruin 98, uprising 78, peace
  59, too late 65 (were 103/97/49/51); harvest 15% (was 17%). Over 200 seeded games the harvest probe gives 11.5% and
  pot metal 2.08 in rounds 4–10. Fewer uprisings and more games that end too late; the cause is not pinned
  down. The Loyalist is still too strong (left for later).

## The draft and the World Tower (2026-12-21)

Andy, on the cards: "I think we have 4 colors that we can play with. One of them is going to be mining, energy, food,
maybe soldiers... if we have 8 locations, 2 of them would correspond to like red... the color on top will correspond
to the mission that they played. And then the card that isn't played then will just get thrown out... what the tower
is eventually going to see is how many of those missions, how many were red, blue, whatever, that were totally
played, and then where the AI is and the strength of the colors that were played then will affect the AI's response
to the colony or the planet's response to the colony."

On the three tiers: "You've got the buildings on the planet that you are personally building up for your colony...
You have your citizens then that you'll be using to staff those buildings, and then the other citizens and people
that you'll be using to send out to various missions playing the cards... If there's 4 cards, you'll end up playing 3,
I guess. The 4th one is unplayed. And you are not necessarily committing a number. You're just saying, I'm sending
people here... So if I go to Soldierville Hole and you go to the hole, we'll fight the hole together, and then the
czars step in and award the prizes for that. And then after all of that, depending on the strength of the colors that
was played, if we get 2 blues and a red, or 6 blues and 2 reds, or whatever, then we look at that breakdown and where
the AI or the planet are, and they'll have repercussions based on that color combination and the level of
planet/AI."

On the seats: "After the czars/president rule, the colonists/people who return vote for the next czar/president
(sometimes it's not a vote, it's just decided by the rules we already have in place for the czars)."

- **Three tiers.** Buildings stay as they were. Colonists either staff your buildings or go out on the missions your
  cards name. The Build step is unchanged.
- **Four colours, four jobs** (`X.jobs`; recoloured below, "Your people first, and the tower's bag"): ⛏ Mining (orange), ⚙ Energy (blue), ❀ Food (green), ⛨ Soldiers (violet).
  The colours are the factions' own (Forge, Zenith, Verdant, Dusk), so a colour reads the same on the map, the cards
  and the tracks. A card always shows its job icon too, for colour-blind play.
- **Eight places, two per job** (`X.locs`): Ice Caves and the Hole (Mining), the Spire and Mirror Field (Energy), Farm
  Dome and the Vents (Food), the Wreck and Old Camp (Soldiers). Every place runs every round; the Hole's mission is
  its current level. Cut from the old job board: the salvage yard's runs and fence, night work (sabotage), the waste
  pits, the haze and the pod vault, so each place has one mission and one meaning. The Hole now counts for Forge
  standing (+1), as it is a mining place.
- **The deal**: a deck of 24 (3 cards for each place), 4 to each leader. Three passes: everyone plays one card face
  down, then the plays are shown and go into the tower, and each hand passes to the next seat. After the third pass
  the card left in each hand is thrown out. 12 cards go into the tower each round.
- **A card sends people, not a number.** In Send your people you may put 1 or more colonists on a place you played a
  card for, up to 4 for each such card (`X.draft.crewMax`): enough for a real choice, small enough that a crew of
  your whole colony cannot go out on one card. A place without your card is closed to you. Cards show only the place,
  the colour and what it pays.
- **Missions are shared.** Everyone who sent people to a place rolls together, and the Czar for that colour splits
  the haul (Mining: Resource Czar; Energy: Energy Czar; Food: Food Czar; Soldiers: Pit Boss), else the President.
  The award code is the same as before.
- **Targets.** With crews spread over more places, missions failed 9 times in 10 at the old targets. Location
  missions now need 10 or 11 (the Hole 11 to 13), a full haul 5 more. Two colonists who fit make it about 7 times in
  10, one alone rarely. Bots send at least 2 to a place when they send anyone, one more to the President's pick.
  Mirror Field also suits farmers and the Ice Caves engineers, so HALCYON's opening pick (a colonist for its first
  mission) still varies as it did with the old board.
- **The map** labels each place by its name and job icon; once crews are out it shows only the places they went to.
- **Words held to the cap.** The tower box adds a few words to every step and shared crews roll more dice, so: the
  dice box names the place, shows each die's bonus as dots (the number on hover) and the hazard as "⚠3 vs 1"; on a
  phone the top bar drops the phase name on your own move (the panel heading says it) and the mood line drops the band
  name when a card is in play (the face and the seesaw show it). The Send step lists only the places you hold a card
  for, each with its crew against its cap (e.g. 1/4); nobody is put on a mission for you.
- **A seat you lose to someone else** now also says who took it and why, beside your own loss.
- **The Pit Boss no longer picks the runs** (every place runs); the seat keeps who is hurt and the Soldiers' hauls.
  Old saves mid-round finish that round on the old board, then draft from the next.
- *(Superseded below by Andy's bag rule: the next four bullets describe the first tower.)* **The World Tower** holds every card played this round. At round end the AI answers by one simple table
  (`X.tower`): the colour with most cards (a tie at the top: "even") × the seesaw band → a card from that band's deck.
  Strength: 5 or more of the leading colour is strong, 7 or more overwhelming (`X.towerSev`).
- **The planet's level** is how close the colony's Aether stands to the next strike line, the same count the threats
  use (`angerLine` minus everyone's grid Aether, doubled for leaders the AI favours): 4 or less is angry, 10 or less
  restless, else calm (`X.planetAt`). Chosen because players already see and change it with their buildings.
- **The planet answers** a strong colour when it is not calm (`X.planet`): Mining → tremors (Aether in every grid's
  dirtiest corner); Energy → the ice drinks the power (pot energy −2 each); Food → the ice gives (pot food and oxygen
  +1 each); Soldiers → the planet pushes back (a storm at the most-aimed grid). Restless 1, angry 2, doubled when
  overwhelming. So "2 blue + 1 red" is just the band's Energy card; "6 blue + 2 red" is that card and the planet
  drains power; "8 blue" drains twice as hard.
- **When it shows.** The tower box sits under the mood card (in the top bar on a phone) all round: a stack per colour,
  one block per card in its colour, edged in the player's colour, and "→ card" for where it is heading (🌍 if the
  planet would answer). It changes as cards are shown, never before. At round end the answer is captioned; next
  round it comes into play, and the mood card names it with its cause (the leading colour's icon and count, = for
  even, 🌍 if the planet answered). Each card in your hand shows ▲ and its colour, and ⇄ if playing it would change
  the answer. Round 1 (and an old save's next round) uses the even answer: nothing has been played yet.
- **The fear deck is gone as a draw.** Its cards are the tower's answers: each band's 5 cards fill its row of the
  table, one per colour and one for even.
- **Seats after the crews come home.** The order is: missions roll, hauls are split, crews come home, then the next
  round's Czars and President are chosen, as before at the start of the round. The President is a vote only in rounds
  1, 5 and 9 (otherwise held); every Czar seat goes by its rule. The Seats box marks the vote (🗳) and says on each
  row which it is. There is no home-staff-only vote.
- **Bots draft by lean**: the Baron plays Mining, the Green leader Food, the Loyalist Energy, the Smuggler Soldiers,
  each most of the time, weighing the haul, their crew's jobs and the AI's pick. They do not see other hands or the
  plays still face down (`tests/nopeek.js`, `tests/regress-draft.js`).
- **Kept as it was**: the AI's recommended mission (now one of its faction's two places) and the President's; the
  penalty for skipping them; the Admin's orders; elections and laws.

## Your people first, and the tower's bag (2026-12-21)

Andy: "the point of playing the cards is to benefit MY people first, then the colony second...the AI v planet
repercussions are a distant 3rd". Then, on the tower: "i didn't ask you to mitigate the tower effects. ... at the end
of each round, 2 colors are drawn, the remaining stay in the tower for future rounds ... come up with a name for each
of these and AI effects/planet effects for each one. The planet/AI determines the punishment, the czars/president dole
them out."

**Your people first.**
- **A guaranteed share.** Every leader who sent people on a successful mission gets 1 of each thing it pays for every
  2 of their people who went (`X.haul.per`, rounded up), straight into their own stash, before anyone splits anything
  ("crew's share of ..."). Twice under Sealed stashes. It is paid even when the shares add up to more than the
  haul. So the share grows with the crew: 1 for 1-2 people, 2 for 3-4.
- **Standing from your own crew.** A mission's track gain is 1 for each of your people who went, up to the mission's
  number (it was the full number for anyone who sent one).
- **The colony second.** The rest of the haul goes to the pot. Goods and rare metal left over join the bonus.
- **The bonus is all a Czar splits.** A full success, laws, perks, chart lines and leftover goods and rare metal make
  the bonus. The Czar (else the President) splits only that: fair (round the crews, biggest first), to one, kept, or
  one stiffed (their part to the pot). The regard, standing and doubt effects of each choice are as before; "Keep the
  bonus" and "Bonus to one" can no longer leave a crew with nothing. No bonus, or nobody else in the crew: no split.
- **Cards in that order.** Your share (1 per 2 people) and standing come first in bold chips, then land, a clean-up, a
  find; then the colony's part (dashed, the pot); then the AI, danger, who splits and seats; the cube the card drops
  in the tower last. The dice box ends with "You +x · Pot +y · Bonus z", and the Latest lines list your stash before
  your standing. The Send step shows the share for the crew you have planned.
- **Pot metal.** With crews taking their share first, pot metal at rounds 4-10 fell to 1.65 (the harvest-pot check
  wants 2). The Hole pays 1 more metal at each level (3/3/4) and the Ice Caves 5 (was 4); the tower was not touched.

**The tower's bag** (it replaces "the colour with most cards picks the mood card"; the mood card is dealt from the
mood's own deck again, as before the draft).
- Every card played drops a cube of its colour in the tower (`st.bag`). At each round's end 2 come out
  (`X.bag.draw`); the rest stay for later rounds, so the tower builds up (about 12 in, 2 out a round). The pair names
  one of 10 events (`X.events`), each with an AI effect and a Planet effect.
- **Colours**, in Andy's words red, green, blue and brown: ⛨ Soldiers red, ❀ Food green, ⚙ Energy blue, ⛏ Mining
  brown. Soldiers are no longer violet nor Mining orange. The job icon always sits on the colour, so a job colour never
  reads as the faction colour beside it.
- **Which column fires** ("the planet/AI determines the punishment"): HALCYON's when the seesaw stands level or leans
  to doubt (mild in Uneasy, restless in Doubt, angry in Deep doubt); the planet's when it is restless or angry (the
  Aether-gap levels the threats use); both if both; neither, HALCYON's at mild. After the Reckoning HALCYON is gone:
  the planet's only (mild when calm). Strength scales the numbers: mild ×1, restless ×1.5 rounded, angry ×2.
- **Who doles it out**: a double is that colour's Czar's (⛨ Pit Boss, ❀ Food Czar, ⚙ Energy Czar, ⛏ Resource Czar),
  a mixed pair the President's (also when that Czar's seat is empty or out for the round). They pick the leader(s) to
  take it, never themselves, and each one picked holds a grudge (−1 regard). Bots pick by personality and regard: the
  loyalist hands it to whoever HALCYON trusts least, the baron to the richest, the green to the dirtiest grid, the
  smuggler to whoever it likes least. With no President yet, the planet picks (the dirtiest grids).
- **Effects that last "next round"** are kept in `st.hits` and bite in the next round only.

| Draw | Name | AI effect | Planet effect |
|---|---|---|---|
| ⛨+⛨ red+red | Iron Curfew | Curfew: 2 chosen leaders each have 1 colonist confined next round | Hunting Season: 2 chosen leaders each have 1 colonist hurt |
| ❀+❀ green+green | Overgrowth | Ration Audit: pot −3 food; 1 chosen leader −2 food from their stash | Blight: every food building −1 next round; the chosen leader's food buildings make nothing |
| ⚙+⚙ blue+blue | Grid Lock | Power Grab: pot −3 energy; 1 of the chosen leader's buildings dark next round | Magnetic Storm: every energy building −1 next round; the chosen leader −2 energy |
| ⛏+⛏ brown+brown | Deep Rumble | Quota Hike: Mining missions +2 harder next round; the chosen leader pays 2 metal, or (without it) the colony's doubt rises 1 on their name | Cave-in: the chosen leader's dirtiest corner +2 Aether; the Hole is closed next round |
| ⛨+❀ red+green | Requisition | Commandeered stores: the chosen leader gives 2 food and 1 metal to the pot | Stampede: the chosen leader's food building out next round, −3 food |
| ⛨+⚙ red+blue | Lockdown Drill | Lockdown: the chosen leader cannot send Soldiers on missions next round | Lightning Strike: 1 of the chosen leader's buildings out next round |
| ⛨+⛏ red+brown | Conscription | 1 of the chosen leader's colonists works the AI's mission next round | Collapse: every leader with a crew at a Mining place has 1 hurt; the chosen leader 2 |
| ❀+⚙ green+blue | Brownout | Climate throttled: pot −2 oxygen; the chosen leader −1 oxygen −1 food | Frost: the chosen leader's food and energy buildings −1 next round |
| ❀+⛏ green+brown | Spoiled Ground | Soil Survey: HALCYON claims 1 of the chosen leader's open plots (an empty one; else one not yet opened) | Poison Seep: +1 Aether in every grid's dirtiest corner, +2 more on the chosen leader's |
| ⚙+⛏ blue+brown | Overload | Smelter Tax: pot −3 metal; the chosen leader's metal building idles next round | Tremor: +1 Aether in every grid's dirtiest corner; the chosen leader's energy building out next round |

Numbers are at mild. Calls made on the gaps: Deep Rumble's "doubt +1 or pays 2 metal (their choice)" pays the metal
when the leader has it and otherwise moves the colony's seesaw 1 toward doubt on their name (no extra step); "the Hole
is closed" means no Hole cards are dealt and no Hole mission runs that round (HALCYON's Hole pick moves to its other
place); "confined" keeps the colonist from any work that round; a hurt picks a healthy colonist (the least skilled) and spares
the already wounded, so an event never kills outright; Conscription's colonist goes even if the AI's mission
is not one of your cards.
- **On screen.** The tower box shows every cube by colour (this round's edged in white), the count on hover, and the 2
  likeliest pairs with their odds (named on a desk; cubes and % on a phone, to stay within the word caps). Tap it for all ten events with
  their odds and which column would fire now. The draw is captioned; the event card shows the 2 cubes, the event,
  the column(s) that fired at their strength and why (the seesaw, the planet), who chose and who takes it.
- **Tests.** `tests/regress-mine-first.js` (the share, standing, pot, bonus-only splits, chip order);
  `tests/regress-tower-bag.js` (the bag, the draw, the table, the column, the chooser, the effects, the card on screen).
  `tests/regress-draft.js` drops its checks of the old answer table (6-7) and no longer sends Soldiers that a
  Lockdown keeps home; `tests/regress-draft-ui.js` checks the mood card names the card in play rather than a tower
  cause.

## Online rooms: 2 to 4 people (2026-12-22)

Andy: "make sure we can play with 2,3,4 humans as well", then "skip the people on 1 device": online rooms only, no
pass-and-play.

- **Setup.** The start screen has Wake the colony (alone, exactly as before: the same seed plays the same game) and
  Play online. Online, each person types a name, one creates a room, the others join with its code or invite link
  (`?room=CODE&join=1`), and the shelf's open-games list shows rooms waiting for people. The host starts; people take
  seats in the order they joined (s0, s1, ...), and bots take the rest. Four people: no bots.
- **The engine** keeps `st.humans`, the seats with a person (`CG.humans`, `CG.isHuman`). A save from before has only
  `st.player`, which reads as one person. Each person gets their own opening line-up (an 'open' step each, in seat
  order) and every step a lone player gets; bots act first in a phase, then the people in seat order (alone: the
  same order as before, so one person's game does not change). A person's seat has no bot leader; on others'
  screens their card reads "a person" in a seat colour.
- **Each screen's me() is its own seat.** Your hand, line-up, plans and private orders are drawn only on your screen.
  The room document holds the full state (`d.game`), so hiding is on-screen only, as in the other shelf games.
- **Moves.** A move is checked and shown at once on your screen, then written with `room.edit` (one at a time, in
  order). `d.seq` counts moves and `d.evlog` keeps the last 60 moves' events, so every screen plays the same beats.
  A move written on a stale state is applied again to the room's state if it is still that seat's step, else dropped
  and the screen catches up.
- **Bots** are moved by the host's screen. If the host goes quiet on a bot's step for 8 s, the next person's screen
  takes over (then the next after 16 s, ...) and becomes the host. A screen's own modals and beats hold its bots back
  at most 3 s, so one person reading a card never stops the others. A timer drives them too, since a screen that is
  not in front gets few frames.
- **Waiting.** While another person decides, the panel says "Waiting on <name>" and what they are doing, and offers
  no choices. After a minute on one person's move, the others can give that person's seat to a bot.
- **Leaving.** Menu: Leave for now (the seat waits; come back from Continue or the code) or Leave for good (a bot
  leader not at the table takes the seat, keeping its name, crew and standing; everyone is told, and the seat's card
  says "left the colony: a bot plays"). A refresh puts you back in your seat (the room code is kept for the tab).
- **Saving.** An online game is never saved on the device; the room is listed under Continue until it ends.
- **Pausing** online pauses only your screen; the colony waits only when it is your move.
- **Tests.** `tests/regress-online.js`. `tests/helpers.js` `info()` reads the screen's own seat (`U.me()`).

## The Volcano update (2026-12-22)

Spec: the coordinator's clean Volcano spec (quoting Andy). What it fixes is built as written; the calls below are on
its gaps, and every number moved is listed.

- **The round.** 10 rounds (was 12). The draft is unchanged (deal 4, play 1 and pass, three times, the last card
  thrown out and not in the Volcano): 12 cubes a round, 100 left after round 10. After the build and the colony's
  burn the seesaw **locks** (`st.lock`, `st.lockAt`, a 'lock' event and a 🔒 on the bar); nothing moves it until
  the next round starts (a push while locked is a no-op). Then 2 cubes come out.
- **Please one side.** The chooser (a double: that colour's Czar; a mixed pair: the President; nobody seated: the
  bots' rule picks for the chair) pleases the planet (the AI's effect fires) or the AI (the planet's fires). Exactly
  one effect a round. Strength by the locked bar: lean = how far it sits from the middle toward the pleased side;
  2+ restless (×1.5), 5+ angry (×2), else mild (`X.lean`). The chooser then picks who takes it, as before.
- **The gift** (spec: "small gift from the happy side, to everyone"): the planet clears 1 Aether in each grid's
  dirtiest corner; the AI adds 1 to the shared pot's lowest supply (o2, food, energy, metal; ties in that order).
- **The seesaw never scores.** Removed: the Reckoning (and the AI core / pods / landing site prizes), the truth deck,
  the four endings, the collaborator penalty, the AI's harvest at full trust, and the "even round with no shortage"
  push (it made the bar drift to the AI every game with nothing anyone chose). Its labels: Heeds the AI / Leans to
  the AI / Torn / Leans to the planet / Heeds the planet. Pushes: card push ±1 on play; the AI's mission −1 on
  success (toward the AI), +1 when nobody went; obey −1, defy +1, expose +2; bury −1, share +1; a corner turning
  poison −1; every 3 Aether cleared +1; heavy build −1, clean build +1; metal fed to the AI −1 every 2; shortages and
  planet strikes as before (toward the planet). The mood cards stay, dealt by band.
- **Cards.** 24 (one of each, `X.cards`, pure data). The words on each card: its name, place, its extra in plain
  words ("+2 metal, more danger"), and its push as a word chip (AI push / Planet push / No push), with its colour cube.
  The icon chips on a card are only your share, the danger and who hands out the extras (the coordinator: "keep the
  icon chips to what matters most"); standing, the pot's part and the cube's chip are in the card's tooltip and
  behind "Show everything" under the hand. Three texts changed to plain words: Blast the Seam "+2 metal, more
  danger", Shore It Up "Less danger", Full Burn "+2 energy, more Aether".
- **Pools.** Every card played at a place pools (`CG.pool`). Danger, Melt It Slowly (nobody hurt, and no devoted
  hurt on the AI's mission) and Lucky Lantern (reroll the lowest die; the better result stands) count for everyone
  there before the roll. The rest pays only on success, one give step per card (`give`): the colour's Czar (else
  the President) hands it to a leader who sent people or keeps it. Regard: +1 from the receiver; keeping one while
  others went, −1 from each; a place whose extras all went to others: +1 on its colour's bar ("split fairly").
  Follow the Vein pays only if a miner went. Dig Deeper draws 2 finds and keeps the better one automatically (a
  choice of two finds was a second sheet for little). Tap the Line peeks at the next rival round the table not yet
  peeked (their goal, never their side). Listen to the Planet shows the next strike's target for 2 rounds.
- **Each crew's base share is unchanged** (ceil(crew / 2) of each thing). The rest of the haul and a full success's
  bonus now go to the pot (goods and rare metal, which the pot does not hold, to the biggest crew): the old bonus
  split is gone with the award step.
- **Winning.** `CG.control`: per colour, cubes in, out, left; control per leader = their awake people of that faction
  + buildings on their grid run by one. The 3 biggest colours pay their cubes left, 1/2, 1/3, 1/6 (rounded down) to
  the top 3 in control (rounded; control 0 gets nothing; ties: higher bar in that colour, then a shared place splits evenly).
  **Tie for last:** the colour with more cubes drawn out over the game is last; if still tied, none of the tied
  colours pays (said on screen and on the end screen). Then the secret goal.
- **Secret goals** (`X.goals`, 6, dealt one each at setup): picked side after round 3 (a 'side' step in round 4,
  bots first), paid 3/6/10 at their steps. Steps were calibrated from 300 bot games so each step is reachable and
  the top one is rare:
  Metal: fed to the AI 5/8/12, or metal spent scrubbing Aether 5/8/12 (two new build actions, shown only to a leader
  holding Metal); Power: buildings running 4/6/8, or clean buildings in corners with ≤ 2 Aether 2/3/4; Harvest: food
  made 25/35/45, or rounds your farms fed your own people 7/9/10 (the spec's "rounds with no food shortage" is a
  colony-wide event nobody controls, so it reads your own farms against your own mouths); Crew: sent on the AI's
  mission 14/20/26, or alive and unhurt 7/9/11; Land: plots built on 16/19/22, or clean, open, empty plots 2/4/7;
  Secrets: finds buried 1/2/4, or finds shown 1/2/3. Only you see your goal (the You box; the You tab on a phone);
  the end screen reveals everyone's.
- **Standing** (seats, votes and control ties; never points): +1 a person sent to a colour's place on success (max
  4); a new building adds its tier to its colour (energy blue; food and oxygen green; metal brown; else red); +1 a
  round to the colour(s) tied for most of your buildings run; President's skip −1 as before; finds keep Dusk +1, sell
  Dusk +1 (was +2), share Verdant +1; split fairly +1. Removed: per-worker, made metal, idle, overmining, poison,
  clean/heavy/defences, obey/defy/expose, the AI mission's Zenith, rare metal home, failed production, sabotage
  caught, trading goods and the 'due' law track.
- **Balance moves** (bots only; for the targets): favoured and devoted leaders wake 1 a round, 0 every third round
  (was 1, and devoted 1 + 1 every third): the AI-loyal bot won about half the games because waking more people is
  control. Bots: smug and baron like to please the side that bites harder (it lands on a rival, since the chooser
  picks the target), the others prefer the milder; everyone leans toward their goal's side; the hit goes toward the
  score leader; when your AI meter is low, bots soften orders rather than defy; green shares finds less when its
  meter is low. Bots never read a rival's goal or side (tests/nopeek.js scrambles both).
- **Old saves** (`CG.VV = 2`, `st.vv`): a save from before is retired with a message on Continue, and cleared.
- **The screen.** The seesaw (◉ AI … Planet 🌍, locked state in gold), the Volcano box with the control tally under it
  (always on screen; on a phone: cubes left and your control per colour, the last colour marked ✖0), the please
  sheet (both sides' effect at their strength and the gift), the side and give sheets, a pool line on each place on
  the send screen, and the end screen's line-by-line sum per leader. "Score" during the game is the points the
  colours would pay now plus your own goal. How to play, the tour and the guide notes are rewritten for it.
- **Word caps held** (regress-clarity-ui, regress-draft-ui) by cutting elsewhere, since the tally, the goal and
  the card words are new on screen: the goal box shows one short line a side (what counts, how many, the next step),
  and only the picked side after round 3; goal texts shortened ("Food made", "Rounds your farms fed you", ...); the
  tally's header uses seat-coloured squares instead of names, places are ①②③, and a phone shows only cubes left and
  your place per colour (every leader's number is in the Volcano sheet); the Volcano box's pair names, the mood
  card's quote and the standing subtitle moved to tooltips; the empty Volcano says "Empty"; on a phone the draft
  heading folds into the pass line; "No push" reads "⊘ push"; a find's story is clipped shorter on a phone.
- **Tests changed** (each says why at the top): rules.js (the Reckoning check → the AI is never shut down and the
  game runs 10 rounds); nopeek.js (scrambles rivals' goals and sides instead of the truth deck); regress-draft.js
  (splits → gives; old saves load → are retired); regress-tower-bag.js (the column check → one column, the side not
  pleased, at the locked bar's strength); regress-mine-first.js (standing min(crew, 4) on the colour; the pot gets the
  rest and the bonus; give never takes a share; card words first in the chip order; the cube on the card);
  regress-clarity.js (award options → give options and their regard; 'give' and 'please' in the chip checks);
  regress-harvest-pot.js (harvest ≥ 10% → no harvest happens; the pot check stays); sim.js (endings and harvests →
  sides pleased, goal sides, last colour); regress-online.js (the 'side' step for every person, no screen shows a
  rival's goal or side, the solo fingerprint re-recorded for the new rules). New: regress-volcano-round, -cards,
  -win, -standing, -balance, -ui.

## Dec 22, 2026: who you send, and what a sleeper gives away
- **Asleep, only job and strength show.** Andy: "when we wake them up, all I should see is strength. I shouldn't know
  what their political affiliation is until they wake up." The job stays, since it is what the strength is for. The side
  shows in a sheet when they wake. `CG.knows` is the one rule for who knows what; bots and Suggest follow it at wake-up.
- **Personnel files** now show a sleeper's side before you pick (it used to show your own people's, which you now know).
- **Sending is drag and drop,** with a tray of faces. Tap, then tap, still works.
- **Balance:** without the peek, Oduya's bot won 34%. It leans a little more to its own Soldier cards
  now (1.5 to 2), minds less about which cubes it already leads (1.2 to 0.5), and has no pull to sabotage missions (2 to
  0). With the mixed cards in, 300 games: 24, 21, 28 and 27%.

## Dec 22, 2026: cards that look like cards, and 24 mixed ones
Andy: "let's make the cards look more like cards.... and maybe make another 24 that are mixed colors?"
- **The look:** cream card, a frame in its colour, a picture of the place (cardart.js, drawn in code), the name, then
  what it does. On a phone the rivals' strip steps aside while you pick, so the whole hand fits. When a pass ends the
  four plays are shown as small cards.
- **A mixed card has two ends.** Eight places in four colours make exactly 24 pairs of different colours, so there is one
  card for each pair. You pick an end: your people go there and that one cube drops. It stays one cube a card, so the
  Volcano still gets 12 a round and the scoring is unchanged. The extra and the push are the same at either end.
- Four are dealt from 48 now, so a given card turns up half as often as it did.

## Dec 22, 2026: beliefs instead of fixed loyalty
Andy: each person has "beliefs in 4 different directions", a shape, "and then the centroid of that object then would be
where you fall"; good missions and friends pull; 5 or above is "a hardcore or a zealot"; seeing pain makes others
sympathetic; "your primary vote would be for the one that you're closest ... your secondary vote would be for ... the
other axis"; opposites on a mission "both have different objectives"; a President's punishments are "more apt to fall on
the other 2 quadrants"; and "telling people why the beliefs have shifted".
- **One number set, everything derived.** Four beliefs a person; side, votes, zealot and leader position all come from
  them, so what you see in the shape is what counts. On an exact tie they stay on the side they were on.
- **Elections: people vote for the closest leader** (Andy: "each person votes for the one closest to them? Not just same
  faction?"), 2 votes and 1. A first draft had them vote for sides, with standing picking the President; this replaced
  it, so distance is what wins votes. Every 2 rounds, with a sheet of each side's leader first, as Andy asked. Over 40 bot games
  the four leaders won 47 to 57 of 200 elections, and 23 were ties. Standing still decides the Czar seats.
- **Pace:** the first version had 38 changes of side a game. Pity is now one person a grid a round and friends take 2
  good trips; about 21 a game among 43 people, spread evenly over the rounds. About a quarter wake as zealots and about
  two thirds are by round 10: people who keep going on trips with their own kind harden. Tried: no push between people
  who agree unless they are friends. That gave 30 changes a game and still over half zealots, so it was dropped.
- **Trips go by the crew's average distance** (Andy: "the aggregate average distance between people will affect success").
  A first draft took points off for each pair of opposite sides; distance is smoother and can be shown as a number.
- **5 is the end of the road** (Andy: "no chances of heart once you cross the 5 line"). A set belief never falls. It
  replaced "only a friend moves a zealot". People still wrestle on the axis that is not set.
- **Zealots judge every choice,** not once a round, so a crew set against Zenith makes every gift to the AI cost standing.
- **Elections swing.** A first try pulled voters 2 toward every winner: 9 of 24 people were set after the first vote, and the
  ruling side changed 0.4 times a game. Pulling 1, and turning people against a side that wins twice running, gives 1.7
  changes in 4 chances. The three laws on offer are no longer drawn at random: the least used come first.
- **Votes are public.** Everyone's beliefs are known after an election, or nobody could check the count.
- **Who leads a side:** the leader deepest in its quarter, steps out along its line less steps off it. Closest to the line
  came first, but someone barely off the middle could then lead a side; Andy suggested measuring from the diagonal.
- Balance, 300 games: baron 25, green 18, loyal 27, smug 30; the planet is pleased 60%; the last colour is 43/17/23/18.

## Dec 23, 2026: Scientists, crews named with the card, and no more planet
Andy: "add a role for the civilians as a scientist"; "I want the card to indicate what specialists you are allowed to send
And I state who I'm sending"; then a list of what each mission needs, the food and water czars "independently" choosing who
gets it, and the mission czars sending or stopping ("they can send a mission without the required resources, but it will
probably fail and will hurt more"); "President determines where the rewards go if there is a tie"; "a tech tree for the
scientists that will also include the ability to take things the ai does and allows us to do it instead"; "remove the planet
as an entity and just check the ether level for the 2 cubes drawn and apply (president or czar) THEN the ai response";
civilians woken as a specialist or trained in a building; "each player should start with 10 people and go towards a max of 25".
- **Oxygen is Water now.** Andy named a water czar and there was none; the supply that did the same work took the name and the
  Resource Czar became the Water Czar. Buildings that made oxygen make water.
- **The Planet Rep's seat, the threat list, rationing and power cuts are gone**, with every place that asked who to please. The
  two sides of a goal and of the seesaw are HALCYON's and our own.
- **Civilians stay home.** That is what makes a job worth something. Waking somebody with a job costs 2 metal, about a round of a
  mine; learning is free but costs the round.
- **A crew is up to 4 a card,** so up to 12 a leader, and people already out cannot be sent twice.
- **Needs grow with every 5 people** so four leaders piling on one place is not free. People at home eat and drink 1 per 8 (it was
  more), or 100 people would starve the colony whatever anybody did.
- **Going without:** 2 off every die and 2 more danger for each supply missing, and one more person hurt. Over 660 trips of 3 or
  more, the middle one works 100% of the time fed, 84% with one missing and 2% with both. A trip with one supply is a gamble; one
  with none is nearly always a mistake.
- **The supply Czars choose blind,** as Andy said "independently". So a trip can end up with food and no water, and a mission Czar has
  something to decide.
- **The prize goes to the biggest crew.** It had to go somewhere without a tie: whoever risked the most people. That replaced the
  colour's Czar handing out each extra.
- **Tech:** three branches of three, one a kind of research, 6 research a branch. The AI branch is Our own pod codes (you wake 2 a
  round whatever it thinks of you), Our own stores (3 food a round) and Lock it out.
- **HALCYON helps when you lean on it** by 3 or more, and otherwise answers on whoever it likes least. Without the help there was no
  reason to stay on its side of the seesaw.
- **Older games in progress cannot go on** under these rules; the title screen says so.

## Up to three prizes a trip (2026-12-23)

Andy: "Let's do it where there is multiple prizes (up to 3). Most takes first choice, second takes second, third takes what's
left, 4ty gets nothing. If only 1 goes they take all. If two. Most takes first and third, second takes second."

- **What a prize is.** Each card's extra, a full success's bonus and a find. This replaces "the prize goes to the biggest crew".
- **More than three:** the smaller extras join the smallest prizes, so no card played is wasted and there are still three.
- **Ties:** the President says who picks first (or next), as before for the single prize. They are liked more by the one they
  pick and less by the others who tied. With no President, seat order decides.
- **Fewer prizes than leaders:** they run out from the bottom.
- **What a card did before the roll** (less danger, a reroll) is not a prize: it is done already.

## Cards are votes; people go in secret; the President hands out the Volcano (2026-12-23)

Andy: "me playing a card is me voting where the colony goes. I don't have to commit people until the mission czar identifies
the troops I'm going to. [...] We all vote for places. Good people say what resources they'll commit, mission guy announces
the trips, then each person privately commits their people and missions are attempted with rewards an aggregate of all rewards
on cards played given to people based on the strength of the group they send (specialists have different values then regular)".
And: "the double cube gets the ai response and the aether build up response after the volcano blows. Penalties distributed by
President. Or ai rewards."

- **The Mission Czar is one seat,** the old Pit Boss, renamed. Each colour's Czar no longer sends or stops its own trips.
- **Up to 4 trips** of about 7 places with votes, so which votes count is a real choice. A leader who gets none of their votes
  likes the Mission Czar 1 less.
- **Supplies are one number each,** said before the trips are known. The trip with the most votes eats first.
- **Anybody may go,** Civilians too, any number to any announced trip.
- **Strength:** 1 for a Civilian, 2 for somebody with a job, 3 for the trip's own job (Scientists: the Hole, the Wreck and
  HALCYON's trip). It sets who picks a prize first and the share brought home (1 of each thing for every 4).
- **HALCYON's own takings** (a Devoted leader's best two) go on its trip even when it is not announced.
- **Trips are harder** (2 more to succeed, 7 more for a full success), because fuller groups worked too easily.
- **The Volcano:** every draw, a double or a mixed pair, brings the Aether and then HALCYON, and the President hands out both,
  never to themselves. HALCYON's reward is 3 metal to one leader, and the President may keep it. HALCYON used to pick whoever
  it liked least; with no President it still does. A leader with Lock it out can't be picked for its bite.
- **Games in progress from version 18 cannot go on;** the title screen says so.

- **More metal from the miners' trips** (the Hole and the Ice Caves, 1 to 2 more): stronger groups take a bigger share home, and
  the pot had slipped under the 2 metal it should hold on average.

## One Supply Czar, faults with names, and four batches from the table (2026-12-24)

Andy, after a game together: "let's just make 1 czar for food/water. they lose the job if either one is lost. the supply guy
should be able to specifically say WHICH missions he is sending food to. the mission czar can override, but if the mission fails
because of that, it should be clear that it is his fault [...] (and I believe the mission czar should lose his position if a
majority of the missions fail?). food czar just loses if at the end, the colony went negative. go ahead and fix that along with
teh 4 batches." The batches are 21 fixes from the group's notes.

- **Packs.** Supplies go to a place as packs of 1 food and 1 water. Two separate numbers per place was too much to set.
- **Whose fault.** Each failed trip has one cause: hungry because the Mission Czar moved the packs; hungry because the Supply Czar
  kept some back that the pot had; the pot was empty; more people came than were fed; too few or too weak; or a bad throw. It is a
  supply fault only when the trip would have worked fed. Those who went hungry like the one at fault 1 less.
- **More than half,** not half: 1 of 2 failing keeps the Mission Czar in the seat. HALCYON's own trip, when nobody announced it,
  does not count.
- **3 trips, was 4,** and each round they need 2 more on the dice. People now go to trips and buildings in one step, so fewer trips
  makes the choice matter, and late trips were too sure.
- **Metal:** the Hole and the Ice Caves give 1 more in rounds 1 to 3 and 1 less from round 7. A metal trip that works always
  leaves the pot at least 1.
- **The fear deck is gone.** The seesaw alone says whether HALCYON helps or bites.
- **Everybody chooses at once** where nobody learns anything from the order: the votes, who goes where, building and choosing a side.
- **Trading.** 2 offers a leader a round, no lending and no promises. A bot says yes when it gains, judged only on what everybody can
  see. The screen says how likely a yes is, and why.
- **Private deals.** One a round, HALCYON's or a rebel's. Each moves the seesaw 1, and 1 in 3 is found out.
- **Greed:** half a step farther from every voter for each time. Enough to turn a close vote, not a safe one.
- **Bots:** the planet sympathiser won 33% with the new rules, so she wants finds and Recycling a little less.
- **Games in progress from version 19 cannot go on;** the title screen says so.

## Packs stay put, fewer numbers, dice that add up (2026-12-24, version 21)

Andy: "If a trip fails because the Mission Czar moved its supplies, it's his fault, not the Supply Czar's -- mission czar can't move
supplies. If he chooses to run an unsupplied mission, it's on him." And: "run an eye on the CEO game to make sure I'm seeing less
numbers (unless I want to) and more of the actual game. And I don't get what the dice rolls mean. Most of the time what I roll
doesn't match what the score is and I don't know why... have a button that shows the math there too."

- **A mistake of mine in version 20.** "The mission czar can override" was built as moving the packs. It meant sending a trip
  without them. The Mission Czar can no longer touch packs, and a trip with none that fails is always theirs.
- **Another one.** The entry above says 3 trips, was 4, and so did the game's own words, but the rule still allowed 4. It is 3 now,
  and a check compares the words with the rule.
- **No packs anywhere:** the Mission Czar may send no trips. Otherwise at least one, as before.
- **Numbers are off at the start.** The 123 button (or the menu) shows them all, and the choice is kept. Off: the pot is bars that
  fill and turn yellow or red, chances are words (Safe, Likely, Even, Unlikely, Too weak), a trip says how many people it needs, small
  amounts are pictures (+3 food is three leaves), the Volcano says who leads each colour. Kept: prices, your own metal, the round,
  your place, and the words on the cards.
- **More of the game:** on a computer the planet fills the middle while you vote, supply and announce; your grid is back when you
  send people and build.
- **Dice.** Each die shows its own face. Below it one sum that adds up: dice, plus people, minus hungry, plus or minus how they got
  along, equals the score, next to what it needed. Before, the extras were dots on the dice, and hunger hid them. The math button in
  the report shows every person: the die, skill, right job, buildings, nature, hunger.
- **Choosing at once is now checked.** Andy: "it was made with the rule in place and I still had to ask for it." The rule (Dec 4,
  2026) was a late step that nothing enforced, and it was skipped here. `tests/waiting.js` now counts it and fails below 3 in 4.

**Found by the fresh-eyes playtest, fixed before release:**
- HALCYON can send a trip by itself, with no packs. When that failed, the report blamed the Supply Czar for "keeping packs back". Nobody announced it, so it is now nobody's fault, and nobody likes the Supply Czar less for it.
- "Keeps the seat" now says why: how many of the Mission Czar's own trips failed, and that HALCYON's trip does not count.
- What a prize gives is worked out again for each trip. Before, the second trip's prizes could show the first trip's gains.
- The packs set out before you choose never go over what your adviser calls safe.
- A Civilian can go on a trip at once; the text said they could not.
- The dice box stays inside the map and goes away when a new round starts.

## Seats as a table, sides on the picture (2026-12-24, version 22)
Andy: "these could use more clarity. not more words"; "a table that shows the rankings of each person for each seat and make it clear
what they need to do to get it"; "the NOT phrases are telling me who is disqualified, not why it ultimately went to the person it went
to"; "not sure what the steps away means... better with a visual"; "if two are on the dotted line, does it go to the one closest or
farthest from the middle?"
- **A mistake of mine.** The suggestion box had already asked for "exactly how the czars get promoted, what the standings are, how they
  lose their seat". It got sentences, not the standings. `tests/regress-seats.js` fails without the table.
- **Each seat has a table:** all four leaders in line, the two colours that shut people out (or let them in), and the seats they hold.
  A tie-breaker's column shows only when there is a tie to break. The rule that fills the seat makes the table, so they cannot differ.
- **What to do** is three lines: fit, be first in line, and when the seat opens. The amounts are tried out on a copy, so they are
  exactly enough; before, a tie could leave you 1 short.
- **When you gain a seat** you see the table it was decided by, with the deciding number boxed.
- **All seats** is one table: every leader's place for every seat, or what they still need.
- **A second mistake found:** the page said a Czar loses the seat only in a crisis. They also lose it when they stop fitting it. It says so now.
- **"The lowest score" was wrong.** The last tie-breaker is the least standing in all, not points. It says that, and names the seat order.
- **Who leads a side** is on the compass: names at its ends, a line to each leader, the part of the quarter only they reach lit up.
  On the dashed line itself, the one further from the middle now leads (it was whoever came first in the seat order).
- **Leading a side changes nothing in the vote.** The game never said so; Why? says it now. Whether it should count is Andy's call.
- **Your own people's votes** show two bars, the shorter one closer, in place of steps.
Same games as before: only the screen and that one tie changed.
**Found by the fresh-eyes playtest, fixed before release:**
- "2nd in line: undefined" for a leader who had just lost the seat. The place in line is now worked out as if the wait were over.
- Badges pushed apart to be readable could land in another quarter. Lines now start where the leader truly stands, with a dot there.
- Two leaders level on a colour: both are marked tied, and the order drawn at the start, which decides it, is shown.
- Losing a seat opened two sheets, the second with the winner's reason. It is one now.
- "Closer" was wrong when two leaders stood equally far; it says HALCYON broke the tie.
- Buttons stay in reach when a sheet is long. The count says how votes are given, and that the shorter bar is closer.

## People run for President, not leaders (2026-12-24, version 22)
Andy: "the players should not be the one running for president... looking at our people and putting up our best blue, red, green, whatever";
"I don't want you picking who's running for red. I want to be picking who's running for red. I might pick a more moderate to try to go
across, or a more zealot"; "start with the 16 candidates... top 8... bottom 4... bottom 2... we could show the results"; "we're only
allowed to be mean to people if they are the farthest away from us".
- **You pick who runs**, one of your people for each side you have somebody on. Any of them, moderate or zealot. A side you have nobody on has nobody.
- **The knockout** is shown as steps, the lowest first, with the votes each got. Both finalists can be one leader's; the map shows who voted for which.
- **The screen does not say who would win.** An early build did, and then there was nothing to decide. It shows how many voters stand near.
- **The winner's own side rules**, and the leader they live with does the President's jobs.
- **A leader's own spot** decides whom they may hurt (never the closest leader) and who gets a tied Czar seat (the closest to the President).
  This replaces the hidden "who the President likes". Two leaders to hit means exactly the two farthest, so nobody is asked.
- **Your own side** (Andy, same day: "I also can't make negative effects on people who have the same faction as I do... I guess I can hurt them,
  but it's going to push them away, even if they were zealots. That would flip someone"). When a Mission Czar picks who is hurt, people of
  other sides come first in the list; their own side can be picked, at that price, and the button says so. The person's two opposite beliefs
  swap places. The Volcano picks its own victims, so it spares that side while there is anybody else.
- **Top 3 reactions** (Andy, same day: "if there are other people on the mission who would move, mention them too? Maybe the top 3 reactions?"):
  each accident choice lists who turns on you, whose leader likes you less, and who else would move, worked out by playing the choice ahead.
  People on the trip feel sorry before people at home now; it was whoever held their side least. Nobody unread is named.
- **Who leads each side** is gone from the election sheet and the rules: it decided nothing, and people run now.
- **A Czar seat's reason** was reworded on the sheet you see when you gain it. `regress-tell-why.js` caught that it no longer matched the reason
  given at the time. The sheet now shows that reason itself, so they cannot differ.
- **The first-time-player check** found, and this fixes: guesses at the next vote told as facts (gone; the Seats box says a vote comes first, and
  the last real vote can be looked back at); the winner given away in the headline while the count still ran (the winner comes last now); no
  word on why your own people lost (each is listed: how far, how many votes short, who stood closest); and a poor first pick (it is the one
  with the most voters near now).
- **Tests changed:** checks of leaders standing for election and of "who the President likes" now check people running and nearness.
- **Watching** (Andy, same day: "I want a way for people to be able to join a room as an observer (even games in progress)"): Watch, next to Join,
  or the link from the game's menu (`?room=CODE&watch=1`), before or after the start, full room or not. A watcher reads the room and writes only
  their name (`d.watch`, 12 at most), so nothing on the server changed. They look at any one leader's colony and switch with a tap. Hands,
  choices being made, secret goals and unread people stay hidden until the end, so a friend who watches can't tip a player off by accident.
  Hiding is on the screen only, as for players. The players see who came to watch. Games in progress are not listed: that needs a change to
  the shared database list, which is the owner's call. Checked by `tests/regress-watch.js`.
- **Walk softly** still means never: when both of the leaders far enough away have that tech, the Volcano's dirty air lands on nobody. The first
  build of this version handed it to them anyway; `regress-scientists.js` caught it, and now checks bites that land by themselves too.
- **Balance:** 1,000 games by bots on the final rules. Wins: green leader 272, smug 256, loyal 245, baron 227. (Before the last two rules, 2,000
  games had green at 28% and smug at 23%.) Sides that ruled after 5,000 votes: Zenith 29%, Dusk 25%, Forge 23%, Verdant 22%. Zealots are 37% of
  those who run and 47% of those who win; both finalists come from one colony in 25% of votes; the same leader has the President twice running
  in 4%; whoever has the President most often wins the game 25% of the time, so it is no shortcut.

## What a judge of the pictures found (2026-12-25)
Step 5 of the 15 steps: somebody who did not build the game judged pictures of it. Phone 6 out of 10, computer 7, and 20 faults. Andy plays mostly on
a phone, and handed the design calls on this game over. Display, layout and wording only: no rule, balance, bot or engine change.
`tests/regress-looks.js` reaches each screen by the rules alone, so it can show the old and the new game at the same moment. It failed on the old one.
- **Your own colony is always there on a phone.** It is first in the row of colonies, outlined; beside the seesaw in the card vote; and big under a
  short list of choices, where the screen was empty. Tap it to see it bigger. A watcher sees the leader's name on it instead of "You".
- **Building on a phone:** the strips above the board share one line, so the choices get over 40% of the screen. What you picked is named next to
  "Build", its card opens at the top, and Rotate, Put back and Done stay under the list. The price: the board's squares are a little smaller, and
  the seesaw and the name of the mood step aside while the board is up (the face and what HALCYON will do stay).
- **New land first:** the rule is as it was, but the line at the top now says to tap the striped plots, and Done is grey and says why. It still answers a tap.
- **The election keeps its secret.** Behind the sheets the screen says "The votes are being counted" until you close the count. The winner now stands
  at the top of that sheet in large type, but only shows when the count is done. The maps and sums are under "Check every vote".
- **Tiles on a phone:** the picture, one number, small pips for the crew (full badges while you send people), and the name when the tile is wide enough.
  A dark building is dimmed with a cross in the corner. Its second number (dirty air) and its power use are on the card you get when you tap it.
- **One message at a time**, on its own line under the board. On your move on a phone it takes the place of the heading for a moment.
  HALCYON's remarks no longer pop up during your move on a phone; the last one is on the mood sheet. The dice stand above the map, and the names of the places move aside.
- **Buttons that finish a step** stand under the list and never on it, on both screens.
- **People** who share their first letters get as many letters as it takes to tell them apart (three or more), and dots on the compass step aside.
- **The colour you played last** has a tick in the Volcano. A box with more in it than it shows says so.
- **Watching:** when the leader you watch wins or loses a seat you get the line about it, not the sheet that says "You are ...". `regress-watch.js` failed on this
  now and then, on the old game too, as its rooms are random.
- **A second judge, the same day** (phone 7, computer 7) looked at those fixes. Checks 21 to 30 in the same test:
  - While the cards everybody played are shown (about 3 seconds) the screen says so and that your next vote is coming, not "your move".
  - The Volcano strip with numbers on, on a phone: both colours of a likely pair with its chance, and the four colours in two rows. The face steps aside there.
  - Pods: a line above "Wake them" names who wakes and as what. "Change jobs" on it goes to the jobs.
  - A list with more below says "more" at its bottom edge, on both screens.
  - On a phone the note about a plot (its corner, its dirty air) heads the building's card, not the board. Titles wrap instead of being cut. "Saved" is a small tick on the menu button.
  - "Free" means one thing: those neither on a trip, in a building nor learning. Last round's workers stay at their building, so they are not free.
  - What the blamed leader pays is said once: the engine takes it once.
  - On the screen where you pick who the Volcano hits, the event has the name of the bite (Frost), not of the pair (Brownout). The table of pairs shows both.
  - Water is always the drop. "Leans to on our own" now reads "Leans our own way".
- **Left as they are, and why:** numbers stay off until you ask (Andy's call, version 21); the opening page (Andy put changes to it on hold); the number of
  sheets before round 1 (each tells one thing the player has to know, and joining them is a change to how the game is taught).

## Bigger text on a computer (Andy, 2026-12-25: "do the bigger text on the computer for cryo")
Version 24. Two picture judges had held the computer at 7 out of 10 for its small text. Display only: no rule, balance, bot or engine change, and a phone is as it was.
- **What was wrong:** at 1280x800 most words in the build panel were under 12px. On a bigger screen nothing grew: at 1920x1080 the same small words, a small board and empty space.
- **No word under 13px** on a computer (`--tx` in index.html). Side panels are wider, out of the empty space beside the board.
- **The screen grows with the window** (`--z`, set by `fitZoom` in ui.js): 1280x800 is the base, never smaller, at most twice as big. At 1920x1080 everything is 1.35 times as big.
- **A short window** (a laptop with the browser's bars): the board gets smaller so all of it can be seen; its top and bottom used to be cut off. The choices run down to the bottom of the window beside the crew, and the rivals' farms are drawn smaller.
- Small buildings: the picture stands in the lower corner, off the name, and both numbers are whole.
- `tests/regress-text.js` failed first, and checks five window sizes: words, the board, dragging, the map, pop-ups.
- A second judge gave the computer 8 out of 10 (it was 7). Fixed from that list: the words on a pod card were wider than the card, and on a short window the leaders you can hit and "Learn a job" were out of view.
- Short messages stand above the board, between its title and the Map button; on a short window they stand at the top of the choices for a moment. The bigger board had taken their place, so they lay on it: `tests/regress-looks.js` found that in the full run, and `tests/regress-text.js` now checks it at every size.
- Crew cards are a little wider: with the bigger words the name of the building somebody works in was cut on six of them. `tests/regress-people.js` met one by chance; `tests/regress-text.js` now tries every building.
