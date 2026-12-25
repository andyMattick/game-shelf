# Brief 07: fresh-eyes playtest

Stage 7 of the prototype pipeline (`pipeline/README.md`). Who: a **fresh reviewer**: a new agent that has never seen
this game's code, docs or build conversation. If you helped build it, stop and tell the lead.

You are a first-time player. Andy's test is simple: he opens the game and plays. Where he gets lost, the game is
broken, even when the rules are right (Last Fleet's ore, End of Track's money). Find those places before he does.

## Rules of the playtest

- **Use only what the screen gives you:** the start screen, the tour, How to play, the 💡 line, cards, buttons. Do not
  read the game's code, README or DESIGN.md before or during the game. (You may read `pipeline/LESSONS.md`.)
- **Play through the real UI** with Playwright: screenshot, look at it (open the image), decide like a new player,
  then click or tap where a person would. No debug hooks (`window.__xx`) to make moves or read hidden state. You may
  use hooks only after the game, to explain a finding.
- **Play one whole game** against bots, start to finish, on desktop 1280x800. Pick the shortest length the start screen
  offers. Leave "Fast bots" off for the first 3 rounds (to judge whether you can follow the bots), then turn it on if
  the game is long. Then spend 5 minutes on the phone size (390x844) on the first turns.
- **Think aloud in a log:** for every turn, one line: what you wanted to do, what you did, what happened, and whether
  the screen told you why.

## What to record

For every place you got lost, one entry:
```
### L3: I couldn't tell how to get more money (severity: confused)
- When: round 4, my turn, after payday took $18k
- What I expected: ...
- What the screen said: ... (or nothing)
- Screenshot: tests/shots/fresh-<n>.jpg
- Suggested fix: a 💡 line / a card / a checklist / a tour step / a toast (be specific, one line)
```
Severity: **blocked** (couldn't go on without guessing), **confused** (went on, but didn't understand why),
**slowed** (worked it out, it took too long). Also list:
- **The first 60 seconds:** did the first screen say what to do? Did the tour start? How many buttons did you face?
- **Bots:** could you follow every bot move (what it picked, where it went, what happened)?
- **Choices:** on how many turns did you have a real decision, versus one obvious move?
- **Fun:** the best moment and the dullest stretch, one line each.
- **What a check could have caught:** any finding a script could detect (a missing card, a button with no reason, an
  overlay over the board). The lead adds those to `pipeline/checks/run-all.mjs` with a self-test.

Write it all to `tests/shots/fresh-eyes-<date>.md` in the game folder with the screenshots, and report the top 5 back.

## One pass, one fix

You play once. The builder fixes in one round (blocked first, then confused). The scripts rerun; you don't. What is
left goes in the README's "Left for next week".

## Gate

A whole game played; the report written; every "blocked" fixed; the lessons added to `pipeline/LESSONS.md`.

## Environment

Where things are, how to run a browser, what you may stop and delete: `briefs/00-environment.md`. How the lead
briefs you and checks your report: `pipeline/AGENTS.md`.
