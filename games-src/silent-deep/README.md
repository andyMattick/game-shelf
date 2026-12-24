# Silent Deep

1870. An alien fleet has come down on the ocean and seeded it with a grid of listening buoys. Somewhere below, Captain
Nemo's brass submarine, the *Nautilus*, is on a secret errand. Our own hidden-movement game: a sub-hunt crossed with a
grid-salvo naval battle, told like *Twenty Thousand Leagues Under the Sea* (Verne's Nemo and Nautilus, 1870, are public
domain; every other name is ours, and no film names, characters or branding are used). Vs bots, on one device with a
curtain, or online by room code. Room prefix `sd`. The full rules and numbers are in **DESIGN.md**.

## How a turn goes
Everyone gives orders in secret and presses **Orders ready**; then it all happens at once: everyone moves, rams and
monster attacks, then the fleet's pings, salvos and deep charges, then the buoys report what they heard. Each screen
then plays the turn out beat by beat from its own side's view, and you plan the next.

- **The Nautilus** (hull 3, battery 6, 2 decoys): Stop (+1 battery), Silent (8, −1 battery, a faint wake), Cruise (15),
  Flank (22, shallow only). Deep is under the thermal layer: a fainter wake, safe from salvos, open to hunters' deep
  charges. A course of one or two legs; doubling back past 120° is a **surprise turn** (the buoys read the wrong heading,
  and a probe shadowing you is caught in the lamps and snagged). One action: **Ram** (charges at flank to where the target
  ends: a ship, a monster, a probe), **Cut a buoy's cable**, **Lamp flare**, **Electrify the hull**, or a clockwork
  **Decoy**. A secret **objective card**: dock two turns at a harbour (shallow), explore the sunken city two turns (deep,
  stopped or silent), or raid for 8 points.
- **The fleet** (the Spire mothership and three hunters): each ship moves and takes one action: a **salvo** on a square
  ("B7!", hits what's shallow there), a **deep charge** (hunters, within 25), a **ping** (exact blips within 25, or 15 for
  deep contacts; then 3 turns to recharge; the sub hears every ping and where it came from: the one-ping rule), a
  **probe** (a seeker that follows ripples for 4 turns), tow or lay a buoy, or the Spire's **shield dome**.
- **The buoys**: a ripple is faint, moderate or strong (heard within 7, 13 or 19). A reading names the buoys that heard
  it, a point and how sure it is, the strength and a rough heading: "A large mass passed between buoys C4 and C5, heading
  roughly east." **Monsters make exactly the same readings.**
