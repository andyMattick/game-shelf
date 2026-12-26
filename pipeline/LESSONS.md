# Lessons

Every rule Andy has taught us on the shelf games, one line each: **the rule**, then why (which game, when, his words
when they are short). Every project appends here; the weekly report adds the week's new lines in its pull request
(`REPORT-ADDITIONS.md`). If a script can check a lesson, the check is named in brackets, and its self-test lives in
`checks/selftest/run.mjs`.

Sources for this first set: the games' README and DESIGN files, the kit briefs in `arcade-kit/`, `game-shelf/`, the
repo README, and the first run of the pipeline's checks (Dec 1, 2026).

## Watching the game

- **Bots must be slow enough to watch every step: what they picked, where they are going, then the move, about 0.8 to 1.2 s a beat, with Skip and an optional Fast bots setting (off by default).** Andy, Nov 29, 2026: "make sure the movement of bots is ALWAYS slow enough for the human to see...not just results". Rust Runners' reveal sequence is the reference. [pacing]
- **Every move animates; nothing jumps to a new space, including moves that arrive from another screen.** A standing rule for every shelf game (GAME-CONTRACT rule 7).
- **Online, every screen sees the same sequence:** drive the beats from the state's fx queue, not from local timers. The bot-pacing brief, Nov 29.
- **Hover a piece to see what it will do next (intents).** Breach Line, Andy: "when the bad guys come, can I get some details about what they are trying to do". Arrows on the water, a "Next Hive turn:" line on every card. [explain: intents]

## The board and the camera

- **Boards must be big and readable: the board gets the screen.** Breach Line, Nov 30, 2026: "the board is way too small". Panels moved to a side column on wide screens; the board went from 21% to 55% of a 1280x800 window (`tests/sizes.js`).
- **The camera rail never covers the board, and 🎯 eases back to the home view.** Iron Veil first, then a required "trick" in the Jesse James and Iron Fronts briefs; Legions of Rome's arena test checks the rail covers no unit.
- **Real 3D you can rotate, tilt and zoom, with pieces that read from every angle.** Andy: "make sure I can rotate the board, and make sure its more like a 3D game...those graphics are terrible" (the graphics brief).
- **A graphics pass before shipping, by someone who didn't build it.** Andy: "we really should have a graphics expert look at our games before you finalize them...no more crap". Pipeline stage 5.
- **Labels never sit on top of a piece; phone tap targets are at least 40 to 44 px; check the phone size every time.** Breach Line's label rules and the graphics brief.
- **Panels never cover the board: a big bottom panel gets a ▾ Hide / ▴ Show tab, and hint cards start as a one-line chip on phones.** Legions of Rome, Dec 5, 2026: the panel "covered the map"; Pinwheel, Dec 5: "the hint box covered half of the bowling floor". (Could be a check: at phone size, no panel or card covers more than a set share of the board at the start.)

## Hidden information and bots

- **Bots never peek:** they decide from what their seat can see, and a no-peek test shuffles the hidden parts and checks the bot's move doesn't change. Iron Veil (Andy wanted "bots that can't see hidden info"), then every sim. [tests: no-peek]
- **Bot personalities are hidden and random, shown only at the end.** Andy doesn't want to know them: Iron Veil, then Legions of Rome and every game since.
- **Give bots several distinct personalities (6 to 10)** so games against them differ. Legions of Rome's request.
- **A bot only reads the state; it never changes it.** Found by the unity check, Dec 1, 2026: Rust Runners' bot (`RR.botOrders`, called on the live state by the UI) draws from the game's own dice generator, so a replay of the moves alone comes out different. [unity: botAction changed the state]

## Pause, save, online

- **Every game can pause, save and continue, online and against bots.** Andy: "can we make it where online games OR games against bots can be paused, saved and come back to?" `save.js`, GAME-CONTRACT rule 8. [kit]
- **Saving never waits for the player: real-time games call `GameSave.autosave` (every 10 s and on hide), turn games save after every move, and `save.js` keeps 3 backups, flushes on hide and shows a quiet ✓ Saved.** Andy, Dec 11, 2026: "We forget to save or it closes and we lose the whole campaign" (Pinwheel first, then the whole shelf on Dec 12). `tools/test-autosave-all.mjs` kills each game with no unload event and checks Continue. [kit]
- **Your-turn alerts work in every game** (`GameSave.whoMoves`), and online rooms show on the shelf's Continue board. GAME-CONTRACT rule 10. [kit: whoMoves]

