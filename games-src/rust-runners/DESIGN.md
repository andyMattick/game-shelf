# Rust Runners: design plan

**Subject:** a family car-combat race down a sun-baked desert highway, chased by a thunderstorm.
**Audience:** a kid and her grown-ups, mostly on a phone, sometimes a laptop.
**Primary job:** make the next move obvious at a glance (which die, which rig, where it can go) and make every move
feel like a stunt.

## Color (taken from the subject: desert dusk, old road signs, the storm)
| Name | Hex | Role |
|---|---|---|
| Mesa sunset | `#E8742A` | Primary action: Ready, the selected die, your pick (GO marker) |
| Dune | `#D9A465` | The ground; warm light |
| Blacktop | `#2E2A2B` | The road; dark UI plates |
| Storm indigo | `#3B3A6B` | Danger: the storm and wreck risk |
| Turquoise inlay | `#2FB8AC` | Good: road bonus, Haven, the drone ready |
| Bleached bone | `#F2E6CF` | Text on dark plates |

## Type
- **Bungee** (Google Fonts) for the name, the dice, and big moments. It's built from road-sign lettering, so the type
  itself is part of the scene.
- **Barlow Semi Condensed** for everything else. It's a highway-sign face that stays readable small.
- Sentence case everywhere. No tracked capitals, no eyebrow labels.

## Layout
```
phone                          desktop
+------------------------+     +---------------------------+-----------+
| drivers (rig icons)    |     | drivers                               |
+------------------------+     +---------------------------+-----------+
|        HAVEN           |     |                           | road map  |
|   desert | road |      |     |     the highway           | (strip)   |
|          |rigs  | map▕ |     |     (full height)         |           |
|   ~~~ storm wall ~~~   |     |  ~~~ storm wall ~~~       | log       |
+------------------------+     +---------------------------+-----------+
| [dice tray]  [Ready]   |     | [dice tray]   hint           [Ready]  |
+------------------------+     +---------------------------------------+
```
The road runs straight up the middle, and everything you act on sits on it. Controls are left-aligned in the dash,
and the main action button is always bottom right, under the thumb.

## Turns: everyone drives at once (Nov 26, 2026)
- Each turn every driver gets 3 dice, then secretly picks one die, one rig that hasn't driven this round, and a
  destination (or fixes a wreck with a pair, or sits out). A drone strike can ride along with any pick; a hit stuns the rig (no wreck) so it loses its drive this round, or next round if it already drove.
- Picks stay hidden until all drivers tap **Ready**. Then a reveal plate shows everyone's die and rig, and the turn plays
  out in a fixed order: drones, fixes, every rig driving at the same time, rams, shots, the storm.
- A round is 3 turns, so each rig drives once a round. A ✓ badge marks rigs that already drove; the driver chips show
  ✓ (ready) or … (still picking).
- Rams: rivals ending on the same space each roll a die + size; the highest stays, the rest are wrecked. Ties go to a
  rig that was already there; rigs that rolled in together re-roll. Shots fire by themselves at the rig right ahead.
- One device with several people: a curtain hands the device over so nobody sees another driver's pick. Online, picks
  are added to the latest shared game, so two people can lock in at the same moment.

## Principles
1. **The storm is the one bold thing.** A living wall of indigo cloud, rain and lightning chews up the bottom of the
   screen and creeps forward. Everything else stays quiet.
2. **Nothing teleports.** Rigs drive their path square by square, turning to face where they're going, kicking up
   dust. Crashes spin out, rams shove, shots travel, the drone flies in. Moves from other screens replay the same way.
3. **Stamped metal, not cards.** Panels are riveted sign plates with different shapes for different jobs: a dash for
   the dice, a road sign for the turn banner.
4. Plain words that say what happens: "Ready", "Add the drone", "Sit this turn out?".

## Review against the brief
- First draft used a near-black UI with a neon orange accent, which is one of the listed tells. I changed it to warm
  blacktop plates with sunset orange *and* turquoise, the two colors of desert jewelry and road signs.
- First draft had a tracked all-caps tagline under the logo. I replaced it with one plain sentence.
- First draft stacked identical rounded cards in the lobby. Now the lobby is one sign plate with mode tabs.

## How it explains itself (Dec 2, 2026; pipeline stage 6)
Andy's rule for every shelf game: a game that is right but silent is broken. `help.js` holds pure functions over one
driver's view (`RRHelp.view(st, pid)`: the board is open, rivals' dice and secret picks and the dice still to come are
not), shared by the screen and `tests/explain.js`.
1. **The guided first race** (9 coach cards on the real board, in this order): race to Haven with three rigs, your
   dice and the road die, one drive per rig each round, *Try it now* (waits for you to tap a glowing space), picks are
   secret until everyone is Ready, the storm (the camera flies to it), rams, shots, wrecks and Fix, the drone, the 💡
   line. It starts by itself in your first race (`rr:tour`); Skip, Back, Next, Done; replay from ☰ or How to play.
2. **The 💡 line** under the board: the most useful next move with its numbers (Haven in reach, the storm about to
   swallow a rig and the smallest die that saves it, a ram you'd likely win, a shot, a pair to fix a wreck, the drone
   on a rival near Haven or before it recharges unused, a rival that can ram you, else a strong pick from the engine's
   own bot on what you can see). Tap it to pick that rig and die; ✕ turns it off (`rr:coach`), ☰ turns it back on.
3. **Rig cards:** hover (mouse), tap, or press and hold any rig: size and what it means in rams, shots and drones;
   row, storm and Haven distance; with your dice, where each one gets it. A rival's card shows its **intents**: how far
   it can go, which rolls would ram or shoot your rigs, and for a bot how often it drives that rig, worked out by the
   engine's own bot over every roll it could have (never its real dice). A tap on empty road closes the card.
4. **Checklists:** a grey drone or Fix button, a die no rig can use, or a rig that can't drive says why with ✓/✗
   ("✗ drone used on this stretch: it recharges when the leader reaches row 24"). They agree with `RR.checkOrders`.
5. **Resource flows:** after the rigs drive, a note gives each gain or loss with its numbers ("+6 rows: your Big Rig
   drove to row 14 (⚡ the road die added 3)", crash rolls, rams, shots, drones, fixes, the storm), the row counters in
   the rigs strip wait for the drive and then tick up, the road log keeps it, and **What just happened** sums up
   everyone's picks.
6. **Real choices:** ⚖ Compare puts every rig against every die side by side: how far, the road die, crash rolls, ram
   and shot odds, still in the storm's path. Tap one to pick it.
