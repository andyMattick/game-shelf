# CryoNation: handoff for a Steam port (Unity or Godot)

**Since Dec 19, 2026 the game is the Colony** (`cn-colony.js`, `cn-colony-bots.js`, `data/colony.json`), with the
stack simulation below it as `state.world`. `GAME_API` is the Colony; `GAME_API.stack` is the stack slice alone.

## The Colony: state and actions

```
newGame(seed, { faction?: 'crown'|'midsole'|'warrens'|'abyss', noPlayer? }) -> State
actor(State)            -> the faction whose decision is waiting (state.step.who), or null when over
choices(State)          -> every legal action for that step (except 'send', checked by can)
apply(State, seat, a)   -> new State (never mutates; a refused action returns the input plus lastRefused)
botAction(State, seat)  -> one legal action (reads only public state; its randomness is hash01 of public facts)
view(State, seat)       -> State minus deck orders, hidden deep danger, the next planet card and withheld records
isOver / result         -> { round, end: 'deck'|'rounds'|'collapse-aether'|'collapse-famine', winner, influence, stats }
```

The round is a chain of **steps** (`state.step.k`): `slot` (Mission Czar), `wake`, `give`, `works`, `build`,
`approve` (`what: tech|laser`), `post` (each faction), `soldiers`, `purge`, `place` (turns), `casualty`, `reward`,
`stabilize`, `laser`, `power`, `penalty`, `over`. A step with one legal choice is taken by the engine itself, so a
port never shows a choice that isn't one. The phases are in `C.PHASES`; each phase function resumes from `state.ph`.

| action | fields |
|---|---|
| `slot` | `mission` (instance id), `fac` |
| `wake` | `n` |
| `give` | `fac`, `colonist` |
| `works` | `plan`: `food` `salvage` `training` `split` |
| `build` / `demolish` / `buildDone` | `id` (building def) / `b` (instance) |
| `approve` | `ok` |
| `post` / `enlist` / `ready` | `eng`, `b` / `card` |
| `approveSoldiers` | `ok` |
| `purge` | `eng` or null |
| `send` / `pass` | `mission`, `units` (colonist ids), `soldiers`, `garrison` |
| `hurt` | `colonist` |
| `reward` | `fac`, `item` (index into the step's items) |
| `stabilize` | `ok` |
| `laser` | `levels` 0..2, `refined` |
| `shut` | `b` |
| `penalty` | `fac` |

**State** (plain JSON, 60 to 95 KB): `round`, `phase`, `ph`, `step`, `f{fac}` (inf, parts, hand, soldiers, stock),
`col{id}` (fac, role miner|engineer|soldier, spec, name, doctrine, state deck|woken|hand|posted|mission|hospital|
settled|works|enlisted|dead, holder), `deck`, `mdeck`, `missions{iid}` (def, fac slot, units, soldiers, garrison,
hid), `slots`, `dark`, `buildings[]` (def, eng, on, off), `supply`, `aether`, `aetherBy`, `hole` (depth, max, lost),
`moods{site}`, `temp`, `planet` (deck, next, forecast), `czars`, `hospital`, `garrison`, `tsp[]`, `log[]` (the text
feed), `fx[]` (this step's effects for the presentation: `slot`, `wake`, `give`, `works`, `build`, `demolish`, `post`,
`purge`, `enlist`, `send`, `roll` (all dice), `hurt`, `reward`, `close`, `collapse`, `laser`, `produce`, `shut`,
`disaster`, `penalty`, `planet`, `mood`, `raid`, `offline`, `removal`, `declassify`, `creed`, `overbuild-announce`,
`overbuild-reveal`, `overbuild`, `income`, `round`, `end`), `world` (the stack state below), `stats`.

**Porting map (Colony):** `cn-colony.js` -> `Colony` (flow, choices, apply, removals, the planet); `cn-colony-bots.js`
-> `ColonyBots`; `colony-map.js` + `colony-ui.js` -> rebuild in the engine (see "The top-down map" below; the art
direction is at the top of `colony-map.js`). The world is ticked with `CN.tick` ten times a round; keep the call order. Determinism: the Colony
draws from `state.rng` (mulberry32), the world from `state.world.rng`; bots never draw.

**Assets wanted (Colony):** the planet as a layered cutaway (sky with aurora by Aether, ice ranges, the wreck, vents
with steam, ice caves, the mirror field, the relay spire, the colony domes and cryo-stack tower, the shaft and six
galleries with what waits in each), mission markers, dice, the laser beam, glassing, colonists walking out.

## The top-down map (Dec 19)

The main view is the planet from straight above. It is presentation only: nothing in it changes the state, and a port
can rebuild it in any engine from these rules.

- **World:** a 1500 x 1000 chart (`ColonyMap.SITES`: x, y, radius, kind). The colony (vault in the middle, a ring of up
  to 12 building domes at radius 78, four faction quarters at 118, the hospital to the south, the garrison to the
  north) at (760, 540); the mission places `wreck`, `vents`, `caves`, `heliostat`, `spire`; the works `food`,
  `salvage`, `training`; the Hole's pit at (1132, 730), radius 176, with level i's terrace from radius 176 - 23(i-1)
  inward and its spot on a spiral (`hole1`..`hole6`). Undrilled levels lie under an ice lid of radius ringOut(depth+1).
- **Trails:** a quadratic curve from the colony's edge to each site (`ColonyMap.road`); the Hole's ramp spirals from the
  rim down to each level. A walk from A to B is A's trail reversed, then B's (`ColonyMap.path`).
- **Who stands where** (`targets` in colony-ui.js), from the state alone: `woken` at the vault's plaza (they walk out of
  the vault), `hand` at their holder's quarter, `settled` just outside it (smaller), `posted` at their building's dome,
  `mission` at the mission's site, `works` at the plant (`col.at`), `hospital` lying in a bed, `deck`/`dead`/`enlisted`
  not drawn. Soldiers (`f[fac].soldiers`, `mission.soldiers[fac]`) and the garrison (`garrison`, `mission.garrison`)
  are drawn as up to 8 figures a place, each keeping its place between frames so they walk. People at one place stand
  in rings round its anchor, ordered by id.