- **The deep**: a giant squid, a sea serpent and a jellyfish swarm roam (bots of the sea on the engine's seeded dice).
  They go for noise and anything close, attack the sub, probes, decoys and ships that pinged or dropped probes near them,
  pull down buoys, flee lamps and electric shocks, and can be killed. Storms blind buoys and scatter salvos, fog stops
  sightings, a current drifts everything under water; rocks block, trenches muffle, kelp blurs, a wreck hides a stopped
  sub, vents rumble, harbour cliffs and the city's ruins shelter.
- **Winning**: a sub completing its objective; the fleet by sinking every sub or holding 16 turns.

## Modes
- **The Hunt**: one Nautilus against 1 to 3 alien commanders (the four ships are dealt out between them).
- **Two Subs: co-op**: two boats (hull 2 each), either completing its objective wins for both; the fleet gets a fourth hunter.
- **Two Subs: duel**: two rival boats race for their own objectives (and may ram each other); the fleet hunts both.
- Every seat can be a person or a bot: vs bots on this device (play the sub or the fleet, 1 to 3 commanders), **one
  device** (pass and play, a curtain between sides; the fleet's commanders share one console), or **online** by room
  code (any mix of people and bots; host adds bot subs and commanders).
- Objective setting: *Secret card* (any of the five), *Secret harbour* (one of three), *Raid* (public).

## Design plan (the look)
- **Voice**: a Victorian naturalist's log for the sub ("A large mass passed between buoys C4 and C5"); clipped console
  text for the fleet. Never mean to the player.
- **One world, two screens**: the sub sees the sea as a **cut-away diorama in a brass frame** (sand, rock islets with
  lighthouses at the harbours, a trench, kelp, a wreck, glowing vents, the drowned city), the water as glass, its own
  brass-banded Nautilus with its lamps lighting the floor, bearings to what it can only hear, a green **sonar scope**
  and brass gauges, and a **🔭 viewport**: a riveted porthole at the bow with marine snow drifting through the lamp beam.
  The fleet sees the same sea as a **cyan hologram**: the buoy grid A–I, 1–9 glowing on the water, ripple rings coloured
  by strength with heading arrows, pink ping blips on depth stems, red target squares ("E6!"), HIT/MISS. Nothing under
  the water is ever drawn on the fleet's screen.
- **Colour**: brass `#c9a24a`/`#f2c66a` on deep teal `#04101a` for the sub; cyan `#46e8ff` and magenta `#ff4fb0` for the
  fleet. **Type**: Cinzel (sub), Oxanium (fleet), Alegreya Sans (body); offline they fall back to system faces that keep
  the look (Copperplate / Palatino small capitals for the sub, Bahnschrift / DIN / Avenir Next Condensed for the fleet,
  Gill Sans / Trebuchet for the body).
- **Layout**: the board fills the screen; the camera rail (🎯 ⟲ ⟳ ◢ + − 🔭) sits beside it (above it on phones, two
  columns on short landscape phones), never over it; the caption bar under the board says what's happening, with Skip;
  the dock (instruments or console) at the side, below on phones.
- **Watching the others** (Andy's rule): every other commander's ship is picked, its course and target shown, then it
  moves, about a second a beat; your own ships just move; the buoys report one reading at a time; on the sub's screen
  every ship it hears shows its course, then moves. Key moments (struck ships, rams, bites, a shadower caught, a ping that
  finds you) get a close-up, then the camera goes back to the whole sea. Tap hurries a beat, **Skip ▸▸** the rest,
  **Fast replays** (menu) shortens the beats, ⏸ freezes everything.
- **Review against the brief (Nov 30)**: the first hunter model read as cyan sticks and the Nautilus vanished against
  the floor; the hunter is now a faceted arrowhead with a lit canopy, stripes and thrusters, the Nautilus lighter iron
  with brass bands, a gold ring and stem mark it on the floor and its lamps light a pool. Name plates step aside, buoy
  names only show zoomed in on the sub's side, and on phones the Nautilus/monster plates hide during replays.
- **Graphics review (Nov 30, second pass)**: the Nautilus is now Verne's spindle: a long riveted iron hull with brass
  bands, a dorsal saw, a flanged ram, the salon's great round windows glowing, a wheelhouse with lit ports, a spinning
  screw trailing bubbles, and a lamp beam. The giant squid has a mottled pulsing mantle, huge eyes, sucker rows and arms
  that curl on their own beats; the serpent is one smooth undulating body with a webbed fin, horns and frills; the
  jellyfish are glowing pulsing bells with trailing threads. The fleet is glossy black with glowing seams: the Spire has
  a twisted tower, arching claws, hovering emitter rings and a crystal, a pendant emitter underneath and a lattice shield
  dome; every ship has a hover glow on the water. Salvos are energy bolts with a muzzle flash and water columns, the
  called square glows under a big "E6!"; a ping is a lattice shell of sound with rings at both depths, on both screens.
  Under the water: Snell's window overhead, god rays, sand ripples, reef clusters, a ribbed wreck with a fallen mast, the
  drowned city's obelisk and its glow, vents bubbling; rain and lightning in the storm band, fog banks drifting. Through
  the 🔭 viewport the deep goes dark and the lamps light what's close. The hologram has scanlines, a sweep, flicker and
  edge haze; each reading has a chip (strength, heading, ●●○ how sure) and a solid / dashed / dotted edge for where it
  could be. Name plates, reading chips and the sub's bearings share one placement pass (they step aside, with leader
  lines), tap targets are at least 44 px, and on phones the instruments are compact so the sea gets more of the screen.
  Seen creatures swim from their last sighting to the new one instead of jumping.

## Balance (node tests/sim.js 1400: all-bot games, 0 rule errors)

| Line-up | The sub's side wins | Turns | Subs sunk a game |
|---|---|---|---|
| The Hunt, 1 sub vs 1 commander | 54% | 8.7 | 0.42 |
| The Hunt, vs 2 commanders | 50% | 8.1 | 0.44 |
| The Hunt, vs 3 commanders | 53% | 8.2 | 0.42 |
| Two Subs co-op, vs 1 / 2 commanders | 51% / 52% | 8.3 / 8.0 | 1.1 |
| Two Subs duel, vs 1 / 2 commanders | 51% / 55% | 8.3 | 1.2 |

The Hunt by objective: secret card: harbour 57% (185 games), the sunken city 56% (39), raid 59% (76); harbour-only
setting 47% (150); raid-only setting 46% (150). Bot personalities, their side won: Bombardier 47%, Listener 46%,
Warden 52%, Ghost 51%, Raider 51%, Trickster 53%. A game has about 15 to 20 salvos, 6 deep charges, 4 pings, 3 probes,
2 rams (55 to 60% land), a monster bite a third of the time, and about 4 readings a turn. Run-to-run noise is about
±4 points on 200 games. Bots: the fleet reckons with a particle filter over
where a sub could be, rebuilt each turn from the fleet's view only (the south-edge start, every reading, every silent
buoy, pings, sightings, struck ships), plus an alarm that bombards a harbour or the city when something ripples next to
it. The sub plans from its own view: noise against the buoys it knows, threat from pings and splashes, its objective.

## The game explains itself
A guided first-game tour on the real board (9 steps for the Nautilus, 7 for the fleet; it starts by itself in your first
game on each side, waits for you to plot a course on "Try it now", and replays from ☰ or How to play), a **💡 line**
under the board with the most useful next move and its numbers (tap it to look there; ✕ or ☰ turns it off), hover / tap
/ long-press **cards** for every piece and square with **intents** for beasts and probes, **checklists** on every grey
button, **resource beats** (a float on the board, a toast, the gauge ticks, the log keeps it; then "while you planned"),
and **⚖ Compare** for the speeds and for each ship's actions. All of it comes from `help.js`, pure functions over one
seat's view. DESIGN.md section 11 has the list.

## Hidden information and online
- **Views**: `SD.alienView(st)` and `SD.subView(st, pid)` are all a screen or a bot ever gets (DESIGN.md, section 7).
- **The room never holds the sub.** The **referee** (the first person playing a sub, or the host when the subs are bots)
  keeps the whole sea in its own storage (`sd:sec:<code>`), runs every bot and resolves the turns; the room holds the
  fleet's view, the line-up and the turn's status. Every sub's orders go in first as a **seal** (`sha256(orders + salt)`);
  the fleet's orders wait on their own device until every sub has sealed, so nobody can react to anybody. A second sub
  on another device sends its orders **encrypted** to the referee and gets its view back encrypted (ECDH P-256 +
  AES-GCM, WebCrypto). The seed is sealed at the start. At the end the referee opens the seed and every sealed order; every
  screen replays the whole game from them and checks it gives exactly the readings it was shown ("Every turn checked ✓").
- Trade-offs: the game waits for the referee's device; the referee's device holds the sea (a determined person there
  could read it with developer tools); the fleet's view is public in the room, so a sub player with developer tools
  could read the readings. Bot personalities are only revealed at the end.
- One device: a curtain between sides; nothing of the sea is drawn behind it, and each side replays the turn it missed.

## Files
| File | What it does |
|---|---|
| `engine.js` | Rules, the resolver, the views, monsters, bots (sub planner; fleet particle filter). Pure JS, node and browser. |
| `render3d.js` | The sea in real 3D (WebGL 1, no libraries): diorama and hologram, models with vertex-shader animation (squid arms, the serpent, jellyfish, the screw, buoys bobbing, kelp swaying), effects, labels, the porthole, the replay. |
| `ui.js`, `index.html` | Setup, planning controls, the curtain, the online referee, pause/save/continue, results, the reveal, How to play, and the explain-itself screens (tour, 💡 line, cards, checklists, beats, Compare). |
| `help.js` | The game explains itself: advice, intents, cards, checklists, flows, the away summary, Compare and the tours, as pure functions over one seat's view (node and browser). |
| `sound.js` | Synthesized sounds: sonar ping, hull creak, the screw, alien hum and salvo, explosions, squid clicks, serpent groan. |
| `net.js`, `lobby.js`, `save.js`, `config.js` | The shared Game Shelf kit (prefix `sd`). |
| `DESIGN.md` | Rules, numbers, objectives, monsters, the information model. |
| `SHELF-ENTRY.md` | The games.js entry and README row. |

## Tests (static server on http://localhost:8800 serving /home/claude; browser tests: `NODE_PATH=$(npm root -g) node tests/<name>.js`)
- `node tests/rules.js`: 299 rule checks (orders, ripples and hearing, salvos, charges, cliffs, pings, rams, the shield,
  cables, the surprise turn, monsters, flares and shocks, every objective, sinking, the last turn, determinism).
- `node tests/sim.js 1400`: all-bot games in every line-up and objective setting, orders checked against both the
  view and the world, invariants each turn, a leak check on the fleet's view; balance by line-up, objective, personality.
- `node tests/peek.js 80`: no peeking: moving the hidden sub and monsters never changes the fleet's view or a fleet bot's
  orders (and a trap proxy proves bots only touch their view's fields); the same for the sub; **a monster's reading has
  exactly the fields, values and place in the list of the sub's** (no field separates them).
- `smoke.js` (desktop, phone portrait and landscape, both sides; tap targets; no page errors), `save-test.js` (pause holds
  everything, Save and quit, Continue, `?resume=1`, play to the end, the curtain after resuming), `pacing-test.js` (beats,
  own moves, tap, Skip, Fast replays, the sub's heard ships), `online-test.js` (two tabs: The Hunt with a person on each
  side plus a bot; the room never holds the sub; the fleet's orders wait for the seal; pause, refused move, Leave for now,
  rejoin from Continue, Resume; play to the end; both screens verify the sealed game; then Two Subs co-op across two
  tabs with the second sub encrypted), `shots.js` (staged scenes into `tests/shots/`; `--all` adds the landscape phone, `--prefix=review-after-` names the
  files), `cover.js` (cover.jpg).
- `node tests/explain.js`: the 💡 line in staged states for both sides; advice reads only the seat's view (hidden things
  changed in real games; every view deep-frozen); every checklist agrees with `SD.checkOrders` over 56 real bot games
  (about 35,000 checks); the flow beats' numbers, and over real games their totals end on the view's counters; intents
  that come true (a squid bites if you stay); the ping recharge matches the engine; the tours.
- `ux.js` (desktop and phone; serves the folder itself on a free port): the tour starts by itself, highlights each target
  without covering it, Back, "Try it now" waits for a real tap, Done, replays from ☰ and How to play, Skip ends it for
  good; the 💡 line flies to the squid and opens its card with its intent, ✕ and ☰ toggle it; a long press looks without
  acting; a grey Flank shows its checklist; ⚖ Compare; a battery beat (toast, float, the gauge ticks 4 → 5, the log);
  "while you planned"; the fleet's tour, a grey Ping, Compare and a probe beat (the stores tick 6 → 5); 44 px targets.
- For tests: `window.SD_TEST_SPEED` scales every beat; `window.__sd` is the UI state, `window.__sdTest` has `playBot()`.

**Watching.** Anyone with a room's code can watch, before or after it starts: Watch, beside Join on the online setup, or
`?room=CODE&watch=1`. They see the surface fleet's screen: never the submarine, its orders or its log until the game is over. The watcher's screen can change nothing in the room (only their name is added to it, so the
players are told), saves nothing and reports no result. `watch.js` is the same file in every game that has it;
`ui.js` calls `Watch.mount` and starts `onDoc` with `Watch.look`. Test: `../watch-tests/regress-watch-locked.js silent-deep`.
