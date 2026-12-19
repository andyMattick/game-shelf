/* ===== DEAD RECKONING — static data ===== */

const STATS = ['brawn', 'nerve', 'wits', 'stealth', 'charm'];
const SN = { brawn: 'Brawn', nerve: 'Nerve', wits: 'Wits', stealth: 'Stealth', charm: 'Charm' };
const RES = ['food', 'water', 'ammo', 'meds', 'fuel', 'scrap'];
const RN = { food: 'Food', water: 'Water', ammo: 'Ammo', meds: 'Meds', fuel: 'Fuel', scrap: 'Scrap' };
const SEASONS = ['Spring', 'Summer', 'Autumn', 'Winter'];

/* ---------- regions ---------- */
const REGIONS = {
  suburb: {
    n: 'the suburbs', z: 2, h: 1, shelter: 1,
    b: ['house', 'house', 'house', 'garage', 'school', 'market', 'pharmacy', 'church', 'gasstation'],
    look: [
      'Cul-de-sacs of identical houses, lawns gone to hay.',
      'A minivan sits nose-first in a hedge, doors open, a child\'s shoe on the seat.',
      'Garage doors stand half-raised along the street like eyelids.',
      'Someone spray-painted "NOT HERE" on a stop sign, then crossed it out.',
      'Sprinklers still tick in one yard. The timer outlived everyone.'
    ]
  },
  town: {
    n: 'a small town', z: 2, h: 2, shelter: 1,
    b: ['market', 'pharmacy', 'gasstation', 'police', 'church', 'motel', 'garage', 'house', 'school', 'gunstore'],
    look: [
      'Main Street: a diner, a hardware store, a bank with its glass kicked in.',
      'The water tower still says WELCOME TO — the rest has been shot away.',
      'Barricades of couches and church pews sag across the intersection.',
      'A banner over the road, bleached to grey: HARVEST DAYS.',
      'Shop windows are papered over with flyers for people who never came home.'
    ]
  },
  highway: {
    n: 'the highway', z: 2, h: 2, shelter: 0,
    b: ['gasstation', 'motel', 'garage', 'warehouse', 'market', 'truck'],
    look: [
      'Cars stand bumper to bumper for miles, windows fogged with old breath.',
      'A jackknifed tanker has dried the asphalt black in a wide fan.',
      'The median is a long garden of abandoned luggage.',
      'Overhead, an electronic sign still blinks: DELAYS AHEAD. SEEK ALTERNATE ROUTE.',
      'Crows work the lanes. They do not lift off as you pass.'
    ]
  },
  woods: {
    n: 'the woods', z: 1, h: 1, shelter: 0,
    b: ['cabin', 'cabin', 'ranger', 'house', 'garage'],
    look: [
      'Pine and hush. The only footprints on the trail are yours.',
      'A deer stand creaks overhead. It is empty, or it is not.',
      'Fog hangs between the trunks at knee height and moves when nothing does.',
      'Somebody hung bells on a trip line across the path. They are still ringing.',
      'A creek, loud and clean. For a moment you can almost forget.'
    ]
  },
  farmland: {
    n: 'farm country', z: 1, h: 1, shelter: 0,
    b: ['farmhouse', 'farmhouse', 'barn', 'church', 'garage', 'house'],
    look: [
      'Fields of unharvested corn rustle with something larger than wind.',
      'A combine sits mid-row, driver\'s door open, seat gone dark with years of nothing.',
      'Cattle bones in a pasture. Fence wire coils where something broke through.',
      'A windmill turns. Somewhere beneath it, a pump still works.',
      'Silos on the horizon like a grain-fed fortress, or a grave.'
    ]
  },
  industrial: {
    n: 'an industrial zone', z: 2, h: 2, shelter: 1,
    b: ['warehouse', 'warehouse', 'garage', 'office', 'truck', 'gasstation'],
    look: [
      'Loading docks, chain-link, and tanks that clank when the wind leans on them.',
      'Rail cars rust in rows. One has a door pried open and a mattress inside.',
      'Smokestacks, cold. Pigeons have filled every ledge.',
      'A forklift is parked as if the driver had just gone for lunch.',
      'Chemical smell, faint and sweet, from somewhere you cannot see.'
    ]
  },
  city: {
    n: 'the city', z: 3, h: 3, shelter: 1,
    b: ['office', 'hospital', 'market', 'pharmacy', 'police', 'gunstore', 'apartment', 'apartment', 'subway', 'hotel'],
    look: [
      'Glass towers hold the grey sky in their windows. Some of the glass is gone.',
      'A bus lies on its side across four lanes, wearing a coat of paper and ash.',
      'Down every cross street the same long shuffle of figures, facing nowhere.',
      'You hear a wet, slow sound from the subway entrance. You do not investigate.',
      'A department-store mannequin stands in a window, perfectly dressed, perfectly still.'
    ]
  },
  coast: {
    n: 'the coast', z: 1, h: 2, shelter: 0,
    b: ['harbor', 'motel', 'market', 'house', 'warehouse', 'lighthouse'],
    look: [
      'Salt wind, gulls, and the far slap of water on pilings.',
      'Fishing boats lie on the mud at a tilt, tide gone out on the whole world.',
      'A boardwalk of shuttered arcades. A mechanical fortune teller grins in the dust.',
      'The beach is scattered with towels, shoes, and nothing else.',
      'A foghorn sounds somewhere out in the grey. It repeats exactly. It is automatic.'
    ]
  }
};
const REGION_NEXT = {
  suburb: ['suburb', 'suburb', 'town', 'highway', 'woods', 'city'],
  town: ['town', 'suburb', 'farmland', 'highway', 'woods', 'industrial'],
  highway: ['highway', 'highway', 'suburb', 'town', 'industrial', 'farmland', 'woods', 'city'],
  woods: ['woods', 'woods', 'farmland', 'town', 'highway', 'coast'],
  farmland: ['farmland', 'farmland', 'town', 'woods', 'highway', 'suburb'],
  industrial: ['industrial', 'highway', 'city', 'town', 'suburb'],
  city: ['city', 'city', 'suburb', 'industrial', 'highway', 'coast'],
  coast: ['coast', 'coast', 'town', 'highway', 'woods', 'industrial']
};