- **Figures:** tinted by the faction they serve, a ring at the feet in their own layer's colour if it differs; shape by
  role (miner: hood and headlamp, swings a pick at work; engineer: yellow hard hat, tool case, sparks; soldier: helmet,
  square shoulders, rifle, paces on guard); never under about 15 screen px. Walk speed 150 units/s at 1×; the hurt walk
  at 0.6. A dotted line in their colour runs from a walker to where they are going.
- **Events on the map** (from `state.fx`): `roll`/`raid` -> dice beside the site; `disaster` -> fog sweep (10), the
  ground surges at the Hole (20), lightning between the domes (30), frost (famine); `planet` -> a gold glow where the
  planet gives, red or weather where it fights (table `PLANET_FX` in colony-ui.js); `laser` -> a beam down the shaft and
  a new terrace; `overbuild-reveal` -> the target ringed in red; `overbuild` -> a beam from the east edge and the site
  fused to glass (permanent, from `moods`); terraformers walk in from the east edge from the announcement on. Aether
  haze: violet fog over the chart, thicker by the Hole, more as `aether` climbs.
- **Input:** tap a site (its tap target is at least 44 px; a tag beside it can be tapped too), drag a person from the
  panel onto a site, drag to pan, pinch or wheel to zoom (1 to 4×), ⌖ for the whole chart, 1×/2×/4× speed.
- **Pacing:** the next bot step waits for the card or dice in hand, for the caption queue to settle, and for walkers to
  arrive (capped at 3.5 s / speed).
- **Assets wanted:** top-down sprites for the colony domes and vault, the wreck, mirrors, spire, vents, caves, the pit's
  terraces, and the three figure types with a walk cycle and a work loop each.

**Tests to port with it:** `tests/colony-rules.js`, `colony-sim.js`, `colony-nopeek.js`; for the map, the rules in
`tests/map-sites.js` (every offered site tappable at phone sizes). Re-export the goldens
(`node pipeline/checks/export-golden.mjs games-src/cryonation 5 --out games-src/cryonation/unity/golden`) after any
rule or number change.

---

## The stack slice (underneath)

The web build is the design reference and the rules' one home until they settle. Everything a port needs is in the
pure engine (`cn-*.js` minus `cn-art.js`), the data (`data/*.json`) and the goldens (`unity/golden/`). See also the
shelf's `pipeline/UNITY.md` for the general method.

