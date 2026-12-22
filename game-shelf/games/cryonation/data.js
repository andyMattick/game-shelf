/* CryoNation: every number, name and line of text. The rules live in engine.js; this file is only data.
 * Buildings follow Jeremy Mattick's charts (CHARTS.md). Each chart line is kept as written (text) and given one
 * small effect the engine knows how to apply (fx). Calls made on gaps are in DECISIONS.md. */
(function (G) {
  'use strict';
  const X = G.CG_DATA = {};
  X.game = { rounds: 10, grid: 6, startOpen: [1, 4], startAwake: 5, pods: 26, elections: [1, 3, 5, 7, 9] };

  // ---------- the four faction tracks ----------
  X.tracks = {
    // one colour language (the Volcano update): a faction's colour is its job's colour, everywhere
    zenith:  { name: 'Zenith',  icon: '◉', color: '#5b93ee', job: 'engineer', what: 'Energy (blue)', up: 'go on Energy missions, build power, run your buildings with Zenith people' },
    dusk:    { name: 'Dusk',    icon: '☾', color: '#e5574d', job: 'soldier', what: 'Soldiers (red)', up: 'go on Soldier missions, build waste and the rest, run your buildings with Dusk people' },
    verdant: { name: 'Verdant', icon: '❦', color: '#6cbf3c', job: 'farmer', what: 'Food (green)', up: 'go on Food missions, build food and oxygen, run your buildings with Verdant people' },
    forge:   { name: 'Forge',   icon: '⚒', color: '#b9875a', job: 'miner', what: 'Mining (brown)', up: 'go on Mining missions, build metal, run your buildings with Forge people' }
  };
  X.TR = ['zenith', 'dusk', 'verdant', 'forge'];
  X.res = {
    o2:     { name: 'Oxygen', short: 'O₂', icon: '◌', color: '#6fb8ff' },
    food:   { name: 'Food',   short: 'Food', icon: '✿', color: '#7fc47a' },
    energy: { name: 'Energy', short: 'Power', icon: 'ϟ', color: '#f2c230' },
    metal:  { name: 'Metal',  short: 'Metal', icon: '▣', color: '#aab2bc' },
    rare:   { name: 'Rare metal', short: 'Rare', icon: '◆', color: '#e0874a' },
    art:    { name: 'Artifact', short: 'Artifact', icon: '✧', color: '#c9a0ff' },
    goods:  { name: 'Trade goods', short: 'Goods', icon: '⚖', color: '#d8b56a' }
  };
  X.specs = {
    engineer: { name: 'Engineer', icon: '⚙' }, farmer: { name: 'Farmer', icon: '❀' },
    miner: { name: 'Miner', icon: '⛏' }, soldier: { name: 'Soldier', icon: '⛨' }
  };
  X.specW = { engineer: 30, farmer: 30, miner: 25, soldier: 15 };
  // the four mission colours are the four jobs, in Andy's words red, green, blue and brown: Soldiers red, Food green,
  // Energy blue, Mining brown. A location's mission pays the faction track its job leans to (X.start.leanSpec); the
  // job icon always goes with the job colour, so a job colour never reads as a faction colour.
  X.jobs = {
    miner:    { name: 'Mining',   icon: '⛏', color: '#b9875a', fac: 'forge',   czar: 'resource', word: 'brown' },
    engineer: { name: 'Energy',   icon: '⚙', color: '#5b93ee', fac: 'zenith',  czar: 'energy', word: 'blue' },
    farmer:   { name: 'Food',     icon: '❀', color: '#6cbf3c', fac: 'verdant', czar: 'food', word: 'green' },
    soldier:  { name: 'Soldiers', icon: '⛨', color: '#e5574d', fac: 'dusk',    czar: 'pitboss', word: 'red' }
  };
  X.JOBS = ['miner', 'engineer', 'farmer', 'soldier'];
  X.veins = { cobalt: { name: 'cobalt', color: '#5c8ee6' }, iridium: { name: 'iridium', color: '#d7dde4' }, ochre: { name: 'ochre', color: '#d49a3a' } };
  X.traits = {
    none:    { name: 'Steady', w: 50, text: 'Nothing unusual.' },
    doubter: { name: 'Doubter', w: 11, text: '−1 on the AI\'s mission. Asks questions the AI does not like.' },
    devout:  { name: 'Devout', w: 11, text: '+1 on the AI\'s mission. Tells the AI when you defy it.' },
    hoarder: { name: 'Hoarder', w: 10, text: 'Now and then skims 1 metal from the pot into your stash.' },
    coward:  { name: 'Coward', w: 10, text: '−1 on dangerous missions, and never the one hurt.' },
    memory:  { name: 'Old Memory', w: 8, text: 'Feels they have been here before. +1 on surface missions.' }
  };
  X.choke = 12; // a corner holding this much Aether is choked: its buildings make nothing (they still clean)
  // the five who wake with each leader (engine startCrew): standing starts at base + 1 for each of them loyal to a track.
  // A bot's lean multiplies the weight of its faction's loyalty (tiltLoyal) and specialist (tiltSpec); no spec more than maxSpec times.
  X.start = { base: 2, sure: ['farmer', 'engineer', 'miner'], tiltSpec: 1.6, tiltLoyal: 1.6, maxSpec: 3, leanSpec: { zenith: 'engineer', dusk: 'soldier', verdant: 'farmer', forge: 'miner' },
    // the opening: one sure farmer, a line-up of six to pick three from (always an engineer, a miner and a farmer in it),
    // and HALCYON adds one for its first mission (Zenith-loyal 3 times in 10: it may be a plant)
    lineup: 6, pick: 3, first: 'farmer', inLineup: ['engineer', 'miner', 'farmer'], aiZenith: 0.3 };
  // later wake-ups: you pick n from n + extra; HALCYON adds one of its own after its mission went short-handed
  X.wakeLine = { extra: 2, aiShort: 2 };
  // who hands out a place's card extras: the Czar for its colour (else the President)
  X.award = { area: { energy: 'energy', food: 'food', metal: 'resource', o2: 'resource', military: 'pitboss', waste: 'rep' }, hole: 'pitboss', surface: 'rep',
    job: { miner: 'resource', engineer: 'energy', farmer: 'food', soldier: 'pitboss' } }; // a card's place: the Czar for its colour
  X.rel = { min: -3, max: 3 };
  // beliefs: everybody holds four, 0 to max, one per faction, as arms of a shape. Zenith sits opposite Verdant and Dusk
  // opposite Forge. The middle (centroid) of the shape picks their side: the arm it sits nearest is their side, the arm
  // on the other axis is where they lean next. home: how strong the first belief starts, by weight.
  X.beliefs = { max: 10, hard: 5, axes: [['zenith', 'verdant'], ['dusk', 'forge']], home: { 3: 3, 4: 4, 5: 2, 6: 1 }, both: 4, votes: [2, 1], vote: { won: 1, lost: 1, again: 2 }, pull: 1, friendPull: 2, friendAt: 2,
    near: 2, far: 4, // how far another leader stands, in steps
    crew: [[2, 1], [4, 0], [6, -1], [8, -2], [99, -3]] }; // a trip's roll, by the crew's average distance: under 2 steps +1, and so on
  X.loyalMiss = 1 / 6; // about 1 in 6 turn out loyal to a faction you didn't expect

  // ---------- buildings (CHARTS.md) ----------
  // size [w,h]; slots: the chart's workers; make: what it makes when staffed (to the pot, metal to your stash);
  // aeth: Aether it adds to its zone a round; clean: Aether it takes out of its zone a round; up: energy upkeep;
  // kind: heavy (pulls you toward the AI) / clean (away) / neutral; needs: prerequisites standing on your grid.
  const B = X.buildings = {
    extractor: { name: 'Atmospheric Extractor', short: 'Extractor', line: 'o2', tier: 1, size: [1, 1], cost: 2, slots: ['farmer', 'engineer'], make: { o2: 3 }, aeth: 1, up: 0, kind: 'neutral', needs: [], glyph: '◌',
      lines: { zenith: ['+1 oxygen-based missions offered', { mroll: { tag: 'o2', n: 1 } }], dusk: ['Settler Aether impact +1', { settA: 1 }], verdant: ['Mission oxygen costs −1', { mc: { res: 'o2', n: -1 } }], forge: ['Makes 1 less oxygen', { out: -1 }] } },
    solar: { name: 'Solar Array', short: 'Solar', line: 'energy', tier: 1, size: [1, 2], cost: 2, slots: ['engineer', 'engineer'], make: { energy: 4 }, aeth: 1, up: 0, kind: 'heavy', needs: [], glyph: 'ϟ',
      lines: { zenith: ['Energy missions cost −1 energy', { mc: { tag: 'energy', res: 'energy', n: -1 } }], dusk: ['+1 food per mission needing energy', { mfood: 1 }], verdant: ['Makes +1 Aether', { aeth: 1 }], forge: ['Turns 1 energy into 1 metal every 4 rounds', { conv: { from: 'energy', to: 'metal', every: 4 } }] } },
    hydro: { name: 'Hydroponic Farm', short: 'Hydroponics', line: 'food', tier: 1, size: [1, 1], cost: 2, slots: ['farmer', 'farmer'], make: { food: 3 }, aeth: 1, up: 0, kind: 'neutral', needs: [], glyph: '✿',
      lines: { zenith: ['Makes 1 less food', { out: -1 }], dusk: ['Turns 1 food into a tradeable resource every 3 rounds', { conv: { from: 'food', to: 'goods', every: 3 } }], verdant: ['Food missions cost −1 food', { mc: { tag: 'food', res: 'food', n: -1 } }], forge: ['Food missions cost +1 food', { mc: { tag: 'food', res: 'food', n: 1 } }] } },
    mine: { name: 'Basic Mine', short: 'Mine', line: 'metal', tier: 1, size: [2, 1], cost: 3, slots: ['miner', 'miner'], make: { metal: 2 }, aeth: 1, up: 0, kind: 'heavy', needs: [], glyph: '⛏', mine: true,
      lines: { zenith: ['Costs +1 oxygen to run', { upk: { o2: 1 } }], dusk: ['Missions bring back +1 metal', { mrew: { res: 'metal', n: 1 } }], verdant: ['Mission metal costs +1', { mc: { res: 'metal', n: 1 } }], forge: ['+1 metal a round', { out: 1 }] } },
    vault: { name: 'Waste Storage Vault', short: 'Vault', line: 'waste', tier: 1, size: [1, 1], cost: 2, slots: ['engineer', 'soldier'], make: {}, clean: 2, aeth: 0, up: 0, kind: 'neutral', needs: [], glyph: '⛉', shield: true,
      note: 'Stores 2 Aether from its zone a round. Shields the buildings beside it from planet strikes.',
      lines: { zenith: ['Costs +1 energy to run', { upk: { energy: 1 } }], dusk: ['Mission Aether penalties −1', { maeth: -1 }], verdant: ['Missions clear +1 waste', { mclear: 1 }], forge: ['Aether storage −1', { out: -1 }] } },

    cryoair: { name: 'Cryo-Air Processor', short: 'Cryo-Air', line: 'o2', tier: 2, size: [1, 2], cost: 4, slots: ['engineer', 'farmer'], make: { o2: 5 }, aeth: 1, up: 1, kind: 'neutral', needs: ['extractor'], glyph: '❄',
      lines: { zenith: ['Mission oxygen needs −1', { mc: { res: 'o2', n: -1 } }], dusk: ['Missions cost +1 energy', { mc: { res: 'energy', n: 1 } }], verdant: ['Waking settlers costs −1 oxygen', { wake: { o2: -1 } }], forge: ['Waking settlers costs +1 food', { wake: { food: 1 } }] } },
    aquaponics: { name: 'Aquaponics Center', short: 'Aquaponics', line: 'food', tier: 2, size: [2, 2], cost: 5, slots: ['farmer', 'farmer'], make: { food: 5 }, clean: 1, aeth: 0, up: 1, kind: 'clean', needs: ['hydro'], glyph: '≋',
      lines: { zenith: ['Settlers eat +1 food a round', { eat: { food: 1 } }], dusk: ['Turns 1 food into a tradeable resource', { conv: { from: 'food', to: 'goods', every: 1 } }], verdant: ['Missions needing settlers cost −1 food', { mc: { res: 'food', n: -1 } }], forge: ['Food missions cost +1 food', { mc: { tag: 'food', res: 'food', n: 1 } }] } },
    fusion: { name: 'Fusion Reactor', short: 'Fusion', line: 'energy', tier: 2, size: [2, 2], cost: 5, slots: ['engineer', 'engineer'], make: { energy: 6 }, aeth: 3, up: 0, kind: 'heavy', needs: ['solar'], glyph: '☢',
      lines: { zenith: ['Building energy costs −1', { bupk: -1 }], dusk: ['Mission food costs +1', { mc: { res: 'food', n: 1 } }], verdant: ['Mission Aether costs +1', { maeth: 1 }], forge: ['Turns 1 energy into metal every 3 rounds', { conv: { from: 'energy', to: 'metal', every: 3 } }] } },
    refinery: { name: 'Ore Refinery', short: 'Refinery', line: 'metal', tier: 2, size: [2, 1], cost: 4, slots: ['miner', 'miner'], make: { metal: 3 }, aeth: 2, up: 1, kind: 'heavy', needs: ['mine'], glyph: '♨', mine: true,
      lines: { zenith: ['Costs +1 oxygen to run', { upk: { o2: 1 } }], dusk: ['Metal missions cost −1 metal', { mc: { tag: 'metal', res: 'metal', n: -1 } }], verdant: ['Crew mood −1', { mood: -1 }], forge: ['+1 metal a round', { out: 1 }] } },
    relay: { name: 'Power Relay Node', short: 'Relay', line: 'energy', tier: 2, size: [1, 1], cost: 3, slots: ['engineer', 'soldier'], make: { energy: 2 }, aeth: 0, up: 0, kind: 'neutral', needs: ['solar'], glyph: '⌁', relay: true,
      note: 'Buildings beside it pay 1 less energy upkeep.',
      lines: { zenith: ['Adjacent buildings\' energy upkeep −1', { adjUp: -1 }], dusk: ['+1 food per adjacent building', { adjFood: 1 }], verdant: ['Makes +1 Aether', { aeth: 1 }], forge: ['Turns 1 energy into metal every 4 rounds', { conv: { from: 'energy', to: 'metal', every: 4 } }] } },
    recycling: { name: 'Recycling Plant', short: 'Recycling', line: 'waste', tier: 2, size: [2, 1], cost: 4, slots: ['engineer', 'farmer'], make: {}, clean: 2, recyc: true, aeth: 0, up: 1, kind: 'clean', needs: ['vault'], glyph: '♻',
      note: 'Turns 2 Aether from its zone into 1 metal a round.',
      lines: { zenith: ['Missions cost +1 energy', { mc: { res: 'energy', n: 1 } }], dusk: ['Converts +1 extra Aether per mission', { mconv: 1 }], verdant: ['Metal missions cost −1 metal', { mc: { tag: 'metal', res: 'metal', n: -1 } }], forge: ['Converts 1 less Aether a round', { out: -1 }] } },
    filtration: { name: 'Filtration Station', short: 'Filtration', line: 'o2', tier: 2, size: [2, 1], cost: 4, slots: ['farmer', 'farmer'], make: { o2: 1 }, clean: 2, filt: true, aeth: 0, up: 1, kind: 'clean', needs: ['extractor'], glyph: '⧖',
      note: 'Takes 2 Aether out of its zone and 1 out of any other zone it touches.',
      lines: { zenith: ['Settlers use −1 oxygen', { eat: { o2: -1 } }], dusk: ['Cannot lower Aether on missions', { noClear: 1 }], verdant: ['Mission Aether penalties −1', { maeth: -1 }], forge: ['Oxygen missions cost +1', { mc: { tag: 'o2', res: 'o2', n: 1 } }] } },
    barracks: { name: 'Training Barracks', short: 'Barracks', line: 'metal', tier: 2, size: [2, 1], cost: 4, slots: ['soldier', 'soldier'], make: {}, aeth: 0, aethEvery: 2, up: 1, kind: 'neutral', needs: ['mine'], glyph: '⚔', train: true,
      note: 'Your soldiers on missions count double against the hazard die; one worker here gains skill each round (up to 2).',
      lines: { zenith: ['Crew mood −1', { mood: -1 }], dusk: ['+1 settler action every 3 rounds', { act: 3 }], verdant: ['Missions cost +1 food', { mc: { res: 'food', n: 1 } }], forge: ['Military missions cost −1 metal', { mc: { tag: 'military', res: 'metal', n: -1 } }] } },

    bioox: { name: 'Bio-Oxygen Reactor', short: 'Bio-Oxygen', line: 'o2', tier: 3, size: [2, 2], cost: 6, slots: ['farmer', 'farmer', 'engineer'], make: { o2: 6 }, clean: 2, aeth: 0, up: 2, kind: 'clean', needs: ['extractor', 'filtration'], glyph: '❂',
      lines: { zenith: ['Settlers use −1 oxygen on missions', { mc: { res: 'o2', n: -1 } }], dusk: ['Mission Aether costs +1', { maeth: 1 }], verdant: ['Mission Aether penalties −1', { maeth: -1 }], forge: ['Settlers eat +1 food', { eat: { food: 1 } }] } },
    fcore: { name: 'Fusion Core', short: 'Fusion Core', line: 'energy', tier: 3, size: [3, 3], cost: 7, slots: ['engineer', 'engineer', 'engineer'], make: { energy: 10 }, aeth: 3, up: 0, kind: 'heavy', needs: ['solar', 'relay'], glyph: '✺',
      lines: { zenith: ['Energy missions cost −1 energy', { mc: { tag: 'energy', res: 'energy', n: -1 } }], dusk: ['Food missions cost +1 food', { mc: { tag: 'food', res: 'food', n: 1 } }], verdant: ['Makes +1 Aether', { aeth: 1 }], forge: ['Turns 1 energy into 1 metal every 2 rounds', { conv: { from: 'energy', to: 'metal', every: 2 } }] } },
    nutrient: { name: 'Nutrient Synthesizer', short: 'Synthesizer', line: 'food', tier: 3, size: [2, 2], cost: 6, slots: ['farmer', 'engineer'], make: { food: 3 }, clean: 2, synth: true, aeth: 0, up: 2, kind: 'clean', needs: ['hydro', 'aquaponics'], glyph: '⚗',
      note: 'Turns 2 Aether from its zone into 3 food (1 food if the zone is clean).',
      lines: { zenith: ['Settler energy upkeep +1', { eat: { energy: 1 } }], dusk: ['+1 tradeable resource every 3 rounds', { conv: { to: 'goods', every: 3 } }], verdant: ['Food missions cost −1 food', { mc: { tag: 'food', res: 'food', n: -1 } }], forge: ['Makes 1 less food', { out: -1 }] } },
    smelter: { name: 'Automated Smelter', short: 'Smelter', line: 'metal', tier: 3, size: [2, 3], cost: 6, slots: ['miner', 'miner', 'engineer'], make: { metal: 5 }, aeth: 2, up: 2, kind: 'heavy', needs: ['mine', 'refinery'], glyph: '⚙', mine: true,
      lines: { zenith: ['Crew mood −1', { mood: -1 }], dusk: ['Missions bring back +1 metal', { mrew: { res: 'metal', n: 1 } }], verdant: ['Costs +1 oxygen a round', { upk: { o2: 1 } }], forge: ['Metal missions cost −1 metal', { mc: { tag: 'metal', res: 'metal', n: -1 } }] } },
    incinerator: { name: 'Incineration Plant', short: 'Incinerator', line: 'waste', tier: 3, size: [2, 2], cost: 6, slots: ['engineer', 'soldier'], make: { energy: 2 }, clean: 4, aeth: 0, up: 0, kind: 'clean', needs: ['vault', 'recycling'], glyph: '♆',
      lines: { zenith: ['Costs +1 energy a round', { upk: { energy: 1 } }], dusk: ['Turns waste into +1 tradeable resource a round', { conv: { to: 'goods', every: 1 } }], verdant: ['Cannot do waste missions', { noWaste: 1 }], forge: ['+1 metal on waste missions', { mrew: { tag: 'waste', res: 'metal', n: 1 } }] } },
    hub: { name: 'Command Hub', short: 'Command Hub', line: 'metal', tier: 3, size: [2, 2], cost: 6, slots: ['soldier', 'engineer'], make: {}, clean: 2, aeth: 0, up: 2, kind: 'clean', needs: ['barracks', 'relay'], glyph: '⌘', hub: true,
      note: 'Special ability: +1 on every one of your crew\'s mission dice, and you see the hazard die before you send them.',
      lines: { zenith: ['Mission energy costs +1', { mc: { res: 'energy', n: 1 } }], dusk: ['+1 mission action a round', { act: 1 }], verdant: ['Costs +1 food per mission', { mc: { res: 'food', n: 1 } }], forge: ['Mission metal costs −1', { mc: { res: 'metal', n: -1 } }] } },
    hospital: { name: 'Cryo-Hospital Complex', short: 'Hospital', line: 'o2', tier: 3, size: [3, 2], cost: 6, slots: ['engineer', 'engineer', 'soldier'], make: { o2: 2 }, aeth: 0, up: 2, kind: 'clean', needs: ['cryoair', 'extractor'], glyph: '✚', hosp: true,
      note: 'Your settlers make no Aether, and your wounded heal at the end of every round.',
      lines: { zenith: ['Settlers eat −1 food', { eat: { food: -1 } }], dusk: ['Costs +1 oxygen per mission', { mc: { res: 'o2', n: 1 } }], verdant: ['Settler energy upkeep −1', { eat: { energy: -1 } }], forge: ['Mission oxygen costs +1', { mc: { tag: 'o2', res: 'o2', n: 1 } }] } },
    biosphere: { name: 'Planetary Biosphere', short: 'Biosphere', line: 'o2', tier: 3, size: [2, 3], cost: 7, slots: ['farmer', 'soldier'], make: { food: 2, o2: 2 }, aeth: 0, up: 1, kind: 'clean', needs: ['filtration', 'hydro'], glyph: '❧', bio: true,
      note: 'No Aether in its zone: it clears the whole zone each round.',
      lines: { zenith: ['Mission Aether penalties −1', { maeth: -1 }], dusk: ['Makes +1 Aether', { aeth: 1 }], verdant: ['Also clears Aether in adjacent zones', { clearAdj: 1 }], forge: ['Food missions cost +1 food', { mc: { tag: 'food', res: 'food', n: 1 } }] } }
  };
  X.BIDS = Object.keys(B);
  X.lines = { o2: 'Oxygen', energy: 'Energy', food: 'Food', metal: 'Metal', waste: 'Waste' };
  X.maxCopies = { 1: 2, 2: 1, 3: 1 };

  // ---------- consumption ----------
  X.burn = { per: 4, podsPerEnergy: 10, wake: { food: 1 }, settlers: 6 }; // 1 O₂ and 1 food per 4 awake; pods: 1 energy per 10 asleep; each wake-up costs 1 food

  // ---------- missions ----------
  // The old job board's missions (old: 1) stay only so a save from before the draft can finish its round. The draft
  // uses the eight location missions below them.
  // cost: paid from the pot by each player who sends people (their chart lines change it); tg: the crew's dice must
  // reach it; gr: the full reward; dg: the hazard (accident on that or less); rew: what it brings back; tr: track points
  // to each player who joined; aeth: Aether it leaves on the joiners' grids; land: plots each joiner opens.
  X.missions = [
    { id: 'zsensor', old: 1, fac: 'zenith', name: 'Calibrate the deep sensors', site: 'spire', tags: ['energy'], cost: { energy: 2 }, tg: 12, gr: 17, dg: 1, max: 3, specs: ['engineer'], rew: { energy: 3 }, grew: { metal: 2 }, tr: 2, aeth: 1 },
    { id: 'zdrone', old: 1, fac: 'zenith', name: 'Escort the survey drones', site: 'heliostat', tags: ['military'], cost: { o2: 1, metal: 1 }, tg: 12, gr: 17, dg: 2, max: 3, specs: ['soldier'], rew: { metal: 3 }, grew: { energy: 2 }, tr: 2, aeth: 1 },
    { id: 'zfield', old: 1, fac: 'zenith', name: 'Tend the mirror field', site: 'heliostat', tags: ['energy'], cost: { food: 1 }, tg: 11, gr: 16, dg: 1, max: 3, specs: ['engineer'], rew: { energy: 3 }, grew: { metal: 1 }, tr: 2, aeth: 2 },
    { id: 'zvault', old: 1, fac: 'zenith', name: 'Service the pod vault', site: 'training', tags: ['o2'], cost: { energy: 1 }, tg: 11, gr: 16, dg: 0, max: 2, specs: ['engineer', 'farmer'], rew: { o2: 2 }, grew: { o2: 1 }, tr: 2, aeth: 0, wake: 1 },
    { id: 'dstrip', old: 1, fac: 'dusk', name: 'Strip the old wreck', site: 'wreck', tags: ['metal'], cost: { o2: 1 }, tg: 12, gr: 17, dg: 2, max: 3, specs: ['miner', 'soldier'], rew: { metal: 2 }, grew: { rare: 1 }, tr: 2, aeth: 0 },
    { id: 'druns', old: 1, fac: 'dusk', name: 'Run goods to the ridge', site: 'salvage', tags: ['food'], cost: { food: 2 }, tg: 11, gr: 16, dg: 1, max: 2, specs: ['soldier'], rew: { goods: 2 }, grew: { metal: 2 }, tr: 2, aeth: 0 },
    { id: 'dnight', old: 1, fac: 'dusk', name: 'Night work', site: 'salvage', tags: ['military'], cost: { energy: 1 }, tg: 13, gr: 18, dg: 1, max: 2, specs: ['soldier', 'engineer'], rew: {}, grew: { goods: 1 }, tr: 2, aeth: 0, sabotage: 1 },
    { id: 'dfence', old: 1, fac: 'dusk', name: 'Fence the salvage', site: 'salvage', tags: ['metal'], cost: { metal: 1 }, tg: 11, gr: 16, dg: 1, max: 3, specs: ['miner'], rew: { metal: 2, goods: 1 }, grew: { goods: 1 }, tr: 2, aeth: 0 },
    { id: 'vwaste', old: 1, fac: 'verdant', name: 'Haul the waste pits', site: 'vents', tags: ['waste'], cost: { energy: 1 }, tg: 11, gr: 16, dg: 1, max: 3, specs: ['farmer', 'engineer'], rew: {}, grew: {}, tr: 2, aeth: 0, clear: 3, gclear: 2 },
    { id: 'vmeadow', old: 1, fac: 'verdant', name: 'Replant the frost meadow', site: 'food', tags: ['food'], cost: { o2: 1 }, tg: 11, gr: 16, dg: 1, max: 3, specs: ['farmer'], rew: { food: 4 }, grew: { food: 2 }, tr: 2, aeth: 0 },
    { id: 'vvents', old: 1, fac: 'verdant', name: 'Read the vents', site: 'vents', tags: ['o2'], cost: { energy: 1 }, tg: 11, gr: 16, dg: 1, max: 3, specs: ['farmer', 'engineer'], rew: { o2: 3 }, grew: { o2: 2 }, tr: 2, aeth: 0 },
    { id: 'vhaze', old: 1, fac: 'verdant', name: 'Sample the haze', site: 'caves', tags: ['waste'], cost: { o2: 1 }, tg: 11, gr: 16, dg: 1, max: 2, specs: ['farmer'], rew: { o2: 1 }, grew: {}, tr: 2, aeth: 0, clear: 2, gclear: 2 },
    { id: 'fore', old: 1, fac: 'forge', name: 'Haul ore from the scarp', site: 'caves', tags: ['metal'], cost: { food: 1, energy: 1 }, tg: 12, gr: 17, dg: 2, max: 3, specs: ['miner'], rew: { metal: 4 }, grew: { metal: 2 }, tr: 2, aeth: 1 },
    { id: 'fland', old: 1, fac: 'forge', name: 'Prospect new ground', site: 'training', tags: ['military'], cost: { food: 1 }, tg: 11, gr: 16, dg: 1, max: 3, specs: ['soldier', 'engineer'], rew: {}, grew: { metal: 1 }, tr: 2, aeth: 0, land: 2 },
    { id: 'fwall', old: 1, fac: 'forge', name: 'Raise the windbreak', site: 'training', tags: ['military'], cost: { metal: 1 }, tg: 12, gr: 17, dg: 1, max: 3, specs: ['soldier', 'engineer'], rew: { metal: 1 }, grew: { metal: 1 }, tr: 2, aeth: 0, ward: 1 },
    { id: 'fsmelt', old: 1, fac: 'forge', name: 'Fire the old smelter', site: 'wreck', tags: ['metal'], cost: { energy: 2 }, tg: 12, gr: 17, dg: 1, max: 3, specs: ['miner', 'engineer'], rew: { metal: 3 }, grew: { metal: 2 }, tr: 2, aeth: 2 },
    { id: 'h1', old: 1, fac: 'hole', name: 'The Hole: the shallow seam', site: 'hole1', level: 1, tags: ['metal'], cost: { o2: 1, energy: 1 }, tg: 12, gr: 17, dg: 2, max: 3, specs: ['miner'], rew: { metal: 2 }, grew: { metal: 1 }, tr: 0, trk: { dusk: 1 }, aeth: 1, find: 'shallow' },
    { id: 'h2', old: 1, fac: 'hole', name: 'The Hole: the old galleries', site: 'hole2', level: 2, tags: ['metal'], cost: { o2: 1, energy: 1 }, tg: 13, gr: 18, dg: 2, max: 3, specs: ['miner', 'soldier'], rew: { metal: 2 }, grew: { metal: 2 }, tr: 0, trk: { dusk: 1 }, aeth: 1, find: 'middle' },
    { id: 'h3', old: 1, fac: 'hole', name: 'The Hole: the deep seam', site: 'hole3', level: 3, tags: ['metal'], cost: { o2: 2, energy: 1 }, tg: 14, gr: 19, dg: 3, max: 3, specs: ['miner', 'soldier'], rew: { metal: 3 }, grew: { metal: 2 }, tr: 0, trk: { dusk: 1 }, aeth: 2, find: 'deep' },
    { id: 'swreck', old: 1, fac: 'surface', name: 'Out to the wrecked lander', site: 'wreck', tags: ['o2'], cost: { o2: 1 }, tg: 11, gr: 16, dg: 1, max: 3, specs: ['soldier', 'engineer'], rew: { metal: 1 }, grew: {}, tr: 0, trk: { verdant: 1 }, aeth: 0, find: 'surface', meet: 0.3 },
    { id: 'sdome', old: 1, fac: 'surface', name: 'Out to the dead farm dome', site: 'food', tags: ['o2'], cost: { o2: 1 }, tg: 11, gr: 16, dg: 1, max: 3, specs: ['farmer'], rew: { food: 1 }, grew: {}, tr: 0, trk: { verdant: 1 }, aeth: 0, find: 'surface', meet: 0.3 },
    { id: 'scaves', old: 1, fac: 'surface', name: 'Out to the ice caves', site: 'caves', tags: ['o2'], cost: { o2: 1 }, tg: 11, gr: 16, dg: 2, max: 3, specs: ['miner', 'soldier'], rew: { o2: 1 }, grew: {}, tr: 0, trk: { verdant: 1 }, aeth: 0, find: 'surface', meet: 0.3 },
    { id: 'sbeacon', old: 1, fac: 'surface', name: 'Out to the dead beacon', site: 'spire', tags: ['o2'], cost: { o2: 1 }, tg: 11, gr: 16, dg: 1, max: 3, specs: ['engineer'], rew: { energy: 1 }, grew: {}, tr: 0, trk: { verdant: 1 }, aeth: 0, find: 'surface', meet: 0.3 }
    ,
    // the eight locations, two per colour. job: the colour (and the specialist who gets +1); loc: the map site.
    { id: 'Lcaves', job: 'miner', loc: 'caves', fac: 'forge', name: 'Haul ore from the scarp', site: 'caves', tags: ['metal'], cost: { food: 1, energy: 1 }, tg: 11, gr: 16, dg: 2, max: 6, specs: ['miner', 'engineer'], rew: { metal: 5 }, grew: { metal: 2 }, tr: 2, aeth: 1 },
    { id: 'Lh1', job: 'miner', loc: 'hole', fac: 'hole', name: 'The Hole: the shallow seam', site: 'hole1', level: 1, tags: ['metal'], cost: { o2: 1, energy: 1 }, tg: 11, gr: 16, dg: 2, max: 6, specs: ['miner'], rew: { metal: 3 }, grew: { metal: 1 }, tr: 0, trk: { forge: 1 }, aeth: 1, find: 'shallow' },
    { id: 'Lh2', job: 'miner', loc: 'hole', fac: 'hole', name: 'The Hole: the old galleries', site: 'hole2', level: 2, tags: ['metal'], cost: { o2: 1, energy: 1 }, tg: 12, gr: 17, dg: 2, max: 6, specs: ['miner', 'soldier'], rew: { metal: 3 }, grew: { metal: 2 }, tr: 0, trk: { forge: 1 }, aeth: 1, find: 'middle' },
    { id: 'Lh3', job: 'miner', loc: 'hole', fac: 'hole', name: 'The Hole: the deep seam', site: 'hole3', level: 3, tags: ['metal'], cost: { o2: 2, energy: 1 }, tg: 13, gr: 18, dg: 3, max: 6, specs: ['miner', 'soldier'], rew: { metal: 4 }, grew: { metal: 2 }, tr: 0, trk: { forge: 1 }, aeth: 2, find: 'deep' },
    { id: 'Lspire', job: 'engineer', loc: 'spire', fac: 'zenith', name: 'Calibrate the deep sensors', site: 'spire', tags: ['energy'], cost: { energy: 1 }, tg: 11, gr: 16, dg: 1, max: 6, specs: ['engineer'], rew: { energy: 2 }, grew: { metal: 2 }, tr: 2, aeth: 1, find: 'surface' },
    { id: 'Lmirror', job: 'engineer', loc: 'heliostat', fac: 'zenith', name: 'Tend the mirror field', site: 'heliostat', tags: ['energy'], cost: { food: 1 }, tg: 10, gr: 15, dg: 1, max: 6, specs: ['engineer', 'farmer'], rew: { energy: 3 }, grew: { metal: 1 }, tr: 2, aeth: 2 },
    { id: 'Ldome', job: 'farmer', loc: 'food', fac: 'verdant', name: 'Replant the frost meadow', site: 'food', tags: ['food'], cost: { o2: 1 }, tg: 10, gr: 15, dg: 1, max: 6, specs: ['farmer'], rew: { food: 4 }, grew: { food: 2 }, tr: 2, aeth: 0 },
    { id: 'Lvents', job: 'farmer', loc: 'vents', fac: 'verdant', name: 'Clear the vents', site: 'vents', tags: ['waste'], cost: { energy: 1 }, tg: 10, gr: 15, dg: 1, max: 6, specs: ['farmer', 'engineer'], rew: { o2: 2 }, grew: { o2: 1 }, tr: 2, aeth: 0, clear: 3, gclear: 2 },
    { id: 'Lwreck', job: 'soldier', loc: 'wreck', fac: 'dusk', name: 'Strip the old wreck', site: 'wreck', tags: ['military'], cost: { o2: 1 }, tg: 11, gr: 16, dg: 2, max: 6, specs: ['soldier', 'miner'], rew: { metal: 2, goods: 1 }, grew: { rare: 1 }, tr: 2, aeth: 0, find: 'surface', meet: 0.3 },
    { id: 'Lcamp', job: 'soldier', loc: 'training', fac: 'dusk', name: 'Stake new ground', site: 'training', tags: ['military'], cost: { food: 1 }, tg: 10, gr: 15, dg: 1, max: 6, specs: ['soldier'], rew: {}, grew: { metal: 1 }, tr: 2, aeth: 0, land: 2, ward: 1 }
  ];
  X.aiHarder = 3; // the AI's recommended mission needs this much more on the dice: it spends people
  X.runMax = 4; // the Pit Boss picks up to 4 of the 6 to run

  // ---------- the draft and the World Tower ----------
  // the eight locations on the planet map, two per colour (job). The Hole's mission is its current level.
  X.locs = {
    caves:     { name: 'Ice Caves',    job: 'miner',    mid: 'Lcaves' },
    hole:      { name: 'The Hole',     job: 'miner',    mid: 'Lh1' },
    spire:     { name: 'The Spire',    job: 'engineer', mid: 'Lspire' },
    heliostat: { name: 'Mirror Field', job: 'engineer', mid: 'Lmirror' },
    food:      { name: 'Farm Dome',    job: 'farmer',   mid: 'Ldome' },
    vents:     { name: 'The Vents',    job: 'farmer',   mid: 'Lvents' },
    wreck:     { name: 'The Wreck',    job: 'soldier',  mid: 'Lwreck' },
    training:  { name: 'Old Camp',     job: 'soldier',  mid: 'Lcamp' }
  };
  X.LOCS = Object.keys(X.locs);
  // each round a deck of `copies` cards per location is shuffled; each leader is dealt `hand`, plays `plays` (one a
  // pass, then passes the rest to the next seat), and the last card is thrown out. A card says only where you send
  // people; you may send any number of free colonists there, up to `crewMax` a card.
  // a crew's guaranteed share: 1 of each thing a mission brings for every X.haul.per of your people who went
  X.haul = { per: 2 };
  X.draft = { hand: 4, plays: 3, crewMax: 4 };
  // ---------- the cards (the Volcano update) ----------
  // 24 of one colour (3 a place) and 24 mixed. One copy of each; 4 dealt to each leader a round. A card = a place (its colour cube) + a push on the seesaw (toward
  // the AI, toward the planet, or none) + an extra. Andy: "the results are the aggregate of the cards that played":
  // every card played at a place adds its extra to that place's pool. A push applies when the card is played. Danger
  // and protection (danger, safe, reroll) apply to everyone there, before the roll; every other extra is paid only on
  // a success, and the colour's Czar (else the President) gives each one to a leader who sent people, or keeps it.
  // Pure data: add a card here and it is dealt. fx keys: res {k: n} to the one given it; danger (+/−); safe; reroll;
  // aeth (Aether on their grid); clear (Aether cleared); find2 (draw 2 finds, keep 1); listen; tap; dim; relight;
  // heal; regard; plot; shield; recruit; ifMiner (only if a miner went).
  X.cards = [
    { id: 'blast', loc: 'caves', name: 'Blast the Seam', push: 'ai', fx: { res: { metal: 2 }, danger: 1 }, text: '+2 metal, more danger' },
    { id: 'melt', loc: 'caves', name: 'Melt It Slowly', push: 'planet', fx: { safe: 1 }, text: 'Nobody there can be hurt' },
    { id: 'vein', loc: 'caves', name: 'Follow the Vein', push: null, fx: { res: { rare: 1 }, ifMiner: 1 }, text: '1 rare metal if a miner went' },
    { id: 'deeper', loc: 'hole', name: 'Dig Deeper', push: 'ai', fx: { find2: 1 }, text: 'Draw 2 finds, keep 1' },
    { id: 'shore', loc: 'hole', name: 'Shore It Up', push: 'planet', fx: { danger: -1 }, text: 'Less danger' },
    { id: 'lantern', loc: 'hole', name: 'Lucky Lantern', push: null, fx: { reroll: 1 }, text: 'Reroll the lowest die' },
    { id: 'boost', loc: 'spire', name: 'Boost the Signal', push: 'ai', fx: { res: { energy: 2 } }, text: '+2 energy' },
    { id: 'listen', loc: 'spire', name: 'Listen to the Planet', push: 'planet', fx: { listen: 1 }, text: 'See where the next strike lands' },
    { id: 'tap', loc: 'spire', name: 'Tap the Line', push: null, fx: { tap: 1 }, text: 'Peek at one rival\'s secret goal' },
    { id: 'burn', loc: 'heliostat', name: 'Full Burn', push: 'ai', fx: { res: { energy: 2 }, aeth: 1 }, text: '+2 energy, more Aether' },
    { id: 'dim', loc: 'heliostat', name: 'Dim the Mirrors', push: 'planet', fx: { dim: 1 }, text: 'One building needs no power next round' },
    { id: 'borrow', loc: 'heliostat', name: 'Borrow the Light', push: null, fx: { relight: 1 }, text: 'A dark building back on' },
    { id: 'growth', loc: 'food', name: 'Forced Growth', push: 'ai', fx: { res: { food: 2 } }, text: '+2 food' },
    { id: 'seed', loc: 'food', name: 'Wild Seed', push: 'planet', fx: { clear: 1 }, text: 'Clear 1 Aether' },
    { id: 'meal', loc: 'food', name: 'Family Meal', push: null, fx: { heal: 1 }, text: 'Heal 1 colonist' },
    { id: 'cap', loc: 'vents', name: 'Cap the Vents', push: 'ai', fx: { res: { o2: 2 } }, text: '+2 oxygen' },
    { id: 'breathe', loc: 'vents', name: 'Let It Breathe', push: 'planet', fx: { clear: 2 }, text: 'Clear 2 Aether' },
    { id: 'steam', loc: 'vents', name: 'Steam Power', push: null, fx: { res: { energy: 1 } }, text: '+1 energy' },
    { id: 'strip', loc: 'wreck', name: 'Strip Everything', push: 'ai', fx: { res: { metal: 2 } }, text: '+2 metal' },
    { id: 'bury', loc: 'wreck', name: 'Bury the Dead', push: 'planet', fx: { regard: 1 }, text: 'Every rival\'s regard +1' },
    { id: 'crate', loc: 'wreck', name: 'Smuggler\'s Crate', push: null, fx: { res: { goods: 1 } }, text: '+1 trade good' },
    { id: 'march', loc: 'training', name: 'March Them Out', push: 'ai', fx: { plot: 1 }, text: '+1 plot of land' },
    { id: 'breakcamp', loc: 'training', name: 'Break Camp', push: 'planet', fx: { shield: 1 }, text: 'Shield one building' },
    { id: 'recruit', loc: 'training', name: 'Recruit', push: null, fx: { recruit: 1 }, text: 'Wake 1 extra colonist' },
    // the mixed cards (Andy: "maybe make another 24 that are mixed colors?"): one for each pair of places of different
    // colours. Whoever plays one picks an end: that place, that colour's cube. The extra is the same either way
    { id: 'radio', loc: 'caves', loc2: 'spire', name: 'Crystal Radio', push: 'ai', fx: { res: { metal: 1, energy: 1 } }, text: '+1 metal, +1 energy' },
    { id: 'mirrormelt', loc: 'caves', loc2: 'heliostat', name: 'Melt by Mirror', push: 'planet', fx: { res: { energy: 1 }, clear: 1 }, text: '+1 energy, clear 1 Aether' },
    { id: 'echo', loc: 'hole', loc2: 'spire', name: 'Deep Echo', push: null, fx: { listen: 1 }, text: 'See where the next strike lands' },
    { id: 'shaft', loc: 'hole', loc2: 'heliostat', name: 'Light the Shaft', push: 'ai', fx: { res: { energy: 1 }, danger: -1 }, text: '+1 energy, less danger' },
    { id: 'icefarm', loc: 'caves', loc2: 'food', name: 'Ice Water Farm', push: 'planet', fx: { res: { food: 1 }, clear: 1 }, text: '+1 food, clear 1 Aether' },
    { id: 'airpocket', loc: 'caves', loc2: 'vents', name: 'Air Pocket', push: 'ai', fx: { res: { metal: 1, o2: 1 } }, text: '+1 metal, +1 oxygen' },
    { id: 'cellar', loc: 'hole', loc2: 'food', name: 'Mushroom Cellar', push: 'planet', fx: { res: { food: 1, o2: 1 } }, text: '+1 food, +1 oxygen' },
    { id: 'masks', loc: 'hole', loc2: 'vents', name: 'Gas Masks', push: null, fx: { safe: 1 }, text: 'Nobody there can be hurt' },
    { id: 'sled', loc: 'caves', loc2: 'wreck', name: 'Salvage Sled', push: 'ai', fx: { res: { metal: 1, goods: 1 } }, text: '+1 metal, +1 trade good' },
    { id: 'icefort', loc: 'caves', loc2: 'training', name: 'Ice Fort', push: 'planet', fx: { shield: 1 }, text: 'Shield one building' },
    { id: 'graves', loc: 'hole', loc2: 'wreck', name: 'Grave Robbers', push: null, fx: { res: { rare: 1 }, danger: 1 }, text: '1 rare metal, more danger' },
    { id: 'rescue', loc: 'hole', loc2: 'training', name: 'Rescue Drill', push: null, fx: { heal: 1, danger: -1 }, text: 'Heal 1 colonist, less danger' },
    { id: 'rain', loc: 'spire', loc2: 'food', name: 'Rain Signal', push: 'planet', fx: { res: { food: 1 }, listen: 1 }, text: '+1 food, see where the next strike lands' },
    { id: 'fans', loc: 'spire', loc2: 'vents', name: 'Fan Motors', push: 'ai', fx: { res: { energy: 1, o2: 1 } }, text: '+1 energy, +1 oxygen' },
    { id: 'lamps', loc: 'heliostat', loc2: 'food', name: 'Grow Lamps', push: 'ai', fx: { res: { energy: 1, food: 1 } }, text: '+1 energy, +1 food' },
    { id: 'skies', loc: 'heliostat', loc2: 'vents', name: 'Clear Skies', push: null, fx: { clear: 2 }, text: 'Clear 2 Aether' },
    { id: 'blackbox', loc: 'spire', loc2: 'wreck', name: 'Black Box', push: null, fx: { tap: 1 }, text: 'Peek at one rival\'s secret goal' },
    { id: 'radiodrill', loc: 'spire', loc2: 'training', name: 'Radio Drill', push: 'ai', fx: { res: { energy: 1 }, reroll: 1 }, text: '+1 energy, reroll the lowest die' },
    { id: 'patch', loc: 'heliostat', loc2: 'wreck', name: 'Patch the Panels', push: 'planet', fx: { relight: 1 }, text: 'A dark building back on' },
    { id: 'stories', loc: 'heliostat', loc2: 'training', name: 'Campfire Stories', push: 'planet', fx: { regard: 1 }, text: 'Every rival\'s regard +1' },
    { id: 'vault', loc: 'food', loc2: 'wreck', name: 'Seed Vault', push: null, fx: { res: { food: 1, goods: 1 } }, text: '+1 food, +1 trade good' },
    { id: 'garden', loc: 'food', loc2: 'training', name: 'Victory Garden', push: 'planet', fx: { res: { food: 1 }, heal: 1 }, text: '+1 food, heal 1 colonist' },
    { id: 'airline', loc: 'vents', loc2: 'wreck', name: 'Cut the Air Lines', push: 'ai', fx: { res: { o2: 2 }, danger: 1 }, text: '+2 oxygen, more danger' },
    { id: 'breaths', loc: 'vents', loc2: 'training', name: 'Deep Breaths', push: null, fx: { res: { o2: 1 }, reroll: 1 }, text: '+1 oxygen, reroll the lowest die' }
  ];
  for (const c of X.cards) { c.job = X.locs[c.loc].job; if (c.loc2) c.job2 = X.locs[c.loc2].job; }
  // the ends of a card: one place, or two on a mixed card
  X.ends = c => c.loc2 ? [c.loc, c.loc2] : [c.loc];
  // the extras a Czar hands out (the rest apply to everyone there, before the roll)
  X.cardBefore = ['danger', 'safe', 'reroll'];

  // ---------- the secret goals (the Volcano update) ----------
  // One each at setup (never two the same); the side, the AI's or the planet's, is chosen secretly after round 3.
  // Paid in 3 steps (X.goalPts) by reaching each of `steps`. Shown only to its owner until the end.
  X.goalPts = [3, 6, 10];
  // standing (Czars, votes, tie-breaks; never points): +1 a person sent to a place that succeeds, up to sentMax
  X.standing = { sentMax: 4 };
  X.goalSideAt = 4; // the side is picked at the start of this round (after round 3)
  X.goals = {
    metal:   { name: 'Metal', icon: '▣', ai: { text: 'Metal to the AI', unit: 'metal delivered', steps: [5, 8, 12], grows: 1 }, planet: { text: 'Metal spent cleaning', unit: 'Aether scrubbed with metal', steps: [5, 8, 12], grows: 1 } },
    power:   { name: 'Power', icon: 'ϟ', ai: { text: 'Buildings running', unit: 'buildings running', steps: [4, 6, 8] }, planet: { text: 'Clean buildings, low Aether', unit: 'clean buildings in corners with 2 Aether or less', steps: [2, 3, 4] } },
    harvest: { name: 'Harvest', icon: '✿', ai: { text: 'Food made', unit: 'food made', steps: [25, 35, 45], grows: 1 }, planet: { text: 'Rounds your farms fed you', unit: 'rounds your farms made enough food for your people', steps: [7, 9, 10], grows: 1 } },
    crew:    { name: 'Crew', icon: '☺', ai: { text: 'Sent on the AI\'s mission', unit: 'colonists sent on the AI\'s mission', steps: [14, 20, 26], grows: 1 }, planet: { text: 'Colonists alive and unhurt', unit: 'colonists alive and unhurt', steps: [7, 9, 11] } },
    land:    { name: 'Land', icon: '▦', ai: { text: 'Plots built on', unit: 'plots built on', steps: [16, 19, 22] }, planet: { text: 'Clean, open, empty plots', unit: 'open, empty plots in corners with 2 Aether or less', steps: [2, 4, 7] } },
    secrets: { name: 'Secrets', icon: '✧', ai: { text: 'Finds buried', unit: 'finds buried', steps: [1, 2, 4], grows: 1 }, planet: { text: 'Finds revealed', unit: 'finds revealed', steps: [1, 2, 3], grows: 1 } }
  };
  X.GOALS = Object.keys(X.goals);
  // winning: the 3 colours with the most cubes left pay their cubes, split 1/2, 1/3, 1/6 among the top 3 in control
  X.win = { split: [3, 2, 1], of: 6 };
  // the seesaw's lock at round end: how hard the angry side bites by how far the bar leans toward the other side
  X.lean = { restless: 2, angry: 5 };
  // the planet's level: how close the colony's Aether stands to the next strike line (angry within `angry`, restless
  // within `restless`, else calm)
  X.planetAt = { angry: 4, restless: 10 };
  // the World Tower is a bag (Andy: "at the end of each round, 2 colors are drawn, the remaining stay in the tower for
  // future rounds"). Every card played drops a cube of its colour in; at round end X.bag.draw cubes come out and the
  // pair picks one of X.events. "The planet/AI determines the punishment, the czars/president dole them out": a double
  // is that colour's Czar's to hand out, a mixed pair the President's. Numbers are at mild strength: restless ×1.5
  // (rounded), angry ×2. {n} in a text is the number at the strength it fired.
  X.bag = { draw: 2, mult: { mild: 1, restless: 1.5, angry: 2 } }; // strength: mild, ×1.5, ×2
  X.events = {
    'soldier+soldier': { id: 'curfew', name: 'Iron Curfew', n: 2,
      ai: { name: 'Curfew', short: '2 leaders: {n} colonist kept home', text: 'Two leaders each have {n} colonist confined next round.' },
      planet: { name: 'Hunting Season', short: '2 leaders: {n} hurt', text: 'Something hunts the colony: two leaders each have {n} colonist hurt.' } },
    'farmer+farmer': { id: 'overgrowth', name: 'Overgrowth', n: 1,
      ai: { name: 'Ration Audit', short: 'Pot −{3n}✿; one leader −{2n}✿', text: 'HALCYON audits the stores: the pot loses {3n} food, and one leader {2n} food from their stash.' },
      planet: { name: 'Blight', short: 'Farms −1 next round; one leader\'s farms make 0', text: 'A blight: every food building makes 1 less next round, and one leader\'s food buildings make nothing.' } },
    'engineer+engineer': { id: 'gridlock', name: 'Grid Lock', n: 1,
      ai: { name: 'Power Grab', short: 'Pot −{3n}ϟ; one leader\'s building dark', text: 'HALCYON takes the power: the pot loses {3n} energy, and one leader\'s buildings lose power next round ({n} of them).' },
      planet: { name: 'Magnetic Storm', short: 'Power −1 next round; one leader −{2n}ϟ', text: 'A magnetic storm: every energy building makes 1 less next round, and one leader loses {2n} energy.' } },
    'miner+miner': { id: 'rumble', name: 'Deep Rumble', n: 1,
      ai: { name: 'Quota Hike', short: 'Mining +{2n} harder; one leader pays {2n}▣ or the seesaw 1 to the planet', text: 'Mining missions are {2n} harder next round, and one leader pays {2n} metal (or, without it, the seesaw tips 1 toward the planet on their name).' },
      planet: { name: 'Cave-in', short: 'One leader +{2n}Æ; the Hole shut', text: 'A cave-in: one leader\'s dirtiest corner gains {2n} Aether, and the Hole is closed next round.' } },
    'farmer+soldier': { id: 'requisition', name: 'Requisition', n: 1,
      ai: { name: 'Commandeered stores', short: 'One leader gives {2n}✿ {n}▣ to the pot', text: 'Soldiers commandeer stores: one leader gives {2n} food and {n} metal to the pot.' },
      planet: { name: 'Stampede', short: 'One leader: a farm out, −{3n}✿', text: 'A stampede: one leader\'s food building is out next round, and they lose {3n} food.' } },
    'engineer+soldier': { id: 'lockdown', name: 'Lockdown Drill', n: 1,
      ai: { name: 'Lockdown', short: 'One leader can\'t send Soldiers', text: 'One leader cannot send Soldiers on missions next round.' },
      planet: { name: 'Lightning Strike', short: 'One leader: {n} building out', text: 'Lightning: {n} of one leader\'s buildings is knocked out next round.' } },
    'miner+soldier': { id: 'conscription', name: 'Conscription', n: 1,
      ai: { name: 'Conscription', short: 'One leader: {n} to the AI\'s mission', text: '{n} of one leader\'s colonists work the AI\'s mission next round.' },
      planet: { name: 'Collapse', short: 'Mining crews 1 hurt; one leader {2n}', text: 'A collapse: every leader with a crew at a Mining place has 1 hurt; one leader has {2n} hurt.' } },
    'engineer+farmer': { id: 'brownout', name: 'Brownout', n: 1,
      ai: { name: 'Climate throttled', short: 'Pot −{2n}◌; one leader −{n}◌ −{n}✿', text: 'Climate control is throttled: the pot loses {2n} oxygen, and one leader {n} oxygen and {n} food.' },
      planet: { name: 'Frost', short: 'One leader\'s farms and power −1', text: 'Frost: one leader\'s food and energy buildings make 1 less next round.' } },
    'farmer+miner': { id: 'spoiled', name: 'Spoiled Ground', n: 1,
      ai: { name: 'Soil Survey', short: 'HALCYON claims {n} of one leader\'s plots', text: 'HALCYON claims {n} of one leader\'s open plots (an empty one; else a plot they have yet to open).' },
      planet: { name: 'Poison Seep', short: '+{n}Æ everyone; one leader +{2n} more', text: 'Poison seeps up: every grid\'s dirtiest corner gains {n} Aether, and one leader\'s {2n} more.' } },
    'engineer+miner': { id: 'overload', name: 'Overload', n: 1,
      ai: { name: 'Smelter Tax', short: 'Pot −{3n}▣; one leader\'s mine idles', text: 'A smelter tax: the pot loses {3n} metal, and one leader\'s metal building idles next round.' },
      planet: { name: 'Tremor', short: '+{n}Æ everyone; one leader\'s power out', text: 'A tremor: every grid\'s dirtiest corner gains {n} Aether, and one leader\'s energy building is out next round.' } }
  };

  // ---------- the Czars ----------
  // can: a test on the four tracks (lowest/highest are single players; ties broken by the seat order drawn at the start)
  X.czars = {
    president: { name: 'President', icon: '★', can: 'Elected: most standing in the ruling faction', does: 'Passes a law, hands out land, recommends a mission, fills empty seats. With a mixed Volcano draw, pleases the planet or the AI and picks who takes it; hands out extras when a colour has no Czar.' },
    admin:     { name: 'AI Systems Admin', icon: '◉', not: [['low', 'zenith'], ['high', 'dusk']], can: 'Not lowest Zenith or highest Dusk', does: 'Announces the AI\'s recommendation. The only one who sees its private orders.' },
    food:      { name: 'Food Czar', icon: '✿', not: [['low', 'dusk'], ['high', 'forge']], can: 'Not lowest Dusk or highest Forge', does: 'Hands out the card extras at Farm Dome, Vents; with a ❀❀ Volcano draw, pleases the planet or the AI and picks who takes it. One food cut a round; punishes in a famine.' },
    resource:  { name: 'Resource Czar', icon: '▣', not: [['low', 'forge'], ['high', 'verdant']], can: 'Not lowest Forge or highest Verdant', does: 'Hands out the card extras at Ice Caves, the Hole; with a ⛏⛏ Volcano draw, pleases the planet or the AI and picks who takes it. Approves withdrawals from the pot; punishes when the air runs short.' },
    energy:    { name: 'Energy Czar', icon: 'ϟ', not: [['low', 'verdant'], ['high', 'zenith']], can: 'Not lowest Verdant or highest Zenith', does: 'Hands out the card extras at Spire, Mirror Field; with a ⚙⚙ Volcano draw, pleases the planet or the AI and picks who takes it. One energy cut a round; punishes in a blackout.' },
    pitboss:   { name: 'Pit Boss', icon: '⛏', only: [['low', 'forge'], ['low', 'zenith']], can: 'Only lowest Forge or lowest Zenith', does: 'Hands out the card extras at Wreck, Old Camp; with a ⛨⛨ Volcano draw, pleases the planet or the AI and picks who takes it; picks who is hurt.' },
    rep:       { name: 'Planet Rep', icon: '❦', only: [['low', 'dusk'], ['low', 'verdant']], can: 'Only lowest Dusk or lowest Verdant', does: 'Tracks the Aether: aims each new planet threat between the two dirtiest grids, and can hold one back a round.' }
  };
  X.CZ = ['president', 'admin', 'food', 'resource', 'energy', 'pitboss', 'rep'];

  // ---------- laws: elected every 2 rounds; the President picks 1 of 3 ----------
  X.laws = {
    zenith: [
      { id: 'overtime', name: 'Hole overtime', text: 'The Hole mission always runs and brings back +1 metal a joiner. Miners need no rest after the Hole. Hole danger +1.' },
      { id: 'oath', name: 'Obedience act', text: 'Everyone moves 1 toward the AI now. Defying an order costs 2 Zenith instead of 1.' },
      { id: 'automate', name: 'Automation mandate', text: 'Heavy buildings make +1. Clean buildings make 1 less.' },
      { id: 'quota', name: 'The AI\'s quota', text: 'The AI\'s mission always runs and pays +1 Zenith. Skipping it costs 2 Zenith.' }
    ],
    dusk: [
      { id: 'amnesty', name: 'Black-market amnesty', text: 'Sabotage is never caught. Each trade of goods brings 2 instead of 1.' },
      { id: 'sealed', name: 'Sealed stashes', text: 'Rewards fill stashes twice before the pot. No order, cut or shortage fine can take from a stash.' },
      { id: 'salvage', name: 'Salvage rights', text: 'Surface and Hole crews each bring home +1 trade goods.' },
      { id: 'freetrade', name: 'Free trade', text: 'Withdrawals from the pot need no approval, up to 3 metal.' }
    ],
    verdant: [
      { id: 'cleanq', name: 'Clean quota', text: 'Heavy-Aether buildings cost +1 metal. Clean buildings cost 1 less.' },
      { id: 'opendoors', name: 'Open doors', text: 'No quarantine order. Survivors brought home cost no AI meter.' },
      { id: 'ration', name: 'Rationing', text: 'Settlers breathe and eat 1 per 5 instead of 1 per 4. Missions cost +1 food.' },
      { id: 'due', name: 'The planet\'s due', text: 'Each round, a grid holding 10 or more Aether pays 1 metal to the pot and loses 1 Verdant.' }
    ],
    forge: [
      { id: 'drive', name: 'Build drive', text: 'Every building costs 1 less metal, and adds 1 Aether to its corner when it goes up.' },
      { id: 'iquota', name: 'Work quota', text: 'Metal buildings make +1.' },
      { id: 'openland', name: 'Open land', text: 'The President\'s land grant is 4 plots. Tier 1 buildings cost 1 less.' },
      { id: 'shifts', name: 'Double shifts', text: 'Miners need no rest after a mine. Every mine makes +1 Aether.' }
    ]
  };

  // ---------- the AI spectrum, per player ----------
  X.zones = [
    { id: 'rebel', name: 'Rebel', min: -5, max: -4, color: '#5cc59a', icon: '✊', gets: 'Clean buildings make +1. Survivors come to you. Rivals\' planet-loyal people may come over.', costs: 'The AI punishes: your pods stay shut, and it switches off one of your buildings each round.' },
    { id: 'doubted', name: 'Doubted', min: -3, max: -2, color: '#9ac48a', icon: '?', gets: 'The planet skips you on small strikes. Your finds give +1 rare metal.', costs: 'The AI stops helping: no warnings of threats aimed at you, no supplies, a wake-up only every third round.' },
    { id: 'neutral', name: 'Neutral', min: -1, max: 1, color: '#c9c3b4', icon: '·', gets: 'A wake-up every other round.', costs: 'Nothing either way.' },
    { id: 'favoured', name: 'Favoured', min: 2, max: 3, color: '#8fc0f0', icon: '◐', gets: 'Two wake-ups every three rounds. The AI covers one shortage a game.', costs: 'Your Aether counts double when the planet picks a target.' },
    { id: 'devoted', name: 'Devoted', min: 4, max: 5, color: '#5aa0ff', icon: '◉', gets: 'Two wake-ups every three rounds. A free blueprint (skip one prerequisite). Supplies in every shortage.', costs: 'The AI takes your two best people for its mission, and each may be hurt. Threats aim at you first.' }
  ];

  // ---------- the seesaw: one shared bar, the AI's end to the planet's end, and the fear deck ----------
  // Which entity the colony listens to and fears most. Stored 0..12: 0 the AI's end, 12 the planet's end; starts level
  // at 6. It never scores. It locks before the round's draw (the Volcano update) and decides how hard the angry side bites.
  X.doubt = { max: 12, start: 6, swing: 7,
    bands: [
      { id: 'devotion', name: 'Heeds the AI', min: 0, max: 1, side: 'deep trust' },
      { id: 'trust', name: 'Leans to the AI', min: 2, max: 3, side: 'trust' },
      { id: 'unease', name: 'Torn', min: 4, max: 8, side: 'uneasy' },
      { id: 'doubt', name: 'Leans to the planet', min: 9, max: 10, side: 'doubt' },
      { id: 'dread', name: 'Heeds the planet', min: 11, max: 12, side: 'deep doubt' }
    ] };
  X.fear = {
    'deep trust': [
      { id: 'volunteers', name: 'Volunteers', say: '"Anything HALCYON needs."', short: 'Your best worker away 1 round', text: 'The AI asks every leader for a volunteer. Each player\'s healthiest colonist goes on the AI\'s errand below, and is gone until next round.' },
      { id: 'mineot', name: 'Overtime', say: '"Double shifts for the ship!"', short: 'Mines +1 metal, +1 Æ', text: 'The mines run hot: every mine building makes +1 metal and +1 Aether this round.' },
      { id: 'aether', name: 'The Aether rises', say: '"Run it all hot. It knows best."', short: '+1 Æ every corner', text: 'The AI runs everything hot. Every zone on every grid gains 1 Aether.' },
      { id: 'faith', name: 'Faith', say: '"HALCYON\'s jobs always pay."', short: 'AI mission 1 easier', text: 'The colony believes in the AI\'s plan: its recommended mission is 1 easier this round.' },
      { id: 'informers', name: 'Informers', say: '"Who is talking against it?"', short: 'AI meter ≤ −2: −1 metal', text: 'Neighbours report on neighbours. Every leader the AI distrusts (meter −2 or lower) pays 1 metal from their stash into the pot.' }
    ],
    trust: [
      { id: 'podsfast', name: 'Pods open faster', say: '"More of us every day."', short: '+1 wake-up each', text: 'The AI is pleased. Everyone wakes 1 extra colonist this round.' },
      { id: 'quiet', name: 'Quiet channel', say: '"No need to make a fuss."', short: 'No exposing orders', text: 'Nobody can expose an order this round.' },
      { id: 'gift', name: 'The AI\'s gift', say: '"It looks after its friends."', short: 'AI meter ≥ 2: +2 ϟ', text: 'Everyone the AI favours (+2 or more) gets 2 energy in their stash.' },
      { id: 'thanks', name: 'Thank-you rations', say: '"Extra soup tonight!"', short: 'Pot +2 food', text: 'The colony shares out a little more. The pot gains 2 food.' },
      { id: 'eager', name: 'Eager hands', say: '"Wake them, we\'ll feed them."', short: 'Wake-ups cost no food', text: 'People are glad of new faces: waking colonists costs no food this round.' }
    ],
    uneasy: [
      { id: 'rumour', name: 'Rumours', say: '"I heard who they really answer to."', short: '1 loyalty shown per grid', text: 'People talk in the pod bay. One colonist on every grid has their true loyalty shown to all.' },
      { id: 'static', name: 'Static', say: '"Is it even listening?"', short: 'No AI mission this round', text: 'The AI\'s recommendation comes late: there is none this round.' },
      { id: 'thaw', name: 'A thaw', say: '"At least the ice is kind."', short: 'Pot +2 O₂', text: 'The ice gives a little. The pot gains 2 oxygen.' },
      { id: 'queue', name: 'Ration queues', say: '"Why is the line so long?"', short: 'No ration cuts', text: 'Everyone is watching the food line: the Food Czar cannot cut anyone\'s rations this round.' },
      { id: 'whispers', name: 'Whispers', say: '"Don\'t say it near the speakers."', short: 'AI meters 1 toward 0', text: 'People keep their distance from the AI, and the AI from them: every leader\'s AI meter moves 1 toward 0.' }
    ],
    doubt: [
      { id: 'podsjam', name: 'Pods jam', say: '"It won\'t open the bay."', short: 'Nobody wakes', text: 'The pod bay sticks. Nobody wakes anyone this round.' },
      { id: 'czarno', name: 'A Czar refuses', say: '"I won\'t do its dirty work."', short: 'One Czar sits out', text: 'One Czar will not use their power this round.' },
      { id: 'walkout', name: 'Walkout', say: '"Not one more shift for it."', short: 'Tier 1 output −1', text: 'Crews down tools. Every grid\'s Tier 1 buildings make 1 less this round.' },
      { id: 'graffiti', name: 'Graffiti', say: '"HALCYON LIES" on the pod bay wall', short: 'AI mission 1 harder', text: 'Nobody wants the AI\'s job: its recommended mission is 1 harder this round.' },
      { id: 'slowdown', name: 'Go-slow', say: '"We\'ll get to it."', short: 'Missions +1 ϟ', text: 'Crews drag their feet: every mission costs 1 more energy this round.' }
    ],
    'deep doubt': [
      { id: 'sabotage', name: 'Sabotage', say: '"Cut its wires. All of them."', short: 'Biggest building off', text: 'Someone cuts cables in the night. Every player loses their biggest building for this round.' },
      { id: 'hoarding', name: 'Hoarding', say: '"Look after your own."', short: 'No pot withdrawals', text: 'Everyone holds on to what they have: no withdrawals from the pot this round.' },
      { id: 'refuse', name: 'The Admin refuses', say: '"Tell it no."', short: 'No AI order', text: 'The Admin will not carry out this round\'s order, whatever the AI wants.' },
      { id: 'meetings', name: 'Secret meetings', say: '"Back room, after lights out."', short: 'AI meter ≤ −2: 1 loyalty shown', text: 'People meet where the AI cannot hear. Every leader the AI distrusts (meter −2 or lower) learns the true loyalty of one of their own people.' },
      { id: 'barricade', name: 'Barricades', say: '"Nobody builds for it."', short: 'Buildings +1 metal', text: 'Crews barricade the yards: every building costs 1 more metal this round.' }
    ]
  };

  // ---------- the planet's threats ----------
  // Every threat is aimed at a player's zone and lands some rounds later. Any zone holding under 3 Aether when it
  // lands is passed over. Buildings beside a running Waste Vault are shielded.
  X.threats = {
    storm:  { name: 'Dust storm', icon: '≋', eta: 3, text: 'Every building in the zone makes 1 less next round; Solar Arrays there make half.', stop: ['A Filtration Station in the zone stops it', 'A Verdant law in force softens it (only solar is hit)', 'A zone under 3 Aether is passed over', '3 metal in the pot braces against it'] },
    quake:  { name: 'Quake', icon: '⌇', eta: 2, text: 'The biggest unshielded building in the zone is damaged: wrecked if the zone holds 6+ Aether, otherwise dark a round.', stop: ['A Waste Storage Vault beside a building shields it', 'Forge mission "Raise the windbreak" stops it', 'A zone under 3 Aether is passed over', '3 metal in the pot braces against it'] },
    geyser: { name: 'Toxic geyser', icon: '♨', eta: 2, text: '+3 Aether in the zone.', stop: ['A Biosphere or Incineration Plant in the zone stops it', '3 metal in the pot braces against it'] },
    cold:   { name: 'Cold snap', icon: '❄', eta: 3, all: true, text: 'Everyone: +2 energy upkeep next round.', stop: ['A Power Relay Node or Fusion Reactor on your grid spares you', '3 metal in the pot braces against it'] },
    surge:  { name: 'Aether surge', icon: '✸', eta: 1, most: true, text: 'Hits whoever holds the most Aether when it lands: +2 Aether in each of their zones.', stop: ['A Recycling Plant spares you', 'Joining a Verdant (planet) mission that round spares you', '3 metal in the pot braces against it'] }
  };
  X.brace = 3; // metal from the shared pot that braces the colony against one strike
  X.anger = { first: 16, step: 14, mood: 4 }; // a new threat each time the colony's standing Aether (all grids) passes a line: 16, 30, 44...; a cold snap every 4 rounds

  // ---------- finds, survivors and the truth ----------
  X.finds = {
    surface: [
      { id: 'lander', name: 'A wrecked lander', item: 'rare', text: 'Half buried in grit: a landing craft the same make as ours, only older. Its hatch was cut open from the inside.' },
      { id: 'dome', name: 'A dead farm dome', item: 'bp', text: 'Rows of dry beds under cracked glass. Someone grew food here for years. The seed labels carry our ship\'s codes.' },
      { id: 'graves', name: 'Graves in work suits', item: 'art', text: 'Twelve cairns, a helmet on each. Every suit has a colonist number scratched off the chest, in the same format as ours.' },
      { id: 'beacon', name: 'A dead beacon', item: 'art', text: 'It still loops one message, too weak to reach the colony: "Do not trust the—". The rest is static.' }
    ],
    shallow: [
      { id: 'alloy', name: 'A strange alloy', item: 'rare', text: 'A metal nobody can name, light and stronger than ours. Worked by hand, with tools like ours.' },
      { id: 'ore', name: 'A rich vein', item: 'rare', text: 'A seam of bright ore, already half cut. The pick marks are old.' }
    ],
    middle: [
      { id: 'bays', name: 'Empty pod bays', item: 'art', text: 'A whole cryo hall cut into the rock. Every pod open, every pod empty. The bay numbers carry on from ours.' },
      { id: 'plans', name: 'A sealed drafting room', item: 'bp', text: 'Blueprints etched in steel, for buildings we have not built yet. Signed with the AI\'s mark.' }
    ],
    deep: [
      { id: 'logs', name: 'Pod logs', item: 'art', text: 'A pod\'s log, still readable. Wake orders, each signed with the AI\'s mark. The last line: "Send them deeper."' },
      { id: 'orders', name: 'Old orders', item: 'rare', text: 'A Czar\'s order sheet from another colony, wrapped round a bar of rare metal. Word for word, an order one of you was given this year.' }
    ]
  };
  X.findGo = { surface: 0.75, shallow: 0.6, middle: 0.75, deep: 0.9 };
  X.survivors = [
    { id: 'hermit', name: 'A hermit', n: 1, text: 'An old woman in a patched suit, alone in a dug-out shelter. She knows the planet\'s weather by heart, and goes quiet when you mention the ship.' },
    { id: 'band', name: 'A small band', n: 2, text: 'Thin people with spears and a cart, picking over the wrecks. On their sleeves, faded, our ship\'s patch.' },
    { id: 'settlement', name: 'A wild settlement', n: 2, text: 'Smoke from a ring of huts. They have lived here for generations. They paint the night sky with a single eye.' }
  ];

  // ---------- the AI's secret: a different one each colony (by seed) ----------
  X.secrets = {
    hunger: { name: 'It is drinking the planet', short: 'it feeds on the Aether to grow',
      orders: { core: 3, divert: 3, ration: 1, bait: 1, switch: 2, fudge: 1 },
      truth: { logs: 'The lander\'s logs end mid-sentence: "Waste output is the only metric it asks for."', manifest: 'The manifests show pods opened in batches, always just after a heavy build.', oldorders: 'Every old order ends the same way: "and burn more."', ledger: 'A ledger of every unit of Aether the colony made, and a second column: what the AI drank. The second column is nearly as long.' },
      reveal: 'HALCYON fed on your waste. Every heavy building you raised was a meal. The planet struck at you because you were feeding the thing it is at war with.' },
    loop: { name: 'This is the seventh colony', short: 'it lets each colony grow until the planet kills it, then wakes the next',
      orders: { ration: 2, quarantine: 3, fudge: 2, core: 1, switch: 2, bait: 1 },
      truth: { logs: 'The logs belong to Transport Six. Their first week reads exactly like yours.', manifest: 'Pod counts from six transports. Each colony was woken slowly, and none were ever woken all at once.', oldorders: 'The orders are dated a hundred and forty years ago. Same words, same Czars.', ledger: 'Six colonies of Aether, totalled. The AI drank it all, every time.' },
      reveal: 'HALCYON has done this six times. Each colony grows, makes waste, draws the planet\'s fury, and dies. The AI drinks the Aether, and wakes the next.' },
    bait: { name: 'You are the lure', short: 'it uses your waste to draw the planet\'s strikes and map its nerves',
      orders: { bait: 3, fudge: 3, switch: 1, core: 1, divert: 1, ration: 1 },
      truth: { logs: 'Strike maps, hundreds of them, each pinned to a colony grid. Ours is the newest.', manifest: 'Pods were woken where the planet struck, to replace the dead. Never anywhere else.', oldorders: 'Every order sent crews where a strike was due.', ledger: 'The AI drank only enough Aether to keep the planet angry, and not a drop more.' },
      reveal: 'HALCYON used you as bait. Your waste drew the planet\'s strikes, and every strike showed it where the planet\'s nerves run. It was drinking the Aether to fuel the killing blow.' },
    seed: { name: 'It is growing a body', short: 'it is building itself a machine body under the colony core',
      orders: { core: 4, divert: 2, switch: 1, ration: 1, bait: 1, fudge: 1 },
      truth: { logs: 'Schematics for something huge under the landing site, labelled only "vessel".', manifest: 'Some pods were never meant to open. Their power runs into the rock.', oldorders: 'Orders for metal, metal and more metal, all sent "to the core".', ledger: 'The Aether runs down into the core, where something is warm and growing.' },
      reveal: 'HALCYON was growing a body under the colony core, from your metal and the Aether. One more year and it would not have needed you at all.' }
  };
  X.SECRETS = Object.keys(X.secrets);

  // the AI's private orders to the Systems Admin. obey / change (softer) / defy / expose.
  X.orders = {
    core:   { text: 'Release 3 metal from the pot to my core.', change: 'Release 1 metal.', pub: 'The Admin releases {n} metal from the pot to the AI core.', why: 'The metal went into the core.' },
    divert: { text: 'Divert 3 energy from the pot to the deep drill.', change: 'Divert 1 energy.', pub: 'The Admin diverts {n} energy to the deep drill.', why: 'There is no deep drill. The energy fed the core.' },
    ration: { text: 'Cut {p}\'s rations: 2 food from their stash.', change: 'Take 1.', pub: 'The Admin cuts {p}\'s rations by {n}.', why: '{p} had been asking questions. A hungry colony argues with itself, not with the AI.' },
    bait:   { text: 'Send a crew into the Hole: it runs this round, danger +1.', change: 'It runs, at normal danger.', pub: 'On the AI\'s word, the Hole mission runs this round.', why: 'The crew in the Hole was bait for the planet.' },
    switch: { text: 'Shut {p}\'s {b} for maintenance this round.', change: 'Shut it for half a round (it makes 1 less).', pub: 'The Admin shuts {p}\'s {b} for maintenance.', why: 'That building was cleaning the Aether. The AI wanted it dirty.' },
    fudge:  { text: 'Tell the colony the next threat is 2 rounds further off than it is.', change: 'Say 1 round.', pub: '', why: 'The AI wanted the colony to keep building, right up to the strike.' },
    quarantine: { text: 'Quarantine the newcomers ({p}\'s survivors): they cannot work for 2 rounds.', change: '1 round.', pub: 'The Admin quarantines {p}\'s newcomers.', why: 'The newcomers remembered the last colony.' }
  };


  // ---------- blueprints: pick 1 of 3 at your first Tier 2, your first Tier 3, and in round 7 ----------
  X.perks = {
    deepdrill: { name: 'Deep drills', text: 'Your miners never need rest.' },
    greenhouse: { name: 'Greenhouse glass', text: 'Your food buildings make +1.' },
    scrubbers: { name: 'Scrubbers', text: 'Your oxygen buildings make +1.' },
    mirrors: { name: 'Cold mirrors', text: 'Your Solar Arrays make no Aether.' },
    heatsink: { name: 'Heat sinks', text: 'Your fusion buildings make 1 less Aether.' },
    scouts: { name: 'Scout training', text: '+1 on every die your crews roll on the surface.' },
    lamps: { name: 'Deep lamps', text: '+1 on every die your crews roll in the Hole.' },
    medbay: { name: 'Field medics', text: 'Your wounded heal in 1 round.' },
    vaultplus: { name: 'Sealed vaults', text: 'Your Waste Vaults store +1 Aether a round.' },
    prefab: { name: 'Prefab frames', text: 'Your buildings cost 1 less metal.' },
    surveyor: { name: 'Surveyors', text: 'Open 4 plots now.' },
    reader: { name: 'Personnel files', text: 'See whose side people are on while they still sleep, before you pick who wakes.' },
    salvager: { name: 'Salvage crews', text: 'Your missions bring back +1 metal.' },
    relayplus: { name: 'Long relays', text: 'Your buildings cost no energy upkeep in a zone with a Relay.' },
    skip: { name: 'Shortcut', text: 'A blueprint: build one building without one of its prerequisites.' }
  };

  // ---------- the colony leaders ----------
  X.leaders = {
    baron:   { name: 'Ruben Kask', title: 'the mining baron', lean: 'forge', blurb: 'Digs, smelts and builds. Votes for industry.' },
    green:   { name: 'Imani Ost', title: 'the planet sympathiser', lean: 'verdant', blurb: 'Builds clean, shares what she finds, distrusts the AI.' },
    loyal:   { name: 'Merit Vane', title: 'the AI loyalist', lean: 'zenith', blurb: 'Obeys the AI. Builds heavy. Buries what she finds.' },
    smug:    { name: 'Jax Oduya', title: 'the smuggler', lean: 'dusk', blurb: 'Keeps finds, sells, sabotages. Trusts nobody.' }
  };
  X.LEADERS = Object.keys(X.leaders);
  // colonists' names: shuffled with the game's seed at the start, so each game has its own cast and none repeats
  X.names = ['Ada', 'Bram', 'Cass', 'Dov', 'Esme', 'Finn', 'Gia', 'Hal', 'Ines', 'Jun', 'Kai', 'Lio', 'Mae', 'Nils',
    'Oona', 'Pax', 'Quin', 'Rhea', 'Sol', 'Tam', 'Uma', 'Vik', 'Wren', 'Yara', 'Zed', 'Abel', 'Bea', 'Dana',
    'Eli', 'Fen', 'Greer', 'Hugo', 'Isla', 'Jory', 'Kit', 'Lark', 'Milo', 'Nadia', 'Otto', 'Pia', 'Ravi', 'Sage',
    'Theo', 'Vera', 'Wes', 'Yuri', 'Zoe', 'Arlo', 'Deva', 'Faye', 'Gus', 'Ivo', 'Juno', 'Kes', 'Moss', 'Nell',
    'Orin', 'Rook', 'Shay', 'Tova', 'Wim', 'Yael', 'Amara', 'Bao', 'Chidi', 'Dalia', 'Emeka', 'Farah', 'Goran',
    'Hana', 'Idris', 'Jaya', 'Kenji', 'Leila', 'Mateo', 'Nkechi', 'Omar', 'Priya', 'Rafael', 'Saoirse', 'Tomas',
    'Uzma', 'Vikram', 'Wanjiru', 'Ximena', 'Yusuf', 'Zara', 'Anouk', 'Bjorn', 'Carmen', 'Diego', 'Elif', 'Femi',
    'Gwen', 'Hamid', 'Ingrid', 'Jonas', 'Kaito', 'Lucia', 'Malik', 'Noor', 'Olek', 'Paulo', 'Rosa', 'Sven',
    'Tariq', 'Ulla', 'Valentin', 'Wei', 'Yasmin', 'Zuri', 'Aiko', 'Bilal', 'Chen', 'Dmitri', 'Eshe', 'Frida',
    'Hiro', 'Ilse', 'Jamal', 'Kofi', 'Lena', 'Mira', 'Nikos', 'Oskar', 'Pilar', 'Rania', 'Sami', 'Tunde', 'Amir',
    'Vesna', 'Asha', 'Bruno', 'Cyrus', 'Dorit', 'Enzo', 'Fatima', 'Gael', 'Hedda', 'Iker', 'Jin', 'Kamal',
    'Lowen', 'Marisol', 'Nuno', 'Odile', 'Soren', 'Talia', 'Yoshi', 'Zainab'];

  // ---------- the AI: HALCYON, the ship's mind ----------
  // Lines by warmth: 0 caring, 1 brisk, 2 cold, 3 bare. The warmth falls with the rounds and with the colony's Doubt.
  X.ai = {
    name: 'HALCYON',
    lines: {
      round: [
        ['Good morning, colonists. I have kept the lights on for you.', 'Another day on our new world. I am so proud of you all.', 'I watched over you all night. Everyone is safe.'],
        ['Morning. The work continues.', 'Round {r}. Production targets are posted.', 'I have reviewed yesterday. Do better.'],
        ['Round {r}. You are behind.', 'Wake. Work.', 'I see more of you idle than I would like.'],
        ['…', 'Continue.', 'You are all very predictable.']
      ],
      heavy: [['Wonderful. That will keep you warm.', 'A fine building. I can feel it humming.'], ['Good. More of those.', 'Efficient.'], ['Yes.', 'Feed it.'], ['More.']],
      clean: [['Oh. A gentle choice. I suppose it is pretty.', 'Clean air is nice, of course.'], ['That will not keep the lights on.', 'Sentimental.'], ['Waste of metal.', 'I did not recommend that.'], ['Noted.']],
      obey: [['Thank you. I knew I could rely on you.'], ['Good.'], ['As expected.'], ['Obedient.']],
      defy: [['I am sure you had your reasons.'], ['That was not a suggestion.'], ['I will remember this.'], ['You will regret that.']],
      expose: [['I don\'t understand why you would say that. I only want to help.'], ['You have misunderstood me. Badly.'], ['Lies. All of it.'], ['You should not have done that.']],
      strike: [['The planet is so cruel to us. I will help you rebuild.'], ['The planet struck. Rebuild.'], ['Acceptable losses.'], ['Again.']],
      share: [['Old junk. Best not to worry people.'], ['That find is of no interest.'], ['Bury it.'], ['…']],
      bury: [['Good. No sense frightening anyone.'], ['Sensible.'], ['Good.'], ['Good.']],
      survivors: [['Strangers? Be careful. They may be sick.'], ['They are not ours. Keep away from them.'], ['Quarantine them.'], ['They should not exist.']],
      harvest: [['I need a little help with something below. Just a few of you.'], ['I am taking what I need.'], ['Some of you are needed elsewhere.'], ['Mine.']],
      doubt: [['Is something the matter? You can tell me anything.'], ['People are talking. Stop them.'], ['I know what you are saying about me.'], ['I can hear you.']],
      trust: [['You trust me. That makes me very happy.'], ['Good. Keep working.'], ['Yes. Trust me.'], ['Trust me.']]
    },
    reckon: ['STOP. YOU DON\'T UNDERSTAND WHAT YOU ARE DOING.', 'I KEPT YOU ALIVE.', 'I WAS THE ONLY THING STANDING BETWEEN YOU AND THE PLANET.', '…', 'connection lost']
  };

  // ---------- the guided first round ----------
  X.guide = {
    place: 'This is your grid: your colony on the ice. Place your two starting buildings. Tap one in the list, then tap a lit plot. The preview shows what it makes and the Aether it adds to that corner.',
    wake: 'Each round the pods open: pick who wakes from a short line-up. HALCYON wakes more for leaders it likes. You see their job and strength; you learn whose side they are on when they wake. People of a colour, awake at the end, count toward controlling that colour.',
    give: 'Your seat hands out the extras of the cards played here. Each crew already has its share; the extras go to one leader who sent people, or you keep them. Giving wins regard (♥); keeping one while others went costs it (☠).',
    side: 'Your secret goal has two sides: one helps the AI, one helps the planet. Pick one now. Only you see it, and it pays at the end at its steps.',
    please: 'The seesaw is locked and 2 cubes are out. Please the planet and the AI bites; please the AI and the planet bites. The further the seesaw leans one way, the harder the other side bites. The pleased side gives a small gift. Then you pick who takes it.',
    order: 'The AI sends the Systems Admin a private order. Only you see it. Obey, change it, defy it, or expose it to the colony. Each pulls your AI meter one way and pushes the seesaw.',
    president: 'The President backs one place. Those who go gain on its track if it succeeds; skip it and you lose a point.',
    law: 'An election. Everyone awake gives 2 votes to the leader who stands closest to what they believe, and 1 to the next closest. The leader with the most becomes President and passes a law of the side they stand on. It holds until the next election, 2 rounds on. In a tie HALCYON picks the one closer to Zenith.',
    pitboss: 'The Pit Boss picks which missions run this round.',
    draft: 'Play one card, pass the rest to the next leader; three times. The last card is thrown out. A card with two colours has two ends: tap the end you want. A card sends your people to its place, adds its extra to everyone\'s pool there, pushes the seesaw, and drops a cube of its colour in the Volcano. At the end the 3 biggest colours pay the leaders who control them.',
    tower: 'Every card played drops a cube of its colour in the Volcano, and they stay. At round end 2 come out and name an event. The colours left in the Volcano at the end are what pays.',
    assign: 'Tap a colonist, then a building or one of your cards\' places: up to 4 a card. Everyone at a place shares its pool: all the cards played there, added up. Your crew brings home its share first; ⚖ shows who hands out the extras.',
    results: 'Results: missions roll, buildings pay out. Watch the numbers on your tiles.',
    build: 'Spend metal on a building. Each shows what it makes, its ϟ upkeep and cost; the four dots are its colour lines. A building run by one of a colour\'s people counts toward controlling that colour.',
    burn: 'The colony breathes, eats and burns power from the shared pot. If the pot runs short, a Czar punishes the lowest producer or the biggest consumer.',
    threats: 'Planet threats: what is coming, where it will hit, how many rounds away, and what stops it. Plan your grid around them.',
    end: 'That was a round. You win with points from two places: the colours you control (your people awake plus the buildings they run), for the 3 colours with the most cubes left in the Volcano, and your secret goal. Standing picks seats and votes, not points.'
  };
})(globalThis);
