# Strata Strike

A turn-based battle from the sea floor to orbit, for 2–4 fleets. **Game id: `strata-strike`** (the arcade hosts it at
`/games/strata-strike/index.html`).

Every square of the map has four layers: **Deep** (submarines), **Surface** (hovercraft), **Air** (choppers) and
**Orbit** (satellites). Each square holds one unit per layer, so four units can stack in one spot. Each unit type hunts
one other:

- 🛰️ **Satellites** zap choppers.
- 🚁 **Choppers** blast hovercraft.
- 🚤 **Hovercraft** depth-charge submarines.
- 🌊 **Submarines** fire missiles up at satellites.

Stop on the square where your prey is (above or below you) and it's destroyed. Stop on an enemy of your own type and you
ram it. Choppers flying over an enemy HQ, and hovercraft stopping next to one, knock off its shields. Knock out every
enemy HQ to win.

- **Your turn:** 3 orders. Each order moves one unit (each unit once per turn), or fires a unit already sitting with its
  prey or an HQ target.
- **Movement** (any direction, diagonals too): subs 2 through water only; hovercraft 3 over water and beaches; choppers 3
  anywhere; satellites 3 anywhere, and they **wrap around the map edges** because they're in orbit.
- **HQs** have 3 shields. When the last one goes, that fleet and all its units are out.
- **Reinforcements:** every 4th round, a fleet that has lost units gets one back near its HQ.
- **Time limit:** after round 20, points decide: 3 per HQ shield, 1 per unit, 1 per hit.
- **Board:** 7×11 for two fleets (fits a phone held upright) and 9×11 for three or four, which keeps the fleets fairly
  spaced (see Balance).

Modes: vs bots (1–3), pass and play on one device (with a "pass to…" screen), and online rooms with a 5-letter code or
invite link, mixing people and bots.

Pause, save and come back: ⏸ (or Menu → Pause) pauses. A game against bots or on one device saves after every move;
"Save and quit" leaves it under Continue on the start screen, and `?resume=1` opens it straight away. Online, a pause
stops everyone in the room until someone presses Resume; "Leave for now" keeps the room on your Continue list, and
"Leave for good" forgets it.

