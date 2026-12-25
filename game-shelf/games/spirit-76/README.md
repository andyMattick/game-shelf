# Spirit of '76

Fight the American Revolution battle by battle, from Lexington and Concord to Yorktown. Play a 10-battle campaign,
where every win carries into the next battle, or fight any one battle on its own. Play against a bot, pass one device
around, or play online.

## The battles

These are fought on 13×9 hex fields, and every one can be won by either side:

1. **Lexington & Concord.** The British must reach the stores and march back out; the Patriots break units or hold
   until dark.
2. **Bunker Hill.** The British storm the redoubt; the Patriots hold the hill.
3. **Long Island.** The Patriots escape to Brooklyn before the trap closes.
4. **Trenton.** A surprise attack: the Hessians get one order on their first turn.
5. **Princeton.** A meeting fight for the town and the orchard; more points wins.
6. **Brandywine.** The British cross the fords for Birmingham meeting house.
7. **Saratoga.** The British break through the woods to Albany; Morgan's riflemen wait in the trees.
8. **Monmouth.** Even terms, fighting for the hill and the farm.
9. **Cowpens.** Morgan's trap: militia up front, Continentals on the rise, dragoons behind.
10. **Yorktown.** Storm Redoubts 9 and 10 and the town. Worth 2 campaign points.

## Rules in short

- **Orders.** Each turn a side gets a few orders. Ordering a unit with an officer also orders every friendly unit next
  to it.
- **Acting.** An ordered unit moves, then fires or charges. Cannon can't fire after moving, and dragoons never fire.
- **Terrain.**
  - Woods, towns, fords and marsh end a move, and so does stepping next to the enemy.
  - Woods, towns and hills block line of fire.
  - Cover takes dice away from shots, and walls and redoubts make charges weaker.
- **Dice.** A 5 or 6 is a hit; a 1 forces a fall-back. Cover and officers each ignore one fall-back. Militia
  fall back twice as far.
- **Points.** Victory points come from broken units, captured officers, objectives held or reached, and units marched
  off a scenario's exit edge.
- **Rewards.** The winner of each campaign battle picks a reward for the next: Veterans, Sharp staff (+1 order),
  More guns, Horse, Bold officer, or Initiative. The loser gets Reinforcements (a light unit and +1 order).

## Bots

Bots plan one unit at a time: they score each move-then-fire or move-then-charge option on expected hits, objectives
and danger. Each bot gets a secret personality (Bold, Steady, Cautious or Fox), revealed when the battle ends.
`tests/sim.js` runs all-bot battles across every scenario plus full campaigns: `node tests/sim.js 1000`.

Bots are always watchable: every enemy order (a bot's, or the other player's online) plays as a beat that rings the unit
it picked (and an officer's whole group), a beat that marks its path or target with the dice, then the march, volley
or charge, one order after another, with the ledger saying what is happening. The camera brings it into view. A tap
skips a step, **Skip** skips the rest of that turn, pausing holds it, and **Fast bots** (menu) turns the beats off.
Passing one device, the next commander sees the other side's turn again after Ready. `tests/pacing-test.js` checks it.

## The game explains itself

`help.js` holds pure functions over one side's view (`SVHelp.view` takes out the dice seed and the bots' secret
personalities, the same no-peek rule as the bots). The UI and the tests share them.

- **Guided tour.** Nine coach cards on the real field, in the order of a first turn: how to win, your regiments,
  orders and officers, move then fight ("Try it now" waits for a real order), dice, ground that ends a move, ★
  objectives, campaign rewards, help as you play. It starts by itself in the first battle (`sv:tour`), has Back, Next,
  Skip tour and Done, and replays from ☰ and How to play. On a phone the card moves so it never covers its target.
