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

Stage-2 cities (Washington D.C. and San Antonio) are listed in `R.COMING` and drawn once their files exist.

## Add a race

1. Copy `content/races/takers.js` to `content/races/<id>.js`.
2. Fill in:
   - `id`, `name` ("The ..."), `short` (3 letters for the Field Guide's columns on a phone), `one` (one of them),
     `order`, `color` and `glow` (its look once identified).
   - `units`: `g` (ground), `h` (heavy), `f` (flyer), each with `name`, `one` and `look`. Every race uses the same
     numbers by type (fighters 5+, heavy 4+ and two hits, flyers 5+); what makes a race different is what it does.
   - `node`: what its link node is called and looks like.
   - `motive`: `text`, `line`, `targets` (space kinds it goes for) and `goal`: one the engine can check in public:
     `{ type: 'taken', n: 12 }`, `{ type: 'flatten' }` or `{ type: 'hold', n: 3 }`. (A new goal type needs a few lines
     in `goalMet` in `engine.js`; see "Hooks" below.)
   - `weapon`: `text`, how it fights in words (flavour; its Field Guide traits say exactly how, and change each war).
   - `weakness`: `text` and `effect` (what opens up once it is fully known: `pens`, `maze`, `signal`, or a new one;
     see "Hooks").
   - `fields`: how its 10 Field Guide traits are drawn and rolled each war (see "Field Guide traits" below):
     `need` (traits always in, besides Marks and Motive), `likely` (draw weights, default 1), `only` (the values a
     trait may take for this race), `weights` (value weights), `rewardNot` ("Rewarded by" values it never has).
   - `acts`: what it does in public, from `R.ACTS` (`snatch`, `pen`, `turn`, `flatten`, `crater`, `surge`, `claim`,
     `spread`, `cloak`, ...). The end-of-war audit checks a race only did what is on this list.
   - `hidden: true` if its units live on its own device and only show when they strike (like the Unseen).
   - `growth`: the terrain cause its spreading growth shows (`tech`, `hive`, `wired`), if it spreads.
   - `supply`: for a race that lands extra units early and runs out (like the Annihilators).
   - `meanings`: what each space kind means against this race (shown on the info card once identified).
   - `reshape`: one sentence for How to play.
   - `bot`: weights for the alien bot (`snatch`, `flatten`, `claim`, `guard`, `lines`, `nodes`, `crater`, `rubbleShy`).
   - `combos`: its combined attacks, keyed by the other race's id (see below).
3. Check its traits: `need` must leave room (at most 8), every `only` value must be one of the trait's values, and
   the motive's goal type must be one the engine measures (its progress meter). `R.raceProblems` refuses a race file
   that breaks these, with plain reasons.
4. Add the `<script>` line to `index.html` and the `@load` line of `api.js`.
5. `stage: 2, playable: false` lists a race in the Field Guide (it is "possible") without dealing it. Remove both when
   it is built.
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
Combined attacks need both races' links standing and are open from round 3, once every 3 rounds a pair. Each pair is
written once; `R.comboFor(a, b)` finds it either way. Tests: the combined-attacks section of `tests/engine.js` loops
over the pairs listed there: add yours.

## Hooks: when a race needs code

Most of a race is data. What still needs code sits behind a few named places in `engine.js`:

| Hook | Where | Used for |
|---|---|---|
| goal types | `goalMet` | `taken`, `flatten`, `hold`; stage 2 adds `spire`, `nests`, `control` |
| acts | `afterBattleAt`, `resolvePlace` | what an act does to the city (snatch, flatten, claim, pen, spread, turn) |
| trait effects | `effectsOf`, `hitOf`, `battle` | the 12 battle effects in `R.EFFECTS`; a new one needs a few lines |
| progress meters | `measure` | `taken`, `flatten`, `hold` measured in public (with their drops); stage 2 adds `R.MEASURES.spire`, `.nests`, `.control` |
| reward triggers | `finishRound` (the `st.trig` block) | the 8 in `R.REWARDS`; a new trigger is one public fact a round |
| weakness effects | `hitOf`, `finishRound`, `revealSet` | pens, maze, signal |
| hidden seats | `vaultSync`, `buildPlace`/`buildOrders` (bots.js) | a race whose units live on its own device |

## Stage 2: what is hooked and what each new race still needs

- **The Architects** (`content/races/architects.js`): in the Field Guide now. Needs: act `strip` (an effect in
  `afterBattleAt`: a space becomes a stripped shell and adds salvage), goal `spire` (salvage hauled to the build site;
  terrain `spire` exists), the haulers as a counter-mission, and its weakness effect `haulers`.
- **The Swarm** (`content/races/swarm.js`): needs act `nest` (growth with cause `hive` that adds a unit each round),
  goal `nests` (8 spaces), and burning nests (a fighter order) leaving scorched ground.
- **The Helpers** (`content/races/helpers.js`): needs act `hijack` (control of a human technical or scout for some
  rounds: a unit's owner changes while its look stays human), goal `control`, terrain cause `wired` (vision there),
  "going dark" (a human order per city that blocks hijacks and stops that city sharing), and an `onBroadcast` hook so it
  reads the human radio and Summits in its city.
- **Progress meters** for `spire`, `nests` and `control` (`R.MEASURES`, with their drops: a destroyed build site, a
  burned nest, cut links). Until then their meter reads 0 and the Motive dropdown rules those goals out quickly.
- **Combined attacks** for the new pairs (10 in all with five races, 15 with six).