/* ---------- buildings (scavenging) ---------- */
const BUILDINGS = {
  house: { n: ['a two-story colonial with the front door ajar', 'a ranch house with blankets taped over the windows', 'a split-level, mail still piled in the slot', 'a brick house with a spray-painted X on the door'], loot: { food: 3, water: 2, scrap: 2, meds: 1, ammo: 0.5 }, risk: 2, haz: ['zed', 'zed', 'collapse', 'survivor', 'trap'] },
  apartment: { n: ['a six-floor apartment block with a barricaded lobby', 'a walk-up with the stairwell door chained', 'a tower of studios with laundry still hung from balconies'], loot: { food: 3, water: 3, scrap: 2, meds: 1, ammo: 1 }, risk: 4, haz: ['zed', 'zed', 'zed', 'survivor', 'fire'] },
  pharmacy: { n: ['a corner pharmacy with the grate half-down', 'a drugstore with a smashed prescription counter', 'an independent apothecary, curtained and quiet'], loot: { meds: 5, water: 1, food: 1, scrap: 0.5 }, risk: 3, haz: ['zed', 'survivor', 'survivor', 'trap'] },
  market: { n: ['a grocery with the sliding doors jammed open', 'a corner store reeking of old milk', 'a supermarket where the produce aisle has become a garden of mold'], loot: { food: 5, water: 3, scrap: 1 }, risk: 3, haz: ['zed', 'zed', 'survivor', 'collapse'] },
  garage: { n: ['a repair garage with a pickup up on the lift', 'a tire shop, bay doors rolled down', 'a body shop that smells of old fuel'], loot: { scrap: 4, fuel: 3, ammo: 0.5 }, risk: 2, haz: ['zed', 'fire', 'trap'] },
  school: { n: ['an elementary school with a mural of handprints', 'a high school, locker doors hanging like open mouths', 'a school with its gym turned into a shelter, now empty'], loot: { food: 2, water: 2, scrap: 2, meds: 1.5 }, risk: 3, haz: ['zed', 'zed', 'zed', 'survivor'] },
  hospital: { n: ['a regional hospital, emergency bay choked with gurneys', 'a clinic wing with a hand-lettered TRIAGE sign', 'a hospital whose upper floors are dark and whose lower floors are not'], loot: { meds: 7, scrap: 1.5, water: 1 }, risk: 6, haz: ['zed', 'zed', 'zed', 'zed', 'survivor'] },
  gunstore: { n: ['a gun and tackle shop, shutters pried', 'a pawn shop with an empty rack behind the counter', 'a sporting-goods store, picked over but not cleaned out'], loot: { ammo: 6, scrap: 1.5 }, risk: 4, haz: ['survivor', 'survivor', 'trap', 'zed'] },
  police: { n: ['a county sheriff\'s substation with its flag at half-mast and in tatters', 'a precinct house, barricade still in the doorway', 'a police garage with a shot-up cruiser'], loot: { ammo: 4, meds: 1, scrap: 2, water: 1 }, risk: 4, haz: ['zed', 'zed', 'survivor', 'trap'] },
  warehouse: { n: ['a distribution warehouse with shelving to the ceiling', 'a cold-storage depot, cold no longer', 'a lumber yard and its long tin shed'], loot: { scrap: 3, food: 2, fuel: 1, water: 1 }, risk: 3, haz: ['zed', 'collapse', 'survivor', 'fire'] },
  gasstation: { n: ['a gas station with the pumps ripped out', 'a truck stop with a dead diner attached', 'a convenience stop, lottery tickets still taped to the glass'], loot: { fuel: 4, food: 2, water: 1.5, scrap: 1 }, risk: 3, haz: ['zed', 'survivor', 'fire', 'trap'] },
  farmhouse: { n: ['a farmhouse with a root cellar', 'a homestead, tractor still hitched to its plow', 'a white farmhouse and a red barn, both too quiet'], loot: { food: 5, water: 2, scrap: 1, ammo: 1 }, risk: 2, haz: ['zed', 'survivor', 'trap'] },
  barn: { n: ['a hay barn with a rope swing', 'a cattle barn with a tack room'], loot: { food: 2, scrap: 3, fuel: 1 }, risk: 2, haz: ['zed', 'collapse', 'fire'] },
  church: { n: ['a white clapboard church, doors propped open', 'a stone chapel, candles guttered in a row', 'a parish hall with a stack of cots'], loot: { food: 2, water: 1.5, meds: 1, scrap: 0.5 }, risk: 1, haz: ['survivor', 'survivor', 'zed'] },
  office: { n: ['an office park building with its lobby intact', 'a mid-rise with a dead elevator and a live stairwell', 'a call center, headsets everywhere, like a mass abandonment'], loot: { scrap: 2, water: 2, food: 1.5, meds: 0.5 }, risk: 3, haz: ['zed', 'zed', 'collapse', 'survivor'] },
  motel: { n: ['a roadside motel, doors open down the long row', 'a motor lodge with a pool full of green water', 'a no-name inn with a "VACANCY" that is true now'], loot: { water: 1.5, food: 1.5, scrap: 2, meds: 0.5 }, risk: 2, haz: ['zed', 'zed', 'survivor'] },
  hotel: { n: ['a downtown hotel, chandelier fallen in the lobby', 'a tall hotel whose staff made a last stand at the front desk'], loot: { food: 2, water: 2, scrap: 2, meds: 1, ammo: 1 }, risk: 5, haz: ['zed', 'zed', 'zed', 'survivor', 'fire'] },
  subway: { n: ['a subway station with the turnstiles jammed', 'a transit tunnel mouth breathing cold air'], loot: { scrap: 3, water: 1, food: 1, ammo: 1 }, risk: 6, haz: ['zed', 'zed', 'zed', 'zed', 'trap'] },
  truck: { n: ['a stalled semi with its trailer doors rolled up', 'a box truck, cab empty, cargo not', 'a delivery van nosed into a guardrail'], loot: { food: 2, fuel: 2, scrap: 2, water: 1 }, risk: 2, haz: ['zed', 'trap', 'survivor'] },
  cabin: { n: ['a hunting cabin with a woodpile and a padlock', 'a lakeside cabin, canoe still on the dock', 'a ranger cabin with a faded map on the wall'], loot: { food: 3, water: 2, ammo: 1.5, scrap: 1 }, risk: 1, haz: ['trap', 'survivor', 'zed'] },
  ranger: { n: ['a ranger station, radio gone but maps intact'], loot: { scrap: 2, water: 2, food: 1.5, meds: 1 }, risk: 1, haz: ['zed', 'survivor'] },
  harbor: { n: ['a fish dock with a freezer shed', 'a marina of sunk and half-sunk boats', 'a harbormaster\'s office with a wall of tide charts'], loot: { fuel: 3, scrap: 3, food: 2, water: 1 }, risk: 3, haz: ['zed', 'survivor', 'collapse', 'drown'] },
  lighthouse: { n: ['a white lighthouse with a locked iron door'], loot: { water: 2, food: 1, scrap: 1.5, fuel: 1 }, risk: 1, haz: ['survivor', 'trap'] }
};
const HAZ_VERB = {
  zed: 'something is in there', collapse: 'the structure looks unsound', survivor: 'there are signs someone is using it',
  trap: 'it feels too tidy', fire: 'there are scorch marks around the door', drown: 'the lower floor is flooded'
};

