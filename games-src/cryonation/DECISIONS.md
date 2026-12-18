# CryoNation: decisions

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
