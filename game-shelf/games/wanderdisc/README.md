# Wanderdisc (Game Shelf build)

The web build of Andy's disc golf world-tour game, which is headed for Steam at $10 to $15. This folder is generated:
edit the source in the Wanderdisc folder (`sim.js`, `data.js`, `bots.js`, `help.js`, `render.js`, `game.js`,
`template.html`) and run `./build.sh`, which writes `dist.html`, the desktop copy and `shelf/index.html`.

## Design plan

- **The feeling:** a trip. Every hole is a place (Kyoto's temple garden, Petra's Siq, a salt flat in Bolivia), with its
  own light, weather and wind, and a disc that flies like a real one (speed, glide, turn and fade, wind by height,
  rolls, slopes).
- **Look:** a top-down 2.5D painted course, airmail-envelope frames (red and blue stripes), a boarding-pass intro card
  for every hole, postage-stamp scores. No neon, no tracked all-caps labels beyond the small HUD labels.
- **Modes:** World Tour (9), Grand Tour (12), Career (5 tiers against rivals who really play), Daily and Random
  courses, Practice a hole, Tutorial, Hot-seat for 2 to 4 on one device, Course editor with share codes.
- **No online play** (by design; Steam leaderboards later).

## How it explains itself (pipeline stage 6)

- **💡 advice line** under the course: the disc and power to try, the wind in numbers, an aim for the gap when a tree
  or rock blocks the straight line, water or lava that crosses the line, a mando or wind tunnel ahead, and after an
  out-of-bounds or a splash from the same spot, a different line. With the Caddie upgrade it repeats the caddie's
  suggestion (and "Set it up" at caddie level 3) instead of giving a second opinion. Tap it for the full list.
  Settings: Advice line on or off.
- **Cards** on hover (mouse) or tap (touch): every hazard and object on the course, the discs in the bag (carry,
  what it does), the wind. Moving hazards show what they will do next: when a geyser erupts next, how often the
  guardian bird circles, the windmill's blades, the cable car.
- **Checklists** on everything locked: the Grand Tour ("✓ Finish the World Tour ✗ Reach level 3"), each Career
  event (podium, level, entry fee), holes in Practice, pro shop discs and upgrades.
- **Flows:** every coin and XP gain floats up from the coin counter with its number, the counter pulses, and an XP
  bar under it shows the way to the next level.
- **How to play** (title and pause) and the existing **Tutorial**, offered on the very first World Tour hole.

## Balance (Dec 2, 2026)

Career rivals get a tier "edge" (more lines tried, steadier release, better putting) so the top tiers are hard but
winnable; numbers in the Wanderdisc folder's `tests/t_careerbal.js` and the Dec 2 report.

## Left for next week

- A real fresh-eyes playtest by an agent that never saw the code (this round's playtest was run by the builder
  through the real UI with a scripted first-timer; see `tests/shots/playtest-*.log`).
- Strong night winds: night multiplies the wind by 1.45 and gusts add up to 75%, so Reykjavik can read 25+ m/s.
  Working as designed, but it can feel like a lottery for a first-timer.
- The pipeline's kit gate expects `net.js`, `lobby.js` and online rooms; Wanderdisc has no online play, so those
  three items fail by design (a pipeline flag for single-device games would fix the report).
