# Andy's Game Shelf: source

Everything behind https://peppy-snickerdoodle-9afb94.netlify.app/.

| Folder | What it is |
|---|---|
| `game-shelf/` | The deployable site (what goes to Netlify): the shelf page, accounts, turn alerts, and every game's built copy under `games/` |
| `games-src/<game>/` | Each game's working source, with its `tests/` (sims, rules, smoke, pacing, save, online) |
| `arcade-kit/` | The shared kit (`save.js`) and the briefs every game follows (save and continue, graphics, bot pacing) |
| `plans/` | Design plans for games not built yet (End of Track, Last Fleet) |
| `reports/` | The weekly games report (see `REPORT.md`) |

To update a game on the shelf: `cd game-shelf && sh tools/add-game.sh ../games-src/<game> <id> <prefix>`.

`game-shelf/config.js` holds the Supabase URL and the **publishable** key, which is public by design. Never commit the
`sb_secret` key.