/* ---------- zombie kinds ---------- */
const ZED = {
  shambler: { n: 'shambler', pl: 'shamblers', dc: 7, dmg: [6, 12], bite: 0.05, cause: 'stairs' },
  runner: { n: 'runner', pl: 'runners', dc: 9, dmg: [10, 17], bite: 0.09, fast: true, cause: 'runner' },
  bloater: { n: 'bloater', pl: 'bloaters', dc: 8, dmg: [5, 9], bite: 0.02, gas: true, cause: 'bloater' },
  screamer: { n: 'screamer', pl: 'screamers', dc: 7, dmg: [4, 8], bite: 0.04, scream: true, cause: 'scream' },
  brute: { n: 'brute', pl: 'brutes', dc: 12, dmg: [16, 26], bite: 0.08, cause: 'brute' },
  crawler: { n: 'crawler', pl: 'crawlers', dc: 6, dmg: [5, 10], bite: 0.08, cause: 'alley' }
};

/* ---------- gear ---------- */
const GEAR = {
  bat: { n: 'Baseball bat', kind: 'melee', brawn: 1 },
  knife: { n: 'Hunting knife', kind: 'melee', brawn: 1, stealth: 1 },
  axe: { n: 'Fire axe', kind: 'melee', brawn: 2 },
  machete: { n: 'Machete', kind: 'melee', brawn: 2 },
  crowbar: { n: 'Crowbar', kind: 'melee', brawn: 1, tool: true },
  pistol: { n: 'Pistol', kind: 'gun', gun: 2 },
  rifle: { n: 'Hunting rifle', kind: 'gun', gun: 3, hunt: 2 },
  shotgun: { n: 'Shotgun', kind: 'gun', gun: 3, loud: true },
  crossbow: { n: 'Crossbow', kind: 'gun', gun: 2, quiet: true, hunt: 2 },
  radio: { n: 'Hand-crank radio', kind: 'tool' },
  map: { n: 'Road atlas', kind: 'tool' },
  binoc: { n: 'Binoculars', kind: 'tool' },
  flash: { n: 'Flashlight', kind: 'tool' },
  firstaid: { n: 'First-aid kit', kind: 'tool' },
  lockpicks: { n: 'Lock picks', kind: 'tool' },
  gasmask: { n: 'Gas mask', kind: 'tool' },
  filter: { n: 'Water filter', kind: 'tool' },
  journal: { n: 'Notebook', kind: 'tool' },
  bike: { n: 'Bicycle', kind: 'veh' }
};
const FINDABLE = ['bat', 'knife', 'axe', 'machete', 'crowbar', 'pistol', 'rifle', 'shotgun', 'crossbow', 'radio', 'map', 'binoc', 'flash', 'firstaid', 'lockpicks', 'gasmask', 'journal', 'bike'];

