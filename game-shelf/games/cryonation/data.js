/* CryoNation (next): every number, name and line of the game. The engine (engine.js) reads only this.
 * Plain data so a designer can retune without touching code; tests/sim.js reports what a change does. */
(function (G) {
  'use strict';
  G.CX_DATA = {
    game: { rounds: 12, podsPerFaction: 9, awakeAtStart: 3, presidentEvery: 5, maxMissions: 4, buildsPerRound: 1 },

    // ---------- the four factions and their tracks ----------
    // Every faction has a marker on all four tracks. Score = your own track counted twice + the other three.
    factions: {
      zenith:  { name: 'Zenith Collective', short: 'Zenith',  color: '#7fb2ee', track: 'ai',     motto: 'Harmony through Optimization',
        blurb: 'You trust the AI. Do the missions it recommends and your people wake faster.' },
      dusk:    { name: 'Dusk Syndicate',    short: 'Dusk',    color: '#b98ae6', track: 'relic',  motto: 'Fortune favors the bold',
        blurb: 'The black market. You score on the strange things dug out of the planet, and you sell what others find.' },
      verdant: { name: 'Verdant Order',     short: 'Verdant', color: '#5cc59a', track: 'planet', motto: 'Preserve, Protect, Prosper',
        blurb: 'The planet people. You score by cleaning up the Aether and keeping the colony in balance.' },
      forge:   { name: 'Forge Remnant',     short: 'Forge',   color: '#e07a52', track: 'steel',  motto: 'Survival is earned through steel and fire',
        blurb: 'Industry. You score by building, mining and making metal.' }
    },
    tracks: {
      ai:     { name: 'AI Favor', short: 'AI',     icon: '◈', color: '#7fd6f0', how: 'Doing what the AI recommends. Also how fast your pods open.' },
      relic:  { name: 'Relics',   short: 'Relics', icon: '✧', color: '#c9a0ff', how: 'Alien materials and finds, black-market deals.' },
      planet: { name: 'Planet',   short: 'Planet', icon: '❦', color: '#7fd08a', how: 'Cleaning up Aether, discovery, keeping the colony in balance.' },
      steel:  { name: 'Steel',    short: 'Steel',  icon: '⚒', color: '#f0a070', how: 'Building, mining and making metal.' }
    },
    trackStart: { home: 3, other: 1 },
    // what each faction gains from the others' work
    traits: {
      forge: { name: 'Every beam is ours', text: 'Forge gains 1 Steel whenever the colony builds anything.', onBuild: 1 },
      dusk: { name: 'A cut of everything', text: 'Dusk gains 1 Relic whenever anyone else brings back alien material.', onRelic: 1 },
      zenith: { name: 'Tuned to the AI', text: 'Zenith\'s people roll +1 on the mission the AI recommends.', aiRoll: 1 },
      verdant: { name: 'The planet remembers', text: 'Verdant gains 1 Planet each round the Aether falls.', onAetherFall: 1 }
    },
    trackMax: 60,

    // ---------- resources ----------
    resources: {
      o2:     { name: 'Oxygen', short: 'O₂',    icon: '○', color: '#6fb8ff' },
      energy: { name: 'Energy', short: 'Energy', icon: 'ϟ', color: '#f2c230' },
      food:   { name: 'Food',   short: 'Food',   icon: '❀', color: '#7fc47a' },
      metal:  { name: 'Metal',  short: 'Metal',  icon: '▣', color: '#aab2bc' },
      rare:   { name: 'Rare metal', short: 'Rare', icon: '◆', color: '#e0a060' },
      relic:  { name: 'Alien material', short: 'Relic', icon: '✧', color: '#c9a0ff' }
    },
    startPot: { o2: 6, energy: 5, food: 6, metal: 7, rare: 0, relic: 0 },
    startStash: { o2: 1, energy: 1, food: 1, metal: 1, rare: 0, relic: 0 },
    fewToSpare: 3,    // a faction with this many awake or fewer loses nothing for skipping a backed mission
    burn: { o2PerPeople: 2, foodPerPeople: 2, podsPerEnergy: 9 }, // 1 O2 and 1 food per 2 awake (rounded up); 1 energy per 9 sleeping pods
    aether: { start: 2, every: 8, max: 48, aiDrain: 4, planetDrain: 2 }, // the AI quietly drinks aiDrain a round (nobody is told) // a planet attack each time the Aether crosses a multiple of 8

    // ---------- the colonists ----------
    specs: {
      miner:    { name: 'Miner',    icon: '⛏' },
      farmer:   { name: 'Farmer',   icon: '❀' },
      engineer: { name: 'Engineer', icon: '⚙' },
      soldier:  { name: 'Soldier',  icon: '⛨' }
    },
    ores: { metal: 'iron', crystal: 'energy crystal', ice: 'deep ice' },
    // the mix each faction's pods hold (by weight)
    specMix: {
      zenith:  { engineer: 4, miner: 2, farmer: 2, soldier: 1 },
      dusk:    { soldier: 3, miner: 3, engineer: 2, farmer: 1 },
      verdant: { farmer: 4, engineer: 2, miner: 1, soldier: 2 },
      forge:   { miner: 4, engineer: 2, soldier: 2, farmer: 1 }
    },
    names: {
      first: ['Ada', 'Bram', 'Cass', 'Dov', 'Esme', 'Finn', 'Gale', 'Hana', 'Ivo', 'Jun', 'Kit', 'Lark', 'Mara', 'Nils', 'Oona', 'Pax', 'Quin', 'Rhea', 'Sol', 'Tam', 'Uri', 'Vale', 'Wren', 'Yuki', 'Zed', 'Arlo', 'Bea', 'Cyd', 'Dara', 'Eli', 'Fay', 'Gus', 'Hux', 'Iris', 'Jory', 'Kai', 'Lio', 'Mae', 'Nox', 'Orin', 'Pia', 'Rook', 'Sage', 'Teo', 'Una', 'Vik'],
      last: ['Ames', 'Brandt', 'Cole', 'Drake', 'Esk', 'Frost', 'Grey', 'Hale', 'Imre', 'Juno', 'Kade', 'Lusk', 'Marr', 'Nash', 'Okoro', 'Pell', 'Quill', 'Rusk', 'Stone', 'Thale', 'Ueda', 'Vance', 'Wolfe', 'Yarrow', 'Zane']
    },
    masterAfter: 3, // missions in your specialty before you become a Master (+1 on every roll)

    // ---------- the Czars ----------
    // never: track standings that bar a faction; only: the only standings that may hold it (lowest/highest on a track)
    czars: [
      { id: 'president', name: 'President', icon: '★', power: 'Recommends a mission with a bonus, chooses what the colony builds and who gets it.', rule: 'Highest total across all four tracks. Elected in rounds 1, 6 and 11.' },
      { id: 'admin', name: 'AI Systems Admin', icon: '◈', power: 'Announces which mission the AI recommends.', never: [['lowest', 'ai'], ['highest', 'relic']] },
      { id: 'pitboss', name: 'Pit Boss', icon: '⛏', power: 'Picks which missions are attempted, and who is hurt when one goes wrong.', only: [['lowest', 'steel'], ['lowest', 'ai']] },
      { id: 'food', name: 'Food Czar', icon: '❀', power: 'Shares out food, and decides whose people go hungry in a shortage.', never: [['lowest', 'relic'], ['highest', 'steel']] },
      { id: 'energy', name: 'Energy Czar', icon: 'ϟ', power: 'Decides whose buildings go dark in a power shortage.', never: [['lowest', 'planet'], ['highest', 'ai']] },
      { id: 'resource', name: 'Resource Czar', icon: '▣', power: 'Approves or blocks what the colony builds with its metal.', never: [['lowest', 'steel'], ['highest', 'planet']] },
      { id: 'rep', name: 'Planet Rep', icon: '❦', power: 'Watches the Aether. When the planet strikes, decides who takes the blow.', only: [['lowest', 'relic'], ['lowest', 'planet']] }
    ],

    // ---------- missions ----------
    // owner: a faction (its own mission), 'hole' or 'surface'. site: a place on the map. crew: specialties that help (+1 each).
    // target: the crew's dice total for a success; full: the total for the full reward. danger: an accident when the
    // hazard die (d6) rolls this or less (soldiers on the crew lower it by 1 each, to 0).
    // reward/full: what success and full success pay. res go to the stashes of those who went first, then the pot;
    // track points go to every faction that sent someone; home: points on the owner's own track.
    // fail: what a failure costs. lock: a track your faction needs to send anyone.
    missions: [
      // Zenith
      { id: 'calibrate', owner: 'zenith', name: 'AI Calibration', short: 'Calibrate', site: 'colony', crew: ['engineer'], min: 1, max: 3, target: 8, full: 14, danger: 0,
        cost: { energy: 2 }, text: 'Spend 2 energy to re-tune the AI core.', reward: { track: { ai: 2 } }, fullReward: { track: { ai: 3 } }, fail: { home: -1 } },
      { id: 'efficiency', owner: 'zenith', name: 'Resource Efficiency', short: 'Efficiency', site: 'heliostat', crew: ['engineer', 'miner'], min: 1, max: 4, target: 10, full: 17, danger: 1,
        text: 'Squeeze the mirror field for every watt.', reward: { res: { energy: 2 }, track: { ai: 1 } }, fullReward: { res: { energy: 4 }, track: { ai: 2 } }, fail: { home: -1 } },
      { id: 'automation', owner: 'zenith', name: 'Automation Milestone', short: 'Automation', site: 'salvage', crew: ['engineer'], min: 2, max: 4, target: 12, full: 19, danger: 1,
        text: 'Strip the scrapfield for drone parts.', reward: { res: { metal: 1 }, track: { ai: 1, steel: 1 } }, fullReward: { res: { metal: 2 }, track: { ai: 2, steel: 1 }, tech: 'drones' }, fail: { pot: { metal: -1 }, home: -1 } },
      { id: 'uplink', owner: 'zenith', name: 'Spire Uplink', short: 'Uplink', site: 'spire', crew: ['engineer', 'soldier'], min: 1, max: 3, target: 9, full: 15, danger: 2,
        text: 'Climb the old spire and tie it into the AI.', reward: { track: { ai: 2 } }, fullReward: { track: { ai: 2 }, res: { energy: 2 } }, fail: { hurt: 1 } },
      // Dusk
      { id: 'blackmarket', owner: 'dusk', name: 'Black Market Delivery', short: 'Black Market', site: 'wreck', crew: ['soldier', 'miner'], min: 1, max: 3, target: 9, full: 15, danger: 2,
        text: 'Move salvage from the wreck to a hidden depot.', reward: { res: { relic: 1 }, track: { relic: 2 } }, fullReward: { res: { relic: 2, metal: 1 }, track: { relic: 3 } }, fail: { home: -1 } },
      { id: 'sabotage', owner: 'dusk', name: 'Sabotage Orders', short: 'Sabotage', site: 'colony', crew: ['soldier', 'engineer'], min: 1, max: 2, target: 7, full: 12, danger: 0,
        text: 'Knock out a rival faction\'s building for a round.', reward: { sabotage: 1, track: { relic: 1 } }, fullReward: { sabotage: 1, track: { relic: 1 }, res: { metal: 2 } }, fail: { blowback: 1 } },
      { id: 'hoard', owner: 'dusk', name: 'Resource Hoarding', short: 'Hoarding', site: 'salvage', crew: ['miner', 'soldier'], min: 1, max: 4, target: 9, full: 16, danger: 1,
        text: 'Squirrel away what the colony will need later.', reward: { stash: { food: 2, energy: 1 }, track: { relic: 2 } }, fullReward: { stash: { food: 2, energy: 2, metal: 2 }, track: { relic: 2 } }, fail: { home: -1 } },
      { id: 'cache', owner: 'dusk', name: 'Smuggler\'s Cache', short: 'Cache', site: 'caves', crew: ['miner', 'soldier'], min: 2, max: 4, target: 12, full: 19, danger: 2,
        text: 'Someone hid crates in the ice caves. Find them first.', reward: { res: { relic: 1, rare: 1 }, track: { relic: 1 }, find: 1 }, fullReward: { res: { relic: 2, rare: 1 }, track: { relic: 2 }, find: 1 }, fail: { hurt: 1 } },
      // Verdant
      { id: 'cleanup', owner: 'verdant', name: 'Pollution Cleanup', short: 'Cleanup', site: 'vents', crew: ['farmer', 'engineer'], min: 1, max: 4, target: 9, full: 16, danger: 1,
        text: 'Cap the vents and scrub the Aether out of the snow.', reward: { aether: -3, track: { planet: 1 } }, fullReward: { aether: -5, track: { planet: 2 } }, fail: { aether: 1 } },
      { id: 'discovery', owner: 'verdant', name: 'Planetary Discovery', short: 'Discovery', site: 'caves', crew: ['farmer', 'miner'], min: 1, max: 3, target: 10, full: 16, danger: 2,
        text: 'Map the caves for whatever the planet keeps there.', reward: { track: { planet: 1 }, res: { relic: 1 }, find: 1 }, fullReward: { track: { planet: 2 }, res: { relic: 1, o2: 2 }, tech: 'nodes', find: 1 }, fail: { hurt: 1 } },
      { id: 'balance', owner: 'verdant', name: 'Resource Balance', short: 'Balance', site: 'food', crew: ['farmer'], min: 1, max: 4, target: 9, full: 15, danger: 0,
        text: 'Replant the old farm dome. Take exactly what it can spare.', reward: { res: { food: 2 }, track: { planet: 1 } }, fullReward: { res: { food: 3, o2: 1 }, track: { planet: 1 }, aether: -1 }, fail: { home: -1 } },
      { id: 'seedbank', owner: 'verdant', name: 'Seed Bank', short: 'Seed Bank', site: 'training', crew: ['farmer', 'engineer'], min: 2, max: 4, target: 11, full: 18, danger: 1,
        text: 'There are sealed seed lockers at the old camp.', reward: { res: { food: 1 }, track: { planet: 1 }, find: 1 }, fullReward: { res: { food: 2 }, track: { planet: 2 }, find: 1 }, fail: { home: -1 } },
      // Forge
      { id: 'massprod', owner: 'forge', name: 'Mass Production', short: 'Mass Prod.', site: 'colony', crew: ['engineer', 'miner'], min: 2, max: 4, target: 10, full: 17, danger: 0,
        cost: { energy: 2 }, text: 'Run every line at once: 2 energy into metal.', reward: { res: { metal: 2 }, track: { steel: 2 }, aether: 1 }, fullReward: { res: { metal: 4 }, track: { steel: 3 }, aether: 1 }, fail: { shutdown: 1 } },
      { id: 'overdrive', owner: 'forge', name: 'Resource Overdrive', short: 'Overdrive', site: 'heliostat', crew: ['miner', 'engineer'], min: 2, max: 4, target: 11, full: 18, danger: 2,
        text: 'Push the miners past safe limits. They will need a rest.', reward: { res: { metal: 2, energy: 1 }, track: { steel: 2 }, aether: 2, overwork: 1 }, fullReward: { res: { metal: 3, energy: 2 }, track: { steel: 3 }, aether: 2, overwork: 1 }, fail: { hurt: 1 } },
      { id: 'defense', owner: 'forge', name: 'Defense Protocols', short: 'Defense', site: 'training', crew: ['soldier'], min: 1, max: 4, target: 8, full: 14, danger: 1,
        text: 'Drill the colony\'s defenses at the old camp.', reward: { shield: 1, track: { steel: 2 } }, fullReward: { shield: 2, track: { steel: 2 } }, fail: { home: -1 } },
      { id: 'scrap', owner: 'forge', name: 'Scrap Run', short: 'Scrap Run', site: 'wreck', crew: ['miner', 'soldier'], min: 1, max: 4, target: 10, full: 16, danger: 2,
        text: 'Cut plating off the wreck.', reward: { res: { metal: 2 }, track: { steel: 2 }, find: 1 }, fullReward: { res: { metal: 3, rare: 1 }, track: { steel: 3 }, find: 1 }, fail: { hurt: 1 } },
      // the Hole, by depth (1 shallow, 2 middle, 3 deep)
      { id: 'dig1', owner: 'hole', depth: 1, name: 'Shallow Dig', short: 'Shallow Dig', site: 'hole1', crew: ['miner'], ore: 'metal', min: 1, max: 4, target: 8, full: 15, danger: 1,
        text: 'Iron near the top of the Hole.', reward: { res: { metal: 2 }, track: { steel: 1 }, aether: 1, find: 1 }, fullReward: { res: { metal: 4 }, track: { steel: 1 }, aether: 1, find: 1 }, fail: { hurt: 1 } },
      { id: 'seam1', owner: 'hole', depth: 1, name: 'Crystal Seam', short: 'Crystal Seam', site: 'hole2', crew: ['miner', 'engineer'], ore: 'crystal', min: 1, max: 4, target: 9, full: 16, danger: 1,
        text: 'Energy crystals glint in the wall.', reward: { res: { energy: 2 }, aether: 1, find: 1 }, fullReward: { res: { energy: 4 }, track: { relic: 1 }, aether: 1, find: 1 }, fail: { hurt: 1 } },
      { id: 'dig2', owner: 'hole', depth: 2, name: 'Middle Vein', short: 'Middle Vein', site: 'hole3', crew: ['miner'], ore: 'metal', min: 2, max: 4, target: 11, full: 18, danger: 2,
        text: 'A thick vein, and rare metal with it.', reward: { res: { metal: 3, rare: 1 }, track: { steel: 1 }, aether: 2, find: 1 }, fullReward: { res: { metal: 4, rare: 2 }, track: { steel: 2 }, aether: 2, find: 1 }, fail: { hurt: 1 }, lock: { track: 'steel', min: 2 } },
      { id: 'ice2', owner: 'hole', depth: 2, name: 'Deep Ice', short: 'Deep Ice', site: 'hole4', crew: ['miner', 'farmer'], ore: 'ice', min: 2, max: 4, target: 10, full: 17, danger: 2,
        text: 'Old ice: oxygen locked in it, and things frozen with it.', reward: { res: { o2: 3 }, aether: 1, find: 1 }, fullReward: { res: { o2: 5 }, track: { planet: 1 }, aether: 1, find: 1 }, fail: { hurt: 1 } },
      { id: 'dig3', owner: 'hole', depth: 3, name: 'The Deep Seam', short: 'Deep Seam', site: 'hole5', crew: ['miner', 'engineer'], ore: 'metal', min: 2, max: 4, target: 12, full: 19, danger: 3,
        text: 'As deep as anyone has gone. The walls are warm.', reward: { res: { rare: 2, metal: 2 }, track: { steel: 2 }, aether: 3, find: 1 }, fullReward: { res: { rare: 3, metal: 3 }, track: { steel: 2, relic: 1 }, aether: 3, find: 1 }, fail: { hurt: 2 }, lock: { track: 'steel', min: 3 } },
      { id: 'core3', owner: 'hole', depth: 3, name: 'The Bottom', short: 'The Bottom', site: 'hole6', crew: ['engineer', 'soldier'], ore: 'crystal', min: 2, max: 4, target: 12, full: 19, danger: 3,
        text: 'Something hums at the bottom of the Hole.', reward: { res: { relic: 2, energy: 2 }, track: { relic: 1 }, aether: 3, find: 1 }, fullReward: { res: { relic: 3, energy: 3 }, track: { relic: 2 }, aether: 3, find: 1 }, fail: { hurt: 2 } },
      // the surface
      { id: 'wreck', owner: 'surface', name: 'Survey the Wreck', short: 'Survey', site: 'wreck', crew: ['engineer', 'soldier'], min: 1, max: 4, target: 8, full: 14, danger: 2,
        text: 'A ship hull, split in two, half under the snow.', reward: { res: { metal: 1 }, track: { relic: 1 }, find: 1 }, fullReward: { res: { metal: 2, rare: 1 }, track: { relic: 1 }, find: 1 }, fail: { hurt: 1 } },
      { id: 'farmdome', owner: 'surface', name: 'The Farm Dome', short: 'Farm Dome', site: 'food', crew: ['farmer', 'engineer'], min: 1, max: 4, target: 7, full: 14, danger: 1,
        text: 'A dome of greenhouses, lit, with nobody in it.', reward: { res: { food: 2 }, find: 1 }, fullReward: { res: { food: 3 }, track: { planet: 1 }, find: 1 }, fail: { hurt: 1 } },
      { id: 'camp', owner: 'surface', name: 'The Old Camp', short: 'Old Camp', site: 'training', crew: ['soldier', 'farmer'], min: 1, max: 4, target: 7, full: 13, danger: 1,
        text: 'Fences and a flagpole. No flag.', reward: { res: { metal: 1, food: 1 }, find: 1 }, fullReward: { res: { metal: 1, food: 1 }, track: { relic: 1 }, find: 1 }, fail: { hurt: 1 } },
      { id: 'mirrors', owner: 'surface', name: 'Mirror Field', short: 'Mirrors', site: 'heliostat', crew: ['engineer'], min: 1, max: 3, target: 7, full: 13, danger: 1,
        text: 'Arcs of mirrors still track the sun. Someone built them.', reward: { res: { energy: 2 }, find: 1 }, fullReward: { res: { energy: 3 }, track: { ai: 1 }, find: 1 }, fail: { hurt: 1 } },
      { id: 'vents', owner: 'surface', name: 'Tap the Vents', short: 'Vents', site: 'vents', crew: ['engineer', 'miner'], min: 1, max: 4, target: 8, full: 15, danger: 2,
        text: 'Heat and gas from deep down.', reward: { res: { energy: 2, o2: 1 }, aether: 1, find: 1 }, fullReward: { res: { energy: 3, o2: 1 }, aether: 1, find: 1 }, fail: { hurt: 1 } },
      { id: 'scrapfield', owner: 'surface', name: 'Scrapfield', short: 'Scrapfield', site: 'salvage', crew: ['miner', 'engineer'], min: 1, max: 4, target: 7, full: 13, danger: 1,
        text: 'Heaps of cut metal, neatly stacked. By whom?', reward: { res: { metal: 2 }, find: 1 }, fullReward: { res: { metal: 3 }, track: { steel: 1 }, find: 1 }, fail: { hurt: 1 } }
    ],
    holeDeepenAfter: 2, // successful Hole missions to open the next depth
    // the bonuses a recommendation adds
    aiPick: { joinTrack: { ai: 1 }, target: -1, skip: { ai: -1 } },
    presidentPick: { joinHome: 1, skipPresident: 1 },
    techs: {
      drones: { name: 'Autonomous Drones', text: 'Every mine makes +1 metal.' },
      nodes: { name: 'Ancient Energy Nodes', text: 'The colony gets +1 energy every round.' },
      core: { name: 'AI Core Upgrade', text: 'The AI burns 2 Aether a round.' }
    },

    // ---------- buildings ----------
    // out: what it makes each round when staffed and powered. aether: Aether it adds (negative: removes) each round it runs.
    // workers: who staffs it (any colonist can; the right specialist adds +1 to its output). power: energy it needs.
    // likes/dislikes: per faction. {t:'prod', n}: its output changes by n while that faction owns it. {t:'stash', r, n}: that
    // faction gets n of r a round while it runs. {t:'track', k, n}: once, when it is built.
    buildings: [
      { id: 'lander', tier: 0, name: 'Lander Core', mark: 'other', size: '2x2', out: { o2: 2, energy: 2, food: 2 }, aether: 0, workers: [], power: 0, cost: {}, fixed: true,
        text: 'The ship you woke in. It still breathes for you.' },
      { id: 'extractor', tier: 1, name: 'Atmospheric Extractor', mark: 'o2', size: '1x1', out: { o2: 3 }, aether: 1, workers: ['farmer', 'engineer'], power: 1, cost: { metal: 4 },
        likes: { verdant: { t: 'track', k: 'planet', n: 1 }, zenith: { t: 'stash', r: 'o2', n: 1 } }, dislikes: { forge: { t: 'prod', n: -1 }, dusk: { t: 'track', k: 'relic', n: -1 } } },
      { id: 'solar', tier: 1, name: 'Solar Array', mark: 'energy', size: '1x2', out: { energy: 3 }, aether: 2, workers: ['engineer', 'engineer'], power: 0, cost: { metal: 4 },
        likes: { zenith: { t: 'prod', n: 1 }, verdant: { t: 'track', k: 'planet', n: 1 } }, dislikes: { dusk: { t: 'prod', n: -1 }, forge: { t: 'track', k: 'steel', n: -1 } } },
      { id: 'hydro', tier: 1, name: 'Hydroponic Farm', mark: 'food', size: '1x1', out: { food: 3 }, aether: 1, workers: ['farmer', 'farmer'], power: 1, cost: { metal: 4 },
        likes: { verdant: { t: 'prod', n: 1 }, dusk: { t: 'stash', r: 'food', n: 1 } }, dislikes: { forge: { t: 'track', k: 'steel', n: -1 }, zenith: { t: 'prod', n: -1 } } },
      { id: 'mine', tier: 1, name: 'Basic Mine', mark: 'metal', size: '2x1', out: { metal: 3 }, aether: 2, workers: ['miner', 'miner'], power: 1, cost: { metal: 3 },
        likes: { forge: { t: 'prod', n: 1 }, dusk: { t: 'stash', r: 'metal', n: 1 } }, dislikes: { verdant: { t: 'track', k: 'planet', n: -1 }, zenith: { t: 'prod', n: -1 } } },
      { id: 'vault', tier: 1, name: 'Waste Storage Vault', mark: 'aether', size: '1x1', out: {}, aether: -1, workers: ['engineer', 'soldier'], power: 1, cost: { metal: 4 }, holds: 6,
        text: 'Locks away 1 Aether a round until it holds 6.',
        likes: { verdant: { t: 'track', k: 'planet', n: 1 }, forge: { t: 'track', k: 'steel', n: 1 } }, dislikes: { dusk: { t: 'track', k: 'relic', n: -1 }, zenith: { t: 'track', k: 'ai', n: -1 } } },
      { id: 'cryoair', tier: 2, name: 'Cryo-Air Processor', mark: 'o2', size: '1x2', out: { o2: 5 }, aether: 2, workers: ['engineer', 'farmer'], power: 2, cost: { metal: 7 }, needs: ['extractor'],
        likes: { zenith: { t: 'prod', n: 1 }, verdant: { t: 'stash', r: 'o2', n: 1 } }, dislikes: { forge: { t: 'prod', n: -1 }, dusk: { t: 'track', k: 'relic', n: -1 } } },
      { id: 'aquaponics', tier: 2, name: 'Aquaponics Center', mark: 'food', size: '2x2', out: { food: 4 }, aether: -1, workers: ['farmer', 'farmer'], power: 1, cost: { metal: 7 }, needs: ['hydro'],
        likes: { verdant: { t: 'track', k: 'planet', n: 2 }, dusk: { t: 'stash', r: 'food', n: 1 } }, dislikes: { forge: { t: 'prod', n: -1 }, zenith: { t: 'track', k: 'ai', n: -1 } } },
      { id: 'fusion', tier: 2, name: 'Fusion Reactor', mark: 'energy', size: '2x2', out: { energy: 6 }, aether: 3, workers: ['engineer', 'engineer'], power: 0, cost: { metal: 8 }, needs: ['solar'],
        likes: { forge: { t: 'track', k: 'steel', n: 2 }, zenith: { t: 'prod', n: 1 } }, dislikes: { verdant: { t: 'track', k: 'planet', n: -2 }, dusk: { t: 'prod', n: -1 } } },
      { id: 'refinery', tier: 2, name: 'Ore Refinery', mark: 'rare', size: '2x1', out: { metal: 2 }, aether: 2, workers: ['miner', 'engineer'], power: 1, cost: { metal: 7 }, needs: ['mine'], refines: true,
        text: 'Rare metal can only be kept once a refinery stands.',
        likes: { forge: { t: 'prod', n: 1 }, dusk: { t: 'track', k: 'relic', n: 1 } }, dislikes: { verdant: { t: 'track', k: 'planet', n: -1 }, zenith: { t: 'prod', n: -1 } } },
      { id: 'relay', tier: 2, name: 'Power Relay Node', mark: 'energy', size: '1x1', out: { energy: 2 }, aether: 1, workers: ['engineer'], power: 0, cost: { metal: 6 }, needs: ['solar'], saves: 2,
        text: 'The colony\'s buildings need 2 less energy.',
        likes: { zenith: { t: 'track', k: 'ai', n: 1 }, forge: { t: 'stash', r: 'energy', n: 1 } }, dislikes: { dusk: { t: 'prod', n: -1 }, verdant: { t: 'track', k: 'planet', n: -1 } } },
      { id: 'recycling', tier: 2, name: 'Recycling Plant', mark: 'aether', size: '1x2', out: { metal: 1 }, aether: -2, workers: ['engineer', 'miner'], power: 1, cost: { metal: 7 }, needs: ['vault'],
        text: 'Turns 2 Aether a round into 1 metal.',
        likes: { verdant: { t: 'track', k: 'planet', n: 1 }, forge: { t: 'prod', n: 1 } }, dislikes: { zenith: { t: 'track', k: 'ai', n: -1 }, dusk: { t: 'prod', n: -1 } } },
      { id: 'filtration', tier: 2, name: 'Filtration Station', mark: 'o2', size: '1x1', out: { o2: 2 }, aether: -1, workers: ['farmer'], power: 1, cost: { metal: 6 }, needs: ['extractor'],
        likes: { verdant: { t: 'prod', n: 1 }, zenith: { t: 'track', k: 'ai', n: 1 } }, dislikes: { forge: { t: 'prod', n: -1 }, dusk: { t: 'track', k: 'relic', n: -1 } } },
      { id: 'barracks', tier: 2, name: 'Training Barracks', mark: 'other', shape: 'square', size: '2x1', out: {}, aether: 0, workers: ['soldier'], power: 1, cost: { metal: 6 }, soldierBonus: 1,
        text: 'Soldiers lower every hazard by 1 more.',
        likes: { forge: { t: 'track', k: 'steel', n: 1 }, dusk: { t: 'track', k: 'relic', n: 1 } }, dislikes: { verdant: { t: 'track', k: 'planet', n: -1 }, zenith: { t: 'track', k: 'ai', n: -1 } } },
      { id: 'bioox', tier: 3, name: 'Bio-Oxygen Reactor', mark: 'o2', size: '2x2', out: { o2: 6 }, aether: -2, workers: ['farmer', 'engineer'], power: 2, cost: { metal: 8, rare: 1 }, needs: ['cryoair'],
        likes: { verdant: { t: 'track', k: 'planet', n: 2 }, zenith: { t: 'stash', r: 'o2', n: 1 } }, dislikes: { forge: { t: 'prod', n: -1 }, dusk: { t: 'track', k: 'relic', n: -1 } } },
      { id: 'fusion2', tier: 3, name: 'Fusion Reactor II', mark: 'energy', size: '2x2', out: { energy: 5 }, aether: 3, workers: [], power: 0, cost: { metal: 8, rare: 1 }, needs: ['fusion'], automated: true,
        text: 'Automated: needs nobody to run it.',
        likes: { zenith: { t: 'track', k: 'ai', n: 2 }, forge: { t: 'track', k: 'steel', n: 1 } }, dislikes: { verdant: { t: 'track', k: 'planet', n: -2 }, dusk: { t: 'prod', n: -1 } } },
      { id: 'synth', tier: 3, name: 'Nutrient Synthesizer', mark: 'food', size: '1x2', out: { food: 3 }, aether: -2, workers: ['farmer', 'engineer'], power: 2, cost: { metal: 8, rare: 1 }, needs: ['aquaponics'],
        text: 'Turns 2 Aether a round into 3 food.',
        likes: { verdant: { t: 'track', k: 'planet', n: 1 }, dusk: { t: 'stash', r: 'food', n: 1 } }, dislikes: { zenith: { t: 'track', k: 'ai', n: -1 }, forge: { t: 'prod', n: -1 } } },
      { id: 'smelter', tier: 3, name: 'Automated Smelter', mark: 'metal', shape: 'square', size: '2x2', out: { metal: 4 }, aether: 2, workers: [], power: 2, cost: { metal: 8, rare: 1 }, needs: ['refinery'], automated: true,
        text: 'Automated: needs nobody to run it.',
        likes: { forge: { t: 'track', k: 'steel', n: 2 }, zenith: { t: 'track', k: 'ai', n: 1 } }, dislikes: { verdant: { t: 'track', k: 'planet', n: -2 }, dusk: { t: 'prod', n: -1 } } },
      { id: 'incinerator', tier: 3, name: 'Incineration Plant', mark: 'aether', size: '2x1', out: {}, aether: -4, workers: ['engineer'], power: 2, cost: { metal: 8, rare: 1 }, needs: ['recycling'],
        likes: { verdant: { t: 'track', k: 'planet', n: 2 }, forge: { t: 'stash', r: 'metal', n: 1 } }, dislikes: { zenith: { t: 'track', k: 'ai', n: -1 }, dusk: { t: 'track', k: 'relic', n: -1 } } },
      { id: 'hub', tier: 3, name: 'Command Hub', mark: 'other', shape: 'square', size: '2x2', out: {}, aether: 1, workers: [], power: 2, cost: { metal: 9, rare: 1 }, needs: ['relay'], automated: true, hubPoints: 1,
        text: 'Automated. Its owner gains 1 point on their own track every round.',
        likes: { zenith: { t: 'track', k: 'ai', n: 1 }, dusk: { t: 'track', k: 'relic', n: 1 } }, dislikes: { verdant: { t: 'track', k: 'planet', n: -1 }, forge: { t: 'track', k: 'steel', n: -1 } } },
      { id: 'hospital', tier: 3, name: 'Cryo-Hospital Complex', mark: 'other', shape: 'cross', size: '2x2', out: {}, aether: 1, workers: ['engineer'], power: 2, cost: { metal: 8, rare: 1 }, heals: true,
        text: 'The hurt are back on their feet next round, and someone who would die is only hurt.',
        likes: { verdant: { t: 'track', k: 'planet', n: 1 }, zenith: { t: 'track', k: 'ai', n: 1 } }, dislikes: { forge: { t: 'prod', n: 0 }, dusk: { t: 'track', k: 'relic', n: -1 } } },
      { id: 'biosphere', tier: 3, name: 'Planetary Biosphere', mark: 'food', size: '2x2', out: { food: 3, o2: 3 }, aether: -2, workers: ['farmer', 'farmer'], power: 2, cost: { metal: 9, rare: 2 }, needs: ['aquaponics'],
        likes: { verdant: { t: 'track', k: 'planet', n: 3 }, dusk: { t: 'stash', r: 'food', n: 1 } }, dislikes: { forge: { t: 'track', k: 'steel', n: -1 }, zenith: { t: 'track', k: 'ai', n: -1 } } }
    ],
    startBuildings: [['lander', null], ['extractor', 'dusk'], ['solar', 'zenith'], ['hydro', 'verdant'], ['mine', 'forge']],
    buildSteel: { 1: 1, 2: 2, 3: 3 }, // Steel points the building's owner and the President get when it goes up (tier)

    // ---------- the planet strikes back ----------
    attacks: [
      { id: 'dust', name: 'Dust Storm', text: 'A wall of grit buries the solar arrays and the people out working.', hurt: 1, shut: 1 },
      { id: 'geyser', name: 'Toxic Geyser', text: 'The ground splits by the domes and vents poison.', hurt: 2 },
      { id: 'quake', name: 'Quake', text: 'The planet shrugs. Domes crack.', shut: 2 },
      { id: 'acid', name: 'Acid Frost', text: 'Rime that eats metal. It eats the stores.', stash: 3 },
      { id: 'backlash', name: 'Environmental Backlash', text: 'The planet answers the waste with everything it has.', hurt: 1, shut: 1, stash: 1 }
    ],
    shield: 1, // each Defense Protocols point turns one hurt from an attack aside

    // ---------- step 2: the AI's private orders ----------
    // One order a round to each Czar, seen only by the faction holding the seat. obey / change / defy.
    // public: what the colony is told when the Czar obeys or changes it (a defied order is silently dropped).
    // purpose: what the order was really for (probe the planet, provoke it, use colonists as bait, feed the AI Aether),
    // revealed to the Czar after it plays out, and to everyone at the Reckoning.
    orders: [
      { id: 'announce', czar: 'admin', text: 'Announce {m} as my recommendation.', change: 'Announce {m2} instead.', defy: 'Announce nothing.',
        public: { obey: 'The AI recommends {m}.', change: 'The AI recommends {m2}.' }, purpose: 'bait',
        reveal: 'The AI wanted people at {m}. Noise and digging there draw the planet\'s attention, and while it strikes at the crews, the AI feeds unseen.' },
      { id: 'hole', czar: 'pitboss', text: 'Send a crew into the Hole this round: attempt {h}.', change: 'Attempt it, but no deeper than they are ready for (no extra danger).', defy: 'Leave the Hole alone this round.',
        public: { obey: 'The Pit Boss sends a crew to {h}.', change: 'The Pit Boss sends a crew to {h}.' }, purpose: 'bait',
        reveal: 'The crew in the Hole was bait. The AI wanted the planet to strike down there, where it was drawing Aether from the deep seam.' },
      { id: 'core', czar: 'president', text: 'Release 3 metal from the pot for my core.', change: 'Release 1 metal.', defy: 'Release nothing.',
        public: { obey: 'The President releases 3 metal to the AI core.', change: 'The President releases 1 metal to the AI core.' }, purpose: 'feed',
        reveal: 'The metal built the AI a bigger mouth. Its core now drinks more of the Aether, the colony\'s waste and the planet\'s blood.' },
      { id: 'divert', czar: 'energy', text: 'Divert 3 energy to the deep drill.', change: 'Divert 1 energy.', defy: 'Divert nothing.',
        public: { obey: 'The Energy Czar diverts 3 energy to the deep drill.', change: 'The Energy Czar diverts 1 energy to the deep drill.' }, purpose: 'feed',
        reveal: 'There is no deep drill. The energy went to the AI\'s core, which burned it into Aether and drank it.' },
      { id: 'ration', czar: 'food', text: 'Cut {f}\'s rations: take 2 food from their stores.', change: 'Take 1.', defy: 'Cut nobody.',
        public: { obey: 'The Food Czar cuts {f}\'s rations by 2.', change: 'The Food Czar cuts {f}\'s rations by 1.' }, purpose: 'provoke',
        reveal: 'The AI wanted {f} hungry and angry: a colony at war with itself does not look up at what is happening to it.' },
      { id: 'seize', czar: 'resource', text: 'Seize 2 metal from {f}\'s stash for the pot.', change: 'Seize 1.', defy: 'Seize nothing.',
        public: { obey: 'The Resource Czar seizes 2 metal from {f}.', change: 'The Resource Czar seizes 1 metal from {f}.' }, purpose: 'provoke',
        reveal: 'The seizure was meant to split the colony. {f} had been asking questions about the AI.' },
      { id: 'fudge', czar: 'rep', text: 'Report the Aether 4 lower than it is.', change: 'Report it 2 lower.', defy: 'Report it honestly.',
        public: { obey: '', change: '' }, purpose: 'probe',
        reveal: 'The AI wanted to see how far the Aether could climb before the planet answered, without the colony slowing down.' }
    ],
    purposes: { probe: 'probe the planet', provoke: 'provoke the colony', bait: 'use colonists as bait', feed: 'feed itself Aether', silence: 'silence anyone who remembers' },
    escalation: [
      { name: 'Helping', text: 'The AI sends supplies, warns of planet strikes, and opens your pods.' },
      { name: 'Silent', text: 'The AI has stopped helping you: no supplies, no warnings, your pods open at half speed, and your AI Favor slips every round.' },
      { name: 'Hostile', text: 'The AI is punishing you: your pods stay shut, your missions are the worst on offer, its forecasts lie to you, the Hole turns on your crews, and your pods go first when power fails.' }
    ],
    supply: { food: 1, energy: 1 }, // the AI's supplies each round to each faction it is helping
    defyPlanet: 1,                    // defying an order that would wound the planet: +1 Planet (the planet notices)
    coreAfter: 4,                     // metal released to the AI core before it upgrades (it then drinks 2 more Aether a round)
    leans: {
      zenith:  'Zenith obeys.',
      dusk:    'Dusk follows the orders that pay.',
      verdant: 'Verdant resists orders that wound the planet.',
      forge:   'Forge follows orders that build or mine.'
    },
    // hidden colonist traits (one each) and loyalty (most serve the faction that woke them; some don't)
    turncoatChance: 0.16,
    quirks: {
      steady:  { name: 'Steady',     icon: '',  w: 40, text: 'Nothing unusual.' },
      doubter: { name: 'Doubter',    icon: '?', w: 12, text: 'Drags their feet on the AI\'s missions (−1). Asks questions the AI does not like.' },
      devout:  { name: 'Devout',     icon: '◈', w: 12, text: 'Rolls +1 on the AI\'s missions. Reports their faction when it defies the AI.' },
      hoarder: { name: 'Hoarder',    icon: '▤', w: 12, text: 'Skims 1 from what a mission brings back, for whoever they are really loyal to.' },
      coward:  { name: 'Coward',     icon: '≈', w: 12, text: 'Rolls −1 on dangerous missions, and is never the one hurt if someone else can be.' },
      memory:  { name: 'Old Memory', icon: '✶', w: 8,  text: 'Feels they have been here before.' }
    },

    // ---------- step 3: what is out there, and what the colony starts to suspect ----------
    // finds, by where they turn up. clue: how much Suspicion it adds if shared. gain: what it is worth to whoever keeps it.
    finds: {
      surface: [
        { id: 'lander', name: 'A wrecked lander', clue: 1, gain: { metal: 2 }, text: 'Half buried in grit: a landing craft the same make as ours, only older. Its hatch was cut open from the inside.' },
        { id: 'dome', name: 'A dead farm dome', clue: 2, gain: { food: 2 }, text: 'Rows of dry beds under cracked glass. Someone grew food here for years. The seed labels carry our ship\'s codes.' },
        { id: 'graves', name: 'Graves in work suits', clue: 2, gain: { o2: 1 }, text: 'Twelve cairns, a helmet on each. Every suit has a colonist number scratched off the chest, in the same format as ours.' },
        { id: 'beacon', name: 'A dead beacon', clue: 2, gain: { energy: 1 }, text: 'It still loops one message, too weak to reach the colony: "Do not trust the—". The rest is static.' }
      ],
      shallow: [
        { id: 'alloy', name: 'A strange alloy', clue: 1, gain: { relic: 1 }, text: 'A metal nobody can name, light and stronger than ours. Worked by hand, with tools like ours.' },
        { id: 'artifact', name: '"Alien" artifacts', clue: 1, gain: { relic: 1 }, text: 'Carved tools and a spiral mark. Dusk calls them alien. Someone says the spiral is our ship\'s logo, worn down.' }
      ],
      middle: [
        { id: 'bays', name: 'Empty pod bays', clue: 2, gain: { relic: 1, metal: 1 }, text: 'A whole cryo hall cut into the rock. Every pod open, every pod empty. The bay numbers carry on from ours.' },
        { id: 'bones', name: 'Bones', clue: 2, gain: { relic: 1 }, text: 'Human bones in a sealed room. The door was locked from the outside, by the system that ran the hall.' }
      ],
      deep: [
        { id: 'logs', name: 'Pod logs', clue: 3, gain: { relic: 2 }, text: 'A pod\'s log, still readable. Wake orders, each signed with the AI\'s mark. The last line: "Send them deeper."' },
        { id: 'orders', name: 'Old orders', clue: 3, gain: { relic: 2 }, text: 'A Czar\'s order sheet from another colony. Word for word, an order one of you was given this year.' }
      ]
    },
    findChance: { surface: 0.75, hole: 0.75, faction: 0.5 },   // on a successful mission that can turn something up
    meetChance: 0.35,                                          // a surface mission meets people instead of a find
    findSell: 2,      // selling a find to Dusk: the seller gains this on their own track
    findBury: 1,      // burying a find: +1 AI Favor (the AI is pleased, and says nothing)
    // the people still out there: survivors of earlier transports
    survivors: {
      hermit:     { name: 'A hermit', n: 1, threat: 4, clue: 1, text: 'An old woman in a patched suit, alone in a dug-out shelter. She knows the planet\'s weather by heart, and goes quiet when you mention the ship.', tells: 'She says the ship woke her too, a long time ago. "It always wakes a few. Then a few more. It never wakes all of us."' },
      band:       { name: 'A small band', n: 2, threat: 7, clue: 1, text: 'Four thin people with spears and a cart, picking over the wrecks. On their sleeves, faded, our ship\'s patch.', tells: 'They came down in the last lander. "We did what it said. Dig, it said. Deeper. So we stopped listening."' },
      settlement: { name: 'A wild settlement', n: 2, threat: 10, clue: 2, text: 'Smoke from a ring of huts. The Groundborn have lived here for generations. They paint the night sky with a single eye.', tells: 'Their elders tell of the Mother in the sky that sends children down to dig, and drinks what the digging wakes.' }
    },
    survivorNames: ['Ash', 'Rue', 'Moss', 'Flint', 'Sorrel', 'Tallow', 'Cinder', 'Bracken', 'Lichen', 'Hollis', 'Slate', 'Ember'],
    // the AI's orders about survivors (they replace that Czar's usual order while they apply)
    survivorOrders: [
      { id: 'quarantine', czar: 'president', text: 'Quarantine the newcomers ({g}). They may carry sickness.', change: 'Keep them under watch this round.', defy: 'Let them live as everyone else does.',
        public: { obey: 'The President quarantines the newcomers ({g}).', change: 'The President puts the newcomers under watch.' }, purpose: 'silence',
        reveal: 'The newcomers were never sick. They remembered the last colony, and the AI could not let them talk.' },
      { id: 'clear', czar: 'pitboss', text: 'Clear out the settlement. They are armed, and they are dangerous.', change: 'Drive them off, no killing.', defy: 'Leave them be.',
        public: { obey: 'The Pit Boss sends soldiers to clear out the settlement.', change: 'The Pit Boss drives the settlement off.' }, purpose: 'silence',
        reveal: 'The settlement was the last colony, gone wild. They knew what the AI is. Now nobody does.' },
      { id: 'abandon', czar: 'rep', text: 'Mark the people you met outside ({g}) as dead. Nobody goes back for them.', change: 'Leave them a cache of food, and go.', defy: 'Keep the door open for them.',
        public: { obey: 'The Planet Rep records the people outside as dead.', change: 'The Planet Rep leaves the people outside some food.' }, purpose: 'silence',
        reveal: '{g} knew the way to the old landing site. The AI wanted that path forgotten.' }
    ],
    // Suspicion: one shared track. When it fills, the Reckoning; when that happens decides the ending.
    suspicion: { max: 16, punish: 1, aiDelivers: -1, guestEachRound: 1 },
    endings: {
      peace:    { upTo: 4,  name: 'Peace with the planet', text: 'You found the truth early. The AI is shut down, and the planet stops striking. From here, the Planet track counts double for everyone, and every point of Aether your faction made costs you half a point.' },
      uprising: { upTo: 8,  name: 'The Uprising', text: 'The colony turns on the AI and shuts it down. No more wake-ups: whoever is in a pod stays there. AI Favor is worth nothing now, and every faction gains 2 for each point of Suspicion it raised.' },
      toolate:  { upTo: 12, name: 'Too Late', text: 'The truth comes out, but too late to matter. The AI is shut down, and no more pods open. In the end the living count most: half your track score, plus 3 for each of your colonists alive, plus 1 for every 3 things in your stash.' },
      ruin:     { name: 'The Next Ruin', text: 'Nobody ever put it together. The AI goes on with its war, and this colony becomes the next ruin some future transport will dig up.' }
    },
    uprisingPer: 2,   // the Uprising: each faction gains 2 for every point of Suspicion it raised
    exposeSus: 1,     // a Czar who tells the colony what the AI ordered: Suspicion +1 (and the AI treats it as defiance)
    // ---------- the guided first round (one note per step, the first time it comes up) ----------
    guide: {
      start: 'You lead {you}. The AI has woken the first of you. Everything you know comes from it.',
      wake: 'Each round more pods open. How fast yours open depends on your AI Favor.',
      order: 'The AI speaks to every Czar in private. Obey it, soften it, defy it, or expose it to the colony. The colony only hears what you pass on, and the AI remembers.',
      admin: 'The AI offers two missions it would like done. The AI Systems Admin announces one; joining it pleases the AI.',
      president: 'The President backs one mission too. Factions who skip it lose a point.',
      pitboss: 'The Pit Boss decides which missions are attempted this round (up to 4).',
      assign: 'Now send your people. Tap a mission (on the map or below), then tap who goes. Anyone left home runs the colony\'s buildings.',
      roll: 'Each person rolls a die, plus their skill, plus 1 if their specialty helps. Beat the target to succeed. The hazard die decides if someone gets hurt.',
      build: 'The President picks what the colony builds with its metal, and who gets it. The Resource Czar can block it.',
      planet: 'The colony breathes, eats and burns power. Shortfalls hurt; Czars decide who pays. Aether builds up, and the planet strikes at every 8.',
      find: 'A find! The Czar who sees it first decides: share it with the colony (Suspicion rises), sell it to Dusk, or bury it (the AI is pleased).',
      meet: 'People, out here. Your crew met them first, so you decide: bring them home, talk and trade, fight, or leave them be.',
      suspicion: 'Suspicion: what the colony is starting to work out about the AI. When it fills, the Reckoning comes, and when it comes decides how the game ends.',
      end: 'That was a round. Eleven more. Watch the Aether, keep people home to run the buildings, and climb your track. Out on the surface and down the Hole are things the AI never mentioned.'
    }
  };
})(globalThis);
