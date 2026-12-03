# Porting to Unity

The prototype is split so the rules can move to C# almost line-for-line and only the presentation gets rebuilt.

## File → Unity mapping

| Prototype | Unity equivalent | Notes |
|---|---|---|
| `src/scoring.js` | `BowlingRules.cs` (static class) | Pure functions. Port `tests/scoring.test.js` to NUnit first; the 15 cases (perfect game 300, all-spares 150, the classic 167 game, 10th-frame rules) are your parity check. |
| `src/sim.js` → `DEFS`, `STAFF_DEFS`, `GOALS`, `PLOTS` | `ScriptableObject` assets: `ObjectDef`, `StaffDef`, `GoalDef`, `PlotDef` | Data-driven already; designers edit in the Inspector. Keep the numeric ids stable for saves. |
| `sim.js` → state object | `GameState` (plain serializable classes) | Keep it free of `MonoBehaviour`/`GameObject` references. Save with `JsonUtility` or Newtonsoft; keep the `v` version field. |
| `sim.js` → `step`, `stepGuest`, `stepStaff`, `choose`, `endDay` | `Simulation` plus systems: `GuestSystem`, `StaffSystem`, `EconomySystem`, `GoalSystem` | Drive from `FixedUpdate` or your own fixed-step accumulator (`0.05 s` here) so results stay deterministic regardless of frame rate. |
| `sim.js` → `bfs` | `GridPathfinder` (BFS now; A* or NavMesh later) | 36×24 grid. Keep the "can the entrance reach every access tile?" check in `canPlace`. |
| `sim.js` → `rand` (mulberry32) | `SeededRandom` (port mulberry32) | Don't use `UnityEngine.Random`; you lose determinism and save compatibility. |
| `sim.js` → `emit(...)` events | C# events / `UnityEvent` / message bus | `pa`, `cash`, `sfx`, `ach`, `star`, `dayend`, `bankrupt` map to UI/audio listeners. The `sfx` events carry world x/y (and for lanes: `roll` at ball release, `pins` at impact with `pins/strike/spare/gutter`, `strike` at frame end, `use:<type>` when a guest starts an attraction). |
| `src/audio.js` pure logic (`genSong`, `moodFor`/`MoodGovernor`, `spatial`, `VoiceLimiter`, `Scheduler`) | Plain C# classes (`ScoreGenerator`, `MoodDirector`, `Spatializer`, `VoicePool`, `StepSequencer`) | Port the logic and its tests (`tests/audio.test.js`) as-is. Port the PRNG (mulberry32 + the `hash`) so a given day/mood produces the same score. |
| `src/audio.js` engine (`createEngine`: `R.*` effects, `I.*` instruments) | Either (a) a `OnAudioFilterRead` / DSP-graph synth reproducing the recipes, or (b) record each effect (a few random variants) and each instrument note offline from the JS engine, then play clips with AudioSource + AudioMixer | Option (b) is the quick path: render with `OfflineAudioContext`, export WAV, and drive the same sequencer with `AudioSource.PlayScheduled(dspTime)`. Master/Music/SFX sliders map to AudioMixer exposed params; the 0-100 slider to gain curve is `(v/100)^2`. Ducking = a mixer snapshot or sidechain on the Music group. Pan/volume from `spatial()` becomes AudioSource 3D settings. |
| `api.js` (engine API) + `src/autoplay.js` (scripted competent player) | `IGameApi` test harness + `AutoPlayer` (EditMode tests only) | The pipeline's Unity check loads `api.js` in a bare JS context: `newGame(seed)` picks a campaign map, every action is plain JSON (`run`, `place`, `hire`, `price`, `book`, `sign`...), and a run replays exactly from its seed and action log, also from a JSON save taken half way. Port `AutoPlay.decide/apply` and the golden replays (`shelf-repo/pipeline/checks/export-golden.mjs`) to prove the C# `Simulation` plays move for move the same. |
| `src/clarity.js` (advice, intents, hover cards, checklists) | `AdvisorService` (plain C#) | Pure functions over the state, already tested in `tests/explain.js`; the UI only renders what they return. |
| `src/game.js` drawing | Prefabs: `LanePrefab`, `BumperArenaPrefab`, `LaserArenaPrefab`, `GuestPrefab`… with SpriteRenderer/Animator | `drawLane`'s pin/ball logic becomes an Animator driven by `anim.idx`/`anim.sub`. |
| `index.html` / `styles.css` HUD | UI Toolkit (or uGUI) | Same panels: top bar, build tabs, goals, inspector, PA ticker. |
| `src/clay.js` | Clay sprite sheets / materials + a stop-motion animator (snap transforms to 8 fps) | The functions document the look: soft rounded shapes, belly shade, thumbprints, 8 fps jitter. Replace with real clay-style art. |
| `src/platform.js` | `IPlatformServices` with `SteamPlatform` + `NullPlatform` | Use **Steamworks.NET** (or Facepunch.Steamworks): achievements, cloud saves, rich presence. |
| `main.js` / `preload.js` / Electron | Unity build → SteamPipe | Whole wrapper goes away. |

## Suggested project layout

```
Assets/
  Game/
    Core/        BowlingRules.cs, SeededRandom.cs, GameState.cs, Simulation.cs, Systems/*.cs   (no UnityEngine refs → testable in EditMode)
    Data/        ObjectDef.asset ×9, StaffDef.asset ×3, Goals.asset
    Presentation/ Prefabs, Animators, GridView.cs, UI/
    Platform/    IPlatformServices.cs, SteamPlatform.cs, NullPlatform.cs
  Tests/EditMode/ BowlingRulesTests.cs, SimulationSoakTests.cs
```

Put `Core` in its own assembly definition (`.asmdef`) with **no** UnityEngine reference. The compiler then enforces the separation this prototype relies on.

## Port order (each step keeps the game playable)

1. `BowlingRules` + tests green.
2. `GameState` + `Simulation` headless; port `sim.test.js` (30-day soak, placement rules, save round trip, bankruptcy).
3. A bare Unity scene that draws the grid and moves guest sprites from `GameState` (prove the boundary).
4. Replace shapes with real art/animations; add UI.
5. `SteamPlatform` (Steamworks.NET): achievements, Auto-Cloud save path, overlay.
6. Upgrade pathing (A*/flow fields) only if profiling says BFS-per-decision is a problem.

## Gotchas

- **Float vs double:** JS numbers are doubles; C# `float` drift can change sim outcomes. Use `float` consistently or `double` in `Core`; just don't mix.
- **Dictionary/iteration order:** sim logic iterates `objects` and `guests` in insertion order. Use `List<T>`, not `Dictionary`, where order affects results (e.g. which guest gets a free slot first).
- **Save compatibility:** if players should be able to carry a prototype save forward, keep field names and the mulberry32 stream identical; otherwise start the format at `v: 2`.
- **Steam App ID:** Steamworks.NET reads `steam_appid.txt` next to the editor/exe during development; never ship it in the depot.
- **What not to port literally:** `game.js` timing (`requestAnimationFrame`), DOM refresh throttles (`hudT`) and the canvas draw order sort; Unity handles these natively.

## Why this path
Prototype in JS (fast iteration, runs anywhere, already testable headless) → Unity for the commercial build (audio, particles, controller UI, console path, Steamworks.NET). Because the rules live in `scoring.js` and `sim.js` with no DOM access, the port is a translation job instead of a redesign.