/* ---------- player backgrounds ---------- */
const BACKGROUNDS = [
  { id: 'medic', n: 'Paramedic', stats: { wits: 2, nerve: 1 }, perk: 'medic', res: { meds: 2 }, gear: ['firstaid'], blurb: 'Twelve years of the worst nights in the county. You know what a body can survive, and what it cannot.' },
  { id: 'cook', n: 'Line cook', stats: { brawn: 1, charm: 1, wits: 1 }, perk: 'cook', res: { food: 3 }, gear: ['knife'], blurb: 'You can make a meal from anything and a crowd from nothing. Heat, speed, and pressure are home.' },
  { id: 'trucker', n: 'Long-haul trucker', stats: { brawn: 1, nerve: 2 }, perk: 'driver', res: { fuel: 2 }, gear: ['map', 'flash'], blurb: 'Nine hundred miles a day and radio for company. You know every back road between two oceans.' },
  { id: 'teacher', n: 'High-school teacher', stats: { charm: 2, wits: 1 }, perk: 'teach', res: {}, gear: ['journal', 'flash'], blurb: 'Thirty teenagers, one voice. You can read a room, and a room can read you.' },
  { id: 'excon', n: 'Recently released', stats: { brawn: 1, stealth: 1, nerve: 1 }, perk: 'street', res: { scrap: 1 }, gear: ['knife'], blurb: 'Eight years inside. You know how to keep your head down, and what a locked door is worth.' },
  { id: 'hunter', n: 'Deer hunter', stats: { stealth: 2, brawn: 1 }, perk: 'hunter', res: { ammo: 4 }, gear: ['rifle'], blurb: 'Dawn, still air, one clean shot. Patience is the only skill that never goes out of style.' },
  { id: 'locksmith', n: 'Locksmith', stats: { wits: 2, stealth: 1 }, perk: 'locks', res: { scrap: 2 }, gear: ['lockpicks', 'flash'], blurb: 'Every door is a conversation. Some people never learn that most doors only want to be asked correctly.' },
  { id: 'radio', n: 'Ham-radio hobbyist', stats: { wits: 2, stealth: 1 }, perk: 'radio', res: { scrap: 1 }, gear: ['radio', 'map'], blurb: 'Thousands of nights listening to strangers across oceans. Now the strangers are the only thing left to hear.' },
  { id: 'student', n: 'Grad student', stats: { wits: 2, stealth: 1 }, perk: 'sci', res: { water: 1, meds: 1 }, gear: ['journal'], blurb: 'Eleven years of research on a thesis nobody will ever read. You know how systems fail.' },
  { id: 'pastor', n: 'Hospice chaplain', stats: { charm: 2, nerve: 1 }, perk: 'faith', res: {}, gear: ['journal'], blurb: 'You have sat with a thousand deaths. You are not afraid of them. You are afraid of how many there are now.' }
];

