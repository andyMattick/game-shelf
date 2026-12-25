# The prototype pipeline

How a game for Andy's Game Shelf goes from an idea to a tested web prototype on the shelf, and then to a Unity project.
It works like the team process for school: every stage has a brief an agent follows and a gate it must pass, the gates
are scripts wherever possible (they cost nothing to run), and every correction or compliment from Andy becomes a lesson,
and where it can, a new check. The pipeline gets sharper with every game.

Andy asked for it on Dec 1, 2026: "start honing our prototype building process like we did our team for school, so we
can stick them in a repo and start sharpening them with each check, positive feedback or correction", walkthroughs as
"part of future developments", and end products that are "Unity plug-in easy".

## Who does what

| Who | What they are |
|---|---|
| **Andy** | The owner and designer. Answers the few decisions that matter, says go, plays the game and gives the corrections. Not a programmer: ask him about the game, never about code. |
| **Lead** | The agent talking with Andy. Runs the pipeline, hands out briefs, merges the work, ships. |
| **Builder** | An agent that writes the game. It may be the same agent through stages 2 to 6 and 10. |
| **Fresh reviewer** | A **new** agent that has never seen the build or its conversation. Used for the graphics review (5) and the fresh-eyes playtest (7), and to check a builder's claims. A builder never reviews its own work. |
| **Tempo reviewer** | Hired Dec 4, 2026. Looks only at waiting: how long everyone else watches one player, and what they could be doing meanwhile (`briefs/11-less-waiting.md`). |
| **Everyone** | Follows `briefs/12-first-attempt-bar.md` on every task: phone playtest as a stranger, look at every screenshot, the screen checklist, art direction for showpiece screens. Andy, Dec 11, 2026: "make sure future builders don't have to do it twice." |
| **Helpers** | Agents the lead starts for one job each. How they are briefed and checked: `AGENTS.md`. |
| **Scripts** | `checks/run-all.mjs` and the game's own tests. They run at every stage and cost no tokens. |

## The stages

**The list to follow is `STEPS.md`: 15 steps, all of them, in order. Only Andy drops one.** The stages below are the
details.

Each stage lists its brief (in `briefs/`), who does it, and its **gate**: what must be true before the next stage starts.
A gate that a script checks says so.

### 1. Pitch and design questions
Brief: `briefs/01-design-questions.md`. Who: lead with Andy.
Turn Andy's idea into a one-paragraph pitch and ask him **only the decisions that change the game** (usually 3 to 5):
who plays whom, how you win, how long a game is, the one feeling it must have, and anything he has strong views on.
Everything else the builder decides and writes down.
**Gate:** Andy has answered; the pitch has an original name (no film, show or board-game names); the target is clear
(shelf only, or Steam/Unity later).

### 2. Design doc
Brief: `briefs/02-design-doc.md`. Who: builder.
`DESIGN.md` with exact numbers: board, pieces, every action, costs, dice, win and loss, game length, bot personalities,
what is hidden from whom, and the balance targets for stage 4.
**Gate:** every rule has its number; the hidden-information list exists; balance targets are written; Andy says go.

### 3. Build
Briefs: `briefs/03-build.md`, then the kit briefs `BRIEF-save-and-graphics.md` (Part A) and `BRIEF-bot-pacing.md`, and the
game's own brief if there is one. Who: builder.
A pure, deterministic engine (JSON state, JSON actions, a seeded generator in the state) and bots in their own file;
hidden personalities; bots that never peek (fog-honest); online rooms, pause/save/continue and watchable bots from the
kit; the engine API file `api.js` from day one (UNITY.md).
**Gate (scripts):** `node pipeline/checks/run-all.mjs <game>` shows no FAIL in **unity**, **kit** and **tests**
(and in **waiting** and **steps** before it ships);
1,000 all-bot games with no rule errors; the no-peek test; a two-tab online test.

