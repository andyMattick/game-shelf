# Andy's Game Shelf: source

Everything behind https://game-shelf.mattick-family3.workers.dev/ (Cloudflare, deployed from this repo on every push to main).
The old Netlify site, https://peppy-snickerdoodle-9afb94.netlify.app/, is frozen at Dec 1, 2026 (its free deploy credits ran out).

| Folder | What it is |
|---|---|
| `game-shelf/` | The deployable site (what Cloudflare serves): the shelf page, accounts, turn alerts, and every game's built copy under `games/` |
| `games-src/<game>/` | Each game's working source, with its `tests/` (sims, rules, smoke, pacing, save, online) |
| `arcade-kit/` | The shared kit (`save.js`) and the briefs every game follows (save and continue, graphics, bot pacing) |
| `arcade-kit/ART.md` | Pictures for games (`art.js`): a game's `art/manifest.json` lists the pictures that have a file; everything else stays code-drawn (`?noart=1` turns pictures off) |
| `plans/` | Design plans for games not built yet (End of Track, Last Fleet) |
| `reports/` | The weekly games report (see `REPORT.md`) |

To update a game on the shelf: `cd game-shelf && sh tools/add-game.sh ../games-src/<game> <id> <prefix>`.

`game-shelf/config.js` holds the Supabase URL and the **publishable** key, which is public by design. Never commit the
`sb_secret` key.
