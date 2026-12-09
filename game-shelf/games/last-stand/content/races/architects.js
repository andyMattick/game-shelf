/* The Architects: they strip salvage from everything they take apart and haul it, by road, to a build site that grows
 * into a Spire. One data file per race (docs/ADDING-CONTENT.md).
 * In public: they lay a build site once (terrain 'spire'), strip spaces into stripped shells (act 'strip'), and every
 * strip loads a hauler that drives the salvage along the roads to the site, a road a round (the humans can ambush it).
 * Their goal 'spire' is met when enough salvage has reached the site; their meter falls when the site is wrecked or a
 * salvage run is ambushed. */
(function (root) {
  'use strict';
  const R = root.LSContent;
  R.addRace({
    id: 'architects', name: 'The Architects', short: 'Arc', one: 'Architect', order: 4, color: '#3fb6a8', glow: '#9ff2e4',
    units: {
      g: { name: 'Engineers', one: 'Engineer', look: 'Tall, careful walkers with tool-arms folded like a pocketknife.' },
      h: { name: 'Shield crawlers', one: 'Shield crawler', look: 'A low tracked hull under a curved plate that hums when struck.' },
      f: { name: 'Builder drones', one: 'Builder drone', look: 'A square frame with four rotors and a grabbing claw underneath.' }
    },
    node: { name: 'Survey stake', look: 'A teal stake with a spinning level on top, humming a single note.' },
    motive: { text: 'To build a Spire from salvage stripped from everything they take apart.', goal: { type: 'spire', n: 6 }, targets: ['big', 'strong'],
      line: 'They take the city when 6 loads of salvage reach their build site and the Spire is finished.' },
    weapon: { text: 'Methodical: shields up, then they take a block apart piece by piece.' },
    weakness: { text: 'Their haulers: once you know them, every salvage run you ambush counts twice and arms two of your fighters with the parts.', effect: 'haulers' },
    acts: ['strip', 'crater', 'search'],
    fields: { need: ['formation'], likely: { salvage: 3, walls: 2, senses: 1.5, fallback: 1.5 },
      only: { formation: ['withHeavy', 'defending', 'attacking', 'stronghold', 'day', 'outnumbered'] },
      weights: { salvage: { always: 2, ownGround: 2 } }, rewardNot: [] },
    meanings: { big: 'Building site: where they would raise the Spire', hood: 'Blocks they strip for parts', strong: 'Power source: two loads of salvage', under: 'Tunnels their haulers can\'t use', relay: 'Your link to the other cities', gate: 'Your road out (and parts to strip)' },
    reshape: 'They strip a space for salvage, leaving a stripped shell, and haul the parts along the roads to their build site, which grows into a Spire stage by stage.',
    bot: { strip: 3, guard: 2, lines: 1, nodes: 1, escort: 2 },
    combos: {
      takers: { id: 'salvage-cages', name: 'Salvage cages', city: 'takers', kinds: ['hood'], bomb: { dice: 2, hit: 5 }, snatch: 2,
        line: 'Builder drones peel the roofs off a neighborhood; the snatchers take two people from the open rooms.' },
      annihilators: { id: 'salvage-strike', name: 'Salvage strike', city: 'architects', kinds: ['strong', 'hood', 'big'], bomb: { dice: 3, hit: 4 }, strip: true, haul: 2,
        line: 'Bombers pound a block in the Architects\' city; if it empties, the crews strip it and haul off the wreck.' },
      unseen: { id: 'ghost-haul', name: 'Ghost haul', city: 'architects', kinds: ['big', 'strong', 'hood', 'under', 'gate'], strip: true, past: true, haul: 2,
        line: 'The invisible ones walk a strip crew past your lines: a block stripped bare and carried off, no fight.' },
      swarm: { id: 'chewed-bare', name: 'Chewed bare', city: 'swarm', kinds: ['hood', 'strong', 'under', 'big'], bomb: { dice: 3, hit: 5, hidden: true }, nest: true,
        line: 'Wing swarms chew through a block and drive out whoever hid there; Architect frames go up and the brood moves in.' },
      chorus: { id: 'switched-signals', name: 'Switched signals', city: 'chorus', kinds: ['gate', 'relay'], cut: true, jam: 1,
        line: 'The mind switches your signals off while Architect crews tear up every road into the space: cut off, and no radio in that city next round.' }
    }
  });
})(typeof window !== 'undefined' ? window : globalThis);
