/* The Architects (stage 2): they strip salvage from everything they destroy and haul it to a build site to raise a
 * Spire. Listed now so the Field Guide counts them as possible; not dealt until stage 2 (playable: false).
 * Hooks waiting for stage 2: act 'strip', terrain 'spire' and cause 'stripped', goal type 'spire'. */
(function (root) {
  'use strict';
  const R = root.LSContent;
  R.addRace({
    id: 'architects', name: 'The Architects', short: 'Arc', one: 'Architect', order: 4, stage: 2, playable: false, color: '#3fb6a8', glow: '#9ff2e4',
    units: { g: { name: 'Engineers', one: 'Engineer' }, h: { name: 'Shield crawlers', one: 'Shield crawler' }, f: { name: 'Builder drones', one: 'Builder drone' } },
    node: { name: 'Survey stake' },
    motive: { text: 'To build a Spire from salvage stripped from everything they destroy.', goal: { type: 'spire', n: 10 }, targets: ['big', 'strong'] },
    weapon: { text: 'No quarter.' },
    weakness: { text: 'Their haulers: ambush a salvage run and the parts upgrade your fighters.', effect: 'haulers' },
    acts: ['strip', 'flatten', 'crater', 'surge', 'burn', 'search'],
    fields: { need: ['walls'], likely: { formation: 2, salvage: 2 } },
    meanings: { big: 'Building site', hood: 'Salvage to protect', strong: 'Power source', under: 'Hauling route', relay: 'Your link to the other cities', gate: 'Your road out' },
    reshape: 'They strip a space for salvage, leaving a stripped shell, and haul the parts to their build site, which grows into a Spire.',
    combos: {}
  });
})(typeof window !== 'undefined' ? window : globalThis);
