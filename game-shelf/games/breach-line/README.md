# Breach Line

Giant bugs crawl **out** of a glowing rift in an ocean trench, ring by ring, toward a sea wall and six coastal cities.
Hold the line with cards and three giant mechs, beat the bosses, and dive into the rift to kill the Hive Mother in her
cavern. Co-operative for 1 to 4 defenders against the Hive (a bot with a secret personality, or a person), on one
device or online by room code. Our own design: a reverse Castle Panic crossed with giant monsters vs giant mechs (the
full rules are in **DESIGN.md**). All names (Breach Line, Anvil, Kestrel, Lantern, the bugs, the bosses, Nhal-Varu the
Hive Mother, the cities) are original.

## How a game goes
- **Waves:** each Hive turn the bugs move a ring outward, then the Hive plays its quota of cards: hatchlings come up in
  the Deep of the sectors it picks, or events surge the tide. Defenders hit bugs with cards by **colour and ring** (Red
  Railgun: a red bug in the Shelf) and give each mech one order a turn (step, brawl, missiles, dive). A mech standing
  in a bug's space blocks it. From the Shallows bugs smash the wall, then the city behind it.
- **Bosses:** once a tide the rift flares, "Boss coming". It rises next Hive turn with an escort, stronger for every
  4 small bugs on the board. While it's up the small bugs guard it, shielding it from cards: mechs have to go in.
- **Raids:** each boss killed opens the rift for one raid. A mech in the Deep or Trench dives into the hive cavern:
  each round she picks a defence in secret, the mech strikes a claw, guard, heart or core (with an optional card),
  then **greed or go**: another round, or shoot back up before the way out closes. Her damage stays; three phases.
- **Win:** kill her core. **Lose:** all six cities fall (each takes two hits).
- **Mechs level up** from damage, kills and raids and pick new gear each level (chain sword, missile pods, energy
  shield, grapple cable, cryo cannon, repair drones, overcharge core, thrusters, plating); the 3D mech wears it.
- **The Hive evolves** as its bugs die and as the Mother changes phase (Swift Legs, Acid Blood, Wall Gnawers...), and
  earns a retaliation swarm for every raid.

## Modes
- **Defend** (one device): you plus up to 3 teammates (people on this device or bots) against the Hive bot.
  Open hands, like the classic, so there's no curtain. Easy, Normal or Hard.
- **Be the Hive** (one device): you choose what crawls out and where, place the bosses, pick the Mother's defences
  during raids and spend retaliations, against 1 to 4 defender bots.
- **Online** (room code, `net.js`/`lobby.js`): 1 to 4 defender seats (people or bots) and one Hive seat (a person who
  taps "Be the Hive", or the bot). The host's device runs the bots.

## Files
- `engine.js`: every rule (pure JS, runs in node). Plain JSON state, seeded mulberry32 RNG stored in the state, so a
  game replays from its seed and actions. `legal()`, `check()`, `apply()`, `actor()`, `view()`.
- `bots.js`: the Hive bot (5 personalities) and defender bots (4). They only see `BL.view(state, seat)`.
- `render3d.js`: the board in real 3D (hand-written WebGL 1): the rift, the terraced rings under translucent water,
  the sea wall in six coloured sections, six lit cities with docks, every bug and boss, the mechs with their gear and
  damage states, stencil shadows, the hive cavern for raids, a 2D layer for labels, health bars and particles, and the
  replay of every event step by step. `render2d.js`: a flat fallback when there's no WebGL.
- `help.js`: the game explains itself (the intents, the 💡 advice, status lines, checklists, "while you were away",
  the tour), pure functions over one seat's view, shared by the UI and `tests/explain.js`.
