# Chicken Math: design calls

The game was rebuilt in December 2026 around one picture: a small chicken farm on a lot beside a field, seen from
above, where you know every bird. Below is each design call and the reason for it. All numbers live at the top
of `engine.js`, so each can be changed in one place.

## The lot

| Call | Why |
|---|---|
| Every farm is a grid 6 tiles wide and 6 deep. The road runs along the bottom and an open field along the top. | The lot has to fill a phone screen with tiles big enough to tap and to show birds in, and it has to run out. Space is the limit you can see, next to money. |
| A back strip of 2 more rows costs $50 | It gives a farm that has filled its lot somewhere to go, at a price that competes with a coop and its runs. (Open question: nobody buys it, see below.) |
| A coop holds 2 birds, and each run joined to it adds 2, up to 4 runs | Room is what you built, tile by tile. At 4 a run the lot never got tight in play, so it is 2. A full home (coop and 4 runs) holds 10 birds and takes 5 tiles. |
| Runs must touch their coop or one of its runs | The shape of a home matters, and runs compete with fences, gardens and the shed for the same tiles. |
| Garden: feeds 6 birds of the coop next to it (not in Winter). Feed shed: holds 8 bags. Coops hold 2 bags each. | Placement matters: buildings help the coop they touch, and feed storage has to go somewhere on the lot. |
| Brooder (10 chicks) and incubator (10 eggs) are buildings on the lot | Hatching and raising chicks takes room you can see, not a menu. |
| Crowded homes lay half and lose a heart. Badly crowded homes lose a bird in the crush. | Overcrowding has to hurt, and the bird lost has a name. Chicks leaving a full brooder make the pinch happen without warning, so advice warns a season ahead. |
| Every invisible system was cut or put on the lot: danger tokens, flock ages and spare pens are gone | If you can't see it on the lot or on a bird, you can't care about it. |

## Predators you can see coming

| Call | Why |
|---|---|
| Fox, raccoon, possum and snake come in on the ground, from the field (raccoons and possums also from the road), down one column. Hawks and owls drop on runs without netting. (Dec 21: now from four sides, with the way in hidden; see "Predators from four sides" below.) | A column is a simple rule you can read on the grid, and it makes where you put fences and traps the defence decision. |
| A threats list shows each danger, how far off it is (tonight, next season, by season) and what stops it | You plan for something you can see coming. Every row names its fix. |
| Tonight's ground threats are drawn on the lot: a dashed path down their column to the first thing they reach, labelled FENCED, TRAP SET, LOCKED, SAFE or OPEN! in green or red. (Dec 21: now a mark on every way in from tonight's side, red or green.) Sky threats circle over the field. | The forecast becomes a picture. `wouldMeet` works out the result with no dice, so the label never lies, except for the fox's dig, which is shown as "FENCE 5/6". |
| A fox digs under a fence on a 6 | Careful farms never lost a bird, so losses never got personal. One chance in six keeps the fence worth building but not a guarantee. A trap is the sure answer. |
| A predator that gets a meal makes a den (at most 1) and comes back down the same column (Dec 21: the same way in, from the same side) | Losses repeat if you don't fix them, and you know exactly where to put the fix. |
| A rooster may fight a predator off, and the news says so by name | It gives the rooster a job and a moment. |

## Every bird is someone

| Call | Why |
|---|---|
| Every bird has a name, a breed, a look (comb, markings, colour), one or two quirks, hearts, a mother and father, a life log and a ribbon shelf | Every loss or gain should be personal. The card answers "who is she?" |
| Names never repeat on a farm, not even after a bird dies, and you can rename any bird | A new Pepper would cheapen the first one. |
| Quirks: bossy, broody, escape artist, early riser, show-off, timid. Each does one visible thing. | Quirks give birds personality and make the news about someone. Each changes play a little, so you notice it. |
| Hearts 0 to 5. A fed, roomy coop brings a bird up to 3. Above 3 takes petting: up to 3 pets a season (a timid bird counts double). Hearts raise laying and fair scores. | A bond you build by choosing whom to spend time with. Capped at 3 a season so it is a choice, not a chore for everyone. |
| Chicks take looks and a quirk from their mother and father, and the card shows the family tree | Bloodlines: you watch Bramble's daughter grow up and win. |
| Each bird is drawn on the lot in its own home, in its own colours | You see who is where. The side list on desktop names every bird by home. |

## Losses and old age

| Call | Why |
|---|---|
| A lost bird leaves a grave on the lot with her name and how she died. The end screen lists them "In memory". | Losses should stay visible. |
| The morning after a loss the flock is "quiet today, they miss X". Birds that shared her home lose a heart, unless an old pet hen lives with them. | Mourning makes a loss cost something beyond the bird. |
| The morning report shows the birds lost with their portraits, the good news (eggs, top layer, fights won), the chicks born by name, and the mood of the flock | The morning is when you find out what happened to whom. |
| A hen stops laying at 12 seasons. You choose: keep her as a pet (she eats but calms the coop and stops bossing), sell her, or process her. | The old-hen dilemma: sentiment against the books, every time. |
| Pet hens die of old age (a 1 on a die from 16 seasons) | A pet is not forever, and her grave says she lived a long life. |

## The season

| Call | Why |
|---|---|
| Each season: work the lot (build, move, pet), take one trip off the lot (the market, or the county fair in Summer), then pay the bills and the night comes | Market and fair are trips away from the lot, as asked. One trip a season keeps the choice sharp. |
| Bills are a list you can skip line by line, and each line says who pays if you skip it: feed from the neighbour (named birds starve), vet for a named bird, bedding per coop, and the land payment (owed, with a late fee) | A skipped bill lands on named birds. You see whose hunger you are choosing. |
| The fair is in the day, before the night. Three classes (best hen, best rooster, best young bird) and Best in Show. Each entry gets a judge's comment. | Judging before the night means a chick hatched that night can't win. The comments make the show about the bird. |
| Ribbons go on the bird's shelf and on her coop on the lot | Wins stay visible. |
| Seasons change the lot: blossom in Spring, long grass in Summer, leaves in Fall, snow in Winter | The year should feel like it passes on the land you farm. |
| The night plays out on the lot: predators walk in from their side, stop at a fence or get in, birds are taken by name | Watching it happen is what makes it personal. The screen shows the night before the new season, and the morning card waits for a tap. |

## The economy

