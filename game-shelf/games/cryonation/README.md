# CryoNation

A game by **Jeremy Mattick**.

Colonists wake slowly from cryo on a hostile planet. The AI that runs the ship is the only thing they know. Four
factions follow its orders to survive and to win power over the colony. You lead one; three bots lead the others.

This is the redesign. It replaced the first CryoNation on the shelf on Dec 20, 2026; its source is `games-src/cryonation-next`.

## Play

Serve `games-src/` and open the game:

```
cd games-src && python3 -m http.server 8822
# then open http://localhost:8822/cryonation-next/index.html   (options: ?seed=N, ?resume=1)
```

Pick a faction on the title. The first game has a guided first round. Phone first (390 px portrait), works on
desktop; every tap target is 44 px or more. Saves after every decision (Continue on the title).

## The game in short (step 1: the core colony)

- **Factions and tracks.** Zenith (AI Favor), Dusk (Relics), Verdant (Planet), Forge (Steel). Every faction has a marker
  on all four tracks. Score = your own track counted twice + the other three. Highest after 12 rounds wins.
- **A round:** pods open (AI Favor sets the pace) · six missions posted (one per faction, one in the Hole, one on the
  surface) · the AI names two it wants, the AI Systems Admin announces one · the President backs one · the Pit Boss
  picks up to four to attempt · every faction secretly sends people · dice at each site (each person d6 + skill + 1 if
  their specialty helps + 1 if a Master; a hazard die decides accidents, soldiers lower it) · rewards (stashes first,
  then the pot) · the President builds and gives the building to a faction (the Resource Czar can block it) · the Food
  Czar may share food · the planet: buildings run if someone stayed home for them, the colony burns O₂, food and
  power, shortages are pinned on a faction by the Energy or Food Czar, and each 8 Aether brings a planet strike that
  the Planet Rep aims.
- **Czars:** President, AI Systems Admin, Pit Boss, Food, Energy, Resource, Planet Rep, with the user's
  who-can't-hold-it rules by track standing (see `data.js`).

## Step 2: the AI's orders and hidden colonists

- Every round the AI sends each seated Czar a **private order**: Obey, Change it, or Defy. The colony only hears what
  the Czar announces. After the order plays out, the Czar's faction learns what the AI really wanted.
- Defy and the AI turns on your faction: first it goes **Silent** (no supplies, no warnings, no wake-ups), then
  **Hostile** (worst missions, lying forecasts, the Hole turns on your crews). Obeying eases it a step.
- Every colonist has a **hidden trait** (Steady, Doubter, Devout, Hoarder, Coward, Old Memory) and a **hidden loyalty**;
  both show only when they act.

## Step 3: ruins, survivors, Suspicion and the endings

- Missions on the surface and in the Hole **turn things up**: wrecked landers, a dead farm dome, graves in work suits,
  strange alloys, empty pod bays, bones, pod logs with the AI's mark. The Czar who sees a find first shares it with the
  colony, sells it to Dusk, or buries it.
- Crews sometimes meet **survivors** of earlier transports (a hermit, a small band, a wild settlement): bring them home,
  talk and trade, fight, or leave them. The AI then orders its Czars to quarantine them, clear them out, or write them off.
- **Suspicion** rises with every shared find, every survivor who talks, every forecast that lied, every order that cost
  lives, and every Czar who exposes an order; it falls when the AI's missions pay off. When it fills: **the Reckoning**.
  Every loyalty comes out, every record is read, the AI is shut down, and the round decides the ending: by round 4,
  **Peace with the planet**; by round 8, **the Uprising**; after that, **Too Late**. If it never fills, **the Next Ruin**:
  only a still-loyal Zenith wins.

## Files

```
data.js     every number and line: factions, tracks, resources, Czars, 28 missions, 22 buildings, attacks, orders, quirks,
            finds, survivors, Suspicion, endings, the guide
engine.js   the rules: pure, seeded, deterministic, DOM-free. CX.newGame / CX.apply / CX.choices
bots.js     the bots (pure; read only what their seat may know)
map.js      the planet from above, painted in code, and the walking people (from the old game's colony-map.js)
ui.js       the screen: map, panel, captions, dice at the site, speed, the guided round, saving
secrets.js  step 2: the AI's private orders, escalation, hidden traits and loyalties (engine hooks)
ui-ai.js    step 2 screens: the order card, the AI's mood, what the AI wanted
ruins.js    step 3: finds, survivors, Suspicion, the Reckoning and the endings (engine hooks)
ui-ruins.js step 3 screens: the find and survivor cards, the Suspicion meter, the Reckoning, the ending
api.js      GAME_API for a port or a test; tools/load.cjs loads the engine into Node
save.js, sound.js, net.js, config.js   shared shelf pieces (copied)
```

## Tests

| Command | What |
|---|---|
| `node tests/rules.js` | same seed same game, apply never mutates, saves resume exactly, refusals |
| `node tests/sim.js 500 --strict` | 500 bot games: win share per faction, endings, Suspicion, finds, resources, Aether, deaths, shortages |
| `NODE_PATH=$(npm root -g) node tests/play.js <outdir> phone,desk <faction>` | plays a whole game in Chrome by tapping; fails on any console error; screenshots |
| `NODE_PATH=$(npm root -g) node tests/peek.js <outdir>` | shows the rarer screens (find, meeting, exposed order, the Reckoning, endings) on phone and desktop; fails on any console error |

`CX_SEEK=1` makes `play.js` expose every order, share every find and bring survivors home, to reach the Reckoning.

Design calls and open questions: `DECISIONS.md`.
