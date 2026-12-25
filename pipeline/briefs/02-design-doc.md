# Brief 02: the design doc

Stage 2 of the prototype pipeline (`pipeline/README.md`). Who: the builder.

Write `DESIGN.md` in the game's folder: short, concrete, with **exact numbers**. Andy reacts to it before anything is
built. References: `games-src/end-of-track/DESIGN.md` and `games-src/last-fleet/DESIGN.md` (a plan, then a *Build spec*
section with every number), `games-src/outlaw-trail/DESIGN.md`.

## What it must have

1. **Andy's words** from stage 1, quoted with dates.
2. **The board:** size, spaces, terrain, and what each kind of terrain changes (terrain must matter, LESSONS.md).
3. **Pieces and resources** with every number: costs, moves, strength, limits.
4. **A turn,** step by step, and every action a player can take, with what it costs and does.
5. **Fights or luck:** dice, cards, the exact odds.
6. **Winning, losing, game length** (and length options if Andy wants them).
7. **Real choices:** for each turn, the 2 or 3 good options a player weighs. If there is one obvious move, redesign
   (End of Track v1 felt "very linear").
8. **Hidden information:** a list of everything someone can't see (hands, positions, personalities, the deck order,
   dice to come). Bots will see only what a person in that seat sees.
9. **Bots:** 4 to 10 personalities with their style, hidden and random (Andy doesn't want to know them).
10. **Balance targets** for stage 4: side and seat win rates (40 to 60%), game length, what must not dominate.
11. **How it explains itself** (stage 6): the 5 to 10 things a first-timer must learn, in order. These become the tour.
12. **Unity notes:** which parts are data tables (units, cards, terrain, map) so they export as JSON (UNITY.md).
13. **Names:** our own. A short "Names" section saying where each comes from (End of Track: "Names (no trademarks)").

## Gate

Every rule has its number; the hidden-information list exists; balance targets are written; Andy says go.

## Environment

Where things are, how to run a browser, what you may stop and delete: `briefs/00-environment.md`. How the lead
briefs you and checks your report: `pipeline/AGENTS.md`.
