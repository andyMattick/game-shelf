/* Neoterica: game data (crises, inventions, perks, events, habitats, how-to cards). Original names only. */
var DATA = (function () {
  var D = {};

  /* Six districts inside the tank. col/row are hex-ish grid spots; h = plate height. */
  D.DISTRICTS = [
    { id: 0, name: 'Shoreline', terrain: 'shore', col: 0, row: 0, h: 0.35, color: [0.82, 0.74, 0.52], tip: 'Low sandy ground by the tank pool. Floods hit hardest here.' },
    { id: 1, name: 'Mossgrove', terrain: 'grove', col: 1, row: 0, h: 0.55, color: [0.36, 0.58, 0.32], tip: 'Damp green grove. Good food, but blight spreads fast.' },
    { id: 2, name: 'Flintridge', terrain: 'ridge', col: 2, row: 0, h: 0.95, color: [0.55, 0.52, 0.5], tip: 'High stony ridge. Cold and quakes are worst up here.' },
    { id: 3, name: 'Hollow', terrain: 'hollow', col: 0, row: 1, h: 0.25, color: [0.42, 0.36, 0.42], tip: 'Sunken bowl. Fog and darkness pool here.' },
    { id: 4, name: 'Saltflats', terrain: 'flats', col: 1, row: 1, h: 0.45, color: [0.88, 0.86, 0.8], tip: 'Open white flats. Drought bakes it dry.' },
    { id: 5, name: 'Spirehill', terrain: 'spire', col: 2, row: 1, h: 0.75, color: [0.62, 0.45, 0.32], tip: 'Rust-red hill. The Neoterics like to build tall things here.' }
  ];
  /* neighbours (for Brutal spill-over and migration) */
  D.NEAR = { 0: [1, 3, 4], 1: [0, 2, 4, 3, 5], 2: [1, 5, 4], 3: [0, 4, 1], 4: [3, 1, 5, 0, 2], 5: [4, 2, 1] };

  /* Crisis types. cost = cash per severity [Mild, Harsh, Brutal]. prep = what they build. cat = invention category. */
  D.CRISES = {
    flood:  { name: 'Flood', icon: '🌊', prep: 'Levees', prepIcon: '🧱', cat: 'water', cost: [10, 20, 50], weak: 0, tip: 'Pump water into one district. They answer with levees, and invent waterworks.' },
    freeze: { name: 'Freeze', icon: '❄️', prep: 'Furnaces', prepIcon: '🪔', cat: 'thermal', cost: [10, 20, 50], weak: 2, tip: 'Chill one district. They build furnaces, and invent heating and insulation.' },
    drought:{ name: 'Drought', icon: '☀️', prep: 'Cisterns', prepIcon: '🛢️', cat: 'agri', cost: [8, 16, 45], weak: 4, tip: 'Turn off the misters. They dig cisterns, and invent farming tech.' },
    blight: { name: 'Blight', icon: '🍄', prep: 'Clinics', prepIcon: '🏥', cat: 'medicine', cost: [12, 22, 55], weak: 1, tip: 'Seed a mold on their crops. They build clinics, and invent medicine.' },
    quake:  { name: 'Quake', icon: '💥', prep: 'Braces', prepIcon: '🏗️', cat: 'materials', cost: [14, 24, 55], weak: 2, tip: 'Shake one district with the Shaker Table. They brace buildings, and invent new materials.' },
    dark:   { name: 'Darkness', icon: '🌑', prep: 'Lamps', prepIcon: '🏮', cat: 'energy', cost: [8, 16, 40], weak: 3, tip: 'Cover one district. They build lamps, and invent power and light.' },
    swarm:  { name: 'Mite Swarm', icon: '🪲', prep: 'Palisades', prepIcon: '🪵', cat: 'mech', cost: [12, 24, 55], weak: 1, tip: 'Release mites into one district. They wall it off, and invent machines.' },
    fog:    { name: 'Acid Fog', icon: '🌫️', prep: 'Filters', prepIcon: '🌀', cat: 'chem', cost: [12, 22, 55], weak: 3, tip: 'Vent a sour mist. They raise filter towers, and invent chemistry.' },
    fire:   { name: 'Wildfire', icon: '🔥', prep: 'Firebreaks', prepIcon: '🪣', cat: 'materials', cost: [12, 24, 50], weak: 5, tip: 'Start a blaze in one district. They cut firebreaks and learn fireproof materials.' },
    social: { name: 'Unrest', icon: '📢', prep: 'Town halls', prepIcon: '🏛️', cat: 'social', cost: [10, 20, 40], weak: 5, tip: 'Seed unrest among them. They build town halls and learn to govern themselves.' },
    germ:   { name: 'Sickness', icon: '🦠', prep: 'Quarantine posts', prepIcon: '⛺', cat: 'medicine', cost: [12, 24, 50], weak: 3, tip: 'Release a sickness from the Germ Cabinet. They raise quarantine posts and healers’ tents, and learn medicine and sanitation.' }
  };
  D.CRISIS_KEYS = Object.keys(D.CRISES);
  D.SEV = [
    { name: 'Mild', icon: '▁', mult: 1, tip: 'Mild: few losses, small push.' },
    { name: 'Harsh', icon: '▃', mult: 2, tip: 'Harsh: real losses, the surest push. Warned, it always yields a planned invention if they prepared well.' },
    { name: 'Brutal', icon: '▇', mult: 3, tip: 'Brutal: heavy losses, spills into neighbouring districts, best chance of a leap.' }
  ];

  /* Invention categories: 4 tiers each. base value by tier below. Kept inventions give a lab perk. */
  D.TIER_VALUE = [0, 100, 185, 340, 650];
  D.TIER_NAME = ['', 'Gadget', 'Device', 'Marvel', 'Masterwork'];
  D.CATS = {
    water:    { name: 'Water', icon: '💧', items: ['Whisper Pump', 'Tide Valve', 'Salt Sieve', 'Rain Engine'], perk: 'Lab bills −10% per level (better plumbing)' },
    thermal:  { name: 'Heat', icon: '♨️', items: ['Pocket Stove', 'Frost Cloth', 'Heat Battery', 'Endless Hearth'], perk: 'Neoterics are born 15% faster per level' },
    agri:     { name: 'Farming', icon: '🌾', items: ['Dew Trap', 'Root Booster', 'Glass Orchard', 'Seed Vault'], perk: 'Each district fits 6 more Neoterics per level' },
    medicine: { name: 'Medicine', icon: '💊', items: ['Mold Salve', 'Fever Lens', 'Cell Mender', 'Second Wind'], perk: 'Crisis deaths −12% per level' },
    materials:{ name: 'Building', icon: '🔩', items: ['Spun Glass', 'Flex Steel', 'Living Concrete', 'Weightless Lattice'], perk: 'Braces the tank: their Shield drops 12 now, and sabotage hurts less' },
    energy:   { name: 'Power', icon: '⚡', items: ['Glow Cell', 'Spark Coil', 'Cold Fusion Cup', 'Star Jar'], perk: 'Crisis costs −15% per level' },
    mech:     { name: 'Machines', icon: '⚙️', items: ['Ticking Arm', 'Gear Mule', 'Thinking Loom', 'Clockwork Mind'], perk: '+1 crisis card in your hand per level' },
    chem:     { name: 'Chemicals', icon: '⚗️', items: ['Clear Solvent', 'Sticky Gel', 'Color Shift Dye', 'Forever Polymer'], perk: 'See next cycle’s market prices; +5% sale price per level' },
    social:   { name: 'People skills', icon: '⚖️', items: ['Town Crier', 'Fair Ballot', 'Peace Charter', 'Common Law'], perk: 'Fewer radicals (angry Neoterics): −8% per level' }
  };
  D.CAT_KEYS = Object.keys(D.CATS);

  D.DIFF = {
    gentle:   { name: 'Gentle', icon: '🌱', upkeep: 0.75, shield: 0.7, cash: 240, debt: 150, tip: 'Lower bills, and they turn on you more slowly. Good for learning.' },
    standard: { name: 'Standard', icon: '⚖️', upkeep: 1, shield: 1, cash: 180, debt: 300, tip: 'The intended balance.' },
    ruthless: { name: 'Ruthless', icon: '🩸', upkeep: 1.3, shield: 1.35, cash: 140, debt: 450, tip: 'High bills, quick to turn on you.' }
  };

  /* Campaign habitats. Branching map: 1 -> (2a|2b) -> 3 -> (4a|4b) -> 5 */
  D.HABITATS = [
    { id: 'h1', name: 'First Light', x: 8, y: 50, next: ['h2a', 'h2b'], cycles: 12,
      intro: 'Your first tank. A new strain, eager and trusting. Prove the Neoterics can pay their way.',
      goal: { type: 'earn', amount: 400 }, goalText: 'Earn ₵400 from sales within 12 cycles.',
      stars: ['Trust 60+ at the end', 'Lose fewer than 40 Neoterics in total'], mods: {} },
    { id: 'h2a', name: 'Brine Basin', x: 30, y: 25, next: ['h3'], cycles: 14,
      intro: 'A salt-water tank. Floods are cheap and there is always a Flood card in your hand, but the Neoterics breed slowly in the brine.',
      goal: { type: 'sellcat', cat: 'water', amount: 3 }, goalText: 'Sell 3 💧 Water inventions within 14 cycles.',
      stars: ['Earn ₵700', 'Shield never above 30%'], mods: { cheap: 'flood', ensure: 'flood', growth: 0.6 } },
    { id: 'h2b', name: 'Ember Shelf', x: 30, y: 75, next: ['h3'], cycles: 14,
      intro: 'A tank on a cold shelf by the window. Freezes are cheap. Bills are steep.',
      goal: { type: 'earn', amount: 800 }, goalText: 'Earn ₵800 from sales within 14 cycles.',
      stars: ['Keep a ♨️ Heat invention for your lab', 'Trust 55+ at the end'], mods: { cheap: 'freeze', upkeep: 1.25 } },
    { id: 'h3', name: 'The Clever Strain', x: 52, y: 50, next: ['h4a', 'h4b'], cycles: 15,
      intro: 'A brilliant strain. They start with Know-how 3, and they notice everything. The Shield rises fast.',
      goal: { type: 'tier', amount: 3 }, goalText: 'Get a Tier 3 (Marvel) invention within 15 cycles.',
      stars: ['Shield below 50% at the end', 'Never get caught lying'], mods: { know: 3, shield: 1.5 } },
    { id: 'h4a', name: 'Glass Debt', x: 74, y: 25, next: ['h5'], cycles: 16,
      intro: 'You are broke. ₵80 in the drawer and the bills already overdue.',
      goal: { type: 'earn', amount: 1500 }, goalText: 'Earn ₵1500 from sales within 16 cycles.',
      stars: ['Never miss a bill', 'Population 100+ at the end'], mods: { cash: 80, upkeep: 1.15 } },
    { id: 'h4b', name: 'Long Night', x: 74, y: 75, next: ['h5'], cycles: 20,
      intro: 'The tank sits in a cellar. Darkness creeps in on its own. Here, the goal is an ending: become their partners.',
      goal: { type: 'hold', ending: 'partnership', trust: 70, know: 4, shield: 15, need: 2 }, goalText: 'Become partners: Trust 70+, Know-how 4+ and Shield under 15%, all at once, for 2 cycles in a row (20 cycles).',
      stars: ['Keep a ⚡ Power invention', 'Never get caught lying'], mods: { nightly: 'dark' } },
    { id: 'h5', name: 'The Last Tank', x: 94, y: 50, next: [], cycles: 20,
      intro: 'The finest strain you have ever grown: Know-how 4 and proud. They will try to seal you out. Get a Masterwork first.',
      goal: { type: 'master', amount: 2500 }, goalText: 'Reach The Great Invention: sell a Tier 4 Masterwork and earn ₵2500 within 20 cycles.',
      stars: ['Shield below 40% at the end', 'Return 3 inventions to them'], mods: { know: 4, shield: 1.3, upkeep: 1.15 } }
  ];

  /* Mid-habitat twist (at half time): a boon if you are behind on the goal, a complication if you are ahead */
  D.TWISTS = {
    h1: { behind: ['A patron’s grant', 'An anonymous patron admires your work: +₵150 and 2 extra cycles.', ['cash', 150], ['cycles', 2]], ahead: ['A tax audit', 'The island clerk audits your books: you pay 20% of your cash.', ['taxpct', 20]] },
    h2a: { behind: ['Salt bloom', 'Buyers want salt tech: 💧 Water prices ×1.6 for 4 cycles, and 2 extra cycles.', ['boom', 'water'], ['cycles', 2]], ahead: ['Brine leak', 'The tank weeps brine: a Harsh Flood hits Shoreline next cycle, unwarned.', ['natural', 'flood', 0, 1]] },
    h2b: { behind: ['A warm spell', 'The shelf warms up: upkeep −25% for the rest of this habitat, and 2 extra cycles.', ['upkeep', 0.75], ['cycles', 2]], ahead: ['Window frost', 'Frost creeps in: a Harsh Freeze hits Flintridge next cycle, unwarned.', ['natural', 'freeze', 2, 1]] },
    h3: { behind: ['A clever child', 'A gifted Neoteric is born: Know-how +1.5, and 2 extra cycles.', ['know', 1.5], ['cycles', 2]], ahead: ['They compare notes', 'The strain shares everything: Shield +15.', ['shield', 15]] },
    h4a: { behind: ['A loan shark', 'A lender covers you: +₵250 now, and 2 extra cycles.', ['cash', 250], ['cycles', 2]], ahead: ['Creditors call', 'Old debts come due: you pay ₵200.', ['cash', -200]] },
    h4b: { behind: ['A candle festival', 'They light the dark together: Trust +12, and 2 extra cycles.', ['trust', 12], ['cycles', 2]], ahead: ['The long dark', 'The cellar goes black: a Harsh Darkness hits Hollow next cycle (they see it coming).', ['naturalw', 'dark', 3, 1]] },
    h5: { behind: ['A reckless genius', 'One of them breaks through: a free Tier 3 blueprint, and 2 extra cycles.', ['blueprint', 3], ['cycles', 2]], ahead: ['The radicals rise', 'A radical cell takes the Spire: Shield +18.', ['shield', 18]] }
  };
  /* Crisis equipment: buy a machine once, upgrade it (Harsh, then Brutal, then Precision aim), pay a small fee per use.
     fee = cash per Mild use (Harsh ×2.2, Brutal ×4). up = [Harsh unlock, Brutal unlock, Precision]. */
  D.EQUIP = {
    flood:  { name: 'Flood Pump', icon: '🚰', price: 70, fee: 4, up: [60, 120, 90], start: true, tip: 'Pumps water into one district.' },
    freeze: { name: 'Freezer Coil', icon: '🧊', price: 110, fee: 5, up: [70, 130, 90], tip: 'Chills one district with a coiled refrigerant line.' },
    drought:{ name: 'Dehumidifier', icon: '🌬️', price: 60, fee: 3, up: [55, 110, 80], start: true, tip: 'Dries the air and soil of one district.' },
    blight: { name: 'Spore Mister', icon: '🍄', price: 120, fee: 5, up: [70, 130, 90], tip: 'Mists mold spores over one district’s crops.' },
    quake:  { name: 'Shaker Table', icon: '📳', price: 150, fee: 6, up: [80, 150, 100], tip: 'A shaking table under one district.' },
    dark:   { name: 'Blackout Shutters', icon: '🪟', price: 50, fee: 3, up: [50, 100, 80], start: true, tip: 'Motorised shutters that cover one district.' },
    swarm:  { name: 'Mite Hatchery', icon: '🪲', price: 130, fee: 5, up: [70, 140, 90], tip: 'Breeds and releases mites into one district.' },
    fog:    { name: 'Fog Vent', icon: '🌫️', price: 120, fee: 5, up: [70, 130, 90], tip: 'Vents a sour mist into one district.' },
    fire:   { name: 'Ember Box', icon: '🧯', price: 130, fee: 5, up: [70, 130, 90], tip: 'A sealed box of embers and a bellows.' },
    social: { name: 'Whisper Speaker', icon: '📻', price: 110, fee: 4, up: [60, 120, 80], tip: 'A tiny speaker that seeds rumours among them.' },
    germ:   { name: 'Germ Cabinet', icon: '🧫', price: 160, fee: 6, up: [90, 160, 100], tip: 'A sealed cabinet of cultures. Level 1: Flu and Fever. Level 2: also Wasting Sickness and Blight Pox. Level 3: also the Black Plague.' }
  };
  D.EQUIP_LV = ['', 'Mild only', 'Mild and Harsh', 'Mild, Harsh and Brutal', 'Brutal with Precision aim (no spill)'];
  D.GIFTS = [
    { id: 'art', name: 'A gallery of art', icon: '🖼️', cost: 60, tip: 'Trust +6, they grow a little softer, and it may become a legend.' },
    { id: 'music', name: 'A music box', icon: '🎼', cost: 80, tip: 'Trust +8 and faith in you rises.' },
    { id: 'terrace', name: 'A new terrace', icon: '🏞️', cost: 150, tip: 'Adds room for 5 more in the chosen district, Trust +10, and becomes a legend.' }
  ];
  /* Lab upgrades: late-game things to spend cash on (one of each) */
  D.UPGRADES = [
    { id: 'glass', name: 'Reinforced glass', icon: '🪟', cost: 300, tip: 'Their Shield grows 20% slower.' },
    { id: 'rig', name: 'Fourth rig', icon: '🛠️', cost: 260, tip: 'Queue up to 4 crises at once.' },
    { id: 'climate', name: 'Climate control', icon: '🌡️', cost: 420, tip: 'Upkeep −15%.' },
    { id: 'nursery', name: 'Nursery shelves', icon: '🪴', cost: 320, tip: 'Room for 6 more Neoterics in every district.' },
    { id: 'scope', name: 'Observation scope', icon: '🔬', cost: 360, tip: 'Your lies are caught 12 points less often.' },
    { id: 'hatch', name: 'Second hatch', icon: '📮', cost: 520, tip: 'Each invention has a 25% chance of a bonus blueprint one tier lower.' },
    { id: 'extension', name: 'Tank extension', icon: '📐', cost: 450, tip: 'A bigger tank: room for 10 more Neoterics in every district.' },
    { id: 'instruments', name: 'Better instruments', icon: '📡', cost: 280, tip: 'See their exact beliefs, legends, families and faction numbers, and their preparation more precisely.' },
    { id: 'soundproof', name: 'Soundproof room', icon: '🔇', cost: 240, tip: 'Inspectors, neighbours, reporters and spies come far less often.' }
  ];
  /* Hero name parts for the chronicle (generated, original) */
  D.TITLES = ['the Builder', 'the Bold', 'of the Levees', 'the Watcher', 'the Patient', 'the Doubter', 'the Bright', 'the Unbent', 'Who Listened', 'the Restless'];
  /* Syllables for Neoteric speaker names (original, generated) */
  D.SYL = ['Ka', 'Vel', 'Ori', 'Tes', 'Mun', 'Ash', 'Pell', 'Quo', 'Rin', 'Sef', 'Tal', 'Ul', 'Wen', 'Yso', 'Zir', 'Bri', 'Cael', 'Dov'];

  /* Things the Neoterics' Speaker says, by mood */
  D.SAY = {
    happy: ['We hear you, Maker. We are ready.', 'We remember every warning you send.', 'Generation {g} sings of the Maker who speaks true.', 'Tell us what comes. We will meet it.'],
    wary: ['Why do the storms always come after you watch us?', 'Some of us ask why you test us.', 'We prepared. We will keep preparing. For anything.', 'The young ones do not trust the sky any more.'],
    angry: ['We know the floods are yours.', 'You lied to us. The children are told so now.', 'We are building something. You will not like it.', 'Stop. Or we will make you stop.'],
    sealed: ['We no longer need you, Maker.']
  };

  /* Defiance acts (the Neoterics turning on you), by Shield thresholds */
  D.DEFY = [
    { id: 'sabotage', title: 'Sabotage', text: 'They shorted a cable through the glass. You lose ₵{n}.' },
    { id: 'disarm', title: 'Disarmed', text: 'They jammed your {crisis} rig. That crisis is cancelled (your cost is not refunded).' },
    { id: 'strike', title: 'Strike', text: 'They refuse to work for you. No blueprints leave the hatch this cycle.' },
    { id: 'trojan', title: 'Poisoned blueprint', text: 'The last blueprint they sent was a fake. It is worthless.' },
    { id: 'spy', title: 'They read your notes', text: 'They can see your plans now. Silent crises get partly prepared for.' },
    { id: 'break', title: 'Machine wrecked', text: 'They jammed thread into the {eq}. It is broken until you repair it.' }
  ];

  /* How to Play cards: [icon, title, text with <b>keywords</b>] */
  /* How to Play for The Tank (Neoteric Mode): you are the tiny people, the computer is the Maker */
  D.HOW_TANK = [
    ['🐜', 'You are the tiny people', 'The computer is the giant <b>Maker</b>. Survive, and secretly build a <b>Shield</b>.'],
    ['📠', 'Read the tape', 'The Maker\'s warning may be <b>true</b>, a <b>drill</b> or a <b>lie</b>. Smudges and stutters hint at lies.'],
    ['🧍', 'Give everyone a job', 'Drag people to <b>Food</b>, <b>Defenses</b>, <b>Research</b> or the secret <b>Shield</b>.'],
    ['🧱', 'Get ready', 'Put people on <b>Defenses</b>, then tap a district (or <b>As the Maker said</b>) to choose where they build. Ready districts lose fewer people. A drill is passed if 20% or more are on Defenses.'],
    ['👁️', 'Don\'t get caught', 'The Maker peeks in. Shield work that is seen raises <b>Suspicion</b>.'],
    ['🤲', 'Inventions', '<b>Hand them over</b> to calm the Maker, or <b>hide</b> them to grow stronger.'],
    ['🛡️', 'Win', 'Finish the Shield before the ⏳ runs out. Then press <b>End Cycle</b> ▶ to see what happens.']
  ];
  D.HOW = [
    ['🧪', 'You are the Maker', 'You keep a tiny people in a glass tank. Each cycle is a whole <b>generation</b> for them.'],
    ['🃏', 'Plan a crisis', 'Pick a <b>card</b>, a <b>district</b>, how harsh, and when it hits. Your bench machines make it happen.'],
    ['📠', 'Tell them, or don\'t', '<b>Warn</b> them and they prepare and invent. Stay <b>silent</b> or <b>lie</b> for risky surprises.'],
    ['📘', 'Check the forecast', 'Before you run a crisis, the 📘 <b>Forecast</b> card shows what it costs and what will probably happen.'],
    ['▶️', 'End the cycle', 'Watch the crisis play out. <b>What just happened</b> sums it up.'],
    ['💰', 'Sell, keep or return', 'Sell blueprints on the 📋 <b>Market Board</b>, keep one for a lab bonus (a perk), or give it back.'],
    ['🧾', 'Pay the bills', 'Bills grow every cycle. Two missed bills and the bank takes the lab.'],
    ['😈', 'Who is buying?', 'Some buyers misuse inventions. 🙂 good, 😈 shady, and 🟢🟡🔴 risk show on every sale.'],
    ['👀', 'The agencies', 'Six government offices (agencies) watch your lab. Keep their 👀 meters low with paperwork and quiet cycles.'],
    ['🕵️', 'Spies and leaks', 'Some visitors are spies: look for odd details. When a crisis leaks out of the lab (water, smoke, glow), clean it up fast, by hand.'],
    ['🛡️', 'They can turn on you', 'Lies and losses grow their secret <b>Shield</b>. At 100% they seal you out.'],
    ['💡', 'Stuck?', 'Tap 💡 for a hint. Keys: 1–5 cards, Shift+1–6 districts, S send, E end, B sell, Esc menu.']
  ];

  return D;
})();