### 4. Sims and balance
Brief: `briefs/04-sims-balance.md`. Who: builder.
Run the sims, tune the numbers in DESIGN.md until the targets are met, and write a Balance section in the README.
**Gate:** every side, seat and personality wins 40 to 60%; no first-player edge over 5 points; game length within the
shelf blurb; no must-pick option; no degenerate games (stalls, 2-turn wins).

### 5. Independent graphics review ("no more crap")
Briefs: `BRIEF-save-and-graphics.md` (Part B) and `BRIEF-bot-pacing.md`. Who: fresh reviewer.
Real 3D you can rotate, a board that gets most of the screen, readable pieces from every angle, phone layout, the camera
rail never over the board, 🎯 reset, bots shown step by step.
**Gate:** before/after screenshots on desktop and phone; the pacing test passes; board share measured (Breach Line's
`tests/sizes.js` is the reference); the **pacing** check is PASS.

### 6. Explain-itself (onboarding)
Brief: `briefs/06-explain-itself.md`. Who: builder (a new agent is fine). **A standard stage from now on.**
The game teaches itself: a guided first-game tour on the real board, a 💡 "what to do next" line, hover/tap cards with
intents (what a piece will do next), checklists for blocked actions ("✗ 1 of 2 miners"), and visible resource flows
(every gain or loss shown where it happens). Built the way Last Fleet's and End of Track's were (`help.js`,
`tests/explain.js`, `tests/ux.js`).
**Gate (scripts):** the **explain** check is PASS (it is a warning for games built before this stage existed).

### 6b. Less waiting (the Tempo reviewer)
Brief: `briefs/11-less-waiting.md`. Who: fresh reviewer, then the builder. Hired by Andy on Dec 4, 2026.
Measure how much of a game one player spends only watching, then cut it by letting people act at the same time
(plan, muster, buy, answer offers while someone else moves; simultaneous phases; one tap for one decision), never by
skipping or fast-forwarding what others do.
**Gate:** the README's "Waiting" numbers before and after; tests for every overlapping action; pacing and no-peek pass.

