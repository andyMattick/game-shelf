/* Outlaw Trail — content as data: roles, traits, law, jobs, heist maps, getaway terrain, map nodes, events, shop,
 * names and newspaper lines. No logic beyond small text helpers. window.OTContent in the browser, module.exports in Node. */
(function (root) {
  'use strict';

  // ---------- the crew ----------
  // speed: squares a turn in a heist; aim: base hit %; hp: wounds; carry: loot bags
  const ROLES = {
    scout:    { name: 'Scout',         icon: '🔭', color: '#5b8c5a', speed: 5, aim: 55, hp: 3, carry: 2,
      power: 'Exact loot and law in one look, rarely spotted. Quick on foot. Sees guard routes on the heist map. Sees two columns ahead on the territory map.' },
    brains:   { name: 'Brains',        icon: '🧠', color: '#7a5c99', speed: 4, aim: 50, hp: 3, carry: 2,
      power: 'One more look when scouting. Suspicion builds slower; the law rides in 5 seconds later. Once a job: "Stick to the plan" (everyone moves 50% faster for 8 seconds).' },
    bulk:     { name: 'Bulk',          icon: '🪨', color: '#8a5a3c', speed: 4, aim: 50, hp: 5, carry: 4,
      power: 'Carries 4 bags at full speed. Kicks locked doors in (loud). Knocks anyone out cold, every time.' },
    sniper:   { name: 'Sniper',        icon: '🎯', color: '#3f6e8c', speed: 4, aim: 72, hp: 3, carry: 2, range: 9,
      power: 'Aim 72, range 9. One quiet shot a job before the alarm: wings a man out of the fight without killing him, heard as noise, not the alarm. A free shot at every lawman who rides in. Scouts from the rooftops (rarely spotted). Takes a rifleman off the getaway road.' },
    talker:   { name: 'Smooth Talker', icon: '🎩', color: '#b5652b', speed: 4, aim: 50, hp: 3, carry: 2,
      power: 'Talks a clerk or guard into looking away for 10 seconds (suspicion −10). Spotted less when scouting. Better fence deal, cheaper hires.' },
    hands:    { name: 'Fast Hands',    icon: '🗝️', color: '#a08a2a', speed: 4, aim: 55, hp: 3, carry: 2,
      power: 'Cracks safes faster than anyone and picks locks quickly without a sound.' },
    wrangler: { name: 'Wrangler',      icon: '🐎', color: '#9c4a3a', speed: 4, aim: 55, hp: 3, carry: 2,
      power: 'After the alarm everyone runs faster. In a getaway every horse is faster and takes an extra wound.' },
    doc:      { name: 'Doc',           icon: '🩺', color: '#4a7f7a', speed: 4, aim: 50, hp: 3, carry: 2,
      power: 'Patch up: +1 wound, or a downed friend back up with 2. Once a scene, a friend who goes down within 3 squares is back up at once. Heals the whole gang at the hideout. Nobody bleeds on a long ride.' },
    demo:     { name: 'Demolitions',   icon: '🧨', color: '#b23a2a', speed: 4, aim: 50, hp: 4, carry: 2,
      power: 'Brings a stick of their own to every job. Sets dynamite fast and muffled: a blast on a safe, lock or wall is heard as noise (+35 suspicion), not the alarm, and burns none of the money. Throws it far: a 3x3 blast. Opens time-locks and iron cars cleanly.' }
  };
  const ROLE_IDS = Object.keys(ROLES);

  const TRAITS = {
    quick:  { name: 'Quick Draw',  good: true,  text: '+15 aim.' },
    tough:  { name: 'Tough',       good: true,  text: '+1 wound.' },
    light:  { name: 'Light Feet',  good: true,  text: 'Moves 1 farther.' },
    calm:   { name: 'Cool Head',   good: true,  text: 'Witnesses notice them 40% less.' },
    lucky:  { name: 'Lucky',       good: true,  text: 'The first hit on them each scene misses.' },
    loyal:  { name: 'Loyal',       good: true,  text: 'Never walks out on the gang.' },
    greedy: { name: 'Greedy',      good: false, text: 'Takes $100 of every haul, but carries 1 more bag.' },
    jumpy:  { name: 'Jumpy',       good: false, text: 'Witnesses notice them 50% more.' },
    drunk:  { name: 'Drinker',     good: false, text: '−10 aim. Cheap to hire.' },
    famous: { name: 'Famous Face', good: false, text: '+4 heat on every job they ride on.' }
  };
  const TRAIT_IDS = Object.keys(TRAITS);

  // ---------- the law and the town ----------
  // sight: vision cone range; ride: squares on horseback in a getaway; kind: who counts as what for notoriety
  const NPCS = {
    guard:  { name: 'Guard',          hp: 2, aim: 45, speed: 3, ride: 5, sight: 5, kind: 'guard', hostile: true },
    deputy: { name: 'Deputy',         hp: 2, aim: 50, speed: 3, ride: 5, sight: 5, kind: 'law',   hostile: true },
    pink:   { name: 'Pinkerton',      hp: 3, aim: 62, speed: 3, ride: 5, sight: 6, kind: 'law',   hostile: true },
    cav:    { name: 'Cavalry trooper',hp: 2, aim: 52, speed: 4, ride: 6, sight: 5, kind: 'law',   hostile: true },
    hunter: { name: 'Bounty hunter',  hp: 3, aim: 68, speed: 3, ride: 5, sight: 6, kind: 'law',   hostile: true },
    named:  { name: 'Named hunter',   hp: 4, aim: 75, speed: 3, ride: 6, sight: 7, kind: 'law',   hostile: true },
    teller: { name: 'Clerk',          hp: 1, aim: 0,  speed: 3, ride: 0, sight: 4, kind: 'civ' },
    folk:   { name: 'Townsperson',    hp: 1, aim: 0,  speed: 3, ride: 0, sight: 4, kind: 'civ' },
    rifleman: { name: 'Rifleman',     hp: 2, aim: 60, speed: 0, ride: 0, sight: 10, kind: 'law',  hostile: true }
  };
  const MEN = ['deputy', 'pink', 'hunter', 'cav']; // what the Marshal can hire

  // ---------- heist maps ----------
  // tiles: # wall, . public floor, , restricted floor, _ outside, = counter, T table/crate, r rock, R big rock,
  // c cactus, D door, L locked door, S safe, $ drawer/mail sacks, B strongbox, K coach, E horses (ride out here),
  // e where the law rides in, ~ water, w wagon, g gully (2 moves), | rail track
  // npcs: k kind, at [x,y], f facing (N/E/S/W), route: waypoints walked back and forth
  // posts: where the Marshal's posted men stand; crew: starting squares
  const MAPS = {
    // (Andy, Nov 29: "the banks need to be bigger... nowhere to hide") a building of rooms: the lobby with its pillars
    // and the teller cages behind the counter, the manager's office, the back hall and the storeroom, the vault behind a
    // barred door, a back yard with the horses, an alley down the side. Closed doors (d) block sight; curtained nooks
    // and closets (h) hide whoever is in them; the guards walk routes from room to room.
    bank: {
      name: 'Small-town bank',
      tiles: [
        '_EE_______________e___',
        '######d##############_',
        '#,,,,#,,,,,h#,,T,,,h#_',
        '#,S,,L,,T,,,d,,T,,,,d_',
        '#,,,,#,,,,,,#,,,,,,,#_',
        '########d########d###_',
        '#,$,,,$,,,$,#,,,B,,h#_',
        '#,,,,,,,,,,,d,=,,,,,#_',
        '#==,=====,==####d####_',
        '#.......P....P.....h#_',
        '#..T..............T.D_',
        '#h......P....P......#_',
        '##########D##########_',
        'e_______EE_EE______e__'
      ],
      npcs: [
        { k: 'teller', at: [4, 7], f: 'S' }, { k: 'teller', at: [8, 7], f: 'S' }, { k: 'teller', at: [15, 7], f: 'W' },
        { k: 'guard', at: [2, 10], f: 'E', route: [[2, 10], [17, 10]] },
        { k: 'guard', at: [7, 3], f: 'E', route: [[7, 3], [11, 4], [14, 3], [18, 4], [14, 3], [11, 4]] },
        { k: 'folk', at: [5, 10], f: 'E' }, { k: 'folk', at: [15, 11], f: 'W' }
      ],
      posts: [[3, 4, 'E'], [9, 2, 'S'], [16, 3, 'W'], [14, 6, 'S'], [4, 11, 'E'], [17, 9, 'S'], [10, 11, 'N']],
      crew: [[10, 13], [7, 13], [13, 13], [6, 13], [14, 13]]
    },
    train: {
      name: 'Express on the line',
      tiles: [
        'e______r_______E',
        '________________',
        '###############_',
        '#....D,,B,L,,S#_',
        '#.T..#,,,,#,,,#_',
        '#....#,,$,#,,,#_',
        '##D########L###_',
        '__|_|_|_|_|_|_|_',
        'E___r______e___E'
      ],
      npcs: [
        { k: 'folk', at: [2, 3], f: 'S' }, { k: 'folk', at: [3, 5], f: 'W' },
        { k: 'guard', at: [4, 4], f: 'W', route: [[1, 4], [4, 4]] },
        { k: 'guard', at: [7, 4], f: 'E', route: [[6, 4], [9, 4]] },
        { k: 'guard', at: [12, 4], f: 'W' }
      ],
      posts: [[12, 5, 'W'], [7, 5, 'E'], [13, 4, 'W'], [9, 7, 'N'], [6, 3, 'E']],
      crew: [[1, 7], [3, 7], [5, 7], [1, 8], [2, 8]]
    },
    stage: {
      name: 'Stagecoach at the water stop',
      tiles: [
        'E_r___c____r_E',
        '___r_____r____',
        '__r___c_______',
        '____,,,,,,____',
        '____,KKKB,____',
        '____$KKKK,____',
        '____,,,,,,____',
        '___c_____r____',
        'e____________e'
      ],
      npcs: [
        { k: 'guard', at: [4, 4], f: 'N', route: [[4, 3], [9, 3], [9, 6], [4, 6]] },
        { k: 'folk', at: [9, 4], f: 'E' },
        { k: 'folk', at: [6, 6], f: 'S' }, { k: 'folk', at: [7, 6], f: 'S' },
        { k: 'guard', at: [11, 6], f: 'N' }
      ],
      posts: [[12, 4, 'W'], [1, 5, 'E'], [7, 7, 'N'], [12, 2, 'W'], [3, 3, 'E']],
      crew: [[1, 1], [2, 1], [0, 2], [1, 2], [0, 1]]
    },
    payroll: {
      name: 'Mine payroll office',
      tiles: [
        '_____________',
        '_###########_',
        '_#,,B,,#,,S#_',
        '_#,,,,,L,,,#E',
        '_#==,====L##_',
        '_#.........D_',
        '_#....T....#_',
        '_####D######_',
        'e___________E'
      ],
      npcs: [
        { k: 'teller', at: [3, 3], f: 'S' },
        { k: 'guard', at: [6, 5], f: 'E', route: [[3, 5], [10, 5]] },
        { k: 'folk', at: [4, 6], f: 'N' },
        { k: 'guard', at: [9, 2], f: 'S' }
      ],
      posts: [[5, 2, 'S'], [10, 3, 'W'], [8, 6, 'N'], [2, 8, 'N'], [3, 6, 'E']],
      crew: [[4, 8], [5, 8], [6, 8], [7, 8], [3, 8]]
    },
    store: {
      name: 'General store',
      tiles: [
        '____________',
        '_##########_',
        '_#B,,L,,$,#_',
        '_#,,,#,,,,#_',
        '_#####==,=#_',
        '_#........#E',
        '_#.T....T.#_',
        '_####D#####_',
        'e__________E'
      ],
      npcs: [
        { k: 'teller', at: [7, 3], f: 'S' },
        { k: 'folk', at: [4, 5], f: 'E' }, { k: 'folk', at: [8, 6], f: 'W' }
      ],
      posts: [[7, 5, 'N'], [3, 6, 'E'], [9, 3, 'W']],
      crew: [[4, 8], [5, 8], [6, 8]]
    },
    cards: {
      name: 'Card game at the saloon',
      tiles: [
        '___________',
        '_#########_',
        '_#..$T$..#_',
        '_#.......#_',
        '_#.T...=,#_',
        '_#.....=B#_',
        '_###D#####_',
        'e____E____E'
      ],
      npcs: [
        { k: 'folk', at: [4, 3], f: 'N' }, { k: 'folk', at: [6, 3], f: 'N' }, { k: 'folk', at: [2, 2], f: 'E' },
        { k: 'teller', at: [6, 4], f: 'E' },
        { k: 'guard', at: [2, 5], f: 'E', route: [[2, 5], [6, 5]] }
      ],
      posts: [[7, 3, 'W'], [2, 4, 'E'], [5, 5, 'N']],
      crew: [[3, 7], [4, 7], [6, 7]]
    },
    citybank: {
      name: 'City bank and its vault',
      tiles: [
        '_EEE___________________e____',
        '#########d#################_',
        '#,,,,,,,#z,,,,,,,h#,,T,T,h#_',
        '#,S,,,S,#z,,T,,,,,d,,,,,,,d_',
        '#,,,,,,,L,,,,,,,,,#,,T,,,,#_',
        '############d#######d######_',
        '#,,$,,,$,,,$,,,$,#,,,,B,,h#_',
        '#,,,,,,,,,,,,,,,,d,=,,,,,,#_',
        '#===,======,=====#####d####_',
        '#....P.....P.....P.....P.h#_',
        '#.........................#_',
        '#..T....T....zz....T....T.#_',
        '#h........................D_',
        '#....P.....P.....P.....P.h#_',
        '#.........................#_',
        '#############D#############_',
        'e_________EE__EE_EE_______e_'
      ],
      npcs: [
        { k: 'teller', at: [4, 7], f: 'S' }, { k: 'teller', at: [8, 7], f: 'S' }, { k: 'teller', at: [12, 7], f: 'S' }, { k: 'teller', at: [20, 7], f: 'W' },
        { k: 'guard', at: [2, 10], f: 'E', route: [[2, 10], [24, 10], [24, 14], [2, 14]] },
        { k: 'guard', at: [13, 14], f: 'N' },
        { k: 'guard', at: [10, 3], f: 'E', route: [[10, 3], [16, 3], [20, 3], [24, 4], [20, 3], [16, 3]] },
        { k: 'folk', at: [3, 12], f: 'E' }, { k: 'folk', at: [9, 10], f: 'S' }, { k: 'folk', at: [18, 12], f: 'W' }, { k: 'folk', at: [22, 14], f: 'N' }
      ],
      posts: [[4, 3, 'E'], [11, 4, 'S'], [23, 3, 'W'], [19, 6, 'S'], [6, 10, 'S'], [20, 10, 'S'], [13, 12, 'N'], [1, 10, 'E']],
      crew: [[13, 16], [12, 16], [16, 16], [9, 16], [19, 16]]
    },
    river: {
      name: 'Riverboat at the landing',
      tiles: [
        '~~~~~~~~~~~~~~~',
        '~_____________~',
        '~_###########_~',
        '~_#..T..#,,S#_~',
        '~_D.....L,,,#_~',
        '~_#.T...#,,B#_~',
        '~_####D######_~',
        '~_____________~',
        'EE____e__e___~~'
      ],
      npcs: [
        { k: 'folk', at: [4, 4], f: 'E' }, { k: 'folk', at: [6, 3], f: 'S' }, { k: 'folk', at: [7, 5], f: 'W' },
        { k: 'guard', at: [3, 5], f: 'E', route: [[3, 4], [7, 4]] },
        { k: 'teller', at: [10, 4], f: 'W' },
        { k: 'guard', at: [7, 1], f: 'E', route: [[2, 1], [12, 1]] }
      ],
      posts: [[9, 3, 'S'], [10, 5, 'N'], [12, 7, 'W'], [3, 7, 'N'], [5, 3, 'S']],
      crew: [[3, 7], [4, 7], [5, 7], [6, 7], [7, 7]]
    }
  };

  // loot pieces: bags, share of the target's money, and how much cracking they need (0 = open)
  const LOOT = {
    S: { name: 'Safe', bags: 4, share: 0.55, need: 6 },
    B: { name: 'Strongbox', bags: 2, share: 0.25, need: 2 },
    $: { name: 'Cash drawer', bags: 1, share: 0.1, need: 0 }
  };

  // ---------- jobs ----------
  // size: small (crew 2-3: little law, quick, a way to blood recruits), medium (crew 3-4), big (crew 4-5: more guards, more law, more catches)
  // crew: [fewest, most] riders who can go on it. A run starts with 3, so a big job needs recruits first.
  const SIZES = {
    small:  { name: 'Small job',  law: 0.4, catches: 0.4, heat: 0.5, posse: 0.5, chase: 60 },
    medium: { name: 'Medium job', law: 1.0, catches: 1.0, heat: 1.0, posse: 0.85, chase: 80 },
    big:    { name: 'Big job',    law: 1.5, catches: 1.4, heat: 1.3, posse: 1.0, chase: 88 }
  };
  const JOBS = {
    store:   { name: 'General store', icon: '🏪', size: 'small',  crew: [2, 3], loot: [700, 1100],  map: 'store',   getaway: 'desert', blurb: 'A quick hold-up: the till and the storekeeper\'s strongbox in the back.' },
    cards:   { name: 'Card game',     icon: '🃏', size: 'small',  crew: [2, 3], loot: [1000, 1500], map: 'cards',   getaway: 'desert', blurb: 'A high-stakes game in the saloon. Two pots on the table and the house box behind the bar.' },
    stage:   { name: 'Stagecoach',    icon: '🐴', size: 'small',  crew: [2, 3], loot: [1400, 2100], map: 'stage',   getaway: 'canyon', blurb: 'In the open at a water stop. Shotgun guard and an outrider.' },
    payroll: { name: 'Payroll office',icon: '⛏️', size: 'medium', crew: [3, 4], loot: [2400, 3600], map: 'payroll', getaway: 'desert', blurb: 'The mine\'s pay for the month, two guards and a clerk.' },
    bank:    { name: 'Small-town bank', icon: '🏦', size: 'medium', crew: [3, 4], loot: [3000, 4600], map: 'bank', getaway: 'desert', blurb: 'A safe, a strongbox and two tills. Tellers watch the counter.' },
    citybank:{ name: 'City bank',     icon: '🏛️', size: 'big',    crew: [4, 5], loot: [6000, 9000], map: 'citybank', getaway: 'desert', blurb: 'A vault with two safes, an office strongbox, three guards and a crowd.' },
    train:   { name: 'Express train', icon: '🚂', size: 'big',    crew: [4, 5], loot: [4800, 7200], map: 'train',   getaway: 'rail',   blurb: 'Stopped on the line. Mail car and express car, guards in each.' },
    river:   { name: 'Riverboat',     icon: '🛶', size: 'big',    crew: [4, 5], loot: [4400, 6600], map: 'river',   getaway: 'river',  blurb: 'The purser\'s office behind the saloon. Card players everywhere.' }
  };
  const JOB_IDS = Object.keys(JOBS);
  const GETAWAYS = {
    desert: { name: 'Open desert',   rock: 0.07, cactus: 0.04, gully: 0.05, wagon: 0.01 },
    rail:   { name: 'Along the rail line', rock: 0.05, cactus: 0.03, gully: 0.03, wagon: 0.02, rail: 1 },
    canyon: { name: 'Through the canyon', rock: 0.08, cactus: 0.01, gully: 0.04, wagon: 0, walls: true },
    river:  { name: 'Across the river ford', rock: 0.06, cactus: 0.02, gully: 0.03, wagon: 0.01, ford: true }
  };

  // ---------- the territory ----------
  const NODES = {
    start:    { name: 'Clay County hideout', icon: '🏚️', jobs: null },
    town:     { name: 'Town',            icon: '🏘️', jobs: ['store', 'cards', 'stage', 'bank', 'payroll', 'citybank'] },
    junction: { name: 'Rail junction',   icon: '🚉', jobs: ['stage', 'store', 'payroll', 'train'] },
    rivertown:{ name: 'River landing',   icon: '⚓', jobs: ['cards', 'store', 'bank', 'river'] },
    canyon:   { name: 'Canyon',          icon: '🏜️', jobs: null },
    water:    { name: 'Water hole',      icon: '💧', jobs: null },
    ranch:    { name: 'Ranch',           icon: '🐄', jobs: null },
    crossing: { name: 'River crossing',  icon: '🌊', jobs: null },
    ghost:    { name: 'Ghost town',      icon: '👻', jobs: null },
    rail:     { name: 'Rail line',       icon: '🛤️', jobs: null },
    border:   { name: 'The Mexico border', icon: '🌵', jobs: null }
  };
  const TOWNS = ['Liberty', 'Gallatin', 'Russellville', 'Otterville', 'Corydon', 'Huntington', 'Muncie', 'Adair', 'Blue Cut',
    'Glendale', 'Columbia', 'Savannah', 'Lexington', 'Richmond', 'Winston', 'Sedalia', 'Carthage', 'Baxter Springs',
    'Coffeyville', 'Abilene', 'Dodge', 'Tascosa', 'Mobeetie', 'Fort Griffin', 'San Angelo', 'Del Rio', 'Uvalde', 'Eagle Pass'];
  const WILD_NAMES = { canyon: ['Rattlesnake Canyon', 'Dry Fork', 'Devil\'s Gap', 'Red Bluffs'], water: ['Cottonwood Spring', 'Sweetwater Hole', 'Buffalo Wallow'],
    ranch: ['Bar-K Ranch', 'Widow Pell\'s place', 'Lazy S Ranch'], crossing: ['Brazos Ford', 'Red River Crossing', 'Osage Ferry'],
    ghost: ['Bitter Creek', 'Hollow Flats', 'Paradise (empty)'], rail: ['The KP line', 'Water tower at Mile 40', 'Section camp'] };

  // ---------- shop ----------
  // services (paid for and used at once)
  const ITEMS = {
    bribe:    { name: 'Bribe the sheriff', cost: 300, text: 'Heat −20.' },
    doctor:   { name: 'Town doctor',  cost: 80,  text: 'Heal one wound.' }
  };
  // gear: carried by one rider into a job (2 slots each; Bulk and Pack mule +1). uses: used up (null = keeps).
  // Everything a rider carries is lost if they are killed or jailed. Gear lets anyone do a role's job, worse.
  const GEAR = {
    dynamite: { name: 'Dynamite',          icon: '🧨', cost: 140, uses: 2, text: 'Two sticks. Blast a safe, a door or a wall, or throw one. A Demolitions man sets it in half the time and throws it farther; anyone else burns half the money in a safe.' },
    picks:    { name: 'Lockpicks & drill', icon: '🔩', cost: 160, uses: null, text: 'Pick locks without a sound (slowly). Crack safes 50% faster, but the drill is noisy.' },
    rifle:    { name: 'Long rifle',        icon: '🔭', cost: 200, uses: null, text: '+10 aim and range 9. Counts as a Sniper against a rifleman on the road.' },
    medkit:   { name: 'Medical kit',       icon: '🧰', cost: 150, uses: 3, text: 'Three uses: patch a wound, or help a downed friend up with 2. Stops wounds bleeding on a long ride.' },
    bandages: { name: 'Bandages',          icon: '🩹', cost: 60,  uses: 2, text: 'Two uses: patch +1 wound in a scene.' },
    horse:    { name: 'Fast horse',        icon: '🐎', cost: 150, uses: null, text: 'This rider gallops faster in a getaway, and the horse takes an extra wound.' },
    disguise: { name: 'Disguise',          icon: '🥸', cost: 90,  uses: 1, text: 'One job: witnesses notice this rider 40% less.' },
    rope:     { name: 'Rope',              icon: '🪢', cost: 50,  uses: null, text: 'Tie and gag anyone this rider knocks out: nobody finds the body.' },
    lantern:  { name: 'Dark lantern',      icon: '🏮', cost: 70,  uses: null, text: 'Scout at night: half the chance of being spotted when this rider looks.' },
    // legendary gear: only from four of a kind or better at the trading counter
    colt:     { name: 'Engraved Peacemaker', icon: '🔫', cost: 600, uses: null, legend: true, text: '+15 aim, and reloads 30% faster.' },
    vest:     { name: 'Steel breastplate', icon: '🛡️', cost: 600, uses: null, legend: true, text: '+2 wounds.' },
    thorough: { name: 'Thoroughbred',      icon: '🏇', cost: 600, uses: null, legend: true, text: 'Gallops much faster in a getaway, and the horse takes two more wounds.' },
    nitro:    { name: 'Nitroglycerin',     icon: '⚗️', cost: 600, uses: 2, legend: true, text: 'Two charges. Blasts like a Demolitions man\'s in anyone\'s hands: muffled, and burns none of the money.' }
  };
  const GEAR_IDS = Object.keys(GEAR);

  // ---------- skill upgrades ----------
  // Each level a rider gains offers a choice of up to 3: two from their role's tree (adv ones need a base one first)
  // and one general skill anyone else can learn. Effects are hooked by id in engine.js / scene.js / bots.js.
  const UPGRADES = {
    // general (any role but the one named in not)
    safecrack: { name: 'Safecracker',    gen: true, not: 'hands',    text: 'Cracks safes faster than most (slower than Fast Hands) and picks locks, slowly and silently.' },
    marksman:  { name: 'Marksman',       gen: true, not: 'sniper',   text: '+10 aim.' },
    medic:     { name: 'Field medic',    gen: true, not: 'doc',      text: 'Helps a downed friend up with 2 wounds. Patches with bandages or a kit faster.' },
    mule:      { name: 'Pack mule',      gen: true, not: null,       text: 'Carries one more bag and one more piece of gear.' },
    silver:    { name: 'Silver tongue',  gen: true, not: 'talker',   text: 'Talking someone round works 85% of the time (not 50%). Can sweet-talk a clerk into opening the strongbox.' },
    horseman:  { name: 'Horseman',       gen: true, not: 'wrangler', text: 'Rides faster in a getaway.' },
    thick:     { name: 'Thick skin',     gen: true, not: null,       text: '+1 wound.' },
    // Demolitions
    d_shaped:  { name: 'Shaped charge',  role: 'demo', text: 'Their blasts on a safe, door or wall are barely a thump: +12 suspicion, not +35.' },
    d_powder:  { name: 'Own powder',     role: 'demo', text: 'Brings two sticks of their own to every job, not one.' },
    d_big:     { name: 'Big bang',       role: 'demo', adv: true, text: 'Thrown dynamite hits a 5×5 blast, not 3×3.' },
    d_slide:   { name: 'Rockslide',      role: 'demo', adv: true, text: 'Dynamite thrown in a getaway brings boulders down on the trail behind you.' },
    // Sniper
    s_over:    { name: 'Overwatch',      role: 'sniper', text: 'Free shots at lawmen riding in hit for 2 wounds.' },
    s_spot:    { name: 'Spotter',        role: 'sniper', text: 'Scouts from the rooftops: spotted half as often, exact numbers, and always finds the catch.' },
    s_take:    { name: 'Takedown',       role: 'sniper', adv: true, text: 'Three quiet shots a job, not one, and each is quieter (+12 suspicion).' },
    s_pin:     { name: 'Pinning fire',   role: 'sniper', adv: true, text: 'In a getaway, every shot at a posse rider slows them to half speed for 2 seconds.' },
    // Doc
    c_field:   { name: 'Field surgeon',  role: 'doc', text: 'Patches in half the time; a downed friend gets up with 3 wounds.' },
    c_tonic:   { name: 'Laudanum',       role: 'doc', text: 'A friend the Doc patches shrugs off the next hit.' },
    c_second:  { name: 'Second wind',    role: 'doc', adv: true, text: 'Gets a downed friend straight back up twice a scene (not once), from 6 squares away (not 3).' },
    c_steady:  { name: 'Steady hands',   role: 'doc', adv: true, text: 'Friends within 3 squares of the Doc get +10 aim.' },
    // Scout
    sc_extra:  { name: 'Hawk eye',       role: 'scout', text: 'One more look when scouting.' },
    sc_ghost:  { name: 'Ghost',          role: 'scout', text: 'Witnesses notice them half as much.' },
    sc_trail:  { name: 'Cold trail',     role: 'scout', adv: true, text: 'In a getaway the posse rides in 4 seconds later.' },
    // Brains
    br_plan2:  { name: 'Plan B',         role: 'brains', text: '"Stick to the plan" twice a job.' },
    br_slow:   { name: 'Cut the wire',   role: 'brains', text: 'The law rides in 5 seconds later still.' },
    br_inside: { name: 'Inside man',     role: 'brains', adv: true, text: 'Learns the catch at one target of every job for free.' },
    // Bulk
    bk_mule:   { name: 'Strong back',    role: 'bulk', text: 'Carries 2 more bags.' },
    bk_quiet:  { name: 'Shoulder',       role: 'bulk', text: 'Forcing a door is half as loud.' },
    bk_grit:   { name: 'Grit',           role: 'bulk', adv: true, text: 'The first time this rider goes down in a scene, they stay up with 1 wound.' },
    // Smooth Talker
    tk_charm:  { name: 'Charm',          role: 'talker', text: 'A witness talked round looks away for 18 seconds, not 10.' },
    tk_fence:  { name: 'Fence\'s friend', role: 'talker', text: 'The fence keeps only 18%.' },
    tk_crowd:  { name: 'Crowd pleaser',  role: 'talker', adv: true, text: 'Talking to one calms everyone within 3 squares.' },
    // Fast Hands
    hd_soft:   { name: 'Soft touch',     role: 'hands', text: 'Cracking a safe makes no noise.' },
    hd_quick:  { name: 'Light fingers',  role: 'hands', text: 'Grabs bags in half the time.' },
    hd_master: { name: 'Master cracker', role: 'hands', adv: true, text: 'Cracks 40% faster still.' },
    // Wrangler
    wr_fast:   { name: 'Fast mounts',    role: 'wrangler', text: 'Every horse in the gang is faster again.' },
    wr_sure:   { name: 'Sure-footed',    role: 'wrangler', text: 'Gullies and fords don\'t slow the gang in a getaway.' },
    wr_lose:   { name: 'Lose them',      role: 'wrangler', adv: true, text: 'Once a getaway, when the posse closes in, the gang loses them in the brush (riders close by slow right down for 5 s).' }
  };
  const UPGRADE_IDS = Object.keys(UPGRADES);

  // ---------- catches: what scouting can find out about a target ----------
  // jobs: which targets can have it; beat: what deals with it; worse: what happens if you go in without it
  const REQS = {
    timelock: { name: 'Time-lock safe',       icon: '⏲️', jobs: ['bank', 'payroll', 'river', 'citybank'], beat: 'Dynamite (a Demolitions man does it cleanly)',
      text: 'The safe is on a time lock. No one can crack it: only dynamite opens it.', worse: 'Without dynamite you only get the strongbox and the tills.' },
    ironcar:  { name: 'Iron express car',     icon: '🚃', jobs: ['train'], beat: 'Dynamite or Demolitions',
      text: 'The express car is iron-plated. Its doors can\'t be picked or forced: blast a door or the wall.', worse: 'Without dynamite the safe in the express car is out of reach.' },
    clerkkey: { name: 'Strongbox with a key', icon: '🔑', jobs: ['bank', 'payroll', 'river', 'store', 'citybank'], beat: 'A Smooth Talker (or Silver tongue) to sweet-talk the clerk, or dynamite',
      text: 'The strongbox has no dial: the clerk keeps the key. Talk the clerk into opening it.', worse: 'Without a talker or dynamite the strongbox stays shut.' },
    rifleman: { name: 'Rifleman on the road', icon: '🎯', jobs: ['store', 'cards', 'stage', 'payroll', 'bank', 'citybank', 'train', 'river'], beat: 'A Sniper or a long rifle in the crew',
      text: 'A deputy with a rifle watches the getaway road from the rocks.', worse: 'Without a Sniper or a long rifle he shoots at you all the way along the getaway.' },
    longride: { name: 'A long ride out',      icon: '🩸', jobs: ['store', 'cards', 'stage', 'payroll', 'bank', 'citybank', 'train', 'river'], beat: 'A Doc or a medical kit in the crew',
      text: 'The nearest safe hideout is two days\' ride. Wounds bleed on the way.', worse: 'Without a Doc or a medical kit every wounded rider loses another wound on the ride, and can bleed to death.' }
  };
  const REQ_IDS = Object.keys(REQS);

  // ---------- event cards ----------
  // choice: { label, need: role | 'item:x' | 'cash:n', chance (0..1, default 1), boost: { role: +chance },
  //           win: { text, fx }, lose: { text, fx } }
  // fx: cash, heat, notor, goodwill, hurt (wounds to one), hurtAll, heal (all +n), item: {k:n}, front, recruit (role),
  //     lose (one outlaw walks out), xp (all), jail (one outlaw jailed), spoils (pick 1 of 3 cards)
  const EVENTS = [
    { id: 'sandstorm', where: ['canyon', 'water', 'rail', 'ghost'], title: 'Sandstorm', text: 'A brown wall rolls in off the flats. The horses won\'t face it.',
      choices: [
        { label: 'Wait it out', win: { text: 'A day lost, but nobody hurt.', fx: { front: 0.4 } } },
        { label: 'Push through', chance: 0.55, boost: { scout: 0.35, wrangler: 0.3 }, win: { text: 'You find the trail on the far side. The storm covers your tracks.', fx: { front: -0.4, heat: -4 } }, lose: { text: 'A horse breaks a leg in the dark. Someone takes a fall.', fx: { hurt: 1, front: 0.2 } } }
      ] },
    { id: 'widow', where: ['ranch', 'water'], title: 'The widow\'s ranch', text: 'A widow feeds you supper and asks no questions. The bank is about to take her ranch.',
      choices: [
        { label: 'Pay off her note ($400)', need: 'cash:400', win: { text: 'She cries. Word spreads that you\'re Robin Hoods. Folks won\'t talk to the law.', fx: { cash: -400, goodwill: 2, heat: -6 } } },
        { label: 'Thank her and ride on', win: { text: 'A good night\'s sleep. Everyone heals a little.', fx: { heal: 1 } } },
        { label: 'Take her savings tin', win: { text: '$150 in coins. You don\'t feel good about it, and she tells the sheriff.', fx: { cash: 150, notor: 2, heat: 8, goodwill: -1 } } }
      ] },
    { id: 'ambush', where: ['canyon', 'ghost', 'crossing'], title: 'Bushwhackers', text: 'Rifles in the rocks above the trail. Somebody wants your money.',
      choices: [
        { label: 'Shoot your way through', chance: 0.5, boost: { sniper: 0.35, bulk: 0.1 }, win: { text: 'They scatter, leaving a few dollars and a long rifle.', fx: { cash: 120, item: { rifle: 1 } } }, lose: { text: 'You get through, but not clean.', fx: { hurt: 2 } } },
        { label: 'Talk them down', need: 'talker', chance: 0.8, win: { text: '"Professional courtesy." They ride with you a mile and point out a short cut.', fx: { front: -0.5 } }, lose: { text: 'They take a cut to let you pass.', fx: { cash: -200 } } },
        { label: 'Go around (lose time)', win: { text: 'A long ride, but safe.', fx: { front: 0.5 } } }
      ] },
    { id: 'lame', where: ['canyon', 'rail', 'water', 'crossing', 'ranch'], title: 'Lame horse', text: 'One of the horses comes up limping.',
      choices: [
        { label: 'Let the Wrangler look', need: 'wrangler', win: { text: 'A stone in the shoe. Fixed in a minute.', fx: {} } },
        { label: 'Buy a horse at the next place ($120)', need: 'cash:120', win: { text: 'A sorry nag, but it walks.', fx: { cash: -120 } } },
        { label: 'Ride double', win: { text: 'Slow going.', fx: { front: 0.5 } } }
      ] },
    { id: 'double', where: ['ghost', 'town', 'junction', 'rivertown'], title: 'A double-cross?', text: 'An old friend says he knows the Marshal\'s plans. He wants $200 for them.',
      choices: [
        { label: 'Pay him', need: 'cash:200', chance: 0.55, boost: { talker: 0.3, brains: 0.25 }, win: { text: 'He\'s telling the truth: the Marshal is looking the wrong way.', fx: { cash: -200, heat: -12, front: -0.6 } }, lose: { text: 'He sells you out the same night.', fx: { cash: -200, heat: 10, front: 0.6 } } },
        { label: 'Have the Brains check his story', need: 'brains', win: { text: 'His story has holes. You feed him a false one to pass on.', fx: { front: -0.4 } } },
        { label: 'Send him packing', win: { text: 'He rides off toward town. Probably nothing.', fx: { heat: 3 } } }
      ] },
    { id: 'patrol', where: ['rail', 'crossing', 'water', 'canyon'], title: 'Cavalry patrol', text: 'A column of blue coats is coming up the trail.',
      choices: [
        { label: 'Hide in the brush', chance: 0.6, boost: { scout: 0.3 }, win: { text: 'They pass close enough to smell. Nobody looks.', fx: {} }, lose: { text: 'A trooper spots a hat. Shots, and a mad gallop.', fx: { hurt: 1, heat: 6 } } },
        { label: 'Bluff: "We\'re cattle buyers"', need: 'talker', chance: 0.85, win: { text: 'The lieutenant tips his hat and warns you about outlaws.', fx: { heat: -4 } }, lose: { text: 'He doesn\'t buy it. You run.', fx: { hurt: 1, heat: 8 } } },
        { label: 'Snipe the scout and run', need: 'sniper', chance: 0.7, win: { text: 'Their scout drops; they lose your trail.', fx: { notor: 6, heat: 6, front: -0.6 } }, lose: { text: 'Missed. Now they\'re mad.', fx: { notor: 4, heat: 12, hurt: 1 } } }
      ] },
    { id: 'drifter', where: ['water', 'ghost', 'ranch', 'town', 'junction', 'rivertown'], title: 'A drifter by the fire', text: 'A rangy stranger warms their hands at your fire and asks to ride along.',
      choices: [
        { label: 'Take them on', win: { text: 'Another gun.', fx: { recruit: 'random' } } },
        { label: 'Not tonight', win: { text: 'They shrug and walk into the dark.', fx: {} } }
      ] },
    { id: 'rail', where: ['rail', 'junction'], title: 'The pay car', text: 'A handcar loaded with a section crew\'s pay rattles past, two men pumping.',
      choices: [
        { label: 'Lift the strongbox as it goes', need: 'hands', chance: 0.75, win: { text: 'Gone before they look back. $300.', fx: { cash: 300, notor: 1 } }, lose: { text: 'One of them saw your face.', fx: { cash: 300, heat: 8 } } },
        { label: 'Hold them up', win: { text: 'They hand it over. $300, and the papers will hear.', fx: { cash: 300, notor: 3, heat: 6 } } },
        { label: 'Let them go', win: { text: 'Honest working men. The gang grumbles.', fx: { goodwill: 1 } } }
      ] },
    { id: 'river', where: ['crossing', 'rivertown'], title: 'High water', text: 'The river is up and brown. The ferryman wants $100.',
      choices: [
        { label: 'Pay the ferry ($100)', need: 'cash:100', win: { text: 'Dry boots.', fx: { cash: -100 } } },
        { label: 'Swim the horses across', chance: 0.6, boost: { wrangler: 0.35 }, win: { text: 'Cold, but across, and the water takes your tracks.', fx: { front: -0.5 } }, lose: { text: 'Someone is swept downstream and pulled out half-drowned.', fx: { hurt: 1, front: 0.3 } } }
      ] },
    { id: 'reporter', where: ['town', 'junction', 'rivertown', 'ghost'], title: 'A newspaperman', text: 'A reporter from Kansas City has found your camp. He wants your side of the story.',
      choices: [
        { label: 'Tell him you only rob the railroads and the banks', need: 'talker', win: { text: '"GALLANT BANDITS" runs the next day. Folks warm to you.', fx: { goodwill: 2, notor: 2 } } },
        { label: 'Give him a quote and send him off', win: { text: 'Your name in print. The Marshal reads it too.', fx: { notor: 3, heat: 4 } } },
        { label: 'Run him out of camp', win: { text: 'He writes something nasty instead.', fx: { heat: 3 } } }
      ] },
    { id: 'snake', where: ['canyon', 'water', 'ghost'], title: 'Rattlesnake', text: 'A rattler strikes from under a rock.',
      choices: [
        { label: 'Doc, quick', need: 'doc', win: { text: 'Cut, suck, spit. They\'ll live.', fx: {} } },
        { label: 'Whiskey and a prayer', chance: 0.55, win: { text: 'Sweats it out overnight.', fx: { front: 0.3 } }, lose: { text: 'A bad few days.', fx: { hurt: 2 } } }
      ] },
    { id: 'sheriff', where: ['town', 'junction', 'rivertown'], title: 'An old sheriff', text: 'The sheriff here is close to his pension. He says he\'ll forget your faces, for a price.',
      choices: [
        { label: 'Pay him ($250)', need: 'cash:250', win: { text: 'Your faces come down off his wall.', fx: { cash: -250, heat: -15 } } },
        { label: 'Have the Bulk explain things', need: 'bulk', chance: 0.7, win: { text: 'He forgets you for free.', fx: { heat: -10, notor: 1 } }, lose: { text: 'He has a deputy behind the door.', fx: { hurt: 1, heat: 8 } } },
        { label: 'Leave town quietly', win: { text: 'Nothing gained.', fx: {} } }
      ] },
    { id: 'telegraph', where: ['rail', 'junction', 'crossing'], title: 'The telegraph wire', text: 'The wire to the Marshal\'s office runs right over your heads.',
      choices: [
        { label: 'Cut it', win: { text: 'His orders are a day late everywhere south of here.', fx: { front: -0.6, heat: 3 } } },
        { label: 'Tap it (Brains)', need: 'brains', win: { text: 'You read his orders and learn where he isn\'t looking.', fx: { front: -0.4, heat: -6 } } },
        { label: 'Leave it', win: { text: 'The wire hums on.', fx: {} } }
      ] },
    { id: 'ghosttown', where: ['ghost'], title: 'An empty saloon', text: 'Dust, broken chairs, and a cellar door with a new padlock.',
      choices: [
        { label: 'Pick the lock', need: 'hands', win: { text: 'Somebody else\'s stash: $350, and a marked deck of cards on top of it.', fx: { cash: 350, spoils: 1 } } },
        { label: 'Blow it (1 dynamite)', need: 'item:dynamite', win: { text: '$350, and the whole county heard it.', fx: { cash: 350, item: { dynamite: -1 }, heat: 6, notor: 2 } } },
        { label: 'Leave it be', win: { text: 'Probably for the best.', fx: {} } }
      ] },
    { id: 'herd', where: ['ranch'], title: 'Horses for sale', text: 'The rancher has good horses and needs cash.',
      choices: [
        { label: 'Buy a fast horse ($100)', need: 'cash:100', win: { text: 'Fast and fed.', fx: { cash: -100, item: { horse: 1 } } } },
        { label: 'Steal them at night', chance: 0.6, boost: { wrangler: 0.35 }, win: { text: 'A good horse, no money spent.', fx: { item: { horse: 1 }, heat: 4 } }, lose: { text: 'The rancher shoots first.', fx: { hurt: 1, heat: 8 } } },
        { label: 'Ride on', win: { text: '', fx: {} } }
      ] }
  ];
  const HIDEOUT_EVENTS = [
    { id: 'shares', title: 'A fight over shares', text: 'Somebody thinks they\'re owed a bigger cut. Voices rise.',
      choices: [
        { label: 'Pay them off ($150)', need: 'cash:150', win: { text: 'Peace, for now.', fx: { cash: -150 } } },
        { label: 'Talk it through', need: 'talker', win: { text: 'Everyone laughs by the end of the night.', fx: { xp: 1 } } },
        { label: 'Tell them to like it or leave', chance: 0.6, win: { text: 'They grumble but stay.', fx: {} }, lose: { text: 'They take a horse in the night.', fx: { lose: 1 } } }
      ] },
    { id: 'paper', title: 'Your faces in the paper', text: 'A peddler brings a newspaper. There\'s a drawing of you, and it\'s a good likeness.',
      choices: [
        { label: 'Shave, cut hair, new hats ($80)', need: 'cash:80', win: { text: 'Nobody would know you.', fx: { cash: -80, heat: -8 } } },
        { label: 'Laugh it off', win: { text: 'The Marshal has the same paper.', fx: { heat: 3 } } }
      ] },
    { id: 'stranger', title: 'A wounded stranger', text: 'A man with a bullet in his leg staggers up to the hideout. He says the law is after him too.',
      choices: [
        { label: 'Doc patches him up; he joins', need: 'doc', win: { text: 'He owes you his life.', fx: { recruit: 'random' } } },
        { label: 'Take him in', chance: 0.6, win: { text: 'He mends and rides with you.', fx: { recruit: 'random' } }, lose: { text: 'He was a Pinkerton plant. He\'s gone by morning, and so is your cover.', fx: { heat: 12 } } },
        { label: 'Turn him away', win: { text: 'He limps off.', fx: {} } }
      ] },
    { id: 'quiet', title: 'A quiet week', text: 'Rain on the roof, cards, beans. Nobody comes.',
      choices: [{ label: 'Rest', win: { text: 'Everyone heals a little.', fx: { heal: 1, heat: -4 } } }, { label: 'Play cards all week', win: { text: 'Somebody learns a new trick. Pick a card.', fx: { spoils: 1 } } }] },
    { id: 'informer', title: 'Someone in town talks', text: 'The storekeeper has been asking where you go at night.',
      choices: [
        { label: 'Pay for his silence ($100)', need: 'cash:100', win: { text: 'His memory gets worse.', fx: { cash: -100 } } },
        { label: 'Lean on him (Bulk)', need: 'bulk', win: { text: 'He won\'t talk. He won\'t forget either.', fx: { notor: 1 } } },
        { label: 'Move out early', win: { text: 'You leave before dawn.', fx: { front: 0.3 } } }
      ] }
  ];

  // ---------- names and looks ----------
  const FIRST = ['Cole', 'Frank', 'Jim', 'Bob', 'Clell', 'Ed', 'Bill', 'Wes', 'Charlie', 'Belle', 'Pearl', 'Etta', 'Rose', 'Kate', 'Sam', 'Tom',
    'Dick', 'Harry', 'Ike', 'Johnny', 'Lou', 'Nell', 'Abe', 'Zeke', 'Jed', 'Clem', 'Hank', 'Mattie', 'Josie', 'Ada', 'Luke', 'Silas', 'Amos', 'Mae'];
  const LAST = ['Younger', 'Miller', 'Pitts', 'Chadwell', 'Ryan', 'Hite', 'Stiles', 'Kimes', 'Barlow', 'Starr', 'Hart', 'Dunn', 'Logan', 'Pike',
    'Varner', 'Quill', 'Rudd', 'Toller', 'Wade', 'Greer', 'Haskell', 'Cobb', 'Draper', 'Fenn', 'Mabry', 'Teague', 'Pruitt', 'Ashby'];
  const NICKS = ['Dusty', 'Two-Bit', 'Smiley', 'Kid', 'Doc', 'Preacher', 'Lefty', 'Shorty', 'Red', 'Slim', 'Ace', 'Blue', 'Tex', 'Whisper', 'Six-Gun', 'Sundown'];
  const MARSHALS = ['Marshal Eli Hale', 'Marshal Amos Thorne', 'Marshal Cyrus Vail', 'Marshal Ruth Calder'];
  const HUNTERS = ['Silas "Deadeye" Crane', 'Jack Coldwater', 'The Comanche Kid', 'Ma Breck', 'Nathaniel Grieve'];
  const SKIN = ['#f1c9a5', '#e0ac85', '#c68863', '#9c6644', '#7a4b2e', '#5a3420'];
  const HAIR = ['#2b1d14', '#4a2f1c', '#7b4a24', '#b08a4a', '#d9c08a', '#8a8a8a', '#a2401e'];
  const HATS = ['#3b2a1e', '#6b4a2e', '#8b6a44', '#1f1f22', '#a89070', '#5a3a2a', '#cfc2a4'];
  const CLOTH = ['#7d2e24', '#335c67', '#5b6b3a', '#7a5c3a', '#4a3a5c', '#8a6a2a', '#2e3a4a'];

  // ---------- newspaper ----------
  // rec: { type, town, take, alarm, kills: { guard, law, civ }, dyn, doors, jailed, dead, clean, gentle }
  function headline(rec, gangName) {
    const J = JOBS[rec.type] ? JOBS[rec.type].name.toUpperCase() : 'JOB';
    const T = (rec.town || '').toUpperCase();
    if (rec.kills.civ) return `MASSACRE AT ${T}: ${gangName.toUpperCase()} GUN DOWN TOWNSFOLK`;
    if (rec.kills.law >= 2) return `LAWMEN SLAIN IN ${T} ${J} RAID`;
    if (rec.kills.law || rec.kills.guard) return `BLOOD SPILLED AT THE ${T} ${J}`;
    if (rec.dyn) return `${T} ${J} BLOWN SKY HIGH`;
    if (rec.clean && rec.take > 0) return `${T} ${J} EMPTIED: NOBODY SAW A THING`;
    if (rec.gentle && rec.take > 0) return `GENTLEMEN BANDITS ROB ${T} ${J}, NO ONE HURT`;
    if (rec.take >= 3500) return `BIGGEST HAUL IN YEARS: $${rec.take.toLocaleString()} TAKEN AT ${T}`;
    if (rec.take <= 0) return `BUNGLED RAID AT ${T}: OUTLAWS FLEE EMPTY-HANDED`;
    return `${T} ${J} ROBBED IN BROAD DAYLIGHT`;
  }
  // ---------- 1-v-1: the Marshal as a player ----------
  // Money comes in every round (each town the gang rides into), more as the gang's name grows. Men are hired for good
  // and lost when they're killed; the pool cap is the same as the bot Marshal's (3 + notoriety/8 + heat/20).
  // Cards: 'target' cards are sealed with his placement (only scouting finds them); 'public' cards happen at once and
  // both screens see them; 'place' cards add men to this round's placement.
  const VS = {
    startFunds: 500, startForce: { deputy: 3, pink: 0, hunter: 0, cav: 0 },
    income: (notor, heat) => Math.round((250 + 6 * notor + 2 * heat) / 10) * 10,
    hire: {
      deputy: { cost: 150, notor: 0, text: 'Cheap and steady. Rides in waves and with the posse.' },
      pink:   { cost: 300, notor: 8, text: 'Better shots, see farther, harder to talk round or scare into giving up.' },
      hunter: { cost: 400, notor: 16, text: 'A tracker and bounty hunter: tough and deadly, hunts the wounded.' },
      cav:    { cost: 300, notor: 30, text: 'Cavalry: the fastest riders in a getaway.' }
    },
    sharp: { cost: 450, text: 'Your sharpshooter. Once a getaway you can post him on a ridge ahead of the gang.' },
    cards: {
      ironsafe:  { kind: 'target', cost: 200, icon: '🔩', name: 'An iron safe', jobs: ['bank', 'payroll', 'river', 'citybank', 'train'], text: 'Have the bank fit a time-lock safe (or iron-plate the express car). Only dynamite opens it.', req: t => t === 'train' ? 'ironcar' : 'timelock' },
      keybox:    { kind: 'target', cost: 120, icon: '🔑', name: 'Keep the key', jobs: ['bank', 'payroll', 'river', 'store', 'citybank'], text: 'The clerk keeps the strongbox key on him. Only a sweet-talker or dynamite opens it.', req: () => 'clerkkey' },
      ridge:     { kind: 'target', cost: 150, icon: '🎯', name: 'A rifle on the road', jobs: null, text: 'A deputy with a rifle watches the road out of town, unless the gang brings a Sniper or a long rifle.', req: () => 'rifleman' },
      deputize:  { kind: 'place', cost: 120, icon: '⭐', name: 'Deputize townsfolk', text: 'Two extra deputies for this round only.' },
      wire:      { kind: 'public', cost: 150, icon: '📨', name: 'Wire ahead', text: 'Your front jumps ahead at once.' },
      posters:   { kind: 'public', cost: 100, icon: '📜', name: 'Reward posters', text: 'Posters in every town: the gang\'s scouts are spotted far more often this round.' },
      informer:  { kind: 'public', cost: 200, icon: '🕵️', name: 'Plant an informer', text: 'Learn where the gang is right now, and which trail they take next.' },
      telegraph: { kind: 'public', cost: 100, icon: '⚡', name: 'Telegraph the posse', text: 'The next posse saddles up 3 seconds sooner.' }
    },
    hand: 3, plays: 2,
    pauseBudget: 30,                  // seconds of pause the gang gets per job (heist and getaway together)
    tokens: { start: 1, every: 6, max: 3 }, // the Marshal's orders inside a scene: one every 6 s of play, 3 at most
    push: 0.8, pushOff: 0.4,          // the front: +0.8 columns on the trail he pushes, -0.4 on the other two
    roadAhead: 10, wireFront: 0.6
  };
  // ---------- the collection (FTL's ships): named gangs and named lawmen, unlocked across runs ----------
  // Real 19th-century outlaws and lawmen, told the way the dime novels told them. Portraits are drawn in code (render.js):
  // look keys as for any rider, plus hatK 3 derby, 4 sombrero, 5 plumed hat, 6 Ranger's wide brim; long: long hair;
  // sack: a flour sack over the head; mous: a handlebar moustache; scar; specs.
  // A gang: riders (the starting 3, the first is the leader), quirk (what changes in play; hooked by id in engine.js,
  // scene.js and bots.js), unlock (an achievement id in collection.js, with its hint). 'nobodies' is open from the start
  // and keeps the classic starts (the Quiet Ones, the Hard Cases, the Charmers, a random gang).
  const OUTLAWS = {
    nobodies: { name: 'The Nobodies', leader: 'Three drifters', years: 'any year', unlock: null,
      bio: 'Nobody has heard of you yet. Pick one of the classic starts: the Quiet Ones, the Hard Cases, the Charmers, or three drifters at random.',
      perks: ['The classic starting gangs.'], quirk: { id: null, text: 'No legend to live up to, and none to help.' } },
    james: { name: 'The James-Younger Gang', leader: 'Jesse James', years: '1866-1876', unlock: { id: 'founders', text: 'Reach the Mexico border with all three of a gang\'s founders still riding.' },
      bio: 'Missouri bushwhackers turned bank robbers. Jesse plans it, Frank covers it from across the street, Cole Younger carries it out. Every paper in the country prints their names.',
      perks: ['Jesse: Brains, Quick Draw, Plan B', 'Frank: Sniper with a long rifle, Cool Head', 'Cole: Bulk, Tough, a fast horse'],
      quirk: { id: 'kin', text: 'Missouri kin: in the first five days\' ride of the map the Marshal\'s front gains half as much, and lying low there costs no ground. But they\'re famous: +2 notoriety on every job.' },
      riders: [
        { id: 'jesse', name: 'Jesse James', nick: 'Dingus', role: 'brains', trait: 'quick', ups: ['br_plan2'], gear: ['bandages'], look: { skin: '#f1c9a5', hair: '#7b4a24', hat: '#3b2a1e', cloth: '#335c67', band: '#7d2e24', beard: 1, hatK: 1, eyes: 0 } },
        { id: 'frank', name: 'Frank James', nick: 'Buck', role: 'sniper', trait: 'calm', ups: [], gear: ['rifle'], look: { skin: '#e0ac85', hair: '#4a2f1c', hat: '#6b4a2e', cloth: '#2e3a4a', band: '#5b6b3a', beard: 3, hatK: 0, eyes: 1, mous: 1 } },
        { id: 'cole', name: 'Cole Younger', nick: '', role: 'bulk', trait: 'tough', ups: [], gear: ['horse'], look: { skin: '#e0ac85', hair: '#b08a4a', hat: '#8b6a44', cloth: '#7a5c3a', band: '#8a6a2a', beard: 2, hatK: 2, eyes: 0 } }] },
    belle: { name: 'Belle Starr\'s Gang', leader: 'Belle Starr', years: '1875-1889', unlock: { id: 'sweettalk', text: 'Have a Smooth Talker sweet-talk a clerk into opening a keyed strongbox.' },
      bio: 'The Bandit Queen of Younger\'s Bend rides side-saddle in black velvet with two pistols. Her riders steal horses from one end of the Nations to the other.',
      perks: ['Belle: Smooth Talker, Famous Face (the Police Gazette loves her), a fast horse', 'Sam Starr: Wrangler, Loyal', 'Blue Duck: Scout, Jumpy, a dark lantern'],
      quirk: { id: 'horses', text: 'Horse thieves: a town they visit leaves a stolen fast horse in the stash (if none is waiting there), but stolen horses are noticed: heat +8 each time.' },
      riders: [
        { id: 'belle', name: 'Belle Starr', nick: 'Bandit Queen', she: true, role: 'talker', trait: 'famous', ups: [], gear: ['horse'], look: { skin: '#f1c9a5', hair: '#2b1d14', hat: '#1f1f22', cloth: '#1f1f22', band: '#7d2e24', beard: 0, hatK: 5, eyes: 1, long: 1 } },
        { id: 'samstarr', name: 'Sam Starr', nick: '', role: 'wrangler', trait: 'loyal', ups: [], gear: ['horse'], look: { skin: '#9c6644', hair: '#2b1d14', hat: '#5a3a2a', cloth: '#8a6a2a', band: '#335c67', beard: 0, hatK: 1, eyes: 0, long: 1 } },
        { id: 'blueduck', name: 'Blue Duck', nick: '', role: 'scout', trait: 'jumpy', ups: [], gear: ['lantern'], look: { skin: '#9c6644', hair: '#2b1d14', hat: '#335c67', cloth: '#335c67', band: '#e8c35a', beard: 0, hatK: 2, eyes: 1, long: 1 } }] },
    wildbunch: { name: 'The Wild Bunch', leader: 'Butch Cassidy', years: '1896-1901', unlock: { id: 'citybank', text: 'Rob a city bank without the alarm going off.' },
      bio: 'Butch Cassidy\'s train and bank men out of the Hole-in-the-Wall, where no posse ever followed. Butch likes to say he never killed a man. Elzy Lay likes dynamite a little too much.',
      perks: ['Butch Cassidy: Brains, Lucky, Plan B, Silver tongue, bandages and a medical kit', 'The Sundance Kid: Sniper, Quick Draw, Overwatch, a fast horse', 'Elzy Lay: Demolitions, Cool Head, Shaped charge, dynamite'],
      quirk: { id: 'hole', text: 'Hole-in-the-Wall: lying low cools 25 heat a day (not 12) and the Marshal\'s front gains only 0.1 a day while they hide.' },
      riders: [
        { id: 'butch', name: 'Butch Cassidy', nick: '', role: 'brains', trait: 'lucky', ups: ['br_plan2', 'silver'], gear: ['bandages', 'medkit'], look: { skin: '#f1c9a5', hair: '#b08a4a', hat: '#a89070', cloth: '#7a5c3a', band: '#335c67', beard: 0, hatK: 3, eyes: 0 } },
        { id: 'sundance', name: 'Harry Longabaugh', nick: 'Sundance Kid', role: 'sniper', trait: 'quick', ups: ['s_over'], gear: ['horse'], look: { skin: '#f1c9a5', hair: '#4a2f1c', hat: '#1f1f22', cloth: '#2e3a4a', band: '#a2401e', beard: 1, hatK: 1, eyes: 1, mous: 1 } },
        { id: 'elzy', name: 'Elzy Lay', nick: '', role: 'demo', trait: 'calm', ups: ['d_shaped'], gear: ['dynamite'], look: { skin: '#e0ac85', hair: '#2b1d14', hat: '#6b4a2e', cloth: '#5b6b3a', band: '#8a6a2a', beard: 3, hatK: 0, eyes: 0 } }] },
    dalton: { name: 'The Dalton Brothers', leader: 'Bob Dalton', years: '1890-1892', unlock: { id: 'shookoff', text: 'Shake off a posse ambush without losing anyone.' },
      bio: 'Three brothers who wore the badge as deputy marshals in the Nations before they took to robbing trains. They know how a Marshal thinks. Coffeyville is the end of the line, if they let it be.',
      perks: ['Bob Dalton: Scout, Quick Draw', 'Grat Dalton: Bulk, Tough, dynamite', 'Emmett Dalton: Wrangler, Lucky, a fast horse'],
      quirk: { id: 'exlaw', text: 'Ex-lawmen: every look they take is as sharp as a Scout\'s (exact numbers, always finds the catch). The law hates turncoats: every lawman they kill brings +4 heat more.' },
      riders: [
        { id: 'bob', name: 'Bob Dalton', nick: '', role: 'scout', trait: 'quick', ups: [], gear: ['bandages'], look: { skin: '#f1c9a5', hair: '#7b4a24', hat: '#cfc2a4', cloth: '#7d2e24', band: '#2e3a4a', beard: 1, hatK: 0, eyes: 0, mous: 1 } },
        { id: 'grat', name: 'Grat Dalton', nick: '', role: 'bulk', trait: 'tough', ups: [], gear: ['dynamite'], look: { skin: '#e0ac85', hair: '#4a2f1c', hat: '#3b2a1e', cloth: '#4a3a5c', band: '#7d2e24', beard: 2, hatK: 2, eyes: 1 } },
        { id: 'emmett', name: 'Emmett Dalton', nick: '', role: 'wrangler', trait: 'lucky', ups: [], gear: ['horse'], look: { skin: '#f1c9a5', hair: '#b08a4a', hat: '#8b6a44', cloth: '#335c67', band: '#e8c35a', beard: 0, hatK: 1, eyes: 0 } }] },
    sambass: { name: 'Sam Bass\'s Gang', leader: 'Sam Bass', years: '1877-1878', unlock: { id: 'train', text: 'Rob an express train.' },
      bio: 'A horse-racing cowboy who robbed the Union Pacific at Big Spring of $60,000 in fresh gold coin, then spent it like water all over Texas. Jim Murphy smiles a lot.',
      perks: ['Sam Bass: Wrangler, Lucky, a fast horse', 'Joel Collins: Bulk, Tough, dynamite', 'Jim Murphy: Smooth Talker, Jumpy, a disguise'],
      quirk: { id: 'gold', text: 'Big Spring gold: express trains pay 30% more. Generous Sam: every rider\'s share is 15% of a take (not 10%), so they want out sooner.' },
      riders: [
        { id: 'sam', name: 'Sam Bass', nick: '', role: 'wrangler', trait: 'lucky', ups: [], gear: ['horse', 'bandages'], look: { skin: '#f1c9a5', hair: '#4a2f1c', hat: '#a89070', cloth: '#8a6a2a', band: '#7d2e24', beard: 1, hatK: 0, eyes: 1 } },
        { id: 'joel', name: 'Joel Collins', nick: '', role: 'bulk', trait: 'tough', ups: [], gear: ['dynamite'], look: { skin: '#c68863', hair: '#2b1d14', hat: '#3b2a1e', cloth: '#7a5c3a', band: '#5b6b3a', beard: 2, hatK: 2, eyes: 0 } },
        { id: 'murphy', name: 'Jim Murphy', nick: '', role: 'talker', trait: 'jumpy', ups: [], gear: ['disguise'], look: { skin: '#f1c9a5', hair: '#a2401e', hat: '#6b4a2e', cloth: '#4a3a5c', band: '#8a6a2a', beard: 0, hatK: 3, eyes: 1, specs: 1 } }] },
    blackbart: { name: 'Black Bart', leader: 'Black Bart, the Po8', years: '1875-1883', unlock: { id: 'quietcoach', text: 'Rob a stagecoach without firing a shot.' },
      bio: 'A polite gentleman in a flour sack and a derby who robbed Wells Fargo coaches with an empty shotgun, on foot, and left poems behind. He usually works alone; this time he has hired two drifters.',
      perks: ['Black Bart: Smooth Talker, Cool Head, rope', 'Two drifters: a Scout and a Bulk'],
      quirk: { id: 'poet', text: 'The Po8: he leaves a poem at every job (+4 notoriety and +4 heat: every paper prints it), and the posse wastes time reading it (it rides in 2 s later). Stagecoaches pay 20% more. He never fires a shot: Bart always holds his fire.' },
      riders: [
        { id: 'bart', name: 'Charles Boles', nick: 'Black Bart', role: 'talker', trait: 'calm', ups: [], gear: ['rope'], look: { skin: '#f1c9a5', hair: '#cfc2a4', hat: '#1f1f22', cloth: '#2e3a4a', band: '#cfc2a4', beard: 1, hatK: 3, eyes: 0, sack: 1, mous: 1 } },
        { role: 'scout', drifter: true },
        { role: 'bulk', drifter: true }] },
    reno: { name: 'The Reno Brothers', leader: 'Frank Reno', years: '1866-1868', unlock: { id: 'demolock', text: 'Beat a time-lock safe with a Demolitions man\'s dynamite.' },
      bio: 'The Indiana brothers who stopped an Ohio & Mississippi express at Seymour and robbed it: the first train robbery in peacetime. They carry more powder than sense.',
      perks: ['Frank Reno: Demolitions, Tough, Shaped charge, 4 sticks of dynamite', 'John Reno: Brains, Cool Head, a medical kit', 'Simeon Reno: Fast Hands, Light Feet, lockpicks'],
      quirk: { id: 'rail', text: 'Train men: express trains pay 35% more, and the express stops in ordinary towns for them too (a town\'s big job can be the train). They start with 4 sticks of dynamite and a medical kit.' },
      riders: [
        { id: 'frankreno', name: 'Frank Reno', nick: '', role: 'demo', trait: 'tough', ups: ['d_shaped'], gear: ['dynamite', 'dynamite'], look: { skin: '#e0ac85', hair: '#2b1d14', hat: '#3b2a1e', cloth: '#7d2e24', band: '#2e3a4a', beard: 2, hatK: 3, eyes: 0 } },
        { id: 'johnreno', name: 'John Reno', nick: '', role: 'brains', trait: 'calm', ups: [], gear: ['medkit'], look: { skin: '#f1c9a5', hair: '#4a2f1c', hat: '#5a3a2a', cloth: '#4a3a5c', band: '#8a6a2a', beard: 3, hatK: 0, eyes: 1, mous: 1 } },
        { id: 'simreno', name: 'Simeon Reno', nick: '', role: 'hands', trait: 'light', ups: [], gear: ['picks'], look: { skin: '#f1c9a5', hair: '#7b4a24', hat: '#8b6a44', cloth: '#5b6b3a', band: '#a2401e', beard: 0, hatK: 1, eyes: 0 } }] },
    murrieta: { name: 'Joaquín Murrieta\'s Riders', leader: 'Joaquín Murrieta', years: '1850-1853 (and the legend after)', unlock: { id: 'retire', text: 'Win a run: cross into Mexico with the money.' },
      bio: 'The Robin Hood of El Dorado, as the corridos tell it: a wronged miner who rode with Three-Fingered Jack and gave to the poor. Every village hides them; the border is home.',
      perks: ['Joaquín Murrieta: Wrangler, Quick Draw, a fast horse', 'Three-Fingered Jack García: Bulk, Tough, dynamite', 'Reyes Feliz: Scout, Light Feet, bandages'],
      quirk: { id: 'robin', text: 'Robin Hood: they start with 1 goodwill, and every job pulled off without the alarm or a killing adds 1 more (every 2 goodwill takes a man off each job and makes scouts harder to spot).' },
      riders: [
        { id: 'joaquin', name: 'Joaquín Murrieta', nick: '', role: 'wrangler', trait: 'quick', ups: [], gear: ['horse'], look: { skin: '#c68863', hair: '#2b1d14', hat: '#6b4a2e', cloth: '#1f1f22', band: '#c8301e', beard: 1, hatK: 4, eyes: 1, long: 1, mous: 1 } },
        { id: 'threefinger', name: 'Manuel García', nick: 'Three-Fingered Jack', role: 'bulk', trait: 'tough', ups: [], gear: ['dynamite'], look: { skin: '#9c6644', hair: '#2b1d14', hat: '#8b6a44', cloth: '#7a5c3a', band: '#e8c35a', beard: 2, hatK: 4, eyes: 0, scar: 1 } },
        { id: 'reyes', name: 'Reyes Feliz', nick: '', role: 'scout', trait: 'light', ups: [], gear: ['bandages'], look: { skin: '#c68863', hair: '#4a2f1c', hat: '#a89070', cloth: '#5b6b3a', band: '#335c67', beard: 0, hatK: 4, eyes: 0 } }] }
  };
  const OUTLAW_IDS = Object.keys(OUTLAWS);
  // Lawmen for the Marshal's side (solo Marshal and 1-v-1). funds: + starting purse; force: his starting men;
  // hire: { k: { cost, notor } } overrides; cards: { id: cost } overrides; no: men he can never hire; mods go into the
  // gang's run (st.vs.mods, engine.js / scene.js): lawAim (every lawman), posseExtra (deputies added to every posse),
  // posseSooner (s), frontStart, frontRide (+ a ride), frontEarly / frontLate { cols, add }, informAfterJob, poolBonus;
  // income: + a round; jailPay: $ for every outlaw jailed.
  const LAWMEN = {
    county: { name: 'Marshal Eli Hale', title: 'County marshal', years: 'any year', unlock: null, look: { skin: '#e0ac85', hair: '#8a8a8a', hat: '#6b4a2e', cloth: '#7a5c3a', band: '#4a3a5c', beard: 3, hatK: 0, eyes: 0, mous: 1 },
      bio: 'A county marshal with three deputies, a telegraph office and a long memory.', perks: ['Three deputies and $500 to start.'], quirk: 'By the book: no tricks, no weaknesses.' },
    pinkerton: { name: 'Allan Pinkerton', title: 'The Pinkerton National Detective Agency', years: '1850-1884', unlock: { id: 'm_win', text: 'As the Marshal, win a match (solo or 1-v-1).' }, look: { skin: '#f1c9a5', hair: '#8a8a8a', hat: '#1f1f22', cloth: '#1f1f22', band: '#7d2e24', beard: 2, hatK: 3, eyes: 1 },
      bio: '"We never sleep." The agency\'s founder runs informers in every town and sends his operatives after the gang personally.',
      perks: ['Pinkertons cost $220 and can be hired from the start (not notoriety 8).', 'Plant an informer costs $100.'], quirk: 'The Agency doesn\'t call the army: he can never hire cavalry.',
      hire: { pink: { cost: 220, notor: 0 } }, cards: { informer: 100 }, no: ['cav'] },
    reeves: { name: 'Bass Reeves', title: 'Deputy U.S. Marshal, Fort Smith', years: '1875-1907', unlock: { id: 'm_ambush', text: 'As the Marshal, catch the gang with your front (an ambush).' }, look: { skin: '#5a3420', hair: '#2b1d14', hat: '#1f1f22', cloth: '#5a3a2a', band: '#e8c35a', beard: 1, hatK: 1, eyes: 0, mous: 1 },
      bio: 'The greatest tracker in the Nations, a master of disguise who brought in over three thousand outlaws and never lost a fight.',
      perks: ['Tracker: after every robbery he learns which trail they take next (a free informer).', 'Disguises: Reward posters cost $50 and their scouts are spotted 6 points more often all match.'], quirk: 'Works mostly alone: his pool of men is 1 smaller.',
      cards: { posters: 50 }, mods: { informAfterJob: true, poolBonus: -1, spotAdd: 0.06 } },
    earp: { name: 'Wyatt Earp', title: 'Deputy marshal, Dodge City and Tombstone', years: '1876-1882', unlock: { id: 'm_three', text: 'As the Marshal, have three outlaws killed or jailed in one match.' }, look: { skin: '#f1c9a5', hair: '#d9c08a', hat: '#1f1f22', cloth: '#1f1f22', band: '#cfc2a4', beard: 0, hatK: 0, eyes: 1, mous: 1 },
      bio: 'A cool hand with a Colt, backed by his brothers and Doc Holliday. When the shooting starts his men don\'t miss.',
      perks: ['Every lawman shoots +5 aim, in heists and getaways.', 'The Earps ride with him: he starts with 2 deputies and a bounty hunter (Doc Holliday).'], quirk: 'Gamblers\' money: he starts with $350, not $500.',
      funds: -150, force: { deputy: 2, pink: 0, hunter: 1, cav: 0 }, mods: { lawAim: 5 } },
    tilghman: { name: 'Bill Tilghman', title: 'One of the Three Guardsmen of Oklahoma', years: '1889-1924', unlock: { id: 'm_nolost', text: 'As the Marshal, stop a run without losing a single man.' }, look: { skin: '#e0ac85', hair: '#7b4a24', hat: '#a89070', cloth: '#335c67', band: '#7d2e24', beard: 0, hatK: 1, eyes: 0, mous: 1 },
      bio: 'He brought them in alive when he could, and he could more often than anyone. Patient, honest, and very hard to fool.',
      perks: ['Sealed cards (an iron safe, keep the key, a rifle on the road, deputize) cost half.', 'Brings them in alive: $150 of reward money for every outlaw jailed.'], quirk: 'No sharpshooter: he won\'t shoot a man from a ridge.',
      cards: { ironsafe: 100, keybox: 60, ridge: 75, deputize: 60 }, jailPay: 150, no: ['sharp'] },
    heck: { name: 'Heck Thomas', title: 'One of the Three Guardsmen of Oklahoma', years: '1886-1912', unlock: { id: 'm_quick', text: 'As the Marshal, finish a gang (every rider dead or jailed) by day 16.' }, look: { skin: '#e0ac85', hair: '#4a2f1c', hat: '#5a3a2a', cloth: '#8a6a2a', band: '#2e3a4a', beard: 2, hatK: 2, eyes: 1 },
      bio: 'He followed the Doolin gang for years and never gave up a trail. His posses ride with shotguns.',
      perks: ['Shotgun posse: two extra deputies ride with every posse (not from his pool).', 'Dogged: his front gains 0.1 more on every ride.'], quirk: 'A posse man, not a politician: $50 less every round.',
      income: -50, mods: { posseExtra: 2, frontRide: 0.1 } },
    parker: { name: 'Judge Parker\'s Deputies', title: 'The court of Judge Isaac Parker, Fort Smith', years: '1875-1896', unlock: { id: 'm_trap', text: 'As the Marshal, have a sealed card catch them: they rob a job with your card on it and can\'t beat it.' }, look: { skin: '#f1c9a5', hair: '#cfc2a4', hat: '#1f1f22', cloth: '#1f1f22', band: '#cfc2a4', beard: 2, hatK: 3, eyes: 1, specs: 1 },
      bio: 'The Hanging Judge sends two hundred deputies into the Indian Territory. Not all of them come back, but there are always more.',
      perks: ['Two hundred deputies: deputies cost $100, and his pool of men is 2 bigger.'], quirk: 'Fort Smith is a long way off: his front starts half a day farther back.',
      hire: { deputy: { cost: 100, notor: 0 } }, mods: { poolBonus: 2, frontStart: -0.5 } },
    ranger: { name: 'Captain Leander McNelly', title: 'Texas Rangers, Special Force', years: '1874-1876', unlock: { id: 'm_loud', text: 'As the Marshal, beat a gang whose notoriety passed 60.' }, look: { skin: '#e0ac85', hair: '#7b4a24', hat: '#cfc2a4', cloth: '#7a5c3a', band: '#c8301e', beard: 1, hatK: 6, eyes: 0, mous: 1 },
      bio: 'A frail Methodist preacher\'s son who led the toughest company of Rangers on the Rio Grande. Texas is his country.',
      perks: ['Rangers: cavalry costs $250 and can be hired from notoriety 12 (not 30).', 'His posses ride out 2 s sooner.'], quirk: 'Texas is his, Missouri isn\'t: his front gains 0.3 more a ride in the last four days\' ride of the map, and 0.2 less in the first four.',
      hire: { cav: { cost: 250, notor: 12 } }, mods: { posseSooner: 2, frontEarly: { cols: 4, add: -0.2 }, frontLate: { cols: 4, add: 0.3 } } }
  };
  const LAWMAN_IDS = Object.keys(LAWMEN);
  // the bot gang's hidden personalities in solo Marshal (bots.js reads st.persona); revealed at the end
  const PERSONAS = {
    careful: { name: 'Careful', icon: '🧐', style: 'smart', text: 'Sneaked in where they could, lay low whenever the heat rose, and rode on rather than walk into a guarded job.', lowHeat: 35, skipLaw: 5, bigBias: 1 },
    greedy:  { name: 'Greedy',  icon: '💰', style: 'smart', text: 'Went for the biggest score in every town and hired guns to carry it.', lowHeat: 75, skipLaw: 99, bigBias: 1.2, hireMore: true },
    wild:    { name: 'Wild',    icon: '🧨', style: 'loud', plan: 'smart', text: 'Kicked in doors, blew the safes and shot it out with your men.', lowHeat: 45, skipLaw: 99, bigBias: 1.1 },
    ghostly: { name: 'Ghostly', icon: '👻', style: 'smart', text: 'Scouted everything twice, slipped out by back trails and kept off the main roads.', lowHeat: 40, skipLaw: 4.5, bigBias: 1, ghost: true }
  };
  const PERSONA_IDS = Object.keys(PERSONAS);

  // ---------- the deck (Andy, Nov 30: "a Slay the Spire feel where you gain cards/gear with every success") ----------
  // The gang's trick cards, played in real time during a heist or getaway for nerve (deck.js runs them; scene.js hooks
  // their effects). cost: nerve; ucost: cost once upgraded (+); mode: heist, chase or any (a scene only draws cards
  // that work in it); when: quiet = only before the alarm; target: none, tile, law (a lawman), gang (an outlaw), door
  // (a locked door), loot (a closed safe or strongbox), blast (a safe, strongbox, locked door or wall); v: numbers,
  // uv: the numbers once upgraded; law: the Marshal's live view announces it (otherwise he only sees what it does);
  // sig: the named gang whose signature card it is (only in their starting deck). art: the picture (render.js cardArt).
  const CARDS = {
    // common
    smoke:     { name: 'Smoke Bomb', rarity: 'common', cost: 1, mode: 'any', target: 'tile', v: { r: 2.5, dur: 8 }, uv: { r: 3.2, dur: 12 }, law: true,
      text: v => `A cloud of smoke ${Math.round(v.r * 2)} squares across for ${v.dur} s. Nobody sees into it or through it, and shots into it are much harder (−30).` },
    coin:      { name: 'Distraction', rarity: 'common', cost: 0, mode: 'heist', when: 'quiet', target: 'tile', v: { r: 6, dur: 6 }, uv: { r: 8, dur: 9 }, law: false,
      text: v => `Toss a coin. Calm guards within ${v.r} squares walk over to look at it for ${v.dur} s; townsfolk turn to look.` },
    bandage:   { name: 'Bandage', rarity: 'common', cost: 1, mode: 'any', target: 'gang', v: { hp: 1 }, uv: { hp: 2 }, law: false,
      text: v => `An outlaw on their feet gets back ${v.hp} wound${v.hp > 1 ? 's' : ''}.` },
    quickdraw: { name: 'Quick Draw', rarity: 'common', cost: 1, mode: 'any', target: 'gang', v: { aim: 20, dur: 6 }, uv: { aim: 30, dur: 9 }, law: false,
      text: v => `For ${v.dur} s this outlaw fires three times as fast, with +${v.aim} aim.` },
    cover:     { name: 'Covering Fire', rarity: 'common', cost: 1, mode: 'any', target: 'tile', v: { r: 6, dur: 5 }, uv: { r: 7, dur: 8 }, law: true,
      text: v => `Every lawman within ${v.r} squares of the spot ducks for ${v.dur} s: he stays put and shoots −25.` },
    door:      { name: 'Hold the Door', rarity: 'common', cost: 1, mode: 'heist', target: 'none', v: { s: 8 }, uv: { s: 12 }, law: true,
      text: v => `The next wave of the law rides in ${v.s} s later (before the alarm: the first wave will).` },
    grease:    { name: 'Grease the Hinges', rarity: 'common', cost: 1, ucost: 0, mode: 'heist', target: 'door', v: {}, uv: {}, law: false,
      text: () => 'A locked door (not an iron one) swings open without a sound.' },
    rally:     { name: 'Steady, Boys', rarity: 'common', cost: 1, mode: 'any', target: 'none', v: { aim: 15, dur: 8 }, uv: { aim: 20, dur: 12 }, law: false,
      text: v => `Every outlaw shoots +${v.aim} for ${v.dur} s.` },
    lasso:     { name: 'Lasso', rarity: 'common', cost: 1, ucost: 0, mode: 'chase', target: 'law', v: { r: 7 }, uv: { r: 9 }, law: true,
      text: v => `Pull a posse rider within ${v.r} squares of one of your riders off his horse.` },
    // uncommon
    fastcount: { name: 'Fast Count', rarity: 'uncommon', cost: 1, mode: 'heist', target: 'none', v: { f: 1.6, dur: 10 }, uv: { f: 1.8, dur: 15 }, law: false,
      text: v => `For ${v.dur} s everyone cracks safes and strongboxes ${Math.round((v.f - 1) * 100)}% faster.` },
    secondwind:{ name: 'Second Wind', rarity: 'uncommon', cost: 2, ucost: 1, mode: 'any', target: 'none', v: { hp: 1 }, uv: { hp: 2 }, law: true,
      text: v => `Every downed outlaw gets up with ${v.hp} wound${v.hp > 1 ? 's' : ''}.` },
    bribe:     { name: 'Bribe the Guard', rarity: 'uncommon', cost: 2, ucost: 1, mode: 'heist', when: 'quiet', target: 'law', v: { dur: 20 }, uv: { dur: 30 }, law: false,
      text: v => `A guard or deputy looks the other way for ${v.dur} s (a Pinkerton or a hunter for half that). Suspicion −10.` },
    badge:     { name: 'Fake Badge', rarity: 'uncommon', cost: 1, mode: 'heist', target: 'gang', v: { dur: 15 }, uv: { dur: 25 }, law: false,
      text: v => `For ${v.dur} s nothing this outlaw does looks wrong: behind the counter, cracking a safe, carrying loot.` },
    diversion: { name: 'Diversion Fire', rarity: 'uncommon', cost: 2, mode: 'heist', when: 'quiet', target: 'tile', v: { r: 9, dur: 10, susp: 10 }, uv: { r: 11, dur: 14, susp: 0 }, law: true,
      text: v => `A fire across the street. Townsfolk within ${v.r} squares run out of the building; calm guards go to look for ${v.dur} s.${v.susp ? ` Suspicion +${v.susp}.` : ''}` },
    telegraph: { name: 'Cut the Telegraph', rarity: 'uncommon', cost: 1, mode: 'heist', target: 'none', v: { wave: 6, posse: 3 }, uv: { wave: 9, posse: 5 }, law: false,
      text: v => `The law's waves ride in ${v.wave} s later, and the posse in the getaway starts ${v.posse} s later.` },
    stampede:  { name: 'Stampede', rarity: 'uncommon', cost: 2, mode: 'chase', target: 'none', v: { dur: 4, delay: 3 }, uv: { dur: 6, delay: 5 }, law: true,
      text: v => `Cattle across the trail behind you: posse riders close behind slow to a crawl for ${v.dur} s, and riders still coming arrive ${v.delay} s later.` },
    handsup:   { name: 'Hands Up!', rarity: 'uncommon', cost: 2, mode: 'heist', target: 'law', v: { p: 0.7 }, uv: { p: 0.9 }, law: true,
      text: v => `A lawman within 5 squares of an outlaw who can see him gives up ${Math.round(v.p * 100)}% of the time (tied, out of the fight). Before the alarm it's quiet (suspicion +15).` },
    siesta:    { name: 'Siesta', rarity: 'uncommon', cost: 2, mode: 'heist', when: 'quiet', target: 'none', v: { dur: 10 }, uv: { dur: 15 }, law: false,
      text: v => `It's hot. For ${v.dur} s nobody's suspicion builds.` },
    horses:    { name: 'Fresh Horses', rarity: 'uncommon', cost: 1, mode: 'chase', target: 'none', v: { add: 1.2, dur: 8 }, uv: { add: 1.5, dur: 12 }, law: true,
      text: v => `Every rider gallops faster for ${v.dur} s, and a wounded horse is as good as new.` },
    // rare
    ace:       { name: 'Ace in the Hole', rarity: 'rare', cost: 0, mode: 'any', target: 'none', v: { draw: 2, nerve: 1 }, uv: { draw: 3, nerve: 1 }, law: false,
      text: v => `Draw ${v.draw} cards and get ${v.nerve} nerve.` },
    bundle:    { name: 'Dynamite Bundle', rarity: 'rare', cost: 2, ucost: 1, mode: 'any', target: 'tile', v: { r: 7 }, uv: { r: 9 }, law: true,
      text: v => `A big blast (5×5, 2 wounds) where you throw it, within ${v.r} squares of an outlaw. Loud: in a heist it's the alarm.` },
    insidejob: { name: 'Inside Job', rarity: 'rare', cost: 3, ucost: 2, mode: 'heist', target: 'loot', v: {}, uv: {}, law: false,
      text: () => 'The man inside was paid weeks ago: a safe or strongbox opens at once, quietly, even a time lock or a keyed box.' },
    backtrail: { name: 'The Back Trail', rarity: 'rare', cost: 2, mode: 'chase', target: 'none', v: { dur: 3, delay: 8 }, uv: { dur: 5, delay: 10 }, law: true,
      text: v => `You know a trail they don't: riders still coming arrive ${v.delay} s later, and those close behind lose ${v.dur} s finding your tracks.` },
    // signature cards: one in each named gang's starting deck, never offered anywhere else
    sig_james: { name: 'Jesse\'s Plan', rarity: 'signature', sig: 'james', cost: 1, mode: 'heist', target: 'none', v: { dur: 8 }, uv: { dur: 12 }, law: false,
      text: v => `Jesse planned it to the minute: for ${v.dur} s everyone moves and cracks 50% faster.` },
    sig_belle: { name: 'The Bandit Queen\'s Smile', rarity: 'signature', sig: 'belle', cost: 1, mode: 'heist', when: 'quiet', target: 'tile', v: { r: 5, dur: 15 }, uv: { r: 6, dur: 20 }, law: false,
      text: v => `Everyone calm within ${v.r} squares of the spot stops to look at Belle for ${v.dur} s. Suspicion −10.` },
    sig_wildbunch: { name: 'Hole-in-the-Wall', rarity: 'signature', sig: 'wildbunch', cost: 2, mode: 'chase', target: 'none', v: { dur: 5, delay: 6 }, uv: { dur: 7, delay: 8 }, law: true,
      text: v => `Into the canyon nobody follows: riders within 16 squares slow to a crawl for ${v.dur} s, and riders still coming arrive ${v.delay} s later.` },
    sig_dalton: { name: 'Still Wearing the Badge', rarity: 'signature', sig: 'dalton', cost: 2, mode: 'heist', target: 'none', v: { dur: 10 }, uv: { dur: 15 }, law: false,
      text: v => `They were deputies once: for ${v.dur} s nothing any outlaw does looks wrong.` },
    sig_sambass: { name: 'Horse Race', rarity: 'signature', sig: 'sambass', cost: 1, mode: 'chase', target: 'none', v: { add: 2, dur: 5 }, uv: { add: 2, dur: 8 }, law: true,
      text: v => `Sam raced horses for a living: every rider +${v.add} speed for ${v.dur} s.` },
    sig_blackbart: { name: 'The Po8\'s Verse', rarity: 'signature', sig: 'blackbart', cost: 1, mode: 'any', target: 'none', v: { susp: 25, s: 6 }, uv: { susp: 35, s: 9 }, law: true,
      text: v => `Before the alarm: suspicion −${v.susp}. After it, or in the getaway: the law still coming arrives ${v.s} s later (they stop to read it).` },
    sig_reno: { name: 'Seymour Special', rarity: 'signature', sig: 'reno', cost: 1, ucost: 0, mode: 'heist', target: 'blast', v: {}, uv: {}, law: false,
      text: () => 'A muffled charge (no stick needed) on a safe, strongbox, locked or iron door or wall: it opens without burning money, heard as noise (+20 suspicion), not the alarm.' },
    sig_murrieta: { name: 'El Corrido', rarity: 'signature', sig: 'murrieta', cost: 1, mode: 'heist', target: 'none', v: { dur: 15 }, uv: { dur: 25 }, law: false,
      text: v => `Every townsperson sings along: for ${v.dur} s they look away and won't run for help. Suspicion −10.` }
  };
  const CARD_IDS = Object.keys(CARDS);
  const RARITY = { common: { name: 'Common', color: '#a8794a', glow: '#d9b98a', price: 80 }, uncommon: { name: 'Uncommon', color: '#4f86a8', glow: '#9fd0ff', price: 140 },
    rare: { name: 'Rare', color: '#d4a82a', glow: '#ffe27a', price: 240 }, signature: { name: 'Signature', color: '#9a3a8a', glow: '#f0a0e8', price: 0 } };
  // the starting deck (8 cards): the classic starts by their style, a named gang swaps one card for its signature
  const DECKS = {
    base:   ['smoke', 'coin', 'coin', 'bandage', 'bandage', 'quickdraw', 'cover', 'door'],
    quiet:  ['smoke', 'coin', 'coin', 'bandage', 'bandage', 'quickdraw', 'cover', 'badge'],
    hard:   ['smoke', 'coin', 'bandage', 'bandage', 'quickdraw', 'quickdraw', 'cover', 'door'],
    charm:  ['smoke', 'coin', 'coin', 'bandage', 'bandage', 'quickdraw', 'cover', 'bribe'],
    named:  ['smoke', 'coin', 'bandage', 'bandage', 'quickdraw', 'cover', 'door']
  };
  // charms: passive, run-long (Slay the Spire's relics). Found rarely in the spoils, or bought from a curio dealer.
  const CHARMS = {
    horseshoe: { icon: '🧲', name: 'Lucky Horseshoe', rarity: 'common', price: 200, text: 'Once a scene, the first hit on any of your outlaws misses.' },
    flask:     { icon: '🥃', name: 'Whiskey Flask', rarity: 'common', price: 180, text: 'After every job, everyone who rode on it heals 1 more wound.' },
    rabbit:    { icon: '🐇', name: 'Rabbit\'s Foot', rarity: 'common', price: 160, text: 'The spoils offer 4 cards to choose from, not 3.' },
    goldtooth: { icon: '🦷', name: 'Gold Tooth', rarity: 'common', price: 220, text: 'The fence keeps 5% less.' },
    watch:     { icon: '⏱️', name: 'Pocket Watch', rarity: 'uncommon', price: 300, text: 'Nerve comes back every 8 s, not 12.' },
    bible:     { icon: '📖', name: 'Preacher\'s Bible', rarity: 'uncommon', price: 280, text: 'Start every scene with 1 more nerve, and hold 1 more.' },
    spurs:     { icon: '✴️', name: 'Silver Spurs', rarity: 'uncommon', price: 260, text: 'Every rider gallops a little faster in getaways.' },
    rattle:    { icon: '🐍', name: 'Rattlesnake Rattle', rarity: 'uncommon', price: 280, text: 'Suspicion builds 15% slower.' },
    deadhand:  { icon: '🂡', name: 'Dead Man\'s Hand', rarity: 'rare', price: 420, text: 'Aces and eights: two pair of aces and eights counts as a full house, and any other pair of aces or eights as two pair. Draw 1 more card at the start of every scene.' },
    marked:    { icon: '🎴', name: 'Marked Deck', rarity: 'rare', price: 400, text: 'Flushes and straights need only 4 cards.' },
    tinstar:   { icon: '⭐', name: 'Stolen Tin Star', rarity: 'rare', price: 400, text: 'The law\'s waves ride in 3 s later, and every posse 2 s later.' }
  };
  const CHARM_IDS = Object.keys(CHARMS);
  // nerve and draws in a scene
  const NERVE = { start: 2, max: 3, every: 12, watch: 8, hand: { heist: 4, chase: 3, max: 5 }, drawEvery: 15, alarmDraw: 2, alarmNerve: 1 };
  const SHOP = { minDeck: 5, pocket: 5 };

  // ---------- the poker side (Andy, Nov 30: "like a poker hand... turn them in for better gear, or use them
  // immediately"). Every card is also a playing card: a rank (2 to ace) and a suit by what it does: spades are guns,
  // clubs muscle, hearts grit and healing, diamonds money and talk. Jokers are wild. You PLAY a card for its effect or
  // HOLD it in your poker hand (up to 5 cards, kept between jobs) and cash the hand in: at the trading counter in town
  // for trade credits (better hands, better credits), or in the middle of a heist or getaway for a big effect at once.
  const SUITS = { S: { name: 'spades', sym: '♠', theme: 'guns', color: '#1f1f22' }, C: { name: 'clubs', sym: '♣', theme: 'muscle', color: '#1f1f22' },
    H: { name: 'hearts', sym: '♥', theme: 'grit', color: '#b0201a' }, D: { name: 'diamonds', sym: '♦', theme: 'money and talk', color: '#b0201a' } };
  const CARD_SUIT = { quickdraw: 'S', cover: 'S', rally: 'S', bundle: 'S', smoke: 'C', door: 'C', grease: 'C', handsup: 'C', lasso: 'C', stampede: 'C', sig_reno: 'C',
    bandage: 'H', secondwind: 'H', horses: 'H', siesta: 'H', backtrail: 'H', sig_wildbunch: 'H', sig_sambass: 'H',
    coin: 'D', bribe: 'D', badge: 'D', diversion: 'D', telegraph: 'D', fastcount: 'D', insidejob: 'D', ace: 'D', sig_james: 'D', sig_belle: 'D', sig_dalton: 'D', sig_blackbart: 'D', sig_murrieta: 'D',
    // gear cards
    dynamite: 'S', rifle: 'S', colt: 'S', nitro: 'S', rope: 'C', lantern: 'C', picks: 'C', vest: 'C', bandages: 'H', medkit: 'H', horse: 'H', thorough: 'H', disguise: 'D' };
  // gear by trade tier (the counter's stock, gear cards in the spoils): basic < common < uncommon < rare < legendary
  const TIERS = ['basic', 'common', 'uncommon', 'rare', 'legendary'];
  const TIER = { basic: { name: 'Basic', color: '#8a7a62' }, common: { name: 'Common', color: '#a8794a' }, uncommon: { name: 'Uncommon', color: '#4f86a8' }, rare: { name: 'Rare', color: '#d4a82a' }, legendary: { name: 'Legendary', color: '#c0502a' }, charm: { name: 'Charm', color: '#7a4ab0' } };
  const GEAR_TIER = { bandages: 'basic', rope: 'common', lantern: 'common', disguise: 'common', dynamite: 'uncommon', medkit: 'uncommon', horse: 'uncommon', rifle: 'rare', picks: 'rare', colt: 'legendary', vest: 'legendary', thorough: 'legendary', nitro: 'legendary' };
  const HANDS = ['High card', 'Pair', 'Two pair', 'Three of a kind', 'Straight', 'Flush', 'Full house', 'Four of a kind', 'Straight flush', 'Royal flush'];
  // what a hand buys at the trading counter: credits by tier (a credit buys one thing of its tier or lower; spend it a
  // tier or more lower and you keep a credit of what you bought's tier, so two pair = one uncommon or two commons)
  const PAY_TOWN = [['basic'], ['common'], ['uncommon'], ['uncommon', 'common'], ['rare'], ['rare', 'common'], ['rare', 'rare'], ['legendary'], ['legendary', 'charm'], ['legendary', 'charm', 'rare']];
  // what a hand does if you cash it in the middle of a heist or getaway (a pair or better)
  const PAY_SCENE = [null,
    { name: 'Second breath', text: '+2 nerve and draw a card.' },
    { name: 'Patch up', text: 'Every outlaw on their feet heals 1 wound.' },
    { name: 'Hold them off', text: 'The law still coming (the next wave, or posse riders not here yet) arrives 12 s later.' },
    { name: 'Ride like the wind', text: 'Everyone moves 50% faster for 15 s.' },
    { name: 'A flush', text: 'By the suit: ♠ guns blazing (everyone fires three times as fast, +20 aim, 20 s); ♣ a brawl (every lawman within 4 squares of an outlaw is knocked out cold, or pulled off his horse); ♥ true grit (everyone heals fully, the downed get up); ♦ bought off (before the alarm: suspicion to 0; after it: the next two waves, or three posse riders, turn back).' },
    { name: 'Full house', text: 'The whole crew heals fully, the downed get up, and +2 nerve.' },
    { name: 'Four of a kind', text: 'The alarm resets (once the alarm is up: the law calms down and nobody more rides in until it rings again). Before the alarm: suspicion to 0 and nobody\'s suspicion builds for 20 s. In a getaway: the posse loses you (8 s) and the riders still coming arrive 15 s later.' },
    { name: 'Straight flush', text: 'Four of a kind\'s effect, the flush\'s, and the straight\'s.' },
    { name: 'Royal flush', text: 'Four of a kind\'s effect, the flush\'s, and the straight\'s.' }];
  // what's always on the counter (services), besides the gear in stock
  const SERVICES = {
    doctor:  { name: 'The town doctor', tier: 'basic', icon: '🩺', text: 'Heal one rider fully.' },
    remove:  { name: 'Burn a card', tier: 'common', icon: '🔥', text: 'Take a trick card out of your deck for good (a thinner deck draws its best cards more often).' },
    upgrade: { name: 'Mark a card', tier: 'uncommon', icon: '✒️', text: 'Upgrade a trick card (+): stronger, sometimes cheaper.' },
    bribe:   { name: 'Bribe the sheriff', tier: 'common', icon: '💵', text: 'Heat −15.' }
  };

  const C = { ROLES, ROLE_IDS, TRAITS, TRAIT_IDS, NPCS, MEN, MAPS, LOOT, JOBS, JOB_IDS, GETAWAYS, NODES, TOWNS, WILD_NAMES, ITEMS, SIZES, GEAR, GEAR_IDS, UPGRADES, UPGRADE_IDS, REQS, REQ_IDS,
    EVENTS, HIDEOUT_EVENTS, FIRST, LAST, NICKS, MARSHALS, HUNTERS, SKIN, HAIR, HATS, CLOTH, headline, VS, OUTLAWS, OUTLAW_IDS, LAWMEN, LAWMAN_IDS, PERSONAS, PERSONA_IDS,
    CARDS, CARD_IDS, RARITY, DECKS, CHARMS, CHARM_IDS, NERVE, SHOP, SUITS, CARD_SUIT, TIERS, TIER, GEAR_TIER, HANDS, PAY_TOWN, PAY_SCENE, SERVICES };
  if (typeof module !== 'undefined' && module.exports) module.exports = C; else root.OTContent = C;
})(typeof window !== 'undefined' ? window : globalThis);
