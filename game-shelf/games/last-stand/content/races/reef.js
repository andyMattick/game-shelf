/* The Reef: a colony that grows walls. It doesn't want a fight; it wants your city closed in. One data file per race
 * (docs/ADDING-CONTENT.md).
 * In public: walls across roads (every race can build a few; the Reef builds them all war long, up to 2 a round). A
 * wall shuts its road for everyone but its builder; the humans can knock one down (the breach order). Its goal
 * 'enclose' is met when every road into the radio tower and both gateways (the city's ring, C.ring) is walled.
 * Calm until provoked: its "Provoked by" is always "Walls broken". Every wall the humans knock down raises its provoked
 * meter; while the meter is up it is enraged (it hits one better and lands more) and its bot goes after the crews that
 * broke the walls. The meter cools a point a round when no more walls fall. */
(function (root) {
  'use strict';
  const R = root.LSContent;
  R.addRace({
    id: 'reef', name: 'The Reef', short: 'Ref', one: 'Reef builder', order: 8, color: '#e2cf9c', glow: '#fff6dc',
    units: {
      g: { name: 'Tenders', one: 'Tender', look: 'A squat, shell-backed crawler that chews brick and stone and spits it out again as pale, ridged wall.' },
      h: { name: 'Bulwarks', one: 'Bulwark', look: 'A slow slab the size of a bus on dozens of short legs. When it stops, it settles and becomes part of the wall.' },
      f: { name: 'Lantern drifters', one: 'Lantern drifter', look: 'A pale, ribbed bladder that drifts along the wall tops and glows when anything touches the stone.' }
    },
    node: { name: 'Seed stone', look: 'A knob of pale, ridged stone grown out of a wall, warm to the touch and faintly ticking.' },
    motive: { text: 'To wall your city in. They don\'t want a fight; they want every road into your radio tower and your gateways closed.', goal: { type: 'enclose' }, targets: ['relay', 'gate'],
      line: 'They take the city when every road into the radio tower and both gateways is walled shut.' },
    weapon: { text: 'Calm until provoked: they build and avoid fights. Break their walls and they come for you, hard.' },
    weakness: { text: 'Their walls: once you know them, one breach brings down every wall of theirs on that space\'s roads, and the rubble never hurts your crew.', effect: 'breach' },
    acts: ['search'],
    // the whole war is walls: up to 2 a round, no limit worth the name (other races: R.WALL.race)
    walls: { round: 2, war: 60 },
    // the Field Guide: Marks, Motive and Provoked by always (fixed to "Walls broken": their signature); 7 more drawn
    fields: { need: ['provoked'], likely: { formation: 2.5, terrain: 2, fallback: 1.5, salvage: 1.5 },
      only: { provoked: ['wallsBroken'] },
      weights: { formation: { defending: 3, withHeavy: 2 }, terrain: { ownGround: 2, defending: 2 } }, rewardNot: [] },
    meanings: { big: 'Quarry: they chew it into wall stone', hood: 'Homes they wall around, not into', strong: 'A stronghold their walls go around', under: 'A way under their walls', relay: 'What they want walled in', gate: 'What they want walled shut' },
    reshape: 'They build pale, ridged walls across roads. A wall shuts its road for everyone but them. Leave them be and they wall in your tower and your gateways; knock a wall down and they come for you.',
    bot: { guard: 1, lines: 0, nodes: 1, wall: 3 },
    combos: {
      takers: { id: 'walled-street', name: 'Walled street', city: 'takers', kinds: ['hood'], wall: 2, snatch: 2,
        line: 'Walls close a street overnight; the snatchers take two people who can no longer get out.' },
      annihilators: { id: 'killing-ground', name: 'Killing ground', city: 'annihilators', kinds: ['strong', 'hood'], wall: 2, bomb: { dice: 3, hit: 4 },
        line: 'Walls rise around a stronghold, then the bombers pound whoever is trapped inside.' },
      unseen: { id: 'night-masons', name: 'Night masons', city: 'reef', kinds: ['relay', 'gate', 'hood', 'strong'], wall: 3,
        line: 'Unseen hands set wall stones in the dark: three walls go up around the space, right past your lines.' },
      architects: { id: 'quarry-wall', name: 'Quarry wall', city: 'reef', kinds: ['big', 'strong', 'hood', 'gate'], strip: true, wall: 2,
        line: 'Architect crews strip a block bare for stone, and the Reef sets it into walls around it.' },
      swarm: { id: 'hive-wall', name: 'Hive wall', city: 'swarm', kinds: ['hood', 'under', 'big'], nest: true, wall: 2,
        line: 'The Reef walls a block in, and the brood moves in behind the walls.' },
      chorus: { id: 'closed-circuit', name: 'Closed circuit', city: 'reef', kinds: ['relay', 'gate'], wall: 2, jam: 1,
        line: 'The mind cuts your radio while walls rise around the tower or a gateway. The radio there stays quiet next round.' },
      grapes: { id: 'pod-garden', name: 'Pod garden', city: 'grapes', kinds: ['hood', 'big'], wall: 2, snatch: 1,
        line: 'Walls ring a block, and a Grapes tendril reaches in for whoever is trapped there.' }
    }
  });
})(typeof window !== 'undefined' ? window : globalThis);
