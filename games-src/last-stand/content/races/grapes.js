/* The Grapes: clustered, round, glossy beings that take people away. They never turn anyone and never keep anyone: they
 * seal the people they take into cluster pods grown onto buildings, and when a pod's countdown runs out the captives are
 * shipped off, gone for good. One data file per race (docs/ADDING-CONTENT.md).
 * In public: a pod a round at most (act 'pod', terrain 'pod'), people taken from neighborhoods and in battle (act
 * 'snatch', their Prisoners trait), held in the nearest pod on a countdown (st.caps), shipped off when it runs out
 * (act 'ship'). Humans who hold a pod alone at the end of a round burst it: everyone inside comes back.
 * Their goal 'shipped' is met when R.GOAL_N.shipped people have been shipped off. Their meter counts a person held
 * once and a person shipped twice, so it rises on a capture and again on a ship-off, and falls when a pod is burst. */
(function (root) {
  'use strict';
  const R = root.LSContent;
  R.addRace({
    id: 'grapes', name: 'The Grapes', short: 'Grp', one: 'Grape', order: 7, color: '#a8326e', glow: '#ff9ccf',
    units: {
      g: { name: 'Pickers', one: 'Picker', look: 'A knee-high bunch of glossy orbs on stubby feet. It rolls along the curb and unfolds thin, sticky tendrils.' },
      h: { name: 'Vat walkers', one: 'Vat walker', look: 'A dome of fused, shining orbs on four short legs, with a sealed pod riding on its back.' },
      f: { name: 'Drift bunches', one: 'Drift bunch', look: 'A cluster of gas-filled orbs that floats over the rooftops, trailing sticky threads.' }
    },
    node: { name: 'Stem beacon', look: 'A thick, glossy stalk sprouting from a rooftop, beaded with slowly pulsing orbs.' },
    motive: { text: 'To take people away: not to turn them, not to keep them, but to ship them off somewhere you will never find them.', goal: { type: 'shipped', n: 8 }, targets: ['hood', 'big'],
      line: 'They take the city when 8 people have been shipped off from their pods.' },
    weapon: { text: 'Sticky and patient: they take people alive, seal them into pods, and ship them off when the countdown runs out.' },
    weakness: { text: 'Their pods: once you know them, every countdown runs a round longer, and a pod you burst open counts twice.', effect: 'pods' },
    acts: ['snatch', 'pod', 'ship', 'search'],
    // the Field Guide: Marks, Motive and Prisoners always (they take people alive); 7 more drawn
    fields: { need: ['prisoners'], likely: { fallback: 2, formation: 1.5, lure: 1.5, provoked: 1.5 },
      only: { prisoners: ['always', 'attacking', 'defending', 'night', 'outnumbering', 'hood', 'ownGround'] },
      weights: { prisoners: { always: 2, hood: 2, ownGround: 2 }, provoked: { rescue: 3, homeHit: 2 } }, rewardNot: [] },
    meanings: { big: 'Pod site: where they hold the people they take', hood: 'Civilians they come for', strong: 'A place to stage a rescue from', under: 'A way in under their pods', relay: 'Your link to the other cities', gate: 'Your road out' },
    reshape: 'They grow glossy cluster pods onto buildings and hold the people they take inside, on a countdown. Burst a pod in time and everyone comes back; wait too long and they are shipped off for good. A burst pod leaves an empty husk.',
    bot: { snatch: 3, guard: 2, lines: 1, nodes: 1, wall: 1 },
    combos: {
      takers: { id: 'two-harvests', name: 'Two harvests', city: 'grapes', kinds: ['hood'], snatch: 3,
        line: 'The Takers\' cages and the Grapes\' tendrils work the same street together: three people sealed into a pod.' },
      annihilators: { id: 'shaken-loose', name: 'Shaken loose', city: 'grapes', kinds: ['hood', 'strong'], bomb: { dice: 3, hit: 4, hidden: true }, snatch: 2,
        line: 'Bombers shake a block until everyone runs out of hiding; the Grapes catch two of them on the way out.' },
      unseen: { id: 'quiet-picking', name: 'Quiet picking', city: 'grapes', kinds: ['hood'], snatch: 2, past: true,
        line: 'Unseen hands lead two people out past your lines and into a waiting pod. Nobody hears a thing.' },
      architects: { id: 'pod-scaffold', name: 'Pod scaffold', city: 'grapes', kinds: ['big', 'hood', 'strong'], pod: true, snatch: 1,
        line: 'Architect frames go up in an afternoon and a fresh pod hangs from them, with someone already inside.' },
      swarm: { id: 'tangle-and-brood', name: 'Tangle and brood', city: 'swarm', kinds: ['hood', 'under', 'big'], bomb: { dice: 3, hit: 5, hidden: true }, nest: true,
        line: 'Sticky tendrils hold your people still while the brood overgrows the block around them.' },
      chorus: { id: 'lullaby', name: 'Lullaby', city: 'grapes', kinds: ['hood', 'big'], snatch: 2, jam: 1,
        line: 'A soft, sleepy hum on every radio walks two people straight into a pod. The radio there stays quiet next round.' }
    }
  });
})(typeof window !== 'undefined' ? window : globalThis);
