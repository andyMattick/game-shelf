/* The Takers: they capture people and turn them into their own. One data file per race (docs/ADDING-CONTENT.md).
 * Everything here is data the engine reads by name: acts (what it may do in public), weapon.text (how it fights, in words; the Field Guide's fields say exactly how),
 * motive.goal (how it takes a city), weakness.effect (the counter a mastered Field Guide unlocks), combos with other
 * races (keyed by the other race's id), and bot weights. */
(function (root) {
  'use strict';
  const R = root.LSContent;
  R.addRace({
    id: 'takers', name: 'The Takers', short: 'Tak', one: 'Taker', order: 1, color: '#e0913a', glow: '#ffd08a',
    units: {
      g: { name: 'Snatchers', one: 'Snatcher', look: 'Long-armed stalkers with hooked hands and a hunched, lantern-lit back.' },
      h: { name: 'Cage-haulers', one: 'Cage-hauler', look: 'A walking cage on six legs, ribs of bone around a glowing cell.' },
      f: { name: 'Harvester drones', one: 'Harvester drone', look: 'A ribbed pod trailing grab-lines under its belly.' }
    },
    node: { name: 'Cage beacon', look: 'An amber lantern on a spike, ticking like a clock.' },
    motive: { text: 'To capture people and turn them into their own.', goal: { type: 'taken', n: 10 }, targets: ['hood', 'big'],
      line: 'They take the city when they hold 10 people (prisoners and the turned).' },
    weapon: { text: 'Stuns and captures instead of killing: your people taken in battle become their prisoners, and they let the losers fall back.' },
    weakness: { text: 'The pens are their heart. Break one open and every prisoner fights for you, and it costs them twice.', effect: 'pens' },
    acts: ['snatch', 'pen', 'turn', 'search'],
    // the Field Guide: 10 active fields a war (Marks, Motive and Prisoners always; 7 more drawn, these more likely)
    fields: { need: ['prisoners'], likely: { fallback: 2, lure: 2, senses: 2, chase: 1.5 },
      only: { prisoners: ['always', 'attacking', 'defending', 'night', 'outnumbering', 'hood', 'withHeavy', 'ownGround'] },
      weights: { prisoners: { always: 3, hood: 2 } }, rewardNot: [] },
    meanings: { big: 'Holding facility (prisoners inside)', hood: 'Civilians to rescue before they are taken', strong: 'Supply cache to raid', under: 'Escape route out of a holding facility', relay: 'Your link to the other cities', gate: 'Your road out' },
    reshape: 'They wall off the big buildings they hold into pens. Break a pen open and it becomes a ruined pen: open ground.',
    bot: { snatch: 3, guard: 1, lines: 1, nodes: 1 },
    combos: {
      annihilators: { id: 'cage-barrage', name: 'Cage barrage', city: 'takers', kinds: ['hood'],
        bomb: { dice: 3, hit: 4, hidden: true }, snatch: 2,
        line: 'Bombers from the other city pound a neighborhood here, then the cages sweep up whoever is left.' },
      unseen: { id: 'veiled-snatch', name: 'Veiled snatch', city: 'takers', kinds: ['hood'],
        snatch: 2, past: true,
        line: 'The invisible ones walk the snatchers straight past your lines: two people taken, no fight.' }
    }
  });
})(typeof window !== 'undefined' ? window : globalThis);