/* ---------- companions ---------- */
const FIRST = ['Maya', 'Dev', 'Rosa', 'Tobias', 'Imani', 'Hector', 'June', 'Walt', 'Priya', 'Marcus', 'Nell', 'Ezra', 'Lucía', 'Cal', 'Wren', 'Otis', 'Amara', 'Silas', 'Greta', 'Nico', 'Beatriz', 'Dante', 'Hana', 'Gus', 'Sol', 'Theo', 'Ines', 'Abel', 'Mireille', 'Jonah', 'Cass', 'Ravi', 'Odessa', 'Pete', 'Yuki', 'Felix', 'Ada', 'Lorenzo', 'Tamsin', 'Bram', 'Noor', 'Desmond', 'Leila', 'Rhys', 'Opal', 'Kwame', 'Birdie', 'Jasper', 'Sunny', 'Mack'];
const LAST = ['Okafor', 'Reyes', 'Lindqvist', 'Park', 'Tran', 'Boone', 'Castellano', 'Abara', 'Whitcomb', 'Novak', 'Hale', 'Moreau', 'Ibarra', 'Calder', 'Sato', 'Greer', 'Haddad', 'Pruitt', 'Vance', 'Ostrowski'];
const DOGS = ['Biscuit', 'Gravy', 'Bishop', 'Juno', 'Rex', 'Clementine', 'Moose', 'Pickle', 'Waffles', 'Bandit'];
const ROLES = [
  { id: 'nurse', n: 'ER nurse', perk: 'medic', sk: { wits: 1, nerve: 1 }, w: 2 },
  { id: 'mech', n: 'mechanic', perk: 'mech', sk: { wits: 1, brawn: 1 }, w: 2 },
  { id: 'soldier', n: 'army reservist', perk: 'soldier', sk: { brawn: 1, nerve: 1 }, w: 2 },
  { id: 'hunter', n: 'deer hunter', perk: 'hunter', sk: { stealth: 2 }, w: 2 },
  { id: 'teacher', n: 'middle-school teacher', perk: 'teach', sk: { charm: 2 }, w: 1 },
  { id: 'cook', n: 'line cook', perk: 'cook', sk: { charm: 1, brawn: 1 }, w: 1 },
  { id: 'thief', n: 'petty thief', perk: 'locks', sk: { stealth: 2 }, w: 1 },
  { id: 'preacher', n: 'lay preacher', perk: 'faith', sk: { charm: 1, nerve: 1 }, w: 1 },
  { id: 'trucker', n: 'long-haul driver', perk: 'driver', sk: { nerve: 1, brawn: 1 }, w: 1 },
  { id: 'farmer', n: 'dairy farmer', perk: 'farmer', sk: { brawn: 2 }, w: 1 },
  { id: 'cop', n: 'county deputy', perk: 'cop', sk: { nerve: 1, brawn: 1 }, w: 1 },
  { id: 'student', n: 'chemistry student', perk: 'sci', sk: { wits: 2 }, w: 1 },
  { id: 'radio', n: 'radio operator', perk: 'radio', sk: { wits: 1, stealth: 1 }, w: 1 },
  { id: 'bartender', n: 'bartender', perk: 'bar', sk: { charm: 2 }, w: 1 },
  { id: 'carpenter', n: 'carpenter', perk: 'build', sk: { brawn: 1, wits: 1 }, w: 1 },
  { id: 'vet', n: 'veterinary tech', perk: 'medic', sk: { wits: 1, charm: 1 }, w: 1 },
  { id: 'accountant', n: 'accountant', perk: 'plan', sk: { wits: 2 }, w: 1 },
  { id: 'dancer', n: 'ballet dancer', perk: 'agile', sk: { stealth: 1, nerve: 1 }, w: 0.6 }
];
const TRAITS = {
  brave: 'Brave', timid: 'Timid', loyal: 'Loyal', greedy: 'Greedy', kind: 'Kind', paranoid: 'Paranoid',
  reckless: 'Reckless', devout: 'Devout', bitter: 'Bitter', wry: 'Wry', quiet: 'Quiet', proud: 'Proud'
};
const TRAIT_DESC = {
  brave: 'Steps up when it counts.', timid: 'Freezes when it counts.', loyal: 'Will not be the first to leave.',
  greedy: 'Counts the supplies twice.', kind: 'Cannot walk past someone in need.', paranoid: 'Trusts nobody. Sometimes right.',
  reckless: 'Acts first. Often lives.', devout: 'Prays. Sometimes it helps.', bitter: 'Has lost too much to hope.',
  wry: 'Jokes in the dark. It helps.', quiet: 'Says little. Notices everything.', proud: 'Will not accept charity or orders.'
};
const SECRETS = {
  bitten: { w: 1, n: 'is hiding a bite' },
  thief: { w: 2, n: 'has been stealing supplies' },
  raider: { w: 1, n: 'used to run with a raider crew' },
  kin: { w: 2, n: 'is searching for someone' },
  killer: { w: 1.5, n: 'killed someone who was still alive' },
  immune: { w: 0.5, n: 'was bitten and did not turn' },
  dying: { w: 1, n: 'has an illness that will not wait' },
  deserter: { w: 1, n: 'ran from a post they were meant to hold' },
  codes: { w: 0.7, n: 'knows something about the evacuation' }
};

