/* The Annihilators: they flatten every stronghold and safe house. Strongest early; their supplies thin over time.
 * One data file per race (docs/ADDING-CONTENT.md). */
(function (root) {
  'use strict';
  const R = root.LSContent;
  R.addRace({
    id: 'annihilators', name: 'The Annihilators', short: 'Ann', one: 'Annihilator', order: 2, color: '#d9473b', glow: '#ff8a6a',
    units: {
      g: { name: 'Shock troops', one: 'Shock trooper', look: 'Squat, plated troopers with a ridge of red vents down the spine.' },
      h: { name: 'Siege walkers', one: 'Siege walker', look: 'A four-legged ram with a furnace for a heart.' },
      f: { name: 'Bombers', one: 'Bomber', look: 'A heavy delta wing dripping embers.' }
    },
    node: { name: 'War spike', look: 'A black spike driven into the street, glowing red at the cracks.' },
    motive: { text: 'To wipe out every human stronghold.', goal: { type: 'flatten' }, targets: ['strong', 'hood'],
      line: 'They take the city when every stronghold and safe house is rubble.' },
    weapon: { text: 'No quarter: ignores stronghold walls, and fires on anyone who falls back.' },
    weakness: { text: 'Rubble mazes: fighters in rubble hit them on 3 or more, and routing a gathering point costs them twice.', effect: 'maze' },
    acts: ['flatten', 'crater', 'surge', 'burn', 'search'],
    // their supplies (kept secret on their own device): extra landings early, thinning as the war goes on
    supply: { start: { easy: 10, medium: 14, hard: 18 }, surge: [[3, 2], [7, 1]], rout: 3 },
    fields: { need: ['walls'], likely: { fierce: 2, chase: 2, formation: 2, salvage: 1.5, provoked: 0.3 },   // they rarely rattle: "Provoked by" seldom drawn
      only: { prisoners: ['never'], walls: ['always', 'withHeavy', 'withFlyer', 'night', 'outnumbering', 'attacking'] },
      weights: { chase: { always: 3 }, fierce: { day: 2, attacking: 2 } }, rewardNot: [] },
    meanings: { big: 'Gathering point (their army masses here)', hood: 'Safe house where your fighters hide', strong: 'Human stronghold they try to flatten', under: 'Shelter from bombardment', relay: 'Your link to the other cities', gate: 'Your road out' },
    reshape: 'Their attacks turn buildings, strongholds and safe houses into rubble and burn what they bomb; they crater roads. A city they hit hard becomes a maze of rubble, good for ambushes.',
    bot: { flatten: 3, guard: 1, lines: 2, nodes: 1, crater: 1, rubbleShy: 2 },
    combos: {
      unseen: { id: 'marked-targets', name: 'Marked targets', city: 'annihilators', kinds: ['strong', 'hood', 'under', 'gate', 'relay', 'big'],
        bomb: { dice: 4, hit: 4, hidden: true }, rubble: true,
        line: 'Invisible spotters mark your hiding place; the bombers hit it, hidden or not, and flatten it if it empties.' }
    }
  });
})(typeof window !== 'undefined' ? window : globalThis);
