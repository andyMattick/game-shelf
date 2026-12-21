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
| Fox, raccoon, possum and snake come in on the ground, from the field (raccoons and possums also from the road), down one column. Hawks and owls drop on runs without netting. | A column is a simple rule you can read on the grid, and it makes where you put fences and traps the defence decision. |
| A threats list shows each danger, how far off it is (tonight, next season, by season) and what stops it | You plan for something you can see coming. Every row names its fix. |
| Tonight's ground threats are drawn on the lot: a dashed path down their column to the first thing they reach, labelled FENCED, TRAP SET, LOCKED, SAFE or OPEN! in green or red. Sky threats circle over the field. | The forecast becomes a picture. `wouldMeet` works out the result with no dice, so the label never lies, except for the fox's dig, which is shown as "FENCE 5/6". |
| A fox digs under a fence on a 6 | Careful farms never lost a bird, so losses never got personal. One chance in six keeps the fence worth building but not a guarantee. A trap is the sure answer. |
| A predator that gets a meal makes a den (at most 1) and comes back down the same column | Losses repeat if you don't fix them, and you know exactly where to put the fix. |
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
| The night plays out on the lot: predators walk their column, stop at a fence or get in, birds are taken by name | Watching it happen is what makes it personal. The screen shows the night before the new season, and the morning card waits for a tap. |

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
