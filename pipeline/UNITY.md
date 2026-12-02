# Unity plug-in easy

Andy asked (Dec 1, 2026): "Can we make sure our end products are Unity plug-in easy?" This page says how, sets the
standard each prototype meets, and says where each of the 17 games stands today.

## The short answer

Yes, and most of the work is already done. All 17 engines are plain JavaScript that run with **no browser at all**:
the pipeline's unity check loads each one into a bare JavaScript context (only the language, no window, no page),
plays whole games with its bots, and replays them **exactly** from the list of moves. A JSON save taken mid-game carries
on exactly. That is the property a Unity version needs.

**Recommendation:** keep every game's rules in its pure, deterministic engine (JSON state, JSON actions, content as
data tables), and make the **golden replays** the contract between the web prototype and Unity. Then:

1. **Default: run the same `engine.js` inside Unity with Jint** (option a), with Unity doing only the board, the
   pieces, the camera, the effects, the sound and the menus, all drawn from the JSON state. Fastest way in, and the
   web prototype stays the one place the rules live while Andy keeps changing them.
2. **Port the engine to C# (option b) only when there is a reason:** a game is close to its final rules and headed to
   Steam, and either the bots are too slow under Jint, or the game runs in real time (Outlaw Trail's heists and chases),
   or a contractor will own the code. The golden replays and the sims prove the port plays identically. Strata Strike
   already has a C# starter built this way (below).

So the suggested direction holds, with one adjustment: not (a) **or** (b), but (a) first for every game and (b) per game
when it earns it, with the same standard and the same golden tests serving both.

## Why this way

**Option (a), Jint: the same engine.js inside Unity.** Jint is a JavaScript interpreter written in C#, so the engine
runs as it is. A thin C# class loads the `@load` files and `api.js` into a Jint engine and calls
`newGame` / `actor` / `botAction` / `apply` / `isOver` / `view`, passing JSON text in and out. Unity never needs to
know the rules: it reads the state to place pieces, plays the state's effect queue (`fxq`) as animations, and sends the
player's taps as actions.
- *For:* almost no rework; one copy of the rules; a rules change on the web is a file copy into Unity; the golden
  replays check it in minutes.
- *Against:* an interpreter is much slower than a browser's JavaScript. Measured in Node (V8) by the pipeline, one
  bot move plus its `apply` takes about 0.2 to 3 ms in most games, 7 ms in Sky Aces and 13 ms in Silent Deep. Jint is
  likely 10 to 100 times slower than that (to be measured, step 3 below). Even at 100 times, most games stay under a
  quarter-second a move, and Silent Deep around one second, which is about one pacing beat. Bots that search more
  deeply later would need (b). Debugging rules inside Unity is harder; debug them on the web.
- *Platforms:* Jint is managed .NET code with no native libraries and no code generation at run time, which is what
  Unity's IL2CPP builds (Steam on Windows and Mac, consoles, mobile) need. Prove it before building on it: the first
  Unity step builds an IL2CPP Windows player and runs the golden replays inside it. Add a `link.xml` so code stripping
  keeps Jint.
- *What Jint lacks:* generators (`function*`), shared memory and a few newer features. None of the engines use them
  (the unity check's portability scan looks for them, and for locale-dependent text, which would come out differently
  on a player's machine).
- *Licence:* Jint is **BSD-2-Clause** (listed as such by the ecosyste.ms package index for github.com/sebastienros/jint,
  checked Dec 1, 2026; confirm against the LICENSE file in the release you add). BSD-2 allows selling a closed game:
  keep its copyright notice in the game's credits or licence file. No GPL code anywhere: the pipeline itself uses only
  Node's built-ins.

**Option (b), a C# port proven by golden replays.** The engine is rewritten in C# against the same JSON state and action
schema, and a Unity EditMode test runs every golden replay: load `initial`, apply `actions`, compare each checkpoint
hash and the final state. Any difference names the action where the port went wrong.
- *For:* native speed; ordinary Unity code a contractor can own; best for real-time play.
- *Against:* a second copy of the rules to keep in step (port only once the rules have settled); 300 to 1,200 lines
  of engine plus bots per game.
- *Already tried:* `/home/claude/strata-unity` is a Strata Strike Unity starter of exactly this kind: the rules and
  bots in C# (`SSRules.cs`, 479 lines, a line-for-line port), 40 recorded web games as parity tests
  (`fixtures.json`, 4,961 orders), and a 3D view. It was written without a C# compiler and hasn't been compiled or run
  yet (its CLAUDE.md says so). Andy set Unity aside before running it. It is the template for (b).

**Outlaw Trail is the special case.** Its run (map, Marshal, money, cards, town) is turn-like and suits (a). Its heists
and chases are a real-time simulation in ticks; in a Steam game those scenes should be rebuilt in Unity proper
(NavMesh, animation, physics feel), with the web scene as the design reference, and the scene's rules ported (b) if the
outcome must stay identical. Either way the scene's orders must become actions first (below).

## The standard each game meets

Each game folder carries these. The unity check (`checks/run-all.mjs`) and `checks/export-golden.mjs` check or make
most of them; `briefs/10-unity-ready.md` is the step-by-step brief.

1. **A pure engine.** `engine.js` and its data files load with no `window`, `document`, `require`, timers or
   `fetch`; state and actions are plain JSON; all randomness comes from a seeded generator in the state; bots only
   read the state. *(unity check: loads, JSON, replay, save and continue, bots don't change the state, portability)*
2. **`api.js`, the engine API.** The one file Unity (or the checks) talks to:
   ```js
   /* @load map.js engine.js bots.js */          // the pure files, in load order
   globalThis.GAME_API = {
     id: 'last-fleet', engine: 'LF', hidden: true,
     newGame(seed, options),       // -> state (the same state for the same seed and options)
     actor(state),                 // -> the seat that acts next (null when the engine acts by itself)
     botAction(state, seat),       // -> an action; never changes the state
     apply(state, seat, action),   // -> the next state; the ONLY way the state changes
     isOver(state), result(state), // -> true/false; { winner, places, score, ... }
     view(state, seat),            // -> what that seat may see (games with hidden information)
     content()                     // -> the data tables (point 4)
   };
   ```
   Every input goes through `apply`, including real-time orders.
3. **Schemas:** `unity/state.schema.json` and `unity/action.schema.json` (JSON Schema). `export-golden.mjs` writes
   drafts inferred from real games; a builder adds descriptions and tightens them.
4. **Content as data:** `content()` returns the tables (units, cards, terrain, map, scenarios, personas) and
   `export-golden.mjs` writes them to `unity/content.json`. Unity builds its prefabs and menus from these, so a number
   changed on the web changes in Unity.
5. **An asset list:** `unity/ASSETS.md`: models, animations and effects (one per effect kind the engine emits:
   `export-golden.mjs` lists them in its manifest), sounds, UI screens, where the text lives.
6. **Golden replays:** `unity/golden/golden-<seed>.json`, written by `node pipeline/checks/export-golden.mjs <game> 10
   --out <game>/unity/golden`. Each holds the seed, the initial state, every action, a hash of the state every 50
   actions, the final state and its hash (FNV-1a 32-bit of the JSON with sorted keys: 10 lines of C#). A Unity version
   passes when every replay ends on the same final state.

The first export for every game that passes the check is in `pipeline/golden/<game>/` (3 replays each, draft schemas,
the effect list, a manifest). They were made with the pipeline's shims; the games' own `api.js` will replace them.

## Where each game stands (Dec 1, 2026)

From `node pipeline/checks/run-all.mjs --all games-src`. "Loads bare" means the engine runs with no browser;
"replays exactly" means the action log rebuilds the final state, and a mid-game JSON save carries on exactly.

| Game | Loads bare | Replays exactly | Data in separate files | What it still needs |
|---|---|---|---|---|
| Last Fleet | yes | yes | no (tables in engine.js) | api.js; `undefined` in fx records; content(); ASSETS.md |
| End of Track | yes | yes | yes (map.js) | api.js; content(); ASSETS.md |
| Breach Line | yes | yes | no | api.js; `newGame` uses the clock for its game id; `undefined` in fx records; content(); ASSETS.md |
| Iron Fronts | yes | yes | yes (map.js, theaters/) | api.js; content(); ASSETS.md |
| Last Stand: 1999 | yes | yes | yes (map.js) | api.js; content(); ASSETS.md |
| Legions of Rome | yes | yes | yes (map.js) | api.js; `undefined` in fx records; content(); ASSETS.md |
| Chasing Jesse James | yes | yes | yes (map.js) | api.js (pass `secretSeed`, or `newGame` draws `Math.random` for the secret); `undefined` in log events; content(); ASSETS.md |
| Iron Veil | yes | yes | no | api.js; content(); ASSETS.md |
| Rebels & Redcoats | yes | yes | yes (map.js) | api.js; content(); ASSETS.md |
| Spirit of '76 | yes | yes | yes (scenarios.js) | api.js; content(); ASSETS.md |
| Silent Deep | yes | yes | no | api.js (bots act on `viewFor`, as the shim does); content(); ASSETS.md |
| Sky Aces | yes | yes | no | api.js; content(); ASSETS.md |
| Midnight Manor | yes | yes | no | api.js; content(); ASSETS.md |
| Strata Strike | yes | yes | no | api.js; content(); ASSETS.md; then compile and run `/home/claude/strata-unity` |
| Outlaw Trail | yes | yes, **through the shim only** | yes (content.js, deck.js, scene.js) | heist orders through `apply` (today they call `OTScene.order` directly); no `toLocaleString` in log text (9 places); `undefined` in scene orders; api.js; ASSETS.md |
| Signal and Noise | yes | yes | no | api.js; content(); ASSETS.md (and the save kit before it ships at all) |
| Rust Runners | yes | **no** | no | the bot must not draw from the game's dice (`RR.botOrders` changes `st.seed`); then api.js, goldens, content(), ASSETS.md |

**No game fully meets the standard yet**, because none ships its own `api.js`, schemas, content export or asset list.
The hard part, a pure engine that replays exactly, is met by 16 of 17. Rust Runners needs a one-line bot fix, and
Outlaw Trail needs its heist orders to go through `apply`.

## Doing it for one game (when Andy picks a game for Steam)

1. **Web side** (`briefs/10-unity-ready.md`): the unity check at PASS with the game's own `api.js`; schemas, content,
   asset list, 10 golden replays in `unity/`.
2. **Unity project** (with the Unity plugin's skills: `new-unity-project`, `unity-package-management`, `unity-cli`):
   add Jint, copy the `@load` files and `api.js` into the project, write the bridge class (load scripts, call the API
   with JSON), and an EditMode test that runs every golden replay through Jint.
3. **Measure:** time each golden replay under Jint; build an IL2CPP Windows player and run the replays there too. If a
   game is too slow, or real-time, plan option (b) for it, starting from the Strata Strike starter's pattern.
4. **Build the view** from the JSON state and the effect queue, following the asset list and the graphics standards
   in `LESSONS.md` (big board, rotating camera, watchable bots, the tour and advice line).
