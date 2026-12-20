# Chicken Math

One player against 2 or 3 bot farms. Raise chickens season by season (Spring, Summer, Fall, Winter) for 2, 3 or 4
years: look after the flocks at Home, buy what you need at the Market, Sell eggs, birds and processed chickens to pay
for feed and repairs, and win ribbons for your animals at the county fair. Money is always tight. The farm worth the
most at the end wins (cash plus what the birds, eggs and meat would fetch).

From the family's board game notes. Every judgement call made turning the notes into a screen game is in
`DECISIONS.md`, with the open questions at the end.

- Open `index.html` from any static server. No build step, no libraries, no image files: every picture is SVG drawn in
  `draw.js`. Works on a phone held upright and on a desktop.
- Saves after every move (`save.js` from the arcade kit); `?resume=1` reopens the saved game. Pause, Save and quit,
  End this game.
- Posts `arcade:result` when a game ends (GAME-CONTRACT rule 5). Shows a back link when it sits under `/games/`.
- Not on the shelf yet (no `game-shelf/` changes). Suggested id `chicken-math`, prefix `cm`.

## Files

| File | What it is |
|---|---|
| `engine.js` | The rules (`CM`): pure and deterministic, plain JSON state with its own seeded dice (`st.rng`), `apply(st, pid, action)` returns a new state, `check` says why an action is not allowed. All numbers are in the tables at the top. |
| `bots.js` | The rival farmers (`CMBot.act`): three hidden styles (grower, guard, showman). They never read the dice to come or the fair's secret categories. |
| `api.js` | The standard engine API for the pipeline checks and a Unity/C# port. |
| `draw.js` | SVG art: hens, roosters, chicks, mother and broody hens, coops that show their improvements, the pasture, brooder, incubator, six predators, dice, ribbons. |
| `ui.js`, `ui.css`, `index.html` | The screen: Home, Market, Sell, Fair and Rivals tabs; rival turns and the season's news played back one step at a time (Skip, Fast bots in the menu); a first-game tour, a 💡 advice line, How to play. |
| `save.js`, `net.js`, `lobby.js`, `config.js` | The arcade kit, unchanged (there is no online play; `lobby.js` is carried for the kit check and not loaded). |

## Tests

Node for the first two; the rest need Playwright and a static server at the repo root (`python3 -m http.server 8812`),
with `NODE_PATH=$(npm root -g)`.

```bash
node tests/sim.js 1000 3        # 1,000 all-bot games: rule errors, stalls, money and flock sizes, wins by style
node tests/nopeek.js 100        # bots choose the same with the fair's secrets, rivals' styles and future dice changed
node tests/smoke.js 8 /tmp/cm   # plays 2-year games by tapping, phone and desktop, to the end screen; screenshots
node tests/save-test.js         # Save and quit / Continue, and reopening with ?resume=1 after the page never unloaded
node tests/pacing-test.js       # rival turns shown step by step at about a second a beat; Skip; Fast bots
node tests/explain.js           # tour, advice, How to play, reasons on blocked buttons, predator cards, checklist
node ../../pipeline/checks/run-all.mjs .   # the pipeline gates
```

## Balance (Dec 20, 2026, 3-year games, 2 to 4 farms)

1,000 all-bot games: no rule errors or stalls. Every farm starts with $120 and 11 birds. Careful bot farms end worth
about $370 to $460 on average; a test "careless" farmer (no cleaning, heaters or repairs, buys chicks on hope) ends
worth about $80, below where it started, and 1 in 6 end broke. Careful farms still start about 1 season in 10 (grower)
to 1 in 3 (showman) short of next season's feed plus $10, so the pressure to sell is real. Most birds on any farm in
1,000 games: about 100. See `DECISIONS.md` for the numbers behind it.
