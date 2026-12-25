# State of the Onion

**A game by Andy Mattick.** Brought onto the Game Shelf on Dec 12, 2026 from Andy's claude.ai React artifact
(`tests/state-of-the-onion-original.jsx`, unchanged), with as few changes as possible. The rules, every line of game
text, the cards, colors, the newspaper look and the Onion Patch map are Andy's.

## The game

Five vegetables run for President over 5 rounds. Each round the Event Deck draws an event and five States open, one in
each Region (Cornfield Corridor, Beet Belt, Kale Coast, Pepper Flats, Onion Ring District): one Big State, the rest
Medium and Small. Each State wants a stance on 3 issues (Anti 1–3: lowest wins; Neutral 4–6: closest to 5 wins;
Pro 7–9: highest wins). You hold 6 to 8 cards, each a stance on 3 issues, and place at most one card per State, face
down. Then everything is revealed, each issue goes to the best stance (ties by the State's color wheel), States go
coalition-first, and in the Token Nudge Phase you may pay tokens to shift your own stance ±1 and roll for fraud.
After Round 1 last place rolls up into the faction above (Coalition mode; Chaos mode skips it). Rounds 2–5 open with a
Debate (one shared Ballot card and one shared action). Most votes after Round 5, plus region-control bonuses and
leftover tokens, forms the government. Full rules: How to Play in the game (Andy's four tabs).

## How it plays on the shelf

- **Vs bots (solo):** you and the four CPU candidates (Spud Bot, Auto-Artichoke, Radbot, Cybercelery). You are the
  Chair: you press Move to Card Play, Finalize Round and Run Consolidation, as in the original.
- **Pass and play:** Andy's local setup: seats 2–5 are CPU Bot or Local Human. Private steps (your hand in Card Play,
  your Debate turn) start with "Pass the Device — I am X, Show My Screen". The Nudge phase is public, so it doesn't.
- **Online:** Found Caucus gives a 5-letter room code (also listed under Open games, and as an invite link); friends
  join by code. The founder is the Chair: sets Game Mode and Debate, adds CPU candidates or fills the empty seats, and
  deals. 2 to 5 people; bots fill the rest. Only the Chair's screen runs the bots and the Chair's buttons, as in the
  original, and every move is one compare-and-set write to the room, so devices never disagree.
- **Pause, save, continue:** ⏸ in the status bar. Vs bots and pass and play save after every move (Continue card,
  `?resume=1`); online rooms show under Continue. Menu: How to Play, Pause, Fast bots, Sound, Save and quit / End
  this game (online: Leave for now / Leave for good).
- **Watchable bots:** the sticky status bar says what to do next (💡) and plays every bot move as beats about a second
  each: "Radbot is thinking…", "Radbot nudges Kale Coast: Alien Asparagus Act −1", "🎲 Rolling against Nudge Level 2…",
  "✓ Rolled a 4: safe. 6 → 5. Kale Coast flips to Radbot!", with the State outlined and scrolled into view. Skip and
  Fast bots (off by default). Online, every screen plays the same beats from the room's state (`g.fx`).
- **The end:** "The Daily Bulb" election-night front page (the winner at the podium in their party color, your place),
  then Andy's Election Called board, the Cabinet, the region bonuses, and who each CPU candidate really was.

## Hidden hands (honesty note)

The shelf kit has one shared room document per game and no private state, so, exactly as in the original, hands and
face-down plays are hidden by the screens only. Each screen draws from `ONION.view(game, me)`, which takes out the other
hands and the face-down plays, and the bots decide from the same view (they never peek: `tests/nopeek.js`). But anyone
who reads the room document directly (developer tools) could see every hand, and the room also holds the game's
seeded dice generator. Fine for a friendly table; real secrecy would need a server-side referee.

## What the port changed, and why

| Change | Why |
|---|---|
| The rules moved to `engine.js` (pure, seeded), the bots to `bots.js`, Sim Mode to `simlab.js`. Screens send JSON actions (`{ t: 'submit', plays }`, `{ t: 'nudge', stateId, issueIdx, dir }`…) instead of editing the shared document in `mutate()` callbacks. The bodies of those callbacks are copied into `apply()` | The shelf's gates (and a later Unity port) need one deterministic engine: replays, saves and the bots' moves must come out the same everywhere |
| All randomness comes from a generator kept in the state (`g.rng`) instead of `Math.random` | Same draws on every device and every replay |
| The card-play clock gets its start time from the action (`a.at`) and stops while paused or saved | Rules stay free of `Date.now`; a 5-minute clock shouldn't run out while a game sits saved |
| `window.storage` → the shelf's rooms (`net.js`); lobby, invite links, open games (`lobby.js`) | The shelf's online play |
| JSX precompiled by esbuild (`tools/build.sh`) into `ui.js`; React 19 bundled in `vendor/react.js` (MIT) | No JSX or CDN in the browser |
| Fonts are local files: Anton and JetBrains Mono as in the original; IBM Plex Serif stands in for Source Serif 4 (not available offline here) | No Google Fonts at run time |
| Bot personalities are hidden until the end screen (the setup and lobby showed them) | The shelf's rule: bot personalities are a reveal at the end |
| A bot's coin flips (nudge or not, which State) come from a hash of the turn and its seat | Bots must not read the game's dice |
| Redraw & Decide: the replacement is drawn by the engine, once per turn (the original let you change State and draw again for free) | A local, unlimited free look can't exist on a shared engine |
| Hand top-ups and the Mulligan draw skip cards already in that hand | The original could deal a second copy of a card id into one hand, which broke its own card-to-State choices |
| **Rules decisions for Andy:** "Term Limits Scare" (token spends cost double) and "Cold Snap" (no Debate action may target the frozen region) now do what their cards say; the original showed them but never applied them | A player reading the event card would otherwise be told something false. Each is one line in `engine.js` (`tokenMult`, `frozen`) if Andy prefers the old behavior |
| Rally the Base for the "active" bot: rallies where its hand fits best (cost ≤ 1). The original looked for a State it had already played at, which can't exist during Debate, so it silently passed | Sensible bot play |
| Phones: Card Play has a sticky "The 5 States / My cards" switch (your hand was ~4,000 px down the page); on narrow or short screens the Debate and Card Play panels come before Standings and the States overview; a "Nudge a play ↓" jump; 44 px tap targets; reasons under greyed-out buttons ("✗ This costs 2 tokens; you have 1.") | First-time phone play (pipeline brief 12) |
| The Onion Patch shows the round being played as unplanted, not as a hatched "deadlock" | Display fix; the original marked the current round as a deadlock before anyone had played |

## Files

| File | What it is |
|---|---|
| `index.html` | The page: loads the kit, React, the engine, the bots and `ui.js` |
| `engine.js` | The rules (Andy's data, deck, events, scoring, tiebreaks, consolidation, final count) as a pure seeded engine with `apply(g, playerId, action)` |
| `bots.js` | The CPU candidates (Andy's personalities and card scoring) returning one action at a time |
| `simlab.js` | Sim Mode, Andy's balance lab ("Balance lab: run simulations" on the start screen) |
| `tell.js` | What each choice does to you, and every Why? answer (pure: runs the choice on a copy of the game) |
| `src/head.jsx`, `src/why.jsx`, `src/original.jsx`, `src/shelf.jsx` | The screens. `original.jsx` is Andy's components with the `mutate` calls turned into actions; `shelf.jsx` is the start screen, lobby, status bar, menu, front page and App. Build with `sh tools/build.sh` |
| `ui.js` | Built from `src/` (don't edit) |
| `vendor/react.js` | React 19.2 + ReactDOM + scheduler, bundled once (`sh tools/build.sh --react`) |
| `api.js` | The standard engine API (pipeline/UNITY.md); the browser doesn't load it |
| `unity/golden/` | Golden replays and draft schemas for a Unity port |
| `config.js`, `net.js`, `save.js`, `lobby.js` | The shelf kit (net.js from `game-shelf/`, save.js and lobby.js from `arcade-kit/`, unchanged) |
| `cover.jpg`, `tools/cover.html` | The cover, drawn in code from the game's art (`tests/make-cover.js`) |
| `fonts/`, `licenses/` | Anton, IBM Plex Serif, JetBrains Mono (SIL OFL 1.1); React, ReactDOM, scheduler (MIT) |
| `tests/` | Not copied to the shelf (below) |

## Design plan

- **Look:** Andy's — an election-season newspaper: paper #ece3cd, ink #241f1a, navy #1e3a5f masthead with a gold
  rule, party colors RED #a6362c, BLUE #3d7fc4, GREEN #47643a, BLACK #2a2a2a, YELLOW #c9922c, Anton headlines, a serif
  body, mono numbers, cards with colored frames and corner pips, the Onion Patch garden map. The shelf parts (status
  bar, sheets, Continue card, open games, front page, cover) are drawn in the same style.
- **Board:** this is a card game; there is no board to rotate. The "map" is the Onion Patch (SVG), which Andy drew.
- **Moves animate / watchable:** card plays are face down, so they show as a lock-in beat; Debate actions and nudges
  play out step by step (pick, then the State outlined, then the roll and result).

## Balance (tests/sim.js, 1,000 all-bot games each)

President by CPU candidate (seat and personality are the same in the sims; the numbers are Andy's tuning, unchanged):

| Mode | Spud Bot (Farmer) | Auto-Artichoke (Gambler) | Radbot (Orator) | Cybercelery (Grinder) | Mecha-Marrow (Banker) |
|---|---|---|---|---|---|
| Coalition, Debate on | 14.8% | 26.2% | 25.4% | 20.5% | 13.1% |
| Chaos | 14.7% | 26.0% | 24.0% | 22.6% | 12.7% |
| Coalition, no Debate | 15.4% | 25.6% | 24.1% | 22.6% | 12.3% |

About 88 actions a game; a solo independent wins about 71% of Coalition games. The Banker and the Farmer win least
because they hold cards and never nudge; the shelf's 40–60% target is for sides, and this is a 5-way race, so nothing
was re-tuned (Andy's call).

## Waiting

Card Play is simultaneous; Debate and the Nudge phase go one player at a time (Andy's design). Against bots a bot turn
takes about 1 to 4 s to watch (Fast bots: under 1 s). Not changed.

## Tests (`NODE_PATH=$(npm root -g) node tests/<file>`)

| Test | What it checks | Result (Dec 12, 2026) |
|---|---|---|
| `sim.js 1000` (also `--chaos`, `--nodebate`) | All-bot games through the engine: every action checked, invariants after each, every game ends | 3 × 1,000 games, 0 errors |
| `nopeek.js` | Bot moves don't change when other hands, face-down plays and the dice are shuffled | 4,324 probes, 0 changes |
| `smoke.js phone / land / desk / phone --mode=pass` | A whole game through the screen only at 390×664, 844×390, 1280×800, and pass and play | all finish, no page errors |
| `save-test.js` | Pause stops the bots; Save and quit; reload; Continue gives the identical state; play to the end; save cleared; damaged save falls back; `?resume=1` | pass |
| `online-two-tab.js` | Two people + 3 bots online: lobby, open games, join by code, pause seen by both, leave for now, rejoin from Continue, resume, `doc.waitOn`, play to the end, both screens agree | pass |
| `pacing-test.js` | Bot beats ≥ 0.65 s, thinking beat first, nudge in order pick → roll → result, Skip | pass (shortest beat 0.93 s) |
| `node pipeline/checks/run-all.mjs .` | unity, kit, explain, pacing, tests | no FAIL (explain: WARN) |

### Tests kept with this source folder (Dec 22, 2026)
The tests in the table above were made in an earlier session and were never saved to the repository. These are here now:

| Test | What it checks |
|---|---|
| `regress-tell-me.js` | Whole bot games: what each choice says is what happens; nothing hidden leaks; every Why? ends at how you win |
| `regress-events.js` | Regional Spotlight, Landslide Watch and Media Frenzy do what they say; old saves finish |
| `sim-events.js 1200 chaos / coalition` | Who wins over many bot games (balance) |
| `regress-why-ui.js phone / small / desk / pass` | A whole game by real taps: text uncut, buttons big enough, save and continue, no page errors |

## Left for next week

- A guided first-game tour and tap-for-info cards (the explain check's two warnings). The original's "New here?"
  card, How to Play and the 💡 status line cover the basics.
- If the online Chair leaves for good mid-game, nobody else can run the bots or the Chair's buttons (as in the
  original). A "take over as Chair" button would fix it.
- The 5-minute Card Play clock still only shows "Time's up!" (no auto-lock), as in the original.
- A fresh reviewer's one-line verdict on the cover and the front page (brief 12): not done in this session.

**Watching.** Anyone with a room's code can watch, before or after it starts: Watch, beside Join on the online setup, or
`?room=CODE&watch=1`. They see one player's screen, with every secret taken out until the game is over, and can switch player. (Hands and face-down plays are taken out for everyone, the watched player too.) The watcher's screen can change nothing in the room (only their name is added to it, so the
players are told), saves nothing and reports no result. `watch.js` is the same file in every game that has it;
`ui.js` calls `Watch.mount` and starts `onDoc` with `Watch.look`. Test: `../watch-tests/regress-watch-onion.js`.