- `ui.js`, `index.html`: setup, rooms, the layout, the dock (hand, mech orders, raids, the Hive's hand), the info
  cards and the bugs' intents, the tour and the advice line, pause/save, results.
  `sound.js`: synthesised sound. `save.js`, `net.js`, `lobby.js`: the shelf kit. `config.js`: prefix `bl`.
- `tests/`: see below. For browser tests `window.BL_TEST_SPEED` (e.g. 0.1) speeds every animation up and
  `window.__bl` exposes the UI state.

## Visual style
Night over a dark ocean, lit from below by the violet rift; caustics ripple over the sea floor. Sector colours (red,
green, blue) glow along the inside of the wall and tint the sea floor; ring lines and buoys mark the spaces. Bugs are
glossy segmented chitin on jointed legs, with mandibles, glowing eyes, seams and sacs, and they are alive: the shader
walks their legs, clacks their jaws, breathes their bellies, beats their wings and pulses their sacs (one merged mesh
per creature, so one draw call). Each kind has its own silhouette: three-bug crawler swarms, winged dartwings,
tall spitters with an acid sac and nozzle neck, blisters swelling with pustules, tumblers that curl into an armoured
ball and roll, spiked razorbacks, domed horned ironshells. Bosses are kaiju, about twice a mech's height and each
its own creature (Skarn's glowing egg sac with hatchlings riding it, Vorrak's fin crest and hammer claws, Old
Ironjaw's armoured plates and crushing jaw, Mirevenom's scorpion tail, Hollowwing's eye-spotted wings, Queen
Ssareth's scythes and crown); "+N power" shows as glowing plates on its back and a fire ring. Mechs are articulated
(knees, elbows, a walk cycle, a wind-up punch with a body twist, kneeling when disabled, a flickering visor and smoke
when hurt) with real silhouettes: Anvil the heavy brawler (pauldrons, hazard stripes, giant fists, exhausts),
Kestrel the striker (reverse-jointed legs, fins, V visor), Lantern the artillery (shoulder arc lamp, reactor coils);
gear is bolted on where it belongs. The sea wall has a battered face, buttresses, rip-rap and walkway lamps; it falls
to jagged stubs with rebar. Cities have setback towers, beacons and lit windows that go dark; harbours have cranes and
bobbing boats. The cavern is a fogged flesh dome with stalactites, bioluminescent veins and drips; Nhal-Varu is a
ribbed alien queen with a breathing egg sac, a brood heart visible between her ribs, chest armour that cracks open on
her burning core in phase 3, and three segmented scythe claws with glowing weak points. A dive plunges through a
spinning vortex; the rise streaks up and bursts out of the rift in a geyser with shock rings.

Labels: name plates (mechs, bosses, the Mother's parts, cities) go through one placement pass, so they never pile up:
most important first, nudged clear of each other and of the screen's overlays, with a leader line back to the piece
when moved; tap areas are at least 44 px. Small bugs show only a health bar, hidden when zoomed out unless hurt. In a
crowded space identical small bugs stand as one counted swarm with a ×N badge. Big announcements go to the banner,
never over a creature.

Layout (Andy, Nov 30: "the board is way too small"): the board gets the screen. Wide screens (desktop, laptop, a tablet
on its side) and phones on their side put the dock (the mech strip, the hint, the hand, the orders) in a column at the
right, where it costs the round board nothing; tall screens (a tablet upright, a phone) put a compact dock at the
bottom and the mech strip along the top of the board. The harbour radio is a drawer (📻, or tap the one-line ticker in
the top strip). The home view is tight on the sea wall (the rift, all six sectors and every wall section in view, the
cities at the edges) and a little lower; the camera fits it into the area the mech strip and the camera rail leave free
(a lens shift keeps taps exact). The share of the window the board gets, from `tests/sizes.js` (the whole board out to
the cities / the sea inside the wall):

| screen | before | now |
|---|---|---|
| desktop 1280x800 | 21% / 12% | 55% / 34% |
| desktop 1920x1080 | 26% / 14% | 54% / 32% |
| laptop 1366x768 | 18% / 10% | 51% / 30% |
| tablet 1024x768 | 24% / 14% | 43% / 25% |
| tablet 768x1024 | 25% / 14% | 54% / 33% |
| phone 390x844 | 24% / 14% | 33% / 20% |
| phone 844x390 | 16% / 9% | 36% / 22% |

Intents (Andy: "when the bad guys come, can I get some details about what they are trying to do"): an arrow on the
water shows where each bug goes next Hive turn (pink for an escort guarding its boss, dashed for a flyer), a red arrow
and icon for a bug that will smash a wall (💥) or a city (🔥), orange for one that claws (⚔) or explodes on (💣) a
mech, green for a spit (💧); ❄ frozen, 🛡 guarding. Walls and cities that will be hit next Hive turn pulse red, a broken
wall glows and smokes, a city hit once burns. 👁 on the camera rail turns the markers off. Hover a bug, boss, mech, wall
or city (or tap it on touch, or long-press to look without acting; a tap elsewhere closes it) for its card: name and
type, health and claw, ring and sector, its ability in plain words, which cards can reach it, and "Next Hive turn:" what
it will do; bosses add their +N power and where they're heading; mechs their armour, XP, gear, what their order can do
and which bugs will hurt them; walls and cities their state and which bugs threaten them. The intents are the engine's
own Hive move (`BL.apply` of an end turn) run on a copy of what the defenders can see (`BL.view`, with the Hive's hand,
deck and secret choices blanked): the start-of-turn move never depends on a hidden card, so it's exact unless the
defenders change things first or a Hive card moves a bug later in that turn. 🎥 follows the action: it zooms in on the
hottest spot (a boss, a wall or city about to be hit, a mech about to be hurt) and every beat after pulls the camera
in close; 🎯 goes back to the home view.

## The game explains itself
A guided first-game tour (9 coach cards on the real board, one waits for you to play a card), a 💡 advice line under
the hint with the most useful next move and its numbers (tap it to look there), checklists on blocked actions (a dim
card, the grey Dive button), resource beats ("+2 XP" over the mech, a toast with the total, the chip's XP bar, the
radio), "While you were away" after the others' turns, and greed or go as two choices with their numbers. `help.js`
does the thinking from the seat's own view (`BL.view`); DESIGN.md "How it explains itself" has the list.

## Controls
Drag to turn, pinch or scroll to zoom, two fingers or right-drag to pan; 🎯 resets the view, 🎥 follows the action,
👁 shows or hides what the bugs will do next. Hover a piece (tap or long-press on touch) for its card. Tap a card, then
its target (a glowing bug, a lit space, a wall marker). Tap a mech (on the board or its chip in the mech strip) for its
orders. 📻 opens the harbour radio. Other players' moves play step by step; tap to skip a step, **Skip ▸▸** for the rest, or turn on **Fast bots**
in the menu.

## Tests
Run from this folder (`NODE_PATH=$(npm root -g)` for the browser ones; static server on :8800).
- `node tests/rules.js`: 142 rules checks (deck counts, every card, every bug and boss ability, mech actions, raids
  and phases, the Hive's quota/boss/evolution rules, endings, determinism, legal() vs check()).
- `node tests/sim.js [games] [easy|normal|hard]`: all-bot games across 1-4 defenders and all personalities, with
  invariants checked after every action. In an all-bot game "co-op vs Hive bot", "defender bots vs a Hive player" and
  "players vs a Hive player" are the same computation (a bot stands in for each person), so one sim covers all modes.
- `node tests/nopeek.js`: bots' choices never change when what they can't see is scrambled (9,000+ decisions).
- `tests/smoke.js` (desktop and phone): card play, mech orders, a raid, the Hive's turn, by tapping; no page errors.
- `tests/pacing-test.js`: bots are watchable (pick beats of at least 0.8 s, none for your own moves, pause, Skip,
  Fast bots). `tests/save.js`: pause, save, Continue, play to the end, ?resume=1. `tests/online.js`: two tabs, a
  human Hive, pause/leave/rejoin/resume, the same beats on both screens, play to the end.
- `tests/fallback.js`: with WebGL off, the flat 2D board still plays.
- `tests/hover.js [shots]`: hovering (mouse) or tapping (touch) a crawler, a swarm, a spitter, a curled tumbler, a
  blister, a dartwing, a razorback, a boss and its escorts, a mech, a wall and a city shows the right card and the right
  "next Hive turn" intent; a long press shows a card without acting; a tap elsewhere closes it; a selected card still
  plays on its target; 👁 and 🎥 work and 🎯 goes home. With `shots`: `tests/shots/hover-*.jpg`.
- `node tests/explain.js`: the 💡 advice in staged states (walls, cities, mechs, the rift, bosses, raids, the Hive's
  seat), advice never changes when hidden things are shuffled, the Dive and card checklists agree with `BL.check` in
  every state of 52 bot games, the XP / repair / rift events carry the right numbers, "while you were away", the tour.
- `tests/ux.js [desktop|phone|both]`: the tour starts by itself in a first game and highlights each target without
  covering it, "Try it now" waits for a real play, Skip ends it for good, it replays from ☰ and How to play; the 💡 line
  and its toggle; a dim card and the Dive button explain themselves; the XP beat (toast, chip counter, radio) and the
  rift opening; "While you were away"; greed or go; 44 px targets; no page errors. Screenshots `tests/shots/ux-*.jpg`.
  (Under browser automation the tour stays off unless a test sets `bl:tour` to "", so the other tests are unchanged.)
- `tests/sizes.js [tag] [sizes]`: the same moment at desktop, laptop, tablet and phone sizes, a screenshot of each
  (`tests/shots/size-<tag>-*.jpg`) and the share of the window the board gets.
- `tests/shots.js [desktop|phone]`: screenshots of the key moments into `tests/shots/`. `tests/make-cover.js`: cover.jpg.

## Balance (all-bot sims)
`node tests/sim.js` (all-bot games, every personality, 1-4 defenders, invariants checked after every action, 0 rule
errors in 1,200 games):

| difficulty | defenders win | 1 / 2 / 3 / 4 defenders | raids a game | Mother killed | defender turns |
|---|---|---|---|---|---|
| Easy (300 games) | 78% | 84 / 72 / 73 / 81% | 3.6 | 78% | about 29 |
| **Normal** (600 games) | **51%** | 52 / 50 / 46 / 54% | 2.9 | 51% | about 30 |
| Hard (300 games) | 30% | 32 / 31 / 31 / 25% | 2.2 | 30% | about 27 |

Normal: about 1.3 rounds a raid (the bots come back up early more often than not), 4% of raids end with the diver
dragged out wrecked, 12 damage to the Mother a game, 5 bosses killed, 4 cities lost, 8 mech levels (of 9) and 4 Hive
evolutions; half the games end with the Mother dead, half with the coast lost. Hive personalities (the Hive's win rate
at Normal): The Hunter 74%, The Siege 54%, The Brood 54%, The Tide 36%, The Swarm 29%. The per-count numbers swing a
few points between runs of this size.

**Dec 6, 2026: the Hunter and the Swarm evened out** (Andy: "weaken the hunter, strengthen swarm"). What decides a Hive
personality most is the order it evolves in: Acid and Chitin early are strong, Swift first is weak. The Swarm now evolves
Acid and Chitin first, then its swift, clever brood (`swarm.evo` in `bots.js`). The Hunter evolves Mind first, then Acid
and Venom, and leans on the mechs less (`mech` 0.2 → 0, its claw-target bonus 0.6 → 0.2). The Hive's win rate at Normal,
800 games: the Hunter **50%** (was 71% in that week's run), the Swarm **54%** (was 24%), the Brood 58%, the Siege 55%,
the Tide 32%; defenders 50.5% overall. Easy (300): defenders 77%. Hard (300): defenders 23% (the unchanged game: 28% in
250 games that day), because the Swarm is no longer the easy Hive there (45% → 82%). The Tide is now the weakest Hive.

**Watching.** Anyone with a room's code can watch, before or after it starts: Watch, beside Join on the online setup, or
`?room=CODE&watch=1`. They see one player's screen, with every secret taken out until the game is over, and can switch player. The watcher's screen can change nothing in the room (only their name is added to it, so the
players are told), saves nothing and reports no result. `watch.js` is the same file in every game that has it;
`ui.js` calls `Watch.mount` and starts `onDoc` with `Watch.look`. Test: `../watch-tests/regress-watch.js breach-line`.
