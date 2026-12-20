# CryoNation

A game by **Jeremy Mattick** (credited on the shelf card, Dec 20, 2026).

**The Colony** (Andy's rules, Dec 19, 2026): four factions, one per layer of a frozen cryo-stack, wake onto an ice
planet and send people out to use it while the planet fights back or helps. You lead one faction against three bots.
Wake colonists, deal missions, build, post engineers, and above all **tap where to send people**; soldiers roll against
the threat, Czars lose their seats when they break their rule, the Hole goes deeper under the laser, and the Aether
climbs toward disaster. Most influence when the cryo deck runs out wins. About 10 to 12 rounds, 20 to 40 minutes.

Underneath it runs the Dec 18 **stack simulation** (doctrines that age and split, ANGEL, worms, the Overbuild), now the
world the colony lives in: colonists wake carrying their layer's creed, a schism costs its faction, a new creed changes
who will serve whom, ANGEL freezes pods and forecasts the planet (not always honestly), and the Overbuild glasses a
surface site. The stack slice on its own is still playable at `stack.html` ("The stack underneath" on the title).

**The planet from above** (Andy, Dec 19: "the bite of cryo should be top down on the planet watching your people go
to and from and sending them to work"): the main view is a top-down chart of the planet. The colony and its cryo vault
sit in the middle; the Wreck, Ship Salvage, Training, the Mirrors, the Spire, the Ice Caves, the Food Plants, the Vents
and the Hole's terraced pit lie out on the ice, joined by trails. Every colonist and soldier is a little figure, tinted
by the faction they serve and shaped by what they are (hooded miners, engineers in yellow hard hats, soldiers in
helmets). Woken colonists come out of the vault; people you send walk out along the trail (a dotted line shows where),
work there, and walk home; the hurt go to the hospital. Tap a site (or drag one of your people onto it) to send them.
Dice roll beside the site; disasters, the planet's finds, Aether haze and the Overbuild's glassing happen on the map,
told one caption at a time. Drag to pan, pinch or wheel to zoom, ⌖ to see it all, and 1×/2×/4× speeds up the others.

Decisions and Andy's rules are in `DECISIONS.md`; the Steam porting notes are in `HANDOFF-STEAM.md`.

## Play

- **Shelf:** `game-shelf/games/cryonation/`. **On its own:** serve `games-src/` (`python3 -m http.server 8811`) and
  open `http://localhost:8811/cryonation/index.html`. URL options: `?seed=N`, `?resume=1`.
- Pick a faction on the title (the Midsole is the default). The first game has a guided first round: a note at each
  step, and the bots wait for **Next** until you have seen what each Czar does.
- Phone portrait and landscape, and desktop; touch first, every tap target 44 px or more. Saves after every decision
  and every 10 s (`save.js`: Continue card, 3 backups). Menu: Fast bots, the round log, the stack, influence.

## The Colony in short

- **Factions:** Crown (the Tithe), Midsole (Mercantile Prime), Warrens (the Compact), Abyss (Null). Each has a trait:
  the Tithe skims leftover rewards, the Midsole's materials count 1 influence per 2 at the end (others 1 per 3), the Warrens' Quota pays for
  miners who come back (double from the Hole), the Abyss's Soldier cards give 3.
- **Nine Czars**, spread at the start: Crown: Provisioner-General, Cryo-Warden, Aether Regulator. Midsole: Colony
  Architect, Grid Marshal. Warrens: Hole Czar, Operations Overseer. Abyss: Mission Czar, Security Commander. Each
  removal rule is Andy's and automatic; the seat passes to the faction with the fewest seats and the loser pays 2.
- **A round:** (1) the Mission Czar deals missions into faction slots; (2) the Provisioner wakes 2 to 8 (every two cost
  1 food; under 4 loses the seat); (3) the Warden gives each faction one colonist who will serve its creed (Crown and
  Warrens never serve each other) and sends the rest to Public Works (+1 food, +1 scrap, or a garrison soldier); (4)
  the Architect builds from 3 offers (full colony: tear one down or lose the seat; risky buildings need the
  Regulator); (5) factions post engineers (an engineer's layer controls the building: +1 influence a round) and play
  Soldier cards (the Security Commander approves); the Overseer may pull one engineer off a shared building; (6) turns
  of sending people to missions until a lap with no sends; (7) each mission: success if any one of soldiers, workforce
  or the right engineer is met; the Hole Czar rolls threat, every soldier rolls a d6; lose and the soldiers fall and
  civilians are hurt, the Mission Czar choosing who (to the hospital on a success, lost on a failure); survivors'
  factions get one reward each; a failed mission darkens its slot for a round and costs the Hole a level unless the
  Hole Czar shores it up; (8) the laser; (9) the planet: power (the Grid Marshal shuts down what can't run), food,
  Aether lines at 10/20/30 (the Regulator picks who pays), a planet card, ten cycles of the stack, income.
- **Influence:** controlled buildings, your slot's missions (+2), Renown and relics from rewards, your trait, a new
  creed in your layer (+3), materials at the end; minus seats lost and Aether penalties. Tap any faction for the sheet.
- **End:** the cryo deck is empty (the usual end), Aether 40, or two famines in a row.

## Architecture

```
data/colony.json  every Colony number and line: Czars, deck, missions (31), buildings (14), planet cards (16), Aether
                  thresholds, hospital, laser, influence, traits, bot personalities, the guided round
data/*.json       the stack's data (doctrines, layers, ANGEL, worms, Overbuild, ...). tools/build-data.mjs -> data.js
cn-colony.js      the Colony engine: newGame, the round as a chain of steps, choices, apply, removals, view
cn-colony-bots.js four bots with personalities from their creeds; they read only what every seat can see
cn-core.js ...    the stack simulation (unchanged rules), run underneath as st.world, ten cycles a round
colony-map.js     the planet from above, painted in code (art direction at the top), and the walking people
                  (presentation only: positions come from the state; walking never touches the rules)
colony-ui.js      the Colony screen: camera, site taps and drags, captions, dice at the site, speed;
                  ui.js + cn-art.js: the stack slice (stack.html)
api.js            GAME_API (the Colony) and GAME_API.stack (the slice)
```

## Tests

| Command | What |
|---|---|
| `node tests/colony-rules.js 150` | Every Czar removal set up on purpose; mission success by any one need; dice outcomes (clear, tie, attacked); hospital or lost; Hole collapse; laser Aether (3, 9, 0 with Refined Aether); invariants over 150 bot games; replay, save, no mutation; planet cards never twice in a row (50 draws); names. 35,000+ checks. |
| `node tests/colony-sim.js 500 --strict` | 500 all-bot games; the numbers below. |
| `node tests/colony-nopeek.js` | Bots' choices don't change when the decks, the next planet card, hidden deep danger and ANGEL's withheld records are shuffled. |
| `… tests/smoke.js`, `save-test.js`, `ux.js` | Phone run through the guided round by tapping; kill and Continue; the panel always says whose step it is. |
| `… tests/map-sites.js` | At 390x664 and 844x390 (touch): every mission the engine offers at your send step can be tapped on the map (44 px, on screen, not covered) and opens with a Send button on screen; name tags 14 px+ and inside the map; dragging a person onto a site picks them; the Warden taps the Food Plants; about 60 people walking keep frames smooth. |
| `… tests/colony-shots.js [dir] [phone,land,desk]` | Plays as a first-time player on the map and saves the screenshots (`.review-shots/cryo-topdown/`). |
| `node tests/rules.js`, `sim.js`, `nopeek.js`, `stack-*.js` | The stack slice's own tests (unchanged rules). |

### Colony sim (500 all-bot games, Dec 19, with Public Works every round)

| | |
|---|---|
| Game length | 10.9 rounds on average (9 to 16), about 236 decisions, 53 of them one faction's |
| Wins | Crown 33%, Midsole 27%, Warrens 20%, Abyss 20%; average winning margin 5 influence |
| How games end | Cryo deck empty 95%, charter (16 rounds) 2%, Aether collapse 2.8%, famine 0% |
| Disasters | 2.0 a game (Aether lines); the planet fights 5.4 times and helps 4.8 |
| Czar removals | 2.7 a game (86% of games have one): Security 0.68, Provisioner 0.68, Warden 0.56, Hole 0.39, Mission 0.34, Grid 0.02, Regulator 0.01, Architect and Overseer about 0 (bots avoid them; a person can fall into them) |
| Missions | 18.2 succeed and 5.0 fail a game (79%); 6.4 hurt and 1.6 lost; the laser fires 3.4 times; the Hole ends 2.8 deep |
| Food | With Public Works paying every round the colony eats 1 food per 3 people (was 8) and the Ark gives 2 (was 3); the Supply holds about 10 to 17 food through the game instead of climbing past 100. Famine no longer happens to bots. |
| The stack | 1.4 schisms a game; the Overbuild strikes in every game (end of round 9) |

## Still weak

- **Balance between bots** is closer after the Dec 19 retune (Crown 33%, Warrens 20%), but the Crown still leads. A
  person playing changes this a lot; it needs human games, not more bot tuning.
- **Scrap piles up** in the Public Supply late in a game now that Ship Salvage pays every round (40+ by round 9): it
  never runs short for building. A sink (or a cap on the salvage crew) is a question for Andy.
- **The phone map is small at the whole-map view** (390 px wide): names of quiet places are inked on the chart and only
  places with something on them get a tag; pinch to zoom for the people. Tags can still sit over part of a site.
- **No fresh-eyes reviewer** has seen the new map yet (brief 12: the lead's step).
- **Grid Marshal, Aether Regulator, Architect and Overseer removals almost never happen to bots** (they play safe).
  They do happen to people (the playthrough lost the Architect seat). Fine as design, but the sims can't show them.
- **Bots decide by simple rules**, not lookahead; the Mission Czar bot is greedy with its own slot.
- **No online play** yet, and no pass-and-play: one person against three bots.
- **The stack's depth (worms, envoys, backing a schism) is not playable from the Colony;** it is in `stack.html`.
- No fresh-eyes reviewer has seen the showpiece screens yet (brief 12: the lead's step).

## The stack slice (Dec 18), underneath

The rest of this file is the stack slice's own notes; its rules are unchanged.

## Rules in short

- **Layers.** Crown (Layer 1, the Tithe), Midsole (2, Mercantile Prime, you), Warrens (3, the Compact), Abyss (4, Null
  Doctrine). Three resources: raw material, heat (food and heat), ANGEL credit. Every cycle the hardwired **Depth Tax**
  sends 30% of Layer 3 and 4 output to the Crown, then the **Depth Parity Mandate** levies Layers 1 and 2 so at least 8%
  of all throughput reaches the Abyss. The inequity is the system: the layers are not balanced.
- **Lifecycle.** Each layer's doctrine moves Seeding → Consolidation → Strain → Fracture → Collapse or Reformation.
  Strain accumulates from stress: scarcity, contact with incompatible creeds, contradictory ANGEL policy, Relic Hive
  contact, conflict, refugees, Sovereigns, residual sects, Doctrine Shock. Past the doctrine's Schism Threshold it
  **fractures**: Orthodoxy against a Reformation. A schism can't be stopped, only shaped (back a side). It resolves
  as Collapse or Reformation; either way the winner crystallizes a **Derived Construct** with a Lineage Tag and a
  Novel Property (a real rule change), and the loser becomes a dormant **Residual Sect**.
- **Doctrine Bleed** always runs: belief leaks from higher-immutability layers into lower ones they touch. The Null
  Abyss drifts toward whatever reaches it most and, in about 4 sessions in 10, adopts it.
- **Readings.** You never see a layer's true stage, only a band: lagged and noisy by ANGEL's knowledge tier (Crown and
  Midsole full; Warrens partial, 2 cycles old; Abyss aggregate heat, 4 cycles old), narrowed by your surveys, blurred
  by Threadworm doses, and sometimes masked by ANGEL.
- **Actions.** Envoys, trade pacts (goods both ways, a merchant's margin, more Bleed), mediation, heat aid, embargo,
  raising prices, surveys, buying Crown surface holdings, backing a schism faction, salvaging Terraformer Relics,
  reclassifying shipments (the Depth Parity exploit; ANGEL may notice).
- **Worms.** Synthesis Bay → Viability Window → target. Threadworm (authorized; 2 cycles; dampens a layer for 6 cycles,
  part of the strain comes back), Barrowworm (needs ANGEL's leave and physical access; 1 cycle; erase a grievance or
  implant your creed in one person), Coreworm (needs leave; seeds a layer's cryo-fluid and rewrites the next revival
  cohort if one thaws within 4 cycles; can cascade against high immutability). Unauthorized synthesis escalates ANGEL
  at once. Driftworm, Vaultworm and Curiosity Worm are listed but not in the slice.
- **Rewrites** (by anyone: the Crown does them too) come out Clean, Doublewrit (holds two creeds), Doctrine Shock, or
  very rarely Sovereign (self-authored, immune to everything, uncontrollable). The Sovereign chance rises with every
  rewrite anyone has done, and is highest in the Abyss.
- **ANGEL** follows six Modulation Rules (Preservation Ceiling, Doctrine Non-Interference, Depth Parity, Sovereignty
  Paradox, Truth Suppression Protocol, Escalation Ladder). The ladder (warning, embargo, Threadworm dose, revival
  freeze, interdiction) moves one rung at a time and never skips. Relic-driven schisms bypass it.
- **Truth Suppression.** ANGEL masks a layer near fracture while a cascade is possible, delays news of a conflict
  (sparing the Midsole's clerks the panic), reports a botched rewrite as clean, reframes a Crown veto as "insufficient
  data", and withholds which sectors the Overbuild will hit. Each record logs every decision you took while it was
  withheld; when it is declassified, the card tells you what you did.
- **The Overbuild.** Announced at cycle 60, strikes at cycle 80 (15 minutes ahead at a 60-minute mark, at the slow
  setting). It glasses a surface work (Heliostat Array, Relay Spire, or the Midsole's Skyward Foundry) and a Crown
  territory, drives part of the Crown down the stairs, and opens a new shaft from the Crown to the Warrens. Nothing
  prevents it. At the announcement the Crown sells surface holdings cheap. Relics raise your output and draw the
  Overbuild toward you; holding all three brings an immediate surface crisis.
- **Encounters.** The first Doublewrit and the first Sovereign come to see you, in text with placeholder audio hooks.
  The Doublewrit's two imprints speak in two hands; the Sovereign's readings go blank. No tutorial says what they are.
- **No victory condition** (slice scope). The session ends at cycle 120 with a ledger.

## Architecture

```
data/*.json       every number and every line of text (doctrines, compatibility, layers, resources, worms, ANGEL,
                  Overbuild, constructs, names, narrative, actions, tuning). tools/build-data.mjs bundles them into data.js
cn-core.js        RNG, lookups, newGame, the cycle: economy, Depth Tax, Bleed, relations, conflict, NPC motives,
                  stress, lifecycle, schisms, Derived Constructs, population, colonists of note, the Relic Hive stub
cn-angel.js       the six Modulation Rules, the ladder, TSP, authorization, the decision-event log and its export
cn-worms.js       synthesis, viability, deployment, rewrite outcomes, Sovereigns
cn-overbuild.js   the Overbuild and the relics
cn-actions.js     CN.apply (the only way state changes) and CN.can (the checklist for blocked actions)
cn-narrative.js   encounters
cn-view.js        what the Midsole sees: readings with confidence bands
cn-bots.js        a stand-in player for sims and goldens (reads only what the Midsole sees)
api.js            GAME_API for the pipeline checks, Unity/Godot and the goldens
cn-art.js         the stack, painted in code (art direction at the top of the file)
ui.js, sound.js   the screen, and Web Audio tones plus placeholder audio hooks
```

The engine files are plain scripts with no DOM, timers, `Math.random` or `Date`; they pass the pipeline's unity check
(loads bare, JSON state, exact replay, save and continue, bots don't read the dice).

## Tests

| Command | What |
|---|---|
| `node tests/rules.js 60` | The bible's unbreakable rules: ladder never skips (and a skip throws), Bleed always on, a started schism can't be stopped or shortened, the Overbuild can't be prevented, the Sovereign rate, replay, save and continue, the relic crisis, name variety. A fuzzing player throws every action (and actions that must not exist) at each. |
| `node tests/sim.js 500 --strict` | 500 seeds with no player input and 500 with the stand-in player; fails if the targets below slip. |
| `node tests/nopeek.js` | The bot's move doesn't change when withheld information is scrambled. |
| `NODE_PATH=/opt/npm-tools/node_modules node tests/smoke.js` | Phone-size browser run (serve `games-src` on 8811 first). |
| `… tests/save-test.js` | Kill the page, reopen, Continue: the exact session comes back. |
| `… tests/shots.js` | Screenshots at 390x664, 844x390 (touch) and 1440x900 into `/home/claude/shots/cryo`. |
| `node pipeline/checks/run-all.mjs games-src/cryonation` | The shelf pipeline's gates. |

### Sim numbers (500 seeds each, Dec 18)

| | No player input | Stand-in player |
|---|---|---|
| Warrens schism arc completes (Derived Construct) | 100%, fractures ~cycle 50, done ~60 | 100% |
| Collapse vs Reformation | 54% Collapse | 57% |
| Emergent outcome (criterion 2) | 100% (Derived Constructs; also 57% another layer schisms, 44% the Abyss adopts a creed) | 100% |
| Two layers in conflict with no player instigation (criterion 5) | 100%, first ~cycle 55, 96% before the Overbuild | 8% (the stand-in provokes the Warrens constantly) |
| Sovereigns per session | 0.90 (at least one in 60%) | 1.37 (73%) |
| A Doublewrit appears | 100% | 100% |
| The Midsole itself schisms | 19% | 16% |
| TSP records per session / a decision taken while withheld | 2.4 / n.a. | 6.3 / 100% |
| ANGEL stance mix (protective, coercive, neutral, ambiguous) | 25 / 10 / 30 / 35 | 16 / 8 / 43 / 34 |

## Still weak (the stack slice)

- **ANGEL reaches interdiction (rung 5) in almost every session** once a conflict starts; the ladder may be too eager,
  and coercive decisions are only ~10% of its log. Criterion 3 needs real testers and the exported logs.
- **A Sovereign appears in only 60–73% of sessions**, so element 4's Sovereign encounter is not guaranteed (see the
  questions in `DECISIONS.md`).
- **The Midsole has no goal** beyond the ledger (slice scope); a player may not know what "doing well" means.
- **The art is 2D canvas**, not the shelf's usual rotatable WebGL; the stack is a cross-section by nature, but it has no
  camera. Bands are fixed-size; nothing zooms. The Abyss band is mostly dark by design and reads as empty to some eyes.
- Layer cards cover the left half of each band on a phone, so much of the art shows only on the right.
- Narrative is two encounters; placeholder audio is a tone per hook. NPC motives are simple rules, not planners.
- No graphics reviewer or fresh-eyes playtest has seen it yet (brief 12: the lead's step).
