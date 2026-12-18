Here's a pasteable work list, grouped by game, with duplicates merged. Items reference the suggestion IDs from the export so the builder can trace them.

---

# Arcade suggestions — builder work list (export through 2026-12-17)

## Lanternmoor (IDs 10–16)

**Bugs / blockers**
- Can't access the boat (#15). Can't get a boat into the main channel through town — no drawbridge there or on any bridge over the channel (#16).

**Quest system**
- Pedestrian quest duplicated the displayed main quest (#10). Pedestrians should have their own tasks; the next main quest should come from the next person/place after the previous main quest is finished.
- Clarify the difference between the "main dragon quest" and the main quest in town — currently confusing (#14).
- Add a place to view current side quests (#11).
- Offer a choice of main objectives at new-game start (only one active per playthrough) for replayability (#11).
- Multiple scenarios for escaping jail (#11).

**Factions**
- Show standings with the different gangs; rewards that improve as standing improves (#10).

**Balance**
- Side quests too easy (everything close by); money too easy to earn (#12).

**UI**
- Map mode: add a legend for what the icons mean (#13).

## Jesse James (IDs 17, 18, 20, 23–25)

**Rules changes**
- Tickets: stop routing all tickets to Jesse. At the end of the lawmen's round, tickets go into a pool and are randomly distributed to outlaws still in play; extras go to Jesse (#17).
- Each robber starts with one train ticket and one stage ticket; further tickets are bought with stolen gold (shareable). No more lawmen handing tickets to outlaws (#24).
- Horses: no horse → foot → horse. Dismounting means you need a stable to get a horse back; boarding a train or stage also requires a stable for a new horse (#24).
- Witnesses report stolen horses but not paid-for ones (#25).
- Lawmen riding onto a safehouse close it down (#17).
- Posse traps: hidden officers can be placed in a bank, train, or stagecoach; robbing a trapped target leads to worse outcomes for the robbers (#23).
- 2 posse vs 2 gang (one or both bots): gangs compete against each other; on reveal, take turns randomly picking a different gang each round (round 1 gang 1, round 2 gang 2, …) (#18).

**Board / visuals**
- Too close to Scotland Yard: remove space numbers, keep city names and nearby location labels (shop, blacksmith, etc.) (#23).
- Round markers at top are cool but small with a weak key; make the final round bigger and tell a better story (#17).
- Final map should show every rider's full path (#17).
- Toolbars and visuals must always stay visible (#17).

**Onboarding / information exposure (#20)**
- Too many hidden layers. Make obvious: when you need a new shirt or horse and the consequences of not getting one; when you're being tracked, the consequences, and what the other player can see. Goal: new players can play without the owner teaching them.

## Frame Job (IDs 19, 26)
- Alarm should sound only after the thief has had a chance to leave (#26).
- Possible exploit: as detectives vs. bot thief, one detective can camp the doorway of the thief's known room while the other two arrive. Decide if that's a cheat and fix if so (#19).

## Pinwheel (IDs 9, 21, 22) — **do not implement here**
These go to the next builder (the one prepping the itch.io / Steam release). Log them for handoff:
- Marge's shop: player should be able to visit her shop and steal the item back (#9).
- Goals frame: clicking "what is missing" does nothing (#21).
- Air hockey: entrances should be on left and right, matching how it's played (#22).
- **Owner requirement (new):** tournaments must be configurable (number of lanes, prizes, etc.) and leagues likewise (number of weeks, days, lanes, etc.). If the player doesn't configure them, the game uses defaults.

---

# Pet World — Dream Box ideas from Abigail (feature keeper only)

Not to build. Per docs/builder/AGENTS.md, add each to docs/FUTURE-FEATURES.md in her words, with what already exists in code, open questions, and a rough size. Owner decides.

1. **Unscramble for Bible memorization (maybe vocab too)** — game, sent 2026-12-16, no drawing. Her words: "let me move the words around AND out the words in order"
2. **Sharks and minnows** — game, sent 2026-12-10, no drawing. Her words: "i know you already made it just lisen if i get taged why is the game over i wanna play the shark to" (i.e., tagged minnows should become sharks instead of ending the game)
3. **Sardines** — game, sent 2026-12-09, no drawing. Her words: "it should be like when you find them you hide with them then you hide and make more hiding spots not just trees"

---

One thing to flag for the builder: #14 (dragon quest vs. town quest) and #10 (duplicate quest) may share a root cause in how quests are assigned/displayed, so they're probably worth tackling together.