## Two ways in

1. **Run the same engine inside the game** with a JS host (Jint, BSD-2; or ClearScript for Godot/.NET). Load the files
   listed on `api.js`'s first line in that order, then `api.js`, and call `GAME_API` with JSON in and out. The engine
   uses no DOM, timers, `Math.random`, `Date`, generators, modules or locale text (checked by the pipeline). A whole
   120-cycle session is about 200 actions; one cycle costs about 0.2 ms in V8.
2. **Port 1:1 to C# or GDScript.** The files map to classes one for one (below). Prove the port with the goldens: load
   `initial`, apply `actions`, compare the FNV-1a hash every 50 actions and the final state.

## Porting map

| JS file | Port as | Holds |
|---|---|---|
| `cn-core.js` | `Sim` (static) + `Rng` | mulberry32 (`rand`), `hash01`, lookups, `NewGame`, `Tick`: economy, Depth Tax, Bleed, relations, conflict, NPC motives, stress, lifecycle, schisms, Derived Constructs, population, notables, Relic Hive |
| `cn-angel.js` | `Angel` | the six rules, ladder (`SetRung` throws on a skip), TSP records, authorization, decision-event log + export |
| `cn-worms.js` | `Worms` | synthesis, deployment, `Rewrite` outcomes, Sovereigns, Coreworm at revival |
| `cn-overbuild.js` | `Overbuild` | schedule, draw, strike, relics, surface crisis |
| `cn-actions.js` | `Actions` | `Apply` (the only mutator), `Can` (returns the reasons an action is blocked) |
| `cn-narrative.js` | `Encounters` | encounter triggers and scripts (text from `data/narrative.json`) |
| `cn-view.js` | `View` | readings: lagged, noisy, surveyed, dosed, masked; the UI must read stages only from here |
| `cn-bots.js` | `StandInPlayer` | for soak tests and attract mode; reads only the view |
| `cn-art.js`, `ui.js`, `sound.js` | (rebuild in engine) | presentation only |

Determinism rules to keep: every random draw comes from `st.rng` through `rand`, in the same order; reading noise and
the bot use `hash01` (FNV-1a + mix) and never touch `st.rng`; numbers are rounded with `r2` (`Math.round(x*100)/100`)
where the JS rounds; `Math.imul` and `>>> 0` are 32-bit integer multiply and unsigned shift.

## State and action API

```
newGame(seed, { noPlayer? }) -> State       same seed, same world
apply(State, seat, Action)   -> State       a new state; never mutates its input
can(State, Action)           -> { ok, why[] }
view(State, seat)            -> { t, cycles, readings: { civId: { est, lo, hi, stageLo, stageHi, conf, tier, lagCycles, surveyed, dosed, dissent } } }
botAction(State, seat)       -> Action
isOver(State) / result(State)
angelLog(State)              -> the decision-event log export (format "cryonation.angel-log", version 1)
content()                    -> all data tables
```

**Actions** (seat is always `"midsole"`; time is an action too):

| type | fields |
|---|---|
| `tick` | (advance one cycle) |
| `envoy`, `pact`, `endPact`, `aid`, `embargo`, `squeeze`, `survey` | `target` |
| `mediate` | `conflict` (id) |
| `reclassify` | `on` (bool) |
| `invest` | `node` (a Crown surface work) |
| `backFaction` | `target`, `side`: `orthodoxy` or `reform` |
| `salvage` | `relic` |
| `requestAuth` | `worm`: `barrow` or `core`, `target` |
| `synthesize` | `worm` |
| `deploy` | `item` (batch id), `target`, `mode` (Barrowworm: `erase`, `implant`, `back-reform`, `back-orthodoxy`), `doctrine` |
| `encounter` | `kind`: `doublewrit` or `sovereign`, `choice` |

An invalid action returns the state unchanged except `lastRefused = { t, type, why[] }`.

