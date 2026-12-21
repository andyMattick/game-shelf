/* The Swarm: they overgrow the city with nests, and every nest breeds more of them each round. One data file per race
 * (docs/ADDING-CONTENT.md). In public: a nest a round (act 'nest', terrain 'nest': hive ground), a ground unit bred at
 * each nest every round; humans standing alone on a nest at the end of a round burn it (scorched ground, never nested
 * again). Their goal 'nests' is met with 7 spaces nested; their meter falls when a nest burns. */
(function (root) {
  'use strict';
  const R = root.LSContent;
  R.addRace({
    id: 'swarm', name: 'The Swarm', short: 'Swa', one: 'Swarm', order: 5, color: '#9bc23a', glow: '#d9ff8a',
    units: {
      g: { name: 'Broodlings', one: 'Broodling', look: 'Dog-sized, many-legged and fast, with a wet green sheen.' },
      h: { name: 'Brutes', one: 'Brute', look: 'A hunched mound of plates that pushes through walls head first.' },
      f: { name: 'Wing swarms', one: 'Wing swarm', look: 'A buzzing cloud with one shape inside it, never quite still.' }
    },
    node: { name: 'Brood knot', look: 'A pulsing knot of roots in a doorway, warm to the touch.' },
    motive: { text: 'To breed and cover the city in nests.', goal: { type: 'nests', n: 7 }, targets: ['hood', 'under'],
      line: 'They take the city when 7 of its spaces are nests.' },
    weapon: { text: 'Numbers: each nest breeds more of them every round.' },
    weakness: { text: 'Fire: once you know them, a nest you burn spreads the fire to every nest next to it, and each one counts.', effect: 'fire' },
    acts: ['nest', 'search'],
    fields: { need: ['fierce'], likely: { chase: 2, lure: 2, night: 2, shaken: 1.5 },
      only: { fierce: ['night', 'attacking', 'outnumbering', 'ownGround', 'rubble', 'day'] },
      weights: { fierce: { ownGround: 3, outnumbering: 2 } }, rewardNot: [] },
    meanings: { big: 'Nest site', hood: 'Warm blocks to overgrow', strong: 'Firebreak to hold', under: 'Their tunnels', relay: 'Your link to the other cities', gate: 'Your road out' },
    reshape: 'Nests overgrow spaces into hive ground; each one breeds more of them every round. A burned nest leaves scorched ground that never nests again.',
    bot: { nest: 3, guard: 2, lines: 1, nodes: 1 },
    combos: {
      takers: { id: 'brood-pens', name: 'Brood pens', city: 'swarm', kinds: ['hood'], snatch: 2, nest: true,
        line: 'The snatchers herd people into a neighborhood and the Swarm overgrows it: two taken, and a new nest.' },
      annihilators: { id: 'flushed-out', name: 'Flushed out', city: 'annihilators', kinds: ['hood', 'under', 'strong'], bomb: { dice: 4, hit: 5, hidden: true }, rubble: true,
        line: 'Wing swarms pour into your hiding places and drive everyone into the open; the bombers flatten what is left.' },
      unseen: { id: 'hidden-brood', name: 'Hidden brood', city: 'swarm', kinds: ['hood', 'under', 'big'], nest: true, past: true, breed: 2,
        line: 'Unseen hands plant a nest right under your feet, and it hatches two at once.' },
      chorus: { id: 'swarm-signal', name: 'Swarm signal', city: 'chorus', kinds: ['hood', 'strong', 'under'], wire: true, bomb: { dice: 3, hit: 5, hidden: true },
        line: 'The mind lights a block up like a beacon; the wing swarms come to the light, hidden or not, and the block stays wired.' }
    }
  });
})(typeof window !== 'undefined' ? window : globalThis);