/* ---------- opening scenarios ---------- */
const SCENARIOS = [
  { id: 'apartment', n: 'The Fourth Floor', region: 'city', crew: [0, 1], veh: null, res: { food: 3, water: 4, ammo: 0, meds: 1, scrap: 3 },
    text: 'Day eleven in your apartment. The elevator has been silent since the first week. Through the wall, your neighbor has stopped knocking, and the food in the cupboards has become arithmetic. You pack what fits into a backpack and unbolt the door.' },
  { id: 'hospital', n: 'Night Shift', region: 'city', crew: [1, 2], veh: null, res: { food: 2, water: 3, ammo: 0, meds: 5, scrap: 2 },
    text: 'The hospital held for nine days. On the tenth, the generator coughed and went quiet, and with it the fiction that anyone was coming. The staff stairwell is the only way down that does not go through the lobby. You wait for the others who are leaving with you.' },
  { id: 'highway', n: 'Gridlock', region: 'highway', crew: [0, 2], veh: 'car', res: { food: 3, water: 3, ammo: 2, meds: 1, scrap: 2, fuel: 4 },
    text: 'You were in the left lane when the traffic stopped. Three weeks later you are still, in a sense, in the left lane. The car has half a tank and the road has no further end. Behind you the shuffling started at dusk, and now it will not stop.' },
  { id: 'farm', n: 'Back Forty', region: 'farmland', crew: [1, 2], veh: 'truck', res: { food: 5, water: 4, ammo: 5, meds: 1, scrap: 3, fuel: 3 },
    text: 'The farm fed you for a month. Then the fences failed one windy night, and the fields in the morning were not empty. Whoever you were before, you are now a person with a truck, a shotgun, and a map. Dust still hangs over the lane when you drive off.' },
  { id: 'bus', n: 'The Charter Bus', region: 'highway', crew: [2, 4], veh: 'van', res: { food: 4, water: 4, ammo: 1, meds: 1, scrap: 2, fuel: 3 },
    text: 'A weekend tour that became something else. Fourteen of you boarded. Six of you came out of the first week. Now you are strangers who have buried each other\'s belongings, sharing a van, a map, and a creeping suspicion about who is hiding what.' },
  { id: 'office', n: 'Sealed In', region: 'city', crew: [1, 3], veh: null, res: { food: 4, water: 3, ammo: 0, meds: 1, scrap: 3 },
    text: 'The office tower was supposed to be the safe place. For six weeks it was. Then the vending machines ran out, the stairwells filled, and the people who lived on the thirty-fourth floor started writing their names on the wall. A few of you decide to break out together.' },
  { id: 'camping', n: 'Off the Grid', region: 'woods', crew: [0, 1], veh: null, dog: 0.45, res: { food: 3, water: 4, ammo: 2, meds: 1, scrap: 2 },
    text: 'You were three days into the backcountry when it began. No signal, no news, just a smoke on the horizon and, on the fourth morning, the first of them walking out of the treeline with its hands hanging. You came out of the forest into a different world.' },
  { id: 'school', n: 'Gym Shelter', region: 'suburb', crew: [2, 4], veh: null, res: { food: 3, water: 3, ammo: 0, meds: 1, scrap: 2 },
    text: 'The high school gym was a shelter for three weeks. Cots in rows, a ration line, a radio no one could tune. When the generator died the principal, and half the room, left in the dark. You are the ones who stayed behind. This is the part where you decide not to.' }
];

