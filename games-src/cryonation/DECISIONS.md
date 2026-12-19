# CryoNation: decisions

## The Colony (Dec 19, 2026)

Andy, Dec 19: "We're missing the actual game on top of all the layers. It should feel like you are sending people to
different locations to utilize the resources of the planet while the planet is fighting you or helping you." He
pasted his rules (generic soldiers, Czars, the 11-step round, laser and Aether). The Colony is that game; the stack
simulation below runs underneath it. **Each call below fills a gap or settles an ambiguity; please review.**

### The top-down map and Public Works (Dec 19, later)

Andy, Dec 19: "the bite of cryo should be top down on the planet watching your people go to and from and sending them
to work", and a rule change: Public Works give +1 every round while colonists stay assigned, not once.

| # | Call | Why |
|---|---|---|
| T1 | The main view is a top-down chart (1500 x 1000 world units) drawn with Canvas 2D: the ground once into an offscreen canvas, people and effects each frame. The side-view cutaway (`colony-art.js`) is gone; the title shows the same chart with a few people at work. | Andy's brief; Canvas 2D keeps about 60 walkers smooth on a phone (map-sites.js times it). |
| T2 | People are presentation only: every frame's figures come from the state (colonist states, soldier counts, the garrison), and they walk along fixed trails when their place changes. Soldiers are counts in the rules, so up to 8 at a place are drawn as figures, matched to their old place so they walk rather than pop. | The engine stays DOM-free and deterministic; walking can never change a result. |
| T3 | Tap a site to send people: one mission there opens it; two show a choice. Dragging a person onto a site picks them for its mission; Send still confirms (one group a turn). | A drop that ended your turn would surprise; the Send button says what will happen. |
| T4 | The Warden's Public Works choice is made by tapping the Food Plants, Ship Salvage or Training on the map (the list stays below). | "Sending them to work". |
| T5 | Dice roll beside the site; disasters, the planet's cards, removals and ANGEL's records still get a card, now in the panel, while the map plays the effect. One caption at a time over the map tells what just happened; what follows a roll waits for its dice. While dice are up they are the message (the caption steps aside, a guide note waits); the dice box sits beside its site wherever it covers the fewest people, sites and tags (on a phone it is a compact box with a one-line result). | Brief 12: one message at a time, nothing over the people. |
| T6 | Speed 1×, 2×, 4× (the menu's old Fast bots): walking, the bots' beat, captions and dice all scale. The bots wait for walkers to arrive (at most 3.5 s at 1×). | Watching shouldn't drag. |
| T7 | On a phone at the whole-map view, places with nothing on them are named on the chart itself (14 px, inked) and only places with missions, a mood, your choice or the Hole get a tag. Zoomed in, every place gets a tag; level buttons appear on the Hole's terraces. | Ten tags covered a third of a 390 px map. |
| T8 | Public Works pay every round while their colonists stay (`works.everyRound: true`); nothing is paid when they are assigned. To keep food a real lever the colony now eats 1 food per 3 people (`food.peoplePerFood` 8 → 3) and the Ark gives 2 (`food.ark` 3 → 2). The bots staff the Food Plants by a 3-round food forecast. The Warrens' Quota from the Hole went 2 → 3 (Warrens won 8% of bot games after the change). | Andy's rule; with the old numbers food climbed past 100 by round 10. Sim: food stays about 10 to 17, no famines, wins Crown 33 / Midsole 27 / Warrens 20 / Abyss 20. |

### Merging the rules with the world

| # | Call | Why |
|---|---|---|
| C1 | The four layers are the four factions. The player picks one (Midsole default); three bots play the rest. | The brief. |
| C2 | Starting seats: Crown: Provisioner, Warden, Regulator. Midsole: Architect, Grid Marshal. Warrens: Hole Czar, Overseer. Abyss: Mission Czar, Security. | Crown runs the thaw and ANGEL's air; Midsole builds; Warrens dig; the Abyss fights. |
| C3 | A removed seat goes to the faction with the fewest seats (ties: lower influence), and removal costs 2 influence. | Andy said removals pass the role on, not to whom. Catch-up. |
| C4 | Colonists carry their layer's creed **at the moment they wake**, from the stack. A creed "opposes" a faction when the stack's compatibility is 0.2 or lower; own-layer colonists always serve. At the start only Tithe and Compact oppose (Crown and Warrens); schisms add or remove opposition. | Gives the Warden rule teeth from round 1 and lets the stack change it. |
| C5 | An engineer's **layer** controls a building, not whoever posted them. Control = most engineers there (2 seats); a tie goes to the first posted. | Andy: Engineers "determine faction control"; the brief: use creed for control. |
| C6 | Overseer: may pull one engineer, **only from a shared building** (2 engineers), never one posted this round. Removed if the same faction still controls it. | Without this the Overseer stripped one rival's building every round and decided the game (bot sims swung 11% to 73%). |
| C7 | "Players receive one colonist each"; the rest go to Public Works (Food Plants: food, Ship Salvage: scrap, Military Training: one garrison soldier). First version: +1 once. **Since Dec 19 (Andy): +1 every round while they stay** (T8 above); `works.everyRound: false` gives the first rule back. | Andy's text said +1; he then asked for every round. |
| C8 | Waking costs 1 food per 2 colonists (the Cryo Annex makes 2 free). Fewer than 4 woken removes the Provisioner unless fewer than 4 are left in the deck. | Andy gave a maximum but no cost; food makes the removal a real risk. |
| C9 | Mission Selection fills **empty** slots each round; missions stay until resolved. A slot whose mission failed stays dark for one round ("removed, not replaced"). Successes are replaced next round. | Andy's "draws 4" and "failed missions are not replaced" read together. |
| C10 | A mission with nobody on it simply waits. Only missions with people are rolled. | "Missions stay until completed or failed." |
| C11 | Civilians = every non-soldier colonist (miners and engineers). Soldier cards can go out as a civilian or be played for 2 soldiers (1 scrap from your own stock). Soldier units come home after a clear roll. | Andy: soldiers are generic units; cards buy them. |
| C12 | Hurt on an attacked mission: 1 + one more per 5 the threat beat the soldiers, up to the civilians there. | Andy left the number open. |
| C13 | Rewards: each faction with a civilian who came back gets one item (the Mission Czar picks which); Renown is +1 influence; materials go to that faction's stock; leftovers to the Public Supply. | Andy's rule; Renown makes rewards score. |
| C14 | **Every** failed mission costs the Hole a level unless shored up (1 ore, 1 energy; a Drill Rig once free). The Hole Czar loses the seat at 2 levels lost in one round. Deeper Hole = more building room. | Andy ties failures to the Hole and the Hole Czar. |
| C15 | Laser: 2 energy a level, the Grid Marshal approves; 1 Refined Aether a level keeps it clean; without, +3 x (2^levels - 1) Aether (3, then 9). Firing unrefined also asks ANGEL to escalate on that layer (its pods can be frozen). | Andy's "+3 per level, exponential". |
| C16 | Grid Marshal: power is a stock; when the round's need beats what is stored plus made, the Marshal shuts buildings down; a critical one going dark removes them. | Andy's rule. |
| C17 | Aether Regulator: when a line breaks, the Regulator picks who pays; removed if their own faction pushed it most and they make someone else pay. Risky buildings (Reactor, Refinery) need the Regulator's yes. | Andy: "avoid consequences". |
| C18 | Mission Czar: removed when 2+ civilians are hurt in a round and all are one faction. Security Commander: removed at 3+ hurt in a round. Both count hurt and killed. | Andy's rules; "die" read as "hurt or killed". |
| C19 | Colony Architect: removed if the colony was already full when building began and nothing was torn down. | So filling the last plot isn't an instant loss. |
| C20 | Influence: buildings (+1 a round), your slot's mission (+2), Renown, relics (+2), traits, materials at the end (1 per 3, Midsole 1 per 2), the stack (new creed +3, schism -1 a round); minus seat losses and Aether penalties. No income for simply holding a seat. | Seat income made the Crown win by sitting still. |
| C21 | One faction trait each, from its creed (data `traits`). | Distinct factions; helps the weakest bot (Warrens). |
| C22 | The game ends when the cryo deck is empty (Andy), at Aether 40 or after two famines in a row (collapse), or after 16 rounds. | Andy: "deck depleted, or colony collapses". |

### The world underneath

| # | Call |
|---|---|
| W1 | The stack runs with no player, 10 cycles a round, on its own dice. The Overbuild is announced at the end of round 5, named one round ahead (ANGEL's 5-cycle rule), and strikes at the end of round 9: it glasses the Heliostat Field or the Relay Spire for good, or (the Skyward Foundry) takes the colony's biggest building; the Crown loses 2. |
| W2 | ANGEL forecasts the next planet card; for a hard card it holds the truth back half the time and says "calm". The record is declassified when the card lands, with every send you made meanwhile. The Overbuild's target is the other record. |
| W3 | ANGEL's rung 4+ (revival freeze) on a layer freezes that faction's pods: none of them wake. |
| W4 | Colony deaths and famine add strain to the layer they came from, so the colony can push a layer toward its schism. |
| W5 | Hidden danger: Hole missions carry a hidden modifier ANGEL can't see (level 1: +-1, level 2: +-2, deeper: +-4, shown only as "about"); a Scanner Array shows it. |

### Andy's open items: first versions

- **Hospital:** 4 beds (+3 with a Field Hospital). Hurt on a successful mission heal in 2 rounds (1 with the Field
  Hospital) and come back to their faction's hand. No bed: they die.
- **Mission deck:** 31 missions over 5 surface sites and 6 Hole levels, each with all three needs, a threat, and
  rewards that grow with depth (Renown, Refined Aether, relics deep down). Missions below the drilled depth wait.
- **Aether threshold events:** 10 Aether Fog (surface hostile 2 rounds, -2), 20 Ground Surge (Hole -1 level, a
  building offline, -3 and one hurt), 30 Aether Storm (everyone has one hurt, a building destroyed unless a Shield
  Dome stands, -4 and one hurt), 40 the colony is abandoned.
- **The planet** (also new): 16 cards, 7 help, 8 fight, 1 quiet; never the same twice in a row.

### Questions for Andy

1. ~~Public Works: once or every round?~~ Every round (Andy, Dec 19; see T8). New question: Ship Salvage now piles scrap up late in the game; cap the crew, or add a scrap sink?
2. Should Czars earn something for holding a seat, or is the power enough?
3. Should failed surface missions also shake the Hole, or only failed Hole missions?
4. Is one colonist per faction per round right? Hands stay small (1 to 4 people), so most missions need two factions.

---

## The stack slice (Dec 18)

Andy, Dec 18, 2026: use the brief's suggested defaults, change details as needed and log each change here with the
reason; build what the vertical slice needs; the player leads the **Midsole** (Mercantile Prime, Layer 2); the
Warrens (Compact) carry the schism arc; the Crown is the Tithe, the Abyss is Null; keep the core pure and portable
for a later Steam port.

## Defaults taken as given

| Gap (brief) | Used |
|---|---|
| Starting doctrines | Crown Tithe, Midsole Mercantile Prime, Warrens Compact, Abyss Null |
| Core loop | Generational ticks ("cycles"); one cycle = one lifecycle check. Real time with pause on top |
| Play window | 120 cycles; about 90 minutes at the slow setting |
| Viability windows | Threadworm 2, Barrowworm 1, Coreworm revival-batch only |
| Escalation Ladder | Warn, embargo, Threadworm dose, revival freeze, interdiction |
| Depth Tax and Parity | 30% of Layer 3 and 4 output to Layer 1; 8% floor enforced after tax |
| Resources | Raw material, food/heat, ANGEL credit |
| Units | Colonist cohorts; Doublewrits, Shocked and Sovereigns as individuals of note |
| Victory | None; the session ends with a ledger |
| Stage display | Noisy indicator with a confidence band tied to ANGEL's knowledge tier |
| Novel Properties | Small authored pool keyed on the schism's main trigger (`data/constructs.json`) |
| Overbuild | One event, announced 20 cycles ahead (15 min at the 90-minute setting), strikes at cycle 80 (60 min) |
| Encounters | Text, with placeholder audio hooks |

## Changes and inventions (with reasons)

1. **Compatibility collisions.** The defaults say Mercantile and Null are compatible with all, and Sealing incompatible
   with all. Where they meet, Sealing wins (Mercantile–Sealing −0.4, Null–Sealing −0.5): isolationism is the stronger
   statement. The other pairs are invented (e.g. Tithe–Iron −0.3) and live in `data/doctrines.json`.
2. **Schism Thresholds.** The brief's default ("inverse of immutability: higher immutability tolerates more stress
   before Stage 4 but collapses harder") is applied as *threshold grows with immutability, and so does the collapse
   chance*: Mercantile 70, Tithe 96, Sealing 104, Iron 120. **The Compact is 66** (not the ~74 the formula gives) so the
   Warrens arc completes inside the window in every seed. Null has no threshold: it drifts instead of splitting.
3. **Stress** is a weighted sum (scarcity 7.5, incompatible contact 1.4, contradictory policy 2.2, Driftworm 1.5 (stub),
   relic 2.5, conflict 1.3, refugees, Sovereigns, residual sects, Doctrine Shock) minus recovery 0.55; strain is the
   running total. Consolidation gains strain at 60% (the bible's rising effective immutability).
4. **The Warrens thaw to quota.** ANGEL wakes a Warrens revival batch on schedule whether or not there is heat for it;
   other layers wake only with surplus. Without this the Warrens never got hungry enough to split in time. It also
   gives ANGEL a decision that reads both ways (it is logged as `quota_thaw`, stance ambiguous).
5. **A Collapse still yields a Derived Construct** (from the rubble: −1 immutability, tagged "after Collapse"). Element 3
   asks for a Derived Construct from the arc, and the bible's Stage 5 is binary; this keeps both.
6. **Midsole heat** raised (Thermal Ring 34 → 44): at 34 the Midsole fractured in every session with no input at all.
7. **Depth Parity is funded by a levy** on Layers 1 and 2 in proportion to throughput. The bible's exploit
   ("reclassifying resources") is a Midsole action: half your throughput is hidden from the levy, the Abyss gets less,
   and ANGEL notices about 6% of cycles (escalation).
8. **ANGEL's ladder**: one rung per step, at least 3 cycles between steps up, a step down after 10 calm cycles. A
   conflict escalates the aggressor every 4 cycles. Unauthorized synthesis, detected unauthorized deployment and
   detected reclassification each queue one escalation. Relic-driven schisms drop the queue ("bypass it entirely").
9. **Doctrine Non-Interference** is used two ways: ANGEL's own "stability adjustment" of a straining layer needs a Crown
   supermajority (67%), and so does ANGEL's authorization of a player's Coreworm on a Stage 2+ target. The Crown votes
   its interest (it locks ANGEL out of rewriting itself).
10. **TSP** has five concrete forms (stage mask, conflict delay, rewrite reframe, authorization reframe, Overbuild
    target). The conflict delay *protects* the Midsole (refugee stress halved while withheld), so TSP is not simply
    hostile. The Overbuild form is the showcase (element 5): the target is withheld until 5 cycles before the strike
    while the Crown sells surface holdings cheap.
11. **The Overbuild can hit the Midsole**: its Skyward Foundry is one of three candidate nodes (weights 4/3/3, doubled
    for whoever holds relics). Layer 1 still takes the hardest hit (a territory, a quarter of its capacity, 22% of its
    people displaced). The bible says Layer 1 is hit hardest, not only.
12. **Relics**: three (the Crown starts with one). Holding all three triggers an unannounced surface crisis on the holder.
13. **WildsEngine stub**: one dormant Relic Hive pulse (70% of sessions, between cycles 28 and 70) on the Warrens or the
    Abyss: unattributable strain, and a relic trigger for the ladder bypass.
14. **Sovereign rate**: base 4.5% × severity × (1 + 3% per rewrite anyone has done) × layer (Abyss ×3), plus a small
    natural rate in the Abyss. Result: 0.9 a session with no player, 1.4 with an active one.
15. **"Instigated" conflict** (criterion 5) means the player did something hostile (embargo, price rise, ended pact,
    backed a faction, deployed a worm, salvaged a relic) to either side in the 12 cycles before it started.
    Friendly acts (envoys, aid, pacts, surveys, mediation) don't count.
16. **Engine files are plain scripts, not ES modules,** and the JSON data is bundled into `data.js`: the shelf's unity
    check flags ES modules, and a Jint/ClearScript host loads plain scripts. `data/*.json` stays the source of truth.
17. **2D canvas, not WebGL.** A cross-section of strata is the natural view of this world, and the brief asks for "a
    vertical stack". The shelf's 3D rule is for boards; this is noted as a question.
18. **The shelf result**: `won` means the Midsole ended without a collapse and with at least 90% of its starting people.
    There is no victory in the slice; this only feeds the score pad.

## Questions for Andy

1. Element 4 needs a Sovereign encounter, but a Sovereign appears in only 60–73% of sessions. Keep it emergent (the
   bible's "about one per campaign"), or guarantee one by mid-session in the slice?
2. ANGEL climbs to interdiction in nearly every session once two layers fight. Is that the ANGEL you want, or should
   the top rungs be rarer?
3. Keep the 2D cross-section, or ask for a 3D stack you can rotate?
4. Should the Midsole have aims (even soft ones) for the slice, or is "the ledger" right?
5. Which session length should be the default: 20, 45 (today) or 90 minutes?
