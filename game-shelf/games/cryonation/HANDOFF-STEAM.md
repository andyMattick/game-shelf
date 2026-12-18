# CryoNation: handoff for a Steam port (Unity or Godot)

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
