# Neoterica

A 3D single-player game. You are a reclusive inventor with a glass tank on your lab bench. Inside lives the Neoterics, a tiny people who live a whole generation every cycle. Warn them of the crises your bench machines will send, watch them prepare, and sell what they invent. Lie to them if it pays. Keep the world outside from noticing. Or switch sides and play the Neoterics, with a giant inventor looming over the glass.

For grown-ups, written so a ten-year-old can follow it: every cost shows its amount, every icon has a popup, and a 💡 button says what to do next.

## How to play
- **Plan a crisis** with a machine on your bench (flood, frost, drought, blight, quakes, darkness, swarms, fog, fire, unrest, sickness: 63 kinds). Pick a district, how harsh, and when.
- **Tell them, or don't.** Fill in a ticker-tape message (tap the blanks for words) or write your own. A true warning lets them prepare and invent planned things; silence gives desperate leaps; a lie steers what they invent but can be caught.
- **Do it by hand** at the bench machine (turn the dial, crank, pull the lever).
- **End the cycle** and watch: they build defenses, the crisis plays out, blueprints slide out of the hatch.
- **Sell, keep or return** each blueprint. The **Market Board** (the chalkboard) shows prices, seasons, news and who is buying. Buyers remember how you treat them, and not all of them use inventions for good.
- **Six government agencies** watch your lab (👀). Leaks, deadly crises, sickness, big sales and spies raise their meters; paperwork, permits and quiet cycles calm them. At 100 they act.
- **They can turn on you**: a secret Shield, factions, sabotage. Parley, give back gifts, or crack down.
- Every game ends in one of 101 endings, with a rank, a Legacy grade (S to F) and optional Ambitions. Found endings fill the Endings Book.

Modes: an endless tank (with a Final Era), a campaign of seven habitats, and **The Tank** (play the Neoterics: endless or a four-tank campaign).

Controls: tap or click everything; drag to turn the camera, pinch or wheel to zoom. Keyboard: 1–5 cards, Shift+1–6 districts, S send, E end cycle, Enter answer, Esc menu, M market, W watching, H hint, P pause.

## Design plan
- **Look:** a warm, glowing miniature world under glass on a dark lab bench, rich and detailed up close. Six district lands with their own shapes and colours, a living crowd that shows what they are doing (farming, building defenses, digging the secret Shield), and a lab around it (lamp, ticker machine, machines, graveyard, chalkboard, door and window). Dark panels with light text; cream cards with dark ink; big touch targets (44 px).
- **Feel:** show, don't tell. Crises play out on the land and leave scars; you perform each crisis at the machine; the tape types out; leaks need a quick cleanup by hand; raids are a scramble.
- **Clarity:** the 📘 card says exactly what will happen before you commit; the report starts with "What just happened"; the 💡 hint says what to do next.
- **Fairness:** seeded rules; 4,000+ all-bot games with no rule errors (`tests/monte2.js`); every catalog entry forced once (`tests/sweep.js`).

## Files
- `index.html` loads `config.js` first, then `js/vendor/babylon.js` (Babylon.js 7.54.3, Apache-2.0, see `licenses/`), the data catalog (`js/catalog/*.js`), the rules (`js/sim.js`, `js/tank.js`, `js/outside.js`, `js/events.js`, `js/lineage.js`, `js/endings.js`), the screens, the shared `save.js`, and `js/shelf.js` (the shelf hooks).
- Saves stay in this device's `localStorage` (`neo_*` keys, plus the shelf's `arcade:save:neo` marker). Nothing is sent anywhere and nothing is loaded from other sites.

## Tests (not copied onto the shelf)
`node tests/sweep.js`, `node tests/monte2.js 1`, and Playwright: `tests/play.py`, `tests/hands.py`, `tests/outside.py`, `tests/shelf.py`.
