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

## Merging (owner, Dec 3, 2026: "approve the rules, keep rule 4")
Work goes on a branch and a pull request. These merge without asking the owner:
1. **A change the owner asked for** (a feature, a fix, a game) merges when the game's own tests pass (its `tests/`, and `pipeline/run-all.mjs` for the changed game) and the only red check is Cloudflare's **Workers Builds** branch build, which fails on every branch, even an unchanged copy of main (Dec 2, 2026). This lasts until that check is fixed; then a red check stops a merge again.
2. **Art only:** a change that only adds or replaces picture files in a game's `art/` folder and its `art/manifest.json` (`arcade-kit/ART.md`), when the game's art test and screenshots pass at phone and desktop size.
3. **Reports and docs only:** the weekly games report and other docs.

**Never covered:** the database, sign-in, money and pricing, `.github/`, `netlify.toml`, the rulebooks, secrets, anything sent or posted in the owner's name, and agent brief proposals. Those still wait for the owner, as above.
Merging to main deploys the shelf, so say in the pull request what goes live.
