# Dead Reckoning: design (map version)

A game by **Sam Mattick** (credited on the shelf card, Dec 20, 2026).

A one-player survival journey. The world has ended in a zombie outbreak. You lead a small band of people on foot across
a hand-inked map to one far place, and the dead come along behind you. Every day you pick a **real place on the map**
to walk to: a pharmacy, a church, a river bridge, a farmhouse. Your people walk there behind you as a line of
little figures. What happens there, and who comes out again, is up to your choices and the dice.

It is built from the first version (the claude.ai artifact "Dead Reckoning"). That version's writing stays: regions,
buildings, 10 backgrounds, 18 roles, traits, secrets, 5 goals and 111 endings. What changes is how you travel, how you
see your people, and how you see your supplies.

## Andy's words (Dec 19, 2026)

- "I'd rather build it with a map that you are physically moving with a [Fellowship] feel? Choices are literal
  locations with side quests? I think stats and resources should be more obvious too."
- The world: **zombies, with an old-map feel** (not fantasy).
- Tone: **keep it grim.** The shelf card gets an age note ("Grim: death, loss and hard choices. For older players.").
- The map: "I love parchment with an army following ... I want people to get attached to people and for decisions to
  feel weighty ... with randomness."

- Later the same day, after seeing the map mockup: "I'm fine for this for now... spend more time in the layers of
  the game then how it looks... make this baby a multi layered onion."

The feeling to hit, in one line: **a long walk with people you come to love, where every fork in the road costs
something.** The journey epics this borrows from have no names in this game: the feel is our own (Names, below).

## The layers (the onion)

Each layer is simple alone. They are built to press on each other, so most choices touch three or four at once.

| Layer | What it is | What it presses on |
|---|---|---|
| **The map** | Every leg offers 2 to 3 real places: safe & slow, rich & risky, and sometimes a shortcut that skips a leg (louder, riskier). A quarter of places take 2 days to reach. Fog hides what is inside until you scout. | The Tide (time), the pack (what you can find), who goes |
| **Who goes** | At a place you go in yourself or send one person. Their skills set the odds; they take the hurt, the bite or the glory. | Memory, trust, bonds, deaths |
| **Memory & bonds** | Each person remembers what you did to them and with them (up to 14 lines on their sheet). Pairs become friends, rivals or more. Grief hits the one left behind. Trust 80+ may step in front of a blow. | Who stays, who leaves, camp scenes |
| **The pack** | Everyone carries a share (you 14, adult 12, teen 9, elder 6, child 4, dog 3; a bike +8, a vehicle +40). Over the limit, the extra stays behind. More people carry more but eat more. | Food and water days, greed at rich places |
| **Factions** | Three of five groups appear each run (ferry crews, a lantern congregation, toll men, army remnant, seed growers). Each has places on the map, a way it trades, and a reputation with you. They can ask for people, not only supplies. | Shortcuts and crossings, side quests (errands at good standing), dark choices |
| **The Tide** | The dead follow. Starts 3 legs back, gains 0.6 legs a day, +0.5 more on a loud day. If it catches you, a horde night, and you must move at dawn. | Every day you stay, every gunshot, every fire |
| **Fatigue** | 4 days on the road without a day of rest and everyone starts to wear down (mind, mood, health, worse each day). | The Tide: resting costs time it is gaining |
| **Side quests** | Off-road branches: kin of your people, strangers asking for help, rumours (70% true), clues to the goal. A trip out and back costs days. | Bonds (kin), factions (errands), the Tide |
| **Legacy** | When a run ends, the next run may come across a cache the last band left, with their names on it and what was left in their pack. | The next run |


- **The map is the screen.** A parchment map fills it, drawn in ink: roads as double lines, trails as dashes, rivers
  in faded blue, woods as tree marks, towns as little roof blocks, the city as a cluster of towers, the coast as
  hatched water. Place names are hand-lettered. A compass rose and a torn edge. It scrolls and pinch-zooms (the map
  zooms, never the page).
