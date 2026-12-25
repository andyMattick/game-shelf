/* The Unseen: they hunt quietly and take the city unseen. Their units and their orders never reach the human's
 * device: they live on the Unseen player's own device, and only traces show (engine: "hidden seats").
 * One data file per race (docs/ADDING-CONTENT.md). */
(function (root) {
  'use strict';
  const R = root.LSContent;
  R.addRace({
    id: 'unseen', name: 'The Unseen', short: 'Uns', one: 'Unseen', order: 3, color: '#8a6cff', glow: '#c7b8ff',
    hidden: true,   // its units live on its own device; the human sees traces and what the fog lifts from
    growth: 'tech',  // the terrain cause its spreading growth shows once identified
    units: {
      g: { name: 'Stalkers', one: 'Stalker', look: 'Thin as a shadow, with a shimmer where its face should be.' },
      h: { name: 'Phase tanks', one: 'Phase tank', look: 'A glassy slab that flickers in and out of the street.' },
      f: { name: 'Shade flyers', one: 'Shade flyer', look: 'A ripple in the air, like heat over a road.' }
    },
    node: { name: 'Signal node', look: 'A cluster of violet crystal grown into a wall, humming.' },
    motive: { text: 'To hunt quietly and take the city unseen.', goal: { type: 'hold', n: 3 }, targets: ['strong', 'relay'],
      line: 'They take the city when they hold the radio tower and 3 strongholds (all that are left, if fewer).' },
    weapon: { text: 'Strikes first from hiding.' },
    weakness: { text: 'Their signal: scouts see two spaces away, and every node you destroy counts twice.', effect: 'signal' },
    acts: ['claim', 'spread', 'cloak'],
    fields: { need: ['first'], likely: { terrain: 3, senses: 2, lure: 2, fallback: 2 },
      only: { first: ['always', 'attacking', 'night', 'ownGround', 'withFlyer', 'outnumbering'] },
      weights: { first: { attacking: 4, always: 2 } }, rewardNot: ['holdLeft'] },
    meanings: { big: 'Signal node site (alien tech to knock out)', hood: 'Civilians they hunt quietly', strong: 'Sensor post: lets you see them', under: 'Hiding place they share with you', relay: 'Your link to the other cities', gate: 'Your road out' },
    reshape: 'They plant hidden signal nodes in tech-infested ground (alien gear grown into the buildings). It gives them cover and spreads a space a round while a node lives. A destroyed node leaves a burnt-out shell and lifts the fog around it for good.',
    bot: { claim: 3, guard: 2, lines: 1, nodes: 2 },
    combos: {}
  });
})(typeof window !== 'undefined' ? window : globalThis);
