# Brief: Chasing Jesse James (Andy's Scotland Yard remake)

Build a new Game Shelf game in /home/claude/jesse-james (room prefix `jj`). It's an online multiplayer remake of
Scotland Yard (Ravensburger) set in the Old West, under our own name and art: use none of their names, logos, map art
or rulebook text; describe everything in our own words.

Andy's words: "when we do scotland yard, lets call it chasing jesse james and let's make it where the 3 modes are trains
(train station), horse (stables) and stagecoach. Make the board roughly the same size and let's let him hold up banks
along the way? make sure you add all our new tricks from the graphics guys".

## Read first
- /home/claude/game-shelf/GAME-CONTRACT.md (every numbered rule, 1-10) and /home/claude/game-shelf/DESIGN.md.
- /home/claude/arcade-kit/BRIEF-save-and-graphics.md: Part A (pause/save/come back, turn alerts) and Part B (the 3D bar,
  including "Bots are always watchable") are both required from the start.
- Study the reviewed games for structure and the "tricks": /home/claude/last-stand (3D relief map, miniatures, camera rail,
  pacing beats with captions and Skip), /home/claude/rebels-redcoats (roads on a 3D map, armies marching, pacing),
  /home/claude/iron-veil (hidden information that must never be drawn for the wrong viewer, camera 🎯 reset, rail
  that never covers the board, pass-and-play curtain), /home/claude/rust-runners (step-by-step reveal of secret picks,
  "my pieces" strip with tap-to-fly camera), /home/claude/iron-fronts (relief map from real geography).
- Copy in /home/claude/arcade-kit/save.js and the latest /home/claude/game-shelf/net.js and lobby.js.

## The game
- **Jesse James** (the hidden player) against a posse of **2 to 5 lawmen** (US Marshals / Pinkerton agents; give them
  names and characters). Jesse's position is secret; the posse moves openly. One human can be Jesse vs bot lawmen, or
  a lawman with bot partners vs bot Jesse; any mix of humans and bots; pass-and-play and online.
- **The board:** roughly the size of the original: about 200 numbered stops on a real Old West region (the
  Missouri-Kansas border country and beyond, around 1870s: Kansas City, St. Joseph, Independence, Liberty, Lawrence,
  Topeka, Northfield is far off but other bank towns fit; mix real towns with farms, crossings, ranches and camps).
  Three ways to travel, matching the original's three ticket types:
  - **Horse** (from the stables): short hops, at nearly every stop (the most links), like the taxi.
  - **Stagecoach**: medium distance along the stage roads, at fewer stops (stage stations), like the bus.
  - **Train**: long distance along the rail lines, only at train stations (few), like the underground.
  - Plus a river: **riverboat** on the Missouri River, usable only with Jesse's secret tickets (like the ferry).
- **Tickets:** lawmen have limited horse/stage/train tickets (classic counts are fine to start, tune with sims);
  tickets they spend go to Jesse. Jesse has a few **"back trail"** tickets (secret moves that hide which kind of travel
  he used; also the only way onto the riverboat) and **"fresh horses"** cards (two moves in one turn).
- **Jesse's travel log:** every turn the posse sees which kind of travel he used (horse / stage / train / back trail),
  not where he went. He must show himself on set rounds (e.g. 3, 8, 13, 18, 24 out of 24; tune).
- **Holding up banks (Andy's addition):** some towns have banks. When Jesse ends a move in a bank town, he may hold it
  up: he gains loot (a score; maybe a reward like an extra back-trail ticket or fresh horses), but the telegraph reports
  the robbery: the posse learns that town at the start of their next turn (a partial reveal, without showing where he
  went after). A bank can only be robbed once. Design the win conditions so robbing is a real temptation, for example:
  Jesse wins by staying free for 24 rounds, or by escaping early once he has enough loot (reach a hideout with N bags);
  the posse wins by landing on his stop, or by trapping him so he can't move. Tune with sims so it's near 50/50 with
  balanced bots and both styles (robbing a lot vs laying low) can win.
- **Length:** about 30-45 minutes; offer a short option (fewer rounds) if it helps.
- **Bots:** the posse bots must reason from what they know (the last sighting, the travel log, bank reports) to the set
  of stops Jesse could be on, and close in; Jesse's bot must try to stay away and use back trails and fresh horses well.
  Bot personalities are random and secret, revealed at game end ("Who you rode with/against").
- **Hidden info, strictly:** Jesse's stop is never sent to or drawn for a lawman's screen (online: never put it in what
  other players can read: keep the secret on Jesse's device or derive what's public; follow how the other hidden-info
  games handle this and document it). Bots act on fog(state). Add a peek test like the other games.

## Look and feel (all the "tricks")
- Real 3D WebGL board you can rotate, tilt and zoom: a relief map of the region with rivers, prairie, woods, hills,
  rail lines (with track and moving trains), stage roads, horse trails, towns as little clusters of buildings
  (bank, station, stables shown as small models), the Missouri River with a riverboat. Old West mood (dust, sunset
  light); readable stop numbers; good default views on desktop and phone; ray-picked taps; 2D fallback.
- Pieces as miniatures: the lawmen as riders in their colours; Jesse (on his own screen only) as a dark rider; a
  "last seen" marker and a faint cloud of "where he could be" stops for the posse.
- Animated moves (horse gallop, stagecoach, train along the track); robberies with a little scene (smoke, a bag of
  loot); show-yourself rounds with a wanted-poster reveal.
- Bots always watchable: pick → route/target → move, one at a time, captions, Skip, Fast bots, camera follows.
- Camera rail that never covers the board, 🎯 snap back, and a "my riders" strip for the posse (tap a rider to fly the
  camera to it and select it; shows each rider's tickets left and whether they've moved this round).
- Pause/save/Continue/online pause/turn alerts (GameSave.whoMoves) per save.js.
- Phone (390x844) fully playable; tap targets ≥ 40px; How to play.

## Done means
Engine + sims (1000+ games, 0 rule errors, 0 peeks, balance near 50/50, report numbers by number of lawmen), the
two-tab online test, save/pause tests, tap-picking tests from several angles, a pacing test, no page errors, cover.jpg
(480x640), SHELF-ENTRY.md, before/after-ready screenshots in tests/shots/. Do not touch /home/claude/game-shelf or other
games. A separate graphics reviewer will look at it afterwards.

Report briefly: what you built, choices Andy may want to change (map, ticket counts, show-yourself rounds, bank rules,
win conditions), test results and balance, what you couldn't test, best screenshots.

## Added by Andy (Nov 29, after the build started)
1. **Recognized after a sighting:** "Once he is seen, he has to change outfit, steal a new horse, etc." After any
   sighting (show-yourself round or telegraphed robbery) Jesse is Recognized. Errands to shake it, done by ending a move
   at the right stop, unseen by the posse: **new clothes** at a general store/tailor town (until then no train or
   stagecoach: wanted posters at stations) and **a stolen horse** at a stables stop (until then each horse ride shows a
   rough direction in the travel log). Public "Recognized" badge for the posse; outfit/horse icons on Jesse's screen.
2. **On foot:** "walking is another option, just slower": free and unlimited for everyone, one stop along a trail; a
   horse ride may go up to two stops along trails (tune). Shows as "on foot" in the travel log.
