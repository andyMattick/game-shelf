# CryoNation (vertical slice)

A doctrine-and-schism strategy game. You lead the **Midsole** (Layer 2, Mercantile Prime) in a four-layer cryo-stack
governed by ANGEL. Belief is installed at thaw and then ages: it seeds, hardens, strains, fractures, and collapses or
reforms into something new. You read it through noisy intelligence and act on it with diplomacy, resource pressure and
worm operations. ANGEL withholds what it judges destabilizing and tells you later. The terraformers reshape the surface
on a schedule nobody can stop.

Built from `pipeline/handoffs/2026-12-18-cryonation-brief.md` (on `wip/jesse-loot-reports`), which distils the
CryoNation Systems Design Bible v2.0. Scope is the bible's Vertical Slice (section 10). Andy's decisions of Dec 18 are
in `DECISIONS.md`; the Steam porting notes are in `HANDOFF-STEAM.md`.

## Play

- **Shelf:** `game-shelf/games/cryonation/`. **On its own:** serve `games-src/` (`python3 -m http.server 8811`) and
  open `http://localhost:8811/cryonation/index.html`. URL options: `?seed=N` (a set world), `?resume=1`.
- One player. A session is 120 cycles. ▶ slow is about 90 minutes, ▶▶ normal about 45, ⏩ fast about 20; ⏸ pause;
  ⏭ next cycle. Phone (portrait and landscape) and desktop; touch first, every tap target 44 px or more.
- Saves every 10 s and after every decision (the shelf's `save.js`: Continue card, 3 backups, pause sheet).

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

## Still weak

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
