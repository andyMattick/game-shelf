# CryoNation (next)

A game by **Jeremy Mattick**.

Colonists wake slowly from cryo on a hostile planet. The AI that runs the ship is the only thing they know. Four
factions follow its orders to survive and to win power over the colony. You lead one; three bots lead the others.

This is the redesign, built beside the current shelf game (`games-src/cryonation`, untouched). It is not on the shelf.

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

## Files

```
data.js     every number and line: factions, tracks, resources, Czars, 28 missions, 22 buildings, attacks, the guide
engine.js   the rules: pure, seeded, deterministic, DOM-free. CX.newGame / CX.apply / CX.choices
bots.js     the bots (pure; read only what their seat may know)
map.js      the planet from above, painted in code, and the walking people (from the old game's colony-map.js)
ui.js       the screen: map, panel, captions, dice at the site, speed, the guided round, saving
api.js      GAME_API for a port or a test; tools/load.cjs loads the engine into Node
save.js, sound.js, net.js, config.js   shared shelf pieces (copied)
```

## Tests

| Command | What |
|---|---|
| `node tests/rules.js` | same seed same game, apply never mutates, saves resume exactly, refusals |
| `node tests/sim.js 300 --strict` | 300 bot games: win share per faction, resources, Aether, deaths, shortages |
| `NODE_PATH=$(npm root -g) node tests/play.js <outdir> phone,desk <faction>` | plays a whole game in Chrome by tapping; fails on any console error; screenshots |

Design calls and open questions: `DECISIONS.md`.