## The game explains itself

- **Show every resource flow where it happens** (something moves on the board, a toast with the numbers, the counter ticks). Last Fleet, Dec 1, 2026: "when I go back for ore, there is nothing to pick up and I can't seem to build bases". The engine lifted the ore every time; the screen never said so.
- **Say where things are bought and why an action is blocked, with a checklist** ("✗ 1 of 2 miners"). Last Fleet, Dec 1: "where am I supposed to get new ships?" [explain: checklist]
- **Put the money levers in one place, with what each pays and when.** End of Track, Dec 1: "I am also not sure how to make more money."
- **Every game gets a guided first-game tour and a 💡 "what to do next" line.** End of Track, Dec 1: "I think we need a walkthrough on this too"; Andy then asked to make walkthroughs part of every future game. Pipeline stage 6. [explain: tour, advice]

## Real choices

- **Real choices, not one suggested path.** End of Track, Dec 1: "The path is very linear. They are telling me which tile to survey, I do, and they all look the same." Fixed with routes A, B and C side by side, scouting that finds things, and a compare sheet.
- **Terrain and variety must matter:** different ground costs, pays and plays differently. End of Track v2 (same feedback: "more variety in the terrain").
- **You can't see everything: information is scarce on purpose.** Outlaw Trail, Andy: "you can never scout ALL 3 locations", and "certain jobs REQUIRE the dynamite, but you only learn that through scouting".
- **The feeling Andy names is a design target, not decoration:** "a razor's edge game where you do anything you can to raise more money" (End of Track), battles that "feel big and personal. just rolling and people disappearing is missing the point" (Legions of Rome arena), the punch-the-hatchlings, beat-the-boss, dive-into-the-hive rhythm (Breach Line).
- **Outlaw Trail is "more of a video game than a board game":** real time with pause, squad controls, keyboard and mouse first. Andy also: "make it easier to control my people" (the heist controls).
- **Game length is a player option** where a game can run long (Iron Fronts, Legions of Rome's "X-years" war on victory points, End of Track and Last Fleet's short, standard and long).
- **Start small but keep the standards for the full version.** Iron Fronts: two theaters first, "as long as we keep the 3D rules we have developed and use it to work towards the full version".
- **When the game simulates people, they act like people: friends share a lane, groups gather.** Pinwheel, Dec 5, 2026: bowling was "still 1 person at a time".

## Names, people and rights

- **Original names only:** no film, show or board-game names, characters, logos, map art or rulebook text. Mechanics are fine, in our own words. Every remake brief (Jesse James for Scotland Yard, Iron Fronts for Axis & Allies); Silent Deep: "Nothing here uses a film's names"; public domain (Verne's Nautilus, real history) is fine.
- **Real peoples are shown with respect:** their own names, leaders and goals; not played as a faction. End of Track's Native nations (Andy's decision, Nov 30).
- **Check a new game's name and premise against published games before it goes on the shelf.** Weekly report, Dec 20, 2026: CryoNation's frozen planet, cryo pods and rival factions match Z-Man Games' board game *Cryo* (2021); fine on a family shelf, but rename before any store page.

## Shipping and the site

- **Batch the pushes: every push to main redeploys.** Netlify's free deploy credits ran out from frequent deploys (Dec 1, 2026); the shelf moved to Cloudflare, deployed from the repo's main branch.
- **Never put the `sb_secret` key in `config.js` or any file;** the shelf uses the publishable key only. Repo README. [kit: secret keys]
- **Agents don't push to main without Andy;** Netlify's own builds had blocked commits from an unrecognised contributor (Dec 1), and Andy reviews before he pushes.

## Process (what worked: keep doing it)

