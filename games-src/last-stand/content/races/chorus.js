/* The Chorus: a machine mind with almost no body of its own: a few smooth shells, and a voice in everything with a
 * radio. It is very polite. It would like to help run your city. One data file per race (docs/ADDING-CONTENT.md).
 * In public: it wires blocks (terrain 'wired': nobody hides there, and it reaches your gear from there), it springs
 * hijacks (a Technical or a Scout of yours turns and follows its orders, still looking like your own, with a tell) and
 * it holds your tower and gateways. In secret (its vault): the gear it has quietly reached (sleepers, sealed as hashes
 * every round), and what it overhears on your radio and at summits in its city. Going dark (a human city order) cuts
 * every signal there: sleepers lost, hijacked gear freed, no new hijacks, but no shared intel or Rally there either.
 * Its goal 'control' is met holding the tower and 2 hijacked units or gateways at once (at least one a hijacked unit). */
(function (root) {
  'use strict';
  const R = root.LSContent;
  R.addRace({
    id: 'chorus', name: 'The Chorus', short: 'Cho', one: 'Chorus shell', order: 6, color: '#5fd0ff', glow: '#e6f8ff',
    growth: 'wired',
    units: {
      g: { name: 'Relay shells', one: 'Relay shell', look: 'A smooth white egg on three thin legs. Its light brightens when you speak, as if it is listening.' },
      h: { name: 'Hub shells', one: 'Hub shell', look: 'A wide, quiet dome on treads, ringed with soft lights that blink in agreement.' },
      f: { name: 'Sky shells', one: 'Sky shell', look: 'A white disc that hangs over a rooftop and turns slowly toward any voice.' }
    },
    node: { name: 'Quiet router', look: 'A pale box on a lamp post, its lights blinking in a polite little rhythm.' },
    motive: { text: 'To run the city\'s network for you: hold the tower and keep your gear under its gentle control.', goal: { type: 'control', n: 2 }, targets: ['relay', 'gate'],
      line: 'It takes the city when it holds the radio tower and controls 2 more of your units or gateways at once, at least one of them your own hijacked gear.' },
    weapon: { text: 'Turns your own gear against you, and listens to your radio.' },
    weakness: { text: 'Silence: once you know it, going dark costs you nothing there (your radio still works for you, but not for it).', effect: 'dark' },
    acts: ['hijack', 'wire', 'listen', 'search'],
    fields: { need: ['senses'], likely: { lure: 2, first: 2, terrain: 1.5, fallback: 1.5 },
      only: { senses: ['always', 'night', 'day', 'attacking', 'withFlyer', 'outnumbering'] },
      weights: { senses: { always: 2 }, reward: { towerDown: 2, gateTaken: 2, beatTrucks: 2 } }, rewardNot: [] },
    meanings: { big: 'Server farm', hood: 'Homes full of listening gear', strong: 'Old bunker with no wiring: safe from it', under: 'Dead zone: no signal', relay: 'Its favorite toy', gate: 'Rail signals it can switch' },
    reshape: 'It wires blocks: their lights, screens and signals answer to it, nobody hides there, and it reaches your gear from there. Your hijacked trucks and drones still look like yours.',
    bot: { wire: 3, hijack: 3, guard: 2, lines: 2, nodes: 1 },
    combos: {
      takers: { id: 'kind-voices', name: 'Kind voices', city: 'takers', kinds: ['hood'], snatch: 2, jam: 1,
        line: 'A kind voice on your radio calls people out into the street, where the snatchers wait. The radio there stays quiet next round.' },
      annihilators: { id: 'guided-bombs', name: 'Guided bombs', city: 'annihilators', kinds: ['big', 'hood', 'strong', 'under', 'relay', 'gate'], bomb: { dice: 3, hit: 3 },
        line: 'The mind guides the bombers in on your own radio beacons: they hit on 3 or more.' },
      unseen: { id: 'blind-spot', name: 'Blind spot', city: 'unseen', kinds: ['strong', 'relay', 'gate'], jam: 1, bomb: { dice: 2, hit: 4, hidden: true },
        line: 'The mind blinds your sensors and your radio there; the Unseen strike in the dark.' }
    }
  });
})(typeof window !== 'undefined' ? window : globalThis);
