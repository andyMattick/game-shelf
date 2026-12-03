# Steam readiness checklist

Last researched: **2026-10-27**. Rules below come from Valve's Steamworks docs and recent 2026 guides (sources at the bottom). Valve changes these, so re-read the live Steamworks checklist on your app's landing page before you submit; it is the final authority.

Legend: ✅ done in this repo · 🔧 in repo, you must configure/replace · 🧑 you must do (account, art, legal) · ⚠️ known gap

## 1. Business and account (all 🧑)

| Step | What Valve / guides say | Notes |
|---|---|---|
| Steamworks partner account | Sign up; identity, tax and bank verification | Verification takes days; start first. Third-party guides say 2-7 business days; a DUNS number (if you're a company) can add weeks. |
| Steam Direct app fee | **$100 per app**, recoupable after the app earns $1,000 in revenue | Pay when you create the app. You get an App ID. |
| Waiting period | Valve's Steam Direct page states a **30-day wait** between paying the fee and release; some guides quote 21 days for early titles | Plan for 30; confirm in Steamworks. The clock starts when you pay, so pay early (the title can still be renamed). |
| Revenue share | Steam takes 30% (guides: dropping to 25% / 20% at higher revenue tiers) | Confirm the current tiers in your partner agreement. |

## 2. Store presence checklist (Valve reviews this)

Valve's rule: everything in "Store Presence" must be complete, then you click **Mark as ready for review**. After approval the page goes **Coming Soon**, and it must stay public for **at least 2 weeks** before release.

| Requirement | Status | Where |
|---|---|---|
| Title, short + long description | 🧑 draft ready | `steam/store_page_draft.md`. Do not use "Two Point" or other studios' names. |
| Capsule + library art at exact sizes | 🧑 | Header 920×430, Small 462×174, Main 1232×706, Vertical 748×896, Library capsule 600×900, Library header 920×430, Library hero 3840×1240 (art only, no text), Library logo 1280 wide / 720 tall transparent PNG. Validate with `npm run check:assets` (drop files in `steam/assets/`). |
| 5+ screenshots | 🧑 | 1920×1080, real gameplay. Run the game fullscreen and capture. |
| **Trailer** | 🧑 | Valve's quick-start doc says trailers are required to release. Record gameplay; no trailer = no release. |
| Tags, genres, supported languages | 🧑 | Suggested tags in the draft. English only today. |
| System requirements | 🧑 | Draft in the draft file; measure on a real low-end PC. |
| Content Survey (maturity) | 🧑 | The game has no violence, language or gambling. Answer honestly in the survey. |
| **Generative AI disclosure** | 🧑 | Part of the Content Survey. Since Valve's Jan 2026 rewrite, only AI-generated content that **players see or that is generated live** (including marketing assets) needs disclosure; AI coding assistants do not. Currently nothing in the shipped game is AI-generated. See draft file for the exact reasoning, and decide before commissioning art. |
| Price | 🧑 | Valve reviews the proposed price. |
| Release date | 🧑 | Leave "Coming Soon" until the build is approved. |

## 3. Build / game checklist (Valve runs the build)

Valve's own words: they "run your game, look at your store page, and check that it is configured correctly and running as expected and not doing anything harmful." Store page and build are reviewed separately (typically 1-5 business days each in guides; submit ~7 business days ahead).

| Requirement | Status | Where |
|---|---|---|
| Playable, stable build that starts cleanly | ✅ | `npm start`. Headless tests: `npm test` (sim soak of 30 days, 20-day UI run at 4× speed with 0 errors). |
| Steam-launchable depot | 🔧 | `npm run dist:win` produces `dist/win-unpacked/`; `steam/app_build.vdf` is the SteamPipe template. Fill in App ID + Depot ID, upload with `steamcmd +run_app_build`. |
| App ID in game | 🔧 | `steam_appid.txt` currently holds **480 (Valve's "Spacewar" test app)**. For local Steam testing only. Replace with your real App ID; never ship 480. Keep it inside the packaged app (not a loose file in the depot root). |
| Runs without Steam gracefully | ✅ | `main.js` catches a missing Steam client and still runs. |
| Cloud saves | 🔧 | Saves are atomic JSON files in `%APPDATA%/PinwheelFunCenter/saves/`: `pinwheel_save_v1.json` (autosave, written every day) plus three manual slots `pinwheel_save_slot1..3.json` (Save As / Load Game). In Steamworks enable **Auto-Cloud**: root `WinAppDataRoaming`, subdirectory `PinwheelFunCenter/saves`, pattern `*.json`. |
| Achievements | 🔧 | 33 achievements wired in code (`Platform.unlockAchievement`). Create them in Steamworks using `steam/achievements.json` (API names must match exactly; needs 256×256 icons). |
| Steam Overlay | 🔧 | `main.js` calls `electronEnableSteamOverlay()` (steamworks.js). Test it with Shift+Tab when launched through Steam. |
| Pauses when focus is lost | ✅ | Prevents losing progress when the overlay or alt-tab appears. |
| Settings: volume, fullscreen | ✅ | Pause menu → Settings. |
| No network calls, no telemetry | ✅ | CSP is `default-src 'self'`; the game loads no remote code or fonts. |
| Save slots, key rebinding, accessibility | 🔧 | 3 manual slots + autosave, rebindable keys (Settings > Controls), colour-blind palette, larger text, reduce motion. Implemented and covered by the headless tests; never tried with a real controller-less Steam Deck or screen reader. |
| Safe saves | ✅ | Write to temp file then rename; save versioned (`v: 1`). |
| Quit works | ✅ | Menu → Quit to Desktop. |

## 4. Honest gaps (⚠️) before a real release

- ⚠️ **Electron wrapper is untested.** The sandbox I built this in cannot download npm packages, so `main.js`, `preload.js`, `electron-builder` packaging and `steamworks.js` calls have **not been run**. The game logic (scoring, simulation, UI logic and drawing code) **was** run headlessly with passing tests. Run `npm install && npm start` first and check the Steam calls: `steamworks.js` API names (`achievement.activate`, rich presence) vary by version.
- ✅ **Viewed in a real browser (Dec 2, 2026).** Chrome screenshots of every key screen at 1280x800, 1920x1080, phone 390x844 and 844x390 (`tests/shots.js`, `tests/shots/`). Fixed: phones showed no floor at all (now a compact layout with a Build/Goals dock, touch pan and pinch), overlapping "Locked" labels, cramped campaign/modes/staff rows, an empty Top 10 board, a wall-of-rules first screen. The Electron build's file list was missing `ui.css` (the whole clay UI); fixed in `package.json`.
- ⚠️ **Still to look at on real hardware:** Steam Deck (1280x800 with a pad), a real phone or tablet (touch was tested in Chrome's touch emulation only), and frame rate on a low-end PC.
- ⚠️ **Placeholder art/audio.** Everything is drawn with code and synthesized beeps. Fine for proof of concept; real capsule art, a trailer and music are what move wishlists.
- ⚠️ **No controller UI, no key remapping, English only.** Mouse game; Steam Input's default desktop config will map a controller to mouse, but do not tick "controller support" in the store page.
- ⚠️ **Rich Presence** needs a localization token in Steamworks (`#Status`) to display; optional.
- ⚠️ **Windows only tested in theory.** macOS needs signing/notarization; skip until Windows ships.
- 🔧 **Campaign length and tuning (Dec 2026):** 18 maps in 5 chapters (Roller Revival added to chapter 4). Every map is now played to the end by a scripted competent player (`src/autoplay.js`, `npm run campaign`, `tests/sim.js`) and tuned so it wins every map with mostly silver and bronze; see README "Campaign numbers". Human play-timing is still to do: the bot is a yardstick, not a person. Campaign progress lives in `pinwheel_campaign_v1` (localStorage); the Electron build could also add `native.saveCampaign` and Steam Cloud for it.
- 🔧 **Balance (Dec 2026):** the first lot was a poverty trap (a sensible two-lane alley netted about $0 a day). Tuned: guest capacity per land size 26/46/70/100 → 32/52/76/104, daily upkeep $50 + $8 an item → $40 + $6 (`UPKEEP` in `src/sim.js`), star 5 needs land size 4 instead of 5. Prices can still be raised about 60% with almost no lost demand (guests only grumble past 1.8x): worth a softer demand curve after human playtests.

## 5. Suggested timeline (guides' numbers)

1. **Week 0:** Steamworks account + tax/bank verification; pay $100; get App ID (starts the 30-day clock).
2. **Weeks 0-4:** make real capsule art, screenshots, trailer; finish the store page; submit it for review at least 7 business days before you want it live.
3. **Week ~4:** page approved → set **Coming Soon**. It must be public ≥ 2 weeks. Collect wishlists (guides say wishlists drive launch visibility).
4. **Meanwhile:** upload builds with SteamPipe to a private branch, test through the Steam client, submit the build for review.
5. **Release:** after both reviews pass, the Coming Soon period and the fee wait have elapsed, press the green **Release App** button yourself (it does not release automatically).

## Sources
- Valve, *Releasing your game*: https://partner.steamgames.com/doc/store/releasing
- Valve, *Coming Soon*: https://partner.steamgames.com/doc/store/coming_soon
- Valve, *Review process*: https://partner.steamgames.com/doc/store/review_process
- Valve, *Graphical assets*: https://partner.steamgames.com/doc/store/assets
- Valve, *Steam Direct*: https://partner.steamgames.com/steamdirect
- Valve, *Quick start* (trailers required): https://partner.steamgames.com/doc/quickstart
- AI disclosure rewrite (Jan 2026): Slashdot/VGC coverage https://games.slashdot.org/story/26/01/19/1735231/ and https://videogameschronicle.com/news/valve-has-significantly-rewritten-steams-rules-for-how-developers-much-disclose-ai-use
- Timelines (third-party): https://www.summerengine.com/blog/how-to-publish-game-on-steam
