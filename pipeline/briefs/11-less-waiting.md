# Brief 11: less waiting (the Tempo reviewer)

Andy hired this role on Dec 4, 2026: "focus on speeding up gameplay, not by fast forwarding through events, but
consolidating the amount of time when 1 person is moving and everyone else is watching."

**Who:** a fresh reviewer for the audit, then the builder for the fixes (one pass, one fix, as in the README).
**When:** after stage 6 (explain-itself), before the fresh-eyes playtest (7). Also on any game Andy says feels slow.

## The goal

Cut **dead time**: the stretches when one player acts and everyone else can only watch. Do it by letting people do
useful things at the same time, not by hiding what happens.

**Never** speed up by skipping or fast-forwarding what other players or bots do. Bots stay watchable
(`BRIEF-bot-pacing.md`: pick → target → move, about a second a beat), battles still play out, and the Fast bots switch
stays the player's own choice, off by default. If a fix would hide a move, it's the wrong fix.

## Step 1: measure the waiting

Play the game vs bots (2, 3 and 4 seats if it has them) and, from the engine, log a timeline: for every action, whose
it is and which phase. From it, for one human seat, report:

- **Waiting share:** of a whole game, the share of turns/phases where this seat has **no legal action** (use the
  engine's own `check`/`isLegal` with every action type the seat could send).
- **Longest wait:** the longest run of other players' actions between two of this seat's chances to act, in actions
  and in seconds at the default pacing.
- **Where the waits are:** which phases (move, battle, buy, draw, trade…) the waiting falls in.

Put the numbers in the game's README under "Waiting", before and after.

## Step 2: find what can overlap

For each long wait, ask: what could the waiting players do **now** that doesn't change what the active player can do
or see? The usual answers, in the order to try them:

1. **Plan ahead while others act.** Arranging your own pieces, setting up orders, picking cards, mustering, queueing
   buys: anything that only touches your own stuff and can't affect the active player's turn. (Legions of Rome, Dec 4:
   everyone else may muster while the player on turn is buying.)
2. **Simultaneous phases.** Phases where players don't interact (buying, drafting, income, upkeep, planning) can be done
   by everyone at once, then revealed together. One player's choice must not depend on another's in that phase.
3. **Fold small steps into one.** Several taps for one decision (buy 1, buy 1, buy 1) become one (×1/×3/×5/Max; troops
   join a general as they're bought). Confirmations stay where money is spent (Pinwheel, Dec 3), but one per decision.
4. **Answer while you wait.** Offers, trades and reactions to another player's move can be answered from any screen
   (online any time; on one device when it is safe to show).
5. **Shorter turns, not faster turns.** If one player's turn is long because it has many steps, see if steps can be
   made by everyone at once at the start or end of the round instead.

Each idea must keep the rules fair: no information leaks (the no-peek test still passes), and nothing a waiting player
does can change the active player's options mid-turn. Say why for each.

## Step 3: build, then prove it

- Make the engine allow the overlapping actions explicitly (a named rule in `check`, like Legions' `early`), never by
  loosening the turn check in general.
- The UI tells waiting players what they can do now ("You can muster now, before your turn"), in the 💡 line or the
  waiting message, with a button that goes there.
- Online, two players acting at once must not clobber each other: compare-and-set on the room (net.js) and a retry
  message if an action lost the race.
- Tests: an engine test for every new overlapping action (allowed when it should be, refused otherwise, never changes
  whose turn it is), a browser test that a waiting player can do it, and the no-peek test.
- Rerun Step 1 and report the waiting share and longest wait, before and after.

## Gate

The game's README has the "Waiting" numbers before and after; every overlapping action has its tests; bots are still
watchable (the **pacing** check is PASS); no-peek still passes. Anything left goes under "Left for next week" with a
reason. Add what you learned to `LESSONS.md`.
