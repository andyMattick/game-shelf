# Chicken Math: judgement calls

Every place where the board game notes were vague, would be slow on a screen, or needed a number, and what the game
does instead. All numbers live at the top of `engine.js`, so each can be changed in one place.

## The game as a whole

| Call | Why |
|---|---|
| 1 player against 2 or 3 bot farms (player's choice) | The market, predators moving between farms and buying from other farms need rivals. |
| Seasons in years: Short 2 years, Standard 3, Long 4 (8, 12 or 16 seasons) | A season is about 2 to 3 minutes of decisions plus about half a minute of news, so Standard lands near 30 minutes. |
| The loop each season: Home (look after the farm), Market (buy), Sell (orders and spot sales), with the county fair once a year | The owner's description of the feel (Dec 20): home, then market, then the fair. Tabs are named for it. |
| Winner: the farm worth the most at the end = cash + birds, eggs and meat at today's prices | The notes have two goals (most money, most prizes). Fair ribbons pay cash prizes, so both goals feed one number and nobody has to sell out the flock in the last season. Ribbons are also counted and shown, and break ties. |
| Money is meant to stay tight | Owner, Dec 20: you keep running low and have to sell to afford feed and repairs. Feed is due every season, improvements wear down every Spring, rats and disease punish skipped cleaning. Measured: careful bot farms start 10 to 36% of seasons short of next season's feed plus $10; a careless farm loses money and 1 in 6 end broke. A header warning and a to-do line appear when cash is below next feed plus $10. |
| Start: $120, one coop (door, roof), one flock of 10 laying hens with a rooster, 4 seasons old | Enough to buy chick training or a second coop in Spring, not both and chicks too. Old enough to lay at once and to become pets in year 3 (for the fair). |
| The turn order rotates every season | Rival orders and the shared chick supply would otherwise always favour the same farm. |
| Eggs are counted singly but sold by the dozen; loose eggs spoil | Keeps the dice-per-hen rule and makes the "math" visible; prices read naturally per dozen. |

## Flocks and birds

| Call | Why |
|---|---|
| Flock limit counts hens only: 10, 15 with a rooster, 20 with a mother hen (20 if both) | As written; the specials are extra. |
| Over the limit at the start of a season: roll a die, lose that many, but never below the limit | "Survival roll each season until under the max" with a cap so a single bad roll is not worse than being at the limit. |
| Merging rolls a die: lose (roll minus 1) birds and take a danger token; no roll if either flock has a mother hen | "Dice roll to determine survivors." A 1 means nobody lost. |
| Adding a rooster or broody hen: roll a die, lose half the roll in hens (round down), danger token if any lost. Mother hens join with no roll | The notes give a roll for roosters and broody hens and say mother hens make merging free. |
| One of each special per flock; extras wait in a "spare pen" and must be placed, sold live or processed during the season, or they go for nothing at the end of it | "Must be moved to another flock, sold or processed", "unsold removed for no profit". The checklist warns before you end the season. |
| Age is tracked per flock in seasons; a merged flock takes the oldest age | As written. Chicks can join in any season (bought, hatched in the incubator, hatched by a broody hen) and their own flock keeps its own age, which answers "add chicks in any season and still track their growth". Chicks merged into an older flock take its age (a simplification). |
| Laying: from the 3rd season of life; each hen rolls a die and lays 2 eggs per pip | One die per hen as written; doubled so a hen pays for her feed (about 7 eggs a season against $1 of feed). |
| Laying modifiers: Winter halves (lights: 3/4); hens 9 to 12 seasons old lay half; 13+ seasons are pets (no eggs, a survival roll each season: lose a fifth on 1 or 2); each danger token halves again; water +10% / +25% | "After age 4" read as the hen's 4th year of laying life would never happen in a 3-year game, so the ages are in seasons, scaled so old hens and pets appear in a 3-year game. |
| Straight-run chicks are half roosters, revealed when the flock starts laying (2 seasons); one stays as the flock's rooster, the rest go to the spare pen | The notes' "determine sex (pay extra)" is the chick-training option to find out sooner. |
| Meat chickens: their own meat coop, one flock of up to 20, lay once at 4 seasons, then are processed automatically into processed birds | As written. Cockerels revealed in a meat flock are processed with them. |
| Broody hen: sits on up to 10 fertilized eggs (yours or bought); they hatch next season (each egg hatches on 3+) into her flock with no roll | As written; the hatch roll is the "survival roll". |

## Chick training, incubator, heaters

| Call | Why |
|---|---|
| Chick training ($30) is one brooder for up to 20 chicks; they stay at least 1 season and must leave by 2 (if you don't move them, they go to the first pen with room, else join the smallest flock) | Keeps chicks from piling up in the brooder forever. |
| Training options: sex them ($1 a chick: cockerels go to the spare pen), vaccinate ($1 a chick, once: immune to disease), train specials once per brood ($5: a 5 is a broody, a 6 a mother hen; special feed $10: pick one, succeeds on 4+) | "Develop mother hen, broody hen with dice rolls"; "special feed allows choice in specialization rolls". |
| Heater: a flock under 4 seasons old in a pen without a heater rolls every season: up to all lost at 0 to 2 seasons, up to half at 3 | As written ("up to all in the first and second season, up to half in the 3rd and 4th"); the brooder needs no heater. The pasture can't have one, so chicks belong in coops. |
| Incubator ($25): up to 24 fertilized eggs, hatch next season (3+ on a die) into the brooder or a new flock | Simple and visible. |

## Housing and improvements

| Call | Why |
|---|---|
| Coop $40 holds 1 flock; extension $30 makes it 3; pasture $50 holds 10 flocks (one per farm); meat coop $35; up to 6 coops | As written, with prices chosen so growth competes with feed and repairs. "Bigger coops allow more chickens" is the extension. |
| Improvements are per pen: door/lock, dig guard/buried mesh, fence/strong fence, roof/reinforced roof, feeder/sealed feeder, waterer/water station (basic $4-5, advanced $8-10); heater $6, lights $5, mobile grazing $8 (pasture), trap $4 (up to 2), cleaning $2 | The notes' list. |
| Every Spring advanced drops to basic and basic wears out; heaters, lights and grazing are gone; traps stay until used | "Must be replaced at the start of every new year (advanced turns to regular; regular is removed)." |
| Cleaning is bought each season and protects the next season (no disease roll, no rats, snakes do half) | "Cleaning must be done each season." |
| Rats: a pen with flocks, no feeder and no cleaning adds $3 to the season's feed bill | "Feed containers reduce rats." |
| Disease: an unvaccinated flock in a pen not cleaned last season loses a quarter on a 1 (water station: never) | "Cleaning reduces disease", "water reduces disease", "vaccinations protect against basic disease". |
| Lights: Winter laying at 3/4 instead of 1/2, and each flock in that coop takes a danger token | As written ("medium level", "earn a danger token"). |

## Predators and danger tokens

| Call | Why |
|---|---|
| One new predator each season (from the first Spring); its kind is weighted by season (hawks in Spring/Summer, owls in Fall/Winter, foxes in Winter/Spring, snakes in Summer) | "Draw for a new one each season." |
| A predator that eats (birds or eggs) stays and attacks again next season; one that gets nothing leaves; at most 3 about | "They remain until they stop eating chickens." The cap stops a pile-up. |
| Which farm: roll a die over the farms; if that farm has no danger token and another does, roll once more and take it. A returning predator looks for tokens of its own kind | The notes' reroll rule, applied once. |
| Which flock: any flock it can reach, at random (hawks: pasture flocks and coops without a reinforced roof; snakes: young flocks or farms with eggs) | "Roll to determine which coop." |
| Kills: hawk up to half (half × roll/6), owl and fox up to the whole flock (roll/6), raccoon up to 10 (10 × roll/6), possum 1 or 2 birds and 2 eggs, snake up to half the stored eggs and up to half a young flock | The notes' maximums, scaled by one die. |
| Order of defence: trap catches 4 (ground predators) and is used up; rooster fights off 5, mother hen 3, broody hen 2 (not against owls, which come at night); then each improvement that works on that predator halves what is left, and an advanced one keeps it out | The notes' order (traps, roosters 5, mother 3, broody 2, then improvements). "Halve, or stop if advanced" makes the levels matter and is easy to read in the news. |
| Danger tokens are on flocks, at most 3 each; one for any bird lost to a roll (predator, cold, disease, crowding, merging, adding a special, hunger) or eggs eaten; one comes off at the end of a season in which the flock lost nothing and never rolled to survive | Combines "removed if no chickens killed that season" and "1 removed when the flock didn't roll for survival" into one gentle rule; removing all at once made tokens meaningless. |
| Snakes also eat from the eggs gathered that evening at a farm they raided | "Will eat up to half the eggs every time you gather." |

## Feed

| Call | Why |
|---|---|
| Feed is paid at the start of every season (including Spring) from cash: store $1 a bird, organic $2 a bird, feed crops $6 a flock (the "crop cards"); chicks in training eat free | Paying a year up front in Spring was a big hidden lump; per season keeps the pressure steady. |
| Organic feed makes every egg organic (+$3 a dozen at the market, organic orders); feed crops make eggs from pasture flocks free range (+$2, free-range orders) | As written. |
| Short of money for feed: pay what you have; about half the unfed birds starve (largest flocks first) | "Run out of food, lose chickens." |

## Market, orders, money

| Call | Why |
|---|---|
| Shared supply each season: hatchery chicks 60/30/10/0 (60% straight run, 40% pullets), feed store straight run 20/20/0/0, farmers market fertilized eggs 36/24/12/0 | The notes' "most / medium / low / none". |
| Prices (start, low to high): eggs $8 a dozen ($5-14), fertilized $14 ($9-20), straight-run chick $3, pullet $5, laying hen $9, rooster $11, mother hen $30, broody hen $22, processed bird $6 | Chosen so a hen pays about $4 a season over feed and a careful farm grows slowly. |
| Prices move once a season: eggs up when every egg order was filled, down when 2 or more expired or the market was flooded with spot sales; chicks and fertilized eggs up when sold out, down when lots were left; meat with its orders | The notes' supply-and-demand rules. |
| Orders: 5 or 6 open at a time, each lasts 2 seasons, first farm to fill it gets it: supermarket (8-16 dozen at the egg price), restaurant (4-7 dozen, +$2), farmers market (2-4 dozen, +$4), organic and free-range buyers, backyard hatchers (fertilized), restaurants (processed birds), private buyers (roosters) | "Supermarkets pay less but take larger orders; restaurants medium; farmers markets more money, smaller orders." |
| Spot sales at the market any time, at the market price; processed birds keep (freezer); eggs keep one season | "Eggs last until the end of the next season." |
| Private sellers: 2 or 3 offers a season (a rooster, a mother hen, a broody hen, or 4-8 laying hens) | "Roosters only bought and sold by private sellers"; "special chicks" became these special birds. |
| Selling live: the birds are listed; farms later in the turn order can buy them; at the end of the season a die decides if an outside buyer comes (2+ in Spring, 3+ Summer and Fall, 4+ Winter). Unsold hens go back to their flock if it has room, unsold specials to a flock without one; otherwise they are gone | "Selling pays more than processing but if no one buys them it is a loss"; "take the animals back if you can". |
| No haggling with private sellers | Negotiation doesn't work well against bots on a phone. Fixed prices that move with the market stand in for it. |

## The county fair

| Call | Why |
|---|---|
| One fair a year, at the end of Summer or Fall (chosen at random at the start), announced on screen from the start of the game | "Happens at random times." Known a season ahead so you can prepare. |
| Six of the eight categories each fair: 3 public from the start, 3 secret until the show | "3 achievements are public knowledge, 3 revealed at time of show." |
| Categories: oldest flock, most chicks (first-year birds), safest farm (fewest birds lost since the last fair), most chickens, most fertilized eggs in storage, most roosters, oldest pet flock, most pets | The notes' list. A category nobody has any of gives no ribbons (except safest farm). |
| Ribbons: 1st (blue) $25, 2nd (red) $10; with 2 farms only 1st; ties share | With 3 ribbons and 4 farms nearly everyone placed every time; fewer ribbons make them count, and keep prize money from undoing the money pressure. |
| The fair is a big moment on screen: ribbons, every category's winners, secret categories revealed | Owner: the fair is a highlight, about the animals. |

## Bots and pacing

| Call | Why |
|---|---|
| Three hidden bot styles: grower (more chicks, a pasture, a meat coop), guard (locks, fences, cleaning, vaccines), showman (organic feed, specials, roosters, chases the fair). Styles are dealt at random and never shown | Different rivals each game. Measured win rates in all-bot games: guard about 45%, grower 35%, showman 20% of the games they play. |
| A rival plays its whole turn, then the news plays it back a step at a time (about 0.9 s a line, 2.4 s for big moments). Runs of small purchases read as one line | The shelf rule that bots are watchable, without a minute of waiting per rival. Skip jumps to your turn; Fast bots (menu) shortens the beats. |
| No online play, no pass-and-play | One player against bots was the brief. |

## Open questions for you

1. **Score:** is "worth at the end" (cash plus birds at today's prices) right, or should ribbons count separately (for example, the most blue ribbons wins outright, money breaks ties)?
2. **How tight should money be?** Right now a careful farm roughly triples its worth over 3 years and a careless one goes backwards. Tighter means fewer chicks and more selling; looser means bigger flocks.
3. **"After age 4":** did that mean 4 years, 4 seasons, or something else? The game uses seasons: half eggs from 9 seasons, pets from 13.
4. **Feed timing:** pay every season (now) or buy a year of feed in Spring as in the notes?
5. **Negotiating with private sellers:** worth adding (offer a price, the seller rolls to accept)?
6. **Danger tokens:** one off per quiet season (now) or all off after a season with no kills?
7. **Heaters:** should first-year chicks in the pasture be allowed at all? Right now they can go there but always roll against the cold.
8. **Pets:** should pets earn anything (petting zoo money, fair entries) besides the fair categories?
9. **Two-player or family mode:** pass-and-play for 2 to 4 people on one device would fit the board game. Wanted?
