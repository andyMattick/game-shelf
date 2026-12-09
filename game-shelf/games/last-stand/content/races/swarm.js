/* The Swarm (stage 2): they grow nests that breed more of them every round. Listed now for the Field Guide; not
 * dealt until stage 2. Hooks waiting: act 'nest', growth cause 'hive', goal type 'nests'. */
(function (root) {
  'use strict';
  const R = root.LSContent;
  R.addRace({
    id: 'swarm', name: 'The Swarm', short: 'Swa', one: 'Swarm', order: 5, stage: 2, playable: false, color: '#9bc23a', glow: '#d9ff8a',
    growth: 'hive',
    units: { g: { name: 'Broodlings', one: 'Broodling' }, h: { name: 'Brutes', one: 'Brute' }, f: { name: 'Wing swarms', one: 'Wing swarm' } },
    node: { name: 'Brood knot' },
    motive: { text: 'To breed and cover the city in nests.', goal: { type: 'nests', n: 8 }, targets: ['hood', 'under'] },
    weapon: { text: 'Cocoons its victims.' },
    weakness: { text: 'Fire: burned nests leave scorched ground that never nests again.', effect: 'fire' },
    acts: ['nest', 'snatch', 'pen', 'turn', 'search', 'surge', 'spread'],
    fields: { need: ['prisoners'], likely: { chase: 2, fierce: 2 } },
    meanings: { big: 'Nest site', hood: 'Food for the nests', strong: 'Firebreak to hold', under: 'Their tunnels', relay: 'Your link to the other cities', gate: 'Your road out' },
    reshape: 'Nests overgrow spaces into hive ground. Burned nests leave scorched ground.',
    combos: {}
  });
})(typeof window !== 'undefined' ? window : globalThis);
