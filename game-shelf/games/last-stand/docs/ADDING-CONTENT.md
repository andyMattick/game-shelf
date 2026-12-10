# Adding content to Last Stand

New cities, races, cards, terrain and combined attacks are **data files**. The engine (`engine.js`) and the bots
(`bots.js`) read them from the content registry (`content/core.js`) and never name a city or a race. If you follow the
checklists below you don't touch the engine.

After any change, run:

```
node tests/engine.js            # the rules
node tests/content-open.js      # the game is still open to new content
node tests/sim.js 100 hold medium   # balance: humans should win 40-60%, median about 15 rounds
node /home/claude/shelf-repo/pipeline/checks/run-all.mjs .   # the Game Shelf's checks
```

Raise `CONTENT_VERSION` in `content/core.js` whenever you add content. Saves and online rooms carry the version they
were made with; older ones keep working because everything is looked up by its id.

## Add a city

1. Copy `content/cities/atl.js` to `content/cities/<id>.js` (a short id like `dc`).
2. Fill in:
   - `id`, `name`, `short` (2-4 letters for the city tabs), `order` (its place in lists), `ground` (a map colour),
     `blurb` (one line), `districts` (six district names).
   - `water`: polygons in 0-100 map coordinates, drawn under the map (an empty list for none).
   - `spaces`: 10 to 20, each `s('2B', 'The big mall', 'big', x, y)`. The name is the district (1-6) and a letter
     (A-C): a roll card rolls one die for the district and one for the letter, so give each district 2 or 3 spaces.
     Kinds: `big` (aliens land here), `hood` (civilians; a safe house), `strong`, `under`, `relay` (exactly one),
     `gate` (a highway exit `{ gw: 'hwy' }` or a rail yard `{ gw: 'rail' }`; at least one). Optional `{ h: 0-1 }`:
     how tall the buildings stand in 3D.
   - `roads`: pairs of space names. `['1C', '5B', 't']` is a tunnel (ground units only), `['2A', '2C', 'f']` a
     ferry or bridge.
   - Use plain landmark descriptions ("The stadium", "The old fort"), not the real names of buildings.
3. Add a `<script src="content/cities/<id>.js">` line to `index.html` after the other cities, and the file to the
   `@load` line at the top of `api.js`.
4. `R.addCity` checks the file when it loads (10-20 spaces, one relay, a gateway, everything reachable by road) and
   says plainly what is wrong.
5. Tests to add: nothing is required; `tests/engine.js` and `tests/sim.js` play whatever cities are built. If the
   city has a special feature (an island, a bridge everyone fights over), add a check for it in `tests/engine.js`.
6. Art: the 2D map and the 3D view draw a new city from its data. An artist's map can be added later.

Five cities are built (Atlanta, Chicago, San Francisco, Washington D.C., San Antonio); each war draws 3. Eight races
are built; each war deals 3 of them.

## Add a race