/* ---------- place name generator pieces ---------- */
const PL_A = ['Alder', 'Birchwood', 'Calloway', 'Dunmore', 'Eastwick', 'Fairhaven', 'Garrow', 'Harlan', 'Ironbridge', 'Juniper', 'Kestrel', 'Lowell', 'Merrow', 'Northgate', 'Orchard', 'Pike', 'Quarry', 'Redfield', 'Sable', 'Thornbury', 'Union', 'Vail', 'Whitlow', 'Yarrow', 'Marlow', 'Corbin', 'Ashby', 'Penhallow',
  'Bramley', 'Caldwell', 'Dorsey', 'Elmhurst', 'Fenwick', 'Glenrock', 'Hartwell', 'Islay', 'Kettering', 'Lindell', 'Mabry', 'Netherby', 'Oakhurst', 'Pellston',
  'Ravenna', 'Selby', 'Tamsin', 'Underhill', 'Verity', 'Wexford', 'Ainsley', 'Barrow', 'Coldwater', 'Dunlin', 'Everly', 'Foxley', 'Gilchrist', 'Holloway',
  'Inglewood', 'Kinross', 'Larkin', 'Millbrook', 'Norwood', 'Otterburn', 'Prescott', 'Rookwood', 'Stanton', 'Tolland', 'Wickham', 'Alcott', 'Beckett',
  'Cresswell', 'Darrow', 'Elsworth', 'Farrier', 'Greyling', 'Hensley', 'Langford', 'Mercer', 'Nash', 'Pemberton', 'Radley', 'Stoddard', 'Thistle',
  'Wainwright', 'Aldous', 'Brindle', 'Clement', 'Delancey', 'Granger', 'Hobart', 'Lockhart', 'Moreland', 'Pruitt', 'Sterling', 'Tanner', 'Whitcombe'];
