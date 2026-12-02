# Brief: Iron Fronts, Signals (codebreaking orders), event cards and weather

Andy's design, agreed in chat (Nov 29, 2026). Build in /home/claude/iron-fronts after the graphics review is in.
Each of the three is a start-screen option (on by default), saved with the game, explained in How to play, and works
for vs bots, pass-and-play (hand-over curtain keeps secrets) and online (the reacting player gets a "your turn" alert:
GameSave.whoMoves must include them during the reaction step). Bots play all of it honestly (fog: a bot only knows its
intercept). Keep the engine data-driven (cards and head starts live in theaters/*.js) so the future World theater reuses it.

## 1. Signals: orders, intercepts, reactions, codebreaking
- **Orders:** at the start of the combat move the attacker writes orders on the map (group: from → target), plus
  optional **decoy orders** (first decoy free, each extra costs money, e.g. 2). Then seals them.
- **Loose orders (Andy's choice):** the attacker may deviate from the sealed orders (add or change an attack), but each
  turn they deviate costs them one level of their own code security (the enemy's codebreaking level against them goes up
  by 1). Calling an attack off is free.
- **Intercept:** the defender receives a "most secret" telegram decoded to their level (animated letter-by-letter decode):
  0 region/sector and rough number of attacks only; 1 + where attacks start; 2 + target of the biggest attack, others
  garbled (KI█V); 3 all targets + size small/medium/large, decoys look real; 4 + unit types (armour/infantry/air/fleet),
  decoys flagged "suspect"; 5 everything, decoys exposed.
- **Reaction (small, Andy's choice):** before battles, the defender may: reinforce (units from up to 2 of their
  territories move 1 step into a neighbouring own territory), scramble fighters into a defended territory in range,
  dig in (one territory +1 defence in the first battle round), or pull back (retreat out of a threatened territory).
- **Codebreaking points; 3 points = +1 level (max 5):**
  - 1 point: winning a battle in which an enemy tank, bomber, carrier or battleship was destroyed (Andy's rule),
    OR any time the enemy retreats from a battle (Andy's rule).
  - 2 points: taking a victory city. 3 points: taking a city with an enemy factory (captured codebook).
  - 1 point a turn while owning a Codebreakers hut (purchase, 12, one per side).
- **New cipher** (purchase, 10): the enemy's level against you drops by 2.
- **History-flavoured head starts (Andy's choice):** e.g. Eastern: Soviets start at level 1 against Germany (spy
  network; Sorge), Germany at 0 (or 1 early, falling); Pacific: USA starts at level 2 against Japan (Magic / naval code
  breaking), Japan 0, Britain 1. Tune with sims so each theater stays near 50/50 with Signals on and off.
- UI: a cipher-wheel dial for each side's level in the top bar; the orders editor; the telegram card; the reaction step.

## 2. Event cards (weighted to one side, based on real events)
- A theater deck of real-event cards; each card favours one side and says so, with a short real-history note.
- **Three decks in order (Andy's rule):** Deck 1 (early war) has more Axis cards than Allied (e.g. 6 Axis / 3 Allied);
  Deck 2 (middle) has equal numbers (e.g. 4 / 4); Deck 3 (late war) has more Allied than Axis (e.g. 3 / 6). The game's
  rounds are split into thirds: the first third draws from Deck 1, the middle third from Deck 2, the last third from
  Deck 3 (for a short war of N rounds use its thirds; for "to the finish" use the expected length, e.g. Eastern ~1-4 /
  5-8 / 9+, Pacific ~1-5 / 6-10 / 11+). Cards fit their era historically (Barbarossa surprise in Deck 1, Stalingrad-era
  cards in Deck 2, Bagration-era cards in Deck 3; Pearl Harbor in Deck 1, Midway/Guadalcanal in Deck 2, island-hopping
  and Kamikaze in Deck 3). One card drawn face up at the start of each round; some are kept to play at the right moment.
  Show which deck is in play in the top bar / How to play.
- Eastern ideas: Barbarossa surprise (German +1 attack round 1), Stalin's purges aftermath (Soviet defence −1 one battle),
  Siberian divisions arrive (Soviet free infantry at Moscow), Partisans (German income −X from occupied land),
  Lend-Lease convoy, Hitler's halt order (one German army may not attack), Sorge's report (Soviet +1 codebreaking),
  Katyusha rockets, Rasputitsa / General Winter (tie in with weather).
- Pacific ideas: Pearl Harbor surprise, Doolittle Raid, Magic intercepts (US codebreaking), Flying Tigers (China fighter),
  Tokyo Express, Kamikaze (late, Japan), Burma Road reopened, Coral Sea carrier duel, Indies oil boom.
- Balance with sims; Andy can switch the deck off.

## 3. Weather cards
- Weather hits a region (a named group of territories / sea zones) for a round: **no unit may move out of it, and planes
  may not fly into, out of or through it.** (Units already in it fight normally if attacked.)
- Seasonal and theater-flavoured: Eastern mud (autumn/spring), deep winter, blizzard; Pacific typhoons and monsoon over
  sea zones. Shown on the 3D map (rain/snow/storm over the region) and in the top bar.
- Bots must plan around it.

## Quality bar
Same as the original brief: sims 1000 per theater with all options on, 0 rule errors / 0 peeks, balance near 50/50 with
the new options on and off; online two-tab test of orders → intercept → reaction → battles; save/pause mid-reaction;
phone layout fully playable; pick tests; screenshots.