## Files
| File | What it is |
|---|---|
| `index.html` | Layout and styles |
| `engine.js` | Rules, routes, bots. No screen code; runs in Node |
| `help.js` | The game explains itself: advice, checklists, intents, choices, card lines, flows, the tour. Pure functions over one seat's view; runs in Node |
| `render3d.js` | The battle in 3D (WebGL, no libraries): a cut-away sea with the sea floor, a clear water column, islands and HQs, and frames for the Air and Orbit layers; unit models, moves, shots and explosions. Drag to turn and tilt, pinch or wheel to zoom, two fingers or right-drag to pan |
| `render.js` | The 2D battle view, used when the device has no WebGL; also draws the unit icons and the title art |
| `ui.js` | Lobby, turns, depth gauge, animation queue, online rooms, arcade results |
| `net.js` | Shared multiplayer kit (same as Midnight Manor's, with the arcade client id) |
| `save.js` | Shared pause, save and come back kit (Continue card, pause sheet). Local games save after every move; online rooms are remembered |
| `lobby.js` | Shared open-games list on the Online tab |
| `sound.js` | Sound effects made in the browser |
| `config.js` | Supabase settings for online rooms (prefix `ss`) |
| `supabase/schema.sql` | The shared `arcade_rooms` table and functions. It's the same file as Midnight Manor's, so run it once per project |
| `tests/sim.js` | Thousands of bot games checking the rules |
| `tests/explain.js` | The explain-itself pieces without a browser (advice, checklists against the rules over 60 games, intents, flows, the tour) |
| `tests/ux.js` | The explain-itself pieces in the browser, desktop and phone, with screenshots `tests/shots/ux-*.jpg` |

## Put it online
1. In Supabase, run `supabase/schema.sql` once (skip this if you already did it for another game), then copy the
   Project URL and the anon key into `config.js`.
2. Host the folder as a static site (Vercel "Other" preset, no build step), or let the arcade host it at
   `/games/strata-strike/`.

Without Supabase, everything except online rooms works. The Online button then runs between tabs in one browser,
for testing.

## Animations
Every change on the board is animated, including changes that arrive from other players online:
- Units travel their real route square by square, with easing, and turn to face where they're going. Satellites slide
  off one edge and back on the other.
- Shots fly from the shooter to the target before the hit: a laser beam from orbit, a missile trail up from the deep,
  chopper rockets, or depth charges. Then comes the explosion or splash.
- Destroyed units sink (subs, hovercraft), spin down trailing smoke (choppers) or tumble away sparking (satellites).
  Reinforcements appear with a ring.
- The game keeps the last 8 events in its state (`fxHist`), so a screen that missed some updates between online checks
  replays them in order instead of jumping.
- Bots wait until every animation has finished before their next order.
- **Bots are always watchable** (Nov 29, 2026): every rival order (bot, online player, or the orders you missed on one
  device) first shows the unit picked (a ring and a light column, with a name tag), then its route and target (red when
  it hits something), then the move and the shots, about 0.9 s and 0.8 s for the two beats. Your own orders skip them.
  The beats live in `Pacer` (render.js, shared by both renderers) and run on the board's own clock, driven from the game's
  fx history, so every screen sees the same sequence; a pause stops the clock. Tap the board to skip one order, **Skip
  ▸▸** for all, or turn on **Fast bots** in the menu (`ss:fastBots`). `tests/pacing-test.js` checks it.
- With `prefers-reduced-motion`, animations run about twice as fast and the title scene is still.

Units never change layers in this game (a sub is always in the Deep), so there's no layer-change animation.

## The game explains itself
Stage 6 of the shelf pipeline (Dec 2, 2026). Everything here is presentation: the rules and the bots are unchanged.
`help.js` holds pure functions over one seat's view, used by the screen and the tests alike. This game hides nothing
(the whole board is open and the rules roll no dice after setup), so a seat's view is the board itself.

- **Guided first-game tour:** 9 coach cards on the real board, in this order: knock out the HQs (fleet chips), the
  four layers (depth gauge), who hunts whom, 3 orders a turn (and satellites wrapping), **Try it now** (pick a unit and
  give an order; the tour moves on by itself), hitting an HQ (and reinforcements), cards and plans, the camera, the
  💡 line. It starts by itself in your first battle (`ss:tour`), highlights each target, has Back, Next, Skip tour and
  Done, and never covers its own target on a phone. Replay it from ☰ or How to play.
- **💡 advice line** under the board: the most useful next order and why, with numbers, from the engine's own bot
  (finish an HQ, a strike and whether it's safe after, move a unit out of reach, guard your HQ, a quiet move with how
  far it is from its prey or an HQ). While a rival moves it says what to watch. Tap it to pick the unit it names. ✕ or
  the menu turns it off (`ss:coach`).
- **Cards:** hover (mouse) or tap any unit for its card: moves, prey and hunters, whether it's in danger or can fire,
  and for a rival unit its **intent**: "Next Red Fleet turn: its Chopper at F11 likely moves to C8 and blasts your
  Hovercraft", with a dashed arrow on the board (red when it hits something). Intents come from the engine's bot run
  on a copy of the board. Hover a square for its four layers; tap an HQ for its shields and threats. A long press looks
  without picking; tapping empty water closes the card. The fleet chips' tooltips give each fleet's status.
- **Real choices:** a picked unit lists its options side by side: every attack it can make with what it hits and
  whether it is safe after, the safest square nearest its prey, and a bolder one a hunter can reach.
- **Checklists:** a square the picked unit can't reach, or the greyed Fire button, says why with a ✓/✗ list ("✗ 5
  squares away: Submarines move 2"). The checklist agrees with the engine's `isLegal` (`tests/explain.js`, 60 games).
- **Resource flows:** every hit, HQ shield and reinforcement lands as a beat: the shot on the board, a toast with the
  numbers ("🎯 +1 hit: your Submarine fires a missile at Red Fleet's Satellite (Red Fleet ⚓ 6)"), the fleet chip's
  counter ticks with a pulse only when the beat lands (on the board's own clock, so a pause holds it), and the battle
  log keeps it. When your turn comes back, **While you were away** sums up the others' turns.

The 2D fallback view (no WebGL) gets the cards, hover and checklists, but draws no intent arrows (the card still says
the intent).

## Arcade contract
- **Profile:** reads `arcade:profile` (`{name, pet}`) for the default commander name, and writes the name back when it
  changes.
- **Client id:** uses `arcade:cid`.
- **Result:** when a match ends, each device posts
  `{type:'arcade:result', v:1, game:'strata-strike', matchId:'<code or local>-<seed>', mode, rounds, players:[{name, cid, bot, local, place, won, score}]}`
  once: to the parent window if framed, otherwise as a `window` CustomEvent named `arcade:result`. `score` is the
  points total when a game ends on time, otherwise `null`.
- **Back-link:** the in-game menu shows "Back to the Arcade" only when the page path contains `/games/`.

## Checks
```
node tests/sim.js 2000
node tests/explain.js            # the game explains itself, no browser
NODE_PATH=$(npm root -g) node tests/ux.js   # the same in the browser, desktop and phone (serves the folder itself)
```
Result of the last run: 2,000 bot games (2, 3 and 4 fleets), **0 rule errors**. About 75% end by knockout, the rest on
points. Average 15.5 rounds (about 120 orders).

### Balance
Win rates over 400 bot games for each table size:

| Fleets | Wins by seat | Ties |
|---|---|---|
| 2 | 187, 204 | 9 |
| 3 | 130, 95, 168 | 7 |
| 4 | 106, 87, 108, 89 | 10 |

A narrow 7-wide board for 3–4 fleets let the first mover between the two close neighbours win almost every time,
so those games use a 9-wide board with the three HQs spread into a triangle. Giving early seats fewer orders in round 1
made it worse, so I dropped that idea.

## Originality
Inspired by the idea of a two-level board game where jeeps fight on the ground and helicopters fly above on a clear
overlay. The name, rules (four layers, the hunting ring, HQ shields, orbit wrap, reinforcements), map, art, text and
sounds here are all new. **Don't** call it "Chopper Strike" or use Milton Bradley/Hasbro artwork, because those are their
trademarks and copyrights.

## Into Pet World later
See `PET-WORLD.md`.

## Design

**Subject, audience, job.** A turn-based sea-to-space battle game for a family (kids around 10 and their grown-ups),
mostly played on phones. Its main job: show at a glance which layer everything is on and what your selected unit
can do this turn.

### Palette (taken from the four layers, top to bottom)
| Name | Hex | Role |
|---|---|---|
| Orbit violet | `#2E2466` | top of the page, the Orbit band |
| Sky haze | `#7FB7E3` | the Air band, secondary text on dark |
| Lagoon | `#1C8C93` | the Surface band, panels |
| Abyss | `#0D2F4F` | the Deep band and the page base (a real blue, not near-black) |
| Signal yellow | `#FFCE3A` | only for "you can act": your orders, the selected unit, buttons that act |
| Foam | `#EEF6F2` | text |

Team colours are separate and only mean "whose unit": red `#FF5A5F`, blue `#4DA3FF`, green `#3FD68A`,
orange `#FF8A3D`. Orange replaced gold so no team could be confused with Signal yellow.

### Type
- **Saira Stencil One**: the wordmark, layer names on the depth gauge, and the win line. It looks like the
  stencilled lettering painted on ship hulls.
- **Atkinson Hyperlegible**: everything else. It's designed for readability, which matters for young players.
- Scale: 13 / 15 / 18 / 28 / 64 px. Sentence case everywhere. No tracked capitals.

### Layout
```
phone                                         desktop (≥980px)
┌ ● Andy ⛨3 ⚓7   ● Blue ⛨3 ⚓7 ……… 📜 ☰ ┐    ┌──────────────────────────────┬────────┐
│▐O▌                                      │    │▐O▌                           │ hunts  │
│▐A▌          battle map (fills)          │    │▐A▌      battle map           │ log    │
│▐S▌                                      │    │▐S▌                           │        │
│▐D▌                                      │    │▐D▌                           │        │
├ ●●○  Your turn: 2 orders   [Fire] [End] ┤    ├──────────────────────────────┤        │
│ [icon] Blue chopper, Air. Moves 3 …     │    │ orders · unit card           │        │
└─────────────────────────────────────────┘    └──────────────────────────────┴────────┘
```
Text is left-aligned. Only the title wordmark and the win screen are centred.

### The one bold element
**The depth gauge.** A vertical strip of four square-cornered colour bands (violet, sky, lagoon, abyss) runs down
the left edge of the map, each band with its layer name in stencil and its unit. It is the layer filter. A yellow
marker slides to the selected unit's layer. The page background repeats the same space-to-abyss gradient, so the
whole screen reads as one cross-section of sea and sky.

### Principles
1. Colour means a layer or a team, never decoration. Yellow means "you can act".
2. Motion only shows what happened: units travel their real route, shots fly from shooter to target, losses sink,
   spin or tumble. One orchestrated title scene. `prefers-reduced-motion` shortens everything and stills the title.
3. Plain verbs: "Start battle", "End turn", "Fire". Errors say what to do next.
4. Every control has a visible keyboard focus ring and a 44px target.

### Review against the brief (what I changed and why)
- My first draft was a near-black navy with one cyan accent, the "dark page plus one neon accent" default. I replaced
  it with the four layer colours and kept the accent (Signal yellow) only for actions.
- "Russo One" is the stock "military game" font. I replaced it with Saira Stencil One, which comes from the subject
  (hull stencils), plus Atkinson Hyperlegible for the kids reading it.
- The fleet chips used middle-dot meta strings ("⛨◆◆◆ · ⚓7"). Now they show separate icon + number pairs.
- The food-chain legend used "→" arrows. It now uses verbs ("zaps", "blasts"…), which say what actually happens.
- Every panel had the same radius and shadow (card-kit look). The gauge has square bands, and only sheets are rounded.

### After the first build (critique)
- I removed one accessory: the all-caps "STRATA" brand in the game's top bar, which repeated the title screen and
  took space from the fleet chips.

**Watching.** Anyone with a room's code can watch, before or after it starts: Watch, beside Join on the online setup, or
`?room=CODE&watch=1`. They see one player's screen, with every secret taken out until the game is over, and can switch player. The watcher's screen can change nothing in the room (only their name is added to it, so the
players are told), saves nothing and reports no result. `watch.js` is the same file in every game that has it;
`ui.js` calls `Watch.mount` and starts `onDoc` with `Watch.look`. Test: `../watch-tests/regress-watch.js chopper-game`.
