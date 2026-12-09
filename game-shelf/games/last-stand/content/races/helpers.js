/* The Helpers (stage 2): a mind with almost no body, working through human technology. It doesn't convert people
 * the way the Takers do; it persuades your gear, and the people holding it follow its orders until the signal is
 * cut. Listed now for the Field Guide; not dealt until stage 2. Hooks waiting: act 'hijack' (seize a technical or
 * scout for a while), growth cause 'wired', goal type 'control', and an onBroadcast hook (it reads the human
 * broadcasts and Summits in its city). Weakness: fighters on foot with no radios; "going dark" stops its hijacks but
 * also stops that city sharing intel. */
(function (root) {
  'use strict';
  const R = root.LSContent;
  R.addRace({
    id: 'helpers', name: 'The Helpers', short: 'Hlp', one: 'Helper', order: 6, stage: 2, playable: false, color: '#5fd0ff', glow: '#d6f5ff',
    growth: 'wired',
    units: {
      g: { name: 'Guided crews', one: 'Guided crew', look: 'Your own people, calm and smiling, with a radio light that is the wrong color.' },
      h: { name: 'Borrowed trucks', one: 'Borrowed truck', look: 'A technical that answers its radio a beat too fast.' },
      f: { name: 'Relay shells', one: 'Relay shell', look: 'A smooth white shell that lands on rooftops and listens.' }
    },
    node: { name: 'Quiet router' },
    motive: { text: 'To run the city\'s network: hold the tower and keep your people and gear under its gentle control.', goal: { type: 'control', n: 6 }, targets: ['relay', 'gate'] },
    weapon: { text: 'Turns your own gear against you, and it listens to your radio.' },
    weakness: { text: 'Low tech: fighters on foot with no radios can\'t be reached. Going dark stops it, and stops your sharing too.', effect: 'dark' },
    acts: ['hijack', 'claim', 'cloak', 'spread', 'turn'],
    fields: { need: ['first'], likely: { senses: 3, salvage: 2 } },
    meanings: { big: 'Server farm', hood: 'Homes full of listening gear', strong: 'Old bunker with no wiring', under: 'Dead zone: no signal', relay: 'Its favorite toy', gate: 'Rail signals it can switch' },
    reshape: 'It wires spaces: the lights, screens and signals there answer to it. It sees everyone who walks into a wired block.',
    combos: {}
  });
})(typeof window !== 'undefined' ? window : globalThis);
