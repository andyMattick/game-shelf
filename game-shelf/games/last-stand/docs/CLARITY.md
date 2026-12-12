# The clarity pass (Dec 10, 2026)

Andy played Stage 3 on his phone and wrote: *"I think there's a lot on the screen I don't understand. Especially on
phone. I don't know ent or crack tan decided 1 D was the best idea."* He later said the last part was about the
graphics: the map looked flat, "1D" (circles joined by lines). This pass makes the phone screen calm and plain:

- every code and piece of jargon on screen is renamed in plain words, hidden behind a tap, or removed (the list below);
- the map is an illustrated city (blocks with their own art, streets, the river), with the old view kept as
  **Simple map** in the menu;
- one step at a time: one instruction and one main button; cards as a small stack; the radio log as a one-line ticker;
- four **advisors** replace the single 💡 line;
- an **end-of-round summary**, **Learn as you go** tips, a **Glossary**, and **Easy start** ("First game? Start here");
- **witnesses**: people you rescue tell you what they saw (an engine addition, see the README).

Screenshots: `tests/shots/clarity-before-*` (the old screen, the same war) and `clarity-after-*`, at 390x664 (`p664`),
390x844 (`p844`), 844x390 (`land`) and 1440x900 (`desk`, after only), drawn by `tests/clarity-shots.js`. A first game
played the way a new player would (the title, the tour, three rounds taking the advisors' advice) is in
`tests/shots/clarity-play-*` and the video `tests/shots/phone-advisors-round.webm` (`tests/clarity.js`).

## The audit: everything a new player saw, and what became of it

**Keep** = as it was. **Rename** = said in plain words. **Tap** = hidden behind one tap. **Remove** = gone.

### The top bar

| Before | Decision | After |
|---|---|---|
| `R1 · CLOCK` and `⏱17` | Rename | **Hold out 17 rounds** (rounds until help arrives; tap it for the meaning) |
| `Round 1` (wide screens only) | Keep | **Round 1** (hidden on a narrow phone, where the hold-out count says what matters) |
| City tabs `ATL / grip 7` | Rename | `ATL / holding` (or `at risk`, `fallen`, `free`; `partner` in Easy start). Alien hold moved to the city panel |
| `✂` cut off, `🌑` dark, `😠` enraged badges on the tabs | Tap | one **alert badge** (`⚠ 2`, red when urgent): tap for the list, each line jumps to the place |
| `◎ all` | Keep | `◎ all` (the three cities) |
| `📖` Field Guide button | Tap | `📖 Guide` in the dock, the city panel and the menu |
| `⏸` pause | Tap | Menu → Pause |
| `3D` (wide) | Tap | Menu → 3D view |
| `☰` | Keep | the menu |
| (tapping the open city's tab did nothing) | New | the **city panel**: alien hold, their progress, tower, lines, walls, pods, beacons, Field Guide, all in sentences |

### The map

| Before | Decision | After |
|---|---|---|
| Space codes over every space (`2C`, `4B`) | Remove | gone everywhere (the dice cards say the place by name) |
| Faint district numbers | Remove | districts are ground colours |
| Long names (`The radio tower on the heights`) | Rename | short labels (`Radio tower`), placed so none overlap; the full name is on the space's card |
| Terrain after the name (`· Bombed out`) | Remove | the block itself shows it: rubble, fire, gutted shells, pens, growth, nests, pods, wired blocks, scorched ground |
| `rail to ATL` / `hwy to CHI` beside gateways | Rename | `Rail yard → ATL` as the gateway's own label, with an arrow off the map |
| Footer `😠 ENRAGED · 🧱 WALLS UP: 5 / 9 NEEDED` | Tap | the alert badge and the city panel ("5 of 9 roads into your tower and gateways are walled") |
| `🌑 DARK: NO RADIO, NO SIGNAL` | Rename | `🌑 DARK: RADIOS OFF` |
| Units as round pills | Rename | small figures and trucks standing on the blocks, with a count badge |
| `👥3`, `⛓2`, `🚧`, `💣`, `⏳2` | Keep | as badges on the block's corners (each explained on the space's card) |
| `★` veteran, `↺` turned | Keep | in the count badge |
| Long-press for the card | Keep | tap a block (or long-press) for its card |

### The dock

| Before | Decision | After |
|---|---|---|
| `💡 A nest at The airfield across the river (6B) breeds…` | Rename | four **advisors**, one card at a time, each with a face, a reason (**Why:**) and **Do it / Show me / Not now** |
| Step badges `PLACE / PLAN / CONTACT / THE END` | Rename | `PLACE TROOPS / ORDERS / SPOTTING / THE END`, each with one short instruction |
| A strip of 6 to 8 small cards | Tap | a small stack, `🂠 8 new cards`: tap to read them one at a time, big text, "Card 1 of 8" |
| Card kinds `Rally / city card / zone card / roll card` | Rename | `Reinforcements`, `Pop-up: you pick the spot`, `Pop-up: a set spot`, `Pop-up: dice pick the spot`, `Tactic` (dotted: tap for the meaning) |
| `🎲2·5 → ATL 2C North hills` | Rename | `🎲 2 and 5 → North hills` |
| Pools `RALLY 3/3` | Rename | `REINFORCEMENTS 3 fighters`; a used-up pool disappears |
| Orders `3 fighters at 2A → 3B The old armory` | Rename | `3 fighters: Midtown → The old armory` |
| `Their meter in X: 0% · Field Guide 1/10 verified` | Tap | the city panel and the Field Guide |
| Buttons `Auto · Field Guide · Go dark · Done` | Tap | `📖 Guide · More ▾ · DONE`; Auto, Go dark and the Glossary are in **More** |
| `Take back` | Rename | `Change my plan` |
| Plan buttons, all of them, greyed when they don't apply | Remove | only the orders that work there are shown, each with an icon (`🛡 Dig in`, `🔎 Search for survivors`, `🔨 Knock down wall → Midtown`, `🚆 To Atlanta`, `🤝 Call a summit`) |
| `🔨 Breach to 3B` | Rename | `🔨 Knock down wall → Midtown` |
| Battle `round 1` | Rename | `volley 1`, and "Each unit rolls a die. Coloured dice are hits." |
| Pop-up roll `District 2, letter C → 2C North hills` | Rename | `The dice pick North hills` |
| Radio log (wide screens only; menu on a phone) | Tap | a one-line **ticker** on the map (`📻 Round 3 Chicago: …`); tap for the full log, by round |
| (nothing between rounds) | New | the **end-of-round summary**: three lines a city, "Next: …" from the advisors, Show details |

### Words everywhere (toasts, the log, the Field Guide, the overview)

| Before | Decision | After |
|---|---|---|
| `grip` | Rename | **Alien hold** ("5 more missions here drive them out") |
| `clock`, `survival clock`, `Clock: round 14` | Rename | **Hold out** / "Help comes sooner" |
| `verified`, `cracked`, `SEEN` | Rename | **Confirmed** |
| `single sighting` | Rename | **Unconfirmed tip** ("maybe not") |
| `counters work` | Rename | **Counter-moves work** |
| `link node`, `Hum node` | Rename | **Alien beacon** |
| `Combined attack` | Rename | **Team attack** |
| `meter` | Rename | **Their progress** |
| `Rally troops` | Rename | **Reinforcements** |
| `struck out` | Rename | **crossed out** |
| `R3` (round codes in the log and the Field Guide's strips) | Rename | `Round 3` / the number under a "Round:" label |
| `😠 Enraged (2)` | Rename | `Mood: 😠 Enraged` |
| `Share intel (3/5 filled)` | Rename | `📡 Share intel: check my guesses (3 of 5)` |
| `? link` on the overview | Rename | `? alien link` |
| Every remaining game term | Tap | a dotted word: tap it (or long-press) for one line; all of them in **Menu → Glossary** |

The engine's own log and error texts still say the old words; `words.js` (`plain()`) turns them into plain words on the
way to the screen, so the rules and the balance don't change for words.

## The new terms

| Term | One line |
|---|---|
| Hold out | Rounds until help arrives. Missions bring it sooner; a city cut off pushes it later. |
| Alien hold | How firmly the aliens hold a city: each mission there loosens it by 1; at 0 they leave. |
| Their progress | How close the race is to taking the city. At 100% it falls. |
| Confirmed | A trait proved with Share intel: locked in, shared by radio. |
| Unconfirmed tip | A clue that may be a trick (a disguise, or a muddled witness). |
| Counter-moves | With 5 traits confirmed in a city, each confirmed trait works for you. |
| Reinforcements | New troops for any city whose radio tower you hold. |
| Pop-up / Dice card / Tactic | The kinds of cards (you pick the spot, a set spot, the dice pick it; a one-off trick). |
| Alien beacon | A hidden link between races. Destroy them all and that race can't team up. |
| Team attack | Two races striking together, only while both their beacons stand. |
| Witness | Someone you rescued who saw them up close: a clue on a trait battles rarely show. |
| Search for survivors | Fighters or a scout in rubble or a gutted shell look for people who got away. |

The full list is `GLOSSARY` in `words.js` (33 terms).

## Help for a first game

- **First game? Start here** on the title: an easy war (Hold the line, easy, against the Takers, the Swarm and the
  Grapes, the races whose goals you can see on the map). You lead one city; a partner (the resistance bot) gives the
  orders in the other two, and their reveal plays quietly (the summary tells what happened there). The advisors talk
  about your city only.
- **The tour** (11 steps, plain words): survive, hold out, the cities, alerts, one step at a time, the cards, the
  advisors, the map, everyone at once, the Field Guide, the ticker and the dotted words.
- **Learn as you go** (on for the first two games; Menu to turn it on or off): the first time a wall, a pod, a nest, a
  hijack, rage, a team attack, a battle, a mission, a cut-off city, the Spire, a witness, Share intel or the advisors
  appear, a one-line tip with **Got it** (it also goes away by itself after 12 seconds). Each shows once.

## The advisors

| | Who | What they talk about |
|---|---|---|
| 🟣 | **Dr. Ines Okafor**, alien expert | The Field Guide's clues only (never the true traits): "I'm sure…" when one value is left, "I have a hunch…" when two are; when a Share intel is worth it; when a witness was muddled. **Do it** fills in the dropdowns (or sets up the Share intel). |
| 🔴 | **Sgt. Marcus Bell**, military | Soft targets and cheap wins (we outnumber them 2 to 1, or 1.3 to 1 once counter-moves work), pulling fighters back to where they hide, digging in when nothing is cheap, confirmed matchups, and what not to do ("breaking their walls enrages them", once known). |
| 🟢 | **Rosa Vance**, supply chief | Where new troops do the most good (and why), pods on a countdown ("Pod at the mall ships in 1 round: 4 people"), haulers to ambush, crashed ships, searching rubble for survivors. |
| 🔵 | **"Sparks" Kim**, communications | Towers and gateways to retake, beacons to destroy (and whether cutting the link is worth it, once known), going dark when gear flickers or is hijacked, a summit when one city knows more. |

At most two from each advisor, the most urgent first (pods, then towers), one card at a time with `1/4 ▸`. **Do it**
sets the move up and pans the map there; the player still presses **Done**. **Show me** only pans. **Not now** hides it
for this step. They read only the public game state (`tests/advisors.js` proves it with a tripwire state and a
scrambled one), so they work the same online and from a save.

## What else Andy's sentence might have meant

Before he explained it, "I don't know ent or crack tan" read as "I don't know what *intel* / *grip* / *enraged* or
*Contact* mean" ("crack tan" sounds like "contact", the old name of the spotting step, which is now "Spotting"), and
"decided 1 D was the best idea" as the advice line naming a space by its code ("…at The airfield (6B)"). Both are fixed
in this pass too.

# The legibility pass (Dec 12, 2026)

Andy, after a phone game: *"It looks great, but I am confused as to what I am doing, how troops move, how they fight.
All I have is advisors and I'm doing what they say because I don't know what else to do. There are cards but I'm not
seeing them played. Troops can move anywhere in the city? … I was just told to look for survivors in a location where
I had troops, but I don't know what that means. I had a battle in Atlanta even though I didn't tell my troops to fight.
I would like to see the battles and understand the strength of units."* Then: *"The Field Guide is cool, but I really
don't know why I am crossing things off."* No rule changed (the sim gives the same wars for the same seeds); the screen
now shows what the rules already did. Tests: `tests/legibility.js`, `tests/legibility-shots.js`.

## What a first-time player couldn't see (390x664, three rounds taking the advice), and the answer now

| Couldn't see | Why | Now |
|---|---|---|
| Where troops can go | the reachable spaces were a thin dashed ring, lost on the illustrated map | reachable spaces glow (red: a fight); only-some-of-them spaces get a dashed ring; the rest are dimmed; tap a dimmed one for the rule that stops them (`H.moveWhy`, checked against `E.pathFor`) |
| "Anywhere in the city?" | fighters reach 52-60% of a city's 15 spaces each round, scouts about 80% (measured on all five cities) | the reach is shown honestly; see the proposal below |
| How strong anything is | no numbers anywhere: a count badge and dice | ⚔ strength on every stack, the selection line, unit cards, the attack compare and the battle panel |
| How fights work | dice with no target number, "volley 1", no sides | each unit's number to hit and what changed it, every die with the number it needed, hits per volley, a sentence for the result |
| Why a battle happened | battles just started | the panel's first line says who attacked and why; partner cities say "your partner's troops"; a search says "they searched and found your hidden fighters" |
| Attacks coming | nothing before Done | "⚠ … looks exposed: N alien groups (about ⚔X) can reach your ⚔Y", with a marker |
| Cards being played | a stack you had to open; pop-ups and events happened silently | the deal at the start of the round, each self-playing card big when it plays, the list in the radio log |
| What "search for survivors" means | one line from the supply chief; the order was a small button among six | the orders panel explains it in place with one 🔎 button; a 🔎 on the map; the advice says "tap them, then 🔎 Search" |
| Doing anything but the advice | the reason hid behind "why?"; nothing taught the map | the reason always shows; "Idea 1 of 4 ▸"; advisors wait while troops are picked; a 4-step "Try it" tutorial on turn 1 |
| Why traits are crossed off | the guide showed ✗ with no source | each ✗ under "why?" with its clue, grouped (one battle, one round of their progress), tips marked unconfirmed, a first-open explanation, 🔎 New clue toasts and pulsing traits, and what each confirmed trait unlocks |
| Two messages at once | the ticker, a Learn-as-you-go tip, the hint and the advisor all at once | a tip waits during reveals and the tutorial, and hides the ticker while it shows; a toast in the ticker hides the tip |

## Tighter movement: on by default (Andy, Dec 12, 2026: tested as an option, then "on by default for every war type")

**Movement felt free because it nearly was.** On a 15-space city with about 24 roads, a 2-move fighter reached more than
half the city and a 3-move scout most of it, so "where" never felt like a choice. Now the rule in every war, Easy start
too: **roads cost 1 move, tunnels and bridges 2, and your troops stop when they step next to aliens** (any unit can
always take one step; the aliens pay for tunnels and bridges too). **Open movement** in setup turns it off; each war
stores its choice (`st.opts.tight`), so saves and rooms keep theirs. With Open movement the game is byte-for-byte what it
was: 40 recorded bot wars give the same action logs and final states, and the 150-war sims give the same results.
`R.TIGHT` holds the numbers; `E.pathFor` is the one rule the bots, advisors, reach glow, warnings and "why dimmed" all
use. The resistance bot also closes in on targets over two rounds. Total war has its own settings for it
(`R.MODES.total.tight`), see below.

Measured with `LS_TIGHT=1 LS_MOVE=1 node tests/sim.js 150 <mode> <difficulty>` (the same 150 seeds each way).

| War | Humans win: off | on | Median rounds: off | on |
|---|---|---|---|---|
| Hold the line, easy | 77% | 81% | 13 | 14 |
| Hold the line, medium | 43% | 49% | 13 | 15 |
| Hold the line, hard | 26% | 27% | 14 | 14 |
| Last city standing, medium | 47% | 55% | 11 | 14 |
| Total war, medium (first version) | 46% | 35% | 13 | 16 |
| **Total war, medium (retuned)** | 46% | **48%** | 13 | **12** |

Share of the city a unit can reach in a round, in play (every unit, every round, Hold the line medium; the other wars
are within 2 points):

| Unit | Off | On |
|---|---|---|
| Fighters | 43% | 29% |
| Technicals | 38% | 27% |
| Scouts | 53% | 37% |
| Alien ground / heavy | 22% / 21% | 22% / 20% |
| Alien flyers | 39% | 39% |

On an empty map (no aliens anywhere) the costs alone change little (fighters 52–60% → 46–53%, scouts 75–83% → 68–83%):
the five cities have only 2 tunnels each and San Francisco 1 bridge, Washington 4. Almost all of the change comes from
**stopping next to aliens**: the fronts form around their groups.

Does position matter? Of the alien stacks the whole city's resistance force could beat (1.5 to 1), how often the troops
that can reach them this round still could:

| War | Off | On |
|---|---|---|
| Hold, easy | 67% | 45% |
| Hold, medium | 59% | 37% |
| Hold, hard | 54% | 33% |
| Last city standing | 58% | 35% |
| Total war | 59% | 37% |

Reached in time (Hold the line medium, 150 wars): pods burst before shipping 211 vs 198 shipped off → 162 vs 230;
hauls ambushed 140 vs 177 delivered → 156 vs 170; nests burned 232 → 181. Battles a war 38.7 → 38.8; missions 6.6 → 5.5.

**Balance:** Hold the line and Last city standing are fine as they are. Total war fell to 35% (stalemates rose: you
must free 2 cities, and closing in takes longer), so it got its own settings when Tighter movement is on, and only then
(Open movement keeps grip -4 and clock 20). 150 Total-war wars on the same seeds, Tighter movement on:

| Total war setting | Humans win | Median rounds |
|---|---|---|
| grip -4, clock 20 (as before) | 35% | 16 |
| grip -5 | 57% | 12 |
| grip -6 | 90% | 7 |
| grip -5, clock 18 | 56% | 12 |
| grip -4, clock 23 | 37% | 17 |
| grip -5, 1 more landing a round | 53% | 12 |
| grip -5, 2 more landings a round | 29% | 11 |
| grip -5, 1 more landing, clock 18 | 51% | 12 |
| grip -5, 1 more landing, clock 17 | 50% | 12 |
| **grip -5, 1 more landing, clock 16 (chosen)** | **48%** | **12** |
| grip -5, 1 more landing, clock 15 | 47% | 12 |

Results with the chosen setting: total annihilation 9, stalemate 69, human victory 58, complete repudiation 14 (Open
movement: 15, 66, 53, 16). The other war types are unchanged by it: the same win rates and lengths, war for war.