- **Your band** walks on it: you in front (a figure with a lantern), then each companion as their own figure, in
  marching order, about 10 px apart, then a dog if you have one. When you travel, the lead walks the inked path and
  the rest follow in single file, each step a little behind the one in front. Someone hurt limps (slower bob);
  someone carried is shown carried. A run starts with 1 to 3 companions and can grow to 8.
- **Behind you, the Tide:** a grey wash with scratchy figures that creeps across the map from where you started.
  It is the reason you can't stay anywhere long (rules below).
- **Places you passed** stay inked; a small cross and a name mark where someone was lost. By the end the map is the
  story of your trip.
- **The supply bar** (top, always on screen): big icons with numbers that mean something:
  🍞 **Food: 4 days** · 💧 **Water: 3 days** · 🔫 Ammo 6 · ➕ Meds 2 · 🔩 Scrap 5. Food and water are shown in days
  for this band, not raw units, and turn amber at 2 days and red at 1. Every gain or loss floats up from where it
  happened ("+3 food" rising from the pharmacy) and the number ticks.
- **The band strip** (bottom on an upright phone, a side column sideways): one portrait card per person. Each card
  shows the face, the name, what they were before ("ER nurse"), a health bar, a mood face (😊 😐 😟), and their best
  skill as a pip row (●●●○○ Stealth). Tap a card to open their sheet: all 5 skills as pips, traits in plain words,
  what they want, what they've lived through with you (a short list that grows: "Carried you out of the hospital,
  day 6"), and how much they trust you.
- **Sideways phone:** the map takes the left two thirds; supplies and the band sit in a right column. Upright: the
  supply bar on top, the map in the middle (at least 55% of the screen), the band strip as one row of 48 px faces at
  the bottom that slides up into full cards.

## A day, step by step

A run is about **12 legs** and **20 to 35 days**, 25 to 45 minutes. Each day is one of these two things:

1. **Walk to a place.** You tap one of the places your path leads to next. The map shows 2 or 3 of them, each with a
   card (below). The band walks there (about 3 s; tap to hurry it). Walking costs a day's food and water for
   everyone. Long legs (marked "2 days") cost two.
2. **Stay where you are** for a day to search more, rest, or treat someone. Each stay lets the Tide gain on you.

Then **the place happens**: a scene with 2 to 4 choices that are things you can do *there* ("Go in through the
loading dock", "Send Wren alone up the fire escape", "Leave it and camp by the creek"). Then **night at camp**: one
camp scene (a talk, a watch, a quarrel, a secret) and the morning. Then the map again.

### Place cards (what you know before you go)

A place card shows its hand-drawn icon, name and kind ("Calloway Pharmacy, a corner drugstore in a small town") and
what you can **see from here**:

- **What's likely inside:** up to 3 supply icons (➕➕ = good meds).
- **Danger:** 0 to 3 skull marks (from the building's risk and how loud you've been).
- **Shelter for the night:** a roof mark or none.
- **Distance:** 1 or 2 days.
- **"?"** for anything unknown. Places two legs ahead show only their name and kind; places three or more ahead are
  blank parchment until you get closer. A companion with Wits 3+ or a radio reveals one more leg ahead.

Every leg offers a real choice of 2 or 3, built so none is always best: usually a **safe and slow** place (woods,
church, farm: shelter, little loot, little danger), a **rich and risky** place (pharmacy, police station, hospital:
good loot, skulls), and a **shortcut** (highway, bridge, rail yard: 1 day saved, loud or guarded). A shortcut on foot is a **hard
push**: if you get across, the band eats and drinks a second day's share, everyone ends sore (−8 to −12 health, +3 for
elders and children) and it counts as two days on your feet toward fatigue. The card says so before you walk; a scene
called "A Hard Push" shows the cost when you arrive. You gain a day on the Tide and pay for it in the pack and in legs
(Dec 20, 2026; see DECISIONS.md). The places come
from the first version's 8 regions and 21 building kinds, so terrain matters: the city is rich and crawling, the
woods are quiet and empty, farmland feeds you, the coast has water and boats.

### Side quests

