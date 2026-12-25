# How the lead uses helper agents

The steps of making a game are in `STEPS.md` and `README.md`. This file is about the agents that do them: which
jobs go to a helper, how a brief is written, and how a report is checked before anything ships. Andy asked for it on
Dec 25, 2026. It is written for current models, which follow a brief closely and can carry a long job alone; much of
what older briefs needed (pressure words, step-by-step scripts, "be thorough") now makes the work worse.

Every line here comes from something that happened. The date and the game are given so a later reader can judge
whether the line still holds.

## Who does what

| Who | Job | Must not |
|---|---|---|
| **Lead** | Talks with Andy. Decides what is built, writes the briefs, reads every diff, reruns the tests, ships, reports. | Hand its own judgment to a helper: what Andy meant, whether a change is a rule change, whether to ship |
| **Builder** | Makes or changes one game, in the folders its brief names | Review its own work; touch another game; ship |
| **Fresh player** | Plays a whole game from the screen alone and says where it was lost and whether it was fun (`briefs/07`) | Read code or docs first. A new agent every time: one that has seen the build is no longer fresh |
| **Fresh judge** | Looks at pictures it did not make and marks them (`briefs/05`) | Be told what the builder thinks is good |
| **Tempo reviewer** | Measures waiting (`briefs/11`) | Cut waiting by skipping what others do |
| **Test keeper** | Brings old tests up to today's game | Edit game files unless its brief gives it the game too; loosen a check |
| **Scripts** | `checks/run-all.mjs` and each game's tests. They cost nothing: run them at every step | |

## When to start a helper, and when not

Start one when the work is separate from the rest, or when the job needs somebody who has not seen the build.
Do the work yourself when it is a few commands, or when you would have to explain more than the job is worth.

- **A reviewer of your own work is always a new agent.** A builder never judges its own game, and the lead never plays
  the "first-time player" of something it built.
- **One fresh round, one fix round.** After the fixes, rerun the scripts, not the reviewers (`README.md`).
- **Count the processors before you count the helpers.** The machine has four. On Dec 24, 2026 three helpers and the
  lead ran browser tests at once: the load went to 50, tests that pass failed on timing, and a balance run was slowed
  to a crawl. Three helpers at a time is the most, and each runs one browser test at a time.
- **Two helpers never edit the same file.** When two work on one game, one owns the game files and named tests, the
  other owns the other tests and reports game faults without fixing them. Say so in both briefs.
- **A helper costs what the lead costs** unless a cheaper one is chosen. Which model a helper runs on is Andy's
  decision, not the lead's.

## Writing a brief

The brief is everything the helper knows. Write it as you would for a capable colleague who has just walked in.

1. **The goal and why,** in Andy's words where there are any, with the date. "Andy: 'the dull stretch in stick'" tells
   a builder more than "add ground targets".
2. **What is already known and ruled out,** so the helper does not prove it again.
3. **Where:** the checkout, the branch, the folders it owns, and what it must leave alone. Point at files to read
   (`README.md`, `DESIGN.md`, `DECISIONS.md`, a test that already works) instead of retyping them.
4. **What done looks like:** the tests that must pass, the number that must be reached, the screens to check.
5. **The few real limits, each with its reason.** No rule or balance changes (Andy decides those). No loosened checks
   (a green test must mean something). Red first. Delete only what you made. Say it once, plainly, without capitals.
6. **What to report** (below).

Leave out:

- **Step-by-step scripts.** Say what must be true at the end. A list of steps is followed even when a step is wrong.
- **Caps on effort that are guesses.** "At most 110 commands" (Dec 24, Stick Pilot) was ignored, rightly: the job
  needed 200. Give the reason for a limit ("the machine is shared: one browser test at a time") or leave it out.
- **Pressure words** (must, never, critical, be thorough, be careful). They make a helper slow and timid everywhere
  and no more careful where it counts. Name the one thing that can go wrong and what to do about it.
- **Your own conclusion,** when you want a check. A helper told what you believe tends to confirm it. Give the judge
  the pictures, not your opinion of them; give the player the game, not the list of what was changed.
- **A "never" with no way out.** Write the exception into the rule: "do not edit game files; if a test shows a real
  fault, write the check so it fails and report the fault."

A brief template is at the end of this file.

## What a helper reports

Written for somebody who has not seen the work and reads it between other things:

- **First line: what is true now.** "All six pass and end on their own. One real fault found and fixed."
- **For every fault in the game:** what a player saw, the fix, and the proof that the check failed before it.
- **Every check removed, replaced or measured differently,** with the reason. This list is not optional: a quiet
  change to a check is the one thing a diff reader can miss.
- **What was found and not changed,** and why (a design choice, outside the brief).
- **Anything it did outside its brief:** files deleted, processes stopped, things that went wrong. A mistake comes
  with its cause and a check that would catch it next time (Andy, Dec 24, 2026: "don't just correct").
- Plain words, short sentences, no names it made up during the work.

## What the lead does with a report

A report is a claim. It arrives in the same sure voice whether it is right or wrong.

1. **Read the diff of every game file.** Is anything a rule, balance or bot change? Then it goes to Andy first.
2. **Read every changed measure in a test.** On Dec 25, 2026 a helper made a length check pass by measuring shorter
   names than the screen showed (Legions of Rome). The right fix was in the game: show the short names.
3. **Rerun the tests yourself,** when the machine is quiet. A test that fails once and passes once is not fixed
   (Jesse James `ux.js`, Dec 25): send it back for the cause.
4. **Send it back with the facts,** not a new helper: the same agent still knows the code. Say what failed, what you
   saw, and what kind of fix you will not accept (a longer sleep, a retry).
5. **Ship what is ready.** Finished games do not wait for the slow one: one pull request per batch.
6. **Tell Andy what is true:** what is live, what the helpers found, what was a wrong test and what was a real fault,
   what is left for him to decide, and your own mistakes with their cause.

## Things that pile up

- **Lessons and notes are instructions too,** and cautious ones add up until helpers ask leave for everything. When a
  line in `LESSONS.md` or a brief no longer holds, take it out or correct it; do not add a second line beside it.
- **One copy of each fact.** The machine notes live in `briefs/00-environment.md` only. Ten copies went stale together.
- **A brief for one game** (`briefs/BRIEF-*.md`) is history once the game is out. Do not hand it to a new helper as
  it stands: its folders, ports and rules are those of the day it was written.

## Brief template

```
Goal: <what must be true at the end>. Why: <Andy's words and date, or the report that started it>.

Already known: <what was measured, tried, ruled out>.

Where: <checkout path>, branch <name>. You own <folders/files>. Leave alone: <files, and who has them>.
Read first: <files>. The machine: pipeline/briefs/00-environment.md.

Done when: <tests that pass, numbers reached, screens checked on phone and computer>.

Limits: no rule, balance or bot changes (Andy decides those: report what you would change). No loosened checks; list
any check you remove because the thing is gone from the game. A failing check first for every game fault. Commit
nothing. <anything special to this job, with its reason>

Report: what is true now; each game fault (what a player saw, fix, proof it failed first); checks removed or
replaced; found and not changed; anything you did outside this brief.
```