const PL_B = {
  port: ['Harbor', 'Landing', 'Point', 'Wharf', 'Bay'],
  lab: ['Research Park', 'Institute', 'Biomedical Center', 'Laboratories'],
  town: ['Falls', 'Crossing', 'Mills', 'Springs', 'Junction', 'Hollow'],
  fort: ['Fort', 'Camp', 'Station']
};
const FAMILY_REL = ['sister', 'brother', 'daughter', 'son', 'wife', 'husband', 'partner', 'mother', 'father', 'best friend'];

const HAVENS = [
  { id: 'farm', n: 'a defensible farmstead', walls: 1, garden: 2, well: 1 },
  { id: 'lighthouse', n: 'a lighthouse on a spit of rock', walls: 2, garden: 0, well: 1 },
  { id: 'prison', n: 'a minimum-security prison yard', walls: 3, garden: 0, well: 0 },
  { id: 'school', n: 'a fenced rural school', walls: 1, garden: 1, well: 1 },
  { id: 'mall', n: 'an empty mall with steel shutters', walls: 2, garden: 0, well: 0 },
  { id: 'dam', n: 'a hydroelectric dam station', walls: 2, garden: 0, well: 2 },
  { id: 'monastery', n: 'a hilltop monastery', walls: 2, garden: 2, well: 1 },
  { id: 'cannery', n: 'a riverside cannery', walls: 1, garden: 0, well: 2 },
  { id: 'ranch', n: 'a ranch with a stone cellar', walls: 1, garden: 1, well: 1 },
  { id: 'fort', n: 'a crumbling river fort', walls: 3, garden: 0, well: 1 }
];

;
'use strict';