About 1 place in 4 is a **side quest**: a place off the main path, drawn with a dotted trail and a wax-seal marker.
It costs 2 to 4 extra days there and back, and the card says what it's about and roughly what it pays:

- **A companion's own quest.** Each companion with the "searching for someone" secret (or one of 6 personal threads:
  a sister at a school shelter, a dog left at home, a debt to settle, a grave to visit, a promise made on day one, a
  child's drawing to deliver) gets a place on the map once their secret comes out. Going there plays a 2 to 3 scene
  chapter. It pays in trust (+30), sometimes a new companion, sometimes heartbreak. Refusing costs trust (−20) and
  they remember it.
- **A stranger's ask:** a radio voice asking for help, a family at a water tower, a locked pharmacy van with a note.
- **A rumour:** a supply drop, an armory, a doctor in a farmhouse. Rumours can be false (1 in 3).
- **Your goal's clues:** the first version's goals (find your family, reach the evacuation, the lab, the voice on the
  radio, the sea) put their clue scenes in side-quest places, so finding out what's at the end is a choice you make on
  the map.

Side quests are where most of the rare endings and the best companions are. They are also how people die. Weighing
them against the Tide is the heart of the game.

### Night at camp

One scene a night, picked so the same kind never comes two nights running (50 nights in a row in a sim show no
repeat back to back):