| Call | Why |
|---|---|
| Start: $70, 2 bags of feed, 36 fresh eggs, a coop with three runs, 6 red hens and a rooster | Enough to build a little and buy a few birds in the first Spring, and a lot that is already a third used. |
| Eggs: $6, $6, $7, $8 a dozen by season. The stall takes 14 dozen a farm a season at full price, then $2. | Laying more than you can sell doesn't pay, so you can't just fill the lot with layers. 14 is where careful farms grow but don't run away. |
| Bills: land $5, bedding $1 a coop, vet $4, feed $6 a bag (neighbour's feed $8 when you run short) | Small sums you can still miss. Feed is the big one. |
| Prizes: 1st $20, 2nd $8, Best in Show $10 | The fair pays enough to be worth a trip in place of market. |
| Winner: the farm worth most at the end: cash, birds at market price, half what the buildings cost, less what is owed | Growing a good flock counts, not just cash, so nobody sells out the flock in the last season. |
| A careless farm can go broke, and a careful one rarely does | Measured over 300 seeded games: careless farms end at about −$6; careful bot farms broke 7 times in 900. |

## Rivals

| Call | Why |
|---|---|
| 1 player against 1 to 3 bot farms, each with a style: grower, guard or showman | The fair and the market stall need rivals. A style gives each a lean you can read. |
| Bots act one step at a time and never see the dice ahead | Tested: the bots' choices don't change when the hidden dice do. |
| Bots keep room for chicks before buying birds, and keep $4 to $6 over a building's price | Without this the bots crowded themselves and lost birds every season. |

## Open questions

- The showman bot wins only 17% of games (grower 52%, guard 32%). The fair may not pay enough to make showing a strategy on its own.
- Nobody buys the back strip, bots or me. Either it needs to be cheaper or the lot needs to fill faster.
- Every starting hen retires in year 2. The keep, sell or process choice is good once and repetitive six times running. Staggering the starting ages would help.
- Flock size against knowing every bird: by year 3 a flock is about 16 birds and most of the red hens look alike. I knew 5 or 6 by name. A smaller cap or stronger looks may be needed.
- Petting 3 birds a season through their cards is busywork once the bonds are built.


## Starting flock (Dec 21, 2026)
The six starting hens are a mix of breeds (3 Red, 2 Barred Rock, 1 Silkie) and ages (2 to 8 seasons). Before, all six were Red hens of nearly the same age: they looked alike and all stopped laying in the same year, so the keep, sell or process choice came six times in a row. Now each hen is easier to tell apart, and retirements arrive one at a time. Sims: careful farms going broke rose from about 1% to about 2%, still rare.

## Fertile eggs, crosses and the real mother (Dec 21, 2026)
Andy: "[fertile eggs] should be worth more, and if we are tracking family tree, a different rooster breed from hen breed would give a different fertilized egg." Built red first: `tests/regress-fertile-eggs.js` failed on the old game (every chick took its father's breed; a broody hen was recorded as the mother of eggs another hen laid; the incubator credited every chick to the coop's best-scoring hen; no way to sell hatching eggs), then passed.

| Call | Why |
|---|---|
| Fertile eggs are batches that remember the hen who laid them and the rooster who fathered them (and their parents, for the tree). Plain eggs stay a count. Both spoil overnight. | Each chick ends up with its real mother and father. |
| The father of a coop's eggs is its best grown rooster (show score, then the oldest bird). The coop card and the rooster's card say so. | A coop with two roosters still has one clear father; it is the bird you would pick for the fair. |
| Same pure breed: that breed. Red × Barred: Sex-link (lays 13, show 1). Red × Silkie: Red Silkie cross (8, 2). Barred × Silkie: Barred Silkie cross (7, 2). A cross or mix parent: Barnyard mix (9, 0). Either way round. | As asked. My call: two crosses of the same kind (Sex-link × Sex-link) also give a Barnyard mix, because hybrids don't breed true, and "anything with a cross parent" reads that way. |
| Crosses sell as birds for a little less than the pure breeds they come from (Sex-link hen $7, rooster $4; Silkie crosses $7–8; Barnyard mix $5, rooster $4) and are never stocked at market. | A Sex-link is the best layer but nobody shows one; a mix is worth the least. Keeping crosses out of the market makes them something you breed. |
| Crosses look like both parents: a Sex-link is red with its Barred parent's bars and a pale neck; the Silkie crosses have the Silkie's fluff in the other parent's colours; a Barnyard mix is patched. | You can tell a cross on the lot without opening a card. |
| A broody hen hatching another hen's eggs is the foster mother (`fam.fo`): "Raised by Bea" on the card and the tree, "hatched here to Alice and Rex, raised by Bea" in the story. Chicks stay with the hen that hatched them. | The tree is true, and the foster mother still gets her moment. |
| Hatching eggs: a dozen of one kind (by the chicks they hatch into) at Red $10, Barred $12, Silkie $18, Sex-link $11, Silkie crosses $9; Barnyard mix sells only to eat. 2 dozen a farm a season, then they sell at the eating price. | As asked. The 2 dozen is per farm (not shared between farms like eating eggs), so a rival can't use up your share. |
| Selling eating eggs takes plain eggs first, then the fertile eggs worth least for hatching. | So "Sell all" never throws away your Silkie eggs at $6 before you see the hatching stall. |
| The player picks which lot of eggs a broody hen or the incubator gets ("Sex-link chicks: 12 Barred × Red eggs from coop A, laid by Dottie and Goldie, father Bruno"), with a picture of the grown bird. Without a lot (old tests, bots that don't care) the biggest lots go first. | You choose the chicks before committing. |
| A nest gets one egg from each hen in turn, so a clutch from a lot has every hen's eggs. | Chicks of one clutch are half-siblings, which makes a better family tree. |
| The 36 starting eggs come from the starting hens and the Red rooster: 21 Red, 12 Barred × Red (Sex-link) and 3 Silkie × Red. | Crosses show up from the first season, and a full dozen of Sex-link eggs is ready to sell or hatch. |
| Bots sell up to their 2 dozen hatching eggs while they pay more than eating eggs (dearest first), keep the rest for broody hens, and hatch the lot that suits them: growers want layers (Sex-link), showmen show birds (Silkie), guards a balance. No randomness, and nothing hidden is read. | They play the new rule like a farmer would; no-peek still passes. |
| Saves are version 4; a version 3 save is refused with the "old version" message. | The egg state changed shape. |
| Toasts show one at a time (the newest). | Brief 12: one message at a time. Building two things in a row stacked two toasts over the card. |

Balance (1000 sims, 3 years): average farm worth went from $279 to about $393, careful farms broke 57 of 2999 → 9 of 2999, eggs laid per farm 766 → 949, birds at the end 12 → 17. Hatching eggs add about $8–12 a season per farm and the Sex-link is the best layer, so the whole economy is richer. Grower wins 52% (same), guard 31 → 37%, showman 17 → 11%. If this is too generous, the lever is `HATCH_DZ` (1 dozen a season) or the prices in `HATCH_P`.

## Roosters are written as roosters (Dec 21, 2026)
Andy, from Bruno's card: a rooster was "Bossy ... unless she is content", with "Eggs in her life" and "Laying this season". Red first: `tests/regress-rooster-words.js` plays seeded games and reads every news line, life story, bird card, sell and process sheet, memorial card, flock row and fair result, and fails on a rooster called she/her/hen or given eggs, laying, broody or sitting, and on a hen called he/him/his. On the old game it caught: the bird card (egg lines; Bossy, Timid, Escape artist, Early riser and Broody quirk text), the flock list ("Broody" on a rooster), the news (a sick rooster "off her feed. She needs the vet", a bossy rooster "Time with her", an escaped rooster "pleased with herself") and the fair ("A sound, honest working hen" for a Red rooster; "The judge can't take her eyes off him", which read as if he were the judge's).

| Call | Why |
|---|---|
| Each quirk has his words: Bossy and Escape artist with he/himself, Timid "Jumps at shadows. Petting him counts double", Early riser "His daughters may take after him and lay 2 extra eggs a season", and Broody becomes "Family man" (his daughters may take after his side). | The rule is the same; a rooster's only egg-related effect is what his chicks inherit. |
| A rooster's card shows what he does: which coop's eggs he fathers and what his chicks will be, how many chicks he has fathered, and that foxes and raccoons take one bird fewer from his coop. No egg lines for roosters, cockerels or chicks. | What a rooster is for should be on his card. |
| A hen's card adds "Her eggs: fertile, by Bruno: Sex-link chicks" (or plain) and how many chicks came from her eggs or she raised for others. | Ties the egg work to the bird. |
| The judge "can't look away from him"; a rooster with nothing else to say gets "A fine, upstanding rooster." Chicks' cards say "Its story". | |

## The graveyard under the old apple tree (Dec 21, 2026)
Andy: "can we setup a mini graveyard for the chickens lost? and their stories?" Before this a farm kept the last 12 lost birds (the oldest fell off), each as a line of numbers; her life story, family and who missed her were thrown away at death; the little markers on the tile where she died sat under the tile's tap area, so a real tap opened the tile, not her; and opening her by name said "Mabel is gone." Red first: `tests/regress-graveyard.js` starves a 20-bird coop until more than 12 die and checks every grave, then taps the headstones on a phone and a desktop.

| Call | Why |
|---|---|
| The graveyard is a strip beyond the field, at the top of the lot: an old apple tree, a low picket fence and a row of small headstones, each with the bird's initial. It appears with the first loss; until then the lot is as it was. | It takes no building square and changes nothing in play (the sims are unchanged). At the top it is on screen as soon as the lot is, on a phone too. Appearing with the first loss makes that moment visible without a graveyard waiting from day one. |
| One stone per lost bird, oldest first; the newest has fresh flowers. Up to 14 a row and 3 rows; past 42 the oldest share one "+N" stone and all of them are in the list. Each stone is a 20×26 tap target. | Every bird has her own stone you can tap; a careless farm (about 15 losses in a game) still fits in one or two rows. |
| Tap a stone: her story. Tap the tree (or "Everyone under the apple tree"): the list of everyone, newest first. The flock page's "In memory" rows, the morning's "We lost" rows and the end screen's list open the same story. | One story card, reachable from wherever her name shows. |
| The story: her portrait (faded a little), "In memory of Mabel", breed, sex and age, where she came from, her quirks; a line for her headstone; when and how she died; who missed her; eggs laid, ribbons, her hearts at the end; mother, father, foster mother, her chicks and the chicks she raised; her life log. | As asked. Every name of a bird we know is a link: to her card if she is alive, to her story if she is not (with a small candle). The living bird's card now links its family the same way. |
| The headstone line is built from her own record, at most three short sentences, in this order: fair (Best in Show, 1st, ribbons), eggs laid (hens), "Mother of Pip and Clover" / "Father of ...", "Raised Fern as her own", "Stood up to a fox to save the coop" (a rooster who fought one off), "She adored you" (4 hearts or "became your friend"), "Kept the coop calm in her old age" (a pet), surviving a predator, pulling through an illness, then a line from a quirk ("Always up before the sun", "Bossy to the end", "A born mother"), then where she came from. | True lines, not filler; the fair and her chicks are what a player remembers. |
| How she died is said gently: "was taken by a fox", "went hungry when the feed ran out" (the record still says "starved"), "was lost in a crowded coop", "slipped away in the cold snap", "died of an illness", "died of old age". The morning's "We lost" uses the same words. | Bittersweet, never grim. |
| A grave keeps: her quirks, hearts, ribbons, family (`fam`), her life log, the names of her chicks (`kids`) and of the chicks she raised (`raised`), who missed her (`miss`), or the old pet who kept the coop calm (`calm`). Chicks hatched after she died (from eggs she laid) are found when the card opens. | The story has to survive the bird. Nothing in play reads a grave. |
| Every lost named bird is kept. Past 40 graves on a farm, the oldest keep the first line and last two lines of their story ("3 older lines faded"). | Trim the stories, not the birds. A grave with its story is about half a kilobyte; bots lose about one bird a game, so a save grows by a few kilobytes at most. |
| Graves from older saves (no story fields) still open: whatever they have, and "Her story from before was not written down." | Old saves still load. |
| The markers on the tile where a bird died are gone. | They couldn't be tapped, and with every bird kept they would cover the lot. |
| Birds sold or processed are not in the graveyard; opening one by name says "That bird has left the farm." | They weren't lost. |
| How to play has a line about the apple tree, and the morning after a loss says where she rests and to tap her name. | |

## The first expansion: chick school, four breeds, ducks, the market stall (Dec 21, 2026)
Andy: "I think we need to imagine new ways to expand it (maybe other animals, equipment to buy, things only sold at the
market, etc)? also, more breeds would be great. I think we only have 3 right now...and most of my chicks come out as
roosters. Do we still have the chick training facility?" Four parts, each red first: a failing test committed alone
(`tests/regress-chick-school.js`, `regress-new-breeds.js`, `regress-ducks.js`, `regress-market-stall.js`), then the
build until it passed.

### Chick school

| Call | Why |
|---|---|
| A lot building ($20), not a menu. On a chick's card, the brooder's card and the school's own card: vent-sex ($1), vaccinate ($1), and once sexed a lesson ($2). | It comes back as the "training facility" Andy remembered, and it has to earn its square. |
| Vent-sexing tells you now, at an honest 50/50. It never changes the odds. | "Most of my chicks come out as roosters" was bad luck (and the start rooster's chicks): the fix is knowing early and having good things to do with cockerels, not loading the dice. |
| A pullet's lesson makes her Motherly (broody twice as often). A cockerel's makes him a Guard: foxes and raccoons take 2 fewer from his coop (a plain rooster 1), and he keeps the peace with a second rooster. | Two real jobs for extra roosters. The guard quirk is taught, never inherited. |
| Vaccinated chicks never fall ill. | A cheap, visible insurance. |
| Sex-link chicks show their sex at hatch (pullets red, cockerels pale), free. | That is what a sex-link is for. |
| At market a known pullet chick sells for $3, a known cockerel chick $2, an unknown chick as before. The swap meet (below) takes roosters too. | Ways to handle extra roosters: sell young, keep one as a guard, swap him. |
| Chick school takes chicks only, not ducklings. | Lessons are about chickens; keeps the duck rules simple. |

### Four new breeds and egg colours

| Call | Why |
|---|---|
| White Leghorn: lays 14, white eggs, flighty (gets out of runs without netting now and then). Easter Egger: 10, blue eggs, muffs and beard. Copper Marans: 8, dark chocolate eggs, feathered legs, sold only by the travelling trader. Buff Orpington: 9, big (eats 1½ shares), calm (shrugs off a bossy hen), often broody, a good mother (eggs under her hatch on a 2+). | Each has one thing it is for, visible in its art and card. |
| An Easter Egger with a Red, Barred, Marans or Orpington hatches an Olive Egger (olive eggs). Other new pairs hatch Barnyard mix. `crossOf` is total and symmetric. | One new cross that teaches "blue × brown = olive"; the rest stay simple. |
| Blue and olive eggs sell for the eating price + $4 a dozen, chocolate + $5, a rainbow dozen (3 each of 4 colours) + $8; 2 colour dozens a season per farm, then the eating price. The market shows each price as a sum: "$6 + $4 = $10". | The arithmetic is the game's name; the cap keeps colour eggs a bonus, not a money machine. |
| Each breed has its own colours, comb, muffs, feathered legs or size in portraits and on the lot; eggs are drawn in their colour (chocolate speckled). | You should tell a Marans from an Orpington at a glance. |

### Ducks

| Call | Why |
|---|---|
| A pond ($15) holds 4 Pekin ducks. The market sells laying ducks, drakes and ducklings. Ducks live only at a pond, chickens never. | A second animal with its own home, small enough to fit on the lot. |
| Duck eggs sell for the eating price + $4 a dozen, 2 dozen a season (tuned down from + $5 and 3 dozen, see balance). | Worth having, not a replacement for hens. |
| The pond needs clean water: a $2 bill each season. Skip it and the pond turns to mud (drawn brown), its ducks lose a heart and may fall ill, until you pay. | "Messy fun cost": ducks are a chore you can see. |
| Foxes love ducks: a fox whose way in reaches the pond takes some. Hawks and owls never take a duck, snakes never a grown duck. | Their own predator story, using the same forecast and fences. |
| A drake makes duck eggs fertile; no hen will sit on them, so they hatch only in the incubator, and take 2 nights. Ducklings grow up in the brooder and move to the pond (or go to a neighbour if it is full). Ducks never cross with chickens. | Slower and different from chicks; keeps broody hens for chickens. |
| Ducks have names, quirks in pond words ("Quacks before dawn"), stories and graves like everyone else; a drake is "he". Ducks are not shown at the fair. | Every bird is someone. |

### The special stall at market

| Call | Why |
|---|---|
| Each season one special stall: the travelling trader (Marans pullets, $14, and boxes of 6 Marans or Easter Egger hatching eggs, $8, to set that night), chick days (Spring and Summer: sexed pullet chicks, $2 more than plain), the swap meet (a spare rooster for a pullet of the day's breed), the feed mill (feed $5 a bag instead of $6, and a $8 sack of heritage grain: that night each hen who lays lays 2 more eggs), the show-grooming kit (Spring and Summer: $4, +1 show score until the fair). | Things only sold at market, and a reason to look every trip. |
| Never the same stall two seasons running. The market's front page names today's stall before you drive. | Worth checking, and you can plan the trip. |
| One stall for every farm with one stock: what a rival buys, you can't. | Rivals see the same stall; it is a small race. |
| Bots use it: they swap spare roosters, buy mill feed and grain when enough hens lay, Marans pullets and chick-day pullets when they have room and money, and showmen groom their fair birds. | The rivals should play the same game you do. |
| Old saves (no stall) load and play; the next dawn sets one up. | Old saves still load. |

### Test corrections after the red commits
Only one: `regress-market-stall.js` set up its farm with 2 bags of feed and room to store 2, so the mill test could
never buy feed. The farm now gets a feed shed, as the ducks test's farm does. The expectation (mill feed costs less than
a usual bag) is unchanged.

### Two word fixes found by the rooster-words test
A chick with the Escape artist quirk could get out of a run and be "very pleased with herself", then grow into a
cockerel: chicks now stay close and only grown birds escape. The trip summary listed a swap-meet pullet by name right
after "1 barred rooster"; it now says "a Barred pullet from the swap meet" and the news names her in her own sentence.

### Balance (300 all-bot games, 3 years)
Before: average worth $390 (10th $234, 90th $535), careful farms broke 5 of 900, showman wins 11%, guard 40%, grower
52%. After the four parts and tuning: average $411 (10th $250, 90th $576), broke 2 of 900, showman 17%, guard 35%,
grower 50%. Before tuning it was $425: duck eggs went from + $5 to + $4 and 3 to 2 dozen a season, the trader's pullet
$12 to $14 and heritage grain $6 to $8. The game is about 5% richer with the new options, and the showman (who now
grooms and keeps Orpingtons) wins more often, which evens the styles.

## Motherly hens, smarter bots, and the market's birds in tabs (Dec 21, 2026)
Andy asked how Motherly hens differ from broody ones, and suggested broody hens sit on eggs while Motherly hens take
chicks and protect them, maybe instead of a brooder. He also asked for bots that hatch ducklings and buy rare eggs, and
said the market's bird list was "terrible": it should be in categories and tabs, each with a picture of what's in it.

### Broody and Motherly are two different jobs
- **Broody** stays as it was. She sits on up to 6 eggs (yours, or the trader's box), or adopts incubator chicks when her
  nest is empty.
- **Motherly** is the hen quirk that used to say only "goes broody often". Now a grown, healthy Motherly hen raises
  up to 6 chicks in her own coop, in any season, instead of a brooder:
  - bought chicks (the market and chick days ask "Bought chicks go to: the brooder or Clover");
  - chicks from the brooder (her card has "Give her chicks"; a brooder chick's card offers her);
  - chicks hatched in the incubator when the brooder is full.
- Her chicks start a heart happier. Snakes and cold snaps pass them by: the news says she "puffed up and drove it
  off". She lays half while she has chicks.
- Each chick takes half a place in her coop. That is the real cost: a coop full of chicks is a coop not full of
  layers. Grown chicks stay if there is room, and otherwise move to the coop with the most room (the news says so).
- Ducks are never mothered, and no hen mothers ducklings: ducklings need a brooder, then a pond.
- Motherly still means she wants to sit on eggs twice as often. A Motherly hen in the incubator's or broody hen's path
  can do both jobs, one at a time.
- On screen her card says "Mothering 3 chicks: Peep, Bean, Sprout, with her in coop A, safe from snakes and the
  cold. She lays half while she has chicks." A broody hen's card talks about eggs.

### Bots
- Growers and guards start a pond with a drake. They hatch ducklings in the incubator, but only as many as the pond
  will hold.
- With the trader at market, a farm that wants his eggs does two things:
  - before the trip, it keeps 6 incubator places, or one broody hen's nest, empty;
  - at the stall, it buys a box when it has room for the chicks, or can add a run or a coop. It sets the box that night.
  - Who wants a box: showmen and growers always; guards when they have more than $40.
- Chick days: the grower always buys, the guard when it has cash, and the showman for a show breed.
- Motherly hens:
  - an old pet, or a showman's low-laying Motherly hen, takes the brooder's chicks;
  - when the brooder is full, bots buy chicks for a Motherly hen.
- 300 all-bot games, counted by the new `tests/regress-bots-new-stuff.js`. Before → after:
  - ducklings hatched: 0 → 639 (in 159 of 300 games);
  - rare boxes bought: 0 of 2878 trader visits → 446 (38% of the 1176 visits with incubator room or an empty broody
    nest); 338.5 boxes' worth were set to hatch;
  - chick-day buys: 77 → 296;
  - chicks given to Motherly hens: 0 → 876 (in 183 games).

### The market's birds, in tabs
- Four tabs: Hens (pullets and laying hens), Roosters, Chicks and Ducks. Each tab shows how many are for sale, and
  the picked tab stays picked for the trip.
- On top of each tab is a picture drawn from the birds in stock: hens by the fence and the coop, a rooster up on a
  post, chicks under a heat lamp in straw, ducks on a pond with ducklings on the bank.
- Rows are grouped by breed. Each group has one line about the breed; tap ⓘ for the whole description. A row is a
  portrait, then "Pullet / $7 each · 6 left · lays next season", then +1 and +3 (44px tall), all on one line.
- The rooster rows no longer read "Red chicks: a great layer ... plain at the fair". The Roosters tab says once what a
  rooster does.
- Three breed descriptions had a lowercase word after a colon (Leghorn, Orpington, Pekin) and now use a comma or a
  full stop.
- The "Bought chicks go to" choice is in the Chicks tab. The room line at the top also counts places with Motherly
  hens. Hens in one coop share its room, so two of them are not counted twice.

### Test corrections after the red commits
- `regress-motherly.js`:
  - The browser setup now removes three of the starting hens. Coop A was full (8.5 of 8), so Clover had no room for
    chicks, and the test was checking a farm where the rule says no.
  - The quirk text check accepts "sit on eggs" as well as "broody". The older broody-picker test forbids the word
    "broody" on a hen who isn't broody, and both rules hold.
  - Screenshots scroll to the control they show.
  - Selector update after part C: the test taps the market's Chicks tab before looking for the chick choice.
- `regress-bots-new-stuff.js`:
  - The rare-box bar was "1 box in 5 trader visits", counted over every farm. The request was to buy "when they have
    incubator space or a broody hen", so it now counts only visits where the farm has incubator room or an empty
    broody nest.
  - The bar on those visits went up from 1 in 5 to 1 in 3.

### A word fix found once bots bought rare boxes
Chicks from the trader's box said "hatched here to the trader's hen and the trader's rooster". The rooster-words test
read "hen" in a cockerel's story and "rooster" in a pullet's, 9 kinds of it, once bots set boxes often. A chick from a
box now says "hatched here from the travelling trader's eggs". The news says "(the travelling trader's eggs: Marans
chicks)", and the family tree shows "♀ the trader's Marans ♂ the trader's Marans".

### Balance (300 all-bot games, 3 years)
Before: average worth $411, careful farms broke 2 of 900, wins showman 17%, guard 35%, grower 50%. With Motherly
hens only: $403, 2 of 900, 15/37/50. With the bots' new habits: $394 (10th $242, 90th $541), 5 of 900, 20/34/48.

The bots are about 4% poorer, which makes the game a little easier for you. The money goes on boxes, coops for their
chicks, and ponds with drakes.

Tuning:
- Coops built for a box's chicks need $25 to spare.
- Hatches are capped by the coop room the chicks will grow into.
- Ducklings are capped by the pond's room.
- Bots no longer keep a pond place empty for a drake.

Without that tuning, average worth was $383 with 6 of 900 farms broke.

## Farmhands batch, phase 1 (Dec 21, 2026)
Andy: "I like the reminders at the beginning of the season, but once they disappear, i can't remember what they are";
"chick school seems to only teach mothering and guarding"; "having to click every chick at the training school";
"we should be able to hire people to help us care for our pets"; "mark birds in our flock for sale at market...and no
more than 1 pet per coop"; "it's kind of dumb we always start with the same names for the birds".

| Decision | Why |
|---|---|
| A to-do row under the threats lists the season's jobs (`CM.reminders`: broody hens, feed, an open way in, birds overhead, a chick for school, mud, a sprung trap, a sick bird, an old hen to decide on, eggs to sell). A line opens the bird, square or tab it is about, and ticks itself off (struck through) when done; ticks stay for the season. | The morning's lines vanish with the toast; a list that stays and ticks off is a plan you can see. |
| ☀️ Morning reopens the season's report; 🕑 Just now keeps the last 8 toasts. | "I can't remember what they were." |
| Chick school opens one screen with every chick, ticked by default: "Sex all: 7 chicks × $1 = $7", vaccinate all, and each lesson for the ticked pullets or cockerels, cost shown first. The screen stays open after each job. | One tap for the group, and the sum before you pay. |
| Seven lessons, one a bird. Pullets: Motherly, Show manners (the judge's 1 or 2 counts as 3), Good forager (half feed outside Winter), Brave (never Timid, never bolts from a run). Cockerels: Guard, Gentle (a grown Gentle rooster stops the bossing in his coop), Show strut (+1 show score). Taught quirks are never inherited. | Each lesson changes something you can see: the fair, the feed bill, the run, the bossing. |
| Time with the birds is a sheet with everyone's hearts and "Pick for me" (fewest-hearts-a-coop-can't-lift first; the fair birds before Summer). | 9 taps a season became 2. |
| The flock list has Select: tick birds, then "Move to coop B" or "Mark n for sale". At market, "Buy what tonight needs: n bags". | Moving 3 birds took 6 taps, now 5 (and 2 more birds cost 2 taps, not 4); feed for the night is 1 tap. |
| Hired help: a farm kid ($3: a heart each for the 2 birds with fewest hearts, every night), a chore hand ($4: bedding, pond water and sprung traps done, those bills gone), a night watch ($5: scares off the first ground predator that would get in each night). Wages are lines on the bills; skip one and that helper leaves. They stand by the road on the lot; tap one for what they did last night. Bots hire when they can afford 4 seasons of wages and the job fits their style, and let help go when cash runs low and in the last season. | "Hire people to help care for our pets": each job is one you can watch happen. |
| Mark for sale: a toggle on the bird's card and in the flock's Select; a price tag on the lot and in the flock list; at market "Your birds for sale" and "Sell all marked" in one tap. | Decide at home, sell in one tap. |
| One pet a coop: keeping a second pet in a coop is refused with the reason and the coops without a pet to move her to (or mark her for sale). Old saves with two pets keep them; no new ones join. | Andy's rule; old farms aren't punished. |
| Names start from a hash of the game's seed, the farm and the bird's id; pools are 168 hen, 75 rooster, 50 chick, 40 duck and 40 drake names (old ones kept). The dice are untouched, so the sim is unchanged. | Every game began with Pepper, Bramble, Olive, Dottie, Goldie, Agnes and Bruno. |

Test corrections after the red commits (none loosened):
- `regress-farmhands.js`: the kid check now strips Bossy from the test flock (a random bossy hen took the heart the kid
  gave, so the check depended on the seed), and wants 3 hearts, not 2 (a fed coop gives the +1 on its own, so 2 passed
  without the kid). The night-watch news check reads only predator lines (it matched the hiring line before).
- `regress-group-chores.js`: it used `CM` in Node without loading the engine (a ReferenceError in the test itself).

A bug the old tests caught: the night watch's variable shadowed the lot width (`W`), so no ground predator ever ate
(chick-school, ducks and motherly tests failed, and the careless farmer got richer in the sim). Renamed.

Balance (300 all-bot games, 3 years): before $394 (10th $242, 90th $541), careful broke 5 of 900, wins
showman 20% / guard 34% / grower 48%; careless $3, broke 296 of 300. After phase 1: $393 ($245, $538), 5 of 900,
20 / 33 / 49; careless $3, 296 of 300. No tuning needed.

## Farmhands batch, phase 2: a market between the farms (Dec 21, 2026)
Andy: "the only things I can buy at the market are things other farms are selling...and if I offer to sell, if they
aren't sold, they are warned, then processed...we can still have the travelling guy come around with rare things";
"marketplace logic so the prices aren't always the same...supply and demand...with graphs"; "I'm not sure where all
the $ values come from"; "mousing over chickens at the market should give info as well".

| Decision | Why |
|---|---|
| Birds at market are the other farms' listings (`CM.forSale`): each keeps its name, age, hearts, quirks and life story, and its card says where it was bred. Buying one moves the bird itself; the seller is paid and told. | A bird from a neighbour is somebody, not stock. |
| The travelling trader is the only outside seller: ducks and drakes always, the special stall as before, and a breed's birds only while the farms list too few of that kind (`market.gap`: fewer hens than farms, fewer roosters than farms less one, no chicks in Spring). A note says why he has them. | Farms can always get birds (the sim's broke rate held at 5 of 900), but most birds now come from farms. |
| Listing: mark a bird for sale and pick an asking price from a suggested one that shows its working ("Red rooster: usual $5 × 90% (roosters are down) + $1 for ribbons = $6"). Unsold after one night: warned, in the morning report and on the listing, with Lower the price and Take off sale. Unsold after a second night: processed at the lower of the process and base value. Bots live by the same rule: they cut a warned price to 3/4, or process the bird at home. | Andy's rule; the warning is the chance to act. |
| "Sell all to the dealer now" stays: half today's value, at once. | A way out the same day when cash is short. |
| Prices move each night with what the farms did: eggs against the 3 dozen a farm the town usually buys (cheaper over 2×, dearer under 0.6×, ±$2 at most, drifting back otherwise); feed against 15 grown birds a farm (+$2 / −$1 at most); hens, roosters, chicks and ducks by listed against bought (±8% a season, 70%–140%). A warned listing a farm takes home and processes counts as listed and unsold. | Supply and demand you can read; bounds keep a run of bad luck from ruining a farm. |
| A Prices board on the market page: each price with a sparkline, an arrow against last season and, on tap, a bigger chart with the one-line reason (the egg reason splits the season's usual price from supply and demand). Sell rows carry arrows; the news names the farm whose eggs flooded the stall. | "With graphs", and "where the $ values come from". |
| Worth is shown as its parts on Rivals (tap ⓘ by "Farm worth now") and on the end screen for every farm ("$412 = $150 cash + $140 birds + $122 buildings − $0 owed"). Birds count at today's prices. | Same. |
| Hover (or tap ⓘ, or focus) a bird at market, in the scene or a row: a card with eggs a season, egg colour, show score, feed, what its chicks will be, the seller and the price. | Andy's request; tap works on a phone. |
| Hired help is a table of jobs (`CM.HELP`): id, wage, icon, card line, names, a look for the lot (shirt, legs, size, a prop drawn in draw.js), when it works (dawn, chores or night) and `work(st, F, x)`, which does the job and returns the season report's line. | Two more jobs (an egg collector, a coop cleaner) are planned: each is a new entry plus its effect. |

Bots: list spares (extra roosters, old hens, cockerel chicks, young Barnyard mixes, chicks beyond grow room, the youngest
of a crowded coop, and near-retired hens when hens are dear); buy from farms first (a rooster for a coop with none,
hens, chicks when chick days has none, ducks) within a cap that drops when eggs are cheap; never buy grown birds on a
day they bought a box of the trader's eggs (the chicks need the room).

Test corrections after the red commits (none loosened):
- `regress-prices.js`: the bird check valued farm 0's rooster from the flock at the end; bots now process a warned
  listing, so he could be gone. It now values the same rooster, as he was, before and after.

Balance (300 all-bot games, 3 years): after phase 1 $393 (10th $245, 90th $538), careful broke 5 of 900, wins
showman 20% / guard 33% / grower 49%, careless $3 (296 of 300 broke). Phase 2 first build (150 games): $364; tuning:
bots process warned spares at home, the trader fills a gap with full stock, the egg and feed baselines were re-centred
(3 dozen and 15 birds a farm; the egg glut line moved from 1.5× to 2×): $383. Counting processed listings as unsold
brought it to $372 (10th $234, 90th $509), careful broke 5 of 900, wins showman 25% / guard 32% / grower 44%,
careless $5 (295 of 300 broke). Worth is a little lower because the market now takes a cut (the dealer's half price,
processed listings, birds at today's prices); nobody goes broke more often, so it was left there.

## Sound (Dec 21, 2026)

The game had no sound; it needs it to go on itch.io. The aim: warm, cosy and farmyard, never annoying, with the night a
little tense.

| Call | Why |
|---|---|
| Every sound is made by Web Audio as it plays, in `sound.js`: no sound files, nothing from the network | Nothing to load or license, it works offline, and each cue can vary a little each time (a cluck is never quite the same twice). |
| It starts on the first tap, and does nothing at all when the browser has no Web Audio | Browsers block sound until the player touches the page. A missing AudioContext must never break the game. |
| Menu (☰): Sound on/off and a volume slider, saved as `cm:sound`. Default on, at 50% | Sound helps a first game feel alive, so it starts on, but one tap turns it off and the setting sticks. |
| The yard is very quiet: a breeze and a bird every few seconds by day; in Winter only the wind and a rare bird; while the night plays, crickets and a low, slightly uneasy hum | The ambience should be felt, not heard. The night is when you lose birds, so its bed is the only one with tension in it. |
| Cues for what you do and what happens to your farm: a hen clucks when you tap her (a rooster half-crows, ducks quack, a drake rasps, chicks peep); the rooster crows each season; coins when you sell (a step lower when you buy); the market's bustle as you drive in; a hammer when you build | Your own taps answer you, and each bird kind sounds like itself. |
| A predator calls as it comes onto the lot (fox yip, owl hoot, hawk screech, snake hiss, raccoon chitter, a lower chitter for a possum), then, as it reaches the end of its walk: a thud for a fence or netting, a rattle for a lock, a snap for a trap, or two low falling notes for a bird lost | The call tells you what is coming before you read it; the second sound tells you how it went. Short and stylised, not realistic, so it never gets grim. A rival's predator calls at half volume: it is down the road. |
| The morning's eggs are one tally (one to five soft plops, however many eggs); a hatch is cracks then peeps; a broody hen churrs; the fair claps, with a fanfare only when you took a ribbon; the end has a short tune, brighter if you won | Big moments get a sound; small repeated ones never stack. |
| No pile-ups: each cue has a minimum gap (a tally at most every 1.5 s, coins 0.09 s) and at most 4 cues sound at once; extra calls are dropped, never queued. A soft limiter sits on the master | Twenty eggs or a run of rival news must never make a racket. |
| Rivals' builds, sales and other daytime news make no sound | Watching rivals take their turns should stay calm; only their predators are news worth hearing. |
| `sound.js` only listens: `ui.js` passes it each new state and each news line it shows, and it hears taps on birds itself. The engine is unchanged | Sound can never change a game, and replays and bot sims are exactly as before. |

Levels, rendered offline at full volume (the default is half): every cue peaks between 0.09 and 0.28 (-21 to -11 dB
full scale), none clips, and none lasts over 1.7 s. The ambience peaks at 0.01 to 0.02.

## Chores: collecting the eggs and a clean coop (Dec 21, 2026)

Andy: "I want a mini game where I click the coop and have to tap to collect the eggs. Or hire someone to do that." and
"I also want an annual fee to clean out my coop or a mini game where I sweep, wash, etc and how good I do will affect
how [clean] it is. Or pay someone." (He wrote "foam"; we read it as "clean".)

### Collecting the eggs

| Decision | Why |
|---|---|
| The night's eggs no longer go straight into the egg box: they wait in the coop's (or pond's) nest boxes (`F.nest`), shown as a basket with a count on the lot, a line on the coop card and a to-do line. | Something to collect, where the hens are. |
| By hand (`chores.js`): a pile per hen in her nest box, tap each into the basket; fertile eggs (red dot) go to the hatching tray; with 3 or more piles a hen sits on one and must be shooed. From 8 s (a little later for a big haul) an egg wobbles every 2.2 s and cracks 1.7 s later unless tapped. Done by hand well, nothing cracks. About 10 to 20 seconds. | Short, tap-only, works on a phone; the wobble gives it a little urgency without punishing a slow first try much. |
| All at once (one tap, from the to-do list, the coop card or Skip in the game): about 1 egg in 10 cracks, shown before you tap ("2 crack"). Driving to market collects all at once first. A menu setting collects all at once at the start of each turn. | The quick way costs a little; nobody has to play the mini game. |
| A hired **Egg collector** ($2 a season) collects at dawn, 1 in 20 cracking. | "Or hire someone". |
| Eggs left until the next night are lost (the morning report says how many). | Collecting has to matter, but it is one tap to avoid. |
| Bots collect at dawn at their own care (1 in 20 for the grower, 15 the guard, 10 the showman, 5 the careless farmer). | Their egg counts stay about as before. |
| Old saves: eggs already in the egg box stay collected; a save with no `nest` starts empty. | Old saves must load. |

### A clean coop

| Decision | Why |
|---|---|
| Each coop has a cleanliness from 0 to 5 in halves, with a word: Filthy, Dirty, Grubby, Fine, Clean, Spotless. It drops every night it has birds: 0.5, plus 0.5 each in wet Spring and Fall, when crowded, beside a pond with ducks, and 1 when its bedding was skipped. | Dirt comes from what you do (crowding, ducks, skipped bedding), so it is a choice, not a tax. |
| Clean (4 or more): hens lay 10% more, birds settle a heart higher, illness halves. Dirty (under 2): hens lay 25% less, a heart lost a night, illness triples, flies and grime on the coop. In between, nothing. | Worth keeping up, visible on the lot, and in between is safe. |
| The **yearly clean-out**: every coop needs one by the end of Fall (from Summer the to-do list says so). Missed, the coop gets dirty twice as fast until cleaned. A clean-out counts only if it leaves the coop Fine (3) or better, so a token sweep doesn't tick it off. | Andy's "annual fee": a yearly job with a fee as one way to do it. |
| **Clean it out yourself** (coop card, or the to-do line): four jobs of 6 to 8 seconds each: sweep (drag across the old bedding, or tap each clump), scrub (rub the brush back and forth over each spot of grime), wash (tap the waterer 5 times), fresh straw (tap each bare patch). The score is the average of the four; the new level is score × 5 in halves, never lower than before. A perfect job is Spotless and sparkles: no dirt that night. A job done early moves straight on; one stroke can't run into the next job. | "Sweep, wash, etc and how good I do will affect how clean it is". Each job is a different gesture, short enough to repeat. |
| **Pay the crew** $3 for a Clean (4): on the spot (coop card, or Skip in the game) or on the season's bills (ticked when the coop is dirty, overdue or due in Fall; untick to skip, with what that costs). | "Or pay someone", once. |
| A hired **Coop cleaner** ($3 a season) keeps every coop at Clean (4) whenever it drops below Fine (3), and does every yearly clean-out. | "Or pay someone", for good. |
| Once a coop has been cleaned out this season, it can't be again; a clean coop whose yearly clean-out is done can't be. | No farming the mini game. |
| Bots clean when a coop reaches 2.5, is overdue or is due from Summer: the grower by hand (a good job, 4), the showman by hand (a perfect job), the guard by hand but paying the crew for the yearly clean-out. The careless farmer never cleans. | Every style keeps its coops at about 3 to 4 (`regress-coop-clean`). |
| Old saves: coops with no cleanliness start Clean (4), this year's clean-out done. A new game's first coop starts Fine (3), its clean-out due. A built coop starts Spotless. | Old saves must load without a sudden chore. |
| Sounds: an egg plips into the basket, a wobbling egg cracks, a broom or scrub or straw swishes, the waterer splashes, a perfect job sparkles. | Each job sounds like itself. |

Sim, 300 games, before → after: average worth $372 → $366 (10th $234 → $221, 90th $509 → $517), careful farms
broke 5 → 4 of 900, wins showman 25% → 26%, guard 32% → 27%, grower 44% → 48%, eggs a farm 882 → 939, fell ill 1.1 → 0.8.
Tuned on the way: the guard first paid the crew for every clean ($340 average, 22% of wins), so it now cleans by hand
and pays only for the yearly clean-out; the showman first cleaned at 3 instead of 2.5 and won 37%, so all bots clean
at 2.5.

## The county fair: tips and fair-day games; an easier first game (Dec 21, 2026)

Andy: "I'm not sure how I can get better at the fair... so maybe we get tips on that as well?" and "If we're adding mini
games, let's add some for the fair? Best guess for rooster, find the most eggs for broody, chicken hide and seek, etc?
These don't decide the winner, but they go toward the decision." And: a first game should not show everything at once.
Red first, three tests, each committed alone and run red on the old game: `tests/regress-fair-tips.js` (no breakdown,
no "what would raise it", no reasons after judging), `tests/regress-fair-games.js` (no games, no bonus, no bot scores),
`tests/regress-first-game.js` (Spring of year 1 showed 536 to 563 words and 15 things to do, no notes, no way to turn
guidance off).

### Fair tips

| Decision | Why |
|---|---|
| `CM.showParts(b)` splits a show score into its parts: breed, hearts, show stock ★, Show-off, the grooming kit, Show strut. They always add up to `showScore` (the test checks 1,500 birds). | One source for the numbers the tips show, next to the formula, so they can't drift apart. |
| The Fair tab, in every season, shows each class's likely entry as chips (🐔 Silkie 3 + ❤️ 4 + 🧴 kit 1 = 8 + 🎲 1–6, 3–6 with Show manners, + 🎪 0–2 on fair day). The Summer morning card shows the same chips, smaller. | Numbers and icons, not prose. Seen before the fair, when you can still do something. |
| "To raise it": up to 4 lines, each starting with what it adds: +N ❤️ visits (with the visits left this season; out of season, "in Spring and Summer"), +1 🧴 the grooming kit (today's stall, or when it comes), +0–2 🎪 the fair game, +2 a Silkie or Orpington over a Red, +1 🎓 Show strut / +0–2 Show manners at chick school, +1 ★ show stock. | Every way to do better that the game has, in the order that is quickest to act on. |
| The rivals' likely entries are chosen and scored only from what anyone can see: breed, show stock, and the show score the bird had at an earlier fair; hearts are guessed at 3 ("breed 3 + ~3❤️"). Each says "you lead", "close: the die decides" or "they lead". | No peeking: the test changes every rival's hearts and style and the tab must not change. |
| After the judging, each of your placings says why: "Blanche placed 2nd of 3: 9 + roll 3 = 12; Maple Hollow's Hazel had 13." The winner's says who came next. A die lifted by Show manners says so ("a 1, steadied"). | The fair stops being a black box: you see the margin and what it came down to. |

### Fair-day games

| Decision | Why |
|---|---|
| Three games, one for each class (`CM.FAIR_GAMES`): **Guess the rooster** (the rooster entry), **Egg hunt for the broody hen** (the hen), **Chicken hide and seek** (the young bird). Each is played once a fair, from the Fair tab in Summer (and a to-do line), in 10 to 20 seconds, by tap or mouse. | One game each keeps it short and makes each entry's bonus its own. |
| Each scores 0, 1 or 2 (`FAIRG_MAX`), added to that entry's ring score. The engine clamps whatever it is sent. | The ring score (show 3 to 12 + a die of 1 to 6) still decides; 2 is less than half the die's spread, so a good game tips a close class but never wins a lopsided one. |
| Skip (before or during a game) records the game as skipped: 0, and no second go. Closing mid-game counts what you had. | "Skipping forfeits the bonus." No replaying for a better score. |
| Guess the rooster: your rooster entry on a scale beside a sack of feed; the slider starts at 7 lb; three hints come as the clock runs (the breed's usual range, heavier or lighter than the sack, and the judge's 2 lb window). Within ½ lb: +2; within 1½ lb: +1. 20 s. | Waiting for hints is the choice; putting the hints together is the skill. |
| Egg hunt: 6 small eggs in a fair pen of bales, a bucket, a crate and grass tufts, some tucked under a tuft, with feathers and pebbles to fool you. A miss costs a second. 5 or more in 15 s: +2; 3 or more: +1. | A looking game: tapping everywhere costs time. |
| Hide and seek: 12 bales, crates, buckets and barrels; the young bird hides behind one. An empty spot clucks how near: CLUCK! next door, cluck two away, faint farther. After 9 s a tail peeks out. Found in 2 taps: +2; in 4: +1. 8 looks, 20 s. | Warmer and colder as sound and words; the peeking tail stops it from dragging. |
| Each game ends on a score card: the points (a big +0, +1 or +2), what it was ("Found Pip in 3 taps"), what would have scored more, and the rivals' points at the same game. | A short, clear result. |
| The judge's sheet shows the points on their own line ("🥚 +2 from the egg hunt", "skipped: +0") and in the sum ("Show 9 + judge 🎲3 + 🎪 2 = 14"). | The bonus is visible where the result is. |
| Bots play by style, rolled at Summer's dawn from a hash of the seed, the season and the farm, so the game's own dice are untouched: the showman scores 0/1/2 with 15/45/40% (1.25 on average), the guard 25/50/25 (1.0), the grower 30/50/20 (0.9). | The showman is the farm that practises, a little better, not a lot; the sims stay comparable with the old dice. |
| Sounds (`sound.js`): a fairground organ's run as a game starts, a pop and chime for a find, a soft thud for a miss, a ta-da at the end (brighter for +2). | Each game sounds like the fair. |

### First-game easing

| Decision | Why |
|---|---|
| A game is a first game when the tour had not been seen when it began (`S.first`, kept in the save with the notes seen, `gseen`). The menu has "First-game guide notes: on/off" (`cm.guide`); off shows everything at once and no notes. | Experienced players are never slowed down; a new player gets it without asking. |
| `guide.js`: one short note at a time, under the to-do row, with "Got it"; the next comes when it is due. Spring Y1: time with the birds, collecting eggs (when there are any), the market (on the Market tab), ending the season. From Summer Y1: the fair (its tips and games), the special stall, the price board, hired help, chick school (when there are chicks), hatching fertile eggs, a dirty coop, more land (from Fall). | "One short note at a time, at the moment it matters." |
| Held until pointed out: the Hired help button, Just now, the fertile-egg lots (a count instead), and before the first drive the special stall's preview and the price board (Spring Y1 only); the back strip until Fall Y1. Nothing else is hidden and nothing for good. | They are noise in the first season: the prices have no history yet, help costs wages a new farm can't spare, and the strip costs $50. |
| The tour keeps its 4 steps at half the words (191 → 94). The details it dropped (Motherly hens, flies, price charts, the stall) come as notes when they matter, and all are in How to play. | Less to read before the first tap. |
| Measured by `regress-first-game.js` (words on the first morning card, the tour, the notes, the Lot and the Market tab; distinct things to do): Spring Y1 went from 536–563 words and 15 things to about 350–380 words and 12. The test caps it at 420 and 13. | A number to hold the line. |
| How to play has a section on the county fair (the score, the tips, the games) and a line on the guide. | |

A trip's news line lists named birds before counted ones ("bought Truffle (from Maple Hollow), 1 easter egger hen"): the old
order ("1 easter egger hen, Truffle (from ...)") read as if Truffle was the hen; the rooster-words check caught it once the
dice changed.

Sim, 300 games, before → after: average worth $366 → $366 (10th $221 → $222, 90th $517 → $518), careful farms broke 4 → 4
of 900, wins showman 26% → 27%, guard 27% → 27%, grower 48% → 47%, prize money a farm $75 → $74. Tuned on the way: the
bots' games first took their rolls from the game's dice, which reshuffled every later die (average $359, broke 6 of
900: noise, not the games), so they now come from a hash; then the showman scored 0/1/2 at 5/35/60% and won 33% of
games, so it is 15/45/40%.

## Predators from four sides, repairs, and new animals (Dec 21, 2026)

Andy: "I think it's too easy to stop them when they say which columns they are coming through." "If they are stopped by
something, I have to repair it the next day." "And let's add rats / etc." "Just the animal and the direction? And
let's add east/west if we can."

### Sides, not columns

| Decision | Why |
|---|---|
| The lot has four sides: the north field (top), the south road (bottom), the west woods (left) and the east hedge (right), drawn and labelled. A ground predator comes from one side and walks one way in: a column from the field or road, a row from the woods or hedge (`F.next = {type, edge, lane}`). | "Add east/west". Four sides make the whole fence line matter, not just the top row. |
| The forecast names the animal and its side, never its way in. Each animal has its own sides: fox the woods or field, raccoon the road or hedge, possum the hedge, snake the field or woods, weasel the woods or hedge, stray dog the road. | "Just the animal and the direction". Covering a whole side costs more than covering one column, so a night can go wrong for a careful farm. Knowing the animal still tells you a lot (a snake only fears traps, a stray dog digs). |
| Looking for tracks costs a visit (one of the 3 a season you also spend petting) and tells you which half of the side (the half nearer the road or the field, the woods or the hedge). | A trade between hearts and safety, and a way to narrow a side you can't afford to cover. |
| On the lot, every way in from tonight's side gets a mark at its edge: a red ! with a dashed path to what it would reach, a green ✓ where a fence, trap, lock or the dog stops it, a grey dot where it would find nothing. Outside the tracks' half they are dimmed. The threat badge sits on that side. Column numbers are gone. | The forecast is still a picture you can act on, and the red marks show exactly what is left to cover. `wouldMeet` still has no dice in it, so a green mark never lies (except the fox's and stray dog's dig, which the card names). |
| A den keeps its way in (it was seen last night), from the same side. A stray dog never dens: it roams. | Repeat visits stay fixable. A stray dog that came back down the road every night killed far too many birds (sim: 390 deaths in 150 games). |
| Old saves: a den or forecast that names a column (`col`) is read as that column from the field or road. | Old saves must load and play. |

### Repairs

| Decision | Why |
|---|---|
| Whatever stops a predator takes a knock: a fence breaks, run netting tears, a lock bends the first time and breaks the second. A sprung trap stays sprung as before. Broken, it stops nothing until repaired; a bent lock still holds once (a weasel slips through it). | "If they are stopped by something, I have to repair it the next day." A night you won still costs something, and the next night is tenser. |
| A repair is $2 and one tap (the tile card, or the to-do list's line naming it: "The fence by the west woods is broken: repair $2"). The chore hand mends everything at dawn. | Cheap enough not to be a tax, one more thing to remember; hired help keeps its value. |
| Broken things are drawn on the lot (a snapped fence, a red badge), and the morning report's "Last night" list says what broke. | You see the damage where it is. |
| Bots repair what is broken every season, and a bent lock only when a weasel is coming. | They play the same rules; the guard style spends most on it. |

### Rats, weasels and stray dogs

| Decision | Why |
|---|---|
| **Rats** live inside a coop (up to 3), drawn as rats on it. A dirty coop or eggs left in its nest boxes draws one in a night; a clean coop with nothing left out drives one off. Each rat takes 2 eggs from the nest boxes; 2 or more take a bag of feed (not from a locked feed shed); 3 take a chick. Fences never stop them. | They tie into the chores already in the game: collect your eggs and clean your coop, or pay for it in eggs. "Dirt draws rats" is on the to-do line. |
| Rat traps ($3, on a coop) catch one a night. | A fix you buy, like a lock. |
| **Weasel**: small, from the woods or hedge, stopped by fences, traps and whole locks, but it slips through a bent latch and broken things. It takes up to 3 chicks, or a bird if there are none. | Makes the bent lock matter and threatens the brooder, which nothing else did much. |
| **Stray dog**: off the road, goes for runs and open coops and takes one bird. It digs under a plain fence a third of the time (a 5 or 6) unless the fence has a dig guard ($3 of buried wire). Roosters don't fight it. Rare (Summer and Winter only). | A big, scary, rare visitor with its own fix. Taking one bird and never denning keeps it from wrecking a farm (it did, first). |
| The fox digs under a plain fence on a 6 as before; a dig guard stops that too. The dig now shows in the same night line ("dug under the fence by the west woods (a 6) and broke it"). | One fix for both diggers; one line, so the morning report doesn't show it twice. |

### The barn cat, the farm dog and the chicken tractor

| Decision | Why |
|---|---|
| The travelling trader at market always has a **barn cat** ($8) and a **farm dog** pup ($10). One of each a farm, each named, each eating a bag a season like a bird. They show on the lot (the cat on the coop with the most rats, the dog at his kennel) and on the Flock tab. | Andy remembered cats and dogs; they were never built. Named animals on the lot, like the birds. |
| The cat catches 2 rats a night. Hungry, she may catch a chick. | The rat answer that needs no tapping, with a cost if you neglect her. |
| The dog needs a **kennel** ($6). A pup chases the hens until trained: 2 lessons, a visit each. Trained and fed, he chases off the first ground predator a night that comes onto the 8 squares round his kennel; it shows as a green mark and a bark. | Where you put the kennel is the decision, the same kind of decision as fences. Training costs visits, like the tracks. |
| A **chicken tractor** ($14) is a pen on wheels: a home for 3 birds, no runs, no lock. Move it once a season (not in Winter) to an empty square: it is spotless again, its rats and damage are left behind, and its birds forage (half feed, not in Winter). Flimsy: a predator that reaches it gets in unless a fence on its way, or the dog, stops it. | A cheap home with an upkeep chore and a risk, and a reason to look at where the fences are. |
| Bots: the guard style trains a dog and builds a kennel where most homes are; every bot buys a cat once rats come or it has 3 coops; the grower builds a tractor once it has 6 grown birds and moves it each season; guards look for tracks when a side has 3 or more open ways in, and fence the field and woods. | The rivals use what you can use. |

### Other words

- The coop card, threat card, advice and to-do lines name places in words ("the fence by the west woods", "the coop
  nearer the road") and never a column number.
- The night plays from the side: the animal walks in from its edge to what it reaches. Each new animal has its own sound
  (a rat's squeak, a weasel's chitter, a stray's deep barks, the farm dog's bark, the cat's meow, a creak when something breaks, a
  hammer when it's mended).

### Balance

Sim, 300 games, before → after: average worth $366 → $319 (10th $221 → $172, 90th $517 → $462), careful farms broke
4 → 18 of 900 (2%), birds lost to predators 0.9 → 1.6 a farm, predator visits that ate something 7% → 18%, predators
stopped 10.0 → 9.1, wins showman 26% → 27%, guard 27% → 27%, grower 48% → 47% (the guard's average worth $361 → $315).
Nights are meant to be harder: the forecast no longer hands you the column. Tuned on the way: the first stray dog
denned on the road and came back every night (a farm lost 390 birds in 150 games to it), so it roams, takes one bird,
skips ponds, doesn't fight roosters and comes only in Summer and Winter; the first version broke 50 of 900 careful
farms, mostly cash spirals where a bot spent everything on fences and nets in its first season and then couldn't pay
for repairs, so bots now keep a repair fund ($8 over their feed money) before building defences for later nights;
the farm dog and kennel were cut to $10 and $6 so a guard farm does not lose money on them.

## Contracts: other ways to make money (Dec 21, 2026)

Andy: "It might be cool to have other ways to make money if you meet certain benchmarks? Like school trips, corn maze,
movie filming, etc? Maybe put out the contracts at the start of the year and award to farm that meets the requirements
the best?" And, on words: "Not more words, just better info."

| Decision | Why |
|---|---|
| Each Spring a **contract board** goes up (`st.ctr`): 3 contracts (4 with 4 farms) from a pool of 8, the same board for every farm. Each card: an icon and name, a deadline season, 🏆 prize · fee, and its requirements as chips. | Andy's "put out the contracts at the start of the year". One board for all makes it a race you can watch. |
| The pool: 🚌 **School trip** (Summer: 3+ happy birds with 4+ hearts, a duck, none lost since Spring), 🐣 **Petting zoo** (Summer: 4+ chicks or young birds, 2+ of them tame), 💐 **Wedding photos** (Summer: 3+ white birds, Leghorns and Pekins, and a tidy lot: nothing broken, no dirty coop), 🌽 **Corn maze** (Fall: the back strip, 6+ of its squares left empty), 🎬 **Movie filming** (Fall: 3+ show birds, a calm rooster with 4+ hearts, every coop Clean), 🍳 **Restaurant** (Fall: 2+ dozen colour or duck eggs sold at the premium since Spring), 🧺 **Market stand** (Winter: eggs sold all 4 seasons, 15+ dozen this year), 🦉 **Wildlife survey** (Winter: 2+ predators stopped since Spring, none lost). | Every requirement is measured from what is already on the farm or at market; nothing new to track by hand. They pull different ways: the maze wants empty land, the zoo chicks, the wedding Leghorns and ducks, the film show birds and clean coops, the restaurant blue eggs, the stand a steady egg trade, the school trip and the survey safety. The survey came second: with the stand the only Winter contract, every board had it and every style signed it. |
| **Sign up** for at most 2 contracts a year, free (the ✍️ button on the card; `{ t: 'sign', k }`). Only signed farms are scored. | Signing is the choice: which two fit my farm this year? It also tells the player what to work on, puts the contract on the to-do list, and shows a rival's intent (✍️ on their row). |
| **Scored openly.** Points = each count times its ×, up to a cap; "none lost", "every coop Clean" and "tidy lot" are a flat +3 when met. At the end of the deadline season, before the night (like the fair), the signed farm with the most points among those meeting every minimum wins the prize (a tie splits it); every other signed farm that meets it gets the fee. Nobody meets it: nobody is paid. | "Award to the farm that meets the requirements the best". The minimum is the benchmark, the points rank the farms that clear it, and the fee rewards clearing it. |
| Prizes $16 to $24, fees $5 or $6; the corn maze pays most ($24) because it needs the $50 back strip, the school trip $22 because a duck needs a pond. | Worth chasing next to the fair's $20 ribbons, without swamping egg money. |
| **Year 1 has no Summer deadline**, and the board is drawn to spread its deadlines over the year (one Summer, one Fall, one Winter where it can). Its own dice are a hash of the seed and year, so the game's dice are untouched. Last year's contracts are left out when there are enough others. | A first-time farmer gets a season to learn before anything is due; deadlines spread out give something to aim at every season. |
| **What you see of a rival**: every number except hearts, shown as ? until the judging (`CM.ctrSeen`). | The no-peek rule. Hearts are hidden everywhere else too (the fair tips). The judging then shows every farm's real numbers. |
| On screen: the board is at the top of the **Rivals** tab (one card a contract: chips, a row for every farm with green or red numbers and points, Sign up). A **📋 Contracts** button beside the lot says how many you signed and lead. The **to-do** list has a signed contract that is still short when it is due this season or next ("🎬 Movie filming, tonight: need 1 show bird, 1 calm rooster") and, in Spring and Summer, "📋 Contracts: sign up for 2 (free)". The **morning** after a judging opens with each result: the winner and every signed farm's points and numbers; Spring mornings list the new board. Judged cards stay on the board with 🏆 and each farm's pay. | Chips and numbers, not paragraphs. A card is 30 to 42 words with 4 farms. "Why the winner won" is the row of numbers beside yours. |
| First game: the board, its button and its to-do lines wait until Summer of year 1 (`HOLD.contracts`), when a guide note points to it ("Contracts pay cash to the farm that meets them best. Sign up for 2, free."). | Spring of year 1 keeps its word budget (the first-game test); nothing on the year 1 board is due before Fall. |
| **Bots** sign up in Spring by style, from what they can reach: the showman goes for the film, the wedding and the zoo; the guard for the survey, the school trip and the maze; the grower for the restaurant, the stand and the zoo. Then they work at it where it is visible: the maze bot buys the back strip and builds nothing on it; school-trip bots build a pond; wedding bots mend bent latches too; film bots clean every coop to Clean on the deadline season and spend visits on the rooster; zoo bots build a brooder and visit the young; while a contract is short they buy its breed first (Leghorns, Easter Eggers; show breeds only the showman). Rival sign-ups show in the news ("Maple Hollow signed up for the 🎬 Movie filming (Fall)"). | The rivals race you on the same board, and you can see them do it. They read only the board and their own farm (`tests/nopeek.js`: 0 peeks). |
| Old saves: no board until the next Spring; everything plays on. New counters on a farm (`F.es` dozens sold by season, `F.cx` premium dozens) start at 0. | Nothing breaks mid-game. |

### Balance

Sim, 300 games, before → after: average worth $316 → $370 (10th $177 → $207, 90th $453 → $532), contract money $42 a
farm a game (about even across styles: $41 to $45), careful farms broke 21 → 20 of 900 (broke farms are ones that signed
the stand and the survey and met neither, not ones that overspent on a contract), birds lost 1.7 → 1.7, wins showman
26% → 28%, guard 30% → 32%, grower 45% → 41%. Tuned on the way: the first pool had the zoo count only chicks (in Summer almost no farm has any:
met 10 of 241), so it counts young birds too; the film was too easy (3.8 show birds on average), so it needs 3 and
every coop Clean, not just no dirty one; bots signed contracts they couldn't reach (the restaurant with no blue-egg
hens), so each style signs only what its farm can reach; buying a contract's breed is only while it is short, because
bots that kept buying Silkies for the film lost $25 to $40 of egg money a game (with that, the guard won 24%), so only the showman buys show breeds for it.

## Eternal mode, milestones and run-down farms (Dec 21, 2026)

Andy: "this was actually kind of sad. lets make an eternal mode that just let's me raise my chickens? expand into other
existing farms (buy them out)"; "i like the milestones...let's come up with about 50 of them with hints when we are
getting close to 1"; "let's not make the rival farms up for sale, let's buyout other poorly-run farms for different
reasons (no protection, too much water, disease, etc and try to fix it."

| Decision | Why |
|---|---|
| **Eternal** is a fourth choice on the new-game screen ("Eternal · no last season"); `CM.newGame(seed, { eternal: true })` sets `st.eternal`, `years: 0` and an end so far off it never comes. The season game (2, 3 or 4 years) is the default and is untouched. | "Just let me raise my chickens": no final season, no winner, no end screen. Keeping season mode exactly as it was keeps its balance and every old test. |
| The year goes round as before: a contract board every Spring, the fair every Summer, prices, stalls, predators; the rival farms keep farming (they read `st.end - st.t`, which stays large). The top bar says "Year 7", not "Year 7 of 3". | Nothing new to learn; the world simply keeps going. |
| **📖 Our story** in the menu (both modes; `CM.story`): the year, birds, worth, eggs, chicks, ribbons and Best in Show, contracts, milestones, farms fixed, birds lost, the best birds (most ribbons, most eggs, oldest; gone ones with 🕯️), and the lot. | In Eternal there is no end screen to tell the story, so it is there whenever you want it. Save and quit and Continue work as before. |
| **Saves stay small.** Each Spring of an Eternal game (`trimYears`): graves keep the last 60 (older ones are counted), the used-names list the last 400, egg-sale history 1 year, ribbons the last 60 (older ones counted for the story), fairs the last 12 with only the last 4 in full (older ones keep placings only). Season games never reach these caps. | Without it a save grows every year. With it, a 4-farm game levels off around 300 KB (soak below); the news log was already 400 lines. |
| **Run-down farms for sale**: Eternal only, from Spring of year 2, two each Spring with two different troubles and names that are not a rival's. Each comes with a coop, runs, 5 to 9 birds and its trouble laid out on its lot. Price: its birds + its land ($15) + its buildings, about $60 to $120. | Andy: "not the rival farms... poorly-run farms for different reasons". Year 2, so a new farmer has a year first. Not in season mode: a short game has no time to fix one, and its balance stays the same. |
| Six troubles, each visible and each with its own fix: 🚪 **no protection** (broken lock, bare runs, a fox den: lock, net and 3 fences or traps), 💧 **waterlogged** (wet squares: drain each, $3; a pond on one drains it too; a coop on one gets dirty faster), 🤒 **disease** (3 sick, a dirty coop: pay the vet and get every coop Clean; sickness spreads in a coop below Clean), 🐀 **rats** (rat traps or a cat and a clean coop till none are left), 🐔 **overcrowded** (9 birds in a 2-run coop: build runs or haul birds home), 🟫 **worn-out ground** (bare squares: hens whose coop or run stands on one lay 3/4; reseed, $2, or leave an empty one a night and it grows back). | Each is something the game already has (locks, nets, the vet, cleaning, rats, crowding), so fixing one teaches and uses what the player knows. Every trouble is on the lot to see. |
| **Fixing is the goal**, counted on a bar over the second lot ("💧 Waterlogged: 2 of 6 fixed. 4 wet squares to drain ($3 each)") and on the to-do. Fixed: a card with the fanfare, the milestone, and its land is worth $70 instead of $15 (in worth and in its sale price). | "Try to fix it" needs a visible finish line and a reward. |
| **Two lots, one farm.** Buying adds a second lot; tabs above the lot switch between them (`{ t: 'farm' }`). Cash, feed, the egg basket, hired help, time with the birds, the books and the ribbons are shared; each lot has its own coops, birds, nests, predators, graveyard and night. Bills for the second lot are named for it. The fair and contracts are the home farm's (entering and marking for the fair from the second lot are refused with a reason). A bird's card can take her to the other farm (`haul`, up to 9 at once; not chicks, broody hens or mothers). The night always ends on the home farm. | One farmer, two places: shared money and feed keeps it simple; separate lots keep each farm's trouble its own. Haul makes overcrowding fixable and lets the second farm feed the home flock. |
| **One extra farm at a time**; sell it (its land, half its buildings, its birds) to buy another. The bots never buy. | Keeps it a project, not an empire to manage; rivals buying would race the player for a fun thing. Buy, fix and sell makes about $40 to $70 a farm: a reward, not a money machine (Eternal has no winner anyway). |
| **52 milestones** in 8 groups, both modes, all measured from the state (a few new counters in `F.mc`: dozens sold, colour eggs, hatching dozens, chicks raised, lessons, contracts won and their kinds, farms bought and fixed, a safe year). Each: an icon, a name of 5 words or fewer, a goal. The list is below. | Andy liked the milestones; about 50, from the first season (100 eggs) to the long game (10 years, Every kind of trouble fixed). |
| **Earned once**, kept in `F.ms` (the season earned). Several at once make one event. Earned from your own tap: a toast with the fanfare (out of the way). Earned overnight or on a rival's turn: a small card with the fanfare when the season is yours again (it waits through Skip). The list (🏅 beside the lot and in the menu) shows done ones ticked with their season and the rest with a bar and "n of goal". | "Not more words, just better info": a card is an icon, a name and "n of 52 done". Toasts mid-season don't block taps. |
| **Hints**: the to-do list has at most one milestone line, the closest one at 75% of its goal or one step away ("🎂 Almost: A bird 5 years old, 19 of 20"); none in the very first season. | "Hints when we are getting close to 1": one at a time, so the to-do stays a to-do. |
| First game: the Milestones button waits until Summer of year 1 (`HOLD.milestones`). Old saves: the first dawn counts what the farm already has, quietly ("Milestones so far: 9."), no flood of cards. | Spring of year 1 keeps its word budget. Old farmers aren't buried in cards. |

The milestones:

- **🥚 Eggs** (9): 100 eggs laid, 1,000 eggs laid, 5,000 eggs laid, 50 dozen sold, 300 dozen sold, Colour eggs sold, A rainbow dozen, Hatching eggs sold, A hen lays 100 eggs
- **🐔 The flock** (9): 20 birds at once, 40 birds at once, 4 breeds at once, All 7 pure breeds, A duck on the farm, A bird with 5 hearts, 5 birds with 5 hearts, A bird 5 years old, A pet hen
- **🐣 Chicks** (7): 10 chicks hatched, 100 chicks hatched, 20 chicks raised, A Sex-link hatched, 3 kinds of cross, Three generations, 10 chick-school lessons
- **🎀 The fair** (8): First ribbon, A blue ribbon, 10 ribbons, Best in Show, Best in Show 3 times, Ribbons in every class, A bird with 3 ribbons, Full marks, fair games
- **📋 Contracts** (3): A contract won, 5 contracts won, 4 kinds of contract won
- **🛡️ Safe and sound** (5): 10 predators stopped, 50 predators stopped, A year with none lost, A trained farm dog, A barn cat
- **🏡 The farm** (7): A full acre, The back strip, A spotless clean-out, Worth $500, Worth $1,000, 3 years farming, 10 years farming
- **🏚️ Run-down farms** (4): A run-down farm bought, A run-down farm fixed, 3 farms fixed, Every kind of trouble fixed

### Balance

Season games, sim 300 games before → after: identical ($370, 10th $207, 90th $532, max $785; broke 20 of 900; wins
showman 28%, guard 32%, grower 41%): nothing new reaches a season game but the milestones, which pay nothing.
Eternal, all-bot: a farm earns about 40 of 52 milestones in 10 years (the bots never buy a farm, play the fair games
perfectly or fill the acre). Run-down farms: price $60 to $120; each trouble takes 0 to 2 nights and $10 to $40 to fix
with the cash to hand; sold fixed for about $150 to $170.

## Growing up slowly, families, and who buys (Dec 22, 2026)

Andy, playing on a phone: "early on I keep having over population issues and all I'm doing is selling chicks... maybe keep
them smaller longer?"; "move the mother to her own area with her chicks"; "the goal of my farm is selling eggs and chicks,
I don't intend on making my own flock"; "I'm spending most of my time selling chickens that no one wants and processing
them a season later"; "it's hard to find contracts and the new properties for sale."

Measured first, as a new player following the advice (`tests/new-player.js`, 40 farms, 6 seasons): crowded in 40% of games
in seasons 4 and 5; 13 chicks sold at $1; 6 birds listed and 4 of them processed; the contracts button 1,113px down on a
672px screen.

| Call | Why |
|---|---|
| **Places grow with the bird** (`PLACE`): a chick takes ¼ of a place (was ½), a pullet or cockerel ½ (was 1), a grown bird 1. A home counts part places and rounds up. | Three seasons from hatch to a productive hen, and you see each step coming. |
| **The stage is on the bird**: a tag on her row ("chick · ¼ place"), three steps on her card with this season's marked, pullets drawn smaller. Each home says what its young will need and when ("9½ needed in Fall"); the advice line and a to-do warn a season ahead. | Crowding was a surprise at dawn. Now it is a plan. |
| **Brood pen**: $12, one square, 4 places, only for a mother and her young; it can be locked, takes no runs. One tap on the family builds it and moves everyone. Any coop with room is offered the same way, with the reason first. | "An easier option." Moving the mother used to leave you to build, then move her, then find her chicks. |
| **A family stays a family** (`b.fm`) for the season after the chicks grow, so the group can be settled or sold in one tap. Moving a mother checks that all of them fit. | The job ends as easily as it began. |
| **The town wants chicks** hatched on your farm: 10, 8, 4 and 3 a season (Spring to Winter, `CHICK_WANT`) at $2 to $5 by breed, $1 more for a known pullet. Bought-in chicks don't count. | Selling chicks is now a business with a known demand. Reselling the hatchery's chicks can't be one. |
| **Not hatching is a choice**: one switch on the Flock tab (hens are lifted off the nest and lay on), and "Not hatching: lift her off the nest" on a broody hen's card. Nothing hatches that you didn't set. | An egg farm should not have to keep saying no. |
| **Who's buying** (`market.wants`): each dawn the other farms post what they need and can pay for. It tops the Market tab before you drive, and a bird's card and price sheet say who wants her. A wanted bird sells on the spot at today's full price. | Demand before listing. The sign makes the same check as the sale, so it is always true. |
| An unwanted bird can still be listed, with honest odds on the card (measured: about 1 hen in 4 and 1 rooster in 10 sell in a season). | A gamble is fine when you know it is one. |
| **The dealer pays two thirds** of today's price (was half), any bird, any time; a bird unsold two nights running goes to him instead of being processed. Processing by hand pays $3, an old hen $2 (was $5 and $4). | A sure quick sale, and no list, wait, process loop. Processing stays as a choice, no longer the best-paid one. |
| **Groups in one tap** (`sellBest`): chicks, spare roosters, old hens, a family, or any birds picked in the Flock tab, with the total on the button, each to whoever pays most. From home the button drives to market and sells. | Fewer taps. |
| **The Board** is a sixth tab on the bottom bar: contracts, farms for sale, and a way to who's buying. "New" when something goes up, then a count of what is open. It always says when farms for sale come (Eternal, each Spring from year 2). In a first game the tab is there from Spring; the guide's note still waits for Summer. | An obvious home that is on screen everywhere. |
| **A phone inside the shelf is 393x672**: the lot fits between the bars, the advice line is two lines (one on the smallest phones; a tap opens the rest), and on a 505px screen the lot opens with your first coop in view. Birds picked take one line and one sliding row. | Your coop started below the fold. |
| **Bots** plan for grown birds (a pullet counts as a full place), sell to whoever is looking first, and keep room for chicks on chick days. | They play the new market without gaining from room they would lose later. |

New player, same test, after: crowded 0% in every season; 0 birds processed; an egg-and-chick farm sells 21 chicks for
$47 and is worth $253 after 6 seasons (was $211), eggs only $245 (was $233), following all the advice $256 (was $219).
Sim, 300 games before → after: worth $370 → $381 (10th $207 → $214, 90th $532 → $539), careful
farms broke 20 → 15 of 900, errors 0 → 0; wins showman 28% → 28%, guard 32% → 29%, grower 41% → 44%.

## Dec 25 and 26, 2026: the steps that were never done (Less waiting, Why why why, Fix; Balance and Every test again)

A first-time player on a phone wrote down 20 places where they got lost, and a judge who saw only pictures listed 19
faults. The player's three worst: "I did not know how to win"; the coop-cleaning clock ran out before it was read, the
poor result used up the season's clean, and taps meant for the game built a $15 brooder; the neighbours' turns were
"eight actions in one sentence for a second". Andy, Dec 24: "You don't get to choose which steps we use." The calls
below are the builder's, made under "You make all calls" (Dec 20). Each one is Andy's to overrule.

| Call | Why |
|---|---|
| **How you win is said four times before the first tap that matters**: on the start screen, on the setup screen, on the first morning card and as the first step of the tour. The header always shows your place and your worth; a tap opens the standings. | "I did not know how to win." The goal was only on the end screen. |
| **The tour no longer starts by itself.** It is in the menu ("Show the tour", 5 steps). A finished game still marks the player as returning. | The first card now carries the goal, and a box over the lot took the first taps. In a first game the notes still come one at a time. |
| **In a game started from the screen your farm plays last each season** (`meLast`); the bot farms still take turns to go first among themselves. The engine's plain rotation is unchanged for every other game (all-bot games, the tests, old saves). | So every neighbour has played before your morning card, and the card can say what each did. Measured with a bot in your seat, 150 three-year games on the same seeds: in the plain rotation seat 0 ends worth $392 and the others $394, and seat 0 wins 27%; playing last it ends worth $380 and the others $399, and wins 23%. That is inside the noise of 150 games (about $10 either way); if it is real it is against the player, not for. Numbers under "Waiting" in README.md. |
| **Rival turns are not played line by line.** The morning card has one line a neighbour (what they lost, built and did at market, and their worth from last season to this), and a tap on a line shows that farm and everything it did. | "I could not follow the neighbours": 10 of 10 lines were up for under 50 ms a letter. Watching them was the longest wait in the game. |
| **Every Skip says what it skips**: "Skip the night", "Skip to my turn". The season card has none. | "I never pressed it, for fear of skipping the season." |
| **The last season says so**: on its morning card ("Last season. What you hold tonight is your score") and at market, where anything that pays back "next season" says it is too late. | "Nothing told me the last season was the last." |
| **The cleaning job opens on a Start card every time, and each of its four clocks starts on your first touch.** | The clock ran while the instructions were being read. |
| **A cleaning job that would not reach Clean (4 of 5) is not sent.** The card says where it would leave the coop, worked out on a copy of the game, with three buttons: Try again (free), Pay the crew, Keep it. The engine's rule is untouched: a coop is cleaned once a season. | "My one clean was wasted." First the engine rule was changed (a poor job did not count); that broke the rule tests/regress-coop-clean.js guards, so it was taken back and the choice moved to the card. |
| **Taps cannot fall through a job**: a result card ignores taps for 1.2 seconds (its ✕ is exempt), the lot ignores taps for half a second after a job closes by its button, and a building or upgrade can be undone from its message until you do anything else. Only the Undo button of a message takes a tap; the rest of it lets the tap through. | A dozen taps meant for straw closed the result and bought a brooder. Undo is for the tap that still lands wrong. |
| **The market trip is one press**: "The usual trip" sells the hatching dozens and the eggs and buys tonight's feed, and says first what comes in and goes out (played on a copy). Eggs and feed stay open; the stall, hatching and colour eggs, selling birds, buying birds, farm animals and prices fold shut under headings that say what is inside. | "The same four presses on a page fifteen screens long." It measured 11.7 phone screens. |
| **Why?** (`tell.js`). 22 kinds of question, each on the choice it is about: your place, the usual trip, feed, a bird for sale, selling a bird, a bird nobody wants, an old hen, time with a bird, a building, a predator, room, a contract and its pay, the fair, cleaning, hatching. One answer at a time; the button for the next answer is the next question; five answers at most; the last is always "The farm worth the most after Winter of year N wins." Every number comes from the engine, on a copy. No sentence is over 15 words. Plain facts (cash, eggs, feed, the season) have none. | Andy: explain it "as if to a 5 year old who can't stop asking why, why, why". |
| **A bird for sale says what she is worth now and later**: "Counts $4 of the $7 in your worth today. From next season lays about 9 eggs a season: $5." Why? goes on to when she pays for herself, counting eggs less her share of feed (a bag feeds six birds), and says "too late" when the seasons left are too few. A bird of yours says what the dealer pays, what she counts and what keeping her earns; "Why does nobody pay more?" says no farm is looking for her kind. | The brief for the step: "say what a bird is worth now, later, and why nobody wants it." "She is worth about $4 the moment she is mine ... Nowhere said." |
| **Building options say what they do to you**: "Cash $70 → $64. Worth $141 → $138." | Half a building's cost stays in your worth; nothing said so. |
| **A contract card is sentences**: "Have all by Fall night:", then each must with what you have ("✗ 3 show birds (you: 1)"), then "With all: best farm $24, others $6." Under 60 words a card. When you have signed your two, the other cards say so in place of a dead "Sign up" button. After judging, the card says which must you missed. | "I signed by guessing": the chips had no key. |
| **The wildlife survey counts a predator caught in a trap** (rule change). | Its own text says "fences, traps, locks, netting": a trap did not count. It makes that one contract a little easier for farms that trap: contract money in 300 bot games went $42 to $43 a farm. |
| **The fair has a "Pack the crate" button** at the top of its tab, naming who goes in; the tab says what 1st, 2nd and Best in Show pay. | The to-do said "Pack the crate" and there was nothing to press; no prize was named. |
| **The advice says what helps when nothing fits**: with a coop or run on the edge square a predator steps onto, it says a night watch or a dog's kennel beside it guards it, and an empty edge square says a coop or run there leaves no room for a fence on that side. The action comes first in the line. | "Put a fence or trap between the south road and what it would reach": there was no square between. |
| **The top of the screen**: the warnings show on the Lot only, in two rows at most (one on a phone 700 pixels high or less), tonight's first, the rest behind "+2 more"; the header is two lines; a first-game note stands in for the 💡 line unless the line is a warning for tonight; the to-do list opens over the lot; at night the news line sits in a strip above the lot; pop-up messages and "Saved" sit just above the bottom button. | The top block took 295 of 844 pixels on every tab, and messages lay over the farm. The farm keeps 40% of a 393x672 and a 375x505 screen (tests/regress-phone-fit.js). |
| **The header stays on the evening** until the next morning's card. | "The fair result showed the next season's header, then the game went back." |
| **Words**: dirt is "It gets dirtier every night: about 1 of 5 tonight, so Dirty in about 2 seasons if left"; a price that did not move is "held at $7"; "1 season selling"; a ticked "Time with the birds" says the visits were made; a coop's own card no longer starts "Beside coop A"; the cold snap card says what it does and that bedding is already on the bills; "Process her for the table: you get $3". | Each was a line the player could not act on or that was no longer true. |
| **On a computer** the whole lot fits between the bars, text is at most 680 pixels wide, and a tab's badge sits by its picture. | "The farm does not fit in the window." |
| **Small things**: the menu's buttons are one width with their notes under the label; the length buttons read "Short" over "2 years · 20 min"; "New game" is also under the final worth; the side labels on the lot sit between the way-in marks; the "3 OPEN" badge is larger; the weight slider is brick red; the egg job says what the red dot is; the predator card folds its small print under "More about a fox". | The judge's faults 9, 10, 13, 14, 15, 18, 19 and 8. |

Left as it is, with the reason:

- **The bird card and the coop card are still long** (judge, fault 8). Every line on them is a choice or a fact a test
  reads; folding them hides choices. Only the predator card was folded.
- **Two birds can share one square on the lot** (fault 9). A tap on the square already opens the coop's list of birds
  by name; making each bird bigger means a bigger lot.
- **Nothing says when dirt cost a bird a heart** (player, L16). The engine does not record why a heart was lost; the
  coop card now says how fast dirt comes and what it does.
- **The season report is not cut to three lines** (fault 6). Its button now stays on screen; which lines matter is
  Andy's call.
- **The grooming stall does not name the prize** (L15); the Fair tab does.
- **On a short phone the to-do head and the 💡 line are still cut** (2 lines at 672 pixels, 1 at 505; a tap opens the
  rest). Showing them whole takes the farm under 40% of the screen there.
- **No word list for pullet, cockerel, broody, Sex-link** (L8). The ⓘ on each bird for sale says what she is; a
  list of words is one more thing to read.
- **A hen's box in the egg job can be half empty** (fault 13). It shows her eggs only; the red dot now has its line.

Checks changed (none loosened): tests/explain.js (the tour opens from the menu, 5 steps, the first about winning; a 💡
line or a first-game note); tests/pacing-test.js (it asked for 5 beats, which the rivals' lines supplied; it now asks
for one beat for every thing the night queued, a fox's visit among them, none rushed); tests/pw.js and six
market tests open the folded sections before they look inside; tests/regress-contracts.js takes the bot's signatures
off the farm before it looks for the first-game note.

Balance after all of it (tests/sim.js): 300 games $381 a farm, 16 of 900 careful farms broke (just before: $381, 15);
1,000 games $387, 33 of 2,999 broke, wins showman 25%, guard 30%, grower 45%. No errors or stalls.

Open for Andy: whether the player should play last (the measured cost is above); whether a poor cleaning job should
count at all; which lines of the season report matter; whether the tour should come back by itself for a first game.

## Dec 26, 2026: the second look at the pictures

A second judge, from pictures only, gave the computer 7 of 10 (was 5) and the phone 6 (was 6): "old faults went, new
ones came." What the fixes of Dec 25 broke, in the judge's words: pop-up messages "now land on totals and main buttons",
and the farm "has been squeezed by more text above it". Each call below is the builder's, and Andy's to overrule.

| Call | Why |
|---|---|
| **A message waits for the card.** While a card, a job, a report or a Why? is open no pop-up message is shown; one that is already up steps aside. It comes up when the card closes (the last three are kept), with its Undo if it had one. Every message is still in "Just now" at once. A message stays 2.8 seconds (an Undo 6.2). | "Pop-up message covers the thing you need": the bills' total, "Start collecting", a nest box during a timed job. The "Milestone!" seen across five pictures was the picture script moving faster than 2.8 seconds, not a message that stays. |
| **"Start farming" sticks to the bottom of the setup page.** | "Start button off the screen on the small phone", with no sign there was more below. |
| **The fair result shows the ribbons you won**, and a tent when you won none. | "A blue 1st and a red 2nd ribbon above No ribbons for you this year." The birds walk in half a second apart, so a picture taken as the card opens is mostly blank; a second later it is full. Left as it is. |
| **Every thing you can build or add says what it brings later**: "Later: room for 2 more hens, about $10 in eggs a season"; "Later: stops a walking predator on that way in. A bird it saves is $4 of your worth." The numbers are the game's own (a Red hen's eggs at today's price, a bag of feed, a hen's value). A drop in place reads "You go 1st → 4th for now." | "True today, but it tells a new player not to build." |
| **A cleaning that falls short is titled "Not clean yet: ..." in brick red.** | "A bad result dressed as a good one." |
| **"What is this?" on a contract explains each must**: "The back strip is 2 more rows of squares behind your lot. Buy it on the Lot for $50. Empty strip squares are squares in those rows with nothing built on them." All 16 musts have a sentence. The empty-squares picture is a seedling, not a blank box. | "What is this? only repeats them." |
| **The clean-out crew's bill starts unticked when the coop is not due and you can still clean it yourself for nothing**, and says so; ticked, it says you could do it free. A coop that is overdue, or due by the end of Fall, is still ticked. | "Easy to pay by accident." The cost of the call: a player who ends the season without reading leaves that coop dirty for free rather than paying $3. |
| **The top of the Lot on a phone**: one row of warnings (tonight's first, a cold snap or an illness before the animals the farm's picture shows; with two or more tonight each shows only its name; the rest go behind "+3 more", which opens the list); the to-do bar; then a first-game note or the 💡 line, never both. Tonight's animal is named once in words: when the to-do bar leads with it, the 💡 line is only what to do ("Put a fence or trap between the west woods and the run of coop A."), otherwise the 💡 line names it. On a phone 700 pixels high or less the to-do bar and the 💡 line are one line each (cut with "…"; a tap opens them), and a first-game note stands in for the to-do bar until "Got it". | "Tonight's danger three times before you see the farm." Farm width on the first turn: 390x844 382 pixels, whole (the old game 382; Dec 25 297). 393x672: 313 pixels and whole (the old game 297 and cut off at the top; Dec 25 297 and cut top and bottom). The chip still shows the animal: it is the button to its card. |
| **Words on the farm are 13 units high** (11 pixels on a 390 phone): each side's name down its strip while nothing comes from it; when something does, the name stands level above the strip with an arrow, clear of the way-in marks. | "Too small to read comfortably." |
| **On a computer the notices stand in a column left of the farm** (Lot tab, 1000 pixels wide or more), and the night's line is shown in that column. The farm is 520 pixels wide (was 389). | "About 200 empty each side." |
| **"+3 more" is the same action as a warning chip** (it opens the list of them). | So a first Spring still shows 13 things to do, not 14 (tests/regress-first-game.js). |
| **The egg to-do reads "tap them in, or all at once (4 crack)".** | It was cut off on the to-do bar. |

Checked, and not a fault: "Fine (3 of 5)" then "dirty (1 of 5)" on the same coop was the picture script, which made
the coop dirty after the first picture so that the cleaning job had something to clean. The new pictures make it dirty first.

Left from the judge's list, with the reason:

- **The buying screen is long** (two paragraphs before the first bird; "hover" on a phone). Not touched in this
  round: every line there is read by a market test, and it wants a design of its own.
- **The coop card still puts breeding pairs before tonight's lock.** The same.
- **The egg job's counters are below the edge on a 393x672 phone.** Shorter nest boxes mean smaller eggs to tap.
- **A rival's facts are under its picture on a computer**; small untidiness (the close button on the corner of the
  yellow box, "Drive to market" touching the card below, "new" over the Board picture, the two-line "Pack the crate").
- **The contract score rows for the other farms are still pictures and numbers.**

Checks changed: tests/explain.js reads the first-game notes ("Got it") before it looks for the 💡 line, and takes the
fox's name from the to-do bar or the 💡 line; tests/regress-chore-taps.js gained the title check. New:
tests/regress-looks-two.js (26 checks; 13 of its first 25 failed on the game of Dec 25, and 13 on the game before it).
tests/regress-goal-rivals.js waits half a second for the morning card to stop growing before it measures it.

## Dec 26, 2026: the last faults before version 15

A first-time player finished a whole Short game on a phone (won, never stuck: 0 blocked, 7 confused, 8 slowed) and a
third look at the pictures gave the phone 7 of 10 and the computer 7. Each claim was checked in the game before
anything was changed. Check: tests/regress-round-three.js (100 checks; 76 of the 98 it reaches fail on the game of Dec 26).

| Decision | Why |
|---|---|
| **One line at the top always says tonight's worst open danger and what to do**: "Possum tonight, 3 ways in open: lock coop A ($6), or put a fence or trap in its way." It is the first thing under the header on every tab, in a red box, never cut short, and a tap opens the animal's card. Worst means: the walking animal with the most ways in open; then a hawk or owl over a run with no netting; then feed short for tonight. When a broken fence, a sprung trap or a broken lock is what leaves the way open, the line says to mend it ("repair the fence along the field ($2)"), not to build another. With nothing open, the 💡 hint has the line as before. | "The chips say Cold snap and Feed, the to-do bar says Collect eggs, the hint says Feed": the possum with 7 ways in was named nowhere. A cold snap and a sick bird are not on the line: both are paid for with the bills, already ticked. |
| **Chips, to-do and hint agree with it.** That danger has the first chip; after it, as before, what the farm's picture does not show (a cold snap, an illness, the feed), then tonight's other animals. The open to-do list starts with it. The to-do bar goes on to the next job ("Then: Feed: 0 of 2 bags for tonight"), so the danger is said once, not twice. | The judge's own suggestion; "the same danger three times" was a fault of the round before. |
| **On a phone, while a first-game tip and a danger line are both up, the to-do bar waits for "Got it"** (on a 393x672 phone the row of warning chips waits too). The top of the screen is then two things: the danger and the tip. | With all four the farm shrank to 363 pixels on a 390 phone. Tried first: the tip waiting for the danger. tests/regress-first-game.js and regress-contracts.js showed what that costs: a player who leaves the fox alone would never see a tip, so the tips stay. |
| **"Drive to market" asks first when eggs in the nest boxes would crack**: "60 eggs are still in the nest boxes. Drive off now and you grab them in a rush: 6 of them crack", with "Collect them by hand first" and "Drive now: 6 crack". The same from a bird's "Drive to market and sell". When none would crack (a handful of eggs), there is no question. | The player lost 14 eggs "and nobody told me". The claim was half right: a message did come up and "Just now" listed it, but only after the eggs were gone, and it looked like any other message. |
| **The bills name every egg that goes bad tonight**, also the odd ones under a dozen after a trip. | The only other place the egg count fell without a word before: under 12 left-over eggs spoiled with no line at all. (Rats, a possum, a snake and eggs left in the nests were already said in the night and on the bills.) |
| **A snake that can take nothing is not shown in red.** The way-in preview now asks what the night asks: are there eggs, chicks or eggs under a sitting hen? With none, its marks are green dots, its badge reads NO FOOD, and no to-do or top line names it. **Every animal's card says what it eats first**: "It eats: eggs and chicks only, never grown birds. You have none of that tonight: it will find nothing." | "3 OPEN and a red line mean I will lose something." The rule is unchanged: the picture now matches it. The rival farms read the same preview, so a rival no longer spends a visit or a trap on a snake that can take nothing. |
| **The last night shows only what counts.** Left out: a coop gone dirty, a missed clean-out, a hen who stopped laying, a broody hen, a bird nobody bought, bossing, squabbles, a bird fallen ill, an escape; and the advice at the end of a line ("repair it ($2)", "Reset the trap"). **"The last season is over" lists each contract judged that night**, with the winner, your points and what you missed, and has one button, "See who won". Cards before it say "Skip to the end". | "I never heard whether I won my last contract"; "the game gives me chores after the game has ended". |
| **Each choice for a hen who has stopped laying says what it does to cash and worth**, from the game's own sum: keep ("Cash stays the same. Worth stays the same: she counts $4. She eats about $3 of feed a season."), for sale ("Nobody is buying: farms never buy a hen who has stopped laying. Unsold for two seasons, she goes to the dealer for $2."), sell now, process. **Up for sale counts as decided**: the to-do and the hint stop asking. | "Four buttons, none with what it does to my worth." The sale button stays, with the truth on it: taking it away would change what a player can do. |
| **Fair tab on a phone: a rival's bird and farm have a line of their own**, the estimate and the verdict under them. **A tie says how it was decided**: "A tie on 13 goes to the better show score: Twinkle 7, Ruby 6." | "Featherstone and 4 overlap"; "I won a tie and don't know why". The rule was already: total, then show score, then the order of the farms. |
| **On a computer the to-do box has the column's whole width** (320 pixels), Morning and Just now under it; the night's message has its button under the words; the side panel runs down to the End button and fades out at its edge. | "Five short lines in a narrow box, cut at 3 o..."; "two or three words wide beside Skip the night"; "cut through the middle of a line with an empty band beneath it". |
| **On a phone the farm is never under 300 pixels wide**: a tall farm (the back strip, the memorial strip) scrolls instead of shrinking. The to-do bar has two lines on a short phone. | "About 230 wide, squares about 33 pixels" on the 393x672 phone. |
| **The to-do list**: tonight's animal, then the feed, then the eggs; one line for all the eggs on a farm with two or more coops ("Collect eggs (3 coops, 93)"), one for all the broody hens; a milestone that is close stands under the jobs with its own heading ("Nearly a milestone (a goal, not a job)") and is not counted with them. | "12 to 15 lines in year 2 ... milestones that look like jobs." |
| **A price that held says why**: "eggs held at $6 a dozen: Winter eggs are usually $1 dearer, but farms sold 31 dozen and the town usually buys about 12, which took the $1 off again." | "The egg price reason argues with itself." |
| **The market page says "Room at home for 0 more birds ... build a run or a coop on the Lot before you drive"** right under the Drive button. **A bird whose feed is more than the store and the truck hold says so on its row**: "+1 bag of feed tonight: you would have 2 of 3." **"Hover" is said only where there is a pointer to hover with.** | L12, L13 and the judge's "Hover included". The room was already said, lower down the page. |

Claims that were not as written: the eggs lost on the way to market were announced (after the fact); the room for 0
birds was on the market page (far down). Everything else was as the player and the judge said.

Left, with the reason:

- **The morning report's length, the long buying screen, one round trip for each run's netting** (L9, L10, L11): not
  in this round, by the lead's word. So is making the rival farms keep up: only measured (numbers in the lead's report).
- **A side's name under an entry mark when two animals come from two sides** (one picture on a computer). Seen once;
  moving the name means drawing the side strips again.
- **A tall narrow note beside the portrait on a bird's card on the small phone.** Minor, by the judge's own word.
- **On a computer a long open to-do list still ends in the middle of a line** at the bottom of its column (it scrolls).
- **The egg job's "Collect all" under the edge on the small phone, a rival's facts under its picture on a computer,
  the coop card's order, small untidiness**: as in the round before.

Checks changed: none loosened. tests/regress-round-three.js is new. Three older files answer the new question
before a drive ("Drive now"), as a player would: tests/pw.js (its `press` helper), tests/smoke.js and
tests/regress-sound.js. Without that the two walked through their seasons without ever reaching the market, and
smoke.js still printed a pass: it counts turns taken, not seasons ended. The order of the warning chips changed in one way
(the animal on the top line now has the first chip); the cold snap still follows on the row, as
tests/regress-loose-ends.js wants.
The bots' games moved a hair with the snake preview: 300 games give the same average worth, $381, and 17 of 900
careful farms broke where 16 did.

## Dec 26, 2026: rivals that keep up (version 16)

A first-time player won a Short game $555 to $262, $191 and $111, was $253 ahead before the last season, stopped
reading what the farms did and called year 2 work. Andy: "fix the rivals in chicken math next". What was promised: a
real race in year 2; a good player can still win; no rival that slides backwards; the morning card says who is
catching up and how; no cheating (no free money, no hidden bonus, nothing a player could not know) and no rule that
holds the leader back.

**Measured first.** tests/good-player.js is a stand-in for that player: a frozen copy of version 15's rival with the
winner's habits switched on one at a time. tests/race.js plays it (and a beginner) against the rivals. Against version
15's rivals, Short game, 3 rivals, 150 games: it ends on $463, wins 89 games in 100 and is $116 ahead at the dawn of
the last season. $555 or more comes in 12 games of 100: the player's own game was a good one of its kind.

| Habit, added one at a time | Ends on | What it is worth |
|---|---|---|
| A version 15 rival's head in the player's seat, "Collect all", no fair games | $289 | wins 31 in 100 |
| Eggs collected by hand (none crack) | $316 | +$27 |
| The fair games played well | $345 | +$29, and $13 off the best rival |
| No kennel, tractor, pond or school | $341 | −$4 |
| Defences only for the animal that comes tonight | $374 | +$33 |
| A young show bird in Summer, the visits spent on the birds entered | $385 | +$11 |
| Planning: room built before the market trip from the egg money to come, the real bills kept back, every place filled | $453 | +$68 |
| The best layers first | $463 | +$10 |

So about $56 (and $13 off the rivals) is the player's own cleverness with eggs and fair games. That stays theirs: a
rival's eggs still crack 1 in 20, 15 or 10 and its fair game is still a chance table. About $118 was play any farm
could copy. The guess in the last report (rivals stop investing in the last year) was wrong as the main cause: the
rivals never grew in year 1 (7 to 9 hens all year, about $35 on defences for later nights, extras and idle money),
and their old starting hens retired in year 2.

| Decision | Why |
|---|---|
| **A rival goes all in when it is behind.** Each farm reads what the Rivals tab shows everyone: worth, hens, room. If another farm is $25 or more ahead, has 2 more laying hens or 2 more places, it stops being careful (`CMBot.behind`). All in means: only tonight's real bills and $14 stay in the tin; room is built before the market trip out of the egg money it is about to make; every free place is filled with its style's best layer; dens and tonight's animal are paid for with the last dollars; defences for later nights, kennel, tractor, pond, brooder, incubator and school wait until after the trip and need the old careful cushion. Level again, it is careful again. | The $118. Nothing is given: the same prices, stock, dice and cracks. Tried first: a trigger on worth alone at $40. It fired too late, because a lead is hens and room for a year before it is money. |
| **Every farm opens all in (Spring of year 1).** | With a one-season wait the good player still won 83 in 100, $69 ahead. A farmer who has farmed before does not start by sitting on $70. |
| **A farm with fewer than 6 laying hens is all in too, with a $2 cushion, and lets the land payment wait** while it owes less than two payments. | Rivals under a new farm's worth ($141) at the end: the first all-in versions made 4 to 6 in 100, most of them farms that had lost birds and then sat on their money. |
| **A hawk or owl that comes back is tonight's job in both moods**: nets on the open runs before anything else. | A fault in version 15 that the faster game showed: the farm saved for later nights while the same owl took a bird every night. |
| **The three styles still show.** Grower: Reds and Leghorns, new coops, chicks. Guard: Barred Rocks behind fences, locks, nets and tracks. Showman: Barred Rocks and Easter Eggers when all in, Silkies and Orpingtons when level, a young show bird each Summer and the ribbons. | Asked for. At the end the grower is worth $369 on average, the guard $317, the showman $305 (Short, 3 rivals, 150 games), so the order a player can learn is the same as before. |
| **Ducks are the guard's, in a long game.** All in, only a guard that no farm is $25 ahead of digs a pond (from Fall of year 1, with 7 seasons or more to go, 8 laying hens, and the money for a drake and a duck counted before it digs); the drake and a first duck are bought before the hens, one place on the pond stays free for ducklings, and the brooder and incubator come before the hens' room. A careful farm keeps the old rule. No rival farm digs a pond in a Short game. | Andy, Dec 21: "teach the bots to hatch ducklings", with a check (ducklings in 1 all-bot game of 4). The first all-in rivals hatched them in 9 games of 300: the money went to hens, and ponds dug after the trip stood empty. But ducks, drake, brooder and incubator cost a farm about $50 of its race: with every grower and guard digging from year 1 the good player won 78 Standard games in 100 and was $98 ahead. So they went to the style that plays safe. Now: ducklings in 126 of 300 all-bot games, and the table below. |
| **No difficulty setting, and no rival that plays worse on purpose.** | Andy does not want settings. See the conflict below. |
| **One line a rival, from dawn to dawn**: "Gained $41 on you: 4 new Leghorns." / "Fell $12 back: lost 1 to a hawk." / "Kept pace with you: a new coop." (`CMTell.race`, worths kept in `st.wd` at each dawn). It stands on the morning card in place of the list of what the farm did (a tap on the line still opens the farm and all it did), and on the Rivals tab under each name. A farm that gained has a gold line and ▲. In the first Spring, and in a save from version 15, the old line shows. | Asked for; and the old line was a list of deeds without the one number that matters. The dollars are the two farms' own worths, the reason is the biggest thing that farm did in public: ribbons, a contract, birds brought home, a coop or run, egg money; for a fall, birds lost, hunger, or what it paid for. Checked against the events in tests/regress-rivals-race.js. |
| **"What is this farm up to?"** beside the line on the Rivals tab: "Maple Hollow is worth $286, you $219. A farm that sees another get ahead stops saving and buys hens." Then "Why do more hens matter?", then how you win. | A rival's plan is now a rule of the board, so it is said. It names the rule every farm follows, never the farm's hidden style. |
| **The morning card opens on your place and the rivals, then "We lost" and last night (with eggs lost from the nests), then what the contracts paid, then the eggs line and tonight's hint. The rest is folded shut under "The rest of the news (7, 2 to see to)"**: who laid most, the helpers, hatchings, moods, broody and old hens, sales, prices, dirty coops. | The first-time player's finding L9: "place, last night, what I won; fold the rest." Before, the card ran to three phone screens. The heading counts the lines and the warnings, so a warning is not hidden without a word; every one of them is also a job on the to-do list. |

**The targets, 200 games each (tests/race.js targets 200).** Before = version 15's rivals, after = version 16's.

| Game | Good player wins (aim 50 to 65) | Ahead of the best rival before the last season (aim $60 or less) | Rivals under $141 (aim 1 in 100) | Rivals lower than a year before |
|---|---|---|---|---|
| Short, 2 rivals | 90 → 63 | $121 → $28 | 2.8 → 0.8 | 6.5 → 2.3 |
| Short, 3 rivals | 87 → 56 | $111 → $15 | 2.5 → 1.0 | 9.0 → 2.8 |
| Standard, 2 rivals | 93 → 64 | $258 → $57 | 2.5 → 1.3 | 9.0 → 5.8 |
| Standard, 3 rivals | 88 → 62 | $227 → $29 | 3.0 → 1.5 | 8.2 → 5.5 |

Three of the four aims are met at every table size but one: rivals under $141 in a Standard game are 1.3 and 1.5
in 100, not 1. Standard with 2 rivals sits at the edge of two aims (64 wins, $57).

The good player ends on $413 to $422 in a Short game (before $456 to $461) and $573 to $577 in a Standard game
(before $694). They did not get worse: the egg price falls when every farm sells more, and the best birds sell out.

**The conflict: the beginner.** The aim was 20 wins in 100 against 3 rivals. It was not met before and is further off
now. A scripted beginner who plays the whole game (Collect all, one coop too few, two hens a trip, never hatches) won
2 Short games in 100 against version 15 and wins 0 to 1 now. A player who follows the game's own advice for six
seasons (tests/new-player.js) was ahead of every rival in 22 of 100 and is in 5 of 100 now. The two aims pull against
each other, because what beats the good player is rivals that grow from the first Spring, and that is what a beginner
cannot follow. Tried: rivals that only go all in against the person's farm, not against each other. Beginner 9 in
100 by the advice measure and 3 in 100 in whole games, but the good player wins 79 in 100 and is $70 ahead (Short) and
$130 ahead (Standard, 2 rivals). Chosen: the race, since that is what this version is for. What would help a
beginner without a setting is better advice (the game telling a new player to build room before the trip), not
weaker rivals; that is a job for the next version.

**Still not fun in year 2**, as far as the numbers can say: in 21 to 24 Short games of 100 and 38 to 45 Standard
games of 100 the good player is still over $100 ahead before the last season; a rival that lost its birds twice can
still end low (1 in 100 under $141); and the last season has nothing to decide but selling. The race line tells
who is coming, but nothing lets a player answer a rival directly.

**Checks.** New: tests/regress-rivals-race.js (47 checks: words, plan, race, card and tab at three sizes),
tests/good-player.js, tests/race.js. tests/new-player.js gained two totals (the best rival's worth, and how often the
player is first). No check was loosened. Three old tests were changed, each after looking for what was wrong:

| Test | What was wrong | What changed |
|---|---|---|
| tests/regress-tell-me.js | It rightly failed: the new question "What is this farm up to?" had no walk. | The question is walked for every rival, and the race line joined the words that must not change when hidden things (hearts, styles, the dice) are scrambled. Stricter. |
| tests/regress-graveyard.js | It starves a flock on one fixed seed and then needs Clover alive after her mother. Who starves is the dice's choice, and the dice move with the rival's play: with the new rivals Clover died too, and the card check failed on a bird that was not there. | The hard winter is played from the first seed (4343 on) where Clover outlives Mabel and more than 12 birds are lost. Every check is as it was. |
| tests/regress-prices.js | Its helper gives every farm 20 more birds after the last farm has already said which bills it pays, then applies that answer. Version 15's rivals had spare money and got away with it; a rival that keeps only tonight's bills was refused by the engine (rightly). | The farm is asked again after the birds arrive. Every check is as it was. |

tests/regress-bots-new-stuff.js failed on the first all-in rivals (ducklings in 9 of 300 all-bot games, 1 in 4
wanted). The check stands; the rivals were changed (see "Ducks are the guard's" above) and 300 games pass.
tests/regress-brood-move.js failed twice at 375x505 in a run that was stopped half way, and passed in the two full
runs after it with no change to it or to the screen it tests; it is worth watching.

**All-bot games after the change** (tests/sim.js, 1,000 games of 3 years): $438 a farm (was $387), 17 of 2,999 careful
farms broke (was 33), no errors or stalls. Wins by style: showman 19%, guard 28%, grower 53% (was 25, 30, 45). The
grower gained most; the gap between the styles is wider than it was and is Andy's to weigh.