**State** (plain JSON; draft schema in `unity/golden/state.schema.json`): `t`, `cycles`, `over`, `rng`, `noise`,
`gameSeed`, `player`; `civs.{crown,midsole,warrens,abyss}` (layer, doctrine, pop, cap, stock{raw,heat,credit}, nodes[],
territories[], stage, stageAge, strain, stress, stressParts, scarcity, exposure{doctrine:amount}, dose, schism, resolve,
residual[], novel[], hist[] (positions for the lag), revivalIn, coreworm, trig); `rel{"a|b"}`, `contact{"a|b"}`,
`shafts`, `pacts[]`, `conflicts[]`, `doctrines{dcN}` (Derived Constructs: lineage, lineageTag, immutability, compat,
novel), `notables[]`, `schisms[]` (history), `angel` (rung, pending, hist, tsp[], log[], auth), `me` (the player's
worms, cooldowns, surveys, holdings, provocations, decisions), `overbuild`, `relics`, `hive`, `encounters`, `offers`,
`feed[]` (the narrative ticker, last 220), `fxq[]` (this step's effects for the presentation layer: `stage`, `schism`,
`collapse`, `reform`, `derived`, `revival`, `core`, `rewrite`, `dose`, `ladder`, `conflict`, `sovereign`, `adopt`,
`overbuild-announce`, `overbuild`, `crisis`, `declassify`, `encounter`, `synth`, `flow`), `stats`.

## Data

`data/*.json`, one file per table, each with an `_about`: doctrines and the 6×6 compatibility matrix, layers and
knowledge tiers, resources (tax, parity, upkeep), worms (costs, windows, rewrite thresholds), ANGEL (rules, ladder,
TSP, voice lines), Overbuild and relics, constructs (triggers, Novel Property pool, faction names), names, narrative,
actions, tuning (the clock, stress weights, population, Bleed, relations, Sovereign rates, NPC motives, Hive).
`unity/golden/content.json` is the same, exported. Change a number in JSON, run `node tools/build-data.mjs`, rerun
`tests/sim.js` and re-export the goldens (`node pipeline/checks/export-golden.mjs games-src/cryonation 5 --out games-src/cryonation/unity/golden`).

## Real vs stubbed

| Real (simulated, tested) | Stubbed |
|---|---|
| Four layer civs, stress, lifecycle 1–5, Bleed, compatibility, schisms, Residual Sects, Derived Constructs with Lineage Tags and Novel Properties | Driftworm, Vaultworm, Curiosity Worm (data only; Residual Sects are flagged as Vaultworm targets) |
| Three resources, Depth Tax, Depth Parity (and its exploit) | WildsEngine: one Relic Hive pulse; no Doctrinal Contamination |
| Threadworm, Barrowworm, Coreworm, Synthesis Bay, authorization, viability windows | Victory conditions, unit rosters (slice scope) |
| Clean, Doublewrit, Doctrine Shock, Sovereign | Voice: hook ids only (`audio` in narrative.json) |
| ANGEL's six rules, ladder, TSP (five forms), decision-event log export | Thaw Sequence Protocol access for players (a late-game milestone per the bible) |
| One Overbuild; relics and the full-collection crisis | Further Overbuild events and the civilizational reset |
| Two encounters (Doublewrit, Sovereign) | |

## Engine notes

- **Time** is the port's job: the web build fires `tick` every 45 / 22.5 / 10 s (`tuning.campaign.secondsPerCycle`).
  Pause whenever a modal (encounter, declassified record, Overbuild, schism, ANGEL's ladder on you) is open.
- **Presentation** reads `fxq` after each `apply` for animations and `feed` (with `kind`, `big`, `civ`) for text.
  ANGEL's `tsp` records are revealed through a feed entry of kind `tsp` with the record id.
- **Never show `civ.stage` or `strain`** to the player; use `view`. That is a design rule (stage readable, never obvious).
- **Assets wanted**: the four strata as layered parallax scenes (sky with terraformers; Crown terraces, dome, spire,
  heliostats; Midsole arcade, kilns, Thermal Ring, foundry; Warrens pipes, taps, pump wheel, frosted pod ranks; Abyss
  heat signatures, brine wells, salvage), stair shafts with walkers, ANGEL's filament and scan sweep, the Overbuild glassing,
  dose haze, schism crack, conflict sparks; voiced lines for every `audio` id; an ambient drone per layer.
- **Platform**: nothing here needs network, accounts or native code. Saves are one JSON state (60–80 KB).