- **A talk** with one companion (their past, a want, a joke). Choosing how you answer moves their trust ±5 to ±15.
- **A quarrel** between two companions that you settle; the loser's mood drops.
- **A secret** surfacing (the first version's 9 secrets: a hidden bite, a thief, a deserter, an illness...).
- **A watch:** pick who keeps watch (their Nerve + Stealth set the odds of a quiet night).
- **Rationing:** if food is under 2 days, choose full, half or "the kids eat first".

### The Tide

- It starts **3 legs behind** you and moves **0.6 legs a day**, plus 0.5 more on any day your noise is high
  (noise ≥ 60, from gunfire, fires, hurrying, the city). Driving a leg puts it 0.5 further back. (Tuned Dec 19, 2026
  from the first plan of 2 behind and 0.5 a day, which let every style walk away from it.)
- If it reaches the place you're in, the night is a **horde night**: a hard scene where somebody may be lost, and you
  must move on in the morning, even if someone is too hurt to walk (they're carried, slowing you, or left).
- It is drawn on the map with a small "2 legs behind" tag, so you always know how much time you have.

## Checks: who rolls, the odds, and the dice

Every risky choice says **who** will do it and **the odds**, before you tap:

> **Go in through the loading dock** · *Brawn* · Kwame (●●●) · **70%**

- Odds = (d10 + the doer's skill + gear and helpers) vs a number set by the place. The card shows the % plainly.
- Many choices let you **pick who goes** (tap a face): the best at it gives the best odds, but the person who goes is
  the person who gets hurt. Sending the nurse into the hospital is your best chance and your worst risk.
- The roll is shown as a d10 tumbling on the parchment with the sum written out ("6 + 3 = 9 vs 7: made it").
- On a bad failure (roll of 1 or a miss by 4+), someone is hurt (−15 to −40 health) or, in a 1-skull-plus place,
  bitten (1 in 6 of bad failures). A bite gives 2 to 6 days, and what happens then is the first version's story.

## Your people (getting attached)

- **Every companion is a person:** a face (built from a set of drawn parts: hair, hat, coat colour, glasses, beard,
  age), a first name, a past (18 roles), 2 traits, 5 skills (0 to 4 pips), health, mood and trust (0 to 100).
  About 4 in 10 have a secret.
- **They remember.** Each companion keeps a short "with you" list of what you did together and to them; the camp talks
  and their side quest refer back to it ("You went back for me at the bridge. I haven't forgotten.").
- **They change.** Trust ≥ 70: they take risks for you (+1 on checks with you, may step in to take a hit).
  Trust ≤ 25: they argue, take supplies, or leave in the night.
- **Loss is permanent and marked.** When someone dies or leaves, the band stops for a moment on the map, their figure
  fades, and a cross with their name is inked where it happened. The run's end shows everyone, the living and the
  lost, with their "with you" list.
- **New people** are met at places (about 1 in 5 places has someone), and a band is capped at 8. A full band eats
  much more: each person is a day of food every day.

## Supplies (numbers)

| Supply | Start | Use |
|---|---|---|
| Food | 3 days for the band | 1 per person per day (child ¾, dog ½); half rations halve it, cost 5 mood |
| Water | 3 days | 1 per person per day (+25% in heat) |
| Ammo | 2 to 6 | +2 to a fight check per round spent; gunfire is noise +20 |
| Meds | 1 to 4 | +25 health, or slow a fever; can't stop a bite |
| Scrap | 2 | craft: a barricade (+1 shelter), a trap, a molotov, a sling for carrying someone |

(The first version's fuel and vehicles stay for one thing: a car or van found at a place can carry the band along a
**road** for 2 legs in 1 day, at fuel 3 and noise 30. Trails can't be driven.)

Out of food or water: everyone loses 10 health and 10 mood a day; 3 days without water ends the run.

## Winning, losing, length

- **Reach your goal's place** (one of the first version's 5 goals; or the drifter's open road) at about leg 12.
  The ending depends on who you arrive with and what you found on the way. 
- **Lose:** you die, turn, or walk away. The first version's 111 endings stay; each is reached from the map.
- Every ending is graded **good**, **bitter** (you live, at a price: the fence, the caravan, walking away) or **bad**
  (a death, or an arrival that is really a loss, like reaching the pier after the last boat). The grade lists are in
  `src/api.js`. The result post sends `won` only for a good ending.
- Length options: **Short** (8 legs, about 20 minutes), **Standard** (12 legs), **Long** (16 legs).

## Hidden information

What you can't see: places more than one leg ahead (only names two ahead, blank three+); what's really inside a place
(the card shows likely); whether a rumour is true; companions' secrets until they come out; whether a companion is
bitten; the d10 to come; the goal's last place until a clue shows it.

## Bots (for tests only)

It's a one-player game, so the bots are **test players** that play whole runs for the sims. Six styles, picked at
random: Careful (safe places, never side quests), Greedy (rich places), Loyal (every companion quest, never leaves
anyone), Hard (leaves the hurt, takes supplies), Explorer (every side quest), Rusher (shortcuts, never stays). Each
decides only from what's on screen (no peeking at secrets or the fog).

## Balance targets (stage 4)

- A good human-like bot (Careful or Loyal) **reaches the goal 30 to 45%** of Standard runs; the Rusher and Greedy 15 to
  35%; no style above 50%.
- Runs that reach the goal arrive with at least 1 companion 70% of the time.
- Average Standard run: 20 to 35 days; about 3 side quests offered, 1 to 2 taken.
- No place kind is chosen by every winning style; safe, rich and shortcut places each make up 20%+ of the winners'
  picks.
- In 10,000 runs, every one of the 111 endings is reached at least once.
- Camp scenes and place scenes: no repeat back to back in 50 days.

## Measured balance (Dec 19, 2026)

`node tests/sim.js 170` (about 1,000 Standard runs, all six styles): **0 errors, 0 stuck, 79 endings reached.**

| Style | Good ending | Average days | Winners who arrive with someone |
|---|---|---|---|
| Careful | 32% | 20 | 91% |
| Greedy | 21% | 17 | 83% |
| Loyal | 35% | 20 | 85% |
| Hard | 16% | 16 | 74% |
| Explorer | 19% | 19 | 88% |
| Rusher | 40% | 16 | 82% |

Short runs sit near 30 to 48% for every style; Long runs near 10 to 25%. Against the targets: careful and loyal
play land in range (30 to 45%), and arrivals with a companion beat 70%. **Still off:** the Rusher is above its 15 to 35% band
(under the 50% cap), and runs are shorter than the 20 to 35 days planned. The bots take few side quests, so
quest numbers say more about the bots than the game.

## Measured balance (Dec 20, 2026, after the hard push)

`node tests/sim.js 300` (1,800 Standard runs): **0 errors, 0 stuck, 85 endings reached** (84 before the change on the
same seeds). `node tests/sim.js 1000`: 94 endings (94 before).

| Style | Good ending, 300 runs (before → after) | 1,000 runs (before → after) | Average days (after) |
|---|---|---|---|
| Careful | 35% → 35% | 37% → 37% | 20.6 |
| Greedy | 22% → 22% | 25% → 25% | 16.5 |
| Loyal | 32% → 32% | 31% → 31% | 20.4 |
| Hard | 17% → 17% | 22% → 22% | 16.3 |
| Explorer | 20% → 20% | 21% → 21% | 19.1 |
| **Rusher** | **39% → 30%** | **38% → 31%** | 15.7 |

Only the Rusher (and, now and then, Hard) takes shortcuts, so only they move. In 2,500 Rusher runs, one to three
shortcuts still pays about as well as careful play (32 to 36%), but four or more falls to under 20%: a gamble, not a
plan. Short runs: Rusher 45% → 41% (Careful 51%). Long runs: Rusher 29% → 20% (Careful 26%). Explorer and Hard sit
near 20%: Hard is meant to be harsh, and the Explorer's side quests are where the rare endings and the deaths are
(see Side quests), so they stay as they are.

## How it explains itself (the tour)

1. This is your band, on the map. The one in front is you.
2. Your supplies are counted in **days**. Watch these two.
3. Tap a place to see its card. The skulls are danger; the icons are what you might find.
4. Walk there. Everyone eats and drinks for the day.
5. A choice says who does it and the odds. Tap a face to send someone else.
6. That grey edge is the Tide. Stay too long and it catches you.
7. A wax seal is a side quest: costs days, can change everything.
8. Tap anyone in your band to see who they are and what they think of you.

💡 line: one short "what now" hint at the bottom ("Water is down to 1 day: the creek is a day east.").

## Sound

Footsteps on the walk (boots, then the band's softer steps), a pen scratch when the map inks a new place, a page
turn, wind; low groans when the Tide is close; a single bell when someone is lost. Starts on the first tap and plays
with the iPhone silent switch on.

## Shelf rules

- The map is **2D parchment by Andy's choice** (Dec 19, 2026), not a 3D board: the "real 3D" rule doesn't apply, the
  same way it doesn't for Pinwheel's one-player sim. Every move still animates.
- Pause, save and continue with `save.js`: autosave after every choice and every 10 s, ⏸ Pause, Save and quit, End
  this run, Continue on the shelf.
- One player: no online rooms (as Pinwheel). The result post goes out at every run's end.
- The engine is pure and deterministic (seeded, JSON state, JSON actions) with `api.js`, so it stays Unity-ready.

## Names

"Dead Reckoning" is the first version's own title (navigating by your own count of miles). Every place name is made
up from two word lists (Calloway, Juniper Crossing, Marlow Point). A run draws the first words from a shuffled bag of
about 90, so no name repeats in a run (checked over 60 Long runs). People's names are common first names. Nothing comes
from any film, book or game: the "walking company" feel is a genre, not a borrowed story.

## Build plan (after Andy says go)

Done through step 4 on branch `dead-reckoning-map` (Dec 19, 2026), except the tour and sound; step 5 is next.

1. Split the first version into a pure `engine.js` and data files (regions, buildings, people, events, goals,
   endings), with the first version's writing kept word for word except where it names "drive on / hurry / steady".
2. New: the map maker (12 legs of 2 to 3 places, side-quest branches, goal place), place scenes, the Tide, checks
   with "who goes", trust and the "with you" list.
3. New screen: the parchment map, the walking band, the supply bar, the band strip and sheets, the tour.
4. Tests: 1,000 runs per bot style with no errors, the balance numbers above, endings reached, no repeats, a phone
   playtest at 390×664 and 844×390, the save test.
5. Shelf: config, result post, back link, save.js, cover from a real screenshot, games.js entry, README.