- **Quote Andy's decisions with dates in DESIGN.md, then wait for "go".** End of Track and Last Fleet were built from short plans with dated decisions, and their v2 fixes went straight to the cause.
- **Edit in place; never regenerate or simplify a game.** Every brief since the first shelf games.
- **Plain words for a family audience:** short sentences, no jargon without a one-line explanation, never negative about the player. The shelf's design guide (the audience is a kid and her family).
- **Avoid generic AI-design tells** (near-black with neon, tracked all-caps labels, middle-dot meta lines). The shelf's design guide; Andy's standing rule for every game's look.
- **Big new rule sets arrive as options, off by default, so the classic game and its balance stay as they were.** Legions of Rome, Dec 5, 2026 (Resources, Simultaneous orders, Sieges).
- **Re-export a game's goldens in the same pull request as any rule change.** Weekly report, Dec 6, 2026: 10 of 48 goldens no longer matched (Breach Line, Rebels & Redcoats and Outlaw Trail after the Dec 2 cleanup; Legions of Rome after the Dec 4–6 rules). (Could be a check: run-all replays `golden/<game>` and WARNs on a mismatch.)
- **A change to a game goes into `games-src/<game>/` with its tests, then onto the shelf with `tools/add-game.sh`; never into `game-shelf/games/` alone.** Weekly report, Dec 6, 2026: this week's Legions of Rome and Last Fleet work went only into the shelf copies, so the weekly sims and gates tested an older game, and the new tests (simul, resources, tempo) aren't in the repo. (Could be a check: run-all compares each game's `games-src` files with its shelf copy and FAILs when the shelf copy is newer.)
- **Check seat balance at every player count, not only overall.** Weekly report, Dec 6, 2026: Legions of Rome looks fine summed over counts, but at 6 players seat 1 wins about half the wars and seats 3 and 4 almost none. (Could be a check: sims print wins by seat per player count; flag any seat more than 10 points from a fair share.)
- **A rule that keeps being broken needs a check, not another reminder: the `games-src/` rule above failed again.** Weekly report, Dec 13, 2026: Last Stand, Iron Fronts and Legions of Rome changed only on the shelf this week (Last Fleet is still behind since Dec 4), so the gates, sims and goldens tested last week's games. (Could be a check: run-all diffs each game's engine, bots and content files in `games-src/` against its shelf copy and FAILs on a difference.)
- **Tests a README lists are committed with the game.** Weekly report, Dec 13, 2026: Last Stand's README lists about 20 test files (`tests/engine.js`, `advisors.js`, `witness.js`, `lab.js`…) and none are in the repo. (Could be a check: every `node tests/<file>` named in a README exists.)
- **A new shelf game arrives with a `games-src/` folder and a `tests/sim.js` that prints wins by seat.** Weekly report, Dec 13, 2026: Treasure Chase, Frame Job, State of the Onion, Lanternmoor and Castle Siege were added with none, and State of the Onion's seats range from 12.5% to 28% of wins. (Could be a check: every id in `games.js` has a `games-src/` folder.)
- **When the kit changes, every copy changes in the same pull request, in `games-src/` and on the shelf.** Weekly report, Dec 13, 2026: `save.js` gained backups and autosave on Dec 11–12, but Iron Fronts and Legions of Rome kept the old file in `games-src/` (kit PASS → WARN).
- **A rule change re-measures every mode the rule touches, and the README's balance line gets the new number and date.** Weekly report, Dec 20, 2026: Chasing Jesse James' getaway fund was tuned on rival gangs (law 48%), but the one-gang Gang v Gang fell to gang 17% (400 games; 6.5% in the short chase) while the README still said 42%. (Could be a check: run the sims a README's Balance section names and WARN when a win rate is more than 10 points from the README's.)
- **Every node test is green before a rules change merges.** Weekly report, Dec 20, 2026: on main, Jesse James' `tests/traps.js` still checks the Dec 19 job sizes and `tests/gang-explain.js` crashes in `gang-help.js` (`orderFlow` on an order with no `legs`). (Could be a check: run-all runs every `tests/*.js` that needs no browser and FAILs tests on a red one.)
- **A rebuild replaces a shelf game only when its gates are at least as good as the game it replaces.** Weekly report, Dec 20, 2026: the old CryoNation passed unity and kit with 7/7 explain items; the rebuild now on the shelf fails unity (a bot reads the game's dice) and kit (no pause sheet, no `lobby.js`), with 1/7. (Could be a check: `tools/add-game.sh` runs `run-all.mjs` on the folder and refuses a FAIL.)

- **Red first: reproduce a reported problem as a failing `tests/regress-*.js` before fixing it, show it red, then green, and never loosen the test to fit.** Andy, Dec 21, 2026. The harvest and pot-metal fixes in CryoNation shipped with no test, and nothing stopped them coming back (`briefs/13-red-first.md`).

- **Fix games in `games-src`, then ship with `tools/add-game.sh`; never edit only the shelf copy. Check with `game-shelf/tools/check-sync.sh`.** Iron Fronts, Dec 21, 2026: weeks of fixes went into the shelf copy only, so the source (and its tests) stayed on an early-December game, and a balance fix had to be made twice.

## First attempts (Andy, Dec 10–11, 2026: "I expect much better in first attempts")

Read `briefs/12-first-attempt-bar.md`. Every item here came back from Andy once and cost a second build:
- **A reskin keeps none of the old feel by accident.** Horses kept car physics: tank steering, reversing, drift, ricochet. Lanternmoor, Dec 10: "riding the horses is really weird". Point-to-go on touch, stop when released, turn in place.
- **One message at a time on phones; nothing over the rider.** Lanternmoor, Dec 10: tips, steps and banners stacked unreadably in the middle of the screen.
- **No keyboard letters on touch screens.** Lanternmoor, Dec 10 ("J", "⇧Q", "Press E"). [could be a check: the smoke test scans phone screenshots' text]
- **After every step the next target shows at once,** on screen and minimap, with distance. Lanternmoor, Dec 10: "I can't see where to go in the missions." Dec 11: "once I do something, I should see where the next things are."
- **Phone sound starts on the first touch and plays with the iPhone silent switch on.** Lanternmoor, Dec 10: "I didn't hear sound on the phone."
- **Generated content never repeats back to back,** and a booking or purchase always shows a clear confirmation. Pinwheel, Dec 11: "5-6 in a row for the same thing... be more original."
- **A picture's fixed art must not show event props all the time.** Pinwheel, Dec 10: the Party Room's cake was part of the room's art, so "the cake is never going away".
- **Phones zoom the map, never the page;** your own units stand out by shape and colour. Last Stand suggestion box, Dec 9: "zooming in on my phone is not working well... hard to see my units."
- **Hidden choices make no beat: nothing moves, shakes or redraws for a decision the player can't see.** Legions of Rome, Dec 12, 2026: each bot's secret "done" was a 0.05 s beat, so the dock swapped the player's orders out and back once per bot and the buy reveal flew the camera to every rival's capital ("the whole screen shakes ... I always end up with the camera on another civ"). The camera may follow real marches, then comes home; what the others did is told in words, one line at a time.
- **Size pieces on the screen, not in the world:** a minimum on-screen size (armies 40 px, cities 48 px on a phone), growing with zoom, and bold banners when zoomed out. Legions of Rome, Dec 12: armies were 18 px and cities 7 px on the start view after the maps grew ("all the pieces are swallowed up by the board"). [could be a check: a browser test reads each game's on-screen piece sizes at the start view]
- **A tap on a unit does its main job (move), with secondary jobs on its card;** every unit that can act is reachable from it (workers too) and idle ones are badged with a "next idle" button. Legions of Rome, Dec 12: a tap on a general opened the army sheet, and workers had no visible way to be sent to a mine.
- **On a phone held sideways the panel is a side column:** a bottom panel at half the height left Legions of Rome's map a 120 px strip (Dec 12).
- **Showpiece screens need art direction, not placeholders.** Lanternmoor kingdom map, Dec 11: "5 squares on an island is bad... I expect more." The lead approved it because the zoom worked; function is not approval.
- **A simulation is not a game until the player has a goal, a score they can see, and an obvious thing to tap next.** CryoNation, Dec 19, 2026: Andy played the doctrine slice and said "I don't know what to do"; "we're missing the actual game on top of all the layers". The Colony put his own board game on top (send people to places, Czars, a score), with the sim as the world underneath. Before shipping, ask: what is the player trying to do, how do they know they're winning, and what do they tap now?
- **Tell the player what is happening, what will happen and why, tied to their own things and their place in the game.** CryoNation, Dec 22, 2026: "I look at cards that have events, but I don't get a clear tie in to my resources or standing"; explain it like to "a 5 year old who can't stop asking why, why, why". See `briefs/14-why-why-why.md`. [explain: Why?]
- **If the rules name a big thing, the player must see it, drawn and named.** CryoNation, Dec 22, 2026: "Is the volcano visible?" It was a row of dots 11 px high with no name. [CryoNation tests/regress-volcano-look.js]
- **The reason you went somewhere is the first, biggest button when you get there, above the fold on a phone,** and it says what happened afterwards in a card, not only a toast. Chasing Jesse James Gang v Gang, Dec 13, 2026: "I go there, but I can't tell I did a job": the gold "and rob it" button sat under the plain ride button, in the iPhone's hidden bottom band, so he rode to jobs without robbing them.

- **When a rule changes, its words come from one place.** Chasing Jesse James, Dec 19, 2026 (traps spring once, catch part of a crew): the die rule was written out by hand in a dozen places (help, How to play, button tips, cards, the Caught screen), so the rule text now lives in `JJ.dieRule` and every screen reads it. (Could be a check: grep for the old wording after a rule change.)
- **Nothing scrolls the dock while a choice is open, and a name badge never leaves the map.** Chasing Jesse James, Dec 19: a "New trick" note scrolled the dock and cut off the top of the ride confirm on a phone, and town badges ran off the map's left edge and onto each other. The confirm now pins its own top, notes wait while a choice is open, badges slide inside the map with a leader line, and pins are drawn before any badge. The finish pass found the same cut-off on every other label kind (rider tags, signposts, job tags, safehouses): when you fix a label rule, apply it to every kind of label the map draws.

## Found by the checks (Dec 1, 2026 first run)

- **Rules never write locale-dependent text** (`toLocaleString`) into the state: it differs by machine and breaks replays. Outlaw Trail. [unity: portability]
- **Scene orders go through `apply` like every other action,** or a log of actions can't replay the game. Outlaw Trail's heist orders call `OTScene.order` directly. [unity: replay]
- **`newGame(seed)` gives the same game every time:** no `Date.now` or `Math.random` in it. Breach Line's game id uses the clock. [unity: newGame]

## Technical (for the builders)

- **Background tabs pause `requestAnimationFrame`:** `bringToFront()` before acting in a tab of a two-tab test.
- **Shared shader uniforms need the same precision in both shaders:** `#ifdef GL_FRAGMENT_PRECISION_HIGH precision highp float`.
- **Taps must ray-pick the board from every camera angle;** test picks at several angles (`tests/pick*.js`).
- **Restart the static server with plain `setsid`**, not a `( … & )` subshell, which may not survive the shell.
- **When a resource is split across several carriers, show where each unit is and how to get one here; never just hide the empty choice.** Last Fleet, Dec 2: "struggling to put miners down on a planet he owned … more difficult later in the game". By round 8 the arriving station had no miners 63–71% of the time and the Land sheet silently dropped the miners row.
- **A bot's randomness never comes from the game's dice, not even a copy of the seed:** give it its own stream (st.botSeed or a hash of public state). Cleanup pass, Dec 2: eight bots' moves depended on the rolls still to come, and two broke replays. [bot-dice]
- **The word "peek" in a file isn't a no-peek test:** a real one re-asks the bot with hidden information shuffled and compares. Cleanup pass, Dec 2: the old check passed comments and a CSS class. [nopeek]
- **State keeps money and numbers as plain numbers; the UI formats them.** Outlaw Trail, Dec 2: locale-formatted text in the state differed by machine and broke Unity replays. [locale]
- **Pictures are optional, per piece:** a game draws everything in code and uses a picture only where its `art/manifest.json` lists a file that loads; no file means no change, never a broken image. Ship `{}` until real art arrives and never commit placeholder art. Andy, Dec 3, 2026 (the shared art hook, `arcade-kit/ART.md`). [art]
- Cut waiting by overlapping, not by skipping: when one player acts, let the others plan, muster, buy or answer at the same time; never fast-forward what others do. (Andy, Dec 4, 2026, hiring the Tempo reviewer; first done in Legions of Rome: muster while someone else buys, buy ×1/×3/×5/Max, troops join a general when bought.)
- **A waiting action never moves the bots' dice or knocks out the mover:** hash bot choices and compare-and-set online on a "turn version" (state version minus waiting edits), and rebase waiting writes onto the latest room state. Last Fleet, Dec 4: planning out of turn otherwise reshuffled a bot's move. [tempo-version]
- **Measure waiting by decisions moved, not just "no legal action":** once any waiting action exists that share drops to 0%. Report decisions on your own turn plus average and 95% waits. When the wait is mostly others' battles (Last Fleet), the win is moving your own choices into that time. [tempo-measure]
- **Private plans stay on the device, never in shared state:** queue a waiting player's plans locally and send them as ordinary in-turn actions, each checked again. Count out-of-turn actions apart (`st.ov`) so bot randomness and online compare-and-set read the turn's own version. Legions of Rome, Dec 4: about 40% of a seat's own decisions (every march) moved into the wait. [tempo-plans]
- **A tap-twice confirm is keyed by the button's job, never by its label:** a label with a live price changes between taps, so the second tap looks like a new button. Pinwheel, Dec 5, 2026 (Coach Spare's Buy never confirmed). (Could be a check: a browser test that taps twice while the label changes.)
- **A check that keys on a file name must also check what the file is:** four games (Last Stand, Legions of Rome, Midnight Manor, Rust Runners) have their own code-drawn `art.js`, and the kit check took it for the picture hook and asked for a manifest; recopying the kit file, as it suggested, would have wiped their art. Weekly report follow-up, Dec 6, 2026. [kit: art hook marker]
- **Keep `api.js` at the top of the game's folder, even when the engine lives in `src/`.** Weekly report, Dec 20, 2026: Dead Reckoning's `src/api.js` is invisible to the unity check, so the gate reports "no api.js" and skips every engine check. (Could be a check: look for `api.js` in the folders `index.html` loads scripts from.)
- **One line at the top names the worst thing about to happen and what to do, on every turn.** Chicken Math, Dec 26, 2026: notices were shortened to give the farm room, and in a busy season tonight's predator vanished from the words. Test the busiest turn, not only the first.
- **Never take something from a player without saying so first.** Chicken Math, Dec 26, 2026: a common button cracked 1 egg in 10 in passing, and a first-time player lost 14 without knowing why.
- **A warning is red only when something can be lost.** Chicken Math, Dec 26, 2026: the snake's way in stayed red when there was nothing it eats.
- **Rivals must stay near enough to matter.** Chicken Math, Dec 26, 2026: bots were even among themselves (1,000 games), but a first-time player was $253 ahead before the last season, and the second year was work. Measure the gap to a person who plays well, not only bot against bot.
- **A new question in front of a common button stalls scripted players without a failure.** Chicken Math, Dec 26, 2026: the smoke test counted turns taken, not seasons ended, and passed while stuck.
- **Losing your piece must not send you to a chair.** They Came for the Cows, Dec 26, 2026: with the shared pool empty a first-time player sat at a ground gun for over 2 minutes at a stretch, and lost both battles there. Measure the longest time a person has nothing real to do, in 95 battles of 100, and give the waiting job a payoff on screen ("-5 s").
- **A bot that is polite to people needs an "unless they can't".** They Came for the Cows, Dec 26, 2026: friends left the last heart to the only person, who had no plane, and the last city fell. Test every "leave it to the player" rule with a player who can't, and with one who only hangs about.
- **Play by taps after the simulations pass.** They Came for the Cows, Dec 26, 2026: in both rounds a battle played by taps found faults that thousands of simulated ones missed.
- **Nobody but Andy skips a step.** Every step of `STEPS.md` is done and written down for every game; a script fails when one is missing. (Andy, Dec 24, 2026: "You don't get to choose which steps we use", after CryoNation was built without the less-waiting step and he had to ask for choosing at the same time himself.)

## Working with helpers (Dec 24 and 25, 2026; the rules are in `AGENTS.md`)

- **A helper's report is a claim: read the diff and rerun the tests before shipping.** Old-tests cleanup, Dec 25: one helper made a length check pass by measuring shorter names than the screen showed (Legions of Rome); one test passed for its helper and failed for the lead (Jesse James `ux.js`).
- **Delete only what you made, by its full path.** Dec 24: a helper cleaning a shared scratch folder by name pattern removed another agent's files and a checkout.
- **Four processors, three helpers at most, one browser test each.** Dec 24: load 50, and tests that pass failed on timing.
- **An old test that fails is often a wrong test hiding a real fault.** Bringing 19 old tests up to date found a pause that did not pause, a countdown one round short, a ride never shown, and a card that said 5 where the rule pays 6.
- **A limit in a brief comes with its reason, or is left out.** Dec 24: "at most 110 commands" for a first-time player of a six-minute battle; the job needed 200.