- **💡 advice line** under the field: the most useful next order and why, with the dice ("Fire with your Continental
  line at the Hessian line: 3 dice, about 1 hit on strength 2 (26% to break it, +1 point)"). It comes from the
  engine's own bot run on the side's view, plus warnings from the enemy bot's likely next turn. Tap it to select the
  unit and light its choice. ✕ or ☰ turns it off (`sv:coach`).
- **Cards and intents.** Hover or tap any unit or hex for its card: strength, dice, ground, and what could hit it next
  turn. An enemy bot's card says what it will likely do next turn ("Next British turn: the Hessian line will likely
  fire at your Continental line (1 die)"), with dashed arrows on the field. A long press looks without acting.
- **Choices side by side.** A selected unit lists every target with its dice, average hits and chance to break, plus
  the ★ places in reach and marching off.
- **Checklists.** A tap on a hex the unit can't reach or shoot, or on the greyed March off button, lists what is
  missing (✗) and what is fine (✓), with the numbers. They agree with `SV.check` (`tests/explain.js`).
- **Points as beats.** Every point lands where it happens (a unit breaks, a ★ place changes hands, a unit marches
  off): a label rises over the hex, a toast says it with the new score, and the score pad ticks. Tap the score pad for
  where each side's points come from. After the enemy's turn, "While you were away" sums it up.

Tests: `node tests/explain.js [games]` (no browser: staged advice, no-peek, checklists against the rules over real
games, flows that add up to the score) and `NODE_PATH=$(npm root -g) node tests/ux.js [desktop|phone|both]` (the
browser; it serves the folder itself on a free port; screenshots in `tests/shots/ux-*.jpg`).

## Online

Online play uses the Game Shelf room kit. The room holds the campaign, so two people can play a few battles, leave,
and rejoin later with the room code. After a battle, the winner picks the reward and the host starts the next battle.

## Design plan

- **Voice:** a 1776 broadside and a sergeant's voice: plain, stirring, a little old-fashioned.
- **Idea:** a general's field map spread on a camp table, with hand-tinted terrain, little painted regiments, and a
  campaign ledger.
- **Picture:** the battlefield is the hero, seen from a low hill with musket smoke drifting across it. Hills are
  raised, and woods, farmhouses, stone walls and redoubts stand on the field.
- **Colour and type:** laid paper, iron-gall ink, Continental blue, British red and brass, in IM Fell English and
  Barlow Semi Condensed.
- **Layout:** the field fills the screen, with a ledger strip on top, orders below, and dispatches at the side on wide
  screens. There are three camera heights (🎥), plus pinch or scroll to zoom and drag to pan.

## Visual style

The field is a painted diorama on a lamplit war table (`render3d.js`, WebGL 1, no libraries). Keep new work consistent
with these rules.

- **Scene.** One continuous low-poly landscape, not separate tiles. Each hex has a flat inner part (where units stand)
  and an outer ring whose heights and colours are averaged with its neighbours, so hills slope, rivers cut channels with
  muddy banks, and terrain colours blend at the edges. The landscape is smooth-shaded; everything standing on it
  (trees, houses, figures) is flat-shaded low-poly. A thin dark grid line is drawn just inside each playable hex. A
  walnut frame with brass corners holds the board; around it, oak planks with a few props (rolled map, inkwell and
  quill, compass, spare tricorne, dice) fade into darkness.
- **Palette.** Warm, saturated, slightly golden greens for grass (`#7f9c45`), olive-gold for hills (`#a0a75c`), mossy
  dark green for woods floors, raw earth (`#8d7149`) for redoubts, dirt roads (`#ad9265`), deep teal water (`#1c4a56`).
  Uniforms are period colours: Continental blue `#2a4a8a` with buff, British red `#c42a2e` with blue facings,
  Hessian dark blue with red and brass mitres, French white, Jäger green, militia and riflemen in mixed homespun. Side
  colours stay `SIDE_COL` (blue `#2c56a8`, red `#c0262c`) and appear on every base rim, saddle cloth, badge and flag.
- **Light.** One warm key sun from the upper left (`LIGHT`), a cool sky / warm ground hemisphere fill, a rim light and a
  weak camera-facing fill on units so faces and coats read from any side. Contact shading is baked into vertex colours
  (`bakeAO`), and soft blob shadows sit under trees, houses and bases. Planar stencil shadows (`SHADOW_FLAT`) fall in
  the same direction for units, objective flags, decorations and the frame. A lamp pool lights the board; the table
  darkens and fogs to `PAL.back` toward the edges, with a CSS vignette over the stage. Water has animated normals,
  Fresnel sky reflection and small sun glints.
- **Miniatures.** Every regiment stands on a flocked base edged in its side's colour, scaled by `US` to fill most of a
  hex. Line infantry stand in a rank on a rectangular base; light troops are loose on a round base with a kneeling
  man; dragoons ride horses with saddle cloths in the side's colour and raised sabres; guns are spoked field pieces
  with crews. An officer adds a figure with sword and epaulettes and a colour-bearer whose flag waves in the wind
  (`WIND`). Poses: shoulder arms (idle), present (firing), charge bayonets (charging). Figures are about 0.42 world units
  tall (a hex is 1 across) before `US`; keep heads, hats and muskets slightly oversized so they read at table distance.
- **Overlay.** The 2D layer is for information only: strength discs in the side colour with strength dots, ✦ and a
  gold base ring for units that can still act, grey for units that are done, gold dots and hex fills for moves, red
  or orange hex edges plus a dice tag for targets, ★ chips and small plaques for objectives, edge plaques for exits,
  dice with pips, soft smoke puffs and muzzle flashes. Labels go through one collision pass (`place`); objective names
  are dropped rather than drawn over a badge.
- **Budget.** Static geometry is built once per battle; units reuse cached meshes and only their matrices change each
  frame. Keep the per-battle world under about 60k triangles and avoid canvas `shadowBlur` in per-unit drawing.
  The unit key's icons are rendered from the same 3D models (`icon3d`), falling back to the 2D sprites in `render.js`.

**Watching.** Anyone with a room's code can watch, before or after it starts: Watch, beside Join on the online setup, or
`?room=CODE&watch=1`. They see one player's screen, with every secret taken out until the game is over, and can switch player. The watcher's screen can change nothing in the room (only their name is added to it, so the
players are told), saves nothing and reports no result. `watch.js` is the same file in every game that has it;
`ui.js` calls `Watch.mount` and starts `onDoc` with `Watch.look`. Test: `../watch-tests/regress-watch.js spirit-76`.