1. Copy `content/races/takers.js` to `content/races/<id>.js`.
2. Fill in:
   - `id`, `name` ("The ..."), `short` (3 letters for the Field Guide's columns on a phone), `one` (one of them),
     `order`, `color` and `glow` (its look once identified).
   - `units`: `g` (ground), `h` (heavy), `f` (flyer), each with `name`, `one` and `look`. Every race uses the same
     numbers by type (fighters 5+, heavy 4+ and two hits, flyers 5+); what makes a race different is what it does.
   - `node`: what its link node is called and looks like.
   - `motive`: `text`, `line`, `targets` (space kinds it goes for) and `goal`: one the engine can check in public:
     `taken`, `flatten`, `hold`, `spire`, `nests`, `control`, `shipped` or `enclose` (the numbers are in `R.GOAL_N`). (A new goal type needs a few lines
     in `goalMet` in `engine.js`; see "Hooks" below.)
   - `weapon`: `text`, how it fights in words (flavour; its Field Guide traits say exactly how, and change each war).
   - `weakness`: `text` and `effect` (what opens up once it is fully known: `pens`, `maze`, `signal`, or a new one;
     see "Hooks").
   - `fields`: how its 10 Field Guide traits are drawn and rolled each war (see "Field Guide traits" below):
     `need` (traits always in, besides Marks and Motive), `likely` (draw weights, default 1), `only` (the values a
     trait may take for this race), `weights` (value weights), `rewardNot` ("Rewarded by" values it never has).
   - `acts`: what it does in public, from `R.ACTS` (`snatch`, `pen`, `turn`, `flatten`, `crater`, `surge`, `claim`,
     `spread`, `cloak`, `pod`, `ship`, ...). The end-of-war audit checks a race only did what is on this list.
     `wall` is a shared skill: every race has it without listing it (see "Walls" below).
   - `walls` (optional): `{ round, war }`, how many walls it may build a round and a war. Leave it out for the usual
     few (`R.WALL.race`: 1 a round, 3 a war). The Reef has `{ round: 2, war: 60 }`. The audit checks it.
   - `hidden: true` if its units live on its own device and only show when they strike (like the Unseen).
   - `growth`: the terrain cause its spreading growth shows (`tech`, `wired`), if it spreads.
   - `supply`: for a race that lands extra units early and runs out (like the Annihilators).
   - `meanings`: what each space kind means against this race (shown on the info card once identified).
   - `reshape`: one sentence for How to play.
   - `bot`: weights for the alien bot (`snatch`, `flatten`, `claim`, `guard`, `lines`, `nodes`, `crater`, `rubbleShy`,
     `wall`: how readily it puts a wall up to shield its works).
   - `combos`: its combined attacks, keyed by the other race's id (see below).
3. Check its traits: `need` must leave room (at most 8), every `only` value must be one of the trait's values, and
   the motive's goal type must be one the engine measures (its progress meter). `R.raceProblems` refuses a race file
   that breaks these, with plain reasons.
4. Add the `<script>` line to `index.html` and the `@load` line of `api.js`.
5. `playable: false` lists a race in the Field Guide (it is "possible") without dealing it. Remove it when the race is
   built.
6. Tests to add: a goal check and a counter-mission check in `tests/engine.js` (copy the Takers' ones), and run
   `tests/sim.js` to see it falls and is freed at rates like the others.

## Field Guide traits

Every war, each alien race draws **10 active traits** (`R.KNOW.active`): **Marks** and **Motive** always, its `need`
traits, then the rest from the shared pool `R.FIELD_POOL`, weighted by `likely`. Each active trait rolls one of its 6
to 10 values in secret, with the race deal (weighted by `weights`, limited by `only`, never against the race's goal).
Inactive traits don't exist for that race that war. The card shows the 10 trait names from the start; only the values
are hidden. Counters work at 5 verified (`R.KNOW.counters`), fully known is all 10.

Kinds of trait (in `content/core.js`, `R.FIELDS`):

| Kind | Value | Battle effect | Clue |
|---|---|---|---|
| `when` | a condition from `R.CONDITIONS` (at night, when it attacks, in rubble, ...) | its `effect` (from `R.EFFECTS`) happens when the condition holds | each battle shows whether the effect happened; values that would have done otherwise are struck out |
| `mode` | what it does (`map`: value -> effect) | that effect, while the fixed condition `when` holds | as above, only in battles where `when` holds |
| `vs` (Strongest / Weakest against) | a troop kind and a bonus | its dice, when those troops are there | battles |
| `team` | from `R.TEAMWORK` | its dice while linked / gone quiet, after a combined attack, and combined-attack dice | battles and combined attacks |
| `motive` | the race's goal | its progress meter (up, and down when you undo it: `R.GOAL_DROPS`) | each tick: goals whose measure didn't move the same way are struck out |
| `reward` | from `R.REWARDS` | +2 landing the round after its trigger fires | each round: triggers whose firing doesn't match the bonus |
| `provoke` ("Provoked by") | from `R.PROVOKES` | its provoked meter rises each time its trigger fires; while it is up the race is enraged (`R.PROVOKE`) | each round: triggers whose count doesn't match the rage it declared |

**Add a trait** with data alone, when it uses an effect the engine knows (`first`, `capture`, `fallBack`, `chase`,
`fierce`, `shaken`, `walls`, `lure`, `cover`, `senses`, `formation`, `salvage`):

```js
R.addField('weather', { name: 'Weather', kind: 'when', effect: 'cover', counter: 'You know what weather hides it.',
  values: ['never', 'always', 'night', 'day', 'rubble', 'hood'] });
```

It joins the pool, the engine follows it in battle, battle clues strike its values out, the counter (`R.EFFECTS[...]
.counter`: cancel, swap, press or volley) works once 5 traits are verified, and the Field Guide shows it as a dropdown.
A **new effect** needs a line in `effectsOf` / `hitOf` / `battle` in `engine.js`; a new **condition** a line in `COND`
and in `ctxFor` (what the battle looks like as everyone saw it). Values read in words through `H.valueName`
(`help.js`). Tests: `tests/engine.js`, section "the Field Guide: fields drawn and rolled each war", adds a made-up
trait to the pool and checks a war still deals 10 and the engine follows it.

**"Provoked by" and the provoked meter.** `R.FIELDS.provoked` (kind `provoke`) is in the shared pool like any trait.
Its values are the triggers in `R.PROVOKES` (`wallsBroken`, `homeHit`, `leaderKilled`, `towerLost`, `nightRaid`,
`linkCut`, `rescue`, `never`). Every round the engine counts each trigger for each race, in public (`st.ptrig[seat]`,
built in `finishRound` from `st.ptrigNow`, which battles, breaches, node kills and rescues fill in). At the next place
step every alien seat says how many times its own trigger fired (`rage` in its place plan; left out when 0). The seat's
provoked meter (`seat.prov`) rises by `R.PROVOKE.add` a time, up to `R.PROVOKE.max`, and cools 1 a round otherwise.
While it is above 0 the race is **enraged**: it hits `R.PROVOKE.hit` better (`hitOf`) and lands `R.PROVOKE.land` more
ground units a round (`drawCards`). A race that didn't draw the trait never rages. The clue is the timing
(`placeRage`), the audit checks every declaration against the trigger facts (`seat.rg`). A race that must always have it
puts it in `need`, and can fix its value with `only` (the Reef: `only: { provoked: ['wallsBroken'] }`).

**Add a trigger**: a line in `R.PROVOKES` (content/core.js), and one public fact a round in `finishRound` (the
`st.ptrig` block) or where it happens (`st.ptrigNow[seat].yourTrigger = 1`). The planner warning for it goes in
`planWarnings` (help.js).

**Secret and honest:** the values live only in the race's vault. The state holds which traits each race has and a
hash per trait. In a battle the race declares what it does there (worked out on its own device from its values and
the battle as everyone sees it); the audit at the end opens the values and checks every declaration, meter tick, bonus,
Share intel answer and struck-out value.

## Add a card

- Guerrilla cards (`R.GUERRILLA`): `{ id, kind, n, name, u, line }`. Kinds: `rally` (a pool placed anywhere the tower
  is held), `city` (a city is dealt with the card; you pick the space), `zone` (a space is dealt), `roll` (a city and
  two dice), `tactic` (`ambush`, `intel`). `n` is how many copies are in the deck.
- City events (`R.EVENTS`): `{ id, kind, n, good, name, line }`, kinds `city`, `zone` (optional `where: 'hood'`) or
  `roll`. A new event's effect needs a line in `resolvePlace` (cards that land on a space) or `drawCards` (city-wide)
  in `engine.js`.
- Alien landings (`R.LANDING.cards`): `{ id, name, mix }`.
- Tests to add: one check in the cards section of `tests/engine.js`.

## Add terrain

`R.TERRAIN` entries say what a state does: `hide`, `cover`, `first`, `slow`, `enter`, `hold`, `next`. A cause in
`R.TERRAIN_CAUSE` gives the same state a different name and look ("Ruined pen" and "Burnt-out shell" are both a
`shell`). Spaces only ever change for the worse: nobody rebuilds. Add a check to the terrain section of the tests.

## Add a combined attack

In one of the two races' files: `combos: { <other race id>: { id, name, city: '<race whose city it hits>', kinds,
line, ... } }`. Effects, all optional: `bomb: { dice, hit, hidden }` (hidden: it hits hidden fighters too), `snatch: n`
(people taken), `past: true` (taken even past defenders), `rubble: true` (flattens the space if it empties).
Stage-2 effects: `strip` (with `haul: n`), `nest`, `wire`, `breed: n`, `jam: rounds`, `cut`. Stage-3 effects:
`wall: n` (n walls go up on the roads into the space, the roads into the tower and the gateways first, for the race
whose city it is) and `pod` (a pod grows there for that race, before any `snatch`, so the people taken go into it). Combined attacks need both
races' links standing and are open from round 3, once every 3 rounds a pair. Each pair is written once;
`R.comboFor(a, b)` finds it either way. Tests: the combined-attacks section of `tests/engine.js` loops over every pair
of the races in the registry, so a new race's pairs are checked as soon as they exist.

## Hooks: when a race needs code

Most of a race is data. What still needs code sits behind a few named places in `engine.js`:

| Hook | Where | Used for |
|---|---|---|
| goal types | `goalMet` | `taken`, `flatten`, `hold`, `spire`, `nests`, `control`, `shipped`, `enclose` |
| acts | `afterBattleAt`, `resolvePlace` | what an act does to the city (snatch, flatten, claim, pen, spread, turn) |
| trait effects | `effectsOf`, `hitOf`, `battle` | the 12 battle effects in `R.EFFECTS`; a new one needs a few lines |
| progress meters | `measure`, `progressOf` | every goal measured in public, with its drops (`R.GOAL_DROPS`) |
| reward triggers | `finishRound` (the `st.trig` block) | the 8 in `R.REWARDS`; a new trigger is one public fact a round |
| weakness effects | `hitOf`, `finishRound`, `revealSet`, `radioOn` | pens, maze, signal, haulers, fire, dark |
| hidden seats | `vaultSync`, `buildPlace`/`buildOrders` (bots.js) | a race whose units live on its own device |
| walls | `edgeOpen` (who may pass), `wallError`, `buildWall`, the breach in `finishRound` | every race (shared skill) |
| captives on a countdown | `takePrisoners`, `holdCaptives`, `freeCaptives`, the ship-off in `finishRound` | a race that grows pods |
| rage | `placeRage`, `st.ptrig`, `enraged` (in `hitOf` and `drawCards`) | "Provoked by" |

## Stage 2: how the three new races are built

Stage 2 is done: six races, five cities, 15 combined attacks. What each new race needed in code, and where it lives:

| Race | Public acts (in its file) | Goal (engine `goalMet`, `measure`) | Engine pieces |
|---|---|---|---|
| **The Architects** (`architects.js`) | `strip`, `crater`, `search` | `spire`: `R.GOAL_N.spire` salvage at the build site | the build site (`siteError`, place plan `site`), the `strip` order (`afterBattleAt` → `stripAt`), haulers (`st.hauls`, `haulStep`, moved in `resolvePlan`, ambushed or delivered in `finishRound`), wrecking the site, `spireStage` |
| **The Swarm** (`swarm.js`) | `nest`, `search` | `nests`: `R.GOAL_N.nests` spaces nested | `nestError`, place plan `nest`, breeding in `resolvePlace` (`R.NEST.breedMax`), burning in `finishRound` (fire that falls to `scorched`) |
| **The Chorus** (`chorus.js`) | `hijack`, `wire`, `listen`, `search` | `control`: the tower plus `R.GOAL_N.control` hijacked units or gateways (at least one hijacked unit) | `wireError`, place plan `wire`; sleepers (`tap`, sealed by every seat every round), `spring` in the plan, `hijackSource`, `freeGear`, flickers at contact (`flick`, checked by the audit), going dark (human order `dark`, `darkNow`, `signalOn`, `radioOn`), listening (`st.heard`, the place plan's `whisper`) |

Terrain added: `spire`, `nest` (hive ground), `scorched`, `wired`, and the cause `stripped` on a shell. A terrain with
`owned: true` remembers its makers (`sp.go`); `cover: 'owner'` lets them defend better there.

Combined-attack effects the engine knows (`R.COMBO_KEYS`): `bomb`, `snatch`, `past`, `rubble`, plus `strip` (and
`haul: n`), `nest`, `wire`, `breed: n`, `jam: rounds` (the radio there goes quiet) and `cut` (every road into the
space is cratered). The stage-2 effects are done for the race whose city it strikes. `R.raceProblems` refuses a
combined attack with an unknown effect.

Weakness effects added: `haulers` (an ambush counts twice and arms two fighters), `fire` (a burning nest spreads to the
nests next to it), `dark` (a dark city keeps its own radio).

Saves (stage 2): `R.CONTENT_VERSION` was 5 and `R.MIN_LOAD` 4. `E.migrate(st)` brings a stage-1 state up to date (the new
state is added, empty; a stage-1 war has no gear taps, `st.taps: false`), and `E.apply` calls it, so stage-1 saves and
rooms carry on.

Secrets: a sleeper is only a hash in the state (`seat.tp`, one a round from every alien seat); which gear it reached
and its salt live in the vault (`V.taps`) until it springs or the war ends. What the Chorus overhears is kept in its
vault (`V.heard`). The audit checks every tap, every flicker (none hidden, none false) and every spring.

## Walls: a skill every race has

A wall shuts one road (`st.cities[c].wall[edge]` holds the seat that built it) for everyone but its builder: foot,
wheels and wings (`edgeOpen(st, c, edge, mode, who)`; `pathFor` passes the mover's seat, a hauler its race's). A race
builds them in its place plan (`walls: [edge, ...]`, up to `R.WALL.perRound`) from a space it holds, stands on or made
its own, with no humans on that end (`wallError`). Every race can; its own limits (`walls` in its file, else
`R.WALL.race`) are checked by the audit, so the engine never needs the race. The humans knock one down with the
`breach` order (2 units or a Technical at one end; it falls at the end of the round if they still stand there and no
aliens do; `R.WALL.risk`: a die of 1 costs one of the crew). A breach is a public trigger (`wallsBroken`) and the crew is
remembered (`st.brk`) so an enraged race can go after it. Walls on the **ring** (`C.ring`: every road into the radio
tower or a gateway, worked out when the city loads) are what the `enclose` goal counts (`ringWalls`, `wallNeed`). A
freed city's walls come down.

## Stage 3: how the two new races are built

| Race | Public acts (in its file) | Goal (engine `goalMet`, `measure`) | Engine pieces |
|---|---|---|---|
| **The Grapes** (`grapes.js`) | `snatch`, `pod`, `ship`, `search` | `shipped`: `R.GOAL_N.shipped` people shipped off for good | `podError`, place plan `pod` (terrain `pod`), captives held in the nearest pod on a countdown (`st.caps`, `R.POD.timer`), rescued when the humans hold that space alone (`freeCaptives`, the pod bursts: `burstPod`), shipped off when it runs out (`finishRound`). Measure: 2 a person shipped, 1 a person held. Weakness `pods`: every countdown a round longer, a burst pod counts twice |
| **The Reef** (`reef.js`) | `search` (and walls, like everyone) | `enclose`: every road into the tower and the gateways walled (`wallNeed`; a quarter fewer in Last city standing) | walls (above), "Provoked by" fixed to `wallsBroken`, `walls: { round: 2, war: 60 }`. Its bot builds the ring when calm, avoids fights, and goes after the crews that broke its walls when enraged. Weakness `breach`: one breach brings down all its walls on that space's roads, and never hurts the crew |

Terrain added: `pod` (owned, its growers defend better), and the cause `burstPod` on a shell. New state: `st.caps` (captive
groups: seat, city, space, count, how many were your fighters, the round they are due), `st.ptrig` / `st.ptrigNow`,
`st.brk`, each city's `wall`, and per seat `prov`, `rg`, `wb`, `shipped`, `pods`.

Saves: `R.CONTENT_VERSION` is 6 and `R.MIN_LOAD` is 4. `E.migrate(st)` brings a stage-1 or stage-2 state up to date
(the new state is added, empty: no walls, no pods, nobody provoked; its races never drew "Provoked by"), so older saves
and rooms carry on.

Secrets: "Provoked by" is a sealed trait like any other (only its hash is in the state); the trigger counts and each
race's rage are public, the reason isn't. Captives are counts, never which of your units; their countdown is public.

## Witnesses: people you recover tell you what they saw

`R.WITNESS` in `content/core.js` is all data:

- `fields`: the traits a witness speaks to (the ones a battle rarely shows: Senses, Night, Lure, Morale break,
  Teamwork, Rewarded by, Provoked by). A new trait that battles rarely show can be added here.
- `from`: which recoveries bring a witness: `pod` (captives freed from a pod), `escape` (prisoners escaping a wreck or a
  pod), `pen` (a pen broken open), `gear` (gear freed from a hijack), `retreat` (fighters falling back from a lost
  battle), `refugees` (the Refugees event), `search` (the human order **Search for survivors**). Set one to `0` to turn
  it off.
- `perRound`: at most this many witnesses a city a round (1). `muddled`: how many in 6 are muddled (1). `node`: 1 in
  this many witnesses also glimpsed where a link node is (4).
- `search`: where Search for survivors works (`on`: terrain), who can search (`kinds`), and how often someone is found
  (`find` in 6). Each space can be searched once.
- `names`, `how` (how the witness came to you), `quote` (one line a trait, `{v}` is the value ruled out) and
  `muddledQuote`: the words in the Field Guide.

How it works (engine.js, `witness()`): a witness is asked like any other clue: the race answers a value its trait is
*not*, the audit checks it at the end, and the request names the witness fields (`req.fields`), which the race must
use while one of them still has room. A muddled witness is decided by a hash of the war's id (public, the same on every
device): its tip goes into the Field Guide as an unconfirmed tip (`fs`), which crosses nothing out and may even be the
truth. Everything about a witness is public (who, where from, muddled or not, the tip once answered): `st.wit`.
Tests: `tests/witness.js`.

To add a new way of recovering people, call `witness(st, c, seat, 'yourKind', space)` where it happens and add
`yourKind` to `R.WITNESS.from` and `R.WITNESS.how`.