### 6c. Why, why, why
Brief: `briefs/14-why-why-why.md`. Who: builder. Asked for by Andy on Dec 22, 2026.
For any game with layers (several resources, rivals or event cards): every choice says what it does to **you** and to
your place in the game, and every choice, number and piece of news has a **Why?** that keeps answering until it reaches
how you win. As if to a 5 year old who can't stop asking.
**Gate:** `tests/regress-tell-me.js` passes; a fresh player can say what each option would have done to them. The
explain check notes a game with no Why? (a warning: short simple games don't need one).

### 7. Fresh-eyes playtest
Brief: `briefs/07-fresh-eyes-playtest.md`. Who: fresh reviewer.
A new agent that never saw the build plays one whole game in the browser as a first-timer, using only what the screen
says, and lists every place it got lost, with screenshots. Then one fix round by the builder.
**Gate:** the reviewer finished a whole game; every "I got lost" item is fixed or listed for next week with a reason;
any problem a script could have caught has a new check (see "Get smarter" below).

### 8. Ship to the shelf
Brief: `briefs/08-ship.md`. Who: lead.
Shelf entry and blurb, cover, `add-game.sh`, every check run, a pull request the lead merges when the tests pass (the repo README says what only Andy merges), deploy check on Cloudflare.
**Gate:** the game opens from https://game-shelf.mattick-family3.workers.dev/ on desktop and phone, starts a vs-bot
game, and saves and continues. Then **Andy plays it**: his corrections start the next loop (back to stage 2, 3 or 6)
and go into `LESSONS.md`.

### 9. Weekly report
Brief: the repo's `REPORT.md`, plus `REPORT-ADDITIONS.md` (draft). Who: the scheduled run.
Bot tests, fairness, fun, market check, every gate on every game, and the week's new lessons, as one pull request.
**Gate:** the report PR is open with the gate table and any new lessons.

### 10. Unity-ready export
Brief: `briefs/10-unity-ready.md` and `UNITY.md`. Who: builder.
The game ships its `api.js`, its JSON schemas, its content as data tables, an asset list, and golden replays
(`checks/export-golden.mjs`), so a Unity project can run or port the same rules and prove it plays move for move the same.
**Gate (scripts):** the **unity** check is PASS (not WARN) with the game's own `api.js`; golden replays exported.

Stage 10 comes last on the list, but its rules apply from stage 3: build every engine so it passes the unity check.

## One pass, one fix, then get smarter

The rule from the school team, for games:
1. **Run every script, every time.** They cost nothing: `checks/run-all.mjs`, the game's sim, rules, no-peek, pacing,
   save and smoke tests.
2. **One round of fresh eyes** (the graphics review, the fresh-eyes playtest), then **one fix round** for what they
   and the scripts found, worst first. Don't loop agents until everything is perfect; rerun the scripts after the fixes,
   not the reviewers.
3. **Never leave a broken rule or a page error.** A rule bug, a crash, a peeking bot or a secret key is fixed now.
4. **Everything else** goes in the game's README under "Left for next week", one line each with the reason, and the
   weekly run picks it up.
5. **Get smarter.** When a fresh reviewer or Andy finds a problem a script could have caught, add a pattern for it to
   `checks/run-all.mjs` **and** a self-test case to `checks/selftest/run.mjs` that proves the check catches it. Then
   add the lesson to `LESSONS.md`. Never weaken a check to make room.
6. **Red first.** Every bug, balance problem or "feels wrong" report becomes a `tests/regress-*.js` that fails on the
   code as it is, before the fix; then the fix turns it green, and the test is never loosened to fit
   (`briefs/13-red-first.md`).

## Feedback in, lessons out

Every time Andy corrects or praises something:
1. Add one line to `LESSONS.md`: the rule, then why (which game, when, his words if short).
2. If a script can check it, add the check and its self-test (above).
3. If a brief should say it, add it to that brief (keep briefs short: link to LESSONS.md rather than copying).
The weekly report collects the week's lessons into its pull request.

## Files

| Path | What it is |
|---|---|
| `README.md` | This file |
| `STEPS.md` | How we make a game, start to finish: the 15 steps, none of them optional |
| `AGENTS.md` | How the lead uses helper agents: who does what, how a brief is written, how a report is checked |
| `briefs/00-environment.md` | The machine: folders, browser, servers, what an agent may stop or delete |
| `LESSONS.md` | Every rule Andy taught us, one line each |
| `UNITY.md` | How a prototype drops into Unity, the standard each game meets, and where each game stands |
| `AUDIT.md` | The first run of the gates on all 17 games, and the walkthrough audit |
| `REPORT-ADDITIONS.md` | Draft extra steps for the weekly report (`REPORT.md`) |
| `briefs/` | One brief per stage (`01`…`10`), plus the kit briefs copied in unchanged (`BRIEF-*.md`) |
| `checks/run-all.mjs` | The gates. `node pipeline/checks/run-all.mjs games-src/<game>` or `--all games-src` |
| `checks/export-golden.mjs` | Golden replays and draft JSON schemas for a game that passes the unity check |
| `checks/selftest/` | Self-tests for every check (`node pipeline/checks/selftest/run.mjs`) |
| `checks/lib.mjs` | Shared helpers (the bare JS context, JSON checks, replay, hashing) |
| `adapters/<game>.api.js` | The engine API shim for each game until it ships its own `api.js` |
| `golden/<game>/` | Golden replays, draft schemas and a manifest per game (first export, Dec 1, 2026) |

## Running the checks

```sh
cd <the repo>
node pipeline/checks/selftest/run.mjs                 # the checks check themselves (a few seconds)
node pipeline/checks/run-all.mjs games-src/last-fleet  # one game: PASS / WARN / FAIL per check, with reasons
node pipeline/checks/run-all.mjs --all games-src       # every game, then a summary table (about a minute)
node pipeline/checks/export-golden.mjs games-src/last-fleet 3   # golden replays for the Unity port
(cd game-shelf && sh tools/check-sync.sh ../games-src/last-fleet last-fleet)  # the shelf copy is what add-game.sh makes from games-src
```
Plain Node 18+, no packages, no browser, no network. Exit code 1 when any check FAILs.
